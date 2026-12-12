// Four.js — skeletal rig core. Bones, bind pose, skin matrices, hit/hurt
// boxes, and dynamic skinned bounds. Column-major Float32Array(16) matrices,
// quaternions [x,y,z,w], positions [x,y,z] (see math.js / scene.js).
//
// Imported skeletons are normalized, never trusted: Z-up input is converted
// to Y-up, unapplied / non-uniform / negative bone scales are baked into
// bind translations (bone scale ends up [1,1,1], so meshes cannot go
// inside-out), and malformed input (missing parents, cycles, NaN, duplicate
// names) lands in rig.warnings instead of throwing.

import { m4, M4, quat, quatNorm, num, clamp, EPS } from './math.js';

/** Standard humanoid bone names, in Rig.humanoid() order. */
export const HUMANOID_BONES = Object.freeze([
  'Root', 'Hips', 'Spine', 'Chest', 'Head',
  'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL',
  'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR',
  'ThighL', 'ShinL', 'FootL', 'ToeL',
  'ThighR', 'ShinR', 'FootR', 'ToeR',
]);

// Z-up -> Y-up conversion: rotate -90 degrees about X.
// (x, y, z) -> (x, z, -y), so +Z (up) becomes +Y (up).
const C_QUAT = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
const C_QUAT_INV = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
const C_MAT = m4.fromTRS(M4(), [0, 0, 0], C_QUAT, [1, 1, 1]);
const C_MAT_INV = m4.fromTRS(M4(), [0, 0, 0], C_QUAT_INV, [1, 1, 1]);

const isObj = (v) => v !== null && typeof v === 'object';
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

function matMul(a, b) { return m4.mul(M4(), a, b); }

function identityInto(o) { return m4.identity(o); }

/** Transform a box offset by a bone world matrix into out. A mutated
 *  NaN/huge offset keeps the last good world position instead of poisoning
 *  the box (combat would skip it either way). Module-level: no per-box
 *  closure allocation in Rig.update(). */
function putBoxPoint(m, off, out) {
  if (!finite(off[0]) || !finite(off[1]) || !finite(off[2])) return;
  const w = m[3] * off[0] + m[7] * off[1] + m[11] * off[2] + m[15] || 1;
  const x = (m[0] * off[0] + m[4] * off[1] + m[8] * off[2] + m[12]) / w;
  const y = (m[1] * off[0] + m[5] * off[1] + m[9] * off[2] + m[13]) / w;
  const z = (m[2] * off[0] + m[6] * off[1] + m[10] * off[2] + m[14]) / w;
  if (finite(x) && finite(y) && finite(z)) { out[0] = x; out[1] = y; out[2] = z; }
}

/** Read a raw xyz from array / typed array / {x,y,z}; null when absent. */
function rawXYZ(v) {
  if (v === undefined || v === null) return null;
  if (isObj(v) && 'x' in v) return [v.x, v.y, v.z];
  if (isObj(v) && (Array.isArray(v) || ArrayBuffer.isView(v) || typeof v.length === 'number')) {
    return [v[0], v[1], v[2]];
  }
  if (isObj(v) && typeof v[Symbol.iterator] === 'function') {
    const out = [undefined, undefined, undefined];
    let i = 0;
    for (const item of v) { if (i >= 3) break; out[i++] = item; } // bounded: huge iterables can't hang us
    return out;
  }
  return undefined; // present but unreadable
}
const clampCoord = (v) => Math.min(1e6, Math.max(-1e6, v));

function sanitizePosition(v, label, warn) {
  const raw = rawXYZ(v);
  if (raw === null) return [0, 0, 0];
  if (raw === undefined) { warn(`${label}: unreadable position, using [0,0,0]`); return [0, 0, 0]; }
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    if (finite(raw[i])) out[i] = clampCoord(raw[i]);
    else if (raw[i] !== undefined) warn(`${label}: non-finite position component ${i}, using 0`);
  }
  return out;
}

function sanitizeRotation(v, label, warn) {
  if (v === undefined || v === null) return [0, 0, 0, 1];
  let raw = null;
  if (isObj(v) && 'x' in v) raw = [v.x, v.y, v.z, v.w];
  else if (isObj(v) && (Array.isArray(v) || ArrayBuffer.isView(v))) raw = [v[0], v[1], v[2], v[3]].slice(0, v.length);
  else if (isObj(v) && typeof v[Symbol.iterator] === 'function') {
    raw = [];
    for (const item of v) { if (raw.length >= 4) break; raw.push(item); }
  }
  if (!raw || raw.length < 3) { warn(`${label}: unreadable rotation, using identity`); return [0, 0, 0, 1]; }
  if (raw.length === 3) { // Euler degrees [x,y,z] convenience
    if (!raw.every(finite)) warn(`${label}: non-finite Euler rotation, sanitized`);
    return quatNorm(quat.fromEulerDeg(raw.map((n) => num(n))));
  }
  if (!raw.slice(0, 4).every(finite)) warn(`${label}: non-finite quaternion component, sanitized`);
  const q = [num(raw[0]), num(raw[1]), num(raw[2]), num(raw[3], 1)];
  if (Math.hypot(q[0], q[1], q[2], q[3]) < EPS) {
    warn(`${label}: zero-length quaternion, using identity`);
    return [0, 0, 0, 1];
  }
  return quatNorm(q);
}

function sanitizeScale(v, label, warn) {
  if (v === undefined || v === null) return [1, 1, 1];
  let raw;
  if (typeof v === 'number') raw = [v, v, v];
  else {
    raw = rawXYZ(v);
    if (raw === null || raw === undefined) { warn(`${label}: unreadable scale, using [1,1,1]`); return [1, 1, 1]; }
  }
  const out = [1, 1, 1];
  for (let i = 0; i < 3; i++) {
    if (raw[i] === undefined) continue;
    if (!finite(raw[i])) { warn(`${label}: non-finite scale component ${i}, using 1`); continue; }
    if (raw[i] === 0) { warn(`${label}: zero scale component ${i}, clamped`); out[i] = 1e-4; continue; }
    out[i] = Math.sign(raw[i]) * clamp(Math.abs(raw[i]), 1e-4, 1e6);
  }
  return out;
}

function sanitizeMatrix(v, label, warn) {
  if (v === undefined || v === null) return null;
  if (!isObj(v) || typeof v.length !== 'number' || v.length < 16) {
    warn(`${label}: inverseBindMatrix needs 16 numbers, ignored`);
    return null;
  }
  const out = new Float32Array(16);
  for (let i = 0; i < 16; i++) {
    if (!finite(v[i])) { warn(`${label}: non-finite inverseBindMatrix, ignored`); return null; }
    out[i] = v[i];
  }
  return out;
}

const isIdentityScale = (s) =>
  Math.abs(s[0] - 1) < 1e-6 && Math.abs(s[1] - 1) < 1e-6 && Math.abs(s[2] - 1) < 1e-6;

/**
 * One bone. position/rotation/scale are the current local pose;
 * bindPosition/bindRotation/bindScale are the normalized bind pose.
 * parent mirrors parentIndex (-1 = root); children holds bone indices.
 * localMatrix/worldMatrix/skinMatrix/inverseBindMatrix are live
 * Float32Array(16) buffers refreshed by Rig.update().
 */
