# SHOWDOWN SPEC — "NEON DRIFT: Crystal Rush" (identical prompt for both engines)

Build a FULL playable 3D arena game, best you can, in your assigned engine only.
No bias: the other engine gets this exact same spec.

## Gameplay (identical in both)
- Third-person hover vehicle in a neon arena (circular, radius ~34, glowing boundary ring, pillars/monoliths, ramps optional).
- Drive: WASD/arrows accelerate/steer, Shift = boost (meter), Space = jump/hop. Smooth acceleration, drift feel, banking/tilt.
- Collect 24 energy crystals (seeded positions, seed=1234, same layout both engines — use mulberry32 seed 1234 and the same placement algorithm: ring radius 6..30, angle=i/24*2π + rand*0.5).
- 6 enemy drones patrol/chase; touching one costs hull (100 HP) with knockback + invulnerability window; drones can be rammed while boosting to destroy them (+score, respawn after 5s).
- Timer 120s. Win: collect all crystals. Lose: hull 0 or time out. Score: crystal 100, drone kill 250, time bonus.
- Waves: after 12 crystals, drones speed up ("WAVE 2" banner).
- HUD: score, crystals x/24, hull bar, boost bar, timer, speed, wave banner, start screen (title + controls + click/Enter to start), pause (P/Esc), game-over/win screen with restart (R).
- Audio: procedural WebAudio only (engine hum oscillator tied to speed, pickup chime, hit thud, boost noise) — start on first user gesture; muted in bench mode.
- Particles: pickup burst, boost trail, drone explosion, ambient floating dust.
- Visual target: cinematic neon night — fog, emissive trim, reflective-ish floor, bloom/post where the engine supports it, shadows, ACES-ish tonemapping, sky gradient + stars, premium materials. GOOD LOOKING is a requirement.
- Deterministic bench mode: `?bench=1&seed=1234` auto-starts, AI drives a fixed waypoint circuit (same waypoints both engines), fixed camera behavior, exposes `window.__GAME_STATS = {fps, frameMs, drawCalls, triangles, entities, crystals, score, errors:[]}` updated per frame, and `window.__READY=true` when running.
- Quality params: `?quality=low|medium|high`, `?post=off` disables post-processing for fair matched comparison. Default high with post on.
- Single HTML file per engine, no external assets. Three.js version imports vendored three from ./vendor/three.module.js; Four.js version imports ../dist/four.js.
- Console must be error-free. Resize handled. DPR capped at 1.5 default, 1 in bench.
