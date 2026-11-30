// The Beacon Islet: a small floating shelf east of the island, its surface a bridgeable gap away.
// It is a block grid of its own, with the same local-vs-world split as the island, so the mesh
// builder and the player can treat both alike. Its own rock never crumbles; only what is placed on
// it may. The beacon — a crystal pillar and the light standing above it — is built here too.
import THREE from './three.js';
import { ISLET } from './config.js';
import { AIR, CRYSTAL, GRASS, STONE } from './blocks.js';
import { dotTexture } from './skyDressing.js';

const ABOVE = 8;

/** How long the ignition flare takes from the touch to its steady lit state, in seconds. */
const BURST_TIME = 1.15;
/** Rising sparks the flare throws off, and how long each lives. */
const SPARK_MAX = 150;
const SPARK_LIFE = 1.35;

export function createIslet() {
  const { originX, originZ, sizeX, sizeZ, centerX, centerZ, radius, taper, layers, pillar } = ISLET;
  const height = layers + ABOVE;
  const cells = new Uint8Array(sizeX * sizeZ * height);
  const loose = new Uint8Array(sizeX * sizeZ * height);

  const index = (ix, ly, iz) => (ly * sizeZ + iz) * sizeX + ix;
  const inGrid = (ix, ly, iz) => ix >= 0 && iz >= 0 && ly >= 0 && ix < sizeX && iz < sizeZ && ly < height;

  const layerY = (ly) => ABOVE - 1 - ly;

  function cellAt(ix, ly, iz) {
    return inGrid(ix, ly, iz) ? cells[index(ix, ly, iz)] : AIR;
  }

  function inBounds(x, y, z) {
    return inGrid(x - originX, ABOVE - 1 - y, z - originZ);
  }

  function setBlock(x, y, z, id, canCrumble = false) {
    const ix = x - originX;
    const ly = ABOVE - 1 - y;
    const iz = z - originZ;
    if (!inGrid(ix, ly, iz)) return false;
    const at = index(ix, ly, iz);
    cells[at] = id;
    loose[at] = id === AIR ? 0 : canCrumble ? 1 : 0;
    return true;
  }

  function generate() {
    cells.fill(AIR);
    loose.fill(0);
    const cx = centerX - originX;
    const cz = centerZ - originZ;
    for (let iz = 0; iz < sizeZ; iz += 1) {
      for (let ix = 0; ix < sizeX; ix += 1) {
        const d = Math.hypot(ix + 0.5 - cx, iz + 0.5 - cz);
        for (let depth = 0; depth < layers; depth += 1) {
          if (d > radius - depth * taper) continue;
          const id = depth < 2 ? GRASS : STONE;
          cells[index(ix, ABOVE + depth, iz)] = id;
        }
      }
    }

    // The crystal pillar stands on the turf, four blocks tall, with a ragged little cluster beside it.
    const pillarX = Math.floor(cx);
    const pillarZ = Math.floor(cz);
    for (let step = 1; step <= pillar; step += 1) {
      cells[index(pillarX, ABOVE - step, pillarZ)] = CRYSTAL;
    }
    for (const [dx, dz] of [[-2, 0], [1, 2], [2, -1]]) {
      const ix = pillarX + dx;
      const iz = pillarZ + dz;
      if (cellAt(ix, ABOVE, iz) === GRASS) cells[index(ix, ABOVE - 1, iz)] = CRYSTAL;
    }
  }

  function blockAt(x, y, z) {
    return cellAt(x - originX, ABOVE - 1 - y, z - originZ);
  }

  function solidAt(x, y, z) {
    return blockAt(x, y, z) !== AIR;
  }

  function isLoose(x, y, z) {
    return inBounds(x, y, z) && loose[index(x - originX, ABOVE - 1 - y, z - originZ)] === 1;
  }

  generate();

  // Where the pillar meets the sky: the middle of the beacon column, for both the touch test and light.
  const beacon = {
    x: centerX,
    y: pillar / 2,
    z: centerZ,
    top: pillar,
  };

  return {
    sizeX,
    sizeZ,
    originX,
    originZ,
    height,
    surfaceLayer: ABOVE,
    beacon,
    generate,
    layerY,
    cellAt,
    inBounds,
    setBlock,
    blockAt,
    solidAt,
    isLoose,
  };
}

