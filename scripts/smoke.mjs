import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8123;
const server = createServer((req, res) => {
  let p = join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  if (!existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
  const ext = extname(p);
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.map': 'application/json' }[ext] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const demo = process.argv[2] || 'island';
await page.goto(`http://127.0.0.1:${PORT}/tests/smoke.html?demo=${demo}&quality=high`);
await page.waitForTimeout(2500);
const info = await page.evaluate(() => ({
  ready: !!window.__READY,
  err: window.__ERR || [],
  stats: window.__STATS || null,
  entities: window.__FOUR_APP ? [...window.__FOUR_APP.scene.entities.values()].slice(0, 6).map((e) => ({
    name: e.name, pos: e.position, visible: e.visible,
    aabb: window.__FOUR_APP.scene.worldAABB(e),
    hasGeo: !!e.mesh?.geo,
  })) : [],
  count: window.__FOUR_APP ? window.__FOUR_APP.scene.entities.size : 0,
  shaderFailures: window.__FOUR_APP ? window.__FOUR_APP.renderer.shaderFailures : [],
  fallback: window.__FOUR_APP ? window.__FOUR_APP.renderer._meshIsFallback : null,
  cam: window.__FOUR_APP ? { pos: window.__FOUR_APP.camera.pos, target: window.__FOUR_APP.camera.target } : null,
  gl: (() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); return g ? g.getParameter(g.VERSION) : 'none'; })(),
}));
await page.screenshot({ path: `/tmp/smoke-${demo}.png` });
console.log(JSON.stringify({ demo, info, errors }, null, 2));
await browser.close();
server.close();
if (!info.ready || info.err.length || errors.length) process.exit(1);
