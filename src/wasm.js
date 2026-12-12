// Four.js — Rust/WASM core loader + pure-JS fallback kernels.
//
// Architecture: heavy batched math (particles, sphere physics, scene
// world matrices, skinning) lives in a small Rust crate (`rust/`) compiled
// to raw WebAssembly. This file is the thin JS layer: it loads the module,
// marshals typed arrays across the boundary (one call per system per
// frame, no per-element or string chatter), and provides bit-for-bit
// semantic twins of every kernel in pure JS.
//
// Fallback is total: no WebAssembly, a failed fetch, a version mismatch,
// a CSP that blocks wasm compilation, or a batch too small for WASM to
// win (see DEFAULT_THRESHOLDS / docs/wasm-benchmark.json) all route to
// the JS kernels with identical results. Nothing here throws on load
// failure; `core.loadError` records why WASM is not in use.
//
// Two ways to call:
//   1. High level (copy path): core.particlesStep(pos, vel, ...) with
//      ordinary Float32Arrays. Buffers are copied into WASM memory,
//      stepped, and copied back. Simple; copy cost is benchmarked.
//   2. Zero-copy (ptr path): allocate persistent buffers with
//      core.allocF32(n) etc., write through buf.view(), then
//      core.ptr.particlesStep(posBuf, velBuf, ..., n, dt, wind, time).
//      Results stay in WASM memory; read them via view(). This is the
//      per-frame path for large systems. Views must be re-fetched after
//      any allocation (memory growth detaches old ArrayBuffers); the
//      buffer objects handle that — never cache a view across allocs.
//
// Conventions match src/math.js: column-major f32[16] matrices,
// quaternions [x,y,z,w]. Clean-room original code.

import { WASM_BASE64 } from './wasm-bytes.js';

export const WASM_ABI_VERSION = 1;

function embeddedBytes() {
  const bin = atob(WASM_BASE64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Minimum batch size for the WASM path per kernel (auto mode).
 * Derived from docs/wasm-benchmark.json (Node + headless Chromium,
 * copy path, boundary overhead included): below these sizes the JS
 * twin is as fast or faster, so WASM is not used. Infinity = the
 * copy path never won; use it only via core.ptr on resident buffers.
 */
export const DEFAULT_THRESHOLDS = Object.freeze({
  particles: 1024,
  physics: 64,
  worldMatrices: 512,
  skinPalette: Infinity,
  skinVertices: 1024,
});

const isView = (a) => ArrayBuffer.isView(a);
const f32len = (a) => (isView(a) ? a.length : 0);

// ------------------------------------------------------------ JS kernels
// Pure-JS twins of rust/src/lib.rs. Same layouts, same formulas, same
// edge-case behavior. These are the fallback AND the reference the WASM
// output is tested against (epsilon equality).

function jsParticlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, dt, wind, time) {
  const n = Math.min(
    f32len(life), f32len(grav), f32len(drag), f32len(swirl), f32len(turb), f32len(seed),
    Math.floor(f32len(pos) / 3), Math.floor(f32len(vel) / 3), Math.floor(f32len(center) / 3),
  );
  const wx = wind?.[0] || 0, wy = wind?.[1] || 0, wz = wind?.[2] || 0;
  const t2 = (time || 0) * 2.1;
  let alive = 0;
  let cachedDrag = NaN, cachedFactor = 1; // see Rust kernel: pow/exp dominate

  for (let i = 0; i < n; i++) {
    life[i] -= dt;
    if (!(life[i] > 0)) continue;
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const vx0 = vel[i * 3], vy0 = vel[i * 3 + 1], vz0 = vel[i * 3 + 2];
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)
      || !Number.isFinite(vx0) || !Number.isFinite(vy0) || !Number.isFinite(vz0)) continue;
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
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    pos[i * 3] = px + vx * dt;
    pos[i * 3 + 1] = py + vy * dt;
    pos[i * 3 + 2] = pz + vz * dt;
    alive++;
  }
  return alive;
}

