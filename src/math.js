// Four.js — math core. Column-major 4x4 matrices, vectors, quaternions, and the
// sanitizer every public entry point funnels through so NaN / Infinity / null can
// never reach the GPU. Zero dependencies.

export const EPS = 1e-6;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a || EPS), 0, 1); return t * t * (3 - 2 * t); };

/** Coerce anything into a finite number. Falls back to `def`. */
export function num(v, def = 0, min = -Infinity, max = Infinity) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  if (!Number.isFinite(n)) return def;
  return clamp(n, min, max);
}

/** Coerce anything into a finite 3-component array. */
export function vec3(v, def = [0, 0, 0], min = -Infinity, max = Infinity) {
  if (v && typeof v === 'object' && 'x' in v) v = [v.x, v.y, v.z];
  if (!v || typeof v[Symbol.iterator] !== 'function') return [...def];
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const n = typeof v[i] === 'number' ? v[i] : parseFloat(v[i]);
    out[i] = Number.isFinite(n) ? clamp(n, min, max) : def[i];
  }
  return out;
}

export function quatNorm(q, def = [0, 0, 0, 1]) {
  const v = vec3(q, def);
  const w = typeof q?.[3] === 'number' && Number.isFinite(q[3]) ? q[3] : def[3];
  const l = Math.hypot(v[0], v[1], v[2], w);
  if (l < EPS) return [...def];
  return [v[0] / l, v[1] / l, v[2] / l, w / l];
}

export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
};

export const M4 = () => new Float32Array(16);

export const m4 = {
  identity(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  copy(o, a) { o.set(a); return o; },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  },
  fromTRS(o, t, r, s) {
    const [x, y, z, w] = r, x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    o[0] = (1 - (yy + zz)) * s[0]; o[1] = (xy + wz) * s[0]; o[2] = (xz - wy) * s[0]; o[3] = 0;
    o[4] = (xy - wz) * s[1]; o[5] = (1 - (xx + zz)) * s[1]; o[6] = (yz + wx) * s[1]; o[7] = 0;
    o[8] = (xz + wy) * s[2]; o[9] = (yz - wx) * s[2]; o[10] = (1 - (xx + yy)) * s[2]; o[11] = 0;
    o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1;
    return o;
  },
  perspective(o, fovY, aspect, near, far) {
    // Guard: aspect 0 / NaN and near >= far are the classic black-screen traps.
    const a = Number.isFinite(aspect) && aspect > 0.001 ? Math.min(aspect, 100) : 1;
    const n = Number.isFinite(near) && near > 0 ? near : 0.1;
    const f = Number.isFinite(far) && far > n + EPS ? far : n + 1000;
    const fovy = Number.isFinite(fovY) ? clamp(fovY, 0.05, Math.PI - 0.05) : Math.PI / 3;
    const t = 1 / Math.tan(fovy / 2);
    o.fill(0);
    o[0] = t / a; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
    return o;
  },
  ortho(o, l, r, b, t, n, f) {
    const lr = 1 / ((r - l) || 1), bt = 1 / ((t - b) || 1), nf = 1 / ((f - n) || 1);
    o.fill(0);
    o[0] = 2 * lr; o[5] = 2 * bt; o[10] = -2 * nf;
    o[12] = -(r + l) * lr; o[13] = -(t + b) * bt; o[14] = -(f + n) * nf; o[15] = 1;
    return o;
  },
  lookAt(o, eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    o[15] = 1;
    return o;
  },
  invert(o, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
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
  transpose(o, a) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[j * 4 + i];
    return o;
  },
  transformPoint(m, p) {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    return [
      (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
    ];
  },
  transformDir(m, p) {
    const x = p[0], y = p[1], z = p[2];
    return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
  },
};

export const quat = {
  identity: () => [0, 0, 0, 1],
  fromAxisAngle(axis, rad) {
    const a = v3.norm(vec3(axis, [0, 1, 0]));
    const s = Math.sin(rad / 2);
    return [a[0] * s, a[1] * s, a[2] * s, Math.cos(rad / 2)];
  },
  fromEulerDeg(e) {
    const d = Math.PI / 180;
    const x = num(e?.[0]) * d * 0.5, y = num(e?.[1]) * d * 0.5, z = num(e?.[2]) * d * 0.5;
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
    const sinp = 2 * (w * y - z * x);
    const pitch = Math.abs(sinp) >= 0.999999 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    return [
      Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * 180 / Math.PI,
      pitch * 180 / Math.PI,
      Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * 180 / Math.PI,
    ];
  },
  mul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ];
  },
  slerp(a, b, t) {
    let bx = b[0], by = b[1], bz = b[2], bw = b[3];
    let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
    if (cos < 0) { cos = -cos; bx = -bx; by = -by; bz = -bz; bw = -bw; }
    if (cos > 0.9995) return quatNorm([lerp(a[0], bx, t), lerp(a[1], by, t), lerp(a[2], bz, t), lerp(a[3], bw, t)]);
    const th = Math.acos(cos), s = Math.sin(th);
    const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
  },
};

/** Gribb-Hartmann frustum planes from a column-major view-projection matrix. */
export function frustumPlanes(vp) {
  const p = [];
  for (let i = 0; i < 3; i++) {
    p.push([vp[3] + vp[i], vp[7] + vp[4 + i], vp[11] + vp[8 + i], vp[15] + vp[12 + i]]);
    p.push([vp[3] - vp[i], vp[7] - vp[4 + i], vp[11] - vp[8 + i], vp[15] - vp[12 + i]]);
  }
  return p;
}

export function aabbInFrustum(planes, lo, hi) {
  for (const pl of planes) {
    const x = pl[0] > 0 ? hi[0] : lo[0];
    const y = pl[1] > 0 ? hi[1] : lo[1];
    const z = pl[2] > 0 ? hi[2] : lo[2];
    if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < 0) return false;
  }
  return true;
}

/** Ray vs AABB. Returns entry distance or null. */
export function rayAABB(o, d, lo, hi) {
  let tmin = -Infinity, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return null;
    } else {
      let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : tmax;
}

export function screenRay(invVP, nx, ny) {
  const near = m4.transformPoint(invVP, [nx, ny, 0.999]);
  const far = m4.transformPoint(invVP, [nx, ny, 0.9999]);
  const d = v3.norm(v3.sub(far, near));
  return { origin: near, dir: d };
}

/** Parse "#rrggbb" / "#rgb" / css names-ish into a 0..1 RGB triple. */
export function colorToRGB(c, def = [0.8, 0.8, 0.8]) {
  if (Array.isArray(c)) {
    const out = [num(c[0], def[0], 0, 1), num(c[1], def[1], 0, 1), num(c[2], def[2], 0, 1)];
    return out;
  }
  if (typeof c === 'number' && Number.isFinite(c)) return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  if (typeof c === 'string') {
    let s = c.trim().replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (/^[0-9a-f]{6}$/i.test(s)) {
      return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255];
    }
    const named = { white: [1, 1, 1], black: [0, 0, 0], red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1], cyan: [0, 1, 1], magenta: [1, 0, 1], yellow: [1, 1, 0], orange: [1, 0.5, 0] };
    if (named[s.toLowerCase()]) return [...named[s.toLowerCase()]];
  }
  return [...def];
}
