import * as THREE from 'three';
import {
  RUNETERRA_REGIONS,
  type RuneterraRegionDef,
  type RuneterraRegionId,
} from '../../store/hqStore.js';

export const RIFT_SIZE = 100;
const HALF_RIFT = RIFT_SIZE / 2;
const WATER_LEVEL = -0.24;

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
  demacia: { x: 17, y: 83, h: 10.2, label: 'BLUE NEXUS' },
  icathia: { x: 32, y: 56, h: 7.0, label: 'BLUE SENTINEL' },
  noxus: { x: 83, y: 17, h: 10.2, label: 'RED NEXUS' },
  shurima: { x: 68, y: 44, h: 7.0, label: 'RED BRAMBLEBACK' },
  ionia: { x: 50, y: 50, h: 6.2, label: 'MID LANE' },
  shadowisles: { x: 27, y: 25, h: 7.8, label: 'BARON PIT' },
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
  if (dBlue < 25) h += (1 - smoothstep(14, 25, dBlue)) * 1.1;

  const dRed = Math.hypot(x - 87, y - 13);
  if (dRed < 25) h += (1 - smoothstep(14, 25, dRed)) * 1.1;

  h += Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.14 + Math.sin((x + y) * 0.09) * 0.08;

  const riverDist = Math.abs(x - y) * Math.SQRT1_2;
  const distFromCenter = Math.hypot(x - 50, y - 50);
  if (riverDist < 6.4 && distFromCenter < 56) {
    const carve = 1 - smoothstep(2.6, 6.4, riverDist);
    const bridgeFactor =
      distFromCenter < 5.6 ? smoothstep(2.4, 5.6, distFromCenter) * 0.65 + 0.35 : 1;
    h -= carve * 0.88 * bridgeFactor;
  }

  const dBaron = Math.hypot(x - BARON_PIT.x, y - BARON_PIT.y);
  if (dBaron < 9.5) h = Math.min(h, -0.45 + smoothstep(4.2, 6.2, dBaron) * 0.55);

  const dDragon = Math.hypot(x - DRAGON_PIT.x, y - DRAGON_PIT.y);
  if (dDragon < 9.5) h = Math.min(h, -0.45 + smoothstep(4.2, 6.2, dDragon) * 0.55);

  const edge = Math.min(x, y, RIFT_SIZE - x, RIFT_SIZE - y);
  if (edge < 5.5) h += (1 - smoothstep(0.5, 5.5, edge)) * 2.2;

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

