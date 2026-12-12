// Four.js — constraints, keyframe tracks and drivers (lite).
//
// Clean-room, Blender-inspired concepts only; no external code or assets.
//
// Conventions
// -----------
// * Rotations are quaternions [x, y, z, w] everywhere except the dotted
//   paths 'rotation.x|y|z', which are Euler angles in DEGREES (XYZ order,
//   matching quat.fromEulerDeg / quat.toEulerDeg in math.js). Use
//   'quaternion.x|y|z|w' for raw quaternion components. Euler-based
//   features (limitRotation, per-axis copyRotation, rotation paths)
//   inherit Euler wrap: e.g. yaw 180 decomposes as Z 180, so a Y limit
//   will not see it. Keep limited rotations away from ±180 / gimbal.
// * Entity forward is local -Z, matching the engine camera: m4.lookAt
//   builds a view matrix whose camera looks down -Z, so lookAt /
//   dampedTrack orient the entity's -Z axis toward the target (override
//   with axis: '+Z' | '-X' | '+X' | '-Y' | '+Y' | '-Z').
// * Constraints operate in WORLD space and are converted back to local
//   TRS through the parent's world matrix, so root entities behave
//   exactly as local-space intuition suggests and parented entities
//   still copy/clamp/aim in world terms.
// * Constraints are non-destructive and idempotent: each entity's
//   unconstrained ("base") TRS is remembered, and every evaluate()
//   blends from that base. Editing position/rotation/scale directly
//   between evaluates is detected (current value != last constrained
//   value) and becomes the new base. Removing a constraint restores
//   the base pose when the entity still sits at the constrained pose.
// * This module imports only math.js — never scene.js — so scene.js can
//   import it without a cycle. Entities/scenes are duck-typed.

import { m4, quat, quatNorm, vec3, num, clamp, lerp, v3 } from './math.js';

export const CONSTRAINT_TYPES = Object.freeze([
  'copyLocation', 'copyRotation', 'copyScale',
  'limitLocation', 'limitRotation', 'dampedTrack', 'lookAt',
]);
const TARGET_TYPES = new Set(['copyLocation', 'copyRotation', 'copyScale', 'dampedTrack', 'lookAt']);

// ---------------------------------------------------------------- helpers

/** Normalize axes spec: undefined=all, 'xy', ['x','z'], [true,false,true], {x:true}. */
export function normalizeAxes(axes) {
  if (axes == null) return [true, true, true];
  if (typeof axes === 'string') {
    const s = axes.toLowerCase();
    return [s.includes('x'), s.includes('y'), s.includes('z')];
  }
  if (Array.isArray(axes)) {
    if (axes.some((a) => typeof a === 'string')) {
      const s = axes.join('').toLowerCase();
      return [s.includes('x'), s.includes('y'), s.includes('z')];
    }
    return [axes[0] !== false, axes[1] !== false, axes[2] !== false];
  }
  if (typeof axes === 'object') return [axes.x !== false, axes.y !== false, axes.z !== false];
  return [true, true, true];
}

function warnOnce(obj, key, msg) {
  if (obj[key]) return;
  obj[key] = true;
  console.warn(`Four.js: ${msg}`);
}

/** Resolve an entity reference (object | id | name) against a scene. */
export function resolveEntity(scene, ref) {
  if (ref == null) return null;
  const map = scene?.entities;
  if (typeof ref === 'object') {
    if (Array.isArray(ref)) return null; // a point, not an entity
    if (map instanceof Map) return map.get(ref.id) || null;
    return ref.id != null ? ref : null;
  }
  if (map instanceof Map) {
    if (map.has(ref)) return map.get(ref);
    for (const e of map.values()) if (e.name === ref) return e;
  }
  return null;
}

const isPoint = (v) => Array.isArray(v) && v.length >= 3 && v.every((n) => Number.isFinite(n));

/** Quaternion from a pure-rotation 3x3 given as column-major basis columns. */
export function quatFromBasis(xAxis, yAxis, zAxis) {
  const m00 = xAxis[0], m01 = yAxis[0], m02 = zAxis[0];
  const m10 = xAxis[1], m11 = yAxis[1], m12 = zAxis[1];
  const m20 = xAxis[2], m21 = yAxis[2], m22 = zAxis[2];
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s];
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
  }
  return quatNorm(q);
}

