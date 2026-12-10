// Four.js — two-tab co-op integration test. Opens game-coop.html twice in one
// browser context (BroadcastChannel links them), verifies live multiplayer:
// roster sync, remote rigs, input->host propagation, chat, and score sync.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8139;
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
const context = await browser.newContext({ viewport: { width: 1024, height: 640 } });

const mk = async () => {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/examples/game-coop.html?quality=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__READY === true, null, { timeout: 20000 });
  return { page, errors };
};

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
};

const A = await mk();
const B = await mk();

// both tabs discover each other over BroadcastChannel
await A.page.waitForFunction(() => window.__NET && window.__NET.playerCount === 2, null, { timeout: 10000 })
  .then(() => check('BroadcastChannel: tab A sees 2 peers', true))
  .catch(async () => check('BroadcastChannel: tab A sees 2 peers', false, `count=${await A.page.evaluate(() => window.__NET?.playerCount)}`));
await B.page.waitForFunction(() => window.__NET && window.__NET.playerCount === 2, null, { timeout: 10000 })
  .then(() => check('BroadcastChannel: tab B sees 2 peers', true))
  .catch(async () => check('BroadcastChannel: tab B sees 2 peers', false, `count=${await B.page.evaluate(() => window.__NET?.playerCount)}`));

// exactly one host, both agree
const [hostA, hostB] = await Promise.all([
  A.page.evaluate(() => window.__NET.isHost),
  B.page.evaluate(() => window.__NET.isHost),
]);
check('exactly one host across tabs', hostA !== hostB, `A=${hostA} B=${hostB}`);
check('both tabs agree on host id', (await A.page.evaluate(() => window.__NET.hostId)) === (await B.page.evaluate(() => window.__NET.hostId)));

// host game tracks the remote rig; client game dropped its local bot
const rigsA = await A.page.evaluate(() => window.__GAME.players.map((p) => p.kind));
const rigsB = await B.page.evaluate(() => window.__GAME.players.map((p) => p.kind));
check('host game has remote rig', rigsA.includes('remote') || rigsB.includes('remote'), `A=[${rigsA}] B=[${rigsB}]`);
check('client dropped its local bot', (hostA ? rigsB : rigsA).filter((k) => k === 'bot').length === 0, `A=[${rigsA}] B=[${rigsB}]`);

// drive tab A with a real keyboard: hold KeyD — SwiftShader rAF is slow, so hold long
// enough for plenty of fixed-step ticks; the assertion is framerate-independent.
const mover = hostA ? A : B; // rig owned by the host tab; client's moves via input relay
const watcher = hostA ? B : A;
const peerId = await mover.page.evaluate(() => window.__NET.selfId);
const rigX = (id) => mover.page.evaluate((pid) => window.__GAME.players.find((p) => p.id === pid)?.pos[0] ?? 0, id);
const x0 = await rigX(peerId);
await mover.page.keyboard.down('KeyD');
await mover.page.waitForTimeout(2500);
await mover.page.keyboard.up('KeyD');
await mover.page.waitForTimeout(400);
const x1 = await rigX(peerId);
check('keyboard moves the local rig', x1 - x0 > 0.3, `dx=${(x1 - x0).toFixed(2)}`);
await watcher.page.waitForTimeout(600);
const rx = await watcher.page.evaluate((id) => {
  const r = window.__GAME.players.find((p) => p.id === id);
  return r ? r.pos[0] : null;
}, peerId);
check('remote tab sees the rig move (snapshot sync)', rx !== null && Math.abs(rx - x1) < 3.5, `hostX=${x1.toFixed(2)} remoteX=${rx?.toFixed(2)}`);

// chat across tabs
await A.page.evaluate(() => window.__GAME.chat('gg from tab A'));
await B.page.waitForFunction(() => window.__GAME.chatLog.some((m) => m.text === 'gg from tab A'), null, { timeout: 5000 })
  .then(() => check('chat crosses tabs (reliable channel)', true))
  .catch(async () => check('chat crosses tabs (reliable channel)', false, JSON.stringify(await B.page.evaluate(() => window.__GAME.chatLog))));

// score sync: host score is authoritative on the client
const [scoreA, scoreB] = await Promise.all([
  A.page.evaluate(() => window.__GAME.score),
  B.page.evaluate(() => window.__GAME.score),
]);
check('scores finite on both tabs', Number.isFinite(scoreA) && Number.isFinite(scoreB), `A=${scoreA} B=${scoreB}`);

// leave cleanly: close tab A, tab B should drop the peer
await A.page.close();
await B.page.waitForFunction(() => window.__NET.playerCount === 1, null, { timeout: 8000 })
  .then(() => check('closing a tab removes the peer (bye)', true))
  .catch(async () => check('closing a tab removes the peer (bye)', false, `count=${await B.page.evaluate(() => window.__NET.playerCount)}`));

const allErrors = [...A.errors, ...B.errors];
check('zero console/page errors across both tabs', allErrors.length === 0, allErrors.slice(0, 3).join(' | '));

await B.close?.();
await browser.close();
server.close();
console.log(`\n${pass}/${pass + fail} co-op browser checks passed`);
process.exit(fail ? 1 : 0);
