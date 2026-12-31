#!/usr/bin/env node
// Opt-in hardware smoke test for Chrome's real WebGPU implementation.
// This is intentionally separate from `npm run test:all`, which uses a mock device.
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entry = '/tests/webgpu-hardware.html';
const screenshotPath = process.env.WEBGPU_HARDWARE_SCREENSHOT || '/tmp/fourjs-webgpu-hardware.png';
const candidates = [
  process.env.WEBGPU_CHROME_BIN,
  process.env.CHROME_BIN,
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = candidates.find((candidate) => existsSync(candidate));

const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
]);
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? entry : pathname;
    const file = path.resolve(root, `.${relative}`);
    if (!file.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const fileStat = await stat(file);
    if (!fileStat.isFile()) throw new Error('Not a file');
    response.writeHead(200, {
      'Content-Type': mime.get(path.extname(file)) || 'application/octet-stream',
      'Content-Length': fileStat.size,
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

let browser;
let exitCode = 0;
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: [
      '--no-sandbox',
      '--headless=new',
      '--use-angle=vulkan',
      '--enable-features=Vulkan',
      '--disable-vulkan-surface',
      '--enable-unsafe-webgpu',
      '--window-size=1280,720',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 900 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  const response = await page.goto(`http://127.0.0.1:${port}${entry}`, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`Smoke-test page returned HTTP ${response?.status() ?? 'no response'}`);
  await page.waitForFunction(() => {
    const status = window.__fourjsWebgpuResult?.status;
    return status === 'ready' || status === 'failed';
  }, null, { timeout: 90000 });
  const ready = await page.evaluate(() => window.__fourjsWebgpuResult);
  if (ready.status !== 'ready') throw new Error(ready.error || 'WebGPU smoke test failed during initialization');
  if (ready.backend !== 'webgpu') throw new Error(`Expected WebGPU backend; got ${ready.backend}`);

  const before = await page.evaluate(() => window.__fourjsCaptureFinalComposite());
  const movedStats = await page.evaluate(() => window.__fourjsSetSkinPose(0.9));
  const after = await page.evaluate(() => window.__fourjsCaptureFinalComposite());
  const beforePixels = Buffer.from(before.pixels, 'base64');
  const afterPixels = Buffer.from(after.pixels, 'base64');
  if (before.width !== after.width || before.height !== after.height || before.format !== after.format) {
    throw new Error('GPU readback dimensions or format changed during the smoke test.');
  }
  if (beforePixels.equals(afterPixels)) {
    throw new Error('Moving the weighted joint did not change the final GPU composite readback.');
  }
  if (movedStats.drawCalls < 5 || movedStats.tris < 1) {
    throw new Error(`Expected real mesh and bloom draw calls after joint movement; got ${JSON.stringify(movedStats)}`);
  }
  if (pageErrors.length) throw new Error(`Browser page errors: ${pageErrors.join('; ')}`);
  if (consoleErrors.length) throw new Error(`Browser console errors: ${consoleErrors.join('; ')}`);

  await mkdir(path.dirname(screenshotPath), { recursive: true });
  await page.locator('#preview').screenshot({ path: screenshotPath });
  const result = {
    status: 'PASS',
    chrome: executablePath || 'Playwright-managed Chromium',
    adapter: ready.adapter,
    adapterInfo: ready.adapterInfo,
    features: { webgpu: true, gpuSkinningVisibleInFinalComposite: true, hdrBloomPasses: true },
    initialStats: ready.stats,
    movedStats,
    finalCompositeReadback: { width: after.width, height: after.height, format: after.format },
    screenshot: screenshotPath,
    screenshotSource: 'CPU preview of the mapped final GPU composite; not a WebGPU canvas screenshot',
  };
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  exitCode = 1;
  console.error(`WebGPU hardware smoke test failed: ${error?.stack || error}`);
} finally {
  await browser?.close().catch(() => {});
  await new Promise((resolve) => server.close(resolve));
}
process.exitCode = exitCode;
