import {
  LOL_CHAMPIONS,
  RUNETERRA_REGIONS,
  type RealAgentDto,
  type RuneterraRegionDef,
  type RuneterraRegionId,
  useHqStore,
} from '@virtual-office/hq-state';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const TILE = 16;
const MAP_W = 128;
const MAP_H = 80;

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

const SEA_LANES: ReadonlyArray<readonly [RuneterraRegionId, RuneterraRegionId]> = [
  ['demacia', 'icathia'],
  ['icathia', 'noxus'],
  ['demacia', 'shurima'],
  ['shurima', 'ionia'],
  ['ionia', 'shadowisles'],
  ['icathia', 'ionia'],
  ['noxus', 'shadowisles'],
];

const REGION_OFFSETS: Record<RuneterraRegionId, ReadonlyArray<readonly [number, number]>> = {
  demacia: [[-12, -6], [-13, 3], [8, -7], [11, -1], [10, 6], [-8, 8]],
  ionia: [[-13, -4], [-11, 5], [-4, -8], [3, -8], [12, -2], [11, 7]],
  noxus: [[-12, 5], [-8, 8], [9, -6], [12, -1], [10, 7], [-1, -8]],
  shurima: [[-10, 2], [-9, 6], [-3, 6], [-12, -6], [12, 5], [1, -7]],
  icathia: [[-12, 4], [-9, 8], [8, -6], [11, 1], [8, 7], [-6, -8]],
  shadowisles: [[-12, 1], [-10, 6], [-5, 8], [10, -7], [12, 0], [-1, -8]],
};

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutQuad = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
};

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

function regionAt(tx: number, ty: number): RuneterraRegionDef | null {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
  return regionGrid[ty * MAP_W + tx] ?? null;
}

const isEdgeTile = new Uint8Array(MAP_W * MAP_H);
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

