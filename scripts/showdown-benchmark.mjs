// Four.js vs Three.js — SHOWDOWN benchmark ("NEON DRIFT: Crystal Rush").
//
//   node scripts/showdown-benchmark.mjs [--runs 3] [--seconds 5]
//                                       [--scenario showcase|fair|all]
//                                       [--warmup 2] [--seed 1234]
//                                       [--out docs/showdown-benchmark.json]
//                                       [--stdout] [--executable <chromium path>]
//
// Both games implement examples/showdown-spec.md (identical gameplay prompt,
// seeded crystal layout, fixed AI waypoint circuit in bench mode). This
// harness serves the repo root statically, drives each game in headless
// Chromium (ANGLE/SwiftShader software WebGL) at a matched 1280x720,
// deviceScaleFactor 1, and writes docs/showdown-benchmark.json plus
// screenshots to examples/screenshots/showdown-{four,three}.png.
//
// Scenarios:
//   showcase — ?bench=1&seed=1234&quality=high          (post on, engine default)
//   fair     — ?bench=1&seed=1234&quality=medium&post=off
// Showcase is each engine at its best (feature sets may differ — that is the
// point); fair disables post-processing and drops quality to medium for a
// closer matched comparison, though "medium" presets are engine-defined, so
// the two are still not guaranteed pixel-identical workloads.
//
// Measurement:
//  - Load-to-ready: navigation start until window.__READY === true.
//  - FPS avg/median/1% low from requestAnimationFrame deltas collected
//    in-page during the measured window (after warm-up), cross-checked
//    against window.__GAME_STATS.fps samples taken on the same frames.
//  - Draw calls / triangles from __GAME_STATS samples (engine-reported,
//    including shadow/post passes as each engine counts them). If a game
//    does not expose __GAME_STATS, FPS still comes from rAF and the
//    draw-call/triangle fields are reported null with a warning.
//  - Payload is exact file bytes: Four.js loads dist/four.js, Three.js
//    loads examples/vendor/three.module.js which imports three.core.js
//    (payload = sum of both). Minified Four.js (dist/four.min.js) is
//    reported too; no minified Three.js build is vendored, so no
//    minified-vs-minified claim is made. Per-run network responses are
//    also recorded so the loaded files can be verified, not assumed.
//  - Console errors, page errors and __GAME_STATS.errors are captured
//    per run. A run that errors but becomes ready is still measured and
//    flagged; it is never silently dropped.
//  - Engine order alternates per run (four,three / three,four / ...) to
//    reduce order bias. Headline rows use the median across runs.
//  - SwiftShader is software rasterisation: it exaggerates per-draw and
//    per-pixel costs. Treat absolute FPS as environment-specific; the
//    comparison is only meaningful within this environment.
//
// A missing game page is reported as skipped (the other engine still runs);
// the harness does not crash. Exit codes: 0 = completed (skips included),
// 1 = a measured run had console/page errors or never became ready,
// 2 = harness failure (bad args, Playwright/Chromium unavailable).

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VIEWPORT = { width: 1280, height: 720 };
const DEVICE_SCALE_FACTOR = 1;

const GAMES = {
  four: { label: 'Four.js', page: 'examples/showdown-four.html', screenshot: 'examples/screenshots/showdown-four.png' },
  three: { label: 'Three.js', page: 'examples/showdown-three.html', screenshot: 'examples/screenshots/showdown-three.png' },
};

// Query strings per examples/showdown-spec.md. Showcase omits `post`
// entirely: post-processing on at high quality is the spec default, and
// only `post=off` is defined as disabling it.
const SCENARIOS = {
  showcase: {
    description: 'Post-processing on, quality high (each engine at its best; feature sets may differ).',
    query: (seed) => `bench=1&seed=${seed}&quality=high`,
  },
  fair: {
    description: 'Post-processing off (?post=off), quality medium (closer matched workload; medium presets are engine-defined).',
    query: (seed) => `bench=1&seed=${seed}&quality=medium&post=off`,
  },
};

