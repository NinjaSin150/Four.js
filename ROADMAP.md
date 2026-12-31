# Four.js roadmap

This is the honest next-step list after the PBR maps / cascaded shadows / split-sum IBL / glTF texture pass. Four.js is a compact web engine with a batteries-included scene API. It is not Unreal, Unity, or Godot, and it is not trying to hide that.

## Where Four.js stands now

| Area | Four.js today | three.js | Godot | Unity / Unreal |
|---|---|---|---|---|
| Target | Browser, zero-dependency ES module | Browser, huge ecosystem | Desktop + web export | Native engines, web as a secondary export |
| Materials | Metal/rough PBR, principled extras, albedo/normal/metal-rough/emissive/AO maps, procedural surfaces | Full PBR + node materials | Full PBR, visual shaders | Film-quality layered materials |
| Lighting | Sun + 8 punctual lights, probe GI, split-sum IBL from an equirect | Lights + PMREM IBL, many add-ons | SDFGI / VoxelGI / lightmaps | Lumen / HDRP GI, lightmaps, ray tracing |
| Shadows | Cascaded sun shadows (1–3), PCF | Cascaded / PCSS via add-ons | Cascaded + soft shadows | Virtual shadow maps, contact shadows |
| Post | HDR bloom, SSAO, SSR, volumetric fog, ACES, FXAA, grade | EffectComposer ecosystem | Glow, SSAO, SSR, TAA/FSR | Full cinematic post stack |
| Assets | GLB geometry, skins, animation, embedded PNG/JPEG maps | Mature glTF + loaders | Full importer pipeline | Full DCC pipeline |
| Authoring | Built-in editor, modifiers, MCP tools | External editors | Full editor | Full editor |
| Scope | One JS module you can ship in a page | Rendering library | General game engine | General game engines |

Four.js is closest to a batteries-included three.js: you can already stand up a lit PBR scene, load a textured GLB, animate a rig, run physics, and ship a small game without assembling ten packages. It is still far from Unreal-level image quality. The missing pieces are listed below in the order that would move the picture most.

## Next most valuable steps

1. **WebGPU feature parity.** The optional WebGPU path still lacks cascaded shadows, SSAO/SSR, and the new PBR maps. Bring those across, then keep WebGL2 as the fallback.
2. **HDR environment maps.** IBL currently consumes 8-bit equirects. Radiance `.hdr` / `.exr` loading would make metals and sun discs look like real image lighting.
3. **Punctual-light shadows.** Only the sun casts shadows. Spot and point shadows are the next jump for interiors.
4. **TAA or SMAA.** FXAA is cheap and soft. A temporal or morphological AA pass would clean the PBR courtyard and the existing demos.
5. **glTF completeness.** KTX2/Basis textures, `KHR_texture_transform`, morph-target rendering, and material variants are still thin.
6. **Animation graph.** Clips, blending, and a humanoid rig exist. A state machine, root-motion helpers, and retargeting would make character games much easier.
7. **Physics breadth.** Rigid bodies, a character controller, and co-op netcode exist. Joints, vehicles, and a maintained Rapier/WASM option would cover more genres.
8. **Audio spatialization.** Procedural audio is built in. HRTF panners, mixer buses, and streamed music would make scenes feel finished.
9. **Tooling.** The in-engine editor is a start. Asset hot-reload, a material inspector for the new maps, and a documented plugin surface would help people actually make things.
10. **Performance proof.** Re-run the published three.js comparisons on hardware GL, with the new shadows and IBL on, and publish the losses as well as the wins.

## What this pass deliberately did not claim

- No Nanite/Lumen equivalence. Auto-LOD and probe GI are simplified stand-ins.
- No hardware ray tracing.
- No visual scripting or full desktop editor.
- WebGPU remains optional and narrower than the WebGL2 path.
