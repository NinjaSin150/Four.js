# Four.js Rust/WASM core

Batched heavy-math kernels in Rust, compiled to raw WebAssembly, behind
the normal Four.js JS API (`src/wasm.js`). The JS layer owns canvas /
renderer / DOM; Rust owns only typed-array math. Every kernel has an
identical pure-JS twin in `src/wasm.js`, so the engine runs unchanged
where WASM is unavailable, blocked, or slower at a given batch size.

## Why raw wasm32, not wasm-bindgen

Every kernel signature is "pointers into linear memory + count +
scalars". There are no strings, objects, or callbacks crossing the
boundary, so wasm-bindgen/wasm-pack would add a toolchain dependency
and generated glue for zero benefit. Raw `wasm32-unknown-unknown` +
hand-written glue also lets JS place `Float32Array` views directly
over WASM memory (zero-copy persistent buffers), which is the fastest
path measured. The crate has **zero dependencies**.

## Kernels

| Kernel | Work | Layout |
|---|---|---|
| `four_particles_step` | Particle integration: drag (ParticleSystem semantics), gravity, wind, Y-swirl, seeded sine turbulence | pos/vel/center 3n; life/grav/drag/swirl/turb/seed n |
| `four_physics_spheres` | Sphere bodies: gravity, ground plane, pairwise collision impulse | pos/vel 3n; radius/invMass n. O(n²) pairs — crowds, not a PhysicsWorld replacement |
| `four_world_matrices` | Whole scene hierarchy world matrices from TRS + parent indices | trs 10n, parents i32 n, world 16n |
| `four_skin_palette` | `palette = boneWorld * inverseBind` | 16b each |
| `four_skin_vertices` | CPU skinning, 4 influences/vertex, pos + normal | 3v / 4v / palette 16b |

Matrices are column-major, quaternions `[x,y,z,w]` — same as
`src/math.js`. Clean-room original code; no third-party source.

## Build / test / benchmark

```sh
node scripts/build-wasm.mjs           # -> rust/four_core.wasm (~33 KiB)
node scripts/build-wasm.mjs --simd    # optional SIMD128 variant
node scripts/build-wasm.mjs --check   # verify exports + ABI
node rust/test-wasm.mjs               # WASM == JS equality + fallback
node rust/bench-wasm.mjs              # -> docs/wasm-benchmark.json
cargo test --release                  # native kernel unit tests
```

Toolchain (one-time, into `$HOME`):

```sh
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | \
  sh -s -- -y --profile minimal --target wasm32-unknown-unknown
```

Default artifact is scalar WASM (no SIMD) so it instantiates on any
engine with WebAssembly MVP; `--simd` trades that compatibility for
speed and relies on the JS fallback where SIMD is missing.

## Which paths are enabled

Only paths that measurably win (see `docs/wasm-benchmark.json`):
copy-path thresholds in `src/wasm.js` `DEFAULT_THRESHOLDS` —
particles ≥1024, physics ≥64, worldMatrices ≥512,
skinVertices ≥1024, skinPalette never via copy (ptr path only).
The zero-copy `core.ptr.*` API on resident buffers wins earlier
and by more; use it for per-frame systems.
