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
The creative-tools pass adds a non-destructive **modifier stack**, seeded **procedural
scatter**, **principled + procedural materials**, **collections / constraints / keyframes /
drivers**, and explicit **quality + post-processing controls** — the modelling-and-look
vocabulary creators expect, reimplemented clean-room for the web (see
[Blender concepts, licensing](#blender-concepts-and-licensing)).

Live showcases: https://ninjasin150.github.io/Four.js/examples/

The npm package is not published yet — until the owner publishes it, use the
built bundle straight from this repo (no build step, zero dependencies):
(Code samples below write the bare `'four.js'` specifier — point it at
`dist/four.js` with an import map or relative path until npm publish.)

```bash
git clone https://github.com/NinjaSin150/Four.js.git
```

```html
<script type="module">
  import { create } from './Four.js/dist/four.js';

  const app = create('#stage', { demo: 'neon', quality: 'high' });
  app.onFrame((dt) => {
    // your game loop
  });
</script>
```

```html
<!-- Classic script, no build step -->
<script src="./Four.js/dist/four.global.js"></script>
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
| Modifier stack (subdivision / mirror / array / solidify / bevel / decimate) | **Built in** (`applyModifiers`, `Modifiers`) | External / manual geometry edits |
| Principled + procedural materials | **Built in** (`principled()`, shader-evaluated noise/voronoi/ramp/checker/brick) | Physical material built in; procedural surfaces custom |
| Collections / constraints / keyframes / drivers | **Built in** (`scene.createCollection`, `addConstraint`, `addKeyframeTrack`, `addDriver`) | Groups built in; constraints/drivers external |
| Quality presets + per-pass post toggles | **Built in** (`setQuality`, `setPost` / `getPost`) | Manual |
| Loaded payload / draw calls / FPS | See benchmark data below | See benchmark data below |

**Measured (Dec 7, 2026, headless Chromium + SwiftShader software WebGL — FPS is
environment-specific and low-sample; see JSON warnings):**

| Metric | Four.js | Three.js | Winner |
|---|---|---|---|
| Loaded payload (benchmark build) | 697,878 B (176,620 gzip) | 2,133,699 B (420,158 gzip) | Four |
| Creative scene draw calls (fair, post off) | 20 | 93 | Four |
| Creative scene median FPS (fair) | 0.8 | 1.8 | Three |
| 100 characters draw calls | 404 | 2,001 | Four |
| 100 characters triangles | 192,002 | 24,002 | Three (less detail) |
| SHOWDOWN game draw calls (fair) | 272 | 94 | Three |
| SHOWDOWN game triangles (fair) | 85,200 | 25,048 | Three (less detail) |
| SHOWDOWN load-to-ready (fair, median of 3) | 897 ms | 3,980 ms | Four |
| Console errors | 0 | 0 | Tie |

Current `dist/` is larger than the build the benchmark JSON weighed (editor,
creative tools, embedded Rust/WASM core have landed since), so the table keeps
the measured numbers rather than restating sizes that change every build. The
lean `four.js/core` entry drops demos/editor/glTF/animation/combat/rig. No
minified Three.js build is vendored, so no minified-vs-minified claim is made. Since that benchmark, full-PBR instanced
batching cut measured draw calls to ~60 (fair) / ~78 (showcase) in the same
scenes vs Three's 94/104; the JSON will be re-measured at the next proof freeze.

SHOWDOWN FPS medians were 0.6 (Four) vs 0.4 (Three) fair / 1.9 vs 0.4 showcase, but
frame samples were 0–3 per run on a throttled shared VM — **unreliable, not a victory
claim**. Earlier single runs measured Three at ~11 FPS and Four at ~0.7–3.5 FPS in the
same harness. Honest summary: Four wins payload, scene/character draw calls and
load-to-ready; Three wins software-GL FPS and SHOWDOWN draw calls/triangles. Full data:
`docs/benchmark.json` + `docs/showdown-benchmark.json`.
 Methodology, stated plainly so the
comparison can be checked rather than trusted: same scene/game, same seed and layout,
same resolution and DPR cap, matched quality settings, and post-processing either on
for both or off for both (`?post=off`) — never one engine running its full post stack
against the other running plain forward rendering and calling that a fair race.
Software-raster (SwiftShader) runs exaggerate per-pixel cost and are labelled as such;
payload comparisons state exactly which builds were weighed (minified vs unminified is
never mixed silently), and character scenarios state the per-character detail on each
side. Losses are reported alongside wins. Data:
[`docs/benchmark.json`](docs/benchmark.json) and `docs/showdown-benchmark.json`, methodology page: [`examples/benchmark.html`](examples/benchmark.html),
game spec: [`examples/showdown-spec.md`](examples/showdown-spec.md).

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

Textured glTF, image-based lighting, and cascaded shadows:

```js
import { create, loadGLB, Texture } from 'four.js';

const app = create('#stage', { quality: 'cinematic' });
app.setEnvironment(new Texture('studio-equirect.png', { wrap: 'clamp' }), 1.1);
await loadGLB('hero.glb', { engine: app }); // embedded PBR maps decode automatically
app.setGrade({ saturation: 1.08, temperature: 0.05 });
```

See [`examples/showcase.html`](examples/showcase.html) for a courtyard that uses those paths, and [`ROADMAP.md`](ROADMAP.md) for the honest comparison with three.js / Godot / Unity / Unreal.

Agent/MCP tools cover general creation too — build scenes, tweak looks/materials/lighting,
screenshot/capture, export code/GLB, physics, particles and audio — alongside the rig tools.

## Creative tools: modifiers, scatter, materials, scene organisation

The tools below are for making things, not just rendering them: shape geometry
non-destructively, fill a world procedurally, dial in a surface, organise a scene,
and control exactly how much post-processing you pay for.

### Modifiers — a non-destructive stack

`applyModifiers(geometry, stack)` runs an ordered stack and returns a **new** geometry;
the input is never mutated, unknown/malformed entries warn and are skipped instead of
throwing, and skin attributes are carried or blended where the topology mapping is
well defined. Stack entries may be `{ type, ...opts }`, `['mirror', { axis: 'x' }]`,
or a bare `'bevel'`.

```js
import { create, geo, applyModifiers, Modifiers } from 'four.js';

const app = create('#stage', { quality: 'cinematic' });
const hero = applyModifiers(geo.cube(1, 1, 1), [
  { type: 'bevel', amount: 0.06, segments: 2 },   // chamfered edges catch the light
  { type: 'subdivision', levels: 1, smooth: 0.5 },
  { type: 'mirror', axis: 'x' },
]);
app.spawn({ geometry: hero, material: { color: '#101820', metallic: 0.9, roughness: 0.25 } });

// Or call one directly: Modifiers.array(g, { count: 12, mode: 'radial', radius: 6 })
```

Convenience form: `new ModifierStack(entity)` with descriptor factories
`modifiers.mirror({ axis: 'x' })`, `modifiers.bevel({ amount: 0.04, segments: 2 })`,
`modifiers.subdivision({ levels: 1 })` (also `array` / `solidify` / `decimate` /
`smoothNormals` / `weightedNormals`); `stack.setEnabled(type, bool)` toggles a
descriptor and `stack.apply()` bakes the enabled stack into the entity geometry.

Available: `subdivision` (midpoint split + relaxation, `levels` 0–3), `mirror`
(half-model workflow, plane weld on by default), `array` (linear offset/rotation/scale
or radial placement), `solidify` (thickness + rim walls, open surfaces become closed
solids), `bevel` (honest scope: a real chamfer, best on convex/low-poly meshes — not a
full edge-topology bevel), `decimate` (ratio-based clustering), and
`smoothNormals` / `weightedNormals` / `computeNormals`.

### Procedural scatter — seeded, instanced set dressing

Scatter fills a scene with repeated detail — rocks, crystals, foliage, debris, pillars —
from a seed, so a layout is reproducible in tests, benchmarks and shared scenes instead
of depending on `Math.random()`. Same seed + same inputs = same world, every run —
which is also what makes the SHOWDOWN comparison below fair (identical crystal layout
in both engines). Spawn the resulting transforms with shared geometry/material and they
ride the engine's automatic GPU instancing and LOD, so thousands of props stay in a
handful of draw calls.

```js
import { scatterOnSurface, scatterInVolume, instanceTransforms, radialArray } from 'four.js';

const points = scatterOnSurface(terrainGeo, { count: 400, seed: 1234 }); // area-weighted
const rocks = instanceTransforms(points, {
  seed: 1234, scaleRange: [0.4, 1.6], rotationY: true, alignToNormal: true,
});
for (const t of rocks) app.spawn({ geoName: 'Icosphere', ...t, material: { color: '#3a3f47', roughness: 0.9 } });

scatterInVolume({ count: 200, seed: 7, bounds: { center: [0, 4, 0], size: [40, 8, 40] } }); // floating dust/debris
radialArray({ count: 12, radius: 18 });   // monolith ring, each facing outward
// Also: gridArray, mergeGeometries, transformGeometry, createRNG(seed) —
// rng.range/int/pick/sign/bool, deterministic per seed.
```

Convenience form: `seededRandom(seed)` (alias of `createRNG`),
`scatter({ count, seed, area: [w, d], minDistance, scale: [min, max], rotationY })`
for ground-plane transforms, and `createInstances({ geoName, material, transforms })`
which merges the transforms into one entity. The `Procedural` namespace groups the
lower-level scatter/array/merge helpers.

### Principled + procedural materials

`principled()` speaks the familiar Principled parameter vocabulary — `baseColor`,
`metallic`, `roughness`, `specular` (IOR level), `ior`, `transmission`, `emission` /
`emissionStrength`, `alpha`, `clearcoat` (+ `clearcoatRoughness`), `sheen`
(+ `sheenRoughness`, `sheenColor`), `subsurface` (+ `subsurfaceColor`), `anisotropy` —
and forgivingly accepts display names too (`"Base Color"`, `"Coat Weight"`,
`"Transmission Weight"`). Every field is a plain number/string/`[r,g,b]` an editor can
bind a slider to. `MAT` presets (armor, carbon, obsidian, gold, chrome, brushedMetal,
neon, ceramic, marble, wood, leather, copper, water, foliage, skin, velvet, wax,
visor, glass, ice, …) are built through `principled()`, so overrides may use the same
names: `MAT.ceramic({ baseColor: '#f2e8dc', clearcoat: 0.8 })`.

Procedural surfaces are evaluated in the fragment shader — no texture download, no
seams where it matters:

```js
import { principled } from 'four.js';

const basalt = principled({
  baseColor: '#23262c', roughness: 0.85,
  procedural: { type: 'noise', scale: 2.5, strength: 0.6, detail: 4, seed: 7 },
});
const tiles = principled({
  baseColor: '#d8dde3', roughness: 0.35, clearcoat: 0.5,
  procedural: { type: 'brick', scale: 6, colors: ['#d8dde3', '#9aa3ad'] },
});
```

`noise` / `voronoi` / `ramp` are world-space (seamless; `scale` = features per world
unit); `checker` / `brick` are UV-space (`scale` = repeats across UV 0..1). Options:
`scale`, `strength`, `detail`, `seed`, `contrast`, `colors: [colorA, colorB]`.
Node-style convenience builders feed the same shader path:
`noiseTexture({ scale, detail, seed, strength })` (`.fac` / `.color`),
`voronoiTexture({ scale, seed, strength })` (`.distance` / `.fac` / `.color`) and
`colorRamp({ input, stops: [[pos, color], ...] })`, consumed by
`principledMaterial({ baseColor: ramp.color, roughnessMap: cells.distance, ... })`.

### Collections, constraints, keyframes, drivers

Organise and animate a scene declaratively. Collections are named entity groups with
shared visibility (deleting a collection never deletes its members); constraints are
non-destructive and world-space, blending from each entity's remembered base pose;
keyframe tracks and drivers are evaluated inside `scene.evaluate(time)` in a fixed
order — keyframes → drivers → hierarchy → constraints — so a finite `time` is fully
deterministic for agents and tests.

```js
const props = app.scene.createCollection('Props');
props.add(crate); props.hide(); props.show();          // shared visibility

app.scene.addConstraint(turret, { type: 'lookAt', target: player });
app.scene.addConstraint(door, { type: 'limitLocation', min: [0, 0, 0], max: [0, 2.4, 0] });
app.scene.addKeyframeTrack(lift, {
  target: 'position.y', keys: [[0, 0], [2, 3], [4, 0]], interpolation: 'smooth',
});
app.scene.addDriver(gauge, { source: () => speed / maxSpeed, path: 'rotation.z',
                             expression: (v) => -126 + v * 252 // rotation.z is Euler degrees });
app.scene.evaluate(1.5); // deterministic: same time, same pose
```

Constraint types: `copyLocation`, `copyRotation`, `copyScale`, `limitLocation`,
`limitRotation` (min/max in Euler degrees), `dampedTrack`, `lookAt` — with `target`
(entity, id, name, or `[x,y,z]` point), `influence`, `axes`, `axis`/`up`, `offset` and
`enabled`. Keyframe paths are dotted (`'position.y'`, `'rotation.z'` in degrees,
`'quaternion.x'` raw); interpolation is `'linear' | 'smooth' | 'step'`.
Convenience form: standalone `new Collection('Props')` adopted by `scene.add(col)`,
descriptor factories `constraints.copyLocation({ target, influence })` etc. passed to
`entity.addConstraint(...)`, plus `entity.keyframe(path, value, time)`,
`entity.addDriver(path, { target, path, expression })` (function or safe linear
string like `'x * 0.5'`), and `updateConstraints(scene, dt)` to advance evaluation.
`SceneCollection` is the scene-bound collection class returned by
`scene.createCollection(...)`; `Collection` is the standalone form.

### Quality + post controls

One call for a look, one call per pass. Presets: `low`, `medium`, `high`, `ultra`,
`performance` (keeps the signature bloom/FXAA/shadows/GI look, drops the expensive
volumetric/SSAO/SSR work) and `cinematic` (everything on, stronger grade). With no
explicit quality, GPU tier detection picks `low`/`medium`/`high` so defaults stay
good-looking on weak devices. `setPost()` toggles individual passes on top of the
preset — disabled passes are actually skipped by the renderer (no draw, no render
target), not merely strength-zeroed — and `setQuality()` resets toggles to the preset.

```js
const app = create('#stage', { quality: 'cinematic', post: { ssr: false } });
app.setQuality('performance');                 // full preset, resets post toggles
app.setPost({ bloom: true, volumetric: false }); // bloom/ssao/ssr/volumetric/fxaa/gi/shadows
app.getPost();                                  // current toggles as a plain object
```

## SHOWDOWN — one full game, two engines, no thumb on the scale

**NEON DRIFT: Crystal Rush** is a complete playable 3D arena game built twice — once
in Four.js ([`examples/showdown-four.html`](examples/showdown-four.html)) and
once in Three.js ([`examples/showdown-three.html`](examples/showdown-three.html)) —
from the **identical spec** in
[`examples/showdown-spec.md`](examples/showdown-spec.md). Neither build gets a feature,
a shortcut or a prettier art direction the other doesn't.

The game: third-person hover vehicle in a neon arena (radius ~34, glowing boundary
ring, monoliths), WASD/arrows to drive, Shift boost, Space hop, drift + banking;
24 energy crystals; 6 patrol/chase drones (touch costs hull, ram while boosting to
destroy, respawn after 5 s); 120 s timer; score for crystals, drone kills and time
bonus; wave 2 speeds the drones up after 12 crystals; full HUD, start/pause/game-over
screens; procedural WebAudio only; pickup/boost/explosion particles; cinematic neon
night with fog, emissive trim, reflective floor, bloom/post where the engine supports
it, shadows and ACES-style tonemapping. Good looking is a requirement in both builds.

Fair-comparison rules, baked into the spec:

- **Identical inputs** — same seeded crystal layout (mulberry32, seed 1234, same
  placement algorithm), same rules, same camera behaviour, same HUD.
- **Deterministic bench mode** — `?bench=1&seed=1234` auto-starts, an AI drives the
  same fixed waypoint circuit in both engines, audio muted, DPR capped at 1, and each
  build exposes `window.__GAME_STATS = { fps, frameMs, drawCalls, triangles, entities,
  crystals, score, errors }` plus `window.__READY`.
- **Matched quality** — `?quality=low|medium|high` and `?post=off` (disables
  post-processing) so a matched-settings run and an everything-on run are both
  possible, and are never conflated.
- **No fake victory claims** — results, wins *and* losses, live in
  `docs/benchmark.json` + `docs/showdown-benchmark.json` and are summarized above.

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
    if (e.key === 'l') hero.animator.play('block', { fade: 0.05, layer: 'upper', mask: ['Spine', 'UpperArmL', 'UpperArmR'] });
  });

  app.onFrame((dt) => combat.update(dt));
</script>
```

Under the hood: `Rig` owns a `Bone` hierarchy; `Animator` plays `AnimationClip`s with
crossfades, layers, bone masks and root motion via
`animator.play(name, { fade, loop, layer, mask, rootMotion })`.
`rig.attachHitbox('HandR', { radius: 0.18, offset: [0, 0, 0], active: true })` puts a combat
sphere on any bone (bone names are exact and case-sensitive — `Spine`, `UpperArmL`, `HandR`); `attachFighterBoxes(fighter)` attaches the standard set.
Live demo: [`examples/fight.html`](examples/fight.html).

## GLB loading (v2)

```js
import { create, loadGLB, parseGLB, exportGLB } from 'four.js';

const app = create('#stage', { quality: 'high' });
const model = await loadGLB('fighter.glb', { engine: app }); // meshes + rig + clips
model.animator?.play('idle', { loop: true, fade: 0.2 });

const parsed = parseGLB(await (await fetch('prop.glb')).arrayBuffer()); // no scene attach
const bytes = exportGLB(app.scene); // back out as binary glTF (synchronous)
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
app.onFrame((dt) => player.move([0, 0, -1], dt)); // move(dir, dt) steps once — do not also call update(dt)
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

## WebGPU rendering and skeletal skinning (v2)

The standard `create()` engine continues to use its WebGL2 renderer. To use the
optional WebGPU renderer directly, import it from the dedicated package entry.
Its forward PBR path renders to a linear `rgba16float` HDR target, preserves
highlights through thresholded, half-resolution bloom, and applies ACES in one
final composite pass. Bloom is optional per frame; the renderer also deforms
rigged meshes with live bone matrices (up to 64 bones and four joint influences
per vertex), including GLB world-space skins.

```js
import { WebGPURenderer } from 'four.js/webgpu';

const renderer = await WebGPURenderer.create(canvas);
renderer.render(scene, camera, {
  sky: true,
  bloom: true,
  bloomStrength: 1.0,
  bloomThreshold: 0.75,
  exposure: 1.0,
});
```

Setting `bloom: false` skips bloom target allocation and blur passes while
keeping the final ACES output stage. The optional WebGPU backend does not yet
implement the WebGL2 renderer's SSAO, SSR, probe-GI, or shadow-map passes. Both
renderers accept an optional 2:1 equirectangular image for diffuse and specular
environment lighting:

```js
import { Texture } from 'four.js';

scene.environment = new Texture('/assets/studio-2k.jpg');
scene.environmentIntensity = 0.9; // optional, defaults to 1
```

Use an equirectangular PNG or JPEG. WebGL builds a mip chain and filters
reflections by roughness; WebGPU samples the source image directly and applies
roughness-dependent reflection weighting, without prefiltered environment mips.
Without a map, both retain their existing analytic/scene-sky ambient fallback.

`WebGPURenderer.create()` throws if WebGPU or a usable adapter/device is
unavailable. Use `resolveBackend()` from the same entry to check support and
choose a WebGL2 fallback when needed. The renderer can share Four.js scene,
camera, geometry, and material data, but it is not automatically wired into
`create()`.

For a real-GPU check outside mock-based CI, use [`tests/webgpu-colab.ipynb`](tests/webgpu-colab.ipynb).
It launches headless Chrome on a Colab T4 GPU and runs the opt-in browser
smoke test in `scripts/webgpu-hardware-test.mjs`, covering WebGPU setup,
skinned rendering, HDR bloom, and validation errors. In the verified T4 run,
Playwright's screenshot of Chrome's WebGPU canvas was blank even though the
Turing adapter rendered changing output. The harness therefore copies the
renderer’s final composite texture to a mapped buffer, compares pixels before
and after joint movement, and saves a PNG preview from that readback; the canvas
screenshot itself is not used as the pass/fail signal.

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

## Lean core entry + Rust/WASM accelerator

`import { create } from 'four.js/core'` ships the creative engine without
demos/editor/GLB/animation/combat/fighter/rig (those throw a clear error if
touched) and installs no globals. Heavy batched math — particles, sphere
physics, scene world matrices, skinning — also has a Rust core compiled to
WebAssembly (33 KiB, embedded in the bundle, zero extra fetches):

```js
import { loadWasmCore } from 'four.js';
const core = await loadWasmCore(); // never throws
core.wasmAvailable;                // false => identical pure-JS kernels
```

Only measured-winning batch sizes route to WASM (see
`docs/wasm-benchmark.json`); everything else, and every failure mode (no
WebAssembly, CSP, ABI mismatch), falls back to bit-compatible JS kernels.
Rebuild with `npm run build:wasm`, verify with `npm run test:wasm`.

---

## The five Unreal-style pillars

1. **Compact Lumen-inspired GI** — a fixed budget of eight irradiance probes follows the
   strongest visible point/spot lights and emissive surfaces, refreshed every few frames. It
   adds inexpensive colored bounce light without ray or voxel tracing.
2. **Nanite-style geometry** — vertex-clustering builds continuous LODs; distance selection,
   frustum culling and automatic GPU instancing keep thousands of objects in a handful of draws.
3. **PBR materials** — GGX specular, `metallic`, `roughness`, normal maps, `emissive`, HDR
   values that feed bloom and ACES, plus equirectangular image-based lighting.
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
  framebuffers and listeners. The torture suite repeatedly spawns and destroys batches of
  objects and checks the scene empties with bounded heap growth.
- **Mistake auto-fixers** — the `FOUR` namespace and every material are Proxies. `metalness`,
  `emissiveI`, `MeshStandardMaterial`, `BoxGeometry`, css colours and wrong types are mapped or
  clamped with a friendly console tip.

## Adaptive scaling on weak devices

On startup Four.js reads `WEBGL_debug_renderer_info`, `navigator.hardwareConcurrency` and the user
agent. Phones, Chromebooks and software/integrated GPUs get `low` or `medium` presets and a
`devicePixelRatio` cap of 1.0–1.25.

At runtime a rolling frame-time monitor steps internal resolution `1.0 → 0.85 → 0.7 → 0.6 → 0.55`,
drops SSR/SSAO before frame rate drops, keeps ACES and half-resolution bloom active, and pauses
completely when the tab is hidden.

## Blender concepts and licensing

Four.js borrows *concepts* the way every creative tool learns from the ones before it —
modifier stacks, collections, constraints, keyframes, principled material parameters.
Those ideas are **clean-room reimplementations**: original Four.js code, written for
Four.js's own geometry/material formats. No Blender source code, shaders or assets are
copied into, linked into, or required by the MIT-licensed engine, and the engine has
no Blender dependency at runtime.

Blender itself is free software under the **GNU General Public License (GPL)**. The
one place Four.js touches Blender is the optional, external `.blend` → `.glb`
converter, which drives Blender's own `bpy` core in a separate Blender process:

```bash
blender --background --python dist/converter/convert.py -- input.blend output.glb
# (from an installed package: node_modules/four.js/dist/converter/convert.py)
```

Missing or corrupted assets fall back to a clean placeholder material with a warning — never a
crash. Because the converter runs inside Blender, it is distributed under
GPL-2.0-or-later terms, kept separate from the MIT engine (see [Licensing](#licensing)).

## Examples

| | |
|---|---|
| [Low Poly Island](examples/island.html) | PBR sand, water, shadows, ACES |
| [Sci-Fi Arena](examples/arena.html) | Glossy floor, neon, 16 lights, bloom |
| [Neon District](examples/neon.html) | 20+ lights, emissive signage, GI bounce |
| [Asteroid Belt](examples/asteroids.html) | 70 instanced asteroids, ringed planet |
| [Atelier Garden](examples/atelier.html) | Modifier stack, seeded scatter, collections (`demo: 'atelier'`) |
| [Neon Drift — Four.js](examples/game-four.html) | Complete endless runner, 339 lines |
| [Neon Drift — Three.js](examples/game-three.html) | Same game, 388 lines |
| [Fight](examples/fight.html) | Skeletal fight animation, hitboxes, hit-stop |
| [Editor](examples/editor.html) | In-engine SceneEditor (F1 / ~) |
| [Benchmark](examples/benchmark.html) | Measured comparison table + methodology |
| [SHOWDOWN — Four.js](examples/showdown-four.html) | NEON DRIFT: Crystal Rush, full arena game |
| [SHOWDOWN — Three.js](examples/showdown-three.html) | Same game, same spec, Three.js build |
| [SHOWDOWN spec](examples/showdown-spec.md) | The identical prompt both engines were built from |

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
  modifiers.js  modifier stack: subdivision/mirror/array/solidify/bevel/decimate
  constraints.js collections support, constraints, keyframe tracks, drivers
  procedural.js seeded scatter, instance transforms, radial/grid arrays, merging
  (v2 modules)  Rig/Bone/Animator/AnimationClip, createFightClips, GLB
                load/parse/export, CombatSystem, SceneEditor, render modes
  particles.js  pooled GPU-instanced particles
  audio.js      procedural WebAudio SFX and music
  engine.js     loop, camera, presets, dynamic resolution
  demos.js      showcase scenes (island/arena/neon/asteroids/atelier/fight)
  converter/    Blender .blend → .glb pipeline
dist/           four.js, four.min.js, four.global.js, four.d.ts
examples/       live showcases, twin game, SHOWDOWN game, benchmark
tests/          unit + 14-stage torture gauntlet
mcp/            fourjs-mcp stdio server
scripts/        build, screenshots, benchmark
docs/           benchmark results (benchmark.json, showdown-benchmark.json)
```

## Testing

```bash
npm run test        # 14-stage torture gauntlet, fails on any console error
npm run test:unit   # headless math/scene/physics checks
npm run bench       # regenerate docs/benchmark.json
npm run shots       # regenerate example screenshots
```

The gauntlet covers: 5,000-block tsunami with LOD and dynamic resolution, repeated
spawn/destroy lifecycles, 50-light GI overload, deliberate shader failure, GPU context
loss and recovery, hostile inputs, full disposal, tab sleep, no-WebGL2 fallback, 100
fighters, a broken rig, the creative-tools APIs, and visual sanity.

## AI integration

`llms.txt` is a complete API cheat sheet for AI agents. `dist/four.d.ts` provides full TypeScript
definitions (generated by `npm run build`). `mcp/server.js` exposes `get_fourjs_docs`,
`list_blender_presets`, `capture_screenshot`, `check_console_errors`, `get_v2_api_docs`
(topics include modifier/procedural/material/collection/quality/showdown),
`fourjs_scene_codegen`, `fourjs_look_codegen`, `fourjs_export_codegen`, `fourjs_fight_codegen`,
`fourjs_physics_codegen`, `fourjs_render_mode_codegen`, `fourjs_modifier_codegen`,
`fourjs_procedural_codegen`, `fourjs_material_codegen` and
`fourjs_collection_constraint_codegen`, `fourjs_geometry_codegen` and
`fourjs_fx_codegen` over the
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

Blender-inspired features in the engine (modifiers, collections, constraints,
keyframes, principled materials) are clean-room reimplementations of concepts in
original Four.js code — no Blender source, shaders or assets are included, so the
engine remains MIT. [Blender](https://www.blender.org/) itself is available under the
GNU General Public License v2 or later; the optional external `.blend` converter
invokes Blender's `bpy` in a separate process, is distributed under the same
GPL-2.0-or-later terms, and is not linked into the MIT-licensed engine. Blender's
source and license are available at https://www.blender.org/about/license/.

## Status

v2.0.0 — skeletal fight animation, GLB, physics, editor and render modes on top of the v1 engine,
plus the creative-tools pass: modifiers, procedural scatter, principled/procedural materials,
collections/constraints/keyframes/drivers, and quality/post controls.
Benchmark data: `docs/benchmark.json` + `docs/showdown-benchmark.json`.
