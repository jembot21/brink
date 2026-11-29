// The HUD: the title card, the crosshair, the running score and the hotbar. It builds the five slots
// from the block palette and the generated icons, and only reads the inventory; the game state lives
// elsewhere.
import { BLOCKS, HOTBAR } from './blocks.js';

export function createHud(doc = document, art) {
  const title = doc.getElementById('title');
  const prompt = doc.getElementById('prompt');
  const crosshair = doc.getElementById('crosshair');
  const hint = doc.getElementById('hint');
  const status = doc.getElementById('status');
  const scoreEl = doc.getElementById('score');
  const hotbar = doc.getElementById('hotbar');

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

  function refresh() {
    if (!inventory) return;
    scoreEl.textContent = String(inventory.score);
    for (let index = 0; index < slots.length; index += 1) {
      const entry = slots[index];
      entry.count.textContent = String(inventory.counts[entry.kind]);
      entry.slot.classList.toggle('selected', index === inventory.selected);
    }
  }

  return {
    /** Watch one inventory: every change repaints the score, counts and selected slot. */
    bind(next) {
      inventory = next;
      next.onChange(refresh);
      refresh();
    },
    /** Not locked in: the title card waits for a click. The score and hotbar stay visible. */
    showTitle(promptText = 'click to step onto the island') {
      title.classList.remove('gone');
      prompt.textContent = promptText;
      crosshair.classList.add('gone');
      hint.classList.add('gone');
      status.classList.remove('gone');
      hotbar.classList.remove('gone');
      refresh();
    },
    /** Locked in: the title goes, the crosshair and controls line come up. */
    showPlaying(hintText = 'WASD move · Space jump · hold LMB mine · RMB place · 1-5 / wheel choose · Esc release the mouse') {
      title.classList.add('gone');
      crosshair.classList.remove('gone');
      hint.textContent = hintText;
      hint.classList.remove('gone');
      status.classList.remove('gone');
      hotbar.classList.remove('gone');
      refresh();
    },
    refresh,
  };
}
