import * as THREE from 'three';
import {
  AGENT_STATUS_META,
  type AgentActivityState,
  type StaffPersona,
} from './floorEngine.js';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'work'
  | 'sit_work'
  | 'sit_idle'
  | 'attention';

export interface AgentRigInstance {
  id: string;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  activeState: CharacterAnimState;
  setAnimState: (next: CharacterAnimState) => void;
  setPlumbobMood: (mood: AgentActivityState, selected: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function addHeadAccessory(
  headGroup: THREE.Group,
  persona: StaffPersona,
  scaleFactor = 1,
  yOffset = 0,
): void {
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.35,
    metalness: 0.5,
  });

  if (persona.accessory === 'glasses_laptop') {
    // Rectangular studio glasses
    for (const gx of [-0.075, 0.075]) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.065, 0.02),
        darkMetal,
      );
      frame.position.set(gx, yOffset + 0.02, 0.195);
      frame.scale.setScalar(scaleFactor);
      headGroup.add(frame);
    }
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.015, 0.02),
      darkMetal,
    );
    bridge.position.set(0, yOffset + 0.025, 0.195);
    bridge.scale.setScalar(scaleFactor);
    headGroup.add(bridge);
  } else if (persona.accessory === 'earrings_clipboard') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.8,
      roughness: 0.2,
    });
    for (const ex of [-0.205, 0.205]) {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.038, 0.008, 8, 18),
        goldMat,
      );
      hoop.position.set(ex, yOffset - 0.05, 0.01);
      hoop.rotation.y = Math.PI / 2;
      hoop.scale.setScalar(scaleFactor);
      headGroup.add(hoop);
    }
  } else if (persona.accessory === 'headset_mug') {
    // Over-ear studio headset + boom mic
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.018, 10, 24, Math.PI),
      darkMetal,
    );
    band.position.set(0, yOffset + 0.05, 0);
    band.scale.setScalar(scaleFactor);
    headGroup.add(band);

    const earMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.4,
    });
    for (const ex of [-0.21, 0.21]) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14),
        earMat,
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(ex, yOffset + 0.01, 0);
      cup.scale.setScalar(scaleFactor);
      headGroup.add(cup);
    }

    const mic = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.014, 0.16),
      darkMetal,
    );
    mic.position.set(-0.16, yOffset - 0.07, 0.1);
    mic.rotation.y = 0.45;
    mic.scale.setScalar(scaleFactor);
    headGroup.add(mic);
  } else if (persona.accessory === 'beret_glasses_satchel') {
    // Tilted Rausch-coral beret
    const beret = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xff385c, roughness: 0.85 }),
    );
    beret.scale.set(1.15 * scaleFactor, 0.42 * scaleFactor, 1.15 * scaleFactor);
    beret.position.set(0.04, yOffset + 0.19, -0.02);
    beret.rotation.z = -0.22;
    beret.castShadow = true;
    headGroup.add(beret);

    // Round tortoiseshell glasses
    const tortMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.4,
    });
    for (const gx of [-0.07, 0.07]) {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.008, 8, 18),
        tortMat,
      );
      rim.position.set(gx, yOffset + 0.018, 0.195);
      rim.scale.setScalar(scaleFactor);
      headGroup.add(rim);
    }
  } else if (persona.accessory === 'cap_headphones_camera') {
    // Backwards baseball cap
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.75,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat,
    );
    dome.position.set(0, yOffset + 0.06, 0);
    dome.scale.setScalar(scaleFactor);
    dome.castShadow = true;
    headGroup.add(dome);

    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.022, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65 }),
    );
    brim.position.set(0, yOffset + 0.065, -0.2);
    brim.rotation.x = 0.15;
    brim.scale.setScalar(scaleFactor);
    headGroup.add(brim);
  } else if (persona.accessory === 'glasses_book') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.75,
      roughness: 0.25,
    });
    for (const gx of [-0.068, 0.068]) {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.046, 0.007, 8, 18),
        goldMat,
      );
      rim.position.set(gx, yOffset + 0.018, 0.195);
      rim.scale.setScalar(scaleFactor);
      headGroup.add(rim);
    }
  }
}

interface StylizedRigHandle {
  group: THREE.Group;
  updatePose: (state: CharacterAnimState, dt: number, elapsed: number) => void;
}

