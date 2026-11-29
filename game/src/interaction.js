// Mining and placing. Every frame the camera centre is marched through the block grid (DDA, reach
// limited) to find the first solid block and the face it was hit on. Holding the left button cracks
// that block; when its hardness is spent it becomes air, its kind is counted and the mesh is rebuilt.
// The right button places the hotbar's selected kind against the hit face, unless the new block would
// overlap the player's standing box.
import THREE from './three.js';
import { AIR, BLOCKS, isSolid } from './blocks.js';
import { BUILD, PLAYER } from './config.js';

/**
 * March a ray through the island grid and return the first solid cell, its entry face normal and the
 * distance, or null. Amanatides-Woo traversal: no triangles, no allocations per step.
 */
export function raycastBlocks(world, origin, direction, maxDistance = BUILD.reach) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  if (isSolid(world.blockAt(x, y, z))) {
    return { x, y, z, nx: 0, ny: 0, nz: 0, distance: 0 };
  }

  const stepX = Math.sign(direction.x);
  const stepY = Math.sign(direction.y);
  const stepZ = Math.sign(direction.z);
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);

  let maxX = stepX === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = stepY === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;

  let normal = [0, 0, 0];
  let distance = 0;
  for (let guard = 0; guard < 128 && distance <= maxDistance; guard += 1) {
    if (maxX <= maxY && maxX <= maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      normal = [-stepX, 0, 0];
    } else if (maxY <= maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      normal = [0, -stepY, 0];
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      normal = [0, 0, -stepZ];
    }
    if (distance > maxDistance) break;
    if (isSolid(world.blockAt(x, y, z))) {
      return { x, y, z, nx: normal[0], ny: normal[1], nz: normal[2], distance };
    }
  }
  return null;
}

/** Does a block cell overlap the player's standing box? A placed block may never do so. */
function overlapsPlayer(position, x, y, z) {
  return (
    x + 1 > position.x - PLAYER.halfWidth &&
    x < position.x + PLAYER.halfWidth &&
    z + 1 > position.z - PLAYER.halfWidth &&
    z < position.z + PLAYER.halfWidth &&
    y + 1 > position.y &&
    y < position.y + PLAYER.height
  );
}

/** The block highlight, the crack overlay and the two edits that change the world. */
export function createInteraction({ world, camera, scene, art, inventory, player, remesh, onPlace = () => {}, onMine = () => {}, onBreak = () => {} }) {
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0xf3efe6, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  outline.name = 'block-outline';
  outline.visible = false;
  outline.renderOrder = 3;
  scene.add(outline);

  const crackMaterial = new THREE.MeshBasicMaterial({
    map: art.crackTexture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const cracks = new THREE.Mesh(new THREE.BoxGeometry(1.008, 1.008, 1.008), crackMaterial);
  cracks.name = 'block-cracks';
  cracks.visible = false;
  cracks.renderOrder = 4;
  scene.add(cracks);

  const direction = new THREE.Vector3();
  let target = null;
  let progress = 0;
  let placeTimer = 0;
  let mineTimer = 0;
  let stagedStage = -1;

  function showOutline(block) {
    outline.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5);
    outline.visible = true;
  }

  function showCracks(block, stage) {
    if (!block || stage < 0) {
      cracks.visible = false;
      return;
    }
    cracks.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5);
    art.crackTexture.offset.x = Math.min(BUILD.crackStages - 1, stage) / BUILD.crackStages;
    cracks.visible = true;
  }

  function hide() {
    outline.visible = false;
    cracks.visible = false;
  }

  function tryPlace(hit, kind) {
    if (!hit || (hit.nx === 0 && hit.ny === 0 && hit.nz === 0)) return false;
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    if (!world.inBounds(x, y, z)) return false;
    if (world.blockAt(x, y, z) !== AIR) return false;
    if (overlapsPlayer(player.position, x, y, z)) return false;
    // Player-placed blocks are loose: they may crumble too, wherever they are.
    if (!world.setBlock(x, y, z, kind, true)) return false;
    remesh();
    onPlace(x, y, z, kind);
    return true;
  }

  /**
   * One frame of interaction. `mine` is the left button held, `place` the right button held or
   * freshly pressed. Returns the current target (or null) for callers that care.
   */
  function update(dt, { mine = false, place = false } = {}) {
    placeTimer = Math.max(0, placeTimer - dt);
    stagedStage = -1;
    camera.getWorldDirection(direction);
    const hit = raycastBlocks(world, camera.position, direction);

    if (!hit) {
      target = null;
      progress = 0;
      hide();
      return null;
    }

    if (!target || target.x !== hit.x || target.y !== hit.y || target.z !== hit.z) progress = 0;
    target = hit;
    showOutline(hit);

    if (mine) {
      const kind = world.blockAt(hit.x, hit.y, hit.z);
      const hardness = BLOCKS[kind]?.hardness ?? 1;
      mineTimer -= dt;
      if (mineTimer <= 0) {
        onMine(hit.x, hit.y, hit.z, kind);
        mineTimer = 0.16;
      }
      progress += dt;
      const fraction = Math.min(1, progress / hardness);
      const stage = Math.min(BUILD.crackStages - 1, Math.floor(fraction * BUILD.crackStages));
      showCracks(hit, stage);
      if (fraction >= 1) {
        world.setBlock(hit.x, hit.y, hit.z, AIR);
        inventory.mined(kind);
        remesh();
        onBreak(kind);
        progress = 0;
        mineTimer = 0;
        target = null;
        hide();
        return null;
      }
    } else {
      progress = 0;
      mineTimer = 0;
      showCracks(null);
    }

    if (place && placeTimer <= 0) {
      if (tryPlace(hit, inventory.selectedKind)) placeTimer = BUILD.placeCooldown;
    }
    return hit;
  }

  /** Forget the current target and any partial mining, for a fresh run. */
  function reset() {
    target = null;
    progress = 0;
    placeTimer = 0;
    mineTimer = 0;
    stagedStage = -1;
    hide();
  }

  /** Stage a crack overlay without the loop, for the play screenshot. */
  function preview(block, stage = 2) {
    target = block ? { ...block, nx: 0, ny: 1, nz: 0, distance: 0 } : null;
    stagedStage = block ? stage : -1;
    if (block) {
      showOutline(block);
      showCracks(block, stage);
    } else {
      hide();
    }
  }

  return {
    update,
    preview,
    reset,
    get target() {
      return target;
    },
    get progress() {
      return progress;
    },
    get stagedStage() {
      return stagedStage;
    },
    tryPlace,
  };
}
