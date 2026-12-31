import { build } from 'esbuild';
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const outdir = 'dist';
mkdirSync(outdir, { recursive: true });
mkdirSync(`${outdir}/converter`, { recursive: true });
copyFileSync('src/converter/convert.py', `${outdir}/converter/convert.py`);
try { copyFileSync('rust/four_core.wasm', `${outdir}/four_core.wasm`); } catch { /* embedded bytes in bundle still work */ }

const banner = {
  js: '/* Four.js v2.0.0 — MIT License — https://github.com/NinjaSin150/Four.js */',
};

const common = {
  entryPoints: ['src/index.js'],
  bundle: true,
  treeShaking: true,
  target: ['es2020'],
  legalComments: 'none',
  banner,
  logLevel: 'info',
};

const results = await Promise.all([
  build({ ...common, format: 'esm', minify: false, write: false, outfile: `${outdir}/four.js` }),
  build({ ...common, format: 'esm', minify: true, write: false, outfile: `${outdir}/four.min.js` }),
  build({ ...common, format: 'iife', globalName: 'Four', minify: false, write: false, outfile: `${outdir}/four.global.js` }),
  build({ ...common, format: 'iife', globalName: 'Four', minify: true, write: false, outfile: `${outdir}/four.global.min.js` }),
]);

const files = ['four.js', 'four.min.js', 'four.global.js', 'four.global.min.js'];
const GLOBAL_TAIL = '\nif (typeof window !== "undefined") { window.FOUR = window.FOUR || Four; window.Four = Four; }\n';
for (let i = 0; i < results.length; i++) {
  let text = results[i].outputFiles[0].text;
  // Both global builds expose window.FOUR (the minified one previously
  // only exposed window.Four).
  if (files[i].includes('.global.')) text += GLOBAL_TAIL;
  writeFileSync(`${outdir}/${files[i]}`, text);
  console.log(`${files[i]}  ${(text.length / 1024).toFixed(1)} kB  (gzip ${(gzipSync(text).length / 1024).toFixed(1)} kB)`);
}

const webgpuResult = await build({
  ...common,
  entryPoints: ['src/webgpu-entry.js'],
  format: 'esm',
  minify: false,
  write: false,
  outfile: `${outdir}/four.webgpu.js`,
});
const webgpuText = webgpuResult.outputFiles[0].text;
writeFileSync(`${outdir}/four.webgpu.js`, webgpuText);
console.log(`four.webgpu.js  ${(webgpuText.length / 1024).toFixed(1)} kB  (gzip ${(gzipSync(webgpuText).length / 1024).toFixed(1)} kB)`);


// ---------------------------------------------------------------- core entry
// dist/four.core.js is the lean `four.js/core` subpath: the same entry and
// creative API (engine/renderer/scene/materials/modifiers/procedural/
// collections/constraints/physics/particles/audio/HUD + compat classes),
// but demos, editor, glTF, animation, combat, fighter and rig modules are
// replaced at bundle time by throwing stubs, and guardrails are stubbed so
// core installs no globals and is side-effect-free/tree-shakeable. The full
// entry and global builds above are untouched.
const CORE_STUBS = {
  rig: ['Rig', 'Bone'],
  animation: ['Animator', 'AnimationClip'],
  combat: ['CombatSystem', 'ImpactFX'],
  editor: ['SceneEditor'],
  gltf: [],
  fighter: [],
  demos: [],
};
const CORE_STUB_FNS = {
  rig: ['normalizeSkinWeights'],
  animation: ['createFightClips'],
  combat: ['attachFighterBoxes', 'setHitboxActive', 'setBoxActive', 'sphereHit', 'shapesOverlap'],
  editor: [],
  gltf: ['parseGLB', 'loadGLB', 'exportGLB', 'bindGLBTextures'],
  fighter: ['createFighter'],
  demos: ['buildDemo'],
};
const coreStubPlugin = {
  name: 'four-core-stubs',
  setup(buildApi) {
    buildApi.onResolve({ filter: /(^|\/)(demos|editor|gltf|animation|combat|fighter|rig|guardrails)\.js$/ },
      (args) => ({ path: args.path.match(/(\w+)\.js$/)[1], namespace: 'four-core-stub' }));
    buildApi.onLoad({ filter: /.*/, namespace: 'four-core-stub' }, (args) => {
      const name = args.path;
      if (name === 'guardrails') {
        return { contents: 'export const guardNamespace = (ns) => ns;'
          + 'export const guardEntity = (e) => e;'
          + 'export const installGlobals = () => {};' };
      }
      const msg = `Four.js core build excludes ${name}; import from 'four.js' for the full engine.`;
      const lines = [`const fail = () => { throw new Error(${JSON.stringify(msg)}); };`];
      for (const cls of CORE_STUBS[name] || []) {
        lines.push(`export class ${cls} { constructor() { fail(); } }`);
      }
      for (const fn of CORE_STUB_FNS[name] || []) lines.push(`export const ${fn} = fail;`);
      if (name === 'rig') lines.push('export const HUMANOID_BONES = Object.freeze([]);');
      if (name === 'demos') lines.push('export const DEMOS = Object.freeze([]);');
      if (name === 'editor') lines.push('export default SceneEditor;');
      return { contents: lines.join('\n') };
    });
  },
};
const coreBanner = {
  js: '/* Four.js v2.0.0 core — MIT License — lean entry, see four.js/core docs */',
};
const coreResults = await Promise.all([
  build({ ...common, banner: coreBanner, plugins: [coreStubPlugin], format: 'esm', minify: false, write: false, outfile: `${outdir}/four.core.js` }),
  build({ ...common, banner: coreBanner, plugins: [coreStubPlugin], format: 'esm', minify: true, write: false, outfile: `${outdir}/four.core.min.js` }),
]);
for (const [i, file] of ['four.core.js', 'four.core.min.js'].entries()) {
  const text = coreResults[i].outputFiles[0].text;
  writeFileSync(`${outdir}/${file}`, text);
  console.log(`${file}  ${(text.length / 1024).toFixed(1)} kB  (gzip ${(gzipSync(text).length / 1024).toFixed(1)} kB)`);
}

