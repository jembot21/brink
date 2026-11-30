// The screenshot scenes behind ?shot=start|play|end. Each one puts the camera where that scene should
// be seen from, sets the HUD, run tally and hotbar to match, and stages the twist: the play scene is
// the run's endgame — the island down to a quarter of its surface, two blocks mid-fall, and a player
// on a bridge that stops two planks short of the islet; the end scene shows the WIN screen with the
// beacon's ignition flare held partway through. main paints two frames and sets window.__shotReady.
import THREE from './three.js';
import { ISLAND } from './config.js';
import { AIR, CRYSTAL, GRASS, PLANK, STONE, WOOD } from './blocks.js';

/** The eastmost solid surface block in one row, or null where the row is all void. */
function eastEdge(island, z) {
  const half = ISLAND.size / 2;
  const iz = z + half;
  for (let ix = ISLAND.size - 1; ix >= 0; ix -= 1) {
    if (island.cellAt(ix, island.surfaceLayer, iz) !== AIR) return ix - half;
  }
  return null;
}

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

/** Remove the outermost `fraction` of the island's loose blocks, as a long run under the twist would. */
function eatRim(world, island, fraction = 0.5) {
  const half = ISLAND.size / 2;
  const cells = [];
  for (let ly = 0; ly < island.height; ly += 1) {
    const y = island.layerY(ly);
    for (let iz = 0; iz < island.sizeZ; iz += 1) {
      const z = iz + island.originZ;
      for (let ix = 0; ix < island.sizeX; ix += 1) {
        const x = ix + island.originX;
        if (!island.isLoose(x, y, z)) continue;
        if (island.blockAt(x, y, z) === AIR) continue;
        cells.push({ x, y, z, d: Math.hypot((x + 0.5) / half, (z + 0.5) / half) });
      }
    }
  }
  cells.sort((a, b) => b.d - a.d);
  const remove = Math.floor(cells.length * fraction);
  for (let i = 0; i < remove; i += 1) world.setBlock(cells[i].x, cells[i].y, cells[i].z, AIR);
  return remove;
}

/** Loose blocks at the new edge (an empty horizontal neighbour), optionally filtered. */
function edgeLoose(island, keep = () => true) {
  const found = [];
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (let ly = 0; ly < island.height; ly += 1) {
    const y = island.layerY(ly);
    for (let iz = 0; iz < island.sizeZ; iz += 1) {
      const z = iz + island.originZ;
      for (let ix = 0; ix < island.sizeX; ix += 1) {
        const x = ix + island.originX;
        if (!island.isLoose(x, y, z)) continue;
        if (island.blockAt(x, y, z) === AIR) continue;
        if (!keep(x, y, z)) continue;
        const open = dirs.some(([dx, dy, dz]) => island.blockAt(x + dx, y + dy, z + dz) === AIR);
        if (open) found.push({ x, y, z });
      }
    }
  }
  return found;
}

/** The surface block nearest the camera (+z) in one column, or null over the void. */
function nearRim(island, x) {
  const half = ISLAND.size / 2;
  const ix = x + half;
  for (let iz = ISLAND.size - 1; iz >= 0; iz -= 1) {
    if (island.cellAt(ix, island.surfaceLayer, iz) === AIR) continue;
    return iz - half;
  }
  return null;
}

/** How many planks span the gap from this row's east edge to the islet's own rock. */
function bridgeSpan(world, row) {
  let span = 0;
  for (let x = row.x + 1; x < row.x + 64; x += 1) {
    if (!world.inBounds(x, -1, row.z)) break;
    if (world.solidAt(x, -1, row.z)) break;
    span += 1;
  }
  return span;
}

