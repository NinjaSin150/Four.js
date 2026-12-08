// Four.js vs Three.js — honest, same-scene benchmark.
//
//   node scripts/benchmark.mjs [--out <path>] [--stdout] [--seconds 5]
//                              [--warmup 2] [--width 1600] [--height 900]
//                              [--scenario game|characters|all]
//                              [--fair | --mode fair|showcase]
//                              [--executable <chromium path>]
//
// Modes:
//  - showcase (default): Four.js medium post stack ON (bloom/volumetric/
//    FXAA/GI/shadows) vs Three.js plain forward. Feature sets differ —
//    Four.js does more per-frame work. This is the "what it looks like
//    out of the box" number, not a matched-feature race.
//  - fair (--fair): Four.js post stack OFF via ?fair=1 (bloom/SSAO/SSR/
//    volumetric/FXAA/GI off, 1024px shadows kept on) to match Three.js
//    plain forward + 1024px shadows. Still not identical pipelines: Four.js
//    renders to an HDR target + ACES composite pass, Three.js tone-maps in
//    its forward pass; auto-batching/LOD stay on (that is the claim being
//    measured) and Three.js gets no manual InstancedMesh.
//  --seconds sets the measured window per page (default 5). On software GL
//  frame counts are tiny and medians unreliable — the JSON flags lowSample
//  (<30 frames); use e.g. --seconds 15 for a longer, steadier window.
//
// Methodology (also printed into the JSON output):
//  - Both engines render the SAME scene spec: identical object count (89
//    meshes in the game scenario), geometry triangle counts, material count,
//    light count/positions and camera. Game spawns use the same seeded RNG
//    in both pages (?bench=1&seed=…), crashes/particles/audio/DOM score
//    updates are disabled in bench mode, and Four.js internal resolution is
//    pinned to 1.0 so both engines shade the same number of pixels.
//  - Engine optimisations stay ON — that is what is being measured: Four.js
//    auto-batching/LOD/post stack (medium preset: bloom, volumetric fog,
//    FXAA, GI, 1024px shadows) vs plain Three.js forward rendering with
//    1024px PCF-soft shadows and ACES, no post-processing, no manual
//    InstancedMesh. The feature sets are therefore NOT identical: Four.js
//    does more per-frame work. Read FPS with that in mind; draw calls and
//    triangles are reported exactly as each engine counts them
//    (Four: engine.stats, Three: renderer.info.render), which includes
//    shadow/post passes as each engine accounts for them.
//  - FPS comes from requestAnimationFrame deltas collected inside the page
//    during the measured window (after warm-up), not from either engine's
//    smoothed FPS counter.
//  - Payload is exact file bytes. The Three.js page loads
//    examples/vendor/three.module.js, which imports three.core.js, so the
//    loaded payload is the sum of both files. No minified Three.js build is
//    vendored, so a minified-vs-minified comparison is NOT reported; gzip
//    sizes of the actually-loaded files are reported instead.
//  - Headless Chromium uses ANGLE/SwiftShader (software WebGL2) unless a
//    real GPU is available. Software rasterisation exaggerates per-draw and
//    per-pixel costs; treat absolute FPS as environment-specific.
//
// Secondary flagship scenario: 100 animated/rigged characters. The primary
// comparison is the general creative scene above; Four.js is a general
// creative 3D engine, not a fight-only engine. It only runs if the Four.js
// build exposes a fighter/rig API at runtime (createFighter / Rig /
// Fighter). If it does not, the scenario is reported as skipped and the
// Three.js side is not run either (no one-sided comparison). The Three.js
// side uses 100 grouped-mesh characters (10 shared-geometry boxes each,
// rigid-bone style animation), not SkinnedMesh — see examples/game-three.html
// for why, and the fairness caveat in the JSON output.

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = {
    out: join(ROOT, 'docs/benchmark.json'),
    stdout: false,
    seconds: 5,
    warmup: 2,
    width: 1600,
    height: 900,
    scenario: 'all',
    fair: false,
    executable: process.env.CHROMIUM_PATH || null,
    seed: 1234,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--out') opts.out = resolve(next());
    else if (a === '--stdout') opts.stdout = true;
    else if (a === '--seconds') opts.seconds = Number(next());
    else if (a === '--warmup') opts.warmup = Number(next());
    else if (a === '--width') opts.width = Number(next());
    else if (a === '--height') opts.height = Number(next());
    else if (a === '--scenario') opts.scenario = next();
    else if (a === '--fair') opts.fair = true;
    else if (a === '--mode') {
      const m = next();
      if (m === 'fair') opts.fair = true;
      else if (m === 'showcase') opts.fair = false;
      else { console.error(`--mode must be fair|showcase, got "${m}"`); process.exit(2); }
    }
    else if (a === '--executable') opts.executable = next();
    else if (a === '--seed') opts.seed = Number(next());
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/benchmark.mjs [--out path] [--stdout] [--seconds N] [--warmup N] [--width N] [--height N] [--scenario game|characters|all] [--fair | --mode fair|showcase] [--executable path] [--seed N]');
      console.log('  --fair          matched-feature mode: Four.js post stack off (?fair=1), shadows on, vs Three.js plain forward.');
      console.log('  --seconds N     measured window per page (default 5; longer = steadier medians, e.g. --seconds 15).');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a} (try --help)`);
      process.exit(2);
    }
  }
  if (!['game', 'characters', 'all'].includes(opts.scenario)) {
    console.error(`--scenario must be game|characters|all, got "${opts.scenario}"`);
    process.exit(2);
  }
  for (const k of ['seconds', 'warmup', 'width', 'height']) {
    if (!Number.isFinite(opts[k]) || opts[k] <= 0) {
      console.error(`--${k} must be a positive number`);
      process.exit(2);
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const log = (...args) => console.error(...args); // stdout stays clean for --stdout JSON

// ---------- payload (exact bytes, measured from disk) ----------
function filePayload(rel) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) return { file: rel, bytes: null, gzipBytes: null, missing: true };
  const buf = readFileSync(p);
  return { file: rel, bytes: buf.length, gzipBytes: gzipSync(buf, { level: 9 }).length };
}
function payload() {
  // Files each benchmark page actually loads over the local server.
  const fourLoaded = [filePayload('dist/four.js')];
  const threeLoaded = [filePayload('examples/vendor/three.module.js'), filePayload('examples/vendor/three.core.js')];
  const sum = (list, key) => list.reduce((a, f) => a + (f[key] || 0), 0);
  return {
    four: {
      loadedFiles: fourLoaded,
      loadedBytes: sum(fourLoaded, 'bytes'),
      loadedGzipBytes: sum(fourLoaded, 'gzipBytes'),
      minified: filePayload('dist/four.min.js'),
      globalMinified: filePayload('dist/four.global.min.js'),
    },
    three: {
      loadedFiles: threeLoaded,
      loadedBytes: sum(threeLoaded, 'bytes'),
      loadedGzipBytes: sum(threeLoaded, 'gzipBytes'),
      minified: null,
      note: 'No minified Three.js build is vendored; three.module.js imports three.core.js, so loaded payload is the sum of both. Minified-vs-minified is not reported.',
    },
  };
}

// ---------- static server (ephemeral port, repo root) ----------
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.png': 'image/png', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
};
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let p = resolve(join(ROOT, '.' + urlPath));
  if (!p.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  if (urlPath.endsWith('/')) p = join(p, 'index.html');
  if (!existsSync(p) || !statSync(p).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

// ---------- browser ----------
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch (err) {
  console.error(`Playwright is not installed (node_modules/playwright missing): ${err.message}`);
  console.error('Run `npm install` first. Payload-only numbers are still printed below.');
  console.log(JSON.stringify({ payload: payload() }, null, 2));
  server.close();
  process.exit(2);
}

const LAUNCH_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
async function launch() {
  const candidates = [];
  if (opts.executable) candidates.push(opts.executable);
  candidates.push(null); // Playwright's bundled Chromium
  if (existsSync('/opt/meta-chromium/chrome')) candidates.push('/opt/meta-chromium/chrome');
  let lastErr = null;
  for (const executablePath of candidates) {
    try {
      const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(executablePath ? { executablePath } : {}) });
      return { browser, executablePath: executablePath || '(playwright bundled chromium)' };
    } catch (err) {
      lastErr = err;
      log(`Chromium launch failed${executablePath ? ` (${executablePath})` : ' (bundled)'}: ${String(err.message).split('\n')[0]}`);
    }
  }
  throw lastErr;
}

// ---------- measurement ----------
const round = (x, d = 1) => (Number.isFinite(x) ? +x.toFixed(d) : null);
function summarize(raw) {
  const ms = (raw.frameMs || []).filter((x) => Number.isFinite(x) && x > 0);
  const sorted = [...ms].sort((a, b) => a - b);
  const totalMs = ms.reduce((a, b) => a + b, 0);
  const medianMs = sorted.length ? sorted[Math.floor(sorted.length / 2)] : NaN;
  const p95Ms = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : NaN;
  const worstCount = Math.max(1, Math.floor(sorted.length * 0.01));
  const worstAvgMs = sorted.length ? sorted.slice(-worstCount).reduce((a, b) => a + b, 0) / worstCount : NaN;
  const statSummary = (list) => {
    const v = (list || []).filter((x) => Number.isFinite(x));
    if (!v.length) return { median: null, mean: null, min: null, max: null };
    const s = [...v].sort((a, b) => a - b);
    return {
      median: round(s[Math.floor(s.length / 2)], 0),
      mean: round(v.reduce((a, b) => a + b, 0) / v.length, 1),
      min: Math.min(...v),
      max: Math.max(...v),
    };
  };
  return {
    frames: ms.length,
    lowSample: ms.length < 30,
    ...(ms.length < 30 ? { sampleWarning: `Only ${ms.length} frames in the measured window — FPS/draw-call medians are unreliable; rerun on a quiet machine or with --seconds larger.` } : {}),
    measuredMs: round(totalMs, 0),
    fpsAvg: totalMs ? round((ms.length / totalMs) * 1000, 1) : null,
    fpsMedian: medianMs ? round(1000 / medianMs, 1) : null,
    frameMsMedian: round(medianMs, 2),
    frameMsP95: round(p95Ms, 2),
    fps1PercentLow: worstAvgMs ? round(1000 / worstAvgMs, 1) : null,
    drawCalls: statSummary(raw.drawCalls),
    triangles: statSummary(raw.tris),
    heapMB: raw.heapBytes ? round(raw.heapBytes / 1048576, 1) : null,
  };
}

async function measure(browser, pagePath, scenario) {
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://127.0.0.1:${PORT}/${pagePath}?bench=1&scenario=${scenario}&seed=${opts.seed}${opts.fair ? '&fair=1' : ''}`;
  const t0 = Date.now();
  let bench = null;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.__READY === true, null, { timeout: 30000 });
    bench = await page.evaluate(() => {
      const b = window.__BENCH || {};
      return {
        engine: b.engine || null,
        scenario: b.scenario || null,
        skipped: !!b.skipped,
        reason: b.reason || null,
        scene: b.scene || null,
        canvas: b.canvas ? b.canvas() : null,
        gpu: b.gpu ? b.gpu() : null,
      };
    });
  } catch (err) {
    errors.push(`page setup failed: ${err.message}`);
  }
  const loadMs = Date.now() - t0; // navigation -> __READY, not first frame
  let summary = null;
  if (bench && !bench.skipped && !errors.length) {
    await page.waitForTimeout(opts.warmup * 1000);
    const raw = await page.evaluate((ms) => window.__BENCH.measure(ms), opts.seconds * 1000);
    summary = summarize(raw);
    bench.canvas = await page.evaluate(() => (window.__BENCH.canvas ? window.__BENCH.canvas() : null));
  }
  await context.close();
  return { url, loadMs, ...bench, ...(summary || {}), errors };
}

