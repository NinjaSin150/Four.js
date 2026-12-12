// Shared WASM-vs-JS benchmark harness (Node + headless Chromium).
// Pure module: imports only src/wasm.js, so the browser runner can load
// this exact file over HTTP and run identical workloads.
// Methodology: deterministic seeded data; warmup runs; the three paths
// are measured interleaved in rotating order (11 rounds, each sample
// ~30ms of repeated calls) and the MINIMUM per-call time is reported —
// on a shared/contended CPU the minimum is the least-contaminated
// estimate, medians mostly measure other tenants. Stateful kernels
// (particles/physics) reset their mutable buffers from a snapshot
// before every call on every path equally — otherwise f32-vs-f64
// divergence makes the workloads themselves diverge (chaotic sphere
// collisions) and the comparison meaningless. The reset memcpy is
// small next to the kernel and identical across paths; matrix/skin
// outputs are idempotent and need no reset. The WASM copy path
// includes copy-in + kernel + copy-out; the ptr path is zero-copy on
// buffers already resident in WASM memory.
import { jsKernels } from '../src/wasm.js';

export function makeRng(seed = 123456789) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function fill(arr, rng, lo, hi) {
  for (let i = 0; i < arr.length; i++) arr[i] = lo + rng() * (hi - lo);
  return arr;
}