/**
 * The beacon's visual: a wide soft beam, a brighter core, a glow at the pillar's top and a cool
 * point light. `lit` brightens the whole thing once the beacon is touched; `ignite()` fires the
 * one-shot flare — an expanding glow and ground ring, a ring of rising sparks, and the beam
 * brightening and thickening as it catches — and `update(dt)` advances it until it settles.
 */
export function createBeaconVisual(islet) {
  const group = new THREE.Group();
  group.name = 'beacon';
  const { x, y, z, top } = islet.beacon;

  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0x9bf7e0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 64, 14, 1, true), beamMaterial);
  beam.position.set(x, top + 32, z);
  beam.renderOrder = 2;
  group.add(beam);

  const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0xd8fffa,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 64, 10, 1, true), coreMaterial);
  core.position.set(x, top + 32, z);
  core.renderOrder = 2;
  group.add(core);

  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.7 });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMaterial);
  glow.position.set(x, top + 0.4, z);
  group.add(glow);

  const light = new THREE.PointLight(0x7ef2dc, 0.9, 20, 2);
  light.position.set(x, top + 1.2, z);
  group.add(light);

  // The flare: a soft radial glow at the crown and a flat ring racing out over the islet's turf.
  const pulseMaterial = new THREE.SpriteMaterial({
    map: dotTexture('rgba(232, 255, 251, 1)', 'rgba(126, 242, 220, 0.6)'),
    color: 0xd8fffa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const pulse = new THREE.Sprite(pulseMaterial);
  pulse.name = 'beacon-pulse';
  pulse.position.set(x, top + 0.6, z);
  pulse.renderOrder = 6;
  pulse.visible = false;
  group.add(pulse);

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xa9fff0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.12, 44), ringMaterial);
  ring.name = 'beacon-ring';
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.04, z);
  ring.renderOrder = 5;
  ring.visible = false;
  group.add(ring);

  // Rising sparks: one Points cloud, spawned in a ring around the pillar at ignition and lifted by
  // its own velocity, reusing the sky dressing's soft dot texture.
  const sparkPositions = new Float32Array(SPARK_MAX * 3);
  const sparkVelocity = new Float32Array(SPARK_MAX * 3);
  const sparkLife = new Float32Array(SPARK_MAX);
  for (let i = 0; i < SPARK_MAX; i += 1) sparkPositions[i * 3 + 1] = -9999;
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparks = new THREE.Points(
    sparkGeometry,
    new THREE.PointsMaterial({
      map: dotTexture('rgba(240, 255, 252, 1)', 'rgba(126, 242, 220, 0.5)'),
      color: 0xb8fff2,
      size: 0.34,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
    }),
  );
  sparks.name = 'beacon-sparks';
  sparks.frustumCulled = false;
  group.add(sparks);

  let lit = false;
  let burstAge = -1;
  let ignitions = 0;
  // The sparks keep their own clock: they outlive the beam's flare a little.
  let sparkAge = null;

  /** `1` at the peak of the flare, `0` once it has settled: quick to catch, slower to fade. */
  function burstLevel(age) {
    if (age < 0 || age >= BURST_TIME) return 0;
    const u = age / BURST_TIME;
    const rise = Math.min(1, u / 0.18);
    return rise * (1 - Math.max(0, (u - 0.3) / 0.7)) ** 1.4;
  }

  /** Paint the pillar, beam and glow for the current lit state plus the flare's envelope. */
  function applyVisual() {
    const level = burstLevel(burstAge);
    const u = burstAge < 0 ? 0 : Math.min(1, burstAge / BURST_TIME);

    beamMaterial.opacity = (lit ? 0.3 : 0.16) + level * 0.38;
    const thickness = 1 + level * 1.0;
    beam.scale.set(thickness, 1, thickness);

    coreMaterial.opacity = (lit ? 0.68 : 0.4) + level * 0.18;
    const coreThickness = 1 + level * 0.6;
    core.scale.set(coreThickness, 1, coreThickness);

    glowMaterial.opacity = (lit ? 1 : 0.7) + level * 0.3;
    glow.scale.setScalar((lit ? 1.5 : 1) * (1 + level * 1.1));
    light.intensity = (lit ? 2 : 0.9) + level * 5;

    // The glow pulse races out from the crown and fades; the ring spreads across the turf.
    pulse.visible = level > 0.001;
    pulse.scale.setScalar(3 + u * 20);
    pulseMaterial.opacity = level * 0.85;

    ring.visible = level > 0.001;
    ring.scale.setScalar(1 + u * 11);
    ringMaterial.opacity = level * 0.85;

    sparks.visible = sparkAge !== null;
  }

  /** Throw a fresh ring of sparks off the pillar's base. */
  function spawnSparks() {
    for (let i = 0; i < SPARK_MAX; i += 1) {
      const angle = (i / SPARK_MAX) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const radius = 0.65 + Math.random() * 0.85;
      const at = i * 3;
      sparkPositions[at] = x + Math.cos(angle) * radius;
      sparkPositions[at + 1] = 0.05 + Math.random() * 0.6;
      sparkPositions[at + 2] = z + Math.sin(angle) * radius;
      sparkVelocity[at] = Math.cos(angle) * (0.5 + Math.random() * 1.4);
      sparkVelocity[at + 1] = 2.2 + Math.random() * 3.6;
      sparkVelocity[at + 2] = Math.sin(angle) * (0.5 + Math.random() * 1.4);
      sparkLife[i] = SPARK_LIFE * (0.55 + Math.random() * 0.45);
    }
    sparkAge = 0;
    sparkGeometry.attributes.position.needsUpdate = true;
  }

  function updateSparks(dt) {
    if (sparkAge === null) return;
    sparkAge += dt;
    let alive = 0;
    for (let i = 0; i < SPARK_MAX; i += 1) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt;
      if (sparkLife[i] <= 0) {
        sparkPositions[i * 3 + 1] = -9999;
        continue;
      }
      alive += 1;
      const at = i * 3;
      sparkVelocity[at + 1] -= 1.1 * dt;
      sparkPositions[at] += sparkVelocity[at] * dt;
      sparkPositions[at + 1] += sparkVelocity[at + 1] * dt;
      sparkPositions[at + 2] += sparkVelocity[at + 2] * dt;
    }
    sparkGeometry.attributes.position.needsUpdate = true;
    if (alive === 0) {
      sparkAge = null;
      sparks.visible = false;
    }
  }

  function setLit(next) {
    lit = next;
    applyVisual();
  }

  /** Light the beacon: the steady lit state plus the one-shot flare. Safe to call once per run. */
  function ignite() {
    ignitions += 1;
    lit = true;
    burstAge = 0;
    spawnSparks();
    applyVisual();
  }

  /** One frame of the flare: advance the envelope, the sparks and the beam's catch. */
  function update(dt) {
    if (burstAge >= 0) {
      burstAge += dt;
      if (burstAge >= BURST_TIME) burstAge = -1;
      applyVisual();
    }
    updateSparks(dt);
  }

  /** Back to dark and quiet, for a restart. */
  function reset() {
    lit = false;
    burstAge = -1;
    sparkAge = null;
    for (let i = 0; i < SPARK_MAX; i += 1) {
      sparkLife[i] = 0;
      sparkPositions[i * 3 + 1] = -9999;
    }
    sparkGeometry.attributes.position.needsUpdate = true;
    sparks.visible = false;
    applyVisual();
  }

  applyVisual();

  return {
    group,
    setLit,
    ignite,
    update,
    reset,
    /** How many times the flare has been fired: the headless check reads it. */
    get ignitions() {
      return ignitions;
    },
    get bursting() {
      return burstAge >= 0;
    },
    get burstAge() {
      return burstAge;
    },
    get sparksAlive() {
      let alive = 0;
      for (let i = 0; i < SPARK_MAX; i += 1) if (sparkLife[i] > 0) alive += 1;
      return alive;
    },
  };
}