// Type declarations are generated from the template below, independent of
// src/index.js, so the build stays correct while modules are integrated.
const DTS = `// Four.js v2.0.0 — TypeScript definitions
// Zero-dependency WebGL2 game engine: PBR + GI + LOD + ACES + post FX +
// skeletal fight animation / rigging + GLB + physics + scene editor.

export const VERSION: '2.0.0';
export const RENDER_MODES: readonly ['headed', 'headless', 'hybrid'];
export const WASM_ABI_VERSION: 1;
export const DEFAULT_THRESHOLDS: Readonly<Record<string, number>>;
export declare class WasmBuffer { view(): Float32Array | Int32Array | Uint32Array; dispose(): void; }
export declare class FourCore {
  readonly wasmAvailable: boolean;
  readonly loadError: string | null;
  readonly ptr: Record<string, (...args: any[]) => any>;
  allocF32(n: number): WasmBuffer;
  allocI32(n: number): WasmBuffer;
  allocU32(n: number): WasmBuffer;
  particlesStep(...args: any[]): number;
  physicsSpheres(...args: any[]): void;
  worldMatrices(...args: any[]): void;
  skinPalette(...args: any[]): void;
  skinVertices(...args: any[]): void;
  dispose(): void;
}
export declare const jsKernels: Readonly<Record<string, (...args: any[]) => any>>;
export declare function loadWasmCore(source?: string | URL | ArrayBuffer | Uint8Array, opts?: Record<string, any>): Promise<FourCore>;
export declare function createCoreFromBytes(source: ArrayBuffer | Uint8Array | WebAssembly.Module, opts?: Record<string, any>): Promise<FourCore>;
export declare function createJsCore(opts?: Record<string, any>): FourCore;

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export type RGB = [number, number, number];
export type Quality = 'low' | 'medium' | 'high' | 'ultra' | 'performance' | 'cinematic';
export type RenderMode = 'headed' | 'headless' | 'hybrid';

export interface ProceduralOptions {
  type: 'noise' | 'voronoi' | 'ramp' | 'checker' | 'brick';
  scale?: number;
  strength?: number;
  detail?: number;
  seed?: number;
  contrast?: number;
  colors?: [RGB | string | number, RGB | string | number];
  colorA?: RGB | string | number;
  colorB?: RGB | string | number;
}

export interface MaterialOptions {
  color?: RGB | string | number;
  baseColor?: RGB | string | number;
  metallic?: number;
  metalness?: number;
  roughness?: number;
  emissive?: RGB | string | number;
  emission?: RGB | string | number;
  emissiveIntensity?: number;
  emissionStrength?: number;
  opacity?: number;
  alpha?: number;
  transparent?: boolean;
  flat?: boolean;
  unlit?: boolean;
  side?: 'front' | 'double';
  tex?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  normalMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  metallicRoughnessMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  roughnessMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  metallicMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  emissiveMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  occlusionMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  occlusionStrength?: number;
  normalScale?: number;
  specular?: number;
  ior?: number;
  transmission?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: RGB | string | number;
  subsurface?: number;
  subsurfaceColor?: RGB | string | number;
  subsurfaceRadius?: number;
  anisotropy?: number;
  procedural?: ProceduralOptions | ProceduralOptions['type'] | null;
  castShadow?: boolean;
  name?: string;
  [key: string]: unknown;
}

export declare class Material {
  color: RGB; metallic: number; roughness: number; emissive: RGB;
  emissiveIntensity: number; opacity: number; transparent: boolean;
  flat: boolean; unlit: boolean; side: 'front' | 'double';
  tex: Texture | null; normalMap: Texture | null; normalScale: number;
  metallicRoughnessMap: Texture | null; roughnessMap: Texture | null; metallicMap: Texture | null;
  emissiveMap: Texture | null; occlusionMap: Texture | null; occlusionStrength: number;
  texEnabled: boolean; castShadow: boolean; name: string;
  specular: number; ior: number; transmission: number;
  clearcoat: number; clearcoatRoughness: number;
  sheen: number; sheenRoughness: number; sheenColor: RGB;
  subsurface: number; subsurfaceColor: RGB; subsurfaceRadius: number;
  anisotropy: number;
  procedural: (Required<Omit<ProceduralOptions, 'colors' | 'colorA' | 'colorB'>> & {
    colorA: RGB; colorB: RGB; colors: [RGB, RGB];
  }) | null;
  constructor(props?: MaterialOptions);
  set(props: MaterialOptions): this;
  clone(): Material;
  dispose(): void;
}
export declare function material(props?: MaterialOptions): Material;
export { Material as MeshStandardMaterial };
export { Material as MeshPhysicalMaterial };
export { Material as MeshBasicMaterial };

export declare class Texture {
  constructor(src?: string | HTMLImageElement | HTMLCanvasElement | { width: number; height: number; data: Uint8Array | Uint8ClampedArray },
    opts?: { wrap?: 'repeat' | 'clamp'; filter?: 'linear' | 'nearest'; colorSpace?: string });
  static fromPixels(width: number, height: number, data: Uint8Array | Uint8ClampedArray, opts?: { wrap?: 'repeat' | 'clamp' }): Texture;
  ready: boolean;
  image: HTMLImageElement | HTMLCanvasElement | { width: number; height: number } | null;
  pixels: { width: number; height: number; data: Uint8Array | Uint8ClampedArray } | null;
  dispose(): void;
}
export declare function fallbackTexture(kind?: string): HTMLCanvasElement | null;

export declare const MAT: {
  standard(o?: MaterialOptions | RGB | string | number): Material;
  metal(o?: MaterialOptions | RGB | string | number): Material;
  plastic(o?: MaterialOptions | RGB | string | number): Material;
  mattePlastic(o?: MaterialOptions | RGB | string | number): Material;
  glass(o?: MaterialOptions | RGB | string | number): Material;
  ice(o?: MaterialOptions | RGB | string | number): Material;
  neon(o?: MaterialOptions | RGB | string | number): Material;
  floor(o?: MaterialOptions | RGB | string | number): Material;
  sand(o?: MaterialOptions | RGB | string | number): Material;
  rock(o?: MaterialOptions | RGB | string | number): Material;
  armor(o?: MaterialOptions | RGB | string | number): Material;
  carbon(o?: MaterialOptions | RGB | string | number): Material;
  obsidian(o?: MaterialOptions | RGB | string | number): Material;
  gold(o?: MaterialOptions | RGB | string | number): Material;
  chrome(o?: MaterialOptions | RGB | string | number): Material;
  brushedMetal(o?: MaterialOptions | RGB | string | number): Material;
  wood(o?: MaterialOptions | RGB | string | number): Material;
  marble(o?: MaterialOptions | RGB | string | number): Material;
  ceramic(o?: MaterialOptions | RGB | string | number): Material;
  rubber(o?: MaterialOptions | RGB | string | number): Material;
  leather(o?: MaterialOptions | RGB | string | number): Material;
  copper(o?: MaterialOptions | RGB | string | number): Material;
  water(o?: MaterialOptions | RGB | string | number): Material;
  foliage(o?: MaterialOptions | RGB | string | number): Material;
  skin(o?: MaterialOptions | RGB | string | number): Material;
  velvet(o?: MaterialOptions | RGB | string | number): Material;
  wax(o?: MaterialOptions | RGB | string | number): Material;
  visor(o?: MaterialOptions | RGB | string | number): Material;
};

export interface GeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array | Uint32Array;
  aabb: [Vec3, Vec3];
  lods?: GeometryData[] | null;
  skinIndices?: Uint16Array;
  skinWeights?: Float32Array;
  _id?: number;
  [key: string]: unknown;
}

export interface LightOptions {
  type: 'sun' | 'point' | 'spot' | 'ambient' | 'hemisphere';
  color?: RGB | string | number;
  intensity?: number;
  range?: number;
  direction?: Vec3;
  position?: Vec3;
  castShadow?: boolean;
}

export interface PhysicsOptions {
  dynamic?: boolean;
  shape?: 'sphere' | 'box' | 'capsule';
  radius?: number;
  half?: Vec3;
  height?: number;
  mass?: number;
  restitution?: number;
  friction?: number;
  vel?: Vec3;
  pos?: Vec3;
  isTrigger?: boolean;
  onCollide?: (other: Body, impulse: number) => void;
  onTriggerEnter?: (other: Body, trigger: Body) => void;
  onTriggerExit?: (other: Body, trigger: Body) => void;
  [key: string]: unknown;
}

export interface EntityOptions {
  name?: string;
  parent?: number | null;
  position?: Vec3;
  rotation?: Quat;
  scale?: Vec3;
  visible?: boolean;
  mesh?: { geo: GeometryData; material: Material };
  geometry?: GeometryData;
  geo?: GeometryData;
  geoName?: string;
  material?: Material | MaterialOptions;
  light?: LightOptions;
  physics?: PhysicsOptions;
  userData?: Record<string, unknown>;
  [key: string]: unknown;
}

export declare class Entity {
  id: number; name: string; parent: number | null;
  position: Vec3; rotation: Quat; scale: Vec3; visible: boolean;
  mesh: { geo: GeometryData; material: Material } | null;
  light: Required<LightOptions> | null;
  physics: PhysicsOptions | null;
  userData: Record<string, unknown>;
  onDispose: Array<() => void>;
  world: Float32Array; local: Float32Array;
  constructor(props?: EntityOptions);
  dispose(): void;
  [key: string]: unknown;
}

export declare class Scene {
  entities: Map<number, Entity>;
  roots: number[];
  sky: { top: RGB; bottom: RGB; sun: RGB; sunIntensity: number; stars: number; sunDir?: Vec3 };
  environment: Texture | null;
  environmentIntensity: number;
  fog: { density: number; color: RGB };
  background: RGB;
  particleSystems: ParticleSystem[];
  add(props: EntityOptions | Entity): Entity;
  remove(idOrEntity: number | Entity): boolean;
  clear(): void;
  find(name: string): Entity | null;
  childrenOf(id: number): Entity[];
  touch(e: Entity): void;
  evaluate(time?: number): void;
  worldAABB(e: Entity): [Vec3, Vec3] | null;
  buildGI(): Array<{ pos: Vec3; color: RGB; radius: number }>;
  uniqueName(base: string): string;
  [key: string]: unknown;
}
export declare function makeEntity(props?: EntityOptions): Entity;

export interface RendererStats {
  drawCalls: number; tris: number; instances: number;
  particles: number; lods: number; culled: number;
}

export interface RenderState {
  shadows?: boolean; shadowSize?: number;
  bloom?: boolean; bloomStrength?: number; bloomThreshold?: number;
  ssao?: boolean; ssaoStrength?: number; ssaoRadius?: number;
  ssr?: boolean; ssrStrength?: number;
  volumetric?: boolean; volumetricStrength?: number;
  fxaa?: boolean; gi?: boolean; giEvery?: number; giStrength?: number;
  exposure?: number; vignette?: number; grain?: number; chromatic?: number;
  resolutionScale?: number; time?: number; lines?: Float32Array | null;
  culling?: boolean; batching?: boolean; lod?: boolean;
  fogScale?: number; sky?: boolean;
  [key: string]: unknown;
}

export declare class Renderer {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  stats: RendererStats;
  shaderFailures: Array<{ name: string; error: string }>;
  lost: boolean; noGL: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  constructor(canvas: HTMLCanvasElement, opts?: Record<string, unknown>);
  render(scene: Scene, camera: CameraState, state?: RenderState): void;
  releaseGeo(geo: GeometryData): void;
  releaseTexture(tex: Texture): void;
  dispose(): void;
}

export interface CameraState {
  target: Vec3; dist: number; yaw: number; pitch: number;
  fov: number; near: number; far: number; pos: Vec3;
  lookAt: Vec3 | null; view: Float32Array; proj: Float32Array;
}

export interface EngineOptions {
  quality?: Quality;
  demo?: string;
  hud?: boolean;
  adaptive?: boolean;
  controls?: boolean;
  autoStart?: boolean;
  /** 'headed' = visible canvas loop; 'headless' = no display loop, drive
   *  with step()/renderOnce()/captureFrame() (AI agents, tests, servers);
   *  'hybrid' = headed loop plus on-demand step/capture. */
  renderMode?: RenderMode;
  /** Enable the in-engine SceneEditor overlay (toggle with F1 or ~). */
  editor?: boolean;
  target?: Vec3; dist?: number; yaw?: number; pitch?: number; fov?: number;
  maxParticles?: number;
  title?: string;
  [key: string]: unknown;
}

export interface EngineStats {
  fps: number; tris: number; drawCalls: number; instances: number;
  particles: number; lods: number; resolutionScale: number;
  quality: Quality; gpu: string;
}

export declare class Engine {
  canvas: HTMLCanvasElement;
  scene: Scene;
  renderer: Renderer;
  world: PhysicsWorld;
  camera: CameraState;
  particles: ParticleSystem;
  audio: AudioEngine;
  hud: HUD | null;
  editor: SceneEditor | null;
  renderMode: RenderMode;
  gpu: { name: string; cores: number; mobile: boolean; software: boolean; integrated: boolean; tier: Quality };
  quality: Quality;
  adaptive: boolean;
  constructor(canvas: HTMLCanvasElement | string | null, opts?: EngineOptions);
  start(): this;
  stop(): this;
  onFrame(fn: (dt: number, time: number, engine: Engine) => void): () => void;
  setQuality(q: Quality): this;
  setPost(post: Partial<Record<'bloom'|'ssao'|'ssr'|'volumetric'|'fxaa'|'gi'|'shadows', boolean>>): this;
  getPost(): Record<string, boolean>;
  setEnvironment(src: Texture | string | HTMLImageElement | HTMLCanvasElement | null, intensity?: number): this;
  setGrade(opts: { saturation?: number; contrast?: number; temperature?: number }): this;
  setAdaptive(v: boolean): this;
  setCamera(opts: { pos?: Vec3; lookAt?: Vec3; target?: Vec3; fov?: number; dist?: number; yaw?: number; pitch?: number }): this;
  orbit(dx: number, dy: number): void;
  zoom(d: number): void;
  updateCamera(): void;
  resize(): { w: number; h: number };
  spawn(opts: EntityOptions & { ownGeo?: boolean; lod?: boolean; lodLevels?: number }): Entity;
  addLight(type: LightOptions['type'], opts?: LightOptions & { name?: string }): Entity;
  attachBody(entity: Entity, opts?: PhysicsOptions): Body | null;
  remove(idOrEntity: number | Entity): boolean;
  clear(): void;
  burst(pos: Vec3, opts?: ParticleBurstOptions): void;
  trail(pos: Vec3, opts?: ParticleTrailOptions): void;
  capture(type?: string): string | null;
  /** Freeze gameplay time for the given seconds (fight-game hit-stop). */
  hitStop(seconds: number): void;
  /** Camera shake: amplitude (world units / radians) over duration seconds. */
  shake(amplitude: number, duration?: number): void;
  /** Advance simulation by a fixed dt without relying on rAF. */
  step(dt: number): void;
  /** Render exactly one frame on demand (headless/hybrid). */
  renderOnce(): void;
  /** Capture the current frame (PNG data URL), rendering first if needed. */
  captureFrame(type?: string): string | null;
  setRenderMode(mode: RenderMode): this;
  dispose(): void;
  readonly stats: EngineStats;
  [key: string]: unknown;
}

export declare function create(
  target: HTMLCanvasElement | string | null,
  opts?: EngineOptions,
): Engine;
export declare function createScene(): Scene;
export declare function detectGPU(
  gl: WebGL2RenderingContext | WebGLRenderingContext,
): Engine['gpu'];
export declare const PRESETS: Record<Quality, Required<RenderState> & { dprCap: number }>;

// ---------------------------------------------------------------- physics
export declare class Body {
  id: number;
  shape: 'sphere' | 'box' | 'capsule';
  radius: number; half: Vec3;
  pos: Vec3; vel: Vec3; angVel: Vec3; quat: Quat;
  dynamic: boolean; mass: number; invMass: number;
  restitution: number; friction: number;
  isTrigger: boolean; sleeping: boolean;
  entity: Entity | null;
  onCollide?: (other: Body, impulse: number) => void;
  onTriggerEnter?: (other: Body, trigger: Body) => void;
  onTriggerExit?: (other: Body, trigger: Body) => void;
  constructor(opts?: PhysicsOptions & { quat?: Quat });
  applyImpulse(impulse: Vec3): void;
  contains(p: Vec3): boolean;
  readonly aabb: [Vec3, Vec3];
  [key: string]: unknown;
}
export { Body as RigidBody };

export declare class PhysicsWorld {
  gravity: Vec3;
  bodies: Body[];
  events: Array<{ type: 'collide' | 'trigger'; a: Body; b: Body; impulse?: number }>;
  constructor(opts?: { gravity?: Vec3; iterations?: number; cellSize?: number; allowSleep?: boolean });
  add(opts: PhysicsOptions | Body): Body;
  remove(body: Body): void;
  clear(): void;
  step(dt: number): void;
  raycast(origin: Vec3, dir: Vec3, maxDist?: number):
    { body: Body; point: Vec3; distance: number } | null;
  [key: string]: unknown;
}

export interface CharacterControllerOptions {
  radius?: number;
  height?: number;
  speed?: number;
  jumpSpeed?: number;
  gravity?: number;
  position?: Vec3;
  [key: string]: unknown;
}

export declare class CharacterController {
  body: Body;
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  constructor(world: PhysicsWorld, opts?: CharacterControllerOptions);
  move(dir: Vec3, dt: number): void;
  jump(): void;
  update(dt: number): void;
  dispose(): void;
  [key: string]: unknown;
}

/** Physics namespace: Physics.World, Physics.Body, Physics.RigidBody,
 *  Physics.CharacterController. */
export declare const Physics: {
  World: typeof PhysicsWorld;
  Body: typeof Body;
  RigidBody: typeof Body;
  CharacterController: typeof CharacterController;
};

// ------------------------------------------------- rigging and animation
export interface BoneOptions {
  name?: string;
  parent?: Bone | string | null;
  position?: Vec3;
  rotation?: Quat;
  length?: number;
  [key: string]: unknown;
}

export declare class Bone {
  name: string;
  parent: Bone | null;
  children: Bone[];
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
  length: number;
  world: Float32Array;
  constructor(nameOrOpts?: string | BoneOptions, opts?: BoneOptions);
  add(child: Bone): this;
  worldPosition(): Vec3;
  [key: string]: unknown;
}

export interface HitboxOptions {
  radius?: number;
  offset?: Vec3;
  active?: boolean;
  damage?: number;
  [key: string]: unknown;
}

export interface Hitbox {
  bone: Bone;
  radius: number;
  offset: Vec3;
  active: boolean;
  position: Vec3;
  [key: string]: unknown;
}

export declare class Rig {
  bones: Bone[];
  root: Bone | null;
  entity: Entity | null;
  hitboxes: Hitbox[];
  constructor(opts?: { bones?: Array<Bone | BoneOptions>; entity?: Entity; [key: string]: unknown });
  addBone(bone: Bone | BoneOptions): Bone;
  bone(name: string): Bone | null;
  getBone(name: string): Bone | null;
  /** Attach a spherical combat hitbox to a bone (by name or Bone). */
  attachHitbox(bone: string | Bone, opts?: HitboxOptions): Hitbox;
  update(dt?: number): void;
  dispose(): void;
  [key: string]: unknown;
}

export interface AnimationTrack {
  bone: string;
  times: number[];
  positions?: Vec3[];
  rotations?: Quat[];
  [key: string]: unknown;
}

export declare class AnimationClip {
  name: string;
  duration: number;
  tracks: AnimationTrack[];
  loop: boolean;
  constructor(nameOrOpts?: string | {
    name?: string; duration?: number; tracks?: AnimationTrack[]; loop?: boolean;
    [key: string]: unknown;
  }, opts?: { duration?: number; tracks?: AnimationTrack[]; loop?: boolean });
  sample(time: number, rig: Rig, weight?: number): void;
  [key: string]: unknown;
}

export interface PlayOptions {
  /** Crossfade duration in seconds. */
  fade?: number;
  loop?: boolean;
  /** Animation layer index/name for layered playback. */
  layer?: number | string;
  /** Bone-name mask: only these bones (and descendants) are driven. */
  mask?: string[];
  /** Apply root-bone translation to the entity. */
  rootMotion?: boolean;
  speed?: number;
  [key: string]: unknown;
}

export declare class Animator {
  rig: Rig | null;
  clips: Map<string, AnimationClip>;
  current: string | null;
  constructor(rig?: Rig | null, opts?: Record<string, unknown>);
  add(name: string, clip: AnimationClip | ((entity: Entity, dt: number) => void)): this;
  addClip(clip: AnimationClip): this;
  play(name: string, opts?: PlayOptions): this;
  stop(layer?: number | string): this;
  update(dt: number, entity?: Entity): this;
  [key: string]: unknown;
}

/** Built-in procedural fight clips (idle, punch, kick, block, hit, KO, ...),
 *  keyed by clip name, ready for Animator.add / play. */
export declare function createFightClips(
  rig?: Rig | Record<string, unknown>,
): Record<string, AnimationClip>;

// ------------------------------------------------------------------- GLB
export interface GLBModel {
  scene: Scene | Entity;
  entities: Entity[];
  rig: Rig | null;
  animator: Animator | null;
  clips: AnimationClip[];
  [key: string]: unknown;
}
export declare function parseGLB(data: ArrayBuffer | Uint8Array): GLBModel;
export declare function bindGLBTextures(parsed: GLBModel, opts?: Record<string, unknown>): Promise<GLBModel>;
export declare function decodePNG(bytes: ArrayBuffer | Uint8Array): Promise<{ width: number; height: number; data: Uint8Array }>;
export declare function encodePNG(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Promise<Uint8Array>;
export declare function cascadeSplits(near: number, far: number, count: number, lambda?: number): number[];
export declare function loadGLB(
  urlOrData: string | ArrayBuffer | Uint8Array,
  opts?: { engine?: Engine; scene?: Scene; [key: string]: unknown },
): Promise<GLBModel>;
export declare function exportGLB(
  target?: Scene | Entity | Engine,
  opts?: Record<string, unknown>,
): Promise<ArrayBuffer> | ArrayBuffer;

// ---------------------------------------------------------------- combat
export interface FighterOptions {
  name?: string;
  position?: Vec3;
  color?: RGB | string | number;
  material?: Material | MaterialOptions;
  hp?: number;
  [key: string]: unknown;
}

export interface Fighter {
  name: string;
  entity: Entity;
  rig: Rig;
  animator: Animator;
  body: Body | null;
  hp: number;
  play(name: string, opts?: PlayOptions): void;
  [key: string]: unknown;
}

export declare function createFighter(
  engineOrOpts?: Engine | FighterOptions,
  opts?: FighterOptions,
): Fighter;

/** Attach standard hurtboxes/hitboxes to a fighter (or its rig). */
export declare function attachFighterBoxes(
  fighterOrRig: Fighter | Rig,
  opts?: Record<string, unknown>,
): Hitbox[];

export interface CombatHit {
  attacker: Fighter;
  defender: Fighter;
  damage: number;
  hitbox: Hitbox;
  [key: string]: unknown;
}

export declare class CombatSystem {
  fighters: Fighter[];
  constructor(engineOrOpts?: Engine | Record<string, unknown>, opts?: Record<string, unknown>);
  addFighter(fighter: Fighter): this;
  register(fighter: Fighter): this;
  onHit(fn: (hit: CombatHit) => void): () => void;
  update(dt: number): void;
  dispose(): void;
  [key: string]: unknown;
}

// ---------------------------------------------------------------- editor
export declare class SceneEditor {
  engine: Engine;
  visible: boolean;
  selected: Entity | null;
  constructor(engine: Engine, opts?: Record<string, unknown>);
  toggle(force?: boolean): void;
  show(): void;
  hide(): void;
  select(entity: Entity | null): void;
  dispose(): void;
  [key: string]: unknown;
}

// ------------------------------------------------------- particles/audio
export interface ParticleBurstOptions {
  count?: number; speed?: number; spread?: number;
  color?: [number, number, number, number];
  size?: number; sizeEnd?: number; life?: number;
  gravity?: number; drag?: number;
}
export interface ParticleTrailOptions {
  rate?: number; dt?: number; jitter?: number; spread?: number;
  vel?: Vec3; color?: [number, number, number, number];
  size?: number; sizeEnd?: number; life?: number;
  gravity?: number; drag?: number;
}
export declare class ParticleSystem {
  max: number; alive: number; count: number;
  blend: 'additive' | 'alpha';
  constructor(opts?: { max?: number; blend?: 'additive' | 'alpha' });
  emit(p?: { pos?: Vec3; vel?: Vec3; color?: [number, number, number, number];
    size?: number; sizeEnd?: number; life?: number; gravity?: number; drag?: number }): number;
  burst(pos: Vec3, opts?: ParticleBurstOptions): void;
  trail(pos: Vec3, opts?: ParticleTrailOptions): void;
  update(dt: number): void;
  clear(): void;
  dispose(): void;
}

export declare class AudioEngine {
  ctx: AudioContext | null;
  muted: boolean;
  ensure(): boolean;
  setMuted(m: boolean): void;
  sfx(name: 'pickup' | 'jump' | 'hit' | 'laser' | 'explosion' | 'ui', opts?: { pitch?: number }): void;
  music(theme?: 'synthwave' | 'chill'): void;
  stopMusic(): void;
  dispose(): void;
}

export declare class HUD {
  constructor(host: HTMLElement, opts?: { title?: string; visible?: boolean });
  update(stats: EngineStats, quality: Quality, resScale: number): void;
  setVisible(v: boolean): void;
  dispose(): void;
}

// ------------------------------------------------------------------- math
export declare const math: {
  clamp(v: number, a: number, b: number): number;
  lerp(a: number, b: number, t: number): number;
  smoothstep(a: number, b: number, x: number): number;
  num(v: unknown, def?: number, min?: number, max?: number): number;
  vec3(v: unknown, def?: Vec3, min?: number, max?: number): Vec3;
  quatNorm(q: unknown, def?: Quat): Quat;
  colorToRGB(c: unknown, def?: RGB): RGB;
  v3: {
    add(a: Vec3, b: Vec3): Vec3; sub(a: Vec3, b: Vec3): Vec3;
    scale(a: Vec3, s: number): Vec3; dot(a: Vec3, b: Vec3): number;
    cross(a: Vec3, b: Vec3): number; len(a: Vec3): number;
    norm(a: Vec3): Vec3; lerp(a: Vec3, b: Vec3, t: number): Vec3;
    dist(a: Vec3, b: Vec3): number;
  };
  m4: {
    identity(o: Float32Array): Float32Array;
    mul(o: Float32Array, a: Float32Array, b: Float32Array): Float32Array;
    fromTRS(o: Float32Array, t: Vec3, r: Quat, s: Vec3): Float32Array;
    perspective(o: Float32Array, fovY: number, aspect: number, near: number, far: number): Float32Array;
    ortho(o: Float32Array, l: number, r: number, b: number, t: number, n: number, f: number): Float32Array;
    lookAt(o: Float32Array, eye: Vec3, center: Vec3, up: Vec3): Float32Array;
    invert(o: Float32Array, a: Float32Array): Float32Array;
    transformPoint(m: Float32Array, p: Vec3): Vec3;
    transformDir(m: Float32Array, p: Vec3): Vec3;
  };
  frustumPlanes(vp: Float32Array): number[][];
  aabbInFrustum(planes: number[][], lo: Vec3, hi: Vec3): boolean;
  rayAABB(o: Vec3, d: Vec3, lo: Vec3, hi: Vec3): number | null;
};

export declare const quat: {
  identity(): Quat;
  fromAxisAngle(axis: Vec3, rad: number): Quat;
  fromEulerDeg(e: Vec3): Quat;
  toEulerDeg(q: Quat): Vec3;
  mul(a: Quat, b: Quat): Quat;
  slerp(a: Quat, b: Quat, t: number): Quat;
};

export declare const geo: {
  cube(w?: number, h?: number, d?: number): GeometryData;
  plane(w?: number, d?: number, seg?: number): GeometryData;
  uvSphere(r?: number, seg?: number, rings?: number): GeometryData;
  icosphere(r?: number, sub?: number): GeometryData;
  cylinder(r?: number, h?: number, seg?: number, top?: boolean): GeometryData;
  cone(r?: number, h?: number, seg?: number): GeometryData;
  torus(R?: number, r?: number, seg?: number, tube?: number): GeometryData;
  torusKnot(R?: number, r?: number, seg?: number, tube?: number, p?: number, q?: number): GeometryData;
  capsule(r?: number, h?: number, seg?: number, capRings?: number): GeometryData;
  decimate(g: GeometryData, segments?: number): GeometryData | null;
  buildLods(g: GeometryData, levels?: number): GeometryData[];
  pickLod(g: GeometryData, worldRadius: number, distance: number, maxScreenRatio?: number): GeometryData | null;
  mergeGeos(list: GeometryData[]): GeometryData;
  transformGeo(g: GeometryData, m: Float32Array): GeometryData;
  edgesFromIndices(indices: Uint16Array | Uint32Array): Uint32Array;
  GENERATORS: Record<string, () => GeometryData>;
};
export declare const GENERATORS: Record<string, () => GeometryData>;
export declare function withFlatNormals(g: GeometryData): GeometryData;
export declare const DEMOS: string[];
export declare function buildDemo(engine: Engine, name: string): void;

// ------------------------------------------- Three.js-shaped compat layer
export declare class Vector3 {
  x: number; y: number; z: number;
  constructor(x?: number, y?: number, z?: number);
  set(x: number, y: number, z: number): this;
  copy(v: Vector3): this;
  clone(): Vector3;
  add(v: Vector3): this;
  sub(v: Vector3): this;
  multiplyScalar(s: number): this;
  length(): number;
  normalize(): this;
  toArray(): Vec3;
}
export declare class Color {
  r: number; g: number; b: number;
  constructor(c?: string | number | RGB);
  set(c: string | number | RGB): this;
  toArray(): RGB;
}
export declare class Camera {
  fov: number; aspect: number; near: number; far: number;
  pos: Vector3; target: Vector3;
  view: Float32Array; proj: Float32Array;
  constructor(fov?: number, aspect?: number, near?: number, far?: number);
  updateProjectionMatrix(): void;
  lookAt(pos?: Vector3, target?: Vector3): this;
}
export declare class PerspectiveCamera extends Camera {}
export declare class OrthographicCamera extends Camera {}
export declare class Mesh extends Entity {
  constructor(geometry?: GeometryData, mat?: Material, opts?: EntityOptions);
}
export declare class Group extends Entity {
  add(child: Entity): Entity;
}
export declare class PointLight extends Entity {}
export declare class SpotLight extends Entity {}
export declare class AmbientLight extends Entity {}
export declare class DirectionalLight extends Entity {}
export declare class HemisphereLight extends Entity {}
export declare class Fog {
  color: RGB; density: number;
  constructor(color?: string | number | RGB, density?: number);
}
export declare class Clock {
  getDelta(): number;
  getElapsedTime(): number;
}
export declare function BoxGeometry(w?: number, h?: number, d?: number): GeometryData;
export declare function CubeGeometry(w?: number, h?: number, d?: number): GeometryData;
export declare function SphereGeometry(r?: number, seg?: number, rings?: number): GeometryData;
export declare function PlaneGeometry(w?: number, h?: number, seg?: number): GeometryData;
export declare function CylinderGeometry(r?: number, h?: number, seg?: number): GeometryData;
export declare function ConeGeometry(r?: number, h?: number, seg?: number): GeometryData;
export declare function TorusGeometry(R?: number, r?: number): GeometryData;
export declare function TorusKnotGeometry(R?: number, r?: number): GeometryData;
export declare function IcosahedronGeometry(r?: number, sub?: number): GeometryData;
export declare function IcosphereGeometry(r?: number, sub?: number): GeometryData;


// ------------------------------------------------- v2.1 creative tools
export interface ModifierDescriptor { type: string; enabled?: boolean; [key: string]: unknown }
export declare const Modifiers: Record<string, (geo: GeometryData, opts?: Record<string, unknown>) => GeometryData> & {
  apply(geo: GeometryData, stack: Array<ModifierDescriptor | [string, Record<string, unknown>] | string>): GeometryData;
};
export declare function applyModifiers(geo: GeometryData, stack: unknown[]): GeometryData;
export declare const modifiers: Record<string, (opts?: Record<string, unknown>) => ModifierDescriptor>;
export declare class ModifierStack {
  constructor(target: Entity | GeometryData);
  stack: ModifierDescriptor[];
  add(d: ModifierDescriptor): this;
  setEnabled(type: string, enabled?: boolean): this;
  apply(): GeometryData;
}
export declare function createRNG(seed?: number | string): (() => number) & {
  range(min?: number, max?: number): number;
  int(min?: number, max?: number): number;
  pick<T>(arr: T[]): T | undefined;
  sign(): -1 | 1;
  bool(p?: number): boolean;
};
export declare const seededRandom: typeof createRNG;
export declare function scatterOnSurface(geo: GeometryData, opts?: Record<string, unknown>): Array<{ position: Vec3; normal: Vec3; uv: [number, number] }>;
export interface ScatterPoint { position: Vec3; normal: Vec3; uv: [number, number] }
export interface InstanceTransform { position: Vec3; rotation: Quat; scale: Vec3 }
export declare function scatterInVolume(opts?: Record<string, unknown>): ScatterPoint[];
export declare const scatterInBox: typeof scatterInVolume;
export declare function instanceTransforms(points: unknown[], opts?: Record<string, unknown>): InstanceTransform[];
export declare function radialArray(opts?: Record<string, unknown>): InstanceTransform[];
export declare function gridArray(opts?: Record<string, unknown>): InstanceTransform[];
export declare function mergeGeometries(list: GeometryData[]): GeometryData;
export declare function transformGeometry(geo: GeometryData, opts?: Record<string, unknown>): GeometryData;
export declare const Procedural: Record<string, Function>;
export declare function scatter(opts?: Record<string, unknown>): InstanceTransform[];
export declare function createInstances(opts?: Record<string, unknown>): Entity;
export declare function principled(opts?: MaterialOptions): Material;
export declare function principledMaterial(opts?: Record<string, unknown>): Material;
export declare function noiseTexture(opts?: Record<string, unknown>): Record<string, unknown>;
export declare function voronoiTexture(opts?: Record<string, unknown>): Record<string, unknown>;
export declare function colorRamp(opts?: Record<string, unknown>): Record<string, unknown>;
export declare function normalizeProcedural(spec: unknown, baseColor?: RGB): Record<string, unknown> | null;
export declare function materialUsesExtended(mat: Material): boolean;
export declare const PROC_TYPES: Record<string, number>;
export declare class Collection {
  constructor(name?: string);
  name: string; visible: boolean;
  add(entity: Entity): Entity;
  remove(entity: Entity): boolean;
  entities(): Entity[];
  setVisible(v: boolean): this; show(): this; hide(): this;
}
export declare class SceneCollection {
  name: string; visible: boolean;
  add(entityOrId: Entity | number | string): Entity | null;
  remove(entityOrId: Entity | number | string): boolean;
  entities(): Entity[];
  setVisible(v: boolean): this;
  [key: string]: unknown;
}
export declare const Constraints: Record<string, unknown>;
export declare const constraints: Record<string, (opts?: Record<string, unknown>) => Record<string, unknown>>;
export declare const CONSTRAINT_TYPES: readonly string[];
export declare class KeyframeTrack {
  constructor(opts?: Record<string, unknown>);
  keys: Array<[number, number | number[]]>;
  enabled: boolean;
  sample(t: number): number | number[] | undefined;
  apply(t: number, scene?: Scene | null): boolean;
  [key: string]: unknown;
}
export declare class Driver {
  constructor(opts?: Record<string, unknown>);
  enabled: boolean;
  readSource(scene?: Scene | null): unknown;
  evaluate(scene?: Scene | null): boolean;
  [key: string]: unknown;
}
export declare function updateConstraints(scene: Scene, dt?: number): Scene;
export declare const POST_KEYS: readonly string[];
export declare function shapesOverlap(a: unknown, b: unknown): unknown;
export declare function setBoxActive(rig: Rig, name: string, active: boolean): unknown;
export declare function setHitboxActive(rig: Rig, name: string | Hitbox, active: boolean): Hitbox | null;
export declare function sphereHit(
  a: { position: Vec3; radius: number }, b: { position: Vec3; radius: number },
): boolean;
export declare function canCollide(a: Body, b: Body): boolean;
export declare const HUMANOID_BONES: readonly string[];
export declare function normalizeSkinWeights(
  skinIndices: ArrayLike<number> | number[][],
  skinWeights: ArrayLike<number> | number[][],
  boneCount?: number,
): {
  indices: Uint16Array | Uint32Array; weights: Float32Array;
  warnings: number; warningCount: number; messages: string[];
};
export declare class ImpactFX {
  constructor(opts?: { hitStopScale?: number });
  hitStopScale: number;
  [key: string]: unknown;
}

export declare const FOUR: typeof import('./four.js');
export default create;
`;

