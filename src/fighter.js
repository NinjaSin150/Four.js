// Four.js v2 — procedural armored fighter, skinned to Rig.humanoid().
//
// Design decision: NO vertex colors (the material system has none), so the
// fighter is two merged geometries sharing one rig:
//   parts[0]  dark faceted armor plates   (MAT.armor)
//   parts[1]  emissive accent trim        (MAT.neon) — visor slit, chest core,
//             belt line, pauldron strips, gauntlet rings, shin stripes
// `geometry`/`material` alias parts[0] for single-mesh callers; spawn both
// parts with the same entity.rig for the full look. Every vertex is rigidly
// weighted (1.0) to its body segment's bone — armored plates moving as rigid
// shells is intentional and reads clean in motion, no candy-wrapper joints.
//
// Geometry is built in bind pose from the rig's actual bone world positions
// (after rig.update()), so it aligns whatever proportions humanoid() uses.
// Bone lookup is alias-tolerant (upperArmL / LeftUpperArm / arm_l / ...);
// any joint the rig doesn't expose falls back to a proportional estimate so
// the mesh never collapses. skinIndices/skinWeights are Float32Array x4.

import { Rig } from './rig.js';
import { MAT } from './materials.js';
import { icosphere } from './geometry.js';
import { colorToRGB } from './math.js';

// ---------------------------------------------------------------- skeleton
const ALIASES = {
  hips: ['hips', 'pelvis', 'root', 'hip', 'pelvisbone'],
  spine: ['spine', 'spine1', 'lowerback', 'abdomen', 'waist'],
  chest: ['chest', 'spine2', 'spine3', 'upperchest', 'torso', 'upperback'],
  neck: ['neck'],
  head: ['head', 'skull'],
  shoulderL: ['shoulderl', 'lshoulder', 'claviclel', 'lclavicle'],
  shoulderR: ['shoulderr', 'rshoulder', 'clavicler', 'rclavicle'],
  upperArmL: ['upperarml', 'lupperarm', 'arml', 'larm', 'bicepl'],
  upperArmR: ['upperarmr', 'rupperarm', 'armr', 'rarm', 'bicepr'],
  forearmL: ['forearml', 'lforearm', 'elbowl', 'lelbow', 'lowerarml'],
  forearmR: ['forearmr', 'rforearm', 'elbowr', 'relbow', 'lowerarmr'],
  handL: ['handl', 'lhand', 'wristl', 'lwrist', 'fistl'],
  handR: ['handr', 'rhand', 'wristr', 'rwrist', 'fistr'],
  thighL: ['thighl', 'lthigh', 'upperlegl', 'lupperleg', 'hipl', 'legl'],
  thighR: ['thighr', 'rthigh', 'upperlegr', 'rupperleg', 'hipr', 'legr'],
  shinL: ['shinl', 'lshin', 'lowerlegl', 'llowerleg', 'kneel', 'lknee', 'calfl'],
  shinR: ['shinr', 'rshin', 'lowerlegr', 'rlowerleg', 'kneer', 'rknee', 'calfr'],
  footL: ['footl', 'lfoot', 'anklel', 'lankle', 'bootl'],
  footR: ['footr', 'rfoot', 'ankler', 'rankle', 'bootr'],
};

function canon(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
    .replace(/left/g, 'l').replace(/right/g, 'r').replace(/^mixamorig/, '');
}

function asVec3(v) {
  if (!v) return null;
  const a = Array.isArray(v) || ArrayBuffer.isView(v) ? [v[0], v[1], v[2]] : [v.x, v.y, v.z];
  return a.every(Number.isFinite) ? a : null;
}

