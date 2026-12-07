// Keyboard and mouse input: movement keys, pass/shoot/sprint/switch, menu clicks.
// One job: turn raw events into one clean input state the match reads each frame.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.passPressed = false;   // edge: consumed by the match each frame
    this.shootPressed = false;  // edge: release fires the charged shot
    this.shootHeld = false;
    this.switchPressed = false; // edge
    this.pausePressed = false;  // edge
    this.click = null;          // {x, y} in canvas pixels, consumed by the match
    this.hover = { x: 0, y: 0 };
    this._shootStart = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      const k = e.key.toLowerCase();
      if (k === 'x') this.passPressed = true;
      if (k === 'c' || k === ' ') { this.shootHeld = true; this._shootStart = performance.now(); }
      if (k === 'q' || k === 'tab') { this.switchPressed = true; e.preventDefault(); }
      if (k === 'p' || k === 'escape') this.pausePressed = true;
      this._recompute();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      const k = e.key.toLowerCase();
      if (k === 'c' || k === ' ') {
        this.shootHeld = false;
        this.shootPressed = true;
        this.shootCharge = Math.min(1, (performance.now() - this._shootStart) / 700);
      }
      this._recompute();
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.hover.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.hover.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.shootHeld = false;
      this._recompute();
    });
  }

  _recompute() {
    const k = this.keys;
    this.moveX = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    this.moveY = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
    this.sprint = k.has('shift');
    if (this.shootHeld) {
      this.shootCharge = Math.min(1, (performance.now() - this._shootStart) / 700);
    }
  }

  aimDirection(fallbackAngle) {
    if (this.moveX !== 0 || this.moveY !== 0) return Math.atan2(this.moveY, this.moveX);
    return fallbackAngle;
  }

  consumeEdges() {
    const edges = {
      pass: this.passPressed,
      shoot: this.shootPressed,
      shootCharge: this.shootCharge || 0,
      switch: this.switchPressed,
      pause: this.pausePressed,
      click: this.click,
    };
    this.passPressed = false;
    this.shootPressed = false;
    this.switchPressed = false;
    this.pausePressed = false;
    this.click = null;
    this.shootCharge = 0;
    return edges;
  }
}
