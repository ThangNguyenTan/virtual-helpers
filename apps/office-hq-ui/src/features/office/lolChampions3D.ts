import * as THREE from 'three';

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

// === Cached Hand-Painted Riot-Style Procedural PBR Textures ===

interface SharedChampTextures {
  steel: THREE.CanvasTexture;
  darkIron: THREE.CanvasTexture;
  cloth: THREE.CanvasTexture;
  darkin: THREE.CanvasTexture;
  fur: THREE.CanvasTexture;
  leather: THREE.CanvasTexture;
  shadow: THREE.CanvasTexture;
}

let sharedTexCache: SharedChampTextures | null = null;
const faceTexCache = new Map<string, THREE.CanvasTexture>();

function makeCanvasTex(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function getSharedTextures(): SharedChampTextures {
  if (sharedTexCache) return sharedTexCache;

  const steel = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#f4f7fc');
    g.addColorStop(0.55, '#d5dee8');
    g.addColorStop(1, '#98a6ba');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 110; i++) {
      const y = (i * 17) % s;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(40,56,78,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + ((i % 5) - 2));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(200,170,110,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, s - 8, s - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    for (let i = 0; i < 6; i++) {
      const x = 24 + i * 42;
      ctx.beginPath();
      ctx.arc(x, 14, 3, 0, Math.PI * 2);
      ctx.arc(x, s - 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const darkIron = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#9fa8b5');
    g.addColorStop(0.5, '#6b7280');
    g.addColorStop(1, '#3d424c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      const x = (i * 37) % s;
      const y = (i * 53) % s;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,18,24,0.22)';
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14 + (i % 18), y + ((i % 7) - 3) * 3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,24,32,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, s - 6, s - 6);
  });

  const cloth = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#e6e8ed');
    g.addColorStop(0.75, '#b8c0cc');
    g.addColorStop(1, '#778294');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) {
      const x = i * (s / 8);
      const fold = ctx.createLinearGradient(x, 0, x + s / 8, 0);
      fold.addColorStop(0, 'rgba(0,0,0,0.14)');
      fold.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      fold.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = fold;
      ctx.fillRect(x, 0, s / 8, s);
    }
    ctx.fillStyle = 'rgba(200,170,110,0.52)';
    ctx.fillRect(0, s - 22, s, 10);
    ctx.fillRect(0, s - 8, s, 3);
  });

  const darkin = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#dc4b4b');
    g.addColorStop(0.5, '#922222');
    g.addColorStop(1, '#431111');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      const y = i * 16;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,140,66,0.34)' : 'rgba(20,6,6,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(s * 0.5, y + 12, s, y);
      ctx.stroke();
    }
  });

  const fur = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#e5e0d6';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 280; i++) {
      const x = (i * 29) % s;
      const y = (i * 43) % s;
      ctx.strokeStyle =
        i % 3 === 0
          ? 'rgba(255,255,255,0.65)'
          : i % 3 === 1
            ? 'rgba(170,152,132,0.5)'
            : 'rgba(120,86,70,0.32)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 7) - 3) * 3, y + 16);
      ctx.stroke();
    }
  });

  const leather = makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#c8b6a6');
    g.addColorStop(1, '#6f5a4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(30,20,14,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 11);
      ctx.lineTo(s, i * 11 + 4);
      ctx.stroke();
    }
  });

  const shadow = makeCanvasTex(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(6, 12, 24, 0.78)');
    g.addColorStop(0.55, 'rgba(6, 12, 24, 0.36)');
    g.addColorStop(1, 'rgba(6, 12, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  shadow.wrapS = THREE.ClampToEdgeWrapping;
  shadow.wrapT = THREE.ClampToEdgeWrapping;

  sharedTexCache = { steel, darkIron, cloth, darkin, fur, leather, shadow };
  return sharedTexCache;
}

function getFaceTexture(skinHex: number, browHex: number, eyeHex: string): THREE.CanvasTexture {
  const key = `${skinHex}-${browHex}-${eyeHex}`;
  const existing = faceTexCache.get(key);
  if (existing) return existing;

  const skin = `#${skinHex.toString(16).padStart(6, '0')}`;
  const brow = `#${browHex.toString(16).padStart(6, '0')}`;
  const tex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, s, s);
    // Subtle cheek & jawline shading
    const cheek = ctx.createRadialGradient(s * 0.5, s * 0.55, 22, s * 0.5, s * 0.55, s * 0.48);
    cheek.addColorStop(0, 'rgba(255,255,255,0.08)');
    cheek.addColorStop(1, 'rgba(60,30,20,0.28)');
    ctx.fillStyle = cheek;
    ctx.fillRect(0, 0, s, s);
    // Eyes positioned on front-facing UV seam (center x=0.5)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(s * 0.42, s * 0.46, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.58, s * 0.46, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.arc(s * 0.42, s * 0.46, 4.5, 0, Math.PI * 2);
    ctx.arc(s * 0.58, s * 0.46, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 0.42, s * 0.46, 2.2, 0, Math.PI * 2);
    ctx.arc(s * 0.58, s * 0.46, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Expressive brows
    ctx.strokeStyle = brow;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.36, s * 0.39);
    ctx.lineTo(s * 0.47, s * 0.415);
    ctx.moveTo(s * 0.64, s * 0.39);
    ctx.lineTo(s * 0.53, s * 0.415);
    ctx.stroke();
    // Subtle nose bridge & mouth
    ctx.strokeStyle = 'rgba(70,35,25,0.38)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.46);
    ctx.lineTo(s * 0.495, s * 0.56);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.455, s * 0.64);
    ctx.quadraticCurveTo(s * 0.5, s * 0.655, s * 0.545, s * 0.635);
    ctx.stroke();
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  faceTexCache.set(key, tex);
  return tex;
}

