// Four.js v1.1.0 — TypeScript definitions
// Zero-dependency WebGL2 game engine: PBR + GI + LOD + ACES + post FX + physics.

export const VERSION: '1.1.0';

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export type RGB = [number, number, number];
export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface MaterialOptions {
  color?: RGB | string | number;
  metallic?: number;
  roughness?: number;
  emissive?: RGB | string | number;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  flat?: boolean;
  unlit?: boolean;
  side?: 'front' | 'double';
  tex?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  normalMap?: Texture | HTMLImageElement | HTMLCanvasElement | string;
  normalScale?: number;
  castShadow?: boolean;
  name?: string;
}

export declare class Material {
  color: RGB;
  metallic: number;
  roughness: number;
  emissive: RGB;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  flat: boolean;
  unlit: boolean;
  side: 'front' | 'double';
  tex: Texture | null;
  normalMap: Texture | null;
  normalScale: number;
  texEnabled: boolean;
  castShadow: boolean;
  name: string;
  constructor(props?: MaterialOptions);
  set(props: MaterialOptions): this;
  clone(): Material;
  dispose(): void;
}

export declare function material(props?: MaterialOptions): Material;

export declare class Texture {
  constructor(src?: string | HTMLImageElement | HTMLCanvasElement, opts?: { wrap?: 'repeat' | 'clamp'; filter?: 'linear' | 'nearest' });
  ready: boolean;
  image: HTMLImageElement | HTMLCanvasElement | null;
  dispose(): void;
}

export declare const MAT: {
  standard(o?: MaterialOptions): Material;
  metal(o?: MaterialOptions): Material;
  plastic(o?: MaterialOptions): Material;
  glass(o?: MaterialOptions): Material;
  neon(o?: MaterialOptions): Material;
  floor(o?: MaterialOptions): Material;
  sand(o?: MaterialOptions): Material;
  rock(o?: MaterialOptions): Material;
};

export interface GeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array | Uint32Array;
  aabb: [Vec3, Vec3];
  lods?: GeometryData[] | null;
  _id?: number;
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
  material?: Material;
  light?: LightOptions;
  physics?: PhysicsOptions;
  userData?: Record<string, unknown>;
}

export interface LightOptions {
  type: 'sun' | 'point' | 'spot' | 'ambient' | 'hemisphere';
  color?: RGB | string | number;
  intensity?: number;
  range?: number;
  direction?: Vec3;
  castShadow?: boolean;
}

export interface PhysicsOptions {
  dynamic?: boolean;
  shape?: 'sphere' | 'box';
  radius?: number;
  half?: Vec3;
  mass?: number;
  restitution?: number;
  friction?: number;
  vel?: Vec3;
  isTrigger?: boolean;
  onCollide?: (other: Body, impulse: number) => void;
  onTriggerEnter?: (other: Body, trigger: Body) => void;
  onTriggerExit?: (other: Body, trigger: Body) => void;
}

export declare class Entity {
  id: number;
  name: string;
  parent: number | null;
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
  visible: boolean;
  mesh: { geo: GeometryData; material: Material } | null;
  light: Required<LightOptions> | null;
  physics: PhysicsOptions | null;
  userData: Record<string, unknown>;
  onDispose: Array<() => void>;
  world: Float32Array;
  local: Float32Array;
  constructor(props?: EntityOptions);
  dispose(): void;
}

export declare class Scene {
  entities: Map<number, Entity>;
  roots: number[];
  sky: { top: RGB; bottom: RGB; sun: RGB; sunIntensity: number; stars: number; sunDir?: Vec3 };
  fog: { density: number; color: RGB };
  background: RGB;
  particleSystems: ParticleSystem[];
  _gi: { probes: Array<{ pos: Vec3; color: RGB; radius: number }>; version: number };
  add(props: EntityOptions | Entity): Entity;
  remove(idOrEntity: number | Entity): boolean;
  clear(): void;
  find(name: string): Entity | null;
  childrenOf(id: number): Entity[];
  touch(e: Entity): void;
  evaluate(): void;
  worldAABB(e: Entity): [Vec3, Vec3] | null;
  buildGI(): Array<{ pos: Vec3; color: RGB; radius: number }>;
  uniqueName(base: string): string;
}

