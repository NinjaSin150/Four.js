// Four.js — optional WebGPU renderer.
// Create it explicitly with WebGPURenderer.create(); callers can use
// resolveBackend() and handle WebGL2 fallback when WebGPU is unavailable.
// Consumes the exact same scene graph API and transform data as the WebGL2
// Renderer: render(scene, camera, state) walks the same entities, uses the
// same camera view/proj matrices and the same geometry/material objects.
//
// WebGPU pipeline: MSAA 4x forward PBR (GGX spec + Lambert + hemispheric
// ambient + 4 point lights), linear-HDR scene resolve, bloom and ACES output,
// sky-dome pass, exponential fog and frustum culling. SSAO/SSR/GI remain on
// the WebGL2 backend.

import { m4, M4, num, frustumPlanes } from './math.js';
import { hasSkin, MAX_SKIN_BONES } from './geometry.js';

const MAX_POINT_LIGHTS = 4;
const MESH_UNIFORM_BYTES = 448; // 2 matrices + 8 vec4s + 8 point-light vec4s
const UNIFORM_STRIDE = 512; // per-draw slot, 256-byte aligned
const SKY_STRIDE = 128;
const POST_UNIFORM_STRIDE = 256;
const POST_UNIFORM_BYTES = 32;
const HDR_FORMAT = 'rgba16float';
const DRAW_SLOTS = 128;
const BONE_FLOATS = MAX_SKIN_BONES * 16;
const BONE_BYTES = BONE_FLOATS * Float32Array.BYTES_PER_ELEMENT;
const IDENTITY_MAT4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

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