// === Sculptural Geometry Builders ===

function makeExtruded(shape: THREE.Shape, depth: number, bevel = 0.028): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeCurvedTube(pts: Array<[number, number, number]>, radius: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, 10, radius, 6, false);
}

function makeDrapedCapeGeometry(w: number, h: number, flare = 1.42): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 6, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = clamp01((h * 0.5 - y) / h);
    const u = x / (w * 0.5);
    const widthScale = 0.85 + v * (flare - 0.85);
    const archZ = -v * 0.34 - v * v * 0.28 + Math.cos(u * Math.PI * 0.5) * 0.14 * v;
    const ripple = Math.sin(u * Math.PI * 2.5) * 0.055 * v;
    pos.setXYZ(i, x * widthScale, y - h * 0.5, archZ + ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeGreatswordGeo(length: number, width: number, jagged = false): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(width * 0.52, 0.08);
  if (jagged) {
    s.lineTo(width * 0.62, length * 0.35);
    s.lineTo(width * 0.42, length * 0.42);
    s.lineTo(width * 0.72, length * 0.72);
    s.lineTo(width * 0.48, length * 0.84);
  } else {
    s.lineTo(width * 0.56, length * 0.74);
  }
  s.lineTo(0, length);
  if (jagged) {
    s.lineTo(-width * 0.48, length * 0.84);
    s.lineTo(-width * 0.72, length * 0.72);
    s.lineTo(-width * 0.42, length * 0.42);
    s.lineTo(-width * 0.62, length * 0.35);
  } else {
    s.lineTo(-width * 0.56, length * 0.74);
  }
  s.lineTo(-width * 0.52, 0.08);
  s.closePath();
  return makeExtruded(s, 0.075, 0.025);
}

function makeCurvedKatanaGeo(length: number, width = 0.14): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.4, 0);
  s.quadraticCurveTo(width * 0.3, length * 0.48, width * 1.45, length);
  s.lineTo(width * 0.65, length * 0.94);
  s.quadraticCurveTo(-width * 0.25, length * 0.46, -width * 0.4, 0);
  s.closePath();
  return makeExtruded(s, 0.04, 0.015);
}

function makeNoxianAxeHeadGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.22, 0.18);
  s.quadraticCurveTo(1.22, 0.12, 1.42, 0.78);
  s.quadraticCurveTo(1.56, 1.38, 1.05, 1.72);
  s.lineTo(0.75, 1.25);
  s.lineTo(0.28, 1.18);
  s.lineTo(0.0, 1.78);
  s.lineTo(-0.22, 1.12);
  // Wicked rear hook
  s.lineTo(-0.78, 1.32);
  s.quadraticCurveTo(-0.56, 0.76, -0.22, 0.42);
  s.closePath();
  return makeExtruded(s, 0.1, 0.028);
}

// === Public Interfaces ===

export interface ChampionRig3D {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  selectionRing: THREE.Mesh;
  orbitPips: THREE.Group;
  animate: (
    state: 'idle' | 'walk' | 'attack',
    timeSec: number,
    attackPhase: number,
    headingRad: number,
  ) => void;
  setSelected: (selected: boolean) => void;
  dispose: () => void;
}

type AttackStyle = 'cleave' | 'wind-slash' | 'thrust' | 'brawler-combo' | 'dual-slash';

interface ChampSpec {
  armor: number;
  secondary: number;
  trim: number;
  cape: number;
  glow: number;
  skin: number;
  hair: number;
  eye: string;
  scale: number;
  armorTex: keyof SharedChampTextures;
  attack: AttackStyle;
}

