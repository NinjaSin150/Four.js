// Four.js — math core. Column-major 4x4 matrices, vectors, quaternions, curves,
// easing, color, and the sanitizer every public entry point funnels through so
// NaN / Infinity / null can never reach the GPU. Zero dependencies.

export const EPS = 1e-6;
export const TAU = Math.PI * 2;
export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

/** Clamp v into [a,b] (bounds may be given in either order). NaN -> lower bound. */
export const clamp = (v, a, b) => {
  const lo = a < b ? a : b, hi = a < b ? b : a;
  const x = typeof v === 'number' ? v : NaN; // Symbol/BigInt/object -> NaN -> lo
  return !(x >= lo) ? lo : x > hi ? hi : x;
};
export const clamp01 = (v) => clamp(v, 0, 1);
export const fract = (v) => (Number.isFinite(v) ? v - Math.floor(v) : 0);
export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** Coerce anything into a finite number, clamped to [min,max]. Falls back to `def`. */
export function num(v, def = 0, min = -Infinity, max = Infinity) {
  const lo = Number.isNaN(min) ? -Infinity : min;
  const hi = Number.isNaN(max) ? Infinity : max;
  const d = Number.isFinite(def) ? def : 0;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return clamp(Number.isFinite(n) ? n : d, lo, hi);
}

