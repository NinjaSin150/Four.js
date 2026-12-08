// Four.js — combat layer: sphere/capsule/box hitboxes vs hurtboxes,
// per-activation hit
// registry, teams, damage/knockback events, hit-stop + camera shake.
//
// Works against the Rig contract (src/rig.js): rig.hitboxes / rig.hurtboxes
// are arrays of { bone, boneIndex, radius, offset, active, position:[x,y,z],
// kind:'hit'|'hurt', name }, positions refreshed by rig.update(). Plain
// objects with the same shape work too (tests, headless sims, AI agents).
//
//   const combat = new CombatSystem();
//   attachFighterBoxes(rigA); attachFighterBoxes(rigB);
//   combat.register({ id: 'p1', rig: rigA, team: 0, onHit: (e) => {...} });
//   combat.register({ id: 'p2', rig: rigB, team: 1 });
//   setHitboxActive(rigA, 'HandR', true);          // punch goes live
//   const events = combat.update(dt);              // [{attacker, defender,
//                                                  //   hitbox, hurtbox, point,
//                                                  //   damage, knockback, ...}]
//
// A hitbox can hit each defender only once per activation (re-activating it
// re-arms it), unless hitbox.cooldown (seconds) is set, in which case it may
// re-hit the same defender after that interval while still active.

const finite = (v, d) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Warn, never throw — and never spam the same warning every frame.
const _warned = new Set();
function warn(msg) {
  if (_warned.has(msg) || typeof console === 'undefined') return;
  if (_warned.size > 64) _warned.clear();
  _warned.add(msg);
  console.warn(`Four.js Combat: ${msg}`);
}

function centerOf(box) {
  const p = box && (box.position || box.pos || box.center);
  if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) return null;
  return clampVec(p);
}
// Finite-but-huge coordinates overflow midpoint/distance math to Infinity;
// clamp to the same magnitude rig/physics positions live in. Returns the
// original array untouched on the normal path (no per-frame allocation).
function clampVec(p) {
  if (Math.abs(p[0]) <= 1e7 && Math.abs(p[1]) <= 1e7 && Math.abs(p[2]) <= 1e7) return p;
  return [clamp(p[0], -1e7, 1e7), clamp(p[1], -1e7, 1e7), clamp(p[2], -1e7, 1e7)];
}
function radiusOf(box) {
  const r = box && (box.radius ?? box.r);
  return Number.isFinite(r) && r >= 0 ? Math.min(r, 1e6) : null;
}

/** Sphere-sphere overlap test for two boxes ({position:[x,y,z], radius}). */
export function sphereHit(a, b) {
  const pa = centerOf(a), pb = centerOf(b);
  const ra = radiusOf(a), rb = radiusOf(b);
  if (!pa || !pb || ra === null || rb === null) {
    warn('sphereHit needs {position:[x,y,z], radius} on both spheres; returning false.');
    return false;
  }
  return Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) <= ra + rb;
}

// Internal overlap with no warning (update loop runs every frame).
// Squared comparison: coordinates/radii are clamped by shapeOf, so the
// squares cannot overflow, and this avoids a hypot per pair.
function overlaps(pa, ra, pb, rb) {
  const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
  const r = ra + rb;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

// ---------- Shapes: sphere (default), capsule, box (OBB) ----------
// A box opts into a shape via fields Rig._attachBox writes (plain objects
// may set them directly):
//   capsule: shape:'capsule', position + positionB = segment ends, radius
//   box:     shape:'box', position = center, halfExtents (or
//            worldHalfExtents), axes = 3 orthonormal world axes (identity
//            when omitted). radius, when present, is the bounding sphere.
const isVec = (v) => !!v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const IDENTITY_AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function shapeOf(box) {
  const c = centerOf(box);
  if (!c) return null;
  const shape = typeof box.shape === 'string' ? box.shape.toLowerCase() : 'sphere';
  if (shape === 'capsule') {
    const rawB = box.positionB || box.end || box.b;
    const b = isVec(rawB) ? clampVec(rawB) : rawB;
    const r = radiusOf(box);
    if (isVec(b) && r !== null) {
      const mid = [(c[0] + b[0]) / 2, (c[1] + b[1]) / 2, (c[2] + b[2]) / 2];
      const halfLen = Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]) / 2;
      return { kind: 'capsule', c, a: c, b, r, boundC: mid, boundR: halfLen + r };
    }
  } else if (shape === 'box' || shape === 'obb') {
    let half = box.worldHalfExtents || box.halfExtents;
    if (!isVec(half) && isVec(box.size)) half = [box.size[0] / 2, box.size[1] / 2, box.size[2] / 2];
    if (isVec(half) && half[0] >= 0 && half[1] >= 0 && half[2] >= 0) {
      half = [Math.min(half[0], 1e6), Math.min(half[1], 1e6), Math.min(half[2], 1e6)];
      let axes = IDENTITY_AXES;
      if (Array.isArray(box.axes) && box.axes.length >= 3 &&
        isVec(box.axes[0]) && isVec(box.axes[1]) && isVec(box.axes[2])) {
        axes = box.axes.slice(0, 3).map((ax, i) => {
          // Scale first: hypot(1e308, ...) is Infinity and ax/Infinity
          // silently collapsed the axis to the zero vector.
          const m = Math.max(Math.abs(ax[0]), Math.abs(ax[1]), Math.abs(ax[2]));
          if (!(m > 1e-9)) return IDENTITY_AXES[i];
          const sx = ax[0] / m, sy = ax[1] / m, sz = ax[2] / m;
          const l = Math.hypot(sx, sy, sz);
          return [sx / l, sy / l, sz / l];
        });
      }
      const boundR = Math.hypot(half[0], half[1], half[2]);
      return { kind: 'box', c, r: 0, half, axes, boundC: c, boundR };
    }
  }
  const r = radiusOf(box);
  if (r === null) return null;
  return { kind: 'sphere', c, r, boundC: c, boundR: r };
}

