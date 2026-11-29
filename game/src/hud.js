// The HUD, a placeholder for now: the title card, the click-to-play prompt, a crosshair and one hint
// line. It only shows and hides the overlay that index.html already contains; the game state lives
// elsewhere.

export function createHud(doc = document) {
  const title = doc.getElementById('title');
  const prompt = doc.getElementById('prompt');
  const crosshair = doc.getElementById('crosshair');
  const hint = doc.getElementById('hint');

  return {
    /** Not locked in: the title card waits for a click. */
    showTitle(promptText = 'click to step onto the island') {
      title.classList.remove('gone');
      prompt.textContent = promptText;
      crosshair.classList.add('gone');
      hint.classList.add('gone');
    },
    /** Locked in: the title goes, the crosshair and controls line stay out of the way. */
    showPlaying(hintText = 'WASD move · Shift sprint · Space jump · Esc release the mouse') {
      title.classList.add('gone');
      crosshair.classList.remove('gone');
      hint.textContent = hintText;
      hint.classList.remove('gone');
    },
  };
}
