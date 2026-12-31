import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const OUT = join(ROOT, 'examples/screenshots');
mkdirSync(OUT, { recursive: true });
const server = createServer((req, res) => {
  let p;
  try {
    p = resolve(join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  } catch {
    res.writeHead(400); res.end('bad request'); return;
  }
  // Containment: never serve outside the repo root (../ traversal).
  if (p !== ROOT && !p.startsWith(ROOT + sep)) {
    res.writeHead(403); res.end('forbidden'); return;
  }
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
  const type = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.css': 'text/css', '.png': 'image/png', '.json': 'application/json',
    '.wasm': 'application/wasm',
  }[extname(p)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(p));
});
// Ephemeral port: fixed ports collide with parallel runs / torture.
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
// Optional suffix: `node scripts/screenshots.mjs marathon5` writes
// <name>-marathon5.png instead of overwriting the canonical shots, so
// same-camera before/after proof sheets can be built across loops.
const SUFFIX = (process.argv[2] || '').replace(/[^a-z0-9-]/gi, '');
const pages = [
  ['island', 'examples/island.html', 2600],
  ['arena', 'examples/arena.html', 2600],
  ['neon', 'examples/neon.html', 2600],
  ['asteroids', 'examples/asteroids.html', 2600],
  ['game-four', 'examples/game-four.html', 3200],
  ['game-three', 'examples/game-three.html', 3200],
  ['atelier', 'examples/atelier.html', 4200],
  ['fight-v2', 'examples/fight.html', 4200],
  ['showcase', 'examples/showcase.html', 3600],
];
let failures = 0;
try {
  for (const [name, path, wait] of pages) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      const quality = path.includes('showcase') ? 'cinematic' : 'high';
      const shot = path.includes('showcase') ? '&shot=1' : '';
      await page.goto(`http://127.0.0.1:${PORT}/${path}?q=${quality}${shot}`);
      await page.waitForTimeout(wait);
      await page.screenshot({ path: join(OUT, SUFFIX ? `${name}-${SUFFIX}.png` : `${name}.png`), timeout: 90000 });
    } catch (e) {
      errors.push('screenshot failed: ' + e.message);
    }
    if (errors.length) failures++;
    console.log(SUFFIX ? `${name}-${SUFFIX}.png` : `${name}.png`, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'ok');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
// A broken example page must fail the screenshots job, not just log.
if (failures) {
  console.log(`screenshots: ${failures}/${pages.length} pages had errors`);
  process.exitCode = 1;
}
