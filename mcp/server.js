#!/usr/bin/env node
// fourjs-mcp — stdio Model Context Protocol server for Four.js v2.0.0.
// Tools: get_fourjs_docs, list_blender_presets, capture_screenshot, check_console_errors,
// get_v2_api_docs, fourjs_scene_codegen, fourjs_look_codegen, fourjs_export_codegen,
// fourjs_fight_codegen, fourjs_physics_codegen, fourjs_render_mode_codegen,
// fourjs_modifier_codegen, fourjs_procedural_codegen, fourjs_material_codegen,
// fourjs_collection_constraint_codegen, fourjs_geometry_codegen,
// fourjs_fx_codegen (v2.0.0 creative-tools APIs; original codegen strings).
// Four.js is a general creative 3D engine; fighting/rigging is one flagship showcase.
// Playwright is loaded lazily: docs/codegen tools work without it installed.
// No SDK dependency: speaks newline-delimited JSON-RPC 2.0 over stdin/stdout.

import { createInterface } from 'node:readline';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not URL.pathname: pathname stays percent-encoded, so a
// checkout under a path with spaces (or on Windows) resolved llms.txt wrong.
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DOCS = resolve(ROOT, 'llms.txt');

const TOOLS = [
  {
    name: 'get_fourjs_docs',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Return the Four.js API cheat sheet, optionally filtered to lines matching a query. Use this before writing Four.js code.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Case-insensitive filter, e.g. "physics" or "material".' },
        limit: { type: 'integer', minimum: 1, maximum: 400, description: 'Maximum lines to return (default 120).' },
      },
    },
  },
  {
    name: 'list_blender_presets',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'List the optional external .blend -> .glb converter presets. Blender is GPL; the converter runs bpy in a separate Blender process, is GPL-2.0-or-later, and is not linked into the MIT engine (clean-room concepts only).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'capture_screenshot',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    description: 'Open a URL in headless Chromium (WebGL2 via SwiftShader) and save a PNG screenshot.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'http(s) URL to capture.' },
        output: { type: 'string', description: 'Absolute or relative PNG output path.' },
        waitMs: { type: 'integer', minimum: 0, maximum: 60000, description: 'Wait before capture (default 2500).' },
        width: { type: 'integer', minimum: 200, maximum: 3840, description: 'Viewport width (default 1600).' },
        height: { type: 'integer', minimum: 200, maximum: 2160, description: 'Viewport height (default 900).' },
      },
      required: ['url', 'output'],
    },
  },
  {
    name: 'get_v2_api_docs',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Return Four.js v2.0.0 API docs for one topic: rig, animator, physics, render-mode, glb, combat, editor, modifier, procedural, material, collection, quality, geometry, particles, audio, core or showdown. General creative engine docs (modifiers/scatter/materials/collections/quality) plus Rig/Animator/CombatSystem, Physics, SceneEditor, GLB and headed/headless/hybrid render modes.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', enum: ['rig', 'animator', 'physics', 'render-mode', 'glb', 'combat', 'editor', 'modifier', 'procedural', 'material', 'collection', 'quality', 'geometry', 'particles', 'audio', 'core', 'showdown'], description: 'Docs topic (default: all).' },
      },
    },
  },
  {
    name: 'fourjs_scene_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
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
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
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
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js export/capture snippet: exportGLB(scene) to binary glTF, engine.captureFrame()/capture() screenshots, and headless step/renderOnce for agents.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'fourjs_fight_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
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
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2 physics snippet using Physics.World, Physics.Body/RigidBody and CharacterController.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'fourjs_render_mode_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2 render-mode snippet: headed (humans), headless (AI agents/tests: engine.step/renderOnce/captureFrame) or hybrid, plus engine.setRenderMode.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['headed', 'headless', 'hybrid'], description: 'Render mode (default headless).' },
      },
    },
  },
  {
    name: 'fourjs_modifier_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2.0.0 modifier-stack snippet (ModifierStack + modifiers.subdivision/mirror/array/solidify/bevel, non-destructive until stack.apply()). Blender-inspired concepts, clean-room Four.js API.',
    inputSchema: {
      type: 'object',
      properties: {
        geoName: { type: 'string', enum: ['Cube', 'Box', 'RoundedBox', 'Sphere', 'Icosphere', 'Cylinder', 'Cone', 'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Tube', 'Lathe'], description: 'Base geometry (default Cube).' },
        modifiers: {
          type: 'array',
          items: { type: 'string', enum: ['subdivision', 'mirror', 'array', 'solidify', 'bevel'] },
          description: 'Which modifiers to include, emitted in stack order mirror -> array -> bevel -> solidify -> subdivision (default: all five).',
        },
      },
    },
  },
  {
    name: 'fourjs_procedural_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2.0.0 procedural scatter snippet: seededRandom(seed) for reproducibility, scatter({ count, seed, area, minDistance }) transforms, createInstances({ geoName, material, transforms }) merged into one entity.',
    inputSchema: {
      type: 'object',
      properties: {
        geoName: { type: 'string', enum: ['Cube', 'Box', 'RoundedBox', 'Sphere', 'Icosphere', 'Cylinder', 'Cone', 'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Tube', 'Lathe'], description: 'Instanced geometry (default Cone).' },
        count: { type: 'integer', minimum: 1, maximum: 10000, description: 'Instance count, clamped 1..10000 (default 300).' },
        seed: { type: 'integer', minimum: 0, maximum: 2147483647, description: 'Scatter seed; same seed = same layout (default 1337).' },
      },
    },
  },
  {
    name: 'fourjs_material_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2.0.0 principled-material snippet with procedural texture nodes: principledMaterial({ baseColor, metallic, roughness, clearcoat, ... }) driven by noiseTexture through a colorRamp (one procedural spec per material; voronoiTexture can drive the ramp instead).',
    inputSchema: {
      type: 'object',
      properties: {
        style: { type: 'string', description: 'Material label, e.g. "weathered copper" or "alien marble" (default "weathered metal").' },
        baseColor: { type: 'string', description: 'Base hex color #rrggbb (default #8a5a2b).' },
      },
    },
  },
  {
    name: 'fourjs_collection_constraint_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js v2.0.0 collections + constraints snippet: new Collection(name) grouping, constraints.copyLocation/copyRotation/limitLocation/limitRotation/lookAt via entity.addConstraint, entity.keyframe(path, value, time) and entity.addDriver(path, { target, path, expression }).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Collection name (default "Props").' },
      },
    },
  },
  {
    name: 'fourjs_geometry_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js geometry snippet: every geoName generator (Cube, RoundedBox, Sphere, Icosphere, Cylinder, Cone, Torus, TorusKnot, Capsule, Plane, Tube, Lathe) plus direct geo.* calls and GENERATORS lookup.',
    inputSchema: {
      type: 'object',
      properties: {
        geoName: { type: 'string', enum: ['Cube', 'Box', 'RoundedBox', 'Sphere', 'Icosphere', 'Cylinder', 'Cone', 'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Tube', 'Lathe'], description: 'Featured geometry (default TorusKnot).' },
      },
    },
  },
  {
    name: 'fourjs_fx_codegen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Generate a Four.js particles + procedural audio snippet: app.burst/app.trail, audio.sfx/music/stopMusic/setMuted (no audio assets; starts after a user gesture).',
    inputSchema: {
      type: 'object',
      properties: {
        theme: { type: 'string', enum: ['synthwave', 'chill', 'battle', 'ambient', 'arcade'], description: 'Music theme (default synthwave).' },
      },
    },
  },
  {
    name: 'check_console_errors',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    description: 'Open a URL and report console errors, uncaught exceptions and failed requests.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'http(s) URL to open.' },
        waitMs: { type: 'integer', minimum: 0, maximum: 60000, description: 'Observation window in ms (default 2500).' },
      },
      required: ['url'],
    },
  },
];