function boneWorldPos(bone, bones, depth = 0) {
  if (!bone || depth > 32) return null;
  for (const k of ['worldPosition', 'worldPos', 'bindWorldPosition']) {
    const p = asVec3(bone[k]);
    if (p) return p;
  }
  for (const k of ['worldMatrix', 'matrixWorld', 'world', 'bindMatrix', 'matrix']) {
    const m = bone[k];
    if (m && m.length >= 16 && [m[12], m[13], m[14]].every(Number.isFinite)) {
      return [m[12], m[13], m[14]];
    }
  }
  const local = asVec3(bone.position) || asVec3(bone.offset) || asVec3(bone.translation) || asVec3(bone.pos);
  if (!local) return null;
  // Local offset + parent chain = world. Root bones have no parent.
  let parent = bone.parent;
  if (typeof parent === 'number') parent = bones[parent];
  else if (typeof parent === 'string') parent = bones.find((b) => b.name === parent);
  if (parent && parent !== bone) {
    const pp = boneWorldPos(parent, bones, depth + 1);
    if (pp) return [pp[0] + local[0], pp[1] + local[1], pp[2] + local[2]];
  }
  return local;
}

function resolveSkeleton(rig, heightHint) {
  const rawBones = rig?.bones || rig?.skeleton?.bones || rig?.joints || rig?.boneList || [];
  const bones = Array.isArray(rawBones) ? rawBones : [];
  const joints = {}; // canonical -> { index, pos }
  const byCanon = new Map();
  bones.forEach((bone, i) => {
    const key = canon(bone?.name ?? bone?.id ?? i);
    // Skin indices must address a real bone; a bogus bone.index falls back
    // to the array position instead of skinning to garbage.
    const idx = Number.isInteger(bone?.index) && bone.index >= 0 && bone.index < bones.length
      ? bone.index : i;
    if (!byCanon.has(key)) byCanon.set(key, { bone, index: idx });
  });
  for (const [joint, names] of Object.entries(ALIASES)) {
    for (const n of names) {
      const hit = byCanon.get(n);
      if (!hit) continue;
      const pos = boneWorldPos(hit.bone, bones);
      if (pos) { joints[joint] = { index: hit.index, pos }; break; }
    }
  }
  // Proportional fallback (1.8 m reference, A-pose) for anything missing.
  const H = heightHint || 1.8;
  const u = H / 1.8;
  const fb = {
    hips: [0, 0.98 * u, 0], spine: [0, 1.14 * u, 0], chest: [0, 1.34 * u, 0],
    neck: [0, 1.52 * u, 0], head: [0, 1.64 * u, 0],
    shoulderL: [0.2 * u, 1.47 * u, 0], shoulderR: [-0.2 * u, 1.47 * u, 0],
    upperArmL: [0.24 * u, 1.45 * u, 0], upperArmR: [-0.24 * u, 1.45 * u, 0],
    forearmL: [0.47 * u, 1.24 * u, 0], forearmR: [-0.47 * u, 1.24 * u, 0],
    handL: [0.66 * u, 1.06 * u, 0], handR: [-0.66 * u, 1.06 * u, 0],
    thighL: [0.11 * u, 0.94 * u, 0], thighR: [-0.11 * u, 0.94 * u, 0],
    shinL: [0.13 * u, 0.5 * u, 0], shinR: [-0.13 * u, 0.5 * u, 0],
    footL: [0.14 * u, 0.09 * u, 0], footR: [-0.14 * u, 0.09 * u, 0],
  };
  const fallbackBone = { neck: 'chest', shoulderL: 'chest', shoulderR: 'chest', head: 'chest' };
  for (const [joint, pos] of Object.entries(fb)) {
    if (!joints[joint]) {
      const near = fallbackBone[joint];
      joints[joint] = { index: (near && joints[near]?.index) ?? joints.hips?.index ?? 0, pos, fallback: true };
    }
  }
  return { joints, boneCount: bones.length };
}

// ------------------------------------------------------------------- bucket
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 && Number.isFinite(l) ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };

