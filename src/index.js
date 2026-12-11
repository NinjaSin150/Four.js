// Four.js — public entry point.
//   import * as FOUR from '@ninjasin150/four.js'      (npm / CDN)
//   import { create } from '@ninjasin150/four.js'
//   <script src="https://unpkg.com/@ninjasin150/four.js/dist/four.global.js"></script>  -> window.FOUR
// One import, zero dependencies: PBR + Lumen-style GI + Nanite-style LOD +
// ACES + SSR/SSAO/bloom/volumetric fog + physics + particles + audio + HUD.

import { Engine, PRESETS, detectGPU } from './engine.js';
import { Renderer } from './renderer.js';
import { Scene, Entity, makeEntity } from './scene.js';
import { Material, material, MAT, Texture, fallbackTexture } from './materials.js';
import { PhysicsWorld, Body, RigidBody } from './physics.js';
import { ParticleSystem } from './particles.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';
import { guardNamespace, installGlobals } from './guardrails.js';
import * as math from './math.js';
import { quat } from './math.js';
import * as geo from './geometry.js';
import { buildDemo, DEMOS } from './demos.js';
import { GENERATORS } from './geometry.js';
import { InputManager, BTN } from './input.js';
import { Signal, Node, Component, updateTree, createRoot } from './graph.js';
import { cinematicDefaults, CINEMATIC_LOOKS } from './cinematic.js';
import { NetSession, LoopbackTransport, BroadcastChannelTransport, WebSocketTransport, ManualTransport, encodePlayerState, decodePlayerState, interpolateSnapshots, PLAYER_COLORS as NET_COLORS } from './net.js';
import { CoOpGame, PlayerRig } from './coop.js';
import { WasmCore, loadWasmCore, wasmStatus } from './wasm.js';
import { setWasmPhysicsCore, getWasmPhysicsCore } from './physics.js';
import { WebGPURenderer, resolveBackend } from './webgpu.js';
import { importThreeScene, fromThree, syncThreeScene, convertThreeGeometry, convertThreeMaterial } from './three-import.js';
import { createThreeShim } from './three-shim.js';

export const VERSION = '1.3.0';

// Fire-and-forget: bring the Wasm speed core online and route the physics
// integration hot path through it (bit-identical to the JS path; silent no-op
// if the binary is missing or fails its self-test).
loadWasmCore({ silent: true }).then((core) => { if (core) setWasmPhysicsCore(core); }).catch(() => { });

/** Boot a full engine on a canvas or selector. opts: quality, demo, hud, adaptive. */
export function create(target, opts = {}) {
  const engine = new Engine(target, opts);
  if (opts.demo && opts.demo !== 'none') {
    try { buildDemo(engine, opts.demo); }
    catch (err) { console.warn(`Four.js: demo "${opts.demo}" failed to build — ${err?.message || err}`); }
  }
  return engine;
}

/** Headless scene graph — no canvas required. Build and inspect scenes in Node. */
export function createScene() {
  const s = new Scene();
  s.particleSystems = [];
  s.addPrimitive = (name, props = {}) => {
    const g = geo.GENERATORS[name]?.() || geo.GENERATORS.Cube();
    return s.add({ name: s.uniqueName(name), geoName: name, mesh: { geo: g, material: material(MAT.standard()) }, ...props });
  };
  return s;
}

// ---------- Three.js-shaped compatibility classes ----------
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = num(x); this.y = num(y); this.z = num(z); }
  set(x, y, z) { this.x = num(x); this.y = num(y); this.z = num(z); return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
  toArray() { return [this.x, this.y, this.z]; }
}
export class Color {
  constructor(c = 0xffffff) { const rgb = math.colorToRGB(c, [1, 1, 1]); this.r = rgb[0]; this.g = rgb[1]; this.b = rgb[2]; }
  set(c) { const rgb = math.colorToRGB(c, [this.r, this.g, this.b]); this.r = rgb[0]; this.g = rgb[1]; this.b = rgb[2]; return this; }
  toArray() { return [this.r, this.g, this.b]; }
}
export class Camera {
  constructor(fov = 55, aspect = 1, near = 0.1, far = 800) {
    this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
    this.pos = new Vector3(0, 2, 10);
    this.target = new Vector3(0, 0, 0);
    this.view = new Float32Array(16);
    this.proj = new Float32Array(16);
    this.updateProjectionMatrix();
    this.lookAt(this.pos, this.target);
  }
  updateProjectionMatrix() {
    math.m4.perspective(this.proj, (this.fov * Math.PI) / 180, this.aspect || 1, this.near, this.far);
  }
  lookAt(pos, target) {
    if (pos) this.pos.copy(pos);
    if (target) this.target.copy(target);
    math.m4.lookAt(this.view, this.pos.toArray(), this.target.toArray(), [0, 1, 0]);
    return this;
  }
}
export class PerspectiveCamera extends Camera {}
export class OrthographicCamera extends Camera {}
export class Mesh extends Entity {
  constructor(geometry, mat, opts = {}) {
    super({ geometry, material: mat || material(), ...opts });
  }
}
export class Group extends Entity {
  constructor(opts = {}) { super(opts); }
  add(child) { child.parent = this.id; return child; }
}
class LightBase extends Entity {
  constructor(type, color = 0xffffff, intensity = 1, opts = {}) {
    super({ light: { type, color, intensity, ...opts }, position: opts.position });
  }
}
export class PointLight extends LightBase { constructor(color, intensity, range) { super('point', color, intensity, { range }); } }
export class SpotLight extends LightBase { constructor(color, intensity, range) { super('spot', color, intensity, { range }); } }
export class AmbientLight extends LightBase { constructor(color, intensity) { super('ambient', color, intensity); } }
export class DirectionalLight extends LightBase { constructor(color, intensity) { super('sun', color, intensity); } }
export class HemisphereLight extends LightBase { constructor(color, intensity) { super('hemisphere', color, intensity); } }
export class Fog {
  constructor(color = 0x8899aa, density = 0.01) {
    const rgb = math.colorToRGB(color, [0.5, 0.55, 0.6]);
    this.color = rgb; this.density = math.num(density, 0.01, 0, 1);
  }
}
export class Clock {
  constructor() { this.t = 0; this.last = 0; }
  getDelta() { const now = performance.now() / 1000; const d = Math.max(0, now - this.last); this.last = now; this.t += d; return Math.min(d, 0.1); }
  getElapsedTime() { return this.t; }
}
export class Animator {
  constructor() { this.clips = new Map(); this.current = null; }
  add(name, fn) { this.clips.set(name, fn); return this; }
  play(name) { this.current = this.clips.get(name) || null; return this; }
  update(dt, entity) { if (this.current) this.current(entity, dt); return this; }
}