// Mirrors src/converter/convert.py --preset (Blender runs as a separate
// external program; these are just the CLI flags passed after `--`).
const BLENDER_PRESETS = [
  { name: 'default', args: '--preset default', description: 'Balanced: modifiers applied, animations + skinning on, cameras/lights off.' },
  { name: 'animation', args: '--preset animation [--frame-range START END]', description: 'Keyframed characters: animations, skins, shape keys, forced sampling.' },
  { name: 'static', args: '--preset static', description: 'Static props, smallest file: no animations/skins/shape keys/extras.' },
  { name: 'game', args: '--preset game', description: 'Game-engine ready: tangents, active vertex colors, image quality 90.' },
  { name: 'web', args: '--preset web', description: 'Smallest download: Draco + WebP images (needs a Draco-capable loader).' },
  { name: 'custom', args: '--preset web --no-draco --tangents --collection NAME --image-format jpeg --image-quality 85', description: 'Any explicit flag overrides the preset; --help / --list-presets need no Blender.' },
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
  if (query != null && typeof query !== 'string') return error('query must be a string');
  if (!existsSync(DOCS)) return error(`llms.txt not found at ${DOCS}`);
  const all = readFileSync(DOCS, 'utf8').split('\n');
  const lines = query ? all.filter((l) => l.toLowerCase().includes(String(query).toLowerCase())) : all;
  const n = Number.isFinite(Number(limit)) ? Number(limit) : 120;
  return text(lines.slice(0, Math.max(1, Math.min(Math.round(n), 400))).join('\n'));
}

