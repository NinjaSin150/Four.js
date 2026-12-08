// Four.js — deterministic built-in physics. AABB boxes, spheres and upright
// (world-Y axis) capsules collide pairwise; gravity, restitution, Coulomb-ish
// friction, damping, sleeping, triggers, raycasts and a capsule
// CharacterController for arena-style movement. No NaN ever leaves this file:
// every input is sanitized and positions/velocities are re-checked per step.
//
// Contact convention (internal): a contact normal n points from body a to
// body b, so a is pushed along -n and b along +n.

const GRAV = -9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const finite = (v, d) => (Number.isFinite(v) ? v : d);
const vec3 = (v, d = [0, 0, 0]) => [
  finite(v?.[0], d[0]), finite(v?.[1], d[1]), finite(v?.[2], d[2]),
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

let NEXT_BODY = 1;

// Capsule segment endpoints for a body/character centred at `pos` whose
// cylindrical section has half-length `hh` (axis = world Y, always upright).
const segEnds = (pos, hh) => [
  [pos[0], pos[1] - hh, pos[2]],
  [pos[0], pos[1] + hh, pos[2]],
];
function closestOnSegment(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = clamp(dot([p[0] - a[0], p[1] - a[1], p[2] - a[2]], ab) / (dot(ab, ab) || 1), 0, 1);
  return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
}
// Closest points between two segments (Ericson, RTCD 5.1.9).
function segmentSegment(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) { s = 0; t = 0; }
  else if (a <= 1e-12) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = dot(d1, d2), denom = a * e - b * b;
      s = denom > 1e-12 ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  return [
    [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s],
    [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t],
  ];
}
// Penetration of a sphere vs an AABB box. Normal points box -> sphere.
function sphereBoxPen(center, radius, box) {
  const [lo, hi] = box.aabb;
  const c = [clamp(center[0], lo[0], hi[0]), clamp(center[1], lo[1], hi[1]), clamp(center[2], lo[2], hi[2])];
  const d = [center[0] - c[0], center[1] - c[1], center[2] - c[2]];
  const d2 = dot(d, d);
  if (d2 > radius * radius) return null;
  if (d2 > 1e-12) {
    const dist = Math.sqrt(d2);
    return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: radius - dist };
  }
  // Centre inside the box: exit through the nearest face.
  const faces = [
    [center[0] - lo[0], [-1, 0, 0]], [hi[0] - center[0], [1, 0, 0]],
    [center[1] - lo[1], [0, -1, 0]], [hi[1] - center[1], [0, 1, 0]],
    [center[2] - lo[2], [0, 0, -1]], [hi[2] - center[2], [0, 0, 1]],
  ].sort((p, q) => p[0] - q[0]);
  return { n: faces[0][1], pen: faces[0][0] + radius };
}
// Penetration of an upright capsule vs an AABB box. Normal points box -> capsule.
// Closest segment/AABB point pair by a few clamp iterations — exact for floors
// and walls, sphere-quality at corners.
function capsuleBoxPen(pos, hh, radius, box) {
  const [lo, hi] = box.aabb;
  const [a, b] = segEnds(pos, hh);
  let q = closestOnSegment(box.pos, a, b);
  let c = q;
  for (let i = 0; i < 4; i++) {
    c = [clamp(q[0], lo[0], hi[0]), clamp(q[1], lo[1], hi[1]), clamp(q[2], lo[2], hi[2])];
    q = closestOnSegment(c, a, b);
  }
  c = [clamp(q[0], lo[0], hi[0]), clamp(q[1], lo[1], hi[1]), clamp(q[2], lo[2], hi[2])];
  const d = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
  const dist = len3(d);
  if (dist > radius) return null;
  if (dist > 1e-9) return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: radius - dist };
  // Segment intersects the box: push out along the smallest AABB overlap axis.
  const half = [radius, hh + radius, radius];
  let axis = 0, pen = Infinity;
  for (let i = 0; i < 3; i++) {
    const overlap = half[i] + box.half[i] - Math.abs(pos[i] - box.pos[i]);
    if (overlap < pen) { pen = overlap; axis = i; }
  }
  const n = [0, 0, 0];
  n[axis] = pos[axis] >= box.pos[axis] ? 1 : -1;
  return { n, pen: Math.max(pen, 0) };
}

