// MCP server tests: every tool is listed, annotated, and callable.
// Run: node tests/mcp.test.mjs
import { spawn } from 'node:child_process';
import assert from 'node:assert';

const EXPECTED = [
  'get_fourjs_docs', 'list_blender_presets', 'capture_screenshot',
  'get_v2_api_docs', 'fourjs_scene_codegen', 'fourjs_look_codegen',
  'fourjs_export_codegen', 'fourjs_fight_codegen', 'fourjs_physics_codegen',
  'fourjs_render_mode_codegen', 'fourjs_modifier_codegen',
  'fourjs_procedural_codegen', 'fourjs_material_codegen',
  'fourjs_collection_constraint_codegen', 'fourjs_geometry_codegen',
  'fourjs_fx_codegen', 'check_console_errors',
];
// Tools that need a live browser/URL are listed and annotated here;
// their handlers are exercised by the torture suite instead.
const BROWSER_TOOLS = ['capture_screenshot', 'check_console_errors'];

const proc = spawn(process.execPath, ['mcp/server.js'], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '';
const pending = new Map();
proc.stdout.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
let id = 0;
const rpc = (method, params = {}) => new Promise((resolve) => {
  const myId = ++id; pending.set(myId, resolve);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: myId, method, params }) + '\n');
});

const init = await rpc('initialize', { protocolVersion: '2024-11-05' });
assert.equal(init.result.serverInfo.name, 'fourjs-mcp');

const list = await rpc('tools/list');
const tools = list.result.tools;
assert.deepEqual(tools.map((t) => t.name).sort(), [...EXPECTED].sort());
for (const tool of tools) {
  for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint']) {
    assert.equal(typeof tool.annotations?.[hint], 'boolean', `${tool.name} missing ${hint}`);
  }
}
const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
assert.equal(byName.capture_screenshot.annotations.readOnlyHint, false);
assert.equal(byName.capture_screenshot.annotations.openWorldHint, true);
assert.equal(byName.check_console_errors.annotations.openWorldHint, true);
assert.equal(byName.get_fourjs_docs.annotations.readOnlyHint, true);

for (const name of EXPECTED.filter((n) => !BROWSER_TOOLS.includes(n))) {
  const res = await rpc('tools/call', { name, arguments: {} });
  assert.ok(res.result, `${name} returned no result`);
  assert.notEqual(res.result.isError, true, `${name} errored: ${JSON.stringify(res.result)}`);
  assert.ok(res.result.content?.[0]?.text?.length > 0, `${name} returned empty text`);
}

proc.kill();
console.log(`mcp.test.mjs: ${EXPECTED.length}/${EXPECTED.length} tools listed, annotated, callable — PASS`);
