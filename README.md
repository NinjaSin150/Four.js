# Four.js

**Unreal-style 3D for the open web. One import. Zero dependencies. Co-op multiplayer, a Rust/Wasm speed core, automatic WebGPU->WebGL2 backends and drop-in Three.js migration.**

Four.js is a WebGL2 game engine with Blender DNA: PBR materials, Lumen-style bounce lighting,
Nanite-style auto-LOD, ACES filmic tone mapping, screen-space reflections, SSAO, volumetric fog,
HDR bloom, deterministic physics, pooled particles, procedural audio and **zero-server co-op
multiplayer** — in a single ES module.

```bash
npm install @ninjasin150/four.js
```

```html
<script type="module">
  import { create } from 'https://unpkg.com/@ninjasin150/four.js@1.3.0/dist/four.js';

  const app = create('#stage', { demo: 'neon', quality: 'high' });
  app.onFrame((dt) => {
    // your game loop
  });
</script>
```

```html
<!-- Classic script, no build step -->
<script src="https://cdn.jsdelivr.net/npm/@ninjasin150/four.js@1.3.0/dist/four.global.js"></script>
<script>
  const app = FOUR.create('#stage', { demo: 'arena' });
</script>
```

`create()` accepts a canvas or CSS selector and returns an `Engine` with `scene`, `camera`,
`renderer`, `world`, `particles`, `audio`, `onFrame()`, `spawn()`, `addLight()`, `setCamera()`,
`setQuality()`, `capture()` and `dispose()`.

---

## One-line Three.js migration (new in v1.3.0)

Already have a three.js site? Switch one import — the whole thing runs on four.js:

```js
// before
import * as THREE from 'three';
// after — WebGLRenderer, PerspectiveCamera, OrbitControls, Scene, geometry, lights:
import { createThreeShim } from '@ninjasin150/four.js/three-compat';
const THREE = createThreeShim();
```

Or convert a live three scene into native four.js entities (no `three` dependency,
duck-typed — real three, GLTF trees and shim trees all work):

```js
import { importThreeScene, syncThreeScene } from '@ninjasin150/four.js';
const { scene, map, report } = importThreeScene(threeScene);   // meshes, materials, lights, fog, cameras, instances
syncThreeScene(threeScene, { scene, map, report });            // live: transforms, add/remove
console.log(report); // { meshes, lights, cameras, instanced, skipped[], warnings[] }
```

Migrate files on disk: `node scripts/four-migrate.mjs ./app.js -o migrated/`.
`GLTFLoader` ships with an embedded-buffer `.gltf` parser; pass your real loader via
`createThreeShim({ GLTFLoader: RealGLTFLoader })` for `.glb`/external buffers.

## WebGPU first, WebGL2 always (new in v1.3.0)

```js
const app = create('#stage');                     // backend: 'auto' (default)
console.log(app.backend);                         // 'webgpu' or 'webgl2' — decided at runtime
const app2 = create('#stage', { backend: 'webgl2' }); // never touches WebGPU
```

When `navigator.gpu` exists, four.js boots a real WGSL pipeline (PBR + sky + MSAA + ACES);
any failure falls back to WebGL2 silently — the constructor never throws, the API never
changes, and both backends consume the exact same scene graph.

## Wasm speed core (new in v1.3.0)

A 2.9 kB Rust core (`crates/four-wasm`, fat LTO) shares its linear memory with JS as
Float32Array/Float64Array views and runs the hot paths: batched mat4 multiplies (~3x),
batch transforms, and the physics integration loop (~2.5x in fast mode). Default mode is
**bit-identical** to the pure-JS path (it imports `Math.exp`/`Math.hypot`), so replays and
lockstep netcode stay deterministic whether or not wasm loads. If the binary is missing,
everything silently runs in JS — zero API change.

```js
import { wasmStatus } from '@ninjasin150/four.js';
console.log(wasmStatus()); // { enabled: true, abi: 1, version: '1.3', exact: true, memoryMB: 1.06 }
```

