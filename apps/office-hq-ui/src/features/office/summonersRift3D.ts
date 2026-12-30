import * as THREE from 'three';
import {
  RUNETERRA_REGIONS,
  type RuneterraRegionDef,
  type RuneterraRegionId,
} from '../../store/hqStore.js';

export const RIFT_SIZE = 100;
const HALF_RIFT = RIFT_SIZE / 2;
const WATER_LEVEL = -0.22;

export interface RiftZonePlaqueAnchor {
  x: number;
  y: number;
  h: number;
  label: string;
}

export const RIFT_ZONE_LABELS: Record<RuneterraRegionId, string> = {
  demacia: 'Blue Nexus',
  icathia: 'Blue Jungle',
  ionia: 'Mid Lane',
  shurima: 'Red Jungle',
  noxus: 'Red Nexus',
  shadowisles: 'Baron Pit',
};

export const RIFT_ZONE_ORDER: ReadonlyArray<RuneterraRegionId> = [
  'demacia',
  'icathia',
  'ionia',
  'shurima',
  'noxus',
  'shadowisles',
];

export const RIFT_ZONE_PLAQUES: Record<RuneterraRegionId, RiftZonePlaqueAnchor> = {
  demacia: { x: 17, y: 83, h: 11.4, label: 'BLUE NEXUS' },
  icathia: { x: 32, y: 56, h: 7.4, label: 'BLUE SENTINEL' },
  noxus: { x: 83, y: 17, h: 11.4, label: 'RED NEXUS' },
  shurima: { x: 68, y: 44, h: 7.4, label: 'RED BRAMBLEBACK' },
  ionia: { x: 50, y: 50, h: 6.4, label: 'MID LANE' },
  shadowisles: { x: 27, y: 25, h: 9.2, label: 'BARON PIT' },
};

export const BLUE_NEXUS = { x: 17, y: 83 } as const;
export const RED_NEXUS = { x: 83, y: 17 } as const;
export const BLUE_FOUNTAIN = { x: 9, y: 91 } as const;
export const RED_FOUNTAIN = { x: 91, y: 9 } as const;
export const BARON_PIT = { x: 27, y: 25 } as const;
export const DRAGON_PIT = { x: 73, y: 75 } as const;
export const BLUE_SENTINEL = { x: 32, y: 56 } as const;
export const RED_BRAMBLEBACK = { x: 68, y: 44 } as const;

