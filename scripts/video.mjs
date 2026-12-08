// 15-second side-by-side capture: Four.js vs three.js playing the same game.
// Deterministic capture: HeadlessExperimental.beginFrame drives every composited
// frame manually, so output is independent of headless compositor scheduling.
// Games clamp dt to 0.05 s, so 300 ticks = 15 s of game time; encode at 20 fps.
// Audio bed: scripts/make_music.py -> /tmp/fourjs-music.wav; ffmpeg assembles the mp4.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = '/tmp/fourjs-frames';
const GAME_SECONDS = 15.0;
const TICK_DT = 0.05; // matches the games' dt clamp -> encode fps = 1/TICK_DT = 20
mkdirSync(OUT, { recursive: true });
const PORT = 8132;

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
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--run-all-compositor-stages-before-draw', '--enable-begin-frame-control'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/examples/video-compare.html?video=1`);
await page.waitForFunction(() => {
  const a = document.getElementById('fF')?.contentWindow?.__READY;
  const b = document.getElementById('fT')?.contentWindow?.__READY;
  return a === true && b === true;
}, { timeout: 25000 }).catch(() => console.log('warning: iframes not fully ready, capturing anyway'));
await page.waitForTimeout(3000); // warm shaders/geometry (wall time; game clock stays frozen until frames are driven)

const session = await page.context().newCDPSession(page);
let last = Date.now(), gt = 0, i = 0, lastBuf = null, missing = 0;
const t0 = Date.now();
while (gt < GAME_SECONDS && i < 900) {
  const now = Date.now();
  gt += Math.min((now - last) / 1000, TICK_DT);
  last = now;
  const r = await session.send('HeadlessExperimental.beginFrame', { screenshot: { format: 'png' } });
  const buf = r.screenshotData ? Buffer.from(r.screenshotData, 'base64') : lastBuf;
  if (!buf) { missing++; continue; }
  if (!r.screenshotData) missing++;
  lastBuf = buf;
  writeFileSync(join(OUT, `f${String(i).padStart(5, '0')}.png`), buf);
  i++;
}
const wall = (Date.now() - t0) / 1000;
console.log(`captured ${i} frames = ${(i * TICK_DT).toFixed(1)}s game time in ${wall.toFixed(0)}s wall (missing buffers: ${missing})`);
console.log(`encode: ffmpeg -framerate ${(1 / TICK_DT).toFixed(3)} -i ${OUT}/f%05d.png ...`);
await browser.close();
server.close();
