/* Four.js v1.0.0 — MIT License — https://github.com/NinjaSin150/Four.js */
var Four = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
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

  // src/index.js
  var index_exports = {};
  __export(index_exports, {
    AmbientLight: () => AmbientLight,
    Animator: () => Animator,
    AudioEngine: () => AudioEngine,
    Body: () => Body,
    BoxGeometry: () => BoxGeometry,
    Camera: () => Camera,
    Clock: () => Clock,
    Color: () => Color,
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
    HemisphereLight: () => HemisphereLight,
    IcosahedronGeometry: () => IcosahedronGeometry,
    IcosphereGeometry: () => IcosphereGeometry,
    MAT: () => MAT,
    Material: () => Material,
    Mesh: () => Mesh,
    OrthographicCamera: () => OrthographicCamera,
    PRESETS: () => PRESETS,
    ParticleSystem: () => ParticleSystem,
    PerspectiveCamera: () => PerspectiveCamera,
    PhysicsWorld: () => PhysicsWorld,
    PlaneGeometry: () => PlaneGeometry,
    PointLight: () => PointLight,
    Renderer: () => Renderer,
    RigidBody: () => Body,
    Scene: () => Scene,
    SphereGeometry: () => SphereGeometry,
    SpotLight: () => SpotLight,
    Texture: () => Texture,
    TorusGeometry: () => TorusGeometry,
    TorusKnotGeometry: () => TorusKnotGeometry,
    VERSION: () => VERSION,
    Vector3: () => Vector3,
    buildDemo: () => buildDemo,
    create: () => create,
    createScene: () => createScene,
    default: () => index_default,
    detectGPU: () => detectGPU,
    fallbackTexture: () => fallbackTexture,
    geo: () => geometry_exports,
    makeEntity: () => makeEntity,
    material: () => material,
    math: () => math_exports,
    quat: () => quat
  });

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
  var EPS = 1e-6;
  var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  var lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  var smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a || EPS), 0, 1);
    return t * t * (3 - 2 * t);
  };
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
  var v3 = {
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
  var quat = {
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

  // src/shaders.js
  var VS_MESH = `#version 300 es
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
  color += uEmissive * uEmissiveI;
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
  color += uEmissive * uEmissiveI;
  outColor = vec4(max(color, vec3(0.0)), clamp(uMetallic, 0.0, 1.0));
  outNormal = vec4(normalize(mat3(uView) * N) * 0.5 + 0.5, clamp(uRoughness, 0.0, 1.0));
}`;
  var VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uLightVP;
void main(){ gl_Position = uLightVP * uModel * vec4(aPos, 1.0); }`;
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
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  float dd = distance(uv, vec2(0.5));
  c *= 1.0 - uVignette * smoothstep(0.38, 0.98, dd);
  float n = fract(sin(dot(uv * (uTime + 13.37), vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * uGrain;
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

  // src/geometry.js
  var geometry_exports = {};
  __export(geometry_exports, {
    GENERATORS: () => GENERATORS,
    buildLods: () => buildLods,
    capsule: () => capsule,
    cone: () => cone,
    cube: () => cube,
    cylinder: () => cylinder,
    decimate: () => decimate,
    edgesFromIndices: () => edgesFromIndices,
    icosphere: () => icosphere,
    mergeGeos: () => mergeGeos,
    pickLod: () => pickLod,
    plane: () => plane,
    torus: () => torus,
    torusKnot: () => torusKnot,
    transformGeo: () => transformGeo,
    uvSphere: () => uvSphere
  });
  function geo(positions, normals, uvs, indices) {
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
    return { positions: pos, normals: nor, uvs: uv, indices: idx, aabb: [[x0, y0, z0], [x1, y1, z1]], lods: null };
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
  function icosphere(r = 0.5, sub = 2) {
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
    for (let s = 0; s < sub; s++) {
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
  var GENERATORS = {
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
  function decimate(g, segments = 24) {
    const [lo, hi] = g.aabb;
    const sx = Math.max(hi[0] - lo[0], 1e-5), sy = Math.max(hi[1] - lo[1], 1e-5), sz = Math.max(hi[2] - lo[2], 1e-5);
    const cell = Math.max(sx, sy, sz) / segments;
    const map = /* @__PURE__ */ new Map();
    const positions = [], normals = [], uvs = [];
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
    return geo(positions, normals, uvs, indices);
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
    let vo = 0, io = 0;
    for (const g of list) {
      pos.set(g.positions, vo * 3);
      nor.set(g.normals, vo * 3);
      uv.set(g.uvs, vo * 2);
      for (let i = 0; i < g.indices.length; i++) idx[io + i] = g.indices[i] + vo;
      vo += g.positions.length / 3;
      io += g.indices.length;
    }
    return geo(pos, nor, uv, idx);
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
    return geo(p, n2, g.uvs, g.indices);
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

  // src/renderer.js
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
        this.pFallback = this._compile(VS_MESH, FS_FALLBACK, "pbr-fallback");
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
      gl.bindVertexArray(null);
      e = { vao, bufs: [b0, b1, b2, ib], count: g.indices.length };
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
        const aabb = scene.worldAABB(e);
        if (aabb && !aabbInFrustum(planes, aabb[0], aabb[1])) continue;
        this._um4(this.pDepth, "uModel", e.world);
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
        const aabb = scene.worldAABB(e);
        if (aabb && state.culling !== false && !aabbInFrustum(planes, aabb[0], aabb[1])) {
          this.stats.culled++;
          continue;
        }
        const mat = e.mesh.material || {};
        if (mat.transparent && mat.opacity < 0.999) {
          transparent.push(e);
          continue;
        }
        if (!mat.texEnabled && !mat.normalMap && state.batching !== false && this.pInst) {
          const key = `${g._id}|${mat.color?.join(",")}|${mat.metallic}|${mat.roughness}|${mat.emissive?.join(",")}|${mat.emissiveIntensity}|${mat.flat}`;
          let arr = batchMap.get(key);
          if (!arr) {
            arr = { geo: g, mat, items: [] };
            batchMap.set(key, arr);
          }
          arr.items.push(e);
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
        if (state.lod !== false && g.lods?.length) {
          const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5 * Math.max(e.scale[0], e.scale[1], e.scale[2]);
          const lod = pickLod(g, radius, Math.hypot(camPos[0] - e.world[12], camPos[1] - e.world[13], camPos[2] - e.world[14]));
          if (lod) {
            g = lod;
            this.stats.lods++;
          }
        }
        const entry = this._geo(g);
        if (!entry) return;
        if (!this._meshIsFallback) {
          this._um4(prog, "uModel", e.world);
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

  // src/materials.js
  var ALIASES = {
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
  var warned = /* @__PURE__ */ new Set();
  function tip(msg) {
    if (warned.has(msg)) return;
    warned.add(msg);
    console.info(`Four.js Tip: ${msg}`);
  }
  var Material = class _Material {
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
  var GUARD = {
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
  var Texture = class {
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
  var MAT = {
    standard: (o = {}) => material({ color: [0.8, 0.8, 0.82], metallic: 0, roughness: 0.55, ...o }),
    metal: (o = {}) => material({ color: [0.9, 0.9, 0.95], metallic: 1, roughness: 0.18, ...o }),
    plastic: (o = {}) => material({ color: [0.2, 0.35, 0.8], metallic: 0, roughness: 0.32, ...o }),
    glass: (o = {}) => material({ color: [0.6, 0.8, 1], metallic: 0, roughness: 0.05, opacity: 0.35, ...o }),
    neon: (o = {}) => material({ color: [0.05, 0.05, 0.08], emissive: [0.1, 0.9, 1], emissiveIntensity: 4, roughness: 0.2, ...o }),
    floor: (o = {}) => material({ color: [0.035, 0.04, 0.05], metallic: 0.35, roughness: 0.16, ...o }),
    sand: (o = {}) => material({ color: [0.78, 0.65, 0.42], roughness: 0.95, ...o }),
    rock: (o = {}) => material({ color: [0.32, 0.33, 0.36], roughness: 0.85, ...o })
  };

  // src/scene.js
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
      const [lo, hi] = g.aabb;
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
      const add = (pos, color, radius) => {
        if (probes.length >= 8) return;
        probes.push({ pos: vec3(pos), color: color.map((c) => Math.min(8, Math.max(0, c))), radius: num2(radius, 6, 0.5, 80) });
      };
      for (const e of this.entities.values()) {
        if (!e.visible) continue;
        if (e.light && (e.light.type === "point" || e.light.type === "spot")) {
          add(m4.transformPoint(e.world, [0, 0, 0]), e.light.color.map((c) => c * e.light.intensity * 0.06), e.light.range || 12);
        }
        const m = e.mesh?.material;
        if (m && m.emissiveIntensity > 0.2) {
          const lum = m.emissive[0] + m.emissive[1] + m.emissive[2];
          if (lum > 0.05) add(m4.transformPoint(e.world, [0, 0, 0]), m.emissive.map((c) => c * m.emissiveIntensity * 0.5), 7);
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
  var NEXT_BODY = 1;
  var Body = class {
    constructor(opts = {}) {
      this.id = opts.id ?? NEXT_BODY++;
      this.shape = opts.shape === "box" ? "box" : "sphere";
      this.radius = Math.max(1e-3, finite(opts.radius, 0.5));
      this.half = (opts.half ? [...opts.half] : [0.5, 0.5, 0.5]).map((v) => Math.max(1e-3, finite(v, 0.5)));
      this.pos = [...opts.pos || [0, 0, 0]].map((v) => finite(v, 0));
      this.vel = [...opts.vel || [0, 0, 0]].map((v) => finite(v, 0));
      this.angVel = [...opts.angVel || [0, 0, 0]].map((v) => finite(v, 0));
      this.quat = [...opts.quat || [0, 0, 0, 1]];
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
    get aabb() {
      const r = this.shape === "sphere" ? [this.radius, this.radius, this.radius] : this.half;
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
    contains(p) {
      if (!p) return false;
      if (this.shape === "sphere") {
        const dx = p[0] - this.pos[0], dy = p[1] - this.pos[1], dz = p[2] - this.pos[2];
        return dx * dx + dy * dy + dz * dz <= this.radius * this.radius;
      }
      return Math.abs(p[0] - this.pos[0]) <= this.half[0] && Math.abs(p[1] - this.pos[1]) <= this.half[1] && Math.abs(p[2] - this.pos[2]) <= this.half[2];
    }
  };
  var PhysicsWorld = class {
    constructor(opts = {}) {
      this.gravity = opts.gravity ? [...opts.gravity].map((v) => finite(v, 0)) : [0, GRAV, 0];
      this.bodies = [];
      this.events = [];
      this.iterations = clamp2(finite(opts.iterations, 4), 1, 12);
      this.cellSize = Math.max(0.5, finite(opts.cellSize, 5));
      this.allowSleep = opts.allowSleep !== false;
      this._grid = /* @__PURE__ */ new Map();
      this._pairs = /* @__PURE__ */ new Set();
    }
    add(opts) {
      const b = opts instanceof Body ? opts : new Body(opts);
      this.bodies.push(b);
      return b;
    }
    remove(body) {
      const i = this.bodies.indexOf(body);
      if (i >= 0) this.bodies.splice(i, 1);
      for (const o of this.bodies) o._touching.delete(body.id);
    }
    clear() {
      this.bodies.length = 0;
      this.events.length = 0;
    }
    step(dt) {
      dt = clamp2(finite(dt, 1 / 60), 1e-4, 1 / 20);
      const g = this.gravity;
      for (const b of this.bodies) {
        if (!b.dynamic || b.sleeping) continue;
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
      for (let it = 0; it < this.iterations; it++) {
        for (const pair of this._pairs) {
          const [a, b] = pair;
          if (!a.dynamic && !b.dynamic) continue;
          this._narrow(a, b);
        }
      }
      for (const b of this.bodies) {
        if (!b.dynamic) continue;
        const v2 = b.vel[0] ** 2 + b.vel[1] ** 2 + b.vel[2] ** 2;
        if (v2 < 9e-4 && this.allowSleep) {
          b.sleepTimer += dt;
          if (b.sleepTimer > 0.6) b.sleeping = true;
        } else b.sleepTimer = 0;
      }
    }
    _broadphase() {
      const cs = this.cellSize;
      this._grid.clear();
      this._pairs.clear();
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
            if (other === b) continue;
            if (!other.dynamic && !b.dynamic) continue;
            this._pairs.add(other.id < b.id ? [other, b] : [b, other]);
          }
          cell.push(b);
        }
      }
    }
    _narrow(a, b) {
      if (a.shape === "sphere" && b.shape === "sphere") {
        const d = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
        const dist = len3(d), r = a.radius + b.radius;
        if (dist >= r || dist < 1e-6) {
          this._endTouch(a, b);
          return;
        }
        this._contact(a, b, [d[0] / dist, d[1] / dist, d[2] / dist], r - dist);
        return;
      }
      if (a.shape === "sphere" && b.shape === "box") return this._sphereBox(a, b);
      if (a.shape === "box" && b.shape === "sphere") return this._sphereBox(b, a);
      const [alo, ahi] = a.aabb, [blo, bhi] = b.aabb;
      const ox = Math.min(ahi[0], bhi[0]) - Math.max(alo[0], blo[0]);
      const oy = Math.min(ahi[1], bhi[1]) - Math.max(alo[1], blo[1]);
      const oz = Math.min(ahi[2], bhi[2]) - Math.max(alo[2], blo[2]);
      if (ox <= 0 || oy <= 0 || oz <= 0) {
        this._endTouch(a, b);
        return;
      }
      let n2 = [a.pos[0] < b.pos[0] ? -1 : 1, 0, 0], pen = ox;
      if (oy < pen) {
        n2 = [0, a.pos[1] < b.pos[1] ? -1 : 1, 0];
        pen = oy;
      }
      if (oz < pen) {
        n2 = [0, 0, a.pos[2] < b.pos[2] ? -1 : 1];
        pen = oz;
      }
      this._contact(a, b, n2, pen);
    }
    _sphereBox(s, box) {
      const [lo, hi] = box.aabb;
      const cx = clamp2(s.pos[0], lo[0], hi[0]);
      const cy = clamp2(s.pos[1], lo[1], hi[1]);
      const cz = clamp2(s.pos[2], lo[2], hi[2]);
      const dx = s.pos[0] - cx, dy = s.pos[1] - cy, dz = s.pos[2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > s.radius * s.radius) {
        this._endTouch(s, box);
        return;
      }
      let n2, pen;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        n2 = [dx / d, dy / d, dz / d];
        pen = s.radius - d;
      } else {
        const faces = [
          [s.pos[0] - lo[0], [1, 0, 0]],
          [hi[0] - s.pos[0], [-1, 0, 0]],
          [s.pos[1] - lo[1], [0, 1, 0]],
          [hi[1] - s.pos[1], [0, -1, 0]],
          [s.pos[2] - lo[2], [0, 0, 1]],
          [hi[2] - s.pos[2], [0, 0, -1]]
        ].sort((p, q) => p[0] - q[0]);
        n2 = faces[0][1];
        pen = faces[0][0] + s.radius;
      }
      this._contact(s, box, n2, pen);
    }
    _contact(a, b, n2, pen) {
      if (a.isTrigger || b.isTrigger) {
        const trig = a.isTrigger ? a : b;
        const other = a.isTrigger ? b : a;
        if (!trig._touching.has(other.id)) {
          trig._touching.add(other.id);
          if (trig.onTriggerEnter) trig.onTriggerEnter(other, trig);
        }
        this.events.push({ type: "trigger", trigger: trig, other });
        return;
      }
      const wasTouching = a._touching.has(b.id);
      a._touching.add(b.id);
      b._touching.add(a.id);
      const invSum = a.invMass + b.invMass;
      if (invSum <= 0) return;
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
      const rv = [b.vel[0] - a.vel[0], b.vel[1] - a.vel[1], b.vel[2] - a.vel[2]];
      const vn = rv[0] * n2[0] + rv[1] * n2[1] + rv[2] * n2[2];
      if (vn >= 0) {
        if (!wasTouching) {
          this.events.push({ type: "collide", a, b, impulse: 0 });
          if (a.onCollide) a.onCollide(b, 0);
          if (b.onCollide) b.onCollide(a, 0);
        }
        return;
      }
      const e = Math.min(a.restitution, b.restitution);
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
      this.events.push({ type: "collide", a, b, impulse: j });
      if (a.onCollide) a.onCollide(b, j);
      if (b.onCollide) b.onCollide(a, j);
    }
    _endTouch(a, b) {
      if (a._touching.delete(b.id) && a.isTrigger && a.onTriggerExit) a.onTriggerExit(b, a);
      if (b._touching.delete(a.id) && b.isTrigger && b.onTriggerExit) b.onTriggerExit(a, b);
    }
    raycast(origin, dir, maxDist = 100) {
      if (!origin || !dir) return null;
      const d = [finite(dir[0], 0), finite(dir[1], 0), finite(dir[2], 0)];
      const dl = len3(d) || 1;
      d[0] /= dl;
      d[1] /= dl;
      d[2] /= dl;
      const o = origin.map((v) => finite(v, 0));
      let best = null, bestT = Math.max(0, finite(maxDist, 100));
      for (const b of this.bodies) {
        let t = null;
        if (b.shape === "sphere") {
          const oc = [o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]];
          const bq = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2];
          const cq = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - b.radius ** 2;
          const disc = bq * bq - cq;
          if (disc >= 0) {
            t = -bq - Math.sqrt(disc);
            if (t < 0) t = -bq + Math.sqrt(disc);
          }
        } else {
          const [lo, hi] = b.aabb;
          let tmin = -Infinity, tmax = Infinity;
          for (let i = 0; i < 3; i++) {
            if (Math.abs(d[i]) < 1e-8) {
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
              tmin = Math.max(tmin, t1);
              tmax = Math.min(tmax, t2);
            }
          }
          if (tmin <= tmax && tmax >= 0) t = tmin >= 0 ? tmin : tmax;
        }
        if (t !== null && t >= 0 && t < bestT) {
          bestT = t;
          best = b;
        }
      }
      if (!best) return null;
      return { body: best, point: [o[0] + d[0] * bestT, o[1] + d[1] * bestT, o[2] + d[2] * bestT], distance: bestT };
    }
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
      const el = document.createElement("div");
      el.className = "four-hud";
      el.style.cssText = `position:absolute;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#eaf6ff;z-index:10;user-select:none;`;
      el.innerHTML = `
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
      (this.host || document.body).appendChild(el);
      this.el = el;
      this.q = {
        fps: el.querySelector("[data-fps]"),
        res: el.querySelector("[data-res]"),
        dc: el.querySelector("[data-dc]"),
        tris: el.querySelector("[data-tris]"),
        inst: el.querySelector("[data-inst]"),
        quality: el.querySelector("[data-quality]")
      };
      if (!this.visible) el.style.display = "none";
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
      if (typeof canvas === "string") canvas = typeof document !== "undefined" ? document.querySelector(canvas) : null;
      if (!canvas) throw new Error("Four.js: a <canvas> element or CSS selector is required.");
      this.canvas = canvas;
      this.opts = opts;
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
      if (opts.hud !== false && canvas.parentElement) {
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
      if (opts.autoStart !== false) this.start();
    }
    _showFallback(msg) {
      if (typeof document === "undefined") return;
      const el = document.createElement("div");
      el.style.cssText = "position:fixed;inset:0;display:grid;place-items:center;background:#05070c;color:#eaf6ff;font:14px/1.6 ui-monospace,monospace;text-align:center;padding:24px;z-index:99";
      el.textContent = msg;
      (this.canvas.parentElement || document.body).appendChild(el);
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
    updateCamera() {
      const c = this.camera;
      c.pitch = clamp(c.pitch, -1.52, 1.52);
      c.dist = Math.max(0.2, c.dist);
      c.fov = clamp(c.fov, 8, 150);
      if (c.lookAt) {
        const eye = vec3(c.pos, [0, 2, 10]);
        c.target = vec3(c.lookAt, [0, 0, 0]);
        m4.lookAt(c.view, eye, c.target, [0, 1, 0]);
        c.pos = eye;
      } else {
        const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
        c.pos = [
          c.target[0] + c.dist * cp * Math.sin(c.yaw),
          c.target[1] + c.dist * sp,
          c.target[2] + c.dist * cp * Math.cos(c.yaw)
        ];
        m4.lookAt(c.view, c.pos, c.target, [0, 1, 0]);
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
    start() {
      if (this._running) return this;
      this._running = true;
      this._last = performance.now();
      const loop = (t) => {
        if (!this._running) return;
        this._raf = requestAnimationFrame(loop);
        if (this._paused || typeof document !== "undefined" && document.hidden) {
          this._last = t;
          return;
        }
        let dt = (t - this._last) / 1e3;
        this._last = t;
        if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
        dt = Math.min(dt, 0.05);
        this._time += dt;
        try {
          this._tick(dt);
        } catch (err) {
          if (performance.now() - this._scriptErrT > 1e3) {
            this._scriptErrT = performance.now();
            this.log(`Frame error: ${err?.message || err}`, "error");
          }
        }
      };
      this._raf = requestAnimationFrame(loop);
      return this;
    }
    stop() {
      this._running = false;
      if (this._raf) cancelAnimationFrame(this._raf);
      this._raf = 0;
      return this;
    }
    onFrame(fn) {
      if (typeof fn === "function") this._hooks.push(fn);
      return () => {
        this._hooks = this._hooks.filter((h) => h !== fn);
      };
    }
    _tick(dt) {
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
      this.updateCamera();
      const state = this._renderState(dt);
      this.renderer.render(this.scene, this.camera, state);
      this._stats.drawCalls = this.renderer.stats.drawCalls;
      this._stats.tris = this.renderer.stats.tris;
      this._stats.instances = this.renderer.stats.instances;
      this._stats.particles = this.renderer.stats.particles;
      this._stats.lods = this.renderer.stats.lods;
      this._measure(dt);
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
      if (e.userData?.ownGeo && e.mesh?.geo) this.renderer.releaseGeo(e.mesh.geo);
      return this.scene.remove(e);
    }
    clear() {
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
    /** Render one frame and return a PNG data URL. */
    capture(type = "image/png") {
      this.updateCamera();
      this.renderer.render(this.scene, this.camera, this._renderState());
      try {
        return this.canvas.toDataURL(type);
      } catch {
        return null;
      }
    }
    get stats() {
      return { ...this._stats, fps: this._fps, resolutionScale: this._resScale, quality: this.quality, gpu: this.gpu.name };
    }
    dispose() {
      this.stop();
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", this._onResize);
        document.removeEventListener("visibilitychange", this._onVis);
      }
      if (this._unbindInput) this._unbindInput();
      if (this.hud) this.hud.dispose();
      this.audio.dispose();
      this.scene.clear();
      this.world.clear();
      this._bodies.clear();
      this.renderer.dispose();
    }
  };

  // src/guardrails.js
  var ALIASES2 = {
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
        if (key in ALIASES2 && ALIASES2[key] in target) {
          tip2(`\`${key}\` is a Three.js name \u2014 Four.js maps it to \`${ALIASES2[key]}\` automatically.`);
          return target[ALIASES2[key]];
        }
        const near = closest(key, Object.keys(target).concat(Object.keys(ALIASES2)));
        if (near) {
          tip2(`Unknown export \`${String(key)}\` \u2014 did you mean \`${near}\`?`);
          const mapped = near in ALIASES2 ? ALIASES2[near] : near;
          return target[mapped];
        }
        tip2(`Unknown export \`${String(key)}\`. See https://github.com/NinjaSin150/Four.js for the API list.`);
        return void 0;
      },
      has(target, key) {
        return key in target || key in ALIASES2;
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

  // src/demos.js
  var DEMOS = ["island", "arena", "neon", "asteroids"];
  function buildDemo(engine, name) {
    engine.scene.clear();
    engine.world.clear();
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
      case "island":
      default:
        return island(engine);
    }
  }
  function spawn(engine, geo2, mat, pos, opts = {}) {
    return engine.spawn({ geo: geo2, material: mat, position: pos, ...opts });
  }
  function island(engine) {
    const s = engine.scene;
    s.sky = { top: [0.07, 0.26, 0.66], bottom: [0.46, 0.63, 0.82], sun: [1, 0.95, 0.82], sunIntensity: 3.2, stars: 0 };
    s.fog = { density: 22e-4, color: [0.56, 0.7, 0.85] };
    s.background = [0.42, 0.62, 0.85];
    engine.addLight("sun", { color: [1, 0.95, 0.82], intensity: 2.7, direction: [0.5, 0.85, 0.35] });
    const sand = material(MAT.sand());
    const rock = material(MAT.rock());
    const trunk = material({ color: [0.36, 0.22, 0.11], roughness: 0.9 });
    const leaf = material({ color: [0.1, 0.55, 0.22], roughness: 0.75 });
    const water = material({ color: [0.02, 0.22, 0.38], metallic: 0.2, roughness: 0.06, transparent: true, opacity: 0.8 });
    spawn(engine, plane(46, 46, 8), sand, [0, 0, 0]);
    spawn(engine, plane(90, 90, 1), water, [0, -0.35, 0]);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const r = 6 + i % 3 * 3.5;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = 2.4 + i % 3 * 0.7;
      spawn(engine, cylinder(0.16, h, 10), trunk, [x, h / 2, z]);
      spawn(engine, icosphere(1.15, 1), leaf, [x, h + 0.35, z], { scale: [1.3, 0.65, 1.3] });
      spawn(engine, icosphere(0.55, 1), rock, [x + 1.6, 0.35, z + 0.9], { scale: [1, 0.7, 1] });
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 14;
      spawn(engine, icosphere(0.28 + Math.random() * 0.45, 1), rock, [Math.cos(a) * r, 0.25, Math.sin(a) * r], { scale: [1, 0.65, 1] });
    }
    const hut = material({ color: [0.85, 0.72, 0.5], roughness: 0.85 });
    spawn(engine, cube(2.4, 1.6, 2), hut, [-5, 0.8, 3]);
    spawn(engine, GENERATORS.Cone(), material({ color: [0.55, 0.2, 0.12], roughness: 0.9 }), [-5, 2.1, 3], { scale: [2.4, 1.1, 2.2] });
    engine.setCamera({ target: [0, 1.2, 0], dist: 17, yaw: 0.8, pitch: 0.28, fov: 52 });
  }
  function arena(engine) {
    const s = engine.scene;
    s.sky = { top: [8e-4, 1e-3, 4e-3], bottom: [6e-3, 2e-3, 0.014], sun: [0.4, 0.75, 1], sunIntensity: 0.5, stars: 0.12 };
    s.fog = { density: 8e-3, color: [0.012, 5e-3, 0.03] };
    s.background = [2e-3, 1e-3, 6e-3];
    engine.addLight("sun", { color: [0.55, 0.8, 1], intensity: 1.2, direction: [-0.4, 0.9, 0.2] });
    engine.addLight("ambient", { color: [0.2, 0.4, 0.9], intensity: 0.35 });
    const floor = material(MAT.floor());
    const steel = material({ color: [0.06, 0.07, 0.09], metallic: 0.9, roughness: 0.28 });
    const cyan = material({ color: [0.02, 0.05, 0.06], emissive: [0.1, 0.95, 1], emissiveIntensity: 2.8, roughness: 0.2 });
    const magenta = material({ color: [0.06, 0.02, 0.05], emissive: [1, 0.15, 0.75], emissiveIntensity: 2.8, roughness: 0.2 });
    spawn(engine, plane(34, 34, 4), floor, [0, 0, 0]);
    spawn(engine, plane(16, 16, 1), material({ color: [0.01, 0.012, 0.02], metallic: 0.85, roughness: 0.08 }), [0, 0.01, 0]);
    for (let i = -3; i <= 3; i++) {
      spawn(engine, cube(0.12, 0.03, 15), i % 2 ? cyan : magenta, [i * 2.1, 0.03, 0]);
      spawn(engine, cube(15, 0.03, 0.12), i % 2 ? magenta : cyan, [0, 0.03, i * 2.1]);
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const x = Math.cos(a) * 15, z = Math.sin(a) * 15;
      spawn(engine, cube(0.9, 6, 0.9), steel, [x, 3, z]);
      spawn(engine, torus(0.55, 0.06, 24, 8), i % 2 ? cyan : magenta, [x, 6.03, z], { rotation: [0.7071, 0, 0, 0.7071] });
      engine.addLight("point", { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 26, range: 16, position: [x, 5.2, z] });
    }
    spawn(engine, cube(3.2, 0.5, 3.2), steel, [0, 0.25, 0]);
    spawn(engine, torus(1.5, 0.12, 48, 12), cyan, [0, 2.4, 0], { rotation: [0.7071, 0, 0, 0.7071] });
    spawn(engine, torusKnot(0.55, 0.16, 160, 12), magenta, [0, 4.4, 0]);
    engine.setCamera({ target: [0, 2, 0], dist: 20, yaw: 0.65, pitch: 0.3, fov: 55 });
  }
  function neon(engine) {
    const s = engine.scene;
    s.sky = { top: [2e-4, 2e-4, 1e-3], bottom: [15e-4, 6e-4, 4e-3], sun: [0.8, 0.4, 1], sunIntensity: 0.45, stars: 0.3 };
    s.fog = { density: 35e-4, color: [4e-3, 1e-3, 8e-3] };
    s.background = [1e-3, 5e-4, 3e-3];
    engine.addLight("sun", { color: [0.5, 0.4, 1], intensity: 0.8, direction: [-0.3, 0.8, 0.4] });
    engine.addLight("ambient", { color: [0.55, 0.3, 0.9], intensity: 0.3 });
    const road = material({ color: [0.015, 0.015, 0.025], metallic: 0.4, roughness: 0.14 });
    const building = material({ color: [0.045, 0.035, 0.07], metallic: 0.3, roughness: 0.5 });
    const winCyan = material({ color: [0.01, 0.04, 0.05], emissive: [0.1, 0.9, 1], emissiveIntensity: 2.6, roughness: 0.25 });
    const winPink = material({ color: [0.05, 0.01, 0.04], emissive: [1, 0.1, 0.6], emissiveIntensity: 2.5, roughness: 0.25 });
    const signGreen = material({ color: [0.01, 0.05, 0.02], emissive: [0.2, 1, 0.45], emissiveIntensity: 3, roughness: 0.2 });
    spawn(engine, plane(18, 70, 2), road, [0, 0, 0]);
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 9; i++) {
        const z = -30 + i * 7;
        const h = 5 + i * 37 % 9;
        spawn(engine, cube(4.5, h, 5.5), building, [side * 8.5, h / 2, z]);
        for (let w = 0; w < 3; w++) {
          for (let v = 0; v < Math.floor(h / 1.8); v++) {
            if ((w + v + i) % 3 === 0) continue;
            spawn(engine, cube(0.7, 0.8, 0.1), (w + v) % 2 ? winCyan : winPink, [side * 6.2, 1.2 + v * 1.8, z - 1.8 + w * 1.8]);
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        const z = -24 + i * 16;
        spawn(engine, torus(0.8, 0.09, 32, 8), i % 2 ? winCyan : signGreen, [side * 5.9, 4 + i * 0.4, z], { rotation: [0, 0.7071, 0, 0.7071] });
        engine.addLight("point", { color: i % 2 ? [0.1, 0.9, 1] : [0.3, 1, 0.5], intensity: 22, range: 14, position: [side * 5.5, 4.2, z] });
      }
    }
    spawn(engine, cube(0.25, 0.25, 60), winCyan, [2.6, 0.2, 0]);
    spawn(engine, cube(0.25, 0.25, 60), winPink, [-2.6, 0.2, 0]);
    for (let i = 0; i < 5; i++) {
      engine.addLight("point", { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 18, range: 18, position: [i % 2 ? 3 : -3, 3.5, -20 + i * 10] });
    }
    engine.setCamera({ target: [0, 2.6, -8], dist: 18, yaw: 0.05, pitch: 0.1, fov: 60 });
  }
  function asteroids(engine) {
    const s = engine.scene;
    s.sky = { top: [2e-3, 2e-3, 7e-3], bottom: [9e-3, 6e-3, 0.022], sun: [1, 0.9, 0.75], sunIntensity: 3.6, stars: 1 };
    s.fog = { density: 8e-4, color: [0.02, 0.03, 0.06] };
    s.background = [2e-3, 2e-3, 8e-3];
    engine.addLight("sun", { color: [1, 0.9, 0.75], intensity: 3.2, direction: [-0.6, 0.5, 0.4] });
    engine.addLight("ambient", { color: [0.2, 0.3, 0.8], intensity: 0.12 });
    const rock = material({ color: [0.28, 0.27, 0.3], roughness: 0.88, metallic: 0.05 });
    const rock2 = material({ color: [0.16, 0.16, 0.2], roughness: 0.95 });
    const crystal = material({ color: [0.02, 0.08, 0.1], emissive: [0.1, 0.8, 1], emissiveIntensity: 3, roughness: 0.2 });
    const planet = material({ color: [0.55, 0.3, 0.18], roughness: 0.8, metallic: 0.1 });
    spawn(engine, icosphere(6, 4), planet, [-16, 4, -26]);
    const ring = material({ color: [0.7, 0.55, 0.35], roughness: 0.9 });
    spawn(engine, torus(9, 0.45, 64, 8), ring, [-16, 4, -26], { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 15 + Math.random() * 26;
      const y = (Math.random() - 0.5) * 12;
      const size = 0.25 + Math.random() * 0.95;
      spawn(engine, icosphere(size, 1), i % 5 === 0 ? rock2 : rock, [Math.cos(a) * r, y, Math.sin(a) * r], {
        scale: [1 + Math.random() * 0.6, 0.7 + Math.random() * 0.6, 1 + Math.random() * 0.4],
        rotation: [Math.random(), Math.random(), Math.random(), 1]
      });
    }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const r = 5 + Math.random() * 9;
      spawn(engine, icosphere(0.22, 1), crystal, [Math.cos(a) * r, 0.5 + Math.random() * 2, Math.sin(a) * r], { scale: [0.6, 2.2, 0.6] });
      engine.addLight("point", { color: [0.1, 0.8, 1], intensity: 9, range: 7, position: [Math.cos(a) * r, 1, Math.sin(a) * r] });
    }
    engine.setCamera({ target: [0, 1, -2], dist: 24, yaw: 0.9, pitch: 0.14, fov: 58 });
  }

  // src/index.js
  var VERSION = "1.0.0";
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
  var Animator = class {
    constructor() {
      this.clips = /* @__PURE__ */ new Map();
      this.current = null;
    }
    add(name, fn) {
      this.clips.set(name, fn);
      return this;
    }
    play(name) {
      this.current = this.clips.get(name) || null;
      return this;
    }
    update(dt, entity) {
      if (this.current) this.current(entity, dt);
      return this;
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
  var IcosahedronGeometry = (r = 0.5, sub = 2) => icosphere(r, sub);
  var IcosphereGeometry = IcosahedronGeometry;
  var BASE = {
    VERSION,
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
    Animator,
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
