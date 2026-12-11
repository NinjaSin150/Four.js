// Four.js — deterministic rigid-body physics. Spheres, boxes, impulses,
// Coulomb friction, triggers, raycasts, uniform-grid broadphase, sleeping.
// v1.3.0: sphere-box contact normals follow the same a→b convention as
// sphere-sphere (fixes bodies embedding into walls/floors), optional CCD
// sweep for fast bodies (no tunneling through thin geometry), and an
// optional shared-memory Wasm integration path (bit-identical to JS).

const GRAV = -9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const finite = (v, d) => (Number.isFinite(v) ? v : d);

/** Ray vs AABB with entry axis (used by CCD sweeps). Returns { t, axis } or null. */
function rayAABBAxis(o, d, lo, hi) {
  let tmin = -Infinity, tmax = Infinity, axis = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return null;
      continue;
    }
    let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) { tmin = t1; axis = i; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return { t: tmin >= 0 ? tmin : tmax, axis };
}

let NEXT_BODY = 1;

export class Body {
  constructor(opts = {}) {
    this.id = opts.id ?? NEXT_BODY++;
    this.shape = opts.shape === 'box' ? 'box' : 'sphere';
    this.radius = Math.max(0.001, finite(opts.radius, 0.5));
    this.half = (opts.half ? [...opts.half] : [0.5, 0.5, 0.5]).map((v) => Math.max(0.001, finite(v, 0.5)));
    this.pos = [...(opts.pos || [0, 0, 0])].map((v) => finite(v, 0));
    this.vel = [...(opts.vel || [0, 0, 0])].map((v) => finite(v, 0));
    this.angVel = [...(opts.angVel || [0, 0, 0])].map((v) => finite(v, 0));
    this.quat = [...(opts.quat || [0, 0, 0, 1])];
    const ql = Math.hypot(...this.quat) || 1;
    this.quat = this.quat.map((v) => v / ql);
    this.dynamic = opts.dynamic ?? true;
    this.mass = Math.max(0.0001, finite(opts.mass, 1));
    this.invMass = this.dynamic ? 1 / this.mass : 0;
    this.restitution = clamp(finite(opts.restitution, 0.35), 0, 1);
    this.friction = clamp(finite(opts.friction, 0.55), 0, 2);
    this.linearDamping = clamp(finite(opts.linearDamping, 0.02), 0, 1);
    this.angularDamping = clamp(finite(opts.angularDamping, 0.12), 0, 1);
    this.isTrigger = !!opts.isTrigger;
    // Mortar/frozen mode: body starts locked in place (treated as static) and
    // unfreezes when a contact impulse exceeds its mortar strength. Perfect for
    // stacked demolition scenes — stable until genuinely struck.
    this.frozen = !!opts.frozen;
    this.mortar = Math.max(0, finite(opts.mortar, 9));
    // Continuous collision detection: swept along its per-step motion so a fast
    // body can never tunnel through a thin wall in one tick.
    this.ccd = !!opts.ccd;
    this._prev = [...this.pos];
    this.entity = opts.entity ?? null;
    this.onCollide = opts.onCollide || null;
    this.onTriggerEnter = opts.onTriggerEnter || null;
    this.onTriggerExit = opts.onTriggerExit || null;
    this.sleeping = false;
    this.sleepTimer = 0;
    this._touching = new Set();
  }
  get aabb() {
    const r = this.shape === 'sphere' ? [this.radius, this.radius, this.radius] : this.half;
    return [
      [this.pos[0] - r[0], this.pos[1] - r[1], this.pos[2] - r[2]],
      [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]],
    ];
  }
  applyImpulse(imp) {
    if (!this.dynamic || this.frozen || !imp) return;
    this.vel[0] += finite(imp[0], 0) * this.invMass;
    this.vel[1] += finite(imp[1], 0) * this.invMass;
    this.vel[2] += finite(imp[2], 0) * this.invMass;
    this.sleeping = false;
  }
  contains(p) {
    if (!p) return false;
    if (this.shape === 'sphere') {
      const dx = p[0] - this.pos[0], dy = p[1] - this.pos[1], dz = p[2] - this.pos[2];
      return dx * dx + dy * dy + dz * dz <= this.radius * this.radius;
    }
    return Math.abs(p[0] - this.pos[0]) <= this.half[0] && Math.abs(p[1] - this.pos[1]) <= this.half[1] && Math.abs(p[2] - this.pos[2]) <= this.half[2];
  }
}

