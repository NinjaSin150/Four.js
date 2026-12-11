// Four.js — Wasm speed core loader (v1.3.0).
//
// Loads `dist/four_core.wasm` (built from crates/four-wasm with fat LTO) and
// exposes zero-copy shared-memory buffers: the JS side keeps Float32Array /
// Float64Array / Uint8Array views of the module's exported linear memory and
// every kernel operates on byte offsets into that same memory — no copies.
//
// Design rules:
// - Optional by design. If the module is missing, fails to instantiate, or
//   fails its self-test, `available` is false and the pure-JS paths run with
//   identical public API. Nothing in the engine ever requires wasm.
// - Exact by default. `exact: true` (default) routes damping through imported
//   Math.exp / Math.hypot so the physics integration is BIT-IDENTICAL to the
//   JS reference — replays stay deterministic across wasm/no-wasm clients.
//   `exact: false` trades 1-ulp exp differences for ~2.5x integration speed.
// - ABI-checked. The loader refuses a core whose `four_abi()` it does not know.

let CORE = null;
let LOADING = null;

const ABI = 1;

export class WasmCore {
  constructor(instance) {
    this.exports = instance.exports;
    this.available = true;
    this.exact = true; // bit-identical mode by default
    this._byteLen = 0;
    this._f32 = null;
    this._f64 = null;
    this._u8 = null;
    this._phys = null;
    try {
      this.abi = this.exports.four_abi();
      this.version = this.exports.four_version();
      if (this.abi !== ABI) throw new Error(`ABI ${this.abi} != ${ABI}`);
      this._sync();
      if (!this._selfTest()) throw new Error('self-test mismatch');
    } catch (err) {
      this.available = false;
      this.error = err?.message || String(err);
    }
  }

  get memoryBytes() {
    return this.exports.memory.buffer.byteLength;
  }

  /** Re-create typed views whenever the wasm memory grew (old buffers detach). */
  _sync() {
    const buf = this.exports.memory.buffer;
    if (!this._f32 || buf.byteLength !== this._byteLen) {
      this._byteLen = buf.byteLength;
      this._f32 = new Float32Array(buf);
      this._f64 = new Float64Array(buf);
      this._u8 = new Uint8Array(buf);
    }
    return buf;
  }

  /** Bump-allocate `bytes`; returns the byte offset (0 = out of memory). */
  alloc(bytes) {
    this._sync();
    return this.exports.four_alloc(bytes);
  }

  /**
   * Allocate a typed region. Views are re-derived AFTER all allocations of the
   * current batch (growth detaches old buffers but offsets stay valid).
   */
  allocRegion(typed, count) {
    const bytes = count * (typed === Float32Array ? 4 : typed === Float64Array ? 8 : 1);
    const off = this.alloc(bytes || 1);
    if (!off) return null;
    this._sync();
    const view = new typed(this.exports.memory.buffer, off, count);
    return { off, view };
  }

  /** Zero-copy physics arena: SOA views sized for `n` bodies (cached by capacity). */
  physicsBuffers(n) {
    this._sync();
    if (this._phys && this._phys.cap >= n) return this._phys;
    const cap = Math.max(64, n);
    const pos = this.allocRegion(Float64Array, cap * 3);
    const vel = this.allocRegion(Float64Array, cap * 3);
    const quat = this.allocRegion(Float64Array, cap * 4);
    const angvel = this.allocRegion(Float64Array, cap * 3);
    const damp = this.allocRegion(Float64Array, cap);
    const adamp = this.allocRegion(Float64Array, cap);
    const live = this.allocRegion(Uint8Array, cap);
    if (!pos || !vel || !quat || !angvel || !damp || !adamp || !live) return null;
    this._phys = {
      cap,
      off: { pos: pos.off, vel: vel.off, quat: quat.off, angvel: angvel.off, damp: damp.off, adamp: adamp.off, live: live.off },
      pos: pos.view, vel: vel.view, quat: quat.view, angvel: angvel.view, damp: damp.view, adamp: adamp.view, live: live.view,
    };
    return this._phys;
  }

  /** Batch mat4 multiply on shared-memory views. Args are { off } regions. */
  mat4Mul(out, a, b, count = 1) {
    this._sync();
    this.exports.four_mat4_mul(out.off, a.off, b.off, count);
    return out;
  }

  /** Batch vec3 transform on shared-memory views. Args are { off } regions. */
  transformPoints(out, m, pts, count) {
    this._sync();
    this.exports.four_transform_points(out.off, m.off, pts.off, count);
    return out;
  }

  /** Batch quaternion normalize on a shared-memory view. */
  quatNormalize(quat, count) {
    this._sync();
    this.exports.four_quat_normalize(quat.off, count);
    return quat;
  }

