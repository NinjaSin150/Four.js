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

/** Read a raw xyz from array / typed array / {x,y,z}; null when absent. */
function rawXYZ(v) {
  if (v === undefined || v === null) return null;
  if (isObj(v) && 'x' in v) return [v.x, v.y, v.z];
  if (isObj(v) && typeof v[Symbol.iterator] === 'function') {
    const a = Array.from(v);
    return [a[0], a[1], a[2]];
  }
  return undefined; // present but unreadable
}

function sanitizePosition(v, label, warn) {
  const raw = rawXYZ(v);
  if (raw === null) return [0, 0, 0];
  if (raw === undefined) { warn(`${label}: unreadable position, using [0,0,0]`); return [0, 0, 0]; }
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    if (finite(raw[i])) out[i] = raw[i];
    else if (raw[i] !== undefined) warn(`${label}: non-finite position component ${i}, using 0`);
  }
  return out;
}

function sanitizeRotation(v, label, warn) {
  if (v === undefined || v === null) return [0, 0, 0, 1];
  let raw = null;
  if (isObj(v) && 'x' in v) raw = [v.x, v.y, v.z, v.w];
  else if (isObj(v) && typeof v[Symbol.iterator] === 'function') raw = Array.from(v);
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
    this.position = [...this.bindPosition];
    this.rotation = [...this.bindRotation];
    this.scale = [...this.bindScale];
    return this;
  }
  /** Partial local pose update; missing fields keep their current value. */
  setPose(pose = {}) {
    if (!isObj(pose)) return this;
    const quiet = () => {};
    if ('position' in pose || 'translation' in pose) {
      this.position = sanitizePosition(pose.position ?? pose.translation, this.name, quiet);
    }
    if ('rotation' in pose || 'quaternion' in pose || 'quat' in pose) {
      this.rotation = sanitizeRotation(pose.rotation ?? pose.quaternion ?? pose.quat, this.name, quiet);
    }
    if ('scale' in pose) {
      const s = sanitizeScale(pose.scale, this.name, quiet);
      this.scale = s.map((n) => clamp(Math.abs(n), 1e-4, 1e4));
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
      for (const row of v) { const r = Array.from(row); for (let i = 0; i < 4; i++) out.push(r[i]); }
      return out;
    }
    return Array.from(v);
  };
  const idxIn = flatten(skinIndices);
  const wIn = flatten(skinWeights);
  let warnings = 0;
  const messages = [];
  const note = (msg) => { warnings++; if (messages.length < 20) messages.push(msg); };

  const vertexCount = Math.ceil(Math.max(idxIn.length, wIn.length) / 4);
  if (idxIn.length && wIn.length && idxIn.length !== wIn.length) {
    note(`skinIndices/skinWeights length mismatch (${idxIn.length} vs ${wIn.length})`);
  }
  if ((idxIn.length % 4) || (wIn.length % 4)) note('skin data length is not a multiple of 4, padded');

  const indices = bones > 65535 ? new Uint32Array(vertexCount * 4) : new Uint16Array(vertexCount * 4);
  const weights = new Float32Array(vertexCount * 4);

  for (let v = 0; v < vertexCount; v++) {
    if (bones === 0) { note(`vertex ${v}: no bones to skin to`); continue; }
    const merged = []; // [boneIndex, weight]
    let firstValid = -1;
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
      const hit = merged.find((m) => m[0] === idx);
      if (hit) hit[1] += w; else merged.push([idx, w]);
    }
    let sum = 0;
    for (const m of merged) sum += m[1];
    if (sum <= EPS) {
      note(`vertex ${v}: zero-sum weights, pinned to bone ${firstValid >= 0 ? firstValid : 0}`);
      indices[v * 4] = firstValid >= 0 ? firstValid : 0;
      weights[v * 4] = 1;
      continue;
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
    this._boundsScratch = new Float32Array(0);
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

  _warn(msg) { this.warnings.push(String(msg)); }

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

    // --- parse + sanitize each bone ---------------------------------------
    const raw = bonesIn.map((input, i) => {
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
    this.bounds.center = min.map((n, k) => (n + max[k]) / 2);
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
    if (typeof nameOrIndex === 'number') {
      return Number.isInteger(nameOrIndex) && nameOrIndex >= 0 && nameOrIndex < this.bones.length
        ? nameOrIndex : -1;
    }
    if (typeof nameOrIndex === 'string' && this._boneMap.has(nameOrIndex)) {
      return this._boneMap.get(nameOrIndex);
    }
    if (nameOrIndex instanceof Bone) return this.boneIndex(nameOrIndex.index);
    return -1;
  }

  /**
   * Apply a partial pose: { boneName: { position?, rotation?, scale? } }
   * (an array indexed by bone index also works). Unknown bones warn and are
   * skipped. Refreshes matrices with the last root matrix. Returns this.
   */
  setPose(pose) {
    if (!isObj(pose)) { this._warn('setPose: pose is not an object, ignored'); return this; }
    const entries = Array.isArray(pose)
      ? pose.map((entry, i) => [i, entry])
      : Object.entries(pose);
    for (const [key, entry] of entries) {
      if (entry === null || entry === undefined) continue;
      const bone = this.getBone(key);
      if (!bone) { this._warn(`setPose: unknown bone "${key}", skipped`); continue; }
      if (!isObj(entry)) { this._warn(`setPose: pose for "${bone.name}" is not an object, skipped`); continue; }
      const warn = (m) => this._warn(m);
      if ('position' in entry || 'translation' in entry) {
        bone.position = sanitizePosition(entry.position ?? entry.translation, `bone "${bone.name}"`, warn);
      }
      if ('rotation' in entry || 'quaternion' in entry || 'quat' in entry) {
        bone.rotation = sanitizeRotation(entry.rotation ?? entry.quaternion ?? entry.quat, `bone "${bone.name}"`, warn);
      }
      if ('scale' in entry) {
        const s = sanitizeScale(entry.scale, `bone "${bone.name}"`, warn);
        if (s.some((n) => n < 0)) warn(`bone "${bone.name}": negative pose scale made positive`);
        bone.scale = s.map((n) => clamp(Math.abs(n), 1e-4, 1e4));
      }
    }
    return this.update();
  }

  /** Current pose as { boneName: { position, rotation, scale } } copies. */
  getPose() {
    const out = {};
    for (const b of this.bones) {
      out[b.name] = { position: [...b.position], rotation: [...b.rotation], scale: [...b.scale] };
    }
    return out;
  }

  resetPose() {
    for (const b of this.bones) b.resetPose();
    return this.update();
  }

  /**
   * Recompute local/world/skin matrices (skin = world * inverseBind) and
   * hit/hurt box world positions. rootMatrix, when given, places the whole
   * rig (null resets it to identity; omitting it keeps the last one).
   * Returns this.
   */
  update(rootMatrix) {
    if (rootMatrix !== undefined) {
      if (rootMatrix === null) {
        identityInto(this._rootMatrix);
        this._rootWarned = false;
      } else if (isObj(rootMatrix) && rootMatrix.length >= 16 &&
                 Array.from({ length: 16 }, (_, i) => rootMatrix[i]).every(finite)) {
        for (let i = 0; i < 16; i++) this._rootMatrix[i] = rootMatrix[i];
        this._rootWarned = false;
      } else if (!this._rootWarned) {
        this._warn('update: invalid rootMatrix ignored, keeping previous');
        this._rootWarned = true;
      }
    }
    for (const i of this.order) {
      const bone = this.bones[i];
      if (!bone) continue;
      m4.fromTRS(bone.localMatrix, bone.position, bone.rotation, bone.scale);
      if (bone.parentIndex >= 0 && this.bones[bone.parentIndex]) {
        m4.mul(bone.worldMatrix, this.bones[bone.parentIndex].worldMatrix, bone.localMatrix);
      } else {
        m4.mul(bone.worldMatrix, this._rootMatrix, bone.localMatrix);
      }
      m4.mul(bone.skinMatrix, bone.worldMatrix, bone.inverseBindMatrix);
      this.skinMatrices.set(bone.skinMatrix, i * 16);
    }
    for (const box of [...this.hitboxes, ...this.hurtboxes]) {
      const bone = this.bones[box.boneIndex];
      if (!bone) continue;
      const p = m4.transformPoint(bone.worldMatrix, box.offset);
      box.position[0] = p[0]; box.position[1] = p[1]; box.position[2] = p[2];
    }
    return this;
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
    const list = kind === 'hit' ? this.hitboxes : this.hurtboxes;
    let name = typeof o.name === 'string' && o.name
      ? o.name : `${bone.name}${kind === 'hit' ? 'Hitbox' : 'Hurtbox'}`;
    if (list.some((b) => b.name === name)) {
      let n = 2;
      while (list.some((b) => b.name === `${name}.${n}`)) n++;
      name = `${name}.${n}`;
    }
    const p = m4.transformPoint(bone.worldMatrix, offset);
    const box = {
      bone: bone.name,
      boneIndex: bone.index,
      radius,
      offset,
      active: o.active !== false,
      position: [p[0], p[1], p[2]],
      kind,
      name,
    };
    list.push(box);
    return box;
  }

  /** Attach a spherical hitbox to a bone. Invalid bone warns, returns null. */
  attachHitbox(boneName, opts = {}) { return this._attachBox('hit', boneName, opts); }

  /** Attach a spherical hurtbox to a bone. Invalid bone warns, returns null. */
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
    const vertexCount = isObj(positions) && typeof positions.length === 'number'
      ? Math.floor(positions.length / 3) : 0;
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

    if (this._boundsScratch.length < vertexCount * 3) {
      this._boundsScratch = new Float32Array(vertexCount * 3);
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

    const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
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
    this.bounds.radius = finite(radius) ? radius : 0;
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
    let factor = height / 1.8;
    if (finite(o.scale) && o.scale > 0) factor *= o.scale;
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
