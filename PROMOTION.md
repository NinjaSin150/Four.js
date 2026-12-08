# Four.js — Launch & Promotion Kit

Everything below is copy-paste ready. Do the steps **in order** — the CDN and
package links only become real after `npm publish`.

Ship order:

1. GitHub repo: https://github.com/NinjaSin150/four.js (pushed)
2. GitHub Pages auto-enables on the first push
   → https://ninjasin150.github.io/four.js/ (gallery + all six live demos)
3. `npm publish` (see `PUBLISH.md`) → makes every `unpkg` / `jsdelivr` link in the README real
4. Upload the comparison video → `fourjs-vs-threejs-15s.mp4`
5. Show HN (draft below), then Reddit / X / dev.to (drafts below)

---

## 1. Hacker News — "Show HN"

Post at <https://news.ycombinator.com/submit> — best window is **Tue–Thu, 8–10 a.m. US Eastern**.

HN etiquette that decides whether it flies or dies:

- Never self-vote and never ask friends to vote in the first hours.
- Keep the title factual; put the pitch in a **first comment** written by you.
- Stay in the thread for a few hours and answer technical questions honestly —
  HN rewards candor about benchmarks (the README already concedes the one metric
  three.js wins, which is exactly the tone HN likes).

**Title — pick one:**

- `Show HN: Four.js – a 110 kB zero-dependency WebGL2 game engine with Lumen-style GI`
- `Show HN: Four.js, a Blender-flavored WebGL2 game engine (same game, 33 vs 94 draw calls)`
- `Show HN: I built a game engine for the browser that ships GI, LOD and ACES in one file`

**First comment (paste as author):**

> Hi HN! I built Four.js — a WebGL2 game engine that ships in a single 110 kB ES module with zero
> dependencies. It takes the Unreal-style features people normally assemble from five add-ons and
> wires them into one pipeline: Lumen-style irradiance-probe GI, Nanite-style vertex-cluster LODs
> with automatic GPU instancing, GGX PBR, ACES filmic tone mapping, SSR, SSAO, volumetric fog,
> HDR bloom, plus deterministic physics, pooled particles and procedural audio built in.
>
> To prove it's a real engine and not a tech demo, I wrote the *same* endless-runner game twice —
> once in Four.js, once in three.js r187 — and measured them side by side in headless Chromium:
> 110 kB vs 643 kB payload, 33 vs 94 draw calls, same triangle count. Software-WebGL FPS numbers
> exaggerate per-draw overhead, so I treat them cautiously; the bundle and draw-call numbers hold
> everywhere. three.js actually won time-to-first-frame by ~20 ms and I wrote that in the README too.
>
> - Repo: https://github.com/NinjaSin150/four.js
> - Live demos (Pages): https://ninjasin150.github.io/four.js/
> - 15s side-by-side video: [YouTube link after upload]
>
> Bulletproofing was a first-class goal: a 10-stage torture suite fails the build on any console
> error, and covers GPU context-loss recovery, shader-compile fallback, hostile NaN/Infinity inputs,
> 49k spawn/destroy lifecycles and full disposal.
>
> It's MIT, and it stands on three.js's shoulders — there's a tribute to Mr.doob in the README,
> because none of this happens without that project. Roast it: what would make you actually switch?

