import {
  type RealAgentDto,
  type VillageSeason,
  useHqStore,
} from '@virtual-office/hq-state';
import { memo, useEffect, useRef, useState } from 'react';

const TILE = 16;
const MAP_W = 96;
const MAP_H = 64;

const SEASONS: Record<
  VillageSeason,
  {
    grassA: string;
    grassB: string;
    dirt: string;
    dirtDark: string;
    shore: string;
    shallow: string;
    waterA: string;
    waterB: string;
    treeDk: string;
    treeMid: string;
    treeHi: string;
    blossom: string;
    riceA: string;
    riceB: string;
    particle: string;
  }
> = {
  spring: {
    grassA: '#68b848',
    grassB: '#5ca83e',
    dirt: '#d49b62',
    dirtDark: '#ad7642',
    shore: '#d6b078',
    shallow: '#4cb8e8',
    waterA: '#2f86cf',
    waterB: '#78d4ff',
    treeDk: '#357828',
    treeMid: '#4ea83b',
    treeHi: '#7ad660',
    blossom: '#f59ec0',
    riceA: '#4eb83e',
    riceB: '#7de067',
    particle: '#ffc4d8',
  },
  summer: {
    grassA: '#4ea63c',
    grassB: '#429432',
    dirt: '#deb068',
    dirtDark: '#b58540',
    shore: '#e0be79',
    shallow: '#42c2f5',
    waterA: '#2280c9',
    waterB: '#8ae0ff',
    treeDk: '#22661d',
    treeMid: '#2f8527',
    treeHi: '#54b842',
    blossom: '#ffd24a',
    riceA: '#389c2e',
    riceB: '#5cd14d',
    particle: '#ffe875',
  },
  autumn: {
    grassA: '#cc8838',
    grassB: '#b8732a',
    dirt: '#b87d4b',
    dirtDark: '#8a582e',
    shore: '#bd8b55',
    shallow: '#4c96cc',
    waterA: '#2b6ca3',
    waterB: '#7ab4e6',
    treeDk: '#9e311a',
    treeMid: '#d44d2b',
    treeHi: '#f29f24',
    blossom: '#ffd24a',
    riceA: '#d99b26',
    riceB: '#f7cb4d',
    particle: '#e85d2e',
  },
  winter: {
    grassA: '#dceef5',
    grassB: '#c5dfeb',
    dirt: '#9fb5c4',
    dirtDark: '#788fa1',
    shore: '#b5c9d6',
    shallow: '#4a8cc2',
    waterA: '#265c8c',
    waterB: '#72b2e6',
    treeDk: '#2c5445',
    treeMid: '#3d6e5a',
    treeHi: '#eef8fc',
    blossom: '#ffffff',
    riceA: '#b5a689',
    riceB: '#e6edf2',
    particle: '#ffffff',
  },
};

const DISTRICTS = [
  { id: 'square', label: 'Town Well', tx: 48, ty: 31 },
  { id: 'paddies', label: 'Paddy Fields', tx: 21, ty: 46 },
  { id: 'blacksmith', label: 'Blacksmith', tx: 18, ty: 18 },
  { id: 'guildhall', label: 'Guild Hall', tx: 48, ty: 18 },
  { id: 'postoffice', label: 'Post Office', tx: 71, ty: 26 },
  { id: 'windmill', label: 'Windmill', tx: 81, ty: 15 },
  { id: 'lake', label: 'Lake & Library', tx: 70, ty: 44 },
];

type HubViewTarget = 'operations' | 'mail' | 'knowledge' | 'settings';

const BUILDINGS: Array<{
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roofDk: string;
  roof: string;
  roofHi: string;
  wall: string;
  wallSh: string;
  stone: boolean;
  label: string;
  view: HubViewTarget | null;
}> = [
  { id: 'forge', x: 11, y: 10, w: 14, h: 10, roofDk: '#3b3742', roof: '#5b5563', roofHi: '#7d7687', wall: '#9e8c7a', wallSh: '#7a6a5b', stone: true, label: 'BLACKSMITH', view: 'operations' },
  { id: 'cottage1', x: 29, y: 12, w: 9, h: 7, roofDk: '#822e22', roof: '#b84a39', roofHi: '#db6856', wall: '#f0d9b5', wallSh: '#cfb48c', stone: false, label: 'COTTAGE', view: null },
  { id: 'guildhall', x: 41, y: 9, w: 15, h: 10, roofDk: '#752218', roof: '#a8382b', roofHi: '#cf5446', wall: '#ebd5ad', wallSh: '#c7ae83', stone: false, label: 'GUILD HALL', view: 'operations' },
  { id: 'cottage2', x: 29, y: 24, w: 9, h: 7, roofDk: '#325435', roof: '#4e7a51', roofHi: '#6da170', wall: '#f0d9b5', wallSh: '#cfb48c', stone: false, label: 'BAKERY', view: null },
  { id: 'postoffice', x: 64, y: 20, w: 13, h: 9, roofDk: '#1b407a', roof: '#2c64b8', roofHi: '#4c87de', wall: '#f5e3c1', wallSh: '#cfb88e', stone: false, label: 'POST OFFICE', view: 'mail' },
  { id: 'cottage3', x: 80, y: 24, w: 9, h: 7, roofDk: '#7d421a', roof: '#b8682e', roofHi: '#d9884c', wall: '#f0d9b5', wallSh: '#cfb48c', stone: false, label: 'INN', view: null },
  { id: 'windmill', x: 76, y: 8, w: 10, h: 9, roofDk: '#5c2e0f', roof: '#8c4a1d', roofHi: '#b36530', wall: '#e3d6c1', wallSh: '#bfb099', stone: true, label: 'WINDMILL', view: 'settings' },
  { id: 'farmhouse', x: 10, y: 31, w: 11, h: 8, roofDk: '#2d5924', roof: '#48853c', roofHi: '#66ad57', wall: '#f2dcb8', wallSh: '#ccb28a', stone: false, label: 'FARMHOUSE', view: 'knowledge' },
  { id: 'library', x: 56, y: 31, w: 12, h: 8, roofDk: '#234738', roof: '#3c6e58', roofHi: '#569478', wall: '#ead4ae', wallSh: '#c4ab82', stone: false, label: 'KNOWLEDGE HUB', view: 'knowledge' },
];