function parseArgs(argv) {
  const opts = {
    out: join(ROOT, 'docs/showdown-benchmark.json'),
    stdout: false,
    runs: 3,
    seconds: 5,
    warmup: 2,
    scenario: 'all',
    seed: 1234,
    executable: process.env.CHROMIUM_PATH || null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--out') opts.out = resolve(next());
    else if (a === '--stdout') opts.stdout = true;
    else if (a === '--runs') opts.runs = Number(next());
    else if (a === '--seconds') opts.seconds = Number(next());
    else if (a === '--warmup') opts.warmup = Number(next());
    else if (a === '--scenario') opts.scenario = next();
    else if (a === '--seed') opts.seed = Number(next());
    else if (a === '--executable') opts.executable = next();
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/showdown-benchmark.mjs [--runs N] [--seconds N] [--scenario showcase|fair|all] [--warmup N] [--seed N] [--out path] [--stdout] [--executable path]');
      console.log('Defaults: --runs 3 --seconds 5 --scenario all --warmup 2 --seed 1234, viewport 1280x720 DPR 1.');
      console.log('Writes docs/showdown-benchmark.json and examples/screenshots/showdown-{four,three}.png.');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a} (try --help)`);
      process.exit(2);
    }
  }
  if (!['showcase', 'fair', 'all'].includes(opts.scenario)) {
    console.error(`--scenario must be showcase|fair|all, got "${opts.scenario}"`);
    process.exit(2);
  }
  if (!Number.isInteger(opts.runs) || opts.runs < 1) {
    console.error('--runs must be a positive integer');
    process.exit(2);
  }
  for (const k of ['seconds', 'warmup']) {
    if (!Number.isFinite(opts[k]) || opts[k] <= 0) {
      console.error(`--${k} must be a positive number`);
      process.exit(2);
    }
  }
  if (!Number.isFinite(opts.seed)) {
    console.error('--seed must be a number');
    process.exit(2);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const log = (...args) => console.error(...args); // stdout stays clean for --stdout JSON
const scenarioNames = opts.scenario === 'all' ? ['showcase', 'fair'] : [opts.scenario];

// ---------- payload (exact bytes, measured from disk) ----------
function filePayload(rel) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) return { file: rel, bytes: null, gzipBytes: null, missing: true };
  const buf = readFileSync(p);
  return { file: rel, bytes: buf.length, gzipBytes: gzipSync(buf, { level: 9 }).length };
}
function payload() {
  // Engine files each showdown page loads (per showdown-spec.md), plus the
  // page HTML itself. Per-run network records verify this at runtime.
  const fourLoaded = [filePayload('dist/four.js')];
  const threeLoaded = [filePayload('examples/vendor/three.module.js'), filePayload('examples/vendor/three.core.js')];
  // Null (not 0) if any loaded file is missing, so a missing file can
  // never "win" the payload comparison.
  const sum = (list, key) => (list.some((f) => f[key] == null) ? null : list.reduce((a, f) => a + f[key], 0));
  return {
    four: {
      page: filePayload(GAMES.four.page),
      loadedFiles: fourLoaded,
      loadedBytes: sum(fourLoaded, 'bytes'),
      loadedGzipBytes: sum(fourLoaded, 'gzipBytes'),
      minified: filePayload('dist/four.min.js'),
      globalMinified: filePayload('dist/four.global.min.js'),
    },
    three: {
      page: filePayload(GAMES.three.page),
      loadedFiles: threeLoaded,
      loadedBytes: sum(threeLoaded, 'bytes'),
      loadedGzipBytes: sum(threeLoaded, 'gzipBytes'),
      minified: null,
      note: 'No minified Three.js build is vendored; three.module.js imports three.core.js, so loaded payload is the sum of both. Minified-vs-minified is not reported.',
    },
  };
}

// ---------- small numeric helpers ----------
const round = (x, d = 1) => (Number.isFinite(x) ? +x.toFixed(d) : null);
function medianOf(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}
function statSummary(list) {
  const v = (list || []).filter((x) => Number.isFinite(x));
  if (!v.length) return { samples: 0, median: null, mean: null, min: null, max: null };
  return {
    samples: v.length,
    median: round(medianOf(v), 1),
    mean: round(v.reduce((a, b) => a + b, 0) / v.length, 1),
    min: round(Math.min(...v), 1),
    max: round(Math.max(...v), 1),
  };
}
function summarize(raw) {
  const ms = (raw.frameMs || []).filter((x) => Number.isFinite(x) && x > 0);
  const sorted = [...ms].sort((a, b) => a - b);
  const totalMs = ms.reduce((a, b) => a + b, 0);
  const medianMs = medianOf(ms);
  const p95Ms = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : NaN;
  const worstCount = Math.max(1, Math.floor(sorted.length * 0.01));
  const worstAvgMs = sorted.length ? sorted.slice(-worstCount).reduce((a, b) => a + b, 0) / worstCount : NaN;
  return {
    frames: ms.length,
    lowSample: ms.length < 30,
    ...(ms.length < 30
      ? { sampleWarning: `Only ${ms.length} frames in the measured window — FPS/draw-call figures are unreliable; rerun on a quiet machine or with --seconds larger.` }
      : {}),
    measuredMs: round(totalMs, 0),
    fpsAvg: totalMs ? round((ms.length / totalMs) * 1000, 1) : null,
    fpsMedian: medianMs ? round(1000 / medianMs, 1) : null,
    fps1PercentLow: worstAvgMs ? round(1000 / worstAvgMs, 1) : null,
    frameMsMedian: round(medianMs, 2),
    frameMsP95: round(p95Ms, 2),
    // Cross-check only: the game's own reported fps/frameMs samples.
    gameStatsFps: statSummary(raw.statsFps),
    gameStatsFrameMs: statSummary(raw.statsFrameMs),
    drawCalls: statSummary(raw.drawCalls),
    triangles: statSummary(raw.triangles),
    gameStatsPresent: !!raw.gameStatsPresent,
    finalGameStats: raw.finalGameStats || null,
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
  if (p !== ROOT && !p.startsWith(ROOT + sep)) { res.writeHead(403); res.end('forbidden'); return; }
  if (urlPath.endsWith('/')) p = join(p, 'index.html');
  if (!existsSync(p) || !statSync(p).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

// ---------- browser ----------
const LAUNCH_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
let chromium = null;
let playwrightError = null;
try {
  ({ chromium } = await import('playwright'));
} catch (err) {
  playwrightError = err;
}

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

// ---------- in-page sampling ----------
// Runs inside the game page: collects rAF deltas and, on the same frames,
// __GAME_STATS samples. Resolves by deadline even if rAF stalls.
function sampleInPage(ms) {
  return new Promise((resolvePromise) => {
    const frameMs = [];
    const statsFps = [];
    const statsFrameMs = [];
    const drawCalls = [];
    const triangles = [];
    let gameStatsPresent = false;
    let last = null;
    let done = false;
    const start = performance.now();
    const finish = () => {
      if (done) return;
      done = true;
      let finalGameStats = null;
      try {
        const s = window.__GAME_STATS;
        if (s && typeof s === 'object') {
          finalGameStats = {};
          for (const [k, v] of Object.entries(s)) {
            if (typeof v === 'number' || typeof v === 'boolean' || v === null) finalGameStats[k] = v;
            else if (typeof v === 'string') finalGameStats[k] = v.slice(0, 200);
            else if (k === 'errors' && Array.isArray(v)) finalGameStats.errors = v.map((e) => String(e).slice(0, 300));
          }
        }
      } catch { /* snapshot is best-effort */ }
      resolvePromise({ frameMs, statsFps, statsFrameMs, drawCalls, triangles, gameStatsPresent, finalGameStats });
    };
    const tick = (now) => {
      if (done) return;
      if (last !== null) frameMs.push(now - last);
      last = now;
      try {
        const s = window.__GAME_STATS;
        if (s && typeof s === 'object') {
          gameStatsPresent = true;
          if (Number.isFinite(s.fps)) statsFps.push(s.fps);
          if (Number.isFinite(s.frameMs)) statsFrameMs.push(s.frameMs);
          if (Number.isFinite(s.drawCalls)) drawCalls.push(s.drawCalls);
          if (Number.isFinite(s.triangles)) triangles.push(s.triangles);
        }
      } catch { /* a throwing getter must not kill sampling */ }
      if (now - start >= ms) finish();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(finish, ms + 2000); // rAF-stall fallback
  });
}

// ---------- one run ----------
async function measureRun(browser, engine, scenarioName, runIndex, wantScreenshot) {
  const game = GAMES[engine];
  const url = `http://127.0.0.1:${PORT}/${game.page}?${SCENARIOS[scenarioName].query(opts.seed)}`;
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DEVICE_SCALE_FACTOR });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const network = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('response', (resp) => {
    try {
      const u = new URL(resp.url());
      if (u.origin !== `http://127.0.0.1:${PORT}`) return;
      const len = Number(resp.headers()['content-length']);
      network.push({ path: u.pathname.replace(/^\//, ''), status: resp.status(), bytes: Number.isFinite(len) ? len : null });
    } catch { /* network record is best-effort */ }
  });

  const result = {
    run: runIndex,
    url,
    ready: false,
    loadToReadyMs: null,
    screenshot: null,
    errors: [],
    consoleErrors,
    pageErrors,
    gameStatsErrors: [],
  };
  const t0 = Date.now();
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.__READY === true, null, { timeout: 45000 });
    result.ready = true;
    result.loadToReadyMs = Date.now() - t0;
  } catch (err) {
    result.setupError = String(err.message).split('\n')[0];
    result.loadAttemptMs = Date.now() - t0;
  }

  if (result.ready) {
    try {
      await page.waitForTimeout(opts.warmup * 1000);
      const raw = await page.evaluate(sampleInPage, opts.seconds * 1000);
      Object.assign(result, summarize(raw));
      if (Array.isArray(raw.finalGameStats?.errors)) result.gameStatsErrors = raw.finalGameStats.errors;
    } catch (err) {
      result.measureError = String(err.message).split('\n')[0];
    }
    if (wantScreenshot) {
      try {
        const shotPath = join(ROOT, game.screenshot);
        mkdirSync(dirname(shotPath), { recursive: true });
        await page.screenshot({ path: shotPath });
        result.screenshot = game.screenshot;
        result.screenshotScenario = scenarioName;
      } catch (err) {
        result.screenshotError = String(err.message).split('\n')[0];
      }
    }
  }
  result.network = {
    requests: network,
    totalBytes: network.reduce((a, r) => a + (r.bytes || 0), 0),
  };
  // Dedupe: a game that mirrors window errors into __GAME_STATS.errors
  // would otherwise double-count the same failure.
  result.errors = [...new Set([...consoleErrors, ...pageErrors, ...result.gameStatsErrors])];
  await context.close().catch(() => {});
  return result;
}