function winner(four, three, lowerWins) {
  if (four == null || three == null) return 'tie';
  if (four === three) return 'tie';
  return (lowerWins ? four < three : four > three) ? 'four' : 'three';
}
function scenarioRows(label, four, three) {
  if (!four || !three || four.skipped || three.skipped) return [];
  const rows = [
    { metric: `${label}: average FPS (rAF deltas)`, four: four.fpsAvg, three: three.fpsAvg, winner: winner(four.fpsAvg, three.fpsAvg, false) },
    { metric: `${label}: median FPS`, four: four.fpsMedian, three: three.fpsMedian, winner: winner(four.fpsMedian, three.fpsMedian, false) },
    { metric: `${label}: 1% low FPS`, four: four.fps1PercentLow, three: three.fps1PercentLow, winner: winner(four.fps1PercentLow, three.fps1PercentLow, false) },
    { metric: `${label}: draw calls / frame (median, engine-reported)`, four: four.drawCalls?.median, three: three.drawCalls?.median, winner: winner(four.drawCalls?.median, three.drawCalls?.median, true) },
    { metric: `${label}: triangles / frame (median, engine-reported)`, four: four.triangles?.median, three: three.triangles?.median, winner: winner(four.triangles?.median, three.triangles?.median, true) },
    { metric: `${label}: navigation to ready (ms)`, four: four.loadMs, three: three.loadMs, winner: winner(four.loadMs, three.loadMs, true) },
    { metric: `${label}: console errors`, four: four.errors.length, three: three.errors.length, winner: winner(four.errors.length, three.errors.length, true) },
  ];
  return rows;
}

