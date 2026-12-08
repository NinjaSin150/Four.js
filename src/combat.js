// Four.js — combat layer: sphere hitboxes vs hurtboxes, per-activation hit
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
  return p;
}
function radiusOf(box) {
  const r = box && (box.radius ?? box.r);
  return Number.isFinite(r) && r >= 0 ? r : null;
}

/** Sphere-sphere overlap test for two boxes ({position:[x,y,z], radius}). */
export function sphereHit(a, b) {
  const pa = centerOf(a), pb = centerOf(b);
  const ra = radiusOf(a), rb = radiusOf(b);
  if (!pa || !pb || ra === null || rb === null) {
    warn('sphereHit needs {position:[x,y,z], radius} on both spheres; returning false.');
    return false;
  }
  const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
  const rr = ra + rb;
  return dx * dx + dy * dy + dz * dz <= rr * rr;
}

// Internal overlap with no warning (update loop runs every frame).
function overlaps(pa, ra, pb, rb) {
  const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
  const rr = ra + rb;
  return dx * dx + dy * dy + dz * dz <= rr * rr;
}

let NEXT_FIGHTER = 1;

export class CombatSystem {
  /**
   * opts: { defaultDamage=10, defaultKnockback, friendlyFire=false,
   *         hitCooldown=0 (seconds; 0 = once per activation), onHit }
   */
  constructor(opts = {}) {
    if (!opts || typeof opts !== 'object') { warn('CombatSystem opts must be an object; using defaults.'); opts = {}; }
    this.defaultDamage = finite(opts.defaultDamage, 10);
    this.defaultKnockback = opts.defaultKnockback ?? null;
    this.friendlyFire = !!opts.friendlyFire;
    this.hitCooldown = Math.max(0, finite(opts.hitCooldown, 0));
    this.onHit = typeof opts.onHit === 'function' ? opts.onHit : null;
    this.fighters = new Map(); // id -> fighter
    this.time = 0;
    // hitbox object -> { wasActive, activation, seenStamp, hits: Map<defenderId, time> }
    this._state = new WeakMap();
  }

  /** Register {id, rig, team?, onHit?}. Returns the fighter, or null if invalid. */
  register(fighter) {
    if (!fighter || typeof fighter !== 'object') { warn('register(fighter) needs an object {id, rig, team?, onHit?}.'); return null; }
    if (!fighter.rig || typeof fighter.rig !== 'object') { warn(`fighter "${fighter.id ?? '?'}" has no rig; not registered.`); return null; }
    if (fighter.id === undefined || fighter.id === null) {
      fighter.id = `fighter-${NEXT_FIGHTER++}`;
      warn(`fighter had no id; assigned "${fighter.id}".`);
    }
    if (this.fighters.has(fighter.id)) warn(`fighter id "${fighter.id}" already registered; replacing it.`);
    if (fighter.onHit !== undefined && typeof fighter.onHit !== 'function') {
      warn(`fighter "${fighter.id}" onHit is not a function; ignoring it.`);
      fighter = { ...fighter, onHit: undefined };
    }
    this.fighters.set(fighter.id, fighter);
    return fighter;
  }

  /** Remove a fighter by id (or by fighter object). Returns true if removed. */
  unregister(id) {
    const key = id && typeof id === 'object' ? id.id : id;
    return this.fighters.delete(key);
  }

  getFighter(id) { return this.fighters.get(id) || null; }
  clear() { this.fighters.clear(); }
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
      const step = Math.max(0, finite(dt, 0));
      if (!Number.isFinite(dt)) warn('update(dt) got a non-finite dt; treating it as 0.');
      this.time += step;
      const fighters = [...this.fighters.values()];

