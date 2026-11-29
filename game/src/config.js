// Every tuning number of the game in one place: the island's size, the player's body and how it
// moves, the fixed simulation step and the colours of the sky. Lengths are in metres (blocks),
// times in seconds.

/** The fixed physics step. Input is sampled per frame; motion advances in steps this long. */
export const STEP = 1 / 120;

export const ISLAND = {
  /** Blocks along each horizontal edge. */
  size: 24,
  /** Blocks from the grass down to the last stone layer. */
  thickness: 5,
  /** Empty block layers kept above the surface, for mounds, features and anything the player builds. */
  headroom: 8,
  /** How much each deeper layer is pulled in from the rim, so the underside tapers to a point. */
  taper: 0.105,
};

export const BUILD = {
  /** How far the mining and placing ray reaches, in blocks. */
  reach: 6,
  /** Seconds between two blocks placed while the right button stays down. */
  placeCooldown: 0.2,
  /** Crack overlays the targeted face steps through before the block breaks. */
  crackStages: 5,
};

export const PLAYER = {
  /** Half the width and depth of the standing box, and its height. */
  halfWidth: 0.3,
  height: 1.75,
  /** Eye height above the feet. */
  eye: 1.62,
  speed: 5.4,
  sprintSpeed: 8.6,
  jump: 8.2,
  gravity: 24,
  /** Terminal downward speed, so a long fall stays sane. */
  maxFall: 42,
  /** Radians of view per pixel of mouse movement. */
  sensitivity: 0.0024,
  /** Distance below the island at which the player is put back on it. */
  voidY: -32,
};

export const SKY = {
  zenith: 0x2a4a7d,
  horizon: 0xf6c79b,
  /** What the sky falls to below the horizon: the void under the island. */
  abyss: 0x0d1220,
  fog: 0xcbb3a8,
  fogNear: 80,
  fogFar: 300,
};
