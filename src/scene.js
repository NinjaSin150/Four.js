// Four.js — scene graph. Flat entity store with parent links, dirty-propagated
// world matrices, and disposal hooks that actually free GPU resources.
// Plus collections (named entity groups with shared visibility) and, via
// constraints.js, constraints / keyframe tracks / drivers applied inside
// evaluate(). Clean-room, Blender-inspired concepts only.
//
// evaluate(time?) order: keyframe tracks (at `time`, or scene.time when
// omitted) -> drivers -> hierarchy world matrices -> constraints.
// Passing a finite time is deterministic and sets scene.time; calling
// evaluate() with no argument re-applies the current scene.time, so a
// renderer loop that calls evaluate() bare never drifts the animation.

import { m4, M4, quatNorm, vec3, num, colorToRGB } from './math.js';
import { material } from './materials.js';
import {
  normalizeConstraint, applyConstraints, restoreConstraintBase,
  KeyframeTrack, Driver, applyKeyframeTracks, applyDrivers, resolveEntity,
} from './constraints.js';

export { KeyframeTrack, Driver } from './constraints.js';

let NEXT_ID = 1;

/**
 * Scale vector with signed components preserved: magnitude is clamped to
 * [0.0001, 1e6] (zero/non-finite -> +0.0001 / default 1) but a negative
 * component stays negative, so mirrored entities (scale [-1, 1, 1]) work.
 * The renderer flips front-face winding for negative-determinant world
 * matrices, so mirroring does not turn the mesh inside-out.
 */
function scaleVec(v) {
  return vec3(v, [1, 1, 1], -1e6, 1e6).map((s) => {
    if (s === 0) return 0.0001;
    const mag = Math.min(1e6, Math.max(0.0001, Math.abs(s)));
    return s < 0 ? -mag : mag;
  });
}

// Position clamp matches scaleVec's 1e6 bound: a finite-but-huge position
// (1e308) otherwise overflows the Float32 world matrix to Infinity.
const posVec = (v) => vec3(v, [0, 0, 0], -1e6, 1e6);

function clearLocalMatrixOverride(entity) {
  entity._localMatrixOverride = null;
  entity._overrideTRS = null;
}

function snapshotOverrideTRS(entity) {
  entity._overrideTRS = {
    position: [entity.position[0], entity.position[1], entity.position[2]],
    rotation: [entity.rotation[0], entity.rotation[1], entity.rotation[2], entity.rotation[3]],
    scale: [entity.scale[0], entity.scale[1], entity.scale[2]],
  };
}

function overrideTRSUnchanged(entity) {
  const snap = entity._overrideTRS;
  if (!snap) return false;
  const p = entity.position, r = entity.rotation, s = entity.scale;
  return p[0] === snap.position[0] && p[1] === snap.position[1] && p[2] === snap.position[2]
    && r[0] === snap.rotation[0] && r[1] === snap.rotation[1] && r[2] === snap.rotation[2] && r[3] === snap.rotation[3]
    && s[0] === snap.scale[0] && s[1] === snap.scale[1] && s[2] === snap.scale[2];
}

function updateLocalMatrix(entity, parentWorld) {
  if (parentWorld) clearLocalMatrixOverride(entity);
  // Keep a shear-preserving world matrix only while the editable TRS is
  // still the pose baked at detach. In-place edits leave the arrays dirty
  // without going through setters, so compare against the snapshot.
  if (!parentWorld && entity._localMatrixOverride && overrideTRSUnchanged(entity)) {
    entity.local.set(entity._localMatrixOverride);
  } else {
    if (entity._localMatrixOverride) clearLocalMatrixOverride(entity);
    m4.fromTRS(entity.local, entity.position, entity.rotation, entity.scale);
  }
}