function closestOnSegment(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const len2 = abx * abx + aby * aby + abz * abz;
  let t = len2 > 0 ? ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2 : 0;
  t = clamp(t, 0, 1);
  return [a[0] + abx * t, a[1] + aby * t, a[2] + abz * t];
}

/** Closest points between two segments (standard analytic solve). */
function segSegClosest(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a <= 1e-12 && e <= 1e-12) return [[...p1], [...p2]];
  if (a <= 1e-12) {
    t = clamp(f / e, 0, 1);
  } else {
    const c = dot(d1, r);
    if (e <= 1e-12) {
      s = clamp(-c / a, 0, 1);
    } else {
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

/** Closest point on/in an OBB to p. */
function pointBoxClosest(p, box) {
  const d = [p[0] - box.c[0], p[1] - box.c[1], p[2] - box.c[2]];
  const out = [...box.c];
  for (let i = 0; i < 3; i++) {
    const ax = box.axes[i];
    const local = clamp(d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2], -box.half[i], box.half[i]);
    out[0] += ax[0] * local; out[1] += ax[1] * local; out[2] += ax[2] * local;
  }
  return out;
}

/** OBB vs OBB separating-axis test (15 axes). */
function boxBoxOverlap(A, B) {
  const d = [B.c[0] - A.c[0], B.c[1] - A.c[1], B.c[2] - A.c[2]];
  const projR = (S, axis) =>
    S.half[0] * Math.abs(S.axes[0][0] * axis[0] + S.axes[0][1] * axis[1] + S.axes[0][2] * axis[2]) +
    S.half[1] * Math.abs(S.axes[1][0] * axis[0] + S.axes[1][1] * axis[1] + S.axes[1][2] * axis[2]) +
    S.half[2] * Math.abs(S.axes[2][0] * axis[0] + S.axes[2][1] * axis[1] + S.axes[2][2] * axis[2]);
  const separated = (axis) => {
    const len = Math.hypot(axis[0], axis[1], axis[2]);
    if (len < 1e-9) return false; // parallel axes: no info from this axis
    const u = [axis[0] / len, axis[1] / len, axis[2] / len];
    return Math.abs(d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) > projR(A, u) + projR(B, u);
  };
  for (let i = 0; i < 3; i++) if (separated(A.axes[i]) || separated(B.axes[i])) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const u = A.axes[i], v = B.axes[j];
    if (separated([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]])) return false;
  }
  return true;
}

/**
 * Closest points between two shapes. Returns { pa, pb, dist, overlap }
 * where overlap accounts for sphere/capsule radii (box radius is 0).
 */
