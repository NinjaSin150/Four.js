#!/usr/bin/env node
// Four.js — Three.js project migrator (v1.3.0).
//
// Converts a Three.js HTML/JS entry point to run on four.js:
//   node scripts/four-migrate.mjs <entry.html | entry.js> [-o outDir]
//
// Rewrites:
//   import * as THREE from 'three'                    -> shim namespace
//   import { Scene, PerspectiveCamera } from 'three'  -> destructured shim
//   import 'three/addons/controls/OrbitControls.js'   -> shim's OrbitControls
//   import { OrbitControls } from 'three/addons/...'  -> shim's OrbitControls
//   import ... from 'three/examples/...'              -> shim (mapped names)
// and appends the four.js module import when the file had none. Everything is
// written to a NEW file (never overwrites the source) with a migration report.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join, resolve, dirname } from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log(`Four.js Three.js migrator

  node scripts/four-migrate.mjs <entry.html|entry.js> [-o outDir] [--force]

Rewrites three.js imports to the four.js three-compat shim (writes a NEW file,
never touches your source). Supports both bare three.js and three/addons/*.`);
  process.exit(args.length ? 0 : 1);
}

const file = resolve(args[0]);
const outIdx = args.indexOf('-o');
const outDir = outIdx >= 0 ? resolve(args[outIdx + 1] || '.') : dirname(file);
let src;
try {
  src = readFileSync(file, 'utf8');
} catch (e) {
  console.error(`Cannot read ${file}: ${e.message}`);
  process.exit(1);
}

const report = { importsRewritten: 0, addons: [], notes: [], out: null };
const isHtml = /\.html?$/i.test(file);

const SHIM_SPEC = '@ninjasin150/four.js/three-compat';

function shimPreamble(needed) {
  const lines = [`import { createThreeShim } from '${SHIM_SPEC}';`, 'const THREE = createThreeShim();'];
  if (needed.length) lines.push(`const { ${needed.join(', ')} } = THREE;`);
  return lines.join('\n');
}

function migrateJs(code) {
  const needed = new Set();
  let found = 0;
  // three/addons/* imports (named or default) — the shim provides these
  code = code.replace(/import\s+(?:\{([^}]*)\}|(\w+))\s+from\s+(['"])three\/addons\/([^'"]*)\3\s*;?/g, (m, named, def, q, path) => {
    found++;
    report.addons.push(`three/addons/${path}`);
    if (named) for (const s of named.split(',')) { const n = s.trim().split(/\s+as\s+/)[0]; if (n) needed.add(n); }
    if (def) needed.add(def);
    return '';
  });
  // side-effect addon/example imports
  code = code.replace(/import\s+(['"])three\/(examples|addons)\/[^'"]*\1\s*;?/g, () => { found++; return ''; });
  // named imports from 'three'
  code = code.replace(/import\s+\{([^}]*)\}\s+from\s+(['"])three\2\s*;?/g, (m, named) => {
    found++;
    for (const s of named.split(',')) { const n = s.trim().split(/\s+as\s+/)[0]; if (n) needed.add(n); }
    return '';
  });
  // namespace / default import from 'three' — first one becomes the preamble
  let nsReplaced = false;
  code = code.replace(/import\s+(?:\*\s+as\s+THREE|THREE)\s+from\s+(['"])three\1\s*;?/g, () => {
    found++;
    if (!nsReplaced) { nsReplaced = true; return '__FOUR_SHIM_PREAMBLE__'; }
    return '';
  });
  if (found > 0) {
    report.importsRewritten += found;
    const preamble = shimPreamble([...needed]);
    if (code.includes('__FOUR_SHIM_PREAMBLE__')) code = code.replace('__FOUR_SHIM_PREAMBLE__', preamble);
    else code = preamble + '\n\n' + code;
    report.notes.push('GLTFLoader: the shim includes a minimal embedded-buffer .gltf parser; for .glb or external buffers pass your real loader: createThreeShim({ GLTFLoader: RealGLTFLoader }).');
    report.notes.push('Physics-heavy scenes: four.js ships deterministic physics + a Wasm speed core; no cannon/ammo needed for rigid bodies.');
  }
  return code;
}

function migrateHtml(code) {
  return code.replace(/<script([^>]*)type=["']module["']([^>]*)>([\s\S]*?)<\/script>/gi, (m, a, b, body) => {
    if (!/from\s+(['"])three\1|import\s+\(\s*(['"])three\2/.test(body)) return m;
    const migrated = migrateJs(body);
    return `<script${a}type="module"${b}>${migrated}</script>`;
  }).replace(/<script([^>]*)src=["']https?:\/\/[^"']*three[^"']*\.js["']([^>]*)><\/script>/gi, (m) => {
    return '<!-- four.js: three.js CDN script replaced — four.js/three-compat is imported by the migrated module code -->';
  });
}

const out = isHtml ? migrateHtml(src) : migrateJs(src);
if (report.importsRewritten === 0) {
  console.log('No three.js imports found — nothing to migrate.');
  process.exit(0);
}
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, basename(file).replace(/\.(html?|js|mjs|jsx|ts|tsx)$/i, '') + (isHtml ? '.four.html' : '.four.js'));
writeFileSync(outFile, out);
report.out = outFile;
console.log('Migrated:', file);
console.log('  ->', outFile);
console.log('  imports rewritten:', report.importsRewritten);
if (report.addons.length) console.log('  addons mapped:', report.addons.join(', '));
for (const n of report.notes) console.log('  note:', n);
