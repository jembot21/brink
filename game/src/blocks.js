// The block palette of the island: what each cell can hold and the flat colours the mesher paints
// its faces with. Nothing here knows about geometry, the player or the renderer.

export const AIR = 0;
export const MOSS = 1;
export const PEAT = 2;
export const SLATE = 3;
export const CRYSTAL = 4;

/**
 * Block kinds by id: a name and the colour of each face direction. `side` is the colour of the four
 * vertical faces, `top` and `bottom` override the flat colour where a block shows a different one
 * (moss grows on the top of peat, not on its sides). Colours are sRGB hex.
 */
export const BLOCKS = [
  null,
  { name: 'Moss', top: 0x9ccb72, side: 0x7d5a3c, bottom: 0x7d5a3c },
  { name: 'Peat', top: 0x7d5a3c, side: 0x7d5a3c, bottom: 0x6a4c33 },
  { name: 'Slate', top: 0x7c8290, side: 0x6d7482, bottom: 0x5d6371 },
  { name: 'Crystal', top: 0x9bf7e0, side: 0x74e6d2, bottom: 0x5fcdbb },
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
