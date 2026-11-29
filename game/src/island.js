// The island itself: a block grid grown from the seed, plus the queries the player's feet need.
// A 24 x 24 footprint, a few layers deep, its underside pulled in on every layer so it ends in a
// point, and a handful of low mounds on top. Coordinates here are block coordinates: `x` in
// [-size/2, size/2), `y` with 0 the level the grass makes with, one block per unit, `z` the same span.
import { ISLAND } from './config.js';
import { AIR, CRYSTAL, MOSS, PEAT, SLATE, isSolid } from './blocks.js';

/** Empty layers kept above the surface, so mounds (and later, built blocks) have somewhere to go. */
const ABOVE = 2;

export function createIsland(random) {
  const { size, thickness, taper } = ISLAND;
  const half = size / 2;
  const height = thickness + ABOVE;
  // Layer 0 is the highest possible cell; the grass surface is layer ABOVE.
  const cells = new Uint8Array(size * size * height);

  const index = (ix, ly, iz) => (ly * size + iz) * size + ix;
  const inGrid = (ix, ly, iz) => ix >= 0 && iz >= 0 && ly >= 0 && ix < size && iz < size && ly < height;

  /** The world y of the block sitting in layer `ly` of the grid. */
  const layerY = (ly) => ABOVE - 1 - ly;

  /** A cell by layer, empty wherever the grid ends. */
  function cellAt(ix, ly, iz) {
    return inGrid(ix, ly, iz) ? cells[index(ix, ly, iz)] : AIR;
  }

  /** Grow the island: a ragged disc on top, narrowing with depth, moss over peat over stone. */
  function generate() {
    cells.fill(AIR);
    // One noise value per column, reused by every layer, keeps the rim's bays and headlands coherent.
    const rim = new Float32Array(size * size);
    for (let i = 0; i < rim.length; i += 1) rim[i] = (random() - 0.5) * 0.2;
    const reach = (ix, iz) => Math.hypot((ix + 0.5 - half) / half, (iz + 0.5 - half) / half) + rim[iz * size + ix];

    for (let iz = 0; iz < size; iz += 1) {
      for (let ix = 0; ix < size; ix += 1) {
        const radius = reach(ix, iz);
        for (let depth = 0; depth < thickness; depth += 1) {
          if (radius > 1 - depth * taper) continue;
          let id = depth === 0 ? MOSS : depth < 3 ? PEAT : SLATE;
          if (depth >= 2 && random() < 0.04) id = CRYSTAL;
          cells[index(ix, ABOVE + depth, iz)] = id;
        }
      }
    }

    // Low mounds: one or two blocks of moss standing above the surface, well inside the rim.
    for (let mound = 0; mound < 12; mound += 1) {
      const ix = 2 + Math.floor(random() * (size - 4));
      const iz = 2 + Math.floor(random() * (size - 4));
      if (reach(ix, iz) > 0.72) continue;
      if (cellAt(ix, ABOVE, iz) !== MOSS) continue;
      const tall = random() < 0.4 ? 2 : 1;
      for (let step = 1; step <= tall; step += 1) {
        cells[index(ix, ABOVE - step, iz)] = step === tall ? MOSS : PEAT;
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
    size,
    thickness,
    height,
    /** The layer the grass surface sits in. */
    surfaceLayer: ABOVE,
    /** Feet-on-the-ground start: the middle of the top layer, a little back from the centre. */
    spawn: { x: 0.5, y: 0.01, z: 5.5 },
    generate,
    layerY,
    cellAt,
    blockAt,
    solidAt,
  };
}
