import * as THREE from 'three';
import { type Point, STUDIO_ROOMS } from './floorEngine.js';

const WORLD_SCALE = 36;
const FLOOR_CENTER_X = 480;
const FLOOR_CENTER_Y = 270;

export function floorToWorld(pt: Point): { x: number; z: number } {
  return {
    x: (pt.x - FLOOR_CENTER_X) / WORLD_SCALE,
    z: (pt.y - FLOOR_CENTER_Y) / WORLD_SCALE,
  };
}

export function worldToFloor(x: number, z: number): Point {
  return {
    x: x * WORLD_SCALE + FLOOR_CENTER_X,
    y: z * WORLD_SCALE + FLOOR_CENTER_Y,
  };
}

function createSimsLawnTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stripeW = 64;
    for (let x = 0; x < 512; x += stripeW) {
      ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#74BF58' : '#68B34D';
      ctx.fillRect(x, 0, stripeW, 512);
    }
    // Subtle sunlit grass tufts
    ctx.fillStyle = 'rgba(255, 255, 220, 0.12)';
    for (let i = 0; i < 160; i += 1) {
      const gx = (i * 73) % 512;
      const gy = (i * 137) % 512;
      ctx.fillRect(gx, gy, 3, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOakFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F3E5D0';
    ctx.fillRect(0, 0, 512, 512);

    const plankHeight = 64;
    for (let row = 0; row < 8; row += 1) {
      const y = row * plankHeight;
      ctx.fillStyle = row % 2 === 0 ? '#F2E3CC' : '#EAD7BD';
      ctx.fillRect(0, y, 512, plankHeight);

      ctx.strokeStyle = 'rgba(176, 146, 114, 0.25)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 3; g += 1) {
        const gy = y + 14 + g * 18;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(170, gy + 3, 340, gy - 3, 512, gy);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(182, 154, 124, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();

      const jointX = (row * 192 + 128) % 512;
      ctx.beginPath();
      ctx.moveTo(jointX, y);
      ctx.lineTo(jointX, y + plankHeight);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoomTileTexture(
  variant: 'herringbone' | 'walnut' | 'terrazzo' | 'checker' | 'cafe' | 'slate',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (variant === 'herringbone') {
      ctx.fillStyle = '#E8CEAA';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(160, 120, 80, 0.35)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 64) {
          ctx.fillStyle = (x + y) % 128 === 0 ? '#E5C69D' : '#EDD5B4';
          ctx.fillRect(x, y, 64, 32);
          ctx.strokeRect(x, y, 64, 32);
        }
      }
    } else if (variant === 'walnut') {
      ctx.fillStyle = '#C69E75';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? '#C2986F' : '#CCA47C';
        ctx.fillRect(0, y, 256, 32);
        ctx.strokeStyle = 'rgba(105, 72, 44, 0.4)';
        ctx.strokeRect(0, y, 256, 32);
      }
    } else if (variant === 'terrazzo') {
      ctx.fillStyle = '#F7F4EF';
      ctx.fillRect(0, 0, 256, 256);
      const chips = ['#FF385C', '#F59E0B', '#38BDF8', '#CBD5E1', '#10B981'];
      for (let i = 0; i < 95; i += 1) {
        ctx.fillStyle = chips[i % chips.length]!;
        ctx.fillRect((i * 53) % 248, (i * 89) % 248, 6, 5);
      }
    } else if (variant === 'checker' || variant === 'cafe') {
      const c1 = variant === 'cafe' ? '#FAF3E8' : '#FDF8F2';
      const c2 = variant === 'cafe' ? '#EADBC8' : '#F3DFCC';
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? c1 : c2;
          ctx.fillRect(x, y, 64, 64);
        }
      }
    } else {
      ctx.fillStyle = '#333945';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.strokeRect(x, y, 64, 64);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKanbanBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(85, 10);
    ctx.lineTo(85, 118);
    ctx.moveTo(170, 10);
    ctx.lineTo(170, 118);
    ctx.stroke();

    const notes: Array<[number, number, string]> = [
      [14, 18, '#FDE047'],
      [14, 52, '#FDBA74'],
      [98, 22, '#7DD3FC'],
      [98, 58, '#F9A8D4'],
      [184, 24, '#86EFAC'],
      [184, 60, '#86EFAC'],
    ];
    for (const [nx, ny, col] of notes) {
      ctx.fillStyle = col;
      ctx.fillRect(nx, ny, 56, 26);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorScreenTexture(
  variant: 'code' | 'diff' | 'comms' | 'vertical',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = variant === 'vertical' ? 384 : 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141B29';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (variant === 'code') {
      const colors = ['#34D399', '#60A5FA', '#F472B6', '#FBBF24'];
      for (let i = 0; i < 8; i += 1) {
        ctx.fillStyle = colors[i % colors.length]!;
        ctx.fillRect(18, 18 + i * 16, 70 + ((i * 37) % 130), 6);
      }
    } else if (variant === 'diff') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.fillRect(14, 24, 228, 34);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(22, 36, 160, 7);
      ctx.fillStyle = 'rgba(255, 56, 92, 0.25)';
      ctx.fillRect(14, 68, 228, 28);
      ctx.fillStyle = '#FF385C';
      ctx.fillRect(22, 79, 130, 7);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(22, 114, 180, 7);
    } else if (variant === 'vertical') {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#FF385C');
      grad.addColorStop(1, '#4F46E5');
      ctx.fillStyle = grad;
      ctx.fillRect(16, 16, canvas.width - 32, canvas.height - 86);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(36, canvas.height - 120, canvas.width - 72, 14);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(48, canvas.height - 96, canvas.width - 96, 12);
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(18, 22, 140, 18);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(86, 54, 148, 18);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(18, 90, 175, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addWallSegment(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  height: number,
  material: THREE.Material,
  trimMaterial: THREE.Material,
  thickness = 0.14,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.05) {
    return;
  }

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(length, height, thickness),
    material,
  );
  wall.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
  wall.rotation.y = -Math.atan2(dz, dx);
  wall.castShadow = true;
  wall.receiveShadow = true;
  parent.add(wall);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(length + 0.02, 0.06, thickness + 0.04),
    trimMaterial,
  );
  trim.position.set((x1 + x2) / 2, height + 0.03, (z1 + z2) / 2);
  trim.rotation.y = wall.rotation.y;
  parent.add(trim);
}

