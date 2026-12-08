# Marathon 5 — renderer robustness/perf notes (suggested unit checks)

Slice: `src/renderer.js`, `src/engine.js`, `src/shaders.js` only. No build, no dist.

## Suggested checks for tests/unit.mjs (parent to add)

Mock-GL / prototype-level (no real WebGL needed, verified locally with a throwaway harness):

1. Uniform sanitize + cache: `Object.create(Renderer.prototype)` with stub `gl`
   recording `uniform1f/3f/1i` and `_loc=(p,n)=>n`.
   - `_u3(p,'c',[NaN,0.5,undefined])` uploads `(0,0.5,0)`; identical second call uploads nothing (cache hit).
   - `_u3(p,'c',null)` uploads `(0,0,0)` (no throw). `_u1(p,'t',Infinity)` → `0`. `_ui(p,'n',NaN)` → `0`.
2. Hostile lights: scene stub with ambient `color:null,intensity:NaN`, point
   `intensity:Infinity,range:NaN`, point `intensity:5,range:10`, `sky:null`.
   - `_collectLights` ambient all finite; finite point sorts first.
   - `_sun` returns unit-length finite dir and finite intensity.
3. Instance colours: `_fillInstances([{e:{world:identity16,userData:{tint:[NaN,2,1]}},local:null,color:[NaN,0.5,1]}],{})`
   → colours `[0,1,1]` (matches per-entity `_u3` zeroing).
4. Resize growth: `Engine.prototype.resize` with canvas
   `{clientWidth:0,clientHeight:600,width:800,height:600}`, DPR 2 — two calls leave 800x600.
5. Camera clamp: `updateCamera` with `target:[1e308,0,0]` → view matrix all finite.
6. Shader sign: `FS_FALLBACK` does not contain `-uSunDir`.

Browser-stage checks (need real GL):
7. Canvas larger than `MAX_TEXTURE_SIZE` (e.g. force `_maxTex=512`, canvas 1024):
   frame still presents (targets capped, upscale blit), no incomplete-FBO black frame.
8. `state.shadowSize=1e9` / `0` / `NaN` → shadow map is 4096-capped / 1024 / 1024, no GL error.
9. `resolutionScale=0.18` actually renders at 0.18 (DRS floor), not clamped to 0.25.
10. In-place mutations mid-run (`mat.color[0]=NaN`, `light.color=null`,
    `scene.sky.top=null`, `scene.fog=null`, `scene.background=[NaN]`) → frame renders, no throw, no NaN-black screen.

## Risks / behaviour changes to eyeball in screenshots
- Fallback-shader lighting flips to the correct sun side (only when PBR shader fails).
- DRS extreme shed now reaches 0.18x (chunkier at <5fps, by design).
- Camera target/pos clamped to ±1e6.
- Non-finite uniform components render as 0 (black channel) instead of poisoning the frame.
