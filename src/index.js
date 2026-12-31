// Four.js — public entry point.
//   import * as FOUR from 'four.js'      (npm / CDN)
//   import { create } from 'four.js'
//   <script src="https://unpkg.com/four.js/dist/four.global.js"></script>  -> window.FOUR
// One import, zero dependencies: PBR + Lumen-style GI + Nanite-style LOD +
// ACES + SSR/SSAO/bloom/volumetric fog + physics + particles + audio + HUD.

import { Engine, PRESETS, POST_KEYS, detectGPU } from './engine.js';
import { Renderer } from './renderer.js';
import { Scene, Entity, Collection as SceneCollection, makeEntity } from './scene.js';
import { Constraints, CONSTRAINT_TYPES, KeyframeTrack, Driver } from './constraints.js';
import { Material, material, MAT, Texture, fallbackTexture, principled, normalizeProcedural, materialUsesExtended, PROC_TYPES } from './materials.js';
import { PhysicsWorld, Body, RigidBody, Physics, CharacterController, canCollide } from './physics.js';
import { Rig, Bone, normalizeSkinWeights, HUMANOID_BONES } from './rig.js';
import { Animator, AnimationClip, createFightClips } from './animation.js';
import { CombatSystem, ImpactFX, attachFighterBoxes, setHitboxActive, setBoxActive, sphereHit, shapesOverlap } from './combat.js';
import { parseGLB, loadGLB, exportGLB, bindGLBTextures } from './gltf.js';
import { decodePNG, encodePNG, decodeImageBytes } from './image.js';
import { cascadeSplits, buildIrradiance, buildBrdfLut } from './ibl.js';
import { SceneEditor } from './editor.js';
import { createFighter as buildFighter } from './fighter.js';
import { Modifiers, applyModifiers } from './modifiers.js';
import {
  Procedural, createRNG, scatterOnSurface, scatterInVolume, scatterInBox,
  instanceTransforms, radialArray, gridArray, mergeGeometries, transformGeometry,
} from './procedural.js';
import { loadWasmCore, createCoreFromBytes, createJsCore, FourCore, WasmBuffer, jsKernels, DEFAULT_THRESHOLDS, WASM_ABI_VERSION } from './wasm.js';
import { ParticleSystem } from './particles.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';
import { guardNamespace, installGlobals } from './guardrails.js';
import * as math from './math.js';
import { quat, num } from './math.js';
import * as geo from './geometry.js';
import { buildDemo, DEMOS } from './demos.js';
import { GENERATORS, withFlatNormals } from './geometry.js';

export const VERSION = '2.0.0';
export const RENDER_MODES = Object.freeze(['headed', 'headless', 'hybrid']);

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
    // hasOwn: 'constructor' etc. must fall back to Cube, not Object().
    const gen = Object.hasOwn(GENERATORS, name) ? GENERATORS[name] : GENERATORS.Cube;
    const g = gen();
    return s.add({ name: s.uniqueName(name), geoName: name, mesh: { geo: g, material: material(MAT.standard()) }, ...props });
  };
  return s;
}