// ---------- aggregation ----------
function medianRow(runs) {
  const done = runs.filter((r) => r.ready && Number.isFinite(r.fpsAvg));
  const pick = (fn) => round(medianOf(done.map(fn)), 1);
  return {
    runsAttempted: runs.length,
    runsCompleted: done.length,
    loadToReadyMs: pick((r) => r.loadToReadyMs),
    fpsAvg: pick((r) => r.fpsAvg),
    fpsMedian: pick((r) => r.fpsMedian),
    fps1PercentLow: pick((r) => r.fps1PercentLow),
    frameMsMedian: round(medianOf(done.map((r) => r.frameMsMedian)), 2),
    frames: pick((r) => r.frames),
    drawCallsMedian: pick((r) => r.drawCalls?.median),
    trianglesMedian: pick((r) => r.triangles?.median),
    networkBytes: pick((r) => r.network?.totalBytes),
    errors: pick((r) => r.errors.length),
  };
}
function winner(four, three, lowerWins) {
  if (four == null || three == null) return 'skipped';
  if (four === three) return 'tie';
  return (lowerWins ? four < three : four > three) ? 'four' : 'three';
}
function scenarioMedianRows(scenarioName, fourMedian, threeMedian) {
  const label = scenarioName === 'showcase' ? 'Showcase (post on, quality high)' : 'Fair (post off, quality medium)';
  const defs = [
    ['average FPS (rAF deltas)', 'fpsAvg', false],
    ['median FPS', 'fpsMedian', false],
    ['1% low FPS', 'fps1PercentLow', false],
    ['draw calls / frame (median, engine-reported; lower = fewer submitted)', 'drawCallsMedian', true],
    ['triangles / frame (median, engine-reported; lower = fewer submitted)', 'trianglesMedian', true],
    ['load-to-ready (ms)', 'loadToReadyMs', true],
    ['console/page errors', 'errors', true],
  ];
  return defs.map(([metric, key, lowerWins]) => ({
    metric: `${label}: ${metric}`,
    basis: `median of ${opts.runs} run(s)`,
    four: fourMedian ? fourMedian[key] : null,
    three: threeMedian ? threeMedian[key] : null,
    winner: winner(fourMedian?.[key], threeMedian?.[key], lowerWins),
  }));
}