export const lerp = (a, b, t) => {
  const x = num(a), y = num(b), tt = clamp01(t);
  const r = x * (1 - tt) + y * tt; // overflow-safe for huge endpoints
  return Number.isFinite(r) ? r : x;
};
export const invLerp = (a, b, v) => {
  const d = num(b) - num(a);
  return Math.abs(d) < EPS ? 0 : clamp01((num(v) - num(a)) / d);
};
export const remap = (v, a, b, c, d) => lerp(c, d, invLerp(a, b, v));
export const smoothstep = (a, b, x) => {
  const lo = num(a), hi = num(b), v = num(x, lo);
  if (Math.abs(hi - lo) < EPS) return v < lo ? 0 : 1;
  const t = clamp01((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
export const smootherstep = (a, b, x) => {
  const lo = num(a), hi = num(b), v = num(x, lo);
  if (Math.abs(hi - lo) < EPS) return v < lo ? 0 : 1;
  const t = clamp01((v - lo) / (hi - lo));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** Frame-rate independent exponential smoothing toward b. lambda ~ responsiveness. */
export const damp = (a, b, lambda, dt) =>
  lerp(a, b, 1 - Math.exp(-Math.max(0, num(lambda)) * Math.max(0, num(dt))));
export function wrap(v, min, max) {
  const lo = num(min), span = num(max) - lo;
  if (Math.abs(span) < EPS) return lo;
  return lo + fract((num(v, lo) - lo) / span) * span;
}
export function pingPong(v, length = 1) {
  const len = Math.abs(num(length, 1)) || 1;
  const t = wrap(v, 0, len * 2);
  return t <= len ? t : len * 2 - t;
}
/** Wrap an angle in radians to [-PI, PI]. */
export const wrapAngle = (a) => wrap(num(a), -Math.PI, Math.PI);
/** Shortest-path interpolation between two angles in radians. */
export const lerpAngle = (a, b, t) => num(a) + wrapAngle(num(b) - num(a)) * clamp01(t);

/** Coerce anything into a finite 3-component array ([x,y,z] or {x,y,z}). */
export function vec3(v, def = [0, 0, 0], min = -Infinity, max = Infinity) {
  const d = [num(def?.[0]), num(def?.[1]), num(def?.[2])];
  let src = null;
  if (v && typeof v === 'object') {
    if ('x' in v || 'y' in v || 'z' in v) src = [v.x, v.y, v.z];
    else if (typeof v.length === 'number') src = v;
    else if (typeof v[Symbol.iterator] === 'function') {
      src = []; const it = v[Symbol.iterator]();
      for (let i = 0; i < 3; i++) { const n = it.next(); if (n.done) break; src.push(n.value); }
    }
  }
  if (!src) return d;
  return [num(src[0], d[0], min, max), num(src[1], d[1], min, max), num(src[2], d[2], min, max)];
}

function quatParts(q, def) {
  if (q && typeof q === 'object' && ('x' in q || 'w' in q)) return [q.x, q.y, q.z, q.w];
  if (q && typeof q.length === 'number') return [q[0], q[1], q[2], q[3]];
  return def;
}

/** Normalize a quaternion ([x,y,z,w] or {x,y,z,w}); degenerate input -> normalized def. */
export function quatNorm(q, def = [0, 0, 0, 1]) {
  const d = quatParts(def, [0, 0, 0, 1]);
  const dv = [num(d[0]), num(d[1]), num(d[2]), num(d[3], 1)];
  const fallback = normScaled(dv) || [0, 0, 0, 1];
  const p = quatParts(q, null);
  if (!p) return fallback;
  const x = num(p[0], fallback[0]), y = num(p[1], fallback[1]);
  const z = num(p[2], fallback[2]), w = num(p[3], fallback[3]);
  return normScaled([x, y, z, w]) || fallback;
}

const fin3 = (a) => [num(a?.[0]), num(a?.[1]), num(a?.[2])];
/** Overflow-safe normalize (scale by max component before hypot). */
const normScaled = (c) => {
  const m = Math.max(...c.map((v) => Math.abs(v)));
  if (!(m >= EPS)) return null;
  const sc = c.map((v) => v / m);
  const l = Math.hypot(...sc);
  return sc.map((v) => v / l);
};

export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  neg: (a) => [-a[0], -a[1], -a[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  lenSq: (a) => a[0] * a[0] + a[1] * a[1] + a[2] * a[2],
  norm: (a) => normScaled(fin3(a)) || [0, 0, 0],
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  angle: (a, b) => {
    const na = normScaled(fin3(a)), nb = normScaled(fin3(b));
    if (!na || !nb) return 0;
    return Math.acos(clamp(na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2], -1, 1));
  },
  reflect: (a, n) => {
    const d = 2 * (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]);
    return [a[0] - d * n[0], a[1] - d * n[1], a[2] - d * n[2]];
  },
  project: (a, b) => {
    const d = b[0] * b[0] + b[1] * b[1] + b[2] * b[2];
    if (d < EPS) return [0, 0, 0];
    const s = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / d;
    return [b[0] * s, b[1] * s, b[2] * s];
  },
  min: (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
  max: (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
  clampLength: (a, max) => {
    const v = fin3(a), m = Math.max(0, num(max));
    const mx = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
    if (!(mx >= EPS)) return v;
    const l = mx * Math.hypot(v[0] / mx, v[1] / mx, v[2] / mx);
    if (!(l > m)) return v;
    const n = normScaled(v);
    return n ? n.map((c) => c * m) : v;
  },
};

export const M4 = () => new Float32Array(16);

export const m4 = {
  identity(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  copy(o, a) { o.set(a); return o; },
  /** o = a * b. Alias-safe: o may be a and/or b. */
  mul(o, a, b) {
    const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3];
    const a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7];
    const a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11];
    const a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3;
      o[c * 4 + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
      o[c * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
      o[c * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
    }
    return o;
  },
  fromTRS(o, t, r, s) {
    const tv = fin3(t).map((v) => clamp(v, -1e7, 1e7));
    const sv = [num(s?.[0], 1, -1e6, 1e6), num(s?.[1], 1, -1e6, 1e6), num(s?.[2], 1, -1e6, 1e6)];
    const qn = normScaled([num(r?.[0]), num(r?.[1]), num(r?.[2]), num(r?.[3], 1)]) || [0, 0, 0, 1];
    let [x, y, z, w] = qn;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    o[0] = (1 - (yy + zz)) * sv[0]; o[1] = (xy + wz) * sv[0]; o[2] = (xz - wy) * sv[0]; o[3] = 0;
    o[4] = (xy - wz) * sv[1]; o[5] = (1 - (xx + zz)) * sv[1]; o[6] = (yz + wx) * sv[1]; o[7] = 0;
    o[8] = (xz + wy) * sv[2]; o[9] = (yz - wx) * sv[2]; o[10] = (1 - (xx + yy)) * sv[2]; o[11] = 0;
    o[12] = tv[0]; o[13] = tv[1]; o[14] = tv[2]; o[15] = 1;
    return o;
  },
  /** Alias of fromTRS (compose a TRS matrix). */
  compose(o, t, r, s) { return m4.fromTRS(o, t, r, s); },
  /**
   * Split a TRS matrix into { position, quaternion, scale }.
   * A mirrored matrix (negative determinant) reports a negative x scale.
   * Zero-scale axes fall back to an orthonormal completion, never NaN.
   */
  decompose(m) {
    const position = [num(m?.[12], 0, -1e7, 1e7), num(m?.[13], 0, -1e7, 1e7), num(m?.[14], 0, -1e7, 1e7)];
    let c0 = [num(m?.[0]), num(m?.[1]), num(m?.[2])];
    let c1 = [num(m?.[4]), num(m?.[5]), num(m?.[6])];
    let c2 = [num(m?.[8]), num(m?.[9]), num(m?.[10])];
    const colLen = (c) => { const m = Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2]));
      return m > 0 ? Math.min(1e6, m * Math.hypot(c[0] / m, c[1] / m, c[2] / m)) : 0; };
    let sx = colLen(c0); const sy = colLen(c1), sz = colLen(c2);
    const n0 = normScaled(c0), n1 = normScaled(c1), n2 = normScaled(c2);
    if (n0 && n1 && n2 && v3.dot(n0, v3.cross(n1, n2)) < 0) sx = -sx;
    const basis = (c, s, fallback) => (Math.abs(s) >= EPS ? normScaled(c) : fallback);
    let b0 = basis(c0, sx, null), b1 = basis(c1, sy, null), b2 = basis(c2, sz, null);
    // Complete any degenerate axis from the surviving ones (right-handed).
    if (!b0 && !b1 && !b2) { b0 = [1, 0, 0]; b1 = [0, 1, 0]; b2 = [0, 0, 1]; }
    else if (!b0) { b1 = b1 || [0, 1, 0]; b2 = b2 || v3.norm(v3.cross(b1, [1, 0, 0])); b0 = v3.cross(b1, b2); }
    else if (!b1) { b2 = b2 || v3.norm(v3.cross(b0, [0, 1, 0])); b1 = v3.cross(b2, b0); }
    else if (!b2) { b2 = v3.cross(b0, b1); }
    // Re-orthogonalize against shear so the quaternion is a pure rotation.
    b1 = v3.norm(v3.sub(b1, v3.scale(b0, v3.dot(b0, b1))));
    if (v3.lenSq(b1) < EPS) b1 = v3.norm(v3.cross([0, 0, 1], b0));
    b2 = v3.cross(b0, b1);
    const rot = new Float32Array(16);
    rot[0] = b0[0]; rot[1] = b0[1]; rot[2] = b0[2];
    rot[4] = b1[0]; rot[5] = b1[1]; rot[6] = b1[2];
    rot[8] = b2[0]; rot[9] = b2[1]; rot[10] = b2[2];
    rot[15] = 1;
    return { position, quaternion: quat.fromRotationMatrix(rot), scale: [sx, sy, sz] };
  },
  determinant(m) {
    const c0 = [num(m?.[0]), num(m?.[1]), num(m?.[2])];
    const c1 = [num(m?.[4]), num(m?.[5]), num(m?.[6])];
    const c2 = [num(m?.[8]), num(m?.[9]), num(m?.[10])];
    return v3.dot(c0, v3.cross(c1, c2)) * num(m?.[15], 1);
  },
  perspective(o, fovY, aspect, near, far) {
    // Guard: aspect 0 / NaN and near >= far are the classic black-screen traps.
    const a = Number.isFinite(aspect) && aspect > 0.001 ? Math.min(aspect, 100) : 1;
    const n = clamp(Number.isFinite(near) && near > 0 ? near : 0.1, 1e-4, 1e6);
    const f = clamp(Number.isFinite(far) && far > n + EPS ? far : n + 1000, n + EPS, 1e7);
    const fovy = Number.isFinite(fovY) ? clamp(fovY, 0.05, Math.PI - 0.05) : Math.PI / 3;
    const t = 1 / Math.tan(fovy / 2);
    o.fill(0);
    o[0] = t / a; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
    return o;
  },
  ortho(o, l, r, b, t, n, f) {
    let left = num(l, -1, -1e7, 1e7), right = num(r, 1, -1e7, 1e7);
    let bottom = num(b, -1, -1e7, 1e7), top = num(t, 1, -1e7, 1e7);
    let near = num(n, 0.1, -1e7, 1e7), far = num(f, 1000, -1e7, 1e7);
    if (Math.abs(right - left) < EPS) { left -= 0.5; right += 0.5; }
    if (Math.abs(top - bottom) < EPS) { bottom -= 0.5; top += 0.5; }
    if (Math.abs(far - near) < EPS) far = near + 1;
    const lr = 1 / (right - left), bt = 1 / (top - bottom), nf = 1 / (far - near);
    o.fill(0);
    o[0] = 2 * lr; o[5] = 2 * bt; o[10] = -2 * nf;
    o[12] = -(right + left) * lr; o[13] = -(top + bottom) * bt; o[14] = -(far + near) * nf; o[15] = 1;
    return o;
  },
  lookAt(o, eye, center, up) {
    const e = vec3(eye, [0, 0, 0], -1e7, 1e7), c = vec3(center, [0, 0, 0], -1e7, 1e7);
    const zn = normScaled([e[0] - c[0], e[1] - c[1], e[2] - c[2]]) || [0, 0, 1];
    let [zx, zy, zz] = zn;
    let u = normScaled(vec3(up, [0, 1, 0])) || [0, 1, 0];
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
    let xl = Math.hypot(xx, xy, xz);
    if (xl < EPS) { // up parallel to view dir: pick the least-aligned world axis
      u = Math.abs(zy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      xx = u[1] * zz - u[2] * zy; xy = u[2] * zx - u[0] * zz; xz = u[0] * zy - u[1] * zx;
      xl = Math.hypot(xx, xy, xz) || 1;
    }
    xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
    o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
    o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
    o[15] = 1;
    return o;
  },
  /** Inverse; singular / non-finite input yields identity (never NaN). Alias-safe. */
  invert(o, a) {
    if (!a || typeof a.length !== 'number' || a.length < 16) { m4.identity(o); return o; }
    const A = Array.from({ length: 16 }, (_, i) => num(a[i]));
    const a00 = A[0], a01 = A[1], a02 = A[2], a03 = A[3];
    const a10 = A[4], a11 = A[5], a12 = A[6], a13 = A[7];
    const a20 = A[8], a21 = A[9], a22 = A[10], a23 = A[11];
    const a30 = A[12], a31 = A[13], a32 = A[14], a33 = A[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) { m4.identity(o); return o; }
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  /** Transpose; alias-safe (o may be a). */
  transpose(o, a) {
    if (!a || typeof a.length !== 'number' || a.length < 16) { m4.identity(o); return o; }
    if (o !== a) for (let i = 0; i < 16; i++) o[i] = num(a[i]);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const tmp = o[i * 4 + j]; o[i * 4 + j] = o[j * 4 + i]; o[j * 4 + i] = tmp;
    }
    return o;
  },
  transformPoint(m, p) {
    const x = num(p?.[0]), y = num(p?.[1]), z = num(p?.[2]);
    let w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (!Number.isFinite(w) || Math.abs(w) < EPS) w = 1;
    const out = [
      (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
    ];
    return out.every(Number.isFinite) ? out : [0, 0, 0];
  },
  transformDir(m, p) {
    const x = num(p?.[0]), y = num(p?.[1]), z = num(p?.[2]);
    const out = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
    return out.every(Number.isFinite) ? out : [0, 0, 0];
  },
};

export const quat = {
  identity: () => [0, 0, 0, 1],
  fromAxisAngle(axis, rad) {
    let a = v3.norm(vec3(axis, [0, 1, 0]));
    if (v3.lenSq(a) < EPS) a = [0, 1, 0];
    const half = num(rad) * 0.5, s = Math.sin(half);
    return [a[0] * s, a[1] * s, a[2] * s, Math.cos(half)];
  },
  fromEulerDeg(e) {
    const x = num(e?.[0]) * DEG2RAD * 0.5, y = num(e?.[1]) * DEG2RAD * 0.5, z = num(e?.[2]) * DEG2RAD * 0.5;
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [
      sx * cy * cz + cx * sy * sz,
      cx * sy * cz - sx * cy * sz,
      cx * cy * sz + sx * sy * cz,
      cx * cy * cz - sx * sy * sz,
    ];
  },
  toEulerDeg(q) {
    const [x, y, z, w] = quatNorm(q);
    const sinp = clamp(2 * (w * y - z * x), -1, 1);
    const pitch = Math.abs(sinp) >= 0.999999 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    return [
      Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * RAD2DEG,
      pitch * RAD2DEG,
      Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * RAD2DEG,
    ];
  },
  /** Quaternion from the upper 3x3 of a column-major matrix (assumed rotation). */
  fromRotationMatrix(m) {
    const m00 = num(m?.[0], 1), m01 = num(m?.[1]), m02 = num(m?.[2]);
    const m10 = num(m?.[4]), m11 = num(m?.[5], 1), m12 = num(m?.[6]);
    const m20 = num(m?.[8]), m21 = num(m?.[9]), m22 = num(m?.[10], 1);
    const trace = m00 + m11 + m22;
    let x, y, z, w;
    if (trace > 0) {
      const s = Math.sqrt(trace + 1) * 2;
      w = s / 4; x = (m12 - m21) / s; y = (m20 - m02) / s; z = (m01 - m10) / s;
    } else if (m00 > m11 && m00 > m22) {
      const s = Math.sqrt(Math.max(0, 1 + m00 - m11 - m22)) * 2 || EPS;
      w = (m12 - m21) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s;
    } else if (m11 > m22) {
      const s = Math.sqrt(Math.max(0, 1 + m11 - m00 - m22)) * 2 || EPS;
      w = (m20 - m02) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s;
    } else {
      const s = Math.sqrt(Math.max(0, 1 + m22 - m00 - m11)) * 2 || EPS;
      w = (m01 - m10) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4;
    }
    return quatNorm([x, y, z, w]);
  },
  mul(a, b) {
    const A = quatNorm(a), B = quatNorm(b);
    return quatNorm([
      A[3] * B[0] + A[0] * B[3] + A[1] * B[2] - A[2] * B[1],
      A[3] * B[1] - A[0] * B[2] + A[1] * B[3] + A[2] * B[0],
      A[3] * B[2] + A[0] * B[1] - A[1] * B[0] + A[2] * B[3],
      A[3] * B[3] - A[0] * B[0] - A[1] * B[1] - A[2] * B[2],
    ]);
  },
  conjugate(q) { const [x, y, z, w] = quatNorm(q); return [-x, -y, -z, w]; },
  invert(q) { return quat.conjugate(q); },
  dot(a, b) {
    const A = quatNorm(a), B = quatNorm(b);
    return A[0] * B[0] + A[1] * B[1] + A[2] * B[2] + A[3] * B[3];
  },
  angleTo(a, b) { return 2 * Math.acos(clamp(Math.abs(quat.dot(a, b)), 0, 1)); },
  rotateVec3(q, v) {
    const [x, y, z, w] = quatNorm(q);
    const p = fin3(v);
    // p + 2 * cross(q.xyz, cross(q.xyz, p) + w * p)
    const cx = y * p[2] - z * p[1] + w * p[0];
    const cy = z * p[0] - x * p[2] + w * p[1];
    const cz = x * p[1] - y * p[0] + w * p[2];
    return [
      p[0] + 2 * (y * cz - z * cy),
      p[1] + 2 * (z * cx - x * cz),
      p[2] + 2 * (x * cy - y * cx),
    ];
  },
  slerp(a, b, t) {
    const A = quatNorm(a);
    let [bx, by, bz, bw] = quatNorm(b);
    const tt = clamp01(t);
    let cos = A[0] * bx + A[1] * by + A[2] * bz + A[3] * bw;
    if (cos < 0) { cos = -cos; bx = -bx; by = -by; bz = -bz; bw = -bw; }
    cos = clamp(cos, -1, 1);
    if (cos > 0.9995) {
      return quatNorm([lerp(A[0], bx, tt), lerp(A[1], by, tt), lerp(A[2], bz, tt), lerp(A[3], bw, tt)]);
    }
    const th = Math.acos(cos), s = Math.sin(th) || EPS;
    const wa = Math.sin((1 - tt) * th) / s, wb = Math.sin(tt * th) / s;
    return quatNorm([A[0] * wa + bx * wb, A[1] * wa + by * wb, A[2] * wa + bz * wb, A[3] * wa + bw * wb]);
  },
};

/* ---------------- curves ---------------- */

const cleanPoints = (points) => (Array.isArray(points) ? points.slice(0, 4096).map((p) => vec3(p, [0, 0, 0], -1e7, 1e7)) : []);

/** One Catmull-Rom segment: point between p1 and p2, guided by p0/p3.
 *  tension 0.5 is the classic curve; 0 is straight lines, 1 is loose. */
export function catmullRom(p0, p1, p2, p3, t, tension = 0.5) {
  const a = vec3(p0), b = vec3(p1), c = vec3(p2), d = vec3(p3);
  const tt = clamp01(t), k = num(tension, 0.5, 0, 1);
  const t2 = tt * tt, t3 = t2 * tt;
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const m1 = (c[i] - a[i]) * k, m2 = (d[i] - b[i]) * k;
    out[i] = (2 * t3 - 3 * t2 + 1) * b[i] + (t3 - 2 * t2 + tt) * m1
      + (-2 * t3 + 3 * t2) * c[i] + (t3 - t2) * m2;
  }
  return out;
}

/** Point at t in [0,1] along a Catmull-Rom curve through `points`.
 *  opts: { closed = false, tension = 0.5 }. Passes through every point. */
export function catmullRomPoint(points, t, opts = {}) {
  const pts = cleanPoints(points);
  if (!pts.length) return [0, 0, 0];
  if (pts.length === 1) return [...pts[0]];
  const closed = !!opts.closed, tension = opts.tension ?? 0.5;
  const tt = clamp01(t);
  if (pts.length === 2 && !closed) return v3.lerp(pts[0], pts[1], tt);
  const n = pts.length;
  const spans = closed ? n : n - 1;
  const f = Math.min(tt * spans, spans - EPS);
  const i = Math.floor(f), local = f - i;
  const at = (j) => closed ? pts[((j % n) + n) % n] : pts[clamp(j, 0, n - 1)];
  return catmullRom(at(i - 1), at(i), at(i + 1), at(i + 2), local, tension);
}

export function catmullRomTangent(points, t, opts = {}) {
  const e = 1e-3, tt = clamp01(t);
  const a = catmullRomPoint(points, Math.max(0, tt - e), opts);
  const b = catmullRomPoint(points, Math.min(1, tt + e), opts);
  const d = v3.sub(b, a);
  return v3.lenSq(d) < EPS ? [0, 0, 1] : v3.norm(d);
}

/** Sample `segments + 1` evenly-spaced (in t) points along the curve. */
export function sampleCatmullRom(points, segments = 32, opts = {}) {
  const seg = clamp(Math.round(num(segments, 32)), 1, 4096);
  const out = [];
  for (let i = 0; i <= seg; i++) out.push(catmullRomPoint(points, i / seg, opts));
  return out;
}

/** Bezier point for any number of control points (de Casteljau). */
export function bezierPoint(points, t) {
  let pts = cleanPoints(points).slice(0, 1024);
  if (!pts.length) return [0, 0, 0];
  const tt = clamp01(t);
  while (pts.length > 1) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) next.push(v3.lerp(pts[i], pts[i + 1], tt));
    pts = next;
  }
  return pts[0];
}
export const quadraticBezier = (p0, p1, p2, t) => bezierPoint([p0, p1, p2], t);
export const cubicBezier = (p0, p1, p2, p3, t) => bezierPoint([p0, p1, p2, p3], t);

export function polylineLength(points, closed = false) {
  const pts = cleanPoints(points);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += v3.dist(pts[i - 1], pts[i]);
  if (closed && pts.length > 2) len += v3.dist(pts[pts.length - 1], pts[0]);
  return len;
}

/** Resample a polyline to `segments + 1` arc-length-even points. */
export function resamplePolyline(points, segments = 32, closed = false) {
  const pts = cleanPoints(points);
  const seg = clamp(Math.round(num(segments, 32)), 1, 8192);
  if (!pts.length) return Array.from({ length: seg + 1 }, () => [0, 0, 0]);
  if (pts.length === 1) return Array.from({ length: seg + 1 }, () => [...pts[0]]);
  const ring = closed && pts.length > 2 ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < ring.length; i++) cum.push(cum[i - 1] + v3.dist(ring[i - 1], ring[i]));
  const total = cum[cum.length - 1];
  const out = [];
  let j = 1;
  for (let i = 0; i <= seg; i++) {
    const target = total * (i / seg);
    while (j < cum.length - 1 && cum[j] < target) j++;
    const span = cum[j] - cum[j - 1];
    const local = span < EPS ? 0 : (target - cum[j - 1]) / span;
    out.push(v3.lerp(ring[j - 1], ring[j], local));
  }
  return out;
}