const CHAMP_SPECS: Record<string, ChampSpec> = {
  garen: {
    armor: 0xe6edf6,
    secondary: 0x1e40af,
    trim: 0xc8aa6e,
    cape: 0x1e3a8a,
    glow: 0x38bdf8,
    skin: 0xe6bea0,
    hair: 0x4b2f20,
    eye: '#2563eb',
    scale: 1.07,
    armorTex: 'steel',
    attack: 'cleave',
  },
  yasuo: {
    armor: 0x3b495c,
    secondary: 0x1e3a5f,
    trim: 0xaab4c4,
    cape: 0x1d4ed8,
    glow: 0x38bdf8,
    skin: 0xe0b594,
    hair: 0x1d2330,
    eye: '#0ea5e9',
    scale: 1.0,
    armorTex: 'cloth',
    attack: 'wind-slash',
  },
  fiora: {
    armor: 0xf1f5f9,
    secondary: 0x1e293b,
    trim: 0xc8aa6e,
    cape: 0x9f1239,
    glow: 0xf0abfc,
    skin: 0xefd3c0,
    hair: 0x1e1926,
    eye: '#be123c',
    scale: 0.96,
    armorTex: 'steel',
    attack: 'thrust',
  },
  jax: {
    armor: 0x4c1d95,
    secondary: 0x2e1065,
    trim: 0xc8aa6e,
    cape: 0x581c87,
    glow: 0xfbbf24,
    skin: 0x3b2f4a,
    hair: 0x3b0764,
    eye: '#fbbf24',
    scale: 1.04,
    armorTex: 'cloth',
    attack: 'cleave',
  },
  darius: {
    armor: 0x2c303a,
    secondary: 0x881313,
    trim: 0x9ca3af,
    cape: 0x7f1d1d,
    glow: 0xef4444,
    skin: 0xd9a98b,
    hair: 0x2b2d34,
    eye: '#dc2626',
    scale: 1.13,
    armorTex: 'darkIron',
    attack: 'cleave',
  },
  aatrox: {
    armor: 0x8f1d1d,
    secondary: 0x1c1917,
    trim: 0xb91c1c,
    cape: 0x450a0a,
    glow: 0xf97316,
    skin: 0x991b1b,
    hair: 0x1c1917,
    eye: '#facc15',
    scale: 1.2,
    armorTex: 'darkin',
    attack: 'cleave',
  },
  mordekaiser: {
    armor: 0x25303d,
    secondary: 0x111827,
    trim: 0x4b5563,
    cape: 0x064e3b,
    glow: 0x34d399,
    skin: 0x0f172a,
    hair: 0x0f172a,
    eye: '#34d399',
    scale: 1.22,
    armorTex: 'darkIron',
    attack: 'cleave',
  },
  riven: {
    armor: 0x3f6212,
    secondary: 0x44403c,
    trim: 0xb88b52,
    cape: 0x14532d,
    glow: 0x34d399,
    skin: 0xedd3c2,
    hair: 0xe2e8f0,
    eye: '#10b981',
    scale: 0.98,
    armorTex: 'leather',
    attack: 'cleave',
  },
  sett: {
    armor: 0x991b1b,
    secondary: 0xfef3c7,
    trim: 0xd97706,
    cape: 0x7c2d12,
    glow: 0xfacc15,
    skin: 0xe2b290,
    hair: 0x9a3412,
    eye: '#d97706',
    scale: 1.11,
    armorTex: 'leather',
    attack: 'brawler-combo',
  },
  yone: {
    armor: 0x1e293b,
    secondary: 0x7f1d1d,
    trim: 0xd4dbe5,
    cape: 0x4c0519,
    glow: 0xf43f5e,
    skin: 0xe4c6b6,
    hair: 0x18181b,
    eye: '#f43f5e',
    scale: 1.01,
    armorTex: 'darkIron',
    attack: 'dual-slash',
  },
};