export class Body {
  constructor(opts = {}) {
    opts = opts && typeof opts === 'object' ? opts : {};
    this.id = opts.id ?? NEXT_BODY++;
    this.shape = opts.shape === 'box' || opts.shape === 'capsule' ? opts.shape : 'sphere';
    this.radius = Math.max(0.001, finite(opts.radius, 0.5));
    this.half = vec3(opts.half, [0.5, 0.5, 0.5]).map((v) => Math.max(0.001, v));
    // Capsule height is the TOTAL height (cylinder + both caps). Falls back to
    // half[1]*2 so engine.attachBody({shape:'capsule', half}) works as-is.
    const rawHeight = finite(opts.height, opts.half ? this.half[1] * 2 : this.radius * 2 + 1);
    this.height = Math.max(this.radius * 2, rawHeight);
    this.halfHeight = Math.max(0, this.height / 2 - this.radius); // segment half-length
    this.pos = vec3(opts.pos ?? opts.position);
    this.vel = vec3(opts.vel ?? opts.velocity);
    this.angVel = vec3(opts.angVel);
    this.quat = [finite(opts.quat?.[0], 0), finite(opts.quat?.[1], 0), finite(opts.quat?.[2], 0), finite(opts.quat?.[3], 1)];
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
    this.entity = opts.entity ?? null;
    this.onCollide = opts.onCollide || null;
    this.onTriggerEnter = opts.onTriggerEnter || null;
    this.onTriggerExit = opts.onTriggerExit || null;
    this.sleeping = false;
    this.sleepTimer = 0;
    this._touching = new Set();
  }
  get position() { return this.pos; }
  set position(v) { this.pos = vec3(v, this.pos); }
  get velocity() { return this.vel; }
  set velocity(v) { this.vel = vec3(v, this.vel); }
  get aabb() {
    const r = this.shape === 'sphere'
      ? [this.radius, this.radius, this.radius]
      : this.shape === 'capsule'
        ? [this.radius, this.halfHeight + this.radius, this.radius]
        : this.half;
    return [
      [this.pos[0] - r[0], this.pos[1] - r[1], this.pos[2] - r[2]],
      [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]],
    ];
  }
  applyImpulse(imp) {
    if (!this.dynamic || !imp) return;
    this.vel[0] += finite(imp[0], 0) * this.invMass;
    this.vel[1] += finite(imp[1], 0) * this.invMass;
    this.vel[2] += finite(imp[2], 0) * this.invMass;
    this.sleeping = false; // note: sleepTimer kept — resting-contact impulses
    // fire every step and must not stop a settled body from sleeping.
  }
  wake() { this.sleeping = false; this.sleepTimer = 0; }
  contains(p) {
    if (!p) return false;
    const q = vec3(p, [NaN, NaN, NaN]);
    if (!q.every(Number.isFinite)) return false;
    if (this.shape === 'box') {
      return Math.abs(q[0] - this.pos[0]) <= this.half[0]
        && Math.abs(q[1] - this.pos[1]) <= this.half[1]
        && Math.abs(q[2] - this.pos[2]) <= this.half[2];
    }
    const c = this.shape === 'capsule'
      ? closestOnSegment(q, ...segEnds(this.pos, this.halfHeight))
      : this.pos;
    const d = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
    return dot(d, d) <= this.radius * this.radius;
  }
  _sanitize() {
    this.pos = vec3(this.pos);
    this.vel = vec3(this.vel);
    this.angVel = vec3(this.angVel);
    if (!this.quat.every(Number.isFinite) || Math.hypot(...this.quat) < 1e-9) this.quat = [0, 0, 0, 1];
  }
}