function shapeClosest(A, B) {
  let pa, pb;
  if (A.kind === 'box' && B.kind === 'box') {
    const hit = boxBoxOverlap(A, B);
    return { pa: A.c, pb: B.c, dist: hit ? 0 : Infinity, overlap: hit };
  } else if (A.kind === 'box' || B.kind === 'box') {
    const box = A.kind === 'box' ? A : B;
    const other = A.kind === 'box' ? B : A;
    let pOther;
    if (other.kind === 'capsule') {
      // Distance from a segment to a convex box is convex in t: ternary
      // search converges to the closest segment point.
      const at = (t) => [
        other.a[0] + (other.b[0] - other.a[0]) * t,
        other.a[1] + (other.b[1] - other.a[1]) * t,
        other.a[2] + (other.b[2] - other.a[2]) * t,
      ];
      const distAt = (t) => {
        const p = at(t), q = pointBoxClosest(p, box);
        return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      };
      let lo = 0, hi = 1;
      for (let i = 0; i < 32 && hi - lo > 1e-4; i++) {
        const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
        if (distAt(m1) < distAt(m2)) hi = m2; else lo = m1;
      }
      pOther = at((lo + hi) / 2);
    } else pOther = other.c;
    const pBox = pointBoxClosest(pOther, box);
    pa = A.kind === 'box' ? pBox : pOther;
    pb = A.kind === 'box' ? pOther : pBox;
  } else if (A.kind === 'capsule' && B.kind === 'capsule') {
    [pa, pb] = segSegClosest(A.a, A.b, B.a, B.b);
  } else if (A.kind === 'capsule') {
    pa = closestOnSegment(B.c, A.a, A.b); pb = B.c;
  } else if (B.kind === 'capsule') {
    pa = A.c; pb = closestOnSegment(A.c, B.a, B.b);
  } else {
    pa = A.c; pb = B.c;
  }
  const dist = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
  return { pa, pb, dist, overlap: dist <= A.r + B.r };
}

/** Overlap test for any hit/hurt box shapes (sphere, capsule, box). */
export function shapesOverlap(a, b) {
  const A = shapeOf(a || {}), B = shapeOf(b || {});
  if (!A || !B) {
    warn('shapesOverlap needs valid position/radius (or capsule/box fields) on both boxes; returning false.');
    return false;
  }
  if (!overlaps(A.boundC, A.boundR, B.boundC, B.boundR)) return false;
  return shapeClosest(A, B).overlap;
}

let NEXT_FIGHTER = 1;

export class CombatSystem {
  /**
   * opts: { defaultDamage=10, defaultKnockback, friendlyFire=false,
   *         hitCooldown=0 (seconds; 0 = once per activation), onHit }
   */
  constructor(opts = {}) {
    // Accept an Engine (documented quickstart form) as well as an opts object.
    if (opts && typeof opts === 'object' && (opts.scene || opts.spawn || opts.renderer)) {
      this.engine = opts; opts = {};
    }
    if (!opts || typeof opts !== 'object') { warn('CombatSystem opts must be an object; using defaults.'); opts = {}; }
    this.defaultDamage = Math.min(1e9, Math.max(0, finite(opts.defaultDamage, 10)));
    this.defaultKnockback = opts.defaultKnockback ?? null;
    this.friendlyFire = !!opts.friendlyFire;
    this.hitCooldown = Math.min(3600, Math.max(0, finite(opts.hitCooldown, 0)));
    this._onHitCb = typeof opts.onHit === 'function' ? opts.onHit : null;
    this.fighters = new Map(); // id -> fighter
    this._fighterSet = new Set(); // live-membership check during update()
    this._fighterList = null; // cached values array for update()
    this.time = 0;
    // hitbox object -> { wasActive, activation, seenStamp, hits: Map<defender, time> }
    this._state = new WeakMap();
  }

  /** Register {id, rig, team?, onHit?}. Returns the fighter, or null if invalid. */
  register(fighter) {
    if (!fighter || typeof fighter !== 'object') { warn('register(fighter) needs an object {id, rig, team?, onHit?}.'); return null; }
    if (!fighter.rig || typeof fighter.rig !== 'object') { warn(`fighter "${fighter.id ?? '?'}" has no rig; not registered.`); return null; }
    let id = fighter.id;
    if (id === undefined || id === null) {
      id = `fighter-${NEXT_FIGHTER++}`;
      warn(`fighter had no id; assigned "${id}".`);
      // A frozen fighter cannot take the id; register under it anyway.
      try { fighter.id = id; } catch { /* frozen fighter */ }
    }
    if (this.fighters.has(id)) warn(`fighter id "${id}" already registered; replacing it.`);
    if (fighter.onHit !== undefined && typeof fighter.onHit !== 'function') {
      warn(`fighter "${id}" onHit is not a function; ignoring it.`);
      fighter = { ...fighter, onHit: undefined };
    }
    const replaced = this.fighters.get(id);
    this.fighters.set(id, fighter);
    if (!(this._fighterSet instanceof Set)) this._fighterSet = new Set(this.fighters.values());
    else {
      this._fighterSet.add(fighter);
      // Same object may still be registered under another id.
      if (replaced && replaced !== fighter && ![...this.fighters.values()].includes(replaced)) {
        this._fighterSet.delete(replaced);
      }
    }
    this._fighterList = null;
    return fighter;
  }