export class Entity {
  constructor(propsIn = {}) {
    const props = propsIn && typeof propsIn === 'object' ? propsIn : {};
    this.id = NEXT_ID++;
    this.name = typeof props.name === 'string' && props.name ? props.name.slice(0, 200) : 'Entity';
    this._localMatrixOverride = null;
    this._overrideTRS = null;
    this.parent = props.parent ?? null;
    this.position = posVec(props.position);
    this.rotation = quatNorm(props.rotation, [0, 0, 0, 1]);
    this.scale = scaleVec(props.scale);
    this.visible = props.visible !== false;
    this.collection = typeof props.collection === 'string' && props.collection ? props.collection.slice(0, 200) : null;
    this.mesh = props.mesh || null;       // { geo, material }
    this.light = props.light ? normalizeLight(props.light) : null;
    this.physics = props.physics || null;
    this.rig = props.rig || props.mesh?.rig || null;
    this.animator = props.animator || null;
    this.userData = props.userData || {};
    this.onDispose = [];
    this.local = M4();
    this.world = M4();
    this._dirty = true;
    if (props.geometry || props.material) {
      this.mesh = {
        geo: props.geometry || props.geo || null,
        material: props.material ? material(props.material) : material(),
      };
    }
  }
  get parent() { return this._parent; }
  set parent(v) {
    if (v === this._parent) return;
    this._parent = v;
    clearLocalMatrixOverride(this);
    this._dirty = true;
  }
  set position(v) { clearLocalMatrixOverride(this); this._position = posVec(v); this._dirty = true; }
  get position() { return this._position; }
  set rotation(v) { clearLocalMatrixOverride(this); this._rotation = quatNorm(v, [0, 0, 0, 1]); this._dirty = true; }
  get rotation() { return this._rotation; }
  set scale(v) { clearLocalMatrixOverride(this); this._scale = scaleVec(v); this._dirty = true; }
  get scale() { return this._scale; }
  /** Documented convenience: queue/delegate a constraint spec. */
  addConstraint(spec) {
    if (this._scene) return this._scene.addConstraint(this, spec);
    (this._pendingConstraints ||= []).push(spec); return spec;
  }
  /** crate.keyframe('position', [x,y,z], time) or keyframe(path, value, time). */
  keyframe(path, value, time = 0) {
    const keys = Array.isArray(value)
      ? value.map((v, i) => [time, v, `${path}.${'xyz'[i]}`])
      : [[time, value, path]];
    for (const [t, v, target] of keys) {
      const track = { entity: this, target, keys: [[t, v]] };
      // merge into an existing pending/scene track for same target when possible
      const pool = this._scene ? this._scene.keyframeTracks : (this._pendingTracks ||= []);
      const existing = pool?.find?.((tr) => tr.entity === this && tr.target === target);
      if (existing && Array.isArray(existing.keys)) { existing.keys.push([t, v]); existing.keys.sort((a,b)=>a[0]-b[0]); }
      else if (this._scene) this._scene.addKeyframeTrack(track);
      else pool.push(track);
    }
    return this;
  }
  addDriver(path, opts = {}) {
    const driver = { entity: this, path, target: this, ...opts };
    if (opts && opts.target && opts.path) { driver.source = { entity: opts.target, path: opts.path }; driver.path = path; }
    if (this._scene) return this._scene.addDriver(driver);
    (this._pendingDrivers ||= []).push(driver); return driver;
  }
  dispose() {
    for (const fn of this.onDispose) { try { fn(); } catch (e) { console.warn('Four.js dispose hook failed:', e?.message); } }
    this.onDispose.length = 0;
    if (this.mesh?.material?.dispose) this.mesh.material.dispose();
  }
}

function normalizeLight(l) {
  const type = ['sun', 'point', 'spot', 'ambient', 'hemisphere'].includes(l.type) ? l.type : 'point';
  const intensity = num(l.intensity, type === 'sun' ? 2.4 : type === 'ambient' ? 0.35 : 18, 0, 1e5);
  return {
    type,
    color: colorToRGB(l.color, [1, 1, 1]),
    intensity,
    range: num(l.range, type === 'sun' ? 0 : 22, 0, 1e5),
    direction: vec3(l.direction, [0.4, 0.8, 0.3]),
    castShadow: l.castShadow !== false,
  };
}