const TREES: Array<[number, number]> = [
  [4, 4], [7, 6], [5, 16], [4, 24], [8, 27], [36, 5], [39, 7], [58, 6],
  [62, 9], [69, 6], [90, 6], [92, 14], [91, 20], [92, 34], [5, 59], [18, 60],
  [36, 59], [53, 48], [56, 57], [28, 5], [60, 16], [41, 40], [45, 42], [53, 24],
];

const STATUS_WORLD_COLOR: Record<string, string> = {
  working: '#1aae39',
  idle: '#62aef0',
  input: '#f59e0b',
  setup: '#d6b6f6',
  alert: '#ef4444',
};

function isLake(tx: number, ty: number): boolean {
  const dx = (tx - 77) / 16.5;
  const dy = (ty - 49.5) / 10.5;
  if (dx * dx + dy * dy <= 1.0) return true;
  if (tx >= 36 && tx <= 63 && ty >= 44 && ty <= 45) return true;
  return false;
}

function isShoreBank(tx: number, ty: number): boolean {
  if (isLake(tx, ty)) return false;
  return isLake(tx - 1, ty) || isLake(tx + 1, ty) || isLake(tx, ty - 1) || isLake(tx, ty + 1);
}

function isPaddy(tx: number, ty: number): boolean {
  if (tx < 6 || tx > 35 || ty < 40 || ty > 57) return false;
  if (tx === 15 || tx === 25 || ty === 45 || ty === 51) return false;
  return true;
}

function isRoad(tx: number, ty: number): boolean {
  if (tx >= 41 && tx <= 55 && ty >= 26 && ty <= 36) return true;
  if ((ty === 29 || ty === 30) && tx >= 16 && tx <= 84) return true;
  if ((tx === 47 || tx === 48) && ty >= 19 && ty <= 56) return true;
  if ((tx === 18 || tx === 19) && ty >= 20 && ty <= 29) return true;
  if ((tx === 70 || tx === 71) && ty >= 17 && ty <= 29) return true;
  if ((ty === 17 || ty === 18) && tx >= 70 && tx <= 81) return true;
  if (tx === 15 && ty >= 30 && ty <= 57) return true;
  if (tx === 25 && ty >= 40 && ty <= 57) return true;
  if ((ty === 45 || ty === 51) && tx >= 6 && tx <= 35) return true;
  if (tx === 62 && ty >= 30 && ty <= 43) return true;
  return false;
}

function isWalkable(tx: number, ty: number): boolean {
  if (tx < 2 || ty < 2 || tx >= MAP_W - 2 || ty >= MAP_H - 2) return false;
  if ((tx === 47 || tx === 48) && (ty === 44 || ty === 45)) return true;
  if (isLake(tx, ty)) return false;
  if (tx >= 47 && tx <= 49 && ty >= 30 && ty <= 32) return false;
  for (const b of BUILDINGS) {
    if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return false;
  }
  return true;
}

const PADDY_TILES: Array<[number, number]> = [];
const LAKE_TILES: Array<[number, number]> = [];
for (let ty = 0; ty < MAP_H; ty++) {
  for (let tx = 0; tx < MAP_W; tx++) {
    if (isLake(tx, ty)) LAKE_TILES.push([tx, ty]);
    else if (isPaddy(tx, ty)) PADDY_TILES.push([tx, ty]);
  }
}

