// Boot and the one loop: build the island from the seed, put the camera in the player's head, and
// advance the player in fixed 1/120 s steps while painting each frame.
//
// ?seed=N fixes the island. ?shot=start|play|end (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createIsland } from './island.js';
import { createIslandMesh } from './islandMesh.js';
import { createScene } from './scene.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const MAX_STEPS = 8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296);

const island = createIsland(createRandom(seed));
const { scene, camera, renderer } = createScene(document.getElementById('scene'));
scene.add(createIslandMesh(island));
const player = createPlayer(island);
const hud = createHud(document);

function runShot(name) {
  stageShot(name, { camera, player, hud, island });
  let painted = 0;
  function paint() {
    renderer.render(scene, camera);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(renderer.domElement);
  input.onLockChange((locked) => {
    if (locked) hud.showPlaying();
    else hud.showTitle('click to return to the island');
  });
  hud.showTitle();

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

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
    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
