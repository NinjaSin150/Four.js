// Four.js — procedural placement helpers (clean-room, original code).
//
// Blender-inspired *concepts* only (scatter / instancing / arrays, in the
// spirit of geometry-node style workflows). No Blender source, shaders, or
// assets were copied or consulted; the RNG, sampling, and transform math
// below are original implementations for Four.js's geometry format:
//   { positions, normals, uvs, indices, aabb: [[min],[max]], lods: null,
//     optional skinIndices/skinWeights (4 per vertex) }
//
// Everything is deterministic per seed: the same seed + inputs always
// produce the same output. Malformed inputs are guarded (empty arrays /
// sanitized copies), never thrown on.
//
// Transform records are { position:[x,y,z], rotation:[x,y,z,w] (quaternion),
// scale:[x,y,z] } throughout.

const warn = (...a) => { try { console.warn('[four:procedural]', ...a); } catch { /* noop */ } };
const fin = (v, def = 0) => { const x = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(x) ? x : def; };
// Finite in float64 is not finite in Float32Array (1e39 -> Infinity), so
// geometry output is clamped to the float32 range, preserving sign.
const F32_MAX = 3.4028234663852886e38;
const f32 = (v) => { const n = fin(v); return n > F32_MAX ? F32_MAX : n < -F32_MAX ? -F32_MAX : n; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function vec3opt(v, def) {
  if (typeof v === 'number' && Number.isFinite(v)) return [v, v, v];
  if (v && typeof v === 'object') {
    if ('x' in v) return [fin(v.x, def[0]), fin(v.y, def[1]), fin(v.z, def[2])];
    if (typeof v.length === 'number') return [fin(v[0], def[0]), fin(v[1], def[1]), fin(v[2], def[2])];
  }
  return [...def];
}

function norm3(v, def = [0, 1, 0]) {
  const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
  if (!(m > 1e-12) || !Number.isFinite(m)) return [...def];
  const x = v[0] / m, y = v[1] / m, z = v[2] / m;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// --------------------------------------------------------------------- RNG

/** Hash any seed (number/string/other) to a uint32. Original simple mixer. */
function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    let h = Math.floor(Math.abs(seed)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 16;
    return h >>> 0;
  }
  let str; try { str = String(seed ?? 'four'); } catch { str = 'four'; }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

/**
 * Deterministic seeded RNG (mulberry32-style generator, original code).
 * Returns a function rng() -> [0,1) with helpers:
 *   rng.range(min,max)  rng.int(min,max) inclusive  rng.pick(array)
 *   rng.sign() -> -1|1  rng.bool(p=0.5)
 */
export function createRNG(seed = 1) {
  let state = hashSeed(seed) || 0x9e3779b9;
  const rng = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (min = 0, max = 1) => {
    const a = fin(min), b = fin(max, 1), t = rng();
    const r = a * (1 - t) + b * t; // overflow-safe interpolation
    return Number.isFinite(r) ? r : a;
  };
  rng.int = (min = 0, max = 1) => {
    const a = Math.ceil(fin(min)), b = Math.floor(fin(max, 1));
    if (b < a) return a;
    const t = rng();
    const span = b - a;
    // Inclusive integer sampling: floor(t * (span + 1)) reaches both ends
    // without a second draw. Keep interpolation for enormous ranges where
    // the span overflows or cannot be represented precisely.
    const r = Number.isSafeInteger(span) && span < Number.MAX_SAFE_INTEGER
      ? a + Math.floor(t * (span + 1))
      : Math.floor(a * (1 - t) + b * t);
    return Number.isFinite(r) ? Math.min(b, Math.max(a, Math.floor(r))) : a;
  };
  rng.pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(rng() * arr.length)] : undefined);
  rng.sign = () => (rng() < 0.5 ? -1 : 1);
  rng.bool = (p = 0.5) => rng() < clamp(fin(p, 0.5), 0, 1);
  return rng;
}

// ------------------------------------------------------------- quaternions

const quatMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

function quatNorm(q) {
  const m = Math.max(Math.abs(q[0]), Math.abs(q[1]), Math.abs(q[2]), Math.abs(q[3]));
  if (!(m > 1e-12) || !Number.isFinite(m)) return [0, 0, 0, 1];
  const s = q.map((v) => v / m);
  const l = Math.hypot(s[0], s[1], s[2], s[3]);
  return s.map((v) => v / l);
}

