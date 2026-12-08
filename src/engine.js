// Four.js — engine runtime. Owns the loop, camera, quality presets, GPU sniffing,
// dynamic resolution, tab sleep, physics sync, particles, HUD and disposal.
//
// Render modes (opts.renderMode):
//   'headed'   (alias 'head')   — human mode: requestAnimationFrame loop (default).
//   'headless' (alias 'agent')  — AI-agent mode: no RAF loop, canvas may be
//                                 offscreen/hidden (an internal canvas is created
//                                 when the target is null/omitted in a browser);
//                                 advance deterministically with engine.step(dt)
//                                 and read pixels with engine.captureFrame().
//   'hybrid'   (alias 'both')   — RAF loop for the human + step()/captureFrame()
//                                 agent control on the same engine.

import { Renderer } from './renderer.js';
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

const RENDER_MODES = {
  headed: 'headed', head: 'headed',
  headless: 'headless', agent: 'headless',
  hybrid: 'hybrid', both: 'hybrid',
};

/** Normalize a render-mode name/alias; returns null for anything unrecognized. */
export function normalizeRenderMode(mode) {
  if (typeof mode !== 'string') return null;
  return RENDER_MODES[mode.trim().toLowerCase()] || null;
}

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
    // Allow new Engine({ renderMode: 'headless', ... }) with no canvas target.
    if (canvas && typeof canvas === 'object' && typeof canvas.getContext !== 'function') {
      opts = canvas;
      canvas = opts.canvas ?? null;
    }
    if (!opts || typeof opts !== 'object') opts = {};
    this.opts = opts;
    // Render mode first: it decides whether a missing canvas is an error or an
    // offscreen canvas we create ourselves. Bad values warn + fall back to headed.
    this._renderMode = 'headed';
    if (opts.renderMode != null) {
      const mode = normalizeRenderMode(opts.renderMode);
      if (mode) this._renderMode = mode;
      else console.warn(`Four.js: unknown renderMode "${opts.renderMode}" — use 'headed', 'headless' or 'hybrid'. Falling back to 'headed'.`);
    }
    if (typeof canvas === 'string') canvas = typeof document !== 'undefined' ? document.querySelector(canvas) : null;
    this._ownsCanvas = false;
    if (!canvas && typeof document !== 'undefined') {
      // No target: create an internal canvas. Headless keeps it offscreen/hidden
      // (never appended); headed/hybrid append it so a human can see it.
      canvas = document.createElement('canvas');
      canvas.width = Math.max(2, Math.floor(num(opts.width, 1280, 2, 8192)));
      canvas.height = Math.max(2, Math.floor(num(opts.height, 720, 2, 8192)));
      this._ownsCanvas = true;
      if (this._renderMode !== 'headless' && document.body) document.body.appendChild(canvas);
    }
    if (!canvas) throw new Error('Four.js: a <canvas> element or CSS selector is required (no DOM available to create one).');
    this.canvas = canvas;
    this.scene = new Scene();
    this.world = new PhysicsWorld();
    this._bodies = new Map();
    this.renderer = new Renderer(canvas, opts);
    if (this.renderer.noGL) {
      this._showFallback('Four.js needs WebGL2. Enable hardware acceleration or use a modern browser.');
      this.gpu = { name: 'none', tier: 'low' };
    } else {
      this.gpu = detectGPU(this.renderer.gl || {});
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
    this._hooks = [];
    this._rafActive = false;
    this._timeScale = 1;
    if (opts.timeScale != null) {
      if (Number.isFinite(opts.timeScale) && opts.timeScale >= 0) this._timeScale = Math.min(opts.timeScale, 10);
      else console.warn(`Four.js: invalid timeScale "${opts.timeScale}" — falling back to 1.`);
    }
    this._hitStopRemaining = 0;
    this._shakeAmount = 0;
    this._shakeDuration = 0;
    this._shakeRemaining = 0;
    this._shakeElapsed = 0;
    this._shakeOffset = [0, 0, 0];
    this.animators = [];
    this._animatorEntities = new Map();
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
      near: 0.1, far: 800,
      pos: [0, 0, 0], lookAt: null,
      view: M4(), proj: M4(),
    };
    this._invVP = M4();
    this.lines = new Float32Array(0);
    this.hud = null;
    if (opts.hud !== false && this._renderMode !== 'headless' && canvas.parentElement) {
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
    if (opts.editor === true) this._attachEditor(opts);
    // autoStart is respected per mode: headed/hybrid start the RAF loop,
    // headless only marks the engine running — stepping stays manual.
    if (opts.autoStart !== false) this.start();
  }

  /** Dynamically load the scene editor (src/editor.js) and attach engine.editor. */
  _attachEditor(opts = {}) {
    this.editorReady = import('./editor.js')
      .then((mod) => {
        const Cls = mod?.SceneEditor || mod?.Editor || mod?.default;
        if (typeof Cls !== 'function') throw new Error('editor.js does not export a SceneEditor class');
        this.editor = new Cls(this, opts.editorOptions || {});
        return this.editor;
      })
      .catch((err) => {
        this.editor = null;
        this.log(`Scene editor unavailable: ${err?.message || err}`, 'warn');
        return null;
      });
    return this.editorReady;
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
    // Offscreen/hidden canvas (headless internal canvas or a detached target):
    // its pixel size is the source of truth — don't scale it by DPR or layout.
    if (!c.clientWidth && !c.clientHeight && c.width >= 2 && c.height >= 2) {
      return { w: c.width, h: c.height };
    }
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

  /** Current decaying shake offset (world units); [0,0,0] when not shaking. */
  _currentShakeOffset() {
    if (this._shakeRemaining <= 0 || this._shakeAmount <= 0 || this._shakeDuration <= 0) {
      this._shakeOffset = [0, 0, 0];
      return this._shakeOffset;
    }
    const decay = this._shakeRemaining / this._shakeDuration;
    const amp = this._shakeAmount * decay * decay;
    const t = this._shakeElapsed;
    // Deterministic multi-frequency noise: same elapsed => same offset, so
    // headless stepping/capture reproduces exactly. No Math.random.
    this._shakeOffset = [
      amp * (Math.sin(t * 91.7) * 0.7 + Math.sin(t * 47.3 + 1.3) * 0.3),
      amp * (Math.sin(t * 83.1 + 4.1) * 0.7 + Math.sin(t * 59.9 + 0.7) * 0.3),
      amp * (Math.sin(t * 71.3 + 2.2) * 0.7 + Math.sin(t * 53.7 + 5.0) * 0.3),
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
        c.target[2] + c.dist * cp * Math.cos(c.yaw),
      ];
      eye = c.pos;
      target = c.target;
    }
    // Impact shake offsets eye+target together for this view matrix only;
    // c.pos/c.target stay unshaken, so the camera never drifts permanently.
    const s = this._currentShakeOffset();
    if (s[0] || s[1] || s[2]) {
      m4.lookAt(c.view,
        [eye[0] + s[0], eye[1] + s[1], eye[2] + s[2]],
        [target[0] + s[0], target[1] + s[1], target[2] + s[2]],
        [0, 1, 0]);
    } else {
      m4.lookAt(c.view, eye, target, [0, 1, 0]);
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

  /** Current render mode: 'headed' | 'headless' | 'hybrid'. */
  get renderMode() { return this._renderMode; }
  set renderMode(mode) { this.setRenderMode(mode); }

  /**
   * Switch render mode at runtime. Aliases: 'head'->headed, 'agent'->headless,
   * 'both'->hybrid. Unknown values warn and keep the current mode. Switching to
   * headless cancels the RAF loop (manual step() takes over); switching back to
   * headed/hybrid resumes it if the engine was running.
   */
  setRenderMode(mode) {
    const next = normalizeRenderMode(mode);
    if (!next) {
      this.log(`Unknown renderMode "${mode}" — use 'headed', 'headless' or 'hybrid'. Keeping '${this._renderMode}'.`, 'warn');
      return this;
    }
    if (next === this._renderMode) return this;
    this._renderMode = next;
    if (next === 'headless') this._stopLoop();
    else if (this._running) this._startLoop();
    return this;
  }

  /** Simulation speed multiplier (1 = realtime, 0 = frozen, >1 = fast-forward). */
  get timeScale() { return this._timeScale; }
  set timeScale(v) {
    if (!Number.isFinite(v) || v < 0) {
      this.log(`Invalid timeScale "${v}" — keeping ${this._timeScale}.`, 'warn');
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
      this.log(`Invalid hitStop duration "${seconds}" — ignoring.`, 'warn');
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
      this.log(`Invalid shake amount "${amount}" — ignoring.`, 'warn');
      return this;
    }
    const dur = Number.isFinite(duration) && duration > 0 ? Math.min(duration, 10) : 0.3;
    // A fresh impact replaces a weaker/decayed one; a weaker one doesn't cut it short.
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
    if (!animator || (typeof animator !== 'function' && typeof animator.update !== 'function')) {
      this.log('addAnimator: animator must be a function or expose update(dt). Ignoring.', 'warn');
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
    // Headless: no RAF loop ever — the agent drives step()/renderOnce().
    if (this._renderMode !== 'headless') this._startLoop();
    return this;
  }

  stop() {
    this._running = false;
    this._stopLoop();
    return this;
  }

  _startLoop() {
    if (this._rafActive || typeof requestAnimationFrame === 'undefined') return;
    this._rafActive = true;
    this._last = performance.now();
    const loop = (t) => {
      if (!this._rafActive) return;
      this._raf = requestAnimationFrame(loop);
      if (this._paused || (typeof document !== 'undefined' && document.hidden)) { this._last = t; return; }
      let dt = (t - this._last) / 1000;
      this._last = t;
      if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
      dt = Math.min(dt, 0.05);
      try { this._tick(dt, { measure: true }); }
      catch (err) {
        if (performance.now() - this._scriptErrT > 1000) {
          this._scriptErrT = performance.now();
          this.log(`Frame error: ${err?.message || err}`, 'error');
        }
      }
    };
    this._raf = requestAnimationFrame(loop);
  }

  _stopLoop() {
    this._rafActive = false;
    if (this._raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  onFrame(fn) { if (typeof fn === 'function') this._hooks.push(fn); return () => { this._hooks = this._hooks.filter((h) => h !== fn); }; }

  /**
   * Deterministic manual step (headless/hybrid agent control; also works headed):
   * advance hooks, physics, animators and particles by exactly `dt` seconds of
   * stepped time (scaled by timeScale / hitStop), then render one frame.
   * Large dt is substepped at <=1/60 so physics stays exact; hooks/animators
   * fire per substep and the substeps sum to dt. Bad dt warns + falls back to 1/60.
   */
  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      this.log(`Invalid step dt "${dt}" — falling back to 1/60.`, 'warn');
      dt = 1 / 60;
    }
    if (dt > 5) {
      this.log(`step dt ${dt}s clamped to 5s.`, 'warn');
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
  captureFrame(type = 'image/png', quality) {
    let mime = typeof type === 'string' && type.startsWith('image/') ? type : null;
    if (!mime) {
      if (type != null) this.log(`Invalid capture type "${type}" — falling back to image/png.`, 'warn');
      mime = 'image/png';
    }
    this._renderFrame();
    try { return this.canvas.toDataURL(mime, quality); } catch { return null; }
  }

  _tick(rawDt, { render = true, measure = false } = {}) {
    // Hit-stop consumes real/stepped time first; any remainder of this frame
    // runs at timeScale, so recovery is exact rather than frame-quantized.
    let dt;
    if (this._hitStopRemaining > 0) {
      const frozen = Math.min(this._hitStopRemaining, rawDt);
      this._hitStopRemaining -= frozen;
      dt = (rawDt - frozen) * this._timeScale;
    } else {
      dt = rawDt * this._timeScale;
    }
    this._time += dt;
    // Shake decays in real/stepped time, even while simulation is frozen.
    if (this._shakeRemaining > 0) {
      this._shakeElapsed += rawDt;
      this._shakeRemaining = Math.max(0, this._shakeRemaining - rawDt);
    }
    for (const fn of this._hooks) {
      try { fn(dt, this._time, this); }
      catch (err) {
        if (performance.now() - this._scriptErrT > 1000) {
          this._scriptErrT = performance.now();
          this.log(`Game loop error: ${err?.message || err}`, 'error');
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
        if (typeof animator === 'function') animator(dt, entity, this);
        else animator.update(dt, entity, this);
      } catch (err) {
        if (performance.now() - this._scriptErrT > 1000) {
          this._scriptErrT = performance.now();
          this.log(`Animator error: ${err?.message || err}`, 'error');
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
    if (opts.animator) {
      e.animator = opts.animator;
      e.userData.animator = opts.animator;
      this.addAnimator(opts.animator, e);
    }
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
    if (e.animator) this.removeAnimator(e.animator);
    if (e.userData?.ownGeo && e.mesh?.geo) this.renderer.releaseGeo(e.mesh.geo);
    return this.scene.remove(e);
  }

  clear() {
    // Drop animators bound to cleared entities; standalone animators survive.
    for (const [animator, entity] of [...this._animatorEntities]) {
      if (entity) this.removeAnimator(animator);
    }
    this.scene.clear(); this.world.clear(); this._bodies.clear(); this.particles.clear();
  }

  burst(pos, opts) { this.particles.burst(pos, opts); }
  trail(pos, opts) { this.particles.trail(pos, opts); }

  /** Render one frame and return a PNG data URL. Alias of captureFrame(). */
  capture(type = 'image/png') { return this.captureFrame(type); }

  get stats() { return { ...this._stats, fps: this._fps, resolutionScale: this._resScale, quality: this.quality, gpu: this.gpu.name, renderMode: this._renderMode, timeScale: this._timeScale, time: this._time }; }

  dispose() {
    this.stop();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
      document.removeEventListener('visibilitychange', this._onVis);
    }
    if (this._unbindInput) this._unbindInput();
    if (this.editor) {
      try { this.editor.dispose?.() ?? this.editor.destroy?.(); } catch { /* editor teardown is best-effort */ }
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
}

export { Body };