  /** Alias matching the documented quickstart. */
  addFighter(fighter) { return this.register(fighter); }

  /**
   * combat.onHit(fn) registers the hit callback (documented form).
   * Internal dispatch also calls this.onHit(event); a function argument
   * registers, an event argument dispatches. Returns this / callback result.
   */
  onHit(arg) {
    if (typeof arg === 'function') { this._onHitCb = arg; return this; }
    if (this._onHitCb && arg && typeof arg === 'object') return this._onHitCb(arg);
    return undefined;
  }

  /** Remove a fighter by id (or by fighter object). Returns true if removed. */
  unregister(id) {
    const key = id && typeof id === 'object' ? id.id : id;
    const fighter = this.fighters.get(key);
    const removed = this.fighters.delete(key);
    if (removed) {
      this._fighterList = null;
      if (this._fighterSet instanceof Set && ![...this.fighters.values()].includes(fighter)) {
        this._fighterSet.delete(fighter);
      }
    }
    return removed;
  }

  getFighter(id) { return this.fighters.get(id) || null; }
  clear() {
    this.fighters.clear();
    if (this._fighterSet instanceof Set) this._fighterSet.clear();
    this._fighterList = null;
  }
  get size() { return this.fighters.size; }

  _hitboxState(hitbox) {
    let s = this._state.get(hitbox);
    if (!s) {
      s = { wasActive: false, activation: 0, seenStamp: hitbox._combatActivation || 0, hits: new Map() };
      this._state.set(hitbox, s);
    }
    return s;
  }