function jsPhysicsSpheres(pos, vel, radius, invMass, dt, opts = {}) {
  const n = Math.min(
    f32len(radius), f32len(invMass),
    Math.floor(f32len(pos) / 3), Math.floor(f32len(vel) / 3),
  );
  const g = opts.gravity || [0, -9.81, 0];
  const groundY = Number.isFinite(opts.groundY) ? opts.groundY : 0;
  const rest = Math.min(1, Math.max(0, opts.restitution || 0));
  const keep = 1 - Math.min(1, Math.max(0, opts.friction || 0));
  for (let i = 0; i < n; i++) {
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
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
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
        nx = dx / dist; ny = dy / dist; nz = dz / dist;
      }
      const pen = rsum - dist;
      const ci = pen * (invMass[i] / wsum);
      const cj = pen * (invMass[j] / wsum);
      pos[i * 3] -= nx * ci; pos[i * 3 + 1] -= ny * ci; pos[i * 3 + 2] -= nz * ci;
      pos[j * 3] += nx * cj; pos[j * 3 + 1] += ny * cj; pos[j * 3 + 2] += nz * cj;
      const vn = (vel[j * 3] - vel[i * 3]) * nx
        + (vel[j * 3 + 1] - vel[i * 3 + 1]) * ny
        + (vel[j * 3 + 2] - vel[i * 3 + 2]) * nz;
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

const _local = new Float32Array(16);
function fromTRSInto(out, oo, t, to) {
  let x = t[to + 3], y = t[to + 4], z = t[to + 5], w = t[to + 6];
  const ql = Math.sqrt(x * x + y * y + z * z + w * w);
  if (!(ql >= 1e-6)) { x = 0; y = 0; z = 0; w = 1; }
  else { x /= ql; y /= ql; z /= ql; w /= ql; }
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
  const n = Math.min(
    Math.floor(f32len(trs) / 10), f32len(parents), Math.floor(f32len(world) / 16),
  );
  for (let i = 0; i < n; i++) {
    fromTRSInto(_local, 0, trs, i * 10);
    const p = parents[i];
    if (p >= 0 && p < i) matMulInto(world, i * 16, world, p * 16, _local, 0);
    else world.set(_local, i * 16);
  }
  return n;
}

function jsSkinPalette(boneWorld, inverseBind, palette) {
  const b = Math.min(
    Math.floor(f32len(boneWorld) / 16),
    Math.floor(f32len(inverseBind) / 16),
    Math.floor(f32len(palette) / 16),
  );
  for (let i = 0; i < b; i++) matMulInto(palette, i * 16, boneWorld, i * 16, inverseBind, i * 16);
  return b;
}

function jsSkinVertices(pos, norm, indices, weights, palette, outPos, outNorm) {
  const bones = Math.floor(f32len(palette) / 16);
  const v = Math.min(
    Math.floor(f32len(pos) / 3), Math.floor(f32len(norm) / 3),
    Math.floor(f32len(indices) / 4), Math.floor(f32len(weights) / 4),
    Math.floor(f32len(outPos) / 3), Math.floor(f32len(outNorm) / 3),
  );
  if (bones === 0) return 0;
  for (let i = 0; i < v; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const nx = norm[i * 3], ny = norm[i * 3 + 1], nz = norm[i * 3 + 2];
    const wsum = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3];
    if (!(Math.abs(wsum) > 1e-8)) {
      outPos[i * 3] = px; outPos[i * 3 + 1] = py; outPos[i * 3 + 2] = pz;
      outNorm[i * 3] = nx; outNorm[i * 3 + 1] = ny; outNorm[i * 3 + 2] = nz;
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
    outPos[i * 3] = ox; outPos[i * 3 + 1] = oy; outPos[i * 3 + 2] = oz;
    const nl = Math.sqrt(onx * onx + ony * ony + onz * onz);
    if (nl > 1e-8) {
      outNorm[i * 3] = onx / nl; outNorm[i * 3 + 1] = ony / nl; outNorm[i * 3 + 2] = onz / nl;
    } else {
      outNorm[i * 3] = nx; outNorm[i * 3 + 1] = ny; outNorm[i * 3 + 2] = nz;
    }
  }
  return v;
}

/** Pure-JS kernels (fallback + reference). Layouts documented in rust/src/lib.rs. */
export const jsKernels = Object.freeze({
  particlesStep: jsParticlesStep,
  physicsSpheres: jsPhysicsSpheres,
  worldMatrices: jsWorldMatrices,
  skinPalette: jsSkinPalette,
  skinVertices: jsSkinVertices,
});

// ------------------------------------------------------------- WASM core

const VIEW_CTORS = { f32: Float32Array, i32: Int32Array, u32: Uint32Array };

export class WasmBuffer {
  constructor(core, kind, length) {
    this._core = core;
    this.kind = kind;
    this.length = length;
    this.bytes = length * 4;
    this.ptr = core._exports.four_alloc(this.bytes);
    if (!this.ptr && this.bytes > 0) throw new Error('Four.js WASM: allocation failed');
    this._freed = false;
  }
  /** Fresh view over WASM memory. Re-fetch after any allocation. */
  view() {
    if (this._freed) throw new Error('Four.js WASM: buffer already freed');
    return new VIEW_CTORS[this.kind](this._core._exports.memory.buffer, this.ptr, this.length);
  }
  free() {
    if (this._freed) return;
    this._freed = true;
    this._core._exports.four_free(this.ptr, this.bytes);
    this.ptr = 0;
  }
}

export class FourCore {
  /**
   * @param {WebAssembly.Instance|null} instance  null => JS-only core
   * @param {object} [opts] { thresholds, force: 'auto'|'wasm'|'js', loadError }
   */
  constructor(instance = null, opts = {}) {
    this._exports = instance?.exports || null;
    this.wasmAvailable = !!this._exports;
    this.backend = this.wasmAvailable ? 'wasm' : 'js';
    this.loadError = opts.loadError || null;
    this.force = opts.force || 'auto';
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...(opts.thresholds || {}) };
    this.stats = { wasmCalls: 0, jsCalls: 0 };
    this._scratch = new Map(); // slot -> {ptr, bytes}
    const self = this;
    // Zero-copy path on persistent WasmBuffers. Requires wasmAvailable.
    this.ptr = Object.freeze({
      particlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, n, dt, wind, time) {
        self._requireWasm();
        return self._exports.four_particles_step(
          pos.ptr, vel.ptr, life.ptr, grav.ptr, drag.ptr, swirl.ptr, turb.ptr,
          seed.ptr, center.ptr, n, dt, wind?.[0] || 0, wind?.[1] || 0, wind?.[2] || 0, time || 0,
        );
      },
      physicsSpheres(pos, vel, radius, invMass, n, dt, opts = {}) {
        self._requireWasm();
        const g = opts.gravity || [0, -9.81, 0];
        self._exports.four_physics_spheres(
          pos.ptr, vel.ptr, radius.ptr, invMass.ptr, n, dt,
          g[0], g[1], g[2],
          Number.isFinite(opts.groundY) ? opts.groundY : 0,
          opts.restitution || 0, opts.friction || 0,
        );
      },
      worldMatrices(trs, parents, world, n) {
        self._requireWasm();
        self._exports.four_world_matrices(trs.ptr, parents.ptr, world.ptr, n);
      },
      skinPalette(boneWorld, inverseBind, palette, bones) {
        self._requireWasm();
        self._exports.four_skin_palette(boneWorld.ptr, inverseBind.ptr, palette.ptr, bones);
      },
      skinVertices(pos, norm, indices, weights, palette, bones, outPos, outNorm, v) {
        self._requireWasm();
        self._exports.four_skin_vertices(
          pos.ptr, norm.ptr, indices.ptr, weights.ptr, palette.ptr, bones,
          outPos.ptr, outNorm.ptr, v,
        );
      },
    });
  }

  _requireWasm() {
    if (!this.wasmAvailable) {
      throw new Error(`Four.js WASM: zero-copy path needs the WASM module (${this.loadError || 'not loaded'}); use the high-level methods for the JS fallback`);
    }
  }

  _useWasm(kernel, n) {
    if (!this.wasmAvailable || this.force === 'js') return false;
    if (this.force === 'wasm') return true;
    return n >= this.thresholds[kernel];
  }

  allocF32(length) { this._requireWasm(); return new WasmBuffer(this, 'f32', length); }
  allocI32(length) { this._requireWasm(); return new WasmBuffer(this, 'i32', length); }
  allocU32(length) { this._requireWasm(); return new WasmBuffer(this, 'u32', length); }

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
      if (!s.ptr && bytes > 0) throw new Error('Four.js WASM: scratch allocation failed');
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
    const n = Math.min(
      f32len(life), f32len(grav), f32len(drag), f32len(swirl), f32len(turb), f32len(seed),
      Math.floor(f32len(pos) / 3), Math.floor(f32len(vel) / 3), Math.floor(f32len(center) / 3),
    );
    if (!this._useWasm('particles', n)) {
      this.stats.jsCalls++;
      return jsParticlesStep(pos, vel, life, grav, drag, swirl, turb, seed, center, dt, wind, time);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot('pPos', n * 12), pVel = this._slot('pVel', n * 12);
    const pLife = this._slot('pLife', n * 4), pGrav = this._slot('pGrav', n * 4);
    const pDrag = this._slot('pDrag', n * 4), pSwirl = this._slot('pSwirl', n * 4);
    const pTurb = this._slot('pTurb', n * 4), pSeed = this._slot('pSeed', n * 4);
    const pCenter = this._slot('pCenter', n * 12);
    this._copyIn(pPos, pos, n * 3); this._copyIn(pVel, vel, n * 3);
    this._copyIn(pLife, life, n); this._copyIn(pGrav, grav, n);
    this._copyIn(pDrag, drag, n); this._copyIn(pSwirl, swirl, n);
    this._copyIn(pTurb, turb, n); this._copyIn(pSeed, seed, n);
    this._copyIn(pCenter, center, n * 3);
    const alive = this._exports.four_particles_step(
      pPos, pVel, pLife, pGrav, pDrag, pSwirl, pTurb, pSeed, pCenter,
      n, dt, wind?.[0] || 0, wind?.[1] || 0, wind?.[2] || 0, time || 0,
    );
    this._copyOut(pos, pPos, n * 3);
    this._copyOut(vel, pVel, n * 3);
    this._copyOut(life, pLife, n);
    return alive;
  }

  physicsSpheres(pos, vel, radius, invMass, dt, opts = {}) {
    const n = Math.min(
      f32len(radius), f32len(invMass),
      Math.floor(f32len(pos) / 3), Math.floor(f32len(vel) / 3),
    );
    if (!this._useWasm('physics', n)) {
      this.stats.jsCalls++;
      return jsPhysicsSpheres(pos, vel, radius, invMass, dt, opts);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot('bPos', n * 12), pVel = this._slot('bVel', n * 12);
    const pRad = this._slot('bRad', n * 4), pInv = this._slot('bInv', n * 4);
    this._copyIn(pPos, pos, n * 3); this._copyIn(pVel, vel, n * 3);
    this._copyIn(pRad, radius, n); this._copyIn(pInv, invMass, n);
    const g = opts.gravity || [0, -9.81, 0];
    this._exports.four_physics_spheres(
      pPos, pVel, pRad, pInv, n, dt, g[0], g[1], g[2],
      Number.isFinite(opts.groundY) ? opts.groundY : 0,
      opts.restitution || 0, opts.friction || 0,
    );
    this._copyOut(pos, pPos, n * 3);
    this._copyOut(vel, pVel, n * 3);
  }

  worldMatrices(trs, parents, world) {
    const n = Math.min(
      Math.floor(f32len(trs) / 10), f32len(parents), Math.floor(f32len(world) / 16),
    );
    if (!this._useWasm('worldMatrices', n)) {
      this.stats.jsCalls++;
      return jsWorldMatrices(trs, parents, world);
    }
    this.stats.wasmCalls++;
    const pTrs = this._slot('wTrs', n * 40);
    const pPar = this._slot('wPar', n * 4);
    const pWorld = this._slot('wWorld', n * 64);
    this._copyIn(pTrs, trs, n * 10);
    this._copyIn(pPar, parents, n);
    this._exports.four_world_matrices(pTrs, pPar, pWorld, n);
    this._copyOut(world, pWorld, n * 16);
    return n;
  }

  skinPalette(boneWorld, inverseBind, palette) {
    const b = Math.min(
      Math.floor(f32len(boneWorld) / 16),
      Math.floor(f32len(inverseBind) / 16),
      Math.floor(f32len(palette) / 16),
    );
    if (!this._useWasm('skinPalette', b)) {
      this.stats.jsCalls++;
      return jsSkinPalette(boneWorld, inverseBind, palette);
    }
    this.stats.wasmCalls++;
    const pBw = this._slot('sBw', b * 64);
    const pIb = this._slot('sIb', b * 64);
    const pPal = this._slot('sPal', b * 64);
    this._copyIn(pBw, boneWorld, b * 16);
    this._copyIn(pIb, inverseBind, b * 16);
    this._exports.four_skin_palette(pBw, pIb, pPal, b);
    this._copyOut(palette, pPal, b * 16);
    return b;
  }

  skinVertices(pos, norm, indices, weights, palette, outPos, outNorm) {
    const v = Math.min(
      Math.floor(f32len(pos) / 3), Math.floor(f32len(norm) / 3),
      Math.floor(f32len(indices) / 4), Math.floor(f32len(weights) / 4),
      Math.floor(f32len(outPos) / 3), Math.floor(f32len(outNorm) / 3),
    );
    const bones = Math.floor(f32len(palette) / 16);
    if (!this._useWasm('skinVertices', v)) {
      this.stats.jsCalls++;
      return jsSkinVertices(pos, norm, indices, weights, palette, outPos, outNorm);
    }
    this.stats.wasmCalls++;
    const pPos = this._slot('vPos', v * 12), pNorm = this._slot('vNorm', v * 12);
    const pIdx = this._slot('vIdx', v * 16), pW = this._slot('vW', v * 16);
    const pPal = this._slot('vPal', bones * 64);
    const pOutP = this._slot('vOutP', v * 12), pOutN = this._slot('vOutN', v * 12);
    this._copyIn(pPos, pos, v * 3); this._copyIn(pNorm, norm, v * 3);
    this._copyIn(pIdx, indices, v * 4); this._copyIn(pW, weights, v * 4);
    this._copyIn(pPal, palette, bones * 16);
    this._exports.four_skin_vertices(pPos, pNorm, pIdx, pW, pPal, bones, pOutP, pOutN, v);
    this._copyOut(outPos, pOutP, v * 3);
    this._copyOut(outNorm, pOutN, v * 3);
    return v;
  }
}