function buildTerrainCache(season: VillageSeason): HTMLCanvasElement {
  const pal = SEASONS[season];
  const off = document.createElement('canvas');
  off.width = MAP_W * TILE;
  off.height = MAP_H * TILE;
  const c = off.getContext('2d', { alpha: false });
  if (!c) return off;
  c.imageSmoothingEnabled = false;
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const px = tx * TILE;
      const py = ty * TILE;
      if (isLake(tx, ty)) {
        const edge = !isLake(tx, ty - 1) || !isLake(tx - 1, ty) || !isLake(tx + 1, ty) || !isLake(tx, ty + 1);
        fill(px, py, TILE, TILE, edge ? pal.shallow : pal.waterA);
      } else if (isPaddy(tx, ty)) {
        fill(px, py, TILE, TILE, '#2d6fa3');
        fill(px + 1, py + 1, TILE - 2, TILE - 2, '#4698d6');
      } else if (isRoad(tx, ty)) {
        const plaza = tx >= 41 && tx <= 55 && ty >= 26 && ty <= 36;
        fill(px, py, TILE, TILE, plaza ? '#a89d8e' : pal.dirt);
        if (plaza) {
          fill(px + 1, py + 1, 6, 6, '#cfc5b6');
          fill(px + 8, py + 8, 6, 6, '#bfb4a4');
        } else if ((tx + ty) % 3 === 0) {
          fill(px + 3, py + 5, 4, 3, pal.dirtDark);
        }
      } else {
        fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? pal.grassA : pal.grassB);
        if (isShoreBank(tx, ty)) fill(px + 2, py + 2, TILE - 4, TILE - 4, pal.shore);
        else if ((tx * 17 + ty * 31) % 19 === 7) fill(px + 9, py + 9, 3, 3, pal.blossom);
      }
    }
  }

  // Bridge & Pier
  fill(47 * TILE - 2, 44 * TILE, 36, 32, '#4d515c');
  fill(47 * TILE, 44 * TILE + 2, 32, 28, '#b8ad9e');
  fill(65 * TILE, 45 * TILE + 2, 6 * TILE, 18, '#3a1c0a');
  for (let i = 0; i < 12; i++) fill(65 * TILE + i * 8 + 1, 45 * TILE + 3, 6, 16, '#b8682e');

  // Wishing Well
  const wx = 47 * TILE;
  const wy = 30 * TILE;
  fill(wx + 2, wy + 12, 44, 22, '#2e170b');
  fill(wx + 4, wy + 14, 40, 18, '#8e99a6');
  fill(wx + 8, wy + 16, 32, 9, '#2f86cf');
  fill(wx + 6, wy - 7, 4, 23, '#6b3410');
  fill(wx + 38, wy - 7, 4, 23, '#6b3410');
  fill(wx, wy - 16, 48, 13, '#2e170b');
  fill(wx + 2, wy - 14, 44, 9, '#a8382b');

  // Buildings (static structure & labels; windmill blades animate dynamically)
  for (const b of BUILDINGS) {
    const bx = b.x * TILE;
    const by = b.y * TILE;
    const bw = b.w * TILE;
    const bh = b.h * TILE;
    const roofH = Math.floor(bh * 0.46);
    fill(bx + 4, by + 4, bw, bh, 'rgba(58,28,10,0.28)');
    fill(bx, by, bw, bh, '#2e170b');
    fill(bx + 2, by + roofH, bw - 4, bh - roofH - 2, b.wall);
    fill(bx + 1, by + 1, bw - 2, roofH - 1, b.roof);
    fill(bx + 2, by + 2, bw - 4, 5, b.roofHi);
    if (season === 'winter') fill(bx + 2, by + 2, bw - 4, 6, '#eef8fc');
    const dx = bx + Math.floor(bw / 2) - 10;
    const dy = by + bh - 24;
    fill(dx, dy, 20, 22, '#2e170b');
    fill(dx + 2, dy + 2, 16, 20, '#8c4a1d');
    const lw = b.label.length * 5 + 10;
    const lx = bx + Math.floor((bw - lw) / 2);
    const ly = by - 10;
    fill(lx, ly, lw, 11, '#2e170b');
    fill(lx + 1, ly + 1, lw - 2, 9, '#b8682e');
    fill(lx + 2, ly + 2, lw - 4, 7, '#ffebc2');
    c.fillStyle = '#3a1c0a';
    c.font = 'bold 7px monospace';
    c.fillText(b.label, lx + 5, ly + 8);
  }

  return off;
}

function buildMinimapCache(season: VillageSeason): HTMLCanvasElement {
  const pal = SEASONS[season];
  const off = document.createElement('canvas');
  off.width = MAP_W;
  off.height = MAP_H;
  const mc = off.getContext('2d', { alpha: false });
  if (!mc) return off;
  mc.fillStyle = pal.grassA;
  mc.fillRect(0, 0, MAP_W, MAP_H);
  mc.fillStyle = '#4698d6';
  mc.fillRect(6, 40, 30, 18);
  mc.fillStyle = pal.waterA;
  mc.fillRect(62, 40, 30, 20);
  mc.fillStyle = pal.dirt;
  mc.fillRect(16, 29, 69, 2);
  mc.fillRect(47, 19, 2, 38);
  for (const b of BUILDINGS) {
    mc.fillStyle = b.roof;
    mc.fillRect(b.x, b.y, b.w, b.h);
  }
  return off;
}

