# Changelog

## Unreleased

### Rendering
- Materials accept `metallicRoughnessMap`, `emissiveMap`, and `occlusionMap` (plus three.js-style aliases). The WebGL2 PBR shader multiplies those maps into the metal/rough factors, emission, and ambient occlusion.
- High/ultra/cinematic quality uses a 3-cascade sun-shadow atlas with practical split distances. Low/performance keep the previous single camera-following map.
- Equirectangular environments build a cosine irradiance map, a roughness-prefiltered specular chain, and a split-sum BRDF LUT. `engine.setEnvironment()` and `engine.setGrade()` expose the new lighting and colour-grade controls.
- `loadGLB` decodes embedded PNG images (and browser-supported JPEG/WebP) and binds base-colour, metal-rough, normal, emissive, and occlusion maps.
- Sun shadows use a stronger slope bias, polygon offset, and 16-tap PCSS so contact shadows stay attached and distant floor shadows soften instead of stair-stepping.

### Rendering (previous)
- Optional WebGPU rendering keeps scene color in linear `rgba16float` HDR through
  a lazy half-resolution bright-pass + separable blur bloom chain, then applies
  ACES once in the final composite. `render()` accepts `bloom`, `bloomStrength`,
  `bloomThreshold`, and `exposure`; `bloom: false` skips bloom targets and passes.
- WebGPU now deforms rigged meshes on the GPU using up to 64 live bone matrices
  and four influences per vertex, including GLB world-space skinning. Import the
  optional renderer from `four.js/webgpu`; the standard `create()` engine remains WebGL2.

## 1.1.0 — Co-op Max (2026-12-10)

The zero-server multiplayer release. Everything ships in the same single ES module.

### Co-op multiplayer (new)
- `src/net.js` — `NetSession` host-authoritative netcode: quantized input snapshots
  (~20 bytes at 30 Hz), interpolated world snapshots (15 Hz, 1 cm position quantization,
  16-bit wrapped yaw), ack/resend reliable channel (survives 35% packet loss, deduplicates),
  roster sync, ping/RTT, stale-peer timeout, deterministic host election + migration,
  pinned-host mode.
- Four transports: `BroadcastChannelTransport` (two tabs, zero server),
  `LoopbackTransport.pair()` (in-memory, seeded loss — powers the tests),
  `WebSocketTransport`, `ManualTransport`.
- `src/coop.js` — `CoOpGame` + `PlayerRig`: drop-in co-op ruleset with color-coded rigs,
  deterministic golden-angle crystals, combo scoring (×N within 2 s), shared team score,
  out-of-bounds respawn, seek-and-collect bot teammates, shared camera that frames all
  players, cross-tab chat, score sync.
- `examples/game-coop.html` — "Crystal Rush Co-Op": open the page in two tabs and play
  together instantly; bots fill empty slots and hand over to humans.

### Input (new)
- `src/input.js` — `InputManager`: keyboard (WASD/arrows, rebindable map), gamepads
  (deadzone, dpad/A/B mapping, per-frame edges), touch joystick, unified analog axis,
  netcode-ready quantized snapshots + `InputManager.decode`.

### Engine
- `fixedStep` option: fixed-timestep simulation (default 60 Hz when set) with
  death-spiral guard — the determinism backbone for netcode and replays. Rendering stays
  per-rAF. `engine.time` exposes accumulated sim time.
- `_tick` split into `_simulate`/render phases; variable-step behavior unchanged.

### Tests
- `tests/net-test.mjs` — 33 checks: handshake, auto election, input relay, quantization,
  interpolation, reliable chat under seeded 35% loss, bye/host-migration/RTT/stats,
  manual transport, headless-safety of all transports, input codec.
- `tests/coop-test.mjs` — 32 checks on a stub engine facade: bot AI collection, input-driven
  movement, combo math, respawn lifecycle, **two independent runs produce identical
  `worldHash()` sequences** (determinism), netted host/client end-to-end, chat, camera framing,
  join/leave lifecycle.
- `tests/coop-browser.mjs` — 12 Playwright checks: two real tabs over BroadcastChannel —
  roster sync, single-host agreement, bot handoff, live input relay (local dx 1.20 → remote
  sees the same rig), cross-tab chat, score sync, clean `bye` on tab close, zero console errors.
- `tests/unit.mjs` — extended with v1.1.0 surface checks (31/31 total).
- Headless suites are triple-run stable.

### Docs / meta
- README: co-op section, updated sizes (132 kB minified), `@1.1.0` CDN snippets.
- `llms.txt` + `dist/four.d.ts`: full InputManager/NetSession/transports/CoOpGame API docs.
- npm scripts: `test:net`, `test:coop`, `test:node`.

## 1.0.0 — Initial release

Blender-DNA WebGL2 game engine: PBR, Lumen-style GI, Nanite-style LOD, ACES, SSR/SSAO/bloom/
volumetric fog, deterministic physics, pooled particles, procedural audio, HUD, dynamic
resolution, GPU tier detection, context-loss recovery, Three.js-shaped compatibility layer,
Blender .blend→.glb converter, MCP server, twin Neon Drift games, 10-stage torture gauntlet.
