// Everything in the sky that is not the island: the low sun's glow, a few slow clouds, three tiny
// decorative islets far out over the void, and the dust and embers that drift around the island rim.
// None of it is part of the world grid: no collision, no mining, nothing to reach. `update(dt)` only
// drifts the clouds and the motes, so the dressing keeps breathing even while the run is paused.
import THREE from './three.js';
import { SKY } from './config.js';

/** A soft round dot, painted once: the sun's disc, every mote and the fall dust share it. */
export function dotTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.45, outer);
  gradient.addColorStop(1, 'rgba(255, 240, 214, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sunDisc() {
  const material = new THREE.SpriteMaterial({
    map: dotTexture('rgba(255, 249, 232, 1)', 'rgba(255, 206, 148, 0.55)'),
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  const dir = new THREE.Vector3(SKY.sunDir.x, SKY.sunDir.y, SKY.sunDir.z).normalize();
  sprite.position.copy(dir.multiplyScalar(360));
  sprite.scale.setScalar(95);
  sprite.name = 'sun-glow';
  return sprite;
}

/** A soft cloud painted once: a few overlapping blurred puffs, no hard edges to catch the eye. */
function cloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const puffs = [
    [62, 78, 42],
    [108, 62, 52],
    [162, 72, 46],
    [204, 84, 32],
    [128, 88, 40],
  ];
  for (const [x, y, r] of puffs) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(255, 236, 214, 0.9)');
    gradient.addColorStop(0.55, 'rgba(255, 222, 192, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 210, 175, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A cloud is one soft sprite; each drifts on its own slow wind. */
function cloudCluster(random, y, texture) {
  const material = new THREE.SpriteMaterial({
    map: texture,
    color: new THREE.Color(0xffd6b8),
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const cloud = new THREE.Sprite(material);
  const width = 16 + random() * 16;
  cloud.scale.set(width, width * (0.3 + random() * 0.1), 1);
  const side = random() < 0.5 ? -1 : 1;
  cloud.position.set(side * (55 + random() * 105), y, -85 - random() * 110);
  cloud.userData.speed = 0.35 + random() * 0.5;
  cloud.userData.startX = cloud.position.x;
  return cloud;
}

/** A far-off shelf of grass over stone, tapering to a point: a miniature of the real island. */
function distantIslet(random) {
  const group = new THREE.Group();
  const grass = new THREE.MeshBasicMaterial({ color: 0x7fa855 });
  const soil = new THREE.MeshBasicMaterial({ color: 0x8a5f3e });
  const stone = new THREE.MeshBasicMaterial({ color: 0x7a7186 });
  // Three chunky shelves, not a long taper: at this distance a cone reads as a mushroom.
  const layers = [
    { w: 8, h: 1.2, d: 6, y: 0, material: grass },
    { w: 7.0, h: 1.6, d: 5.2, y: -1.4, material: soil },
    { w: 6.2, h: 2.8, d: 4.6, y: -3.6, material: stone },
    { w: 3.8, h: 2.2, d: 2.9, y: -6.1, material: stone },
  ];
  for (const layer of layers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(layer.w, layer.h, layer.d), layer.material);
    box.position.y = layer.y;
    group.add(box);
  }
  // A couple of grass blocks on the shelf, so the top is not a perfectly flat lid.
  for (let i = 0; i < 2; i += 1) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), grass);
    cube.position.set((random() - 0.5) * 3.6, 1.1, (random() - 0.5) * 2.4);
    group.add(cube);
  }
  return group;
}

/** Dust and embers rising off the island rim: one Points cloud, positions nudged each frame. */
function rimMotes(random) {
  const count = 120;
  const positions = new Float32Array(count * 3);
  const drift = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 12.5 + random() * 6.5;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -7 + random() * 14;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    drift[i * 2] = 0.25 + random() * 0.55; // rise speed
    drift[i * 2 + 1] = random() * Math.PI * 2; // sway phase
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: dotTexture('rgba(255, 224, 176, 0.9)', 'rgba(255, 170, 96, 0.35)'),
    color: 0xffc98a,
    size: 0.22,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'rim-motes';
  return { points, positions, drift, count };
}

export function createSkyDressing() {
  const group = new THREE.Group();
  group.name = 'sky-dressing';

  // A small seeded generator, so the dressing is the same on every load.
  let state = 0x51e7b3d1;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  group.add(sunDisc());

  const cloudMap = cloudTexture();
  const clouds = [];
  for (let i = 0; i < 6; i += 1) {
    const cloud = cloudCluster(random, 20 + random() * 22, cloudMap);
    clouds.push(cloud);
    group.add(cloud);
  }

  // Small fragments drifting in the void below the island, where their colour survives the fog.
  const islets = [
    { x: -30, y: -46, z: -58, scale: 0.7 },
    { x: 58, y: -44, z: -62, scale: 0.8 },
    { x: -2, y: -66, z: -105, scale: 1.0 },
  ];
  for (const spot of islets) {
    const islet = distantIslet(random);
    islet.position.set(spot.x, spot.y, spot.z);
    islet.scale.setScalar(spot.scale);
    islet.rotation.y = random() * Math.PI;
    group.add(islet);
  }

  const motes = rimMotes(random);
  group.add(motes.points);

  let clock = 0;

  /** Drift the clouds, lift the motes and sway them; everything else is still. */
  function update(dt) {
    clock += dt;
    for (const cloud of clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x - cloud.userData.startX > 60) {
        cloud.position.x = cloud.userData.startX - 60;
      }
    }
    const positions = motes.positions;
    for (let i = 0; i < motes.count; i += 1) {
      const at = i * 3;
      positions[at + 1] += motes.drift[i * 2] * dt;
      positions[at] += Math.sin(clock * 0.6 + motes.drift[i * 2 + 1]) * dt * 0.12;
      if (positions[at + 1] > 9) {
        positions[at + 1] = -8;
      }
    }
    motes.points.geometry.attributes.position.needsUpdate = true;
  }

  return { group, update };
}
