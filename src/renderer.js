// Four.js — WebGL2 renderer.
// Forward+ PBR with Lumen-style probe GI, Nanite-style LOD + auto-batching,
// ACES filmic pipeline, SSR / SSAO / volumetric fog / HDR bloom, GPU context
// loss recovery, shader-failure fallback and dynamic resolution.
//
// Performance contract: a pass disabled via engine.setPost()/quality preset
// is skipped outright — no draw, no render-target allocation for it, and the
// normal (MRT) attachment is only written when SSAO/SSR will read it. With
// FXAA off the ACES composite renders straight to the canvas (no LDR
// intermediate + blit). Under dynamic resolution (scale < 1) the whole
// post chain runs at render resolution and presents with one bilinear
// blit upscale — composite/FXAA at canvas resolution would cost more
// than the scene they post-process on software/weak GPUs. Simple
// materials (no texture/procedural/extended fields) shade through the
// lean FS_FAST/FS_INST programs, which match FS_MESH exactly when those
// features are at their defaults. Scalar/vector uniform uploads are
// value-cached per
// program, so re-setting the same material/post state costs nothing.
//
// Auto-batching: opaque repeats instance through a twin of the full PBR
// program (same fragment shader, per-instance colour), so extended /
// procedural / textured materials batch too; geometries that are one shape
// at different scales share a canonical representative. Shadow casters
// instance by geometry alone. Singletons and transparent/skinned entities
// keep the per-entity path.

import { m4, M4, num, clamp, frustumPlanes, aabbInFrustum, colorToRGB } from './math.js';
import {
  VS_MESH, VS_MESH_BASIC, FS_MESH, FS_FAST, VS_INST, FS_INST, VS_DEPTH, FS_DEPTH, VS_PART, FS_PART,
  VS_SKY, FS_SKY, VS_POST, FS_BRIGHT, FS_BLUR, FS_SSAO, FS_SSAO_BLUR, FS_SSR,
  FS_COMPOSITE, FS_FXAA, FS_FALLBACK, VS_LINES, FS_LINES,
} from './shaders.js';
import { buildLods, pickLod, decimate, hasSkin, withFlatNormals, MAX_SKIN_BONES } from './geometry.js';
import { Material } from './materials.js';
import { pixelsFromSource } from './image.js';
import {
  buildIrradiance, buildPrefilter, buildBrdfLut, cascadeSplits, floatToRGBA16,
} from './ibl.js';

const MAX_LIGHTS = 8;
const IDENTITY_MAT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const IDENTITY_MAT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
// Shader time wraps at 400*pi seconds (~21 min): every animated shader
// coefficient (waves 1.15/1.5/2.2/2.85, emissive 2.4, stars 2.0, nebula
// 0.005) completes an integer number of cycles in that span, so the wrap
// is phase-continuous, while float32 sin() arguments stay precise forever
// instead of degrading after hours/days of uptime. Non-finite -> 0.
export const SHADER_TIME_PERIOD = 400 * Math.PI;
export function shaderTime(t) {
  if (!Number.isFinite(t)) return 0;
  const w = t % SHADER_TIME_PERIOD;
  return w < 0 ? w + SHADER_TIME_PERIOD : w;
}
const MAX_PROBES = 8;
let GEO_ID = 1;

/** True when a world matrix mirrors (negative determinant: odd number of
 *  negative scale axes, own or inherited). Mirroring flips triangle
 *  winding on screen, so such draws need frontFace(CW) to keep the same
 *  faces culled as their unmirrored twins. */
function isMirrored(m) {
  return m[0] * (m[5] * m[10] - m[6] * m[9])
    - m[4] * (m[1] * m[10] - m[2] * m[9])
    + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
}

/** Double-sided material (side: 'double' | 'both' | 2). Flat shading is
 *  NOT double-sided — it only changes normals (see _flatGeo). */
function isDoubleSided(mat) {
  const s = mat?.side;
  return s === 'double' || s === 'both' || s === 2;
}

// Instanced twin of the full PBR mesh program. The fragment stage is the
// exact FS_MESH source with the base colour taken from a per-instance
// attribute instead of uMatColor, so extended Principled fields
// (clearcoat/sheen/subsurface/anisotropy/transmission/specular/ior),
// procedural surfaces and textures shade identically batched or not.
// Previously the instanced shader only forwarded the base material set,
// so any material using those features (most MAT presets) was excluded
// from auto-batching and drew one call per entity. If the FS_MESH source
// ever stops matching the two anchor strings, FS_INST_FULL is null and
// the renderer falls back to the legacy instanced program + restrictions.
const VS_INST_FULL = `#version 300 es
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
const FS_INST_FULL = (() => {
  const decl = 'in vec3 vWorld; in vec3 vNormal; in vec2 vUV;';
  const albedo = 'vec3 albedo = uMatColor;';
  if (!FS_MESH.includes(decl) || !FS_MESH.includes(albedo)) return null;
  return FS_MESH
    .replace(decl, 'in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vColor;')
    .replace(albedo, 'vec3 albedo = vColor;');
})();
// Instanced shadow-depth twin of VS_DEPTH (no skinning: skinned casters
// keep the per-entity depth draw).
const VS_INST_DEPTH = `#version 300 es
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
      const log = gl.getShaderInfoLog(sh) || 'unknown error';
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
    const log = gl.getProgramInfoLog(p) || 'link failed';
    gl.deleteProgram(p);
    throw new Error(`${name} link: ${log.slice(0, 400)}`);
  }
  return p;
}

