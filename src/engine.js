// Four.js — engine runtime. Owns the loop, camera, quality presets, GPU sniffing,
// dynamic resolution, tab sleep, physics sync, particles, HUD and disposal.

import { Renderer } from './renderer.js';
import { WebGPURenderer, resolveBackend } from './webgpu.js';
import { Scene } from './scene.js';
import { PhysicsWorld, Body } from './physics.js';
import { ParticleSystem } from './particles.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';
import { material, MAT } from './materials.js';
import { GENERATORS, buildLods } from './geometry.js';
import { m4, M4, num, clamp, vec3 } from './math.js';

export const PRESETS = {
  low: {
    resolutionScale: 0.72, shadows: true, shadowSize: 512, bloom: true, bloomStrength: 0.95,
    bloomThreshold: 0.8, ssao: false, ssr: false, volumetric: true, volumetricStrength: 0.6,
    fxaa: true, gi: true, giEvery: 8, giStrength: 0.7, exposure: 1.08, dprCap: 1.0,
    grain: 0.003, vignette: 0.22, chromatic: 0,
  },
  medium: {
    resolutionScale: 0.85, shadows: true, shadowSize: 1024, bloom: true, bloomStrength: 1.0,
    bloomThreshold: 0.75, ssao: false, ssr: false, volumetric: true, volumetricStrength: 0.85,
    fxaa: true, gi: true, giEvery: 6, giStrength: 0.8, exposure: 1.04, dprCap: 1.15,
    grain: 0.004, vignette: 0.26, chromatic: 0,
  },
  high: {
    resolutionScale: 1, shadows: true, shadowSize: 2048, bloom: true, bloomStrength: 1.0,
    bloomThreshold: 0.72, ssao: true, ssr: true, volumetric: true, volumetricStrength: 1,
    fxaa: true, gi: true, giEvery: 4, giStrength: 0.9, exposure: 1.0, dprCap: 1.25,
    grain: 0.005, vignette: 0.28, chromatic: 0.0006,
  },
  ultra: {
    resolutionScale: 1, shadows: true, shadowSize: 2048, bloom: true, bloomStrength: 1.15,
    bloomThreshold: 0.68, ssao: true, ssr: true, volumetric: true, volumetricStrength: 1.15,
    fxaa: true, gi: true, giEvery: 2, giStrength: 1.0, exposure: 1.0, dprCap: 1.5,
    grain: 0.008, vignette: 0.3, chromatic: 0.0008,
  },
};

export function detectGPU(gl) {
  let name = 'unknown';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch { /* blocked by privacy browser */ }
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  const software = /swiftshader|llvmpipe|software|basic render/i.test(name);
  const integrated = /intel.*(hd|uhd|iris)|mali-4|powervr|adreno [1-4]/i.test(name);
  const tier = software ? 'low' : mobile || integrated || cores <= 4 ? 'medium' : 'high';
  return { name, cores, mobile, software, integrated, tier };
}

