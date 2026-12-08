#!/usr/bin/env node
// fourjs-mcp — stdio Model Context Protocol server for Four.js v2.0.0.
// Tools: get_fourjs_docs, list_blender_presets, capture_screenshot, check_console_errors,
// get_v2_api_docs, fourjs_scene_codegen, fourjs_look_codegen, fourjs_export_codegen,
// fourjs_fight_codegen, fourjs_physics_codegen, fourjs_render_mode_codegen.
// Four.js is a general creative 3D engine; fighting/rigging is one flagship showcase.
// Playwright is loaded lazily: docs/codegen tools work without it installed.
// No SDK dependency: speaks newline-delimited JSON-RPC 2.0 over stdin/stdout.

import { createInterface } from 'node:readline';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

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
    name: 'get_v2_api_docs',
    description: 'Return Four.js v2.0.0 API docs for one topic: rig, animator, physics, render-mode, glb, combat or editor. Covers Rig, Bone, Animator, AnimationClip, createFightClips, createFighter, CombatSystem, attachFighterBoxes, Physics, CharacterController, SceneEditor, loadGLB/parseGLB/exportGLB and headed/headless/hybrid render modes.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'rig | animator | physics | render-mode | glb | combat | editor (default: all).' },
      },
    },
  },
  {
    name: 'fourjs_scene_codegen',
    description: 'Generate a general Four.js creative scene snippet: spawn geometry/generators, PBR materials, lights, particles, procedural audio and an onFrame loop. Use for building any scene, not just fights.',
    inputSchema: {
      type: 'object',
      properties: {
        theme: { type: 'string', description: 'Scene theme label, e.g. "neon city" or "low-poly island" (default "neon").' },
      },
    },
  },
  {
    name: 'fourjs_look_codegen',
    description: 'Generate a Four.js look-dev snippet: tweak materials (metallic/roughness/emissive), lighting, sky/fog and post-processing (bloom, ssao, ssr, volumetric, exposure) for a chosen mood.',
    inputSchema: {
      type: 'object',
      properties: {
        mood: { type: 'string', description: 'Mood label, e.g. "cyberpunk", "sunset", "clean studio" (default "cyberpunk").' },
      },
    },
  },
  {
    name: 'fourjs_export_codegen',
    description: 'Generate a Four.js export/capture snippet: exportGLB(scene) to binary glTF, engine.captureFrame()/capture() screenshots, and headless step/renderOnce for agents.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'fourjs_fight_codegen',
    description: 'Generate a copy-pasteable Four.js v2 skeletal fight-animation snippet (createFighter, createFightClips, Animator.play with fade/loop/layer/mask/rootMotion, rig.attachHitbox, attachFighterBoxes, CombatSystem, engine.hitStop/shake).',
    inputSchema: {
      type: 'object',
      properties: {
        hero: { type: 'string', description: 'Hero fighter name (default "Hero").' },
        rival: { type: 'string', description: 'Rival fighter name (default "Rival").' },
      },
    },
  },
  {
    name: 'fourjs_physics_codegen',
    description: 'Generate a Four.js v2 physics snippet using Physics.World, Physics.Body/RigidBody and CharacterController.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'fourjs_render_mode_codegen',
    description: 'Generate a Four.js v2 render-mode snippet: headed (humans), headless (AI agents/tests: engine.step/renderOnce/captureFrame) or hybrid, plus engine.setRenderMode.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', description: 'headed | headless | hybrid (default headless).' },
      },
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
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    throw new Error('Playwright is not installed; it is only needed for capture_screenshot/check_console_errors (npm install -D playwright). Docs and codegen tools work without it.');
  }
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