interface SolidWallObstacle {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

const JUNGLE_WALLS: ReadonlyArray<SolidWallObstacle> = [
  { x: 22, y: 58, rx: 4.5, ry: 2.2 },
  { x: 34, y: 69, rx: 2.6, ry: 5.0 },
  { x: 42, y: 64, rx: 3.4, ry: 2.4 },
  { x: 22, y: 42, rx: 2.8, ry: 5.2 },
  { x: 44, y: 79, rx: 4.8, ry: 2.4 },
  { x: 78, y: 42, rx: 4.5, ry: 2.2 },
  { x: 66, y: 31, rx: 2.6, ry: 5.0 },
  { x: 58, y: 36, rx: 3.4, ry: 2.4 },
  { x: 78, y: 58, rx: 2.8, ry: 5.2 },
  { x: 56, y: 21, rx: 4.8, ry: 2.4 },
];

const TURRET_LOCATIONS: ReadonlyArray<{ x: number; y: number; team: 'blue' | 'red' }> = [
  { x: 14.5, y: 79.5, team: 'blue' },
  { x: 20.5, y: 85.5, team: 'blue' },
  { x: 10.5, y: 58, team: 'blue' },
  { x: 10.5, y: 33, team: 'blue' },
  { x: 30, y: 69, team: 'blue' },
  { x: 41, y: 59, team: 'blue' },
  { x: 43, y: 89.5, team: 'blue' },
  { x: 85.5, y: 20.5, team: 'red' },
  { x: 79.5, y: 14.5, team: 'red' },
  { x: 57, y: 10.5, team: 'red' },
  { x: 70, y: 31, team: 'red' },
  { x: 59, y: 41, team: 'red' },
  { x: 89.5, y: 42, team: 'red' },
  { x: 89.5, y: 67, team: 'red' },
];

const INHIBITOR_LOCATIONS: ReadonlyArray<{ x: number; y: number; team: 'blue' | 'red' }> = [
  { x: 10.5, y: 71.5, team: 'blue' },
  { x: 24.5, y: 75.5, team: 'blue' },
  { x: 28.5, y: 89.5, team: 'blue' },
  { x: 71.5, y: 10.5, team: 'red' },
  { x: 75.5, y: 24.5, team: 'red' },
  { x: 89.5, y: 28.5, team: 'red' },
];

const BRUSH_CLUSTERS: ReadonlyArray<{ x: number; y: number; w: number; d: number; rot?: number }> =
  [
    { x: 44, y: 45, w: 4.8, d: 2.0, rot: -0.78 },
    { x: 56, y: 55, w: 4.8, d: 2.0, rot: -0.78 },
    { x: 35, y: 33, w: 2.8, d: 2.2, rot: 0.4 },
    { x: 65, y: 67, w: 2.8, d: 2.2, rot: 0.4 },
    { x: 8, y: 21, w: 2.2, d: 5.0, rot: 0.1 },
    { x: 21, y: 8, w: 5.0, d: 2.2, rot: -0.1 },
    { x: 92, y: 79, w: 2.2, d: 5.0, rot: 0.1 },
    { x: 79, y: 92, w: 5.0, d: 2.2, rot: -0.1 },
    { x: 24, y: 36, w: 3.6, d: 2.1, rot: 0.6 },
    { x: 76, y: 64, w: 3.6, d: 2.1, rot: 0.6 },
    { x: 38, y: 74, w: 3.6, d: 2.0, rot: -0.4 },
    { x: 62, y: 26, w: 3.6, d: 2.0, rot: -0.4 },
  ];

const LANTERN_SPOTS: ReadonlyArray<{ x: number; y: number; color: number }> = [
  { x: 22, y: 68, color: 0x38bdf8 },
  { x: 36, y: 60, color: 0x38bdf8 },
  { x: 26, y: 47, color: 0x38bdf8 },
  { x: 35, y: 30, color: 0xc084fc },
  { x: 78, y: 32, color: 0xfb923c },
  { x: 64, y: 40, color: 0xfb923c },
  { x: 74, y: 53, color: 0xfb923c },
  { x: 65, y: 70, color: 0xfbbf24 },
];

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number): number {
  let n = (Math.imul(Math.floor(x), 374761393) + Math.imul(Math.floor(y), 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function getRiftHeight(x: number, y: number): number {
  let h = 0.08;

  const dBlue = Math.hypot(x - 13, y - 87);
  if (dBlue < 25) h += (1 - smoothstep(14, 25, dBlue)) * 1.15;

  const dRed = Math.hypot(x - 87, y - 13);
  if (dRed < 25) h += (1 - smoothstep(14, 25, dRed)) * 1.15;

  h += Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.16 + Math.sin((x + y) * 0.09) * 0.09;

  const riverDist = Math.abs(x - y) * Math.SQRT1_2;
  const distFromCenter = Math.hypot(x - 50, y - 50);
  if (riverDist < 6.8 && distFromCenter < 56) {
    const carve = 1 - smoothstep(2.5, 6.8, riverDist);
    const bridgeFactor =
      distFromCenter < 5.6 ? smoothstep(2.4, 5.6, distFromCenter) * 0.65 + 0.35 : 1;
    h -= carve * 0.96 * bridgeFactor;
  }

  const dBaron = Math.hypot(x - BARON_PIT.x, y - BARON_PIT.y);
  if (dBaron < 9.5) h = Math.min(h, -0.48 + smoothstep(4.2, 6.2, dBaron) * 0.58);

  const dDragon = Math.hypot(x - DRAGON_PIT.x, y - DRAGON_PIT.y);
  if (dDragon < 9.5) h = Math.min(h, -0.48 + smoothstep(4.2, 6.2, dDragon) * 0.58);

  const edge = Math.min(x, y, RIFT_SIZE - x, RIFT_SIZE - y);
  if (edge < 5.5) h += (1 - smoothstep(0.5, 5.5, edge)) * 2.4;

  return h;
}

export function toWorld3(x: number, y: number): THREE.Vector3 {
  return new THREE.Vector3(x - HALF_RIFT, getRiftHeight(x, y), y - HALF_RIFT);
}

export function fromWorld3(wx: number, wz: number): { x: number; y: number } {
  return { x: wx + HALF_RIFT, y: wz + HALF_RIFT };
}

export function regionAtRift(x: number, y: number): RuneterraRegionDef | null {
  if (x < 0 || y < 0 || x > RIFT_SIZE || y > RIFT_SIZE) return null;
  let best: RuneterraRegionDef | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const reg of RUNETERRA_REGIONS) {
    const d = Math.hypot((x - reg.cx) / reg.rx, (y - reg.cy) / reg.ry);
    if (d < bestScore) {
      bestScore = d;
      best = reg;
    }
  }
  return best;
}

export function isWalkableRift(x: number, y: number): boolean {
  if (x < 5.5 || y < 5.5 || x > RIFT_SIZE - 5.5 || y > RIFT_SIZE - 5.5) return false;
  if (Math.hypot(x - BLUE_FOUNTAIN.x, y - BLUE_FOUNTAIN.y) < 3.6) return false;
  if (Math.hypot(x - RED_FOUNTAIN.x, y - RED_FOUNTAIN.y) < 3.6) return false;
  for (const w of JUNGLE_WALLS) {
    const dx = (x - w.x) / (w.rx + 0.6);
    const dy = (y - w.y) / (w.ry + 0.6);
    if (dx * dx + dy * dy < 0.85) return false;
  }
  return true;
}

export function hitRiftLandmark(x: number, y: number): RuneterraRegionDef | null {
  if (Math.hypot(x - BLUE_SENTINEL.x, y - BLUE_SENTINEL.y) <= 5.5) {
    return RUNETERRA_REGIONS.find((r) => r.id === 'icathia') ?? null;
  }
  return null;
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(6, 12, 24, 0.72)');
  g.addColorStop(0.55, 'rgba(6, 12, 24, 0.34)');
  g.addColorStop(1, 'rgba(6, 12, 24, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintRiftAlbedoCanvas(
  canvas: HTMLCanvasElement,
  grassImg: HTMLImageElement | null,
  stoneImg: HTMLImageElement | null,
): void {
  const size = canvas.width;
  const s = size / RIFT_SIZE;
  const ctx = canvas.getContext('2d')!;

  // 1. Hand-painted meadow grass base (real pattern when loaded)
  const bgGrad = ctx.createLinearGradient(0, size, size, 0);
  bgGrad.addColorStop(0, '#2a5842');
  bgGrad.addColorStop(0.32, '#3a6c44');
  bgGrad.addColorStop(0.5, '#47723e');
  bgGrad.addColorStop(0.7, '#586638');
  bgGrad.addColorStop(1, '#4c4638');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  if (grassImg) {
    ctx.save();
    const pattern = ctx.createPattern(grassImg, 'repeat');
    if (pattern) {
      pattern.setTransform(new DOMMatrix().scale(0.38, 0.38));
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.restore();

    // Blue-side cool emerald vs Red-side warm olive tint
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const sideTint = ctx.createLinearGradient(0, size, size, 0);
    sideTint.addColorStop(0, '#9ad9c8');
    sideTint.addColorStop(0.45, '#d7ebc9');
    sideTint.addColorStop(0.55, '#ece2c2');
    sideTint.addColorStop(1, '#cbb59c');
    ctx.fillStyle = sideTint;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  // Organic painterly mossy ground variation
  for (let i = 0; i < 900; i++) {
    const rx = hash2(i * 3, 17) * size;
    const ry = hash2(i * 7, 31) * size;
    const rad = (20 + hash2(i * 11, 53) * 56) * (size / 1024);
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    if (rx > ry) {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(136, 138, 66, 0.22)' : 'rgba(72, 82, 42, 0.18)');
    } else {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(66, 146, 94, 0.22)' : 'rgba(32, 78, 62, 0.18)');
    }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawBiomeTint = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x * s, y * s, 4, x * s, y * s, r * s);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBiomeTint(50, 50, 18, 'rgba(112, 198, 136, 0.22)');
  drawBiomeTint(BARON_PIT.x, BARON_PIT.y, 15, 'rgba(126, 34, 206, 0.34)');
  drawBiomeTint(DRAGON_PIT.x, DRAGON_PIT.y, 15, 'rgba(217, 119, 6, 0.32)');
  drawBiomeTint(BLUE_SENTINEL.x, BLUE_SENTINEL.y, 11, 'rgba(56, 189, 248, 0.28)');
  drawBiomeTint(RED_BRAMBLEBACK.x, RED_BRAMBLEBACK.y, 11, 'rgba(234, 88, 12, 0.28)');

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokePath = (
    pts: ReadonlyArray<readonly [number, number]>,
    width: number,
    style: string | CanvasPattern,
  ) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px * s, py * s);
      else ctx.lineTo(px * s, py * s);
    });
    ctx.stroke();
  };

  // Packed dirt jungle trails
  strokePath(
    [
      [18, 72],
      [25, 63],
      [32, 56],
      [39, 50],
      [29, 38],
      [27, 25],
    ],
    4.9,
    'rgba(132, 112, 78, 0.62)',
  );
  strokePath(
    [
      [82, 28],
      [75, 37],
      [68, 44],
      [61, 50],
      [71, 62],
      [73, 75],
    ],
    4.9,
    'rgba(138, 102, 72, 0.62)',
  );

  // Pebbled shallow riverbed & sandy shoreline
  ctx.save();
  ctx.strokeStyle = 'rgba(156, 142, 104, 0.72)';
  ctx.lineWidth = 15.2 * s;
  ctx.beginPath();
  ctx.moveTo(9 * s, 9 * s);
  ctx.lineTo(91 * s, 91 * s);
  ctx.stroke();

  ctx.strokeStyle = '#1b475a';
  ctx.lineWidth = 11.4 * s;
  ctx.beginPath();
  ctx.moveTo(9 * s, 9 * s);
  ctx.lineTo(91 * s, 91 * s);
  ctx.stroke();

  ctx.strokeStyle = '#125368';
  ctx.lineWidth = 7.8 * s;
  ctx.beginPath();
  ctx.moveTo(9 * s, 9 * s);
  ctx.lineTo(91 * s, 91 * s);
  ctx.stroke();

  // Submerged riverbed stones
  for (let i = 0; i < 160; i++) {
    const t = hash2(i * 17, 5);
    const off = (hash2(i * 23, 9) - 0.5) * 9.5;
    const rx = (10 + t * 80 + off) * s;
    const ry = (10 + t * 80 - off) * s;
    const rad = (0.35 + hash2(i, 41) * 0.75) * s;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 148, 158, 0.25)' : 'rgba(18, 42, 54, 0.35)';
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Hand-painted stone pattern for lanes
  let stonePattern: CanvasPattern | null = null;
  if (stoneImg) {
    stonePattern = ctx.createPattern(stoneImg, 'repeat');
    if (stonePattern) stonePattern.setTransform(new DOMMatrix().scale(0.28, 0.28));
  }

  const drawLane = (pts: ReadonlyArray<readonly [number, number]>, width: number) => {
    strokePath(pts, width + 3.0, 'rgba(92, 78, 56, 0.6)');
    strokePath(pts, width + 1.6, '#5b5446');
    strokePath(pts, width + 0.4, stonePattern ?? '#9d937c');
    if (!stonePattern) {
      strokePath(pts, width - 0.8, '#c8be9f');
      strokePath(pts, width - 3.0, 'rgba(232, 224, 202, 0.45)');
    } else {
      ctx.save();
      ctx.globalAlpha = 0.26;
      strokePath(pts, width - 1.2, '#e8dcc0');
      ctx.restore();
    }
  };

  drawLane(
    [
      [10, 74],
      [10, 18],
      [14, 11],
      [22, 10],
      [74, 10],
    ],
    6.4,
  );
  drawLane(
    [
      [26, 90],
      [82, 90],
      [89, 86],
      [90, 78],
      [90, 26],
    ],
    6.4,
  );
  drawLane(
    [
      [21, 79],
      [50, 50],
      [79, 21],
    ],
    6.8,
  );

  // Carved stone paving seams on Mid Lane
  ctx.strokeStyle = 'rgba(54, 48, 38, 0.32)';
  ctx.lineWidth = 2 * (size / 1024);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const cx = (21 + 58 * t) * s;
    const cy = (79 - 58 * t) * s;
    ctx.beginPath();
    ctx.moveTo(cx - 24 * (size / 1024), cy - 24 * (size / 1024));
    ctx.lineTo(cx + 24 * (size / 1024), cy + 24 * (size / 1024));
    ctx.stroke();
  }

  // Turret stone pads under all 14 turrets
  for (const tur of TURRET_LOCATIONS) {
    const px = tur.x * s;
    const py = tur.y * s;
    const g = ctx.createRadialGradient(px, py, 2, px, py, 3.2 * s);
    g.addColorStop(0, tur.team === 'blue' ? 'rgba(203, 213, 225, 0.85)' : 'rgba(87, 74, 72, 0.85)');
    g.addColorStop(0.75, 'rgba(72, 74, 68, 0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = tur.team === 'blue' ? 'rgba(56, 189, 248, 0.65)' : 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 3 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 2.2 * s, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ornate Blue & Red Base Plazas
  const drawBasePlaza = (
    cx: number,
    cy: number,
    main: string,
    outer: string,
    accent: string,
    gold: string,
    glow: string,
  ) => {
    const px = cx * s;
    const py = cy * s;
    const rOuter = 23 * s;
    const g = ctx.createRadialGradient(px, py, 16, px, py, rOuter);
    g.addColorStop(0, main);
    g.addColorStop(0.68, outer);
    g.addColorStop(0.92, 'rgba(42, 48, 56, 0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rOuter, 0, Math.PI * 2);
    ctx.fill();

    // Radial mosaic lines
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 170, 110, 0.25)';
    ctx.lineWidth = 2.5 * (size / 1024);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 5 * s, py + Math.sin(a) * 5 * s);
      ctx.lineTo(px + Math.cos(a) * 16.5 * s, py + Math.sin(a) * 16.5 * s);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 11 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 10.6 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.5 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 12.2 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = glow;
    ctx.lineWidth = 3.5 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 10.6 * s, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawBasePlaza(BLUE_NEXUS.x, BLUE_NEXUS.y, '#9aaec8', '#66778d', '#1b3b75', '#c8aa6e', '#56eaff');
  drawBasePlaza(RED_NEXUS.x, RED_NEXUS.y, '#8b6e6a', '#4f4040', '#6a1c1c', '#a67c52', '#ff6b4a');

  // Mid Lane Hextech Compass Medallion
  const mx = 50 * s;
  const my = 50 * s;
  ctx.fillStyle = 'rgba(42, 54, 68, 0.45)';
  ctx.beginPath();
  ctx.arc(mx, my, 4.9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 170, 110, 0.85)';
  ctx.lineWidth = 6 * (size / 1024);
  ctx.beginPath();
  ctx.arc(mx, my, 4.5 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10, 200, 185, 0.65)';
  ctx.lineWidth = 3 * (size / 1024);
  ctx.beginPath();
  ctx.arc(mx, my, 3.2 * s, 0, Math.PI * 2);
  ctx.stroke();

  // Jungle Buff Stone Rune Rings
  const drawCampRing = (cx: number, cy: number, color: string) => {
    const px = cx * s;
    const py = cy * s;
    ctx.fillStyle = 'rgba(64, 58, 48, 0.55)';
    ctx.beginPath();
    ctx.arc(px, py, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 3.8 * s, 0, Math.PI * 2);
    ctx.stroke();
  };
  drawCampRing(BLUE_SENTINEL.x, BLUE_SENTINEL.y, 'rgba(56, 189, 248, 0.72)');
  drawCampRing(RED_BRAMBLEBACK.x, RED_BRAMBLEBACK.y, 'rgba(249, 115, 22, 0.72)');

  // Pit Floors
  const drawPitFloor = (cx: number, cy: number, rim: string, rune: string) => {
    const px = cx * s;
    const py = cy * s;
    const g = ctx.createRadialGradient(px, py, 6, px, py, 7.6 * s);
    g.addColorStop(0, rim);
    g.addColorStop(0.68, 'rgba(22, 24, 38, 0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 7.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rune;
    ctx.lineWidth = 5 * (size / 1024);
    ctx.beginPath();
    ctx.arc(px, py, 4.6 * s, 0, Math.PI * 2);
    ctx.stroke();
  };
  drawPitFloor(BARON_PIT.x, BARON_PIT.y, 'rgba(88, 28, 135, 0.9)', '#c084fc');
  drawPitFloor(DRAGON_PIT.x, DRAGON_PIT.y, 'rgba(154, 52, 18, 0.9)', '#fbbf24');
}

function createTerrainNormalAndRoughnessMaps(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const s = size / RIFT_SIZE;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  // Default soft grass roughness ~0.90 (230)
  rCtx.fillStyle = 'rgb(230,230,230)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle organic ground noise in height
  for (let i = 0; i < 650; i++) {
    const x = hash2(i * 3, 21) * size;
    const y = hash2(i * 7, 37) * size;
    const rad = 6 + hash2(i * 11, 51) * 18;
    const v = 108 + Math.floor(hash2(i, 73) * 44);
    hCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    hCtx.beginPath();
    hCtx.arc(x, y, rad, 0, Math.PI * 2);
    hCtx.fill();
  }

  const strokeLane = (
    ctx: CanvasRenderingContext2D,
    pts: ReadonlyArray<readonly [number, number]>,
    w: number,
    color: string,
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px * s, py * s);
      else ctx.lineTo(px * s, py * s);
    });
    ctx.stroke();
  };

  const lanes: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [
      [10, 74],
      [10, 18],
      [14, 11],
      [22, 10],
      [74, 10],
    ],
    [
      [26, 90],
      [82, 90],
      [89, 86],
      [90, 78],
      [90, 26],
    ],
    [
      [21, 79],
      [50, 50],
      [79, 21],
    ],
  ];

  // Wet riverbanks (roughness ~0.22 = 56)
  strokeLane(
    rCtx,
    [
      [9, 9],
      [91, 91],
    ],
    14.5,
    'rgb(56,56,56)',
  );
  strokeLane(
    hCtx,
    [
      [9, 9],
      [91, 91],
    ],
    12.0,
    'rgb(88,88,88)',
  );

  // Carved stone lanes (roughness ~0.68 = 173, raised relief)
  for (const lane of lanes) {
    strokeLane(rCtx, lane, 7.2, 'rgb(172,172,172)');
    strokeLane(hCtx, lane, 7.0, 'rgb(168,168,168)');
  }

  // Polished marble base plazas (roughness ~0.34 = 87)
  for (const plaza of [BLUE_NEXUS, RED_NEXUS]) {
    const px = plaza.x * s;
    const py = plaza.y * s;
    const rg = rCtx.createRadialGradient(px, py, 8, px, py, 20 * s);
    rg.addColorStop(0, 'rgb(86,86,86)');
    rg.addColorStop(0.85, 'rgb(128,128,128)');
    rg.addColorStop(1, 'rgb(220,220,220)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(px, py, 20 * s, 0, Math.PI * 2);
    rCtx.fill();

    hCtx.strokeStyle = 'rgb(218,218,218)';
    hCtx.lineWidth = 4;
    hCtx.beginPath();
    hCtx.arc(px, py, 10.6 * s, 0, Math.PI * 2);
    hCtx.stroke();
  }

  // Compute tangent-space normal map via Sobel X/Y
  const src = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const dst = nImg.data;
  const strength = 2.6;
  const sample = (x: number, y: number) => {
    const cx = (x + size) % size;
    const cy = (y + size) % size;
    return src[(cy * size + cx) * 4]! / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.anisotropy = 4;
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

function createRiverShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.85 + p.y * 0.55 + t * 1.4) * 0.5;
        w += sin(p.x * -0.6 + p.y * 1.15 - t * 1.8) * 0.35;
        w += sin(p.x * 1.65 + p.y * -0.8 + t * 2.3) * 0.25;
        return w;
      }

      void main() {
        float edge = abs(vUv.x - 0.5) * 2.0;
        float bankAlpha = 1.0 - smoothstep(0.68, 1.0, edge);
        float tipAlpha = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));

        vec2 p = vWorldPos.xz * 0.72 + vec2(0.0, uTime * 0.75);
        float w1 = wave(p, uTime);
        float w2 = wave(p * 1.45 + vec2(3.7, -1.9), uTime * 1.15);
        float caustic = pow(clamp(0.5 + 0.5 * (w1 * w2), 0.0, 1.0), 2.4);

        vec3 dayShallow = vec3(0.14, 0.58, 0.68);
        vec3 dayDeep = vec3(0.06, 0.27, 0.42);
        vec3 duskShallow = vec3(0.08, 0.32, 0.48);
        vec3 duskDeep = vec3(0.03, 0.11, 0.24);
        vec3 shallowCol = mix(dayShallow, duskShallow, uDusk);
        vec3 deepCol = mix(dayDeep, duskDeep, uDusk);

        vec3 col = mix(deepCol, shallowCol, smoothstep(0.15, 0.82, edge));
        col += vec3(0.32, 0.82, 0.94) * caustic * mix(0.34, 0.22, uDusk);

        // Fresnel sky / moon reflection
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vec3((w1 - w2) * 0.12, 1.0, (w1 + w2) * 0.12));
        float fresnel = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);
        vec3 skyCol = mix(vec3(0.68, 0.88, 1.0), vec3(0.32, 0.42, 0.78), uDusk);
        col = mix(col, skyCol, fresnel * 0.55);

        // Specular sun / moon glints
        vec3 lightDir = normalize(mix(vec3(-0.48, 0.78, 0.42), vec3(0.35, 0.65, -0.45), uDusk));
        vec3 h = normalize(lightDir + viewDir);
        float spec = pow(max(dot(n, h), 0.0), 48.0);
        col += mix(vec3(1.0, 0.96, 0.86), vec3(0.65, 0.82, 1.0), uDusk) * spec * 1.15;

        // Animated shoreline foam
        float foamWave = sin(vWorldPos.x * 2.2 - vWorldPos.z * 2.2 + uTime * 2.8) * 0.06;
        float foam = smoothstep(0.66 + foamWave, 0.88 + foamWave, edge) * (1.0 - smoothstep(0.92, 1.0, edge));
        col = mix(col, vec3(0.88, 0.96, 1.0), foam * 0.68);

        float alpha = (0.80 + fresnel * 0.14) * bankAlpha * tipAlpha;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createVolumetricBeamMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uIntensity: { value: 0.28 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.8);
        float vertical = pow(1.0 - vUv.y, 1.45) * smoothstep(0.0, 0.14, vUv.y);
        float shimmer = 0.82 + 0.18 * sin(vUv.y * 16.0 - uTime * 3.4);
        float alpha = edgeFade * vertical * shimmer * uIntensity;
        gl_FragColor = vec4(uColor * (1.2 + (1.0 - vUv.y) * 0.8), alpha);
      }
    `,
  });
}

export interface SummonersRiftWorld {
  group: THREE.Group;
  groundMesh: THREE.Mesh;
  update: (timeSec: number, dt: number) => void;
  setAtmosphere: (mode: 'day' | 'dusk') => void;
  dispose: () => void;
}

export function buildSummonersRiftWorld(): SummonersRiftWorld {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  let disposed = false;

  // === 1. High-Res 192x192 Terrain with Baked Vertex AO + PBR Maps ===
  const terrainGeo = track(new THREE.PlaneGeometry(RIFT_SIZE, RIFT_SIZE, 192, 192));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vColors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    const rx = wx + HALF_RIFT;
    const ry = wz + HALF_RIFT;
    const h = getRiftHeight(rx, ry);
    posAttr.setY(i, h);

    // Subtle vertex ambient occlusion: darkened riverbed & pit bowls, crisp terrace tops
    let ao = 0.96 + Math.min(0.1, Math.max(-0.22, h * 0.16));
    const dBaron = Math.hypot(rx - BARON_PIT.x, ry - BARON_PIT.y);
    const dDragon = Math.hypot(rx - DRAGON_PIT.x, ry - DRAGON_PIT.y);
    if (dBaron < 7.8) ao *= 0.82 + 0.18 * smoothstep(3.5, 7.8, dBaron);
    if (dDragon < 7.8) ao *= 0.82 + 0.18 * smoothstep(3.5, 7.8, dDragon);
    vColors[i * 3] = ao;
    vColors[i * 3 + 1] = ao;
    vColors[i * 3 + 2] = ao;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  terrainGeo.computeVertexNormals();

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = 2048;
  albedoCanvas.height = 2048;
  paintRiftAlbedoCanvas(albedoCanvas, null, null);
  const albedoTex = track(new THREE.CanvasTexture(albedoCanvas));
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 8;

  const { normalMap, roughnessMap } = createTerrainNormalAndRoughnessMaps();
  track(normalMap);
  track(roughnessMap);

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: albedoTex,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      vertexColors: true,
    }),
  );
  const groundMesh = new THREE.Mesh(terrainGeo, terrainMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Seamlessly upgrade terrain albedo with real hand-painted Rift tiles once loaded
  void Promise.all([
    loadHtmlImage('/assets/rift-textures/rift-grass-tile.png').catch(() => null),
    loadHtmlImage('/assets/rift-textures/rift-stone-tile.png').catch(() => null),
  ]).then(([grassImg, stoneImg]) => {
    if (disposed || (!grassImg && !stoneImg)) return;
    paintRiftAlbedoCanvas(albedoCanvas, grassImg, stoneImg);
    albedoTex.needsUpdate = true;
  });

  // Bedrock cliff pedestal skirt with gilded Hextech trim
  const skirtGeo = track(new THREE.BoxGeometry(RIFT_SIZE + 2.2, 7.5, RIFT_SIZE + 2.2));
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0a1322, roughness: 0.92, metalness: 0.2 }),
  );
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = -4.15;
  group.add(skirtMesh);

  const borderFrameGeo = track(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(RIFT_SIZE + 2.35, 0.36, RIFT_SIZE + 2.35)),
  );
  const borderFrameMat = track(
    new THREE.LineBasicMaterial({ color: 0xc8aa6e, transparent: true, opacity: 0.65 }),
  );
  const borderFrame = new THREE.LineSegments(borderFrameGeo, borderFrameMat);
  borderFrame.position.y = -0.35;
  group.add(borderFrame);

  // === 2. Custom GLSL River Water ===
  const riverMat = track(createRiverShaderMaterial());
  const waterGeo = track(new THREE.PlaneGeometry(12.4, 114, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, riverMat);
  waterMesh.rotation.y = Math.PI / 4;
  waterMesh.position.set(0, WATER_LEVEL, 0);
  group.add(waterMesh);

  // === 3. Shared PBR Materials ===
  const rockTexLoader = new THREE.TextureLoader();
  const rockAlbedo = track(rockTexLoader.load('/assets/rift-textures/rift-rock-tile.png'));
  rockAlbedo.colorSpace = THREE.SRGBColorSpace;
  rockAlbedo.wrapS = THREE.RepeatWrapping;
  rockAlbedo.wrapT = THREE.RepeatWrapping;
  rockAlbedo.repeat.set(2, 2);
  rockAlbedo.anisotropy = 4;

  const rockWallMat = track(
    new THREE.MeshStandardMaterial({
      map: rockAlbedo,
      bumpMap: rockAlbedo,
      bumpScale: 0.35,
      color: 0xcbd5e1,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );
  const marbleLightMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd6dde8, roughness: 0.52, metalness: 0.14 }),
  );
  const stoneDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x384152, roughness: 0.72, metalness: 0.24 }),
  );
  const basaltMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2a2428, roughness: 0.76, metalness: 0.28 }),
  );
  const goldTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc8aa6e, roughness: 0.25, metalness: 0.85 }),
  );
  const bronzeTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb07c4f, roughness: 0.3, metalness: 0.82 }),
  );
  const blueMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.68 }),
  );
  const redMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.28, metalness: 0.68 }),
  );

  const blueCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7df3ff,
      emissive: 0x0ac8b9,
      emissiveIntensity: 1.55,
      roughness: 0.12,
      metalness: 0.3,
    }),
  );
  const redCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff8a65,
      emissive: 0xef4444,
      emissiveIntensity: 1.55,
      roughness: 0.12,
      metalness: 0.3,
    }),
  );
  const voidCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe9d5ff,
      emissive: 0x9333ea,
      emissiveIntensity: 1.7,
      roughness: 0.14,
      metalness: 0.32,
    }),
  );
  const dragonFlameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      metalness: 0.24,
    }),
  );

  const rotatingCrystals: Array<{
    mesh: THREE.Object3D;
    baseY: number;
    phase: number;
    speed: number;
  }> = [];
  const astrolabeRings: Array<{ mesh: THREE.Object3D; rx: number; ry: number; rz: number }> = [];
  const beamMats: THREE.ShaderMaterial[] = [];
  const runeRings: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  const crystalLights: THREE.PointLight[] = [];
  const flameWisps: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];

  // === 4. Sculpted Order & Chaos Nexuses ===
  const buildNexus = (pos: { x: number; y: number }, team: 'blue' | 'red') => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const teamMat = team === 'blue' ? blueMetalMat : redMetalMat;
    const trimMat = team === 'blue' ? goldTrimMat : bronzeTrimMat;
    const cryMat = team === 'blue' ? blueCrystalMat : redCrystalMat;
    const beamColor = team === 'blue' ? 0x0ac8b9 : 0xff5e3a;
    const baseStone = team === 'blue' ? marbleLightMat : basaltMat;

    // 3-tier octagonal stepped plinth
    const tier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(4.4, 5.1, 0.72, 8)), baseStone);
    tier1.position.y = 0.36;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    g.add(tier1);

    const tier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(3.4, 3.9, 0.65, 8)), teamMat);
    tier2.position.y = 0.98;
    tier2.castShadow = true;
    g.add(tier2);

    const tier3 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.35, 2.75, 0.55, 8)), baseStone);
    tier3.position.y = 1.5;
    tier3.castShadow = true;
    g.add(tier3);

    // Filigree gold/bronze rings
    const ringBot = new THREE.Mesh(track(new THREE.TorusGeometry(4.2, 0.14, 10, 32)), trimMat);
    ringBot.rotation.x = Math.PI / 2;
    ringBot.position.y = 0.76;
    g.add(ringBot);

    const ringTop = new THREE.Mesh(track(new THREE.TorusGeometry(2.4, 0.1, 10, 24)), trimMat);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.y = 1.82;
    g.add(ringTop);

    // 4 curved inward-leaning spire claws
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const claw = new THREE.Group();
      claw.position.set(Math.cos(ang) * 3.15, 0.85, Math.sin(ang) * 3.15);
      claw.rotation.y = -ang;
      const lower = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 2.3, 0.78)), baseStone);
      lower.position.y = 1.15;
      lower.rotation.z = 0.18;
      lower.castShadow = true;
      claw.add(lower);
      const upper = new THREE.Mesh(track(new THREE.ConeGeometry(0.45, 2.1, 4)), trimMat);
      upper.position.set(-0.42, 3.0, 0);
      upper.rotation.z = 0.48;
      upper.castShadow = true;
      claw.add(upper);
      g.add(claw);
    }

    // Nested spinning core crystal + outer translucent energy cage + astrolabe ring
    const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.72, 0)), cryMat);
    core.scale.set(0.86, 1.55, 0.86);
    core.position.y = 4.65;
    core.castShadow = true;
    g.add(core);
    rotatingCrystals.push({
      mesh: core,
      baseY: 4.65,
      phase: team === 'blue' ? 0 : 1.7,
      speed: 0.9,
    });

    const cage = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(2.35, 0)),
      track(
        new THREE.MeshBasicMaterial({
          color: beamColor,
          wireframe: true,
          transparent: true,
          opacity: 0.45,
        }),
      ),
    );
    cage.position.y = 4.65;
    g.add(cage);
    rotatingCrystals.push({
      mesh: cage,
      baseY: 4.65,
      phase: team === 'blue' ? 1.1 : 2.8,
      speed: -0.55,
    });

    const astro1 = new THREE.Mesh(track(new THREE.TorusGeometry(2.55, 0.09, 8, 32)), trimMat);
    astro1.position.y = 4.65;
    g.add(astro1);
    astrolabeRings.push({ mesh: astro1, rx: 0.35, ry: 0.8, rz: 0.15 });

    const astro2 = new THREE.Mesh(track(new THREE.TorusGeometry(2.85, 0.07, 8, 32)), trimMat);
    astro2.position.y = 4.65;
    g.add(astro2);
    astrolabeRings.push({ mesh: astro2, rx: -0.45, ry: -0.55, rz: 0.28 });

    // Custom GLSL Volumetric soft-fading Nexus energy beam
    const beamMat = track(createVolumetricBeamMaterial(beamColor));
    const beam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.15, 2.75, 16, 20, 1, true)),
      beamMat,
    );
    beam.position.y = 8.4;
    g.add(beam);
    beamMats.push(beamMat);

    const light = new THREE.PointLight(beamColor, 24, 30);
    light.position.y = 6.2;
    g.add(light);
    crystalLights.push(light);

    group.add(g);
  };
  buildNexus(BLUE_NEXUS, 'blue');
  buildNexus(RED_NEXUS, 'red');

  // === 5. Base Perimeter Walls & Illuminated Lane Gate Archways ===
  const buildBaseWalls = (center: { x: number; y: number }, team: 'blue' | 'red') => {
    const stone = team === 'blue' ? marbleLightMat : basaltMat;
    const trim = team === 'blue' ? goldTrimMat : bronzeTrimMat;
    const orbMat = team === 'blue' ? blueCrystalMat : redCrystalMat;
    const radius = 20.6;
    const startAng = team === 'blue' ? -Math.PI * 0.48 : Math.PI * 0.52;
    const endAng = team === 'blue' ? -Math.PI * 0.02 : Math.PI * 0.98;
    // Openings for Top, Mid, Bot lanes
    const gateAngles =
      team === 'blue'
        ? [-Math.PI * 0.47, -Math.PI * 0.25, -Math.PI * 0.03]
        : [Math.PI * 0.53, Math.PI * 0.75, Math.PI * 0.97];

    for (let i = 0; i <= 14; i++) {
      const ang = startAng + (endAng - startAng) * (i / 14);
      const nearGate = gateAngles.some((ga) => Math.abs(ang - ga) < 0.075);
      if (nearGate) continue;
      const wx = center.x + Math.cos(ang) * radius;
      const wy = center.y + Math.sin(ang) * radius;
      if (wx < 5 || wy < 5 || wx > 95 || wy > 95) continue;
      const seg = new THREE.Group();
      seg.position.copy(toWorld3(wx, wy));
      seg.rotation.y = -ang + Math.PI / 2;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.2, 1.35)), stone);
      body.position.y = 1.1;
      body.castShadow = true;
      body.receiveShadow = true;
      seg.add(body);
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(2.85, 0.28, 1.58)), trim);
      cap.position.y = 2.28;
      seg.add(cap);
      group.add(seg);
    }

    // Illuminated gate pillars flanking lane exits
    for (const ga of gateAngles) {
      for (const side of [-1, 1]) {
        const ang = ga + side * 0.095;
        const px = center.x + Math.cos(ang) * radius;
        const py = center.y + Math.sin(ang) * radius;
        if (px < 4.5 || py < 4.5 || px > 95.5 || py > 95.5) continue;
        const pillar = new THREE.Group();
        pillar.position.copy(toWorld3(px, py));
        const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.85, 3.8, 6)), stone);
        col.position.y = 1.9;
        col.castShadow = true;
        pillar.add(col);
        const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 0.65, 0.35, 6)), trim);
        cap.position.y = 3.95;
        pillar.add(cap);
        const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 0)), orbMat);
        gem.position.y = 4.65;
        pillar.add(gem);
        group.add(pillar);
      }
    }
  };
  buildBaseWalls({ x: 13, y: 87 }, 'blue');
  buildBaseWalls({ x: 87, y: 13 }, 'red');

  // === 6. Fountain Sanctuaries with Flaming Braziers ===
  const buildFountain = (pos: { x: number; y: number }, team: 'blue' | 'red') => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const isBlue = team === 'blue';
    const stone = isBlue ? marbleLightMat : basaltMat;
    const trim = isBlue ? goldTrimMat : bronzeTrimMat;
    const poolColor = isBlue ? 0x38bdf8 : 0xfb7185;
    const poolEmissive = isBlue ? 0x0284c7 : 0xbe123c;

    const pool = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.4, 3.9, 0.42, 16)),
      track(
        new THREE.MeshStandardMaterial({
          color: poolColor,
          emissive: poolEmissive,
          emissiveIntensity: 1.2,
          roughness: 0.16,
          metalness: 0.25,
        }),
      ),
    );
    pool.position.y = 0.21;
    g.add(pool);

    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(3.55, 0.2, 8, 24)), trim);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.45;
    g.add(rim);

    const obelisk = new THREE.Mesh(track(new THREE.ConeGeometry(1.05, 5.1, 4)), stone);
    obelisk.position.y = 2.75;
    obelisk.castShadow = true;
    g.add(obelisk);

    const obeliskTip = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.62, 0)),
      isBlue ? blueCrystalMat : redCrystalMat,
    );
    obeliskTip.position.y = 5.65;
    g.add(obeliskTip);
    rotatingCrystals.push({ mesh: obeliskTip, baseY: 5.65, phase: isBlue ? 0 : 2, speed: 1.5 });

    // Flanking stone braziers with animated flame wisps
    for (const sgn of [-1, 1]) {
      const ang = (isBlue ? -Math.PI * 0.25 : Math.PI * 0.75) + sgn * 1.1;
      const bx = Math.cos(ang) * 3.9;
      const bz = Math.sin(ang) * 3.9;
      const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.65, 1.8, 6)), stone);
      stand.position.set(bx, 0.9, bz);
      stand.castShadow = true;
      g.add(stand);
      const flame = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.38, 1.05, 6)),
        isBlue ? blueCrystalMat : dragonFlameMat,
      );
      flame.position.set(bx, 2.25, bz);
      g.add(flame);
      flameWisps.push({ mesh: flame, baseY: 2.25, phase: sgn * 1.4 });
    }
    group.add(g);
  };
  buildFountain(BLUE_FOUNTAIN, 'blue');
  buildFountain(RED_FOUNTAIN, 'red');

  // === 7. Ornate Inhibitors (6) ===
  const inhibBaseGeo = track(new THREE.CylinderGeometry(1.65, 2.05, 0.65, 6));
  const inhibPylonGeo = track(new THREE.BoxGeometry(0.35, 1.65, 0.35));
  const inhibCryGeo = track(new THREE.OctahedronGeometry(0.92, 0));
  for (const inh of INHIBITOR_LOCATIONS) {
    const isBlue = inh.team === 'blue';
    const g = new THREE.Group();
    g.position.copy(toWorld3(inh.x, inh.y));
    const base = new THREE.Mesh(inhibBaseGeo, isBlue ? marbleLightMat : basaltMat);
    base.position.y = 0.32;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const halo = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.72, 0.08, 6, 18)),
      isBlue ? goldTrimMat : bronzeTrimMat,
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.66;
    g.add(halo);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const pylon = new THREE.Mesh(inhibPylonGeo, isBlue ? goldTrimMat : bronzeTrimMat);
      pylon.position.set(Math.cos(ang) * 1.32, 1.25, Math.sin(ang) * 1.32);
      pylon.rotation.set(Math.sin(ang) * 0.25, -ang, -Math.cos(ang) * 0.25);
      pylon.castShadow = true;
      g.add(pylon);
    }

    const cry = new THREE.Mesh(inhibCryGeo, isBlue ? blueCrystalMat : redCrystalMat);
    cry.scale.set(0.85, 1.45, 0.85);
    cry.position.y = 2.05;
    cry.castShadow = true;
    g.add(cry);
    rotatingCrystals.push({ mesh: cry, baseY: 2.05, phase: (inh.x + inh.y) * 0.1, speed: 1.35 });
    group.add(g);
  }

  // === 8. Distinct Order (Blue) & Chaos (Red) Turrets (14) ===
  const turBaseGeo = track(new THREE.CylinderGeometry(1.25, 1.68, 0.9, 8));
  const turCollarGeo = track(new THREE.TorusGeometry(0.95, 0.1, 6, 16));
  const turPillarBlueGeo = track(new THREE.CylinderGeometry(0.68, 0.96, 3.2, 10));
  const turPillarRedGeo = track(new THREE.CylinderGeometry(0.72, 1.02, 3.2, 6));
  const turOrbGeo = track(new THREE.OctahedronGeometry(0.62, 1));
  const turHaloGeo = track(new THREE.TorusGeometry(0.95, 0.06, 6, 18));

  for (const tur of TURRET_LOCATIONS) {
    const isBlue = tur.team === 'blue';
    const g = new THREE.Group();
    g.position.copy(toWorld3(tur.x, tur.y));
    const base = new THREE.Mesh(turBaseGeo, isBlue ? marbleLightMat : basaltMat);
    base.position.y = 0.45;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const collar = new THREE.Mesh(turCollarGeo, isBlue ? goldTrimMat : bronzeTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.0;
    g.add(collar);

    const pillar = new THREE.Mesh(
      isBlue ? turPillarBlueGeo : turPillarRedGeo,
      isBlue ? marbleLightMat : stoneDarkMat,
    );
    pillar.position.y = 2.3;
    pillar.castShadow = true;
    g.add(pillar);

    // Team shoulders / crest wings
    const teamMetal = isBlue ? blueMetalMat : redMetalMat;
    for (const sgn of [-1, 1]) {
      const wing = new THREE.Mesh(
        track(
          isBlue ? new THREE.BoxGeometry(0.42, 1.25, 0.85) : new THREE.ConeGeometry(0.38, 1.55, 4),
        ),
        teamMetal,
      );
      wing.position.set(sgn * 0.92, 3.55, 0);
      wing.rotation.z = sgn * (isBlue ? -0.35 : -0.52);
      wing.castShadow = true;
      g.add(wing);
    }

    const cap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.15, 0.72, 0.55, 6)),
      isBlue ? goldTrimMat : bronzeTrimMat,
    );
    cap.position.y = 3.85;
    cap.castShadow = true;
    g.add(cap);

    const orb = new THREE.Mesh(turOrbGeo, isBlue ? blueCrystalMat : redCrystalMat);
    orb.position.y = 4.95;
    g.add(orb);
    rotatingCrystals.push({ mesh: orb, baseY: 4.95, phase: tur.x * 0.2, speed: 1.25 });

    const halo = new THREE.Mesh(turHaloGeo, isBlue ? goldTrimMat : bronzeTrimMat);
    halo.position.y = 4.95;
    g.add(halo);
    astrolabeRings.push({ mesh: halo, rx: 0.5, ry: 0.9, rz: 0.2 });

    group.add(g);
  }

  // === 9. Baron Pit (with 3D Baron Nashor Guardian) & Dragon Pit (with 3D Elemental Drake) ===
  const baronRig = new THREE.Group();
  const dragonRig = new THREE.Group();
  let drakeWingL: THREE.Mesh | null = null;
  let drakeWingR: THREE.Mesh | null = null;

  const buildBaronNashorGuardian = (): THREE.Group => {
    const b = new THREE.Group();
    const violetArmor = track(
      new THREE.MeshStandardMaterial({ color: 0x3b1764, roughness: 0.36, metalness: 0.58 }),
    );
    const violetPlate = track(
      new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.32, metalness: 0.45 }),
    );
    const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0xe879f9 }));

    // Segmented curving serpentine body
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(
        track(new THREE.SphereGeometry(1.18 - i * 0.08, 10, 8)),
        i % 2 === 0 ? violetArmor : violetPlate,
      );
      seg.position.set(0, 0.7 + i * 0.72, -0.5 + Math.sin(i * 0.55) * 0.45);
      seg.scale.set(1.12, 0.85, 0.95);
      seg.castShadow = true;
      b.add(seg);

      const spine = new THREE.Mesh(track(new THREE.ConeGeometry(0.26, 0.85, 4)), voidCrystalMat);
      spine.position.set(0, 0.85 + i * 0.72, -1.25 + Math.sin(i * 0.55) * 0.45);
      spine.rotation.x = -0.9;
      b.add(spine);
    }

    // Horned head crest + 3 glowing void eyes
    const head = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 1.15, 1.95)), violetArmor);
    head.position.set(0, 4.95, 0.35);
    head.castShadow = true;
    b.add(head);

    for (const sgn of [-1, 1]) {
      const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 1.85, 5)), voidCrystalMat);
      horn.position.set(sgn * 0.82, 5.85, -0.05);
      horn.rotation.set(-0.35, 0, sgn * -0.42);
      b.add(horn);

      const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 8, 8)), eyeMat);
      eye.position.set(sgn * 0.46, 5.1, 1.28);
      b.add(eye);
    }
    const midEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 8, 8)), eyeMat);
    midEye.position.set(0, 5.38, 1.32);
    b.add(midEye);
    return b;
  };

  const buildElementalDrakeGuardian = (): THREE.Group => {
    const d = new THREE.Group();
    const scaleDark = track(
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.38, metalness: 0.62 }),
    );
    const scaleGold = track(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.72 }),
    );
    const wingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0x431407,
        emissiveIntensity: 0.4,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    );

    const torso = new THREE.Mesh(track(new THREE.SphereGeometry(1.45, 10, 8)), scaleDark);
    torso.scale.set(0.95, 1.15, 1.35);
    torso.position.set(0, 2.35, 0);
    torso.castShadow = true;
    d.add(torso);

    const chestCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.62, 0)), dragonFlameMat);
    chestCore.position.set(0, 2.45, 1.45);
    d.add(chestCore);

    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.72, 2.0, 6)), scaleGold);
    neck.position.set(0, 3.65, 1.15);
    neck.rotation.x = 0.48;
    d.add(neck);

    const head = new THREE.Mesh(track(new THREE.ConeGeometry(0.75, 1.9, 5)), scaleDark);
    head.position.set(0, 4.45, 1.95);
    head.rotation.x = Math.PI * 0.42;
    d.add(head);

    for (const sgn of [-1, 1]) {
      const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 1.3, 4)), goldTrimMat);
      horn.position.set(sgn * 0.42, 4.95, 1.45);
      horn.rotation.set(-0.7, 0, sgn * -0.3);
      d.add(horn);

      const eye = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.14, 6, 6)),
        track(new THREE.MeshBasicMaterial({ color: 0xfef08a })),
      );
      eye.position.set(sgn * 0.34, 4.55, 2.15);
      d.add(eye);
    }

    const wingGeo = track(new THREE.ConeGeometry(1.9, 3.8, 3));
    drakeWingL = new THREE.Mesh(wingGeo, wingMat);
    drakeWingL.scale.set(0.18, 1.0, 0.9);
    drakeWingL.position.set(-2.1, 3.45, -0.35);
    drakeWingL.rotation.set(-0.25, 0.25, 1.05);
    drakeWingL.castShadow = true;
    d.add(drakeWingL);

    drakeWingR = new THREE.Mesh(wingGeo, wingMat);
    drakeWingR.scale.set(0.18, 1.0, 0.9);
    drakeWingR.position.set(2.1, 3.45, -0.35);
    drakeWingR.rotation.set(-0.25, -0.25, -1.05);
    drakeWingR.castShadow = true;
    d.add(drakeWingR);

    return d;
  };

  const buildPit = (
    center: { x: number; y: number },
    openAngle: number,
    mat: THREE.Material,
    lightColor: number,
    isBaron: boolean,
  ) => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(center.x, center.y));

    for (let i = 0; i < 12; i++) {
      const ang = openAngle + 0.85 + (i / 11) * (Math.PI * 2 - 1.7);
      const r = 6.35;
      const h = 3.2 + hash2(i * 7, center.x) * 2.1;
      const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.85, 0)), rockWallMat);
      rock.scale.set(1.2, h / 2.2, 1.05);
      rock.position.set(Math.cos(ang) * r, h * 0.42, Math.sin(ang) * r);
      rock.rotation.set(hash2(i, 3), ang, hash2(i, 9));
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    }

    // Glowing arcane floor rune ring
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(3.6, 4.15, 6)),
      track(
        new THREE.MeshBasicMaterial({
          color: lightColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.24;
    g.add(ring);
    runeRings.push({ mesh: ring, speed: isBaron ? 0.52 : -0.52 });

    // Flanking erupting crystal shards
    for (let i = 0; i < 4; i++) {
      const ang = openAngle + Math.PI * 0.45 + i * 0.7;
      const shard = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.7, 0)), mat);
      shard.scale.set(0.55, 1.65, 0.55);
      shard.position.set(Math.cos(ang) * 4.4, 1.25, Math.sin(ang) * 4.4);
      shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.28;
      g.add(shard);
    }

    if (isBaron) {
      baronRig.add(buildBaronNashorGuardian());
      baronRig.rotation.y = Math.PI * 0.25;
      g.add(baronRig);
    } else {
      dragonRig.add(buildElementalDrakeGuardian());
      dragonRig.rotation.y = -Math.PI * 0.75;
      g.add(dragonRig);
    }

    const light = new THREE.PointLight(lightColor, 22, 24);
    light.position.y = 4.6;
    g.add(light);
    crystalLights.push(light);
    group.add(g);
  };
  buildPit(BARON_PIT, Math.PI * 0.25, voidCrystalMat, 0xa855f7, true);
  buildPit(DRAGON_PIT, -Math.PI * 0.75, dragonFlameMat, 0xf97316, false);

  // === 10. Buff Altars ===
  const buildBuffAltar = (pos: { x: number; y: number }, mat: THREE.Material, color: number) => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const plinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.85, 2.35, 0.56, 6)),
      stoneDarkMat,
    );
    plinth.position.y = 0.28;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(2.0, 0.08, 6, 18)), goldTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.58;
    g.add(ring);

    const shard = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), mat);
    shard.scale.set(0.75, 1.5, 0.75);
    shard.position.y = 2.35;
    g.add(shard);
    rotatingCrystals.push({ mesh: shard, baseY: 2.35, phase: pos.x * 0.2, speed: 1.6 });

    const light = new THREE.PointLight(color, 15, 18);
    light.position.y = 3.1;
    g.add(light);
    crystalLights.push(light);
    group.add(g);
  };
  buildBuffAltar(BLUE_SENTINEL, blueCrystalMat, 0x0ac8b9);
  buildBuffAltar(RED_BRAMBLEBACK, dragonFlameMat, 0xfb923c);

  // === 11. Terraced Mossy Jungle Rock Walls & Glowing Path Lanterns ===
  const mossCapMat = track(
    new THREE.MeshStandardMaterial({ color: 0x356241, roughness: 0.92, metalness: 0.02 }),
  );
  for (const w of JUNGLE_WALLS) {
    const g = new THREE.Group();
    g.position.copy(toWorld3(w.x, w.y));
    for (let i = 0; i < 3; i++) {
      const t = (i / 2) * 2 - 1;
      const scaleY = 1.2 + hash2(w.x + i, w.y) * 0.7;
      const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.95, 0)), rockWallMat);
      rock.scale.set(w.rx * 0.44, scaleY, w.ry * 0.44);
      rock.position.set(t * w.rx * 0.45, scaleY * 0.65, t * w.ry * 0.22);
      rock.rotation.set(0.18 * i, i * 1.1, 0.08 * i);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);

      const mossTop = new THREE.Mesh(
        track(new THREE.CylinderGeometry(w.rx * 0.3, w.rx * 0.36, 0.26, 7)),
        mossCapMat,
      );
      mossTop.position.set(t * w.rx * 0.45, scaleY * 1.48, t * w.ry * 0.22);
      g.add(mossTop);
    }
    group.add(g);
  }

  for (const lp of LANTERN_SPOTS) {
    const g = new THREE.Group();
    g.position.copy(toWorld3(lp.x, lp.y));
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 6)), stoneDarkMat);
    post.position.y = 1.1;
    post.castShadow = true;
    g.add(post);
    const bulb = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.32, 0)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: lp.color,
          emissiveIntensity: 1.9,
        }),
      ),
    );
    bulb.position.y = 2.4;
    g.add(bulb);
    const pl = new THREE.PointLight(lp.color, 6.5, 11);
    pl.position.y = 2.4;
    g.add(pl);
    crystalLights.push(pl);
    group.add(g);
  }

  // === 12. Multi-Tier (3-Tier) Painterly Instanced Trees ===
  const treePlacements: Array<{
    x: number;
    y: number;
    scale: number;
    kind: 'pine' | 'red' | 'blossom';
  }> = [];
  for (let i = 0; i < 165; i++) {
    const tx = 4 + hash2(i * 13, 101) * 92;
    const ty = 4 + hash2(i * 29, 203) * 92;
    const edge = Math.min(tx, ty, RIFT_SIZE - tx, RIFT_SIZE - ty);
    const inLaneTop = (tx < 14.5 && ty < 78) || (ty < 14.5 && tx < 78);
    const inLaneBot = (tx > 85.5 && ty > 22) || (ty > 85.5 && tx > 22);
    const inLaneMid = Math.abs(tx + ty - 100) * Math.SQRT1_2 < 7.2;
    const inRiver = Math.abs(tx - ty) * Math.SQRT1_2 < 8.0;
    const inBlueBase = Math.hypot(tx - 15, ty - 85) < 22.8;
    const inRedBase = Math.hypot(tx - 85, ty - 15) < 22.8;
    const inBaron = Math.hypot(tx - BARON_PIT.x, ty - BARON_PIT.y) < 10.2;
    const inDragon = Math.hypot(tx - DRAGON_PIT.x, ty - DRAGON_PIT.y) < 10.2;
    const inBlueBuff = Math.hypot(tx - BLUE_SENTINEL.x, ty - BLUE_SENTINEL.y) < 7;
    const inRedBuff = Math.hypot(tx - RED_BRAMBLEBACK.x, ty - RED_BRAMBLEBACK.y) < 7;
    if (
      (inLaneTop ||
        inLaneBot ||
        inLaneMid ||
        inRiver ||
        inBlueBase ||
        inRedBase ||
        inBaron ||
        inDragon ||
        inBlueBuff ||
        inRedBuff) &&
      edge > 4.2
    ) {
      continue;
    }
    const nearMid = Math.hypot(tx - 50, ty - 50) < 24;
    treePlacements.push({
      x: tx,
      y: ty,
      scale: 0.72 + hash2(i * 17, 307) * 0.62,
      kind: nearMid ? 'blossom' : tx < ty ? 'pine' : 'red',
    });
  }

  const trunkGeo = track(new THREE.CylinderGeometry(0.2, 0.42, 2.0, 6));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3326, roughness: 0.96 }));
  const tierLowGeo = track(new THREE.ConeGeometry(1.75, 2.0, 7));
  const tierMidGeo = track(new THREE.ConeGeometry(1.38, 1.9, 7));
  const tierTopGeo = track(new THREE.ConeGeometry(0.95, 1.65, 7));
  const blossomGeo = track(new THREE.IcosahedronGeometry(1.32, 1));

  const pineDark = track(new THREE.MeshStandardMaterial({ color: 0x174230, roughness: 0.88 }));
  const pineMid = track(new THREE.MeshStandardMaterial({ color: 0x22603d, roughness: 0.84 }));
  const pineTop = track(new THREE.MeshStandardMaterial({ color: 0x3b8652, roughness: 0.8 }));
  const oakDark = track(new THREE.MeshStandardMaterial({ color: 0x364424, roughness: 0.88 }));
  const oakMid = track(new THREE.MeshStandardMaterial({ color: 0x4f612d, roughness: 0.84 }));
  const oakTop = track(new THREE.MeshStandardMaterial({ color: 0x76853c, roughness: 0.8 }));
  const blossomMat = track(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.76 }));
  const blossomLight = track(new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.72 }));

  const dummy = new THREE.Object3D();
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);
  trunksInst.castShadow = true;
  treePlacements.forEach((t, idx) => {
    const wp = toWorld3(t.x, t.y);
    dummy.position.set(wp.x, wp.y + 0.95 * t.scale, wp.z);
    dummy.scale.setScalar(t.scale);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  group.add(trunksInst);

  const addTieredTrees = (
    list: typeof treePlacements,
    m1: THREE.Material,
    m2: THREE.Material,
    m3: THREE.Material,
  ) => {
    if (list.length === 0) return;
    const i1 = new THREE.InstancedMesh(tierLowGeo, m1, list.length);
    const i2 = new THREE.InstancedMesh(tierMidGeo, m2, list.length);
    const i3 = new THREE.InstancedMesh(tierTopGeo, m3, list.length);
    i1.castShadow = i2.castShadow = i3.castShadow = true;
    i1.receiveShadow = i2.receiveShadow = true;
    list.forEach((t, idx) => {
      const wp = toWorld3(t.x, t.y);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.setScalar(t.scale);
      dummy.position.set(wp.x, wp.y + 2.15 * t.scale, wp.z);
      dummy.updateMatrix();
      i1.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(wp.x, wp.y + 3.15 * t.scale, wp.z);
      dummy.updateMatrix();
      i2.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(wp.x, wp.y + 4.05 * t.scale, wp.z);
      dummy.updateMatrix();
      i3.setMatrixAt(idx, dummy.matrix);
    });
    i1.instanceMatrix.needsUpdate = true;
    i2.instanceMatrix.needsUpdate = true;
    i3.instanceMatrix.needsUpdate = true;
    group.add(i1, i2, i3);
  };
  addTieredTrees(
    treePlacements.filter((t) => t.kind === 'pine'),
    pineDark,
    pineMid,
    pineTop,
  );
  addTieredTrees(
    treePlacements.filter((t) => t.kind === 'red'),
    oakDark,
    oakMid,
    oakTop,
  );

  const blossomList = treePlacements.filter((t) => t.kind === 'blossom');
  if (blossomList.length > 0) {
    const b1 = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomList.length);
    const b2 = new THREE.InstancedMesh(blossomGeo, blossomLight, blossomList.length);
    b1.castShadow = b2.castShadow = true;
    blossomList.forEach((t, idx) => {
      const wp = toWorld3(t.x, t.y);
      dummy.rotation.set(0, idx * 1.4, 0);
      dummy.scale.set(t.scale * 1.12, t.scale * 0.85, t.scale * 1.12);
      dummy.position.set(wp.x, wp.y + 2.75 * t.scale, wp.z);
      dummy.updateMatrix();
      b1.setMatrixAt(idx, dummy.matrix);
      dummy.scale.set(t.scale * 0.72, t.scale * 0.62, t.scale * 0.72);
      dummy.position.set(wp.x + 0.25, wp.y + 3.45 * t.scale, wp.z - 0.15);
      dummy.updateMatrix();
      b2.setMatrixAt(idx, dummy.matrix);
    });
    b1.instanceMatrix.needsUpdate = true;
    b2.instanceMatrix.needsUpdate = true;
    group.add(b1, b2);
  }

  // === 13. Organic Swaying LoL Brush (Instanced Curved Grass Tufts — ZERO Boxes!) ===
  const tuftGeo = track(new THREE.ConeGeometry(0.18, 1.35, 4));
  tuftGeo.translate(0, 0.675, 0);
  const brushShaderUniforms = { uTime: { value: 0 } };
  const brushMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b914c,
      emissive: 0x11361c,
      emissiveIntensity: 0.22,
      roughness: 0.82,
    }),
  );
  brushMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = brushShaderUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float hFactor = clamp(position.y / 1.35, 0.0, 1.0);
       #ifdef USE_INSTANCING
         vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float sway = sin(uTime * 2.1 + instOrigin.x * 0.65 + instOrigin.z * 0.55) * 0.16 * hFactor * hFactor;
         transformed.x += sway;
         transformed.z += sway * 0.45;
       #endif`,
    );
  };

  const bladesPerCluster = 50;
  const totalBlades = BRUSH_CLUSTERS.length * bladesPerCluster;
  const brushInst = new THREE.InstancedMesh(tuftGeo, brushMat, totalBlades);
  brushInst.castShadow = true;
  brushInst.receiveShadow = true;
  let bladeIdx = 0;
  BRUSH_CLUSTERS.forEach((b, ci) => {
    const cosR = Math.cos(b.rot ?? 0);
    const sinR = Math.sin(b.rot ?? 0);
    for (let k = 0; k < bladesPerCluster; k++) {
      const lx = (hash2(ci * 97 + k * 7, 13) - 0.5) * b.w;
      const lz = (hash2(ci * 53 + k * 11, 29) - 0.5) * b.d;
      const rx = b.x + lx * cosR - lz * sinR;
      const ry = b.y + lx * sinR + lz * cosR;
      const wp = toWorld3(rx, ry);
      dummy.position.set(wp.x, wp.y, wp.z);
      dummy.rotation.set(
        (hash2(k, ci + 3) - 0.5) * 0.28,
        hash2(k * 5, ci + 9) * Math.PI * 2,
        (hash2(k, ci + 17) - 0.5) * 0.28,
      );
      const sc = 0.72 + hash2(ci * 31 + k, 43) * 0.65;
      dummy.scale.set(sc * 0.9, sc * 1.15, sc * 0.9);
      dummy.updateMatrix();
      brushInst.setMatrixAt(bladeIdx++, dummy.matrix);
    }
  });
  brushInst.instanceMatrix.needsUpdate = true;
  group.add(brushInst);

  // === 14. Hooded Mid-Lane Minion Clash Waves & Bolts ===
  const createMinionMesh = (isBlue: boolean): THREE.Group => {
    const mg = new THREE.Group();
    const cloak = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.46, 1.05, 6)),
      track(
        new THREE.MeshStandardMaterial({
          color: isBlue ? 0x1e3a8a : 0x7f1d1d,
          roughness: 0.62,
          metalness: 0.25,
        }),
      ),
    );
    cloak.position.y = 0.52;
    cloak.castShadow = true;
    mg.add(cloak);
    const hood = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.28, 7, 6)),
      isBlue ? blueMetalMat : redMetalMat,
    );
    hood.position.y = 1.02;
    mg.add(hood);
    const visor = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.1, 0.18)),
      isBlue ? blueCrystalMat : redCrystalMat,
    );
    visor.position.set(0, 1.02, 0.22);
    mg.add(visor);
    return mg;
  };
  const blueMinions: Array<{ mesh: THREE.Group; offset: number }> = [];
  const redMinions: Array<{ mesh: THREE.Group; offset: number }> = [];
  for (let i = 0; i < 3; i++) {
    const bm = createMinionMesh(true);
    group.add(bm);
    blueMinions.push({ mesh: bm, offset: i * 0.08 });
    const rm = createMinionMesh(false);
    group.add(rm);
    redMinions.push({ mesh: rm, offset: i * 0.08 });
  }
  const boltBlue = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 6, 6)), blueCrystalMat);
  const boltRed = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 6, 6)), redCrystalMat);
  group.add(boltBlue, boltRed);

  // === 15. Ambient Scuttle Crab ===
  const scuttle = new THREE.Group();
  const scuttleBody = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.68, 8, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.45, metalness: 0.22 })),
  );
  scuttleBody.scale.set(1.25, 0.55, 0.92);
  scuttleBody.position.y = 0.26;
  scuttle.add(scuttleBody);
  const scuttleGlow = new THREE.Mesh(
    track(new THREE.RingGeometry(0.62, 0.98, 16)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x56eaff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      }),
    ),
  );
  scuttleGlow.rotation.x = -Math.PI / 2;
  scuttleGlow.position.y = 0.08;
  scuttle.add(scuttleGlow);
  group.add(scuttle);

  // === 16. GPU Ambient Floating Spores & Sakura Petals ===
  const particleCount = 175;
  const pPos = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  const colorObj = new THREE.Color();
  for (let i = 0; i < particleCount; i++) {
    const px = 8 + hash2(i * 19, 11) * 84;
    const py = 8 + hash2(i * 23, 29) * 84;
    const wp = toWorld3(px, py);
    pPos[i * 3] = wp.x;
    pPos[i * 3 + 1] = wp.y + 1.4 + hash2(i, 41) * 4.8;
    pPos[i * 3 + 2] = wp.z;

    if (px < 40 && py < 40) colorObj.setHex(0xd8b4fe);
    else if (px > 60 && py > 60) colorObj.setHex(0xfde047);
    else if (px < 36 && py > 64) colorObj.setHex(0x56eaff);
    else if (px > 64 && py < 36) colorObj.setHex(0xfb923c);
    else colorObj.setHex(0xf9a8d4);
    pColors[i * 3] = colorObj.r;
    pColors[i * 3 + 1] = colorObj.g;
    pColors[i * 3 + 2] = colorObj.b;
  }
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const pMat = track(
    new THREE.PointsMaterial({
      size: 0.72,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  let duskTarget = 0;
  let duskCurrent = 0;

  const setAtmosphere = (mode: 'day' | 'dusk') => {
    const isDusk = mode === 'dusk';
    duskTarget = isDusk ? 1 : 0;
    blueCrystalMat.emissiveIntensity = isDusk ? 2.55 : 1.55;
    redCrystalMat.emissiveIntensity = isDusk ? 2.55 : 1.55;
    voidCrystalMat.emissiveIntensity = isDusk ? 2.8 : 1.7;
    dragonFlameMat.emissiveIntensity = isDusk ? 2.8 : 1.7;
    pMat.opacity = isDusk ? 0.96 : 0.76;
    for (const l of crystalLights) {
      l.intensity = isDusk ? 34 : 18;
    }
    for (const bm of beamMats) {
      bm.uniforms.uIntensity!.value = isDusk ? 0.44 : 0.28;
    }
  };

  const update = (timeSec: number, dt: number) => {
    duskCurrent += (duskTarget - duskCurrent) * Math.min(1, dt * 6);
    riverMat.uniforms.uTime!.value = timeSec;
    riverMat.uniforms.uDusk!.value = duskCurrent;
    brushShaderUniforms.uTime.value = timeSec;

    for (const bm of beamMats) {
      bm.uniforms.uTime!.value = timeSec;
    }
    for (const c of rotatingCrystals) {
      c.mesh.rotation.y += dt * c.speed;
      c.mesh.position.y = c.baseY + Math.sin(timeSec * 2.2 + c.phase) * 0.22;
    }
    for (const a of astrolabeRings) {
      a.mesh.rotation.x += dt * a.rx;
      a.mesh.rotation.y += dt * a.ry;
      a.mesh.rotation.z += dt * a.rz;
    }
    for (const rr of runeRings) {
      rr.mesh.rotation.z += dt * rr.speed;
    }
    for (const fw of flameWisps) {
      fw.mesh.scale.y = 0.85 + Math.sin(timeSec * 9.5 + fw.phase) * 0.22;
      fw.mesh.position.y = fw.baseY + Math.sin(timeSec * 7.5 + fw.phase) * 0.08;
    }

    // Living Baron & Dragon breathing animations
    baronRig.position.y = Math.sin(timeSec * 1.9) * 0.18;
    baronRig.rotation.y = Math.PI * 0.25 + Math.sin(timeSec * 1.1) * 0.16;
    dragonRig.position.y = Math.sin(timeSec * 1.6 + 1.0) * 0.22;
    if (drakeWingL && drakeWingR) {
      const flap = Math.sin(timeSec * 2.4) * 0.24;
      drakeWingL.rotation.z = 1.05 + flap;
      drakeWingR.rotation.z = -1.05 - flap;
    }

    // Mid-lane hooded minion waves + spell bolts
    const waveT = (timeSec * 0.085) % 1;
    blueMinions.forEach((m, idx) => {
      const p = clamp01(waveT - m.offset);
      const x = 25 + p * 21;
      const y = 75 - p * 21;
      const wp = toWorld3(x, y);
      m.mesh.position.set(wp.x, wp.y + Math.abs(Math.sin(timeSec * 6.5 + idx)) * 0.14, wp.z);
      m.mesh.rotation.y = Math.PI * 0.75;
    });
    redMinions.forEach((m, idx) => {
      const p = clamp01(waveT - m.offset);
      const x = 75 - p * 21;
      const y = 25 + p * 21;
      const wp = toWorld3(x, y);
      m.mesh.position.set(wp.x, wp.y + Math.abs(Math.sin(timeSec * 6.5 + idx + 1)) * 0.14, wp.z);
      m.mesh.rotation.y = -Math.PI * 0.25;
    });
    const boltT = (timeSec * 1.4) % 1;
    const bPos = toWorld3(46 + boltT * 8, 54 - boltT * 8);
    boltBlue.position.set(bPos.x, bPos.y + 1.1, bPos.z);
    const rPos = toWorld3(54 - boltT * 8, 46 + boltT * 8);
    boltRed.position.set(rPos.x, rPos.y + 1.1, rPos.z);

    // Scuttle crab patrol along river
    const scuttleT = (Math.sin(timeSec * 0.22) + 1) * 0.5;
    const sx = 32 + scuttleT * 36;
    scuttle.position.set(sx - HALF_RIFT, WATER_LEVEL + 0.06, sx - HALF_RIFT);
    scuttle.rotation.y = Math.cos(timeSec * 0.22) >= 0 ? Math.PI * 0.25 : -Math.PI * 0.75;

    particles.position.y = Math.sin(timeSec * 0.8) * 0.35;
  };

  return {
    group,
    groundMesh,
    update,
    setAtmosphere,
    dispose: () => {
      disposed = true;
      for (const d of disposables) d.dispose();
    },
  };
}

export {
  type ChampionRig3D,
  createChampionRig3D,
  createSlashArc3D,
} from './lolChampions3D.js';

let sharedShadowTex: THREE.CanvasTexture | null = null;

export interface JungleMonsterRig3D {
  group: THREE.Group;
  setHitFlash: (amount: number) => void;
  dispose: () => void;
}

export function createJungleMonster3D(kind: 0 | 1 | 2 | 3): JungleMonsterRig3D {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const bodyColor =
    kind === 0 ? 0x334155 : kind === 1 ? 0x7c2d12 : kind === 2 ? 0x4c1d95 : 0x065f46;
  const emissiveColor =
    kind === 0 ? 0x38bdf8 : kind === 1 ? 0xf97316 : kind === 2 ? 0xc084fc : 0xfde047;

  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: bodyColor,
      emissive: emissiveColor,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.28,
    }),
  );
  const glowMat = track(new THREE.MeshBasicMaterial({ color: emissiveColor }));

  if (kind === 0) {
    // Blue Sentinel stone golem
    const torso = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.15, 0)), bodyMat);
    torso.position.y = 1.45;
    torso.castShadow = true;
    group.add(torso);
    for (const sgn of [-1, 1]) {
      const fist = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.55, 0)), bodyMat);
      fist.position.set(sgn * 1.35, 1.2, 0.35);
      fist.castShadow = true;
      group.add(fist);
    }
    const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.4, 0)), glowMat);
    core.position.set(0, 1.45, 0.98);
    group.add(core);
  } else if (kind === 1) {
    // Red Brambleback gnarled treant
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 1.0, 2.2, 6)), bodyMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    group.add(trunk);
    for (const sgn of [-1, 1]) {
      const antler = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 1.25, 4)), bodyMat);
      antler.position.set(sgn * 0.65, 2.6, 0);
      antler.rotation.z = sgn * -0.5;
      group.add(antler);
    }
    const heart = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 8, 8)), glowMat);
    heart.position.set(0, 1.5, 0.72);
    group.add(heart);
  } else if (kind === 2) {
    // Void Rift Herald carapace
    const shell = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.15, 0)), bodyMat);
    shell.scale.set(1.25, 0.9, 1.0);
    shell.position.y = 1.35;
    shell.castShadow = true;
    group.add(shell);
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 8, 8)), glowMat);
    eye.position.set(0, 1.45, 0.98);
    group.add(eye);
  } else {
    // Horned Emerald Gromp
    const body = new THREE.Mesh(track(new THREE.ConeGeometry(1.05, 1.95, 6)), bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    group.add(body);
    const crest = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 0)), glowMat);
    crest.position.set(0, 2.15, 0);
    group.add(crest);
  }

  const eyeGeo = track(new THREE.SphereGeometry(0.16, 6, 6));
  const eyeL = new THREE.Mesh(eyeGeo, glowMat);
  eyeL.position.set(-0.34, 1.75, 0.92);
  const eyeR = new THREE.Mesh(eyeGeo, glowMat);
  eyeR.position.set(0.34, 1.75, 0.92);
  group.add(eyeL, eyeR);

  if (!sharedShadowTex) sharedShadowTex = createSoftShadowTexture();
  const shadowGeo = track(new THREE.PlaneGeometry(2.6, 2.6));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: sharedShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.05;
  group.add(shadow);

  return {
    group,
    setHitFlash: (amount: number) => {
      bodyMat.emissiveIntensity = 0.25 + clamp01(amount) * 2.4;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function createMovePingMesh(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.RingGeometry(0.42, 0.82, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0ac8b9,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function buildRiftMinimapCache(): HTMLCanvasElement {
  const size = 256;
  const s = size / RIFT_SIZE;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0c1816';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#122c26';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#271e1f';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  // Subtle rock jungle wall silhouettes
  ctx.fillStyle = 'rgba(10, 18, 22, 0.72)';
  for (const w of JUNGLE_WALLS) {
    ctx.beginPath();
    ctx.ellipse(w.x * s, w.y * s, w.rx * s, w.ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // River with shimmering cyan core
  ctx.strokeStyle = '#185f76';
  ctx.lineWidth = 11 * s;
  ctx.beginPath();
  ctx.moveTo(8 * s, 8 * s);
  ctx.lineTo(92 * s, 92 * s);
  ctx.stroke();

  ctx.strokeStyle = '#2989a6';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(10 * s, 10 * s);
  ctx.lineTo(90 * s, 90 * s);
  ctx.stroke();

  // Stone lanes
  ctx.strokeStyle = '#b4a993';
  ctx.lineWidth = 4.4 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(10 * s, 74 * s);
  ctx.lineTo(10 * s, 10 * s);
  ctx.lineTo(74 * s, 10 * s);
  ctx.moveTo(26 * s, 90 * s);
  ctx.lineTo(90 * s, 90 * s);
  ctx.lineTo(90 * s, 26 * s);
  ctx.moveTo(20 * s, 80 * s);
  ctx.lineTo(80 * s, 20 * s);
  ctx.stroke();

  // Baron & Dragon emblems
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.arc(BARON_PIT.x * s, BARON_PIT.y * s, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#091428';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(DRAGON_PIT.x * s, DRAGON_PIT.y * s, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nexuses
  ctx.fillStyle = '#0ac8b9';
  ctx.beginPath();
  ctx.arc(BLUE_NEXUS.x * s, BLUE_NEXUS.y * s, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8aa6e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(RED_NEXUS.x * s, RED_NEXUS.y * s, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (const tur of TURRET_LOCATIONS) {
    ctx.fillStyle = tur.team === 'blue' ? '#38bdf8' : '#f87171';
    ctx.fillRect(tur.x * s - 2, tur.y * s - 2, 4, 4);
  }

  return c;
}
