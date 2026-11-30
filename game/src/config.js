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

export const CRUMBLE = {
  /** Seconds a newly exposed block waits before the first crack shows. */
  waitMin: 2.4,
  waitMax: 7.2,
  /** Seconds from the first crack to the block letting go. */
  crackTime: 1.7,
  /** Simultaneous crack overlays; one per block that is currently giving way. */
  crackPool: 64,
  /** How far a falling block drifts down per second before it is cleaned up, and its spin. */
  fallSpeed: 6,
  fallSpin: 1.6,
  /** Distance from the player within which a falling block shakes the view. */
  shakeRange: 11,
  shakeStrength: 0.16,
  /** How close to the player a banked crystal shores the rim: every waiting crack inside is reset. */
  shoreRadius: 8,
};

/** The Beacon Islet: a small floating shelf east of the island, its pile, and the light above it. */
export const ISLET = {
  /** World x of the islet's bounding-grid near corner (its air border abuts the island). */
  originX: 11,
  /** World z of the islet's bounding-grid near corner. */
  originZ: -8,
  sizeX: 16,
  sizeZ: 17,
  /** World x/z of the rock's centre and its radius. */
  centerX: 19.5,
  centerZ: 0.5,
  radius: 3.6,
  /** How much each deeper layer is pulled in. */
  taper: 0.62,
  layers: 5,
  /** The beacon pillar: crystal blocks standing on the islet's surface at its centre. */
  pillar: 4,
  /** Distance at which touching the pillar counts as lighting the beacon. */
  reach: 2.1,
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
  zenith: 0x243f6e,
  horizon: 0xffb173,
  /** What the sky falls to below the horizon: the void under the island. */
  abyss: 0x090c16,
  fog: 0xd8ae92,
  fogNear: 62,
  fogFar: 250,
  /** Where the low sun sits, as a direction from the camera: low, ahead and to the left. */
  sunDir: { x: -0.82, y: 0.12, z: -0.56 },
  /** How strongly the sky glows around the sun. */
  sunGlow: 0.8,
};

/** The synth's master volume and the length of the noise buffer it draws from. */
export const SOUND = {
  master: 0.1,
  noiseSeconds: 1,
};