/** Decompose a column-major world matrix into {position, rotation, scale}. */
export function decompose(m) {
  const f = (v) => (Number.isFinite(v) ? v : 0);
  const cl = (v, lim) => Math.max(-lim, Math.min(lim, v));
  const position = [cl(f(m?.[12]), 1e7), cl(f(m?.[13]), 1e7), cl(f(m?.[14]), 1e7)];
  const cols = [[f(m?.[0]), f(m?.[1]), f(m?.[2])], [f(m?.[4]), f(m?.[5]), f(m?.[6])], [f(m?.[8]), f(m?.[9]), f(m?.[10])]];
  // Overflow-safe column lengths: scale by max component first.
  const lens = cols.map((c) => {
    const mx = Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2]));
    return mx > 0 ? mx * Math.hypot(c[0] / mx, c[1] / mx, c[2] / mx) : 0;
  });
  if (lens.some((l) => !(l >= 1e-12))) {
    return { position, rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
  }
  const scale = lens.map((l) => cl(l, 1e6) || 1);
  const axes = cols.map((c) => {
    const mx = Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2]));
    const l = Math.hypot(c[0] / mx, c[1] / mx, c[2] / mx);
    return [c[0] / mx / l, c[1] / mx / l, c[2] / mx / l];
  });
  // Negative determinant => mirrored; fold the sign into X scale.
  const det = v3.dot(axes[0], v3.cross(axes[1], axes[2]));
  if (det < 0) scale[0] = -scale[0];
  return { position, rotation: quatFromBasis(axes[0], axes[1], axes[2]), scale };
}

export function worldTRS(entity) {
  const w = entity?.world;
  if (w && w.length >= 16 && [...w].slice(0, 16).every(Number.isFinite)) return decompose(w);
  return {
    position: vec3(entity?.position),
    rotation: quatNorm(entity?.rotation),
    scale: vec3(entity?.scale, [1, 1, 1]),
  };
}

/** Rotate vector by quaternion [x,y,z,w]. */
export function quatRotate(q, vIn) {
  const v = vec3(vIn);
  const [x, y, z, w] = quatNorm(q);
  const uv = v3.cross([x, y, z], v);
  const uuv = v3.cross([x, y, z], uv);
  return [
    v[0] + 2 * (w * uv[0] + uuv[0]),
    v[1] + 2 * (w * uv[1] + uuv[1]),
    v[2] + 2 * (w * uv[2] + uuv[2]),
  ];
}

const AXIS_VECTORS = {
  '+x': [1, 0, 0], '-x': [-1, 0, 0],
  '+y': [0, 1, 0], '-y': [0, -1, 0],
  '+z': [0, 0, 1], '-z': [0, 0, -1],
};
export function axisVector(axis) {
  const key = (typeof axis === 'string' ? axis : '-Z').toLowerCase();
  // hasOwn: 'constructor'/'__proto__' must not resolve through the prototype.
  return Object.hasOwn(AXIS_VECTORS, key) ? AXIS_VECTORS[key] : [0, 0, -1];
}

/**
 * World quaternion orienting `axis` (default -Z, camera convention)
 * toward `dir`, keeping `up` as upright as possible (full lookAt basis).
 */