  /**
   * Advance combat by dt seconds. Returns an array of hit events:
   * { attacker, defender, hitbox, hurtbox, point:[x,y,z], damage, knockback,
   *   direction:[x,y,z], activation, time }
   * Never throws; malformed rigs/boxes are skipped with a one-time warning.
   */
  update(dt) {
    const events = [];
    try {
      const step = Math.min(10, Math.max(0, finite(dt, 0)));
      if (!Number.isFinite(dt)) warn('update(dt) got a non-finite dt; treating it as 0.');
      else if (dt < 0) warn('update(dt) got a negative dt; treating it as 0.');
      // Public fields mutated to NaN must not leak into events (NaN damage
      // turned defender.hp NaN; NaN cooldown re-hit every frame).
      this.defaultDamage = Math.min(1e9, Math.max(0, finite(this.defaultDamage, 10)));
      this.hitCooldown = Math.min(3600, Math.max(0, finite(this.hitCooldown, 0)));
      if (!Number.isFinite(this.time) || this.time < 0) this.time = 0;
      this.time += step;
      if (!(this._fighterSet instanceof Set) || this._fighterSet.size !== this.fighters.size) {
        this._fighterSet = new Set(this.fighters.values());
      }
      if (!this._fighterList || this._fighterList.length !== this.fighters.size) {
        this._fighterList = [...this.fighters.values()];
      }
      const fighters = this._fighterList;
      // Shape-parse each hurtbox once per update, not once per attacker.
      const hurtShapes = new Map();
      for (const f of fighters) {
        const list = [];
        const boxes = f.rig?.hurtboxes;
        if (Array.isArray(boxes)) {
          for (const hurtbox of boxes) {
            if (!hurtbox || typeof hurtbox !== 'object' || hurtbox.active === false) continue;
            const shape = shapeOf(hurtbox);
            if (shape) list.push({ hurtbox, shape });
            else warn(`hurtbox "${hurtbox.name ?? '?'}" has no valid position/radius; skipping.`);
          }
        } else if (boxes !== undefined) {
          warn(`fighter "${f.id}" rig.hurtboxes is not an array; skipping.`);
        }
        hurtShapes.set(f, list);
      }

      for (const attacker of fighters) {
        if (!this._fighterSet.has(attacker)) continue;
        const hitboxes = attacker.rig?.hitboxes;
        if (!Array.isArray(hitboxes)) {
          if (hitboxes !== undefined) warn(`fighter "${attacker.id}" rig.hitboxes is not an array; skipping.`);
          continue;
        }
        for (const hitbox of hitboxes) {
          if (!this._fighterSet.has(attacker)) break;
          if (!hitbox || typeof hitbox !== 'object') continue;
          const state = this._hitboxState(hitbox);
          // Explicit re-arm via setHitboxActive() bumps the stamp.
          const stamp = hitbox._combatActivation || 0;
          if (stamp !== state.seenStamp) { state.seenStamp = stamp; state.activation++; state.hits.clear(); }

          const active = hitbox.active !== false; // rigs always set it; plain objects may omit
          if (!active) { state.wasActive = false; continue; }
          if (!state.wasActive) { state.wasActive = true; state.activation++; state.hits.clear(); }

          const shapeA = shapeOf(hitbox);
          if (!shapeA) { warn(`hitbox "${hitbox.name ?? '?'}" has no valid position/radius; skipping.`); continue; }
          const hp = shapeA.c, hr = shapeA.r;
          const cooldown = Math.min(3600, Math.max(0, finite(hitbox.cooldown, this.hitCooldown)));

          for (const defender of fighters) {
            // An onHit callback may deactivate this hitbox or unregister a
            // fighter mid-update; neither may keep landing hits this frame.
            if (hitbox.active === false || !this._fighterSet.has(attacker)) break;
            if (!this._fighterSet.has(defender)) continue;
            if (defender === attacker || defender.rig === attacker.rig) continue;
            if (defender.id !== undefined && defender.id !== null && defender.id === attacker.id) continue;
            if (!this.friendlyFire
              && attacker.team !== undefined && attacker.team !== null
              && defender.team !== undefined && defender.team !== null
              && attacker.team === defender.team) continue;

            // Keyed by fighter object, not id: a frozen fighter registered
            // without an id has id===undefined, shared by every such fighter.
            const lastHit = state.hits.get(defender);
            if (lastHit !== undefined && (cooldown <= 0 || this.time - lastHit < cooldown)) continue;

            // One event per defender per activation: report the closest hurtbox.
            let best = null, bestD2 = Infinity, bestShape = null, bestClose = null;
            for (const { hurtbox, shape: shapeB } of hurtShapes.get(defender) || []) {
              if (!overlaps(shapeA.boundC, shapeA.boundR, shapeB.boundC, shapeB.boundR)) continue;
              const close = shapeClosest(shapeA, shapeB);
              if (!close.overlap) continue;
              const dx = hp[0] - shapeB.c[0], dy = hp[1] - shapeB.c[1], dz = hp[2] - shapeB.c[2];
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < bestD2) { best = hurtbox; bestD2 = d2; bestShape = shapeB; bestClose = close; }
            }
            if (!best) continue;

            state.hits.set(defender, this.time);
            const bestPos = bestShape.c, bestR = bestShape.r;
            let direction, point;
            if (shapeA.kind === 'sphere' && bestShape.kind === 'sphere') {
              const dist = Math.sqrt(bestD2);
              direction = dist > 1e-9
                ? [(bestPos[0] - hp[0]) / dist, (bestPos[1] - hp[1]) / dist, (bestPos[2] - hp[2]) / dist]
                : [1, 0, 0];
              // Contact point between the surfaces, weighted by radii.
              const t = hr + bestR > 0 ? hr / (hr + bestR) : 0.5;
              point = [
                hp[0] + (bestPos[0] - hp[0]) * t,
                hp[1] + (bestPos[1] - hp[1]) * t,
                hp[2] + (bestPos[2] - hp[2]) * t,
              ];
            } else {
              // Closest-points contact for capsule/box pairs.
              const { pa, pb } = bestClose;
              point = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2];
              let dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2];
              let dist = Math.hypot(dx, dy, dz);
              if (dist <= 1e-9) { // interpenetrating: fall back to center line
                dx = bestPos[0] - hp[0]; dy = bestPos[1] - hp[1]; dz = bestPos[2] - hp[2];
                dist = Math.hypot(dx, dy, dz);
              }
              direction = dist > 1e-9 ? [dx / dist, dy / dist, dz / dist] : [1, 0, 0];
            }
            const rawKb = hitbox.knockback ?? this.defaultKnockback;
            const event = {
              attacker,
              defender,
              hitbox,
              hurtbox: best,
              point,
              damage: Math.min(1e9, Math.max(0, finite(hitbox.damage, this.defaultDamage))),
              knockback: Array.isArray(rawKb) || ArrayBuffer.isView(rawKb)
                ? [clamp(finite(rawKb[0], 0), -1e6, 1e6), clamp(finite(rawKb[1], 0), -1e6, 1e6), clamp(finite(rawKb[2], 0), -1e6, 1e6)]
                : rawKb && typeof rawKb === 'object'
                  ? [clamp(finite(rawKb.x, 0), -1e6, 1e6), clamp(finite(rawKb.y, 0), -1e6, 1e6), clamp(finite(rawKb.z, 0), -1e6, 1e6)]
                  : clamp(finite(rawKb, 0), -1e6, 1e6),
              direction,
              activation: state.activation,
              time: this.time,
            };
            // A frozen defender must not lose the hit event itself.
            if (Number.isFinite(defender.hp)) {
              try { defender.hp = Math.max(0, defender.hp - event.damage); } catch { /* frozen defender */ }
            }
            events.push(event);
            if (typeof defender.onHit === 'function') {
              try { defender.onHit(event); } catch (err) { warn(`onHit callback threw (${err?.message || err}); combat continues.`); }
            }
            if (this._onHitCb) {
              try { this._onHitCb(event); } catch (err) { warn(`onHit callback threw (${err?.message || err}); combat continues.`); }
            }
          }
        }
      }
    } catch (err) {
      warn(`update() recovered from an unexpected error (${err?.message || err}).`);
    }
    return events;
  }
}