interface AnimAgent extends RealAgentDto {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: number;
  walking: boolean;
}

const TOUR_STEPS = [
  {
    mode: 'closeup' as const,
    tx: 48,
    ty: 31,
    title: 'Welcome to Virtual Helpers Village',
    body: 'This 96×64 Stardew-style pixel village is your live workspace. Drag or use WASD/Arrows to explore, or jump via the district chips.',
  },
  {
    mode: 'closeup' as const,
    tx: 20,
    ty: 42,
    title: 'Close-Up: Terraced Paddy Fields & Real Agents',
    body: 'Each villager represents a live AGY conversation or workspace service. Click any villager on the map to open their chatbox on the right.',
  },
  {
    mode: 'closeup' as const,
    tx: 62,
    ty: 36,
    title: 'Close-Up: Lakeside KnowledgeHub (:4810)',
    body: 'Click the KnowledgeHub building (or the top Knowledge tab) to view all 24 live Jira, Bitbucket & Outlook clusters from C:\\KnowledgeHub.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-agent-deck',
    title: 'Left Sidebar: Active AGY Sessions',
    body: 'Lists only your currently active AGY CLI sessions. Selecting any session focuses the village camera and opens its chatbox.',
  },
  {
    mode: 'element' as const,
    selector: '#vh-top-nav',
    title: 'Notion Warm Paper Control Room',
    body: 'Switch seamlessly between Village, Mail, Sources, Operations, and KnowledgeHub, styled with Warm Paper and optional Dark Mode.',
  },
];

