// The screenshot scenes behind ?shot=start|play|end. Each one puts the camera where that scene should
// be seen from, sets the HUD and hotbar to match, and stages a crack on the block being mined in the
// play scene. main paints two frames and sets window.__shotReady.
import THREE from './three.js';
import { ISLAND } from './config.js';
import { AIR, CRYSTAL, GRASS, PLANK, STONE, WOOD } from './blocks.js';

/** The middle of the farthest solid grass block reached from the island's centre along +x. */
function rimBlock(island) {
  const half = ISLAND.size / 2;
  let best = null;
  for (let ix = 0; ix < ISLAND.size; ix += 1) {
    for (let iz = 0; iz < ISLAND.size; iz += 1) {
      if (island.cellAt(ix, island.surfaceLayer, iz) === AIR) continue;
      const x = ix - half + 0.5;
      const z = iz - half + 0.5;
      if (!best || x > best.x) best = { x, z };
    }
  }
  return best;
}

/** A crystal shard with open sky above it: what the play scene mines. */
function surfaceCrystal(island) {
  for (let ly = island.height - 1; ly >= 0; ly -= 1) {
    const y = island.layerY(ly);
    if (y < 0) continue;
    for (let iz = 0; iz < ISLAND.size; iz += 1) {
      for (let ix = 0; ix < ISLAND.size; ix += 1) {
        if (island.cellAt(ix, ly, iz) !== CRYSTAL) continue;
        if (island.cellAt(ix, ly - 1, iz) !== AIR) continue;
        return { x: ix - ISLAND.size / 2, y, z: iz - ISLAND.size / 2 };
      }
    }
  }
  return null;
}

/** A footing `distance` blocks from the target, on grass with clear headroom. */
function standNear(island, target, distance = 4) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [dx, dz] of dirs) {
    const x = Math.floor(target.x) + dx * distance;
    const z = Math.floor(target.z) + dz * distance;
    if (!island.solidAt(x, -1, z)) continue;
    if (island.solidAt(x, 0, z) || island.solidAt(x, 1, z) || island.solidAt(x, 2, z)) continue;
    return { x: x + 0.5, z: z + 0.5 };
  }
  return { x: island.spawn.x, z: island.spawn.z };
}

export function stageShot(name, { camera, player, hud, island, interaction, inventory }) {
  if (name === 'play') {
    // Standing on the turf, mid-mine on a crystal shard, with a tally from the run so far.
    const target = surfaceCrystal(island);
    const stand = target ? standNear(island, target) : { x: island.spawn.x, z: island.spawn.z };
    let yaw = 0;
    let pitch = -0.24;
    if (target) {
      const tx = target.x + 0.5;
      const ty = target.y + 0.5;
      const tz = target.z + 0.5;
      const dx = tx - stand.x;
      const dz = tz - stand.z;
      const horizontal = Math.max(0.001, Math.hypot(dx, dz));
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(ty - (0.01 + 1.62), horizontal);
    }
    player.place(stand.x, 0.01, stand.z, yaw, pitch);
    player.applyCamera(camera);
    inventory.stage({
      counts: { [GRASS]: 12, [WOOD]: 4, [STONE]: 9, [PLANK]: 6, [CRYSTAL]: 2 },
      score: 100,
      selected: 4,
    });
    if (target) interaction.preview(target, 3);
    hud.showPlaying();
    return;
  }

  if (name === 'end') {
    // On the last block before the drop, tipped over the edge and down into the void.
    const rim = rimBlock(island);
    player.place(rim.x - 2.5, 0.01, rim.z, -Math.PI / 2, -0.34);
    player.applyCamera(camera);
    inventory.stage({
      counts: { [GRASS]: 7, [WOOD]: 2, [STONE]: 11, [PLANK]: 3, [CRYSTAL]: 1 },
      score: 50,
      selected: 0,
    });
    interaction.preview(null);
    hud.showPlaying('the void has no floor');
    return;
  }

  // 'start' (and any unknown name): an outside view of the whole island under the title card.
  player.place(0.5, 0.01, 5.5, 0, 0);
  camera.position.set(15, 5.5, 19);
  camera.lookAt(new THREE.Vector3(0, -1.6, 0));
  inventory.stage({ counts: { [GRASS]: 0, [WOOD]: 0, [STONE]: 0, [PLANK]: 0, [CRYSTAL]: 0 }, score: 0, selected: 0 });
  interaction.preview(null);
  hud.showTitle();
}