export function lookAtQuat(dir, axis = '-Z', up = [0, 1, 0]) {
  if (!dir || ![dir[0], dir[1], dir[2]].every(Number.isFinite) || v3.len(dir) < 1e-9) return null;
  const d = v3.norm(dir);
  const fwd = axisVector(axis);
  // Basis column for the forward axis points along +/- d.
  const sign = fwd[0] + fwd[1] + fwd[2] < 0 ? -1 : 1;
  const fCol = v3.scale(d, sign);
  const axisIndex = Math.abs(fwd[0]) ? 0 : Math.abs(fwd[1]) ? 1 : 2;
  let upv = vec3(up, [0, 1, 0]);
  if (Math.abs(v3.dot(v3.norm(upv), d)) > 0.999) upv = Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const cols = [null, null, null];
  cols[axisIndex] = fCol;
  // Fill remaining columns right-handedly, seeded from up.
  const others = [0, 1, 2].filter((i) => i !== axisIndex);
  // The "up-ish" column is Y unless forward is Y, then Z.
  const upIndex = axisIndex === 1 ? 2 : 1;
  const sideIndex = others.find((i) => i !== upIndex);
  let side = v3.cross(upv, fCol);
  if (axisIndex === 0) side = v3.cross(fCol, upv);
  side = v3.norm(side);
  cols[sideIndex] = side;
  // Complete the basis: col[i] = cross of the other two in cyclic order.
  const [a, b] = others;
  cols[a] = cols[a] || v3.norm(v3.cross(cols[(a + 1) % 3], cols[(a + 2) % 3]));
  cols[b] = cols[b] || v3.norm(v3.cross(cols[(b + 1) % 3], cols[(b + 2) % 3]));
  // Re-orthogonalize the up column against forward+side.
  cols[upIndex] = v3.norm(v3.cross(cols[(upIndex + 1) % 3], cols[(upIndex + 2) % 3]));
  return quatFromBasis(cols[0], cols[1], cols[2]);
}

/** Shortest-arc quaternion rotating unit vector a onto unit vector b. */
export function quatFromUnitVectors(a, b) {
  const an = v3.norm(a), bn = v3.norm(b);
  const dot = clamp(v3.dot(an, bn), -1, 1);
  if (dot > 0.999999) return [0, 0, 0, 1];
  if (dot < -0.999999) {
    const ortho = Math.abs(an[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    return quat.fromAxisAngle(v3.norm(v3.cross(an, ortho)), Math.PI);
  }
  const axis = v3.cross(an, bn);
  return quatNorm([axis[0], axis[1], axis[2], 1 + dot]);
}

// ------------------------------------------------------------ path access

const COMPONENT = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 };
const BLOCKED_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
/** Component name/index -> integer index, or null. Prototype-safe. */
function compIndex(comp, max = 3) {
  if (comp == null) return null;
  const key = String(comp).toLowerCase();
  const i = Object.hasOwn(COMPONENT, key) ? COMPONENT[key] : Number(comp);
  return Number.isInteger(i) && i >= 0 && i <= max ? i : null;
}

/**
 * Read a dotted path from an entity. Supported: position/rotation(euler
 * deg)/quaternion/scale components, visible, material.*, light.*, and
 * generic dotted traversal (array leaves accept x/y/z/w or r/g/b/a).
 */
export function getPath(entity, path) {
  if (!entity || typeof path !== 'string') return undefined;
  const parts = path.split('.').filter(Boolean);
  if (!parts.length || parts.length > 32 || parts.some((part) => BLOCKED_SEGMENTS.has(part))) return undefined;
  const [head, comp] = parts;
  if (head === 'rotation' || head === 'rotationEuler' || head === 'euler') {
    const e = quat.toEulerDeg(entity.rotation || [0, 0, 0, 1]);
    if (comp == null) return e;
    const i = compIndex(comp, 2);
    return i == null ? undefined : e[i];
  }
  if (head === 'quaternion') {
    const q = quatNorm(entity.rotation);
    if (comp == null) return q;
    const i = compIndex(comp, 3);
    return i == null ? undefined : q[i];
  }
  if (head === 'material') return getPath(entity.mesh?.material || {}, parts.slice(1).join('.'));
  let cur = entity;
  for (const part of parts) {
    if (cur == null) return undefined;
    if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
      const i = compIndex(part, cur.length - 1);
      if (i == null) return undefined;
      cur = cur[i];
    } else cur = cur[part];
  }
  return cur;
}

