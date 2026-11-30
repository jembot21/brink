// The twist: the island's own surface crumbles. A loose block (a surface-layer block, anything grown
// on it, or anything the player places) with air directly beneath it is exposed: after a seeded
// delay it starts cracking, then lets go and tumbles into the sky. Removing it exposes the blocks
// above, so an edge eats inward a block at a time. Interior soil and stone are not loose and never
// fall. A small pool of crack overlays draws the blocks that are currently giving way, a burst of
// dust hangs where each one lets go, and the island's integrity is measured against a snapshot of
// its loose blocks taken at the start of the run.
import THREE from './three.js';
import { AIR } from './blocks.js';
import { BUILD, CRUMBLE, PLAYER } from './config.js';
import { createRandom } from './random.js';
import { createBlockGeometry } from './islandMesh.js';
import { dotTexture } from './skyDressing.js';

const CRACK_STAGES = BUILD.crackStages;
const key = (x, y, z) => `${x},${y},${z}`;

/** A stable pseudo-random number per block, for a tumble that differs block to block. */
function hash(x, y, z) {
  let h = Math.imul(x + 13, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(z + 29, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createCrumble({ world, scene, art, seed, onFall = () => {}, onCrack = () => {}, onRemesh = () => {} }) {
  const random = createRandom((seed ^ 0x9e3779b9) >>> 0);
  const timers = new Map();
  const overlays = [];
  const staged = new Map();
  const falling = [];
  const fallGeometry = new Map();
  const fallMaterial = new THREE.MeshLambertMaterial({ map: art.texture });

  // The fall dust: one Points cloud reused by every burst. A particle gets a short life and a small
  // velocity when a block lets go, so the still frame shows a puff hanging off the broken edge.
  const DUST_MAX = 260;
  const dustPositions = new Float32Array(DUST_MAX * 3);
  const dustVelocity = new Float32Array(DUST_MAX * 3);
  const dustLife = new Float32Array(DUST_MAX);
  for (let i = 0; i < DUST_MAX; i += 1) dustPositions[i * 3 + 1] = -9999;
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustPoints = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: dotTexture('rgba(255, 244, 226, 0.95)', 'rgba(226, 196, 158, 0.4)'),
      color: 0xe8d6bd,
      size: 0.55,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dustPoints.name = 'fall-dust';
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);
  let dustCursor = 0;
  let dustAlive = 0;

  // Integrity is measured against the loose blocks standing when the run started: how much of the
  // original surface is still there. Placed blocks and mined blocks do not move the total.
  const baseline = [];
  function captureBaseline() {
    baseline.length = 0;
    const island = world.island;
    for (let ly = 0; ly < island.height; ly += 1) {
      const y = island.layerY(ly);
      for (let iz = 0; iz < island.sizeZ; iz += 1) {
        const z = iz + island.originZ;
        for (let ix = 0; ix < island.sizeX; ix += 1) {
          const x = ix + island.originX;
          if (island.blockAt(x, y, z) === AIR) continue;
          if (!island.isLoose(x, y, z)) continue;
          baseline.push(x, y, z);
        }
      }
    }
  }

  function integrity() {
    const total = baseline.length / 3;
    if (total === 0) return 100;
    let standing = 0;
    for (let i = 0; i < baseline.length; i += 3) {
      if (world.blockAt(baseline[i], baseline[i + 1], baseline[i + 2]) !== AIR) standing += 1;
    }
    return Math.round((standing / total) * 100);
  }

  for (let i = 0; i < CRUMBLE.crackPool; i += 1) {
    const texture = art.crackTexture.clone();
    texture.needsUpdate = true;
    texture.repeat.set(1 / CRACK_STAGES, 1);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), material);
    mesh.name = 'crumble-cracks';
    mesh.renderOrder = 4;
    mesh.visible = false;
    scene.add(mesh);
    overlays.push({ mesh, texture, used: false, at: null });
  }

  function takeOverlay(x, y, z, stage) {
    let slot = overlays.find((entry) => entry.used && entry.at === key(x, y, z));
    if (!slot) slot = overlays.find((entry) => !entry.used);
    // Pool exhausted: the block still crumbles, it just has to do it without a visible crack.
    if (!slot) return null;
    slot.used = true;
    slot.at = key(x, y, z);
    slot.mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    slot.texture.offset.x = Math.min(CRACK_STAGES - 1, Math.max(0, stage)) / CRACK_STAGES;
    slot.mesh.visible = true;
    return slot;
  }

  function releaseOverlay(x, y, z) {
    const at = key(x, y, z);
    for (const slot of overlays) {
      if (slot.used && slot.at === at) {
        slot.used = false;
        slot.at = null;
        slot.mesh.visible = false;
      }
    }
  }

  function spawnFalling(x, y, z, kind) {
    let geometry = fallGeometry.get(kind);
    if (!geometry) {
      geometry = createBlockGeometry(art, kind);
      fallGeometry.set(kind, geometry);
    }
    const mesh = new THREE.Mesh(geometry, fallMaterial);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    mesh.userData.vy = CRUMBLE.fallSpeed * (0.7 + hash(x, y, z) * 0.6);
    mesh.userData.spinX = (hash(z, x, y) - 0.5) * CRUMBLE.fallSpin;
    mesh.userData.spinZ = (hash(y, z, x) - 0.5) * CRUMBLE.fallSpin;
    scene.add(mesh);
    falling.push(mesh);
  }

  /** Whether the cell below is open sky: the one test that makes a loose block exposed. */
  function exposed(x, y, z) {
    return world.solidAt(x, y - 1, z) === false;
  }

  function spawnDust(x, y, z, count = 26) {
    for (let n = 0; n < count; n += 1) {
      const i = dustCursor;
      dustCursor = (dustCursor + 1) % DUST_MAX;
      if (dustLife[i] <= 0) dustAlive += 1;
      dustLife[i] = 0.45 + random() * 0.6;
      const at = i * 3;
      dustPositions[at] = x + (random() - 0.5) * 0.9;
      dustPositions[at + 1] = y + (random() - 0.5) * 0.9;
      dustPositions[at + 2] = z + (random() - 0.5) * 0.9;
      dustVelocity[at] = (random() - 0.5) * 1.9;
      dustVelocity[at + 1] = random() * 1.6 + 0.2;
      dustVelocity[at + 2] = (random() - 0.5) * 1.9;
    }
    dustGeometry.attributes.position.needsUpdate = true;
  }

  /** Drift the live dust particles, sink them and park the spent ones far below the camera. */
  function updateDust(dt) {
    if (dustAlive === 0) return;
    for (let i = 0; i < DUST_MAX; i += 1) {
      if (dustLife[i] <= 0) continue;
      dustLife[i] -= dt;
      if (dustLife[i] <= 0) {
        dustPositions[i * 3 + 1] = -9999;
        dustAlive -= 1;
        continue;
      }
      const at = i * 3;
      dustVelocity[at + 1] -= 3.4 * dt;
      dustPositions[at] += dustVelocity[at] * dt;
      dustPositions[at + 1] += dustVelocity[at + 1] * dt;
      dustPositions[at + 2] += dustVelocity[at + 2] * dt;
    }
    dustGeometry.attributes.position.needsUpdate = true;
  }

  /**
   * Bank a crystal: every waiting crack countdown within `radius` of the player restarts, so the rim
   * holds a little longer. Returns how many blocks were shored up.
   */
  function shoreUp(center, radius = CRUMBLE.shoreRadius) {
    let shored = 0;
    for (const timer of timers.values()) {
      const dx = timer.x + 0.5 - center.x;
      const dy = timer.y + 0.5 - center.y;
      const dz = timer.z + 0.5 - center.z;
      if (Math.hypot(dx, dy, dz) > radius) continue;
      timer.age = 0;
      timer.cracking = false;
      timer.lastStage = -1;
      timer.wait = CRUMBLE.waitMin + random() * (CRUMBLE.waitMax - CRUMBLE.waitMin);
      releaseOverlay(timer.x, timer.y, timer.z);
      shored += 1;
    }
    return shored;
  }

  function drop(timer) {
    const { x, y, z, kind } = timer;
    world.setBlock(x, y, z, AIR);
    timers.delete(key(x, y, z));
    releaseOverlay(x, y, z);
    spawnFalling(x, y, z, kind);
    spawnDust(x + 0.5, y + 0.25, z + 0.5);
    onFall(x, y, z);
  }

  /**
   * One frame of the crumble rule. Scans every pocket for loose blocks with sky beneath them,
   * schedules newly exposed ones, advances the schedule, and drops the ones whose time is up.
   */
  function update(dt) {
    let changed = false;
    const exposedNow = new Set();

    for (const pocket of world.pockets) {
      for (let ly = 0; ly < pocket.height; ly += 1) {
        const y = pocket.layerY(ly);
        for (let iz = 0; iz < pocket.sizeZ; iz += 1) {
          const z = iz + pocket.originZ;
          for (let ix = 0; ix < pocket.sizeX; ix += 1) {
            const x = ix + pocket.originX;
            if (!pocket.isLoose(x, y, z)) continue;
            if (!exposed(x, y, z)) continue;
            exposedNow.add(key(x, y, z));
          }
        }
      }
    }

    // A block that gained support again (a plank placed beneath it) stops its countdown.
    for (const [at, timer] of timers) {
      if (!exposedNow.has(at)) {
        releaseOverlay(timer.x, timer.y, timer.z);
        timers.delete(at);
      }
    }

    for (const at of exposedNow) {
      if (timers.has(at)) continue;
      const [x, y, z] = at.split(',').map(Number);
      const kind = world.blockAt(x, y, z);
      if (kind === AIR) continue;
      timers.set(at, {
        x,
        y,
        z,
        kind,
        age: 0,
        wait: CRUMBLE.waitMin + random() * (CRUMBLE.waitMax - CRUMBLE.waitMin),
        cracking: false,
      });
    }

    for (const [at, timer] of timers) {
      timer.age += dt;
      if (timer.age < timer.wait) continue;
      const progress = (timer.age - timer.wait) / CRUMBLE.crackTime;
      if (progress >= 1) {
        drop(timer);
        changed = true;
        continue;
      }
      const stage = Math.min(CRACK_STAGES - 1, Math.floor(progress * CRACK_STAGES));
      if (!timer.cracking) {
        timer.cracking = true;
        timer.lastStage = -1;
      }
      // One tick per step of the crack, so the warning quickens as the block gives way.
      if (stage !== timer.lastStage) {
        timer.lastStage = stage;
        onCrack(timer.x, timer.y, timer.z, stage);
      }
      takeOverlay(timer.x, timer.y, timer.z, stage);
    }

    // Falling blocks tumble down and out of sight, then leave the scene for good.
    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const mesh = falling[i];
      mesh.userData.vy += 9 * dt;
      mesh.position.y -= mesh.userData.vy * dt;
      mesh.rotation.x += mesh.userData.spinX * dt;
      mesh.rotation.z += mesh.userData.spinZ * dt;
      if (mesh.position.y < PLAYER.voidY - 14) {
        scene.remove(mesh);
        falling.splice(i, 1);
      }
    }

    updateDust(dt);
    if (changed) onRemesh();
  }

  /** Stage one crack overlay by hand, for the play screenshot. */
  function previewCrack(x, y, z, stage = 2) {
    staged.set(key(x, y, z), true);
    takeOverlay(x, y, z, stage);
  }

  /** Stage a block caught mid-tumble with its dust burst, frozen where it fell, for a screenshot. */
  function previewFall(x, y, z, kind, drop = 0.85) {
    spawnFalling(x, y, z, kind);
    const mesh = falling[falling.length - 1];
    mesh.position.y -= drop;
    mesh.rotation.set(0.42, 0.2, 0.68);
    mesh.userData.vy = 0;
    spawnDust(mesh.position.x, mesh.position.y + 0.35, mesh.position.z, 34);
    return mesh;
  }

  function clearPreview() {
    for (const at of staged.keys()) {
      const [x, y, z] = at.split(',').map(Number);
      releaseOverlay(x, y, z);
    }
    staged.clear();
  }

  function reset() {
    timers.clear();
    for (const slot of overlays) {
      slot.used = false;
      slot.at = null;
      slot.mesh.visible = false;
    }
    staged.clear();
    for (const mesh of falling) scene.remove(mesh);
    falling.length = 0;
    for (let i = 0; i < DUST_MAX; i += 1) {
      dustLife[i] = 0;
      dustPositions[i * 3 + 1] = -9999;
    }
    dustAlive = 0;
    dustGeometry.attributes.position.needsUpdate = true;
    captureBaseline();
  }

  captureBaseline();

  return {
    update,
    previewCrack,
    previewFall,
    clearPreview,
    reset,
    shoreUp,
    /** The percentage of the loose surface standing when the run started. */
    get integrity() {
      return integrity();
    },
    get dustAlive() {
      return dustAlive;
    },
    get baselineCount() {
      return baseline.length / 3;
    },
    /** The crack stage of a block that is giving way, or -1 while it waits. For tests and staging. */
    stageAt(x, y, z) {
      const timer = timers.get(key(x, y, z));
      if (!timer || !timer.cracking) return -1;
      return Math.min(CRACK_STAGES - 1, Math.floor(((timer.age - timer.wait) / CRUMBLE.crackTime) * CRACK_STAGES));
    },
    isWaiting(x, y, z) {
      return timers.has(key(x, y, z));
    },
    get activeTimers() {
      return timers.size;
    },
    get fallingCount() {
      return falling.length;
    },
  };
}