/** Euler radians [x,y,z] -> quaternion, q = qY * qX * qZ. */
function eulerQuat(e) {
  const [x, y, z] = e;
  const qx = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  const qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const qz = [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
  return quatNorm(quatMul(qy, quatMul(qx, qz)));
}

function quatRotate(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ];
}

/** Shortest-arc quaternion rotating unit vector `from` to unit vector `to`. */
function quatFromTo(from, to) {
  const d = clamp(from[0] * to[0] + from[1] * to[1] + from[2] * to[2], -1, 1);
  if (d > 0.999999) return [0, 0, 0, 1];
  if (d < -0.999999) {
    // Opposite vectors: rotate PI about any perpendicular axis.
    const ref = Math.abs(from[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const axis = norm3([
      from[1] * ref[2] - from[2] * ref[1],
      from[2] * ref[0] - from[0] * ref[2],
      from[0] * ref[1] - from[1] * ref[0],
    ], [1, 0, 0]);
    return [axis[0], axis[1], axis[2], 0];
  }
  const axis = [
    from[1] * to[2] - from[2] * to[1],
    from[2] * to[0] - from[0] * to[2],
    from[0] * to[1] - from[1] * to[0],
  ];
  return quatNorm([axis[0], axis[1], axis[2], 1 + d]);
}

// --------------------------------------------------------------- geometry IO

function emptyGeometry() {
  return {
    positions: new Float32Array(0), normals: new Float32Array(0),
    uvs: new Float32Array(0), indices: new Uint16Array(0),
    aabb: [[0, 0, 0], [0, 0, 0]], lods: null,
  };
}

function hasUsableSkin(g, vCount) {
  return !!g && !!g.skinIndices && !!g.skinWeights
    && g.skinIndices.length >= vCount * 4 && g.skinWeights.length >= vCount * 4;
}

/** Sanitize into plain arrays, or null if there is nothing usable. */
const MAX_VERTS = 2000000, MAX_INDICES = 6000000;
const isSeq = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
function sanitize(g) {
  if (!g || !isSeq(g.positions)) return null;
  const vCount = Math.floor(g.positions.length / 3);
  if (vCount <= 0 || vCount > MAX_VERTS) return null;
  const pos = new Array(vCount * 3), nor = new Array(vCount * 3), uv = new Array(vCount * 2);
  for (let i = 0; i < vCount; i++) {
    pos[i * 3] = fin(g.positions[i * 3]); pos[i * 3 + 1] = fin(g.positions[i * 3 + 1]); pos[i * 3 + 2] = fin(g.positions[i * 3 + 2]);
    const n = norm3([
      g.normals ? fin(g.normals[i * 3]) : 0,
      g.normals ? fin(g.normals[i * 3 + 1], 1) : 1,
      g.normals ? fin(g.normals[i * 3 + 2]) : 0,
    ]);
    nor[i * 3] = n[0]; nor[i * 3 + 1] = n[1]; nor[i * 3 + 2] = n[2];
    uv[i * 2] = g.uvs ? fin(g.uvs[i * 2]) : 0;
    uv[i * 2 + 1] = g.uvs ? fin(g.uvs[i * 2 + 1]) : 0;
  }
  const idx = [];
  if (isSeq(g.indices) && g.indices.length <= MAX_INDICES) {
    for (let i = 0; i + 2 < g.indices.length; i += 3) {
      const a = Math.floor(fin(g.indices[i], -1));
      const b = Math.floor(fin(g.indices[i + 1], -1));
      const c = Math.floor(fin(g.indices[i + 2], -1));
      if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) idx.push(a, b, c);
    }
  } else {
    for (let i = 0; i + 2 < vCount; i += 3) idx.push(i, i + 1, i + 2);
  }
  let skinIndices = null, skinWeights = null;
  if (hasUsableSkin(g, vCount)) {
    skinIndices = Array.from({ length: vCount * 4 }, (_, i) => clamp(Math.round(fin(g.skinIndices[i])), 0, 63));
    skinWeights = Array.from({ length: vCount * 4 }, (_, i) => Math.max(0, fin(g.skinWeights[i])));
  }
  return { pos, nor, uv, idx, skinIndices, skinWeights, vCount };
}

function makeGeo(pos, nor, uv, idx, skin = null) {
  const vCount = Math.floor(pos.length / 3);
  if (!vCount) return emptyGeometry();
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = f32(pos[i * 3]), y = f32(pos[i * 3 + 1]), z = f32(pos[i * 3 + 2]);
    positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z;
    if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
    const n = norm3([fin(nor[i * 3]), fin(nor[i * 3 + 1]), fin(nor[i * 3 + 2])]);
    normals[i * 3] = n[0]; normals[i * 3 + 1] = n[1]; normals[i * 3 + 2] = n[2];
    uvs[i * 2] = f32(uv[i * 2]); uvs[i * 2 + 1] = f32(uv[i * 2 + 1]);
  }
  const cleanIdx = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) cleanIdx.push(a, b, c);
  }
  const out = {
    positions, normals, uvs,
    indices: vCount > 65535 ? new Uint32Array(cleanIdx) : new Uint16Array(cleanIdx),
    aabb: [[x0, y0, z0], [x1, y1, z1]], lods: null,
  };
  if (skin && skin.skinIndices && skin.skinWeights
      && skin.skinIndices.length >= vCount * 4 && skin.skinWeights.length >= vCount * 4) {
    out.skinIndices = Uint16Array.from({ length: vCount * 4 },
      (_, i) => clamp(Math.round(fin(skin.skinIndices[i])), 0, 63));
    out.skinWeights = Float32Array.from({ length: vCount * 4 },
      (_, i) => Math.max(0, fin(skin.skinWeights[i])));
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const s = out.skinWeights[o] + out.skinWeights[o + 1] + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (s > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= s;
    }
  }
  return out;
}