export const StardewVillageCanvas = memo(function StardewVillageCanvas() {
  const realAgents = useHqStore((s) => s.realAgents);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const agentFocusNonce = useHqStore((s) => s.agentFocusNonce);
  const villageSeason = useHqStore((s) => s.villageSeason);
  const tourActive = useHqStore((s) => s.tourActive);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const setVillageSeason = useHqStore((s) => s.setVillageSeason);
  const updateVillageAgentPos = useHqStore((s) => s.updateVillageAgentPos);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const setTourActive = useHqStore((s) => s.setTourActive);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<2 | 3>(2);
  const [activeDistrict, setActiveDistrict] = useState('square');
  const [tourIdx, setTourIdx] = useState(0);
  const [tourRect, setTourRect] = useState<{ left: number; top: number; width: number; height: number; closeup: boolean } | null>(null);

  const camRef = useRef({
    x: 48 * TILE,
    y: 31 * TILE,
    targetX: 48 * TILE,
    targetY: 31 * TILE,
    follow: false,
  });
  const agentsRef = useRef<AnimAgent[]>([]);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const seasonRef = useRef(villageSeason);
  seasonRef.current = villageSeason;
  const selectedRef = useRef(selectedVillageAgentId);
  selectedRef.current = selectedVillageAgentId;

  // Sync realAgents into animation state
  useEffect(() => {
    const prevMap = new Map(agentsRef.current.map((a) => [a.id, a]));
    agentsRef.current = realAgents.map((ra) => {
      const prev = prevMap.get(ra.id);
      if (prev) {
        return {
          ...ra,
          x: prev.x,
          y: prev.y,
          targetX: ra.posX,
          targetY: ra.posY,
          facing: prev.facing,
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
        walking: false,
      };
    });
  }, [realAgents]);

  // Smoothly pan & lock camera onto the agent whenever selected or re-clicked
  useEffect(() => {
    if (!selectedVillageAgentId || agentFocusNonce === 0 || tourActive) return;
    const anim = agentsRef.current.find((a) => a.id === selectedVillageAgentId);
    const fallback = realAgents.find((a) => a.id === selectedVillageAgentId);
    const ax = anim ? anim.x : (fallback?.posX ?? fallback?.homeX);
    const ay = anim ? anim.y : (fallback?.posY ?? fallback?.homeY);
    if (ax == null || ay == null) return;
    camRef.current.targetX = ax * TILE;
    camRef.current.targetY = ay * TILE - 12;
    camRef.current.follow = true;
    setActiveDistrict('');
  }, [selectedVillageAgentId, agentFocusNonce, tourActive, realAgents]);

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
      setScale(3);
      camRef.current.follow = false;
      camRef.current.targetX = step.tx * TILE;
      camRef.current.targetY = step.ty * TILE;
      camRef.current.x = step.tx * TILE;
      camRef.current.y = step.ty * TILE;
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
      setScale(2);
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
  }, [tourActive, tourIdx]);

  // Sync canvas backing size when scale changes
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    const box = container.getBoundingClientRect();
    const w = Math.max(320, Math.floor((box.width - 24) / scale));
    const h = Math.max(200, Math.floor((box.height - 24) / scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
  }, [scale]);

  // Main render loop + interactions
  useEffect(() => {
    const canvas = canvasRef.current;
    const mini = miniRef.current;
    const container = containerRef.current;
    if (!canvas || !mini || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    const miniCtx = mini.getContext('2d', { alpha: false });
    if (!ctx || !miniCtx) return;

    let cachedSeason: VillageSeason = seasonRef.current;
    let terrainCache = buildTerrainCache(cachedSeason);
    let miniCache = buildMinimapCache(cachedSeason);

    let isDarkTheme = document.documentElement.dataset.theme === 'dark';
    const themeObs = new MutationObserver(() => {
      isDarkTheme = document.documentElement.dataset.theme === 'dark';
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const sprites: Record<string, HTMLImageElement> = {};
    for (const sid of ['claude', 'leo', 'sage', 'aria', 'kai', 'mina']) {
      const img = new Image();
      img.src = `/assets/stardew-villagers/sprites/${sid}-sprite.png`;
      sprites[sid] = img;
    }

    const keysDown = new Set<string>();
    const dustPuffs: Array<{ x: number; y: number; life: number }> = [];
    const chimneySmoke: Array<{ x: number; y: number; life: number }> = [];
    const forgeSparks: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];
    const ducks = [
      { x: 72 * TILE, y: 47 * TILE, vx: 0.14 },
      { x: 79 * TILE, y: 52 * TILE, vx: -0.11 },
    ];
    const weatherParticles = Array.from({ length: 55 }, (_, i) => ({
      x: (i * 53) % (MAP_W * TILE),
      y: (i * 31) % (MAP_H * TILE),
      vx: 0.18 + (i % 3) * 0.08,
      vy: 0.22 + (i % 4) * 0.07,
      size: (i % 2) + 1,
    }));

    const syncCanvasSize = () => {
      const box = container.getBoundingClientRect();
      const sc = scaleRef.current;
      const w = Math.max(320, Math.floor((box.width - 24) / sc));
      const h = Math.max(200, Math.floor((box.height - 24) / sc));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;
    };
    syncCanvasSize();
    const resizeObs = new ResizeObserver(syncCanvasSize);
    resizeObs.observe(container);

    const clampCam = () => {
      const hw = canvas.width / 2;
      const hh = canvas.height / 2;
      camRef.current.x = Math.max(hw * 0.4, Math.min(MAP_W * TILE - hw * 0.4, camRef.current.x));
      camRef.current.y = Math.max(hh * 0.4, Math.min(MAP_H * TILE - hh * 0.4, camRef.current.y));
      camRef.current.targetX = Math.max(hw * 0.4, Math.min(MAP_W * TILE - hw * 0.4, camRef.current.targetX));
      camRef.current.targetY = Math.max(hh * 0.4, Math.min(MAP_H * TILE - hh * 0.4, camRef.current.targetY));
    };

    const r = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const hideTooltip = () => {
      const el = tooltipRef.current;
      if (el && el.style.opacity !== '0') {
        el.style.opacity = '0';
      }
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
    let smokeAcc = 0;

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      const dt60 = dt * 60;
      const tick = Math.floor(now / 16);

      if (seasonRef.current !== cachedSeason) {
        cachedSeason = seasonRef.current;
        terrainCache = buildTerrainCache(cachedSeason);
        miniCache = buildMinimapCache(cachedSeason);
      }
      const pal = SEASONS[cachedSeason];

      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
        const pan = 320 * dt;
        if (keysDown.has('w') || keysDown.has('ArrowUp')) { camRef.current.follow = false; camRef.current.targetY -= pan; }
        if (keysDown.has('s') || keysDown.has('ArrowDown')) { camRef.current.follow = false; camRef.current.targetY += pan; }
        if (keysDown.has('a') || keysDown.has('ArrowLeft')) { camRef.current.follow = false; camRef.current.targetX -= pan; }
        if (keysDown.has('d') || keysDown.has('ArrowRight')) { camRef.current.follow = false; camRef.current.targetX += pan; }
      }

      if (camRef.current.follow && selectedRef.current) {
        const sel = agentsRef.current.find((a) => a.id === selectedRef.current);
        if (sel) {
          camRef.current.targetX = sel.x * TILE;
          camRef.current.targetY = sel.y * TILE - 12;
        }
      }
      clampCam();
      const ease = 1 - Math.exp(-12 * dt);
      const dxCam = camRef.current.targetX - camRef.current.x;
      const dyCam = camRef.current.targetY - camRef.current.y;
      camRef.current.x = Math.abs(dxCam) < 0.25 ? camRef.current.targetX : camRef.current.x + dxCam * ease;
      camRef.current.y = Math.abs(dyCam) < 0.25 ? camRef.current.targetY : camRef.current.y + dyCam * ease;

      const ox = Math.floor(camRef.current.x - canvas.width / 2);
      const oy = Math.floor(camRef.current.y - canvas.height / 2);

      // Single-blit static terrain, roads, plaza, bridge, pier, well, and buildings
      const worldW = MAP_W * TILE;
      const worldH = MAP_H * TILE;
      if (ox < 0 || oy < 0 || ox + canvas.width > worldW || oy + canvas.height > worldH) {
        r(0, 0, canvas.width, canvas.height, pal.grassB);
      }
      const sx = Math.max(0, ox);
      const sy = Math.max(0, oy);
      const ex = Math.min(worldW, ox + canvas.width);
      const ey = Math.min(worldH, oy + canvas.height);
      const sw = ex - sx;
      const sh = ey - sy;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(terrainCache, sx, sy, sw, sh, sx - ox, sy - oy, sw, sh);
      }

      const minTx = Math.max(0, Math.floor(ox / TILE) - 1);
      const maxTx = Math.min(MAP_W - 1, Math.ceil((ox + canvas.width) / TILE) + 1);
      const minTy = Math.max(0, Math.floor(oy / TILE) - 1);
      const maxTy = Math.min(MAP_H - 1, Math.ceil((oy + canvas.height) / TILE) + 1);

      // Animated lake shimmer (viewport-culled)
      if (maxTx >= 36 && maxTy >= 40) {
        const shimmerStep = Math.floor(tick / 26);
        ctx.fillStyle = pal.waterB;
        for (let i = 0; i < LAKE_TILES.length; i++) {
          const [tx, ty] = LAKE_TILES[i]!;
          if (tx < minTx || tx > maxTx || ty < minTy || ty > maxTy) continue;
          if ((tx + ty + shimmerStep) % 5 === 0) {
            ctx.fillRect(tx * TILE - ox + 4, ty * TILE - oy + 7, 6, 2);
          }
        }
      }

      // Animated paddy rice sway (viewport-culled)
      if (minTx <= 35 && maxTx >= 6 && minTy <= 57 && maxTy >= 40) {
        const swayBase = tick * 0.06;
        for (let i = 0; i < PADDY_TILES.length; i++) {
          const [tx, ty] = PADDY_TILES[i]!;
          if (tx < minTx || tx > maxTx || ty < minTy || ty > maxTy) continue;
          const px = tx * TILE - ox;
          const py = ty * TILE - oy;
          const sway = Math.round(Math.sin(swayBase + tx * 0.6));
          ctx.fillStyle = pal.riceA;
          ctx.fillRect(px + 3 + sway, py + 4, 2, 7);
          ctx.fillRect(px + 8 + sway, py + 4, 2, 7);
          ctx.fillRect(px + 12 + sway, py + 4, 2, 7);
          ctx.fillStyle = pal.riceB;
          ctx.fillRect(px + 3 + sway, py + 3, 2, 3);
          ctx.fillRect(px + 8 + sway, py + 3, 2, 3);
          ctx.fillRect(px + 12 + sway, py + 3, 2, 3);
        }
      }

      // Ducks
      for (const d of ducks) {
        d.x += d.vx * dt60;
        if (d.x > 84 * TILE || d.x < 68 * TILE) d.vx *= -1;
        const dxScreen = d.x - ox;
        const dyScreen = d.y - oy;
        if (dxScreen < -16 || dyScreen < -16 || dxScreen > canvas.width + 16 || dyScreen > canvas.height + 16) continue;
        r(dxScreen, dyScreen, 7, 5, '#fff8e7');
        r(dxScreen + (d.vx > 0 ? 5 : 0), dyScreen - 2, 3, 3, '#48c738');
      }

      // Windmill rotating blades (viewport-culled)
      const wmBx = 76 * TILE - ox;
      const wmBy = 8 * TILE - oy;
      if (wmBx + 10 * TILE >= -48 && wmBy + 9 * TILE >= -48 && wmBx <= canvas.width + 48 && wmBy <= canvas.height + 48) {
        const cx = wmBx + Math.floor((10 * TILE) / 2);
        const cy = wmBy + 18;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tick * 0.025);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillStyle = '#2e170b';
          ctx.fillRect(-2, 0, 4, 36);
          ctx.fillStyle = '#ffebc2';
          ctx.fillRect(-6, 8, 12, 26);
        }
        ctx.restore();
      }

      // Trees (viewport-culled)
      for (let i = 0; i < TREES.length; i++) {
        const [tx, ty] = TREES[i]!;
        const px = tx * TILE - ox;
        const py = ty * TILE - oy;
        if (px + 22 < 0 || py + 22 < 0 || px - 6 > canvas.width || py - 10 > canvas.height) continue;
        const sway = Math.round(Math.sin(tick * 0.04 + i) * 0.7);
        r(px + 5, py + 9, 6, 10, '#3a1c0a');
        r(px + 6, py + 9, 4, 9, '#6b3410');
        r(px + sway - 2, py - 5, 20, 16, '#2e170b');
        r(px + sway - 1, py - 4, 18, 14, pal.treeDk);
        r(px + sway, py - 4, 16, 11, pal.treeMid);
        r(px + sway + 1, py - 5, 9, 6, pal.treeHi);
      }

      smokeAcc += dt60;
      if (smokeAcc >= 16) {
        smokeAcc -= 16;
        chimneySmoke.push({ x: (11 + 12) * TILE + 6, y: 10 * TILE - 14, life: 52 });
      }
      ctx.fillStyle = 'rgba(240,232,224,0.65)';
      for (let i = chimneySmoke.length - 1; i >= 0; i--) {
        const s = chimneySmoke[i]!;
        s.y -= 0.28 * dt60;
        s.x += 0.14 * dt60;
        s.life -= dt60;
        if (s.life <= 0) chimneySmoke.splice(i, 1);
        else ctx.fillRect(Math.round(s.x - ox), Math.round(s.y - oy), 5, 5);
      }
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
      for (const a of sorted) {
        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.08) {
          a.walking = true;
          const step = Math.min(dist, 0.095 * dt60);
          a.x += (dx / dist) * step;
          a.y += (dy / dist) * step;
          a.facing = dx < 0 ? -1 : 1;
          if (tick % 10 === 0) dustPuffs.push({ x: a.x * TILE, y: a.y * TILE + 2, life: 14 });
        } else {
          a.x = a.targetX;
          a.y = a.targetY;
          a.walking = false;
        }
        const px = a.x * TILE - ox;
        const py = a.y * TILE - oy;
        if (px < -40 || py < -48 || px > canvas.width + 40 || py > canvas.height + 40) continue;
        const isSelectedAgent = selectedRef.current === a.id;
        if (isSelectedAgent) {
          ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
          ctx.fillRect(Math.round(px - 9), Math.round(py - 4), 18, 9);
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(px - 9), Math.round(py - 4), 18, 9);
        }
        r(px - 7, py + 1, 14, 3, 'rgba(58,28,10,0.32)');
        const img = sprites[a.spriteId];
        let frm = 0;
        if (a.walking) frm = [2, 3, 4, 3][Math.floor(tick / 7) % 4] ?? 0;
        else if (a.status === 'working') frm = Math.floor(tick / 24) % 4 === 3 ? 5 : 0;
        else frm = tick % 120 < 8 ? 1 : 0;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.translate(Math.round(px), Math.round(py));
          ctx.scale(a.facing, 1);
          ctx.drawImage(img, frm * 24, 0, 24, 32, -12, -30, 24, 32);
          ctx.restore();
        }
        // Status bubble
        const bx = Math.round(px - 6);
        const by = Math.round(py - 39);
        r(bx, by, 13, 10, '#3a1c0a');
        r(bx + 1, by + 1, 11, 8, '#ffebc2');
        r(bx + 4, by + 3, 5, 4, STATUS_WORLD_COLOR[a.status] ?? '#62aef0');

        if (isSelectedAgent) {
          const label = a.name.length > 18 ? `${a.name.slice(0, 17)}…` : a.name;
          ctx.font = 'bold 6px monospace';
          const tw = Math.ceil(ctx.measureText(label).width);
          const tagW = tw + 6;
          const tagX = Math.round(px - tagW / 2);
          const tagY = Math.round(py + 7);
          ctx.fillStyle = 'rgba(20, 20, 21, 0.84)';
          ctx.fillRect(tagX, tagY, tagW, 9);
          ctx.fillStyle = '#fafafa';
          ctx.fillText(label, tagX + 3, tagY + 6.5);
        }
      }

      ctx.fillStyle = '#fff8e7';
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i]!;
        p.life -= dt60;
        if (p.life <= 0) dustPuffs.splice(i, 1);
        else ctx.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), 2, 2);
      }

      ctx.fillStyle = pal.particle;
      for (const wp of weatherParticles) {
        wp.x = (wp.x + wp.vx * dt60) % worldW;
        wp.y = (wp.y + wp.vy * dt60) % worldH;
        const wpx = wp.x - ox;
        const wpy = wp.y - oy;
        if (wpx >= 0 && wpy >= 0 && wpx <= canvas.width && wpy <= canvas.height) {
          ctx.fillRect(Math.round(wpx), Math.round(wpy), wp.size, wp.size);
        }
      }

      if (isDarkTheme) {
        ctx.fillStyle = 'rgba(10, 18, 42, 0.22)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Minimap (1 blit + agent dots + viewport rect)
      miniCtx.drawImage(miniCache, 0, 0);
      for (const a of agentsRef.current) {
        miniCtx.fillStyle = STATUS_WORLD_COLOR[a.status] ?? '#62aef0';
        miniCtx.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 3, 3);
      }
      miniCtx.strokeStyle = '#ffffff';
      miniCtx.lineWidth = 1;
      miniCtx.strokeRect(
        Math.round(ox / TILE),
        Math.round(oy / TILE),
        Math.round(canvas.width / TILE),
        Math.round(canvas.height / TILE),
      );

      if (now - lastCoordUpdate > 180) {
        lastCoordUpdate = now;
        const nextCoord = `${Math.round(camRef.current.x / TILE)}, ${Math.round(camRef.current.y / TILE)}`;
        if (nextCoord !== lastCoordText && coordsRef.current) {
          lastCoordText = nextCoord;
          coordsRef.current.textContent = nextCoord;
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    let dragStart: { x: number; y: number } | null = null;
    let camStart = { x: 0, y: 0 };
    let didDrag = false;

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
          camRef.current.targetX = camStart.x - dx / scaleRef.current;
          camRef.current.targetY = camStart.y - dy / scaleRef.current;
          hideTooltip();
          return;
        }
      }
      const rect = canvas.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
        hideTooltip();
        return;
      }
      const ox = Math.floor(camRef.current.x - canvas.width / 2);
      const oy = Math.floor(camRef.current.y - canvas.height / 2);
      const tx = Math.floor(((e.clientX - rect.left) / scaleRef.current + ox) / TILE);
      const ty = Math.floor(((e.clientY - rect.top) / scaleRef.current + oy) / TILE);
      const hitAgent = agentsRef.current.find((a) => Math.hypot(a.x - tx, a.y - ty) <= 1.8);
      if (hitAgent) {
        showTooltip(`${hitAgent.name} · ${hitAgent.aiRole}`, e.clientX + 12, e.clientY - 28);
        return;
      }
      const hitBld = BUILDINGS.find((b) => b.view && tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
      if (hitBld) {
        showTooltip(`${hitBld.label}: Click to open`, e.clientX + 12, e.clientY - 28);
        return;
      }
      hideTooltip();
    };
    const onUp = (e: PointerEvent) => {
      if (!dragStart) return;
      const wasDrag = didDrag;
      dragStart = null;
      if (wasDrag) return;
      const rect = canvas.getBoundingClientRect();
      const ox = Math.floor(camRef.current.x - canvas.width / 2);
      const oy = Math.floor(camRef.current.y - canvas.height / 2);
      const tx = Math.floor(((e.clientX - rect.left) / scaleRef.current + ox) / TILE);
      const ty = Math.floor(((e.clientY - rect.top) / scaleRef.current + oy) / TILE);

      const hitAgent = agentsRef.current.find((a) => Math.hypot(a.x - tx, a.y - ty) <= 1.8);
      if (hitAgent) {
        camRef.current.targetX = hitAgent.x * TILE;
        camRef.current.targetY = hitAgent.y * TILE - 12;
        camRef.current.follow = true;
        setActiveDistrict('');
        void openAgentChat(hitAgent.id);
        return;
      }
      const hitBld = BUILDINGS.find((b) => b.view && tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
      if (hitBld?.view) {
        setActiveView(hitBld.view);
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

    const onKeyDown = (e: KeyboardEvent) => keysDown.add(e.key);
    const onKeyUp = (e: KeyboardEvent) => keysDown.delete(e.key);

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      themeObs.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [openAgentChat, setActiveView, updateVillageAgentPos]);

  const finishTour = () => {
    localStorage.setItem('vh-onboarding-done', 'true');
    setScale(2);
    setTourActive(false);
  };

  const currentTourStep = TOUR_STEPS[tourIdx];

  return (
    <div
      ref={containerRef}
      className="relative flex h-[calc(100vh-57px)] w-full flex-1 bg-[#F6F5F4] p-3"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab rounded-2xl border border-[#E6E6E6] active:cursor-grabbing"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Top Floating Notion Toolbar */}
      <div className="pointer-events-none absolute top-6 right-6 left-6 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-[#E6E6E6] bg-white/95 p-1 shadow-sm">
          {DISTRICTS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setActiveDistrict(d.id);
                camRef.current.follow = false;
                camRef.current.targetX = d.tx * TILE;
                camRef.current.targetY = d.ty * TILE;
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                activeDistrict === d.id
                  ? 'bg-[#0075DE] text-white'
                  : 'text-[#31302E] hover:bg-[#F6F5F4]'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[#E6E6E6] bg-white/95 p-1 shadow-sm">
          {(['spring', 'summer', 'autumn', 'winter'] as VillageSeason[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void setVillageSeason(s)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                villageSeason === s
                  ? 'bg-[#0075DE] text-white'
                  : 'text-[#31302E] hover:bg-[#F6F5F4]'
              }`}
            >
              {s}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-[#E6E6E6]" />
          <button
            type="button"
            onClick={() => setScale((prev) => (prev === 2 ? 3 : 2))}
            className="cursor-pointer rounded-lg px-2.5 py-1 font-mono text-xs font-semibold text-[#31302E] hover:bg-[#F6F5F4]"
          >
            {scale}x
          </button>
        </div>
      </div>

      {/* Minimap */}
      <div className="absolute bottom-6 left-6 z-10 flex flex-col gap-1 rounded-xl border border-[#E6E6E6] bg-white/95 p-1.5 shadow-sm">
        <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#615D59]">
          <span>Valley Map</span>
          <span ref={coordsRef} className="font-mono">48, 31</span>
        </div>
        <canvas
          ref={miniRef}
          width={96}
          height={64}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            camRef.current.follow = false;
            camRef.current.targetX = ((e.clientX - rect.left) / rect.width) * MAP_W * TILE;
            camRef.current.targetY = ((e.clientY - rect.top) / rect.height) * MAP_H * TILE;
          }}
          className="h-[112px] w-[168px] cursor-pointer rounded-lg border border-[#E6E6E6]"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>

      {/* Hover Tooltip (updated via DOM ref to avoid React re-renders on mousemove) */}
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
                    3x Close-Up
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
