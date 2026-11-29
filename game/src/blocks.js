// The block palette of the island: what each cell can hold, how long it takes to mine and what it
// scores. Nothing here knows about geometry, the player or the renderer.
//
// GRASS is the combined grass/dirt kind: its top carries the turf, its sides show turf over soil and
// its underside is plain soil, so digging down keeps yielding the same kind.

export const AIR = 0;
export const GRASS = 1;
export const WOOD = 2;
export const STONE = 3;
export const PLANK = 4;
export const CRYSTAL = 5;

/** The five hotbar kinds, in slot order. Keys 1-5 and the mouse wheel index into this list. */
export const HOTBAR = [GRASS, WOOD, STONE, PLANK, CRYSTAL];

/**
 * Block kinds by id: `name` for the HUD, `hardness` in seconds of holding the mouse button with an
 * empty hand, `score` awarded when one is mined, and fallback face colours (`top`, `side`, `bottom`)
 * for anything that needs a plain colour rather than the generated texture.
 */
export const BLOCKS = [
  null,
  { name: 'Grass', label: 'grass/dirt', hardness: 0.32, score: 0, top: 0x74a84a, side: 0x6b4a2f, bottom: 0x5d412b },
  { name: 'Wood', label: 'wood', hardness: 0.7, score: 0, top: 0xa9804e, side: 0x6b4a2d, bottom: 0x8a6238 },
  { name: 'Stone', label: 'stone', hardness: 1.05, score: 0, top: 0x8a909c, side: 0x767d8a, bottom: 0x666c78 },
  { name: 'Plank', label: 'plank', hardness: 0.5, score: 0, top: 0xc09a6b, side: 0xb4885a, bottom: 0x9a7146 },
  { name: 'Crystal', label: 'crystal', hardness: 1.5, score: 50, top: 0x9bf7e0, side: 0x58e0ca, bottom: 0x3fbdad },
];

/** Whether a cell stops the player. Air is the only block that does not. */
export function isSolid(id) {
  return id !== AIR;
}

/** The colour a block shows on a face whose normal points straight up, straight down or sideways. */
export function faceColor(id, axis) {
  const block = BLOCKS[id];
  if (!block) return 0xffffff;
  if (axis === 1) return block.top;
  if (axis === -1) return block.bottom;
  return block.side;
}