// ------------------------------------------------------------------ scatter

function clampCount(count, def = 100) {
  const n = Math.round(fin(count, def));
  if (n < 0 || n > 100000) warn(`scatter count ${n} clamped to 0..100000`);
  return clamp(n, 0, 100000);
}

/**
 * Area-weighted random points on a mesh surface.
 * Returns [{position, normal, uv}] — normal/uv are barycentrically
 * interpolated from the sampled triangle. Deterministic per seed.
 * Empty/degenerate geometry returns [].
 */
export function scatterOnSurface(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s || s.idx.length === 0) return [];
  const o = opts && typeof opts === 'object' ? opts : {};
  const count = clampCount(o.count);
  if (!count) return [];
  const rng = createRNG(o.seed ?? 1);
  const triCount = s.idx.length / 3;
  const areas = new Float64Array(triCount);
  let maxArea = 0;
  for (let t = 0; t < triCount; t++) {
    const a = s.idx[t * 3], b = s.idx[t * 3 + 1], c = s.idx[t * 3 + 2];
    const e1 = [s.pos[b * 3] - s.pos[a * 3], s.pos[b * 3 + 1] - s.pos[a * 3 + 1], s.pos[b * 3 + 2] - s.pos[a * 3 + 2]];
    const e2 = [s.pos[c * 3] - s.pos[a * 3], s.pos[c * 3 + 1] - s.pos[a * 3 + 1], s.pos[c * 3 + 2] - s.pos[a * 3 + 2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1];
    const cy = e1[2] * e2[0] - e1[0] * e2[2];
    const cz = e1[0] * e2[1] - e1[1] * e2[0];
    areas[t] = Math.hypot(cx, cy, cz) * 0.5;
    if (areas[t] > maxArea) maxArea = areas[t];
  }
  if (!(maxArea > 0)) return [];
  // Normalize by the largest area before summing so huge-coordinate
  // meshes (areas ~1e400) do not overflow the CDF to Infinity.
  const cdf = new Float64Array(triCount);
  let total = 0;
  for (let t = 0; t < triCount; t++) {
    total += Number.isFinite(areas[t]) ? areas[t] / maxArea : 1;
    cdf[t] = total;
  }
  if (!(total > 0) || !Number.isFinite(total)) return [];
  const out = [];
  for (let i = 0; i < count; i++) {
    const pick = rng() * total;
    // Binary search the CDF for the sampled triangle.
    let lo = 0, hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < pick) lo = mid + 1; else hi = mid;
    }
    const t = lo;
    const a = s.idx[t * 3], b = s.idx[t * 3 + 1], c = s.idx[t * 3 + 2];
    // Uniform barycentric sample (sqrt trick).
    const r1 = Math.sqrt(rng()), r2 = rng();
    const wa = 1 - r1, wb = r1 * (1 - r2), wc = r1 * r2;
    const position = [0, 1, 2].map((k) =>
      s.pos[a * 3 + k] * wa + s.pos[b * 3 + k] * wb + s.pos[c * 3 + k] * wc);
    const interpN = [0, 1, 2].map((k) =>
      s.nor[a * 3 + k] * wa + s.nor[b * 3 + k] * wb + s.nor[c * 3 + k] * wc);
    let normal = norm3(interpN, [0, 0, 0]);
    if (normal[0] === 0 && normal[1] === 0 && normal[2] === 0) {
      const e1 = [s.pos[b * 3] - s.pos[a * 3], s.pos[b * 3 + 1] - s.pos[a * 3 + 1], s.pos[b * 3 + 2] - s.pos[a * 3 + 2]];
      const e2 = [s.pos[c * 3] - s.pos[a * 3], s.pos[c * 3 + 1] - s.pos[a * 3 + 1], s.pos[c * 3 + 2] - s.pos[a * 3 + 2]];
      normal = norm3([
        e1[1] * e2[2] - e1[2] * e2[1],
        e1[2] * e2[0] - e1[0] * e2[2],
        e1[0] * e2[1] - e1[1] * e2[0],
      ]);
    }
    const uv = [0, 1].map((k) => s.uv[a * 2 + k] * wa + s.uv[b * 2 + k] * wb + s.uv[c * 2 + k] * wc);
    out.push({ position, normal, uv });
  }
  return out;
}

