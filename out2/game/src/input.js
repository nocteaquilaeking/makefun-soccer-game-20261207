// input.js — keyboard + mouse state, edge-triggered action keys.
// Movement keys are held; X / C / V / Space fire once per press.
const HELD = new Set();
const PRESSED = new Set();

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export const input = {
  mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },

  init(canvas) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) PRESSED.add(e.code);
      HELD.add(e.code);
    });
    addEventListener('keyup', (e) => HELD.delete(e.code));
    addEventListener('blur', () => HELD.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
    });
  },

  moveVector() {
    let x = 0;
    let y = 0;
    for (const [code, [dx, dy]] of Object.entries(MOVE_KEYS)) {
      if (HELD.has(code)) { x += dx; y += dy; }
    }
    if (x === 0 && y === 0) return null;
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  },

  sprinting() { return HELD.has('ShiftLeft') || HELD.has('ShiftRight'); },
  charging() { return HELD.has('KeyV'); },

  // Edge-triggered: true once, then consumed by endFrame().
  pressed(code) { return PRESSED.has(code); },
  consume(code) { PRESSED.delete(code); },

  // True when any key was pressed or the mouse clicked this frame.
  anyActivity() { return PRESSED.size > 0 || this.mouse.clicked; },

  clickInside(x, y, w, h) {
    if (!this.mouse.clicked) return false;
    return this.mouse.clickX >= x && this.mouse.clickX <= x + w
      && this.mouse.clickY >= y && this.mouse.clickY <= y + h;
  },

  endFrame() {
    PRESSED.clear();
    this.mouse.clicked = false;
  },
};