const V2_DOCS = {
  rig: [
    'Rig / Bone (v2.0.0): new Rig({ bones }), rig.bone(name), rig.addBone(bone), rig.update(dt).',
    'new Bone(name, { parent, position, rotation, length }); bone.children, bone.worldPosition().',
    "rig.attachHitbox('handR', { radius: 0.18, offset: [0, 0, 0], active: true }) -> combat sphere on a bone.",
    'attachFighterBoxes(fighter) attaches the standard hitbox/hurtbox set to a fighter or rig.',
  ].join('\n'),
  animator: [
    'Animator / AnimationClip (v2.0.0): new Animator(rig); animator.add(name, clip); animator.update(dt).',
    'new AnimationClip(name, { duration, tracks, loop }); createFightClips() -> { idle, punch, kick, block, hit, ... }.',
    "animator.play(name, { fade, loop, layer, mask, rootMotion }): fade=crossfade seconds, layer=index/name,",
    'mask=bone-name array (only those bones driven), rootMotion=apply root translation to the entity.',
  ].join('\n'),
  physics: [
    'Physics (v2.0.0): Physics.World, Physics.Body, Physics.RigidBody (same class as Body), Physics.CharacterController.',
    'Top-level exports: PhysicsWorld, Body, RigidBody, CharacterController.',
    'const world = new Physics.World({ gravity: [0, -9.8, 0] }); world.add(body); world.step(dt); world.raycast(o, d, maxDist).',
    'new CharacterController(world, { radius, height, speed }); player.move(dir, dt); player.jump(); player.update(dt); player.grounded.',
  ].join('\n'),
  'render-mode': [
    "Render modes (v2.0.0): create(target, { renderMode: 'headed' | 'headless' | 'hybrid', editor: true }).",
    'headed: visible canvas + rAF loop (humans). headless: no display loop (AI agents/tests).',
    'hybrid: headed loop plus on-demand step/capture. engine.setRenderMode(mode) switches at runtime.',
    'engine.step(dt) advances simulation; engine.renderOnce() renders one frame; engine.captureFrame() -> PNG data URL.',
    'engine.hitStop(seconds) freeze-frame impact; engine.shake(amplitude, duration) camera shake.',
  ].join('\n'),
  glb: [
    'GLB (v2.0.0): await loadGLB(urlOrData, { engine }) -> { entities, rig, animator, clips }.',
    'parseGLB(arrayBufferOrUint8Array) parses without attaching; await exportGLB(sceneOrEntity) -> ArrayBuffer.',
  ].join('\n'),
  combat: [
    'Combat (v2.0.0): createFighter(engine, { name, position, color, hp }) -> { entity, rig, animator, body, hp, play }.',
    'const combat = new CombatSystem(engine); combat.addFighter(fighter); combat.onHit(fn); combat.update(dt) each frame.',
    'On hit: engine.hitStop(0.06); engine.shake(0.12, 0.18); hit.defender.animator.play("hit", { fade: 0.05 }).',
  ].join('\n'),
  editor: [
    'SceneEditor (v2.0.0): create(target, { editor: true }) or new SceneEditor(engine). Toggle with F1 or ~.',
    'editor.toggle(), editor.show(), editor.hide(), editor.select(entity), editor.dispose().',
  ].join('\n'),
};

function v2Docs({ topic } = {}) {
  const key = String(topic || '').toLowerCase();
  if (key && V2_DOCS[key]) return text(V2_DOCS[key]);
  if (key) return error(`Unknown topic "${topic}". Use: ${Object.keys(V2_DOCS).join(', ')}`);
  return text(Object.entries(V2_DOCS).map(([k, v]) => `## ${k}\n${v}`).join('\n\n'));
}


function sceneCodegen({ theme = 'neon' } = {}) {
  const label = String(theme || 'neon').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 40) || 'neon';
  return text([
    `// Four.js creative scene: ${label}`,
    "import { create } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true }); // SceneEditor: F1 / ~",
    "app.spawn({ geoName: 'Plane', material: { color: '#0a0f18', metallic: 0.6, roughness: 0.35 }, position: [0, 0, 0] });",
    "app.spawn({ geoName: 'TorusKnot',",
    "  material: { color: '#101820', metallic: 1, roughness: 0.15, emissive: '#19e6ff', emissiveIntensity: 2.5 },",
    '  position: [0, 2, 0] });',
    "app.spawn({ geoName: 'Capsule', material: { color: '#ff3ea5', roughness: 0.4 }, position: [2.5, 1, 0],",
    "  physics: { dynamic: true, shape: 'sphere', radius: 0.5, restitution: 0.6 } });",
    "app.addLight('sun', { color: '#fff2dd', intensity: 2.6, direction: [0.5, 0.85, 0.35] });",
    "app.addLight('point', { color: '#ff2f9a', intensity: 35, range: 18, position: [3, 4, 2] });",
    'app.burst([0, 2, 0], { count: 120, color: [0.2, 0.9, 1, 1] }); // particles',
    "app.audio.music('synthwave'); // procedural audio, starts after a user gesture",
    'app.onFrame((dt, t) => { /* animate anything here */ });',
  ].join('\n'));
}

function lookCodegen({ mood = 'cyberpunk' } = {}) {
  const label = String(mood || 'cyberpunk').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 40) || 'cyberpunk';
  return text([
    `// Four.js look-dev: ${label} — materials, lighting, post`,
    "import { create, material, MAT } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    "const hero = material({ color: '#101820', metallic: 1, roughness: 0.15, emissive: '#19e6ff', emissiveIntensity: 2.5 });",
    "app.spawn({ geoName: 'Sphere', material: hero, position: [0, 1.5, 0] });",
    "app.spawn({ geoName: 'Cube', material: MAT.neon({ emissive: '#ff3ea5' }), position: [2, 0.5, 0] });",
    "app.addLight('point', { color: '#38e0ff', intensity: 30, range: 16, position: [-3, 4, 3] });",
    'app.scene.sky = { top: [0.02, 0.05, 0.12], bottom: [0.01, 0.01, 0.03], sun: [1, 0.95, 0.85], sunIntensity: 2, stars: 0.6 };',
    'app.scene.fog = { density: 0.02, color: [0.03, 0.05, 0.1] };',
    '// Post flags (quality presets set these; override freely):',
    'app.bloom = true; app.ssao = true; app.ssr = true; app.volumetric = true; app.exposure = 1.1;',
    "app.setQuality('ultra');",
  ].join('\n'));
}