function parseBounds(bounds) {
  // Accepts [[min],[max]] | {min,max} | {center,size} | undefined (unit box).
  if (Array.isArray(bounds) && bounds.length >= 2) {
    return [vec3opt(bounds[0], [-0.5, -0.5, -0.5]), vec3opt(bounds[1], [0.5, 0.5, 0.5])];
  }
  if (bounds && typeof bounds === 'object') {
    if (bounds.min !== undefined || bounds.max !== undefined) {
      return [vec3opt(bounds.min, [-0.5, -0.5, -0.5]), vec3opt(bounds.max, [0.5, 0.5, 0.5])];
    }
    if (bounds.center !== undefined || bounds.size !== undefined) {
      const center = vec3opt(bounds.center, [0, 0, 0]);
      const size = vec3opt(bounds.size, [1, 1, 1]);
      return [
        center.map((v, i) => v - Math.abs(size[i]) / 2),
        center.map((v, i) => v + Math.abs(size[i]) / 2),
      ];
    }
  }
  return [[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]];
}

/**
 * Uniform random points inside an axis-aligned box.
 * bounds: [[min],[max]] | {min,max} | {center,size} (default unit box).
 * Returns [{position, normal:[0,1,0], uv:[0,0]}] so results feed straight
 * into instanceTransforms. Deterministic per seed.
 */
export function scatterInVolume(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const count = clampCount(o.count);
  const rng = createRNG(o.seed ?? 1);
  const [min, max] = parseBounds(o.bounds);
  const lo = min.map((v, i) => Math.min(v, max[i]));
  const hi = min.map((v, i) => Math.max(v, max[i]));
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      position: [rng.range(lo[0], hi[0]), rng.range(lo[1], hi[1]), rng.range(lo[2], hi[2])],
      normal: [0, 1, 0],
      uv: [0, 0],
    });
  }
  return out;
}

/** Alias of scatterInVolume. */
export const scatterInBox = scatterInVolume;

// --------------------------------------------------------------- transforms

function pointPos(p) {
  if (Array.isArray(p) || (p && typeof p.length === 'number' && !p.position)) return vec3opt(p, [0, 0, 0]);
  if (p && typeof p === 'object') return vec3opt(p.position ?? p.pos ?? p, [0, 0, 0]);
  return [0, 0, 0];
}

