import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AGENT_STATUS_META,
  type AgentActivityState,
  type AgentIntent,
  type AgentSimEntity,
  detectRoomAtPoint,
  type Point,
  type RoomId,
} from './floorEngine.js';
import {
  type AgentRigInstance,
  createAgentRigInstance,
} from './characterRig.js';
import {
  buildStudioEnvironment,
  floorToWorld,
  worldToFloor,
} from './studioSceneBuilder.js';

type CameraPreset =
  | 'overview'
  | 'follow'
  | 'engineering'
  | 'approval'
  | 'lounge'
  | 'media';

const CAMERA_PRESETS: Record<
  Exclude<CameraPreset, 'follow'>,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [11.5, 13.6, 15.2], target: [0, 0.35, 0.4] },
  engineering: { pos: [-10.5, 6.8, 4.2], target: [-7.5, 0.6, -3.5] },
  approval: { pos: [12.2, 7.2, 4.0], target: [8.4, 0.6, -3.4] },
  lounge: { pos: [0.2, 6.8, 11.2], target: [0.1, 0.6, 4.0] },
  media: { pos: [11.2, 6.8, 10.6], target: [8.2, 0.6, 4.0] },
};

export interface VirtualOffice3DProps {
  intents: AgentIntent[];
  entitiesRef: React.MutableRefObject<Record<string, AgentSimEntity>>;
  selectedAgentId: string;
  onSelectAgent: (id: string) => void;
  onWalkToPoint: (roomId: RoomId, point: Point) => void;
  pendingCount: number;
  showBubbles: boolean;
  fullPage?: boolean;
}