/* ---------------- easing ----------------
 * Every function maps [0,1] -> real with f(0)=0, f(1)=1 (input is clamped,
 * NaN -> 0). back/elastic deliberately overshoot outside [0,1] mid-curve;
 * all others stay inside it and are monotonic. */
const easeIn = {
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  quart: (t) => t * t * t * t,
  sine: (t) => 1 - Math.cos(t * Math.PI / 2),
  expo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  circ: (t) => 1 - Math.sqrt(Math.max(0, 1 - t * t)),
  back: (t) => { const s = 1.70158; return t * t * ((s + 1) * t - s); },
  elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1
    : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * (TAU / 3))),
};
function outBounce(t) {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) { const u = t - 1.5 / d; return n * u * u + 0.75; }
  if (t < 2.5 / d) { const u = t - 2.25 / d; return n * u * u + 0.9375; }
  const u = t - 2.625 / d; return n * u * u + 0.984375;
}
export const Easing = { linear: (t) => clamp01(t) };
for (const [name, fn] of Object.entries(easeIn)) {
  const cap = name[0].toUpperCase() + name.slice(1);
  Easing[`in${cap}`] = (t) => fn(clamp01(t));
  Easing[`out${cap}`] = (t) => 1 - fn(1 - clamp01(t));
  Easing[`inOut${cap}`] = (t) => {
    const tt = clamp01(t);
    return tt < 0.5 ? fn(tt * 2) / 2 : 1 - fn(2 - tt * 2) / 2;
  };
}
Easing.outBounce = (t) => outBounce(clamp01(t));
Easing.inBounce = (t) => 1 - outBounce(1 - clamp01(t));
Easing.inOutBounce = (t) => {
  const tt = clamp01(t);
  return tt < 0.5 ? (1 - outBounce(1 - tt * 2)) / 2 : (1 + outBounce(tt * 2 - 1)) / 2;
};
export const easing = Easing;

