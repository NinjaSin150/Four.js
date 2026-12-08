// Four.js — pooled GPU-instanced particle system. CPU simulation, one draw call.
// Additive or alpha-blended camera-facing billboards, emit/burst/trail.

export class ParticleSystem {
  constructor(opts = {}) {
    this.max = Math.max(16, Math.min(65536, opts.max ?? 4096));
    this.data = new Float32Array(this.max * 8);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.size0 = new Float32Array(this.max);
    this.size1 = new Float32Array(this.max);
    this.grav = new Float32Array(this.max);
    this.drag = new Float32Array(this.max);
    this.alive = 0;
    this.count = 0;
    this.blend = opts.blend ?? 'additive';
    this._emitAcc = 0;
  }
  emit(p = {}) {
    if (this.alive >= this.max) return -1;
    const i = this.alive++;
    const d = this.data, v = this.vel;
    const pos = p.pos || [0, 0, 0];
    d[i * 8] = n(pos[0]); d[i * 8 + 1] = n(pos[1]); d[i * 8 + 2] = n(pos[2]);
    const c = p.color || [1, 0.6, 0.2, 1];
    d[i * 8 + 3] = n(c[0], 1); d[i * 8 + 4] = n(c[1], 0.6); d[i * 8 + 5] = n(c[2], 0.2); d[i * 8 + 6] = n(c[3], 1);
    d[i * 8 + 7] = n(p.size, 0.2);
    v[i * 3] = n(p.vel?.[0]); v[i * 3 + 1] = n(p.vel?.[1]); v[i * 3 + 2] = n(p.vel?.[2]);
    this.maxLife[i] = this.life[i] = Math.max(0.01, n(p.life, 1));
    this.size0[i] = Math.max(0.001, n(p.size, 0.2));
    this.size1[i] = Math.max(0, n(p.sizeEnd, this.size0[i] * 0.2));
    this.grav[i] = n(p.gravity, 0);
    this.drag[i] = n(p.drag, 0.98);
    return i;
  }
  burst(pos, opts = {}) {
    const count = Math.min(512, opts.count ?? 24);
    const speed = n(opts.speed, 6), spread = n(opts.spread, 1);
    for (let k = 0; k < count; k++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.35 + Math.random() * 0.65);
      this.emit({
        pos: [n(pos?.[0]) + (Math.random() - 0.5) * 0.2, n(pos?.[1]) + (Math.random() - 0.5) * 0.2, n(pos?.[2]) + (Math.random() - 0.5) * 0.2],
        vel: [Math.sin(ph) * Math.cos(th) * s * spread, Math.cos(ph) * s * spread, Math.sin(ph) * Math.sin(th) * s * spread],
        color: opts.color || [1, 0.55, 0.15, 1],
        size: (opts.size ?? 0.22) * (0.6 + Math.random() * 0.8),
        sizeEnd: opts.sizeEnd ?? 0.02,
        life: (opts.life ?? 0.7) * (0.6 + Math.random() * 0.7),
        gravity: opts.gravity ?? -6,
        drag: opts.drag ?? 0.96,
      });
    }
  }
  trail(pos, opts = {}) {
    const rate = Math.max(0, n(opts.rate, 60));
    this._emitAcc += rate * n(opts.dt, 0.016);
    let count = Math.floor(this._emitAcc);
    this._emitAcc -= count;
    if (count > 40) count = 40;
    for (let k = 0; k < count; k++) {
      const jitter = opts.jitter ?? 0.25;
      this.emit({
        pos: [n(pos?.[0]) + (Math.random() - 0.5) * jitter, n(pos?.[1]) + (Math.random() - 0.5) * jitter, n(pos?.[2]) + (Math.random() - 0.5) * jitter],
        vel: [
          n(opts.vel?.[0]) + (Math.random() - 0.5) * (opts.spread ?? 1.5),
          n(opts.vel?.[1]) + (Math.random() - 0.5) * (opts.spread ?? 1.5),
          n(opts.vel?.[2]) + (Math.random() - 0.5) * (opts.spread ?? 1.5),
        ],
        color: opts.color || [0.2, 0.9, 1, 1],
        size: opts.size ?? 0.18,
        sizeEnd: opts.sizeEnd ?? 0.01,
        life: opts.life ?? 0.55,
        gravity: opts.gravity ?? 0,
        drag: opts.drag ?? 0.94,
      });
    }
  }
  update(dt) {
    dt = Math.min(Math.max(dt, 0.0001), 0.1);
    const d = this.data, v = this.vel;
    let w = 0;
    for (let i = 0; i < this.alive; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const drag = Math.exp(-this.drag[i] * dt * 60);
      v[i * 3] *= drag;
      v[i * 3 + 1] = v[i * 3 + 1] * drag + this.grav[i] * dt;
      v[i * 3 + 2] *= drag;
      d[i * 8] += v[i * 3] * dt;
      d[i * 8 + 1] += v[i * 3 + 1] * dt;
      d[i * 8 + 2] += v[i * 3 + 2] * dt;
      const t = 1 - this.life[i] / this.maxLife[i];
      d[i * 8 + 7] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
      d[i * 8 + 6] = (1 - t) * (1 - t);
      if (w !== i) {
        for (let k = 0; k < 8; k++) d[w * 8 + k] = d[i * 8 + k];
        v[w * 3] = v[i * 3]; v[w * 3 + 1] = v[i * 3 + 1]; v[w * 3 + 2] = v[i * 3 + 2];
        this.life[w] = this.life[i]; this.maxLife[w] = this.maxLife[i];
        this.size0[w] = this.size0[i]; this.size1[w] = this.size1[i];
        this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
      }
      w++;
    }
    this.alive = w;
    this.count = w;
  }
  clear() { this.alive = 0; this.count = 0; this._emitAcc = 0; }
  dispose() { this.clear(); }
}

function n(v, d = 0) { const x = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(x) ? x : d; }