export function makeWorkloads() {
  return [
    {
      kernel: 'particles',
      sizes: [64, 256, 1024, 4096, 16384, 65536],
      setup(n) {
        const rng = makeRng(11);
        const pos = fill(new Float32Array(n * 3), rng, -10, 10);
        const vel = fill(new Float32Array(n * 3), rng, -5, 5);
        const life = new Float32Array(n).fill(1e9);
        const grav = new Float32Array(n).fill(-6);
        const drag = new Float32Array(n).fill(0.98);
        const swirl = fill(new Float32Array(n), rng, -0.5, 0.5);
        const turb = fill(new Float32Array(n), rng, 0, 2);
        const seed = fill(new Float32Array(n), rng, 0, 100);
        const center = fill(new Float32Array(n * 3), rng, -2, 2);
        const args = [pos, vel, life, grav, drag, swirl, turb, seed, center];
        const snap = [pos.slice(), vel.slice(), life.slice()];
        const reset = () => { pos.set(snap[0]); vel.set(snap[1]); life.set(snap[2]); };
        return {
          args,
          js: () => { reset(); jsKernels.particlesStep(...args, 1 / 60, [0.5, 0, -0.25], 1.234); },
          copy: (core) => { reset(); core.particlesStep(...args, 1 / 60, [0.5, 0, -0.25], 1.234); },
          ptrSetup(core) {
            const bufs = args.map((a) => {
              const b = core.allocF32(a.length);
              b.view().set(a);
              return b;
            });
            return {
              run: () => {
                bufs[0].view().set(snap[0]); bufs[1].view().set(snap[1]); bufs[2].view().set(snap[2]);
                core.ptr.particlesStep(...bufs, n, 1 / 60, [0.5, 0, -0.25], 1.234);
              },
              free: () => bufs.forEach((b) => b.free()),
            };
          },
        };
      },
    },
    {
      kernel: 'physics',
      sizes: [16, 64, 128, 256, 512, 1024],
      setup(n) {
        const rng = makeRng(22);
        const pos = new Float32Array(n * 3);
        const side = Math.ceil(Math.cbrt(n));
        for (let i = 0; i < n; i++) {
          pos[i * 3] = (i % side) * 0.9 + rng() * 0.1;
          pos[i * 3 + 1] = (Math.floor(i / side) % side) * 0.9 + 2 + rng() * 0.1;
          pos[i * 3 + 2] = Math.floor(i / (side * side)) * 0.9 + rng() * 0.1;
        }
        const vel = fill(new Float32Array(n * 3), rng, -1, 1);
        const radius = new Float32Array(n).fill(0.5);
        const invMass = new Float32Array(n).fill(1);
        const opts = { gravity: [0, -9.81, 0], groundY: 0, restitution: 0.3, friction: 0.1 };
        const args = [pos, vel, radius, invMass];
        const snap = [pos.slice(), vel.slice()];
        const reset = () => { pos.set(snap[0]); vel.set(snap[1]); };
        return {
          args,
          js: () => { reset(); jsKernels.physicsSpheres(...args, 1 / 60, opts); },
          copy: (core) => { reset(); core.physicsSpheres(...args, 1 / 60, opts); },
          ptrSetup(core) {
            const bufs = args.map((a) => {
              const b = core.allocF32(a.length);
              b.view().set(a);
              return b;
            });
            return {
              run: () => {
                bufs[0].view().set(snap[0]); bufs[1].view().set(snap[1]);
                core.ptr.physicsSpheres(...bufs, n, 1 / 60, opts);
              },
              free: () => bufs.forEach((b) => b.free()),
            };
          },
        };
      },
    },
    {
      kernel: 'worldMatrices',
      sizes: [16, 64, 256, 1024, 4096, 16384],
      setup(n) {
        const rng = makeRng(33);
        const trs = new Float32Array(n * 10);
        for (let i = 0; i < n; i++) {
          trs[i * 10] = rng() * 2 - 1;
          trs[i * 10 + 1] = rng() * 2 - 1;
          trs[i * 10 + 2] = rng() * 2 - 1;
          const ax = rng() - 0.5, ay = rng() - 0.5, az = rng() - 0.5, aw = rng();
          const l = Math.hypot(ax, ay, az, aw) || 1;
          trs[i * 10 + 3] = ax / l; trs[i * 10 + 4] = ay / l;
          trs[i * 10 + 5] = az / l; trs[i * 10 + 6] = aw / l;
          trs[i * 10 + 7] = trs[i * 10 + 8] = trs[i * 10 + 9] = 1;
        }
        const parents = new Int32Array(n);
        parents[0] = -1;
        for (let i = 1; i < n; i++) parents[i] = Math.floor(rng() * i);
        const world = new Float32Array(n * 16);
        const args = [trs, parents, world];
        return {
          args,
          js: () => jsKernels.worldMatrices(...args),
          copy: (core) => core.worldMatrices(...args),
          ptrSetup(core) {
            const bTrs = core.allocF32(trs.length); bTrs.view().set(trs);
            const bPar = core.allocI32(parents.length); bPar.view().set(parents);
            const bWorld = core.allocF32(world.length);
            return {
              run: () => core.ptr.worldMatrices(bTrs, bPar, bWorld, n),
              free: () => { bTrs.free(); bPar.free(); bWorld.free(); },
            };
          },
        };
      },
    },
    {
      kernel: 'skinPalette',
      sizes: [16, 64, 128, 256, 1024],
      setup(n) {
        const rng = makeRng(44);
        const boneWorld = fill(new Float32Array(n * 16), rng, -1, 1);
        const inverseBind = fill(new Float32Array(n * 16), rng, -1, 1);
        const palette = new Float32Array(n * 16);
        const args = [boneWorld, inverseBind, palette];
        return {
          args,
          js: () => jsKernels.skinPalette(...args),
          copy: (core) => core.skinPalette(...args),
          ptrSetup(core) {
            const bufs = args.map((a) => {
              const b = core.allocF32(a.length);
              b.view().set(a);
              return b;
            });
            return {
              run: () => core.ptr.skinPalette(...bufs, n),
              free: () => bufs.forEach((b) => b.free()),
            };
          },
        };
      },
    },
    {
      kernel: 'skinVertices',
      sizes: [256, 1024, 4096, 16384, 65536, 262144],
      setup(n) {
        const rng = makeRng(55);
        const bones = 64;
        const pos = fill(new Float32Array(n * 3), rng, -2, 2);
        const norm = fill(new Float32Array(n * 3), rng, -1, 1);
        const indices = new Uint32Array(n * 4);
        const weights = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          let sum = 0;
          for (let k = 0; k < 4; k++) {
            indices[i * 4 + k] = Math.floor(rng() * bones);
            weights[i * 4 + k] = rng();
            sum += weights[i * 4 + k];
          }
          for (let k = 0; k < 4; k++) weights[i * 4 + k] /= sum;
        }
        const palette = fill(new Float32Array(bones * 16), rng, -0.5, 0.5);
        for (let b = 0; b < bones; b++) palette[b * 16 + 15] = 1;
        const outPos = new Float32Array(n * 3);
        const outNorm = new Float32Array(n * 3);
        const args = [pos, norm, indices, weights, palette, outPos, outNorm];
        return {
          args,
          js: () => jsKernels.skinVertices(...args),
          copy: (core) => core.skinVertices(...args),
          ptrSetup(core) {
            const mk = (a, alloc) => {
              const b = alloc(a.length);
              b.view().set(a);
              return b;
            };
            const bufs = [
              mk(pos, (l) => core.allocF32(l)), mk(norm, (l) => core.allocF32(l)),
              mk(indices, (l) => core.allocU32(l)), mk(weights, (l) => core.allocF32(l)),
              mk(palette, (l) => core.allocF32(l)),
              core.allocF32(outPos.length), core.allocF32(outNorm.length),
            ];
            return {
              run: () => core.ptr.skinVertices(
                bufs[0], bufs[1], bufs[2], bufs[3], bufs[4], bones, bufs[5], bufs[6], n,
              ),
              free: () => bufs.forEach((b) => b.free()),
            };
          },
        };
      },
    },
  ];
}