/* ---------------- frustum / rays ---------------- */

/** Normalized Gribb-Hartmann frustum planes from a column-major view-projection.
 *  Non-finite input yields pass-through planes (culling off, scene still draws). */
export function frustumPlanes(vp) {
  if (!vp || typeof vp.length !== 'number' || vp.length < 16 || !Array.from({ length: 16 }, (_, i) => vp[i]).every(Number.isFinite)) {
    return Array.from({ length: 6 }, () => [0, 0, 0, 1]);
  }
  const p = [];
  for (let i = 0; i < 3; i++) {
    p.push([vp[3] + vp[i], vp[7] + vp[4 + i], vp[11] + vp[8 + i], vp[15] + vp[12 + i]]);
    p.push([vp[3] - vp[i], vp[7] - vp[4 + i], vp[11] - vp[8 + i], vp[15] - vp[12 + i]]);
  }
  for (const pl of p) {
    const l = Math.hypot(pl[0], pl[1], pl[2]);
    if (l >= EPS) { pl[0] /= l; pl[1] /= l; pl[2] /= l; pl[3] /= l; }
    else { pl[0] = pl[1] = pl[2] = 0; pl[3] = 1; }
  }
  return p;
}

export function aabbInFrustum(planes, lo, hi) {
  if (!planes || !planes.length) return true;
  const a = vec3(lo), b = vec3(hi);
  const mn = v3.min(a, b), mx = v3.max(a, b);
  for (const pl of planes) {
    if (!pl || typeof pl.length !== 'number' || pl.length < 4) continue;
    const x = pl[0] > 0 ? mx[0] : mn[0];
    const y = pl[1] > 0 ? mx[1] : mn[1];
    const z = pl[2] > 0 ? mx[2] : mn[2];
    if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < 0) return false;
  }
  return true;
}