function isWalkable(tx: number, ty: number): boolean {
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

function hitRegionLandmark(tx: number, ty: number): RuneterraRegionDef | null {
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

const REGION_TREES: Array<{ tx: number; ty: number; reg: RuneterraRegionDef }> = [];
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

function buildWorldCache(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = MAP_W * TILE;
  off.height = MAP_H * TILE;
  const c = off.getContext('2d', { alpha: false });
  if (!c) return off;
  const ctx2d = c;
  ctx2d.imageSmoothingEnabled = false;
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx2d.fillStyle = color;
    ctx2d.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const px = tx * TILE;
      const py = ty * TILE;
      const reg = regionAt(tx, ty);
      if (!reg) {
        const deep = (tx + ty) % 2 === 0 ? '#0d1e33' : '#10243d';
        fill(px, py, TILE, TILE, deep);
        if ((tx * 19 + ty * 37) % 41 === 0) fill(px + 4, py + 7, 7, 2, '#1e3a5f');
        continue;
      }

      const edge = isEdgeTile[ty * MAP_W + tx] === 1;
      const dx = tx - reg.cx;
      const dy = ty - reg.cy;

      if (edge) {
        fill(px, py, TILE, TILE, reg.shore);
        fill(px + 2, py + 2, TILE - 4, TILE - 4, reg.grassB);
      } else if (reg.id === 'demacia') {
        const inCourt = Math.abs(dx) <= 6 && dy >= 0 && dy <= 7;
        const onPath = (Math.abs(dx) <= 1 && dy >= -2 && dy <= 9) || (Math.abs(dy - 4) <= 1 && Math.abs(dx) <= 9);
        const isFountain = Math.abs(dx) <= 1 && Math.abs(dy - 2) <= 1;
        const isSunburst = inCourt && (Math.abs(dx) === Math.abs(dy - 4) || dx === 0 || dy === 4);
        if (isFountain) {
          fill(px, py, TILE, TILE, '#cbd5e1');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#38bdf8');
          fill(px + 5, py + 5, TILE - 10, TILE - 10, '#bae6fd');
        } else if (inCourt || onPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, isSunburst ? '#facc15' : reg.road);
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 17 + ty * 31) % 23 === 3) fill(px + 6, py + 6, 3, 3, reg.accent);
        }
      } else if (reg.id === 'icathia') {
        const chasmDiag = dx * 0.65 + dy * 0.75;
        const onBridge = Math.abs(dy - 2) <= 1 && Math.abs(dx) <= 4;
        const inChasm = !onBridge && Math.abs(chasmDiag) <= 1.45;
        const inCrater = !inChasm && (dx + 4) ** 2 + (dy - 4) ** 2 <= 7;
        if (inChasm) {
          fill(px, py, TILE, TILE, '#17092b');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#4c1d95');
          if ((tx + ty) % 2 === 0) fill(px + 5, py + 5, 6, 6, '#c084fc');
        } else if (onBridge || inCrater) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          if (onBridge && (dy === 1 || dy === 3)) fill(px, py + 1, TILE, 2, '#a855f7');
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 13 + ty * 7) % 27 === 0) {
            fill(px + 3, py + 5, 10, 4, '#7e22ce');
            fill(px + 5, py + 6, 6, 2, '#d8b4fe');
          }
        }
      } else if (reg.id === 'noxus') {
        const lavaCenter = -dx * 0.55 + Math.sin(tx * 0.35) * 1.4;
        const onIronBridge = Math.abs(dx) <= 2 && Math.abs(dy) <= 1;
        const inLava = !onIronBridge && Math.abs(dy - lavaCenter) <= 1.25;
        const onRoad = (Math.abs(dy - 2) <= 1 && dx >= -7 && dx <= 2) || (Math.abs(dx - 4) <= 1 && dy >= -5 && dy <= 3);
        if (inLava) {
          fill(px, py, TILE, TILE, '#7c2d12');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#ea580c');
          if ((tx + ty) % 3 === 0) fill(px + 4, py + 5, 7, 4, '#fde047');
        } else if (onIronBridge) {
          fill(px, py, TILE, TILE, '#18181b');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#52525b');
          fill(px + 2, py + 1, TILE - 4, 2, '#ef4444');
        } else if (onRoad) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 13 + ty * 7) % 29 === 0) {
            fill(px + 3, py + 6, 10, 3, '#ea580c');
            fill(px + 5, py + 7, 6, 1, '#fde047');
          }
        }
      } else if (reg.id === 'shurima') {
        const inLagoon = ((dx + 6) ** 2) / 22 + ((dy - 3.5) ** 2) / 10 <= 1.0;
        const onAvenue = Math.abs(dy - 2) <= 1 && dx >= -4 && dx <= 8;
        const onWestPath = Math.abs(dx + 7) <= 1 && dy >= -3 && dy <= 1;
        if (inLagoon) {
          fill(px, py, TILE, TILE, '#0e7490');
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#14b8a6');
          if ((tx + ty) % 4 === 0) fill(px + 4, py + 5, 6, 2, '#99f6e4');
        } else if (onAvenue || onWestPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
          if (onAvenue && dx % 4 === 0 && Math.abs(dy - 2) === 1) fill(px + 5, py + 5, 6, 6, '#facc15');
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 17 + ty * 31) % 23 === 3) fill(px + 6, py + 6, 3, 3, reg.accent);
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
          fill(px + 2, py + 2, TILE - 4, TILE - 4, '#38bdf8');
          if ((tx * 7 + ty * 13) % 5 === 0) fill(px + 5, py + 6, 5, 2, '#fb923c');
        } else if (onBridge) {
          fill(px, py, TILE, TILE, '#7f1d1d');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#dc2626');
          fill(px + 2, py + 1, TILE - 4, 2, '#fde047');
        } else if (onZen) {
          fill(px, py, TILE, TILE, '#cbd5e1');
          fill(px + 1, py + 2, TILE - 2, 2, '#94a3b8');
          fill(px + 1, py + 8, TILE - 2, 2, '#94a3b8');
        } else if (onBlossomPath) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 17 + ty * 31) % 23 === 3) fill(px + 6, py + 6, 3, 3, reg.accent);
        }
      } else {
        // shadowisles
        const onPier = dy === 3 && dx >= 1 && dx <= 6;
        const onCobble =
          (Math.abs(dx + 4) <= 3 && dy >= 1 && dy <= 5) ||
          (Math.abs(dy - 2) <= 1 && dx >= -7 && dx <= 3);
        if (onPier) {
          fill(px, py, TILE, TILE, '#451a03');
          fill(px + 1, py + 2, TILE - 2, TILE - 4, '#78350f');
        } else if (onCobble) {
          fill(px, py, TILE, TILE, reg.roadDark);
          fill(px + 1, py + 1, TILE - 2, TILE - 2, reg.road);
        } else {
          fill(px, py, TILE, TILE, (tx + ty) % 2 === 0 ? reg.grassA : reg.grassB);
          if ((tx * 11 + ty * 17) % 27 === 0) {
            fill(px + 2, py + 4, 12, 8, '#065f46');
            fill(px + 5, py + 6, 6, 4, '#34d399');
          }
        }
      }
    }
  }

  // Sea lanes connecting regions
  c.save();
  c.setLineDash([4, 6]);
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(125, 211, 252, 0.25)';
  for (const [aId, bId] of SEA_LANES) {
    const ra = RUNETERRA_REGIONS.find((r) => r.id === aId);
    const rb = RUNETERRA_REGIONS.find((r) => r.id === bId);
    if (!ra || !rb) continue;
    c.beginPath();
    c.moveTo(ra.cx * TILE, ra.cy * TILE);
    c.lineTo(rb.cx * TILE, rb.cy * TILE);
    c.stroke();
  }
  c.restore();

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
      topY = by - 26;
      fill(bx + 6, by + 10, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      for (const sx of [bx - 4, bx + bw - 22]) {
        fill(sx, by - 24, 26, bh + 18, '#10131a');
        fill(sx + 2, by - 10, 22, bh + 2, '#e2e8f0');
        fill(sx + 4, by - 10, 6, bh + 2, '#f8fafc');
        fill(sx + 2, by - 22, 22, 12, '#1e40af');
        fill(sx + 6, by - 26, 14, 6, '#f59e0b');
        fill(sx + 11, by - 30, 4, 5, '#fde047');
      }
      fill(bx + 18, by, bw - 36, bh, '#10131a');
      fill(bx + 20, by + 40, bw - 40, bh - 42, '#e2e8f0');
      fill(bx + 20, by + bh - 10, bw - 40, 8, '#94a3b8');
      fill(bx + 20, by + 2, bw - 40, 38, '#1d4ed8');
      fill(bx + 24, by + 6, bw - 48, 6, '#3b82f6');
      fill(bx + 20, by + 38, bw - 40, 4, '#f59e0b');
      for (const px of [bx + 28, bx + 46, bx + bw - 54, bx + bw - 36]) {
        fill(px, by + 42, 8, bh - 52, '#cbd5e1');
        fill(px + 2, by + 42, 3, bh - 52, '#f8fafc');
      }
      fill(cx - 14, by + bh - 38, 28, 28, '#10131a');
      fill(cx - 12, by + bh - 36, 24, 26, '#1e293b');
      fill(cx - 8, by + bh - 46, 16, 6, '#f59e0b');

      const ax = cx - 172;
      const ay = cy - 4 * TILE;
      fill(ax + 4, ay + 6, 76, 62, 'rgba(10, 13, 20, 0.38)');
      fill(ax, ay, 76, 62, '#10131a');
      fill(ax + 2, ay + 20, 72, 40, '#cbd5e1');
      fill(ax + 2, ay + 2, 72, 18, '#1e40af');
      fill(ax + 2, ay + 19, 72, 3, '#f59e0b');
      fill(ax + 28, ay + 36, 20, 24, '#1e293b');
      fill(ax + 10, ay + 28, 10, 12, '#38bdf8');
    } else if (reg.id === 'ionia') {
      const bx = cx - 176;
      const by = cy - 6 * TILE;
      const bw = 128;
      const bh = 96;
      topY = by - 24;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.42)');
      fill(bx + 8, by + 40, bw - 16, bh - 40, '#10131a');
      fill(bx + 12, by + 48, bw - 24, bh - 50, '#e7e5e4');
      fill(bx - 4, by + 36, bw + 8, 12, '#10131a');
      fill(bx - 2, by + 38, bw + 4, 8, '#be185d');
      fill(bx + 2, by + 38, bw - 4, 2, '#f472b6');
      fill(bx + 22, by + 12, bw - 44, 24, '#10131a');
      fill(bx + 24, by + 20, bw - 48, 14, '#e7e5e4');
      fill(bx + 12, by + 10, bw - 24, 12, '#10131a');
      fill(bx + 14, by + 12, bw - 28, 8, '#be185d');
      fill(bx + bw / 2 - 20, by - 12, 40, 22, '#10131a');
      fill(bx + bw / 2 - 18, by - 10, 36, 18, '#9d174d');
      fill(bx + bw / 2 - 3, by - 22, 6, 12, '#f59e0b');
      fill(bx + bw / 2 - 10, by + bh - 28, 20, 26, '#10131a');
      fill(bx + bw / 2 - 8, by + bh - 26, 16, 22, '#fde68a');

      const dx2 = cx + 48;
      const dy2 = cy - 6 * TILE;
      fill(dx2 + 4, dy2 + 8, 108, 76, 'rgba(10, 13, 20, 0.38)');
      fill(dx2, dy2 + 18, 108, 62, '#10131a');
      fill(dx2 + 2, dy2 + 34, 104, 44, '#d6d3d1');
      fill(dx2 - 6, dy2 + 14, 120, 20, '#10131a');
      fill(dx2 - 4, dy2 + 16, 116, 16, '#065f46');
      fill(dx2 - 2, dy2 + 16, 112, 4, '#34d399');
      fill(dx2 + 42, dy2 + 48, 24, 30, '#292524');
      fill(dx2 + 46, dy2 + 52, 16, 22, '#fde68a');

      const tx2 = cx - 108;
      const ty2 = cy + 3 * TILE;
      fill(tx2, ty2, 8, 36, '#991b1b');
      fill(tx2 + 32, ty2, 8, 36, '#991b1b');
      fill(tx2 - 6, ty2 - 4, 52, 8, '#dc2626');
      fill(tx2 - 2, ty2 + 6, 44, 5, '#b91c1c');
    } else if (reg.id === 'noxus') {
      const bx = cx - 164;
      const by = cy - 8 * TILE;
      const bw = 136;
      const bh = 96;
      topY = by - 20;
      plaqueCx = cx - 40;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      fill(bx + 4, by + 8, bw - 8, bh - 8, '#10131a');
      fill(bx + 8, by + 12, bw - 16, bh - 14, '#27272a');
      fill(bx + bw / 2 - 26, by - 14, 52, 28, '#10131a');
      fill(bx + bw / 2 - 24, by - 12, 48, 24, '#3f3f46');
      for (let sx = bx + 10; sx < bx + bw - 16; sx += 20) {
        fill(sx, by - 4, 10, 14, '#10131a');
        fill(sx + 2, by - 2, 6, 10, '#52525b');
      }
      fill(bx + 20, by + 26, 12, 38, '#dc2626');
      fill(bx + bw - 32, by + 26, 12, 38, '#dc2626');
      fill(bx + bw / 2 - 14, by + bh - 36, 28, 36, '#10131a');
      fill(bx + bw / 2 - 10, by + bh - 32, 20, 30, '#ea580c');
      fill(bx + bw / 2 - 5, by + bh - 22, 10, 18, '#fde047');

      const fx = cx + 44;
      const fy = cy + 1 * TILE;
      fill(fx + 4, fy + 6, 104, 68, 'rgba(10, 13, 20, 0.42)');
      fill(fx, fy + 16, 104, 56, '#10131a');
      fill(fx + 2, fy + 18, 100, 52, '#27272a');
      fill(fx + 76, fy - 12, 18, 32, '#10131a');
      fill(fx + 78, fy - 10, 14, 28, '#52525b');
      fill(fx + 80, fy - 14, 10, 4, '#ea580c');
      fill(fx + 24, fy + 38, 28, 32, '#7c2d12');
      fill(fx + 28, fy + 44, 20, 22, '#f97316');
    } else if (reg.id === 'shurima') {
      const bx = cx + 32;
      const by = cy - 7 * TILE;
      const bw = 136;
      const bh = 96;
      topY = by - 16;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.42)');
      fill(bx + 4, by + 48, bw - 8, bh - 48, '#10131a');
      fill(bx + 6, by + 50, bw - 12, bh - 52, '#c29b53');
      fill(bx + 18, by + 24, bw - 36, 26, '#10131a');
      fill(bx + 20, by + 26, bw - 40, 22, '#d4b475');
      fill(bx + 34, by + 4, bw - 68, 22, '#10131a');
      fill(bx + 36, by + 6, bw - 72, 18, '#f59e0b');
      for (const ox of [bx + 10, bx + bw - 24]) {
        fill(ox, by + 10, 14, bh - 16, '#10131a');
        fill(ox + 2, by + 12, 10, bh - 20, '#d97706');
        fill(ox + 4, by + 20, 6, 20, '#2dd4bf');
      }
      fill(bx + bw / 2 - 14, by + bh - 34, 28, 34, '#10131a');
      fill(bx + bw / 2 - 10, by + bh - 28, 20, 26, '#0e7490');

      const wx = cx - 166;
      const wy = cy - 5 * TILE;
      fill(wx + 4, wy + 6, 88, 62, 'rgba(10, 13, 20, 0.38)');
      fill(wx, wy + 12, 88, 56, '#10131a');
      fill(wx + 2, wy + 14, 84, 52, '#d4b475');
      fill(wx + 18, wy, 52, 16, '#f59e0b');
      fill(wx + 32, wy + 34, 24, 32, '#0e7490');
    } else if (reg.id === 'icathia') {
      const bx = cx - 56;
      const by = cy - 8 * TILE;
      const bw = 120;
      const bh = 88;
      topY = by - 20;
      fill(bx + 6, by + 8, bw - 4, bh - 4, 'rgba(10, 13, 20, 0.44)');
      fill(bx + 10, by + 14, bw - 20, bh - 14, '#10131a');
      fill(bx + 12, by + 16, bw - 24, bh - 18, '#584466');
      fill(bx + bw / 2 - 18, by - 12, 36, 32, '#10131a');
      fill(bx + bw / 2 - 16, by - 10, 32, 28, '#6b21a8');
      fill(bx + bw / 2 - 5, by - 4, 10, 22, '#c084fc');
      for (const lx of [bx + 2, bx + bw - 18]) {
        fill(lx, by + 6, 16, bh - 10, '#10131a');
        fill(lx + 2, by + 16, 12, bh - 22, '#78350f');
        fill(lx + 3, by + 8, 10, 10, '#f59e0b');
        fill(lx + 5, by + 10, 6, 6, '#fef08a');
      }
      fill(bx + bw / 2 - 12, by + bh - 32, 24, 32, '#10131a');
      fill(bx + bw / 2 - 8, by + bh - 28, 16, 26, '#a855f7');

      const rx2 = cx - 172;
      const ry2 = cy - 3 * TILE;
      for (const px of [rx2, rx2 + 26, rx2 + 52]) {
        fill(px, ry2, 14, 48, '#10131a');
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
      fill(bx + 10, by + 14, bw - 20, bh - 14, '#10131a');
      fill(bx + 12, by + 16, bw - 24, bh - 18, '#1e293b');
      for (const sx of [bx + 4, bx + bw / 2 - 9, bx + bw - 20]) {
        const hBoost = sx === bx + bw / 2 - 9 ? 24 : 14;
        fill(sx, by - hBoost, 16, bh + hBoost - 12, '#10131a');
        fill(sx + 2, by - hBoost + 2, 12, bh + hBoost - 16, '#334155');
        fill(sx + 5, by - hBoost + 6, 6, 12, '#10b981');
      }
      fill(bx + 24, by + 40, 10, 28, '#34d399');
      fill(bx + bw - 34, by + 40, 10, 28, '#34d399');
      fill(bx + bw / 2 - 12, by + bh - 34, 24, 34, '#10131a');
      fill(bx + bw / 2 - 8, by + bh - 28, 16, 26, '#10b981');

      const mx = cx - 156;
      const my = cy - 5 * TILE;
      fill(mx, my + 8, 68, 52, '#10131a');
      fill(mx + 2, my + 10, 64, 48, '#334155');
      fill(mx + 24, my - 4, 20, 14, '#065f46');
      fill(mx + 26, my + 32, 16, 26, '#34d399');
      for (const gx of [mx - 18, mx + 78, mx + 96]) {
        fill(gx, my + 44, 10, 16, '#475569');
        fill(gx + 3, my + 40, 4, 4, '#34d399');
      }
    }

    const label = `${reg.name.toUpperCase()} · ${reg.repo}`;
    const lw = label.length * 5.6 + 16;
    const lx = plaqueCx - Math.floor(lw / 2);
    const ly = topY - 18;
    fill(lx, ly, lw, 14, '#10131a');
    fill(lx + 1, ly + 1, lw - 2, 12, reg.accent);
    fill(lx + 2, ly + 2, lw - 4, 10, '#141415');
    ctx2d.fillStyle = '#f4f4f5';
    ctx2d.font = 'bold 8px monospace';
    ctx2d.fillText(label, lx + 8, ly + 10);
  }

  for (const reg of RUNETERRA_REGIONS) {
    drawRegionCitadel(reg);
  }

  return off;
}