function validHttpUrl(url) {
  try {
    const u = new URL(String(url));
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname ? u.href : null;
  } catch { return null; }
}

async function screenshot({ url, output, waitMs = 2500, width = 1600, height = 900 }) {
  waitMs = clampInt(waitMs, 2500, 0, 60000);
  width = clampInt(width, 1600, 200, 3840);
  height = clampInt(height, 900, 200, 2160);
  url = validHttpUrl(url);
  if (!url) return error('url must be a valid http:// or https:// URL');
  if (typeof output !== 'string' || !output) return error('output must be a PNG path string');
  const out = resolve(output);
  if (!out.toLowerCase().endsWith('.png')) return error('output must end with .png');
  if (existsSync(out) && statSync(out).isDirectory()) return error('output is a directory');
  const browser = await launchBrowser();
  try {
    // Create the output dir only once a browser actually launched, so a
    // missing-Playwright failure has no filesystem side effect.
    mkdirSync(dirname(out), { recursive: true });
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && errors.length < 50) errors.push(m.text()); });
    page.on('pageerror', (e) => { if (errors.length < 50) errors.push(e.message); });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: out });
    const bytes = existsSync(out) ? statSync(out).size : 0;
    return text({ ok: bytes > 1000, path: out, bytes, consoleErrors: errors });
  } finally {
    // A close() failure must not mask the screenshot result/error.
    try { await browser.close(); } catch { /* browser already gone */ }
  }
}

async function checkErrors({ url, waitMs = 2500 }) {
  waitMs = clampInt(waitMs, 2500, 0, 60000);
  url = validHttpUrl(url);
  if (!url) return error('url must be a valid http:// or https:// URL');
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    const failed = [];
    page.on('console', (m) => { if (m.type() === 'error' && errors.length < 50) errors.push(m.text()); });
    page.on('pageerror', (e) => { if (errors.length < 50) errors.push('uncaught: ' + e.message); });
    page.on('requestfailed', (r) => { if (failed.length < 50) failed.push(`${r.url()} ${r.failure()?.errorText || ''}`); });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(waitMs);
    const gl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl2');
      return g ? g.getParameter(g.VERSION) : 'none';
    });
    return text({ url, ok: errors.length === 0, consoleErrors: errors, failedRequests: failed, webgl2: gl });
  } finally {
    try { await browser.close(); } catch { /* browser already gone */ }
  }
}