/** Write a dotted path on an entity. Returns true when a value was set. */
export function setPath(entity, path, value) {
  if (!entity || typeof path !== 'string' || value == null) return false;
  const parts = path.split('.').filter(Boolean);
  // Prototype-pollution guard: drivers/keyframes must never write through
  // __proto__/constructor/prototype segments.
  if (!parts.length || parts.length > 32 || parts.some((part) => BLOCKED_SEGMENTS.has(part))) return false;
  const [head, comp] = parts;
  const maxComp = head === 'quaternion' ? 3 : 2;
  const idx = compIndex(comp, maxComp);
  if (comp != null && idx == null
      && ['position', 'scale', 'rotation', 'rotationEuler', 'euler', 'quaternion'].includes(head)) {
    return false;
  }

  if (head === 'position' || head === 'scale') {
    const def = head === 'scale' ? [1, 1, 1] : [0, 0, 0];
    const cur = vec3(entity[head], def);
    if (idx == null) {
      if (!Array.isArray(value) && !(value && typeof value === 'object')) return false;
      entity[head] = vec3(value, cur);
    } else { if (!Number.isFinite(value)) return false; cur[idx] = value; entity[head] = cur; }
    entity._dirty = true;
    return true;
  }
  if (head === 'rotation' || head === 'rotationEuler' || head === 'euler') {
    const e = quat.toEulerDeg(entity.rotation || [0, 0, 0, 1]);
    if (idx == null) {
      if (!Array.isArray(value)) return false;
      entity.rotation = quat.fromEulerDeg(vec3(value, e));
    } else { if (!Number.isFinite(value)) return false; e[idx] = value; entity.rotation = quat.fromEulerDeg(e); }
    entity._dirty = true;
    return true;
  }
  if (head === 'quaternion') {
    const q = [...quatNorm(entity.rotation)];
    if (idx == null) {
      if (!Array.isArray(value)) return false;
      entity.rotation = quatNorm(value);
    } else { if (!Number.isFinite(value)) return false; q[idx] = value; entity.rotation = quatNorm(q); }
    entity._dirty = true;
    return true;
  }
  if (head === 'visible') { entity.visible = !!value; return true; }
  if (head === 'material') {
    const mat = entity.mesh?.material;
    if (!mat || parts.length < 2) return false;
    return setPath(mat, parts.slice(1).join('.'), value);
  }
  // Generic traversal: walk to the parent of the leaf, then assign.
  let cur = entity;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur == null) return false;
    if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
      const ci = compIndex(parts[i], cur.length - 1);
      if (ci == null) return false;
      cur = cur[ci];
    } else cur = cur[parts[i]];
  }
  if (cur == null || typeof cur !== 'object') return false;
  const leaf = parts[parts.length - 1];
  if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
    const i = compIndex(leaf, cur.length - 1);
    if (i == null || !Number.isFinite(value)) return false;
    cur[i] = value;
  } else {
    if (typeof cur[leaf] === 'number' && !Number.isFinite(value)) return false;
    cur[leaf] = value;
  }
  entity._dirty = true;
  return true;
}

// ------------------------------------------------------------- constraints

let NEXT_CONSTRAINT_ID = 1;

/** Normalize a constraint spec into the stored record (does not attach). */
export function normalizeConstraint(entity, spec = {}) {
  if (!spec || typeof spec !== 'object') spec = {};
  const type = CONSTRAINT_TYPES.includes(spec.type) ? spec.type : null;
  if (!type) {
    console.warn(`Four.js: unknown constraint type "${spec.type}" — use ${CONSTRAINT_TYPES.join(', ')}.`);
    return null;
  }
  // Bound components: null/NaN/non-finite = unbounded on that axis (kept
  // as NaN; applyOne checks Number.isFinite). vec3() cannot be used here —
  // it sanitizes NaN defaults/components to 0, turning "unbounded" into a
  // hard clamp at 0.
  const bound = (v) => {
    if (v == null) return null;
    const src = Array.isArray(v) ? v
      : (v && typeof v === 'object' ? [v.x, v.y, v.z] : [v, v, v]);
    return [0, 1, 2].map((i) => (Number.isFinite(src[i]) ? src[i] : NaN));
  };
  return {
    id: NEXT_CONSTRAINT_ID++,
    entity: entity || spec.entity || null,
    entityId: (entity || spec.entity)?.id ?? spec.entityId ?? null,
    type,
    target: spec.target ?? null,
    influence: clamp(num(spec.influence, 1), 0, 1),
    axes: normalizeAxes(spec.axes),
    // min/max: scalar or [x,y,z]; null/NaN component = unbounded on that axis.
    // limitRotation bounds are Euler DEGREES; limitLocation is world units.
    min: bound(spec.min),
    max: bound(spec.max),
    axis: spec.axis || spec.forward || '-Z',
    up: spec.up ? vec3(spec.up, [0, 1, 0]) : [0, 1, 0],
    offset: spec.offset ? vec3(spec.offset) : null, // copyLocation world offset
    enabled: spec.enabled !== false,
    _warnedMissing: false,
    _warnedCycle: false,
  };
}

