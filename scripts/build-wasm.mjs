// Four.js — build the Rust core to WebAssembly.
//   node scripts/build-wasm.mjs           release build -> rust/four_core.wasm
//   node scripts/build-wasm.mjs --simd    +simd128 (faster where supported;
//                                         module will not instantiate on
//                                         engines without WASM SIMD — the
//                                         JS fallback in src/wasm.js covers
//                                         them, but they lose all WASM)
//   node scripts/build-wasm.mjs --check   verify exports/ABI of the artifact
//
// Raw wasm32-unknown-unknown + hand-written glue (src/wasm.js); no
// wasm-bindgen / wasm-pack needed. Requires a Rust toolchain with the
// wasm32 target:
//   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | \
//     sh -s -- -y --profile minimal --target wasm32-unknown-unknown
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const crateDir = join(root, 'rust');
const artifact = join(crateDir, 'four_core.wasm');
const built = join(crateDir, 'target', 'wasm32-unknown-unknown', 'release', 'four_core.wasm');
const args = new Set(process.argv.slice(2));

function findCargo() {
  const candidates = [
    process.env.CARGO,
    join(homedir(), '.cargo', 'bin', 'cargo'),
    'cargo',
  ].filter(Boolean);
  for (const c of candidates) {
    const r = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return { cargo: c, version: r.stdout.trim() };
  }
  return null;
}

async function check() {
  if (!existsSync(artifact)) {
    console.error(`build-wasm: ${artifact} missing — run without --check first`);
    process.exit(1);
  }
  const bytes = readFileSync(artifact);
  const mod = await WebAssembly.compile(bytes);
  const exports = WebAssembly.Module.exports(mod).map((e) => e.name).sort();
  const imports = WebAssembly.Module.imports(mod);
  const instance = await WebAssembly.instantiate(mod, {});
  const version = instance.exports.four_version();
  console.log(`four_core.wasm  ${(bytes.length / 1024).toFixed(1)} KiB  ABI v${version}`);
  console.log(`exports: ${exports.join(', ')}`);
  console.log(`imports: ${imports.length ? JSON.stringify(imports) : '(none)'}`);
  const required = ['memory', 'four_version', 'four_alloc', 'four_free',
    'four_particles_step', 'four_physics_spheres', 'four_world_matrices',
    'four_skin_palette', 'four_skin_vertices'];
  const missing = required.filter((n) => !exports.includes(n));
  if (missing.length || version !== 1) {
    console.error(`build-wasm: FAIL missing=[${missing}] version=${version}`);
    process.exit(1);
  }
  console.log('build-wasm: OK');
}

if (args.has('--check')) {
  await check();
} else {
  const found = findCargo();
  if (!found) {
    console.error('build-wasm: cargo not found. Install the minimal Rust toolchain:');
    console.error("  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --target wasm32-unknown-unknown");
    console.error('The engine still runs: src/wasm.js falls back to identical pure-JS kernels.');
    process.exit(1);
  }
  console.log(`build-wasm: ${found.version}`);
  const env = { ...process.env };
  if (args.has('--simd')) {
    env.RUSTFLAGS = `${env.RUSTFLAGS || ''} -C target-feature=+simd128`.trim();
    console.log('build-wasm: SIMD128 enabled');
  }
  const r = spawnSync(found.cargo,
    ['build', '--release', '--target', 'wasm32-unknown-unknown'],
    { cwd: crateDir, env, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('build-wasm: cargo build failed (is the wasm32-unknown-unknown target installed? `rustup target add wasm32-unknown-unknown`)');
    process.exit(r.status ?? 1);
  }
  copyFileSync(built, artifact);
  console.log(`four_core.wasm  ${(statSync(artifact).size / 1024).toFixed(1)} KiB -> rust/four_core.wasm`);
  await check();
}
