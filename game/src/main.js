// Boot and the one loop: build the island and the Beacon Islet from the seed, paint their textures,
// put the camera in the player's head, and advance the player in fixed 1/120 s steps while painting
// each frame. Each frame also lets the crumble rule eat at exposed edges and the run watch for the
// void or the beacon.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady (and window._shotReady) for a screenshot.
// ?debug=1 exposes window.__brink, the handles the headless verification script drives.
import { CRUMBLE, STEP } from './config.js';
import { createIsland } from './island.js';
import { createIslet, createBeaconVisual } from './islet.js';
import { createWorld } from './world.js';
import { createIslandMesh, updateIslandMesh } from './islandMesh.js';
import { createCrumble } from './crumble.js';
import { createRun } from './run.js';
import { createScene } from './scene.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createHud } from './hud.js';
import { createBlockArt } from './textures.js';
import { createInventory } from './inventory.js';
import { createInteraction, raycastBlocks } from './interaction.js';
import { createSound } from './sound.js';
import { createSkyDressing } from './skyDressing.js';
import { stageShot } from './shots.js';
import { BLOCKS, CRYSTAL, HOTBAR } from './blocks.js';

const MAX_FRAME = 0.25;
const MAX_STEPS = 8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296);

const art = createBlockArt();
const island = createIsland(seed);
const islet = createIslet();
const world = createWorld(island, islet);
const { scene, camera, renderer } = createScene(document.getElementById('scene'));
const dressing = createSkyDressing();
scene.add(dressing.group);
const sound = createSound();

const islandMesh = createIslandMesh(island, art, 'island');
const isletMesh = createIslandMesh(islet, art, 'islet');
scene.add(islandMesh, isletMesh);
const beacon = createBeaconVisual(islet);
scene.add(beacon.group);

const player = createPlayer(world);
const inventory = createInventory();
const hud = createHud(document, art);
hud.bind(inventory);

/** How many crystal shards stand on the island's turf: the count the title screen states. */
function countCrystalShards() {
  let shards = 0;
  for (let iz = 0; iz < island.sizeZ; iz += 1) {
    for (let ix = 0; ix < island.sizeX; ix += 1) {
      if (island.cellAt(ix, island.surfaceLayer - 1, iz) === CRYSTAL) shards += 1;
    }
  }
  return shards;
}

hud.setContent(
  `${HOTBAR.length} BLOCK KINDS · ${countCrystalShards()} CRYSTAL SHARDS ON THE ISLAND · TWO ISLANDS · ONE BEACON`,
);
hud.setIntegrity(100);

function remesh() {
  updateIslandMesh(islandMesh, island, art);
  updateIslandMesh(isletMesh, islet, art);
}

// A short, decaying camera shake when a block lets go near the player.
const shake = { amount: 0 };
// The simulation only runs while the player is actually in the run: the title card, the pause card
// and the end screens hold the world still, so the clock and the crumbling edge wait for the player.
let active = false;
let paused = false;
// Has the player ever been locked in? Losing the mouse only means "paused" after a run has started.
let hasPlayed = false;

const crumble = createCrumble({
  world,
  scene,
  art,
  seed,
  onCrack: (x, y, z, stage) => sound.crack(stage),
  onFall(x, y, z) {
    sound.fall();
    const dx = x + 0.5 - player.position.x;
    const dy = y + 0.5 - player.position.y;
    const dz = z + 0.5 - player.position.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance >= CRUMBLE.shakeRange) return;
    const strength = CRUMBLE.shakeStrength * (1 - distance / CRUMBLE.shakeRange);
    shake.amount = Math.min(CRUMBLE.shakeStrength, shake.amount + strength);
  },
  onRemesh: remesh,
});

const interaction = createInteraction({
  world,
  camera,
  scene,
  art,
  inventory,
  player,
  remesh,
  onPlace: () => {
    run.notePlaced();
    sound.place();
  },
  onMine: () => sound.mine(),
  onBreak(kind) {
    if (kind !== CRYSTAL) {
      sound.break();
      return;
    }
    // Banking a crystal buys time: the crack countdowns around the player start over.
    sound.chime();
    crumble.shoreUp(player.position);
    hud.flash('RIM SHORED UP');
    hud.setIntegrity(crumble.integrity);
  },
});

let run = createRun({
  world,
  player,
  inventory,
  hud,
  crumble,
  interaction,
  remesh,
  onEnd(kind) {
    if (kind === 'win') {
      // The beacon catches: the flare fires once here, on the real WIN path.
      beacon.setLit(true);
      beacon.ignite();
      sound.win();
    } else {
      sound.lose();
    }
    if (document.pointerLockElement) document.exitPointerLock();
  },
  onRestart() {
    beacon.reset();
    shake.amount = 0;
    paused = false;
    active = false;
    hasPlayed = false;
  },
});