const approxEq = (a, b, eps = 1e-6) =>
  Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
  a.every((v, i) => Math.abs(v - b[i]) <= eps * Math.max(1, Math.abs(v), Math.abs(b[i])));

/**
 * Capture/refresh an entity's unconstrained base TRS. If the current
 * local TRS still equals what constraints last wrote, the stored base
 * stands; otherwise the user edited it and the edit becomes the base.
 */
function baseTRS(entity) {
  const store = entity._constraintBase;
  // Duck-typed entities may lack TRS arrays entirely; sanitize instead of
  // throwing on spread (NaN components also become finite here).
  const cur = {
    position: vec3(entity.position),
    rotation: quatNorm(entity.rotation),
    scale: vec3(entity.scale, [1, 1, 1]),
  };
  if (store && approxEq(cur.position, store.written.position) &&
      approxEq(cur.rotation, store.written.rotation) &&
      approxEq(cur.scale, store.written.scale)) {
    return store.base;
  }
  entity._constraintBase = { base: cur, written: cur };
  return cur;
}

/** Restore base pose (used when the last constraint is removed). */
export function restoreConstraintBase(entity) {
  const store = entity?._constraintBase;
  if (!store) return false;
  const cur = { position: entity.position, rotation: entity.rotation, scale: entity.scale };
  if (approxEq(cur.position, store.written.position) &&
      approxEq(cur.rotation, store.written.rotation) &&
      approxEq(cur.scale, store.written.scale)) {
    entity.position = [...store.base.position];
    entity.rotation = [...store.base.rotation];
    entity.scale = [...store.base.scale];
  }
  delete entity._constraintBase;
  return true;
}

function blendVec(base, goal, axes, influence) {
  return base.map((v, i) => (axes[i] ? lerp(v, goal[i], influence) : v));
}

function applyOne(c, work, targetTRS, targetPoint) {
  const inf = c.influence;
  if (inf <= 0) return;
  switch (c.type) {
    case 'copyLocation': {
      const goal = targetPoint || targetTRS?.position;
      if (!goal) return;
      const g = c.offset ? v3.add(goal, c.offset) : goal;
      work.position = blendVec(work.position, g, c.axes, inf);
      break;
    }
    case 'copyScale': {
      if (!targetTRS) return;
      work.scale = blendVec(work.scale, targetTRS.scale, c.axes, inf);
      break;
    }
    case 'copyRotation': {
      if (!targetTRS) return;
      if (c.axes.every(Boolean)) {
        work.rotation = quat.slerp(work.rotation, targetTRS.rotation, inf);
      } else {
        const a = quat.toEulerDeg(work.rotation);
        const b = quat.toEulerDeg(targetTRS.rotation);
        work.rotation = quat.fromEulerDeg(blendVec(a, b, c.axes, inf));
      }
      break;
    }
    case 'limitLocation': {
      const clamped = work.position.map((v, i) => {
        if (!c.axes[i]) return v;
        const lo = c.min?.[i], hi = c.max?.[i];
        return clamp(v, Number.isFinite(lo) ? lo : -Infinity, Number.isFinite(hi) ? hi : Infinity);
      });
      work.position = blendVec(work.position, clamped, [true, true, true], inf);
      break;
    }
    case 'limitRotation': {
      const e = quat.toEulerDeg(work.rotation);
      const clamped = e.map((v, i) => {
        if (!c.axes[i]) return v;
        const lo = c.min?.[i], hi = c.max?.[i];
        return clamp(v, Number.isFinite(lo) ? lo : -Infinity, Number.isFinite(hi) ? hi : Infinity);
      });
      const goal = quat.fromEulerDeg(clamped);
      work.rotation = quat.slerp(work.rotation, goal, inf);
      break;
    }
    case 'lookAt':
    case 'dampedTrack': {
      const goal = targetPoint || targetTRS?.position;
      if (!goal) return;
      const dir = v3.sub(goal, work.position);
      if (v3.len(dir) < 1e-9) return;
      let desired;
      if (c.type === 'lookAt') {
        desired = lookAtQuat(dir, c.axis, c.up);
      } else {
        // Damped track: shortest arc from the current forward — minimal
        // twist, no up-vector snap. Influence acts as the damping blend.
        const fwd = quatRotate(work.rotation, axisVector(c.axis));
        desired = quatNorm(quat.mul(quatFromUnitVectors(fwd, dir), work.rotation));
      }
      if (desired) work.rotation = quat.slerp(work.rotation, desired, inf);
      break;
    }
    default: break;
  }
}

