import { Code2, Copy, MessageSquare, Moon, Sun, Terminal } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  CHAMPION_ASSET_VERSION,
  LOL_CHAMPIONS,
  RUNETERRA_REGIONS,
  type RealAgentDto,
  type RuneterraRegionId,
  useHqStore,
} from '../../store/hqStore.js';
import {
  type ChampionRig3D,
  type JungleMonsterRig3D,
  RIFT_SIZE,
  RIFT_ZONE_LABELS,
  RIFT_ZONE_ORDER,
  RIFT_ZONE_PLAQUES,
  buildRiftMinimapCache,
  buildSummonersRiftWorld,
  createChampionRig3D,
  createJungleMonster3D,
  createMovePingMesh,
  createSlashArc3D,
  fromWorld3,
  getRiftHeight,
  hitRiftLandmark,
  isWalkableRift,
  regionAtRift,
  toWorld3,
} from './summonersRift3D.js';

const STATUS_WORLD_COLOR: Record<string, string> = {
  working: '#10b981',
  idle: '#0ac8b9',
  input: '#f59e0b',
  setup: '#a855f7',
  alert: '#ef4444',
};

const STATUS_LABEL: Record<string, string> = {
  working: 'Working',
  idle: 'Active',
  input: 'Needs Input',
  setup: 'Setup',
  alert: 'Alert',
};

const CHAMPION_ACCENT: Record<string, string> = Object.fromEntries(
  LOL_CHAMPIONS.map((c) => [c.id, c.accent]),
);

const DEFAULT_DIST = 108;
const MIN_DIST = 26;
const MAX_DIST = 138;
const DEFAULT_PITCH = 0.88;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

type CameraPreset = 'iso' | 'low' | 'orbit';

interface AnimAgent extends RealAgentDto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: number;
  heading: number;
  phaseOffset: number;
  walking: boolean;
  walkCycle: number;
  combatElapsed: number;
}

interface BattleState {
  kind: 0 | 1 | 2 | 3;
  hp: number;
  maxHp: number;
  displayHp: number;
  hitFlash: number;
  recoil: number;
  respawnTimer: number;
  lastSwingBucket: number;
  rig: JungleMonsterRig3D;
}

const TOUR_STEPS = [
  {
    mode: 'closeup' as const,
    regionId: 'demacia' as RuneterraRegionId,
    title: "Welcome to 3D Summoner's Rift",
    body: 'Blue Base sits bottom-left, Red Base top-right, with Top/Mid/Bot lanes, River, Baron Pit, and Dragon Pit. Switch between Iso, Low, Orbit, and Day/Dusk anytime.',
  },
  {
    mode: 'closeup' as const,
    regionId: 'icathia' as RuneterraRegionId,
    title: 'Blue Sentinel Altar (Settings)',
    body: 'Click the glowing Blue Sentinel Altar in Blue Jungle to open Environment (.env) settings directly.',
  },
  {
    mode: 'closeup' as const,
    regionId: 'ionia' as RuneterraRegionId,
    title: 'Mid Lane — 3D Champions & Minions',
    body: 'Active AGY & OpenCode sessions appear as articulated 3D PBR LoL champions battling jungle monsters while they work, framed by volumetric Nexus spires, Baron Nashor, and the Elemental Drake.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-agent-deck',
    title: 'Left Sidebar: Active Sessions',
    body: 'Lists every active AGY CLI and OpenCode Sandbox session with git branch status. Clicking a row glides the 3D camera directly to that champion.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-top-nav',
    title: 'Telemetry & Shortcuts',
    body: 'Track Working, Needs Input, and Idle squads live. Press Alt+N for the next waiting session, Ctrl+K for Command Palette, or 0 to fit the whole Rift.',
  },
];