## Collision fixes (v1.3.0)

- Sphere-vs-box contact normals followed the wrong convention — bodies sank ~0.2 m into
  walls and jittered instead of resting. Fixed: spheres rest exactly on surfaces and sleep.
- New opt-in `ccd: true` body flag sweeps fast bodies per tick — a 40 m/s sphere can no
  longer tunnel through a 0.3 m wall. The SIEGE demo's boulder uses it.

## Why Four.js

| | Four.js | Three.js r187 |
|---|---|---|
| Minified engine | **132 kB** (co-op + input included) | 643 kB |
| Built-in GI / LOD / SSR / SSAO / bloom / ACES | **Yes** | Add-ons and custom shaders |
| Auto GPU instancing | **Yes** | Manual `InstancedMesh` |
| Dynamic resolution + GPU tier detection | **Yes** | Manual |
| Context-loss recovery + shader fallback | **Yes** | Manual |
| Physics / particles / audio / HUD | **Built in** | External |
| Same game, measured FPS (software WebGL2) | **60** | 29 |
| Same game, draw calls | **33** | 94 |
| Same game, triangles | **2,530** | 2,650 |

Measured by `npm run bench` in headless Chromium with ANGLE/SwiftShader, 1600×900, DPR 1.25.
Software rasterisation exaggerates per-draw overhead, but the draw-call and bundle advantages hold
on real GPUs. Full results and methodology: [`examples/benchmark.html`](examples/benchmark.html).

The only metric Three.js won in this run was time-to-first-frame (185 ms vs 204 ms). Four.js
compiles 14 guarded shader programs up front so the first frame is complete; Three.js defers more
work. On a warm cache the difference is a few milliseconds.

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

---

## Co-op multiplayer with zero servers

v1.1.0 adds a complete multiplayer layer in the same zero-dependency file. Host-authoritative
netcode, four swappable transports, deterministic fixed-step simulation — and it works across
two browser tabs with **no server at all**:

```js
import { create, InputManager, NetSession, BroadcastChannelTransport, CoOpGame } from '@ninjasin150/four.js';

const app = create('#stage', { fixedStep: 60 });          // fixed 60 Hz sim = deterministic netcode
const net = new NetSession({ transport: new BroadcastChannelTransport('my-game') });
const game = new CoOpGame(app, { net, crystals: 9, bots: 1 });
const me = game.addLocalPlayer({ name: 'You', input: new InputManager().enable() });
net.start();
// open a second tab of the same page: the two tabs connect and share a world instantly
```

- **Transports** — `BroadcastChannelTransport` (two tabs, zero server), `LoopbackTransport`
  (in-memory, deterministic — powers the test suite), `WebSocketTransport` (any relay),
  `ManualTransport` (bring your own: WebRTC data channels, postMessage). Switching transports
  changes one line; the game code never knows.
- **Host-authoritative** — clients send ~30 Hz quantized input snapshots (7-bit axes + button
  bitmask, ~20 bytes); the host simulates at a fixed timestep and broadcasts 15 Hz interpolated
  snapshots. Position quantized to 1 cm, yaw wrapped to 16 bits.
- **Reliable channel** — chats and roster events ride an ack/resend layer that survives 35% packet
  loss in the test suite, deduplicates, and gives up cleanly after 10 tries.
- **Host migration** — the earliest joiner hosts; if the host tab closes, the room re-elects and
  keeps playing. Pinned hosts (`{ host: true }`) never yield.
- **Bot teammates** — empty slots fill with deterministic seek-and-collect bots, so a solo visitor
  sees a full game immediately. Bots hand over to humans as tabs join.
- **Shared camera** — frames every player automatically, pulling back as the squad spreads.
- **Input** — keyboard, gamepads (deadzone, rumble via `vibrationActuator`) and a touch joystick,
  unified into one analog axis + button state that snapshots straight into the netcode.

