// The run's tally and the hotbar's selected slot: per-kind mined counts, the score crystals earned
// and which of the five kinds the right mouse button places. It is plain state with change
// notifications; the HUD draws it, the interaction writes to it.
import { BLOCKS, HOTBAR } from './blocks.js';

export function createInventory() {
  const counts = Object.create(null);
  for (const kind of HOTBAR) counts[kind] = 0;
  let score = 0;
  let selected = 0;
  const listeners = [];

  const inventory = {
    counts,
    get score() {
      return score;
    },
    get selected() {
      return selected;
    },
    get selectedKind() {
      return HOTBAR[selected];
    },
    onChange(listener) {
      listeners.push(listener);
      return () => {
        const at = listeners.indexOf(listener);
        if (at !== -1) listeners.splice(at, 1);
      };
    },
    select(index) {
      if (!Number.isInteger(index) || index < 0 || index >= HOTBAR.length || index === selected) return;
      selected = index;
      inventory.emit();
    },
    cycle(step) {
      inventory.select((selected + step + HOTBAR.length) % HOTBAR.length);
    },
    /** Count one freshly mined block; crystals also score. */
    mined(kind) {
      if (!(kind in counts)) return;
      counts[kind] += 1;
      score += BLOCKS[kind]?.score ?? 0;
      inventory.emit();
    },
    /** Start the run over: every count and the score back to zero. */
    reset() {
      for (const kind of HOTBAR) counts[kind] = 0;
      score = 0;
      selected = 0;
      inventory.emit();
    },
    /** Set a whole tally at once, for the staged screenshots. */
    stage(next) {
      for (const kind of HOTBAR) {
        if (next.counts && kind in next.counts) counts[kind] = next.counts[kind];
      }
      if (typeof next.score === 'number') score = next.score;
      if (Number.isInteger(next.selected)) selected = Math.max(0, Math.min(HOTBAR.length - 1, next.selected));
      inventory.emit();
    },
    emit() {
      for (const listener of listeners) listener(inventory);
    },
  };

  return inventory;
}
