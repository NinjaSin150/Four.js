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
const MAX_COORD = 1e7;
const MAX_SUBSTEPS = 128;
const clampMag = (v) => (v < -MAX_COORD ? -MAX_COORD : v > MAX_COORD ? MAX_COORD : v);
const vec3 = (v, d = [0, 0, 0]) => {
  const src = v && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v)
    && ('x' in v || 'y' in v || 'z' in v) ? [v.x, v.y, v.z] : v;
  return [clampMag(finite(src?.[0], d[0])), clampMag(finite(src?.[1], d[1])), clampMag(finite(src?.[2], d[2]))];
};
// User callbacks must never abort a physics step.
const safeCall = (fn, a, b) => { if (typeof fn === 'function') { try { fn(a, b); } catch { /* game callback error */ } } };
const safeFilter = (fn, b) => { try { return !!fn(b); } catch { return false; } };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Pair identity without a string allocation per pair/contact (exact while
// uids stay below 2^21; string fallback after ~2M bodies created).
const pairKey = (x, y) => (x < y
  ? (x < 2097152 && y < 4294967296 ? x * 4294967296 + y : `${x}:${y}`)
  : (y < 2097152 && x < 4294967296 ? y * 4294967296 + x : `${y}:${x}`));

let NEXT_BODY = 1;
let NEXT_UID = 1; // internal, always unique (user-supplied ids may repeat)

// Collision filtering: `layer` is the bitmask of layers a body belongs to,
// `mask` is the bitmask of layers it collides with. A pair interacts only
// when each body's layer is accepted by the other's mask. Defaults (layer 1,
// mask all bits) collide with everything, as before layers existed.
const ALL_LAYERS = 0xffffffff;
const layerBits = (v, d) => (Number.isFinite(v) ? (v >>> 0) : d);
export const canCollide = (a, b) => !!a && !!b &&
  (((a.layer ?? 1) >>> 0) & ((b.mask ?? ALL_LAYERS) >>> 0)) !== 0 &&
  (((b.layer ?? 1) >>> 0) & ((a.mask ?? ALL_LAYERS) >>> 0)) !== 0;

// Capsule segment endpoints for a body/character centred at `pos` whose
// cylindrical section has half-length `hh` (axis = world Y, always upright).
const segEnds = (pos, hh) => [
  [pos[0], pos[1] - hh, pos[2]],
  [pos[0], pos[1] + hh, pos[2]],
];
// AABB half-extents into a caller scratch (broadphase/sleep scans run per
// body per step; the aabb getter's fresh arrays were pure GC churn there).
function extentsInto(b, out) {
  if (b.shape === 'box') { out[0] = b.half[0]; out[1] = b.half[1]; out[2] = b.half[2]; }
  else if (b.shape === 'capsule') { out[0] = b.radius; out[1] = b.halfHeight + b.radius; out[2] = b.radius; }
  else { out[0] = b.radius; out[1] = b.radius; out[2] = b.radius; }
  return out;
}
const _ext = [0, 0, 0];
// Query-side validation: bodies mutated after construction (NaN pos,
// negative radius, bogus shape) must read consistently in raycast/overlap
// and in _penetration, not produce phantom hits from sanitized-to-zero
// coordinates. Invalid shapes read as spheres, matching _penetration.
const shapeOfBody = (b) => (b.shape === 'box' || b.shape === 'capsule' ? b.shape : 'sphere');
const isVecLike = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
const queryableBody = (b) => !!b && isVecLike(b.pos)
  && Number.isFinite(b.pos[0]) && Number.isFinite(b.pos[1]) && Number.isFinite(b.pos[2])
  && Number.isFinite(b.radius) && b.radius >= 0
  && (shapeOfBody(b) !== 'box'
    || (isVecLike(b.half) && b.half.length >= 3
      && Number.isFinite(b.half[0]) && b.half[0] >= 0
      && Number.isFinite(b.half[1]) && b.half[1] >= 0
      && Number.isFinite(b.half[2]) && b.half[2] >= 0))
  && (shapeOfBody(b) !== 'capsule' || (Number.isFinite(b.halfHeight) && b.halfHeight >= 0));
const finiteVecInput = (v) => {
  if (!v || typeof v !== 'object') return false;
  const c = ('x' in v || 'y' in v || 'z' in v) && !Array.isArray(v) && !ArrayBuffer.isView(v)
    ? [v.x, v.y, v.z] : v;
  return Number.isFinite(c[0]) && Number.isFinite(c[1]) && Number.isFinite(c[2]);
};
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
  const lo = [box.pos[0] - box.half[0], box.pos[1] - box.half[1], box.pos[2] - box.half[2]];
  const hi = [box.pos[0] + box.half[0], box.pos[1] + box.half[1], box.pos[2] + box.half[2]];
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
  const lo = [box.pos[0] - box.half[0], box.pos[1] - box.half[1], box.pos[2] - box.half[2]];
  const hi = [box.pos[0] + box.half[0], box.pos[1] + box.half[1], box.pos[2] + box.half[2]];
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
    this._uid = NEXT_UID++;
    this.shape = opts.shape === 'box' || opts.shape === 'capsule' ? opts.shape : 'sphere';
    this.radius = Math.min(1e6, Math.max(0.001, finite(opts.radius, 0.5)));
    this.half = vec3(opts.half, [0.5, 0.5, 0.5]).map((v) => Math.min(1e6, Math.max(0.001, Math.abs(v))));
    // Capsule height is the TOTAL height (cylinder + both caps). Falls back to
    // half[1]*2 so engine.attachBody({shape:'capsule', half}) works as-is.
    const rawHeight = finite(opts.height, opts.half ? this.half[1] * 2 : this.radius * 2 + 1);
    this.height = Math.min(2e6, Math.max(this.radius * 2, finite(rawHeight, this.radius * 2 + 1)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius); // segment half-length
    this.pos = vec3(opts.pos ?? opts.position);
    this.vel = vec3(opts.vel ?? opts.velocity);
    this.angVel = vec3(opts.angVel);
    this.quat = [finite(opts.quat?.[0], 0), finite(opts.quat?.[1], 0), finite(opts.quat?.[2], 0), finite(opts.quat?.[3], 1)];
    const ql = Math.hypot(...this.quat) || 1;
    this.quat = this.quat.map((v) => v / ql);
    this.dynamic = opts.dynamic ?? true;
    this.mass = Math.min(1e9, Math.max(0.0001, finite(opts.mass, 1)));
    this.invMass = this.dynamic ? 1 / this.mass : 0;
    this.restitution = clamp(finite(opts.restitution, 0.35), 0, 1);
    this.friction = clamp(finite(opts.friction, 0.55), 0, 2);
    this.linearDamping = clamp(finite(opts.linearDamping, 0.02), 0, 1);
    this.angularDamping = clamp(finite(opts.angularDamping, 0.12), 0, 1);
    this.isTrigger = !!opts.isTrigger;
    this.layer = layerBits(opts.layer ?? opts.collisionLayer, 1);
    this.mask = layerBits(opts.mask ?? opts.collisionMask, ALL_LAYERS);
    this.canSleep = opts.canSleep !== false;
    // Per-body sleep tuning; null falls back to the world's thresholds.
    this.sleepSpeed = Number.isFinite(opts.sleepSpeed) ? Math.max(0, opts.sleepSpeed) : null;
    this.sleepTime = Number.isFinite(opts.sleepTime) ? Math.max(0, opts.sleepTime) : null;
    this.entity = opts.entity ?? null;
    this.onCollide = typeof opts.onCollide === 'function' ? opts.onCollide : null;
    this.onTriggerEnter = typeof opts.onTriggerEnter === 'function' ? opts.onTriggerEnter : null;
    this.onTriggerExit = typeof opts.onTriggerExit === 'function' ? opts.onTriggerExit : null;
    this.sleeping = false;
    this.sleepTimer = 0;
    this._touching = new Set();
  }
  get position() { return this.pos; }
  set position(v) { this.pos = vec3(v, this.pos); this.wake(); }
  get velocity() { return this.vel; }
  set velocity(v) {
    this.vel = vec3(v, this.vel);
    if (this.vel[0] || this.vel[1] || this.vel[2]) this.wake();
  }
  get aabb() {
    const r = this.shape === 'box'
      ? this.half
      : this.shape === 'capsule'
        ? [this.radius, this.halfHeight + this.radius, this.radius]
        : [this.radius, this.radius, this.radius];
    return [
      [this.pos[0] - r[0], this.pos[1] - r[1], this.pos[2] - r[2]],
      [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]],
    ];
  }
  applyImpulse(imp) {
    if (!this.dynamic || !imp) return;
    const v = vec3(imp); // accepts [x,y,z] and {x,y,z}, sanitized + clamped
    this.vel[0] = clampMag(this.vel[0] + v[0] * this.invMass);
    this.vel[1] = clampMag(this.vel[1] + v[1] * this.invMass);
    this.vel[2] = clampMag(this.vel[2] + v[2] * this.invMass);
    this.sleeping = false; // note: sleepTimer kept — resting-contact impulses
    // fire every step and must not stop a settled body from sleeping.
  }
  wake() { this.sleeping = false; this.sleepTimer = 0; }
  // Force applied over dt seconds (default: one 60 Hz tick).
  applyForce(force, dt = 1 / 60) {
    if (!force || !Number.isFinite(dt) || dt <= 0) return;
    const f = vec3(force);
    this.applyImpulse([clampMag(f[0] * dt), clampMag(f[1] * dt), clampMag(f[2] * dt)]);
  }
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
    // In-place: runs twice per body per step, so no allocation on the happy
    // path. Public fields may be mutated to NaN/Infinity/huge values; any of
    // those would poison (or hang) the broadphase.
    for (const key of ['pos', 'vel', 'angVel']) {
      const a = this[key];
      if (!Array.isArray(a) || a.length < 3) { this[key] = vec3(a); continue; }
      for (let i = 0; i < 3; i++) a[i] = clampMag(finite(a[i], 0));
    }
    if (!Array.isArray(this.quat) || this.quat.length < 4
      || !Number.isFinite(this.quat[0]) || !Number.isFinite(this.quat[1])
      || !Number.isFinite(this.quat[2]) || !Number.isFinite(this.quat[3])
      || Math.hypot(this.quat[0], this.quat[1], this.quat[2], this.quat[3]) < 1e-9) this.quat = [0, 0, 0, 1];
    this.radius = Math.min(1e6, Math.max(0.001, finite(this.radius, 0.5)));
    if (!Array.isArray(this.half) || this.half.length < 3) this.half = [0.5, 0.5, 0.5];
    for (let i = 0; i < 3; i++) this.half[i] = Math.min(1e6, Math.max(0.001, Math.abs(finite(this.half[i], 0.5))));
    this.height = Math.min(2e6, Math.max(this.radius * 2, finite(this.height, this.radius * 2 + 1)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.mass = Math.min(1e9, Math.max(0.0001, finite(this.mass, 1)));
    if (typeof this.onCollide !== 'function') this.onCollide = null;
    if (typeof this.onTriggerEnter !== 'function') this.onTriggerEnter = null;
    if (typeof this.onTriggerExit !== 'function') this.onTriggerExit = null;
    if (!(this._touching instanceof Set)) this._touching = new Set();
    this.invMass = this.dynamic ? 1 / this.mass : 0; // tracks dynamic/mass edits
    this.restitution = clamp(finite(this.restitution, 0.35), 0, 1);
    this.friction = clamp(finite(this.friction, 0.55), 0, 2);
    this.linearDamping = clamp(finite(this.linearDamping, 0.02), 0, 1);
    this.angularDamping = clamp(finite(this.angularDamping, 0.12), 0, 1);
    this.layer = layerBits(this.layer, 1);
    this.mask = layerBits(this.mask, ALL_LAYERS);
    // A mutated shape would fall through _penetration as a capsule while
    // aabb treated it as a box; a mutated sleep threshold would disable
    // sleeping (NaN comparisons) instead of falling back to the world's.
    if (this.shape !== 'box' && this.shape !== 'capsule' && this.shape !== 'sphere') this.shape = 'sphere';
    this.sleepSpeed = Number.isFinite(this.sleepSpeed) && this.sleepSpeed >= 0 ? this.sleepSpeed : null;
    this.sleepTime = Number.isFinite(this.sleepTime) && this.sleepTime >= 0 ? this.sleepTime : null;
    if (!this.dynamic) this.sleeping = false;
  }
}

