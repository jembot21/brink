// The island itself: a block grid grown from the seed, plus the queries the player's feet and the
// mining ray need. A 24 x 24 footprint, a few layers deep, its underside pulled in on every layer so
// it ends in a point, low mounds on top, wood stumps, a small plank deck and crystal shards standing
// on the turf. Coordinates here are block coordinates: `x` in [-size/2, size/2), `y` with 0 the level
// the grass makes with, one block per unit, `z` the same span.
import { ISLAND } from './config.js';
import { createRandom } from './random.js';
import { AIR, CRYSTAL, GRASS, PLANK, STONE, WOOD, isSolid } from './blocks.js';

/**
 * `loose` marks the cells allowed to crumble: the surface layer and everything grown or built above
 * it, plus anything the player places. The island's own underground stays put for good.
 */
export function createIsland(seed) {
  const { size, thickness, taper, headroom: ABOVE } = ISLAND;
  const half = size / 2;
  const height = thickness + ABOVE;
  // Layer 0 is the highest possible cell; the grass surface is layer ABOVE.
  const cells = new Uint8Array(size * size * height);
  const loose = new Uint8Array(size * size * height);

  const index = (ix, ly, iz) => (ly * size + iz) * size + ix;
  const inGrid = (ix, ly, iz) => ix >= 0 && iz >= 0 && ly >= 0 && ix < size && iz < size && ly < height;

  /** The world y of the block sitting in layer `ly` of the grid. */
  const layerY = (ly) => ABOVE - 1 - ly;

  /** A cell by layer, empty wherever the grid ends. */
  function cellAt(ix, ly, iz) {
    return inGrid(ix, ly, iz) ? cells[index(ix, ly, iz)] : AIR;
  }

  /** Whether integer block coordinates are inside the grid a placed block could occupy. */
  function inBounds(x, y, z) {
    return inGrid(x + half, ABOVE - 1 - y, z + half);
  }

  /**
   * Place or clear a block. Returns false when the cell lies outside the grid. `canCrumble` marks
   * the cell loose (player-placed blocks pass true); clearing a cell forgets the flag.
   */
  function setBlock(x, y, z, id, canCrumble = false) {
    const ix = x + half;
    const ly = ABOVE - 1 - y;
    const iz = z + half;
    if (!inGrid(ix, ly, iz)) return false;
    const at = index(ix, ly, iz);
    cells[at] = id;
    loose[at] = id === AIR ? 0 : canCrumble ? 1 : 0;
    return true;
  }

  /** Whether the cell at these block coordinates may crumble (false outside the grid). */
  function isLoose(x, y, z) {
    const ix = x + half;
    const ly = ABOVE - 1 - y;
    const iz = z + half;
    if (!inGrid(ix, ly, iz)) return false;
    return loose[index(ix, ly, iz)] === 1;
  }

  /** Grow the island: a ragged disc on top, grass over soil over stone, with deep crystal veins. */
  function generate() {
    const random = createRandom(seed);
    cells.fill(AIR);
    loose.fill(0);
    // One noise value per column, reused by every layer, keeps the rim's bays and headlands coherent.
    const rim = new Float32Array(size * size);
    for (let i = 0; i < rim.length; i += 1) rim[i] = (random() - 0.5) * 0.2;
    const reach = (ix, iz) => Math.hypot((ix + 0.5 - half) / half, (iz + 0.5 - half) / half) + rim[iz * size + ix];

    for (let iz = 0; iz < size; iz += 1) {
      for (let ix = 0; ix < size; ix += 1) {
        const radius = reach(ix, iz);
        for (let depth = 0; depth < thickness; depth += 1) {
          if (radius > 1 - depth * taper) continue;
          let id = depth < 2 ? GRASS : STONE;
          if (depth >= 2 && random() < 0.04) id = CRYSTAL;
          cells[index(ix, ABOVE + depth, iz)] = id;
          // Only the topmost layer is a surface block: the soil and stone below are interior.
          loose[index(ix, ABOVE + depth, iz)] = depth === 0 ? 1 : 0;
        }
      }
    }

    // Low mounds: one or two blocks of turf standing above the surface, well inside the rim.
    for (let mound = 0; mound < 12; mound += 1) {
      const ix = 2 + Math.floor(random() * (size - 4));
      const iz = 2 + Math.floor(random() * (size - 4));
      if (reach(ix, iz) > 0.72) continue;
      if (cellAt(ix, ABOVE, iz) !== GRASS) continue;
      const tall = random() < 0.4 ? 2 : 1;
      for (let step = 1; step <= tall; step += 1) {
        cells[index(ix, ABOVE - step, iz)] = GRASS;
        loose[index(ix, ABOVE - step, iz)] = 1;
      }
    }

    /** A random column inside the rim whose surface is grass and whose top cells are open. */
    function openColumn(maxReach = 0.68, clearance = 2) {
      for (let tryIndex = 0; tryIndex < 40; tryIndex += 1) {
        const ix = 2 + Math.floor(random() * (size - 4));
        const iz = 2 + Math.floor(random() * (size - 4));
        if (reach(ix, iz) > maxReach) continue;
        if (cellAt(ix, ABOVE, iz) !== GRASS) continue;
        let clear = true;
        for (let step = 1; step <= clearance; step += 1) {
          if (cellAt(ix, ABOVE - step, iz) !== AIR) clear = false;
        }
        if (clear) return { ix, iz };
      }
      return null;
    }

    // Wood stumps: short logs standing on the turf, so wood can be mined, not only placed.
    for (let stump = 0; stump < 4; stump += 1) {
      const spot = openColumn(0.68, 3);
      if (!spot) continue;
      const tall = random() < 0.55 ? 2 : 3;
      for (let step = 1; step <= tall; step += 1) {
        cells[index(spot.ix, ABOVE - step, spot.iz)] = WOOD;
        loose[index(spot.ix, ABOVE - step, spot.iz)] = 1;
      }
    }

    // A small abandoned plank deck: a landmark, and the only source of planks to mine.
    const deck = openColumn(0.6, 2);
    if (deck) {
      for (let dx = 0; dx < 2; dx += 1) {
        for (let dz = 0; dz < 2; dz += 1) {
          if (cellAt(deck.ix + dx, ABOVE, deck.iz + dz) !== GRASS) continue;
          if (cellAt(deck.ix + dx, ABOVE - 1, deck.iz + dz) !== AIR) continue;
          cells[index(deck.ix + dx, ABOVE - 1, deck.iz + dz)] = PLANK;
          loose[index(deck.ix + dx, ABOVE - 1, deck.iz + dz)] = 1;
        }
      }
      cells[index(deck.ix, ABOVE - 1, deck.iz)] = PLANK;
      loose[index(deck.ix, ABOVE - 1, deck.iz)] = 1;
    }

    // Crystal shards standing proud of the turf: visible targets, and each one scores when mined.
    for (let shard = 0; shard < 9; shard += 1) {
      const spot = openColumn(0.7, 3);
      if (!spot) continue;
      cells[index(spot.ix, ABOVE - 1, spot.iz)] = CRYSTAL;
      loose[index(spot.ix, ABOVE - 1, spot.iz)] = 1;
      if (random() < 0.45) {
        cells[index(spot.ix, ABOVE - 2, spot.iz)] = CRYSTAL;
        loose[index(spot.ix, ABOVE - 2, spot.iz)] = 1;
      }
    }
  }

  /** The block at integer world coordinates: block x spans [x, x + 1), block y likewise. */
  function blockAt(x, y, z) {
    return cellAt(x + half, ABOVE - 1 - y, z + half);
  }

  /** Whether a block cell is solid: the question the player's body asks of the world. */
  function solidAt(x, y, z) {
    return isSolid(blockAt(x, y, z));
  }

  generate();

  return {
    seed,
    size,
    /** The generic grid view the mesh builder and world queries use. */
    sizeX: size,
    sizeZ: size,
    originX: -half,
    originZ: -half,
    thickness,
    height,
    /** The layer the grass surface sits in. */
    surfaceLayer: ABOVE,
    /** Feet-on-the-ground start: the middle of the top layer, a little back from the centre. */
    spawn: { x: 0.5, y: 0.01, z: 5.5 },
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
