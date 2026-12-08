import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'examples/screenshots');
mkdirSync(OUT, { recursive: true });
const PORT = 8125;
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
const pages = [
  ['island', 'examples/island.html', 2600],
  ['arena', 'examples/arena.html', 2600],
  ['neon', 'examples/neon.html', 2600],
  ['asteroids', 'examples/asteroids.html', 2600],
  ['game-four', 'examples/game-four.html', 3200],
  ['game-three', 'examples/game-three.html', 3200],
  ['atelier', 'examples/atelier.html', 4200],
  ['fight-v2', 'examples/fight.html', 4200],
];
for (const [name, path, wait] of pages) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/${path}?q=high`);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(OUT, `${name}.png`), timeout: 90000 });
  console.log(`${name}.png`, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'ok');
  await page.close();
}
await browser.close();
server.close();
