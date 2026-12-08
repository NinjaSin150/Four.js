# Publishing Four.js

This directory is the Four.js v2.0.0 working tree (branch `v2-dev`; `main` stays the
v1/stable line until the owner says merge): engine source, built `dist/`, examples with
screenshots (including Atelier and SHOWDOWN), measured benchmarks
(`docs/benchmark.json` + `docs/showdown-benchmark.json`), the 14-stage torture suite,
CI, GitHub Pages and npm release automation. Do not publish, tag, or merge to `main`
without the owner's explicit go-ahead.

## 1. GitHub

The repository already exists (`NinjaSin150/Four.js`, per `package.json`); v2 work
lives on `v2-dev`. Push only when the owner says so, and never force-push `main`:

```bash
git push origin v2-dev
```

CI then runs automatically:

| Workflow | What it does |
|---|---|
| CI | builds `dist/`, runs the unit suite and the 14-stage torture gauntlet on every push/PR |
| Screenshots | regenerates `examples/screenshots/*.png` on `main` and commits them |
| GitHub Pages | builds and publishes the live showcases to `https://<user>.github.io/four.js/` |
| Release | publishes to npm whenever you push a `v*` tag |

For Pages, enable *Settings → Pages → Source: GitHub Actions* once after the first push.

## 2. Publish to npm

Two options.

**Option A — one command from this machine (recommended):**

```bash
npm login
npm publish
```

`package.json` (v2.0.0) whitelists exactly the publishable files (`dist/`, `mcp/`, `llms.txt`,
`README.md`, `LICENSE`). `mcp/` is included deliberately: `mcp/server.js` loads Playwright lazily,
so the docs/codegen MCP tools work from an installed package with no extra dependency; only
`capture_screenshot` / `check_console_errors` need Playwright installed by the user.
Run `npm pack --dry-run` before publishing and confirm the tarball has no test artefacts
(measure tarball size at pack time; current engine payload is `dist/four.js` 697,875 B
~682 KiB, `dist/four.min.js` 411,762 B ~402 KiB — do not reuse older size claims).
Licensing: engine MIT; Blender-inspired concepts are clean-room reimplementations with
no Blender source/shaders/assets; the optional external `.blend` converter invokes
Blender's `bpy` in a separate process and is GPL-2.0-or-later, not linked into the engine
(`package.json` license: `MIT AND GPL-2.0-or-later`).

**Option B — automatic via GitHub (needs a one-time secret):**

1. Create an npm automation token: npmjs.com → Access Tokens → *Generate New Token (Automation)*.
2. Repo → *Settings → Secrets and variables → Actions* → add **NPM_TOKEN**.
3. Push a release tag:

```bash
git tag v2.0.0
git push origin v2.0.0
```

The Release workflow builds, publishes `four.js@2.0.0` to npm and GitHub Pages goes live.

Scoped-name note: `@fourjs/core` is only a *planned/unverified* fallback idea if the name
`four.js` is ever unavailable — it is not a published package and must not be documented as one.
Verify name availability on npm before relying on either name.

## 3. Post-launch checklist

- [ ] `npm install four.js` resolves in a fresh directory
- [ ] `https://www.npmjs.com/package/four.js` shows the README with the benchmark table
- [ ] `https://unpkg.com/four.js@2.0.0/dist/four.js` serves the ESM bundle
- [ ] `https://cdn.jsdelivr.net/npm/four.js@2.0.0/dist/four.global.js` serves the IIFE bundle
- [ ] GitHub Pages showcase loads (`/examples/index.html`); note the Pages artifact copies
      `examples/` + `dist/` only, so `benchmark.html`'s `../docs/*.json` fetches need `docs/`
      added to the artifact (workflow change, owner-approved) or the page shows its fallback note
- [ ] CI badge green on the latest commit
- [ ] Repo topics set: `threejs`, `webgl`, `webgpu`, `3d`, `engine`, `gamedev`, `blender`, `pbr`,
  `skeletal-animation`, `rigging`, `physics`, `editor`

## 4. v2.0.0 release checklist (do not publish until every box is checked)

Positioning: Four.js is a general creative 3D engine / Three.js competitor — scene building,
materials/lighting/post, geometry, particles, audio, physics, editor, gallery demos, render
modes and general-creation MCP tools. Fighting/rigging is one flagship showcase, never the
whole identity, in README, llms.txt, MCP tool descriptions and the examples gallery.

- [ ] `npm run build` succeeds and regenerates `dist/four.js`, `four.min.js`, `four.global.js`,
      `four.global.min.js`, `four.d.ts` and `dist/converter/convert.py` (banner reads v2.0.0)
- [ ] `VERSION` export, `package.json` version and README/llms.txt all read `2.0.0`
- [ ] Benchmark numbers in README/llms.txt/examples match `docs/benchmark.json` +
      `docs/showdown-benchmark.json` (wins and losses; low-sample SwiftShader FPS caveated;
      payload labelled benchmark-build vs current dist; no minified-vs-minified claim)
- [ ] `examples/fight.html`, `examples/editor.html`, `examples/atelier.html` and both
      SHOWDOWN pages load with zero console errors; editor toggles with F1 / ~
- [ ] Headless smoke: `renderMode: 'headless'` + `step()` + `renderOnce()` + `captureFrame()`
- [ ] `node --check mcp/server.js`; MCP `tools/list` shows the v2 docs/codegen tools
      (including modifier/procedural/material/collection-constraint codegen);
      docs/codegen work with no Playwright installed
- [ ] `npm pack --dry-run` tarball contains only `dist/`, `mcp/`, `llms.txt`, `README.md`, `LICENSE`
- [ ] Explicit go-ahead from the project owner before `npm publish` or pushing a `v2.0.0` tag
