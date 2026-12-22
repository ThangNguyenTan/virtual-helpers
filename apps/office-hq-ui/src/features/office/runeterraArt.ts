import {
  RUNETERRA_REGIONS,
  type RuneterraRegionDef,
  type RuneterraRegionId,
} from '../../store/hqStore.js';

export const TILE = 16;
export const MAP_W = 128;
export const MAP_H = 80;
export const WORLD_SCALE = 2;

export const REGION_PLAQUE_ANCHORS: Record<RuneterraRegionId, { x: number; y: number }> = {
  demacia: { x: 22 * TILE, y: 20 * TILE - 11 * TILE },
  icathia: { x: 62 * TILE, y: 16 * TILE - 10 * TILE },
  noxus: { x: 103 * TILE - 40, y: 20 * TILE - 10 * TILE },
  shurima: { x: 34 * TILE, y: 55 * TILE - 9 * TILE },
  ionia: { x: 70 * TILE, y: 52 * TILE - 9 * TILE },
  shadowisles: { x: 105 * TILE, y: 56 * TILE - 9 * TILE },
};

export const SEA_LANES: ReadonlyArray<readonly [RuneterraRegionId, RuneterraRegionId]> = [
  ['demacia', 'icathia'],
  ['icathia', 'noxus'],
  ['demacia', 'shurima'],
  ['shurima', 'ionia'],
  ['ionia', 'shadowisles'],
  ['icathia', 'ionia'],
  ['noxus', 'shadowisles'],
];

export const REGION_OFFSETS: Record<RuneterraRegionId, ReadonlyArray<readonly [number, number]>> = {
  demacia: [[-12, -6], [-13, 3], [8, -7], [11, -1], [10, 6], [-8, 8]],
  ionia: [[-13, -4], [-11, 5], [-4, -8], [3, -8], [12, -2], [11, 7]],
  noxus: [[-12, 5], [-8, 8], [9, -6], [12, -1], [10, 7], [-1, -8]],
  shurima: [[-10, 2], [-9, 6], [-3, 6], [-12, -6], [12, 5], [1, -7]],
  icathia: [[-12, 4], [-9, 8], [8, -6], [11, 1], [8, 7], [-6, -8]],
  shadowisles: [[-12, 1], [-10, 6], [-5, 8], [10, -7], [12, 0], [-1, -8]],
};

export interface RegionTree {
  tx: number;
  ty: number;
  reg: RuneterraRegionDef;
}

/** Deterministic 2D integer hash returning [0, 1). */
function hash2(x: number, y: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** 2x2 ordered Bayer dithering threshold in {0, 0.25, 0.5, 0.75}. */
function bayer2(x: number, y: number): number {
  const bx = ((x % 2) + 2) % 2;
  const by = ((y % 2) + 2) % 2;
  if (bx === 0 && by === 0) return 0;
  if (bx === 1 && by === 1) return 0.25;
  if (bx === 1 && by === 0) return 0.5;
  return 0.75;
}

function computeRegionShape(reg: RuneterraRegionDef, tx: number, ty: number): number {
  const nx = (tx - reg.cx) / reg.rx;
  const ny = (ty - reg.cy) / reg.ry;
  const ang = Math.atan2(ny, nx);

  if (reg.id === 'demacia') {
    const shieldW = ny < 0.15 ? 1.0 : Math.max(0.32, 1.0 - (ny - 0.15) * 0.72);
    const box = Math.max(Math.abs(nx / shieldW) * 0.92, Math.abs(ny) * 0.96);
    return box * 0.65 + ((nx / shieldW) ** 2 + ny ** 2) * 0.35 + Math.sin(tx * 0.45) * 0.025;
  }
  if (reg.id === 'icathia') {
    const shard = Math.sin(ang * 5 + 0.6) * 0.13 + Math.cos(tx * 0.48 - ty * 0.36) * 0.07;
    return nx * nx + ny * ny + shard;
  }
  if (reg.id === 'noxus') {
    const facet = Math.max(
      Math.abs(nx) * 0.92 + Math.abs(ny) * 0.34,
      Math.abs(ny) * 0.95 + Math.abs(nx) * 0.28,
    );
    const spurs = Math.sin(ang * 6) * 0.07 + Math.cos(tx * 0.52 + ty * 0.44) * 0.05;
    return facet + spurs;
  }
  if (reg.id === 'shurima') {
    const bayIndent = nx < -0.12 && ny > 0.18 ? 0.48 : 0;
    const dune = Math.sin(tx * 0.24 + ty * 0.16) * 0.07;
    return nx * nx * 0.94 + ny * ny + bayIndent + dune;
  }
  if (reg.id === 'ionia') {
    const pinch = Math.exp(-nx * nx * 10) * 0.16;
    const organic = Math.sin(ang * 3 + 0.4) * 0.06 + Math.cos(tx * 0.31 - ty * 0.29) * 0.05;
    return nx * nx * 0.88 + ny * ny + pinch + organic;
  }
  // shadowisles
  const cove = nx > 0.18 && ny > -0.35 && ny < 0.48 ? 0.65 : 0;
  const spikes = Math.sin(ang * 7) * 0.12 + Math.cos(tx * 0.55 + ty * 0.41) * 0.06;
  return nx * nx + ny * ny + cove + spikes;
}

const regionGrid: Array<RuneterraRegionDef | null> = new Array(MAP_W * MAP_H).fill(null);
for (let ty = 0; ty < MAP_H; ty++) {
  for (let tx = 0; tx < MAP_W; tx++) {
    let best: RuneterraRegionDef | null = null;
    let bestScore = 999;
    for (const reg of RUNETERRA_REGIONS) {
      const d = computeRegionShape(reg, tx, ty);
      if (d <= 1.0 && d < bestScore) {
        bestScore = d;
        best = reg;
      }
    }
    regionGrid[ty * MAP_W + tx] = best;
  }
}

export function regionAt(tx: number, ty: number): RuneterraRegionDef | null {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
  return regionGrid[ty * MAP_W + tx] ?? null;
}

export const isEdgeTile = new Uint8Array(MAP_W * MAP_H);
for (let ty = 0; ty < MAP_H; ty++) {
  for (let tx = 0; tx < MAP_W; tx++) {
    const reg = regionAt(tx, ty);
    if (!reg) continue;
    if (
      regionAt(tx - 1, ty) !== reg ||
      regionAt(tx + 1, ty) !== reg ||
      regionAt(tx, ty - 1) !== reg ||
      regionAt(tx, ty + 1) !== reg
    ) {
      isEdgeTile[ty * MAP_W + tx] = 1;
    }
  }
}

// Compute BFS distance (0 = land, 1..5 = ocean depth rings) and nearest region for coastal tinting
const distToLand = new Uint8Array(MAP_W * MAP_H).fill(6);
const nearestRegionGrid: Array<RuneterraRegionDef | null> = new Array(MAP_W * MAP_H).fill(null);
{
  const qx: number[] = [];
  const qy: number[] = [];
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const reg = regionAt(tx, ty);
      if (reg) {
        const idx = ty * MAP_W + tx;
        distToLand[idx] = 0;
        nearestRegionGrid[idx] = reg;
        qx.push(tx);
        qy.push(ty);
      }
    }
  }
  let head = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  while (head < qx.length) {
    const cx = qx[head]!;
    const cy = qy[head]!;
    head++;
    const cd = distToLand[cy * MAP_W + cx]!;
    if (cd >= 5) continue;
    const creg = nearestRegionGrid[cy * MAP_W + cx];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const nidx = ny * MAP_W + nx;
      if (distToLand[nidx]! > cd + 1) {
        distToLand[nidx] = cd + 1;
        nearestRegionGrid[nidx] = creg ?? null;
        qx.push(nx);
        qy.push(ny);
      }
    }
  }
}