// ------------------------------------------------------------------ loaders

function validateInstance(instance) {
  const e = instance?.exports;
  const required = [
    'memory', 'four_version', 'four_alloc', 'four_free',
    'four_particles_step', 'four_physics_spheres', 'four_world_matrices',
    'four_skin_palette', 'four_skin_vertices',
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

/** JS-only core (no WASM attempt). Always works, everywhere. */
export function createJsCore(opts = {}) {
  return new FourCore(null, { ...opts, loadError: opts.loadError || 'JS core requested' });
}

/**
 * Instantiate from bytes / ArrayBuffer / WebAssembly.Module.
 * Never throws: on any failure returns a JS core with `loadError` set.
 */
export async function createCoreFromBytes(source, opts = {}) {
  try {
    if (typeof WebAssembly === 'undefined') throw new Error('WebAssembly unavailable');
    const { instance } = source instanceof WebAssembly.Module
      ? { instance: await WebAssembly.instantiate(source, {}) }
      : await WebAssembly.instantiate(source, {});
    return new FourCore(validateInstance(instance), opts);
  } catch (err) {
    return createJsCore({ ...opts, loadError: String(err?.message || err) });
  }
}

/**
 * Load the WASM core. `source` may be:
 *   - undefined: fetch `four_core.wasm` next to this module (dist layout),
 *     falling back to `../rust/four_core.wasm` (repo dev layout);
 *   - a URL string / URL: fetched (streaming compile when possible);
 *   - bytes / ArrayBuffer / Module: see createCoreFromBytes.
 * Never throws: failures return a JS core with `loadError` set, so the
 * engine runs identically (just without WASM acceleration).
 */
export async function loadWasmCore(source, opts = {}) {
  if (source && typeof source !== 'string' && !(source instanceof URL)) {
    return createCoreFromBytes(source, opts);
  }
  if (!source) {
    // Embedded bytes: zero fetches, works from the single-file bundle,
    // file:// pages, and text-only distribution channels.
    const embedded = await createCoreFromBytes(embeddedBytes(), opts);
    if (embedded.wasmAvailable) return embedded;
  }
  const urls = source
    ? [String(source)]
    : [
        new URL('./four_core.wasm', import.meta.url).href,
        new URL('../rust/four_core.wasm', import.meta.url).href,
      ];
  let lastError = 'no source';
  for (const url of urls) {
    try {
      if (typeof fetch !== 'function') throw new Error('fetch unavailable; pass WASM bytes');
      let instance;
      if (typeof WebAssembly !== 'undefined' && WebAssembly.instantiateStreaming) {
        try {
          ({ instance } = await WebAssembly.instantiateStreaming(fetch(url), {}));
        } catch {
          // Wrong MIME type / no streaming: fall through to bytes path.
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