function pointNormal(p) {
  if (p && typeof p === 'object' && p.normal) return norm3(vec3opt(p.normal, [0, 1, 0]));
  return [0, 1, 0];
}

/**
 * Turn scattered points into instance transforms.
 * points: scatter results ({position,normal}) or plain [x,y,z] arrays.
 * Options:
 *   seed          determinism seed
 *   scaleRange    number (fixed) or [min,max] uniform random scalar
 *                 (default [1,1]); result scale is [s,s,s]
 *   rotationY     true = random yaw [0,2π), [min,max] = random in range,
 *                 number = fixed yaw, omitted/false = no yaw
 *   alignToNormal tilt instances so +Y follows the point normal
 *                 (yaw is applied around the normal)
 * Returns [{position, rotation:[x,y,z,w], scale:[x,y,z]}].
 */
export function instanceTransforms(points, opts = {}) {
  if (!Array.isArray(points)) { warn('instanceTransforms: points is not an array'); return []; }
  const o = opts && typeof opts === 'object' ? opts : {};
  const rng = createRNG(o.seed ?? 1);
  const align = o.alignToNormal === true;
  return points.map((p) => {
    const position = pointPos(p);
    let s;
    if (typeof o.scaleRange === 'number') s = fin(o.scaleRange, 1);
    else if (Array.isArray(o.scaleRange) && o.scaleRange.length >= 2) {
      s = rng.range(fin(o.scaleRange[0], 1), fin(o.scaleRange[1], 1));
    } else if (typeof o.scale === 'number') s = fin(o.scale, 1);
    else s = 1;
    if (!Number.isFinite(s) || s === 0) s = 1;
    let yaw = 0;
    if (o.rotationY === true) yaw = rng.range(0, Math.PI * 2);
    else if (Array.isArray(o.rotationY) && o.rotationY.length >= 2) {
      yaw = rng.range(fin(o.rotationY[0]), fin(o.rotationY[1]));
    } else if (typeof o.rotationY === 'number') yaw = fin(o.rotationY);
    const qYaw = eulerQuat([0, yaw, 0]);
    const rotation = align
      ? quatNorm(quatMul(quatFromTo([0, 1, 0], pointNormal(p)), qYaw))
      : qYaw;
    return { position, rotation, scale: [s, s, s] };
  });
}

/**
 * Transforms arranged in a ring around the Y axis (axis:'x'|'z' also
 * supported), each facing outward. Options: count, radius, center,
 * startAngle, angle (total arc, default 2π; a full circle does not
 * duplicate the seam point), scale (number|[x,y,z]), y (height offset
 * added for the Y-axis ring; center already covers this).
 */
export function radialArray(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const count = clamp(Math.round(fin(o.count, 8)), 0, 100000);
  const radius = clamp(fin(o.radius, 1), -1e7, 1e7);
  const center = vec3opt(o.center, [0, 0, 0]).map((v) => clamp(v, -1e7, 1e7));
  const start = fin(o.startAngle, 0);
  const arc = fin(o.angle, Math.PI * 2);
  const axis = typeof o.axis === 'string' ? o.axis.toLowerCase() : 'y';
  const scale = vec3opt(o.scale, [1, 1, 1]);
  const full = Math.abs(Math.abs(arc) - Math.PI * 2) < 1e-6;
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = start + (count > 1 ? (arc * i) / (full ? count : count - 1) : 0);
    const c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    let position, rotation;
    if (axis === 'x') {
      position = [center[0], center[1] + c, center[2] + s];
      rotation = eulerQuat([Math.PI / 2 - a, 0, 0]);
    } else if (axis === 'z') {
      position = [center[0] + c, center[1] + s, center[2]];
      rotation = eulerQuat([0, 0, a - Math.PI / 2]);
    } else {
      position = [center[0] + c, center[1], center[2] + s];
      // Yaw so local +Z points away from the ring centre.
      rotation = eulerQuat([0, Math.PI / 2 - a, 0]);
    }
    out.push({ position, rotation, scale: [...scale] });
  }
  return out;
}

/**
 * Transforms on a regular grid. Options: cols/rows (X/Z plane) or
 * nx/ny/nz counts, spacing (number|[x,y,z]), center (grid is centred on
 * it), scale. Identity rotation.
 */