/**
 * Apply all scene constraints. Assumes world matrices are already
 * evaluated (Scene.evaluate does hierarchy first, then calls this).
 * `recomputeSubtree(entity)` must refresh world matrices for the entity
 * and its descendants after its local TRS changes.
 */
export function applyConstraints(scene, recomputeSubtree) {
  const list = (Array.isArray(scene?.constraints) ? scene.constraints : []).filter((c) => c && c.enabled !== false);
  if (!list.length) return 0;

  // Resolve owners/targets; missing target = warn once, skip that constraint.
  const byEntity = new Map();
  for (const c of list) {
    const owner = resolveEntity(scene, c.entityId ?? c.entity);
    if (!owner) continue;
    c.entity = owner;
    c.entityId = owner.id;
    let target = null, point = null;
    if (TARGET_TYPES.has(c.type)) {
      if (isPoint(c.target)) point = vec3(c.target);
      else {
        target = resolveEntity(scene, c.target);
        if (!target) {
          warnOnce(c, '_warnedMissing',
            `constraint ${c.type} on "${owner.name}" has a missing target — skipping.`);
          continue;
        }
        c._warnedMissing = false;
      }
    }
    if (!byEntity.has(owner.id)) byEntity.set(owner.id, { entity: owner, items: [] });
    byEntity.get(owner.id).items.push({ c, target, point });
  }
  if (!byEntity.size) return 0;

  // Cycle guard: an entity whose target chain loops back to itself has
  // its target-dependent constraints skipped (limits still apply).
  const edges = new Map();
  for (const { entity, items } of byEntity.values()) {
    edges.set(entity.id, items.filter((i) => i.target).map((i) => i.target.id));
  }
  const cyclic = new Set();
  const state = new Map(); // 1 = in stack, 2 = done
  for (const root of edges.keys()) {
    if (state.has(root)) continue;
    const stack = [root]; // current DFS path
    const frames = [{ id: root, i: 0 }];
    state.set(root, 1);
    while (frames.length) {
      const fr = frames[frames.length - 1];
      const nexts = edges.get(fr.id) || [];
      if (fr.i < nexts.length) {
        const next = nexts[fr.i++];
        if (state.get(next) === 1) {
          for (const n of stack.slice(stack.indexOf(next))) cyclic.add(n);
          cyclic.add(next);
        } else if (!state.has(next) && edges.has(next)) {
          state.set(next, 1); stack.push(next); frames.push({ id: next, i: 0 });
        }
      } else { state.set(fr.id, 2); frames.pop(); stack.pop(); }
    }
  }

  // Dependency order: targets before dependents (stable for the rest).
  const ordered = [];
  const done = new Set();
  for (const root of byEntity.keys()) {
    if (done.has(root)) continue;
    const frames = [{ id: root, i: 0 }];
    done.add(root);
    while (frames.length) {
      const fr = frames[frames.length - 1];
      const deps = (edges.get(fr.id) || []).filter((d) => !cyclic.has(d) && byEntity.has(d));
      if (fr.i < deps.length) {
        const dep = deps[fr.i++];
        if (!done.has(dep)) { done.add(dep); frames.push({ id: dep, i: 0 }); }
      } else { ordered.push(byEntity.get(fr.id)); frames.pop(); }
    }
  }

  let applied = 0;
  for (const { entity, items } of ordered) {
    const base = baseTRS(entity);
    // Base world TRS: parent world (already evaluated) x base local.
    const parent = entity.parent != null ? resolveEntity(scene, entity.parent) : null;
    const localM = new Float32Array(16);
    m4.fromTRS(localM, base.position, base.rotation, base.scale);
    let baseWorldM = localM;
    if (parent?.world) {
      baseWorldM = new Float32Array(16);
      m4.mul(baseWorldM, parent.world, localM);
    }
    const work = decompose(baseWorldM);

    for (const { c, target, point } of items) {
      if (target && cyclic.has(entity.id)) {
        warnOnce(c, '_warnedCycle',
          `constraint cycle involving "${entity.name}" — skipping ${c.type}.`);
        continue;
      }
      c._warnedCycle = false;
      // Zero influence / skipped constraints still write the base pose
      // back, so dialing influence to 0 cleanly releases the entity.
      applyOne(c, work, target ? worldTRS(target) : null, point);
      applied++;
    }

    // World -> local through the parent's world matrix.
    const worldM = new Float32Array(16);
    m4.fromTRS(worldM, work.position, work.rotation, work.scale);
    let local = decompose(worldM);
    if (parent?.world) {
      const inv = new Float32Array(16);
      m4.invert(inv, parent.world);
      const lm = new Float32Array(16);
      m4.mul(lm, inv, worldM);
      local = decompose(lm);
    }
    entity.position = local.position;
    entity.rotation = local.rotation;
    entity.scale = local.scale;
    entity._constraintBase = {
      base,
      written: {
        position: [...entity.position],
        rotation: [...entity.rotation],
        scale: [...entity.scale],
      },
    };
    entity._dirty = true;
    if (typeof recomputeSubtree === 'function') recomputeSubtree(entity);
  }
  return applied;
}