export class PhysicsWorld {
  constructor(opts = {}) {
    opts = opts && typeof opts === 'object' ? opts : {};
    this.gravity = opts.gravity ? vec3(opts.gravity, [0, GRAV, 0]) : [0, GRAV, 0];
    this.bodies = [];
    this.events = [];
    this.iterations = Math.round(clamp(finite(opts.iterations, 4), 1, 12));
    this.cellSize = Math.max(0.5, finite(opts.cellSize, 5));
    this.allowSleep = opts.allowSleep !== false;
    this._grid = new Map();
    this._pairs = [];
    this._contactKeys = new Set();
  }
  add(opts) {
    const b = opts instanceof Body ? opts : new Body(opts);
    if (!this.bodies.includes(b)) this.bodies.push(b);
    return b;
  }
  addBody(opts) { return this.add(opts); }
  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    for (const o of this.bodies) o._touching.delete(body?.id);
  }
  clear() { this.bodies.length = 0; this.events.length = 0; }
  step(dt) {
    dt = clamp(finite(dt, 1 / 60), 0.0001, 1 / 20);
    const g = vec3(this.gravity, [0, GRAV, 0]);
    this.gravity = g;
    for (const b of this.bodies) {
      b._sanitize();
      if (!b.dynamic) continue;
      if (b.sleeping) {
        // Wake if nothing is near enough to be supporting it any more.
        const [lo, hi] = b.aabb;
        const supported = this.bodies.some((o) => {
          if (o === b || o.isTrigger) return false;
          const [olo, ohi] = o.aabb;
          return olo[0] <= hi[0] + 0.05 && ohi[0] >= lo[0] - 0.05
            && olo[1] <= hi[1] + 0.05 && ohi[1] >= lo[1] - 0.05
            && olo[2] <= hi[2] + 0.05 && ohi[2] >= lo[2] - 0.05;
        });
        if (supported) continue;
        b.wake();
      }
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
    this._broadphase();
    this._contactKeys.clear();
    for (let it = 0; it < this.iterations; it++) {
      for (const [a, b] of this._pairs) this._narrow(a, b);
    }
    // Sweep stale touches; fire trigger exits for pairs no longer in contact.
    for (const b of this.bodies) {
      for (const id of [...b._touching]) {
        const key = b.id < id ? `${b.id}:${id}` : `${id}:${b.id}`;
        if (this._contactKeys.has(key)) continue;
        b._touching.delete(id);
        if (b.isTrigger && b.onTriggerExit) {
          const other = this.bodies.find((o) => o.id === id);
          if (other) b.onTriggerExit(other, b);
        }
      }
    }
    for (const b of this.bodies) {
      b._sanitize();
      if (!b.dynamic || b.sleeping) continue;
      const v2 = dot(b.vel, b.vel);
      if (v2 < 0.0009 && this.allowSleep) {
        b.sleepTimer += dt;
        if (b.sleepTimer > 0.6) {
          b.sleeping = true;
          b.vel = [0, 0, 0];
          b.angVel = [0, 0, 0];
        }
      } else b.sleepTimer = 0;
    }
    if (this.events.length > 1024) this.events.splice(0, this.events.length - 1024);
  }
  _broadphase() {
    const cs = this.cellSize;
    this._grid.clear();
    this._pairs = [];
    const seen = new Set();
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
          if (other === b || (!other.dynamic && !b.dynamic)) continue;
          const [p, q] = other.id < b.id ? [other, b] : [b, other];
          const pk = `${p.id}:${q.id}`;
          if (seen.has(pk)) continue;
          seen.add(pk);
          this._pairs.push([p, q]);
        }
        cell.push(b);
      }
    }
  }
  // Returns {n, pen} with n pointing a -> b, or null when separated.
  _penetration(a, b) {
    const sa = a.shape, sb = b.shape;
    if (sa === 'sphere' && sb === 'sphere') {
      const d = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
      const dist = len3(d), r = a.radius + b.radius;
      if (dist >= r) return null;
      if (dist < 1e-9) return { n: [0, 1, 0], pen: r };
      return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
    }
    if (sa === 'box' && sb === 'box') {
      const [alo, ahi] = a.aabb, [blo, bhi] = b.aabb;
      const overlap = [
        Math.min(ahi[0], bhi[0]) - Math.max(alo[0], blo[0]),
        Math.min(ahi[1], bhi[1]) - Math.max(alo[1], blo[1]),
        Math.min(ahi[2], bhi[2]) - Math.max(alo[2], blo[2]),
      ];
      if (overlap[0] <= 0 || overlap[1] <= 0 || overlap[2] <= 0) return null;
      let axis = 0;
      if (overlap[1] < overlap[axis]) axis = 1;
      if (overlap[2] < overlap[axis]) axis = 2;
      const n = [0, 0, 0];
      n[axis] = b.pos[axis] >= a.pos[axis] ? 1 : -1;
      return { n, pen: overlap[axis] };
    }
    if (sa === 'sphere' && sb === 'box') {
      const hit = sphereBoxPen(a.pos, a.radius, b); // n: box -> sphere = b -> a
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
    if (sa === 'box' && sb === 'sphere') return sphereBoxPen(b.pos, b.radius, a);
    if (sa === 'capsule' && sb === 'box') {
      const hit = capsuleBoxPen(a.pos, a.halfHeight, a.radius, b);
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
    if (sa === 'box' && sb === 'capsule') return capsuleBoxPen(b.pos, b.halfHeight, b.radius, a);
    if (sa === 'capsule' && sb === 'sphere') {
      const c = closestOnSegment(b.pos, ...segEnds(a.pos, a.halfHeight));
      const d = [b.pos[0] - c[0], b.pos[1] - c[1], b.pos[2] - c[2]];
      const dist = len3(d), r = a.radius + b.radius;
      if (dist >= r) return null;
      if (dist < 1e-9) return { n: [0, 1, 0], pen: r };
      return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
    }
    if (sa === 'sphere' && sb === 'capsule') {
      const hit = this._penetration(b, a);
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
    // capsule vs capsule
    const [pa, pb] = segmentSegment(...segEnds(a.pos, a.halfHeight), ...segEnds(b.pos, b.halfHeight));
    const d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const dist = len3(d), r = a.radius + b.radius;
    if (dist >= r) return null;
    if (dist < 1e-9) {
      const cd = [b.pos[0] - a.pos[0], 0, b.pos[2] - a.pos[2]];
      const cl = len3(cd);
      return { n: cl > 1e-9 ? [cd[0] / cl, 0, cd[2] / cl] : [1, 0, 0], pen: r };
    }
    return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
  }
  _narrow(a, b) {
    const hit = this._penetration(a, b);
    if (!hit || !(hit.pen > 0)) return;
    this._contact(a, b, hit.n, hit.pen);
  }
  _contact(a, b, n, pen) {
    const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
    const firstThisStep = !this._contactKeys.has(key);
    this._contactKeys.add(key);
    if (a.isTrigger || b.isTrigger) {
      const trig = a.isTrigger ? a : b;
      const other = a.isTrigger ? b : a;
      if (!trig._touching.has(other.id)) {
        trig._touching.add(other.id);
        if (trig.onTriggerEnter) trig.onTriggerEnter(other, trig);
      }
      other._touching.add(trig.id);
      if (firstThisStep) this.events.push({ type: 'trigger', trigger: trig, other });
      return;
    }
    a._touching.add(b.id);
    b._touching.add(a.id);
    const invSum = a.invMass + b.invMass;
    if (invSum <= 0) return;
    const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
    const vn = dot(rv, n);
    if (vn < -0.3) { a.wake(); b.wake(); }
    const corr = Math.max(pen - 0.0005, 0) * 0.85 / invSum;
    if (a.dynamic) { a.pos[0] -= n[0] * corr * a.invMass; a.pos[1] -= n[1] * corr * a.invMass; a.pos[2] -= n[2] * corr * a.invMass; }
    if (b.dynamic) { b.pos[0] += n[0] * corr * b.invMass; b.pos[1] += n[1] * corr * b.invMass; b.pos[2] += n[2] * corr * b.invMass; }
    if (vn >= 0) {
      if (firstThisStep) {
        this.events.push({ type: 'collide', a, b, impulse: 0, normal: [...n] });
        if (a.onCollide) a.onCollide(b, 0);
        if (b.onCollide) b.onCollide(a, 0);
      }
      return;
    }
    // Restitution only above an impact-speed threshold, so resting contacts
    // settle (and sleep) instead of jittering.
    const e = -vn > 1 ? Math.min(a.restitution, b.restitution) : 0;
    const j = -(1 + e) * vn / invSum;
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
    if (firstThisStep) {
      this.events.push({ type: 'collide', a, b, impulse: j, normal: [...n] });
      if (a.onCollide) a.onCollide(b, j);
      if (b.onCollide) b.onCollide(a, j);
    }
  }
  raycast(origin, dir, maxDist = 100) {
    if (!origin || !dir) return null;
    const o = vec3(origin);
    const raw = vec3(dir);
    const dl = len3(raw);
    if (dl < 1e-12) return null;
    const d = [raw[0] / dl, raw[1] / dl, raw[2] / dl];
    let best = null, bestT = Math.max(0, finite(maxDist, 100)), bestN = null;
    const consider = (body, t, n) => {
      if (t !== null && Number.isFinite(t) && t >= 0 && t < bestT) { bestT = t; best = body; bestN = n; }
    };
    for (const b of this.bodies) {
      if (b.shape === 'sphere') {
        const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
        const bq = dot(oc, d);
        const cq = dot(oc, oc) - b.radius ** 2;
        const disc = bq * bq - cq;
        if (disc < 0) continue;
        let t = -bq - Math.sqrt(disc);
        if (t < 0) t = -bq + Math.sqrt(disc);
        if (t < 0) continue;
        const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        consider(b, t, [(p[0] - b.pos[0]) / b.radius, (p[1] - b.pos[1]) / b.radius, (p[2] - b.pos[2]) / b.radius]);
      } else if (b.shape === 'box') {
        const [lo, hi] = b.aabb;
        let tmin = -Infinity, tmax = Infinity, axisMin = -1, axisMax = -1;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(d[i]) < 1e-12) {
            if (o[i] < lo[i] || o[i] > hi[i]) { tmin = Infinity; break; }
          } else {
            let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) { tmin = t1; axisMin = i; }
            if (t2 < tmax) { tmax = t2; axisMax = i; }
          }
        }
        if (tmin > tmax || tmax < 0) continue;
        const inside = tmin < 0;
        const t = inside ? tmax : tmin;
        const axis = inside ? axisMax : axisMin;
        if (axis < 0) continue;
        const n = [0, 0, 0];
        n[axis] = (inside ? 1 : -1) * Math.sign(d[axis]);
        consider(b, t, n);
      } else {
        // Capsule: vertical cylinder (segment range) + spherical caps.
        const [segA, segB] = segEnds(b.pos, b.halfHeight);
        for (const c of [segA, segB]) {
          const oc = [o[0] - c[0], o[1] - c[1], o[2] - c[2]];
          const bq = dot(oc, d);
          const cq = dot(oc, oc) - b.radius ** 2;
          const disc = bq * bq - cq;
          if (disc < 0) continue;
          let t = -bq - Math.sqrt(disc);
          if (t < 0) t = -bq + Math.sqrt(disc);
          if (t < 0) continue;
          const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
          consider(b, t, [(p[0] - c[0]) / b.radius, (p[1] - c[1]) / b.radius, (p[2] - c[2]) / b.radius]);
        }
        const ox = o[0] - b.pos[0], oz = o[2] - b.pos[2];
        const aq = d[0] * d[0] + d[2] * d[2];
        if (aq > 1e-12) {
          const bq = 2 * (ox * d[0] + oz * d[2]);
          const cq = ox * ox + oz * oz - b.radius ** 2;
          const disc = bq * bq - 4 * aq * cq;
          if (disc >= 0) {
            for (const t of [(-bq - Math.sqrt(disc)) / (2 * aq), (-bq + Math.sqrt(disc)) / (2 * aq)]) {
              if (t < 0) continue;
              const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
              if (p[1] < segA[1] || p[1] > segB[1]) continue;
              consider(b, t, [(p[0] - b.pos[0]) / b.radius, 0, (p[2] - b.pos[2]) / b.radius]);
              break; // nearest cylinder root only
            }
          }
        }
      }
    }
    if (!best) return null;
    return {
      body: best,
      point: [o[0] + d[0] * bestT, o[1] + d[1] * bestT, o[2] + d[2] * bestT],
      normal: bestN,
      distance: bestT,
    };
  }
}

