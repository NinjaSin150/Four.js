#!/usr/bin/env node
// fourjs-mcp — stdio Model Context Protocol server for Four.js.
// Tools: get_fourjs_docs, list_blender_presets, capture_screenshot, check_console_errors.
// No SDK dependency: speaks newline-delimited JSON-RPC 2.0 over stdin/stdout.

import { createInterface } from 'node:readline';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const DOCS = resolve(ROOT, 'llms.txt');

const TOOLS = [
  {
    name: 'get_fourjs_docs',
    description: 'Return the Four.js API cheat sheet, optionally filtered to lines matching a query. Use this before writing Four.js code.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Case-insensitive filter, e.g. "physics" or "material".' },
        limit: { type: 'number', description: 'Maximum lines to return (default 120).' },
      },
    },
  },
  {
    name: 'list_blender_presets',
    description: 'List the .blend -> .glb conversion presets shipped with Four.js.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'capture_screenshot',
    description: 'Open a URL in headless Chromium (WebGL2 via SwiftShader) and save a PNG screenshot.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'http(s) URL to capture.' },
        output: { type: 'string', description: 'Absolute or relative PNG output path.' },
        waitMs: { type: 'number', description: 'Wait before capture (default 2500).' },
        width: { type: 'number', description: 'Viewport width (default 1600).' },
        height: { type: 'number', description: 'Viewport height (default 900).' },
      },
      required: ['url', 'output'],
    },
  },
  {
    name: 'check_console_errors',
    description: 'Open a URL and report console errors, uncaught exceptions and failed requests.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string' },
        waitMs: { type: 'number', description: 'Observation window in ms (default 2500).' },
      },
      required: ['url'],
    },
  },
];

const BLENDER_PRESETS = [
  { name: 'default', args: 'export_apply=True export_animations=True export_cameras=False export_extras=True', description: 'Apply modifiers, export animations and extras.' },
  { name: 'animation', args: 'export_apply=True export_animations=True export_frame_range=True export_force_sampling=True', description: 'Optimised for keyframed character animation.' },
  { name: 'static', args: 'export_apply=True export_animations=False export_lights=False export_cameras=False', description: 'Static props, smallest file.' },
  { name: 'glb', args: 'export_format=GLB', description: 'Binary glTF container (default).' },
];

function text(obj) {
  return { content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }] };
}

function error(msg) {
  return { content: [{ type: 'text', text: `Error: ${msg}` }], isError: true };
}

async function launchBrowser() {
  return chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
}

async function getDocs({ query, limit = 120 }) {
  if (!existsSync(DOCS)) return error(`llms.txt not found at ${DOCS}`);
  const all = readFileSync(DOCS, 'utf8').split('\n');
  const lines = query ? all.filter((l) => l.toLowerCase().includes(String(query).toLowerCase())) : all;
  return text(lines.slice(0, Math.max(1, Math.min(limit, 400))).join('\n'));
}

async function screenshot({ url, output, waitMs = 2500, width = 1600, height = 900 }) {
  if (!/^https?:\/\//.test(String(url))) return error('url must start with http:// or https://');
  const out = resolve(String(output));
  if (!out.toLowerCase().endsWith('.png')) return error('output must end with .png');
  mkdirSync(dirname(out), { recursive: true });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: out });
    const bytes = existsSync(out) ? statSync(out).size : 0;
    return text({ ok: bytes > 1000, path: out, bytes, consoleErrors: errors });
  } finally {
    await browser.close();
  }
}

async function checkErrors({ url, waitMs = 2500 }) {
  if (!/^https?:\/\//.test(String(url))) return error('url must start with http:// or https://');
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    const failed = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('uncaught: ' + e.message));
    page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText || ''}`));
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(waitMs);
    const gl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl2');
      return g ? g.getParameter(g.VERSION) : 'none';
    });
    return text({ url, ok: errors.length === 0, consoleErrors: errors, failedRequests: failed, webgl2: gl });
  } finally {
    await browser.close();
  }
}

async function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0') return null;
  if (msg.method === 'initialize') {
    return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2024-11-05', capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'fourjs-mcp', version: '1.0.0' } } };
  }
  if (msg.method === 'notifications/initialized' || msg.method === 'initialized') return null;
  if (msg.method === 'ping') return { jsonrpc: '2.0', id: msg.id, result: {} };
  if (msg.method === 'tools/list') return { jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } };
  if (msg.method === 'tools/call') {
    const name = msg.params?.name;
    const args = msg.params?.arguments || {};
    let result;
    try {
      if (name === 'get_fourjs_docs') result = await getDocs(args);
      else if (name === 'list_blender_presets') result = text(BLENDER_PRESETS);
      else if (name === 'capture_screenshot') result = await screenshot(args);
      else if (name === 'check_console_errors') result = await checkErrors(args);
      else result = error(`Unknown tool: ${name}`);
    } catch (e) {
      result = error(e?.message || String(e));
    }
    return { jsonrpc: '2.0', id: msg.id, result };
  }
  if (msg.id !== undefined) {
    return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
  }
  return null;
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try { msg = JSON.parse(trimmed); } catch { return; }
  const res = await handle(msg);
  if (res) process.stdout.write(JSON.stringify(res) + '\n');
});
rl.on('close', () => process.exit(0));

process.stderr.write('fourjs-mcp listening on stdio\n');