// ------------------------------------------------------- keyframes/drivers

export class KeyframeTrack {
  /**
   * new KeyframeTrack({ entity, target: 'position.y', keys: [[t, v], ...],
   *                     interpolation: 'linear' | 'smooth' | 'step' })
   * `target` may also be the entity when `path` is given. Values are
   * numbers (or arrays for whole-vector paths like 'position').
   * Outside the key range the end values hold.
   */
  constructor(optsIn = {}) {
    const opts = optsIn && typeof optsIn === 'object' ? optsIn : {};
    this.entity = opts.entity || (typeof opts.target === 'object' && !Array.isArray(opts.target) ? opts.target : null);
    this.path = opts.path || (typeof opts.target === 'string' ? opts.target : null);
    this.target = this.path; // alias mirroring the spec's naming
    this.interpolation = ['linear', 'smooth', 'step'].includes(opts.interpolation)
      ? opts.interpolation : 'linear';
    const raw = Array.isArray(opts.keys) ? opts.keys : [];
    const byTime = new Map();
    for (const k of raw) {
      const t = Array.isArray(k) ? k[0] : k?.time ?? k?.t;
      const v = Array.isArray(k) ? k[1] : k?.value ?? k?.v;
      if (Number.isFinite(t) && v != null) byTime.set(t, v);
    }
    this.keys = [...byTime.entries()].sort((a, b) => a[0] - b[0]);
    this.enabled = opts.enabled !== false;
    this._warned = false;
  }
  /** Pure sample at time t (deterministic; no side effects). */
  sample(t) {
    const keys = this.keys;
    if (!keys.length) return undefined;
    const time = num(t, 0);
    if (time <= keys[0][0]) return keys[0][1];
    if (time >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] <= time) i++;
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (this.interpolation === 'step') return v0;
    let f = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
    if (this.interpolation === 'smooth') f = f * f * (3 - 2 * f);
    if (Array.isArray(v0) && Array.isArray(v1)) return v0.map((v, k) => lerp(v, v1[k] ?? v, f));
    return lerp(num(v0), num(v1), f);
  }
  apply(t, scene = null) {
    if (!this.enabled || !this.path) return false;
    const entity = scene ? resolveEntity(scene, this.entity) || this.entity : this.entity;
    if (!entity) {
      warnOnce(this, '_warned', `keyframe track "${this.path}" has no entity — skipping.`);
      return false;
    }
    const v = this.sample(t);
    if (v === undefined) return false;
    return setPath(entity, this.path, v);
  }
}

