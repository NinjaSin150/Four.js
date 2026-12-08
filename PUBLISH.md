# Publishing Four.js

This directory is the complete, launch-ready Four.js repository: engine source, built `dist/`,
examples with screenshots, the twin-game benchmark, the 10-stage torture suite, CI, GitHub Pages and
npm release automation.

## 1. Publish to GitHub

Create an empty repository on GitHub first (the CLI here has no repo-creation permission):

- Repo name: **four.js**
- Owner: your account
- Visibility: public
- Do **not** initialise with a README (this directory already has one)

Then push this directory:

```bash
cd /home/z/my-project/fourjs
git remote add origin https://github.com/<your-username>/four.js.git
git push -u origin main
```

CI then runs automatically:

| Workflow | What it does |
|---|---|
| CI | builds `dist/`, runs the unit suite and the 10-stage torture gauntlet on every push/PR |
| Screenshots | regenerates `examples/screenshots/*.png` on `main` and commits them |
| GitHub Pages | builds and publishes the live showcases to `https://<user>.github.io/four.js/` |
| Release | publishes to npm whenever you push a `v*` tag |

For Pages, enable *Settings → Pages → Source: GitHub Actions* once after the first push.

## 2. Publish to npm

Two options.

**Option A — one command from this machine (recommended):**

```bash
cd /home/z/my-project/fourjs
npm login
npm publish
```

`package.json` already whitelists exactly the publishable files (`dist/`, `llms.txt`, `README.md`,
`LICENSE`), so `npm pack --dry-run` shows a clean 10-file tarball (~166 kB packed, ~591 kB unpacked)
with no test artefacts.

**Option B — automatic via GitHub (needs a one-time secret):**

1. Create an npm automation token: npmjs.com → Access Tokens → *Generate New Token (Automation)*.
2. Repo → *Settings → Secrets and variables → Actions* → add **NPM_TOKEN**.
3. Push a release tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The Release workflow builds, publishes `four.js@1.0.0` to npm and GitHub Pages goes live.

If the name `four.js` is ever taken, switch the package to the documented scoped fallback:
`"name": "@fourjs/core"` (update `"main"`/`"exports"`/README accordingly).

## 3. Post-launch checklist

- [ ] `npm install four.js` resolves in a fresh directory
- [ ] `https://www.npmjs.com/package/four.js` shows the README with the benchmark table
- [ ] `https://unpkg.com/four.js@1.0.0/dist/four.js` serves the ESM bundle
- [ ] `https://cdn.jsdelivr.net/npm/four.js@1.0.0/dist/four.global.js` serves the IIFE bundle
- [ ] GitHub Pages showcase loads (`/examples/index.html`)
- [ ] CI badge green on the latest commit
- [ ] Repo topics set: `threejs`, `webgl`, `webgpu`, `3d`, `engine`, `gamedev`, `blender`, `pbr`