function addOakDesk(
  parent: THREE.Group,
  floorPt: Point,
  screenVariant: 'code' | 'diff' | 'comms' | 'vertical',
  chairColor = 0x3b82f6,
): THREE.MeshStandardMaterial {
  const { x, z } = floorToWorld(floorPt);
  const group = new THREE.Group();
  group.position.set(x, 0, z - 0.55);

  const oakMat = new THREE.MeshStandardMaterial({
    color: 0xe2c4a2,
    roughness: 0.62,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.48,
    metalness: 0.25,
  });

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.82), oakMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  for (const lx of [-0.76, 0.76]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10),
        legMat,
      );
      leg.position.set(lx, 0.36, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.2, 0.08),
    legMat,
  );
  stand.position.set(0, 0.87, -0.2);
  group.add(stand);

  const isVertical = screenVariant === 'vertical';
  const monitorW = isVertical ? 0.52 : 1.05;
  const monitorH = isVertical ? 0.82 : 0.56;

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(monitorW + 0.06, monitorH + 0.06, 0.04),
    legMat,
  );
  bezel.position.set(0, 0.78 + monitorH / 2 + 0.14, -0.2);
  bezel.castShadow = true;
  group.add(bezel);

  const screenTex = createMonitorScreenTexture(screenVariant);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(monitorW, monitorH),
    screenMat,
  );
  screen.position.set(0, bezel.position.y, -0.178);
  group.add(screen);

  // Desk mug + mini lamp
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.04, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0xff385c, roughness: 0.4 }),
  );
  mug.position.set(0.62, 0.82, 0.12);
  group.add(mug);

  // Sims-colored upholstered chair
  const chairMat = new THREE.MeshStandardMaterial({
    color: chairColor,
    roughness: 0.78,
  });
  const chairSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.08, 0.48),
    chairMat,
  );
  chairSeat.position.set(0, 0.44, 0.68);
  chairSeat.castShadow = true;
  group.add(chairSeat);

  const chairBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.07),
    chairMat,
  );
  chairBack.position.set(0, 0.7, 0.9);
  chairBack.castShadow = true;
  group.add(chairBack);

  const chairStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10),
    legMat,
  );
  chairStem.position.set(0, 0.21, 0.68);
  group.add(chairStem);

  parent.add(group);
  return screenMat;
}