/**
 * A named group of entities (Blender-style collection, clean-room).
 * Membership is single: an entity belongs to at most one collection,
 * named by entity.collection. setVisible propagates to every member
 * (overwriting individual visibility). Deleting a collection never
 * deletes its members.
 */
export class Collection {
  constructor(scene, name) {
    this.scene = scene;
    this.name = name;
    this.visible = true;
    this._members = new Set(); // entity ids
  }
  get size() { return this._members.size; }
  get memberIds() { return [...this._members]; }
  /** Member entities currently in the scene, in insertion order. */
  entities() {
    const out = [];
    for (const id of this._members) {
      const e = this.scene.entities.get(id);
      if (e) out.push(e);
    }
    return out;
  }
  has(entityOrId) {
    const e = resolveEntity(this.scene, entityOrId);
    return !!e && this._members.has(e.id);
  }
  /**
   * Add an entity (object, id, or name). An Entity not yet in the scene
   * is added to the scene first. Moves the entity out of any previous
   * collection. Returns the entity, or null when it cannot be resolved.
   */
  add(entityOrId) {
    let e = resolveEntity(this.scene, entityOrId);
    if (!e && entityOrId && typeof entityOrId === 'object' && entityOrId.id != null) {
      e = this.scene.add(entityOrId);
    }
    if (!e) {
      console.warn(`Four.js: collection "${this.name}" cannot add unknown entity.`);
      return null;
    }
    if (e.collection && e.collection !== this.name) {
      this.scene.collections.get(e.collection)?._members.delete(e.id);
    }
    this._members.add(e.id);
    e.collection = this.name;
    if (!this.visible) e.visible = false;
    return e;
  }
  /** Remove membership only — the entity stays in the scene. */
  remove(entityOrId) {
    const e = resolveEntity(this.scene, entityOrId);
    const id = e ? e.id : entityOrId;
    if (!this._members.delete(id)) return false;
    if (e && e.collection === this.name) e.collection = null;
    return true;
  }
  clear() {
    for (const e of this.entities()) if (e.collection === this.name) e.collection = null;
    this._members.clear();
    return this;
  }
  /** Show/hide every member. Returns this for chaining. */
  setVisible(v) {
    this.visible = !!v;
    for (const e of this.entities()) e.visible = this.visible;
    return this;
  }
  show() { return this.setVisible(true); }
  hide() { return this.setVisible(false); }
  toggleVisible() { return this.setVisible(!this.visible); }
  rename(newName) { return this.scene.renameCollection(this.name, newName); }
}

