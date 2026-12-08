import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8127;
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const consoleErrors = [];
const consoleWarnings = [];
const pageErrors = [];
// Warnings are expected signal (invalid bone, missing clip, malformed rig):
// counted and reported, never treated as errors.
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
  else if (m.type() === 'warning') consoleWarnings.push(m.text());
});
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.goto(`http://127.0.0.1:${PORT}/tests/torture.html`);
await page.waitForFunction(() => window.__READY === true, null, { timeout: 20000 });

const order = ['badInputs', 'shaderFailure', 'noWebGL2', 'tsunami', 'spawnDestroy', 'lights50', 'disposal', 'tabSleep', 'contextLoss', 'fighters100', 'brokenRig', 'creative', 'visual'];
const results = [];
for (const name of order) {
  const t0 = Date.now();
  try {
    const r = await page.evaluate((n) => window.T.run(n), name);
    results.push({ ...r, ms: Date.now() - t0 });
  } catch (e) {
    results.push({ name, pass: false, detail: 'runner exception: ' + e.message, ms: Date.now() - t0 });
  }
}
const pageErr = await page.evaluate(() => window.__ERR || []);

console.log('\nFOUR.JS TORTURE GAUNTLET');
console.log('─'.repeat(78));
for (const r of results) {
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name.padEnd(14)} ${(r.ms + 'ms').padStart(7)}  ${r.detail}`);
}
const fpsLines = results
  .map((r) => ({ name: r.name, fps: /\bfps=([\d.]+)/.exec(r.detail || '')?.[1] }))
  .filter((r) => r.fps);
if (fpsLines.length) {
  console.log('fps: ' + fpsLines.map((r) => `${r.name}=${r.fps}`).join(' · '));
}
console.log('─'.repeat(78));
const failed = results.filter((r) => !r.pass);
const errTotal = consoleErrors.length + pageErrors.length + pageErr.length;
console.log(`tests: ${results.length - failed.length}/${results.length} passed · console errors: ${consoleErrors.length} · console warnings (not errors): ${consoleWarnings.length} · page errors: ${pageErrors.length + pageErr.length}`);
if (consoleErrors.length) console.log('console:', consoleErrors.slice(0, 5));
if (pageErrors.length || pageErr.length) console.log('page:', pageErrors.concat(pageErr).slice(0, 5));
await browser.close();
server.close();
if (failed.length || errTotal) process.exit(1);
