# Four.js

**Unreal-style creative 3D for the open web. One import. Zero dependencies.**

Four.js is a WebGL2 game engine with Blender DNA: PBR materials, Lumen-style bounce lighting,
Nanite-style auto-LOD, ACES filmic tone mapping, screen-space reflections, SSAO, volumetric fog,
HDR bloom, deterministic physics, pooled particles and procedural audio — in a single ES module.
Four.js is a general creative 3D engine — games, interactive scenes, characters, worlds —
not a single-genre tool. **v2.0.0** adds skeletal rigging and animation (`Rig`, `Bone`, `Animator`, `AnimationClip`,
`createFightClips`, `createFighter`, `CombatSystem`), GLB load/parse/export (`loadGLB`, `parseGLB`,
`exportGLB`), a fuller physics stack (`Physics`, `CharacterController`), an in-engine scene editor
(`SceneEditor`), and headed / headless / hybrid render modes for humans and AI agents.

```bash
npm install four.js
```

```html
<script type="module">
  import { create } from 'https://unpkg.com/four.js@2.0.0/dist/four.js';

  const app = create('#stage', { demo: 'neon', quality: 'high' });
  app.onFrame((dt) => {
    // your game loop
  });
</script>
```

```html
<!-- Classic script, no build step -->
<script src="https://cdn.jsdelivr.net/npm/four.js@2.0.0/dist/four.global.js"></script>
<script>
  const app = FOUR.create('#stage', { demo: 'arena' });
</script>
```

`create()` accepts a canvas or CSS selector and returns an `Engine` with `scene`, `camera`,
`renderer`, `world`, `particles`, `audio`, `onFrame()`, `spawn()`, `addLight()`, `setCamera()`,
`setQuality()`, `capture()`, `hitStop()`, `shake()`, `step()`, `renderOnce()`, `captureFrame()`,
`setRenderMode()` and `dispose()`. `VERSION` is `'2.0.0'`.

---

## Why Four.js

| | Four.js | Three.js |
|---|---|---|
| Built-in GI / LOD / SSR / SSAO / bloom / ACES | **Yes** | Add-ons and custom shaders |
| Auto GPU instancing | **Yes** | Manual `InstancedMesh` |
| Dynamic resolution + GPU tier detection | **Yes** | Manual |
| Context-loss recovery + shader fallback | **Yes** | Manual |
| Physics / particles / audio / HUD | **Built in** | External |
| Skeletal rigging + fight clips + hitboxes | **Built in** (`Rig`, `Animator`, `createFightClips`, `CombatSystem`) | Skeleton/animation built in; fight system external |
| GLB load / parse / export | **Built in** (`loadGLB`, `parseGLB`, `exportGLB`) | Loader add-on |
| In-engine scene editor | **Built in** (`SceneEditor`, F1 / `~`) | External editor |
| Headless / hybrid render modes | **Built in** (`renderMode`, `step()`, `captureFrame()`) | Manual |
| Loaded payload (measured) | **428 kB** (259 kB minified) | 2,134 kB loaded (module + core, unminified vendored) |
| Draw calls, same game scene (measured) | **19** | 93 |

Measured 2026-12-08 with `npm run bench` (headless Chromium, ANGLE/SwiftShader software
WebGL, 800×450, seeded same-scene game: 89 meshes / 5 materials / 9 lights): Four.js
19 draw calls / 2,530 tris vs Three.js 93 draw calls / 2,602 tris; loaded payload
428,014 B (258,594 B minified) vs 2,133,699 B loaded for Three.js (no minified Three.js
build vendored, so no minified-vs-minified claim). Honest loss: software-raster FPS
favored Three.js in this run (median 5.5 vs 1.6) because Four.js ran its medium post
stack (bloom/volumetric/FXAA/GI/shadows) while Three.js ran plain forward rendering —
feature sets differ, and SwiftShader exaggerates per-pixel cost. The 100-character
flagship scenario: Four.js 403 draws / 192,002 tris vs Three.js grouped-mesh characters
2,001 draws / 24,002 tris (different character detail; see methodology). Full data:
[`docs/benchmark.json`](docs/benchmark.json), methodology:
[`examples/benchmark.html`](examples/benchmark.html).

---

## A heartfelt thank-you to three.js and Mr.doob

None of the numbers in the table above exist in a vacuum.

In 2010, Ricardo "Mr.doob" Cabello wrote the first version of three.js and gave it away, for free,
to absolutely everyone. That single act quietly reprogrammed the web. It taught an entire generation
of developers that the browser was a real 3D platform, and it carried WebGL from a niche curiosity to
the beating heart of the creative internet — product configurators, news graphics, music videos,
museums, millions of school projects, and a whole ecosystem of tools that would not exist without it.