export class Scene {
  constructor() {
    this.entities = new Map();
    this.roots = [];
    this.collections = new Map(); // name -> Collection
    this.constraints = [];
    this.keyframeTracks = [];
    this.drivers = [];
    this.time = 0;
    this.sky = { top: [0.18, 0.28, 0.42], bottom: [0.72, 0.78, 0.82], sun: [1, 0.96, 0.88], sunIntensity: 2.2, stars: 0 };
    // Optional equirectangular image used for diffuse and roughness-aware
    // specular IBL. Texture upload/mip generation stays renderer-owned.
    this.environment = null;
    this.environmentIntensity = 1;
    this.fog = { density: 0.006, color: [0.65, 0.72, 0.78], height: 0.15 };
    this.nameCounters = Object.create(null);
    this._kids = null;
    this._gi = { probes: [], version: 0 };
    this.background = [0.06, 0.07, 0.09];
  }
  uniqueName(base) {
    if (!this.nameCounters[base]) { this.nameCounters[base] = 1; return base; }
    const n = ++this.nameCounters[base];
    return `${base}.${String(n).padStart(3, '0')}`;
  }
  add(props) {
    // Standalone Collection (new Collection('Props') from index.js): adopt it.
    if (props && props.isCollection && Array.isArray(props._pendingMembers)) {
      const col = this.createCollection(props.name);
      for (const m of props._pendingMembers) col.add(m);
      if (props.visible === false) col.setVisible(false);
      props._adopted = col;
      return col;
    }
    let e;
    if (props instanceof Entity) {
      e = props;
      if (!this.entities.has(e.id)) this.roots.push(e.id);
      this.entities.set(e.id, e);
    } else {
      e = new Entity(props);
      this.entities.set(e.id, e);
      this.roots.push(e.id);
    }
    this._kids = null;
    // props.collection / entity.collection names a collection (created
    // on demand); membership is registered without touching visibility
    // unless that collection is currently hidden.
    if (e.collection) this.createCollection(e.collection).add(e);
    e._scene = this;
    for (const spec of e._pendingConstraints || []) this.addConstraint(e, spec);
    e._pendingConstraints = [];
    for (const track of e._pendingTracks || []) this.addKeyframeTrack(track);
    e._pendingTracks = [];
    for (const driver of e._pendingDrivers || []) this.addDriver(driver);
    e._pendingDrivers = [];
    return e;
  }
  remove(idOrEntity) {
    const id = idOrEntity && typeof idOrEntity === 'object' ? idOrEntity.id : idOrEntity;
    const e = this.entities.get(id);
    if (!e) return false;
    // Capture evaluated world transforms before detaching children to root.
    this.evaluate();
    for (const c of this.entities.values()) {
      if (c.parent === id) {
        const world = new Float32Array(c.world);
        c.parent = null;
        // Bake the preserved world pose into editable TRS so later
        // in-place edits are in the same space as the detached object.
        const trs = m4.decompose(world);
        c.position = trs.position;
        c.rotation = trs.quaternion;
        c.scale = trs.scale;
        // Keep the exact matrix when TRS cannot represent shear.
        c._localMatrixOverride = world;
        snapshotOverrideTRS(c);
        c._dirty = true;
      }
    }
    if (e.collection) this.collections.get(e.collection)?._members.delete(id);
    // Constraints/tracks/drivers owned by the entity go with it.
    // Constraints on OTHER entities targeting this one stay and report
    // a missing target (warn once) on the next evaluate().
    this.constraints = this.constraints.filter((c) => c.entityId !== id);
    this.keyframeTracks = this.keyframeTracks.filter((t) => t.entity?.id !== id);
    this.drivers = this.drivers.filter((d) => d.entity?.id !== id);
    e.dispose();
    this.entities.delete(id);
    this.roots = this.roots.filter((r) => r !== id);
    this._kids = null;
    return true;
  }
  clear() {
    for (const e of this.entities.values()) e.dispose();
    this.entities.clear();
    this.roots.length = 0;
    this.collections.clear();
    this.constraints.length = 0;
    this.keyframeTracks.length = 0;
    this.drivers.length = 0;
    this._kids = null;
  }

  // ---------- collections ----------
  /** Create (or return the existing) collection with this name. */
  createCollection(name) {
    const key = String(name || 'Collection');
    let col = this.collections.get(key);
    if (!col) {
      col = new Collection(this, key);
      this.collections.set(key, col);
    }
    return col;
  }
  getCollection(name) { return this.collections.get(String(name)) || null; }
  /** Entities in a collection (by name or Collection); [] when unknown. */
  findInCollection(nameOrCollection) {
    const col = nameOrCollection instanceof Collection
      ? nameOrCollection : this.getCollection(nameOrCollection);
    return col ? col.entities() : [];
  }
  renameCollection(oldName, newName) {
    const col = this.getCollection(oldName);
    const key = String(newName || '');
    if (!col || !key || key === col.name) return false;
    if (this.collections.has(key)) {
      console.warn(`Four.js: collection "${key}" already exists — rename skipped.`);
      return false;
    }
    this.collections.delete(col.name);
    col.name = key;
    this.collections.set(key, col);
    for (const e of col.entities()) e.collection = key;
    return true;
  }
  /** Delete a collection; its members survive, ungrouped. */
  deleteCollection(nameOrCollection) {
    const col = nameOrCollection instanceof Collection
      ? nameOrCollection : this.getCollection(nameOrCollection);
    if (!col) return false;
    col.clear();
    this.collections.delete(col.name);
    return true;
  }

