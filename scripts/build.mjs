import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';

const outdir = 'dist';
mkdirSync(outdir, { recursive: true });
mkdirSync(`${outdir}/converter`, { recursive: true });
copyFileSync('src/converter/convert.py', `${outdir}/converter/convert.py`);

const banner = {
  js: '/* Four.js v1.0.0 — MIT License — https://github.com/NinjaSin150/Four.js */',
};

const common = {
  entryPoints: ['src/index.js'],
  bundle: true,
  target: ['es2020'],
  legalComments: 'none',
  banner,
  logLevel: 'info',
};

const results = await Promise.all([
  build({ ...common, format: 'esm', minify: false, write: false, outfile: `${outdir}/four.js` }),
  build({ ...common, format: 'esm', minify: true, write: false, outfile: `${outdir}/four.min.js` }),
  build({ ...common, format: 'iife', globalName: 'Four', minify: false, write: false, outfile: `${outdir}/four.global.js` }),
  build({ ...common, format: 'iife', globalName: 'Four', minify: true, write: false, outfile: `${outdir}/four.global.min.js` }),
]);

const files = ['four.js', 'four.min.js', 'four.global.js', 'four.global.min.js'];
for (let i = 0; i < results.length; i++) {
  const text = results[i].outputFiles[0].text;
  writeFileSync(`${outdir}/${files[i]}`, text);
  console.log(`${files[i]}  ${(text.length / 1024).toFixed(1)} kB`);
}

// Global build also exposes window.FOUR (the ESM build sets it on import).
const globalPath = `${outdir}/four.global.js`;
const globalSrc = readFileSync(globalPath, 'utf8');
writeFileSync(globalPath, globalSrc + '\nif (typeof window !== "undefined") { window.FOUR = window.FOUR || Four; window.Four = Four; }\n');