/** Ray vs AABB. Returns entry distance (exit distance if origin is inside) or null. */
export function rayAABB(o, d, lo, hi) {
  const origin = vec3(o), dir = fin3(d);
  if (v3.lenSq(dir) < EPS) return null;
  const a = vec3(lo), b = vec3(hi);
  const mn = v3.min(a, b), mx = v3.max(a, b);
  let tmin = -Infinity, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-9) {
      if (origin[i] < mn[i] || origin[i] > mx[i]) return null;
    } else {
      let t1 = (mn[i] - origin[i]) / dir[i], t2 = (mx[i] - origin[i]) / dir[i];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : tmax;
}

/** World-space ray through NDC point (nx, ny in [-1,1]) given inverse view-projection. */
export function screenRay(invVP, nx, ny) {
  const x = clamp(num(nx), -1, 1), y = clamp(num(ny), -1, 1);
  const near = m4.transformPoint(invVP, [x, y, -1]);
  const far = m4.transformPoint(invVP, [x, y, 1]);
  const d = v3.sub(far, near);
  return { origin: near, dir: v3.lenSq(d) < EPS ? [0, 0, -1] : v3.norm(d) };
}

/* ---------------- color ---------------- */

const NAMED_COLORS = {
  white: [1, 1, 1], black: [0, 0, 0], red: [1, 0, 0], green: [0, 1, 0],
  lime: [0, 1, 0], blue: [0, 0, 1], navy: [0, 0, 0.5], cyan: [0, 1, 1],
  aqua: [0, 1, 1], teal: [0, 0.5, 0.5], magenta: [1, 0, 1], fuchsia: [1, 0, 1],
  yellow: [1, 1, 0], orange: [1, 0.5, 0], purple: [0.5, 0, 0.5], violet: [0.93, 0.51, 0.93],
  pink: [1, 0.75, 0.8], brown: [0.65, 0.16, 0.16], gray: [0.5, 0.5, 0.5], grey: [0.5, 0.5, 0.5],
  silver: [0.75, 0.75, 0.75], gold: [1, 0.84, 0], maroon: [0.5, 0, 0], olive: [0.5, 0.5, 0],
  coral: [1, 0.5, 0.31], crimson: [0.86, 0.08, 0.24], indigo: [0.29, 0, 0.51],
};