// ---------- main ----------
const games = {};
for (const [engine, game] of Object.entries(GAMES)) {
  const exists = existsSync(join(ROOT, game.page));
  games[engine] = {
    label: game.label,
    page: game.page,
    exists,
    skipped: !exists,
    ...(exists ? {} : { reason: `${game.page} not found — build the game first; this engine was not run.` }),
    screenshot: null,
    screenshotScenario: null,
  };
}
const presentEngines = Object.keys(GAMES).filter((e) => games[e].exists);
const warnings = [];
for (const e of Object.keys(GAMES)) if (games[e].skipped) warnings.push(`${GAMES[e].label} skipped: ${games[e].reason}`);
if (opts.runs < 3) warnings.push(`Low sample: --runs ${opts.runs} (< 3) — medians are based on very few runs and may not be representative.`);

const scenarios = {};
let browser = null;
let executablePath = null;
let browserVersion = null;

if (presentEngines.length && playwrightError) {
  console.error(`Playwright is not installed (node_modules/playwright missing): ${playwrightError.message}`);
  console.error('Run `npm install` first. Payload-only numbers are still printed below.');
  console.log(JSON.stringify({ payload: payload() }, null, 2));
  server.close();
  process.exit(2);
}

try {
  if (presentEngines.length) {
    ({ browser, executablePath } = await launch());
    browserVersion = browser.version();
  }
  const screenshotTaken = { four: false, three: false };
  for (const scenarioName of scenarioNames) {
    scenarios[scenarioName] = {
      description: SCENARIOS[scenarioName].description,
      query: SCENARIOS[scenarioName].query(opts.seed),
    };
    const runsByEngine = { four: [], three: [] };
    for (let run = 1; run <= opts.runs; run++) {
      // Alternate engine order per run to reduce order/thermal bias.
      const order = (run % 2 === 1 ? ['four', 'three'] : ['three', 'four']).filter((e) => presentEngines.includes(e));
      for (const engine of order) {
        log(`[${scenarioName}] run ${run}/${opts.runs}: ${GAMES[engine].label}…`);
        const wantScreenshot = !screenshotTaken[engine];
        const result = await measureRun(browser, engine, scenarioName, run, wantScreenshot);
        if (result.screenshot) {
          screenshotTaken[engine] = true;
          games[engine].screenshot = result.screenshot;
          games[engine].screenshotScenario = result.screenshotScenario;
        }
        runsByEngine[engine].push(result);
        log(`  ready=${result.ready} loadToReadyMs=${result.loadToReadyMs} fpsAvg=${result.fpsAvg ?? 'n/a'} fpsMedian=${result.fpsMedian ?? 'n/a'} fps1%Low=${result.fps1PercentLow ?? 'n/a'} drawCalls=${result.drawCalls?.median ?? 'n/a'} triangles=${result.triangles?.median ?? 'n/a'} errors=${result.errors.length}`);
      }
    }
    for (const engine of Object.keys(GAMES)) {
      scenarios[scenarioName][engine] = games[engine].skipped
        ? { skipped: true, reason: games[engine].reason, runs: [], median: null }
        : { skipped: false, runs: runsByEngine[engine], median: medianRow(runsByEngine[engine]) };
    }
    scenarios[scenarioName].medianRows = scenarioMedianRows(
      scenarioName,
      scenarios[scenarioName].four.median,
      scenarios[scenarioName].three.median,
    );
  }
} catch (err) {
  console.error(browser ? `Benchmark failed: ${err.message}` : `Could not launch Chromium: ${err.message}`);
  if (!browser) console.error('Install Playwright browsers (`npx playwright install chromium`) or pass --executable <path>.');
  if (browser) await browser.close().catch(() => {});
  server.close();
  process.exit(2);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}