*(Replace the YouTube placeholder after uploading the video, and only submit once `npm publish`
has gone through so the install links don't 404.)*

---

## 2. YouTube — the 15-second comparison

File: `fourjs-vs-threejs-15s.mp4` (15 s, 1280×720, 30 fps, music bed included).
Thumbnail: `fourjs-vs-threejs-thumbnail.png` — upload it as the custom thumbnail, and also set it
as the repo social preview image (GitHub → Settings → General → Social preview).

**Title — pick one:**

- `Four.js vs three.js — the SAME game, side by side (110 kB vs 643 kB)`
- `I wrote the same game twice: my WebGL engine vs three.js`

**Description:**

```
Same game. Same prompt. Same deadline. Two engines, side by side.

LEFT  — Four.js: one file, zero dependencies, 110 kB. GI probes, auto-LOD, auto GPU
        instancing, ACES tonemap, full post stack built in. 33 draw calls.
RIGHT — three.js r187: the giant whose shoulders this stands on. Same game written
        against the public API: 643 kB payload, 94 draw calls.

Repo:        https://github.com/NinjaSin150/four.js
Live demos:  https://ninjasin150.github.io/four.js/
npm:         npm install four.js

Both games are in the repo — check the numbers yourself:
  npm run bench

#webgl #threejs #gamedev #javascript
```

**Tags:** webgl, webgl2, threejs, game engine, javascript, gamedev, fourjs, blender

Pin this comment immediately after upload:

> Both engines ran the exact same game with the same assets. Full methodology + the honest
> benchmark table (including the metric three.js wins) are in the README:
> https://github.com/NinjaSin150/four.js#why-fourjs

---

## 3. Reddit

Stagger one subreddit per day — cross-posting the same hour kills reach.

**r/webgl** and **r/webdev** — "I built" template:

> **I built a 110 kB zero-dependency WebGL2 game engine (GI, auto-LOD, ACES, physics, audio — one import)**
>
> Four.js packs what normally takes five add-ons into one ES module: Lumen-style probe GI,
> Nanite-style vertex-cluster LODs with automatic instancing, GGX PBR, ACES filmic, SSR/SSAO/fog/
> bloom, deterministic physics, pooled particles and procedural WebAudio. 110 kB minified, MIT.
>
> To keep myself honest I wrote the same endless runner in Four.js and in three.js r187 and
> benchmarked them headless: 110 kB vs 643 kB, 33 vs 94 draw calls, near-identical triangle counts.
> three.js won time-to-first-frame by ~20 ms and that's in the README too.
>
> Repo: https://github.com/NinjaSin150/four.js · Live demos: https://ninjasin150.github.io/four.js/
>
> There's a tribute to Mr.doob in the README — this project only exists because three.js made
> browser 3D normal. Feedback welcome, especially "what's missing before you'd ship a jam game on it".

**r/threejs** — frame it as research, not competition:

> **I benchmarked a minimal one-file engine against three.js on the same game (numbers + methodology inside)**
>
> I wrote the same game twice — once on three.js r187, once on my own 110 kB WebGL2 engine — and
> measured payload, draw calls, triangles and FPS in headless Chromium. Results, methodology and
> both codebases are open. Not a "three.js is dead" post: three.js won a metric and it's the reason
> this engine exists at all.

**r/gamedev** — lead with the workflow, not the benchmark: "one import, physics + particles +
audio included, no build step" angle for jam developers.

**r/Blender** — the `.blend` → `.glb` converter angle: "drive Blender's own bpy core headlessly,
assets fall back to placeholders instead of crashing".

---

## 4. X / Twitter thread (5 posts)

1. `I wrote the same game twice — once on my 110 kB WebGL2 engine, once on three.js. Side by side: [video]`
2. `Four.js: one file, zero deps. Lumen-style GI, Nanite-style auto-LOD, ACES, SSR/SSAO/fog/bloom, physics, particles, procedural audio. 33 draw calls where the same game on three.js takes 94.`
3. `The benchmark is honest: three.js beat me on time-to-first-frame by ~20 ms and it's written in the README. Bundle size and draw calls hold on real GPUs. Run it yourself: npm run bench`
4. `Bulletproof by design: GPU context loss recovers mid-frame, broken shaders fall back instead of black-screening, NaN/Infinity inputs get clamped. A 10-stage torture suite fails CI on any console error.`
5. `MIT, zero dependencies, one import: https://github.com/NinjaSin150/four.js — and a tribute to @mrdoob in the README, because this whole space is his legacy. ⭐ if you ship web games.`

---

## 5. dev.to article outline

Title: *"I built a WebGL game engine in 110 kB — and benchmarked it against three.js on the same game"*

1. The pitch: one import, everything included (embed the video)
2. Why one file matters: the five-dependency assembly problem
3. The five pillars (GI probes, vertex-cluster LOD, GGX PBR, ACES after bloom, layered post)
4. The twin-game experiment: same game, same prompt, two engines — methodology + numbers
5. What three.js does better (honesty section — traffic gold)
6. Bulletproofing: the 10-stage torture suite
7. The Blender pipeline: headless `.blend` → `.glb`
8. Standing on Mr.doob's shoulders — the tribute
9. Roadmap + CTA (repo, demos, `npm install four.js`)

---

## 6. Launch checklist

- [ ] `npm publish` (see `PUBLISH.md`) → verify `https://unpkg.com/four.js@1.0.0/dist/four.min.js` loads
- [ ] Verify `https://cdn.jsdelivr.net/npm/four.js@1.0.0/dist/four.global.js`
- [ ] GitHub repo topics: `webgl2` `webgl` `game-engine` `threejs` `blender` `javascript` `gamedev` `graphics`
- [ ] Settings → Social preview → upload `fourjs-vs-threejs-thumbnail.png`
- [ ] Enable Discussions, pin a "Roadmap" issue
- [ ] Confirm GitHub Pages deployed: https://ninjasin150.github.io/four.js/
- [ ] Upload YouTube video + thumbnail, pin the comment above
- [ ] Show HN at the Tue–Thu 8–10 a.m. ET window
- [ ] Reddit posts: one subreddit per day, templates above
- [ ] X thread the same morning as HN (HN traffic compounds with a live thread)
