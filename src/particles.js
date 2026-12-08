// Four.js — pooled GPU-instanced particle system. CPU simulation, one draw call.
// Additive or alpha-blended camera-facing billboards, emit/burst/trail.
// Instance layout is fixed by the renderer: data = [x,y,z, r,g,b,a, size] * max.
// Shapes, color/size/alpha curves, swirl, turbulence and ghost trails are all
// simulated CPU-side into that layout, so no shader change is needed.

const CURVES = { linear: 0, easeOut: 1, easeIn: 2, pulse: 3, growShrink: 4 };
function curve(code, t) {
  switch (code) {
    case 1: return 1 - (1 - t) * (1 - t);
    case 2: return t * t;
    case 3: return Math.sin(t * Math.PI);
    case 4: return Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (1 - t * t * 0.35);
    default: return t;
  }
}
const vec = (p, d = 0) => Array.isArray(p)
  ? [n(p[0], d), n(p[1], d), n(p[2], d)]
  : [n(p?.x, d), n(p?.y, d), n(p?.z, d)];

export class ParticleSystem {
  constructor(opts = {}) {
    opts = opts && typeof opts === 'object' ? opts : {};
    const rawMax = typeof opts.max === 'number' && Number.isFinite(opts.max) ? opts.max : 4096;
    this.max = Math.max(16, Math.min(65536, Math.floor(rawMax)));
    this.data = new Float32Array(this.max * 8);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.size0 = new Float32Array(this.max);
    this.size1 = new Float32Array(this.max);
    this.grav = new Float32Array(this.max);
    this.drag = new Float32Array(this.max);
    // Curve / force state (not uploaded; baked into data each update).
    this._colA = new Float32Array(this.max * 3);
    this._colB = new Float32Array(this.max * 3);
    this._alpha = new Float32Array(this.max);
    this._fadeIn = new Float32Array(this.max);
    this._curve = new Uint8Array(this.max);
    this._swirl = new Float32Array(this.max);
    this._turb = new Float32Array(this.max);
    this._seed = new Float32Array(this.max);
    this._center = new Float32Array(this.max * 3);
    this._trailAcc = new Float32Array(this.max);
    this._trailLife = new Float32Array(this.max);
    this._trailSize = new Float32Array(this.max);
    this.alive = 0;
    this.count = 0;
    this.blend = opts.blend === 'alpha' || opts.blend === 'normal' ? opts.blend : 'additive';
    this.wind = vec(opts.wind); // global acceleration added to every particle
    this._emitAcc = 0;
    this._time = 0;
    this._ghosts = []; // pending trail ghosts, spawned after compaction
  }
  /**
   * Emit one particle. Beyond pos/vel/color/size/sizeEnd/life/gravity/drag:
   * colorEnd [r,g,b] gradient, fadeIn (0..1 of life), sizeCurve
   * ('linear'|'easeOut'|'easeIn'|'pulse'|'growShrink'), swirl (rad/s around
   * the Y axis through `center`, default emit pos), turbulence (strength),
   * trail: true | { life, size } to shed fading ghost copies while alive.
   * drag < 1 is velocity retention per 60fps frame (0.98 = gentle);
   * drag >= 1 is an exponential damping coefficient.
   */
  emit(p = {}) {
    if (!p || typeof p !== 'object') p = {};
    if (this.alive >= this.max) return -1;
    const i = this.alive++;
    this.count = this.alive;
    const d = this.data, v = this.vel;
    const pos = vec(p.pos);
    d[i * 8] = clampMag(pos[0], 1e7); d[i * 8 + 1] = clampMag(pos[1], 1e7); d[i * 8 + 2] = clampMag(pos[2], 1e7);
    const c = (Array.isArray(p.color) || ArrayBuffer.isView(p.color)) ? p.color : [1, 0.6, 0.2, 1];
    const cEnd = (Array.isArray(p.colorEnd) || ArrayBuffer.isView(p.colorEnd)) ? p.colorEnd : c;
    this._colA[i * 3] = clampMag(n(c[0], 1), 1e4); this._colA[i * 3 + 1] = clampMag(n(c[1], 0.6), 1e4); this._colA[i * 3 + 2] = clampMag(n(c[2], 0.2), 1e4);
    this._colB[i * 3] = clampMag(n(cEnd[0], this._colA[i * 3]), 1e4);
    this._colB[i * 3 + 1] = clampMag(n(cEnd[1], this._colA[i * 3 + 1]), 1e4);
    this._colB[i * 3 + 2] = clampMag(n(cEnd[2], this._colA[i * 3 + 2]), 1e4);
    this._alpha[i] = Math.min(1e4, Math.max(0, n(c[3], 1)));
    d[i * 8 + 3] = this._colA[i * 3]; d[i * 8 + 4] = this._colA[i * 3 + 1]; d[i * 8 + 5] = this._colA[i * 3 + 2];
    d[i * 8 + 6] = this._alpha[i];
    d[i * 8 + 7] = Math.min(1e4, Math.max(0.001, n(p.size, 0.2)));
    const vel = vec(p.vel);
    v[i * 3] = clampMag(vel[0], 1e6); v[i * 3 + 1] = clampMag(vel[1], 1e6); v[i * 3 + 2] = clampMag(vel[2], 1e6);
    this.maxLife[i] = this.life[i] = Math.min(3600, Math.max(0.01, n(p.life, 1)));
    this.size0[i] = Math.min(1e4, Math.max(0.001, n(p.size, 0.2)));
    this.size1[i] = Math.min(1e4, Math.max(0, n(p.sizeEnd, this.size0[i] * 0.2)));
    this.grav[i] = clampMag(n(p.gravity, 0), 1e6);
    this.drag[i] = clampMag(n(p.drag, 0.98), 1e4);
    this._fadeIn[i] = Math.min(0.9, Math.max(0, n(p.fadeIn, 0)));
    this._curve[i] = CURVES[p.sizeCurve] ?? 0;
    this._swirl[i] = clampMag(n(p.swirl, 0), 1e4);
    this._turb[i] = Math.min(1e4, Math.max(0, n(p.turbulence, 0)));
    this._seed[i] = Math.random() * 100;
    const center = p.center ? vec(p.center) : pos;
    this._center[i * 3] = clampMag(center[0], 1e7); this._center[i * 3 + 1] = clampMag(center[1], 1e7); this._center[i * 3 + 2] = clampMag(center[2], 1e7);
    const trail = p.trail === true ? {} : (p.trail || null);
    this._trailLife[i] = trail ? Math.max(0.02, n(trail.life, 0.3)) : 0;
    this._trailSize[i] = trail ? Math.max(0.05, n(trail.size, 0.75)) : 0;
    this._trailAcc[i] = 0;
    return i;
  }
  /**
   * Burst of particles. opts.shape: 'sphere' (default) | 'shell' | 'ring' |
   * 'disc' | 'cone' | 'line'. cone/line use opts.dir; ring/disc lie in the
   * XZ plane (opts.axis 'y' default, or 'x'/'z') with opts.radius.
   * All emit() curve/force options pass through.
   */
  burst(pos, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    const count = Math.max(0, Math.min(512, Math.floor(n(opts.count, 24))));
    const speed = n(opts.speed, 6), spread = n(opts.spread, 1);
    const origin = vec(pos);
    const dir = norm(vec(opts.dir, 0), [0, 1, 0]);
    const shape = opts.shape || 'sphere';
    const radius = Math.max(0, n(opts.radius, 1));
    for (let k = 0; k < count; k++) {
      let p = [...origin];
      let vel;
      const s = speed * (0.35 + Math.random() * 0.65) * spread;
      if (shape === 'ring' || shape === 'disc') {
        const th = (k / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.15;
        const r = shape === 'ring' ? radius : radius * Math.sqrt(Math.random());
        const [u, w] = planeAxes(opts.axis);
        p = [origin[0] + (u[0] * Math.cos(th) + w[0] * Math.sin(th)) * r,
             origin[1] + (u[1] * Math.cos(th) + w[1] * Math.sin(th)) * r,
             origin[2] + (u[2] * Math.cos(th) + w[2] * Math.sin(th)) * r];
        const out = shape === 'ring' ? 1 : 0.35;
        vel = [(p[0] - origin[0]) / (r || 1) * s * out, n(opts.rise, 0), (p[2] - origin[2]) / (r || 1) * s * out];
        if (opts.axis === 'x' || opts.axis === 'z') vel[1] = (p[1] - origin[1]) / (r || 1) * s * out;
      } else if (shape === 'cone') {
        const half = Math.min(1.5, Math.max(0.01, n(opts.angle, 0.45)));
        const d = jitterDir(dir, half);
        vel = [d[0] * s, d[1] * s, d[2] * s];
      } else if (shape === 'line') {
        const t = count > 1 ? k / (count - 1) - 0.5 : 0;
        const len = Math.max(0, n(opts.length, 2));
        p = [origin[0] + dir[0] * t * len, origin[1] + dir[1] * t * len, origin[2] + dir[2] * t * len];
        vel = [dir[0] * s * 0.3, dir[1] * s * 0.3 + n(opts.rise, 0), dir[2] * s * 0.3];
      } else { // sphere / shell
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const sp = shape === 'shell' ? speed * spread : s;
        vel = [Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp];
        p = [origin[0] + (Math.random() - 0.5) * 0.2, origin[1] + (Math.random() - 0.5) * 0.2, origin[2] + (Math.random() - 0.5) * 0.2];
      }
      this.emit({
        pos: p, vel,
        color: opts.color || [1, 0.55, 0.15, 1],
        colorEnd: opts.colorEnd,
        size: n(opts.size, 0.22) * (0.6 + Math.random() * 0.8),
        sizeEnd: opts.sizeEnd ?? 0.02,
        sizeCurve: opts.sizeCurve,
        fadeIn: opts.fadeIn,
        life: n(opts.life, 0.7) * (0.6 + Math.random() * 0.7),
        gravity: opts.gravity ?? -6,
        drag: opts.drag ?? 0.96,
        swirl: opts.swirl, turbulence: opts.turbulence,
        center: opts.center || origin, trail: opts.trail,
      });
    }
  }
  /** Expanding ring shockwave preset. */
  ring(pos, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    this.burst(pos, { count: 48, speed: 7, life: 0.55, size: 0.26, gravity: 0, drag: 0.92, ...opts, shape: 'ring' });
  }
  /** Upward fountain preset (sparks, water, magic). */
  fountain(pos, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    this.burst(pos, { count: 40, speed: 7, angle: 0.28, life: 1.1, gravity: -9, ...opts, shape: 'cone', dir: opts.dir || [0, 1, 0] });
  }
  /**
   * Continuous emitter at pos. opts.from interpolates spawn points along
   * from->pos so fast movers leave a streak instead of dotted puffs.
   */
  trail(pos, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    const rate = Math.min(1e6, Math.max(0, n(opts.rate, 60)));
    this._emitAcc = Math.min(1000, this._emitAcc + rate * Math.min(1, Math.max(0, n(opts.dt, 0.016))));
    let count = Math.floor(this._emitAcc);
    this._emitAcc -= count;
    if (count > 40) count = 40;
    const to = vec(pos);
    const from = opts.from ? vec(opts.from) : to;
    for (let k = 0; k < count; k++) {
      const t = count > 1 ? k / (count - 1) : 1;
      const jitter = clampMag(n(opts.jitter, 0.25), 1e4);
      const spread = clampMag(n(opts.spread, 1.5), 1e6);
      this.emit({
        pos: [
          from[0] + (to[0] - from[0]) * t + (Math.random() - 0.5) * jitter,
          from[1] + (to[1] - from[1]) * t + (Math.random() - 0.5) * jitter,
          from[2] + (to[2] - from[2]) * t + (Math.random() - 0.5) * jitter,
        ],
        vel: [
          n(opts.vel?.[0] ?? opts.vel?.x) + (Math.random() - 0.5) * spread,
          n(opts.vel?.[1] ?? opts.vel?.y) + (Math.random() - 0.5) * spread,
          n(opts.vel?.[2] ?? opts.vel?.z) + (Math.random() - 0.5) * spread,
        ],
        color: opts.color || [0.2, 0.9, 1, 1],
        colorEnd: opts.colorEnd,
        size: opts.size ?? 0.18,
        sizeEnd: opts.sizeEnd ?? 0.01,
        sizeCurve: opts.sizeCurve,
        fadeIn: opts.fadeIn,
        life: opts.life ?? 0.55,
        gravity: opts.gravity ?? 0,
        drag: opts.drag ?? 0.94,
        swirl: opts.swirl, turbulence: opts.turbulence, center: opts.center,
      });
    }
  }
  update(dt) {
    dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0.0001), 0.1) : 0.016;
    this._time += dt;
    const d = this.data, v = this.vel;
    if (!Array.isArray(this.wind)) this.wind = [0, 0, 0];
    const wx = clampMag(n(this.wind[0]), 1e6), wy = clampMag(n(this.wind[1]), 1e6), wz = clampMag(n(this.wind[2]), 1e6);
    let w = 0;
    for (let i = 0; i < this.alive; i++) {
      this.life[i] -= dt;
      if (!(this.life[i] > 0)) continue; // also drops NaN life
      if (!Number.isFinite(d[i * 8]) || !Number.isFinite(d[i * 8 + 1]) || !Number.isFinite(d[i * 8 + 2])
        || !Number.isFinite(v[i * 3]) || !Number.isFinite(v[i * 3 + 1]) || !Number.isFinite(v[i * 3 + 2])) continue;
      const drag = this.drag[i] < 1
        ? Math.pow(Math.max(0, this.drag[i]), dt * 60)
        : Math.exp(-this.drag[i] * dt);
      let vx = v[i * 3] * drag + wx * dt;
      let vy = v[i * 3 + 1] * drag + (this.grav[i] + wy) * dt;
      let vz = v[i * 3 + 2] * drag + wz * dt;
      // Swirl: tangential acceleration around the Y axis through center.
      if (this._swirl[i]) {
        const dx = d[i * 8] - this._center[i * 3];
        const dz = d[i * 8 + 2] - this._center[i * 3 + 2];
        vx += -dz * this._swirl[i] * dt;
        vz += dx * this._swirl[i] * dt;
      }
      // Turbulence: cheap curl-ish sine field, seeded per particle.
      if (this._turb[i]) {
        const s = this._seed[i], t = this._time * 2.1, a = this._turb[i] * dt;
        vx += Math.sin(d[i * 8 + 1] * 1.7 + t + s) * a;
        vy += Math.sin(d[i * 8 + 2] * 1.9 + t * 1.3 + s * 1.7) * a * 0.6;
        vz += Math.cos(d[i * 8] * 1.5 + t * 0.8 + s * 2.3) * a;
      }
      vx = clampMag(vx, 1e6); vy = clampMag(vy, 1e6); vz = clampMag(vz, 1e6);
      v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
      d[i * 8] = clampMag(d[i * 8] + vx * dt, 1e7);
      d[i * 8 + 1] = clampMag(d[i * 8 + 1] + vy * dt, 1e7);
      d[i * 8 + 2] = clampMag(d[i * 8 + 2] + vz * dt, 1e7);
      const t = 1 - this.life[i] / this.maxLife[i];
      const ct = curve(this._curve[i], t);
      d[i * 8 + 7] = Math.max(0, this.size0[i] + (this.size1[i] - this.size0[i]) * ct);
      const fadeIn = this._fadeIn[i] > 0 ? Math.min(1, t / this._fadeIn[i]) : 1;
      d[i * 8 + 6] = this._alpha[i] * fadeIn * (1 - t) * (1 - t);
      d[i * 8 + 3] = this._colA[i * 3] + (this._colB[i * 3] - this._colA[i * 3]) * t;
      d[i * 8 + 4] = this._colA[i * 3 + 1] + (this._colB[i * 3 + 1] - this._colA[i * 3 + 1]) * t;
      d[i * 8 + 5] = this._colA[i * 3 + 2] + (this._colB[i * 3 + 2] - this._colA[i * 3 + 2]) * t;
      // Ghost trail: queue a fading copy; spawned after compaction so
      // indices stay valid. Capped to avoid pool exhaustion cascades.
      if (this._trailLife[i] > 0 && this._ghosts.length < 256) {
        this._trailAcc[i] += dt;
        if (this._trailAcc[i] >= 0.03) {
          this._trailAcc[i] = 0;
          // Pooled ghost records: no per-frame object/array allocation.
          const pool = this._ghostPool || (this._ghostPool = []);
          const g = pool.pop() || { pos: [0, 0, 0], color: [0, 0, 0, 0], size: 0, life: 0 };
          g.pos[0] = d[i * 8]; g.pos[1] = d[i * 8 + 1]; g.pos[2] = d[i * 8 + 2];
          g.color[0] = d[i * 8 + 3]; g.color[1] = d[i * 8 + 4]; g.color[2] = d[i * 8 + 5];
          g.color[3] = d[i * 8 + 6] * 0.55;
          g.size = d[i * 8 + 7] * this._trailSize[i];
          g.life = this._trailLife[i];
          this._ghosts.push(g);
        }
      }
      if (w !== i) this._copy(w, i);
      w++;
    }
    this.alive = w;
    this.count = w;
    if (this._ghosts.length) {
      for (const g of this._ghosts) {
        this.emit({ pos: g.pos, color: g.color, size: g.size, sizeEnd: g.size * 0.25, life: g.life, gravity: 0, drag: 0.9 });
        if (this._ghostPool.length < 256) this._ghostPool.push(g);
      }
      this._ghosts.length = 0;
    }
  }
  _copy(w, i) {
    const d = this.data, v = this.vel;
    for (let k = 0; k < 8; k++) d[w * 8 + k] = d[i * 8 + k];
    for (let k = 0; k < 3; k++) {
      v[w * 3 + k] = v[i * 3 + k];
      this._colA[w * 3 + k] = this._colA[i * 3 + k];
      this._colB[w * 3 + k] = this._colB[i * 3 + k];
      this._center[w * 3 + k] = this._center[i * 3 + k];
    }
    this.life[w] = this.life[i]; this.maxLife[w] = this.maxLife[i];
    this.size0[w] = this.size0[i]; this.size1[w] = this.size1[i];
    this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
    this._alpha[w] = this._alpha[i]; this._fadeIn[w] = this._fadeIn[i];
    this._curve[w] = this._curve[i]; this._swirl[w] = this._swirl[i];
    this._turb[w] = this._turb[i]; this._seed[w] = this._seed[i];
    this._trailAcc[w] = this._trailAcc[i];
    this._trailLife[w] = this._trailLife[i]; this._trailSize[w] = this._trailSize[i];
  }
  clear() { this.alive = 0; this.count = 0; this._emitAcc = 0; this._ghosts.length = 0; }
  dispose() { this.clear(); }
}

function n(v, d = 0) { const x = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(x) ? x : d; }
function clampMag(x, m) { return x < -m ? -m : x > m ? m : x; }
function norm(v, fallback) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : fallback;
}
function planeAxes(axis) {
  if (axis === 'x') return [[0, 1, 0], [0, 0, 1]];
  if (axis === 'z') return [[1, 0, 0], [0, 1, 0]];
  return [[1, 0, 0], [0, 0, 1]];
}
function jitterDir(dir, halfAngle) {
  // Random direction within halfAngle radians of dir.
  const a = Math.random() * Math.PI * 2;
  const r = Math.tan(halfAngle) * Math.sqrt(Math.random());
  const up = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]], [1, 0, 0]);
  const w = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
  return norm([
    dir[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * r,
    dir[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * r,
    dir[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * r,
  ], dir);
}
