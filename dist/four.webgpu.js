/* Four.js v2.0.0 — MIT License — https://github.com/NinjaSin150/Four.js */

// src/math.js
var EPS = 1e-6;
var TAU = Math.PI * 2;
var DEG2RAD = Math.PI / 180;
var RAD2DEG = 180 / Math.PI;
var clamp = (v, a, b) => {
  const lo = a < b ? a : b, hi = a < b ? b : a;
  const x = typeof v === "number" ? v : NaN;
  return !(x >= lo) ? lo : x > hi ? hi : x;
};
var clamp01 = (v) => clamp(v, 0, 1);
function num(v, def = 0, min = -Infinity, max = Infinity) {
  const lo = Number.isNaN(min) ? -Infinity : min;
  const hi = Number.isNaN(max) ? Infinity : max;
  const d = Number.isFinite(def) ? def : 0;
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return clamp(Number.isFinite(n) ? n : d, lo, hi);
}
var lerp = (a, b, t) => {
  const x = num(a), y = num(b), tt = clamp01(t);
  const r = x * (1 - tt) + y * tt;
  return Number.isFinite(r) ? r : x;
};
function vec3(v, def = [0, 0, 0], min = -Infinity, max = Infinity) {
  const d = [num(def?.[0]), num(def?.[1]), num(def?.[2])];
  let src = null;
  if (v && typeof v === "object") {
    if ("x" in v || "y" in v || "z" in v) src = [v.x, v.y, v.z];
    else if (typeof v.length === "number") src = v;
    else if (typeof v[Symbol.iterator] === "function") {
      src = [];
      const it = v[Symbol.iterator]();
      for (let i = 0; i < 3; i++) {
        const n = it.next();
        if (n.done) break;
        src.push(n.value);
      }
    }
  }
  if (!src) return d;
  return [num(src[0], d[0], min, max), num(src[1], d[1], min, max), num(src[2], d[2], min, max)];
}
function quatParts(q, def) {
  if (q && typeof q === "object" && ("x" in q || "w" in q)) return [q.x, q.y, q.z, q.w];
  if (q && typeof q.length === "number") return [q[0], q[1], q[2], q[3]];
  return def;
}
function quatNorm(q, def = [0, 0, 0, 1]) {
  const d = quatParts(def, [0, 0, 0, 1]);
  const dv = [num(d[0]), num(d[1]), num(d[2]), num(d[3], 1)];
  const fallback = normScaled(dv) || [0, 0, 0, 1];
  const p = quatParts(q, null);
  if (!p) return fallback;
  const x = num(p[0], fallback[0]), y = num(p[1], fallback[1]);
  const z = num(p[2], fallback[2]), w = num(p[3], fallback[3]);
  return normScaled([x, y, z, w]) || fallback;
}
var fin3 = (a) => [num(a?.[0]), num(a?.[1]), num(a?.[2])];
var normScaled = (c) => {
  const m = Math.max(...c.map((v) => Math.abs(v)));
  if (!(m >= EPS)) return null;
  const sc = c.map((v) => v / m);
  const l = Math.hypot(...sc);
  return sc.map((v) => v / l);
};
var v3 = {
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
  }
};
var M4 = () => new Float32Array(16);
var m4 = {
  identity(o) {
    o.fill(0);
    o[0] = o[5] = o[10] = o[15] = 1;
    return o;
  },
  copy(o, a) {
    o.set(a);
    return o;
  },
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
    o[0] = (1 - (yy + zz)) * sv[0];
    o[1] = (xy + wz) * sv[0];
    o[2] = (xz - wy) * sv[0];
    o[3] = 0;
    o[4] = (xy - wz) * sv[1];
    o[5] = (1 - (xx + zz)) * sv[1];
    o[6] = (yz + wx) * sv[1];
    o[7] = 0;
    o[8] = (xz + wy) * sv[2];
    o[9] = (yz - wx) * sv[2];
    o[10] = (1 - (xx + yy)) * sv[2];
    o[11] = 0;
    o[12] = tv[0];
    o[13] = tv[1];
    o[14] = tv[2];
    o[15] = 1;
    return o;
  },
  /** Alias of fromTRS (compose a TRS matrix). */
  compose(o, t, r, s) {
    return m4.fromTRS(o, t, r, s);
  },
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
    const colLen = (c) => {
      const m2 = Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2]));
      return m2 > 0 ? Math.min(1e6, m2 * Math.hypot(c[0] / m2, c[1] / m2, c[2] / m2)) : 0;
    };
    let sx = colLen(c0);
    const sy = colLen(c1), sz = colLen(c2);
    const n0 = normScaled(c0), n1 = normScaled(c1), n2 = normScaled(c2);
    if (n0 && n1 && n2 && v3.dot(n0, v3.cross(n1, n2)) < 0) sx = -sx;
    const basis = (c, s, fallback) => Math.abs(s) >= EPS ? normScaled(c) : fallback;
    let b0 = basis(c0, sx, null), b1 = basis(c1, sy, null), b2 = basis(c2, sz, null);
    if (!b0 && !b1 && !b2) {
      b0 = [1, 0, 0];
      b1 = [0, 1, 0];
      b2 = [0, 0, 1];
    } else if (!b0) {
      b1 = b1 || [0, 1, 0];
      b2 = b2 || v3.norm(v3.cross(b1, [1, 0, 0]));
      b0 = v3.cross(b1, b2);
    } else if (!b1) {
      b2 = b2 || v3.norm(v3.cross(b0, [0, 1, 0]));
      b1 = v3.cross(b2, b0);
    } else if (!b2) {
      b2 = v3.cross(b0, b1);
    }
    b1 = v3.norm(v3.sub(b1, v3.scale(b0, v3.dot(b0, b1))));
    if (v3.lenSq(b1) < EPS) b1 = v3.norm(v3.cross([0, 0, 1], b0));
    b2 = v3.cross(b0, b1);
    const rot = new Float32Array(16);
    rot[0] = b0[0];
    rot[1] = b0[1];
    rot[2] = b0[2];
    rot[4] = b1[0];
    rot[5] = b1[1];
    rot[6] = b1[2];
    rot[8] = b2[0];
    rot[9] = b2[1];
    rot[10] = b2[2];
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
    const a = Number.isFinite(aspect) && aspect > 1e-3 ? Math.min(aspect, 100) : 1;
    const n = clamp(Number.isFinite(near) && near > 0 ? near : 0.1, 1e-4, 1e6);
    const f = clamp(Number.isFinite(far) && far > n + EPS ? far : n + 1e3, n + EPS, 1e7);
    const fovy = Number.isFinite(fovY) ? clamp(fovY, 0.05, Math.PI - 0.05) : Math.PI / 3;
    const t = 1 / Math.tan(fovy / 2);
    o.fill(0);
    o[0] = t / a;
    o[5] = t;
    o[10] = (f + n) / (n - f);
    o[11] = -1;
    o[14] = 2 * f * n / (n - f);
    return o;
  },
  ortho(o, l, r, b, t, n, f) {
    let left = num(l, -1, -1e7, 1e7), right = num(r, 1, -1e7, 1e7);
    let bottom = num(b, -1, -1e7, 1e7), top = num(t, 1, -1e7, 1e7);
    let near = num(n, 0.1, -1e7, 1e7), far = num(f, 1e3, -1e7, 1e7);
    if (Math.abs(right - left) < EPS) {
      left -= 0.5;
      right += 0.5;
    }
    if (Math.abs(top - bottom) < EPS) {
      bottom -= 0.5;
      top += 0.5;
    }
    if (Math.abs(far - near) < EPS) far = near + 1;
    const lr = 1 / (right - left), bt = 1 / (top - bottom), nf = 1 / (far - near);
    o.fill(0);
    o[0] = 2 * lr;
    o[5] = 2 * bt;
    o[10] = -2 * nf;
    o[12] = -(right + left) * lr;
    o[13] = -(top + bottom) * bt;
    o[14] = -(far + near) * nf;
    o[15] = 1;
    return o;
  },
  lookAt(o, eye, center, up) {
    const e = vec3(eye, [0, 0, 0], -1e7, 1e7), c = vec3(center, [0, 0, 0], -1e7, 1e7);
    const zn = normScaled([e[0] - c[0], e[1] - c[1], e[2] - c[2]]) || [0, 0, 1];
    let [zx, zy, zz] = zn;
    let u = normScaled(vec3(up, [0, 1, 0])) || [0, 1, 0];
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
    let xl = Math.hypot(xx, xy, xz);
    if (xl < EPS) {
      u = Math.abs(zy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      xx = u[1] * zz - u[2] * zy;
      xy = u[2] * zx - u[0] * zz;
      xz = u[0] * zy - u[1] * zx;
      xl = Math.hypot(xx, xy, xz) || 1;
    }
    xx /= xl;
    xy /= xl;
    xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx;
    o[1] = yx;
    o[2] = zx;
    o[3] = 0;
    o[4] = xy;
    o[5] = yy;
    o[6] = zy;
    o[7] = 0;
    o[8] = xz;
    o[9] = yz;
    o[10] = zz;
    o[11] = 0;
    o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
    o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
    o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
    o[15] = 1;
    return o;
  },
  /** Inverse; singular / non-finite input yields identity (never NaN). Alias-safe. */
  invert(o, a) {
    if (!a || typeof a.length !== "number" || a.length < 16) {
      m4.identity(o);
      return o;
    }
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
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) {
      m4.identity(o);
      return o;
    }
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
    if (!a || typeof a.length !== "number" || a.length < 16) {
      m4.identity(o);
      return o;
    }
    if (o !== a) for (let i = 0; i < 16; i++) o[i] = num(a[i]);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const tmp = o[i * 4 + j];
      o[i * 4 + j] = o[j * 4 + i];
      o[j * 4 + i] = tmp;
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
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w
    ];
    return out.every(Number.isFinite) ? out : [0, 0, 0];
  },
  transformDir(m, p) {
    const x = num(p?.[0]), y = num(p?.[1]), z = num(p?.[2]);
    const out = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
    return out.every(Number.isFinite) ? out : [0, 0, 0];
  }
};
var quat = {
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
      cx * cy * cz - sx * sy * sz
    ];
  },
  toEulerDeg(q) {
    const [x, y, z, w] = quatNorm(q);
    const sinp = clamp(2 * (w * y - z * x), -1, 1);
    const pitch = Math.abs(sinp) >= 0.999999 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    return [
      Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * RAD2DEG,
      pitch * RAD2DEG,
      Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * RAD2DEG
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
      w = s / 4;
      x = (m12 - m21) / s;
      y = (m20 - m02) / s;
      z = (m01 - m10) / s;
    } else if (m00 > m11 && m00 > m22) {
      const s = Math.sqrt(Math.max(0, 1 + m00 - m11 - m22)) * 2 || EPS;
      w = (m12 - m21) / s;
      x = s / 4;
      y = (m01 + m10) / s;
      z = (m02 + m20) / s;
    } else if (m11 > m22) {
      const s = Math.sqrt(Math.max(0, 1 + m11 - m00 - m22)) * 2 || EPS;
      w = (m20 - m02) / s;
      x = (m01 + m10) / s;
      y = s / 4;
      z = (m12 + m21) / s;
    } else {
      const s = Math.sqrt(Math.max(0, 1 + m22 - m00 - m11)) * 2 || EPS;
      w = (m01 - m10) / s;
      x = (m02 + m20) / s;
      y = (m12 + m21) / s;
      z = s / 4;
    }
    return quatNorm([x, y, z, w]);
  },
  mul(a, b) {
    const A = quatNorm(a), B = quatNorm(b);
    return quatNorm([
      A[3] * B[0] + A[0] * B[3] + A[1] * B[2] - A[2] * B[1],
      A[3] * B[1] - A[0] * B[2] + A[1] * B[3] + A[2] * B[0],
      A[3] * B[2] + A[0] * B[1] - A[1] * B[0] + A[2] * B[3],
      A[3] * B[3] - A[0] * B[0] - A[1] * B[1] - A[2] * B[2]
    ]);
  },
  conjugate(q) {
    const [x, y, z, w] = quatNorm(q);
    return [-x, -y, -z, w];
  },
  invert(q) {
    return quat.conjugate(q);
  },
  dot(a, b) {
    const A = quatNorm(a), B = quatNorm(b);
    return A[0] * B[0] + A[1] * B[1] + A[2] * B[2] + A[3] * B[3];
  },
  angleTo(a, b) {
    return 2 * Math.acos(clamp(Math.abs(quat.dot(a, b)), 0, 1));
  },
  rotateVec3(q, v) {
    const [x, y, z, w] = quatNorm(q);
    const p = fin3(v);
    const cx = y * p[2] - z * p[1] + w * p[0];
    const cy = z * p[0] - x * p[2] + w * p[1];
    const cz = x * p[1] - y * p[0] + w * p[2];
    return [
      p[0] + 2 * (y * cz - z * cy),
      p[1] + 2 * (z * cx - x * cz),
      p[2] + 2 * (x * cy - y * cx)
    ];
  },
  slerp(a, b, t) {
    const A = quatNorm(a);
    let [bx, by, bz, bw] = quatNorm(b);
    const tt = clamp01(t);
    let cos = A[0] * bx + A[1] * by + A[2] * bz + A[3] * bw;
    if (cos < 0) {
      cos = -cos;
      bx = -bx;
      by = -by;
      bz = -bz;
      bw = -bw;
    }
    cos = clamp(cos, -1, 1);
    if (cos > 0.9995) {
      return quatNorm([lerp(A[0], bx, tt), lerp(A[1], by, tt), lerp(A[2], bz, tt), lerp(A[3], bw, tt)]);
    }
    const th = Math.acos(cos), s = Math.sin(th) || EPS;
    const wa = Math.sin((1 - tt) * th) / s, wb = Math.sin(tt * th) / s;
    return quatNorm([A[0] * wa + bx * wb, A[1] * wa + by * wb, A[2] * wa + bz * wb, A[3] * wa + bw * wb]);
  }
};
var easeIn = {
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  quart: (t) => t * t * t * t,
  sine: (t) => 1 - Math.cos(t * Math.PI / 2),
  expo: (t) => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
  circ: (t) => 1 - Math.sqrt(Math.max(0, 1 - t * t)),
  back: (t) => {
    const s = 1.70158;
    return t * t * ((s + 1) * t - s);
  },
  elastic: (t) => t <= 0 ? 0 : t >= 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * (TAU / 3))
};
function outBounce(t) {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) {
    const u2 = t - 1.5 / d;
    return n * u2 * u2 + 0.75;
  }
  if (t < 2.5 / d) {
    const u2 = t - 2.25 / d;
    return n * u2 * u2 + 0.9375;
  }
  const u = t - 2.625 / d;
  return n * u * u + 0.984375;
}
var Easing = { linear: (t) => clamp01(t) };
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
function frustumPlanes(vp) {
  if (!vp || typeof vp.length !== "number" || vp.length < 16 || !Array.from({ length: 16 }, (_, i) => vp[i]).every(Number.isFinite)) {
    return Array.from({ length: 6 }, () => [0, 0, 0, 1]);
  }
  const p = [];
  for (let i = 0; i < 3; i++) {
    p.push([vp[3] + vp[i], vp[7] + vp[4 + i], vp[11] + vp[8 + i], vp[15] + vp[12 + i]]);
    p.push([vp[3] - vp[i], vp[7] - vp[4 + i], vp[11] - vp[8 + i], vp[15] - vp[12 + i]]);
  }
  for (const pl of p) {
    const l = Math.hypot(pl[0], pl[1], pl[2]);
    if (l >= EPS) {
      pl[0] /= l;
      pl[1] /= l;
      pl[2] /= l;
      pl[3] /= l;
    } else {
      pl[0] = pl[1] = pl[2] = 0;
      pl[3] = 1;
    }
  }
  return p;
}

