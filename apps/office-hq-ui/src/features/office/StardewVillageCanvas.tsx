import {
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
  REGION_TREES,
  TILE,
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
  working: '#1aae39',
  idle: '#62aef0',
  input: '#f59e0b',
  setup: '#d6b6f6',
  alert: '#ef4444',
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

interface AnimAgent extends RealAgentDto {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: number;
  renderFacing: number;
  phaseOffset: number;
  walking: boolean;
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
    title: 'Close-Up: Shurima (KnowledgeHub)',
    body: 'Click the Sun Disc Ziggurat or use the top Knowledge tab to inspect live Jira, Bitbucket, and Outlook clusters.',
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
    title: 'Central Control Room',
    body: 'Switch seamlessly between World Atlas, Mail, Sources, Operations, and KnowledgeHub.',
  },
];

export const StardewVillageCanvas = memo(function StardewVillageCanvas() {
  const realAgents = useHqStore((s) => s.realAgents);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const agentFocusNonce = useHqStore((s) => s.agentFocusNonce);
  const tourActive = useHqStore((s) => s.tourActive);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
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
          targetX: ra.posX,
          targetY: ra.posY,
          facing: prev.facing,
          renderFacing: prev.renderFacing,
          phaseOffset: prev.phaseOffset,
          walking: prev.walking,
        };
      }
      return {
        ...ra,
        x: ra.posX ?? ra.homeX,
        y: ra.posY ?? ra.homeY,
        targetX: ra.posX ?? ra.homeX,
        targetY: ra.posY ?? ra.homeY,
        facing: 1,
        renderFacing: 1,
        phaseOffset: (idx * 1.37) % (Math.PI * 2),
        walking: false,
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
      img.src = `/assets/lol-champions/sprites/${champ.id}-sprite.png`;
      sprites[champ.id] = img;
    }

    const keysDown = new Set<string>();
    const dustPuffs: Array<{ x: number; y: number; life: number }> = [];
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
      const sc = getEffectiveScale(camRef.current.scale);
      const w = Math.max(160, Math.floor((box.width - 20) / sc));
      const h = Math.max(120, Math.floor((box.height - 20) / sc));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;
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

    const r = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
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
        syncCanvasSize();
      } else if (camRef.current.scale !== camRef.current.targetScale) {
        camRef.current.scale = camRef.current.targetScale;
        syncCanvasSize();
      }

      clampCam();
      const dxCam = camRef.current.targetX - camRef.current.x;
      const dyCam = camRef.current.targetY - camRef.current.y;
      camRef.current.x = Math.abs(dxCam) < 0.25 ? camRef.current.targetX : camRef.current.x + dxCam * ease;
      camRef.current.y = Math.abs(dyCam) < 0.25 ? camRef.current.targetY : camRef.current.y + dyCam * ease;

      const ox = Math.floor(camRef.current.x - canvas.width / 2);
      const oy = Math.floor(camRef.current.y - canvas.height / 2);

      const worldW = MAP_W * TILE;
      const worldH = MAP_H * TILE;
      if (ox < 0 || oy < 0 || ox + canvas.width > worldW || oy + canvas.height > worldH) {
        r(0, 0, canvas.width, canvas.height, '#0b192b');
      }
      const sx = Math.max(0, ox);
      const sy = Math.max(0, oy);
      const ex = Math.min(worldW, ox + canvas.width);
      const ey = Math.min(worldH, oy + canvas.height);
      const sw = ex - sx;
      const sh = ey - sy;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(worldCache, sx, sy, sw, sh, sx - ox, sy - oy, sw, sh);
      }

      // Ocean shimmer
      const shimmerStep = Math.floor(nowSec * 2.2);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
      const minTx = Math.max(0, Math.floor(ox / TILE));
      const maxTx = Math.min(MAP_W - 1, Math.ceil((ox + canvas.width) / TILE));
      const minTy = Math.max(0, Math.floor(oy / TILE));
      const maxTy = Math.min(MAP_H - 1, Math.ceil((oy + canvas.height) / TILE));
      for (let ty = minTy; ty <= maxTy; ty += 2) {
        for (let tx = minTx; tx <= maxTx; tx += 3) {
          if (!regionAt(tx, ty) && (tx + ty + shimmerStep) % 7 === 0) {
            ctx.fillRect(tx * TILE - ox + 3, ty * TILE - oy + 6, 7, 2);
          }
        }
      }

      // Live landmark flourishes & biome foliage
      drawLiveLandmarkEffects(ctx, ox, oy, canvas.width, canvas.height, nowSec);

      for (let i = 0; i < REGION_TREES.length; i++) {
        const t = REGION_TREES[i]!;
        const px = t.tx * TILE - ox;
        const py = t.ty * TILE - oy;
        if (px < -24 || py < -24 || px > canvas.width + 24 || py > canvas.height + 24) continue;
        const sway = Math.sin(nowSec * 2.1 + i) * 0.8;
        drawRegionFoliage(ctx, t, px, py, sway, nowSec);
      }

      // Ambient particles per region
      for (const p of ambientParticles) {
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        if (Math.abs(p.x / TILE - p.reg.cx) > p.reg.rx) p.x = (p.reg.cx - p.reg.rx + 2) * TILE;
        if (Math.abs(p.y / TILE - p.reg.cy) > p.reg.ry) {
          p.y = (p.reg.cy - (p.vy < 0 ? -p.reg.ry + 2 : p.reg.ry - 2)) * TILE;
        }
        const sxp = p.x - ox;
        const syp = p.y - oy;
        if (sxp >= 0 && syp >= 0 && sxp <= canvas.width && syp <= canvas.height) {
          ctx.fillStyle = p.reg.particle;
          ctx.fillRect(Math.round(sxp), Math.round(syp), 2, 2);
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
        else ctx.fillRect(Math.round(sp.x - ox), Math.round(sp.y - oy), 2, 2);
      }

      // Agents
      const sorted = [...agentsRef.current].sort((a, b) => a.y - b.y);
      const facingEase = 1 - Math.exp(-18 * dt);
      for (const a of sorted) {
        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.04) {
          a.walking = true;
          const speed = Math.min(0.11, 0.03 + dist * 0.08) * dt60;
          const step = Math.min(dist, speed);
          a.x += (dx / dist) * step;
          a.y += (dy / dist) * step;
          if (Math.abs(dx) > 0.01) a.facing = dx < 0 ? -1 : 1;
          if (Math.floor(now / 16) % 10 === 0) {
            dustPuffs.push({ x: a.x * TILE, y: a.y * TILE + 2, life: 14 });
          }
        } else {
          a.x = a.targetX;
          a.y = a.targetY;
          a.walking = false;
        }
        a.renderFacing += (a.facing - a.renderFacing) * facingEase;
        const drawFacing =
          Math.abs(a.renderFacing) < 0.08
            ? Math.sign(a.facing || 1) * 0.08
            : a.renderFacing;

        const px = a.x * TILE - ox;
        const py = a.y * TILE - oy;
        if (px < -48 || py < -56 || px > canvas.width + 48 || py > canvas.height + 48) continue;
        const isSelectedAgent = selectedRef.current === a.id;
        if (isSelectedAgent) {
          const champAccent = CHAMPION_ACCENT[a.spriteId] ?? '#60a5fa';
          const pulse = 0.72 + Math.sin(nowSec * 4.5) * 0.25;
          ctx.save();
          ctx.globalAlpha = 0.22 * pulse;
          ctx.fillStyle = champAccent;
          ctx.beginPath();
          ctx.ellipse(px, py + 1, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = champAccent;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.ellipse(px, py + 1, 13, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          // 4 rotating cardinal rune ticks
          for (let t = 0; t < 4; t++) {
            const ang = nowSec * 1.8 + (t * Math.PI) / 2;
            const tx = Math.round(px + Math.cos(ang) * 14);
            const ty = Math.round(py + 1 + Math.sin(ang) * 5.5);
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(tx - 1, ty - 1, 2, 2);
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
        let showGhost = false;
        let strikeReady = false;
        let swingBucket = 0;

        if (a.walking) {
          const wPhase = nowSec * 11.5 + a.phaseOffset;
          const wIdx = Math.floor((wPhase / Math.PI) * 2) & 3;
          frm = [2, 3, 4, 3][wIdx] ?? 3;
          const lift = Math.abs(Math.sin(wPhase));
          offsetY = -lift * 2.8;
          rot = Math.sin(wPhase) * 0.065;
          scaleY = 1 + (lift - 0.35) * 0.07;
          scaleX = 1 - (lift - 0.35) * 0.05;
        } else if (a.status === 'working') {
          const combatTime = now + a.phaseOffset * 140;
          const cycleT = (combatTime % 1100) / 1100;
          swingBucket = Math.floor(combatTime / 1100);
          if (cycleT < 0.28) {
            const p = easeInOutQuad(cycleT / 0.28);
            frm = 1;
            offsetX = -3.2 * p;
            offsetY = 0.6 * p;
            scaleX = 1 + 0.06 * p;
            scaleY = 1 - 0.08 * p;
            rot = -0.1 * p;
          } else if (cycleT < 0.44) {
            const p = easeOutCubic((cycleT - 0.28) / 0.16);
            frm = 5;
            offsetX = -3.2 + 12.2 * p;
            offsetY = -3.2 * Math.sin(p * Math.PI);
            scaleX = 1.09 - 0.04 * p;
            scaleY = 0.93 + 0.05 * p;
            rot = -0.1 + 0.21 * p;
            showGhost = cycleT >= 0.3;
            strikeReady = cycleT >= 0.35;
          } else if (cycleT < 0.64) {
            const p = easeOutCubic((cycleT - 0.44) / 0.2);
            frm = 5;
            offsetX = 9.0 - 4.5 * p;
            scaleX = 1.05 - 0.05 * p;
            scaleY = 0.98 + 0.02 * p;
            rot = 0.11 - 0.07 * p;
            strikeReady = true;
          } else {
            const p = easeInOutQuad((cycleT - 0.64) / 0.36);
            frm = p < 0.35 ? 5 : 0;
            offsetX = 4.5 * (1 - p);
            rot = 0.04 * (1 - p);
          }
        } else {
          const breath = Math.sin(nowSec * 3.1 + a.phaseOffset);
          frm = 0;
          scaleY = 1 + breath * 0.032;
          scaleX = 1 - breath * 0.018;
          rot = Math.sin(nowSec * 1.55 + a.phaseOffset) * 0.022;
        }

        const shadowScale = clamp01(1 + offsetY * 0.06);
        const shadowW = Math.max(8, 18 * shadowScale);
        ctx.fillStyle = `rgba(10,13,20,${(0.38 * shadowScale).toFixed(2)})`;
        ctx.fillRect(px + a.facing * offsetX - shadowW / 2, py + 1, shadowW, 3);

        if (img && img.complete && img.naturalWidth > 0) {
          if (showGhost) {
            ctx.save();
            ctx.globalAlpha = 0.24;
            ctx.translate(px + a.facing * (offsetX - 4.5), py + offsetY);
            ctx.scale(drawFacing * scaleX, scaleY);
            ctx.rotate(rot * 0.65);
            ctx.drawImage(img, frm * 48, 0, 48, 48, -24, -44, 48, 48);
            ctx.restore();
          }
          ctx.save();
          ctx.translate(px + a.facing * offsetX, py + offsetY);
          ctx.scale(drawFacing * scaleX, scaleY);
          ctx.rotate(rot);
          ctx.drawImage(img, frm * 48, 0, 48, 48, -24, -44, 48, 48);
          ctx.restore();
        }

        const bubbleFloat = Math.sin(nowSec * 3.0 + a.phaseOffset) * 1.1;
        const bx = Math.round(px + a.facing * offsetX * 0.5 - 6);
        const by = Math.round(py - 51 + offsetY * 0.5 + bubbleFloat);
        const stCol = STATUS_WORLD_COLOR[a.status] ?? '#62aef0';
        r(bx, by, 13, 10, '#090d14');
        r(bx + 1, by + 1, 11, 8, stCol);
        r(bx + 2, by + 2, 9, 6, '#101520');
        if (a.status === 'working') {
          r(bx + 4, by + 4, 2, 2, stCol);
          r(bx + 7, by + 4, 2, 2, stCol);
          r(bx + 5, by + 3, 3, 4, '#f8fafc');
        } else if (a.status === 'input' || a.status === 'alert') {
          r(bx + 6, by + 3, 1, 3, stCol);
          r(bx + 6, by + 7, 1, 1, stCol);
        } else {
          r(bx + 5, by + 4, 3, 2, stCol);
        }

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

          const mWorldX = a.x * TILE + a.facing * 24;
          const mWorldY = a.y * TILE;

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
                  life: 16,
                });
              }
            }
          } else if (b.deathProgress > 0) {
            b.deathProgress = Math.min(1, b.deathProgress + dt * 5.0);
            const fadeScale = Math.max(0.05, 1 - easeInOutQuad(b.deathProgress));
            const mx = px + a.facing * (24 + b.recoil);
            const my = py;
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
              const mx = px + a.facing * (24 + b.recoil);
              const my = py;
              const spawnScale = easeOutCubic(b.spawnProgress);
              const hitSquash = clamp01(b.recoil / 4.2);
              r(mx - 8, my + 1, 16, 3, 'rgba(10,13,20,0.38)');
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
              const barX = Math.round(mx - 9);
              const barY = Math.round(my - 30);
              r(barX, barY, 18, 3, '#10131a');
              const trailW = Math.max(0, Math.round((16 * b.displayHp) / b.maxHp));
              if (trailW > 0) r(barX + 1, barY + 1, trailW, 1, '#fef2f2');
              const fillW = Math.max(1, Math.round((16 * b.hp) / b.maxHp));
              r(barX + 1, barY + 1, fillW, 1, b.hp === 1 ? '#f59e0b' : '#ef4444');
            }
          }
        } else {
          battles.delete(a.id);
        }

        if (isSelectedAgent || camRef.current.scale >= 1.35) {
          const label = a.name.length > 18 ? `${a.name.slice(0, 17)}…` : a.name;
          ctx.font = 'bold 6px monospace';
          const tw = Math.ceil(ctx.measureText(label).width);
          const tagW = tw + 11;
          const tagX = Math.round(px - tagW / 2);
          const tagY = Math.round(py + 7);
          const champAccent = CHAMPION_ACCENT[a.spriteId] ?? '#60a5fa';
          ctx.fillStyle = '#090d14';
          ctx.fillRect(tagX - 1, tagY - 1, tagW + 2, 11);
          ctx.fillStyle = isSelectedAgent ? 'rgba(20, 32, 58, 0.96)' : 'rgba(14, 18, 28, 0.9)';
          ctx.fillRect(tagX, tagY, tagW, 9);
          ctx.fillStyle = champAccent;
          ctx.fillRect(tagX + 2, tagY + 2, 3, 5);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(label, tagX + 7, tagY + 6.5);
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
          ctx.translate(sa.x - ox, sa.y - oy);
          ctx.scale(sa.facing, 1);
          ctx.strokeStyle = sa.color;
          ctx.lineWidth = 2.5 - prog * 1.2;
          ctx.beginPath();
          ctx.arc(-4, 0, 11 + prog * 5, -0.95, 0.85);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(-4, 0, 12 + prog * 5, -0.7, 0.65);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (combatPops.length > 0) {
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        for (let i = combatPops.length - 1; i >= 0; i--) {
          const pop = combatPops[i]!;
          pop.y -= 0.24 * dt60;
          pop.life -= dt60;
          if (pop.life <= 0) {
            combatPops.splice(i, 1);
            continue;
          }
          const alpha = Math.min(1, pop.life / 12);
          ctx.globalAlpha = alpha;
          const sxp = Math.round(pop.x - ox);
          const syp = Math.round(pop.y - oy);
          ctx.fillStyle = '#10131a';
          ctx.fillText(pop.text, sxp + 1, syp + 1);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, sxp, syp);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = '#fff8e7';
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i]!;
        p.life -= dt60;
        if (p.life <= 0) dustPuffs.splice(i, 1);
        else ctx.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), 2, 2);
      }

      if (isDarkTheme) {
        ctx.fillStyle = 'rgba(10, 14, 24, 0.06)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Minimap
      miniCtx.drawImage(miniCache, 0, 0);
      for (const a of agentsRef.current) {
        miniCtx.fillStyle = STATUS_WORLD_COLOR[a.status] ?? '#62aef0';
        miniCtx.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 3, 3);
      }
      miniCtx.strokeStyle = '#fde68a';
      miniCtx.lineWidth = 1;
      miniCtx.strokeRect(
        Math.round(ox / TILE),
        Math.round(oy / TILE),
        Math.round(canvas.width / TILE),
        Math.round(canvas.height / TILE),
      );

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
      const ox = Math.floor(camRef.current.x - canvas.width / 2);
      const oy = Math.floor(camRef.current.y - canvas.height / 2);
      const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
      return {
        tx: Math.floor((sx + ox) / TILE),
        ty: Math.floor((sy + oy) / TILE),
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

    const onKeyDown = (e: KeyboardEvent) => keysDown.add(e.key);
    const onKeyUp = (e: KeyboardEvent) => keysDown.delete(e.key);

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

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
      className="relative flex h-[calc(100vh-57px)] w-full flex-1 bg-[#09111d] p-2.5"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab rounded-xl shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] active:cursor-grabbing"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Top Floating Runeterra Regions Toolbar */}
      <div className="pointer-events-none absolute top-5 right-5 left-5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl bg-[#0d131f]/90 p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09),0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => focusWorldAtlas()}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              activeRegionId === 'world'
                ? 'bg-[#2563eb] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]'
                : 'text-[#a1a1aa] hover:bg-white/10 hover:text-white'
            }`}
          >
            World Atlas
          </button>
          {RUNETERRA_REGIONS.map((reg) => {
            const count = regionCounts[reg.id] ?? 0;
            const active = activeRegionId === reg.id;
            return (
              <button
                key={reg.id}
                type="button"
                onClick={() => focusRegion(reg.id)}
                title={`${reg.name} · ${reg.repo}`}
                style={
                  active
                    ? {
                        backgroundColor: `${reg.accent}2e`,
                        boxShadow: `inset 0 0 0 1px ${reg.accent}99`,
                      }
                    : undefined
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'text-white'
                    : 'text-[#a1a1aa] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: reg.accent }}
                />
                <span>{reg.name}</span>
                {count > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white/10 text-[#e4e4e7]'
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0d131f]/90 p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09),0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              camRef.current.targetScale = getEffectiveScale(camRef.current.targetScale * 0.8);
            }}
            aria-label="Zoom out"
            className="cursor-pointer rounded-lg px-2 py-1 font-mono text-xs font-semibold text-[#e4e4e7] hover:bg-white/10"
          >
            −
          </button>
          <span
            ref={zoomTextRef}
            className="min-w-[38px] text-center font-mono text-xs font-semibold text-[#e4e4e7] tabular-nums"
          >
            1.0x
          </span>
          <button
            type="button"
            onClick={() => {
              camRef.current.targetScale = getEffectiveScale(camRef.current.targetScale * 1.25);
            }}
            aria-label="Zoom in"
            className="cursor-pointer rounded-lg px-2 py-1 font-mono text-xs font-semibold text-[#e4e4e7] hover:bg-white/10"
          >
            +
          </button>
          <span className="mx-0.5 h-4 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => focusWorldAtlas()}
            className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-[#a1a1aa] hover:bg-white/10 hover:text-white"
          >
            Fit
          </button>
        </div>
      </div>

      {/* Minimap */}
      <div className="absolute bottom-5 left-5 z-10 flex flex-col gap-1 rounded-xl bg-[#0d131f]/90 p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09),0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md">
        <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#a1a1aa]">
          <span className="inline-flex items-center gap-1.5">
            <span className="rounded bg-white/10 px-1 font-mono text-[9px] text-[#fde68a]">N</span>
            <span>Runeterra Atlas</span>
          </span>
          <span ref={coordsRef} className="font-mono text-[#e4e4e7]">64, 40</span>
        </div>
        <canvas
          ref={miniRef}
          width={MAP_W}
          height={MAP_H}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            camRef.current.follow = false;
            camRef.current.targetX = ((e.clientX - rect.left) / rect.width) * MAP_W * TILE;
            camRef.current.targetY = ((e.clientY - rect.top) / rect.height) * MAP_H * TILE;
          }}
          className="h-[115px] w-[184px] cursor-pointer rounded-lg shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>

      {/* Hover Tooltip */}
      <div
        ref={tooltipRef}
        className="pointer-events-none fixed top-0 left-0 z-40 rounded-md bg-[#191919] px-2.5 py-1 text-xs font-medium text-white shadow-md"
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
              borderColor: tourRect.closeup ? '#213183' : '#0075DE',
              boxShadow: '0 0 0 9999px rgba(25, 25, 25, 0.52)',
            }}
          />
          <div
            className="pointer-events-auto fixed w-80 rounded-xl border border-[#E6E6E6] bg-white p-4 shadow-xl"
            style={{
              left: Math.min(window.innerWidth - 340, Math.max(16, tourRect.left + tourRect.width + 14)),
              top: Math.min(window.innerHeight - 230, Math.max(72, tourRect.top + 8)),
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-[#0075DE]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0075DE]">
                  Step {tourIdx + 1} of {TOUR_STEPS.length}
                </span>
                {tourRect.closeup ? (
                  <span className="rounded-full bg-[#213183] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Region Close-Up
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={finishTour}
                className="cursor-pointer text-xs font-medium text-[#615D59] hover:text-[#191919]"
              >
                Skip
              </button>
            </div>
            <h3 className="text-sm font-bold text-[#191919]">{currentTourStep.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#31302E]">{currentTourStep.body}</p>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1">
                {TOUR_STEPS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === tourIdx ? 'w-4 bg-[#0075DE]' : 'w-1.5 bg-[#DDDDDD]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                {tourIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTourIdx((i) => Math.max(0, i - 1))}
                    className="cursor-pointer rounded-lg border border-[#E6E6E6] bg-white px-3 py-1 text-xs font-medium text-[#191919] hover:bg-[#F6F5F4]"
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
                  className="cursor-pointer rounded-full bg-[#0075DE] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#005BAB]"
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