export function isWalkable(tx: number, ty: number): boolean {
  const reg = regionAt(tx, ty);
  if (!reg) return false;
  if (isEdgeTile[ty * MAP_W + tx] === 1) return false;
  const dx = tx - reg.cx;
  const dy = ty - reg.cy;
  if (reg.id === 'icathia') {
    const onBridge = Math.abs(dy - 2) <= 1 && Math.abs(dx) <= 4;
    if (!onBridge && Math.abs(dx * 0.65 + dy * 0.75) <= 1.45) return false;
  } else if (reg.id === 'noxus') {
    const lavaCenter = -dx * 0.55 + Math.sin(tx * 0.35) * 1.4;
    const onIronBridge = Math.abs(dx) <= 2 && Math.abs(dy) <= 1;
    if (!onIronBridge && Math.abs(dy - lavaCenter) <= 1.25) return false;
  } else if (reg.id === 'shurima') {
    if (((dx + 6) ** 2) / 22 + ((dy - 3.5) ** 2) / 10 <= 1.0) return false;
  } else if (reg.id === 'ionia') {
    const riverX = Math.sin(dy * 0.42) * 1.4;
    const onBridge = Math.abs(dy - 2) <= 1 && Math.abs(dx) <= 2;
    if (!onBridge && Math.abs(dx - riverX) <= 1.25) return false;
  }
  return true;
}

export function hitRegionLandmark(tx: number, ty: number): RuneterraRegionDef | null {
  const reg = regionAt(tx, ty);
  if (!reg || !reg.view) return null;
  const dx = tx - reg.cx;
  const dy = ty - reg.cy;
  if (reg.id === 'demacia' && dx >= -5 && dx <= 5 && dy >= -9 && dy <= -1) return reg;
  if (reg.id === 'shurima' && dx >= 2 && dx <= 11 && dy >= -8 && dy <= 0) return reg;
  if (reg.id === 'noxus' && dx >= -11 && dx <= -1 && dy >= -9 && dy <= -1) return reg;
  if (reg.id === 'icathia' && dx >= -4 && dx <= 4 && dy >= -9 && dy <= -2) return reg;
  if (reg.id === 'shadowisles' && dx >= 1 && dx <= 10 && dy >= -8 && dy <= 0) return reg;
  return null;
}

export const REGION_TREES: RegionTree[] = [];
for (const reg of RUNETERRA_REGIONS) {
  const offsets = REGION_OFFSETS[reg.id] ?? [];
  for (const [ox, oy] of offsets) {
    const tx = reg.cx + ox;
    const ty = reg.cy + oy;
    if (regionAt(tx, ty) === reg) {
      REGION_TREES.push({ tx, ty, reg });
    }
  }
}

const CLIFF_PALETTE: Record<RuneterraRegionId, { top: string; mid: string; dark: string; rim: string }> = {
  demacia: { top: '#e2e8f0', mid: '#94a3b8', dark: '#365481', rim: '#ffffff' },
  icathia: { top: '#9d7fc4', mid: '#6d4fa1', dark: '#3d2861', rim: '#d8b4fe' },
  noxus: { top: '#7c524f', mid: '#563432', dark: '#2d1a19', rim: '#ea6e53' },
  shurima: { top: '#f7dfa0', mid: '#d1a752', dark: '#8c6b2a', rim: '#fef08a' },
  ionia: { top: '#e0c7a2', mid: '#a88c66', dark: '#5e4b34', rim: '#fbcfe8' },
  shadowisles: { top: '#52807a', mid: '#325450', dark: '#1b2a41', rim: '#67e97b' },
};

function drawCompassRose(c: CanvasRenderingContext2D, cx: number, cy: number) {
  c.save();
  c.translate(cx, cy);
  const f = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  c.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, 26, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(254, 240, 138, 0.38)';
  c.beginPath();
  c.arc(0, 0, 19, 0, Math.PI * 2);
  c.stroke();

  // Diagonal minor points
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    for (let i = 4; i <= 14; i += 2) {
      f(dx * i - 1, dy * i - 1, 2, 2, 'rgba(255, 255, 255, 0.36)');
    }
  }
  // Cardinal points
  f(-1, -24, 2, 48, 'rgba(254, 240, 138, 0.65)');
  f(-24, -1, 48, 2, 'rgba(255, 255, 255, 0.5)');
  f(-3, -27, 6, 6, '#facc15');
  f(-2, -2, 4, 4, '#56eaff');
  c.fillStyle = '#fef08a';
  c.font = 'bold 9px Oswald, "Roboto Condensed", sans-serif';
  c.textAlign = 'center';
  c.fillText('N', 0, -31);
  c.fillStyle = 'rgba(255, 255, 255, 0.72)';
  c.fillText('S', 0, 38);
  c.fillText('E', 35, 3);
  c.fillText('W', -35, 3);
  c.restore();
}