Four.js exists because three.js proved this was possible. The renderer discipline, the scene-graph
habits, the culture of little runnable examples — we learned all of it from reading three.js source
on lazy afternoons. If Four.js ever makes 3D on the web easier for the next wave of developers, that
is Mr.doob's echo, not our revolution. We are not trying to erase three.js; we are trying to continue
the conversation it started, the way every healthy open-source ecosystem eventually does.

So: thank you, Ricardo. Thank you to every three.js contributor who answered a stranger's question at
2 a.m. If Four.js ever saves you time or makes you money, please go sponsor three.js and
[Mr.doob on GitHub](https://github.com/mrdoob) — good ecosystems feed their roots.

Standing on the shoulders of giants is the only way we know how to build.

---

## Build anything: a general creative 3D engine

Scene building, PBR materials, lighting and post, procedural geometry/generators, particles,
procedural audio, physics, an editor, demos/gallery scenes, and headed/headless/hybrid render
modes — fighting (below) is one flagship showcase of the animation system, not the whole engine.

```js
import { create } from 'four.js';

const app = create('#stage', { quality: 'high', editor: true }); // F1 / ~ editor
app.spawn({ geoName: 'TorusKnot',
  material: { color: '#101820', metallic: 1, roughness: 0.15, emissive: '#19e6ff', emissiveIntensity: 2.5 },
  position: [0, 2, 0] });
app.addLight('point', { color: '#ff2f9a', intensity: 35, range: 18, position: [3, 4, 2] });
app.burst([0, 2, 0], { count: 120, color: [0.2, 0.9, 1, 1] });   // particles
app.audio.music('synthwave');                                      // procedural audio
app.onFrame((dt, t) => { /* animate anything */ });
```

Agent/MCP tools cover general creation too — build scenes, tweak looks/materials/lighting,
screenshot/capture, export code/GLB, physics, particles and audio — alongside the rig tools.

## Skeletal animation (v2) — flagship showcase: fighting

The rig/animation system is general-purpose (any character, creature or prop); fighting is
its flagship showcase. Copy-pasteable quickstart — two rigged fighters, built-in clips, bone hitboxes, combat:

```html
<canvas id="stage"></canvas>
<script type="module">
  import {
    create, createFighter, createFightClips, CombatSystem, attachFighterBoxes,
  } from 'four.js';

  const app = create('#stage', { quality: 'high', editor: true });
  const clips = createFightClips();

  const hero = createFighter(app, { name: 'Hero', position: [-1.2, 0, 0] });
  const rival = createFighter(app, { name: 'Rival', position: [1.2, 0, 0] });
  for (const fighter of [hero, rival]) {
    for (const [name, clip] of Object.entries(clips)) fighter.animator.add(name, clip);
    attachFighterBoxes(fighter);
    fighter.animator.play('idle', { fade: 0.15, loop: true });
  }

  const combat = new CombatSystem(app);
  combat.addFighter(hero);
  combat.addFighter(rival);
  combat.onHit((hit) => {
    app.hitStop(0.06);          // freeze-frame impact
    app.shake(0.12, 0.18);      // camera shake: amplitude, duration
    hit.defender.animator.play('hit', { fade: 0.05 });
  });

  addEventListener('keydown', (e) => {
    if (e.key === 'j') hero.animator.play('punch', { fade: 0.08 });
    if (e.key === 'k') hero.animator.play('kick', { fade: 0.08, rootMotion: true });
    if (e.key === 'l') hero.animator.play('block', { fade: 0.05, layer: 'upper', mask: ['spine', 'armL', 'armR'] });
  });

  app.onFrame((dt) => combat.update(dt));
</script>
```

Under the hood: `Rig` owns a `Bone` hierarchy; `Animator` plays `AnimationClip`s with
crossfades, layers, bone masks and root motion via
`animator.play(name, { fade, loop, layer, mask, rootMotion })`.
`rig.attachHitbox('handR', { radius: 0.18, offset: [0, 0, 0], active: true })` puts a combat
sphere on any bone; `attachFighterBoxes(fighter)` attaches the standard set.
Live demo: [`examples/fight.html`](examples/fight.html).

## GLB loading (v2)

```js
import { create, loadGLB, parseGLB, exportGLB } from 'four.js';

const app = create('#stage', { quality: 'high' });
const model = await loadGLB('fighter.glb', { engine: app }); // meshes + rig + clips
model.animator?.play('idle', { loop: true, fade: 0.2 });

const parsed = parseGLB(await (await fetch('prop.glb')).arrayBuffer()); // no scene attach
const bytes = await exportGLB(app.scene); // back out as binary glTF
```

## Physics (v2)

Deterministic rigid bodies plus a capsule character controller, under one namespace:

```js
import { create, Physics, CharacterController } from 'four.js';

const app = create('#stage', {});
const world = app.world;                       // a Physics.World
const crate = new Physics.RigidBody({ shape: 'box', half: [0.5, 0.5, 0.5], dynamic: true });
world.add(crate);
crate.applyImpulse([0, 6, 0]);

const player = new CharacterController(world, { radius: 0.35, height: 1.8, speed: 5 });
app.onFrame((dt) => { player.move([0, 0, -1], dt); player.update(dt); });
// Physics.Body and Physics.RigidBody are the same class; world.raycast(o, d, maxDist) for hits.
```

## Scene editor (v2)

Pass `editor: true` to `create()` (or construct `new SceneEditor(engine)` yourself) and toggle
the overlay with **F1** or **~** (backtick): select entities, inspect/edit transforms and
materials, and check stats without leaving the page.
Live demo: [`examples/editor.html`](examples/editor.html).

```js
import { create, SceneEditor } from 'four.js';
const app = create('#stage', { editor: true });   // F1 / ~ toggles it
// or: const editor = new SceneEditor(app); editor.toggle();
```

## Render modes: headed, headless, hybrid (v2)

For humans *and* AI agents driving the engine:

```js
import { create } from 'four.js';

// headed (default): visible canvas, requestAnimationFrame loop.
const game = create('#stage', { renderMode: 'headed' });

// headless: no display loop — step the simulation and capture frames on demand.
// Built for agents, tests and servers that need deterministic frames.
const sim = create('#stage', { renderMode: 'headless' });
sim.step(1 / 60);
sim.renderOnce();
const png = sim.captureFrame();        // PNG data URL of exactly that frame

// hybrid: headed loop plus on-demand step/capture whenever you ask.
const both = create('#stage', { renderMode: 'hybrid' });
both.setRenderMode('headless');        // switch at runtime
```

---

## The five Unreal-style pillars

1. **Lumen-style global illumination** — irradiance probes are rebuilt from lights and strong
   emissive surfaces every few frames and tint nearby geometry with coloured bounce light.
2. **Nanite-style geometry** — vertex-clustering builds continuous LODs; distance selection,
   frustum culling and automatic GPU instancing keep thousands of objects in a handful of draws.
3. **PBR materials** — GGX specular, `metallic`, `roughness`, normal maps, `emissive` and HDR
   values that feed bloom and ACES.
4. **ACES filmic tone mapping** — deep blacks and smooth highlight roll-off, applied after HDR
   bloom, never before.
5. **Layered post-processing** — SSR, SSAO, volumetric fog, HDR bloom, FXAA, vignette and grain,
   each toggleable and resolution-scaled.

```js
import { create } from 'four.js';

const app = create('#stage', { quality: 'high' });

app.spawn({
  geoName: 'TorusKnot',
  material: { color: '#101820', metallic: 1, roughness: 0.15, emissive: '#19e6ff', emissiveIntensity: 2.5 },
  position: [0, 2, 0],
  physics: { dynamic: true, shape: 'sphere', radius: 0.8, restitution: 0.6 },
});

app.addLight('point', { color: '#ff2f9a', intensity: 35, range: 18, position: [3, 4, 2] });
app.addLight('sun', { color: '#fff2dd', intensity: 2.6, direction: [0.5, 0.85, 0.35] });
```

## Bulletproof by default

- **GPU context loss** — `webglcontextlost` pauses rendering without throwing; on restore every
  program, buffer and render target is rebuilt and the loop resumes.
- **Shader guard** — every program compiles through a guard. A failed PBR shader falls back to a
  guaranteed-working material shader instead of a black screen.
- **Input sanitisation** — `NaN`, `Infinity`, `null`, negative sizes, `aspect = 0` and `0×0`
  canvases are clamped to safe defaults before they reach the GPU.
- **Disposal** — `engine.remove()` and `engine.dispose()` free VAOs, buffers, textures,
  framebuffers and listeners. The torture suite spawns and destroys 49,000 objects with 0 MB heap
  growth.
- **Mistake auto-fixers** — the `FOUR` namespace and every material are Proxies. `metalness`,
  `emissiveI`, `MeshStandardMaterial`, `BoxGeometry`, css colours and wrong types are mapped or
  clamped with a friendly console tip.

## Zero-lag on weak devices

On startup Four.js reads `WEBGL_debug_renderer_info`, `navigator.hardwareConcurrency` and the user
agent. Phones, Chromebooks and software/integrated GPUs get `low` or `medium` presets and a
`devicePixelRatio` cap of 1.0–1.25.

At runtime a rolling frame-time monitor steps internal resolution `1.0 → 0.85 → 0.7 → 0.6 → 0.55`,
drops SSR/SSAO before frame rate drops, keeps ACES and half-resolution bloom active, and pauses
completely when the tab is hidden.

## Blender tools

The engine ships with a headless `.blend` → `.glb` converter that drives Blender's own open-source
`bpy` core:

```bash
blender --background --python node_modules/four.js/dist/converter/convert.py -- input.blend output.glb
```

Missing or corrupted assets fall back to a clean placeholder material with a warning — never a
crash. The converter is an optional external tool; the engine itself has no Blender dependency.

## Examples

| | |
|---|---|
| [Low Poly Island](examples/island.html) | PBR sand, water, shadows, ACES |
| [Sci-Fi Arena](examples/arena.html) | Glossy floor, neon, 16 lights, bloom |
| [Neon District](examples/neon.html) | 20+ lights, emissive signage, GI bounce |
| [Asteroid Belt](examples/asteroids.html) | 70 instanced asteroids, ringed planet |
| [Neon Drift — Four.js](examples/game-four.html) | Complete endless runner, 180 lines |
| [Neon Drift — Three.js](examples/game-three.html) | Same game, 232 lines |
| [Fight](examples/fight.html) | Skeletal fight animation, hitboxes, hit-stop |
| [Editor](examples/editor.html) | In-engine SceneEditor (F1 / ~) |
| [Benchmark](examples/benchmark.html) | Measured comparison table |

Run them locally:

```bash
npm install
npm run build
npx http-server -p 8080 .
# open http://localhost:8080/examples/
```

## Repository

```
src/            engine source (ES modules)
  math.js       vectors, matrices, quaternions, sanitizers
  geometry.js   primitives + Nanite-style clustering/LOD
  materials.js  PBR materials + guardrails
  scene.js      scene graph, GI probes, disposal
  shaders.js    GLSL ES 3.00 library
  renderer.js   WebGL2 forward+ pipeline, post stack, recovery
  physics.js    rigid bodies, impulses, triggers, raycasts, CharacterController
  (v2 modules)  Rig/Bone/Animator/AnimationClip, createFightClips, GLB
                load/parse/export, CombatSystem, SceneEditor, render modes
  particles.js  pooled GPU-instanced particles
  audio.js      procedural WebAudio SFX and music
  engine.js     loop, camera, presets, dynamic resolution
  demos.js      the four showcase scenes
  converter/    Blender .blend → .glb pipeline
dist/           four.js, four.min.js, four.global.js, four.d.ts
examples/       live showcases, twin game, benchmark
tests/          unit + 10-stage torture gauntlet
mcp/            fourjs-mcp stdio server
scripts/        build, screenshots, benchmark
docs/           benchmark results
```

## Testing

```bash
npm run test        # 10-stage torture gauntlet, fails on any console error
npm run test:unit   # headless math/scene/physics checks
npm run bench       # regenerate docs/benchmark.json
npm run shots       # regenerate example screenshots
```

The gauntlet covers: 5,000-block tsunami with LOD and dynamic resolution, 49,000 spawn/destroy
lifecycles, 50-light GI overload, deliberate shader failure, GPU context loss and recovery, hostile
inputs, full disposal, tab sleep, no-WebGL2 fallback, and visual sanity for all four showcases.

## AI integration

`llms.txt` is a complete API cheat sheet for AI agents. `dist/four.d.ts` provides full TypeScript
definitions (generated by `npm run build`). `mcp/server.js` exposes `get_fourjs_docs`,
`list_blender_presets`, `capture_screenshot`, `check_console_errors`, `get_v2_api_docs`,
`fourjs_scene_codegen`, `fourjs_look_codegen`, `fourjs_export_codegen`, `fourjs_fight_codegen`,
`fourjs_physics_codegen` and `fourjs_render_mode_codegen` over the
Model Context Protocol (screenshot/console tools need Playwright installed; the docs and
codegen tools do not):

```json
{
  "mcpServers": {
    "fourjs": { "command": "node", "args": ["node_modules/four.js/mcp/server.js"] }
  }
}
```

## Licensing

Four.js is released under the **MIT License**. Three.js is a trademark of its respective owners;
Four.js is an independent project and is not affiliated with Three.js or Blender.

The optional `.blend` converter invokes [Blender](https://www.blender.org/), which is available under
the GNU General Public License v2 or later. The converter script is distributed under the same
GPL-2.0-or-later terms and is not linked into the MIT-licensed engine. Blender's source and license
are available at https://www.blender.org/about/license/.

## Status

v2.0.0 — skeletal fight animation, GLB, physics, editor and render modes on top of the v1 engine.