export class Renderer {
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
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);
    this._initGL();
  }

  _initGL() {
    let gl = null;
    try { gl = this.canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: true, stencil: false,
      // preserveDrawingBuffer stays off: it forces a full-canvas copy on
      // every present (very costly on software GPUs). captureFrame()
      // renders then reads back synchronously, which works without it.
      powerPreference: 'high-performance', preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    });
    } catch { gl = null; } // e.g. canvas already bound to a 2d context
    if (!gl) {
      this._noGL = true;
      this._lost = true;
      console.warn('Four.js: WebGL2 is not available in this browser. Four.js needs WebGL2 — try Chrome, Edge, Firefox or Safari 15+.');
      return;
    }
    this._noGL = false;
    this.gl = gl;
    this._maxTex = Math.max(256, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    this._extFloat = !!gl.getExtension('EXT_color_buffer_float');
    this._extFloatLinear = !!gl.getExtension('OES_texture_float_linear');
    this.u = new Map();
    this._uVal = new Map();
    this._procCache = new Map();
    this._skinOn = new Map();
    this._kernelUploaded = new Set();
    this.vaoCache = new Map();
    this.texCache = new Map();
    this.batchCache = new Map();
    this.pInstFull = null; this._instFullTried = false;
    this.pFast = null; this._fastTried = false;
    this._shadowValid = false; this._shadowFrame = 0;
    this.pInstDepth = null; this._instDepthTried = false;
    this._canonCache = new WeakMap();
    this._canonRegistry = new Map();
    this._canonSeq = 0;
    this._texIds = new WeakMap();
    this._texSeq = 0;
    this.partCache = new Map();
    // Material batch-key cache: the legacy key depends on the instanced
    // program's procedural uniforms, so it must not survive a recompile.
    this._matKeyCache = new WeakMap();
    this._matKeyIds = new Map(); this._matKeySeq = 0;
    // Flat-shaded geometry variants are CPU data (valid across context
    // loss; their VAOs live in vaoCache/batchCache, which reset above).
    if (!this._flatCache) this._flatCache = new WeakMap();
    if (!this._shedGeoCache) this._shedGeoCache = new WeakMap();
    // Handles from a lost context are invalid; never delete/reuse them.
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
    this._tw = 0; this._th = 0; this._sw = 0; this._sh = 0; this._targetKey = null;
    this._shadowSize = 0;
    this._giFrame = 0;

    // Programs — every compile goes through the guard. Core programs compile now;
    // optional passes compile lazily on first use to keep startup fast.
    this.pMesh = this._compile(VS_MESH, FS_MESH, 'pbr');
    this.pFallback = null;
    if (!this.pMesh) {
      console.warn('Four.js: PBR shader unavailable — using the safe fallback material shader.');
      this.pFallback = this._compile(VS_MESH_BASIC, FS_FALLBACK, 'pbr-fallback');
      this.pMesh = this.pFallback;
      this._meshIsFallback = true;
    } else this._meshIsFallback = false;
    this.pInst = this._compile(VS_INST, FS_INST, 'instanced-pbr');
    this.pDepth = this._compile(VS_DEPTH, FS_DEPTH, 'depth');
    this.pBright = this._compile(VS_POST, FS_BRIGHT, 'bloom-bright');
    this.pBlur = this._compile(VS_POST, FS_BLUR, 'bloom-blur');
    this.pComposite = this._compile(VS_POST, FS_COMPOSITE, 'composite');
    this.pFXAA = null; this.pSSAO = null; this.pSSAOBlur = null; this.pSSR = null;
    this.pSky = null; this.pLines = null; this.pPart = null;
    if (!this.pComposite) {
      // Last-resort: render the scene straight to the screen with the fallback shader.
      console.warn('Four.js: composite shader failed — direct fallback output enabled.');
      this._directOnly = true;
    } else this._directOnly = false;
    // Core-path programs compile now, not on the first visible frame:
    // a lazy compile mid-scene is a multi-hundred-ms hitch on software
    // GPUs. SSAO/SSR/particles/lines stay lazy (optional passes).
    this.pSky = this._compile(VS_SKY, FS_SKY, 'sky');
    this.pFXAA = this._compile(VS_POST, FS_FXAA, 'fxaa');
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
      console.warn(`Four.js shader guard: "${name}" failed to compile — ${err.message}`);
      return null;
    }
  }

  get lost() { return this._lost; }
  get noGL() { return !!this._noGL; }

  _loc(prog, name) {
    let m = this.u.get(prog);
    if (!m) { m = {}; this.u.set(prog, m); }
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
  _ucached(prog, n, a, b, c, d, len) {
    let m = this._uVal?.get(prog);
    if (!m) { m = {}; (this._uVal ??= new Map()).set(prog, m); }
    const prev = m[n];
    if (prev && prev.length === len && prev[0] === a
      && (len < 2 || prev[1] === b) && (len < 3 || prev[2] === c)
      && (len < 4 || prev[3] === d)) return true;
    m[n] = len === 1 ? [a] : len === 2 ? [a, b] : len === 3 ? [a, b, c] : [a, b, c, d];
    return false;
  }
  _u1(prog, n, v) { const l = this._loc(prog, n); const a = Number.isFinite(v) ? v : 0; if (l && !this._ucached(prog, n, a, 0, 0, 0, 1)) this.gl.uniform1f(l, a); }
  _u2(prog, n, v) { const l = this._loc(prog, n); const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0; if (l && !this._ucached(prog, n, a, b, 0, 0, 2)) this.gl.uniform2f(l, a, b); }
  _u3(prog, n, v) { const l = this._loc(prog, n); const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0, c = Number.isFinite(v?.[2]) ? v[2] : 0; if (l && !this._ucached(prog, n, a, b, c, 0, 3)) this.gl.uniform3f(l, a, b, c); }
  // Clamped vec3 for scene-authored colors (sky/fog/sun): a finite-but-huge
  // component (1e30) passes _u3, then bloom/blur arithmetic overflows the
  // half-float chain to Inf/NaN and the composite goes black/white. Colors
  // have no legitimate use past HDR 8; negatives clamp to 0.
  _u3c(prog, n, v, hi = 8) { const cl = (x) => Number.isFinite(x) ? Math.min(Math.max(x, 0), hi) : 0; const l = this._loc(prog, n); const a = cl(v?.[0]), b = cl(v?.[1]), c = cl(v?.[2]); if (l && !this._ucached(prog, n, a, b, c, 0, 3)) this.gl.uniform3f(l, a, b, c); }
  _u4(prog, n, v) { const l = this._loc(prog, n); const a = Number.isFinite(v?.[0]) ? v[0] : 0, b = Number.isFinite(v?.[1]) ? v[1] : 0, c = Number.isFinite(v?.[2]) ? v[2] : 0, d = Number.isFinite(v?.[3]) ? v[3] : 0; if (l && !this._ucached(prog, n, a, b, c, d, 4)) this.gl.uniform4f(l, a, b, c, d); }
  _um4(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniformMatrix4fv(l, false, v); }
  _um3(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniformMatrix3fv(l, false, v); }
  _ui(prog, n, v) { const l = this._loc(prog, n); const a = Number.isFinite(v) ? Math.trunc(v) : 0; if (l && !this._ucached(prog, 'i:' + n, a, 0, 0, 0, 1)) this.gl.uniform1i(l, a); }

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
        if (!info || !info.name.startsWith('uProc')) continue;
        const name = info.name.replace(/\[0\]$/, '');
        list.push({ name, suffix: name.slice(5), type: info.type, loc: gl.getUniformLocation(prog, name) });
      }
    } catch { list = []; }
    (this._procCache ??= new Map()).set(prog, list);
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
    const src = (mat && typeof mat.procedural === 'object' && mat.procedural) || null;
    // Landed contract (materials.js normalizeProcedural + shaders.js):
    // type name -> int, params packed vec4. Anything else uProc* falls
    // through to the generic field lookup below.
    const PROC_TYPES = { none: 0, noise: 1, voronoi: 2, ramp: 3, checker: 4, brick: 5 };
    for (const u of list) {
      if (!u.loc) continue;
      const camel = u.suffix.charAt(0).toLowerCase() + u.suffix.slice(1);
      let v;
      if (u.name === 'uProcType') {
        v = src ? (PROC_TYPES[String(src.type || '').toLowerCase()] ?? (Number.isFinite(src.type) ? src.type : 0)) : 0;
      } else if (u.name === 'uProcParams') {
        v = src ? [src.scale, src.strength, src.detail, src.seed] : [0, 0, 0, 0];
      } else {
        v = src ? (src[camel] ?? src[u.suffix] ?? src[camel.toLowerCase()]) : undefined;
        if (v === undefined && mat) v = mat['procedural' + u.suffix] ?? mat['proc' + u.suffix];
      }
      const numAt = (i) => {
        const x = Array.isArray(v) || ArrayBuffer.isView(v) ? v[i] : (i === 0 ? v : undefined);
        return Number.isFinite(x) ? x : (x === true ? 1 : 0);
      };
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.loc, numAt(0)); break;
        case gl.FLOAT_VEC2: gl.uniform2f(u.loc, numAt(0), numAt(1)); break;
        case gl.FLOAT_VEC3: gl.uniform3f(u.loc, numAt(0), numAt(1), numAt(2)); break;
        case gl.FLOAT_VEC4: gl.uniform4f(u.loc, numAt(0), numAt(1), numAt(2), numAt(3)); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, Math.round(numAt(0))); break;
        case gl.INT_VEC2: case gl.BOOL_VEC2: gl.uniform2i(u.loc, Math.round(numAt(0)), Math.round(numAt(1))); break;
        case gl.INT_VEC3: case gl.BOOL_VEC3: gl.uniform3i(u.loc, Math.round(numAt(0)), Math.round(numAt(1)), Math.round(numAt(2))); break;
        case gl.INT_VEC4: case gl.BOOL_VEC4: gl.uniform4i(u.loc, Math.round(numAt(0)), Math.round(numAt(1)), Math.round(numAt(2)), Math.round(numAt(3))); break;
        default: break; // samplers/matrices: not procedural scalars, leave alone
      }
    }
  }

  _initShadow() {
    const gl = this.gl;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFbo); }
    const rawSize = num(this._shadowSize, 1024);
    const cascades = Math.max(1, Math.min(3, this._cascadeCount || 1));
    const maxTex = this._maxTex || 4096;
    // Keep every cascade tile inside MAX_TEXTURE_SIZE. A 4096 atlas cannot
    // hold three 2048 tiles, so the tile shrinks to fit instead of drawing
    // cascade 2 past the end of the texture.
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
    if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('Four.js: shadow framebuffer incomplete (0x' + st.toString(16) + ')');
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

  _mkTex(w, h, internal, format, type, filter = 'linear', wrap = 'clamp') {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter === 'nearest' ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === 'nearest' ? gl.NEAREST : gl.LINEAR);
    const wv = wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wv);
    gl.bindTexture(gl.TEXTURE_2D, null); // never leave a target texture bound (feedback loop)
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
    const tex = this._mkTex(w, h, internal, gl.RGBA, type, 'linear');
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const draw = [gl.COLOR_ATTACHMENT0];
    let normalTex = null, depthTex = null;
    if (normal) {
      normalTex = this._mkTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 'linear');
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
      console.warn('Four.js: framebuffer incomplete (0x' + status.toString(16) + ') — retrying without HDR.');
      gl.deleteFramebuffer(fbo); gl.deleteTexture(tex);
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
      // EXT_color_buffer_float missing: retry once as LDR. If the LDR
      // target is incomplete too, give up instead of recursing forever;
      // render() already bails on a null target set.
      if (!this._extFloat) { this._targets = null; this._targetKey = null; return; }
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
      fxaa: needs.fxaa ? this._mkTarget(RW, RH, {}) : null,
    };
    this._tw = RW; this._th = RH; this._sw = W; this._sh = H;
    this._targetKey = key;
  }

  /** Forward Principled-style extended material fields (clearcoat, sheen,
   *  subsurface, transmission, anisotropy, specular/IOR, opacity) when the
   *  program declares them. Defaults match materials.js / the shader's
   *  unset-uniform legacy look, so base materials are unchanged. */
  _uploadExtendedMaterial(prog, mat) {
    if (!mat) return;
    this._u1(prog, 'uSpecular', Math.max(num(mat.specular, 0.5, 0, 1), 0.001));
    this._u1(prog, 'uIOR', num(mat.ior, 1.5, 1, 2.5));
    this._u1(prog, 'uTransmission', num(mat.transmission, 0, 0, 1));
    this._u1(prog, 'uClearcoat', num(mat.clearcoat, 0, 0, 1));
    this._u1(prog, 'uClearcoatRoughness', num(mat.clearcoatRoughness, 0.03, 0, 1));
    this._u1(prog, 'uSheen', num(mat.sheen, 0, 0, 1));
    this._u1(prog, 'uSheenRoughness', num(mat.sheenRoughness, 0.5, 0, 1));
    this._u3(prog, 'uSheenColor', mat.sheenColor || [1, 1, 1]);
    this._u1(prog, 'uSubsurface', num(mat.subsurface, 0, 0, 1));
    this._u3(prog, 'uSubsurfaceColor', mat.subsurfaceColor || [1, 0.35, 0.2]);
    this._u1(prog, 'uAnisotropy', num(mat.anisotropy, 0, 0, 1));
    this._u1(prog, 'uOpacity', Math.max(num(mat.opacity, 1, 0, 1), 0.001));
  }

  // ---------- geometry ----------
  _geoId(g) { if (!g._id) g._id = GEO_ID++; return g._id; }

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
    const bufs = [b0, b1, b2, ib]; // bufs[3] stays the index buffer (batching)
    const skinned = hasSkin(g);
    if (skinned) {
      const need = (g.positions.length / 3) * 4;
      // Bone indices upload as floats (layout 3); weights at layout 4.
      const idxF = new Float32Array(need);
      for (let i = 0; i < need; i++) {
        const b = Math.round(g.skinIndices[i]) || 0;
        idxF[i] = Math.min(MAX_SKIN_BONES - 1, Math.max(0, b));
      }
      const wgt = g.skinWeights instanceof Float32Array && g.skinWeights.length === need
        ? g.skinWeights : Float32Array.from({ length: need }, (_, i) => g.skinWeights[i] || 0);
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
    try { flat = withFlatNormals(g); } catch { flat = g; }
    if (!flat?.indices?.length) flat = g;
    (this._flatCache ??= new WeakMap()).set(g, flat);
    return flat;
  }

  releaseGeo(g) {
    const gl = this.gl;
    if (!gl || !g) return;
    // The flat variant owns its own VAO/batch buffers; free those too.
    const flat = this._flatCache?.get(g);
    if (flat && flat !== g) {
      this._flatCache.delete(g);
      this.releaseGeo(flat);
    }
    // Shed-decimated variants own their own VAO/batch buffers too.
    const shedVariants = this._shedGeoCache?.get(g);
    if (shedVariants) {
      this._shedGeoCache.delete(g);
      for (const v of Object.values(shedVariants)) {
        if (v && v !== g) this.releaseGeo(v);
      }
    }
    // A batch VAO references this geometry's buffers; drop it first.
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
    // Canonical representatives are held strongly by the registry; a
    // released geometry must not pin itself (and its normalized copy)
    // forever. Existing canonical hits keep working — their VAO is
    // simply recreated if drawn again.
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
        this.pInstFull = this._compile(VS_INST_FULL, FS_INST_FULL, 'instanced-pbr-full');
      }
    }
    return this.pInstFull;
  }

  _instDepthProgram() {
    if (!this._instDepthTried) {
      this._instDepthTried = true;
      this.pInstDepth = this._compile(VS_INST_DEPTH, FS_DEPTH, 'instanced-depth');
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
    const own = { geo: g, local: null, key: 'g' + this._geoId(g) };
    hit = own;
    const pos = g.positions, nor = g.normals, uv = g.uvs, idx = g.indices;
    const vCount = pos ? Math.floor(pos.length / 3) : 0;
    if (!hasSkin(g) && vCount > 0 && vCount <= 8192 && idx?.length >= 3
      && nor?.length >= vCount * 3 && uv?.length >= vCount * 2 && g.aabb) {
      const lo = g.aabb[0], hi = g.aabb[1];
      const center = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
      const size = [0, 1, 2].map((k) => hi[k] - lo[k]);
      if ([...center, ...size].every(Number.isFinite) && size.every((s) => s >= 0)) {
        const norm = new Float32Array(vCount * 3);
        for (let i = 0; i < vCount; i++) {
          for (let k = 0; k < 3; k++) {
            const s = size[k] > 1e-9 ? size[k] : 1;
            norm[i * 3 + k] = (pos[i * 3 + k] - center[k]) / s;
          }
        }
        // Bucket by topology only (counts + index hash): a position hash
        // would split near-identical shapes at quantization boundaries.
        // Element-by-element verification below does the real matching.
        let h1 = 2166136261 >>> 0, h2 = 5381 >>> 0;
        for (let i = 0; i < idx.length; i++) {
          const q = idx[i] | 0;
          h1 = Math.imul(h1 ^ (q & 0xffff), 16777619) >>> 0;
          h1 = Math.imul(h1 ^ ((q >> 16) & 0xffff), 16777619) >>> 0;
          h2 = (Math.imul(h2, 33) ^ q) >>> 0;
        }
        const hash = `${vCount}/${idx.length}/${h1.toString(36)}.${h2.toString(36)}`;
        let reps = this._canonRegistry.get(hash);
        if (!reps) { reps = []; this._canonRegistry.set(hash, reps); }
        let rep = null;
        for (const r of reps) {
          if (r.geo.indices.length !== idx.length) continue;
          // A degenerate axis (plane) must match in absolute size: the
          // normalized coordinate carries no scale information there.
          let ok = [0, 1, 2].every((k) => size[k] > 1e-9 && r.size[k] > 1e-9
            || Math.abs(size[k] - r.size[k]) <= 1e-9);
          for (let i = 0; ok && i < norm.length; i++) {
            if (Math.abs(norm[i] - r.norm[i]) > 2 / 1024) ok = false;
          }
          // Normals must agree under the affine map between the two
          // shapes: the shader's inverse-transpose of world*local applied
          // to the representative's normals has to reproduce this
          // geometry's normals. True geometric normals of scaled copies
          // (cone at another slope, sphere at another radius) satisfy
          // this exactly; flat-vs-smooth or artistic normals do not and
          // stay unmerged.
          const ratio = [0, 1, 2].map((k) => (size[k] > 1e-9 && r.size[k] > 1e-9 ? size[k] / r.size[k] : 1));
          for (let i = 0; ok && i < vCount; i++) {
            const rn = r.geo.normals;
            let tx = rn[i * 3] / ratio[0], ty = rn[i * 3 + 1] / ratio[1], tz = rn[i * 3 + 2] / ratio[2];
            const tl = Math.hypot(tx, ty, tz) || 1;
            tx /= tl; ty /= tl; tz /= tl;
            const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
            const nl = Math.hypot(nx, ny, nz) || 1;
            if (Math.abs(tx - nx / nl) > 1 / 64
              || Math.abs(ty - ny / nl) > 1 / 64
              || Math.abs(tz - nz / nl) > 1 / 64) ok = false;
          }
          for (let i = 0; ok && i < vCount * 2; i++) {
            if (Math.abs(uv[i] - r.geo.uvs[i]) > 2 / 1024) ok = false;
          }
          for (let i = 0; ok && i < idx.length; i++) if (idx[i] !== r.geo.indices[i]) ok = false;
          if (ok) { rep = r; break; }
        }
        if (!rep && reps.length >= 24) {
          // Many distinct shapes share this topology; stop registering
          // representatives so verification stays bounded. This geometry
          // keeps its own identity (still batches with exact repeats).
          this._canonCache.set(g, own);
          return own;
        }
        if (!rep) {
          rep = { geo: g, norm, center, size, key: 'c' + (++this._canonSeq) };
          reps.push(rep);
        }
        if (rep.geo === g) {
          hit = { geo: g, local: null, key: rep.key };
        } else {
          // local = T(center) * S(size/repSize) * T(-repCenter)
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
    if (typeof tex !== 'object' && typeof tex !== 'function') return 's:' + String(tex);
    let id = this._texIds.get(tex);
    if (!id) { id = ++this._texSeq; this._texIds.set(tex, id); }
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
    const p = (mat.procedural && typeof mat.procedural === 'object') ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    return [
      mat.metallic, mat.roughness,
      e?.[0], e?.[1], e?.[2], mat.emissiveIntensity,
      mat.flat ? 1 : 0, isDoubleSided(mat) ? 1 : 0,
      mat.specular, mat.ior, mat.transmission,
      mat.clearcoat, mat.clearcoatRoughness,
      mat.sheen, mat.sheenRoughness, sc?.[0], sc?.[1], sc?.[2],
      mat.subsurface, ss?.[0], ss?.[1], ss?.[2],
      mat.anisotropy, mat.opacity, mat.normalScale,
      mat.tex || null, mat.normalMap || null,
      mat.metallicRoughnessMap || null, mat.emissiveMap || null, mat.occlusionMap || null,
      mat.roughnessMap || null, mat.metallicMap || null, mat.occlusionStrength,
      p ? 1 : 0, p?.type, p?.scale, p?.strength, p?.detail, p?.seed, p?.contrast,
      pa?.[0], pa?.[1], pa?.[2], pb?.[0], pb?.[1], pb?.[2],
    ];
  }

  /** Nested (array/object) part of the fingerprint: the fields an
   *  in-place edit can change without bumping Material._version. */
  _matNestedFingerprint(mat) {
    const p = (mat.procedural && typeof mat.procedural === 'object') ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    return [
      e || null, e?.[0], e?.[1], e?.[2],
      sc || null, sc?.[0], sc?.[1], sc?.[2],
      ss || null, ss?.[0], ss?.[1], ss?.[2],
      mat.tex || null, mat.normalMap || null,
      mat.metallicRoughnessMap || null, mat.emissiveMap || null, mat.occlusionMap || null,
      mat.roughnessMap || null, mat.metallicMap || null,
      p, p?.type, p?.scale, p?.strength, p?.detail, p?.seed, p?.contrast,
      pa || null, pa?.[0], pa?.[1], pa?.[2],
      pb || null, pb?.[0], pb?.[1], pb?.[2],
    ];
  }

  /** Compare the nested fingerprint fields in place (no array alloc):
   *  this runs per visible entity per frame on the batching path. */
  _nestedMatches(mat, n) {
    const p = (mat.procedural && typeof mat.procedural === 'object') ? mat.procedural : null;
    const e = mat.emissive, sc = mat.sheenColor, ss = mat.subsurfaceColor;
    const pa = p?.colorA, pb = p?.colorB;
    const eq = (a, b) => a === b || (a !== a && b !== b);
    return eq(e || null, n[0]) && eq(e?.[0], n[1]) && eq(e?.[1], n[2]) && eq(e?.[2], n[3])
      && eq(sc || null, n[4]) && eq(sc?.[0], n[5]) && eq(sc?.[1], n[6]) && eq(sc?.[2], n[7])
      && eq(ss || null, n[8]) && eq(ss?.[0], n[9]) && eq(ss?.[1], n[10]) && eq(ss?.[2], n[11])
      && eq(mat.tex || null, n[12]) && eq(mat.normalMap || null, n[13])
      && eq(mat.metallicRoughnessMap || null, n[14]) && eq(mat.emissiveMap || null, n[15])
      && eq(mat.occlusionMap || null, n[16]) && eq(mat.roughnessMap || null, n[17])
      && eq(mat.metallicMap || null, n[18])
      && eq(p, n[19]) && eq(p?.type, n[20]) && eq(p?.scale, n[21]) && eq(p?.strength, n[22])
      && eq(p?.detail, n[23]) && eq(p?.seed, n[24]) && eq(p?.contrast, n[25])
      && eq(pa || null, n[26]) && eq(pa?.[0], n[27]) && eq(pa?.[1], n[28]) && eq(pa?.[2], n[29])
      && eq(pb || null, n[30]) && eq(pb?.[0], n[31]) && eq(pb?.[1], n[32]) && eq(pb?.[2], n[33]);
  }

  /** True when FS_FAST shades this material identically to FS_MESH:
   *  no texture/normal-map/procedural and every extended Principled
   *  field at its default (specular 0.5 / ior 1.5 give F0 = 0.04). */
  _isSimpleMaterial(mat) {
    return !mat.tex && !mat.normalMap && !mat.procedural
      && !mat.metallicRoughnessMap && !mat.roughnessMap && !mat.metallicMap
      && !mat.emissiveMap && !mat.occlusionMap
      && (mat.clearcoat ?? 0) <= 0.001 && (mat.sheen ?? 0) <= 0.001
      && (mat.subsurface ?? 0) <= 0.001 && (mat.transmission ?? 0) <= 0.001
      && (mat.anisotropy ?? 0) <= 0.001
      && Math.abs((mat.specular ?? 0.5) - 0.5) <= 0.001
      && Math.abs((mat.ior ?? 1.5) - 1.5) <= 0.001;
  }

  /** Lazily compile the fast simple-material program (once). */
  _fastProgram() {
    if (!this._fastTried) {
      this._fastTried = true;
      if (!this._meshIsFallback && FS_FAST) {
        this.pFast = this._compile(VS_MESH_BASIC, FS_FAST, 'pbr-fast');
      }
    }
    return this.pFast;
  }

  /** Short stable id for a batch-key string: batchMap keys stay tiny
   *  (hashing a 200-char material key per entity per frame adds up). */
  _matKeyId(key, entry, slot) {
    if (key === null) { if (entry) entry[slot] = null; return null; }
    let id = this._matKeyIds?.get(key);
    if (!id) {
      id = 'm' + (++this._matKeySeq);
      (this._matKeyIds ??= new Map()).set(key, id);
    }
    if (entry) entry[slot] = id;
    return id;
  }

  _materialBatchKey(mat, full) {
    // Version-keyed cache, fingerprint-validated. Material._version bumps
    // on every proxied assignment, so for real Materials an unchanged
    // version plus an unchanged nested fingerprint (in-place array /
    // procedural edits bypass _version) proves the key is current —
    // that skips ~30 proxied scalar reads per entity per frame. Plain
    // objects have no trustworthy version and take the full fingerprint
    // path. Either way the key string (and the old JSON.stringify of
    // the procedural spec) is built once per material change, not once
    // per visible entity per frame.
    const cacheable = mat && (typeof mat === 'object' || typeof mat === 'function');
    let entry = null;
    if (cacheable) {
      entry = (this._matKeyCache ??= new WeakMap()).get(mat);
      const sameFp = (a, b) => a.length === b.length
        && a.every((v, i) => v === b[i] || (v !== v && b[i] !== b[i]));
      if (entry) {
        const version = mat._version;
        const trusted = entry.trusted && typeof version === 'number' && version === entry.version;
        if (trusted && this._nestedMatches(mat, entry.nested)) {
          const hit = full ? entry.full : entry.legacy;
          if (hit !== undefined) return hit;
        } else if (!trusted && sameFp(entry.fp, this._matFingerprint(mat))) {
          entry.version = version; // e.g. colour-only edit: key unchanged
          entry.nested = this._matNestedFingerprint(mat);
          const hit = full ? entry.full : entry.legacy;
          if (hit !== undefined) return hit;
        } else {
          entry = null; // changed: rebuild below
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
          full: undefined, legacy: undefined,
        };
        this._matKeyCache.set(mat, entry);
      }
    }
    const p = (mat.procedural && typeof mat.procedural === 'object') ? mat.procedural : null;
    let proc = '';
    if (p) {
      const pa = p.colorA, pb = p.colorB;
      proc = `${p.type}|${p.scale}|${p.strength}|${p.detail}|${p.seed}|${p.contrast}`
        + `|${pa?.[0]},${pa?.[1]},${pa?.[2]}|${pb?.[0]},${pb?.[1]},${pb?.[2]}`;
    } else if (mat.procedural) {
      // Non-object procedural spec: shader reads nothing from it, but do
      // not batch it under the legacy program (matches prior behaviour).
      proc = 'x';
    }
    const arr = (v, d) => (v ? `${v[0]},${v[1]},${v[2]}` : d);
    let key = `${num(mat.metallic, 0, 0, 1)}|${num(mat.roughness, 0.55, 0.02, 1)}`
      + `|${arr(mat.emissive, '0,0,0')}|${num(mat.emissiveIntensity, 1, 0, 64)}`
      + `|${mat.flat ? 1 : 0}|${isDoubleSided(mat) ? 1 : 0}|${proc}`;
    if (!full) {
      const extended = (mat.clearcoat ?? 0) > 0.001 || (mat.sheen ?? 0) > 0.001
        || (mat.subsurface ?? 0) > 0.001 || (mat.transmission ?? 0) > 0.001
        || (mat.anisotropy ?? 0) > 0.001
        || Math.abs((mat.specular ?? 0.5) - 0.5) > 0.001
        || Math.abs((mat.ior ?? 1.5) - 1.5) > 0.001
        || (mat.opacity ?? 1) < 0.999;
      if (extended || mat.tex || mat.normalMap
        || (proc && !this._procUniforms(this.pInst).length)) key = null;
      return this._matKeyId(key, entry, 'legacy');
    }
    key += `|${num(mat.specular, 0.5, 0, 1)}|${num(mat.ior, 1.5, 1, 2.5)}`
      + `|${num(mat.transmission, 0, 0, 1)}|${num(mat.clearcoat, 0, 0, 1)}`
      + `|${num(mat.clearcoatRoughness, 0.03, 0, 1)}|${num(mat.sheen, 0, 0, 1)}`
      + `|${num(mat.sheenRoughness, 0.5, 0, 1)}|${arr(mat.sheenColor, '1,1,1')}`
      + `|${num(mat.subsurface, 0, 0, 1)}|${arr(mat.subsurfaceColor, '1,0.35,0.2')}`
      + `|${num(mat.anisotropy, 0, 0, 1)}|${num(mat.opacity, 1, 0, 1)}`
      + `|t${this._texId(mat.tex)}|n${this._texId(mat.normalMap)}|${num(mat.normalScale, 1, 0, 8)}`;
    return this._matKeyId(key, entry, 'full');
  }

  /** Decimated variant for dynamic-resolution shed, cached per source
   *  geometry. Only used for small-on-screen geometry (see _lodGeo), so
   *  the chunkier silhouette is sub-pixel at shed resolution. Returns
   *  null when decimation gains nothing. */
  _shedGeo(g, segs) {
    let entry = (this._shedGeoCache ??= new WeakMap()).get(g);
    if (!entry) { entry = {}; this._shedGeoCache.set(g, entry); }
    if (entry[segs] === undefined) {
      let d = null;
      try { d = decimate(g, segs); } catch { d = null; }
      entry[segs] = d && d.indices.length < g.indices.length * 0.75 ? d : null;
    }
    return entry[segs];
  }

  /** Weld-by-position variant (cube 24 verts -> 8, averaged normals):
   *  vertex fetch dominates software rasterizers, and at shed
   *  resolution small-on-screen geometry reads the same. Cached;
   *  null when welding gains nothing. */
  _weldGeo(g) {
    let entry = (this._shedGeoCache ??= new WeakMap()).get(g);
    if (!entry) { entry = {}; this._shedGeoCache.set(g, entry); }
    if (entry.weld === undefined) {
      entry.weld = null;
      const pos = g.positions, nor = g.normals, uv = g.uvs;
      const vCount = Math.floor(pos.length / 3);
      if (vCount > 8 && nor?.length >= vCount * 3 && uv?.length >= vCount * 2) {
        const map = new Map();
        const P = [], N = [], U = [], counts = [];
        const remap = new Int32Array(vCount);
        for (let i = 0; i < vCount; i++) {
          const o = i * 3;
          const key = Math.round(pos[o] * 4096) + ',' + Math.round(pos[o + 1] * 4096) + ',' + Math.round(pos[o + 2] * 4096);
          let id = map.get(key);
          if (id === undefined) {
            id = counts.length; map.set(key, id);
            P.push(pos[o], pos[o + 1], pos[o + 2]);
            N.push(nor[o], nor[o + 1], nor[o + 2]);
            U.push(uv[i * 2], uv[i * 2 + 1]);
            counts.push(1);
          } else {
            N[id * 3] += nor[o]; N[id * 3 + 1] += nor[o + 1]; N[id * 3 + 2] += nor[o + 2];
            U[id * 2] += uv[i * 2]; U[id * 2 + 1] += uv[i * 2 + 1];
            counts[id]++;
          }
          remap[i] = id;
        }
        if (counts.length < vCount * 0.75) {
          for (let i = 0; i < counts.length; i++) {
            const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
            N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
            U[i * 2] /= counts[i]; U[i * 2 + 1] /= counts[i];
          }
          const idx = [];
          for (let i = 0; i + 2 < g.indices.length; i += 3) {
            const a = remap[g.indices[i]], b = remap[g.indices[i + 1]], c = remap[g.indices[i + 2]];
            if (a !== b && b !== c && a !== c) idx.push(a, b, c);
          }
          if (idx.length >= 12) {
            entry.weld = {
              positions: new Float32Array(P), normals: new Float32Array(N),
              uvs: new Float32Array(U),
              indices: counts.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
              aabb: g.aabb,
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
    if (scale <= 0.62 && state.lod !== false && g.indices?.length >= 36
      && !(g.skinIndices && hasSkin(g) && this._rigOf(e)) && g.aabb) {
      const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5
        * Math.max(Math.abs(e.scale[0]), Math.abs(e.scale[1]), Math.abs(e.scale[2]));
      const dx = camPos[0] - e.world[12], dy = camPos[1] - e.world[13], dz = camPos[2] - e.world[14];
      // Small on screen (same projected-ratio bar as pickLod, squared to
      // avoid the sqrt): triangle setup dominates software rasterizers.
      const far = radius * 3.968;
      if (dx * dx + dy * dy + dz * dz > far * far) {
        const shed = g.indices.length > 72
          ? this._shedGeo(g, scale <= 0.35 ? 2 : scale <= 0.45 ? 3 : 4)
          : (scale <= 0.45 ? this._weldGeo(g) : null);
        if (shed) { this.stats.lods++; return shed; }
      }
    }
    if (state.lod === false || !g.lods?.length) return g;
    const wantSkin = hasSkin(g) && !!this._rigOf(e);
    if (wantSkin && !g.lods.some(hasSkin)) return g;
    const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5
      * Math.max(Math.abs(e.scale[0]), Math.abs(e.scale[1]), Math.abs(e.scale[2]));
    const lod = pickLod(g, radius, Math.hypot(camPos[0] - e.world[12], camPos[1] - e.world[13], camPos[2] - e.world[14]));
    if (lod && !(wantSkin && !hasSkin(lod))) { this.stats.lods++; return lod; }
    return g;
  }

  /** Instanced VAO for a (representative) geometry, cached. The depth
   *  VAO shares the instance-matrix buffer but binds no colour/normal/uv
   *  attributes, so the shadow pass fetches only positions + matrices. */
  _batchVAO(geo) {
    let cached = this.batchCache.get(geo);
    if (cached) return cached;
    const gl = this.gl;
    const base = this._geo(geo);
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
    this.batchCache.set(geo, cached);
    return cached;
  }

  /** Fill grow-only scratch with instance matrices (+ colours when a
   *  material is given) for batch items [{e, local}]. */
  _fillInstances(items, mat) {
    const needM = items.length * 16, needC = mat ? items.length * 3 : 0;
    if (!this._batchScratch || this._batchScratch.m.length < needM || this._batchScratch.c.length < needC) {
      this._batchScratch = {
        m: new Float32Array(Math.max(needM, this._batchScratch?.m.length || 1024)),
        c: new Float32Array(Math.max(needC, this._batchScratch?.c.length || 192)),
      };
    }
    const matrices = this._batchScratch.m.subarray(0, needM);
    const colors = mat ? this._batchScratch.c.subarray(0, needC) : null;
    const tmp = this._batchTmp ??= new Float32Array(16);
    for (let i = 0; i < items.length; i++) {
      const { e, local } = items[i];
      // Base colour is per-instance, so each item carries its own
      // material colour (materials in one batch may differ only there).
      const base = items[i].color || mat?.color || [0.8, 0.8, 0.8];
      if (local) { m4.mul(tmp, e.world, local); matrices.set(tmp, i * 16); }
      else matrices.set(e.world, i * 16);
      if (colors) {
        const tint = e.userData?.tint;
        // Match the per-entity path (_u3): non-finite components are 0,
        // never NaN into the instance buffer.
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

  _indexType(g) { return g.indices instanceof Uint16Array ? this.gl.UNSIGNED_SHORT : this.gl.UNSIGNED_INT; }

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
      // Only upload the disable on an actual on->off transition.
      if (this._skinOn?.get(prog)) { this._u1(prog, 'uSkinEnabled', 0); this._skinOn.set(prog, false); }
      else if (!this._skinOn?.has(prog)) { this._u1(prog, 'uSkinEnabled', 0); (this._skinOn ??= new Map()).set(prog, false); }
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
    const n = Math.min(src.length - (src.length % 16), MAX_SKIN_BONES * 16);
    this._boneBuf.set(this._boneIdentity);
    this._boneBuf.set(src.subarray ? src.subarray(0, n) : src.slice(0, n));
    const loc = this._loc(prog, 'uBones[0]');
    if (loc) this.gl.uniformMatrix4fv(loc, false, this._boneBuf);
    this._u1(prog, 'uSkinEnabled', 1);
    (this._skinOn ??= new Map()).set(prog, true);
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
    if (b && b.min && b.max
      && [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]].every(Number.isFinite)) {
      lo = b.min; hi = b.max;
    } else if (rig && hasSkin(e.mesh?.geo)) {
      return null; // posed, no bounds: don't cull
    } else {
      const g = e.mesh?.geo;
      if (!g?.aabb) return null;
      lo = g.aabb[0]; hi = g.aabb[1];
    }
    // Reused scratch (callers test it immediately and never retain it).
    // Centre/extents form: world AABB centre is M * centre, half-extents
    // are |M3x3| * halfExtents — exact same box as transforming all 8
    // corners (mirroring included via the abs), at a third of the flops.
    // This runs per entity in both the shadow and main passes.
    const out = this._cullScratch ??= [[0, 0, 0], [0, 0, 0]];
    const m = e.world;
    const cx = (lo[0] + hi[0]) * 0.5, cy = (lo[1] + hi[1]) * 0.5, cz = (lo[2] + hi[2]) * 0.5;
    const hx = (hi[0] - lo[0]) * 0.5, hy = (hi[1] - lo[1]) * 0.5, hz = (hi[2] - lo[2]) * 0.5;
    const wx = m[0] * cx + m[4] * cy + m[8] * cz + m[12];
    const wy = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
    const wz = m[2] * cx + m[6] * cy + m[10] * cz + m[14];
    const ex = Math.abs(m[0]) * hx + Math.abs(m[4]) * hy + Math.abs(m[8]) * hz;
    const ey = Math.abs(m[1]) * hx + Math.abs(m[5]) * hy + Math.abs(m[9]) * hz;
    const ez = Math.abs(m[2]) * hx + Math.abs(m[6]) * hy + Math.abs(m[10]) * hz;
    out[0][0] = wx - ex; out[0][1] = wy - ey; out[0][2] = wz - ez;
    out[1][0] = wx + ex; out[1][1] = wy + ey; out[1][2] = wz + ez;
    return out;
  }

  _texture(tex) {
    if (!tex) return null;
    const gl = this.gl;
    let e = this.texCache.get(tex);
    if (e && e.version === tex.version && e.tex) return e.tex;
    if (!tex.ready || (!tex.image && !tex.pixels)) return null;
    if (e) { gl.deleteTexture(e.tex); }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const pixels = tex.pixels;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tex.flipY === false ? false : true);
    if (pixels?.data && pixels.width && pixels.height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.width, pixels.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels.data);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.image);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // don't leak flip state
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = tex.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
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
    const ambient = [0, 0, 0];
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      if (e.light.type === 'sun') { if (!sun) sun = e; }
      else if (e.light.type === 'point' || e.light.type === 'spot') points.push(e);
      else if (e.light.type === 'ambient' || e.light.type === 'hemisphere') {
        const c = e.light.color, k = num(e.light.intensity, 0, 0, 1e5) * 0.3;
        ambient[0] += (Number.isFinite(c?.[0]) ? c[0] : 0) * k;
        ambient[1] += (Number.isFinite(c?.[1]) ? c[1] : 0) * k;
        ambient[2] += (Number.isFinite(c?.[2]) ? c[2] : 0) * k;
      }
    }
    const score = (e) => (Number.isFinite(e.light.intensity) ? e.light.intensity : 0)
      * (Number.isFinite(e.light.range) ? e.light.range : 1);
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
    this._u3(prog, 'uSunDir', sun.dir);
    this._u3c(prog, 'uSunColor', sun.color);
    this._u1(prog, 'uSunIntensity', sun.intensity);
    const shed = (state.resolutionScale ?? 1) <= 0.62;
    const deepShed = (state.resolutionScale ?? 1) <= 0.35;
    const n = Math.min(points.length, deepShed ? 2 : shed ? 4 : MAX_LIGHTS);
    // Reused scratch (this runs per program per frame; no per-call garbage).
    const sc = this._lightScratch ??= {
      pos: new Float32Array(MAX_LIGHTS * 3), col: new Float32Array(MAX_LIGHTS * 3),
      par: new Float32Array(MAX_LIGHTS * 2),
      pp: new Float32Array(MAX_PROBES * 3), pc: new Float32Array(MAX_PROBES * 3),
      pr: new Float32Array(MAX_PROBES),
    };
    const { pos, col, par } = sc;
    pos.fill(0); col.fill(0); par.fill(0);
    for (let i = 0; i < n; i++) {
      const e = points[i];
      const p = m4.transformPoint(e.world, [0, 0, 0]);
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      const l = e.light, c = l.color;
      col[i * 3] = Number.isFinite(c?.[0]) ? c[0] : 0;
      col[i * 3 + 1] = Number.isFinite(c?.[1]) ? c[1] : 0;
      col[i * 3 + 2] = Number.isFinite(c?.[2]) ? c[2] : 0;
      par[i * 2] = num(l.intensity, 0, 0, 1e5);
      par[i * 2 + 1] = num(l.range, 0, 0, 1e5);
    }
    if (n > 0) {
      let loc = this._loc(prog, 'uPointPos[0]'); if (loc) gl.uniform3fv(loc, pos);
      loc = this._loc(prog, 'uPointColor[0]'); if (loc) gl.uniform3fv(loc, col);
      loc = this._loc(prog, 'uPointParam[0]'); if (loc) gl.uniform2fv(loc, par);
    }
    this._ui(prog, 'uNumPoints', n);
    // GI off: skip probe array uploads entirely (uNumProbes=0 gates the loop).
    const probes = state.gi === false ? [] : (scene._gi?.probes || []);
    const pn = Math.min(probes.length, deepShed ? 2 : shed ? 4 : MAX_PROBES);
    if (pn > 0) {
      const { pp, pc, pr } = sc;
      pp.fill(0); pc.fill(0); pr.fill(0);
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
      let loc = this._loc(prog, 'uProbePos[0]'); if (loc) gl.uniform3fv(loc, pp);
      loc = this._loc(prog, 'uProbeColor[0]'); if (loc) gl.uniform3fv(loc, pc);
      loc = this._loc(prog, 'uProbeRadius[0]'); if (loc) gl.uniform1fv(loc, pr);
    }
    this._ui(prog, 'uNumProbes', pn);
    this._u1(prog, 'uGIStrength', num(state.giStrength, 0.85, 0, 4));
    const amb = ambient, top = scene.sky?.top, bot = scene.sky?.bottom;
    const skyC = this._skyColScratch ??= [0, 0, 0], gndC = this._gndColScratch ??= [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      skyC[k] = (Number.isFinite(top?.[k]) ? top[k] : 0) + amb[k];
      gndC[k] = (Number.isFinite(bot?.[k]) ? bot[k] : 0) + amb[k] * 0.6;
    }
    this._u3c(prog, 'uSkyCol', skyC);
    this._u3c(prog, 'uGroundCol', gndC);
  }

  _legacyShadowVP(sun, camPos, ext, size, out) {
    const center = [0, 1, 2].map((k) => (Number.isFinite(camPos?.[k]) ? camPos[k] : 0));
    const eye = [center[0] + sun.dir[0] * 70, center[1] + sun.dir[1] * 70, center[2] + sun.dir[2] * 70];
    const view = M4(), proj = M4();
    m4.lookAt(view, eye, center, [0, 1, 0]);
    const texelWorld = (2 * ext) / Math.max(1, size);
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
          cz + right[2] * hw * sx + up[2] * hh * sy,
        ]);
      }
    }
    const center = [0, 0, 0];
    for (const c of corners) { center[0] += c[0]; center[1] += c[1]; center[2] += c[2]; }
    center[0] /= 8; center[1] /= 8; center[2] /= 8;
    const lightEye = [center[0] + sun.dir[0] * 90, center[1] + sun.dir[1] * 90, center[2] + sun.dir[2] * 90];
    const lightView = M4(), proj = M4();
    m4.lookAt(lightView, lightEye, center, [0, 1, 0]);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const c of corners) {
      const x = lightView[0] * c[0] + lightView[4] * c[1] + lightView[8] * c[2] + lightView[12];
      const y = lightView[1] * c[0] + lightView[5] * c[1] + lightView[9] * c[2] + lightView[13];
      const z = lightView[2] * c[0] + lightView[6] * c[1] + lightView[10] * c[2] + lightView[14];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const pad = Math.max(1.5, (far - near) * 0.08);
    minX -= pad; maxX += pad; minY -= pad; maxY += pad;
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
    const singles = [], groups = new Map();
    const canonMemo = new Map();
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.mesh?.geo) continue;
      if (e.mesh.material?.castShadow === false) continue;
      const aabb = this._cullAABB(scene, e);
      if (aabb && !aabbInFrustum(planes, aabb[0], aabb[1])) continue;
      const skinnedRig = hasSkin(e.mesh.geo) && !!this._rigOf(e);
      if (!instDepth || skinnedRig) { singles.push(e); continue; }
      const casterGeo = this._lodGeo(e, e.mesh.geo, camPos, state);
      let canon = canonMemo.get(casterGeo);
      if (!canon) { canon = this._canonical(casterGeo); canonMemo.set(casterGeo, canon); }
      const mirrored = isMirrored(e.world);
      const gkey = canon.key + (mirrored ? '|m' : '');
      let group = groups.get(gkey);
      if (!group) { group = { geo: canon.geo, items: [], mirrored }; groups.set(gkey, group); }
      group.items.push({ e, local: canon.local });
    }
    for (const [key, group] of groups) {
      if (group.items.length < 2) { singles.push(group.items[0].e); groups.delete(key); }
    }
    gl.useProgram(this.pDepth);
    this._um4(this.pDepth, 'uLightVP', lightVP);
    let frontCW = false;
    for (const e of singles) {
      const worldSpaceSkin = hasSkin(e.mesh.geo) && this._rigOf(e)?.gltfWorldSpace === true;
      const mirrored = worldSpaceSkin ? false : isMirrored(e.world);
      if (mirrored !== frontCW) { gl.frontFace(mirrored ? gl.CW : gl.CCW); frontCW = mirrored; }
      this._um4(this.pDepth, 'uModel', worldSpaceSkin ? IDENTITY_MAT4 : e.world);
      this._setSkin(this.pDepth, e, e.mesh.geo);
      const entry = this._geo(e.mesh.geo);
      if (!entry) continue;
      gl.bindVertexArray(entry.vao);
      gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(e.mesh.geo), 0);
      this.stats.drawCalls++;
    }
    if (groups.size) {
      gl.useProgram(instDepth);
      this._um4(instDepth, 'uLightVP', lightVP);
      for (const group of groups.values()) {
        const entry = this._geo(group.geo);
        const cached = entry && this._batchVAO(group.geo);
        if (!cached) continue;
        if (!!group.mirrored !== frontCW) { gl.frontFace(group.mirrored ? gl.CW : gl.CCW); frontCW = !!group.mirrored; }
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
    const camPos = Array.isArray(cam?.pos) ? cam.pos : (Array.isArray(cam) ? cam : [0, 0, 0]);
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
    gl.polygonOffset(1.75, 3.0);
    const instDepth = state.batching !== false ? this._instDepthProgram() : null;
    const rawExt = num(state.shadowExtent, 40);
    const ext = clamp(rawExt > 0 ? rawExt : 40, 1, 1000);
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
    this._um4(prog, 'uShadowVP', this.shadowVP);
    this._um4(prog, 'uShadowVP1', this.shadowVP1 || this.shadowVP);
    this._um4(prog, 'uShadowVP2', this.shadowVP2 || this.shadowVP);
    this._ui(prog, 'uCascadeCount', this._cascadeCount || 1);
    this._u3(prog, 'uCascadeSplits', this._cascadeSplits || [40, 80, 120]);
    this._u1(prog, 'uShadowTexel', 1 / (this._shadowSize || 1024));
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
        key, irradiance, prefilter, brdf,
        maxLod: Math.max(0, levels.length - 1),
      };
      return this._ibl;
    } catch (err) {
      console.warn(`Four.js: IBL build failed — ${err?.message || err}`);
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
    this._u1(prog, 'uTexEnabled', tex ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE2);
    const nmap = this._texture(mat.normalMap);
    this._u1(prog, 'uNormalEnabled', nmap ? 1 : 0);
    this._u1(prog, 'uNormalScale', num(mat.normalScale, 1, 0, 8));
    gl.bindTexture(gl.TEXTURE_2D, nmap);
    gl.activeTexture(gl.TEXTURE4);
    const mr = this._texture(this._metalRoughMap(mat));
    this._ui(prog, 'uMetalRoughMap', 4);
    this._u1(prog, 'uMetalRoughEnabled', mr ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, mr);
    gl.activeTexture(gl.TEXTURE9);
    const roughMap = mr ? null : this._texture(mat.roughnessMap);
    this._ui(prog, 'uRoughnessMap', 9);
    this._u1(prog, 'uRoughnessMapEnabled', roughMap ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, roughMap);
    gl.activeTexture(gl.TEXTURE10);
    const metalMap = mr ? null : this._texture(mat.metallicMap);
    this._ui(prog, 'uMetallicMap', 10);
    this._u1(prog, 'uMetallicMapEnabled', metalMap ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, metalMap);
    const mask = mat.alphaMode === 'MASK' || mat.alphaMode === 'mask';
    this._u1(prog, 'uAlphaMask', mask ? 1 : 0);
    this._u1(prog, 'uAlphaCutoff', num(mat.alphaCutoff, 0.5, 0, 1));
    gl.activeTexture(gl.TEXTURE5);
    const em = this._texture(mat.emissiveMap);
    this._ui(prog, 'uEmissiveMap', 5);
    this._u1(prog, 'uEmissiveMapEnabled', em ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, em);
    gl.activeTexture(gl.TEXTURE6);
    const ao = this._texture(mat.occlusionMap);
    this._ui(prog, 'uOcclusionMap', 6);
    this._u1(prog, 'uOcclusionEnabled', ao ? 1 : 0);
    this._u1(prog, 'uOcclusionStrength', num(mat.occlusionStrength, 1, 0, 1));
    gl.bindTexture(gl.TEXTURE_2D, ao);
  }

  // ---------- main ----------
  render(scene, cam, state = {}) {
    const gl = this.gl;
    if (!gl || this._lost || this._noGL) return;
    // Clear stale texture bindings from the previous frame's post pass — otherwise
    // rendering into rtScene while its own color/depth textures are still bound
    // forms a forbidden framebuffer feedback loop.
    for (let i = 0; i < 11; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0);
    const canvas = this.canvas;
    const W = canvas.width, H = canvas.height;
    if (W < 2 || H < 2) return;
    this.stats.drawCalls = 0; this.stats.tris = 0; this.stats.instances = 0; this.stats.lods = 0; this.stats.culled = 0;

    scene.evaluate();
    // Floor 0.15: engine DRS sheds to 0.18 under <5fps; a 0.25 clamp here
    // silently defeated that last step.
    const scale = clamp(num(state.resolutionScale, 1, 0.15, 1), 0.15, 1);
    // Cap targets at MAX_TEXTURE_SIZE: an 8192px canvas on a 4096-max GPU
    // otherwise makes every target incomplete and renders black forever;
    // capped targets present via the normal upscale blit.
    const maxTex = this._maxTex || 4096;
    const RW = Math.min(maxTex, Math.max(2, Math.floor(W * scale)));
    const RH = Math.min(maxTex, Math.max(2, Math.floor(H * scale)));
    // Only allocate targets for enabled passes; LDR intermediate only exists
    // for FXAA (otherwise composite goes straight to the canvas).
    this._ensureTargets(RW, RH, W, H, {
      bloom: !!state.bloom, ssao: !!state.ssao, ssr: !!state.ssr,
      // LDR intermediate for FXAA, and for the render-res composite +
      // blit upscale whenever dynamic resolution is below canvas size.
      ldr: !!state.fxaa || scale < 0.999,
      fxaa: !!state.fxaa && scale < 0.999,
      // Half-float scene target only above shed: at low scale bloom is
      // already shed and RGBA8 writes/reads are far cheaper on
      // software GPUs (HDR highlights clip, ACES still applies).
      hdr: scale > 0.62,
    });
    if (!this._targets) return;
    // No second unbind loop: _mkTex/_mkDepthTex unbind what they create,
    // and the loop at frame start already cleared last frame's bindings.
    const t = this._targets;

    const lights = this._collectLights(scene);
    const sun = this._sun(scene, lights);
    const giEvery = Math.max(1, Math.floor(num(state.giEvery, 4, 1, 1024)));
    if (state.gi !== false && (this._giFrame++ % giEvery === 0 || !scene._gi?.probes?.length)) scene.buildGI();

    if (state.shadows) {
      // Under dynamic-resolution shed the shadow map refreshes every
      // state.shadowEvery frames (engine sets 2 at low scale): casters
      // lag one frame, imperceptible next to the frame-rate it buys.
      // First frame / size change always renders (no valid map yet).
      const every = Math.max(1, Math.floor(state.shadowEvery) || 1);
      this._shadowFrame = (this._shadowFrame || 0) + 1;
      const wantCascades = Math.max(1, Math.min(3, Math.floor(state.shadowCascades || 1)));
      const rawSize = num(state.shadowSize, 1024);
      const maxTex = this._maxTex || 4096;
      let wantSize = Math.min(clamp(Math.floor(rawSize > 0 ? rawSize : 1024), 128, 4096), maxTex);
      if (wantSize * wantCascades > maxTex) wantSize = Math.max(128, Math.floor(maxTex / wantCascades));
      // A scale drop must resize the map on this frame. Waiting for
      // shadowEvery left a 2048 map alive after DRS had already shed.
      if (!this._shadowValid || every === 1 || this._shadowFrame % every === 0
        || wantSize !== this._shadowSize || wantCascades !== this._cascadeCount) {
        this._renderShadow(scene, state, sun, cam);
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene.fbo);
    // Normal attachment is only read by SSAO/SSR. When both are off, write
    // colour only (drawBuffers [0, NONE]) and skip the MRT bandwidth; the
    // frustum-culling / shading path is otherwise identical.
    const needNormal = !!(state.ssao || state.ssr);
    gl.drawBuffers(needNormal ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.viewport(0, 0, RW, RH);
    const bg = scene.background;
    gl.clearColor(Number.isFinite(bg?.[0]) ? bg[0] : 0.05,
      Number.isFinite(bg?.[1]) ? bg[1] : 0.06,
      Number.isFinite(bg?.[2]) ? bg[2] : 0.08, 1);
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
    // Particles/lines write colour only — never touch the normal attachment.
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    this._drawParticles(scene, cam, state);
    this._drawLines(state.lines, cam);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this._post(scene, cam, sun, state, t, RW, RH, W, H, scale);
    if (state.paceFrames) {
      // Software rasterizer + DRS shed: wait for this frame to finish
      // instead of queueing bursts the GPU process drains seconds
      // later (which stalls timers/input and makes frame times — and
      // therefore DRS decisions — meaningless). Fence wait, bounded.
      // fenceSync signals early on SwiftShader (commands queued, not
      // done); a 1px readback is the reliable drain. Software+shed only.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = this._pacePx ??= new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
  }

  _drawSky(scene, cam, sun, state, W, H) {
    if (!this.pSky) this.pSky = this._compile(VS_SKY, FS_SKY, 'sky');
    if (!this.pSky || state.sky === false) return;
    const gl = this.gl;
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pSky);
    this._um4(this.pSky, 'uInvVP', this._invVP || m4.invert(M4(), m4.mul(M4(), cam.proj, cam.view)));
    this._u3c(this.pSky, 'uSkyTop', scene.sky?.top);
    this._u3c(this.pSky, 'uSkyBot', scene.sky?.bottom);
    this._u3c(this.pSky, 'uSunColor', sun.color);
    this._u3(this.pSky, 'uSunDir', sun.dir);
    this._u1(this.pSky, 'uSunI', sun.intensity);
    this._u1(this.pSky, 'uStars', num(scene.sky?.stars, 0, 0, 100));
    this._u1(this.pSky, 'uTime', shaderTime(state.time));
    this._u1(this.pSky, 'uSkyQuality', (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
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
    const opaque = [], transparent = [], batchMap = new Map();
    // Per-frame memos: repeated materials/geometries (the batching case)
    // resolve their key/canonical form once, not per entity. Material
    // fields are read fresh next frame, so in-place edits still land.
    const matKeyMemo = new Map();
    const canonMemo = new Map();
    // Instanced programs: under dynamic-resolution shed, simple
    // materials batch through the lean legacy program (same shading
    // model when extended fields are at defaults, far cheaper
    // vertex+fragment; its mat3 normals can skew under non-uniform
    // scale, so at high resolution the full-PBR twin — exact
    // inverse-transpose normals — handles every batch). Extended /
    // textured / procedural materials always use the full twin.
    const shed = (state.resolutionScale ?? 1) <= 0.62;
    const instLegacyProg = state.batching !== false && shed ? this.pInst : null;
    // Full twin compiles lazily on first batch that needs it — under
    // shed with simple materials it may never compile at all.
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
      if (mat.transparent && mat.opacity < 0.999) { transparent.push(e); continue; }
      // Auto-batch repeated geometry+material. Skinned rigs never batch:
      // the instanced shader has no bones and instance matrices occupy the
      // same attribute slots (3+) as skin indices/weights. Transparent
      // entities stay per-entity above (draw order is observable there).
      const skinnedRig = hasSkin(g) && !!this._rigOf(e);
      let matKey = null, batchProg = null, batchFull = false;
      if (!skinnedRig && (instLegacyProg || state.batching !== false)) {
        let memo = matKeyMemo.get(mat);
        if (!memo) { memo = [undefined, undefined]; matKeyMemo.set(mat, memo); }
        if (instLegacyProg) {
          if (memo[0] === undefined) memo[0] = this._materialBatchKey(mat, false);
          matKey = memo[0];
          if (matKey !== null) batchProg = instLegacyProg;
        }
        if (matKey === null && getInstFull()) {
          if (memo[1] === undefined) memo[1] = this._materialBatchKey(mat, true);
          matKey = memo[1];
          if (matKey !== null) { batchProg = instFullProg; batchFull = true; }
        }
      }
      if (matKey !== null) {
        // LOD pick first (same as the per-entity path), then canonical
        // geometry, so scaled copies of one shape share a batch and
        // triangle counts match the unbatched renderer.
        const lodGeo = this._lodGeo(e, g, camPos, state);
        let canon = canonMemo.get(lodGeo);
        if (!canon) { canon = this._canonical(lodGeo); canonMemo.set(lodGeo, canon); }
        const d2 = shed
          ? (e.world[12] - camPos[0]) ** 2 + (e.world[13] - camPos[1]) ** 2 + (e.world[14] - camPos[2]) ** 2
          : 0;
        // Mirrored instances flip winding and need frontFace(CW); one
        // instanced draw has one frontFace state, so split the batch.
        // (Canonical local matrices have positive scale ratios, so the
        // world determinant sign is the instance determinant sign.)
        const mirrored = isMirrored(e.world);
        const key = canon.key + '|' + (batchFull ? 'F' : 'L') + matKey + (mirrored ? '|m' : '');
        let batch = batchMap.get(key);
        if (!batch) { batch = { geo: canon.geo, mat, items: [], mirrored, prog: batchProg, full: batchFull }; batchMap.set(key, batch); }
        batch.items.push({ e, local: canon.local, color: mat.color, lod: lodGeo !== g, d2 });
      } else opaque.push(e);
    }
    // A batch of one saves no draw call; route it through the regular
    // per-entity path (exact original shading, no instance upload).
    for (const [key, batch] of batchMap) {
      if (batch.items.length < 2) {
        if (batch.items[0].lod) this.stats.lods--; // drawEntity re-picks it
        opaque.push(batch.items[0].e);
        batchMap.delete(key);
      }
    }

    const progFull = this._meshIsFallback ? this.pFallback : this.pMesh;
    const envSource = scene.environment || null;
    const ibl = envSource ? this._ensureIBL(scene) : null;
    const envTexture = ibl?.prefilter || (envSource ? this._texture(envSource) : null);
    const envImage = envSource?.image || envSource?.pixels;
    const envMaxLod = ibl ? ibl.maxLod : (envImage
      ? Math.floor(Math.log2(Math.max(1, envImage.width || envImage.videoWidth || 1, envImage.height || envImage.videoHeight || 1)))
      : 0);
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
    const setupDone = new Set();
    const useProg = (prog, kind) => {
      if (prog !== currentProg) { gl.useProgram(prog); currentProg = prog; }
      if (setupDone.has(prog)) return;
      setupDone.add(prog);
      this._um4(prog, 'uView', cam.view);
      this._um4(prog, 'uProj', cam.proj);
      if (kind === 'fallback') {
        this._u3(prog, 'uSunDir', sun.dir);
        this._u3c(prog, 'uSunColor', sun.color);
        this._u1(prog, 'uSunIntensity', sun.intensity);
        this._u3c(prog, 'uSkyCol', scene.sky?.top);
        this._u3c(prog, 'uGroundCol', scene.sky?.bottom);
        return;
      }
      this._u3(prog, 'uCamPos', camPos);
      this._u1(prog, 'uShadowEnabled', state.shadows ? 1 : 0);
      this._ui(prog, 'uShadowMap', 0);
      this._ui(prog, 'uEnvironment', 3);
      this._u1(prog, 'uEnvironmentEnabled', envTexture ? 1 : 0);
      this._u1(prog, 'uEnvironmentIntensity', envIntensity);
      this._u1(prog, 'uEnvironmentMaxLod', envMaxLod);
      this._ui(prog, 'uIrradiance', 7);
      this._ui(prog, 'uBrdfLUT', 8);
      this._u1(prog, 'uIBLEnabled', ibl ? 1 : 0);
      if (kind === 'full') { this._ui(prog, 'uTex', 1); this._ui(prog, 'uNormalMap', 2); }
      this._uploadShadowUniforms(prog);
      this._u1(prog, 'uShadowQuality', (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
      this._u1(prog, 'uShadeQuality', (state.resolutionScale ?? 1) <= 0.45 ? 1 : 0);
      this._u1(prog, 'uTime', shaderTime(state.time));
      this._setLightUniforms(prog, scene, sun, lights.points, state, lights.ambient);
      if (state.shadows) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      }
    };

    // Tracked GL state for this mesh pass: only touch what actually changes.
    let boundTex = undefined, boundNmap = undefined, cullOff = false, frontCW = false;
    const nmScratch = this._nmScratch ??= new Float32Array(9);
    const tintScratch = this._tintScratch ??= [0, 0, 0];
    const drawEntity = (e) => {
      const mesh = e.mesh, mat = mesh.material || {};
      let g = this._lodGeo(e, mesh.geo, camPos, state);
      if (mat.flat) g = this._flatGeo(g); // face normals, not smooth
      const worldSpaceSkin = hasSkin(g) && this._rigOf(e)?.gltfWorldSpace === true;
      const entry = this._geo(g);
      if (!entry) return;
      // Culling: double-sided materials disable it; mirrored entities
      // flip winding, so frontFace(CW) keeps back faces culled.
      const wantCullOff = isDoubleSided(mat);
      if (wantCullOff !== cullOff) {
        if (wantCullOff) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        cullOff = wantCullOff;
      }
      const mirrored = worldSpaceSkin ? false : isMirrored(e.world);
      if (mirrored !== frontCW) { gl.frontFace(mirrored ? gl.CW : gl.CCW); frontCW = mirrored; }
      // userData.tint multiplies base colour (same as the batched path,
      // so a singleton batch routed here does not lose its tint).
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
      // Simple unskinned materials take the lean FS_FAST program;
      // everything else (skinned, textured, procedural, extended) the
      // full PBR program. Compiled lazily on first simple entity.
      if (!fastResolved && !this._meshIsFallback) { fastResolved = true; progFast = this._fastProgram(); }
      const useFast = !!progFast && !(hasSkin(g) && this._rigOf(e)) && this._isSimpleMaterial(mat);
      const prog = useFast ? progFast : progFull;
      if (!this._meshIsFallback) {
        useProg(prog, useFast ? 'fast' : 'full');
        this._um4(prog, 'uModel', worldSpaceSkin ? IDENTITY_MAT4 : e.world);
        if (!useFast) this._setSkin(prog, e, g);
        if (worldSpaceSkin) nmScratch.set(IDENTITY_MAT3);
        else normalMatrix(e.world, nmScratch);
        this._um3(prog, 'uNormalMat', nmScratch);
        this._u3(prog, 'uMatColor', matColor);
        this._u1(prog, 'uMetallic', num(mat.metallic, 0, 0, 1));
        this._u1(prog, 'uRoughness', num(mat.roughness, 0.55, 0.02, 1));
        this._u3(prog, 'uEmissive', mat.emissive || [0, 0, 0]);
        this._u1(prog, 'uEmissiveI', num(mat.emissiveIntensity, 1, 0, 64));
        if (useFast) {
          this._u1(prog, 'uOpacity', num(mat.opacity, 1, 0, 1));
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
        useProg(prog, 'fallback');
        this._um4(prog, 'uModel', worldSpaceSkin ? IDENTITY_MAT4 : e.world);
        this._setSkin(prog, e, g);
        this._u3(prog, 'uMatColor', matColor);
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
      // _drawBatches leaves an instanced program bound, so this pass's
      // currentProg tracker is stale: without the reset, a transparent
      // entity whose program matches the last opaque program skips the
      // rebind and uploads its uniform locations into the instanced
      // program (INVALID_OPERATION flood + wrong-shader draw).
      currentProg = null;
      // Same staleness for texture units 1/2: batches bind their own
      // maps there, so the tracked bindings no longer describe GL state.
      boundTex = undefined; boundNmap = undefined;
      cullOff = false; frontCW = false; // _drawBatches restores both
    }

    if (transparent.length) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      cullOff = true; // drawEntity decides per material side from here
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
    const envMaxLod = ibl ? ibl.maxLod : (envImage
      ? Math.floor(Math.log2(Math.max(1, envImage.width || envImage.videoWidth || 1, envImage.height || envImage.videoHeight || 1)))
      : 0);
    const envIntensity = num(scene.environmentIntensity, 1, 0, 16);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, envTexture);
    if (ibl) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, ibl.irradiance);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, ibl.brdf);
    }
    // Batches carry their own program (lean legacy for simple materials,
    // full-PBR twin for extended ones); shared uniforms upload once per
    // program per frame.
    let currentProg = null;
    const setupDone = new Set();
    const useProg = (prog, full) => {
      if (prog !== currentProg) { gl.useProgram(prog); currentProg = prog; }
      if (setupDone.has(prog)) return;
      setupDone.add(prog);
      this._um4(prog, 'uView', cam.view);
      this._um4(prog, 'uProj', cam.proj);
      this._u3(prog, 'uCamPos', cam.pos);
      this._u1(prog, 'uShadowEnabled', state.shadows ? 1 : 0);
      this._uploadShadowUniforms(prog);
      this._u1(prog, 'uShadowQuality', (state.resolutionScale ?? 1) <= 0.62 ? 1 : 0);
      this._u1(prog, 'uShadeQuality', (state.resolutionScale ?? 1) <= 0.45 ? 1 : 0);
      this._ui(prog, 'uShadowMap', 0);
      this._ui(prog, 'uEnvironment', 3);
      this._ui(prog, 'uIrradiance', 7);
      this._ui(prog, 'uBrdfLUT', 8);
      this._u1(prog, 'uEnvironmentEnabled', envTexture ? 1 : 0);
      this._u1(prog, 'uEnvironmentIntensity', envIntensity);
      this._u1(prog, 'uEnvironmentMaxLod', envMaxLod);
      this._u1(prog, 'uIBLEnabled', ibl ? 1 : 0);
      if (full) {
        this._ui(prog, 'uTex', 1);
        this._ui(prog, 'uNormalMap', 2);
        this._u1(prog, 'uTime', shaderTime(state.time));
      }
      if (state.shadows) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); }
      this._setLightUniforms(prog, scene, sun, lights.points, state, lights.ambient);
    };

    // Start from a known cull state (the per-entity pass may have left
    // culling disabled / frontFace flipped) and restore it at the end.
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);
    let cullOff = false, frontCW = false;
    for (const batch of batchMap.values()) {
      const items = batch.items;
      if (!items.length) continue;
      // Front-to-back under shed: early depth rejection then skips
      // shading occluded fragments (opaque, so order is invisible).
      if ((state.resolutionScale ?? 1) <= 0.62 && items.length > 64) {
        items.sort((a, b) => a.d2 - b.d2);
      }
      const mat = batch.mat;
      // Flat batches draw the face-normal variant of the representative
      // geometry; instance matrices (world * canonical local) transform
      // its face normals correctly via the shader's inverse-transpose.
      const geo = mat.flat ? this._flatGeo(batch.geo) : batch.geo;
      const entry = this._geo(geo);
      const cached = entry && this._batchVAO(geo);
      if (!cached) continue;
      const prog = batch.prog, full = batch.full;
      if (!prog) continue;
      useProg(prog, full);
      this._u1(prog, 'uMetallic', num(mat.metallic, 0, 0, 1));
      this._u1(prog, 'uRoughness', num(mat.roughness, 0.55, 0.02, 1));
      this._u3(prog, 'uEmissive', mat.emissive || [0, 0, 0]);
      this._u1(prog, 'uEmissiveI', num(mat.emissiveIntensity, 1, 0, 64));
      this._uploadProcedural(prog, mat);
      if (full) {
        this._uploadExtendedMaterial(prog, mat);
        this._bindMaterialMaps(prog, mat);
      }
      const wantCullOff = isDoubleSided(mat);
      if (wantCullOff !== cullOff) {
        if (wantCullOff) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        cullOff = wantCullOff;
      }
      const mirrored = !!batch.mirrored;
      if (mirrored !== frontCW) { gl.frontFace(mirrored ? gl.CW : gl.CCW); frontCW = mirrored; }
      const { matrices, colors } = this._fillInstances(items, mat);
      gl.bindVertexArray(cached.vao);
      this._uploadInstances(cached, matrices, colors);
      gl.drawElementsInstanced(gl.TRIANGLES, entry.count, this._indexType(geo), 0, items.length);
      this.stats.drawCalls++;
      this.stats.instances += items.length;
      this.stats.tris += (entry.count / 3) * items.length;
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
    // Prune GPU buffers of systems removed from the scene (only when the
    // cache outgrows the live list, so steady state costs one compare).
    if (this.partCache.size > systems.length) {
      const live = new Set(systems);
      for (const sys of [...this.partCache.keys()]) {
        if (!live.has(sys)) this.releaseParticles(sys);
      }
    }
    if (!systems.some((sys) => sys.alive)) { this.stats.particles = 0; return; }
    if (!this.pPart) this.pPart = this._compile(VS_PART, FS_PART, 'particles');
    if (!this.pPart) return;
    let total = 0;
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    // Program + camera uniforms are shared by every system; set once.
    gl.useProgram(this.pPart);
    this._um4(this.pPart, 'uView', cam.view);
    this._um4(this.pPart, 'uProj', cam.proj);
    this._u3(this.pPart, 'uRight', [cam.view[0], cam.view[4], cam.view[8]]);
    this._u3(this.pPart, 'uUp', [cam.view[1], cam.view[5], cam.view[9]]);
    let blendMode = null;
    for (const sys of systems) {
      if (!sys.alive) continue;
      // Honor ParticleSystem.blend. The particle shader outputs
      // premultiplied colour (rgb * alpha, alpha), so:
      //   additive (default): ONE, ONE
      //   alpha / normal:     ONE, ONE_MINUS_SRC_ALPHA
      // (SRC_ALPHA would apply alpha twice and wash the particles out.)
      const mode = (sys.blend === 'alpha' || sys.blend === 'normal') ? 'alpha' : 'additive';
      if (mode !== blendMode) {
        if (mode === 'alpha') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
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
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 12); gl.vertexAttribDivisor(2, 1);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28); gl.vertexAttribDivisor(3, 1);
        gl.bindVertexArray(null);
        e = { vao, buf, cap: sys.data.length };
        this.partCache.set(sys, e);
      }
      gl.bindVertexArray(e.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
      // Grow-only capacity + bufferSubData: no per-frame reallocation.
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
    if (!this.pLines) this.pLines = this._compile(VS_LINES, FS_LINES, 'lines');
    if (!this.pLines) return;
    const gl = this.gl;
    const verts = flat.length / 10;
    if (!this._lineVAO) {
      this._lineVAO = gl.createVertexArray();
      this._lineBuf = gl.createBuffer();
      gl.bindVertexArray(this._lineVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._lineBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 12);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this._lineBuf);
    const bytes = flat.length * 4;
    if (bytes > this._lineCap) { gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW); this._lineCap = bytes; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, flat);
    gl.useProgram(this.pLines);
    this._um4(this.pLines, 'uView', cam.view);
    this._um4(this.pLines, 'uProj', cam.proj);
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
    // Post quads need no depth/blend/cull — set once for the whole chain
    // instead of toggling per pass. Disabled passes below are skipped
    // outright: no draw, and their targets were never allocated.
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    if (!this.pComposite) {
      // Composite shader failed at startup: present the scene target as-is
      // rather than throwing every frame (was: useProgram(null) crash path).
      try {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.scene.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, RW, RH, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      } catch { /* nothing presentable; leave the canvas as-is */ }
      gl.depthMask(true);
      return;
    }
    const quad = () => {
      gl.bindVertexArray(this._postVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.stats.drawCalls++; // post passes count as draw calls, honestly
    };

    // bloom
    let bloomTex = null;
    if (state.bloom && this.pBright && this.pBlur && t.bloomA && t.bloomB) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.bloomA.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.bloomA.w, t.bloomA.h);
      gl.useProgram(this.pBright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.tex);
      this._ui(this.pBright, 'uTex', 0);
      this._u1(this.pBright, 'uThreshold', state.bloomThreshold ?? 0.75);
      quad();
      const blur = (src, dst, dx, dy) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        gl.useProgram(this.pBlur);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src.tex);
        this._ui(this.pBlur, 'uTex', 0);
        this._u2(this.pBlur, 'uDir', [dx / src.w, dy / src.h]);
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

    // SSAO
    let ssaoTex = null;
    if (state.ssao) {
      if (!this.pSSAO) this.pSSAO = this._compile(VS_POST, FS_SSAO, 'ssao');
      if (!this.pSSAOBlur) this.pSSAOBlur = this._compile(VS_POST, FS_SSAO_BLUR, 'ssao-blur');
    }
    if (state.ssao && this.pSSAO && this.pSSAOBlur && t.ssao && t.ssaoB && t.scene.normal) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssao.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.ssao.w, t.ssao.h);
      gl.useProgram(this.pSSAO);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.depth);
      this._ui(this.pSSAO, 'uDepth', 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.normal);
      this._ui(this.pSSAO, 'uNormal', 1);
      this._um4(this.pSSAO, 'uInvProj', this._invProj || m4.invert(M4(), cam.proj));
      this._u2(this.pSSAO, 'uTexel', [1 / t.ssao.w, 1 / t.ssao.h]);
      this._u1(this.pSSAO, 'uRadius', state.ssaoRadius ?? 1.4);
      // Kernel is constant per program — upload once, not every frame.
      if (!this._kernelUploaded?.has(this.pSSAO)) {
        const kernel = this._ssaoKernel || (this._ssaoKernel = makeSSAOKernel());
        const kl = this._loc(this.pSSAO, 'uKernel[0]');
        if (kl) gl.uniform3fv(kl, kernel);
        (this._kernelUploaded ??= new Set()).add(this.pSSAO);
      }
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssaoB.fbo);
      gl.viewport(0, 0, t.ssaoB.w, t.ssaoB.h);
      gl.useProgram(this.pSSAOBlur);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ssao.tex);
      this._ui(this.pSSAOBlur, 'uTex', 0);
      this._u2(this.pSSAOBlur, 'uTexel', [1 / t.ssaoB.w, 1 / t.ssaoB.h]);
      quad();
      ssaoTex = t.ssaoB.tex;
    }

    // SSR
    let ssrTex = null;
    if (state.ssr && !this.pSSR) this.pSSR = this._compile(VS_POST, FS_SSR, 'ssr');
    if (state.ssr && this.pSSR && t.ssr && t.scene.normal) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ssr.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, t.ssr.w, t.ssr.h);
      gl.useProgram(this.pSSR);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.tex);
      this._ui(this.pSSR, 'uScene', 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.depth);
      this._ui(this.pSSR, 'uDepth', 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t.scene.normal);
      this._ui(this.pSSR, 'uNormal', 2);
      this._um4(this.pSSR, 'uProj', cam.proj);
      this._um4(this.pSSR, 'uInvProj', this._invProj || m4.invert(M4(), cam.proj));
      this._u3(this.pSSR, 'uCamPos', cam.pos);
      this._u1(this.pSSR, 'uMaxDist', state.ssrDistance ?? 22);
      this._u1(this.pSSR, 'uTime', shaderTime(state.time));
      quad();
      ssrTex = t.ssr.tex;
    }

    // composite (HDR -> LDR with ACES) at render resolution. At scale 1
    // with FXAA off it renders straight to the canvas (no intermediate);
    // otherwise into the render-res LDR target, and the present step
    // upscales with one bilinear blit. Running composite+FXAA at canvas
    // resolution under dynamic resolution cost more than the scene.
    if (state.fxaa && !this.pFXAA) this.pFXAA = this._compile(VS_POST, FS_FXAA, 'fxaa');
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
    bind(0, t.scene.tex, 'uScene');
    bind(1, t.scene.depth, 'uDepth');
    bind(2, bloomTex || t.scene.tex, 'uBloom');
    bind(3, ssaoTex || t.scene.tex, 'uSSAO');
    bind(4, ssrTex || t.scene.tex, 'uSSR');
    const vp = m4.mul(M4(), cam.proj, cam.view);
    const invVP = m4.invert(M4(), vp);
    this._invVP = invVP;
    this._um4(this.pComposite, 'uInvVP', invVP);
    this._u3(this.pComposite, 'uCamPos', cam.pos);
    this._u3(this.pComposite, 'uSunDir', sun.dir);
    this._u3c(this.pComposite, 'uSunColor', sun.color);
    this._u3c(this.pComposite, 'uFogColor', scene.fog?.color);
    this._u1(this.pComposite, 'uFogDensity', num(scene.fog?.density, 0.006, 0, 1) * num(state.fogScale, 1, 0, 100));
    // Gate on the pass output existing, not just the toggle: if a post
    // shader failed to compile, its strength must be 0 or the fallback
    // scene texture bound above would be added back into the image.
    this._u1(this.pComposite, 'uBloomStrength', bloomTex ? num(state.bloomStrength, 0.85, 0, 4) : 0);
    this._u1(this.pComposite, 'uSSAOStrength', ssaoTex ? num(state.ssaoStrength, 0.7, 0, 1) : 0);
    this._u1(this.pComposite, 'uSSRStrength', ssrTex ? num(state.ssrStrength, 0.5, 0, 2) : 0);
    this._u1(this.pComposite, 'uVolumetric', state.volumetric ? num(state.volumetricStrength, 1, 0, 2) : 0);
    this._u1(this.pComposite, 'uVignette', num(state.vignette, 0.28, 0, 1));
    this._u1(this.pComposite, 'uGrain', num(state.grain, 0.015, 0, 0.2));
    this._u1(this.pComposite, 'uChromatic', num(state.chromatic, 0, 0, 0.02));
    this._u1(this.pComposite, 'uExposure', num(state.exposure, 1.0, 0.1, 4));
    this._u1(this.pComposite, 'uSaturation', num(state.saturation, 1.1, 0, 2));
    this._u1(this.pComposite, 'uContrast', num(state.contrast, 0.32, 0, 1));
    this._u1(this.pComposite, 'uTemperature', num(state.temperature, 0, -1, 1));
    this._u1(this.pComposite, 'uTime', shaderTime(state.time));
    this._u1(this.pComposite, 'uCompositeQuality', scale <= 0.62 ? 1 : 0);
    quad();

    // FXAA / present. Scale 1: FXAA straight to canvas (unchanged).
    // Scale < 1: FXAA at render resolution into its target, then a
    // bilinear blit upscale presents — FXAA per canvas pixel would
    // defeat dynamic resolution entirely.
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
      this._ui(this.pFXAA, 'uTex', 0);
      this._u2(this.pFXAA, 'uTexel', [1 / RW, 1 / RH]);
      quad();
      blitPresent(t.fxaa);
    } else if (useFxaa) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(this.pFXAA);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ldr.tex);
      this._ui(this.pFXAA, 'uTex', 0);
      this._u2(this.pFXAA, 'uTexel', [1 / W, 1 / H]);
      quad();
    } else if (toLdr) {
      blitPresent(t.ldr);
    }
    gl.bindVertexArray(null);
    gl.depthMask(true);
  }

  dispose() {
    // Listeners go first and unconditionally: a disposed renderer must
    // never resurrect on a later context-restored event, even when GL
    // was unavailable at construction. Safe to call more than once.
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    const gl = this.gl;
    this._lost = true;
    if (!gl) return;
    for (const e of this.vaoCache.values()) { gl.deleteVertexArray(e.vao); for (const b of e.bufs) gl.deleteBuffer(b); }
    for (const e of this.texCache.values()) gl.deleteTexture(e.tex);
    for (const e of this.batchCache.values()) {
      gl.deleteVertexArray(e.vao);
      if (e.depthVao) gl.deleteVertexArray(e.depthVao);
      gl.deleteBuffer(e.buf); gl.deleteBuffer(e.cbuf);
    }
    for (const e of this.partCache.values()) { gl.deleteVertexArray(e.vao); gl.deleteBuffer(e.buf); }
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
    this.vaoCache.clear(); this.texCache.clear(); this.batchCache.clear(); this.partCache.clear();
    this._targets = null; this._targetKey = null;
    this.shadowTex = null; this.shadowFbo = null;
    this._postVAO = null; this._corners = null;
    this._lineVAO = null; this._lineBuf = null; this._lineCap = 0;
    this.pMesh = this.pFallback = this.pFast = this.pInst = this.pInstFull = null;
    this.pDepth = this.pInstDepth = this.pPart = this.pSky = this.pLines = null;
    this.pBright = this.pBlur = this.pSSAO = this.pSSAOBlur = null;
    this.pSSR = this.pComposite = this.pFXAA = null;
  }
}