const now = () => performance.now();

/** Calibrate iterations so one sample takes ~30ms. */
function calibrate(fn) {
  fn(); fn(); // warmup (JIT / WASM tier-up)
  let iters = 1;
  while (iters <= 1 << 20) {
    const t0 = now();
    for (let i = 0; i < iters; i++) fn();
    const elapsed = now() - t0;
    if (elapsed >= 30) break;
    iters *= elapsed < 1 ? 16 : elapsed < 8 ? 4 : 2;
  }
  return iters;
}

function sample(fn, iters) {
  const t0 = now();
  for (let i = 0; i < iters; i++) fn();
  return (now() - t0) / iters;
}

/**
 * Run all workloads against a WASM core (force:'wasm' for the copy path).
 * Returns rows: {kernel, n, jsMs, wasmCopyMs, wasmPtrMs, copySpeedup, ptrSpeedup}
 */
export function runBenchmark(core) {
  const rows = [];
  for (const w of makeWorkloads()) {
    for (const n of w.sizes) {
      const jsWork = w.setup(n);
      const copyWork = w.setup(n);
      const ptrWork = w.setup(n);
      const ptr = ptrWork.ptrSetup(core);
      const paths = [
        { key: 'jsMs', fn: jsWork.js },
        { key: 'wasmCopyMs', fn: () => copyWork.copy(core) },
        { key: 'wasmPtrMs', fn: ptr.run },
      ];
      for (const p of paths) { p.iters = calibrate(p.fn); p.best = Infinity; }
      for (let round = 0; round < 11; round++) {
        for (let k = 0; k < paths.length; k++) {
          const p = paths[(k + round) % paths.length];
          p.best = Math.min(p.best, sample(p.fn, p.iters));
        }
      }
      ptr.free();
      const row = { kernel: w.kernel, n };
      for (const p of paths) row[p.key] = p.best;
      row.copySpeedup = row.jsMs / row.wasmCopyMs;
      row.ptrSpeedup = row.jsMs / row.wasmPtrMs;
      rows.push(row);
    }
  }
  return rows;
}