/** HSL -> RGB. h in degrees (wraps), s/l in [0,1] (values > 1 read as percents). */
export function hslToRgb(h, s, l) {
  const hue = wrap(num(h), 0, 360) / 360;
  let sat = num(s), lig = num(l);
  if (sat > 1) sat /= 100;
  if (lig > 1) lig /= 100;
  sat = clamp01(sat); lig = clamp01(lig);
  if (sat < EPS) return [lig, lig, lig];
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const channel = (t0) => {
    const t = wrap(t0, 0, 1);
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [channel(hue + 1 / 3), channel(hue), channel(hue - 1 / 3)];
}

/** RGB ([0,1] triple) -> [h degrees, s, l]. */
export function rgbToHsl(rgb) {
  const [r, g, b] = vec3(rgb, [0, 0, 0], 0, 1);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2, d = mx - mn;
  if (d < EPS) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [wrap(h * 60, 0, 360), clamp01(s), clamp01(l)];
}

export const rgbToHex = (rgb) => {
  const [r, g, b] = vec3(rgb, [0, 0, 0], 0, 1);
  const byte = (c) => Math.round(c * 255).toString(16).padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}`;
};

/** Blend two colors (any colorToRGB input) in RGB space. */
export function lerpColor(a, b, t) {
  const A = colorToRGB(a), B = colorToRGB(b);
  return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
}
/** Blend two colors along the HSL hue wheel (short way around). */
export function lerpColorHsl(a, b, t) {
  const A = rgbToHsl(colorToRGB(a)), B = rgbToHsl(colorToRGB(b));
  return hslToRgb(lerpAngle(A[0] * DEG2RAD, B[0] * DEG2RAD, t) * RAD2DEG,
    lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}

const srgbChannel = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linearChannel = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
/** sRGB -> linear for a scalar or [r,g,b]. */
export const srgbToLinear = (c) => (Array.isArray(c) || ArrayBuffer.isView(c)
  ? [srgbChannel(clamp01(c[0])), srgbChannel(clamp01(c[1])), srgbChannel(clamp01(c[2]))]
  : srgbChannel(clamp01(c)));
/** Linear -> sRGB for a scalar or [r,g,b]. */
export const linearToSrgb = (c) => (Array.isArray(c) || ArrayBuffer.isView(c)
  ? [linearChannel(clamp01(c[0])), linearChannel(clamp01(c[1])), linearChannel(clamp01(c[2]))]
  : linearChannel(clamp01(c)));

/**
 * Parse a color into a 0..1 RGB triple. Accepts [r,g,b], {r,g,b}, 0xrrggbb,
 * "#rgb" / "#rrggbb" / "#rrggbbaa", "rgb(r,g,b)" (0-255 or %), "hsl(h,s%,l%)",
 * and common CSS names. Anything else yields `def`.
 */
export function colorToRGB(c, def = [0.8, 0.8, 0.8]) {
  const fallback = vec3(def, [0.8, 0.8, 0.8], 0, 1);
  if (Array.isArray(c) || ArrayBuffer.isView(c)) {
    return [num(c[0], fallback[0], 0, 1), num(c[1], fallback[1], 0, 1), num(c[2], fallback[2], 0, 1)];
  }
  if (c && typeof c === 'object' && ('r' in c || 'g' in c || 'b' in c)) {
    return [num(c.r, fallback[0], 0, 1), num(c.g, fallback[1], 0, 1), num(c.b, fallback[2], 0, 1)];
  }
  if (typeof c === 'number' && Number.isFinite(c)) {
    const v = Math.trunc(c);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }
  if (typeof c === 'string') {
    const s = c.trim().toLowerCase();
    const fn = s.match(/^(rgb|hsl)a?\(([^)]+)\)$/);
    if (fn) {
      const parts = fn[2].split(/[,\s/]+/).filter(Boolean);
      if (parts.length >= 3) {
        if (fn[1] === 'hsl') return hslToRgb(parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2]));
        const chan = (p) => clamp01(p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p) / 255);
        return [chan(parts[0]), chan(parts[1]), chan(parts[2])];
      }
      return fallback;
    }
    let hex = s.replace(/^#/, '');
    if (hex.length === 3 || hex.length === 4) hex = [...hex.slice(0, 3)].map((ch) => ch + ch).join('');
    if (hex.length === 8) hex = hex.slice(0, 6);
    if (/^[0-9a-f]{6}$/.test(hex)) {
      return [parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255];
    }
    if (Object.hasOwn(NAMED_COLORS, s)) return [...NAMED_COLORS[s]];
  }
  return fallback;
}