function vnorm(v) {
  const x = Number.isFinite(v?.[0]) ? v[0] : 0;
  const y = Number.isFinite(v?.[1]) ? v[1] : 0;
  const z = Number.isFinite(v?.[2]) ? v[2] : 0;
  const l = Math.hypot(x, y, z);
  // Zero/non-finite sun direction: normalize() in GLSL is undefined there
  // and the shadow camera collapses onto its centre. Fall back to the
  // default sun direction instead of uploading a zero vector.
  if (!(l > 1e-6) || !Number.isFinite(l)) return vnorm([-0.45, 0.85, 0.3]);
  return [x / l, y / l, z / l];
}

function normalMatrix(m, out) {
  // upper-left 3x3 inverse-transpose for uniform scaling
  const a = m[0], b = m[1], c = m[2];
  const d = m[4], e = m[5], f = m[6];
  const g = m[8], h = m[9], i = m[10];
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  let det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-9) det = 1;
  const id = 1 / det;
  out[0] = A * id; out[1] = (c * h - b * i) * id; out[2] = (b * f - c * e) * id;
  out[3] = B * id; out[4] = (a * i - c * g) * id; out[5] = (c * d - a * f) * id;
  out[6] = C * id; out[7] = (b * g - a * h) * id; out[8] = (a * e - b * d) * id;
  return out;
}

function makeSSAOKernel() {
  const k = new Float32Array(16 * 3);
  for (let i = 0; i < 16; i++) {
    let x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random();
    const l = Math.hypot(x, y, z) || 1;
    x /= l; y /= l; z /= l;
    const scale = i < 4 ? 0.15 : 0.35 + Math.random() * 0.65;
    k[i * 3] = x * scale; k[i * 3 + 1] = y * scale; k[i * 3 + 2] = z * scale;
  }
  return k;
}
