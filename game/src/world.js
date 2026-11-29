// The world is the set of block pockets the player can touch: the main island and the Beacon Islet.
// Coordinates are always world block coordinates; each pocket knows its own origin. Queries take the
// first pocket that owns the cell, so the raycast, the player's body and the crumble rule all see one
// continuous world, while the two screens can still be meshed separately.
import { AIR, isSolid } from './blocks.js';
import { ISLAND } from './config.js';

const half = ISLAND.size / 2;

export function createWorld(island, islet) {
  const pockets = [island, islet];

  /** The pocket whose grid contains a cell, or null over the void. */
  function pocketAt(x, y, z) {
    for (const pocket of pockets) if (pocket.inBounds(x, y, z)) return pocket;
    return null;
  }

  function blockAt(x, y, z) {
    for (const pocket of pockets) {
      if (!pocket.inBounds(x, y, z)) continue;
      const id = pocket.blockAt(x, y, z);
      if (id !== AIR) return id;
    }
    return AIR;
  }

  function solidAt(x, y, z) {
    return isSolid(blockAt(x, y, z));
  }

  function inBounds(x, y, z) {
    return pocketAt(x, y, z) !== null;
  }

  /** Write into the first pocket that owns the cell; placed blocks are always loose. */
  function setBlock(x, y, z, id, canCrumble = false) {
    const pocket = pocketAt(x, y, z);
    if (!pocket) return false;
    return pocket.setBlock(x, y, z, id, canCrumble);
  }

  /** Whether a cell may crumble: only the island's surface/build layer, or player-placed blocks. */
  function isLoose(x, y, z) {
    const pocket = pocketAt(x, y, z);
    return pocket ? pocket.isLoose(x, y, z) : false;
  }

  /** Where the player starts: the island's spawn, with the world's own solid test. */
  const spawn = { ...island.spawn };

  return {
    pockets,
    island,
    islet,
    spawn,
    half,
    pocketAt,
    blockAt,
    solidAt,
    inBounds,
    setBlock,
    isLoose,
  };
}