// ---------- Fighter box presets ----------

export const FIGHTER_PRESETS = {
  humanoid: {
    hurtboxes: [
      { bone: 'Head', name: 'Head', radius: 0.22, offset: [0, 0, 0] },
      { bone: 'Chest', name: 'Chest', radius: 0.32, offset: [0, 0, 0] },
      { bone: 'Hips', name: 'Hips', radius: 0.28, offset: [0, 0, 0] },
    ],
    hitboxes: [
      { bone: 'HandL', name: 'HandL', radius: 0.16, offset: [0, 0, 0], damage: 8, knockback: 3 },
      { bone: 'HandR', name: 'HandR', radius: 0.16, offset: [0, 0, 0], damage: 8, knockback: 3 },
      { bone: 'FootL', name: 'FootL', radius: 0.18, offset: [0, 0, 0], damage: 12, knockback: 5 },
      { bone: 'FootR', name: 'FootR', radius: 0.18, offset: [0, 0, 0], damage: 12, knockback: 5 },
    ],
  },
};

function attachOne(rig, kind, spec) {
  if (!spec || typeof spec !== 'object' || typeof spec.bone !== 'string') {
    warn(`fighter preset ${kind}box spec needs a bone name; skipping.`);
    return null;
  }
  const offset = isVec(spec.offset) ? [...spec.offset] : [0, 0, 0];
  const radius = Number.isFinite(spec.radius) && spec.radius > 0 ? spec.radius : (kind === 'hit' ? 0.2 : 0.25);
  const name = typeof spec.name === 'string' && spec.name ? spec.name : spec.bone;
  // Idempotent: re-attaching the same preset returns the existing boxes
  // (reset to their start active state) instead of stacking duplicates.
  const existingList = kind === 'hit' ? rig.hitboxes : rig.hurtboxes;
  if (Array.isArray(existingList)) {
    const existing = existingList.find((b) => b && b.name === name);
    if (existing) {
      try {
        if (spec.damage !== undefined) existing.damage = spec.damage;
        if (spec.knockback !== undefined) existing.knockback = spec.knockback;
        existing.active = kind === 'hurt';
      } catch { warn(`existing ${kind}box "${name}" is read-only; leaving it as-is.`); }
      return existing;
    }
  }
  const shapeOpts = {};
  for (const k of ['shape', 'offsetB', 'endOffset', 'axis', 'length', 'halfExtents', 'size', 'cooldown']) {
    if (spec[k] !== undefined) shapeOpts[k] = Array.isArray(spec[k]) ? [...spec[k]] : spec[k];
  }
  const attach = kind === 'hit' ? rig.attachHitbox : rig.attachHurtbox;
  let box = null;
  if (typeof attach === 'function') {
    try {
      box = attach.call(rig, spec.bone, {
        radius,
        offset,
        active: kind === 'hurt', // hurtboxes live, hitboxes start inactive
        name,
        ...shapeOpts,
      });
    } catch (err) {
      warn(`rig.attach${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}("${spec.bone}") threw (${err?.message || err}); skipping.`);
      return null;
    }
    if (!box) return null; // rig already warned about the invalid bone
  } else {
    // Plain-object rig fallback (no Rig class): keep the same box shape.
    let list;
    try {
      list = kind === 'hit' ? (rig.hitboxes ??= []) : (rig.hurtboxes ??= []);
    } catch {
      warn(`rig.${kind}boxes is read-only; cannot attach "${name}".`);
      return null;
    }
    if (!Array.isArray(list)) { warn(`rig.${kind}boxes is not an array; cannot attach "${name}".`); return null; }
    box = {
      bone: spec.bone, boneIndex: -1, radius, offset,
      active: kind === 'hurt', position: [...offset], kind, name,
      shape: typeof spec.shape === 'string' ? spec.shape.toLowerCase() : 'sphere',
    };
    if (box.shape === 'capsule') {
      box.offsetB = isVec(spec.offsetB ?? spec.endOffset) ? [...(spec.offsetB ?? spec.endOffset)] : [...offset];
      box.positionB = [...box.offsetB];
    } else if (box.shape === 'box' || box.shape === 'obb') {
      box.shape = 'box';
      const half = isVec(spec.halfExtents) ? spec.halfExtents
        : isVec(spec.size) ? spec.size.map((n) => n / 2) : [radius, radius, radius];
      box.halfExtents = half.map((n) => Math.abs(n));
      box.worldHalfExtents = [...box.halfExtents];
      box.axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      box.radius = Math.hypot(...box.halfExtents);
    }
    try { list.push(box); } catch {
      warn(`rig.${kind}boxes is read-only; cannot attach "${name}".`);
      return null;
    }
  }
  // The Rig contract does not promise to keep combat fields, so stamp them on.
  try {
    if (spec.damage !== undefined) box.damage = spec.damage;
    if (spec.knockback !== undefined) box.knockback = spec.knockback;
    if (kind === 'hit') box.active = false;
  } catch { warn(`${kind}box "${name}" is read-only; combat fields not stamped.`); }
  return box;
}