writeFileSync(`${outdir}/four.d.ts`, DTS);
console.log(`four.d.ts  ${(DTS.length / 1024).toFixed(1)} kB`);

const WEBGPU_DTS = `import type { CameraState, RenderState, RendererStats, Scene } from './four.js';

export interface WebGPUEnvironment {
  gpu?: {
    requestAdapter?: (...args: any[]) => Promise<unknown>;
    getPreferredCanvasFormat?: () => string;
  };
}

export declare function resolveBackend(
  opts?: { backend?: 'auto' | 'webgpu' | 'webgl2' },
  env?: WebGPUEnvironment | null,
): 'webgpu' | 'webgl2' | 'none';

export declare class WebGPURenderer {
  private constructor();
  static isSupported(env?: WebGPUEnvironment | null): boolean;
  static create(
    canvas: HTMLCanvasElement,
    opts?: Record<string, unknown>,
    env?: WebGPUEnvironment | null,
  ): Promise<WebGPURenderer>;
  readonly canvas: HTMLCanvasElement;
  readonly backend: 'webgpu';
  readonly stats: RendererStats;
  readonly adapterName: string;
  render(scene: Scene, camera: CameraState, state?: RenderState): void;
  dispose(): void;
}
`;
writeFileSync(`${outdir}/four.webgpu.d.ts`, WEBGPU_DTS);
console.log(`four.webgpu.d.ts  ${(WEBGPU_DTS.length / 1024).toFixed(1)} kB`);

