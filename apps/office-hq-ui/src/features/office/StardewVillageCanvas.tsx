import {
  CHAMPION_ASSET_VERSION,
  LOL_CHAMPIONS,
  RUNETERRA_REGIONS,
  type RealAgentDto,
  type RuneterraRegionId,
  useHqStore,
} from '../../store/hqStore.js';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MAP_H,
  MAP_W,
  REGION_PLAQUE_ANCHORS,
  REGION_TREES,
  TILE,
  WORLD_SCALE,
  buildMinimapCache,
  buildWorldCache,
  drawLiveLandmarkEffects,
  drawPixelMonster,
  drawRegionFoliage,
  hitRegionLandmark,
  isWalkable,
  regionAt,
} from './runeterraArt.js';

const STATUS_WORLD_COLOR: Record<string, string> = {
  working: '#67e97b',
  idle: '#4156f6',
  input: '#e9c84e',
  setup: '#8327fc',
  alert: '#ea6e53',
};

const CHAMPION_ACCENT: Record<string, string> = Object.fromEntries(
  LOL_CHAMPIONS.map((c) => [c.id, c.accent]),
);

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutQuad = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
};
const easeOutExpo = (t: number) => {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
const easeOutBack = (t: number) => {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const smoothstep = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

interface AnimAgent extends RealAgentDto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: number;
  renderFacing: number;
  phaseOffset: number;
  walking: boolean;
  walkBlend: number;
  walkCycle: number;
  lastStepPhase: number;
  combatElapsed: number;
}

const TOUR_STEPS = [
  {
    mode: 'closeup' as const,
    regionId: 'demacia' as RuneterraRegionId,
    title: 'Welcome to the Runeterra World Atlas',
    body: 'Each of your repositories now lives on its own canon Runeterra island. Drag, scroll to zoom, or click any region chip to explore.',
  },
  {
    mode: 'closeup' as const,
    regionId: 'shurima' as RuneterraRegionId,
    title: 'Close-Up: Shurima & Icathia',
    body: 'Each island maps to a workspace repo. Click the Fallen Obelisk in Icathia to open Environment (.env) settings directly.',
  },
  {
    mode: 'closeup' as const,
    regionId: 'ionia' as RuneterraRegionId,
    title: 'Close-Up: Ionia (ChiaTien)',
    body: 'Champions match their canon regions and actively battle biome monsters while working on tasks. Click any champion to open their live chat.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-agent-deck',
    title: 'Left Sidebar: Active AGY Sessions',
    body: 'Lists your active AGY CLI sessions with their Runeterra region badge. Selecting any session focuses the camera and opens its chatbox.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-top-nav',
    title: 'Live Squad Telemetry & Shortcuts',
    body: 'Monitor Working, Needs Input, and Idle champions at a glance. Press Alt+N to jump to the next waiting session or Ctrl+K for the command palette.',
  },
];

export const StardewVillageCanvas = memo(function StardewVillageCanvas() {
  const realAgents = useHqStore((s) => s.realAgents);
  const gitStatuses = useHqStore((s) => s.gitStatuses);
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);
  const zoomTextRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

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
    x: (MAP_W * TILE) / 2,
    y: (MAP_H * TILE) / 2,
    targetX: (MAP_W * TILE) / 2,
    targetY: (MAP_H * TILE) / 2,
    scale: 1.0,
    targetScale: 1.0,
    follow: false,
  });
  const viewportRef = useRef({ cssW: 960, cssH: 640, dpr: 1 });
  const agentsRef = useRef<AnimAgent[]>([]);
  const realAgentsRef = useRef(realAgents);
  realAgentsRef.current = realAgents;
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

  const getEffectiveScale = useCallback((sc: number) => {
    const box = containerRef.current?.getBoundingClientRect();
    const minScale = box ? Math.min(box.width / (MAP_W * TILE), box.height / (MAP_H * TILE)) * 0.9 : 0.55;
    return Math.max(Math.min(0.55, minScale), Math.min(3.0, sc));
  }, []);

  const focusWorldAtlas = useCallback(
    (immediate = false) => {
      setActiveRegionId('world');
      camRef.current.follow = false;
      const box = containerRef.current?.getBoundingClientRect();
      const w = box ? Math.max(240, box.width - 20) : 960;
      const h = box ? Math.max(180, box.height - 20) : 640;
      const fitScale = Math.max(0.55, Math.min((w - 28) / (MAP_W * TILE), (h - 28) / (MAP_H * TILE)));
      camRef.current.targetX = (MAP_W * TILE) / 2;
      camRef.current.targetY = (MAP_H * TILE) / 2;
      camRef.current.targetScale = fitScale;
      if (immediate) {
        camRef.current.x = camRef.current.targetX;
        camRef.current.y = camRef.current.targetY;
        camRef.current.scale = fitScale;
      }
    },
    [],
  );

  const focusRegion = useCallback(
    (regId: RuneterraRegionId, immediate = false) => {
      const reg = RUNETERRA_REGIONS.find((r) => r.id === regId);
      if (!reg) return;
      setActiveRegionId(regId);
      camRef.current.follow = false;
      const box = containerRef.current?.getBoundingClientRect();
      const w = box ? Math.max(240, box.width - 20) : 960;
      const h = box ? Math.max(180, box.height - 20) : 640;
      const fitZoom = Math.max(
        1.15,
        Math.min(2.35, Math.min((w - 64) / (reg.rx * 2.55 * TILE), (h - 96) / (reg.ry * 2.65 * TILE))),
      );
      camRef.current.targetX = reg.cx * TILE;
      camRef.current.targetY = reg.cy * TILE;
      camRef.current.targetScale = fitZoom;
      if (immediate) {
        camRef.current.x = camRef.current.targetX;
        camRef.current.y = camRef.current.targetY;
        camRef.current.scale = fitZoom;
      }
    },
    [],
  );

  // Sync realAgents into animation state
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
          targetX: ra.posX,
          targetY: ra.posY,
          facing: prev.facing,
          renderFacing: prev.renderFacing,
          phaseOffset: prev.phaseOffset,
          walking: prev.walking,
          walkBlend: prev.walkBlend,
          walkCycle: prev.walkCycle,
          lastStepPhase: prev.lastStepPhase,
          combatElapsed: prev.combatElapsed,
        };
      }
      return {
        ...ra,
        x: ra.posX ?? ra.homeX,
        y: ra.posY ?? ra.homeY,
        vx: 0,
        vy: 0,
        targetX: ra.posX ?? ra.homeX,
        targetY: ra.posY ?? ra.homeY,
        facing: 1,
        renderFacing: 1,
        phaseOffset: (idx * 1.37) % (Math.PI * 2),
        walking: false,
        walkBlend: 0,
        walkCycle: 0,
        lastStepPhase: 0,
        combatElapsed: ((idx * 317) % 1150) / 1000,
      };
    });
  }, [realAgents]);

  // Smoothly pan & lock camera onto the agent only when explicitly focused via nonce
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
    camRef.current.targetX = ax * TILE;
    camRef.current.targetY = ay * TILE - 10;
    camRef.current.targetScale = Math.max(camRef.current.targetScale, 2.0);
    camRef.current.follow = true;
    const rid =
      fallback?.regionId ??
      regionAt(Math.round(ax), Math.round(ay))?.id;
    if (rid) setActiveRegionId(rid);
  }, [selectedVillageAgentId, agentFocusNonce, tourActive]);

  // First-time onboarding auto-start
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

  // Tour camera & spotlight positioning
  useEffect(() => {
    if (!tourActive) {
      setTourRect(null);
      return;
    }
    const step = TOUR_STEPS[tourIdx];
    if (!step) return;
    if (step.mode === 'closeup') {
      focusRegion(step.regionId, true);
      const gc = containerRef.current?.getBoundingClientRect();
      if (gc) {
        const w = 240;
        const h = 190;
        setTourRect({
          left: gc.left + (gc.width - w) / 2,
          top: gc.top + (gc.height - h) / 2,
          width: w,
          height: h,
          closeup: true,
        });
      }
    } else {
      focusWorldAtlas();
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
  }, [tourActive, tourIdx, focusRegion, focusWorldAtlas]);

  // Main render loop + interactions
  useEffect(() => {
    const canvas = canvasRef.current;
    const mini = miniRef.current;
    const container = containerRef.current;
    if (!canvas || !mini || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    const miniCtx = mini.getContext('2d', { alpha: false });
    if (!ctx || !miniCtx) return;

    const worldCache = buildWorldCache();
    const miniCache = buildMinimapCache();

    let isDarkTheme = document.documentElement.dataset.theme === 'dark';
    const themeObs = new MutationObserver(() => {
      isDarkTheme = document.documentElement.dataset.theme === 'dark';
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const sprites: Record<string, HTMLImageElement> = {};
    for (const champ of LOL_CHAMPIONS) {
      const img = new Image();
      img.src = `/assets/lol-champions/sprites/${champ.id}-sprite.png?v=${CHAMPION_ASSET_VERSION}`;
      sprites[champ.id] = img;
    }

    const keysDown = new Set<string>();
    const dustPuffs: Array<{ x: number; y: number; life: number; maxLife: number; r: number }> = [];
    const forgeSparks: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];
    const battles = new Map<
      string,
      {
        kind: number;
        hp: number;
        maxHp: number;
        displayHp: number;
        hitFlash: number;
        recoil: number;
        spawnProgress: number;
        deathProgress: number;
        respawnTimer: number;
        lastSwingBucket: number;
      }
    >();
    const slashArcs: Array<{
      x: number;
      y: number;
      facing: number;
      color: string;
      life: number;
      maxLife: number;
    }> = [];
    const combatPops: Array<{
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
      maxLife: number;
    }> = [];

    const ambientParticles = RUNETERRA_REGIONS.flatMap((reg) =>
      Array.from({ length: 12 }, (_, i) => ({
        reg,
        x: (reg.cx + ((i * 7) % 20) - 10) * TILE,
        y: (reg.cy + ((i * 5) % 16) - 8) * TILE,
        vx: 0.14 + (i % 3) * 0.05,
        vy: reg.id === 'noxus' || reg.id === 'shadowisles' ? -0.22 : 0.18,
      })),
    );

    const syncCanvasSize = () => {
      const box = container.getBoundingClientRect();
      const cssW = Math.max(160, Math.floor(box.width - 20));
      const cssH = Math.max(120, Math.floor(box.height - 20));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      viewportRef.current = { cssW, cssH, dpr };
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    };

    focusWorldAtlas(true);
    syncCanvasSize();
    const resizeObs = new ResizeObserver(syncCanvasSize);
    resizeObs.observe(container);

    const clampCam = () => {
      camRef.current.x = Math.max(0, Math.min(MAP_W * TILE, camRef.current.x));
      camRef.current.y = Math.max(0, Math.min(MAP_H * TILE, camRef.current.y));
      camRef.current.targetX = Math.max(0, Math.min(MAP_W * TILE, camRef.current.targetX));
      camRef.current.targetY = Math.max(0, Math.min(MAP_H * TILE, camRef.current.targetY));
    };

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

    let rafId = 0;
    let lastNow = performance.now();
    let lastCoordUpdate = 0;
    let lastCoordText = '';
    let lastZoomText = '';

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      const dt60 = dt * 60;
      const nowSec = now * 0.001;

      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
        const pan = (340 / Math.max(0.6, camRef.current.scale)) * dt;
        if (keysDown.has('w') || keysDown.has('ArrowUp')) { camRef.current.follow = false; camRef.current.targetY -= pan; }
        if (keysDown.has('s') || keysDown.has('ArrowDown')) { camRef.current.follow = false; camRef.current.targetY += pan; }
        if (keysDown.has('a') || keysDown.has('ArrowLeft')) { camRef.current.follow = false; camRef.current.targetX -= pan; }
        if (keysDown.has('d') || keysDown.has('ArrowRight')) { camRef.current.follow = false; camRef.current.targetX += pan; }
      }

      if (camRef.current.follow && selectedRef.current) {
        const sel = agentsRef.current.find((a) => a.id === selectedRef.current);
        if (sel) {
          camRef.current.targetX = sel.x * TILE;
          camRef.current.targetY = sel.y * TILE - 10;
        }
      }

      const ease = 1 - Math.exp(-12 * dt);
      const dScale = camRef.current.targetScale - camRef.current.scale;
      if (Math.abs(dScale) > 0.0015) {
        camRef.current.scale += dScale * ease;
      } else if (camRef.current.scale !== camRef.current.targetScale) {
        camRef.current.scale = camRef.current.targetScale;
      }

      clampCam();
      const dxCam = camRef.current.targetX - camRef.current.x;
      const dyCam = camRef.current.targetY - camRef.current.y;
      camRef.current.x = Math.abs(dxCam) < 0.25 ? camRef.current.targetX : camRef.current.x + dxCam * ease;
      camRef.current.y = Math.abs(dyCam) < 0.25 ? camRef.current.targetY : camRef.current.y + dyCam * ease;

      const { cssW, cssH, dpr } = viewportRef.current;
      const scale = camRef.current.scale;
      const camX = camRef.current.x;
      const camY = camRef.current.y;
      const viewW = cssW / scale;
      const viewH = cssH / scale;
      const ox = camX - viewW / 2;
      const oy = camY - viewH / 2;

      // Clear full HiDPI backing store with sunlit WorkAdventure ocean
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#185da6';
      ctx.fillRect(0, 0, cssW, cssH);

      // PASS 1: World-space Full HD Transform
      ctx.setTransform(
        dpr * scale,
        0,
        0,
        dpr * scale,
        dpr * (cssW / 2 - camX * scale),
        dpr * (cssH / 2 - camY * scale),
      );
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const worldW = MAP_W * TILE;
      const worldH = MAP_H * TILE;
      const sx = Math.max(0, Math.floor(ox));
      const sy = Math.max(0, Math.floor(oy));
      const ex = Math.min(worldW, Math.ceil(ox + viewW));
      const ey = Math.min(worldH, Math.ceil(oy + viewH));
      const sw = ex - sx;
      const sh = ey - sy;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(
          worldCache,
          sx * WORLD_SCALE,
          sy * WORLD_SCALE,
          sw * WORLD_SCALE,
          sh * WORLD_SCALE,
          sx,
          sy,
          sw,
          sh,
        );
      }

      // Smooth ocean shimmer arcs
      const shimmerStep = Math.floor(nowSec * 2.2);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 1.1;
      const minTx = Math.max(0, Math.floor(ox / TILE));
      const maxTx = Math.min(MAP_W - 1, Math.ceil((ox + viewW) / TILE));
      const minTy = Math.max(0, Math.floor(oy / TILE));
      const maxTy = Math.min(MAP_H - 1, Math.ceil((oy + viewH) / TILE));
      for (let ty = minTy; ty <= maxTy; ty += 2) {
        for (let tx = minTx; tx <= maxTx; tx += 3) {
          if (!regionAt(tx, ty) && (tx + ty + shimmerStep) % 7 === 0) {
            ctx.beginPath();
            ctx.arc(tx * TILE + 7, ty * TILE + 8, 4.5, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          }
        }
      }

      // Live landmark flourishes & biome foliage in world coordinates
      drawLiveLandmarkEffects(ctx, 0, 0, worldW, worldH, nowSec);

      for (let i = 0; i < REGION_TREES.length; i++) {
        const t = REGION_TREES[i]!;
        const wx = t.tx * TILE;
        const wy = t.ty * TILE;
        if (wx < ox - 28 || wy < oy - 28 || wx > ox + viewW + 28 || wy > oy + viewH + 28) continue;
        const sway = Math.sin(nowSec * 2.1 + i) * 0.8;
        drawRegionFoliage(ctx, t, wx, wy, sway, nowSec);
      }

      // Soft glowing ambient particles per region
      for (const p of ambientParticles) {
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        if (Math.abs(p.x / TILE - p.reg.cx) > p.reg.rx) p.x = (p.reg.cx - p.reg.rx + 2) * TILE;
        if (Math.abs(p.y / TILE - p.reg.cy) > p.reg.ry) {
          p.y = (p.reg.cy - (p.vy < 0 ? -p.reg.ry + 2 : p.reg.ry - 2)) * TILE;
        }
        if (p.x >= ox - 8 && p.y >= oy - 8 && p.x <= ox + viewW + 8 && p.y <= oy + viewH + 8) {
          ctx.fillStyle = p.reg.particle;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Forge sparks
      ctx.fillStyle = '#ffd24a';
      for (let i = forgeSparks.length - 1; i >= 0; i--) {
        const sp = forgeSparks[i]!;
        sp.x += sp.vx * dt60;
        sp.y += sp.vy * dt60;
        sp.vy += 0.06 * dt60;
        sp.life -= dt60;
        if (sp.life <= 0) forgeSparks.splice(i, 1);
        else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const hudBadges: Array<{ wx: number; wy: number; status: RealAgentDto['status']; color: string }> = [];
      const hudNameplates: Array<{ wx: number; wy: number; label: string; accent: string; selected: boolean }> = [];
      const hudHpBars: Array<{ wx: number; wy: number; hp: number; maxHp: number; displayHp: number }> = [];

      // Agents in world coordinates — velocity-steered walking & 5-phase melee combat
      const sorted = [...agentsRef.current].sort((a, b) => a.y - b.y);
      const facingEase = 1 - Math.exp(-16 * dt);
      const velEase = 1 - Math.exp(-11 * dt);
      for (const a of sorted) {
        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const dist = Math.hypot(dx, dy);

        // Smooth velocity steering with gentle arrival ease
        if (dist > 0.025) {
          const maxSpeed = dist < 0.85 ? Math.max(0.65, dist * 4.2) : 3.85;
          const desiredVx = (dx / dist) * maxSpeed;
          const desiredVy = (dy / dist) * maxSpeed;
          a.vx += (desiredVx - a.vx) * velEase;
          a.vy += (desiredVy - a.vy) * velEase;
          const stepX = a.vx * dt;
          const stepY = a.vy * dt;
          if (Math.hypot(stepX, stepY) >= dist) {
            a.x = a.targetX;
            a.y = a.targetY;
            a.vx = 0;
            a.vy = 0;
            a.walking = false;
          } else {
            a.x += stepX;
            a.y += stepY;
            a.walking = true;
          }
          if (Math.abs(a.vx) > 0.12) a.facing = a.vx < 0 ? -1 : 1;
        } else {
          a.x = a.targetX;
          a.y = a.targetY;
          a.vx *= Math.exp(-16 * dt);
          a.vy *= Math.exp(-16 * dt);
          a.walking = false;
        }

        const speed = Math.hypot(a.vx, a.vy);
        const targetWalkBlend = a.walking ? clamp01(speed / 1.4) : 0;
        a.walkBlend += (targetWalkBlend - a.walkBlend) * (1 - Math.exp(-14 * dt));
        if (a.walkBlend > 0.02) {
          // Advance gait phase proportional to actual distance traveled (no ice-skating)
          a.walkCycle += Math.max(0.35, speed) * 3.1 * dt;
          const stepBucket = Math.floor(a.walkCycle / Math.PI);
          if (a.walking && stepBucket !== a.lastStepPhase) {
            a.lastStepPhase = stepBucket;
            dustPuffs.push({
              x: a.x * TILE - a.facing * 4,
              y: a.y * TILE + 1.5,
              life: 0.36,
              maxLife: 0.36,
              r: 2.2,
            });
          }
        }

        a.renderFacing += (a.facing - a.renderFacing) * facingEase;
        const drawFacing =
          Math.abs(a.renderFacing) < 0.08
            ? Math.sign(a.facing || 1) * 0.08
            : a.renderFacing;

        const wx = a.x * TILE;
        const wy = a.y * TILE;
        if (wx < ox - 56 || wy < oy - 64 || wx > ox + viewW + 56 || wy > oy + viewH + 56) continue;
        const isSelectedAgent = selectedRef.current === a.id;
        if (isSelectedAgent) {
          const pulse = 0.72 + Math.sin(nowSec * 4.5) * 0.25;
          ctx.save();
          ctx.globalAlpha = 0.26 * pulse;
          ctx.fillStyle = '#4156f6';
          ctx.beginPath();
          ctx.ellipse(wx, wy + 1, 16, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = '#56eaff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(wx, wy + 1, 16, 6.2, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (let t = 0; t < 4; t++) {
            const ang = nowSec * 1.8 + (t * Math.PI) / 2;
            const tx = wx + Math.cos(ang) * 17;
            const ty = wy + 1 + Math.sin(ang) * 6.8;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(tx, ty, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const img = sprites[a.spriteId];
        let frm = 0;
        let offsetX = 0;
        let offsetY = 0;
        let scaleX = 1;
        let scaleY = 1;
        let rot = 0;
        let skewX = 0;
        let strikeReady = false;
        let swingBucket = 0;

        if (a.walking || a.walkBlend > 0.08) {
          // Single clean side-profile frame driven smoothly by continuous kinematics (no flicker/double-hop)
          const wb = a.walkBlend;
          frm = 3;
          const lift = Math.abs(Math.sin(a.walkCycle));
          offsetY = -lift * 4.2 * wb;
          rot = Math.sin(a.walkCycle) * 0.075 * wb;
          skewX = Math.sin(a.walkCycle) * 0.055 * wb;
          scaleY = 1 + (lift - 0.35) * 0.11 * wb;
          scaleX = 1 - (lift - 0.35) * 0.08 * wb;
        } else if (a.status === 'working') {
          const cycleLen = 1.15;
          a.combatElapsed += dt;
          const cycleT = (a.combatElapsed % cycleLen) / cycleLen;
          swingBucket = Math.floor(a.combatElapsed / cycleLen);

          if (cycleT < 0.24) {
            // Phase 1: Anticipation Coil (stays in side stance, pull back + crouch squash)
            const p = easeInOutQuad(cycleT / 0.24);
            frm = 3;
            offsetX = -5.5 * p;
            offsetY = 0.8 * p;
            scaleX = 1 + 0.11 * p;
            scaleY = 1 - 0.12 * p;
            rot = -0.14 * p;
            skewX = -0.10 * p;
          } else if (cycleT < 0.38) {
            // Phase 2: Explosive Lunge & Slash
            const raw = (cycleT - 0.24) / 0.14;
            const p = easeOutExpo(raw);
            frm = 5;
            offsetX = -5.5 + 19.0 * p;
            offsetY = -5.0 * Math.sin(raw * Math.PI);
            scaleX = 1.14 - 0.10 * p;
            scaleY = 0.90 + 0.07 * p;
            rot = -0.14 + 0.34 * p;
            skewX = -0.10 + 0.23 * p;
          } else if (cycleT < 0.46) {
            // Phase 3: Crisp Hit-Stop Impact hold
            const p = smoothstep((cycleT - 0.38) / 0.08);
            frm = 5;
            offsetX = 13.5 - 0.6 * p;
            offsetY = 0.4 * p;
            scaleX = 1.04 + 0.03 * p;
            scaleY = 0.97 - 0.03 * p;
            rot = 0.20 - 0.02 * p;
            skewX = 0.13 - 0.03 * p;
            strikeReady = true;
          } else if (cycleT < 0.70) {
            // Phase 4: Arc Follow-Through settle
            const p = easeOutCubic((cycleT - 0.46) / 0.24);
            frm = 5;
            offsetX = 12.9 - 9.4 * p;
            offsetY = 0.4 * (1 - p);
            scaleX = 1.07 - 0.07 * p;
            scaleY = 0.94 + 0.06 * p;
            rot = 0.18 - 0.13 * p;
            skewX = 0.10 - 0.08 * p;
          } else {
            // Phase 5: Elastic Spring Return in side combat stance
            const raw = (cycleT - 0.70) / 0.30;
            const p = easeOutBack(raw);
            frm = raw < 0.33 ? 5 : 3;
            offsetX = 3.5 * (1 - p);
            rot = 0.05 * (1 - p);
            skewX = 0.02 * (1 - p);
          }
        } else {
          const breath = Math.sin(nowSec * 3.1 + a.phaseOffset);
          frm = 0;
          scaleY = 1 + breath * 0.034;
          scaleX = 1 - breath * 0.020;
          rot = Math.sin(nowSec * 1.55 + a.phaseOffset) * 0.022;
        }

        const shadowScale = clamp01(1 + offsetY * 0.05);
        ctx.fillStyle = `rgba(27,42,65,${(0.32 * shadowScale).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(wx + a.facing * offsetX, wy + 1.5, 11.5 * shadowScale, 3.6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (img && img.complete && img.naturalWidth > 0) {
          const fw = img.naturalWidth / 6;
          const fh = img.naturalHeight;
          ctx.save();
          ctx.translate(wx + a.facing * offsetX, wy + offsetY);
          ctx.scale(drawFacing * scaleX, scaleY);
          ctx.rotate(rot);
          ctx.transform(1, 0, skewX, 1, 0, 0);
          ctx.drawImage(img, frm * fw, 0, fw, fh, -29, -54, 58, 58);
          ctx.restore();
        }

        const bubbleFloat = Math.sin(nowSec * 3.0 + a.phaseOffset) * 1.1;
        hudBadges.push({
          wx: wx + a.facing * offsetX * 0.5,
          wy: wy - 58 + offsetY * 0.5 + bubbleFloat,
          status: a.status,
          color: STATUS_WORLD_COLOR[a.status] ?? '#4156f6',
        });

        if (a.status === 'working' && !a.walking) {
          const agentReg = regionAt(Math.round(a.x), Math.round(a.y));
          let b = battles.get(a.id);
          if (!b) {
            let hash = 0;
            for (let k = 0; k < a.id.length; k++) {
              hash = (hash * 31 + a.id.charCodeAt(k)) | 0;
            }
            b = {
              kind: agentReg?.monsterKind ?? Math.abs(hash) % 4,
              hp: 4,
              maxHp: 4,
              displayHp: 4,
              hitFlash: 0,
              recoil: 0,
              spawnProgress: 0,
              deathProgress: 0,
              respawnTimer: 0,
              lastSwingBucket: swingBucket,
            };
            battles.set(a.id, b);
          }

          const mWorldX = wx + a.facing * 24;
          const mWorldY = wy;

          if (b.respawnTimer > 0) {
            b.respawnTimer -= dt;
            if (b.respawnTimer <= 0) {
              b.kind = agentReg?.monsterKind ?? (b.kind + 1) % 4;
              b.hp = b.maxHp;
              b.displayHp = b.maxHp;
              b.hitFlash = 0;
              b.recoil = 0;
              b.spawnProgress = 0;
              b.deathProgress = 0;
              for (let p = 0; p < 4; p++) {
                dustPuffs.push({
                  x: mWorldX + (p - 1.5) * 4,
                  y: mWorldY - 2,
                  life: 0.42,
                  maxLife: 0.42,
                  r: 2.5,
                });
              }
            }
          } else if (b.deathProgress > 0) {
            b.deathProgress = Math.min(1, b.deathProgress + dt * 5.0);
            const fadeScale = Math.max(0.05, 1 - easeInOutQuad(b.deathProgress));
            const mx = wx + a.facing * (24 + b.recoil);
            const my = wy;
            ctx.save();
            ctx.globalAlpha = 1 - b.deathProgress;
            drawPixelMonster(ctx, mx, my, b.kind, -a.facing, nowSec, b.hitFlash / 0.18, fadeScale, 0);
            ctx.restore();
            if (b.deathProgress >= 1) {
              b.deathProgress = 0;
              b.respawnTimer = 0.65;
            }
          } else {
            b.spawnProgress = Math.min(1, b.spawnProgress + dt * 4.2);
            if (strikeReady && b.lastSwingBucket !== swingBucket) {
              b.lastSwingBucket = swingBucket;
              b.hp -= 1;
              b.hitFlash = 0.18;
              b.recoil = 4.2;

              slashArcs.push({
                x: mWorldX - a.facing * 8,
                y: mWorldY - 14,
                facing: a.facing,
                color: CHAMPION_ACCENT[a.spriteId] ?? '#fde047',
                life: 0.24,
                maxLife: 0.24,
              });

              for (let s = 0; s < 5; s++) {
                const ang = (s - 2) * 0.45;
                forgeSparks.push({
                  x: mWorldX,
                  y: mWorldY - 12,
                  vx: a.facing * (0.9 + Math.cos(ang) * 0.8),
                  vy: -1.1 - Math.abs(Math.sin(ang)) * 0.9,
                  life: 18,
                });
              }
              const isKill = b.hp <= 0;
              const dmg = 135 + ((swingBucket * 37 + b.kind * 29) % 115);
              combatPops.push({
                x: mWorldX,
                y: mWorldY - 26,
                text: isKill ? 'CRIT!' : `-${dmg}`,
                color: isKill ? '#fde047' : '#ffffff',
                life: 36,
                maxLife: 36,
              });
              if (isKill) {
                for (let s = 0; s < 7; s++) {
                  const ang = (Math.PI * 2 * s) / 7;
                  forgeSparks.push({
                    x: mWorldX,
                    y: mWorldY - 12,
                    vx: Math.cos(ang) * 1.3,
                    vy: Math.sin(ang) * 1.1 - 0.6,
                    life: 24,
                  });
                }
                combatPops.push({
                  x: mWorldX,
                  y: mWorldY - 34,
                  text: '+25g',
                  color: '#facc15',
                  life: 44,
                  maxLife: 44,
                });
                b.deathProgress = 0.01;
              }
            }

            b.hitFlash = Math.max(0, b.hitFlash - dt);
            b.recoil = Math.max(0, b.recoil - 18 * dt);
            b.displayHp += (Math.max(0, b.hp) - b.displayHp) * (1 - Math.exp(-10 * dt));

            if (b.hp > 0) {
              const mx = wx + a.facing * (24 + b.recoil);
              const my = wy;
              const spawnScale = easeOutBack(b.spawnProgress);
              const hitSquash = clamp01(b.recoil / 4.2);
              ctx.fillStyle = 'rgba(8,12,20,0.36)';
              ctx.beginPath();
              ctx.ellipse(mx, my + 1.5, 9, 3, 0, 0, Math.PI * 2);
              ctx.fill();
              drawPixelMonster(
                ctx,
                mx,
                my,
                b.kind,
                -a.facing,
                nowSec,
                b.hitFlash / 0.18,
                spawnScale,
                hitSquash,
              );
              hudHpBars.push({
                wx: mx,
                wy: my - 31,
                hp: b.hp,
                maxHp: b.maxHp,
                displayHp: b.displayHp,
              });
            }
          }
        } else {
          battles.delete(a.id);
        }

        if (isSelectedAgent || scale >= 1.15) {
          const label = a.name.length > 18 ? `${a.name.slice(0, 17)}…` : a.name;
          hudNameplates.push({
            wx,
            wy: wy + 7,
            label,
            accent: CHAMPION_ACCENT[a.spriteId] ?? '#60a5fa',
            selected: isSelectedAgent,
          });
        }
      }

      if (slashArcs.length > 0) {
        for (let i = slashArcs.length - 1; i >= 0; i--) {
          const sa = slashArcs[i]!;
          sa.life -= dt;
          if (sa.life <= 0) {
            slashArcs.splice(i, 1);
            continue;
          }
          const prog = 1 - sa.life / sa.maxLife;
          const alpha = 1 - easeInOutQuad(prog);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(sa.x, sa.y);
          ctx.scale(sa.facing, 1);
          ctx.lineCap = 'round';
          ctx.strokeStyle = sa.color;
          ctx.lineWidth = 3 - prog * 1.4;
          ctx.beginPath();
          ctx.arc(-4, 0, 11 + prog * 5, -0.95, 0.85);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-4, 0, 12 + prog * 5, -0.7, 0.65);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i]!;
        p.life -= dt;
        if (p.life <= 0) dustPuffs.splice(i, 1);
        else {
          const prog = 1 - p.life / p.maxLife;
          const radius = p.r + prog * 3.8;
          ctx.fillStyle = `rgba(255, 248, 231, ${((1 - prog) * 0.55).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y - prog * 3.2, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // PASS 2: Razor-Sharp Native Screen-Space HD HUD
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const toScreen = (wx: number, wy: number) => ({
        x: cssW / 2 + (wx - camX) * scale,
        y: cssH / 2 + (wy - camY) * scale,
      });

      // Region Heraldic Cartouches — WorkAdventure Midnight Navy Glass
      ctx.font = '700 11px Oswald, "Roboto Condensed", Arial, sans-serif';
      for (const reg of RUNETERRA_REGIONS) {
        const anchor = REGION_PLAQUE_ANCHORS[reg.id];
        const sp = toScreen(anchor.x, anchor.y);
        if (sp.x < -140 || sp.x > cssW + 140 || sp.y < -30 || sp.y > cssH + 30) continue;
        const text = `${reg.name.toUpperCase()} · ${reg.repo.toUpperCase()}`;
        const tw = ctx.measureText(text).width;
        const pw = Math.ceil(tw + 28);
        const ph = 24;
        const px = Math.round(sp.x - pw / 2);
        const py = Math.round(sp.y - ph / 2);
        ctx.fillStyle = 'rgba(27, 42, 65, 0.88)';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 8);
        ctx.fill();
        ctx.strokeStyle = reg.accent;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = reg.accent;
        ctx.beginPath();
        ctx.arc(px + 11, py + ph / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f9fafb';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, px + 19, py + ph / 2 + 0.5);
      }

      // Agent Status Speech Bubbles (WorkAdventure style with expressive glyph)
      ctx.font = '700 10px "Roboto Condensed", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const b of hudBadges) {
        const sp = toScreen(b.wx, b.wy);
        ctx.fillStyle = 'rgba(27, 42, 65, 0.94)';
        ctx.beginPath();
        ctx.roundRect(sp.x - 10, sp.y - 10, 20, 17, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sp.x - 3.5, sp.y + 7);
        ctx.lineTo(sp.x, sp.y + 11);
        ctx.lineTo(sp.x + 3.5, sp.y + 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sp.x - 10, sp.y - 10, 20, 17, 6);
        ctx.stroke();
        ctx.fillStyle = b.color;
        if (b.status === 'input') {
          ctx.fillText('?', sp.x, sp.y - 1);
        } else if (b.status === 'alert') {
          ctx.fillText('!', sp.x, sp.y - 1);
        } else if (b.status === 'working') {
          ctx.fillText('⚔', sp.x, sp.y - 1);
        } else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y - 1.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.textAlign = 'left';

      // Monster HP Bars
      for (const bar of hudHpBars) {
        const sp = toScreen(bar.wx, bar.wy);
        const bw = 36;
        const bh = 5;
        const bx = Math.round(sp.x - bw / 2);
        const by = Math.round(sp.y);
        ctx.fillStyle = '#1b2a41';
        ctx.beginPath();
        ctx.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fill();
        const trailW = Math.max(0, Math.round((bw * bar.displayHp) / bar.maxHp));
        if (trailW > 0) {
          ctx.fillStyle = '#f9fafb';
          ctx.beginPath();
          ctx.roundRect(bx, by, trailW, bh, 2);
          ctx.fill();
        }
        const fillW = Math.max(2, Math.round((bw * bar.hp) / bar.maxHp));
        ctx.fillStyle = bar.hp === 1 ? '#e9c84e' : '#ea6e53';
        ctx.beginPath();
        ctx.roundRect(bx, by, fillW, bh, 2);
        ctx.fill();
      }

      // Agent Nameplates — WorkAdventure Midnight Navy Pills
      ctx.font = '600 11px "Roboto Condensed", Arial, sans-serif';
      for (const np of hudNameplates) {
        const sp = toScreen(np.wx, np.wy);
        const tw = ctx.measureText(np.label).width;
        const pw = Math.ceil(tw + 20);
        const ph = 20;
        const px = Math.round(sp.x - pw / 2);
        const py = Math.round(sp.y);
        ctx.fillStyle = np.selected ? 'rgba(65, 86, 246, 0.92)' : 'rgba(27, 42, 65, 0.90)';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 8);
        ctx.fill();
        ctx.strokeStyle = np.selected ? '#56eaff' : 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = np.selected ? 1.4 : 1;
        ctx.stroke();
        ctx.fillStyle = np.selected ? '#56eaff' : np.accent;
        ctx.beginPath();
        ctx.arc(px + 8, py + ph / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f9fafb';
        ctx.textBaseline = 'middle';
        ctx.fillText(np.label, px + 14, py + ph / 2 + 0.5);
      }

      // Floating Combat Numbers — elastic pop-in with ease-out float
      if (combatPops.length > 0) {
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = combatPops.length - 1; i >= 0; i--) {
          const pop = combatPops[i]!;
          const age = 1 - pop.life / pop.maxLife;
          const popRise = (0.34 - 0.20 * easeOutCubic(age)) * dt60;
          pop.y -= popRise;
          pop.life -= dt60;
          if (pop.life <= 0) {
            combatPops.splice(i, 1);
            continue;
          }
          const sp = toScreen(pop.x, pop.y);
          const popScale = age < 0.25 ? 1.35 - 0.35 * easeOutCubic(age / 0.25) : 1.0;
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = Math.min(1, pop.life / 12);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#1b2a41';
          ctx.strokeText(pop.text, 0, 0);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, 0, 0);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';
      }
      ctx.textBaseline = 'alphabetic';

      // Keep canvas bright & vibrant in all themes (WorkAdventure signature)
      void isDarkTheme;

      // Minimap (2x HD)
      miniCtx.setTransform(1, 0, 0, 1, 0, 0);
      miniCtx.drawImage(miniCache, 0, 0);
      miniCtx.setTransform(2, 0, 0, 2, 0, 0);
      for (const a of agentsRef.current) {
        miniCtx.fillStyle = STATUS_WORLD_COLOR[a.status] ?? '#62aef0';
        miniCtx.beginPath();
        miniCtx.arc(a.x, a.y, 1.8, 0, Math.PI * 2);
        miniCtx.fill();
      }
      miniCtx.strokeStyle = '#fde68a';
      miniCtx.lineWidth = 0.75;
      miniCtx.strokeRect(ox / TILE, oy / TILE, viewW / TILE, viewH / TILE);

      if (now - lastCoordUpdate > 120) {
        lastCoordUpdate = now;
        const nextCoord = `${Math.round(camRef.current.x / TILE)}, ${Math.round(camRef.current.y / TILE)}`;
        if (nextCoord !== lastCoordText && coordsRef.current) {
          lastCoordText = nextCoord;
          coordsRef.current.textContent = nextCoord;
        }
        const nextZoom = `${camRef.current.scale.toFixed(1)}x`;
        if (nextZoom !== lastZoomText && zoomTextRef.current) {
          lastZoomText = nextZoom;
          zoomTextRef.current.textContent = nextZoom;
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    let dragStart: { x: number; y: number } | null = null;
    let camStart = { x: 0, y: 0 };
    let didDrag = false;

    const clientToTile = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const sc = getEffectiveScale(camRef.current.scale);
      const worldX = camRef.current.x + (clientX - rect.left - rect.width / 2) / sc;
      const worldY = camRef.current.y + (clientY - rect.top - rect.height / 2) / sc;
      return {
        tx: Math.floor(worldX / TILE),
        ty: Math.floor(worldY / TILE),
      };
    };

    const onDown = (e: PointerEvent) => {
      dragStart = { x: e.clientX, y: e.clientY };
      camStart = { x: camRef.current.targetX, y: camRef.current.targetY };
      didDrag = false;
    };

    const onMove = (e: PointerEvent) => {
      if (dragStart) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (Math.hypot(dx, dy) > 4) {
          didDrag = true;
          camRef.current.follow = false;
          const sc = getEffectiveScale(camRef.current.scale);
          camRef.current.targetX = camStart.x - dx / sc;
          camRef.current.targetY = camStart.y - dy / sc;
          hideTooltip();
          return;
        }
      }
      const rect = canvas.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
        hideTooltip();
        return;
      }
      const { tx, ty } = clientToTile(e.clientX, e.clientY);
      const hitAgent = agentsRef.current.find((a) => Math.hypot(a.x - tx, a.y - ty) <= 1.8);
      if (hitAgent) {
        const sbxTag = hitAgent.kind === 'opencode' ? ` · OpenCode (${hitAgent.sandboxName ?? 'sbx'})` : '';
        showTooltip(`${hitAgent.name} · ${hitAgent.occupation} (${hitAgent.zone})${sbxTag}`, e.clientX + 12, e.clientY - 28);
        return;
      }
      const landmarkReg = hitRegionLandmark(tx, ty);
      if (landmarkReg?.view) {
        showTooltip(`${landmarkReg.landmark} · Click to open ${landmarkReg.view}`, e.clientX + 12, e.clientY - 28);
        return;
      }
      const hoverReg = regionAt(tx, ty);
      if (hoverReg) {
        showTooltip(`${hoverReg.name} · ${hoverReg.repo}`, e.clientX + 12, e.clientY - 28);
        return;
      }
      hideTooltip();
    };

    const onUp = (e: PointerEvent) => {
      if (!dragStart) return;
      const wasDrag = didDrag;
      dragStart = null;
      if (wasDrag) return;
      const { tx, ty } = clientToTile(e.clientX, e.clientY);

      const hitAgent = agentsRef.current.find((a) => Math.hypot(a.x - tx, a.y - ty) <= 1.8);
      if (hitAgent) {
        camRef.current.targetX = hitAgent.x * TILE;
        camRef.current.targetY = hitAgent.y * TILE - 10;
        camRef.current.targetScale = Math.max(camRef.current.targetScale, 2.0);
        camRef.current.follow = true;
        const rid = hitAgent.regionId ?? regionAt(Math.round(hitAgent.x), Math.round(hitAgent.y))?.id;
        if (rid) setActiveRegionId(rid);
        void openAgentChat(hitAgent.id);
        return;
      }

      const landmarkReg = hitRegionLandmark(tx, ty);
      if (landmarkReg?.view) {
        setActiveView(landmarkReg.view);
        return;
      }

      if (isWalkable(tx, ty) && selectedRef.current) {
        const active = agentsRef.current.find((a) => a.id === selectedRef.current);
        if (active) {
          active.targetX = tx;
          active.targetY = ty;
          void updateVillageAgentPos(active.id, tx, ty);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      camRef.current.targetScale = getEffectiveScale(camRef.current.targetScale * factor);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      keysDown.add(e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => keysDown.delete(e.key);
    const onWindowBlur = () => keysDown.clear();

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      themeObs.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [focusWorldAtlas, getEffectiveScale, openAgentChat, setActiveView, updateVillageAgentPos]);

  const finishTour = () => {
    localStorage.setItem('vh-onboarding-done', 'true');
    focusWorldAtlas();
    setTourActive(false);
  };

  const currentTourStep = TOUR_STEPS[tourIdx];

  return (
    <div
      ref={containerRef}
      className="relative flex h-[calc(100vh-57px)] w-full flex-1 bg-[#185da6] p-2.5"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab rounded-xl shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)] active:cursor-grabbing"
      />

      {/* Top Floating Runeterra Regions Toolbar — WorkAdventure Segmented Pill Bar */}
      <div className="pointer-events-none absolute top-5 right-5 left-5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center overflow-hidden rounded-lg border border-white/15 bg-[#1b2a41]/80 p-1 shadow-[0_8px_24px_rgba(2,14,29,0.45)] backdrop-blur-[8px]">
          <button
            type="button"
            onClick={() => focusWorldAtlas()}
            className={`cursor-pointer rounded-s-[6px] px-3 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors duration-150 ${
              activeRegionId === 'world'
                ? 'vo-hud-active'
                : 'text-[#d4deed] hover:bg-white/10 hover:text-white'
            }`}
          >
            World Atlas
          </button>
          {RUNETERRA_REGIONS.map((reg, idx) => {
            const count = regionCounts[reg.id] ?? 0;
            const active = activeRegionId === reg.id;
            const isLast = idx === RUNETERRA_REGIONS.length - 1;
            return (
              <button
                key={reg.id}
                type="button"
                onClick={() => focusRegion(reg.id)}
                title={`${reg.name} · ${reg.repo}`}
                className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors duration-150 ${
                  isLast ? 'rounded-e-[6px]' : 'rounded-none'
                } ${
                  active
                    ? 'vo-hud-active'
                    : 'text-[#a9bddb] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: reg.accent }}
                />
                <span>{reg.name}</span>
                {count > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold tabular-nums ${
                      active ? 'bg-[#56eaff] text-[#1b2a41]' : 'bg-white/15 text-[#f9fafb]'
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#1b2a41]/80 p-1 shadow-[0_8px_24px_rgba(2,14,29,0.45)] backdrop-blur-[8px]">
          <button
            type="button"
            onClick={() => {
              camRef.current.targetScale = getEffectiveScale(camRef.current.targetScale * 0.8);
            }}
            aria-label="Zoom out"
            className="cursor-pointer rounded-s-[6px] px-2.5 py-1 font-mono text-xs font-bold text-[#f9fafb] hover:bg-white/10"
          >
            −
          </button>
          <span
            ref={zoomTextRef}
            className="min-w-[40px] text-center font-mono text-xs font-bold text-[#56eaff] tabular-nums"
          >
            1.0x
          </span>
          <button
            type="button"
            onClick={() => {
              camRef.current.targetScale = getEffectiveScale(camRef.current.targetScale * 1.25);
            }}
            aria-label="Zoom in"
            className="cursor-pointer px-2.5 py-1 font-mono text-xs font-bold text-[#f9fafb] hover:bg-white/10"
          >
            +
          </button>
          <span className="mx-0.5 h-4 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => focusWorldAtlas()}
            className="cursor-pointer rounded-e-[6px] px-2.5 py-1 text-xs font-semibold tracking-wider text-[#d4deed] uppercase hover:bg-white/10 hover:text-white"
          >
            Fit
          </button>
        </div>
      </div>

      {/* Minimap — WorkAdventure Midnight Navy Glass */}
      <div className="absolute bottom-5 left-5 z-10 flex flex-col gap-1.5 rounded-lg border border-white/15 bg-[#1b2a41]/88 p-2 shadow-[0_8px_24px_rgba(2,14,29,0.45)] backdrop-blur-[8px]">
        <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold tracking-wide text-[#d4deed] uppercase">
          <span className="inline-flex items-center gap-1.5">
            <span className="rounded bg-[#4156f6] px-1 font-mono text-[9px] text-white">N</span>
            <span className="vo-display">Runeterra Atlas</span>
          </span>
          <span ref={coordsRef} className="font-mono text-[#56eaff]">64, 40</span>
        </div>
        <canvas
          ref={miniRef}
          width={MAP_W * 2}
          height={MAP_H * 2}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            camRef.current.follow = false;
            camRef.current.targetX = ((e.clientX - rect.left) / rect.width) * MAP_W * TILE;
            camRef.current.targetY = ((e.clientY - rect.top) / rect.height) * MAP_H * TILE;
          }}
          className="h-[115px] w-[184px] cursor-pointer rounded-md border border-white/12"
        />
      </div>

      {/* Floating WorkAdventure Bottom-Center Selected-Champion Action Dock */}
      {(() => {
        const sel = realAgents.find((a) => a.id === selectedVillageAgentId);
        if (!sel) return null;
        const gs = sel.workspaceDir ? gitStatuses[sel.workspaceDir] : undefined;
        const reg = RUNETERRA_REGIONS.find(
          (r) => r.id === sel.regionId || r.name === sel.zone,
        );
        return (
          <div className="vo-hud-glass pointer-events-auto absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 rounded-xl px-3 py-2 shadow-[0_8px_32px_rgba(2,14,29,0.5)] lg:flex">
            <img
              src={`/assets/lol-champions/portraits/${sel.spriteId}-portrait.png?v=${CHAMPION_ASSET_VERSION}`}
              alt={sel.name}
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-lg bg-[#0b1b32] object-contain"
              style={{ boxShadow: `inset 0 0 0 1px ${reg?.accent ?? '#4156f6'}` }}
            />
            <div className="min-w-0 max-w-[200px]">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold text-[#f9fafb]">
                  {sel.name}
                </span>
                {gs ? (
                  <span className="shrink-0 rounded bg-[#0b1b32] px-1.5 py-0.5 font-mono text-[10px] text-[#56eaff]">
                    {gs.branch}
                    {gs.dirtyCount > 0 ? ` · ${gs.dirtyCount}M` : ''}
                  </span>
                ) : null}
              </div>
              <div className="truncate font-mono text-[10px] text-[#a9bddb]">
                {sel.currentTicket}
              </div>
            </div>
            <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#0b1b32]/75 p-0.5">
              <button
                type="button"
                onClick={() => void openAgentChat(sel.id)}
                className="cursor-pointer rounded-s-md bg-[#4156f6] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#6172f5]"
              >
                Chat
              </button>
              {sel.workspaceDir ? (
                <>
                  <button
                    type="button"
                    onClick={() => void openWorkspaceTool(sel.workspaceDir!, 'vscode')}
                    className="cursor-pointer px-2.5 py-1 text-[11px] font-semibold text-[#d4deed] hover:bg-white/10 hover:text-white"
                  >
                    VS Code
                  </button>
                  <button
                    type="button"
                    onClick={() => void openWorkspaceTool(sel.workspaceDir!, 'terminal')}
                    className="cursor-pointer px-2.5 py-1 text-[11px] font-semibold text-[#d4deed] hover:bg-white/10 hover:text-white"
                  >
                    Term
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(sel.workspaceDir!);
                      pushToast('Copied workspace path', 'info');
                    }}
                    className="cursor-pointer rounded-e-md px-2.5 py-1 text-[11px] font-semibold text-[#a9bddb] hover:bg-white/10 hover:text-white"
                  >
                    Copy
                  </button>
                </>
              ) : null}
            </div>
          </div>
        );
      })()}

      {/* Hover Tooltip */}
      <div
        ref={tooltipRef}
        className="pointer-events-none fixed top-0 left-0 z-40 rounded-lg border border-white/15 bg-[#1b2a41]/92 px-2.5 py-1 text-xs font-medium text-[#f9fafb] shadow-lg backdrop-blur-[8px]"
        style={{ opacity: 0, transform: 'translate3d(-9999px, -9999px, 0)' }}
      />

      {/* Onboarding Spotlight & Close-Up Tooltip */}
      {tourActive && currentTourStep && tourRect ? (
        <div className="fixed inset-0 z-50 pointer-events-none">
          <div
            className="fixed rounded-2xl border-2 transition-all duration-200"
            style={{
              left: tourRect.left,
              top: tourRect.top,
              width: tourRect.width,
              height: tourRect.height,
              borderColor: tourRect.closeup ? '#56eaff' : '#4156f6',
              boxShadow: '0 0 0 9999px rgba(11, 27, 50, 0.62)',
            }}
          />
          <div
            className="pointer-events-auto fixed w-80 rounded-xl border border-white/15 bg-[#1b2a41]/95 p-4 text-[#f9fafb] shadow-2xl backdrop-blur-[8px]"
            style={{
              left: Math.min(window.innerWidth - 340, Math.max(16, tourRect.left + tourRect.width + 14)),
              top: Math.min(window.innerHeight - 230, Math.max(72, tourRect.top + 8)),
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="rounded-sm bg-[#4156f6] px-2 py-0.5 text-[11px] font-bold text-white uppercase">
                  Step {tourIdx + 1} of {TOUR_STEPS.length}
                </span>
                {tourRect.closeup ? (
                  <span className="rounded-sm bg-[#56eaff] px-2 py-0.5 text-[11px] font-bold text-[#1b2a41] uppercase">
                    Region
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={finishTour}
                className="cursor-pointer text-xs font-medium text-[#a9bddb] hover:text-white"
              >
                Skip
              </button>
            </div>
            <h3 className="vo-display text-sm font-bold text-white">{currentTourStep.title}</h3>
            <p className="vo-content-font mt-1 text-xs leading-relaxed text-[#d4deed]">{currentTourStep.body}</p>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1">
                {TOUR_STEPS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === tourIdx ? 'w-4 bg-[#56eaff]' : 'w-1.5 bg-white/25'
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                {tourIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTourIdx((i) => Math.max(0, i - 1))}
                    className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/15"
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
                  className="cursor-pointer rounded-lg bg-[#4156f6] px-3.5 py-1 text-xs font-bold text-white hover:bg-[#6172f5]"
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