      for (const attacker of fighters) {
        const hitboxes = attacker.rig.hitboxes;
        if (!Array.isArray(hitboxes)) {
          if (hitboxes !== undefined) warn(`fighter "${attacker.id}" rig.hitboxes is not an array; skipping.`);
          continue;
        }
        for (const hitbox of hitboxes) {
          if (!hitbox || typeof hitbox !== 'object') continue;
          const state = this._hitboxState(hitbox);
          // Explicit re-arm via setHitboxActive() bumps the stamp.
          const stamp = hitbox._combatActivation || 0;
          if (stamp !== state.seenStamp) { state.seenStamp = stamp; state.activation++; state.hits.clear(); }

          const active = hitbox.active !== false; // rigs always set it; plain objects may omit
          if (!active) { state.wasActive = false; continue; }
          if (!state.wasActive) { state.wasActive = true; state.activation++; state.hits.clear(); }

          const hp = centerOf(hitbox), hr = radiusOf(hitbox);
          if (!hp || hr === null) { warn(`hitbox "${hitbox.name ?? '?'}" has no valid position/radius; skipping.`); continue; }
          const cooldown = Math.max(0, finite(hitbox.cooldown, this.hitCooldown));

          for (const defender of fighters) {
            if (defender === attacker || defender.id === attacker.id || defender.rig === attacker.rig) continue;
            if (!this.friendlyFire
              && attacker.team !== undefined && attacker.team !== null
              && defender.team !== undefined && defender.team !== null
              && attacker.team === defender.team) continue;

            const lastHit = state.hits.get(defender.id);
            if (lastHit !== undefined && (cooldown <= 0 || this.time - lastHit < cooldown)) continue;

            const hurtboxes = defender.rig.hurtboxes;
            if (!Array.isArray(hurtboxes)) {
              if (hurtboxes !== undefined) warn(`fighter "${defender.id}" rig.hurtboxes is not an array; skipping.`);
              continue;
            }
            // One event per defender per activation: report the closest hurtbox.
            let best = null, bestD2 = Infinity, bestPos = null, bestR = 0;
            for (const hurtbox of hurtboxes) {
              if (!hurtbox || typeof hurtbox !== 'object' || hurtbox.active === false) continue;
              const bp = centerOf(hurtbox), br = radiusOf(hurtbox);
              if (!bp || br === null) { warn(`hurtbox "${hurtbox.name ?? '?'}" has no valid position/radius; skipping.`); continue; }
              if (!overlaps(hp, hr, bp, br)) continue;
              const dx = hp[0] - bp[0], dy = hp[1] - bp[1], dz = hp[2] - bp[2];
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < bestD2) { best = hurtbox; bestD2 = d2; bestPos = bp; bestR = br; }
            }
            if (!best) continue;

            state.hits.set(defender.id, this.time);
            const dist = Math.sqrt(bestD2);
            const direction = dist > 1e-9
              ? [(bestPos[0] - hp[0]) / dist, (bestPos[1] - hp[1]) / dist, (bestPos[2] - hp[2]) / dist]
              : [1, 0, 0];
            // Contact point between the surfaces, weighted by radii.
            const t = hr + bestR > 0 ? hr / (hr + bestR) : 0.5;
            const point = [
              hp[0] + (bestPos[0] - hp[0]) * t,
              hp[1] + (bestPos[1] - hp[1]) * t,
              hp[2] + (bestPos[2] - hp[2]) * t,
            ];
            const rawKb = hitbox.knockback ?? this.defaultKnockback;
            const event = {
              attacker,
              defender,
              hitbox,
              hurtbox: best,
              point,
              damage: finite(hitbox.damage, this.defaultDamage),
              knockback: Array.isArray(rawKb) ? rawKb.map((v) => finite(v, 0)) : finite(rawKb, 0),
              direction,
              activation: state.activation,
              time: this.time,
            };
            events.push(event);
            for (const cb of [defender.onHit, this.onHit]) {
              if (!cb) continue;
              try { cb(event); } catch (err) { warn(`onHit callback threw (${err?.message || err}); combat continues.`); }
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
  const attach = kind === 'hit' ? rig.attachHitbox : rig.attachHurtbox;
  let box = null;
  if (typeof attach === 'function') {
    try {
      box = attach.call(rig, spec.bone, {
        radius: spec.radius,
        offset: [...spec.offset],
        active: kind === 'hurt', // hurtboxes live, hitboxes start inactive
        name: spec.name,
      });
    } catch (err) {
      warn(`rig.attach${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}("${spec.bone}") threw (${err?.message || err}); skipping.`);
      return null;
    }
    if (!box) return null; // rig already warned about the invalid bone
  } else {
    // Plain-object rig fallback (no Rig class): keep the same box shape.
    const list = kind === 'hit' ? (rig.hitboxes ??= []) : (rig.hurtboxes ??= []);
    if (!Array.isArray(list)) { warn(`rig.${kind}boxes is not an array; cannot attach "${spec.name}".`); return null; }
    box = {
      bone: spec.bone, boneIndex: -1, radius: spec.radius, offset: [...spec.offset],
      active: kind === 'hurt', position: [0, 0, 0], kind, name: spec.name,
    };
    list.push(box);
  }
  // The Rig contract does not promise to keep combat fields, so stamp them on.
  if (spec.damage !== undefined) box.damage = spec.damage;
  if (spec.knockback !== undefined) box.knockback = spec.knockback;
  if (kind === 'hit') box.active = false;
  return box;
}

/**
 * Attach the standard fighter boxes to a rig. Hurtboxes (Head/Chest/Hips)
 * start active; hitboxes (HandL/HandR/FootL/FootR) start inactive — arm one
 * with setHitboxActive() when the strike goes live. Bones the rig does not
 * have are skipped. Returns { hitboxes, hurtboxes } actually attached.
 */
export function attachFighterBoxes(rig, preset = 'humanoid') {
  const out = { hitboxes: [], hurtboxes: [] };
  if (rig && typeof rig === 'object' && rig.rig && typeof rig.rig === 'object') rig = rig.rig; // accept fighter objects
  if (!rig || typeof rig !== 'object') { warn('attachFighterBoxes(rig) needs a rig object.'); return out; }
  let spec = FIGHTER_PRESETS[preset];
  if (!spec) { warn(`unknown fighter preset "${preset}"; using "humanoid".`); spec = FIGHTER_PRESETS.humanoid; }
  for (const s of spec.hurtboxes) { const b = attachOne(rig, 'hurt', s); if (b) out.hurtboxes.push(b); }
  for (const s of spec.hitboxes) { const b = attachOne(rig, 'hit', s); if (b) out.hitboxes.push(b); }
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
  box.active = !!active;
  box._combatActivation = (box._combatActivation || 0) + 1; // CombatSystem sees the stamp and re-arms
  if (box._combatHits instanceof Set) box._combatHits.clear();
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

  /** Freeze gameplay (timeScale -> hitStopScale) for `seconds` of real time. */
  hitStop(seconds) {
    const s = finite(seconds, NaN);
    if (!(s > 0)) { warn('hitStop(seconds) needs a positive number of seconds.'); return this; }
    this._stopTimer = Math.max(this._stopTimer, s);
    return this;
  }

  /** Start/refresh a decaying shake of `amount` (world units) over `duration`s. */
  shake(amount, duration = 0.3) {
    const a = finite(amount, NaN), d = finite(duration, NaN);
    if (!(a > 0) || !(d > 0)) { warn('shake(amount, duration) needs positive numbers.'); return this; }
    this._shakeAmount = Math.max(this._shakeAmount * this._shakeDecay(), a);
    this._shakeDuration = Math.max(this._shakeTimer, d);
    this._shakeTimer = this._shakeDuration;
    return this;
  }

  _shakeDecay() {
    if (this._shakeDuration <= 0 || this._shakeTimer <= 0) return 0;
    const k = clamp(this._shakeTimer / this._shakeDuration, 0, 1);
    return k * k;
  }

  get isHitStopped() { return this._stopTimer > 0; }

  /** Advance by real (unscaled) dt. Returns { timeScale, shakeOffset:[x,y,z] }. */
  update(realDt) {
    let dt = finite(realDt, NaN);
    if (!(dt >= 0)) { warn('ImpactFX.update(realDt) needs a non-negative dt; treating it as 0.'); dt = 0; }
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
