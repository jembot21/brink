// The HUD: the title card, the crosshair, the run tally, the goal line, the hotbar and the two end
// screens. It builds the five slots from the block palette and the generated icons, formats the
// clock and the Fall/Win tally, and only reads the run state; the game state lives elsewhere.
import { BLOCKS, HOTBAR } from './blocks.js';

/** `m:ss`, or `m:ss.d` when a tenth is wanted. */
export function formatTime(seconds) {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const rest = Math.floor(whole % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

const END_COPY = {
  fall: {
    kicker: 'FALL',
    title: 'the void takes you',
    sub: 'the island gave way beneath your feet',
  },
  win: {
    kicker: 'WIN',
    title: 'the beacon burns',
    sub: 'you crossed the gap and lit the beacon',
  },
};

export function createHud(doc = document, art) {
  const hudEl = doc.getElementById('hud');
  const title = doc.getElementById('title');
  const prompt = doc.getElementById('prompt');
  const crosshair = doc.getElementById('crosshair');
  const hint = doc.getElementById('hint');
  const goal = doc.getElementById('goal');
  const status = doc.getElementById('status');
  const scoreEl = doc.getElementById('score');
  const timeEl = doc.getElementById('run-time');
  const placedEl = doc.getElementById('run-placed');
  const hotbar = doc.getElementById('hotbar');
  const endscreen = doc.getElementById('endscreen');
  const endKicker = doc.getElementById('end-kicker');
  const endTitle = doc.getElementById('end-title');
  const endSub = doc.getElementById('end-sub');
  const endStats = doc.getElementById('end-stats');
  const endRestart = doc.getElementById('end-restart');
  const pause = doc.getElementById('pause');
  const pauseResume = doc.getElementById('pause-resume');
  const pauseRestart = doc.getElementById('pause-restart');

  const slots = HOTBAR.map((kind, index) => {
    const slot = doc.createElement('div');
    slot.className = 'slot';
    slot.dataset.kind = String(kind);

    const key = doc.createElement('span');
    key.className = 'slot-key';
    key.textContent = String(index + 1);

    const img = doc.createElement('img');
    img.className = 'slot-icon';
    img.src = art.icon(kind);
    img.alt = BLOCKS[kind].name;

    const count = doc.createElement('span');
    count.className = 'slot-count';
    count.textContent = '0';

    const name = doc.createElement('span');
    name.className = 'slot-name';
    name.textContent = BLOCKS[kind].label;

    slot.append(key, img, count, name);
    hotbar.append(slot);
    return { kind, slot, count };
  });

  let inventory = null;
  let restartHandler = null;
  let resumeHandler = null;
  let pauseRestartHandler = null;

  function refresh() {
    if (!inventory) return;
    scoreEl.textContent = String(inventory.score);
    for (let index = 0; index < slots.length; index += 1) {
      const entry = slots[index];
      entry.count.textContent = String(inventory.counts[entry.kind]);
      entry.slot.classList.toggle('selected', index === inventory.selected);
    }
  }

  endRestart.addEventListener('click', () => {
    if (restartHandler) restartHandler();
  });
  pauseResume.addEventListener('click', () => {
    if (resumeHandler) resumeHandler();
  });
  pauseRestart.addEventListener('click', () => {
    if (pauseRestartHandler) pauseRestartHandler();
  });

  return {
    /** Watch one inventory: every change repaints the score, counts and selected slot. */
    bind(next) {
      inventory = next;
      next.onChange(refresh);
      refresh();
    },
    /** The clock and blocks-placed tally, updated every frame of a run. */
    setRun({ time = 0, placed = 0 } = {}) {
      timeEl.textContent = formatTime(time);
      placedEl.textContent = String(placed);
    },
    /** Not locked in: the title card waits for a click. The tally stays visible. */
    showTitle(promptText = 'click to step onto the island') {
      hudEl.classList.remove('cover');
      title.classList.remove('gone');
      prompt.textContent = promptText;
      crosshair.classList.add('gone');
      hint.classList.add('gone');
      goal.classList.remove('gone');
      status.classList.remove('gone');
      hotbar.classList.remove('gone');
      pause.classList.add('gone');
      refresh();
    },
    /** The start screenshot's layout: the title and the goal line, without the empty run tally. */
    showCover(promptText = 'click to step onto the island') {
      this.showTitle(promptText);
      hudEl.classList.add('cover');
    },
    /** Locked in: the title goes, the crosshair, controls line and goal come up. */
    showPlaying(hintText = 'WASD move · Space jump · hold LMB mine · RMB place · 1-5 / wheel choose · Esc pause · M mute') {
      hudEl.classList.remove('cover');
      title.classList.add('gone');
      crosshair.classList.remove('gone');
      hint.textContent = hintText;
      hint.classList.remove('gone');
      goal.classList.remove('gone');
      status.classList.remove('gone');
      hotbar.classList.remove('gone');
      endscreen.classList.add('gone');
      pause.classList.add('gone');
      refresh();
    },
    /** Paused mid-run: the world holds still behind a card with Resume and Restart. */
    showPause() {
      title.classList.add('gone');
      crosshair.classList.add('gone');
      hint.classList.add('gone');
      goal.classList.add('gone');
      status.classList.add('gone');
      hotbar.classList.add('gone');
      endscreen.classList.add('gone');
      pause.classList.remove('gone');
    },
    hidePause() {
      pause.classList.add('gone');
    },
    onPauseResume(handler) {
      resumeHandler = handler;
    },
    onPauseRestart(handler) {
      pauseRestartHandler = handler;
    },
    /** The Fall or Win screen: the run's tally and the way back in. */
    showEnd(kind, stats) {
      const copy = END_COPY[kind] ?? END_COPY.fall;
      endscreen.classList.toggle('win', kind === 'win');
      endKicker.textContent = copy.kicker;
      endTitle.textContent = copy.title;
      endSub.textContent = copy.sub;
      const rows = [
        ['TIME', formatTime(stats.time ?? 0)],
        ['SCORE', String(stats.score ?? 0)],
        ['BLOCKS PLACED', String(stats.placed ?? 0)],
        ['CRYSTALS', String(stats.crystals ?? 0)],
      ];
      endStats.replaceChildren(
        ...rows.map(([label, value]) => {
          const group = doc.createElement('div');
          group.className = 'end-stat';
          const term = doc.createElement('dt');
          term.textContent = label;
          const detail = doc.createElement('dd');
          detail.textContent = value;
          group.append(term, detail);
          return group;
        }),
      );
      hudEl.classList.remove('cover');
      title.classList.add('gone');
      crosshair.classList.add('gone');
      hint.classList.add('gone');
      goal.classList.add('gone');
      status.classList.add('gone');
      hotbar.classList.add('gone');
      pause.classList.add('gone');
      endscreen.classList.remove('gone');
      refresh();
    },
    hideEnd() {
      endscreen.classList.add('gone');
    },
    onRestart(handler) {
      restartHandler = handler;
    },
    refresh,
  };
}