let browser, executablePath;
try {
  ({ browser, executablePath } = await launch());
} catch (err) {
  console.error(`Could not launch Chromium: ${err.message}`);
  console.error('Install Playwright browsers (`npx playwright install chromium`) or pass --executable <path>.');
  server.close();
  process.exit(2);
}

const scenarios = {};
try {
  if (opts.scenario === 'game' || opts.scenario === 'all') {
    log(`Measuring game scenario (${opts.fair ? 'fair: Four post off' : 'showcase: Four post on'}): Four.js…`);
    const four = await measure(browser, 'examples/game-four.html', 'game');
    log('Measuring game scenario: Three.js…');
    const three = await measure(browser, 'examples/game-three.html', 'game');
    scenarios.game = { four, three };
  }
  if (opts.scenario === 'characters' || opts.scenario === 'all') {
    log('Probing characters scenario: Four.js (skipped if no fighter/rig API)…');
    const four = await measure(browser, 'examples/game-four.html', 'characters');
    if (four.skipped) {
      scenarios.characters = {
        skipped: true,
        reason: four.reason,
        four,
        three: null,
        note: 'Three.js side not run: no one-sided comparison.',
      };
      log(`Characters scenario skipped: ${four.reason}`);
    } else {
      log('Measuring characters scenario: Three.js…');
      const three = await measure(browser, 'examples/game-three.html', 'characters');
      scenarios.characters = { four, three };
    }
  }
} finally {
  await browser.close();
  server.close();
}