const V2_DOCS = {
  rig: [
    'Rig / Bone (v2.0.0): new Rig({ bones: [{ name, parent, position, rotation }] }); bone names are exact/case-sensitive.',
    'rig.getBone(nameOrIndex), rig.boneIndex(name), rig.boneWorldPosition(name, out), rig.update(rootMatrix?).',
    'new Bone({ name, parentIndex, position, rotation }); bone.children holds child indices.',
    "rig.attachHitbox('HandR', { radius: 0.18, offset: [0, 0, 0], active: true }) -> combat sphere on a bone (unknown bone = warned no-op).",
    'attachFighterBoxes(fighter) attaches the standard hitbox/hurtbox set to a fighter or rig.',
  ].join('\n'),
  animator: [
    'Animator / AnimationClip (v2.0.0): new Animator(rig, clips?); animator.add(name, clip); animator.update(dt, entity?).',
    'new AnimationClip({ name, loop, tracks: { BoneName: { times, positions, rotations } } }); createFightClips() -> { idle, punch, kick, block, hit, ... }.',
    "animator.play(name, { fade, loop, layer, mask, rootMotion }): fade=crossfade seconds, layer=index/name,",
    'mask=exact bone-name array (e.g. ["Spine", "UpperArmL"]) or "upper"/"lower" preset, rootMotion=apply root translation to the entity.',
  ].join('\n'),
  physics: [
    'Physics (v2.0.0): Physics.World, Physics.Body, Physics.RigidBody (same class as Body), Physics.CharacterController.',
    'Top-level exports: PhysicsWorld, Body, RigidBody, CharacterController.',
    'const world = new Physics.World({ gravity: [0, -9.8, 0] }); world.add(body); world.step(dt); world.raycast(o, d, maxDist).',
    'new CharacterController(world, { radius, height, speed }); player.move(dir, dt) steps once (or move(dir) + update(dt) — never both, that double-steps); player.jump(); player.grounded.',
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
    'parseGLB(arrayBufferOrUint8Array) parses without attaching; exportGLB(sceneOrEntities) -> ArrayBuffer (synchronous).',
  ].join('\n'),
  combat: [
    'Combat (v2.0.0): createFighter(engine, { name, position, color, hp }) -> { entity, rig, animator, body, hp, play }.',
    'const combat = new CombatSystem(engine); combat.addFighter(fighter); combat.onHit(fn); combat.update(dt) each frame.',
    'On hit: engine.hitStop(0.06); engine.shake(0.12, 0.18); hit.defender.animator.play("hit", { fade: 0.05 }).',
  ].join('\n'),
  editor: [
    'SceneEditor (v2.0.0): create(target, { editor: true }) or new SceneEditor(engine). Toggle with F1 or ~.',
    'editor.toggle()/show()/hide(), editor.select(entityOrIdOrName), editor.setMode("move"|"rotate"|"scale"),',
    'editor.addPrimitive(geoName), editor.addLight(type), editor.duplicateSelected(), editor.deleteSelected(),',
    'editor.burst(opts), editor.capture() -> PNG data URL, editor.exportCode() -> rebuild snippet,',
    'await editor.exportGLB() -> ArrayBuffer, editor.pick(clientX, clientY), editor.refresh(), editor.dispose().',
    'Panels: entities/collections, create, gizmo drag, transform, constraints, material, animation',
    'preview (play/pause + clip buttons), lighting, post, particles/audio, export code/.glb/PNG.',
  ].join('\n'),
  geometry: [
    'Geometry (v2.0.0): spawn geoName one of Cube, Box, RoundedBox, Sphere, Icosphere, Cylinder, Cone,',
    'Torus, TorusKnot, Capsule, Plane, Tube, Lathe (GENERATORS map). Direct builders via geo.*:',
    'geo.cube(w,h,d), geo.uvSphere(r,seg,rings), geo.icosphere(r,sub), geo.cylinder/cone/torus/torusKnot/',
    'capsule/plane, geo.mergeGeos(list), geo.transformGeo(g, matrix), geo.buildLods(g), geo.decimate(g).',
    'Geometry data: { positions, normals, uvs, indices, aabb } typed arrays; pass as spawn({ geo }).',
  ].join('\n'),
  particles: [
    'Particles (v2.0.0): app.burst(pos, { count, speed, spread, color:[r,g,b,a], size, sizeEnd, life,',
    'gravity, drag }); app.trail(pos, { rate, dt, vel, color, size, life, spread, jitter, from }).',
    'One pooled ParticleSystem (app.particles), one instanced draw; emit/burst/trail/update/clear.',
  ].join('\n'),
  audio: [
    'Audio (v2.0.0, procedural, no assets; starts after a user gesture):',
    "app.audio.sfx('pickup'|'jump'|'hit'|'laser'|'explosion'|'ui', { pitch, volume, pan });",
    "app.audio.music('synthwave'|'chill'|'battle'|'ambient'|'arcade'); app.audio.stopMusic();",
    'app.audio.setMuted(bool) / toggleMute(); app.audio.theme is the playing theme or null.',
  ].join('\n'),
  core: [
    "Lean entry (v2.0.0): import { create } from 'four.js/core' — same creative engine (renderer,",
    'scene, materials, modifiers, procedural, collections/constraints, physics, particles, audio)',
    'without demos/editor/glTF/animation/combat/fighter/rig, and no window.FOUR global install.',
    'Excluded names throw a clear error at runtime and are absent from four.core.d.ts;',
    "import them from 'four.js'. create({ demo }) / { editor: true } warn and no-op in core.",
  ].join('\n'),
  modifier: [
    'Modifiers (v2.0.0): applyModifiers(geometry, stack) -> NEW geometry (input never mutated);',
    'stack entries { type, ...opts } | [type, opts] | "bevel". Types: subdivision {levels 0..3, smooth},',
    'mirror {axis, offset/center, merge=true}, array {count, offset} or {mode:"radial", radius},',
    'solidify {thickness}, bevel {amount, segments} (chamfer, best convex/low-poly), decimate {ratio},',
    'smoothNormals/weightedNormals/computeNormals. Direct: Modifiers.<type>(geo, opts).',
    'Convenience: new ModifierStack(entity); stack.add(modifiers.mirror({ axis: "x" }));',
    'stack.setEnabled(type, bool); stack.apply() bakes enabled descriptors. See fourjs_modifier_codegen.',
  ].join('\n'),
  procedural: [
    'Procedural (v2.0.0): createRNG(seed)/seededRandom(seed) -> rng with range/int/pick/sign/bool;',
    'scatterOnSurface(geo, {count, seed}), scatterInVolume({count, seed, bounds}), instanceTransforms(points, opts),',
    'radialArray/gridArray, mergeGeometries, transformGeometry (Procedural namespace groups these).',
    'Convenience: scatter({ count, seed, area, minDistance, scale }) -> transforms; createInstances({ geoName,',
    'material, transforms }) -> one merged entity for app.scene.add(...). Same seed = same layout.',
  ].join('\n'),
  material: [
    'Principled material (v2.0.0): principled({ baseColor, metallic, roughness, specular, ior, transmission,',
    'emission, emissionStrength, alpha, clearcoat, sheen, subsurface, anisotropy, procedural }).',
    'Procedural spec: { type: noise|voronoi|ramp|checker|brick, scale, strength, detail, seed, contrast, colors }.',
    'Node builders: noiseTexture({scale,detail,seed,strength}).fac/.color, voronoiTexture({scale,seed,strength})',
    '.distance/.fac/.color, colorRamp({input, stops:[[pos,color],...]}).color, consumed by principledMaterial().',
  ].join('\n'),
  collection: [
    'Collections + constraints (v2.0.0): scene.createCollection("Props") or standalone new Collection("Props")',
    'adopted via scene.add(col) (SceneCollection is the scene-bound class); col.add/remove/entities/show/hide. Constraints: scene.addConstraint(entity, spec)',
    'or entity.addConstraint(constraints.copyLocation({ target, influence })); types copyLocation/copyRotation/',
    'copyScale/limitLocation/limitRotation (min/max Euler DEGREES)/dampedTrack/lookAt ({target, axis, up}).',
    'Keyframes: scene.addKeyframeTrack(entity, {target, keys, interpolation}) or entity.keyframe(path, value, time).',
    'Drivers: scene.addDriver(entity, {source, path, expression}) or entity.addDriver(path, {target, path, expression})',
    '(function or safe linear string). scene.evaluate(time) order: keyframes -> drivers -> hierarchy -> constraints;',
    'updateConstraints(scene, dt) advances it. See fourjs_collection_constraint_codegen.',
  ].join('\n'),
  quality: [
    'Quality/post (v2.0.0): create(target, { quality: "low|medium|high|ultra|performance|cinematic", post: { ssr: false } }).',
    'engine.setQuality(name) applies a full preset and resets post toggles; engine.setPost({ bloom, ssao, ssr,',
    'volumetric, fxaa, gi, shadows }) toggles passes (disabled passes are skipped); engine.getPost() reads them.',
    'No explicit quality: GPU tier detection picks low/medium/high. PRESETS and POST_KEYS are exported.',
  ].join('\n'),
  showdown: [
    'SHOWDOWN (v2.0.0): NEON DRIFT: Crystal Rush, one full game in examples/showdown-four.html and',
    'examples/showdown-three.html from the identical examples/showdown-spec.md (seed 1234, ?bench=1, ?post=off).',
    'Atelier demo: examples/atelier.html / demo:"atelier" (modifiers, scatter, collections).',
    'Honest benchmark (docs/benchmark.json + docs/showdown-benchmark.json, SwiftShader, low-sample FPS):',
    'Four wins payload/load-to-ready and creative-scene draw calls; Three wins software-GL FPS and',
    'SHOWDOWN draw calls/triangles. No overall-victory claim. Current dist/ is larger than',
    'the 697,878 B build the benchmark JSON weighed (editor, creative tools, WASM core).',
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
    "// Quality preset first (setQuality resets post toggles), then per-pass overrides:",
    "app.setQuality('cinematic');",
    'app.setPost({ bloom: true, ssao: true, ssr: true, volumetric: true }); // getPost() reads current toggles',
    'app.exposure = 1.1;',
  ].join('\n'));
}