function buildMinimapCache(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = MAP_W;
  off.height = MAP_H;
  const mc = off.getContext('2d', { alpha: false });
  if (!mc) return off;
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const reg = regionAt(tx, ty);
      mc.fillStyle = reg ? reg.grassA : '#0d1e33';
      mc.fillRect(tx, ty, 1, 1);
    }
  }
  for (const reg of RUNETERRA_REGIONS) {
    mc.fillStyle = reg.accent;
    mc.fillRect(reg.cx - 4, reg.cy - 6, 8, 5);
  }
  return off;
}

function drawPixelMonster(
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

  const pxr = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  if (kind === 0) {
    pxr(-10, -24, 20, 22, '#10131a');
    pxr(-9, -23, 18, 20, '#475569');
    pxr(-7, -21, 14, 15, '#64748b');
    pxr(-12, -18, 4, 11, '#334155');
    pxr(8, -18, 4, 11, '#334155');
    pxr(-5, -17, 3, 2, '#38bdf8');
    pxr(2, -17, 3, 2, '#38bdf8');
    pxr(-3, -12, 6, 5, '#2563eb');
    pxr(-2, -11, 4, 3, '#7dd3fc');
  } else if (kind === 1) {
    pxr(-10, -25, 20, 23, '#10131a');
    pxr(-9, -24, 18, 21, '#7f1d1d');
    pxr(-7, -21, 14, 16, '#b91c1c');
    pxr(-11, -28, 4, 5, '#fb923c');
    pxr(7, -28, 4, 5, '#fb923c');
    pxr(-5, -18, 3, 2, '#fde047');
    pxr(2, -18, 3, 2, '#fde047');
    pxr(-3, -13, 6, 4, '#f97316');
  } else if (kind === 2) {
    pxr(-10, -18, 20, 17, '#10131a');
    pxr(-9, -17, 18, 15, '#581c87');
    pxr(-7, -15, 14, 10, '#7e22ce');
    pxr(-4, -14, 8, 4, '#a855f7');
    pxr(-9, -7, 3, 4, '#cbd5e1');
    pxr(6, -7, 3, 4, '#cbd5e1');
    pxr(-5, -11, 3, 2, '#2dd4bf');
    pxr(2, -11, 3, 2, '#2dd4bf');
  } else {
    pxr(-10, -19, 20, 18, '#10131a');
    pxr(-9, -18, 18, 16, '#15803d');
    pxr(-7, -16, 14, 11, '#22c55e');
    pxr(-6, -21, 5, 4, '#16a34a');
    pxr(1, -21, 5, 4, '#16a34a');
    pxr(-5, -20, 3, 2, '#facc15');
    pxr(2, -20, 3, 2, '#facc15');
    pxr(-5, -11, 10, 4, '#bbf7d0');
    pxr(4, -15, 2, 2, '#7e22ce');
  }

  if (hitFlashRatio > 0.02) {
    ctx.globalAlpha = clamp01(hitFlashRatio) * 0.72;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10, -24, 20, 22);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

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

      // Animated Shurima Sun Disc over Eastern Ziggurat Apex
      const shur = RUNETERRA_REGIONS.find((reg) => reg.id === 'shurima');
      if (shur) {
        const hx = shur.cx * TILE + 100 - ox;
        const hy = (shur.cy - 7) * TILE - 18 - oy;
        if (hx > -48 && hy > -48 && hx < canvas.width + 48 && hy < canvas.height + 48) {
          ctx.save();
          ctx.translate(hx, hy);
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
          ctx.fillRect(-3, -3, 6, 6);
          ctx.restore();
        }
      }

      // Biome-specific region foliage & landmarks
      for (let i = 0; i < REGION_TREES.length; i++) {
        const t = REGION_TREES[i]!;
        const px = t.tx * TILE - ox;
        const py = t.ty * TILE - oy;
        if (px < -24 || py < -24 || px > canvas.width + 24 || py > canvas.height + 24) continue;
        const sway = Math.sin(nowSec * 2.1 + i) * 0.8;
        const rid = t.reg.id;
        if (rid === 'noxus') {
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + 3, py - 4, 10, 22);
          ctx.fillRect(px + 5, py - 9, 6, 6);
          ctx.fillStyle = '#27272a';
          ctx.fillRect(px + 4, py - 3, 8, 20);
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(px + 7, py + 2, 2, 10);
        } else if (rid === 'icathia') {
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + 4, py - 5, 8, 22);
          ctx.fillStyle = '#7e22ce';
          ctx.fillRect(px + 5, py - 4, 6, 20);
          ctx.fillStyle = '#d8b4fe';
          ctx.fillRect(px + 6, py - 2, 2, 14);
        } else if (rid === 'shurima') {
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + 6, py + 2, 4, 16);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 7, py + 3, 2, 14);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(px + sway, py - 1, 16, 4);
          ctx.fillRect(px + sway + 3, py - 4, 10, 4);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(px + sway + 2, py - 3, 6, 2);
        } else if (rid === 'shadowisles') {
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + 6, py + 2, 4, 16);
          ctx.fillRect(px + 2, py + 4, 12, 3);
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 7, py + 3, 2, 14);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(px + 6 + sway, py - 3, 4, 4);
        } else {
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + 5, py + 9, 6, 10);
          ctx.fillStyle = '#451a03';
          ctx.fillRect(px + 6, py + 9, 4, 9);
          ctx.fillStyle = '#10131a';
          ctx.fillRect(px + sway - 2, py - 5, 20, 16);
          ctx.fillStyle = t.reg.treeDk;
          ctx.fillRect(px + sway - 1, py - 4, 18, 14);
          ctx.fillStyle = t.reg.treeMid;
          ctx.fillRect(px + sway, py - 4, 16, 11);
          ctx.fillStyle = t.reg.treeHi;
          ctx.fillRect(px + sway + 1, py - 5, 9, 6);
        }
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
          ctx.fillStyle = 'rgba(37, 99, 235, 0.24)';
          ctx.fillRect(Math.round(px - 11), Math.round(py - 4), 22, 9);
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(px - 11), Math.round(py - 4), 22, 9);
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
        r(bx, by, 13, 10, '#10131a');
        r(bx + 1, by + 1, 11, 8, '#f8fafc');
        r(bx + 4, by + 3, 5, 4, STATUS_WORLD_COLOR[a.status] ?? '#62aef0');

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
          const tagW = tw + 6;
          const tagX = Math.round(px - tagW / 2);
          const tagY = Math.round(py + 7);
          ctx.fillStyle = isSelectedAgent ? 'rgba(37, 99, 235, 0.92)' : 'rgba(20, 20, 21, 0.84)';
          ctx.fillRect(tagX, tagY, tagW, 9);
          ctx.fillStyle = '#fafafa';
          ctx.fillText(label, tagX + 3, tagY + 6.5);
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
      miniCtx.strokeStyle = '#ffffff';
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
        showTooltip(`${hitAgent.name} · ${hitAgent.occupation} (${hitAgent.zone})`, e.clientX + 12, e.clientY - 28);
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
      className="relative flex h-[calc(100vh-57px)] w-full flex-1 bg-[#141415] p-2.5"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab rounded-xl active:cursor-grabbing"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Top Floating Runeterra Regions Toolbar */}
      <div className="pointer-events-none absolute top-5 right-5 left-5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl bg-[#141415]/90 p-1 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => focusWorldAtlas()}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              activeRegionId === 'world'
                ? 'bg-[#2563eb] text-white'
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
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[#2563eb] text-white'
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

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#141415]/90 p-1 shadow-lg backdrop-blur-md">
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
      <div className="absolute bottom-5 left-5 z-10 flex flex-col gap-1 rounded-xl bg-[#141415]/90 p-1.5 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#a1a1aa]">
          <span>Runeterra Map</span>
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
          className="h-[115px] w-[184px] cursor-pointer rounded-lg"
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