/** Safe linear driver expressions: 'x', 'x * 0.5', '2 * x + 1', 'x - 3'. No eval. */
export function compileDriverExpression(expr) {
  const m = typeof expr === 'string'
    ? /^\s*(?:([+-]?[\d.]+)\s*\*\s*)?x(?:\s*\*\s*([+-]?[\d.]+))?\s*(?:([+-])\s*([\d.]+))?\s*$/.exec(expr) : null;
  if (!m) { console.warn("Four.js: unsupported driver expression (use linear form like 'x * 0.5 + 1'); ignoring."); return null; }
  const scale = Number(m[1] ?? m[2] ?? 1);
  const offset = m[3] ? (m[3] === '-' ? -1 : 1) * Number(m[4]) : 0;
  if (!Number.isFinite(scale) || !Number.isFinite(offset)) return null;
  return (x) => x * scale + offset;
}

export class Driver {
  /**
   * new Driver({ source, target, path, expression | scale + offset })
   * source: () => number, or { entity, path }, or an entity with
   *         sourcePath. target: entity (with path) or { entity, path }.
   * value = expression ? expression(sourceValue)
   *                    : sourceValue * scale + offset
   */
  constructor(optsIn = {}) {
    const opts = optsIn && typeof optsIn === 'object' ? optsIn : {};
    this.source = opts.source ?? null;
    this.sourcePath = opts.sourcePath || null;
    this.entity = opts.entity
      || (typeof opts.target === 'object' && opts.target && !opts.target.path ? opts.target : null)
      || opts.target?.entity || null;
    this.path = opts.path || opts.targetPath || opts.target?.path || null;
    this.target = this.entity;
    this.expression = typeof opts.expression === 'function' ? opts.expression
      : typeof opts.expression === 'string' ? compileDriverExpression(opts.expression) : null;
    this.scale = num(opts.scale, 1);
    this.offset = num(opts.offset, 0);
    this.enabled = opts.enabled !== false;
    this._warned = false;
  }
  readSource(scene = null) {
    const s = this.source;
    if (typeof s === 'function') return s();
    if (s && typeof s === 'object') {
      const entity = scene ? resolveEntity(scene, s.entity || s) || s.entity || s : (s.entity || s);
      const path = s.path || this.sourcePath;
      if (entity && path) return getPath(entity, path);
    }
    return undefined;
  }
  evaluate(scene = null) {
    if (!this.enabled || !this.path) return false;
    let raw;
    try { raw = this.readSource(scene); } catch { raw = undefined; }
    const src = typeof raw === 'boolean' ? (raw ? 1 : 0) : raw;
    if (!Number.isFinite(src)) {
      warnOnce(this, '_warned', `driver for "${this.path}" got a non-finite source — skipping.`);
      return false;
    }
    let value;
    try { value = this.expression ? this.expression(src) : src * this.scale + this.offset; }
    catch { value = NaN; }
    if (!Number.isFinite(value) && typeof value !== 'boolean') {
      warnOnce(this, '_warned', `driver for "${this.path}" produced a non-finite value — skipping.`);
      return false;
    }
    const entity = scene ? resolveEntity(scene, this.entity) || this.entity : this.entity;
    if (!entity) return false;
    return setPath(entity, this.path, value);
  }
}

export function applyKeyframeTracks(scene, time) {
  let n = 0;
  for (const track of Array.isArray(scene?.keyframeTracks) ? scene.keyframeTracks : []) {
    try { if (track.apply(time, scene)) n++; } catch { /* one bad track never breaks evaluate */ }
  }
  return n;
}

export function applyDrivers(scene) {
  let n = 0;
  for (const driver of Array.isArray(scene?.drivers) ? scene.drivers : []) {
    try { if (driver.evaluate(scene)) n++; } catch { /* see above */ }
  }
  return n;
}

/** Namespace mirroring the module, for hosts that prefer one import. */
export const Constraints = Object.freeze({
  types: CONSTRAINT_TYPES,
  normalizeConstraint, applyConstraints, restoreConstraintBase,
  normalizeAxes, resolveEntity, worldTRS, decompose,
  lookAtQuat, quatFromUnitVectors, quatRotate, axisVector,
  getPath, setPath, KeyframeTrack, Driver,
  applyKeyframeTracks, applyDrivers,
});

export default Constraints;