// ---------- Three.js-shaped compatibility classes ----------
const V3_MAX = 1e15; // finite guarantee: huge math clamps, never Infinity
const v3num = (v) => num(v, 0, -V3_MAX, V3_MAX);
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = v3num(x); this.y = v3num(y); this.z = v3num(z); }
  set(x, y, z) { this.x = v3num(x); this.y = v3num(y); this.z = v3num(z); return this; }
  copy(v) { this.x = v3num(v?.x); this.y = v3num(v?.y); this.z = v3num(v?.z); return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x = v3num(this.x + v3num(v?.x)); this.y = v3num(this.y + v3num(v?.y)); this.z = v3num(this.z + v3num(v?.z)); return this; }
  sub(v) { this.x = v3num(this.x - v3num(v?.x)); this.y = v3num(this.y - v3num(v?.y)); this.z = v3num(this.z - v3num(v?.z)); return this; }
  multiplyScalar(s) { const k = num(s, 1, -V3_MAX, V3_MAX); this.x = v3num(this.x * k); this.y = v3num(this.y * k); this.z = v3num(this.z * k); return this; }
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
    this.fov = num(fov, 55, 1, 179);
    this.aspect = num(aspect, 1, 0.01, 100);
    this.near = num(near, 0.1, 0.001, 10000);
    this.far = Math.max(this.near + 0.001, num(far, 800, 0.01, 1e7));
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
export class OrthographicCamera extends Camera {
  constructor(left = -10, right = 10, top = 10, bottom = -10, near = 0.1, far = 800) {
    super(55, 1, near, far);
    this.left = num(left, -10); this.right = num(right, 10);
    this.top = num(top, 10); this.bottom = num(bottom, -10);
    this.zoom = 1;
    this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    const z = num(this.zoom, 1) || 1;
    math.m4.ortho(this.proj, this.left / z, this.right / z, this.bottom / z, this.top / z, this.near, this.far);
  }
}
export class Mesh extends Entity {
  constructor(geometry, mat, opts = {}) {
    super({ geometry, material: mat || material(), ...opts });
  }
}
export class Group extends Entity {
  constructor(opts = {}) { super(opts); this.children = []; }
  add(child) {
    if (!child || typeof child !== 'object') return child;
    child.parent = this.id;
    if (!this.children.includes(child)) this.children.push(child);
    if (this._scene && !this._scene.entities.has(child.id)) this._scene.add(child);
    return child;
  }
  remove(child) {
    this.children = this.children.filter((c) => c !== child);
    if (child && child.parent === this.id) child.parent = null;
    return child;
  }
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
  constructor() { this.t = 0; this.last = null; }
  getDelta() {
    const now = performance.now() / 1000;
    if (this.last == null) { this.last = now; return 0; }
    const d = Math.max(0, now - this.last); this.last = now; this.t += d; return Math.min(d, 0.1);
  }
  getElapsedTime() { return this.t; }
}


// ---------- v2.1 creative tools: documented convenience API ----------

/** Descriptor factories for ModifierStack: modifiers.mirror({axis:'x'}) etc. */
export const modifiers = Object.freeze(Object.fromEntries(
  ['subdivision', 'mirror', 'array', 'solidify', 'bevel', 'decimate', 'smoothNormals', 'weightedNormals']
    .map((type) => [type, (opts = {}) => {
      const o = opts && typeof opts === 'object' ? opts : {};
      return { type, ...o, enabled: o.enabled !== false };
    }]),
));

/** Non-destructive modifier stack bound to an entity (or bare geometry). */
export class ModifierStack {
  constructor(target) {
    this.target = target || null;
    this.stack = [];
  }
  add(descriptor) {
    if (descriptor && typeof descriptor === 'object' && descriptor.type) this.stack.push(descriptor);
    else console.warn('Four.js ModifierStack.add: expected modifiers.<type>(opts) descriptor.');
    return this;
  }
  setEnabled(type, enabled = true) {
    for (const d of this.stack) if (d.type === type) d.enabled = !!enabled;
    return this;
  }
  /** Bake enabled modifiers into the target entity geometry; returns geometry. */
  apply() {
    const entity = this.target;
    const geo = entity?.mesh?.geo || entity?.geometry || entity;
    if (!geo || !geo.positions) { console.warn('Four.js ModifierStack.apply: target has no geometry.'); return geo || null; }
    const out = applyModifiers(geo, this.stack.filter((d) => d.enabled !== false));
    if (entity?.mesh) entity.mesh.geo = out;
    else if (entity && entity.geometry) entity.geometry = out;
    if (entity && typeof entity === 'object') entity._dirty = true;
    return out;
  }
}

export const seededRandom = createRNG;

