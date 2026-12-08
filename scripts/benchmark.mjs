import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8124;
const ROUNDS = 3;
const WARMUP_MS = 2500;
const SAMPLE_MS = 6000;
const server = createServer((req, res) => {
  let p = join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  if (!existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' }[extname(p)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

async function measure(engine) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const started = performance.now();
  await page.goto(`http://127.0.0.1:${PORT}/examples/game-${engine}.html?benchmark=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__READY === true, null, { timeout: 20000 });
  const loadMs = performance.now() - started;
  await page.waitForTimeout(WARMUP_MS);
  const samples = [];
  const end = Date.now() + SAMPLE_MS;
  while (Date.now() < end) {
    samples.push(await page.evaluate(() => window.__GAME?.stats ?? null));
    await page.waitForTimeout(200);
  }
  const fps = samples.map((x) => x?.fps).filter(Number.isFinite);
  const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const sorted = [...fps].sort((a, b) => a - b);
  const last = samples.filter(Boolean).at(-1) || {};
  const result = {
    loadMs: +loadMs.toFixed(1),
    fpsAvg: +avg(fps).toFixed(1),
    fpsMedian: +(sorted[Math.floor(sorted.length / 2)] || 0).toFixed(1),
    fpsMin: +(fps.length ? Math.min(...fps) : 0).toFixed(1),
    drawCalls: last.drawCalls ?? last.drawCallsPerFrame ?? 0,
    tris: last.tris ?? 0,
    heapMB: last.heap ? +(last.heap / 1048576).toFixed(1) : null,
    errors,
  };
  await page.close();
  return result;
}

const runs = { four: [], three: [] };
// Alternate the order each round to reduce warm-cache and thermal/order bias.
for (let round = 0; round < ROUNDS; round++) {
  const order = round % 2 === 0 ? ['four', 'three'] : ['three', 'four'];
  for (const engine of order) runs[engine].push(await measure(engine));
}
const median = (values) => {
  const a = [...values].sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : 0;
};
const summary = {};
for (const engine of ['four', 'three']) {
  const a = runs[engine];
  summary[engine] = {
    runs: a,
    loadMsMedian: +median(a.map((x) => x.loadMs)).toFixed(1),
    fpsMedian: +median(a.map((x) => x.fpsMedian)).toFixed(1),
    fpsMinMedian: +median(a.map((x) => x.fpsMin)).toFixed(1),
    drawCallsMedian: +median(a.map((x) => x.drawCalls)).toFixed(1),
    trianglesMedian: +median(a.map((x) => x.tris)).toFixed(1),
    errors: a.flatMap((x) => x.errors),
  };
}
const size = (p) => existsSync(p) ? +(statSync(p).size / 1024).toFixed(1) : null;
const fourKb = size(join(ROOT, 'dist/four.min.js'));
const threeKb = size(join(ROOT, 'examples/vendor/three.module.js'));
const rows = [
  { metric: 'Median FPS (3 runs)', four: summary.four.fpsMedian, three: summary.three.fpsMedian, winner: summary.four.fpsMedian > summary.three.fpsMedian ? 'four' : summary.four.fpsMedian < summary.three.fpsMedian ? 'three' : 'tie' },
  { metric: 'Worst-run minimum FPS', four: summary.four.fpsMinMedian, three: summary.three.fpsMinMedian, winner: summary.four.fpsMinMedian > summary.three.fpsMinMedian ? 'four' : summary.four.fpsMinMedian < summary.three.fpsMinMedian ? 'three' : 'tie' },
  { metric: 'Draw calls / frame', four: summary.four.drawCallsMedian, three: summary.three.drawCallsMedian, winner: summary.four.drawCallsMedian < summary.three.drawCallsMedian ? 'four' : summary.four.drawCallsMedian > summary.three.drawCallsMedian ? 'three' : 'tie' },
  { metric: 'Triangles / frame', four: summary.four.trianglesMedian, three: summary.three.trianglesMedian, winner: summary.four.trianglesMedian < summary.three.trianglesMedian ? 'four' : summary.four.trianglesMedian > summary.three.trianglesMedian ? 'three' : 'tie' },
  { metric: 'Time to ready (ms)', four: summary.four.loadMsMedian, three: summary.three.loadMsMedian, winner: summary.four.loadMsMedian < summary.three.loadMsMedian ? 'four' : summary.four.loadMsMedian > summary.three.loadMsMedian ? 'three' : 'tie' },
  { metric: 'Engine bundle (kB)', four: fourKb, three: threeKb, winner: fourKb == null || threeKb == null ? 'unavailable' : fourKb < threeKb ? 'four' : fourKb > threeKb ? 'three' : 'tie' },
  { metric: 'Console errors', four: summary.four.errors.length, three: summary.three.errors.length, winner: summary.four.errors.length < summary.three.errors.length ? 'four' : summary.four.errors.length > summary.three.errors.length ? 'three' : 'tie' },
];
mkdirSync(join(ROOT, 'docs'), { recursive: true });
writeFileSync(join(ROOT, 'docs/benchmark.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  methodology: { rounds: ROUNDS, warmupMs: WARMUP_MS, sampleMs: SAMPLE_MS, viewport: '1600x900', deviceScaleFactor: 1, renderer: 'Chromium headless + ANGLE/SwiftShader software WebGL2', order: 'alternates engine order each round', mode: 'deterministic seeded obstacles; collisions and Four-only particles/audio disabled in benchmark mode' },
  summary, rows,
  caveat: 'SwiftShader is software rendering, not a substitute for real-device GPU testing. Bundle sizes are reported only when the local vendor files exist; a missing Three.js vendor file is not treated as zero.',
}, null, 2));
console.table(rows);
console.log(JSON.stringify(summary, null, 2));
await browser.close();
server.close();
if (summary.four.errors.length || summary.three.errors.length) process.exit(1);
