// Keyboard and mouse as the game wants them: held keys read as a walk direction, mouse motion
// collected as a look delta, Space as a single jump, and pointer lock as the mode switch. Raw events
// live here so nothing else listens to the page.
const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const SPRINT = ['ShiftLeft', 'ShiftRight'];

export function createInput(canvas, doc = document) {
  const keys = new Set();
  const lockListeners = [];
  let lookX = 0;
  let lookY = 0;
  let jumpQueued = false;
  let locked = false;

  function onKeyDown(event) {
    if (event.code === 'Space') {
      // Space would otherwise scroll the page and press a focused button.
      event.preventDefault();
      jumpQueued = true;
    }
    keys.add(event.code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    if (!locked) return;
    lookX += event.movementX;
    lookY += event.movementY;
  }

  function onLockChange() {
    locked = doc.pointerLockElement === canvas;
    // A released mouse must not leave keys stuck down.
    if (!locked) keys.clear();
    for (const listener of lockListeners) listener(locked);
  }

  function onCanvasClick() {
    if (!locked) canvas.requestPointerLock();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());
  doc.addEventListener('mousemove', onMouseMove);
  doc.addEventListener('pointerlockchange', onLockChange);
  canvas.addEventListener('click', onCanvasClick);

  const held = (codes) => codes.some((code) => keys.has(code));

  return {
    get locked() {
      return locked;
    },
    onLockChange(listener) {
      lockListeners.push(listener);
    },
    /** The walk direction this frame, `forward` and `right` in [-1, 1], plus whether sprinting. */
    move() {
      if (!locked) return { forward: 0, right: 0, sprint: false };
      return {
        forward: (held(FORWARD) ? 1 : 0) - (held(BACK) ? 1 : 0),
        right: (held(RIGHT) ? 1 : 0) - (held(LEFT) ? 1 : 0),
        sprint: held(SPRINT),
      };
    },
    /** Mouse pixels since the last call, then forget them. */
    takeLook() {
      const delta = { x: lookX, y: lookY };
      lookX = 0;
      lookY = 0;
      return delta;
    },
    /** Whether Space was pressed since the last call. */
    takeJump() {
      const jump = jumpQueued;
      jumpQueued = false;
      return jump;
    },
  };
}