export function gridArray(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const nx = clamp(Math.round(fin(o.nx ?? o.cols ?? o.columns, 4)), 0, 1000);
  const ny = clamp(Math.round(fin(o.ny ?? o.layers, 1)), 0, 1000);
  const nz = clamp(Math.round(fin(o.nz ?? o.rows, 4)), 0, 1000);
  if (nx * ny * nz > 100000) warn('gridArray: grid exceeds 100000 transforms');
  const spacing = vec3opt(o.spacing, [1, 1, 1]).map((v) => clamp(v, -1e6, 1e6));
  const center = vec3opt(o.center, [0, 0, 0]).map((v) => clamp(v, -1e7, 1e7));
  const scale = vec3opt(o.scale, [1, 1, 1]);
  const out = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    if (out.length >= 100000) return out;
    out.push({
      position: [
        center[0] + (x - (nx - 1) / 2) * spacing[0],
        center[1] + (y - (ny - 1) / 2) * spacing[1],
        center[2] + (z - (nz - 1) / 2) * spacing[2],
      ],
      rotation: [0, 0, 0, 1],
      scale: [...scale],
    });
  }
  return out;
}

// ------------------------------------------------------------ merge / xform

/**
 * Merge geometries into one. Malformed entries are skipped; an empty or
 * all-malformed list returns an empty geometry. If any part is skinned,
 * the result is skinned and unskinned parts get zero weights (identity).
 */
export function mergeGeometries(list) {
  if (!Array.isArray(list)) { warn('mergeGeometries: input is not an array'); return emptyGeometry(); }
  let parts = list.map(sanitize).filter(Boolean);
  if (!parts.length) return emptyGeometry();
  const totalVerts = parts.reduce((n, p) => n + p.vCount, 0);
  if (totalVerts > 2_000_000) {
    warn(`mergeGeometries: ${totalVerts} vertices over the 2M cap, truncating parts`);
    const kept = [];
    let keptVerts = 0;
    for (const part of parts) {
      if (kept.length && keptVerts + part.vCount > 2_000_000) break;
      kept.push(part); keptVerts += part.vCount;
    }
    parts = kept;
  }
  const anySkin = parts.some((p) => p.skinIndices);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = anySkin ? [] : null;
  const skinWeights = anySkin ? [] : null;
  for (const p of parts) {
    const base = pos.length / 3;
    // Loop-push, never spread: push(...hugeArray) overflows the call stack.
    for (const v of p.pos) pos.push(v);
    for (const v of p.nor) nor.push(v);
    for (const v of p.uv) uv.push(v);
    for (const id of p.idx) idx.push(id + base);
    if (anySkin) {
      if (p.skinIndices) {
        for (const v of p.skinIndices) skinIndices.push(v);
        for (const v of p.skinWeights) skinWeights.push(v);
      }
      else {
        for (let i = 0; i < p.vCount * 4; i++) { skinIndices.push(0); skinWeights.push(0); }
      }
    }
  }
  return makeGeo(pos, nor, uv, idx,
    anySkin ? { skinIndices, skinWeights } : null);
}

/**
 * Return a transformed copy: scale, then rotate, then translate.
 * rotation: Euler radians [x,y,z] or quaternion [x,y,z,w];
 * scale: number or [x,y,z]; position: [x,y,z]. Normals use the
 * inverse-scale correction. Skin attributes carry over verbatim.
 */