// WebGPU enum constants: use the real globals when present (browser), fall
// back to the spec-stable numeric values so Node/tests work without a DOM.
const GBUF = typeof GPUBufferUsage !== 'undefined' ? GPUBufferUsage
  : { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
const GTEX = typeof GPUTextureUsage !== 'undefined' ? GPUTextureUsage
  : { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
const GSTAGE = typeof GPUShaderStage !== 'undefined' ? GPUShaderStage
  : { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

const WGSL_MESH = /* wgsl */ `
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
`;

const WGSL_SKY = /* wgsl */ `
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
`;

// All post stages share one small uniform block and a fullscreen triangle.
// The bright pass extracts radiance above a soft threshold, two separable
// five-tap passes blur it at half resolution, and the final pass composites
// bloom before applying ACES exactly once to the HDR scene.
const WGSL_POST = /* wgsl */ `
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
`;

/**
 * Pure backend selection helper (unit-tested). `env` defaults to navigator.
 * Returns 'webgpu' | 'webgl2' | 'none'.
 */
export function resolveBackend(opts = {}, env = typeof navigator !== 'undefined' ? navigator : null) {
  const want = opts.backend || 'auto';
  const hasGPU = !!env && !!env.gpu && typeof env.gpu.requestAdapter === 'function';
  if ((want === 'auto' || want === 'webgpu') && hasGPU) return 'webgpu';
  if (want === 'webgpu' && !hasGPU) return 'webgl2'; // graceful fallback, never throw
  if (want === 'webgl2' || want === 'auto') return 'webgl2';
  return 'none';
}

export class WebGPURenderer {
  static isSupported(env = typeof navigator !== 'undefined' ? navigator : null) {
    return !!env && !!env.gpu && typeof env.gpu.requestAdapter === 'function';
  }

  /**
   * Create the WebGPU backend. Throws when WebGPU is unavailable or fails —
   * callers (Engine) catch and fall back to WebGL2 silently.
   * `env` is injectable for tests (a navigator-like object with .gpu).
   */
  static async create(canvas, opts = {}, env = typeof navigator !== 'undefined' ? navigator : null) {
    if (!WebGPURenderer.isSupported(env)) throw new Error('navigator.gpu unavailable');
    const adapter = await env.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('no WebGPU adapter');
    const device = await adapter.requestDevice({ label: 'four.js device' });
    const context = canvas.getContext('webgpu');
    if (!context) throw new Error('canvas already has a non-WebGPU context');
    const format = env.gpu.getPreferredCanvasFormat ? env.gpu.getPreferredCanvasFormat() : 'bgra8unorm';
    context.configure({ device, format, alphaMode: 'opaque' });
    return new WebGPURenderer(canvas, opts, adapter, device, context, format);
  }

  constructor(canvas, opts, adapter, device, context, format) {
    this.canvas = canvas;
    this.opts = opts || {};
    this.backend = 'webgpu';
    this.device = device;
    this.context = context;
    this.format = format;
    this._sceneFormat = HDR_FORMAT;
    this.gl = null; // parity with the WebGL2 interface (Engine checks .gl truthiness)
    this.stats = { drawCalls: 0, tris: 0, instances: 0, particles: 0, lods: 0, culled: 0 };
    this._invVP = M4();
    this.onContextLost = null;
    this.onContextRestored = null;
    this._geoCache = new Map();
    this._texCache = new Map();
    this._msaaTex = null;
    this._sceneTex = null;
    this._depthTex = null;
    this._bloomA = null;
    this._bloomB = null;
    this._bloomW = 0; this._bloomH = 0;
    this._w = 0; this._h = 0;
    this._uniform = device.createBuffer({ size: UNIFORM_STRIDE * 128, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._skyUniform = device.createBuffer({ size: SKY_STRIDE, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._postUniform = device.createBuffer({ size: POST_UNIFORM_STRIDE * 4, usage: GBUF.UNIFORM | GBUF.COPY_DST });
    this._postScratch = new Float32Array(POST_UNIFORM_BYTES / Float32Array.BYTES_PER_ELEMENT);
    this._boneBuffer = device.createBuffer({ size: BONE_BYTES * DRAW_SLOTS, usage: GBUF.STORAGE | GBUF.COPY_DST });
    this._boneScratch = new Float32Array(BONE_FLOATS);
    this._sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' });
    this._postSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    this._bgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GSTAGE.VERTEX | GSTAGE.FRAGMENT, buffer: { type: 'uniform', minBindingSize: MESH_UNIFORM_BYTES } },
        { binding: 1, visibility: GSTAGE.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 2, visibility: GSTAGE.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 3, visibility: GSTAGE.VERTEX, buffer: { type: 'read-only-storage', minBindingSize: BONE_BYTES } },
        { binding: 4, visibility: GSTAGE.FRAGMENT, texture: { sampleType: 'float' } },
      ],
    });
    this._meshLayout = device.createPipelineLayout({ bindGroupLayouts: [this._bgl] });
    const meshModule = device.createShaderModule({ code: WGSL_MESH, label: 'four-mesh' });
    const skyModule = device.createShaderModule({ code: WGSL_SKY, label: 'four-sky' });
    const postModule = device.createShaderModule({ code: WGSL_POST, label: 'four-hdr-bloom' });
    this._pipeline = this._makePipeline(meshModule, false);
    this._pipelineBlend = this._makePipeline(meshModule, true);
    this._pipelineSkin = this._makePipeline(meshModule, false, true);
    this._pipelineBlendSkin = this._makePipeline(meshModule, true, true);
    this._zeroSkinBuffer = device.createBuffer({ size: 32, usage: GBUF.VERTEX | GBUF.COPY_DST });
    device.queue.writeBuffer(this._zeroSkinBuffer, 0, new Uint32Array(8));
    this._skyBgl = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GSTAGE.VERTEX | GSTAGE.FRAGMENT, buffer: { type: 'uniform' } }],
    });
    this._skyPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this._skyBgl] }),
      vertex: { module: skyModule, entryPoint: 'vs_sky' },
      fragment: { module: skyModule, entryPoint: 'fs_sky', targets: [{ format: this._sceneFormat }] },
      primitive: { topology: 'triangle-list' },
    });
    this._postBgl = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GSTAGE.FRAGMENT, buffer: { type: 'uniform', minBindingSize: POST_UNIFORM_BYTES } },
      { binding: 1, visibility: GSTAGE.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 2, visibility: GSTAGE.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 3, visibility: GSTAGE.FRAGMENT, texture: { sampleType: 'float' } },
    ] });
    this._postLayout = device.createPipelineLayout({ bindGroupLayouts: [this._postBgl] });
    this._postBright = this._makePostPipeline(postModule, 'fs_bright');
    this._postBlur = this._makePostPipeline(postModule, 'fs_blur');
    this._postComposite = this._makePostPipeline(postModule, 'fs_composite', format);
    device.lost?.then?.((info) => {
      this._lost = true;
      if (this.onContextLost) this.onContextLost(info?.reason || 'device lost');
    });
    this.adapterName = (() => {
      try { return adapter.info?.description || adapter.info?.vendor || 'WebGPU adapter'; }
      catch { return 'WebGPU adapter'; }
    })();
  }

  _makePipeline(module, blend, skinned = false) {
    const targets = [{
      format: this._sceneFormat,
      blend: blend ? {
        color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
        alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
      } : undefined,
    }];
    return this.device.createRenderPipeline({
      layout: this._meshLayout || undefined,
      vertex: {
        module, entryPoint: 'vs_mesh',
        buffers: [
          { arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }] },
          { arrayStride: skinned ? 32 : 0, attributes: [{ shaderLocation: 3, offset: 0, format: 'uint32x4' }, { shaderLocation: 4, offset: 16, format: 'float32x4' }] },
        ],
      },
      fragment: { module, entryPoint: 'fs_mesh', targets },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: !blend, depthCompare: 'less' },
      multisample: { count: 4 },
    });
  }

  _ensureTargets(w, h) {
    if (this._w === w && this._h === h && this._msaaTex && this._sceneTex && this._depthTex) return;
    this._w = w; this._h = h;
    this._msaaTex?.destroy?.();
    this._sceneTex?.destroy?.();
    this._depthTex?.destroy?.();
    this._msaaTex = this.device.createTexture({ size: [w, h], sampleCount: 4, format: this._sceneFormat, usage: GTEX.RENDER_ATTACHMENT });
    this._sceneTex = this.device.createTexture({ size: [w, h], format: this._sceneFormat, usage: GTEX.RENDER_ATTACHMENT | GTEX.TEXTURE_BINDING });
    this._depthTex = this.device.createTexture({ size: [w, h], sampleCount: 4, format: 'depth24plus', usage: GTEX.RENDER_ATTACHMENT });
  }

  _makePostPipeline(module, entryPoint, format = this._sceneFormat) {
    return this.device.createRenderPipeline({
      layout: this._postLayout,
      vertex: { module, entryPoint: 'vs_fullscreen' },
      fragment: { module, entryPoint, targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    });
  }

  _ensureBloomTargets(w, h) {
    const bw = Math.max(1, Math.ceil(w / 2)), bh = Math.max(1, Math.ceil(h / 2));
    if (this._bloomA && this._bloomB && this._bloomW === bw && this._bloomH === bh) return;
    this._bloomA?.destroy?.(); this._bloomB?.destroy?.();
    this._bloomW = bw; this._bloomH = bh;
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
      { binding: 3, resource: bloomView },
    ] });
    const pass = encoder.beginRenderPass({ colorAttachments: [{
      view: targetView, clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store',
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
      inter[i * 8] = pos[i * 3]; inter[i * 8 + 1] = pos[i * 3 + 1]; inter[i * 8 + 2] = pos[i * 3 + 2];
      inter[i * 8 + 3] = nor ? nor[i * 3] : 0; inter[i * 8 + 4] = nor ? nor[i * 3 + 1] : 1; inter[i * 8 + 5] = nor ? nor[i * 3 + 2] : 0;
      inter[i * 8 + 6] = uv ? uv[i * 2] : 0; inter[i * 8 + 7] = uv ? uv[i * 2 + 1] : 0;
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
    entry = { vbuf, sbuf, ibuf, count: idx.length, indexFormat: idx instanceof Uint32Array ? 'uint32' : 'uint16' };
    this._geoCache.set(geo, entry);
    return entry;
  }

  _texture(tex) {
    if (!tex) return null;
    let entry = this._texCache.get(tex);
    if (!tex.image || !tex.ready) {
      if (entry) { entry.texture.destroy?.(); this._texCache.delete(tex); }
      return null;
    }
    const img = tex.image;
    const w = img.videoWidth || img.width || 64, h = img.videoHeight || img.height || 64;
    const version = tex.version ?? 0;
    if (entry && entry.version === version && entry.source === img
      && entry.width === w && entry.height === h) return entry.view;
    if (entry) { entry.texture.destroy?.(); this._texCache.delete(tex); }
    let gtex = null;
    try {
      gtex = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GTEX.TEXTURE_BINDING | GTEX.COPY_DST | GTEX.RENDER_ATTACHMENT });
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
    if (e) { e.vbuf.destroy?.(); e.sbuf?.destroy?.(); e.ibuf.destroy?.(); this._geoCache.delete(geo); }
  }

  /**
   * Render one frame — same contract as the WebGL2 Renderer: render(scene,
   * camera, state). `camera` is the Engine camera object with .view/.proj.
   */
  render(scene, cam, state = {}) {
    if (this._lost) return;
    const canvas = this.canvas;
    const w = Math.max(2, canvas.width | 0), h = Math.max(2, canvas.height | 0);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this._ensureTargets(w, h);
    const bloomEnabled = state.bloom === true;
    if (bloomEnabled) this._ensureBloomTargets(w, h);
    const viewProj = M4();
    m4.mul(viewProj, cam.proj, cam.view);
    m4.invert(this._invVP, viewProj);
    const planes = state.culling !== false ? frustumPlanes(viewProj) : null;

    scene.evaluate?.();

    // gather lights
    let sun = null, ambient = [0, 0, 0], points = [];
    for (const e of scene.entities.values()) {
      if (!e.visible || !e.light) continue;
      const l = e.light;
      if (l.type === 'sun' && !sun) sun = { ...l, world: e.world };
      else if (l.type === 'ambient') { ambient[0] += l.color[0] * l.intensity; ambient[1] += l.color[1] * l.intensity; ambient[2] += l.color[2] * l.intensity; }
      else if (l.type === 'hemisphere') { const a = 0.5 * l.intensity; ambient[0] += l.color[0] * a; ambient[1] += l.color[1] * a; ambient[2] += l.color[2] * a; }
      else if ((l.type === 'point' || l.type === 'spot') && points.length < MAX_POINT_LIGHTS) {
        const p = m4.transformPoint(e.world, [0, 0, 0]);
        points.push({ pos: p, color: l.color, intensity: l.intensity, range: l.range || 14 });
      }
    }
    if (!sun) sun = { color: [1, 0.96, 0.9], intensity: 2.2, direction: [0.4, 0.8, 0.3] };
    if (ambient[0] + ambient[1] + ambient[2] < 0.05) ambient = [0.32, 0.34, 0.38];
    const sunDir = (() => {
      const d = sun.direction || [0.4, 0.8, 0.3];
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      return [-d[0] / l, -d[1] / l, -d[2] / l]; // towards the light
    })();

    const stats = this.stats;
    stats.drawCalls = 0; stats.tris = 0; stats.culled = 0; stats.instances = 0; stats.particles = 0; stats.lods = 0;
    const fog = scene.fog || { density: 0.006, color: [0.65, 0.72, 0.78] };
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
        loadOp: 'clear',
        storeOp: 'store',
      }],
      depthStencilAttachment: {
        view: this._depthTex.createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });

    // sky pass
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
      // Transform the local AABB conservatively; column-length sphere scaling
      // can under-bound a sheared world transform and reject visible geometry.
      // Static geometry bounds do not enclose animated vertices. Match the
      // WebGL backend: leave valid skinned rigs uncullled until posed bounds
      // can represent the actual deformed mesh.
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
          if (dist < -radius) { outside = true; break; }
        }
        if (outside) { stats.culled++; continue; }
      }
      // uniforms for this draw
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
      uf.set([num(fog.density, 0.006, 0, 1), exposure, 1, skinMatrices ? 1 : 0], 72);
      uf.set([eye[0], eye[1], eye[2], environmentIntensity], 76);
      points.forEach((p, i) => {
        uf.set([p.pos[0], p.pos[1], p.pos[2], p.range], 80 + i * 8);
        uf.set([p.color[0], p.color[1], p.color[2], p.intensity], 84 + i * 8);
      });
      const base = slot % 128;
      this.device.queue.writeBuffer(this._uniform, base * UNIFORM_STRIDE, uf);
      // Give every draw a 256-byte-aligned storage slice so queued writes for
      // later meshes cannot overwrite matrices used by earlier draws.
      this._boneScratch.fill(0);
      for (let i = 0; i < MAX_SKIN_BONES; i++) this._boneScratch[i * 16] = this._boneScratch[i * 16 + 5]
        = this._boneScratch[i * 16 + 10] = this._boneScratch[i * 16 + 15] = 1;
      if (skinMatrices) {
        const n = Math.min(skinMatrices.length - (skinMatrices.length % 16), BONE_FLOATS);
        this._boneScratch.set(skinMatrices.subarray ? skinMatrices.subarray(0, n) : skinMatrices.slice(0, n));
      }
      this.device.queue.writeBuffer(this._boneBuffer, base * BONE_BYTES, this._boneScratch);
      const bgEntries = [
        { binding: 0, resource: { buffer: this._uniform, offset: base * UNIFORM_STRIDE, size: MESH_UNIFORM_BYTES } },
        { binding: 1, resource: this._sampler },
        { binding: 2, resource: (mat.tex && mat.texEnabled ? this._texture(mat.tex) : null) || this._fallbackView() },
        { binding: 3, resource: { buffer: this._boneBuffer, offset: base * BONE_BYTES, size: BONE_BYTES } },
        { binding: 4, resource: environmentView || this._fallbackView() },
      ];
      pass.setBindGroup(0, this.device.createBindGroup({ layout: this._bgl, entries: bgEntries }));
      pass.setVertexBuffer(0, buffers.vbuf);
      pass.setVertexBuffer(1, skinMatrices ? buffers.sbuf : this._zeroSkinBuffer);
      pass.setIndexBuffer(buffers.ibuf, buffers.indexFormat);
      const transparent = isTransparent(e);
      pass.setPipeline(skinMatrices
        ? (transparent ? this._pipelineBlendSkin : this._pipelineSkin)
        : (transparent ? this._pipelineBlend : this._pipeline));
      pass.drawIndexed(buffers.count);
      stats.drawCalls++;
      stats.tris += buffers.count / 3;
      slot++;
      if (slot >= 120) break; // uniform ring capacity
    }
    pass.end();

    // Keep HDR radiance through the bloom extraction and blur, then apply
    // tone mapping once in the final output pass. Bloom targets are lazy:
    // disabling bloom skips their allocation and all three bloom draws.
    const bloomView = bloomEnabled ? this._bloomA.createView() : sceneView;
    if (bloomEnabled) {
      const bloomBView = this._bloomB.createView();
      this._postDraw(encoder, this._postBright, sceneView, sceneView, bloomView, 0,
        { threshold: num(state.bloomThreshold, 0.75, 0, 16) }, w, h);
      this._postDraw(encoder, this._postBlur, bloomView, bloomView, bloomBView, 1,
        { direction: [1, 0] }, this._bloomW, this._bloomH);
      this._postDraw(encoder, this._postBlur, bloomBView, bloomBView, bloomView, 2,
        { direction: [0, 1] }, this._bloomW, this._bloomH);
    }
    this._postDraw(encoder, this._postComposite, sceneView, bloomView, canvasView, 3,
      { strength: bloomEnabled ? num(state.bloomStrength, 1, 0, 8) : 0 }, w, h);
    this.device.queue.submit([encoder.finish()]);
  }

  _fallbackView() {
    if (!this._fallbackTex) {
      this._fallbackTex = this.device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GTEX.TEXTURE_BINDING | GTEX.COPY_DST });
      this.device.queue.writeTexture({ texture: this._fallbackTex }, new Uint8Array([255, 255, 255, 255]), { bytesPerRow: 4 }, [1, 1]);
      this._fallback = this._fallbackTex.createView();
    }
    return this._fallback;
  }

  dispose() {
    for (const [, e] of this._geoCache) { e.vbuf.destroy?.(); e.sbuf?.destroy?.(); e.ibuf.destroy?.(); }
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
    try { this.device.destroy?.(); } catch { /* already lost */ }
  }
}