/**
 * Attach the standard fighter boxes to a rig. Hurtboxes (Head/Chest/Hips)
 * start active; hitboxes (HandL/HandR/FootL/FootR) start inactive — arm one
 * with setHitboxActive() when the strike goes live. Bones the rig does not
 * have are skipped. `preset` may also be a custom {hitboxes, hurtboxes}
 * spec object (entries may carry shape/halfExtents/offsetB/...). Calling
 * twice with the same preset is idempotent. Returns { hitboxes, hurtboxes }.
 */
export function attachFighterBoxes(rig, preset = 'humanoid') {
  const out = { hitboxes: [], hurtboxes: [] };
  if (rig && typeof rig === 'object' && rig.rig && typeof rig.rig === 'object') rig = rig.rig; // accept fighter objects
  if (!rig || typeof rig !== 'object') { warn('attachFighterBoxes(rig) needs a rig object.'); return out; }
  let spec = preset && typeof preset === 'object' ? preset
    : (typeof preset === 'string' && Object.prototype.hasOwnProperty.call(FIGHTER_PRESETS, preset)
      ? FIGHTER_PRESETS[preset] : null);
  if (!spec) { warn(`unknown fighter preset "${preset}"; using "humanoid".`); spec = FIGHTER_PRESETS.humanoid; }
  for (const s of (Array.isArray(spec.hurtboxes) ? spec.hurtboxes.slice(0, 256) : [])) { const b = attachOne(rig, 'hurt', s); if (b) out.hurtboxes.push(b); }
  for (const s of (Array.isArray(spec.hitboxes) ? spec.hitboxes.slice(0, 256) : [])) { const b = attachOne(rig, 'hit', s); if (b) out.hitboxes.push(b); }
  return out;
}

/**
 * Arm/disarm a hitbox by name (or pass the hitbox object itself). Arming
 * resets the per-activation hit registry, so the strike can land again even
 * if it was already active. Returns the hitbox, or null if not found.
 */
export function setHitboxActive(rig, name, active) {
  let box = null;
  if (name && typeof name === 'object') {
    box = name;
  } else if (rig && Array.isArray(rig.hitboxes)) {
    box = rig.hitboxes.find((b) => b && b.name === name) || null;
  }
  if (!box) { warn(`setHitboxActive: no hitbox named "${name}" on this rig.`); return null; }
  try {
    box.active = !!active;
    box._combatActivation = (box._combatActivation || 0) + 1; // CombatSystem sees the stamp and re-arms
  } catch {
    warn(`setHitboxActive: hitbox "${box.name ?? name}" is read-only; not ${active ? 'armed' : 'disarmed'}.`);
    return null;
  }
  if (box._combatHits instanceof Set) box._combatHits.clear();
  return box;
}

/** Like setHitboxActive, but searches hurtboxes too. */
export function setBoxActive(rig, name, active) {
  if (name && typeof name === 'object') return setHitboxActive(rig, name, active);
  const inHit = rig && Array.isArray(rig.hitboxes) && rig.hitboxes.some((b) => b && b.name === name);
  if (inHit) return setHitboxActive(rig, name, active);
  const box = rig && Array.isArray(rig.hurtboxes)
    ? rig.hurtboxes.find((b) => b && b.name === name) || null : null;
  if (!box) { warn(`setBoxActive: no box named "${name}" on this rig.`); return null; }
  try { box.active = !!active; } catch {
    warn(`setBoxActive: box "${box.name ?? name}" is read-only; unchanged.`);
    return null;
  }
  return box;
}