export declare function makeEntity(props?: EntityOptions): Entity;

export interface RendererStats {
  drawCalls: number;
  tris: number;
  instances: number;
  particles: number;
  lods: number;
  culled: number;
}

export declare class Renderer {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  stats: RendererStats;
  shaderFailures: Array<{ name: string; error: string }>;
  lost: boolean;
  noGL: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  constructor(canvas: HTMLCanvasElement, opts?: Record<string, unknown>);
  render(scene: Scene, camera: Camera, state?: RenderState): void;
  releaseGeo(geo: GeometryData): void;
  releaseTexture(tex: Texture): void;
  dispose(): void;
}

export interface RenderState {
  shadows?: boolean;
  shadowSize?: number;
  bloom?: boolean;
  bloomStrength?: number;
  bloomThreshold?: number;
  ssao?: boolean;
  ssaoStrength?: number;
  ssaoRadius?: number;
  ssr?: boolean;
  ssrStrength?: number;
  volumetric?: boolean;
  volumetricStrength?: number;
  fxaa?: boolean;
  gi?: boolean;
  giEvery?: number;
  giStrength?: number;
  exposure?: number;
  vignette?: number;
  grain?: number;
  chromatic?: number;
  resolutionScale?: number;
  time?: number;
  lines?: Float32Array | null;
  culling?: boolean;
  batching?: boolean;
  lod?: boolean;
  fogScale?: number;
  sky?: boolean;
}

export interface Camera {
  target: Vec3;
  dist: number;
  yaw: number;
  pitch: number;
  fov: number;
  near: number;
  far: number;
  pos: Vec3;
  lookAt: Vec3 | null;
  view: Float32Array;
  proj: Float32Array;
}

export interface EngineOptions {
  quality?: Quality;
  demo?: string;
  hud?: boolean;
  adaptive?: boolean;
  controls?: boolean;
  autoStart?: boolean;
  target?: Vec3;
  dist?: number;
  yaw?: number;
  pitch?: number;
  fov?: number;
  maxParticles?: number;
  title?: string;
  fixedStep?: number;
}

export interface EngineStats {
  fps: number;
  tris: number;
  drawCalls: number;
  instances: number;
  particles: number;
  lods: number;
  resolutionScale: number;
  quality: Quality;
  gpu: string;
}

export declare class Engine {
  canvas: HTMLCanvasElement;
  scene: Scene;
  renderer: Renderer;
  world: PhysicsWorld;
  camera: Camera;
  particles: ParticleSystem;
  audio: AudioEngine;
  hud: HUD | null;
  gpu: { name: string; cores: number; mobile: boolean; software: boolean; integrated: boolean; tier: Quality };
  quality: Quality;
  adaptive: boolean;
  fixedHz: number;
  readonly time: number;
  constructor(canvas: HTMLCanvasElement | string, opts?: EngineOptions);
  start(): this;
  stop(): this;
  onFrame(fn: (dt: number, time: number, engine: Engine) => void): () => void;
  setQuality(q: Quality): this;
  setAdaptive(v: boolean): this;
  setCamera(opts: { pos?: Vec3; lookAt?: Vec3; target?: Vec3; fov?: number; dist?: number; yaw?: number; pitch?: number }): this;
  orbit(dx: number, dy: number): void;
  zoom(d: number): void;
  updateCamera(): void;
  resize(): { w: number; h: number };
  spawn(opts: EntityOptions & { geoName?: string; ownGeo?: boolean; lod?: boolean; lodLevels?: number }): Entity;
  addLight(type: LightOptions['type'], opts?: LightOptions & { position?: Vec3; name?: string }): Entity;
  attachBody(entity: Entity, opts?: PhysicsOptions): Body | null;
  remove(idOrEntity: number | Entity): boolean;
  clear(): void;
  burst(pos: Vec3, opts?: ParticleBurstOptions): void;
  trail(pos: Vec3, opts?: ParticleTrailOptions): void;
  capture(type?: string): string | null;
  dispose(): void;
  readonly stats: EngineStats;
}