  _selfTest() {
    try {
      // 1) identity mat4 multiply
      const a = this.allocRegion(Float32Array, 16);
      const b = this.allocRegion(Float32Array, 16);
      const o = this.allocRegion(Float32Array, 16);
      if (!a || !b || !o) return false;
      a.view.fill(0); b.view.fill(0);
      a.view[0] = a.view[5] = a.view[10] = a.view[15] = 1;
      b.view.set(a.view);
      this.mat4Mul(o, a, b, 1);
      for (let i = 0; i < 16; i++) {
        if (o.view[i] !== a.view[i]) return false;
      }
      // 2) one physics step matches the JS formula exactly (exact mode)
      const t = this.physicsBuffers(4);
      if (!t) return false;
      t.pos.fill(0); t.vel.fill(0); t.quat.fill(0); t.angvel.fill(0);
      t.pos[0] = 1; t.pos[1] = 2; t.vel[1] = -3; t.quat[3] = 0.5; t.angvel[0] = 0.7;
      t.damp[0] = 0.05; t.adamp[0] = 0.1;
      t.live.fill(0); t.live[0] = 1;
      const dt = 1 / 60;
      const live = this.exports.four_physics_integrate(dt, 0, -9.81, 0, t.off.pos, t.off.vel, t.off.damp, t.off.quat, t.off.angvel, t.off.adamp, t.off.live, 4, 1);
      if (live !== 1) return false;
      // JS reference for body 0: pos [1,2,0], vel [0,-3,0], quat [0,0,0,0.5]
      let vx = 0 + 0 * dt, vy = -3 + -9.81 * dt, vz = 0;
      const ld = Math.exp(-0.05 * dt * 60);
      vx *= ld; vy *= ld; vz *= ld;
      const px = 1 + vx * dt, py = 2 + vy * dt, pz = 0 + vz * dt;
      if (!Object.is(t.pos[0], px) || !Object.is(t.pos[1], py) || !Object.is(t.pos[2], pz)) return false;
      // 3) bump allocator grows and stays 16-aligned
      if (this.alloc(1) % 16 !== 0) return false;
      return true;
    } catch {
      return false;
    }
  }
}

async function fetchCoreBytes(explicitPath) {
  const candidates = [];
  if (explicitPath) candidates.push(new URL(explicitPath, import.meta.url));
  try {
    // Bundled/dist installs: the core sits next to the bundle.
    candidates.push(new URL('four_core.wasm', import.meta.url));
    // Dev: importing src/wasm.js directly — the built core lives in dist/.
    candidates.push(new URL('../dist/four_core.wasm', import.meta.url));
  } catch { /* import.meta.url unavailable — skip URL candidates */ }
  for (const url of candidates) {
    try {
      if (url.protocol === 'file:') {
        if (typeof process === 'undefined') continue;
        try {
          const { readFile } = await import('node:fs/promises');
          return { bytes: await readFile(url), url };
        } catch { continue; }
      }
      const res = await fetch(url);
      if (!res.ok) continue;
      return { bytes: await res.arrayBuffer(), url };
    } catch { continue; }
  }
  return null;
}

/**
 * Load (once) and verify the wasm speed core. Resolves to a WasmCore or null.
 * Never throws — a missing/broken core is just the pure-JS engine.
 */
export function loadWasmCore(opts = {}) {
  if (CORE?.available) return Promise.resolve(CORE);
  if (LOADING) return LOADING;
  LOADING = (async () => {
    try {
      const found = await fetchCoreBytes(opts.path);
      if (!found) throw new Error('four_core.wasm not found next to the bundle');
      const bytes = found.bytes;
      const mod = await WebAssembly.compile(bytes);
      const instance = new WebAssembly.Instance(mod, {
        env: {
          js_exp: Math.exp,
          js_hypot: (a, b, c, d) => Math.hypot(a, b, c, d),
          exp: Math.exp, // backstop if the fast-math symbol becomes an import
        },
      });
      const core = new WasmCore(instance);
      if (!core.available) throw new Error(core.error || 'self-test failed');
      CORE = core;
      if (!opts.silent) console.info(`Four.js: Wasm speed core online (v${(core.version / 1000).toFixed(1)} ABI ${core.abi}, ${(bytes.byteLength / 1024).toFixed(1)} kB).`);
      return CORE;
    } catch (err) {
      if (!opts.silent) console.info(`Four.js: Wasm speed core unavailable — running the pure-JS path (${err?.message || err}).`);
      return null;
    }
  })();
  return LOADING;
}

/** The loaded core, or null while unavailable. */
export function wasmCore() {
  return CORE;
}

/** Status snapshot for HUDs / diagnostics. */
export function wasmStatus() {
  if (!CORE?.available) return { enabled: false };
  return {
    enabled: true,
    abi: CORE.abi,
    version: (CORE.version / 1000).toFixed(1),
    exact: CORE.exact,
    memoryMB: +(CORE.memoryBytes / 1048576).toFixed(2),
  };
}
