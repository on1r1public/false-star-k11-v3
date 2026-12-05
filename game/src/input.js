// input.js — keyboard and mouse state for the bridge of the 候鸟号.
//
// The game polls one Input object per frame instead of reacting to raw
// events: held keys live in `keys`, one-shot presses are queued in
// `pressed` and drained by the main loop, and mouse clicks land in
// `clicks` with canvas coordinates.  Nothing here knows the game rules.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.mouse = { x: 0, y: 0, down: false };

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (!this.keys.has(code)) this.pressed.add(code);
      this.keys.add(code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    canvas.addEventListener('mousemove', (event) => {
      const pos = this.toCanvas(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });
    canvas.addEventListener('mousedown', (event) => {
      this.mouse.down = true;
      const pos = this.toCanvas(event);
      this.clicks.push({ x: pos.x, y: pos.y, button: event.button });
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  /** Held-key view shaped for world.tickFlight. */
  flightKeys() {
    return {
      up: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      down: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
    };
  }

  /** True once per physical press of the given code. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Drain the one-shot press queue; call at the end of each frame. */
  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
  }
}