export function createChampionRig3D(championId: string, accentHex: string): ChampionRig3D {
  const spec = CHAMP_SPECS[championId] ?? CHAMP_SPECS.garen!;
  const tex = getSharedTextures();
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Ground contact shadow + accent ring + Hextech selection ring
  const shadowGeo = track(new THREE.PlaneGeometry(3.6, 3.6));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    track(
      new THREE.MeshBasicMaterial({
        map: tex.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      }),
    ),
  );
  shadow.position.y = 0.05;
  group.add(shadow);

  const ringGeo = track(new THREE.RingGeometry(1.42, 1.66, 32));
  ringGeo.rotateX(-Math.PI / 2);
  const accentRing = new THREE.Mesh(
    ringGeo,
    track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(accentHex),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.84,
      }),
    ),
  );
  accentRing.position.y = 0.08;
  group.add(accentRing);

  const selGeo = track(new THREE.RingGeometry(1.9, 2.26, 36));
  selGeo.rotateX(-Math.PI / 2);
  const selectionRing = new THREE.Mesh(
    selGeo,
    track(
      new THREE.MeshBasicMaterial({
        color: 0xc8aa6e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
      }),
    ),
  );
  selectionRing.position.y = 0.1;
  selectionRing.visible = false;
  group.add(selectionRing);

  const orbitPips = new THREE.Group();
  const pipGeo = track(new THREE.OctahedronGeometry(0.18, 0));
  const pipMat = track(new THREE.MeshBasicMaterial({ color: 0x56eaff }));
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(Math.cos(ang) * 2.1, 0.28, Math.sin(ang) * 2.1);
    orbitPips.add(pip);
  }
  orbitPips.visible = false;
  group.add(orbitPips);

  // Hand-painted PBR materials
  const armorMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.armor,
      map: tex[spec.armorTex],
      roughness: spec.armorTex === 'cloth' ? 0.65 : spec.armorTex === 'leather' ? 0.58 : 0.32,
      metalness: spec.armorTex === 'cloth' ? 0.14 : spec.armorTex === 'leather' ? 0.22 : 0.72,
    }),
  );
  const secMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.secondary,
      map: tex.cloth,
      roughness: 0.58,
      metalness: 0.24,
    }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.trim,
      map: tex.steel,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const capeMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.cape,
      map: tex.cloth,
      roughness: 0.76,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b3b30,
      map: tex.leather,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const furMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4efe8,
      map: tex.fur,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.58, metalness: 0.04 }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.68, metalness: 0.08 }),
  );
  const metalBladeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: tex.steel,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );
  const glowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: spec.glow,
      emissiveIntensity: 1.95,
      roughness: 0.14,
      metalness: 0.22,
    }),
  );

  // Skeleton Root
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(spec.scale);
  group.add(bodyRoot);

  // === Articulated 2-Segment Legs ===
  const thighGeo = track(new THREE.CapsuleGeometry(0.19, 0.42, 4, 8));
  const greaveGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.14, 0),
        new THREE.Vector2(0.18, 0.18),
        new THREE.Vector2(0.22, 0.55),
        new THREE.Vector2(0.19, 0.72),
      ],
      10,
    ),
  );
  const kneeGeo = track(new THREE.SphereGeometry(0.18, 8, 6));
  const bootGeo = track(new THREE.BoxGeometry(0.32, 0.18, 0.52));

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.3, 1.42, 0);
    const thigh = new THREE.Mesh(thighGeo, secMat);
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.68, 0);
    const kneeCap = new THREE.Mesh(kneeGeo, trimMat);
    kneeCap.position.set(0, 0.02, 0.14);
    knee.add(kneeCap);
    const greave = new THREE.Mesh(
      greaveGeo,
      championId === 'yasuo' || championId === 'sett' ? leatherMat : armorMat,
    );
    greave.position.y = -0.64;
    greave.castShadow = true;
    knee.add(greave);
    const boot = new THREE.Mesh(bootGeo, leatherMat);
    boot.position.set(0, -0.68, 0.12);
    boot.castShadow = true;
    knee.add(boot);
    hip.add(knee);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyRoot.add(leftLeg.hip, rightLeg.hip);

  // === Sculpted V-Tapered Heroic Torso ===
  const torso = new THREE.Group();
  torso.position.set(0, 1.42, 0);
  bodyRoot.add(torso);

  const torsoLathe = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.42, 0.0),
        new THREE.Vector2(0.44, 0.25),
        new THREE.Vector2(0.56, 0.72),
        new THREE.Vector2(0.64, 1.12),
        new THREE.Vector2(0.48, 1.38),
        new THREE.Vector2(0.24, 1.48),
      ],
      12,
    ),
  );
  torsoLathe.scale(1.06, 1.0, 0.68);
  const chestMat = championId === 'sett' ? skinMat : armorMat;
  const chest = new THREE.Mesh(torsoLathe, chestMat);
  chest.castShadow = true;
  torso.add(chest);

  // Sculpted chest plate / vest overlay
  if (championId === 'sett') {
    for (const sgn of [-1, 1]) {
      const vestSide = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.95, 0.45)), armorMat);
      vestSide.position.set(sgn * 0.44, 0.85, 0.05);
      vestSide.rotation.z = sgn * -0.14;
      torso.add(vestSide);
    }
  } else {
    const gorget = new THREE.Mesh(track(new THREE.TorusGeometry(0.38, 0.11, 8, 16)), trimMat);
    gorget.rotation.x = Math.PI * 0.5;
    gorget.position.y = 1.34;
    torso.add(gorget);
    const chestEmblem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.18, 0)), glowMat);
    chestEmblem.position.set(0, 0.94, 0.44);
    torso.add(chestEmblem);
  }

  // Ornate belt + buckle
  const belt = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.09, 8, 18)), trimMat);
  belt.rotation.x = Math.PI * 0.5;
  belt.scale.set(1.04, 0.72, 1.0);
  belt.position.y = 0.08;
  torso.add(belt);
  const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.24, 0.18)), trimMat);
  buckle.position.set(0, 0.08, 0.34);
  torso.add(buckle);

  // Layered hanging armored tassets / waist faulds (NOT a block!)
  const tassetGeo = track(new THREE.BoxGeometry(0.38, 0.58, 0.09));
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const tasset = new THREE.Mesh(
      tassetGeo,
      championId === 'fiora' || championId === 'yasuo' ? secMat : armorMat,
    );
    tasset.position.set(Math.sin(ang) * 0.48, -0.18, Math.cos(ang) * 0.38);
    tasset.rotation.set(Math.cos(ang) * 0.22, ang, -Math.sin(ang) * 0.14);
    tasset.castShadow = true;
    torso.add(tasset);
  }

  // === Signature Shoulder Pauldrons / Fur Mantle ===
  const addPauldron = (side: -1 | 1, scale = 1.0, spiked = false, mat = armorMat) => {
    const p = new THREE.Group();
    p.position.set(side * 0.74, 1.24, 0);
    const shell = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.42 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      mat,
    );
    shell.rotation.z = side * -0.45;
    shell.castShadow = true;
    p.add(shell);
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.4 * scale, 0.05, 6, 16)), trimMat);
    rim.rotation.set(Math.PI * 0.5, side * -0.45, 0);
    rim.position.y = -0.05;
    p.add(rim);
    if (spiked) {
      for (let k = 0; k < 2; k++) {
        const sp = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.52, 4)), trimMat);
        sp.position.set(side * (0.28 + k * 0.14), 0.35 - k * 0.12, (k - 0.5) * 0.22);
        sp.rotation.z = side * -0.7;
        p.add(sp);
      }
    }
    torso.add(p);
  };

  if (championId === 'garen') {
    addPauldron(-1, 1.32, true, trimMat);
    addPauldron(1, 1.32, true, trimMat);
  } else if (championId === 'darius') {
    addPauldron(-1, 1.28, true, armorMat);
    addPauldron(1, 1.28, true, armorMat);
  } else if (championId === 'mordekaiser') {
    addPauldron(-1, 1.35, true, armorMat);
    addPauldron(1, 1.35, true, armorMat);
  } else if (championId === 'aatrox') {
    addPauldron(-1, 1.18, true, armorMat);
    addPauldron(1, 1.18, true, armorMat);
  } else if (championId === 'yasuo') {
    addPauldron(-1, 1.05, false, armorMat);
  } else if (championId === 'riven') {
    addPauldron(-1, 1.1, false, trimMat);
  } else if (championId === 'sett') {
    // Plush Vastayan fur shoulder mantle ruff
    const furRuffGeo = track(new THREE.SphereGeometry(0.36, 8, 6));
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.78 + (i / 6) * Math.PI * 1.56;
      const puff = new THREE.Mesh(furRuffGeo, furMat);
      puff.scale.set(1.1, 0.82, 0.92);
      puff.position.set(
        Math.sin(ang) * 0.72,
        1.32 + Math.abs(Math.cos(ang)) * 0.08,
        -Math.cos(ang) * 0.34,
      );
      puff.castShadow = true;
      torso.add(puff);
    }
  } else {
    addPauldron(-1, 0.88, false, armorMat);
    addPauldron(1, 0.88, false, armorMat);
  }

  // === Dynamic Draped Cloth Cape / Darkin Banner-Wings ===
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.32, -0.34);
  torso.add(capePivot);
  let wingL: THREE.Group | null = null;
  let wingR: THREE.Group | null = null;
  let windRibbon: THREE.Mesh | null = null;

  if (championId === 'aatrox') {
    const buildDarkinWing = (sgn: -1 | 1) => {
      const wg = new THREE.Group();
      const bone = new THREE.Mesh(
        track(
          makeCurvedTube(
            [
              [0, 0, 0],
              [sgn * 0.85, 0.65, -0.18],
              [sgn * 1.85, 1.25, -0.45],
            ],
            0.09,
          ),
        ),
        secMat,
      );
      bone.castShadow = true;
      wg.add(bone);
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(sgn * 1.75, 1.15);
      wingShape.quadraticCurveTo(sgn * 1.45, -0.1, sgn * 1.8, -0.85);
      wingShape.quadraticCurveTo(sgn * 0.95, -0.45, 0.1 * sgn, -0.95);
      wingShape.closePath();
      const membrane = new THREE.Mesh(track(makeExtruded(wingShape, 0.04, 0.01)), capeMat);
      membrane.castShadow = true;
      wg.add(membrane);
      return wg;
    };
    wingL = buildDarkinWing(-1);
    wingR = buildDarkinWing(1);
    capePivot.add(wingL, wingR);
  } else {
    const capeW = championId === 'fiora' ? 0.72 : championId === 'sett' ? 0.9 : 1.18;
    const capeH = championId === 'fiora' ? 1.55 : championId === 'riven' ? 1.25 : 1.98;
    const capeMesh = new THREE.Mesh(track(makeDrapedCapeGeometry(capeW, capeH)), capeMat);
    if (championId === 'fiora') capeMesh.position.x = -0.35;
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);
  }

  if (championId === 'yasuo') {
    windRibbon = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.45, 0.05, 6, 36, Math.PI * 1.35)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    windRibbon.rotation.x = Math.PI * 0.48;
    windRibbon.position.y = 0.7;
    torso.add(windRibbon);
  }

  // === Sculpted Head + Painted Face + Layered Hair / Helmets / Horns ===
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.52, 0.02);
  torso.add(headGroup);

  const isMasked = championId === 'jax' || championId === 'mordekaiser' || championId === 'aatrox';
  const headGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.22, 0.06),
        new THREE.Vector2(0.32, 0.28),
        new THREE.Vector2(0.34, 0.48),
        new THREE.Vector2(0.26, 0.64),
        new THREE.Vector2(0.0, 0.68),
      ],
      14,
    ),
  );
  const headMat = isMasked
    ? armorMat
    : track(
        new THREE.MeshStandardMaterial({
          map: getFaceTexture(spec.skin, spec.hair, spec.eye),
          roughness: 0.56,
        }),
      );
  const headMesh = new THREE.Mesh(headGeo, headMat);
  // Rotate so UV seam u=0.5 faces +Z (front)
  headMesh.rotation.y = -Math.PI * 0.5;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  if (championId === 'jax') {
    const hood = new THREE.Mesh(track(new THREE.ConeGeometry(0.56, 0.92, 7)), capeMat);
    hood.position.set(0, 0.5, -0.1);
    hood.rotation.x = -0.25;
    headGroup.add(hood);
    // Iconic 6 gleaming brass eyes
    for (let row = 0; row < 2; row++) {
      for (const sgn of [-1, 1]) {
        const outer = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 6, 6)), glowMat);
        outer.position.set(sgn * (0.12 + row * 0.07), 0.36 - row * 0.09, 0.31);
        headGroup.add(outer);
      }
      const mid = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 6, 6)), glowMat);
      mid.position.set(0, 0.39 - row * 0.09, 0.33);
      headGroup.add(mid);
    }
  } else if (championId === 'mordekaiser' || championId === 'aatrox') {
    for (const sgn of [-1, 1]) {
      const horn = new THREE.Mesh(
        track(
          makeCurvedTube(
            [
              [sgn * 0.24, 0.52, 0.02],
              [sgn * 0.54, 0.85, -0.05],
              [sgn * 0.44, 1.28, -0.18],
            ],
            0.095,
          ),
        ),
        championId === 'mordekaiser' ? trimMat : armorMat,
      );
      horn.castShadow = true;
      headGroup.add(horn);
    }
    const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.11, 0.16)), glowMat);
    visor.position.set(0, 0.38, 0.28);
    headGroup.add(visor);
  } else if (championId === 'yone') {
    const maskHalfL = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.34, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 })),
    );
    maskHalfL.position.set(-0.11, 0.42, 0.31);
    const maskHalfR = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.34, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36 })),
    );
    maskHalfR.position.set(0.11, 0.42, 0.31);
    headGroup.add(maskHalfL, maskHalfR);
    const hair = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.65, 0.48)), hairMat);
    hair.position.set(0, 0.32, -0.16);
    headGroup.add(hair);
  } else {
    const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 10, 8)), hairMat);
    cap.scale.set(1.06, 0.78, 1.12);
    cap.position.set(0, 0.48, -0.04);
    headGroup.add(cap);
    if (championId === 'fiora') {
      const streak = new THREE.Mesh(
        track(
          makeCurvedTube(
            [
              [-0.12, 0.68, 0.14],
              [-0.24, 0.48, 0.26],
              [-0.2, 0.24, 0.28],
            ],
            0.055,
          ),
        ),
        track(new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.5 })),
      );
      headGroup.add(streak);
    }
    if (championId === 'yasuo') {
      const pony = new THREE.Mesh(
        track(
          makeCurvedTube(
            [
              [0, 0.64, -0.22],
              [0, 0.88, -0.58],
              [0, 0.35, -0.88],
            ],
            0.12,
          ),
        ),
        hairMat,
      );
      headGroup.add(pony);
    }
    if (championId === 'sett') {
      for (const sgn of [-1, 1]) {
        const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.13, 0.36, 4)), hairMat);
        ear.position.set(sgn * 0.25, 0.76, -0.02);
        ear.rotation.z = sgn * -0.28;
        headGroup.add(ear);
      }
    }
  }

  // === Articulated 2-Segment Arms + Iconic Beveled Weapons ===
  const upperArmGeo = track(new THREE.CapsuleGeometry(0.15, 0.38, 4, 8));
  const forearmGeo = track(
    new THREE.LatheGeometry(
      [new THREE.Vector2(0.13, 0), new THREE.Vector2(0.17, 0.38), new THREE.Vector2(0.15, 0.52)],
      10,
    ),
  );
  const handGeo = track(new THREE.SphereGeometry(0.15, 8, 6));

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.76, 1.16, 0);
    const upper = new THREE.Mesh(upperArmGeo, championId === 'sett' ? skinMat : armorMat);
    upper.position.y = -0.32;
    upper.castShadow = true;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.62, 0);
    const fore = new THREE.Mesh(forearmGeo, championId === 'sett' ? skinMat : trimMat);
    fore.position.y = -0.46;
    fore.castShadow = true;
    elbow.add(fore);
    const hand = new THREE.Mesh(handGeo, championId === 'sett' ? glowMat : leatherMat);
    hand.position.y = -0.52;
    elbow.add(hand);
    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  let rivenShard: THREE.Mesh | null = null;
  let jaxFlame: THREE.Mesh | null = null;

  // Left-hand weapons (Sett knuckle gauntlet / Yone Azakana blade)
  if (championId === 'sett') {
    const knuckL = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.4, 0.5)), glowMat);
    knuckL.position.set(0, -0.56, 0.08);
    leftArm.elbow.add(knuckL);
  } else if (championId === 'yone') {
    const azakana = new THREE.Mesh(track(makeCurvedKatanaGeo(2.3, 0.16)), glowMat);
    azakana.position.set(0, -0.52, 0.12);
    azakana.rotation.x = Math.PI * 0.42;
    leftArm.elbow.add(azakana);
  }

  // Right-hand signature sculpted weapon
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.54, 0.14);
  weaponPivot.rotation.x = Math.PI * 0.36;
  rightArm.elbow.add(weaponPivot);

  if (championId === 'garen') {
    const hilt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.72, 6)), leatherMat);
    hilt.position.y = -0.18;
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.18, 0.28)), trimMat);
    guard.position.y = 0.22;
    const blade = new THREE.Mesh(track(makeGreatswordGeo(2.55, 0.62, false)), metalBladeMat);
    blade.position.y = 0.24;
    blade.castShadow = true;
    const rune = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 1.85, 0.14)), glowMat);
    rune.position.y = 1.28;
    weaponPivot.add(hilt, guard, blade, rune);
  } else if (championId === 'darius') {
    const haft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.075, 0.085, 3.05, 8)),
      leatherMat,
    );
    haft.position.y = 0.9;
    const headAxe = new THREE.Mesh(track(makeNoxianAxeHeadGeo()), metalBladeMat);
    headAxe.position.set(0.02, 1.65, 0);
    headAxe.rotation.y = Math.PI * 0.5;
    headAxe.castShadow = true;
    const edgeGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 1.15, 0.12)), glowMat);
    edgeGlow.position.set(0, 2.38, -1.25);
    weaponPivot.add(haft, headAxe, edgeGlow);
  } else if (championId === 'aatrox') {
    const blade = new THREE.Mesh(track(makeGreatswordGeo(2.9, 0.85, true)), armorMat);
    blade.position.y = 0.22;
    blade.castShadow = true;
    const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.28, 0)), glowMat);
    core.position.y = 0.42;
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 2.1, 0.14)), glowMat);
    spine.position.y = 1.48;
    weaponPivot.add(blade, core, spine);
  } else if (championId === 'mordekaiser') {
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.1, 2.85, 8)), trimMat);
    shaft.position.y = 0.95;
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 6)), armorMat);
    hub.position.y = 2.35;
    weaponPivot.add(shaft, hub);
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const flange = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.95, 0.52)), trimMat);
      flange.position.set(Math.sin(ang) * 0.42, 2.35, Math.cos(ang) * 0.42);
      flange.rotation.y = ang;
      weaponPivot.add(flange);
    }
    const soul = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 0)), glowMat);
    soul.position.y = 2.92;
    weaponPivot.add(soul);
  } else if (championId === 'jax') {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 2.75, 8)), trimMat);
    pole.position.y = 0.92;
    const cage = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.36, 0.24, 0.68, 6, 1, true)),
      track(new THREE.MeshBasicMaterial({ color: 0xfbbf24, wireframe: true })),
    );
    cage.position.y = 2.58;
    jaxFlame = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.28, 0)), glowMat);
    jaxFlame.position.y = 2.58;
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.44, 0.34, 6)), trimMat);
    cap.position.y = 3.04;
    weaponPivot.add(pole, cage, jaxFlame, cap);
  } else if (championId === 'fiora') {
    const bell = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.05, 6, 14)), trimMat);
    bell.rotation.x = Math.PI * 0.5;
    const blade = new THREE.Mesh(track(makeGreatswordGeo(2.45, 0.14, false)), metalBladeMat);
    blade.position.y = 0.05;
    const glint = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 1.9, 0.05)), glowMat);
    glint.position.y = 1.1;
    weaponPivot.add(bell, blade, glint);
  } else if (championId === 'riven') {
    const baseBlade = new THREE.Mesh(track(makeGreatswordGeo(1.75, 0.72, true)), armorMat);
    baseBlade.position.y = 0.2;
    const rune = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.25, 0.14)), glowMat);
    rune.position.y = 0.85;
    rivenShard = new THREE.Mesh(track(new THREE.ConeGeometry(0.26, 0.92, 4)), glowMat);
    rivenShard.position.y = 2.38;
    weaponPivot.add(baseBlade, rune, rivenShard);
  } else if (championId === 'sett') {
    const knuckR = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.42, 0.52)), glowMat);
    weaponPivot.add(knuckR);
  } else {
    // Yasuo / Yone curved steel katana
    const tsuba = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12)), trimMat);
    tsuba.position.y = 0.12;
    const blade = new THREE.Mesh(track(makeCurvedKatanaGeo(2.38, 0.14)), metalBladeMat);
    blade.position.y = 0.14;
    blade.castShadow = true;
    const edge = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 1.75, 0.05)), glowMat);
    edge.position.set(0.08, 1.15, 0);
    weaponPivot.add(tsuba, blade, edge);
  }

  // Hit cylinder for raycast picking
  const hitGeo = track(new THREE.CylinderGeometry(1.75, 1.75, 4.6, 8));
  hitGeo.translate(0, 2.3, 0);
  const hitMesh = new THREE.Mesh(hitGeo, track(new THREE.MeshBasicMaterial({ visible: false })));
  group.add(hitMesh);

  let smoothHeading = 0;

  return {
    group,
    hitMesh,
    selectionRing,
    orbitPips,
    animate: (state, timeSec, attackPhase, headingRad) => {
      let diff = headingRad - smoothHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      smoothHeading += diff * 0.22;
      bodyRoot.rotation.y = smoothHeading;

      if (rivenShard) {
        rivenShard.position.y = 2.38 + Math.sin(timeSec * 4.2) * 0.1;
        rivenShard.rotation.y = timeSec * 1.4;
      }
      if (jaxFlame) {
        jaxFlame.rotation.y = timeSec * 2.5;
        const fs = 0.9 + Math.sin(timeSec * 8.0) * 0.15;
        jaxFlame.scale.setScalar(fs);
      }
      if (windRibbon) {
        windRibbon.rotation.z += 0.04;
      }

      if (state === 'walk') {
        const w = timeSec * 11.2;
        leftLeg.hip.rotation.x = Math.sin(w) * 0.62;
        leftLeg.knee.rotation.x = Math.max(0, -Math.cos(w)) * 0.55;
        rightLeg.hip.rotation.x = -Math.sin(w) * 0.62;
        rightLeg.knee.rotation.x = Math.max(0, Math.cos(w)) * 0.55;
        leftArm.shoulder.rotation.x = -Math.sin(w) * 0.52;
        leftArm.elbow.rotation.x = -0.35;
        rightArm.shoulder.rotation.x = Math.sin(w) * 0.36 - 0.32;
        rightArm.elbow.rotation.x = -0.42;
        torso.position.y = 1.42 + Math.abs(Math.sin(w)) * 0.14;
        torso.rotation.set(0.08, Math.sin(w) * 0.1, 0);
        capePivot.rotation.x = 0.42 + Math.abs(Math.sin(w)) * 0.18;
      } else if (state === 'attack') {
        const p = clamp01(attackPhase);
        leftLeg.hip.rotation.x = -0.28;
        leftLeg.knee.rotation.x = 0.28;
        rightLeg.hip.rotation.x = 0.24;
        rightLeg.knee.rotation.x = 0.1;
        torso.position.y = 1.42 + Math.sin(p * Math.PI) * 0.1;

        if (spec.attack === 'thrust') {
          const lunge =
            p < 0.35
              ? -0.35 * (p / 0.35)
              : p < 0.6
                ? -0.35 + 1.45 * ((p - 0.35) / 0.25)
                : 1.1 * (1 - (p - 0.6) / 0.4);
          torso.rotation.set(0.18, -0.35 * (1 - p), 0);
          rightArm.shoulder.rotation.x = -1.45 + lunge * 0.4;
          rightArm.elbow.rotation.x = -0.15;
          leftArm.shoulder.rotation.x = 0.55;
          leftArm.elbow.rotation.x = -0.5;
        } else if (spec.attack === 'brawler-combo') {
          const hook = Math.sin(p * Math.PI * 2);
          torso.rotation.set(0.12, hook * 0.58, 0);
          rightArm.shoulder.rotation.x = -1.25 - hook * 0.55;
          leftArm.shoulder.rotation.x = -1.25 + hook * 0.55;
          rightArm.elbow.rotation.x = -0.45;
          leftArm.elbow.rotation.x = -0.45;
        } else if (spec.attack === 'dual-slash') {
          const sweep =
            p < 0.3
              ? -p / 0.3
              : p < 0.62
                ? -1 + 2.2 * ((p - 0.3) / 0.32)
                : 1.2 * (1 - (p - 0.62) / 0.38);
          torso.rotation.set(0.14, sweep * 0.72, 0);
          rightArm.shoulder.rotation.x = -0.8 + sweep * 1.1;
          leftArm.shoulder.rotation.x = -0.8 - sweep * 1.1;
          rightArm.elbow.rotation.x = -0.3;
          leftArm.elbow.rotation.x = -0.3;
        } else {
          // Cleave / wind-slash
          if (p < 0.3) {
            const w = p / 0.3;
            torso.rotation.set(-0.08 * w, -0.52 * w, 0);
            rightArm.shoulder.rotation.x = -1.75 * w;
            rightArm.elbow.rotation.x = -0.5 * w;
            leftArm.shoulder.rotation.x = -0.55 * w;
          } else if (p < 0.56) {
            const w = (p - 0.3) / 0.26;
            torso.rotation.set(0.16 * w, -0.52 + 1.28 * w, 0);
            rightArm.shoulder.rotation.x = -1.75 + 2.68 * w;
            rightArm.elbow.rotation.x = -0.5 + 0.35 * w;
            leftArm.shoulder.rotation.x = -0.55 + 0.85 * w;
          } else {
            const w = (p - 0.56) / 0.44;
            torso.rotation.set(0.16 * (1 - w), 0.76 * (1 - w), 0);
            rightArm.shoulder.rotation.x = 0.93 * (1 - w);
            rightArm.elbow.rotation.x = -0.15;
            leftArm.shoulder.rotation.x = 0.3 * (1 - w);
          }
        }
        capePivot.rotation.x = 0.28 + Math.sin(p * Math.PI) * 0.4;
        if (wingL && wingR) {
          wingL.rotation.y = 0.2 + Math.sin(p * Math.PI) * 0.45;
          wingR.rotation.y = -0.2 - Math.sin(p * Math.PI) * 0.45;
        }
      } else {
        leftLeg.hip.rotation.x = -0.1;
        leftLeg.knee.rotation.x = 0.1;
        rightLeg.hip.rotation.x = 0.1;
        rightLeg.knee.rotation.x = 0.08;
        leftArm.shoulder.rotation.x = -0.1 + Math.sin(timeSec * 2.2) * 0.05;
        leftArm.elbow.rotation.x = -0.32;
        rightArm.shoulder.rotation.x = -0.24 + Math.sin(timeSec * 2.2 + 0.6) * 0.05;
        rightArm.elbow.rotation.x = -0.45;
        torso.position.y = 1.42 + Math.sin(timeSec * 2.6) * 0.055;
        torso.rotation.set(0.03, 0, 0);
        capePivot.rotation.x = 0.15 + Math.sin(timeSec * 2.0) * 0.08;
        if (wingL && wingR) {
          wingL.rotation.y = 0.18 + Math.sin(timeSec * 1.9) * 0.12;
          wingR.rotation.y = -0.18 - Math.sin(timeSec * 1.9) * 0.12;
        }
      }
    },
    setSelected: (selected: boolean) => {
      selectionRing.visible = selected;
      orbitPips.visible = selected;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function createSlashArc3D(colorHex: string): { mesh: THREE.Mesh; dispose: () => void } {
  const outerGeo = new THREE.RingGeometry(1.25, 2.55, 20, 1, -1.0, 2.0);
  const outerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(outerGeo, outerMat);

  const innerGeo = new THREE.RingGeometry(1.65, 2.02, 20, 1, -0.88, 1.76);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = 0.02;
  mesh.add(inner);

  return {
    mesh,
    dispose: () => {
      outerGeo.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
    },
  };
}