// ---------- warnings from the runs themselves ----------
for (const [scenarioName, s] of Object.entries(scenarios)) {
  for (const engine of Object.keys(GAMES)) {
    const entry = s[engine];
    if (!entry || entry.skipped) continue;
    for (const r of entry.runs) {
      const where = `${scenarioName}/${engine} run ${r.run}`;
      if (!r.ready) warnings.push(`${where}: never became ready (${r.setupError || 'unknown error'}).`);
      if (r.sampleWarning) warnings.push(`${where}: ${r.sampleWarning}`);
      if (r.ready && r.gameStatsPresent === false) warnings.push(`${where}: window.__GAME_STATS not exposed — FPS is rAF-only, draw calls/triangles unavailable.`);
      if (r.ready && r.gameStatsPresent && (r.drawCalls?.median == null || r.drawCalls.median === 0)) warnings.push(`${where}: __GAME_STATS.drawCalls median is ${r.drawCalls?.median ?? 'null'} — engine reporting looks broken.`);
      if (r.ready && r.gameStatsPresent && (r.triangles?.median == null || r.triangles.median === 0)) warnings.push(`${where}: __GAME_STATS.triangles median is ${r.triangles?.median ?? 'null'} — engine reporting looks broken.`);
      if (r.errors.length) warnings.push(`${where}: ${r.errors.length} console/page error(s): ${r.errors[0]}`);
      if (r.screenshotError) warnings.push(`${where}: screenshot failed: ${r.screenshotError}`);
    }
    if (entry.median && entry.median.runsCompleted < opts.runs) {
      warnings.push(`${scenarioName}/${engine}: only ${entry.median.runsCompleted}/${opts.runs} run(s) completed — median is low-sample.`);
    }
  }
}
for (const engine of presentEngines) {
  if (!games[engine].screenshot) warnings.push(`${GAMES[engine].label}: no screenshot captured (game never became ready or screenshot failed).`);
}