/** scatter({count, seed, area:[w,d], minDistance, scale:[min,max], rotationY}) -> transforms */
export function scatter(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const count = Math.max(0, Math.min(100000, Math.round(num(o.count, 100))));
  const area = Array.isArray(o.area) ? o.area : [20, 20];
  const areaX = num(area[0], 20) || 20;
  const areaZ = num(area[1] ?? area[0], 20) || 20;
  const minDistance = Math.max(0, num(o.minDistance, 0));
  const rng = createRNG(o.seed ?? 1);
  const points = [];
  // Spatial hash for minDistance: the naive all-pairs check is O(n^2)
  // and hangs for large counts.
  const cell = minDistance > 0 ? minDistance : 1;
  const grid = new Map();
  const tooClose = (p) => {
    const cx = Math.floor(p[0] / cell), cz = Math.floor(p[2] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of grid.get(`${cx + dx},${cz + dz}`) || []) {
        if (Math.hypot(q[0] - p[0], q[2] - p[2]) < minDistance) return true;
      }
    }
    return false;
  };
  let guard = count * 40 + 100;
  while (points.length < count && guard-- > 0) {
    const p = [(rng() - 0.5) * areaX, num(o.y, 0), (rng() - 0.5) * areaZ];
    if (minDistance && tooClose(p)) continue;
    points.push(p);
    if (minDistance) {
      const key = `${Math.floor(p[0] / cell)},${Math.floor(p[2] / cell)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    }
  }
  const scaleRange = Array.isArray(o.scale) ? o.scale
    : typeof o.scale === 'number' ? [o.scale, o.scale] : [1, 1];
  return instanceTransforms(points.map((position) => ({ position, normal: [0, 1, 0] })), {
    seed: (o.seed ?? 1) + 7919, scaleRange, rotationY: o.rotationY !== false,
  });
}

/** createInstances({geoName|geometry, material, transforms}) -> one merged Entity (one draw). */
export function createInstances(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  // hasOwn: geoName 'constructor' must not resolve through the prototype.
  const base = o.geometry
    || (Object.hasOwn(GENERATORS, o.geoName) ? GENERATORS[o.geoName]() : GENERATORS.Cone());
  let transforms = Array.isArray(o.transforms) ? o.transforms : [];
  const baseVerts = base?.positions ? base.positions.length / 3 : 0;
  if (baseVerts > 0 && transforms.length * baseVerts > 2_000_000) {
    console.warn('Four.js createInstances: truncating transforms to stay under 2M vertices.');
    transforms = transforms.slice(0, Math.max(1, Math.floor(2_000_000 / baseVerts)));
  }
  const merged = transforms.length
    ? mergeGeometries(transforms.map((t) => transformGeometry(base, t)))
    : base;
  return new Entity({
    name: o.name || 'Instances',
    mesh: {
      geo: merged,
      material: material(o.material && typeof o.material === 'object' ? o.material : {}),
    },
    position: o.position,
  });
}

// Procedural material nodes (spec builders consumed by principledMaterial).
export function noiseTexture(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const spec = { type: 'noise', scale: num(o.scale, 4), detail: num(o.detail, 4), seed: num(o.seed, 0), strength: num(o.strength, 1) };
  return { spec, fac: { __procNode: spec, output: 'fac' }, color: { __procNode: spec, output: 'color' } };
}
export function voronoiTexture(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const spec = { type: 'voronoi', scale: num(o.scale, 6), detail: num(o.detail, 0), seed: num(o.seed, 0), strength: num(o.strength, 1) };
  return { spec, distance: { __procNode: spec, output: 'distance' }, fac: { __procNode: spec, output: 'fac' }, color: { __procNode: spec, output: 'color' } };
}
export function colorRamp(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const stops = Array.isArray(o.stops) && o.stops.length ? o.stops : [[0, '#222222'], [1, '#dddddd']];
  const node = { __ramp: true, input: o.input || null, stops };
  return { ...node, color: node, fac: node };
}
export const principledMaterial = (opts = {}) => {
  const o = { ...(opts && typeof opts === 'object' ? opts : {}) };
  const ramp = o.baseColor?.__ramp ? o.baseColor : null;
  // Accept a whole node-builder result ({fac, color, spec}) as ramp input,
  // not only its fac/color socket.
  const unwrap = (n) => n?.__procNode || n?.fac?.__procNode || n?.color?.__procNode || null;
  const procNode = unwrap(ramp?.input) || unwrap(o.roughnessMap) || unwrap(o.baseColor);
  if (procNode && !o.procedural) {
    o.procedural = { ...procNode };
    if (ramp && Array.isArray(ramp.stops) && ramp.stops.length) {
      // Stops may be [position, color] pairs or bare colors.
      const stopColor = (stop) => (Array.isArray(stop) ? stop[1] : stop);
      o.procedural.colors = [stopColor(ramp.stops[0]), stopColor(ramp.stops[ramp.stops.length - 1])];
    }
  }
  if (ramp) delete o.baseColor;
  delete o.roughnessMap;
  return principled(o);
};

/** Standalone collection: new Collection('Props'); col.add(entity); scene.add(col). */
export class Collection {
  constructor(name = 'Collection') {
    this.isCollection = true;
    this.name = String(name);
    this.visible = true;
    this._pendingMembers = [];
    this._adopted = null;
  }
  add(entity) {
    if (this._adopted) return this._adopted.add(entity);
    if (entity && !this._pendingMembers.includes(entity)) this._pendingMembers.push(entity);
    return entity;
  }
  remove(entity) {
    if (this._adopted) return this._adopted.remove(entity);
    this._pendingMembers = this._pendingMembers.filter((m) => m !== entity);
    return true;
  }
  entities() { return this._adopted ? this._adopted.entities() : [...this._pendingMembers]; }
  setVisible(v) {
    this.visible = !!v;
    if (this._adopted) return this._adopted.setVisible(v);
    for (const e of this._pendingMembers) if (e) e.visible = this.visible;
    return this;
  }
  show() { return this.setVisible(true); }
  hide() { return this.setVisible(false); }
}

/** Constraint spec factories: constraints.copyLocation({target, influence}) etc. */
export const constraints = Object.freeze(Object.fromEntries(
  CONSTRAINT_TYPES.map((type) => [type, (opts = {}) => {
    const o = opts && typeof opts === 'object' ? opts : {};
    return { type, ...o, ...(o.trackAxis ? { axis: o.trackAxis } : {}) };
  }]),
));

/** Advance keyframes/drivers/constraints: updateConstraints(scene, dt). */
export function updateConstraints(scene, dt = 0) {
  if (!scene || typeof scene.evaluate !== 'function') return scene;
  const t = (Number.isFinite(scene.time) ? scene.time : 0) + (Number.isFinite(dt) ? dt : 0);
  scene.evaluate(t);
  return scene;
}

/**
 * createFighter(engine, {name, position, color, accent, hp}) -> fighter
 * {entity, entities, rig, animator, hp, play}. Without an engine, returns
 * the raw build {rig, geometry, material, parts} (legacy form).
 */
export function createFighter(engineOrOpts, maybeOpts) {
  const engine = engineOrOpts && typeof engineOrOpts === 'object'
    && (engineOrOpts.scene || engineOrOpts.spawn) ? engineOrOpts : null;
  const opts = engine ? (maybeOpts || {}) : (engineOrOpts || {});
  const built = buildFighter(opts);
  if (!engine) return built;
  const animator = new Animator(built.rig, createFightClips());
  const position = Array.isArray(opts.position) ? opts.position : [0, 0, 0];
  const entities = built.parts.map((part) => {
    const e = engine.spawn
      ? engine.spawn({ geo: part.geometry, material: part.material, position, name: opts.name || 'Fighter', lod: false })
      : engine.scene.add({ name: opts.name || 'Fighter', position, mesh: { geo: part.geometry, material: part.material } });
    e.rig = built.rig;
    e.animator = animator;
    return e;
  });
  if (typeof engine.addAnimator === 'function') engine.addAnimator(animator, entities[0]);
  const fighter = {
    id: opts.name || undefined, name: opts.name || 'Fighter',
    entity: entities[0] || null, entities, rig: built.rig, animator,
    hp: Number.isFinite(opts.hp) ? opts.hp : 100,
    team: opts.team, body: null,
    geometry: built.geometry, material: built.material, parts: built.parts,
    play(name, playOpts) { return animator.play(name, playOpts); },
  };
  animator.play('idle', { loop: true });
  return fighter;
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

export const MeshStandardMaterial = Material;
export const MeshPhysicalMaterial = Material;
export const MeshBasicMaterial = Material;

export {
  Engine, PRESETS, POST_KEYS, detectGPU, Renderer, Scene, Entity, makeEntity,
  SceneCollection, Constraints, CONSTRAINT_TYPES, KeyframeTrack, Driver,
  Material, material, MAT, Texture, fallbackTexture,
  principled, normalizeProcedural, materialUsesExtended, PROC_TYPES,
  PhysicsWorld, Body, RigidBody, Physics, CharacterController, canCollide,
  Rig, Bone, normalizeSkinWeights, HUMANOID_BONES,
  Animator, AnimationClip, createFightClips,
  CombatSystem, ImpactFX, attachFighterBoxes, setHitboxActive, setBoxActive, sphereHit, shapesOverlap,
  parseGLB, loadGLB, exportGLB, bindGLBTextures, SceneEditor,
  decodePNG, encodePNG, decodeImageBytes, cascadeSplits, buildIrradiance, buildBrdfLut,
  Modifiers, applyModifiers, Procedural, createRNG,
  scatterOnSurface, scatterInVolume, scatterInBox, instanceTransforms,
  radialArray, gridArray, mergeGeometries, transformGeometry,
  ParticleSystem, AudioEngine, HUD,
  loadWasmCore, createCoreFromBytes, createJsCore, FourCore, WasmBuffer,
  jsKernels, DEFAULT_THRESHOLDS, WASM_ABI_VERSION,
  math, geo, quat, DEMOS, GENERATORS, buildDemo, withFlatNormals,
};

const BASE = {
  VERSION, RENDER_MODES, create, createScene, DEMOS, buildDemo,
  Engine, PRESETS, POST_KEYS, detectGPU, Renderer, Scene, Entity, makeEntity,
  Collection, SceneCollection, Constraints, constraints, CONSTRAINT_TYPES,
  KeyframeTrack, Driver, updateConstraints,
  Material, material, MAT, Texture, fallbackTexture,
  principled, principledMaterial, noiseTexture, voronoiTexture, colorRamp,
  normalizeProcedural, materialUsesExtended, PROC_TYPES,
  PhysicsWorld, Body, RigidBody, Physics, CharacterController, canCollide,
  Rig, Bone, normalizeSkinWeights, HUMANOID_BONES,
  Animator, AnimationClip, createFightClips,
  CombatSystem, ImpactFX, attachFighterBoxes, setHitboxActive, setBoxActive, sphereHit, shapesOverlap,
  parseGLB, loadGLB, exportGLB, bindGLBTextures, SceneEditor,
  decodePNG, encodePNG, decodeImageBytes, cascadeSplits, buildIrradiance, buildBrdfLut, createFighter,
  Modifiers, modifiers, ModifierStack, applyModifiers,
  Procedural, createRNG, seededRandom, scatter, createInstances,
  scatterOnSurface, scatterInVolume, scatterInBox, instanceTransforms,
  radialArray, gridArray, mergeGeometries, transformGeometry,
  ParticleSystem, AudioEngine, HUD,
  loadWasmCore, createCoreFromBytes, createJsCore, FourCore, WasmBuffer,
  jsKernels, DEFAULT_THRESHOLDS, WASM_ABI_VERSION,
  math, geo, quat, GENERATORS, withFlatNormals,
  Vector3, Color, Camera, PerspectiveCamera, OrthographicCamera,
  Mesh, Group, PointLight, SpotLight, AmbientLight, DirectionalLight, HemisphereLight,
  Fog, Clock,
  BoxGeometry, CubeGeometry, SphereGeometry, PlaneGeometry, CylinderGeometry,
  ConeGeometry, TorusGeometry, TorusKnotGeometry, IcosahedronGeometry, IcosphereGeometry,
  // three.js names that map to the same class
  MeshStandardMaterial: Material, MeshPhysicalMaterial: Material, MeshBasicMaterial: Material,
};

/** Guarded namespace: unknown Three.js names and typos are auto-mapped with a tip. */
export const FOUR = guardNamespace(BASE);

installGlobals(FOUR);

export default create;