// Capsule character for arena movement. `position` is the capsule CENTRE
// (feet = position[1] - height/2). Collides with static, non-trigger bodies
// (boxes exactly; spheres/capsules too). Call either move(input, dt) each
// frame, or move(input) + update(dt) — not both, that would step twice.
export class CharacterController {
  constructor(world, opts = {}) {
    opts = opts && typeof opts === 'object' ? opts : {};
    this.world = world ?? null;
    this.radius = Math.max(0.01, finite(opts.radius, 0.35));
    this.height = Math.max(this.radius * 2, finite(opts.height, 1.8));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.speed = Math.max(0, finite(opts.speed, 6));
    this.jumpSpeed = Math.max(0, finite(opts.jumpSpeed, 8));
    // gravity: a number is a downward magnitude (sign ignored), an array uses
    // its y as-is, otherwise the world's gravity.
    this.gravity = Array.isArray(opts.gravity)
      ? finite(opts.gravity[1], GRAV)
      : opts.gravity != null
        ? -Math.abs(finite(opts.gravity, -GRAV))
        : finite(world?.gravity?.[1], GRAV);
    this.stepHeight = Math.max(0, finite(opts.stepHeight, 0.45));
    this.dashSpeed = Math.max(0, finite(opts.dashSpeed, Math.max(this.speed * 3, 14)));
    this.dashDuration = clamp(finite(opts.dashDuration, 0.18), 0.01, 2);
    this.dashCooldown = Math.max(0, finite(opts.dashCooldown, 0.6));
    this.position = vec3(opts.position ?? opts.pos, [0, this.height / 2, 0]);
    this.velocity = vec3(opts.velocity ?? opts.vel);
    this.grounded = false;
    this._input = [0, 0, 0];
    this._facing = [0, 0, -1];
    this._dashVel = [0, 0, 0];
    this._dashTime = 0;
    this._dashCooldown = 0;
  }
  get pos() { return this.position; }
  get vel() { return this.velocity; }
  get canDash() { return this._dashCooldown <= 0; }
  get dashCooldownRemaining() { return Math.max(0, this._dashCooldown); }
  get feetY() { return this.position[1] - this.height / 2; }
  teleport(position) {
    this.position = vec3(position, this.position);
    this.velocity = [0, 0, 0];
    this.grounded = false;
    return this;
  }
  // inputVec: desired move direction (y ignored, magnitude clamped to 1).
  // With dt, advances one step; without dt, just stores the input.
  move(inputVec, dt) {
    const v = vec3(inputVec);
    v[1] = 0;
    const l = len3(v);
    if (l > 1e-6) this._facing = [v[0] / l, 0, v[2] / l];
    if (l > 1) { v[0] /= l; v[2] /= l; }
    this._input = v;
    if (dt != null) this.update(dt);
    return this;
  }
  jump() {
    if (!this.grounded) return false;
    this.velocity[1] = this.jumpSpeed;
    this.grounded = false;
    return true;
  }
  // Fast horizontal burst. power = dash speed (units/s); dir defaults to the
  // current facing. Returns false while on cooldown.
  dash(dir, power) {
    if (this._dashCooldown > 0) return false;
    let v = dir ? vec3(dir) : [...this._facing];
    v[1] = 0;
    let l = len3(v);
    if (l < 1e-9) { v = [...this._facing]; l = len3(v) || 1; }
    const p = clamp(finite(power, this.dashSpeed), 0, 60);
    this._dashVel = [(v[0] / l) * p, 0, (v[2] / l) * p];
    this._facing = [v[0] / l, 0, v[2] / l];
    this._dashTime = this.dashDuration;
    this._dashCooldown = this.dashCooldown;
    this.velocity[0] = this._dashVel[0];
    this.velocity[2] = this._dashVel[2];
    return true;
  }
  update(dt, input) {
    if (input !== undefined) {
      const v = Array.isArray(input) ? input : (input?.move || input?.axis && [input.axis[0], 0, input.axis[1]] || [input?.x || 0, 0, input?.z || 0]);
      this._input = vec3(v);
      if (input?.jump) this.jump();
    }
    dt = clamp(finite(dt, 1 / 60), 0, 0.25);
    this.position = vec3(this.position, [0, this.height / 2, 0]);
    this.velocity = vec3(this.velocity);
    if (dt <= 0) return this;
    // Substep so no substep moves more than half a radius: no floor/wall
    // tunnelling at dt=1/60 even at dash speed.
    const speedNow = Math.max(len3(this.velocity), this._dashTime > 0 ? len3(this._dashVel) : 0, this.speed);
    const sub = Math.round(clamp(Math.ceil((speedNow * dt) / (this.radius * 0.5)), 1, 32));
    const h = dt / sub;
    for (let i = 0; i < sub; i++) this._substep(h);
    this.position = vec3(this.position, [0, this.height / 2, 0]);
    this.velocity = vec3(this.velocity);
    return this;
  }
  _obstacles() {
    if (!this.world?.bodies) return [];
    return this.world.bodies.filter((b) => !b.dynamic && !b.isTrigger);
  }
  // Penetration of this capsule vs one obstacle; normal points obstacle -> character.
  _penVs(ob) {
    if (ob.shape === 'box') return capsuleBoxPen(this.position, this.halfHeight, this.radius, ob);
    if (ob.shape === 'sphere') {
      const c = closestOnSegment(ob.pos, ...segEnds(this.position, this.halfHeight));
      const d = [c[0] - ob.pos[0], c[1] - ob.pos[1], c[2] - ob.pos[2]];
      const dist = len3(d), r = this.radius + ob.radius;
      if (dist >= r) return null;
      if (dist < 1e-9) return { n: [0, 1, 0], pen: r };
      return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
    }
    const [pc, po] = segmentSegment(
      ...segEnds(this.position, this.halfHeight), ...segEnds(ob.pos, ob.halfHeight),
    );
    const d = [pc[0] - po[0], pc[1] - po[1], pc[2] - po[2]];
    const dist = len3(d), r = this.radius + ob.radius;
    if (dist >= r) return null;
    if (dist < 1e-9) return { n: [0, 1, 0], pen: r };
    return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
  }
  _substep(h) {
    this._dashCooldown = Math.max(0, this._dashCooldown - h);
    const dashing = this._dashTime > 0;
    if (dashing) this._dashTime = Math.max(0, this._dashTime - h);
    const wasGrounded = this.grounded;
    // Horizontal velocity: snappy on ground, looser air control; dash overrides.
    const desired = dashing
      ? this._dashVel
      : [this._input[0] * this.speed, 0, this._input[2] * this.speed];
    const k = dashing ? 40 : wasGrounded ? 18 : 4;
    const blend = 1 - Math.exp(-k * h);
    this.velocity[0] += (desired[0] - this.velocity[0]) * blend;
    this.velocity[2] += (desired[2] - this.velocity[2]) * blend;
    this.velocity[1] = Math.max(this.velocity[1] + this.gravity * h, -50);
    this.position[0] += this.velocity[0] * h;
    this.position[1] += this.velocity[1] * h;
    this.position[2] += this.velocity[2] * h;
    this.grounded = false;
    const obstacles = this._obstacles();
    for (let it = 0; it < 4; it++) {
      let any = false;
      for (const ob of obstacles) {
        const hit = this._penVs(ob);
        if (!hit || !(hit.pen > 0)) continue;
        any = true;
        // Step-up: a low ledge in front of a grounded character is climbed,
        // not collided with, if there is headroom above it.
        if (ob.shape === 'box' && this.stepHeight > 0 && (wasGrounded || this.velocity[1] <= 0.1)) {
          const top = ob.pos[1] + ob.half[1];
          const step = top - this.feetY;
          const toward = -(this.velocity[0] * hit.n[0] + this.velocity[2] * hit.n[2]);
          if (step > 0.001 && step <= this.stepHeight && toward > 0.1 && Math.abs(hit.n[1]) < 0.9) {
            const savedY = this.position[1];
            this.position[1] += step + 0.001;
            const blocked = obstacles.some((o) => {
              const p = this._penVs(o);
              return p && p.pen > 0.02 && Math.abs(p.n[1]) < 0.9;
            });
            if (!blocked) {
              this.grounded = true;
              if (this.velocity[1] < 0) this.velocity[1] = 0;
              continue;
            }
            this.position[1] = savedY;
          }
        }
        this.position[0] += hit.n[0] * hit.pen;
        this.position[1] += hit.n[1] * hit.pen;
        this.position[2] += hit.n[2] * hit.pen;
        const vn = dot(this.velocity, hit.n);
        if (vn < 0) {
          this.velocity[0] -= hit.n[0] * vn;
          this.velocity[1] -= hit.n[1] * vn;
          this.velocity[2] -= hit.n[2] * vn;
        }
        if (hit.n[1] > 0.7) this.grounded = true;
      }
      if (!any) break;
    }
    // Ground snap: stay grounded walking down small drops / slopes.
    if (!this.grounded && wasGrounded && this.velocity[1] <= 0.1) {
      const savedY = this.position[1];
      this.position[1] -= 0.15;
      let snapped = false;
      for (const ob of obstacles) {
        const hit = this._penVs(ob);
        if (hit && hit.n[1] > 0.7) {
          this.position[0] += hit.n[0] * hit.pen;
          this.position[1] += hit.n[1] * hit.pen;
          this.position[2] += hit.n[2] * hit.pen;
          snapped = true;
        }
      }
      if (snapped) {
        this.grounded = true;
        if (this.velocity[1] < 0) this.velocity[1] = 0;
      } else {
        this.position[1] = savedY;
      }
    }
    if (this.grounded && this.velocity[1] < 0) this.velocity[1] = 0;
  }
}

export { Body as RigidBody };

export const Physics = {
  World: PhysicsWorld,
  Body,
  RigidBody: Body,
  CharacterController,
  raycast: (world, o, d, m) => world.raycast(o, d, m),
};