const pay = payload();
const rows = [
  ...scenarioNames.flatMap((name) => scenarios[name].medianRows),
  { metric: 'Engine payload actually loaded (bytes)', basis: 'exact file bytes', four: pay.four.loadedBytes, three: pay.three.loadedBytes, winner: winner(pay.four.loadedBytes, pay.three.loadedBytes, true) },
  { metric: 'Engine payload actually loaded, gzip (bytes)', basis: 'exact file bytes, gzip level 9', four: pay.four.loadedGzipBytes, three: pay.three.loadedGzipBytes, winner: winner(pay.four.loadedGzipBytes, pay.three.loadedGzipBytes, true) },
  { metric: 'Minified engine payload (bytes)', basis: 'exact file bytes; no minified Three.js vendored', four: pay.four.minified.bytes, three: null, winner: 'skipped' },
];

const result = {
  generatedAt: new Date().toISOString(),
  tool: 'scripts/showdown-benchmark.mjs',
  note: 'SHOWDOWN: same game spec (examples/showdown-spec.md), same seed and AI waypoint circuit, matched 1280x720 DPR 1. Showcase = post on + quality high (each engine at its best); fair = post off + quality medium. Software rasterisation (SwiftShader) exaggerates per-draw/per-pixel cost; absolute FPS is environment-specific.',
  methodology: [
    'Both games implement examples/showdown-spec.md: identical gameplay, mulberry32 seed 1234 crystal layout, fixed AI waypoint circuit and fixed camera behaviour in bench mode (?bench=1).',
    `Scenarios: showcase = ?${SCENARIOS.showcase.query(opts.seed)} (post on by spec default); fair = ?${SCENARIOS.fair.query(opts.seed)}. "Medium"/"high" quality presets are engine-defined, so fair is a closer match, not a guaranteed identical workload.`,
    `Matched viewport ${VIEWPORT.width}x${VIEWPORT.height}, deviceScaleFactor ${DEVICE_SCALE_FACTOR}, fresh browser context per run, engine order alternated per run, ${opts.runs} run(s) per engine per scenario, ${opts.warmup}s warm-up then ${opts.seconds}s measured.`,
    'Load-to-ready is navigation start until window.__READY === true (not first frame).',
    'FPS avg/median/1% low come from requestAnimationFrame deltas collected in-page during the measured window; __GAME_STATS.fps samples from the same frames are reported as a cross-check (gameStatsFps).',
    'Draw calls/triangles are medians of __GAME_STATS samples (engine-reported, including shadow/post passes as each engine counts them). Lower means fewer submitted, which is a workload/efficiency signal, not a visual-quality verdict — showcase may intentionally draw more.',
    'Payload is exact bytes of the engine files each page loads (Four: dist/four.js; Three: examples/vendor/three.module.js + three.core.js, its import), plus dist/four.min.js for Four.js. No minified Three.js is vendored, so no minified-vs-minified claim is made. Per-run network records list what was actually fetched.',
    'Console errors, page errors and __GAME_STATS.errors are captured per run; an erroring run that becomes ready is still measured and flagged, never dropped.',
    'Headline rows are medians across runs. Low-sample conditions (few runs, <30 frames, incomplete runs, missing __GAME_STATS) are listed in warnings.',
    'Headless Chromium uses ANGLE/SwiftShader (software WebGL) unless a real GPU is available; treat absolute FPS as environment-specific.',
    'Screenshots are taken after the measured window of the first successful run (showcase preferred when both scenarios run) at examples/screenshots/showdown-{four,three}.png.',
    'A missing game page is reported as skipped and the other engine still runs; winner rows involving it are "skipped".',
  ],
  environment: {
    browser: browserVersion ? `Chromium ${browserVersion} (headless)` : null,
    executablePath,
    launchArgs: LAUNCH_ARGS,
    renderer: 'ANGLE/SwiftShader software WebGL (requested via launch args)',
    viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    node: process.version,
    platform: `${process.platform}/${process.arch}`,
  },
  config: {
    runs: opts.runs,
    measuredSeconds: opts.seconds,
    warmupSeconds: opts.warmup,
    seed: opts.seed,
    scenarios: Object.fromEntries(scenarioNames.map((n) => [n, { description: SCENARIOS[n].description, query: SCENARIOS[n].query(opts.seed) }])),
  },
  payload: pay,
  games,
  scenarios,
  rows,
  warnings,
};

mkdirSync(dirname(opts.out), { recursive: true });
writeFileSync(opts.out, JSON.stringify(result, null, 2) + '\n');
log(`Wrote ${opts.out}`);

if (opts.stdout) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.table(rows);
  for (const [name, s] of Object.entries(scenarios)) {
    console.log(`\n[${name}] Four.js median:`, JSON.stringify(s.four.median));
    console.log(`[${name}] Three.js median:`, JSON.stringify(s.three.median));
  }
  console.log('\nPayload:', JSON.stringify(pay, null, 2));
  console.log('\nScreenshots:', JSON.stringify({ four: games.four.screenshot, three: games.three.screenshot }));
  if (warnings.length) {
    console.log('\nWarnings:');
    for (const w of warnings) console.log(`  - ${w}`);
  }
}

const anyRunFailed = Object.values(scenarios).some((s) =>
  ['four', 'three'].some((e) => (s[e]?.runs || []).some((r) => !r.ready || r.errors.length > 0)),
);
process.exit(anyRunFailed ? 1 : 0);