function addPlant(parent: THREE.Group, floorPt: Point, scale = 1): void {
  const { x, z } = floorToWorld(floorPt);
  const plant = new THREE.Group();
  plant.position.set(x, 0, z);
  plant.scale.setScalar(scale);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.21, 0.42, 16),
    new THREE.MeshStandardMaterial({ color: 0xe68a5c, roughness: 0.82 }),
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  plant.add(pot);

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x3b8c47,
    roughness: 0.68,
  });
  const offsets: Array<[number, number, number, number]> = [
    [0, 0.62, 0, 0.28],
    [-0.18, 0.56, 0.14, 0.2],
    [0.19, 0.58, -0.12, 0.22],
    [0.06, 0.74, 0.12, 0.19],
  ];
  for (const [lx, ly, lz, r] of offsets) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    leaf.position.set(lx, ly, lz);
    leaf.castShadow = true;
    plant.add(leaf);
  }

  parent.add(plant);
}

function addSimsTree(
  parent: THREE.Group,
  wx: number,
  wz: number,
  scale = 1,
): void {
  const tree = new THREE.Group();
  tree.position.set(wx, -0.45, wz);
  tree.scale.setScalar(scale);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x7c5438, roughness: 0.9 }),
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  const canopyMat1 = new THREE.MeshStandardMaterial({
    color: 0x4ca94d,
    roughness: 0.78,
  });
  const canopyMat2 = new THREE.MeshStandardMaterial({
    color: 0x62bd58,
    roughness: 0.78,
  });
  const blobs: Array<[number, number, number, number, boolean]> = [
    [0, 2.4, 0, 1.05, true],
    [-0.65, 2.05, 0.35, 0.72, false],
    [0.65, 2.1, -0.25, 0.75, false],
    [0.15, 2.95, 0.2, 0.68, true],
  ];
  for (const [bx, by, bz, r, alt] of blobs) {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      alt ? canopyMat2 : canopyMat1,
    );
    mesh.position.set(bx, by, bz);
    mesh.castShadow = true;
    tree.add(mesh);
  }
  parent.add(tree);
}

function addFlowerBush(
  parent: THREE.Group,
  wx: number,
  wz: number,
  flowerColor: number,
): void {
  const bush = new THREE.Group();
  bush.position.set(wx, -0.45, wz);

  const base = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0x459b47, roughness: 0.8 }),
  );
  base.scale.set(1.2, 0.78, 1.2);
  base.position.y = 0.32;
  base.castShadow = true;
  bush.add(base);

  const flowerMat = new THREE.MeshStandardMaterial({
    color: flowerColor,
    roughness: 0.6,
  });
  for (const [fx, fy, fz] of [
    [-0.22, 0.52, 0.18],
    [0.2, 0.5, 0.22],
    [0, 0.62, -0.05],
    [0.24, 0.45, -0.18],
  ] as const) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), flowerMat);
    f.position.set(fx, fy, fz);
    bush.add(f);
  }
  parent.add(bush);
}

export interface StudioSceneHandles {
  root: THREE.Group;
  floorMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  screenMatsByAgent: Record<string, THREE.MeshStandardMaterial>;
  steamPuffs: THREE.Mesh[];
  serverLeds: THREE.MeshStandardMaterial[];
}

