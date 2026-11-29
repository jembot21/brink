// Boot and the one loop: build the island from the seed, paint its textures, put the camera in the
// player's head, and advance the player in fixed 1/120 s steps while painting each frame. Mining and
// placing run once per frame from the camera centre.
//
// ?seed=N fixes the island. ?shot=start|play|end (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady (and window._shotReady) for a screenshot.
// ?debug=1 exposes window.__brink, the handles the headless verification script drives.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createIsland } from './island.js';
import { createIslandMesh, updateIslandMesh } from './islandMesh.js';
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
const island = createIsland(createRandom(seed));
const { scene, camera, renderer } = createScene(document.getElementById('scene'));
let islandMesh = createIslandMesh(island, art);
scene.add(islandMesh);
const player = createPlayer(island);
const inventory = createInventory();
const hud = createHud(document, art);
hud.bind(inventory);

function remesh() {
  updateIslandMesh(islandMesh, island, art);
}

const interaction = createInteraction({ island, camera, scene, art, inventory, player, remesh });

function markShotReady() {
  window.__shotReady = true;
  window._shotReady = true;
}

function runShot(name) {
  stageShot(name, { camera, player, hud, island, interaction, inventory });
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
    interaction.update(Math.min(frameTime, 0.05), {
      mine: input.mining(),
      place: input.takePlace(),
    });
    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

if (params.get('debug')) {
  window.__brink = {
    island,
    player,
    camera,
    scene,
    renderer,
    inventory,
    interaction,
    hud,
    art,
    BLOCKS,
    HOTBAR,
    raycastBlocks,
    remesh,
  };
}

if (shot) runShot(shot);
else runGame();
