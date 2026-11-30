// The HUD: the title card and its briefing, the crosshair, the run tally, the island's integrity
// meter, the goal line, the hotbar and the two end screens. It builds the five slots from the block
// palette and the generated icons, formats the clock and the Fall/Win tally, remembers the player's
// best run in localStorage, and only reads the run state; the game state lives elsewhere.
import { BLOCKS, HOTBAR } from './blocks.js';

const BEST_KEY = 'brink.best.v1';

/** The stored best run, or null when nothing has finished yet. */
function loadBest() {
  try {
    const stored = JSON.parse(localStorage.getItem(BEST_KEY) ?? 'null');
    return stored && typeof stored === 'object' ? stored : null;
  } catch {
    return null;
  }
}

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
  const integrity = doc.getElementById('integrity');
  const integrityValue = doc.getElementById('integrity-value');
  const integrityFill = doc.getElementById('integrity-fill');
  const flashEl = doc.getElementById('flash');
  const contentLine = doc.getElementById('content-line');
  const bestLine = doc.getElementById('best-line');

  let best = loadBest();
  let flashTimer = 0;
  let shownIntegrity = -1;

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

  /** The BEST line: the fastest WIN time, else the best score, else a dash. */
  function renderBest() {
    if (!bestLine) return;
    if (best && typeof best.winTime === 'number') {
      bestLine.textContent = `BEST ${formatTime(best.winTime)} WIN`;
    } else if (best && typeof best.score === 'number' && best.score > 0) {
      bestLine.textContent = `BEST ${best.score} PTS`;
    } else {
      bestLine.textContent = 'BEST —';
    }
  }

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
    /** The island's integrity as a percentage: the label, the bar's fill and its warming colour. */
    setIntegrity(percent) {
      const value = Math.max(0, Math.min(100, Math.round(percent)));
      if (value === shownIntegrity) return;
      shownIntegrity = value;
      integrityValue.textContent = `${value}%`;
      integrityFill.style.width = `${value}%`;
      integrity.classList.toggle('critical', value < 30);
      integrity.classList.toggle('warn', value >= 30 && value < 60);
    },
    /** The real counts of the game, stated on the title screen. */
    setContent(text) {
      if (contentLine) contentLine.textContent = text;
    },
    /** A brief centre flash, e.g. when a crystal shores the rim up. */
    flash(text, ms = 1700) {
      if (!flashEl) return;
      flashEl.textContent = text;
      flashEl.classList.remove('gone');
      flashEl.classList.remove('show');
      // Restart the animation even when a second crystal lands mid-flash.
      void flashEl.offsetWidth;
      flashEl.classList.add('show');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        flashEl.classList.remove('show');
        flashEl.classList.add('gone');
      }, ms);
    },
    /**
     * Remember a finished run: the fastest WIN and the best score are kept in localStorage, so the
     * title screen can show the player's best. A FALL that beats no record changes nothing.
     */
    recordBest(kind, stats = {}) {
      const next = { ...(best ?? {}) };
      let changed = false;
      if (typeof stats.score === 'number' && stats.score > (next.score ?? 0)) {
        next.score = stats.score;
        changed = true;
      }
      if (kind === 'win' && typeof stats.time === 'number' && (typeof next.winTime !== 'number' || stats.time < next.winTime)) {
        next.winTime = stats.time;
        changed = true;
      }
      if (!changed) {
        renderBest();
        return;
      }
      best = next;
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(best));
      } catch {
        // A browser that refuses storage still gets the line for this session.
      }
      renderBest();
    },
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
      integrity.classList.remove('gone');
      hotbar.classList.remove('gone');
      endscreen.classList.add('gone');
      pause.classList.add('gone');
      flashEl.classList.add('gone');
      renderBest();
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
      integrity.classList.remove('gone');
      hotbar.classList.remove('gone');
      endscreen.classList.add('gone');
      pause.classList.add('gone');
      flashEl.classList.add('gone');
      refresh();
    },
    /** Paused mid-run: the world holds still behind a card with Resume and Restart. */
    showPause() {
      title.classList.add('gone');
      crosshair.classList.add('gone');
      hint.classList.add('gone');
      goal.classList.add('gone');
      status.classList.add('gone');
      integrity.classList.add('gone');
      hotbar.classList.add('gone');
      endscreen.classList.add('gone');
      flashEl.classList.add('gone');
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
      integrity.classList.add('gone');
      hotbar.classList.add('gone');
      pause.classList.add('gone');
      flashEl.classList.add('gone');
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