function createStylizedCharacter(persona: StaffPersona): StylizedRigHandle {
  const group = new THREE.Group();
  group.scale.setScalar(persona.heightScale);

  const skinMat = new THREE.MeshStandardMaterial({
    color: persona.skinColor,
    roughness: 0.72,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: persona.shirtColor,
    roughness: 0.68,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: persona.pantsColor,
    roughness: 0.78,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: persona.shoeColor,
    roughness: 0.6,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: persona.hairColor,
    roughness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: persona.accentColor,
    roughness: 0.55,
  });

  // --- Articulated Legs (Hip + Knee) ---
  const createLeg = (xOffset: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, 0.68, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.2, 6, 12),
      pantsMat,
    );
    thigh.position.y = -0.15;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.31, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.074, 0.22, 6, 12),
      pantsMat,
    );
    shin.position.y = -0.16;
    shin.castShadow = true;
    kneePivot.add(shin);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.09, 0.24),
      shoeMat,
    );
    shoe.position.set(0, -0.32, 0.045);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    group.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = createLeg(-0.11);
  const rightLeg = createLeg(0.11);

  // --- Torso Pivot ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.72, 0);
  group.add(torsoPivot);

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.19, 0.34, 8, 14),
    shirtMat,
  );
  torso.position.y = 0.26;
  torso.scale.set(1.08, 1, 0.78);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Outfit-specific torso details
  if (persona.accessory === 'glasses_laptop') {
    // Hoodie hood collar + front pocket
    const hood = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.045, 8, 18),
      shirtMat,
    );
    hood.rotation.x = Math.PI / 2.3;
    hood.position.set(0, 0.52, -0.04);
    torsoPivot.add(hood);
  } else if (persona.accessory === 'earrings_clipboard') {
    // Cream inner turtleneck peek
    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.42, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xfdf8f2, roughness: 0.8 }),
    );
    inner.position.set(0, 0.28, 0.05);
    torsoPivot.add(inner);
  } else if (persona.accessory === 'beret_glasses_satchel') {
    // Crossbody leather satchel
    const satchel = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.18, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 }),
    );
    satchel.position.set(0.21, 0.05, 0.04);
    satchel.castShadow = true;
    torsoPivot.add(satchel);
  } else if (persona.accessory === 'cap_headphones_camera') {
    // Studio headphones resting around neck
    const neckPhones = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.025, 8, 18, Math.PI * 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4 }),
    );
    neckPhones.rotation.x = Math.PI / 2;
    neckPhones.rotation.z = -0.6;
    neckPhones.position.set(0, 0.51, 0.03);
    torsoPivot.add(neckPhones);
  }

  // --- Arms ---
  const createArm = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.48, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.065, 0.34, 6, 12),
      shirtMat,
    );
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), skinMat);
    hand.position.y = -0.42;
    hand.castShadow = true;
    pivot.add(hand);

    torsoPivot.add(pivot);
    return pivot;
  };

  const leftArmPivot = createArm(-0.27);
  const rightArmPivot = createArm(0.27);

  // Hand-held signature role props
  if (persona.accessory === 'glasses_laptop') {
    const laptop = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.02, 0.17),
      new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        metalness: 0.7,
        roughness: 0.25,
      }),
    );
    laptop.position.set(0, -0.44, 0.09);
    rightArmPivot.add(laptop);
  } else if (persona.accessory === 'earrings_clipboard') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.7 }),
    );
    board.position.set(0, -0.42, 0.1);
    board.rotation.x = -0.3;
    rightArmPivot.add(board);

    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.19, 0.024),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    );
    paper.position.copy(board.position);
    paper.rotation.copy(board.rotation);
    rightArmPivot.add(paper);
  } else if (persona.accessory === 'headset_mug') {
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.045, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    mug.position.set(0, -0.43, 0.07);
    leftArmPivot.add(mug);
  } else if (persona.accessory === 'cap_headphones_camera') {
    const camBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.11, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }),
    );
    camBody.position.set(0, -0.43, 0.09);
    rightArmPivot.add(camBody);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.08, 12),
      accentMat,
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.43, 0.16);
    rightArmPivot.add(lens);
  } else if (persona.accessory === 'glasses_book') {
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xff385c, roughness: 0.65 }),
    );
    cover.position.set(0, -0.42, 0.09);
    cover.rotation.x = -0.35;
    rightArmPivot.add(cover);

    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.036),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 }),
    );
    pages.position.set(0.01, -0.42, 0.09);
    pages.rotation.x = -0.35;
    rightArmPivot.add(pages);
  }

  // --- Head Pivot ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 20), skinMat);
  head.position.y = 0.14;
  head.castShadow = true;
  headPivot.add(head);

  // Face: eyes, blinking eyelids, nose, cheeks
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.2,
  });
  const eyelidsGroup = new THREE.Group();
  eyelidsGroup.position.set(0, 0.15, 0.182);
  headPivot.add(eyelidsGroup);

  for (const ex of [-0.068, 0.068]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), eyeMat);
    eye.position.set(ex, 0, 0);
    eyelidsGroup.add(eye);

    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf4a29e,
        roughness: 0.9,
      }),
    );
    cheek.scale.set(1.2, 0.6, 0.4);
    cheek.position.set(ex * 1.45, 0.11, 0.165);
    headPivot.add(cheek);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), skinMat);
  nose.position.set(0, 0.125, 0.205);
  headPivot.add(nose);

  // Friendly Sims-style smile
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.007, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }),
  );
  smile.position.set(0, 0.088, 0.186);
  smile.rotation.z = Math.PI;
  headPivot.add(smile);

  // Distinct Hairstyles
  if (persona.hairStyle === 'bob') {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    crown.position.y = 0.155;
    crown.castShadow = true;
    headPivot.add(crown);

    for (const sx of [-0.17, 0.17]) {
      const sideLock = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.06, 0.16, 6, 10),
        hairMat,
      );
      sideLock.position.set(sx, 0.08, -0.02);
      headPivot.add(sideLock);
    }
  } else if (persona.hairStyle === 'wave') {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat,
    );
    crown.position.y = 0.155;
    headPivot.add(crown);

    const backWave = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.15, 0.22, 8, 12),
      hairMat,
    );
    backWave.position.set(0, 0.02, -0.1);
    backWave.castShadow = true;
    headPivot.add(backWave);
  } else if (persona.hairStyle === 'curl') {
    const curls: Array<[number, number, number, number]> = [
      [0, 0.28, -0.02, 0.14],
      [-0.12, 0.25, 0.05, 0.1],
      [0.12, 0.25, 0.05, 0.1],
      [0, 0.22, -0.14, 0.12],
    ];
    for (const [cx, cy, cz, r] of curls) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), hairMat);
      puff.position.set(cx, cy, cz);
      headPivot.add(puff);
    }
  } else if (persona.hairStyle === 'fade') {
    const topCrop = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.28),
      hairMat,
    );
    topCrop.position.set(0, 0.31, -0.01);
    topCrop.castShadow = true;
    headPivot.add(topCrop);
  } else if (persona.hairStyle === 'bun') {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.212, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    crown.position.y = 0.16;
    crown.castShadow = true;
    headPivot.add(crown);

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), hairMat);
    bun.position.set(0, 0.38, -0.06);
    bun.castShadow = true;
    headPivot.add(bun);
  } else {
    // Tousled short hair
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.212, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat,
    );
    cap.position.y = 0.16;
    cap.castShadow = true;
    headPivot.add(cap);

    const tuft = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      hairMat,
    );
    tuft.scale.set(1.4, 0.7, 1.1);
    tuft.position.set(0.03, 0.34, 0.08);
    headPivot.add(tuft);
  }

  addHeadAccessory(headPivot, persona, 1, 0.14);

  let nextBlinkAt = 1.5 + Math.random() * 3.5;

  const updatePose = (
    state: CharacterAnimState,
    dt: number,
    elapsed: number,
  ) => {
    // Natural eye blink
    if (elapsed >= nextBlinkAt) {
      eyelidsGroup.scale.y = 0.12;
      if (elapsed >= nextBlinkAt + 0.11) {
        eyelidsGroup.scale.y = 1;
        nextBlinkAt = elapsed + 2.4 + Math.random() * 3.5;
      }
    } else {
      eyelidsGroup.scale.y = 1;
    }

    const lerpRate = Math.min(1, dt * 12);

    if (state === 'walk') {
      const stride = Math.sin(elapsed * 9.5) * 0.62;
      const bounce = Math.abs(Math.sin(elapsed * 9.5)) * 0.055;
      leftLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        leftLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      rightLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        rightLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      leftLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.hipPivot.rotation.x,
        stride,
        lerpRate,
      );
      rightLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.hipPivot.rotation.x,
        -stride,
        lerpRate,
      );
      leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.kneePivot.rotation.x,
        Math.max(0, stride) * 0.55,
        lerpRate,
      );
      rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.kneePivot.rotation.x,
        Math.max(0, -stride) * 0.55,
        lerpRate,
      );
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        leftArmPivot.rotation.x,
        -stride * 0.8,
        lerpRate,
      );
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        rightArmPivot.rotation.x,
        stride * 0.8,
        lerpRate,
      );
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        rightArmPivot.rotation.z,
        0,
        lerpRate,
      );
      torsoPivot.position.y = THREE.MathUtils.lerp(
        torsoPivot.position.y,
        0.72 + bounce,
        lerpRate,
      );
      torsoPivot.rotation.x = THREE.MathUtils.lerp(
        torsoPivot.rotation.x,
        0.06,
        lerpRate,
      );
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        Math.sin(elapsed * 2) * 0.08,
        lerpRate,
      );
    } else if (state === 'sit_work' || state === 'sit_idle') {
      const isWorking = state === 'sit_work';
      leftLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        leftLeg.hipPivot.position.y,
        0.48,
        lerpRate,
      );
      rightLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        rightLeg.hipPivot.position.y,
        0.48,
        lerpRate,
      );
      leftLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.hipPivot.rotation.x,
        -1.48,
        lerpRate,
      );
      rightLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.hipPivot.rotation.x,
        -1.48,
        lerpRate,
      );
      leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.kneePivot.rotation.x,
        1.45,
        lerpRate,
      );
      rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.kneePivot.rotation.x,
        1.45,
        lerpRate,
      );
      const armL = isWorking ? -1.08 + Math.sin(elapsed * 16) * 0.12 : -0.48;
      const armR = isWorking ? -1.08 + Math.cos(elapsed * 16) * 0.12 : -0.48;
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        leftArmPivot.rotation.x,
        armL,
        lerpRate,
      );
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        rightArmPivot.rotation.x,
        armR,
        lerpRate,
      );
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        rightArmPivot.rotation.z,
        0,
        lerpRate,
      );
      torsoPivot.position.y = THREE.MathUtils.lerp(
        torsoPivot.position.y,
        0.5,
        lerpRate,
      );
      torsoPivot.rotation.x = THREE.MathUtils.lerp(
        torsoPivot.rotation.x,
        isWorking ? 0.08 : -0.06,
        lerpRate,
      );
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        isWorking
          ? Math.sin(elapsed * 1.8) * 0.06
          : Math.sin(elapsed * 0.9) * 0.2,
        lerpRate,
      );
    } else if (state === 'work') {
      leftLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        leftLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      rightLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        rightLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      leftLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      const typeL = -0.85 + Math.sin(elapsed * 16) * 0.14;
      const typeR = -0.85 + Math.cos(elapsed * 16) * 0.14;
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        leftArmPivot.rotation.x,
        typeL,
        lerpRate,
      );
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        rightArmPivot.rotation.x,
        typeR,
        lerpRate,
      );
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        rightArmPivot.rotation.z,
        0,
        lerpRate,
      );
      torsoPivot.position.y = THREE.MathUtils.lerp(
        torsoPivot.position.y,
        0.72,
        lerpRate,
      );
      torsoPivot.rotation.x = THREE.MathUtils.lerp(
        torsoPivot.rotation.x,
        0.1,
        lerpRate,
      );
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        Math.sin(elapsed * 1.8) * 0.06,
        lerpRate,
      );
    } else if (state === 'attention') {
      leftLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        leftLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      rightLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        rightLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      leftLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        leftArmPivot.rotation.x,
        0.05,
        lerpRate,
      );
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        rightArmPivot.rotation.x,
        -0.3,
        lerpRate,
      );
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        rightArmPivot.rotation.z,
        2.35 + Math.sin(elapsed * 7.5) * 0.35,
        lerpRate,
      );
      torsoPivot.position.y = THREE.MathUtils.lerp(
        torsoPivot.position.y,
        0.72 + Math.abs(Math.sin(elapsed * 3.5)) * 0.03,
        lerpRate,
      );
      torsoPivot.rotation.x = THREE.MathUtils.lerp(
        torsoPivot.rotation.x,
        0,
        lerpRate,
      );
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        Math.sin(elapsed * 2.5) * 0.16,
        lerpRate,
      );
    } else {
      leftLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        leftLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      rightLeg.hipPivot.position.y = THREE.MathUtils.lerp(
        rightLeg.hipPivot.position.y,
        0.68,
        lerpRate,
      );
      leftLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.hipPivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.hipPivot.rotation.x,
        0,
        lerpRate,
      );
      leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        leftLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(
        rightLeg.kneePivot.rotation.x,
        0,
        lerpRate,
      );
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        leftArmPivot.rotation.x,
        0.04,
        lerpRate,
      );
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        rightArmPivot.rotation.x,
        -0.04,
        lerpRate,
      );
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(
        rightArmPivot.rotation.z,
        0,
        lerpRate,
      );
      torsoPivot.position.y = THREE.MathUtils.lerp(
        torsoPivot.position.y,
        0.72 + Math.sin(elapsed * 2.2) * 0.015,
        lerpRate,
      );
      torsoPivot.rotation.x = THREE.MathUtils.lerp(
        torsoPivot.rotation.x,
        0,
        lerpRate,
      );
      headPivot.rotation.y = THREE.MathUtils.lerp(
        headPivot.rotation.y,
        Math.sin(elapsed * 0.9) * 0.18,
        lerpRate,
      );
    }
  };

  return { group, updatePose };
}