export class Bone {
  constructor(opts = {}) {
    const o = isObj(opts) ? opts : {};
    this.name = typeof o.name === 'string' && o.name ? o.name : 'Bone';
    this.index = Number.isInteger(o.index) && o.index >= 0 ? o.index : -1;
    this.parentIndex = Number.isInteger(o.parentIndex) ? o.parentIndex : -1;
    this.parent = this.parentIndex;
    this.parentName = typeof o.parentName === 'string' ? o.parentName : null;
    this.children = Array.isArray(o.children) ? [...o.children] : [];
    const quiet = () => {};
    this.bindPosition = sanitizePosition(o.bindPosition ?? o.position, this.name, quiet);
    this.bindRotation = sanitizeRotation(o.bindRotation ?? o.rotation, this.name, quiet);
    this.bindScale = sanitizeScale(o.bindScale ?? o.scale, this.name, quiet);
    this.position = [...this.bindPosition];
    this.rotation = [...this.bindRotation];
    this.scale = [...this.bindScale];
    this.localMatrix = identityInto(M4());
    this.worldMatrix = identityInto(M4());
    this.skinMatrix = identityInto(M4());
    this.inverseBindMatrix = sanitizeMatrix(o.inverseBindMatrix, this.name, quiet) || identityInto(M4());
  }
  get local() { return this.localMatrix; }
  get world() { return this.worldMatrix; }
  resetPose() {
    const quiet = () => {};
    if (!Array.isArray(this.bindPosition) || this.bindPosition.length < 3) this.bindPosition = sanitizePosition(this.bindPosition, this.name, quiet);
    if (!Array.isArray(this.bindRotation) || this.bindRotation.length < 4) this.bindRotation = sanitizeRotation(this.bindRotation, this.name, quiet);
    if (!Array.isArray(this.bindScale) || this.bindScale.length < 3) this.bindScale = sanitizeScale(this.bindScale, this.name, quiet);
    if (!Array.isArray(this.position)) this.position = [0, 0, 0];
    if (!Array.isArray(this.rotation)) this.rotation = [0, 0, 0, 1];
    if (!Array.isArray(this.scale)) this.scale = [1, 1, 1];
    // In-place: callers may hold references to these arrays.
    for (let i = 0; i < 3; i++) { this.position[i] = this.bindPosition[i]; this.scale[i] = this.bindScale[i]; }
    for (let i = 0; i < 4; i++) this.rotation[i] = this.bindRotation[i];
    return this;
  }
  /** Partial local pose update; missing fields keep their current value. */
  setPose(pose = {}) {
    if (!isObj(pose)) return this;
    const quiet = () => {};
    if (!Array.isArray(this.position)) this.position = sanitizePosition(this.position, this.name, quiet);
    if (!Array.isArray(this.rotation)) this.rotation = sanitizeRotation(this.rotation, this.name, quiet);
    if (!Array.isArray(this.scale)) this.scale = sanitizeScale(this.scale, this.name, quiet);
    if ('position' in pose || 'translation' in pose) {
      const v = pose.position ?? pose.translation;
      if (isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2])) {
        this.position[0] = clampCoord(v[0]); this.position[1] = clampCoord(v[1]); this.position[2] = clampCoord(v[2]);
      } else this.position = sanitizePosition(v, this.name, quiet);
    }
    if ('rotation' in pose || 'quaternion' in pose || 'quat' in pose) {
      const v = pose.rotation ?? pose.quaternion ?? pose.quat;
      const len = isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2]) && finite(v[3])
        ? Math.hypot(v[0], v[1], v[2], v[3]) : 0;
      if (len > EPS) {
        this.rotation[0] = v[0] / len; this.rotation[1] = v[1] / len;
        this.rotation[2] = v[2] / len; this.rotation[3] = v[3] / len;
      } else this.rotation = sanitizeRotation(v, this.name, quiet);
    }
    if ('scale' in pose) {
      const v = pose.scale;
      if (isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2])) {
        for (let i = 0; i < 3; i++) this.scale[i] = clamp(Math.abs(v[i]), 1e-4, 1e4);
      } else {
        const sc = sanitizeScale(v, this.name, quiet);
        for (let i = 0; i < 3; i++) this.scale[i] = clamp(Math.abs(sc[i]), 1e-4, 1e4);
      }
    }
    return this;
  }
}

/**
 * Sanitize 4-influences-per-vertex skinning data.
 * Accepts flat arrays/typed arrays (or nested per-vertex arrays).
 * Out-of-range indices and NaN/negative weights are dropped, duplicate
 * influences merged, zero-sum vertices pinned to their first valid bone
 * (or bone 0), and every vertex renormalized to sum 1.
 * Returns { indices, weights, warnings, warningCount, messages } where
 * warnings/warningCount is the number of malformed entries fixed.
 */
export function normalizeSkinWeights(skinIndices, skinWeights, boneCount) {
  const bones = Number.isInteger(boneCount) && boneCount > 0 ? boneCount : 0;
  const flatten = (v) => {
    if (!v || typeof v !== 'object') return [];
    if (Array.isArray(v) && v.length && isObj(v[0]) && typeof v[0][Symbol.iterator] === 'function') {
      const out = [];
      for (const row of v.slice(0, 4000000)) {
        if (!isObj(row)) { out.push(undefined, undefined, undefined, undefined); continue; }
        for (let i = 0; i < 4; i++) out.push(row[i]);
      }
      return out;
    }
    if (ArrayBuffer.isView(v)) return v;
    return Array.isArray(v) ? v.slice(0, 16000000) : [];
  };
  const idxIn = flatten(skinIndices);
  const wIn = flatten(skinWeights);
  let warnings = 0;
  const messages = [];
  const note = (msg) => { warnings++; if (messages.length < 20) messages.push(msg); };

  const vertexCount = Math.min(4000000, Math.ceil(Math.max(idxIn.length, wIn.length) / 4));
  if (idxIn.length && wIn.length && idxIn.length !== wIn.length) {
    note(`skinIndices/skinWeights length mismatch (${idxIn.length} vs ${wIn.length})`);
  }
  if ((idxIn.length % 4) || (wIn.length % 4)) note('skin data length is not a multiple of 4, padded');

  const indices = bones > 65535 ? new Uint32Array(vertexCount * 4) : new Uint16Array(vertexCount * 4);
  const weights = new Float32Array(vertexCount * 4);

  for (let v = 0; v < vertexCount; v++) {
    if (bones === 0) { note(`vertex ${v}: no bones to skin to`); continue; }
    const slots = []; // valid [boneIndex, weight] before duplicate merging
    let firstValid = -1;
    let maxW = 0;
    for (let s = 0; s < 4; s++) {
      const rawI = idxIn[v * 4 + s];
      const rawW = wIn[v * 4 + s];
      let w = 0;
      if (rawW !== undefined) {
        if (!finite(rawW)) note(`vertex ${v}: non-finite weight dropped`);
        else if (rawW < 0) note(`vertex ${v}: negative weight dropped`);
        else w = rawW;
      }
      let idx = -1;
      if (finite(rawI)) {
        if (!Number.isInteger(rawI)) note(`vertex ${v}: non-integer bone index floored`);
        idx = Math.floor(rawI);
        if (idx < 0 || idx >= bones) {
          if (w > EPS) note(`vertex ${v}: bone index ${idx} out of range, influence dropped`);
          idx = -1;
          w = 0;
        }
      } else if (rawI !== undefined && w > EPS) {
        note(`vertex ${v}: non-finite bone index, influence dropped`);
        w = 0;
      }
      if (idx >= 0 && firstValid < 0) firstValid = idx;
      if (idx < 0 || w <= 0) continue;
      slots.push([idx, w]);
      if (w > maxW) maxW = w;
    }
    if (!slots.length || !(maxW > 0)) {
      note(`vertex ${v}: zero-sum weights, pinned to bone ${firstValid >= 0 ? firstValid : 0}`);
      indices[v * 4] = firstValid >= 0 ? firstValid : 0;
      weights[v * 4] = 1;
      continue;
    }
    // Scale by the largest weight before merging/summing: raw weights like
    // 1e308+1e308 overflow the sum to Infinity (every normalized weight
    // became 0), and 1e-320-scale weights underflowed the EPS zero check
    // (pinned to one bone instead of splitting evenly).
    const merged = [];
    let sum = 0;
    for (const [idx, w] of slots) {
      const sw = w / maxW;
      const hit = merged.find((m) => m[0] === idx);
      if (hit) hit[1] += sw; else merged.push([idx, sw]);
      sum += sw;
    }
    for (let s = 0; s < Math.min(4, merged.length); s++) {
      indices[v * 4 + s] = merged[s][0];
      weights[v * 4 + s] = merged[s][1] / sum;
    }
  }
  return { indices, weights, warnings, warningCount: warnings, messages };
}