const pay = payload();
const rows = [
  ...scenarioRows('Primary — general creative scene', scenarios.game?.four, scenarios.game?.three),
  ...scenarioRows('Secondary flagship — 100 rigged characters', scenarios.characters?.four, scenarios.characters?.three),
  { metric: 'Engine payload actually loaded (bytes)', four: pay.four.loadedBytes, three: pay.three.loadedBytes, winner: winner(pay.four.loadedBytes, pay.three.loadedBytes, true) },
  { metric: 'Engine payload actually loaded, gzip (bytes)', four: pay.four.loadedGzipBytes, three: pay.three.loadedGzipBytes, winner: winner(pay.four.loadedGzipBytes, pay.three.loadedGzipBytes, true) },
];

const mode = opts.fair ? 'fair' : 'showcase';
const result = {
  generatedAt: new Date().toISOString(),
  mode,
  environment: {
    browser: `Chromium ${browser.version()} (headless)`,
    executablePath,
    launchArgs: LAUNCH_ARGS,
    renderer: 'ANGLE/SwiftShader software WebGL2 (requested via launch args; see per-page gpu field for the reported renderer string)',
    viewport: `${opts.width}x${opts.height}`,
    deviceScaleFactor: 1,
    node: process.version,
    platform: `${process.platform}/${process.arch}`,
    warmupSeconds: opts.warmup,
    measuredSeconds: opts.seconds,
    seed: opts.seed,
    mode,
  },
  note: opts.fair
    ? 'Measured by scripts/benchmark.mjs in FAIR mode (--fair). Same scene spec both engines; seeded spawns; Four.js post stack OFF (bloom/SSAO/SSR/volumetric/FXAA/GI off, 1024px shadows on, ACES composite still runs) vs Three.js plain forward + 1024px shadows — matched features, not identical pipelines. Software rasterisation exaggerates per-draw/per-pixel cost; absolute FPS is environment-specific.'
    : 'Measured by scripts/benchmark.mjs in SHOWCASE mode (default; use --fair for matched features). Same scene spec both engines; seeded spawns; Four.js medium post stack on, Three.js plain forward + shadows (feature sets differ — Four.js does more work). Software rasterisation exaggerates per-draw/per-pixel cost; absolute FPS is environment-specific.',
  methodology: [
    'FPS from in-page requestAnimationFrame deltas over the measured window after warm-up.',
    'Draw calls/triangles are engine-reported medians over the same window (Four: engine.stats, post passes included; Three: renderer.info.render), including shadow/post passes as each engine counts them.',
    'Payload is exact bytes of files each page loads; Three.js loaded payload = three.module.js + three.core.js (its import). No minified Three.js is vendored, so no minified-vs-minified claim is made.',
    'Characters scenario runs only if Four.js exposes createFighter/Rig/Fighter at runtime; otherwise it is reported skipped and Three.js is not run alone.',
    opts.fair
      ? 'Fair mode: Four.js loaded with ?fair=1 (post off, shadows on); Three.js unchanged (already plain forward). Four.js auto-batching/LOD remain on; Three.js uses no manual InstancedMesh.'
      : 'Showcase mode: Four.js medium post stack on; Three.js plain forward. Run with --fair for the matched-feature comparison.',
    `Measured window ${opts.seconds}s per page after ${opts.warmup}s warm-up (--seconds/--warmup). Results with lowSample=true (<30 frames) have unreliable medians — rerun with a longer --seconds.`,
  ],
  payload: pay,
  scenarios,
  rows,
};

mkdirSync(dirname(opts.out), { recursive: true });
writeFileSync(opts.out, JSON.stringify(result, null, 2) + '\n');
log(`Wrote ${opts.out}`);
if (opts.stdout) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.table(rows);
  for (const [name, s] of Object.entries(scenarios)) {
    console.log(`\n[${name}] Four.js:`, JSON.stringify(s.four, null, 2));
    console.log(`[${name}] Three.js:`, JSON.stringify(s.three, null, 2));
  }
  console.log('\nPayload:', JSON.stringify(pay, null, 2));
  console.log('\nEnvironment:', JSON.stringify(result.environment, null, 2));
}

const anyErrors = Object.values(scenarios).some(
  (s) => (s.four?.errors?.length || 0) + (s.three?.errors?.length || 0) > 0,
);
process.exit(anyErrors ? 1 : 0);
