# Fair Four.js vs Three.js comparison

This repository already contains the two Neon Drift implementations:
- `examples/game-four.html`
- `examples/game-three.html`

They share the same core loop, camera, road, towers, player ship, obstacle gates, collectibles, scoring, speed curve, and keyboard controls. The benchmark mode is intentionally separate from normal play.

## Reproducible run

```bash
npm install
npm run build
npm run bench
```

The benchmark runner:
- uses the same Chromium process, 1600×900 viewport, and device scale factor 1 for both;
- warms each engine for 2.5 seconds and samples for 6 seconds;
- runs three trials and alternates which engine runs first;
- uses the same seeded obstacle/collectible sequence;
- disables collision game-over and Four.js-only pickup/crash particles and audio during measurement;
- reports medians across runs, frame-rate floor, draw calls, triangles, time-to-ready, and console errors.

## Interpretation rules

1. Do not call a winner from a single machine or a single metric.
2. Keep software WebGL2 (SwiftShader) results labelled as software-rendering results. Repeat on real mobile and desktop GPUs before making hardware-performance claims.
3. Compare identical gameplay and scene complexity first. A second, engine-native-feature test may enable each engine's own optimisations, but it must be labelled separately.
4. A missing local Three.js vendor bundle is reported as unavailable, never as a zero-byte win. The browser page may use the pinned CDN fallback.
5. Preserve the raw per-run data in `docs/benchmark.json`; do not hand-edit scores or predeclare a winner.

The benchmark is not a scientific GPU lab. It is a reproducible repository-level comparison that makes its assumptions visible.