  // ---------- constraints / keyframes / drivers ----------
  /**
   * Attach a constraint: addConstraint(entity, { type, target,
   * influence, axes, min, max, axis, up, offset, enabled }).
   * Types: copyLocation, copyRotation, copyScale, limitLocation,
   * limitRotation (min/max in Euler degrees), dampedTrack, lookAt.
   * Target: entity | id | name | [x,y,z] point (location/aim types).
   * Returns the stored constraint record, or null on a bad spec.
   */
  addConstraint(entityOrId, spec = {}) {
    const entity = resolveEntity(this, entityOrId) ||
      (entityOrId && typeof entityOrId === 'object' ? entityOrId : null);
    if (!entity) {
      console.warn('Four.js: addConstraint needs an entity in the scene.');
      return null;
    }
    const c = normalizeConstraint(entity, spec);
    if (!c) return null;
    this.constraints.push(c);
    return c;
  }
  constraintsFor(entityOrId) {
    const e = resolveEntity(this, entityOrId);
    const id = e ? e.id : entityOrId;
    return this.constraints.filter((c) => c.entityId === id);
  }
  /**
   * Remove one constraint (record or id), or all constraints on an
   * entity when passed an entity. Restores the base pose when the
   * entity's last constraint goes away. Returns the count removed.
   */
  removeConstraint(ref) {
    let removed = [];
    if (ref && typeof ref === 'object' && 'type' in ref && 'entityId' in ref) {
      removed = this.constraints.filter((c) => c === ref);
    } else if (typeof ref === 'number' && this.constraints.some((c) => c.id === ref)) {
      removed = this.constraints.filter((c) => c.id === ref);
    } else {
      removed = this.constraintsFor(ref);
    }
    if (!removed.length) return 0;
    const gone = new Set(removed);
    this.constraints = this.constraints.filter((c) => !gone.has(c));
    for (const c of removed) {
      if (!this.constraints.some((x) => x.entityId === c.entityId)) {
        const e = this.entities.get(c.entityId);
        if (e) restoreConstraintBase(e);
      }
    }
    return removed.length;
  }
  clearConstraints(entityOrId) {
    if (entityOrId == null) {
      const owners = [...new Set(this.constraints.map((c) => c.entityId))];
      const n = this.constraints.length;
      this.constraints.length = 0;
      for (const id of owners) {
        const e = this.entities.get(id);
        if (e) restoreConstraintBase(e);
      }
      return n;
    }
    return this.removeConstraint(entityOrId);
  }
  /**
   * addKeyframeTrack(track) or addKeyframeTrack(entity, optsOrTrack).
   * Opts: { target/path: 'position.y', keys: [[t, v], ...],
   * interpolation: 'linear'|'smooth'|'step' }.
   */
  addKeyframeTrack(entityOrTrack, maybeOpts) {
    let track;
    if (entityOrTrack instanceof KeyframeTrack) {
      track = entityOrTrack;
      if (maybeOpts && typeof maybeOpts === 'object') {
        track.entity = resolveEntity(this, maybeOpts) || maybeOpts;
      }
    } else if (maybeOpts instanceof KeyframeTrack) {
      track = maybeOpts;
      track.entity = resolveEntity(this, entityOrTrack) || entityOrTrack;
    } else if (maybeOpts && typeof maybeOpts === 'object') {
      track = new KeyframeTrack({
        ...maybeOpts,
        entity: resolveEntity(this, entityOrTrack) || entityOrTrack,
      });
    } else {
      // Bare opts object: addKeyframeTrack({ entity, target, keys }).
      track = new KeyframeTrack(entityOrTrack || {});
      if (track.entity) track.entity = resolveEntity(this, track.entity) || track.entity;
    }
    this.keyframeTracks.push(track);
    return track;
  }
  removeKeyframeTrack(track) {
    const before = this.keyframeTracks.length;
    this.keyframeTracks = this.keyframeTracks.filter((t) => t !== track);
    return this.keyframeTracks.length !== before;
  }
  /**
   * addDriver(driver) or addDriver(entity, opts). Opts: { source,
   * sourcePath, path/targetPath, expression | scale + offset }.
   * Source: () => number, or { entity, path }.
   */
  addDriver(entityOrDriver, maybeOpts) {
    let driver;
    if (entityOrDriver instanceof Driver) driver = entityOrDriver;
    else if (maybeOpts instanceof Driver) {
      driver = maybeOpts;
      driver.entity = resolveEntity(this, entityOrDriver) || entityOrDriver;
      driver.target = driver.entity;
    } else if (maybeOpts && typeof maybeOpts === 'object') {
      driver = new Driver({
        ...maybeOpts,
        entity: resolveEntity(this, entityOrDriver) || entityOrDriver,
      });
    } else {
      // Bare opts object: addDriver({ source, target, path, ... }).
      driver = new Driver(entityOrDriver || {});
      if (driver.entity) {
        driver.entity = resolveEntity(this, driver.entity) || driver.entity;
        driver.target = driver.entity;
      }
    }
    this.drivers.push(driver);
    return driver;
  }
  removeDriver(driver) {
    const before = this.drivers.length;
    this.drivers = this.drivers.filter((d) => d !== driver);
    return this.drivers.length !== before;
  }
  find(name) {
    for (const e of this.entities.values()) if (e.name === name) return e;
    return null;
  }
  childrenOf(id) {
    const out = [];
    for (const e of this.entities.values()) if (e.parent === id) out.push(e);
    return out;
  }
  touch(e) { e._dirty = true; }
  /**
   * Advance keyframes/drivers, recompute world matrices, then apply
   * constraints (after parent world matrices exist, so constraints can
   * work in world space). `time` in seconds; finite time is
   * deterministic and stored on scene.time. Omitting it re-applies the
   * current scene.time (default 0) — bare renderer-loop calls are safe.
   */
  evaluate(time) {
    if (Number.isFinite(time)) this.time = time;
    if (this.keyframeTracks.length) applyKeyframeTracks(this, this.time);
    if (this.drivers.length) applyDrivers(this);
    this._evaluateHierarchy();
    if (this.constraints.length) {
      applyConstraints(this, (entity) => this._recomputeSubtree(entity));
    }
    return this;
  }
  _byParent() {
    const byParent = new Map();
    for (const e of this.entities.values()) {
      if (!byParent.has(e.parent)) byParent.set(e.parent, []);
      byParent.get(e.parent).push(e);
    }
    return byParent;
  }
  _evaluateHierarchy() {
    const byParent = this._byParent();
    // Iterative walk: deep hierarchies and parent cycles must never
    // stack-overflow the frame loop. `path` tracks the current ancestry
    // chain so a cycle is cut, while shared descendants still evaluate.
    const visited = new Set();
    const walk = (root) => {
      const path = new Set();
      const stack = [{ e: root, parentWorld: null, parentDirty: false, exit: false }];
      while (stack.length) {
        const frame = stack.pop();
        const { e } = frame;
        if (frame.exit) { path.delete(e.id); continue; }
        if (path.has(e.id) || visited.has(e.id)) continue; // cycle / done
        path.add(e.id);
        visited.add(e.id);
        const dirty = frame.parentDirty || e._dirty;
        if (dirty) {
          updateLocalMatrix(e, frame.parentWorld);
          if (frame.parentWorld) m4.mul(e.world, frame.parentWorld, e.local);
          else e.world.set(e.local);
          e._dirty = false;
        }
        stack.push({ e, exit: true });
        const kids = byParent.get(e.id);
        if (kids) for (let i = kids.length - 1; i >= 0; i--) {
          stack.push({ e: kids[i], parentWorld: e.world, parentDirty: dirty, exit: false });
        }
      }
    };
    // Only true roots start a walk (parentless, or parent missing from
    // the scene). Walking every added entity as a root made hierarchy
    // evaluation O(n^2) on chains.
    for (const id of this.roots) {
      const e = this.entities.get(id);
      if (e && (e.parent == null || !this.entities.has(e.parent))) walk(e);
    }
    // Anything still unvisited sits in a parent cycle (no root reaches
    // it); walk it once so it still gets a finite matrix.
    for (const e of this.entities.values()) {
      if (!visited.has(e.id)) walk(e);
    }
  }
  /** Force-refresh world matrices for an entity and its descendants. */
  _recomputeSubtree(entity) {
    const byParent = this._byParent();
    const parent = entity.parent != null ? this.entities.get(entity.parent) : null;
    const path = new Set();
    const stack = [{ e: entity, parentWorld: parent ? parent.world : null, exit: false }];
    while (stack.length) {
      const frame = stack.pop();
      const { e } = frame;
      if (frame.exit) { path.delete(e.id); continue; }
      if (path.has(e.id)) continue; // parent cycle guard
      path.add(e.id);
      updateLocalMatrix(e, frame.parentWorld);
      if (frame.parentWorld) m4.mul(e.world, frame.parentWorld, e.local);
      else e.world.set(e.local);
      e._dirty = false;
      stack.push({ e, exit: true });
      const kids = byParent.get(e.id);
      if (kids) for (let i = kids.length - 1; i >= 0; i--) {
        stack.push({ e: kids[i], parentWorld: e.world, exit: false });
      }
    }
  }
  /** World-space AABB from geometry bounds + world matrix. */
  worldAABB(e) {
    const g = e.mesh?.geo;
    if (!g) return null;
    // Animated rigs: use dynamic skinned bounds so fighters are never
    // falsely frustum-culled mid-jump or mid-combo.
    const rb = e.rig?.bounds;
    const raw = rb && rb.min && rb.max ? [rb.min, rb.max] : g.aabb;
    if (!Array.isArray(raw) || !Array.isArray(raw[0]) || !Array.isArray(raw[1])) return null;
    const lo = vec3(raw[0], [0, 0, 0], -1e7, 1e7), hi = vec3(raw[1], [0, 0, 0], -1e7, 1e7);
    const out = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < 8; i++) {
      const p = m4.transformPoint(e.world, [
        i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2],
      ]);
      for (let k = 0; k < 3; k++) {
        if (p[k] < out[0][k]) out[0][k] = p[k];
        if (p[k] > out[1][k]) out[1][k] = p[k];
      }
    }
    return out;
  }
  /** Lumen-style probe set built from lights + strong emissive materials. */
  buildGI() {
    const candidates = [];
    const add = (pos, color, radius, score) => {
      const rgb = vec3(color).map((c) => Math.min(8, Math.max(0, c)));
      const power = Number.isFinite(score) ? Math.max(0, score) : 0;
      if (power > 0 && rgb.some((c) => c > 0)) candidates.push({
        pos: vec3(pos), color: rgb, radius: num(radius, 6, 0.5, 80), score: power,
      });
    };
    for (const e of this.entities.values()) {
      if (!e.visible) continue;
      if (e.light && (e.light.type === 'point' || e.light.type === 'spot')) {
        const intensity = num(e.light.intensity, 1, 0, 1e5);
        const radius = num(e.light.range, 12, 0.5, 80);
        const lightColor = vec3(e.light.color, [1, 1, 1]);
        add(m4.transformPoint(e.world, [0, 0, 0]), lightColor.map((c) => c * intensity * 0.06), radius,
          intensity * radius * (lightColor[0] + lightColor[1] + lightColor[2]));
      }
      const m = e.mesh?.material;
      if (m && num(m.emissiveIntensity) > 0.2) {
        const em = vec3(m.emissive);
        const lum = em[0] + em[1] + em[2];
        const intensity = num(m.emissiveIntensity, 0, 0, 1024);
        if (lum > 0.05) add(m4.transformPoint(e.world, [0, 0, 0]), em.map((c) => c * intensity * 0.5), 7, lum * intensity * 7);
      }
    }
    // Keep the fragment shader's fixed 8-probe loop useful in large scenes:
    // prefer high-energy sources over whichever entities happened to be
    // inserted first. Stable sorting preserves scene order for equal scores.
    candidates.sort((a, b) => b.score - a.score);
    const probes = candidates.slice(0, 8).map(({ pos, color, radius }) => ({ pos, color, radius }));
    this._gi.probes = probes;
    this._gi.version++;
    return probes;
  }
}

export function makeEntity(props = {}) { return new Entity(props); }