export function buildWorldCache(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = MAP_W * TILE * WORLD_SCALE;
  off.height = MAP_H * TILE * WORLD_SCALE;
  const c = off.getContext('2d', { alpha: false });
  if (!c) return off;
  const ctx2d = c;
  ctx2d.scale(WORLD_SCALE, WORLD_SCALE);
  ctx2d.imageSmoothingEnabled = true;
  ctx2d.imageSmoothingQuality = 'high';

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx2d.fillStyle = color;
    ctx2d.fillRect(x, y, w, h);
  };

  // Base bright sunlit WorkAdventure Azure Ocean gradient
  const oceanGrad = ctx2d.createLinearGradient(0, 0, MAP_W * TILE, MAP_H * TILE);
  oceanGrad.addColorStop(0, '#2d8fe0');
  oceanGrad.addColorStop(0.5, '#1f75c2');
  oceanGrad.addColorStop(1, '#185da6');
  ctx2d.fillStyle = oceanGrad;
  ctx2d.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);

  // Soft radial turquoise coastal shelf halos around each island
  for (const reg of RUNETERRA_REGIONS) {
    const rxPx = (reg.rx + 4.8) * TILE;
    const ryPx = (reg.ry + 4.8) * TILE;
    const rMax = Math.max(rxPx, ryPx);
    ctx2d.save();
    ctx2d.translate(reg.cx * TILE, reg.cy * TILE);
    ctx2d.scale(rxPx / rMax, ryPx / rMax);
    const halo = ctx2d.createRadialGradient(0, 0, rMax * 0.45, 0, 0, rMax);
    const shelfCol =
      reg.id === 'shadowisles'
        ? 'rgba(103, 233, 123, 0.34)'
        : reg.id === 'noxus'
          ? 'rgba(234, 110, 83, 0.28)'
          : reg.id === 'icathia'
            ? 'rgba(168, 85, 247, 0.32)'
            : 'rgba(86, 234, 255, 0.36)';
    halo.addColorStop(0, shelfCol);
    halo.addColorStop(1, 'rgba(31, 117, 194, 0)');
    ctx2d.fillStyle = halo;
    ctx2d.beginPath();
    ctx2d.arc(0, 0, rMax, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();
  }

  // 1. Ocean bathymetry & rich 16x16 biome terrain tiles
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const px = tx * TILE;
      const py = ty * TILE;
      const reg = regionAt(tx, ty);
      const hVal = hash2(tx, ty);

      if (!reg) {
        const dist = distToLand[ty * MAP_W + tx] ?? 6;
        // Bright sunlit wave sparkles & bubbly white coastal sea-foam
        if (dist >= 3 && (tx * 19 + ty * 37) % 31 === 0) {
          ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx2d.lineWidth = 1.0;
          ctx2d.beginPath();
          ctx2d.arc(px + 8, py + 9, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx2d.stroke();
        }
        if (dist === 1) {
          const nLand = regionAt(tx, ty - 1);
          const sLand = regionAt(tx, ty + 1);
          const wLand = regionAt(tx - 1, ty);
          const eLand = regionAt(tx + 1, ty);
          if (nLand) {
            fill(px, py, TILE, 3, 'rgba(27, 42, 65, 0.28)');
            fill(px + 1, py + 3.5, TILE - 2, 1.8, 'rgba(255, 255, 255, 0.65)');
          }
          if (sLand && hVal > 0.2) fill(px + 2, py + 13.5, 12, 1.8, 'rgba(255, 255, 255, 0.6)');
          if (wLand && hVal > 0.2) fill(px + 1, py + 3, 1.8, 10, 'rgba(255, 255, 255, 0.55)');
          if (eLand && hVal > 0.2) fill(px + 13.2, py + 3, 1.8, 10, 'rgba(255, 255, 255, 0.55)');
        }
        continue;
      }

      const edge = isEdgeTile[ty * MAP_W + tx] === 1;
      const dx = tx - reg.cx;
      const dy = ty - reg.cy;

      if (edge) {
        const sOpen = regionAt(tx, ty + 1) === null;
        const nOpen = regionAt(tx, ty - 1) === null;
        const cliff = CLIFF_PALETTE[reg.id];
        fill(px, py, TILE, TILE, reg.shore);
        fill(px + 2, py + 2, TILE - 4, TILE - 4, reg.grassB);
        if (hVal > 0.55) {
          fill(px + 4, py + 5, 3, 2, reg.grassA);
        }
        if (nOpen) {
          fill(px, py, TILE, 1, '#1b2a41');
          fill(px, py + 1, TILE, 1, cliff.rim);
        }
        if (sOpen) {
          // 3/4 elevated coastal drop-edge with #1b2a41 outline
          fill(px, py + 9, TILE, 1, cliff.top);
          fill(px, py + 10, TILE, 3, cliff.mid);
          fill(px, py + 13, TILE, 2, cliff.dark);
          fill(px, py + 15, TILE, 1, '#1b2a41');
          if (hVal > 0.4) fill(px + 4, py + 11, 2, 3, cliff.dark);
          if (hVal < 0.6) fill(px + 11, py + 10, 2, 2, cliff.top);
        }
      } else if (reg.id === 'demacia') {
        const inCourt = Math.abs(dx) <= 6 && dy >= 0 && dy <= 7;
        const onPath =
          (Math.abs(dx) <= 1 && dy >= -2 && dy <= 9) ||
          (Math.abs(dy - 4) <= 1 && Math.abs(dx) <= 9);
        const isFountain = Math.abs(dx) <= 1 && Math.abs(dy - 2) <= 1;
        const isSunburst = inCourt && (Math.abs(dx) === Math.abs(dy - 4) || dx === 0 || dy === 4);
        if (isFountain) {
          fill(px, py, TILE, TILE, '#94a3b8');
          fill(px + 1, py + 1, TILE - 2, TILE - 2, '#e2e8f0');
          fill(px + 3, py + 3, TILE - 6, TILE - 6, '#0284c7');
          fill(px + 4, py + 4, TILE - 8, TILE - 8, '#38bdf8');
          if (dx === 0 && dy === 2) {
            fill(px + 4, py + 4, 8, 8, '#f8fafc');
            fill(px + 6, py + 6, 4, 4, '#7dd3fc');
          }
        } else if (inCourt || onPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, isSunburst ? '#eab308' : '#dbe3ee');
          fill(px + 1, py + 1, TILE - 2, 2, isSunburst ? '#fde047' : '#f1f5f9');
          fill(px + 7, py + 1, 1, TILE - 2, 'rgba(148, 163, 184, 0.35)');
        } else {
          fill(px, py, TILE, TILE, hVal > 0.45 ? reg.grassA : reg.grassB);
          if (hVal > 0.65) {
            fill(px + 3, py + 5, 2, 3, '#4c8657');
            fill(px + 10, py + 9, 2, 2, '#284c30');
          }
          if ((tx * 17 + ty * 31) % 23 === 3) {
            fill(px + 5, py + 6, 2, 2, '#fde047');
            fill(px + 9, py + 10, 2, 2, '#f8fafc');
          }
        }
      } else if (reg.id === 'icathia') {
        const chasmDiag = dx * 0.65 + dy * 0.75;
        const onBridge = Math.abs(dy - 2) <= 1 && Math.abs(dx) <= 4;
        const inChasm = !onBridge && Math.abs(chasmDiag) <= 1.45;
        const inCrater = !inChasm && (dx + 4) ** 2 + (dy - 4) ** 2 <= 7;
        if (inChasm) {
          fill(px, py, TILE, TILE, '#0f051f');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#2e1065');
          if ((tx + ty) % 2 === 0) fill(px + 4, py + 5, 8, 4, '#7e22ce');
          if (hVal > 0.45) fill(px + 6, py + 6, 4, 2, '#d8b4fe');
        } else if (onBridge || inCrater) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          fill(px + 2, py + 2, TILE - 4, 2, '#9a80ab');
          if (onBridge && (dy === 1 || dy === 3)) {
            fill(px, py + 1, TILE, 2, '#a855f7');
            fill(px + 6, py + 1, 4, 2, '#e9d5ff');
          }
        } else {
          fill(px, py, TILE, TILE, hVal > 0.48 ? reg.grassA : reg.grassB);
          if (hVal > 0.7) fill(px + 3, py + 10, 4, 2, '#241a2b');
          if ((tx * 13 + ty * 7) % 27 === 0) {
            fill(px + 3, py + 5, 10, 3, '#581c87');
            fill(px + 5, py + 6, 6, 1, '#e9d5fe');
          }
        }
      } else if (reg.id === 'noxus') {
        const lavaCenter = -dx * 0.55 + Math.sin(tx * 0.35) * 1.4;
        const onIronBridge = Math.abs(dx) <= 2 && Math.abs(dy) <= 1;
        const inLava = !onIronBridge && Math.abs(dy - lavaCenter) <= 1.25;
        const onRoad =
          (Math.abs(dy - 2) <= 1 && dx >= -7 && dx <= 2) ||
          (Math.abs(dx - 4) <= 1 && dy >= -5 && dy <= 3);
        if (inLava) {
          fill(px, py, TILE, TILE, '#5c190b');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#dc2626');
          fill(px + 3, py + 4, TILE - 6, TILE - 7, '#f97316');
          if ((tx + ty) % 3 === 0) fill(px + 5, py + 6, 6, 3, '#fde047');
        } else if (onIronBridge) {
          fill(px, py, TILE, TILE, '#09090b');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#3f3f46');
          fill(px + 2, py + 4, TILE - 4, 2, '#52525b');
          fill(px + 2, py + 1, TILE - 4, 2, '#dc2626');
          fill(px + 3, py + 12, 2, 2, '#a1a1aa');
          fill(px + 11, py + 12, 2, 2, '#a1a1aa');
        } else if (onRoad) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          fill(px + 2, py + 2, 5, 5, '#64646e');
          fill(px + 9, py + 8, 5, 5, '#3f3f46');
        } else {
          fill(px, py, TILE, TILE, hVal > 0.45 ? reg.grassA : reg.grassB);
          if (hVal > 0.72) fill(px + 4, py + 4, 4, 2, '#241414');
          if ((tx * 13 + ty * 7) % 29 === 0) {
            fill(px + 3, py + 6, 10, 3, '#b91c1c');
            fill(px + 5, py + 7, 6, 1, '#fde047');
          }
        }
      } else if (reg.id === 'shurima') {
        const inLagoon = ((dx + 6) ** 2) / 22 + ((dy - 3.5) ** 2) / 10 <= 1.0;
        const onAvenue = Math.abs(dy - 2) <= 1 && dx >= -4 && dx <= 8;
        const onWestPath = Math.abs(dx + 7) <= 1 && dy >= -3 && dy <= 1;
        if (inLagoon) {
          fill(px, py, TILE, TILE, '#0e7490');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#0d9488');
          fill(px + 3, py + 3, TILE - 6, TILE - 6, '#2dd4bf');
          if ((tx + ty) % 4 === 0) fill(px + 4, py + 6, 7, 2, '#ccfbf1');
        } else if (onAvenue || onWestPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          fill(px + 2, py + 2, TILE - 4, 2, '#e6cc93');
          if (onAvenue && dx % 4 === 0 && Math.abs(dy - 2) === 1) {
            fill(px + 4, py + 4, 8, 8, '#0e7490');
            fill(px + 6, py + 6, 4, 4, '#facc15');
          }
        } else {
          fill(px, py, TILE, TILE, hVal > 0.48 ? reg.grassA : reg.grassB);
          // Wind-carved sand dune ripples
          if ((tx + ty) % 3 === 0) {
            fill(px + 2, py + 5, 8, 1, '#b58e49');
            fill(px + 6, py + 11, 7, 1, '#755726');
          }
          if ((tx * 17 + ty * 31) % 23 === 3) fill(px + 6, py + 6, 3, 2, '#fde047');
        }
      } else if (reg.id === 'ionia') {
        const riverX = Math.sin(dy * 0.42) * 1.4;
        const onBridge = Math.abs(dy - 2) <= 1 && Math.abs(dx) <= 2;
        const inRiver = !onBridge && Math.abs(dx - riverX) <= 1.25;
        const onZen = dx >= 3 && dx <= 9 && dy >= 1 && dy <= 6;
        const onBlossomPath =
          (Math.abs(dy - 2) <= 1 && dx >= -8 && dx <= 4) ||
          (Math.abs(dx + 6) <= 1 && dy >= -2 && dy <= 5);
        if (inRiver) {
          fill(px, py, TILE, TILE, '#0369a1');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#0ea5e9');
          fill(px + 4, py + 4, TILE - 8, TILE - 8, '#7dd3fc');
          if ((tx * 7 + ty * 13) % 5 === 0) fill(px + 5, py + 6, 5, 2, '#fb923c');
        } else if (onBridge) {
          fill(px, py, TILE, TILE, '#7f1d1d');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#dc2626');
          fill(px + 2, py + 1, TILE - 4, 2, '#fde047');
          fill(px + 4, py + 3, 2, 10, '#991b1b');
          fill(px + 10, py + 3, 2, 10, '#991b1b');
        } else if (onZen) {
          fill(px, py, TILE, TILE, '#e2e8f0');
          fill(px + 1, py + 3, TILE - 2, 1, '#94a3b8');
          fill(px + 1, py + 8, TILE - 2, 1, '#94a3b8');
          fill(px + 1, py + 13, TILE - 2, 1, '#94a3b8');
          if (dx === 6 && dy === 4) {
            fill(px + 3, py + 4, 10, 8, '#334155');
            fill(px + 4, py + 5, 7, 5, '#64748b');
            fill(px + 5, py + 4, 3, 2, '#34d399');
          }
        } else if (onBlossomPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          fill(px + 2, py + 2, 4, 4, '#d6d3d1');
        } else {
          fill(px, py, TILE, TILE, hVal > 0.45 ? reg.grassA : reg.grassB);
          if (hVal > 0.68) fill(px + 3, py + 5, 2, 3, '#4b7857');
          if ((tx * 17 + ty * 31) % 19 === 3) {
            fill(px + 4, py + 5, 2, 2, '#fbcfe8');
            fill(px + 10, py + 10, 2, 2, '#f472b6');
          }
        }
      } else {
        // shadowisles
        const onPier = dy === 3 && dx >= 1 && dx <= 6;
        const onCobble =
          (Math.abs(dx + 4) <= 3 && dy >= 1 && dy <= 5) ||
          (Math.abs(dy - 2) <= 1 && dx >= -7 && dx <= 3);
        if (onPier) {
          fill(px, py, TILE, TILE, '#291002');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#78350f');
          fill(px + 2, py + 4, 3, 8, '#92400e');
          fill(px + 8, py + 4, 3, 8, '#92400e');
          if (dx === 6) {
            fill(px + 10, py, 4, 4, '#10b981');
            fill(px + 11, py + 1, 2, 2, '#a7f3d0');
          }
        } else if (onCobble) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          fill(px + 3, py + 3, 4, 4, '#475569');
          if (hVal > 0.7) fill(px + 10, py + 10, 3, 2, '#065f46');
        } else {
          fill(px, py, TILE, TILE, hVal > 0.45 ? reg.grassA : reg.grassB);
          if ((tx * 11 + ty * 17) % 27 === 0) {
            fill(px + 2, py + 4, 12, 8, '#064e3b');
            fill(px + 4, py + 5, 8, 6, '#059669');
            fill(px + 6, py + 7, 4, 2, '#6ee7b7');
          }
        }
      }
    }
  }

  // 2. Crisp nautical grid lines & compass rose on sunlit ocean
  ctx2d.save();
  ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx2d.lineWidth = 1;
  for (let gx = 128; gx < MAP_W * TILE; gx += 256) {
    ctx2d.beginPath();
    ctx2d.moveTo(gx, 0);
    ctx2d.lineTo(gx, MAP_H * TILE);
    ctx2d.stroke();
  }
  for (let gy = 128; gy < MAP_H * TILE; gy += 256) {
    ctx2d.beginPath();
    ctx2d.moveTo(0, gy);
    ctx2d.lineTo(MAP_W * TILE, gy);
    ctx2d.stroke();
  }
  drawCompassRose(ctx2d, MAP_W * TILE - 110, MAP_H * TILE - 92);

  // Curved quadratic Bézier sea-lane routes
  ctx2d.setLineDash([5, 6]);
  ctx2d.lineWidth = 1.8;
  ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  for (let i = 0; i < SEA_LANES.length; i++) {
    const [aId, bId] = SEA_LANES[i]!;
    const ra = RUNETERRA_REGIONS.find((r) => r.id === aId);
    const rb = RUNETERRA_REGIONS.find((r) => r.id === bId);
    if (!ra || !rb) continue;
    const ax = ra.cx * TILE;
    const ay = ra.cy * TILE;
    const bx = rb.cx * TILE;
    const by = rb.cy * TILE;
    const mx = (ax + bx) / 2 + (i % 2 === 0 ? 18 : -18);
    const my = (ay + by) / 2 - 22;
    ctx2d.beginPath();
    ctx2d.moveTo(ax, ay);
    ctx2d.quadraticCurveTo(mx, my, bx, by);
    ctx2d.stroke();
  }
  ctx2d.restore();

  // 3. Mastercraft 32-bit architectural citadels & static biome props
  function drawRegionCitadel(reg: RuneterraRegionDef) {
    const cx = reg.cx * TILE;
    const cy = reg.cy * TILE;
    let topY = cy - 8 * TILE;
    let plaqueCx = cx;

    if (reg.id === 'demacia') {
      const bx = cx - 72;
      const by = cy - 8 * TILE;
      const bw = 144;
      const bh = 104;
      topY = by - 28;
      fill(bx + 6, by + 10, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      for (const sx of [bx - 4, bx + bw - 22]) {
        fill(sx, by - 24, 26, bh + 18, '#1b2a41');
        fill(sx + 2, by - 10, 22, bh + 2, '#cbd5e1');
        fill(sx + 4, by - 10, 6, bh + 2, '#f8fafc');
        fill(sx + 16, by - 10, 6, bh + 2, '#94a3b8');
        fill(sx + 2, by - 22, 22, 12, '#1d4ed8');
        fill(sx + 4, by - 20, 8, 8, '#3b82f6');
        fill(sx + 6, by - 26, 14, 6, '#f59e0b');
        fill(sx + 11, by - 31, 4, 5, '#fde047');
        fill(sx + 9, by + 12, 8, 12, '#1e293b');
        fill(sx + 10, by + 13, 6, 10, '#38bdf8');
      }
      fill(bx + 18, by, bw - 36, bh, '#1b2a41');
      fill(bx + 20, by + 40, bw - 40, bh - 42, '#e2e8f0');
      fill(bx + 20, by + bh - 10, bw - 40, 8, '#94a3b8');
      fill(bx + 20, by + 2, bw - 40, 38, '#1e40af');
      fill(bx + 24, by + 6, bw - 48, 8, '#3b82f6');
      fill(bx + 20, by + 38, bw - 40, 4, '#f59e0b');
      // Rose window & winged crest
      fill(cx - 10, by + 14, 20, 20, '#1b2a41');
      fill(cx - 8, by + 16, 16, 16, '#38bdf8');
      fill(cx - 4, by + 20, 8, 8, '#fde047');
      for (const px of [bx + 28, bx + 46, bx + bw - 54, bx + bw - 36]) {
        fill(px, by + 42, 8, bh - 52, '#cbd5e1');
        fill(px + 2, by + 42, 3, bh - 52, '#f8fafc');
      }
      fill(cx - 14, by + bh - 38, 28, 28, '#1b2a41');
      fill(cx - 12, by + bh - 36, 24, 26, '#0f172a');
      fill(cx - 10, by + bh - 34, 20, 4, '#f59e0b');
      fill(cx - 8, by + bh - 46, 16, 6, '#f59e0b');
      fill(cx - 4, by + bh - 48, 8, 2, '#fde047');

      // Side barracks
      const ax = cx - 172;
      const ay = cy - 4 * TILE;
      fill(ax + 4, ay + 6, 76, 62, 'rgba(10, 13, 20, 0.38)');
      fill(ax, ay, 76, 62, '#1b2a41');
      fill(ax + 2, ay + 20, 72, 40, '#cbd5e1');
      fill(ax + 2, ay + 20, 10, 40, '#f1f5f9');
      fill(ax + 2, ay + 2, 72, 18, '#1e40af');
      fill(ax + 4, ay + 4, 68, 4, '#3b82f6');
      fill(ax + 2, ay + 19, 72, 3, '#f59e0b');
      fill(ax + 28, ay + 36, 20, 24, '#1e293b');
      fill(ax + 10, ay + 28, 10, 12, '#38bdf8');
      fill(ax + 56, ay + 28, 10, 12, '#38bdf8');
    } else if (reg.id === 'ionia') {
      const bx = cx - 176;
      const by = cy - 6 * TILE;
      const bw = 128;
      const bh = 96;
      topY = by - 24;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.42)');
      fill(bx + 8, by + 40, bw - 16, bh - 40, '#1b2a41');
      fill(bx + 12, by + 48, bw - 24, bh - 50, '#f5f5f4');
      fill(bx - 6, by + 36, bw + 12, 12, '#1b2a41');
      fill(bx - 4, by + 38, bw + 8, 8, '#be185d');
      fill(bx, by + 38, bw, 2, '#f472b6');
      fill(bx + 22, by + 12, bw - 44, 24, '#1b2a41');
      fill(bx + 24, by + 20, bw - 48, 14, '#e7e5e4');
      fill(bx + 10, by + 10, bw - 20, 12, '#1b2a41');
      fill(bx + 12, by + 12, bw - 24, 8, '#be185d');
      fill(bx + 16, by + 12, bw - 32, 2, '#f472b6');
      fill(bx + bw / 2 - 20, by - 12, 40, 22, '#1b2a41');
      fill(bx + bw / 2 - 18, by - 10, 36, 18, '#9d174d');
      fill(bx + bw / 2 - 3, by - 22, 6, 12, '#f59e0b');
      fill(bx + bw / 2 - 2, by - 25, 4, 4, '#fde047');
      fill(bx + bw / 2 - 10, by + bh - 28, 20, 26, '#1b2a41');
      fill(bx + bw / 2 - 8, by + bh - 26, 16, 22, '#fde68a');
      fill(bx + 22, by + 56, 12, 16, '#fde68a');
      fill(bx + bw - 34, by + 56, 12, 16, '#fde68a');

      const dx2 = cx + 48;
      const dy2 = cy - 6 * TILE;
      fill(dx2 + 4, dy2 + 8, 108, 76, 'rgba(10, 13, 20, 0.38)');
      fill(dx2, dy2 + 18, 108, 62, '#1b2a41');
      fill(dx2 + 2, dy2 + 34, 104, 44, '#e7e5e4');
      fill(dx2 - 6, dy2 + 14, 120, 20, '#1b2a41');
      fill(dx2 - 4, dy2 + 16, 116, 16, '#065f46');
      fill(dx2 - 2, dy2 + 16, 112, 4, '#34d399');
      fill(dx2 + 42, dy2 + 48, 24, 30, '#292524');
      fill(dx2 + 46, dy2 + 52, 16, 22, '#fde68a');

      const tx2 = cx - 108;
      const ty2 = cy + 3 * TILE;
      fill(tx2, ty2, 8, 36, '#991b1b');
      fill(tx2 + 32, ty2, 8, 36, '#991b1b');
      fill(tx2 - 6, ty2 - 4, 52, 8, '#dc2626');
      fill(tx2 - 4, ty2 - 6, 48, 3, '#fde047');
      fill(tx2 - 2, ty2 + 6, 44, 5, '#b91c1c');
    } else if (reg.id === 'noxus') {
      const bx = cx - 164;
      const by = cy - 8 * TILE;
      const bw = 136;
      const bh = 96;
      topY = by - 20;
      plaqueCx = cx - 40;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      fill(bx + 4, by + 8, bw - 8, bh - 8, '#1b2a41');
      fill(bx + 8, by + 12, bw - 16, bh - 14, '#27272a');
      fill(bx + 10, by + 14, 14, bh - 18, '#3f3f46');
      fill(bx + bw / 2 - 26, by - 14, 52, 28, '#1b2a41');
      fill(bx + bw / 2 - 24, by - 12, 48, 24, '#3f3f46');
      fill(bx + bw / 2 - 20, by - 10, 40, 4, '#71717a');
      for (let sx = bx + 10; sx < bx + bw - 16; sx += 20) {
        fill(sx, by - 4, 10, 14, '#1b2a41');
        fill(sx + 2, by - 2, 6, 10, '#52525b');
      }
      fill(bx + 20, by + 26, 12, 38, '#dc2626');
      fill(bx + 22, by + 28, 8, 32, '#ef4444');
      fill(bx + bw - 32, by + 26, 12, 38, '#dc2626');
      fill(bx + bw - 30, by + 28, 8, 32, '#ef4444');
      fill(bx + bw / 2 - 14, by + bh - 36, 28, 36, '#1b2a41');
      fill(bx + bw / 2 - 10, by + bh - 32, 20, 30, '#ea580c');
      fill(bx + bw / 2 - 5, by + bh - 22, 10, 18, '#fde047');

      const fx = cx + 44;
      const fy = cy + 1 * TILE;
      fill(fx + 4, fy + 6, 104, 68, 'rgba(10, 13, 20, 0.42)');
      fill(fx, fy + 16, 104, 56, '#1b2a41');
      fill(fx + 2, fy + 18, 100, 52, '#27272a');
      fill(fx + 76, fy - 12, 18, 32, '#1b2a41');
      fill(fx + 78, fy - 10, 14, 28, '#52525b');
      fill(fx + 80, fy - 14, 10, 4, '#ea580c');
      fill(fx + 24, fy + 38, 28, 32, '#7c2d12');
      fill(fx + 28, fy + 44, 20, 22, '#f97316');
      fill(fx + 32, fy + 50, 12, 14, '#fde047');
    } else if (reg.id === 'shurima') {
      const bx = cx + 32;
      const by = cy - 7 * TILE;
      const bw = 136;
      const bh = 96;
      topY = by - 18;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.42)');
      fill(bx + 4, by + 48, bw - 8, bh - 48, '#1b2a41');
      fill(bx + 6, by + 50, bw - 12, bh - 52, '#c29b53');
      fill(bx + 6, by + 50, bw - 12, 4, '#fde68a');
      fill(bx + 18, by + 24, bw - 36, 26, '#1b2a41');
      fill(bx + 20, by + 26, bw - 40, 22, '#d4b475');
      fill(bx + 20, by + 26, bw - 40, 3, '#fde047');
      fill(bx + 34, by + 4, bw - 68, 22, '#1b2a41');
      fill(bx + 36, by + 6, bw - 72, 18, '#f59e0b');
      for (const ox of [bx + 10, bx + bw - 24]) {
        fill(ox, by + 10, 14, bh - 16, '#1b2a41');
        fill(ox + 2, by + 12, 10, bh - 20, '#d97706');
        fill(ox + 4, by + 20, 6, 20, '#2dd4bf');
      }
      fill(bx + bw / 2 - 14, by + bh - 34, 28, 34, '#1b2a41');
      fill(bx + bw / 2 - 10, by + bh - 28, 20, 26, '#0e7490');
      fill(bx + bw / 2 - 6, by + bh - 24, 12, 18, '#2dd4bf');

      const wx = cx - 166;
      const wy = cy - 5 * TILE;
      fill(wx + 4, wy + 6, 88, 62, 'rgba(10, 13, 20, 0.38)');
      fill(wx, wy + 12, 88, 56, '#1b2a41');
      fill(wx + 2, wy + 14, 84, 52, '#d4b475');
      fill(wx + 18, wy, 52, 16, '#f59e0b');
      fill(wx + 32, wy + 34, 24, 32, '#0e7490');
    } else if (reg.id === 'icathia') {
      const bx = cx - 56;
      const by = cy - 8 * TILE;
      const bw = 120;
      const bh = 88;
      topY = by - 22;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      fill(bx + 10, by + 14, bw - 20, bh - 14, '#1b2a41');
      fill(bx + 12, by + 16, bw - 24, bh - 18, '#584466');
      fill(bx + 14, by + 18, 12, bh - 22, '#786285');
      fill(bx + bw / 2 - 18, by - 12, 36, 32, '#1b2a41');
      fill(bx + bw / 2 - 16, by - 10, 32, 28, '#6b21a8');
      fill(bx + bw / 2 - 5, by - 4, 10, 22, '#c084fc');
      for (const lx of [bx + 2, bx + bw - 18]) {
        fill(lx, by + 6, 16, bh - 10, '#1b2a41');
        fill(lx + 2, by + 16, 12, bh - 22, '#78350f');
        fill(lx + 3, by + 8, 10, 10, '#f59e0b');
        fill(lx + 5, by + 10, 6, 6, '#fef08a');
      }
      fill(bx + bw / 2 - 12, by + bh - 32, 24, 32, '#1b2a41');
      fill(bx + bw / 2 - 8, by + bh - 28, 16, 26, '#a855f7');

      const rx2 = cx - 172;
      const ry2 = cy - 3 * TILE;
      for (const px of [rx2, rx2 + 26, rx2 + 52]) {
        fill(px, ry2, 14, 48, '#1b2a41');
        fill(px + 2, ry2 + 2, 10, 44, '#6b537d');
        fill(px + 4, ry2 + 12, 6, 12, '#c084fc');
      }
      fill(rx2 - 4, ry2 - 4, 72, 10, '#4c1d95');
    } else {
      const bx = cx + 26;
      const by = cy - 7 * TILE;
      const bw = 132;
      const bh = 96;
      topY = by - 26;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      fill(bx + 10, by + 14, bw - 20, bh - 14, '#1b2a41');
      fill(bx + 12, by + 16, bw - 24, bh - 18, '#1e293b');
      for (const sx of [bx + 4, bx + bw / 2 - 9, bx + bw - 20]) {
        const hBoost = sx === bx + bw / 2 - 9 ? 24 : 14;
        fill(sx, by - hBoost, 16, bh + hBoost - 12, '#1b2a41');
        fill(sx + 2, by - hBoost + 2, 12, bh + hBoost - 16, '#334155');
        fill(sx + 5, by - hBoost + 6, 6, 12, '#10b981');
        fill(sx + 6, by - hBoost + 8, 4, 8, '#a7f3d0');
      }
      fill(bx + 24, by + 40, 10, 28, '#10b981');
      fill(bx + 26, by + 44, 6, 20, '#6ee7b7');
      fill(bx + bw - 34, by + 40, 10, 28, '#10b981');
      fill(bx + bw - 32, by + 44, 6, 20, '#6ee7b7');
      fill(bx + bw / 2 - 12, by + bh - 34, 24, 34, '#1b2a41');
      fill(bx + bw / 2 - 8, by + bh - 28, 16, 26, '#10b981');

      const mx = cx - 156;
      const my = cy - 5 * TILE;
      fill(mx, my + 8, 68, 52, '#1b2a41');
      fill(mx + 2, my + 10, 64, 48, '#334155');
      fill(mx + 24, my - 4, 20, 14, '#065f46');
      fill(mx + 26, my + 32, 16, 26, '#34d399');
      for (const gx of [mx - 18, mx + 78, mx + 96]) {
        fill(gx, my + 44, 10, 16, '#475569');
        fill(gx + 3, my + 40, 4, 4, '#34d399');
      }
    }

    // Record world-space plaque anchor for razor-sharp screen-space HUD rendering
    REGION_PLAQUE_ANCHORS[reg.id] = { x: plaqueCx, y: topY - 14 };
  }

  for (const reg of RUNETERRA_REGIONS) {
    drawRegionCitadel(reg);
  }

  return off;
}

