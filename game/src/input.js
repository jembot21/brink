// Keyboard and mouse as the game wants them: held keys read as a walk direction, mouse motion
// collected as a look delta, Space as a single jump, mouse buttons as mine/place, digits and the
// wheel as hotbar selection, and pointer lock as the mode switch. Raw events live here so nothing
// else listens to the page.
const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const SPRINT = ['ShiftLeft', 'ShiftRight'];
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
const MUTE = 'KeyM';

export function createInput(canvas, doc = document) {
  const keys = new Set();
  const lockListeners = [];
  const selectListeners = [];
  const cycleListeners = [];
  const muteListeners = [];
  let lookX = 0;
  let lookY = 0;
  let jumpQueued = false;
  let mineHeld = false;
  let placeHeld = false;
  let placeQueued = false;
  let locked = false;

  function onKeyDown(event) {
    if (event.code === 'Space') {
      // Space would otherwise scroll the page and press a focused button.
      event.preventDefault();
      jumpQueued = true;
    }
    const digit = DIGITS.indexOf(event.code);
    if (digit !== -1) {
      for (const listener of selectListeners) listener(digit);
    }
    if (event.code === MUTE) {
      for (const listener of muteListeners) listener();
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

  function onMouseDown(event) {
    if (!locked) return;
    if (event.button === 0) mineHeld = true;
    if (event.button === 2) {
      event.preventDefault();
      placeHeld = true;
      placeQueued = true;
    }
  }

  function onMouseUp(event) {
    if (event.button === 0) mineHeld = false;
    if (event.button === 2) placeHeld = false;
  }

  function onWheel(event) {
    event.preventDefault();
    const step = event.deltaY > 0 ? 1 : -1;
    for (const listener of cycleListeners) listener(step);
  }

  function onLockChange() {
    locked = doc.pointerLockElement === canvas;
    // A released mouse must not leave keys or buttons stuck down.
    if (!locked) {
      keys.clear();
      mineHeld = false;
      placeHeld = false;
      placeQueued = false;
    }
    for (const listener of lockListeners) listener(locked);
  }

  function onCanvasClick() {
    if (!locked) canvas.requestPointerLock();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());
  doc.addEventListener('mousemove', onMouseMove);
  doc.addEventListener('mousedown', onMouseDown);
  doc.addEventListener('mouseup', onMouseUp);
  doc.addEventListener('wheel', onWheel, { passive: false });
  doc.addEventListener('contextmenu', (event) => event.preventDefault());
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
    onSelect(listener) {
      selectListeners.push(listener);
    },
    onCycle(listener) {
      cycleListeners.push(listener);
    },
    onMute(listener) {
      muteListeners.push(listener);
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
    /** Is the left button held down while the mouse is captured? */
    mining() {
      return locked && mineHeld;
    },
    /** Has the right button been pressed, or is it held, since the last call? */
    takePlace() {
      const place = locked && (placeHeld || placeQueued);
      placeQueued = false;
      return place;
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
