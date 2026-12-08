/* Four.js v2.0.0 — MIT License — https://github.com/NinjaSin150/Four.js */
var Four = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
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
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/math.js
  var math_exports = {};
  __export(math_exports, {
    EPS: () => EPS,
    M4: () => M4,
    aabbInFrustum: () => aabbInFrustum,
    clamp: () => clamp,
    colorToRGB: () => colorToRGB,
    frustumPlanes: () => frustumPlanes,
    lerp: () => lerp,
    m4: () => m4,
    num: () => num2,
    quat: () => quat,
    quatNorm: () => quatNorm,
    rayAABB: () => rayAABB,
    screenRay: () => screenRay,
    smoothstep: () => smoothstep,
    v3: () => v3,
    vec3: () => vec3
  });
  function num2(v, def = 0, min = -Infinity, max = Infinity) {
    const n2 = typeof v === "number" ? v : parseFloat(v);
    if (!Number.isFinite(n2)) return def;
    return clamp(n2, min, max);
  }
  function vec3(v, def = [0, 0, 0], min = -Infinity, max = Infinity) {
    if (v && typeof v === "object" && "x" in v) v = [v.x, v.y, v.z];
    if (!v || typeof v[Symbol.iterator] !== "function") return [...def];
    const out = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const n2 = typeof v[i] === "number" ? v[i] : parseFloat(v[i]);
      out[i] = Number.isFinite(n2) ? clamp(n2, min, max) : def[i];
    }
    return out;
  }
  function quatNorm(q, def = [0, 0, 0, 1]) {
    const v = vec3(q, def);
    const w = typeof q?.[3] === "number" && Number.isFinite(q[3]) ? q[3] : def[3];
    const l = Math.hypot(v[0], v[1], v[2], w);
    if (l < EPS) return [...def];
    return [v[0] / l, v[1] / l, v[2] / l, w / l];
  }
  function frustumPlanes(vp) {
    const p = [];
    for (let i = 0; i < 3; i++) {
      p.push([vp[3] + vp[i], vp[7] + vp[4 + i], vp[11] + vp[8 + i], vp[15] + vp[12 + i]]);
      p.push([vp[3] - vp[i], vp[7] - vp[4 + i], vp[11] - vp[8 + i], vp[15] - vp[12 + i]]);
    }
    return p;
  }
  function aabbInFrustum(planes, lo, hi) {
    for (const pl of planes) {
      const x = pl[0] > 0 ? hi[0] : lo[0];
      const y = pl[1] > 0 ? hi[1] : lo[1];
      const z = pl[2] > 0 ? hi[2] : lo[2];
      if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < 0) return false;
    }
    return true;
  }
  function rayAABB(o, d, lo, hi) {
    let tmin = -Infinity, tmax = Infinity;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < lo[i] || o[i] > hi[i]) return null;
      } else {
        let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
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
    const near = m4.transformPoint(invVP, [nx, ny, 0.999]);
    const far = m4.transformPoint(invVP, [nx, ny, 0.9999]);
    const d = v3.norm(v3.sub(far, near));
    return { origin: near, dir: d };
  }
  function colorToRGB(c, def = [0.8, 0.8, 0.8]) {
    if (Array.isArray(c)) {
      const out = [num2(c[0], def[0], 0, 1), num2(c[1], def[1], 0, 1), num2(c[2], def[2], 0, 1)];
      return out;
    }
    if (typeof c === "number" && Number.isFinite(c)) return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
    if (typeof c === "string") {
      let s = c.trim().replace("#", "");
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      if (/^[0-9a-f]{6}$/i.test(s)) {
        return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255];
      }
      const named = { white: [1, 1, 1], black: [0, 0, 0], red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1], cyan: [0, 1, 1], magenta: [1, 0, 1], yellow: [1, 1, 0], orange: [1, 0.5, 0] };
      if (named[s.toLowerCase()]) return [...named[s.toLowerCase()]];
    }
    return [...def];
  }
  var EPS, clamp, lerp, smoothstep, v3, M4, m4, quat;
  var init_math = __esm({
    "src/math.js"() {
      EPS = 1e-6;
      clamp = (v, a, b) => v < a ? a : v > b ? b : v;
      lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
      smoothstep = (a, b, x) => {
        const t = clamp((x - a) / (b - a || EPS), 0, 1);
        return t * t * (3 - 2 * t);
      };
      v3 = {
        add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
        sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
        dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        len: (a) => Math.hypot(a[0], a[1], a[2]),
        norm: (a) => {
          const l = Math.hypot(a[0], a[1], a[2]) || 1;
          return [a[0] / l, a[1] / l, a[2] / l];
        },
        lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
        dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      };
      M4 = () => new Float32Array(16);
      m4 = {
        identity(o) {
          o.fill(0);
          o[0] = o[5] = o[10] = o[15] = 1;
          return o;
        },
        copy(o, a) {
          o.set(a);
          return o;
        },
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
          o[0] = (1 - (yy + zz)) * s[0];
          o[1] = (xy + wz) * s[0];
          o[2] = (xz - wy) * s[0];
          o[3] = 0;
          o[4] = (xy - wz) * s[1];
          o[5] = (1 - (xx + zz)) * s[1];
          o[6] = (yz + wx) * s[1];
          o[7] = 0;
          o[8] = (xz + wy) * s[2];
          o[9] = (yz - wx) * s[2];
          o[10] = (1 - (xx + yy)) * s[2];
          o[11] = 0;
          o[12] = t[0];
          o[13] = t[1];
          o[14] = t[2];
          o[15] = 1;
          return o;
        },
        perspective(o, fovY, aspect, near, far) {
          const a = Number.isFinite(aspect) && aspect > 1e-3 ? Math.min(aspect, 100) : 1;
          const n2 = Number.isFinite(near) && near > 0 ? near : 0.1;
          const f = Number.isFinite(far) && far > n2 + EPS ? far : n2 + 1e3;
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
          const lr = 1 / (r - l || 1), bt = 1 / (t - b || 1), nf = 1 / (f - n2 || 1);
          o.fill(0);
          o[0] = 2 * lr;
          o[5] = 2 * bt;
          o[10] = -2 * nf;
          o[12] = -(r + l) * lr;
          o[13] = -(t + b) * bt;
          o[14] = -(f + n2) * nf;
          o[15] = 1;
          return o;
        },
        lookAt(o, eye, center, up) {
          let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
          let zl = Math.hypot(zx, zy, zz) || 1;
          zx /= zl;
          zy /= zl;
          zz /= zl;
          let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
          let xl = Math.hypot(xx, xy, xz) || 1;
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
            (m[2] * x + m[6] * y + m[10] * z + m[14]) / w
          ];
        },
        transformDir(m, p) {
          const x = p[0], y = p[1], z = p[2];
          return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
        }
      };
      quat = {
        identity: () => [0, 0, 0, 1],
        fromAxisAngle(axis, rad) {
          const a = v3.norm(vec3(axis, [0, 1, 0]));
          const s = Math.sin(rad / 2);
          return [a[0] * s, a[1] * s, a[2] * s, Math.cos(rad / 2)];
        },
        fromEulerDeg(e) {
          const d = Math.PI / 180;
          const x = num2(e?.[0]) * d * 0.5, y = num2(e?.[1]) * d * 0.5, z = num2(e?.[2]) * d * 0.5;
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
          const sinp = 2 * (w * y - z * x);
          const pitch = Math.abs(sinp) >= 0.999999 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
          return [
            Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * 180 / Math.PI,
            pitch * 180 / Math.PI,
            Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * 180 / Math.PI
          ];
        },
        mul(a, b) {
          return [
            a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
            a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
            a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
          ];
        },
        slerp(a, b, t) {
          let bx = b[0], by = b[1], bz = b[2], bw = b[3];
          let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
          if (cos < 0) {
            cos = -cos;
            bx = -bx;
            by = -by;
            bz = -bz;
            bw = -bw;
          }
          if (cos > 0.9995) return quatNorm([lerp(a[0], bx, t), lerp(a[1], by, t), lerp(a[2], bz, t), lerp(a[3], bw, t)]);
          const th = Math.acos(cos), s = Math.sin(th);
          const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
          return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
        }
      };
    }
  });

  // src/geometry.js
  var geometry_exports = {};
  __export(geometry_exports, {
    GENERATORS: () => GENERATORS,
    MAX_SKIN_BONES: () => MAX_SKIN_BONES,
    buildLods: () => buildLods,
    capsule: () => capsule,
    cone: () => cone,
    cube: () => cube,
    cylinder: () => cylinder,
    decimate: () => decimate,
    edgesFromIndices: () => edgesFromIndices,
    hasSkin: () => hasSkin,
    icosphere: () => icosphere,
    mergeGeos: () => mergeGeos,
    pickLod: () => pickLod,
    plane: () => plane,
    skinGeometry: () => skinGeometry,
    torus: () => torus,
    torusKnot: () => torusKnot,
    transformGeo: () => transformGeo,
    uvSphere: () => uvSphere
  });
  function hasSkin(g) {
    if (!g || !g.positions) return false;
    const need = g.positions.length / 3 * 4;
    return !!g.skinIndices && !!g.skinWeights && g.skinIndices.length >= need && g.skinWeights.length >= need;
  }
  function geo(positions, normals, uvs, indices, skin = null) {
    const pos = new Float32Array(positions);
    const nor = new Float32Array(normals);
    const uv = new Float32Array(uvs);
    const idx = pos.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (z < z0) z0 = z;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      if (z > z1) z1 = z;
    }
    const out = { positions: pos, normals: nor, uvs: uv, indices: idx, aabb: [[x0, y0, z0], [x1, y1, z1]], lods: null };
    if (skin && hasSkin({ positions: pos, skinIndices: skin.skinIndices, skinWeights: skin.skinWeights })) {
      const need = pos.length / 3 * 4;
      out.skinIndices = Uint16Array.from({ length: need }, (_, i) => Math.min(MAX_SKIN_BONES - 1, Math.max(0, Math.round(skin.skinIndices[i]) || 0)));
      out.skinWeights = Float32Array.from({ length: need }, (_, i) => {
        const w = skin.skinWeights[i];
        return Number.isFinite(w) && w > 0 ? w : 0;
      });
    }
    return out;
  }
  function skinGeometry(g, skinIndices, skinWeights) {
    if (!g || !g.positions) throw new TypeError("skinGeometry: geometry with positions is required");
    const vCount = g.positions.length / 3;
    const need = vCount * 4;
    const idx = new Uint16Array(need);
    const wgt = new Float32Array(need);
    const si = skinIndices || [], sw = skinWeights || [];
    for (let i = 0; i < need; i++) {
      const b = i < si.length ? Math.round(si[i]) : 0;
      idx[i] = Number.isFinite(b) ? Math.min(MAX_SKIN_BONES - 1, Math.max(0, b)) : 0;
      const w = i < sw.length ? sw[i] : 0;
      wgt[i] = Number.isFinite(w) && w > 0 ? w : 0;
    }
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const sum = wgt[o] + wgt[o + 1] + wgt[o + 2] + wgt[o + 3];
      if (sum > 1e-8) {
        wgt[o] /= sum;
        wgt[o + 1] /= sum;
        wgt[o + 2] /= sum;
        wgt[o + 3] /= sum;
      }
    }
    return geo(g.positions, g.normals, g.uvs, g.indices, { skinIndices: idx, skinWeights: wgt });
  }
  function lathe(profile, seg = 32, closedTop = false) {
    const positions = [], normals = [], uvs = [], indices = [];
    const rows = profile.length;
    for (let r = 0; r < rows; r++) {
      const [rad, y] = profile[r];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        positions.push(x, y, z);
        const p0 = profile[Math.max(0, r - 1)], p1 = profile[Math.min(rows - 1, r + 1)];
        const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
        const nl = Math.hypot(dr, dy) || 1;
        const nr = dy / nl, ny = -dr / nl;
        normals.push(Math.cos(a) * nr, ny, Math.sin(a) * nr);
        uvs.push(s / seg, r / (rows - 1));
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let s = 0; s < seg; s++) {
        const a = r * (seg + 1) + s, b = a + seg + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    if (closedTop) {
      const base = positions.length / 3;
      positions.push(0, profile[rows - 1][1], 0);
      normals.push(0, 1, 0);
      uvs.push(0.5, 1);
      for (let s = 0; s < seg; s++) {
        const a = (rows - 1) * (seg + 1) + s;
        indices.push(base, a, a + 1);
      }
    }
    return geo(positions, normals, uvs, indices);
  }
  function cube(sx = 1, sy = 1, sz = 1) {
    const x = sx / 2, y = sy / 2, z = sz / 2;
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
  function plane(w = 1, d = 1, seg = 1) {
    const positions = [], normals = [], uvs = [], indices = [];
    for (let z = 0; z <= seg; z++) for (let x = 0; x <= seg; x++) {
      positions.push((x / seg - 0.5) * w, 0, (z / seg - 0.5) * d);
      normals.push(0, 1, 0);
      uvs.push(x / seg, z / seg);
    }
    for (let z = 0; z < seg; z++) for (let x = 0; x < seg; x++) {
      const a = z * (seg + 1) + x, b = a + seg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return geo(positions, normals, uvs, indices);
  }
  function uvSphere(r = 0.5, seg = 32, rings = 20) {
    const profile = [];
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      profile.push([Math.max(1e-4, Math.sin(t * Math.PI) * r), -Math.cos(t * Math.PI) * r]);
    }
    return lathe(profile, seg);
  }
  function icosphere(r = 0.5, sub2 = 2) {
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
      return [v[0] / l * r, v[1] / l * r, v[2] / l * r];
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
    for (let s = 0; s < sub2; s++) {
      const cache = /* @__PURE__ */ new Map();
      const mid = (a, b) => {
        const key = a < b ? a * 1e5 + b : b * 1e5 + a;
        if (cache.has(key)) return cache.get(key);
        const va = verts[a], vb = verts[b];
        const m = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2];
        const l = Math.hypot(...m) || 1;
        verts.push([m[0] / l * r, m[1] / l * r, m[2] / l * r]);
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
      uvs.push(0.5 + Math.atan2(v[2], v[0]) / (Math.PI * 2), 0.5 - Math.asin(v[1] / l) / Math.PI);
    }
    for (const f of faces) indices.push(...f);
    return geo(positions, normals, uvs, indices);
  }
  function cylinder(r = 0.5, h = 1, seg = 24, top = true) {
    return lathe([[r, -h / 2], [r, h / 2]], seg, top);
  }
  function cone(r = 0.5, h = 1, seg = 24) {
    return lathe([[r, -h / 2], [1e-3, h / 2]], seg, true);
  }
  function torus(R = 0.5, r = 0.2, seg = 32, tube = 16) {
    const positions = [], normals = [], uvs = [], indices = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg * Math.PI * 2;
      for (let j = 0; j <= tube; j++) {
        const v = j / tube * Math.PI * 2;
        const cx = Math.cos(u) * R, cz = Math.sin(u) * R;
        const x = (R + r * Math.cos(v)) * Math.cos(u);
        const y = r * Math.sin(v);
        const z = (R + r * Math.cos(v)) * Math.sin(u);
        positions.push(x, y, z);
        normals.push(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u));
        uvs.push(i / seg, j / tube);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
      const a = i * (tube + 1) + j, b = a + tube + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return geo(positions, normals, uvs, indices);
  }
  function torusKnot(R = 0.5, r = 0.15, seg = 128, tube = 16, p = 2, q = 3) {
    const positions = [], normals = [], uvs = [], indices = [];
    const curve = (t) => {
      const phi = t * Math.PI * 2;
      const x = (R + 0.35 * Math.cos(q * phi)) * Math.cos(p * phi);
      const y = 0.35 * Math.sin(q * phi);
      const z = (R + 0.35 * Math.cos(q * phi)) * Math.sin(p * phi);
      return [x, y, z];
    };
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const c = curve(t), c2 = curve(t + 1e-3);
      let tx = c2[0] - c[0], ty = c2[1] - c[1], tz = c2[2] - c[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      let nx = -tz, ny = 0, nz = tx;
      let nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      for (let j = 0; j <= tube; j++) {
        const a = j / tube * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        positions.push(c[0] + (nx * ca + bx * sa) * r, c[1] + (ny * ca + by * sa) * r, c[2] + (nz * ca + bz * sa) * r);
        normals.push(nx * ca + bx * sa, ny * ca + by * sa, nz * ca + bz * sa);
        uvs.push(i / seg, j / tube);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
      const a = i * (tube + 1) + j, b = a + tube + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return geo(positions, normals, uvs, indices);
  }
  function capsule(r = 0.35, h = 1, seg = 24, capRings = 6) {
    const profile = [];
    for (let i = 0; i <= capRings; i++) {
      const a = -Math.PI / 2 + i / capRings * (Math.PI / 2);
      profile.push([Math.max(1e-4, Math.cos(a) * r), -h / 2 + Math.sin(a) * r]);
    }
    for (let i = 0; i <= capRings; i++) {
      const a = i / capRings * (Math.PI / 2);
      profile.push([Math.max(1e-4, Math.cos(a) * r), h / 2 + Math.sin(a) * r]);
    }
    return lathe(profile, seg);
  }
  function decimate(g, segments = 24) {
    const [lo, hi] = g.aabb;
    const sx = Math.max(hi[0] - lo[0], 1e-5), sy = Math.max(hi[1] - lo[1], 1e-5), sz = Math.max(hi[2] - lo[2], 1e-5);
    const cell = Math.max(sx, sy, sz) / segments;
    const map = /* @__PURE__ */ new Map();
    const positions = [], normals = [], uvs = [];
    const skinned = hasSkin(g);
    const skinIndices = [], skinWeights = [];
    const remap = new Int32Array(g.positions.length / 3).fill(-1);
    const P = g.positions, N = g.normals, U = g.uvs;
    for (let i = 0; i < P.length; i += 3) {
      const key = `${Math.floor((P[i] - lo[0]) / cell)},${Math.floor((P[i + 1] - lo[1]) / cell)},${Math.floor((P[i + 2] - lo[2]) / cell)}`;
      let id = map.get(key);
      if (id === void 0) {
        id = positions.length / 3;
        map.set(key, id);
        positions.push(P[i], P[i + 1], P[i + 2]);
        normals.push(N[i], N[i + 1], N[i + 2]);
        uvs.push(U[i / 3 * 2], U[i / 3 * 2 + 1]);
        if (skinned) {
          const so = i / 3 * 4;
          for (let k = 0; k < 4; k++) {
            skinIndices.push(g.skinIndices[so + k]);
            skinWeights.push(g.skinWeights[so + k]);
          }
        }
      } else {
        const j = id * 3;
        positions[j] = (positions[j] + P[i]) * 0.5;
        positions[j + 1] = (positions[j + 1] + P[i + 1]) * 0.5;
        positions[j + 2] = (positions[j + 2] + P[i + 2]) * 0.5;
        normals[j] += N[i];
        normals[j + 1] += N[i + 1];
        normals[j + 2] += N[i + 2];
      }
      remap[i / 3] = id;
    }
    for (let i = 0; i < normals.length; i += 3) {
      const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
      normals[i] /= l;
      normals[i + 1] /= l;
      normals[i + 2] /= l;
    }
    const indices = [];
    for (let i = 0; i < g.indices.length; i += 3) {
      const a = remap[g.indices[i]], b = remap[g.indices[i + 1]], c = remap[g.indices[i + 2]];
      if (a === b || b === c || a === c) continue;
      indices.push(a, b, c);
    }
    if (indices.length < 12) return null;
    return geo(positions, normals, uvs, indices, skinned ? { skinIndices, skinWeights } : null);
  }
  function buildLods(g, levels = 4) {
    if (g.lods) return g.lods;
    const segs = [64, 32, 16, 8, 4].slice(0, levels);
    const out = [];
    for (let i = 0; i < segs.length; i++) {
      const d = decimate(g, segs[i]);
      if (!d) break;
      out.push(d);
      if (d.indices.length <= g.indices.length * 0.06) break;
    }
    g.lods = out;
    return out;
  }
  function pickLod(geoData, worldRadius, distance, maxScreenRatio = 0.28) {
    const lods = geoData.lods;
    if (!lods || !lods.length) return null;
    const proj = worldRadius / Math.max(distance, 1e-3) / 0.9;
    if (proj > maxScreenRatio) return null;
    const t = Math.min(1, proj / maxScreenRatio);
    const idx = Math.min(lods.length - 1, Math.floor((1 - t) * lods.length));
    return lods[idx];
  }
  function mergeGeos(list) {
    let vCount = 0, iCount = 0;
    for (const g of list) {
      vCount += g.positions.length / 3;
      iCount += g.indices.length;
    }
    const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
    const idx = new Uint32Array(iCount);
    const anySkin = list.some(hasSkin);
    const skinIndices = anySkin ? new Uint16Array(vCount * 4) : null;
    const skinWeights = anySkin ? new Float32Array(vCount * 4) : null;
    let vo = 0, io = 0;
    for (const g of list) {
      pos.set(g.positions, vo * 3);
      nor.set(g.normals, vo * 3);
      uv.set(g.uvs, vo * 2);
      if (anySkin && hasSkin(g)) {
        const need = g.positions.length / 3 * 4;
        skinIndices.set(g.skinIndices.subarray ? g.skinIndices.subarray(0, need) : g.skinIndices.slice(0, need), vo * 4);
        skinWeights.set(g.skinWeights.subarray ? g.skinWeights.subarray(0, need) : g.skinWeights.slice(0, need), vo * 4);
      }
      for (let i = 0; i < g.indices.length; i++) idx[io + i] = g.indices[i] + vo;
      vo += g.positions.length / 3;
      io += g.indices.length;
    }
    return geo(pos, nor, uv, idx, anySkin ? { skinIndices, skinWeights } : null);
  }
  function transformGeo(g, m) {
    const p = new Float32Array(g.positions.length);
    const n2 = new Float32Array(g.normals.length);
    const nm = M4();
    m4.transpose(nm, m4.invert(M4(), m));
    for (let i = 0; i < g.positions.length; i += 3) {
      const pt = m4.transformPoint(m, [g.positions[i], g.positions[i + 1], g.positions[i + 2]]);
      p[i] = pt[0];
      p[i + 1] = pt[1];
      p[i + 2] = pt[2];
      const nn = m4.transformDir(nm, [g.normals[i], g.normals[i + 1], g.normals[i + 2]]);
      const l = Math.hypot(...nn) || 1;
      n2[i] = nn[0] / l;
      n2[i + 1] = nn[1] / l;
      n2[i + 2] = nn[2] / l;
    }
    return geo(p, n2, g.uvs, g.indices, hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null);
  }
  function edgesFromIndices(indices) {
    const set = /* @__PURE__ */ new Set();
    const out = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      const push = (x, y) => {
        const k = x < y ? x * 1e5 + y : y * 1e5 + x;
        if (!set.has(k)) {
          set.add(k);
          out.push(x, y);
        }
      };
      push(a, b);
      push(b, c);
      push(c, a);
    }
    return new Uint32Array(out);
  }
  var MAX_SKIN_BONES, GENERATORS;
  var init_geometry = __esm({
    "src/geometry.js"() {
      init_math();
      MAX_SKIN_BONES = 64;
      GENERATORS = {
        Cube: () => cube(1, 1, 1),
        Box: () => cube(1, 1, 1),
        Plane: () => plane(1, 1, 1),
        Sphere: () => uvSphere(0.5, 32, 20),
        Icosphere: () => icosphere(0.5, 2),
        Cylinder: () => cylinder(0.5, 1, 24),
        Cone: () => cone(0.5, 1, 24),
        Torus: () => torus(0.5, 0.18, 32, 16),
        TorusKnot: () => torusKnot(0.42, 0.13, 128, 16),
        Capsule: () => capsule(0.3, 0.7, 24, 6)
      };
    }
  });

  // src/materials.js
  function tip(msg) {
    if (warned.has(msg)) return;
    warned.add(msg);
    console.info(`Four.js Tip: ${msg}`);
  }
  function assign(target, key, value) {
    switch (key) {
      case "color":
        target.color = colorToRGB(value, target.color);
        break;
      case "emissive":
        target.emissive = colorToRGB(value, [0, 0, 0]);
        break;
      case "metallic":
        target.metallic = num2(value, target.metallic, 0, 1);
        break;
      case "roughness":
        target.roughness = num2(value, target.roughness, 0.02, 1);
        break;
      case "emissiveIntensity":
        target.emissiveIntensity = num2(value, target.emissiveIntensity, 0, 64);
        break;
      case "opacity":
        target.opacity = num2(value, target.opacity, 0, 1);
        target.transparent = target.opacity < 0.999;
        break;
      case "normalScale":
        target.normalScale = num2(value, target.normalScale, 0, 8);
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
        target[key] = value || null;
        if (key === "tex") target.texEnabled = !!value;
        break;
      default:
        target[key] = value;
    }
    target._version = (target._version || 0) + 1;
  }
  function material(props) {
    if (props && props.__fourMaterial) return props;
    const m = new Material(props);
    const p = new Proxy(m, GUARD);
    p.__fourMaterial = true;
    return p;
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
  function presetOpts(arg, colorKey = "color") {
    if (arg == null) return {};
    if (Array.isArray(arg) || typeof arg === "number" || typeof arg === "string") return { [colorKey]: arg };
    return arg;
  }
  function tintOf(color, scale) {
    const c = colorToRGB(color, [0.1, 0.9, 1]);
    return [c[0] * scale, c[1] * scale, c[2] * scale];
  }
  var ALIASES, warned, Material, GUARD, Texture, MAT;
  var init_materials = __esm({
    "src/materials.js"() {
      init_math();
      ALIASES = {
        metalness: "metallic",
        metalnessMap: "metallicMap",
        emissiveI: "emissiveIntensity",
        emissive_intensity: "emissiveIntensity",
        colorHex: "color",
        map: "tex",
        texture: "tex",
        normalmap: "normalMap",
        bumpMap: "normalMap",
        transparent: "transparent",
        opacity: "opacity",
        side: "side",
        flatShading: "flat",
        unlit: "unlit"
      };
      warned = /* @__PURE__ */ new Set();
      Material = class _Material {
        constructor(props = {}) {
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
          this.name = props.name || "Material";
          this._version = 0;
          this.set(props);
        }
        set(props = {}) {
          for (const [key, v] of Object.entries(props)) {
            const k = key in ALIASES && !(key in this) ? ALIASES[key] : key;
            assign(this, k, v);
          }
          this._version++;
          return this;
        }
        clone() {
          return new _Material({ ...this });
        }
        dispose() {
          if (this.tex && this.tex.dispose) this.tex.dispose();
          if (this.normalMap && this.normalMap.dispose) this.normalMap.dispose();
          this.tex = null;
          this.normalMap = null;
        }
      };
      GUARD = {
        get(target, key) {
          if (key in ALIASES && !(key in target)) {
            tip(`Use \`${ALIASES[key]}\` instead of \`${String(key)}\` (auto-mapped).`);
            return target[ALIASES[key]];
          }
          return target[key];
        },
        set(target, key, value) {
          let k = key;
          if (key in ALIASES && !(key in target)) {
            tip(`Use \`${ALIASES[key]}\` instead of \`${String(key)}\` (auto-mapped).`);
            k = ALIASES[key];
          }
          assign(target, k, value);
          return true;
        }
      };
      Texture = class {
        constructor(src, opts = {}) {
          this.src = src;
          this.wrap = opts.wrap || "repeat";
          this.filter = opts.filter || "linear";
          this.image = null;
          this.ready = false;
          this.version = 0;
          this.onerror = null;
          this._img = null;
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
          } else if (src) {
            this.image = src;
            this.ready = true;
            this.version++;
          }
        }
        dispose() {
          this._img = null;
          this.image = null;
          this.ready = false;
        }
      };
      MAT = {
        standard: (o = {}) => material({ color: [0.8, 0.8, 0.82], metallic: 0, roughness: 0.55, ...o }),
        metal: (o = {}) => material({ color: [0.9, 0.9, 0.95], metallic: 1, roughness: 0.18, ...o }),
        plastic: (o = {}) => material({ color: [0.2, 0.35, 0.8], metallic: 0, roughness: 0.32, ...o }),
        glass: (o = {}) => material({ color: [0.6, 0.8, 1], metallic: 0, roughness: 0.05, opacity: 0.35, ...o }),
        floor: (o = {}) => material({ color: [0.035, 0.04, 0.05], metallic: 0.35, roughness: 0.16, ...o }),
        sand: (o = {}) => material({ color: [0.78, 0.65, 0.42], roughness: 0.95, ...o }),
        rock: (o = {}) => material({ color: [0.32, 0.33, 0.36], roughness: 0.85, ...o }),
        // --- premium / cinematic presets (v2) ---
        /** Dark blued-steel plate: near-black, hard specular edge, reads expensive
         *  under cyan/magenta rim light instead of flat grey. */
        armor: (arg) => material({
          color: [0.055, 0.07, 0.105],
          metallic: 0.92,
          roughness: 0.3,
          ...presetOpts(arg)
        }),
        /** Gunmetal underlayer for joints / undersuit between armor plates. */
        carbon: (arg) => material({
          color: [0.018, 0.02, 0.028],
          metallic: 0.55,
          roughness: 0.46,
          ...presetOpts(arg)
        }),
        /** Polished black stone / monolith: mirror-dark, catches one long highlight. */
        obsidian: (arg) => material({
          color: [0.012, 0.014, 0.022],
          metallic: 0.72,
          roughness: 0.11,
          ...presetOpts(arg)
        }),
        /** Brushed championship gold — warm counterpoint to cold neon. */
        gold: (arg) => material({
          color: [1, 0.66, 0.24],
          metallic: 1,
          roughness: 0.24,
          ...presetOpts(arg)
        }),
        /** Bright chrome for blades, trim rings and hero accents. */
        chrome: (arg) => material({
          color: [0.92, 0.96, 1],
          metallic: 1,
          roughness: 0.07,
          ...presetOpts(arg)
        }),
        /** Emissive neon tube/trim. MAT.neon(color) or MAT.neon({ emissive, ... }). */
        neon: (arg) => {
          const o = presetOpts(arg, "emissive");
          const emissive = o.emissive ?? [0.1, 0.9, 1];
          return material({
            color: tintOf(emissive, 0.08),
            emissive,
            emissiveIntensity: 3.6,
            metallic: 0.1,
            roughness: 0.22,
            ...o
          });
        },
        // --- general creative presets: props, architecture, products, nature ---
        wood: (arg) => material({ color: [0.42, 0.26, 0.13], metallic: 0, roughness: 0.72, ...presetOpts(arg) }),
        marble: (arg) => material({ color: [0.88, 0.89, 0.92], metallic: 0.05, roughness: 0.16, ...presetOpts(arg) }),
        ceramic: (arg) => material({ color: [0.92, 0.94, 0.96], metallic: 0, roughness: 0.22, ...presetOpts(arg) }),
        rubber: (arg) => material({ color: [0.03, 0.03, 0.035], metallic: 0, roughness: 0.92, ...presetOpts(arg) }),
        leather: (arg) => material({ color: [0.3, 0.16, 0.09], metallic: 0, roughness: 0.58, ...presetOpts(arg) }),
        copper: (arg) => material({ color: [0.95, 0.45, 0.28], metallic: 1, roughness: 0.28, ...presetOpts(arg) }),
        water: (arg) => material({
          color: [0.015, 0.16, 0.26],
          metallic: 0.25,
          roughness: 0.05,
          opacity: 0.82,
          ...presetOpts(arg)
        }),
        foliage: (arg) => material({ color: [0.08, 0.42, 0.16], metallic: 0, roughness: 0.8, ...presetOpts(arg) }),
        /** Dark visor glass with a faint self-glow — helmets, cockpits, visors. */
        visor: (arg) => {
          const o = presetOpts(arg, "emissive");
          const emissive = o.emissive ?? [0.1, 0.85, 1];
          return material({
            color: [0.01, 0.02, 0.035],
            metallic: 0.9,
            roughness: 0.06,
            emissive,
            emissiveIntensity: 1.6,
            ...o
          });
        }
      };
    }
  });

  // src/rig.js
  function matMul(a, b) {
    return m4.mul(M4(), a, b);
  }
  function identityInto(o) {
    return m4.identity(o);
  }
  function rawXYZ(v) {
    if (v === void 0 || v === null) return null;
    if (isObj(v) && "x" in v) return [v.x, v.y, v.z];
    if (isObj(v) && typeof v[Symbol.iterator] === "function") {
      const a = Array.from(v);
      return [a[0], a[1], a[2]];
    }
    return void 0;
  }
  function sanitizePosition(v, label, warn2) {
    const raw = rawXYZ(v);
    if (raw === null) return [0, 0, 0];
    if (raw === void 0) {
      warn2(`${label}: unreadable position, using [0,0,0]`);
      return [0, 0, 0];
    }
    const out = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      if (finite2(raw[i])) out[i] = raw[i];
      else if (raw[i] !== void 0) warn2(`${label}: non-finite position component ${i}, using 0`);
    }
    return out;
  }
  function sanitizeRotation(v, label, warn2) {
    if (v === void 0 || v === null) return [0, 0, 0, 1];
    let raw = null;
    if (isObj(v) && "x" in v) raw = [v.x, v.y, v.z, v.w];
    else if (isObj(v) && typeof v[Symbol.iterator] === "function") raw = Array.from(v);
    if (!raw || raw.length < 3) {
      warn2(`${label}: unreadable rotation, using identity`);
      return [0, 0, 0, 1];
    }
    if (raw.length === 3) {
      if (!raw.every(finite2)) warn2(`${label}: non-finite Euler rotation, sanitized`);
      return quatNorm(quat.fromEulerDeg(raw.map((n2) => num2(n2))));
    }
    if (!raw.slice(0, 4).every(finite2)) warn2(`${label}: non-finite quaternion component, sanitized`);
    const q = [num2(raw[0]), num2(raw[1]), num2(raw[2]), num2(raw[3], 1)];
    if (Math.hypot(q[0], q[1], q[2], q[3]) < EPS) {
      warn2(`${label}: zero-length quaternion, using identity`);
      return [0, 0, 0, 1];
    }
    return quatNorm(q);
  }
  function sanitizeScale(v, label, warn2) {
    if (v === void 0 || v === null) return [1, 1, 1];
    let raw;
    if (typeof v === "number") raw = [v, v, v];
    else {
      raw = rawXYZ(v);
      if (raw === null || raw === void 0) {
        warn2(`${label}: unreadable scale, using [1,1,1]`);
        return [1, 1, 1];
      }
    }
    const out = [1, 1, 1];
    for (let i = 0; i < 3; i++) {
      if (raw[i] === void 0) continue;
      if (!finite2(raw[i])) {
        warn2(`${label}: non-finite scale component ${i}, using 1`);
        continue;
      }
      if (raw[i] === 0) {
        warn2(`${label}: zero scale component ${i}, clamped`);
        out[i] = 1e-4;
        continue;
      }
      out[i] = Math.sign(raw[i]) * clamp(Math.abs(raw[i]), 1e-4, 1e6);
    }
    return out;
  }
  function sanitizeMatrix(v, label, warn2) {
    if (v === void 0 || v === null) return null;
    if (!isObj(v) || typeof v.length !== "number" || v.length < 16) {
      warn2(`${label}: inverseBindMatrix needs 16 numbers, ignored`);
      return null;
    }
    const out = new Float32Array(16);
    for (let i = 0; i < 16; i++) {
      if (!finite2(v[i])) {
        warn2(`${label}: non-finite inverseBindMatrix, ignored`);
        return null;
      }
      out[i] = v[i];
    }
    return out;
  }
  function normalizeSkinWeights(skinIndices, skinWeights, boneCount) {
    const bones = Number.isInteger(boneCount) && boneCount > 0 ? boneCount : 0;
    const flatten = (v) => {
      if (!v || typeof v !== "object") return [];
      if (Array.isArray(v) && v.length && isObj(v[0]) && typeof v[0][Symbol.iterator] === "function") {
        const out = [];
        for (const row of v) {
          const r = Array.from(row);
          for (let i = 0; i < 4; i++) out.push(r[i]);
        }
        return out;
      }
      return Array.from(v);
    };
    const idxIn = flatten(skinIndices);
    const wIn = flatten(skinWeights);
    let warnings = 0;
    const messages = [];
    const note = (msg) => {
      warnings++;
      if (messages.length < 20) messages.push(msg);
    };
    const vertexCount = Math.ceil(Math.max(idxIn.length, wIn.length) / 4);
    if (idxIn.length && wIn.length && idxIn.length !== wIn.length) {
      note(`skinIndices/skinWeights length mismatch (${idxIn.length} vs ${wIn.length})`);
    }
    if (idxIn.length % 4 || wIn.length % 4) note("skin data length is not a multiple of 4, padded");
    const indices = bones > 65535 ? new Uint32Array(vertexCount * 4) : new Uint16Array(vertexCount * 4);
    const weights = new Float32Array(vertexCount * 4);
    for (let v = 0; v < vertexCount; v++) {
      if (bones === 0) {
        note(`vertex ${v}: no bones to skin to`);
        continue;
      }
      const merged = [];
      let firstValid = -1;
      for (let s = 0; s < 4; s++) {
        const rawI = idxIn[v * 4 + s];
        const rawW = wIn[v * 4 + s];
        let w = 0;
        if (rawW !== void 0) {
          if (!finite2(rawW)) note(`vertex ${v}: non-finite weight dropped`);
          else if (rawW < 0) note(`vertex ${v}: negative weight dropped`);
          else w = rawW;
        }
        let idx = -1;
        if (finite2(rawI)) {
          if (!Number.isInteger(rawI)) note(`vertex ${v}: non-integer bone index floored`);
          idx = Math.floor(rawI);
          if (idx < 0 || idx >= bones) {
            if (w > EPS) note(`vertex ${v}: bone index ${idx} out of range, influence dropped`);
            idx = -1;
            w = 0;
          }
        } else if (rawI !== void 0 && w > EPS) {
          note(`vertex ${v}: non-finite bone index, influence dropped`);
          w = 0;
        }
        if (idx >= 0 && firstValid < 0) firstValid = idx;
        if (idx < 0 || w <= 0) continue;
        const hit = merged.find((m) => m[0] === idx);
        if (hit) hit[1] += w;
        else merged.push([idx, w]);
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
  var HUMANOID_BONES, C_QUAT, C_QUAT_INV, C_MAT, C_MAT_INV, isObj, finite2, isIdentityScale, Bone, Rig;
  var init_rig = __esm({
    "src/rig.js"() {
      init_math();
      HUMANOID_BONES = Object.freeze([
        "Root",
        "Hips",
        "Spine",
        "Chest",
        "Head",
        "ShoulderL",
        "UpperArmL",
        "ForearmL",
        "HandL",
        "ShoulderR",
        "UpperArmR",
        "ForearmR",
        "HandR",
        "ThighL",
        "ShinL",
        "FootL",
        "ToeL",
        "ThighR",
        "ShinR",
        "FootR",
        "ToeR"
      ]);
      C_QUAT = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
      C_QUAT_INV = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
      C_MAT = m4.fromTRS(M4(), [0, 0, 0], C_QUAT, [1, 1, 1]);
      C_MAT_INV = m4.fromTRS(M4(), [0, 0, 0], C_QUAT_INV, [1, 1, 1]);
      isObj = (v) => v !== null && typeof v === "object";
      finite2 = (v) => typeof v === "number" && Number.isFinite(v);
      isIdentityScale = (s) => Math.abs(s[0] - 1) < 1e-6 && Math.abs(s[1] - 1) < 1e-6 && Math.abs(s[2] - 1) < 1e-6;
      Bone = class {
        constructor(opts = {}) {
          const o = isObj(opts) ? opts : {};
          this.name = typeof o.name === "string" && o.name ? o.name : "Bone";
          this.index = Number.isInteger(o.index) && o.index >= 0 ? o.index : -1;
          this.parentIndex = Number.isInteger(o.parentIndex) ? o.parentIndex : -1;
          this.parent = this.parentIndex;
          this.parentName = typeof o.parentName === "string" ? o.parentName : null;
          this.children = Array.isArray(o.children) ? [...o.children] : [];
          const quiet = () => {
          };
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
        get local() {
          return this.localMatrix;
        }
        get world() {
          return this.worldMatrix;
        }
        resetPose() {
          this.position = [...this.bindPosition];
          this.rotation = [...this.bindRotation];
          this.scale = [...this.bindScale];
          return this;
        }
        /** Partial local pose update; missing fields keep their current value. */
        setPose(pose = {}) {
          if (!isObj(pose)) return this;
          const quiet = () => {
          };
          if ("position" in pose || "translation" in pose) {
            this.position = sanitizePosition(pose.position ?? pose.translation, this.name, quiet);
          }
          if ("rotation" in pose || "quaternion" in pose || "quat" in pose) {
            this.rotation = sanitizeRotation(pose.rotation ?? pose.quaternion ?? pose.quat, this.name, quiet);
          }
          if ("scale" in pose) {
            const s = sanitizeScale(pose.scale, this.name, quiet);
            this.scale = s.map((n2) => clamp(Math.abs(n2), 1e-4, 1e4));
          }
          return this;
        }
      };
      Rig = class _Rig {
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
          this.name = "Rig";
          this.bones = [];
          this.order = [];
          this.warnings = [];
          this.hitboxes = [];
          this.hurtboxes = [];
          this.bounds = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 };
          this.boundsWarningCount = 0;
          this.bindHeight = 0;
          this.upAxis = "y";
          this.skinMatrices = new Float32Array(0);
          this._boneMap = /* @__PURE__ */ new Map();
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
        _warn(msg) {
          this.warnings.push(String(msg));
        }
        _build(opts) {
          const warn2 = (m) => this._warn(m);
          if (typeof opts.name === "string" && opts.name) this.name = opts.name;
          const upRaw = String(opts.upAxis ?? (opts.zUp ? "z" : "y")).toLowerCase();
          if (upRaw.startsWith("z")) this.upAxis = "z";
          else if (upRaw.startsWith("y")) this.upAxis = "y";
          else {
            warn2(`unknown upAxis "${opts.upAxis}", assuming 'y'`);
            this.upAxis = "y";
          }
          const zUp = this.upAxis === "z";
          let normalizeScale = opts.normalizeScale !== false;
          let targetHeight = opts.targetHeight;
          if (typeof opts.normalizeScale === "number") {
            normalizeScale = true;
            if (targetHeight === void 0) targetHeight = opts.normalizeScale;
          }
          if (targetHeight !== void 0 && !(finite2(targetHeight) && targetHeight > 0)) {
            warn2(`invalid targetHeight ${targetHeight}, ignored`);
            targetHeight = void 0;
          }
          this.targetHeight = targetHeight ?? null;
          let globalScale = [1, 1, 1];
          if (opts.scale !== void 0) {
            globalScale = sanitizeScale(opts.scale, "rig scale", warn2).map((n2) => clamp(Math.abs(n2), 1e-6, 1e6));
            if (Array.isArray(opts.scale) && (Math.abs(globalScale[0] - globalScale[1]) > 1e-6 || Math.abs(globalScale[0] - globalScale[2]) > 1e-6)) {
              warn2("non-uniform rig scale baked into bind translations");
            }
          }
          const bonesIn = Array.isArray(opts.bones) ? opts.bones : Array.isArray(opts.skeleton) ? opts.skeleton : null;
          if (!bonesIn) {
            warn2("no bones array supplied, rig is empty");
            return;
          }
          if (!bonesIn.length) warn2("bones array is empty, rig is empty");
          const raw = bonesIn.map((input, i) => {
            const b = isObj(input) ? input : {};
            if (!isObj(input)) warn2(`bone ${i}: not an object, using defaults`);
            let name = typeof b.name === "string" ? b.name.trim() : "";
            if (!name) {
              name = `Bone${i}`;
              warn2(`bone ${i}: missing name, using "${name}"`);
            }
            const label = `bone "${name}"`;
            let position = sanitizePosition(b.position ?? b.translation ?? b.pos, label, warn2);
            let rotation = sanitizeRotation(b.rotation ?? b.quaternion ?? b.quat, label, warn2);
            let scale = sanitizeScale(b.scale, label, warn2);
            let ibm = sanitizeMatrix(b.inverseBindMatrix ?? b.ibm, label, warn2);
            if (zUp) {
              position = [position[0], position[2], -position[1]];
              rotation = quatNorm(quat.mul(C_QUAT, quat.mul(rotation, C_QUAT_INV)));
              scale = [scale[0], scale[2], scale[1]];
              if (ibm) ibm = matMul(C_MAT, matMul(ibm, C_MAT_INV));
            }
            return {
              name,
              position,
              rotation,
              scale,
              ibm,
              parentRef: b.parent ?? b.parentName ?? b.parentIndex ?? null,
              parentIndex: -1
            };
          });
          raw.forEach((b, i) => {
            if (this._boneMap.has(b.name)) {
              warn2(`duplicate bone name "${b.name}" (bone ${i}); lookups resolve to bone ${this._boneMap.get(b.name)}`);
            } else this._boneMap.set(b.name, i);
          });
          raw.forEach((b, i) => {
            const p = b.parentRef;
            if (p === null || p === void 0 || p === -1 || p === "") {
              b.parentIndex = -1;
              return;
            }
            if (typeof p === "number") {
              if (Number.isInteger(p) && p >= 0 && p < raw.length && p !== i) b.parentIndex = p;
              else {
                warn2(`bone "${b.name}": invalid parent index ${p}, attached to root`);
                b.parentIndex = -1;
              }
              return;
            }
            const pName = typeof p === "string" ? p : isObj(p) && typeof p.name === "string" ? p.name : null;
            if (pName !== null && this._boneMap.has(pName) && this._boneMap.get(pName) !== i) {
              b.parentIndex = this._boneMap.get(pName);
            } else {
              warn2(`bone "${b.name}": missing parent ${JSON.stringify(pName ?? p)}, attached to root`);
              b.parentIndex = -1;
            }
          });
          const proven = /* @__PURE__ */ new Set();
          for (let i = 0; i < raw.length; i++) {
            if (proven.has(i)) continue;
            const path = [];
            const inPath = /* @__PURE__ */ new Set();
            let cur = i, prev = -1;
            while (cur !== -1 && !proven.has(cur)) {
              if (inPath.has(cur)) {
                warn2(`bone cycle detected at "${raw[cur].name}"; "${raw[prev].name}" attached to root to break it`);
                raw[prev].parentIndex = -1;
                break;
              }
              inPath.add(cur);
              path.push(cur);
              prev = cur;
              cur = raw[cur].parentIndex;
            }
            for (const n2 of path) proven.add(n2);
          }
          const children = raw.map(() => []);
          raw.forEach((b, i) => {
            if (b.parentIndex >= 0) children[b.parentIndex].push(i);
          });
          const order = [];
          const stack = [];
          for (let i = raw.length - 1; i >= 0; i--) if (raw[i].parentIndex < 0) stack.push(i);
          while (stack.length) {
            const i = stack.pop();
            order.push(i);
            const kids = children[i];
            for (let k = kids.length - 1; k >= 0; k--) stack.push(kids[k]);
          }
          if (order.length < raw.length) {
            const placed = new Set(order);
            raw.forEach((b, i) => {
              if (!placed.has(i)) {
                warn2(`bone "${b.name}" unreachable, attached to root`);
                b.parentIndex = -1;
                order.push(i);
              }
            });
          }
          this.order = order;
          const parentAcc = raw.map(() => [1, 1, 1]);
          const effPos = raw.map(() => [0, 0, 0]);
          const bindScale = raw.map(() => [1, 1, 1]);
          let scaledBones = 0;
          for (const i of order) {
            const b = raw[i];
            const acc = b.parentIndex >= 0 ? (() => {
              const pa = parentAcc[b.parentIndex];
              const ps = raw[b.parentIndex].scale;
              return [pa[0] * Math.abs(ps[0]), pa[1] * Math.abs(ps[1]), pa[2] * Math.abs(ps[2])];
            })() : [1, 1, 1];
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
              effPos[i][2] * globalScale[2]
            ];
          }
          if (scaledBones) {
            warn2(`normalized scale on ${scaledBones} bone(s): baked into bind translations, bone scale reset to [1,1,1]`);
          }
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
          let heightFactor = 1;
          if (targetHeight !== void 0 && raw.length) {
            let lo = Infinity, hi = -Infinity;
            for (const w of worldNew) {
              lo = Math.min(lo, w[13]);
              hi = Math.max(hi, w[13]);
            }
            const height = hi - lo;
            if (height > EPS) {
              heightFactor = targetHeight / height;
              for (let i = 0; i < raw.length; i++) {
                effPos[i] = effPos[i].map((n2) => n2 * heightFactor);
              }
              worldNew = computeWorldNew();
            } else {
              warn2("targetHeight ignored: skeleton has no Y extent to measure");
            }
          }
          {
            let lo = Infinity, hi = -Infinity;
            for (const w of worldNew) {
              lo = Math.min(lo, w[13]);
              hi = Math.max(hi, w[13]);
            }
            this.bindHeight = raw.length ? Math.max(0, hi - lo) : 0;
          }
          const G = m4.fromTRS(M4(), [0, 0, 0], [0, 0, 0, 1], [
            globalScale[0] * heightFactor,
            globalScale[1] * heightFactor,
            globalScale[2] * heightFactor
          ]);
          this.bones = raw.map((b, i) => {
            const ibmOrig = b.ibm || m4.invert(M4(), worldOrig[i]);
            let ibm = matMul(m4.invert(M4(), worldNew[i]), matMul(G, matMul(worldOrig[i], ibmOrig)));
            if (!Array.from(ibm).every(finite2)) {
              warn2(`bone "${b.name}": inverse bind matrix became non-finite, using identity`);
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
              inverseBindMatrix: ibm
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
          if (!min.every(finite2)) return;
          this.bounds.min = min;
          this.bounds.max = max;
          this.bounds.center = min.map((n2, k) => (n2 + max[k]) / 2);
          this.bounds.radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
        }
        get boneCount() {
          return this.bones.length;
        }
        /** Bone by name or index, or null. */
        getBone(nameOrIndex) {
          const i = this.boneIndex(nameOrIndex);
          return i >= 0 ? this.bones[i] : null;
        }
        /** Index of a bone name (or a valid index passed through), else -1. */
        boneIndex(nameOrIndex) {
          if (typeof nameOrIndex === "number") {
            return Number.isInteger(nameOrIndex) && nameOrIndex >= 0 && nameOrIndex < this.bones.length ? nameOrIndex : -1;
          }
          if (typeof nameOrIndex === "string" && this._boneMap.has(nameOrIndex)) {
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
          if (!isObj(pose)) {
            this._warn("setPose: pose is not an object, ignored");
            return this;
          }
          const entries = Array.isArray(pose) ? pose.map((entry, i) => [i, entry]) : Object.entries(pose);
          for (const [key, entry] of entries) {
            if (entry === null || entry === void 0) continue;
            const bone = this.getBone(key);
            if (!bone) {
              this._warn(`setPose: unknown bone "${key}", skipped`);
              continue;
            }
            if (!isObj(entry)) {
              this._warn(`setPose: pose for "${bone.name}" is not an object, skipped`);
              continue;
            }
            const warn2 = (m) => this._warn(m);
            if ("position" in entry || "translation" in entry) {
              bone.position = sanitizePosition(entry.position ?? entry.translation, `bone "${bone.name}"`, warn2);
            }
            if ("rotation" in entry || "quaternion" in entry || "quat" in entry) {
              bone.rotation = sanitizeRotation(entry.rotation ?? entry.quaternion ?? entry.quat, `bone "${bone.name}"`, warn2);
            }
            if ("scale" in entry) {
              const s = sanitizeScale(entry.scale, `bone "${bone.name}"`, warn2);
              if (s.some((n2) => n2 < 0)) warn2(`bone "${bone.name}": negative pose scale made positive`);
              bone.scale = s.map((n2) => clamp(Math.abs(n2), 1e-4, 1e4));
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
          if (rootMatrix !== void 0) {
            if (rootMatrix === null) {
              identityInto(this._rootMatrix);
              this._rootWarned = false;
            } else if (isObj(rootMatrix) && rootMatrix.length >= 16 && Array.from({ length: 16 }, (_, i) => rootMatrix[i]).every(finite2)) {
              for (let i = 0; i < 16; i++) this._rootMatrix[i] = rootMatrix[i];
              this._rootWarned = false;
            } else if (!this._rootWarned) {
              this._warn("update: invalid rootMatrix ignored, keeping previous");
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
            box.position[0] = p[0];
            box.position[1] = p[1];
            box.position[2] = p[2];
          }
          return this;
        }
        /**
         * Skin matrices packed boneCount * 16, column-major. With `out`
         * (Float32Array) copies into it and returns it; without, returns the
         * live rig.skinMatrices buffer.
         */
        getSkinMatrices(out) {
          if (out === void 0 || out === null) return this.skinMatrices;
          if (isObj(out) && typeof out.set === "function" && out.length >= this.skinMatrices.length) {
            out.set(this.skinMatrices);
            return out;
          }
          this._warn("getSkinMatrices: out buffer too small or invalid, returning live buffer");
          return this.skinMatrices;
        }
        /** World position of a bone into out ([x,y,z] created when omitted). */
        boneWorldPosition(nameOrIndex, out) {
          const bone = this.getBone(nameOrIndex);
          if (!bone) {
            this._warn(`boneWorldPosition: unknown bone "${nameOrIndex}"`);
            return null;
          }
          const w = bone.worldMatrix;
          const target = Array.isArray(out) || isObj(out) && out.length >= 3 ? out : [0, 0, 0];
          target[0] = w[12];
          target[1] = w[13];
          target[2] = w[14];
          return target;
        }
        /** Live world matrix of a bone (copy it if you need to keep it), or null. */
        boneWorldMatrix(nameOrIndex, out) {
          const bone = this.getBone(nameOrIndex);
          if (!bone) {
            this._warn(`boneWorldMatrix: unknown bone "${nameOrIndex}"`);
            return null;
          }
          if (isObj(out) && typeof out.set === "function" && out.length >= 16) {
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
            const msg = `attach${kind === "hit" ? "Hitbox" : "Hurtbox"}: unknown bone "${boneName}", box not attached`;
            console.warn(`Four.js Rig: ${msg}`);
            this._warn(msg);
            return null;
          }
          const o = typeof opts === "number" ? { radius: opts } : isObj(opts) ? opts : {};
          const warn2 = (m) => this._warn(m);
          let radius = num2(o.radius, kind === "hit" ? 0.2 : 0.25);
          if (o.radius !== void 0 && !(finite2(o.radius) && o.radius > 0)) {
            radius = kind === "hit" ? 0.2 : 0.25;
            warn2(`attach${kind === "hit" ? "Hitbox" : "Hurtbox"} on "${bone.name}": invalid radius, using ${radius}`);
          }
          radius = clamp(radius, 1e-3, 100);
          const offset = sanitizePosition(o.offset ?? o.position, `${kind}box on "${bone.name}"`, warn2);
          const list = kind === "hit" ? this.hitboxes : this.hurtboxes;
          let name = typeof o.name === "string" && o.name ? o.name : `${bone.name}${kind === "hit" ? "Hitbox" : "Hurtbox"}`;
          if (list.some((b) => b.name === name)) {
            let n2 = 2;
            while (list.some((b) => b.name === `${name}.${n2}`)) n2++;
            name = `${name}.${n2}`;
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
            name
          };
          list.push(box);
          return box;
        }
        /** Attach a spherical hitbox to a bone. Invalid bone warns, returns null. */
        attachHitbox(boneName, opts = {}) {
          return this._attachBox("hit", boneName, opts);
        }
        /** Attach a spherical hurtbox to a bone. Invalid bone warns, returns null. */
        attachHurtbox(boneName, opts = {}) {
          return this._attachBox("hurt", boneName, opts);
        }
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
          const vertexCount = isObj(positions) && typeof positions.length === "number" ? Math.floor(positions.length / 3) : 0;
          if (!vertexCount) {
            this.boundsWarningCount = 1;
            this._warn("updateBounds: no positions supplied, bounds reset");
            this.bounds.min = [0, 0, 0];
            this.bounds.max = [0, 0, 0];
            this.bounds.center = [0, 0, 0];
            this.bounds.radius = 0;
            return this.bounds;
          }
          const hasSkin2 = isObj(skinIndices) && skinIndices.length > 0 || isObj(skinWeights) && skinWeights.length > 0;
          let skin = null;
          let skinVertices = 0;
          if (hasSkin2) {
            const slice4 = (v) => {
              if (!isObj(v)) return v;
              const n2 = Math.min(v.length, vertexCount * 4);
              return typeof v.subarray === "function" ? v.subarray(0, n2) : Array.from(v).slice(0, n2);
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
            if (!finite2(px) || !finite2(py) || !finite2(pz)) {
              warningCount++;
              continue;
            }
            let x = px, y = py, z = pz;
            if (skin && v < skinVertices && this.bones.length) {
              x = 0;
              y = 0;
              z = 0;
              let applied = 0;
              for (let s = 0; s < 4; s++) {
                const w = skin.weights[v * 4 + s];
                if (!(w > 0)) continue;
                const bone = this.bones[skin.indices[v * 4 + s]];
                if (!bone) continue;
                tmp[0] = px;
                tmp[1] = py;
                tmp[2] = pz;
                const p = m4.transformPoint(bone.skinMatrix, tmp);
                x += p[0] * w;
                y += p[1] * w;
                z += p[2] * w;
                applied += w;
              }
              if (applied <= EPS || !finite2(x) || !finite2(y) || !finite2(z)) {
                warningCount++;
                x = px;
                y = py;
                z = pz;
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
            this._warn("updateBounds: no finite positions, bounds reset");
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
          this.bounds.radius = finite2(radius) ? radius : 0;
          this.boundsWarningCount = warningCount;
          if (warningCount) {
            this._warn(`updateBounds: sanitized ${warningCount} malformed skin/position entr${warningCount === 1 ? "y" : "ies"}`);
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
          if (!(finite2(height) && height > 0)) height = 1.8;
          let factor = height / 1.8;
          if (finite2(o.scale) && o.scale > 0) factor *= o.scale;
          const rootPos = sanitizePosition(o.position, "humanoid root", () => {
          }).map((n2) => n2 / factor);
          const B = (name, parent, position) => ({ name, parent, position });
          const bones = [
            B("Root", null, rootPos),
            B("Hips", "Root", [0, 1, 0]),
            B("Spine", "Hips", [0, 0.16, 0]),
            B("Chest", "Spine", [0, 0.18, 0]),
            B("Head", "Chest", [0, 0.32, 0]),
            B("ShoulderL", "Chest", [0.09, 0.18, 0]),
            B("UpperArmL", "ShoulderL", [0.13, 0, 0]),
            B("ForearmL", "UpperArmL", [0.28, 0, 0]),
            B("HandL", "ForearmL", [0.26, 0, 0]),
            B("ShoulderR", "Chest", [-0.09, 0.18, 0]),
            B("UpperArmR", "ShoulderR", [-0.13, 0, 0]),
            B("ForearmR", "UpperArmR", [-0.28, 0, 0]),
            B("HandR", "ForearmR", [-0.26, 0, 0]),
            B("ThighL", "Hips", [0.1, -0.04, 0]),
            B("ShinL", "ThighL", [0, -0.44, 0]),
            B("FootL", "ShinL", [0, -0.44, 0]),
            B("ToeL", "FootL", [0, -0.05, 0.15]),
            B("ThighR", "Hips", [-0.1, -0.04, 0]),
            B("ShinR", "ThighR", [0, -0.44, 0]),
            B("FootR", "ShinR", [0, -0.44, 0]),
            B("ToeR", "FootR", [0, -0.05, 0.15])
          ];
          if (o.rotation !== void 0) bones[0].rotation = o.rotation;
          return new _Rig({
            name: typeof o.name === "string" && o.name ? o.name : "Humanoid",
            bones,
            scale: factor
          });
        }
      };
    }
  });

  // src/gltf.js
  var gltf_exports = {};
  __export(gltf_exports, {
    exportGLB: () => exportGLB,
    loadGLB: () => loadGLB,
    parseGLB: () => parseGLB
  });
  function toBytes(input) {
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    return null;
  }
  function identity16() {
    return m4.identity(M4());
  }
  function computeAABB(positions) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = positions[i + k];
        if (v < lo[k]) lo[k] = v;
        if (v > hi[k]) hi[k] = v;
      }
    }
    if (!Number.isFinite(lo[0])) return [[0, 0, 0], [0, 0, 0]];
    return [lo, hi];
  }
  function computeNormals(positions, indices) {
    const normals = new Float32Array(positions.length);
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
      const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const o of [a, b, c]) {
        normals[o] += nx;
        normals[o + 1] += ny;
        normals[o + 2] += nz;
      }
    }
    for (let i = 0; i < normals.length; i += 3) {
      const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
      if (l > 1e-12) {
        normals[i] /= l;
        normals[i + 1] /= l;
        normals[i + 2] /= l;
      } else {
        normals[i] = 0;
        normals[i + 1] = 1;
        normals[i + 2] = 0;
      }
    }
    return normals;
  }
  function decomposeMatrix(m) {
    const position = [num2(m[12]), num2(m[13]), num2(m[14])];
    let sx = Math.hypot(m[0], m[1], m[2]);
    const sy = Math.hypot(m[4], m[5], m[6]);
    const sz = Math.hypot(m[8], m[9], m[10]);
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
    if (det < 0) sx = -sx;
    const scale = [sx || 1, sy || 1, sz || 1];
    const r00 = m[0] / scale[0], r10 = m[1] / scale[0], r20 = m[2] / scale[0];
    const r01 = m[4] / scale[1], r11 = m[5] / scale[1], r21 = m[6] / scale[1];
    const r02 = m[8] / scale[2], r12 = m[9] / scale[2], r22 = m[10] / scale[2];
    const trace = r00 + r11 + r22;
    let q;
    if (trace > 0) {
      const s = Math.sqrt(trace + 1) * 2;
      q = [(r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s, s / 4];
    } else if (r00 > r11 && r00 > r22) {
      const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
      q = [s / 4, (r01 + r10) / s, (r02 + r20) / s, (r21 - r12) / s];
    } else if (r11 > r22) {
      const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
      q = [(r01 + r10) / s, s / 4, (r12 + r21) / s, (r02 - r20) / s];
    } else {
      const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
      q = [(r02 + r20) / s, (r12 + r21) / s, s / 4, (r10 - r01) / s];
    }
    return { position, rotation: quatNorm(q), scale };
  }
  function decodeDataUri(uri) {
    const comma = uri.indexOf(",");
    if (comma < 0) return null;
    const meta = uri.slice(0, comma);
    const data = uri.slice(comma + 1);
    try {
      if (/;base64$/i.test(meta) || meta.includes("base64")) {
        const bin = atob(data.replace(/\s/g, ""));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      }
      return new TextEncoder().encode(decodeURIComponent(data));
    } catch {
      return null;
    }
  }
  function parseGLB(arrayBuffer) {
    const bytes = toBytes(arrayBuffer);
    if (!bytes) throw new Error("parseGLB: expected an ArrayBuffer or typed array");
    if (bytes.byteLength < 12) {
      throw new Error(`parseGLB: buffer too small (${bytes.byteLength} bytes) \u2014 not a GLB file`);
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const magic = view.getUint32(0, true);
    if (magic !== GLB_MAGIC) {
      throw new Error('parseGLB: bad magic \u2014 not a GLB file (expected "glTF" header)');
    }
    const version = view.getUint32(4, true);
    if (version !== 2) throw new Error(`parseGLB: unsupported GLB version ${version} (expected 2)`);
    const declaredLength = view.getUint32(8, true);
    if (declaredLength < 12) throw new Error(`parseGLB: invalid declared length ${declaredLength}`);
    if (declaredLength > bytes.byteLength) {
      throw new Error(`parseGLB: truncated file \u2014 header declares ${declaredLength} bytes, buffer has ${bytes.byteLength}`);
    }
    const warnings = [];
    const warn2 = (msg) => {
      if (!warnings.includes(msg)) warnings.push(msg);
    };
    if (declaredLength < bytes.byteLength) {
      warn2(`GLB has ${bytes.byteLength - declaredLength} trailing byte(s) past the declared length; ignored`);
    }
    let json = null;
    let bin = null;
    let offset = 12;
    while (offset < declaredLength) {
      if (offset + 8 > declaredLength) throw new Error("parseGLB: truncated chunk header at end of file");
      const chunkLength = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      const start = offset + 8;
      if (start + chunkLength > declaredLength) {
        throw new Error(`parseGLB: chunk at offset ${offset} overruns the file (length ${chunkLength})`);
      }
      if (chunkType === CHUNK_JSON) {
        if (json) warn2("GLB has multiple JSON chunks; using the first");
        else {
          const text = new TextDecoder("utf-8").decode(bytes.subarray(start, start + chunkLength));
          try {
            json = JSON.parse(text.replace(/[\0\s]+$/, ""));
          } catch (e) {
            throw new Error(`parseGLB: JSON chunk is not valid JSON (${e.message})`);
          }
        }
      } else if (chunkType === CHUNK_BIN) {
        if (bin) warn2("GLB has multiple BIN chunks; using the first");
        else bin = bytes.subarray(start, start + chunkLength);
      }
      offset = start + chunkLength;
    }
    if (!json || typeof json !== "object") throw new Error("parseGLB: missing JSON chunk");
    if (json.asset?.version && !String(json.asset.version).startsWith("2")) {
      warn2(`glTF asset version "${json.asset.version}" is not 2.x; parsing as 2.0 anyway`);
    }
    for (const ext of json.extensionsRequired || []) {
      warn2(`glTF requires extension "${ext}", which Four.js does not implement; affected data may be missing`);
    }
    const buffers = (Array.isArray(json.buffers) ? json.buffers : []).map((buf, i) => {
      if (buf && typeof buf.uri === "string") {
        if (buf.uri.startsWith("data:")) {
          const decoded = decodeDataUri(buf.uri);
          if (!decoded) warn2(`buffer ${i}: could not decode data URI`);
          return decoded;
        }
        warn2(`buffer ${i}: external buffer "${buf.uri}" cannot be loaded from a GLB buffer; skipped`);
        return null;
      }
      if (i === 0) {
        if (!bin && (buf?.byteLength || 0) > 0) warn2("GLB declares a binary buffer but has no BIN chunk");
        return bin;
      }
      warn2(`buffer ${i}: only buffer 0 may live in the BIN chunk; skipped`);
      return null;
    });
    if (!buffers.length && bin) buffers.push(bin);
    const bufferViews = Array.isArray(json.bufferViews) ? json.bufferViews : [];
    const accessors = Array.isArray(json.accessors) ? json.accessors : [];
    const accessorCache = /* @__PURE__ */ new Map();
    function readRawView(viewIndex, what) {
      const bv = bufferViews[viewIndex];
      if (!bv) throw new Error(`${what}: bufferView ${viewIndex} does not exist`);
      const buffer = buffers[bv.buffer ?? 0];
      if (!buffer) throw new Error(`${what}: buffer ${bv.buffer ?? 0} is unavailable`);
      const start = bv.byteOffset || 0;
      const length = bv.byteLength;
      if (!Number.isFinite(length) || length < 0 || start < 0 || start + length > buffer.byteLength) {
        throw new Error(`${what}: bufferView ${viewIndex} [${start}, ${start + length}) is outside its buffer (${buffer.byteLength} bytes)`);
      }
      return { buffer, start, length, byteStride: bv.byteStride || 0 };
    }
    function readAccessor(index, what = `accessor ${index}`) {
      if (accessorCache.has(index)) return accessorCache.get(index);
      const acc = accessors[index];
      if (!acc) throw new Error(`${what}: accessor ${index} does not exist`);
      const comp = COMPONENT[acc.componentType];
      if (!comp) throw new Error(`${what}: unknown componentType ${acc.componentType}`);
      const components = TYPE_COMPONENTS[acc.type];
      if (!components) throw new Error(`${what}: unknown accessor type "${acc.type}"`);
      const count = acc.count;
      if (!Number.isInteger(count) || count < 0) throw new Error(`${what}: invalid count ${count}`);
      const normalized = !!acc.normalized && acc.componentType !== 5126;
      const elemSize = comp.size * components;
      const total = count * components;
      let raw;
      if (acc.bufferView === void 0 || acc.bufferView === null) {
        raw = new comp.Array(total);
      } else {
        const { buffer, start, length, byteStride } = readRawView(acc.bufferView, what);
        const base = start + (acc.byteOffset || 0);
        const stride = byteStride && byteStride !== elemSize ? byteStride : 0;
        const needed = count === 0 ? 0 : stride ? stride * (count - 1) + elemSize : elemSize * count;
        if (base < start || base + needed > start + length) {
          throw new Error(`${what}: accessor ${index} needs ${needed} bytes at offset ${acc.byteOffset || 0}, bufferView holds ${length}`);
        }
        if (!stride && bytesAlignmentOk(buffer, base, comp.size)) {
          raw = new comp.Array(buffer.buffer, buffer.byteOffset + base, total).slice();
        } else {
          raw = new comp.Array(total);
          const dv = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
          const getters = {
            5120: "getInt8",
            5121: "getUint8",
            5122: "getInt16",
            5123: "getUint16",
            5124: "getInt32",
            5125: "getUint32",
            5126: "getFloat32"
          };
          const get = getters[acc.componentType];
          for (let i = 0; i < count; i++) {
            const elemBase = base + i * (stride || elemSize);
            for (let c = 0; c < components; c++) {
              raw[i * components + c] = dv[get](elemBase + c * comp.size, true);
            }
          }
        }
      }
      if (acc.sparse && Number.isInteger(acc.sparse.count) && acc.sparse.count > 0) {
        try {
          const idxView = readRawView(acc.sparse.indices.bufferView, `${what} sparse indices`);
          const valView = readRawView(acc.sparse.values.bufferView, `${what} sparse values`);
          const idxComp = COMPONENT[acc.sparse.indices.componentType];
          if (!idxComp) throw new Error("unknown sparse index componentType");
          const idxDv = new DataView(idxView.buffer.buffer, idxView.buffer.byteOffset, idxView.buffer.byteLength);
          const valDv = new DataView(valView.buffer.buffer, valView.buffer.byteOffset, valView.buffer.byteLength);
          const idxGet = { 5121: "getUint8", 5123: "getUint16", 5125: "getUint32" }[acc.sparse.indices.componentType];
          const valGet = {
            5120: "getInt8",
            5121: "getUint8",
            5122: "getInt16",
            5123: "getUint16",
            5124: "getInt32",
            5125: "getUint32",
            5126: "getFloat32"
          }[acc.componentType];
          if (!idxGet || !valGet) throw new Error("unsupported sparse componentType");
          for (let s = 0; s < acc.sparse.count; s++) {
            const target = idxDv[idxGet](idxView.start + (acc.sparse.indices.byteOffset || 0) + s * idxComp.size, true);
            if (target >= count) continue;
            const vBase = valView.start + (acc.sparse.values.byteOffset || 0) + s * elemSize;
            for (let c = 0; c < components; c++) {
              raw[target * components + c] = valDv[valGet](vBase + c * comp.size, true);
            }
          }
        } catch (e) {
          warn2(`${what}: sparse overrides ignored (${e.message})`);
        }
      }
      let data = raw;
      if (normalized) {
        const max = NORMALIZED_MAX[acc.componentType];
        const signed = acc.componentType === 5120 || acc.componentType === 5122 || acc.componentType === 5124;
        data = new Float32Array(total);
        for (let i = 0; i < total; i++) {
          data[i] = signed ? Math.max(raw[i] / max, -1) : raw[i] / max;
        }
      }
      const result = {
        data,
        count,
        components,
        componentType: acc.componentType,
        normalized,
        min: acc.min || null,
        max: acc.max || null
      };
      accessorCache.set(index, result);
      return result;
    }
    function bytesAlignmentOk(buffer, base, size) {
      return (buffer.byteOffset + base) % size === 0;
    }
    function readFloats(index, components, what) {
      const acc = readAccessor(index, what);
      if (acc.components !== components) {
        throw new Error(`${what}: expected ${components} component(s), accessor has ${acc.components}`);
      }
      const out = acc.data instanceof Float32Array ? acc.data : Float32Array.from(acc.data);
      return { data: out, count: acc.count };
    }
    const jsonMaterials = Array.isArray(json.materials) ? json.materials : [];
    function parseMaterial(index) {
      const fallback = { color: [1, 1, 1], metallic: 1, roughness: 1, emissive: [0, 0, 0], opacity: 1 };
      if (index === void 0 || index === null) return { ...fallback, name: null };
      const m = jsonMaterials[index];
      if (!m) {
        warn2(`material ${index} does not exist; using default material`);
        return { ...fallback, name: null };
      }
      const pbr = m.pbrMetallicRoughness || {};
      const base = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
      if (pbr.baseColorTexture || pbr.metallicRoughnessTexture || m.normalTexture || m.emissiveTexture) {
        warn2(`material "${m.name || index}": textures are not loaded by parseGLB; using factor values only`);
      }
      const opacity = clamp(num2(base[3], 1), 0, 1);
      return {
        name: m.name || null,
        color: [clamp(num2(base[0], 1), 0, 1), clamp(num2(base[1], 1), 0, 1), clamp(num2(base[2], 1), 0, 1)],
        metallic: clamp(num2(pbr.metallicFactor, 1), 0, 1),
        roughness: clamp(num2(pbr.roughnessFactor, 1), 0, 1),
        emissive: Array.isArray(m.emissiveFactor) ? [num2(m.emissiveFactor[0]), num2(m.emissiveFactor[1]), num2(m.emissiveFactor[2])] : [0, 0, 0],
        opacity,
        transparent: m.alphaMode === "BLEND" || opacity < 0.999,
        side: m.doubleSided ? "double" : "front"
      };
    }
    const jsonNodes = Array.isArray(json.nodes) ? json.nodes : [];
    const nodes = jsonNodes.map((n2, i) => {
      const node = n2 && typeof n2 === "object" ? n2 : {};
      let position = vec3(node.translation, [0, 0, 0]);
      let rotation = quatNorm(Array.isArray(node.rotation) ? node.rotation : [0, 0, 0, 1]);
      let scale = vec3(node.scale, [1, 1, 1]);
      let matrix = null;
      if (Array.isArray(node.matrix) && node.matrix.length === 16) {
        matrix = Float32Array.from(node.matrix.map((v) => num2(v)));
        ({ position, rotation, scale } = decomposeMatrix(matrix));
      } else if (node.matrix !== void 0) {
        warn2(`node ${i} ("${node.name || ""}"): matrix is not 16 numbers; using TRS instead`);
      }
      const localMatrix = matrix ? Float32Array.from(matrix) : m4.fromTRS(M4(), position, rotation, scale);
      return {
        index: i,
        name: node.name || `node_${i}`,
        parent: -1,
        children: Array.isArray(node.children) ? node.children.filter((c) => Number.isInteger(c)) : [],
        mesh: Number.isInteger(node.mesh) ? node.mesh : null,
        skin: Number.isInteger(node.skin) ? node.skin : null,
        position,
        translation: position,
        rotation,
        scale,
        matrix,
        localMatrix,
        worldMatrix: identity16()
      };
    });
    for (const node of nodes) {
      node.children = node.children.filter((c) => {
        if (!nodes[c]) {
          warn2(`node "${node.name}": child ${c} does not exist; dropped`);
          return false;
        }
        if (c === node.index) {
          warn2(`node "${node.name}": lists itself as a child; dropped`);
          return false;
        }
        return true;
      });
      for (const c of node.children) {
        if (nodes[c].parent !== -1 && nodes[c].parent !== node.index) {
          warn2(`node "${nodes[c].name}" has multiple parents; keeping the last one`);
        }
        nodes[c].parent = node.index;
      }
    }
    const worldDone = /* @__PURE__ */ new Set();
    function computeWorld(index, stack) {
      if (worldDone.has(index)) return nodes[index].worldMatrix;
      if (stack.has(index)) {
        warn2(`node hierarchy has a cycle at "${nodes[index].name}"; treating it as a root`);
        nodes[index].worldMatrix.set(nodes[index].localMatrix);
        worldDone.add(index);
        return nodes[index].worldMatrix;
      }
      stack.add(index);
      const node = nodes[index];
      if (node.parent >= 0 && nodes[node.parent]) {
        m4.mul(node.worldMatrix, computeWorld(node.parent, stack), node.localMatrix);
      } else {
        node.worldMatrix.set(node.localMatrix);
      }
      stack.delete(index);
      worldDone.add(index);
      return node.worldMatrix;
    }
    for (const node of nodes) computeWorld(node.index, /* @__PURE__ */ new Set());
    const jsonSkins = Array.isArray(json.skins) ? json.skins : [];
    const rigs = [];
    const rigBySkin = /* @__PURE__ */ new Map();
    jsonSkins.forEach((skin, skinIndex) => {
      try {
        const joints = Array.isArray(skin?.joints) ? skin.joints.filter((j) => Number.isInteger(j)) : [];
        if (!joints.length) throw new Error("skin has no joints");
        let ibm = null;
        if (skin.inverseBindMatrices !== void 0 && skin.inverseBindMatrices !== null) {
          const acc = readAccessor(skin.inverseBindMatrices, `skin ${skinIndex} inverseBindMatrices`);
          if (acc.components !== 16) throw new Error("inverseBindMatrices accessor is not MAT4");
          if (acc.count < joints.length) {
            warn2(`skin ${skinIndex}: inverseBindMatrices has ${acc.count} matrices for ${joints.length} joints; missing ones default to identity`);
          }
          ibm = acc.data instanceof Float32Array ? acc.data : Float32Array.from(acc.data);
        }
        const jointSlot = new Map(joints.map((nodeIndex, slot) => [nodeIndex, slot]));
        const seenNames = /* @__PURE__ */ new Map();
        const bones = joints.map((nodeIndex, slot) => {
          const node = nodes[nodeIndex];
          if (!node) warn2(`skin ${skinIndex}: joint node ${nodeIndex} does not exist; bone ${slot} is a placeholder`);
          let name = node?.name || `bone_${slot}`;
          if (seenNames.has(name)) {
            const n2 = seenNames.get(name) + 1;
            seenNames.set(name, n2);
            warn2(`skin ${skinIndex}: duplicate bone name "${name}" renamed to "${name}.${n2}"`);
            name = `${name}.${n2}`;
          } else seenNames.set(name, 0);
          const parentSlot = node && jointSlot.has(node.parent) ? jointSlot.get(node.parent) : -1;
          return {
            name,
            parent: parentSlot,
            parentName: null,
            // filled below once names settle
            nodeIndex,
            position: node ? [...node.position] : [0, 0, 0],
            rotation: node ? [...node.rotation] : [0, 0, 0, 1],
            scale: node ? [...node.scale] : [1, 1, 1],
            inverseBindMatrix: ibm && slot * 16 + 16 <= ibm.length ? ibm.slice(slot * 16, slot * 16 + 16) : identity16()
          };
        });
        for (const bone of bones) {
          bone.parentName = bone.parent >= 0 ? bones[bone.parent].name : null;
        }
        const rigName = skin.name || `skin_${skinIndex}`;
        let rig;
        try {
          rig = new Rig({ name: rigName, bones, upAxis: "y", scale: 1 });
        } catch (firstError) {
          try {
            const byName = bones.map((b) => ({ ...b, parent: b.parentName }));
            rig = new Rig({ name: rigName, bones: byName, upAxis: "y", scale: 1 });
          } catch {
            throw firstError;
          }
        }
        if (Array.isArray(rig.warnings)) {
          for (const w of rig.warnings) warn2(`rig "${rigName}": ${w}`);
        }
        rigs.push(rig);
        rigBySkin.set(skinIndex, rig);
      } catch (e) {
        warn2(`skin ${skinIndex} skipped: ${e.message}`);
        rigBySkin.set(skinIndex, null);
      }
    });
    const jsonMeshes = Array.isArray(json.meshes) ? json.meshes : [];
    const meshes = [];
    function parsePrimitive(prim, label) {
      const attrs = prim?.attributes || {};
      if (attrs.POSITION === void 0) throw new Error(`${label}: primitive has no POSITION attribute`);
      const pos = readFloats(attrs.POSITION, 3, `${label} POSITION`);
      const vertexCount = pos.count;
      if (vertexCount === 0) throw new Error(`${label}: primitive has zero vertices`);
      const positions = new Float32Array(pos.data);
      let bad = 0;
      for (let i = 0; i < positions.length; i++) {
        if (!Number.isFinite(positions[i])) {
          positions[i] = 0;
          bad++;
        }
      }
      if (bad) warn2(`${label}: ${bad} non-finite position component(s) replaced with 0`);
      let rawIndices;
      if (prim.indices !== void 0 && prim.indices !== null) {
        const acc = readAccessor(prim.indices, `${label} indices`);
        if (acc.components !== 1) throw new Error(`${label}: index accessor is not SCALAR`);
        rawIndices = acc.data;
      } else {
        rawIndices = Uint32Array.from({ length: vertexCount }, (_, i) => i);
      }
      const mode = prim.mode === void 0 ? 4 : prim.mode;
      let triIndices;
      if (mode === 4) {
        triIndices = Array.from(rawIndices);
      } else if (mode === 5) {
        triIndices = [];
        for (let i = 0; i + 2 < rawIndices.length; i++) {
          if (i % 2 === 0) triIndices.push(rawIndices[i], rawIndices[i + 1], rawIndices[i + 2]);
          else triIndices.push(rawIndices[i + 1], rawIndices[i], rawIndices[i + 2]);
        }
      } else if (mode === 6) {
        triIndices = [];
        for (let i = 1; i + 1 < rawIndices.length; i++) {
          triIndices.push(rawIndices[0], rawIndices[i], rawIndices[i + 1]);
        }
      } else {
        throw new Error(`${label}: primitive mode ${mode} (points/lines) is not renderable as triangles`);
      }
      const clean = [];
      let dropped = 0;
      for (let i = 0; i + 2 < triIndices.length; i += 3) {
        const a = triIndices[i], b = triIndices[i + 1], c = triIndices[i + 2];
        if (a >= vertexCount || b >= vertexCount || c >= vertexCount || a < 0 || b < 0 || c < 0) {
          dropped++;
          continue;
        }
        clean.push(a, b, c);
      }
      if (dropped) warn2(`${label}: dropped ${dropped} triangle(s) with out-of-range indices`);
      if (!clean.length) throw new Error(`${label}: primitive has no valid triangles`);
      const indices = vertexCount > 65535 ? new Uint32Array(clean) : new Uint16Array(clean);
      let normals = null;
      if (attrs.NORMAL !== void 0) {
        try {
          const n2 = readFloats(attrs.NORMAL, 3, `${label} NORMAL`);
          if (n2.count !== vertexCount) warn2(`${label}: NORMAL count ${n2.count} != vertex count ${vertexCount}; recomputing normals`);
          else {
            normals = new Float32Array(n2.data);
            for (let i = 0; i < normals.length; i += 3) {
              const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
              if (l > 1e-12 && Number.isFinite(l)) {
                normals[i] /= l;
                normals[i + 1] /= l;
                normals[i + 2] /= l;
              } else {
                normals[i] = 0;
                normals[i + 1] = 1;
                normals[i + 2] = 0;
              }
            }
          }
        } catch (e) {
          warn2(`${label}: NORMAL ignored (${e.message}); recomputing normals`);
        }
      }
      if (!normals) normals = computeNormals(positions, indices);
      let uvs = new Float32Array(vertexCount * 2);
      if (attrs.TEXCOORD_0 !== void 0) {
        try {
          const uv = readFloats(attrs.TEXCOORD_0, 2, `${label} TEXCOORD_0`);
          if (uv.count !== vertexCount) warn2(`${label}: TEXCOORD_0 count ${uv.count} != vertex count ${vertexCount}; using zero UVs`);
          else {
            uvs = new Float32Array(uv.data);
            for (let i = 0; i < uvs.length; i++) if (!Number.isFinite(uvs[i])) uvs[i] = 0;
          }
        } catch (e) {
          warn2(`${label}: TEXCOORD_0 ignored (${e.message}); using zero UVs`);
        }
      }
      const geometry = { positions, normals, uvs, indices, aabb: computeAABB(positions), lods: null };
      if (attrs.JOINTS_0 !== void 0 || attrs.WEIGHTS_0 !== void 0) {
        if (attrs.JOINTS_0 === void 0 || attrs.WEIGHTS_0 === void 0) {
          warn2(`${label}: JOINTS_0/WEIGHTS_0 must come as a pair; skinning data dropped`);
        } else {
          try {
            const j = readAccessor(attrs.JOINTS_0, `${label} JOINTS_0`);
            const w = readFloats(attrs.WEIGHTS_0, 4, `${label} WEIGHTS_0`);
            if (j.components !== 4) throw new Error("JOINTS_0 is not VEC4");
            if (j.count !== vertexCount || w.count !== vertexCount) {
              throw new Error(`skin attribute count mismatch (joints ${j.count}, weights ${w.count}, vertices ${vertexCount})`);
            }
            const skinIndices = new Uint16Array(vertexCount * 4);
            for (let i = 0; i < skinIndices.length; i++) skinIndices[i] = clamp(Math.round(num2(j.data[i])), 0, 65535);
            const skinWeights = new Float32Array(w.data);
            for (let v = 0; v < vertexCount; v++) {
              const o = v * 4;
              let sum = 0;
              for (let k = 0; k < 4; k++) {
                if (!Number.isFinite(skinWeights[o + k]) || skinWeights[o + k] < 0) skinWeights[o + k] = 0;
                sum += skinWeights[o + k];
              }
              if (sum > 1e-8) {
                for (let k = 0; k < 4; k++) skinWeights[o + k] /= sum;
              } else {
                skinWeights[o] = 1;
                skinWeights[o + 1] = skinWeights[o + 2] = skinWeights[o + 3] = 0;
              }
            }
            geometry.skinIndices = skinIndices;
            geometry.skinWeights = skinWeights;
            if (attrs.JOINTS_1 !== void 0 || attrs.WEIGHTS_1 !== void 0) {
              warn2(`${label}: JOINTS_1/WEIGHTS_1 (influences 5-8) are not supported; first 4 influences kept`);
            }
          } catch (e) {
            warn2(`${label}: skinning data dropped (${e.message})`);
          }
        }
      }
      if (prim.targets?.length) warn2(`${label}: morph targets are not supported; base geometry used`);
      return geometry;
    }
    function emitMesh(meshIndex, node) {
      const meshDef = jsonMeshes[meshIndex];
      if (!meshDef) {
        warn2(`node "${node?.name || "?"}": mesh ${meshIndex} does not exist; skipped`);
        return;
      }
      const prims = Array.isArray(meshDef.primitives) ? meshDef.primitives : [];
      if (!prims.length) warn2(`mesh ${meshIndex} ("${meshDef.name || ""}") has no primitives`);
      const rig = node && node.skin !== null ? rigBySkin.get(node.skin) ?? null : null;
      if (node && node.skin !== null && !rig) {
        warn2(`node "${node.name}": skin ${node.skin} could not be built; mesh loads unskinned`);
      }
      prims.forEach((prim, primIndex) => {
        const baseName = node?.name || meshDef.name || `mesh_${meshIndex}`;
        const label = prims.length > 1 ? `${baseName} primitive ${primIndex}` : baseName;
        try {
          const geometry = parsePrimitive(prim, label);
          meshes.push({
            name: label,
            geometry,
            material: parseMaterial(prim?.material),
            rig: geometry.skinIndices ? rig : null,
            nodeIndex: node ? node.index : null,
            meshIndex,
            primitiveIndex: primIndex,
            position: node ? [...node.position] : [0, 0, 0],
            rotation: node ? [...node.rotation] : [0, 0, 0, 1],
            scale: node ? [...node.scale] : [1, 1, 1],
            worldMatrix: node ? Float32Array.from(node.worldMatrix) : identity16()
          });
        } catch (e) {
          warn2(`mesh skipped \u2014 ${e.message}`);
        }
      });
    }
    const referencedMeshes = /* @__PURE__ */ new Set();
    for (const node of nodes) {
      if (node.mesh !== null) {
        referencedMeshes.add(node.mesh);
        emitMesh(node.mesh, node);
      }
    }
    jsonMeshes.forEach((_, meshIndex) => {
      if (!referencedMeshes.has(meshIndex)) emitMesh(meshIndex, null);
    });
    const jsonAnimations = Array.isArray(json.animations) ? json.animations : [];
    const PATHS = { translation: ["positions", 3], rotation: ["rotations", 4], scale: ["scales", 3] };
    const animations = [];
    jsonAnimations.forEach((anim, animIndex) => {
      const name = anim?.name || `animation_${animIndex}`;
      const tracks = {};
      let duration = 0;
      const samplers = Array.isArray(anim?.samplers) ? anim.samplers : [];
      const channels = Array.isArray(anim?.channels) ? anim.channels : [];
      for (const channel of channels) {
        try {
          const sampler = samplers[channel?.sampler];
          if (!sampler) throw new Error(`sampler ${channel?.sampler} does not exist`);
          const target = channel.target || {};
          const path = target.path;
          if (path === "weights") {
            warn2(`animation "${name}": morph-weight channels are not supported; channel skipped`);
            continue;
          }
          if (!PATHS[path]) throw new Error(`unknown channel path "${path}"`);
          const node = nodes[target.node];
          if (!node) throw new Error(`target node ${target.node} does not exist`);
          const [field, components] = PATHS[path];
          const timesAcc = readFloats(sampler.input, 1, `animation "${name}" times`);
          const valuesAcc = readFloats(sampler.output, components, `animation "${name}" ${path} values`);
          const interpolation = sampler.interpolation || "LINEAR";
          if (!["LINEAR", "STEP", "CUBICSPLINE"].includes(interpolation)) {
            warn2(`animation "${name}": unknown interpolation "${interpolation}"; treating as LINEAR`);
          }
          let values = valuesAcc.data;
          let keyCount = valuesAcc.count;
          if (interpolation === "CUBICSPLINE") {
            if (valuesAcc.count !== timesAcc.count * 3) {
              throw new Error(`CUBICSPLINE output has ${valuesAcc.count} values for ${timesAcc.count} keys`);
            }
            warn2(`animation "${name}": CUBICSPLINE channel on "${node.name}" (${path}) sampled at key values only; tangents dropped`);
            const sampled = new Float32Array(timesAcc.count * components);
            for (let k = 0; k < timesAcc.count; k++) {
              sampled.set(
                values.subarray((k * 3 + 1) * components, (k * 3 + 2) * components),
                k * components
              );
            }
            values = sampled;
            keyCount = timesAcc.count;
          }
          if (keyCount !== timesAcc.count) {
            throw new Error(`${path} channel on "${node.name}" has ${keyCount} values for ${timesAcc.count} times`);
          }
          const times = new Float32Array(timesAcc.data);
          for (let i = 0; i < times.length; i++) {
            if (!Number.isFinite(times[i]) || times[i] < 0) times[i] = i > 0 ? times[i - 1] : 0;
            if (i > 0 && times[i] < times[i - 1]) times[i] = times[i - 1];
          }
          const out = new Float32Array(values);
          if (path === "rotation") {
            for (let i = 0; i < out.length; i += 4) {
              const q = quatNorm([out[i], out[i + 1], out[i + 2], out[i + 3]]);
              out.set(q, i);
            }
          } else {
            for (let i = 0; i < out.length; i++) if (!Number.isFinite(out[i])) out[i] = path === "scale" ? 1 : 0;
          }
          let track = tracks[node.name];
          if (!track) {
            track = { times, interpolations: {}, timesByField: {} };
            tracks[node.name] = track;
          }
          if (track[field]) warn2(`animation "${name}": duplicate ${path} channel for "${node.name}"; keeping the last`);
          const sameTimes = times.length === track.times.length && times.every((t, i) => Math.abs(t - track.times[i]) < 1e-6);
          if (!sameTimes && Object.keys(track.timesByField).length) {
            warn2(`animation "${name}": "${node.name}" channels have different time bases; see track.timesByField`);
          }
          if (times.length > track.times.length) track.times = times;
          track.timesByField[field] = times;
          track[field] = out;
          track.interpolations[field] = interpolation === "CUBICSPLINE" ? "LINEAR" : interpolation;
          if (times.length) duration = Math.max(duration, times[times.length - 1]);
        } catch (e) {
          warn2(`animation "${name}": channel skipped (${e.message})`);
        }
      }
      animations.push({ name, duration, tracks });
    });
    return {
      json,
      meshes,
      rigs,
      animations,
      nodes,
      warnings,
      scene: Number.isInteger(json.scene) ? json.scene : 0
    };
  }
  async function loadGLB(urlOrBuffer, opts = {}) {
    if (typeof urlOrBuffer === "string") {
      const fetchImpl = opts.fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
      if (!fetchImpl) throw new Error("loadGLB: no fetch implementation available in this environment");
      const response = await fetchImpl(urlOrBuffer, { headers: opts.headers, signal: opts.signal });
      if (!response || response.ok === false) {
        throw new Error(`loadGLB: failed to fetch "${urlOrBuffer}"${response ? ` (HTTP ${response.status})` : ""}`);
      }
      const buffer = await response.arrayBuffer();
      const result = parseGLB(buffer);
      result.url = urlOrBuffer;
      return result;
    }
    if (urlOrBuffer && typeof urlOrBuffer.arrayBuffer === "function") {
      return parseGLB(await urlOrBuffer.arrayBuffer());
    }
    return parseGLB(urlOrBuffer);
  }
  function collectEntities(input) {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    const visit = (entity) => {
      if (!entity || typeof entity !== "object" || seen.has(entity)) return;
      seen.add(entity);
      out.push(entity);
      if (Array.isArray(entity.children)) {
        for (const child of entity.children) {
          if (child && typeof child === "object") visit(child);
        }
      }
    };
    if (Array.isArray(input)) {
      for (const e of input) visit(e);
    } else if (input && typeof input === "object") {
      if (input.entities instanceof Map) for (const e of input.entities.values()) visit(e);
      else if (Array.isArray(input.entities)) for (const e of input.entities) visit(e);
      else visit(input);
    }
    return out;
  }
  function entityGeometry(entity) {
    return entity.mesh?.geo || entity.mesh?.geometry || entity.geometry || entity.geo || null;
  }
  function entityMaterial(entity) {
    return entity.mesh?.material || entity.material || {};
  }
  function toFloat32(data, components, vertexCount, fill) {
    const out = new Float32Array(vertexCount * components);
    if (data && typeof data.length === "number") {
      const n2 = Math.min(data.length, out.length);
      for (let i = 0; i < n2; i++) out[i] = Number.isFinite(data[i]) ? data[i] : fill[i % components];
      for (let i = n2; i < out.length; i++) out[i] = fill[i % components];
    } else {
      for (let i = 0; i < out.length; i++) out[i] = fill[i % components];
    }
    return out;
  }
  function exportGLB(entitiesOrScene) {
    const entities = collectEntities(entitiesOrScene);
    const binParts = [];
    let binLength = 0;
    const bufferViews = [];
    const accessors = [];
    const meshes = [];
    const materials = [];
    const nodes = [];
    function addBufferView(typedArray) {
      const byteLength = typedArray.byteLength;
      const padding = (4 - binLength % 4) % 4;
      if (padding) {
        binParts.push(new Uint8Array(padding));
        binLength += padding;
      }
      const byteOffset = binLength;
      binParts.push(new Uint8Array(typedArray.buffer, typedArray.byteOffset, byteLength));
      binLength += byteLength;
      bufferViews.push({ buffer: 0, byteOffset, byteLength });
      return bufferViews.length - 1;
    }
    function addAccessor(typedArray, componentType, type, withMinMax = false) {
      const components = TYPE_COMPONENTS[type];
      const accessor = {
        bufferView: addBufferView(typedArray),
        componentType,
        count: typedArray.length / components,
        type
      };
      if (withMinMax) {
        const min = new Array(components).fill(Infinity);
        const max = new Array(components).fill(-Infinity);
        for (let i = 0; i < typedArray.length; i++) {
          const c = i % components;
          if (typedArray[i] < min[c]) min[c] = typedArray[i];
          if (typedArray[i] > max[c]) max[c] = typedArray[i];
        }
        accessor.min = min.map((v) => Number.isFinite(v) ? v : 0);
        accessor.max = max.map((v) => Number.isFinite(v) ? v : 0);
      }
      accessors.push(accessor);
      return accessors.length - 1;
    }
    const nodeIndexByEntity = new Map(entities.map((e, i) => [e, i]));
    const nodeIndexById = /* @__PURE__ */ new Map();
    entities.forEach((e, i) => {
      if (e.id !== void 0 && e.id !== null) nodeIndexById.set(e.id, i);
    });
    entities.forEach((entity, i) => {
      const node = { name: String(entity.name || `entity_${i}`) };
      const position = vec3(entity.position, [0, 0, 0]);
      if (position.some((v) => v !== 0)) node.translation = position;
      let rotation = null;
      if (Array.isArray(entity.rotation) || ArrayBuffer.isView(entity.rotation)) {
        rotation = entity.rotation.length === 3 ? quat.fromEulerDeg(entity.rotation) : quatNorm(Array.from(entity.rotation));
      }
      if (rotation && rotation.some((v, k) => Math.abs(v - [0, 0, 0, 1][k]) > 1e-7)) node.rotation = rotation;
      const scale = typeof entity.scale === "number" ? [entity.scale, entity.scale, entity.scale].map((v) => num2(v, 1)) : vec3(entity.scale, [1, 1, 1]);
      if (scale.some((v) => v !== 1)) node.scale = scale;
      const geo2 = entityGeometry(entity);
      if (geo2 && geo2.positions && geo2.positions.length >= 3) {
        const vertexCount = Math.floor(geo2.positions.length / 3);
        const positions = toFloat32(geo2.positions, 3, vertexCount, [0, 0, 0]);
        let indices;
        if (geo2.indices && geo2.indices.length >= 3) {
          const clean = [];
          for (let k = 0; k + 2 < geo2.indices.length; k += 3) {
            const a = geo2.indices[k], b = geo2.indices[k + 1], c = geo2.indices[k + 2];
            if (a < vertexCount && b < vertexCount && c < vertexCount && a >= 0 && b >= 0 && c >= 0) {
              clean.push(a, b, c);
            }
          }
          indices = clean;
        } else {
          indices = Array.from({ length: vertexCount - vertexCount % 3 }, (_, k) => k);
        }
        if (indices.length >= 3) {
          const indexArray = vertexCount > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
          const normals = geo2.normals && geo2.normals.length >= vertexCount * 3 ? toFloat32(geo2.normals, 3, vertexCount, [0, 1, 0]) : computeNormals(positions, indexArray);
          const uvs = toFloat32(geo2.uvs, 2, vertexCount, [0, 0]);
          const mat = entityMaterial(entity) || {};
          const color = colorToRGB(mat.color, [0.8, 0.8, 0.82]);
          const opacity = clamp(num2(mat.opacity, 1), 0, 1);
          const materialDef = {
            name: String(mat.name || `${node.name} material`),
            pbrMetallicRoughness: {
              baseColorFactor: [color[0], color[1], color[2], opacity],
              metallicFactor: clamp(num2(mat.metallic ?? mat.metalness, 0), 0, 1),
              roughnessFactor: clamp(num2(mat.roughness, 0.55), 0, 1)
            }
          };
          const emissive = colorToRGB(mat.emissive, [0, 0, 0]);
          const emissiveIntensity = num2(mat.emissiveIntensity, 1, 0, 64);
          if (emissive.some((v) => v > 0)) {
            materialDef.emissiveFactor = emissive.map((v) => clamp(v * emissiveIntensity, 0, 1));
          }
          if (opacity < 0.999 || mat.transparent) materialDef.alphaMode = "BLEND";
          if (mat.side === "double" || mat.side === 2) materialDef.doubleSided = true;
          materials.push(materialDef);
          meshes.push({
            name: node.name,
            primitives: [{
              attributes: {
                POSITION: addAccessor(positions, 5126, "VEC3", true),
                NORMAL: addAccessor(normals, 5126, "VEC3"),
                TEXCOORD_0: addAccessor(uvs, 5126, "VEC2")
              },
              indices: addAccessor(indexArray, vertexCount > 65535 ? 5125 : 5123, "SCALAR"),
              material: materials.length - 1,
              mode: 4
            }]
          });
          node.mesh = meshes.length - 1;
        } else if (typeof console !== "undefined") {
          console.warn(`Four.js exportGLB: entity "${node.name}" has no valid triangles; exported as an empty node`);
        }
      }
      nodes.push(node);
    });
    const roots = [];
    entities.forEach((entity, i) => {
      var _a;
      let parentIndex = -1;
      if (entity.parent && typeof entity.parent === "object") {
        parentIndex = nodeIndexByEntity.get(entity.parent) ?? -1;
      } else if (entity.parent !== null && entity.parent !== void 0) {
        parentIndex = nodeIndexById.get(entity.parent) ?? -1;
      }
      if (parentIndex >= 0 && parentIndex !== i) {
        ((_a = nodes[parentIndex]).children || (_a.children = [])).push(i);
      } else {
        roots.push(i);
      }
    });
    const gltf = {
      asset: { version: "2.0", generator: "Four.js exportGLB" },
      scene: 0,
      scenes: [{ name: "Scene", nodes: roots }],
      nodes
    };
    if (meshes.length) gltf.meshes = meshes;
    if (materials.length) gltf.materials = materials;
    if (accessors.length) {
      gltf.accessors = accessors;
      gltf.bufferViews = bufferViews;
      gltf.buffers = [{ byteLength: binLength }];
    }
    const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
    const jsonPadding = (4 - jsonBytes.length % 4) % 4;
    const binPadding = (4 - binLength % 4) % 4;
    const totalLength = 12 + 8 + jsonBytes.length + jsonPadding + (binLength ? 8 + binLength + binPadding : 0);
    const out = new ArrayBuffer(totalLength);
    const bytes = new Uint8Array(out);
    const dv = new DataView(out);
    dv.setUint32(0, GLB_MAGIC, true);
    dv.setUint32(4, 2, true);
    dv.setUint32(8, totalLength, true);
    let offset = 12;
    dv.setUint32(offset, jsonBytes.length + jsonPadding, true);
    dv.setUint32(offset + 4, CHUNK_JSON, true);
    bytes.set(jsonBytes, offset + 8);
    bytes.fill(32, offset + 8 + jsonBytes.length, offset + 8 + jsonBytes.length + jsonPadding);
    offset += 8 + jsonBytes.length + jsonPadding;
    if (binLength) {
      dv.setUint32(offset, binLength + binPadding, true);
      dv.setUint32(offset + 4, CHUNK_BIN, true);
      let p = offset + 8;
      for (const part of binParts) {
        bytes.set(part, p);
        p += part.byteLength;
      }
    }
    return out;
  }
  var GLB_MAGIC, CHUNK_JSON, CHUNK_BIN, COMPONENT, TYPE_COMPONENTS, NORMALIZED_MAX;
  var init_gltf = __esm({
    "src/gltf.js"() {
      init_rig();
      init_math();
      GLB_MAGIC = 1179937895;
      CHUNK_JSON = 1313821514;
      CHUNK_BIN = 5130562;
      COMPONENT = {
        5120: { Array: Int8Array, size: 1, name: "BYTE" },
        5121: { Array: Uint8Array, size: 1, name: "UNSIGNED_BYTE" },
        5122: { Array: Int16Array, size: 2, name: "SHORT" },
        5123: { Array: Uint16Array, size: 2, name: "UNSIGNED_SHORT" },
        5124: { Array: Int32Array, size: 4, name: "INT" },
        // not in core glTF, tolerated
        5125: { Array: Uint32Array, size: 4, name: "UNSIGNED_INT" },
        5126: { Array: Float32Array, size: 4, name: "FLOAT" }
      };
      TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
      NORMALIZED_MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5124: 2147483647, 5125: 4294967295 };
    }
  });

  // src/editor.js
  var editor_exports = {};
  __export(editor_exports, {
    SceneEditor: () => SceneEditor,
    default: () => editor_default
  });
  function el(tag, cls, text) {
    const n2 = document.createElement(tag);
    if (cls) n2.className = cls;
    if (text != null) n2.textContent = text;
    return n2;
  }
  var CSS, GEO_NAMES, fmt, arr, rgbToHex, hexToRgb, SceneEditor, editor_default;
  var init_editor = __esm({
    "src/editor.js"() {
      init_math();
      CSS = `
.four-editor-root{position:fixed;top:14px;right:14px;width:302px;max-width:calc(100vw - 28px);
 max-height:calc(100vh - 28px);overflow-y:auto;overscroll-behavior:contain;z-index:60;
 background:linear-gradient(165deg,rgba(13,20,32,.92),rgba(5,8,14,.94));
 border:1px solid rgba(56,224,255,.28);border-radius:14px;color:#eaf6ff;
 font:12px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
 box-shadow:0 18px 50px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.06);
 backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);padding:12px 12px 10px;
 scrollbar-width:thin;scrollbar-color:rgba(56,224,255,.35) transparent}
.four-editor-root *{box-sizing:border-box}
.four-editor-head{display:flex;align-items:center;gap:8px;margin-bottom:2px}
.four-editor-title{font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
 letter-spacing:.18em;color:#38e0ff;flex:1}
.four-editor-title span{color:rgba(234,246,255,.55);font-weight:400}
.four-editor-count{font:10px ui-monospace,monospace;color:rgba(234,246,255,.55)}
.four-editor-x{background:none;border:1px solid rgba(234,246,255,.18);color:#eaf6ff;
 width:22px;height:22px;border-radius:6px;cursor:pointer;font-size:13px;line-height:1;padding:0}
.four-editor-x:hover{border-color:#38e0ff;color:#38e0ff}
.four-editor-sec{margin-top:11px}
.four-editor-label{font:600 9.5px/1 ui-monospace,monospace;letter-spacing:.2em;
 color:rgba(234,246,255,.5);text-transform:uppercase;margin-bottom:6px;
 display:flex;justify-content:space-between;align-items:baseline}
.four-editor-label output{color:#7dffb0;letter-spacing:0;font-size:10.5px}
.four-editor-list{max-height:168px;overflow-y:auto;border:1px solid rgba(234,246,255,.1);
 border-radius:9px;background:rgba(0,0,0,.28);scrollbar-width:thin}
.four-editor-item{display:flex;gap:7px;align-items:center;width:100%;text-align:left;
 background:none;border:0;border-bottom:1px solid rgba(234,246,255,.05);color:#eaf6ff;
 padding:5px 9px;cursor:pointer;font:11.5px ui-sans-serif,system-ui,sans-serif}
.four-editor-item:last-child{border-bottom:0}
.four-editor-item:hover{background:rgba(56,224,255,.08)}
.four-editor-item.four-editor-sel{background:rgba(56,224,255,.16);box-shadow:inset 2px 0 0 #38e0ff}
.four-editor-tag{font:600 8.5px ui-monospace,monospace;letter-spacing:.08em;color:#06121a;
 background:rgba(56,224,255,.75);border-radius:3px;padding:1px 4px;flex:none}
.four-editor-tag.four-editor-light{background:rgba(255,209,102,.85)}
.four-editor-tag.four-editor-empty{background:rgba(234,246,255,.35)}
.four-editor-name{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.four-editor-hidden-eye{opacity:.4;font-size:10px}
.four-editor-empty-msg{padding:10px;color:rgba(234,246,255,.5);font-size:11px}
.four-editor-row{display:flex;gap:6px;align-items:center}
.four-editor-btn{flex:1;background:rgba(56,224,255,.07);border:1px solid rgba(56,224,255,.25);
 color:#eaf6ff;border-radius:8px;padding:6px 4px;cursor:pointer;
 font:600 11px ui-sans-serif,system-ui,sans-serif;transition:background .12s,border-color .12s}
.four-editor-btn:hover{background:rgba(56,224,255,.16)}
.four-editor-btn.four-editor-on{background:#38e0ff;color:#06121a;border-color:#38e0ff}
.four-editor-btn:disabled{opacity:.45;cursor:wait}
.four-editor-btn.four-editor-primary{background:rgba(125,255,176,.12);border-color:rgba(125,255,176,.4)}
.four-editor-btn.four-editor-primary:hover{background:rgba(125,255,176,.22)}
.four-editor-vec{display:grid;grid-template-columns:52px 1fr 1fr 1fr;gap:5px;align-items:center;margin-bottom:5px}
.four-editor-vec>span{font:10px ui-monospace,monospace;color:rgba(234,246,255,.55);letter-spacing:.06em}
.four-editor-num{width:100%;min-width:0;background:rgba(0,0,0,.35);color:#eaf6ff;
 border:1px solid rgba(234,246,255,.14);border-radius:6px;padding:4px 5px;
 font:11px ui-monospace,monospace;outline:none}
.four-editor-num:focus{border-color:#38e0ff}
.four-editor-slider{display:grid;grid-template-columns:86px 1fr 44px;gap:7px;align-items:center;margin-bottom:5px}
.four-editor-slider>span{font-size:11px;color:rgba(234,246,255,.75)}
.four-editor-slider output{font:10.5px ui-monospace,monospace;color:#7dffb0;text-align:right}
.four-editor-slider input[type=range]{width:100%;accent-color:#38e0ff;height:18px;cursor:pointer}
.four-editor-colors{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}
.four-editor-color{display:flex;align-items:center;gap:7px;font-size:11px;color:rgba(234,246,255,.75)}
.four-editor-color input[type=color]{width:34px;height:22px;border:1px solid rgba(234,246,255,.2);
 border-radius:6px;background:none;padding:1px;cursor:pointer}
.four-editor-note{font-size:10px;color:rgba(255,209,102,.8);margin-top:3px}
.four-editor-clips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.four-editor-clips .four-editor-btn{flex:0 1 auto;padding:5px 9px}
.four-editor-code{width:100%;height:128px;margin-top:7px;background:rgba(0,0,0,.45);color:#b8f4ff;
 border:1px solid rgba(56,224,255,.25);border-radius:9px;padding:8px;resize:vertical;
 font:10.5px/1.5 ui-monospace,monospace;outline:none}
.four-editor-status{min-height:15px;margin-top:6px;font-size:10.5px;color:#7dffb0}
.four-editor-status.four-editor-err{color:#ff8fa3}
.four-editor-select{flex:1.4;min-width:0;background:rgba(0,0,0,.35);color:#eaf6ff;
 border:1px solid rgba(234,246,255,.16);border-radius:8px;padding:6px;font:11.5px ui-sans-serif,system-ui,sans-serif;outline:none}
.four-editor-select:focus{border-color:#38e0ff}
.four-editor-toggles{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}
.four-editor-toggle{display:flex;align-items:center;gap:5px;font-size:11px;cursor:pointer;
 border:1px solid rgba(234,246,255,.14);border-radius:999px;padding:3px 9px 3px 6px;color:rgba(234,246,255,.8)}
.four-editor-toggle input{accent-color:#38e0ff;cursor:pointer}
.four-editor-hint{margin-top:8px;padding-top:8px;border-top:1px solid rgba(234,246,255,.08);
 font:10px/1.6 ui-monospace,monospace;color:rgba(234,246,255,.45)}
.four-editor-pill{position:fixed;top:14px;right:14px;z-index:60;cursor:pointer;
 background:rgba(5,8,14,.82);border:1px solid rgba(56,224,255,.4);color:#38e0ff;
 border-radius:999px;padding:6px 12px;font:600 10px ui-monospace,monospace;letter-spacing:.16em;
 backdrop-filter:blur(8px)}
.four-editor-pill:hover{background:rgba(56,224,255,.18)}
.four-editor-ring{position:fixed;z-index:55;width:46px;height:46px;margin:-23px 0 0 -23px;
 border:1.5px solid rgba(56,224,255,.9);border-radius:50%;pointer-events:none;
 box-shadow:0 0 0 1px rgba(0,0,0,.35),0 0 18px rgba(56,224,255,.35)}
.four-editor-ring::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;
 margin:-2.5px;border-radius:50%;background:#38e0ff}
.four-editor-ring span{position:absolute;left:50%;top:-19px;transform:translateX(-50%);
 font:600 9.5px ui-monospace,monospace;letter-spacing:.08em;color:#38e0ff;white-space:nowrap;
 text-shadow:0 1px 6px #000}
@media (max-width:560px){.four-editor-root{width:min(302px,calc(100vw - 20px));top:10px;right:10px}}
`;
      GEO_NAMES = ["TorusKnot", "Icosphere", "Cylinder", "Capsule", "Sphere", "Torus", "Plane", "Cone", "Cube", "Box"];
      fmt = (n2, d = 3) => {
        const v = num2(n2);
        return String(Math.round(v * 10 ** d) / 10 ** d);
      };
      arr = (v, d = 4) => `[${(v || []).map((x) => fmt(x, d)).join(", ")}]`;
      rgbToHex = (c) => "#" + [0, 1, 2].map((i) => Math.round(clamp(num2(c?.[i], 0), 0, 1) * 255).toString(16).padStart(2, "0")).join("");
      hexToRgb = (hex) => {
        const s = String(hex || "").replace("#", "");
        if (!/^[0-9a-f]{6}$/i.test(s)) return [1, 1, 1];
        return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
      };
      SceneEditor = class {
        constructor(engine, opts = {}) {
          this.engine = engine || null;
          this.opts = opts;
          this.selected = null;
          this.mode = ["move", "rotate", "scale"].includes(opts.mode) ? opts.mode : "move";
          this.visible = opts.visible !== false;
          this.el = null;
          this._disposed = false;
          this._drag = null;
          this._downAt = null;
          this._listSig = "";
          this._animPlaying = false;
          this._animator = null;
          this._animEntity = null;
          this._animRegistered = false;
          this._lastT = 0;
          this._lastSync = 0;
          this._raf = 0;
          this._vp = new Float32Array(16);
          if (typeof document === "undefined") return;
          this._build();
          this._bind();
          this.refresh(true);
          const first = this._entities().find((e) => e.mesh) || this._entities()[0];
          if (first && opts.selectFirst !== false) this.select(first);
          this._applyVisibility();
          this._loop = (t) => {
            if (this._disposed) return;
            this._raf = requestAnimationFrame(this._loop);
            const dt = this._lastT ? Math.min(0.05, (t - this._lastT) / 1e3) : 0;
            this._lastT = t;
            this._tick(dt, t);
          };
          this._raf = requestAnimationFrame(this._loop);
        }
        // ---------- public API ----------
        toggle() {
          this.visible ? this.hide() : this.show();
          return this;
        }
        show() {
          this.visible = true;
          this._applyVisibility();
          this.refresh(true);
          return this;
        }
        hide() {
          this.visible = false;
          this._applyVisibility();
          return this;
        }
        setMode(mode) {
          if (["move", "rotate", "scale"].includes(mode)) {
            this.mode = mode;
            for (const [m, b] of Object.entries(this._modeBtns || {})) {
              b.classList.toggle("four-editor-on", m === mode);
              b.setAttribute("aria-pressed", String(m === mode));
            }
          }
          return this;
        }
        select(entityOrId) {
          const list = this._entities();
          const e = entityOrId == null ? null : typeof entityOrId === "object" ? list.includes(entityOrId) ? entityOrId : entityOrId : list.find((x) => x.id === entityOrId || x.name === entityOrId) || null;
          this.selected = e || null;
          this._listSig = "";
          this.refresh(true);
          try {
            this.opts.onSelect?.(this.selected, this);
          } catch {
          }
          return this.selected;
        }
        refresh(force = false) {
          if (!this.el || this._disposed) return this;
          if (this.selected && !this._entities().includes(this.selected)) this.selected = null;
          this._syncList(force);
          this._syncInspector(force);
          this._syncLighting();
          this._syncPost();
          return this;
        }
        dispose() {
          this._disposed = true;
          if (this._raf) cancelAnimationFrame(this._raf);
          this._unbind?.();
          this.el?.remove();
          this._pill?.remove();
          this._ring?.remove();
          this.el = this._pill = this._ring = null;
        }
        // ---------- scene access (all defensive: empty / no-GL scenes are fine) ----------
        _entities() {
          try {
            const map = this.engine?.scene?.entities;
            if (!map) return [];
            return map instanceof Map ? [...map.values()] : Object.values(map);
          } catch {
            return [];
          }
        }
        _worldPos(e) {
          try {
            this.engine?.scene?.evaluate?.();
          } catch {
          }
          const w = e?.world;
          if (w && Number.isFinite(w[12])) return [w[12], w[13], w[14]];
          return Array.isArray(e?.position) ? [...e.position] : [0, 0, 0];
        }
        _project(pos) {
          const cam = this.engine?.camera;
          const canvas = this.engine?.canvas;
          if (!cam?.view || !cam?.proj || !canvas?.getBoundingClientRect) return null;
          try {
            this.engine.updateCamera?.();
          } catch {
          }
          m4.mul(this._vp, cam.proj, cam.view);
          const m = this._vp, [x, y, z] = pos;
          const w = m[3] * x + m[7] * y + m[11] * z + m[15];
          if (!Number.isFinite(w) || w <= 1e-6) return null;
          const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
          const ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
          const r = canvas.getBoundingClientRect();
          return { x: r.left + (nx + 1) / 2 * r.width, y: r.top + (1 - ny) / 2 * r.height, nx, ny };
        }
        /** Nearest entity to a client-space point, by projected screen distance. */
        pick(clientX, clientY, maxPx = 90) {
          let best = null, bestD = maxPx;
          for (const e of this._entities()) {
            if (e.visible === false) continue;
            const p = this._project(this._worldPos(e));
            if (!p) continue;
            const d = Math.hypot(p.x - clientX, p.y - clientY);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          return best;
        }
        // ---------- scene building / fx ----------
        _spawnPos() {
          const t = this.engine?.camera?.target || [0, 1, 0];
          const n2 = this._entities().length;
          return [t[0] + (n2 % 5 - 2) * 0.6, Math.max(0.6, t[1]), t[2] + (n2 % 3 - 1) * 0.6];
        }
        /** Add a primitive at the camera target and select it. Returns the entity. */
        addPrimitive(geoName = "Cube") {
          if (typeof this.engine?.spawn !== "function") {
            this._setStatus?.("engine.spawn unavailable.", true);
            return null;
          }
          const palette = [[0.2, 0.75, 0.95], [0.95, 0.45, 0.2], [0.45, 0.9, 0.4], [0.8, 0.4, 0.95], [0.95, 0.8, 0.25]];
          const color = palette[this._entities().length % palette.length];
          const e = this.engine.spawn({
            geoName,
            position: this._spawnPos(),
            scale: geoName === "Plane" ? [6, 1, 6] : [1.4, 1.4, 1.4],
            material: { color, metallic: 0.15, roughness: 0.35 },
            userData: { geoName }
          });
          if (e) {
            e.userData = { ...e.userData, geoName };
            this.select(e);
            this._setStatus?.(`Added ${e.name}.`);
          }
          return e || null;
        }
        /** Add a light at the camera target and select it. Returns the entity. */
        addLight(type = "point") {
          if (typeof this.engine?.addLight !== "function") {
            this._setStatus?.("engine.addLight unavailable.", true);
            return null;
          }
          const e = this.engine.addLight(type, {
            position: this._spawnPos().map((v, i) => i === 1 ? v + 2.5 : v),
            color: [1, 0.9, 0.75],
            intensity: type === "sun" ? 2.4 : type === "ambient" || type === "hemisphere" ? 0.4 : 24,
            range: 20
          });
          if (e) {
            this.select(e);
            this._setStatus?.(`Added ${e.name}.`);
          }
          return e || null;
        }
        duplicateSelected() {
          const e = this.selected;
          if (!e || !this.engine) return null;
          const pos = [...e.position || [0, 0, 0]];
          pos[0] += 1.2;
          let copy = null;
          if (e.light && typeof this.engine.addLight === "function") {
            copy = this.engine.addLight(e.light.type, {
              color: [...e.light.color],
              intensity: e.light.intensity,
              range: e.light.range,
              direction: [...e.light.direction || [0, 1, 0]],
              position: pos
            });
          } else if (e.mesh && typeof this.engine.spawn === "function") {
            const m = e.mesh.material || {};
            copy = this.engine.spawn({
              geo: e.mesh.geo,
              position: pos,
              rotation: [...e.rotation || [0, 0, 0, 1]],
              scale: [...e.scale || [1, 1, 1]],
              material: {
                color: [...m.color || [0.8, 0.8, 0.8]],
                metallic: m.metallic ?? 0,
                roughness: m.roughness ?? 0.55,
                emissive: [...m.emissive || [0, 0, 0]],
                emissiveIntensity: m.emissiveIntensity ?? 1,
                opacity: m.opacity ?? 1
              },
              userData: { geoName: e.userData?.geoName }
            });
          }
          if (copy) {
            this.select(copy);
            this._setStatus?.(`Duplicated as ${copy.name}.`);
          }
          return copy;
        }
        deleteSelected() {
          const e = this.selected;
          if (!e) return false;
          const ok = typeof this.engine?.remove === "function" ? this.engine.remove(e) : this.engine?.scene?.remove?.(e);
          if (ok !== false) {
            this.selected = null;
            this._setStatus?.(`Deleted ${e.name || "entity"}.`);
            this.refresh(true);
          }
          return ok !== false;
        }
        /** Particle burst at the selected entity (or camera target). */
        burst(opts = {}) {
          const pos = this.selected ? this._worldPos(this.selected) : this.engine?.camera?.target || [0, 1, 0];
          const m = this.selected?.mesh?.material;
          const base = (m?.emissive?.some((c) => c > 0.05) ? m.emissive : m?.color) || [0.2, 0.9, 1];
          try {
            if (typeof this.engine?.burst === "function") {
              this.engine.burst(pos, { count: 90, speed: 5, color: [...base, 1], ...opts });
            } else if (typeof this.engine?.particles?.burst === "function") {
              this.engine.particles.burst(pos, { count: 90, speed: 5, color: [...base, 1], ...opts });
            } else {
              this._setStatus?.("Particles unavailable.", true);
              return false;
            }
            this._setStatus?.("Particle burst \u2726");
            return true;
          } catch {
            this._setStatus?.("Particle burst failed.", true);
            return false;
          }
        }
        _toggleMusic() {
          const audio = this.engine?.audio;
          if (!audio) {
            this._setStatus("Audio unavailable.", true);
            return;
          }
          try {
            if (audio.theme) {
              audio.stopMusic();
              this._musicBtn.textContent = "\u25B6 Music";
              this._setStatus("Music stopped.");
            } else {
              audio.music("synthwave");
              this._musicBtn.textContent = "\u23F8 Music";
              this._setStatus("Music playing (synthwave).");
            }
          } catch {
            this._setStatus("Audio unavailable.", true);
          }
        }
        _syncPost() {
          if (!this._postSliders) return;
          const preset = this.engine?.preset || {};
          for (const [key, s] of Object.entries(this._postSliders)) {
            const v = num2(preset[key], key === "grain" ? 4e-3 : key === "vignette" ? 0.26 : 1);
            if (document.activeElement !== s.input) s.input.value = String(v);
            s.out.textContent = fmt(v, key === "grain" ? 3 : 2);
          }
          for (const [key, box] of Object.entries(this._postToggles || {})) {
            box.checked = this.engine?.[key] !== false;
          }
        }
        /** PNG data URL of the current frame, or null when capture is impossible. */
        capture() {
          try {
            if (typeof this.engine?.capture === "function") return this.engine.capture();
            return this.engine?.canvas?.toDataURL?.("image/png") || null;
          } catch {
            return null;
          }
        }
        _captureUI() {
          const url = this.capture();
          if (!url) {
            this._setStatus("Capture unavailable (no WebGL frame).", true);
            return;
          }
          const a = el("a");
          a.href = url;
          a.download = this.opts.captureFilename || "four-scene.png";
          document.body.appendChild(a);
          a.click();
          a.remove();
          this._setStatus(`Downloaded ${a.download}.`);
        }
        // ---------- DOM ----------
        _build() {
          const host = this.opts.host || document.body;
          const root = el("div", "four-editor-root");
          root.setAttribute("role", "complementary");
          root.setAttribute("aria-label", "Four.js scene editor");
          const style = el("style");
          style.textContent = CSS;
          root.appendChild(style);
          const head = el("div", "four-editor-head");
          const title = el("div", "four-editor-title", "FOUR.JS ");
          title.appendChild(el("span", null, "// SCENE EDITOR"));
          this._count = el("span", "four-editor-count", "0 entities");
          const close = el("button", "four-editor-x", "\xD7");
          close.title = "Hide editor (F1 or ~)";
          close.addEventListener("click", () => this.hide());
          head.append(title, this._count, close);
          root.appendChild(head);
          const listSec = this._section(root, "Entities");
          this._list = el("div", "four-editor-list");
          listSec.appendChild(this._list);
          const createSec = this._section(root, "Create");
          const mkAddRow = (options, label, fn) => {
            const row = el("div", "four-editor-row");
            row.style.marginBottom = "6px";
            const sel = el("select", "four-editor-select");
            sel.setAttribute("aria-label", label);
            for (const o of options) {
              const opt = el("option", null, o);
              opt.value = o;
              sel.appendChild(opt);
            }
            const btn = el("button", "four-editor-btn", `+ ${label}`);
            btn.addEventListener("click", () => fn(sel.value));
            row.append(sel, btn);
            createSec.appendChild(row);
            return sel;
          };
          mkAddRow(
            ["Cube", "Sphere", "Cylinder", "Cone", "Torus", "TorusKnot", "Capsule", "Plane", "Icosphere"],
            "Primitive",
            (name) => this.addPrimitive(name)
          );
          mkAddRow(
            ["point", "spot", "sun", "ambient", "hemisphere"],
            "Light",
            (type) => this.addLight(type)
          );
          const editRow = el("div", "four-editor-row");
          const dupBtn = el("button", "four-editor-btn", "Duplicate");
          dupBtn.addEventListener("click", () => this.duplicateSelected());
          const delBtn = el("button", "four-editor-btn", "Delete");
          delBtn.addEventListener("click", () => this.deleteSelected());
          editRow.append(dupBtn, delBtn);
          createSec.appendChild(editRow);
          const gizSec = this._section(root, "Gizmo \u2014 drag on canvas");
          const modes = el("div", "four-editor-row");
          this._modeBtns = {};
          for (const [mode, label] of [["move", "Move"], ["rotate", "Rotate"], ["scale", "Scale"]]) {
            const b = el("button", "four-editor-btn", label);
            b.addEventListener("click", () => this.setMode(mode));
            this._modeBtns[mode] = b;
            modes.appendChild(b);
          }
          gizSec.appendChild(modes);
          const trSec = this._section(root, "Transform");
          this._selName = el("output", null, "\u2014");
          trSec.querySelector(".four-editor-label").appendChild(this._selName);
          this._fields = {};
          for (const [key, label, step] of [["pos", "Position", "0.1"], ["rot", "Rotation\xB0", "1"], ["scale", "Scale", "0.05"]]) {
            const row = el("div", "four-editor-vec");
            row.appendChild(el("span", null, label));
            this._fields[key] = [0, 1, 2].map((axis) => {
              const input = el("input", "four-editor-num");
              input.type = "number";
              input.step = step;
              input.setAttribute("aria-label", `${label} ${"XYZ"[axis]}`);
              input.addEventListener("input", () => this._applyField(key));
              row.appendChild(input);
              return input;
            });
            trSec.appendChild(row);
          }
          this._transformSec = trSec;
          this._matSec = this._section(root, "Material");
          const colors = el("div", "four-editor-colors");
          this._colorInput = this._colorField(colors, "Color");
          this._emissiveInput = this._colorField(colors, "Emissive");
          this._matSec.appendChild(colors);
          this._matSliders = {
            metallic: this._slider(this._matSec, "Metallic", 0, 1, 0.01),
            roughness: this._slider(this._matSec, "Roughness", 0.02, 1, 0.01),
            emissiveIntensity: this._slider(this._matSec, "Emissive \xD7", 0, 8, 0.05)
          };
          this._matNote = el("div", "four-editor-note");
          this._matSec.appendChild(this._matNote);
          this._colorInput.addEventListener("input", () => this._applyMaterial());
          this._emissiveInput.addEventListener("input", () => this._applyMaterial());
          for (const s of Object.values(this._matSliders)) {
            s.input.addEventListener("input", () => this._applyMaterial());
          }
          this._animSec = this._section(root, "Animation");
          const animRow = el("div", "four-editor-row");
          this._animBtn = el("button", "four-editor-btn four-editor-primary", "\u25B6 Play");
          this._animBtn.addEventListener("click", () => this._toggleAnim());
          animRow.appendChild(this._animBtn);
          this._animSec.appendChild(animRow);
          this._clipRow = el("div", "four-editor-clips");
          this._animSec.appendChild(this._clipRow);
          const lightSec = this._section(root, "Lighting");
          this._lightSliders = {
            sun: this._slider(lightSec, "Sun intensity", 0, 6, 0.05),
            fog: this._slider(lightSec, "Fog density", 0, 0.05, 5e-4)
          };
          if (typeof this.engine?.exposure === "number") {
            this._lightSliders.exposure = this._slider(lightSec, "Exposure", 0.2, 2.5, 0.01);
          }
          this._lightSliders.sun.input.addEventListener("input", (e) => this._applySun(parseFloat(e.target.value)));
          this._lightSliders.fog.input.addEventListener("input", (e) => {
            const scene = this.engine?.scene;
            if (scene) {
              scene.fog = scene.fog || {};
              scene.fog.density = num2(parseFloat(e.target.value), 0, 0, 1);
            }
            this._syncLighting();
          });
          this._lightSliders.exposure?.input.addEventListener("input", (e) => {
            if (this.engine) this.engine.exposure = num2(parseFloat(e.target.value), 1, 0.05, 8);
            this._syncLighting();
          });
          const postSec = this._section(root, "Post");
          this._postSliders = {
            bloomStrength: this._slider(postSec, "Bloom", 0, 2.5, 0.01),
            vignette: this._slider(postSec, "Vignette", 0, 0.8, 0.01),
            grain: this._slider(postSec, "Film grain", 0, 0.03, 1e-3)
          };
          for (const [key, s] of Object.entries(this._postSliders)) {
            s.input.addEventListener("input", () => {
              if (this.engine?.preset) this.engine.preset[key] = parseFloat(s.input.value);
              this._syncPost();
            });
          }
          const toggles = el("div", "four-editor-toggles");
          this._postToggles = {};
          for (const [key, label] of [["bloom", "Bloom"], ["shadows", "Shadows"], ["fxaa", "FXAA"], ["volumetric", "Volumetric"]]) {
            const wrap = el("label", "four-editor-toggle");
            const box = el("input");
            box.type = "checkbox";
            box.addEventListener("change", () => {
              if (this.engine) this.engine[key] = box.checked;
            });
            wrap.append(box, el("span", null, label));
            toggles.appendChild(wrap);
            this._postToggles[key] = box;
          }
          postSec.appendChild(toggles);
          const fxSec = this._section(root, "Particles & Audio");
          const fxRow = el("div", "four-editor-row");
          const burstBtn = el("button", "four-editor-btn", "\u2726 Burst");
          burstBtn.title = "Particle burst at the selected entity";
          burstBtn.addEventListener("click", () => this.burst());
          const sfxBtn = el("button", "four-editor-btn", "\u266A SFX");
          sfxBtn.addEventListener("click", () => {
            try {
              this.engine?.audio?.sfx("pickup");
              this._setStatus('Played SFX "pickup".');
            } catch {
              this._setStatus("Audio unavailable.", true);
            }
          });
          this._musicBtn = el("button", "four-editor-btn", "\u25B6 Music");
          this._musicBtn.addEventListener("click", () => this._toggleMusic());
          fxRow.append(burstBtn, sfxBtn, this._musicBtn);
          fxSec.appendChild(fxRow);
          const exSec = this._section(root, "Export");
          const exRow = el("div", "four-editor-row");
          const codeBtn = el("button", "four-editor-btn four-editor-primary", "Export Code");
          codeBtn.addEventListener("click", () => this._exportCodeUI());
          this._glbBtn = el("button", "four-editor-btn", "Export .glb");
          this._glbBtn.addEventListener("click", () => this._exportGLBUI());
          exRow.append(codeBtn, this._glbBtn);
          exSec.appendChild(exRow);
          const capRow = el("div", "four-editor-row");
          capRow.style.marginTop = "6px";
          const capBtn = el("button", "four-editor-btn", "\u{1F4F7} Capture PNG");
          capBtn.addEventListener("click", () => this._captureUI());
          capRow.appendChild(capBtn);
          exSec.appendChild(capRow);
          this._codeArea = el("textarea", "four-editor-code");
          this._codeArea.readOnly = true;
          this._codeArea.spellcheck = false;
          this._codeArea.style.display = "none";
          this._codeArea.setAttribute("aria-label", "Exported Four.js code");
          exSec.appendChild(this._codeArea);
          this._status = el("div", "four-editor-status");
          this._status.setAttribute("role", "status");
          exSec.appendChild(this._status);
          root.appendChild(el(
            "div",
            "four-editor-hint",
            "F1 / ~ toggle \xB7 click entity to pick \xB7 drag selected to move/rotate/scale (Alt = depth, Shift = fine) \xB7 drag elsewhere to orbit"
          ));
          host.appendChild(root);
          this.el = root;
          this._pill = el("button", "four-editor-pill", "EDITOR ~");
          this._pill.title = "Show scene editor (F1 or ~)";
          this._pill.addEventListener("click", () => this.show());
          host.appendChild(this._pill);
          this._ring = el("div", "four-editor-ring");
          this._ring.appendChild(el("span"));
          this._ring.style.display = "none";
          host.appendChild(this._ring);
          this.setMode(this.mode);
        }
        _section(root, label) {
          const sec = el("div", "four-editor-sec");
          sec.appendChild(el("div", "four-editor-label", label));
          root.appendChild(sec);
          return sec;
        }
        _colorField(parent, label) {
          const wrap = el("label", "four-editor-color");
          const input = el("input");
          input.type = "color";
          input.value = "#ffffff";
          wrap.append(input, el("span", null, label));
          parent.appendChild(wrap);
          return input;
        }
        _slider(parent, label, min, max, step) {
          const row = el("div", "four-editor-slider");
          const input = el("input");
          input.type = "range";
          input.min = String(min);
          input.max = String(max);
          input.step = String(step);
          input.setAttribute("aria-label", label);
          const out = el("output", null, "\u2014");
          row.append(el("span", null, label), input, out);
          parent.appendChild(row);
          return { input, out };
        }
        _applyVisibility() {
          if (this.el) this.el.style.display = this.visible ? "" : "none";
          if (this._pill) this._pill.style.display = this.visible ? "none" : "";
          if (this._ring && !this.visible) this._ring.style.display = "none";
        }
        _setStatus(msg, isErr = false) {
          if (!this._status) return;
          this._status.textContent = msg || "";
          this._status.classList.toggle("four-editor-err", !!isErr);
        }
        // ---------- sync ----------
        _syncList(force = false) {
          const list = this._entities();
          this._count.textContent = `${list.length} ${list.length === 1 ? "entity" : "entities"}`;
          const sig = list.map((e) => `${e.id}:${e.name}:${e.visible === false ? 0 : 1}`).join("|") + `#${this.selected?.id ?? ""}`;
          if (!force && sig === this._listSig) return;
          this._listSig = sig;
          this._list.textContent = "";
          if (!list.length) {
            this._list.appendChild(el("div", "four-editor-empty-msg", "Scene is empty \u2014 spawn something, then refresh."));
            return;
          }
          for (const e of list) {
            const item = el("button", "four-editor-item" + (e === this.selected ? " four-editor-sel" : ""));
            const kind = e.light ? e.light.type : e.mesh ? "mesh" : "empty";
            item.appendChild(el(
              "span",
              "four-editor-tag" + (e.light ? " four-editor-light" : e.mesh ? "" : " four-editor-empty"),
              kind
            ));
            item.appendChild(el("span", "four-editor-name", e.name || "Entity"));
            if (e.visible === false) item.appendChild(el("span", "four-editor-hidden-eye", "hidden"));
            item.title = e.name || "Entity";
            item.addEventListener("click", () => this.select(e));
            this._list.appendChild(item);
          }
          this._list.querySelector(".four-editor-sel")?.scrollIntoView({ block: "nearest" });
        }
        _syncInspector(force = false) {
          const e = this.selected;
          const has = !!e;
          this._transformSec.style.opacity = has ? "" : "0.45";
          this._selName.textContent = has ? e.name || "Entity" : "none selected";
          for (const row of Object.values(this._fields)) {
            for (const input of row) input.disabled = !has;
          }
          if (has) {
            const values = {
              pos: e.position || [0, 0, 0],
              rot: quat.toEulerDeg(e.rotation || [0, 0, 0, 1]),
              scale: e.scale || [1, 1, 1]
            };
            for (const [key, inputs] of Object.entries(this._fields)) {
              inputs.forEach((input, i) => {
                if (force || document.activeElement !== input) input.value = fmt(values[key][i], key === "rot" ? 1 : 3);
              });
            }
          }
          const mat = e?.mesh?.material || null;
          this._matSec.style.display = mat ? "" : "none";
          if (mat) {
            if (document.activeElement !== this._colorInput) this._colorInput.value = rgbToHex(mat.color);
            if (document.activeElement !== this._emissiveInput) this._emissiveInput.value = rgbToHex(mat.emissive);
            for (const [key, s] of Object.entries(this._matSliders)) {
              if (document.activeElement !== s.input) s.input.value = String(num2(mat[key], 0));
              s.out.textContent = fmt(mat[key], 2);
            }
            const shared = this._entities().filter((x) => x.mesh?.material === mat).length;
            this._matNote.textContent = shared > 1 ? `Shared material \u2014 edits affect ${shared} entities.` : "";
          }
          this._syncAnimSection();
        }
        _syncLighting() {
          if (!this._lightSliders) return;
          const scene = this.engine?.scene;
          const sunEntity = this._entities().find((e) => e.light?.type === "sun");
          const sun = sunEntity ? sunEntity.light.intensity : scene?.sky?.sunIntensity;
          const set = (s, v, d) => {
            if (!s || !Number.isFinite(v)) return;
            if (document.activeElement !== s.input) s.input.value = String(v);
            s.out.textContent = fmt(v, d);
          };
          set(this._lightSliders.sun, num2(sun, 2.2), 2);
          set(this._lightSliders.fog, num2(scene?.fog?.density, 6e-3), 4);
          set(this._lightSliders.exposure, num2(this.engine?.exposure, 1), 2);
        }
        _applySun(v) {
          const value = num2(v, 2.2, 0, 64);
          const scene = this.engine?.scene;
          if (scene) {
            scene.sky = scene.sky || {};
            scene.sky.sunIntensity = value;
          }
          for (const e of this._entities()) {
            if (e.light?.type === "sun") {
              e.light.intensity = value;
              break;
            }
          }
          this._syncLighting();
        }
        _applyField(key) {
          const e = this.selected;
          if (!e) return;
          const vals = this._fields[key].map((input, i) => {
            const fallback = key === "pos" ? e.position?.[i] : key === "scale" ? e.scale?.[i] : 0;
            return num2(parseFloat(input.value), num2(fallback, key === "scale" ? 1 : 0));
          });
          if (key === "pos") e.position = vals;
          else if (key === "scale") e.scale = vals.map((v) => clamp(v, 1e-4, 1e6));
          else e.rotation = quat.fromEulerDeg(vals);
          this.engine?.scene?.touch?.(e);
        }
        _applyMaterial() {
          const mat = this.selected?.mesh?.material;
          if (!mat) return;
          try {
            mat.color = hexToRgb(this._colorInput.value);
            mat.emissive = hexToRgb(this._emissiveInput.value);
            for (const [key, s] of Object.entries(this._matSliders)) {
              mat[key] = parseFloat(s.input.value);
              s.out.textContent = fmt(mat[key], 2);
            }
          } catch {
          }
        }
        // ---------- animation preview ----------
        _animators() {
          const out = [];
          const seen = /* @__PURE__ */ new Set();
          const push = (animator, entity, registered) => {
            if (animator && typeof animator === "object" && !seen.has(animator)) {
              seen.add(animator);
              out.push({ animator, entity: entity || null, registered });
            }
          };
          push(this.selected?.userData?.animator, this.selected, false);
          const reg = this.engine?.animators;
          try {
            if (reg instanceof Map) for (const [k, v] of reg) push(v?.animator || v, v?.entity || (typeof k === "object" ? k : null), true);
            else if (reg instanceof Set || Array.isArray(reg)) {
              for (const v of reg) push(v?.animator || v, v?.entity || v?.target || null, true);
            } else if (reg && typeof reg === "object") {
              for (const v of Object.values(reg)) push(v?.animator || v, v?.entity || null, true);
            }
          } catch {
          }
          if (out[0] && reg) {
            const flat = reg instanceof Map || reg instanceof Set || Array.isArray(reg) ? [...reg.values?.() || reg] : Object.values(reg);
            if (flat.some((v) => v === out[0].animator || v?.animator === out[0].animator)) out[0].registered = true;
          }
          return out;
        }
        _clipNames(animator) {
          const src = animator?.clips ?? animator?.clipNames ?? animator?.animations ?? animator?.actions;
          try {
            if (src instanceof Map) return [...src.keys()].map(String);
            if (Array.isArray(src)) return src.map((c) => String(c?.name ?? c)).filter(Boolean);
            if (src && typeof src === "object") return Object.keys(src);
          } catch {
          }
          return [];
        }
        _currentClip(animator) {
          const c = animator?.currentClip ?? animator?.current ?? animator?.clip ?? animator?.playingClip;
          return typeof c === "string" ? c : c?.name ? String(c.name) : null;
        }
        _syncAnimSection() {
          const found = this._animators()[0] || null;
          const changed = found?.animator !== this._animator || found?.entity !== this._animEntity;
          this._animator = found?.animator || null;
          this._animEntity = found?.entity || this.selected;
          this._animRegistered = !!found?.registered;
          this._animSec.style.display = this._animator ? "" : "none";
          if (!this._animator) {
            this._animPlaying = false;
            return;
          }
          if (changed) this._animPlaying = false;
          this._animBtn.textContent = this._animPlaying ? "\u23F8 Pause" : "\u25B6 Play";
          const clips = this._clipNames(this._animator);
          const sig = clips.join("|") + "#" + (this._currentClip(this._animator) || "");
          if (sig !== this._clipSig) {
            this._clipSig = sig;
            this._clipRow.textContent = "";
            for (const name of clips) {
              const b = el("button", "four-editor-btn" + (name === this._currentClip(this._animator) ? " four-editor-on" : ""), name);
              b.addEventListener("click", () => this._playClip(name));
              this._clipRow.appendChild(b);
            }
            if (!clips.length) {
              this._clipRow.appendChild(el("span", "four-editor-empty-msg", "Animator has no named clips."));
            }
          }
        }
        _playClip(name) {
          const a = this._animator;
          if (!a) return;
          try {
            if (typeof a.play === "function") a.play(name);
            else if (typeof a.playClip === "function") a.playClip(name);
            else if (typeof a.setClip === "function") a.setClip(name);
            else a.current = name;
          } catch (err) {
            this._setStatus(`Clip "${name}" failed: ${err?.message || err}`, true);
            return;
          }
          this._animPlaying = true;
          this._setAnimPaused(false);
          this._clipSig = "";
          this._syncAnimSection();
        }
        _setAnimPaused(paused) {
          const a = this._animator;
          if (!a) return;
          try {
            if (paused && typeof a.pause === "function") a.pause();
            else if (!paused && typeof a.resume === "function") a.resume();
            else if (!paused && typeof a.play === "function" && this._currentClip(a)) a.play(this._currentClip(a));
            if ("paused" in a) a.paused = paused;
            if ("playing" in a) a.playing = !paused;
          } catch {
          }
        }
        _toggleAnim() {
          if (!this._animator) return;
          if (!this._animPlaying && !this._currentClip(this._animator)) {
            const first = this._clipNames(this._animator)[0];
            if (first) {
              this._playClip(first);
              return;
            }
          }
          this._animPlaying = !this._animPlaying;
          this._setAnimPaused(!this._animPlaying);
          this._syncAnimSection();
        }
        // ---------- input: toggle keys, picking, gizmo drag ----------
        _bind() {
          const canvas = this.engine?.canvas;
          this._onKey = (e) => {
            if (this.opts.toggleKey === false || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.code !== "F1" && e.code !== "Backquote") return;
            const t = e.target;
            if (e.code === "Backquote" && t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
            e.preventDefault();
            this.toggle();
          };
          window.addEventListener("keydown", this._onKey);
          this._onDown = (e) => {
            if (!this.visible || e.button !== 0) return;
            this._downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
            const hit = this.pick(e.clientX, e.clientY, 56);
            if (hit) {
              if (hit !== this.selected) this.select(hit);
              this._drag = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                pos: [...hit.position || [0, 0, 0]],
                rot: [...hit.rotation || [0, 0, 0, 1]],
                scale: [...hit.scale || [1, 1, 1]]
              };
              e.preventDefault();
              e.stopPropagation();
              try {
                canvas.setPointerCapture?.(e.pointerId);
              } catch {
              }
            }
          };
          this._onMove = (e) => {
            const d = this._drag;
            if (!d || !this.selected || d.id != null && e.pointerId !== d.id) return;
            const dx = e.clientX - d.x, dy = e.clientY - d.y;
            const fine = e.shiftKey ? 0.25 : 1;
            const ent = this.selected;
            if (this.mode === "move") {
              const cam = this.engine?.camera;
              const view = cam?.view;
              const right = view ? [view[0], view[4], view[8]] : [1, 0, 0];
              const up = view ? [view[1], view[5], view[9]] : [0, 1, 0];
              const fwd = view ? [-view[2], -view[6], -view[10]] : [0, 0, -1];
              const rect = canvas?.getBoundingClientRect?.();
              const dist = num2(cam?.dist, 13, 0.2, 500);
              const perPx = 2 * dist * Math.tan((cam?.fov || 52) * Math.PI / 360) / Math.max(1, rect?.height || 600) * fine;
              const along = e.altKey ? fwd : up;
              const amt = e.altKey ? -dy : -dy;
              ent.position = [0, 1, 2].map((i) => d.pos[i] + (right[i] * dx + along[i] * amt) * perPx);
            } else if (this.mode === "rotate") {
              const view = this.engine?.camera?.view;
              const right = view ? [view[0], view[4], view[8]] : [1, 0, 0];
              const yaw = quat.fromAxisAngle([0, 1, 0], dx * 0.01 * fine);
              const pitch = quat.fromAxisAngle(right, dy * 0.01 * fine);
              ent.rotation = quat.mul(pitch, quat.mul(yaw, d.rot));
            } else {
              const f = Math.exp((dx - dy) * 5e-3 * fine);
              ent.scale = d.scale.map((v) => clamp(v * f, 1e-4, 1e6));
            }
            this.engine?.scene?.touch?.(ent);
            this._syncInspector();
          };
          this._onUp = (e) => {
            const wasDrag = !!this._drag;
            this._drag = null;
            if (!this.visible || wasDrag || !this._downAt) {
              this._downAt = null;
              return;
            }
            const moved = Math.hypot(e.clientX - this._downAt.x, e.clientY - this._downAt.y);
            const quick = performance.now() - this._downAt.t < 500;
            this._downAt = null;
            if (moved < 6 && quick) {
              const hit = this.pick(e.clientX, e.clientY, 90);
              if (hit) this.select(hit);
            }
          };
          canvas?.addEventListener?.("pointerdown", this._onDown, true);
          window.addEventListener("pointermove", this._onMove, true);
          window.addEventListener("pointerup", this._onUp, true);
          this._unbind = () => {
            window.removeEventListener("keydown", this._onKey);
            canvas?.removeEventListener?.("pointerdown", this._onDown, true);
            window.removeEventListener("pointermove", this._onMove, true);
            window.removeEventListener("pointerup", this._onUp, true);
          };
        }
        _tick(dt, t) {
          if (this._animPlaying && this._animator && !this._animRegistered && typeof this._animator.update === "function" && dt > 0) {
            try {
              this._animator.update(dt, this._animEntity || this.selected);
            } catch {
              this._animPlaying = false;
              this._syncAnimSection();
            }
          }
          if (!this.visible) return;
          if (this.selected && this._ring) {
            const p = this._project(this._worldPos(this.selected));
            if (p) {
              this._ring.style.display = "";
              this._ring.style.left = `${p.x}px`;
              this._ring.style.top = `${p.y}px`;
              const label = this._ring.firstChild;
              if (label && label.textContent !== (this.selected.name || "")) {
                label.textContent = this.selected.name || "";
              }
            } else this._ring.style.display = "none";
          } else if (this._ring) this._ring.style.display = "none";
          if (t - this._lastSync > 400) {
            this._lastSync = t;
            this.refresh();
          }
        }
        // ---------- export ----------
        _geoName(e) {
          const known = e.userData?.geoName || e.userData?.geometryName || e.mesh?.geo?.name;
          if (known && GEO_NAMES.includes(known)) return { name: known, known: true };
          const hit = GEO_NAMES.find((g) => new RegExp(g, "i").test(e.name || ""));
          return { name: hit || "Cube", known: false };
        }
        /** Copy-pasteable Four.js code that rebuilds the current scene. */
        exportCode() {
          const scene = this.engine?.scene;
          const lines = [
            "// Exported from the Four.js SceneEditor \u2014 paste into your project.",
            "import * as FOUR from 'four.js';",
            "const app = FOUR.create('#c');"
          ];
          if (Number.isFinite(scene?.sky?.sunIntensity)) {
            lines.push(`app.scene.sky.sunIntensity = ${fmt(scene.sky.sunIntensity)};`);
          }
          if (Number.isFinite(scene?.fog?.density)) {
            lines.push(`app.scene.fog.density = ${fmt(scene.fog.density, 5)};`);
          }
          if (typeof this.engine?.exposure === "number") {
            lines.push(`app.exposure = ${fmt(this.engine.exposure)};`);
          }
          const preset = this.engine?.preset;
          if (preset) {
            lines.push(`app.preset.bloomStrength = ${fmt(preset.bloomStrength ?? 1)}; app.preset.vignette = ${fmt(preset.vignette ?? 0.26)}; app.preset.grain = ${fmt(preset.grain ?? 4e-3, 4)};`);
            lines.push(`app.bloom = ${this.engine.bloom !== false}; app.shadows = ${this.engine.shadows !== false}; app.fxaa = ${this.engine.fxaa !== false}; app.volumetric = ${this.engine.volumetric !== false};`);
          }
          lines.push("");
          let approximated = false;
          for (const e of this._entities()) {
            const name = JSON.stringify(e.name || "Entity");
            if (e.light) {
              const l = e.light;
              lines.push(`app.addLight(${JSON.stringify(l.type)}, { name: ${name}, color: ${arr(l.color)}, intensity: ${fmt(l.intensity)}, range: ${fmt(l.range)}, direction: ${arr(l.direction)}, position: ${arr(e.position)} });`);
              continue;
            }
            if (!e.mesh) {
              lines.push(`// ${e.name || "Entity"}: empty entity (no mesh/light) \u2014 skipped`);
              continue;
            }
            const geo2 = this._geoName(e);
            let scale = [...e.scale || [1, 1, 1]];
            if (!geo2.known) {
              approximated = true;
              const aabb = e.mesh.geo?.aabb;
              if (aabb) scale = scale.map((v, i) => v * Math.max(1e-3, aabb[1][i] - aabb[0][i] || 1));
            }
            const m = e.mesh.material || {};
            const mat = [
              `color: ${arr(m.color)}`,
              `metallic: ${fmt(m.metallic ?? 0)}`,
              `roughness: ${fmt(m.roughness ?? 0.55)}`
            ];
            const emissive = m.emissive || [0, 0, 0];
            if (emissive.some((c) => c > 1e-3) && (m.emissiveIntensity ?? 1) > 0) {
              mat.push(`emissive: ${arr(emissive)}`, `emissiveIntensity: ${fmt(m.emissiveIntensity ?? 1)}`);
            }
            if ((m.opacity ?? 1) < 0.999) mat.push(`opacity: ${fmt(m.opacity)}`);
            lines.push(
              `app.spawn({ name: ${name}, geoName: ${JSON.stringify(geo2.name)}, position: ${arr(e.position)}, rotation: ${arr(e.rotation)}, scale: ${arr(scale)}, material: { ${mat.join(", ")} } });`
            );
          }
          if (approximated) {
            lines.push("", "// Note: entities without a known geoName were approximated as unit Cubes sized from their bounds \u2014 swap geoName for the real geometry.");
          }
          if (!this._entities().length) lines.push("// (scene was empty)");
          return lines.join("\n") + "\n";
        }
        async _exportCodeUI() {
          const code = this.exportCode();
          this._codeArea.value = code;
          this._codeArea.style.display = "";
          let copied = false;
          try {
            await navigator.clipboard.writeText(code);
            copied = true;
          } catch {
            try {
              this._codeArea.select();
              copied = document.execCommand?.("copy");
            } catch {
              copied = false;
            }
          }
          this._setStatus(copied ? "Code copied to clipboard." : "Code ready below \u2014 select all and copy.");
          return code;
        }
        /** Resolve the GLB exporter and return an ArrayBuffer (or Blob/Uint8Array). */
        async exportGLB() {
          let fn = this.opts.exportGLB || this.engine?.exportGLB || globalThis.FOUR?.exportGLB;
          if (typeof fn !== "function") {
            const mod = await Promise.resolve().then(() => (init_gltf(), gltf_exports));
            fn = mod.exportGLB || mod.default;
          }
          if (typeof fn !== "function") throw new Error("exportGLB not found in src/gltf.js");
          return fn(this._entities(), this.engine);
        }
        async _exportGLBUI() {
          this._glbBtn.disabled = true;
          this._setStatus("Exporting .glb\u2026");
          try {
            const data = await this.exportGLB();
            const blob = data instanceof Blob ? data : new Blob([data], { type: "model/gltf-binary" });
            const url = URL.createObjectURL(blob);
            const a = el("a");
            a.href = url;
            a.download = this.opts.glbFilename || "four-scene.glb";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4e3);
            this._setStatus(`Downloaded ${a.download} (${Math.max(1, Math.round(blob.size / 1024))} KB).`);
          } catch (err) {
            this._setStatus(`.glb export unavailable: ${err?.message || err}`, true);
          } finally {
            this._glbBtn.disabled = false;
          }
        }
      };
      editor_default = SceneEditor;
    }
  });

  // src/animation.js
  var animation_exports = {};
  __export(animation_exports, {
    AnimationClip: () => AnimationClip,
    Animator: () => Animator,
    LOWER_BODY_BONES: () => LOWER_BODY_BONES,
    STANDARD_BONES: () => STANDARD_BONES,
    UPPER_BODY_BONES: () => UPPER_BODY_BONES,
    createFightClips: () => createFightClips
  });
  function sanitizeChannelValue(channel, v) {
    if (channel === "rotation") return quatNorm(v);
    if (channel === "scale") return vec3(v, [1, 1, 1]);
    return vec3(v, [0, 0, 0]);
  }
  function blendChannel(channel, a, b, t) {
    if (channel === "rotation") return quat.slerp(quatNorm(a), quatNorm(b), clamp(t, 0, 1));
    return v3.lerp(vec3(a), vec3(b), t);
  }
  function sampleKeys(keys, t, channel) {
    if (t <= keys[0].t) return [...keys[0].v];
    const last = keys[keys.length - 1];
    if (t >= last.t) return [...last.v];
    let lo = 0, hi = keys.length - 1;
    while (hi - lo > 1) {
      const mid = lo + hi >> 1;
      if (keys[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const a = keys[lo], b = keys[hi];
    const span = b.t - a.t;
    const f = span > EPS ? (t - a.t) / span : 0;
    return blendChannel(channel, a.v, b.v, f);
  }
  function resolveMask(mask, layer) {
    if (mask === void 0) {
      if (layer === "upper") return new Set(UPPER_BODY_BONES);
      if (layer === "lower") return new Set(LOWER_BODY_BONES);
      return null;
    }
    if (mask === null) return null;
    if (mask === "upper" || mask === "upperBody") return new Set(UPPER_BODY_BONES);
    if (mask === "lower" || mask === "lowerBody") return new Set(LOWER_BODY_BONES);
    if (Array.isArray(mask)) return new Set(mask.filter((m) => typeof m === "string"));
    if (typeof mask === "string") return /* @__PURE__ */ new Set([mask]);
    return null;
  }
  function blendPoseInto(acc, layerPose, mask, weight) {
    for (const [bone, entry] of Object.entries(layerPose)) {
      if (mask && !mask.has(bone)) continue;
      const target = acc[bone] || (acc[bone] = {});
      for (const ch of CHANNELS) {
        if (!entry[ch]) continue;
        target[ch] = target[ch] && weight < 1 ? blendChannel(ch, target[ch], entry[ch], weight) : [...entry[ch]];
      }
    }
  }
  function pitchBone(pose, name, delta) {
    const entry = pose[name] || (pose[name] = {});
    const q = quat.fromAxisAngle([1, 0, 0], delta);
    entry.rotation = quatNorm(quat.mul(q, quatNorm(entry.rotation)));
  }
  function rotateVec(q, v) {
    const [x, y, z, w] = quatNorm(q);
    const uv = v3.cross([x, y, z], v);
    const uuv = v3.cross([x, y, z], uv);
    return v3.add(v, v3.add(v3.scale(uv, 2 * w), v3.scale(uuv, 2)));
  }
  function fixArmsForTPose(tracks) {
    const qL = quat.fromAxisAngle([0, 0, 1], -Math.PI / 2);
    const qR = quat.fromAxisAngle([0, 0, 1], Math.PI / 2);
    const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
    const conv = {
      UpperArmL: (q) => quat.mul(q, qL),
      ForearmL: (q) => quat.mul(inv(qL), quat.mul(q, qL)),
      HandL: (q) => quat.mul(inv(qL), quat.mul(q, qL)),
      UpperArmR: (q) => quat.mul(q, qR),
      ForearmR: (q) => quat.mul(inv(qR), quat.mul(q, qR)),
      HandR: (q) => quat.mul(inv(qR), quat.mul(q, qR))
    };
    for (const [bone, fn] of Object.entries(conv)) {
      const track = tracks[bone];
      if (track?.rotations) track.rotations = track.rotations.map((q) => quatNorm(fn(q)));
    }
    return tracks;
  }
  function rotTrack(keys) {
    return {
      times: keys.map((k) => k[0]),
      rotations: keys.map((k) => quat.fromEulerDeg(k[1]))
    };
  }
  function posTrack(keys) {
    return { times: keys.map((k) => k[0]), positions: keys.map((k) => k[1]) };
  }
  function mergeTracks(...parts) {
    const out = {};
    for (const part of parts) {
      for (const [bone, track] of Object.entries(part)) {
        if (!out[bone]) {
          out[bone] = track;
          continue;
        }
        out[bone] = { times: out[bone].times, ...out[bone], ...track, times: out[bone].times };
      }
    }
    return out;
  }
  function createFightClips() {
    const idle = fightClip({
      name: "idle",
      duration: 2.4,
      loop: true,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.02, 0]], [0.6, [0, -0.045, 0]], [1.2, [0, -0.02, 0]], [1.8, [0, -0.045, 0]], [2.4, [0, -0.02, 0]]]) },
        guardTracks([0, 2.4], {
          Chest: [[0, [8, -14, 0]], [1.2, [11, -12, 0]], [2.4, [8, -14, 0]]],
          Spine: [[0, [6, -8, 0]], [1.2, [8, -7, 0]], [2.4, [6, -8, 0]]],
          Head: [[0, [-6, 12, 0]], [1.2, [-8, 11, 0]], [2.4, [-6, 12, 0]]],
          UpperArmL: [[0, [-30, 0, 7]], [0.6, [-34, 0, 9]], [1.2, [-30, 0, 7]], [1.8, [-34, 0, 9]], [2.4, [-30, 0, 7]]],
          ForearmL: [[0, [-98, 0, 0]], [0.6, [-104, 0, 0]], [1.2, [-98, 0, 0]], [1.8, [-104, 0, 0]], [2.4, [-98, 0, 0]]],
          UpperArmR: [[0, [-26, 0, -7]], [0.6, [-30, 0, -9]], [1.2, [-26, 0, -7]], [1.8, [-30, 0, -9]], [2.4, [-26, 0, -7]]],
          ForearmR: [[0, [-102, 0, 0]], [0.6, [-108, 0, 0]], [1.2, [-102, 0, 0]], [1.8, [-108, 0, 0]], [2.4, [-102, 0, 0]]],
          ThighL: [[0, [-14, 0, 4]], [0.6, [-17, 0, 4]], [1.2, [-14, 0, 4]], [1.8, [-17, 0, 4]], [2.4, [-14, 0, 4]]],
          ShinL: [[0, [20, 0, 0]], [0.6, [24, 0, 0]], [1.2, [20, 0, 0]], [1.8, [24, 0, 0]], [2.4, [20, 0, 0]]],
          ThighR: [[0, [-10, 0, -4]], [0.6, [-13, 0, -4]], [1.2, [-10, 0, -4]], [1.8, [-13, 0, -4]], [2.4, [-10, 0, -4]]],
          ShinR: [[0, [16, 0, 0]], [0.6, [20, 0, 0]], [1.2, [16, 0, 0]], [1.8, [20, 0, 0]], [2.4, [16, 0, 0]]]
        })
      )
    });
    const run = fightClip({
      name: "run",
      duration: 0.72,
      loop: true,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.02, 0]], [0.18, [0, 0.03, 0.55]], [0.36, [0, -0.02, 1.1]], [0.54, [0, 0.03, 1.65]], [0.72, [0, -0.02, 2.2]]]) },
        {
          Hips: rotTrack([[0, [6, -9, 2]], [0.18, [6, 0, -2]], [0.36, [6, 9, -2]], [0.54, [6, 0, 2]], [0.72, [6, -9, 2]]]),
          Spine: rotTrack([[0, [8, 6, 0]], [0.36, [8, -6, 0]], [0.72, [8, 6, 0]]]),
          Chest: rotTrack([[0, [12, 10, 0]], [0.18, [13, 0, 0]], [0.36, [12, -10, 0]], [0.54, [13, 0, 0]], [0.72, [12, 10, 0]]]),
          Head: rotTrack([[0, [-10, -6, 0]], [0.36, [-10, 6, 0]], [0.72, [-10, -6, 0]]]),
          ShoulderL: rotTrack([[0, [0, 0, 3]], [0.72, [0, 0, 3]]]),
          UpperArmL: rotTrack([[0, [34, 0, 10]], [0.18, [-18, 0, 10]], [0.36, [-64, 0, 10]], [0.54, [-18, 0, 10]], [0.72, [34, 0, 10]]]),
          ForearmL: rotTrack([[0, [-62, 0, 0]], [0.36, [-88, 0, 0]], [0.72, [-62, 0, 0]]]),
          HandL: rotTrack([[0, [-8, 0, 0]], [0.72, [-8, 0, 0]]]),
          ShoulderR: rotTrack([[0, [0, 0, -3]], [0.72, [0, 0, -3]]]),
          UpperArmR: rotTrack([[0, [-64, 0, -10]], [0.18, [-18, 0, -10]], [0.36, [34, 0, -10]], [0.54, [-18, 0, -10]], [0.72, [-64, 0, -10]]]),
          ForearmR: rotTrack([[0, [-88, 0, 0]], [0.36, [-62, 0, 0]], [0.72, [-88, 0, 0]]]),
          HandR: rotTrack([[0, [-8, 0, 0]], [0.72, [-8, 0, 0]]]),
          ThighL: rotTrack([[0, [-58, 0, 2]], [0.18, [-6, 0, 2]], [0.36, [38, 0, 2]], [0.54, [-34, 0, 2]], [0.72, [-58, 0, 2]]]),
          ShinL: rotTrack([[0, [26, 0, 0]], [0.18, [14, 0, 0]], [0.36, [52, 0, 0]], [0.54, [96, 0, 0]], [0.72, [26, 0, 0]]]),
          FootL: rotTrack([[0, [18, 4, 0]], [0.18, [-8, 4, 0]], [0.36, [34, 4, 0]], [0.54, [10, 4, 0]], [0.72, [18, 4, 0]]]),
          ToeL: rotTrack([[0, [-14, 0, 0]], [0.18, [8, 0, 0]], [0.72, [-14, 0, 0]]]),
          ThighR: rotTrack([[0, [38, 0, -2]], [0.18, [-34, 0, -2]], [0.36, [-58, 0, -2]], [0.54, [-6, 0, -2]], [0.72, [38, 0, -2]]]),
          ShinR: rotTrack([[0, [52, 0, 0]], [0.18, [96, 0, 0]], [0.36, [26, 0, 0]], [0.54, [14, 0, 0]], [0.72, [52, 0, 0]]]),
          FootR: rotTrack([[0, [34, -4, 0]], [0.18, [10, -4, 0]], [0.36, [18, -4, 0]], [0.54, [-8, -4, 0]], [0.72, [34, -4, 0]]]),
          ToeR: rotTrack([[0, [8, 0, 0]], [0.36, [-14, 0, 0]], [0.72, [8, 0, 0]]])
        }
      )
    });
    const punch = fightClip({
      name: "punch",
      duration: 0.45,
      loop: false,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.03, 0]], [0.1, [0, -0.04, -0.02]], [0.2, [0, -0.02, 0.09]], [0.28, [0, -0.02, 0.09]], [0.45, [0, -0.03, 0]]]) },
        guardTracks([0, 0.45], {
          Hips: [[0, GUARD2.Hips], [0.1, [4, -4, 0]], [0.2, [5, -17, 0]], [0.28, [5, -17, 0]], [0.45, GUARD2.Hips]],
          Chest: [[0, GUARD2.Chest], [0.1, [7, -6, 0]], [0.2, [10, -27, 0]], [0.28, [10, -27, 0]], [0.45, GUARD2.Chest]],
          Head: [[0, GUARD2.Head], [0.2, [-8, 22, 0]], [0.45, GUARD2.Head]],
          UpperArmL: [[0, GUARD2.UpperArmL], [0.1, [-24, 0, 10]], [0.2, [-88, 0, 4]], [0.28, [-88, 0, 4]], [0.45, GUARD2.UpperArmL]],
          ForearmL: [[0, GUARD2.ForearmL], [0.1, [-86, 0, 0]], [0.2, [-4, 0, 0]], [0.28, [-4, 0, 0]], [0.45, GUARD2.ForearmL]],
          HandL: [[0, GUARD2.HandL], [0.2, [0, 0, 0]], [0.45, GUARD2.HandL]],
          UpperArmR: [[0, GUARD2.UpperArmR], [0.2, [-22, 0, -10]], [0.45, GUARD2.UpperArmR]],
          ForearmR: [[0, GUARD2.ForearmR], [0.2, [-112, 0, 0]], [0.45, GUARD2.ForearmR]],
          ThighL: [[0, GUARD2.ThighL], [0.2, [-20, 0, 4]], [0.45, GUARD2.ThighL]],
          ShinL: [[0, GUARD2.ShinL], [0.2, [26, 0, 0]], [0.45, GUARD2.ShinL]],
          FootR: [[0, GUARD2.FootR], [0.2, [22, -18, 0]], [0.45, GUARD2.FootR]]
        })
      )
    });
    const kick = fightClip({
      name: "kick",
      duration: 0.6,
      loop: false,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.03, 0]], [0.16, [0, -0.05, -0.03]], [0.3, [0, -0.01, 0.05]], [0.4, [0, -0.01, 0.05]], [0.6, [0, -0.03, 0]]]) },
        guardTracks([0, 0.6], {
          Hips: [[0, GUARD2.Hips], [0.16, [2, -13, 0]], [0.3, [-2, -14, 0]], [0.4, [-2, -14, 0]], [0.6, GUARD2.Hips]],
          Chest: [[0, GUARD2.Chest], [0.16, [4, -16, 0]], [0.3, [-8, -18, 0]], [0.4, [-8, -18, 0]], [0.6, GUARD2.Chest]],
          Head: [[0, GUARD2.Head], [0.3, [2, 16, 0]], [0.6, GUARD2.Head]],
          UpperArmL: [[0, GUARD2.UpperArmL], [0.3, [-52, 0, 26]], [0.6, GUARD2.UpperArmL]],
          ForearmL: [[0, GUARD2.ForearmL], [0.3, [-40, 0, 0]], [0.6, GUARD2.ForearmL]],
          UpperArmR: [[0, GUARD2.UpperArmR], [0.3, [28, 0, -30]], [0.6, GUARD2.UpperArmR]],
          ForearmR: [[0, GUARD2.ForearmR], [0.3, [-24, 0, 0]], [0.6, GUARD2.ForearmR]],
          ThighL: [[0, GUARD2.ThighL], [0.16, [-18, 0, 4]], [0.3, [-8, 0, 4]], [0.6, GUARD2.ThighL]],
          ShinL: [[0, GUARD2.ShinL], [0.16, [26, 0, 0]], [0.3, [12, 0, 0]], [0.6, GUARD2.ShinL]],
          FootL: [[0, GUARD2.FootL], [0.3, [-4, 14, 0]], [0.6, GUARD2.FootL]],
          ThighR: [[0, GUARD2.ThighR], [0.16, [-74, 0, -4]], [0.3, [-84, 0, -4]], [0.4, [-84, 0, -4]], [0.48, [-70, 0, -4]], [0.6, GUARD2.ThighR]],
          ShinR: [[0, GUARD2.ShinR], [0.16, [92, 0, 0]], [0.3, [6, 0, 0]], [0.4, [6, 0, 0]], [0.48, [88, 0, 0]], [0.6, GUARD2.ShinR]],
          FootR: [[0, GUARD2.FootR], [0.16, [10, -4, 0]], [0.3, [38, -4, 0]], [0.4, [38, -4, 0]], [0.6, GUARD2.FootR]],
          ToeR: [[0, [0, 0, 0]], [0.3, [24, 0, 0]], [0.6, [0, 0, 0]]]
        })
      )
    });
    const hitstun = fightClip({
      name: "hitstun",
      duration: 0.5,
      loop: false,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.03, 0]], [0.08, [0, -0.01, -0.1]], [0.22, [0, -0.06, -0.2]], [0.5, [0, -0.05, -0.14]]]) },
        guardTracks([0, 0.5], {
          Hips: [[0, GUARD2.Hips], [0.08, [-4, -2, 3]], [0.22, [2, 2, 4]], [0.5, [6, -6, 2]]],
          Spine: [[0, GUARD2.Spine], [0.08, [-10, 0, 0]], [0.5, [10, -4, 0]]],
          Chest: [[0, GUARD2.Chest], [0.08, [-18, 4, 6]], [0.22, [-8, 6, 8]], [0.5, [14, -8, 3]]],
          Head: [[0, GUARD2.Head], [0.08, [-28, 4, 8]], [0.22, [-16, 6, 10]], [0.5, [2, 8, 4]]],
          UpperArmL: [[0, GUARD2.UpperArmL], [0.08, [18, 0, 52]], [0.22, [6, 0, 44]], [0.5, [-24, 0, 22]]],
          ForearmL: [[0, GUARD2.ForearmL], [0.08, [-18, 0, 0]], [0.5, [-52, 0, 0]]],
          UpperArmR: [[0, GUARD2.UpperArmR], [0.08, [22, 0, -54]], [0.22, [10, 0, -46]], [0.5, [-20, 0, -24]]],
          ForearmR: [[0, GUARD2.ForearmR], [0.08, [-14, 0, 0]], [0.5, [-56, 0, 0]]],
          ThighL: [[0, GUARD2.ThighL], [0.08, [-4, 0, 6]], [0.22, [-20, 0, 6]], [0.5, [-16, 0, 5]]],
          ShinL: [[0, GUARD2.ShinL], [0.22, [30, 0, 0]], [0.5, [24, 0, 0]]],
          ThighR: [[0, GUARD2.ThighR], [0.08, [8, 0, -6]], [0.22, [-14, 0, -6]], [0.5, [-12, 0, -5]]],
          ShinR: [[0, GUARD2.ShinR], [0.22, [26, 0, 0]], [0.5, [20, 0, 0]]]
        })
      )
    });
    const dash = fightClip({
      name: "dash",
      duration: 0.35,
      loop: false,
      tracks: mergeTracks(
        { Root: posTrack([[0, [0, -0.03, 0]], [0.07, [0, -0.09, 0.1]], [0.18, [0, -0.04, 0.95]], [0.28, [0, -0.06, 1.45]], [0.35, [0, -0.05, 1.6]]]) },
        guardTracks([0, 0.35], {
          Hips: [[0, GUARD2.Hips], [0.07, [10, -6, 0]], [0.18, [14, -14, 0]], [0.35, [8, -12, 0]]],
          Spine: [[0, GUARD2.Spine], [0.18, [16, -8, 0]], [0.35, [10, -8, 0]]],
          Chest: [[0, GUARD2.Chest], [0.07, [18, -10, 0]], [0.18, [30, -16, 0]], [0.35, [16, -14, 0]]],
          Head: [[0, GUARD2.Head], [0.18, [-22, 12, 0]], [0.35, [-12, 12, 0]]],
          UpperArmL: [[0, GUARD2.UpperArmL], [0.18, [42, 0, 18]], [0.35, [-30, 0, 16]]],
          ForearmL: [[0, GUARD2.ForearmL], [0.18, [-16, 0, 0]], [0.35, [-64, 0, 0]]],
          UpperArmR: [[0, GUARD2.UpperArmR], [0.18, [46, 0, -18]], [0.35, [-26, 0, -16]]],
          ForearmR: [[0, GUARD2.ForearmR], [0.18, [-12, 0, 0]], [0.35, [-68, 0, 0]]],
          ThighL: [[0, GUARD2.ThighL], [0.07, [-24, 0, 4]], [0.18, [-46, 0, 4]], [0.35, [-24, 0, 4]]],
          ShinL: [[0, GUARD2.ShinL], [0.18, [34, 0, 0]], [0.35, [30, 0, 0]]],
          FootL: [[0, GUARD2.FootL], [0.18, [16, 8, 0]], [0.35, [-8, 8, 0]]],
          ThighR: [[0, GUARD2.ThighR], [0.07, [-16, 0, -4]], [0.18, [40, 0, -4]], [0.35, [12, 0, -4]]],
          ShinR: [[0, GUARD2.ShinR], [0.18, [18, 0, 0]], [0.35, [14, 0, 0]]],
          FootR: [[0, GUARD2.FootR], [0.18, [36, -8, 0]], [0.35, [10, -8, 0]]]
        })
      )
    });
    return { idle, run, punch, kick, hitstun, dash };
  }
  var STANDARD_BONES, UPPER_BODY_BONES, LOWER_BODY_BONES, STANDARD_PARENT, CHANNELS, TRACK_CHANNELS, AnimationClip, Animator, fightClip, GUARD2, guardTracks;
  var init_animation = __esm({
    "src/animation.js"() {
      init_math();
      STANDARD_BONES = [
        "Root",
        "Hips",
        "Spine",
        "Chest",
        "Head",
        "ShoulderL",
        "UpperArmL",
        "ForearmL",
        "HandL",
        "ShoulderR",
        "UpperArmR",
        "ForearmR",
        "HandR",
        "ThighL",
        "ShinL",
        "FootL",
        "ToeL",
        "ThighR",
        "ShinR",
        "FootR",
        "ToeR"
      ];
      UPPER_BODY_BONES = [
        "Spine",
        "Chest",
        "Head",
        "ShoulderL",
        "UpperArmL",
        "ForearmL",
        "HandL",
        "ShoulderR",
        "UpperArmR",
        "ForearmR",
        "HandR"
      ];
      LOWER_BODY_BONES = [
        "Hips",
        "ThighL",
        "ShinL",
        "FootL",
        "ToeL",
        "ThighR",
        "ShinR",
        "FootR",
        "ToeR"
      ];
      STANDARD_PARENT = {
        Hips: "Root",
        Spine: "Hips",
        Chest: "Spine",
        Head: "Chest",
        ShoulderL: "Chest",
        UpperArmL: "ShoulderL",
        ForearmL: "UpperArmL",
        HandL: "ForearmL",
        ShoulderR: "Chest",
        UpperArmR: "ShoulderR",
        ForearmR: "UpperArmR",
        HandR: "ForearmR",
        ThighL: "Hips",
        ShinL: "ThighL",
        FootL: "ShinL",
        ToeL: "FootL",
        ThighR: "Hips",
        ShinR: "ThighR",
        FootR: "ShinR",
        ToeR: "FootR"
      };
      CHANNELS = ["position", "rotation", "scale"];
      TRACK_CHANNELS = [["positions", "position"], ["rotations", "rotation"], ["scales", "scale"]];
      AnimationClip = class {
        constructor(opts = {}) {
          const o = opts && typeof opts === "object" ? opts : {};
          this.name = typeof o.name === "string" && o.name ? o.name : "clip";
          this.loop = o.loop !== false;
          this.tracks = {};
          let maxTime = 0;
          const src = o.tracks && typeof o.tracks === "object" ? o.tracks : {};
          for (const [bone, track] of Object.entries(src)) {
            if (!track || typeof track !== "object" || !Array.isArray(track.times)) continue;
            const clean = { times: [] };
            for (const [srcKey, channel] of TRACK_CHANNELS) {
              const values = track[srcKey];
              if (!Array.isArray(values) || values.length === 0) continue;
              const keys = [];
              const n2 = Math.min(track.times.length, values.length);
              for (let i = 0; i < n2; i++) {
                const t = track.times[i];
                if (!Number.isFinite(t) || values[i] == null) continue;
                keys.push({ t: Math.max(0, t), v: sanitizeChannelValue(channel, values[i]) });
              }
              if (!keys.length) continue;
              keys.sort((a, b) => a.t - b.t);
              clean[channel] = keys;
              maxTime = Math.max(maxTime, keys[keys.length - 1].t);
            }
            if (CHANNELS.some((ch) => clean[ch])) {
              clean.times = [...new Set(CHANNELS.flatMap((ch) => (clean[ch] || []).map((k) => k.t)))].sort((a, b) => a - b);
              this.tracks[bone] = clean;
            }
          }
          const d = num2(o.duration, NaN);
          this.duration = Number.isFinite(d) && d > 0 ? d : maxTime;
        }
        /** Clip-local time for an elapsed time, honouring loop/clamp. */
        localTime(time, loop = this.loop) {
          const t = num2(time, 0);
          if (!(this.duration > EPS)) return 0;
          if (loop) return (t % this.duration + this.duration) % this.duration;
          return clamp(t, 0, this.duration);
        }
        /**
         * Sample into outPose (created if omitted) and return it. Only bones in
         * this clip are written; other entries in outPose are left untouched.
         * `loopOverride` forces loop/clamp regardless of the clip's own flag.
         */
        sample(time, outPose = {}, loopOverride) {
          const out = outPose && typeof outPose === "object" ? outPose : {};
          const t = this.localTime(time, loopOverride === void 0 ? this.loop : !!loopOverride);
          for (const [bone, track] of Object.entries(this.tracks)) {
            const entry = out[bone] && typeof out[bone] === "object" ? out[bone] : out[bone] = {};
            for (const ch of CHANNELS) {
              const keys = track[ch];
              if (!keys) continue;
              entry[ch] = sampleKeys(keys, t, ch);
            }
          }
          return out;
        }
      };
      Animator = class {
        constructor(rig = null) {
          this.rig = rig || null;
          this.clips = /* @__PURE__ */ new Map();
          this.layers = /* @__PURE__ */ new Map();
          this.current = null;
          this.time = 0;
          this.rootMotion = { delta: [0, 0, 0], velocity: [0, 0, 0], total: [0, 0, 0] };
          this._warned = /* @__PURE__ */ new Set();
          this._poseApplied = false;
          this._footIK = {
            enabled: false,
            groundY: 0,
            maxReach: 0,
            left: { hip: "ThighL", knee: "ShinL", foot: "FootL" },
            right: { hip: "ThighR", knee: "ShinR", foot: "FootR" }
          };
        }
        setRig(rig) {
          this.rig = rig || null;
          return this;
        }
        _warnOnce(key, msg) {
          if (this._warned.has(key)) return;
          this._warned.add(key);
          console.warn(msg);
        }
        /** Register a clip (AnimationClip or plain clip spec) or legacy fn(entity, dt). */
        add(name, clipOrFn) {
          if (typeof name !== "string" || !name) {
            this._warnOnce("add:name", "Four.js Animator.add: name must be a non-empty string");
            return this;
          }
          if (typeof clipOrFn === "function") {
            this.clips.set(name, clipOrFn);
            return this;
          }
          if (clipOrFn instanceof AnimationClip) {
            this.clips.set(name, clipOrFn);
            return this;
          }
          if (clipOrFn && typeof clipOrFn === "object" && typeof clipOrFn.sample === "function") {
            this.clips.set(name, clipOrFn);
            return this;
          }
          if (clipOrFn && typeof clipOrFn === "object" && clipOrFn.tracks) {
            this.clips.set(name, new AnimationClip({ name, ...clipOrFn }));
            return this;
          }
          this._warnOnce(`add:${name}`, `Four.js Animator.add: "${name}" is not a clip or function`);
          return this;
        }
        addClip(nameOrClip, maybeClip) {
          const clip = maybeClip !== void 0 ? maybeClip : nameOrClip;
          const c = clip instanceof AnimationClip ? clip : clip && typeof clip === "object" ? new AnimationClip(clip) : null;
          if (!c) {
            this._warnOnce("addClip", "Four.js Animator.addClip: not a clip");
            return this;
          }
          this.clips.set(maybeClip !== void 0 ? String(nameOrClip) : c.name, c);
          return this;
        }
        has(name) {
          return this.clips.has(name);
        }
        /**
         * Play a clip/function on a layer. opts: fade (s, default 0.12), loop
         * (default: the clip's own loop flag), speed, layer ('base'), mask
         * ('upper'|'lower'|[boneNames]|null), weight (0..1), rootMotion (bool),
         * restart (bool), time (start offset s), onFinish (non-looping clips).
         * Re-playing the clip already running on that layer is a no-op (opts are
         * refreshed) unless restart:true or it had finished — safe to call per frame.
         * Returns true, or false (warned once) for an unknown name.
         */
        play(name, opts = {}) {
          const o = opts && typeof opts === "object" ? opts : {};
          const clip = this.clips.get(name);
          if (clip === void 0) {
            this._warnOnce(`play:${name}`, `Four.js Animator.play: no clip named "${name}"`);
            return false;
          }
          const layerName = typeof o.layer === "string" && o.layer ? o.layer : "base";
          const existing = this.layers.get(layerName);
          const isFn = typeof clip === "function";
          if (existing && !existing.fadingOut && existing.name === name && !o.restart && !existing.finished) {
            existing.speed = clamp(num2(o.speed, existing.speed), -8, 8);
            existing.weight = clamp(num2(o.weight, existing.weight), 0, 1);
            if ("mask" in o) existing.mask = resolveMask(o.mask, layerName);
            if ("loop" in o) existing.loop = !!o.loop;
            if ("rootMotion" in o) existing.rootMotion = !!o.rootMotion;
            this._syncCurrent();
            return true;
          }
          let fromPose = null;
          if (existing && existing.clip && !isFn) fromPose = this._layerPose(existing, null);
          const fade = clamp(num2(o.fade, 0.12), 0, 5);
          const layer = {
            name,
            clip: isFn ? null : clip,
            fn: isFn ? clip : null,
            elapsed: Math.max(0, num2(o.time, 0)),
            speed: clamp(num2(o.speed, 1), -8, 8),
            loop: o.loop === void 0 ? isFn ? true : clip.loop !== false : !!o.loop,
            mask: resolveMask(o.mask, layerName),
            weight: clamp(num2(o.weight, 1), 0, 1),
            rootMotion: !!o.rootMotion,
            onFinish: typeof o.onFinish === "function" ? o.onFinish : null,
            fadeDur: fade,
            fadeT: 0,
            fromPose,
            fadingOut: false,
            finished: false,
            finishFired: false,
            prevRootPos: null,
            prevElapsed: 0,
            rootOrigin: null,
            rootBone: null
          };
          if (layer.rootMotion && layer.clip) {
            const start = layer.clip.sample(layer.elapsed, {}, layer.loop);
            const bone = start.Root?.position ? "Root" : start.Hips?.position ? "Hips" : null;
            if (bone) {
              layer.rootBone = bone;
              layer.rootOrigin = vec3(start[bone].position);
              layer.prevRootPos = [...layer.rootOrigin];
              layer.prevElapsed = layer.elapsed;
            }
          }
          this.layers.set(layerName, layer);
          this._syncCurrent();
          return true;
        }
        /**
         * Stop one layer, or all layers with no argument. Fades out over
         * opts.fade seconds (default 0.12; pass 0 for an immediate stop).
         * Returns false if that layer was not playing.
         */
        stop(layer, opts = {}) {
          const o = opts && typeof opts === "object" ? opts : layer && typeof layer === "object" ? layer : {};
          const fade = clamp(num2(o.fade, 0.12), 0, 5);
          const names = typeof layer === "string" ? [layer] : [...this.layers.keys()];
          let stopped = false;
          for (const name of names) {
            const l = this.layers.get(name);
            if (!l) continue;
            stopped = true;
            if (fade <= 0 || l.fadingOut || !l.clip) this.layers.delete(name);
            else {
              l.fadingOut = true;
              l.fadeDur = fade;
              l.fadeT = 0;
              l.fromPose = null;
            }
          }
          this._syncCurrent();
          return stopped;
        }
        /**
         * Configure foot IK. Honest scope: a lightweight analytic two-bone solve
         * in the leg's sagittal (YZ) plane that lifts a foot out of ground
         * penetration (foot world Y below groundY, in rig-local space) by pitching
         * thigh/shin. It does not lock stance feet to the world (no foot-slide
         * fix), does not sample terrain, ignores bone scale, and assumes the knee
         * bends toward +Z. Feet above ground are untouched. Never emits NaN.
         */
        setFootIK(opts = {}) {
          if (typeof opts === "boolean") opts = { enabled: opts };
          const o = opts && typeof opts === "object" ? opts : {};
          const ik = this._footIK;
          if ("enabled" in o) ik.enabled = !!o.enabled;
          if ("groundY" in o) ik.groundY = num2(o.groundY, 0);
          if ("maxReach" in o) ik.maxReach = Math.max(0, num2(o.maxReach, 0));
          for (const side of ["left", "right"]) {
            if (o[side] && typeof o[side] === "object") {
              for (const part of ["hip", "knee", "foot"]) {
                if (typeof o[side][part] === "string") ik[side][part] = o[side][part];
              }
            }
          }
          return this;
        }
        update(dt, entity) {
          const step = clamp(num2(dt, 0), 0, 10);
          if (!this.rootMotion || typeof this.rootMotion !== "object") this.rootMotion = { delta: [0, 0, 0], velocity: [0, 0, 0], total: [0, 0, 0] };
          this.rootMotion.delta = [0, 0, 0];
          this.rootMotion.velocity = [0, 0, 0];
          const finishedCallbacks = [];
          for (const [layerName, l] of [...this.layers]) {
            l.prevElapsed = l.elapsed;
            l.elapsed += step * l.speed;
            if (l.fadeT < l.fadeDur) l.fadeT = Math.min(l.fadeDur, l.fadeT + step);
            if (l.fn) {
              try {
                l.fn(entity, step);
              } catch (err) {
                this._warnOnce(`fn:${l.name}`, `Four.js Animator: "${l.name}" threw \u2014 ${err?.message || err}`);
              }
            }
            if (l.clip && !l.loop && !l.finished && l.clip.duration > EPS) {
              if (l.speed >= 0 && l.elapsed >= l.clip.duration || l.speed < 0 && l.elapsed <= 0) {
                l.finished = true;
                if (l.onFinish && !l.finishFired) {
                  l.finishFired = true;
                  finishedCallbacks.push(l.onFinish);
                }
              }
            }
            if (l.fadingOut && l.fadeT >= l.fadeDur) this.layers.delete(layerName);
          }
          const clipLayers = this._orderedLayers().filter((l) => l.clip);
          if (this.rig && (clipLayers.length || this._poseApplied)) {
            const pose = this._bindPose();
            const bindRoot = { Root: pose.Root?.position, Hips: pose.Hips?.position };
            for (const l of clipLayers) {
              const layerPose = this._layerPose(l, pose);
              const alpha = l.fadeDur > EPS ? smoothstep(0, 1, l.fadeT / l.fadeDur) : 1;
              let weight = l.weight * (l.fromPose ? 1 : alpha);
              if (l.fadingOut) weight *= 1 - alpha;
              if (weight > EPS) blendPoseInto(pose, layerPose, l.mask, weight);
              if (l.rootMotion) this._extractRootMotion(l, pose, bindRoot);
            }
            if (this._footIK.enabled) this._applyFootIK(pose);
            try {
              this.rig.setPose(pose);
              if (typeof this.rig.update === "function") this.rig.update();
              this._poseApplied = clipLayers.length > 0;
            } catch (err) {
              this._warnOnce("rig", `Four.js Animator: rig.setPose/update threw \u2014 ${err?.message || err}`);
            }
          } else if (clipLayers.length) {
            for (const l of clipLayers) {
              if (l.rootMotion) this._extractRootMotion(l, null);
            }
          }
          if (step > EPS) this.rootMotion.velocity = v3.scale(this.rootMotion.delta, 1 / step);
          this.rootMotion.total = v3.add(this.rootMotion.total, this.rootMotion.delta);
          this._syncCurrent();
          for (const cb of finishedCallbacks) {
            try {
              cb();
            } catch (err) {
              console.warn(`Four.js Animator onFinish threw \u2014 ${err?.message || err}`);
            }
          }
          return this;
        }
        _orderedLayers() {
          const all = [...this.layers.values()];
          const base = this.layers.get("base");
          return base ? [base, ...all.filter((l) => l !== base)] : all;
        }
        _syncCurrent() {
          const active = this._orderedLayers().filter((l) => !l.fadingOut);
          const primary = active[0] || null;
          this.current = primary ? primary.name : null;
          this.time = primary ? primary.clip ? primary.clip.localTime(primary.elapsed, primary.loop) : primary.elapsed : 0;
        }
        /** This layer's pose at its current time, cross-faded from its snapshot. */
        _layerPose(l, fallbackPose) {
          const sampled = l.clip.sample(l.elapsed, {}, l.loop);
          if (!l.fromPose) return sampled;
          const alpha = l.fadeDur > EPS ? smoothstep(0, 1, l.fadeT / l.fadeDur) : 1;
          if (alpha >= 1) return sampled;
          const out = {};
          const bones = /* @__PURE__ */ new Set([...Object.keys(l.fromPose), ...Object.keys(sampled)]);
          for (const bone of bones) {
            const from = l.fromPose[bone], to = sampled[bone], fb = fallbackPose?.[bone];
            const entry = {};
            for (const ch of CHANNELS) {
              const a = from?.[ch] ?? fb?.[ch];
              const b = to?.[ch] ?? fb?.[ch] ?? a;
              if (a && b) entry[ch] = blendChannel(ch, a, b, alpha);
              else if (b) entry[ch] = [...b];
              else if (a) entry[ch] = [...a];
            }
            if (Object.keys(entry).length) out[bone] = entry;
          }
          return out;
        }
        _boneNames() {
          const rig = this.rig;
          if (!rig) return STANDARD_BONES;
          const bones = rig.bones;
          let names = null;
          if (bones instanceof Map) names = [...bones.keys()];
          else if (Array.isArray(bones)) names = bones.map((b) => typeof b === "string" ? b : b?.name);
          else if (bones && typeof bones === "object") names = Object.keys(bones);
          names = (names || []).filter((n2) => typeof n2 === "string" && n2);
          if (names.length) return names;
          if (typeof rig.getBone === "function") {
            return STANDARD_BONES.filter((n2) => {
              try {
                return !!rig.getBone(n2);
              } catch {
                return false;
              }
            });
          }
          return STANDARD_BONES;
        }
        _bone(name) {
          const rig = this.rig;
          if (!rig) return null;
          try {
            if (typeof rig.getBone === "function") return rig.getBone(name) || null;
          } catch {
            return null;
          }
          const bones = rig.bones;
          if (bones instanceof Map) return bones.get(name) || null;
          if (Array.isArray(bones)) return bones.find((b) => b?.name === name) || null;
          return bones?.[name] || null;
        }
        _bindPose() {
          const pose = {};
          for (const name of this._boneNames()) {
            const bone = this._bone(name);
            pose[name] = {
              // Contract guarantees bindPosition/bindRotation. Fallbacks are
              // neutral values, never the live transform (that would feed the
              // animated pose back in as next frame's "bind" and drift).
              position: vec3(bone?.bindPosition, [0, 0, 0]),
              rotation: quatNorm(bone?.bindRotation),
              scale: vec3(bone?.bindScale, [1, 1, 1])
            };
          }
          return pose;
        }
        _extractRootMotion(l, finalPose, bindRoot = {}) {
          const layerPose = l.clip.sample(l.elapsed, {}, l.loop);
          const bone = layerPose.Root?.position ? "Root" : layerPose.Hips?.position ? "Hips" : null;
          if (!bone) return;
          const pos = vec3(layerPose[bone].position);
          if (!l.rootOrigin || l.rootBone !== bone) {
            l.rootOrigin = [...pos];
            l.rootBone = bone;
          }
          if (l.prevRootPos) {
            let delta = v3.sub(pos, l.prevRootPos);
            const dur = l.clip.duration;
            if (l.loop && dur > EPS) {
              const wraps = Math.floor(l.elapsed / dur) - Math.floor(l.prevElapsed / dur);
              if (wraps !== 0) {
                const start = l.clip.sample(0, {}, false)[bone]?.position;
                const end = l.clip.sample(dur, {}, false)[bone]?.position;
                if (start && end) delta = v3.add(delta, v3.scale(v3.sub(vec3(end), vec3(start)), wraps));
              }
            }
            if (delta.every(Number.isFinite)) this.rootMotion.delta = v3.add(this.rootMotion.delta, delta);
          }
          l.prevRootPos = pos;
          if (!finalPose?.[bone]) return;
          const bind = bindRoot[bone] || [0, 0, 0];
          finalPose[bone].position = [bind[0], pos[1], bind[2]];
        }
        _applyFootIK(pose) {
          for (const side of ["left", "right"]) {
            const leg = this._footIK[side];
            for (let iter = 0; iter < 3; iter++) {
              const hipW = this._worldPos(pose, leg.hip);
              const kneeW = this._worldPos(pose, leg.knee);
              const footW = this._worldPos(pose, leg.foot);
              if (!hipW || !kneeW || !footW) break;
              if (footW[1] >= this._footIK.groundY - 1e-4) break;
              const l1 = v3.dist(hipW, kneeW), l2 = v3.dist(kneeW, footW);
              if (l1 < EPS || l2 < EPS) break;
              let target = [footW[0], this._footIK.groundY, footW[2]];
              let d = v3.dist(hipW, target);
              const maxD = Math.min(l1 + l2 - 1e-4, this._footIK.maxReach > 0 ? this._footIK.maxReach : Infinity);
              const minD = Math.abs(l1 - l2) + 1e-4;
              if (!(d > EPS) || maxD <= minD) break;
              if (d > maxD || d < minD) {
                const clamped = clamp(d, minD, maxD);
                target = v3.add(hipW, v3.scale(v3.sub(target, hipW), clamped / d));
                d = clamped;
              }
              const ang = (from, to) => Math.atan2(to[2] - from[2], -(to[1] - from[1]));
              const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
              const thighAng = ang(hipW, target) + Math.acos(cosA);
              const kneeTarget = [
                kneeW[0],
                hipW[1] - l1 * Math.cos(thighAng),
                hipW[2] + l1 * Math.sin(thighAng)
              ];
              const shinAng = ang(kneeTarget, target);
              const thighDelta = clamp(-(thighAng - ang(hipW, kneeW)), -0.6, 0.6);
              const shinWorldDelta = clamp(-(shinAng - ang(kneeW, footW)), -0.6, 0.6);
              const shinDelta = clamp(shinWorldDelta - thighDelta, -0.6, 0.6);
              if (![thighDelta, shinDelta].every(Number.isFinite)) break;
              pitchBone(pose, leg.hip, thighDelta);
              pitchBone(pose, leg.knee, shinDelta);
              if (Math.abs(thighDelta) < 1e-5 && Math.abs(shinDelta) < 1e-5) break;
            }
          }
        }
        /** FK world position of a bone from a pose (scale ignored). */
        _worldPos(pose, name) {
          const chain = [];
          let cur = name;
          const seen = /* @__PURE__ */ new Set();
          while (cur && !seen.has(cur)) {
            seen.add(cur);
            chain.unshift(cur);
            const bone = this._bone(cur);
            const parent = bone?.parent;
            cur = typeof parent === "string" ? parent : parent && typeof parent === "object" ? parent.name : STANDARD_PARENT[cur];
          }
          if (!chain.length || chain[0] === name && name !== "Root" && !pose[name] && !this._bone(name)) return null;
          let pos = [0, 0, 0];
          let rot = [0, 0, 0, 1];
          for (const boneName of chain) {
            const entry = pose[boneName];
            const local = vec3(entry?.position, [0, 0, 0]);
            pos = v3.add(pos, rotateVec(rot, local));
            rot = quatNorm(quat.mul(rot, quatNorm(entry?.rotation)));
          }
          return pos.every(Number.isFinite) ? pos : null;
        }
      };
      fightClip = (opts) => new AnimationClip({ ...opts, tracks: fixArmsForTPose(opts.tracks) });
      GUARD2 = {
        Hips: [4, -10, 0],
        Spine: [6, -8, 0],
        Chest: [8, -14, 0],
        Head: [-6, 12, 0],
        ShoulderL: [0, 0, 4],
        UpperArmL: [-30, 0, 7],
        ForearmL: [-98, 0, 0],
        HandL: [-10, 0, 0],
        ShoulderR: [0, 0, -4],
        UpperArmR: [-26, 0, -7],
        ForearmR: [-102, 0, 0],
        HandR: [-10, 0, 0],
        ThighL: [-14, 0, 4],
        ShinL: [20, 0, 0],
        FootL: [-6, 8, 0],
        ToeL: [0, 0, 0],
        ThighR: [-10, 0, -4],
        ShinR: [16, 0, 0],
        FootR: [-6, -8, 0],
        ToeR: [0, 0, 0]
      };
      guardTracks = (times, overrides = {}) => {
        const out = {};
        for (const [bone, e] of Object.entries(GUARD2)) {
          const keys = overrides[bone] || times.map((t) => [t, e]);
          out[bone] = rotTrack(keys);
        }
        return out;
      };
    }
  });

  // src/fighter.js
  var fighter_exports = {};
  __export(fighter_exports, {
    createFighter: () => createFighter,
    default: () => fighter_default
  });
  function canon(name) {
    return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/left/g, "l").replace(/right/g, "r").replace(/^mixamorig/, "");
  }
  function asVec3(v) {
    if (!v) return null;
    const a = Array.isArray(v) || ArrayBuffer.isView(v) ? [v[0], v[1], v[2]] : [v.x, v.y, v.z];
    return a.every(Number.isFinite) ? a : null;
  }
  function boneWorldPos(bone, bones, depth = 0) {
    if (!bone || depth > 32) return null;
    for (const k of ["worldPosition", "worldPos", "bindWorldPosition"]) {
      const p = asVec3(bone[k]);
      if (p) return p;
    }
    for (const k of ["worldMatrix", "matrixWorld", "world", "bindMatrix", "matrix"]) {
      const m = bone[k];
      if (m && m.length >= 16 && [m[12], m[13], m[14]].every(Number.isFinite)) {
        return [m[12], m[13], m[14]];
      }
    }
    const local = asVec3(bone.position) || asVec3(bone.offset) || asVec3(bone.translation) || asVec3(bone.pos);
    if (!local) return null;
    let parent = bone.parent;
    if (typeof parent === "number") parent = bones[parent];
    else if (typeof parent === "string") parent = bones.find((b) => b.name === parent);
    if (parent && parent !== bone) {
      const pp = boneWorldPos(parent, bones, depth + 1);
      if (pp) return [pp[0] + local[0], pp[1] + local[1], pp[2] + local[2]];
    }
    return local;
  }
  function resolveSkeleton(rig, heightHint) {
    const bones = rig?.bones || rig?.skeleton?.bones || rig?.joints || rig?.boneList || [];
    const joints = {};
    const byCanon = /* @__PURE__ */ new Map();
    bones.forEach((bone, i) => {
      const key = canon(bone?.name ?? bone?.id ?? i);
      if (!byCanon.has(key)) byCanon.set(key, { bone, index: bone?.index ?? i });
    });
    for (const [joint, names] of Object.entries(ALIASES2)) {
      for (const n2 of names) {
        const hit = byCanon.get(n2);
        if (!hit) continue;
        const pos = boneWorldPos(hit.bone, bones);
        if (pos) {
          joints[joint] = { index: hit.index, pos };
          break;
        }
      }
    }
    const H = heightHint || 1.8;
    const u = H / 1.8;
    const fb = {
      hips: [0, 0.98 * u, 0],
      spine: [0, 1.14 * u, 0],
      chest: [0, 1.34 * u, 0],
      neck: [0, 1.52 * u, 0],
      head: [0, 1.64 * u, 0],
      shoulderL: [0.2 * u, 1.47 * u, 0],
      shoulderR: [-0.2 * u, 1.47 * u, 0],
      upperArmL: [0.24 * u, 1.45 * u, 0],
      upperArmR: [-0.24 * u, 1.45 * u, 0],
      forearmL: [0.47 * u, 1.24 * u, 0],
      forearmR: [-0.47 * u, 1.24 * u, 0],
      handL: [0.66 * u, 1.06 * u, 0],
      handR: [-0.66 * u, 1.06 * u, 0],
      thighL: [0.11 * u, 0.94 * u, 0],
      thighR: [-0.11 * u, 0.94 * u, 0],
      shinL: [0.13 * u, 0.5 * u, 0],
      shinR: [-0.13 * u, 0.5 * u, 0],
      footL: [0.14 * u, 0.09 * u, 0],
      footR: [-0.14 * u, 0.09 * u, 0]
    };
    const fallbackBone = { neck: "chest", shoulderL: "chest", shoulderR: "chest", head: "chest" };
    for (const [joint, pos] of Object.entries(fb)) {
      if (!joints[joint]) {
        const near = fallbackBone[joint];
        joints[joint] = { index: (near && joints[near]?.index) ?? joints.hips?.index ?? 0, pos, fallback: true };
      }
    }
    return { joints, boneCount: bones.length };
  }
  function createFighter({ color, accent, height } = {}) {
    let rig = height ? Rig.humanoid({ height }) : Rig.humanoid();
    rig?.update?.();
    let { joints, boneCount } = resolveSkeleton(rig, height);
    if (!Number.isFinite(joints.head.pos[1]) || joints.head.pos[1] < 0.2) {
      rig = Rig.humanoid();
      rig?.update?.();
      ({ joints, boneCount } = resolveSkeleton(rig, height));
    }
    const J = (n2) => joints[n2].pos;
    const B = (n2) => joints[n2].index;
    const measured = Math.max(0.5, J("head")[1] + 0.14 - Math.min(0, J("footL")[1] - 0.09));
    const u = measured / 1.8;
    const armor = new Bucket();
    const trim = new Bucket();
    const off = (p, x, y, z) => [p[0] + x * u, p[1] + y * u, p[2] + z * u];
    const hips = J("hips"), spine = J("spine"), chest = J("chest"), neck = J("neck"), head = J("head");
    armor.plate(off(hips, 0, -0.1, 0), spine, 0.35 * u, 0.23 * u, 0.29 * u, 0.2 * u, B("hips"));
    armor.plate(spine, lerp3(spine, chest, 0.45), 0.27 * u, 0.19 * u, 0.33 * u, 0.22 * u, B("spine"));
    armor.plate(lerp3(spine, chest, 0.4), off(chest, 0, 0.17, 0), 0.36 * u, 0.24 * u, 0.5 * u, 0.28 * u, B("chest"));
    for (const s of [-1, 1]) {
      const tilt = 0.32;
      armor.box(
        off(chest, s * 0.125, 0.07, 0.135),
        [0.21 * u, 0.17 * u, 0.045 * u],
        B("chest"),
        [[1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]]
      );
      trim.box(off(chest, s * 0.19, -0.02, 0.145), [0.018 * u, 0.16 * u, 0.014 * u], B("chest"));
    }
    trim.box(off(chest, 0, 0.02, 0.15), [0.02 * u, 0.24 * u, 0.016 * u], B("chest"));
    trim.prism(off(chest, 0, 0.05, 0.145), off(chest, 0, 0.05, 0.185), 0.042 * u, 0.042 * u, B("chest"), 12);
    armor.prism(off(chest, 0, 0.05, 0.13), off(chest, 0, 0.05, 0.155), 0.058 * u, 0.058 * u, B("chest"), 12);
    armor.box(off(chest, 0, 0.05, -0.145), [0.34 * u, 0.3 * u, 0.04 * u], B("chest"));
    trim.box(off(chest, 0, 0.02, -0.17), [0.022 * u, 0.34 * u, 0.014 * u], B("chest"));
    trim.plate(off(hips, 0, 0.015, 0), off(hips, 0, 0.055, 0), 0.365 * u, 0.245 * u, 0.36 * u, 0.24 * u, B("hips"));
    for (const s of [-1, 1]) {
      armor.box(off(hips, s * 0.2, -0.09, 0), [0.05 * u, 0.2 * u, 0.24 * u], B("hips"));
    }
    armor.box(off(hips, 0, -0.13, 0.1), [0.16 * u, 0.2 * u, 0.035 * u], B("hips"));
    armor.prism(neck, off(head, 0, -0.02, 0), 0.062 * u, 0.07 * u, B("neck"), 8);
    armor.shell(off(head, 0, 0.055, -5e-3), 0.135 * u, [0.94, 1.1, 1.02], B("head"));
    armor.box(off(head, 0, -0.055, 0.055), [0.17 * u, 0.11 * u, 0.16 * u], B("head"));
    armor.box(off(head, 0, 0.015, 0.105), [0.19 * u, 0.05 * u, 0.05 * u], B("head"));
    trim.box(off(head, 0, 0.045, 0.138), [0.165 * u, 0.026 * u, 0.02 * u], B("head"));
    trim.box(off(head, 0, -0.075, 0.14), [0.09 * u, 0.014 * u, 0.014 * u], B("head"));
    armor.box(off(head, 0, 0.2, -0.02), [0.02 * u, 0.1 * u, 0.27 * u], B("head"));
    trim.box(off(head, 0, 0.252, -0.02), [0.024 * u, 0.016 * u, 0.27 * u], B("head"));
    for (const s of [-1, 1]) {
      trim.prism(off(head, s * 0.115, 0.02, 0), off(head, s * 0.14, 0.02, 0), 0.032 * u, 0.032 * u, B("head"), 10);
    }
    for (const side of ["L", "R"]) {
      const s = side === "L" ? 1 : -1;
      const sh = J(`upperArm${side}`), el2 = J(`forearm${side}`), ha = J(`hand${side}`);
      const th = J(`thigh${side}`), kn = J(`shin${side}`), ft = J(`foot${side}`);
      const pc = off(sh, s * 0.045, 0.045, 0);
      armor.shell(pc, 0.165 * u, [1.18, 0.8, 1.18], B(`upperArm${side}`));
      armor.box(off(pc, s * 0.02, -0.1, 0), [0.3 * u, 0.07 * u, 0.3 * u], B(`upperArm${side}`));
      trim.box(off(pc, s * 0.1, 0.112, 0), [0.16 * u, 0.02 * u, 0.3 * u], B(`upperArm${side}`));
      armor.prism(sh, el2, 0.078 * u, 0.064 * u, B(`upperArm${side}`), 8);
      armor.prism(lerp3(sh, el2, 0.12), lerp3(sh, el2, 0.78), 0.095 * u, 0.082 * u, B(`upperArm${side}`), 8);
      armor.shell(el2, 0.07 * u, [1, 1, 1], B(`forearm${side}`));
      armor.prism(el2, ha, 0.09 * u, 0.068 * u, B(`forearm${side}`), 8);
      armor.box(lerp3(el2, ha, 0.45), [0.05 * u, 0.16 * u, 0.2 * u], B(`forearm${side}`));
      trim.prism(lerp3(el2, ha, 0.82), lerp3(el2, ha, 0.92), 0.074 * u, 0.072 * u, B(`forearm${side}`), 8);
      const fistDir = norm(sub(ha, el2));
      const fist = add(ha, mul(fistDir, 0.055 * u));
      armor.box(fist, [0.115 * u, 0.12 * u, 0.13 * u], B(`hand${side}`));
      trim.box(add(fist, mul(fistDir, 0.068 * u)), [0.1 * u, 0.03 * u, 0.02 * u], B(`hand${side}`));
      armor.prism(th, kn, 0.108 * u, 0.08 * u, B(`thigh${side}`), 8);
      armor.plate(
        off(lerp3(th, kn, 0.08), 0, 0, 0.075),
        off(lerp3(th, kn, 0.82), 0, 0, 0.062),
        0.17 * u,
        0.05 * u,
        0.13 * u,
        0.045 * u,
        B(`thigh${side}`)
      );
      armor.shell(off(kn, 0, 0, 0.035), 0.085 * u, [1.05, 0.95, 0.9], B(`shin${side}`));
      trim.prism(off(kn, 0, 0, 0.1), off(kn, 0, 0, 0.125), 0.028 * u, 0.028 * u, B(`shin${side}`), 10);
      armor.prism(kn, ft, 0.088 * u, 0.06 * u, B(`shin${side}`), 8);
      armor.plate(
        off(lerp3(kn, ft, 0.1), 0, 0, 0.07),
        off(lerp3(kn, ft, 0.9), 0, 0, 0.05),
        0.14 * u,
        0.045 * u,
        0.1 * u,
        0.04 * u,
        B(`shin${side}`)
      );
      trim.plate(
        off(lerp3(kn, ft, 0.18), 0, 0, 0.098),
        off(lerp3(kn, ft, 0.82), 0, 0, 0.075),
        0.022 * u,
        0.014 * u,
        0.022 * u,
        0.014 * u,
        B(`shin${side}`)
      );
      armor.box(off(ft, 0, -0.04, 0.065), [0.135 * u, 0.095 * u, 0.28 * u], B(`foot${side}`));
      armor.box(off(ft, 0, -0.095, 0.06), [0.145 * u, 0.03 * u, 0.3 * u], B(`foot${side}`));
      trim.box(off(ft, 0, -0.045, 0.21), [0.12 * u, 0.028 * u, 0.018 * u], B(`foot${side}`));
    }
    const armorGeo = armor.build("FighterArmor");
    const trimGeo = trim.build("FighterTrim");
    const armorMat = MAT.armor(color ? { color } : {});
    const trimMat = MAT.neon({ emissive: accent ?? [0.1, 0.9, 1], emissiveIntensity: 1.75 });
    const accentRGB = colorToRGB(accent ?? [0.1, 0.9, 1], [0.1, 0.9, 1]);
    return {
      rig,
      geometry: armorGeo,
      material: armorMat,
      trimGeometry: trimGeo,
      trimMaterial: trimMat,
      parts: [
        { geometry: armorGeo, material: armorMat },
        { geometry: trimGeo, material: trimMat }
      ],
      accent: accentRGB,
      height: measured,
      boneCount,
      joints: Object.fromEntries(Object.entries(joints).map(([k, v]) => [k, v.index]))
    };
  }
  var ALIASES2, sub, add, mul, lerp3, cross, norm, Bucket, fighter_default;
  var init_fighter = __esm({
    "src/fighter.js"() {
      init_rig();
      init_materials();
      init_geometry();
      init_math();
      ALIASES2 = {
        hips: ["hips", "pelvis", "root", "hip", "pelvisbone"],
        spine: ["spine", "spine1", "lowerback", "abdomen", "waist"],
        chest: ["chest", "spine2", "spine3", "upperchest", "torso", "upperback"],
        neck: ["neck"],
        head: ["head", "skull"],
        shoulderL: ["shoulderl", "lshoulder", "claviclel", "lclavicle"],
        shoulderR: ["shoulderr", "rshoulder", "clavicler", "rclavicle"],
        upperArmL: ["upperarml", "lupperarm", "arml", "larm", "bicepl"],
        upperArmR: ["upperarmr", "rupperarm", "armr", "rarm", "bicepr"],
        forearmL: ["forearml", "lforearm", "elbowl", "lelbow", "lowerarml"],
        forearmR: ["forearmr", "rforearm", "elbowr", "relbow", "lowerarmr"],
        handL: ["handl", "lhand", "wristl", "lwrist", "fistl"],
        handR: ["handr", "rhand", "wristr", "rwrist", "fistr"],
        thighL: ["thighl", "lthigh", "upperlegl", "lupperleg", "hipl", "legl"],
        thighR: ["thighr", "rthigh", "upperlegr", "rupperleg", "hipr", "legr"],
        shinL: ["shinl", "lshin", "lowerlegl", "llowerleg", "kneel", "lknee", "calfl"],
        shinR: ["shinr", "rshin", "lowerlegr", "rlowerleg", "kneer", "rknee", "calfr"],
        footL: ["footl", "lfoot", "anklel", "lankle", "bootl"],
        footR: ["footr", "rfoot", "ankler", "rankle", "bootr"]
      };
      sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
      mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
      lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      norm = (a) => {
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
      };
      Bucket = class {
        constructor() {
          this.pos = [];
          this.nor = [];
          this.uv = [];
          this.idx = [];
          this.skin = [];
        }
        vert(p, n2, u, v, bone) {
          this.pos.push(p[0], p[1], p[2]);
          this.nor.push(n2[0], n2[1], n2[2]);
          this.uv.push(u, v);
          this.skin.push(bone);
          return this.pos.length / 3 - 1;
        }
        quad(a, b, c, d, bone) {
          const n2 = norm(cross(sub(b, a), sub(d, a)));
          const i0 = this.vert(a, n2, 0, 0, bone), i1 = this.vert(b, n2, 1, 0, bone);
          const i2 = this.vert(c, n2, 1, 1, bone), i3 = this.vert(d, n2, 0, 1, bone);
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
            const t = i / sides * Math.PI * 2 + Math.PI / sides;
            return add(c, add(mul(side, Math.cos(t) * r), mul(fwd, Math.sin(t) * r * squash)));
          });
          const A = ring(a, r0), B = ring(b, r1);
          for (let i = 0; i < sides; i++) {
            const j = (i + 1) % sides;
            this.quad(A[i], A[j], B[j], B[i], bone);
          }
          for (let i = 1; i < sides - 1; i++) {
            this.quad(A[0], A[i + 1], A[i], A[i], bone);
            this.quad(B[0], B[i], B[i + 1], B[i + 1], bone);
          }
        }
        /** Axis-aligned (optionally basis-rotated) box. */
        box(center, size, bone, axes = null) {
          const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
          const [ax, ay, az] = axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
          const c = (sx, sy, sz) => add(center, add(add(mul(ax, sx * hx), mul(ay, sy * hy)), mul(az, sz * hz)));
          const p = [
            c(-1, -1, -1),
            c(1, -1, -1),
            c(1, 1, -1),
            c(-1, 1, -1),
            c(-1, -1, 1),
            c(1, -1, 1),
            c(1, 1, 1),
            c(-1, 1, 1)
          ];
          this.quad(p[4], p[5], p[6], p[7], bone);
          this.quad(p[1], p[0], p[3], p[2], bone);
          this.quad(p[7], p[6], p[2], p[3], bone);
          this.quad(p[0], p[1], p[5], p[4], bone);
          this.quad(p[5], p[1], p[2], p[6], bone);
          this.quad(p[0], p[4], p[7], p[3], bone);
        }
        /** Squashed icosphere shell — pauldrons, helmet dome, knee guards. */
        shell(center, r, scale, bone) {
          const g = icosphere(r, 1);
          const base = this.pos.length / 3;
          for (let i = 0; i < g.positions.length; i += 3) {
            const p = [
              center[0] + g.positions[i] * scale[0],
              center[1] + g.positions[i + 1] * scale[1],
              center[2] + g.positions[i + 2] * scale[2]
            ];
            const n2 = norm([g.normals[i] / scale[0], g.normals[i + 1] / scale[1], g.normals[i + 2] / scale[2]]);
            this.vert(p, n2, g.uvs[i / 3 * 2], g.uvs[i / 3 * 2 + 1], bone);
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
            x0 = Math.min(x0, positions[i]);
            y0 = Math.min(y0, positions[i + 1]);
            z0 = Math.min(z0, positions[i + 2]);
            x1 = Math.max(x1, positions[i]);
            y1 = Math.max(y1, positions[i + 1]);
            z1 = Math.max(z1, positions[i + 2]);
          }
          return {
            name,
            positions,
            normals: new Float32Array(this.nor),
            uvs: new Float32Array(this.uv),
            indices: count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
            skinIndices,
            skinWeights,
            skinIndex: skinIndices,
            skinWeight: skinWeights,
            // alias spellings
            skinned: true,
            aabb: [[x0, y0, z0], [x1, y1, z1]],
            lods: []
            // never decimate: LOD clustering would drop skin attributes
          };
        }
      };
      fighter_default = createFighter;
    }
  });

  // src/index.js
  var index_exports = {};
  __export(index_exports, {
    AmbientLight: () => AmbientLight,
    AnimationClip: () => AnimationClip,
    Animator: () => Animator,
    AudioEngine: () => AudioEngine,
    Body: () => Body,
    Bone: () => Bone,
    BoxGeometry: () => BoxGeometry,
    Camera: () => Camera,
    CharacterController: () => CharacterController,
    Clock: () => Clock,
    Color: () => Color,
    CombatSystem: () => CombatSystem,
    ConeGeometry: () => ConeGeometry,
    CubeGeometry: () => CubeGeometry,
    CylinderGeometry: () => CylinderGeometry,
    DEMOS: () => DEMOS,
    DirectionalLight: () => DirectionalLight,
    Engine: () => Engine,
    Entity: () => Entity,
    FOUR: () => FOUR,
    Fog: () => Fog,
    GENERATORS: () => GENERATORS,
    Group: () => Group,
    HUD: () => HUD,
    HUMANOID_BONES: () => HUMANOID_BONES,
    HemisphereLight: () => HemisphereLight,
    IcosahedronGeometry: () => IcosahedronGeometry,
    IcosphereGeometry: () => IcosphereGeometry,
    ImpactFX: () => ImpactFX,
    MAT: () => MAT,
    Material: () => Material,
    Mesh: () => Mesh,
    OrthographicCamera: () => OrthographicCamera,
    PRESETS: () => PRESETS,
    ParticleSystem: () => ParticleSystem,
    PerspectiveCamera: () => PerspectiveCamera,
    Physics: () => Physics,
    PhysicsWorld: () => PhysicsWorld,
    PlaneGeometry: () => PlaneGeometry,
    PointLight: () => PointLight,
    RENDER_MODES: () => RENDER_MODES2,
    Renderer: () => Renderer,
    Rig: () => Rig,
    RigidBody: () => Body,
    Scene: () => Scene,
    SceneEditor: () => SceneEditor,
    SphereGeometry: () => SphereGeometry,
    SpotLight: () => SpotLight,
    Texture: () => Texture,
    TorusGeometry: () => TorusGeometry,
    TorusKnotGeometry: () => TorusKnotGeometry,
    VERSION: () => VERSION,
    Vector3: () => Vector3,
    attachFighterBoxes: () => attachFighterBoxes,
    buildDemo: () => buildDemo,
    create: () => create,
    createFightClips: () => createFightClips,
    createFighter: () => createFighter,
    createScene: () => createScene,
    default: () => index_default,
    detectGPU: () => detectGPU,
    exportGLB: () => exportGLB,
    fallbackTexture: () => fallbackTexture,
    geo: () => geometry_exports,
    loadGLB: () => loadGLB,
    makeEntity: () => makeEntity,
    material: () => material,
    math: () => math_exports,
    normalizeSkinWeights: () => normalizeSkinWeights,
    parseGLB: () => parseGLB,
    quat: () => quat,
    setHitboxActive: () => setHitboxActive,
    sphereHit: () => sphereHit
  });

  // src/renderer.js
  init_math();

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
uniform sampler2D uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform float uGIStrength;
uniform float uTime;

float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  vec4 lp = uShadowVP * vec4(vWorld + n * 0.035, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadowMap, p.xy + vec2(float(x),float(y)) * uShadowTexel).r;
    s += (p.z - 0.0022) > d ? 0.0 : 1.0;
  }
  return s / 9.0;
}
vec3 fresnelSchlick(float c, vec3 f0){ return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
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
  float D = distributionGGX(ndoth, a);
  float G = geometrySmith(ndotv, ndotl, rough);
  vec3 F = fresnelSchlick(vdoth, f0);
  vec3 spec = D * G * F / (4.0 * ndotv * ndotl + 0.001);
  vec3 kd = (1.0 - F) * (1.0 - metallic);
  return (kd * albedo / 3.14159265 + spec) * ndotl;
}
void main(){
  vec3 albedo = uMatColor;
  if(uTexEnabled > 0.5) albedo *= texture(uTex, vUV).rgb;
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
  vec3 V = normalize(uCamPos - vWorld);
  float rough = clamp(uRoughness, 0.04, 1.0);
  // Specular anti-aliasing: widen the GGX lobe where the normal field varies
  // fast across a pixel (distant / grazing geometry) instead of sparkling.
  float nVar = length(fwidth(N));
  rough = clamp(sqrt(rough * rough + min(nVar * nVar * 0.25, 0.12)), 0.04, 1.0);
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;

  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    vec3 ldn = ld / dist;
    float range = max(uPointParam[i].y, 0.001);
    float att = pow(clamp(1.0 - dist / range, 0.0, 1.0), 2.0) * (uPointParam[i].x / max(dist * dist, 0.05));
    color += brdf(N, V, ldn, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  // Lumen-style indirect bounce from irradiance probes (low frequency, diffuse only)
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float att = pow(clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0), 2.0);
    float ndl = max(dot(N, pd / dist), 0.0);
    gi += uProbeColor[i] * att * ndl;
  }
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength;
  color += mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * albedo * (1.0 - uMetallic * 0.75) * 0.55;
  // Environment reflection with roughness-aware Schlick fresnel (Lagarde):
  // grazing angles pick up the sky/ground gradient, metals tint it by albedo.
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndotv, 5.0);
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, refl.y * 0.5 + 0.5);
  vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
  vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
  color += envCol * envF * (1.0 - rough * 0.75) * 0.32;
  // Soft sun rim: wrap-lit fresnel edge so silhouettes read against the sky.
  float rim = pow(1.0 - ndotv, 3.0)
            * pow(clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
         * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  // Barely-there emissive breathing so glowing materials feel alive, not flat.
  color += uEmissive * uEmissiveI * (0.95 + 0.05 * sin(uTime * 2.4));
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  vec3 vn = normalize(mat3(uView) * N);
  outNormal = vec4(vn * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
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
uniform sampler2D uShadowMap;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform int uNumPoints;
uniform vec3 uPointPos[8];
uniform vec3 uPointColor[8];
uniform vec2 uPointParam[8];
uniform int uNumProbes;
uniform vec3 uProbePos[8];
uniform vec3 uProbeColor[8];
uniform float uProbeRadius[8];
uniform vec3 uSkyCol, uGroundCol;
uniform float uGIStrength;
float shadowFactor(vec3 n){
  if(uShadowEnabled < 0.5) return 1.0;
  vec4 lp = uShadowVP * vec4(vWorld + n * 0.035, 1.0);
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadowMap, p.xy + vec2(float(x),float(y)) * uShadowTexel).r;
    s += (p.z - 0.0022) > d ? 0.0 : 1.0;
  }
  return s / 9.0;
}
vec3 fresnelSchlick(float c, vec3 f0){ return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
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
  float sh = shadowFactor(N);
  vec3 color = brdf(N, V, normalize(uSunDir), albedo, uMetallic, rough) * uSunColor * uSunIntensity * sh;
  for(int i = 0; i < 8; i++){
    if(i >= uNumPoints) break;
    vec3 ld = uPointPos[i] - vWorld;
    float dist = max(length(ld), 0.001);
    float range = max(uPointParam[i].y, 0.001);
    float att = pow(clamp(1.0 - dist / range, 0.0, 1.0), 2.0) * (uPointParam[i].x / max(dist * dist, 0.05));
    color += brdf(N, V, ld / dist, albedo, uMetallic, rough) * uPointColor[i] * att;
  }
  vec3 gi = vec3(0.0);
  for(int i = 0; i < 8; i++){
    if(i >= uNumProbes) break;
    vec3 pd = uProbePos[i] - vWorld;
    float dist = max(length(pd), 0.001);
    float att = pow(clamp(1.0 - dist / max(uProbeRadius[i], 0.01), 0.0, 1.0), 2.0);
    gi += uProbeColor[i] * att * max(dot(N, pd / dist), 0.0);
  }
  color += gi * albedo * (1.0 - uMetallic) * uGIStrength;
  color += mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * albedo * (1.0 - uMetallic * 0.75) * 0.55;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndotv, 5.0);
  vec3 refl = reflect(-V, N);
  vec3 envCol = mix(uGroundCol, uSkyCol, refl.y * 0.5 + 0.5);
  vec3 f0 = mix(vec3(0.04), albedo, uMetallic);
  vec3 envF = f0 + (max(vec3(1.0 - rough), f0) - f0) * fres;
  color += envCol * envF * (1.0 - rough * 0.75) * 0.32;
  float rim = pow(1.0 - ndotv, 3.0)
            * pow(clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  color += uSunColor * mix(albedo, vec3(1.0), uMetallic) * rim * sh
         * (0.10 + 0.25 * uMetallic) * (1.0 - rough * 0.5);
  color += uEmissive * uEmissiveI;
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  outNormal = vec4(normalize(mat3(uView) * N) * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
}`;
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
  float a = smoothstep(1.0, 0.1, d);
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
uniform mat4 uInvVP;
float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
void main(){
  vec4 nearp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.999, 1.0);
  vec4 farp = uInvVP * vec4(vUV * 2.0 - 1.0, 0.9999, 1.0);
  vec3 rd = normalize(farp.xyz / farp.w - nearp.xyz / nearp.w);
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(uSkyBot, uSkyTop, pow(h, 0.85));
  c += uSunColor * uSunI * 0.035 * pow(1.0 - abs(rd.y), 7.0);
  float sd = max(dot(rd, normalize(uSunDir)), 0.0);
  c += uSunColor * uSunI * pow(sd, 1800.0) * 8.0;
  c += uSunColor * uSunI * pow(sd, 10.0) * 0.22;
  if(uStars > 0.01 && rd.y > 0.02){
    vec3 g = rd * 130.0;
    vec3 id = floor(g);
    float hh = hash13(id);
    vec3 lp = fract(g) - 0.5;
    float star = smoothstep(0.16, 0.0, length(lp)) * step(1.0 - uStars * 0.014, hh);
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
  float k = smoothstep(uThreshold, uThreshold + 0.6, l);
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
  for(int i = 0; i < 16; i++){
    vec3 k = uKernel[i];
    vec3 rot = vec3(k.x * cs - k.y * sn, k.x * sn + k.y * cs, k.z);
    vec2 off = rot.xy * uRadius * uTexel * 3.2;
    float zs = viewZ(vUV + off);
    float dz = zs - z;
    if(dz > 0.02 && dz < uRadius * 1.4) occ += rot.z * clamp(1.0 - dz / (uRadius * 1.4), 0.0, 1.0);
  }
  float ao = clamp(1.0 - occ * 0.30, 0.0, 1.0);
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
  for(int i = 0; i < 20; i++){
    vec4 cp = uProj * vec4(cur, 1.0);
    vec2 suv = cp.xy / cp.w * 0.5 + 0.5;
    if(suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
    float sz = viewZ(suv);
    float diff = cur.z - sz;
    if(diff > 0.005 && diff < stepLen * 2.5){
      hit = texture(uScene, suv).rgb;
      break;
    }
    cur += refl * stepLen;
  }
  float fres = pow(1.0 - clamp(dot(-viewDir, normalize(nrm)), 0.0, 1.0), 3.0);
  frag = vec4(hit * fres * (1.0 - rough * 0.92), 1.0);
}`;
  var FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 frag;
uniform sampler2D uScene, uDepth, uBloom, uSSAO, uSSR;
uniform mat4 uInvVP;
uniform vec3 uCamPos, uSunDir, uSunColor, uFogColor;
uniform float uBloomStrength, uSSAOStrength, uSSRStrength, uVolumetric;
uniform float uFogDensity, uVignette, uGrain, uTime, uExposure, uChromatic;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUV;
  vec3 c;
  if(uChromatic > 0.0001){
    vec2 dir = (uv - vec2(0.5)) * uChromatic;
    c.r = texture(uScene, uv + dir).r;
    c.g = texture(uScene, uv).g;
    c.b = texture(uScene, uv - dir).b;
  } else {
    c = texture(uScene, uv).rgb;
  }
  c += texture(uBloom, uv).rgb * uBloomStrength;
  vec3 ssr = texture(uSSR, uv).rgb;
  c += ssr * uSSRStrength;
  float ao = texture(uSSAO, uv).r;
  c *= mix(1.0, ao, uSSAOStrength);

  if(uVolumetric > 0.001){
    float d = texture(uDepth, uv).x;
    vec4 wc = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    wc /= wc.w;
    float dist = length(wc.xyz - uCamPos);
    float fogF = 1.0 - exp(-dist * uFogDensity);
    float height = exp(-max(wc.y, 0.0) * 0.025);
    vec3 vd = normalize(wc.xyz - uCamPos);
    float sunAmt = pow(max(dot(vd, uSunDir), 0.0), 6.0) * height;
    vec3 fogCol = uFogColor + uSunColor * sunAmt * 0.65;
    c = mix(c, fogCol, clamp(fogF * uVolumetric, 0.0, 1.0));
  }
  c *= uExposure;
  // Gentle saturation lift in linear HDR so ACES keeps its filmic rolloff
  // without the slightly washed-out look.
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(lum), c, 1.07), vec3(0.0));
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  float dd = distance(uv, vec2(0.5));
  c *= 1.0 - uVignette * smoothstep(0.38, 0.98, dd);
  float n = fract(sin(dot(uv * (uTime + 13.37), vec2(12.9898, 78.233))) * 43758.5453);
  // Grain plus a 1-LSB dither floor: kills gradient banding even at grain 0.
  c += (n - 0.5) * (uGrain + 1.0 / 255.0);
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
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, normalize(-uSunDir)), 0.0);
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

  // src/renderer.js
  init_geometry();
  var MAX_LIGHTS = 8;
  var MAX_PROBES = 8;
  var GEO_ID = 1;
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
      const gl = this.canvas.getContext("webgl2", {
        antialias: false,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
        failIfMajorPerformanceCaveat: false
      });
      if (!gl) {
        this._noGL = true;
        this._lost = true;
        console.warn("Four.js: WebGL2 is not available in this browser. Four.js needs WebGL2 \u2014 try Chrome, Edge, Firefox or Safari 15+.");
        return;
      }
      this._noGL = false;
      this.gl = gl;
      this._extFloat = !!gl.getExtension("EXT_color_buffer_float");
      this._extFloatLinear = !!gl.getExtension("OES_texture_float_linear");
      this.u = /* @__PURE__ */ new Map();
      this.vaoCache = /* @__PURE__ */ new Map();
      this.texCache = /* @__PURE__ */ new Map();
      this.batchCache = /* @__PURE__ */ new Map();
      this.partCache = /* @__PURE__ */ new Map();
      this._postVAO = null;
      this._corners = null;
      this._lineVAO = null;
      this._lineBuf = null;
      this._lineCap = 0;
      this._tw = 0;
      this._th = 0;
      this._sw = 0;
      this._sh = 0;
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
    _u1(prog, n2, v) {
      const l = this._loc(prog, n2);
      if (l) this.gl.uniform1f(l, v);
    }
    _u2(prog, n2, v) {
      const l = this._loc(prog, n2);
      if (l) this.gl.uniform2f(l, v[0], v[1]);
    }
    _u3(prog, n2, v) {
      const l = this._loc(prog, n2);
      if (l) this.gl.uniform3f(l, v[0], v[1], v[2]);
    }
    _u4(prog, n2, v) {
      const l = this._loc(prog, n2);
      if (l) this.gl.uniform4f(l, v[0], v[1], v[2], v[3]);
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
      if (l) this.gl.uniform1i(l, v);
    }
    _initShadow() {
      const gl = this.gl;
      if (this.shadowTex) {
        gl.deleteTexture(this.shadowTex);
        gl.deleteFramebuffer(this.shadowFbo);
      }
      const size = this._shadowSize || 1024;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
      gl.drawBuffers([gl.NONE]);
      const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn("Four.js: shadow framebuffer incomplete (0x" + st.toString(16) + ")");
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.shadowTex = tex;
      this.shadowFbo = fbo;
      this.shadowVP = new Float32Array(16);
      this._shadowSize = size;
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
    _mkTex(w, h, internal, format, type, filter = "linear", wrap = "clamp") {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
      const wv = wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wv);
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
    _ensureTargets(RW, RH, W, H) {
      if (this._targets && this._tw === RW && this._th === RH && this._sw === W && this._sh === H) return;
      if (this._targets) {
        for (const k of Object.keys(this._targets)) this._freeTarget(this._targets[k]);
      }
      const halfW = Math.max(2, RW >> 1), halfH = Math.max(2, RH >> 1);
      const scene = this._mkTarget(RW, RH, { hdr: true, depth: true, normal: true });
      if (!scene) {
        this._extFloat = false;
        return this._ensureTargets(RW, RH, W, H);
      }
      this._targets = {
        scene,
        bloomA: this._mkTarget(halfW, halfH, { hdr: true }),
        bloomB: this._mkTarget(halfW, halfH, { hdr: true }),
        ssao: this._mkTarget(halfW, halfH, {}),
        ssaoB: this._mkTarget(halfW, halfH, {}),
        ssr: this._mkTarget(halfW, halfH, { hdr: true }),
        ldr: this._mkTarget(W, H, {})
      };
      this._tw = RW;
      this._th = RH;
      this._sw = W;
      this._sh = H;
    }
    // ---------- geometry ----------
    _geo(g) {
      if (!g) return null;
      let e = this.vaoCache.get(g);
      if (e) return e;
      if (!g._id) g._id = GEO_ID++;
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
    releaseGeo(g) {
      const e = this.vaoCache.get(g);
      if (!e) return;
      const gl = this.gl;
      gl.deleteVertexArray(e.vao);
      for (const b of e.bufs) gl.deleteBuffer(b);
      this.vaoCache.delete(g);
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
        this._u1(prog, "uSkinEnabled", 0);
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
      return true;
    }
    /** AABB for frustum culling, or null to skip culling. Animated rigs use
     *  rig.bounds (posed bounds, transformed by the entity world matrix); a
     *  skinned entity without bounds is never culled — its static bind-pose
     *  AABB would falsely cull limbs swung outside it. */
    _cullAABB(scene, e) {
      const rig = e.rig || e.mesh?.rig || null;
      const b = rig?.bounds;
      if (b && b.min && b.max && [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]].every(Number.isFinite)) {
        const out = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
        for (let i = 0; i < 8; i++) {
          const pt = m4.transformPoint(e.world, [
            i & 1 ? b.max[0] : b.min[0],
            i & 2 ? b.max[1] : b.min[1],
            i & 4 ? b.max[2] : b.min[2]
          ]);
          for (let k = 0; k < 3; k++) {
            if (pt[k] < out[0][k]) out[0][k] = pt[k];
            if (pt[k] > out[1][k]) out[1][k] = pt[k];
          }
        }
        return out;
      }
      if (rig && hasSkin(e.mesh?.geo)) return null;
      return scene.worldAABB(e);
    }
    _texture(tex) {
      if (!tex) return null;
      const gl = this.gl;
      let e = this.texCache.get(tex);
      if (e && e.version === tex.version && e.tex) return e.tex;
      if (!tex.ready || !tex.image) return null;
      if (e) {
        gl.deleteTexture(e.tex);
      }
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = tex.wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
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
      for (const e of scene.entities.values()) {
        if (!e.visible || !e.light) continue;
        if (e.light.type === "sun") {
          if (!sun) sun = e;
        } else if (e.light.type === "point" || e.light.type === "spot") points.push(e);
        if (points.length >= MAX_LIGHTS && sun) break;
      }
      points.sort((a, b) => b.light.intensity * (b.light.range || 1) - a.light.intensity * (a.light.range || 1));
      return { sun, points: points.slice(0, MAX_LIGHTS) };
    }
    _sun(scene, lights) {
      if (lights.sun) {
        const l = lights.sun.light;
        const dir = m4.transformDir(lights.sun.world, l.direction);
        return { dir: vnorm(dir), color: l.color, intensity: l.intensity, castShadow: l.castShadow };
      }
      return { dir: vnorm(scene.sky.sunDir || [-0.45, 0.85, 0.3]), color: scene.sky.sun || [1, 0.96, 0.88], intensity: scene.sky.sunIntensity ?? 2.2, castShadow: true };
    }
    _setLightUniforms(prog, scene, sun, points, state) {
      const gl = this.gl;
      this._u3(prog, "uSunDir", sun.dir);
      this._u3(prog, "uSunColor", sun.color);
      this._u1(prog, "uSunIntensity", sun.intensity);
      const n2 = Math.min(points.length, MAX_LIGHTS);
      const pos = new Float32Array(MAX_LIGHTS * 3);
      const col = new Float32Array(MAX_LIGHTS * 3);
      const par = new Float32Array(MAX_LIGHTS * 2);
      for (let i = 0; i < n2; i++) {
        const e = points[i];
        const p = m4.transformPoint(e.world, [0, 0, 0]);
        pos[i * 3] = p[0];
        pos[i * 3 + 1] = p[1];
        pos[i * 3 + 2] = p[2];
        const l = e.light;
        col[i * 3] = l.color[0];
        col[i * 3 + 1] = l.color[1];
        col[i * 3 + 2] = l.color[2];
        par[i * 2] = l.intensity;
        par[i * 2 + 1] = l.range;
      }
      let loc = this._loc(prog, "uPointPos[0]");
      if (loc) gl.uniform3fv(loc, pos);
      loc = this._loc(prog, "uPointColor[0]");
      if (loc) gl.uniform3fv(loc, col);
      loc = this._loc(prog, "uPointParam[0]");
      if (loc) gl.uniform2fv(loc, par);
      this._ui(prog, "uNumPoints", n2);
      const probes = scene._gi?.probes || [];
      const pn = Math.min(probes.length, MAX_PROBES);
      const pp = new Float32Array(MAX_PROBES * 3);
      const pc = new Float32Array(MAX_PROBES * 3);
      const pr = new Float32Array(MAX_PROBES);
      for (let i = 0; i < pn; i++) {
        pp[i * 3] = probes[i].pos[0];
        pp[i * 3 + 1] = probes[i].pos[1];
        pp[i * 3 + 2] = probes[i].pos[2];
        pc[i * 3] = probes[i].color[0];
        pc[i * 3 + 1] = probes[i].color[1];
        pc[i * 3 + 2] = probes[i].color[2];
        pr[i] = probes[i].radius;
      }
      loc = this._loc(prog, "uProbePos[0]");
      if (loc) gl.uniform3fv(loc, pp);
      loc = this._loc(prog, "uProbeColor[0]");
      if (loc) gl.uniform3fv(loc, pc);
      loc = this._loc(prog, "uProbeRadius[0]");
      if (loc) gl.uniform1fv(loc, pr);
      this._ui(prog, "uNumProbes", state.gi === false ? 0 : pn);
      this._u1(prog, "uGIStrength", state.giStrength ?? 0.85);
      let amb = [0, 0, 0];
      for (const e of scene.entities.values()) {
        if (!e.visible || !e.light) continue;
        if (e.light.type === "ambient" || e.light.type === "hemisphere") {
          amb[0] += e.light.color[0] * e.light.intensity * 0.3;
          amb[1] += e.light.color[1] * e.light.intensity * 0.3;
          amb[2] += e.light.color[2] * e.light.intensity * 0.3;
        }
      }
      this._u3(prog, "uSkyCol", [scene.sky.top[0] + amb[0], scene.sky.top[1] + amb[1], scene.sky.top[2] + amb[2]]);
      this._u3(prog, "uGroundCol", [scene.sky.bottom[0] + amb[0] * 0.6, scene.sky.bottom[1] + amb[1] * 0.6, scene.sky.bottom[2] + amb[2] * 0.6]);
    }
    // ---------- shadow ----------
    _renderShadow(scene, state, sun) {
      const gl = this.gl;
      if (!this.pDepth) return;
      const size = state.shadowSize || 1024;
      if (size !== this._shadowSize) {
        this._shadowSize = size;
        this._initShadow();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, size, size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.useProgram(this.pDepth);
      const center = this._shadowCenter || [0, 0, 0];
      const ext = state.shadowExtent || 40;
      const eye = [center[0] + sun.dir[0] * 70, center[1] + sun.dir[1] * 70, center[2] + sun.dir[2] * 70];
      const view = M4(), proj = M4();
      m4.lookAt(view, eye, center, [0, 1, 0]);
      m4.ortho(proj, -ext, ext, -ext, ext, 1, 160);
      m4.mul(this.shadowVP, proj, view);
      this._um4(this.pDepth, "uLightVP", this.shadowVP);
      const planes = frustumPlanes(this.shadowVP);
      for (const e of scene.entities.values()) {
        if (!e.visible || !e.mesh?.geo) continue;
        if (e.mesh.material?.castShadow === false) continue;
        const aabb = this._cullAABB(scene, e);
        if (aabb && !aabbInFrustum(planes, aabb[0], aabb[1])) continue;
        this._um4(this.pDepth, "uModel", e.world);
        this._setSkin(this.pDepth, e, e.mesh.geo);
        const entry = this._geo(e.mesh.geo);
        if (!entry) continue;
        gl.bindVertexArray(entry.vao);
        gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(e.mesh.geo), 0);
        gl.bindVertexArray(null);
        this.stats.drawCalls++;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.cullFace(gl.BACK);
    }
    // ---------- main ----------
    render(scene, cam, state = {}) {
      const gl = this.gl;
      if (!gl || this._lost || this._noGL) return;
      for (let i = 0; i < 6; i++) {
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
      const scale = clamp(num2(state.resolutionScale, 1, 0.3, 1), 0.3, 1);
      const RW = Math.max(2, Math.floor(W * scale));
      const RH = Math.max(2, Math.floor(H * scale));
      this._ensureTargets(RW, RH, W, H);
      if (!this._targets) return;
      const t = this._targets;
      const lights = this._collectLights(scene);
      const sun = this._sun(scene, lights);
      if (state.gi !== false && (this._giFrame++ % (state.giEvery || 4) === 0 || !scene._gi.probes.length)) scene.buildGI();
      if (state.shadows) this._renderShadow(scene, state, sun);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, RW, RH);
      const bg = scene.background || [0.05, 0.06, 0.08];
      gl.clearColor(bg[0], bg[1], bg[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      this._drawSky(scene, cam, sun, state, RW, RH);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this._drawMeshes(scene, cam, sun, lights, state);
      this._drawParticles(scene, cam, state);
      this._drawLines(state.lines, cam);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this._post(scene, cam, sun, state, t, RW, RH, W, H);
    }
    _drawSky(scene, cam, sun, state, W, H) {
      if (!this.pSky) this.pSky = this._compile(VS_SKY, FS_SKY, "sky");
      if (!this.pSky || state.sky === false) return;
      const gl = this.gl;
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.pSky);
      this._um4(this.pSky, "uInvVP", this._invVP || m4.invert(M4(), m4.mul(M4(), cam.proj, cam.view)));
      this._u3(this.pSky, "uSkyTop", scene.sky.top);
      this._u3(this.pSky, "uSkyBot", scene.sky.bottom);
      this._u3(this.pSky, "uSunColor", sun.color);
      this._u3(this.pSky, "uSunDir", sun.dir);
      this._u1(this.pSky, "uSunI", sun.intensity);
      this._u1(this.pSky, "uStars", scene.sky.stars || 0);
      this._u1(this.pSky, "uTime", state.time || 0);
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
        if (!skinnedRig && !mat.texEnabled && !mat.normalMap && state.batching !== false && this.pInst) {
          const key = `${g._id}|${mat.color?.join(",")}|${mat.metallic}|${mat.roughness}|${mat.emissive?.join(",")}|${mat.emissiveIntensity}|${mat.flat}`;
          let arr2 = batchMap.get(key);
          if (!arr2) {
            arr2 = { geo: g, mat, items: [] };
            batchMap.set(key, arr2);
          }
          arr2.items.push(e);
        } else opaque.push(e);
      }
      const prog = this._meshIsFallback ? this.pFallback : this.pMesh;
      gl.useProgram(prog);
      if (!this._meshIsFallback) {
        this._um4(prog, "uView", cam.view);
        this._um4(prog, "uProj", cam.proj);
        this._u3(prog, "uCamPos", camPos);
        this._u1(prog, "uShadowEnabled", state.shadows ? 1 : 0);
        this._ui(prog, "uShadowMap", 0);
        this._um4(prog, "uShadowVP", this.shadowVP);
        this._u1(prog, "uShadowTexel", 1 / (this._shadowSize || 1024));
        this._u1(prog, "uTime", state.time || 0);
        this._setLightUniforms(prog, scene, sun, lights.points, state);
        if (state.shadows) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        }
      } else {
        this._um4(prog, "uView", cam.view);
        this._um4(prog, "uProj", cam.proj);
        this._u3(prog, "uSunDir", sun.dir);
        this._u3(prog, "uSunColor", sun.color);
        this._u1(prog, "uSunIntensity", sun.intensity);
        this._u3(prog, "uSkyCol", scene.sky.top);
        this._u3(prog, "uGroundCol", scene.sky.bottom);
      }
      const drawEntity = (e) => {
        const mesh = e.mesh, mat = mesh.material || {};
        let g = mesh.geo;
        const wantSkin = hasSkin(g) && !!this._rigOf(e);
        if (state.lod !== false && g.lods?.length && !(wantSkin && !g.lods.some(hasSkin))) {
          const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5 * Math.max(e.scale[0], e.scale[1], e.scale[2]);
          const lod = pickLod(g, radius, Math.hypot(camPos[0] - e.world[12], camPos[1] - e.world[13], camPos[2] - e.world[14]));
          if (lod && !(wantSkin && !hasSkin(lod))) {
            g = lod;
            this.stats.lods++;
          }
        }
        const entry = this._geo(g);
        if (!entry) return;
        if (!this._meshIsFallback) {
          this._um4(prog, "uModel", e.world);
          this._setSkin(prog, e, g);
          const nm = new Float32Array(9);
          normalMatrix(e.world, nm);
          this._um3(prog, "uNormalMat", nm);
          this._u3(prog, "uMatColor", mat.color || [0.8, 0.8, 0.8]);
          this._u1(prog, "uMetallic", num2(mat.metallic, 0, 0, 1));
          this._u1(prog, "uRoughness", num2(mat.roughness, 0.55, 0.02, 1));
          this._u3(prog, "uEmissive", mat.emissive || [0, 0, 0]);
          this._u1(prog, "uEmissiveI", num2(mat.emissiveIntensity, 1, 0, 64));
          const tex = this._texture(mat.tex);
          this._u1(prog, "uTexEnabled", tex ? 1 : 0);
          this._ui(prog, "uTex", 1);
          if (tex) {
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, tex);
          }
          const nmap = this._texture(mat.normalMap);
          this._u1(prog, "uNormalEnabled", nmap ? 1 : 0);
          this._ui(prog, "uNormalMap", 2);
          this._u1(prog, "uNormalScale", num2(mat.normalScale, 1, 0, 8));
          if (nmap) {
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, nmap);
          }
          if (mat.flat) gl.disable(gl.CULL_FACE);
          else gl.enable(gl.CULL_FACE);
          gl.bindVertexArray(entry.vao);
          gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
          gl.bindVertexArray(null);
          this.stats.drawCalls++;
          this.stats.tris += entry.count / 3;
          gl.activeTexture(gl.TEXTURE0);
        } else {
          this._um4(prog, "uModel", e.world);
          this._setSkin(prog, e, g);
          this._u3(prog, "uMatColor", mat.color || [0.8, 0.8, 0.8]);
          gl.bindVertexArray(entry.vao);
          gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
          gl.bindVertexArray(null);
          this.stats.drawCalls++;
          this.stats.tris += entry.count / 3;
        }
      };
      for (const e of opaque) drawEntity(e);
      this._drawBatches(batchMap, scene, cam, sun, lights, state);
      if (transparent.length) {
        gl.useProgram(prog);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        for (const e of transparent) drawEntity(e);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
      }
    }
    _drawBatches(batchMap, scene, cam, sun, lights, state) {
      const gl = this.gl;
      if (!this.pInst) return;
      gl.useProgram(this.pInst);
      this._um4(this.pInst, "uView", cam.view);
      this._um4(this.pInst, "uProj", cam.proj);
      this._u3(this.pInst, "uCamPos", cam.pos);
      this._u1(this.pInst, "uShadowEnabled", state.shadows ? 1 : 0);
      this._um4(this.pInst, "uShadowVP", this.shadowVP);
      this._u1(this.pInst, "uShadowTexel", 1 / (this._shadowSize || 1024));
      this._ui(this.pInst, "uShadowMap", 0);
      if (state.shadows) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      }
      this._setLightUniforms(this.pInst, scene, sun, lights.points, state);
      for (const batch of batchMap.values()) {
        const items = batch.items;
        if (!items.length) continue;
        const entry = this._geo(batch.geo);
        if (!entry) continue;
        const mat = batch.mat;
        this._u1(this.pInst, "uMetallic", num2(mat.metallic, 0, 0, 1));
        this._u1(this.pInst, "uRoughness", num2(mat.roughness, 0.55, 0.02, 1));
        this._u3(this.pInst, "uEmissive", mat.emissive || [0, 0, 0]);
        this._u1(this.pInst, "uEmissiveI", num2(mat.emissiveIntensity, 1, 0, 64));
        const matrices = new Float32Array(items.length * 16);
        const colors = new Float32Array(items.length * 3);
        for (let i = 0; i < items.length; i++) {
          matrices.set(items[i].world, i * 16);
          const tint = items[i].userData.tint ?? 1;
          colors[i * 3] = mat.color[0] * tint;
          colors[i * 3 + 1] = mat.color[1] * tint;
          colors[i * 3 + 2] = mat.color[2] * tint;
        }
        let cached = this.batchCache.get(batch.geo);
        if (!cached) {
          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          const base = this._geo(batch.geo);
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
          cached = { vao, buf, cbuf };
          this.batchCache.set(batch.geo, cached);
        }
        gl.bindVertexArray(cached.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, cached.buf);
        gl.bufferData(gl.ARRAY_BUFFER, matrices, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, cached.cbuf);
        gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
        gl.drawElementsInstanced(gl.TRIANGLES, entry.count, this._indexType(batch.geo), 0, items.length);
        gl.bindVertexArray(null);
        this.stats.drawCalls++;
        this.stats.instances += items.length;
        this.stats.tris += entry.count / 3 * items.length;
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    _drawParticles(scene, cam, state) {
      const gl = this.gl;
      if (!this.pPart) this.pPart = this._compile(VS_PART, FS_PART, "particles");
      if (!this.pPart) return;
      const systems = scene.particleSystems || [];
      let total = 0;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      for (const sys of systems) {
        if (!sys.alive) continue;
        let e = this.partCache.get(sys);
        if (!e) {
          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, this._corners);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, sys.data, gl.DYNAMIC_DRAW);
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
          e = { vao, buf };
          this.partCache.set(sys, e);
        }
        gl.useProgram(this.pPart);
        this._um4(this.pPart, "uView", cam.view);
        this._um4(this.pPart, "uProj", cam.proj);
        const right = [cam.view[0], cam.view[4], cam.view[8]];
        const up = [cam.view[1], cam.view[5], cam.view[9]];
        this._u3(this.pPart, "uRight", right);
        this._u3(this.pPart, "uUp", up);
        gl.bindVertexArray(e.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
        gl.bufferData(gl.ARRAY_BUFFER, sys.data.subarray(0, sys.alive * 8), gl.DYNAMIC_DRAW);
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
    _post(scene, cam, sun, state, t, RW, RH, W, H) {
      const gl = this.gl;
      const quad = () => {
        gl.bindVertexArray(this._postVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
      };
      let bloomTex = null;
      if (state.bloom && this.pBright && this.pBlur) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.bloomA.fbo);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        gl.viewport(0, 0, t.bloomA.w, t.bloomA.h);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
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
        blur(t.bloomA, t.bloomB, 1.5, 0);
        blur(t.bloomB, t.bloomA, 0, 1.5);
        bloomTex = t.bloomA.tex;
      }
      let ssaoTex = null;
      if (state.ssao) {
        if (!this.pSSAO) this.pSSAO = this._compile(VS_POST, FS_SSAO, "ssao");
        if (!this.pSSAOBlur) this.pSSAOBlur = this._compile(VS_POST, FS_SSAO_BLUR, "ssao-blur");
      }
      if (state.ssao && this.pSSAO && this.pSSAOBlur) {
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
        const kernel = this._ssaoKernel || (this._ssaoKernel = makeSSAOKernel());
        const kl = this._loc(this.pSSAO, "uKernel[0]");
        if (kl) gl.uniform3fv(kl, kernel);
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
      if (state.ssr && this.pSSR) {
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
        this._u1(this.pSSR, "uTime", state.time || 0);
        quad();
        ssrTex = t.ssr.tex;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ldr.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, W, H);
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
      this._u3(this.pComposite, "uSunColor", sun.color);
      this._u3(this.pComposite, "uFogColor", scene.fog.color);
      this._u1(this.pComposite, "uFogDensity", num2(scene.fog.density, 6e-3, 0, 1) * (state.fogScale ?? 1));
      this._u1(this.pComposite, "uBloomStrength", state.bloom ? num2(state.bloomStrength, 0.85, 0, 4) : 0);
      this._u1(this.pComposite, "uSSAOStrength", state.ssao ? num2(state.ssaoStrength, 0.7, 0, 1) : 0);
      this._u1(this.pComposite, "uSSRStrength", state.ssr ? num2(state.ssrStrength, 0.5, 0, 2) : 0);
      this._u1(this.pComposite, "uVolumetric", state.volumetric ? num2(state.volumetricStrength, 1, 0, 2) : 0);
      this._u1(this.pComposite, "uVignette", num2(state.vignette, 0.28, 0, 1));
      this._u1(this.pComposite, "uGrain", num2(state.grain, 0.015, 0, 0.2));
      this._u1(this.pComposite, "uChromatic", num2(state.chromatic, 0, 0, 0.02));
      this._u1(this.pComposite, "uExposure", num2(state.exposure, 1, 0.1, 4));
      this._u1(this.pComposite, "uTime", state.time || 0);
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (state.fxaa && !this.pFXAA) this.pFXAA = this._compile(VS_POST, FS_FXAA, "fxaa");
      if (state.fxaa && this.pFXAA) {
        gl.useProgram(this.pFXAA);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t.ldr.tex);
        this._ui(this.pFXAA, "uTex", 0);
        this._u2(this.pFXAA, "uTexel", [1 / W, 1 / H]);
        quad();
      } else {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ldr.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      }
    }
    dispose() {
      const gl = this.gl;
      if (!gl) return;
      this.canvas.removeEventListener("webglcontextlost", this._onLost);
      this.canvas.removeEventListener("webglcontextrestored", this._onRestored);
      for (const e of this.vaoCache.values()) {
        gl.deleteVertexArray(e.vao);
        for (const b of e.bufs) gl.deleteBuffer(b);
      }
      for (const e of this.texCache.values()) gl.deleteTexture(e.tex);
      for (const e of this.batchCache.values()) {
        gl.deleteVertexArray(e.vao);
        gl.deleteBuffer(e.buf);
        gl.deleteBuffer(e.cbuf);
      }
      for (const e of this.partCache.values()) {
        gl.deleteVertexArray(e.vao);
        gl.deleteBuffer(e.buf);
      }
      for (const p of [this.pMesh, this.pFallback, this.pInst, this.pDepth, this.pPart, this.pSky, this.pLines, this.pBright, this.pBlur, this.pSSAO, this.pSSAOBlur, this.pSSR, this.pComposite, this.pFXAA]) {
        if (p) gl.deleteProgram(p);
      }
      if (this._targets) for (const k of Object.keys(this._targets)) this._freeTarget(this._targets[k]);
      if (this.shadowTex) gl.deleteTexture(this.shadowTex);
      if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
      if (this._postVAO) gl.deleteVertexArray(this._postVAO);
      if (this._corners) gl.deleteBuffer(this._corners);
      if (this._lineVAO) gl.deleteVertexArray(this._lineVAO);
      if (this._lineBuf) gl.deleteBuffer(this._lineBuf);
      this.vaoCache.clear();
      this.texCache.clear();
      this.batchCache.clear();
      this.partCache.clear();
      this._lost = true;
    }
  };
  function vnorm(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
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

  // src/scene.js
  init_math();
  init_materials();
  var NEXT_ID = 1;
  var Entity = class {
    constructor(props = {}) {
      this.id = NEXT_ID++;
      this.name = props.name || "Entity";
      this.parent = props.parent ?? null;
      this.position = vec3(props.position, [0, 0, 0]);
      this.rotation = quatNorm(props.rotation, [0, 0, 0, 1]);
      this.scale = vec3(props.scale, [1, 1, 1], 1e-4, 1e6);
      this.visible = props.visible !== false;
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
    set position(v) {
      this._position = vec3(v, [0, 0, 0]);
      this._dirty = true;
    }
    get position() {
      return this._position;
    }
    set rotation(v) {
      this._rotation = quatNorm(v, [0, 0, 0, 1]);
      this._dirty = true;
    }
    get rotation() {
      return this._rotation;
    }
    set scale(v) {
      this._scale = vec3(v, [1, 1, 1], 1e-4, 1e6);
      this._dirty = true;
    }
    get scale() {
      return this._scale;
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
    const intensity = num2(l.intensity, type === "sun" ? 2.4 : type === "ambient" ? 0.35 : 18, 0, 1e5);
    return {
      type,
      color: colorToRGB(l.color, [1, 1, 1]),
      intensity,
      range: num2(l.range, type === "sun" ? 0 : 22, 0, 1e5),
      direction: vec3(l.direction, [0.4, 0.8, 0.3]),
      castShadow: l.castShadow !== false
    };
  }
  var Scene = class {
    constructor() {
      this.entities = /* @__PURE__ */ new Map();
      this.roots = [];
      this.sky = { top: [0.18, 0.28, 0.42], bottom: [0.72, 0.78, 0.82], sun: [1, 0.96, 0.88], sunIntensity: 2.2, stars: 0 };
      this.fog = { density: 6e-3, color: [0.65, 0.72, 0.78], height: 0.15 };
      this.nameCounters = {};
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
      if (props instanceof Entity) {
        this.entities.set(props.id, props);
        this.roots.push(props.id);
        this._kids = null;
        return props;
      }
      const e = new Entity(props);
      this.entities.set(e.id, e);
      this.roots.push(e.id);
      this._kids = null;
      return e;
    }
    remove(idOrEntity) {
      const id = typeof idOrEntity === "object" ? idOrEntity.id : idOrEntity;
      const e = this.entities.get(id);
      if (!e) return false;
      for (const c of this.entities.values()) {
        if (c.parent === id) c.parent = null;
      }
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
      this._kids = null;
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
    evaluate() {
      const byParent = /* @__PURE__ */ new Map();
      for (const e of this.entities.values()) {
        if (!byParent.has(e.parent)) byParent.set(e.parent, []);
        byParent.get(e.parent).push(e);
      }
      const walk = (e, parentWorld, parentDirty) => {
        const dirty = parentDirty || e._dirty;
        if (dirty) {
          m4.fromTRS(e.local, e.position, e.rotation, e.scale);
          if (parentWorld) m4.mul(e.world, parentWorld, e.local);
          else e.world.set(e.local);
          e._dirty = false;
        }
        const kids = byParent.get(e.id);
        if (kids) for (const c of kids) walk(c, e.world, dirty);
      };
      for (const id of this.roots) {
        const e = this.entities.get(id);
        if (e) walk(e, null, false);
      }
    }
    /** World-space AABB from geometry bounds + world matrix. */
    worldAABB(e) {
      const g = e.mesh?.geo;
      if (!g) return null;
      const rb = e.rig?.bounds;
      const [lo, hi] = rb && rb.min && rb.max ? [rb.min, rb.max] : g.aabb;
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
      const probes = [];
      const add2 = (pos, color, radius) => {
        if (probes.length >= 8) return;
        probes.push({ pos: vec3(pos), color: color.map((c) => Math.min(8, Math.max(0, c))), radius: num2(radius, 6, 0.5, 80) });
      };
      for (const e of this.entities.values()) {
        if (!e.visible) continue;
        if (e.light && (e.light.type === "point" || e.light.type === "spot")) {
          add2(m4.transformPoint(e.world, [0, 0, 0]), e.light.color.map((c) => c * e.light.intensity * 0.06), e.light.range || 12);
        }
        const m = e.mesh?.material;
        if (m && m.emissiveIntensity > 0.2) {
          const lum = m.emissive[0] + m.emissive[1] + m.emissive[2];
          if (lum > 0.05) add2(m4.transformPoint(e.world, [0, 0, 0]), m.emissive.map((c) => c * m.emissiveIntensity * 0.5), 7);
        }
      }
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
  var clamp2 = (v, a, b) => v < a ? a : v > b ? b : v;
  var len3 = (v) => Math.hypot(v[0], v[1], v[2]);
  var finite = (v, d) => Number.isFinite(v) ? v : d;
  var vec32 = (v, d = [0, 0, 0]) => [
    finite(v?.[0], d[0]),
    finite(v?.[1], d[1]),
    finite(v?.[2], d[2])
  ];
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var NEXT_BODY = 1;
  var segEnds = (pos, hh) => [
    [pos[0], pos[1] - hh, pos[2]],
    [pos[0], pos[1] + hh, pos[2]]
  ];
  function closestOnSegment(p, a, b) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const t = clamp2(dot([p[0] - a[0], p[1] - a[1], p[2] - a[2]], ab) / (dot(ab, ab) || 1), 0, 1);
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
      t = clamp2(f / e, 0, 1);
    } else {
      const c = dot(d1, r);
      if (e <= 1e-12) {
        t = 0;
        s = clamp2(-c / a, 0, 1);
      } else {
        const b = dot(d1, d2), denom = a * e - b * b;
        s = denom > 1e-12 ? clamp2((b * f - c * e) / denom, 0, 1) : 0;
        t = (b * s + f) / e;
        if (t < 0) {
          t = 0;
          s = clamp2(-c / a, 0, 1);
        } else if (t > 1) {
          t = 1;
          s = clamp2((b - c) / a, 0, 1);
        }
      }
    }
    return [
      [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s],
      [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]
    ];
  }
  function sphereBoxPen(center, radius, box) {
    const [lo, hi] = box.aabb;
    const c = [clamp2(center[0], lo[0], hi[0]), clamp2(center[1], lo[1], hi[1]), clamp2(center[2], lo[2], hi[2])];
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
    const [lo, hi] = box.aabb;
    const [a, b] = segEnds(pos, hh);
    let q = closestOnSegment(box.pos, a, b);
    let c = q;
    for (let i = 0; i < 4; i++) {
      c = [clamp2(q[0], lo[0], hi[0]), clamp2(q[1], lo[1], hi[1]), clamp2(q[2], lo[2], hi[2])];
      q = closestOnSegment(c, a, b);
    }
    c = [clamp2(q[0], lo[0], hi[0]), clamp2(q[1], lo[1], hi[1]), clamp2(q[2], lo[2], hi[2])];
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
      this.shape = opts.shape === "box" || opts.shape === "capsule" ? opts.shape : "sphere";
      this.radius = Math.max(1e-3, finite(opts.radius, 0.5));
      this.half = vec32(opts.half, [0.5, 0.5, 0.5]).map((v) => Math.max(1e-3, v));
      const rawHeight = finite(opts.height, opts.half ? this.half[1] * 2 : this.radius * 2 + 1);
      this.height = Math.max(this.radius * 2, rawHeight);
      this.halfHeight = Math.max(0, this.height / 2 - this.radius);
      this.pos = vec32(opts.pos ?? opts.position);
      this.vel = vec32(opts.vel ?? opts.velocity);
      this.angVel = vec32(opts.angVel);
      this.quat = [finite(opts.quat?.[0], 0), finite(opts.quat?.[1], 0), finite(opts.quat?.[2], 0), finite(opts.quat?.[3], 1)];
      const ql = Math.hypot(...this.quat) || 1;
      this.quat = this.quat.map((v) => v / ql);
      this.dynamic = opts.dynamic ?? true;
      this.mass = Math.max(1e-4, finite(opts.mass, 1));
      this.invMass = this.dynamic ? 1 / this.mass : 0;
      this.restitution = clamp2(finite(opts.restitution, 0.35), 0, 1);
      this.friction = clamp2(finite(opts.friction, 0.55), 0, 2);
      this.linearDamping = clamp2(finite(opts.linearDamping, 0.02), 0, 1);
      this.angularDamping = clamp2(finite(opts.angularDamping, 0.12), 0, 1);
      this.isTrigger = !!opts.isTrigger;
      this.entity = opts.entity ?? null;
      this.onCollide = opts.onCollide || null;
      this.onTriggerEnter = opts.onTriggerEnter || null;
      this.onTriggerExit = opts.onTriggerExit || null;
      this.sleeping = false;
      this.sleepTimer = 0;
      this._touching = /* @__PURE__ */ new Set();
    }
    get position() {
      return this.pos;
    }
    set position(v) {
      this.pos = vec32(v, this.pos);
    }
    get velocity() {
      return this.vel;
    }
    set velocity(v) {
      this.vel = vec32(v, this.vel);
    }
    get aabb() {
      const r = this.shape === "sphere" ? [this.radius, this.radius, this.radius] : this.shape === "capsule" ? [this.radius, this.halfHeight + this.radius, this.radius] : this.half;
      return [
        [this.pos[0] - r[0], this.pos[1] - r[1], this.pos[2] - r[2]],
        [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]]
      ];
    }
    applyImpulse(imp) {
      if (!this.dynamic || !imp) return;
      this.vel[0] += finite(imp[0], 0) * this.invMass;
      this.vel[1] += finite(imp[1], 0) * this.invMass;
      this.vel[2] += finite(imp[2], 0) * this.invMass;
      this.sleeping = false;
    }
    wake() {
      this.sleeping = false;
      this.sleepTimer = 0;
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
      this.pos = vec32(this.pos);
      this.vel = vec32(this.vel);
      this.angVel = vec32(this.angVel);
      if (!this.quat.every(Number.isFinite) || Math.hypot(...this.quat) < 1e-9) this.quat = [0, 0, 0, 1];
    }
  };
  var PhysicsWorld = class {
    constructor(opts = {}) {
      opts = opts && typeof opts === "object" ? opts : {};
      this.gravity = opts.gravity ? vec32(opts.gravity, [0, GRAV, 0]) : [0, GRAV, 0];
      this.bodies = [];
      this.events = [];
      this.iterations = Math.round(clamp2(finite(opts.iterations, 4), 1, 12));
      this.cellSize = Math.max(0.5, finite(opts.cellSize, 5));
      this.allowSleep = opts.allowSleep !== false;
      this._grid = /* @__PURE__ */ new Map();
      this._pairs = [];
      this._contactKeys = /* @__PURE__ */ new Set();
    }
    add(opts) {
      const b = opts instanceof Body ? opts : new Body(opts);
      if (!this.bodies.includes(b)) this.bodies.push(b);
      return b;
    }
    addBody(opts) {
      return this.add(opts);
    }
    remove(body) {
      const i = this.bodies.indexOf(body);
      if (i >= 0) this.bodies.splice(i, 1);
      for (const o of this.bodies) o._touching.delete(body?.id);
    }
    clear() {
      this.bodies.length = 0;
      this.events.length = 0;
    }
    step(dt) {
      dt = clamp2(finite(dt, 1 / 60), 1e-4, 1 / 20);
      const g = vec32(this.gravity, [0, GRAV, 0]);
      this.gravity = g;
      for (const b of this.bodies) {
        b._sanitize();
        if (!b.dynamic) continue;
        if (b.sleeping) {
          const [lo, hi] = b.aabb;
          const supported = this.bodies.some((o) => {
            if (o === b || o.isTrigger) return false;
            const [olo, ohi] = o.aabb;
            return olo[0] <= hi[0] + 0.05 && ohi[0] >= lo[0] - 0.05 && olo[1] <= hi[1] + 0.05 && ohi[1] >= lo[1] - 0.05 && olo[2] <= hi[2] + 0.05 && ohi[2] >= lo[2] - 0.05;
          });
          if (supported) continue;
          b.wake();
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
        for (const id of [...b._touching]) {
          const key = b.id < id ? `${b.id}:${id}` : `${id}:${b.id}`;
          if (this._contactKeys.has(key)) continue;
          b._touching.delete(id);
          if (b.isTrigger && b.onTriggerExit) {
            const other = this.bodies.find((o) => o.id === id);
            if (other) b.onTriggerExit(other, b);
          }
        }
      }
      for (const b of this.bodies) {
        b._sanitize();
        if (!b.dynamic || b.sleeping) continue;
        const v2 = dot(b.vel, b.vel);
        if (v2 < 9e-4 && this.allowSleep) {
          b.sleepTimer += dt;
          if (b.sleepTimer > 0.6) {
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
      this._grid.clear();
      this._pairs = [];
      const seen = /* @__PURE__ */ new Set();
      for (const b of this.bodies) {
        const [lo, hi] = b.aabb;
        const x0 = Math.floor(lo[0] / cs), x1 = Math.floor(hi[0] / cs);
        const y0 = Math.floor(lo[1] / cs), y1 = Math.floor(hi[1] / cs);
        const z0 = Math.floor(lo[2] / cs), z1 = Math.floor(hi[2] / cs);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          const key = `${x},${y},${z}`;
          let cell = this._grid.get(key);
          if (!cell) {
            cell = [];
            this._grid.set(key, cell);
          }
          for (const other of cell) {
            if (other === b || !other.dynamic && !b.dynamic) continue;
            const [p, q] = other.id < b.id ? [other, b] : [b, other];
            const pk = `${p.id}:${q.id}`;
            if (seen.has(pk)) continue;
            seen.add(pk);
            this._pairs.push([p, q]);
          }
          cell.push(b);
        }
      }
    }
    // Returns {n, pen} with n pointing a -> b, or null when separated.
    _penetration(a, b) {
      const sa = a.shape, sb = b.shape;
      if (sa === "sphere" && sb === "sphere") {
        const d2 = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
        const dist2 = len3(d2), r2 = a.radius + b.radius;
        if (dist2 >= r2) return null;
        if (dist2 < 1e-9) return { n: [0, 1, 0], pen: r2 };
        return { n: [d2[0] / dist2, d2[1] / dist2, d2[2] / dist2], pen: r2 - dist2 };
      }
      if (sa === "box" && sb === "box") {
        const [alo, ahi] = a.aabb, [blo, bhi] = b.aabb;
        const overlap = [
          Math.min(ahi[0], bhi[0]) - Math.max(alo[0], blo[0]),
          Math.min(ahi[1], bhi[1]) - Math.max(alo[1], blo[1]),
          Math.min(ahi[2], bhi[2]) - Math.max(alo[2], blo[2])
        ];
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
      const hit = this._penetration(a, b);
      if (!hit || !(hit.pen > 0)) return;
      this._contact(a, b, hit.n, hit.pen);
    }
    _contact(a, b, n2, pen) {
      const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
      const firstThisStep = !this._contactKeys.has(key);
      this._contactKeys.add(key);
      if (a.isTrigger || b.isTrigger) {
        const trig = a.isTrigger ? a : b;
        const other = a.isTrigger ? b : a;
        if (!trig._touching.has(other.id)) {
          trig._touching.add(other.id);
          if (trig.onTriggerEnter) trig.onTriggerEnter(other, trig);
        }
        other._touching.add(trig.id);
        if (firstThisStep) this.events.push({ type: "trigger", trigger: trig, other });
        return;
      }
      a._touching.add(b.id);
      b._touching.add(a.id);
      const invSum = a.invMass + b.invMass;
      if (invSum <= 0) return;
      const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
      const vn = dot(rv, n2);
      if (vn < -0.3) {
        a.wake();
        b.wake();
      }
      const corr = Math.max(pen - 5e-4, 0) * 0.85 / invSum;
      if (a.dynamic) {
        a.pos[0] -= n2[0] * corr * a.invMass;
        a.pos[1] -= n2[1] * corr * a.invMass;
        a.pos[2] -= n2[2] * corr * a.invMass;
      }
      if (b.dynamic) {
        b.pos[0] += n2[0] * corr * b.invMass;
        b.pos[1] += n2[1] * corr * b.invMass;
        b.pos[2] += n2[2] * corr * b.invMass;
      }
      if (vn >= 0) {
        if (firstThisStep) {
          this.events.push({ type: "collide", a, b, impulse: 0, normal: [...n2] });
          if (a.onCollide) a.onCollide(b, 0);
          if (b.onCollide) b.onCollide(a, 0);
        }
        return;
      }
      const e = -vn > 1 ? Math.min(a.restitution, b.restitution) : 0;
      const j = -(1 + e) * vn / invSum;
      const imp = [n2[0] * j, n2[1] * j, n2[2] * j];
      a.applyImpulse([-imp[0], -imp[1], -imp[2]]);
      b.applyImpulse(imp);
      const t = [rv[0] - vn * n2[0], rv[1] - vn * n2[1], rv[2] - vn * n2[2]];
      const tl = len3(t);
      if (tl > 1e-5) {
        const tx = t[0] / tl, ty = t[1] / tl, tz = t[2] / tl;
        const jt = -(rv[0] * tx + rv[1] * ty + rv[2] * tz) / invSum;
        const mu = Math.sqrt(a.friction * b.friction);
        const fj = clamp2(jt, -mu * j, mu * j);
        a.applyImpulse([-tx * fj, -ty * fj, -tz * fj]);
        b.applyImpulse([tx * fj, ty * fj, tz * fj]);
      }
      if (firstThisStep) {
        this.events.push({ type: "collide", a, b, impulse: j, normal: [...n2] });
        if (a.onCollide) a.onCollide(b, j);
        if (b.onCollide) b.onCollide(a, j);
      }
    }
    raycast(origin, dir, maxDist = 100) {
      if (!origin || !dir) return null;
      const o = vec32(origin);
      const raw = vec32(dir);
      const dl = len3(raw);
      if (dl < 1e-12) return null;
      const d = [raw[0] / dl, raw[1] / dl, raw[2] / dl];
      let best = null, bestT = Math.max(0, finite(maxDist, 100)), bestN = null;
      const consider = (body, t, n2) => {
        if (t !== null && Number.isFinite(t) && t >= 0 && t < bestT) {
          bestT = t;
          best = body;
          bestN = n2;
        }
      };
      for (const b of this.bodies) {
        if (b.shape === "sphere") {
          const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
          const bq = dot(oc, d);
          const cq = dot(oc, oc) - b.radius ** 2;
          const disc = bq * bq - cq;
          if (disc < 0) continue;
          let t = -bq - Math.sqrt(disc);
          if (t < 0) t = -bq + Math.sqrt(disc);
          if (t < 0) continue;
          const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
          consider(b, t, [(p[0] - b.pos[0]) / b.radius, (p[1] - b.pos[1]) / b.radius, (p[2] - b.pos[2]) / b.radius]);
        } else if (b.shape === "box") {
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
            consider(b, t, [(p[0] - c[0]) / b.radius, (p[1] - c[1]) / b.radius, (p[2] - c[2]) / b.radius]);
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
                consider(b, t, [(p[0] - b.pos[0]) / b.radius, 0, (p[2] - b.pos[2]) / b.radius]);
                break;
              }
            }
          }
        }
      }
      if (!best) return null;
      return {
        body: best,
        point: [o[0] + d[0] * bestT, o[1] + d[1] * bestT, o[2] + d[2] * bestT],
        normal: bestN,
        distance: bestT
      };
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
      this.dashDuration = clamp2(finite(opts.dashDuration, 0.18), 0.01, 2);
      this.dashCooldown = Math.max(0, finite(opts.dashCooldown, 0.6));
      this.position = vec32(opts.position ?? opts.pos, [0, this.height / 2, 0]);
      this.velocity = vec32(opts.velocity ?? opts.vel);
      this.grounded = false;
      this._input = [0, 0, 0];
      this._facing = [0, 0, -1];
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
      return this._dashCooldown <= 0;
    }
    get dashCooldownRemaining() {
      return Math.max(0, this._dashCooldown);
    }
    get feetY() {
      return this.position[1] - this.height / 2;
    }
    teleport(position) {
      this.position = vec32(position, this.position);
      this.velocity = [0, 0, 0];
      this.grounded = false;
      return this;
    }
    // inputVec: desired move direction (y ignored, magnitude clamped to 1).
    // With dt, advances one step; without dt, just stores the input.
    move(inputVec, dt) {
      const v = vec32(inputVec);
      v[1] = 0;
      const l = len3(v);
      if (l > 1e-6) this._facing = [v[0] / l, 0, v[2] / l];
      if (l > 1) {
        v[0] /= l;
        v[2] /= l;
      }
      this._input = v;
      if (dt != null) this.update(dt);
      return this;
    }
    jump() {
      if (!this.grounded) return false;
      this.velocity[1] = this.jumpSpeed;
      this.grounded = false;
      return true;
    }
    // Fast horizontal burst. power = dash speed (units/s); dir defaults to the
    // current facing. Returns false while on cooldown.
    dash(dir, power) {
      if (this._dashCooldown > 0) return false;
      let v = dir ? vec32(dir) : [...this._facing];
      v[1] = 0;
      let l = len3(v);
      if (l < 1e-9) {
        v = [...this._facing];
        l = len3(v) || 1;
      }
      const p = clamp2(finite(power, this.dashSpeed), 0, 60);
      this._dashVel = [v[0] / l * p, 0, v[2] / l * p];
      this._facing = [v[0] / l, 0, v[2] / l];
      this._dashTime = this.dashDuration;
      this._dashCooldown = this.dashCooldown;
      this.velocity[0] = this._dashVel[0];
      this.velocity[2] = this._dashVel[2];
      return true;
    }
    update(dt, input) {
      if (input !== void 0) {
        const v = Array.isArray(input) ? input : input?.move || input?.axis && [input.axis[0], 0, input.axis[1]] || [input?.x || 0, 0, input?.z || 0];
        this._input = vec32(v);
        if (input?.jump) this.jump();
      }
      dt = clamp2(finite(dt, 1 / 60), 0, 0.25);
      this.position = vec32(this.position, [0, this.height / 2, 0]);
      this.velocity = vec32(this.velocity);
      if (dt <= 0) return this;
      const speedNow = Math.max(len3(this.velocity), this._dashTime > 0 ? len3(this._dashVel) : 0, this.speed);
      const sub2 = Math.round(clamp2(Math.ceil(speedNow * dt / (this.radius * 0.5)), 1, 32));
      const h = dt / sub2;
      for (let i = 0; i < sub2; i++) this._substep(h);
      this.position = vec32(this.position, [0, this.height / 2, 0]);
      this.velocity = vec32(this.velocity);
      return this;
    }
    _obstacles() {
      if (!this.world?.bodies) return [];
      return this.world.bodies.filter((b) => !b.dynamic && !b.isTrigger);
    }
    // Penetration of this capsule vs one obstacle; normal points obstacle -> character.
    _penVs(ob) {
      if (ob.shape === "box") return capsuleBoxPen(this.position, this.halfHeight, this.radius, ob);
      if (ob.shape === "sphere") {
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
    _substep(h) {
      this._dashCooldown = Math.max(0, this._dashCooldown - h);
      const dashing = this._dashTime > 0;
      if (dashing) this._dashTime = Math.max(0, this._dashTime - h);
      const wasGrounded = this.grounded;
      const desired = dashing ? this._dashVel : [this._input[0] * this.speed, 0, this._input[2] * this.speed];
      const k = dashing ? 40 : wasGrounded ? 18 : 4;
      const blend = 1 - Math.exp(-k * h);
      this.velocity[0] += (desired[0] - this.velocity[0]) * blend;
      this.velocity[2] += (desired[2] - this.velocity[2]) * blend;
      this.velocity[1] = Math.max(this.velocity[1] + this.gravity * h, -50);
      this.position[0] += this.velocity[0] * h;
      this.position[1] += this.velocity[1] * h;
      this.position[2] += this.velocity[2] * h;
      this.grounded = false;
      const obstacles = this._obstacles();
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
    raycast: (world, o, d, m) => world.raycast(o, d, m)
  };

  // src/particles.js
  var ParticleSystem = class {
    constructor(opts = {}) {
      this.max = Math.max(16, Math.min(65536, opts.max ?? 4096));
      this.data = new Float32Array(this.max * 8);
      this.vel = new Float32Array(this.max * 3);
      this.life = new Float32Array(this.max);
      this.maxLife = new Float32Array(this.max);
      this.size0 = new Float32Array(this.max);
      this.size1 = new Float32Array(this.max);
      this.grav = new Float32Array(this.max);
      this.drag = new Float32Array(this.max);
      this.alive = 0;
      this.count = 0;
      this.blend = opts.blend ?? "additive";
      this._emitAcc = 0;
    }
    emit(p = {}) {
      if (this.alive >= this.max) return -1;
      const i = this.alive++;
      const d = this.data, v = this.vel;
      const pos = p.pos || [0, 0, 0];
      d[i * 8] = n(pos[0]);
      d[i * 8 + 1] = n(pos[1]);
      d[i * 8 + 2] = n(pos[2]);
      const c = p.color || [1, 0.6, 0.2, 1];
      d[i * 8 + 3] = n(c[0], 1);
      d[i * 8 + 4] = n(c[1], 0.6);
      d[i * 8 + 5] = n(c[2], 0.2);
      d[i * 8 + 6] = n(c[3], 1);
      d[i * 8 + 7] = n(p.size, 0.2);
      v[i * 3] = n(p.vel?.[0]);
      v[i * 3 + 1] = n(p.vel?.[1]);
      v[i * 3 + 2] = n(p.vel?.[2]);
      this.maxLife[i] = this.life[i] = Math.max(0.01, n(p.life, 1));
      this.size0[i] = Math.max(1e-3, n(p.size, 0.2));
      this.size1[i] = Math.max(0, n(p.sizeEnd, this.size0[i] * 0.2));
      this.grav[i] = n(p.gravity, 0);
      this.drag[i] = n(p.drag, 0.98);
      return i;
    }
    burst(pos, opts = {}) {
      const count = Math.min(512, opts.count ?? 24);
      const speed = n(opts.speed, 6), spread = n(opts.spread, 1);
      for (let k = 0; k < count; k++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const s = speed * (0.35 + Math.random() * 0.65);
        this.emit({
          pos: [n(pos?.[0]) + (Math.random() - 0.5) * 0.2, n(pos?.[1]) + (Math.random() - 0.5) * 0.2, n(pos?.[2]) + (Math.random() - 0.5) * 0.2],
          vel: [Math.sin(ph) * Math.cos(th) * s * spread, Math.cos(ph) * s * spread, Math.sin(ph) * Math.sin(th) * s * spread],
          color: opts.color || [1, 0.55, 0.15, 1],
          size: (opts.size ?? 0.22) * (0.6 + Math.random() * 0.8),
          sizeEnd: opts.sizeEnd ?? 0.02,
          life: (opts.life ?? 0.7) * (0.6 + Math.random() * 0.7),
          gravity: opts.gravity ?? -6,
          drag: opts.drag ?? 0.96
        });
      }
    }
    trail(pos, opts = {}) {
      const rate = Math.max(0, n(opts.rate, 60));
      this._emitAcc += rate * n(opts.dt, 0.016);
      let count = Math.floor(this._emitAcc);
      this._emitAcc -= count;
      if (count > 40) count = 40;
      for (let k = 0; k < count; k++) {
        const jitter = opts.jitter ?? 0.25;
        this.emit({
          pos: [n(pos?.[0]) + (Math.random() - 0.5) * jitter, n(pos?.[1]) + (Math.random() - 0.5) * jitter, n(pos?.[2]) + (Math.random() - 0.5) * jitter],
          vel: [
            n(opts.vel?.[0]) + (Math.random() - 0.5) * (opts.spread ?? 1.5),
            n(opts.vel?.[1]) + (Math.random() - 0.5) * (opts.spread ?? 1.5),
            n(opts.vel?.[2]) + (Math.random() - 0.5) * (opts.spread ?? 1.5)
          ],
          color: opts.color || [0.2, 0.9, 1, 1],
          size: opts.size ?? 0.18,
          sizeEnd: opts.sizeEnd ?? 0.01,
          life: opts.life ?? 0.55,
          gravity: opts.gravity ?? 0,
          drag: opts.drag ?? 0.94
        });
      }
    }
    update(dt) {
      dt = Math.min(Math.max(dt, 1e-4), 0.1);
      const d = this.data, v = this.vel;
      let w = 0;
      for (let i = 0; i < this.alive; i++) {
        this.life[i] -= dt;
        if (this.life[i] <= 0) continue;
        const drag = Math.exp(-this.drag[i] * dt * 60);
        v[i * 3] *= drag;
        v[i * 3 + 1] = v[i * 3 + 1] * drag + this.grav[i] * dt;
        v[i * 3 + 2] *= drag;
        d[i * 8] += v[i * 3] * dt;
        d[i * 8 + 1] += v[i * 3 + 1] * dt;
        d[i * 8 + 2] += v[i * 3 + 2] * dt;
        const t = 1 - this.life[i] / this.maxLife[i];
        d[i * 8 + 7] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
        d[i * 8 + 6] = (1 - t) * (1 - t);
        if (w !== i) {
          for (let k = 0; k < 8; k++) d[w * 8 + k] = d[i * 8 + k];
          v[w * 3] = v[i * 3];
          v[w * 3 + 1] = v[i * 3 + 1];
          v[w * 3 + 2] = v[i * 3 + 2];
          this.life[w] = this.life[i];
          this.maxLife[w] = this.maxLife[i];
          this.size0[w] = this.size0[i];
          this.size1[w] = this.size1[i];
          this.grav[w] = this.grav[i];
          this.drag[w] = this.drag[i];
        }
        w++;
      }
      this.alive = w;
      this.count = w;
    }
    clear() {
      this.alive = 0;
      this.count = 0;
      this._emitAcc = 0;
    }
    dispose() {
      this.clear();
    }
  };
  function n(v, d = 0) {
    const x = typeof v === "number" ? v : parseFloat(v);
    return Number.isFinite(x) ? x : d;
  }

  // src/audio.js
  var AudioEngine = class {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      this.musicBus = null;
      this.muted = false;
      this.theme = null;
      this._timer = null;
      this._step = 0;
      this._next = 0;
    }
    ensure() {
      if (typeof window === "undefined") return false;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.65;
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.ratio.value = 6;
          this.master.connect(comp);
          comp.connect(this.ctx.destination);
          this.sfxBus = this.ctx.createGain();
          this.sfxBus.gain.value = 0.9;
          this.sfxBus.connect(this.master);
          this.musicBus = this.ctx.createGain();
          this.musicBus.gain.value = 0.45;
          this.musicBus.connect(this.master);
        } catch {
          return false;
        }
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {
      });
      return true;
    }
    setMuted(m) {
      this.muted = !!m;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.65;
    }
    _noiseBuf(dur = 1) {
      if (!this._noise || this._noise.duration < dur) {
        const n2 = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, n2, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n2; i++) d[i] = Math.random() * 2 - 1;
        this._noise = buf;
      }
      return this._noise;
    }
    _tone({ freq = 440, end, type = "sine", dur = 0.2, gain = 0.3, attack = 5e-3, delay = 0, bus, detune = 0 }) {
      const t0 = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (end) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
      o.detune.value = detune;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(1e-4, t0);
      g.gain.linearRampToValueAtTime(Math.max(2e-4, gain), t0 + attack);
      g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      o.connect(g);
      g.connect(bus || this.sfxBus);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    }
    _noiseHit({ dur = 0.3, gain = 0.4, freq = 800, q = 1, delay = 0, sweepTo }) {
      const t0 = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf(Math.max(0.5, dur + 0.1));
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.setValueAtTime(freq, t0);
      f.Q.value = q;
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(2e-4, gain), t0);
      g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxBus);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    }
    sfx(name, opts = {}) {
      if (!this.ensure() || this.muted) return;
      const p = opts.pitch ?? 1;
      switch (name) {
        case "pickup":
          this._tone({ freq: 660 * p, end: 1320 * p, type: "triangle", dur: 0.12, gain: 0.25 });
          this._tone({ freq: 990 * p, end: 1980 * p, type: "sine", dur: 0.1, gain: 0.16, delay: 0.06 });
          break;
        case "jump":
          this._tone({ freq: 220 * p, end: 660 * p, type: "square", dur: 0.16, gain: 0.16 });
          break;
        case "hit":
          this._noiseHit({ dur: 0.18, gain: 0.35, freq: 420, q: 0.8, sweepTo: 120 });
          this._tone({ freq: 110 * p, end: 50, type: "sawtooth", dur: 0.2, gain: 0.18 });
          break;
        case "laser":
          this._tone({ freq: 1400 * p, end: 320 * p, type: "sawtooth", dur: 0.16, gain: 0.18 });
          break;
        case "explosion":
          this._noiseHit({ dur: 0.7, gain: 0.5, freq: 900, q: 0.5, sweepTo: 60 });
          this._tone({ freq: 90, end: 32, type: "sine", dur: 0.6, gain: 0.3 });
          break;
        case "ui":
          this._tone({ freq: 880 * p, type: "sine", dur: 0.05, gain: 0.12 });
          break;
        default:
          this._tone({ freq: 440 * p, type: "sine", dur: 0.1, gain: 0.15 });
      }
    }
    music(theme = "synthwave") {
      if (!this.ensure()) return;
      this.stopMusic();
      this.theme = theme;
      const scale = theme === "chill" ? [220, 261.63, 329.63, 392, 440, 523.25] : [110, 130.81, 164.81, 196, 220, 261.63, 329.63];
      this._step = 0;
      this._next = this.ctx.currentTime + 0.1;
      const tick = () => {
        if (!this.ctx || !this.theme) return;
        const now = this.ctx.currentTime;
        while (this._next < now + 0.3) {
          const t = this._next;
          const n2 = scale[this._step % scale.length];
          this._tone({ freq: n2, type: "triangle", dur: 0.5, gain: 0.12, delay: t - now, bus: this.musicBus });
          if (this._step % 4 === 0) this._tone({ freq: n2 / 2, type: "sine", dur: 0.9, gain: 0.18, delay: t - now, bus: this.musicBus });
          if (this._step % 8 === 4) this._tone({ freq: n2 * 2, type: "sine", dur: 0.25, gain: 0.06, delay: t - now, bus: this.musicBus });
          this._step++;
          this._next += theme === "chill" ? 0.42 : 0.24;
        }
        this._timer = setTimeout(tick, 200);
      };
      tick();
    }
    stopMusic() {
      this.theme = null;
      if (this._timer) clearTimeout(this._timer);
      this._timer = null;
    }
    dispose() {
      this.stopMusic();
      if (this.ctx) {
        this.ctx.close().catch(() => {
        });
        this.ctx = null;
      }
    }
  };

  // src/hud.js
  var HUD = class {
    constructor(host, opts = {}) {
      this.host = host;
      this.opts = opts;
      this.el = null;
      this.visible = opts.visible !== false;
      this._last = 0;
      this._build();
    }
    _build() {
      if (typeof document === "undefined") return;
      const el2 = document.createElement("div");
      el2.className = "four-hud";
      el2.style.cssText = `position:absolute;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#eaf6ff;z-index:10;user-select:none;`;
      el2.innerHTML = `
      <div data-brand style="position:absolute;top:16px;left:18px;letter-spacing:.16em;font-size:11px;opacity:.85;">
        <span style="color:#38e0ff;font-weight:700">FOUR.JS</span> <span style="opacity:.6">// ${this.opts.title || "REALTIME ENGINE"}</span>
      </div>
      <div data-stats style="position:absolute;left:18px;bottom:16px;font-size:11px;line-height:1.65;opacity:.9;text-shadow:0 1px 6px #000;">
        <div><b data-fps style="color:#7dffb0">60</b> fps \xB7 <span data-res>1.0x</span></div>
        <div><span data-dc>0</span> draws \xB7 <span data-tris>0</span> tris \xB7 <span data-inst>0</span> inst</div>
        <div data-quality style="color:#ffd166">HIGH</div>
      </div>
      <div data-help style="position:absolute;right:18px;bottom:16px;font-size:11px;opacity:.55;text-align:right;line-height:1.6;">
        drag orbit \xB7 wheel zoom<br>ACES \xB7 GI \xB7 LOD \xB7 DRS
      </div>`;
      (this.host || document.body).appendChild(el2);
      this.el = el2;
      this.q = {
        fps: el2.querySelector("[data-fps]"),
        res: el2.querySelector("[data-res]"),
        dc: el2.querySelector("[data-dc]"),
        tris: el2.querySelector("[data-tris]"),
        inst: el2.querySelector("[data-inst]"),
        quality: el2.querySelector("[data-quality]")
      };
      if (!this.visible) el2.style.display = "none";
    }
    update(stats, quality, resScale) {
      if (!this.el || !this.q) return;
      const now = performance.now();
      if (now - this._last < 180) return;
      this._last = now;
      this.q.fps.textContent = String(Math.round(stats.fps || 0));
      this.q.res.textContent = `${(resScale ?? 1).toFixed(2)}x`;
      this.q.dc.textContent = String(stats.drawCalls || 0);
      this.q.tris.textContent = formatNum(stats.tris || 0);
      this.q.inst.textContent = formatNum(stats.instances || 0);
      this.q.quality.textContent = String(quality || "HIGH").toUpperCase();
    }
    setVisible(v) {
      this.visible = !!v;
      if (this.el) this.el.style.display = this.visible ? "" : "none";
    }
    dispose() {
      if (this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
      this.el = null;
    }
  };
  function formatNum(n2) {
    if (n2 >= 1e6) return (n2 / 1e6).toFixed(1) + "M";
    if (n2 >= 1e3) return (n2 / 1e3).toFixed(1) + "k";
    return String(Math.round(n2));
  }

  // src/engine.js
  init_materials();
  init_geometry();
  init_math();
  var PRESETS = {
    low: {
      resolutionScale: 0.72,
      shadows: true,
      shadowSize: 512,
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
    }
  };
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
    return RENDER_MODES[mode.trim().toLowerCase()] || null;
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
        canvas.width = Math.max(2, Math.floor(num2(opts.width, 1280, 2, 8192)));
        canvas.height = Math.max(2, Math.floor(num2(opts.height, 720, 2, 8192)));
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
      this.quality = opts.quality || this.gpu.tier;
      if (!PRESETS[this.quality]) this.quality = "high";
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
        dist: num2(opts.dist, 13, 0.2, 500),
        yaw: num2(opts.yaw, 0.75),
        pitch: num2(opts.pitch, 0.42, -1.5, 1.5),
        fov: num2(opts.fov, 52, 10, 140),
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
      this.renderer.onContextLost = () => this.log("GPU context lost \u2014 render loop paused safely.", "warn");
      this.renderer.onContextRestored = () => {
        this.log("GPU context restored \u2014 resources rebuilt automatically.");
        this._last = performance.now();
      };
      if (opts.editor === true) this._attachEditor(opts);
      if (opts.autoStart !== false) this.start();
    }
    /** Dynamically load the scene editor (src/editor.js) and attach engine.editor. */
    _attachEditor(opts = {}) {
      this.editorReady = Promise.resolve().then(() => (init_editor(), editor_exports)).then((mod) => {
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
      const el2 = document.createElement("div");
      el2.style.cssText = "position:fixed;inset:0;display:grid;place-items:center;background:#05070c;color:#eaf6ff;font:14px/1.6 ui-monospace,monospace;text-align:center;padding:24px;z-index:99";
      el2.textContent = msg;
      (this.canvas.parentElement || document.body).appendChild(el2);
    }
    log(msg, type = "info") {
      if (!this._logs) this._logs = [];
      this._logs.push({ t: (/* @__PURE__ */ new Date()).toLocaleTimeString(), msg: String(msg), type });
      if (this._logs.length > 200) this._logs.shift();
      if (type === "error") console.error("Four.js:", msg);
      else if (type === "warn") console.warn("Four.js:", msg);
    }
    resize() {
      const c = this.canvas;
      if (!c.clientWidth && !c.clientHeight && c.width >= 2 && c.height >= 2) {
        return { w: c.width, h: c.height };
      }
      const dpr = Math.min(typeof window !== "undefined" && window.devicePixelRatio || 1, this.dprCap);
      let w = Math.floor((c.clientWidth || c.width || typeof window !== "undefined" && window.innerWidth || 800) * dpr);
      let h = Math.floor((c.clientHeight || c.height || typeof window !== "undefined" && window.innerHeight || 600) * dpr);
      if (!Number.isFinite(w) || w < 2) w = 2;
      if (!Number.isFinite(h) || h < 2) h = 2;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      return { w, h };
    }
    setQuality(q) {
      if (!PRESETS[q]) {
        this.log(`Unknown quality "${q}" \u2014 use low, medium, high or ultra.`, "warn");
        return this;
      }
      this.quality = q;
      this.preset = { ...PRESETS[q] };
      this._qualityLocked = true;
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
      this.log(`Quality preset: ${q.toUpperCase()}`);
      return this;
    }
    setAdaptive(v) {
      this.adaptive = !!v;
      return this;
    }
    /** Current decaying shake offset (world units); [0,0,0] when not shaking. */
    _currentShakeOffset() {
      if (this._shakeRemaining <= 0 || this._shakeAmount <= 0 || this._shakeDuration <= 0) {
        this._shakeOffset = [0, 0, 0];
        return this._shakeOffset;
      }
      const decay = this._shakeRemaining / this._shakeDuration;
      const amp = this._shakeAmount * decay * decay;
      const t = this._shakeElapsed;
      this._shakeOffset = [
        amp * (Math.sin(t * 91.7) * 0.7 + Math.sin(t * 47.3 + 1.3) * 0.3),
        amp * (Math.sin(t * 83.1 + 4.1) * 0.7 + Math.sin(t * 59.9 + 0.7) * 0.3),
        amp * (Math.sin(t * 71.3 + 2.2) * 0.7 + Math.sin(t * 53.7 + 5) * 0.3)
      ];
      return this._shakeOffset;
    }
    updateCamera() {
      const c = this.camera;
      c.pitch = clamp(c.pitch, -1.52, 1.52);
      c.dist = Math.max(0.2, c.dist);
      c.fov = clamp(c.fov, 8, 150);
      let eye, target;
      if (c.lookAt) {
        eye = vec3(c.pos, [0, 2, 10]);
        c.target = vec3(c.lookAt, [0, 0, 0]);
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
      if (fov != null) c.fov = num2(fov, c.fov, 8, 150);
      if (dist != null) c.dist = num2(dist, c.dist, 0.2, 500);
      if (yaw != null) c.yaw = num2(yaw, c.yaw);
      if (pitch != null) c.pitch = num2(pitch, c.pitch, -1.52, 1.52);
      this.updateCamera();
      return this;
    }
    orbit(dx, dy) {
      const c = this.camera;
      c.lookAt = null;
      c.yaw -= num2(dx) * 7e-3;
      c.pitch = clamp(c.pitch + num2(dy) * 5e-3, -1.45, 1.45);
      this.updateCamera();
    }
    zoom(d) {
      this.camera.dist = clamp(this.camera.dist * Math.exp(num2(d) * 1e-3), 0.3, 400);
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
        if (!dragging) return;
        const dx = e.clientX - px, dy = e.clientY - py;
        px = e.clientX;
        py = e.clientY;
        this.orbit(dx, dy);
      };
      const up = (e) => {
        dragging = false;
        if (id != null) {
          try {
            c.releasePointerCapture?.(e.pointerId);
          } catch {
          }
        }
      };
      c.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      c.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.zoom(e.deltaY);
      }, { passive: false });
      this._unbindInput = () => {
        c.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        c.removeEventListener("wheel", this);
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
        dt = Math.min(dt, 0.05);
        try {
          this._tick(dt, { measure: true });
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
      const sub2 = Math.max(1, Math.ceil(dt / (1 / 60)));
      const h = dt / sub2;
      for (let i = 0; i < sub2; i++) {
        this._tick(h, { render: i === sub2 - 1 });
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
      try {
        return this.canvas.toDataURL(mime, quality);
      } catch {
        return null;
      }
    }
    _tick(rawDt, { render = true, measure = false } = {}) {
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
            b.entity.position = [...b.pos];
            b.entity.rotation = [...b.quat];
            this.scene.touch(b.entity);
          }
        }
        this.particles.update(dt);
      }
      for (const animator of [...this.animators]) {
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
      if (measure) this._measure(rawDt);
    }
    _renderFrame() {
      this.updateCamera();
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
      return {
        shadows: this.shadows,
        shadowSize: p.shadowSize,
        shadowExtent: 42,
        bloom: this.bloom,
        bloomStrength: p.bloomStrength,
        bloomThreshold: p.bloomThreshold,
        ssao: this.ssao && this._resScale > 0.62,
        ssaoStrength: 0.72,
        ssaoRadius: 1.4,
        ssr: this.ssr && this._resScale > 0.7,
        ssrStrength: 0.35,
        volumetric: this.volumetric,
        volumetricStrength: p.volumetricStrength,
        fxaa: this.fxaa,
        gi: this.gi,
        giEvery: p.giEvery,
        giStrength: p.giStrength,
        exposure: this.exposure,
        vignette: p.vignette,
        grain: p.grain,
        chromatic: p.chromatic,
        resolutionScale: this._resScale,
        time: this._time,
        renderMode: this._renderMode,
        timeScale: this._timeScale,
        hitStop: this._hitStopRemaining > 0,
        shake: { amount: this._shakeRemaining > 0 ? this._shakeAmount * (this._shakeRemaining / Math.max(this._shakeDuration, 1e-6)) : 0, offset: [...this._currentShakeOffset()] },
        lines: this.lines.length ? this.lines : null,
        culling: true,
        batching: true,
        lod: true,
        fogScale: 1,
        sky: true
      };
    }
    _measure(dt) {
      this._frameAcc += dt;
      this._frameCount++;
      if (this._frameCount >= 30) {
        const avg = this._frameAcc / this._frameCount;
        this._fps = 1 / Math.max(avg, 1e-4);
        this._frameAcc = 0;
        this._frameCount = 0;
        if (!this.adaptive || this._qualityLocked) return;
        const now = performance.now();
        if (this._fps < 45 && this._resScale > 0.56 && now - this._lastAdjust > 900) {
          this._resScale = Math.max(0.55, this._resScale - 0.1);
          this._lastAdjust = now;
          this.log(`Dynamic resolution: ${this._resScale.toFixed(2)}x (fps ${Math.round(this._fps)})`);
        } else if (this._fps > 57 && this._resScale < this._baseScale && now - this._lastAdjust > 2200) {
          this._resScale = Math.min(this._baseScale, this._resScale + 0.05);
          this._lastAdjust = now;
        }
      }
    }
    // ---------- content helpers ----------
    spawn(opts = {}) {
      let g = opts.geo || opts.geometry || null;
      if (!g && opts.geoName) g = GENERATORS[opts.geoName]?.() || null;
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
        userData: { ...opts.userData, ownGeo: !!opts.ownGeo },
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
    addLight(type = "point", opts = {}) {
      return this.scene.add({
        name: opts.name || this.scene.uniqueName(type === "sun" ? "Sun" : `${type} light`),
        light: { type, color: opts.color, intensity: opts.intensity, range: opts.range, direction: opts.direction, castShadow: opts.castShadow },
        position: opts.position || [0, 4, 0]
      });
    }
    attachBody(entity, opts = {}) {
      if (!entity) return null;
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
      entity.onDispose.push(() => {
        this.world.remove(b);
        this._bodies.delete(entity.id);
      });
      return b;
    }
    remove(idOrEntity) {
      const e = typeof idOrEntity === "object" ? idOrEntity : this.scene.entities.get(idOrEntity);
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
      return { ...this._stats, fps: this._fps, resolutionScale: this._resScale, quality: this.quality, gpu: this.gpu.name, renderMode: this._renderMode, timeScale: this._timeScale, time: this._time };
    }
    dispose() {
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
      this.audio.dispose();
      this.scene.clear();
      this.world.clear();
      this._bodies.clear();
      this.renderer.dispose();
    }
  };

  // src/index.js
  init_materials();
  init_rig();
  init_animation();

  // src/combat.js
  var finite3 = (v, d) => Number.isFinite(v) ? v : d;
  var clamp3 = (v, a, b) => v < a ? a : v > b ? b : v;
  var _warned = /* @__PURE__ */ new Set();
  function warn(msg) {
    if (_warned.has(msg) || typeof console === "undefined") return;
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
  function sphereHit(a, b) {
    const pa = centerOf(a), pb = centerOf(b);
    const ra = radiusOf(a), rb = radiusOf(b);
    if (!pa || !pb || ra === null || rb === null) {
      warn("sphereHit needs {position:[x,y,z], radius} on both spheres; returning false.");
      return false;
    }
    const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
    const rr = ra + rb;
    return dx * dx + dy * dy + dz * dz <= rr * rr;
  }
  function overlaps(pa, ra, pb, rb) {
    const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
    const rr = ra + rb;
    return dx * dx + dy * dy + dz * dz <= rr * rr;
  }
  var NEXT_FIGHTER = 1;
  var CombatSystem = class {
    /**
     * opts: { defaultDamage=10, defaultKnockback, friendlyFire=false,
     *         hitCooldown=0 (seconds; 0 = once per activation), onHit }
     */
    constructor(opts = {}) {
      if (!opts || typeof opts !== "object") {
        warn("CombatSystem opts must be an object; using defaults.");
        opts = {};
      }
      this.defaultDamage = finite3(opts.defaultDamage, 10);
      this.defaultKnockback = opts.defaultKnockback ?? null;
      this.friendlyFire = !!opts.friendlyFire;
      this.hitCooldown = Math.max(0, finite3(opts.hitCooldown, 0));
      this.onHit = typeof opts.onHit === "function" ? opts.onHit : null;
      this.fighters = /* @__PURE__ */ new Map();
      this.time = 0;
      this._state = /* @__PURE__ */ new WeakMap();
    }
    /** Register {id, rig, team?, onHit?}. Returns the fighter, or null if invalid. */
    register(fighter) {
      if (!fighter || typeof fighter !== "object") {
        warn("register(fighter) needs an object {id, rig, team?, onHit?}.");
        return null;
      }
      if (!fighter.rig || typeof fighter.rig !== "object") {
        warn(`fighter "${fighter.id ?? "?"}" has no rig; not registered.`);
        return null;
      }
      if (fighter.id === void 0 || fighter.id === null) {
        fighter.id = `fighter-${NEXT_FIGHTER++}`;
        warn(`fighter had no id; assigned "${fighter.id}".`);
      }
      if (this.fighters.has(fighter.id)) warn(`fighter id "${fighter.id}" already registered; replacing it.`);
      if (fighter.onHit !== void 0 && typeof fighter.onHit !== "function") {
        warn(`fighter "${fighter.id}" onHit is not a function; ignoring it.`);
        fighter = { ...fighter, onHit: void 0 };
      }
      this.fighters.set(fighter.id, fighter);
      return fighter;
    }
    /** Remove a fighter by id (or by fighter object). Returns true if removed. */
    unregister(id) {
      const key = id && typeof id === "object" ? id.id : id;
      return this.fighters.delete(key);
    }
    getFighter(id) {
      return this.fighters.get(id) || null;
    }
    clear() {
      this.fighters.clear();
    }
    get size() {
      return this.fighters.size;
    }
    _hitboxState(hitbox) {
      let s = this._state.get(hitbox);
      if (!s) {
        s = { wasActive: false, activation: 0, seenStamp: hitbox._combatActivation || 0, hits: /* @__PURE__ */ new Map() };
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
        const step = Math.max(0, finite3(dt, 0));
        if (!Number.isFinite(dt)) warn("update(dt) got a non-finite dt; treating it as 0.");
        this.time += step;
        const fighters = [...this.fighters.values()];
        for (const attacker of fighters) {
          const hitboxes = attacker.rig.hitboxes;
          if (!Array.isArray(hitboxes)) {
            if (hitboxes !== void 0) warn(`fighter "${attacker.id}" rig.hitboxes is not an array; skipping.`);
            continue;
          }
          for (const hitbox of hitboxes) {
            if (!hitbox || typeof hitbox !== "object") continue;
            const state = this._hitboxState(hitbox);
            const stamp = hitbox._combatActivation || 0;
            if (stamp !== state.seenStamp) {
              state.seenStamp = stamp;
              state.activation++;
              state.hits.clear();
            }
            const active = hitbox.active !== false;
            if (!active) {
              state.wasActive = false;
              continue;
            }
            if (!state.wasActive) {
              state.wasActive = true;
              state.activation++;
              state.hits.clear();
            }
            const hp = centerOf(hitbox), hr = radiusOf(hitbox);
            if (!hp || hr === null) {
              warn(`hitbox "${hitbox.name ?? "?"}" has no valid position/radius; skipping.`);
              continue;
            }
            const cooldown = Math.max(0, finite3(hitbox.cooldown, this.hitCooldown));
            for (const defender of fighters) {
              if (defender === attacker || defender.id === attacker.id || defender.rig === attacker.rig) continue;
              if (!this.friendlyFire && attacker.team !== void 0 && attacker.team !== null && defender.team !== void 0 && defender.team !== null && attacker.team === defender.team) continue;
              const lastHit = state.hits.get(defender.id);
              if (lastHit !== void 0 && (cooldown <= 0 || this.time - lastHit < cooldown)) continue;
              const hurtboxes = defender.rig.hurtboxes;
              if (!Array.isArray(hurtboxes)) {
                if (hurtboxes !== void 0) warn(`fighter "${defender.id}" rig.hurtboxes is not an array; skipping.`);
                continue;
              }
              let best = null, bestD2 = Infinity, bestPos = null, bestR = 0;
              for (const hurtbox of hurtboxes) {
                if (!hurtbox || typeof hurtbox !== "object" || hurtbox.active === false) continue;
                const bp = centerOf(hurtbox), br = radiusOf(hurtbox);
                if (!bp || br === null) {
                  warn(`hurtbox "${hurtbox.name ?? "?"}" has no valid position/radius; skipping.`);
                  continue;
                }
                if (!overlaps(hp, hr, bp, br)) continue;
                const dx = hp[0] - bp[0], dy = hp[1] - bp[1], dz = hp[2] - bp[2];
                const d2 = dx * dx + dy * dy + dz * dz;
                if (d2 < bestD2) {
                  best = hurtbox;
                  bestD2 = d2;
                  bestPos = bp;
                  bestR = br;
                }
              }
              if (!best) continue;
              state.hits.set(defender.id, this.time);
              const dist = Math.sqrt(bestD2);
              const direction = dist > 1e-9 ? [(bestPos[0] - hp[0]) / dist, (bestPos[1] - hp[1]) / dist, (bestPos[2] - hp[2]) / dist] : [1, 0, 0];
              const t = hr + bestR > 0 ? hr / (hr + bestR) : 0.5;
              const point = [
                hp[0] + (bestPos[0] - hp[0]) * t,
                hp[1] + (bestPos[1] - hp[1]) * t,
                hp[2] + (bestPos[2] - hp[2]) * t
              ];
              const rawKb = hitbox.knockback ?? this.defaultKnockback;
              const event = {
                attacker,
                defender,
                hitbox,
                hurtbox: best,
                point,
                damage: finite3(hitbox.damage, this.defaultDamage),
                knockback: Array.isArray(rawKb) ? rawKb.map((v) => finite3(v, 0)) : finite3(rawKb, 0),
                direction,
                activation: state.activation,
                time: this.time
              };
              events.push(event);
              for (const cb of [defender.onHit, this.onHit]) {
                if (!cb) continue;
                try {
                  cb(event);
                } catch (err) {
                  warn(`onHit callback threw (${err?.message || err}); combat continues.`);
                }
              }
            }
          }
        }
      } catch (err) {
        warn(`update() recovered from an unexpected error (${err?.message || err}).`);
      }
      return events;
    }
  };
  var FIGHTER_PRESETS = {
    humanoid: {
      hurtboxes: [
        { bone: "Head", name: "Head", radius: 0.22, offset: [0, 0, 0] },
        { bone: "Chest", name: "Chest", radius: 0.32, offset: [0, 0, 0] },
        { bone: "Hips", name: "Hips", radius: 0.28, offset: [0, 0, 0] }
      ],
      hitboxes: [
        { bone: "HandL", name: "HandL", radius: 0.16, offset: [0, 0, 0], damage: 8, knockback: 3 },
        { bone: "HandR", name: "HandR", radius: 0.16, offset: [0, 0, 0], damage: 8, knockback: 3 },
        { bone: "FootL", name: "FootL", radius: 0.18, offset: [0, 0, 0], damage: 12, knockback: 5 },
        { bone: "FootR", name: "FootR", radius: 0.18, offset: [0, 0, 0], damage: 12, knockback: 5 }
      ]
    }
  };
  function attachOne(rig, kind, spec) {
    const attach = kind === "hit" ? rig.attachHitbox : rig.attachHurtbox;
    let box = null;
    if (typeof attach === "function") {
      try {
        box = attach.call(rig, spec.bone, {
          radius: spec.radius,
          offset: [...spec.offset],
          active: kind === "hurt",
          // hurtboxes live, hitboxes start inactive
          name: spec.name
        });
      } catch (err) {
        warn(`rig.attach${kind === "hit" ? "Hitbox" : "Hurtbox"}("${spec.bone}") threw (${err?.message || err}); skipping.`);
        return null;
      }
      if (!box) return null;
    } else {
      const list = kind === "hit" ? rig.hitboxes ?? (rig.hitboxes = []) : rig.hurtboxes ?? (rig.hurtboxes = []);
      if (!Array.isArray(list)) {
        warn(`rig.${kind}boxes is not an array; cannot attach "${spec.name}".`);
        return null;
      }
      box = {
        bone: spec.bone,
        boneIndex: -1,
        radius: spec.radius,
        offset: [...spec.offset],
        active: kind === "hurt",
        position: [0, 0, 0],
        kind,
        name: spec.name
      };
      list.push(box);
    }
    if (spec.damage !== void 0) box.damage = spec.damage;
    if (spec.knockback !== void 0) box.knockback = spec.knockback;
    if (kind === "hit") box.active = false;
    return box;
  }
  function attachFighterBoxes(rig, preset = "humanoid") {
    const out = { hitboxes: [], hurtboxes: [] };
    if (rig && typeof rig === "object" && rig.rig && typeof rig.rig === "object") rig = rig.rig;
    if (!rig || typeof rig !== "object") {
      warn("attachFighterBoxes(rig) needs a rig object.");
      return out;
    }
    let spec = FIGHTER_PRESETS[preset];
    if (!spec) {
      warn(`unknown fighter preset "${preset}"; using "humanoid".`);
      spec = FIGHTER_PRESETS.humanoid;
    }
    for (const s of spec.hurtboxes) {
      const b = attachOne(rig, "hurt", s);
      if (b) out.hurtboxes.push(b);
    }
    for (const s of spec.hitboxes) {
      const b = attachOne(rig, "hit", s);
      if (b) out.hitboxes.push(b);
    }
    return out;
  }
  function setHitboxActive(rig, name, active) {
    let box = null;
    if (name && typeof name === "object") {
      box = name;
    } else if (rig && Array.isArray(rig.hitboxes)) {
      box = rig.hitboxes.find((b) => b && b.name === name) || null;
    }
    if (!box) {
      warn(`setHitboxActive: no hitbox named "${name}" on this rig.`);
      return null;
    }
    box.active = !!active;
    box._combatActivation = (box._combatActivation || 0) + 1;
    if (box._combatHits instanceof Set) box._combatHits.clear();
    return box;
  }
  var ImpactFX = class {
    /** opts: { hitStopScale=0.05 } — timeScale while hit-stop is active. */
    constructor(opts = {}) {
      if (!opts || typeof opts !== "object") {
        warn("ImpactFX opts must be an object; using defaults.");
        opts = {};
      }
      this.hitStopScale = clamp3(finite3(opts.hitStopScale, 0.05), 0, 1);
      this._stopTimer = 0;
      this._shakeAmount = 0;
      this._shakeDuration = 0;
      this._shakeTimer = 0;
      this._t = 0;
    }
    /** Freeze gameplay (timeScale -> hitStopScale) for `seconds` of real time. */
    hitStop(seconds) {
      const s = finite3(seconds, NaN);
      if (!(s > 0)) {
        warn("hitStop(seconds) needs a positive number of seconds.");
        return this;
      }
      this._stopTimer = Math.max(this._stopTimer, s);
      return this;
    }
    /** Start/refresh a decaying shake of `amount` (world units) over `duration`s. */
    shake(amount, duration = 0.3) {
      const a = finite3(amount, NaN), d = finite3(duration, NaN);
      if (!(a > 0) || !(d > 0)) {
        warn("shake(amount, duration) needs positive numbers.");
        return this;
      }
      this._shakeAmount = Math.max(this._shakeAmount * this._shakeDecay(), a);
      this._shakeDuration = Math.max(this._shakeTimer, d);
      this._shakeTimer = this._shakeDuration;
      return this;
    }
    _shakeDecay() {
      if (this._shakeDuration <= 0 || this._shakeTimer <= 0) return 0;
      const k = clamp3(this._shakeTimer / this._shakeDuration, 0, 1);
      return k * k;
    }
    get isHitStopped() {
      return this._stopTimer > 0;
    }
    /** Advance by real (unscaled) dt. Returns { timeScale, shakeOffset:[x,y,z] }. */
    update(realDt) {
      let dt = finite3(realDt, NaN);
      if (!(dt >= 0)) {
        warn("ImpactFX.update(realDt) needs a non-negative dt; treating it as 0.");
        dt = 0;
      }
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
            amp * Math.sin(t * 79.1 + 4.2)
          ];
        }
        if (this._shakeTimer <= 0) {
          this._shakeAmount = 0;
          this._shakeDuration = 0;
        }
      }
      return { timeScale, shakeOffset };
    }
  };

  // src/index.js
  init_gltf();
  init_editor();
  init_fighter();

  // src/guardrails.js
  var ALIASES3 = {
    MeshStandardMaterial: "Material",
    MeshPhysicalMaterial: "Material",
    MeshBasicMaterial: "Material",
    MeshLambertMaterial: "Material",
    MeshPhongMaterial: "Material",
    BoxGeometry: "BoxGeometry",
    CubeGeometry: "BoxGeometry",
    SphereGeometry: "SphereGeometry",
    PlaneGeometry: "PlaneGeometry",
    CylinderGeometry: "CylinderGeometry",
    ConeGeometry: "ConeGeometry",
    TorusGeometry: "TorusGeometry",
    TorusKnotGeometry: "TorusKnotGeometry",
    IcosahedronGeometry: "IcosphereGeometry",
    PerspectiveCamera: "PerspectiveCamera",
    OrthographicCamera: "OrthographicCamera",
    WebGLRenderer: "Renderer",
    PointLight: "PointLight",
    DirectionalLight: "DirectionalLight",
    AmbientLight: "AmbientLight",
    SpotLight: "SpotLight",
    HemisphereLight: "HemisphereLight",
    Group: "Group",
    Mesh: "Mesh",
    Vector3: "Vector3",
    Color: "Color",
    Fog: "Fog",
    Clock: "Clock",
    AnimationMixer: "Animator"
  };
  function tip2(msg) {
    if (typeof console === "undefined") return;
    console.info(`Four.js Tip: ${msg}`);
  }
  function closest(key, keys) {
    let best = null, bestD = Infinity;
    const k = String(key).toLowerCase();
    for (const c of keys) {
      const d = levenshtein(k, c.toLowerCase());
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return bestD <= 3 ? best : null;
  }
  function levenshtein(a, b) {
    const m = a.length, n2 = b.length;
    if (!m) return n2;
    if (!n2) return m;
    let prev = new Array(n2 + 1);
    for (let j = 0; j <= n2; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n2; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n2];
  }
  function guardNamespace(ns) {
    return new Proxy(ns, {
      get(target, key) {
        if (typeof key === "symbol") return target[key];
        if (key in target) return target[key];
        if (key in ALIASES3 && ALIASES3[key] in target) {
          tip2(`\`${key}\` is a Three.js name \u2014 Four.js maps it to \`${ALIASES3[key]}\` automatically.`);
          return target[ALIASES3[key]];
        }
        const near = closest(key, Object.keys(target).concat(Object.keys(ALIASES3)));
        if (near) {
          tip2(`Unknown export \`${String(key)}\` \u2014 did you mean \`${near}\`?`);
          const mapped = near in ALIASES3 ? ALIASES3[near] : near;
          return target[mapped];
        }
        tip2(`Unknown export \`${String(key)}\`. See https://github.com/NinjaSin150/Four.js for the API list.`);
        return void 0;
      },
      has(target, key) {
        return key in target || key in ALIASES3;
      }
    });
  }
  function installGlobals(FOUR2) {
    if (typeof window === "undefined") return;
    try {
      window.FOUR = FOUR2;
      window.Four = FOUR2;
      window.VoltForge = FOUR2;
    } catch {
    }
  }

  // src/index.js
  init_math();
  init_math();
  init_geometry();

  // src/demos.js
  init_materials();
  init_geometry();
  var DEMOS = ["island", "arena", "neon", "asteroids", "fight"];
  function buildDemo(engine, name) {
    if (engine._demoHookOff) {
      engine._demoHookOff();
      engine._demoHookOff = null;
    }
    engine._demoToken = (engine._demoToken || 0) + 1;
    if (typeof engine.clear === "function") engine.clear();
    else {
      engine.scene.clear();
      engine.world.clear();
    }
    engine.scene.nameCounters = {};
    const s = engine.scene;
    s.particleSystems = [engine.particles];
    switch (name) {
      case "arena":
        return arena(engine);
      case "neon":
        return neon(engine);
      case "asteroids":
        return asteroids(engine);
      case "fight":
        return fight(engine);
      case "island":
      default:
        return island(engine);
    }
  }
  function spawn(engine, geo2, mat, pos, opts = {}) {
    return engine.spawn({ geo: geo2, material: mat, position: pos, ...opts });
  }
  function onDemoFrame(engine, fn) {
    engine._demoHookOff = engine.onFrame(fn);
  }
  var yawQuat = (yaw) => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  var tiltX = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t += 1831565813;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r ^= r + Math.imul(r ^ r >>> 7, 61 | r);
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }
  function island(engine) {
    const s = engine.scene;
    const rand = rng(1234);
    s.sky = { top: [0.05, 0.22, 0.62], bottom: [0.55, 0.68, 0.85], sun: [1, 0.88, 0.68], sunIntensity: 3.4, stars: 0 };
    s.fog = { density: 35e-4, color: [0.58, 0.7, 0.84] };
    s.background = [0.42, 0.62, 0.85];
    engine.addLight("sun", { color: [1, 0.9, 0.72], intensity: 2.9, direction: [0.55, 0.8, 0.35] });
    engine.addLight("point", { color: [1, 0.62, 0.25], intensity: 5, range: 8, position: [-4.2, 2.2, 3.6] });
    const sand = material(MAT.sand());
    const rock = material(MAT.rock({ color: [0.3, 0.31, 0.36], roughness: 0.8 }));
    const trunk = material(MAT.wood({ color: [0.34, 0.2, 0.1] }));
    const leaf = material(MAT.foliage({ color: [0.045, 0.34, 0.15] }));
    const leaf2 = material(MAT.foliage({ color: [0.08, 0.44, 0.18] }));
    const water = MAT.water();
    const cloudMat = material({ color: [0.96, 0.97, 1], roughness: 1, emissive: [0.35, 0.38, 0.45], emissiveIntensity: 0.22 });
    spawn(engine, plane(46, 46, 8), sand, [0, 0, 0]);
    const sea = spawn(engine, plane(110, 110, 1), water, [0, -0.35, 0]);
    spawn(
      engine,
      torus(15.5, 0.32, 64, 8),
      material({ color: [0.85, 0.9, 0.92], roughness: 0.4, opacity: 0.55 }),
      [0, -0.28, 0],
      { scale: [1, 0.35, 1] }
    );
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4;
      const h = 7 + rand() * 6;
      spawn(
        engine,
        cone(6 + rand() * 5, h, 9),
        material({ color: [0.16, 0.26, 0.4], roughness: 0.95 }),
        [Math.cos(a) * 42, h / 2 - 0.6, Math.sin(a) * 42]
      );
    }
    const clouds = [];
    for (let i = 0; i < 7; i++) {
      const a = rand() * Math.PI * 2, r = 14 + rand() * 22;
      const c = spawn(
        engine,
        icosphere(1.6 + rand() * 1.6, 1),
        cloudMat,
        [Math.cos(a) * r, 10 + rand() * 5, Math.sin(a) * r],
        { scale: [1.9, 0.42, 1] }
      );
      clouds.push({ e: c, x: c.position[0], speed: 0.12 + rand() * 0.2 });
    }
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const r = 6 + i % 3 * 3.5;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = 2.4 + i % 3 * 0.7;
      spawn(engine, cylinder(0.16, h, 10), trunk, [x, h / 2, z], { rotation: [0.06, 0, 0.1, 0.99] });
      spawn(engine, icosphere(1.15, 1), i % 2 ? leaf : leaf2, [x + 0.25, h + 0.35, z], { scale: [1.3, 0.62, 1.3] });
      spawn(engine, icosphere(0.7, 1), leaf2, [x - 0.5, h + 0.15, z + 0.4], { scale: [1.2, 0.55, 1.2] });
      spawn(engine, icosphere(0.55, 1), rock, [x + 1.6, 0.35, z + 0.9], { scale: [1, 0.7, 1] });
    }
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2, r = 4 + rand() * 14;
      spawn(engine, icosphere(0.28 + rand() * 0.45, 1), rock, [Math.cos(a) * r, 0.25, Math.sin(a) * r], { scale: [1, 0.65, 1] });
    }
    const hut = material({ color: [0.86, 0.72, 0.5], roughness: 0.85 });
    spawn(engine, cube(2.4, 1.6, 2), hut, [-5, 0.8, 3]);
    spawn(engine, GENERATORS.Cone(), material({ color: [0.55, 0.2, 0.12], roughness: 0.9 }), [-5, 2.1, 3], { scale: [2.4, 1.1, 2.2] });
    spawn(engine, cube(0.55, 0.75, 0.06), MAT.wood({ color: [0.3, 0.17, 0.08] }), [-5, 0.55, 4.03]);
    spawn(engine, cube(0.16, 0.22, 0.16), MAT.neon([1, 0.62, 0.25]), [-4.2, 1.25, 4.05]);
    spawn(engine, cube(0.62, 0.62, 0.62), MAT.wood(), [-3.4, 0.31, 3.9], { rotation: yawQuat(0.4) });
    spawn(engine, cube(0.48, 0.48, 0.48), MAT.wood({ color: [0.5, 0.33, 0.17] }), [-3.35, 0.86, 3.85], { rotation: yawQuat(-0.25) });
    for (let i = 0; i < 6; i++) {
      spawn(engine, cube(1.5, 0.09, 0.62), MAT.wood(), [7.5 + i * 0.66, 0.22, 6.5], { rotation: yawQuat(0.7) });
    }
    for (const [dx, dz] of [[7.2, 5.9], [10.4, 8.4]]) {
      spawn(engine, cylinder(0.09, 1.1, 8), trunk, [dx, 0.1, dz]);
    }
    onDemoFrame(engine, (dt, t) => {
      sea.position = [0, -0.35 + Math.sin(t * 0.55) * 0.045, 0];
      for (const c of clouds) {
        const x = (c.x + t * c.speed + 45) % 90 - 45;
        c.e.position = [x, c.e.position[1], c.e.position[2]];
      }
    });
    engine.setCamera({ target: [0, 1.2, 0], dist: 17, yaw: 0.8, pitch: 0.28, fov: 52 });
  }
  function arena(engine) {
    const s = engine.scene;
    s.sky = { top: [8e-4, 1e-3, 4e-3], bottom: [8e-3, 3e-3, 0.02], sun: [0.4, 0.75, 1], sunIntensity: 0.5, stars: 0.16 };
    s.fog = { density: 9e-3, color: [0.014, 6e-3, 0.034] };
    s.background = [2e-3, 1e-3, 6e-3];
    engine.addLight("sun", { color: [0.6, 0.82, 1], intensity: 1.35, direction: [-0.4, 0.9, 0.2] });
    engine.addLight("ambient", { color: [0.2, 0.4, 0.9], intensity: 0.35 });
    const floor = MAT.obsidian({ color: [0.02, 0.024, 0.036], roughness: 0.14 });
    const steel = MAT.armor();
    const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.3 });
    const magenta = MAT.neon({ emissive: [1, 0.15, 0.75], emissiveIntensity: 2.3 });
    const gold = MAT.gold();
    spawn(engine, plane(38, 38, 4), floor, [0, 0, 0]);
    spawn(engine, plane(17, 17, 1), MAT.obsidian({ roughness: 0.06 }), [0, 0.01, 0]);
    for (let i = -3; i <= 3; i++) {
      spawn(engine, cube(0.12, 0.03, 15), i % 2 ? cyan : magenta, [i * 2.1, 0.03, 0]);
      spawn(engine, cube(15, 0.03, 0.12), i % 2 ? magenta : cyan, [0, 0.03, i * 2.1]);
    }
    spawn(engine, torus(5.4, 0.05, 72, 8), gold, [0, 0.04, 0]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const x = Math.cos(a) * 15, z = Math.sin(a) * 15;
      spawn(engine, cube(0.95, 6.4, 0.95), steel, [x, 3.2, z], { rotation: yawQuat(-a) });
      spawn(
        engine,
        cube(0.06, 5.2, 0.06),
        i % 2 ? cyan : magenta,
        [Math.cos(a) * 14.45, 3.1, Math.sin(a) * 14.45],
        { rotation: yawQuat(-a + Math.PI / 2) }
      );
      spawn(engine, torus(0.55, 0.06, 24, 8), i % 2 ? cyan : magenta, [x, 6.45, z]);
      if (i % 2 === 0) {
        engine.addLight("point", { color: i % 4 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 30, range: 17, position: [x, 5.2, z] });
      }
    }
    spawn(engine, cylinder(2.1, 0.5, 8), steel, [0, 0.25, 0]);
    spawn(engine, torus(1.7, 0.045, 64, 8), gold, [0, 0.52, 0]);
    const halo = spawn(engine, torus(1.5, 0.08, 56, 12), cyan, [0, 2.5, 0], { rotation: tiltX(Math.PI / 2.25) });
    const knot = spawn(engine, torusKnot(0.55, 0.16, 160, 12), magenta, [0, 4.5, 0]);
    engine.addLight("point", { color: [1, 0.3, 0.8], intensity: 26, range: 14, position: [0, 4.4, 0] });
    engine.addLight("point", { color: [0.2, 0.85, 1], intensity: 20, range: 12, position: [0, 2.2, 3] });
    onDemoFrame(engine, (dt, t) => {
      knot.rotation = [Math.sin(t * 0.35) * 0.4, Math.sin(t * 0.55) * 0.7, 0, Math.cos(t * 0.45)];
      knot.position = [0, 4.5 + Math.sin(t * 0.9) * 0.14, 0];
      halo.rotation = tiltX(Math.PI / 2.25 + Math.sin(t * 0.4) * 0.12);
    });
    engine.setCamera({ target: [0, 2, 0], dist: 20, yaw: 0.65, pitch: 0.3, fov: 55 });
  }
  function neon(engine) {
    const s = engine.scene;
    s.sky = { top: [2e-4, 2e-4, 1e-3], bottom: [2e-3, 8e-4, 6e-3], sun: [0.8, 0.4, 1], sunIntensity: 0.45, stars: 0.35 };
    s.fog = { density: 42e-4, color: [5e-3, 15e-4, 0.01] };
    s.background = [1e-3, 5e-4, 3e-3];
    engine.addLight("sun", { color: [0.5, 0.42, 1], intensity: 0.85, direction: [-0.3, 0.8, 0.4] });
    engine.addLight("ambient", { color: [0.55, 0.3, 0.9], intensity: 0.3 });
    const road = MAT.obsidian({ color: [0.014, 0.015, 0.026], roughness: 0.07 });
    const building = MAT.carbon({ color: [0.04, 0.033, 0.068], roughness: 0.42 });
    const building2 = MAT.obsidian({ color: [0.03, 0.02, 0.05], roughness: 0.3 });
    const winCyan = MAT.neon([0.1, 0.9, 1]);
    const winPink = MAT.neon([1, 0.1, 0.6]);
    const signGreen = MAT.neon([0.2, 1, 0.45]);
    const signGold = MAT.neon([1, 0.72, 0.2]);
    spawn(engine, plane(18, 76, 2), road, [0, 0, 0]);
    spawn(engine, plane(3.4, 9, 1), MAT.obsidian({ roughness: 0.03 }), [1.8, 0.012, -6]);
    spawn(engine, plane(2.6, 7, 1), MAT.obsidian({ roughness: 0.03 }), [-2.2, 0.012, 4]);
    const flicker = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 9; i++) {
        const z = -30 + i * 7;
        const h = 5 + i * 37 % 9;
        spawn(engine, cube(4.5, h, 5.5), (i + (side > 0 ? 1 : 0)) % 2 ? building : building2, [side * 8.5, h / 2, z]);
        spawn(engine, cube(4.7, 0.18, 5.7), i % 2 ? winCyan : winPink, [side * 8.5, h + 0.09, z]);
        for (let w = 0; w < 3; w++) {
          for (let v = 0; v < Math.floor(h / 1.8); v++) {
            if ((w + v + i) % 3 === 0) continue;
            spawn(engine, cube(0.7, 0.8, 0.1), (w + v) % 2 ? winCyan : winPink, [side * 6.2, 1.2 + v * 1.8, z - 1.8 + w * 1.8]);
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        const z = -24 + i * 16;
        const signMat = [winCyan, signGreen, winPink, signGold][i];
        const sign = spawn(engine, torus(0.8, 0.09, 36, 8), signMat, [side * 5.9, 4 + i * 0.4, z], { rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2] });
        if (i === 1) flicker.push(signMat);
        spawn(engine, cube(0.08, 0.08, 2.6), MAT.carbon(), [side * 5.9, 5.6 + i * 0.4, z]);
      }
    }
    spawn(engine, cube(0.25, 0.22, 64), winCyan, [2.6, 0.18, 0]);
    spawn(engine, cube(0.25, 0.22, 64), winPink, [-2.6, 0.18, 0]);
    const holo = spawn(engine, torusKnot(0.7, 0.13, 140, 10), MAT.neon([0.35, 0.9, 1]), [0, 5.6, -14]);
    for (let i = 0; i < 5; i++) {
      engine.addLight("point", { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 24, range: 19, position: [i % 2 ? 3 : -3, 3.5, -20 + i * 10] });
    }
    engine.addLight("point", { color: [0.35, 0.9, 1], intensity: 22, range: 15, position: [0, 5.6, -14] });
    onDemoFrame(engine, (dt, t) => {
      holo.rotation = [0, Math.sin(t * 0.6) * 0.8, 0, Math.cos(t * 0.6)];
      holo.position = [0, 5.6 + Math.sin(t * 1.1) * 0.18, -14];
      for (const m of flicker) m.emissiveIntensity = Math.sin(t * 23) > 0.86 ? 0.7 : 3.6;
    });
    engine.setCamera({ target: [0, 2.6, -8], dist: 18, yaw: 0.05, pitch: 0.1, fov: 60 });
  }
  function asteroids(engine) {
    const s = engine.scene;
    const rand = rng(777);
    s.sky = { top: [2e-3, 2e-3, 8e-3], bottom: [0.012, 7e-3, 0.03], sun: [1, 0.9, 0.75], sunIntensity: 3.6, stars: 1 };
    s.fog = { density: 9e-4, color: [0.02, 0.03, 0.06] };
    s.background = [2e-3, 2e-3, 8e-3];
    engine.addLight("sun", { color: [1, 0.9, 0.75], intensity: 3.2, direction: [-0.6, 0.5, 0.4] });
    engine.addLight("ambient", { color: [0.2, 0.3, 0.8], intensity: 0.12 });
    engine.addLight("point", { color: [1, 0.25, 0.75], intensity: 30, range: 30, position: [14, 3, -10] });
    const rock = material(MAT.rock({ color: [0.3, 0.29, 0.33], roughness: 0.85, metallic: 0.08 }));
    const rock2 = material(MAT.rock({ color: [0.15, 0.15, 0.2], roughness: 0.95 }));
    const crystal = MAT.neon([0.1, 0.8, 1]);
    const crystalGold = MAT.neon([1, 0.72, 0.2]);
    const planet = material({ color: [0.55, 0.3, 0.18], roughness: 0.75, metallic: 0.1 });
    spawn(engine, icosphere(6, 4), planet, [-16, 4, -26]);
    spawn(
      engine,
      torus(9, 0.45, 72, 8),
      MAT.gold({ color: [0.72, 0.56, 0.36], roughness: 0.6 }),
      [-16, 4, -26],
      { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] }
    );
    spawn(
      engine,
      torus(10.6, 0.16, 72, 6),
      material({ color: [0.8, 0.68, 0.5], roughness: 0.85 }),
      [-16, 4, -26],
      { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] }
    );
    const drifters = [];
    for (let i = 0; i < 70; i++) {
      const a = rand() * Math.PI * 2;
      const r = 15 + rand() * 26;
      const y = (rand() - 0.5) * 12;
      const size = 0.25 + rand() * 0.95;
      const e = spawn(engine, icosphere(size, 1), i % 5 === 0 ? rock2 : rock, [Math.cos(a) * r, y, Math.sin(a) * r], {
        scale: [1 + rand() * 0.6, 0.7 + rand() * 0.6, 1 + rand() * 0.4],
        rotation: [rand(), rand(), rand(), 1]
      });
      if (i % 6 === 0) drifters.push({ e, y, phase: rand() * 6.28, spin: 0.1 + rand() * 0.25 });
    }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const r = 5 + rand() * 9;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.5 + rand() * 2;
      spawn(engine, icosphere(0.22, 1), i % 3 === 0 ? crystalGold : crystal, [x, y, z], { scale: [0.6, 2.2, 0.6] });
      if (i % 3 === 0) engine.addLight("point", { color: [0.1, 0.8, 1], intensity: 11, range: 8, position: [x, y, z] });
    }
    onDemoFrame(engine, (dt, t) => {
      for (const d of drifters) {
        d.e.position = [d.e.position[0], d.y + Math.sin(t * 0.4 + d.phase) * 0.35, d.e.position[2]];
        const a = t * d.spin + d.phase;
        d.e.rotation = [Math.sin(a / 2) * 0.6, Math.sin(a / 2) * 0.8, 0, Math.cos(a / 2)];
      }
    });
    engine.setCamera({ target: [0, 1, -2], dist: 24, yaw: 0.9, pitch: 0.14, fov: 58 });
  }
  function fight(engine) {
    const s = engine.scene;
    const token = engine._demoToken;
    s.sky = { top: [1e-3, 1e-3, 6e-3], bottom: [0.01, 3e-3, 0.028], sun: [0.55, 0.8, 1], sunIntensity: 0.55, stars: 0.55 };
    s.fog = { density: 0.013, color: [0.012, 5e-3, 0.03] };
    s.background = [2e-3, 1e-3, 7e-3];
    engine.addLight("sun", { color: [1, 0.92, 0.8], intensity: 2.3, direction: [-0.45, 0.9, 0.35] });
    engine.addLight("ambient", { color: [0.35, 0.25, 0.8], intensity: 0.3 });
    engine.addLight("point", { color: [0.1, 0.9, 1], intensity: 46, range: 19, position: [-6.5, 4.2, -5.5] });
    engine.addLight("point", { color: [1, 0.16, 0.72], intensity: 46, range: 19, position: [6.5, 4.2, -5.5] });
    engine.addLight("point", { color: [0.85, 0.92, 1], intensity: 34, range: 17, position: [0, 7.5, 2.5] });
    engine.addLight("point", { color: [1, 0.75, 0.5], intensity: 15, range: 15, position: [0, 2.4, 7.5] });
    const flash = engine.addLight("point", { color: [1, 0.95, 0.85], intensity: 0, range: 10, position: [0, 1.7, 0] });
    const obsidian = MAT.obsidian();
    const steel = MAT.armor();
    const carbon = MAT.carbon();
    const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.4 });
    const magenta = MAT.neon({ emissive: [1, 0.16, 0.72], emissiveIntensity: 2.4 });
    const gold = MAT.gold();
    spawn(engine, plane(70, 70, 2), MAT.carbon({ color: [6e-3, 7e-3, 0.011], roughness: 0.5 }), [0, -0.02, 0]);
    spawn(engine, cylinder(5.1, 0.36, 48), obsidian, [0, 0, 0]);
    spawn(engine, cylinder(4.55, 0.04, 48), MAT.obsidian({ color: [0.01, 0.012, 0.02], roughness: 0.18 }), [0, 0.19, 0]);
    spawn(engine, torus(4.35, 0.045, 96, 8), cyan, [0, 0.22, 0]);
    spawn(engine, torus(4.85, 0.03, 96, 8), magenta, [0, 0.2, 0]);
    spawn(engine, torus(1.15, 0.028, 64, 8), gold, [0, 0.22, 0]);
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      spawn(
        engine,
        cube(0.34, 0.035, 0.09),
        i % 2 ? cyan : magenta,
        [Math.cos(a) * 3.85, 0.22, Math.sin(a) * 3.85],
        { rotation: yawQuat(-a) }
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 12.5, z = Math.sin(a) * 12.5;
      const h = 7.5 + i % 3 * 1.6;
      spawn(engine, cube(1.15, h, 1.15), obsidian, [x, h / 2 - 0.2, z], { rotation: yawQuat(-a) });
      spawn(
        engine,
        cube(0.09, h * 0.78, 0.06),
        i % 2 ? cyan : magenta,
        [Math.cos(a) * 11.85, h / 2, Math.sin(a) * 11.85],
        { rotation: yawQuat(-a + Math.PI / 2) }
      );
      spawn(engine, cube(1.35, 0.22, 1.35), gold, [x, h - 0.05, z], { rotation: yawQuat(-a) });
    }
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const h = 13 + i % 4 * 4;
      spawn(engine, cube(2.4, h, 2.4), carbon, [Math.cos(a) * 27, h / 2 - 0.4, Math.sin(a) * 27], { rotation: yawQuat(-a + 0.3) });
    }
    const halo = spawn(engine, torus(4.6, 0.06, 96, 10), MAT.neon({ emissive: [0.45, 0.35, 1], emissiveIntensity: 2 }), [0, 3.6, -7.5], { rotation: tiltX(Math.PI / 2) });
    const halo2 = spawn(engine, torus(3.7, 0.035, 96, 8), gold, [0, 3.6, -7.6], { rotation: tiltX(Math.PI / 2) });
    const shards = [];
    const rand = rng(4242);
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, r = 6.5 + rand() * 5;
      const e = spawn(
        engine,
        icosphere(0.32 + rand() * 0.4, 0),
        i % 4 === 0 ? gold : obsidian,
        [Math.cos(a) * r, 1.2 + rand() * 4.2, Math.sin(a) * r],
        { scale: [0.55, 1.9, 0.55] }
      );
      shards.push({ e, y: e.position[1], phase: rand() * 6.28, spin: 0.25 + rand() * 0.5 });
    }
    engine.setCamera({ target: [0, 1.12, 0], dist: 8.6, yaw: 0.3, pitch: 0.09, fov: 42 });
    const PLATFORM_Y = 0.21;
    const fighters = [];
    let flashEnergy = 0;
    let manualUntil = -1;
    function playClip(f, name) {
      if (!f) return;
      f.clip = name;
      const a = f.animator;
      if (!a) return;
      try {
        if (typeof a.play === "function") a.play(name, { restart: true, fade: 0.1, rootMotion: name === "run" || name === "dash" });
        else if (typeof a.setClip === "function") a.setClip(name);
        else if (typeof a.crossFade === "function") a.crossFade(name, 0.12);
      } catch {
      }
      if (name === "punch" || name === "kick" || name === "dash") f.lunge = 1;
    }
    function impact(attacker, defender, power = 1) {
      const p = [0, PLATFORM_Y + 1.45, 0];
      engine.burst?.(p, { count: Math.round(42 * power), speed: 5.2 * power, color: [...attacker.accent, 1], size: 0.16, life: 0.55, gravity: -5 });
      engine.burst?.(p, { count: 18, speed: 3.4, color: [1, 0.95, 0.85, 1], size: 0.1, life: 0.4, gravity: -3 });
      flashEnergy = Math.min(1.4, power);
      flash.position = p;
      engine.hitStop?.(0.055 * power);
      engine.shake?.(0.11 * power, 0.28);
      playClip(defender, "hitstun");
      defender.lunge = -0.8 * power;
    }
    const timeline = [
      [0, () => {
        playClip(fighters[0], "idle");
        playClip(fighters[1], "idle");
      }],
      [1.3, () => playClip(fighters[0], "punch")],
      [1.62, () => impact(fighters[0], fighters[1], 1)],
      [2.2, () => playClip(fighters[0], "idle")],
      [2.5, () => playClip(fighters[1], "kick")],
      [2.9, () => impact(fighters[1], fighters[0], 1.15)],
      [3.65, () => playClip(fighters[1], "idle")],
      [3.9, () => playClip(fighters[0], "dash")],
      [4.5, () => playClip(fighters[1], "punch")],
      [4.82, () => impact(fighters[1], fighters[0], 0.9)],
      [5.45, () => {
        playClip(fighters[0], "idle");
        playClip(fighters[1], "idle");
      }],
      [5.9, () => playClip(fighters[0], "run")],
      [6.7, () => playClip(fighters[0], "kick")],
      [7.12, () => impact(fighters[0], fighters[1], 1.35)],
      [8.3, () => {
        playClip(fighters[0], "idle");
        playClip(fighters[1], "idle");
      }]
    ];
    const LOOP = 9.6;
    let lastT = 0;
    const api = {
      fighters,
      play(name, who = 0) {
        manualUntil = performance.now() / 1e3 + 2.4;
        playClip(fighters[who] || fighters[0], name);
        if (name === "punch" || name === "kick") {
          const atk = fighters[who] || fighters[0];
          const def = fighters[who ? 0 : 1];
          if (atk && def) setTimeout(() => {
            if (engine._demoToken === token) impact(atk, def, name === "kick" ? 1.2 : 1);
          }, 300);
        }
      },
      clips: ["idle", "run", "punch", "kick", "hitstun", "dash"]
    };
    engine.fight = api;
    if (typeof globalThis !== "undefined") globalThis.__FOUR_FIGHT__ = api;
    onDemoFrame(engine, (dt, t) => {
      if (t < 3.2 && engine.camera.dist > 6.3) engine.camera.dist = Math.max(6.3, 8.6 - t * 0.8);
      halo.rotation = tiltX(Math.PI / 2 + Math.sin(t * 0.22) * 0.05);
      halo2.rotation = tiltX(Math.PI / 2 - Math.sin(t * 0.17) * 0.06);
      for (const sh of shards) {
        sh.e.position = [sh.e.position[0], sh.y + Math.sin(t * 0.7 + sh.phase) * 0.22, sh.e.position[2]];
        const a = Math.sin(t * sh.spin + sh.phase) * 0.35;
        sh.e.rotation = [Math.sin(a / 2), Math.sin(a), 0, Math.cos(a / 2)];
      }
      if (flashEnergy > 0.01) {
        flashEnergy = Math.max(0, flashEnergy - dt * 7);
        flash.light.intensity = flashEnergy * 55;
      } else if (flash.light.intensity !== 0) flash.light.intensity = 0;
      if (Math.random() < dt * 2.2) {
        engine.trail?.(
          [(Math.random() - 0.5) * 8, 0.4, (Math.random() - 0.5) * 8],
          { rate: 26, dt, color: [0.4, 0.75, 1, 1], size: 0.07, life: 1.6, vel: [0, 0.55, 0], spread: 0.35 }
        );
      }
      const lt = t % LOOP;
      if (fighters.length === 2 && performance.now() / 1e3 > manualUntil) {
        for (const [at, fn] of timeline) {
          const crossed = lastT <= lt ? at > lastT && at <= lt : at > lastT || at <= lt;
          if (crossed) fn();
        }
      }
      lastT = lt;
      for (const f of fighters) {
        f.lunge *= Math.exp(-dt * 5.5);
        const bob = Math.sin(t * 2.6 + f.phase) * 0.028;
        const dx = Math.sin(f.facing) * f.lunge * 0.34;
        const dz = Math.cos(f.facing) * f.lunge * 0.34;
        f.entities.forEach((e, i) => {
          const b = f.basePos[i];
          e.position = [b[0] + dx, b[1] + bob, b[2] + dz];
        });
        if (f.rig && !f.animatorRegistered) f.rig.update?.();
      }
    });
    const specs = [
      { color: [0.13, 0.17, 0.24], accent: [0.1, 0.95, 1], home: [-1.18, PLATFORM_Y, 0], facing: Math.PI / 2, phase: 0 },
      { color: [0.26, 0.11, 0.15], accent: [1, 0.16, 0.72], home: [1.18, PLATFORM_Y, 0], facing: -Math.PI / 2, phase: 2.1 }
    ];
    (async () => {
      let createFighter2 = null, Animator2 = null, createFightClips2 = null;
      try {
        ({ createFighter: createFighter2 } = await Promise.resolve().then(() => (init_fighter(), fighter_exports)));
        const anim = await Promise.resolve().then(() => (init_animation(), animation_exports)).catch(() => ({}));
        Animator2 = anim.Animator || null;
        createFightClips2 = anim.createFightClips || null;
      } catch {
      }
      if (engine._demoToken !== token) return;
      const clips = (() => {
        try {
          return createFightClips2?.() || null;
        } catch {
          return null;
        }
      })();
      for (const spec of specs) {
        const f = {
          entities: [],
          rig: null,
          animator: null,
          animatorRegistered: false,
          accent: spec.accent,
          home: spec.home,
          facing: spec.facing,
          phase: spec.phase,
          lunge: 0,
          clip: "idle",
          basePos: []
        };
        if (createFighter2) {
          try {
            const built = createFighter2({ color: spec.color, accent: spec.accent, height: 1.86 });
            f.rig = built.rig;
            if (Animator2) {
              try {
                f.animator = new Animator2(built.rig, clips);
              } catch {
                try {
                  f.animator = new Animator2(built.rig);
                } catch {
                  f.animator = null;
                }
              }
              if (f.animator && clips) {
                const entries = clips instanceof Map ? [...clips.entries()] : Array.isArray(clips) ? clips.map((c) => [c?.name, c]) : Object.entries(clips);
                const have = f.animator.clips;
                const haveCount = have instanceof Map ? have.size : have ? Object.keys(have).length : 0;
                if (!haveCount) {
                  for (const [name, clip] of entries) {
                    if (!name) continue;
                    try {
                      if (typeof f.animator.add === "function") f.animator.add(name, clip);
                      else if (typeof f.animator.addClip === "function") f.animator.addClip(clip);
                      else if (have instanceof Map) have.set(name, clip);
                    } catch {
                    }
                  }
                }
              }
            }
            for (const part of built.parts) {
              const e = spawn(
                engine,
                part.geometry,
                part.material,
                spec.home,
                { rotation: yawQuat(spec.facing), lod: false, name: "Fighter" }
              );
              e.rig = built.rig;
              if (f.animator) e.animator = f.animator;
              f.entities.push(e);
              f.basePos.push([...spec.home]);
            }
            if (f.animator && typeof engine.addAnimator === "function") {
              engine.addAnimator(f.animator, f.entities[0]);
              f.animatorRegistered = true;
            }
            playClip(f, "idle");
          } catch {
            f.entities = [];
            f.basePos = [];
            f.rig = null;
            f.animator = null;
          }
        }
        if (!f.entities.length) buildStatueFighter(engine, f, spec);
        fighters.push(f);
      }
    })();
    return api;
  }
  function buildStatueFighter(engine, f, spec) {
    const armor = MAT.armor({ color: spec.color });
    const trim = MAT.neon(spec.accent);
    const dark = MAT.carbon();
    const [hx, hy, hz] = spec.home;
    const dir = Math.sin(spec.facing);
    const parts = [
      [cube(0.46, 0.58, 0.3), armor, 0, 1.32, 0],
      // chest
      [cube(0.34, 0.34, 0.26), dark, 0, 0.92, 0],
      // pelvis
      [icosphere(0.17, 1), armor, 0, 1.78, 0],
      // helmet
      [cube(0.2, 0.035, 0.05), trim, dir * 0.15, 1.8, 0],
      // visor
      [cube(0.05, 0.1, 0.3), trim, 0, 1.58, 0],
      // core stripe (side)
      [icosphere(0.21, 1), armor, 0, 1.56, 0.34],
      // pauldron L
      [icosphere(0.21, 1), armor, 0, 1.56, -0.34],
      // pauldron R
      [capsule(0.09, 0.34, 10, 4), armor, dir * 0.22, 1.28, 0.36],
      // lead arm raised
      [capsule(0.09, 0.34, 10, 4), armor, dir * 0.1, 1.22, -0.36],
      [cube(0.14, 0.14, 0.14), dark, dir * 0.42, 1.42, 0.36],
      // lead fist
      [cube(0.14, 0.14, 0.14), dark, dir * 0.3, 1.34, -0.36],
      [capsule(0.12, 0.5, 10, 4), armor, dir * 0.14, 0.52, 0.17],
      // lead leg
      [capsule(0.12, 0.5, 10, 4), armor, -dir * 0.16, 0.52, -0.17],
      [cube(0.3, 0.1, 0.15), dark, dir * 0.24, 0.06, 0.17],
      // boots
      [cube(0.3, 0.1, 0.15), dark, -dir * 0.06, 0.06, -0.17],
      [cube(0.04, 0.3, 0.04), trim, dir * 0.2, 0.55, 0.17]
      // shin light
    ];
    for (const [geo2, mat, dx, dy, dz] of parts) {
      const pos = [hx + dx, hy + dy, hz + dz];
      const e = spawn(engine, geo2, mat, pos, { name: "FighterStatue" });
      f.entities.push(e);
      f.basePos.push(pos);
    }
  }

  // src/index.js
  init_geometry();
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
      const g = GENERATORS[name]?.() || GENERATORS.Cube();
      return s.add({ name: s.uniqueName(name), geoName: name, mesh: { geo: g, material: material(MAT.standard()) }, ...props });
    };
    return s;
  }
  var Vector3 = class _Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = num(x);
      this.y = num(y);
      this.z = num(z);
    }
    set(x, y, z) {
      this.x = num(x);
      this.y = num(y);
      this.z = num(z);
      return this;
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    clone() {
      return new _Vector3(this.x, this.y, this.z);
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      this.z += v.z;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      this.z -= v.z;
      return this;
    }
    multiplyScalar(s) {
      this.x *= s;
      this.y *= s;
      this.z *= s;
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
      this.fov = fov;
      this.aspect = aspect;
      this.near = near;
      this.far = far;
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
  };
  var Mesh = class extends Entity {
    constructor(geometry, mat, opts = {}) {
      super({ geometry, material: mat || material(), ...opts });
    }
  };
  var Group = class extends Entity {
    constructor(opts = {}) {
      super(opts);
    }
    add(child) {
      child.parent = this.id;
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
      this.density = num2(density, 0.01, 0, 1);
    }
  };
  var Clock = class {
    constructor() {
      this.t = 0;
      this.last = 0;
    }
    getDelta() {
      const now = performance.now() / 1e3;
      const d = Math.max(0, now - this.last);
      this.last = now;
      this.t += d;
      return Math.min(d, 0.1);
    }
    getElapsedTime() {
      return this.t;
    }
  };
  var BoxGeometry = (w = 1, h = 1, d = 1) => cube(w, h, d);
  var CubeGeometry = BoxGeometry;
  var SphereGeometry = (r = 0.5, seg = 24, rings = 16) => uvSphere(r, seg, rings);
  var PlaneGeometry = (w = 1, h = 1, s = 1) => plane(w, h, s);
  var CylinderGeometry = (r = 0.5, h = 1, seg = 24) => cylinder(r, h, seg);
  var ConeGeometry = (r = 0.5, h = 1, seg = 24) => cone(r, h, seg);
  var TorusGeometry = (R = 0.5, r = 0.18) => torus(R, r);
  var TorusKnotGeometry = (R = 0.42, r = 0.13) => torusKnot(R, r);
  var IcosahedronGeometry = (r = 0.5, sub2 = 2) => icosphere(r, sub2);
  var IcosphereGeometry = IcosahedronGeometry;
  var BASE = {
    VERSION,
    RENDER_MODES: RENDER_MODES2,
    create,
    createScene,
    DEMOS,
    buildDemo,
    Engine,
    PRESETS,
    detectGPU,
    Renderer,
    Scene,
    Entity,
    makeEntity,
    Material,
    material,
    MAT,
    Texture,
    fallbackTexture,
    PhysicsWorld,
    Body,
    RigidBody: Body,
    Physics,
    CharacterController,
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
    sphereHit,
    parseGLB,
    loadGLB,
    exportGLB,
    SceneEditor,
    createFighter,
    ParticleSystem,
    AudioEngine,
    HUD,
    math: math_exports,
    geo: geometry_exports,
    quat,
    GENERATORS,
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
  return __toCommonJS(index_exports);
})();

if (typeof window !== "undefined") { window.FOUR = window.FOUR || Four; window.Four = Four; }
