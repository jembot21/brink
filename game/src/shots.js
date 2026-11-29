// The screenshot scenes behind ?shot=start|play|end. Each one puts the camera where that scene should
// be seen from, sets the HUD, run tally and hotbar to match, and stages the twist: the play scene
// stands on a short plank bridge toward the islet with a plank cracking; the end scene shows the lit
// beacon with the WIN screen. main paints two frames and sets window.__shotReady.
import THREE from './three.js';
import { ISLAND } from './config.js';
import { AIR, CRYSTAL, GRASS, PLANK, STONE, WOOD } from './blocks.js';

/** The surface row whose east rim reaches farthest, so a bridge can leave from solid turf. */
function bridgeRow(island) {
  const half = ISLAND.size / 2;
  let best = { x: -Infinity, z: 0 };
  for (let iz = 0; iz < ISLAND.size; iz += 1) {
    const z = iz - half;
    if (Math.abs(z) > 4) continue;
    for (let ix = ISLAND.size - 1; ix >= 0; ix -= 1) {
      if (island.cellAt(ix, island.surfaceLayer, iz) === AIR) continue;
      const x = ix - half;
      if (x > best.x) best = { x, z };
      break;
    }
  }
  return best;
}

/** Lay planks from the east rim toward the islet at ground level; returns where the bridge starts. */
function layBridge(world, island) {
  const row = bridgeRow(island);
  const planks = [];
  for (let x = row.x + 1; x < row.x + 10; x += 1) {
    if (!world.inBounds(x, -1, row.z)) break;
    if (world.solidAt(x, -1, row.z)) {
      // Reached the islet's own rock: the bridge meets it.
      break;
    }
    world.setBlock(x, -1, row.z, PLANK, true);
    planks.push({ x, y: -1, z: row.z });
  }
  return { row, planks };
}

export function stageShot(name, { camera, player, hud, world, island, interaction, inventory, crumble, run, beacon, remesh }) {
  crumble.clearPreview();

  if (name === 'play') {
    // On a plank bridge toward the islet, one plank ahead already splitting under the twist.
    const { row, planks } = layBridge(world, island);
    remesh();
    const standing = planks[0] ?? { x: row.x, y: -1, z: row.z };
    player.place(standing.x + 0.5, 0.02, standing.z + 0.5, -Math.PI / 2, -0.28);

    // A little above and behind the boots, so the planks, the splitting board and the islet all read.
    const focus = world.islet.beacon;
    camera.position.set(standing.x + 0.5 - 2.2, 3.4, standing.z + 0.5 - 2.2);
    camera.lookAt(new THREE.Vector3(focus.x, 1.0, focus.z));

    const crack = planks[planks.length - 1];
    if (crack) crumble.previewCrack(crack.x, crack.y, crack.z, 4);

    inventory.stage({
      counts: { [GRASS]: 9, [WOOD]: 3, [STONE]: 6, [PLANK]: 14, [CRYSTAL]: 2 },
      score: 150,
      selected: 3,
    });
    run.stage({ elapsed: 47, blocksPlaced: 18 });
    interaction.preview(null);
    hud.showPlaying();
    return;
  }

  if (name === 'end') {
    // Standing on the islet before the beacon, the beacon lit, and the WIN screen over the scene.
    player.place(18, 0.02, 2.6, Math.atan2(-(19.5 - 18), -(0.5 - 2.6)), -0.1);
    // A wide view of the whole islet, the lit pillar and its beam.
    camera.position.set(12.5, 6.8, 10.5);
    camera.lookAt(new THREE.Vector3(19.5, 2.2, 0.5));
    inventory.stage({
      counts: { [GRASS]: 5, [WOOD]: 2, [STONE]: 8, [PLANK]: 11, [CRYSTAL]: 4 },
      score: 200,
      selected: 3,
    });
    run.stage({ elapsed: 96, blocksPlaced: 26 });
    beacon.setLit(true);
    interaction.preview(null);
    run.win();
    return;
  }

  // 'start' (and any unknown name): the island and the islet under the title card.
  player.place(0.5, 0.01, 5.5, 0, 0);
  camera.position.set(3, 7, 26);
  camera.lookAt(new THREE.Vector3(6, -2.5, 0));
  inventory.stage({ counts: { [GRASS]: 0, [WOOD]: 0, [STONE]: 0, [PLANK]: 0, [CRYSTAL]: 0 }, score: 0, selected: 0 });
  run.stage({ elapsed: 0, blocksPlaced: 0 });
  beacon.setLit(false);
  interaction.preview(null);
  hud.showTitle();
}
