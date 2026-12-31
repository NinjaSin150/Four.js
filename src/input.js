// Four.js — input layer. Keyboard + gamepad + touch joystick, unified into one
// axis/button state with per-frame edges and a netcode-ready compact snapshot.
// Headless-safe: nothing touches window until enable() is called.

export const BTN = {
  UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, ACTION: 16, BOOST: 32, EXTRA: 64,
};

const DEFAULT_MAP = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  action: ['Space', 'KeyJ', 'Enter'],
  boost: ['ShiftLeft', 'ShiftRight'],
  extra: ['KeyE', 'KeyQ'],
};

const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : Number.isFinite(v) ? v : 0);

export class InputManager {
  constructor(opts = {}) {
    this.map = { ...DEFAULT_MAP, ...(opts.map || {}) };
    this.deadzone = opts.deadzone ?? 0.18;
    this.padIndex = opts.padIndex ?? 0;
    this.enabled = false;
    this.keys = new Set();        // currently held KeyboardEvent.code
    this._pressed = new Set();    // edge: went down this frame
    this._released = new Set();
    this.pad = { present: false, id: '', axes: [0, 0], buttons: new Set(), pressed: new Set() };
    this.touch = { active: false, x: 0, y: 0, id: null };
    this.preventDefault = opts.preventDefault !== false;
    this._touchRadius = opts.touchRadius ?? 64;
    this._onKey = null;
    this._getGamepads = typeof opts.getGamepads === 'function' ? opts.getGamepads : null;
  }