// ---------- Hit-stop + screen shake (engine-independent) ----------

/**
 * Impact feel without the engine: feed real frame dt in, get back the
 * timeScale to apply to gameplay and a shakeOffset to add to the camera.
 *   fx.hitStop(0.06); fx.shake(0.35, 0.25);
 *   const { timeScale, shakeOffset } = fx.update(realDt);
 *   sim.update(realDt * timeScale); camera.position += shakeOffset
 * Shake is a deterministic decaying oscillation (no Math.random), so replays
 * and headless tests see identical offsets for identical inputs.
 */
export class ImpactFX {
  /** opts: { hitStopScale=0.05 } — timeScale while hit-stop is active. */
  constructor(opts = {}) {
    if (!opts || typeof opts !== 'object') { warn('ImpactFX opts must be an object; using defaults.'); opts = {}; }
    this.hitStopScale = clamp(finite(opts.hitStopScale, 0.05), 0, 1);
    this._stopTimer = 0;
    this._shakeAmount = 0;
    this._shakeDuration = 0;
    this._shakeTimer = 0;
    this._t = 0;
  }

  // Mutated-to-NaN state must recover instead of wedging hit-stop/shake
  // (Math.max(NaN, x) is NaN) or emitting a NaN timeScale/offset.
  _sanitize() {
    this.hitStopScale = clamp(finite(this.hitStopScale, 0.05), 0, 1);
    for (const k of ['_stopTimer', '_shakeAmount', '_shakeDuration', '_shakeTimer', '_t']) {
      if (!Number.isFinite(this[k]) || this[k] < 0) this[k] = 0;
    }
  }

  /** Freeze gameplay (timeScale -> hitStopScale) for `seconds` of real time. */
  hitStop(seconds) {
    const s = finite(seconds, NaN);
    if (!(s > 0)) { warn('hitStop(seconds) needs a positive number of seconds.'); return this; }
    this._sanitize();
    this._stopTimer = Math.max(this._stopTimer, Math.min(s, 10));
    return this;
  }

  /** Start/refresh a decaying shake of `amount` (world units) over `duration`s. */
  shake(amount, duration = 0.3) {
    const a = finite(amount, NaN), d = finite(duration, NaN);
    if (!(a > 0) || !(d > 0)) { warn('shake(amount, duration) needs positive numbers.'); return this; }
    this._sanitize();
    this._shakeAmount = Math.max(this._shakeAmount * this._shakeDecay(), Math.min(a, 100));
    this._shakeDuration = Math.max(this._shakeTimer, Math.min(d, 10));
    this._shakeTimer = this._shakeDuration;
    return this;
  }

  _shakeDecay() {
    if (this._shakeDuration <= 0 || this._shakeTimer <= 0) return 0;
    const k = clamp(this._shakeTimer / this._shakeDuration, 0, 1);
    return k * k;
  }

  get isHitStopped() { return this._stopTimer > 0; }

  /** Cancel any active hit-stop/shake immediately. Returns this. */
  reset() {
    this._stopTimer = 0;
    this._shakeAmount = 0;
    this._shakeDuration = 0;
    this._shakeTimer = 0;
    return this;
  }

  /** Advance by real (unscaled) dt. Returns { timeScale, shakeOffset:[x,y,z] }. */
  update(realDt) {
    this._sanitize();
    let dt = finite(realDt, NaN);
    if (!(dt >= 0)) { warn('ImpactFX.update(realDt) needs a non-negative dt; treating it as 0.'); dt = 0; }
    dt = Math.min(dt, 10);
    this._t += dt;
    if (this._stopTimer > 0) this._stopTimer = Math.max(0, this._stopTimer - dt);
    const timeScale = this._stopTimer > 0 ? this.hitStopScale : 1;

    let shakeOffset = [0, 0, 0];
    if (this._shakeTimer > 0) {
      this._shakeTimer = Math.max(0, this._shakeTimer - dt);
      const amp = this._shakeAmount * this._shakeDecay();
      if (amp > 0) {
        const t = this._t;
        shakeOffset = [
          amp * Math.sin(t * 91.7),
          amp * Math.sin(t * 113.3 + 1.7),
          amp * Math.sin(t * 79.1 + 4.2),
        ];
      }
      if (this._shakeTimer <= 0) { this._shakeAmount = 0; this._shakeDuration = 0; }
    }
    return { timeScale, shakeOffset };
  }
}