export function VirtualOffice3D({
  intents,
  entitiesRef,
  selectedAgentId,
  onSelectAgent,
  onWalkToPoint,
  pendingCount,
  showBubbles,
  fullPage = false,
}: VirtualOffice3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');

  const intentsRef = useRef(intents);
  intentsRef.current = intents;

  const selectedIdRef = useRef(selectedAgentId);
  selectedIdRef.current = selectedAgentId;

  const pendingCountRef = useRef(pendingCount);
  pendingCountRef.current = pendingCount;

  const presetRef = useRef<CameraPreset>(cameraPreset);
  presetRef.current = cameraPreset;

  const onSelectRef = useRef(onSelectAgent);
  onSelectRef.current = onSelectAgent;

  const onWalkRef = useRef(onWalkToPoint);
  onWalkRef.current = onWalkToPoint;

  const transitionTargetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
    active: false,
  });

  const handlePresetChange = (next: CameraPreset) => {
    setCameraPreset(next);
    if (next !== 'follow') {
      const cfg = CAMERA_PRESETS[next];
      transitionTargetRef.current = {
        pos: new THREE.Vector3(...cfg.pos),
        target: new THREE.Vector3(...cfg.target),
        active: true,
      };
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let disposed = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd9f0ff);
    scene.fog = new THREE.Fog(0xd9f0ff, 34, 68);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 110);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;

    // Warm sunlit lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xe8dfd3, 0.75);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff6ea, 1.9);
    sun.position.set(11, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.18;
    controls.minDistance = 4.5;
    controls.maxDistance = 30;
    controls.target.set(...CAMERA_PRESETS.overview.target);

    const studio = buildStudioEnvironment(scene);

    // Expanding Sims green ground click target ring
    const clickRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d43b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.38, 28),
      clickRingMat,
    );
    clickRing.rotation.x = -Math.PI / 2;
    clickRing.position.y = 0.056;
    scene.add(clickRing);
    let clickRingLife = 0;

    // Spawn Sims character rigs synchronously
    const rigs = new Map<string, AgentRigInstance>();
    for (const intent of intentsRef.current) {
      const rig = createAgentRigInstance(intent.persona);
      const ent = entitiesRef.current[intent.persona.id];
      if (ent) {
        const wp = floorToWorld({ x: ent.x, y: ent.y });
        rig.root.position.set(wp.x, 0, wp.z);
      }
      scene.add(rig.root);
      rigs.set(intent.persona.id, rig);
    }

    // Raycast click-to-select & click-to-walk
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (moved > 6) {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);

      const hitMeshes = Array.from(rigs.values()).map((r) => r.hitMesh);
      const agentHits = raycaster.intersectObjects(hitMeshes, false);
      if (agentHits.length > 0) {
        const agentId = agentHits[0]?.object.userData['agentId'];
        if (typeof agentId === 'string') {
          onSelectRef.current(agentId);
          return;
        }
      }

      const floorHits = raycaster.intersectObject(studio.floorMesh, false);
      if (floorHits.length > 0) {
        const pt3 = floorHits[0]!.point;
        const floorPt = worldToFloor(pt3.x, pt3.z);
        const clamped: Point = {
          x: Math.max(40, Math.min(920, floorPt.x)),
          y: Math.max(44, Math.min(496, floorPt.y)),
        };
        const roomId = detectRoomAtPoint(clamped);

        clickRing.position.set(pt3.x, 0.056, pt3.z);
        clickRing.scale.setScalar(1);
        clickRingLife = 1;
        onWalkRef.current(roomId, clamped);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize handling
    const ro = new ResizeObserver(() => {
      if (disposed) {
        return;
      }
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // 60fps Animation & Projection Loop
    let rafId = 0;
    let lastTime = performance.now();
    const projVec = new THREE.Vector3();

    const animate = (now: number) => {
      if (disposed) {
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Update Approval Glassroom floating coral beacon
      studio.beaconMesh.rotation.y += dt * 1.1;
      studio.beaconMesh.position.y = 1.32 + Math.sin(now * 0.003) * 0.08;
      studio.beaconMat.emissiveIntensity =
        pendingCountRef.current > 0
          ? 0.55 + Math.sin(now * 0.006) * 0.35
          : 0.15;

      // Animate espresso steam puffs & server rack LEDs
      studio.steamPuffs.forEach((puff, idx) => {
        const phase = ((now * 0.00055 + idx * 0.33) % 1);
        puff.position.y = 1.38 + phase * 0.65;
        puff.scale.setScalar(0.65 + phase * 0.85);
        const mat = puff.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - phase) * 0.45;
      });
      studio.serverLeds.forEach((ledMat, idx) => {
        ledMat.emissiveIntensity =
          0.35 + Math.abs(Math.sin(now * 0.004 + idx * 1.3)) * 0.75;
      });

      // Update click ring pulse
      if (clickRingLife > 0) {
        clickRingLife = Math.max(0, clickRingLife - dt * 2.2);
        clickRing.scale.setScalar(1 + (1 - clickRingLife) * 1.8);
        clickRingMat.opacity = clickRingLife * 0.85;
      } else {
        clickRingMat.opacity = 0;
      }

      // Sync characters with floorEngine entities
      for (const intent of intentsRef.current) {
        const entity = entitiesRef.current[intent.persona.id];
        const rig = rigs.get(intent.persona.id);
        const screenMat = studio.screenMatsByAgent[intent.persona.id];

        if (screenMat) {
          screenMat.emissiveIntensity =
            intent.state === 'working' ? 0.85 : 0.2;
        }

        if (!entity || !rig) {
          continue;
        }

        const targetPos = floorToWorld({ x: entity.x, y: entity.y });
        const statusMeta = AGENT_STATUS_META[intent.state];

        const atHomeSpot =
          !entity.isMoving &&
          Math.hypot(
            entity.x - intent.persona.homeSpot.x,
            entity.y - intent.persona.homeSpot.y,
          ) < 14;
        const atLoungeSofa =
          !entity.isMoving &&
          Math.hypot(entity.x - 534, entity.y - 428) < 22;
        const isSeated = !statusMeta.needsUser && (atHomeSpot || atLoungeSofa);
        const isDeskChair =
          isSeated &&
          atHomeSpot &&
          intent.persona.id !== 'knowledge-librarian';

        const seatWorldZ = isDeskChair ? targetPos.z + 0.12 : targetPos.z;
        const dx = targetPos.x - rig.root.position.x;
        const dz = seatWorldZ - rig.root.position.z;

        rig.root.position.set(targetPos.x, 0, seatWorldZ);

        // Smooth rotation toward movement direction, chair/desk, or camera
        let desiredYaw = rig.root.rotation.y;
        if (entity.isMoving && Math.hypot(dx, dz) > 0.002) {
          desiredYaw = Math.atan2(dx, dz);
        } else if (statusMeta.needsUser) {
          desiredYaw = 0; // face camera & wave when needing user
        } else if (isSeated) {
          if (intent.persona.id === 'knowledge-librarian' && atHomeSpot) {
            desiredYaw = Math.atan2(464 - 432, 472 - 454); // face reading table
          } else {
            desiredYaw = Math.PI; // face monitor or out from sofa
          }
        } else if (intent.state === 'working') {
          desiredYaw = Math.PI;
        }

        // Shortest-angle yaw lerp
        let angleDiff = desiredYaw - rig.root.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        rig.root.rotation.y += angleDiff * Math.min(1, dt * 10);

        const nextAnim = entity.isMoving
          ? 'walk'
          : statusMeta.needsUser
            ? 'attention'
            : isSeated
              ? intent.state === 'working'
                ? 'sit_work'
                : 'sit_idle'
              : intent.state === 'working'
                ? 'work'
                : 'idle';
        const isSelected = intent.persona.id === selectedIdRef.current;
        rig.setAnimState(nextAnim);
        rig.setPlumbobMood(intent.state, isSelected);
        rig.update(dt);

        // Selection / Need-Attention Sims ground ring
        if (statusMeta.needsUser) {
          rig.ringMat.color.setHex(statusMeta.threeHex);
          rig.ringMat.opacity = 0.5 + Math.sin(now * 0.007) * 0.35;
        } else if (isSelected) {
          rig.ringMat.color.setHex(statusMeta.threeHex);
          rig.ringMat.opacity = 0.85;
        } else {
          rig.ringMat.opacity = 0;
        }

        // Project 3D head+Plumbob coordinate -> crisp HTML overlay position
        const labelEl = labelRefs.current[intent.persona.id];
        if (labelEl) {
          const cw = container.clientWidth;
          const ch = container.clientHeight;
          projVec.set(targetPos.x, isSeated ? 2.3 : 2.55, seatWorldZ);
          projVec.project(camera);

          if (projVec.z > 1) {
            labelEl.style.opacity = '0';
          } else {
            const sx = (projVec.x * 0.5 + 0.5) * cw;
            const sy = (-projVec.y * 0.5 + 0.5) * ch;
            labelEl.style.opacity = '1';
            labelEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          }
        }
      }

      // Camera preset smoothing or Follow Agent mode
      if (presetRef.current === 'follow') {
        const selectedEnt = entitiesRef.current[selectedIdRef.current];
        if (selectedEnt) {
          const wPos = floorToWorld({ x: selectedEnt.x, y: selectedEnt.y });
          controls.target.lerp(new THREE.Vector3(wPos.x, 0.9, wPos.z), dt * 4);
        }
      } else if (transitionTargetRef.current.active) {
        camera.position.lerp(transitionTargetRef.current.pos, dt * 5);
        controls.target.lerp(transitionTargetRef.current.target, dt * 5);
        if (
          camera.position.distanceTo(transitionTargetRef.current.pos) < 0.08 &&
          controls.target.distanceTo(transitionTargetRef.current.target) < 0.08
        ) {
          transitionTargetRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      for (const rig of rigs.values()) {
        rig.dispose();
      }
      rigs.clear();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [entitiesRef]);

  return (
    <div
      className={
        fullPage
          ? 'relative h-full w-full overflow-hidden bg-[#FAF8F5]'
          : 'relative h-[540px] w-full overflow-hidden rounded-2xl border border-[#EBEBEB] bg-[#FAF8F5]'
      }
    >
      {/* WebGL Canvas Mount */}
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Screen-Projected Floating Nameplates & Speech Bubbles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {intents.map((intent) => {
          const isSelected = intent.persona.id === selectedAgentId;
          const meta = AGENT_STATUS_META[intent.state];
          return (
            <div
              key={intent.persona.id}
              ref={(el) => {
                labelRefs.current[intent.persona.id] = el;
              }}
              style={{ opacity: 0 }}
              className="absolute top-0 left-0 flex flex-col items-center gap-1 will-change-transform"
            >
              {showBubbles ? (
                <div
                  style={{
                    backgroundColor: meta.bubbleBg,
                    borderColor: meta.bubbleBorder,
                    color: meta.bubbleText,
                  }}
                  className="inline-flex max-w-[195px] items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shadow-sm"
                >
                  {meta.needsUser ? (
                    <span
                      style={{ backgroundColor: meta.hex }}
                      className="shrink-0 rounded-full px-1.5 py-px text-[8px] font-extrabold uppercase tracking-wider text-white"
                    >
                      {meta.shortLabel}
                    </span>
                  ) : null}
                  <span className="truncate">{intent.bubble}</span>
                </div>
              ) : null}
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-xs ${
                  isSelected
                    ? 'border-[#222222] bg-[#222222] text-white'
                    : 'border-[#EBEBEB] bg-white/95 text-[#222222]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.hex }}
                />
                {intent.persona.displayName}
              </div>
            </div>
          );
        })}
      </div>

      {/* Top-Left Camera Presets */}
      <div className="absolute top-3.5 left-4 flex flex-wrap gap-1 rounded-full border border-[#DDDDDD] bg-white/92 p-1 shadow-sm backdrop-blur">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'follow', label: 'Follow' },
            { id: 'engineering', label: 'Eng Bay' },
            { id: 'approval', label: 'Approval' },
            { id: 'lounge', label: 'Library' },
            { id: 'media', label: 'Media' },
          ] as const
        ).map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handlePresetChange(preset.id)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              cameraPreset === preset.id
                ? 'bg-[#222222] text-white'
                : 'text-[#6A6A6A] hover:bg-[#F7F7F7] hover:text-[#222222]'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Top-Right Status Color Legend */}
      <div className="pointer-events-none absolute top-3.5 right-4 hidden items-center gap-2 rounded-full border border-[#DDDDDD] bg-white/92 px-3 py-1.5 shadow-sm backdrop-blur xl:flex">
        {(
          [
            'waiting_approval',
            'needs_input',
            'needs_config',
            'blocked_error',
            'working',
            'idle',
          ] as AgentActivityState[]
        ).map((key) => {
          const meta = AGENT_STATUS_META[key];
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#222222]"
            >
              <span
                className="inline-block h-2.5 w-2.5 rotate-45 border border-white shadow-2xs"
                style={{ backgroundColor: meta.hex }}
              />
              {meta.shortLabel}
            </span>
          );
        })}
      </div>

      {!fullPage ? (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-[#EBEBEB] bg-white/88 px-3 py-1 text-[11px] font-medium text-[#6A6A6A] backdrop-blur">
          Drag to orbit · Scroll to zoom · Click floor to walk · Click Sim to select
        </div>
      ) : null}
    </div>
  );
}