export function buildMinimapCache(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = MAP_W * 2;
  off.height = MAP_H * 2;
  const mc = off.getContext('2d', { alpha: false });
  if (!mc) return off;
  mc.scale(2, 2);
  mc.imageSmoothingEnabled = true;
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const reg = regionAt(tx, ty);
      if (reg) {
        mc.fillStyle = isEdgeTile[ty * MAP_W + tx] === 1 ? reg.shore : reg.grassA;
      } else {
        const d = distToLand[ty * MAP_W + tx] ?? 6;
        mc.fillStyle = d <= 1 ? '#38a3eb' : d <= 3 ? '#2582cf' : '#1b68b0';
      }
      mc.fillRect(tx, ty, 1, 1);
    }
  }
  for (const reg of RUNETERRA_REGIONS) {
    mc.fillStyle = reg.accent;
    mc.beginPath();
    mc.roundRect(reg.cx - 3, reg.cy - 6, 6, 4, 1);
    mc.fill();
  }
  return off;
}

export function drawRegionFoliage(
  ctx: CanvasRenderingContext2D,
  t: RegionTree,
  px: number,
  py: number,
  sway: number,
  nowSec: number,
) {
  const rid = t.reg.id;
  ctx.save();
  // Soft elliptical ground shadow
  ctx.fillStyle = 'rgba(8, 12, 20, 0.34)';
  ctx.beginPath();
  ctx.ellipse(px + 8, py + 16, 7.5, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rid === 'noxus') {
    // Jagged volcanic obsidian spire with magma core
    ctx.beginPath();
    ctx.moveTo(px + 8, py - 9);
    ctx.lineTo(px + 13, py + 16);
    ctx.lineTo(px + 3, py + 16);
    ctx.closePath();
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(px + 7, py + 1, 2.2, 10, 1);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(px + 8, py + 5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (rid === 'icathia') {
    // Faceted glowing void crystal cluster
    const drawCrystal = (cx: number, cy: number, cw: number, ch: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ch);
      ctx.lineTo(cx + cw / 2, cy);
      ctx.lineTo(cx - cw / 2, cy);
      ctx.closePath();
      const grad = ctx.createLinearGradient(cx, cy - ch, cx, cy);
      grad.addColorStop(0, '#e9d5ff');
      grad.addColorStop(0.5, '#9333ea');
      grad.addColorStop(1, '#3b0764');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#1b2a41';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    };
    drawCrystal(px + 8, py + 16, 8, 22);
    drawCrystal(px + 3.5, py + 16, 5, 12);
    drawCrystal(px + 12.5, py + 16, 4.5, 10);
  } else if (rid === 'shurima') {
    // Curved oasis palm
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 16);
    ctx.quadraticCurveTo(px + 6, py + 7, px + 8 + sway * 0.5, py);
    ctx.stroke();
    const topX = px + 8 + sway * 0.5;
    const topY = py;
    ctx.fillStyle = '#16a34a';
    for (const [dx, dy] of [[-7, -1], [-5, -4], [0, -5], [5, -4], [7, -1]] as const) {
      ctx.beginPath();
      ctx.ellipse(topX + dx, topY + dy, 4.5, 1.8, Math.atan2(dy, dx), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (rid === 'shadowisles') {
    const pulse = Math.sin(nowSec * 3.2 + px) * 0.15 + 0.85;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 16);
    ctx.lineTo(px + 8, py + 2);
    ctx.moveTo(px + 3, py + 5);
    ctx.lineTo(px + 13, py + 5);
    ctx.stroke();
    ctx.globalAlpha = pulse;
    const glow = ctx.createRadialGradient(px + 8 + sway, py - 1, 0.5, px + 8 + sway, py - 1, 7);
    glow.addColorStop(0, '#a7f3d0');
    glow.addColorStop(0.5, '#10b981');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px + 8 + sway, py - 1, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Organic layered canopy (Demacia Oak / Ionia Cherry Blossom)
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(px + 6, py + 8, 4, 9, 1.5);
    ctx.fill();
    const cx = px + 8 + sway;
    const cy = py + 2;
    const grad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 11);
    grad.addColorStop(0, t.reg.treeHi);
    grad.addColorStop(0.55, t.reg.treeMid);
    grad.addColorStop(1, t.reg.treeDk);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 8.5, 0, Math.PI * 2);
    ctx.arc(cx - 4.5, cy + 2, 5.5, 0, Math.PI * 2);
    ctx.arc(cx + 4.5, cy + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.65)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLiveLandmarkEffects(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  canvasW: number,
  canvasH: number,
  nowSec: number,
) {
  // Shurima rotating Sun Disc with radial golden bloom
  const shur = RUNETERRA_REGIONS.find((reg) => reg.id === 'shurima');
  if (shur) {
    const hx = shur.cx * TILE + 100 - ox;
    const hy = (shur.cy - 7) * TILE - 18 - oy;
    if (hx > -48 && hy > -48 && hx < canvasW + 48 && hy < canvasH + 48) {
      ctx.save();
      ctx.translate(hx, hy);
      const bloom = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      bloom.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      bloom.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(nowSec * 1.1);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 17, Math.PI, Math.PI * 1.8);
      ctx.stroke();
      ctx.rotate(-nowSec * 2.2);
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0.2, Math.PI * 1.2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Demacia fluttering spire pennants
  const dem = RUNETERRA_REGIONS.find((reg) => reg.id === 'demacia');
  if (dem) {
    const f1x = dem.cx * TILE - 65 - ox;
    const f2x = dem.cx * TILE + 61 - ox;
    const fy = (dem.cy - 8) * TILE - 31 - oy;
    if (fy > -24 && fy < canvasH + 24) {
      const wave = Math.sin(nowSec * 5.2) * 1.8;
      for (const fx of [f1x, f2x]) {
        if (fx > -24 && fx < canvasW + 24) {
          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.moveTo(fx + 2, fy);
          ctx.quadraticCurveTo(fx + 7, fy + wave * 0.5, fx + 13, fy + 1.5 + wave);
          ctx.lineTo(fx + 2, fy + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  // Icathia levitating faceted void crystal
  const ica = RUNETERRA_REGIONS.find((reg) => reg.id === 'icathia');
  if (ica) {
    const ix = ica.cx * TILE + 4 - ox;
    const iy = (ica.cy - 8) * TILE - 20 + Math.sin(nowSec * 2.8) * 3 - oy;
    if (ix > -24 && iy > -24 && ix < canvasW + 24 && iy < canvasH + 24) {
      ctx.save();
      const aura = ctx.createRadialGradient(ix, iy, 1, ix, iy, 12);
      aura.addColorStop(0, 'rgba(216, 180, 254, 0.7)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ix, iy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(ix, iy - 6);
      ctx.lineTo(ix + 4, iy);
      ctx.lineTo(ix, iy + 6);
      ctx.lineTo(ix - 4, iy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

export function drawPixelMonster(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  kind: number,
  facingToChampion: number,
  nowSec: number,
  hitFlashRatio: number,
  spawnScale: number,
  hitSquash: number,
) {
  const breath = Math.sin(nowSec * 4.2);
  const scaleY = spawnScale * (1 + breath * 0.045 + hitSquash * 0.14);
  const scaleX = spawnScale * (1 - breath * 0.03 - hitSquash * 0.12);

  ctx.save();
  ctx.translate(mx, my);
  ctx.scale(facingToChampion * scaleX, scaleY);

  const drawBody = (x: number, y: number, w: number, h: number, r: number, topCol: string, botCol: string) => {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = '#0c1018';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  };

  if (kind === 0) {
    // Chibi Petricite Golem
    drawBody(-11, -24, 22, 20, 9, '#f1f5f9', '#94a3b8');
    drawBody(-14, -18, 5, 11, 2.5, '#cbd5e1', '#64748b');
    drawBody(9, -18, 5, 11, 2.5, '#cbd5e1', '#64748b');
    drawBody(-8, -5, 6, 5, 2.5, '#64748b', '#365481');
    drawBody(2, -5, 6, 5, 2.5, '#64748b', '#365481');
    ctx.fillStyle = '#1b2a41';
    ctx.beginPath();
    ctx.arc(-4.5, -16, 2.8, 0, Math.PI * 2);
    ctx.arc(4.5, -16, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#56eaff';
    ctx.beginPath();
    ctx.arc(-4.5, -16, 1.8, 0, Math.PI * 2);
    ctx.arc(4.5, -16, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.3, -16.8, 0.9, 0, Math.PI * 2);
    ctx.arc(3.7, -16.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4156f6';
    ctx.beginPath();
    ctx.arc(0, -10, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#56eaff';
    ctx.beginPath();
    ctx.arc(-0.8, -10.8, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 1) {
    // Chibi Cinder Imp
    drawBody(-11, -24, 22, 20, 10, '#ea6e53', '#b91c1c');
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#1b2a41';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9, -22);
    ctx.lineTo(-13, -30);
    ctx.lineTo(-4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(9, -22);
    ctx.lineTo(13, -30);
    ctx.lineTo(4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawBody(-7, -5, 5.5, 5, 2.5, '#7f1d1d', '#450a0a');
    drawBody(1.5, -5, 5.5, 5, 2.5, '#7f1d1d', '#450a0a');
    ctx.fillStyle = '#1b2a41';
    ctx.beginPath();
    ctx.arc(-4.5, -16, 2.9, 0, Math.PI * 2);
    ctx.arc(4.5, -16, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-4.5, -16, 1.9, 0, Math.PI * 2);
    ctx.arc(4.5, -16, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.2, -16.8, 0.9, 0, Math.PI * 2);
    ctx.arc(3.8, -16.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.ellipse(0, -10, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 2) {
    // Squishy Chibi Voidling
    drawBody(-11, -21, 22, 18, 9, '#a855f7', '#5b21b6');
    drawBody(-8, -4.5, 5.5, 4.5, 2, '#f9fafb', '#cbd5e1');
    drawBody(2.5, -4.5, 5.5, 4.5, 2, '#f9fafb', '#cbd5e1');
    ctx.fillStyle = '#1b2a41';
    ctx.beginPath();
    ctx.arc(-4.5, -12.5, 3, 0, Math.PI * 2);
    ctx.arc(4.5, -12.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#56eaff';
    ctx.beginPath();
    ctx.arc(-4.5, -12.5, 1.9, 0, Math.PI * 2);
    ctx.arc(4.5, -12.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.4, -13.4, 1.0, 0, Math.PI * 2);
    ctx.arc(3.6, -13.4, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.7)';
    ctx.beginPath();
    ctx.ellipse(-8, -9.5, 2, 1.1, 0, 0, Math.PI * 2);
    ctx.ellipse(8, -9.5, 2, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cute Spirit Gromp
    drawBody(-11, -20, 22, 17, 8.5, '#67e97b', '#16a34a');
    drawBody(-9, -24.5, 7, 7, 3.5, '#86efac', '#22c55e');
    drawBody(2, -24.5, 7, 7, 3.5, '#86efac', '#22c55e');
    ctx.fillStyle = '#1b2a41';
    ctx.beginPath();
    ctx.arc(-5.5, -21, 2.2, 0, Math.PI * 2);
    ctx.arc(5.5, -21, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-5.5, -21, 1.2, 0, Math.PI * 2);
    ctx.arc(5.5, -21, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6.1, -21.6, 0.8, 0, Math.PI * 2);
    ctx.arc(4.9, -21.6, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dcfce7';
    ctx.beginPath();
    ctx.ellipse(0, -8.5, 6.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hitFlashRatio > 0.02) {
    ctx.globalAlpha = Math.max(0, Math.min(1, hitFlashRatio)) * 0.72;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-11, -26, 22, 24, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