export function transformGeometry(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  const position = vec3opt(o.position ?? o.translation, [0, 0, 0]);
  const scale = vec3opt(o.scale, [1, 1, 1]).map((v) => (v === 0 ? 1 : v));
  let quat = [0, 0, 0, 1];
  if (Array.isArray(o.rotation) || (o.rotation && typeof o.rotation.length === 'number')) {
    const r = o.rotation;
    quat = r.length >= 4
      ? quatNorm([fin(r[0]), fin(r[1]), fin(r[2]), fin(r[3], 1)])
      : eulerQuat(vec3opt(r, [0, 0, 0]));
  } else if (typeof o.rotationY === 'number') {
    quat = eulerQuat([0, fin(o.rotationY), 0]);
  }
  const pos = new Array(s.pos.length), nor = new Array(s.nor.length);
  for (let i = 0; i < s.vCount; i++) {
    const p = quatRotate(quat, [s.pos[i * 3] * scale[0], s.pos[i * 3 + 1] * scale[1], s.pos[i * 3 + 2] * scale[2]]);
    pos[i * 3] = p[0] + position[0]; pos[i * 3 + 1] = p[1] + position[1]; pos[i * 3 + 2] = p[2] + position[2];
    const n = quatRotate(quat, [s.nor[i * 3] / scale[0], s.nor[i * 3 + 1] / scale[1], s.nor[i * 3 + 2] / scale[2]]);
    nor[i * 3] = n[0]; nor[i * 3 + 1] = n[1]; nor[i * 3 + 2] = n[2];
  }
  // A negative-determinant scale mirrors the mesh: flip winding so front
  // faces stay front (normals already flip via inverse scale).
  const idx = scale[0] * scale[1] * scale[2] < 0
    ? s.idx.flatMap((_, t, a) => (t % 3 === 0 ? [a[t], a[t + 2], a[t + 1]] : []))
    : s.idx;
  return makeGeo(pos, nor, s.uv, idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null);
}

/**
 * Bake many transformed copies of one geometry into a single merged
 * geometry — static scatter (blossom beds, grass, pillars, crystals)
 * then draws in one call with one material, no instancing needed.
 * transforms: instanceTransforms/radialArray/gridArray records
 * ({position, rotation:[x,y,z,w]|Euler radians, scale}) or plain
 * positions. Per-copy colour is not representable in one geometry:
 * bake per material/colour group. Skin attributes carry over per copy.
 * Total output is capped (default 1M vertices) by dropping trailing
 * copies with a warning, never by producing a corrupt geometry.
 */
export function bakeInstances(geo, transforms, opts = {}) {
  const s = sanitize(geo);
  if (!s || !Array.isArray(transforms) || !transforms.length) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  const maxVerts = clamp(Math.round(fin(o.maxVertices, 1000000)), s.vCount, 16000000);
  const copies = Math.min(transforms.length, Math.floor(maxVerts / s.vCount));
  if (copies < transforms.length) {
    warn(`bakeInstances: ${transforms.length} copies exceed ${maxVerts} vertices, baking ${copies}`);
  }
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  for (let c = 0; c < copies; c++) {
    const t = transforms[c] && typeof transforms[c] === 'object' ? transforms[c] : {};
    const position = pointPos(t);
    const scale = vec3opt(t.scale, [1, 1, 1]).map((v) => (v === 0 ? 1 : v));
    let quat = [0, 0, 0, 1];
    const r = t.rotation;
    if (Array.isArray(r) || (r && typeof r.length === 'number')) {
      quat = r.length >= 4
        ? quatNorm([fin(r[0]), fin(r[1]), fin(r[2]), fin(r[3], 1)])
        : eulerQuat(vec3opt(r, [0, 0, 0]));
    } else if (typeof t.rotationY === 'number') {
      quat = eulerQuat([0, fin(t.rotationY), 0]);
    }
    const base = pos.length / 3;
    for (let i = 0; i < s.vCount; i++) {
      const p = quatRotate(quat, [s.pos[i * 3] * scale[0], s.pos[i * 3 + 1] * scale[1], s.pos[i * 3 + 2] * scale[2]]);
      pos.push(p[0] + position[0], p[1] + position[1], p[2] + position[2]);
      const n = quatRotate(quat, [s.nor[i * 3] / scale[0], s.nor[i * 3 + 1] / scale[1], s.nor[i * 3 + 2] / scale[2]]);
      nor.push(n[0], n[1], n[2]);
      uv.push(s.uv[i * 2], s.uv[i * 2 + 1]);
    }
    for (const id of s.idx) idx.push(id + base);
    if (skinIndices) { for (const v of s.skinIndices) skinIndices.push(v); for (const v of s.skinWeights) skinWeights.push(v); }
  }
  return makeGeo(pos, nor, uv, idx,
    skinIndices ? { skinIndices, skinWeights } : null);
}

export const Procedural = {
  createRNG,
  scatterOnSurface, scatterInVolume, scatterInBox,
  instanceTransforms, radialArray, gridArray,
  mergeGeometries, transformGeometry, bakeInstances,
};