export class Engine {
  constructor(canvas, opts = {}) {
    if (typeof canvas === 'string') canvas = typeof document !== 'undefined' ? document.querySelector(canvas) : null;
    if (!canvas) throw new Error('Four.js: a <canvas> element or CSS selector is required.');
    this.canvas = canvas;
    this.opts = opts;
    this.scene = new Scene();
    this.world = new PhysicsWorld();
    this._bodies = new Map();
    // Backend selection (v1.3.0): 'auto' (default) tries WebGPU first when
    // navigator.gpu exists, then falls back to WebGL2 — never throws. The
    // WebGPU device is created asynchronously, so while it boots we render
    // through a PendingRenderer placeholder that grabs NO canvas context
    // (a canvas can only ever hold one context type). On failure the WebGL2
    // Renderer takes over seamlessly. opts.backend = 'webgl2' skips WebGPU.
    this.backend = 'webgl2';
    const choice = resolveBackend(opts, typeof navigator !== 'undefined' ? navigator : null);
    if (choice === 'webgpu') {
      this.renderer = new PendingRenderer(canvas);
      this.backend = 'pending';
      this.gpu = { name: 'pending', tier: 'high', backend: 'pending' };
    } else {
      this.renderer = new Renderer(canvas, opts);
      if (this.renderer.noGL) {
        this._showFallback('Four.js needs WebGL2. Enable hardware acceleration or use a modern browser.');
        this.gpu = { name: 'none', tier: 'low' };
      } else {
        this.gpu = detectGPU(this.renderer.gl || {});
      }
    }
    this.adaptive = opts.adaptive !== false;
    this.quality = opts.quality || this.gpu.tier;
    if (!PRESETS[this.quality]) this.quality = 'high';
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
    this.fixedHz = opts.fixedStep > 0 ? Math.min(240, opts.fixedStep | 0) : 0;
    this._acc = 0;
    this._hooks = [];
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
      near: 0.1, far: 800,
      pos: [0, 0, 0], lookAt: null,
      view: M4(), proj: M4(),
    };
    this._invVP = M4();
    this.lines = new Float32Array(0);
    this.hud = null;
    if (opts.hud !== false && canvas.parentElement) {
      try { this.hud = new HUD(canvas.parentElement, { title: opts.title || 'REALTIME ENGINE' }); } catch { this.hud = null; }
    }
    this._onResize = () => this.resize();
    this._onVis = () => {
      if (typeof document === 'undefined') return;
      this._paused = document.hidden;
      if (!document.hidden) { this._last = performance.now(); }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onResize);
      document.addEventListener('visibilitychange', this._onVis);
    }
    this._bindInput();
    this.resize();
    this.renderer.onContextLost = () => this.log('GPU context lost — render loop paused safely.', 'warn');
    this.renderer.onContextRestored = () => {
      this.log('GPU context restored — resources rebuilt automatically.');
      this._last = performance.now();
    };
    if (opts.autoStart !== false) this.start();
    if (this.backend === 'pending') this._bootBackend();
  }

  /**
   * Async WebGPU boot with seamless WebGL2 fallback. Swaps this.renderer once
   * the device is ready (or immediately falls back on any failure). Runs after
   * autoStart, so frames already flow through the placeholder meanwhile.
   */
  async _bootBackend() {
    try {
      const gpu = await WebGPURenderer.create(this.canvas, this.opts);
      const old = this.renderer;
      this.renderer = gpu;
      this.backend = 'webgpu';
      this.gpu = {
        ...(this.gpu || {}),
        name: gpu.adapterName || this.gpu?.name || 'webgpu',
        backend: 'webgpu',
        tier: this.gpu?.tier || 'high',
      };
      gpu.onContextLost = () => this.log('WebGPU device lost — render loop paused safely.', 'warn');
      gpu.onContextRestored = () => this.log('WebGPU device restored — resources rebuilt automatically.');
      this.log(`Renderer backend: WebGPU (${gpu.adapterName})`);
      old.dispose();
    } catch (err) {
      // Seamless fallback — WebGL2, same canvas, zero API impact.
      this.renderer = new Renderer(this.canvas, this.opts);
      this.backend = this.renderer.noGL ? 'none' : 'webgl2';
      if (this.renderer.noGL) {
        this._showFallback('Four.js needs WebGL2 or WebGPU. Enable hardware acceleration or use a modern browser.');
        this.gpu = { name: 'none', tier: 'low', backend: 'none' };
      } else {
        this.gpu = { ...detectGPU(this.renderer.gl || {}), backend: 'webgl2' };
        this.log(`WebGPU unavailable (${err?.message || err}) — using WebGL2.`, 'warn');
      }
    }
    // Re-derive quality from the real GPU tier unless the user locked one.
    if (!this._qualityLocked && this.gpu?.tier && PRESETS[this.gpu.tier] && this.gpu.tier !== this.quality) {
      this.quality = this.gpu.tier;
      this.preset = { ...PRESETS[this.quality] };
      this._baseScale = this.preset.resolutionScale;
      this._resScale = this._baseScale;
      this.dprCap = this.preset.dprCap;
    }
    this.resize();
  }

  _showFallback(msg) {
    if (typeof document === 'undefined') return;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#05070c;color:#eaf6ff;font:14px/1.6 ui-monospace,monospace;text-align:center;padding:24px;z-index:99';
    el.textContent = msg;
    (this.canvas.parentElement || document.body).appendChild(el);
  }

  log(msg, type = 'info') {
    if (!this._logs) this._logs = [];
    this._logs.push({ t: new Date().toLocaleTimeString(), msg: String(msg), type });
    if (this._logs.length > 200) this._logs.shift();
    if (type === 'error') console.error('Four.js:', msg);
    else if (type === 'warn') console.warn('Four.js:', msg);
  }

  resize() {
    const c = this.canvas;
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, this.dprCap);
    let w = Math.floor((c.clientWidth || c.width || (typeof window !== 'undefined' && window.innerWidth) || 800) * dpr);
    let h = Math.floor((c.clientHeight || c.height || (typeof window !== 'undefined' && window.innerHeight) || 600) * dpr);
    if (!Number.isFinite(w) || w < 2) w = 2;
    if (!Number.isFinite(h) || h < 2) h = 2;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { w, h };
  }

  setQuality(q) {
    if (!PRESETS[q]) { this.log(`Unknown quality "${q}" — use low, medium, high or ultra.`, 'warn'); return this; }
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

  setAdaptive(v) { this.adaptive = !!v; return this; }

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
        c.target[2] + c.dist * cp * Math.cos(c.yaw),
      ];
      m4.lookAt(c.view, c.pos, c.target, [0, 1, 0]);
    }
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    m4.perspective(c.proj, (c.fov * Math.PI) / 180, aspect, c.near, c.far);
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
    c.yaw -= num(dx) * 0.007;
    c.pitch = clamp(c.pitch + num(dy) * 0.005, -1.45, 1.45);
    this.updateCamera();
  }
  zoom(d) {
    this.camera.dist = clamp(this.camera.dist * Math.exp(num(d) * 0.001), 0.3, 400);
    this.updateCamera();
  }

  _bindInput() {
    const c = this.canvas;
    if (typeof window === 'undefined' || this.opts.controls === false) return;
    let dragging = false, px = 0, py = 0, id = null;
    const down = (e) => {
      dragging = true; px = e.clientX; py = e.clientY; id = e.pointerId ?? null;
      try { c.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    };
    const move = (e) => {
      if (!dragging) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      this.orbit(dx, dy);
    };
    const up = (e) => {
      dragging = false;
      if (id != null) { try { c.releasePointerCapture?.(e.pointerId); } catch { /* ignore */ } }
    };
    c.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY); }, { passive: false });
    this._unbindInput = () => {
      c.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      c.removeEventListener('wheel', this);
    };
  }

  start() {
    if (this._running) return this;
    this._running = true;
    this._last = performance.now();
    const loop = (t) => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(loop);
      if (this._paused || (typeof document !== 'undefined' && document.hidden)) { this._last = t; return; }
      let dt = (t - this._last) / 1000;
      this._last = t;
      if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
      dt = Math.min(dt, 0.05);
      try { this._tick(dt); }
      catch (err) {
        if (performance.now() - this._scriptErrT > 1000) {
          this._scriptErrT = performance.now();
          this.log(`Frame error: ${err?.message || err}`, 'error');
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

  onFrame(fn) { if (typeof fn === 'function') this._hooks.push(fn); return () => { this._hooks = this._hooks.filter((h) => h !== fn); }; }

  get time() { return this._time; }

  /** Fixed-timestep simulation (deterministic — used by netcode & replays). */
  _simulate(dt) {
    this._time += dt;
    for (const fn of this._hooks) {
      try { fn(dt, this._time, this); }
      catch (err) {
        if (performance.now() - this._scriptErrT > 1000) {
          this._scriptErrT = performance.now();
          this.log(`Game loop error: ${err?.message || err}`, 'error');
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
  }

  _tick(dt) {
    if (this.fixedHz > 0) {
      const step = 1 / this.fixedHz;
      this._acc += dt;
      if (this._acc > 0.25) this._acc = 0.25; // death-spiral guard
      let n = 0;
      while (this._acc >= step && n < 5) { this._simulate(step); this._acc -= step; n++; }
      if (n === 5) this._acc = 0;
    } else {
      this._simulate(dt);
    }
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
      sky: true,
    };
  }

  _measure(dt) {
    this._frameAcc += dt;
    this._frameCount++;
    if (this._frameCount >= 30) {
      const avg = this._frameAcc / this._frameCount;
      this._fps = 1 / Math.max(avg, 0.0001);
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
    if (opts.lod !== false && !g.lods) { try { buildLods(g, opts.lodLevels ?? 4); } catch { /* optional */ } }
    const mat = opts.material ? material(opts.material) : material(MAT.standard());
    const e = this.scene.add({
      name: opts.name || this.scene.uniqueName(opts.geoName || 'Entity'),
      position: opts.position, rotation: opts.rotation, scale: opts.scale,
      mesh: { geo: g, material: mat },
      userData: { ...opts.userData, ownGeo: !!opts.ownGeo },
      visible: opts.visible !== false,
    });
    if (opts.physics) this.attachBody(e, opts.physics);
    return e;
  }

  addLight(type = 'point', opts = {}) {
    return this.scene.add({
      name: opts.name || this.scene.uniqueName(type === 'sun' ? 'Sun' : `${type} light`),
      light: { type, color: opts.color, intensity: opts.intensity, range: opts.range, direction: opts.direction, castShadow: opts.castShadow },
      position: opts.position || [0, 4, 0],
    });
  }

  attachBody(entity, opts = {}) {
    if (!entity) return null;
    let b = this._bodies.get(entity.id);
    if (b) return b;
    b = this.world.add({
      shape: opts.shape || 'sphere',
      radius: opts.radius, half: opts.half,
      pos: entity.position, quat: entity.rotation,
      dynamic: opts.dynamic ?? true,
      mass: opts.mass, restitution: opts.restitution, friction: opts.friction,
      vel: opts.vel, isTrigger: opts.isTrigger, entity,
      onCollide: opts.onCollide, onTriggerEnter: opts.onTriggerEnter, onTriggerExit: opts.onTriggerExit,
    });
    this._bodies.set(entity.id, b);
    entity.onDispose.push(() => { this.world.remove(b); this._bodies.delete(entity.id); });
    return b;
  }

  remove(idOrEntity) {
    const e = typeof idOrEntity === 'object' ? idOrEntity : this.scene.entities.get(idOrEntity);
    if (!e) return false;
    if (e.userData?.ownGeo && e.mesh?.geo) this.renderer.releaseGeo(e.mesh.geo);
    return this.scene.remove(e);
  }

  clear() { this.scene.clear(); this.world.clear(); this._bodies.clear(); this.particles.clear(); }

  burst(pos, opts) { this.particles.burst(pos, opts); }
  trail(pos, opts) { this.particles.trail(pos, opts); }

  /** Render one frame and return a PNG data URL. */
  capture(type = 'image/png') {
    this.updateCamera();
    this.renderer.render(this.scene, this.camera, this._renderState());
    try { return this.canvas.toDataURL(type); } catch { return null; }
  }

  get stats() { return { ...this._stats, fps: this._fps, resolutionScale: this._resScale, quality: this.quality, gpu: this.gpu.name, backend: this.backend }; }

  dispose() {
    this.stop();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
      document.removeEventListener('visibilitychange', this._onVis);
    }
    if (this._unbindInput) this._unbindInput();
    if (this.hud) this.hud.dispose();
    this.audio.dispose();
    this.scene.clear();
    this.world.clear();
    this._bodies.clear();
    this.renderer.dispose();
  }
}

export { Body };

/** Placeholder renderer while the async WebGPU backend boots. Grabs no canvas
 * context (a canvas can hold only one context type) and draws nothing. */
class PendingRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.pending = true;
    this.gl = null;
    this.stats = { drawCalls: 0, tris: 0, instances: 0, particles: 0, lods: 0, culled: 0 };
    this._invVP = null;
    this.onContextLost = null;
    this.onContextRestored = null;
  }
  get noGL() { return true; } // compat: v1.2.0-era harnesses check noGL synchronously; the real backend swaps in moments later (see _bootBackend)
  render() { /* placeholder: no context grabbed, nothing drawn yet */ }
  releaseGeo() { }
  dispose() { }
}