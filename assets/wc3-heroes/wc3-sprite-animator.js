/**
 * Reusable Three.js sprite-sheet UV animator for 4-frame Warcraft III Hero strips.
 * Frames: [0: Idle, 1: Walk Left, 2: Walk Right, 3: Cast/Attack]
 */
export function createWc3SpriteController(THREE, texture, options = {}) {
  const frameCount = options.frameCount ?? 4;
  const width = options.width ?? 2.6;
  const height = options.height ?? 2.6;

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1 / frameCount, 1);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.y = height / 2;

  const clips = {
    idle: [0],
    walk: [1, 0, 2, 0],
    work: [0, 3],
  };

  let timer = 0;

  return {
    mesh,
    update(dt, state, facingRight = true, camera = null) {
      timer += dt;
      const clip = clips[state] ?? clips.idle;
      const fps = state === 'walk' ? 7 : state === 'work' ? 2.2 : 1;
      const frame = clip[Math.floor(timer * fps) % clip.length];

      const sign = facingRight ? 1 : -1;
      texture.repeat.x = sign / frameCount;
      texture.offset.x = facingRight
        ? frame / frameCount
        : (frame + 1) / frameCount;

      if (camera) {
        mesh.lookAt(camera.position.x, mesh.position.y, camera.position.z);
      }

      if (state === 'walk') {
        mesh.position.y = height / 2 + Math.abs(Math.sin(timer * 12)) * 0.12;
      } else {
        mesh.position.y = height / 2 + Math.sin(timer * 2.4) * 0.03;
      }
    },
  };
}