export function buildStudioEnvironment(scene: THREE.Scene): StudioSceneHandles {
  const root = new THREE.Group();
  scene.add(root);

  // Exterior Sims Neighborhood Lawn
  const lawnTex = createSimsLawnTexture();
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 44),
    new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.92 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.49, 0);
  lawn.receiveShadow = true;
  root.add(lawn);

  // Stepping-stone front garden path (leading south from entrance)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe7dfd3,
    roughness: 0.85,
  });
  for (let i = 0; i < 6; i += 1) {
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.05, 0.65),
      stoneMat,
    );
    stone.position.set(0, -0.425, 8.6 + i * 1.1);
    stone.receiveShadow = true;
    root.add(stone);
  }

  // Front Yard Patio Table + Striped Umbrella (Sims Outdoor Living!)
  const patioGroup = new THREE.Group();
  patioGroup.position.set(-7.6, -0.45, 10.6);
  const patioDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 0.05, 24),
    new THREE.MeshStandardMaterial({ color: 0xe3d5c3, roughness: 0.88 }),
  );
  patioDeck.position.y = 0.025;
  patioDeck.receiveShadow = true;
  patioGroup.add(patioDeck);

  const patioTable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 0.05, 20),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
  );
  patioTable.position.y = 0.72;
  patioTable.castShadow = true;
  patioGroup.add(patioTable);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.25, 10),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5 }),
  );
  pole.position.y = 1.12;
  patioGroup.add(pole);

  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.35, 0.48, 12),
    new THREE.MeshStandardMaterial({ color: 0xff385c, roughness: 0.75 }),
  );
  umbrella.position.y = 2.22;
  umbrella.castShadow = true;
  patioGroup.add(umbrella);
  root.add(patioGroup);

  // Stylized Sims Backyard & Side Yard Trees + Flowering Bushes
  addSimsTree(root, -16.8, -6.5, 1.15);
  addSimsTree(root, -16.2, 4.5, 0.95);
  addSimsTree(root, 16.6, -5.8, 1.2);
  addSimsTree(root, 16.4, 5.2, 1.0);
  addSimsTree(root, -10.5, -11.5, 1.1);
  addSimsTree(root, 10.8, -11.2, 1.05);

  addFlowerBush(root, -14.6, 1.0, 0xf472b6);
  addFlowerBush(root, -4.5, 8.4, 0xfacc15);
  addFlowerBush(root, 4.5, 8.4, 0xa78bfa);
  addFlowerBush(root, 14.5, 0.5, 0xf472b6);

  // House Stone Foundation Plinth (top at y = -0.04, safely below floorMesh at y = 0)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(27.8, 0.44, 16.2),
    new THREE.MeshStandardMaterial({ color: 0x9c8e7e, roughness: 0.92 }),
  );
  plinth.position.set(0, -0.26, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  root.add(plinth);

  // Base Walkable Oak Floor (raycast target)
  const floorTex = createOakFloorTexture();
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(26.8, 15.2),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 }),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  floorMesh.userData['walkableFloor'] = true;
  root.add(floorMesh);

  // Distinct Sims Build-Mode Room Flooring Overlays
  const roomFloorStyle: Record<
    string,
    'herringbone' | 'walnut' | 'terrazzo' | 'checker' | 'cafe' | 'slate'
  > = {
    engineering: 'herringbone',
    vcs: 'walnut',
    approval: 'terrazzo',
    comms: 'checker',
    lounge: 'cafe',
    media: 'slate',
  };
  for (const room of Object.values(STUDIO_ROOMS)) {
    const tl = floorToWorld({ x: room.bounds.x, y: room.bounds.y });
    const br = floorToWorld({
      x: room.bounds.x + room.bounds.w,
      y: room.bounds.y + room.bounds.h,
    });
    const w = Math.abs(br.x - tl.x);
    const d = Math.abs(br.z - tl.z);
    const tileTex = createRoomTileTexture(roomFloorStyle[room.id] ?? 'herringbone');
    const overlay = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        map: tileTex,
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.set((tl.x + br.x) / 2, 0.018, (tl.z + br.z) / 2);
    overlay.receiveShadow = true;
    root.add(overlay);
  }

  // Central Corridor Runner Rug
  const corridor = new THREE.Mesh(
    new THREE.BoxGeometry(25.2, 0.014, 1.35),
    new THREE.MeshStandardMaterial({
      color: 0xf7efe4,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  corridor.position.set(0, 0.016, 0.1);
  corridor.receiveShadow = true;
  root.add(corridor);

  // Architectural Walls (Sims Cutaway Dollhouse Style)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xfffcf8,
    roughness: 0.86,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd9b896,
    roughness: 0.65,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.08,
  });

  // Back North Full-Height Wall with Sims Picture Windows & Curtains
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(26.8, 2.55, 0.18),
    wallMat,
  );
  backWall.position.set(0, 1.275, -7.55);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const windowFrameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.5,
    roughness: 0.1,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    roughness: 0.9,
  });
  for (const wx of [-9, -3.5, 3.5, 9]) {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.45, 0.22),
      windowFrameMat,
    );
    frame.position.set(wx, 1.45, -7.55);
    root.add(frame);

    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(3.16, 1.25, 0.24),
      windowGlassMat,
    );
    pane.position.set(wx, 1.45, -7.55);
    root.add(pane);

    for (const cx of [-1.62, 1.62]) {
      const curtain = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 1.55, 0.08),
        curtainMat,
      );
      curtain.position.set(wx + cx, 1.45, -7.42);
      root.add(curtain);
    }
  }

  // Painted Room Accent Wall Strips along North Wall
  const accentColors = [
    { x: -8.8, w: 7.4, color: 0xdbeafe }, // Engineering soft sky
    { x: 0.2, w: 7.2, color: 0xdcfce7 }, // VCS sage mint
    { x: 9.0, w: 7.4, color: 0xffe4e6 }, // Approval blush
  ];
  for (const ac of accentColors) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(ac.w, 0.95, 0.04),
      new THREE.MeshStandardMaterial({ color: ac.color, roughness: 0.85 }),
    );
    strip.position.set(ac.x, 0.48, -7.44);
    root.add(strip);
  }

  // Room Low Cutaway Partitions with Doorway Gaps
  for (const room of Object.values(STUDIO_ROOMS)) {
    const tl = floorToWorld({ x: room.bounds.x, y: room.bounds.y });
    const br = floorToWorld({
      x: room.bounds.x + room.bounds.w,
      y: room.bounds.y + room.bounds.h,
    });
    const door = floorToWorld(room.doorway);
    const mat = room.id === 'approval' ? glassMat : wallMat;
    const h = 1.05;

    addWallSegment(root, tl.x, tl.z, tl.x, br.z, h, mat, trimMat);
    addWallSegment(root, br.x, tl.z, br.x, br.z, h, mat, trimMat);

    const isTopRow = room.bounds.y < 260;
    const corridorZ = isTopRow ? br.z : tl.z;
    const outerZ = isTopRow ? tl.z : br.z;
    if (!isTopRow) {
      addWallSegment(root, tl.x, outerZ, br.x, outerZ, h, mat, trimMat);
    }
    addWallSegment(
      root,
      tl.x,
      corridorZ,
      door.x - 0.85,
      corridorZ,
      h,
      mat,
      trimMat,
    );
    addWallSegment(
      root,
      door.x + 0.85,
      corridorZ,
      br.x,
      corridorZ,
      h,
      mat,
      trimMat,
    );
  }

  // Engineering Bay Server Rack with Animated Status LEDs
  const serverLeds: THREE.MeshStandardMaterial[] = [];
  const rackPos = floorToWorld({ x: 52, y: 68 });
  const rack = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 1.55, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }),
  );
  rack.position.set(rackPos.x, 0.775, rackPos.z);
  rack.castShadow = true;
  root.add(rack);
  for (let li = 0; li < 4; li += 1) {
    const ledMat = new THREE.MeshStandardMaterial({
      color: li % 2 === 0 ? 0x22d43b : 0x38bdf8,
      emissive: li % 2 === 0 ? 0x22d43b : 0x38bdf8,
      emissiveIntensity: 0.9,
    });
    serverLeds.push(ledMat);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.02), ledMat);
    led.position.set(rackPos.x, 0.45 + li * 0.28, rackPos.z + 0.285);
    root.add(led);
  }

  // PR & VCS Studio Kanban Whiteboard on North Wall
  const kanbanPos = floorToWorld({ x: 484, y: 36 });
  const kanban = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.95, 0.06),
    new THREE.MeshStandardMaterial({
      map: createKanbanBoardTexture(),
      roughness: 0.35,
    }),
  );
  kanban.position.set(kanbanPos.x, 1.48, -7.42);
  root.add(kanban);

  // HITL Approval Glassroom Rug & Floating Coral Crystal
  const approvalCenter = floorToWorld({ x: 788, y: 148 });
  const approvalRug = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.3, 0.018, 36),
    new THREE.MeshStandardMaterial({
      color: 0xffe4e8,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  approvalRug.position.set(approvalCenter.x, 0.036, approvalCenter.z);
  approvalRug.receiveShadow = true;
  root.add(approvalRug);

  const approvalTable = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.07, 28),
    new THREE.MeshStandardMaterial({ color: 0xe2c4a2, roughness: 0.65 }),
  );
  approvalTable.position.set(approvalCenter.x, 0.74, approvalCenter.z);
  approvalTable.castShadow = true;
  root.add(approvalTable);

  const tableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 0.72, 16),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }),
  );
  tableBase.position.set(approvalCenter.x, 0.36, approvalCenter.z);
  root.add(tableBase);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff385c,
    emissive: 0xff385c,
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  const beaconMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    beaconMat,
  );
  beaconMesh.position.set(approvalCenter.x, 1.35, approvalCenter.z);
  beaconMesh.castShadow = true;
  root.add(beaconMesh);

  // Knowledge Hub & Espresso Atelier Rug, Espresso Bar (with Steam!), Teal Sofa & Bookshelf
  const loungeCenter = floorToWorld({ x: 482, y: 416 });
  const loungeRug = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.018, 4.1),
    new THREE.MeshStandardMaterial({
      color: 0xf7efe4,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  loungeRug.position.set(loungeCenter.x, 0.036, loungeCenter.z);
  loungeRug.receiveShadow = true;
  root.add(loungeRug);

  const barPos = floorToWorld({ x: 415, y: 368 });
  const barCounter = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.92, 0.75),
    new THREE.MeshStandardMaterial({ color: 0xd9b896, roughness: 0.7 }),
  );
  barCounter.position.set(barPos.x, 0.46, barPos.z);
  barCounter.castShadow = true;
  root.add(barCounter);

  const espressoMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.42, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      metalness: 0.45,
      roughness: 0.3,
    }),
  );
  espressoMachine.position.set(barPos.x - 0.35, 1.13, barPos.z);
  espressoMachine.castShadow = true;
  root.add(espressoMachine);

  // Animated Espresso Steam Puffs
  const steamPuffs: THREE.Mesh[] = [];
  for (let si = 0; si < 3; si += 1) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
      }),
    );
    puff.position.set(barPos.x - 0.35, 1.4 + si * 0.22, barPos.z);
    root.add(puff);
    steamPuffs.push(puff);
  }

  // Plush Teal Sims Sofa + Coral & Mustard Pillows
  const sofaPos = floorToWorld({ x: 545, y: 428 });
  const sofaMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.88,
  });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.9), sofaMat);
  sofaBase.position.set(sofaPos.x, 0.21, sofaPos.z);
  sofaBase.castShadow = true;
  root.add(sofaBase);

  const sofaBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.48, 0.24),
    sofaMat,
  );
  sofaBack.position.set(sofaPos.x, 0.56, sofaPos.z + 0.33);
  sofaBack.castShadow = true;
  root.add(sofaBack);

  const coralPillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.28, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xff385c, roughness: 0.85 }),
  );
  coralPillow.position.set(sofaPos.x - 0.6, 0.52, sofaPos.z + 0.12);
  coralPillow.rotation.z = 0.12;
  root.add(coralPillow);

  const mustardPillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.26, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.85 }),
  );
  mustardPillow.position.set(sofaPos.x + 0.55, 0.52, sofaPos.z + 0.12);
  mustardPillow.rotation.z = -0.14;
  root.add(mustardPillow);

  // Knowledge Hub Oak Bookshelf & Reading Table
  const shelfPos = floorToWorld({ x: 374, y: 468 });
  const shelfMat = new THREE.MeshStandardMaterial({
    color: 0xd9b896,
    roughness: 0.7,
  });
  const bookshelf = new THREE.Group();
  bookshelf.position.set(shelfPos.x, 0, shelfPos.z);

  const shelfBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.48, 0.08),
    shelfMat,
  );
  shelfBack.position.set(0, 0.74, 0.24);
  shelfBack.castShadow = true;
  bookshelf.add(shelfBack);

  for (const sy of [0.16, 0.58, 1.0, 1.42]) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.05, 0.42),
      shelfMat,
    );
    plank.position.set(0, sy, 0.06);
    plank.castShadow = true;
    bookshelf.add(plank);
  }

  const bookColors = [0xff385c, 0x0066cc, 0x15803d, 0xd97706, 0x7c3aed, 0x222222];
  for (const sy of [0.28, 0.7, 1.12]) {
    for (let bi = 0; bi < 8; bi += 1) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.24 + (bi % 3) * 0.04, 0.24),
        new THREE.MeshStandardMaterial({
          color: bookColors[(bi + Math.round(sy * 10)) % bookColors.length]!,
          roughness: 0.7,
        }),
      );
      book.position.set(-0.68 + bi * 0.18, sy + 0.04, 0.06);
      bookshelf.add(book);
    }
  }
  root.add(bookshelf);

  const readPos = floorToWorld({ x: 464, y: 472 });
  const readTable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.05, 24),
    shelfMat,
  );
  readTable.position.set(readPos.x, 0.52, readPos.z);
  readTable.castShadow = true;
  root.add(readTable);

  const readBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.16, 0.5, 14),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }),
  );
  readBase.position.set(readPos.x, 0.25, readPos.z);
  root.add(readBase);

  const openBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.04, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
  );
  openBook.position.set(readPos.x - 0.14, 0.565, readPos.z + 0.06);
  openBook.rotation.y = 0.25;
  root.add(openBook);

  const knowledgeLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffb74d,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
  );
  knowledgeLamp.position.set(readPos.x + 0.22, 0.66, readPos.z - 0.12);
  root.add(knowledgeLamp);

  // Sage's Cozy Plum Reading Armchair (at homeSpot { x: 432, y: 454 })
  const sageChairPos = floorToWorld({ x: 432, y: 454 });
  const sageChair = new THREE.Group();
  sageChair.position.set(sageChairPos.x, 0, sageChairPos.z);
  sageChair.rotation.y = Math.atan2(readPos.x - sageChairPos.x, readPos.z - sageChairPos.z);
  const plumChairMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.85,
  });
  const sageSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.14, 0.54),
    plumChairMat,
  );
  sageSeat.position.set(0, 0.4, 0);
  sageSeat.castShadow = true;
  sageChair.add(sageSeat);
  const sageBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.48, 0.12),
    plumChairMat,
  );
  sageBack.position.set(0, 0.66, -0.22);
  sageBack.castShadow = true;
  sageChair.add(sageBack);
  const sageStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.12, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.5 }),
  );
  sageStem.position.set(0, 0.18, 0);
  sageChair.add(sageStem);
  root.add(sageChair);

  // Desks mapped to agents with Sims-themed chair colors
  const screenMatsByAgent: Record<string, THREE.MeshStandardMaterial> = {
    'claude-code-worker': addOakDesk(root, { x: 110, y: 136 }, 'code', 0x3b82f6),
    'claude-pr-reviewer': addOakDesk(root, { x: 484, y: 136 }, 'diff', 0xff385c),
    'telegram-concierge': addOakDesk(root, { x: 114, y: 416 }, 'comms', 0x16a34a),
    'comms-triage-lead': addOakDesk(root, { x: 224, y: 416 }, 'comms', 0xd97706),
    'media-producer': addOakDesk(root, { x: 792, y: 416 }, 'vertical', 0x6366f1),
  };
  addOakDesk(root, { x: 234, y: 136 }, 'code', 0x64748b);

  // Media Production Suite: Ring Light + Emerald Green Screen Backdrop
  const greenPos = floorToWorld({ x: 892, y: 454 });
  const greenScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.55, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.12,
      roughness: 0.75,
    }),
  );
  greenScreen.position.set(greenPos.x, 0.775, greenPos.z);
  greenScreen.castShadow = true;
  root.add(greenScreen);

  const ringPos = floorToWorld({ x: 874, y: 380 });
  const ringStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.04, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5 }),
  );
  ringStand.position.set(ringPos.x, 0.75, ringPos.z);
  root.add(ringStand);

  const ringLight = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.035, 12, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d6,
      emissiveIntensity: 0.85,
    }),
  );
  ringLight.position.set(ringPos.x, 1.58, ringPos.z);
  ringLight.rotation.y = -0.5;
  root.add(ringLight);

  // Lush Indoor Plants
  addPlant(root, { x: 294, y: 74 }, 1.1);
  addPlant(root, { x: 596, y: 484 }, 1.15);
  addPlant(root, { x: 64, y: 484 }, 0.95);
  addPlant(root, { x: 898, y: 70 }, 0.9);

  return {
    root,
    floorMesh,
    beaconMesh,
    beaconMat,
    screenMatsByAgent,
    steamPuffs,
    serverLeds,
  };
}
