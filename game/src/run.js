// The run: the clock, the blocks-placed tally, and the two ways it ends. It watches the player's
// height for the void and their distance to the beacon for the win, stops the simulation the moment
// either happens, and turns the tally into the Fall or Win screen. Restarting rewinds everything:
// the island and islet regrow from their seed, the crumble schedule clears, and the player is home.
import { CRYSTAL } from './blocks.js';
import { ISLET, PLAYER } from './config.js';

export function createRun({ world, player, inventory, hud, crumble, interaction, remesh, onEnd = () => {}, onRestart = () => {} }) {
  let state = 'running';
  let elapsed = 0;
  let blocksPlaced = 0;

  function tally() {
    return {
      time: elapsed,
      score: inventory.score,
      placed: blocksPlaced,
      crystals: inventory.counts[CRYSTAL] ?? 0,
    };
  }

  function syncHud() {
    hud.setRun({ time: elapsed, placed: blocksPlaced });
  }

  function fall() {
    if (state !== 'running') return;
    state = 'fall';
    const stats = tally();
    hud.recordBest('fall', stats);
    hud.showEnd('fall', stats);
    onEnd('fall');
  }

  function win() {
    if (state !== 'running') return;
    state = 'win';
    const stats = tally();
    hud.recordBest('win', stats);
    hud.showEnd('win', stats);
    onEnd('win');
  }

  function update(dt) {
    if (state !== 'running') return;
    elapsed += dt;
    syncHud();

    // Touching the pillar lights the beacon: close enough in the horizontal plane, at pillar height.
    const beacon = world.islet.beacon;
    const dx = player.position.x - beacon.x;
    const dz = player.position.z - beacon.z;
    const near = Math.hypot(dx, dz) <= ISLET.reach;
    const atHeight = player.position.y > -1.5 && player.position.y <= beacon.top + 1.2;
    if (near && atHeight) {
      win();
      return;
    }

    if (player.position.y < PLAYER.voidY) fall();
  }

  function restart() {
    islandRegrow();
    player.reset();
    inventory.reset();
    crumble.reset();
    interaction.reset();
    remesh();
    elapsed = 0;
    blocksPlaced = 0;
    state = 'running';
    hud.hideEnd();
    hud.setRun({ time: 0, placed: 0 });
    hud.setIntegrity(crumble.integrity);
    hud.showTitle('click to step onto the island');
    onRestart();
  }

  function islandRegrow() {
    world.island.generate();
    world.islet.generate();
  }

  syncHud();

  return {
    update,
    restart,
    fall,
    win,
    /** Count one block the player placed; the HUD reads it. */
    notePlaced() {
      blocksPlaced += 1;
    },
    /** Set the tally by hand, for the staged screenshots. */
    stage(next = {}) {
      if (typeof next.elapsed === 'number') elapsed = next.elapsed;
      if (typeof next.blocksPlaced === 'number') blocksPlaced = next.blocksPlaced;
      syncHud();
    },
    get state() {
      return state;
    },
    get elapsed() {
      return elapsed;
    },
    get blocksPlaced() {
      return blocksPlaced;
    },
    tally,
  };
}