Live demo: [Crystal Rush Co-Op](examples/game-coop.html) — open it twice and play against
yourself.

## Everyday API

Ten lines from empty page to a physical, lit scene:

```js
import { create } from '@ninjasin150/four.js';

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
blender --background --python node_modules/@ninjasin150/four.js/dist/converter/convert.py -- input.blend output.glb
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
| [Crystal Rush Co-Op](examples/game-coop.html) | Two-tab multiplayer, bots, chat — new in v1.1.0 |
| [SIEGE — the fair fight](examples/siege/compare.html) | Deterministic catapult duel, both engines — new in v1.2.0 |
| [Three-compat demo](examples/three-compat-demo.html) | Three.js code running on four.js — new in v1.3.0 |
| [WebGPU fallback](examples/webgpu-fallback.html) | Live backend selection demo — new in v1.3.0 |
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
  webgpu.js     WebGPU backend (auto-selected, WebGL2 fallback)
  wasm.js       Wasm speed core loader (shared-memory kernels)
  three-import.js  Three.js scene importer (duck-typed, zero-dep)
  three-shim.js    THREE-shaped drop-in shim namespace
  physics.js    rigid bodies, impulses, triggers, raycasts, CCD
  particles.js  pooled GPU-instanced particles
  audio.js      procedural WebAudio SFX and music
  input.js      keyboard + gamepad + touch, netcode-ready snapshots
  net.js        transports + host-authoritative NetSession
  coop.js       CoOpGame: rigs, bots, shared camera, combo scoring
  engine.js     loop, camera, presets, dynamic resolution, fixed timestep
  demos.js      the four showcase scenes
  converter/    Blender .blend → .glb pipeline
crates/         four-wasm — Rust speed core (no_std, fat LTO)
dist/           four.js, four.min.js, four.global.js, four.d.ts, three-compat.js, four_core.wasm
examples/       live showcases, twin game, co-op game, SIEGE duel, benchmark
tests/          unit + net + co-op + wasm + webgpu + three-migration + torture gauntlet
mcp/            fourjs-mcp stdio server
scripts/        build, wasm build, screenshots, benchmark, video pipeline, three.js migrator
docs/           benchmark results
```

## Testing

```bash
npm run test:node   # unit + graph + netcode + co-op + wasm + webgpu + three suites (headless)
npm test            # 10-stage torture gauntlet, fails on any console error
node tests/coop-browser.mjs  # two-tab multiplayer integration test (Playwright)
npm run bench:wasm  # wasm bit-parity + speed benchmarks
npm run bench       # regenerate docs/benchmark.json
npm run shots       # regenerate example screenshots
```

The gauntlet covers: 5,000-block tsunami with LOD and dynamic resolution, 49,000 spawn/destroy
lifecycles, 50-light GI overload, deliberate shader failure, GPU context loss and recovery, hostile
inputs, full disposal, tab sleep, no-WebGL2 fallback, and visual sanity for all four showcases.

## AI integration

`llms.txt` is a complete API cheat sheet for AI agents. `dist/four.d.ts` provides full TypeScript
definitions. `mcp/server.js` exposes `get_fourjs_docs`, `list_blender_presets`,
`capture_screenshot` and `check_console_errors` over the Model Context Protocol:

```json
{
  "mcpServers": {
    "fourjs": { "command": "node", "args": ["node_modules/@ninjasin150/four.js/mcp/server.js"] }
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

v1.3.0 — Rust/Wasm speed core, WebGPU→WebGL2 auto backends, drop-in Three.js migration, swept-CCD
collisions. 36 unit + 28 graph + 33 net + 33 co-op + 12 wasm + 22 webgpu + 52 three-migration
headless checks, 12 two-tab browser checks and the 10/10 torture gauntlet all green, zero console
errors. Published on npm as [`@ninjasin150/four.js`](https://www.npmjs.com/package/@ninjasin150/four.js).