// Optional shared-memory Wasm speed core (set via setWasmPhysicsCore).
// When present and the body count is worth it, the per-step integration hot
// loop (gravity, damping, translation, angular + quaternion integration)
// runs inside the wasm module on Float64Array views of the SAME memory —
// arithmetic order is identical to the JS path, so results are bit-equal.
let WASM = null;
export function setWasmPhysicsCore(core) { WASM = core && core.available ? core : null; }
export function getWasmPhysicsCore() { return WASM; }

export class PhysicsWorld {
  constructor(opts = {}) {
    this.gravity = opts.gravity ? [...opts.gravity].map((v) => finite(v, 0)) : [0, GRAV, 0];
    this.bodies = [];
    this.events = [];
    this.iterations = clamp(finite(opts.iterations, 4), 1, 12);
    this.cellSize = Math.max(0.5, finite(opts.cellSize, 5));
    this.allowSleep = opts.allowSleep !== false;
    this._grid = new Map();
    this._pairs = new Set();
    this._ccdBodies = 0;
    this.wasmTicks = 0;
  }
  add(opts) {
    const b = opts instanceof Body ? opts : new Body(opts);
    this.bodies.push(b);
    if (b.ccd && b.dynamic) this._ccdBodies++;
    return b;
  }
  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) {
      if (body.ccd && body.dynamic) this._ccdBodies = Math.max(0, this._ccdBodies - 1);
      this.bodies.splice(i, 1);
    }
    for (const o of this.bodies) o._touching.delete(body.id);
  }
  clear() { this.bodies.length = 0; this.events.length = 0; }
  step(dt) {
    dt = clamp(finite(dt, 1 / 60), 0.0001, 1 / 20);
    const g = this.gravity;
    if (this._ccdBodies > 0) {
      for (const b of this.bodies) { if (b.ccd) { b._prev[0] = b.pos[0]; b._prev[1] = b.pos[1]; b._prev[2] = b.pos[2]; } }
    }
    const usedWasm = !!WASM && this.bodies.length >= 8 && this._integrateWasm(dt, g);
    if (usedWasm) this.wasmTicks++;
    else this._integrateJs(dt, g);
    if (this._ccdBodies > 0) this._ccd();
    this._broadphase();
    if (!this._byId) this._byId = new Map();
    this._byId.clear();
    for (const b of this.bodies) this._byId.set(b.id, b);
    for (let it = 0; it < this.iterations; it++) {
      for (const key of this._pairs) {
        const sep = key.indexOf('|');
        const a = this._byId.get(+key.slice(0, sep));
        const b = this._byId.get(+key.slice(sep + 1));
        if (!a || !b) continue;
        // resolve only when at least one body can actually respond
        const aLive = a.dynamic && !a.frozen;
        const bLive = b.dynamic && !b.frozen;
        if (!aLive && !bLive) continue;
        this._narrow(a, b);
      }
    }
    for (const b of this.bodies) {
      if (!b.dynamic || b.frozen) continue;
      const v2 = b.vel[0] ** 2 + b.vel[1] ** 2 + b.vel[2] ** 2;
      if (v2 < 0.0009 && this.allowSleep) {
        b.sleepTimer += dt;
        if (b.sleepTimer > 0.6) b.sleeping = true;
      } else b.sleepTimer = 0;
    }
  }

  /** JS integration path — the reference implementation, always available. */
  _integrateJs(dt, g) {
    for (const b of this.bodies) {
      if (!b.dynamic || b.frozen || b.sleeping) continue;
      b.vel[0] += g[0] * dt; b.vel[1] += g[1] * dt; b.vel[2] += g[2] * dt;
      const ld = Math.exp(-b.linearDamping * dt * 60);
      b.vel[0] *= ld; b.vel[1] *= ld; b.vel[2] *= ld;
      b.pos[0] += b.vel[0] * dt; b.pos[1] += b.vel[1] * dt; b.pos[2] += b.vel[2] * dt;
      const ad = Math.exp(-b.angularDamping * dt * 60);
      b.angVel[0] *= ad; b.angVel[1] *= ad; b.angVel[2] *= ad;
      const w = b.angVel, half = 0.5 * dt;
      const dq = [w[0] * half, w[1] * half, w[2] * half, 0];
      const q = b.quat;
      const nx = q[3] * dq[0] + q[0] * dq[3] + q[1] * dq[2] - q[2] * dq[1];
      const ny = q[3] * dq[1] - q[0] * dq[2] + q[1] * dq[3] + q[2] * dq[0];
      const nz = q[3] * dq[2] + q[0] * dq[1] - q[1] * dq[0] + q[2] * dq[3];
      const nw = q[3] * dq[3] - q[0] * dq[0] - q[1] * dq[1] - q[2] * dq[2];
      q[0] += nx; q[1] += ny; q[2] += nz; q[3] += nw;
      const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
    }
  }

  /**
   * Wasm integration path. Packs body state into Float64Array views of the
   * wasm linear memory (zero-copy: the module operates on the same bytes),
   * runs the batched hot loop, and reads the results back. Returns false to
   * fall back to JS on any problem — identical math, so the swap is silent.
   */
  _integrateWasm(dt, g) {
    try {
      const core = WASM;
      const n = this.bodies.length;
      const buf = core.physicsBuffers(n);
      if (!buf) return false;
      const { pos, vel, damp, quat, angvel, adamp, live, off } = buf;
      for (let i = 0; i < n; i++) {
        const b = this.bodies[i];
        const isLive = b.dynamic && !b.frozen && !b.sleeping;
        live[i] = isLive ? 1 : 0;
        if (!isLive) continue;
        const p3 = i * 3, q4 = i * 4;
        pos[p3] = b.pos[0]; pos[p3 + 1] = b.pos[1]; pos[p3 + 2] = b.pos[2];
        vel[p3] = b.vel[0]; vel[p3 + 1] = b.vel[1]; vel[p3 + 2] = b.vel[2];
        damp[i] = b.linearDamping;
        quat[q4] = b.quat[0]; quat[q4 + 1] = b.quat[1]; quat[q4 + 2] = b.quat[2]; quat[q4 + 3] = b.quat[3];
        angvel[p3] = b.angVel[0]; angvel[p3 + 1] = b.angVel[1]; angvel[p3 + 2] = b.angVel[2];
        adamp[i] = b.angularDamping;
      }
      core.exports.four_physics_integrate(dt, g[0], g[1], g[2], off.pos, off.vel, off.damp, off.quat, off.angvel, off.adamp, off.live, n, core.exact === false ? 0 : 1);
      for (let i = 0; i < n; i++) {
        if (!live[i]) continue;
        const b = this.bodies[i];
        const p3 = i * 3, q4 = i * 4;
        b.pos[0] = pos[p3]; b.pos[1] = pos[p3 + 1]; b.pos[2] = pos[p3 + 2];
        b.vel[0] = vel[p3]; b.vel[1] = vel[p3 + 1]; b.vel[2] = vel[p3 + 2];
        b.quat[0] = quat[q4]; b.quat[1] = quat[q4 + 1]; b.quat[2] = quat[q4 + 2]; b.quat[3] = quat[q4 + 3];
        b.angVel[0] = angvel[p3]; b.angVel[1] = angvel[p3 + 1]; b.angVel[2] = angvel[p3 + 2];
      }
      return true;
    } catch { return false; }
  }

  /**
   * Continuous collision detection: for every ccd body that moved more than
   * 75% of its bounding radius this tick, sweep it along its motion and snap
   * to the first contact instead of teleporting through thin geometry.
   */
  _ccd() {
    for (const b of this.bodies) {
      if (!b.ccd || !b.dynamic || b.frozen || b.sleeping) continue;
      const px = b._prev;
      const dx = b.pos[0] - px[0], dy = b.pos[1] - px[1], dz = b.pos[2] - px[2];
      const dist = Math.hypot(dx, dy, dz);
      const br = b.shape === 'sphere' ? b.radius : Math.max(b.half[0], b.half[1], b.half[2]);
      if (dist <= br * 0.75) continue; // short moves are already overlap-safe
      const dir = [dx / dist, dy / dist, dz / dist];
      const hit = this._sweep(b, px, dir, dist, br);
      if (!hit) continue;
      const back = Math.min(0.008, hit.t * 0.5);
      b.pos[0] = px[0] + dir[0] * (hit.t - back);
      b.pos[1] = px[1] + dir[1] * (hit.t - back);
      b.pos[2] = px[2] + dir[2] * (hit.t - back);
      b._touching.delete(hit.body.id);
      this._contact(b, hit.body, hit.normal, 0.015);
    }
  }

  /** Nearest hit of a body (bounding radius `br`) swept from `from` along `dir`. */
  _sweep(b, from, dir, maxT, br) {
    let best = null;
    for (const o of this.bodies) {
      if (o === b || (!o.dynamic && !b.dynamic)) continue;
      let t = null, normal = null;
      if (o.shape === 'sphere') {
        const r = br + o.radius;
        const oc = [from[0] - o.pos[0], from[1] - o.pos[1], from[2] - o.pos[2]];
        const bq = oc[0] * dir[0] + oc[1] * dir[1] + oc[2] * dir[2];
        const cq = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - r * r;
        const disc = bq * bq - cq;
        if (disc >= 0) { t = -bq - Math.sqrt(disc); if (t < 0) t = -bq + Math.sqrt(disc); }
        if (t !== null && t >= 0 && t <= maxT) {
          const hx = from[0] + dir[0] * t - o.pos[0];
          const hy = from[1] + dir[1] * t - o.pos[1];
          const hz = from[2] + dir[2] * t - o.pos[2];
          const nl = Math.hypot(hx, hy, hz) || 1;
          normal = [hx / nl, hy / nl, hz / nl]; // a → b
        } else t = null;
      } else {
        const [lo, hi] = o.aabb;
        const res = rayAABBAxis(from, dir, [lo[0] - br, lo[1] - br, lo[2] - br], [hi[0] + br, hi[1] + br, hi[2] + br]);
        if (res) {
          t = res.t;
          if (t >= 0 && t <= maxT) {
            normal = [0, 0, 0];
            normal[res.axis] = dir[res.axis] > 0 ? 1 : -1; // a → b
          } else t = null;
        }
      }
      if (t !== null && normal && (!best || t < best.t)) best = { t, body: o, normal };
    }
    return best;
  }
  _broadphase() {
    const cs = this.cellSize;
    this._grid.clear();
    this._pairs.clear();
    for (const b of this.bodies) {
      const [lo, hi] = b.aabb;
      const x0 = Math.floor(lo[0] / cs), x1 = Math.floor(hi[0] / cs);
      const y0 = Math.floor(lo[1] / cs), y1 = Math.floor(hi[1] / cs);
      const z0 = Math.floor(lo[2] / cs), z1 = Math.floor(hi[2] / cs);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = `${x},${y},${z}`;
        let cell = this._grid.get(key);
        if (!cell) { cell = []; this._grid.set(key, cell); }
        for (const other of cell) {
          if (other === b) continue;
          if (!other.dynamic && !b.dynamic) continue;
          // key by body ids so a pair spanning several cells resolves ONCE
          const lo2 = other.id < b.id ? other.id : b.id;
          const hi2 = other.id < b.id ? b.id : other.id;
          this._pairs.add(`${lo2}|${hi2}`);
        }
        cell.push(b);
      }
    }
  }
  _narrow(a, b) {
    if (a.shape === 'sphere' && b.shape === 'sphere') {
      const d = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
      const dist = len3(d), r = a.radius + b.radius;
      if (dist >= r || dist < 1e-6) { this._endTouch(a, b); return; }
      this._contact(a, b, [d[0] / dist, d[1] / dist, d[2] / dist], r - dist);
      return;
    }
    if (a.shape === 'sphere' && b.shape === 'box') return this._sphereBox(a, b);
    if (a.shape === 'box' && b.shape === 'sphere') return this._sphereBox(b, a);
    const [alo, ahi] = a.aabb, [blo, bhi] = b.aabb;
    const ox = Math.min(ahi[0], bhi[0]) - Math.max(alo[0], blo[0]);
    const oy = Math.min(ahi[1], bhi[1]) - Math.max(alo[1], blo[1]);
    const oz = Math.min(ahi[2], bhi[2]) - Math.max(alo[2], blo[2]);
    if (ox <= 0 || oy <= 0 || oz <= 0) { this._endTouch(a, b); return; }
    let n = [a.pos[0] < b.pos[0] ? -1 : 1, 0, 0], pen = ox;
    if (oy < pen) { n = [0, a.pos[1] < b.pos[1] ? -1 : 1, 0]; pen = oy; }
    if (oz < pen) { n = [0, 0, a.pos[2] < b.pos[2] ? -1 : 1]; pen = oz; }
    this._contact(a, b, n, pen);
  }
  _sphereBox(s, box) {
    const [lo, hi] = box.aabb;
    const cx = clamp(s.pos[0], lo[0], hi[0]);
    const cy = clamp(s.pos[1], lo[1], hi[1]);
    const cz = clamp(s.pos[2], lo[2], hi[2]);
    const dx = s.pos[0] - cx, dy = s.pos[1] - cy, dz = s.pos[2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > s.radius * s.radius) { this._endTouch(s, box); return; }
    let n, pen;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      // Normal follows the sphere-sphere convention: points from a (sphere)
      // toward b (box). The pre-1.3.0 code pointed it the other way, which
      // pushed shallow contacts INTO the wall — spheres embedded into walls
      // and jittered instead of resting (found via headless probes).
      n = [-dx / d, -dy / d, -dz / d];
      pen = s.radius - d;
    } else {
      const faces = [
        [s.pos[0] - lo[0], [1, 0, 0]], [hi[0] - s.pos[0], [-1, 0, 0]],
        [s.pos[1] - lo[1], [0, 1, 0]], [hi[1] - s.pos[1], [0, -1, 0]],
        [s.pos[2] - lo[2], [0, 0, 1]], [hi[2] - s.pos[2], [0, 0, -1]],
      ].sort((p, q) => p[0] - q[0]);
      n = faces[0][1];
      pen = faces[0][0] + s.radius;
    }
    this._contact(s, box, n, pen);
  }
  _contact(a, b, n, pen) {
    if (a.isTrigger || b.isTrigger) {
      const trig = a.isTrigger ? a : b;
      const other = a.isTrigger ? b : a;
      if (!trig._touching.has(other.id)) {
        trig._touching.add(other.id);
        if (trig.onTriggerEnter) trig.onTriggerEnter(other, trig);
      }
      this.events.push({ type: 'trigger', trigger: trig, other });
      return;
    }
    // Frozen bodies act as static until struck harder than their mortar strength.
    const ia = a.frozen ? 0 : a.invMass;
    const ib = b.frozen ? 0 : b.invMass;
    const wasTouching = a._touching.has(b.id);
    a._touching.add(b.id);
    b._touching.add(a.id);
    const invSum = ia + ib;
    if (invSum <= 0) return;
    const corr = Math.max(pen - 0.0005, 0) * 0.85 / invSum;
    if (a.dynamic && !a.frozen) { a.pos[0] -= n[0] * corr * ia; a.pos[1] -= n[1] * corr * ia; a.pos[2] -= n[2] * corr * ia; }
    if (b.dynamic && !b.frozen) { b.pos[0] += n[0] * corr * ib; b.pos[1] += n[1] * corr * ib; b.pos[2] += n[2] * corr * ib; }
    const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
    const vn = rv[0] * n[0] + rv[1] * n[1] + rv[2] * n[2];
    if (vn >= 0) {
      if (!wasTouching) {
        this.events.push({ type: 'collide', a, b, impulse: 0 });
        if (a.onCollide) a.onCollide(b, 0);
        if (b.onCollide) b.onCollide(a, 0);
      }
      return;
    }
    const e = Math.min(a.frozen ? 0.3 : a.restitution, b.frozen ? 0.3 : b.restitution);
    const j = -(1 + e) * vn / invSum;
    this._unlock(a, j);
    this._unlock(b, j);
    const imp = [n[0] * j, n[1] * j, n[2] * j];
    a.applyImpulse([-imp[0], -imp[1], -imp[2]]);
    b.applyImpulse(imp);
    const t = [rv[0] - vn * n[0], rv[1] - vn * n[1], rv[2] - vn * n[2]];
    const tl = len3(t);
    if (tl > 1e-5) {
      const tx = t[0] / tl, ty = t[1] / tl, tz = t[2] / tl;
      const jt = -(rv[0] * tx + rv[1] * ty + rv[2] * tz) / invSum;
      const mu = Math.sqrt(a.friction * b.friction);
      const fj = clamp(jt, -mu * j, mu * j);
      a.applyImpulse([-tx * fj, -ty * fj, -tz * fj]);
      b.applyImpulse([tx * fj, ty * fj, tz * fj]);
    }
    this.events.push({ type: 'collide', a, b, impulse: j });
    if (a.onCollide) a.onCollide(b, j);
    if (b.onCollide) b.onCollide(a, j);
  }
  _unlock(body, impulse) {
    if (body.frozen && body.dynamic && impulse >= body.mortar) {
      body.frozen = false;
      body.sleeping = false;
      this.events.push({ type: 'break', body, impulse });
    }
  }
  _endTouch(a, b) {
    if (a._touching.delete(b.id) && a.isTrigger && a.onTriggerExit) a.onTriggerExit(b, a);
    if (b._touching.delete(a.id) && b.isTrigger && b.onTriggerExit) b.onTriggerExit(a, b);
  }
  raycast(origin, dir, maxDist = 100) {
    if (!origin || !dir) return null;
    const d = [finite(dir[0], 0), finite(dir[1], 0), finite(dir[2], 0)];
    const dl = len3(d) || 1;
    d[0] /= dl; d[1] /= dl; d[2] /= dl;
    const o = origin.map((v) => finite(v, 0));
    let best = null, bestT = Math.max(0, finite(maxDist, 100));
    for (const b of this.bodies) {
      let t = null;
      if (b.shape === 'sphere') {
        const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
        const bq = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2];
        const cq = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - b.radius ** 2;
        const disc = bq * bq - cq;
        if (disc >= 0) { t = -bq - Math.sqrt(disc); if (t < 0) t = -bq + Math.sqrt(disc); }
      } else {
        const [lo, hi] = b.aabb;
        let tmin = -Infinity, tmax = Infinity;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(d[i]) < 1e-8) { if (o[i] < lo[i] || o[i] > hi[i]) { tmin = Infinity; break; } }
          else {
            let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
          }
        }
        if (tmin <= tmax && tmax >= 0) t = tmin >= 0 ? tmin : tmax;
      }
      if (t !== null && t >= 0 && t < bestT) { bestT = t; best = b; }
    }
    if (!best) return null;
    return { body: best, point: [o[0] + d[0] * bestT, o[1] + d[1] * bestT, o[2] + d[2] * bestT], distance: bestT };
  }
}

export { Body as RigidBody };