// src/geometry.js
var MAX_SKIN_BONES = 64;
function hasSkin(g) {
  if (!g || !g.positions) return false;
  const need = g.positions.length / 3 * 4;
  return !!g.skinIndices && !!g.skinWeights && g.skinIndices.length >= need && g.skinWeights.length >= need;
}

// src/webgpu.js
var MAX_POINT_LIGHTS = 4;
var MESH_UNIFORM_BYTES = 448;
var UNIFORM_STRIDE = 512;
var SKY_STRIDE = 128;
var POST_UNIFORM_STRIDE = 256;
var POST_UNIFORM_BYTES = 32;
var HDR_FORMAT = "rgba16float";
var DRAW_SLOTS = 128;
var BONE_FLOATS = MAX_SKIN_BONES * 16;
var BONE_BYTES = BONE_FLOATS * Float32Array.BYTES_PER_ELEMENT;
var IDENTITY_MAT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function normalMatrix(model) {
  const inverse = M4();
  m4.invert(inverse, model);
  const out = M4();
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = inverse[r * 4 + c];
  out[3] = out[7] = out[11] = 0;
  out[12] = out[13] = out[14] = 0;
  out[15] = 1;
  return out;
}
var GBUF = typeof GPUBufferUsage !== "undefined" ? GPUBufferUsage : { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
var GTEX = typeof GPUTextureUsage !== "undefined" ? GPUTextureUsage : { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
var GSTAGE = typeof GPUShaderStage !== "undefined" ? GPUShaderStage : { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
var WGSL_MESH = (
  /* wgsl */
  `
struct Uniforms {
  viewProj  : mat4x4<f32>,
  model     : mat4x4<f32>,
  normal    : mat4x4<f32>,
  color     : vec4<f32>,   // rgb, a unused
  params    : vec4<f32>,   // metallic, roughness, opacity, texEnabled
  emissive  : vec4<f32>,   // rgb * intensity, w unused
  sun       : vec4<f32>,   // xyz dir (towards light), w intensity
  sunColor  : vec4<f32>,   // rgb, w unused
  ambient   : vec4<f32>,   // rgb, w unused
  fog       : vec4<f32>,   // density, exposure, fogMix, skinEnabled
  eye       : vec4<f32>,
  points    : array<vec4<f32>, 8>, // 4 x (xyz pos, w range) + 4 x (rgb, w intensity)
};
@group(0) @binding(0) var<uniform> U : Uniforms;
@group(0) @binding(1) var samp : sampler;
@group(0) @binding(2) var tex : texture_2d<f32>;
@group(0) @binding(3) var<storage, read> bones : array<mat4x4<f32>>;
@group(0) @binding(4) var environmentTex : texture_2d<f32>;

fn environmentUV(d0 : vec3<f32>) -> vec2<f32> {
  let d = normalize(d0);
  return vec2<f32>(atan2(d.z, d.x) * 0.15915494 + 0.5,
    asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}

struct VOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) world : vec3<f32>,
  @location(1) normal : vec3<f32>,
  @location(2) uv : vec2<f32>,
};

fn skinMatrix(joints : vec4<u32>, weights : vec4<f32>) -> mat4x4<f32> {
  var w = max(weights, vec4<f32>(0.0));
  let sum = dot(w, vec4<f32>(1.0));
  if (sum < 0.000001) {
    return mat4x4<f32>(vec4<f32>(1.0, 0.0, 0.0, 0.0), vec4<f32>(0.0, 1.0, 0.0, 0.0),
      vec4<f32>(0.0, 0.0, 1.0, 0.0), vec4<f32>(0.0, 0.0, 0.0, 1.0));
  }
  w /= sum;
  let idx = min(joints, vec4<u32>(63u));
  return bones[idx.x] * w.x + bones[idx.y] * w.y + bones[idx.z] * w.z + bones[idx.w] * w.w;
}

@vertex
fn vs_mesh(@location(0) inPos : vec3<f32>, @location(1) inNormal : vec3<f32>, @location(2) inUV : vec2<f32>,
  @location(3) inJoints : vec4<u32>, @location(4) inWeights : vec4<f32>) -> VOut {
  var out : VOut;
  var localPos = inPos;
  var localNormal = inNormal;
  if (U.fog.w > 0.5) {
    let skin = skinMatrix(inJoints, inWeights);
    localPos = (skin * vec4<f32>(inPos, 1.0)).xyz;
    let skinnedNormal = (skin * vec4<f32>(inNormal, 0.0)).xyz;
    if (length(skinnedNormal) > 0.000001) { localNormal = normalize(skinnedNormal); }
  }
  let wp = U.model * vec4<f32>(localPos, 1.0);
  out.pos = U.viewProj * wp;
  out.world = wp.xyz;
  out.normal = normalize((U.normal * vec4<f32>(localNormal, 0.0)).xyz);
  out.uv = inUV;
  return out;
}

@fragment
fn fs_mesh(in : VOut) -> @location(0) vec4<f32> {
  var albedo = U.color.rgb;
  if (U.params.w > 0.5) {
    let t = textureSample(tex, samp, in.uv);
    albedo = albedo * t.rgb;
  }
  let N = normalize(in.normal);
  let V = normalize(U.eye.xyz - in.world);
  let L = normalize(U.sun.xyz);
  let metallic = U.params.x;
  let rough = max(U.params.y, 0.04);
  let H = normalize(L + V);
  let ndh = max(dot(N, H), 0.0);
  let a2 = rough * rough;
  let dnm = ndh * ndh * (a2 * a2 - 1.0) + 1.0;
  let spec = (a2 * a2) / (3.14159265 * dnm * dnm) * (0.05 + metallic * 0.95);
  let diff = max(dot(N, L), 0.0) * (1.0 - metallic * 0.85);
  let hemi = 0.5 + 0.5 * N.y;
  var diffuseEnv = U.ambient.rgb * hemi;
  if (U.ambient.w > 0.5) {
    let imageIrradiance = textureSampleLevel(environmentTex, samp, environmentUV(N), 0.0).rgb;
    diffuseEnv = mix(diffuseEnv, imageIrradiance * U.eye.w, 0.78);
  }
  var col = albedo * (U.sunColor.rgb * U.sun.w * diff + diffuseEnv);
  col += U.sunColor.rgb * U.sun.w * spec * max(dot(N, H), 0.0);
  // point lights
  for (var i = 0; i < ${MAX_POINT_LIGHTS}; i++) {
    let lp = U.points[i * 2];
    let lc = U.points[i * 2 + 1];
    if (lc.w > 0.0) {
      let toL = lp.xyz - in.world;
      let dist = length(toL);
      let att = clamp(1.0 - dist / max(lp.w, 0.001), 0.0, 1.0);
      let li = lc.w * att * att;
      let nl = max(dot(N, normalize(toL)), 0.0);
      col += albedo * lc.rgb * li * nl;
    }
  }
  let refl = reflect(-V, N);
  let analyticEnv = mix(vec3<f32>(0.38, 0.40, 0.43), vec3<f32>(0.18, 0.28, 0.42), clamp(refl.y * 0.5 + 0.5, 0.0, 1.0));
  var envCol = analyticEnv;
  if (U.ambient.w > 0.5) {
    let imageSpecular = textureSampleLevel(environmentTex, samp, environmentUV(refl), 0.0).rgb * U.eye.w;
    envCol = mix(analyticEnv, imageSpecular, 0.92);
  }
  let ndv = clamp(dot(N, V), 0.0, 1.0);
  let f0 = mix(vec3<f32>(0.04), albedo, metallic);
  let grazing = pow(1.0 - ndv, 5.0);
  let envF = f0 + (max(vec3<f32>(1.0 - rough), f0) - f0) * grazing;
  col += envCol * envF * (1.0 - rough * 0.75) * 0.3;
  col += albedo * U.emissive.rgb;
  let dist = length(U.eye.xyz - in.world);
  let fogAmt = clamp(1.0 - exp(-U.fog.x * dist), 0.0, 1.0) * U.fog.z;
  let skyCol = mix(vec3(0.72, 0.78, 0.82), vec3(0.18, 0.28, 0.42), clamp(in.world.y / 40.0 + 0.4, 0.0, 1.0));
  col = mix(col, skyCol, fogAmt);
  col *= U.fog.y;
  return vec4(col, U.params.z);
}
`
);
var WGSL_SKY = (
  /* wgsl */
  `
struct SkyU {
  invVP   : mat4x4<f32>,
  top     : vec4<f32>,
  bottom  : vec4<f32>,
  sun     : vec4<f32>,   // rgb color, w intensity
  params  : vec4<f32>,   // sunDirX, sunDirY, sunDirZ, exposure
};
@group(0) @binding(0) var<uniform> S : SkyU;

struct VOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) uv : vec2<f32>,
};

@vertex
fn vs_sky(@builtin(vertex_index) vi : u32) -> VOut {
  var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  let xy = p[vi];
  var out : VOut;
  out.pos = vec4<f32>(xy, 0.9999, 1.0);
  out.uv = xy;
  return out;
}

@fragment
fn fs_sky(in : VOut) -> @location(0) vec4<f32> {
  let nearP = S.invVP * vec4<f32>(in.uv, 0.999, 1.0);
  let farP = S.invVP * vec4<f32>(in.uv, 0.0, 1.0);
  let dir = normalize(farP.xyz / farP.w - nearP.xyz / nearP.w);
  let t = clamp(dir.y * 1.4 + 0.5, 0.0, 1.0);
  var col = mix(S.bottom.rgb, S.top.rgb, t);
  let sunDir = normalize(S.params.xyz);
  let amt = pow(max(dot(dir, sunDir), 0.0), 240.0);
  col += S.sun.rgb * amt * S.sun.w;
  col *= S.params.w;
  return vec4(col, 1.0);
}
`
);
var WGSL_POST = (
  /* wgsl */
  `
struct PostUniforms {
  direction : vec2<f32>,
  threshold : f32,
  strength  : f32,
  texel     : vec2<f32>,
  _pad      : vec2<f32>,
};
@group(0) @binding(0) var<uniform> P : PostUniforms;
@group(0) @binding(1) var samp : sampler;
@group(0) @binding(2) var sourceTex : texture_2d<f32>;
@group(0) @binding(3) var bloomTex : texture_2d<f32>;
struct VOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) uv : vec2<f32>,
};
@vertex
fn vs_fullscreen(@builtin(vertex_index) vi : u32) -> VOut {
  var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  let xy = p[vi];
  var out : VOut;
  out.pos = vec4<f32>(xy, 0.0, 1.0);
  out.uv = xy * 0.5 + vec2<f32>(0.5, 0.5);
  return out;
}
fn aces(x : f32) -> f32 {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
@fragment
fn fs_bright(in : VOut) -> @location(0) vec4<f32> {
  let color = textureSample(sourceTex, samp, in.uv).rgb;
  let luminance = max(dot(color, vec3<f32>(0.2126, 0.7152, 0.0722)), 0.0);
  let knee = max(P.threshold * 0.5, 0.0001);
  let soft = clamp((luminance - P.threshold + knee) / (2.0 * knee), 0.0, 1.0);
  let contribution = max(luminance - P.threshold, 0.0) + soft * soft * knee;
  return vec4<f32>(color * (contribution / max(luminance, 0.0001)), 1.0);
}
@fragment
fn fs_blur(in : VOut) -> @location(0) vec4<f32> {
  let offset = P.direction * P.texel;
  var color = textureSample(sourceTex, samp, in.uv).rgb * 0.40;
  color += textureSample(sourceTex, samp, in.uv + offset).rgb * 0.24;
  color += textureSample(sourceTex, samp, in.uv - offset).rgb * 0.24;
  color += textureSample(sourceTex, samp, in.uv + offset * 2.0).rgb * 0.06;
  color += textureSample(sourceTex, samp, in.uv - offset * 2.0).rgb * 0.06;
  return vec4<f32>(color, 1.0);
}
@fragment
fn fs_composite(in : VOut) -> @location(0) vec4<f32> {
  let scene = textureSample(sourceTex, samp, in.uv).rgb;
  let bloom = textureSample(bloomTex, samp, in.uv).rgb * P.strength;
  let hdr = scene + bloom;
  return vec4<f32>(aces(hdr.r), aces(hdr.g), aces(hdr.b), 1.0);
}
`
);
function resolveBackend(opts = {}, env = typeof navigator !== "undefined" ? navigator : null) {
  const want = opts.backend || "auto";
  const hasGPU = !!env && !!env.gpu && typeof env.gpu.requestAdapter === "function";
  if ((want === "auto" || want === "webgpu") && hasGPU) return "webgpu";
  if (want === "webgpu" && !hasGPU) return "webgl2";
  if (want === "webgl2" || want === "auto") return "webgl2";
  return "none";
}
var WebGPURenderer = class _WebGPURenderer {
  static isSupported(env = typeof navigator !== "undefined" ? navigator : null) {
    return !!env && !!env.gpu && typeof env.gpu.requestAdapter === "function";
  }
  /**
   * Create the WebGPU backend. Throws when WebGPU is unavailable or fails —
   * callers (Engine) catch and fall back to WebGL2 silently.
   * `env` is injectable for tests (a navigator-like object with .gpu).
   */
  static async create(canvas, opts = {}, env = typeof navigator !== "undefined" ? navigator : null) {
    if (!_WebGPURenderer.isSupported(env)) throw new Error("navigator.gpu unavailable");
    const adapter = await env.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) throw new Error("no WebGPU adapter");
    const device = await adapter.requestDevice({ label: "four.js device" });
    const context = canvas.getContext("webgpu");
    if (!context) throw new Error("canvas already has a non-WebGPU context");
    const format = env.gpu.getPreferredCanvasFormat ? env.gpu.getPreferredCanvasFormat() : "bgra8unorm";
    context.configure({ device, format, alphaMode: "opaque" });
    return new _WebGPURenderer(canvas, opts, adapter, device, context, format);
  }
  constructor(canvas, opts, adapter, device, context, format) {
    this.canvas = canvas;
    this.opts = opts || {};
    this.backend = "webgpu";
    this.device = device;
    this.context = context;
    this.format = format;
    this._sceneFormat = HDR_FORMAT;
    this.gl = null;
    this.stats = { drawCalls: 0, tris: 0, instances: 0, particles: 0, lods: 0, culled: 0 };
    this._invVP = M4();
    this.onContextLost = null;
    this.onContextRestored = null;
    this._geoCache = /* @__PURE__ */ new Map();
    this._texCache = /* @__PURE__ */ new Map();
    this._msaaTex = null;
    this._sceneTex = null;
    this._depthTex = null;
    this._bloomA = null;
    this._bloomB = null;
    this._bloomW = 0;
    this._bloomH = 0;
    this._w = 0;
    this._h = 0;
    this._uniform = device.createBuffer({ size: UNIFORM_STRIDE * 128, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._skyUniform = device.createBuffer({ size: SKY_STRIDE, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._postUniform = device.createBuffer({ size: POST_UNIFORM_STRIDE * 4, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._postScratch = new Float32Array(POST_UNIFORM_BYTES / Float32Array.BYTES_PER_ELEMENT);
    this._boneBuffer = device.createBuffer({ size: BONE_BYTES * DRAW_SLOTS, usage: GBUF.STORAGE | GBUF.COPY_DST });
    this._boneScratch = new Float32Array(BONE_FLOATS);
    this._sampler = device.createSampler({ magFilter: "linear", minFilter: "linear", addressModeU: "repeat", addressModeV: "repeat" });
    this._postSampler = device.createSampler({ magFilter: "linear", minFilter: "linear", addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge" });
    this._bgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GSTAGE.VERTEX | GSTAGE.FRAGMENT, buffer: { type: "uniform", minBindingSize: MESH_UNIFORM_BYTES } },
        { binding: 1, visibility: GSTAGE.FRAGMENT, sampler: { type: "filtering" } },
        { binding: 2, visibility: GSTAGE.FRAGMENT, texture: { sampleType: "float" } },
        { binding: 3, visibility: GSTAGE.VERTEX, buffer: { type: "read-only-storage", minBindingSize: BONE_BYTES } },
        { binding: 4, visibility: GSTAGE.FRAGMENT, texture: { sampleType: "float" } }
      ]
    });
    this._meshLayout = device.createPipelineLayout({ bindGroupLayouts: [this._bgl] });
    const meshModule = device.createShaderModule({ code: WGSL_MESH, label: "four-mesh" });
    const skyModule = device.createShaderModule({ code: WGSL_SKY, label: "four-sky" });
    const postModule = device.createShaderModule({ code: WGSL_POST, label: "four-hdr-bloom" });
    this._pipeline = this._makePipeline(meshModule, false);
    this._pipelineBlend = this._makePipeline(meshModule, true);
    this._pipelineSkin = this._makePipeline(meshModule, false, true);
    this._pipelineBlendSkin = this._makePipeline(meshModule, true, true);
    this._zeroSkinBuffer = device.createBuffer({ size: 32, usage: GBUF.VERTEX | GBUF.COPY_DST });
    device.queue.writeBuffer(this._zeroSkinBuffer, 0, new Uint32Array(8));
    this._skyBgl = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GSTAGE.VERTEX | GSTAGE.FRAGMENT, buffer: { type: "uniform" } }]
    });
    this._skyPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this._skyBgl] }),
      vertex: { module: skyModule, entryPoint: "vs_sky" },
      fragment: { module: skyModule, entryPoint: "fs_sky", targets: [{ format: this._sceneFormat }] },
      primitive: { topology: "triangle-list" }
    });
    this._postBgl = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GSTAGE.FRAGMENT, buffer: { type: "uniform", minBindingSize: POST_UNIFORM_BYTES } },
      { binding: 1, visibility: GSTAGE.FRAGMENT, sampler: { type: "filtering" } },
      { binding: 2, visibility: GSTAGE.FRAGMENT, texture: { sampleType: "float" } },
      { binding: 3, visibility: GSTAGE.FRAGMENT, texture: { sampleType: "float" } }
    ] });
    this._postLayout = device.createPipelineLayout({ bindGroupLayouts: [this._postBgl] });
    this._postBright = this._makePostPipeline(postModule, "fs_bright");
    this._postBlur = this._makePostPipeline(postModule, "fs_blur");
    this._postComposite = this._makePostPipeline(postModule, "fs_composite", format);
    device.lost?.then?.((info) => {
      this._lost = true;
      if (this.onContextLost) this.onContextLost(info?.reason || "device lost");
    });
    this.adapterName = (() => {
      try {
        return adapter.info?.description || adapter.info?.vendor || "WebGPU adapter";
      } catch {
        return "WebGPU adapter";
      }
    })();
  }
  _makePipeline(module, blend, skinned = false) {
    const targets = [{
      format: this._sceneFormat,
      blend: blend ? {
        color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" },
        alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" }
      } : void 0
    }];
    return this.device.createRenderPipeline({
      layout: this._meshLayout || void 0,
      vertex: {
        module,
        entryPoint: "vs_mesh",
        buffers: [
          { arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }, { shaderLocation: 1, offset: 12, format: "float32x3" }, { shaderLocation: 2, offset: 24, format: "float32x2" }] },
          { arrayStride: skinned ? 32 : 0, attributes: [{ shaderLocation: 3, offset: 0, format: "uint32x4" }, { shaderLocation: 4, offset: 16, format: "float32x4" }] }
        ]
      },
      fragment: { module, entryPoint: "fs_mesh", targets },
      primitive: { topology: "triangle-list", cullMode: "back" },
      depthStencil: { format: "depth24plus", depthWriteEnabled: !blend, depthCompare: "less" },
      multisample: { count: 4 }
    });
  }
  _ensureTargets(w, h) {
    if (this._w === w && this._h === h && this._msaaTex && this._sceneTex && this._depthTex) return;
    this._w = w;
    this._h = h;
    this._msaaTex?.destroy?.();
    this._sceneTex?.destroy?.();
    this._depthTex?.destroy?.();
    this._msaaTex = this.device.createTexture({ size: [w, h], sampleCount: 4, format: this._sceneFormat, usage: GTEX.RENDER_ATTACHMENT });
    this._sceneTex = this.device.createTexture({ size: [w, h], format: this._sceneFormat, usage: GTEX.RENDER_ATTACHMENT | GTEX.TEXTURE_BINDING });
    this._depthTex = this.device.createTexture({ size: [w, h], sampleCount: 4, format: "depth24plus", usage: GTEX.RENDER_ATTACHMENT });
  }
  _makePostPipeline(module, entryPoint, format = this._sceneFormat) {
    return this.device.createRenderPipeline({
      layout: this._postLayout,
      vertex: { module, entryPoint: "vs_fullscreen" },
      fragment: { module, entryPoint, targets: [{ format }] },
      primitive: { topology: "triangle-list" }
    });
  }
  _ensureBloomTargets(w, h) {
    const bw = Math.max(1, Math.ceil(w / 2)), bh = Math.max(1, Math.ceil(h / 2));
    if (this._bloomA && this._bloomB && this._bloomW === bw && this._bloomH === bh) return;
    this._bloomA?.destroy?.();
    this._bloomB?.destroy?.();
    this._bloomW = bw;
    this._bloomH = bh;
    const desc = { size: [bw, bh], format: this._sceneFormat, usage: GTEX.RENDER_ATTACHMENT | GTEX.TEXTURE_BINDING };
    this._bloomA = this.device.createTexture(desc);
    this._bloomB = this.device.createTexture(desc);
  }
  _postDraw(encoder, pipeline, sourceView, bloomView, targetView, slot, params, width, height) {
    const values = this._postScratch;
    values.fill(0);
    values[0] = params.direction?.[0] || 0;
    values[1] = params.direction?.[1] || 0;
    values[2] = params.threshold || 0;
    values[3] = params.strength || 0;
    values[4] = 1 / Math.max(1, width);
    values[5] = 1 / Math.max(1, height);
    const offset = slot * POST_UNIFORM_STRIDE;
    this.device.queue.writeBuffer(this._postUniform, offset, values);
    const bindGroup = this.device.createBindGroup({ layout: this._postBgl, entries: [
      { binding: 0, resource: { buffer: this._postUniform, offset, size: POST_UNIFORM_BYTES } },
      { binding: 1, resource: this._postSampler },
      { binding: 2, resource: sourceView },
      { binding: 3, resource: bloomView }
    ] });
    const pass = encoder.beginRenderPass({ colorAttachments: [{
      view: targetView,
      clearValue: { r: 0, g: 0, b: 0, a: 1 },
      loadOp: "clear",
      storeOp: "store"
    }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
    pass.end();
    this.stats.drawCalls++;
  }
  _geoBuffers(geo) {
    let entry = this._geoCache.get(geo);
    if (entry) return entry;
    const pos = geo.positions, nor = geo.normals, uv = geo.uvs, idx = geo.indices;
    const vcount = pos.length / 3;
    const inter = new Float32Array(vcount * 8);
    const skinned = hasSkin(geo);
    const skinBytes = skinned ? new ArrayBuffer(vcount * 8 * Float32Array.BYTES_PER_ELEMENT) : null;
    const skinJoints = skinned ? new Uint32Array(skinBytes) : null;
    const skinWeights = skinned ? new Float32Array(skinBytes) : null;
    for (let i = 0; i < vcount; i++) {
      inter[i * 8] = pos[i * 3];
      inter[i * 8 + 1] = pos[i * 3 + 1];
      inter[i * 8 + 2] = pos[i * 3 + 2];
      inter[i * 8 + 3] = nor ? nor[i * 3] : 0;
      inter[i * 8 + 4] = nor ? nor[i * 3 + 1] : 1;
      inter[i * 8 + 5] = nor ? nor[i * 3 + 2] : 0;
      inter[i * 8 + 6] = uv ? uv[i * 2] : 0;
      inter[i * 8 + 7] = uv ? uv[i * 2 + 1] : 0;
      if (skinned) for (let k = 0; k < 4; k++) {
        const offset = i * 4 + k;
        const joint = Number(geo.skinIndices[offset]);
        const weight = Number(geo.skinWeights[offset]);
        skinJoints[i * 8 + k] = Number.isFinite(joint) ? Math.min(MAX_SKIN_BONES - 1, Math.max(0, Math.round(joint))) : 0;
        skinWeights[i * 8 + 4 + k] = Number.isFinite(weight) && weight > 0 ? weight : 0;
      }
    }
    const vbuf = this.device.createBuffer({ size: inter.byteLength, usage: GBUF.VERTEX | GBUF.COPY_DST });
    this.device.queue.writeBuffer(vbuf, 0, inter);
    let sbuf = null;
    if (skinned) {
      sbuf = this.device.createBuffer({ size: skinBytes.byteLength, usage: GBUF.VERTEX | GBUF.COPY_DST });
      this.device.queue.writeBuffer(sbuf, 0, skinBytes);
    }
    const ibuf = this.device.createBuffer({ size: idx.byteLength, usage: GBUF.INDEX | GBUF.COPY_DST });
    this.device.queue.writeBuffer(ibuf, 0, idx);
    entry = { vbuf, sbuf, ibuf, count: idx.length, indexFormat: idx instanceof Uint32Array ? "uint32" : "uint16" };
    this._geoCache.set(geo, entry);
    return entry;
  }
  _texture(tex) {
    if (!tex) return null;
    let entry = this._texCache.get(tex);
    if (!tex.image || !tex.ready) {
      if (entry) {
        entry.texture.destroy?.();
        this._texCache.delete(tex);
      }
      return null;
    }
    const img = tex.image;
    const w = img.videoWidth || img.width || 64, h = img.videoHeight || img.height || 64;
    const version = tex.version ?? 0;
    if (entry && entry.version === version && entry.source === img && entry.width === w && entry.height === h) return entry.view;
    if (entry) {
      entry.texture.destroy?.();
      this._texCache.delete(tex);
    }
    let gtex = null;
    try {
      gtex = this.device.createTexture({ size: [w, h], format: "rgba8unorm", usage: GTEX.TEXTURE_BINDING | GTEX.COPY_DST | GTEX.RENDER_ATTACHMENT });
      this.device.queue.copyExternalImageToTexture({ source: img }, { texture: gtex }, [w, h]);
      entry = { texture: gtex, view: gtex.createView(), version, source: img, width: w, height: h };
      this._texCache.set(tex, entry);
      return entry.view;
    } catch {
      gtex?.destroy?.();
      return null;
    }
  }
  releaseGeo(geo) {
    const e = this._geoCache.get(geo);
    if (e) {
      e.vbuf.destroy?.();
      e.sbuf?.destroy?.();
      e.ibuf.destroy?.();
      this._geoCache.delete(geo);
    }
  }
  /**
   * Render one frame — same contract as the WebGL2 Renderer: render(scene,
   * camera, state). `camera` is the Engine camera object with .view/.proj.
   */
  render(scene, cam, state = {}) {
    if (this._lost) return;
    const canvas = this.canvas;
    const w = Math.max(2, canvas.width | 0), h = Math.max(2, canvas.height | 0);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    this._ensureTargets(w, h);
    const bloomEnabled = state.bloom === true;
    if (bloomEnabled) this._ensureBloomTargets(w, h);
    const viewProj = M4();
    m4.mul(viewProj, cam.proj, cam.view);
    m4.invert(this._invVP, viewProj);
    const planes = state.culling !== false ? frustumPlanes(viewProj) : null;
    scene.evaluate?.();
    let sun = null, ambient = [0, 0, 0], points = [];
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      const l = e.light;
      if (l.type === "sun" && !sun) sun = { ...l, world: e.world };
      else if (l.type === "ambient") {
        ambient[0] += l.color[0] * l.intensity;
        ambient[1] += l.color[1] * l.intensity;
        ambient[2] += l.color[2] * l.intensity;
      } else if (l.type === "hemisphere") {
        const a = 0.5 * l.intensity;
        ambient[0] += l.color[0] * a;
        ambient[1] += l.color[1] * a;
        ambient[2] += l.color[2] * a;
      } else if ((l.type === "point" || l.type === "spot") && points.length < MAX_POINT_LIGHTS) {
        const p = m4.transformPoint(e.world, [0, 0, 0]);
        points.push({ pos: p, color: l.color, intensity: l.intensity, range: l.range || 14 });
      }
    }
    if (!sun) sun = { color: [1, 0.96, 0.9], intensity: 2.2, direction: [0.4, 0.8, 0.3] };
    if (ambient[0] + ambient[1] + ambient[2] < 0.05) ambient = [0.32, 0.34, 0.38];
    const sunDir = (() => {
      const d = sun.direction || [0.4, 0.8, 0.3];
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      return [-d[0] / l, -d[1] / l, -d[2] / l];
    })();
    const stats = this.stats;
    stats.drawCalls = 0;
    stats.tris = 0;
    stats.culled = 0;
    stats.instances = 0;
    stats.particles = 0;
    stats.lods = 0;
    const fog = scene.fog || { density: 6e-3, color: [0.65, 0.72, 0.78] };
    const sky = scene.sky || { top: [0.18, 0.28, 0.42], bottom: [0.72, 0.78, 0.82], sun: [1, 0.96, 0.88], sunIntensity: 2.2 };
    const exposure = num(state.exposure, 1, 0.05, 8);
    const environmentView = scene.environment ? this._texture(scene.environment) : null;
    const environmentIntensity = num(scene.environmentIntensity, 1, 0, 16);
    const u32 = new Uint32Array(UNIFORM_STRIDE / 4);
    const uf = new Float32Array(u32.buffer);
    const skyf = new Float32Array(SKY_STRIDE / 4);
    const encoder = this.device.createCommandEncoder();
    const sceneView = this._sceneTex.createView();
    const canvasView = this.context.getCurrentTexture().createView();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this._msaaTex.createView(),
        resolveTarget: sceneView,
        clearValue: { r: scene.background?.[0] ?? 0.06, g: scene.background?.[1] ?? 0.07, b: scene.background?.[2] ?? 0.09, a: 1 },
        loadOp: "clear",
        storeOp: "store"
      }],
      depthStencilAttachment: {
        view: this._depthTex.createView(),
        depthClearValue: 1,
        depthLoadOp: "clear",
        depthStoreOp: "store"
      }
    });
    if (state.sky !== false) {
      skyf.set(this._invVP, 0);
      skyf.set([...sky.top, 1], 16);
      skyf.set([...sky.bottom, 1], 20);
      skyf.set([...sky.sun, sky.sunIntensity ?? 2.2], 24);
      skyf.set([sunDir[0], sunDir[1], sunDir[2], exposure], 28);
      this.device.queue.writeBuffer(this._skyUniform, 0, skyf);
      pass.setPipeline(this._skyPipeline);
      pass.setBindGroup(0, this.device.createBindGroup({ layout: this._skyBgl, entries: [{ binding: 0, resource: { buffer: this._skyUniform } }] }));
      pass.draw(3);
    }
    const eye = cam.pos || [0, 2, 10];
    const isTransparent = (e) => {
      const mat = e.mesh?.material || {};
      return num(mat.opacity, 1, 0, 1) < 0.999 || !!mat.transparent;
    };
    const distanceSq = (e) => {
      const dx = e.world[12] - eye[0], dy = e.world[13] - eye[1], dz = e.world[14] - eye[2];
      return dx * dx + dy * dy + dz * dz;
    };
    const drawables = [...scene.entities.values()].filter((e) => e.visible && e.mesh?.geo);
    drawables.sort((a, b) => {
      const ta = isTransparent(a), tb = isTransparent(b);
      if (ta !== tb) return ta ? 1 : -1;
      return ta ? distanceSq(b) - distanceSq(a) : 0;
    });
    let slot = 0;
    for (const e of drawables) {
      const geo = e.mesh.geo;
      const mat = e.mesh.material || {};
      const buffers = this._geoBuffers(geo);
      const rig = e.rig || e.mesh?.rig || null;
      const skinMatrices = hasSkin(geo) && rig?.skinMatrices?.length >= 16 ? rig.skinMatrices : null;
      const worldSpaceSkin = !!skinMatrices && rig.gltfWorldSpace === true;
      if (planes && !skinMatrices) {
        const [lo, hi] = geo.aabb;
        const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, cz = (lo[2] + hi[2]) / 2;
        const c = m4.transformPoint(e.world, [cx, cy, cz]);
        const hx = (hi[0] - lo[0]) * 0.5, hy = (hi[1] - lo[1]) * 0.5, hz = (hi[2] - lo[2]) * 0.5;
        const ex = Math.abs(e.world[0]) * hx + Math.abs(e.world[4]) * hy + Math.abs(e.world[8]) * hz;
        const ey = Math.abs(e.world[1]) * hx + Math.abs(e.world[5]) * hy + Math.abs(e.world[9]) * hz;
        const ez = Math.abs(e.world[2]) * hx + Math.abs(e.world[6]) * hy + Math.abs(e.world[10]) * hz;
        let outside = false;
        for (const pl of planes) {
          const dist = pl[0] * c[0] + pl[1] * c[1] + pl[2] * c[2] + pl[3];
          const radius = Math.abs(pl[0]) * ex + Math.abs(pl[1]) * ey + Math.abs(pl[2]) * ez;
          if (dist < -radius) {
            outside = true;
            break;
          }
        }
        if (outside) {
          stats.culled++;
          continue;
        }
      }
      uf.set(viewProj, 0);
      uf.set(worldSpaceSkin ? IDENTITY_MAT4 : e.world, 16);
      uf.set(worldSpaceSkin ? IDENTITY_MAT4 : normalMatrix(e.world), 32);
      const rgb = mat.color || [0.8, 0.8, 0.82];
      uf.set([rgb[0], rgb[1], rgb[2], 1], 48);
      uf.set([num(mat.metallic, 0, 0, 1), num(mat.roughness, 0.55, 0, 1), num(mat.opacity, 1, 0, 1), mat.tex && mat.texEnabled && this._texture(mat.tex) ? 1 : 0], 52);
      const em = mat.emissive || [0, 0, 0];
      const ei = num(mat.emissiveIntensity, 1, 0, 64);
      uf.set([em[0] * ei, em[1] * ei, em[2] * ei, 0], 56);
      uf.set([sunDir[0], sunDir[1], sunDir[2], sun.intensity], 60);
      uf.set([...sun.color, 1], 64);
      uf.set([Math.min(2, ambient[0]), Math.min(2, ambient[1]), Math.min(2, ambient[2]), environmentView ? 1 : 0], 68);
      uf.set([num(fog.density, 6e-3, 0, 1), exposure, 1, skinMatrices ? 1 : 0], 72);
      uf.set([eye[0], eye[1], eye[2], environmentIntensity], 76);
      points.forEach((p, i) => {
        uf.set([p.pos[0], p.pos[1], p.pos[2], p.range], 80 + i * 8);
        uf.set([p.color[0], p.color[1], p.color[2], p.intensity], 84 + i * 8);
      });
      const base = slot % 128;
      this.device.queue.writeBuffer(this._uniform, base * UNIFORM_STRIDE, uf);
      this._boneScratch.fill(0);
      for (let i = 0; i < MAX_SKIN_BONES; i++) this._boneScratch[i * 16] = this._boneScratch[i * 16 + 5] = this._boneScratch[i * 16 + 10] = this._boneScratch[i * 16 + 15] = 1;
      if (skinMatrices) {
        const n = Math.min(skinMatrices.length - skinMatrices.length % 16, BONE_FLOATS);
        this._boneScratch.set(skinMatrices.subarray ? skinMatrices.subarray(0, n) : skinMatrices.slice(0, n));
      }
      this.device.queue.writeBuffer(this._boneBuffer, base * BONE_BYTES, this._boneScratch);
      const bgEntries = [
        { binding: 0, resource: { buffer: this._uniform, offset: base * UNIFORM_STRIDE, size: MESH_UNIFORM_BYTES } },
        { binding: 1, resource: this._sampler },
        { binding: 2, resource: (mat.tex && mat.texEnabled ? this._texture(mat.tex) : null) || this._fallbackView() },
        { binding: 3, resource: { buffer: this._boneBuffer, offset: base * BONE_BYTES, size: BONE_BYTES } },
        { binding: 4, resource: environmentView || this._fallbackView() }
      ];
      pass.setBindGroup(0, this.device.createBindGroup({ layout: this._bgl, entries: bgEntries }));
      pass.setVertexBuffer(0, buffers.vbuf);
      pass.setVertexBuffer(1, skinMatrices ? buffers.sbuf : this._zeroSkinBuffer);
      pass.setIndexBuffer(buffers.ibuf, buffers.indexFormat);
      const transparent = isTransparent(e);
      pass.setPipeline(skinMatrices ? transparent ? this._pipelineBlendSkin : this._pipelineSkin : transparent ? this._pipelineBlend : this._pipeline);
      pass.drawIndexed(buffers.count);
      stats.drawCalls++;
      stats.tris += buffers.count / 3;
      slot++;
      if (slot >= 120) break;
    }
    pass.end();
    const bloomView = bloomEnabled ? this._bloomA.createView() : sceneView;
    if (bloomEnabled) {
      const bloomBView = this._bloomB.createView();
      this._postDraw(
        encoder,
        this._postBright,
        sceneView,
        sceneView,
        bloomView,
        0,
        { threshold: num(state.bloomThreshold, 0.75, 0, 16) },
        w,
        h
      );
      this._postDraw(
        encoder,
        this._postBlur,
        bloomView,
        bloomView,
        bloomBView,
        1,
        { direction: [1, 0] },
        this._bloomW,
        this._bloomH
      );
      this._postDraw(
        encoder,
        this._postBlur,
        bloomBView,
        bloomBView,
        bloomView,
        2,
        { direction: [0, 1] },
        this._bloomW,
        this._bloomH
      );
    }
    this._postDraw(
      encoder,
      this._postComposite,
      sceneView,
      bloomView,
      canvasView,
      3,
      { strength: bloomEnabled ? num(state.bloomStrength, 1, 0, 8) : 0 },
      w,
      h
    );
    this.device.queue.submit([encoder.finish()]);
  }
  _fallbackView() {
    if (!this._fallbackTex) {
      this._fallbackTex = this.device.createTexture({ size: [1, 1], format: "rgba8unorm", usage: GTEX.TEXTURE_BINDING | GTEX.COPY_DST });
      this.device.queue.writeTexture({ texture: this._fallbackTex }, new Uint8Array([255, 255, 255, 255]), { bytesPerRow: 4 }, [1, 1]);
      this._fallback = this._fallbackTex.createView();
    }
    return this._fallback;
  }
  dispose() {
    for (const [, e] of this._geoCache) {
      e.vbuf.destroy?.();
      e.sbuf?.destroy?.();
      e.ibuf.destroy?.();
    }
    this._geoCache.clear();
    for (const [, e] of this._texCache) e.texture.destroy?.();
    this._texCache.clear();
    this._msaaTex?.destroy?.();
    this._sceneTex?.destroy?.();
    this._depthTex?.destroy?.();
    this._bloomA?.destroy?.();
    this._bloomB?.destroy?.();
    this._fallbackTex?.destroy?.();
    this._uniform?.destroy?.();
    this._skyUniform?.destroy?.();
    this._postUniform?.destroy?.();
    this._boneBuffer?.destroy?.();
    this._zeroSkinBuffer?.destroy?.();
    try {
      this.device.destroy?.();
    } catch {
    }
  }
};
export {
  WebGPURenderer,
  resolveBackend
};