function exportCodegen() {
  return text([
    "import { create, exportGLB, loadGLB } from 'four.js';",
    '',
    "const app = create('#stage', { renderMode: 'hybrid', editor: true });",
    '// ... build your scene (spawn / addLight / loadGLB) ...',
    'const glb = await exportGLB(app.scene);           // ArrayBuffer, binary glTF',
    "const blob = new Blob([glb], { type: 'model/gltf-binary' });",
    "const url = URL.createObjectURL(blob);            // download / share the .glb",
    'app.step(1 / 60); app.renderOnce();',
    'const png = app.captureFrame();                   // PNG data URL screenshot',
    "const model = await loadGLB('scene.glb', { engine: app }); // round-trip it back in",
  ].join('\n'));
}

function fightCodegen({ hero = 'Hero', rival = 'Rival' } = {}) {
  const safe = (n, d) => String(n || d).replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 32) || d;
  return text([
    "import { create, createFighter, createFightClips, CombatSystem, attachFighterBoxes } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true }); // SceneEditor: F1 / ~",
    'const clips = createFightClips();',
    `const hero = createFighter(app, { name: '${safe(hero, 'Hero')}', position: [-1.2, 0, 0] });`,
    `const rival = createFighter(app, { name: '${safe(rival, 'Rival')}', position: [1.2, 0, 0] });`,
    'for (const fighter of [hero, rival]) {',
    '  for (const [name, clip] of Object.entries(clips)) fighter.animator.add(name, clip);',
    '  attachFighterBoxes(fighter);',
    "  fighter.rig.attachHitbox('handR', { radius: 0.18, offset: [0, 0, 0], active: true });",
    "  fighter.animator.play('idle', { fade: 0.15, loop: true });",
    '}',
    'const combat = new CombatSystem(app);',
    'combat.addFighter(hero);',
    'combat.addFighter(rival);',
    'combat.onHit((hit) => {',
    '  app.hitStop(0.06);',
    '  app.shake(0.12, 0.18);',
    "  hit.defender.animator.play('hit', { fade: 0.05 });",
    '});',
    "hero.animator.play('punch', { fade: 0.08 });",
    "hero.animator.play('kick', { fade: 0.08, rootMotion: true });",
    "hero.animator.play('block', { fade: 0.05, layer: 'upper', mask: ['spine', 'armL', 'armR'] });",
    'app.onFrame((dt) => combat.update(dt));',
  ].join('\n'));
}

function physicsCodegen() {
  return text([
    "import { create, Physics, CharacterController } from 'four.js';",
    '',
    "const app = create('#stage', {});",
    'const world = app.world; // Physics.World',
    "const crate = new Physics.RigidBody({ shape: 'box', half: [0.5, 0.5, 0.5], dynamic: true });",
    'world.add(crate);',
    'crate.applyImpulse([0, 6, 0]); // Physics.Body === Physics.RigidBody',
    'const player = new CharacterController(world, { radius: 0.35, height: 1.8, speed: 5 });',
    'app.onFrame((dt) => { player.move([0, 0, -1], dt); player.update(dt); });',
  ].join('\n'));
}

function renderModeCodegen({ mode = 'headless' } = {}) {
  const m = ['headed', 'headless', 'hybrid'].includes(mode) ? mode : 'headless';
  const lines = [
    "import { create } from 'four.js';",
    '',
    `const app = create('#stage', { renderMode: '${m}', editor: true });`,
  ];
  if (m !== 'headed') {
    lines.push(
      'app.step(1 / 60);        // advance simulation deterministically',
      'app.renderOnce();        // render exactly one frame',
      'const png = app.captureFrame(); // PNG data URL of that frame',
    );
  }
  lines.push(
    "app.setRenderMode('hybrid'); // switch headed/headless/hybrid at runtime",
    'app.hitStop(0.06); app.shake(0.12, 0.18);',
  );
  return text(lines.join('\n'));
}

async function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0') return null;
  if (msg.method === 'initialize') {
    return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2024-11-05', capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'fourjs-mcp', version: '2.0.0' } } };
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
      else if (name === 'get_v2_api_docs') result = v2Docs(args);
      else if (name === 'fourjs_scene_codegen') result = sceneCodegen(args);
      else if (name === 'fourjs_look_codegen') result = lookCodegen(args);
      else if (name === 'fourjs_export_codegen') result = exportCodegen();
      else if (name === 'fourjs_fight_codegen') result = fightCodegen(args);
      else if (name === 'fourjs_physics_codegen') result = physicsCodegen();
      else if (name === 'fourjs_render_mode_codegen') result = renderModeCodegen(args);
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