export class PhysicsWorld {
  constructor(opts = {}) {
    opts = opts && typeof opts === 'object' ? opts : {};
    // gravity: array as-is, a number is a downward magnitude, else default.
    this.gravity = Array.isArray(opts.gravity)
      ? vec3(opts.gravity, [0, GRAV, 0])
      : Number.isFinite(opts.gravity) ? [0, -Math.abs(opts.gravity), 0] : [0, GRAV, 0];
    this.bodies = [];
    this.events = [];
    this.iterations = Math.round(clamp(finite(opts.iterations, 4), 1, 12));
    this.cellSize = Math.min(1e6, Math.max(0.5, finite(opts.cellSize, 5)));
    this.allowSleep = opts.allowSleep !== false;
    this.sleepSpeed = Math.max(0, finite(opts.sleepSpeed, 0.03)); // m/s
    this.sleepTime = Math.max(0, finite(opts.sleepTime, 0.6)); // seconds below sleepSpeed
    this.sleepWakeSpeed = Math.max(0, finite(opts.sleepWakeSpeed, 0.3)); // impact speed that wakes
    this._grid = new Map();
    this._pairs = [];
    this._pairPool = []; // reused [a, b] arrays, one per broadphase pair slot
    this._cellPool = []; // reused grid cell arrays
    this._contactKeys = new Set();
    this._eventKeys = null; // collide-event dedup across substeps of one step()
  }
  add(opts) {
    const b = opts instanceof Body ? opts : new Body(opts);
    try { b._removed = false; } catch { /* frozen body */ }
    if (!this.bodies.includes(b)) this.bodies.push(b);
    return b;
  }
  addBody(opts) { return this.add(opts); }
  remove(body) {
    // Accepts a Body or a user id (first match).
    const target = body instanceof Body ? body : this.bodies.find((b) => b.id === body);
    if (!target) return false;
    const i = this.bodies.indexOf(target);
    if (i >= 0) this.bodies.splice(i, 1);
    // A body removed from inside a collide/trigger callback must not keep
    // receiving solver corrections from the pairs already gathered.
    try { target._removed = true; } catch { /* frozen body */ }
    for (const o of this.bodies) {
      if (o._touching?.delete(target._uid) && o.isTrigger && o.onTriggerExit) safeCall(o.onTriggerExit, target, o);
    }
    if (target.isTrigger && target.onTriggerExit) {
      for (const uid of target._touching) {
        const other = this.bodies.find((o) => o._uid === uid);
        if (other) safeCall(target.onTriggerExit, other, target);
      }
    }
    target._touching?.clear();
    return i >= 0;
  }
  clear() {
    for (const b of [...this.bodies]) this.remove(b);
    if (Array.isArray(this.events)) this.events.length = 0;
    if (Array.isArray(this._pairs)) this._pairs.length = 0;
  }
  step(dt) {
    dt = clamp(finite(dt, 1 / 60), 0, 1 / 20);
    if (dt <= 0) return;
    // Anti-tunnelling: a body moving farther than twice its smallest
    // half-extent in one step can jump clean through a thin floor/wall
    // (the overlap interval along its path is at least that wide, and
    // discrete narrowphase never sees a crossing with no sample inside it).
    // Split only such steps, so normal trajectories are bit-identical;
    // the cap bounds the cost of absurd speeds.
    let sub = 1;
    if (Array.isArray(this.bodies)) {
      const g = vec3(this.gravity, [0, GRAV, 0]);
      const gMag = len3(g);
      for (const b of this.bodies) {
        if (!b || !b.dynamic || b.sleeping || typeof b._sanitize !== 'function') continue;
        b._sanitize();
        extentsInto(b, _ext);
        const minExtent = Math.min(_ext[0], _ext[1], _ext[2]);
        const disp = (len3(b.vel) + gMag * dt) * dt;
        if (minExtent > 0 && disp > 2 * minExtent) {
          sub = Math.max(sub, Math.min(MAX_SUBSTEPS, Math.ceil(disp / (2 * minExtent))));
        }
      }
    }
    if (sub <= 1) { this._stepOnce(dt); return; }
    this._eventKeys = new Set();
    try {
      const h = dt / sub;
      for (let i = 0; i < sub; i++) this._stepOnce(h);
    } finally { this._eventKeys = null; }
  }
  _stepOnce(dt) {
    this.iterations = Math.round(clamp(finite(this.iterations, 4), 1, 12));
    this.cellSize = Math.min(1e6, Math.max(0.5, finite(this.cellSize, 5)));
    this.sleepSpeed = Math.max(0, finite(this.sleepSpeed, 0.03));
    this.sleepTime = Math.max(0, finite(this.sleepTime, 0.6));
    this.sleepWakeSpeed = Math.max(0, finite(this.sleepWakeSpeed, 0.3));
    if (!Array.isArray(this.bodies)) this.bodies = [];
    if (!Array.isArray(this.events)) this.events = [];
    const g = vec3(this.gravity, [0, GRAV, 0]);
    this.gravity = g;
    for (const b of this.bodies) {
      b._sanitize();
      if (!b.dynamic) continue;
      if (b.sleeping) {
        // Wake if nothing underneath is supporting it any more (support
        // removed, slid away, or filtered out by layers). A neighbour beside
        // or above the body does not count as support. Gravity that is not
        // predominantly downward (sideways/up, e.g. mutated after the body
        // fell asleep) cannot be rested against either: wake. Zero gravity
        // leaves it asleep.
        if (Math.hypot(g[0], g[2]) > -g[1]) { b.wake(); }
        else {
        extentsInto(b, _ext);
        const loX = b.pos[0] - _ext[0], hiX = b.pos[0] + _ext[0];
        const loY = b.pos[1] - _ext[1];
        const loZ = b.pos[2] - _ext[2], hiZ = b.pos[2] + _ext[2];
        const supported = this.bodies.some((o) => {
          if (o === b || o.isTrigger || !canCollide(b, o)) return false;
          extentsInto(o, _ext);
          const oTop = o.pos[1] + _ext[1];
          return oTop >= loY - 0.1 && oTop <= loY + 0.05
            && o.pos[0] - _ext[0] <= hiX - 0.01 && o.pos[0] + _ext[0] >= loX + 0.01
            && o.pos[2] - _ext[2] <= hiZ - 0.01 && o.pos[2] + _ext[2] >= loZ + 0.01;
        });
        if (supported) continue;
        b.wake();
        }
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
      for (const uid of [...b._touching]) {
        const key = pairKey(b._uid, uid);
        if (this._contactKeys.has(key)) continue;
        b._touching.delete(uid);
        if (b.isTrigger && b.onTriggerExit) {
          const other = this.bodies.find((o) => o._uid === uid);
          if (other) safeCall(b.onTriggerExit, other, b);
        }
      }
    }
    for (const b of this.bodies) {
      b._sanitize();
      if (!b.dynamic || b.sleeping) continue;
      const speedLimit = b.sleepSpeed ?? this.sleepSpeed;
      const v2 = dot(b.vel, b.vel);
      const w2 = dot(b.angVel, b.angVel);
      if (v2 < speedLimit * speedLimit && w2 < 0.01 && this.allowSleep && b.canSleep) {
        b.sleepTimer += dt;
        if (b.sleepTimer > (b.sleepTime ?? this.sleepTime)) {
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
    // Recycle last step's cell/pair arrays instead of allocating per step.
    const cellPool = this._cellPool || (this._cellPool = []);
    for (const cell of this._grid.values()) { cell.length = 0; cellPool.push(cell); }
    this._grid.clear();
    if (!Array.isArray(this._pairs)) this._pairs = [];
    this._pairs.length = 0;
    const pairPool = this._pairPool || (this._pairPool = []);
    const seen = new Set();
    const large = []; // bodies spanning too many cells pair against everything
    const consider = (x, y) => {
      if (x === y || (!x.dynamic && !y.dynamic && !x.isTrigger && !y.isTrigger) || !canCollide(x, y)) return;
      // A sleeping body resting on a static/sleeping body needs no solver
      // work (and must not emit a collide event every step). Triggers are
      // exempt so enter/exit bookkeeping stays exact.
      if (!x.isTrigger && !y.isTrigger
        && ((x.sleeping && (!y.dynamic || y.sleeping)) || (y.sleeping && (!x.dynamic || x.sleeping)))) return;
      const p = x._uid < y._uid ? x : y;
      const q = p === x ? y : x;
      const pk = pairKey(p._uid, q._uid);
      if (seen.has(pk)) return;
      seen.add(pk);
      let pair = pairPool[this._pairs.length];
      if (!pair) pair = pairPool[this._pairs.length] = [p, q];
      else { pair[0] = p; pair[1] = q; }
      this._pairs.push(pair);
    };
    for (const b of this.bodies) {
      extentsInto(b, _ext);
      const x0 = Math.floor((b.pos[0] - _ext[0]) / cs), x1 = Math.floor((b.pos[0] + _ext[0]) / cs);
      const y0 = Math.floor((b.pos[1] - _ext[1]) / cs), y1 = Math.floor((b.pos[1] + _ext[1]) / cs);
      const z0 = Math.floor((b.pos[2] - _ext[2]) / cs), z1 = Math.floor((b.pos[2] + _ext[2]) / cs);
      // A floor/wall AABB can span millions of cells; never iterate those.
      // Cell coords past ~2^31 are unsafe too: at huge magnitudes x++ stops
      // changing x, which would loop forever.
      if (Math.abs(x0) > 1e9 || Math.abs(x1) > 1e9 || Math.abs(y0) > 1e9 || Math.abs(y1) > 1e9
        || Math.abs(z0) > 1e9 || Math.abs(z1) > 1e9
        || (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 512) { large.push(b); continue; }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
        let cell = this._grid.get(key);
        if (!cell) { cell = cellPool.pop() || []; this._grid.set(key, cell); }
        for (const other of cell) consider(other, b);
        cell.push(b);
      }
    }
    for (const b of large) for (const other of this.bodies) consider(b, other);
  }
  // Returns {n, pen} with n pointing a -> b, or null when separated.
  _penetration(a, b) {
    // Invalid (mutated) shapes read as spheres everywhere, matching aabb.
    const sa = a.shape === 'box' || a.shape === 'capsule' ? a.shape : 'sphere';
    const sb = b.shape === 'box' || b.shape === 'capsule' ? b.shape : 'sphere';
    if (sa === 'sphere' && sb === 'sphere') {
      const d = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
      const dist = len3(d), r = a.radius + b.radius;
      if (dist >= r) return null;
      if (dist < 1e-9) return { n: [0, 1, 0], pen: r };
      return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: r - dist };
    }
    if (sa === 'box' && sb === 'box') {
      const overlap = [0, 1, 2].map((i) =>
        Math.min(a.pos[i] + a.half[i], b.pos[i] + b.half[i])
        - Math.max(a.pos[i] - a.half[i], b.pos[i] - b.half[i]));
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
    if (a._removed || b._removed) return; // removed by an earlier callback
    const hit = this._penetration(a, b);
    if (!hit || !(hit.pen > 0)) return;
    this._contact(a, b, hit.n, hit.pen);
  }
  _contact(a, b, n, pen) {
    const key = pairKey(a._uid, b._uid);
    // Events/callbacks fire once per step() even when anti-tunnelling
    // substeps split it; _contactKeys still tracks per-substep contact for
    // trigger-exit sweeping.
    const firstThisStep = !(this._eventKeys || this._contactKeys).has(key);
    this._contactKeys.add(key);
    if (this._eventKeys) this._eventKeys.add(key);
    if (a.isTrigger || b.isTrigger) {
      // Both bodies may be triggers; each gets its own enter callback.
      for (const [trig, other] of [[a, b], [b, a]]) {
        if (!trig.isTrigger) continue;
        if (!trig._touching.has(other._uid)) {
          trig._touching.add(other._uid);
          safeCall(trig.onTriggerEnter, other, trig);
        }
        if (!other.isTrigger) other._touching.add(trig._uid); // trigger other's own pass fires its enter
      }
      if (firstThisStep) {
        const trig = a.isTrigger ? a : b;
        if (this.events.length < 4096) this.events.push({ type: 'trigger', trigger: trig, other: trig === a ? b : a });
      }
      return;
    }
    a._touching.add(b._uid);
    b._touching.add(a._uid);
    const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
    const vn = dot(rv, n);
    // A hard impact wakes sleepers; a gentle touch treats a sleeping body
    // as static instead of shoving it positionally while it stays asleep.
    if (vn < -this.sleepWakeSpeed) { a.wake(); b.wake(); }
    const invA = a.sleeping ? 0 : a.invMass;
    const invB = b.sleeping ? 0 : b.invMass;
    const invSum = invA + invB;
    if (invSum <= 0) return;
    const corr = Math.max(pen - 0.0005, 0) * 0.85 / invSum;
    if (invA > 0) { a.pos[0] -= n[0] * corr * invA; a.pos[1] -= n[1] * corr * invA; a.pos[2] -= n[2] * corr * invA; }
    if (invB > 0) { b.pos[0] += n[0] * corr * invB; b.pos[1] += n[1] * corr * invB; b.pos[2] += n[2] * corr * invB; }
    if (vn >= 0) {
      if (firstThisStep) {
        if (this.events.length < 4096) this.events.push({ type: 'collide', a, b, impulse: 0, normal: [...n], penetration: pen });
        safeCall(a.onCollide, b, 0);
        safeCall(b.onCollide, a, 0);
      }
      return;
    }
    // Restitution only above an impact-speed threshold, so resting contacts
    // settle (and sleep) instead of jittering.
    const e = -vn > 1 ? Math.min(a.restitution, b.restitution) : 0;
    const j = -(1 + e) * vn / invSum;
    const imp = [n[0] * j, n[1] * j, n[2] * j];
    a.vel[0] -= imp[0] * invA; a.vel[1] -= imp[1] * invA; a.vel[2] -= imp[2] * invA;
    b.vel[0] += imp[0] * invB; b.vel[1] += imp[1] * invB; b.vel[2] += imp[2] * invB;
    if (invA > 0) a.sleeping = false;
    if (invB > 0) b.sleeping = false;
    const t = [rv[0] - vn * n[0], rv[1] - vn * n[1], rv[2] - vn * n[2]];
    const tl = len3(t);
    if (tl > 1e-5) {
      const tx = t[0] / tl, ty = t[1] / tl, tz = t[2] / tl;
      const jt = -(rv[0] * tx + rv[1] * ty + rv[2] * tz) / invSum;
      const mu = Math.sqrt(a.friction * b.friction);
      const fj = clamp(jt, -mu * j, mu * j);
      a.vel[0] -= tx * fj * invA; a.vel[1] -= ty * fj * invA; a.vel[2] -= tz * fj * invA;
      b.vel[0] += tx * fj * invB; b.vel[1] += ty * fj * invB; b.vel[2] += tz * fj * invB;
    }
    if (firstThisStep) {
      if (this.events.length < 4096) this.events.push({ type: 'collide', a, b, impulse: j, normal: [...n], penetration: pen });
      safeCall(a.onCollide, b, j);
      safeCall(b.onCollide, a, j);
    }
  }
  // opts: { mask (layers to hit, default all), includeTriggers (default
  // true, as before), filter(body) }.
  raycast(origin, dir, maxDist = 100, opts = {}) {
    const hits = this._raycastHits(origin, dir, maxDist, opts, true);
    return hits.length ? hits[0] : null;
  }
  raycastAll(origin, dir, maxDist = 100, opts = {}) {
    return this._raycastHits(origin, dir, maxDist, opts, false);
  }
  // Bodies overlapping a sphere (triggers included unless opts says no).
  overlapSphere(center, radius, opts = {}) {
    const c = vec3(center, [NaN, NaN, NaN]);
    const r = Math.min(1e8, finite(radius, NaN)); // past this every body overlaps anyway
    if (!c.every(Number.isFinite) || !(r >= 0)) return [];
    const mask = layerBits(opts?.mask, ALL_LAYERS);
    const probe = { shape: 'sphere', pos: c, radius: r, halfHeight: 0, half: [r, r, r] };
    const filter = typeof opts?.filter === 'function' ? opts.filter : null;
    return (Array.isArray(this.bodies) ? this.bodies : []).filter((b) => queryableBody(b) && ((b.layer ?? 1) & mask) !== 0
      && (opts?.includeTriggers !== false || !b.isTrigger)
      && (!filter || safeFilter(filter, b))
      && this._penetration(probe, b) !== null);
  }
  _raycastHits(origin, dir, maxDist = 100, opts = {}, nearestOnly = true) {
    // A NaN component must not silently become 0 and raycast from elsewhere.
    if (!finiteVecInput(origin) || !finiteVecInput(dir)) return [];
    const o = vec3(origin);
    const raw = vec3(dir);
    const dl = len3(raw);
    if (dl < 1e-12) return [];
    const d = [raw[0] / dl, raw[1] / dl, raw[2] / dl];
    const limit = Math.max(0, finite(maxDist, 100));
    const mask = layerBits(opts?.mask, ALL_LAYERS);
    const hits = [];
    const byBody = new Map();
    const consider = (body, t, n) => {
      if (t === null || !Number.isFinite(t) || t < 0 || t > limit) return;
      const hit = {
        body,
        point: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t],
        normal: n,
        distance: t,
      };
      if (nearestOnly) { if (!hits.length || t < hits[0].distance) hits[0] = hit; }
      else if (!byBody.has(body) || t < byBody.get(body).distance) byBody.set(body, hit);
    };
    for (const b of Array.isArray(this.bodies) ? this.bodies : []) {
      if (!queryableBody(b)) continue;
      if (((b.layer ?? 1) & mask) === 0) continue;
      if (opts?.includeTriggers === false && b.isTrigger) continue;
      if (typeof opts?.filter === 'function' && !safeFilter(opts.filter, b)) continue;
      const shape = shapeOfBody(b);
      if (shape === 'sphere') {
        const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
        const bq = dot(oc, d);
        const cq = dot(oc, oc) - b.radius ** 2;
        const disc = bq * bq - cq;
        if (disc < 0) continue;
        let t = -bq - Math.sqrt(disc);
        if (t < 0) t = -bq + Math.sqrt(disc);
        if (t < 0) continue;
        const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        consider(b, t, b.radius > 0
          ? [(p[0] - b.pos[0]) / b.radius, (p[1] - b.pos[1]) / b.radius, (p[2] - b.pos[2]) / b.radius]
          : [-d[0], -d[1], -d[2]]);
      } else if (shape === 'box') {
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
          consider(b, t, b.radius > 0
            ? [(p[0] - c[0]) / b.radius, (p[1] - c[1]) / b.radius, (p[2] - c[2]) / b.radius]
            : [-d[0], -d[1], -d[2]]);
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
              consider(b, t, b.radius > 0
                ? [(p[0] - b.pos[0]) / b.radius, 0, (p[2] - b.pos[2]) / b.radius]
                : [-d[0], 0, -d[2]]);
              break; // nearest cylinder root only
            }
          }
        }
      }
    }
    if (!nearestOnly) return [...byBody.values()].sort((x, y) => x.distance - y.distance);
    return hits;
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
    this.layer = layerBits(opts.layer ?? opts.collisionLayer, 1);
    this.mask = layerBits(opts.mask ?? opts.collisionMask, ALL_LAYERS);
    this.coyoteTime = clamp(finite(opts.coyoteTime, 0.1), 0, 1);
    this.jumpBufferTime = clamp(finite(opts.jumpBufferTime, 0.12), 0, 1);
    this._coyote = 0;
    this._jumpBuffer = 0;
    this._dashVel = [0, 0, 0];
    this._dashTime = 0;
    this._dashCooldown = 0;
  }
  get pos() { return this.position; }
  get vel() { return this.velocity; }
  get canDash() { return !(this._dashCooldown > 0); }
  get dashCooldownRemaining() { return Number.isFinite(this._dashCooldown) ? Math.max(0, this._dashCooldown) : 0; }
  get feetY() { return this.position[1] - this.height / 2; }
  teleport(position) {
    this.position = vec3(position, this.position);
    this.velocity = [0, 0, 0];
    this.grounded = false;
    this._coyote = 0;
    this._jumpBuffer = 0;
    return this;
  }
  _setInput(inputVec) {
    const v = vec3(inputVec);
    v[1] = 0;
    const l = len3(v);
    if (l > 1e-6) this._facing = [v[0] / l, 0, v[2] / l];
    if (l > 1) { v[0] /= l; v[2] /= l; }
    this._input = v;
  }
  // inputVec: desired move direction (y ignored, magnitude clamped to 1).
  // With dt, advances one step; without dt, just stores the input.
  move(inputVec, dt) {
    this._setInput(inputVec);
    if (dt != null) this.update(dt);
    return this;
  }
  // Succeeds on the ground or within coyote time; otherwise the press is
  // buffered briefly and fires on landing (returns false until it does).
  jump() {
    if (!Number.isFinite(this._coyote)) this._coyote = 0;
    if (!Number.isFinite(this.jumpSpeed)) this.jumpSpeed = 8;
    if (!Array.isArray(this.velocity)) this.velocity = vec3(this.velocity);
    if (this.grounded || this._coyote > 0) {
      this.velocity[1] = this.jumpSpeed;
      this.grounded = false;
      this._coyote = 0;
      this._jumpBuffer = 0;
      return true;
    }
    this._jumpBuffer = clamp(finite(this.jumpBufferTime, 0.12), 0, 1);
    return false;
  }
  // Fast horizontal burst. power = dash speed (units/s); dir defaults to the
  // current facing. Returns false while on cooldown.
  dash(dir, power) {
    if (!Number.isFinite(this._dashCooldown) || this._dashCooldown < 0) this._dashCooldown = 0;
    if (this._dashCooldown > 0) return false;
    this._facing = vec3(this._facing, [0, 0, -1]);
    let v = dir ? vec3(dir) : [...this._facing];
    v[1] = 0;
    let l = len3(v);
    if (l < 1e-9) { v = [...this._facing]; l = len3(v) || 1; }
    const p = clamp(finite(power, this.dashSpeed), 0, 60);
    this._dashVel = [(v[0] / l) * p, 0, (v[2] / l) * p];
    this._facing = [v[0] / l, 0, v[2] / l];
    this._dashTime = clamp(finite(this.dashDuration, 0.18), 0.01, 2);
    this._dashCooldown = Math.max(0, finite(this.dashCooldown, 0.6));
    if (!Array.isArray(this.velocity)) this.velocity = vec3(this.velocity);
    this.velocity[0] = this._dashVel[0];
    this.velocity[2] = this._dashVel[2];
    return true;
  }
  update(dt, input) {
    if (input !== undefined) {
      const v = Array.isArray(input) ? input
        : Array.isArray(input?.move) ? input.move
        : Array.isArray(input?.axis) ? [input.axis[0], 0, input.axis[1]]
        : [finite(input?.x, 0), 0, finite(input?.z, 0)];
      this._setInput(v);
      if (input?.jump) this.jump();
    }
    dt = clamp(finite(dt, 1 / 60), 0, 0.25);
    // Public fields may have been mutated to NaN/huge values.
    this.radius = Math.min(1e4, Math.max(0.01, finite(this.radius, 0.35)));
    this.height = Math.min(2e4, Math.max(this.radius * 2, finite(this.height, 1.8)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.speed = Math.min(1e4, Math.max(0, finite(this.speed, 6)));
    this.jumpSpeed = Math.min(1e4, Math.max(0, finite(this.jumpSpeed, 8)));
    this.gravity = clamp(finite(this.gravity, GRAV), -1e4, 1e4);
    this.stepHeight = Math.min(1e4, Math.max(0, finite(this.stepHeight, 0.45)));
    this.dashSpeed = Math.min(1e4, Math.max(0, finite(this.dashSpeed, 14)));
    this.dashDuration = clamp(finite(this.dashDuration, 0.18), 0.01, 2);
    this.dashCooldown = Math.max(0, finite(this.dashCooldown, 0.6));
    this.coyoteTime = clamp(finite(this.coyoteTime, 0.1), 0, 1);
    this.jumpBufferTime = clamp(finite(this.jumpBufferTime, 0.12), 0, 1);
    // Internal state mutated to NaN must not teleport the character (NaN
    // input -> NaN velocity -> position reset) or wedge dash/coyote forever.
    this._setInput(this._input);
    this._dashVel = vec3(this._dashVel);
    for (const k of ['_dashTime', '_dashCooldown', '_coyote', '_jumpBuffer']) {
      if (!Number.isFinite(this[k]) || this[k] < 0) this[k] = 0;
    }
    this.position = vec3(this.position, [0, this.height / 2, 0]);
    this.velocity = vec3(this.velocity);
    if (dt <= 0) return this;
    // Substep so no substep moves more than half a radius: no floor/wall
    // tunnelling even at dash speed with a large frame dt. The cap only
    // binds for absurd speed/radius/dt combinations (bounded cost).
    const speedNow = Math.max(len3(this.velocity), this._dashTime > 0 ? len3(this._dashVel) : 0, this.speed);
    const sub = Math.round(clamp(Math.ceil((speedNow * dt) / (this.radius * 0.5)), 1, 512));
    const h = dt / sub;
    const obstacles = this._obstacles(); // once per update, not per substep
    for (let i = 0; i < sub; i++) this._substep(h, obstacles);
    if (this.grounded) {
      this._coyote = this.coyoteTime;
      if (this._jumpBuffer > 0) this.jump();
    } else {
      this._coyote = Math.max(0, this._coyote - dt);
      this._jumpBuffer = Math.max(0, this._jumpBuffer - dt);
    }
    this.position = vec3(this.position, [0, this.height / 2, 0]);
    this.velocity = vec3(this.velocity);
    return this;
  }
  _obstacles() {
    const out = this._obstacleScratch || (this._obstacleScratch = []);
    out.length = 0;
    if (!Array.isArray(this.world?.bodies)) return out;
    for (const b of this.world.bodies) {
      if (queryableBody(b) && !b.dynamic && !b.isTrigger && canCollide(this, b)) out.push(b);
    }
    return out;
  }
  // Penetration of this capsule vs one obstacle; normal points obstacle -> character.
  _penVs(ob) {
    const shape = shapeOfBody(ob);
    if (shape === 'box') return capsuleBoxPen(this.position, this.halfHeight, this.radius, ob);
    if (shape === 'sphere') {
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
  _substep(h, obstacles = this._obstacles()) {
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
    // Terminal velocity both ways: upward gravity otherwise accelerates
    // without bound (the downward cap alone assumed gravity points down).
    this.velocity[1] = clamp(this.velocity[1] + this.gravity * h, -50, Math.max(50, this.jumpSpeed));
    this.position[0] += this.velocity[0] * h;
    this.position[1] += this.velocity[1] * h;
    this.position[2] += this.velocity[2] * h;
    this.grounded = false;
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
  raycast: (world, o, d, m, opts) => world.raycast(o, d, m, opts),
  canCollide,
};