class Bucket {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.idx = []; this.skin = []; }
  vert(p, n, u, v, bone) {
    const f = (x) => (Number.isFinite(x) ? Math.min(1e6, Math.max(-1e6, x)) : 0);
    this.pos.push(f(p[0]), f(p[1]), f(p[2]));
    this.nor.push(f(n[0]), f(n[1]), f(n[2]));
    this.uv.push(u, v);
    this.skin.push(bone);
    return this.pos.length / 3 - 1;
  }
  quad(a, b, c, d, bone) { // a-b-c-d around the face, flat normal
    const n = norm(cross(sub(b, a), sub(d, a)));
    const i0 = this.vert(a, n, 0, 0, bone), i1 = this.vert(b, n, 1, 0, bone);
    const i2 = this.vert(c, n, 1, 1, bone), i3 = this.vert(d, n, 0, 1, bone);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }
  /** Tapered armored plate from a to b (width/depth at each end). */
  plate(a, b, w0, d0, w1, d1, bone) {
    const dir = norm(sub(b, a));
    let side = cross(dir, [0, 0, 1]);
    if (Math.hypot(...side) < 0.05) side = cross(dir, [0, 1, 0]);
    side = norm(side);
    const fwd = norm(cross(dir, side));
    const corner = (c, w, d, sw, sd) => add(c, add(mul(side, sw * w / 2), mul(fwd, sd * d / 2)));
    const A = [corner(a, w0, d0, -1, -1), corner(a, w0, d0, 1, -1), corner(a, w0, d0, 1, 1), corner(a, w0, d0, -1, 1)];
    const B = [corner(b, w1, d1, -1, -1), corner(b, w1, d1, 1, -1), corner(b, w1, d1, 1, 1), corner(b, w1, d1, -1, 1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], bone);
    }
    this.quad(A[3], A[2], A[1], A[0], bone);
    this.quad(B[0], B[1], B[2], B[3], bone);
  }
  /** Faceted prism (limb armor / underlayer) from a to b. */
  prism(a, b, r0, r1, bone, sides = 8, squash = 1) {
    const dir = norm(sub(b, a));
    let side = cross(dir, [0, 0, 1]);
    if (Math.hypot(...side) < 0.05) side = cross(dir, [0, 1, 0]);
    side = norm(side);
    const fwd = norm(cross(dir, side));
    const ring = (c, r) => Array.from({ length: sides }, (_, i) => {
      const t = (i / sides) * Math.PI * 2 + Math.PI / sides;
      return add(c, add(mul(side, Math.cos(t) * r), mul(fwd, Math.sin(t) * r * squash)));
    });
    const A = ring(a, r0), B = ring(b, r1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(A[i], A[j], B[j], B[i], bone);
    }
    for (let i = 1; i < sides - 1; i++) {
      this.quad(A[0], A[i + 1], A[i], A[i], bone); // degenerate quad = cap tri
      this.quad(B[0], B[i], B[i + 1], B[i + 1], bone);
    }
  }
  /** Axis-aligned (optionally basis-rotated) box. */
  box(center, size, bone, axes = null) {
    const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const [ax, ay, az] = axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const c = (sx, sy, sz) => add(center, add(add(mul(ax, sx * hx), mul(ay, sy * hy)), mul(az, sz * hz)));
    const p = [c(-1, -1, -1), c(1, -1, -1), c(1, 1, -1), c(-1, 1, -1),
               c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)];
    this.quad(p[4], p[5], p[6], p[7], bone); // front
    this.quad(p[1], p[0], p[3], p[2], bone); // back
    this.quad(p[7], p[6], p[2], p[3], bone); // top
    this.quad(p[0], p[1], p[5], p[4], bone); // bottom
    this.quad(p[5], p[1], p[2], p[6], bone); // right
    this.quad(p[0], p[4], p[7], p[3], bone); // left
  }
  /** Squashed icosphere shell — pauldrons, helmet dome, knee guards. */
  shell(center, r, scale, bone) {
    scale = scale.map((n) => (Number.isFinite(n) && n !== 0 ? n : 1));
    const g = icosphere(Number.isFinite(r) && r > 0 ? r : 0.01, 1);
    const base = this.pos.length / 3;
    for (let i = 0; i < g.positions.length; i += 3) {
      const p = [center[0] + g.positions[i] * scale[0],
                 center[1] + g.positions[i + 1] * scale[1],
                 center[2] + g.positions[i + 2] * scale[2]];
      const n = norm([g.normals[i] / scale[0], g.normals[i + 1] / scale[1], g.normals[i + 2] / scale[2]]);
      this.vert(p, n, g.uvs[(i / 3) * 2], g.uvs[(i / 3) * 2 + 1], bone);
    }
    for (const ix of g.indices) this.idx.push(base + ix);
  }
  build(name) {
    const count = this.pos.length / 3;
    const positions = new Float32Array(this.pos);
    const skinIndices = new Float32Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      skinIndices[i * 4] = this.skin[i];
      skinWeights[i * 4] = 1;
    }
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < positions.length; i += 3) {
      if (!Number.isFinite(positions[i]) || !Number.isFinite(positions[i + 1]) || !Number.isFinite(positions[i + 2])) continue;
      x0 = Math.min(x0, positions[i]); y0 = Math.min(y0, positions[i + 1]); z0 = Math.min(z0, positions[i + 2]);
      x1 = Math.max(x1, positions[i]); y1 = Math.max(y1, positions[i + 1]); z1 = Math.max(z1, positions[i + 2]);
    }
    if (x0 > x1) { x0 = y0 = z0 = x1 = y1 = z1 = 0; } // empty bucket: finite aabb
    return {
      name, positions, normals: new Float32Array(this.nor), uvs: new Float32Array(this.uv),
      indices: count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
      skinIndices, skinWeights,
      skinIndex: skinIndices, skinWeight: skinWeights, // alias spellings
      skinned: true,
      aabb: [[x0, y0, z0], [x1, y1, z1]],
      lods: [], // never decimate: LOD clustering would drop skin attributes
    };
  }
}