hud.onRestart(() => run.restart());

/** Hold the run still: the overlay, and the clock and crumble stop with it. */
function enterPause() {
  if (paused || run.state !== 'running') return;
  paused = true;
  hud.showPause();
}

/** Back into the run; the pointer lock does the real resuming. */
function resumeFromPause() {
  paused = false;
  hud.hidePause();
  if (run.state === 'running') hud.showPlaying();
}

hud.onPauseResume(() => {
  sound.unlock();
  const request = renderer.domElement.requestPointerLock();
  // A refused lock leaves the pause card up; the click can simply be repeated.
  if (request && typeof request.catch === 'function') request.catch(() => {});
});

hud.onPauseRestart(() => {
  hasPlayed = false;
  paused = false;
  hud.hidePause();
  run.restart();
});

function applyShake(dt) {
  if (shake.amount <= 0) return;
  const t = performance.now() * 0.001;
  camera.position.x += Math.sin(t * 57.3) * shake.amount;
  camera.position.y += Math.sin(t * 71.7 + 1.7) * shake.amount * 0.7;
  camera.rotation.z += Math.sin(t * 43.1) * shake.amount * 0.06;
  shake.amount = Math.max(0, shake.amount - dt * 0.7);
}

function markShotReady() {
  window.__shotReady = true;
  window._shotReady = true;
}

function runShot(name) {
  stageShot(name, { camera, player, hud, world, island, interaction, inventory, crumble, run, beacon, remesh });
  hud.setIntegrity(crumble.integrity);
  let painted = 0;
  function paint() {
    renderer.render(scene, camera);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else markShotReady();
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(renderer.domElement);
  input.onLockChange((locked) => {
    if (locked) {
      hasPlayed = true;
      active = run.state === 'running';
      if (active) resumeFromPause();
      return;
    }
    active = false;
    // Esc, or any lost pointer lock, mid-run is a pause, not a fall back to the title.
    if (hasPlayed && run.state === 'running') enterPause();
  });
  input.onSelect((index) => inventory.select(index));
  input.onCycle((step) => inventory.cycle(step));
  input.onMute(() => sound.toggleMute());
  hud.showTitle();

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameTime = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // The sky keeps breathing while the run is held, but the clock and the crumble do not.
    dressing.update(frameTime);
    // The beacon's ignition flare plays out over the end screen, so it keeps its own clock.
    beacon.update(frameTime);

    // A fall, a win, a pause or a released mouse freezes the run: the clock and the crumble wait.
    if (run.state !== 'running' || paused || !active) {
      player.applyCamera(camera);
      renderer.render(scene, camera);
      return;
    }

    accumulator += frameTime;
    const look = input.takeLook();
    player.look(look.x, look.y);
    const move = input.move();
    let jump = input.takeJump();

    let steps = 0;
    while (accumulator >= STEP && steps < MAX_STEPS) {
      player.step(STEP, move, jump);
      jump = false;
      accumulator -= STEP;
      steps += 1;
    }
    // Long stall: drop the backlog instead of fast-forwarding the player.
    if (steps === MAX_STEPS) accumulator = 0;

    player.applyCamera(camera);
    applyShake(frameTime);
    const dt = Math.min(frameTime, 0.05);
    interaction.update(dt, {
      mine: input.mining(),
      place: input.takePlace(),
    });
    crumble.update(dt);
    hud.setIntegrity(crumble.integrity);
    run.update(dt);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

if (params.get('debug')) {
  window.__brink = {
    island,
    islet,
    world,
    player,
    camera,
    scene,
    renderer,
    inventory,
    interaction,
    crumble,
    run,
    beacon,
    hud,
    art,
    seed,
    BLOCKS,
    HOTBAR,
    raycastBlocks,
    remesh,
    sound,
    dressing,
    pause: {
      enter: enterPause,
      resume: resumeFromPause,
      get active() {
        return paused;
      },
    },
    // A headless hook: advance the simulation without pointer lock, unless the run is paused.
    advance(seconds) {
      let left = Math.max(0, seconds);
      while (left > 0 && run.state === 'running' && !paused) {
        const dt = Math.min(left, 1 / 60);
        interaction.update(dt, { mine: false, place: false });
        crumble.update(dt);
        run.update(dt);
        left -= dt;
      }
      return run.elapsed;
    },
  };
}

if (shot) runShot(shot);
else runGame();