// Three.js geometry names -> procedural generators
export const BoxGeometry = (w = 1, h = 1, d = 1) => geo.cube(w, h, d);
export const CubeGeometry = BoxGeometry;
export const SphereGeometry = (r = 0.5, seg = 24, rings = 16) => geo.uvSphere(r, seg, rings);
export const PlaneGeometry = (w = 1, h = 1, s = 1) => geo.plane(w, h, s);
export const CylinderGeometry = (r = 0.5, h = 1, seg = 24) => geo.cylinder(r, h, seg);
export const ConeGeometry = (r = 0.5, h = 1, seg = 24) => geo.cone(r, h, seg);
export const TorusGeometry = (R = 0.5, r = 0.18) => geo.torus(R, r);
export const TorusKnotGeometry = (R = 0.42, r = 0.13) => geo.torusKnot(R, r);
export const IcosahedronGeometry = (r = 0.5, sub = 2) => geo.icosphere(r, sub);
export const IcosphereGeometry = IcosahedronGeometry;

export {
  Engine, PRESETS, detectGPU, Renderer, Scene, Entity, makeEntity,
  Material, material, MAT, Texture, fallbackTexture,
  PhysicsWorld, Body, RigidBody, ParticleSystem, AudioEngine, HUD,
  math, geo, quat, DEMOS, GENERATORS, buildDemo,
  InputManager, BTN,
  NetSession, LoopbackTransport, BroadcastChannelTransport, WebSocketTransport, ManualTransport,
  encodePlayerState, decodePlayerState, interpolateSnapshots,
  CoOpGame, PlayerRig,
  Signal, Node, Component, updateTree, createRoot, cinematicDefaults, CINEMATIC_LOOKS,
  // v1.3.0 — Wasm speed core, WebGPU backend, Three.js migration
  WasmCore, loadWasmCore, wasmStatus, setWasmPhysicsCore, getWasmPhysicsCore,
  WebGPURenderer, resolveBackend,
  importThreeScene, fromThree, syncThreeScene, convertThreeGeometry, convertThreeMaterial,
  createThreeShim,
};

const BASE = {
  VERSION, create, createScene, DEMOS, buildDemo,
  Engine, PRESETS, detectGPU, Renderer, Scene, Entity, makeEntity,
  Material, material, MAT, Texture, fallbackTexture,
  PhysicsWorld, Body, RigidBody, ParticleSystem, AudioEngine, HUD,
  math, geo, quat, GENERATORS,
  Vector3, Color, Camera, PerspectiveCamera, OrthographicCamera,
  InputManager, BTN, NetSession, LoopbackTransport, BroadcastChannelTransport,
  WebSocketTransport, ManualTransport, encodePlayerState, decodePlayerState, interpolateSnapshots,
  CoOpGame, PlayerRig,
  PLAYER_COLORS: NET_COLORS,
  Signal, Node, Component, updateTree, createRoot, cinematicDefaults, CINEMATIC_LOOKS,
  WasmCore, loadWasmCore, wasmStatus, setWasmPhysicsCore, getWasmPhysicsCore,
  WebGPURenderer, resolveBackend,
  importThreeScene, fromThree, syncThreeScene, convertThreeGeometry, convertThreeMaterial,
  createThreeShim,
  Mesh, Group, PointLight, SpotLight, AmbientLight, DirectionalLight, HemisphereLight,
  Fog, Clock, Animator,
  BoxGeometry, CubeGeometry, SphereGeometry, PlaneGeometry, CylinderGeometry,
  ConeGeometry, TorusGeometry, TorusKnotGeometry, IcosahedronGeometry, IcosphereGeometry,
  // three.js names that map to the same class
  MeshStandardMaterial: Material, MeshPhysicalMaterial: Material, MeshBasicMaterial: Material,
};

/** Guarded namespace: unknown Three.js names and typos are auto-mapped with a tip. */
export const FOUR = guardNamespace(BASE);

installGlobals(FOUR);

export default create;
