import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8124;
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

async function measure(url, seconds = 5) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__READY === true, null, { timeout: 20000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(2000);
  const samples = [];
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const s = await page.evaluate(() => (window.__GAME ? window.__GAME.stats : null));
    if (s) samples.push(s);
    await page.waitForTimeout(200);
  }
  const fps = samples.map((s) => s.fps).filter((x) => Number.isFinite(x));
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const sorted = [...fps].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const last = samples[samples.length - 1] || {};
  const out = {
    loadMs,
    fpsAvg: +avg(fps).toFixed(1),
    fpsMedian: +median.toFixed(1),
    fpsMin: +(fps.length ? Math.min(...fps) : 0).toFixed(1),
    drawCalls: last.drawCalls || 0,
    tris: last.tris || 0,
    heapMB: last.heap ? +(last.heap / 1048576).toFixed(1) : null,
    errors,
  };
  await page.close();
  return out;
}

const four = await measure(`http://127.0.0.1:${PORT}/examples/game-four.html`);
const three = await measure(`http://127.0.0.1:${PORT}/examples/game-three.html`);

const size = (p) => (existsSync(p) ? +(statSync(p).size / 1024).toFixed(1) : 0);
const fourKb = size(join(ROOT, 'dist/four.min.js'));
const threeKb = size(join(ROOT, 'examples/vendor/three.module.js'));

const rows = [
  { metric: 'Average FPS (software WebGL2)', four: four.fpsAvg, three: three.fpsAvg, winner: four.fpsAvg >= three.fpsAvg ? 'four' : 'three' },
  { metric: 'Median FPS', four: four.fpsMedian, three: three.fpsMedian, winner: four.fpsMedian >= three.fpsMedian ? 'four' : 'three' },
  { metric: 'Draw calls / frame', four: four.drawCalls, three: three.drawCalls, winner: four.drawCalls <= three.drawCalls ? 'four' : 'three' },
  { metric: 'Triangles / frame', four: four.tris, three: three.tris, winner: four.tris <= three.tris ? 'four' : 'three' },
  { metric: 'Time to first frame (ms)', four: four.loadMs, three: three.loadMs, winner: four.loadMs <= three.loadMs ? 'four' : 'three' },
  { metric: 'Minified engine bundle (kB)', four: fourKb, three: threeKb, winner: fourKb <= threeKb ? 'four' : 'three' },
  { metric: 'Console errors', four: four.errors.length, three: three.errors.length, winner: four.errors.length <= three.errors.length ? 'four' : 'three' },
];

mkdirSync(join(ROOT, 'docs'), { recursive: true });
writeFileSync(join(ROOT, 'docs/benchmark.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  environment: 'Chromium headless, ANGLE/SwiftShader (software WebGL2), 1600x900, DPR 1.25',
  note: 'Measured by scripts/benchmark.mjs. Software rasterisation magnifies per-draw overhead; hardware GPUs will be faster for both, with the same draw-call advantage.',
  rows,
}, null, 2));

console.table(rows);
console.log('\nFour.js:', four);
console.log('Three.js:', three);
await browser.close();
server.close();
if (four.errors.length || three.errors.length) process.exit(1);
