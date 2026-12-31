/* Four.js v2.0.0 core — MIT License — lean entry, see four.js/core docs */
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// four-core-stub:editor
var editor_exports = {};
__export(editor_exports, {
  SceneEditor: () => SceneEditor,
  default: () => editor_default
});
var fail, SceneEditor, editor_default;
var init_editor = __esm({
  "four-core-stub:editor"() {
    fail = () => {
      throw new Error("Four.js core build excludes editor; import from 'four.js' for the full engine.");
    };
    SceneEditor = class {
      constructor() {
        fail();
      }
    };
    editor_default = SceneEditor;
  }
});

// src/math.js
var math_exports = {};
__export(math_exports, {
  DEG2RAD: () => DEG2RAD,
  EPS: () => EPS,
  Easing: () => Easing,
  M4: () => M4,
  RAD2DEG: () => RAD2DEG,
  TAU: () => TAU,
  aabbInFrustum: () => aabbInFrustum,
  bezierPoint: () => bezierPoint,
  catmullRom: () => catmullRom,
  catmullRomPoint: () => catmullRomPoint,
  catmullRomTangent: () => catmullRomTangent,
  clamp: () => clamp,
  clamp01: () => clamp01,
  colorToRGB: () => colorToRGB,
  cubicBezier: () => cubicBezier,
  damp: () => damp,
  easing: () => easing,
  fract: () => fract,
  frustumPlanes: () => frustumPlanes,
  hslToRgb: () => hslToRgb,
  invLerp: () => invLerp,
  lerp: () => lerp,
  lerpAngle: () => lerpAngle,
  lerpColor: () => lerpColor,
  lerpColorHsl: () => lerpColorHsl,
  linearToSrgb: () => linearToSrgb,
  m4: () => m4,
  num: () => num,
  pingPong: () => pingPong,
  polylineLength: () => polylineLength,
  quadraticBezier: () => quadraticBezier,
  quat: () => quat,
  quatNorm: () => quatNorm,
  rayAABB: () => rayAABB,
  remap: () => remap,
  resamplePolyline: () => resamplePolyline,
  rgbToHex: () => rgbToHex,
  rgbToHsl: () => rgbToHsl,
  sampleCatmullRom: () => sampleCatmullRom,
  screenRay: () => screenRay,
  sign: () => sign,
  smootherstep: () => smootherstep,
  smoothstep: () => smoothstep,
  srgbToLinear: () => srgbToLinear,
  v3: () => v3,
  vec3: () => vec3,
  wrap: () => wrap,
  wrapAngle: () => wrapAngle
});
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
var fract = (v) => Number.isFinite(v) ? v - Math.floor(v) : 0;
var sign = (v) => v > 0 ? 1 : v < 0 ? -1 : 0;
function num(v, def = 0, min = -Infinity, max = Infinity) {
  const lo = Number.isNaN(min) ? -Infinity : min;
  const hi = Number.isNaN(max) ? Infinity : max;
  const d = Number.isFinite(def) ? def : 0;
  const n2 = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return clamp(Number.isFinite(n2) ? n2 : d, lo, hi);
}
var lerp = (a, b, t) => {
  const x = num(a), y = num(b), tt = clamp01(t);
  const r = x * (1 - tt) + y * tt;
  return Number.isFinite(r) ? r : x;
};
var invLerp = (a, b, v) => {
  const d = num(b) - num(a);
  return Math.abs(d) < EPS ? 0 : clamp01((num(v) - num(a)) / d);
};
var remap = (v, a, b, c, d) => lerp(c, d, invLerp(a, b, v));
var smoothstep = (a, b, x) => {
  const lo = num(a), hi = num(b), v = num(x, lo);
  if (Math.abs(hi - lo) < EPS) return v < lo ? 0 : 1;
  const t = clamp01((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
var smootherstep = (a, b, x) => {
  const lo = num(a), hi = num(b), v = num(x, lo);
  if (Math.abs(hi - lo) < EPS) return v < lo ? 0 : 1;
  const t = clamp01((v - lo) / (hi - lo));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
var damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-Math.max(0, num(lambda)) * Math.max(0, num(dt))));
function wrap(v, min, max) {
  const lo = num(min), span = num(max) - lo;
  if (Math.abs(span) < EPS) return lo;
  return lo + fract((num(v, lo) - lo) / span) * span;
}
function pingPong(v, length = 1) {
  const len = Math.abs(num(length, 1)) || 1;
  const t = wrap(v, 0, len * 2);
  return t <= len ? t : len * 2 - t;
}
var wrapAngle = (a) => wrap(num(a), -Math.PI, Math.PI);
var lerpAngle = (a, b, t) => num(a) + wrapAngle(num(b) - num(a)) * clamp01(t);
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
        const n2 = it.next();
        if (n2.done) break;
        src.push(n2.value);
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
  reflect: (a, n2) => {
    const d = 2 * (a[0] * n2[0] + a[1] * n2[1] + a[2] * n2[2]);
    return [a[0] - d * n2[0], a[1] - d * n2[1], a[2] - d * n2[2]];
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
    const n2 = normScaled(v);
    return n2 ? n2.map((c) => c * m) : v;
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
    const n2 = clamp(Number.isFinite(near) && near > 0 ? near : 0.1, 1e-4, 1e6);
    const f = clamp(Number.isFinite(far) && far > n2 + EPS ? far : n2 + 1e3, n2 + EPS, 1e7);
    const fovy = Number.isFinite(fovY) ? clamp(fovY, 0.05, Math.PI - 0.05) : Math.PI / 3;
    const t = 1 / Math.tan(fovy / 2);
    o.fill(0);
    o[0] = t / a;
    o[5] = t;
    o[10] = (f + n2) / (n2 - f);
    o[11] = -1;
    o[14] = 2 * f * n2 / (n2 - f);
    return o;
  },
  ortho(o, l, r, b, t, n2, f) {
    let left = num(l, -1, -1e7, 1e7), right = num(r, 1, -1e7, 1e7);
    let bottom = num(b, -1, -1e7, 1e7), top = num(t, 1, -1e7, 1e7);
    let near = num(n2, 0.1, -1e7, 1e7), far = num(f, 1e3, -1e7, 1e7);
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
var cleanPoints = (points) => Array.isArray(points) ? points.slice(0, 4096).map((p) => vec3(p, [0, 0, 0], -1e7, 1e7)) : [];
function catmullRom(p0, p1, p2, p3, t, tension = 0.5) {
  const a = vec3(p0), b = vec3(p1), c = vec3(p2), d = vec3(p3);
  const tt = clamp01(t), k = num(tension, 0.5, 0, 1);
  const t2 = tt * tt, t3 = t2 * tt;
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const m1 = (c[i] - a[i]) * k, m2 = (d[i] - b[i]) * k;
    out[i] = (2 * t3 - 3 * t2 + 1) * b[i] + (t3 - 2 * t2 + tt) * m1 + (-2 * t3 + 3 * t2) * c[i] + (t3 - t2) * m2;
  }
  return out;
}
function catmullRomPoint(points, t, opts = {}) {
  const pts = cleanPoints(points);
  if (!pts.length) return [0, 0, 0];
  if (pts.length === 1) return [...pts[0]];
  const closed = !!opts.closed, tension = opts.tension ?? 0.5;
  const tt = clamp01(t);
  if (pts.length === 2 && !closed) return v3.lerp(pts[0], pts[1], tt);
  const n2 = pts.length;
  const spans = closed ? n2 : n2 - 1;
  const f = Math.min(tt * spans, spans - EPS);
  const i = Math.floor(f), local = f - i;
  const at = (j) => closed ? pts[(j % n2 + n2) % n2] : pts[clamp(j, 0, n2 - 1)];
  return catmullRom(at(i - 1), at(i), at(i + 1), at(i + 2), local, tension);
}
function catmullRomTangent(points, t, opts = {}) {
  const e = 1e-3, tt = clamp01(t);
  const a = catmullRomPoint(points, Math.max(0, tt - e), opts);
  const b = catmullRomPoint(points, Math.min(1, tt + e), opts);
  const d = v3.sub(b, a);
  return v3.lenSq(d) < EPS ? [0, 0, 1] : v3.norm(d);
}
function sampleCatmullRom(points, segments = 32, opts = {}) {
  const seg = clamp(Math.round(num(segments, 32)), 1, 4096);
  const out = [];
  for (let i = 0; i <= seg; i++) out.push(catmullRomPoint(points, i / seg, opts));
  return out;
}
function bezierPoint(points, t) {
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
var quadraticBezier = (p0, p1, p2, t) => bezierPoint([p0, p1, p2], t);
var cubicBezier = (p0, p1, p2, p3, t) => bezierPoint([p0, p1, p2, p3], t);
function polylineLength(points, closed = false) {
  const pts = cleanPoints(points);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += v3.dist(pts[i - 1], pts[i]);
  if (closed && pts.length > 2) len += v3.dist(pts[pts.length - 1], pts[0]);
  return len;
}
function resamplePolyline(points, segments = 32, closed = false) {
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
  const n2 = 7.5625, d = 2.75;
  if (t < 1 / d) return n2 * t * t;
  if (t < 2 / d) {
    const u2 = t - 1.5 / d;
    return n2 * u2 * u2 + 0.75;
  }
  if (t < 2.5 / d) {
    const u2 = t - 2.25 / d;
    return n2 * u2 * u2 + 0.9375;
  }
  const u = t - 2.625 / d;
  return n2 * u * u + 0.984375;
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
var easing = Easing;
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
function aabbInFrustum(planes, lo, hi) {
  if (!planes || !planes.length) return true;
  const a = vec3(lo), b = vec3(hi);
  const mn = v3.min(a, b), mx = v3.max(a, b);
  for (const pl of planes) {
    if (!pl || typeof pl.length !== "number" || pl.length < 4) continue;
    const x = pl[0] > 0 ? mx[0] : mn[0];
    const y = pl[1] > 0 ? mx[1] : mn[1];
    const z = pl[2] > 0 ? mx[2] : mn[2];
    if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < 0) return false;
  }
  return true;
}
function rayAABB(o, d, lo, hi) {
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
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : tmax;
}
function screenRay(invVP, nx, ny) {
  const x = clamp(num(nx), -1, 1), y = clamp(num(ny), -1, 1);
  const near = m4.transformPoint(invVP, [x, y, -1]);
  const far = m4.transformPoint(invVP, [x, y, 1]);
  const d = v3.sub(far, near);
  return { origin: near, dir: v3.lenSq(d) < EPS ? [0, 0, -1] : v3.norm(d) };
}
var NAMED_COLORS = {
  white: [1, 1, 1],
  black: [0, 0, 0],
  red: [1, 0, 0],
  green: [0, 1, 0],
  lime: [0, 1, 0],
  blue: [0, 0, 1],
  navy: [0, 0, 0.5],
  cyan: [0, 1, 1],
  aqua: [0, 1, 1],
  teal: [0, 0.5, 0.5],
  magenta: [1, 0, 1],
  fuchsia: [1, 0, 1],
  yellow: [1, 1, 0],
  orange: [1, 0.5, 0],
  purple: [0.5, 0, 0.5],
  violet: [0.93, 0.51, 0.93],
  pink: [1, 0.75, 0.8],
  brown: [0.65, 0.16, 0.16],
  gray: [0.5, 0.5, 0.5],
  grey: [0.5, 0.5, 0.5],
  silver: [0.75, 0.75, 0.75],
  gold: [1, 0.84, 0],
  maroon: [0.5, 0, 0],
  olive: [0.5, 0.5, 0],
  coral: [1, 0.5, 0.31],
  crimson: [0.86, 0.08, 0.24],
  indigo: [0.29, 0, 0.51]
};
function hslToRgb(h, s, l) {
  const hue = wrap(num(h), 0, 360) / 360;
  let sat = num(s), lig = num(l);
  if (sat > 1) sat /= 100;
  if (lig > 1) lig /= 100;
  sat = clamp01(sat);
  lig = clamp01(lig);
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
function rgbToHsl(rgb) {
  const [r, g, b] = vec3(rgb, [0, 0, 0], 0, 1);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2, d = mx - mn;
  if (d < EPS) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = (g - b) / d % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [wrap(h * 60, 0, 360), clamp01(s), clamp01(l)];
}
var rgbToHex = (rgb) => {
  const [r, g, b] = vec3(rgb, [0, 0, 0], 0, 1);
  const byte = (c) => Math.round(c * 255).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
};
function lerpColor(a, b, t) {
  const A = colorToRGB(a), B = colorToRGB(b);
  return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
}
function lerpColorHsl(a, b, t) {
  const A = rgbToHsl(colorToRGB(a)), B = rgbToHsl(colorToRGB(b));
  return hslToRgb(
    lerpAngle(A[0] * DEG2RAD, B[0] * DEG2RAD, t) * RAD2DEG,
    lerp(A[1], B[1], t),
    lerp(A[2], B[2], t)
  );
}
var srgbChannel = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
var linearChannel = (c) => c <= 31308e-7 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
var srgbToLinear = (c) => Array.isArray(c) || ArrayBuffer.isView(c) ? [srgbChannel(clamp01(c[0])), srgbChannel(clamp01(c[1])), srgbChannel(clamp01(c[2]))] : srgbChannel(clamp01(c));
var linearToSrgb = (c) => Array.isArray(c) || ArrayBuffer.isView(c) ? [linearChannel(clamp01(c[0])), linearChannel(clamp01(c[1])), linearChannel(clamp01(c[2]))] : linearChannel(clamp01(c));
function colorToRGB(c, def = [0.8, 0.8, 0.8]) {
  const fallback = vec3(def, [0.8, 0.8, 0.8], 0, 1);
  if (Array.isArray(c) || ArrayBuffer.isView(c)) {
    return [num(c[0], fallback[0], 0, 1), num(c[1], fallback[1], 0, 1), num(c[2], fallback[2], 0, 1)];
  }
  if (c && typeof c === "object" && ("r" in c || "g" in c || "b" in c)) {
    return [num(c.r, fallback[0], 0, 1), num(c.g, fallback[1], 0, 1), num(c.b, fallback[2], 0, 1)];
  }
  if (typeof c === "number" && Number.isFinite(c)) {
    const v = Math.trunc(c);
    return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
  }
  if (typeof c === "string") {
    const s = c.trim().toLowerCase();
    const fn = s.match(/^(rgb|hsl)a?\(([^)]+)\)$/);
    if (fn) {
      const parts = fn[2].split(/[,\s/]+/).filter(Boolean);
      if (parts.length >= 3) {
        if (fn[1] === "hsl") return hslToRgb(parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2]));
        const chan = (p) => clamp01(p.endsWith("%") ? parseFloat(p) / 100 : parseFloat(p) / 255);
        return [chan(parts[0]), chan(parts[1]), chan(parts[2])];
      }
      return fallback;
    }
    let hex = s.replace(/^#/, "");
    if (hex.length === 3 || hex.length === 4) hex = [...hex.slice(0, 3)].map((ch) => ch + ch).join("");
    if (hex.length === 8) hex = hex.slice(0, 6);
    if (/^[0-9a-f]{6}$/.test(hex)) {
      return [parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255];
    }
    if (Object.hasOwn(NAMED_COLORS, s)) return [...NAMED_COLORS[s]];
  }
  return fallback;
}

// src/shaders.js
var SKIN_GLSL = `
layout(location=3) in vec4 aSkinIndex;
layout(location=4) in vec4 aSkinWeight;
uniform mat4 uBones[64];
uniform float uSkinEnabled;
mat4 skinMatrix(){
  vec4 w = max(aSkinWeight, vec4(0.0));
  float sum = w.x + w.y + w.z + w.w;
  if(sum < 1e-6) return mat4(1.0);
  w /= sum;
  ivec4 idx = clamp(ivec4(aSkinIndex + 0.5), ivec4(0), ivec4(63));
  return uBones[idx.x] * w.x + uBones[idx.y] * w.y
       + uBones[idx.z] * w.z + uBones[idx.w] * w.w;
}`;
var SHADOW_GLSL = `
uniform int uCascadeCount;
uniform mat4 uShadowVP1, uShadowVP2;
uniform vec3 uCascadeSplits;
vec2 shadowPoisson(int i){
  // 16-tap Poisson disk. Rotated per pixel so the penumbra does not
  // read as a repeating 3x3 stamp.
  if(i==0) return vec2(-0.94201624, -0.39906216);
  if(i==1) return vec2(0.94558609, -0.76890725);
  if(i==2) return vec2(-0.09418410, -0.92938870);
  if(i==3) return vec2(0.34495938, 0.29387760);
  if(i==4) return vec2(-0.91588581, 0.45771432);
  if(i==5) return vec2(-0.81544232, -0.87912464);
  if(i==6) return vec2(-0.38277543, 0.27676845);
  if(i==7) return vec2(0.97484398, 0.75648379);
  if(i==8) return vec2(0.44323325, -0.97511554);
  if(i==9) return vec2(0.53742981, -0.47373420);
  if(i==10) return vec2(-0.26496911, -0.41893023);
  if(i==11) return vec2(0.79197514, 0.19090188);
  if(i==12) return vec2(-0.24188840, 0.99706507);
  if(i==13) return vec2(-0.81409955, 0.91437590);
  if(i==14) return vec2(0.19984126, 0.78641367);
  return vec2(0.14383161, -0.14100790);
}
float sampleShadowMap(highp sampler2DShadow map, mat4 vp, vec3 n, float cascade){
  float ndl = clamp(dot(n, normalize(uSunDir)), 0.0, 1.0);
  // Receiver offset grows at grazing angles so sphere caps and curved
  // silhouettes do not self-shadow. Bias stays large enough for 24-bit
  // depth without peter-panning contact shadows off the floor.
  float normalOff = 0.018 + 0.055 * (1.0 - ndl);
  vec4 lp = vp * vec4(vWorld + n * normalOff, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float bias = 0.0016 + 0.0048 * (1.0 - ndl) + uShadowTexel * 1.8;
  float count = max(float(uCascadeCount), 1.0);
  vec2 atlas = vec2((p.x + cascade) / count, p.y);
  vec2 texel = vec2(uShadowTexel / count, uShadowTexel);
  float u0 = cascade / count;
  float u1 = (cascade + 1.0) / count;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.05), p.xy)
            * smoothstep(vec2(0.0), vec2(0.05), 1.0 - p.xy);
  float ref = p.z - bias;
  if(uShadowQuality > 0.5 && uShadowQuality < 1.5){
    float one = texture(map, vec3(atlas, ref));
    return mix(1.0, one, edge.x * edge.y);
  }
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float ang = ign * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  // Hardware compare + rotated Poisson disk. Each tap is already a
  // bilinear depth compare, so the penumbra stays smooth instead of
  // stair-stepping across shadow texels.
  float s = 0.0;
  for(int i = 0; i < 16; i++){
    vec2 o = shadowPoisson(i);
    vec2 rot = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
    vec2 uv = atlas + rot * texel * 11.0;
    uv.x = clamp(uv.x, u0 + texel.x, u1 - texel.x);
    uv.y = clamp(uv.y, texel.y, 1.0 - texel.y);
    s += texture(map, vec3(uv, ref));
  }
  return mix(1.0, s / 16.0, edge.x * edge.y);
}
float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  // Single-cascade path keeps the previous per-fragment cost for low
  // quality, software GPUs, and dynamic-resolution shed.
  if(uCascadeCount <= 1) return sampleShadowMap(uShadowMap, uShadowVP, n, 0.0);
  float viewZ = -(uView * vec4(vWorld, 1.0)).z;
  float cascade = 0.0;
  mat4 vp = uShadowVP;
  if(viewZ > uCascadeSplits.x){ cascade = 1.0; vp = uShadowVP1; }
  if(uCascadeCount > 2 && viewZ > uCascadeSplits.y){ cascade = 2.0; vp = uShadowVP2; }
  float sh = sampleShadowMap(uShadowMap, vp, n, cascade);
  // Soft blend into the next cascade so split lines do not pop.
  if(cascade < 0.5 && viewZ > uCascadeSplits.x * 0.85){
    float next = sampleShadowMap(uShadowMap, uShadowVP1, n, 1.0);
    sh = mix(sh, next, smoothstep(uCascadeSplits.x * 0.85, uCascadeSplits.x, viewZ));
  } else if(uCascadeCount > 2 && cascade > 0.5 && cascade < 1.5 && viewZ > uCascadeSplits.y * 0.85){
    float next = sampleShadowMap(uShadowMap, uShadowVP2, n, 2.0);
    sh = mix(sh, next, smoothstep(uCascadeSplits.y * 0.85, uCascadeSplits.y, viewZ));
  }
  return sh;
}`;
var VS_MESH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
${SKIN_GLSL}
uniform mat4 uModel, uView, uProj;
uniform mat3 uNormalMat;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV;
void main(){
  vec3 pos = aPos;
  vec3 nrm = aNormal;
  if(uSkinEnabled > 0.5){
    mat4 skin = skinMatrix();
    pos = (skin * vec4(aPos, 1.0)).xyz;
    vec3 sn = mat3(skin) * aNormal;
    float sl = length(sn);
    nrm = sl > 1e-6 ? sn / sl : aNormal;
  }
  vec4 w = uModel * vec4(pos, 1.0);
  vWorld = w.xyz;
  vNormal = uNormalMat * nrm;
  vUV = aUV;
  gl_Position = uProj * uView * w;
}`;
var VS_MESH_BASIC = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uModel, uView, uProj;
uniform mat3 uNormalMat;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = uNormalMat * aNormal;
  vUV = aUV;
  gl_Position = uProj * uView * w;
}`;
var FS_MESH = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outNormal;
uniform vec3 uCamPos;
uniform mat4 uView;
uniform vec3 uMatColor;
uniform float uMetallic, uRoughness, uEmissiveI;
uniform vec3 uEmissive;
uniform sampler2D uTex;
uniform float uTexEnabled;
uniform sampler2D uNormalMap;
uniform float uNormalEnabled, uNormalScale;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform float uShadowEnabled;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform float uShadowQuality;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform sampler2D uEnvironment;
uniform float uEnvironmentEnabled, uEnvironmentIntensity, uEnvironmentMaxLod;
uniform sampler2D uIrradiance;
uniform sampler2D uBrdfLUT;
uniform float uIBLEnabled;
uniform sampler2D uMetalRoughMap;
uniform float uMetalRoughEnabled;
uniform sampler2D uRoughnessMap;
uniform sampler2D uMetallicMap;
uniform float uRoughnessMapEnabled, uMetallicMapEnabled;
uniform float uAlphaCutoff, uAlphaMask;
uniform sampler2D uEmissiveMap;
uniform float uEmissiveMapEnabled;
uniform sampler2D uOcclusionMap;
uniform float uOcclusionEnabled, uOcclusionStrength;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform float uGIStrength;
uniform float uShadeQuality; // 1 = shed (skip env/rim), 0/unset = full
uniform float uTime;
${SHADOW_GLSL}
// --- Principled-style extended material uniforms ---------------------------
// Every one is safe unset (GLSL default 0 = legacy look exactly):
//   uSpecular 0 -> 0.5 level, uIOR < 1.01 -> 1.5, uOpacity <= 0 -> legacy alpha,
//   uProcContrast <= 0 -> 1, all weights 0 -> feature off, uProcType 0 -> off.
// Renderer forwards max(specular,0.001) / max(opacity,0.001) so an explicit
// 0 from a material stays distinguishable from "not forwarded".
uniform float uSpecular, uIOR, uTransmission;
uniform float uClearcoat, uClearcoatRoughness;
uniform float uSheen, uSheenRoughness;
uniform vec3 uSheenColor;
uniform float uSubsurface;
uniform vec3 uSubsurfaceColor;
uniform float uAnisotropy, uOpacity;
// Procedural surface: type 0 off, 1 noise, 2 voronoi, 3 ramp, 4 checker,
// 5 brick. uProcParams = (scale, strength, detail, seed).
uniform int uProcType;
uniform vec4 uProcParams;
uniform vec3 uProcColorA, uProcColorB;
uniform float uProcContrast;
// Extra procedural controls, forwarded by the renderer's generic uProc*
// upload from material.procedural.{flat,wave,horizon}; all default 0 = off.
//   flat:    derivative face normal blend (true flat shading, any geometry)
//   wave:    animated water normal perturbation + crest lightening
//   horizon: distance haze fade for ground planes (lawn/sea to the horizon)
uniform float uProcFlat, uProcWave, uProcHorizon;

vec2 environmentUV(vec3 d){
  d = normalize(d);
  return vec2(atan(d.z, d.x) * 0.15915494 + 0.5,
              asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}

// --- procedural pattern helpers (original GLSL) ----------------------------
float procHash(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float valueNoise(vec3 p){
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = procHash(i);
  float n100 = procHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = procHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = procHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = procHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = procHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = procHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = procHash(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float fbm(vec3 p, float detail){
  float sum = 0.0;
  float amp = 0.55;
  float norm = 0.0;
  for(int i = 0; i < 5; i++){
    if(float(i) >= detail) break;
    sum += amp * valueNoise(p);
    norm += amp;
    p = p * 2.03 + vec3(11.3, 7.1, 5.7);
    amp *= 0.52;
  }
  return norm > 0.0 ? sum / norm : 0.5;
}
// Returns (nearest feature distance, cell id hash).
vec2 voronoiCells(vec3 p){
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  float f1 = 8.0;
  float id = 0.0;
  for(int x = -1; x <= 1; x++)
  for(int y = -1; y <= 1; y++)
  for(int z = -1; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 cell = ip + g;
    vec3 pt = g + vec3(procHash(cell), procHash(cell + 19.19), procHash(cell + 47.47)) - fp;
    float d = dot(pt, pt);
    if(d < f1){ f1 = d; id = procHash(cell + 71.71); }
  }
  return vec2(sqrt(f1), id);
}
// Two-stop color ramp with a saturated mid-stop so gradients don't go grey.
vec3 colorRamp(float t, vec3 a, vec3 b){
  t = clamp(t, 0.0, 1.0);
  vec3 mid = mix(a, b, 0.5);
  float lum = dot(mid, vec3(0.2126, 0.7152, 0.0722));
  mid = clamp(mix(vec3(lum), mid, 1.18), 0.0, 1.0);
  return t < 0.5 ? mix(a, mid, smoothstep(0.0, 0.5, t))
                 : mix(mid, b, smoothstep(0.5, 1.0, t));
}
// Procedural albedo. Returns rgb + pattern value t in .a (drives a subtle
// roughness variation). Type 0 returns the base albedo untouched.
vec4 proceduralAlbedo(vec3 base){
  if(uProcType == 0) return vec4(base, 0.5);
  float scale = max(uProcParams.x, 0.001);
  float strength = clamp(uProcParams.y, 0.0, 1.0);
  float detail = clamp(uProcParams.z, 1.0, 5.0);
  float seed = uProcParams.w;
  float contrast = uProcContrast <= 0.0 ? 1.0 : clamp(uProcContrast, 0.1, 4.0);
  vec3 col = base;
  float t = 0.5;
  if(uProcType == 1){                       // value-noise fbm, world space
    t = fbm(vWorld * scale + seed, detail);
    t = clamp((t - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = mix(uProcColorA, uProcColorB, t);
  } else if(uProcType == 2){                // voronoi cells, world space
    vec2 v = voronoiCells(vWorld * scale + seed);
    float edge = smoothstep(0.0, 0.45, v.x);          // dark seams at borders
    t = clamp((v.y * 0.65 + edge * 0.35 - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = mix(uProcColorA, uProcColorB, t) * (0.55 + 0.45 * edge);
  } else if(uProcType == 3){                // color ramp over fbm
    float n = fbm(vWorld * scale + seed, detail);
    t = clamp((n - 0.5) * contrast + 0.5, 0.0, 1.0);
    col = colorRamp(t, uProcColorA, uProcColorB);
  } else if(uProcType == 4){                // checker, UV space, AA seams
    vec2 q = vUV * scale + seed;
    float parity = mod(floor(q.x) + floor(q.y), 2.0);
    float edge = min(abs(fract(q.x) - 0.5), abs(fract(q.y) - 0.5));
    float w = fwidth(q.x) + fwidth(q.y) + 1e-5;
    t = mix(0.5, parity, smoothstep(0.0, w, edge));
    col = mix(uProcColorA, uProcColorB, t);
  } else if(uProcType == 5){                // brick courses, UV space
    vec2 q = vUV * scale + seed;
    float row = floor(q.y);
    float offset = mod(row, 2.0) * 0.5;
    vec2 bq = vec2(q.x + offset, q.y);
    float fx = fract(bq.x);
    float fy = fract(bq.y);
    float w = fwidth(q.x) + fwidth(q.y) + 1e-5;
    float mortar = 1.0 - smoothstep(0.03, 0.03 + w, min(fx, 1.0 - fx))
                       * smoothstep(0.06, 0.06 + w, min(fy, 1.0 - fy));
    float id = procHash(vec3(floor(bq.x), row, seed));
    t = clamp(id * (detail / 3.0), 0.0, 1.0);
    vec3 brickCol = mix(uProcColorB * 0.82, uProcColorB * 1.12, t);
    col = mix(brickCol, uProcColorA, mortar);
    t = mix(t, 0.0, mortar);
  }
  return vec4(mix(base, col, strength), t);
}

vec3 fresnelSchlick(float c, vec3 f0){ float x = clamp(1.0 - c, 0.0, 1.0); float x2 = x * x; return f0 + (1.0 - f0) * (x2 * x2 * x); }
float distributionGGX(float ndoth, float a){
  float a2 = a * a;
  float d = ndoth * ndoth * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-7);
}
float geometrySmith(float ndotv, float ndotl, float rough){
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (ndotv / (ndotv * (1.0 - k) + k)) * (ndotl / (ndotl * (1.0 - k) + k));
}
// Extended surface parameters, resolved once in main(). With all weights 0
// and specular/ior at defaults this reduces to the legacy GGX BRDF exactly.
struct Surf {
  vec3 albedo;
  float metallic;
  float rough;
  vec3 f0;              // dielectric F0 from specular level + IOR, metal-tinted
  float clearcoat;
  float ccRough;
  float sheen;
  float sheenRough;
  vec3 sheenColor;
  float subsurface;
  vec3 sssColor;
  float anisotropy;
  vec3 tangent;
};
float distributionAniso(vec3 N, vec3 H, vec3 T, float rough, float aniso){
  float a = max(rough * rough, 0.0025);
  if(aniso < 0.001) return distributionGGX(max(dot(N, H), 0.0), a);
  vec3 B = normalize(cross(N, T));
  float at = max(a * (1.0 + aniso * 1.6), 0.0025);
  float ab = max(a * (1.0 - aniso * 0.55), 0.0025);
  float th = dot(T, H);
  float bh = dot(B, H);
  float nh = max(dot(N, H), 0.0);
  float d = (th * th) / (at * at) + (bh * bh) / (ab * ab) + nh * nh;
  return 1.0 / (3.14159265 * at * ab * d * d + 1e-7);
}
vec3 brdf(vec3 N, vec3 V, vec3 L, Surf s){
  vec3 H = normalize(L + V);
  float ndlRaw = dot(N, L);
  float ndotl = max(ndlRaw, 0.0);
  float ndotv = max(dot(N, V), 0.001);
  float ndoth = max(dot(N, H), 0.0);
  float vdoth = max(dot(V, H), 0.0);
  float D = distributionAniso(N, H, s.tangent, s.rough, s.anisotropy);
  float G = geometrySmith(ndotv, ndotl, s.rough);
  vec3 F = fresnelSchlick(vdoth, s.f0);
  vec3 spec = D * G * F / (4.0 * ndotv * ndotl + 0.001);
  vec3 kd = (1.0 - F) * (1.0 - s.metallic);
  // Subsurface: wrap the diffuse terminator and tint it toward the
  // subsurface color, plus a backlight translucency term (leaves, skin, wax).
  float wrap = s.subsurface * 0.65;
  float diffWrap = clamp((ndlRaw + wrap) / (1.0 + wrap), 0.0, 1.0);
  float diffAmt = mix(ndotl, diffWrap * diffWrap, s.subsurface);
  vec3 diffAlbedo = mix(s.albedo, s.sssColor * max(s.albedo, vec3(0.25)), s.subsurface * 0.55);
  vec3 result = kd * diffAlbedo / 3.14159265 * diffAmt + spec * ndotl;
  if(s.subsurface > 0.001){
    float back = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 4.0);
    result += s.sssColor * s.subsurface * back * 0.35 * (1.0 - s.metallic);
  }
  // Clearcoat: a second, tighter GGX lobe (f0 0.04) over the base layer.
  if(s.clearcoat > 0.001){
    float ccA = max(s.ccRough * s.ccRough, 0.001);
    float ccD = distributionGGX(ndoth, ccA);
    float ccG = geometrySmith(ndotv, ndotl, s.ccRough);
    vec3 ccF = fresnelSchlick(vdoth, vec3(0.04));
    result = result * (1.0 - s.clearcoat * 0.22)
           + ccD * ccG * ccF / (4.0 * ndotv * ndotl + 0.001) * s.clearcoat * ndotl;
  }
  // Sheen: grazing retroreflective fuzz for cloth / velvet / foliage.
  if(s.sheen > 0.001){
    float sheenPow = mix(1.5, 6.0, 1.0 - s.sheenRough);
    float sheenTerm = pow(clamp(1.0 - ndoth, 0.0, 1.0), sheenPow)
                    * pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.5);
    result += s.sheenColor * s.sheen * sheenTerm * ndotl * 0.6;
  }
  return result;
}
void main(){
  vec3 albedo = uMatColor;
  float texAlpha = 1.0;
  if(uTexEnabled > 0.5){
    vec4 baseTex = texture(uTex, vUV);
    albedo *= baseTex.rgb;
    texAlpha = baseTex.a;
  }
  if(uAlphaMask > 0.5 && texAlpha < uAlphaCutoff) discard;
  vec4 proc = proceduralAlbedo(albedo);
  albedo = proc.rgb;
  float metallic = clamp(uMetallic, 0.0, 1.0);
  float roughSample = clamp(uRoughness, 0.04, 1.0);
  if(uMetalRoughEnabled > 0.5){
    vec3 mr = texture(uMetalRoughMap, vUV).rgb;
    roughSample = clamp(uRoughness * mr.g, 0.04, 1.0);
    metallic = clamp(uMetallic * mr.b, 0.0, 1.0);
  } else {
    if(uRoughnessMapEnabled > 0.5) roughSample = clamp(uRoughness * texture(uRoughnessMap, vUV).g, 0.04, 1.0);
    if(uMetallicMapEnabled > 0.5) metallic = clamp(uMetallic * texture(uMetallicMap, vUV).b, 0.0, 1.0);
  }
  vec3 N = normalize(vNormal);
  if(uNormalEnabled > 0.5){
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    vec2 duvdx = dFdx(vUV), duvdy = dFdy(vUV);
    vec3 T = dpdx * duvdy.y - dpdy * duvdx.y;
    vec3 B = dpdy * duvdx.x - dpdx * duvdy.x;
    float tl = length(T), bl = length(B);
    T = tl > 1e-5 ? T / tl : vec3(1.0, 0.0, 0.0);
    B = bl > 1e-5 ? B / bl : vec3(0.0, 0.0, 1.0);
    vec3 nm = texture(uNormalMap, vUV).xyz * 2.0 - 1.0;
    nm.xy *= uNormalScale;
    N = normalize(mat3(T, B, N) * nm);
  }
  if(uProcFlat > 0.001){
    vec3 fn = cross(dFdx(vWorld), dFdy(vWorld));
    float fl = length(fn);
    if(fl > 1e-7){
      fn /= fl;
      if(dot(fn, N) < 0.0) fn = -fn;
      N = normalize(mix(N, fn, clamp(uProcFlat, 0.0, 1.0)));
    }
  }
  float waveAmt = 0.0;
  if(uProcWave > 0.001){
    // Four directional waves, analytic gradient: cheap animated normals
    // so a sea/pool breaks into sun glitter instead of one flat mirror.
    // Time coefficients are multiples of 0.05 so the renderer's 400*pi
    // shader-time wrap is phase-continuous for every wave.
    vec2 wp = vWorld.xz;
    float wt = uTime;
    vec2 grad = vec2(0.0);
    float crest = 0.0;
    grad += vec2(0.80, 0.60) * cos(dot(wp, vec2(0.80, 0.60)) * 0.85 + wt * 1.15) * 0.11;
    crest += sin(dot(wp, vec2(0.80, 0.60)) * 0.85 + wt * 1.15);
    grad += vec2(-0.45, 0.89) * cos(dot(wp, vec2(-0.45, 0.89)) * 1.65 - wt * 1.5) * 0.075;
    crest += sin(dot(wp, vec2(-0.45, 0.89)) * 1.65 - wt * 1.5) * 0.7;
    grad += vec2(0.97, -0.24) * cos(dot(wp, vec2(0.97, -0.24)) * 3.1 + wt * 2.2) * 0.045;
    crest += sin(dot(wp, vec2(0.97, -0.24)) * 3.1 + wt * 2.2) * 0.45;
    grad += vec2(-0.71, -0.70) * cos(dot(wp, vec2(-0.71, -0.70)) * 5.2 + wt * 2.85) * 0.02;
    crest += sin(dot(wp, vec2(-0.71, -0.70)) * 5.2 + wt * 2.85) * 0.3;
    waveAmt = clamp(uProcWave, 0.0, 2.0);
    // Fade with distance, but keep a floor: fading to a smooth mirror
    // made distant sea one uniform env-reflection slab (pale pink at
    // sunset). The floor keeps reflection broken up to the horizon.
    float wFade = 1.0 - smoothstep(20.0, 70.0, length(uCamPos - vWorld));
    N = normalize(N + vec3(grad.x, 0.0, grad.y) * waveAmt * 0.9 * (0.45 + 0.55 * wFade));
    // Crest foam + trough deepening give the surface readable structure
    // even where the sun glitter path misses the camera.
    albedo += vec3(0.9, 0.85, 0.78) * smoothstep(1.35, 2.2, crest) * 0.05 * waveAmt * (0.35 + 0.65 * wFade);
    albedo *= 1.0 - (1.0 - smoothstep(-2.0, -0.8, crest)) * 0.18 * clamp(waveAmt, 0.0, 1.0);
  }
  if(uProcHorizon > 0.001){
    // Ground planes melt into haze with distance instead of ending as a
    // saturated slab against the sky.
    float dist = length(uCamPos - vWorld);
    float fade = smoothstep(13.0, 52.0, dist) * clamp(uProcHorizon, 0.0, 1.0);
    float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    vec3 haze = mix(albedo, vec3(lum), 0.35) * 1.15 + uGroundCol * 0.18 + uSkyCol * 0.12;
    albedo = mix(albedo, haze, fade);
  }
  vec3 V = normalize(uCamPos - vWorld);
  float rough = roughSample;
  // Specular anti-aliasing: widen the GGX lobe where the normal field varies
  // fast across a pixel (distant / grazing geometry) instead of sparkling.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  // Procedural pattern also breaks up roughness so surfaces don't read flat.
  if(uProcType != 0) rough = clamp(rough + (proc.a - 0.5) * 0.22 * clamp(uProcParams.y, 0.0, 1.0), 0.04, 1.0);
  // Resolve extended surface (unset uniforms -> legacy defaults, see above).
  float specLevel = uSpecular <= 0.0 ? 0.5 : clamp(uSpecular, 0.0, 1.0);
  float ior = uIOR < 1.01 ? 1.5 : clamp(uIOR, 1.0, 2.5);
  float f0d = pow((ior - 1.0) / (ior + 1.0), 2.0) * (specLevel / 0.5);
  Surf surf;
  surf.albedo = albedo;
  surf.metallic = metallic;
  surf.rough = rough;
  surf.f0 = mix(vec3(clamp(f0d, 0.0, 1.0)), albedo, surf.metallic);
  surf.clearcoat = clamp(uClearcoat, 0.0, 1.0);
  surf.ccRough = clamp(uClearcoatRoughness, 0.03, 1.0);
  surf.sheen = clamp(uSheen, 0.0, 1.0);
  surf.sheenRough = clamp(uSheenRoughness, 0.02, 1.0);
  surf.sheenColor = uSheenColor;
  surf.subsurface = clamp(uSubsurface, 0.0, 1.0);
  surf.sssColor = uSubsurfaceColor;
  surf.anisotropy = clamp(uAnisotropy, 0.0, 1.0);
  surf.tangent = vec3(1.0, 0.0, 0.0);
  if(surf.anisotropy > 0.001){
    // UV-derivative tangent (same frame as the normal-map path), with a
    // stable fallback when UVs are degenerate.
    vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
    vec2 duvdx = dFdx(vUV), duvdy = dFdy(vUV);
    vec3 t = dpdx * duvdy.y - dpdy * duvdx.y;
    t -= N * dot(N, t);
    float tl = length(t);
    vec3 fallback = abs(N.y) < 0.9 ? normalize(cross(vec3(0.0, 1.0, 0.0), N))
                                   : normalize(cross(vec3(1.0, 0.0, 0.0), N));
    surf.tangent = tl > 1e-5 ? t / tl : fallback;
  }
  float transmission = clamp(uTransmission, 0.0, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), surf) * uSunColor * uSunIntensity * sh;

  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    vec3 ldn = ld / dist;
    float range = max(uPointParam[i].y, 0.001);
    float fall = clamp(1.0 - dist / range, 0.0, 1.0);
    float att = fall * fall * (uPointParam[i].x / max(dist * dist, 0.05));
    // Out-of-range lights contribute exactly 0 \u2014 skip the full BRDF.
    if(att > 0.0001) color += brdf(N, V, ldn, surf) * uPointColor[i] * att;
  }
  // Lumen-style indirect bounce from irradiance probes (low frequency, diffuse only)
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float fall = clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0);
    float att = fall * fall;
    if(att > 0.0001) gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  // Contact grounding: hemisphere/GI are sky light, so a sun-shadowed
  // crevice must lose part of them too \u2014 otherwise shadows read as pale
  // blue-grey decals and objects float. sh is 1 when shadows are off or
  // outside the map, so this is inert there.
  float skyOcc = mix(0.58, 1.0, sh);
  float occlusion = 1.0;
  if(uOcclusionEnabled > 0.5){
    occlusion = mix(1.0, texture(uOcclusionMap, vUV).r, clamp(uOcclusionStrength, 0.0, 1.0));
  }
  color += gi * albedo * (1.0 - metallic) * uGIStrength * skyOcc * occlusion;
  vec3 envDiffuse = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
  if(uIBLEnabled > 0.5){
    envDiffuse = texture(uIrradiance, environmentUV(N)).rgb * uEnvironmentIntensity;
  } else if(uEnvironmentEnabled > 0.5){
    vec3 sampledDiffuse = textureLod(uEnvironment, environmentUV(N), uEnvironmentMaxLod).rgb;
    envDiffuse = mix(envDiffuse, sampledDiffuse * uEnvironmentIntensity, 0.78);
  }
  color += envDiffuse * albedo * (1.0 - metallic * 0.75) * (uIBLEnabled > 0.5 ? 0.62 : 0.36) * skyOcc * occlusion;
  // Environment reflection with roughness-aware Schlick fresnel (Lagarde):
  // grazing angles pick up the sky/ground gradient, metals tint it by albedo.
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresX = 1.0 - ndotv; float fresX2 = fresX * fresX; float fres = fresX2 * fresX2 * fresX;
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, pow(refl.y * 0.5 + 0.5, 1.35));
  if(uEnvironmentEnabled > 0.5){
    vec3 sampledSpecular = textureLod(uEnvironment, environmentUV(refl), rough * uEnvironmentMaxLod).rgb;
    envCol = mix(envCol, sampledSpecular * uEnvironmentIntensity, 0.92);
  }
  if(uShadeQuality < 0.5){
    if(uIBLEnabled > 0.5){
      vec2 brdf = texture(uBrdfLUT, vec2(ndotv, rough)).rg;
      color += envCol * (surf.f0 * brdf.x + brdf.y) * mix(0.72, 1.0, sh) * occlusion
             * mix(1.0, 0.55, clamp(waveAmt, 0.0, 1.0));
    } else {
      vec3 envF = surf.f0 + (max(vec3(1.0 - rough), surf.f0) - surf.f0) * fres;
      color += envCol * envF * (1.0 - rough * 0.75) * 0.3 * mix(0.72, 1.0, sh)
             * mix(1.0, 0.55, clamp(waveAmt, 0.0, 1.0));
    }
  }
  // Clearcoat picks up its own sharp sky reflection.
  if(surf.clearcoat > 0.001){
    float ccFres = 0.04 + 0.96 * fres;
    color += envCol * ccFres * surf.clearcoat * (1.0 - surf.ccRough * 0.8) * 0.3
           * mix(1.0, 0.6, clamp(waveAmt, 0.0, 1.0));
  }
  // Transmission (glass-ish fake, no refraction pass): face-on the surface
  // mostly shows tinted environment through it, grazing angles reflect.
  if(transmission > 0.001){
    vec3 through = envCol * mix(vec3(1.0), albedo, 0.55) * (0.4 + 0.6 * fres)
                 + color * 0.22;
    color = mix(color, through, transmission * 0.85);
  }
  // Soft sun rim: wrap-lit fresnel edge so silhouettes read against the sky.
  if(uShadeQuality < 0.5){
    float rimX = 1.0 - ndotv;
    float rimY = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
    float rim = rimX * rimX * rimX * rimY * rimY;
    color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
           * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  }
  // Barely-there emissive breathing so glowing materials feel alive, not flat.
  vec3 emissive = uEmissive;
  if(uEmissiveMapEnabled > 0.5) emissive *= texture(uEmissiveMap, vUV).rgb;
  color += emissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));
  // Real alpha for the transparent pass (blend is SRC_ALPHA; post passes
  // read scene rgb only). Unset uOpacity (0) keeps the exact legacy alpha
  // (metallic) so nothing changes until the renderer forwards opacity.
  // Transmission thins face-on alpha; grazing angles stay reflective.
  float opacity = uOpacity <= 0.0 ? clamp(uMetallic, 0.0, 1.0)
                                  : clamp(uOpacity, 0.0, 1.0);
  opacity *= texAlpha;
  float alpha = clamp(opacity - transmission * 0.45 * (1.0 - fres), 0.04, 1.0);
  outColor = vec4(max(color, vec3(0.0)), alpha);
  vec3 vn = normalize(mat3(uView) * N);
  outNormal = vec4(vn * 0.5 + 0.5, clamp(rough, 0.0, 1.0));
}`;
var VS_INST = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 iM0;
layout(location=4) in vec4 iM1;
layout(location=5) in vec4 iM2;
layout(location=6) in vec4 iM3;
layout(location=7) in vec3 iColor;
uniform mat4 uView, uProj;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out vec3 vColor;
void main(){
  mat4 model = mat4(iM0, iM1, iM2, iM3);
  mat3 nm = mat3(iM0.xyz, iM1.xyz, iM2.xyz);
  vec4 w = model * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = nm * aNormal;
  vUV = aUV;
  vColor = iColor;
  gl_Position = uProj * uView * w;
}`;
var FS_INST = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outNormal;
uniform vec3 uCamPos;
uniform mat4 uView;
uniform float uMetallic, uRoughness;
uniform vec3 uEmissive;
uniform float uEmissiveI;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform float uShadowEnabled;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform float uShadowQuality;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform sampler2D uEnvironment;
uniform float uEnvironmentEnabled, uEnvironmentIntensity, uEnvironmentMaxLod;
uniform sampler2D uIrradiance;
uniform sampler2D uBrdfLUT;
uniform float uIBLEnabled;
uniform float uGIStrength;
uniform float uShadeQuality; // 1 = shed (skip env/rim), 0/unset = full
vec2 environmentUV(vec3 d){
  d = normalize(d);
  return vec2(atan(d.z, d.x) * 0.15915494 + 0.5,
              asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}
${SHADOW_GLSL}
vec3 fresnelSchlick(float c, vec3 f0){ float x = clamp(1.0 - c, 0.0, 1.0); float x2 = x * x; return f0 + (1.0 - f0) * (x2 * x2 * x); }
float distributionGGX(float ndoth, float a){
  float a2 = a * a;
  float d = ndoth * ndoth * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-7);
}
float geometrySmith(float ndotv, float ndotl, float rough){
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (ndotv / (ndotv * (1.0 - k) + k)) * (ndotl / (ndotl * (1.0 - k) + k));
}
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 albedo, float metallic, float rough){
  vec3 H = normalize(L + V);
  float ndotl = max(dot(N, L), 0.0);
  float ndotv = max(dot(N, V), 0.001);
  float ndoth = max(dot(N, H), 0.0);
  float vdoth = max(dot(V, H), 0.0);
  float a = max(rough * rough, 0.0025);
  vec3 f0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = fresnelSchlick(vdoth, f0);
  vec3 kd = (1.0 - F) * (1.0 - metallic);
  return (kd * albedo / 3.14159265 + distributionGGX(ndoth, a) * geometrySmith(ndotv, ndotl, rough) * F / (4.0 * ndotv * ndotl + 0.001)) * ndotl;
}
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 albedo = vColor;
  float rough = clamp(uRoughness, 0.04, 1.0);
  // Specular anti-aliasing, matching FS_MESH so batched and unbatched
  // copies of a material don't sparkle differently at distance.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;
  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    float range = max(uPointParam[i].y, 0.001);
    float fall = clamp(1.0 - dist / range, 0.0, 1.0);
    float att = fall * fall * (uPointParam[i].x / max(dist * dist, 0.05));
    if(att > 0.0001) color += brdf(N, V, ld / dist, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float fall = clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0);
    float att = fall * fall;
    if(att > 0.0001) gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  float skyOcc = mix(0.58, 1.0, sh); // contact grounding, as FS_MESH
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength * skyOcc;
  vec3 envDiffuse = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
  if(uIBLEnabled > 0.5){
    envDiffuse = texture(uIrradiance, environmentUV(N)).rgb * uEnvironmentIntensity;
  } else if(uEnvironmentEnabled > 0.5){
    vec3 sampledDiffuse = textureLod(uEnvironment, environmentUV(N), uEnvironmentMaxLod).rgb;
    envDiffuse = mix(envDiffuse, sampledDiffuse * uEnvironmentIntensity, 0.78);
  }
  color += envDiffuse * albedo * (1.0 - uMetallic * 0.75) * (uIBLEnabled > 0.5 ? 0.62 : 0.36) * skyOcc;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresX = 1.0 - ndotv; float fresX2 = fresX * fresX; float fres = fresX2 * fresX2 * fresX;
  vec3 refl = reflect(-V, N);
  if(uShadeQuality < 0.5){
    vec3 envCol = mix(uGroundCol, uSkyCol, pow(refl.y * 0.5 + 0.5, 1.35));
  if(uEnvironmentEnabled > 0.5){
    vec3 sampledSpecular = textureLod(uEnvironment, environmentUV(refl), rough * uEnvironmentMaxLod).rgb;
    envCol = mix(envCol, sampledSpecular * uEnvironmentIntensity, 0.92);
  }
    vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
    if(uIBLEnabled > 0.5){
      vec2 brdf = texture(uBrdfLUT, vec2(ndotv, rough)).rg;
      color += envCol * (f0 * brdf.x + brdf.y) * mix(0.72, 1.0, sh);
    } else {
      vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
      color += envCol * envF * (1.0 - rough * 0.75) * 0.3 * mix(0.72, 1.0, sh);
    }
  }
  if(uShadeQuality < 0.5){
    float rimX = 1.0 - ndotv;
    float rimY = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
    float rim = rimX * rimX * rimX * rimY * rimY;
    color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
           * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  }
  color += uEmissive * uEmissiveI;
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  outNormal = vec4(normalize(mat3(uView) * N) * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
}`;
var FS_FAST = (() => {
  const decl = "in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;";
  const albedo = "vec3 albedo = vColor;";
  const emissive = "color += uEmissive * uEmissiveI;";
  const alpha = "outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));";
  if (!FS_INST.includes(decl) || !FS_INST.includes(albedo) || !FS_INST.includes(emissive) || !FS_INST.includes(alpha)) return null;
  return FS_INST.replace(decl, "in vec3 vWorld; in vec3 vNormal; in vec2 vUV;\nuniform vec3 uMatColor;\nuniform float uOpacity, uTime;").replace(albedo, "vec3 albedo = uMatColor;").replace(emissive, "color += uEmissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));").replace(alpha, "outColor = vec4(max(color, vec3(0.0)), clamp(uOpacity, 0.0, 1.0));");
})();
var VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
${SKIN_GLSL}
uniform mat4 uModel, uLightVP;
void main(){
  vec3 pos = aPos;
  if(uSkinEnabled > 0.5) pos = (skinMatrix() * vec4(aPos, 1.0)).xyz;
  gl_Position = uLightVP * uModel * vec4(pos, 1.0);
}`;
var FS_DEPTH = `#version 300 es
precision highp float;
void main(){}`;
var VS_PART = `#version 300 es
layout(location=0) in vec3 aCorner;
layout(location=1) in vec3 iPos;
layout(location=2) in vec4 iColor;
layout(location=3) in float iSize;
uniform mat4 uView, uProj;
uniform vec3 uRight, uUp;
out vec2 vUV; out vec4 vColor;
void main(){
  vec2 c = aCorner.xy;
  vec3 w = iPos + (uRight * c.x + uUp * c.y) * iSize;
  vUV = c * 0.5 + 0.5;
  vColor = iColor;
  gl_Position = uProj * uView * vec4(w, 1.0);
}`;
var FS_PART = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vColor;
out vec4 frag;
void main(){
  float d = length(vUV - 0.5) * 2.0;
  float a = 1.0 - smoothstep(0.1, 1.0, d);
  a *= a;
  frag = vec4(vColor.rgb * vColor.a * a, vColor.a * a);
}`;
var VS_SKY = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUV;
void main(){ vUV = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.9999, 1.0); }`;
var FS_SKY = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 frag;
uniform vec3 uSkyTop, uSkyBot, uSunColor, uSunDir;
uniform float uSunI, uStars, uTime;
uniform float uSkyQuality; // 1 = shed (skip stars/wide scatter), 0/unset = full
uniform mat4 uInvVP;
float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
// One-octave value noise for nebula/cloud structure (8 hashes; the sky
// is fullscreen, so this is the whole budget \u2014 shed path skips it).
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
void main(){
  vec4 nearp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.999, 1.0);
  vec4 farp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.9999, 1.0);
  vec3 rd = normalize(farp.xyz / farp.w - nearp.xyz / nearp.w);
  // Horizon-anchored gradient: uSkyBot IS the horizon color, uSkyTop the
  // zenith. The horizon band is concentrated (x2.2) so a camera pitched
  // down at a scene still sees the falloff to zenith at the top of frame
  // instead of one flat horizon-color slab filling the whole sky (the
  // flat-magenta arena sky). Below the horizon the sky falls off toward
  // a darkened ground haze instead of mirroring.
  vec3 above = mix(uSkyBot, uSkyTop, pow(clamp(rd.y * 2.2, 0.0, 1.0), 0.55));
  vec3 below = mix(uSkyBot, uSkyBot * 0.34 + uSkyTop * 0.3,
                   pow(clamp(-rd.y * 2.4, 0.0, 1.0), 0.6));
  vec3 c = mix(below, above, smoothstep(-0.04, 0.04, rd.y));
  if(uSkyQuality < 0.5 && rd.y > -0.02){
    // Nebula/cloud structure: vertically squashed noise bands tinted by
    // the horizon color, strongest low, gone by mid-sky. Breaks up the
    // gradient so the sky reads as atmosphere, not a color fill.
    float neb = vnoise(rd * vec3(3.1, 7.5, 3.1) + vec3(0.0, 0.0, sin(uTime * 0.005) * 1.5));
    neb = smoothstep(0.42, 0.92, neb);
    float band = smoothstep(-0.02, 0.14, rd.y) * (1.0 - smoothstep(0.28, 0.72, rd.y));
    c += neb * band * (uSkyBot * 0.85 + uSunColor * uSunI * 0.012);
    // Faint counter-band darkening keeps the noise from only adding up.
    c *= 1.0 - (1.0 - neb) * band * 0.16;
  }
  float sd = max(dot(rd, normalize(uSunDir)), 0.0);
  // Thin warm haze band hugging the horizon, strongest toward the sun.
  c += uSunColor * uSunI * 0.035 * pow(1.0 - abs(rd.y), 6.0) * (0.35 + 0.65 * sd);
  if(uSkyQuality > 0.5){
    // Shed: smoothstep disc/glow instead of two pow() per pixel.
    c += uSunColor * uSunI * smoothstep(0.99925, 0.99965, sd) * 7.0;
    float glow = smoothstep(0.965, 1.0, sd);
    c += uSunColor * uSunI * glow * glow * 0.35;
  } else {
    c += uSunColor * uSunI * pow(sd, 1600.0) * 7.0;   // disc (blooms)
    c += uSunColor * uSunI * pow(sd, 220.0) * 0.35;    // inner glow
  }
  if(uSkyQuality < 0.5){
    float sd2 = sd * sd;
    c += uSunColor * uSunI * sd2 * sd2 * sd2 * sd2 * sd * 0.07; // wide scatter
  }
  if(uSkyQuality < 0.5 && uStars > 0.01 && rd.y > 0.02){
    vec3 g = rd * 130.0;
    vec3 id = floor(g);
    float hh = hash13(id);
    vec3 lp = fract(g) - 0.5;
    float star = (1.0 - smoothstep(0.0, 0.16, length(lp))) * step(1.0 - uStars * 0.014, hh);
    float tw = 0.55 + 0.45 * sin(uTime * 2.0 + hh * 40.0);
    c += vec3(star * tw * 3.0) * smoothstep(0.02, 0.25, rd.y);
  }
  frag = vec4(c, 1.0);
}`;
var VS_POST = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUV;
void main(){ vUV = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;
var FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform float uThreshold;
void main(){
  vec3 c = texture(uTex, vUV).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Soft-knee excess extraction: only luminance ABOVE the threshold blooms
  // (scaled back into color), so sunlit sand/sky near threshold adds a
  // whisper while emissive neon/sun disc keep their full HDR glow. The old
  // smoothstep multiplied whole pixels, washing every bright surface.
  float knee = max(uThreshold * 0.5, 0.001);
  float soft = clamp((l - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  float k = max(max(l - uThreshold, 0.0), soft * soft * knee) / max(l, 1e-4);
  frag = vec4(c * k, 1.0);
}`;
var FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  float w0 = 0.227027, w1 = 0.194594, w2 = 0.121621, w3 = 0.054054, w4 = 0.016216;
  vec3 c = texture(uTex, vUV).rgb * w0;
  c += (texture(uTex, vUV + uDir).rgb + texture(uTex, vUV - uDir).rgb) * w1;
  c += (texture(uTex, vUV + uDir * 2.0).rgb + texture(uTex, vUV - uDir * 2.0).rgb) * w2;
  c += (texture(uTex, vUV + uDir * 3.0).rgb + texture(uTex, vUV - uDir * 3.0).rgb) * w3;
  c += (texture(uTex, vUV + uDir * 4.0).rgb + texture(uTex, vUV - uDir * 4.0).rgb) * w4;
  frag = vec4(c, 1.0);
}`;
var FS_SSAO = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform mat4 uInvProj;
uniform vec2 uTexel;
uniform vec3 uKernel[16];
uniform float uRadius;
float viewZ(vec2 uv){
  float d = texture(uDepth, uv).x * 2.0 - 1.0;
  vec4 clip = vec4(uv * 2.0 - 1.0, d, 1.0);
  vec4 v = uInvProj * clip;
  return v.z / v.w;
}
void main(){
  float z = viewZ(vUV);
  if(z >= -0.5){ frag = vec4(1.0); return; }
  vec3 nrm = texture(uNormal, vUV).xyz * 2.0 - 1.0;
  float occ = 0.0;
  float ang = fract(sin(dot(vUV * 913.7, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  // Screen radius grows slightly with distance so contact AO keeps a
  // roughly constant world size instead of vanishing on far geometry.
  float radiusScale = clamp(-z * 0.055, 0.55, 1.9);
  for(int i = 0; i < 16; i++){
    vec3 k = uKernel[i];
    vec3 rot = vec3(k.x * cs - k.y * sn, k.x * sn + k.y * cs, k.z);
    // Bias the sample disc along the surface normal (it was read but
    // unused): occluders in front of the surface count, the surface's own
    // plane behind the normal does not \u2014 fewer halos on flat ground.
    vec2 off = (rot.xy + nrm.xy * 0.4) * uRadius * uTexel * 4.6 * radiusScale;
    float zs = viewZ(vUV + off);
    float dz = zs - z;
    float range = uRadius * 1.4 * radiusScale;
    if(dz > 0.02 && dz < range) occ += rot.z * clamp(1.0 - dz / range, 0.0, 1.0);
  }
  float ao = clamp(1.0 - occ * 0.4, 0.3, 1.0);
  ao = pow(ao, 1.25);
  frag = vec4(ao, ao, ao, 1.0);
}`;
var FS_SSAO_BLUR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uTexel;
void main(){
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s += texture(uTex, vUV + vec2(float(x),float(y)) * uTexel).r;
  frag = vec4(vec3(s / 9.0), 1.0);
}`;
var FS_SSR = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform mat4 uProj, uInvProj;
uniform vec3 uCamPos;
uniform float uMaxDist, uTime;
float viewZ(vec2 uv){
  float d = texture(uDepth, uv).x * 2.0 - 1.0;
  vec4 clip = vec4(uv * 2.0 - 1.0, d, 1.0);
  vec4 v = uInvProj * clip;
  return v.z / v.w;
}
void main(){
  float z0 = viewZ(vUV);
  if(z0 >= -0.5){ frag = vec4(0.0); return; }
  vec4 clip = vec4(vUV * 2.0 - 1.0, texture(uDepth, vUV).x * 2.0 - 1.0, 1.0);
  vec4 vp = uInvProj * clip;
  vec3 pos = vp.xyz / vp.w;
  vec4 nrmSample = texture(uNormal, vUV);
  vec3 nrm = nrmSample.xyz * 2.0 - 1.0;
  float rough = nrmSample.a;
  vec3 viewDir = normalize(pos);
  vec3 refl = reflect(viewDir, normalize(nrm));
  // skip reflections pointing at the camera
  if(refl.z > 0.2){ frag = vec4(0.0); return; }
  float stepLen = uMaxDist / 20.0;
  vec3 cur = pos + refl * stepLen;
  vec3 hit = vec3(0.0);
  float hitFade = 0.0;
  for(int i = 0; i < 20; i++){
    vec4 cp = uProj * vec4(cur, 1.0);
    vec2 suv = cp.xy / cp.w * 0.5 + 0.5;
    if(suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
    float sz = viewZ(suv);
    float diff = cur.z - sz;
    if(diff > 0.005 && diff < stepLen * 1.6){
      hit = texture(uScene, suv).rgb;
      // Fade hits near the screen border (reflected content there is
      // missing/clamped) and with march distance \u2014 kills edge streaks
      // and far speckle without extra steps.
      vec2 ef = smoothstep(vec2(0.0), vec2(0.12), suv)
              * smoothstep(vec2(0.0), vec2(0.12), 1.0 - suv);
      hitFade = ef.x * ef.y * (1.0 - float(i) / 26.0);
      break;
    }
    cur += refl * stepLen;
  }
  float fres = pow(1.0 - clamp(dot(-viewDir, normalize(nrm)), 0.0, 1.0), 3.0);
  float roughFade = 1.0 - rough * 0.92;
  frag = vec4(hit * fres * roughFade * roughFade * hitFade, 1.0);
}`;
var FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene, uDepth, uBloom, uSSAO, uSSR;
uniform mat4 uInvVP;
uniform vec3 uCamPos, uSunDir, uSunColor, uFogColor;
uniform float uBloomStrength, uSSAOStrength, uSSRStrength, uVolumetric;
uniform float uFogDensity, uVignette, uGrain, uTime, uExposure, uChromatic;
uniform float uCompositeQuality; // 1 = shed, 0/unset = full
uniform float uSaturation, uContrast, uTemperature;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUV;
  vec3 c;
  if(uChromatic > 0.0001 && uCompositeQuality < 0.5){
    vec2 dir = (uv - vec2(0.5)) * uChromatic;
    c.r = texture(uScene, uv + dir).r;
    c.g = texture(uScene, uv).g;
    c.b = texture(uScene, uv - dir).b;
  } else {
    c = texture(uScene, uv).rgb;
  }
  // AO darkens the scene itself, not the bloom/SSR added on top of it.
  // Disabled passes (strength 0) are not sampled at all \u2014 on software /
  // weak GPUs three full-screen HDR taps for a zero contribution is the
  // difference between playable and a slideshow.
  if(uSSAOStrength > 0.0) c *= mix(1.0, texture(uSSAO, uv).r, uSSAOStrength);
  if(uBloomStrength > 0.0) c += texture(uBloom, uv).rgb * uBloomStrength;
  if(uSSRStrength > 0.0) c += texture(uSSR, uv).rgb * uSSRStrength;

  if(uVolumetric > 0.001){
    float d = texture(uDepth, uv).x;
    vec4 wc = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    wc /= wc.w;
    float dist = length(wc.xyz - uCamPos);
    vec3 vd = normalize(wc.xyz - uCamPos);
    float height = exp(-max(wc.y, 0.0) * 0.04);
    float sunAmt = pow(max(dot(vd, uSunDir), 0.0), 7.0) * height;
    vec3 fogCol = uFogColor * (0.82 + 0.3 * height) + uSunColor * sunAmt * 0.8;
    // Sky pixels (depth == clear value; the sky pass writes no depth)
    // must NOT take distance fog \u2014 at far-plane distance fogF saturates
    // and repainted the whole sky flat fog color, erasing every authored
    // gradient/sunset. Sky gets only a thin horizon haze so distant
    // geometry still melts into it.
    float isSky = step(0.9999, d);
    float fogF = 1.0 - exp(-dist * uFogDensity * (0.35 + 0.65 * height));
    float haze = pow(1.0 - abs(vd.y), 6.0) * 0.07;
    float amt = mix(clamp(fogF * uVolumetric, 0.0, 0.96),
                    clamp(haze * uVolumetric, 0.0, 0.5), isSky);
    c = mix(c, fogCol, amt);
  }
  c *= uExposure;
  // Color grade in linear HDR: temperature shifts warm/cool, saturation
  // defaults to the previous 1.1 lift, contrast defaults to the previous
  // 0.32 S-curve so existing scenes keep their look.
  float temp = clamp(uTemperature, -1.0, 1.0);
  c.r *= 1.0 + temp * 0.12;
  c.b *= 1.0 - temp * 0.12;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = uSaturation <= 0.0 ? 1.1 : uSaturation;
  c = max(mix(vec3(lum), c, sat), vec3(0.0));
  c = aces(c);
  // Gentle filmic contrast: blend toward a smoothstep S-curve so midtones
  // keep detail while blacks/whites gain a little punch (pre-gamma).
  float contrast = uContrast <= 0.0 ? 0.32 : uContrast;
  c = clamp(mix(c, c * c * (3.0 - 2.0 * c), contrast), 0.0, 1.0);
  // A second, milder toe keeps blacks from lifting into the fogged grey
  // that made outdoor scenes read as haze rather than shade.
  c = mix(c, c * (c * 0.35 + 0.65), 0.18);
  c = pow(c, vec3(1.0 / 2.2));
  float dd = distance(uv, vec2(0.5));
  c *= 1.0 - uVignette * smoothstep(0.42, 0.98, dd);
  float n = uCompositeQuality > 0.5
    ? fract(dot(gl_FragCoord.xy + uTime * 60.0, vec2(0.1031, 0.1030)) * 43758.5453)
    : fract(sin(dot(uv * (uTime + 13.37), vec2(12.9898, 78.233))) * 43758.5453);
  // Animated grain plus a static interleaved-gradient 1-LSB dither floor:
  // kills gradient banding even at grain 0, without temporal shimmer.
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  c += (n - 0.5) * uGrain + (ign - 0.5) / 255.0;
  frag = vec4(c, 1.0);
}`;
var FS_FXAA = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uTex; uniform vec2 uTexel;
void main(){
  vec3 rgbNW = texture(uTex, vUV + vec2(-1.0,-1.0) * uTexel).rgb;
  vec3 rgbNE = texture(uTex, vUV + vec2( 1.0,-1.0) * uTexel).rgb;
  vec3 rgbSW = texture(uTex, vUV + vec2(-1.0, 1.0) * uTexel).rgb;
  vec3 rgbSE = texture(uTex, vUV + vec2( 1.0, 1.0) * uTexel).rgb;
  vec3 rgbM  = texture(uTex, vUV).rgb;
  vec3 l = vec3(0.299, 0.587, 0.114);
  float lNW = dot(rgbNW, l), lNE = dot(rgbNE, l), lSW = dot(rgbSW, l), lSE = dot(rgbSE, l), lM = dot(rgbM, l);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW+lNE-lSW-lSE)), ((lNW+lSW-lNE-lSE)));
  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((lNW+lNE+lSW+lSE) * 0.25 * 0.0875, 1e-4));
  dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 a = 0.5 * (texture(uTex, vUV + dir*(1.0/3.0-0.5)).rgb + texture(uTex, vUV + dir*(2.0/3.0-0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(uTex, vUV - dir*0.5).rgb + texture(uTex, vUV + dir*0.5).rgb);
  float lB = dot(b, l);
  frag = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
}`;
var FS_FALLBACK = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; in vec2 vUV;
out vec4 frag;
uniform vec3 uMatColor;
uniform vec3 uSunDir, uSunColor;
uniform float uSunIntensity;
uniform vec3 uSkyCol, uGroundCol;
void main(){
  vec3 N = length(vNormal) > 1e-6 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
  // uSunDir points TO the sun in every other shader; the negated form
  // lit fallback materials from the opposite side.
  float ndl = max(dot(N, normalize(uSunDir)), 0.0);
  vec3 c = uMatColor * (uSkyCol * 0.55 + uGroundCol * 0.25 + uSunColor * uSunIntensity * ndl * 0.35);
  frag = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2)), 1.0);
}`;
var VS_LINES = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aColor;
uniform mat4 uView, uProj;
out vec4 vColor;
void main(){ vColor = aColor; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
var FS_LINES = `#version 300 es
precision highp float;
in vec4 vColor; out vec4 frag;
void main(){ frag = vColor; }`;

// src/geometry.js
var geometry_exports = {};
__export(geometry_exports, {
  GENERATORS: () => GENERATORS,
  MAX_SKIN_BONES: () => MAX_SKIN_BONES,
  buildLods: () => buildLods,
  capsule: () => capsule,
  computeVertexNormals: () => computeVertexNormals,
  cone: () => cone,
  createGeometry: () => createGeometry,
  cube: () => cube,
  cylinder: () => cylinder,
  decimate: () => decimate,
  edgesFromIndices: () => edgesFromIndices,
  hasSkin: () => hasSkin,
  icosphere: () => icosphere,
  lathe: () => lathe,
  mergeGeos: () => mergeGeos,
  pickLod: () => pickLod,
  plane: () => plane,
  roundedBox: () => roundedBox,
  skinGeometry: () => skinGeometry,
  torus: () => torus,
  torusKnot: () => torusKnot,
  transformGeo: () => transformGeo,
  tube: () => tube,
  tubeGeometry: () => tubeGeometry,
  uvSphere: () => uvSphere,
  withComputedNormals: () => withComputedNormals,
  withFlatNormals: () => withFlatNormals
});
var MAX_SKIN_BONES = 64;
var dim = (v, def) => Math.min(Math.abs(num(v, def)), 1e6);
var coord = (v) => num(v, 0, -1e7, 1e7);
var isSeq = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
var MAX_VERTS = 4e6;
var segInt = (v, def, min, max) => clamp(Math.round(num(v, def)), min, max);
function hasSkin(g) {
  if (!g || !g.positions) return false;
  const need = g.positions.length / 3 * 4;
  return !!g.skinIndices && !!g.skinWeights && g.skinIndices.length >= need && g.skinWeights.length >= need;
}
function geo(positions, normals, uvs, indices, skin = null) {
  const rawCount = isSeq(positions) ? Math.floor(positions.length / 3) : 0;
  const vCount = rawCount > MAX_VERTS ? 0 : rawCount;
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const x = coord(positions[o]), y = coord(positions[o + 1]), z = coord(positions[o + 2]);
    pos[o] = x;
    pos[o + 1] = y;
    pos[o + 2] = z;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (z < z0) z0 = z;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
    if (z > z1) z1 = z;
    let nx = num(normals?.[o]), ny = num(normals?.[o + 1]), nz = num(normals?.[o + 2]);
    const nm = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (!(nm >= 1e-8)) {
      nx = 0;
      ny = 1;
      nz = 0;
    } else {
      const nl = Math.hypot(nx / nm, ny / nm, nz / nm);
      nx = nx / nm / nl;
      ny = ny / nm / nl;
      nz = nz / nm / nl;
    }
    nor[o] = nx;
    nor[o + 1] = ny;
    nor[o + 2] = nz;
    uv[i * 2] = num(uvs?.[i * 2], 0, -1e6, 1e6);
    uv[i * 2 + 1] = num(uvs?.[i * 2 + 1], 0, -1e6, 1e6);
  }
  const srcIdx = indices || [];
  const indexLimit = Math.min(srcIdx.length || 0, MAX_VERTS * 3);
  const validTriangle = (i) => {
    const a = srcIdx[i], b = srcIdx[i + 1], c = srcIdx[i + 2];
    if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c)) return false;
    if (a < 0 || b < 0 || c < 0 || a >= vCount || b >= vCount || c >= vCount) return false;
    if (a === b || b === c || a === c) return false;
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const abx = pos[b * 3] - ax, aby = pos[b * 3 + 1] - ay, abz = pos[b * 3 + 2] - az;
    const acx = pos[c * 3] - ax, acy = pos[c * 3 + 1] - ay, acz = pos[c * 3 + 2] - az;
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    return nx !== 0 || ny !== 0 || nz !== 0;
  };
  let cleanCount = 0;
  for (let i = 0; i + 2 < indexLimit; i += 3) if (validTriangle(i)) cleanCount += 3;
  const idx = vCount > 65535 ? new Uint32Array(cleanCount) : new Uint16Array(cleanCount);
  let write = 0;
  for (let i = 0; i + 2 < indexLimit; i += 3) {
    if (!validTriangle(i)) continue;
    idx[write++] = srcIdx[i];
    idx[write++] = srcIdx[i + 1];
    idx[write++] = srcIdx[i + 2];
  }
  const aabb = vCount ? [[x0, y0, z0], [x1, y1, z1]] : [[0, 0, 0], [0, 0, 0]];
  const out = { positions: pos, normals: nor, uvs: uv, indices: idx, aabb, lods: null };
  if (skin && hasSkin({ positions: pos, skinIndices: skin.skinIndices, skinWeights: skin.skinWeights })) {
    const need = vCount * 4;
    out.skinIndices = Uint16Array.from({ length: need }, (_, i) => clamp(Math.round(num(skin.skinIndices[i])), 0, MAX_SKIN_BONES - 1));
    out.skinWeights = Float32Array.from({ length: need }, (_, i) => {
      const w = skin.skinWeights[i];
      return Number.isFinite(w) && w > 0 ? w : 0;
    });
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const sum = out.skinWeights[o] + out.skinWeights[o + 1] + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (sum > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= sum;
    }
  }
  return out;
}
function createGeometry(positions, normals, uvs, indices, skin = null) {
  return geo(positions, normals, uvs, indices, skin);
}
function computeVertexNormals(positions, indices) {
  const raw = isSeq(positions) ? Math.floor(positions.length / 3) : 0;
  const vCount = raw > MAX_VERTS ? 0 : raw;
  const nor = new Float32Array(vCount * 3);
  const P = positions || [], I = indices || [];
  for (let i = 0; i + 2 < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (![a, b, c].every((v) => Number.isInteger(v) && v >= 0 && v < vCount)) continue;
    const ax = coord(P[a * 3]), ay = coord(P[a * 3 + 1]), az = coord(P[a * 3 + 2]);
    let ux = coord(P[b * 3]) - ax, uy = coord(P[b * 3 + 1]) - ay, uz = coord(P[b * 3 + 2]) - az;
    let vx = coord(P[c * 3]) - ax, vy = coord(P[c * 3 + 1]) - ay, vz = coord(P[c * 3 + 2]) - az;
    const um = Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz), 1e-30);
    const vm = Math.max(Math.abs(vx), Math.abs(vy), Math.abs(vz), 1e-30);
    ux /= um;
    uy /= um;
    uz /= um;
    vx /= vm;
    vy /= vm;
    vz /= vm;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      nor[v * 3] += nx;
      nor[v * 3 + 1] += ny;
      nor[v * 3 + 2] += nz;
    }
  }
  for (let i = 0; i < vCount; i++) {
    const o = i * 3, l = Math.hypot(nor[o], nor[o + 1], nor[o + 2]);
    if (!(l >= 1e-8)) {
      nor[o] = 0;
      nor[o + 1] = 1;
      nor[o + 2] = 0;
    } else {
      nor[o] /= l;
      nor[o + 1] /= l;
      nor[o + 2] /= l;
    }
  }
  return nor;
}
function withComputedNormals(g) {
  if (!g || !g.positions) throw new TypeError("withComputedNormals: geometry with positions is required");
  return geo(
    g.positions,
    computeVertexNormals(g.positions, g.indices),
    g.uvs,
    g.indices,
    hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null
  );
}
function withFlatNormals(g) {
  if (!g || !g.positions) throw new TypeError("withFlatNormals: geometry with positions is required");
  const P = g.positions, N = g.normals || [], U = g.uvs || [], I = g.indices || [];
  const vCount = Math.floor(P.length / 3);
  const skinned = hasSkin(g);
  const positions = [], normals = [], uvs = [], indices = [];
  const skinIndices = skinned ? [] : null, skinWeights = skinned ? [] : null;
  for (let i = 0; i + 2 < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (![a, b, c].every((v) => Number.isInteger(v) && v >= 0 && v < vCount)) continue;
    if (a === b || b === c || a === c) continue;
    const ax = num(P[a * 3]), ay = num(P[a * 3 + 1]), az = num(P[a * 3 + 2]);
    const ux = num(P[b * 3]) - ax, uy = num(P[b * 3 + 1]) - ay, uz = num(P[b * 3 + 2]) - az;
    const vx = num(P[c * 3]) - ax, vy = num(P[c * 3 + 1]) - ay, vz = num(P[c * 3 + 2]) - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-12) {
      nx = num(N[a * 3]) + num(N[b * 3]) + num(N[c * 3]);
      ny = num(N[a * 3 + 1]) + num(N[b * 3 + 1]) + num(N[c * 3 + 1]);
      nz = num(N[a * 3 + 2]) + num(N[b * 3 + 2]) + num(N[c * 3 + 2]);
      const fl = Math.hypot(nx, ny, nz);
      if (fl < 1e-12) {
        nx = 0;
        ny = 1;
        nz = 0;
      } else {
        nx /= fl;
        ny /= fl;
        nz /= fl;
      }
    } else {
      nx /= nl;
      ny /= nl;
      nz /= nl;
    }
    for (const v of [a, b, c]) {
      indices.push(positions.length / 3);
      positions.push(num(P[v * 3]), num(P[v * 3 + 1]), num(P[v * 3 + 2]));
      normals.push(nx, ny, nz);
      uvs.push(num(U[v * 2]), num(U[v * 2 + 1]));
      if (skinned) {
        for (let k = 0; k < 4; k++) {
          skinIndices.push(g.skinIndices[v * 4 + k]);
          skinWeights.push(g.skinWeights[v * 4 + k]);
        }
      }
    }
  }
  return geo(
    positions,
    normals,
    uvs,
    indices,
    skinned ? { skinIndices, skinWeights } : null
  );
}
function skinGeometry(g, skinIndices, skinWeights) {
  if (!g || !g.positions) throw new TypeError("skinGeometry: geometry with positions is required");
  const vCount = Math.floor(g.positions.length / 3);
  const need = vCount * 4;
  const idx = new Uint16Array(need);
  const wgt = new Float32Array(need);
  const si = skinIndices || [], sw = skinWeights || [];
  for (let i = 0; i < need; i++) {
    idx[i] = clamp(Math.round(num(si[i])), 0, MAX_SKIN_BONES - 1);
    const w = sw[i];
    wgt[i] = Number.isFinite(w) && w > 0 ? w : 0;
  }
  return geo(g.positions, g.normals, g.uvs, g.indices, { skinIndices: idx, skinWeights: wgt });
}
function lathe(profile, seg = 32, opts = false) {
  const o = typeof opts === "boolean" ? { closedTop: opts, closedBottom: opts } : opts || {};
  let segments = segInt(seg, 32, 3, 1024);
  const phiStart = num(o.phiStart);
  const phiLength = clamp(Math.abs(num(o.phiLength, Math.PI * 2)), 1e-4, Math.PI * 2);
  let rows = (Array.isArray(profile) ? profile.slice(0, 4096) : []).map((p) => {
    if (Array.isArray(p) || ArrayBuffer.isView(p)) return [Math.min(Math.abs(num(p[0])), 1e6), num(p[1], 0, -1e6, 1e6)];
    if (p && typeof p === "object") return [Math.min(Math.abs(num(p.radius ?? p.x)), 1e6), num(p.y, 0, -1e6, 1e6)];
    return null;
  }).filter(Boolean);
  if (rows.length < 2) rows = [[0.5, -0.5], [0.5, 0.5]];
  segments = Math.max(3, Math.min(segments, Math.floor(2e6 / rows.length) - 1));
  const rowCount = rows.length;
  const vCoord = [0];
  for (let r = 1; r < rowCount; r++) {
    vCoord.push(vCoord[r - 1] + Math.hypot(rows[r][0] - rows[r - 1][0], rows[r][1] - rows[r - 1][1]));
  }
  const totalV = vCoord[rowCount - 1] || 1;
  const positions = [], normals = [], uvs = [], indices = [];
  for (let r = 0; r < rowCount; r++) {
    const [rad, y] = rows[r];
    const p0 = rows[Math.max(0, r - 1)], p1 = rows[Math.min(rowCount - 1, r + 1)];
    const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
    const nl = Math.hypot(dr, dy);
    const nr = nl < 1e-8 ? 1 : dy / nl, ny = nl < 1e-8 ? 0 : -dr / nl;
    for (let s = 0; s <= segments; s++) {
      const a = phiStart + s / segments * phiLength;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(ca * rad, y, sa * rad);
      normals.push(ca * nr, ny, sa * nr);
      uvs.push(s / segments, vCoord[r] / totalV);
    }
  }
  for (let r = 0; r < rowCount - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s, b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const cap = (row, up) => {
    const base = positions.length / 3;
    positions.push(0, rows[row][1], 0);
    normals.push(0, up ? 1 : -1, 0);
    uvs.push(0.5, up ? 1 : 0);
    for (let s = 0; s < segments; s++) {
      const a = row * (segments + 1) + s;
      if (up) indices.push(base, a + 1, a);
      else indices.push(base, a, a + 1);
    }
  };
  if (o.closedBottom) cap(0, false);
  if (o.closedTop) cap(rowCount - 1, true);
  return geo(positions, normals, uvs, indices);
}
function cube(sx = 1, sy = 1, sz = 1) {
  const x = dim(sx, 1) / 2, y = dim(sy, 1) / 2, z = dim(sz, 1) / 2;
  const P = [
    -x,
    -y,
    z,
    x,
    -y,
    z,
    x,
    y,
    z,
    -x,
    y,
    z,
    // front
    -x,
    -y,
    -z,
    -x,
    y,
    -z,
    x,
    y,
    -z,
    x,
    -y,
    -z,
    // back
    -x,
    y,
    -z,
    -x,
    y,
    z,
    x,
    y,
    z,
    x,
    y,
    -z,
    // top
    -x,
    -y,
    -z,
    x,
    -y,
    -z,
    x,
    -y,
    z,
    -x,
    -y,
    z,
    // bottom
    x,
    -y,
    -z,
    x,
    y,
    -z,
    x,
    y,
    z,
    x,
    -y,
    z,
    // right
    -x,
    -y,
    -z,
    -x,
    -y,
    z,
    -x,
    y,
    z,
    -x,
    y,
    -z
    // left
  ];
  const N = [
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0
  ];
  const UV = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const I = [];
  for (let f = 0; f < 6; f++) {
    const b = f * 4;
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return geo(P, N, UV, I);
}
function roundedBox(sx = 1, sy = 1, sz = 1, radius = 0.15, segments = 5) {
  const half = [dim(sx, 1) / 2, dim(sy, 1) / 2, dim(sz, 1) / 2];
  const r = clamp(dim(radius, 0.15), 0, Math.min(...half));
  if (r < 1e-6) return cube(sx, sy, sz);
  const seg = segInt(segments, 5, 1, 32);
  const inner = half.map((h) => h - r);
  const faces = [
    [2, 1, 0, 1, 1, 1],
    [2, -1, 0, -1, 1, 1],
    [0, 1, 2, -1, 1, 1],
    [0, -1, 2, 1, 1, 1],
    [1, 1, 0, 1, 2, -1],
    [1, -1, 0, 1, 2, 1]
  ];
  const positions = [], normals = [], uvs = [], indices = [];
  for (const [na, ns, ua, us, va, vs] of faces) {
    const base = positions.length / 3;
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const p = [0, 0, 0];
      p[na] = ns * half[na];
      p[ua] = us * (i / seg * 2 - 1) * half[ua];
      p[va] = vs * (j / seg * 2 - 1) * half[va];
      const c = p.map((v, axis) => clamp(v, -inner[axis], inner[axis]));
      const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      const l = Math.hypot(...d);
      const n2 = l < 1e-8 ? [0, 0, 0].map((_, axis) => axis === na ? ns : 0) : d.map((v) => v / l);
      positions.push(c[0] + n2[0] * r, c[1] + n2[1] * r, c[2] + n2[2] * r);
      normals.push(...n2);
      uvs.push(i / seg, j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1;
      indices.push(a, b, c, b, c + 1, c);
    }
  }
  return geo(positions, normals, uvs, indices);
}
function plane(w = 1, d = 1, segX = 1, segZ = segX) {
  const width = dim(w, 1), depth = dim(d, 1);
  const sx = segInt(segX, 1, 1, 256), sz = segInt(segZ, sx, 1, 256);
  const positions = [], normals = [], uvs = [], indices = [];
  for (let z = 0; z <= sz; z++) for (let x = 0; x <= sx; x++) {
    positions.push((x / sx - 0.5) * width, 0, (z / sz - 0.5) * depth);
    normals.push(0, 1, 0);
    uvs.push(x / sx, z / sz);
  }
  for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const a = z * (sx + 1) + x, b = a + sx + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return geo(positions, normals, uvs, indices);
}
function uvSphere(r = 0.5, seg = 32, rings = 20) {
  const radius = dim(r, 0.5);
  const ringCount = segInt(rings, 20, 2, 256);
  const profile = [];
  for (let i = 0; i <= ringCount; i++) {
    const t = i / ringCount;
    profile.push([Math.max(1e-4, Math.sin(t * Math.PI) * radius), -Math.cos(t * Math.PI) * radius]);
  }
  return lathe(profile, seg, { closedTop: true, closedBottom: true });
}
function icosphere(r = 0.5, sub = 2) {
  const radius = dim(r, 0.5);
  const subdiv = segInt(sub, 2, 0, 7);
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1]
  ].map((v) => {
    const l = Math.hypot(...v);
    return [v[0] / l * radius, v[1] / l * radius, v[2] / l * radius];
  });
  let faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
  ];
  for (let s = 0; s < subdiv; s++) {
    const cache = /* @__PURE__ */ new Map();
    const mid = (a, b) => {
      const key = a < b ? a * 2097152 + b : b * 2097152 + a;
      const hit = cache.get(key);
      if (hit !== void 0) return hit;
      const va = verts[a], vb = verts[b];
      const m = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2];
      const l = Math.hypot(...m) || 1;
      verts.push([m[0] / l * radius, m[1] / l * radius, m[2] / l * radius]);
      cache.set(key, verts.length - 1);
      return verts.length - 1;
    };
    const next = [];
    for (const [a, b, c] of faces) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const positions = [], normals = [], uvs = [], indices = [];
  for (const v of verts) {
    positions.push(...v);
    const l = Math.hypot(...v) || 1;
    normals.push(v[0] / l, v[1] / l, v[2] / l);
    uvs.push(
      0.5 + Math.atan2(v[2], v[0]) / (Math.PI * 2),
      0.5 - Math.asin(clamp(v[1] / l, -1, 1)) / Math.PI
    );
  }
  for (const f of faces) indices.push(...f);
  return geo(positions, normals, uvs, indices);
}
function cylinder(r = 0.5, h = 1, seg = 24, caps = true) {
  const radius = dim(r, 0.5), height = dim(h, 1);
  const o = typeof caps === "boolean" ? { top: caps, bottom: caps } : caps || {};
  const radiusTop = o.radiusTop === void 0 ? radius : dim(o.radiusTop, radius);
  return lathe(
    [[radius, -height / 2], [radiusTop, height / 2]],
    seg,
    { closedTop: o.top !== false, closedBottom: o.bottom !== false }
  );
}
function cone(r = 0.5, h = 1, seg = 24, capped = true) {
  const radius = dim(r, 0.5), height = dim(h, 1);
  return lathe(
    [[radius, -height / 2], [1e-3, height / 2]],
    seg,
    { closedTop: true, closedBottom: capped !== false }
  );
}
function torus(R = 0.5, r = 0.2, seg = 32, tubeSeg = 16) {
  const ringR = dim(R, 0.5), tubeR = dim(r, 0.2);
  const segments = segInt(seg, 32, 3, 512), tubeSegments = segInt(tubeSeg, 16, 3, 256);
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= tubeSegments; j++) {
      const v = j / tubeSegments * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const ring = ringR + tubeR * cv;
      positions.push(ring * cu, tubeR * sv, ring * su);
      normals.push(cv * cu, sv, cv * su);
      uvs.push(i / segments, j / tubeSegments);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < tubeSegments; j++) {
    const a = i * (tubeSegments + 1) + j, b = a + tubeSegments + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return geo(positions, normals, uvs, indices);
}
var sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function norm3(a, fallback = [0, 0, 1]) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-8 ? [...fallback] : [a[0] / l, a[1] / l, a[2] / l];
}
function anyPerp(t) {
  const axis = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return norm3(cross3(axis, t), [1, 0, 0]);
}
function rotateAround(v, axis, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const k = cross3(axis, v), d = dot3(axis, v) * (1 - c);
  return [
    v[0] * c + k[0] * s + axis[0] * d,
    v[1] * c + k[1] * s + axis[1] * d,
    v[2] * c + k[2] * s + axis[2] * d
  ];
}
function tube(path, radius = 0.1, tubularSegments = 64, radialSegments = 12, closed = false) {
  const o = radius && typeof radius === "object" ? radius : {};
  const radiusFn = typeof (o.radius ?? radius) === "function" ? o.radius ?? radius : null;
  const baseRadius = dim(o.radius ?? radius, 0.1);
  const tubular = segInt(o.tubularSegments ?? tubularSegments, 64, 1, 1024);
  const radial = segInt(o.radialSegments ?? radialSegments, 12, 3, 128);
  const isClosed = !!(o.closed ?? closed);
  const capStart = !isClosed && o.capStart !== false;
  const capEnd = !isClosed && o.capEnd !== false;
  let centers;
  if (typeof path === "function") {
    centers = [];
    for (let i = 0; i <= tubular; i++) centers.push(vec3(path(i / tubular)));
  } else if (Array.isArray(path) && path.length) {
    centers = o.curve === "polyline" ? resamplePolyline(path, tubular, isClosed) : Array.from({ length: tubular + 1 }, (_, i) => catmullRomPoint(path, i / tubular, { closed: isClosed, tension: o.tension ?? 0.5 }));
  } else {
    centers = [[0, -0.5, 0], [0, 0.5, 0]];
    centers = resamplePolyline(centers, tubular, false);
  }
  if (isClosed) centers[tubular] = [...centers[0]];
  const tangents = centers.map((_, i) => {
    let a, b;
    if (isClosed) {
      a = centers[(i - 1 + tubular) % tubular];
      b = centers[(i + 1) % tubular];
      if (i === tubular) {
        a = centers[tubular - 1];
        b = centers[1 % tubular];
      }
    } else {
      a = centers[Math.max(0, i - 1)];
      b = centers[Math.min(tubular, i + 1)];
    }
    const d = sub3(b, a);
    return Math.hypot(...d) < 1e-8 ? null : norm3(d);
  });
  let lastTangent = tangents.find(Boolean) || [0, 1, 0];
  for (let i = 0; i < tangents.length; i++) {
    if (tangents[i]) lastTangent = tangents[i];
    else tangents[i] = lastTangent;
  }
  const frameNormals = [anyPerp(tangents[0])];
  for (let i = 1; i <= tubular; i++) {
    const t = tangents[i], prev = frameNormals[i - 1];
    const projected = sub3(prev, t.map((c) => c * dot3(prev, t)));
    frameNormals.push(Math.hypot(...projected) < 1e-6 ? anyPerp(t) : norm3(projected));
  }
  if (isClosed && tubular > 1) {
    const t0 = tangents[0], n0 = frameNormals[0], nEnd = frameNormals[tubular];
    const angle = Math.atan2(dot3(cross3(nEnd, n0), t0), clamp(dot3(nEnd, n0), -1, 1));
    if (Math.abs(angle) > 1e-8) {
      for (let i = 1; i <= tubular; i++) {
        frameNormals[i] = rotateAround(frameNormals[i], tangents[i], angle * (i / tubular));
      }
    }
  }
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const r = radiusFn ? dim(radiusFn(t), baseRadius) : baseRadius;
    const n2 = frameNormals[i], b = cross3(tangents[i], n2), c = centers[i];
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dir = [n2[0] * ca + b[0] * sa, n2[1] * ca + b[1] * sa, n2[2] * ca + b[2] * sa];
      positions.push(c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r);
      normals.push(...dir);
      uvs.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const cap = (ring, tangent, flip) => {
    const base = positions.length / 3;
    positions.push(...centers[ring]);
    normals.push(tangent[0] * flip, tangent[1] * flip, tangent[2] * flip);
    uvs.push(0.5, 0.5);
    const ringBase = ring * (radial + 1);
    for (let j = 0; j < radial; j++) {
      if (flip < 0) indices.push(base, ringBase + j + 1, ringBase + j);
      else indices.push(base, ringBase + j, ringBase + j + 1);
    }
  };
  if (capStart) cap(0, tangents[0], -1);
  if (capEnd) cap(tubular, tangents[tubular], 1);
  return geo(positions, normals, uvs, indices);
}
var tubeGeometry = tube;
function torusKnot(R = 0.5, r = 0.15, seg = 128, tubeSeg = 16, p = 2, q = 3) {
  const ringR = dim(R, 0.5), tubeR = dim(r, 0.15);
  const pp = segInt(p, 2, 1, 32), qq = segInt(q, 3, 1, 32);
  const curve2 = (t) => {
    const phi = t * Math.PI * 2;
    const ring = ringR + 0.35 * Math.cos(qq * phi);
    return [ring * Math.cos(pp * phi), 0.35 * Math.sin(qq * phi), ring * Math.sin(pp * phi)];
  };
  return tube(curve2, tubeR, segInt(seg, 128, 8, 1024), segInt(tubeSeg, 16, 3, 128), true);
}
function capsule(r = 0.35, h = 1, seg = 24, capRings = 6) {
  const radius = dim(r, 0.35), height = dim(h, 1);
  const rings = segInt(capRings, 6, 1, 64);
  const profile = [];
  for (let i = 0; i <= rings; i++) {
    const a = -Math.PI / 2 + i / rings * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * radius), -height / 2 + Math.sin(a) * radius]);
  }
  for (let i = 0; i <= rings; i++) {
    const a = i / rings * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * radius), height / 2 + Math.sin(a) * radius]);
  }
  return lathe(profile, seg, { closedTop: true, closedBottom: true });
}
var GENERATORS = {
  Cube: () => cube(1, 1, 1),
  Box: () => cube(1, 1, 1),
  RoundedBox: () => roundedBox(1, 1, 1, 0.18, 5),
  Plane: () => plane(1, 1, 1),
  Sphere: () => uvSphere(0.5, 32, 20),
  Icosphere: () => icosphere(0.5, 2),
  Cylinder: () => cylinder(0.5, 1, 24),
  Cone: () => cone(0.5, 1, 24),
  Torus: () => torus(0.5, 0.18, 32, 16),
  TorusKnot: () => torusKnot(0.42, 0.13, 128, 16),
  Capsule: () => capsule(0.3, 0.7, 24, 6),
  Tube: () => tube(
    [[-0.6, -0.4, 0], [-0.2, 0.35, 0.25], [0.25, -0.3, -0.2], [0.6, 0.4, 0]],
    { radius: 0.12, tubularSegments: 64, radialSegments: 12 }
  ),
  Lathe: () => lathe(
    [[0.28, -0.5], [0.42, -0.32], [0.46, -0.05], [0.3, 0.25], [0.2, 0.42], [0.26, 0.5]],
    32,
    { closedBottom: true }
  )
};
function decimate(g, segments = 24) {
  if (!g || !g.positions || !g.indices) return null;
  const segs = segInt(segments, 24, 1, 256);
  const lo = g.aabb?.[0] ? vec3(g.aabb[0]) : [0, 0, 0];
  const hi = g.aabb?.[1] ? vec3(g.aabb[1]) : [0, 0, 0];
  const sx = Math.max(hi[0] - lo[0], 1e-5), sy = Math.max(hi[1] - lo[1], 1e-5), sz = Math.max(hi[2] - lo[2], 1e-5);
  const cell = Math.max(sx, sy, sz) / segs;
  const base = segs + 1;
  const map = /* @__PURE__ */ new Map();
  const positions = [], normals = [], uvs = [], counts = [];
  const skinned = hasSkin(g);
  const skinIndices = [], skinWeights = [];
  const vCount = Math.floor(g.positions.length / 3);
  const remap2 = new Int32Array(vCount).fill(-1);
  const P = g.positions, N = g.normals || [], U = g.uvs || [];
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const px = num(P[o]), py = num(P[o + 1]), pz = num(P[o + 2]);
    const cx = clamp(Math.floor((px - lo[0]) / cell), 0, segs);
    const cy = clamp(Math.floor((py - lo[1]) / cell), 0, segs);
    const cz = clamp(Math.floor((pz - lo[2]) / cell), 0, segs);
    const key = cx + cy * base + cz * base * base;
    let id = map.get(key);
    if (id === void 0) {
      id = counts.length;
      map.set(key, id);
      positions.push(px, py, pz);
      normals.push(num(N[o]), num(N[o + 1]), num(N[o + 2]));
      uvs.push(num(U[i * 2]), num(U[i * 2 + 1]));
      counts.push(1);
      if (skinned) {
        const so = i * 4;
        for (let k = 0; k < 4; k++) {
          skinIndices.push(g.skinIndices[so + k]);
          skinWeights.push(g.skinWeights[so + k]);
        }
      }
    } else {
      const j = id * 3;
      positions[j] += px;
      positions[j + 1] += py;
      positions[j + 2] += pz;
      normals[j] += num(N[o]);
      normals[j + 1] += num(N[o + 1]);
      normals[j + 2] += num(N[o + 2]);
      uvs[id * 2] += num(U[i * 2]);
      uvs[id * 2 + 1] += num(U[i * 2 + 1]);
      counts[id]++;
    }
    remap2[i] = id;
  }
  for (let i = 0; i < counts.length; i++) {
    const inv = 1 / counts[i], j = i * 3;
    positions[j] *= inv;
    positions[j + 1] *= inv;
    positions[j + 2] *= inv;
    uvs[i * 2] *= inv;
    uvs[i * 2 + 1] *= inv;
    const l = Math.hypot(normals[j], normals[j + 1], normals[j + 2]) || 1;
    normals[j] /= l;
    normals[j + 1] /= l;
    normals[j + 2] /= l;
  }
  const indices = [];
  for (let i = 0; i + 2 < g.indices.length; i += 3) {
    const a = remap2[g.indices[i]], b = remap2[g.indices[i + 1]], c = remap2[g.indices[i + 2]];
    if (a === void 0 || b === void 0 || c === void 0) continue;
    if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    indices.push(a, b, c);
  }
  if (indices.length < 12) return null;
  return geo(positions, normals, uvs, indices, skinned ? { skinIndices, skinWeights } : null);
}
function buildLods(g, levels = 4) {
  if (!g || !g.positions) return [];
  if (g.lods) return g.lods;
  const count = segInt(levels, 4, 0, 5);
  const segs = [64, 32, 16, 8, 4].slice(0, count);
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const d = decimate(g, segs[i]);
    if (!d) break;
    out.push(d);
    if (d.indices.length <= g.indices.length * 0.06) break;
  }
  try {
    g.lods = out;
  } catch {
  }
  return out;
}
function pickLod(geoData, worldRadius, distance, maxScreenRatio = 0.28) {
  const lods = geoData?.lods;
  if (!lods || !lods.length) return null;
  const radius = Math.abs(num(worldRadius));
  const dist = Math.abs(num(distance, Infinity));
  const ratio = clamp(num(maxScreenRatio, 0.28), 0.01, 10);
  const proj = radius / Math.max(dist, 1e-3) / 0.9;
  if (proj > ratio) return null;
  const t = clamp(proj / ratio, 0, 1);
  const idx = Math.min(lods.length - 1, Math.floor((1 - t) * lods.length));
  return lods[idx];
}
function mergeGeos(list) {
  const parts = (Array.isArray(list) ? list : []).filter((g) => g && isSeq(g.positions) && g.positions.length / 3 <= MAX_VERTS);
  let vCount = 0, iCount = 0;
  const kept = [];
  for (const g of parts) {
    const vc = Math.floor(g.positions.length / 3);
    if (vCount + vc > MAX_VERTS) break;
    kept.push(g);
    vCount += vc;
    iCount += Math.floor((isSeq(g.indices) ? g.indices.length : 0) / 3) * 3;
  }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  const anySkin = kept.some(hasSkin);
  const skinIndices = anySkin ? new Uint16Array(vCount * 4) : null;
  const skinWeights = anySkin ? new Float32Array(vCount * 4) : null;
  let vo = 0, io = 0;
  for (const g of kept) {
    const vc = Math.floor(g.positions.length / 3);
    pos.set(Array.from({ length: vc * 3 }, (_, i) => num(g.positions[i])), vo * 3);
    if (isSeq(g.normals)) nor.set(Array.from({ length: vc * 3 }, (_, i) => num(g.normals[i])), vo * 3);
    if (isSeq(g.uvs)) uv.set(Array.from({ length: vc * 2 }, (_, i) => num(g.uvs[i])), vo * 2);
    if (anySkin && hasSkin(g)) {
      const need = vc * 4;
      skinIndices.set(Array.from({ length: need }, (_, i) => clamp(Math.round(num(g.skinIndices[i])), 0, 63)), vo * 4);
      skinWeights.set(Array.from({ length: need }, (_, i) => Math.max(0, num(g.skinWeights[i]))), vo * 4);
    }
    const gi = isSeq(g.indices) ? g.indices : [];
    for (let i = 0; i + 2 < gi.length; i += 3) {
      idx[io++] = gi[i] + vo;
      idx[io++] = gi[i + 1] + vo;
      idx[io++] = gi[i + 2] + vo;
    }
    vo += vc;
  }
  return geo(pos, nor, uv, idx, anySkin ? { skinIndices, skinWeights } : null);
}
function transformGeo(g, m) {
  if (!g || !g.positions) throw new TypeError("transformGeo: geometry with positions is required");
  const mat = m && typeof m.length === "number" && m.length >= 16 && Array.from({ length: 16 }, (_, i) => m[i]).every(Number.isFinite) ? m : m4.identity(M4());
  const vCount = Math.floor(g.positions.length / 3);
  const p = new Float32Array(vCount * 3);
  const n2 = new Float32Array(vCount * 3);
  const nm = m4.transpose(M4(), m4.invert(M4(), mat));
  const P = g.positions, N = g.normals || [];
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const x = num(P[o]), y = num(P[o + 1]), z = num(P[o + 2]);
    let w = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
    if (Math.abs(w) < 1e-8) w = 1;
    p[o] = (mat[0] * x + mat[4] * y + mat[8] * z + mat[12]) / w;
    p[o + 1] = (mat[1] * x + mat[5] * y + mat[9] * z + mat[13]) / w;
    p[o + 2] = (mat[2] * x + mat[6] * y + mat[10] * z + mat[14]) / w;
    const nx = num(N[o]), ny = num(N[o + 1]), nz = num(N[o + 2]);
    n2[o] = nm[0] * nx + nm[4] * ny + nm[8] * nz;
    n2[o + 1] = nm[1] * nx + nm[5] * ny + nm[9] * nz;
    n2[o + 2] = nm[2] * nx + nm[6] * ny + nm[10] * nz;
  }
  let indices = g.indices;
  const det = mat[0] * (mat[5] * mat[10] - mat[6] * mat[9]) - mat[4] * (mat[1] * mat[10] - mat[2] * mat[9]) + mat[8] * (mat[1] * mat[6] - mat[2] * mat[5]);
  if (det < 0 && indices) {
    indices = Array.from(indices);
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }
  return geo(p, n2, g.uvs, indices, hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null);
}
function edgesFromIndices(indices) {
  const set = /* @__PURE__ */ new Set();
  const out = [];
  const I = indices || [];
  const push = (x, y) => {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x === y) return;
    const lo = Math.min(x, y), hi = Math.max(x, y);
    const k = hi < 2097152 ? lo * 4294967296 + hi : `${lo},${hi}`;
    if (!set.has(k)) {
      set.add(k);
      out.push(x, y);
    }
  };
  for (let i = 0; i + 2 < I.length; i += 3) {
    push(I[i], I[i + 1]);
    push(I[i + 1], I[i + 2]);
    push(I[i + 2], I[i]);
  }
  return new Uint32Array(out);
}

// src/materials.js
var KEYMAP = {
  // core / legacy aliases
  metalness: "metallic",
  metalnessmap: "metallicMap",
  metallicmap: "metallicMap",
  roughnessmap: "roughnessMap",
  metallicroughnessmap: "metallicRoughnessMap",
  metalroughmap: "metallicRoughnessMap",
  emissivemap: "emissiveMap",
  emissionmap: "emissiveMap",
  occlusionmap: "occlusionMap",
  aomap: "occlusionMap",
  aomapintensity: "occlusionStrength",
  occlusionstrength: "occlusionStrength",
  emissivei: "emissiveIntensity",
  emissiveintensity: "emissiveIntensity",
  colorhex: "color",
  map: "tex",
  texture: "tex",
  normalmap: "normalMap",
  bumpmap: "normalMap",
  flatshading: "flat",
  // Principled-style names
  basecolor: "color",
  alpha: "opacity",
  emission: "emissive",
  emissioncolor: "emissive",
  emissionstrength: "emissiveIntensity",
  emissionintensity: "emissiveIntensity",
  specular: "specular",
  specularlevel: "specular",
  speculariorlevel: "specular",
  specularintensity: "specular",
  ior: "ior",
  transmission: "transmission",
  transmissionweight: "transmission",
  coat: "clearcoat",
  coatweight: "clearcoat",
  clearcoat: "clearcoat",
  coatroughness: "clearcoatRoughness",
  clearcoatroughness: "clearcoatRoughness",
  sheen: "sheen",
  sheenweight: "sheen",
  sheenroughness: "sheenRoughness",
  sheencolor: "sheenColor",
  subsurface: "subsurface",
  subsurfaceweight: "subsurface",
  subsurfacecolor: "subsurfaceColor",
  subsurfaceradius: "subsurfaceRadius",
  anisotropy: "anisotropy",
  anisotropic: "anisotropy",
  normalscale: "normalScale",
  normalstrength: "normalScale",
  procedural: "procedural",
  proc: "procedural"
};
function canonicalKey(key) {
  if (typeof key !== "string") return key;
  const norm2 = key.toLowerCase().replace(/[\s_-]+/g, "");
  return Object.hasOwn(KEYMAP, norm2) ? KEYMAP[norm2] : key;
}
var warned = /* @__PURE__ */ new Set();
function tip(msg) {
  if (warned.has(msg)) return;
  if (warned.size >= 256) warned.clear();
  warned.add(msg);
  console.info(`Four.js Tip: ${msg}`);
}
var PROC_TYPES = { none: 0, noise: 1, voronoi: 2, ramp: 3, checker: 4, brick: 5 };
function normalizeProcedural(spec, baseColor = [0.8, 0.8, 0.82]) {
  if (!spec) return null;
  const o = typeof spec === "string" ? { type: spec } : spec;
  if (typeof o !== "object") return null;
  const type = (typeof o.type === "string" ? o.type : "noise").toLowerCase();
  if (!Object.hasOwn(PROC_TYPES, type) || type === "none") {
    tip(`Unknown procedural type "${type}" \u2014 use noise, voronoi, ramp, checker or brick.`);
    return null;
  }
  const base = colorToRGB(baseColor, [0.8, 0.8, 0.82]);
  const colors = Array.isArray(o.colors) ? o.colors : null;
  const colorA = colorToRGB(o.colorA ?? colors?.[0], base.map((c) => c * 0.55));
  const colorB = colorToRGB(o.colorB ?? colors?.[1], base.map((c) => clamp(c * 1.3, 0, 1)));
  return {
    type,
    scale: num(o.scale, type === "checker" || type === "brick" ? 8 : 2.5, 0.01, 512),
    strength: num(o.strength, 1, 0, 1),
    detail: num(o.detail, 3, 1, 5),
    seed: num(o.seed, 0, -1e3, 1e3),
    contrast: num(o.contrast, 1, 0.1, 4),
    // Extra shader controls (uProcFlat/uProcWave/uProcHorizon): flat
    // shading, animated water normals, ground-plane horizon haze.
    flat: num(o.flat, 0, 0, 1),
    wave: num(o.wave, 0, 0, 2),
    horizon: num(o.horizon, 0, 0, 1),
    colorA,
    colorB,
    colors: [colorA, colorB]
  };
}
function materialUsesExtended(mat) {
  if (!mat) return false;
  return !!mat.procedural || num(mat.clearcoat, 0) > 1e-3 || num(mat.sheen, 0) > 1e-3 || num(mat.subsurface, 0) > 1e-3 || num(mat.transmission, 0) > 1e-3 || num(mat.anisotropy, 0) > 1e-3 || Math.abs(num(mat.specular, 0.5) - 0.5) > 1e-3 || Math.abs(num(mat.ior, 1.5) - 1.5) > 1e-3 || num(mat.opacity, 1) < 0.999;
}
var asProps = (props) => props && typeof props === "object" && !Array.isArray(props) ? props : {};
var Material = class {
  constructor(props = {}) {
    props = asProps(props);
    this.color = [0.8, 0.8, 0.82];
    this.metallic = 0;
    this.roughness = 0.55;
    this.emissive = [0, 0, 0];
    this.emissiveIntensity = 1;
    this.opacity = 1;
    this.transparent = false;
    this.flat = false;
    this.unlit = false;
    this.side = "front";
    this.tex = null;
    this.normalMap = null;
    this.normalScale = 1;
    this.texEnabled = false;
    this.metallicRoughnessMap = null;
    this.metallicMap = null;
    this.roughnessMap = null;
    this.emissiveMap = null;
    this.occlusionMap = null;
    this.occlusionStrength = 1;
    this.specular = 0.5;
    this.ior = 1.5;
    this.transmission = 0;
    this.clearcoat = 0;
    this.clearcoatRoughness = 0.03;
    this.sheen = 0;
    this.sheenRoughness = 0.5;
    this.sheenColor = [1, 1, 1];
    this.subsurface = 0;
    this.subsurfaceColor = [1, 0.35, 0.2];
    this.subsurfaceRadius = 1;
    this.anisotropy = 0;
    this.procedural = null;
    this.name = props.name != null ? String(props.name) : "Material";
    this._version = 0;
    this.set(props);
  }
  set(props = {}) {
    props = asProps(props);
    const entries = Object.entries(props);
    entries.sort(([a], [b]) => (canonicalKey(a) === "color" ? -1 : 0) - (canonicalKey(b) === "color" ? -1 : 0));
    for (const [key, v] of entries) assign(this, canonicalKey(key), v);
    this._version++;
    return this;
  }
  clone() {
    return material({ ...this });
  }
  dispose() {
    if (this.tex && this.tex.dispose) this.tex.dispose();
    if (this.normalMap && this.normalMap.dispose) this.normalMap.dispose();
    if (this.metallicRoughnessMap && this.metallicRoughnessMap.dispose) this.metallicRoughnessMap.dispose();
    if (this.metallicMap && this.metallicMap.dispose) this.metallicMap.dispose();
    if (this.roughnessMap && this.roughnessMap.dispose) this.roughnessMap.dispose();
    if (this.emissiveMap && this.emissiveMap.dispose) this.emissiveMap.dispose();
    if (this.occlusionMap && this.occlusionMap.dispose) this.occlusionMap.dispose();
    this.tex = null;
    this.normalMap = null;
    this.metallicRoughnessMap = null;
    this.metallicMap = null;
    this.roughnessMap = null;
    this.emissiveMap = null;
    this.occlusionMap = null;
  }
};
function assign(target, key, value) {
  if (key === "__proto__" || key === "constructor" || key === "prototype") return;
  switch (key) {
    case "color":
      target.color = colorToRGB(value, target.color);
      break;
    case "emissive":
      target.emissive = colorToRGB(value, [0, 0, 0]);
      break;
    case "sheenColor":
      target.sheenColor = colorToRGB(value, target.sheenColor);
      break;
    case "subsurfaceColor":
      target.subsurfaceColor = colorToRGB(value, target.subsurfaceColor);
      break;
    case "metallic":
      target.metallic = num(value, target.metallic, 0, 1);
      break;
    case "roughness":
      target.roughness = num(value, target.roughness, 0.02, 1);
      break;
    case "emissiveIntensity":
      target.emissiveIntensity = num(value, target.emissiveIntensity, 0, 64);
      break;
    case "opacity":
      target.opacity = num(value, target.opacity, 0, 1);
      target.transparent = target.opacity < 0.999 || target.transmission > 0.02;
      break;
    case "normalScale":
      target.normalScale = num(value, target.normalScale, 0, 8);
      break;
    case "occlusionStrength":
      target.occlusionStrength = num(value, target.occlusionStrength, 0, 1);
      break;
    case "specular":
      target.specular = num(value, target.specular, 0, 1);
      break;
    case "ior":
      target.ior = num(value, target.ior, 1, 2.5);
      break;
    case "transmission":
      target.transmission = num(value, target.transmission, 0, 1);
      target.transparent = target.transmission > 0.02 || target.opacity < 0.999;
      break;
    case "clearcoat":
      target.clearcoat = num(value, target.clearcoat, 0, 1);
      break;
    case "clearcoatRoughness":
      target.clearcoatRoughness = num(value, target.clearcoatRoughness, 0.02, 1);
      break;
    case "sheen":
      target.sheen = num(value, target.sheen, 0, 1);
      break;
    case "sheenRoughness":
      target.sheenRoughness = num(value, target.sheenRoughness, 0.02, 1);
      break;
    case "subsurface":
      target.subsurface = num(value, target.subsurface, 0, 1);
      break;
    case "subsurfaceRadius":
      target.subsurfaceRadius = num(value, target.subsurfaceRadius, 0, 10);
      break;
    case "anisotropy":
      target.anisotropy = num(value, target.anisotropy, 0, 1);
      break;
    case "procedural":
      target.procedural = normalizeProcedural(value, target.color);
      break;
    case "name":
      target.name = typeof value === "string" ? value.slice(0, 200) : "Material";
      break;
    case "side":
      target.side = value === 2 || value === "double" || value === "both" ? "double" : "front";
      break;
    case "flat":
    case "unlit":
    case "transparent":
      target[key] = !!value;
      break;
    case "tex":
    case "normalMap":
    case "metallicRoughnessMap":
    case "metallicMap":
    case "roughnessMap":
    case "emissiveMap":
    case "occlusionMap":
      target[key] = value || null;
      if (key === "tex") target.texEnabled = !!value;
      break;
    default:
      if (!["set", "clone", "dispose", "__proto__", "constructor", "prototype"].includes(key)) {
        target[key] = value;
      }
  }
  target._version = (target._version || 0) + 1;
}
var GUARD = {
  get(target, key) {
    if (typeof key === "string" && !(key in target)) {
      const k = canonicalKey(key);
      if (k !== key && k in target) {
        tip(`Use \`${k}\` instead of \`${key}\` (auto-mapped).`);
        return target[k];
      }
    }
    return target[key];
  },
  set(target, key, value) {
    let k = key;
    if (typeof key === "string" && !(key in target)) {
      const c = canonicalKey(key);
      if (c !== key) {
        tip(`Use \`${c}\` instead of \`${key}\` (auto-mapped).`);
        k = c;
      }
    }
    assign(target, k, value);
    return true;
  }
};
function material(props) {
  if (props && props.__fourMaterial && props instanceof Material) return props;
  const m = new Material(props);
  const p = new Proxy(m, GUARD);
  p.__fourMaterial = true;
  return p;
}
function principled(props = {}) {
  return material(props);
}
function fallbackTexture(kind = "missing") {
  const c = typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!c) return null;
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#222";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#e91e8c";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (x + y & 1) ctx.fillRect(x * 8, y * 8, 8, 8);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText(kind === "missing" ? "NO TEX" : "FOUR.JS", 32, 36);
  return c;
}
var Texture = class _Texture {
  constructor(src, opts = {}) {
    opts = asProps(opts);
    this.src = src;
    this.wrap = opts.wrap || "repeat";
    this.filter = opts.filter || "linear";
    this.image = null;
    this.pixels = null;
    this.ready = false;
    this.version = 0;
    this.onerror = null;
    this._img = null;
    this.colorSpace = opts.colorSpace || opts.encoding || "srgb";
    if (typeof src === "string" && typeof Image !== "undefined") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.image = img;
        this.ready = true;
        this.version++;
      };
      img.onerror = () => {
        console.warn(`Four.js: texture failed to load (${src}) \u2014 using clean placeholder.`);
        this.image = fallbackTexture("missing");
        this.ready = true;
        this.version++;
        if (this.onerror) this.onerror();
      };
      img.src = src;
      this._img = img;
    } else if (src && src.data && src.width && src.height) {
      this.pixels = { width: src.width, height: src.height, data: src.data };
      this.image = { width: src.width, height: src.height, data: src.data };
      this.ready = true;
      this.version++;
    } else if (src) {
      this.image = src;
      this.ready = true;
      this.version++;
    }
  }
  /** Build a texture from raw RGBA pixels. */
  static fromPixels(width, height, data, opts = {}) {
    return new _Texture({ width, height, data }, opts);
  }
  dispose() {
    this._img = null;
    this.image = null;
    this.pixels = null;
    this.ready = false;
  }
};
function presetOpts(arg, colorKey = "color") {
  if (arg == null) return {};
  if (Array.isArray(arg) || typeof arg === "number" || typeof arg === "string") return { [colorKey]: arg };
  return arg;
}
function tintOf(color, scale) {
  const c = colorToRGB(color, [0.1, 0.9, 1]);
  return [c[0] * scale, c[1] * scale, c[2] * scale];
}
var MAT = {
  standard: (o = {}) => principled({ color: [0.8, 0.8, 0.82], metallic: 0, roughness: 0.55, ...presetOpts(o) }),
  metal: (o = {}) => principled({ color: [0.9, 0.9, 0.95], metallic: 1, roughness: 0.18, ...presetOpts(o) }),
  /** Matte plastic: soft sheen, almost no coat — toy / product-shell look. */
  plastic: (o = {}) => principled({
    color: [0.2, 0.35, 0.8],
    metallic: 0,
    roughness: 0.42,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
    sheen: 0.12,
    ...presetOpts(o)
  }),
  mattePlastic: (o = {}) => principled({
    color: [0.55, 0.57, 0.6],
    metallic: 0,
    roughness: 0.62,
    specular: 0.35,
    sheen: 0.2,
    sheenRoughness: 0.7,
    ...presetOpts(o)
  }),
  /** Glass-ish: transmission + IOR fresnel over a faint tint. */
  glass: (o = {}) => principled({
    color: [0.75, 0.88, 1],
    metallic: 0,
    roughness: 0.05,
    transmission: 0.9,
    ior: 1.5,
    opacity: 0.75,
    specular: 0.6,
    ...presetOpts(o)
  }),
  ice: (o = {}) => principled({
    color: [0.65, 0.82, 0.95],
    metallic: 0,
    roughness: 0.28,
    transmission: 0.55,
    ior: 1.31,
    opacity: 0.85,
    subsurface: 0.4,
    subsurfaceColor: [0.45, 0.7, 1],
    procedural: {
      type: "voronoi",
      scale: 3,
      strength: 0.35,
      detail: 2,
      colors: [[0.5, 0.72, 0.9], [0.85, 0.94, 1]]
    },
    ...presetOpts(o)
  }),
  floor: (o = {}) => principled({ color: [0.035, 0.04, 0.05], metallic: 0.35, roughness: 0.16, clearcoat: 0.4, clearcoatRoughness: 0.12, ...presetOpts(o) }),
  sand: (o = {}) => principled({
    color: [0.72, 0.58, 0.38],
    roughness: 0.95,
    sheen: 0.15,
    procedural: {
      type: "noise",
      scale: 14,
      strength: 0.4,
      detail: 4,
      colors: [[0.56, 0.43, 0.26], [0.82, 0.68, 0.46]]
    },
    ...presetOpts(o)
  }),
  rock: (o = {}) => principled({
    color: [0.32, 0.33, 0.36],
    roughness: 0.85,
    procedural: {
      type: "voronoi",
      scale: 2.2,
      strength: 0.5,
      detail: 3,
      flat: 1,
      colors: [[0.15, 0.16, 0.19], [0.47, 0.48, 0.52]]
    },
    ...presetOpts(o)
  }),
  // --- premium / cinematic presets (v2) ---
  /** Dark blued-steel plate: near-black, hard specular edge, reads expensive
   *  under cyan/magenta rim light instead of flat grey. */
  armor: (arg) => principled({
    color: [0.055, 0.07, 0.105],
    metallic: 0.92,
    roughness: 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    ...presetOpts(arg)
  }),
  /** Gunmetal underlayer for joints / undersuit between armor plates. */
  carbon: (arg) => principled({
    color: [0.018, 0.02, 0.028],
    metallic: 0.55,
    roughness: 0.46,
    ...presetOpts(arg)
  }),
  /** Polished black stone / monolith: mirror-dark, catches one long highlight. */
  obsidian: (arg) => principled({
    color: [0.012, 0.014, 0.022],
    metallic: 0.72,
    roughness: 0.11,
    clearcoat: 0.5,
    clearcoatRoughness: 0.06,
    ...presetOpts(arg)
  }),
  /** Brushed championship gold — warm counterpoint to cold neon. */
  gold: (arg) => principled({
    color: [1, 0.66, 0.24],
    metallic: 1,
    roughness: 0.24,
    anisotropy: 0.35,
    ...presetOpts(arg)
  }),
  /** Bright chrome for blades, trim rings and hero accents. */
  chrome: (arg) => principled({
    color: [0.92, 0.96, 1],
    metallic: 1,
    roughness: 0.07,
    ...presetOpts(arg)
  }),
  /** Brushed metal: anisotropic highlight stretch + fine procedural grain. */
  brushedMetal: (arg) => principled({
    color: [0.72, 0.74, 0.78],
    metallic: 1,
    roughness: 0.38,
    anisotropy: 0.85,
    procedural: {
      type: "noise",
      scale: 48,
      strength: 0.16,
      detail: 2,
      contrast: 1.4,
      colors: [[0.6, 0.62, 0.66], [0.84, 0.86, 0.9]]
    },
    ...presetOpts(arg)
  }),
  /** Emissive neon tube/trim. MAT.neon(color) or MAT.neon({ emissive, ... }). */
  neon: (arg) => {
    const o = presetOpts(arg, "emissive");
    const emissive = o.emissive ?? o.emission ?? [0.1, 0.9, 1];
    return principled({
      color: tintOf(emissive, 0.08),
      emissive,
      emissiveIntensity: 2.8,
      metallic: 0.1,
      roughness: 0.22,
      clearcoat: 0.45,
      clearcoatRoughness: 0.1,
      ...o
    });
  },
  // --- general creative presets: props, architecture, products, nature ---
  wood: (arg) => principled({
    color: [0.42, 0.26, 0.13],
    metallic: 0,
    roughness: 0.72,
    sheen: 0.1,
    procedural: {
      type: "ramp",
      scale: 1.6,
      strength: 0.38,
      detail: 4,
      contrast: 1.25,
      colors: [[0.3, 0.17, 0.08], [0.55, 0.36, 0.19]]
    },
    ...presetOpts(arg)
  }),
  marble: (arg) => principled({
    color: [0.88, 0.89, 0.92],
    metallic: 0.05,
    roughness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.08,
    procedural: {
      type: "ramp",
      scale: 1.1,
      strength: 0.5,
      detail: 5,
      contrast: 1.7,
      colors: [[0.62, 0.66, 0.74], [0.94, 0.95, 0.97]]
    },
    ...presetOpts(arg)
  }),
  /** Glazed ceramic: clearcoat over a soft body — sinks, vases, tiles. */
  ceramic: (arg) => principled({
    color: [0.92, 0.94, 0.96],
    metallic: 0,
    roughness: 0.34,
    specular: 0.6,
    clearcoat: 0.75,
    clearcoatRoughness: 0.1,
    ...presetOpts(arg)
  }),
  rubber: (arg) => principled({
    color: [0.03, 0.03, 0.035],
    metallic: 0,
    roughness: 0.92,
    specular: 0.3,
    sheen: 0.12,
    sheenRoughness: 0.8,
    ...presetOpts(arg)
  }),
  leather: (arg) => principled({
    color: [0.3, 0.16, 0.09],
    metallic: 0,
    roughness: 0.58,
    clearcoat: 0.16,
    clearcoatRoughness: 0.4,
    sheen: 0.28,
    sheenRoughness: 0.6,
    sheenColor: [0.9, 0.7, 0.55],
    procedural: {
      type: "voronoi",
      scale: 26,
      strength: 0.22,
      detail: 2,
      colors: [[0.24, 0.12, 0.07], [0.38, 0.21, 0.12]]
    },
    ...presetOpts(arg)
  }),
  copper: (arg) => principled({ color: [0.95, 0.45, 0.28], metallic: 1, roughness: 0.28, anisotropy: 0.25, ...presetOpts(arg) }),
  water: (arg) => principled({
    color: [8e-3, 0.11, 0.19],
    metallic: 0.05,
    roughness: 0.06,
    opacity: 0.86,
    transmission: 0.45,
    ior: 1.33,
    clearcoat: 0.7,
    clearcoatRoughness: 0.05,
    procedural: {
      type: "noise",
      scale: 0.4,
      strength: 0.45,
      detail: 3,
      wave: 0.9,
      horizon: 0.3,
      colors: [[1e-3, 0.035, 0.09], [8e-3, 0.15, 0.22]]
    },
    ...presetOpts(arg)
  }),
  /** Foliage: subsurface backlight so leaves glow against the sun + sheen. */
  foliage: (arg) => principled({
    color: [0.055, 0.33, 0.12],
    metallic: 0,
    roughness: 0.8,
    subsurface: 0.45,
    subsurfaceColor: [0.35, 0.85, 0.25],
    sheen: 0.3,
    sheenRoughness: 0.65,
    sheenColor: [0.6, 1, 0.6],
    ...presetOpts(arg)
  }),
  /** Skin-ish: warm subsurface wrap, soft specular, faint sheen. */
  skin: (arg) => principled({
    color: [0.72, 0.5, 0.4],
    metallic: 0,
    roughness: 0.55,
    specular: 0.45,
    subsurface: 0.65,
    subsurfaceColor: [0.95, 0.38, 0.26],
    subsurfaceRadius: 1.2,
    sheen: 0.15,
    sheenRoughness: 0.7,
    sheenColor: [1, 0.8, 0.7],
    ...presetOpts(arg)
  }),
  /** Velvet / cloth: strong tinted sheen, dead diffuse. */
  velvet: (arg) => principled({
    color: [0.28, 0.04, 0.1],
    metallic: 0,
    roughness: 0.9,
    specular: 0.25,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: [1, 0.45, 0.55],
    ...presetOpts(arg)
  }),
  /** Wax / candle / jade-ish: deep subsurface, glossy coat. */
  wax: (arg) => principled({
    color: [0.92, 0.85, 0.72],
    metallic: 0,
    roughness: 0.42,
    subsurface: 0.85,
    subsurfaceColor: [1, 0.62, 0.35],
    subsurfaceRadius: 2,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    ...presetOpts(arg)
  }),
  /** Dark visor glass with a faint self-glow — helmets, cockpits, visors. */
  visor: (arg) => {
    const o = presetOpts(arg, "emissive");
    const emissive = o.emissive ?? o.emission ?? [0.1, 0.85, 1];
    return principled({
      color: [0.01, 0.02, 0.035],
      metallic: 0.9,
      roughness: 0.06,
      clearcoat: 0.8,
      clearcoatRoughness: 0.05,
      emissive,
      emissiveIntensity: 1.6,
      ...o
    });
  }
};

// src/image.js
var PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
function crc32(bytes, start, end) {
  let c = 4294967295;
  for (let i = start; i < end; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = c >>> 1 ^ 3988292384 & -(c & 1);
  }
  return (c ^ 4294967295) >>> 0;
}
async function inflateZlib(bytes) {
  if (typeof DecompressionStream === "function") {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error("PNG decode needs DecompressionStream");
}
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
function unfilter(raw, width, height, bpp) {
  const stride = width * bpp;
  const out = new Uint8Array(stride * height);
  let src = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = y * stride;
    const prev = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[src++];
      const a = x >= bpp ? out[row + x - bpp] : 0;
      const b = y > 0 ? out[prev + x] : 0;
      const c = y > 0 && x >= bpp ? out[prev + x - bpp] : 0;
      let recon = v;
      if (filter === 1) recon = v + a & 255;
      else if (filter === 2) recon = v + b & 255;
      else if (filter === 3) recon = v + (a + b >> 1) & 255;
      else if (filter === 4) recon = v + paeth(a, b, c) & 255;
      else if (filter !== 0) throw new Error(`PNG filter ${filter} is not supported`);
      out[row + x] = recon;
    }
  }
  return out;
}
function expandToRGBA(src, width, height, colorType) {
  const out = new Uint8Array(width * height * 4);
  if (colorType === 6) {
    out.set(src);
    return out;
  }
  let si = 0;
  for (let i = 0; i < width * height; i++) {
    const di = i * 4;
    if (colorType === 2) {
      out[di] = src[si++];
      out[di + 1] = src[si++];
      out[di + 2] = src[si++];
      out[di + 3] = 255;
    } else if (colorType === 0) {
      const g = src[si++];
      out[di] = g;
      out[di + 1] = g;
      out[di + 2] = g;
      out[di + 3] = 255;
    } else if (colorType === 4) {
      const g = src[si++];
      out[di] = g;
      out[di + 1] = g;
      out[di + 2] = g;
      out[di + 3] = src[si++];
    } else {
      throw new Error(`PNG color type ${colorType} is not supported`);
    }
  }
  return out;
}
async function decodePNG(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (src.length < 24) throw new Error("PNG too small");
  for (let i = 0; i < 8; i++) if (src[i] !== PNG_SIG[i]) throw new Error("not a PNG");
  let offset = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  while (offset + 12 <= src.length) {
    const len = src[offset] << 24 | src[offset + 1] << 16 | src[offset + 2] << 8 | src[offset + 3];
    const type = String.fromCharCode(src[offset + 4], src[offset + 5], src[offset + 6], src[offset + 7]);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > src.length) throw new Error("PNG chunk truncated");
    if (type === "IHDR") {
      width = src[dataStart] << 24 | src[dataStart + 1] << 16 | src[dataStart + 2] << 8 | src[dataStart + 3];
      height = src[dataStart + 4] << 24 | src[dataStart + 5] << 16 | src[dataStart + 6] << 8 | src[dataStart + 7];
      bitDepth = src[dataStart + 8];
      colorType = src[dataStart + 9];
      interlace = src[dataStart + 12];
    } else if (type === "IDAT") {
      idat.push(src.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }
  if (!(width > 0 && height > 0) || width > 8192 || height > 8192) throw new Error("PNG size out of range");
  if (bitDepth !== 8) throw new Error("only 8-bit PNG is supported");
  if (interlace) throw new Error("interlaced PNG is not supported");
  if (![0, 2, 4, 6].includes(colorType)) throw new Error(`PNG color type ${colorType} is not supported`);
  let packedLen = 0;
  for (const part of idat) packedLen += part.length;
  const packed = new Uint8Array(packedLen);
  let p = 0;
  for (const part of idat) {
    packed.set(part, p);
    p += part.length;
  }
  const inflated = await inflateZlib(packed);
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const expected = (width * bpp + 1) * height;
  if (inflated.length < expected) throw new Error("PNG pixel data truncated");
  const recon = unfilter(inflated, width, height, bpp);
  return { width, height, data: expandToRGBA(recon, width, height, colorType) };
}
function adler32(bytes) {
  let a = 1, b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return (b << 16 | a) >>> 0;
}
async function deflateZlib(bytes) {
  if (typeof CompressionStream === "function") {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const out = new Uint8Array(2 + 5 + bytes.length + 4);
  out[0] = 120;
  out[1] = 1;
  out[2] = 1;
  out[3] = bytes.length & 255;
  out[4] = bytes.length >> 8 & 255;
  out[5] = ~bytes.length & 255;
  out[6] = ~bytes.length >> 8 & 255;
  out.set(bytes, 7);
  const ad = adler32(bytes);
  const end = 7 + bytes.length;
  out[end] = ad >>> 24 & 255;
  out[end + 1] = ad >>> 16 & 255;
  out[end + 2] = ad >>> 8 & 255;
  out[end + 3] = ad & 255;
  return out;
}
function writeChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const n2 = data.length;
  out[0] = n2 >>> 24 & 255;
  out[1] = n2 >>> 16 & 255;
  out[2] = n2 >>> 8 & 255;
  out[3] = n2 & 255;
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  const crc = crc32(out, 4, 8 + n2);
  out[8 + n2] = crc >>> 24 & 255;
  out[9 + n2] = crc >>> 16 & 255;
  out[10 + n2] = crc >>> 8 & 255;
  out[11 + n2] = crc & 255;
  return out;
}
async function encodePNG(width, height, rgba) {
  const w = Math.max(1, width | 0), h = Math.max(1, height | 0);
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  ihdr[0] = w >>> 24 & 255;
  ihdr[1] = w >>> 16 & 255;
  ihdr[2] = w >>> 8 & 255;
  ihdr[3] = w & 255;
  ihdr[4] = h >>> 24 & 255;
  ihdr[5] = h >>> 16 & 255;
  ihdr[6] = h >>> 8 & 255;
  ihdr[7] = h & 255;
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = await deflateZlib(raw);
  const parts = [
    new Uint8Array(PNG_SIG),
    writeChunk("IHDR", ihdr),
    writeChunk("IDAT", idat),
    writeChunk("IEND", new Uint8Array(0))
  ];
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
function isPNG(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (src.length < 8) return false;
  for (let i = 0; i < 8; i++) if (src[i] !== PNG_SIG[i]) return false;
  return true;
}
function pixelsFromSource(src) {
  if (!src) return null;
  if (src.pixels?.data && src.pixels.width && src.pixels.height) return src.pixels;
  if (src.data && src.width && src.height && src.data.length >= src.width * src.height * 4) {
    return { width: src.width, height: src.height, data: src.data };
  }
  const image = src.image || src;
  if (image?.data && image.width && image.height) {
    return { width: image.width, height: image.height, data: image.data };
  }
  const w = image?.width || image?.videoWidth || 0;
  const h = image?.height || image?.videoHeight || 0;
  if (!(w > 0 && h > 0) || typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const img = ctx.getImageData(0, 0, w, h);
    return { width: w, height: h, data: img.data };
  } catch {
    return null;
  }
}
async function decodeImageBytes(bytes, mimeType = "image/png") {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (isPNG(src) || /png/i.test(mimeType || "")) {
    try {
      return await decodePNG(src);
    } catch (err) {
      if (!/jpeg|webp|gif/i.test(mimeType || "")) throw err;
    }
  }
  if (typeof createImageBitmap === "function") {
    const blob = new Blob([src], { type: mimeType || "image/png" });
    const bitmap = await createImageBitmap(blob);
    const pixels = pixelsFromSource(bitmap);
    if (pixels) return pixels;
    return { width: bitmap.width, height: bitmap.height, image: bitmap };
  }
  if (typeof Image !== "undefined") {
    const url = URL.createObjectURL(new Blob([src], { type: mimeType || "image/png" }));
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("image decode failed"));
        el.src = url;
      });
      const pixels = pixelsFromSource(img);
      if (pixels) return pixels;
      return { width: img.width, height: img.height, image: img };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  throw new Error(`cannot decode ${mimeType || "image"} in this environment`);
}

// src/ibl.js
var PI = Math.PI;
function clamp2(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
function equirectUV(dir) {
  const x = dir[0], y = dir[1], z = dir[2];
  const len = Math.hypot(x, y, z) || 1;
  const nx = x / len, ny = y / len, nz = z / len;
  return [
    Math.atan2(nz, nx) * 0.15915494309189535 + 0.5,
    Math.asin(clamp2(ny, -1, 1)) * 0.3183098861837907 + 0.5
  ];
}
function directionFromUV(u, v) {
  const phi = (u - 0.5) * PI * 2;
  const theta = (v - 0.5) * PI;
  const cy = Math.sin(theta);
  return [Math.cos(theta) * Math.cos(phi), cy, Math.cos(theta) * Math.sin(phi)];
}
function sampleEquirect(src, u, v) {
  const w = src.width, h = src.height, data = src.data;
  let x = u * w - 0.5;
  let y = (1 - v) * h - 0.5;
  x = (x % w + w) % w;
  y = clamp2(y, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = (x0 + 1) % w, y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0, ty = y - y0;
  const idx = (xx, yy) => (yy * w + xx) * 4;
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const a = data[idx(x0, y0) + c] / 255;
    const b = data[idx(x1, y0) + c] / 255;
    const d = data[idx(x0, y1) + c] / 255;
    const e = data[idx(x1, y1) + c] / 255;
    out[c] = (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
  }
  return out;
}
function downsampleEquirect(src, maxW = 256) {
  const w = src.width, h = src.height;
  if (w <= maxW) return src;
  const dw = maxW, dh = Math.max(1, Math.round(h * (maxW / w)));
  const data = new Uint8Array(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const u = (x + 0.5) / dw, v = (y + 0.5) / dh;
      const c = sampleEquirect(src, u, 1 - v);
      const i = (y * dw + x) * 4;
      data[i] = Math.round(c[0] * 255);
      data[i + 1] = Math.round(c[1] * 255);
      data[i + 2] = Math.round(c[2] * 255);
      data[i + 3] = 255;
    }
  }
  return { width: dw, height: dh, data };
}
function orthonormalBasis(n2) {
  const up = Math.abs(n2[1]) < 0.999 ? [0, 1, 0] : [1, 0, 0];
  let tx = up[1] * n2[2] - up[2] * n2[1];
  let ty = up[2] * n2[0] - up[0] * n2[2];
  let tz = up[0] * n2[1] - up[1] * n2[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl;
  ty /= tl;
  tz /= tl;
  const bx = n2[1] * tz - n2[2] * ty;
  const by = n2[2] * tx - n2[0] * tz;
  const bz = n2[0] * ty - n2[1] * tx;
  return [[tx, ty, tz], [bx, by, bz]];
}
function hammersley(i, n2) {
  let bits = i >>> 0;
  bits = (bits << 16 | bits >>> 16) >>> 0;
  bits = ((bits & 1431655765) << 1 | (bits & 2863311530) >>> 1) >>> 0;
  bits = ((bits & 858993459) << 2 | (bits & 3435973836) >>> 2) >>> 0;
  bits = ((bits & 252645135) << 4 | (bits & 4042322160) >>> 4) >>> 0;
  bits = ((bits & 16711935) << 8 | (bits & 4278255360) >>> 8) >>> 0;
  return [i / n2, bits * 23283064365386963e-26];
}
function importanceGGX(xi, roughness, n2) {
  const a = Math.max(roughness * roughness, 1e-3);
  const phi = 2 * PI * xi[0];
  const cosT = Math.sqrt((1 - xi[1]) / (1 + (a * a - 1) * xi[1]));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const hx = Math.cos(phi) * sinT, hy = Math.sin(phi) * sinT, hz = cosT;
  const [t, b] = orthonormalBasis(n2);
  return [
    t[0] * hx + b[0] * hy + n2[0] * hz,
    t[1] * hx + b[1] * hy + n2[1] * hz,
    t[2] * hx + b[2] * hy + n2[2] * hz
  ];
}
function buildIrradiance(src, outW = 32, outH = 16, samples = 24) {
  const env = downsampleEquirect(src, 128);
  const data = new Float32Array(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const n2 = directionFromUV((x + 0.5) / outW, 1 - (y + 0.5) / outH);
      const [t, b] = orthonormalBasis(n2);
      let r = 0, g = 0, bl = 0, wsum = 0;
      for (let i2 = 0; i2 < samples; i2++) {
        const xi = hammersley(i2, samples);
        const phi = 2 * PI * xi[0];
        const cosT = Math.sqrt(1 - xi[1]);
        const sinT = Math.sqrt(xi[1]);
        const lx = Math.cos(phi) * sinT, ly = Math.sin(phi) * sinT, lz = cosT;
        const dir = [
          t[0] * lx + b[0] * ly + n2[0] * lz,
          t[1] * lx + b[1] * ly + n2[1] * lz,
          t[2] * lx + b[2] * ly + n2[2] * lz
        ];
        const uv = equirectUV(dir);
        const c = sampleEquirect(env, uv[0], uv[1]);
        r += c[0];
        g += c[1];
        bl += c[2];
        wsum += 1;
      }
      const i = (y * outW + x) * 4;
      data[i] = r / wsum;
      data[i + 1] = g / wsum;
      data[i + 2] = bl / wsum;
      data[i + 3] = 1;
    }
  }
  return { width: outW, height: outH, data, float: true };
}
function prefilterLevel(env, width, height, roughness, samples) {
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const n2 = directionFromUV((x + 0.5) / width, 1 - (y + 0.5) / height);
      let r = 0, g = 0, b = 0, wsum = 0;
      if (roughness < 0.04) {
        const uv = equirectUV(n2);
        const c = sampleEquirect(env, uv[0], uv[1]);
        r = c[0];
        g = c[1];
        b = c[2];
        wsum = 1;
      } else {
        for (let i2 = 0; i2 < samples; i2++) {
          const h = importanceGGX(hammersley(i2, samples), roughness, n2);
          const ndoth = Math.max(0, n2[0] * h[0] + n2[1] * h[1] + n2[2] * h[2]);
          const l = [
            2 * ndoth * h[0] - n2[0],
            2 * ndoth * h[1] - n2[1],
            2 * ndoth * h[2] - n2[2]
          ];
          const ndotl = n2[0] * l[0] + n2[1] * l[1] + n2[2] * l[2];
          if (ndotl <= 0) continue;
          const uv = equirectUV(l);
          const c = sampleEquirect(env, uv[0], uv[1]);
          r += c[0] * ndotl;
          g += c[1] * ndotl;
          b += c[2] * ndotl;
          wsum += ndotl;
        }
      }
      const i = (y * width + x) * 4;
      const inv = wsum > 0 ? 1 / wsum : 0;
      data[i] = r * inv;
      data[i + 1] = g * inv;
      data[i + 2] = b * inv;
      data[i + 3] = 1;
    }
  }
  return { width, height, data, float: true };
}
function buildPrefilter(src, maxSize = 128, samples = 16) {
  const env = downsampleEquirect(src, maxSize);
  const levels = [];
  let w = env.width, h = env.height;
  const maxLod = Math.max(1, Math.floor(Math.log2(Math.max(w, h))));
  for (let lod = 0; lod <= maxLod; lod++) {
    const roughness = lod / maxLod;
    if (lod === 0) {
      const data = new Float32Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        data[i * 4] = env.data[i * 4] / 255;
        data[i * 4 + 1] = env.data[i * 4 + 1] / 255;
        data[i * 4 + 2] = env.data[i * 4 + 2] / 255;
        data[i * 4 + 3] = 1;
      }
      levels.push({ width: w, height: h, data, float: true });
    } else {
      levels.push(prefilterLevel(env, w, h, roughness, samples));
    }
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
  }
  return levels;
}
function geometrySchlickGGX(ndotv, roughness) {
  const k = roughness * roughness / 2;
  return ndotv / (ndotv * (1 - k) + k);
}
function buildBrdfLut(size = 128, samples = 32) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const roughness = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const ndotv = Math.max((x + 0.5) / size, 1e-3);
      const v = [Math.sqrt(1 - ndotv * ndotv), 0, ndotv];
      const n2 = [0, 0, 1];
      let a = 0, b = 0;
      for (let i2 = 0; i2 < samples; i2++) {
        const h = importanceGGX(hammersley(i2, samples), roughness, n2);
        const vdoth = Math.max(0, v[0] * h[0] + v[1] * h[1] + v[2] * h[2]);
        const l = [2 * vdoth * h[0] - v[0], 2 * vdoth * h[1] - v[1], 2 * vdoth * h[2] - v[2]];
        const ndotl = Math.max(l[2], 0);
        const ndoth = Math.max(h[2], 0);
        if (ndotl <= 0) continue;
        const g = geometrySchlickGGX(ndotv, roughness) * geometrySchlickGGX(ndotl, roughness);
        const gvis = g * vdoth / Math.max(ndoth * ndotv, 1e-5);
        const fc = Math.pow(1 - vdoth, 5);
        a += (1 - fc) * gvis;
        b += fc * gvis;
      }
      const i = (y * size + x) * 4;
      data[i] = Math.round(clamp2(a / samples, 0, 1) * 255);
      data[i + 1] = Math.round(clamp2(b / samples, 0, 1) * 255);
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}
function cascadeSplits(near, far, count, lambda = 0.65) {
  const n2 = Math.max(0.05, near);
  const f = Math.max(n2 + 0.1, far);
  const c = Math.max(1, Math.min(4, count | 0));
  const splits = [];
  for (let i = 1; i <= c; i++) {
    const p = i / c;
    const log = n2 * Math.pow(f / n2, p);
    const uni = n2 + (f - n2) * p;
    splits.push(lambda * log + (1 - lambda) * uni);
  }
  return splits;
}
function floatToRGBA16(level) {
  const data = new Uint8Array(level.width * level.height * 4);
  for (let i = 0; i < level.width * level.height; i++) {
    data[i * 4] = Math.round(clamp2(level.data[i * 4], 0, 1) * 255);
    data[i * 4 + 1] = Math.round(clamp2(level.data[i * 4 + 1], 0, 1) * 255);
    data[i * 4 + 2] = Math.round(clamp2(level.data[i * 4 + 2], 0, 1) * 255);
    data[i * 4 + 3] = 255;
  }
  return { width: level.width, height: level.height, data };
}

// src/renderer.js
var MAX_LIGHTS = 8;
var IDENTITY_MAT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
var IDENTITY_MAT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
var SHADER_TIME_PERIOD = 400 * Math.PI;
function shaderTime(t) {
  if (!Number.isFinite(t)) return 0;
  const w = t % SHADER_TIME_PERIOD;
  return w < 0 ? w + SHADER_TIME_PERIOD : w;
}
var MAX_PROBES = 8;
var GEO_ID = 1;
function isMirrored(m) {
  return m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
}
function isDoubleSided(mat) {
  const s = mat?.side;
  return s === "double" || s === "both" || s === 2;
}
var VS_INST_FULL = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 iM0;
layout(location=4) in vec4 iM1;
layout(location=5) in vec4 iM2;
layout(location=6) in vec4 iM3;
layout(location=7) in vec3 iColor;
uniform mat4 uView, uProj;
out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out vec3 vColor;
void main(){
  mat4 model = mat4(iM0, iM1, iM2, iM3);
  // Inverse-transpose normal matrix via cofactors (direction only; the
  // fragment stage normalizes). Matches the unbatched uNormalMat, unlike
  // a raw mat3(model), which skews normals under non-uniform scale.
  mat3 m = mat3(model);
  mat3 cof = mat3(
    m[1][1]*m[2][2]-m[1][2]*m[2][1], m[1][2]*m[2][0]-m[1][0]*m[2][2], m[1][0]*m[2][1]-m[1][1]*m[2][0],
    m[2][1]*m[0][2]-m[2][2]*m[0][1], m[2][2]*m[0][0]-m[2][0]*m[0][2], m[2][0]*m[0][1]-m[2][1]*m[0][0],
    m[0][1]*m[1][2]-m[0][2]*m[1][1], m[0][2]*m[1][0]-m[0][0]*m[1][2], m[0][0]*m[1][1]-m[0][1]*m[1][0]);
  float det = m[0][0]*cof[0][0] + m[0][1]*cof[1][0] + m[0][2]*cof[2][0];
  vec4 w = model * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = (cof / (abs(det) < 1e-12 ? 1.0 : det)) * aNormal;
  vUV = aUV;
  vColor = iColor;
  gl_Position = uProj * uView * w;
}`;
var FS_INST_FULL = (() => {
  const decl = "in vec3 vWorld; in vec3 vNormal; in vec2 vUV;";
  const albedo = "vec3 albedo = uMatColor;";
  if (!FS_MESH.includes(decl) || !FS_MESH.includes(albedo)) return null;
  return FS_MESH.replace(decl, "in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;").replace(albedo, "vec3 albedo = vColor;");
})();
var VS_INST_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=3) in vec4 iM0;
layout(location=4) in vec4 iM1;
layout(location=5) in vec4 iM2;
layout(location=6) in vec4 iM3;
uniform mat4 uLightVP;
void main(){
  gl_Position = uLightVP * mat4(iM0, iM1, iM2, iM3) * vec4(aPos, 1.0);
}`;
function compileRaw(gl, vsSrc, fsSrc, name) {
  const make = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || "unknown error";
      gl.deleteShader(sh);
      throw new Error(`${name}: ${log.slice(0, 400)}`);
    }
    return sh;
  };
  const p = gl.createProgram();
  const vs = make(gl.VERTEX_SHADER, vsSrc);
  const fs = make(gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || "link failed";
    gl.deleteProgram(p);
    throw new Error(`${name} link: ${log.slice(0, 400)}`);
  }
  return p;
}
var Renderer = class {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this._lost = false;
    this.shaderFailures = [];
    this.stats = { drawCalls: 0, tris: 0, instances: 0, particles: 0, lods: 0, culled: 0 };
    this._onLost = (e) => {
      e.preventDefault();
      this._lost = true;
      if (this.onContextLost) this.onContextLost();
    };
    this._onRestored = () => {
      this._lost = false;
      this._initGL();
      if (this.onContextRestored) this.onContextRestored();
    };
    canvas.addEventListener("webglcontextlost", this._onLost, false);
    canvas.addEventListener("webglcontextrestored", this._onRestored, false);
    this._initGL();
  }
  _initGL() {
    let gl = null;
    try {
      gl = this.canvas.getContext("webgl2", {
        antialias: false,
        alpha: false,
        depth: true,
        stencil: false,
        // preserveDrawingBuffer stays off: it forces a full-canvas copy on
        // every present (very costly on software GPUs). captureFrame()
        // renders then reads back synchronously, which works without it.
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false
      });
    } catch {
      gl = null;
    }
    if (!gl) {
      this._noGL = true;
      this._lost = true;
      console.warn("Four.js: WebGL2 is not available in this browser. Four.js needs WebGL2 \u2014 try Chrome, Edge, Firefox or Safari 15+.");
      return;
    }
    this._noGL = false;
    this.gl = gl;
    this._maxTex = Math.max(256, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    this._extFloat = !!gl.getExtension("EXT_color_buffer_float");
    this._extFloatLinear = !!gl.getExtension("OES_texture_float_linear");
    this.u = /* @__PURE__ */ new Map();
    this._uVal = /* @__PURE__ */ new Map();
    this._procCache = /* @__PURE__ */ new Map();
    this._skinOn = /* @__PURE__ */ new Map();
    this._kernelUploaded = /* @__PURE__ */ new Set();
    this.vaoCache = /* @__PURE__ */ new Map();
    this.texCache = /* @__PURE__ */ new Map();
    this.batchCache = /* @__PURE__ */ new Map();
    this.pInstFull = null;
    this._instFullTried = false;
    this.pFast = null;
    this._fastTried = false;
    this._shadowValid = false;
    this._shadowFrame = 0;
    this.pInstDepth = null;
    this._instDepthTried = false;
    this._canonCache = /* @__PURE__ */ new WeakMap();
    this._canonRegistry = /* @__PURE__ */ new Map();
    this._canonSeq = 0;
    this._texIds = /* @__PURE__ */ new WeakMap();
    this._texSeq = 0;
    this.partCache = /* @__PURE__ */ new Map();
    this._matKeyCache = /* @__PURE__ */ new WeakMap();
    this._matKeyIds = /* @__PURE__ */ new Map();
    this._matKeySeq = 0;
    if (!this._flatCache) this._flatCache = /* @__PURE__ */ new WeakMap();
    if (!this._shedGeoCache) this._shedGeoCache = /* @__PURE__ */ new WeakMap();
    this.shadowTex = null;
    this.shadowFbo = null;
    this.shadowVP1 = new Float32Array(16);
    this.shadowVP2 = new Float32Array(16);
    this._cascadeCount = 1;
    this._cascadeSplits = [40, 80, 120];
    this._ibl = null;
    this._postVAO = null;
    this._corners = null;
    this._lineVAO = null;
    this._lineBuf = null;
    this._lineCap = 0;
    this._tw = 0;
    this._th = 0;
    this._sw = 0;
    this._sh = 0;
    this._targetKey = null;
    this._shadowSize = 0;
    this._giFrame = 0;
    this.pMesh = this._compile(VS_MESH, FS_MESH, "pbr");
    this.pFallback = null;
    if (!this.pMesh) {
      console.warn("Four.js: PBR shader unavailable \u2014 using the safe fallback material shader.");
      this.pFallback = this._compile(VS_MESH_BASIC, FS_FALLBACK, "pbr-fallback");
      this.pMesh = this.pFallback;
      this._meshIsFallback = true;
    } else this._meshIsFallback = false;
    this.pInst = this._compile(VS_INST, FS_INST, "instanced-pbr");
    this.pDepth = this._compile(VS_DEPTH, FS_DEPTH, "depth");
    this.pBright = this._compile(VS_POST, FS_BRIGHT, "bloom-bright");
    this.pBlur = this._compile(VS_POST, FS_BLUR, "bloom-blur");
    this.pComposite = this._compile(VS_POST, FS_COMPOSITE, "composite");
    this.pFXAA = null;
    this.pSSAO = null;
    this.pSSAOBlur = null;
    this.pSSR = null;
    this.pSky = null;
    this.pLines = null;
    this.pPart = null;
    if (!this.pComposite) {
      console.warn("Four.js: composite shader failed \u2014 direct fallback output enabled.");
      this._directOnly = true;
    } else this._directOnly = false;
    this.pSky = this._compile(VS_SKY, FS_SKY, "sky");
    this.pFXAA = this._compile(VS_POST, FS_FXAA, "fxaa");
    this._fastProgram();
    this._instDepthProgram();
    this._initShadow();
    this._buildCorners();
    this._buildPostVAO();
    this._targets = null;
  }
  _compile(vs, fs, name) {
    try {
      return compileRaw(this.gl, vs, fs, name);
    } catch (err) {
      this.shaderFailures.push({ name, error: err.message });
      console.warn(`Four.js shader guard: "${name}" failed to compile \u2014 ${err.message}`);
      return null;
    }
  }
  get lost() {
    return this._lost;
  }
  get noGL() {
    return !!this._noGL;
  }
  _loc(prog, name) {
    let m = this.u.get(prog);
    if (!m) {
      m = {};
      this.u.set(prog, m);
    }
    if (!(name in m)) m[name] = this.gl.getUniformLocation(prog, name);
    return m[name];
  }
  // Value-cached scalar/vector uploads: uniform state persists per program,
  // so uploading the same value again (same material on the next entity,
  // unchanged post state) is pure overhead. Matrices are NOT cached — their
  // backing arrays are mutated in place. Cache is keyed by program object,
  // so context-restore recompiles naturally start cold.
  // Last line of defence before GL: in-place mutation (mat.color[0]=NaN,
  // light.intensity=Infinity, scene.sky.top=null) bypasses every upstream
  // normalizer, and one NaN uniform poisons the whole frame. Non-finite /
  // missing components upload as 0. Comparisons are inline so a cache hit
  // (the per-entity steady state) allocates no array and no closure.
  _ucached(prog, n2, a, b, c, d, len) {
    let m = this._uVal?.get(prog);
    if (!m) {
      m = {};
      (this._uVal ?? (this._uVal = /* @__PURE__ */ new Map())).set(prog, m);
    }
    const prev = m[n2];
    if (prev && prev.length === len && prev[0] === a && (len < 2 || prev[1] === b) && (len < 3 || prev[2] === c) && (len < 4 || prev[3] === d)) return true;
    m[n2] = len === 1 ? [a] : len === 2 ? [a, b] : len === 3 ? [a, b, c] : [a, b, c, d];
    return false;
  }
  _u1(prog, n2, v) {
    const l = this._loc(prog, n2);
    const a = Number.isFinite(v) ? v : 0;
    if (l && !this._ucached(prog, n2, a, 0, 0, 0, 1)) this.gl.uniform1f(l, a);
  }
  _u2(prog, n2, v) {
    const l = this._loc(prog, n2);
    const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0;
    if (l && !this._ucached(prog, n2, a, b, 0, 0, 2)) this.gl.uniform2f(l, a, b);
  }
  _u3(prog, n2, v) {
    const l = this._loc(prog, n2);
    const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0, c = Number.isFinite(v?.[2]) ? v[2] : 0;
    if (l && !this._ucached(prog, n2, a, b, c, 0, 3)) this.gl.uniform3f(l, a, b, c);
  }
  // Clamped vec3 for scene-authored colors (sky/fog/sun): a finite-but-huge
  // component (1e30) passes _u3, then bloom/blur arithmetic overflows the
  // half-float chain to Inf/NaN and the composite goes black/white. Colors
  // have no legitimate use past HDR 8; negatives clamp to 0.
  _u3c(prog, n2, v, hi = 8) {
    const cl = (x) => Number.isFinite(x) ? Math.min(Math.max(x, 0), hi) : 0;
    const l = this._loc(prog, n2);
    const a = cl(v?.[0]), b = cl(v?.[1]), c = cl(v?.[2]);
    if (l && !this._ucached(prog, n2, a, b, c, 0, 3)) this.gl.uniform3f(l, a, b, c);
  }
  _u4(prog, n2, v) {
    const l = this._loc(prog, n2);
    const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0, c = Number.isFinite(v?.[2]) ? v[2] : 0, d = Number.isFinite(v?.[3]) ? v[3] : 0;
    if (l && !this._ucached(prog, n2, a, b, c, d, 4)) this.gl.uniform4f(l, a, b, c, d);
  }
  _um4(prog, n2, v) {
    const l = this._loc(prog, n2);
    if (l) this.gl.uniformMatrix4fv(l, false, v);
  }
  _um3(prog, n2, v) {
    const l = this._loc(prog, n2);
    if (l) this.gl.uniformMatrix3fv(l, false, v);
  }
  _ui(prog, n2, v) {
    const l = this._loc(prog, n2);
    const a = Number.isFinite(v) ? Math.trunc(v) : 0;
    if (l && !this._ucached(prog, "i:" + n2, a, 0, 0, 0, 1)) this.gl.uniform1i(l, a);
  }
  /** Active uniforms named uProc* in a program (procedural-material fields).
   *  Introspected once per program; empty for shaders without them, so this
   *  is a no-op until a shader actually declares procedural uniforms. */
  _procUniforms(prog) {
    if (!prog) return [];
    let list = this._procCache?.get(prog);
    if (list) return list;
    list = [];
    try {
      const gl = this.gl;
      const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(prog, i);
        if (!info || !info.name.startsWith("uProc")) continue;
        const name = info.name.replace(/\[0\]$/, "");
        list.push({ name, suffix: name.slice(5), type: info.type, loc: gl.getUniformLocation(prog, name) });
      }
    } catch {
      list = [];
    }
    (this._procCache ?? (this._procCache = /* @__PURE__ */ new Map())).set(prog, list);
    return list;
  }
  /** Generic procedural-material upload: for every uProc<Name> uniform in the
   *  program, read material.procedural.<name> (camelCase/lowercase variants,
   *  or a flat material.procedural<Name> field) and upload by GLSL type.
   *  Missing values upload as zero so a previous material's procedural state
   *  never leaks into the next draw. Defensive throughout: unknown shapes
   *  are ignored rather than throwing mid-frame. */
  _uploadProcedural(prog, mat) {
    const list = this._procUniforms(prog);
    if (!list.length) return;
    const gl = this.gl;
    const src = mat && typeof mat.procedural === "object" && mat.procedural || null;
    const PROC_TYPES2 = { none: 0, noise: 1, voronoi: 2, ramp: 3, checker: 4, brick: 5 };
    for (const u of list) {
      if (!u.loc) continue;
      const camel = u.suffix.charAt(0).toLowerCase() + u.suffix.slice(1);
      let v;
      if (u.name === "uProcType") {
        v = src ? PROC_TYPES2[String(src.type || "").toLowerCase()] ?? (Number.isFinite(src.type) ? src.type : 0) : 0;
      } else if (u.name === "uProcParams") {
        v = src ? [src.scale, src.strength, src.detail, src.seed] : [0, 0, 0, 0];
      } else {
        v = src ? src[camel] ?? src[u.suffix] ?? src[camel.toLowerCase()] : void 0;
        if (v === void 0 && mat) v = mat["procedural" + u.suffix] ?? mat["proc" + u.suffix];
      }
      const numAt = (i) => {
        const x = Array.isArray(v) || ArrayBuffer.isView(v) ? v[i] : i === 0 ? v : void 0;
        return Number.isFinite(x) ? x : x === true ? 1 : 0;
      };
      switch (u.type) {
        case gl.FLOAT:
          gl.uniform1f(u.loc, numAt(0));
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2f(u.loc, numAt(0), numAt(1));
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3f(u.loc, numAt(0), numAt(1), numAt(2));
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4f(u.loc, numAt(0), numAt(1), numAt(2), numAt(3));
          break;
        case gl.INT:
        case gl.BOOL:
          gl.uniform1i(u.loc, Math.round(numAt(0)));
          break;
        case gl.INT_VEC2:
        case gl.BOOL_VEC2:
          gl.uniform2i(u.loc, Math.round(numAt(0)), Math.round(numAt(1)));
          break;
        case gl.INT_VEC3:
        case gl.BOOL_VEC3:
          gl.uniform3i(u.loc, Math.round(numAt(0)), Math.round(numAt(1)), Math.round(numAt(2)));
          break;
        case gl.INT_VEC4:
        case gl.BOOL_VEC4:
          gl.uniform4i(u.loc, Math.round(numAt(0)), Math.round(numAt(1)), Math.round(numAt(2)), Math.round(numAt(3)));
          break;
        default:
          break;
      }
    }
  }
  _initShadow() {
    const gl = this.gl;
    if (this.shadowTex) {
      gl.deleteTexture(this.shadowTex);
      gl.deleteFramebuffer(this.shadowFbo);
    }
    const rawSize = num(this._shadowSize, 1024);
    const cascades = Math.max(1, Math.min(3, this._cascadeCount || 1));
    const maxTex = this._maxTex || 4096;
    let size = Math.min(clamp(Math.floor(rawSize > 0 ? rawSize : 1024), 128, 4096), maxTex);
    if (size * cascades > maxTex) size = Math.max(128, Math.floor(maxTex / cascades));
    const atlasW = size * cascades;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, atlasW, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn("Four.js: shadow framebuffer incomplete (0x" + st.toString(16) + ")");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.shadowTex = tex;
    this.shadowFbo = fbo;
    this._shadowValid = false;
    this.shadowVP = new Float32Array(16);
    this.shadowVP1 = this.shadowVP1 || new Float32Array(16);
    this.shadowVP2 = this.shadowVP2 || new Float32Array(16);
    this._shadowSize = size;
    this._shadowAtlasW = atlasW;
    this._cascadeCount = cascades;
  }
  _buildCorners() {
    const gl = this.gl;
    this._corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), gl.STATIC_DRAW);
  }
  _buildPostVAO() {
    const gl = this.gl;
    this._postVAO = gl.createVertexArray();
    gl.bindVertexArray(this._postVAO);
    gl.bindVertexArray(null);
  }
  _mkTex(w, h, internal, format, type, filter = "linear", wrap2 = "clamp") {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
    const wv = wrap2 === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wv);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }
  _mkDepthTex(w, h) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }
  _mkTarget(w, h, { hdr = false, depth = false, normal = false } = {}) {
    const gl = this.gl;
    const useHdr = hdr && this._extFloat;
    const internal = useHdr ? gl.RGBA16F : gl.RGBA8;
    const type = useHdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const tex = this._mkTex(w, h, internal, gl.RGBA, type, "linear");
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const draw = [gl.COLOR_ATTACHMENT0];
    let normalTex = null, depthTex = null;
    if (normal) {
      normalTex = this._mkTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, "linear");
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, normalTex, 0);
      draw.push(gl.COLOR_ATTACHMENT1);
    }
    if (depth) {
      depthTex = this._mkDepthTex(w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    }
    gl.drawBuffers(draw);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      console.warn("Four.js: framebuffer incomplete (0x" + status.toString(16) + ") \u2014 retrying without HDR.");
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      if (normalTex) gl.deleteTexture(normalTex);
      if (depthTex) gl.deleteTexture(depthTex);
      return null;
    }
    return { fbo, tex, normal: normalTex, depth: depthTex, w, h };
  }
  _freeTarget(t) {
    if (!t) return;
    const gl = this.gl;
    gl.deleteFramebuffer(t.fbo);
    gl.deleteTexture(t.tex);
    if (t.normal) gl.deleteTexture(t.normal);
    if (t.depth) gl.deleteTexture(t.depth);
  }
  // needs = { bloom, ssao, ssr, ldr }: targets for disabled passes are not
  // allocated at all (setPost({bloom:false}) frees the bloom chain). Toggling
  // a pass rebuilds the set once; steady state is a key comparison.
  _ensureTargets(RW, RH, W, H, needs = {}) {
    const key = `${RW}x${RH}/${W}x${H}/${needs.bloom ? 1 : 0}${needs.ssao ? 1 : 0}${needs.ssr ? 1 : 0}${needs.ldr ? 1 : 0}${needs.fxaa ? 1 : 0}${needs.hdr === false ? 0 : 1}`;
    if (this._targets && this._targetKey === key) return;
    if (this._targets) {
      for (const k of Object.keys(this._targets)) this._freeTarget(this._targets[k]);
    }
    const halfW = Math.max(2, RW >> 1), halfH = Math.max(2, RH >> 1);
    const scene = this._mkTarget(RW, RH, { hdr: needs.hdr !== false, depth: true, normal: true });
    if (!scene) {
      if (!this._extFloat) {
        this._targets = null;
        this._targetKey = null;
        return;
      }
      this._extFloat = false;
      return this._ensureTargets(RW, RH, W, H, needs);
    }
    this._targets = {
      scene,
      bloomA: needs.bloom ? this._mkTarget(halfW, halfH, { hdr: true }) : null,
      bloomB: needs.bloom ? this._mkTarget(halfW, halfH, { hdr: true }) : null,
      ssao: needs.ssao ? this._mkTarget(halfW, halfH, {}) : null,
      ssaoB: needs.ssao ? this._mkTarget(halfW, halfH, {}) : null,
      ssr: needs.ssr ? this._mkTarget(halfW, halfH, { hdr: true }) : null,
      // LDR intermediate is render-resolution (== canvas at scale 1): the
      // composite runs at RW x RH and the present step upscales.
      ldr: needs.ldr ? this._mkTarget(RW, RH, {}) : null,
      fxaa: needs.fxaa ? this._mkTarget(RW, RH, {}) : null
    };
    this._tw = RW;
    this._th = RH;
    this._sw = W;
    this._sh = H;
    this._targetKey = key;
  }
  /** Forward Principled-style extended material fields (clearcoat, sheen,
   *  subsurface, transmission, anisotropy, specular/IOR, opacity) when the
   *  program declares them. Defaults match materials.js / the shader's
   *  unset-uniform legacy look, so base materials are unchanged. */
  _uploadExtendedMaterial(prog, mat) {
    if (!mat) return;
    this._u1(prog, "uSpecular", Math.max(num(mat.specular, 0.5, 0, 1), 1e-3));
    this._u1(prog, "uIOR", num(mat.ior, 1.5, 1, 2.5));
    this._u1(prog, "uTransmission", num(mat.transmission, 0, 0, 1));
    this._u1(prog, "uClearcoat", num(mat.clearcoat, 0, 0, 1));
    this._u1(prog, "uClearcoatRoughness", num(mat.clearcoatRoughness, 0.03, 0, 1));
    this._u1(prog, "uSheen", num(mat.sheen, 0, 0, 1));
    this._u1(prog, "uSheenRoughness", num(mat.sheenRoughness, 0.5, 0, 1));
    this._u3(prog, "uSheenColor", mat.sheenColor || [1, 1, 1]);
    this._u1(prog, "uSubsurface", num(mat.subsurface, 0, 0, 1));
    this._u3(prog, "uSubsurfaceColor", mat.subsurfaceColor || [1, 0.35, 0.2]);
    this._u1(prog, "uAnisotropy", num(mat.anisotropy, 0, 0, 1));
    this._u1(prog, "uOpacity", Math.max(num(mat.opacity, 1, 0, 1), 1e-3));
  }
  // ---------- geometry ----------
  _geoId(g) {
    if (!g._id) g._id = GEO_ID++;
    return g._id;
  }
  _geo(g) {
    if (!g) return null;
    let e = this.vaoCache.get(g);
    if (e) return e;
    this._geoId(g);
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const mk = (data, loc, size) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    const b0 = mk(g.positions, 0, 3);
    const b1 = mk(g.normals, 1, 3);
    const b2 = mk(g.uvs, 2, 2);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.indices, gl.STATIC_DRAW);
    const bufs = [b0, b1, b2, ib];
    const skinned = hasSkin(g);
    if (skinned) {
      const need = g.positions.length / 3 * 4;
      const idxF = new Float32Array(need);
      for (let i = 0; i < need; i++) {
        const b = Math.round(g.skinIndices[i]) || 0;
        idxF[i] = Math.min(MAX_SKIN_BONES - 1, Math.max(0, b));
      }
      const wgt = g.skinWeights instanceof Float32Array && g.skinWeights.length === need ? g.skinWeights : Float32Array.from({ length: need }, (_, i) => g.skinWeights[i] || 0);
      bufs.push(mk(idxF, 3, 4), mk(wgt, 4, 4));
    }
    gl.bindVertexArray(null);
    e = { vao, bufs, count: g.indices.length, skinned };
    this.vaoCache.set(g, e);
    return e;
  }
  /**
   * Flat-shaded variant of g (de-indexed, face normals), cached per
   * source geometry. This is what material.flat actually does: the mesh
   * shader interpolates vertex normals, so faceting must come from the
   * geometry — previously flat only disabled culling and asteroids
   * shaded smooth. Returns g itself when expansion is impossible.
   */
  _flatGeo(g) {
    if (!g) return g;
    let flat = this._flatCache?.get(g);
    if (flat) return flat;
    try {
      flat = withFlatNormals(g);
    } catch {
      flat = g;
    }
    if (!flat?.indices?.length) flat = g;
    (this._flatCache ?? (this._flatCache = /* @__PURE__ */ new WeakMap())).set(g, flat);
    return flat;
  }
  releaseGeo(g) {
    const gl = this.gl;
    if (!gl || !g) return;
    const flat = this._flatCache?.get(g);
    if (flat && flat !== g) {
      this._flatCache.delete(g);
      this.releaseGeo(flat);
    }
    const shedVariants = this._shedGeoCache?.get(g);
    if (shedVariants) {
      this._shedGeoCache.delete(g);
      for (const v of Object.values(shedVariants)) {
        if (v && v !== g) this.releaseGeo(v);
      }
    }
    const batch = this.batchCache.get(g);
    if (batch) {
      gl.deleteVertexArray(batch.vao);
      if (batch.depthVao) gl.deleteVertexArray(batch.depthVao);
      gl.deleteBuffer(batch.buf);
      gl.deleteBuffer(batch.cbuf);
      this.batchCache.delete(g);
    }
    const e = this.vaoCache.get(g);
    if (e) {
      gl.deleteVertexArray(e.vao);
      for (const b of e.bufs) gl.deleteBuffer(b);
      this.vaoCache.delete(g);
    }
    if (this._canonRegistry) {
      for (const [hash, reps] of this._canonRegistry) {
        const kept = reps.filter((r) => r.geo !== g);
        if (kept.length !== reps.length) {
          if (kept.length) this._canonRegistry.set(hash, kept);
          else this._canonRegistry.delete(hash);
        }
      }
    }
  }
  /** Lazily compile the full-PBR instanced program (once). Null when the
   *  mesh shader is the fallback or compilation fails — callers then use
   *  the legacy instanced program with its material restrictions. */
  _instFullProgram() {
    if (!this._instFullTried) {
      this._instFullTried = true;
      if (!this._meshIsFallback && FS_INST_FULL) {
        this.pInstFull = this._compile(VS_INST_FULL, FS_INST_FULL, "instanced-pbr-full");
      }
    }
    return this.pInstFull;
  }
  _instDepthProgram() {
    if (!this._instDepthTried) {
      this._instDepthTried = true;
      this.pInstDepth = this._compile(VS_INST_DEPTH, FS_DEPTH, "instanced-depth");
    }
    return this.pInstDepth;
  }
  /**
   * Canonical form of a geometry for batching: geometries that are the
   * same shape up to a per-axis scale + translation (icosphere(r) at many
   * radii, cube(w,h,d) at many sizes, cylinder(r,h), repeated generator
   * calls) share one representative geometry; `local` maps the
   * representative into this geometry's local space, so the instance
   * matrix is world * local and positions/normals land exactly where the
   * unbatched draw put them. Candidates are verified element-by-element
   * against the representative (normalized positions, normals, uvs,
   * indices), so a hash collision can never merge different shapes.
   * Skinned / oversized / malformed geometries keep their own identity.
   * Result is cached per geometry object; geometry data is treated as
   * immutable once drawn (same assumption as the VAO cache).
   */
  _canonical(g) {
    let hit = this._canonCache.get(g);
    if (hit) return hit;
    const own = { geo: g, local: null, key: "g" + this._geoId(g) };
    hit = own;
    const pos = g.positions, nor = g.normals, uv = g.uvs, idx = g.indices;
    const vCount = pos ? Math.floor(pos.length / 3) : 0;
    if (!hasSkin(g) && vCount > 0 && vCount <= 8192 && idx?.length >= 3 && nor?.length >= vCount * 3 && uv?.length >= vCount * 2 && g.aabb) {
      const lo = g.aabb[0], hi = g.aabb[1];
      const center = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
      const size = [0, 1, 2].map((k) => hi[k] - lo[k]);
      if ([...center, ...size].every(Number.isFinite) && size.every((s) => s >= 0)) {
        const norm2 = new Float32Array(vCount * 3);
        for (let i = 0; i < vCount; i++) {
          for (let k = 0; k < 3; k++) {
            const s = size[k] > 1e-9 ? size[k] : 1;
            norm2[i * 3 + k] = (pos[i * 3 + k] - center[k]) / s;
          }
        }
        let h1 = 2166136261 >>> 0, h2 = 5381 >>> 0;
        for (let i = 0; i < idx.length; i++) {
          const q = idx[i] | 0;
          h1 = Math.imul(h1 ^ q & 65535, 16777619) >>> 0;
          h1 = Math.imul(h1 ^ q >> 16 & 65535, 16777619) >>> 0;
          h2 = (Math.imul(h2, 33) ^ q) >>> 0;
        }
        const hash = `${vCount}/${idx.length}/${h1.toString(36)}.${h2.toString(36)}`;
        let reps = this._canonRegistry.get(hash);
        if (!reps) {
          reps = [];
          this._canonRegistry.set(hash, reps);
        }
        let rep = null;
        for (const r of reps) {
          if (r.geo.indices.length !== idx.length) continue;
          let ok = [0, 1, 2].every((k) => size[k] > 1e-9 && r.size[k] > 1e-9 || Math.abs(size[k] - r.size[k]) <= 1e-9);
          for (let i = 0; ok && i < norm2.length; i++) {
            if (Math.abs(norm2[i] - r.norm[i]) > 2 / 1024) ok = false;
          }
          const ratio = [0, 1, 2].map((k) => size[k] > 1e-9 && r.size[k] > 1e-9 ? size[k] / r.size[k] : 1);
          for (let i = 0; ok && i < vCount; i++) {
            const rn = r.geo.normals;
            let tx = rn[i * 3] / ratio[0], ty = rn[i * 3 + 1] / ratio[1], tz = rn[i * 3 + 2] / ratio[2];
            const tl = Math.hypot(tx, ty, tz) || 1;
            tx /= tl;
            ty /= tl;
            tz /= tl;
            const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
            const nl = Math.hypot(nx, ny, nz) || 1;
            if (Math.abs(tx - nx / nl) > 1 / 64 || Math.abs(ty - ny / nl) > 1 / 64 || Math.abs(tz - nz / nl) > 1 / 64) ok = false;
          }
          for (let i = 0; ok && i < vCount * 2; i++) {
            if (Math.abs(uv[i] - r.geo.uvs[i]) > 2 / 1024) ok = false;
          }
          for (let i = 0; ok && i < idx.length; i++) if (idx[i] !== r.geo.indices[i]) ok = false;
          if (ok) {
            rep = r;
            break;
          }
        }
        if (!rep && reps.length >= 24) {
          this._canonCache.set(g, own);
          return own;
        }
        if (!rep) {
          rep = { geo: g, norm: norm2, center, size, key: "c" + ++this._canonSeq };
          reps.push(rep);
        }
        if (rep.geo === g) {
          hit = { geo: g, local: null, key: rep.key };
        } else {
          const local = new Float32Array(16);
          for (let k = 0; k < 3; k++) {
            const ratio = size[k] > 1e-9 && rep.size[k] > 1e-9 ? size[k] / rep.size[k] : 1;
            local[k * 5] = ratio;
            local[12 + k] = center[k] - ratio * rep.center[k];
          }
          local[15] = 1;
          hit = { geo: rep.geo, local, key: rep.key };
        }
      }
    }
    this._canonCache.set(g, hit);
    return hit;
  }
  _texId(tex) {
    if (!tex) return 0;
    if (typeof tex !== "object" && typeof tex !== "function") return "s:" + String(tex);
    let id = this._texIds.get(tex);
    if (!id) {
      id = ++this._texSeq;
      this._texIds.set(tex, id);
    }
    return id;
  }
  /**
   * Batch key for a material, or null when it must not batch. Base colour
   * is excluded (per-instance attribute); everything else the shader
   * reads is included. With the full instanced program that covers the
   * extended Principled fields, procedural spec and texture identity;
   * the legacy program keeps its old exclusions.
   */
  /**
   * Fingerprint of every material field the batch key (and therefore the
   * batched shader state) depends on. Base colour is excluded on purpose
   * (per-instance attribute), so colour edits never invalidate the key.
   * Procedural fields are the ones _uploadProcedural actually forwards
   * (type/params/colorA/colorB/contrast) — irrelevant spec fields no
   * longer split batches. Array fields are read element-wise, so in-place
   * mutation (mat.emissive[0] = …, mat.procedural.scale = …) is seen even
   * though it bypasses Material._version.
   */
  _matFingerprint(mat) {
    const p = mat.procedural && typeof mat.procedural === "object" ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    return [
      mat.metallic,
      mat.roughness,
      e?.[0],
      e?.[1],
      e?.[2],
      mat.emissiveIntensity,
      mat.flat ? 1 : 0,
      isDoubleSided(mat) ? 1 : 0,
      mat.specular,
      mat.ior,
      mat.transmission,
      mat.clearcoat,
      mat.clearcoatRoughness,
      mat.sheen,
      mat.sheenRoughness,
      sc?.[0],
      sc?.[1],
      sc?.[2],
      mat.subsurface,
      ss?.[0],
      ss?.[1],
      ss?.[2],
      mat.anisotropy,
      mat.opacity,
      mat.normalScale,
      mat.tex || null,
      mat.normalMap || null,
      mat.metallicRoughnessMap || null,
      mat.emissiveMap || null,
      mat.occlusionMap || null,
      mat.roughnessMap || null,
      mat.metallicMap || null,
      mat.occlusionStrength,
      p ? 1 : 0,
      p?.type,
      p?.scale,
      p?.strength,
      p?.detail,
      p?.seed,
      p?.contrast,
      pa?.[0],
      pa?.[1],
      pa?.[2],
      pb?.[0],
      pb?.[1],
      pb?.[2]
    ];
  }
  /** Nested (array/object) part of the fingerprint: the fields an
   *  in-place edit can change without bumping Material._version. */
  _matNestedFingerprint(mat) {
    const p = mat.procedural && typeof mat.procedural === "object" ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    return [
      e || null,
      e?.[0],
      e?.[1],
      e?.[2],
      sc || null,
      sc?.[0],
      sc?.[1],
      sc?.[2],
      ss || null,
      ss?.[0],
      ss?.[1],
      ss?.[2],
      mat.tex || null,
      mat.normalMap || null,
      mat.metallicRoughnessMap || null,
      mat.emissiveMap || null,
      mat.occlusionMap || null,
      mat.roughnessMap || null,
      mat.metallicMap || null,
      p,
      p?.type,
      p?.scale,
      p?.strength,
      p?.detail,
      p?.seed,
      p?.contrast,
      pa || null,
      pa?.[0],
      pa?.[1],
      pa?.[2],
      pb || null,
      pb?.[0],
      pb?.[1],
      pb?.[2]
    ];
  }
  /** Compare the nested fingerprint fields in place (no array alloc):
   *  this runs per visible entity per frame on the batching path. */
  _nestedMatches(mat, n2) {
    const p = mat.procedural && typeof mat.procedural === "object" ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    const eq = (a, b) => a === b || a !== a && b !== b;
    return eq(e || null, n2[0]) && eq(e?.[0], n2[1]) && eq(e?.[1], n2[2]) && eq(e?.[2], n2[3]) && eq(sc || null, n2[4]) && eq(sc?.[0], n2[5]) && eq(sc?.[1], n2[6]) && eq(sc?.[2], n2[7]) && eq(ss || null, n2[8]) && eq(ss?.[0], n2[9]) && eq(ss?.[1], n2[10]) && eq(ss?.[2], n2[11]) && eq(mat.tex || null, n2[12]) && eq(mat.normalMap || null, n2[13]) && eq(mat.metallicRoughnessMap || null, n2[14]) && eq(mat.emissiveMap || null, n2[15]) && eq(mat.occlusionMap || null, n2[16]) && eq(mat.roughnessMap || null, n2[17]) && eq(mat.metallicMap || null, n2[18]) && eq(p, n2[19]) && eq(p?.type, n2[20]) && eq(p?.scale, n2[21]) && eq(p?.strength, n2[22]) && eq(p?.detail, n2[23]) && eq(p?.seed, n2[24]) && eq(p?.contrast, n2[25]) && eq(pa || null, n2[26]) && eq(pa?.[0], n2[27]) && eq(pa?.[1], n2[28]) && eq(pa?.[2], n2[29]) && eq(pb || null, n2[30]) && eq(pb?.[0], n2[31]) && eq(pb?.[1], n2[32]) && eq(pb?.[2], n2[33]);
  }
  /** True when FS_FAST shades this material identically to FS_MESH:
   *  no texture/normal-map/procedural and every extended Principled
   *  field at its default (specular 0.5 / ior 1.5 give F0 = 0.04). */
  _isSimpleMaterial(mat) {
    return !mat.tex && !mat.normalMap && !mat.procedural && !mat.metallicRoughnessMap && !mat.roughnessMap && !mat.metallicMap && !mat.emissiveMap && !mat.occlusionMap && (mat.clearcoat ?? 0) <= 1e-3 && (mat.sheen ?? 0) <= 1e-3 && (mat.subsurface ?? 0) <= 1e-3 && (mat.transmission ?? 0) <= 1e-3 && (mat.anisotropy ?? 0) <= 1e-3 && Math.abs((mat.specular ?? 0.5) - 0.5) <= 1e-3 && Math.abs((mat.ior ?? 1.5) - 1.5) <= 1e-3;
  }
  /** Lazily compile the fast simple-material program (once). */
  _fastProgram() {
    if (!this._fastTried) {
      this._fastTried = true;
      if (!this._meshIsFallback && FS_FAST) {
        this.pFast = this._compile(VS_MESH_BASIC, FS_FAST, "pbr-fast");
      }
    }
    return this.pFast;
  }
  /** Short stable id for a batch-key string: batchMap keys stay tiny
   *  (hashing a 200-char material key per entity per frame adds up). */
  _matKeyId(key, entry, slot) {
    if (key === null) {
      if (entry) entry[slot] = null;
      return null;
    }
    let id = this._matKeyIds?.get(key);
    if (!id) {
      id = "m" + ++this._matKeySeq;
      (this._matKeyIds ?? (this._matKeyIds = /* @__PURE__ */ new Map())).set(key, id);
    }
    if (entry) entry[slot] = id;
    return id;
  }
  _materialBatchKey(mat, full) {
    const cacheable = mat && (typeof mat === "object" || typeof mat === "function");
    let entry = null;
    if (cacheable) {
      entry = (this._matKeyCache ?? (this._matKeyCache = /* @__PURE__ */ new WeakMap())).get(mat);
      const sameFp = (a, b) => a.length === b.length && a.every((v, i) => v === b[i] || v !== v && b[i] !== b[i]);
      if (entry) {
        const version = mat._version;
        const trusted = entry.trusted && typeof version === "number" && version === entry.version;
        if (trusted && this._nestedMatches(mat, entry.nested)) {
          const hit = full ? entry.full : entry.legacy;
          if (hit !== void 0) return hit;
        } else if (!trusted && sameFp(entry.fp, this._matFingerprint(mat))) {
          entry.version = version;
          entry.nested = this._matNestedFingerprint(mat);
          const hit = full ? entry.full : entry.legacy;
          if (hit !== void 0) return hit;
        } else {
          entry = null;
        }
      }
      if (!entry) {
        entry = {
          fp: this._matFingerprint(mat),
          nested: this._matNestedFingerprint(mat),
          version: mat._version,
          // instanceof, not __fourMaterial: a spread clone carries the
          // flag but its assignments never bump _version.
          trusted: mat instanceof Material,
          full: void 0,
          legacy: void 0
        };
        this._matKeyCache.set(mat, entry);
      }
    }
    const p = mat.procedural && typeof mat.procedural === "object" ? mat.procedural : null;
    let proc = "";
    if (p) {
      const pa = p.colorA, pb = p.colorB;
      proc = `${p.type}|${p.scale}|${p.strength}|${p.detail}|${p.seed}|${p.contrast}|${pa?.[0]},${pa?.[1]},${pa?.[2]}|${pb?.[0]},${pb?.[1]},${pb?.[2]}`;
    } else if (mat.procedural) {
      proc = "x";
    }
    const arr = (v, d) => v ? `${v[0]},${v[1]},${v[2]}` : d;
    let key = `${num(mat.metallic, 0, 0, 1)}|${num(mat.roughness, 0.55, 0.02, 1)}|${arr(mat.emissive, "0,0,0")}|${num(mat.emissiveIntensity, 1, 0, 64)}|${mat.flat ? 1 : 0}|${isDoubleSided(mat) ? 1 : 0}|${proc}`;
    if (!full) {
      const extended = (mat.clearcoat ?? 0) > 1e-3 || (mat.sheen ?? 0) > 1e-3 || (mat.subsurface ?? 0) > 1e-3 || (mat.transmission ?? 0) > 1e-3 || (mat.anisotropy ?? 0) > 1e-3 || Math.abs((mat.specular ?? 0.5) - 0.5) > 1e-3 || Math.abs((mat.ior ?? 1.5) - 1.5) > 1e-3 || (mat.opacity ?? 1) < 0.999;
      if (extended || mat.tex || mat.normalMap || proc && !this._procUniforms(this.pInst).length) key = null;
      return this._matKeyId(key, entry, "legacy");
    }
    key += `|${num(mat.specular, 0.5, 0, 1)}|${num(mat.ior, 1.5, 1, 2.5)}|${num(mat.transmission, 0, 0, 1)}|${num(mat.clearcoat, 0, 0, 1)}|${num(mat.clearcoatRoughness, 0.03, 0, 1)}|${num(mat.sheen, 0, 0, 1)}|${num(mat.sheenRoughness, 0.5, 0, 1)}|${arr(mat.sheenColor, "1,1,1")}|${num(mat.subsurface, 0, 0, 1)}|${arr(mat.subsurfaceColor, "1,0.35,0.2")}|${num(mat.anisotropy, 0, 0, 1)}|${num(mat.opacity, 1, 0, 1)}|t${this._texId(mat.tex)}|n${this._texId(mat.normalMap)}|${num(mat.normalScale, 1, 0, 8)}`;
    return this._matKeyId(key, entry, "full");
  }
  /** Decimated variant for dynamic-resolution shed, cached per source
   *  geometry. Only used for small-on-screen geometry (see _lodGeo), so
   *  the chunkier silhouette is sub-pixel at shed resolution. Returns
   *  null when decimation gains nothing. */
  _shedGeo(g, segs) {
    let entry = (this._shedGeoCache ?? (this._shedGeoCache = /* @__PURE__ */ new WeakMap())).get(g);
    if (!entry) {
      entry = {};
      this._shedGeoCache.set(g, entry);
    }
    if (entry[segs] === void 0) {
      let d = null;
      try {
        d = decimate(g, segs);
      } catch {
        d = null;
      }
      entry[segs] = d && d.indices.length < g.indices.length * 0.75 ? d : null;
    }
    return entry[segs];
  }
  /** Weld-by-position variant (cube 24 verts -> 8, averaged normals):
   *  vertex fetch dominates software rasterizers, and at shed
   *  resolution small-on-screen geometry reads the same. Cached;
   *  null when welding gains nothing. */
  _weldGeo(g) {
    let entry = (this._shedGeoCache ?? (this._shedGeoCache = /* @__PURE__ */ new WeakMap())).get(g);
    if (!entry) {
      entry = {};
      this._shedGeoCache.set(g, entry);
    }
    if (entry.weld === void 0) {
      entry.weld = null;
      const pos = g.positions, nor = g.normals, uv = g.uvs;
      const vCount = Math.floor(pos.length / 3);
      if (vCount > 8 && nor?.length >= vCount * 3 && uv?.length >= vCount * 2) {
        const map = /* @__PURE__ */ new Map();
        const P = [], N = [], U = [], counts = [];
        const remap2 = new Int32Array(vCount);
        for (let i = 0; i < vCount; i++) {
          const o = i * 3;
          const key = Math.round(pos[o] * 4096) + "," + Math.round(pos[o + 1] * 4096) + "," + Math.round(pos[o + 2] * 4096);
          let id = map.get(key);
          if (id === void 0) {
            id = counts.length;
            map.set(key, id);
            P.push(pos[o], pos[o + 1], pos[o + 2]);
            N.push(nor[o], nor[o + 1], nor[o + 2]);
            U.push(uv[i * 2], uv[i * 2 + 1]);
            counts.push(1);
          } else {
            N[id * 3] += nor[o];
            N[id * 3 + 1] += nor[o + 1];
            N[id * 3 + 2] += nor[o + 2];
            U[id * 2] += uv[i * 2];
            U[id * 2 + 1] += uv[i * 2 + 1];
            counts[id]++;
          }
          remap2[i] = id;
        }
        if (counts.length < vCount * 0.75) {
          for (let i = 0; i < counts.length; i++) {
            const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
            N[i * 3] /= l;
            N[i * 3 + 1] /= l;
            N[i * 3 + 2] /= l;
            U[i * 2] /= counts[i];
            U[i * 2 + 1] /= counts[i];
          }
          const idx = [];
          for (let i = 0; i + 2 < g.indices.length; i += 3) {
            const a = remap2[g.indices[i]], b = remap2[g.indices[i + 1]], c = remap2[g.indices[i + 2]];
            if (a !== b && b !== c && a !== c) idx.push(a, b, c);
          }
          if (idx.length >= 12) {
            entry.weld = {
              positions: new Float32Array(P),
              normals: new Float32Array(N),
              uvs: new Float32Array(U),
              indices: counts.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
              aabb: g.aabb
            };
          }
        }
      }
    }
    return entry.weld;
  }
  /** Geometry to draw for an entity: LOD pick shared by the per-entity
   *  and batched paths so batching never changes triangle counts. */
  _lodGeo(e, g, camPos, state) {
    const scale = state.resolutionScale ?? 1;
    if (scale <= 0.62 && state.lod !== false && g.indices?.length >= 36 && !(g.skinIndices && hasSkin(g) && this._rigOf(e)) && g.aabb) {
      const radius2 = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5 * Math.max(Math.abs(e.scale[0]), Math.abs(e.scale[1]), Math.abs(e.scale[2]));
      const dx = camPos[0] - e.world[12], dy = camPos[1] - e.world[13], dz = camPos[2] - e.world[14];
      const far = radius2 * 3.968;
      if (dx * dx + dy * dy + dz * dz > far * far) {
        const shed = g.indices.length > 72 ? this._shedGeo(g, scale <= 0.35 ? 2 : scale <= 0.45 ? 3 : 4) : scale <= 0.45 ? this._weldGeo(g) : null;
        if (shed) {
          this.stats.lods++;
          return shed;
        }
      }
    }
    if (state.lod === false || !g.lods?.length) return g;
    const wantSkin = hasSkin(g) && !!this._rigOf(e);
    if (wantSkin && !g.lods.some(hasSkin)) return g;
    const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5 * Math.max(Math.abs(e.scale[0]), Math.abs(e.scale[1]), Math.abs(e.scale[2]));
    const lod = pickLod(g, radius, Math.hypot(camPos[0] - e.world[12], camPos[1] - e.world[13], camPos[2] - e.world[14]));
    if (lod && !(wantSkin && !hasSkin(lod))) {
      this.stats.lods++;
      return lod;
    }
    return g;
  }
  /** Instanced VAO for a (representative) geometry, cached. The depth
   *  VAO shares the instance-matrix buffer but binds no colour/normal/uv
   *  attributes, so the shadow pass fetches only positions + matrices. */
  _batchVAO(geo2) {
    let cached = this.batchCache.get(geo2);
    if (cached) return cached;
    const gl = this.gl;
    const base = this._geo(geo2);
    if (!base) return null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const sizes = [3, 3, 2];
    for (let i = 0; i < 3; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, base.bufs[i]);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, 0, 0);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(16), gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    const cbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cbuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(3), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 3, gl.FLOAT, false, 12, 0);
    gl.vertexAttribDivisor(7, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, base.bufs[3]);
    gl.bindVertexArray(null);
    const depthVao = gl.createVertexArray();
    gl.bindVertexArray(depthVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, base.bufs[0]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, base.bufs[3]);
    gl.bindVertexArray(null);
    cached = { vao, depthVao, buf, cbuf, bufCap: 16, cbufCap: 3 };
    this.batchCache.set(geo2, cached);
    return cached;
  }
  /** Fill grow-only scratch with instance matrices (+ colours when a
   *  material is given) for batch items [{e, local}]. */
  _fillInstances(items, mat) {
    const needM = items.length * 16, needC = mat ? items.length * 3 : 0;
    if (!this._batchScratch || this._batchScratch.m.length < needM || this._batchScratch.c.length < needC) {
      this._batchScratch = {
        m: new Float32Array(Math.max(needM, this._batchScratch?.m.length || 1024)),
        c: new Float32Array(Math.max(needC, this._batchScratch?.c.length || 192))
      };
    }
    const matrices = this._batchScratch.m.subarray(0, needM);
    const colors = mat ? this._batchScratch.c.subarray(0, needC) : null;
    const tmp = this._batchTmp ?? (this._batchTmp = new Float32Array(16));
    for (let i = 0; i < items.length; i++) {
      const { e, local } = items[i];
      const base = items[i].color || mat?.color || [0.8, 0.8, 0.8];
      if (local) {
        m4.mul(tmp, e.world, local);
        matrices.set(tmp, i * 16);
      } else matrices.set(e.world, i * 16);
      if (colors) {
        const tint = e.userData?.tint;
        const b0 = Number.isFinite(base[0]) ? base[0] : 0;
        const b1 = Number.isFinite(base[1]) ? base[1] : 0;
        const b2 = Number.isFinite(base[2]) ? base[2] : 0;
        if (Array.isArray(tint)) {
          colors[i * 3] = b0 * (Number.isFinite(tint[0]) ? tint[0] : 0);
          colors[i * 3 + 1] = b1 * (Number.isFinite(tint[1]) ? tint[1] : 0);
          colors[i * 3 + 2] = b2 * (Number.isFinite(tint[2]) ? tint[2] : 0);
        } else {
          const t = Number.isFinite(tint) ? tint : 1;
          colors[i * 3] = b0 * t;
          colors[i * 3 + 1] = b1 * t;
          colors[i * 3 + 2] = b2 * t;
        }
      }
    }
    return { matrices, colors };
  }
  /** Upload instance buffers, growing capacity only when needed
   *  (bufferSubData in steady state instead of reallocating per batch). */
  _uploadInstances(cached, matrices, colors) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, cached.buf);
    if (matrices.length > cached.bufCap) {
      cached.bufCap = Math.max(matrices.length, cached.bufCap * 2);
      gl.bufferData(gl.ARRAY_BUFFER, cached.bufCap * 4, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, matrices);
    if (colors) {
      gl.bindBuffer(gl.ARRAY_BUFFER, cached.cbuf);
      if (colors.length > cached.cbufCap) {
        cached.cbufCap = Math.max(colors.length, cached.cbufCap * 2);
        gl.bufferData(gl.ARRAY_BUFFER, cached.cbufCap * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, colors);
    }
  }
  _indexType(g) {
    return g.indices instanceof Uint16Array ? this.gl.UNSIGNED_SHORT : this.gl.UNSIGNED_INT;
  }
  // ---------- skinning / rigs ----------
  _rigOf(e) {
    const rig = e.rig || e.mesh?.rig || null;
    return rig && rig.skinMatrices && rig.skinMatrices.length >= 16 ? rig : null;
  }
  /** Set uSkinEnabled/uBones for one draw. Bones beyond the rig's count (and
   *  beyond the 64-bone cap) upload as identity, so a stray index can never
   *  collapse a vertex to the origin. */
  _setSkin(prog, e, g) {
    const rig = hasSkin(g) ? this._rigOf(e) : null;
    if (!rig) {
      if (this._skinOn?.get(prog)) {
        this._u1(prog, "uSkinEnabled", 0);
        this._skinOn.set(prog, false);
      } else if (!this._skinOn?.has(prog)) {
        this._u1(prog, "uSkinEnabled", 0);
        (this._skinOn ?? (this._skinOn = /* @__PURE__ */ new Map())).set(prog, false);
      }
      return false;
    }
    if (!this._boneBuf) {
      this._boneBuf = new Float32Array(MAX_SKIN_BONES * 16);
      this._boneIdentity = new Float32Array(MAX_SKIN_BONES * 16);
      for (let i = 0; i < MAX_SKIN_BONES; i++) {
        const o = i * 16;
        this._boneIdentity[o] = this._boneIdentity[o + 5] = this._boneIdentity[o + 10] = this._boneIdentity[o + 15] = 1;
      }
    }
    const src = rig.skinMatrices;
    const n2 = Math.min(src.length - src.length % 16, MAX_SKIN_BONES * 16);
    this._boneBuf.set(this._boneIdentity);
    this._boneBuf.set(src.subarray ? src.subarray(0, n2) : src.slice(0, n2));
    const loc = this._loc(prog, "uBones[0]");
    if (loc) this.gl.uniformMatrix4fv(loc, false, this._boneBuf);
    this._u1(prog, "uSkinEnabled", 1);
    (this._skinOn ?? (this._skinOn = /* @__PURE__ */ new Map())).set(prog, true);
    return true;
  }
  /** AABB for frustum culling, or null to skip culling. Animated rigs use
   *  rig.bounds (posed bounds, transformed by the entity world matrix); a
   *  skinned entity without bounds is never culled — its static bind-pose
   *  AABB would falsely cull limbs swung outside it. */
  _cullAABB(scene, e) {
    const rig = e.rig || e.mesh?.rig || null;
    if (rig?.gltfWorldSpace === true && hasSkin(e.mesh?.geo)) return null;
    const b = rig?.bounds;
    let lo, hi;
    if (b && b.min && b.max && [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]].every(Number.isFinite)) {
      lo = b.min;
      hi = b.max;
    } else if (rig && hasSkin(e.mesh?.geo)) {
      return null;
    } else {
      const g = e.mesh?.geo;
      if (!g?.aabb) return null;
      lo = g.aabb[0];
      hi = g.aabb[1];
    }
    const out = this._cullScratch ?? (this._cullScratch = [[0, 0, 0], [0, 0, 0]]);
    const m = e.world;
    const cx = (lo[0] + hi[0]) * 0.5, cy = (lo[1] + hi[1]) * 0.5, cz = (lo[2] + hi[2]) * 0.5;
    const hx = (hi[0] - lo[0]) * 0.5, hy = (hi[1] - lo[1]) * 0.5, hz = (hi[2] - lo[2]) * 0.5;
    const wx = m[0] * cx + m[4] * cy + m[8] * cz + m[12];
    const wy = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
    const wz = m[2] * cx + m[6] * cy + m[10] * cz + m[14];
    const ex = Math.abs(m[0]) * hx + Math.abs(m[4]) * hy + Math.abs(m[8]) * hz;
    const ey = Math.abs(m[1]) * hx + Math.abs(m[5]) * hy + Math.abs(m[9]) * hz;
    const ez = Math.abs(m[2]) * hx + Math.abs(m[6]) * hy + Math.abs(m[10]) * hz;
    out[0][0] = wx - ex;
    out[0][1] = wy - ey;
    out[0][2] = wz - ez;
    out[1][0] = wx + ex;
    out[1][1] = wy + ey;
    out[1][2] = wz + ez;
    return out;
  }
  _texture(tex) {
    if (!tex) return null;
    const gl = this.gl;
    let e = this.texCache.get(tex);
    if (e && e.version === tex.version && e.tex) return e.tex;
    if (!tex.ready || !tex.image && !tex.pixels) return null;
    if (e) {
      gl.deleteTexture(e.tex);
    }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const pixels = tex.pixels;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tex.flipY === false ? false : true);
    if (pixels?.data && pixels.width && pixels.height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.width, pixels.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels.data);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.image);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap2 = tex.wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap2);
    this.texCache.set(tex, { tex: t, version: tex.version });
    return t;
  }
  releaseTexture(tex) {
    const e = this.texCache.get(tex);
    if (!e) return;
    this.gl.deleteTexture(e.tex);
    this.texCache.delete(tex);
  }
  // ---------- lighting ----------
  _collectLights(scene) {
    const points = [];
    let sun = null;
    const ambient = [0, 0, 0];
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      if (e.light.type === "sun") {
        if (!sun) sun = e;
      } else if (e.light.type === "point" || e.light.type === "spot") points.push(e);
      else if (e.light.type === "ambient" || e.light.type === "hemisphere") {
        const c = e.light.color, k = num(e.light.intensity, 0, 0, 1e5) * 0.3;
        ambient[0] += (Number.isFinite(c?.[0]) ? c[0] : 0) * k;
        ambient[1] += (Number.isFinite(c?.[1]) ? c[1] : 0) * k;
        ambient[2] += (Number.isFinite(c?.[2]) ? c[2] : 0) * k;
      }
    }
    const score = (e) => (Number.isFinite(e.light.intensity) ? e.light.intensity : 0) * (Number.isFinite(e.light.range) ? e.light.range : 1);
    points.sort((a, b) => score(b) - score(a));
    return { sun, points: points.slice(0, MAX_LIGHTS), ambient };
  }
  _sun(scene, lights) {
    if (lights.sun) {
      const l = lights.sun.light;
      const dir = m4.transformDir(lights.sun.world, l.direction);
      return { dir: vnorm(dir), color: l.color, intensity: num(l.intensity, 2.4, 0, 64), castShadow: l.castShadow };
    }
    const sky = scene.sky || {};
    return { dir: vnorm(sky.sunDir || [-0.45, 0.85, 0.3]), color: sky.sun || [1, 0.96, 0.88], intensity: num(sky.sunIntensity, 2.2, 0, 64), castShadow: true };
  }
  _setLightUniforms(prog, scene, sun, points, state, ambient = [0, 0, 0]) {
    const gl = this.gl;
    this._u3(prog, "uSunDir", sun.dir);
    this._u3c(prog, "uSunColor", sun.color);
    this._u1(prog, "uSunIntensity", sun.intensity);
    const shed = (state.resolutionScale ?? 1) <= 0.62;
    const deepShed = (state.resolutionScale ?? 1) <= 0.35;
    const n2 = Math.min(points.length, deepShed ? 2 : shed ? 4 : MAX_LIGHTS);
    const sc = this._lightScratch ?? (this._lightScratch = {
      pos: new Float32Array(MAX_LIGHTS * 3),
      col: new Float32Array(MAX_LIGHTS * 3),
      par: new Float32Array(MAX_LIGHTS * 2),
      pp: new Float32Array(MAX_PROBES * 3),
      pc: new Float32Array(MAX_PROBES * 3),
      pr: new Float32Array(MAX_PROBES)
    });
    const { pos, col, par } = sc;
    pos.fill(0);
    col.fill(0);
    par.fill(0);
    for (let i = 0; i < n2; i++) {
      const e = points[i];
      const p = m4.transformPoint(e.world, [0, 0, 0]);
      pos[i * 3] = p[0];
      pos[i * 3 + 1] = p[1];
      pos[i * 3 + 2] = p[2];
      const l = e.light, c = l.color;
      col[i * 3] = Number.isFinite(c?.[0]) ? c[0] : 0;
      col[i * 3 + 1] = Number.isFinite(c?.[1]) ? c[1] : 0;
      col[i * 3 + 2] = Number.isFinite(c?.[2]) ? c[2] : 0;
      par[i * 2] = num(l.intensity, 0, 0, 1e5);
      par[i * 2 + 1] = num(l.range, 0, 0, 1e5);
    }
    if (n2 > 0) {
      let loc = this._loc(prog, "uPointPos[0]");
      if (loc) gl.uniform3fv(loc, pos);
      loc = this._loc(prog, "uPointColor[0]");
      if (loc) gl.uniform3fv(loc, col);
      loc = this._loc(prog, "uPointParam[0]");
      if (loc) gl.uniform2fv(loc, par);
    }
    this._ui(prog, "uNumPoints", n2);
    const probes = state.gi === false ? [] : scene._gi?.probes || [];
    const pn = Math.min(probes.length, deepShed ? 2 : shed ? 4 : MAX_PROBES);
    if (pn > 0) {
      const { pp, pc, pr } = sc;
      pp.fill(0);
      pc.fill(0);
      pr.fill(0);
      for (let i = 0; i < pn; i++) {
        const p = probes[i]?.pos, c = probes[i]?.color;
        pp[i * 3] = Number.isFinite(p?.[0]) ? p[0] : 0;
        pp[i * 3 + 1] = Number.isFinite(p?.[1]) ? p[1] : 0;
        pp[i * 3 + 2] = Number.isFinite(p?.[2]) ? p[2] : 0;
        pc[i * 3] = Number.isFinite(c?.[0]) ? c[0] : 0;
        pc[i * 3 + 1] = Number.isFinite(c?.[1]) ? c[1] : 0;
        pc[i * 3 + 2] = Number.isFinite(c?.[2]) ? c[2] : 0;
        pr[i] = num(probes[i]?.radius, 0, 0, 1e5);
      }
      let loc = this._loc(prog, "uProbePos[0]");
      if (loc) gl.uniform3fv(loc, pp);
      loc = this._loc(prog, "uProbeColor[0]");
      if (loc) gl.uniform3fv(loc, pc);
      loc = this._loc(prog, "uProbeRadius[0]");
      if (loc) gl.uniform1fv(loc, pr);
    }
    this._ui(prog, "uNumProbes", pn);
    this._u1(prog, "uGIStrength", num(state.giStrength, 0.85, 0, 4));
    const amb = ambient, top = scene.sky?.top, bot = scene.sky?.bottom;
    const skyC = this._skyColScratch ?? (this._skyColScratch = [0, 0, 0]), gndC = this._gndColScratch ?? (this._gndColScratch = [0, 0, 0]);
    for (let k = 0; k < 3; k++) {
      skyC[k] = (Number.isFinite(top?.[k]) ? top[k] : 0) + amb[k];
      gndC[k] = (Number.isFinite(bot?.[k]) ? bot[k] : 0) + amb[k] * 0.6;
    }
    this._u3c(prog, "uSkyCol", skyC);
    this._u3c(prog, "uGroundCol", gndC);
  }
  _legacyShadowVP(sun, camPos, ext, size, out) {
    const center = [0, 1, 2].map((k) => Number.isFinite(camPos?.[k]) ? camPos[k] : 0);
    const eye = [center[0] + sun.dir[0] * 70, center[1] + sun.dir[1] * 70, center[2] + sun.dir[2] * 70];
    const view = M4(), proj = M4();
    m4.lookAt(view, eye, center, [0, 1, 0]);
    const texelWorld = 2 * ext / Math.max(1, size);
    const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]];
    const lx = center[0] * right[0] + center[1] * right[1] + center[2] * right[2];
    const ly = center[0] * up[0] + center[1] * up[1] + center[2] * up[2];
    const dx = Math.round(lx / texelWorld) * texelWorld - lx;
    const dy = Math.round(ly / texelWorld) * texelWorld - ly;
    const snappedCenter = center.map((v, k) => v + right[k] * dx + up[k] * dy);
    const snappedEye = eye.map((v, k) => v + right[k] * dx + up[k] * dy);
    m4.lookAt(view, snappedEye, snappedCenter, [0, 1, 0]);
    m4.ortho(proj, -ext, ext, -ext, ext, 1, 160);
    return m4.mul(out, proj, view);
  }
  _cascadeVP(cam, sun, near, far, size, out) {
    const aspect = (this.canvas?.width || 1) / Math.max(1, this.canvas?.height || 1);
    const fov = num(cam?.fov, 52, 8, 150) * Math.PI / 180;
    const tan = Math.tan(fov * 0.5);
    const eye = Array.isArray(cam?.pos) ? cam.pos : [0, 2, 10];
    const view = cam?.view;
    const right = view ? [view[0], view[4], view[8]] : [1, 0, 0];
    const up = view ? [view[1], view[5], view[9]] : [0, 1, 0];
    const fwd = view ? [-view[2], -view[6], -view[10]] : [0, 0, -1];
    const corners = [];
    for (const dist of [near, far]) {
      const hh = tan * dist, hw = hh * aspect;
      const cx = eye[0] + fwd[0] * dist, cy = eye[1] + fwd[1] * dist, cz = eye[2] + fwd[2] * dist;
      for (const sy of [-1, 1]) for (const sx of [-1, 1]) {
        corners.push([
          cx + right[0] * hw * sx + up[0] * hh * sy,
          cy + right[1] * hw * sx + up[1] * hh * sy,
          cz + right[2] * hw * sx + up[2] * hh * sy
        ]);
      }
    }
    const center = [0, 0, 0];
    for (const c of corners) {
      center[0] += c[0];
      center[1] += c[1];
      center[2] += c[2];
    }
    center[0] /= 8;
    center[1] /= 8;
    center[2] /= 8;
    const lightEye = [center[0] + sun.dir[0] * 90, center[1] + sun.dir[1] * 90, center[2] + sun.dir[2] * 90];
    const lightView = M4(), proj = M4();
    m4.lookAt(lightView, lightEye, center, [0, 1, 0]);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const c of corners) {
      const x = lightView[0] * c[0] + lightView[4] * c[1] + lightView[8] * c[2] + lightView[12];
      const y = lightView[1] * c[0] + lightView[5] * c[1] + lightView[9] * c[2] + lightView[13];
      const z = lightView[2] * c[0] + lightView[6] * c[1] + lightView[10] * c[2] + lightView[14];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const pad = Math.max(1.5, (far - near) * 0.08);
    minX -= pad;
    maxX += pad;
    minY -= pad;
    maxY += pad;
    const texelX = (maxX - minX) / Math.max(1, size);
    const texelY = (maxY - minY) / Math.max(1, size);
    minX = Math.floor(minX / texelX) * texelX;
    maxX = Math.ceil(maxX / texelX) * texelX;
    minY = Math.floor(minY / texelY) * texelY;
    maxY = Math.ceil(maxY / texelY) * texelY;
    const zNear = Math.max(0.5, -maxZ - 40);
    const zFar = Math.max(zNear + 1, -minZ + 40);
    m4.ortho(proj, minX, maxX, minY, maxY, zNear, zFar);
    return m4.mul(out, proj, lightView);
  }
  _drawShadowCasters(scene, state, camPos, lightVP, instDepth) {
    const gl = this.gl;
    const planes = frustumPlanes(lightVP);
    const singles = [], groups = /* @__PURE__ */ new Map();
    const canonMemo = /* @__PURE__ */ new Map();
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.mesh?.geo) continue;
      if (e.mesh.material?.castShadow === false) continue;
      const aabb = this._cullAABB(scene, e);
      if (aabb && !aabbInFrustum(planes, aabb[0], aabb[1])) continue;
      const skinnedRig = hasSkin(e.mesh.geo) && !!this._rigOf(e);
      if (!instDepth || skinnedRig) {
        singles.push(e);
        continue;
      }
      const casterGeo = this._lodGeo(e, e.mesh.geo, camPos, state);
      let canon = canonMemo.get(casterGeo);
      if (!canon) {
        canon = this._canonical(casterGeo);
        canonMemo.set(casterGeo, canon);
      }
      const mirrored = isMirrored(e.world);
      const gkey = canon.key + (mirrored ? "|m" : "");
      let group = groups.get(gkey);
      if (!group) {
        group = { geo: canon.geo, items: [], mirrored };
        groups.set(gkey, group);
      }
      group.items.push({ e, local: canon.local });
    }
    for (const [key, group] of groups) {
      if (group.items.length < 2) {
        singles.push(group.items[0].e);
        groups.delete(key);
      }
    }
    gl.useProgram(this.pDepth);
    this._um4(this.pDepth, "uLightVP", lightVP);
    let frontCW = false;
    for (const e of singles) {
      const worldSpaceSkin = hasSkin(e.mesh.geo) && this._rigOf(e)?.gltfWorldSpace === true;
      const mirrored = worldSpaceSkin ? false : isMirrored(e.world);
      if (mirrored !== frontCW) {
        gl.frontFace(mirrored ? gl.CW : gl.CCW);
        frontCW = mirrored;
      }
      this._um4(this.pDepth, "uModel", worldSpaceSkin ? IDENTITY_MAT4 : e.world);
      this._setSkin(this.pDepth, e, e.mesh.geo);
      const entry = this._geo(e.mesh.geo);
      if (!entry) continue;
      gl.bindVertexArray(entry.vao);
      gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(e.mesh.geo), 0);
      this.stats.drawCalls++;
    }
    if (groups.size) {
      gl.useProgram(instDepth);
      this._um4(instDepth, "uLightVP", lightVP);
      for (const group of groups.values()) {
        const entry = this._geo(group.geo);
        const cached = entry && this._batchVAO(group.geo);
        if (!cached) continue;
        if (!!group.mirrored !== frontCW) {
          gl.frontFace(group.mirrored ? gl.CW : gl.CCW);
          frontCW = !!group.mirrored;
        }
        const { matrices } = this._fillInstances(group.items, null);
        gl.bindVertexArray(cached.depthVao);
        this._uploadInstances(cached, matrices, null);
        gl.drawElementsInstanced(gl.TRIANGLES, entry.count, this._indexType(group.geo), 0, group.items.length);
        this.stats.drawCalls++;
        this.stats.instances += group.items.length;
      }
    }
  }
  // ---------- shadow ----------
  _renderShadow(scene, state, sun, cam = {}) {
    const gl = this.gl;
    if (!this.pDepth) return;
    const camPos = Array.isArray(cam?.pos) ? cam.pos : Array.isArray(cam) ? cam : [0, 0, 0];
    const rawSize = num(state.shadowSize, 1024);
    const cascades = Math.max(1, Math.min(3, Math.floor(state.shadowCascades || 1)));
    const maxTex = this._maxTex || 4096;
    let size = Math.min(clamp(Math.floor(rawSize > 0 ? rawSize : 1024), 128, 4096), maxTex);
    if (size * cascades > maxTex) size = Math.max(128, Math.floor(maxTex / cascades));
    if (size !== this._shadowSize || cascades !== this._cascadeCount) {
      this._shadowSize = size;
      this._cascadeCount = cascades;
      this._initShadow();
    }
    size = this._shadowSize || size;
    const atlasW = this._shadowAtlasW || size;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, atlasW, size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.75, 3);
    const instDepth = state.batching !== false ? this._instDepthProgram() : null;
    const rawExt = num(state.shadowExtent, 40);
    const ext = clamp(rawExt > 0 ? rawExt : 40, 1, 1e3);
    const shadowFar = clamp(num(state.shadowDistance, 96), 16, 400);
    const near = clamp(num(cam?.near, 0.1), 0.05, 10);
    const splits = cascades > 1 ? cascadeSplits(near, shadowFar, cascades) : [shadowFar];
    this._cascadeSplits = [splits[0] || shadowFar, splits[1] || shadowFar, splits[2] || shadowFar];
    const vps = [this.shadowVP, this.shadowVP1, this.shadowVP2];
    for (let i = 0; i < cascades; i++) {
      gl.viewport(i * size, 0, size, size);
      if (cascades === 1) this._legacyShadowVP(sun, camPos, ext, size, vps[0]);
      else {
        const sliceNear = i === 0 ? near : splits[i - 1];
        const sliceFar = splits[i];
        this._cascadeVP(cam, sun, sliceNear, sliceFar, size, vps[i]);
      }
      this._drawShadowCasters(scene, state, camPos, vps[i], instDepth);
    }
    if (cascades < 2) this.shadowVP1.set(this.shadowVP);
    if (cascades < 3) this.shadowVP2.set(cascades < 2 ? this.shadowVP : this.shadowVP1);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    this._shadowValid = true;
  }
  _uploadShadowUniforms(prog) {
    this._um4(prog, "uShadowVP", this.shadowVP);
    this._um4(prog, "uShadowVP1", this.shadowVP1 || this.shadowVP);
    this._um4(prog, "uShadowVP2", this.shadowVP2 || this.shadowVP);
    this._ui(prog, "uCascadeCount", this._cascadeCount || 1);
    this._u3(prog, "uCascadeSplits", this._cascadeSplits || [40, 80, 120]);
    this._u1(prog, "uShadowTexel", 1 / (this._shadowSize || 1024));
  }
  _uploadPixels(pixels, opts = {}) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, opts.flipY !== false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.width, pixels.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels.data);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (opts.mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opts.mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  _ensureIBL(scene) {
    const gl = this.gl;
    const src = scene?.environment;
    if (!src) {
      this._ibl = null;
      return null;
    }
    const key = `${this._texId(src)}:${src.version || 0}`;
    if (this._ibl?.key === key) return this._ibl;
    const pixels = pixelsFromSource(src);
    if (!pixels) {
      this._ibl = null;
      return null;
    }
    if (this._ibl) {
      if (this._ibl.irradiance) gl.deleteTexture(this._ibl.irradiance);
      if (this._ibl.prefilter) gl.deleteTexture(this._ibl.prefilter);
      if (this._ibl.brdf) gl.deleteTexture(this._ibl.brdf);
    }
    try {
      const irr = floatToRGBA16(buildIrradiance(pixels, 32, 16, 20));
      const levels = buildPrefilter(pixels, 128, 12);
      const lut = buildBrdfLut(64, 24);
      const irradiance = this._uploadPixels(irr, { flipY: true });
      const prefilter = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, prefilter);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (let i = 0; i < levels.length; i++) {
        const packed = floatToRGBA16(levels[i]);
        gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA, packed.width, packed.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, packed.data);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, levels.length - 1);
      const brdf = this._uploadPixels(lut, { flipY: false });
      this._ibl = {
        key,
        irradiance,
        prefilter,
        brdf,
        maxLod: Math.max(0, levels.length - 1)
      };
      return this._ibl;
    } catch (err) {
      console.warn(`Four.js: IBL build failed \u2014 ${err?.message || err}`);
      this._ibl = null;
      return null;
    }
  }
  _metalRoughMap(mat) {
    return mat?.metallicRoughnessMap || null;
  }
  _bindMaterialMaps(prog, mat) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    const tex = this._texture(mat.tex);
    this._u1(prog, "uTexEnabled", tex ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE2);
    const nmap = this._texture(mat.normalMap);
    this._u1(prog, "uNormalEnabled", nmap ? 1 : 0);
    this._u1(prog, "uNormalScale", num(mat.normalScale, 1, 0, 8));
    gl.bindTexture(gl.TEXTURE_2D, nmap);
    gl.activeTexture(gl.TEXTURE4);
    const mr = this._texture(this._metalRoughMap(mat));
    this._ui(prog, "uMetalRoughMap", 4);
    this._u1(prog, "uMetalRoughEnabled", mr ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, mr);
    gl.activeTexture(gl.TEXTURE9);
    const roughMap = mr ? null : this._texture(mat.roughnessMap);
    this._ui(prog, "uRoughnessMap", 9);
    this._u1(prog, "uRoughnessMapEnabled", roughMap ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, roughMap);
    gl.activeTexture(gl.TEXTURE10);
    const metalMap = mr ? null : this._texture(mat.metallicMap);
    this._ui(prog, "uMetallicMap", 10);
    this._u1(prog, "uMetallicMapEnabled", metalMap ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, metalMap);
    const mask = mat.alphaMode === "MASK" || mat.alphaMode === "mask";
    this._u1(prog, "uAlphaMask", mask ? 1 : 0);
    this._u1(prog, "uAlphaCutoff", num(mat.alphaCutoff, 0.5, 0, 1));
    gl.activeTexture(gl.TEXTURE5);
    const em = this._texture(mat.emissiveMap);
    this._ui(prog, "uEmissiveMap", 5);
    this._u1(prog, "uEmissiveMapEnabled", em ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, em);
    gl.activeTexture(gl.TEXTURE6);
    const ao = this._texture(mat.occlusionMap);
    this._ui(prog, "uOcclusionMap", 6);
    this._u1(prog, "uOcclusionEnabled", ao ? 1 : 0);
    this._u1(prog, "uOcclusionStrength", num(mat.occlusionStrength, 1, 0, 1));
    gl.bindTexture(gl.TEXTURE_2D, ao);
  }
  // ---------- main ----------
  render(scene, cam, state = {}) {
    const gl = this.gl;
    if (!gl || this._lost || this._noGL) return;
    for (let i = 0; i < 11; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(gl.TEXTURE0);
    const canvas = this.canvas;
    const W = canvas.width, H = canvas.height;
    if (W < 2 || H < 2) return;
    this.stats.drawCalls = 0;
    this.stats.tris = 0;
    this.stats.instances = 0;
    this.stats.lods = 0;
    this.stats.culled = 0;
    scene.evaluate();
    const scale = clamp(num(state.resolutionScale, 1, 0.15, 1), 0.15, 1);
    const maxTex = this._maxTex || 4096;
    const RW = Math.min(maxTex, Math.max(2, Math.floor(W * scale)));
    const RH = Math.min(maxTex, Math.max(2, Math.floor(H * scale)));
    this._ensureTargets(RW, RH, W, H, {
      bloom: !!state.bloom,
      ssao: !!state.ssao,
      ssr: !!state.ssr,
      // LDR intermediate for FXAA, and for the render-res composite +
      // blit upscale whenever dynamic resolution is below canvas size.
      ldr: !!state.fxaa || scale < 0.999,
      fxaa: !!state.fxaa && scale < 0.999,
      // Half-float scene target only above shed: at low scale bloom is
      // already shed and RGBA8 writes/reads are far cheaper on
      // software GPUs (HDR highlights clip, ACES still applies).
      hdr: scale > 0.62
    });
    if (!this._targets) return;
    const t = this._targets;
    const lights = this._collectLights(scene);
    const sun = this._sun(scene, lights);
    const giEvery = Math.max(1, Math.floor(num(state.giEvery, 4, 1, 1024)));
    if (state.gi !== false && (this._giFrame++ % giEvery === 0 || !scene._gi?.probes?.length)) scene.buildGI();
    if (state.shadows) {
      const every = Math.max(1, Math.floor(state.shadowEvery) || 1);
      this._shadowFrame = (this._shadowFrame || 0) + 1;
      const wantCascades = Math.max(1, Math.min(3, Math.floor(state.shadowCascades || 1)));
      const rawSize = num(state.shadowSize, 1024);
      const maxTex2 = this._maxTex || 4096;
      let wantSize = Math.min(clamp(Math.floor(rawSize > 0 ? rawSize : 1024), 128, 4096), maxTex2);
      if (wantSize * wantCascades > maxTex2) wantSize = Math.max(128, Math.floor(maxTex2 / wantCascades));
      if (!this._shadowValid || every === 1 || this._shadowFrame % every === 0 || wantSize !== this._shadowSize || wantCascades !== this._cascadeCount) {
        this._renderShadow(scene, state, sun, cam);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene.fbo);
    const needNormal = !!(state.ssao || state.ssr);
    gl.drawBuffers(needNormal ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.viewport(0, 0, RW, RH);
    const bg = scene.background;
    gl.clearColor(
      Number.isFinite(bg?.[0]) ? bg[0] : 0.05,
      Number.isFinite(bg?.[1]) ? bg[1] : 0.06,
      Number.isFinite(bg?.[2]) ? bg[2] : 0.08,
      1
    );
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    this._drawSky(scene, cam, sun, state, RW, RH);
    gl.drawBuffers(needNormal ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0, gl.NONE]);
    this._drawMeshes(scene, cam, sun, lights, state);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    this._drawParticles(scene, cam, state);
    this._drawLines(state.lines, cam);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this._post(scene, cam, sun, state, t, RW, RH, W, H, scale);
    if (state.paceFrames) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = this._pacePx ?? (this._pacePx = new Uint8Array(4));
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
  }
  _drawSky(scene, cam, sun, state, W, H) {
    if (!this.pSky) this.pSky = this._compile(VS_SKY, FS_SKY, "sky");
    if (!this.pSky || state.sky === false) return;
    const gl = this.gl;
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pSky);
    this._um4(this.pSky, "uInvVP", this._invVP || m4.invert(M4(), m4.mul(M4(), cam.proj, cam.view)));
    this._u3c(this.pSky, "uSkyTop", scene.sky?.top);
    this._u3c(this.pSky, "uSkyBot", scene.sky?.bottom);
    this._u3c(this.pSky, "uSunColor", sun.color);
    this._u3(this.pSky, "uSunDir", sun.dir);
    this._u1(this.pSky, "uSunI", sun.intensity);
    this._u1(this.pSky, "uStars", num(scene.sky?.stars, 0, 0, 100));
    this._u1(this.pSky, "uTime", shaderTime(state.time));
    this._u1(this.pSky, "uSkyQuality", (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
    gl.bindVertexArray(this._postVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    this.stats.drawCalls++;
  }
  _drawMeshes(scene, cam, sun, lights, state) {
    const gl = this.gl;
    const planes = frustumPlanes(m4.mul(M4(), cam.proj, cam.view));
    const camPos = cam.pos;
    const opaque = [], transparent = [], batchMap = /* @__PURE__ */ new Map();
    const matKeyMemo = /* @__PURE__ */ new Map();
    const canonMemo = /* @__PURE__ */ new Map();
    const shed = (state.resolutionScale ?? 1) <= 0.62;
    const instLegacyProg = state.batching !== false && shed ? this.pInst : null;
    let instFullProg = null, instFullResolved = false;
    const getInstFull = () => {
      if (!instFullResolved) {
        instFullResolved = true;
        instFullProg = state.batching !== false ? this._instFullProgram() : null;
      }
      return instFullProg;
    };
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.mesh?.geo) continue;
      const g = e.mesh.geo;
      const aabb = this._cullAABB(scene, e);
      if (aabb && state.culling !== false && !aabbInFrustum(planes, aabb[0], aabb[1])) {
        this.stats.culled++;
        continue;
      }
      const mat = e.mesh.material || {};
      if (mat.transparent && mat.opacity < 0.999) {
        transparent.push(e);
        continue;
      }
      const skinnedRig = hasSkin(g) && !!this._rigOf(e);
      let matKey = null, batchProg = null, batchFull = false;
      if (!skinnedRig && (instLegacyProg || state.batching !== false)) {
        let memo = matKeyMemo.get(mat);
        if (!memo) {
          memo = [void 0, void 0];
          matKeyMemo.set(mat, memo);
        }
        if (instLegacyProg) {
          if (memo[0] === void 0) memo[0] = this._materialBatchKey(mat, false);
          matKey = memo[0];
          if (matKey !== null) batchProg = instLegacyProg;
        }
        if (matKey === null && getInstFull()) {
          if (memo[1] === void 0) memo[1] = this._materialBatchKey(mat, true);
          matKey = memo[1];
          if (matKey !== null) {
            batchProg = instFullProg;
            batchFull = true;
          }
        }
      }
      if (matKey !== null) {
        const lodGeo = this._lodGeo(e, g, camPos, state);
        let canon = canonMemo.get(lodGeo);
        if (!canon) {
          canon = this._canonical(lodGeo);
          canonMemo.set(lodGeo, canon);
        }
        const d2 = shed ? (e.world[12] - camPos[0]) ** 2 + (e.world[13] - camPos[1]) ** 2 + (e.world[14] - camPos[2]) ** 2 : 0;
        const mirrored = isMirrored(e.world);
        const key = canon.key + "|" + (batchFull ? "F" : "L") + matKey + (mirrored ? "|m" : "");
        let batch = batchMap.get(key);
        if (!batch) {
          batch = { geo: canon.geo, mat, items: [], mirrored, prog: batchProg, full: batchFull };
          batchMap.set(key, batch);
        }
        batch.items.push({ e, local: canon.local, color: mat.color, lod: lodGeo !== g, d2 });
      } else opaque.push(e);
    }
    for (const [key, batch] of batchMap) {
      if (batch.items.length < 2) {
        if (batch.items[0].lod) this.stats.lods--;
        opaque.push(batch.items[0].e);
        batchMap.delete(key);
      }
    }
    const progFull = this._meshIsFallback ? this.pFallback : this.pMesh;
    const envSource = scene.environment || null;
    const ibl = envSource ? this._ensureIBL(scene) : null;
    const envTexture = ibl?.prefilter || (envSource ? this._texture(envSource) : null);
    const envImage = envSource?.image || envSource?.pixels;
    const envMaxLod = ibl ? ibl.maxLod : envImage ? Math.floor(Math.log2(Math.max(1, envImage.width || envImage.videoWidth || 1, envImage.height || envImage.videoHeight || 1))) : 0;
    const envIntensity = num(scene.environmentIntensity, 1, 0, 16);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, envTexture);
    if (ibl) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, ibl.irradiance);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, ibl.brdf);
    }
    gl.activeTexture(gl.TEXTURE0);
    let progFast = null, fastResolved = false;
    let currentProg = null;
    const setupDone = /* @__PURE__ */ new Set();
    const useProg = (prog, kind) => {
      if (prog !== currentProg) {
        gl.useProgram(prog);
        currentProg = prog;
      }
      if (setupDone.has(prog)) return;
      setupDone.add(prog);
      this._um4(prog, "uView", cam.view);
      this._um4(prog, "uProj", cam.proj);
      if (kind === "fallback") {
        this._u3(prog, "uSunDir", sun.dir);
        this._u3c(prog, "uSunColor", sun.color);
        this._u1(prog, "uSunIntensity", sun.intensity);
        this._u3c(prog, "uSkyCol", scene.sky?.top);
        this._u3c(prog, "uGroundCol", scene.sky?.bottom);
        return;
      }
      this._u3(prog, "uCamPos", camPos);
      this._u1(prog, "uShadowEnabled", state.shadows ? 1 : 0);
      this._ui(prog, "uShadowMap", 0);
      this._ui(prog, "uEnvironment", 3);
      this._u1(prog, "uEnvironmentEnabled", envTexture ? 1 : 0);
      this._u1(prog, "uEnvironmentIntensity", envIntensity);
      this._u1(prog, "uEnvironmentMaxLod", envMaxLod);
      this._ui(prog, "uIrradiance", 7);
      this._ui(prog, "uBrdfLUT", 8);
      this._u1(prog, "uIBLEnabled", ibl ? 1 : 0);
      if (kind === "full") {
        this._ui(prog, "uTex", 1);
        this._ui(prog, "uNormalMap", 2);
      }
      this._uploadShadowUniforms(prog);
      this._u1(prog, "uShadowQuality", (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
      this._u1(prog, "uShadeQuality", (state.resolutionScale ?? 1) <= 0.45 ? 1 : 0);
      this._u1(prog, "uTime", shaderTime(state.time));
      this._setLightUniforms(prog, scene, sun, lights.points, state, lights.ambient);
      if (state.shadows) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      }
    };
    let boundTex = void 0, boundNmap = void 0, cullOff = false, frontCW = false;
    const nmScratch = this._nmScratch ?? (this._nmScratch = new Float32Array(9));
    const tintScratch = this._tintScratch ?? (this._tintScratch = [0, 0, 0]);
    const drawEntity = (e) => {
      const mesh = e.mesh, mat = mesh.material || {};
      let g = this._lodGeo(e, mesh.geo, camPos, state);
      if (mat.flat) g = this._flatGeo(g);
      const worldSpaceSkin = hasSkin(g) && this._rigOf(e)?.gltfWorldSpace === true;
      const entry = this._geo(g);
      if (!entry) return;
      const wantCullOff = isDoubleSided(mat);
      if (wantCullOff !== cullOff) {
        if (wantCullOff) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);
        cullOff = wantCullOff;
      }
      const mirrored = worldSpaceSkin ? false : isMirrored(e.world);
      if (mirrored !== frontCW) {
        gl.frontFace(mirrored ? gl.CW : gl.CCW);
        frontCW = mirrored;
      }
      const baseColor = mat.color || [0.8, 0.8, 0.8];
      const tint = e.userData?.tint;
      let matColor = baseColor;
      if (Array.isArray(tint)) {
        tintScratch[0] = baseColor[0] * (tint[0] ?? 1);
        tintScratch[1] = baseColor[1] * (tint[1] ?? 1);
        tintScratch[2] = baseColor[2] * (tint[2] ?? 1);
        matColor = tintScratch;
      } else if (Number.isFinite(tint) && tint !== 1) {
        tintScratch[0] = baseColor[0] * tint;
        tintScratch[1] = baseColor[1] * tint;
        tintScratch[2] = baseColor[2] * tint;
        matColor = tintScratch;
      }
      if (!fastResolved && !this._meshIsFallback) {
        fastResolved = true;
        progFast = this._fastProgram();
      }
      const useFast = !!progFast && !(hasSkin(g) && this._rigOf(e)) && this._isSimpleMaterial(mat);
      const prog = useFast ? progFast : progFull;
      if (!this._meshIsFallback) {
        useProg(prog, useFast ? "fast" : "full");
        this._um4(prog, "uModel", worldSpaceSkin ? IDENTITY_MAT4 : e.world);
        if (!useFast) this._setSkin(prog, e, g);
        if (worldSpaceSkin) nmScratch.set(IDENTITY_MAT3);
        else normalMatrix(e.world, nmScratch);
        this._um3(prog, "uNormalMat", nmScratch);
        this._u3(prog, "uMatColor", matColor);
        this._u1(prog, "uMetallic", num(mat.metallic, 0, 0, 1));
        this._u1(prog, "uRoughness", num(mat.roughness, 0.55, 0.02, 1));
        this._u3(prog, "uEmissive", mat.emissive || [0, 0, 0]);
        this._u1(prog, "uEmissiveI", num(mat.emissiveIntensity, 1, 0, 64));
        if (useFast) {
          this._u1(prog, "uOpacity", num(mat.opacity, 1, 0, 1));
          gl.bindVertexArray(entry.vao);
          gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
          this.stats.drawCalls++;
          this.stats.tris += entry.count / 3;
          return;
        }
        this._uploadProcedural(prog, mat);
        this._uploadExtendedMaterial(prog, mat);
        this._bindMaterialMaps(prog, mat);
        gl.bindVertexArray(entry.vao);
        gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
        this.stats.drawCalls++;
        this.stats.tris += entry.count / 3;
      } else {
        useProg(prog, "fallback");
        this._um4(prog, "uModel", worldSpaceSkin ? IDENTITY_MAT4 : e.world);
        this._setSkin(prog, e, g);
        this._u3(prog, "uMatColor", matColor);
        this._uploadProcedural(prog, mat);
        gl.bindVertexArray(entry.vao);
        gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
        this.stats.drawCalls++;
        this.stats.tris += entry.count / 3;
      }
    };
    for (const e of opaque) drawEntity(e);
    if (batchMap.size) {
      this._drawBatches(batchMap, scene, cam, sun, lights, state);
      currentProg = null;
      boundTex = void 0;
      boundNmap = void 0;
      cullOff = false;
      frontCW = false;
    }
    if (transparent.length) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      cullOff = true;
      for (const e of transparent) drawEntity(e);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }
    gl.frontFace(gl.CCW);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
  _drawBatches(batchMap, scene, cam, sun, lights, state) {
    const gl = this.gl;
    if (!batchMap.size) return;
    const envSource = scene.environment || null;
    const ibl = envSource ? this._ensureIBL(scene) : null;
    const envTexture = ibl?.prefilter || (envSource ? this._texture(envSource) : null);
    const envImage = envSource?.image || envSource?.pixels;
    const envMaxLod = ibl ? ibl.maxLod : envImage ? Math.floor(Math.log2(Math.max(1, envImage.width || envImage.videoWidth || 1, envImage.height || envImage.videoHeight || 1))) : 0;
    const envIntensity = num(scene.environmentIntensity, 1, 0, 16);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, envTexture);
    if (ibl) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, ibl.irradiance);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, ibl.brdf);
    }
    let currentProg = null;
    const setupDone = /* @__PURE__ */ new Set();
    const useProg = (prog, full) => {
      if (prog !== currentProg) {
        gl.useProgram(prog);
        currentProg = prog;
      }
      if (setupDone.has(prog)) return;
      setupDone.add(prog);
      this._um4(prog, "uView", cam.view);
      this._um4(prog, "uProj", cam.proj);
      this._u3(prog, "uCamPos", cam.pos);
      this._u1(prog, "uShadowEnabled", state.shadows ? 1 : 0);
      this._uploadShadowUniforms(prog);
      this._u1(prog, "uShadowQuality", (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
      this._u1(prog, "uShadeQuality", (state.resolutionScale ?? 1) <= 0.45 ? 1 : 0);
      this._ui(prog, "uShadowMap", 0);
      this._ui(prog, "uEnvironment", 3);
      this._ui(prog, "uIrradiance", 7);
      this._ui(prog, "uBrdfLUT", 8);
      this._u1(prog, "uEnvironmentEnabled", envTexture ? 1 : 0);
      this._u1(prog, "uEnvironmentIntensity", envIntensity);
      this._u1(prog, "uEnvironmentMaxLod", envMaxLod);
      this._u1(prog, "uIBLEnabled", ibl ? 1 : 0);
      if (full) {
        this._ui(prog, "uTex", 1);
        this._ui(prog, "uNormalMap", 2);
        this._u1(prog, "uTime", shaderTime(state.time));
      }
      if (state.shadows) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      }
      this._setLightUniforms(prog, scene, sun, lights.points, state, lights.ambient);
    };
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);
    let cullOff = false, frontCW = false;
    for (const batch of batchMap.values()) {
      const items = batch.items;
      if (!items.length) continue;
      if ((state.resolutionScale ?? 1) <= 0.62 && items.length > 64) {
        items.sort((a, b) => a.d2 - b.d2);
      }
      const mat = batch.mat;
      const geo2 = mat.flat ? this._flatGeo(batch.geo) : batch.geo;
      const entry = this._geo(geo2);
      const cached = entry && this._batchVAO(geo2);
      if (!cached) continue;
      const prog = batch.prog, full = batch.full;
      if (!prog) continue;
      useProg(prog, full);
      this._u1(prog, "uMetallic", num(mat.metallic, 0, 0, 1));
      this._u1(prog, "uRoughness", num(mat.roughness, 0.55, 0.02, 1));
      this._u3(prog, "uEmissive", mat.emissive || [0, 0, 0]);
      this._u1(prog, "uEmissiveI", num(mat.emissiveIntensity, 1, 0, 64));
      this._uploadProcedural(prog, mat);
      if (full) {
        this._uploadExtendedMaterial(prog, mat);
        this._bindMaterialMaps(prog, mat);
      }
      const wantCullOff = isDoubleSided(mat);
      if (wantCullOff !== cullOff) {
        if (wantCullOff) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);
        cullOff = wantCullOff;
      }
      const mirrored = !!batch.mirrored;
      if (mirrored !== frontCW) {
        gl.frontFace(mirrored ? gl.CW : gl.CCW);
        frontCW = mirrored;
      }
      const { matrices, colors } = this._fillInstances(items, mat);
      gl.bindVertexArray(cached.vao);
      this._uploadInstances(cached, matrices, colors);
      gl.drawElementsInstanced(gl.TRIANGLES, entry.count, this._indexType(geo2), 0, items.length);
      this.stats.drawCalls++;
      this.stats.instances += items.length;
      this.stats.tris += entry.count / 3 * items.length;
    }
    if (cullOff) gl.enable(gl.CULL_FACE);
    if (frontCW) gl.frontFace(gl.CCW);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
  /** Free a particle system's GPU buffers (also pruned automatically in
   *  _drawParticles when a system leaves the scene). */
  releaseParticles(sys) {
    const e = this.partCache?.get(sys);
    if (!e) return;
    this.gl?.deleteVertexArray(e.vao);
    this.gl?.deleteBuffer(e.buf);
    this.partCache.delete(sys);
  }
  _drawParticles(scene, cam, state) {
    const gl = this.gl;
    const systems = scene.particleSystems || [];
    if (this.partCache.size > systems.length) {
      const live = new Set(systems);
      for (const sys of [...this.partCache.keys()]) {
        if (!live.has(sys)) this.releaseParticles(sys);
      }
    }
    if (!systems.some((sys) => sys.alive)) {
      this.stats.particles = 0;
      return;
    }
    if (!this.pPart) this.pPart = this._compile(VS_PART, FS_PART, "particles");
    if (!this.pPart) return;
    let total = 0;
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pPart);
    this._um4(this.pPart, "uView", cam.view);
    this._um4(this.pPart, "uProj", cam.proj);
    this._u3(this.pPart, "uRight", [cam.view[0], cam.view[4], cam.view[8]]);
    this._u3(this.pPart, "uUp", [cam.view[1], cam.view[5], cam.view[9]]);
    let blendMode = null;
    for (const sys of systems) {
      if (!sys.alive) continue;
      const mode = sys.blend === "alpha" || sys.blend === "normal" ? "alpha" : "additive";
      if (mode !== blendMode) {
        if (mode === "alpha") gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        else gl.blendFunc(gl.ONE, gl.ONE);
        blendMode = mode;
      }
      let e = this.partCache.get(sys);
      if (!e) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._corners);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, sys.data.byteLength, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribDivisor(1, 1);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 12);
        gl.vertexAttribDivisor(2, 1);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28);
        gl.vertexAttribDivisor(3, 1);
        gl.bindVertexArray(null);
        e = { vao, buf, cap: sys.data.length };
        this.partCache.set(sys, e);
      }
      gl.bindVertexArray(e.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
      const need = sys.alive * 8;
      if (need > e.cap) {
        e.cap = Math.max(need, e.cap * 2);
        gl.bufferData(gl.ARRAY_BUFFER, e.cap * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sys.data.subarray(0, need));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sys.alive);
      gl.bindVertexArray(null);
      total += sys.alive;
      this.stats.drawCalls++;
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    this.stats.particles = total;
  }
  _drawLines(flat, cam) {
    if (!flat || flat.length < 10) return;
    if (!this.pLines) this.pLines = this._compile(VS_LINES, FS_LINES, "lines");
    if (!this.pLines) return;
    const gl = this.gl;
    const verts = flat.length / 10;
    if (!this._lineVAO) {
      this._lineVAO = gl.createVertexArray();
      this._lineBuf = gl.createBuffer();
      gl.bindVertexArray(this._lineVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._lineBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 12);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this._lineBuf);
    const bytes = flat.length * 4;
    if (bytes > this._lineCap) {
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
      this._lineCap = bytes;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, flat);
    gl.useProgram(this.pLines);
    this._um4(this.pLines, "uView", cam.view);
    this._um4(this.pLines, "uProj", cam.proj);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this._lineVAO);
    gl.drawArrays(gl.LINES, 0, verts);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    this.stats.drawCalls++;
  }
  // ---------- post ----------
  _post(scene, cam, sun, state, t, RW, RH, W, H, scale = 1) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    if (!this.pComposite) {
      try {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.scene.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, RW, RH, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      } catch {
      }
      gl.depthMask(true);
      return;
    }
    const quad = () => {
      gl.bindVertexArray(this._postVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.stats.drawCalls++;
    };
    let bloomTex = null;
    if (state.bloom && this.pBright && this.pBlur && t.bloomA && t.bloomB) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.bloomA.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.bloomA.w, t.bloomA.h);
      gl.useProgram(this.pBright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.tex);
      this._ui(this.pBright, "uTex", 0);
      this._u1(this.pBright, "uThreshold", state.bloomThreshold ?? 0.75);
      quad();
      const blur = (src, dst, dx, dy) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        gl.useProgram(this.pBlur);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src.tex);
        this._ui(this.pBlur, "uTex", 0);
        this._u2(this.pBlur, "uDir", [dx / src.w, dy / src.h]);
        quad();
      };
      blur(t.bloomA, t.bloomB, 1, 0);
      blur(t.bloomB, t.bloomA, 0, 1);
      if ((state.bloomBlurPasses ?? 4) > 2) {
        blur(t.bloomA, t.bloomB, 1.5, 0);
        blur(t.bloomB, t.bloomA, 0, 1.5);
      }
      bloomTex = t.bloomA.tex;
    }
    let ssaoTex = null;
    if (state.ssao) {
      if (!this.pSSAO) this.pSSAO = this._compile(VS_POST, FS_SSAO, "ssao");
      if (!this.pSSAOBlur) this.pSSAOBlur = this._compile(VS_POST, FS_SSAO_BLUR, "ssao-blur");
    }
    if (state.ssao && this.pSSAO && this.pSSAOBlur && t.ssao && t.ssaoB && t.scene.normal) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssao.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.ssao.w, t.ssao.h);
      gl.useProgram(this.pSSAO);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.depth);
      this._ui(this.pSSAO, "uDepth", 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.normal);
      this._ui(this.pSSAO, "uNormal", 1);
      this._um4(this.pSSAO, "uInvProj", this._invProj || m4.invert(M4(), cam.proj));
      this._u2(this.pSSAO, "uTexel", [1 / t.ssao.w, 1 / t.ssao.h]);
      this._u1(this.pSSAO, "uRadius", state.ssaoRadius ?? 1.4);
      if (!this._kernelUploaded?.has(this.pSSAO)) {
        const kernel = this._ssaoKernel || (this._ssaoKernel = makeSSAOKernel());
        const kl = this._loc(this.pSSAO, "uKernel[0]");
        if (kl) gl.uniform3fv(kl, kernel);
        (this._kernelUploaded ?? (this._kernelUploaded = /* @__PURE__ */ new Set())).add(this.pSSAO);
      }
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssaoB.fbo);
      gl.viewport(0, 0, t.ssaoB.w, t.ssaoB.h);
      gl.useProgram(this.pSSAOBlur);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ssao.tex);
      this._ui(this.pSSAOBlur, "uTex", 0);
      this._u2(this.pSSAOBlur, "uTexel", [1 / t.ssaoB.w, 1 / t.ssaoB.h]);
      quad();
      ssaoTex = t.ssaoB.tex;
    }
    let ssrTex = null;
    if (state.ssr && !this.pSSR) this.pSSR = this._compile(VS_POST, FS_SSR, "ssr");
    if (state.ssr && this.pSSR && t.ssr && t.scene.normal) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssr.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.ssr.w, t.ssr.h);
      gl.useProgram(this.pSSR);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.tex);
      this._ui(this.pSSR, "uScene", 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.depth);
      this._ui(this.pSSR, "uDepth", 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.normal);
      this._ui(this.pSSR, "uNormal", 2);
      this._um4(this.pSSR, "uProj", cam.proj);
      this._um4(this.pSSR, "uInvProj", this._invProj || m4.invert(M4(), cam.proj));
      this._u3(this.pSSR, "uCamPos", cam.pos);
      this._u1(this.pSSR, "uMaxDist", state.ssrDistance ?? 22);
      this._u1(this.pSSR, "uTime", shaderTime(state.time));
      quad();
      ssrTex = t.ssr.tex;
    }
    if (state.fxaa && !this.pFXAA) this.pFXAA = this._compile(VS_POST, FS_FXAA, "fxaa");
    const useFxaa = !!(state.fxaa && this.pFXAA && t.ldr);
    const toLdr = !!(t.ldr && (useFxaa || scale < 0.999));
    gl.bindFramebuffer(gl.FRAMEBUFFER, toLdr ? t.ldr.fbo : null);
    if (toLdr) gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.viewport(0, 0, toLdr ? RW : W, toLdr ? RH : H);
    gl.useProgram(this.pComposite);
    const bind = (unit, tex, name) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      this._ui(this.pComposite, name, unit);
    };
    bind(0, t.scene.tex, "uScene");
    bind(1, t.scene.depth, "uDepth");
    bind(2, bloomTex || t.scene.tex, "uBloom");
    bind(3, ssaoTex || t.scene.tex, "uSSAO");
    bind(4, ssrTex || t.scene.tex, "uSSR");
    const vp = m4.mul(M4(), cam.proj, cam.view);
    const invVP = m4.invert(M4(), vp);
    this._invVP = invVP;
    this._um4(this.pComposite, "uInvVP", invVP);
    this._u3(this.pComposite, "uCamPos", cam.pos);
    this._u3(this.pComposite, "uSunDir", sun.dir);
    this._u3c(this.pComposite, "uSunColor", sun.color);
    this._u3c(this.pComposite, "uFogColor", scene.fog?.color);
    this._u1(this.pComposite, "uFogDensity", num(scene.fog?.density, 6e-3, 0, 1) * num(state.fogScale, 1, 0, 100));
    this._u1(this.pComposite, "uBloomStrength", bloomTex ? num(state.bloomStrength, 0.85, 0, 4) : 0);
    this._u1(this.pComposite, "uSSAOStrength", ssaoTex ? num(state.ssaoStrength, 0.7, 0, 1) : 0);
    this._u1(this.pComposite, "uSSRStrength", ssrTex ? num(state.ssrStrength, 0.5, 0, 2) : 0);
    this._u1(this.pComposite, "uVolumetric", state.volumetric ? num(state.volumetricStrength, 1, 0, 2) : 0);
    this._u1(this.pComposite, "uVignette", num(state.vignette, 0.28, 0, 1));
    this._u1(this.pComposite, "uGrain", num(state.grain, 0.015, 0, 0.2));
    this._u1(this.pComposite, "uChromatic", num(state.chromatic, 0, 0, 0.02));
    this._u1(this.pComposite, "uExposure", num(state.exposure, 1, 0.1, 4));
    this._u1(this.pComposite, "uSaturation", num(state.saturation, 1.1, 0, 2));
    this._u1(this.pComposite, "uContrast", num(state.contrast, 0.32, 0, 1));
    this._u1(this.pComposite, "uTemperature", num(state.temperature, 0, -1, 1));
    this._u1(this.pComposite, "uTime", shaderTime(state.time));
    this._u1(this.pComposite, "uCompositeQuality", scale <= 0.62 ? 1 : 0);
    quad();
    const blitPresent = (src) => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, src.w, src.h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      this.stats.drawCalls++;
    };
    if (useFxaa && scale < 0.999 && t.fxaa) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fxaa.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, RW, RH);
      gl.useProgram(this.pFXAA);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ldr.tex);
      this._ui(this.pFXAA, "uTex", 0);
      this._u2(this.pFXAA, "uTexel", [1 / RW, 1 / RH]);
      quad();
      blitPresent(t.fxaa);
    } else if (useFxaa) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(this.pFXAA);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ldr.tex);
      this._ui(this.pFXAA, "uTex", 0);
      this._u2(this.pFXAA, "uTexel", [1 / W, 1 / H]);
      quad();
    } else if (toLdr) {
      blitPresent(t.ldr);
    }
    gl.bindVertexArray(null);
    gl.depthMask(true);
  }
  dispose() {
    this.canvas.removeEventListener("webglcontextlost", this._onLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onRestored);
    const gl = this.gl;
    this._lost = true;
    if (!gl) return;
    for (const e of this.vaoCache.values()) {
      gl.deleteVertexArray(e.vao);
      for (const b of e.bufs) gl.deleteBuffer(b);
    }
    for (const e of this.texCache.values()) gl.deleteTexture(e.tex);
    for (const e of this.batchCache.values()) {
      gl.deleteVertexArray(e.vao);
      if (e.depthVao) gl.deleteVertexArray(e.depthVao);
      gl.deleteBuffer(e.buf);
      gl.deleteBuffer(e.cbuf);
    }
    for (const e of this.partCache.values()) {
      gl.deleteVertexArray(e.vao);
      gl.deleteBuffer(e.buf);
    }
    for (const p of [this.pMesh, this.pFallback, this.pFast, this.pInst, this.pInstFull, this.pDepth, this.pInstDepth, this.pPart, this.pSky, this.pLines, this.pBright, this.pBlur, this.pSSAO, this.pSSAOBlur, this.pSSR, this.pComposite, this.pFXAA]) {
      if (p) gl.deleteProgram(p);
    }
    if (this._targets) for (const k of Object.keys(this._targets)) this._freeTarget(this._targets[k]);
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
    if (this._ibl?.irradiance) gl.deleteTexture(this._ibl.irradiance);
    if (this._ibl?.prefilter) gl.deleteTexture(this._ibl.prefilter);
    if (this._ibl?.brdf) gl.deleteTexture(this._ibl.brdf);
    this._ibl = null;
    if (this._postVAO) gl.deleteVertexArray(this._postVAO);
    if (this._corners) gl.deleteBuffer(this._corners);
    if (this._lineVAO) gl.deleteVertexArray(this._lineVAO);
    if (this._lineBuf) gl.deleteBuffer(this._lineBuf);
    this.vaoCache.clear();
    this.texCache.clear();
    this.batchCache.clear();
    this.partCache.clear();
    this._targets = null;
    this._targetKey = null;
    this.shadowTex = null;
    this.shadowFbo = null;
    this._postVAO = null;
    this._corners = null;
    this._lineVAO = null;
    this._lineBuf = null;
    this._lineCap = 0;
    this.pMesh = this.pFallback = this.pFast = this.pInst = this.pInstFull = null;
    this.pDepth = this.pInstDepth = this.pPart = this.pSky = this.pLines = null;
    this.pBright = this.pBlur = this.pSSAO = this.pSSAOBlur = null;
    this.pSSR = this.pComposite = this.pFXAA = null;
  }
};
function vnorm(v) {
  const x = Number.isFinite(v?.[0]) ? v[0] : 0;
  const y = Number.isFinite(v?.[1]) ? v[1] : 0;
  const z = Number.isFinite(v?.[2]) ? v[2] : 0;
  const l = Math.hypot(x, y, z);
  if (!(l > 1e-6) || !Number.isFinite(l)) return vnorm([-0.45, 0.85, 0.3]);
  return [x / l, y / l, z / l];
}
function normalMatrix(m, out) {
  const a = m[0], b = m[1], c = m[2];
  const d = m[4], e = m[5], f = m[6];
  const g = m[8], h = m[9], i = m[10];
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  let det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-9) det = 1;
  const id = 1 / det;
  out[0] = A * id;
  out[1] = (c * h - b * i) * id;
  out[2] = (b * f - c * e) * id;
  out[3] = B * id;
  out[4] = (a * i - c * g) * id;
  out[5] = (c * d - a * f) * id;
  out[6] = C * id;
  out[7] = (b * g - a * h) * id;
  out[8] = (a * e - b * d) * id;
  return out;
}
function makeSSAOKernel() {
  const k = new Float32Array(16 * 3);
  for (let i = 0; i < 16; i++) {
    let x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random();
    const l = Math.hypot(x, y, z) || 1;
    x /= l;
    y /= l;
    z /= l;
    const scale = i < 4 ? 0.15 : 0.35 + Math.random() * 0.65;
    k[i * 3] = x * scale;
    k[i * 3 + 1] = y * scale;
    k[i * 3 + 2] = z * scale;
  }
  return k;
}

// src/constraints.js
var CONSTRAINT_TYPES = Object.freeze([
  "copyLocation",
  "copyRotation",
  "copyScale",
  "limitLocation",
  "limitRotation",
  "dampedTrack",
  "lookAt"
]);
var TARGET_TYPES = /* @__PURE__ */ new Set(["copyLocation", "copyRotation", "copyScale", "dampedTrack", "lookAt"]);
function normalizeAxes(axes) {
  if (axes == null) return [true, true, true];
  if (typeof axes === "string") {
    const s = axes.toLowerCase();
    return [s.includes("x"), s.includes("y"), s.includes("z")];
  }
  if (Array.isArray(axes)) {
    if (axes.some((a) => typeof a === "string")) {
      const s = axes.join("").toLowerCase();
      return [s.includes("x"), s.includes("y"), s.includes("z")];
    }
    return [axes[0] !== false, axes[1] !== false, axes[2] !== false];
  }
  if (typeof axes === "object") return [axes.x !== false, axes.y !== false, axes.z !== false];
  return [true, true, true];
}
function warnOnce(obj, key, msg) {
  if (obj[key]) return;
  obj[key] = true;
  console.warn(`Four.js: ${msg}`);
}
function resolveEntity(scene, ref) {
  if (ref == null) return null;
  const map = scene?.entities;
  if (typeof ref === "object") {
    if (Array.isArray(ref)) return null;
    if (map instanceof Map) return map.get(ref.id) || null;
    return ref.id != null ? ref : null;
  }
  if (map instanceof Map) {
    if (map.has(ref)) return map.get(ref);
    for (const e of map.values()) if (e.name === ref) return e;
  }
  return null;
}
var isPoint = (v) => Array.isArray(v) && v.length >= 3 && v.every((n2) => Number.isFinite(n2));
function quatFromBasis(xAxis, yAxis, zAxis) {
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
function decompose(m) {
  const f = (v) => Number.isFinite(v) ? v : 0;
  const cl = (v, lim) => Math.max(-lim, Math.min(lim, v));
  const position = [cl(f(m?.[12]), 1e7), cl(f(m?.[13]), 1e7), cl(f(m?.[14]), 1e7)];
  const cols = [[f(m?.[0]), f(m?.[1]), f(m?.[2])], [f(m?.[4]), f(m?.[5]), f(m?.[6])], [f(m?.[8]), f(m?.[9]), f(m?.[10])]];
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
  const det = v3.dot(axes[0], v3.cross(axes[1], axes[2]));
  if (det < 0) scale[0] = -scale[0];
  return { position, rotation: quatFromBasis(axes[0], axes[1], axes[2]), scale };
}
function worldTRS(entity) {
  const w = entity?.world;
  if (w && w.length >= 16 && [...w].slice(0, 16).every(Number.isFinite)) return decompose(w);
  return {
    position: vec3(entity?.position),
    rotation: quatNorm(entity?.rotation),
    scale: vec3(entity?.scale, [1, 1, 1])
  };
}
function quatRotate(q, vIn) {
  const v = vec3(vIn);
  const [x, y, z, w] = quatNorm(q);
  const uv = v3.cross([x, y, z], v);
  const uuv = v3.cross([x, y, z], uv);
  return [
    v[0] + 2 * (w * uv[0] + uuv[0]),
    v[1] + 2 * (w * uv[1] + uuv[1]),
    v[2] + 2 * (w * uv[2] + uuv[2])
  ];
}
var AXIS_VECTORS = {
  "+x": [1, 0, 0],
  "-x": [-1, 0, 0],
  "+y": [0, 1, 0],
  "-y": [0, -1, 0],
  "+z": [0, 0, 1],
  "-z": [0, 0, -1]
};
function axisVector(axis) {
  const key = (typeof axis === "string" ? axis : "-Z").toLowerCase();
  return Object.hasOwn(AXIS_VECTORS, key) ? AXIS_VECTORS[key] : [0, 0, -1];
}
function lookAtQuat(dir, axis = "-Z", up = [0, 1, 0]) {
  if (!dir || ![dir[0], dir[1], dir[2]].every(Number.isFinite) || v3.len(dir) < 1e-9) return null;
  const d = v3.norm(dir);
  const fwd = axisVector(axis);
  const sign2 = fwd[0] + fwd[1] + fwd[2] < 0 ? -1 : 1;
  const fCol = v3.scale(d, sign2);
  const axisIndex = Math.abs(fwd[0]) ? 0 : Math.abs(fwd[1]) ? 1 : 2;
  let upv = vec3(up, [0, 1, 0]);
  if (Math.abs(v3.dot(v3.norm(upv), d)) > 0.999) upv = Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const cols = [null, null, null];
  cols[axisIndex] = fCol;
  const others = [0, 1, 2].filter((i) => i !== axisIndex);
  const upIndex = axisIndex === 1 ? 2 : 1;
  const sideIndex = others.find((i) => i !== upIndex);
  let side = v3.cross(upv, fCol);
  if (axisIndex === 0) side = v3.cross(fCol, upv);
  side = v3.norm(side);
  cols[sideIndex] = side;
  const [a, b] = others;
  cols[a] = cols[a] || v3.norm(v3.cross(cols[(a + 1) % 3], cols[(a + 2) % 3]));
  cols[b] = cols[b] || v3.norm(v3.cross(cols[(b + 1) % 3], cols[(b + 2) % 3]));
  cols[upIndex] = v3.norm(v3.cross(cols[(upIndex + 1) % 3], cols[(upIndex + 2) % 3]));
  return quatFromBasis(cols[0], cols[1], cols[2]);
}
function quatFromUnitVectors(a, b) {
  const an = v3.norm(a), bn = v3.norm(b);
  const dot2 = clamp(v3.dot(an, bn), -1, 1);
  if (dot2 > 0.999999) return [0, 0, 0, 1];
  if (dot2 < -0.999999) {
    const ortho = Math.abs(an[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    return quat.fromAxisAngle(v3.norm(v3.cross(an, ortho)), Math.PI);
  }
  const axis = v3.cross(an, bn);
  return quatNorm([axis[0], axis[1], axis[2], 1 + dot2]);
}
var COMPONENT = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 };
var BLOCKED_SEGMENTS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
function compIndex(comp, max = 3) {
  if (comp == null) return null;
  const key = String(comp).toLowerCase();
  const i = Object.hasOwn(COMPONENT, key) ? COMPONENT[key] : Number(comp);
  return Number.isInteger(i) && i >= 0 && i <= max ? i : null;
}
function getPath(entity, path) {
  if (!entity || typeof path !== "string") return void 0;
  const parts = path.split(".").filter(Boolean);
  if (!parts.length || parts.length > 32 || parts.some((part) => BLOCKED_SEGMENTS.has(part))) return void 0;
  const [head, comp] = parts;
  if (head === "rotation" || head === "rotationEuler" || head === "euler") {
    const e = quat.toEulerDeg(entity.rotation || [0, 0, 0, 1]);
    if (comp == null) return e;
    const i = compIndex(comp, 2);
    return i == null ? void 0 : e[i];
  }
  if (head === "quaternion") {
    const q = quatNorm(entity.rotation);
    if (comp == null) return q;
    const i = compIndex(comp, 3);
    return i == null ? void 0 : q[i];
  }
  if (head === "material") return getPath(entity.mesh?.material || {}, parts.slice(1).join("."));
  let cur = entity;
  for (const part of parts) {
    if (cur == null) return void 0;
    if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
      const i = compIndex(part, cur.length - 1);
      if (i == null) return void 0;
      cur = cur[i];
    } else cur = cur[part];
  }
  return cur;
}
function setPath(entity, path, value) {
  if (!entity || typeof path !== "string" || value == null) return false;
  const parts = path.split(".").filter(Boolean);
  if (!parts.length || parts.length > 32 || parts.some((part) => BLOCKED_SEGMENTS.has(part))) return false;
  const [head, comp] = parts;
  const maxComp = head === "quaternion" ? 3 : 2;
  const idx = compIndex(comp, maxComp);
  if (comp != null && idx == null && ["position", "scale", "rotation", "rotationEuler", "euler", "quaternion"].includes(head)) {
    return false;
  }
  if (head === "position" || head === "scale") {
    const def = head === "scale" ? [1, 1, 1] : [0, 0, 0];
    const cur2 = vec3(entity[head], def);
    if (idx == null) {
      if (!Array.isArray(value) && !(value && typeof value === "object")) return false;
      entity[head] = vec3(value, cur2);
    } else {
      if (!Number.isFinite(value)) return false;
      cur2[idx] = value;
      entity[head] = cur2;
    }
    entity._dirty = true;
    return true;
  }
  if (head === "rotation" || head === "rotationEuler" || head === "euler") {
    const e = quat.toEulerDeg(entity.rotation || [0, 0, 0, 1]);
    if (idx == null) {
      if (!Array.isArray(value)) return false;
      entity.rotation = quat.fromEulerDeg(vec3(value, e));
    } else {
      if (!Number.isFinite(value)) return false;
      e[idx] = value;
      entity.rotation = quat.fromEulerDeg(e);
    }
    entity._dirty = true;
    return true;
  }
  if (head === "quaternion") {
    const q = [...quatNorm(entity.rotation)];
    if (idx == null) {
      if (!Array.isArray(value)) return false;
      entity.rotation = quatNorm(value);
    } else {
      if (!Number.isFinite(value)) return false;
      q[idx] = value;
      entity.rotation = quatNorm(q);
    }
    entity._dirty = true;
    return true;
  }
  if (head === "visible") {
    entity.visible = !!value;
    return true;
  }
  if (head === "material") {
    const mat = entity.mesh?.material;
    if (!mat || parts.length < 2) return false;
    return setPath(mat, parts.slice(1).join("."), value);
  }
  let cur = entity;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur == null) return false;
    if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
      const ci = compIndex(parts[i], cur.length - 1);
      if (ci == null) return false;
      cur = cur[ci];
    } else cur = cur[parts[i]];
  }
  if (cur == null || typeof cur !== "object") return false;
  const leaf = parts[parts.length - 1];
  if (Array.isArray(cur) || ArrayBuffer.isView(cur)) {
    const i = compIndex(leaf, cur.length - 1);
    if (i == null || !Number.isFinite(value)) return false;
    cur[i] = value;
  } else {
    if (typeof cur[leaf] === "number" && !Number.isFinite(value)) return false;
    cur[leaf] = value;
  }
  entity._dirty = true;
  return true;
}
var NEXT_CONSTRAINT_ID = 1;
function normalizeConstraint(entity, spec = {}) {
  if (!spec || typeof spec !== "object") spec = {};
  const type = CONSTRAINT_TYPES.includes(spec.type) ? spec.type : null;
  if (!type) {
    console.warn(`Four.js: unknown constraint type "${spec.type}" \u2014 use ${CONSTRAINT_TYPES.join(", ")}.`);
    return null;
  }
  const bound = (v) => {
    if (v == null) return null;
    const src = Array.isArray(v) ? v : v && typeof v === "object" ? [v.x, v.y, v.z] : [v, v, v];
    return [0, 1, 2].map((i) => Number.isFinite(src[i]) ? src[i] : NaN);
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
    axis: spec.axis || spec.forward || "-Z",
    up: spec.up ? vec3(spec.up, [0, 1, 0]) : [0, 1, 0],
    offset: spec.offset ? vec3(spec.offset) : null,
    // copyLocation world offset
    enabled: spec.enabled !== false,
    _warnedMissing: false,
    _warnedCycle: false
  };
}
var approxEq = (a, b, eps = 1e-6) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps * Math.max(1, Math.abs(v), Math.abs(b[i])));
function baseTRS(entity) {
  const store = entity._constraintBase;
  const cur = {
    position: vec3(entity.position),
    rotation: quatNorm(entity.rotation),
    scale: vec3(entity.scale, [1, 1, 1])
  };
  if (store && approxEq(cur.position, store.written.position) && approxEq(cur.rotation, store.written.rotation) && approxEq(cur.scale, store.written.scale)) {
    return store.base;
  }
  entity._constraintBase = { base: cur, written: cur };
  return cur;
}
function restoreConstraintBase(entity) {
  const store = entity?._constraintBase;
  if (!store) return false;
  const cur = { position: entity.position, rotation: entity.rotation, scale: entity.scale };
  if (approxEq(cur.position, store.written.position) && approxEq(cur.rotation, store.written.rotation) && approxEq(cur.scale, store.written.scale)) {
    entity.position = [...store.base.position];
    entity.rotation = [...store.base.rotation];
    entity.scale = [...store.base.scale];
  }
  delete entity._constraintBase;
  return true;
}
function blendVec(base, goal, axes, influence) {
  return base.map((v, i) => axes[i] ? lerp(v, goal[i], influence) : v);
}
function applyOne(c, work, targetTRS, targetPoint) {
  const inf = c.influence;
  if (inf <= 0) return;
  switch (c.type) {
    case "copyLocation": {
      const goal = targetPoint || targetTRS?.position;
      if (!goal) return;
      const g = c.offset ? v3.add(goal, c.offset) : goal;
      work.position = blendVec(work.position, g, c.axes, inf);
      break;
    }
    case "copyScale": {
      if (!targetTRS) return;
      work.scale = blendVec(work.scale, targetTRS.scale, c.axes, inf);
      break;
    }
    case "copyRotation": {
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
    case "limitLocation": {
      const clamped = work.position.map((v, i) => {
        if (!c.axes[i]) return v;
        const lo = c.min?.[i], hi = c.max?.[i];
        return clamp(v, Number.isFinite(lo) ? lo : -Infinity, Number.isFinite(hi) ? hi : Infinity);
      });
      work.position = blendVec(work.position, clamped, [true, true, true], inf);
      break;
    }
    case "limitRotation": {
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
    case "lookAt":
    case "dampedTrack": {
      const goal = targetPoint || targetTRS?.position;
      if (!goal) return;
      const dir = v3.sub(goal, work.position);
      if (v3.len(dir) < 1e-9) return;
      let desired;
      if (c.type === "lookAt") {
        desired = lookAtQuat(dir, c.axis, c.up);
      } else {
        const fwd = quatRotate(work.rotation, axisVector(c.axis));
        desired = quatNorm(quat.mul(quatFromUnitVectors(fwd, dir), work.rotation));
      }
      if (desired) work.rotation = quat.slerp(work.rotation, desired, inf);
      break;
    }
    default:
      break;
  }
}
function applyConstraints(scene, recomputeSubtree) {
  const list = (Array.isArray(scene?.constraints) ? scene.constraints : []).filter((c) => c && c.enabled !== false);
  if (!list.length) return 0;
  const byEntity = /* @__PURE__ */ new Map();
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
          warnOnce(
            c,
            "_warnedMissing",
            `constraint ${c.type} on "${owner.name}" has a missing target \u2014 skipping.`
          );
          continue;
        }
        c._warnedMissing = false;
      }
    }
    if (!byEntity.has(owner.id)) byEntity.set(owner.id, { entity: owner, items: [] });
    byEntity.get(owner.id).items.push({ c, target, point });
  }
  if (!byEntity.size) return 0;
  const edges = /* @__PURE__ */ new Map();
  for (const { entity, items } of byEntity.values()) {
    edges.set(entity.id, items.filter((i) => i.target).map((i) => i.target.id));
  }
  const cyclic = /* @__PURE__ */ new Set();
  const state = /* @__PURE__ */ new Map();
  for (const root of edges.keys()) {
    if (state.has(root)) continue;
    const stack = [root];
    const frames = [{ id: root, i: 0 }];
    state.set(root, 1);
    while (frames.length) {
      const fr = frames[frames.length - 1];
      const nexts = edges.get(fr.id) || [];
      if (fr.i < nexts.length) {
        const next = nexts[fr.i++];
        if (state.get(next) === 1) {
          for (const n2 of stack.slice(stack.indexOf(next))) cyclic.add(n2);
          cyclic.add(next);
        } else if (!state.has(next) && edges.has(next)) {
          state.set(next, 1);
          stack.push(next);
          frames.push({ id: next, i: 0 });
        }
      } else {
        state.set(fr.id, 2);
        frames.pop();
        stack.pop();
      }
    }
  }
  const ordered = [];
  const done = /* @__PURE__ */ new Set();
  for (const root of byEntity.keys()) {
    if (done.has(root)) continue;
    const frames = [{ id: root, i: 0 }];
    done.add(root);
    while (frames.length) {
      const fr = frames[frames.length - 1];
      const deps = (edges.get(fr.id) || []).filter((d) => !cyclic.has(d) && byEntity.has(d));
      if (fr.i < deps.length) {
        const dep = deps[fr.i++];
        if (!done.has(dep)) {
          done.add(dep);
          frames.push({ id: dep, i: 0 });
        }
      } else {
        ordered.push(byEntity.get(fr.id));
        frames.pop();
      }
    }
  }
  let applied = 0;
  for (const { entity, items } of ordered) {
    const base = baseTRS(entity);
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
        warnOnce(
          c,
          "_warnedCycle",
          `constraint cycle involving "${entity.name}" \u2014 skipping ${c.type}.`
        );
        continue;
      }
      c._warnedCycle = false;
      applyOne(c, work, target ? worldTRS(target) : null, point);
      applied++;
    }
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
        scale: [...entity.scale]
      }
    };
    entity._dirty = true;
    if (typeof recomputeSubtree === "function") recomputeSubtree(entity);
  }
  return applied;
}
var KeyframeTrack = class {
  /**
   * new KeyframeTrack({ entity, target: 'position.y', keys: [[t, v], ...],
   *                     interpolation: 'linear' | 'smooth' | 'step' })
   * `target` may also be the entity when `path` is given. Values are
   * numbers (or arrays for whole-vector paths like 'position').
   * Outside the key range the end values hold.
   */
  constructor(optsIn = {}) {
    const opts = optsIn && typeof optsIn === "object" ? optsIn : {};
    this.entity = opts.entity || (typeof opts.target === "object" && !Array.isArray(opts.target) ? opts.target : null);
    this.path = opts.path || (typeof opts.target === "string" ? opts.target : null);
    this.target = this.path;
    this.interpolation = ["linear", "smooth", "step"].includes(opts.interpolation) ? opts.interpolation : "linear";
    const raw = Array.isArray(opts.keys) ? opts.keys : [];
    const byTime = /* @__PURE__ */ new Map();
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
    if (!keys.length) return void 0;
    const time = num(t, 0);
    if (time <= keys[0][0]) return keys[0][1];
    if (time >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] <= time) i++;
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (this.interpolation === "step") return v0;
    let f = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
    if (this.interpolation === "smooth") f = f * f * (3 - 2 * f);
    if (Array.isArray(v0) && Array.isArray(v1)) return v0.map((v, k) => lerp(v, v1[k] ?? v, f));
    return lerp(num(v0), num(v1), f);
  }
  apply(t, scene = null) {
    if (!this.enabled || !this.path) return false;
    const entity = scene ? resolveEntity(scene, this.entity) || this.entity : this.entity;
    if (!entity) {
      warnOnce(this, "_warned", `keyframe track "${this.path}" has no entity \u2014 skipping.`);
      return false;
    }
    const v = this.sample(t);
    if (v === void 0) return false;
    return setPath(entity, this.path, v);
  }
};
function compileDriverExpression(expr) {
  const m = typeof expr === "string" ? /^\s*(?:([+-]?[\d.]+)\s*\*\s*)?x(?:\s*\*\s*([+-]?[\d.]+))?\s*(?:([+-])\s*([\d.]+))?\s*$/.exec(expr) : null;
  if (!m) {
    console.warn("Four.js: unsupported driver expression (use linear form like 'x * 0.5 + 1'); ignoring.");
    return null;
  }
  const scale = Number(m[1] ?? m[2] ?? 1);
  const offset = m[3] ? (m[3] === "-" ? -1 : 1) * Number(m[4]) : 0;
  if (!Number.isFinite(scale) || !Number.isFinite(offset)) return null;
  return (x) => x * scale + offset;
}
var Driver = class {
  /**
   * new Driver({ source, target, path, expression | scale + offset })
   * source: () => number, or { entity, path }, or an entity with
   *         sourcePath. target: entity (with path) or { entity, path }.
   * value = expression ? expression(sourceValue)
   *                    : sourceValue * scale + offset
   */
  constructor(optsIn = {}) {
    const opts = optsIn && typeof optsIn === "object" ? optsIn : {};
    this.source = opts.source ?? null;
    this.sourcePath = opts.sourcePath || null;
    this.entity = opts.entity || (typeof opts.target === "object" && opts.target && !opts.target.path ? opts.target : null) || opts.target?.entity || null;
    this.path = opts.path || opts.targetPath || opts.target?.path || null;
    this.target = this.entity;
    this.expression = typeof opts.expression === "function" ? opts.expression : typeof opts.expression === "string" ? compileDriverExpression(opts.expression) : null;
    this.scale = num(opts.scale, 1);
    this.offset = num(opts.offset, 0);
    this.enabled = opts.enabled !== false;
    this._warned = false;
  }
  readSource(scene = null) {
    const s = this.source;
    if (typeof s === "function") return s();
    if (s && typeof s === "object") {
      const entity = scene ? resolveEntity(scene, s.entity || s) || s.entity || s : s.entity || s;
      const path = s.path || this.sourcePath;
      if (entity && path) return getPath(entity, path);
    }
    return void 0;
  }
  evaluate(scene = null) {
    if (!this.enabled || !this.path) return false;
    let raw;
    try {
      raw = this.readSource(scene);
    } catch {
      raw = void 0;
    }
    const src = typeof raw === "boolean" ? raw ? 1 : 0 : raw;
    if (!Number.isFinite(src)) {
      warnOnce(this, "_warned", `driver for "${this.path}" got a non-finite source \u2014 skipping.`);
      return false;
    }
    let value;
    try {
      value = this.expression ? this.expression(src) : src * this.scale + this.offset;
    } catch {
      value = NaN;
    }
    if (!Number.isFinite(value) && typeof value !== "boolean") {
      warnOnce(this, "_warned", `driver for "${this.path}" produced a non-finite value \u2014 skipping.`);
      return false;
    }
    const entity = scene ? resolveEntity(scene, this.entity) || this.entity : this.entity;
    if (!entity) return false;
    return setPath(entity, this.path, value);
  }
};
function applyKeyframeTracks(scene, time) {
  let n2 = 0;
  for (const track of Array.isArray(scene?.keyframeTracks) ? scene.keyframeTracks : []) {
    try {
      if (track.apply(time, scene)) n2++;
    } catch {
    }
  }
  return n2;
}
function applyDrivers(scene) {
  let n2 = 0;
  for (const driver of Array.isArray(scene?.drivers) ? scene.drivers : []) {
    try {
      if (driver.evaluate(scene)) n2++;
    } catch {
    }
  }
  return n2;
}
var Constraints = Object.freeze({
  types: CONSTRAINT_TYPES,
  normalizeConstraint,
  applyConstraints,
  restoreConstraintBase,
  normalizeAxes,
  resolveEntity,
  worldTRS,
  decompose,
  lookAtQuat,
  quatFromUnitVectors,
  quatRotate,
  axisVector,
  getPath,
  setPath,
  KeyframeTrack,
  Driver,
  applyKeyframeTracks,
  applyDrivers
});

// src/scene.js
var NEXT_ID = 1;
function scaleVec(v) {
  return vec3(v, [1, 1, 1], -1e6, 1e6).map((s) => {
    if (s === 0) return 1e-4;
    const mag = Math.min(1e6, Math.max(1e-4, Math.abs(s)));
    return s < 0 ? -mag : mag;
  });
}
var posVec = (v) => vec3(v, [0, 0, 0], -1e6, 1e6);
function clearLocalMatrixOverride(entity) {
  entity._localMatrixOverride = null;
  entity._overrideTRS = null;
}
function snapshotOverrideTRS(entity) {
  entity._overrideTRS = {
    position: [entity.position[0], entity.position[1], entity.position[2]],
    rotation: [entity.rotation[0], entity.rotation[1], entity.rotation[2], entity.rotation[3]],
    scale: [entity.scale[0], entity.scale[1], entity.scale[2]]
  };
}
function overrideTRSUnchanged(entity) {
  const snap = entity._overrideTRS;
  if (!snap) return false;
  const p = entity.position, r = entity.rotation, s = entity.scale;
  return p[0] === snap.position[0] && p[1] === snap.position[1] && p[2] === snap.position[2] && r[0] === snap.rotation[0] && r[1] === snap.rotation[1] && r[2] === snap.rotation[2] && r[3] === snap.rotation[3] && s[0] === snap.scale[0] && s[1] === snap.scale[1] && s[2] === snap.scale[2];
}
function updateLocalMatrix(entity, parentWorld) {
  if (parentWorld) clearLocalMatrixOverride(entity);
  if (!parentWorld && entity._localMatrixOverride && overrideTRSUnchanged(entity)) {
    entity.local.set(entity._localMatrixOverride);
  } else {
    if (entity._localMatrixOverride) clearLocalMatrixOverride(entity);
    m4.fromTRS(entity.local, entity.position, entity.rotation, entity.scale);
  }
}
var Entity = class {
  constructor(propsIn = {}) {
    const props = propsIn && typeof propsIn === "object" ? propsIn : {};
    this.id = NEXT_ID++;
    this.name = typeof props.name === "string" && props.name ? props.name.slice(0, 200) : "Entity";
    this._localMatrixOverride = null;
    this._overrideTRS = null;
    this.parent = props.parent ?? null;
    this.position = posVec(props.position);
    this.rotation = quatNorm(props.rotation, [0, 0, 0, 1]);
    this.scale = scaleVec(props.scale);
    this.visible = props.visible !== false;
    this.collection = typeof props.collection === "string" && props.collection ? props.collection.slice(0, 200) : null;
    this.mesh = props.mesh || null;
    this.light = props.light ? normalizeLight(props.light) : null;
    this.physics = props.physics || null;
    this.rig = props.rig || props.mesh?.rig || null;
    this.animator = props.animator || null;
    this.userData = props.userData || {};
    this.onDispose = [];
    this.local = M4();
    this.world = M4();
    this._dirty = true;
    if (props.geometry || props.material) {
      this.mesh = {
        geo: props.geometry || props.geo || null,
        material: props.material ? material(props.material) : material()
      };
    }
  }
  get parent() {
    return this._parent;
  }
  set parent(v) {
    if (v === this._parent) return;
    this._parent = v;
    clearLocalMatrixOverride(this);
    this._dirty = true;
  }
  set position(v) {
    clearLocalMatrixOverride(this);
    this._position = posVec(v);
    this._dirty = true;
  }
  get position() {
    return this._position;
  }
  set rotation(v) {
    clearLocalMatrixOverride(this);
    this._rotation = quatNorm(v, [0, 0, 0, 1]);
    this._dirty = true;
  }
  get rotation() {
    return this._rotation;
  }
  set scale(v) {
    clearLocalMatrixOverride(this);
    this._scale = scaleVec(v);
    this._dirty = true;
  }
  get scale() {
    return this._scale;
  }
  /** Documented convenience: queue/delegate a constraint spec. */
  addConstraint(spec) {
    if (this._scene) return this._scene.addConstraint(this, spec);
    (this._pendingConstraints || (this._pendingConstraints = [])).push(spec);
    return spec;
  }
  /** crate.keyframe('position', [x,y,z], time) or keyframe(path, value, time). */
  keyframe(path, value, time = 0) {
    const keys = Array.isArray(value) ? value.map((v, i) => [time, v, `${path}.${"xyz"[i]}`]) : [[time, value, path]];
    for (const [t, v, target] of keys) {
      const track = { entity: this, target, keys: [[t, v]] };
      const pool = this._scene ? this._scene.keyframeTracks : this._pendingTracks || (this._pendingTracks = []);
      const existing = pool?.find?.((tr) => tr.entity === this && tr.target === target);
      if (existing && Array.isArray(existing.keys)) {
        existing.keys.push([t, v]);
        existing.keys.sort((a, b) => a[0] - b[0]);
      } else if (this._scene) this._scene.addKeyframeTrack(track);
      else pool.push(track);
    }
    return this;
  }
  addDriver(path, opts = {}) {
    const driver = { entity: this, path, target: this, ...opts };
    if (opts && opts.target && opts.path) {
      driver.source = { entity: opts.target, path: opts.path };
      driver.path = path;
    }
    if (this._scene) return this._scene.addDriver(driver);
    (this._pendingDrivers || (this._pendingDrivers = [])).push(driver);
    return driver;
  }
  dispose() {
    for (const fn of this.onDispose) {
      try {
        fn();
      } catch (e) {
        console.warn("Four.js dispose hook failed:", e?.message);
      }
    }
    this.onDispose.length = 0;
    if (this.mesh?.material?.dispose) this.mesh.material.dispose();
  }
};
function normalizeLight(l) {
  const type = ["sun", "point", "spot", "ambient", "hemisphere"].includes(l.type) ? l.type : "point";
  const intensity = num(l.intensity, type === "sun" ? 2.4 : type === "ambient" ? 0.35 : 18, 0, 1e5);
  return {
    type,
    color: colorToRGB(l.color, [1, 1, 1]),
    intensity,
    range: num(l.range, type === "sun" ? 0 : 22, 0, 1e5),
    direction: vec3(l.direction, [0.4, 0.8, 0.3]),
    castShadow: l.castShadow !== false
  };
}
var Collection = class {
  constructor(scene, name) {
    this.scene = scene;
    this.name = name;
    this.visible = true;
    this._members = /* @__PURE__ */ new Set();
  }
  get size() {
    return this._members.size;
  }
  get memberIds() {
    return [...this._members];
  }
  /** Member entities currently in the scene, in insertion order. */
  entities() {
    const out = [];
    for (const id of this._members) {
      const e = this.scene.entities.get(id);
      if (e) out.push(e);
    }
    return out;
  }
  has(entityOrId) {
    const e = resolveEntity(this.scene, entityOrId);
    return !!e && this._members.has(e.id);
  }
  /**
   * Add an entity (object, id, or name). An Entity not yet in the scene
   * is added to the scene first. Moves the entity out of any previous
   * collection. Returns the entity, or null when it cannot be resolved.
   */
  add(entityOrId) {
    let e = resolveEntity(this.scene, entityOrId);
    if (!e && entityOrId && typeof entityOrId === "object" && entityOrId.id != null) {
      e = this.scene.add(entityOrId);
    }
    if (!e) {
      console.warn(`Four.js: collection "${this.name}" cannot add unknown entity.`);
      return null;
    }
    if (e.collection && e.collection !== this.name) {
      this.scene.collections.get(e.collection)?._members.delete(e.id);
    }
    this._members.add(e.id);
    e.collection = this.name;
    if (!this.visible) e.visible = false;
    return e;
  }
  /** Remove membership only — the entity stays in the scene. */
  remove(entityOrId) {
    const e = resolveEntity(this.scene, entityOrId);
    const id = e ? e.id : entityOrId;
    if (!this._members.delete(id)) return false;
    if (e && e.collection === this.name) e.collection = null;
    return true;
  }
  clear() {
    for (const e of this.entities()) if (e.collection === this.name) e.collection = null;
    this._members.clear();
    return this;
  }
  /** Show/hide every member. Returns this for chaining. */
  setVisible(v) {
    this.visible = !!v;
    for (const e of this.entities()) e.visible = this.visible;
    return this;
  }
  show() {
    return this.setVisible(true);
  }
  hide() {
    return this.setVisible(false);
  }
  toggleVisible() {
    return this.setVisible(!this.visible);
  }
  rename(newName) {
    return this.scene.renameCollection(this.name, newName);
  }
};
var Scene = class {
  constructor() {
    this.entities = /* @__PURE__ */ new Map();
    this.roots = [];
    this.collections = /* @__PURE__ */ new Map();
    this.constraints = [];
    this.keyframeTracks = [];
    this.drivers = [];
    this.time = 0;
    this.sky = { top: [0.18, 0.28, 0.42], bottom: [0.72, 0.78, 0.82], sun: [1, 0.96, 0.88], sunIntensity: 2.2, stars: 0 };
    this.environment = null;
    this.environmentIntensity = 1;
    this.fog = { density: 6e-3, color: [0.65, 0.72, 0.78], height: 0.15 };
    this.nameCounters = /* @__PURE__ */ Object.create(null);
    this._kids = null;
    this._gi = { probes: [], version: 0 };
    this.background = [0.06, 0.07, 0.09];
  }
  uniqueName(base) {
    if (!this.nameCounters[base]) {
      this.nameCounters[base] = 1;
      return base;
    }
    const n2 = ++this.nameCounters[base];
    return `${base}.${String(n2).padStart(3, "0")}`;
  }
  add(props) {
    if (props && props.isCollection && Array.isArray(props._pendingMembers)) {
      const col = this.createCollection(props.name);
      for (const m of props._pendingMembers) col.add(m);
      if (props.visible === false) col.setVisible(false);
      props._adopted = col;
      return col;
    }
    let e;
    if (props instanceof Entity) {
      e = props;
      if (!this.entities.has(e.id)) this.roots.push(e.id);
      this.entities.set(e.id, e);
    } else {
      e = new Entity(props);
      this.entities.set(e.id, e);
      this.roots.push(e.id);
    }
    this._kids = null;
    if (e.collection) this.createCollection(e.collection).add(e);
    e._scene = this;
    for (const spec of e._pendingConstraints || []) this.addConstraint(e, spec);
    e._pendingConstraints = [];
    for (const track of e._pendingTracks || []) this.addKeyframeTrack(track);
    e._pendingTracks = [];
    for (const driver of e._pendingDrivers || []) this.addDriver(driver);
    e._pendingDrivers = [];
    return e;
  }
  remove(idOrEntity) {
    const id = idOrEntity && typeof idOrEntity === "object" ? idOrEntity.id : idOrEntity;
    const e = this.entities.get(id);
    if (!e) return false;
    this.evaluate();
    for (const c of this.entities.values()) {
      if (c.parent === id) {
        const world = new Float32Array(c.world);
        c.parent = null;
        const trs = m4.decompose(world);
        c.position = trs.position;
        c.rotation = trs.quaternion;
        c.scale = trs.scale;
        c._localMatrixOverride = world;
        snapshotOverrideTRS(c);
        c._dirty = true;
      }
    }
    if (e.collection) this.collections.get(e.collection)?._members.delete(id);
    this.constraints = this.constraints.filter((c) => c.entityId !== id);
    this.keyframeTracks = this.keyframeTracks.filter((t) => t.entity?.id !== id);
    this.drivers = this.drivers.filter((d) => d.entity?.id !== id);
    e.dispose();
    this.entities.delete(id);
    this.roots = this.roots.filter((r) => r !== id);
    this._kids = null;
    return true;
  }
  clear() {
    for (const e of this.entities.values()) e.dispose();
    this.entities.clear();
    this.roots.length = 0;
    this.collections.clear();
    this.constraints.length = 0;
    this.keyframeTracks.length = 0;
    this.drivers.length = 0;
    this._kids = null;
  }
  // ---------- collections ----------
  /** Create (or return the existing) collection with this name. */
  createCollection(name) {
    const key = String(name || "Collection");
    let col = this.collections.get(key);
    if (!col) {
      col = new Collection(this, key);
      this.collections.set(key, col);
    }
    return col;
  }
  getCollection(name) {
    return this.collections.get(String(name)) || null;
  }
  /** Entities in a collection (by name or Collection); [] when unknown. */
  findInCollection(nameOrCollection) {
    const col = nameOrCollection instanceof Collection ? nameOrCollection : this.getCollection(nameOrCollection);
    return col ? col.entities() : [];
  }
  renameCollection(oldName, newName) {
    const col = this.getCollection(oldName);
    const key = String(newName || "");
    if (!col || !key || key === col.name) return false;
    if (this.collections.has(key)) {
      console.warn(`Four.js: collection "${key}" already exists \u2014 rename skipped.`);
      return false;
    }
    this.collections.delete(col.name);
    col.name = key;
    this.collections.set(key, col);
    for (const e of col.entities()) e.collection = key;
    return true;
  }
  /** Delete a collection; its members survive, ungrouped. */
  deleteCollection(nameOrCollection) {
    const col = nameOrCollection instanceof Collection ? nameOrCollection : this.getCollection(nameOrCollection);
    if (!col) return false;
    col.clear();
    this.collections.delete(col.name);
    return true;
  }
  // ---------- constraints / keyframes / drivers ----------
  /**
   * Attach a constraint: addConstraint(entity, { type, target,
   * influence, axes, min, max, axis, up, offset, enabled }).
   * Types: copyLocation, copyRotation, copyScale, limitLocation,
   * limitRotation (min/max in Euler degrees), dampedTrack, lookAt.
   * Target: entity | id | name | [x,y,z] point (location/aim types).
   * Returns the stored constraint record, or null on a bad spec.
   */
  addConstraint(entityOrId, spec = {}) {
    const entity = resolveEntity(this, entityOrId) || (entityOrId && typeof entityOrId === "object" ? entityOrId : null);
    if (!entity) {
      console.warn("Four.js: addConstraint needs an entity in the scene.");
      return null;
    }
    const c = normalizeConstraint(entity, spec);
    if (!c) return null;
    this.constraints.push(c);
    return c;
  }
  constraintsFor(entityOrId) {
    const e = resolveEntity(this, entityOrId);
    const id = e ? e.id : entityOrId;
    return this.constraints.filter((c) => c.entityId === id);
  }
  /**
   * Remove one constraint (record or id), or all constraints on an
   * entity when passed an entity. Restores the base pose when the
   * entity's last constraint goes away. Returns the count removed.
   */
  removeConstraint(ref) {
    let removed = [];
    if (ref && typeof ref === "object" && "type" in ref && "entityId" in ref) {
      removed = this.constraints.filter((c) => c === ref);
    } else if (typeof ref === "number" && this.constraints.some((c) => c.id === ref)) {
      removed = this.constraints.filter((c) => c.id === ref);
    } else {
      removed = this.constraintsFor(ref);
    }
    if (!removed.length) return 0;
    const gone = new Set(removed);
    this.constraints = this.constraints.filter((c) => !gone.has(c));
    for (const c of removed) {
      if (!this.constraints.some((x) => x.entityId === c.entityId)) {
        const e = this.entities.get(c.entityId);
        if (e) restoreConstraintBase(e);
      }
    }
    return removed.length;
  }
  clearConstraints(entityOrId) {
    if (entityOrId == null) {
      const owners = [...new Set(this.constraints.map((c) => c.entityId))];
      const n2 = this.constraints.length;
      this.constraints.length = 0;
      for (const id of owners) {
        const e = this.entities.get(id);
        if (e) restoreConstraintBase(e);
      }
      return n2;
    }
    return this.removeConstraint(entityOrId);
  }
  /**
   * addKeyframeTrack(track) or addKeyframeTrack(entity, optsOrTrack).
   * Opts: { target/path: 'position.y', keys: [[t, v], ...],
   * interpolation: 'linear'|'smooth'|'step' }.
   */
  addKeyframeTrack(entityOrTrack, maybeOpts) {
    let track;
    if (entityOrTrack instanceof KeyframeTrack) {
      track = entityOrTrack;
      if (maybeOpts && typeof maybeOpts === "object") {
        track.entity = resolveEntity(this, maybeOpts) || maybeOpts;
      }
    } else if (maybeOpts instanceof KeyframeTrack) {
      track = maybeOpts;
      track.entity = resolveEntity(this, entityOrTrack) || entityOrTrack;
    } else if (maybeOpts && typeof maybeOpts === "object") {
      track = new KeyframeTrack({
        ...maybeOpts,
        entity: resolveEntity(this, entityOrTrack) || entityOrTrack
      });
    } else {
      track = new KeyframeTrack(entityOrTrack || {});
      if (track.entity) track.entity = resolveEntity(this, track.entity) || track.entity;
    }
    this.keyframeTracks.push(track);
    return track;
  }
  removeKeyframeTrack(track) {
    const before = this.keyframeTracks.length;
    this.keyframeTracks = this.keyframeTracks.filter((t) => t !== track);
    return this.keyframeTracks.length !== before;
  }
  /**
   * addDriver(driver) or addDriver(entity, opts). Opts: { source,
   * sourcePath, path/targetPath, expression | scale + offset }.
   * Source: () => number, or { entity, path }.
   */
  addDriver(entityOrDriver, maybeOpts) {
    let driver;
    if (entityOrDriver instanceof Driver) driver = entityOrDriver;
    else if (maybeOpts instanceof Driver) {
      driver = maybeOpts;
      driver.entity = resolveEntity(this, entityOrDriver) || entityOrDriver;
      driver.target = driver.entity;
    } else if (maybeOpts && typeof maybeOpts === "object") {
      driver = new Driver({
        ...maybeOpts,
        entity: resolveEntity(this, entityOrDriver) || entityOrDriver
      });
    } else {
      driver = new Driver(entityOrDriver || {});
      if (driver.entity) {
        driver.entity = resolveEntity(this, driver.entity) || driver.entity;
        driver.target = driver.entity;
      }
    }
    this.drivers.push(driver);
    return driver;
  }
  removeDriver(driver) {
    const before = this.drivers.length;
    this.drivers = this.drivers.filter((d) => d !== driver);
    return this.drivers.length !== before;
  }
  find(name) {
    for (const e of this.entities.values()) if (e.name === name) return e;
    return null;
  }
  childrenOf(id) {
    const out = [];
    for (const e of this.entities.values()) if (e.parent === id) out.push(e);
    return out;
  }
  touch(e) {
    e._dirty = true;
  }
  /**
   * Advance keyframes/drivers, recompute world matrices, then apply
   * constraints (after parent world matrices exist, so constraints can
   * work in world space). `time` in seconds; finite time is
   * deterministic and stored on scene.time. Omitting it re-applies the
   * current scene.time (default 0) — bare renderer-loop calls are safe.
   */
  evaluate(time) {
    if (Number.isFinite(time)) this.time = time;
    if (this.keyframeTracks.length) applyKeyframeTracks(this, this.time);
    if (this.drivers.length) applyDrivers(this);
    this._evaluateHierarchy();
    if (this.constraints.length) {
      applyConstraints(this, (entity) => this._recomputeSubtree(entity));
    }
    return this;
  }
  _byParent() {
    const byParent = /* @__PURE__ */ new Map();
    for (const e of this.entities.values()) {
      if (!byParent.has(e.parent)) byParent.set(e.parent, []);
      byParent.get(e.parent).push(e);
    }
    return byParent;
  }
  _evaluateHierarchy() {
    const byParent = this._byParent();
    const visited = /* @__PURE__ */ new Set();
    const walk = (root) => {
      const path = /* @__PURE__ */ new Set();
      const stack = [{ e: root, parentWorld: null, parentDirty: false, exit: false }];
      while (stack.length) {
        const frame = stack.pop();
        const { e } = frame;
        if (frame.exit) {
          path.delete(e.id);
          continue;
        }
        if (path.has(e.id) || visited.has(e.id)) continue;
        path.add(e.id);
        visited.add(e.id);
        const dirty = frame.parentDirty || e._dirty;
        if (dirty) {
          updateLocalMatrix(e, frame.parentWorld);
          if (frame.parentWorld) m4.mul(e.world, frame.parentWorld, e.local);
          else e.world.set(e.local);
          e._dirty = false;
        }
        stack.push({ e, exit: true });
        const kids = byParent.get(e.id);
        if (kids) for (let i = kids.length - 1; i >= 0; i--) {
          stack.push({ e: kids[i], parentWorld: e.world, parentDirty: dirty, exit: false });
        }
      }
    };
    for (const id of this.roots) {
      const e = this.entities.get(id);
      if (e && (e.parent == null || !this.entities.has(e.parent))) walk(e);
    }
    for (const e of this.entities.values()) {
      if (!visited.has(e.id)) walk(e);
    }
  }
  /** Force-refresh world matrices for an entity and its descendants. */
  _recomputeSubtree(entity) {
    const byParent = this._byParent();
    const parent = entity.parent != null ? this.entities.get(entity.parent) : null;
    const path = /* @__PURE__ */ new Set();
    const stack = [{ e: entity, parentWorld: parent ? parent.world : null, exit: false }];
    while (stack.length) {
      const frame = stack.pop();
      const { e } = frame;
      if (frame.exit) {
        path.delete(e.id);
        continue;
      }
      if (path.has(e.id)) continue;
      path.add(e.id);
      updateLocalMatrix(e, frame.parentWorld);
      if (frame.parentWorld) m4.mul(e.world, frame.parentWorld, e.local);
      else e.world.set(e.local);
      e._dirty = false;
      stack.push({ e, exit: true });
      const kids = byParent.get(e.id);
      if (kids) for (let i = kids.length - 1; i >= 0; i--) {
        stack.push({ e: kids[i], parentWorld: e.world, exit: false });
      }
    }
  }
  /** World-space AABB from geometry bounds + world matrix. */
  worldAABB(e) {
    const g = e.mesh?.geo;
    if (!g) return null;
    const rb = e.rig?.bounds;
    const raw = rb && rb.min && rb.max ? [rb.min, rb.max] : g.aabb;
    if (!Array.isArray(raw) || !Array.isArray(raw[0]) || !Array.isArray(raw[1])) return null;
    const lo = vec3(raw[0], [0, 0, 0], -1e7, 1e7), hi = vec3(raw[1], [0, 0, 0], -1e7, 1e7);
    const out = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < 8; i++) {
      const p = m4.transformPoint(e.world, [
        i & 1 ? hi[0] : lo[0],
        i & 2 ? hi[1] : lo[1],
        i & 4 ? hi[2] : lo[2]
      ]);
      for (let k = 0; k < 3; k++) {
        if (p[k] < out[0][k]) out[0][k] = p[k];
        if (p[k] > out[1][k]) out[1][k] = p[k];
      }
    }
    return out;
  }
  /** Lumen-style probe set built from lights + strong emissive materials. */
  buildGI() {
    const candidates = [];
    const add = (pos, color, radius, score) => {
      const rgb = vec3(color).map((c) => Math.min(8, Math.max(0, c)));
      const power = Number.isFinite(score) ? Math.max(0, score) : 0;
      if (power > 0 && rgb.some((c) => c > 0)) candidates.push({
        pos: vec3(pos),
        color: rgb,
        radius: num(radius, 6, 0.5, 80),
        score: power
      });
    };
    for (const e of this.entities.values()) {
      if (!e.visible) continue;
      if (e.light && (e.light.type === "point" || e.light.type === "spot")) {
        const intensity = num(e.light.intensity, 1, 0, 1e5);
        const radius = num(e.light.range, 12, 0.5, 80);
        const lightColor = vec3(e.light.color, [1, 1, 1]);
        add(
          m4.transformPoint(e.world, [0, 0, 0]),
          lightColor.map((c) => c * intensity * 0.06),
          radius,
          intensity * radius * (lightColor[0] + lightColor[1] + lightColor[2])
        );
      }
      const m = e.mesh?.material;
      if (m && num(m.emissiveIntensity) > 0.2) {
        const em = vec3(m.emissive);
        const lum = em[0] + em[1] + em[2];
        const intensity = num(m.emissiveIntensity, 0, 0, 1024);
        if (lum > 0.05) add(m4.transformPoint(e.world, [0, 0, 0]), em.map((c) => c * intensity * 0.5), 7, lum * intensity * 7);
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const probes = candidates.slice(0, 8).map(({ pos, color, radius }) => ({ pos, color, radius }));
    this._gi.probes = probes;
    this._gi.version++;
    return probes;
  }
};
function makeEntity(props = {}) {
  return new Entity(props);
}

// src/physics.js
var GRAV = -9.81;
var clamp3 = (v, a, b) => v < a ? a : v > b ? b : v;
var len3 = (v) => Math.hypot(v[0], v[1], v[2]);
var finite = (v, d) => Number.isFinite(v) ? v : d;
var MAX_COORD = 1e7;
var MAX_SUBSTEPS = 128;
var clampMag = (v) => v < -MAX_COORD ? -MAX_COORD : v > MAX_COORD ? MAX_COORD : v;
var vec32 = (v, d = [0, 0, 0]) => {
  const src = v && typeof v === "object" && !Array.isArray(v) && !ArrayBuffer.isView(v) && ("x" in v || "y" in v || "z" in v) ? [v.x, v.y, v.z] : v;
  return [clampMag(finite(src?.[0], d[0])), clampMag(finite(src?.[1], d[1])), clampMag(finite(src?.[2], d[2]))];
};
var safeCall = (fn, a, b) => {
  if (typeof fn === "function") {
    try {
      fn(a, b);
    } catch {
    }
  }
};
var safeFilter = (fn, b) => {
  try {
    return !!fn(b);
  } catch {
    return false;
  }
};
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var pairKey = (x, y) => x < y ? x < 2097152 && y < 4294967296 ? x * 4294967296 + y : `${x}:${y}` : y < 2097152 && x < 4294967296 ? y * 4294967296 + x : `${y}:${x}`;
var NEXT_BODY = 1;
var NEXT_UID = 1;
var ALL_LAYERS = 4294967295;
var layerBits = (v, d) => Number.isFinite(v) ? v >>> 0 : d;
var canCollide = (a, b) => !!a && !!b && ((a.layer ?? 1) >>> 0 & (b.mask ?? ALL_LAYERS) >>> 0) !== 0 && ((b.layer ?? 1) >>> 0 & (a.mask ?? ALL_LAYERS) >>> 0) !== 0;
var segEnds = (pos, hh) => [
  [pos[0], pos[1] - hh, pos[2]],
  [pos[0], pos[1] + hh, pos[2]]
];
function extentsInto(b, out) {
  if (b.shape === "box") {
    out[0] = b.half[0];
    out[1] = b.half[1];
    out[2] = b.half[2];
  } else if (b.shape === "capsule") {
    out[0] = b.radius;
    out[1] = b.halfHeight + b.radius;
    out[2] = b.radius;
  } else {
    out[0] = b.radius;
    out[1] = b.radius;
    out[2] = b.radius;
  }
  return out;
}
var _ext = [0, 0, 0];
var shapeOfBody = (b) => b.shape === "box" || b.shape === "capsule" ? b.shape : "sphere";
var isVecLike = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
var queryableBody = (b) => !!b && isVecLike(b.pos) && Number.isFinite(b.pos[0]) && Number.isFinite(b.pos[1]) && Number.isFinite(b.pos[2]) && Number.isFinite(b.radius) && b.radius >= 0 && (shapeOfBody(b) !== "box" || isVecLike(b.half) && b.half.length >= 3 && Number.isFinite(b.half[0]) && b.half[0] >= 0 && Number.isFinite(b.half[1]) && b.half[1] >= 0 && Number.isFinite(b.half[2]) && b.half[2] >= 0) && (shapeOfBody(b) !== "capsule" || Number.isFinite(b.halfHeight) && b.halfHeight >= 0);
var finiteVecInput = (v) => {
  if (!v || typeof v !== "object") return false;
  const c = ("x" in v || "y" in v || "z" in v) && !Array.isArray(v) && !ArrayBuffer.isView(v) ? [v.x, v.y, v.z] : v;
  return Number.isFinite(c[0]) && Number.isFinite(c[1]) && Number.isFinite(c[2]);
};
function closestOnSegment(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = clamp3(dot([p[0] - a[0], p[1] - a[1], p[2] - a[2]], ab) / (dot(ab, ab) || 1), 0, 1);
  return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
}
function segmentSegment(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) {
    s = 0;
    t = 0;
  } else if (a <= 1e-12) {
    s = 0;
    t = clamp3(f / e, 0, 1);
  } else {
    const c = dot(d1, r);
    if (e <= 1e-12) {
      t = 0;
      s = clamp3(-c / a, 0, 1);
    } else {
      const b = dot(d1, d2), denom = a * e - b * b;
      s = denom > 1e-12 ? clamp3((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp3(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp3((b - c) / a, 0, 1);
      }
    }
  }
  return [
    [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s],
    [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]
  ];
}
function sphereBoxPen(center, radius, box) {
  const lo = [box.pos[0] - box.half[0], box.pos[1] - box.half[1], box.pos[2] - box.half[2]];
  const hi = [box.pos[0] + box.half[0], box.pos[1] + box.half[1], box.pos[2] + box.half[2]];
  const c = [clamp3(center[0], lo[0], hi[0]), clamp3(center[1], lo[1], hi[1]), clamp3(center[2], lo[2], hi[2])];
  const d = [center[0] - c[0], center[1] - c[1], center[2] - c[2]];
  const d2 = dot(d, d);
  if (d2 > radius * radius) return null;
  if (d2 > 1e-12) {
    const dist = Math.sqrt(d2);
    return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: radius - dist };
  }
  const faces = [
    [center[0] - lo[0], [-1, 0, 0]],
    [hi[0] - center[0], [1, 0, 0]],
    [center[1] - lo[1], [0, -1, 0]],
    [hi[1] - center[1], [0, 1, 0]],
    [center[2] - lo[2], [0, 0, -1]],
    [hi[2] - center[2], [0, 0, 1]]
  ].sort((p, q) => p[0] - q[0]);
  return { n: faces[0][1], pen: faces[0][0] + radius };
}
function capsuleBoxPen(pos, hh, radius, box) {
  const lo = [box.pos[0] - box.half[0], box.pos[1] - box.half[1], box.pos[2] - box.half[2]];
  const hi = [box.pos[0] + box.half[0], box.pos[1] + box.half[1], box.pos[2] + box.half[2]];
  const [a, b] = segEnds(pos, hh);
  let q = closestOnSegment(box.pos, a, b);
  let c = q;
  for (let i = 0; i < 4; i++) {
    c = [clamp3(q[0], lo[0], hi[0]), clamp3(q[1], lo[1], hi[1]), clamp3(q[2], lo[2], hi[2])];
    q = closestOnSegment(c, a, b);
  }
  c = [clamp3(q[0], lo[0], hi[0]), clamp3(q[1], lo[1], hi[1]), clamp3(q[2], lo[2], hi[2])];
  const d = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
  const dist = len3(d);
  if (dist > radius) return null;
  if (dist > 1e-9) return { n: [d[0] / dist, d[1] / dist, d[2] / dist], pen: radius - dist };
  const half = [radius, hh + radius, radius];
  let axis = 0, pen = Infinity;
  for (let i = 0; i < 3; i++) {
    const overlap = half[i] + box.half[i] - Math.abs(pos[i] - box.pos[i]);
    if (overlap < pen) {
      pen = overlap;
      axis = i;
    }
  }
  const n2 = [0, 0, 0];
  n2[axis] = pos[axis] >= box.pos[axis] ? 1 : -1;
  return { n: n2, pen: Math.max(pen, 0) };
}
var Body = class {
  constructor(opts = {}) {
    opts = opts && typeof opts === "object" ? opts : {};
    this.id = opts.id ?? NEXT_BODY++;
    this._uid = NEXT_UID++;
    this.shape = opts.shape === "box" || opts.shape === "capsule" ? opts.shape : "sphere";
    this.radius = Math.min(1e6, Math.max(1e-3, finite(opts.radius, 0.5)));
    this.half = vec32(opts.half, [0.5, 0.5, 0.5]).map((v) => Math.min(1e6, Math.max(1e-3, Math.abs(v))));
    const rawHeight = finite(opts.height, opts.half ? this.half[1] * 2 : this.radius * 2 + 1);
    this.height = Math.min(2e6, Math.max(this.radius * 2, finite(rawHeight, this.radius * 2 + 1)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.pos = vec32(opts.pos ?? opts.position);
    this.vel = vec32(opts.vel ?? opts.velocity);
    this.angVel = vec32(opts.angVel);
    this.quat = [finite(opts.quat?.[0], 0), finite(opts.quat?.[1], 0), finite(opts.quat?.[2], 0), finite(opts.quat?.[3], 1)];
    const ql = Math.hypot(...this.quat) || 1;
    this.quat = this.quat.map((v) => v / ql);
    this.dynamic = opts.dynamic ?? true;
    this.mass = Math.min(1e9, Math.max(1e-4, finite(opts.mass, 1)));
    this.invMass = this.dynamic ? 1 / this.mass : 0;
    this.restitution = clamp3(finite(opts.restitution, 0.35), 0, 1);
    this.friction = clamp3(finite(opts.friction, 0.55), 0, 2);
    this.linearDamping = clamp3(finite(opts.linearDamping, 0.02), 0, 1);
    this.angularDamping = clamp3(finite(opts.angularDamping, 0.12), 0, 1);
    this.isTrigger = !!opts.isTrigger;
    this.layer = layerBits(opts.layer ?? opts.collisionLayer, 1);
    this.mask = layerBits(opts.mask ?? opts.collisionMask, ALL_LAYERS);
    this.canSleep = opts.canSleep !== false;
    this.sleepSpeed = Number.isFinite(opts.sleepSpeed) ? Math.max(0, opts.sleepSpeed) : null;
    this.sleepTime = Number.isFinite(opts.sleepTime) ? Math.max(0, opts.sleepTime) : null;
    this.entity = opts.entity ?? null;
    this.onCollide = typeof opts.onCollide === "function" ? opts.onCollide : null;
    this.onTriggerEnter = typeof opts.onTriggerEnter === "function" ? opts.onTriggerEnter : null;
    this.onTriggerExit = typeof opts.onTriggerExit === "function" ? opts.onTriggerExit : null;
    this.sleeping = false;
    this.sleepTimer = 0;
    this._touching = /* @__PURE__ */ new Set();
  }
  get position() {
    return this.pos;
  }
  set position(v) {
    this.pos = vec32(v, this.pos);
    this.wake();
  }
  get velocity() {
    return this.vel;
  }
  set velocity(v) {
    this.vel = vec32(v, this.vel);
    if (this.vel[0] || this.vel[1] || this.vel[2]) this.wake();
  }
  get aabb() {
    const r = this.shape === "box" ? this.half : this.shape === "capsule" ? [this.radius, this.halfHeight + this.radius, this.radius] : [this.radius, this.radius, this.radius];
    return [
      [this.pos[0] - r[0], this.pos[1] - r[1], this.pos[2] - r[2]],
      [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]]
    ];
  }
  applyImpulse(imp) {
    if (!this.dynamic || !imp) return;
    const v = vec32(imp);
    this.vel[0] = clampMag(this.vel[0] + v[0] * this.invMass);
    this.vel[1] = clampMag(this.vel[1] + v[1] * this.invMass);
    this.vel[2] = clampMag(this.vel[2] + v[2] * this.invMass);
    this.sleeping = false;
  }
  wake() {
    this.sleeping = false;
    this.sleepTimer = 0;
  }
  // Force applied over dt seconds (default: one 60 Hz tick).
  applyForce(force, dt = 1 / 60) {
    if (!force || !Number.isFinite(dt) || dt <= 0) return;
    const f = vec32(force);
    this.applyImpulse([clampMag(f[0] * dt), clampMag(f[1] * dt), clampMag(f[2] * dt)]);
  }
  contains(p) {
    if (!p) return false;
    const q = vec32(p, [NaN, NaN, NaN]);
    if (!q.every(Number.isFinite)) return false;
    if (this.shape === "box") {
      return Math.abs(q[0] - this.pos[0]) <= this.half[0] && Math.abs(q[1] - this.pos[1]) <= this.half[1] && Math.abs(q[2] - this.pos[2]) <= this.half[2];
    }
    const c = this.shape === "capsule" ? closestOnSegment(q, ...segEnds(this.pos, this.halfHeight)) : this.pos;
    const d = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
    return dot(d, d) <= this.radius * this.radius;
  }
  _sanitize() {
    for (const key of ["pos", "vel", "angVel"]) {
      const a = this[key];
      if (!Array.isArray(a) || a.length < 3) {
        this[key] = vec32(a);
        continue;
      }
      for (let i = 0; i < 3; i++) a[i] = clampMag(finite(a[i], 0));
    }
    if (!Array.isArray(this.quat) || this.quat.length < 4 || !Number.isFinite(this.quat[0]) || !Number.isFinite(this.quat[1]) || !Number.isFinite(this.quat[2]) || !Number.isFinite(this.quat[3]) || Math.hypot(this.quat[0], this.quat[1], this.quat[2], this.quat[3]) < 1e-9) this.quat = [0, 0, 0, 1];
    this.radius = Math.min(1e6, Math.max(1e-3, finite(this.radius, 0.5)));
    if (!Array.isArray(this.half) || this.half.length < 3) this.half = [0.5, 0.5, 0.5];
    for (let i = 0; i < 3; i++) this.half[i] = Math.min(1e6, Math.max(1e-3, Math.abs(finite(this.half[i], 0.5))));
    this.height = Math.min(2e6, Math.max(this.radius * 2, finite(this.height, this.radius * 2 + 1)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.mass = Math.min(1e9, Math.max(1e-4, finite(this.mass, 1)));
    if (typeof this.onCollide !== "function") this.onCollide = null;
    if (typeof this.onTriggerEnter !== "function") this.onTriggerEnter = null;
    if (typeof this.onTriggerExit !== "function") this.onTriggerExit = null;
    if (!(this._touching instanceof Set)) this._touching = /* @__PURE__ */ new Set();
    this.invMass = this.dynamic ? 1 / this.mass : 0;
    this.restitution = clamp3(finite(this.restitution, 0.35), 0, 1);
    this.friction = clamp3(finite(this.friction, 0.55), 0, 2);
    this.linearDamping = clamp3(finite(this.linearDamping, 0.02), 0, 1);
    this.angularDamping = clamp3(finite(this.angularDamping, 0.12), 0, 1);
    this.layer = layerBits(this.layer, 1);
    this.mask = layerBits(this.mask, ALL_LAYERS);
    if (this.shape !== "box" && this.shape !== "capsule" && this.shape !== "sphere") this.shape = "sphere";
    this.sleepSpeed = Number.isFinite(this.sleepSpeed) && this.sleepSpeed >= 0 ? this.sleepSpeed : null;
    this.sleepTime = Number.isFinite(this.sleepTime) && this.sleepTime >= 0 ? this.sleepTime : null;
    if (!this.dynamic) this.sleeping = false;
  }
};
var PhysicsWorld = class {
  constructor(opts = {}) {
    opts = opts && typeof opts === "object" ? opts : {};
    this.gravity = Array.isArray(opts.gravity) ? vec32(opts.gravity, [0, GRAV, 0]) : Number.isFinite(opts.gravity) ? [0, -Math.abs(opts.gravity), 0] : [0, GRAV, 0];
    this.bodies = [];
    this.events = [];
    this.iterations = Math.round(clamp3(finite(opts.iterations, 4), 1, 12));
    this.cellSize = Math.min(1e6, Math.max(0.5, finite(opts.cellSize, 5)));
    this.allowSleep = opts.allowSleep !== false;
    this.sleepSpeed = Math.max(0, finite(opts.sleepSpeed, 0.03));
    this.sleepTime = Math.max(0, finite(opts.sleepTime, 0.6));
    this.sleepWakeSpeed = Math.max(0, finite(opts.sleepWakeSpeed, 0.3));
    this._grid = /* @__PURE__ */ new Map();
    this._pairs = [];
    this._pairPool = [];
    this._cellPool = [];
    this._contactKeys = /* @__PURE__ */ new Set();
    this._eventKeys = null;
  }
  add(opts) {
    const b = opts instanceof Body ? opts : new Body(opts);
    try {
      b._removed = false;
    } catch {
    }
    if (!this.bodies.includes(b)) this.bodies.push(b);
    return b;
  }
  addBody(opts) {
    return this.add(opts);
  }
  remove(body) {
    const target = body instanceof Body ? body : this.bodies.find((b) => b.id === body);
    if (!target) return false;
    const i = this.bodies.indexOf(target);
    if (i >= 0) this.bodies.splice(i, 1);
    try {
      target._removed = true;
    } catch {
    }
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
    dt = clamp3(finite(dt, 1 / 60), 0, 1 / 20);
    if (dt <= 0) return;
    let sub = 1;
    if (Array.isArray(this.bodies)) {
      const g = vec32(this.gravity, [0, GRAV, 0]);
      const gMag = len3(g);
      for (const b of this.bodies) {
        if (!b || !b.dynamic || b.sleeping || typeof b._sanitize !== "function") continue;
        b._sanitize();
        extentsInto(b, _ext);
        const minExtent = Math.min(_ext[0], _ext[1], _ext[2]);
        const disp = (len3(b.vel) + gMag * dt) * dt;
        if (minExtent > 0 && disp > 2 * minExtent) {
          sub = Math.max(sub, Math.min(MAX_SUBSTEPS, Math.ceil(disp / (2 * minExtent))));
        }
      }
    }
    if (sub <= 1) {
      this._stepOnce(dt);
      return;
    }
    this._eventKeys = /* @__PURE__ */ new Set();
    try {
      const h = dt / sub;
      for (let i = 0; i < sub; i++) this._stepOnce(h);
    } finally {
      this._eventKeys = null;
    }
  }
  _stepOnce(dt) {
    this.iterations = Math.round(clamp3(finite(this.iterations, 4), 1, 12));
    this.cellSize = Math.min(1e6, Math.max(0.5, finite(this.cellSize, 5)));
    this.sleepSpeed = Math.max(0, finite(this.sleepSpeed, 0.03));
    this.sleepTime = Math.max(0, finite(this.sleepTime, 0.6));
    this.sleepWakeSpeed = Math.max(0, finite(this.sleepWakeSpeed, 0.3));
    if (!Array.isArray(this.bodies)) this.bodies = [];
    if (!Array.isArray(this.events)) this.events = [];
    const g = vec32(this.gravity, [0, GRAV, 0]);
    this.gravity = g;
    for (const b of this.bodies) {
      b._sanitize();
      if (!b.dynamic) continue;
      if (b.sleeping) {
        if (Math.hypot(g[0], g[2]) > -g[1]) {
          b.wake();
        } else {
          extentsInto(b, _ext);
          const loX = b.pos[0] - _ext[0], hiX = b.pos[0] + _ext[0];
          const loY = b.pos[1] - _ext[1];
          const loZ = b.pos[2] - _ext[2], hiZ = b.pos[2] + _ext[2];
          const supported = this.bodies.some((o) => {
            if (o === b || o.isTrigger || !canCollide(b, o)) return false;
            extentsInto(o, _ext);
            const oTop = o.pos[1] + _ext[1];
            return oTop >= loY - 0.1 && oTop <= loY + 0.05 && o.pos[0] - _ext[0] <= hiX - 0.01 && o.pos[0] + _ext[0] >= loX + 0.01 && o.pos[2] - _ext[2] <= hiZ - 0.01 && o.pos[2] + _ext[2] >= loZ + 0.01;
          });
          if (supported) continue;
          b.wake();
        }
      }
      b.vel[0] += g[0] * dt;
      b.vel[1] += g[1] * dt;
      b.vel[2] += g[2] * dt;
      const ld = Math.exp(-b.linearDamping * dt * 60);
      b.vel[0] *= ld;
      b.vel[1] *= ld;
      b.vel[2] *= ld;
      b.pos[0] += b.vel[0] * dt;
      b.pos[1] += b.vel[1] * dt;
      b.pos[2] += b.vel[2] * dt;
      const ad = Math.exp(-b.angularDamping * dt * 60);
      b.angVel[0] *= ad;
      b.angVel[1] *= ad;
      b.angVel[2] *= ad;
      const w = b.angVel, half = 0.5 * dt;
      const dq = [w[0] * half, w[1] * half, w[2] * half, 0];
      const q = b.quat;
      const nx = q[3] * dq[0] + q[0] * dq[3] + q[1] * dq[2] - q[2] * dq[1];
      const ny = q[3] * dq[1] - q[0] * dq[2] + q[1] * dq[3] + q[2] * dq[0];
      const nz = q[3] * dq[2] + q[0] * dq[1] - q[1] * dq[0] + q[2] * dq[3];
      const nw = q[3] * dq[3] - q[0] * dq[0] - q[1] * dq[1] - q[2] * dq[2];
      q[0] += nx;
      q[1] += ny;
      q[2] += nz;
      q[3] += nw;
      const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      q[0] /= l;
      q[1] /= l;
      q[2] /= l;
      q[3] /= l;
    }
    this._broadphase();
    this._contactKeys.clear();
    for (let it = 0; it < this.iterations; it++) {
      for (const [a, b] of this._pairs) this._narrow(a, b);
    }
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
    const cellPool = this._cellPool || (this._cellPool = []);
    for (const cell of this._grid.values()) {
      cell.length = 0;
      cellPool.push(cell);
    }
    this._grid.clear();
    if (!Array.isArray(this._pairs)) this._pairs = [];
    this._pairs.length = 0;
    const pairPool = this._pairPool || (this._pairPool = []);
    const seen = /* @__PURE__ */ new Set();
    const large = [];
    const consider = (x, y) => {
      if (x === y || !x.dynamic && !y.dynamic && !x.isTrigger && !y.isTrigger || !canCollide(x, y)) return;
      if (!x.isTrigger && !y.isTrigger && (x.sleeping && (!y.dynamic || y.sleeping) || y.sleeping && (!x.dynamic || x.sleeping))) return;
      const p = x._uid < y._uid ? x : y;
      const q = p === x ? y : x;
      const pk = pairKey(p._uid, q._uid);
      if (seen.has(pk)) return;
      seen.add(pk);
      let pair = pairPool[this._pairs.length];
      if (!pair) pair = pairPool[this._pairs.length] = [p, q];
      else {
        pair[0] = p;
        pair[1] = q;
      }
      this._pairs.push(pair);
    };
    for (const b of this.bodies) {
      extentsInto(b, _ext);
      const x0 = Math.floor((b.pos[0] - _ext[0]) / cs), x1 = Math.floor((b.pos[0] + _ext[0]) / cs);
      const y0 = Math.floor((b.pos[1] - _ext[1]) / cs), y1 = Math.floor((b.pos[1] + _ext[1]) / cs);
      const z0 = Math.floor((b.pos[2] - _ext[2]) / cs), z1 = Math.floor((b.pos[2] + _ext[2]) / cs);
      if (Math.abs(x0) > 1e9 || Math.abs(x1) > 1e9 || Math.abs(y0) > 1e9 || Math.abs(y1) > 1e9 || Math.abs(z0) > 1e9 || Math.abs(z1) > 1e9 || (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 512) {
        large.push(b);
        continue;
      }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = x * 73856093 ^ y * 19349663 ^ z * 83492791 | 0;
        let cell = this._grid.get(key);
        if (!cell) {
          cell = cellPool.pop() || [];
          this._grid.set(key, cell);
        }
        for (const other of cell) consider(other, b);
        cell.push(b);
      }
    }
    for (const b of large) for (const other of this.bodies) consider(b, other);
  }
  // Returns {n, pen} with n pointing a -> b, or null when separated.
  _penetration(a, b) {
    const sa = a.shape === "box" || a.shape === "capsule" ? a.shape : "sphere";
    const sb = b.shape === "box" || b.shape === "capsule" ? b.shape : "sphere";
    if (sa === "sphere" && sb === "sphere") {
      const d2 = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
      const dist2 = len3(d2), r2 = a.radius + b.radius;
      if (dist2 >= r2) return null;
      if (dist2 < 1e-9) return { n: [0, 1, 0], pen: r2 };
      return { n: [d2[0] / dist2, d2[1] / dist2, d2[2] / dist2], pen: r2 - dist2 };
    }
    if (sa === "box" && sb === "box") {
      const overlap = [0, 1, 2].map((i) => Math.min(a.pos[i] + a.half[i], b.pos[i] + b.half[i]) - Math.max(a.pos[i] - a.half[i], b.pos[i] - b.half[i]));
      if (overlap[0] <= 0 || overlap[1] <= 0 || overlap[2] <= 0) return null;
      let axis = 0;
      if (overlap[1] < overlap[axis]) axis = 1;
      if (overlap[2] < overlap[axis]) axis = 2;
      const n2 = [0, 0, 0];
      n2[axis] = b.pos[axis] >= a.pos[axis] ? 1 : -1;
      return { n: n2, pen: overlap[axis] };
    }
    if (sa === "sphere" && sb === "box") {
      const hit = sphereBoxPen(a.pos, a.radius, b);
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
    if (sa === "box" && sb === "sphere") return sphereBoxPen(b.pos, b.radius, a);
    if (sa === "capsule" && sb === "box") {
      const hit = capsuleBoxPen(a.pos, a.halfHeight, a.radius, b);
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
    if (sa === "box" && sb === "capsule") return capsuleBoxPen(b.pos, b.halfHeight, b.radius, a);
    if (sa === "capsule" && sb === "sphere") {
      const c = closestOnSegment(b.pos, ...segEnds(a.pos, a.halfHeight));
      const d2 = [b.pos[0] - c[0], b.pos[1] - c[1], b.pos[2] - c[2]];
      const dist2 = len3(d2), r2 = a.radius + b.radius;
      if (dist2 >= r2) return null;
      if (dist2 < 1e-9) return { n: [0, 1, 0], pen: r2 };
      return { n: [d2[0] / dist2, d2[1] / dist2, d2[2] / dist2], pen: r2 - dist2 };
    }
    if (sa === "sphere" && sb === "capsule") {
      const hit = this._penetration(b, a);
      return hit && { n: hit.n.map((v) => -v), pen: hit.pen };
    }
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
    if (a._removed || b._removed) return;
    const hit = this._penetration(a, b);
    if (!hit || !(hit.pen > 0)) return;
    this._contact(a, b, hit.n, hit.pen);
  }
  _contact(a, b, n2, pen) {
    const key = pairKey(a._uid, b._uid);
    const firstThisStep = !(this._eventKeys || this._contactKeys).has(key);
    this._contactKeys.add(key);
    if (this._eventKeys) this._eventKeys.add(key);
    if (a.isTrigger || b.isTrigger) {
      for (const [trig, other] of [[a, b], [b, a]]) {
        if (!trig.isTrigger) continue;
        if (!trig._touching.has(other._uid)) {
          trig._touching.add(other._uid);
          safeCall(trig.onTriggerEnter, other, trig);
        }
        if (!other.isTrigger) other._touching.add(trig._uid);
      }
      if (firstThisStep) {
        const trig = a.isTrigger ? a : b;
        if (this.events.length < 4096) this.events.push({ type: "trigger", trigger: trig, other: trig === a ? b : a });
      }
      return;
    }
    a._touching.add(b._uid);
    b._touching.add(a._uid);
    const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
    const vn = dot(rv, n2);
    if (vn < -this.sleepWakeSpeed) {
      a.wake();
      b.wake();
    }
    const invA = a.sleeping ? 0 : a.invMass;
    const invB = b.sleeping ? 0 : b.invMass;
    const invSum = invA + invB;
    if (invSum <= 0) return;
    const corr = Math.max(pen - 5e-4, 0) * 0.85 / invSum;
    if (invA > 0) {
      a.pos[0] -= n2[0] * corr * invA;
      a.pos[1] -= n2[1] * corr * invA;
      a.pos[2] -= n2[2] * corr * invA;
    }
    if (invB > 0) {
      b.pos[0] += n2[0] * corr * invB;
      b.pos[1] += n2[1] * corr * invB;
      b.pos[2] += n2[2] * corr * invB;
    }
    if (vn >= 0) {
      if (firstThisStep) {
        if (this.events.length < 4096) this.events.push({ type: "collide", a, b, impulse: 0, normal: [...n2], penetration: pen });
        safeCall(a.onCollide, b, 0);
        safeCall(b.onCollide, a, 0);
      }
      return;
    }
    const e = -vn > 1 ? Math.min(a.restitution, b.restitution) : 0;
    const j = -(1 + e) * vn / invSum;
    const imp = [n2[0] * j, n2[1] * j, n2[2] * j];
    a.vel[0] -= imp[0] * invA;
    a.vel[1] -= imp[1] * invA;
    a.vel[2] -= imp[2] * invA;
    b.vel[0] += imp[0] * invB;
    b.vel[1] += imp[1] * invB;
    b.vel[2] += imp[2] * invB;
    if (invA > 0) a.sleeping = false;
    if (invB > 0) b.sleeping = false;
    const t = [rv[0] - vn * n2[0], rv[1] - vn * n2[1], rv[2] - vn * n2[2]];
    const tl = len3(t);
    if (tl > 1e-5) {
      const tx = t[0] / tl, ty = t[1] / tl, tz = t[2] / tl;
      const jt = -(rv[0] * tx + rv[1] * ty + rv[2] * tz) / invSum;
      const mu = Math.sqrt(a.friction * b.friction);
      const fj = clamp3(jt, -mu * j, mu * j);
      a.vel[0] -= tx * fj * invA;
      a.vel[1] -= ty * fj * invA;
      a.vel[2] -= tz * fj * invA;
      b.vel[0] += tx * fj * invB;
      b.vel[1] += ty * fj * invB;
      b.vel[2] += tz * fj * invB;
    }
    if (firstThisStep) {
      if (this.events.length < 4096) this.events.push({ type: "collide", a, b, impulse: j, normal: [...n2], penetration: pen });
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
    const c = vec32(center, [NaN, NaN, NaN]);
    const r = Math.min(1e8, finite(radius, NaN));
    if (!c.every(Number.isFinite) || !(r >= 0)) return [];
    const mask = layerBits(opts?.mask, ALL_LAYERS);
    const probe = { shape: "sphere", pos: c, radius: r, halfHeight: 0, half: [r, r, r] };
    const filter = typeof opts?.filter === "function" ? opts.filter : null;
    return (Array.isArray(this.bodies) ? this.bodies : []).filter((b) => queryableBody(b) && ((b.layer ?? 1) & mask) !== 0 && (opts?.includeTriggers !== false || !b.isTrigger) && (!filter || safeFilter(filter, b)) && this._penetration(probe, b) !== null);
  }
  _raycastHits(origin, dir, maxDist = 100, opts = {}, nearestOnly = true) {
    if (!finiteVecInput(origin) || !finiteVecInput(dir)) return [];
    const o = vec32(origin);
    const raw = vec32(dir);
    const dl = len3(raw);
    if (dl < 1e-12) return [];
    const d = [raw[0] / dl, raw[1] / dl, raw[2] / dl];
    const limit = Math.max(0, finite(maxDist, 100));
    const mask = layerBits(opts?.mask, ALL_LAYERS);
    const hits = [];
    const byBody = /* @__PURE__ */ new Map();
    const consider = (body, t, n2) => {
      if (t === null || !Number.isFinite(t) || t < 0 || t > limit) return;
      const hit = {
        body,
        point: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t],
        normal: n2,
        distance: t
      };
      if (nearestOnly) {
        if (!hits.length || t < hits[0].distance) hits[0] = hit;
      } else if (!byBody.has(body) || t < byBody.get(body).distance) byBody.set(body, hit);
    };
    for (const b of Array.isArray(this.bodies) ? this.bodies : []) {
      if (!queryableBody(b)) continue;
      if (((b.layer ?? 1) & mask) === 0) continue;
      if (opts?.includeTriggers === false && b.isTrigger) continue;
      if (typeof opts?.filter === "function" && !safeFilter(opts.filter, b)) continue;
      const shape = shapeOfBody(b);
      if (shape === "sphere") {
        const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
        const bq = dot(oc, d);
        const cq = dot(oc, oc) - b.radius ** 2;
        const disc = bq * bq - cq;
        if (disc < 0) continue;
        let t = -bq - Math.sqrt(disc);
        if (t < 0) t = -bq + Math.sqrt(disc);
        if (t < 0) continue;
        const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        consider(b, t, b.radius > 0 ? [(p[0] - b.pos[0]) / b.radius, (p[1] - b.pos[1]) / b.radius, (p[2] - b.pos[2]) / b.radius] : [-d[0], -d[1], -d[2]]);
      } else if (shape === "box") {
        const [lo, hi] = b.aabb;
        let tmin = -Infinity, tmax = Infinity, axisMin = -1, axisMax = -1;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(d[i]) < 1e-12) {
            if (o[i] < lo[i] || o[i] > hi[i]) {
              tmin = Infinity;
              break;
            }
          } else {
            let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
            if (t1 > t2) {
              const tmp = t1;
              t1 = t2;
              t2 = tmp;
            }
            if (t1 > tmin) {
              tmin = t1;
              axisMin = i;
            }
            if (t2 < tmax) {
              tmax = t2;
              axisMax = i;
            }
          }
        }
        if (tmin > tmax || tmax < 0) continue;
        const inside = tmin < 0;
        const t = inside ? tmax : tmin;
        const axis = inside ? axisMax : axisMin;
        if (axis < 0) continue;
        const n2 = [0, 0, 0];
        n2[axis] = (inside ? 1 : -1) * Math.sign(d[axis]);
        consider(b, t, n2);
      } else {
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
          consider(b, t, b.radius > 0 ? [(p[0] - c[0]) / b.radius, (p[1] - c[1]) / b.radius, (p[2] - c[2]) / b.radius] : [-d[0], -d[1], -d[2]]);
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
              consider(b, t, b.radius > 0 ? [(p[0] - b.pos[0]) / b.radius, 0, (p[2] - b.pos[2]) / b.radius] : [-d[0], 0, -d[2]]);
              break;
            }
          }
        }
      }
    }
    if (!nearestOnly) return [...byBody.values()].sort((x, y) => x.distance - y.distance);
    return hits;
  }
};
var CharacterController = class {
  constructor(world, opts = {}) {
    opts = opts && typeof opts === "object" ? opts : {};
    this.world = world ?? null;
    this.radius = Math.max(0.01, finite(opts.radius, 0.35));
    this.height = Math.max(this.radius * 2, finite(opts.height, 1.8));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.speed = Math.max(0, finite(opts.speed, 6));
    this.jumpSpeed = Math.max(0, finite(opts.jumpSpeed, 8));
    this.gravity = Array.isArray(opts.gravity) ? finite(opts.gravity[1], GRAV) : opts.gravity != null ? -Math.abs(finite(opts.gravity, -GRAV)) : finite(world?.gravity?.[1], GRAV);
    this.stepHeight = Math.max(0, finite(opts.stepHeight, 0.45));
    this.dashSpeed = Math.max(0, finite(opts.dashSpeed, Math.max(this.speed * 3, 14)));
    this.dashDuration = clamp3(finite(opts.dashDuration, 0.18), 0.01, 2);
    this.dashCooldown = Math.max(0, finite(opts.dashCooldown, 0.6));
    this.position = vec32(opts.position ?? opts.pos, [0, this.height / 2, 0]);
    this.velocity = vec32(opts.velocity ?? opts.vel);
    this.grounded = false;
    this._input = [0, 0, 0];
    this._facing = [0, 0, -1];
    this.layer = layerBits(opts.layer ?? opts.collisionLayer, 1);
    this.mask = layerBits(opts.mask ?? opts.collisionMask, ALL_LAYERS);
    this.coyoteTime = clamp3(finite(opts.coyoteTime, 0.1), 0, 1);
    this.jumpBufferTime = clamp3(finite(opts.jumpBufferTime, 0.12), 0, 1);
    this._coyote = 0;
    this._jumpBuffer = 0;
    this._dashVel = [0, 0, 0];
    this._dashTime = 0;
    this._dashCooldown = 0;
  }
  get pos() {
    return this.position;
  }
  get vel() {
    return this.velocity;
  }
  get canDash() {
    return !(this._dashCooldown > 0);
  }
  get dashCooldownRemaining() {
    return Number.isFinite(this._dashCooldown) ? Math.max(0, this._dashCooldown) : 0;
  }
  get feetY() {
    return this.position[1] - this.height / 2;
  }
  teleport(position) {
    this.position = vec32(position, this.position);
    this.velocity = [0, 0, 0];
    this.grounded = false;
    this._coyote = 0;
    this._jumpBuffer = 0;
    return this;
  }
  _setInput(inputVec) {
    const v = vec32(inputVec);
    v[1] = 0;
    const l = len3(v);
    if (l > 1e-6) this._facing = [v[0] / l, 0, v[2] / l];
    if (l > 1) {
      v[0] /= l;
      v[2] /= l;
    }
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
    if (!Array.isArray(this.velocity)) this.velocity = vec32(this.velocity);
    if (this.grounded || this._coyote > 0) {
      this.velocity[1] = this.jumpSpeed;
      this.grounded = false;
      this._coyote = 0;
      this._jumpBuffer = 0;
      return true;
    }
    this._jumpBuffer = clamp3(finite(this.jumpBufferTime, 0.12), 0, 1);
    return false;
  }
  // Fast horizontal burst. power = dash speed (units/s); dir defaults to the
  // current facing. Returns false while on cooldown.
  dash(dir, power) {
    if (!Number.isFinite(this._dashCooldown) || this._dashCooldown < 0) this._dashCooldown = 0;
    if (this._dashCooldown > 0) return false;
    this._facing = vec32(this._facing, [0, 0, -1]);
    let v = dir ? vec32(dir) : [...this._facing];
    v[1] = 0;
    let l = len3(v);
    if (l < 1e-9) {
      v = [...this._facing];
      l = len3(v) || 1;
    }
    const p = clamp3(finite(power, this.dashSpeed), 0, 60);
    this._dashVel = [v[0] / l * p, 0, v[2] / l * p];
    this._facing = [v[0] / l, 0, v[2] / l];
    this._dashTime = clamp3(finite(this.dashDuration, 0.18), 0.01, 2);
    this._dashCooldown = Math.max(0, finite(this.dashCooldown, 0.6));
    if (!Array.isArray(this.velocity)) this.velocity = vec32(this.velocity);
    this.velocity[0] = this._dashVel[0];
    this.velocity[2] = this._dashVel[2];
    return true;
  }
  update(dt, input) {
    if (input !== void 0) {
      const v = Array.isArray(input) ? input : Array.isArray(input?.move) ? input.move : Array.isArray(input?.axis) ? [input.axis[0], 0, input.axis[1]] : [finite(input?.x, 0), 0, finite(input?.z, 0)];
      this._setInput(v);
      if (input?.jump) this.jump();
    }
    dt = clamp3(finite(dt, 1 / 60), 0, 0.25);
    this.radius = Math.min(1e4, Math.max(0.01, finite(this.radius, 0.35)));
    this.height = Math.min(2e4, Math.max(this.radius * 2, finite(this.height, 1.8)));
    this.halfHeight = Math.max(0, this.height / 2 - this.radius);
    this.speed = Math.min(1e4, Math.max(0, finite(this.speed, 6)));
    this.jumpSpeed = Math.min(1e4, Math.max(0, finite(this.jumpSpeed, 8)));
    this.gravity = clamp3(finite(this.gravity, GRAV), -1e4, 1e4);
    this.stepHeight = Math.min(1e4, Math.max(0, finite(this.stepHeight, 0.45)));
    this.dashSpeed = Math.min(1e4, Math.max(0, finite(this.dashSpeed, 14)));
    this.dashDuration = clamp3(finite(this.dashDuration, 0.18), 0.01, 2);
    this.dashCooldown = Math.max(0, finite(this.dashCooldown, 0.6));
    this.coyoteTime = clamp3(finite(this.coyoteTime, 0.1), 0, 1);
    this.jumpBufferTime = clamp3(finite(this.jumpBufferTime, 0.12), 0, 1);
    this._setInput(this._input);
    this._dashVel = vec32(this._dashVel);
    for (const k of ["_dashTime", "_dashCooldown", "_coyote", "_jumpBuffer"]) {
      if (!Number.isFinite(this[k]) || this[k] < 0) this[k] = 0;
    }
    this.position = vec32(this.position, [0, this.height / 2, 0]);
    this.velocity = vec32(this.velocity);
    if (dt <= 0) return this;
    const speedNow = Math.max(len3(this.velocity), this._dashTime > 0 ? len3(this._dashVel) : 0, this.speed);
    const sub = Math.round(clamp3(Math.ceil(speedNow * dt / (this.radius * 0.5)), 1, 512));
    const h = dt / sub;
    const obstacles = this._obstacles();
    for (let i = 0; i < sub; i++) this._substep(h, obstacles);
    if (this.grounded) {
      this._coyote = this.coyoteTime;
      if (this._jumpBuffer > 0) this.jump();
    } else {
      this._coyote = Math.max(0, this._coyote - dt);
      this._jumpBuffer = Math.max(0, this._jumpBuffer - dt);
    }
    this.position = vec32(this.position, [0, this.height / 2, 0]);
    this.velocity = vec32(this.velocity);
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
    if (shape === "box") return capsuleBoxPen(this.position, this.halfHeight, this.radius, ob);
    if (shape === "sphere") {
      const c = closestOnSegment(ob.pos, ...segEnds(this.position, this.halfHeight));
      const d2 = [c[0] - ob.pos[0], c[1] - ob.pos[1], c[2] - ob.pos[2]];
      const dist2 = len3(d2), r2 = this.radius + ob.radius;
      if (dist2 >= r2) return null;
      if (dist2 < 1e-9) return { n: [0, 1, 0], pen: r2 };
      return { n: [d2[0] / dist2, d2[1] / dist2, d2[2] / dist2], pen: r2 - dist2 };
    }
    const [pc, po] = segmentSegment(
      ...segEnds(this.position, this.halfHeight),
      ...segEnds(ob.pos, ob.halfHeight)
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
    const desired = dashing ? this._dashVel : [this._input[0] * this.speed, 0, this._input[2] * this.speed];
    const k = dashing ? 40 : wasGrounded ? 18 : 4;
    const blend = 1 - Math.exp(-k * h);
    this.velocity[0] += (desired[0] - this.velocity[0]) * blend;
    this.velocity[2] += (desired[2] - this.velocity[2]) * blend;
    this.velocity[1] = clamp3(this.velocity[1] + this.gravity * h, -50, Math.max(50, this.jumpSpeed));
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
        if (ob.shape === "box" && this.stepHeight > 0 && (wasGrounded || this.velocity[1] <= 0.1)) {
          const top = ob.pos[1] + ob.half[1];
          const step = top - this.feetY;
          const toward = -(this.velocity[0] * hit.n[0] + this.velocity[2] * hit.n[2]);
          if (step > 1e-3 && step <= this.stepHeight && toward > 0.1 && Math.abs(hit.n[1]) < 0.9) {
            const savedY = this.position[1];
            this.position[1] += step + 1e-3;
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
};
var Physics = {
  World: PhysicsWorld,
  Body,
  RigidBody: Body,
  CharacterController,
  raycast: (world, o, d, m, opts) => world.raycast(o, d, m, opts),
  canCollide
};

// src/particles.js
var CURVES = { linear: 0, easeOut: 1, easeIn: 2, pulse: 3, growShrink: 4 };
function curve(code, t) {
  switch (code) {
    case 1:
      return 1 - (1 - t) * (1 - t);
    case 2:
      return t * t;
    case 3:
      return Math.sin(t * Math.PI);
    case 4:
      return Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (1 - t * t * 0.35);
    default:
      return t;
  }
}
var vec = (p, d = 0) => Array.isArray(p) ? [n(p[0], d), n(p[1], d), n(p[2], d)] : [n(p?.x, d), n(p?.y, d), n(p?.z, d)];
var ParticleSystem = class {
  constructor(opts = {}) {
    opts = opts && typeof opts === "object" ? opts : {};
    const rawMax = typeof opts.max === "number" && Number.isFinite(opts.max) ? opts.max : 4096;
    this.max = Math.max(16, Math.min(65536, Math.floor(rawMax)));
    this.data = new Float32Array(this.max * 8);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.size0 = new Float32Array(this.max);
    this.size1 = new Float32Array(this.max);
    this.grav = new Float32Array(this.max);
    this.drag = new Float32Array(this.max);
    this._colA = new Float32Array(this.max * 3);
    this._colB = new Float32Array(this.max * 3);
    this._alpha = new Float32Array(this.max);
    this._fadeIn = new Float32Array(this.max);
    this._curve = new Uint8Array(this.max);
    this._swirl = new Float32Array(this.max);
    this._turb = new Float32Array(this.max);
    this._seed = new Float32Array(this.max);
    this._center = new Float32Array(this.max * 3);
    this._trailAcc = new Float32Array(this.max);
    this._trailLife = new Float32Array(this.max);
    this._trailSize = new Float32Array(this.max);
    this.alive = 0;
    this.count = 0;
    this.blend = opts.blend === "alpha" || opts.blend === "normal" ? opts.blend : "additive";
    this.wind = vec(opts.wind);
    this._emitAcc = 0;
    this._time = 0;
    this._ghosts = [];
  }
  /**
   * Emit one particle. Beyond pos/vel/color/size/sizeEnd/life/gravity/drag:
   * colorEnd [r,g,b] gradient, fadeIn (0..1 of life), sizeCurve
   * ('linear'|'easeOut'|'easeIn'|'pulse'|'growShrink'), swirl (rad/s around
   * the Y axis through `center`, default emit pos), turbulence (strength),
   * trail: true | { life, size } to shed fading ghost copies while alive.
   * drag < 1 is velocity retention per 60fps frame (0.98 = gentle);
   * drag >= 1 is an exponential damping coefficient.
   */
  emit(p = {}) {
    if (!p || typeof p !== "object") p = {};
    if (this.alive >= this.max) return -1;
    const i = this.alive++;
    this.count = this.alive;
    const d = this.data, v = this.vel;
    const pos = vec(p.pos);
    d[i * 8] = clampMag2(pos[0], 1e7);
    d[i * 8 + 1] = clampMag2(pos[1], 1e7);
    d[i * 8 + 2] = clampMag2(pos[2], 1e7);
    const c = Array.isArray(p.color) || ArrayBuffer.isView(p.color) ? p.color : [1, 0.6, 0.2, 1];
    const cEnd = Array.isArray(p.colorEnd) || ArrayBuffer.isView(p.colorEnd) ? p.colorEnd : c;
    this._colA[i * 3] = clampMag2(n(c[0], 1), 1e4);
    this._colA[i * 3 + 1] = clampMag2(n(c[1], 0.6), 1e4);
    this._colA[i * 3 + 2] = clampMag2(n(c[2], 0.2), 1e4);
    this._colB[i * 3] = clampMag2(n(cEnd[0], this._colA[i * 3]), 1e4);
    this._colB[i * 3 + 1] = clampMag2(n(cEnd[1], this._colA[i * 3 + 1]), 1e4);
    this._colB[i * 3 + 2] = clampMag2(n(cEnd[2], this._colA[i * 3 + 2]), 1e4);
    this._alpha[i] = Math.min(1e4, Math.max(0, n(c[3], 1)));
    d[i * 8 + 3] = this._colA[i * 3];
    d[i * 8 + 4] = this._colA[i * 3 + 1];
    d[i * 8 + 5] = this._colA[i * 3 + 2];
    d[i * 8 + 6] = this._alpha[i];
    d[i * 8 + 7] = Math.min(1e4, Math.max(1e-3, n(p.size, 0.2)));
    const vel = vec(p.vel);
    v[i * 3] = clampMag2(vel[0], 1e6);
    v[i * 3 + 1] = clampMag2(vel[1], 1e6);
    v[i * 3 + 2] = clampMag2(vel[2], 1e6);
    this.maxLife[i] = this.life[i] = Math.min(3600, Math.max(0.01, n(p.life, 1)));
    this.size0[i] = Math.min(1e4, Math.max(1e-3, n(p.size, 0.2)));
    this.size1[i] = Math.min(1e4, Math.max(0, n(p.sizeEnd, this.size0[i] * 0.2)));
    this.grav[i] = clampMag2(n(p.gravity, 0), 1e6);
    this.drag[i] = clampMag2(n(p.drag, 0.98), 1e4);
    this._fadeIn[i] = Math.min(0.9, Math.max(0, n(p.fadeIn, 0)));
    this._curve[i] = CURVES[p.sizeCurve] ?? 0;
    this._swirl[i] = clampMag2(n(p.swirl, 0), 1e4);
    this._turb[i] = Math.min(1e4, Math.max(0, n(p.turbulence, 0)));
    this._seed[i] = Math.random() * 100;
    const center = p.center ? vec(p.center) : pos;
    this._center[i * 3] = clampMag2(center[0], 1e7);
    this._center[i * 3 + 1] = clampMag2(center[1], 1e7);
    this._center[i * 3 + 2] = clampMag2(center[2], 1e7);
    const trail = p.trail === true ? {} : p.trail || null;
    this._trailLife[i] = trail ? Math.max(0.02, n(trail.life, 0.3)) : 0;
    this._trailSize[i] = trail ? Math.max(0.05, n(trail.size, 0.75)) : 0;
    this._trailAcc[i] = 0;
    return i;
  }
  /**
   * Burst of particles. opts.shape: 'sphere' (default) | 'shell' | 'ring' |
   * 'disc' | 'cone' | 'line'. cone/line use opts.dir; ring/disc lie in the
   * XZ plane (opts.axis 'y' default, or 'x'/'z') with opts.radius.
   * All emit() curve/force options pass through.
   */
  burst(pos, opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    const count = Math.max(0, Math.min(512, Math.floor(n(opts.count, 24))));
    const speed = n(opts.speed, 6), spread = n(opts.spread, 1);
    const origin = vec(pos);
    const dir = norm(vec(opts.dir, 0), [0, 1, 0]);
    const shape = opts.shape || "sphere";
    const radius = Math.max(0, n(opts.radius, 1));
    for (let k = 0; k < count; k++) {
      let p = [...origin];
      let vel;
      const s = speed * (0.35 + Math.random() * 0.65) * spread;
      if (shape === "ring" || shape === "disc") {
        const th = k / Math.max(1, count) * Math.PI * 2 + Math.random() * 0.15;
        const r = shape === "ring" ? radius : radius * Math.sqrt(Math.random());
        const [u, w] = planeAxes(opts.axis);
        p = [
          origin[0] + (u[0] * Math.cos(th) + w[0] * Math.sin(th)) * r,
          origin[1] + (u[1] * Math.cos(th) + w[1] * Math.sin(th)) * r,
          origin[2] + (u[2] * Math.cos(th) + w[2] * Math.sin(th)) * r
        ];
        const out = shape === "ring" ? 1 : 0.35;
        vel = [(p[0] - origin[0]) / (r || 1) * s * out, n(opts.rise, 0), (p[2] - origin[2]) / (r || 1) * s * out];
        if (opts.axis === "x" || opts.axis === "z") vel[1] = (p[1] - origin[1]) / (r || 1) * s * out;
      } else if (shape === "cone") {
        const half = Math.min(1.5, Math.max(0.01, n(opts.angle, 0.45)));
        const d = jitterDir(dir, half);
        vel = [d[0] * s, d[1] * s, d[2] * s];
      } else if (shape === "line") {
        const t = count > 1 ? k / (count - 1) - 0.5 : 0;
        const len = Math.max(0, n(opts.length, 2));
        p = [origin[0] + dir[0] * t * len, origin[1] + dir[1] * t * len, origin[2] + dir[2] * t * len];
        vel = [dir[0] * s * 0.3, dir[1] * s * 0.3 + n(opts.rise, 0), dir[2] * s * 0.3];
      } else {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const sp = shape === "shell" ? speed * spread : s;
        vel = [Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp];
        p = [origin[0] + (Math.random() - 0.5) * 0.2, origin[1] + (Math.random() - 0.5) * 0.2, origin[2] + (Math.random() - 0.5) * 0.2];
      }
      this.emit({
        pos: p,
        vel,
        color: opts.color || [1, 0.55, 0.15, 1],
        colorEnd: opts.colorEnd,
        size: n(opts.size, 0.22) * (0.6 + Math.random() * 0.8),
        sizeEnd: opts.sizeEnd ?? 0.02,
        sizeCurve: opts.sizeCurve,
        fadeIn: opts.fadeIn,
        life: n(opts.life, 0.7) * (0.6 + Math.random() * 0.7),
        gravity: opts.gravity ?? -6,
        drag: opts.drag ?? 0.96,
        swirl: opts.swirl,
        turbulence: opts.turbulence,
        center: opts.center || origin,
        trail: opts.trail
      });
    }
  }
  /** Expanding ring shockwave preset. */
  ring(pos, opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    this.burst(pos, { count: 48, speed: 7, life: 0.55, size: 0.26, gravity: 0, drag: 0.92, ...opts, shape: "ring" });
  }
  /** Upward fountain preset (sparks, water, magic). */
  fountain(pos, opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    this.burst(pos, { count: 40, speed: 7, angle: 0.28, life: 1.1, gravity: -9, ...opts, shape: "cone", dir: opts.dir || [0, 1, 0] });
  }
  /**
   * Continuous emitter at pos. opts.from interpolates spawn points along
   * from->pos so fast movers leave a streak instead of dotted puffs.
   */
  trail(pos, opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    const rate = Math.min(1e6, Math.max(0, n(opts.rate, 60)));
    this._emitAcc = Math.min(1e3, this._emitAcc + rate * Math.min(1, Math.max(0, n(opts.dt, 0.016))));
    let count = Math.floor(this._emitAcc);
    this._emitAcc -= count;
    if (count > 40) count = 40;
    const to = vec(pos);
    const from = opts.from ? vec(opts.from) : to;
    for (let k = 0; k < count; k++) {
      const t = count > 1 ? k / (count - 1) : 1;
      const jitter = clampMag2(n(opts.jitter, 0.25), 1e4);
      const spread = clampMag2(n(opts.spread, 1.5), 1e6);
      this.emit({
        pos: [
          from[0] + (to[0] - from[0]) * t + (Math.random() - 0.5) * jitter,
          from[1] + (to[1] - from[1]) * t + (Math.random() - 0.5) * jitter,
          from[2] + (to[2] - from[2]) * t + (Math.random() - 0.5) * jitter
        ],
        vel: [
          n(opts.vel?.[0] ?? opts.vel?.x) + (Math.random() - 0.5) * spread,
          n(opts.vel?.[1] ?? opts.vel?.y) + (Math.random() - 0.5) * spread,
          n(opts.vel?.[2] ?? opts.vel?.z) + (Math.random() - 0.5) * spread
        ],
        color: opts.color || [0.2, 0.9, 1, 1],
        colorEnd: opts.colorEnd,
        size: opts.size ?? 0.18,
        sizeEnd: opts.sizeEnd ?? 0.01,
        sizeCurve: opts.sizeCurve,
        fadeIn: opts.fadeIn,
        life: opts.life ?? 0.55,
        gravity: opts.gravity ?? 0,
        drag: opts.drag ?? 0.94,
        swirl: opts.swirl,
        turbulence: opts.turbulence,
        center: opts.center
      });
    }
  }
  update(dt) {
    dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 1e-4), 0.1) : 0.016;
    this._time += dt;
    const d = this.data, v = this.vel;
    if (!Array.isArray(this.wind)) this.wind = [0, 0, 0];
    const wx = clampMag2(n(this.wind[0]), 1e6), wy = clampMag2(n(this.wind[1]), 1e6), wz = clampMag2(n(this.wind[2]), 1e6);
    let w = 0;
    for (let i = 0; i < this.alive; i++) {
      this.life[i] -= dt;
      if (!(this.life[i] > 0)) continue;
      if (!Number.isFinite(d[i * 8]) || !Number.isFinite(d[i * 8 + 1]) || !Number.isFinite(d[i * 8 + 2]) || !Number.isFinite(v[i * 3]) || !Number.isFinite(v[i * 3 + 1]) || !Number.isFinite(v[i * 3 + 2])) continue;
      const drag = this.drag[i] < 1 ? Math.pow(Math.max(0, this.drag[i]), dt * 60) : Math.exp(-this.drag[i] * dt);
      let vx = v[i * 3] * drag + wx * dt;
      let vy = v[i * 3 + 1] * drag + (this.grav[i] + wy) * dt;
      let vz = v[i * 3 + 2] * drag + wz * dt;
      if (this._swirl[i]) {
        const dx = d[i * 8] - this._center[i * 3];
        const dz = d[i * 8 + 2] - this._center[i * 3 + 2];
        vx += -dz * this._swirl[i] * dt;
        vz += dx * this._swirl[i] * dt;
      }
      if (this._turb[i]) {
        const s = this._seed[i], t2 = this._time * 2.1, a = this._turb[i] * dt;
        vx += Math.sin(d[i * 8 + 1] * 1.7 + t2 + s) * a;
        vy += Math.sin(d[i * 8 + 2] * 1.9 + t2 * 1.3 + s * 1.7) * a * 0.6;
        vz += Math.cos(d[i * 8] * 1.5 + t2 * 0.8 + s * 2.3) * a;
      }
      vx = clampMag2(vx, 1e6);
      vy = clampMag2(vy, 1e6);
      vz = clampMag2(vz, 1e6);
      v[i * 3] = vx;
      v[i * 3 + 1] = vy;
      v[i * 3 + 2] = vz;
      d[i * 8] = clampMag2(d[i * 8] + vx * dt, 1e7);
      d[i * 8 + 1] = clampMag2(d[i * 8 + 1] + vy * dt, 1e7);
      d[i * 8 + 2] = clampMag2(d[i * 8 + 2] + vz * dt, 1e7);
      const t = 1 - this.life[i] / this.maxLife[i];
      const ct = curve(this._curve[i], t);
      d[i * 8 + 7] = Math.max(0, this.size0[i] + (this.size1[i] - this.size0[i]) * ct);
      const fadeIn = this._fadeIn[i] > 0 ? Math.min(1, t / this._fadeIn[i]) : 1;
      d[i * 8 + 6] = this._alpha[i] * fadeIn * (1 - t) * (1 - t);
      d[i * 8 + 3] = this._colA[i * 3] + (this._colB[i * 3] - this._colA[i * 3]) * t;
      d[i * 8 + 4] = this._colA[i * 3 + 1] + (this._colB[i * 3 + 1] - this._colA[i * 3 + 1]) * t;
      d[i * 8 + 5] = this._colA[i * 3 + 2] + (this._colB[i * 3 + 2] - this._colA[i * 3 + 2]) * t;
      if (this._trailLife[i] > 0 && this._ghosts.length < 256) {
        this._trailAcc[i] += dt;
        if (this._trailAcc[i] >= 0.03) {
          this._trailAcc[i] = 0;
          const pool = this._ghostPool || (this._ghostPool = []);
          const g = pool.pop() || { pos: [0, 0, 0], color: [0, 0, 0, 0], size: 0, life: 0 };
          g.pos[0] = d[i * 8];
          g.pos[1] = d[i * 8 + 1];
          g.pos[2] = d[i * 8 + 2];
          g.color[0] = d[i * 8 + 3];
          g.color[1] = d[i * 8 + 4];
          g.color[2] = d[i * 8 + 5];
          g.color[3] = d[i * 8 + 6] * 0.55;
          g.size = d[i * 8 + 7] * this._trailSize[i];
          g.life = this._trailLife[i];
          this._ghosts.push(g);
        }
      }
      if (w !== i) this._copy(w, i);
      w++;
    }
    this.alive = w;
    this.count = w;
    if (this._ghosts.length) {
      for (const g of this._ghosts) {
        this.emit({ pos: g.pos, color: g.color, size: g.size, sizeEnd: g.size * 0.25, life: g.life, gravity: 0, drag: 0.9 });
        if (this._ghostPool.length < 256) this._ghostPool.push(g);
      }
      this._ghosts.length = 0;
    }
  }
  _copy(w, i) {
    const d = this.data, v = this.vel;
    for (let k = 0; k < 8; k++) d[w * 8 + k] = d[i * 8 + k];
    for (let k = 0; k < 3; k++) {
      v[w * 3 + k] = v[i * 3 + k];
      this._colA[w * 3 + k] = this._colA[i * 3 + k];
      this._colB[w * 3 + k] = this._colB[i * 3 + k];
      this._center[w * 3 + k] = this._center[i * 3 + k];
    }
    this.life[w] = this.life[i];
    this.maxLife[w] = this.maxLife[i];
    this.size0[w] = this.size0[i];
    this.size1[w] = this.size1[i];
    this.grav[w] = this.grav[i];
    this.drag[w] = this.drag[i];
    this._alpha[w] = this._alpha[i];
    this._fadeIn[w] = this._fadeIn[i];
    this._curve[w] = this._curve[i];
    this._swirl[w] = this._swirl[i];
    this._turb[w] = this._turb[i];
    this._seed[w] = this._seed[i];
    this._trailAcc[w] = this._trailAcc[i];
    this._trailLife[w] = this._trailLife[i];
    this._trailSize[w] = this._trailSize[i];
  }
  clear() {
    this.alive = 0;
    this.count = 0;
    this._emitAcc = 0;
    this._ghosts.length = 0;
  }
  dispose() {
    this.clear();
  }
};
function n(v, d = 0) {
  const x = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? x : d;
}
function clampMag2(x, m) {
  return x < -m ? -m : x > m ? m : x;
}
function norm(v, fallback) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : fallback;
}
function planeAxes(axis) {
  if (axis === "x") return [[0, 1, 0], [0, 0, 1]];
  if (axis === "z") return [[1, 0, 0], [0, 1, 0]];
  return [[1, 0, 0], [0, 0, 1]];
}
function jitterDir(dir, halfAngle) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.tan(halfAngle) * Math.sqrt(Math.random());
  const up = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]], [1, 0, 0]);
  const w = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
  return norm([
    dir[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * r,
    dir[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * r,
    dir[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * r
  ], dir);
}

// src/audio.js
var clamp012 = (v, d = 0) => {
  const x = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d;
};
var midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
var fin = (v, d) => {
  const x = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? x : d;
};
var clampN = (v, d, lo, hi) => Math.min(hi, Math.max(lo, fin(v, d)));
var OSC_TYPES = /* @__PURE__ */ new Set(["sine", "square", "sawtooth", "triangle"]);
var FILTER_TYPES = /* @__PURE__ */ new Set(["lowpass", "highpass", "bandpass", "notch", "peaking", "lowshelf", "highshelf", "allpass"]);
var THEMES = {
  synthwave: { root: 45, step: 0.125, prog: [0, -4, 5, 7], scale: [0, 3, 7, 10, 12, 15, 19], wave: "sawtooth", drums: 1, pad: 1 },
  chill: { root: 57, step: 0.21, prog: [0, 5, -3, 7], scale: [0, 4, 7, 11, 12, 16, 19], wave: "triangle", drums: 0, pad: 1 },
  battle: { root: 40, step: 0.105, prog: [0, 0, 3, 5], scale: [0, 3, 6, 7, 10, 12, 15], wave: "square", drums: 2, pad: 0 },
  ambient: { root: 52, step: 0.32, prog: [0, -2, 5, 3], scale: [0, 4, 7, 11, 14, 16, 19], wave: "sine", drums: 0, pad: 1 },
  arcade: { root: 50, step: 0.11, prog: [0, 7, 5, 7], scale: [0, 2, 4, 7, 9, 12, 14], wave: "square", drums: 1, pad: 0 }
};
var SFX_ALIASES = {
  coin: "pickup",
  powerup: "levelup",
  win: "levelup",
  hurt: "hit",
  punch: "hit",
  whoosh: "swing",
  click: "ui",
  hover: "ui",
  shoot: "laser",
  death: "lose",
  gameover: "lose",
  confirm: "ui",
  back: "cancel"
};
var AudioEngine = class {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.muted = false;
    this.theme = null;
    this.intensity = 0.7;
    this.volumes = { master: 0.65, sfx: 0.9, music: 0.45 };
    this._timer = null;
    this._step = 0;
    this._next = 0;
    this._noise = null;
    this._verb = null;
    this._delay = null;
  }
  ensure() {
    if (typeof window === "undefined") return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volumes.master;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 3e-3;
        comp.release.value = 0.24;
        this.master.connect(comp);
        comp.connect(ctx.destination);
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = this.volumes.sfx;
        this.sfxBus.connect(this.master);
        this.musicBus = ctx.createGain();
        this.musicBus.gain.value = this.volumes.music;
        this.musicBus.connect(this.master);
        this._buildSends();
      } catch {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx.state === "suspended") {
      try {
        const r = this.ctx.resume();
        if (r && typeof r.catch === "function") r.catch(() => {
        });
      } catch {
      }
    }
    return true;
  }
  /** Generated-impulse reverb + feedback delay sends, fed per-voice. */
  _buildSends() {
    const ctx = this.ctx;
    try {
      const dur = 1.9, n2 = Math.floor(ctx.sampleRate * dur);
      const ir = ctx.createBuffer(2, n2, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < n2; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n2, 2.6);
      }
      const verb = ctx.createConvolver();
      verb.buffer = ir;
      const verbGain = ctx.createGain();
      verbGain.gain.value = 0.5;
      verb.connect(verbGain);
      verbGain.connect(this.master);
      this._verb = verb;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.27;
      const fb = ctx.createGain();
      fb.gain.value = 0.34;
      const damp2 = ctx.createBiquadFilter();
      damp2.type = "lowpass";
      damp2.frequency.value = 2400;
      const wet = ctx.createGain();
      wet.gain.value = 0.4;
      delay.connect(damp2);
      damp2.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(this.master);
      this._delay = delay;
    } catch {
      this._verb = null;
      this._delay = null;
    }
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this.muted ? 0 : clamp012(this.volumes?.master, 0.65), this.ctx.currentTime, 0.02);
      } catch {
      }
    }
    return this.muted;
  }
  toggleMute() {
    return this.setMuted(!this.muted);
  }
  _vol(key, d) {
    if (!this.volumes || typeof this.volumes !== "object") this.volumes = { master: 0.65, sfx: 0.9, music: 0.45 };
    return clamp012(this.volumes[key], d);
  }
  setVolume(v) {
    const cur = this._vol("master", 0.65);
    this.volumes.master = clamp012(v, cur);
    if (!this.muted && this.master) try {
      this.master.gain.value = this.volumes.master;
    } catch {
    }
  }
  setSfxVolume(v) {
    const cur = this._vol("sfx", 0.9);
    this.volumes.sfx = clamp012(v, cur);
    if (this.sfxBus) try {
      this.sfxBus.gain.value = this.volumes.sfx;
    } catch {
    }
  }
  setMusicVolume(v) {
    const cur = this._vol("music", 0.45);
    this.volumes.music = clamp012(v, cur);
    if (this.musicBus) try {
      this.musicBus.gain.value = this.volumes.music;
    } catch {
    }
  }
  /** Live music layer control: 0 sparse, 1 full. Safe before music starts. */
  setIntensity(v) {
    this.intensity = clamp012(v, clamp012(this.intensity, 0.7));
  }
  _noiseBuf(dur = 1) {
    dur = clampN(dur, 1, 0.05, 4);
    if (!this._noise || this._noise.duration < dur) {
      const n2 = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, n2, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n2; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.35 + white * 0.65;
        d[i] = last * 1.4;
      }
      this._noise = buf;
    }
    return this._noise;
  }
  _out(bus, pan, send, delaySend) {
    let node = bus || this.sfxBus;
    pan = clampN(pan, 0, -1, 1);
    send = clampN(send, 0, 0, 2);
    delaySend = clampN(delaySend, 0, 0, 2);
    if (pan && typeof this.ctx.createStereoPanner === "function") {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(node);
      node = p;
    }
    if (send > 0 && this._verb) {
      const g = this.ctx.createGain();
      g.gain.value = send;
      node.connect(g);
      g.connect(this._verb);
    }
    if (delaySend > 0 && this._delay) {
      const g = this.ctx.createGain();
      g.gain.value = delaySend;
      node.connect(g);
      g.connect(this._delay);
    }
    return node;
  }
  _tone(o = {}) {
    if (!this.ctx || !o || typeof o !== "object") return;
    const maxF = Math.min(2e4, (this.ctx.sampleRate || 44100) / 2);
    const freq = clampN(o.freq, 440, 10, maxF);
    const end = o.end == null ? null : clampN(o.end, freq, 10, maxF);
    const type = OSC_TYPES.has(o.type) ? o.type : "sine";
    const dur = clampN(o.dur, 0.2, 0.01, 10);
    const gain = clampN(o.gain, 0.3, 0, 2);
    const attack = clampN(o.attack, 5e-3, 1e-3, dur);
    const delay = clampN(o.delay, 0, 0, 10);
    const { bus, pan = 0, send = 0, echo = 0 } = o;
    const detune = clampN(o.detune, 0, -4800, 4800);
    const lowpass = fin(o.lowpass, 0) > 0 ? clampN(o.lowpass, 0, 20, maxF) : 0;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
      osc.detune.value = detune;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(1e-4, t0);
      g.gain.linearRampToValueAtTime(Math.max(2e-4, gain), t0 + Math.max(1e-3, attack));
      g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      let head = g;
      if (lowpass > 0) {
        const f = this.ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = lowpass;
        g.connect(f);
        head = f;
      }
      osc.connect(g);
      head.connect(this._out(bus, pan, send, echo));
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
    }
  }
  _noiseHit(o = {}) {
    if (!this.ctx || !o || typeof o !== "object") return;
    const maxF = Math.min(2e4, (this.ctx.sampleRate || 44100) / 2);
    const dur = clampN(o.dur, 0.3, 0.01, 10);
    const gain = clampN(o.gain, 0.4, 0, 2);
    const freq = clampN(o.freq, 800, 20, maxF);
    const q = clampN(o.q, 1, 1e-4, 100);
    const delay = clampN(o.delay, 0, 0, 10);
    const sweepTo = o.sweepTo == null ? null : clampN(o.sweepTo, freq, 20, maxF);
    const type = FILTER_TYPES.has(o.type) ? o.type : "bandpass";
    const { bus, pan = 0, send = 0 } = o;
    const attack = clampN(o.attack, 2e-3, 1e-3, dur);
    try {
      const t0 = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf(Math.max(0.5, dur + 0.1));
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(Math.max(30, freq), t0);
      f.Q.value = q;
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(1e-4, t0);
      g.gain.linearRampToValueAtTime(Math.max(2e-4, gain), t0 + attack);
      g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this._out(bus, pan, send, 0));
      src.start(t0, Math.random() * 0.4);
      src.stop(t0 + dur + 0.05);
    } catch {
    }
  }
  /**
   * Play a synthesized effect. opts: pitch (multiplier), volume 0..1,
   * pan -1..1. Names: pickup jump hit laser explosion ui swing step land
   * dash block heal bounce splash thunder levelup lose cancel error.
   */
  sfx(name, opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    if (!this.ensure() || this.muted) return;
    const p = clampN(opts.pitch, 1, 0.01, 16);
    const vol = clamp012(opts.volume ?? opts.gain, 1);
    const pan = clampN(opts.pan, 0, -1, 1);
    const T = (o) => this._tone({ pan, ...o, gain: (o.gain ?? 0.2) * vol });
    const N = (o) => this._noiseHit({ pan, ...o, gain: (o.gain ?? 0.3) * vol });
    const vary = 1 + (Math.random() - 0.5) * 0.08;
    switch (typeof name === "string" && Object.prototype.hasOwnProperty.call(SFX_ALIASES, name) ? SFX_ALIASES[name] : name) {
      case "pickup":
        T({ freq: 660 * p, end: 1320 * p, type: "triangle", dur: 0.12, gain: 0.25, send: 0.25 });
        T({ freq: 990 * p, end: 1980 * p, type: "sine", dur: 0.14, gain: 0.16, delay: 0.06, send: 0.35 });
        break;
      case "jump":
        T({ freq: 220 * p, end: 660 * p, type: "square", dur: 0.16, gain: 0.13, lowpass: 1800 });
        T({ freq: 440 * p, end: 990 * p, type: "sine", dur: 0.14, gain: 0.08 });
        break;
      case "hit":
        N({ dur: 0.18, gain: 0.35, freq: 420 * vary, q: 0.8, sweepTo: 120 });
        T({ freq: 110 * p * vary, end: 50, type: "sawtooth", dur: 0.2, gain: 0.18, lowpass: 900 });
        T({ freq: 65, end: 38, type: "sine", dur: 0.22, gain: 0.22 });
        break;
      case "laser":
        T({ freq: 1400 * p, end: 320 * p, type: "sawtooth", dur: 0.16, gain: 0.16, lowpass: 3200, echo: 0.3 });
        T({ freq: 2100 * p, end: 480 * p, type: "square", dur: 0.12, gain: 0.06, lowpass: 4e3 });
        break;
      case "explosion":
        N({ dur: 0.8, gain: 0.5, freq: 900, q: 0.5, sweepTo: 55, send: 0.4 });
        N({ dur: 0.25, gain: 0.3, freq: 2600, q: 0.7, sweepTo: 500 });
        T({ freq: 90, end: 30, type: "sine", dur: 0.7, gain: 0.34 });
        break;
      case "swing":
        N({ dur: 0.22, gain: 0.22, freq: 500 * p, q: 2.2, sweepTo: 2400 * p, attack: 0.07 });
        break;
      case "dash":
        N({ dur: 0.3, gain: 0.2, freq: 300, q: 1.4, sweepTo: 1800, attack: 0.04, send: 0.2 });
        T({ freq: 180 * p, end: 420 * p, type: "triangle", dur: 0.2, gain: 0.07 });
        break;
      case "step":
        N({ dur: 0.07, gain: 0.12, freq: 240 * vary, q: 0.9, sweepTo: 110, type: "lowpass" });
        break;
      case "land":
        N({ dur: 0.16, gain: 0.28, freq: 300, q: 0.8, sweepTo: 90, type: "lowpass" });
        T({ freq: 80, end: 45, type: "sine", dur: 0.16, gain: 0.2 });
        break;
      case "block":
        T({ freq: 1250 * p, type: "triangle", dur: 0.14, gain: 0.16, send: 0.3 });
        T({ freq: 1875 * p, type: "sine", dur: 0.1, gain: 0.08 });
        N({ dur: 0.05, gain: 0.12, freq: 3200, q: 1 });
        break;
      case "heal":
        [523.25, 659.25, 783.99].forEach((f, i) => T({ freq: f * p, type: "sine", dur: 0.35, gain: 0.12, delay: i * 0.09, send: 0.5 }));
        break;
      case "bounce":
        T({ freq: 300 * p, end: 90 * p, type: "sine", dur: 0.18, gain: 0.22 });
        break;
      case "splash":
        N({ dur: 0.45, gain: 0.26, freq: 1400, q: 0.6, sweepTo: 350, attack: 0.03, send: 0.3 });
        break;
      case "thunder":
        N({ dur: 1.4, gain: 0.42, freq: 220, q: 0.4, sweepTo: 45, type: "lowpass", attack: 0.01, send: 0.5 });
        N({ dur: 0.18, gain: 0.3, freq: 3800, q: 0.6, sweepTo: 900 });
        break;
      case "levelup":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => T({ freq: f * p, type: "triangle", dur: 0.3, gain: 0.16, delay: i * 0.08, send: 0.35 }));
        break;
      case "lose":
        [392, 329.63, 261.63, 196].forEach((f, i) => T({ freq: f * p, type: "triangle", dur: 0.34, gain: 0.15, delay: i * 0.14, send: 0.3 }));
        break;
      case "cancel":
        T({ freq: 520 * p, end: 340 * p, type: "sine", dur: 0.11, gain: 0.12 });
        break;
      case "error":
        T({ freq: 196 * p, type: "square", dur: 0.14, gain: 0.09, lowpass: 1200 });
        T({ freq: 185 * p, type: "square", dur: 0.18, gain: 0.09, delay: 0.13, lowpass: 1200 });
        break;
      case "ui":
        T({ freq: 880 * p, type: "sine", dur: 0.05, gain: 0.11 });
        T({ freq: 1320 * p, type: "sine", dur: 0.04, gain: 0.05, delay: 0.02 });
        break;
      default:
        T({ freq: 440 * p, type: "sine", dur: 0.1, gain: 0.15 });
    }
  }
  /**
   * Start a layered procedural loop: chord pad, bass line, arp, and
   * (theme/intensity permitting) kick/hat/snare. Themes: synthwave,
   * chill, battle, ambient, arcade. opts: { intensity: 0..1 }.
   */
  music(theme = "synthwave", opts = {}) {
    if (!this.ensure()) return;
    this.stopMusic();
    const known = typeof theme === "string" && Object.prototype.hasOwnProperty.call(THEMES, theme);
    const def = known ? THEMES[theme] : THEMES.synthwave;
    this.theme = known ? theme : "synthwave";
    if (opts && opts.intensity !== void 0) this.setIntensity(opts.intensity);
    this._step = 0;
    this._next = this.ctx.currentTime + 0.08;
    const arpPattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
    const bassPattern = [0, -1, 0, -1, 12, -1, 0, -1, 0, -1, 0, -1, 10, -1, 12, -1];
    const gen = this._musicGen = (this._musicGen || 0) + 1;
    const tick = () => {
      if (!this.ctx || !this.theme || gen !== this._musicGen) return;
      const now = this.ctx.currentTime;
      if (this._next < now - 0.5) this._next = now + 0.05;
      const inten = clamp012(this.intensity, 0.7);
      while (this._next < now + 0.32) {
        const delay = Math.max(0, this._next - now);
        const s = this._step % 16;
        const bar = Math.floor(this._step / 16);
        const chord = def.root + def.prog[bar % def.prog.length];
        const bus = this.musicBus;
        if (s === 0 && def.pad) {
          for (const semi of [12, 15, 19]) {
            for (const det of [-6, 6]) {
              this._tone({ freq: midi(chord + semi), type: "triangle", dur: def.step * 16, gain: 0.035, attack: def.step * 3, delay, bus, detune: det, send: 0.5, lowpass: 1600 });
            }
          }
        }
        const b = bassPattern[s];
        if (b >= 0 && inten > 0.08) {
          this._tone({ freq: midi(chord + b), type: def.wave === "sine" ? "sine" : "triangle", dur: def.step * 1.8, gain: 0.16, delay, bus, lowpass: 700 });
        }
        const arpEvery = inten > 0.66 ? 1 : inten > 0.33 ? 2 : 4;
        if (s % arpEvery === 0) {
          const deg = def.scale[arpPattern[s] % def.scale.length];
          this._tone({ freq: midi(chord + 24 + deg), type: def.wave, dur: def.step * 1.6, gain: 0.055, delay, bus, lowpass: 3400, echo: 0.35, send: 0.2 });
        }
        if (def.drums && inten > 0.25) {
          if (s % 4 === 0) this._tone({ freq: 130, end: 42, type: "sine", dur: 0.16, gain: 0.3, delay, bus });
          if (s % 4 === 2) this._noiseHit({ dur: 0.05, gain: 0.07, freq: 7500, q: 0.8, type: "highpass", delay, bus });
          if (def.drums > 1 && (s === 4 || s === 12)) {
            this._noiseHit({ dur: 0.14, gain: 0.16, freq: 1900, q: 0.9, delay, bus, send: 0.25 });
            this._tone({ freq: 190, end: 120, type: "triangle", dur: 0.09, gain: 0.1, delay, bus });
          }
        }
        this._step++;
        this._next += def.step;
      }
      this._timer = setTimeout(tick, 110);
    };
    tick();
  }
  stopMusic() {
    this.theme = null;
    this._musicGen = (this._musicGen || 0) + 1;
    if (this._timer) clearTimeout(this._timer);
    this._timer = null;
  }
  dispose() {
    this.stopMusic();
    if (this.ctx) {
      try {
        const r = this.ctx.close();
        if (r && typeof r.catch === "function") r.catch(() => {
        });
      } catch {
      }
    }
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this._verb = null;
    this._delay = null;
    this._noise = null;
  }
};

// src/hud.js
var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var safeColor = (c, d) => /^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : d;
var QUALITY_COLORS = { ULTRA: "#c792ff", HIGH: "#7dffb0", MEDIUM: "#ffd166", LOW: "#ff9f6e", POTATO: "#ff6e6e" };
var HUD = class {
  /**
   * opts: title, help (string with \n, or string[]), accent (#hex),
   * graph (default true), visible (default true).
   */
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts && typeof opts === "object" ? opts : {};
    this.el = null;
    this.q = null;
    this.visible = this.opts.visible !== false;
    this._last = 0;
    this._history = new Float32Array(96);
    this._histN = 0;
    this._build();
  }
  _build() {
    if (typeof document === "undefined") return;
    const accent = safeColor(this.opts.accent, "#38e0ff");
    const glass = "background:rgba(8,14,22,.55);border:1px solid rgba(140,210,255,.16);border-radius:10px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 6px 24px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);";
    const el = document.createElement("div");
    el.className = "four-hud";
    el.style.cssText = "position:absolute;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#eaf6ff;z-index:10;user-select:none;";
    const help = this._helpHtml();
    el.innerHTML = `
      <div data-brand style="position:absolute;top:14px;left:16px;padding:6px 11px;${glass}
        letter-spacing:.16em;font-size:11px;">
        <span style="color:${accent};font-weight:700">FOUR.JS</span>
        <span style="opacity:.55">//</span>
        <span data-title style="opacity:.85">${esc(String(this.opts.title || "REALTIME ENGINE").slice(0, 200))}</span>
      </div>
      <div data-stats style="position:absolute;left:16px;bottom:14px;padding:9px 12px;${glass}
        font-size:11px;line-height:1.65;min-width:150px;">
        <div style="display:flex;align-items:baseline;gap:6px;">
          <b data-fps style="color:#7dffb0;font-size:17px;line-height:1;">60</b>
          <span style="opacity:.65">fps</span>
          <span data-ms style="opacity:.65">16.7 ms</span>
          <span data-quality style="margin-left:auto;padding:1px 7px;border-radius:99px;
            border:1px solid currentColor;color:#7dffb0;font-size:9px;letter-spacing:.12em;">HIGH</span>
        </div>
        ${this.opts.graph === false ? "" : '<canvas data-graph width="156" height="34" style="display:block;margin:6px 0 4px;width:156px;height:34px;"></canvas>'}
        <div style="opacity:.85"><span data-dc>0</span> draws \xB7 <span data-tris>0</span> tris \xB7 <span data-inst>0</span> inst</div>
        <div style="opacity:.65"><span data-res>1.00x</span> res<span data-part-wrap> \xB7 <span data-part>0</span> particles</span></div>
      </div>
      <div data-help style="position:absolute;right:16px;bottom:14px;padding:7px 11px;${glass}
        font-size:11px;opacity:.8;text-align:right;line-height:1.6;">${help}</div>`;
    const parent = this.host && typeof this.host.appendChild === "function" ? this.host : document.body;
    if (!parent || typeof parent.appendChild !== "function") return;
    try {
      parent.appendChild(el);
    } catch {
      return;
    }
    this.el = el;
    const pick = (s) => el.querySelector(s);
    this.q = {
      fps: pick("[data-fps]"),
      ms: pick("[data-ms]"),
      res: pick("[data-res]"),
      dc: pick("[data-dc]"),
      tris: pick("[data-tris]"),
      inst: pick("[data-inst]"),
      part: pick("[data-part]"),
      partWrap: pick("[data-part-wrap]"),
      quality: pick("[data-quality]"),
      title: pick("[data-title]"),
      help: pick("[data-help]"),
      graph: pick("[data-graph]")
    };
    this._accent = accent;
    if (!this.visible) el.style.display = "none";
  }
  _helpHtml() {
    const h = this.opts.help;
    const lines = Array.isArray(h) ? h : String(h || "drag orbit \xB7 wheel zoom\nACES \xB7 GI \xB7 LOD \xB7 DRS").slice(0, 4096).split("\n");
    return lines.slice(0, 12).map((l) => esc(String(l ?? "").slice(0, 200))).join("<br>");
  }
  setTitle(title) {
    if (this.q?.title) this.q.title.textContent = String(title ?? "").slice(0, 200);
  }
  setHelp(help) {
    this.opts.help = help;
    if (this.q?.help) this.q.help.innerHTML = this._helpHtml();
  }
  update(stats, quality, resScale) {
    stats = stats && typeof stats === "object" ? stats : {};
    const fps = Number.isFinite(stats.fps) ? Math.min(1e3, Math.max(0, stats.fps)) : 0;
    if (fps > 0) {
      if (this._histN < this._history.length) this._history[this._histN++] = fps;
      else {
        this._history.copyWithin(0, 1);
        this._history[this._history.length - 1] = fps;
      }
    }
    if (!this.el || !this.q || !this.visible) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - this._last < 160) return;
    this._last = now;
    const q = this.q;
    q.fps.textContent = String(Math.round(fps));
    q.fps.style.color = fps >= 50 ? "#7dffb0" : fps >= 30 ? "#ffd166" : "#ff6e6e";
    q.ms.textContent = fps > 0 ? `${(1e3 / fps).toFixed(1)} ms` : "\u2014 ms";
    q.res.textContent = `${(Number.isFinite(resScale) ? Math.min(8, Math.max(0, resScale)) : 1).toFixed(2)}x`;
    q.dc.textContent = formatNum(stats.drawCalls || 0);
    q.tris.textContent = formatNum(stats.tris || 0);
    q.inst.textContent = formatNum(stats.instances || 0);
    if (q.partWrap) {
      const has = Number.isFinite(stats.particles);
      q.partWrap.style.display = has ? "" : "none";
      if (has && q.part) q.part.textContent = formatNum(stats.particles);
    }
    const label = String(quality || "HIGH").toUpperCase().slice(0, 16);
    q.quality.textContent = label;
    q.quality.style.color = Object.hasOwn(QUALITY_COLORS, label) ? QUALITY_COLORS[label] : "#ffd166";
    this._drawGraph();
  }
  _drawGraph() {
    const canvas = this.q?.graph;
    if (!canvas || this._histN < 2 || typeof canvas.getContext !== "function") return;
    const ctx = this._graphCtx || (this._graphCtx = canvas.getContext("2d"));
    if (!ctx) return;
    const W = canvas.width, H = canvas.height, hist = this._history, n2 = this._histN;
    const max = Math.max(60, ...hist.subarray(0, n2)) * 1.1;
    ctx.clearRect(0, 0, W, H);
    const y60 = H - 60 / max * (H - 4) - 2;
    ctx.strokeStyle = "rgba(234,246,255,.22)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, y60);
    ctx.lineTo(W, y60);
    ctx.stroke();
    ctx.setLineDash([]);
    const x = (i) => i / (hist.length - 1) * W;
    const y = (v) => H - Math.min(v, max) / max * (H - 4) - 2;
    ctx.beginPath();
    ctx.moveTo(x(hist.length - n2), H);
    for (let i = 0; i < n2; i++) ctx.lineTo(x(hist.length - n2 + i), y(hist[i]));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = "rgba(56,224,255,.16)";
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n2; i++) {
      const px = x(hist.length - n2 + i), py = y(hist[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = this._accent || "#38e0ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  setVisible(v) {
    this.visible = !!v;
    if (this.el) this.el.style.display = this.visible ? "" : "none";
  }
  dispose() {
    if (this.el && this.el.parentElement) {
      try {
        this.el.parentElement.removeChild(this.el);
      } catch {
      }
    }
    this.el = null;
    this.q = null;
    this._graphCtx = null;
    this.visible = false;
  }
};
function formatNum(n2) {
  if (!Number.isFinite(n2)) return "0";
  if (n2 >= 1e6) return (n2 / 1e6).toFixed(1) + "M";
  if (n2 >= 1e3) return (n2 / 1e3).toFixed(1) + "k";
  return String(Math.round(n2));
}

// src/engine.js
var PRESETS = {
  low: {
    resolutionScale: 0.72,
    shadows: true,
    shadowSize: 512,
    shadowCascades: 1,
    shadowDistance: 64,
    bloom: true,
    bloomStrength: 0.95,
    bloomThreshold: 0.8,
    ssao: false,
    ssr: false,
    volumetric: true,
    volumetricStrength: 0.6,
    fxaa: true,
    gi: true,
    giEvery: 8,
    giStrength: 0.7,
    exposure: 1.08,
    dprCap: 1,
    grain: 3e-3,
    vignette: 0.22,
    chromatic: 0
  },
  medium: {
    resolutionScale: 0.85,
    shadows: true,
    shadowSize: 1024,
    shadowCascades: 2,
    shadowDistance: 80,
    bloom: true,
    bloomStrength: 1,
    bloomThreshold: 0.75,
    ssao: false,
    ssr: false,
    volumetric: true,
    volumetricStrength: 0.85,
    fxaa: true,
    gi: true,
    giEvery: 6,
    giStrength: 0.8,
    exposure: 1.04,
    dprCap: 1.15,
    grain: 4e-3,
    vignette: 0.26,
    chromatic: 0
  },
  high: {
    resolutionScale: 1,
    shadows: true,
    shadowSize: 2048,
    shadowCascades: 3,
    shadowDistance: 110,
    bloom: true,
    bloomStrength: 1,
    bloomThreshold: 0.72,
    ssao: true,
    ssr: true,
    volumetric: true,
    volumetricStrength: 1,
    fxaa: true,
    gi: true,
    giEvery: 4,
    giStrength: 0.9,
    exposure: 1,
    dprCap: 1.25,
    grain: 5e-3,
    vignette: 0.28,
    chromatic: 6e-4
  },
  ultra: {
    resolutionScale: 1,
    shadows: true,
    shadowSize: 2048,
    shadowCascades: 3,
    shadowDistance: 140,
    bloom: true,
    bloomStrength: 1.15,
    bloomThreshold: 0.68,
    ssao: true,
    ssr: true,
    volumetric: true,
    volumetricStrength: 1.15,
    fxaa: true,
    gi: true,
    giEvery: 2,
    giStrength: 1,
    exposure: 1,
    dprCap: 1.5,
    grain: 8e-3,
    vignette: 0.3,
    chromatic: 8e-4
  },
  // Fast but still styled: bloom/FXAA/shadows/GI stay (they carry the look),
  // volumetric fog + SSAO + SSR go, internal resolution drops to 0.75x.
  performance: {
    resolutionScale: 0.75,
    shadows: true,
    shadowSize: 512,
    shadowCascades: 1,
    shadowDistance: 64,
    bloom: true,
    bloomStrength: 0.95,
    bloomThreshold: 0.8,
    ssao: false,
    ssr: false,
    volumetric: false,
    volumetricStrength: 0.6,
    fxaa: true,
    gi: true,
    giEvery: 10,
    giStrength: 0.7,
    exposure: 1.06,
    dprCap: 1,
    grain: 3e-3,
    vignette: 0.22,
    chromatic: 0
  },
  // Showcase: everything on at full resolution with a slightly stronger grade.
  cinematic: {
    resolutionScale: 1,
    shadows: true,
    shadowSize: 4096,
    shadowCascades: 3,
    shadowDistance: 140,
    bloom: true,
    bloomStrength: 1.1,
    bloomThreshold: 0.7,
    ssao: true,
    ssr: true,
    volumetric: true,
    volumetricStrength: 1.1,
    fxaa: true,
    gi: true,
    giEvery: 3,
    giStrength: 0.95,
    exposure: 1,
    dprCap: 1.5,
    grain: 6e-3,
    vignette: 0.3,
    chromatic: 7e-4
  }
};
var POST_KEYS = ["bloom", "ssao", "ssr", "volumetric", "fxaa", "gi", "shadows"];
var RENDER_MODES = {
  headed: "headed",
  head: "headed",
  headless: "headless",
  agent: "headless",
  hybrid: "hybrid",
  both: "hybrid"
};
function normalizeRenderMode(mode) {
  if (typeof mode !== "string") return null;
  const key = mode.trim().toLowerCase();
  return Object.hasOwn(RENDER_MODES, key) ? RENDER_MODES[key] : null;
}
function detectGPU(gl) {
  let name = "unknown";
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch {
  }
  const cores = typeof navigator !== "undefined" && navigator.hardwareConcurrency || 4;
  const ua = typeof navigator !== "undefined" && navigator.userAgent || "";
  const mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  name = typeof name === "string" ? name : String(name ?? "unknown");
  const software = /swiftshader|llvmpipe|software|basic render/i.test(name);
  const integrated = /intel.*(hd|uhd|iris)|mali-4|powervr|adreno [1-4]/i.test(name);
  const tier = software ? "low" : mobile || integrated || cores <= 4 ? "medium" : "high";
  return { name, cores, mobile, software, integrated, tier };
}
var Engine = class {
  constructor(canvas, opts = {}) {
    if (canvas && typeof canvas === "object" && typeof canvas.getContext !== "function") {
      opts = canvas;
      canvas = opts.canvas ?? null;
    }
    if (!opts || typeof opts !== "object") opts = {};
    this.opts = opts;
    this._renderMode = "headed";
    if (opts.renderMode != null) {
      const mode = normalizeRenderMode(opts.renderMode);
      if (mode) this._renderMode = mode;
      else console.warn(`Four.js: unknown renderMode "${opts.renderMode}" \u2014 use 'headed', 'headless' or 'hybrid'. Falling back to 'headed'.`);
    }
    if (typeof canvas === "string") canvas = typeof document !== "undefined" ? document.querySelector(canvas) : null;
    this._ownsCanvas = false;
    if (!canvas && typeof document !== "undefined") {
      canvas = document.createElement("canvas");
      canvas.width = Math.max(2, Math.floor(num(opts.width, 1280, 2, 8192)));
      canvas.height = Math.max(2, Math.floor(num(opts.height, 720, 2, 8192)));
      this._ownsCanvas = true;
      if (this._renderMode !== "headless" && document.body) document.body.appendChild(canvas);
    }
    if (!canvas) throw new Error("Four.js: a <canvas> element or CSS selector is required (no DOM available to create one).");
    this.canvas = canvas;
    this.scene = new Scene();
    this.world = new PhysicsWorld();
    this._bodies = /* @__PURE__ */ new Map();
    this.renderer = new Renderer(canvas, opts);
    if (this.renderer.noGL) {
      this._showFallback("Four.js needs WebGL2. Enable hardware acceleration or use a modern browser.");
      this.gpu = { name: "none", tier: "low" };
    } else {
      this.gpu = detectGPU(this.renderer.gl || {});
    }
    this.adaptive = opts.adaptive !== false;
    this.quality = typeof opts.quality === "string" ? opts.quality.trim().toLowerCase() : opts.quality || this.gpu.tier;
    if (!Object.hasOwn(PRESETS, this.quality)) this.quality = "high";
    this.preset = { ...PRESETS[this.quality] };
    this._baseScale = this.preset.resolutionScale;
    this._scale = this._baseScale;
    this._resScale = this._baseScale;
    this.dprCap = this.preset.dprCap;
    this.exposure = this.preset.exposure;
    this.bloom = this.preset.bloom;
    this.shadows = this.preset.shadows;
    this.ssao = this.preset.ssao;
    this.ssr = this.preset.ssr;
    this.volumetric = this.preset.volumetric;
    this.fxaa = this.preset.fxaa;
    this.gi = this.preset.gi;
    this.grade = { saturation: 1.1, contrast: 0.32, temperature: 0 };
    this.shadowExtent = num(opts.shadowExtent, 42, 4, 400);
    this._postOverrides = {};
    if (opts.post && typeof opts.post === "object") this.setPost(opts.post);
    this._qualityLocked = !!opts.quality;
    this._fps = 60;
    this._frameAcc = 0;
    this._frameCount = 0;
    this._lowSince = 0;
    this._highSince = 0;
    this._lastAdjust = 0;
    this._running = false;
    this._paused = false;
    this._raf = 0;
    this._last = 0;
    this._time = 0;
    this._hooks = [];
    this._rafActive = false;
    this._timeScale = 1;
    if (opts.timeScale != null) {
      if (Number.isFinite(opts.timeScale) && opts.timeScale >= 0) this._timeScale = Math.min(opts.timeScale, 10);
      else console.warn(`Four.js: invalid timeScale "${opts.timeScale}" \u2014 falling back to 1.`);
    }
    this._hitStopRemaining = 0;
    this._shakeAmount = 0;
    this._shakeDuration = 0;
    this._shakeRemaining = 0;
    this._shakeElapsed = 0;
    this._shakeOffset = [0, 0, 0];
    this.animators = [];
    this._animatorEntities = /* @__PURE__ */ new Map();
    this.editor = null;
    this.editorReady = null;
    this._scriptErrT = 0;
    this._stats = { fps: 60, tris: 0, drawCalls: 0, instances: 0, particles: 0, lods: 0 };
    this.particles = new ParticleSystem({ max: opts.maxParticles ?? 4096 });
    this.scene.particleSystems = [this.particles];
    this.audio = new AudioEngine();
    this.camera = {
      target: vec3(opts.target, [0, 1.2, 0]),
      dist: num(opts.dist, 13, 0.2, 500),
      yaw: num(opts.yaw, 0.75),
      pitch: num(opts.pitch, 0.42, -1.5, 1.5),
      fov: num(opts.fov, 52, 10, 140),
      near: 0.1,
      far: 800,
      pos: [0, 0, 0],
      lookAt: null,
      view: M4(),
      proj: M4()
    };
    this._invVP = M4();
    this.lines = new Float32Array(0);
    this.hud = null;
    if (opts.hud !== false && this._renderMode !== "headless" && canvas.parentElement) {
      try {
        this.hud = new HUD(canvas.parentElement, { title: opts.title || "REALTIME ENGINE" });
      } catch {
        this.hud = null;
      }
    }
    this._onResize = () => this.resize();
    this._onVis = () => {
      if (typeof document === "undefined") return;
      this._paused = document.hidden;
      if (!document.hidden) {
        this._last = performance.now();
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("resize", this._onResize);
      document.addEventListener("visibilitychange", this._onVis);
    }
    this._bindInput();
    this.resize();
    this._contextLost = !!this.renderer.noGL;
    const prevLost = this.renderer.onContextLost;
    const prevRestored = this.renderer.onContextRestored;
    this.renderer.onContextLost = () => {
      this._contextLost = true;
      this.log("GPU context lost \u2014 rendering paused safely, simulation continues.");
      try {
        prevLost?.();
      } catch {
      }
    };
    this.renderer.onContextRestored = () => {
      this._contextLost = false;
      this.log("GPU context restored \u2014 resources rebuilt automatically.");
      this._last = performance.now();
      this.resize();
      try {
        prevRestored?.();
      } catch {
      }
    };
    if (Array.isArray(this.renderer.shaderFailures) && this.renderer.shaderFailures.length) {
      this.log(`Shader fallback active for: ${this.renderer.shaderFailures.map((f) => f?.name || "?").join(", ")}`);
    }
    if (opts.editor === true) this._attachEditor(opts);
    if (opts.autoStart !== false) this.start();
  }
  /** Dynamically load the scene editor (src/editor.js) and attach engine.editor. */
  _attachEditor(opts = {}) {
    this.editorReady = Promise.resolve().then(() => (init_editor(), editor_exports)).then((mod) => {
      if (this._disposed) return null;
      const Cls = mod?.SceneEditor || mod?.Editor || mod?.default;
      if (typeof Cls !== "function") throw new Error("editor.js does not export a SceneEditor class");
      this.editor = new Cls(this, opts.editorOptions || {});
      return this.editor;
    }).catch((err) => {
      this.editor = null;
      this.log(`Scene editor unavailable: ${err?.message || err}`, "warn");
      return null;
    });
    return this.editorReady;
  }
  _showFallback(msg) {
    if (typeof document === "undefined") return;
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;inset:0;display:grid;place-items:center;background:#05070c;color:#eaf6ff;font:14px/1.6 ui-monospace,monospace;text-align:center;padding:24px;z-index:99";
    el.textContent = String(msg).slice(0, 500);
    this._fallbackEl = el;
    (this.canvas.parentElement || document.body)?.appendChild?.(el);
  }
  log(msg, type = "info") {
    if (!this._logs) this._logs = [];
    this._logs.push({ t: (/* @__PURE__ */ new Date()).toLocaleTimeString(), msg: String(msg).slice(0, 500), type });
    if (this._logs.length > 200) this._logs.shift();
    if (type === "error") console.error("Four.js:", msg);
    else if (type === "warn") console.warn("Four.js:", msg);
  }
  resize() {
    const c = this.canvas;
    if (!c.clientWidth && !c.clientHeight && c.width >= 2 && c.height >= 2) {
      return { w: c.width, h: c.height };
    }
    if ((!c.clientWidth || !c.clientHeight) && c.width >= 2 && c.height >= 2 && typeof c.clientWidth === "number" && typeof c.clientHeight === "number") {
      return { w: c.width, h: c.height };
    }
    const rawDpr = typeof window !== "undefined" && window.devicePixelRatio || 1;
    const dpr = Math.min(Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1, num(this.dprCap, 1.25, 0.25, 4));
    let w = Math.floor((c.clientWidth || c.width || typeof window !== "undefined" && window.innerWidth || 800) * dpr);
    let h = Math.floor((c.clientHeight || c.height || typeof window !== "undefined" && window.innerHeight || 600) * dpr);
    if (!Number.isFinite(w) || w < 2) w = 2;
    if (!Number.isFinite(h) || h < 2) h = 2;
    w = Math.min(w, 8192);
    h = Math.min(h, 8192);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    return { w, h };
  }
  /**
   * Apply a quality preset: 'low' | 'medium' | 'high' | 'ultra' |
   * 'performance' | 'cinematic' (case-insensitive). Resets any setPost()
   * overrides to the preset's toggles. Unknown names warn and keep the
   * current preset. Locks dynamic-resolution adaptation, as before: an
   * explicit quality choice is honoured exactly.
   */
  setQuality(q) {
    const name = typeof q === "string" ? q.trim().toLowerCase() : q;
    if (!Object.hasOwn(PRESETS, name)) {
      this.log(`Unknown quality "${q}" \u2014 use low, medium, high, ultra, performance or cinematic.`, "warn");
      return this;
    }
    this.quality = name;
    this.preset = { ...PRESETS[name] };
    this._qualityLocked = true;
    this._drsPrimed = false;
    this._postOverrides = {};
    this._baseScale = this.preset.resolutionScale;
    this._scale = this._baseScale;
    this._resScale = this._baseScale;
    this.dprCap = this.preset.dprCap;
    this.exposure = this.preset.exposure;
    this.bloom = this.preset.bloom;
    this.shadows = this.preset.shadows;
    this.ssao = this.preset.ssao;
    this.ssr = this.preset.ssr;
    this.volumetric = this.preset.volumetric;
    this.fxaa = this.preset.fxaa;
    this.gi = this.preset.gi;
    this.resize();
    this.log(`Quality preset: ${name.toUpperCase()}`);
    return this;
  }
  /**
   * Toggle individual post/lighting passes on top of the current preset:
   *   engine.setPost({ bloom: false, ssr: false, shadows: true })
   * Keys: bloom, ssao, ssr, volumetric, fxaa, gi, shadows. Values are
   * coerced to boolean; unknown keys warn and are ignored. A disabled pass
   * is skipped entirely by the renderer (no draw calls, no render-target
   * allocation for it). Turning every post pass off leaves the plain
   * forward + ACES composite path. Returns the engine for chaining.
   */
  setPost(opts = {}) {
    if (!opts || typeof opts !== "object") {
      this.log("setPost: expected an object like { bloom: false, fxaa: true }. Ignoring.", "warn");
      return this;
    }
    if (!this._postOverrides) this._postOverrides = {};
    for (const [key, value] of Object.entries(opts)) {
      if (!POST_KEYS.includes(key)) {
        this.log(`setPost: unknown key "${key}" \u2014 use ${POST_KEYS.join(", ")}. Ignoring it.`, "warn");
        continue;
      }
      this[key] = !!value;
      this._postOverrides[key] = !!value;
    }
    return this;
  }
  /** Current post-pass toggles as a plain object (see setPost). */
  getPost() {
    return {
      bloom: !!this.bloom,
      ssao: !!this.ssao,
      ssr: !!this.ssr,
      volumetric: !!this.volumetric,
      fxaa: !!this.fxaa,
      gi: !!this.gi,
      shadows: !!this.shadows
    };
  }
  setAdaptive(v) {
    this.adaptive = !!v;
    return this;
  }
  /** Current decaying shake offset (world units); [0,0,0] when not shaking. */
  _currentShakeOffset() {
    const o = this._shakeOffset;
    if (this._shakeRemaining <= 0 || this._shakeAmount <= 0 || this._shakeDuration <= 0) {
      o[0] = o[1] = o[2] = 0;
      return o;
    }
    const decay = this._shakeRemaining / this._shakeDuration;
    const amp = this._shakeAmount * decay * decay;
    const t = this._shakeElapsed;
    o[0] = amp * (Math.sin(t * 91.7) * 0.7 + Math.sin(t * 47.3 + 1.3) * 0.3);
    o[1] = amp * (Math.sin(t * 83.1 + 4.1) * 0.7 + Math.sin(t * 59.9 + 0.7) * 0.3);
    o[2] = amp * (Math.sin(t * 71.3 + 2.2) * 0.7 + Math.sin(t * 53.7 + 5) * 0.3);
    return o;
  }
  updateCamera() {
    const c = this.camera;
    c.pitch = clamp(num(c.pitch, 0.42), -1.52, 1.52);
    c.dist = clamp(num(c.dist, 13), 0.2, 500);
    c.yaw = num(c.yaw, 0.75);
    c.fov = clamp(num(c.fov, 52), 8, 150);
    c.near = clamp(num(c.near, 0.1), 1e-3, 100);
    c.far = clamp(num(c.far, 800), c.near + 0.01, 1e5);
    if (!c.lookAt) c.target = vec3(c.target, [0, 1.2, 0], -1e6, 1e6);
    let eye, target;
    if (c.lookAt) {
      eye = vec3(c.pos, [0, 2, 10], -1e6, 1e6);
      c.target = vec3(c.lookAt, [0, 0, 0], -1e6, 1e6);
      target = c.target;
      c.pos = eye;
    } else {
      const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
      c.pos = [
        c.target[0] + c.dist * cp * Math.sin(c.yaw),
        c.target[1] + c.dist * sp,
        c.target[2] + c.dist * cp * Math.cos(c.yaw)
      ];
      eye = c.pos;
      target = c.target;
    }
    const s = this._currentShakeOffset();
    if (s[0] || s[1] || s[2]) {
      m4.lookAt(
        c.view,
        [eye[0] + s[0], eye[1] + s[1], eye[2] + s[2]],
        [target[0] + s[0], target[1] + s[1], target[2] + s[2]],
        [0, 1, 0]
      );
    } else {
      m4.lookAt(c.view, eye, target, [0, 1, 0]);
    }
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    m4.perspective(c.proj, c.fov * Math.PI / 180, aspect, c.near, c.far);
    m4.mul(this._invVP, c.proj, c.view);
    m4.invert(this._invVP, this._invVP);
    this.renderer._invVP = this._invVP;
  }
  setCamera({ pos, lookAt, target, fov, dist, yaw, pitch } = {}) {
    const c = this.camera;
    if (pos) c.pos = vec3(pos, c.pos);
    if (lookAt) c.lookAt = vec3(lookAt, [0, 0, 0]);
    if (target) c.target = vec3(target, c.target);
    if (fov != null) c.fov = num(fov, c.fov, 8, 150);
    if (dist != null) c.dist = num(dist, c.dist, 0.2, 500);
    if (yaw != null) c.yaw = num(yaw, c.yaw);
    if (pitch != null) c.pitch = num(pitch, c.pitch, -1.52, 1.52);
    this.updateCamera();
    return this;
  }
  orbit(dx, dy) {
    const c = this.camera;
    c.lookAt = null;
    c.yaw -= num(dx) * 7e-3;
    c.pitch = clamp(c.pitch + num(dy) * 5e-3, -1.45, 1.45);
    this.updateCamera();
  }
  zoom(d) {
    this.camera.dist = clamp(this.camera.dist * Math.exp(num(d) * 1e-3), 0.3, 400);
    this.updateCamera();
  }
  _bindInput() {
    const c = this.canvas;
    if (typeof window === "undefined" || this.opts.controls === false) return;
    let dragging = false, px = 0, py = 0, id = null;
    const down = (e) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      id = e.pointerId ?? null;
      try {
        c.setPointerCapture?.(e.pointerId);
      } catch {
      }
    };
    const move = (e) => {
      if (!dragging || id != null && e.pointerId !== id) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX;
      py = e.clientY;
      this.orbit(dx, dy);
    };
    const up = (e) => {
      if (id != null && e.pointerId !== id) return;
      dragging = false;
      id = null;
      try {
        c.releasePointerCapture?.(e.pointerId);
      } catch {
      }
    };
    const wheel = (e) => {
      e.preventDefault();
      this.zoom(e.deltaY);
    };
    c.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    c.addEventListener("wheel", wheel, { passive: false });
    this._unbindInput = () => {
      c.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      c.removeEventListener("wheel", wheel);
    };
  }
  /** Current render mode: 'headed' | 'headless' | 'hybrid'. */
  get renderMode() {
    return this._renderMode;
  }
  set renderMode(mode) {
    this.setRenderMode(mode);
  }
  /**
   * Switch render mode at runtime. Aliases: 'head'->headed, 'agent'->headless,
   * 'both'->hybrid. Unknown values warn and keep the current mode. Switching to
   * headless cancels the RAF loop (manual step() takes over); switching back to
   * headed/hybrid resumes it if the engine was running.
   */
  setRenderMode(mode) {
    const next = normalizeRenderMode(mode);
    if (!next) {
      this.log(`Unknown renderMode "${mode}" \u2014 use 'headed', 'headless' or 'hybrid'. Keeping '${this._renderMode}'.`, "warn");
      return this;
    }
    if (next === this._renderMode) return this;
    this._renderMode = next;
    if (next === "headless") this._stopLoop();
    else if (this._running) this._startLoop();
    return this;
  }
  /** Simulation speed multiplier (1 = realtime, 0 = frozen, >1 = fast-forward). */
  get timeScale() {
    return this._timeScale;
  }
  set timeScale(v) {
    if (!Number.isFinite(v) || v < 0) {
      this.log(`Invalid timeScale "${v}" \u2014 keeping ${this._timeScale}.`, "warn");
      return;
    }
    this._timeScale = Math.min(v, 10);
  }
  /**
   * Combat hit-stop: freeze simulation time for `seconds` of real/stepped time,
   * then recover to the current timeScale automatically. Rendering continues.
   */
  hitStop(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) {
      this.log(`Invalid hitStop duration "${seconds}" \u2014 ignoring.`, "warn");
      return this;
    }
    this._hitStopRemaining = Math.max(this._hitStopRemaining, Math.min(seconds, 5));
    return this;
  }
  /**
   * Camera impact shake: `amount` in world units, decaying to zero over
   * `duration` seconds. Applied to the view only — camera pos/target never move.
   */
  shake(amount, duration = 0.3) {
    if (!Number.isFinite(amount) || amount <= 0) {
      this.log(`Invalid shake amount "${amount}" \u2014 ignoring.`, "warn");
      return this;
    }
    const dur = Number.isFinite(duration) && duration > 0 ? Math.min(duration, 10) : 0.3;
    const current = this._shakeDuration > 0 ? this._shakeAmount * (this._shakeRemaining / this._shakeDuration) : 0;
    if (amount >= current) {
      this._shakeAmount = Math.min(amount, 10);
      this._shakeDuration = dur;
      this._shakeRemaining = dur;
      this._shakeElapsed = 0;
    }
    return this;
  }
  /**
   * Register an animator (duck-typed: update(dt, entity, engine), or a plain
   * function(dt, entity, engine)). Updated every tick with scaled dt.
   */
  addAnimator(animator, entity = null) {
    if (!animator || typeof animator !== "function" && typeof animator.update !== "function") {
      this.log("addAnimator: animator must be a function or expose update(dt). Ignoring.", "warn");
      return animator ?? null;
    }
    if (!this.animators.includes(animator)) this.animators.push(animator);
    const bound = entity || animator.entity || null;
    if (bound) {
      this._animatorEntities.set(animator, bound);
      if (!bound.animator) bound.animator = animator;
    }
    return animator;
  }
  removeAnimator(animator) {
    this.animators = this.animators.filter((a) => a !== animator);
    this._animatorEntities.delete(animator);
    return this;
  }
  start() {
    if (this._running) return this;
    this._running = true;
    if (this._renderMode !== "headless") this._startLoop();
    return this;
  }
  stop() {
    this._running = false;
    this._stopLoop();
    return this;
  }
  _startLoop() {
    if (this._rafActive || typeof requestAnimationFrame === "undefined") return;
    this._rafActive = true;
    this._last = performance.now();
    const loop = (t) => {
      if (!this._rafActive) return;
      this._raf = requestAnimationFrame(loop);
      if (this._paused || typeof document !== "undefined" && document.hidden) {
        this._last = t;
        return;
      }
      let dt = (t - this._last) / 1e3;
      this._last = t;
      if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
      const frameDt = Math.min(dt, 1);
      dt = Math.min(dt, 0.05);
      try {
        this._tick(dt, { measure: true, frameDt });
      } catch (err) {
        if (performance.now() - this._scriptErrT > 1e3) {
          this._scriptErrT = performance.now();
          this.log(`Frame error: ${err?.message || err}`, "error");
        }
      }
    };
    this._raf = requestAnimationFrame(loop);
  }
  _stopLoop() {
    this._rafActive = false;
    if (this._raf && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(this._raf);
    this._raf = 0;
  }
  onFrame(fn) {
    if (typeof fn === "function") this._hooks.push(fn);
    return () => {
      this._hooks = this._hooks.filter((h) => h !== fn);
    };
  }
  /**
   * Deterministic manual step (headless/hybrid agent control; also works headed):
   * advance hooks, physics, animators and particles by exactly `dt` seconds of
   * stepped time (scaled by timeScale / hitStop), then render one frame.
   * Large dt is substepped at <=1/60 so physics stays exact; hooks/animators
   * fire per substep and the substeps sum to dt. Bad dt warns + falls back to 1/60.
   */
  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      this.log(`Invalid step dt "${dt}" \u2014 falling back to 1/60.`, "warn");
      dt = 1 / 60;
    }
    if (dt > 5) {
      this.log(`step dt ${dt}s clamped to 5s.`, "warn");
      dt = 5;
    }
    const sub = Math.max(1, Math.ceil(dt / (1 / 60)));
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this._tick(h, { render: i === sub - 1 });
    }
    return this;
  }
  /** Render exactly one frame from current state, without advancing time. */
  renderOnce() {
    this._renderFrame();
    return this;
  }
  /**
   * Render a fresh frame and return it as a data URL (default PNG).
   * Works in every mode, including offscreen headless canvases.
   */
  captureFrame(type = "image/png", quality) {
    let mime = typeof type === "string" && type.startsWith("image/") ? type : null;
    if (!mime) {
      if (type != null) this.log(`Invalid capture type "${type}" \u2014 falling back to image/png.`, "warn");
      mime = "image/png";
    }
    this._renderFrame();
    const q = Number.isFinite(quality) ? Math.min(1, Math.max(0, quality)) : void 0;
    try {
      return typeof this.canvas.toDataURL === "function" ? this.canvas.toDataURL(mime, q) : null;
    } catch {
      return null;
    }
  }
  _tick(rawDt, { render = true, measure = false, frameDt = null } = {}) {
    let dt;
    if (this._hitStopRemaining > 0) {
      const frozen = Math.min(this._hitStopRemaining, rawDt);
      this._hitStopRemaining -= frozen;
      dt = (rawDt - frozen) * this._timeScale;
    } else {
      dt = rawDt * this._timeScale;
    }
    this._time += dt;
    if (this._shakeRemaining > 0) {
      this._shakeElapsed += rawDt;
      this._shakeRemaining = Math.max(0, this._shakeRemaining - rawDt);
    }
    for (const fn of this._hooks) {
      try {
        fn(dt, this._time, this);
      } catch (err) {
        if (performance.now() - this._scriptErrT > 1e3) {
          this._scriptErrT = performance.now();
          this.log(`Game loop error: ${err?.message || err}`, "error");
        }
      }
    }
    if (dt > 0) {
      if (this.world.bodies.length) {
        this.world.step(dt);
        for (const b of this.world.bodies) {
          if (!b.entity) continue;
          if (Array.isArray(b.entity.position) && b.entity.position.length >= 3) {
            b.entity.position[0] = b.pos[0];
            b.entity.position[1] = b.pos[1];
            b.entity.position[2] = b.pos[2];
          } else b.entity.position = [...b.pos];
          if (Array.isArray(b.entity.rotation) && b.entity.rotation.length >= 4) {
            b.entity.rotation[0] = b.quat[0];
            b.entity.rotation[1] = b.quat[1];
            b.entity.rotation[2] = b.quat[2];
            b.entity.rotation[3] = b.quat[3];
          } else b.entity.rotation = [...b.quat];
          this.scene.touch(b.entity);
        }
      }
      this.particles.update(dt);
    }
    const animatorScratch = this._animatorScratch || (this._animatorScratch = []);
    animatorScratch.length = 0;
    for (const a of this.animators) animatorScratch.push(a);
    for (const animator of animatorScratch) {
      const entity = this._animatorEntities.get(animator) || animator.entity || null;
      try {
        if (typeof animator === "function") animator(dt, entity, this);
        else animator.update(dt, entity, this);
      } catch (err) {
        if (performance.now() - this._scriptErrT > 1e3) {
          this._scriptErrT = performance.now();
          this.log(`Animator error: ${err?.message || err}`, "error");
        }
      }
    }
    if (render) this._renderFrame();
    if (measure) this._measure(frameDt ?? rawDt);
  }
  _renderFrame() {
    if (this._disposed) return;
    if (this.adaptive && !this._qualityLocked && this.gpu?.software && this._resScale > 0.4) {
      this._drsPrimed = true;
      this._resScale = 0.4;
    }
    this.updateCamera();
    if (this._contextLost || this.renderer.noGL || this.renderer.lost) {
      if (this.hud) this.hud.update(this._stats, this.quality, this._resScale);
      return;
    }
    this.renderer.render(this.scene, this.camera, this._renderState());
    this._stats.drawCalls = this.renderer.stats.drawCalls;
    this._stats.tris = this.renderer.stats.tris;
    this._stats.instances = this.renderer.stats.instances;
    this._stats.particles = this.renderer.stats.particles;
    this._stats.lods = this.renderer.stats.lods;
    if (this.hud) this.hud.update(this._stats, this.quality, this._resScale);
  }
  _renderState() {
    const p = this.preset;
    const st = this._stateScratch || (this._stateScratch = { shake: { amount: 0, offset: [0, 0, 0] } });
    st.shadows = this.shadows;
    st.shadowSize = this._resScale <= 0.35 ? Math.min(p.shadowSize, 256) : this._resScale <= 0.45 ? Math.min(p.shadowSize, 512) : this._resScale <= 0.62 ? Math.min(p.shadowSize, 1024) : p.shadowSize;
    if (this.gpu?.software && this.adaptive && !this._qualityLocked) {
      st.shadowSize = Math.min(st.shadowSize, 1024);
    }
    st.shadowExtent = num(this.shadowExtent, 42, 4, 400);
    st.shadowCascades = this.gpu?.software || this._resScale <= 0.62 ? 1 : p.shadowCascades || 1;
    st.shadowDistance = p.shadowDistance || 96;
    st.saturation = this.grade?.saturation ?? 1.1;
    st.contrast = this.grade?.contrast ?? 0.32;
    st.temperature = this.grade?.temperature ?? 0;
    st.shadowEvery = this._resScale <= 0.35 ? 4 : this._resScale <= 0.5 ? 2 : 1;
    st.bloomBlurPasses = this._resScale <= 0.62 ? 2 : 4;
    st.bloom = this.bloom && (this._postOverrides?.bloom === true || this._resScale > 0.42);
    st.bloomStrength = p.bloomStrength;
    st.bloomThreshold = p.bloomThreshold;
    st.ssao = this.ssao && (this._postOverrides?.ssao === true || this._resScale > 0.62);
    st.ssaoStrength = 0.72;
    st.ssaoRadius = 1.4;
    st.ssr = this.ssr && (this._postOverrides?.ssr === true || this._resScale > 0.7);
    st.ssrStrength = 0.35;
    st.volumetric = this.volumetric && (this._postOverrides?.volumetric === true || this._resScale > 0.62);
    st.volumetricStrength = p.volumetricStrength;
    st.fxaa = this.fxaa && (this._postOverrides?.fxaa === true || this._resScale > 0.42);
    st.gi = this.gi;
    st.giEvery = this._resScale <= 0.35 ? Math.max(p.giEvery, 16) : this._resScale <= 0.45 ? Math.max(p.giEvery, 8) : p.giEvery;
    st.giStrength = p.giStrength;
    st.exposure = this.exposure;
    st.vignette = p.vignette;
    st.grain = p.grain;
    st.chromatic = p.chromatic;
    st.resolutionScale = this._resScale;
    st.time = this._time;
    st.renderMode = this._renderMode;
    st.timeScale = this._timeScale;
    st.hitStop = this._hitStopRemaining > 0;
    st.lines = this.lines?.length ? this.lines : null;
    st.paceFrames = !!(this.gpu?.software && this.adaptive && !this._qualityLocked && this._resScale <= 0.62);
    st.culling = true;
    st.batching = true;
    st.lod = true;
    st.fogScale = 1;
    st.sky = true;
    st.shake.amount = this._shakeRemaining > 0 ? this._shakeAmount * (this._shakeRemaining / Math.max(this._shakeDuration, 1e-6)) : 0;
    const so = this._currentShakeOffset();
    st.shake.offset[0] = so[0];
    st.shake.offset[1] = so[1];
    st.shake.offset[2] = so[2];
    return st;
  }
  _measure(dt) {
    this._frameAcc += dt;
    this._frameCount++;
    if (this._frameAcc >= 0.4 && (this._frameCount >= 4 || this._frameAcc / this._frameCount > 0.2)) {
      const avg = this._frameAcc / this._frameCount;
      this._fps = 1 / Math.max(avg, 1e-4);
      this._frameAcc = 0;
      this._frameCount = 0;
      if (!this.adaptive || this._qualityLocked) return;
      const now = performance.now();
      const severe = this._fps < 10;
      const floor = this._fps < 5 ? 0.18 : this._fps < 10 ? 0.25 : this._fps < 20 ? 0.3 : 0.4;
      if (this._fps < 45 && this._resScale > floor + 0.01 && now - this._lastAdjust > (severe ? 250 : 900)) {
        const step = this._fps < 5 ? 1 : severe ? 0.25 : this._fps < 25 ? 0.15 : 0.1;
        this._resScale = Math.max(floor, this._resScale - step);
        this._lastAdjust = now;
        this.log(`Dynamic resolution: ${this._resScale.toFixed(2)}x (fps ${Math.round(this._fps)})`);
      } else if (this._fps > 57 && this._resScale < this._baseScale && now - this._lastAdjust > 1400) {
        this._resScale = Math.min(this._baseScale, this._resScale + (this._resScale < 0.5 ? 0.1 : 0.05));
        this._lastAdjust = now;
      }
    }
  }
  // ---------- content helpers ----------
  spawn(opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    let g = opts.geo || opts.geometry || null;
    if (!g && typeof opts.geoName === "string" && Object.prototype.hasOwnProperty.call(GENERATORS, opts.geoName) && typeof GENERATORS[opts.geoName] === "function") {
      try {
        g = GENERATORS[opts.geoName]() || null;
      } catch {
        g = null;
      }
    }
    if (!g) g = GENERATORS.Cube();
    if (opts.lod !== false && !g.lods) {
      try {
        buildLods(g, opts.lodLevels ?? 4);
      } catch {
      }
    }
    const mat = opts.material ? material(opts.material) : material(MAT.standard());
    const e = this.scene.add({
      name: opts.name || this.scene.uniqueName(opts.geoName || "Entity"),
      position: opts.position,
      rotation: opts.rotation,
      scale: opts.scale,
      mesh: { geo: g, material: mat },
      userData: { ...opts.userData && typeof opts.userData === "object" ? opts.userData : {}, ownGeo: !!opts.ownGeo },
      visible: opts.visible !== false
    });
    if (opts.physics) this.attachBody(e, opts.physics);
    if (opts.animator) {
      e.animator = opts.animator;
      e.userData.animator = opts.animator;
      this.addAnimator(opts.animator, e);
    }
    return e;
  }
  /** Assign an equirectangular environment for IBL. Accepts a Texture, URL, or pixels. */
  setEnvironment(src, intensity = 1) {
    if (!src) {
      this.scene.environment = null;
      return this;
    }
    this.scene.environment = src instanceof Texture || src?.ready != null ? src : new Texture(src, { wrap: "clamp" });
    this.scene.environmentIntensity = Number.isFinite(intensity) ? intensity : 1;
    return this;
  }
  /** Color grade applied in the ACES composite. Defaults match the previous look. */
  setGrade(opts = {}) {
    if (!opts || typeof opts !== "object") return this;
    if (opts.saturation != null) this.grade.saturation = Math.max(0, Math.min(2, Number(opts.saturation) || 0));
    if (opts.contrast != null) this.grade.contrast = Math.max(0, Math.min(1, Number(opts.contrast) || 0));
    if (opts.temperature != null) this.grade.temperature = Math.max(-1, Math.min(1, Number(opts.temperature) || 0));
    return this;
  }
  addLight(type = "point", opts = {}) {
    if (!opts || typeof opts !== "object") opts = {};
    if (!["point", "sun", "directional", "spot", "ambient", "hemisphere"].includes(type)) type = "point";
    return this.scene.add({
      name: opts.name || this.scene.uniqueName(type === "sun" ? "Sun" : `${type} light`),
      light: { type, color: opts.color, intensity: opts.intensity, range: opts.range, direction: opts.direction, castShadow: opts.castShadow },
      position: opts.position || [0, 4, 0]
    });
  }
  attachBody(entity, opts = {}) {
    if (!entity || typeof entity !== "object") return null;
    if (!opts || typeof opts !== "object") opts = {};
    if (entity.id === void 0 || entity.id === null) return null;
    let b = this._bodies.get(entity.id);
    if (b) return b;
    b = this.world.add({
      shape: opts.shape || "sphere",
      radius: opts.radius,
      half: opts.half,
      pos: entity.position,
      quat: entity.rotation,
      dynamic: opts.dynamic ?? true,
      mass: opts.mass,
      restitution: opts.restitution,
      friction: opts.friction,
      vel: opts.vel,
      isTrigger: opts.isTrigger,
      entity,
      onCollide: opts.onCollide,
      onTriggerEnter: opts.onTriggerEnter,
      onTriggerExit: opts.onTriggerExit
    });
    this._bodies.set(entity.id, b);
    if (!Array.isArray(entity.onDispose)) entity.onDispose = [];
    entity.onDispose.push(() => {
      this.world.remove(b);
      this._bodies.delete(entity.id);
    });
    return b;
  }
  remove(idOrEntity) {
    const e = idOrEntity && typeof idOrEntity === "object" ? idOrEntity : this.scene.entities.get(idOrEntity);
    if (!e) return false;
    if (e.animator) this.removeAnimator(e.animator);
    if (e.userData?.ownGeo && e.mesh?.geo) this.renderer.releaseGeo(e.mesh.geo);
    return this.scene.remove(e);
  }
  clear() {
    for (const [animator, entity] of [...this._animatorEntities]) {
      if (entity) this.removeAnimator(animator);
    }
    this.scene.clear();
    this.world.clear();
    this._bodies.clear();
    this.particles.clear();
  }
  burst(pos, opts) {
    this.particles.burst(pos, opts);
  }
  trail(pos, opts) {
    this.particles.trail(pos, opts);
  }
  /** Render one frame and return a PNG data URL. Alias of captureFrame(). */
  capture(type = "image/png") {
    return this.captureFrame(type);
  }
  get stats() {
    return { ...this._stats, fps: this._fps, resolutionScale: this._resScale, quality: this.quality, post: this.getPost(), gpu: this.gpu.name, renderMode: this._renderMode, timeScale: this._timeScale, time: this._time };
  }
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.stop();
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this._onResize);
      document.removeEventListener("visibilitychange", this._onVis);
    }
    if (this._unbindInput) this._unbindInput();
    if (this.editor) {
      try {
        this.editor.dispose?.() ?? this.editor.destroy?.();
      } catch {
      }
      this.editor = null;
    }
    this.animators.length = 0;
    this._animatorEntities.clear();
    if (this.hud) this.hud.dispose();
    if (this._fallbackEl?.parentElement) {
      try {
        this._fallbackEl.parentElement.removeChild(this._fallbackEl);
      } catch {
      }
      this._fallbackEl = null;
    }
    this.audio.dispose();
    this.scene.clear();
    this.world.clear();
    this._bodies.clear();
    this.renderer.dispose();
  }
};

// four-core-stub:rig
var fail2 = () => {
  throw new Error("Four.js core build excludes rig; import from 'four.js' for the full engine.");
};
var Rig = class {
  constructor() {
    fail2();
  }
};
var Bone = class {
  constructor() {
    fail2();
  }
};
var normalizeSkinWeights = fail2;
var HUMANOID_BONES = Object.freeze([]);

// four-core-stub:animation
var fail3 = () => {
  throw new Error("Four.js core build excludes animation; import from 'four.js' for the full engine.");
};
var Animator = class {
  constructor() {
    fail3();
  }
};
var AnimationClip = class {
  constructor() {
    fail3();
  }
};
var createFightClips = fail3;

// four-core-stub:combat
var fail4 = () => {
  throw new Error("Four.js core build excludes combat; import from 'four.js' for the full engine.");
};
var CombatSystem = class {
  constructor() {
    fail4();
  }
};
var ImpactFX = class {
  constructor() {
    fail4();
  }
};
var attachFighterBoxes = fail4;
var setHitboxActive = fail4;
var setBoxActive = fail4;
var sphereHit = fail4;
var shapesOverlap = fail4;

// four-core-stub:gltf
var fail5 = () => {
  throw new Error("Four.js core build excludes gltf; import from 'four.js' for the full engine.");
};
var parseGLB = fail5;
var loadGLB = fail5;
var exportGLB = fail5;
var bindGLBTextures = fail5;

// src/index.js
init_editor();

// four-core-stub:fighter
var fail6 = () => {
  throw new Error("Four.js core build excludes fighter; import from 'four.js' for the full engine.");
};
var createFighter = fail6;

// src/modifiers.js
var warn = (...a) => {
  try {
    console.warn("[four:modifiers]", ...a);
  } catch {
  }
};
var fin2 = (v, def = 0) => {
  const x = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? x : def;
};
var F32_MAX = 34028234663852886e22;
var f32 = (v) => {
  const n2 = fin2(v);
  return n2 > F32_MAX ? F32_MAX : n2 < -F32_MAX ? -F32_MAX : n2;
};
var clamp4 = (v, a, b) => v < a ? a : v > b ? b : v;
function vec3opt(v, def) {
  if (typeof v === "number" && Number.isFinite(v)) return [v, v, v];
  if (v && typeof v === "object") {
    if ("x" in v) return [fin2(v.x, def[0]), fin2(v.y, def[1]), fin2(v.z, def[2])];
    if (typeof v.length === "number") return [fin2(v[0], def[0]), fin2(v[1], def[1]), fin2(v[2], def[2])];
  }
  return [...def];
}
function emptyGeometry() {
  return {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    uvs: new Float32Array(0),
    indices: new Uint16Array(0),
    aabb: [[0, 0, 0], [0, 0, 0]],
    lods: null
  };
}
var MAX_VERTS2 = 2e6;
var MAX_INDICES = 6e6;
var isSeq2 = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
function sanitize(g) {
  if (!g || !isSeq2(g.positions)) return null;
  const vCount = Math.floor(g.positions.length / 3);
  if (vCount <= 0 || vCount > MAX_VERTS2) return null;
  const pos = new Array(vCount * 3), nor = new Array(vCount * 3), uv = new Array(vCount * 2);
  for (let i = 0; i < vCount; i++) {
    pos[i * 3] = fin2(g.positions[i * 3]);
    pos[i * 3 + 1] = fin2(g.positions[i * 3 + 1]);
    pos[i * 3 + 2] = fin2(g.positions[i * 3 + 2]);
    const nx = g.normals ? fin2(g.normals[i * 3]) : 0;
    const ny = g.normals ? fin2(g.normals[i * 3 + 1], 1) : 1;
    const nz = g.normals ? fin2(g.normals[i * 3 + 2]) : 0;
    const m = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (m > 1e-12) {
      const l = Math.hypot(nx / m, ny / m, nz / m);
      nor[i * 3] = nx / m / l;
      nor[i * 3 + 1] = ny / m / l;
      nor[i * 3 + 2] = nz / m / l;
    } else {
      nor[i * 3] = 0;
      nor[i * 3 + 1] = 1;
      nor[i * 3 + 2] = 0;
    }
    uv[i * 2] = g.uvs ? fin2(g.uvs[i * 2]) : 0;
    uv[i * 2 + 1] = g.uvs ? fin2(g.uvs[i * 2 + 1]) : 0;
  }
  const idx = [];
  const src = g.indices;
  if (isSeq2(src) && src.length <= MAX_INDICES) {
    for (let i = 0; i + 2 < src.length; i += 3) {
      const a = Math.floor(fin2(src[i], -1)), b = Math.floor(fin2(src[i + 1], -1)), c = Math.floor(fin2(src[i + 2], -1));
      if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) idx.push(a, b, c);
    }
  } else {
    for (let i = 0; i + 2 < vCount; i += 3) idx.push(i, i + 1, i + 2);
  }
  let skinIndices = null, skinWeights = null;
  if (hasSkin(g)) {
    skinIndices = Array.from({ length: vCount * 4 }, (_, i) => clamp4(Math.round(fin2(g.skinIndices[i])), 0, 63));
    skinWeights = Array.from({ length: vCount * 4 }, (_, i) => Math.max(0, fin2(g.skinWeights[i])));
  }
  return { pos, nor, uv, idx, skinIndices, skinWeights, vCount };
}
function makeGeo(pos, nor, uv, idx, skin = null) {
  const vCount = Math.floor(pos.length / 3);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = f32(pos[i * 3]), y = f32(pos[i * 3 + 1]), z = f32(pos[i * 3 + 2]);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (z < z0) z0 = z;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
    if (z > z1) z1 = z;
    let nx = fin2(nor[i * 3]), ny = fin2(nor[i * 3 + 1]), nz = fin2(nor[i * 3 + 2]);
    const m = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (m > 1e-12) {
      const l = Math.hypot(nx / m, ny / m, nz / m);
      nx = nx / m / l;
      ny = ny / m / l;
      nz = nz / m / l;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    normals[i * 3] = nx;
    normals[i * 3 + 1] = ny;
    normals[i * 3 + 2] = nz;
    uvs[i * 2] = f32(uv[i * 2]);
    uvs[i * 2 + 1] = f32(uv[i * 2 + 1]);
  }
  const cleanIdx = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) cleanIdx.push(a, b, c);
  }
  const indices = vCount > 65535 ? new Uint32Array(cleanIdx) : new Uint16Array(cleanIdx);
  const out = {
    positions,
    normals,
    uvs,
    indices,
    aabb: vCount ? [[x0, y0, z0], [x1, y1, z1]] : [[0, 0, 0], [0, 0, 0]],
    lods: null
  };
  if (skin && skin.skinIndices && skin.skinWeights && skin.skinIndices.length >= vCount * 4 && skin.skinWeights.length >= vCount * 4) {
    out.skinIndices = Uint16Array.from(
      { length: vCount * 4 },
      (_, i) => clamp4(Math.round(fin2(skin.skinIndices[i])), 0, 63)
    );
    out.skinWeights = Float32Array.from(
      { length: vCount * 4 },
      (_, i) => Math.max(0, fin2(skin.skinWeights[i]))
    );
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const s = out.skinWeights[o] + out.skinWeights[o + 1] + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (s > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= s;
    }
  }
  return out;
}
function cloneSanitized(s) {
  return makeGeo(
    s.pos,
    s.nor,
    s.uv,
    s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null
  );
}
function blendSkin(s, parts, outIdx, outWgt) {
  const acc = /* @__PURE__ */ new Map();
  for (const [v, w] of parts) {
    if (!s.skinIndices || !(w > 0)) continue;
    for (let k = 0; k < 4; k++) {
      const bone = s.skinIndices[v * 4 + k];
      const weight = s.skinWeights[v * 4 + k] * w;
      if (weight > 0) acc.set(bone, (acc.get(bone) || 0) + weight);
    }
  }
  const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  for (let k = 0; k < 4; k++) {
    outIdx.push(top[k] ? top[k][0] : 0);
    outWgt.push(top[k] ? top[k][1] : 0);
  }
}
function makePosKey(pos) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < pos.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = fin2(pos[i + k]);
    if (v < lo[k]) lo[k] = v;
    if (v > hi[k]) hi[k] = v;
  }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const step = diag > 0 && Number.isFinite(diag) ? diag * 1e-6 : 1e-6;
  return (p, i) => `${Math.round(p[i * 3] / step)},${Math.round(p[i * 3 + 1] / step)},${Math.round(p[i * 3 + 2] / step)}`;
}
function computeNormals(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const weighted = !opts || opts.weighted !== false;
  const weld = /* @__PURE__ */ new Map();
  const weldId = new Int32Array(s.vCount);
  const posKey = makePosKey(s.pos);
  for (let i = 0; i < s.vCount; i++) {
    const k = posKey(s.pos, i);
    if (!weld.has(k)) weld.set(k, weld.size);
    weldId[i] = weld.get(k);
  }
  const acc = new Float64Array(weld.size * 3);
  const P = s.pos;
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const [a, b, c] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]];
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const e1 = [P[b * 3] - ax, P[b * 3 + 1] - ay, P[b * 3 + 2] - az];
    const e2 = [P[c * 3] - ax, P[c * 3 + 1] - ay, P[c * 3 + 2] - az];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const crossLen = Math.hypot(nx, ny, nz);
    if (crossLen < 1e-14) continue;
    const area = crossLen * 0.5;
    nx /= crossLen;
    ny /= crossLen;
    nz /= crossLen;
    const corners = [a, b, c];
    for (let k = 0; k < 3; k++) {
      const v = corners[k], p = corners[(k + 1) % 3], q = corners[(k + 2) % 3];
      let w = 1;
      if (weighted) {
        const u = [P[p * 3] - P[v * 3], P[p * 3 + 1] - P[v * 3 + 1], P[p * 3 + 2] - P[v * 3 + 2]];
        const wv = [P[q * 3] - P[v * 3], P[q * 3 + 1] - P[v * 3 + 1], P[q * 3 + 2] - P[v * 3 + 2]];
        const lu = Math.hypot(...u) || 1, lw = Math.hypot(...wv) || 1;
        const cosA = clamp4((u[0] * wv[0] + u[1] * wv[1] + u[2] * wv[2]) / (lu * lw), -1, 1);
        w = Math.acos(cosA) * area;
      }
      const id = weldId[v] * 3;
      acc[id] += nx * w;
      acc[id + 1] += ny * w;
      acc[id + 2] += nz * w;
    }
  }
  const nor = new Array(s.vCount * 3);
  for (let i = 0; i < s.vCount; i++) {
    const id = weldId[i] * 3;
    const l = Math.hypot(acc[id], acc[id + 1], acc[id + 2]);
    if (l > 1e-14) {
      nor[i * 3] = acc[id] / l;
      nor[i * 3 + 1] = acc[id + 1] / l;
      nor[i * 3 + 2] = acc[id + 2] / l;
    } else {
      nor[i * 3] = s.nor[i * 3];
      nor[i * 3 + 1] = s.nor[i * 3 + 1];
      nor[i * 3 + 2] = s.nor[i * 3 + 2];
    }
  }
  return makeGeo(
    s.pos,
    nor,
    s.uv,
    s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null
  );
}
function smoothNormals(geo2) {
  return computeNormals(geo2, { weighted: false });
}
function weightedNormals(geo2) {
  return computeNormals(geo2, { weighted: true });
}
function subdivideOnce(s, smooth) {
  const pos = [...s.pos], nor = [...s.nor], uv = [...s.uv];
  const skinIndices = s.skinIndices ? [...s.skinIndices] : null;
  const skinWeights = s.skinWeights ? [...s.skinWeights] : null;
  const midCache = /* @__PURE__ */ new Map();
  const midpoint = (a, b) => {
    const key = a < b ? a * 67108864 + b : b * 67108864 + a;
    let id = midCache.get(key);
    if (id !== void 0) return id;
    id = pos.length / 3;
    midCache.set(key, id);
    for (let k = 0; k < 3; k++) pos.push((s.pos[a * 3 + k] + s.pos[b * 3 + k]) * 0.5);
    for (let k = 0; k < 3; k++) nor.push((s.nor[a * 3 + k] + s.nor[b * 3 + k]) * 0.5);
    uv.push((s.uv[a * 2] + s.uv[b * 2]) * 0.5, (s.uv[a * 2 + 1] + s.uv[b * 2 + 1]) * 0.5);
    if (skinIndices) blendSkin(s, [[a, 0.5], [b, 0.5]], skinIndices, skinWeights);
    return id;
  };
  const idx = [];
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const a = s.idx[t], b = s.idx[t + 1], c = s.idx[t + 2];
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
    idx.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }
  const out = {
    pos,
    nor,
    uv,
    idx,
    skinIndices,
    skinWeights,
    vCount: pos.length / 3
  };
  if (smooth > 0) relax(out, smooth);
  return out;
}
function relax(s, smooth) {
  const weld = /* @__PURE__ */ new Map();
  const weldId = new Int32Array(s.vCount);
  const weldPos = [];
  const posKey = makePosKey(s.pos);
  for (let i = 0; i < s.vCount; i++) {
    const k = posKey(s.pos, i);
    if (!weld.has(k)) {
      weld.set(k, weldPos.length / 3);
      weldPos.push(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]);
    }
    weldId[i] = weld.get(k);
  }
  const neighbours = Array.from({ length: weldPos.length / 3 }, () => /* @__PURE__ */ new Set());
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const ids = [weldId[s.idx[t]], weldId[s.idx[t + 1]], weldId[s.idx[t + 2]]];
    for (let k = 0; k < 3; k++) {
      const a = ids[k], b = ids[(k + 1) % 3];
      if (a !== b) {
        neighbours[a].add(b);
        neighbours[b].add(a);
      }
    }
  }
  const factor = clamp4(smooth, 0, 1) * 0.5;
  const moved = new Float64Array(weldPos.length);
  for (let i = 0; i < neighbours.length; i++) {
    const set = neighbours[i];
    if (!set.size) {
      moved.set(weldPos.slice(i * 3, i * 3 + 3), i * 3);
      continue;
    }
    let cx = 0, cy = 0, cz = 0;
    for (const n2 of set) {
      cx += weldPos[n2 * 3];
      cy += weldPos[n2 * 3 + 1];
      cz += weldPos[n2 * 3 + 2];
    }
    cx /= set.size;
    cy /= set.size;
    cz /= set.size;
    moved[i * 3] = weldPos[i * 3] + (cx - weldPos[i * 3]) * factor;
    moved[i * 3 + 1] = weldPos[i * 3 + 1] + (cy - weldPos[i * 3 + 1]) * factor;
    moved[i * 3 + 2] = weldPos[i * 3 + 2] + (cz - weldPos[i * 3 + 2]) * factor;
  }
  for (let i = 0; i < s.vCount; i++) {
    const id = weldId[i] * 3;
    s.pos[i * 3] = moved[id];
    s.pos[i * 3 + 1] = moved[id + 1];
    s.pos[i * 3 + 2] = moved[id + 2];
  }
}
function subdivision(geo2, opts = {}) {
  const s0 = sanitize(geo2);
  if (!s0) return emptyGeometry();
  const o = opts && typeof opts === "object" ? opts : {};
  let levels = Math.round(fin2(o.levels, 1));
  if (levels < 0 || levels > 3) {
    warn(`subdivision levels ${levels} clamped to 0..3`);
    levels = clamp4(levels, 0, 3);
  }
  const smooth = clamp4(fin2(o.smooth, 0.5), 0, 1);
  const tris = s0.idx.length / 3;
  while (levels > 0 && tris * 4 ** levels > 2e6) {
    levels--;
    warn("subdivision levels reduced to stay under 2M triangles");
  }
  let s = s0;
  for (let i = 0; i < levels; i++) s = subdivideOnce(s, smooth);
  const built = makeGeo(
    s.pos,
    s.nor,
    s.uv,
    s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null
  );
  return levels > 0 ? computeNormals(built, { weighted: true }) : built;
}
function mirror(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === "object" ? opts : {};
  const axisName = typeof o.axis === "string" ? o.axis.toLowerCase() : o.axis;
  const axis = axisName === "y" || axisName === 1 ? 1 : axisName === "z" || axisName === 2 ? 2 : 0;
  const plane2 = fin2(o.offset ?? o.center, 0);
  const merge = o.merge !== false;
  if (s.vCount > 1e6) {
    warn("mirror skipped: geometry over 1M vertices");
    return cloneSanitized(s);
  }
  let extent = 0;
  for (let i = 0; i < s.pos.length; i++) extent = Math.max(extent, Math.abs(s.pos[i]));
  const mergeTol = Math.max(1e-6, extent * 1e-6);
  const pos = [...s.pos], nor = [...s.nor], uv = [...s.uv], idx = [...s.idx];
  const skinIndices = s.skinIndices ? [...s.skinIndices] : null;
  const skinWeights = s.skinWeights ? [...s.skinWeights] : null;
  const remap2 = new Int32Array(s.vCount);
  for (let i = 0; i < s.vCount; i++) {
    const onPlane = Math.abs(s.pos[i * 3 + axis] - plane2) < mergeTol;
    if (merge && onPlane) {
      remap2[i] = i;
      continue;
    }
    remap2[i] = pos.length / 3;
    for (let k = 0; k < 3; k++) {
      pos.push(k === axis ? 2 * plane2 - s.pos[i * 3 + k] : s.pos[i * 3 + k]);
      nor.push(k === axis ? -s.nor[i * 3 + k] : s.nor[i * 3 + k]);
    }
    uv.push(s.uv[i * 2], s.uv[i * 2 + 1]);
    if (skinIndices) for (let k = 0; k < 4; k++) {
      skinIndices.push(s.skinIndices[i * 4 + k]);
      skinWeights.push(s.skinWeights[i * 4 + k]);
    }
  }
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    idx.push(remap2[s.idx[t]], remap2[s.idx[t + 2]], remap2[s.idx[t + 1]]);
  }
  return makeGeo(
    pos,
    nor,
    uv,
    idx,
    skinIndices ? { skinIndices, skinWeights } : null
  );
}
function eulerQuat(e) {
  const [x, y, z] = e;
  const qx = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  const qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const qz = [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
  const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
  return mul(qy, mul(qx, qz));
}
function quatRotate2(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx)
  ];
}
function array(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === "object" ? opts : {};
  let count = Math.round(fin2(o.count, 2));
  if (count < 1 || count > 1e3) {
    warn(`array count ${count} clamped to 1..1000`);
    count = clamp4(count, 1, 1e3);
  }
  while (count > 1 && s.vCount * count > 2e6) {
    count--;
    warn("array count reduced to stay under 2M vertices");
  }
  const offset = vec3opt(o.offset, [1, 0, 0]).map((v) => clamp4(v, -1e6, 1e6));
  const rotation = vec3opt(o.rotation, [0, 0, 0]).map((v) => v % (Math.PI * 2));
  const scaleStep = vec3opt(o.scale, [1, 1, 1]);
  const radial = o.mode === "radial" || o.radial === true;
  const radius = clamp4(fin2(o.radius, 1), -1e7, 1e7);
  const arc = fin2(o.angle, Math.PI * 2);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  for (let i = 0; i < count; i++) {
    const sc = [scaleStep[0] ** i, scaleStep[1] ** i, scaleStep[2] ** i].map((v) => v === 0 || Number.isNaN(v) ? 1 : Number.isFinite(v) ? v : Math.sign(v) * 1e30);
    let quat2 = eulerQuat([rotation[0] * i, rotation[1] * i, rotation[2] * i]);
    let place;
    if (radial) {
      const a = count > 1 ? arc * i / (Math.abs(arc) >= Math.PI * 2 - 1e-6 ? count : count - 1) : 0;
      place = [Math.cos(a) * radius, 0, Math.sin(a) * radius];
      const yaw = eulerQuat([0, Math.PI / 2 - a, 0]);
      const mul = (p, q) => [
        p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1],
        p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0],
        p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3],
        p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]
      ];
      quat2 = mul(yaw, quat2);
    } else {
      place = [offset[0] * i, offset[1] * i, offset[2] * i];
    }
    const base = pos.length / 3;
    for (let v = 0; v < s.vCount; v++) {
      const p = quatRotate2(quat2, [s.pos[v * 3] * sc[0], s.pos[v * 3 + 1] * sc[1], s.pos[v * 3 + 2] * sc[2]]);
      pos.push(p[0] + place[0], p[1] + place[1], p[2] + place[2]);
      const n2 = quatRotate2(quat2, [s.nor[v * 3] / sc[0], s.nor[v * 3 + 1] / sc[1], s.nor[v * 3 + 2] / sc[2]]);
      nor.push(n2[0], n2[1], n2[2]);
      uv.push(s.uv[v * 2], s.uv[v * 2 + 1]);
      if (skinIndices) for (let k = 0; k < 4; k++) {
        skinIndices.push(s.skinIndices[v * 4 + k]);
        skinWeights.push(s.skinWeights[v * 4 + k]);
      }
    }
    if (sc[0] * sc[1] * sc[2] < 0) {
      for (let t = 0; t + 2 < s.idx.length; t += 3) {
        idx.push(s.idx[t] + base, s.idx[t + 2] + base, s.idx[t + 1] + base);
      }
    } else {
      for (const id of s.idx) idx.push(id + base);
    }
  }
  return makeGeo(
    pos,
    nor,
    uv,
    idx,
    skinIndices ? { skinIndices, skinWeights } : null
  );
}
function solidify(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === "object" ? opts : {};
  const thickness = clamp4(fin2(o.thickness, 0.1), -10, 10);
  if (thickness === 0) return cloneSanitized(s);
  if (s.vCount > 1e6) {
    warn("solidify skipped: geometry over 1M vertices");
    return cloneSanitized(s);
  }
  const half = thickness / 2;
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  const pushVert = (v, sign2, normalOverride = null, posOverride = null) => {
    const id = pos.length / 3;
    if (posOverride) pos.push(...posOverride);
    else pos.push(
      s.pos[v * 3] + s.nor[v * 3] * half * sign2,
      s.pos[v * 3 + 1] + s.nor[v * 3 + 1] * half * sign2,
      s.pos[v * 3 + 2] + s.nor[v * 3 + 2] * half * sign2
    );
    if (normalOverride) nor.push(...normalOverride);
    else nor.push(s.nor[v * 3] * sign2, s.nor[v * 3 + 1] * sign2, s.nor[v * 3 + 2] * sign2);
    uv.push(s.uv[v * 2], s.uv[v * 2 + 1]);
    if (skinIndices) for (let k = 0; k < 4; k++) {
      skinIndices.push(s.skinIndices[v * 4 + k]);
      skinWeights.push(s.skinWeights[v * 4 + k]);
    }
    return id;
  };
  const outer = [], inner = [];
  for (let v = 0; v < s.vCount; v++) outer.push(pushVert(v, 1));
  for (let v = 0; v < s.vCount; v++) inner.push(pushVert(v, -1));
  const edgeUse = /* @__PURE__ */ new Map();
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const [a, b, c] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]];
    idx.push(outer[a], outer[b], outer[c]);
    idx.push(inner[a], inner[c], inner[b]);
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const key = x < y ? x * 67108864 + y : y * 67108864 + x;
      const rec = edgeUse.get(key);
      if (rec) rec.count++;
      else edgeUse.set(key, { count: 1, a: x, b: y });
    }
  }
  for (const { count, a, b } of edgeUse.values()) {
    if (count !== 1) continue;
    const e = [s.pos[b * 3] - s.pos[a * 3], s.pos[b * 3 + 1] - s.pos[a * 3 + 1], s.pos[b * 3 + 2] - s.pos[a * 3 + 2]];
    const nAvg = [
      (s.nor[a * 3] + s.nor[b * 3]) * 0.5,
      (s.nor[a * 3 + 1] + s.nor[b * 3 + 1]) * 0.5,
      (s.nor[a * 3 + 2] + s.nor[b * 3 + 2]) * 0.5
    ];
    let rim = [
      e[1] * nAvg[2] - e[2] * nAvg[1],
      e[2] * nAvg[0] - e[0] * nAvg[2],
      e[0] * nAvg[1] - e[1] * nAvg[0]
    ];
    const rl = Math.hypot(...rim);
    rim = rl > 1e-12 ? rim.map((v) => v / rl) : [0, 1, 0];
    if (thickness < 0) rim = rim.map((v) => -v);
    const oA = pushVert(a, 1, rim), oB = pushVert(b, 1, rim);
    const iA = pushVert(a, -1, rim), iB = pushVert(b, -1, rim);
    idx.push(oA, iB, oB, oA, iA, iB);
  }
  return makeGeo(
    pos,
    nor,
    uv,
    idx,
    skinIndices ? { skinIndices, skinWeights } : null
  );
}
function bevel(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === "object" ? opts : {};
  const amount = clamp4(Math.abs(fin2(o.amount, 0.03)), 0, 10);
  const segments = clamp4(Math.round(fin2(o.segments, 1)), 1, 4);
  if (amount <= 1e-9 || s.idx.length === 0) return cloneSanitized(s);
  if (s.idx.length / 3 > 2e5) {
    warn("bevel skipped: geometry over 200k triangles");
    return cloneSanitized(s);
  }
  const P = s.pos;
  const posKey = makePosKey(P);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  const faceNormal = (a, b, c) => {
    const e1 = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
    const e2 = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
    const n2 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n2);
    return l > 1e-14 ? n2.map((v) => v / l) : [0, 1, 0];
  };
  const insetCache = /* @__PURE__ */ new Map();
  const makeInset = (from, to, normal) => {
    const dx = P[to * 3] - P[from * 3], dy = P[to * 3 + 1] - P[from * 3 + 1], dz = P[to * 3 + 2] - P[from * 3 + 2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const f = clamp4(amount / len, 0, 0.45);
    const id = pos.length / 3;
    pos.push(P[from * 3] + dx * f, P[from * 3 + 1] + dy * f, P[from * 3 + 2] + dz * f);
    nor.push(...normal);
    uv.push(
      s.uv[from * 2] + (s.uv[to * 2] - s.uv[from * 2]) * f,
      s.uv[from * 2 + 1] + (s.uv[to * 2 + 1] - s.uv[from * 2 + 1]) * f
    );
    if (skinIndices) blendSkin(s, [[from, 1 - f], [to, f]], skinIndices, skinWeights);
    return { id, f };
  };
  void insetCache;
  const triCount = s.idx.length / 3;
  const triNormals = [];
  const edgeMap = /* @__PURE__ */ new Map();
  const cornerFans = /* @__PURE__ */ new Map();
  for (let t = 0; t < triCount; t++) {
    const v = [s.idx[t * 3], s.idx[t * 3 + 1], s.idx[t * 3 + 2]];
    const fn = faceNormal(v[0], v[1], v[2]);
    triNormals.push(fn);
    const near = [], prev = [];
    for (let i = 0; i < 3; i++) {
      near.push(makeInset(v[i], v[(i + 1) % 3], fn));
      prev.push(makeInset(v[i], v[(i + 2) % 3], fn));
    }
    const hex = [near[0].id, prev[1].id, near[1].id, prev[2].id, near[2].id, prev[0].id];
    for (let i = 1; i + 1 < hex.length; i++) idx.push(hex[0], hex[i], hex[i + 1]);
    for (let i = 0; i < 3; i++) {
      const a = v[i], b = v[(i + 1) % 3];
      const key = a < b ? a * 67108864 + b : b * 67108864 + a;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key).push({ tri: t, a, b, nearA: near[i].id, nearB: prev[(i + 1) % 3].id });
      const ck = posKey(P, a);
      if (!cornerFans.has(ck)) cornerFans.set(ck, { points: [], vert: a });
      cornerFans.get(ck).points.push(near[i].id, prev[i].id);
    }
  }
  const vertPos = (id) => [pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]];
  const pushStripVert = (p, n2, uvSrcId) => {
    const id = pos.length / 3;
    pos.push(p[0], p[1], p[2]);
    nor.push(n2[0], n2[1], n2[2]);
    uv.push(uv[uvSrcId * 2], uv[uvSrcId * 2 + 1]);
    if (skinIndices) {
      for (let k = 0; k < 4; k++) {
        skinIndices.push(skinIndices[uvSrcId * 4 + k]);
        skinWeights.push(skinWeights[uvSrcId * 4 + k]);
      }
    }
    return id;
  };
  for (const recs of edgeMap.values()) {
    const r0 = recs[0];
    if (recs.length >= 2) {
      const r1 = recs[1];
      const n0 = triNormals[r0.tri], n1 = triNormals[r1.tri];
      const coplanar = n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] > 0.999;
      const sideA = [vertPos(r0.nearA), vertPos(r0.nearB)];
      const sideB = [vertPos(r1.nearB), vertPos(r1.nearA)];
      const rows = [];
      for (let k = 0; k <= segments; k++) {
        const f = k / segments;
        const n2 = [n0[0] + (n1[0] - n0[0]) * f, n0[1] + (n1[1] - n0[1]) * f, n0[2] + (n1[2] - n0[2]) * f];
        const nl = Math.hypot(...n2) || 1;
        const nn = n2.map((x) => x / nl);
        const bulge = coplanar ? 0 : Math.sin(Math.PI * f) * amount * 0.25;
        const row = [];
        for (let e = 0; e < 2; e++) {
          const p = [
            sideA[e][0] + (sideB[e][0] - sideA[e][0]) * f + nn[0] * bulge,
            sideA[e][1] + (sideB[e][1] - sideA[e][1]) * f + nn[1] * bulge,
            sideA[e][2] + (sideB[e][2] - sideA[e][2]) * f + nn[2] * bulge
          ];
          row.push(pushStripVert(p, nn, e === 0 ? r0.nearA : r0.nearB));
        }
        rows.push(row);
      }
      for (let k = 0; k < segments; k++) {
        const [a0, b0] = rows[k], [a1, b1] = rows[k + 1];
        idx.push(a0, b0, b1, a0, b1, a1);
      }
    } else {
      const fn = triNormals[r0.tri];
      const aId = pushStripVert([P[r0.a * 3], P[r0.a * 3 + 1], P[r0.a * 3 + 2]], fn, r0.nearA);
      const bId = pushStripVert([P[r0.b * 3], P[r0.b * 3 + 1], P[r0.b * 3 + 2]], fn, r0.nearB);
      const na = pushStripVert(vertPos(r0.nearA), fn, r0.nearA);
      const nb = pushStripVert(vertPos(r0.nearB), fn, r0.nearB);
      idx.push(na, nb, bId, na, bId, aId);
    }
  }
  for (const fan of cornerFans.values()) {
    const v = fan.vert;
    const center = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    const avgN = [s.nor[v * 3], s.nor[v * 3 + 1], s.nor[v * 3 + 2]];
    const seen = /* @__PURE__ */ new Set(), pts = [];
    for (const id of fan.points) {
      const k = posKey(pos, id);
      if (!seen.has(k)) {
        seen.add(k);
        pts.push(id);
      }
    }
    if (pts.length < 3) continue;
    const ref = Math.abs(avgN[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tan = [avgN[1] * ref[2] - avgN[2] * ref[1], avgN[2] * ref[0] - avgN[0] * ref[2], avgN[0] * ref[1] - avgN[1] * ref[0]];
    const tl = Math.hypot(...tan) || 1;
    tan = tan.map((x) => x / tl);
    const bitan = [avgN[1] * tan[2] - avgN[2] * tan[1], avgN[2] * tan[0] - avgN[0] * tan[2], avgN[0] * tan[1] - avgN[1] * tan[0]];
    const sorted = pts.map((id) => {
      const p = vertPos(id);
      const d = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
      return { id, ang: Math.atan2(
        d[0] * bitan[0] + d[1] * bitan[1] + d[2] * bitan[2],
        d[0] * tan[0] + d[1] * tan[1] + d[2] * tan[2]
      ) };
    }).sort((a, b) => a.ang - b.ang).map((r) => r.id);
    const hubPos = [0, 0, 0];
    for (const id of sorted) {
      const p = vertPos(id);
      hubPos[0] += p[0];
      hubPos[1] += p[1];
      hubPos[2] += p[2];
    }
    hubPos[0] /= sorted.length;
    hubPos[1] /= sorted.length;
    hubPos[2] /= sorted.length;
    const hub = pushStripVert(hubPos, avgN, sorted[0]);
    const ring = sorted.map((id) => pushStripVert(vertPos(id), avgN, id));
    const p0 = vertPos(ring[0]), p1 = vertPos(ring[1]);
    const e1 = [p0[0] - hubPos[0], p0[1] - hubPos[1], p0[2] - hubPos[2]];
    const e2 = [p1[0] - hubPos[0], p1[1] - hubPos[1], p1[2] - hubPos[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const flip = cr[0] * avgN[0] + cr[1] * avgN[1] + cr[2] * avgN[2] < 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (flip) idx.push(hub, b, a);
      else idx.push(hub, a, b);
    }
  }
  return makeGeo(
    pos,
    nor,
    uv,
    idx,
    skinIndices ? { skinIndices, skinWeights } : null
  );
}
function decimate2(geo2, opts = {}) {
  const s = sanitize(geo2);
  if (!s) return emptyGeometry();
  const o = typeof opts === "number" ? { ratio: opts } : opts && typeof opts === "object" ? opts : {};
  if (o.segments !== void 0) {
    const seg = clamp4(Math.round(fin2(o.segments, 24)), 2, 256);
    const out = decimate(cloneSanitized(s), seg);
    const so2 = out && sanitize(out);
    return so2 ? cloneSanitized(so2) : cloneSanitized(s);
  }
  const ratio = clamp4(fin2(o.ratio, 0.5), 0.01, 1);
  if (ratio >= 0.999) return cloneSanitized(s);
  const target = Math.max(4, s.idx.length / 3 * ratio);
  let best = null, bestErr = Infinity;
  for (let segments = 48; segments >= 3; segments = Math.max(3, Math.floor(segments * 0.85))) {
    const out = decimate(cloneSanitized(s), segments);
    if (out) {
      const err = Math.abs(Math.log(out.indices.length / 3 / target));
      if (err < bestErr) {
        best = out;
        bestErr = err;
      }
      if (out.indices.length / 3 <= target) break;
    }
    if (segments === 3) break;
  }
  if (!best) {
    warn("decimate collapsed the mesh; returning original");
    return cloneSanitized(s);
  }
  const so = sanitize(best);
  return so ? cloneSanitized(so) : cloneSanitized(s);
}
var STACK = {
  subdivision,
  subdiv: subdivision,
  subdivide: subdivision,
  mirror,
  array,
  solidify,
  bevel,
  decimate: decimate2,
  smoothnormals: smoothNormals,
  smooth: smoothNormals,
  weightednormals: weightedNormals,
  computenormals: computeNormals
};
function applyModifiers(geo2, stack) {
  const s = sanitize(geo2);
  if (!s) {
    warn("applyModifiers: malformed geometry, returning empty geometry");
    return emptyGeometry();
  }
  let current = cloneSanitized(s);
  if (!Array.isArray(stack)) {
    if (stack !== void 0) warn("applyModifiers: stack is not an array, returning copy");
    return current;
  }
  for (const entry of stack.slice(0, 64)) {
    if (current.positions.length / 3 > 2e6) {
      warn("applyModifiers: vertex budget reached, stopping stack");
      break;
    }
    let type, opts;
    if (typeof entry === "string") {
      type = entry;
      opts = {};
    } else if (Array.isArray(entry)) {
      [type, opts] = entry;
    } else if (entry && typeof entry === "object") {
      type = entry.type ?? entry.name;
      opts = entry;
    } else {
      warn("applyModifiers: skipping malformed entry", entry);
      continue;
    }
    if (entry && typeof entry === "object" && !Array.isArray(entry) && entry.enabled === false) continue;
    const stackKey = typeof type === "string" ? type.toLowerCase().replace(/[\s_-]/g, "") : "";
    const fn = Object.hasOwn(STACK, stackKey) ? STACK[stackKey] : null;
    if (!fn) {
      warn(`applyModifiers: unknown modifier "${type}", skipping`);
      continue;
    }
    try {
      const next = fn(current, opts && typeof opts === "object" ? opts : {});
      if (next && next.positions && next.positions.length) current = next;
      else warn(`applyModifiers: "${type}" produced empty geometry, keeping previous`);
    } catch (err) {
      warn(`applyModifiers: "${type}" failed (${err && err.message}), skipping`);
    }
  }
  return current;
}
var Modifiers = {
  subdivision,
  mirror,
  array,
  solidify,
  bevel,
  smoothNormals,
  weightedNormals,
  computeNormals,
  decimate: decimate2,
  apply: applyModifiers,
  applyModifiers
};

// src/procedural.js
var warn2 = (...a) => {
  try {
    console.warn("[four:procedural]", ...a);
  } catch {
  }
};
var fin4 = (v, def = 0) => {
  const x = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? x : def;
};
var F32_MAX2 = 34028234663852886e22;
var f322 = (v) => {
  const n2 = fin4(v);
  return n2 > F32_MAX2 ? F32_MAX2 : n2 < -F32_MAX2 ? -F32_MAX2 : n2;
};
var clamp5 = (v, a, b) => v < a ? a : v > b ? b : v;
function vec3opt2(v, def) {
  if (typeof v === "number" && Number.isFinite(v)) return [v, v, v];
  if (v && typeof v === "object") {
    if ("x" in v) return [fin4(v.x, def[0]), fin4(v.y, def[1]), fin4(v.z, def[2])];
    if (typeof v.length === "number") return [fin4(v[0], def[0]), fin4(v[1], def[1]), fin4(v[2], def[2])];
  }
  return [...def];
}
function norm32(v, def = [0, 1, 0]) {
  const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
  if (!(m > 1e-12) || !Number.isFinite(m)) return [...def];
  const x = v[0] / m, y = v[1] / m, z = v[2] / m;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}
function hashSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    let h2 = Math.floor(Math.abs(seed)) >>> 0;
    h2 ^= h2 >>> 16;
    h2 = Math.imul(h2, 73244475);
    h2 ^= h2 >>> 16;
    return h2 >>> 0;
  }
  let str;
  try {
    str = String(seed ?? "four");
  } catch {
    str = "four";
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return h >>> 0;
}
function createRNG(seed = 1) {
  let state = hashSeed(seed) || 2654435769;
  const rng = () => {
    state = state + 1831565813 >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  rng.range = (min = 0, max = 1) => {
    const a = fin4(min), b = fin4(max, 1), t = rng();
    const r = a * (1 - t) + b * t;
    return Number.isFinite(r) ? r : a;
  };
  rng.int = (min = 0, max = 1) => {
    const a = Math.ceil(fin4(min)), b = Math.floor(fin4(max, 1));
    if (b < a) return a;
    const t = rng();
    const span = b - a;
    const r = Number.isSafeInteger(span) && span < Number.MAX_SAFE_INTEGER ? a + Math.floor(t * (span + 1)) : Math.floor(a * (1 - t) + b * t);
    return Number.isFinite(r) ? Math.min(b, Math.max(a, Math.floor(r))) : a;
  };
  rng.pick = (arr) => Array.isArray(arr) && arr.length ? arr[Math.floor(rng() * arr.length)] : void 0;
  rng.sign = () => rng() < 0.5 ? -1 : 1;
  rng.bool = (p = 0.5) => rng() < clamp5(fin4(p, 0.5), 0, 1);
  return rng;
}
var quatMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];
function quatNorm2(q) {
  const m = Math.max(Math.abs(q[0]), Math.abs(q[1]), Math.abs(q[2]), Math.abs(q[3]));
  if (!(m > 1e-12) || !Number.isFinite(m)) return [0, 0, 0, 1];
  const s = q.map((v) => v / m);
  const l = Math.hypot(s[0], s[1], s[2], s[3]);
  return s.map((v) => v / l);
}
function eulerQuat2(e) {
  const [x, y, z] = e;
  const qx = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  const qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const qz = [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
  return quatNorm2(quatMul(qy, quatMul(qx, qz)));
}
function quatRotate3(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx)
  ];
}
function quatFromTo(from, to) {
  const d = clamp5(from[0] * to[0] + from[1] * to[1] + from[2] * to[2], -1, 1);
  if (d > 0.999999) return [0, 0, 0, 1];
  if (d < -0.999999) {
    const ref = Math.abs(from[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const axis2 = norm32([
      from[1] * ref[2] - from[2] * ref[1],
      from[2] * ref[0] - from[0] * ref[2],
      from[0] * ref[1] - from[1] * ref[0]
    ], [1, 0, 0]);
    return [axis2[0], axis2[1], axis2[2], 0];
  }
  const axis = [
    from[1] * to[2] - from[2] * to[1],
    from[2] * to[0] - from[0] * to[2],
    from[0] * to[1] - from[1] * to[0]
  ];
  return quatNorm2([axis[0], axis[1], axis[2], 1 + d]);
}
function emptyGeometry2() {
  return {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    uvs: new Float32Array(0),
    indices: new Uint16Array(0),
    aabb: [[0, 0, 0], [0, 0, 0]],
    lods: null
  };
}
function hasUsableSkin(g, vCount) {
  return !!g && !!g.skinIndices && !!g.skinWeights && g.skinIndices.length >= vCount * 4 && g.skinWeights.length >= vCount * 4;
}
var MAX_VERTS3 = 2e6;
var MAX_INDICES2 = 6e6;
var isSeq3 = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
function sanitize2(g) {
  if (!g || !isSeq3(g.positions)) return null;
  const vCount = Math.floor(g.positions.length / 3);
  if (vCount <= 0 || vCount > MAX_VERTS3) return null;
  const pos = new Array(vCount * 3), nor = new Array(vCount * 3), uv = new Array(vCount * 2);
  for (let i = 0; i < vCount; i++) {
    pos[i * 3] = fin4(g.positions[i * 3]);
    pos[i * 3 + 1] = fin4(g.positions[i * 3 + 1]);
    pos[i * 3 + 2] = fin4(g.positions[i * 3 + 2]);
    const n2 = norm32([
      g.normals ? fin4(g.normals[i * 3]) : 0,
      g.normals ? fin4(g.normals[i * 3 + 1], 1) : 1,
      g.normals ? fin4(g.normals[i * 3 + 2]) : 0
    ]);
    nor[i * 3] = n2[0];
    nor[i * 3 + 1] = n2[1];
    nor[i * 3 + 2] = n2[2];
    uv[i * 2] = g.uvs ? fin4(g.uvs[i * 2]) : 0;
    uv[i * 2 + 1] = g.uvs ? fin4(g.uvs[i * 2 + 1]) : 0;
  }
  const idx = [];
  if (isSeq3(g.indices) && g.indices.length <= MAX_INDICES2) {
    for (let i = 0; i + 2 < g.indices.length; i += 3) {
      const a = Math.floor(fin4(g.indices[i], -1));
      const b = Math.floor(fin4(g.indices[i + 1], -1));
      const c = Math.floor(fin4(g.indices[i + 2], -1));
      if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) idx.push(a, b, c);
    }
  } else {
    for (let i = 0; i + 2 < vCount; i += 3) idx.push(i, i + 1, i + 2);
  }
  let skinIndices = null, skinWeights = null;
  if (hasUsableSkin(g, vCount)) {
    skinIndices = Array.from({ length: vCount * 4 }, (_, i) => clamp5(Math.round(fin4(g.skinIndices[i])), 0, 63));
    skinWeights = Array.from({ length: vCount * 4 }, (_, i) => Math.max(0, fin4(g.skinWeights[i])));
  }
  return { pos, nor, uv, idx, skinIndices, skinWeights, vCount };
}
function makeGeo2(pos, nor, uv, idx, skin = null) {
  const vCount = Math.floor(pos.length / 3);
  if (!vCount) return emptyGeometry2();
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = f322(pos[i * 3]), y = f322(pos[i * 3 + 1]), z = f322(pos[i * 3 + 2]);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (z < z0) z0 = z;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
    if (z > z1) z1 = z;
    const n2 = norm32([fin4(nor[i * 3]), fin4(nor[i * 3 + 1]), fin4(nor[i * 3 + 2])]);
    normals[i * 3] = n2[0];
    normals[i * 3 + 1] = n2[1];
    normals[i * 3 + 2] = n2[2];
    uvs[i * 2] = f322(uv[i * 2]);
    uvs[i * 2 + 1] = f322(uv[i * 2 + 1]);
  }
  const cleanIdx = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) cleanIdx.push(a, b, c);
  }
  const out = {
    positions,
    normals,
    uvs,
    indices: vCount > 65535 ? new Uint32Array(cleanIdx) : new Uint16Array(cleanIdx),
    aabb: [[x0, y0, z0], [x1, y1, z1]],
    lods: null
  };
  if (skin && skin.skinIndices && skin.skinWeights && skin.skinIndices.length >= vCount * 4 && skin.skinWeights.length >= vCount * 4) {
    out.skinIndices = Uint16Array.from(
      { length: vCount * 4 },
      (_, i) => clamp5(Math.round(fin4(skin.skinIndices[i])), 0, 63)
    );
    out.skinWeights = Float32Array.from(
      { length: vCount * 4 },
      (_, i) => Math.max(0, fin4(skin.skinWeights[i]))
    );
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const s = out.skinWeights[o] + out.skinWeights[o + 1] + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (s > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= s;
    }
  }
  return out;
}
function clampCount(count, def = 100) {
  const n2 = Math.round(fin4(count, def));
  if (n2 < 0 || n2 > 1e5) warn2(`scatter count ${n2} clamped to 0..100000`);
  return clamp5(n2, 0, 1e5);
}
function scatterOnSurface(geo2, opts = {}) {
  const s = sanitize2(geo2);
  if (!s || s.idx.length === 0) return [];
  const o = opts && typeof opts === "object" ? opts : {};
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
    let lo = 0, hi = triCount - 1;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (cdf[mid] < pick) lo = mid + 1;
      else hi = mid;
    }
    const t = lo;
    const a = s.idx[t * 3], b = s.idx[t * 3 + 1], c = s.idx[t * 3 + 2];
    const r1 = Math.sqrt(rng()), r2 = rng();
    const wa = 1 - r1, wb = r1 * (1 - r2), wc = r1 * r2;
    const position = [0, 1, 2].map((k) => s.pos[a * 3 + k] * wa + s.pos[b * 3 + k] * wb + s.pos[c * 3 + k] * wc);
    const interpN = [0, 1, 2].map((k) => s.nor[a * 3 + k] * wa + s.nor[b * 3 + k] * wb + s.nor[c * 3 + k] * wc);
    let normal = norm32(interpN, [0, 0, 0]);
    if (normal[0] === 0 && normal[1] === 0 && normal[2] === 0) {
      const e1 = [s.pos[b * 3] - s.pos[a * 3], s.pos[b * 3 + 1] - s.pos[a * 3 + 1], s.pos[b * 3 + 2] - s.pos[a * 3 + 2]];
      const e2 = [s.pos[c * 3] - s.pos[a * 3], s.pos[c * 3 + 1] - s.pos[a * 3 + 1], s.pos[c * 3 + 2] - s.pos[a * 3 + 2]];
      normal = norm32([
        e1[1] * e2[2] - e1[2] * e2[1],
        e1[2] * e2[0] - e1[0] * e2[2],
        e1[0] * e2[1] - e1[1] * e2[0]
      ]);
    }
    const uv = [0, 1].map((k) => s.uv[a * 2 + k] * wa + s.uv[b * 2 + k] * wb + s.uv[c * 2 + k] * wc);
    out.push({ position, normal, uv });
  }
  return out;
}
function parseBounds(bounds) {
  if (Array.isArray(bounds) && bounds.length >= 2) {
    return [vec3opt2(bounds[0], [-0.5, -0.5, -0.5]), vec3opt2(bounds[1], [0.5, 0.5, 0.5])];
  }
  if (bounds && typeof bounds === "object") {
    if (bounds.min !== void 0 || bounds.max !== void 0) {
      return [vec3opt2(bounds.min, [-0.5, -0.5, -0.5]), vec3opt2(bounds.max, [0.5, 0.5, 0.5])];
    }
    if (bounds.center !== void 0 || bounds.size !== void 0) {
      const center = vec3opt2(bounds.center, [0, 0, 0]);
      const size = vec3opt2(bounds.size, [1, 1, 1]);
      return [
        center.map((v, i) => v - Math.abs(size[i]) / 2),
        center.map((v, i) => v + Math.abs(size[i]) / 2)
      ];
    }
  }
  return [[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]];
}
function scatterInVolume(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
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
      uv: [0, 0]
    });
  }
  return out;
}
var scatterInBox = scatterInVolume;
function pointPos(p) {
  if (Array.isArray(p) || p && typeof p.length === "number" && !p.position) return vec3opt2(p, [0, 0, 0]);
  if (p && typeof p === "object") return vec3opt2(p.position ?? p.pos ?? p, [0, 0, 0]);
  return [0, 0, 0];
}
function pointNormal(p) {
  if (p && typeof p === "object" && p.normal) return norm32(vec3opt2(p.normal, [0, 1, 0]));
  return [0, 1, 0];
}
function instanceTransforms(points, opts = {}) {
  if (!Array.isArray(points)) {
    warn2("instanceTransforms: points is not an array");
    return [];
  }
  const o = opts && typeof opts === "object" ? opts : {};
  const rng = createRNG(o.seed ?? 1);
  const align = o.alignToNormal === true;
  return points.map((p) => {
    const position = pointPos(p);
    let s;
    if (typeof o.scaleRange === "number") s = fin4(o.scaleRange, 1);
    else if (Array.isArray(o.scaleRange) && o.scaleRange.length >= 2) {
      s = rng.range(fin4(o.scaleRange[0], 1), fin4(o.scaleRange[1], 1));
    } else if (typeof o.scale === "number") s = fin4(o.scale, 1);
    else s = 1;
    if (!Number.isFinite(s) || s === 0) s = 1;
    let yaw = 0;
    if (o.rotationY === true) yaw = rng.range(0, Math.PI * 2);
    else if (Array.isArray(o.rotationY) && o.rotationY.length >= 2) {
      yaw = rng.range(fin4(o.rotationY[0]), fin4(o.rotationY[1]));
    } else if (typeof o.rotationY === "number") yaw = fin4(o.rotationY);
    const qYaw = eulerQuat2([0, yaw, 0]);
    const rotation = align ? quatNorm2(quatMul(quatFromTo([0, 1, 0], pointNormal(p)), qYaw)) : qYaw;
    return { position, rotation, scale: [s, s, s] };
  });
}
function radialArray(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const count = clamp5(Math.round(fin4(o.count, 8)), 0, 1e5);
  const radius = clamp5(fin4(o.radius, 1), -1e7, 1e7);
  const center = vec3opt2(o.center, [0, 0, 0]).map((v) => clamp5(v, -1e7, 1e7));
  const start = fin4(o.startAngle, 0);
  const arc = fin4(o.angle, Math.PI * 2);
  const axis = typeof o.axis === "string" ? o.axis.toLowerCase() : "y";
  const scale = vec3opt2(o.scale, [1, 1, 1]);
  const full = Math.abs(Math.abs(arc) - Math.PI * 2) < 1e-6;
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = start + (count > 1 ? arc * i / (full ? count : count - 1) : 0);
    const c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    let position, rotation;
    if (axis === "x") {
      position = [center[0], center[1] + c, center[2] + s];
      rotation = eulerQuat2([Math.PI / 2 - a, 0, 0]);
    } else if (axis === "z") {
      position = [center[0] + c, center[1] + s, center[2]];
      rotation = eulerQuat2([0, 0, a - Math.PI / 2]);
    } else {
      position = [center[0] + c, center[1], center[2] + s];
      rotation = eulerQuat2([0, Math.PI / 2 - a, 0]);
    }
    out.push({ position, rotation, scale: [...scale] });
  }
  return out;
}
function gridArray(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const nx = clamp5(Math.round(fin4(o.nx ?? o.cols ?? o.columns, 4)), 0, 1e3);
  const ny = clamp5(Math.round(fin4(o.ny ?? o.layers, 1)), 0, 1e3);
  const nz = clamp5(Math.round(fin4(o.nz ?? o.rows, 4)), 0, 1e3);
  if (nx * ny * nz > 1e5) warn2("gridArray: grid exceeds 100000 transforms");
  const spacing = vec3opt2(o.spacing, [1, 1, 1]).map((v) => clamp5(v, -1e6, 1e6));
  const center = vec3opt2(o.center, [0, 0, 0]).map((v) => clamp5(v, -1e7, 1e7));
  const scale = vec3opt2(o.scale, [1, 1, 1]);
  const out = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    if (out.length >= 1e5) return out;
    out.push({
      position: [
        center[0] + (x - (nx - 1) / 2) * spacing[0],
        center[1] + (y - (ny - 1) / 2) * spacing[1],
        center[2] + (z - (nz - 1) / 2) * spacing[2]
      ],
      rotation: [0, 0, 0, 1],
      scale: [...scale]
    });
  }
  return out;
}
function mergeGeometries(list) {
  if (!Array.isArray(list)) {
    warn2("mergeGeometries: input is not an array");
    return emptyGeometry2();
  }
  let parts = list.map(sanitize2).filter(Boolean);
  if (!parts.length) return emptyGeometry2();
  const totalVerts = parts.reduce((n2, p) => n2 + p.vCount, 0);
  if (totalVerts > 2e6) {
    warn2(`mergeGeometries: ${totalVerts} vertices over the 2M cap, truncating parts`);
    const kept = [];
    let keptVerts = 0;
    for (const part of parts) {
      if (kept.length && keptVerts + part.vCount > 2e6) break;
      kept.push(part);
      keptVerts += part.vCount;
    }
    parts = kept;
  }
  const anySkin = parts.some((p) => p.skinIndices);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = anySkin ? [] : null;
  const skinWeights = anySkin ? [] : null;
  for (const p of parts) {
    const base = pos.length / 3;
    for (const v of p.pos) pos.push(v);
    for (const v of p.nor) nor.push(v);
    for (const v of p.uv) uv.push(v);
    for (const id of p.idx) idx.push(id + base);
    if (anySkin) {
      if (p.skinIndices) {
        for (const v of p.skinIndices) skinIndices.push(v);
        for (const v of p.skinWeights) skinWeights.push(v);
      } else {
        for (let i = 0; i < p.vCount * 4; i++) {
          skinIndices.push(0);
          skinWeights.push(0);
        }
      }
    }
  }
  return makeGeo2(
    pos,
    nor,
    uv,
    idx,
    anySkin ? { skinIndices, skinWeights } : null
  );
}
function transformGeometry(geo2, opts = {}) {
  const s = sanitize2(geo2);
  if (!s) return emptyGeometry2();
  const o = opts && typeof opts === "object" ? opts : {};
  const position = vec3opt2(o.position ?? o.translation, [0, 0, 0]);
  const scale = vec3opt2(o.scale, [1, 1, 1]).map((v) => v === 0 ? 1 : v);
  let quat2 = [0, 0, 0, 1];
  if (Array.isArray(o.rotation) || o.rotation && typeof o.rotation.length === "number") {
    const r = o.rotation;
    quat2 = r.length >= 4 ? quatNorm2([fin4(r[0]), fin4(r[1]), fin4(r[2]), fin4(r[3], 1)]) : eulerQuat2(vec3opt2(r, [0, 0, 0]));
  } else if (typeof o.rotationY === "number") {
    quat2 = eulerQuat2([0, fin4(o.rotationY), 0]);
  }
  const pos = new Array(s.pos.length), nor = new Array(s.nor.length);
  for (let i = 0; i < s.vCount; i++) {
    const p = quatRotate3(quat2, [s.pos[i * 3] * scale[0], s.pos[i * 3 + 1] * scale[1], s.pos[i * 3 + 2] * scale[2]]);
    pos[i * 3] = p[0] + position[0];
    pos[i * 3 + 1] = p[1] + position[1];
    pos[i * 3 + 2] = p[2] + position[2];
    const n2 = quatRotate3(quat2, [s.nor[i * 3] / scale[0], s.nor[i * 3 + 1] / scale[1], s.nor[i * 3 + 2] / scale[2]]);
    nor[i * 3] = n2[0];
    nor[i * 3 + 1] = n2[1];
    nor[i * 3 + 2] = n2[2];
  }
  const idx = scale[0] * scale[1] * scale[2] < 0 ? s.idx.flatMap((_, t, a) => t % 3 === 0 ? [a[t], a[t + 2], a[t + 1]] : []) : s.idx;
  return makeGeo2(
    pos,
    nor,
    s.uv,
    idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null
  );
}
function bakeInstances(geo2, transforms, opts = {}) {
  const s = sanitize2(geo2);
  if (!s || !Array.isArray(transforms) || !transforms.length) return emptyGeometry2();
  const o = opts && typeof opts === "object" ? opts : {};
  const maxVerts = clamp5(Math.round(fin4(o.maxVertices, 1e6)), s.vCount, 16e6);
  const copies = Math.min(transforms.length, Math.floor(maxVerts / s.vCount));
  if (copies < transforms.length) {
    warn2(`bakeInstances: ${transforms.length} copies exceed ${maxVerts} vertices, baking ${copies}`);
  }
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  for (let c = 0; c < copies; c++) {
    const t = transforms[c] && typeof transforms[c] === "object" ? transforms[c] : {};
    const position = pointPos(t);
    const scale = vec3opt2(t.scale, [1, 1, 1]).map((v) => v === 0 ? 1 : v);
    let quat2 = [0, 0, 0, 1];
    const r = t.rotation;
    if (Array.isArray(r) || r && typeof r.length === "number") {
      quat2 = r.length >= 4 ? quatNorm2([fin4(r[0]), fin4(r[1]), fin4(r[2]), fin4(r[3], 1)]) : eulerQuat2(vec3opt2(r, [0, 0, 0]));
    } else if (typeof t.rotationY === "number") {
      quat2 = eulerQuat2([0, fin4(t.rotationY), 0]);
    }
    const base = pos.length / 3;
    for (let i = 0; i < s.vCount; i++) {
      const p = quatRotate3(quat2, [s.pos[i * 3] * scale[0], s.pos[i * 3 + 1] * scale[1], s.pos[i * 3 + 2] * scale[2]]);
      pos.push(p[0] + position[0], p[1] + position[1], p[2] + position[2]);
      const n2 = quatRotate3(quat2, [s.nor[i * 3] / scale[0], s.nor[i * 3 + 1] / scale[1], s.nor[i * 3 + 2] / scale[2]]);
      nor.push(n2[0], n2[1], n2[2]);
      uv.push(s.uv[i * 2], s.uv[i * 2 + 1]);
    }
    for (const id of s.idx) idx.push(id + base);
    if (skinIndices) {
      for (const v of s.skinIndices) skinIndices.push(v);
      for (const v of s.skinWeights) skinWeights.push(v);
    }
  }
  return makeGeo2(
    pos,
    nor,
    uv,
    idx,
    skinIndices ? { skinIndices, skinWeights } : null
  );
}
var Procedural = {
  createRNG,
  scatterOnSurface,
  scatterInVolume,
  scatterInBox,
  instanceTransforms,
  radialArray,
  gridArray,
  mergeGeometries,
  transformGeometry,
  bakeInstances
};

// src/wasm-bytes.js
var WASM_BASE64 = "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lJDAgABBAEGAkMCAADYCiJDAgABBAEGQkMCAADYCnJDAgABBAEGIkMCAADYCkJDAgABBAEGYkMCAADYCpJDAgABBAEGQkMCAADYCmJDAgABBAEGgkMCAADYCrJDAgABBAEGYkMCAADYCoJDAgABBAEGokMCAADYCtJDAgABBAEGgkMCAADYCqJDAgABBAEGwkMCAADYCvJDAgABBAEGokMCAADYCsJDAgABBAEG4kMCAADYCxJDAgABBAEGwkMCAADYCuJDAgABBAEEAKAK4ksCAACIAQX8gABs2ArCSwIAAQQBBwJDAgAA2AsyQwIAAQQBBuJDAgAA2AsCQwIAAQQBBwJDAgAA2AsiQwIAAQQBByJDAgAA2AtSQwIAAQQBByJDAgAA2AtCQwIAAQQBB0JDAgAA2AtyQwIAAQQBB0JDAgAA2AtiQwIAAQQBB2JDAgAA2AuSQwIAAQQBB2JDAgAA2AuCQwIAAQQBB4JDAgAA2AuyQwIAAQQBB4JDAgAA2AuiQwIAAQQBB6JDAgAA2AvSQwIAAQQBB6JDAgAA2AvCQwIAAQQBB8JDAgAA2AvyQwIAAQQBB+JDAgAA2AoSRwIAAQQBB8JDAgAA2AviQwIAAQQBB+JDAgAA2AoCRwIAAQQBBgJHAgAA2AoyRwIAAQQBBiJHAgAA2ApSRwIAAQQBBgJHAgAA2AoiRwIAAQQBBiJHAgAA2ApCRwIAAQQBBkJHAgAA2ApyRwIAAQQBBkJHAgAA2ApiRwIAAQQBBmJHAgAA2AqSRwIAAQQBBmJHAgAA2AqCRwIAAQQBBoJHAgAA2AqyRwIAAQQBBoJHAgAA2AqiRwIAAQQBBqJHAgAA2ArSRwIAAQQBBqJHAgAA2ArCRwIAAQQBBsJHAgAA2AryRwIAAQQBBsJHAgAA2AriRwIAAQQBBuJHAgAA2AsSRwIAAQQBBuJHAgAA2AsCRwIAAQQBBwJHAgAA2AsyRwIAAQQBBwJHAgAA2AsiRwIAAQQBByJHAgAA2AtSRwIAAQQBB0JHAgAA2AtyRwIAAQQBByJHAgAA2AtCRwIAAQQBB2JHAgAA2AuSRwIAAQQBB0JHAgAA2AtiRwIAAQQBB4JHAgAA2AuyRwIAAQQBB2JHAgAA2AuCRwIAAQQBB6JHAgAA2AvSRwIAAQQBB4JHAgAA2AuiRwIAAQQBB8JHAgAA2AvyRwIAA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QAJAAkAgACgCBCIDQQFxDQAgA0ECcUUNASAAKAIAIgMgAWohAQJAIAAgA2siAEEAKAKYksCAAEcNACACKAIEQQNxQQNHDQFBACABNgKQksCAACACIAIoAgRBfnE2AgQgACABQQFyNgIEIAIgATYCAA8LIAAgAxCfgICAAAsCQAJAAkAgAigCBCIDQQJxDQAgAkEAKAKcksCAAEYNAiACQQAoApiSwIAARg0EIAIgA0F4cSIDEJ+AgIAAIAAgAyABaiIBQQFyNgIEIAAgAWogATYCACAAQQAoApiSwIAARw0BQQAgATYCkJLAgAAPCyACIANBfnE2AgQgACABQQFyNgIEIAAgAWogATYCAAsCQCABQYACSQ0AIAAgARCkgICAAA8LAkACQEEAKAKIksCAACICQQEgAUEDdnQiA3ENAEEAIAIgA3I2AoiSwIAAIAFB+AFxQYCQwIAAaiIBIQIMAQsgAUH4AXEiAUGAkMCAAGohAiABQYiQwIAAaigCACEBCyACIAA2AgggASAANgIMIAAgAjYCDCAAIAE2AggPC0EAIAA2ApySwIAAQQBBACgClJLAgAAgAWoiATYClJLAgAAgACABQQFyNgIEIABBACgCmJLAgABHDQBBAEEANgKQksCAAEEAQQA2ApiSwIAACw8LQQAgADYCmJLAgABBAEEAKAKQksCAACABaiIBNgKQksCAACAAIAFBAXI2AgQgACABaiABNgIACzgCAX8BfiOAgICAAEEQayIBJICAgIAAIAApAgAhAiABIAA2AgwgASACNwIEIAFBBGoQkYCAgAAACw0AIAEgABCjgICAAAALLwEBfyOAgICAAEEQayICJICAgIAAIAIgATYCDCACIAA2AgggAkEIahCPgICAAAALzgIBBH9BACECAkAgAUEIdiIDRQ0AQR8hAiABQYCAgAhPDQAgAUEmIANnIgJrdkEBcSACQQF0ckE+cyECCyAAQgA3AhAgACACNgIcIAJBAnRB8I7AgABqIQMCQEEAKAKMksCAAEEBIAJ0IgRxDQAgAyAANgIAIAAgAzYCGCAAIAA2AgwgACAANgIIQQBBACgCjJLAgAAgBHI2AoySwIAADwsCQAJAAkAgAygCACIEKAIEQXhxIAFHDQAgBCECDAELIAFBAEEZIAJBAXZrIAJBH0YbdCEDA0AgBCADQR12QQRxaiIFKAIQIgJFDQIgA0EBdCEDIAIhBCACKAIEQXhxIAFHDQALCyACKAIIIgMgADYCDCACIAA2AgggAEEANgIYIAAgAjYCDCAAIAM2AggPCyAFQRBqIAA2AgAgACAENgIYIAAgADYCDCAAIAA2AggLXgECf0EAIQFBAEEAKALUksCAACICQQFqNgLUksCAAAJAIAJBAEgNAEEBIQFBAC0AwJLAgAANAEEAIAA6AMCSwIAAQQBBACgCvJLAgABBAWo2ArySwIAAQQIhAQsgAQseACAAQQApAtSHwIAANwIIIABBACkCzIfAgAA3AgALHgAgAEEAKQLEh8CAADcCCCAAQQApAryHwIAANwIAC0QAAkAgACgCAEF/Rg0AIAEgACgCBCAAKAIIEMKAgIAADwsgASgCACABKAIEIAAoAgwoAgAiACgCACAAKAIEELqAgIAACxQAIABBmInAgAA2AgQgACABNgIACwwAIAAgASkCADcDAAtUAQJ/IAEoAgQhAiABKAIAIQMQjICAgAACQEEIQQQQiYCAgAAiAQ0AQQRBCBC2gICAAAALIAEgAjYCBCABIAM2AgAgAEGYicCAADYCBCAAIAE2AgALFAAgASAAKAIAIAAoAgQQwoCAgAALngIBBn8gACgCCCECAkACQCABQYABTw0AQQEhAwwBCwJAIAFBgBBPDQBBAiEDDAELQQNBBCABQYCABEkbIQMLAkAgAyAAKAIAIAJrTQ0AIAAgAiADQQFBARCTgICAAAsgACgCBCACaiEEAkACQCABQYABSQ0AIAFBP3FBgH9yIQUgAUEGdiEGAkAgAUGAEE8NACAEIAU6AAEgBCAGQcABcjoAAAwCCyABQQx2IQcgBkE/cUGAf3IhBgJAIAFB//8DSw0AIAQgBToAAiAEIAY6AAEgBCAHQeABcjoAAAwCCyAEIAU6AAMgBCAGOgACIAQgB0E/cUGAf3I6AAEgBCABQRJ2QXByOgAADAELIAQgAToAAAsgACADIAJqNgIIQQALXgEBfwJAAkACQCACIAAoAgAgACgCCCIDa00NACAAIAMgAkEBQQEQk4CAgAAgACgCCCEDDAELIAJFDQELIAJFDQAgACgCBCADaiABIAL8CgAACyAAIAMgAmo2AghBAAuhAQICfwF+I4CAgIAAQSBrIgIkgICAgAACQCABKAIAQX9HDQAgASgCDCEDIAJBADYCHCACQoCAgIAQNwIUIAJBFGpB7IbAgAAgAygCACIDKAIAIAMoAgQQuoCAgAAaIAIgAigCHCIDNgIQIAIgAikCFCIENwMIIAEgAzYCCCABIAQ3AgALIABBqInAgAA2AgQgACABNgIAIAJBIGokgICAgAALhQICAn8BfiOAgICAAEEgayICJICAgIAAAkAgASgCAEF/Rw0AIAEoAgwhAyACQQA2AhggAkKAgICAEDcCECACQRBqQeyGwIAAIAMoAgAiAygCACADKAIEELqAgIAAGiACIAIoAhgiAzYCCCACIAIpAhAiBDcDACABIAM2AgggASAENwIACyABKAIIIQMgAUEANgIIIAEpAgAhBCABQoCAgIAQNwIAIAIgAzYCGCACIAQ3AxAQjICAgAACQEEMQQQQiYCAgAAiAQ0AQQRBDBC2gICAAAALIAEgAigCGDYCCCABIAIpAxA3AgAgAEGoicCAADYCBCAAIAE2AgAgAkEgaiSAgICAAAsJACAAQQA2AgALFAAgAEHshsCAACABIAIQuoCAgAALCQAQm4CAgAAAC8ABAQJ/AkACQCACRQ0AQQAtANmSwIAAIQNBAEEBOgDZksCAAEHgksCAACEEQYCAxIAAQeCSwIAATQ0AIAJBgIDEgABB4JLAgABrSw0AIANB/wFxDQBBgIDEgABB4JLAgABrIQIMAQtBACEEAkAgAkEQdiACQf//A3FBAEdqIgJAACIDQX9HDQBBACECDAELIAJBEHQiAkFwaiACIANBEHQiBEEAIAJrRhshAgsgAEEANgIIIAAgAjYCBCAAIAQ2AgALHAACQCAARQ0AIAAgARC2gICAAAALELeAgIAAAAsNACABIAAQooCAgAAACxcAQfCJwIAAQSNBhIrAgAAQu4CAgAAACxUAIAAgAUEBdEEBciACELuAgIAAAAsUACABIAAoAgAgACgCBBDBgICAAAv0BAEIfyOAgICAAEEQayIEJICAgIAAAkACQAJAIANBAXENACACLQAAIgUNAUEAIQUMAgsgACACIANBAXYgASgCDBGBgICAAICAgIAAIQUMAQsgASgCDCEGQQAhBwNAIAJBAWohCAJAAkACQAJAAkAgBcBBf0oNACAFQf8BcSIJQYABRg0BIAlBwAFHDQMgBCABNgIEIAQgADYCACAEQqCAgIAGNwIIIAMgB0ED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QPsh+T8AAAAALUR0PgAAAICYRvg8AAAAYFHMeDsAAACAgxvwOQAAAEAgJXo4AAAAgCKC4zYAAAAAHfNpNQBB8I7AAAvMAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAP8PAAA=";

// src/wasm.js
var WASM_ABI_VERSION = 1;
function embeddedBytes() {
  const bin = atob(WASM_BASE64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
var DEFAULT_THRESHOLDS = Object.freeze({
  particles: 1024,
  physics: 64,
  worldMatrices: 512,
  skinPalette: Infinity,
  skinVertices: 1024
});
var isView = (a) => ArrayBuffer.isView(a);
var f32len = (a) => isView(a) ? a.length : 0;
function jsParticlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, dt, wind, time) {
  const n2 = Math.min(
    f32len(life),
    f32len(grav),
    f32len(drag),
    f32len(swirl),
    f32len(turb),
    f32len(seed),
    Math.floor(f32len(pos) / 3),
    Math.floor(f32len(vel) / 3),
    Math.floor(f32len(center) / 3)
  );
  const wx = wind?.[0] || 0, wy = wind?.[1] || 0, wz = wind?.[2] || 0;
  const t2 = (time || 0) * 2.1;
  let alive = 0;
  let cachedDrag = NaN, cachedFactor = 1;
  for (let i = 0; i < n2; i++) {
    life[i] -= dt;
    if (!(life[i] > 0)) continue;
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const vx0 = vel[i * 3], vy0 = vel[i * 3 + 1], vz0 = vel[i * 3 + 2];
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz) || !Number.isFinite(vx0) || !Number.isFinite(vy0) || !Number.isFinite(vz0)) continue;
    let d;
    if (drag[i] === cachedDrag) d = cachedFactor;
    else {
      d = drag[i] < 1 ? Math.pow(Math.max(0, drag[i]), dt * 60) : Math.exp(-drag[i] * dt);
      cachedDrag = drag[i];
      cachedFactor = d;
    }
    let vx = vx0 * d + wx * dt;
    let vy = vy0 * d + (grav[i] + wy) * dt;
    let vz = vz0 * d + wz * dt;
    if (swirl[i]) {
      const dx = px - center[i * 3];
      const dz = pz - center[i * 3 + 2];
      vx += -dz * swirl[i] * dt;
      vz += dx * swirl[i] * dt;
    }
    if (turb[i]) {
      const s = seed[i], a = turb[i] * dt;
      vx += Math.sin(py * 1.7 + t2 + s) * a;
      vy += Math.sin(pz * 1.9 + t2 * 1.3 + s * 1.7) * a * 0.6;
      vz += Math.cos(px * 1.5 + t2 * 0.8 + s * 2.3) * a;
    }
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    pos[i * 3] = px + vx * dt;
    pos[i * 3 + 1] = py + vy * dt;
    pos[i * 3 + 2] = pz + vz * dt;
    alive++;
  }
  return alive;
}
function jsPhysicsSpheres(pos, vel, radius, invMass, dt, opts = {}) {
  const n2 = Math.min(
    f32len(radius),
    f32len(invMass),
    Math.floor(f32len(pos) / 3),
    Math.floor(f32len(vel) / 3)
  );
  const g = opts.gravity || [0, -9.81, 0];
  const groundY = Number.isFinite(opts.groundY) ? opts.groundY : 0;
  const rest = Math.min(1, Math.max(0, opts.restitution || 0));
  const keep = 1 - Math.min(1, Math.max(0, opts.friction || 0));
  for (let i = 0; i < n2; i++) {
    if (invMass[i] <= 0) continue;
    vel[i * 3] += g[0] * dt;
    vel[i * 3 + 1] += g[1] * dt;
    vel[i * 3 + 2] += g[2] * dt;
    pos[i * 3] += vel[i * 3] * dt;
    pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
    pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    const floor = groundY + radius[i];
    if (pos[i * 3 + 1] < floor) {
      pos[i * 3 + 1] = floor;
      if (vel[i * 3 + 1] < 0) vel[i * 3 + 1] = -vel[i * 3 + 1] * rest;
      vel[i * 3] *= keep;
      vel[i * 3 + 2] *= keep;
    }
  }
  for (let i = 0; i < n2; i++) {
    for (let j = i + 1; j < n2; j++) {
      const wsum = invMass[i] + invMass[j];
      if (wsum <= 0) continue;
      const dx = pos[j * 3] - pos[i * 3];
      const dy = pos[j * 3 + 1] - pos[i * 3 + 1];
      const dz = pos[j * 3 + 2] - pos[i * 3 + 2];
      const rsum = radius[i] + radius[j];
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq >= rsum * rsum) continue;
      let nx = 1, ny = 0, nz = 0, dist = 0;
      if (distSq > 1e-12) {
        dist = Math.sqrt(distSq);
        nx = dx / dist;
        ny = dy / dist;
        nz = dz / dist;
      }
      const pen = rsum - dist;
      const ci = pen * (invMass[i] / wsum);
      const cj = pen * (invMass[j] / wsum);
      pos[i * 3] -= nx * ci;
      pos[i * 3 + 1] -= ny * ci;
      pos[i * 3 + 2] -= nz * ci;
      pos[j * 3] += nx * cj;
      pos[j * 3 + 1] += ny * cj;
      pos[j * 3 + 2] += nz * cj;
      const vn = (vel[j * 3] - vel[i * 3]) * nx + (vel[j * 3 + 1] - vel[i * 3 + 1]) * ny + (vel[j * 3 + 2] - vel[i * 3 + 2]) * nz;
      if (vn < 0) {
        const impulse = -(1 + rest) * vn / wsum;
        vel[i * 3] -= nx * impulse * invMass[i];
        vel[i * 3 + 1] -= ny * impulse * invMass[i];
        vel[i * 3 + 2] -= nz * impulse * invMass[i];
        vel[j * 3] += nx * impulse * invMass[j];
        vel[j * 3 + 1] += ny * impulse * invMass[j];
        vel[j * 3 + 2] += nz * impulse * invMass[j];
      }
    }
  }
}
function matMulInto(out, oo, a, ao, b, bo) {
  const a0 = a[ao], a1 = a[ao + 1], a2 = a[ao + 2], a3 = a[ao + 3];
  const a4 = a[ao + 4], a5 = a[ao + 5], a6 = a[ao + 6], a7 = a[ao + 7];
  const a8 = a[ao + 8], a9 = a[ao + 9], a10 = a[ao + 10], a11 = a[ao + 11];
  const a12 = a[ao + 12], a13 = a[ao + 13], a14 = a[ao + 14], a15 = a[ao + 15];
  for (let c = 0; c < 4; c++) {
    const b0 = b[bo + c * 4], b1 = b[bo + c * 4 + 1], b2 = b[bo + c * 4 + 2], b3 = b[bo + c * 4 + 3];
    out[oo + c * 4] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3;
    out[oo + c * 4 + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
    out[oo + c * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
    out[oo + c * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
  }
}
var _local = new Float32Array(16);
function fromTRSInto(out, oo, t, to) {
  let x = t[to + 3], y = t[to + 4], z = t[to + 5], w = t[to + 6];
  const ql = Math.sqrt(x * x + y * y + z * z + w * w);
  if (!(ql >= 1e-6)) {
    x = 0;
    y = 0;
    z = 0;
    w = 1;
  } else {
    x /= ql;
    y /= ql;
    z /= ql;
    w /= ql;
  }
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  out[oo] = (1 - (yy + zz)) * t[to + 7];
  out[oo + 1] = (xy + wz) * t[to + 7];
  out[oo + 2] = (xz - wy) * t[to + 7];
  out[oo + 3] = 0;
  out[oo + 4] = (xy - wz) * t[to + 8];
  out[oo + 5] = (1 - (xx + zz)) * t[to + 8];
  out[oo + 6] = (yz + wx) * t[to + 8];
  out[oo + 7] = 0;
  out[oo + 8] = (xz + wy) * t[to + 9];
  out[oo + 9] = (yz - wx) * t[to + 9];
  out[oo + 10] = (1 - (xx + yy)) * t[to + 9];
  out[oo + 11] = 0;
  out[oo + 12] = t[to];
  out[oo + 13] = t[to + 1];
  out[oo + 14] = t[to + 2];
  out[oo + 15] = 1;
}
function jsWorldMatrices(trs, parents, world) {
  const n2 = Math.min(
    Math.floor(f32len(trs) / 10),
    f32len(parents),
    Math.floor(f32len(world) / 16)
  );
  for (let i = 0; i < n2; i++) {
    fromTRSInto(_local, 0, trs, i * 10);
    const p = parents[i];
    if (p >= 0 && p < i) matMulInto(world, i * 16, world, p * 16, _local, 0);
    else world.set(_local, i * 16);
  }
  return n2;
}
function jsSkinPalette(boneWorld, inverseBind, palette) {
  const b = Math.min(
    Math.floor(f32len(boneWorld) / 16),
    Math.floor(f32len(inverseBind) / 16),
    Math.floor(f32len(palette) / 16)
  );
  for (let i = 0; i < b; i++) matMulInto(palette, i * 16, boneWorld, i * 16, inverseBind, i * 16);
  return b;
}
function jsSkinVertices(pos, norm2, indices, weights, palette, outPos, outNorm) {
  const bones = Math.floor(f32len(palette) / 16);
  const v = Math.min(
    Math.floor(f32len(pos) / 3),
    Math.floor(f32len(norm2) / 3),
    Math.floor(f32len(indices) / 4),
    Math.floor(f32len(weights) / 4),
    Math.floor(f32len(outPos) / 3),
    Math.floor(f32len(outNorm) / 3)
  );
  if (bones === 0) return 0;
  for (let i = 0; i < v; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const nx = norm2[i * 3], ny = norm2[i * 3 + 1], nz = norm2[i * 3 + 2];
    const wsum = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3];
    if (!(Math.abs(wsum) > 1e-8)) {
      outPos[i * 3] = px;
      outPos[i * 3 + 1] = py;
      outPos[i * 3 + 2] = pz;
      outNorm[i * 3] = nx;
      outNorm[i * 3 + 1] = ny;
      outNorm[i * 3 + 2] = nz;
      continue;
    }
    let ox = 0, oy = 0, oz = 0, onx = 0, ony = 0, onz = 0;
    for (let k = 0; k < 4; k++) {
      const w = weights[i * 4 + k];
      if (w === 0) continue;
      const bone = Math.min(indices[i * 4 + k] >>> 0, bones - 1);
      const m = bone * 16;
      ox += w * (palette[m] * px + palette[m + 4] * py + palette[m + 8] * pz + palette[m + 12]);
      oy += w * (palette[m + 1] * px + palette[m + 5] * py + palette[m + 9] * pz + palette[m + 13]);
      oz += w * (palette[m + 2] * px + palette[m + 6] * py + palette[m + 10] * pz + palette[m + 14]);
      onx += w * (palette[m] * nx + palette[m + 4] * ny + palette[m + 8] * nz);
      ony += w * (palette[m + 1] * nx + palette[m + 5] * ny + palette[m + 9] * nz);
      onz += w * (palette[m + 2] * nx + palette[m + 6] * ny + palette[m + 10] * nz);
    }
    outPos[i * 3] = ox;
    outPos[i * 3 + 1] = oy;
    outPos[i * 3 + 2] = oz;
    const nl = Math.sqrt(onx * onx + ony * ony + onz * onz);
    if (nl > 1e-8) {
      outNorm[i * 3] = onx / nl;
      outNorm[i * 3 + 1] = ony / nl;
      outNorm[i * 3 + 2] = onz / nl;
    } else {
      outNorm[i * 3] = nx;
      outNorm[i * 3 + 1] = ny;
      outNorm[i * 3 + 2] = nz;
    }
  }
  return v;
}
var jsKernels = Object.freeze({
  particlesStep: jsParticlesStep,
  physicsSpheres: jsPhysicsSpheres,
  worldMatrices: jsWorldMatrices,
  skinPalette: jsSkinPalette,
  skinVertices: jsSkinVertices
});
var VIEW_CTORS = { f32: Float32Array, i32: Int32Array, u32: Uint32Array };
var WasmBuffer = class {
  constructor(core, kind, length) {
    this._core = core;
    this.kind = kind;
    this.length = length;
    this.bytes = length * 4;
    this.ptr = core._exports.four_alloc(this.bytes);
    if (!this.ptr && this.bytes > 0) throw new Error("Four.js WASM: allocation failed");
    this._freed = false;
  }
  /** Fresh view over WASM memory. Re-fetch after any allocation. */
  view() {
    if (this._freed) throw new Error("Four.js WASM: buffer already freed");
    return new VIEW_CTORS[this.kind](this._core._exports.memory.buffer, this.ptr, this.length);
  }
  free() {
    if (this._freed) return;
    this._freed = true;
    this._core._exports.four_free(this.ptr, this.bytes);
    this.ptr = 0;
  }
};
var FourCore = class {
  /**
   * @param {WebAssembly.Instance|null} instance  null => JS-only core
   * @param {object} [opts] { thresholds, force: 'auto'|'wasm'|'js', loadError }
   */
  constructor(instance = null, opts = {}) {
    this._exports = instance?.exports || null;
    this.wasmAvailable = !!this._exports;
    this.backend = this.wasmAvailable ? "wasm" : "js";
    this.loadError = opts.loadError || null;
    this.force = opts.force || "auto";
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...opts.thresholds || {} };
    this.stats = { wasmCalls: 0, jsCalls: 0 };
    this._scratch = /* @__PURE__ */ new Map();
    const self = this;
    this.ptr = Object.freeze({
      particlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, n2, dt, wind, time) {
        self._requireWasm();
        return self._exports.four_particles_step(
          pos.ptr,
          vel.ptr,
          life.ptr,
          grav.ptr,
          drag.ptr,
          swirl.ptr,
          turb.ptr,
          seed.ptr,
          center.ptr,
          n2,
          dt,
          wind?.[0] || 0,
          wind?.[1] || 0,
          wind?.[2] || 0,
          time || 0
        );
      },
      physicsSpheres(pos, vel, radius, invMass, n2, dt, opts2 = {}) {
        self._requireWasm();
        const g = opts2.gravity || [0, -9.81, 0];
        self._exports.four_physics_spheres(
          pos.ptr,
          vel.ptr,
          radius.ptr,
          invMass.ptr,
          n2,
          dt,
          g[0],
          g[1],
          g[2],
          Number.isFinite(opts2.groundY) ? opts2.groundY : 0,
          opts2.restitution || 0,
          opts2.friction || 0
        );
      },
      worldMatrices(trs, parents, world, n2) {
        self._requireWasm();
        self._exports.four_world_matrices(trs.ptr, parents.ptr, world.ptr, n2);
      },
      skinPalette(boneWorld, inverseBind, palette, bones) {
        self._requireWasm();
        self._exports.four_skin_palette(boneWorld.ptr, inverseBind.ptr, palette.ptr, bones);
      },
      skinVertices(pos, norm2, indices, weights, palette, bones, outPos, outNorm, v) {
        self._requireWasm();
        self._exports.four_skin_vertices(
          pos.ptr,
          norm2.ptr,
          indices.ptr,
          weights.ptr,
          palette.ptr,
          bones,
          outPos.ptr,
          outNorm.ptr,
          v
        );
      }
    });
  }
  _requireWasm() {
    if (!this.wasmAvailable) {
      throw new Error(`Four.js WASM: zero-copy path needs the WASM module (${this.loadError || "not loaded"}); use the high-level methods for the JS fallback`);
    }
  }
  _useWasm(kernel, n2) {
    if (!this.wasmAvailable || this.force === "js") return false;
    if (this.force === "wasm") return true;
    return n2 >= this.thresholds[kernel];
  }
  allocF32(length) {
    this._requireWasm();
    return new WasmBuffer(this, "f32", length);
  }
  allocI32(length) {
    this._requireWasm();
    return new WasmBuffer(this, "i32", length);
  }
  allocU32(length) {
    this._requireWasm();
    return new WasmBuffer(this, "u32", length);
  }
  /** Current WASM linear-memory size in bytes (0 on the JS path). */
  get memoryBytes() {
    return this.wasmAvailable ? this._exports.memory.buffer.byteLength : 0;
  }
  // Grow-only scratch slot; returns a byte pointer. Allocate every slot
  // before creating views: allocation may grow (detach) memory.
  _slot(name, bytes) {
    let s = this._scratch.get(name);
    if (!s || s.bytes < bytes) {
      if (s) this._exports.four_free(s.ptr, s.bytes);
      s = { ptr: this._exports.four_alloc(bytes), bytes };
      if (!s.ptr && bytes > 0) throw new Error("Four.js WASM: scratch allocation failed");
      this._scratch.set(name, s);
    }
    return s.ptr;
  }
  _copyIn(ptr, src, length) {
    new src.constructor(this._exports.memory.buffer, ptr, length).set(src.subarray(0, length));
  }
  _copyOut(dst, ptr, length) {
    dst.set(new dst.constructor(this._exports.memory.buffer, ptr, length));
  }
  /** Free scratch buffers. Persistent WasmBuffers are freed by their owner. */
  dispose() {
    if (!this.wasmAvailable) return;
    for (const s of this._scratch.values()) this._exports.four_free(s.ptr, s.bytes);
    this._scratch.clear();
  }
  // ---- high-level kernels: ordinary typed arrays in/out, auto backend ----
  particlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, dt, wind, time) {
    const n2 = Math.min(
      f32len(life),
      f32len(grav),
      f32len(drag),
      f32len(swirl),
      f32len(turb),
      f32len(seed),
      Math.floor(f32len(pos) / 3),
      Math.floor(f32len(vel) / 3),
      Math.floor(f32len(center) / 3)
    );
    if (!this._useWasm("particles", n2)) {
      this.stats.jsCalls++;
      return jsParticlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, dt, wind, time);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot("pPos", n2 * 12), pVel = this._slot("pVel", n2 * 12);
    const pLife = this._slot("pLife", n2 * 4), pGrav = this._slot("pGrav", n2 * 4);
    const pDrag = this._slot("pDrag", n2 * 4), pSwirl = this._slot("pSwirl", n2 * 4);
    const pTurb = this._slot("pTurb", n2 * 4), pSeed = this._slot("pSeed", n2 * 4);
    const pCenter = this._slot("pCenter", n2 * 12);
    this._copyIn(pPos, pos, n2 * 3);
    this._copyIn(pVel, vel, n2 * 3);
    this._copyIn(pLife, life, n2);
    this._copyIn(pGrav, grav, n2);
    this._copyIn(pDrag, drag, n2);
    this._copyIn(pSwirl, swirl, n2);
    this._copyIn(pTurb, turb, n2);
    this._copyIn(pSeed, seed, n2);
    this._copyIn(pCenter, center, n2 * 3);
    const alive = this._exports.four_particles_step(
      pPos,
      pVel,
      pLife,
      pGrav,
      pDrag,
      pSwirl,
      pTurb,
      pSeed,
      pCenter,
      n2,
      dt,
      wind?.[0] || 0,
      wind?.[1] || 0,
      wind?.[2] || 0,
      time || 0
    );
    this._copyOut(pos, pPos, n2 * 3);
    this._copyOut(vel, pVel, n2 * 3);
    this._copyOut(life, pLife, n2);
    return alive;
  }
  physicsSpheres(pos, vel, radius, invMass, dt, opts = {}) {
    const n2 = Math.min(
      f32len(radius),
      f32len(invMass),
      Math.floor(f32len(pos) / 3),
      Math.floor(f32len(vel) / 3)
    );
    if (!this._useWasm("physics", n2)) {
      this.stats.jsCalls++;
      return jsPhysicsSpheres(pos, vel, radius, invMass, dt, opts);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot("bPos", n2 * 12), pVel = this._slot("bVel", n2 * 12);
    const pRad = this._slot("bRad", n2 * 4), pInv = this._slot("bInv", n2 * 4);
    this._copyIn(pPos, pos, n2 * 3);
    this._copyIn(pVel, vel, n2 * 3);
    this._copyIn(pRad, radius, n2);
    this._copyIn(pInv, invMass, n2);
    const g = opts.gravity || [0, -9.81, 0];
    this._exports.four_physics_spheres(
      pPos,
      pVel,
      pRad,
      pInv,
      n2,
      dt,
      g[0],
      g[1],
      g[2],
      Number.isFinite(opts.groundY) ? opts.groundY : 0,
      opts.restitution || 0,
      opts.friction || 0
    );
    this._copyOut(pos, pPos, n2 * 3);
    this._copyOut(vel, pVel, n2 * 3);
  }
  worldMatrices(trs, parents, world) {
    const n2 = Math.min(
      Math.floor(f32len(trs) / 10),
      f32len(parents),
      Math.floor(f32len(world) / 16)
    );
    if (!this._useWasm("worldMatrices", n2)) {
      this.stats.jsCalls++;
      return jsWorldMatrices(trs, parents, world);
    }
    this.stats.wasmCalls++;
    const pTrs = this._slot("wTrs", n2 * 40);
    const pPar = this._slot("wPar", n2 * 4);
    const pWorld = this._slot("wWorld", n2 * 64);
    this._copyIn(pTrs, trs, n2 * 10);
    this._copyIn(pPar, parents, n2);
    this._exports.four_world_matrices(pTrs, pPar, pWorld, n2);
    this._copyOut(world, pWorld, n2 * 16);
    return n2;
  }
  skinPalette(boneWorld, inverseBind, palette) {
    const b = Math.min(
      Math.floor(f32len(boneWorld) / 16),
      Math.floor(f32len(inverseBind) / 16),
      Math.floor(f32len(palette) / 16)
    );
    if (!this._useWasm("skinPalette", b)) {
      this.stats.jsCalls++;
      return jsSkinPalette(boneWorld, inverseBind, palette);
    }
    this.stats.wasmCalls++;
    const pBw = this._slot("sBw", b * 64);
    const pIb = this._slot("sIb", b * 64);
    const pPal = this._slot("sPal", b * 64);
    this._copyIn(pBw, boneWorld, b * 16);
    this._copyIn(pIb, inverseBind, b * 16);
    this._exports.four_skin_palette(pBw, pIb, pPal, b);
    this._copyOut(palette, pPal, b * 16);
    return b;
  }
  skinVertices(pos, norm2, indices, weights, palette, outPos, outNorm) {
    const v = Math.min(
      Math.floor(f32len(pos) / 3),
      Math.floor(f32len(norm2) / 3),
      Math.floor(f32len(indices) / 4),
      Math.floor(f32len(weights) / 4),
      Math.floor(f32len(outPos) / 3),
      Math.floor(f32len(outNorm) / 3)
    );
    const bones = Math.floor(f32len(palette) / 16);
    if (!this._useWasm("skinVertices", v)) {
      this.stats.jsCalls++;
      return jsSkinVertices(pos, norm2, indices, weights, palette, outPos, outNorm);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot("vPos", v * 12), pNorm = this._slot("vNorm", v * 12);
    const pIdx = this._slot("vIdx", v * 16), pW = this._slot("vW", v * 16);
    const pPal = this._slot("vPal", bones * 64);
    const pOutP = this._slot("vOutP", v * 12), pOutN = this._slot("vOutN", v * 12);
    this._copyIn(pPos, pos, v * 3);
    this._copyIn(pNorm, norm2, v * 3);
    this._copyIn(pIdx, indices, v * 4);
    this._copyIn(pW, weights, v * 4);
    this._copyIn(pPal, palette, bones * 16);
    this._exports.four_skin_vertices(pPos, pNorm, pIdx, pW, pPal, bones, pOutP, pOutN, v);
    this._copyOut(outPos, pOutP, v * 3);
    this._copyOut(outNorm, pOutN, v * 3);
    return v;
  }
};
function validateInstance(instance) {
  const e = instance?.exports;
  const required = [
    "memory",
    "four_version",
    "four_alloc",
    "four_free",
    "four_particles_step",
    "four_physics_spheres",
    "four_world_matrices",
    "four_skin_palette",
    "four_skin_vertices"
  ];
  for (const name of required) {
    if (!e || !(name in e)) throw new Error(`Four.js WASM: missing export ${name}`);
  }
  const version = e.four_version();
  if (version !== WASM_ABI_VERSION) {
    throw new Error(`Four.js WASM: ABI version ${version}, expected ${WASM_ABI_VERSION}`);
  }
  return instance;
}
function createJsCore(opts = {}) {
  return new FourCore(null, { ...opts, loadError: opts.loadError || "JS core requested" });
}
async function createCoreFromBytes(source, opts = {}) {
  try {
    if (typeof WebAssembly === "undefined") throw new Error("WebAssembly unavailable");
    const { instance } = source instanceof WebAssembly.Module ? { instance: await WebAssembly.instantiate(source, {}) } : await WebAssembly.instantiate(source, {});
    return new FourCore(validateInstance(instance), opts);
  } catch (err) {
    return createJsCore({ ...opts, loadError: String(err?.message || err) });
  }
}
async function loadWasmCore(source, opts = {}) {
  if (source && typeof source !== "string" && !(source instanceof URL)) {
    return createCoreFromBytes(source, opts);
  }
  if (!source) {
    const embedded = await createCoreFromBytes(embeddedBytes(), opts);
    if (embedded.wasmAvailable) return embedded;
  }
  const urls = source ? [String(source)] : [
    new URL("./four_core.wasm", import.meta.url).href,
    new URL("../rust/four_core.wasm", import.meta.url).href
  ];
  let lastError = "no source";
  for (const url of urls) {
    try {
      if (typeof fetch !== "function") throw new Error("fetch unavailable; pass WASM bytes");
      let instance;
      if (typeof WebAssembly !== "undefined" && WebAssembly.instantiateStreaming) {
        try {
          ({ instance } = await WebAssembly.instantiateStreaming(fetch(url), {}));
        } catch {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
          ({ instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {}));
        }
      } else {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
        ({ instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {}));
      }
      return new FourCore(validateInstance(instance), opts);
    } catch (err) {
      lastError = String(err?.message || err);
    }
  }
  return createJsCore({ ...opts, loadError: lastError });
}

// four-core-stub:guardrails
var guardNamespace = (ns) => ns;
var installGlobals = () => {
};

// four-core-stub:demos
var fail7 = () => {
  throw new Error("Four.js core build excludes demos; import from 'four.js' for the full engine.");
};
var buildDemo = fail7;
var DEMOS = Object.freeze([]);

// src/index.js
var VERSION = "2.0.0";
var RENDER_MODES2 = Object.freeze(["headed", "headless", "hybrid"]);
function create(target, opts = {}) {
  const engine = new Engine(target, opts);
  if (opts.demo && opts.demo !== "none") {
    try {
      buildDemo(engine, opts.demo);
    } catch (err) {
      console.warn(`Four.js: demo "${opts.demo}" failed to build \u2014 ${err?.message || err}`);
    }
  }
  return engine;
}
function createScene() {
  const s = new Scene();
  s.particleSystems = [];
  s.addPrimitive = (name, props = {}) => {
    const gen = Object.hasOwn(GENERATORS, name) ? GENERATORS[name] : GENERATORS.Cube;
    const g = gen();
    return s.add({ name: s.uniqueName(name), geoName: name, mesh: { geo: g, material: material(MAT.standard()) }, ...props });
  };
  return s;
}
var V3_MAX = 1e15;
var v3num = (v) => num(v, 0, -V3_MAX, V3_MAX);
var Vector3 = class _Vector3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = v3num(x);
    this.y = v3num(y);
    this.z = v3num(z);
  }
  set(x, y, z) {
    this.x = v3num(x);
    this.y = v3num(y);
    this.z = v3num(z);
    return this;
  }
  copy(v) {
    this.x = v3num(v?.x);
    this.y = v3num(v?.y);
    this.z = v3num(v?.z);
    return this;
  }
  clone() {
    return new _Vector3(this.x, this.y, this.z);
  }
  add(v) {
    this.x = v3num(this.x + v3num(v?.x));
    this.y = v3num(this.y + v3num(v?.y));
    this.z = v3num(this.z + v3num(v?.z));
    return this;
  }
  sub(v) {
    this.x = v3num(this.x - v3num(v?.x));
    this.y = v3num(this.y - v3num(v?.y));
    this.z = v3num(this.z - v3num(v?.z));
    return this;
  }
  multiplyScalar(s) {
    const k = num(s, 1, -V3_MAX, V3_MAX);
    this.x = v3num(this.x * k);
    this.y = v3num(this.y * k);
    this.z = v3num(this.z * k);
    return this;
  }
  length() {
    return Math.hypot(this.x, this.y, this.z);
  }
  normalize() {
    const l = this.length() || 1;
    return this.multiplyScalar(1 / l);
  }
  toArray() {
    return [this.x, this.y, this.z];
  }
};
var Color = class {
  constructor(c = 16777215) {
    const rgb = colorToRGB(c, [1, 1, 1]);
    this.r = rgb[0];
    this.g = rgb[1];
    this.b = rgb[2];
  }
  set(c) {
    const rgb = colorToRGB(c, [this.r, this.g, this.b]);
    this.r = rgb[0];
    this.g = rgb[1];
    this.b = rgb[2];
    return this;
  }
  toArray() {
    return [this.r, this.g, this.b];
  }
};
var Camera = class {
  constructor(fov = 55, aspect = 1, near = 0.1, far = 800) {
    this.fov = num(fov, 55, 1, 179);
    this.aspect = num(aspect, 1, 0.01, 100);
    this.near = num(near, 0.1, 1e-3, 1e4);
    this.far = Math.max(this.near + 1e-3, num(far, 800, 0.01, 1e7));
    this.pos = new Vector3(0, 2, 10);
    this.target = new Vector3(0, 0, 0);
    this.view = new Float32Array(16);
    this.proj = new Float32Array(16);
    this.updateProjectionMatrix();
    this.lookAt(this.pos, this.target);
  }
  updateProjectionMatrix() {
    m4.perspective(this.proj, this.fov * Math.PI / 180, this.aspect || 1, this.near, this.far);
  }
  lookAt(pos, target) {
    if (pos) this.pos.copy(pos);
    if (target) this.target.copy(target);
    m4.lookAt(this.view, this.pos.toArray(), this.target.toArray(), [0, 1, 0]);
    return this;
  }
};
var PerspectiveCamera = class extends Camera {
};
var OrthographicCamera = class extends Camera {
  constructor(left = -10, right = 10, top = 10, bottom = -10, near = 0.1, far = 800) {
    super(55, 1, near, far);
    this.left = num(left, -10);
    this.right = num(right, 10);
    this.top = num(top, 10);
    this.bottom = num(bottom, -10);
    this.zoom = 1;
    this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    const z = num(this.zoom, 1) || 1;
    m4.ortho(this.proj, this.left / z, this.right / z, this.bottom / z, this.top / z, this.near, this.far);
  }
};
var Mesh = class extends Entity {
  constructor(geometry, mat, opts = {}) {
    super({ geometry, material: mat || material(), ...opts });
  }
};
var Group = class extends Entity {
  constructor(opts = {}) {
    super(opts);
    this.children = [];
  }
  add(child) {
    if (!child || typeof child !== "object") return child;
    child.parent = this.id;
    if (!this.children.includes(child)) this.children.push(child);
    if (this._scene && !this._scene.entities.has(child.id)) this._scene.add(child);
    return child;
  }
  remove(child) {
    this.children = this.children.filter((c) => c !== child);
    if (child && child.parent === this.id) child.parent = null;
    return child;
  }
};
var LightBase = class extends Entity {
  constructor(type, color = 16777215, intensity = 1, opts = {}) {
    super({ light: { type, color, intensity, ...opts }, position: opts.position });
  }
};
var PointLight = class extends LightBase {
  constructor(color, intensity, range) {
    super("point", color, intensity, { range });
  }
};
var SpotLight = class extends LightBase {
  constructor(color, intensity, range) {
    super("spot", color, intensity, { range });
  }
};
var AmbientLight = class extends LightBase {
  constructor(color, intensity) {
    super("ambient", color, intensity);
  }
};
var DirectionalLight = class extends LightBase {
  constructor(color, intensity) {
    super("sun", color, intensity);
  }
};
var HemisphereLight = class extends LightBase {
  constructor(color, intensity) {
    super("hemisphere", color, intensity);
  }
};
var Fog = class {
  constructor(color = 8952234, density = 0.01) {
    const rgb = colorToRGB(color, [0.5, 0.55, 0.6]);
    this.color = rgb;
    this.density = num(density, 0.01, 0, 1);
  }
};
var Clock = class {
  constructor() {
    this.t = 0;
    this.last = null;
  }
  getDelta() {
    const now = performance.now() / 1e3;
    if (this.last == null) {
      this.last = now;
      return 0;
    }
    const d = Math.max(0, now - this.last);
    this.last = now;
    this.t += d;
    return Math.min(d, 0.1);
  }
  getElapsedTime() {
    return this.t;
  }
};
var modifiers = Object.freeze(Object.fromEntries(
  ["subdivision", "mirror", "array", "solidify", "bevel", "decimate", "smoothNormals", "weightedNormals"].map((type) => [type, (opts = {}) => {
    const o = opts && typeof opts === "object" ? opts : {};
    return { type, ...o, enabled: o.enabled !== false };
  }])
));
var ModifierStack = class {
  constructor(target) {
    this.target = target || null;
    this.stack = [];
  }
  add(descriptor) {
    if (descriptor && typeof descriptor === "object" && descriptor.type) this.stack.push(descriptor);
    else console.warn("Four.js ModifierStack.add: expected modifiers.<type>(opts) descriptor.");
    return this;
  }
  setEnabled(type, enabled = true) {
    for (const d of this.stack) if (d.type === type) d.enabled = !!enabled;
    return this;
  }
  /** Bake enabled modifiers into the target entity geometry; returns geometry. */
  apply() {
    const entity = this.target;
    const geo2 = entity?.mesh?.geo || entity?.geometry || entity;
    if (!geo2 || !geo2.positions) {
      console.warn("Four.js ModifierStack.apply: target has no geometry.");
      return geo2 || null;
    }
    const out = applyModifiers(geo2, this.stack.filter((d) => d.enabled !== false));
    if (entity?.mesh) entity.mesh.geo = out;
    else if (entity && entity.geometry) entity.geometry = out;
    if (entity && typeof entity === "object") entity._dirty = true;
    return out;
  }
};
var seededRandom = createRNG;
function scatter(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const count = Math.max(0, Math.min(1e5, Math.round(num(o.count, 100))));
  const area = Array.isArray(o.area) ? o.area : [20, 20];
  const areaX = num(area[0], 20) || 20;
  const areaZ = num(area[1] ?? area[0], 20) || 20;
  const minDistance = Math.max(0, num(o.minDistance, 0));
  const rng = createRNG(o.seed ?? 1);
  const points = [];
  const cell = minDistance > 0 ? minDistance : 1;
  const grid = /* @__PURE__ */ new Map();
  const tooClose = (p) => {
    const cx = Math.floor(p[0] / cell), cz = Math.floor(p[2] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of grid.get(`${cx + dx},${cz + dz}`) || []) {
        if (Math.hypot(q[0] - p[0], q[2] - p[2]) < minDistance) return true;
      }
    }
    return false;
  };
  let guard = count * 40 + 100;
  while (points.length < count && guard-- > 0) {
    const p = [(rng() - 0.5) * areaX, num(o.y, 0), (rng() - 0.5) * areaZ];
    if (minDistance && tooClose(p)) continue;
    points.push(p);
    if (minDistance) {
      const key = `${Math.floor(p[0] / cell)},${Math.floor(p[2] / cell)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    }
  }
  const scaleRange = Array.isArray(o.scale) ? o.scale : typeof o.scale === "number" ? [o.scale, o.scale] : [1, 1];
  return instanceTransforms(points.map((position) => ({ position, normal: [0, 1, 0] })), {
    seed: (o.seed ?? 1) + 7919,
    scaleRange,
    rotationY: o.rotationY !== false
  });
}
function createInstances(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const base = o.geometry || (Object.hasOwn(GENERATORS, o.geoName) ? GENERATORS[o.geoName]() : GENERATORS.Cone());
  let transforms = Array.isArray(o.transforms) ? o.transforms : [];
  const baseVerts = base?.positions ? base.positions.length / 3 : 0;
  if (baseVerts > 0 && transforms.length * baseVerts > 2e6) {
    console.warn("Four.js createInstances: truncating transforms to stay under 2M vertices.");
    transforms = transforms.slice(0, Math.max(1, Math.floor(2e6 / baseVerts)));
  }
  const merged = transforms.length ? mergeGeometries(transforms.map((t) => transformGeometry(base, t))) : base;
  return new Entity({
    name: o.name || "Instances",
    mesh: {
      geo: merged,
      material: material(o.material && typeof o.material === "object" ? o.material : {})
    },
    position: o.position
  });
}
function noiseTexture(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const spec = { type: "noise", scale: num(o.scale, 4), detail: num(o.detail, 4), seed: num(o.seed, 0), strength: num(o.strength, 1) };
  return { spec, fac: { __procNode: spec, output: "fac" }, color: { __procNode: spec, output: "color" } };
}
function voronoiTexture(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const spec = { type: "voronoi", scale: num(o.scale, 6), detail: num(o.detail, 0), seed: num(o.seed, 0), strength: num(o.strength, 1) };
  return { spec, distance: { __procNode: spec, output: "distance" }, fac: { __procNode: spec, output: "fac" }, color: { __procNode: spec, output: "color" } };
}
function colorRamp(opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const stops = Array.isArray(o.stops) && o.stops.length ? o.stops : [[0, "#222222"], [1, "#dddddd"]];
  const node = { __ramp: true, input: o.input || null, stops };
  return { ...node, color: node, fac: node };
}
var principledMaterial = (opts = {}) => {
  const o = { ...opts && typeof opts === "object" ? opts : {} };
  const ramp = o.baseColor?.__ramp ? o.baseColor : null;
  const unwrap = (n2) => n2?.__procNode || n2?.fac?.__procNode || n2?.color?.__procNode || null;
  const procNode = unwrap(ramp?.input) || unwrap(o.roughnessMap) || unwrap(o.baseColor);
  if (procNode && !o.procedural) {
    o.procedural = { ...procNode };
    if (ramp && Array.isArray(ramp.stops) && ramp.stops.length) {
      const stopColor = (stop) => Array.isArray(stop) ? stop[1] : stop;
      o.procedural.colors = [stopColor(ramp.stops[0]), stopColor(ramp.stops[ramp.stops.length - 1])];
    }
  }
  if (ramp) delete o.baseColor;
  delete o.roughnessMap;
  return principled(o);
};
var Collection2 = class {
  constructor(name = "Collection") {
    this.isCollection = true;
    this.name = String(name);
    this.visible = true;
    this._pendingMembers = [];
    this._adopted = null;
  }
  add(entity) {
    if (this._adopted) return this._adopted.add(entity);
    if (entity && !this._pendingMembers.includes(entity)) this._pendingMembers.push(entity);
    return entity;
  }
  remove(entity) {
    if (this._adopted) return this._adopted.remove(entity);
    this._pendingMembers = this._pendingMembers.filter((m) => m !== entity);
    return true;
  }
  entities() {
    return this._adopted ? this._adopted.entities() : [...this._pendingMembers];
  }
  setVisible(v) {
    this.visible = !!v;
    if (this._adopted) return this._adopted.setVisible(v);
    for (const e of this._pendingMembers) if (e) e.visible = this.visible;
    return this;
  }
  show() {
    return this.setVisible(true);
  }
  hide() {
    return this.setVisible(false);
  }
};
var constraints = Object.freeze(Object.fromEntries(
  CONSTRAINT_TYPES.map((type) => [type, (opts = {}) => {
    const o = opts && typeof opts === "object" ? opts : {};
    return { type, ...o, ...o.trackAxis ? { axis: o.trackAxis } : {} };
  }])
));
function updateConstraints(scene, dt = 0) {
  if (!scene || typeof scene.evaluate !== "function") return scene;
  const t = (Number.isFinite(scene.time) ? scene.time : 0) + (Number.isFinite(dt) ? dt : 0);
  scene.evaluate(t);
  return scene;
}
function createFighter2(engineOrOpts, maybeOpts) {
  const engine = engineOrOpts && typeof engineOrOpts === "object" && (engineOrOpts.scene || engineOrOpts.spawn) ? engineOrOpts : null;
  const opts = engine ? maybeOpts || {} : engineOrOpts || {};
  const built = createFighter(opts);
  if (!engine) return built;
  const animator = new Animator(built.rig, createFightClips());
  const position = Array.isArray(opts.position) ? opts.position : [0, 0, 0];
  const entities = built.parts.map((part) => {
    const e = engine.spawn ? engine.spawn({ geo: part.geometry, material: part.material, position, name: opts.name || "Fighter", lod: false }) : engine.scene.add({ name: opts.name || "Fighter", position, mesh: { geo: part.geometry, material: part.material } });
    e.rig = built.rig;
    e.animator = animator;
    return e;
  });
  if (typeof engine.addAnimator === "function") engine.addAnimator(animator, entities[0]);
  const fighter = {
    id: opts.name || void 0,
    name: opts.name || "Fighter",
    entity: entities[0] || null,
    entities,
    rig: built.rig,
    animator,
    hp: Number.isFinite(opts.hp) ? opts.hp : 100,
    team: opts.team,
    body: null,
    geometry: built.geometry,
    material: built.material,
    parts: built.parts,
    play(name, playOpts) {
      return animator.play(name, playOpts);
    }
  };
  animator.play("idle", { loop: true });
  return fighter;
}
var BoxGeometry = (w = 1, h = 1, d = 1) => cube(w, h, d);
var CubeGeometry = BoxGeometry;
var SphereGeometry = (r = 0.5, seg = 24, rings = 16) => uvSphere(r, seg, rings);
var PlaneGeometry = (w = 1, h = 1, s = 1) => plane(w, h, s);
var CylinderGeometry = (r = 0.5, h = 1, seg = 24) => cylinder(r, h, seg);
var ConeGeometry = (r = 0.5, h = 1, seg = 24) => cone(r, h, seg);
var TorusGeometry = (R = 0.5, r = 0.18) => torus(R, r);
var TorusKnotGeometry = (R = 0.42, r = 0.13) => torusKnot(R, r);
var IcosahedronGeometry = (r = 0.5, sub = 2) => icosphere(r, sub);
var IcosphereGeometry = IcosahedronGeometry;
var MeshStandardMaterial = Material;
var MeshPhysicalMaterial = Material;
var MeshBasicMaterial = Material;
var BASE = {
  VERSION,
  RENDER_MODES: RENDER_MODES2,
  create,
  createScene,
  DEMOS,
  buildDemo,
  Engine,
  PRESETS,
  POST_KEYS,
  detectGPU,
  Renderer,
  Scene,
  Entity,
  makeEntity,
  Collection: Collection2,
  SceneCollection: Collection,
  Constraints,
  constraints,
  CONSTRAINT_TYPES,
  KeyframeTrack,
  Driver,
  updateConstraints,
  Material,
  material,
  MAT,
  Texture,
  fallbackTexture,
  principled,
  principledMaterial,
  noiseTexture,
  voronoiTexture,
  colorRamp,
  normalizeProcedural,
  materialUsesExtended,
  PROC_TYPES,
  PhysicsWorld,
  Body,
  RigidBody: Body,
  Physics,
  CharacterController,
  canCollide,
  Rig,
  Bone,
  normalizeSkinWeights,
  HUMANOID_BONES,
  Animator,
  AnimationClip,
  createFightClips,
  CombatSystem,
  ImpactFX,
  attachFighterBoxes,
  setHitboxActive,
  setBoxActive,
  sphereHit,
  shapesOverlap,
  parseGLB,
  loadGLB,
  exportGLB,
  bindGLBTextures,
  SceneEditor,
  decodePNG,
  encodePNG,
  decodeImageBytes,
  cascadeSplits,
  buildIrradiance,
  buildBrdfLut,
  createFighter: createFighter2,
  Modifiers,
  modifiers,
  ModifierStack,
  applyModifiers,
  Procedural,
  createRNG,
  seededRandom,
  scatter,
  createInstances,
  scatterOnSurface,
  scatterInVolume,
  scatterInBox,
  instanceTransforms,
  radialArray,
  gridArray,
  mergeGeometries,
  transformGeometry,
  ParticleSystem,
  AudioEngine,
  HUD,
  loadWasmCore,
  createCoreFromBytes,
  createJsCore,
  FourCore,
  WasmBuffer,
  jsKernels,
  DEFAULT_THRESHOLDS,
  WASM_ABI_VERSION,
  math: math_exports,
  geo: geometry_exports,
  quat,
  GENERATORS,
  withFlatNormals,
  Vector3,
  Color,
  Camera,
  PerspectiveCamera,
  OrthographicCamera,
  Mesh,
  Group,
  PointLight,
  SpotLight,
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  Fog,
  Clock,
  BoxGeometry,
  CubeGeometry,
  SphereGeometry,
  PlaneGeometry,
  CylinderGeometry,
  ConeGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  IcosahedronGeometry,
  IcosphereGeometry,
  // three.js names that map to the same class
  MeshStandardMaterial: Material,
  MeshPhysicalMaterial: Material,
  MeshBasicMaterial: Material
};
var FOUR = guardNamespace(BASE);
installGlobals(FOUR);
var index_default = create;
export {
  AmbientLight,
  AnimationClip,
  Animator,
  AudioEngine,
  Body,
  Bone,
  BoxGeometry,
  CONSTRAINT_TYPES,
  Camera,
  CharacterController,
  Clock,
  Collection2 as Collection,
  Color,
  CombatSystem,
  ConeGeometry,
  Constraints,
  CubeGeometry,
  CylinderGeometry,
  DEFAULT_THRESHOLDS,
  DEMOS,
  DirectionalLight,
  Driver,
  Engine,
  Entity,
  FOUR,
  Fog,
  FourCore,
  GENERATORS,
  Group,
  HUD,
  HUMANOID_BONES,
  HemisphereLight,
  IcosahedronGeometry,
  IcosphereGeometry,
  ImpactFX,
  KeyframeTrack,
  MAT,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ModifierStack,
  Modifiers,
  OrthographicCamera,
  POST_KEYS,
  PRESETS,
  PROC_TYPES,
  ParticleSystem,
  PerspectiveCamera,
  Physics,
  PhysicsWorld,
  PlaneGeometry,
  PointLight,
  Procedural,
  RENDER_MODES2 as RENDER_MODES,
  Renderer,
  Rig,
  Body as RigidBody,
  Scene,
  Collection as SceneCollection,
  SceneEditor,
  SphereGeometry,
  SpotLight,
  Texture,
  TorusGeometry,
  TorusKnotGeometry,
  VERSION,
  Vector3,
  WASM_ABI_VERSION,
  WasmBuffer,
  applyModifiers,
  attachFighterBoxes,
  bindGLBTextures,
  buildBrdfLut,
  buildDemo,
  buildIrradiance,
  canCollide,
  cascadeSplits,
  colorRamp,
  constraints,
  create,
  createCoreFromBytes,
  createFightClips,
  createFighter2 as createFighter,
  createInstances,
  createJsCore,
  createRNG,
  createScene,
  decodeImageBytes,
  decodePNG,
  index_default as default,
  detectGPU,
  encodePNG,
  exportGLB,
  fallbackTexture,
  geometry_exports as geo,
  gridArray,
  instanceTransforms,
  jsKernels,
  loadGLB,
  loadWasmCore,
  makeEntity,
  material,
  materialUsesExtended,
  math_exports as math,
  mergeGeometries,
  modifiers,
  noiseTexture,
  normalizeProcedural,
  normalizeSkinWeights,
  parseGLB,
  principled,
  principledMaterial,
  quat,
  radialArray,
  scatter,
  scatterInBox,
  scatterInVolume,
  scatterOnSurface,
  seededRandom,
  setBoxActive,
  setHitboxActive,
  shapesOverlap,
  sphereHit,
  transformGeometry,
  updateConstraints,
  voronoiTexture,
  withFlatNormals
};
