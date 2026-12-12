import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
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
// Ephemeral port: fixed ports collide with parallel runs / screenshots.
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
try {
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

  const order = ['badInputs', 'shaderFailure', 'noWebGL2', 'tsunami', 'spawnDestroy', 'lights50', 'disposal', 'tabSleep', 'contextLoss', 'fighters100', 'brokenRig', 'creative', 'hostileSurfaces', 'visual'];
  // Bound every stage so a hung stage fails the run instead of hanging CI
  // forever. Generous vs the slowest known stage on SwiftShader.
  const STAGE_TIMEOUT_MS = 240000;
  const results = [];
  for (const name of order) {
    const t0 = Date.now();
    let timer = null;
    try {
      const r = await Promise.race([
        page.evaluate((n) => window.T.run(n), name),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`stage timed out after ${STAGE_TIMEOUT_MS}ms`)), STAGE_TIMEOUT_MS);
        }),
      ]);
      results.push({ ...r, ms: Date.now() - t0 });
    } catch (e) {
      results.push({ name, pass: false, detail: 'runner exception: ' + e.message, ms: Date.now() - t0 });
    } finally {
      if (timer) clearTimeout(timer); // else the loser timer holds the process open
    }
  }
  const pageErr = await page.evaluate(() => window.__ERR || []).catch(() => ['page unreachable after stages']);

  console.log('\nFOUR.JS TORTURE GAUNTLET');
  console.log('─'.repeat(78));
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name.padEnd(16)} ${(r.ms + 'ms').padStart(7)}  ${r.detail}`);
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
  if (failed.length || errTotal) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
