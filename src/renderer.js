// Four.js — WebGL2 renderer.
// Forward+ PBR with Lumen-style probe GI, Nanite-style LOD + auto-batching,
// ACES filmic pipeline, SSR / SSAO / volumetric fog / HDR bloom, GPU context
// loss recovery, shader-failure fallback and dynamic resolution.

import { m4, M4, num, clamp, frustumPlanes, aabbInFrustum, colorToRGB } from './math.js';
import {
  VS_MESH, VS_MESH_BASIC, FS_MESH, VS_INST, FS_INST, VS_DEPTH, FS_DEPTH, VS_PART, FS_PART,
  VS_SKY, FS_SKY, VS_POST, FS_BRIGHT, FS_BLUR, FS_SSAO, FS_SSAO_BLUR, FS_SSR,
  FS_COMPOSITE, FS_FXAA, FS_FALLBACK, VS_LINES, FS_LINES,
} from './shaders.js';
import { buildLods, pickLod, hasSkin, MAX_SKIN_BONES } from './geometry.js';

const MAX_LIGHTS = 8;
const MAX_PROBES = 8;
let GEO_ID = 1;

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
    const gl = this.canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: true, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    });
    if (!gl) {
      this._noGL = true;
      this._lost = true;
      console.warn('Four.js: WebGL2 is not available in this browser. Four.js needs WebGL2 — try Chrome, Edge, Firefox or Safari 15+.');
      return;
    }
    this._noGL = false;
    this.gl = gl;
    this._extFloat = !!gl.getExtension('EXT_color_buffer_float');
    this._extFloatLinear = !!gl.getExtension('OES_texture_float_linear');
    this.u = new Map();
    this.vaoCache = new Map();
    this.texCache = new Map();
    this.batchCache = new Map();
    this.partCache = new Map();
    this._postVAO = null;
    this._corners = null;
    this._lineVAO = null;
    this._lineBuf = null;
    this._lineCap = 0;
    this._tw = 0; this._th = 0; this._sw = 0; this._sh = 0;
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
  _u1(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniform1f(l, v); }
  _u2(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniform2f(l, v[0], v[1]); }
  _u3(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniform3f(l, v[0], v[1], v[2]); }
  _u4(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniform4f(l, v[0], v[1], v[2], v[3]); }
  _um4(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniformMatrix4fv(l, false, v); }
  _um3(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniformMatrix3fv(l, false, v); }
  _ui(prog, n, v) { const l = this._loc(prog, n); if (l) this.gl.uniform1i(l, v); }

  _initShadow() {
    const gl = this.gl;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFbo); }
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
    if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('Four.js: shadow framebuffer incomplete (0x' + st.toString(16) + ')');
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

  _ensureTargets(RW, RH, W, H) {
    if (this._targets && this._tw === RW && this._th === RH && this._sw === W && this._sh === H) return;
    if (this._targets) {
      for (const k of Object.keys(this._targets)) this._freeTarget(this._targets[k]);
    }
    const halfW = Math.max(2, RW >> 1), halfH = Math.max(2, RH >> 1);
    const scene = this._mkTarget(RW, RH, { hdr: true, depth: true, normal: true });
    if (!scene) {
      // EXT_color_buffer_float missing: retry as LDR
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
      ldr: this._mkTarget(W, H, {}),
    };
    this._tw = RW; this._th = RH; this._sw = W; this._sh = H;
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

  releaseGeo(g) {
    const e = this.vaoCache.get(g);
    if (!e) return;
    const gl = this.gl;
    gl.deleteVertexArray(e.vao);
    for (const b of e.bufs) gl.deleteBuffer(b);
    this.vaoCache.delete(g);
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
    if (!rig) { this._u1(prog, 'uSkinEnabled', 0); return false; }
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
    return true;
  }

  /** AABB for frustum culling, or null to skip culling. Animated rigs use
   *  rig.bounds (posed bounds, transformed by the entity world matrix); a
   *  skinned entity without bounds is never culled — its static bind-pose
   *  AABB would falsely cull limbs swung outside it. */
  _cullAABB(scene, e) {
    const rig = e.rig || e.mesh?.rig || null;
    const b = rig?.bounds;
    if (b && b.min && b.max
      && [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]].every(Number.isFinite)) {
      const out = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (let i = 0; i < 8; i++) {
        const pt = m4.transformPoint(e.world, [
          i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2],
        ]);
        for (let k = 0; k < 3; k++) {
          if (pt[k] < out[0][k]) out[0][k] = pt[k];
          if (pt[k] > out[1][k]) out[1][k] = pt[k];
        }
      }
      return out;
    }
    if (rig && hasSkin(e.mesh?.geo)) return null; // posed, no bounds: don't cull
    return scene.worldAABB(e);
  }

  _texture(tex) {
    if (!tex) return null;
    const gl = this.gl;
    let e = this.texCache.get(tex);
    if (e && e.version === tex.version && e.tex) return e.tex;
    if (!tex.ready || !tex.image) return null;
    if (e) { gl.deleteTexture(e.tex); }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.image);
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
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      if (e.light.type === 'sun') { if (!sun) sun = e; }
      else if (e.light.type === 'point' || e.light.type === 'spot') points.push(e);
      if (points.length >= MAX_LIGHTS && sun) break;
    }
    points.sort((a, b) => (b.light.intensity * (b.light.range || 1)) - (a.light.intensity * (a.light.range || 1)));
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
    this._u3(prog, 'uSunDir', sun.dir);
    this._u3(prog, 'uSunColor', sun.color);
    this._u1(prog, 'uSunIntensity', sun.intensity);
    const n = Math.min(points.length, MAX_LIGHTS);
    const pos = new Float32Array(MAX_LIGHTS * 3);
    const col = new Float32Array(MAX_LIGHTS * 3);
    const par = new Float32Array(MAX_LIGHTS * 2);
    for (let i = 0; i < n; i++) {
      const e = points[i];
      const p = m4.transformPoint(e.world, [0, 0, 0]);
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      const l = e.light;
      col[i * 3] = l.color[0]; col[i * 3 + 1] = l.color[1]; col[i * 3 + 2] = l.color[2];
      par[i * 2] = l.intensity;
      par[i * 2 + 1] = l.range;
    }
    let loc = this._loc(prog, 'uPointPos[0]'); if (loc) gl.uniform3fv(loc, pos);
    loc = this._loc(prog, 'uPointColor[0]'); if (loc) gl.uniform3fv(loc, col);
    loc = this._loc(prog, 'uPointParam[0]'); if (loc) gl.uniform2fv(loc, par);
    this._ui(prog, 'uNumPoints', n);
    const probes = scene._gi?.probes || [];
    const pn = Math.min(probes.length, MAX_PROBES);
    const pp = new Float32Array(MAX_PROBES * 3);
    const pc = new Float32Array(MAX_PROBES * 3);
    const pr = new Float32Array(MAX_PROBES);
    for (let i = 0; i < pn; i++) {
      pp[i * 3] = probes[i].pos[0]; pp[i * 3 + 1] = probes[i].pos[1]; pp[i * 3 + 2] = probes[i].pos[2];
      pc[i * 3] = probes[i].color[0]; pc[i * 3 + 1] = probes[i].color[1]; pc[i * 3 + 2] = probes[i].color[2];
      pr[i] = probes[i].radius;
    }
    loc = this._loc(prog, 'uProbePos[0]'); if (loc) gl.uniform3fv(loc, pp);
    loc = this._loc(prog, 'uProbeColor[0]'); if (loc) gl.uniform3fv(loc, pc);
    loc = this._loc(prog, 'uProbeRadius[0]'); if (loc) gl.uniform1fv(loc, pr);
    this._ui(prog, 'uNumProbes', state.gi === false ? 0 : pn);
    this._u1(prog, 'uGIStrength', state.giStrength ?? 0.85);
    let amb = [0, 0, 0];
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      if (e.light.type === 'ambient' || e.light.type === 'hemisphere') {
        amb[0] += e.light.color[0] * e.light.intensity * 0.3;
        amb[1] += e.light.color[1] * e.light.intensity * 0.3;
        amb[2] += e.light.color[2] * e.light.intensity * 0.3;
      }
    }
    this._u3(prog, 'uSkyCol', [scene.sky.top[0] + amb[0], scene.sky.top[1] + amb[1], scene.sky.top[2] + amb[2]]);
    this._u3(prog, 'uGroundCol', [scene.sky.bottom[0] + amb[0] * 0.6, scene.sky.bottom[1] + amb[1] * 0.6, scene.sky.bottom[2] + amb[2] * 0.6]);
  }

  // ---------- shadow ----------
  _renderShadow(scene, state, sun) {
    const gl = this.gl;
    if (!this.pDepth) return;
    const size = state.shadowSize || 1024;
    if (size !== this._shadowSize) { this._shadowSize = size; this._initShadow(); }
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
    this._um4(this.pDepth, 'uLightVP', this.shadowVP);
    const planes = frustumPlanes(this.shadowVP);
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.mesh?.geo) continue;
      if (e.mesh.material?.castShadow === false) continue;
      const aabb = this._cullAABB(scene, e);
      if (aabb && !aabbInFrustum(planes, aabb[0], aabb[1])) continue;
      this._um4(this.pDepth, 'uModel', e.world);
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
    // Clear stale texture bindings from the previous frame's post pass — otherwise
    // rendering into rtScene while its own color/depth textures are still bound
    // forms a forbidden framebuffer feedback loop.
    for (let i = 0; i < 6; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0);
    const canvas = this.canvas;
    const W = canvas.width, H = canvas.height;
    if (W < 2 || H < 2) return;
    this.stats.drawCalls = 0; this.stats.tris = 0; this.stats.instances = 0; this.stats.lods = 0; this.stats.culled = 0;

    scene.evaluate();
    const scale = clamp(num(state.resolutionScale, 1, 0.3, 1), 0.3, 1);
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
    if (!this.pSky) this.pSky = this._compile(VS_SKY, FS_SKY, 'sky');
    if (!this.pSky || state.sky === false) return;
    const gl = this.gl;
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pSky);
    this._um4(this.pSky, 'uInvVP', this._invVP || m4.invert(M4(), m4.mul(M4(), cam.proj, cam.view)));
    this._u3(this.pSky, 'uSkyTop', scene.sky.top);
    this._u3(this.pSky, 'uSkyBot', scene.sky.bottom);
    this._u3(this.pSky, 'uSunColor', sun.color);
    this._u3(this.pSky, 'uSunDir', sun.dir);
    this._u1(this.pSky, 'uSunI', sun.intensity);
    this._u1(this.pSky, 'uStars', scene.sky.stars || 0);
    this._u1(this.pSky, 'uTime', state.time || 0);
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
      // Auto-batch identical untextured materials. Skinned rigs never batch:
      // the instanced shader has no bones and instance matrices occupy the
      // same attribute slots (3+) as skin indices/weights.
      const skinnedRig = hasSkin(g) && !!this._rigOf(e);
      if (!skinnedRig && !mat.texEnabled && !mat.normalMap && state.batching !== false && this.pInst) {
        const key = `${g._id}|${mat.color?.join(',')}|${mat.metallic}|${mat.roughness}|${mat.emissive?.join(',')}|${mat.emissiveIntensity}|${mat.flat}`;
        let arr = batchMap.get(key);
        if (!arr) { arr = { geo: g, mat, items: [] }; batchMap.set(key, arr); }
        arr.items.push(e);
      } else opaque.push(e);
    }

    const prog = this._meshIsFallback ? this.pFallback : this.pMesh;
    gl.useProgram(prog);
    if (!this._meshIsFallback) {
      this._um4(prog, 'uView', cam.view);
      this._um4(prog, 'uProj', cam.proj);
      this._u3(prog, 'uCamPos', camPos);
      this._u1(prog, 'uShadowEnabled', state.shadows ? 1 : 0);
      this._ui(prog, 'uShadowMap', 0);
      this._um4(prog, 'uShadowVP', this.shadowVP);
      this._u1(prog, 'uShadowTexel', 1 / (this._shadowSize || 1024));
      this._u1(prog, 'uTime', state.time || 0);
      this._setLightUniforms(prog, scene, sun, lights.points, state);
      if (state.shadows) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      }
    } else {
      this._um4(prog, 'uView', cam.view);
      this._um4(prog, 'uProj', cam.proj);
      this._u3(prog, 'uSunDir', sun.dir);
      this._u3(prog, 'uSunColor', sun.color);
      this._u1(prog, 'uSunIntensity', sun.intensity);
      this._u3(prog, 'uSkyCol', scene.sky.top);
      this._u3(prog, 'uGroundCol', scene.sky.bottom);
    }

    const drawEntity = (e) => {
      const mesh = e.mesh, mat = mesh.material || {};
      let g = mesh.geo;
      const wantSkin = hasSkin(g) && !!this._rigOf(e);
      if (state.lod !== false && g.lods?.length && !(wantSkin && !g.lods.some(hasSkin))) {
        const radius = Math.max(g.aabb[1][0] - g.aabb[0][0], g.aabb[1][1] - g.aabb[0][1], g.aabb[1][2] - g.aabb[0][2]) * 0.5 * Math.max(e.scale[0], e.scale[1], e.scale[2]);
        const lod = pickLod(g, radius, Math.hypot(camPos[0] - e.world[12], camPos[1] - e.world[13], camPos[2] - e.world[14]));
        if (lod && !(wantSkin && !hasSkin(lod))) { g = lod; this.stats.lods++; }
      }
      const entry = this._geo(g);
      if (!entry) return;
      if (!this._meshIsFallback) {
        this._um4(prog, 'uModel', e.world);
        this._setSkin(prog, e, g);
        const nm = new Float32Array(9);
        normalMatrix(e.world, nm);
        this._um3(prog, 'uNormalMat', nm);
        this._u3(prog, 'uMatColor', mat.color || [0.8, 0.8, 0.8]);
        this._u1(prog, 'uMetallic', num(mat.metallic, 0, 0, 1));
        this._u1(prog, 'uRoughness', num(mat.roughness, 0.55, 0.02, 1));
        this._u3(prog, 'uEmissive', mat.emissive || [0, 0, 0]);
        this._u1(prog, 'uEmissiveI', num(mat.emissiveIntensity, 1, 0, 64));
        const tex = this._texture(mat.tex);
        this._u1(prog, 'uTexEnabled', tex ? 1 : 0);
        this._ui(prog, 'uTex', 1);
        if (tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); }
        const nmap = this._texture(mat.normalMap);
        this._u1(prog, 'uNormalEnabled', nmap ? 1 : 0);
        this._ui(prog, 'uNormalMap', 2);
        this._u1(prog, 'uNormalScale', num(mat.normalScale, 1, 0, 8));
        if (nmap) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, nmap); }
        if (mat.flat) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        gl.bindVertexArray(entry.vao);
        gl.drawElements(gl.TRIANGLES, entry.count, this._indexType(g), 0);
        gl.bindVertexArray(null);
        this.stats.drawCalls++;
        this.stats.tris += entry.count / 3;
        gl.activeTexture(gl.TEXTURE0);
      } else {
        this._um4(prog, 'uModel', e.world);
        this._setSkin(prog, e, g);
        this._u3(prog, 'uMatColor', mat.color || [0.8, 0.8, 0.8]);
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
    this._um4(this.pInst, 'uView', cam.view);
    this._um4(this.pInst, 'uProj', cam.proj);
    this._u3(this.pInst, 'uCamPos', cam.pos);
    this._u1(this.pInst, 'uShadowEnabled', state.shadows ? 1 : 0);
    this._um4(this.pInst, 'uShadowVP', this.shadowVP);
    this._u1(this.pInst, 'uShadowTexel', 1 / (this._shadowSize || 1024));
    this._ui(this.pInst, 'uShadowMap', 0);
    if (state.shadows) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); }
    this._setLightUniforms(this.pInst, scene, sun, lights.points, state);

    for (const batch of batchMap.values()) {
      const items = batch.items;
      if (!items.length) continue;
      const entry = this._geo(batch.geo);
      if (!entry) continue;
      const mat = batch.mat;
      this._u1(this.pInst, 'uMetallic', num(mat.metallic, 0, 0, 1));
      this._u1(this.pInst, 'uRoughness', num(mat.roughness, 0.55, 0.02, 1));
      this._u3(this.pInst, 'uEmissive', mat.emissive || [0, 0, 0]);
      this._u1(this.pInst, 'uEmissiveI', num(mat.emissiveIntensity, 1, 0, 64));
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
      this.stats.tris += (entry.count / 3) * items.length;
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  _drawParticles(scene, cam, state) {
    const gl = this.gl;
    if (!this.pPart) this.pPart = this._compile(VS_PART, FS_PART, 'particles');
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
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 12); gl.vertexAttribDivisor(2, 1);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28); gl.vertexAttribDivisor(3, 1);
        gl.bindVertexArray(null);
        e = { vao, buf };
        this.partCache.set(sys, e);
      }
      gl.useProgram(this.pPart);
      this._um4(this.pPart, 'uView', cam.view);
      this._um4(this.pPart, 'uProj', cam.proj);
      const right = [cam.view[0], cam.view[4], cam.view[8]];
      const up = [cam.view[1], cam.view[5], cam.view[9]];
      this._u3(this.pPart, 'uRight', right);
      this._u3(this.pPart, 'uUp', up);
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
  _post(scene, cam, sun, state, t, RW, RH, W, H) {
    const gl = this.gl;
    const quad = () => { gl.bindVertexArray(this._postVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); };

    // bloom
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
      blur(t.bloomA, t.bloomB, 1.5, 0);
      blur(t.bloomB, t.bloomA, 0, 1.5);
      bloomTex = t.bloomA.tex;
    }

    // SSAO
    let ssaoTex = null;
    if (state.ssao) {
      if (!this.pSSAO) this.pSSAO = this._compile(VS_POST, FS_SSAO, 'ssao');
      if (!this.pSSAOBlur) this.pSSAOBlur = this._compile(VS_POST, FS_SSAO_BLUR, 'ssao-blur');
    }
    if (state.ssao && this.pSSAO && this.pSSAOBlur) {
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
      const kernel = this._ssaoKernel || (this._ssaoKernel = makeSSAOKernel());
      const kl = this._loc(this.pSSAO, 'uKernel[0]');
      if (kl) gl.uniform3fv(kl, kernel);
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
    if (state.ssr && this.pSSR) {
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
      this._u1(this.pSSR, 'uTime', state.time || 0);
      quad();
      ssrTex = t.ssr.tex;
    }

    // composite (HDR -> LDR with ACES)
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.ldr.fbo);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.viewport(0, 0, W, H);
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
    this._u3(this.pComposite, 'uSunColor', sun.color);
    this._u3(this.pComposite, 'uFogColor', scene.fog.color);
    this._u1(this.pComposite, 'uFogDensity', num(scene.fog.density, 0.006, 0, 1) * (state.fogScale ?? 1));
    this._u1(this.pComposite, 'uBloomStrength', state.bloom ? num(state.bloomStrength, 0.85, 0, 4) : 0);
    this._u1(this.pComposite, 'uSSAOStrength', state.ssao ? num(state.ssaoStrength, 0.7, 0, 1) : 0);
    this._u1(this.pComposite, 'uSSRStrength', state.ssr ? num(state.ssrStrength, 0.5, 0, 2) : 0);
    this._u1(this.pComposite, 'uVolumetric', state.volumetric ? num(state.volumetricStrength, 1, 0, 2) : 0);
    this._u1(this.pComposite, 'uVignette', num(state.vignette, 0.28, 0, 1));
    this._u1(this.pComposite, 'uGrain', num(state.grain, 0.015, 0, 0.2));
    this._u1(this.pComposite, 'uChromatic', num(state.chromatic, 0, 0, 0.02));
    this._u1(this.pComposite, 'uExposure', num(state.exposure, 1.0, 0.1, 4));
    this._u1(this.pComposite, 'uTime', state.time || 0);
    quad();

    // FXAA / present
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    if (state.fxaa && !this.pFXAA) this.pFXAA = this._compile(VS_POST, FS_FXAA, 'fxaa');
    if (state.fxaa && this.pFXAA) {
      gl.useProgram(this.pFXAA);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.ldr.tex);
      this._ui(this.pFXAA, 'uTex', 0);
      this._u2(this.pFXAA, 'uTexel', [1 / W, 1 / H]);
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
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    for (const e of this.vaoCache.values()) { gl.deleteVertexArray(e.vao); for (const b of e.bufs) gl.deleteBuffer(b); }
    for (const e of this.texCache.values()) gl.deleteTexture(e.tex);
    for (const e of this.batchCache.values()) { gl.deleteVertexArray(e.vao); gl.deleteBuffer(e.buf); gl.deleteBuffer(e.cbuf); }
    for (const e of this.partCache.values()) { gl.deleteVertexArray(e.vao); gl.deleteBuffer(e.buf); }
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
    this.vaoCache.clear(); this.texCache.clear(); this.batchCache.clear(); this.partCache.clear();
    this._lost = true;
  }
}

function vnorm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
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