function exportCodegen() {
  return text([
    "import { create, exportGLB, loadGLB } from 'four.js';",
    '',
    "const app = create('#stage', { renderMode: 'hybrid', editor: true });",
    '// ... build your scene (spawn / addLight / loadGLB) ...',
    'const glb = exportGLB(app.scene);                 // ArrayBuffer, binary glTF (synchronous)',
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
    "  fighter.rig.attachHitbox('HandR', { radius: 0.18, offset: [0, 0, 0], active: true });",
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
    "hero.animator.play('block', { fade: 0.05, layer: 'upper', mask: ['Spine', 'UpperArmL', 'UpperArmR'] });",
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
    'app.onFrame((dt) => player.move([0, 0, -1], dt)); // move(dir, dt) steps once; do not also call update(dt)',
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

const GEO_NAMES = ['Cube', 'Box', 'RoundedBox', 'Sphere', 'Icosphere', 'Cylinder', 'Cone', 'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Tube', 'Lathe'];
const safeLabel = (v, d) => String(v || d).replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 40) || d;
const safeGeo = (v, d) => (GEO_NAMES.includes(v) ? v : d);
const clampInt = (v, d, lo, hi) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

function modifierCodegen({ geoName = 'Cube', modifiers } = {}) {
  // Canonical stack order, whatever order the caller asked in.
  const order = ['mirror', 'array', 'bevel', 'solidify', 'subdivision'];
  // Omitted/non-array = default (all five); an explicit [] means none —
  // it must not silently become the full stack.
  const wanted = Array.isArray(modifiers)
    ? order.filter((m) => modifiers.includes(m)) : order;
  const lines = {
    mirror: "stack.add(modifiers.mirror({ axis: 'x', merge: true }));      // mirror across X, weld seam verts",
    array: "stack.add(modifiers.array({ count: 4, offset: [1.6, 0, 0] })); // repeat along +X",
    bevel: "stack.add(modifiers.bevel({ amount: 0.04, segments: 2 }));    // chamfer hard edges",
    solidify: "stack.add(modifiers.solidify({ thickness: 0.06 }));            // give shells real thickness",
    subdivision: "stack.add(modifiers.subdivision({ levels: 1, smooth: 0.5 })); // midpoint split + relaxation (levels 0..3)",
  };
  return text([
    "import { create, ModifierStack, modifiers } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    `const mesh = app.spawn({ geoName: '${safeGeo(geoName, 'Cube')}',`,
    "  material: { color: '#2a6f97', metallic: 0.2, roughness: 0.45 }, position: [0, 1, 0] });",
    '',
    '// Non-destructive: tweak/reorder freely until apply() bakes the stack.',
    'const stack = new ModifierStack(mesh);',
    ...wanted.map((m) => lines[m]),
    ...(wanted.length
      ? [`stack.setEnabled('${wanted[0]}', true); // toggle one modifier by name`]
      : ['// (no modifiers requested — stack.add(modifiers.<type>(opts)) to add one)']),
    'stack.apply();                   // bake into the mesh geometry',
  ].join('\n'));
}

function proceduralCodegen({ geoName = 'Cone', count = 300, seed = 1337 } = {}) {
  const n = clampInt(count, 300, 1, 10000);
  const s = clampInt(seed, 1337, 0, 2147483647);
  return text([
    "import { create, seededRandom, scatter, createInstances } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    `const rng = seededRandom(${s}); // same seed = same layout, every run`,
    '',
    'const transforms = scatter({',
    `  count: ${n}, seed: ${s},`,
    '  area: [36, 36],          // scatter over a 36x36 ground plane',
    '  minDistance: 1.1,        // keep instances from overlapping',
    '  scale: [0.6, 1.6],       // random uniform scale range',
    '  rotationY: true,         // random yaw per instance',
    '});',
    '',
    'const forest = createInstances({',
    `  geoName: '${safeGeo(geoName, 'Cone')}',`,
    "  material: { color: '#1d5c38', roughness: 0.9 },",
    '  transforms,              // merged into one entity / draw',
    '});',
    'app.scene.add(forest);',
    'const jitter = rng() * 0.1; // seeded rng is handy for your own variation too',
  ].join('\n'));
}

function materialCodegen({ style = 'weathered metal', baseColor = '#8a5a2b' } = {}) {
  const label = safeLabel(style, 'weathered metal');
  const color = /^#[0-9a-fA-F]{6}$/.test(String(baseColor)) ? String(baseColor).toLowerCase() : '#8a5a2b';
  return text([
    `// Four.js principled material: ${label} (procedural, no texture files)`,
    "import { create, principledMaterial, noiseTexture, colorRamp } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    '',
    'const grime = noiseTexture({ scale: 4, detail: 4, seed: 7, strength: 0.8 });',
    'const patina = colorRamp({',
    '  input: grime.fac,        // noise factor drives the ramp',
    `  stops: [[0, '#2e2a26'], [0.45, '${color}'], [1, '#c98f4e']],`,
    '});',
    '',
    'const hero = principledMaterial({',
    '  baseColor: patina.color, // ramp output as albedo',
    '  metallic: 0.85,',
    '  roughness: 0.42,',
    '  // One procedural spec per material: the noise+ramp above IS the surface.',
    '  // Swap noiseTexture for voronoiTexture({ scale: 6 }) to drive the ramp with cells instead.',
    '  ior: 1.45, specular: 0.6,',
    '  clearcoat: 0.25, clearcoatRoughness: 0.35,',
    "  emission: '#000000', emissionStrength: 0,",
    '});',
    "app.spawn({ geoName: 'TorusKnot', material: hero, position: [0, 1.6, 0] });",
    "app.addLight('sun', { color: '#fff2dd', intensity: 2.6, direction: [0.5, 0.85, 0.35] });",
  ].join('\n'));
}

function collectionConstraintCodegen({ name = 'Props' } = {}) {
  const label = safeLabel(name, 'Props');
  return text([
    "import { create, Collection, constraints, updateConstraints } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    '',
    `const props = new Collection('${label}'); // group entities; show/hide/move together`,
    "const crate = app.spawn({ geoName: 'Cube', material: { color: '#b07a45', roughness: 0.8 }, position: [0, 0.5, 0] });",
    "const lamp = app.spawn({ geoName: 'Sphere', material: { color: '#ffd27a', emissive: '#ffb84d', emissiveIntensity: 2 }, position: [2, 2, 0] });",
    "const turret = app.spawn({ geoName: 'Cylinder', material: { color: '#3a4552', metallic: 0.7, roughness: 0.35 }, position: [-2, 0.8, 0] });",
    'props.add(crate); props.add(lamp); props.add(turret);',
    'app.scene.add(props);',
    '// props.setVisible(false); // hide the whole collection at once',
    '',
    '// Constraints: follow, clamp, aim — evaluated every frame.',
    'lamp.addConstraint(constraints.copyLocation({ target: crate, influence: 0.5 }));',
    'lamp.addConstraint(constraints.limitLocation({ min: [-4, 0.4, -4], max: [4, 3.5, 4] }));',
    "turret.addConstraint(constraints.lookAt({ target: crate, axis: '-Z', up: [0, 1, 0] }));",
    'crate.addConstraint(constraints.limitRotation({ min: [-25, -180, -25], max: [25, 180, 25] })); // Euler degrees',
    '',
    '// Keyframes + a driver (expression over the target path value, as x).',
    "crate.keyframe('position', [0, 0.5, 0], 0);",
    "crate.keyframe('position', [1.5, 0.5, 0], 2);",
    "lamp.addDriver('rotation.y', { target: crate, path: 'position.x', expression: 'x * 0.5' });",
    '',
    'app.onFrame((dt) => updateConstraints(app.scene, dt));',
  ].join('\n'));
}

function geometryCodegen({ geoName = 'TorusKnot' } = {}) {
  const featured = safeGeo(geoName, 'TorusKnot');
  return text([
    "import { create, geo, GENERATORS } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    '',
    '// Every built-in generator, spawned by name:',
    "const names = ['Cube', 'Box', 'RoundedBox', 'Sphere', 'Icosphere', 'Cylinder', 'Cone',",
    "  'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Tube', 'Lathe'];",
    'names.forEach((name, i) => app.spawn({',
    '  geoName: name,',
    "  material: { color: '#2a6f97', metallic: 0.3, roughness: 0.4 },",
    '  position: [(i % 6) * 2 - 5, 1, Math.floor(i / 6) * -2.5],',
    '}));',
    '',
    '// Or build geometry directly and pass it in:',
    `const hero = app.spawn({ geo: GENERATORS.${featured}(),`,
    "  material: { color: '#19e6ff', metallic: 0.9, roughness: 0.15 }, position: [0, 2.5, 2] });",
    'const sized = geo.cube(2, 0.5, 1); // geo.uvSphere/icosphere/torusKnot/... take sizes too',
    "app.spawn({ geo: sized, material: { color: '#ff3ea5', roughness: 0.5 }, position: [0, 0.25, 2] });",
  ].join('\n'));
}

function fxCodegen({ theme = 'synthwave' } = {}) {
  const t = ['synthwave', 'chill', 'battle', 'ambient', 'arcade'].includes(theme) ? theme : 'synthwave';
  return text([
    "import { create } from 'four.js';",
    '',
    "const app = create('#stage', { quality: 'high', editor: true });",
    "const hero = app.spawn({ geoName: 'Sphere',",
    "  material: { color: '#101820', emissive: '#19e6ff', emissiveIntensity: 1.5 }, position: [0, 1.5, 0] });",
    '',
    '// Particles: one pooled system, one instanced draw.',
    'app.burst([0, 1.5, 0], { count: 140, speed: 5, spread: 1,',
    '  color: [0.2, 0.9, 1, 1], size: 0.12, sizeEnd: 0.02, life: 1.2, gravity: -2, drag: 0.4 });',
    'app.onFrame((dt, t) => {',
    '  hero.position = [Math.sin(t) * 2, 1.5 + Math.sin(t * 2) * 0.3, 0];',
    '  app.scene.touch(hero);',
    '  app.trail(hero.position, { rate: 90, dt, color: [1, 0.35, 0.7, 1], size: 0.1, life: 0.7 });',
    '});',
    '',
    '// Procedural audio (no assets; browsers require a user gesture first).',
    `addEventListener('pointerdown', () => app.audio.music('${t}'), { once: true });`,
    "app.audio.sfx('pickup', { pitch: 1.2 }); // pickup|jump|hit|laser|explosion|ui",
    '// app.audio.stopMusic(); app.audio.setMuted(true);',
  ].join('\n'));
}

async function handle(msg) {
  if (Array.isArray(msg)) { // JSON-RPC batch (older MCP clients)
    if (!msg.length) {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: empty batch' } };
    }
    const out = (await Promise.all(msg.map((m) => handle(m)))).filter(Boolean);
    return out.length ? out : null;
  }
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    const id = msg && typeof msg === 'object' && msg.id !== undefined ? msg.id : null;
    return { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } };
  }
  // No id = notification (JSON-RPC 2.0): never reply, and never execute —
  // a tools/call sent as a notification must not run side-effecting tools
  // (screenshot file writes) with no response channel.
  if (msg.id === undefined) return null;
  if (msg.method === 'initialize') {
    const supported = ['2024-11-05', '2025-03-26', '2025-06-18'];
    const asked = msg.params?.protocolVersion;
    return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: supported.includes(asked) ? asked : '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'fourjs-mcp', version: '2.0.0' } } };
  }
  if (msg.method === 'ping') return { jsonrpc: '2.0', id: msg.id, result: {} };
  if (msg.method === 'tools/list') return { jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } };
  if (msg.method === 'tools/call') {
    const name = msg.params?.name;
    const rawArgs = msg.params?.arguments;
    // Unknown tool / malformed params are protocol errors (-32602), not
    // tool-execution errors; silently defaulting non-object arguments
    // would run a different call than the client asked for.
    if (typeof name !== 'string' || !TOOLS.some((t) => t.name === name)) {
      return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: `Unknown tool: ${name}` } };
    }
    if (rawArgs !== undefined &&
        (!rawArgs || typeof rawArgs !== 'object' || Array.isArray(rawArgs))) {
      return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: 'Invalid params: arguments must be an object' } };
    }
    const args = rawArgs || {};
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
      else if (name === 'fourjs_modifier_codegen') result = modifierCodegen(args);
      else if (name === 'fourjs_procedural_codegen') result = proceduralCodegen(args);
      else if (name === 'fourjs_material_codegen') result = materialCodegen(args);
      else if (name === 'fourjs_collection_constraint_codegen') result = collectionConstraintCodegen(args);
      else if (name === 'fourjs_geometry_codegen') result = geometryCodegen(args);
      else if (name === 'fourjs_fx_codegen') result = fxCodegen(args);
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
let pending = 0;
let stdinClosed = false;
process.stdout.on('error', () => process.exit(0)); // client went away (EPIPE)
rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try { msg = JSON.parse(trimmed); } catch {
    process.stdout.write(JSON.stringify(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
    return;
  }
  pending++;
  try {
    const res = await handle(msg);
    if (res) process.stdout.write(JSON.stringify(res) + '\n');
  } finally {
    pending--;
    if (stdinClosed && pending === 0) process.exit(0);
  }
});
rl.on('close', () => { stdinClosed = true; if (pending === 0) process.exit(0); });

process.stderr.write('fourjs-mcp listening on stdio\n');