function createRiftAlbedoTexture(): THREE.CanvasTexture {
  const size = 1024;
  const s = size / RIFT_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, size, size, 0);
  bgGrad.addColorStop(0, '#36684c');
  bgGrad.addColorStop(0.32, '#44794b');
  bgGrad.addColorStop(0.5, '#528046');
  bgGrad.addColorStop(0.7, '#647642');
  bgGrad.addColorStop(1, '#585346');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const rx = hash2(i * 3, 17) * size;
    const ry = hash2(i * 7, 31) * size;
    const rad = 18 + hash2(i * 11, 53) * 44;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    if (rx > ry) {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(134, 152, 74, 0.22)' : 'rgba(92, 102, 58, 0.16)');
    } else {
      g.addColorStop(0, i % 3 === 0 ? 'rgba(84, 152, 98, 0.22)' : 'rgba(42, 94, 72, 0.18)');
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
  drawBiomeTint(50, 50, 18, 'rgba(108, 194, 128, 0.24)');
  drawBiomeTint(BARON_PIT.x, BARON_PIT.y, 14, 'rgba(131, 39, 252, 0.26)');
  drawBiomeTint(DRAGON_PIT.x, DRAGON_PIT.y, 14, 'rgba(233, 168, 56, 0.26)');
  drawBiomeTint(BLUE_SENTINEL.x, BLUE_SENTINEL.y, 11, 'rgba(56, 189, 248, 0.24)');
  drawBiomeTint(RED_BRAMBLEBACK.x, RED_BRAMBLEBACK.y, 11, 'rgba(234, 110, 83, 0.24)');

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokePath = (
    pts: ReadonlyArray<readonly [number, number]>,
    width: number,
    color: string,
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px * s, py * s);
      else ctx.lineTo(px * s, py * s);
    });
    ctx.stroke();
  };

  strokePath(
    [
      [18, 72],
      [25, 63],
      [32, 56],
      [39, 50],
      [29, 38],
      [27, 25],
    ],
    4.6,
    'rgba(156, 134, 96, 0.5)',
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
    4.6,
    'rgba(164, 128, 88, 0.5)',
  );

  ctx.save();
  ctx.strokeStyle = 'rgba(182, 166, 122, 0.65)';
  ctx.lineWidth = 14.5 * s;
  ctx.beginPath();
  ctx.moveTo(10 * s, 10 * s);
  ctx.lineTo(90 * s, 90 * s);
  ctx.stroke();

  ctx.strokeStyle = '#1f4e63';
  ctx.lineWidth = 10.6 * s;
  ctx.beginPath();
  ctx.moveTo(10 * s, 10 * s);
  ctx.lineTo(90 * s, 90 * s);
  ctx.stroke();

  ctx.strokeStyle = '#1b6478';
  ctx.lineWidth = 7.4 * s;
  ctx.beginPath();
  ctx.moveTo(10 * s, 10 * s);
  ctx.lineTo(90 * s, 90 * s);
  ctx.stroke();
  ctx.restore();

  const drawLane = (pts: ReadonlyArray<readonly [number, number]>, width: number) => {
    strokePath(pts, width + 2.4, '#6b6456');
    strokePath(pts, width + 0.9, '#9f947c');
    strokePath(pts, width - 0.2, '#cbc1a8');
    strokePath(pts, width - 2.6, 'rgba(232, 224, 202, 0.55)');
  };

  drawLane(
    [
      [10, 74],
      [10, 18],
      [14, 11],
      [22, 10],
      [74, 10],
    ],
    6.2,
  );
  drawLane(
    [
      [26, 90],
      [82, 90],
      [89, 86],
      [90, 78],
      [90, 26],
    ],
    6.2,
  );
  drawLane(
    [
      [21, 79],
      [50, 50],
      [79, 21],
    ],
    6.6,
  );

  // Paving seams on Mid Lane
  ctx.strokeStyle = 'rgba(110, 102, 86, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const cx = (21 + 58 * t) * s;
    const cy = (79 - 58 * t) * s;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 22);
    ctx.lineTo(cx + 22, cy + 22);
    ctx.stroke();
  }

  const drawBasePlaza = (cx: number, cy: number, main: string, accent: string, glow: string) => {
    const px = cx * s;
    const py = cy * s;
    const g = ctx.createRadialGradient(px, py, 20, px, py, 22 * s);
    g.addColorStop(0, main);
    g.addColorStop(0.75, '#7c8491');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 22 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(px, py, 10.5 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 10.5 * s, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawBasePlaza(BLUE_NEXUS.x, BLUE_NEXUS.y, '#8d9eb8', '#1f3f7d', '#56eaff');
  drawBasePlaza(RED_NEXUS.x, RED_NEXUS.y, '#a48a86', '#752323', '#ff7b5c');

  // Mid Lane Hextech gold ring
  ctx.strokeStyle = 'rgba(200, 170, 110, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(50 * s, 50 * s, 4.4 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10, 200, 185, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(50 * s, 50 * s, 3.3 * s, 0, Math.PI * 2);
  ctx.stroke();

  const drawPitFloor = (cx: number, cy: number, rim: string, rune: string) => {
    const px = cx * s;
    const py = cy * s;
    const g = ctx.createRadialGradient(px, py, 6, px, py, 7.2 * s);
    g.addColorStop(0, rim);
    g.addColorStop(0.7, 'rgba(28, 32, 46, 0.74)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 7.2 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rune;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px, py, 4.4 * s, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawPitFloor(BARON_PIT.x, BARON_PIT.y, 'rgba(88, 28, 135, 0.85)', '#c084fc');
  drawPitFloor(DRAGON_PIT.x, DRAGON_PIT.y, 'rgba(154, 72, 24, 0.82)', '#fbbf24');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRiverWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#187c9b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const x = hash2(i * 5, 3) * size;
    const y = hash2(i * 11, 7) * size;
    const w = 16 + hash2(i * 13, 19) * 32;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(125, 232, 255, 0.35)' : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, w * 0.45, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 14);
  return tex;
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

  // === Terrain Mesh ===
  const terrainGeo = track(new THREE.PlaneGeometry(RIFT_SIZE, RIFT_SIZE, 128, 128));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    posAttr.setY(i, getRiftHeight(wx + HALF_RIFT, wz + HALF_RIFT));
  }
  terrainGeo.computeVertexNormals();

  const albedoTex = track(createRiftAlbedoTexture());
  const terrainMat = track(
    new THREE.MeshStandardMaterial({ map: albedoTex, roughness: 0.9, metalness: 0.04 }),
  );
  const groundMesh = new THREE.Mesh(terrainGeo, terrainMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Bedrock base skirt with Hextech gold trim frame
  const skirtGeo = track(new THREE.BoxGeometry(RIFT_SIZE + 2, 6, RIFT_SIZE + 2));
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.95, metalness: 0.15 }),
  );
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = -3.45;
  group.add(skirtMesh);

  const borderFrameGeo = track(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(RIFT_SIZE + 2.1, 0.35, RIFT_SIZE + 2.1)),
  );
  const borderFrameMat = track(
    new THREE.LineBasicMaterial({ color: 0xc8aa6e, transparent: true, opacity: 0.55 }),
  );
  const borderFrame = new THREE.LineSegments(borderFrameGeo, borderFrameMat);
  borderFrame.position.y = -0.35;
  group.add(borderFrame);

  // === Animated River Water ===
  const waterTex = track(createRiverWaterTexture());
  const waterGeo = track(new THREE.PlaneGeometry(11.5, 114, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x2ec4d6,
      transparent: true,
      opacity: 0.74,
      roughness: 0.18,
      metalness: 0.2,
      emissive: 0x0d4f66,
      emissiveIntensity: 0.38,
    }),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.y = Math.PI / 4;
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // === Shared Materials ===
  const stoneLightMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc2cbd6, roughness: 0.75, metalness: 0.1 }),
  );
  const stoneDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3f4a59, roughness: 0.85, metalness: 0.18 }),
  );
  const rockWallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x525d6b, roughness: 0.92, metalness: 0.06 }),
  );
  const goldTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc8aa6e, roughness: 0.32, metalness: 0.72 }),
  );
  const blueMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.58 }),
  );
  const redMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.58 }),
  );

  const blueCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x56eaff,
      emissive: 0x0ac8b9,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.25,
    }),
  );
  const redCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff8a65,
      emissive: 0xdc2626,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.25,
    }),
  );
  const voidCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0x8327fc,
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.3,
    }),
  );
  const dragonFlameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.2,
    }),
  );

  const rotatingCrystals: Array<{
    mesh: THREE.Object3D;
    baseY: number;
    phase: number;
    speed: number;
  }> = [];
  const spireBeams: Array<{ mat: THREE.MeshBasicMaterial; baseOpacity: number; phase: number }> =
    [];
  const runeRings: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  const crystalLights: THREE.PointLight[] = [];

  // === Nexus Builder with Glowing Energy Spire ===
  const buildNexus = (pos: { x: number; y: number }, team: 'blue' | 'red') => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const teamMat = team === 'blue' ? blueMetalMat : redMetalMat;
    const cryMat = team === 'blue' ? blueCrystalMat : redCrystalMat;
    const beamColor = team === 'blue' ? 0x0ac8b9 : 0xff6b4a;

    const base1 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.9, 4.5, 0.85, 8)),
      stoneDarkMat,
    );
    base1.position.y = 0.42;
    base1.castShadow = true;
    base1.receiveShadow = true;
    g.add(base1);

    const goldBand = new THREE.Mesh(track(new THREE.TorusGeometry(3.45, 0.14, 8, 24)), goldTrimMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = 0.92;
    g.add(goldBand);

    const base2 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.7, 3.2, 0.7, 8)), teamMat);
    base2.position.y = 1.1;
    base2.castShadow = true;
    g.add(base2);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 2.5, 0.75)), stoneLightMat);
      p.position.set(Math.cos(ang) * 2.55, 1.55, Math.sin(ang) * 2.55);
      p.rotation.y = -ang;
      p.castShadow = true;
      g.add(p);
    }

    const crystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.75, 0)), cryMat);
    crystal.scale.set(0.85, 1.5, 0.85);
    crystal.position.y = 4.35;
    crystal.castShadow = true;
    g.add(crystal);
    rotatingCrystals.push({
      mesh: crystal,
      baseY: 4.35,
      phase: team === 'blue' ? 0 : 1.7,
      speed: 0.9,
    });

    // Translucent Nexus energy spire beam
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: beamColor,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const beam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.95, 2.35, 14, 16, 1, true)),
      beamMat,
    );
    beam.position.y = 7.4;
    g.add(beam);
    spireBeams.push({ mat: beamMat, baseOpacity: 0.14, phase: team === 'blue' ? 0 : 2.1 });

    const light = new THREE.PointLight(beamColor, 20, 26);
    light.position.y = 5.6;
    g.add(light);
    crystalLights.push(light);

    group.add(g);
  };

  buildNexus(BLUE_NEXUS, 'blue');
  buildNexus(RED_NEXUS, 'red');

  // === Fountain Shrines ===
  const buildFountain = (pos: { x: number; y: number }, team: 'blue' | 'red') => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const pool = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.2, 3.6, 0.35, 16)),
      track(
        new THREE.MeshStandardMaterial({
          color: team === 'blue' ? 0x38bdf8 : 0xfb7185,
          emissive: team === 'blue' ? 0x0284c7 : 0xbe123c,
          emissiveIntensity: 0.95,
          roughness: 0.2,
        }),
      ),
    );
    pool.position.y = 0.18;
    g.add(pool);

    const obelisk = new THREE.Mesh(
      track(new THREE.ConeGeometry(1.0, 4.5, 4)),
      team === 'blue' ? blueMetalMat : redMetalMat,
    );
    obelisk.position.y = 2.4;
    obelisk.castShadow = true;
    g.add(obelisk);
    group.add(g);
  };
  buildFountain(BLUE_FOUNTAIN, 'blue');
  buildFountain(RED_FOUNTAIN, 'red');

  // === Inhibitors ===
  const inhibBaseGeo = track(new THREE.CylinderGeometry(1.5, 1.8, 0.65, 6));
  const inhibCryGeo = track(new THREE.OctahedronGeometry(0.9, 0));
  for (const inh of INHIBITOR_LOCATIONS) {
    const g = new THREE.Group();
    g.position.copy(toWorld3(inh.x, inh.y));
    const base = new THREE.Mesh(inhibBaseGeo, stoneDarkMat);
    base.position.y = 0.32;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const cry = new THREE.Mesh(inhibCryGeo, inh.team === 'blue' ? blueCrystalMat : redCrystalMat);
    cry.position.y = 1.9;
    cry.castShadow = true;
    g.add(cry);
    rotatingCrystals.push({ mesh: cry, baseY: 1.9, phase: (inh.x + inh.y) * 0.1, speed: 1.35 });
    group.add(g);
  }

  // === Turrets (14) ===
  const turBaseGeo = track(new THREE.CylinderGeometry(1.15, 1.55, 0.9, 8));
  const turPillarGeo = track(new THREE.CylinderGeometry(0.68, 0.92, 3.0, 8));
  const turCapGeo = track(new THREE.CylinderGeometry(1.1, 0.72, 0.55, 6));
  const turOrbGeo = track(new THREE.OctahedronGeometry(0.58, 1));
  for (const tur of TURRET_LOCATIONS) {
    const g = new THREE.Group();
    g.position.copy(toWorld3(tur.x, tur.y));
    const base = new THREE.Mesh(turBaseGeo, stoneDarkMat);
    base.position.y = 0.45;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const pillar = new THREE.Mesh(turPillarGeo, stoneLightMat);
    pillar.position.y = 2.15;
    pillar.castShadow = true;
    g.add(pillar);

    const cap = new THREE.Mesh(turCapGeo, tur.team === 'blue' ? blueMetalMat : redMetalMat);
    cap.position.y = 3.65;
    cap.castShadow = true;
    g.add(cap);

    const orb = new THREE.Mesh(turOrbGeo, tur.team === 'blue' ? blueCrystalMat : redCrystalMat);
    orb.position.y = 4.65;
    g.add(orb);
    rotatingCrystals.push({ mesh: orb, baseY: 4.65, phase: tur.x * 0.2, speed: 1.1 });

    group.add(g);
  }

  // === Baron Pit & Dragon Pit + Rotating Rune Rings ===
  const buildPit = (
    center: { x: number; y: number },
    openAngle: number,
    mat: THREE.Material,
    lightColor: number,
  ) => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(center.x, center.y));

    for (let i = 0; i < 11; i++) {
      const ang = openAngle + 0.85 + (i / 10) * (Math.PI * 2 - 1.7);
      const r = 6.2;
      const h = 2.8 + hash2(i * 7, center.x) * 1.9;
      const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.75, 0)), rockWallMat);
      rock.scale.set(1.15, h / 2.2, 1.0);
      rock.position.set(Math.cos(ang) * r, h * 0.42, Math.sin(ang) * r);
      rock.rotation.set(hash2(i, 3), ang, hash2(i, 9));
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    }

    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(3.4, 3.85, 6)),
      track(
        new THREE.MeshBasicMaterial({
          color: lightColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;
    g.add(ring);
    runeRings.push({ mesh: ring, speed: center === BARON_PIT ? 0.55 : -0.55 });

    const coreCrystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.1, 0)), mat);
    coreCrystal.scale.set(0.85, 1.6, 0.85);
    coreCrystal.position.y = 2.25;
    g.add(coreCrystal);
    rotatingCrystals.push({ mesh: coreCrystal, baseY: 2.25, phase: center.x * 0.1, speed: 1.2 });

    const light = new THREE.PointLight(lightColor, 16, 20);
    light.position.y = 3.5;
    g.add(light);
    crystalLights.push(light);
    group.add(g);
  };
  buildPit(BARON_PIT, Math.PI * 0.25, voidCrystalMat, 0xa855f7);
  buildPit(DRAGON_PIT, -Math.PI * 0.75, dragonFlameMat, 0xf97316);

  // === Buff Altars ===
  const buildBuffAltar = (pos: { x: number; y: number }, mat: THREE.Material, color: number) => {
    const g = new THREE.Group();
    g.position.copy(toWorld3(pos.x, pos.y));
    const plinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.75, 2.25, 0.52, 6)),
      stoneDarkMat,
    );
    plinth.position.y = 0.26;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const shard = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), mat);
    shard.scale.set(0.75, 1.45, 0.75);
    shard.position.y = 2.2;
    g.add(shard);
    rotatingCrystals.push({ mesh: shard, baseY: 2.2, phase: pos.x * 0.2, speed: 1.6 });

    const light = new THREE.PointLight(color, 12, 16);
    light.position.y = 2.9;
    g.add(light);
    crystalLights.push(light);
    group.add(g);
  };
  buildBuffAltar(BLUE_SENTINEL, blueCrystalMat, 0x0ac8b9);
  buildBuffAltar(RED_BRAMBLEBACK, dragonFlameMat, 0xfb923c);

  // === Jungle Divider Rock Formations ===
  for (const w of JUNGLE_WALLS) {
    const g = new THREE.Group();
    g.position.copy(toWorld3(w.x, w.y));
    for (let i = 0; i < 3; i++) {
      const t = (i / 2) * 2 - 1;
      const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.9, 0)), rockWallMat);
      const scaleY = 1.15 + hash2(w.x + i, w.y) * 0.65;
      rock.scale.set(w.rx * 0.42, scaleY, w.ry * 0.42);
      rock.position.set(t * w.rx * 0.45, scaleY * 0.65, t * w.ry * 0.22);
      rock.rotation.set(0.2 * i, i * 1.1, 0.1 * i);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    }
    group.add(g);
  }

  // === Instanced Stylized Trees ===
  const treePlacements: Array<{
    x: number;
    y: number;
    scale: number;
    kind: 'pine' | 'red' | 'blossom';
  }> = [];
  for (let i = 0; i < 160; i++) {
    const tx = 4 + hash2(i * 13, 101) * 92;
    const ty = 4 + hash2(i * 29, 203) * 92;
    const edge = Math.min(tx, ty, RIFT_SIZE - tx, RIFT_SIZE - ty);
    const inLaneTop = (tx < 14.5 && ty < 78) || (ty < 14.5 && tx < 78);
    const inLaneBot = (tx > 85.5 && ty > 22) || (ty > 85.5 && tx > 22);
    const inLaneMid = Math.abs(tx + ty - 100) * Math.SQRT1_2 < 7.0;
    const inRiver = Math.abs(tx - ty) * Math.SQRT1_2 < 7.8;
    const inBlueBase = Math.hypot(tx - 15, ty - 85) < 22;
    const inRedBase = Math.hypot(tx - 85, ty - 15) < 22;
    const inBaron = Math.hypot(tx - BARON_PIT.x, ty - BARON_PIT.y) < 10;
    const inDragon = Math.hypot(tx - DRAGON_PIT.x, ty - DRAGON_PIT.y) < 10;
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
      scale: 0.72 + hash2(i * 17, 307) * 0.58,
      kind: nearMid ? 'blossom' : tx < ty ? 'pine' : 'red',
    });
  }

  const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.36, 1.8, 6));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 }));
  const canopyConeGeo = track(new THREE.ConeGeometry(1.45, 3.0, 6));
  const canopyRoundGeo = track(new THREE.IcosahedronGeometry(1.35, 0));

  const pineMat = track(new THREE.MeshStandardMaterial({ color: 0x266341, roughness: 0.85 }));
  const redTreeMat = track(new THREE.MeshStandardMaterial({ color: 0x4f6b36, roughness: 0.85 }));
  const blossomMat = track(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.78 }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);
  trunksInst.castShadow = true;
  const dummy = new THREE.Object3D();

  const pineList = treePlacements.filter((t) => t.kind === 'pine');
  const redList = treePlacements.filter((t) => t.kind === 'red');
  const blossomList = treePlacements.filter((t) => t.kind === 'blossom');

  const pinesInst = new THREE.InstancedMesh(canopyConeGeo, pineMat, Math.max(1, pineList.length));
  pinesInst.castShadow = true;
  pinesInst.receiveShadow = true;

  const redsInst = new THREE.InstancedMesh(canopyConeGeo, redTreeMat, Math.max(1, redList.length));
  redsInst.castShadow = true;
  redsInst.receiveShadow = true;

  const blossomsInst = new THREE.InstancedMesh(
    canopyRoundGeo,
    blossomMat,
    Math.max(1, blossomList.length),
  );
  blossomsInst.castShadow = true;

  treePlacements.forEach((t, idx) => {
    const wp = toWorld3(t.x, t.y);
    dummy.position.set(wp.x, wp.y + 0.85 * t.scale, wp.z);
    dummy.scale.setScalar(t.scale);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);
  });
  pineList.forEach((t, idx) => {
    const wp = toWorld3(t.x, t.y);
    dummy.position.set(wp.x, wp.y + 2.8 * t.scale, wp.z);
    dummy.scale.setScalar(t.scale);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.updateMatrix();
    pinesInst.setMatrixAt(idx, dummy.matrix);
  });
  redList.forEach((t, idx) => {
    const wp = toWorld3(t.x, t.y);
    dummy.position.set(wp.x, wp.y + 2.75 * t.scale, wp.z);
    dummy.scale.setScalar(t.scale);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    redsInst.setMatrixAt(idx, dummy.matrix);
  });
  blossomList.forEach((t, idx) => {
    const wp = toWorld3(t.x, t.y);
    dummy.position.set(wp.x, wp.y + 2.6 * t.scale, wp.z);
    dummy.scale.set(t.scale * 1.08, t.scale * 0.92, t.scale * 1.08);
    dummy.rotation.set(0, idx * 1.4, 0);
    dummy.updateMatrix();
    blossomsInst.setMatrixAt(idx, dummy.matrix);
  });

  trunksInst.instanceMatrix.needsUpdate = true;
  pinesInst.instanceMatrix.needsUpdate = true;
  redsInst.instanceMatrix.needsUpdate = true;
  blossomsInst.instanceMatrix.needsUpdate = true;
  group.add(trunksInst);
  if (pineList.length > 0) group.add(pinesInst);
  if (redList.length > 0) group.add(redsInst);
  if (blossomList.length > 0) group.add(blossomsInst);

  // === Swaying LoL Brush ===
  const brushMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b8f4c,
      emissive: 0x14381d,
      emissiveIntensity: 0.25,
      roughness: 0.85,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const brushMeshes: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < BRUSH_CLUSTERS.length; i++) {
    const b = BRUSH_CLUSTERS[i]!;
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(b.w, 1.05, b.d)), brushMat);
    const wp = toWorld3(b.x, b.y);
    mesh.position.set(wp.x, wp.y + 0.45, wp.z);
    mesh.rotation.y = b.rot ?? 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    brushMeshes.push({ mesh, phase: i * 0.7 });
  }

  // === Ambient Mid-Lane Minion Clash Waves ===
  const minionGeo = track(new THREE.ConeGeometry(0.45, 1.05, 5));
  const blueMinions: Array<{ mesh: THREE.Mesh; offset: number }> = [];
  const redMinions: Array<{ mesh: THREE.Mesh; offset: number }> = [];
  for (let i = 0; i < 3; i++) {
    const bm = new THREE.Mesh(minionGeo, blueCrystalMat);
    bm.castShadow = true;
    group.add(bm);
    blueMinions.push({ mesh: bm, offset: i * 0.08 });

    const rm = new THREE.Mesh(minionGeo, redCrystalMat);
    rm.castShadow = true;
    group.add(rm);
    redMinions.push({ mesh: rm, offset: i * 0.08 });
  }

  // === Ambient Scuttle Crab ===
  const scuttle = new THREE.Group();
  const scuttleBody = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.65, 8, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.55 })),
  );
  scuttleBody.scale.set(1.2, 0.55, 0.9);
  scuttleBody.position.y = 0.25;
  scuttle.add(scuttleBody);
  const scuttleGlow = new THREE.Mesh(
    track(new THREE.RingGeometry(0.6, 0.95, 16)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x56eaff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      }),
    ),
  );
  scuttleGlow.rotation.x = -Math.PI / 2;
  scuttleGlow.position.y = 0.08;
  scuttle.add(scuttleGlow);
  group.add(scuttle);

  // === GPU Floating Ambient Particles ===
  const particleCount = 150;
  const pPos = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  const colorObj = new THREE.Color();
  for (let i = 0; i < particleCount; i++) {
    const px = 8 + hash2(i * 19, 11) * 84;
    const py = 8 + hash2(i * 23, 29) * 84;
    const wp = toWorld3(px, py);
    pPos[i * 3] = wp.x;
    pPos[i * 3 + 1] = wp.y + 1.4 + hash2(i, 41) * 4.5;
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
      size: 0.78,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const setAtmosphere = (mode: 'day' | 'dusk') => {
    const isDusk = mode === 'dusk';
    blueCrystalMat.emissiveIntensity = isDusk ? 2.2 : 1.35;
    redCrystalMat.emissiveIntensity = isDusk ? 2.2 : 1.35;
    voidCrystalMat.emissiveIntensity = isDusk ? 2.4 : 1.5;
    dragonFlameMat.emissiveIntensity = isDusk ? 2.4 : 1.5;
    pMat.opacity = isDusk ? 0.95 : 0.72;
    waterMat.emissiveIntensity = isDusk ? 0.65 : 0.35;
    for (const l of crystalLights) {
      l.intensity = isDusk ? 28 : 16;
    }
    for (const sb of spireBeams) {
      sb.baseOpacity = isDusk ? 0.24 : 0.13;
    }
  };

  const update = (timeSec: number, dt: number) => {
    waterTex.offset.y -= dt * 0.28;

    for (const c of rotatingCrystals) {
      c.mesh.rotation.y += dt * c.speed;
      c.mesh.position.y = c.baseY + Math.sin(timeSec * 2.2 + c.phase) * 0.22;
    }
    for (const sb of spireBeams) {
      sb.mat.opacity = sb.baseOpacity * (0.85 + Math.sin(timeSec * 2.0 + sb.phase) * 0.18);
    }
    for (const rr of runeRings) {
      rr.mesh.rotation.z += dt * rr.speed;
    }
    for (const b of brushMeshes) {
      b.mesh.rotation.z = Math.sin(timeSec * 1.9 + b.phase) * 0.035;
    }

    // Ambient Mid-Lane Minion wave marching towards center
    const waveT = (timeSec * 0.09) % 1;
    blueMinions.forEach((m, idx) => {
      const p = clamp01(waveT - m.offset);
      const x = 25 + p * 21;
      const y = 75 - p * 21;
      const wp = toWorld3(x, y);
      m.mesh.position.set(wp.x, wp.y + 0.65 + Math.abs(Math.sin(timeSec * 6 + idx)) * 0.2, wp.z);
    });
    redMinions.forEach((m, idx) => {
      const p = clamp01(waveT - m.offset);
      const x = 75 - p * 21;
      const y = 25 + p * 21;
      const wp = toWorld3(x, y);
      m.mesh.position.set(
        wp.x,
        wp.y + 0.65 + Math.abs(Math.sin(timeSec * 6 + idx + 1)) * 0.2,
        wp.z,
      );
    });

    const scuttleT = (Math.sin(timeSec * 0.22) + 1) * 0.5;
    const sx = 32 + scuttleT * 36;
    scuttle.position.set(sx - HALF_RIFT, WATER_LEVEL + 0.05, sx - HALF_RIFT);
    scuttle.rotation.y = Math.cos(timeSec * 0.22) >= 0 ? Math.PI * 0.25 : -Math.PI * 0.75;

    particles.position.y = Math.sin(timeSec * 0.8) * 0.35;
  };

  return {
    group,
    groundMesh,
    update,
    setAtmosphere,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface ChampionRig3D {
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  selectionRing: THREE.Mesh;
  orbitPips: THREE.Group;
  setFrame: (frameIdx: number) => void;
  setFacing: (facing: number) => void;
  setSelected: (selected: boolean) => void;
  dispose: () => void;
}

export function createChampionRig3D(baseTexture: THREE.Texture, accentHex: string): ChampionRig3D {
  const group = new THREE.Group();
  const tex = baseTexture.clone();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / 6, 1);
  tex.offset.set(0, 0);
  tex.needsUpdate = true;

  const shadowGeo = new THREE.CircleGeometry(1.65, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b1220,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.06;
  group.add(shadow);

  const ringGeo = new THREE.RingGeometry(1.45, 1.72, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const accentRing = new THREE.Mesh(ringGeo, ringMat);
  accentRing.position.y = 0.08;
  group.add(accentRing);

  const selGeo = new THREE.RingGeometry(1.9, 2.32, 32);
  selGeo.rotateX(-Math.PI / 2);
  const selMat = new THREE.MeshBasicMaterial({
    color: 0xc8aa6e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  });
  const selectionRing = new THREE.Mesh(selGeo, selMat);
  selectionRing.position.y = 0.1;
  selectionRing.visible = false;
  group.add(selectionRing);

  const orbitPips = new THREE.Group();
  const pipGeo = new THREE.SphereGeometry(0.18, 6, 6);
  const pipMat = new THREE.MeshBasicMaterial({ color: 0x56eaff });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(Math.cos(ang) * 2.15, 0.25, Math.sin(ang) * 2.15);
    orbitPips.add(pip);
  }
  orbitPips.visible = false;
  group.add(orbitPips);

  const spriteGeo = new THREE.PlaneGeometry(4.6, 4.6);
  spriteGeo.translate(0, 2.3, 0);
  const spriteMat = new THREE.MeshBasicMaterial({
    map: tex,
    alphaTest: 0.35,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const spriteMesh = new THREE.Mesh(spriteGeo, spriteMat);
  group.add(spriteMesh);

  const hitGeo = new THREE.CylinderGeometry(1.9, 1.9, 4.6, 8);
  hitGeo.translate(0, 2.3, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  group.add(hitMesh);

  let currentFrame = -1;
  return {
    group,
    spriteMesh,
    hitMesh,
    selectionRing,
    orbitPips,
    setFrame: (idx: number) => {
      if (idx === currentFrame) return;
      currentFrame = idx;
      tex.offset.x = (idx % 6) / 6;
    },
    setFacing: (facing: number) => {
      spriteMesh.scale.x = (facing < 0 ? -1 : 1) * Math.abs(spriteMesh.scale.x);
    },
    setSelected: (selected: boolean) => {
      selectionRing.visible = selected;
      orbitPips.visible = selected;
    },
    dispose: () => {
      tex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      selGeo.dispose();
      selMat.dispose();
      pipGeo.dispose();
      pipMat.dispose();
      spriteGeo.dispose();
      spriteMat.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
  };
}

export interface JungleMonsterRig3D {
  group: THREE.Group;
  setHitFlash: (amount: number) => void;
  dispose: () => void;
}

export function createJungleMonster3D(kind: 0 | 1 | 2 | 3): JungleMonsterRig3D {
  const group = new THREE.Group();
  const bodyColor =
    kind === 0 ? 0x3b82f6 : kind === 1 ? 0xdc2626 : kind === 2 ? 0x6d28d9 : 0x10b981;
  const emissiveColor =
    kind === 0 ? 0x38bdf8 : kind === 1 ? 0xf97316 : kind === 2 ? 0xc084fc : 0xfde047;

  const bodyGeo =
    kind === 0
      ? new THREE.DodecahedronGeometry(1.15, 0)
      : kind === 1
        ? new THREE.BoxGeometry(1.6, 1.9, 1.3)
        : kind === 2
          ? new THREE.OctahedronGeometry(1.05, 0)
          : new THREE.ConeGeometry(0.95, 2.0, 6);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    emissive: emissiveColor,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    metalness: 0.2,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.25;
  body.castShadow = true;
  group.add(body);

  const eyeGeo = new THREE.SphereGeometry(0.22, 6, 6);
  const eyeMat = new THREE.MeshBasicMaterial({ color: emissiveColor });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.35, 1.48, 0.85);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.35, 1.48, 0.85);
  group.add(eyeL, eyeR);

  const shadowGeo = new THREE.CircleGeometry(1.1, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b1220,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.05;
  group.add(shadow);

  return {
    group,
    setHitFlash: (amount: number) => {
      bodyMat.emissiveIntensity = 0.25 + clamp01(amount) * 2.1;
    },
    dispose: () => {
      bodyGeo.dispose();
      bodyMat.dispose();
      eyeGeo.dispose();
      eyeMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}

export function createSlashArc3D(colorHex: string): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.RingGeometry(1.1, 2.0, 14, 1, -0.9, 1.8);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

export function createMovePingMesh(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.RingGeometry(0.42, 0.78, 24);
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
  const size = 200;
  const s = size / RIFT_SIZE;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0e1b18';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#152e27';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#281f20';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1a6880';
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.moveTo(8 * s, 8 * s);
  ctx.lineTo(92 * s, 92 * s);
  ctx.stroke();

  ctx.strokeStyle = '#a89f8b';
  ctx.lineWidth = 4.2 * s;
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

  ctx.fillStyle = '#a855f7';
  ctx.beginPath();
  ctx.arc(BARON_PIT.x * s, BARON_PIT.y * s, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(DRAGON_PIT.x * s, DRAGON_PIT.y * s, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0ac8b9';
  ctx.beginPath();
  ctx.arc(BLUE_NEXUS.x * s, BLUE_NEXUS.y * s, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(RED_NEXUS.x * s, RED_NEXUS.y * s, 6, 0, Math.PI * 2);
  ctx.fill();

  for (const tur of TURRET_LOCATIONS) {
    ctx.fillStyle = tur.team === 'blue' ? '#38bdf8' : '#f87171';
    ctx.fillRect(tur.x * s - 1.5, tur.y * s - 1.5, 3, 3);
  }

  return c;
}
