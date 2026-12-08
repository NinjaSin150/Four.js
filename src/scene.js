// Four.js — scene graph. Flat entity store with parent links, dirty-propagated
// world matrices, and disposal hooks that actually free GPU resources.

import { m4, M4, quatNorm, vec3, num, colorToRGB } from './math.js';
import { material } from './materials.js';

let NEXT_ID = 1;

export class Entity {
  constructor(props = {}) {
    this.id = NEXT_ID++;
    this.name = props.name || 'Entity';
    this.parent = props.parent ?? null;
    this.position = vec3(props.position, [0, 0, 0]);
    this.rotation = quatNorm(props.rotation, [0, 0, 0, 1]);
    this.scale = vec3(props.scale, [1, 1, 1], 0.0001, 1e6);
    this.visible = props.visible !== false;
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
  set position(v) { this._position = vec3(v, [0, 0, 0]); this._dirty = true; }
  get position() { return this._position; }
  set rotation(v) { this._rotation = quatNorm(v, [0, 0, 0, 1]); this._dirty = true; }
  get rotation() { return this._rotation; }
  set scale(v) { this._scale = vec3(v, [1, 1, 1], 0.0001, 1e6); this._dirty = true; }
  get scale() { return this._scale; }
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

export class Scene {
  constructor() {
    this.entities = new Map();
    this.roots = [];
    this.sky = { top: [0.18, 0.28, 0.42], bottom: [0.72, 0.78, 0.82], sun: [1, 0.96, 0.88], sunIntensity: 2.2, stars: 0 };
    this.fog = { density: 0.006, color: [0.65, 0.72, 0.78], height: 0.15 };
    this.nameCounters = {};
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
    if (props instanceof Entity) {
      this.entities.set(props.id, props);
      this.roots.push(props.id);
      this._kids = null;
      return props;
    }
    const e = new Entity(props);
    this.entities.set(e.id, e);
    this.roots.push(e.id);
    this._kids = null;
    return e;
  }
  remove(idOrEntity) {
    const id = typeof idOrEntity === 'object' ? idOrEntity.id : idOrEntity;
    const e = this.entities.get(id);
    if (!e) return false;
    // detach children to root, preserving them
    for (const c of this.entities.values()) {
      if (c.parent === id) c.parent = null;
    }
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
    this._kids = null;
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
  evaluate() {
    const byParent = new Map();
    for (const e of this.entities.values()) {
      if (!byParent.has(e.parent)) byParent.set(e.parent, []);
      byParent.get(e.parent).push(e);
    }
    const walk = (e, parentWorld, parentDirty) => {
      const dirty = parentDirty || e._dirty;
      if (dirty) {
        m4.fromTRS(e.local, e.position, e.rotation, e.scale);
        if (parentWorld) m4.mul(e.world, parentWorld, e.local);
        else e.world.set(e.local);
        e._dirty = false;
      }
      const kids = byParent.get(e.id);
      if (kids) for (const c of kids) walk(c, e.world, dirty);
    };
    for (const id of this.roots) {
      const e = this.entities.get(id);
      if (e) walk(e, null, false);
    }
  }
  /** World-space AABB from geometry bounds + world matrix. */
  worldAABB(e) {
    const g = e.mesh?.geo;
    if (!g) return null;
    // Animated rigs: use dynamic skinned bounds so fighters are never
    // falsely frustum-culled mid-jump or mid-combo.
    const rb = e.rig?.bounds;
    const [lo, hi] = rb && rb.min && rb.max ? [rb.min, rb.max] : g.aabb;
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
    const probes = [];
    const add = (pos, color, radius) => {
      if (probes.length >= 8) return;
      probes.push({ pos: vec3(pos), color: color.map((c) => Math.min(8, Math.max(0, c))), radius: num(radius, 6, 0.5, 80) });
    };
    for (const e of this.entities.values()) {
      if (!e.visible) continue;
      if (e.light && (e.light.type === 'point' || e.light.type === 'spot')) {
        add(m4.transformPoint(e.world, [0, 0, 0]), e.light.color.map((c) => c * e.light.intensity * 0.06), e.light.range || 12);
      }
      const m = e.mesh?.material;
      if (m && m.emissiveIntensity > 0.2) {
        const lum = m.emissive[0] + m.emissive[1] + m.emissive[2];
        if (lum > 0.05) add(m4.transformPoint(e.world, [0, 0, 0]), m.emissive.map((c) => c * m.emissiveIntensity * 0.5), 7);
      }
    }
    this._gi.probes = probes;
    this._gi.version++;
    return probes;
  }
}

export function makeEntity(props = {}) { return new Entity(props); }