  /** Attach DOM listeners (browser only). Safe to call twice. */
  enable() {
    if (this.enabled || typeof window === 'undefined') return this;
    this.enabled = true;
    const down = (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this._pressed.add(e.code);
      if (this.preventDefault && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    };
    const up = (e) => { this.keys.delete(e.code); this._released.add(e.code); };
    const blur = () => { this.keys.clear(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    this._onKey = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
    // touch joystick: first pointer down in the left half of the canvas parent
    const host = (typeof document !== 'undefined' && document.body) || null;
    if (host && typeof PointerEvent !== 'undefined') {
      const pdown = (e) => {
        if (this.touch.active || e.pointerType === 'mouse') return;
        this.touch = { active: true, id: e.pointerId, x: 0, y: 0, ox: e.clientX, oy: e.clientY };
      };
      const pmove = (e) => {
        if (!this.touch.active || e.pointerId !== this.touch.id) return;
        const dx = e.clientX - this.touch.ox, dy = e.clientY - this.touch.oy;
        const l = Math.hypot(dx, dy) || 1;
        const s = Math.min(1, l / this._touchRadius);
        this.touch.x = (dx / l) * s;
        this.touch.y = (dy / l) * s;
      };
      const pup = (e) => {
        if (this.touch.active && e.pointerId === this.touch.id) this.touch = { active: false, x: 0, y: 0, id: null };
      };
      window.addEventListener('pointerdown', pdown);
      window.addEventListener('pointermove', pmove);
      window.addEventListener('pointerup', pup);
      window.addEventListener('pointercancel', pup);
      const prev = this._onKey;
      this._onKey = () => {
        prev();
        window.removeEventListener('pointerdown', pdown);
        window.removeEventListener('pointermove', pmove);
        window.removeEventListener('pointerup', pup);
        window.removeEventListener('pointercancel', pup);
      };
    }
    return this;
  }

  disable() {
    this.enabled = false;
    if (this._onKey) this._onKey();
    this._onKey = null;
    this.keys.clear();
    this._pressed.clear();
    this._released.clear();
    this.pad.present = false;
    this.pad.id = '';
    this.pad.axes = [0, 0];
    this.pad.buttons.clear();
    this.pad.pressed.clear();
    this.touch = { active: false, x: 0, y: 0, id: null };
    return this;
  }

  /** Poll gamepads. Call once per frame before reading axis/buttons. */
  pollPads() {
    const getGamepads = this._getGamepads
      || (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
        ? navigator.getGamepads.bind(navigator) : null);
    if (!getGamepads) {
      this.pad.present = false;
      this.pad.id = '';
      this.pad.axes = [0, 0];
      this.pad.buttons.clear();
      this.pad.pressed.clear();
      return this.pad;
    }
    const pads = getGamepads();
    const gp = pads && pads[this.padIndex];
    if (!gp) {
      this.pad.present = false;
      this.pad.id = '';
      this.pad.axes = [0, 0];
      this.pad.buttons.clear();
      this.pad.pressed.clear();
      return this.pad;
    }
    this.pad.present = true;
    this.pad.id = gp.id || 'gamepad';
    const ax = clamp1(gp.axes?.[0] || 0), ay = clamp1(gp.axes?.[1] || 0);
    this.pad.axes = [Math.abs(ax) < this.deadzone ? 0 : ax, Math.abs(ay) < this.deadzone ? 0 : ay];
    const b = gp.buttons || [];
    const bit = (i, name) => {
      const v = b[i]?.pressed || b[i]?.value > 0.5;
      if (v && !this.pad.buttons.has(name)) this.pad.pressed.add(name);
      if (v) this.pad.buttons.add(name); else this.pad.buttons.delete(name);
    };
    bit(12, 'up'); bit(13, 'down'); bit(14, 'left'); bit(15, 'right');
    bit(0, 'action'); bit(1, 'boost'); bit(2, 'extra');
    return this.pad;
  }

  /** Clear per-frame edges. Call at the END of every frame. */
  endFrame() { this._pressed.clear(); this._released.clear(); this.pad.pressed.clear(); }

  // ---------- test hooks ----------
  press(code) { this.keys.add(code); this._pressed.add(code); }
  release(code) { this.keys.delete(code); this._released.add(code); }

  _actionDown(action) {
    const codes = this.map[action] || [];
    for (const c of codes) if (this.keys.has(c)) return true;
    if (this.pad.buttons.has(action)) return true;
    return false;
  }
  _actionPressed(action) {
    const codes = this.map[action] || [];
    for (const c of codes) if (this._pressed.has(c)) return true;
    return this.pad.pressed.has(action);
  }

  down(action) {
    if (action === 'up' && this.touch.y < -this.deadzone) return true;
    if (action === 'down' && this.touch.y > this.deadzone) return true;
    if (action === 'left' && this.touch.x < -this.deadzone) return true;
    if (action === 'right' && this.touch.x > this.deadzone) return true;
    return this._actionDown(action);
  }
  pressed(action) { return this._actionPressed(action); }

  /** Unified analog axis: keys are digital, pad/touch analog. x right+, y down+ (screen space). */
  axis() {
    let x = 0, y = 0;
    if (this._actionDown('left')) x -= 1;
    if (this._actionDown('right')) x += 1;
    if (this._actionDown('up')) y -= 1;
    if (this._actionDown('down')) y += 1;
    const [px, py] = this.pad.axes;
    if (Math.abs(px) > Math.abs(x)) x = px;
    if (Math.abs(py) > Math.abs(y)) y = py;
    if (Math.abs(this.touch.x) > Math.abs(x)) x = this.touch.x;
    if (Math.abs(this.touch.y) > Math.abs(y)) y = this.touch.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return [x, y];
  }

  /** Compact serializable state for netcode. Quantized: axes *127, buttons bitmask. */
  snapshot(seq = 0) {
    const [ax, ay] = this.axis();
    let b = 0;
    for (const name of ['up', 'down', 'left', 'right', 'action', 'boost', 'extra']) {
      if (this._actionDown(name)) b |= BTN[name.toUpperCase()];
    }
    if (this.touch.x > this.deadzone) b |= BTN.RIGHT;
    if (this.touch.x < -this.deadzone) b |= BTN.LEFT;
    if (this.touch.y > this.deadzone) b |= BTN.DOWN;
    if (this.touch.y < -this.deadzone) b |= BTN.UP;
    const q = (v) => Math.round(clamp1(v) * 127);
    return { s: seq, x: q(ax), y: q(ay), b };
  }

  /** Decode a snapshot back to a float axis (client-prediction friendly). */
  static decode(snap) {
    return {
      seq: snap.s | 0,
      axis: [(snap.x | 0) / 127, (snap.y | 0) / 127],
      buttons: snap.b | 0,
      down(name) { return (this.buttons & BTN[name.toUpperCase()]) !== 0; },
    };
  }

  dispose() { this.disable(); }
}