// Core declarations: re-export only what four.core.js actually ships, so
// importing an excluded name (SceneEditor, Rig, loadGLB, ...) from
// 'four.js/core' is a compile error instead of a runtime stub throw.
// Every name is validated against the main DTS above to catch drift.
const CORE_VALUE_EXPORTS = [
  'VERSION', 'RENDER_MODES', 'create', 'createScene', 'Engine', 'PRESETS',
  'POST_KEYS', 'detectGPU', 'Renderer', 'Scene', 'Entity', 'makeEntity',
  'SceneCollection', 'Collection', 'Constraints', 'constraints',
  'CONSTRAINT_TYPES', 'KeyframeTrack', 'Driver', 'updateConstraints',
  'Material', 'material', 'MAT', 'Texture', 'fallbackTexture', 'principled',
  'principledMaterial', 'noiseTexture', 'voronoiTexture', 'colorRamp',
  'normalizeProcedural', 'materialUsesExtended', 'PROC_TYPES',
  'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial',
  'PhysicsWorld', 'Body', 'RigidBody', 'Physics', 'CharacterController',
  'canCollide', 'Modifiers', 'modifiers', 'ModifierStack', 'applyModifiers',
  'Procedural', 'createRNG', 'seededRandom', 'scatter', 'createInstances',
  'scatterOnSurface', 'scatterInVolume', 'scatterInBox', 'instanceTransforms',
  'radialArray', 'gridArray', 'mergeGeometries', 'transformGeometry',
  'ParticleSystem', 'AudioEngine', 'HUD',
  'loadWasmCore', 'createCoreFromBytes', 'createJsCore', 'FourCore',
  'WasmBuffer', 'jsKernels', 'DEFAULT_THRESHOLDS', 'WASM_ABI_VERSION',
  'math', 'quat', 'geo', 'GENERATORS', 'withFlatNormals',
  'Vector3', 'Color', 'Camera', 'PerspectiveCamera', 'OrthographicCamera',
  'Mesh', 'Group', 'PointLight', 'SpotLight', 'AmbientLight',
  'DirectionalLight', 'HemisphereLight', 'Fog', 'Clock', 'BoxGeometry',
  'CubeGeometry', 'SphereGeometry', 'PlaneGeometry', 'CylinderGeometry',
  'ConeGeometry', 'TorusGeometry', 'TorusKnotGeometry', 'IcosahedronGeometry',
  'IcosphereGeometry',
];
const CORE_TYPE_EXPORTS = [
  'Vec3', 'Quat', 'RGB', 'Quality', 'RenderMode', 'ProceduralOptions',
  'MaterialOptions', 'GeometryData', 'LightOptions', 'PhysicsOptions',
  'EntityOptions', 'RendererStats', 'RenderState', 'CameraState',
  'EngineOptions', 'EngineStats', 'CharacterControllerOptions',
  'ParticleBurstOptions', 'ParticleTrailOptions', 'ModifierDescriptor',
  'ScatterPoint', 'InstanceTransform',
];
for (const name of [...CORE_VALUE_EXPORTS, ...CORE_TYPE_EXPORTS]) {
  if (!new RegExp(`\\b${name}\\b`).test(DTS)) {
    throw new Error(`build: core export "${name}" missing from four.d.ts template`);
  }
}
const CORE_DTS = `// Four.js v2.0.0 core — TypeScript definitions for 'four.js/core'.
// Lean entry: demos, editor, glTF, animation, combat, fighter and rig are
// excluded (import those from 'four.js'); no globals are installed.
export { ${CORE_VALUE_EXPORTS.join(', ')} } from './four.js';
export type { ${CORE_TYPE_EXPORTS.join(', ')} } from './four.js';
export declare const FOUR: typeof import('./four.core.js');
export { default } from './four.js';
`;
writeFileSync(`${outdir}/four.core.d.ts`, CORE_DTS);
console.log(`four.core.d.ts  ${(CORE_DTS.length / 1024).toFixed(1)} kB`);