export declare function create(target: HTMLCanvasElement | string, opts?: EngineOptions): Engine;
export declare function createScene(): Scene;
export declare function detectGPU(gl: WebGL2RenderingContext | WebGLRenderingContext): Engine['gpu'];

export declare const PRESETS: Record<Quality, Required<RenderState> & { dprCap: number }>;

export declare class Body {
  id: number;
  shape: 'sphere' | 'box';
  radius: number;
  half: Vec3;
  pos: Vec3;
  vel: Vec3;
  angVel: Vec3;
  quat: Quat;
  dynamic: boolean;
  mass: number;
  invMass: number;
  restitution: number;
  friction: number;
  isTrigger: boolean;
  sleeping: boolean;
  entity: Entity | null;
  onCollide?: (other: Body, impulse: number) => void;
  onTriggerEnter?: (other: Body, trigger: Body) => void;
  onTriggerExit?: (other: Body, trigger: Body) => void;
  constructor(opts?: PhysicsOptions & { pos?: Vec3; quat?: Quat });
  applyImpulse(impulse: Vec3): void;
  contains(p: Vec3): boolean;
  readonly aabb: [Vec3, Vec3];
}

export declare class PhysicsWorld {
  gravity: Vec3;
  bodies: Body[];
  events: Array<{ type: 'collide' | 'trigger'; a: Body; b: Body; impulse?: number }>;
  constructor(opts?: { gravity?: Vec3; iterations?: number; cellSize?: number; allowSleep?: boolean });
  add(opts: PhysicsOptions | Body): Body;
  remove(body: Body): void;
  clear(): void;
  step(dt: number): void;
  raycast(origin: Vec3, dir: Vec3, maxDist?: number): { body: Body; point: Vec3; distance: number } | null;
}

export { Body as RigidBody };

export interface ParticleBurstOptions {
  count?: number;
  speed?: number;
  spread?: number;
  color?: [number, number, number, number];
  size?: number;
  sizeEnd?: number;
  life?: number;
  gravity?: number;
  drag?: number;
}

export interface ParticleTrailOptions {
  rate?: number;
  dt?: number;
  jitter?: number;
  spread?: number;
  vel?: Vec3;
  color?: [number, number, number, number];
  size?: number;
  sizeEnd?: number;
  life?: number;
  gravity?: number;
  drag?: number;
}