export function createAgentRigInstance(
  persona: StaffPersona,
): AgentRigInstance {
  const root = new THREE.Group();
  root.name = `agent-${persona.id}`;

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 2.35, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.15;
  hitMesh.userData['agentId'] = persona.id;
  root.add(hitMesh);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22d43b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 32),
    ringMat,
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.054;
  root.add(ringMesh);

  const stylizedHandle = createStylizedCharacter(persona);
  root.add(stylizedHandle.group);

  // Iconic floating Sims Plumbob Crystal above the Sim
  const plumbobBaseY = 2.08 * persona.heightScale;
  const plumbobGroup = new THREE.Group();
  plumbobGroup.position.set(0, plumbobBaseY, 0);

  const plumbobMat = new THREE.MeshStandardMaterial({
    color: 0x76e84b,
    emissive: 0x22c55e,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.92,
    flatShading: true,
  });
  const plumbobOuter = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    plumbobMat,
  );
  plumbobOuter.scale.set(0.72, 1.48, 0.72);
  plumbobGroup.add(plumbobOuter);

  const plumbobEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.164, 0)),
    new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    }),
  );
  plumbobEdges.scale.set(0.72, 1.48, 0.72);
  plumbobGroup.add(plumbobEdges);

  root.add(plumbobGroup);

  let elapsed = Math.random() * 5;
  let activeState: CharacterAnimState = 'idle';
  let currentMood: AgentActivityState = 'idle';
  let isSelected = false;

  const setAnimState = (next: CharacterAnimState) => {
    activeState = next;
  };

  const setPlumbobMood = (mood: AgentActivityState, selected: boolean) => {
    currentMood = mood;
    isSelected = selected;
    const meta = AGENT_STATUS_META[mood];
    plumbobMat.color.setHex(meta.threeHex);
    plumbobMat.emissive.setHex(meta.threeEmissive);
    plumbobMat.emissiveIntensity = meta.needsUser
      ? 0.8
      : mood === 'working'
        ? 0.55
        : 0.35;
    const targetScale = selected ? 1.28 : meta.needsUser ? 1.15 : 1.0;
    plumbobGroup.scale.setScalar(targetScale);
  };

  return {
    id: persona.id,
    root,
    hitMesh,
    ringMesh,
    ringMat,
    get activeState() {
      return activeState;
    },
    setAnimState,
    setPlumbobMood,
    update(dt: number) {
      elapsed += dt;
      stylizedHandle.updatePose(activeState, dt, elapsed);

      const needsUser = AGENT_STATUS_META[currentMood].needsUser;
      const isSeated = activeState === 'sit_work' || activeState === 'sit_idle';
      const spinSpeed = needsUser ? 2.8 : isSelected ? 1.8 : 1.15;
      const bobFreq = needsUser ? 4.4 : 2.5;
      const bobAmp = needsUser ? 0.095 : 0.065;
      const targetY =
        (isSeated ? plumbobBaseY - 0.22 : plumbobBaseY) +
        Math.sin(elapsed * bobFreq) * bobAmp;
      plumbobGroup.rotation.y += dt * spinSpeed;
      plumbobGroup.position.y = THREE.MathUtils.lerp(
        plumbobGroup.position.y,
        targetY,
        Math.min(1, dt * 10),
      );
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