/** Lay planks from the east rim toward the islet at ground level; returns where the bridge starts. */
function layBridge(world, island, plankCount = 10, row = bridgeRow(island)) {
  const planks = [];
  for (let x = row.x + 1; x < row.x + plankCount + 1; x += 1) {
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
    // The run's endgame: the outermost 72% of the loose surface is gone, so the integrity meter
    // reads around 30% in its red band and the rim has eaten in almost to the last few blocks.
    eatRim(world, island, 0.72);

    // A bridge from what is left of the east rim, on the islet's own south flank so the last gap
    // reads clean against the void, and stopping two planks short of the islet's rock.
    const row = { x: eastEdge(island, 2) ?? 0, z: 2 };
    const span = bridgeSpan(world, row);
    const planksWanted = Math.max(4, span - 2);
    const { planks } = layBridge(world, island, planksWanted, row);

    // Cracked blocks along the new rim nearest the camera, so they read against the void.
    const edge = edgeLoose(island, (x, y, z) => z >= row.z && y >= -1);
    edge.sort((a, b) => Math.hypot(a.x - row.x, a.z - row.z) - Math.hypot(b.x - row.x, b.z - row.z));
    const cracks = [edge[Math.floor(edge.length * 0.25)], edge[Math.floor(edge.length * 0.6)]].filter(Boolean);
    for (const spot of cracks) crumble.previewCrack(spot.x, spot.y, spot.z, 3 + (cracks.indexOf(spot) % 2));

    // Two blocks let go at once, both silhouetted against the void: one in the gap just past the
    // bridge's end, one tearing off the bridge itself, dust hanging over the drop beneath each.
    const last = planks[planks.length - 1] ?? { x: row.x, y: -1, z: row.z };
    crumble.previewFall(last.x + 1.4, -1.9, last.z + 0.3, GRASS, 0.45);
    // The second is a plank tearing off the bridge itself, a few spans back and a little lower, so
    // the two chunks hang apart in the void.
    crumble.previewFall(last.x - 3.2, -2.6, last.z + 0.5, PLANK, 0.4);

    remesh();
    // Standing at the broken end of the bridge, the plank under their boots giving way.
    const standing = planks[planks.length - 1] ?? { x: row.x, y: -1, z: row.z };
    player.place(standing.x + 0.5, 0.02, standing.z + 0.5, -Math.PI / 2, -0.2);
    crumble.previewCrack(standing.x, standing.y, standing.z, 4);
    const behind = planks[planks.length - 2];
    if (behind) crumble.previewCrack(behind.x, behind.y, behind.z, 2);

    // Out over the void south of the eaten rim, looking north-east along the bridge: the cracked
    // planks underfoot fill the foreground, the last two planks of open sky stand between the
    // player and the islet, and the beam rises clear on the right.
    camera.position.set(standing.x + 1.1, 4.9, standing.z + 11.9);
    camera.lookAt(new THREE.Vector3(world.islet.beacon.x - 3.3, 1.1, standing.z + 0.4));

    inventory.stage({
      counts: { [GRASS]: 4, [WOOD]: 2, [STONE]: 3, [PLANK]: 5, [CRYSTAL]: 1 },
      score: 250,
      selected: 3,
    });
    run.stage({ elapsed: 78, blocksPlaced: 30 });
    interaction.preview(null);
    hud.showPlaying();
    return;
  }

  if (name === 'end') {
    // Standing on the islet before the beacon, the beacon lit, and the WIN screen over the scene.
    player.place(18, 0.02, 2.6, Math.atan2(-(19.5 - 18), -(0.5 - 2.6)), -0.1);
    // A wide view of the whole islet, the lit pillar and its beam, set low enough that the Win
    // title sits above the light and the tally card sits below the rock.
    camera.position.set(9.5, 8.2, 16);
    camera.lookAt(new THREE.Vector3(19.5, 5.2, 0.5));
    inventory.stage({
      counts: { [GRASS]: 5, [WOOD]: 2, [STONE]: 8, [PLANK]: 11, [CRYSTAL]: 4 },
      score: 200,
      selected: 3,
    });
    run.stage({ elapsed: 96, blocksPlaced: 26 });
    beacon.setLit(true);
    interaction.preview(null);
    run.win();
    // run.win() fires the ignition flare on the real WIN path; hold it partway through so the shot
    // catches the pulse at full spread and the beam still catching.
    beacon.update(0.4);
    return;
  }

  // 'start' (and any unknown name): the cover. A three-quarter dusk vista with the island to the
  // left, the islet and its beam standing clear to the right, and the rim giving way: two blocks
  // caught mid-crack and one tumbling off the east edge.
  player.place(0.5, 0.01, 5.5, 0, 0);
  // A step right and back from the old cover view, so the islet is not clipped by the frame and
  // the beam rises clear of the title into the dark of the sky.
  camera.position.set(14, 9.2, 30);
  camera.lookAt(new THREE.Vector3(9, 1.4, 0));

  // Cracks on the near rim, where the tiles are large enough to see, and on the east rim toward
  // the islet; one block has just let go of the near edge and hangs in the air.
  const nearZ = nearRim(island, -5);
  if (nearZ !== null) crumble.previewCrack(-5, -1, nearZ, 4);
  const nextZ = nearRim(island, -3);
  if (nextZ !== null) crumble.previewCrack(-3, -1, nextZ, 2);
  const rim = bridgeRow(island);
  crumble.previewCrack(rim.x, -1, rim.z, 3);
  crumble.previewFall(-4, -2.6, (nearZ ?? 6) + 1.6, GRASS, 0.2);

  inventory.stage({ counts: { [GRASS]: 0, [WOOD]: 0, [STONE]: 0, [PLANK]: 0, [CRYSTAL]: 0 }, score: 0, selected: 0 });
  run.stage({ elapsed: 0, blocksPlaced: 0 });
  beacon.setLit(false);
  interaction.preview(null);
  hud.showCover();
}