export class Rig {
  /**
   * new Rig({ name, bones, upAxis, scale, normalizeScale, targetHeight })
   * bones: [{ name, parent (name|index|null), position, rotation (quat),
   *           scale, inverseBindMatrix? }] in local (parent-relative) space.
   * upAxis 'z' converts Z-up input to Y-up (rotate -90deg about X, applied
   * to every position/rotation/scale and any inverseBindMatrix).
   * scale: overall uniform factor (or [x,y,z]) baked into bind translations.
   * normalizeScale (default true): bake each bone's scale into its
   * children's bind translations and reset bone scale to [1,1,1]; pass
   * false to keep authored scales. A number means "normalize to this height".
   * targetHeight: uniformly rescale the skeleton so its bind joint Y
   * extent equals this many units.
   * Never throws on malformed input; see rig.warnings.
   */
  constructor(opts = {}) {
    this.name = 'Rig';
    this.bones = [];
    this.order = []; // bone indices, parents before children
    this.warnings = [];
    this.warningCount = 0; // total warnings, including any dropped past the cap
    this.hitboxes = [];
    this.hurtboxes = [];
    this.bounds = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 };
    this.boundsWarningCount = 0;
    this.bindHeight = 0;
    this.upAxis = 'y';
    this.skinMatrices = new Float32Array(0);
    this._boneMap = new Map();
    this._rootMatrix = identityInto(M4());
    this._rootWarned = false;
    this._boundsScratch = new Float64Array(0);
    try {
      this._build(isObj(opts) ? opts : {});
    } catch (e) {
      this._warn(`rig construction failed (${e?.message || e}); keeping partial rig`);
      if (!Array.isArray(this.bones)) this.bones = [];
      if (!Array.isArray(this.order) || !this.order.length) {
        this.order = this.bones.map((b) => b.index);
      }
      this.skinMatrices = new Float32Array(this.bones.length * 16);
    }
    this.update();
    if (this.bones.length) this._initBoundsFromJoints();
  }

  _warn(msg) {
    this.warningCount++;
    if (this.warnings.length < 500) this.warnings.push(String(msg));
  }

  _build(opts) {
    const warn = (m) => this._warn(m);
    if (typeof opts.name === 'string' && opts.name) this.name = opts.name;

    // --- options -----------------------------------------------------------
    const upRaw = String(opts.upAxis ?? (opts.zUp ? 'z' : 'y')).toLowerCase();
    if (upRaw.startsWith('z')) this.upAxis = 'z';
    else if (upRaw.startsWith('y')) this.upAxis = 'y';
    else { warn(`unknown upAxis "${opts.upAxis}", assuming 'y'`); this.upAxis = 'y'; }
    const zUp = this.upAxis === 'z';

    let normalizeScale = opts.normalizeScale !== false;
    let targetHeight = opts.targetHeight;
    if (typeof opts.normalizeScale === 'number') {
      normalizeScale = true;
      if (targetHeight === undefined) targetHeight = opts.normalizeScale;
    }
    if (finite(targetHeight) && targetHeight > 0) targetHeight = Math.min(1e6, targetHeight);
    if (targetHeight !== undefined && !(finite(targetHeight) && targetHeight > 0)) {
      warn(`invalid targetHeight ${targetHeight}, ignored`);
      targetHeight = undefined;
    }
    this.targetHeight = targetHeight ?? null;

    let globalScale = [1, 1, 1];
    if (opts.scale !== undefined) {
      globalScale = sanitizeScale(opts.scale, 'rig scale', warn)
        .map((n) => clamp(Math.abs(n), 1e-6, 1e6));
      if (Array.isArray(opts.scale) &&
          (Math.abs(globalScale[0] - globalScale[1]) > 1e-6 ||
           Math.abs(globalScale[0] - globalScale[2]) > 1e-6)) {
        warn('non-uniform rig scale baked into bind translations');
      }
    }

    const bonesIn = Array.isArray(opts.bones) ? opts.bones
      : Array.isArray(opts.skeleton) ? opts.skeleton : null;
    if (!bonesIn) { warn('no bones array supplied, rig is empty'); return; }
    if (!bonesIn.length) warn('bones array is empty, rig is empty');
    if (bonesIn.length > 8192) warn(`bones array has ${bonesIn.length} entries; truncating to 8192`);

    // --- parse + sanitize each bone ---------------------------------------
    const raw = bonesIn.slice(0, 8192).map((input, i) => {
      const b = isObj(input) ? input : {};
      if (!isObj(input)) warn(`bone ${i}: not an object, using defaults`);
      let name = typeof b.name === 'string' ? b.name.trim() : '';
      if (!name) { name = `Bone${i}`; warn(`bone ${i}: missing name, using "${name}"`); }
      const label = `bone "${name}"`;
      let position = sanitizePosition(b.position ?? b.translation ?? b.pos, label, warn);
      let rotation = sanitizeRotation(b.rotation ?? b.quaternion ?? b.quat, label, warn);
      let scale = sanitizeScale(b.scale, label, warn);
      let ibm = sanitizeMatrix(b.inverseBindMatrix ?? b.ibm, label, warn);
      if (zUp) {
        position = [position[0], position[2], -position[1]];
        rotation = quatNorm(quat.mul(C_QUAT, quat.mul(rotation, C_QUAT_INV)));
        scale = [scale[0], scale[2], scale[1]];
        if (ibm) ibm = matMul(C_MAT, matMul(ibm, C_MAT_INV));
      }
      return {
        name, position, rotation, scale, ibm,
        parentRef: b.parent ?? b.parentName ?? b.parentIndex ?? null,
        parentIndex: -1,
      };
    });

    // Name map: first occurrence wins, duplicates warned (names kept as-is).
    raw.forEach((b, i) => {
      if (this._boneMap.has(b.name)) {
        warn(`duplicate bone name "${b.name}" (bone ${i}); lookups resolve to bone ${this._boneMap.get(b.name)}`);
      } else this._boneMap.set(b.name, i);
    });

    // --- resolve parents ----------------------------------------------------
    raw.forEach((b, i) => {
      const p = b.parentRef;
      if (p === null || p === undefined || p === -1 || p === '') { b.parentIndex = -1; return; }
      if (typeof p === 'number') {
        if (Number.isInteger(p) && p >= 0 && p < raw.length && p !== i) b.parentIndex = p;
        else { warn(`bone "${b.name}": invalid parent index ${p}, attached to root`); b.parentIndex = -1; }
        return;
      }
      const pName = typeof p === 'string' ? p : (isObj(p) && typeof p.name === 'string' ? p.name : null);
      if (pName !== null && this._boneMap.has(pName) && this._boneMap.get(pName) !== i) {
        b.parentIndex = this._boneMap.get(pName);
      } else {
        warn(`bone "${b.name}": missing parent ${JSON.stringify(pName ?? p)}, attached to root`);
        b.parentIndex = -1;
      }
    });

    // Break cycles: walk each chain once (nodes proven acyclic are marked
    // done); on revisiting a node in the current path, detach the previous
    // node (the one closing the loop) to root.
    const proven = new Set();
    for (let i = 0; i < raw.length; i++) {
      if (proven.has(i)) continue;
      const path = [];
      const inPath = new Set();
      let cur = i, prev = -1;
      while (cur !== -1 && !proven.has(cur)) {
        if (inPath.has(cur)) {
          warn(`bone cycle detected at "${raw[cur].name}"; "${raw[prev].name}" attached to root to break it`);
          raw[prev].parentIndex = -1;
          break;
        }
        inPath.add(cur);
        path.push(cur);
        prev = cur;
        cur = raw[cur].parentIndex;
      }
      for (const n of path) proven.add(n);
    }

    const children = raw.map(() => []);
    raw.forEach((b, i) => { if (b.parentIndex >= 0) children[b.parentIndex].push(i); });
    const order = [];
    const stack = [];
    for (let i = raw.length - 1; i >= 0; i--) if (raw[i].parentIndex < 0) stack.push(i);
    while (stack.length) {
      const i = stack.pop();
      order.push(i);
      const kids = children[i];
      for (let k = kids.length - 1; k >= 0; k--) stack.push(kids[k]);
    }
    if (order.length < raw.length) { // unreachable after cycle break; stay safe
      const placed = new Set(order);
      raw.forEach((b, i) => { if (!placed.has(i)) { warn(`bone "${b.name}" unreachable, attached to root`); b.parentIndex = -1; order.push(i); } });
    }
    this.order = order;

    // --- bake scales into bind translations --------------------------------
    // A parent's scale only affects where its children sit (local matrix is
    // T * R * S), so multiplying each child's bind translation by the
    // accumulated ancestor scale preserves every joint position exactly
    // while letting bone scale reset to [1,1,1]. Absolute values un-mirror
    // negative scales so winding cannot flip inside-out.
    const parentAcc = raw.map(() => [1, 1, 1]);
    const effPos = raw.map(() => [0, 0, 0]);
    const bindScale = raw.map(() => [1, 1, 1]);
    let scaledBones = 0;
    for (const i of order) {
      const b = raw[i];
      const acc = b.parentIndex >= 0
        ? (() => {
            const pa = parentAcc[b.parentIndex];
            const ps = raw[b.parentIndex].scale;
            return [pa[0] * Math.abs(ps[0]), pa[1] * Math.abs(ps[1]), pa[2] * Math.abs(ps[2])];
          })()
        : [1, 1, 1];
      parentAcc[i] = acc;
      if (normalizeScale) {
        effPos[i] = [b.position[0] * acc[0], b.position[1] * acc[1], b.position[2] * acc[2]];
        bindScale[i] = [1, 1, 1];
        if (!isIdentityScale(b.scale)) scaledBones++;
      } else {
        effPos[i] = [...b.position];
        bindScale[i] = [...b.scale];
      }
      effPos[i] = [
        effPos[i][0] * globalScale[0],
        effPos[i][1] * globalScale[1],
        effPos[i][2] * globalScale[2],
      ];
    }
    if (scaledBones) {
      warn(`normalized scale on ${scaledBones} bone(s): baked into bind translations, bone scale reset to [1,1,1]`);
    }

    // Original (pre-normalization, post up-axis conversion) bind worlds,
    // needed to keep bind-pose skinning identical after normalization.
    const worldOrig = raw.map(() => M4());
    for (const i of order) {
      const b = raw[i];
      const local = m4.fromTRS(M4(), b.position, b.rotation, b.scale);
      if (b.parentIndex >= 0) m4.mul(worldOrig[i], worldOrig[b.parentIndex], local);
      else worldOrig[i].set(local);
    }
    const computeWorldNew = () => {
      const worlds = raw.map(() => M4());
      for (const i of order) {
        const local = m4.fromTRS(M4(), effPos[i], raw[i].rotation, bindScale[i]);
        if (raw[i].parentIndex >= 0) m4.mul(worlds[i], worlds[raw[i].parentIndex], local);
        else worlds[i].set(local);
      }
      return worlds;
    };
    let worldNew = computeWorldNew();

    // --- optional resize to a target height --------------------------------
    let heightFactor = 1;
    if (targetHeight !== undefined && raw.length) {
      let lo = Infinity, hi = -Infinity;
      for (const w of worldNew) { lo = Math.min(lo, w[13]); hi = Math.max(hi, w[13]); }
      const height = hi - lo;
      if (height > EPS) {
        heightFactor = targetHeight / height;
        for (let i = 0; i < raw.length; i++) {
          effPos[i] = effPos[i].map((n) => n * heightFactor);
        }
        worldNew = computeWorldNew();
      } else {
        warn('targetHeight ignored: skeleton has no Y extent to measure');
      }
    }
    {
      let lo = Infinity, hi = -Infinity;
      for (const w of worldNew) { lo = Math.min(lo, w[13]); hi = Math.max(hi, w[13]); }
      this.bindHeight = raw.length ? Math.max(0, hi - lo) : 0;
    }

    // Intended global transform G (rig scale * height resize). The adjusted
    // inverse bind matrix inv(Wnew) * G * Worig * IBMorig makes bind-pose
    // skinning equal G * (authored bind skinning): scale baking alone
    // (G = identity) leaves the mesh untouched, while an explicit resize
    // resizes the skinned mesh along with the skeleton.
    const G = m4.fromTRS(M4(), [0, 0, 0], [0, 0, 0, 1], [
      globalScale[0] * heightFactor,
      globalScale[1] * heightFactor,
      globalScale[2] * heightFactor,
    ]);

    this.bones = raw.map((b, i) => {
      const ibmOrig = b.ibm || m4.invert(M4(), worldOrig[i]);
      let ibm = matMul(m4.invert(M4(), worldNew[i]), matMul(G, matMul(worldOrig[i], ibmOrig)));
      if (!Array.from(ibm).every(finite)) {
        warn(`bone "${b.name}": inverse bind matrix became non-finite, using identity`);
        ibm = identityInto(M4());
      }
      const bone = new Bone({
        name: b.name,
        index: i,
        parentIndex: b.parentIndex,
        parentName: b.parentIndex >= 0 ? raw[b.parentIndex].name : null,
        children: children[i],
        bindPosition: effPos[i],
        bindRotation: b.rotation,
        bindScale: bindScale[i],
        inverseBindMatrix: ibm,
      });
      return bone;
    });
    this.skinMatrices = new Float32Array(this.bones.length * 16);
  }

  _initBoundsFromJoints() {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const b of this.bones) {
      const w = b.worldMatrix;
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], w[12 + k]);
        max[k] = Math.max(max[k], w[12 + k]);
      }
    }
    if (!min.every(finite)) return;
    this.bounds.min = min;
    this.bounds.max = max;
    this.bounds.center = min.map((n, k) => n / 2 + max[k] / 2);
    this.bounds.radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  }

  get boneCount() { return this.bones.length; }

  /** Bone by name or index, or null. */
  getBone(nameOrIndex) {
    const i = this.boneIndex(nameOrIndex);
    return i >= 0 ? this.bones[i] : null;
  }

  /** Index of a bone name (or a valid index passed through), else -1. */
  boneIndex(nameOrIndex) {
    if (!Array.isArray(this.bones)) return -1;
    if (typeof nameOrIndex === 'number') {
      return Number.isInteger(nameOrIndex) && nameOrIndex >= 0 && nameOrIndex < this.bones.length
        ? nameOrIndex : -1;
    }
    if (typeof nameOrIndex === 'string' && this._boneMap instanceof Map && this._boneMap.has(nameOrIndex)) {
      return this._boneMap.get(nameOrIndex);
    }
    if (nameOrIndex instanceof Bone) {
      return this.bones[nameOrIndex.index] === nameOrIndex ? nameOrIndex.index : -1;
    }
    return -1;
  }

  /**
   * Apply a partial pose: { boneName: { position?, rotation?, scale? } }
   * (an array indexed by bone index also works). Unknown bones warn and are
   * skipped. Refreshes matrices with the last root matrix. Returns this.
   */
  setPose(pose) {
    if (!isObj(pose)) { this._warn('setPose: pose is not an object, ignored'); return this; }
    const keys = Array.isArray(pose) ? pose.map((_, i) => i) : Object.keys(pose);
    for (const key of keys) {
      const entry = pose[key];
      if (entry === null || entry === undefined) continue;
      const bone = typeof key === 'string' && this._boneMap instanceof Map && this._boneMap.has(key)
        ? this.bones[this._boneMap.get(key)] : this.getBone(key);
      if (!bone) { this._warn(`setPose: unknown bone "${key}", skipped`); continue; }
      if (!isObj(entry)) { this._warn(`setPose: pose for "${bone.name}" is not an object, skipped`); continue; }
      const warn = (m) => this._warn(m);
      if (!Array.isArray(bone.position)) bone.position = sanitizePosition(bone.position, bone.name, warn);
      if (!Array.isArray(bone.rotation)) bone.rotation = sanitizeRotation(bone.rotation, bone.name, warn);
      if (!Array.isArray(bone.scale)) bone.scale = sanitizeScale(bone.scale, bone.name, warn);
      // Fast path (the per-frame Animator case): finite arrays are copied
      // component-wise into the bone's existing arrays, no allocation.
      if ('position' in entry || 'translation' in entry) {
        const v = entry.position ?? entry.translation;
        if (isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2])) {
          bone.position[0] = clampCoord(v[0]); bone.position[1] = clampCoord(v[1]); bone.position[2] = clampCoord(v[2]);
        } else bone.position = sanitizePosition(v, `bone "${bone.name}"`, warn);
      }
      if ('rotation' in entry || 'quaternion' in entry || 'quat' in entry) {
        const v = entry.rotation ?? entry.quaternion ?? entry.quat;
        const len = isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2]) && finite(v[3])
          ? Math.hypot(v[0], v[1], v[2], v[3]) : 0;
        if (len > EPS) {
          bone.rotation[0] = v[0] / len; bone.rotation[1] = v[1] / len;
          bone.rotation[2] = v[2] / len; bone.rotation[3] = v[3] / len;
        } else bone.rotation = sanitizeRotation(v, `bone "${bone.name}"`, warn);
      }
      if ('scale' in entry) {
        const v = entry.scale;
        if (isObj(v) && finite(v[0]) && finite(v[1]) && finite(v[2])) {
          for (let i = 0; i < 3; i++) bone.scale[i] = clamp(Math.abs(v[i]), 1e-4, 1e4);
        } else {
          const sc = sanitizeScale(v, `bone "${bone.name}"`, warn);
          if (sc.some((n) => n < 0)) warn(`bone "${bone.name}": negative pose scale made positive`);
          for (let i = 0; i < 3; i++) bone.scale[i] = clamp(Math.abs(sc[i]), 1e-4, 1e4);
        }
      }
    }
    return this.update();
  }

  /** Current pose as { boneName: { position, rotation, scale } } copies. */
  getPose() {
    const out = {};
    for (const b of Array.isArray(this.bones) ? this.bones : []) {
      if (!b || typeof b.name !== 'string') continue;
      const entry = {
        position: Array.isArray(b.position) ? [...b.position] : [0, 0, 0],
        rotation: Array.isArray(b.rotation) ? [...b.rotation] : [0, 0, 0, 1],
        scale: Array.isArray(b.scale) ? [...b.scale] : [1, 1, 1],
      };
      if (b.name === '__proto__') Object.defineProperty(out, b.name, { value: entry, writable: true, enumerable: true, configurable: true });
      else out[b.name] = entry;
    }
    return out;
  }

  resetPose() {
    for (const b of Array.isArray(this.bones) ? this.bones : []) {
      if (b && typeof b.resetPose === 'function') b.resetPose();
    }
    return this.update();
  }

  /**
   * Recompute local/world/skin matrices (skin = world * inverseBind) and
   * hit/hurt box world positions. rootMatrix, when given, places the whole
   * rig (null resets it to identity; omitting it keeps the last one).
   * Returns this.
   */
  /** Ensure this.order is a permutation of bone indices; rebuild it
   *  (parents first, cycles appended) when it was mutated or bones were
   *  added/removed externally, instead of silently leaving stale matrices. */
  _validateOrder() {
    const n = this.bones.length;
    if (Array.isArray(this.order) && this.order.length === n) {
      if (!(this._orderStamp instanceof Int32Array) || this._orderStamp.length < n) {
        this._orderStamp = new Int32Array(n);
        this._orderGen = 0;
      }
      const gen = ++this._orderGen;
      if (gen >= 2147483647) { this._orderStamp.fill(0); this._orderGen = 1; }
      let ok = true;
      for (const i of this.order) {
        if (!Number.isInteger(i) || i < 0 || i >= n || this._orderStamp[i] === this._orderGen) { ok = false; break; }
        this._orderStamp[i] = this._orderGen;
      }
      if (ok) return;
    }
    const children = this.bones.map(() => []);
    const roots = [];
    this.bones.forEach((b, i) => {
      const p = b?.parentIndex;
      if (Number.isInteger(p) && p >= 0 && p < n && p !== i) children[p].push(i);
      else roots.push(i);
    });
    const order = [];
    const stack = roots.reverse();
    const placed = new Uint8Array(n);
    while (stack.length) {
      const i = stack.pop();
      if (placed[i]) continue;
      placed[i] = 1;
      order.push(i);
      const kids = children[i];
      for (let k = kids.length - 1; k >= 0; k--) stack.push(kids[k]);
    }
    for (let i = 0; i < n; i++) if (!placed[i]) order.push(i); // cycle members
    this.order = order;
  }

  update(rootMatrix) {
    if (!isObj(this._rootMatrix) || this._rootMatrix.length < 16) {
      this._rootMatrix = identityInto(M4());
    }
    if (rootMatrix !== undefined) {
      if (rootMatrix === null) {
        identityInto(this._rootMatrix);
        this._rootWarned = false;
      } else if (isObj(rootMatrix) && rootMatrix.length >= 16) {
        let rootOk = true;
        for (let i = 0; i < 16; i++) if (!finite(rootMatrix[i])) { rootOk = false; break; }
        if (rootOk) {
          for (let i = 0; i < 16; i++) this._rootMatrix[i] = rootMatrix[i];
          this._rootWarned = false;
        } else if (!this._rootWarned) {
          this._warn('update: invalid rootMatrix ignored, keeping previous');
          this._rootWarned = true;
        }
      } else if (!this._rootWarned) {
        this._warn('update: invalid rootMatrix ignored, keeping previous');
        this._rootWarned = true;
      }
    }
    if (!Array.isArray(this.bones)) this.bones = [];
    this._validateOrder();
    if (!(this.skinMatrices instanceof Float32Array) || this.skinMatrices.length !== this.bones.length * 16) {
      this.skinMatrices = new Float32Array(this.bones.length * 16);
    }
    for (const i of this.order) {
      const bone = this.bones[i];
      if (!bone) continue;
      // Direct mutation to NaN/huge TRS must not poison skin matrices.
      if (!Array.isArray(bone.position) || !finite(bone.position[0]) || !finite(bone.position[1]) || !finite(bone.position[2])) {
        bone.position = sanitizePosition(bone.position, bone.name, () => {});
      } else {
        bone.position[0] = clampCoord(bone.position[0]);
        bone.position[1] = clampCoord(bone.position[1]);
        bone.position[2] = clampCoord(bone.position[2]);
      }
      if (!Array.isArray(bone.rotation) || !finite(bone.rotation[0]) || !finite(bone.rotation[1])
        || !finite(bone.rotation[2]) || !finite(bone.rotation[3])) {
        bone.rotation = sanitizeRotation(bone.rotation, bone.name, () => {});
      } else {
        // Direct mutation to a non-unit quaternion would act as scale in
        // fromTRS; renormalize in place (authored/setPose values already are).
        const rl = Math.hypot(bone.rotation[0], bone.rotation[1], bone.rotation[2], bone.rotation[3]);
        if (rl < EPS) bone.rotation = [0, 0, 0, 1];
        else if (Math.abs(rl - 1) > 1e-6) {
          bone.rotation[0] /= rl; bone.rotation[1] /= rl;
          bone.rotation[2] /= rl; bone.rotation[3] /= rl;
        }
      }
      if (!Array.isArray(bone.scale) || !finite(bone.scale[0]) || !finite(bone.scale[1]) || !finite(bone.scale[2])) {
        bone.scale = sanitizeScale(bone.scale, bone.name, () => {});
      }
      // Clamp magnitude (sign kept: authored negative scale with
      // normalizeScale:false is legal) so a huge mutated scale cannot
      // overflow local/skin matrices to Infinity.
      for (let k = 0; k < 3; k++) {
        const s = bone.scale[k];
        bone.scale[k] = (s < 0 ? -1 : 1) * clamp(Math.abs(s), 1e-4, 1e6);
      }
      // Matrix buffers mutated to null/short/NaN must not throw or poison
      // skin matrices (inverseBindMatrix included).
      for (const key of ['localMatrix', 'worldMatrix', 'skinMatrix', 'inverseBindMatrix']) {
        const buf = bone[key];
        if (!isObj(buf) || buf.length !== 16) bone[key] = identityInto(M4());
      }
      let ibmOk = true;
      for (let k = 0; k < 16; k++) if (!finite(bone.inverseBindMatrix[k])) { ibmOk = false; break; }
      if (!ibmOk) bone.inverseBindMatrix = identityInto(M4());
      m4.fromTRS(bone.localMatrix, bone.position, bone.rotation, bone.scale);
      const parentBone = bone.parentIndex >= 0 ? this.bones[bone.parentIndex] : null;
      if (parentBone && isObj(parentBone.worldMatrix) && parentBone.worldMatrix.length === 16) {
        m4.mul(bone.worldMatrix, parentBone.worldMatrix, bone.localMatrix);
      } else {
        m4.mul(bone.worldMatrix, this._rootMatrix, bone.localMatrix);
      }
      m4.mul(bone.skinMatrix, bone.worldMatrix, bone.inverseBindMatrix);
      this.skinMatrices.set(bone.skinMatrix, i * 16);
    }
    for (const list of [this.hitboxes, this.hurtboxes]) {
      if (!Array.isArray(list)) continue;
      for (const box of list) {
        if (!box || typeof box !== 'object' || !Array.isArray(box.offset) || box.offset.length < 3
          || !Array.isArray(box.position) || box.position.length < 3) continue;
        const bone = this.bones[box.boneIndex];
        if (bone) this._updateBoxWorld(box, bone);
      }
    }
    return this;
  }

  /** Refresh a hit/hurt box's world shape from its bone (no allocation). */
  _updateBoxWorld(box, bone) {
    const m = bone.worldMatrix;
    putBoxPoint(m, box.offset, box.position);
    if (box.shape === 'capsule' && Array.isArray(box.offsetB) && box.offsetB.length >= 3
      && Array.isArray(box.positionB) && box.positionB.length >= 3) putBoxPoint(m, box.offsetB, box.positionB);
    if (box.shape === 'box' && Array.isArray(box.axes) && Array.isArray(box.worldHalfExtents)
      && Array.isArray(box.halfExtents)
      && box.axes.length >= 3 && box.axes.every((ax) => Array.isArray(ax) && ax.length >= 3)) {
      // World axes = normalized matrix columns; authored half extents scale
      // by each column's length (bone scale), so the OBB tracks the bone.
      for (let c = 0; c < 3; c++) {
        const x = m[c * 4], y = m[c * 4 + 1], z = m[c * 4 + 2];
        const len = Math.hypot(x, y, z);
        const inv = len > EPS ? 1 / len : 0;
        box.axes[c][0] = x * inv; box.axes[c][1] = y * inv; box.axes[c][2] = z * inv;
        if (finite(box.halfExtents[c])) {
          box.worldHalfExtents[c] = clamp(Math.abs(box.halfExtents[c]), 0.001, 100) * (len > EPS ? len : 1);
        }
      }
    }
  }

  /**
   * Skin matrices packed boneCount * 16, column-major. With `out`
   * (Float32Array) copies into it and returns it; without, returns the
   * live rig.skinMatrices buffer.
   */
  getSkinMatrices(out) {
    if (out === undefined || out === null) return this.skinMatrices;
    if (isObj(out) && typeof out.set === 'function' && out.length >= this.skinMatrices.length) {
      out.set(this.skinMatrices);
      return out;
    }
    this._warn('getSkinMatrices: out buffer too small or invalid, returning live buffer');
    return this.skinMatrices;
  }

  /** World position of a bone into out ([x,y,z] created when omitted). */
  boneWorldPosition(nameOrIndex, out) {
    const bone = this.getBone(nameOrIndex);
    if (!bone) { this._warn(`boneWorldPosition: unknown bone "${nameOrIndex}"`); return null; }
    const w = bone.worldMatrix;
    const target = (Array.isArray(out) || (isObj(out) && out.length >= 3)) ? out : [0, 0, 0];
    target[0] = w[12]; target[1] = w[13]; target[2] = w[14];
    return target;
  }

  /** Live world matrix of a bone (copy it if you need to keep it), or null. */
  boneWorldMatrix(nameOrIndex, out) {
    const bone = this.getBone(nameOrIndex);
    if (!bone) { this._warn(`boneWorldMatrix: unknown bone "${nameOrIndex}"`); return null; }
    if (isObj(out) && typeof out.set === 'function' && out.length >= 16) {
      out.set(bone.worldMatrix);
      return out;
    }
    return bone.worldMatrix;
  }

  /** Current joint Y extent in world space. */
  getHeight() {
    if (!this.bones.length) return 0;
    let lo = Infinity, hi = -Infinity;
    for (const b of this.bones) {
      lo = Math.min(lo, b.worldMatrix[13]);
      hi = Math.max(hi, b.worldMatrix[13]);
    }
    return Math.max(0, hi - lo);
  }

  _attachBox(kind, boneName, opts) {
    const bone = this.getBone(boneName);
    if (!bone) {
      const msg = `attach${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}: unknown bone "${boneName}", box not attached`;
      console.warn(`Four.js Rig: ${msg}`);
      this._warn(msg);
      return null;
    }
    const o = typeof opts === 'number' ? { radius: opts } : (isObj(opts) ? opts : {});
    const warn = (m) => this._warn(m);
    let radius = num(o.radius, kind === 'hit' ? 0.2 : 0.25);
    if (o.radius !== undefined && !(finite(o.radius) && o.radius > 0)) {
      radius = kind === 'hit' ? 0.2 : 0.25;
      warn(`attach${kind === 'hit' ? 'Hitbox' : 'Hurtbox'} on "${bone.name}": invalid radius, using ${radius}`);
    }
    radius = clamp(radius, 0.001, 100);
    const offset = sanitizePosition(o.offset ?? o.position, `${kind}box on "${bone.name}"`, warn);
    if (!Array.isArray(this.hitboxes)) this.hitboxes = [];
    if (!Array.isArray(this.hurtboxes)) this.hurtboxes = [];
    const list = kind === 'hit' ? this.hitboxes : this.hurtboxes;
    if (list.length >= 4096) {
      const msg = `attach${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}: box cap (4096) reached, box not attached`;
      console.warn(`Four.js Rig: ${msg}`);
      this._warn(msg);
      return null;
    }
    let name = typeof o.name === 'string' && o.name
      ? o.name : `${bone.name}${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}`;
    if (list.some((b) => b.name === name)) {
      let n = 2;
      while (list.some((b) => b.name === `${name}.${n}`)) n++;
      name = `${name}.${n}`;
    }
    // Shape: 'sphere' (default), 'capsule' (offset..offsetB swept by
    // radius; or offset + axis*length), 'box'/'obb' (halfExtents, or size).
    let shape = typeof o.shape === 'string' ? o.shape.toLowerCase() : 'sphere';
    if (shape === 'obb') shape = 'box';
    if (shape !== 'sphere' && shape !== 'capsule' && shape !== 'box') {
      warn(`attach box on "${bone.name}": unknown shape "${o.shape}", using sphere`);
      shape = 'sphere';
    }
    const box = {
      bone: bone.name,
      boneIndex: bone.index,
      radius,
      offset,
      active: o.active !== false,
      position: [0, 0, 0],
      kind,
      name,
      shape,
    };
    if (shape === 'capsule') {
      if (o.offsetB !== undefined || o.endOffset !== undefined || o.end !== undefined) {
        box.offsetB = sanitizePosition(o.offsetB ?? o.endOffset ?? o.end, `${kind}box end on "${bone.name}"`, warn);
      } else {
        const axis = sanitizePosition(o.axis ?? [0, 1, 0], `${kind}box axis on "${bone.name}"`, warn);
        const alen = Math.hypot(axis[0], axis[1], axis[2]) || 1;
        const length = clamp(num(o.length, radius * 2), 0, 100);
        box.offsetB = offset.map((n, i) => n + (axis[i] / alen) * length);
      }
      box.positionB = [0, 0, 0];
    } else if (shape === 'box') {
      const rawHalf = o.halfExtents ?? o.extents ??
        (o.size !== undefined ? sanitizePosition(o.size, `${kind}box size on "${bone.name}"`, warn).map((n) => n / 2) : undefined);
      const half = sanitizePosition(rawHalf ?? [radius, radius, radius], `${kind}box halfExtents on "${bone.name}"`, warn);
      box.halfExtents = half.map((n) => clamp(Math.abs(n), 0.001, 100));
      box.worldHalfExtents = [...box.halfExtents];
      box.axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      // Bounding-sphere radius, so sphere-only consumers still cover the box.
      box.radius = Math.hypot(box.halfExtents[0], box.halfExtents[1], box.halfExtents[2]);
    }
    // Combat fields pass through so attach-time tuning works without
    // CombatSystem having to stamp them on afterwards.
    if (finite(o.damage)) box.damage = o.damage;
    if (finite(o.cooldown) && o.cooldown >= 0) box.cooldown = o.cooldown;
    if (o.knockback !== undefined) box.knockback = o.knockback;
    this._updateBoxWorld(box, bone);
    list.push(box);
    return box;
  }

  /** Remove a hitbox by name or object. Returns true if one was removed. */
  removeHitbox(nameOrBox) { return this._removeBox(this.hitboxes, nameOrBox); }
  /** Remove a hurtbox by name or object. Returns true if one was removed. */
  removeHurtbox(nameOrBox) { return this._removeBox(this.hurtboxes, nameOrBox); }
  _removeBox(list, nameOrBox) {
    if (!Array.isArray(list)) return false;
    const i = list.findIndex((b) => b === nameOrBox || b?.name === nameOrBox);
    if (i < 0) return false;
    list.splice(i, 1);
    return true;
  }
  /** Remove all boxes (or only 'hit' / 'hurt'). Returns how many were removed. */
  clearBoxes(kind) {
    let n = 0;
    if (kind !== 'hurt') {
      if (Array.isArray(this.hitboxes)) { n += this.hitboxes.length; this.hitboxes.length = 0; }
      else this.hitboxes = [];
    }
    if (kind !== 'hit') {
      if (Array.isArray(this.hurtboxes)) { n += this.hurtboxes.length; this.hurtboxes.length = 0; }
      else this.hurtboxes = [];
    }
    return n;
  }

  /** Attach a hitbox to a bone: opts {radius, offset, active, name,
   *  shape:'sphere'|'capsule'|'box', offsetB|axis+length (capsule),
   *  halfExtents|size (box), damage, knockback, cooldown}.
   *  Invalid bone warns, returns null. */
  attachHitbox(boneName, opts = {}) { return this._attachBox('hit', boneName, opts); }

  /** Attach a hurtbox to a bone (same opts as attachHitbox). */
  attachHurtbox(boneName, opts = {}) { return this._attachBox('hurt', boneName, opts); }

  /**
   * Dynamic skinned bounds from current skin matrices.
   * positions: flat xyz array; skinIndices/skinWeights: 4 influences per
   * vertex (omit both for raw, unskinned bounds). Malformed weights/indices
   * and NaN positions are sanitized/skipped and counted in
   * rig.boundsWarningCount (plus one summary entry in rig.warnings);
   * rig.bounds { min, max, center, radius } is always finite.
   * Returns rig.bounds.
   */
  updateBounds(positions, skinIndices, skinWeights) {
    try {
      return this._updateBounds(positions, skinIndices, skinWeights);
    } catch (e) {
      this.boundsWarningCount = 1;
      this._warn(`updateBounds failed (${e?.message || e}); bounds reset`);
      this.bounds.min = [0, 0, 0];
      this.bounds.max = [0, 0, 0];
      this.bounds.center = [0, 0, 0];
      this.bounds.radius = 0;
      return this.bounds;
    }
  }

  _updateBounds(positions, skinIndices, skinWeights) {
    this.update();
    let warningCount = 0;
    const vertexCount = isObj(positions) && typeof positions.length === 'number' && Number.isFinite(positions.length)
      ? Math.min(4000000, Math.floor(positions.length / 3)) : 0;
    if (!vertexCount) {
      this.boundsWarningCount = 1;
      this._warn('updateBounds: no positions supplied, bounds reset');
      this.bounds.min = [0, 0, 0];
      this.bounds.max = [0, 0, 0];
      this.bounds.center = [0, 0, 0];
      this.bounds.radius = 0;
      return this.bounds;
    }

    const hasSkin = (isObj(skinIndices) && skinIndices.length > 0) ||
                    (isObj(skinWeights) && skinWeights.length > 0);
    let skin = null;
    let skinVertices = 0;
    if (hasSkin) {
      const slice4 = (v) => {
        if (!isObj(v)) return v;
        const n = Math.min(v.length, vertexCount * 4);
        return typeof v.subarray === 'function' ? v.subarray(0, n) : Array.from(v).slice(0, n);
      };
      skin = normalizeSkinWeights(slice4(skinIndices), slice4(skinWeights), this.bones.length);
      warningCount += skin.warningCount;
      skinVertices = Math.floor(skin.weights.length / 4);
      if (skinVertices < vertexCount) {
        warningCount++;
        skinVertices = Math.min(skinVertices, vertexCount);
      }
    }

    // Float64 scratch: Float32 turned large-but-finite positions into
    // Infinity and poisoned the radius pass.
    if (!(this._boundsScratch instanceof Float64Array) || this._boundsScratch.length < vertexCount * 3) {
      this._boundsScratch = new Float64Array(vertexCount * 3);
    }
    const scratch = this._boundsScratch;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    let valid = 0;
    const tmp = [0, 0, 0];

    for (let v = 0; v < vertexCount; v++) {
      const px = positions[v * 3], py = positions[v * 3 + 1], pz = positions[v * 3 + 2];
      if (!finite(px) || !finite(py) || !finite(pz)) { warningCount++; continue; }
      let x = px, y = py, z = pz;
      if (skin && v < skinVertices && this.bones.length) {
        x = 0; y = 0; z = 0;
        let applied = 0;
        for (let s = 0; s < 4; s++) {
          const w = skin.weights[v * 4 + s];
          if (!(w > 0)) continue;
          const bone = this.bones[skin.indices[v * 4 + s]];
          if (!bone) continue;
          tmp[0] = px; tmp[1] = py; tmp[2] = pz;
          const p = m4.transformPoint(bone.skinMatrix, tmp);
          x += p[0] * w; y += p[1] * w; z += p[2] * w;
          applied += w;
        }
        if (applied <= EPS || !finite(x) || !finite(y) || !finite(z)) {
          warningCount++;
          x = px; y = py; z = pz;
        }
      }
      scratch[valid * 3] = x;
      scratch[valid * 3 + 1] = y;
      scratch[valid * 3 + 2] = z;
      valid++;
      if (x < min[0]) min[0] = x;
      if (y < min[1]) min[1] = y;
      if (z < min[2]) min[2] = z;
      if (x > max[0]) max[0] = x;
      if (y > max[1]) max[1] = y;
      if (z > max[2]) max[2] = z;
    }

    if (!valid) {
      this.boundsWarningCount = warningCount || 1;
      this._warn('updateBounds: no finite positions, bounds reset');
      this.bounds.min = [0, 0, 0];
      this.bounds.max = [0, 0, 0];
      this.bounds.center = [0, 0, 0];
      this.bounds.radius = 0;
      return this.bounds;
    }

    // min/2 + max/2, not (min+max)/2: same-sign huge extremes overflow.
    const center = [min[0] / 2 + max[0] / 2, min[1] / 2 + max[1] / 2, min[2] / 2 + max[2] / 2];
    let radius = 0;
    for (let v = 0; v < valid; v++) {
      const dx = scratch[v * 3] - center[0];
      const dy = scratch[v * 3 + 1] - center[1];
      const dz = scratch[v * 3 + 2] - center[2];
      const d = Math.hypot(dx, dy, dz);
      if (d > radius) radius = d;
    }
    this.bounds.min = min;
    this.bounds.max = max;
    this.bounds.center = center;
    this.bounds.radius = finite(radius) ? radius : Number.MAX_VALUE;
    this.boundsWarningCount = warningCount;
    if (warningCount) {
      this._warn(`updateBounds: sanitized ${warningCount} malformed skin/position entr${warningCount === 1 ? 'y' : 'ies'}`);
    }
    return this.bounds;
  }

  /**
   * Plausible ~1.8m humanoid in T-pose bind, standard bone names.
   * opts: { name, height|targetHeight (default 1.8), scale, position, rotation }
   * Head joint sits at head-center height (~1.66m at 1.8m tall).
   */
  static humanoid(opts = {}) {
    const o = isObj(opts) ? opts : {};
    let height = o.height ?? o.targetHeight ?? 1.8;
    if (!(finite(height) && height > 0)) height = 1.8;
    height = Math.min(100, Math.max(0.01, height));
    let factor = height / 1.8;
    if (finite(o.scale) && o.scale > 0) factor *= Math.min(100, Math.max(0.001, o.scale));
    const rootPos = sanitizePosition(o.position, 'humanoid root', () => {})
      .map((n) => n / factor);
    const B = (name, parent, position) => ({ name, parent, position });
    const bones = [
      B('Root', null, rootPos),
      B('Hips', 'Root', [0, 1.00, 0]),
      B('Spine', 'Hips', [0, 0.16, 0]),
      B('Chest', 'Spine', [0, 0.18, 0]),
      B('Head', 'Chest', [0, 0.32, 0]),
      B('ShoulderL', 'Chest', [0.09, 0.18, 0]),
      B('UpperArmL', 'ShoulderL', [0.13, 0, 0]),
      B('ForearmL', 'UpperArmL', [0.28, 0, 0]),
      B('HandL', 'ForearmL', [0.26, 0, 0]),
      B('ShoulderR', 'Chest', [-0.09, 0.18, 0]),
      B('UpperArmR', 'ShoulderR', [-0.13, 0, 0]),
      B('ForearmR', 'UpperArmR', [-0.28, 0, 0]),
      B('HandR', 'ForearmR', [-0.26, 0, 0]),
      B('ThighL', 'Hips', [0.10, -0.04, 0]),
      B('ShinL', 'ThighL', [0, -0.44, 0]),
      B('FootL', 'ShinL', [0, -0.44, 0]),
      B('ToeL', 'FootL', [0, -0.05, 0.15]),
      B('ThighR', 'Hips', [-0.10, -0.04, 0]),
      B('ShinR', 'ThighR', [0, -0.44, 0]),
      B('FootR', 'ShinR', [0, -0.44, 0]),
      B('ToeR', 'FootR', [0, -0.05, 0.15]),
    ];
    if (o.rotation !== undefined) bones[0].rotation = o.rotation;
    return new Rig({
      name: typeof o.name === 'string' && o.name ? o.name : 'Humanoid',
      bones,
      scale: factor,
    });
  }
}
