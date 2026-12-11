import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs';

const outdir = 'dist';
mkdirSync(outdir, { recursive: true });
mkdirSync(`${outdir}/converter`, { recursive: true });
copyFileSync('src/converter/convert.py', `${outdir}/converter/convert.py`);

const VERSION = '1.3.0';

const banner = {
  js: `/* Four.js v${VERSION} — MIT License — https://github.com/NinjaSin150/Four.js */`,
};

const common = {
  bundle: true,
  target: ['es2020'],
  legalComments: 'none',
  banner,
  logLevel: 'info',
};

// Wasm speed core: keep the built binary next to the bundle (committed; CI
// rebuilds JS bundles only). If cargo is unavailable this file simply stays.
if (existsSync('dist/four_core.wasm')) {
  console.log(`four_core.wasm  ${(readFileSync('dist/four_core.wasm').length / 1024).toFixed(1)} kB (kept)`);
}

const results = await Promise.all([
  build({ ...common, entryPoints: ['src/index.js'], format: 'esm', minify: false, write: false, outfile: `${outdir}/four.js` }),
  build({ ...common, entryPoints: ['src/index.js'], format: 'esm', minify: true, write: false, outfile: `${outdir}/four.min.js` }),
  build({ ...common, entryPoints: ['src/index.js'], format: 'iife', globalName: 'Four', minify: false, write: false, outfile: `${outdir}/four.global.js` }),
  build({ ...common, entryPoints: ['src/index.js'], format: 'iife', globalName: 'Four', minify: true, write: false, outfile: `${outdir}/four.global.min.js` }),
  // Drop-in Three.js compatibility shim — npm subpath `four.js/three-compat`
  build({ ...common, entryPoints: ['src/three-compat-entry.js'], format: 'esm', minify: false, write: false, outfile: `${outdir}/three-compat.js` }),
  build({ ...common, entryPoints: ['src/three-compat-entry.js'], format: 'esm', minify: true, write: false, outfile: `${outdir}/three-compat.min.js` }),
]);

const files = ['four.js', 'four.min.js', 'four.global.js', 'four.global.min.js', 'three-compat.js', 'three-compat.min.js'];
let total = 0;
for (let i = 0; i < results.length; i++) {
  const text = results[i].outputFiles[0].text;
  writeFileSync(`${outdir}/${files[i]}`, text);
  const kb = text.length / 1024;
  total += kb;
  console.log(`${files[i]}  ${kb.toFixed(1)} kB`);
}
console.log(`total JS  ${total.toFixed(1)} kB`);

// Global build also exposes window.FOUR (the ESM build sets it on import).
const globalPath = `${outdir}/four.global.js`;
const globalSrc = readFileSync(globalPath, 'utf8');
writeFileSync(globalPath, globalSrc + '\nif (typeof window !== "undefined") { window.FOUR = window.FOUR || Four; window.Four = Four; }\n');