// ------------------------------------------------------------------- fighter
/**
 * createFighter({ color, accent, height }) -> { rig, geometry, material, parts }
 * color: armor plate color, accent: emissive trim color (array/hex/css).
 * Spawn every part with entity.rig = rig (and lod:false) for the full look.
 */
export function createFighter(opts = {}) {
  const { color, accent } = opts && typeof opts === 'object' ? opts : {};
  // Malformed height (null/NaN/negative/absurd) falls back to the default
  // humanoid instead of producing a collapsed or gigantic mesh.
  const rawHeight = opts && typeof opts === 'object' ? opts.height : undefined;
  const height = Number.isFinite(rawHeight) && rawHeight > 0
    ? Math.min(20, Math.max(0.1, rawHeight)) : undefined;
  let rig = height ? Rig.humanoid({ height }) : Rig.humanoid();
  rig?.update?.();
  let { joints, boneCount } = resolveSkeleton(rig, height);
  if (!Number.isFinite(joints.head.pos[1]) || joints.head.pos[1] < 0.2) {
    rig = Rig.humanoid(); // height option shape rejected — retry bare
    rig?.update?.();
    ({ joints, boneCount } = resolveSkeleton(rig, height));
  }
  const J = (n) => joints[n].pos;
  const B = (n) => joints[n].index;
  const measured = Math.max(0.5, J('head')[1] + 0.14 - Math.min(0, J('footL')[1] - 0.09));
  const u = measured / 1.8; // unit scale: all plate sizes authored at 1.8 m
  const armor = new Bucket();
  const trim = new Bucket();
  const off = (p, x, y, z) => [p[0] + x * u, p[1] + y * u, p[2] + z * u];

  // ---- torso: layered plates, widest at the chest, pinched waist
  const hips = J('hips'), spine = J('spine'), chest = J('chest'), neck = J('neck'), head = J('head');
  armor.plate(off(hips, 0, -0.1, 0), spine, 0.35 * u, 0.23 * u, 0.29 * u, 0.2 * u, B('hips'));
  armor.plate(spine, lerp3(spine, chest, 0.45), 0.27 * u, 0.19 * u, 0.33 * u, 0.22 * u, B('spine'));
  armor.plate(lerp3(spine, chest, 0.4), off(chest, 0, 0.17, 0), 0.36 * u, 0.24 * u, 0.5 * u, 0.28 * u, B('chest'));
  // pec plates + sternum seam + glowing core
  for (const s of [-1, 1]) {
    const tilt = 0.32;
    armor.box(off(chest, s * 0.125, 0.07, 0.135), [0.21 * u, 0.17 * u, 0.045 * u], B('chest'),
      [[1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]]);
    trim.box(off(chest, s * 0.19, -0.02, 0.145), [0.018 * u, 0.16 * u, 0.014 * u], B('chest'));
  }
  trim.box(off(chest, 0, 0.02, 0.15), [0.02 * u, 0.24 * u, 0.016 * u], B('chest'));
  trim.prism(off(chest, 0, 0.05, 0.145), off(chest, 0, 0.05, 0.185), 0.042 * u, 0.042 * u, B('chest'), 12);
  armor.prism(off(chest, 0, 0.05, 0.13), off(chest, 0, 0.05, 0.155), 0.058 * u, 0.058 * u, B('chest'), 12);
  // back plate + spine light
  armor.box(off(chest, 0, 0.05, -0.145), [0.34 * u, 0.3 * u, 0.04 * u], B('chest'));
  trim.box(off(chest, 0, 0.02, -0.17), [0.022 * u, 0.34 * u, 0.014 * u], B('chest'));
  // belt line + hip skirts + loin guard
  trim.plate(off(hips, 0, 0.015, 0), off(hips, 0, 0.055, 0), 0.365 * u, 0.245 * u, 0.36 * u, 0.24 * u, B('hips'));
  for (const s of [-1, 1]) {
    armor.box(off(hips, s * 0.2, -0.09, 0), [0.05 * u, 0.2 * u, 0.24 * u], B('hips'));
  }
  armor.box(off(hips, 0, -0.13, 0.1), [0.16 * u, 0.2 * u, 0.035 * u], B('hips'));

  // ---- head: helmet dome, jaw guard, visor slit, crest fin
  armor.prism(neck, off(head, 0, -0.02, 0), 0.062 * u, 0.07 * u, B('neck'), 8);
  armor.shell(off(head, 0, 0.055, -0.005), 0.135 * u, [0.94, 1.1, 1.02], B('head'));
  armor.box(off(head, 0, -0.055, 0.055), [0.17 * u, 0.11 * u, 0.16 * u], B('head')); // jaw / mask
  armor.box(off(head, 0, 0.015, 0.105), [0.19 * u, 0.05 * u, 0.05 * u], B('head')); // brow ledge
  trim.box(off(head, 0, 0.045, 0.138), [0.165 * u, 0.026 * u, 0.02 * u], B('head')); // visor slit
  trim.box(off(head, 0, -0.075, 0.14), [0.09 * u, 0.014 * u, 0.014 * u], B('head')); // mouth light
  armor.box(off(head, 0, 0.2, -0.02), [0.02 * u, 0.1 * u, 0.27 * u], B('head')); // crest fin
  trim.box(off(head, 0, 0.252, -0.02), [0.024 * u, 0.016 * u, 0.27 * u], B('head'));
  for (const s of [-1, 1]) {
    trim.prism(off(head, s * 0.115, 0.02, 0), off(head, s * 0.14, 0.02, 0), 0.032 * u, 0.032 * u, B('head'), 10);
  }

  // ---- arms + legs, mirrored
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const sh = J(`upperArm${side}`), el = J(`forearm${side}`), ha = J(`hand${side}`);
    const th = J(`thigh${side}`), kn = J(`shin${side}`), ft = J(`foot${side}`);
    // pauldron: big layered shell + emissive strip (the silhouette maker)
    const pc = off(sh, s * 0.045, 0.045, 0);
    armor.shell(pc, 0.165 * u, [1.18, 0.8, 1.18], B(`upperArm${side}`));
    armor.box(off(pc, s * 0.02, -0.1, 0), [0.3 * u, 0.07 * u, 0.3 * u], B(`upperArm${side}`));
    trim.box(off(pc, s * 0.1, 0.112, 0), [0.16 * u, 0.02 * u, 0.3 * u], B(`upperArm${side}`));
    // upper arm underlayer + plate, elbow, bulky gauntlet, fist
    armor.prism(sh, el, 0.078 * u, 0.064 * u, B(`upperArm${side}`), 8);
    armor.prism(lerp3(sh, el, 0.12), lerp3(sh, el, 0.78), 0.095 * u, 0.082 * u, B(`upperArm${side}`), 8);
    armor.shell(el, 0.07 * u, [1, 1, 1], B(`forearm${side}`));
    armor.prism(el, ha, 0.09 * u, 0.068 * u, B(`forearm${side}`), 8);
    armor.box(lerp3(el, ha, 0.45), [0.05 * u, 0.16 * u, 0.2 * u], B(`forearm${side}`)); // forearm fin plate
    trim.prism(lerp3(el, ha, 0.82), lerp3(el, ha, 0.92), 0.074 * u, 0.072 * u, B(`forearm${side}`), 8);
    const fistDir = norm(sub(ha, el));
    const fist = add(ha, mul(fistDir, 0.055 * u));
    armor.box(fist, [0.115 * u, 0.12 * u, 0.13 * u], B(`hand${side}`));
    trim.box(add(fist, mul(fistDir, 0.068 * u)), [0.1 * u, 0.03 * u, 0.02 * u], B(`hand${side}`));
    // thigh + front guard, knee, shin guard + stripe, boot
    armor.prism(th, kn, 0.108 * u, 0.08 * u, B(`thigh${side}`), 8);
    armor.plate(off(lerp3(th, kn, 0.08), 0, 0, 0.075), off(lerp3(th, kn, 0.82), 0, 0, 0.062),
      0.17 * u, 0.05 * u, 0.13 * u, 0.045 * u, B(`thigh${side}`));
    armor.shell(off(kn, 0, 0, 0.035), 0.085 * u, [1.05, 0.95, 0.9], B(`shin${side}`));
    trim.prism(off(kn, 0, 0, 0.1), off(kn, 0, 0, 0.125), 0.028 * u, 0.028 * u, B(`shin${side}`), 10);
    armor.prism(kn, ft, 0.088 * u, 0.06 * u, B(`shin${side}`), 8);
    armor.plate(off(lerp3(kn, ft, 0.1), 0, 0, 0.07), off(lerp3(kn, ft, 0.9), 0, 0, 0.05),
      0.14 * u, 0.045 * u, 0.1 * u, 0.04 * u, B(`shin${side}`));
    trim.plate(off(lerp3(kn, ft, 0.18), 0, 0, 0.098), off(lerp3(kn, ft, 0.82), 0, 0, 0.075),
      0.022 * u, 0.014 * u, 0.022 * u, 0.014 * u, B(`shin${side}`));
    armor.box(off(ft, 0, -0.04, 0.065), [0.135 * u, 0.095 * u, 0.28 * u], B(`foot${side}`));
    armor.box(off(ft, 0, -0.095, 0.06), [0.145 * u, 0.03 * u, 0.3 * u], B(`foot${side}`)); // sole
    trim.box(off(ft, 0, -0.045, 0.21), [0.12 * u, 0.028 * u, 0.018 * u], B(`foot${side}`)); // toe light
  }

  const armorGeo = armor.build('FighterArmor');
  const trimGeo = trim.build('FighterTrim');
  const colorOk = typeof color === 'string' || Number.isFinite(color) ||
    (Array.isArray(color) && color.length >= 3 && color.slice(0, 3).every(Number.isFinite));
  const armorMat = MAT.armor(colorOk ? { color } : {});
  // Sanitize the accent once and use the same RGB for material + reporting,
  // so a malformed accent cannot reach the material system raw.
  const accentRGB = colorToRGB(accent ?? [0.1, 0.9, 1], [0.1, 0.9, 1]);
  const trimMat = MAT.neon({ emissive: accentRGB, emissiveIntensity: 1.75 });
  return {
    rig,
    geometry: armorGeo,
    material: armorMat,
    trimGeometry: trimGeo,
    trimMaterial: trimMat,
    parts: [
      { geometry: armorGeo, material: armorMat },
      { geometry: trimGeo, material: trimMat },
    ],
    accent: accentRGB,
    height: measured,
    boneCount,
    joints: Object.fromEntries(Object.entries(joints).map(([k, v]) => [k, v.index])),
  };
}

export default createFighter;