export declare class ParticleSystem {
  max: number;
  alive: number;
  count: number;
  blend: 'additive' | 'alpha';
  constructor(opts?: { max?: number; blend?: 'additive' | 'alpha' });
  emit(p?: { pos?: Vec3; vel?: Vec3; color?: [number, number, number, number]; size?: number; sizeEnd?: number; life?: number; gravity?: number; drag?: number }): number;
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

// Math
export declare const math: {
  clamp(v: number, a: number, b: number): number;
  lerp(a: number, b: number, t: number): number;
  smoothstep(a: number, b: number, x: number): number;
  num(v: unknown, def?: number, min?: number, max?: number): number;
  vec3(v: unknown, def?: Vec3, min?: number, max?: number): Vec3;
  quatNorm(q: unknown, def?: Quat): Quat;
  colorToRGB(c: unknown, def?: RGB): RGB;
  v3: {
    add(a: Vec3, b: Vec3): Vec3;
    sub(a: Vec3, b: Vec3): Vec3;
    scale(a: Vec3, s: number): Vec3;
    dot(a: Vec3, b: Vec3): number;
    cross(a: Vec3, b: Vec3): Vec3;
    len(a: Vec3): number;
    norm(a: Vec3): Vec3;
    lerp(a: Vec3, b: Vec3, t: number): Vec3;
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

export declare const DEMOS: string[];
export declare function buildDemo(engine: Engine, name: string): void;

// Three.js-shaped compatibility layer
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
export declare class Camera implements Camera {}
export declare class PerspectiveCamera extends Camera {}
export declare class OrthographicCamera extends Camera {}
export declare class Mesh extends Entity {
  constructor(geometry?: GeometryData, material?: Material, opts?: EntityOptions);
}
export declare class Group extends Entity {}
export declare class PointLight extends Entity {}
export declare class SpotLight extends Entity {}
export declare class AmbientLight extends Entity {}
export declare class DirectionalLight extends Entity {}
export declare class HemisphereLight extends Entity {}
export declare class Fog {
  color: RGB;
  density: number;
  constructor(color?: string | number | RGB, density?: number);
}
export declare class Clock {
  getDelta(): number;
  getElapsedTime(): number;
}
export declare class Animator {
  add(name: string, fn: (entity: Entity, dt: number) => void): this;
  play(name: string): this;
  update(dt: number, entity: Entity): this;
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


// ---------- v1.1.0: input, netcode, co-op ----------

export const BTN: { UP: number; DOWN: number; LEFT: number; RIGHT: number; ACTION: number; BOOST: number; EXTRA: number };

export interface InputSnapshot { s: number; x: number; y: number; b: number; }
export interface DecodedInput { seq: number; axis: [number, number]; buttons: number; down(name: string): boolean; }

export declare class InputManager {
  map: Record<string, string[]>;
  deadzone: number;
  padIndex: number;
  enabled: boolean;
  keys: Set<string>;
  pad: { present: boolean; id: string; axes: [number, number]; buttons: Set<string> };
  touch: { active: boolean; x: number; y: number; id: number | null };
  constructor(opts?: { map?: Record<string, string[]>; deadzone?: number; padIndex?: number; touchRadius?: number; preventDefault?: boolean });
  enable(): this;
  disable(): this;
  pollPads(): InputManager['pad'];
  endFrame(): void;
  down(action: string): boolean;
  pressed(action: string): boolean;
  axis(): [number, number];
  snapshot(seq?: number): InputSnapshot;
  press(code: string): void;
  release(code: string): void;
  dispose(): void;
  static decode(snap: InputSnapshot): DecodedInput;
}

export interface LoopbackOptions { latency?: number; loss?: number; seed?: number; }

export declare class LoopbackTransport {
  peer: LoopbackTransport | null;
  onData: ((msg: any) => void) | null;
  open: boolean;
  latency: number;
  loss: number;
  stats: { sent: number; recv: number; dropped: number };
  static pair(opts?: LoopbackOptions): [LoopbackTransport, LoopbackTransport];
  send(msg: any): void;
  flush(): void;
  close(): void;
}

export declare class BroadcastChannelTransport {
  supported: boolean;
  selfId: string;
  onData: ((msg: any) => void) | null;
  constructor(name?: string);
  send(msg: any): void;
  close(): void;
}

export declare class WebSocketTransport {
  onData: ((msg: any) => void) | null;
  constructor(url: string, opts?: { autoOpen?: boolean });
  send(msg: any): void;
  close(): void;
}

export declare class ManualTransport {
  onData: ((msg: any) => void) | null;
  open: boolean;
  receive(msg: any): void;
  send(msg: any): void;
  onSend(fn: (msg: any) => void): void;
  close(): void;
}

export type NetPlayer = {
  id: string;
  name: string;
  color: RGB;
  isHost: boolean;
  lastSeen: number;
  joinedAt: number;
};

export declare class NetSession {
  selfId: string;
  name: string;
  hostId: string;
  players: Map<string, NetPlayer>;
  inputRate: number;
  snapRate: number;
  rtt: number;
  latestSnapshot: { t: string; id: string; k: number; d: any } | null;
  stats: { msgsIn: number; msgsOut: number; bytesIn: number; bytesOut: number; snapIn: number; snapOut: number };
  constructor(opts: {
    transport: LoopbackTransport | BroadcastChannelTransport | WebSocketTransport | ManualTransport;
    id?: string; name?: string; host?: boolean;
    inputRate?: number; snapRate?: number; pingEvery?: number; timeout?: number;
    reliableResendMs?: number;
    onJoin?: (p: NetPlayer) => void; onLeave?: (p: NetPlayer, why: string) => void;
    onChat?: (m: { id: string; name: string; text: string }) => void;
    onSnapshot?: (snap: any) => void; onRoster?: (players: NetPlayer[]) => void;
    onHost?: (p: NetPlayer) => void; onStatus?: (text: string) => void;
    onInput?: (peerId: string, msg: InputSnapshot & { id: string }) => void;
  });
  readonly isHost: boolean;
  readonly host: NetPlayer | null;
  readonly playerCount: number;
  readonly color: RGB;
  start(): this;
  sendInput(snap: InputSnapshot): boolean;
  clientInput(peerId: string): (InputSnapshot & { id: string }) | null;
  broadcastSnapshot(tick: number, data: any): void;
  broadcastRoster(): void;
  chat(text: string): void;
  interpolated(delayMs?: number): any;
  tick(dt: number): void;
  leave(): void;
  close(): void;
}

export declare function encodePlayerState(id: string, pos: Vec3, yaw: number, flags?: number): [string, number, number, number, number, number];
export declare function decodePlayerState(entry: [string, number, number, number, number, number]): { id: string; pos: Vec3; yaw: number; flags: number };
export declare function interpolateSnapshots(a: any, b: any, f: number): any;
export declare const PLAYER_COLORS: RGB[];

export declare class PlayerRig {
  id: string;
  name: string;
  color: RGB;
  kind: 'local' | 'remote' | 'bot';
  pos: Vec3;
  yaw: number;
  anim: number;
  slot: number;
  entities: Entity[];
  input: InputManager | { axis(): [number, number]; down(a: string): boolean } | null;
  move(axes: [number, number], dt: number): void;
  respawn(): void;
  sync(bob?: boolean): void;
  encode(): [string, number, number, number, number, number];
  applyEncoded(entry: [string, number, number, number, number, number]): boolean;
  dispose(): void;
}

export declare class CoOpGame {
  engine: any;
  net: NetSession | null;
  players: PlayerRig[];
  crystals: { i: number; entity: Entity; pos: Vec3; alive: boolean; spin: number }[];
  score: number;
  best: number;
  combo: number;
  tickCount: number;
  time: number;
  chatLog: { name: string; text: string; at: number }[];
  constructor(engine: any, opts?: {
    players?: { name?: string; input?: InputManager | null; slot?: number }[];
    bots?: number; crystals?: number; net?: NetSession;
  });
  addLocalPlayer(p?: { name?: string; input?: InputManager | null; slot?: number; id?: string }): PlayerRig;
  addBot(name?: string): PlayerRig;
  addRemotePlayer(id: string, name?: string): PlayerRig;
  removePlayer(id: string): void;
  chat(text: string): void;
  update(dt: number): void;
  worldHash(): string;
  onPickup: ((p: { rig: PlayerRig; gain: number; combo: number; score: number }) => void) | null;
  onScore: ((score: number, combo: number) => void) | null;
  onPlayerJoin: ((rig: PlayerRig) => void) | null;
  onPlayerLeave: ((rig: PlayerRig) => void) | null;
  onChat: ((m: { name: string; text: string }) => void) | null;
}

export declare const FOUR: typeof import('./four.js');
export default create;
