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

/** Remove the outermost half of the island's loose blocks, as a long run under the twist would. */
function eatRim(world, island) {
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
  const remove = Math.floor(cells.length / 2);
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

/** Lay planks from the east rim toward the islet at ground level; returns where the bridge starts. */
function layBridge(world, island, maxPlanks = 10) {
  const row = bridgeRow(island);
  const planks = [];
  for (let x = row.x + 1; x < row.x + maxPlanks + 1; x += 1) {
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
    // A late run: the outer half of the loose surface is already gone, so the integrity meter sits
    // near half and the near rim is eaten well in from where it started.
    eatRim(world, island);

    // A plank bridge half-built toward the islet: five planks out, then a gap of open sky.
    const { row, planks } = layBridge(world, island, 5);

    // Cracked blocks along the new near rim, facing the camera, so they read against the void.
    const edge = edgeLoose(island, (x, y, z) => z > 3 && y >= -1);
    edge.sort((a, b) => a.x - b.x);
    const cracks = [
      edge[Math.floor(edge.length * 0.2)],
      edge[Math.floor(edge.length * 0.45)],
      edge[Math.floor(edge.length * 0.7)],
    ].filter(Boolean);
    for (const spot of cracks) crumble.previewCrack(spot.x, spot.y, spot.z, 3 + (cracks.indexOf(spot) % 2));

    // One block is caught mid-tumble in the open gap past the broken bridge end, its dust hanging
    // against the dark of the void where a still frame can read it.
    crumble.previewFall(row.x + 6, -2.4, row.z + 0.4, GRASS, 0.3);

    remesh();
    const standing = planks[0] ?? { x: row.x, y: -1, z: row.z };
    player.place(standing.x + 0.5, 0.02, standing.z + 0.5, -Math.PI / 2, -0.28);

    // Out over the void south of the eaten rim, looking north-east: the broken edge and its cracks
    // fill the foreground, the half-built bridge crosses to the right, and the islet and beam rise
    // clear above the tally and the integrity bar.
    const focus = world.islet.beacon;
    camera.position.set(standing.x + 3.5, 6.4, standing.z + 13);
    camera.lookAt(new THREE.Vector3(focus.x - 4.5, 0.8, focus.z - 1.5));

    // The planks at the player's boots and at the broken far end are giving way too.
    if (planks[0]) crumble.previewCrack(planks[0].x, planks[0].y, planks[0].z, 3);
    const last = planks[planks.length - 1];
    if (last) crumble.previewCrack(last.x, last.y, last.z, 4);

    inventory.stage({
      counts: { [GRASS]: 9, [WOOD]: 3, [STONE]: 6, [PLANK]: 14, [CRYSTAL]: 2 },
      score: 150,
      selected: 3,
    });
    run.stage({ elapsed: 63, blocksPlaced: 21 });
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
