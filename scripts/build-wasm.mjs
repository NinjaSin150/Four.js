#!/usr/bin/env node
// Build the Rust/Wasm speed core (crates/four-wasm) in release mode with fat
// LTO and copy it to dist/four_core.wasm. If cargo or the wasm32 target is not
// available, this exits 0 and keeps any committed binary — the engine's JS
// fallback makes the wasm core strictly optional.
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CRATE = join(ROOT, 'crates', 'four-wasm');
const OUT = join(ROOT, 'dist', 'four_core.wasm');

function cargoVersion() {
  try { return execSync('cargo --version', { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); }
  catch { return null; }
}

const cargo = cargoVersion();
if (!cargo) {
  console.log('cargo not found — keeping the existing dist/four_core.wasm (JS fallback covers everything).');
  process.exit(0);
}

try {
  execSync('rustup target add wasm32-unknown-unknown', { stdio: 'inherit' });
} catch { /* target may already be installed */ }

console.log(`Building four-wasm (${cargo}) — release, fat LTO...`);
execSync('cargo build --release --target wasm32-unknown-unknown', { cwd: CRATE, stdio: 'inherit' });

const built = join(CRATE, 'target', 'wasm32-unknown-unknown', 'release', 'four_wasm.wasm');
if (!existsSync(built)) {
  console.error('Build finished but the binary is missing — unexpected.');
  process.exit(1);
}
copyFileSync(built, OUT);
const kb = (statSync(OUT).size / 1024).toFixed(1);
console.log(`dist/four_core.wasm  ${kb} kB`);

// Smoke: instantiate and check ABI.
const bytes = readFileSync(OUT);
const mod = new WebAssembly.Module(bytes);
const imports = WebAssembly.Module.imports(mod).map((i) => `${i.module}.${i.name}`);
const instance = new WebAssembly.Instance(mod, {
  env: { js_exp: Math.exp, js_hypot: (a, b, c, d) => Math.hypot(a, b, c, d), exp: Math.exp },
});
const E = instance.exports;
if (E.four_abi() !== 1) {
  console.error(`Unexpected ABI ${E.four_abi()} — update src/wasm.js to match.`);
  process.exit(1);
}
console.log(`ABI ${E.four_abi()}, version ${(E.four_version() / 1000).toFixed(1)}, imports: ${imports.join(', ') || '(none)'}`);
