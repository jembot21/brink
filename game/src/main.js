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
import { stageShot } from './shots.js';
import { BLOCKS, HOTBAR } from './blocks.js';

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

const islandMesh = createIslandMesh(island, art, 'island');
const isletMesh = createIslandMesh(islet, art, 'islet');
scene.add(islandMesh, isletMesh);
const beacon = createBeaconVisual(islet);
scene.add(beacon.group);

const player = createPlayer(world);
const inventory = createInventory();
const hud = createHud(document, art);
hud.bind(inventory);

function remesh() {
  updateIslandMesh(islandMesh, island, art);
  updateIslandMesh(isletMesh, islet, art);
}

// A short, decaying camera shake when a block lets go near the player.
const shake = { amount: 0 };
// The simulation only runs while the player is actually in the run: the title card and the end
// screens hold the world still, so the clock and the crumbling edge wait for the player.
let active = false;

const crumble = createCrumble({
  world,
  scene,
  art,
  seed,
  onFall(x, y, z) {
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
  onPlace: () => run.notePlaced(),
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
    if (kind === 'win') beacon.setLit(true);
    if (document.pointerLockElement) document.exitPointerLock();
  },
  onRestart() {
    beacon.setLit(false);
    shake.amount = 0;
    active = false;
  },
});

hud.onRestart(() => run.restart());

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
    if (run.state !== 'running') {
      active = false;
      return;
    }
    active = locked;
    if (locked) hud.showPlaying();
    else hud.showTitle('click to return to the island');
  });
  input.onSelect((index) => inventory.select(index));
  input.onCycle((step) => inventory.cycle(step));
  hud.showTitle();

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameTime = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // A fall, a win or a released mouse freezes the run: the clock and the crumble wait.
    if (run.state !== 'running' || !active) {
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
  };
}

if (shot) runShot(shot);
else runGame();