export const SummonersRiftCanvas = memo(function SummonersRiftCanvas() {
  const realAgents = useHqStore((s) => s.realAgents);
  const gitStatuses = useHqStore((s) => s.gitStatuses);
  const regionLabels = useHqStore((s) => s.regionLabels);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const agentFocusNonce = useHqStore((s) => s.agentFocusNonce);
  const tourActive = useHqStore((s) => s.tourActive);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const openWorkspaceTool = useHqStore((s) => s.openWorkspaceTool);
  const pushToast = useHqStore((s) => s.pushToast);
  const updateVillageAgentPos = useHqStore((s) => s.updateVillageAgentPos);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const setTourActive = useHqStore((s) => s.setTourActive);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);
  const zoomTextRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [atmosphere, setAtmosphere] = useState<'day' | 'dusk'>('day');
  const atmosphereRef = useRef<'day' | 'dusk'>('day');
  atmosphereRef.current = atmosphere;

  const [camPreset, setCamPreset] = useState<CameraPreset>('iso');
  const [activeRegionId, setActiveRegionId] = useState<'world' | RuneterraRegionId>('world');
  const [tourIdx, setTourIdx] = useState(0);
  const [tourRect, setTourRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    closeup: boolean;
  } | null>(null);

  const camRef = useRef({
    tx: 0,
    tz: 0,
    targetTx: 0,
    targetTz: 0,
    dist: DEFAULT_DIST,
    targetDist: DEFAULT_DIST,
    azimuth: 0,
    targetAzimuth: 0,
    pitch: DEFAULT_PITCH,
    targetPitch: DEFAULT_PITCH,
    follow: false,
  });

  const agentsRef = useRef<AnimAgent[]>([]);
  const realAgentsRef = useRef(realAgents);
  realAgentsRef.current = realAgents;
  const regionLabelsRef = useRef(regionLabels);
  regionLabelsRef.current = regionLabels;
  const lastFocusNonceRef = useRef(0);
  const selectedRef = useRef(selectedVillageAgentId);
  selectedRef.current = selectedVillageAgentId;

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of realAgents) {
      const rid = a.regionId ?? RUNETERRA_REGIONS.find((r) => r.name === a.zone)?.id;
      if (rid) counts[rid] = (counts[rid] ?? 0) + 1;
    }
    return counts;
  }, [realAgents]);

  const focusFullRift = useCallback((immediate = false) => {
    setActiveRegionId('world');
    setCamPreset('iso');
    const c = camRef.current;
    c.follow = false;
    c.targetTx = 0;
    c.targetTz = 0;
    c.targetDist = DEFAULT_DIST;
    c.targetAzimuth = 0;
    c.targetPitch = DEFAULT_PITCH;
    if (immediate) {
      c.tx = c.targetTx;
      c.tz = c.targetTz;
      c.dist = c.targetDist;
      c.azimuth = c.targetAzimuth;
      c.pitch = c.targetPitch;
    }
  }, []);

  const focusZone = useCallback((regId: RuneterraRegionId, immediate = false) => {
    const reg = RUNETERRA_REGIONS.find((r) => r.id === regId);
    if (!reg) return;
    setActiveRegionId(regId);
    const c = camRef.current;
    c.follow = false;
    c.targetTx = reg.cx - RIFT_SIZE / 2;
    c.targetTz = reg.cy - RIFT_SIZE / 2;
    c.targetDist = regId === 'ionia' ? 48 : 42;
    c.targetPitch = 0.78;
    if (immediate) {
      c.tx = c.targetTx;
      c.tz = c.targetTz;
      c.dist = c.targetDist;
      c.pitch = c.targetPitch;
    }
  }, []);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    setCamPreset(preset);
    const c = camRef.current;
    if (preset === 'iso') {
      c.targetAzimuth = 0;
      c.targetPitch = DEFAULT_PITCH;
    } else if (preset === 'low') {
      c.targetPitch = 0.56;
      c.targetDist = Math.min(c.targetDist, 72);
    } else {
      c.targetAzimuth = 0.66;
      c.targetPitch = 0.7;
    }
  }, []);

  // Sync agents into 3D state
  useEffect(() => {
    const prevMap = new Map(agentsRef.current.map((a) => [a.id, a]));
    agentsRef.current = realAgents.map((ra, idx) => {
      const prev = prevMap.get(ra.id);
      if (prev) {
        return {
          ...ra,
          x: prev.x,
          y: prev.y,
          vx: prev.vx,
          vy: prev.vy,
          targetX: clamp(ra.posX, 6, 94),
          targetY: clamp(ra.posY, 6, 94),
          facing: prev.facing,
          heading: prev.heading,
          phaseOffset: prev.phaseOffset,
          walking: prev.walking,
          walkCycle: prev.walkCycle,
          combatElapsed: prev.combatElapsed,
        };
      }
      const startX = clamp(ra.posX ?? ra.homeX, 6, 94);
      const startY = clamp(ra.posY ?? ra.homeY, 6, 94);
      return {
        ...ra,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        targetX: startX,
        targetY: startY,
        facing: 1,
        heading: Math.PI * 0.25,
        phaseOffset: (idx * 1.37) % (Math.PI * 2),
        walking: false,
        walkCycle: 0,
        combatElapsed: ((idx * 317) % 1150) / 1000,
      };
    });
  }, [realAgents]);

  useEffect(() => {
    if (
      !selectedVillageAgentId ||
      agentFocusNonce === 0 ||
      agentFocusNonce === lastFocusNonceRef.current ||
      tourActive
    ) {
      return;
    }
    lastFocusNonceRef.current = agentFocusNonce;
    const anim = agentsRef.current.find((a) => a.id === selectedVillageAgentId);
    const fallback = realAgentsRef.current.find((a) => a.id === selectedVillageAgentId);
    const ax = anim ? anim.x : (fallback?.posX ?? fallback?.homeX);
    const ay = anim ? anim.y : (fallback?.posY ?? fallback?.homeY);
    if (ax == null || ay == null) return;
    const c = camRef.current;
    c.targetTx = clamp(ax, 6, 94) - RIFT_SIZE / 2;
    c.targetTz = clamp(ay, 6, 94) - RIFT_SIZE / 2;
    c.targetDist = Math.min(c.targetDist, 38);
    c.targetPitch = 0.78;
    c.follow = true;
    const rid = fallback?.regionId ?? regionAtRift(ax, ay)?.id;
    if (rid) setActiveRegionId(rid);
  }, [selectedVillageAgentId, agentFocusNonce, tourActive]);

  useEffect(() => {
    if (!localStorage.getItem('vh-onboarding-done')) {
      const t = setTimeout(() => {
        setTourIdx(0);
        setTourActive(true);
      }, 450);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [setTourActive]);

  useEffect(() => {
    if (!tourActive) {
      setTourRect(null);
      return;
    }
    const step = TOUR_STEPS[tourIdx];
    if (!step) return;
    if (step.mode === 'closeup') {
      focusZone(step.regionId, true);
      const gc = containerRef.current?.getBoundingClientRect();
      if (gc) {
        setTourRect({
          left: gc.left + (gc.width - 240) / 2,
          top: gc.top + (gc.height - 190) / 2,
          width: 240,
          height: 190,
          closeup: true,
        });
      }
    } else {
      focusFullRift();
      const el = document.querySelector(step.selector);
      const r = el?.getBoundingClientRect();
      if (r) {
        setTourRect({
          left: r.left - 4,
          top: r.top - 4,
          width: r.width + 8,
          height: r.height + 8,
          closeup: false,
        });
      }
    }
  }, [tourActive, tourIdx, focusZone, focusFullRift]);

  // Main Three.js + Hextech 2D Overlay Render Loop
  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = webglCanvasRef.current;
    const hudCanvas = hudCanvasRef.current;
    const mini = miniRef.current;
    if (!container || !glCanvas || !hudCanvas || !mini) return;
    const hudCtx = hudCanvas.getContext('2d');
    const miniCtx = mini.getContext('2d', { alpha: false });
    if (!hudCtx || !miniCtx) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed');
      return;
    }

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x132642, 0.0036);
    scene.fog = fog;
    renderer.setClearColor(0x0f1f36, 1);

    // IBL Reflections via RoomEnvironment
    let pmremGen: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      pmremGen = new THREE.PMREMGenerator(renderer);
      roomEnv = new RoomEnvironment();
      envRT = pmremGen.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.58;
    } catch {
      scene.environment = null;
    }

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 420);

    const hemiLight = new THREE.HemisphereLight(0xc8eaff, 0x3b5239, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
    sunLight.position.set(-42, 68, 48);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 200;
    sunLight.shadow.camera.left = -58;
    sunLight.shadow.camera.right = 58;
    sunLight.shadow.camera.top = 58;
    sunLight.shadow.camera.bottom = -58;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x6fa8ff, 0.45);
    fillLight.position.set(55, 32, -45);
    scene.add(fillLight);

    // Selective UnrealBloom Post-Processing
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.32, 0.55, 0.85);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
      bloomPass = null;
    }

    const world = buildSummonersRiftWorld();
    scene.add(world.group);

    const miniCache = buildRiftMinimapCache();

    const championRigs = new Map<string, { rig: ChampionRig3D; spriteId: string }>();
    const battles = new Map<string, BattleState>();
    const movePings: Array<{
      mesh: THREE.Mesh;
      life: number;
      maxLife: number;
      dispose: () => void;
    }> = [];
    const slashArcs: Array<{
      mesh: THREE.Mesh;
      life: number;
      maxLife: number;
      dispose: () => void;
    }> = [];
    const combatPops: Array<{
      wx: number;
      wy: number;
      wz: number;
      text: string;
      color: string;
      life: number;
      maxLife: number;
    }> = [];

    const syncSizes = () => {
      const box = container.getBoundingClientRect();
      const w = Math.max(160, Math.floor(box.width - 16));
      const h = Math.max(120, Math.floor(box.height - 16));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.setSize(w, h);
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (hudCanvas.width !== bw || hudCanvas.height !== bh) {
        hudCanvas.width = bw;
        hudCanvas.height = bh;
      }
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h, dpr };
    };

    let viewSize = syncSizes();
    const resizeObs = new ResizeObserver(() => {
      viewSize = syncSizes();
    });
    resizeObs.observe(container);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const groundHitPt = new THREE.Vector3();
    const projVec = new THREE.Vector3();

    const hideTooltip = () => {
      const el = tooltipRef.current;
      if (el && el.style.opacity !== '0') el.style.opacity = '0';
    };
    const showTooltip = (text: string, x: number, y: number) => {
      const el = tooltipRef.current;
      if (!el) return;
      if (el.textContent !== text) el.textContent = text;
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      if (el.style.opacity !== '1') el.style.opacity = '1';
    };

    const projectToScreen = (wx: number, wy: number, wz: number) => {
      projVec.set(wx, wy, wz).project(camera);
      if (projVec.z < -1 || projVec.z > 1) return null;
      return {
        x: (projVec.x * 0.5 + 0.5) * viewSize.w,
        y: (-projVec.y * 0.5 + 0.5) * viewSize.h,
      };
    };

    let appliedAtmosphere: 'day' | 'dusk' | null = null;
    const keysDown = new Set<string>();
    let rafId = 0;
    let lastNow = performance.now();
    let lastHudTextTime = 0;
    let lastCoordStr = '';
    let lastZoomStr = '';

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      const nowSec = now * 0.001;

      if (appliedAtmosphere !== atmosphereRef.current) {
        appliedAtmosphere = atmosphereRef.current;
        const isDusk = appliedAtmosphere === 'dusk';
        renderer.setClearColor(isDusk ? 0x070d1a : 0x0f1f36, 1);
        fog.color.setHex(isDusk ? 0x0b152a : 0x132642);
        fog.density = isDusk ? 0.0048 : 0.0036;
        hemiLight.color.setHex(isDusk ? 0x6b88d6 : 0xc2e7ff);
        hemiLight.groundColor.setHex(isDusk ? 0x1a2636 : 0x3b5239);
        hemiLight.intensity = isDusk ? 0.58 : 1.05;
        sunLight.color.setHex(isDusk ? 0x9ec5ff : 0xfff4dc);
        sunLight.intensity = isDusk ? 0.65 : 1.65;
        fillLight.color.setHex(isDusk ? 0xc084fc : 0x6fa8ff);
        fillLight.intensity = isDusk ? 0.58 : 0.45;
        renderer.toneMappingExposure = isDusk ? 0.92 : 1.1;
        scene.environmentIntensity = isDusk ? 0.3 : 0.58;
        if (bloomPass) {
          bloomPass.strength = isDusk ? 0.52 : 0.32;
          bloomPass.threshold = isDusk ? 0.76 : 0.85;
        }
        world.setAtmosphere(appliedAtmosphere);
      }

      const c = camRef.current;
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        const panSpeed = 0.65 * c.dist * dt;
        const sinA = Math.sin(c.azimuth);
        const cosA = Math.cos(c.azimuth);
        if (keysDown.has('w') || keysDown.has('ArrowUp')) {
          c.follow = false;
          c.targetTx -= sinA * panSpeed;
          c.targetTz -= cosA * panSpeed;
        }
        if (keysDown.has('s') || keysDown.has('ArrowDown')) {
          c.follow = false;
          c.targetTx += sinA * panSpeed;
          c.targetTz += cosA * panSpeed;
        }
        if (keysDown.has('a') || keysDown.has('ArrowLeft')) {
          c.follow = false;
          c.targetTx -= cosA * panSpeed;
          c.targetTz += sinA * panSpeed;
        }
        if (keysDown.has('d') || keysDown.has('ArrowRight')) {
          c.follow = false;
          c.targetTx += cosA * panSpeed;
          c.targetTz -= sinA * panSpeed;
        }
        if (keysDown.has('q')) c.targetAzimuth += 1.4 * dt;
        if (keysDown.has('e')) c.targetAzimuth -= 1.4 * dt;
      }

      if (c.follow && selectedRef.current) {
        const sel = agentsRef.current.find((a) => a.id === selectedRef.current);
        if (sel) {
          c.targetTx = sel.x - RIFT_SIZE / 2;
          c.targetTz = sel.y - RIFT_SIZE / 2;
        }
      }

      c.targetTx = clamp(c.targetTx, -46, 46);
      c.targetTz = clamp(c.targetTz, -46, 46);
      c.targetDist = clamp(c.targetDist, MIN_DIST, MAX_DIST);
      c.targetPitch = clamp(c.targetPitch, 0.36, 1.32);

      const ease = 1 - Math.exp(-10 * dt);
      c.tx += (c.targetTx - c.tx) * ease;
      c.tz += (c.targetTz - c.tz) * ease;
      c.dist += (c.targetDist - c.dist) * ease;
      c.azimuth += (c.targetAzimuth - c.azimuth) * ease;
      c.pitch += (c.targetPitch - c.pitch) * ease;

      const horiz = c.dist * Math.cos(c.pitch);
      camera.position.set(
        c.tx + Math.sin(c.azimuth) * horiz,
        c.dist * Math.sin(c.pitch),
        c.tz + Math.cos(c.azimuth) * horiz,
      );
      camera.lookAt(c.tx, 0.6, c.tz);

      world.update(nowSec, dt);

      const liveIds = new Set(agentsRef.current.map((a) => a.id));
      for (const [id, entry] of championRigs) {
        if (!liveIds.has(id)) {
          scene.remove(entry.rig.group);
          entry.rig.dispose();
          championRigs.delete(id);
        }
      }
      for (const [id, b] of battles) {
        if (!liveIds.has(id)) {
          scene.remove(b.rig.group);
          b.rig.dispose();
          battles.delete(id);
        }
      }

      const hudUnitBars: Array<{
        wx: number;
        wy: number;
        wz: number;
        label: string;
        status: RealAgentDto['status'];
        color: string;
        selected: boolean;
      }> = [];
      const hudHpBars: Array<{
        wx: number;
        wy: number;
        wz: number;
        hp: number;
        maxHp: number;
        displayHp: number;
      }> = [];

      const velEase = 1 - Math.exp(-11 * dt);
      for (const a of agentsRef.current) {
        const existing = championRigs.get(a.id);
        if (!existing || existing.spriteId !== a.spriteId) {
          if (existing) {
            scene.remove(existing.rig.group);
            existing.rig.dispose();
          }
          const rig = createChampionRig3D(a.spriteId, CHAMPION_ACCENT[a.spriteId] ?? '#0ac8b9');
          rig.hitMesh.userData.agentId = a.id;
          scene.add(rig.group);
          championRigs.set(a.id, { rig, spriteId: a.spriteId });
        }

        const rig = championRigs.get(a.id)?.rig;
        if (!rig) continue;

        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.08) {
          const maxSpeed = dist < 2.2 ? Math.max(2.0, dist * 4.5) : 9.5;
          a.vx += ((dx / dist) * maxSpeed - a.vx) * velEase;
          a.vy += ((dy / dist) * maxSpeed - a.vy) * velEase;
          const step = Math.hypot(a.vx * dt, a.vy * dt);
          if (step >= dist) {
            a.x = a.targetX;
            a.y = a.targetY;
            a.vx = 0;
            a.vy = 0;
            a.walking = false;
          } else {
            a.x += a.vx * dt;
            a.y += a.vy * dt;
            a.walking = true;
          }
          if (Math.abs(a.vx) > 0.25) a.facing = a.vx < 0 ? -1 : 1;
          a.heading = Math.atan2(dx, dy);
        } else {
          a.x = a.targetX;
          a.y = a.targetY;
          a.vx = 0;
          a.vy = 0;
          a.walking = false;
        }

        const wp = toWorld3(a.x, a.y);
        const isSelected = selectedRef.current === a.id;
        rig.group.position.copy(wp);
        rig.setSelected(isSelected);
        if (isSelected) rig.orbitPips.rotation.y += dt * 1.9;

        let strikeReady = false;
        let swingBucket = 0;
        let attackPhase = 0;
        let animState: 'idle' | 'walk' | 'attack' = 'idle';

        if (a.walking) {
          a.walkCycle += dt * 10;
          animState = 'walk';
        } else if (a.status === 'working') {
          const cycleLen = 1.15;
          a.combatElapsed += dt;
          attackPhase = (a.combatElapsed % cycleLen) / cycleLen;
          swingBucket = Math.floor(a.combatElapsed / cycleLen);
          animState = 'attack';
          a.heading = a.facing < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          if (attackPhase >= 0.42 && attackPhase < 0.52) {
            strikeReady = true;
          }
        }

        rig.animate(animState, nowSec + a.phaseOffset, attackPhase, a.heading);

        hudUnitBars.push({
          wx: wp.x,
          wy: wp.y + 5.15,
          wz: wp.z,
          label: a.name.length > 16 ? `${a.name.slice(0, 15)}…` : a.name,
          status: a.status,
          color: STATUS_WORLD_COLOR[a.status] ?? '#0ac8b9',
          selected: isSelected,
        });

        if (a.status === 'working' && !a.walking) {
          let b = battles.get(a.id);
          if (!b) {
            const reg = regionAtRift(a.x, a.y);
            const kind = (reg?.monsterKind ?? 0) as 0 | 1 | 2 | 3;
            const mRig = createJungleMonster3D(kind);
            scene.add(mRig.group);
            b = {
              kind,
              hp: 4,
              maxHp: 4,
              displayHp: 4,
              hitFlash: 0,
              recoil: 0,
              respawnTimer: 0,
              lastSwingBucket: swingBucket,
              rig: mRig,
            };
            battles.set(a.id, b);
          }

          if (b.respawnTimer > 0) {
            b.respawnTimer -= dt;
            b.rig.group.visible = false;
            if (b.respawnTimer <= 0) {
              b.hp = b.maxHp;
              b.displayHp = b.maxHp;
              b.rig.group.visible = true;
            }
          } else {
            b.rig.group.visible = true;
            if (strikeReady && swingBucket !== b.lastSwingBucket) {
              b.lastSwingBucket = swingBucket;
              b.hp -= 1;
              b.hitFlash = 1;
              b.recoil = 0.7;

              // True 3D horizontal crescent slash arc aligned to champion heading
              const arc = createSlashArc3D(CHAMPION_ACCENT[a.spriteId] ?? '#0ac8b9');
              arc.mesh.position.set(
                wp.x + Math.sin(a.heading) * 1.9,
                wp.y + 1.85,
                wp.z + Math.cos(a.heading) * 1.9,
              );
              arc.mesh.rotation.x = -Math.PI * 0.5;
              arc.mesh.rotation.z = a.heading - Math.PI * 0.5;
              scene.add(arc.mesh);
              slashArcs.push({ ...arc, life: 0.25, maxLife: 0.25 });

              const dmg = 135 + ((swingBucket * 37 + b.kind * 29) % 115);
              combatPops.push({
                wx: wp.x + a.facing * 3.4,
                wy: wp.y + 3.2,
                wz: wp.z,
                text: b.hp <= 0 ? 'CRIT!' : `-${dmg}`,
                color: b.hp <= 0 ? '#fde047' : '#f0e6d2',
                life: 0.75,
                maxLife: 0.75,
              });
              if (b.hp <= 0) {
                combatPops.push({
                  wx: wp.x + a.facing * 3.4,
                  wy: wp.y + 4.2,
                  wz: wp.z,
                  text: '+25g',
                  color: '#c8aa6e',
                  life: 0.9,
                  maxLife: 0.9,
                });
                b.respawnTimer = 1.6;
              }
            }

            b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
            b.recoil = Math.max(0, b.recoil - dt * 4);
            b.displayHp += (Math.max(0, b.hp) - b.displayHp) * (1 - Math.exp(-8 * dt));
            b.rig.setHitFlash(b.hitFlash);

            const mx = wp.x + a.facing * (3.4 + b.recoil);
            const mz = wp.z;
            const my = getRiftHeight(mx + RIFT_SIZE / 2, mz + RIFT_SIZE / 2);
            b.rig.group.position.set(mx, my + Math.sin(nowSec * 3 + a.phaseOffset) * 0.14, mz);
            b.rig.group.rotation.y = c.azimuth;

            hudHpBars.push({
              wx: mx,
              wy: my + 3.1,
              wz: mz,
              hp: Math.max(0, b.hp),
              maxHp: b.maxHp,
              displayHp: b.displayHp,
            });
          }
        } else {
          const b = battles.get(a.id);
          if (b) b.rig.group.visible = false;
        }
      }

      // Animate 3D slash arcs & ground pings
      for (let i = slashArcs.length - 1; i >= 0; i--) {
        const s = slashArcs[i]!;
        s.life -= dt;
        if (s.life <= 0) {
          scene.remove(s.mesh);
          s.dispose();
          slashArcs.splice(i, 1);
        } else {
          const prog = 1 - s.life / s.maxLife;
          const sc = 0.8 + prog * 1.1;
          s.mesh.scale.set(sc, sc, sc);
          (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - prog;
        }
      }

      for (let i = movePings.length - 1; i >= 0; i--) {
        const ping = movePings[i]!;
        ping.life -= dt;
        if (ping.life <= 0) {
          scene.remove(ping.mesh);
          ping.dispose();
          movePings.splice(i, 1);
        } else {
          const prog = 1 - ping.life / ping.maxLife;
          const sc = 0.6 + prog * 2.2;
          ping.mesh.scale.set(sc, sc, sc);
          (ping.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - prog;
        }
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // === Crisp Hextech 2D Overlay HUD ===
      hudCtx.clearRect(0, 0, viewSize.w, viewSize.h);

      // Hextech Gold-Framed Zone Plaques
      hudCtx.font = '700 10.5px Oswald, "Roboto Condensed", Arial, sans-serif';
      for (const reg of RUNETERRA_REGIONS) {
        const anchor = RIFT_ZONE_PLAQUES[reg.id];
        const wp = toWorld3(anchor.x, anchor.y);
        const sp = projectToScreen(wp.x, wp.y + anchor.h, wp.z);
        if (!sp || sp.x < -140 || sp.x > viewSize.w + 140 || sp.y < -30 || sp.y > viewSize.h + 30) {
          continue;
        }
        const customTag = regionLabelsRef.current[reg.id] ?? reg.repo;
        const text = `${anchor.label} · ${customTag.toUpperCase()}`;
        const tw = hudCtx.measureText(text).width;
        const pw = Math.ceil(tw + 28);
        const ph = 22;
        const px = Math.round(sp.x - pw / 2);
        const py = Math.round(sp.y - ph / 2);

        hudCtx.fillStyle = 'rgba(7, 17, 34, 0.92)';
        hudCtx.beginPath();
        hudCtx.roundRect(px, py, pw, ph, 4);
        hudCtx.fill();
        hudCtx.strokeStyle = 'rgba(200, 170, 110, 0.85)';
        hudCtx.lineWidth = 1.3;
        hudCtx.stroke();
        // Top metallic gleam
        hudCtx.strokeStyle = 'rgba(240, 230, 210, 0.22)';
        hudCtx.lineWidth = 1;
        hudCtx.beginPath();
        hudCtx.moveTo(px + 5, py + 1.5);
        hudCtx.lineTo(px + pw - 5, py + 1.5);
        hudCtx.stroke();

        // Colored diamond emblem
        hudCtx.fillStyle = reg.accent;
        hudCtx.beginPath();
        hudCtx.moveTo(px + 10, py + ph / 2 - 4);
        hudCtx.lineTo(px + 14, py + ph / 2);
        hudCtx.lineTo(px + 10, py + ph / 2 + 4);
        hudCtx.lineTo(px + 6, py + ph / 2);
        hudCtx.closePath();
        hudCtx.fill();

        hudCtx.fillStyle = '#f0e6d2';
        hudCtx.textBaseline = 'middle';
        hudCtx.fillText(text, px + 19, py + ph / 2 + 0.5);
      }

      // LoL-Style Overhead Champion Unit Bars with Gold Diamond Crest
      hudCtx.font = '600 10px "Roboto Condensed", Arial, sans-serif';
      for (const ub of hudUnitBars) {
        const sp = projectToScreen(ub.wx, ub.wy, ub.wz);
        if (!sp) continue;
        const bw = 72;
        const bh = 7;
        const bx = Math.round(sp.x - bw / 2);
        const by = Math.round(sp.y);

        // Name plate above bar
        const tw = hudCtx.measureText(ub.label).width;
        hudCtx.fillStyle = 'rgba(7, 17, 34, 0.90)';
        hudCtx.beginPath();
        hudCtx.roundRect(sp.x - tw / 2 - 6, by - 17, tw + 12, 14, 3);
        hudCtx.fill();
        hudCtx.strokeStyle = ub.selected ? 'rgba(200, 170, 110, 0.8)' : 'rgba(200, 170, 110, 0.32)';
        hudCtx.lineWidth = 1;
        hudCtx.stroke();
        hudCtx.fillStyle = '#f0e6d2';
        hudCtx.textAlign = 'center';
        hudCtx.textBaseline = 'middle';
        hudCtx.fillText(ub.label, sp.x, by - 10);
        hudCtx.textAlign = 'left';

        // Segmented status bar bezel
        hudCtx.fillStyle = '#060f1e';
        hudCtx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        hudCtx.strokeStyle = ub.selected ? '#c8aa6e' : 'rgba(200, 170, 110, 0.58)';
        hudCtx.lineWidth = 1.1;
        hudCtx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
        hudCtx.fillStyle = ub.color;
        hudCtx.fillRect(bx, by, bw, bh);
        // Glossy top highlight strip
        hudCtx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        hudCtx.fillRect(bx, by, bw, 2);
        // 4 subtle LoL HP tick dividers
        hudCtx.fillStyle = 'rgba(6, 15, 30, 0.72)';
        for (let t = 1; t < 4; t++) {
          hudCtx.fillRect(bx + (bw * t) / 4, by, 1, bh);
        }

        // Gold diamond crest pip on left
        const cx = bx - 5;
        const cy = by + bh / 2;
        hudCtx.fillStyle = '#091428';
        hudCtx.beginPath();
        hudCtx.moveTo(cx, cy - 6);
        hudCtx.lineTo(cx + 6, cy);
        hudCtx.lineTo(cx, cy + 6);
        hudCtx.lineTo(cx - 6, cy);
        hudCtx.closePath();
        hudCtx.fill();
        hudCtx.strokeStyle = '#c8aa6e';
        hudCtx.lineWidth = 1.2;
        hudCtx.stroke();
        hudCtx.fillStyle = ub.color;
        hudCtx.beginPath();
        hudCtx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        hudCtx.fill();
      }

      // Monster HP Bars
      for (const bar of hudHpBars) {
        const sp = projectToScreen(bar.wx, bar.wy, bar.wz);
        if (!sp) continue;
        const bw = 38;
        const bh = 5;
        const bx = Math.round(sp.x - bw / 2);
        const by = Math.round(sp.y);
        hudCtx.fillStyle = '#091428';
        hudCtx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        hudCtx.fillStyle = '#f0e6d2';
        hudCtx.fillRect(bx, by, Math.max(0, Math.round((bw * bar.displayHp) / bar.maxHp)), bh);
        hudCtx.fillStyle = bar.hp <= 1 ? '#f59e0b' : '#ef4444';
        hudCtx.fillRect(bx, by, Math.max(0, Math.round((bw * bar.hp) / bar.maxHp)), bh);
      }

      // Floating combat numbers
      if (combatPops.length > 0) {
        hudCtx.font = '700 12px "JetBrains Mono", monospace';
        hudCtx.textAlign = 'center';
        hudCtx.textBaseline = 'middle';
        for (let i = combatPops.length - 1; i >= 0; i--) {
          const pop = combatPops[i]!;
          pop.life -= dt;
          pop.wy += dt * 2.1;
          if (pop.life <= 0) {
            combatPops.splice(i, 1);
            continue;
          }
          const sp = projectToScreen(pop.wx, pop.wy, pop.wz);
          if (!sp) continue;
          hudCtx.globalAlpha = Math.min(1, pop.life / 0.28);
          hudCtx.lineWidth = 3;
          hudCtx.strokeStyle = '#091428';
          hudCtx.strokeText(pop.text, sp.x, sp.y);
          hudCtx.fillStyle = pop.color;
          hudCtx.fillText(pop.text, sp.x, sp.y);
        }
        hudCtx.globalAlpha = 1;
        hudCtx.textAlign = 'left';
      }

      // Tactical Minimap + Gold Frustum Trapezoid
      miniCtx.drawImage(miniCache, 0, 0);
      const miniScale = mini.width / RIFT_SIZE;
      for (const a of agentsRef.current) {
        miniCtx.fillStyle = STATUS_WORLD_COLOR[a.status] ?? '#0ac8b9';
        miniCtx.beginPath();
        miniCtx.arc(a.x * miniScale, a.y * miniScale, 4.4, 0, Math.PI * 2);
        miniCtx.fill();
        miniCtx.strokeStyle = '#091428';
        miniCtx.lineWidth = 1.4;
        miniCtx.stroke();
      }
      const corners = [
        new THREE.Vector2(-1, -1),
        new THREE.Vector2(1, -1),
        new THREE.Vector2(1, 1),
        new THREE.Vector2(-1, 1),
      ];
      miniCtx.strokeStyle = '#f0e6d2';
      miniCtx.lineWidth = 1.5;
      miniCtx.beginPath();
      let started = false;
      for (const ndc of corners) {
        raycaster.setFromCamera(ndc, camera);
        if (raycaster.ray.intersectPlane(groundPlane, groundHitPt)) {
          const rp = fromWorld3(groundHitPt.x, groundHitPt.z);
          const mx = clamp(rp.x, 0, RIFT_SIZE) * miniScale;
          const my = clamp(rp.y, 0, RIFT_SIZE) * miniScale;
          if (!started) {
            miniCtx.moveTo(mx, my);
            started = true;
          } else miniCtx.lineTo(mx, my);
        }
      }
      if (started) {
        miniCtx.closePath();
        miniCtx.stroke();
      }

      if (now - lastHudTextTime > 120) {
        lastHudTextTime = now;
        const coord = `${Math.round(c.tx + RIFT_SIZE / 2)}, ${Math.round(c.tz + RIFT_SIZE / 2)}`;
        if (coord !== lastCoordStr && coordsRef.current) {
          lastCoordStr = coord;
          coordsRef.current.textContent = coord;
        }
        const zoomPct = `${Math.round((DEFAULT_DIST / c.dist) * 100)}%`;
        if (zoomPct !== lastZoomStr && zoomTextRef.current) {
          lastZoomStr = zoomPct;
          zoomTextRef.current.textContent = zoomPct;
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    // Pointer & Keyboard Controls
    let dragMode: 'none' | 'pan' | 'orbit' = 'none';
    let dragStartX = 0;
    let dragStartY = 0;
    let didDrag = false;
    const panAnchor = new THREE.Vector3();
    let orbitStartAz = 0;
    let orbitStartPitch = 0;

    const getNdc = (clientX: number, clientY: number) => {
      const rect = glCanvas.getBoundingClientRect();
      pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      return rect;
    };

    const pickAgent = (clientX: number, clientY: number): AnimAgent | null => {
      getNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hitMeshes = Array.from(championRigs.values()).map((r) => r.rig.hitMesh);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits[0]) {
        const id = hits[0].object.userData.agentId as string | undefined;
        return agentsRef.current.find((a) => a.id === id) ?? null;
      }
      return null;
    };

    const pickGround = (clientX: number, clientY: number): THREE.Vector3 | null => {
      getNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(groundPlane, groundHitPt)) return groundHitPt.clone();
      return null;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onDown = (e: PointerEvent) => {
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      didDrag = false;
      if (e.button === 2 || e.shiftKey || e.button === 1) {
        dragMode = 'orbit';
        orbitStartAz = camRef.current.targetAzimuth;
        orbitStartPitch = camRef.current.targetPitch;
      } else {
        dragMode = 'pan';
        const hit = pickGround(e.clientX, e.clientY);
        if (hit) panAnchor.copy(hit);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (dragMode === 'orbit') {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 3) didDrag = true;
        camRef.current.targetAzimuth = orbitStartAz - dx * 0.008;
        camRef.current.targetPitch = clamp(orbitStartPitch + dy * 0.006, 0.36, 1.32);
        hideTooltip();
        return;
      }
      if (dragMode === 'pan') {
        if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 4) {
          didDrag = true;
          camRef.current.follow = false;
        }
        if (didDrag) {
          const hit = pickGround(e.clientX, e.clientY);
          if (hit) {
            camRef.current.targetTx -= hit.x - panAnchor.x;
            camRef.current.targetTz -= hit.z - panAnchor.z;
          }
          hideTooltip();
          return;
        }
      }

      const rect = glCanvas.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        hideTooltip();
        return;
      }
      const hitAgent = pickAgent(e.clientX, e.clientY);
      if (hitAgent) {
        showTooltip(
          `${hitAgent.name} · ${hitAgent.occupation} (${hitAgent.zone})`,
          e.clientX + 12,
          e.clientY - 28,
        );
        return;
      }
      const gPt = pickGround(e.clientX, e.clientY);
      if (gPt) {
        const rp = fromWorld3(gPt.x, gPt.z);
        const landmark = hitRiftLandmark(rp.x, rp.y);
        if (landmark?.view) {
          showTooltip(
            `${landmark.landmark} · Click to open ${landmark.view}`,
            e.clientX + 12,
            e.clientY - 28,
          );
          return;
        }
        const reg = regionAtRift(rp.x, rp.y);
        if (reg) {
          const lbl = regionLabelsRef.current[reg.id] ?? reg.repo;
          showTooltip(`${RIFT_ZONE_LABELS[reg.id]} · ${lbl}`, e.clientX + 12, e.clientY - 28);
          return;
        }
      }
      hideTooltip();
    };

    const onUp = (e: PointerEvent) => {
      const wasMode = dragMode;
      const wasDrag = didDrag;
      dragMode = 'none';
      if (wasMode === 'none' || wasDrag || e.button === 2) return;

      const hitAgent = pickAgent(e.clientX, e.clientY);
      if (hitAgent) {
        const c = camRef.current;
        c.targetTx = hitAgent.x - RIFT_SIZE / 2;
        c.targetTz = hitAgent.y - RIFT_SIZE / 2;
        c.targetDist = Math.min(c.targetDist, 38);
        c.follow = true;
        const rid = hitAgent.regionId ?? regionAtRift(hitAgent.x, hitAgent.y)?.id;
        if (rid) setActiveRegionId(rid);
        void openAgentChat(hitAgent.id);
        return;
      }

      const gPt = pickGround(e.clientX, e.clientY);
      if (!gPt) return;
      const rp = fromWorld3(gPt.x, gPt.z);

      const landmark = hitRiftLandmark(rp.x, rp.y);
      if (landmark?.view) {
        setActiveView(landmark.view);
        return;
      }

      if (isWalkableRift(rp.x, rp.y) && selectedRef.current) {
        const active = agentsRef.current.find((a) => a.id === selectedRef.current);
        if (active) {
          const tx = Math.round(rp.x * 10) / 10;
          const ty = Math.round(rp.y * 10) / 10;
          active.targetX = tx;
          active.targetY = ty;
          void updateVillageAgentPos(active.id, tx, ty);

          const ping = createMovePingMesh();
          ping.mesh.position.set(gPt.x, getRiftHeight(tx, ty) + 0.14, gPt.z);
          scene.add(ping.mesh);
          movePings.push({ ...ping, life: 0.65, maxLife: 0.65 });
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camRef.current.targetDist = clamp(
        camRef.current.targetDist * (e.deltaY < 0 ? 0.88 : 1.13),
        MIN_DIST,
        MAX_DIST,
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      )
        return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          camRef.current.targetDist = clamp(camRef.current.targetDist * 0.84, MIN_DIST, MAX_DIST);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          camRef.current.targetDist = clamp(camRef.current.targetDist * 1.18, MIN_DIST, MAX_DIST);
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          focusFullRift();
          return;
        }
      }
      keysDown.add(e.key.toLowerCase());
      keysDown.add(e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
      keysDown.delete(e.key);
    };
    const onBlur = () => keysDown.clear();

    glCanvas.addEventListener('contextmenu', onContextMenu);
    glCanvas.addEventListener('pointerdown', onDown);
    glCanvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      glCanvas.removeEventListener('contextmenu', onContextMenu);
      glCanvas.removeEventListener('pointerdown', onDown);
      glCanvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      for (const entry of championRigs.values()) entry.rig.dispose();
      for (const b of battles.values()) b.rig.dispose();
      for (const s of slashArcs) s.dispose();
      for (const p of movePings) p.dispose();
      composer?.dispose();
      envRT?.dispose();
      roomEnv?.dispose();
      pmremGen?.dispose();
      world.dispose();
      renderer.dispose();
    };
  }, [focusFullRift, openAgentChat, setActiveView, updateVillageAgentPos]);

  const scrubMinimap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    camRef.current.follow = false;
    camRef.current.targetTx = (nx - 0.5) * RIFT_SIZE;
    camRef.current.targetTz = (ny - 0.5) * RIFT_SIZE;
  };

  const finishTour = () => {
    localStorage.setItem('vh-onboarding-done', 'true');
    focusFullRift();
    setTourActive(false);
  };

  const currentTourStep = TOUR_STEPS[tourIdx];
  const orderedRegions = RIFT_ZONE_ORDER.map((id) => RUNETERRA_REGIONS.find((r) => r.id === id)!);

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-1 bg-[#091428] p-2">
      {webglError ? (
        <div className="m-auto max-w-md rounded-xl border border-[#c8aa6e]/50 bg-[#091428]/95 p-6 text-center text-sm text-[#f0e6d2]">
          <h2 className="vo-display text-base font-bold text-[#0ac8b9]">WebGL Unavailable</h2>
          <p className="mt-2 text-xs text-[#e2e8f0]">
            Could not initialize the 3D Summoner&apos;s Rift renderer ({webglError}).
          </p>
        </div>
      ) : (
        <div className="relative h-full w-full overflow-hidden rounded-xl border border-[#c8aa6e]/30 shadow-[0_0_0_1px_rgba(9,20,40,0.85)]">
          <canvas
            ref={webglCanvasRef}
            className="block h-full w-full cursor-grab active:cursor-grabbing"
          />
          <canvas
            ref={hudCanvasRef}
            className="pointer-events-none absolute inset-0 block h-full w-full"
          />
        </div>
      )}

      {/* Top-Left Hextech Rift Zone Bar */}
      <div className="pointer-events-none absolute top-4 right-4 left-4 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center overflow-hidden rounded-lg border border-[#c8aa6e]/65 bg-gradient-to-b from-[#0b192e]/95 to-[#060f1e]/95 p-1 shadow-[inset_0_1px_0_rgba(240,230,210,0.16),0_10px_32px_rgba(0,0,0,0.68)] backdrop-blur-[12px]">
          <button
            type="button"
            aria-pressed={activeRegionId === 'world'}
            onClick={() => focusFullRift()}
            className={`cursor-pointer rounded-s-[5px] px-3 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors ${
              activeRegionId === 'world'
                ? 'bg-[#1d4ed8] text-[#f0e6d2] shadow-[inset_0_1px_0_#56eaff]'
                : 'text-[#f0e6d2] hover:bg-white/10'
            }`}
          >
            Full Rift
          </button>
          {orderedRegions.map((reg, idx) => {
            const count = regionCounts[reg.id] ?? 0;
            const active = activeRegionId === reg.id;
            const isLast = idx === orderedRegions.length - 1;
            const label = RIFT_ZONE_LABELS[reg.id];
            return (
              <button
                key={reg.id}
                type="button"
                aria-pressed={active}
                onClick={() => focusZone(reg.id)}
                title={`${label} (${reg.name}) · ${regionLabels[reg.id] ?? reg.repo}`}
                className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  isLast ? 'rounded-e-[5px]' : 'rounded-none'
                } ${
                  active
                    ? 'bg-[#1d4ed8] text-[#f0e6d2] shadow-[inset_0_1px_0_#56eaff]'
                    : 'text-[#f0e6d2] hover:bg-white/10'
                }`}
              >
                <span
                  className="h-2 w-2 rotate-45 rounded-[1px]"
                  style={{ backgroundColor: reg.accent }}
                />
                <span>{label}</span>
                {count > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold tabular-nums ${
                      active ? 'bg-[#0ac8b9] text-[#091428]' : 'bg-white/15 text-[#f0e6d2]'
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Top-Right Hextech Camera Presets, Atmosphere & Zoom Deck */}
        <div className="pointer-events-auto flex items-center overflow-hidden rounded-lg border border-[#c8aa6e]/65 bg-gradient-to-b from-[#0b192e]/95 to-[#060f1e]/95 p-1 shadow-[inset_0_1px_0_rgba(240,230,210,0.16),0_10px_32px_rgba(0,0,0,0.68)] backdrop-blur-[12px]">
          {(['iso', 'low', 'orbit'] as const).map((preset, i) => (
            <button
              key={preset}
              type="button"
              aria-pressed={camPreset === preset}
              onClick={() => applyCameraPreset(preset)}
              title={`Switch to ${preset.toUpperCase()} camera angle`}
              className={`cursor-pointer px-2 py-1 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
                i === 0 ? 'rounded-s-[5px]' : ''
              } ${
                camPreset === preset
                  ? 'bg-[#1d4ed8] text-[#f0e6d2] shadow-[inset_0_1px_0_#56eaff]'
                  : 'text-[#f0e6d2] hover:bg-white/10'
              }`}
            >
              {preset}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-[#c8aa6e]/35" />
          <button
            type="button"
            aria-pressed={atmosphere === 'dusk'}
            onClick={() => setAtmosphere((prev) => (prev === 'day' ? 'dusk' : 'day'))}
            title="Toggle Daylight / Arcane Dusk atmosphere"
            className="inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[11px] font-semibold tracking-wider text-[#f0e6d2] uppercase hover:bg-white/10"
          >
            {atmosphere === 'day' ? (
              <Sun className="h-3.5 w-3.5 text-[#facc15]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#56eaff]" />
            )}
            <span>{atmosphere === 'day' ? 'Day' : 'Dusk'}</span>
          </button>
          <span className="mx-1 h-4 w-px bg-[#c8aa6e]/35" />
          <button
            type="button"
            onClick={() => {
              camRef.current.targetDist = clamp(
                camRef.current.targetDist * 1.2,
                MIN_DIST,
                MAX_DIST,
              );
            }}
            aria-label="Zoom out"
            className="cursor-pointer px-2 py-1 font-mono text-xs font-bold text-[#f0e6d2] hover:bg-white/10"
          >
            −
          </button>
          <span
            ref={zoomTextRef}
            className="min-w-[42px] text-center font-mono text-xs font-bold text-[#56eaff] tabular-nums"
          >
            100%
          </span>
          <button
            type="button"
            onClick={() => {
              camRef.current.targetDist = clamp(
                camRef.current.targetDist * 0.82,
                MIN_DIST,
                MAX_DIST,
              );
            }}
            aria-label="Zoom in"
            className="cursor-pointer px-2 py-1 font-mono text-xs font-bold text-[#f0e6d2] hover:bg-white/10"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => focusFullRift()}
            title="Fit Full Rift (0)"
            className="cursor-pointer rounded-e-[5px] px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#f0e6d2] uppercase hover:bg-white/10"
          >
            Fit
          </button>
        </div>
      </div>

      {/* Bottom-Left Gold-Bezeled Tactical Minimap (Click & Drag Scrub) */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-1.5 rounded-lg border border-[#c8aa6e]/65 bg-gradient-to-b from-[#0b192e]/95 to-[#060f1e]/95 p-2 shadow-[inset_0_1px_0_rgba(240,230,210,0.16),0_10px_32px_rgba(0,0,0,0.68)] backdrop-blur-[12px]">
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="pointer-events-none absolute -top-px -left-px h-3 w-3 text-[#c8aa6e]"
        >
          <path d="M1 11V1h10" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="pointer-events-none absolute -right-px -bottom-px h-3 w-3 text-[#c8aa6e]"
        >
          <path d="M11 1v10H1" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <div className="flex items-center justify-between px-0.5 text-[10px] font-bold tracking-wider text-[#f0e6d2] uppercase">
          <span className="inline-flex items-center gap-1.5">
            <span className="rounded border border-[#56eaff]/40 bg-[#1d4ed8] px-1 font-mono text-[9px] text-[#f0e6d2]">
              3D
            </span>
            <span className="vo-display">Summoner&apos;s Rift</span>
          </span>
          <span ref={coordsRef} className="font-mono text-[#56eaff] tabular-nums">
            50, 50
          </span>
        </div>
        <canvas
          ref={miniRef}
          width={256}
          height={256}
          aria-label="Summoner's Rift Tactical Minimap"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            scrubMinimap(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1) scrubMinimap(e);
          }}
          className="h-[172px] w-[172px] cursor-crosshair rounded border border-[#c8aa6e]/50"
        />
      </div>

      {/* Bottom-Center Hextech Champion Command Console OR Standby Bar */}
      {realAgents.length === 0 ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 rounded-xl border border-[#c8aa6e]/65 bg-gradient-to-b from-[#0b192e]/95 to-[#060f1e]/95 px-4 py-2.5 text-xs text-[#f0e6d2] shadow-[inset_0_1px_0_rgba(240,230,210,0.16),0_10px_32px_rgba(0,0,0,0.68)] backdrop-blur-[12px] md:flex">
          <span className="h-2.5 w-2.5 rotate-45 rounded-[1px] bg-[#0ac8b9]" />
          <span className="font-semibold tracking-wider text-[#c8aa6e] uppercase">
            Rift Standby
          </span>
          <span className="h-3.5 w-px bg-[#c8aa6e]/30" />
          <span className="text-[#f0e6d2]">
            No active sessions. Click <strong>+</strong> in Sessions or press{' '}
            <kbd className="rounded border border-[#c8aa6e]/40 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#56eaff]">
              Ctrl+K
            </kbd>
          </span>
        </div>
      ) : (
        (() => {
          const sel = realAgents.find((a) => a.id === selectedVillageAgentId);
          if (!sel) return null;
          const gs = sel.workspaceDir ? gitStatuses[sel.workspaceDir] : undefined;
          const stColor = STATUS_WORLD_COLOR[sel.status] ?? '#0ac8b9';
          return (
            <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 rounded-xl border border-[#c8aa6e]/70 bg-gradient-to-b from-[#0b192e]/96 to-[#060f1e]/96 px-3.5 py-2 shadow-[inset_0_1px_0_rgba(240,230,210,0.18),0_12px_38px_rgba(0,0,0,0.72)] backdrop-blur-[12px] md:flex">
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className="pointer-events-none absolute -top-px -left-px h-3 w-3 text-[#c8aa6e]"
              >
                <path d="M1 11V1h10" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className="pointer-events-none absolute -right-px -bottom-px h-3 w-3 text-[#c8aa6e]"
              >
                <path d="M11 1v10H1" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <button
                type="button"
                onClick={() => {
                  const anim = agentsRef.current.find((a) => a.id === sel.id);
                  const ax = anim ? anim.x : sel.posX;
                  const ay = anim ? anim.y : sel.posY;
                  camRef.current.targetTx = clamp(ax, 6, 94) - RIFT_SIZE / 2;
                  camRef.current.targetTz = clamp(ay, 6, 94) - RIFT_SIZE / 2;
                  camRef.current.targetDist = Math.min(camRef.current.targetDist, 38);
                  camRef.current.follow = true;
                }}
                title="Re-center 3D camera on champion"
                className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
              >
                <div className="relative shrink-0">
                  <img
                    src={`/assets/lol-champions/portraits/${sel.spriteId}-portrait.png?v=${CHAMPION_ASSET_VERSION}`}
                    alt={sel.name}
                    width={42}
                    height={42}
                    className="h-[42px] w-[42px] rounded-full border-2 border-[#c8aa6e] bg-[#0b1b32] object-contain"
                  />
                  <span
                    className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-[#091428]"
                    style={{ backgroundColor: stColor }}
                  />
                </div>
                <div className="min-w-0 max-w-[215px]">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold tracking-wide text-[#f0e6d2]">
                      {sel.name}
                    </span>
                    {gs ? (
                      <span className="shrink-0 rounded border border-[#c8aa6e]/35 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#56eaff]">
                        {gs.branch}
                        {gs.dirtyCount > 0 ? ` · ${gs.dirtyCount}M` : ''}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="relative h-2 w-24 overflow-hidden rounded-[2px] border border-[#c8aa6e]/40 bg-[#0b1b32]">
                      <div className="h-full w-full" style={{ backgroundColor: stColor }} />
                    </div>
                    <span className="font-mono text-[9px] font-bold tracking-wider text-[#f0e6d2] uppercase">
                      {STATUS_LABEL[sel.status] ?? sel.status}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-[#cbd5e1]">
                    {sel.currentTicket}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 border-l border-[#c8aa6e]/35 pl-3">
                <button
                  type="button"
                  onClick={() => void openAgentChat(sel.id)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[#56eaff]/75 bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] px-3 text-[11px] font-bold text-[#f0e6d2] uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:from-[#3b82f6] hover:to-[#1d4ed8]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#56eaff]" />
                  <span>Chat</span>
                </button>
                {sel.workspaceDir ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void openWorkspaceTool(sel.workspaceDir!, 'vscode')}
                      title="Open in VS Code"
                      className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border border-[#c8aa6e]/55 bg-gradient-to-b from-[#13294b] to-[#0a162b] px-2.5 text-[11px] font-semibold text-[#f0e6d2] shadow-[inset_0_1px_0_rgba(240,230,210,0.14)] hover:border-[#c8aa6e] hover:from-[#1a3763]"
                    >
                      <Code2 className="h-3.5 w-3.5 text-[#56eaff]" />
                      <span>Code</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openWorkspaceTool(sel.workspaceDir!, 'terminal')}
                      title="Open Terminal"
                      className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border border-[#c8aa6e]/55 bg-gradient-to-b from-[#13294b] to-[#0a162b] px-2.5 text-[11px] font-semibold text-[#f0e6d2] shadow-[inset_0_1px_0_rgba(240,230,210,0.14)] hover:border-[#c8aa6e] hover:from-[#1a3763]"
                    >
                      <Terminal className="h-3.5 w-3.5 text-[#c8aa6e]" />
                      <span>Term</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(sel.workspaceDir!);
                        pushToast('Copied workspace path', 'info');
                      }}
                      title="Copy workspace path"
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-[#c8aa6e]/55 bg-gradient-to-b from-[#13294b] to-[#0a162b] text-[#f0e6d2] shadow-[inset_0_1px_0_rgba(240,230,210,0.14)] hover:border-[#c8aa6e] hover:from-[#1a3763]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })()
      )}

      {/* Bottom-Right Subtle Controls Legend */}
      <div className="pointer-events-none absolute right-4 bottom-4 z-10 hidden items-center gap-2 rounded-lg border border-[#c8aa6e]/35 bg-[#091428]/85 px-2.5 py-1.5 font-mono text-[10px] text-[#e2e8f0] backdrop-blur-[8px] xl:flex">
        <span>L-Drag Pan</span>
        <span className="text-[#c8aa6e]">·</span>
        <span>R-Drag Orbit</span>
        <span className="text-[#c8aa6e]">·</span>
        <span>Wheel Zoom</span>
      </div>

      {/* Hover Tooltip */}
      <div
        ref={tooltipRef}
        className="pointer-events-none fixed top-0 left-0 z-40 rounded-md border border-[#c8aa6e]/55 bg-[#091428]/95 px-2.5 py-1 text-xs font-medium text-[#f0e6d2] shadow-lg backdrop-blur-[8px]"
        style={{ opacity: 0, transform: 'translate3d(-9999px, -9999px, 0)' }}
      />

      {/* Onboarding Guided Tour */}
      {tourActive && currentTourStep && tourRect ? (
        <div className="pointer-events-none fixed inset-0 z-50">
          <div
            className="fixed rounded-2xl border-2 transition-all duration-200"
            style={{
              left: tourRect.left,
              top: tourRect.top,
              width: tourRect.width,
              height: tourRect.height,
              borderColor: tourRect.closeup ? '#0ac8b9' : '#c8aa6e',
              boxShadow: '0 0 0 9999px rgba(9, 20, 40, 0.65)',
            }}
          />
          <div
            className="pointer-events-auto fixed w-80 rounded-xl border border-[#c8aa6e]/60 bg-[#091428]/96 p-4 text-[#f0e6d2] shadow-2xl backdrop-blur-[10px]"
            style={{
              left: Math.min(
                window.innerWidth - 340,
                Math.max(16, tourRect.left + tourRect.width + 14),
              ),
              top: Math.min(window.innerHeight - 230, Math.max(72, tourRect.top + 8)),
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="rounded-sm bg-[#1d4ed8] px-2 py-0.5 text-[11px] font-bold text-[#f0e6d2] uppercase">
                  Step {tourIdx + 1} of {TOUR_STEPS.length}
                </span>
                {tourRect.closeup ? (
                  <span className="rounded-sm bg-[#0ac8b9] px-2 py-0.5 text-[11px] font-bold text-[#091428] uppercase">
                    3D Rift
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={finishTour}
                className="cursor-pointer text-xs font-medium text-[#e2e8f0] hover:text-white"
              >
                Skip
              </button>
            </div>
            <h3 className="vo-display text-sm font-bold text-[#f0e6d2]">{currentTourStep.title}</h3>
            <p className="vo-content-font mt-1 text-xs leading-relaxed text-[#e2e8f0]">
              {currentTourStep.body}
            </p>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1">
                {TOUR_STEPS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === tourIdx ? 'w-4 bg-[#c8aa6e]' : 'w-1.5 bg-white/25'
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                {tourIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTourIdx((i) => Math.max(0, i - 1))}
                    className="cursor-pointer rounded-md border border-[#c8aa6e]/40 bg-white/10 px-3 py-1 text-xs font-semibold text-[#f0e6d2] hover:bg-white/15"
                  >
                    Back
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (tourIdx >= TOUR_STEPS.length - 1) finishTour();
                    else setTourIdx((i) => i + 1);
                  }}
                  className="cursor-pointer rounded-md bg-[#1d4ed8] px-3.5 py-1 text-xs font-bold text-[#f0e6d2] hover:bg-[#2563eb]"
                >
                  {tourIdx >= TOUR_STEPS.length - 1 ? 'Done' : 'Next'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});
