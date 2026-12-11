// Four.js — Three.js drop-in compatibility shim (v1.3.0).
//
// `createThreeShim()` returns a THREE-shaped namespace so an existing Three.js
// website or app can switch its import and run on the four.js engine
// (WebGPU -> WebGL 2 + Wasm speed core) with no other code changes:
//
//   // before
//   import * as THREE from 'three';
//   // after
//   import { createThreeShim } from '@ninjasin150/four.js/three-compat';
//   const THREE = createThreeShim();
//
// Provided: WebGLRenderer (render/setSize/setPixelRatio/setAnimationLoop/
// domElement/shadowMap/outputColorSpace), PerspectiveCamera, OrthographicCamera,
// Scene, Group, Mesh, lights, OrbitControls-style camera controls, Clock,
// Vector2/3/4, Quaternion, Euler, Color, Matrix4, TextureLoader, a GLTFLoader
// bridge (pluggable parser + minimal embedded-buffer .gltf support),
// AnimationMixer-lite, geometry factories, materials and the usual constants.
// The renderer converts your scene through importThreeScene/syncThreeScene
// every frame, so apps that mutate their scene keep working.

import { Renderer as FourRenderer } from './renderer.js';
import { WebGPURenderer, resolveBackend } from './webgpu.js';
import { m4, M4, num, clamp, quat as quatMath } from './math.js';
import { material as makeMaterial, Texture as FourTexture, MAT } from './materials.js';
import { importThreeScene, syncThreeScene, convertThreeGeometry } from './three-import.js';
import * as geo from './geometry.js';

const REVISION = 'four-1.3.0';

// ---------- math classes (three-compatible method surface) ----------

class Vector2 {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  set(x, y) { this.x = x; this.y = y; return this; }
  copy(v) { this.x = v.x; this.y = v.y; return this; }
  clone() { return new Vector2(this.x, this.y); }
  add(v) { this.x += v.x; this.y += v.y; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; return this; }
  length() { return Math.hypot(this.x, this.y); }
  normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
  toArray() { return [this.x, this.y]; }
}
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  divideScalar(s) { return this.multiplyScalar(s === 0 ? 0 : 1 / s); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() { return this.divideScalar(this.length() || 1); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  cross(v) { const { x, y, z } = this; this.x = y * v.z - z * v.y; this.y = z * v.x - x * v.z; this.z = x * v.y - y * v.x; return this; }
  crossVectors(a, b) { this.x = a.y * b.z - a.z * b.y; this.y = a.z * b.x - a.x * b.z; this.z = a.x * b.y - a.y * b.x; return this; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  applyQuaternion(q) {
    const { x, y, z } = this;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const ix = qw * x + qy * z - qz * y;
    const iy = qw * y + qz * x - qx * z;
    const iz = qw * z + qx * y - qy * x;
    const iw = -qx * x - qy * y - qz * z;
    this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return this;
  }
  applyMatrix4(m) {
    const e = m.elements;
    const w = 1 / (e[3] * this.x + e[7] * this.y + e[11] * this.z + e[15] || 1);
    this.x = (e[0] * this.x + e[4] * this.y + e[8] * this.z + e[12]) * w;
    this.y = (e[1] * this.x + e[5] * this.y + e[9] * this.z + e[13]) * w;
    this.z = (e[2] * this.x + e[6] * this.y + e[10] * this.z + e[14]) * w;
    return this;
  }
  setFromSpherical(s) {
    const sinPhi = Math.sin(s.phi);
    this.x = s.radius * sinPhi * Math.sin(s.theta);
    this.y = s.radius * Math.cos(s.phi);
    this.z = s.radius * sinPhi * Math.cos(s.theta);
    return this;
  }
  fromArray(a) { return this.set(a[0], a[1], a[2]); }
  toArray() { return [this.x, this.y, this.z]; }
  isVector3 = true;
}
class Vector4 {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  copy(v) { return this.set(v.x, v.y, v.z, v.w); }
  clone() { return new Vector4(this.x, this.y, this.z, this.w); }
  toArray() { return [this.x, this.y, this.z, this.w]; }
}
class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  copy(q) { return this.set(q.x, q.y, q.z, q.w); }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  identity() { return this.set(0, 0, 0, 1); }
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z, this.w) || 1;
    return this.set(this.x / l, this.y / l, this.z / l, this.w / l);
  }
  multiply(q) { const a = this, b = q; return this.set(
    a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  ); }
  premultiply(q) { const a = q, b = this; return this.set(
    a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  ); }
  slerp(q, t) {
    const r = quatMath.slerp([this.x, this.y, this.z, this.w], [q.x, q.y, q.z, q.w], clamp(t, 0, 1));
    return this.set(r[0], r[1], r[2], r[3]);
  }
  setFromAxisAngle(axis, rad) {
    const l = Math.hypot(axis.x, axis.y, axis.z) || 1;
    const s = Math.sin(rad / 2);
    return this.set((axis.x / l) * s, (axis.y / l) * s, (axis.z / l) * s, Math.cos(rad / 2));
  }
  setFromEuler(e) {
    const d = Math.PI / 180;
    const x = num(e?.x) * d * 0.5, y = num(e?.y) * d * 0.5, z = num(e?.z) * d * 0.5;
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return this.set(sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz);
  }
  setFromUnitVectors(from, to) {
    const a = from.clone().normalize(), b = to.clone().normalize();
    let d = a.dot(b);
    if (d > 0.999999) return this.identity();
    if (d < -0.999999) return this.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
    const axis = a.clone().cross(b).normalize();
    return this.setFromAxisAngle(axis, Math.acos(d));
  }
  toArray() { return [this.x, this.y, this.z, this.w]; }
  isQuaternion = true;
}
class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this.x = x; this.y = y; this.z = z; this.order = order; this.isEuler = true; }
  set(x, y, z, order = this.order) { this.x = x; this.y = y; this.z = z; if (order) this.order = order; return this; }
  copy(e) { return this.set(e.x, e.y, e.z, e.order); }
  clone() { return new Euler(this.x, this.y, this.z, this.order); }
  setFromQuaternion(q, order = this.order) {
    const [x, y, z, w] = [q.x, q.y, q.z, q.w];
    const sinp = 2 * (w * y - z * x);
    const pitch = Math.abs(sinp) >= 0.999999 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    this.x = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y));
    this.y = pitch;
    this.z = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z));
    this.order = order;
    return this;
  }
  fromArray(a) { return this.set(a[0], a[1], a[2]); }
  toArray() { return [this.x, this.y, this.z, this.order]; }
}
class Color {
  constructor(c = 0xffffff, g, b) {
    this.r = 1; this.g = 1; this.b = 1;
    if (g !== undefined) this.setRGB(c, g, b);
    else this.set(c);
    this.isColor = true;
  }
  set(c) {
    if (c && typeof c.toArray === 'function') { const [r, g, b] = c.toArray(); return this.setRGB(r, g, b); }
    if (c && c.isColor) return this.setRGB(c.r, c.g, c.b);
    if (typeof c === 'number' && Number.isFinite(c)) return this.setHex(c);
    if (typeof c === 'string') {
      let s = c.trim().replace('#', '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      if (/^[0-9a-f]{6}$/i.test(s)) return this.setHex(parseInt(s, 16));
    }
    return this;
  }
  setHex(hex) { return this.setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255); }
  setRGB(r, g, b) { this.r = clamp(r, 0, 1); this.g = clamp(g, 0, 1); this.b = clamp(b, 0, 1); return this; }
  getHex() { return (Math.round(this.r * 255) << 16) | (Math.round(this.g * 255) << 8) | Math.round(this.b * 255); }
  getHexString() { return this.getHex().toString(16).padStart(6, '0'); }
  copy(c) { return this.setRGB(c.r, c.g, c.b); }
  clone() { return new Color(this.r, this.g, this.b); }
  toArray() { return [this.r, this.g, this.b]; }
}
class Matrix4 {
  constructor() { this.elements = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); this.isMatrix4 = true; }
  identity() { m4.identity(this.elements); return this; }
  copy(m) { this.elements.set(m.elements); return this; }
  clone() { return new Matrix4().copy(this); }
  fromArray(a) { this.elements.set(a.slice(0, 16)); return this; }
  toArray() { return [...this.elements]; }
  setPosition(v, y, z) {
    const e = this.elements;
    if (y !== undefined) { e[12] = v; e[13] = y; e[14] = z; }
    else { e[12] = v.x; e[13] = v.y; e[14] = v.z; }
    return this;
  }
  makeRotationFromQuaternion(q) {
    const [x, y, z, w] = [q.x, q.y, q.z, q.w];
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const e = this.elements;
    e[0] = 1 - (yy + zz); e[1] = xy + wz; e[2] = xz - wy; e[3] = 0;
    e[4] = xy - wz; e[5] = 1 - (xx + zz); e[6] = yz + wx; e[7] = 0;
    e[8] = xz + wy; e[9] = yz - wx; e[10] = 1 - (xx + yy); e[11] = 0;
    e[12] = 0; e[13] = 0; e[14] = 0; e[15] = 1;
    return this;
  }
  compose(position, quaternion, scale) {
    this.makeRotationFromQuaternion(quaternion);
    const e = this.elements;
    e[0] *= scale.x; e[1] *= scale.x; e[2] *= scale.x;
    e[4] *= scale.y; e[5] *= scale.y; e[6] *= scale.y;
    e[8] *= scale.z; e[9] *= scale.z; e[10] *= scale.z;
    e[12] = position.x; e[13] = position.y; e[14] = position.z;
    return this;
  }
  multiplyMatrices(a, b) { m4.mul(this.elements, a.elements, b.elements); return this; }
  premultiply(m) { return this.multiplyMatrices(m, this); }
  multiply(m) { return this.multiplyMatrices(this, m); }
  invert() { m4.invert(this.elements, this.elements); return this; }
  invertTo(target) { return target.copy(this).invert(); }
  makePerspective(fovY, aspect, near, far) { m4.perspective(this.elements, fovY, aspect, near, far); return this; }
  makeOrthographic(l, r, b, t, n, f) { m4.ortho(this.elements, l, r, b, t, n, f); return this; }
  lookAt(eye, target, up) { m4.lookAt(this.elements, [eye.x, eye.y, eye.z], [target.x, target.y, target.z], [up.x, up.y, up.z]); return this; }
}

// ---------- scene graph ----------

/** Euler that keeps its owner's quaternion in sync (guarded, no recursion). */
class SyncEuler extends Euler {
  constructor(owner) { super(); this.__owner = owner; }
  _sync() {
    const o = this.__owner;
    if (o && !o.__syncing) { o.__syncing = true; o.quaternion.setFromEuler(this); o.__syncing = false; }
  }
  set(x, y, z, order) { const r = super.set(x, y, z, order); this._sync(); return r; }
  copy(e) { const r = super.copy(e); this._sync(); return r; }
}
/** Quaternion that keeps its owner's euler in sync (guarded, no recursion). */
class SyncQuaternion extends Quaternion {
  constructor(owner) { super(); this.__owner = owner; }
  _sync() {
    const o = this.__owner;
    if (o && !o.__syncing) { o.__syncing = true; o.rotation.setFromQuaternion(this); o.__syncing = false; }
  }
  set(x, y, z, w) { const r = super.set(x, y, z, w); this._sync(); return r; }
  copy(q) { const r = super.copy(q); this._sync(); return r; }
}

class Object3D {
  constructor(props = {}) {
    this.name = props.name || '';
    this.type = props.type || 'Object3D';
    this.position = new Vector3();
    this.rotation = new SyncEuler(this);
    this.quaternion = new SyncQuaternion(this);
    this.scale = new Vector3(1, 1, 1);
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.castShadow = false;
    this.receiveShadow = false;
    this.matrix = new Matrix4();
    this.matrixWorld = new Matrix4();
    this.matrixAutoUpdate = true;
    this.matrixWorldAutoUpdate = true;
    this.up = new Vector3(0, 1, 0);
    this.isObject3D = true;
    this.userData = props.userData || {};
    this.__syncing = false;
  }
  add(...objs) {
    for (const o of objs) {
      if (!o || !o.isObject3D) continue;
      o.parent?.remove?.(o);
      o.parent = this;
      this.children.push(o);
    }
    return this;
  }
  remove(...objs) {
    for (const o of objs) {
      const i = this.children.indexOf(o);
      if (i >= 0) { this.children.splice(i, 1); o.parent = null; }
    }
    return this;
  }
  clear() { this.children.length = 0; return this; }
  getObjectByName(name) {
    if (this.name === name) return this;
    for (const c of this.children) { const f = c.getObjectByName?.(name); if (f) return f; }
    return null;
  }
  traverse(cb) {
    cb(this);
    for (const c of this.children) c.traverse?.(cb);
  }
  updateMatrix() {
    this.matrix.compose(this.position, this.quaternion, this.scale);
    return this;
  }
  updateMatrixWorld(force = false) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (force || this.matrixWorldAutoUpdate) {
      if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      else this.matrixWorld.copy(this.matrix);
    }
    for (const c of this.children) c.updateMatrixWorld?.(force || this.matrixWorldAutoUpdate);
    return this;
  }
  lookAt(x, y, z) {
    const target = x instanceof Vector3 ? x : new Vector3(x, y, z);
    const eye = this.position;
    // four's m4.lookAt returns a VIEW rotation (camera axes as rows); the
    // object's world rotation is its transpose — read transposed indices.
    const m = m4.lookAt(M4(), [eye.x, eye.y, eye.z], [target.x, target.y, target.z], [this.up.x, this.up.y, this.up.z]);
    const r00 = m[0], r01 = m[1], r02 = m[2];
    const r10 = m[4], r11 = m[5], r12 = m[6];
    const r20 = m[8], r21 = m[9], r22 = m[10];
    const tr = r00 + r11 + r22;
    let qx, qy, qz, qw;
    if (tr > 0) {
      const s = Math.sqrt(tr + 1) * 2;
      qw = 0.25 * s; qx = (r21 - r12) / s; qy = (r02 - r20) / s; qz = (r10 - r01) / s;
    } else if (r00 > r11 && r00 > r22) {
      const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
      qw = (r21 - r12) / s; qx = 0.25 * s; qy = (r01 + r10) / s; qz = (r02 + r20) / s;
    } else if (r11 > r22) {
      const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
      qw = (r02 - r20) / s; qx = (r01 + r10) / s; qy = 0.25 * s; qz = (r12 + r21) / s;
    } else {
      const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
      qw = (r10 - r01) / s; qx = (r02 + r20) / s; qy = (r12 + r21) / s; qz = 0.25 * s;
    }
    const l = Math.hypot(qx, qy, qz, qw) || 1;
    this.quaternion.set(qx / l, qy / l, qz / l, qw / l);
    this.rotation.setFromQuaternion(this.quaternion);
    return this;
  }
}

class Group extends Object3D {
  constructor(props = {}) { super({ ...props, type: 'Group' }); this.isGroup = true; }
}

class Scene extends Object3D {
  constructor() {
    super({ type: 'Scene' });
    this.isScene = true;
    this.background = null;
    this.fog = null;
    this.environment = null;
    this.overrideMaterial = null;
  }
}

class Mesh extends Object3D {
  constructor(geometry = null, material = null) {
    super({ type: 'Mesh' });
    this.isMesh = true;
    this.geometry = geometry;
    this.material = material;
  }
}
class SkinnedMesh extends Mesh {
  constructor(geometry, material) { super(geometry, material); this.isSkinnedMesh = true; this.type = 'SkinnedMesh'; }
}
class InstancedMesh extends Mesh {
  constructor(geometry, material, count = 0) {
    super(geometry, material);
    this.isInstancedMesh = true;
    this.type = 'InstancedMesh';
    this.count = count;
    this.instanceMatrix = { array: new Float32Array(count * 16), itemSize: 16, count };
  }
  setMatrixAt(i, m) { this.instanceMatrix.array.set(m.elements ?? m, i * 16); return this; }
  getMatrixAt(i, target) { target.fromArray?.(this.instanceMatrix.array, i * 16); return target; }
}
class Line extends Object3D {
  constructor(geometry = null, material = null) { super({ type: 'Line' }); this.isLine = true; this.geometry = geometry; this.material = material; }
}
class Points extends Object3D {
  constructor(geometry = null, material = null) { super({ type: 'Points' }); this.isPoints = true; this.geometry = geometry; this.material = material; }
}
class Sprite extends Object3D {
  constructor(material = null) { super({ type: 'Sprite' }); this.isSprite = true; this.material = material; }
}

class Camera extends Object3D {
  constructor() {
    super({ type: 'Camera' });
    this.isCamera = true;
    this.projectionMatrix = new Matrix4();
    this.matrixWorldInverse = new Matrix4();
    this.near = 0.1;
    this.far = 800;
  }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
    this.matrixWorldInverse.copy(this.matrixWorld).invert();
    return this;
  }
}
class PerspectiveCamera extends Camera {
  constructor(fov = 55, aspect = 1, near = 0.1, far = 800) {
    super();
    this.isPerspectiveCamera = true;
    this.type = 'PerspectiveCamera';
    this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
    this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    m4.perspective(this.projectionMatrix.elements, (this.fov * Math.PI) / 180, this.aspect || 1, this.near, this.far);
  }
}
class OrthographicCamera extends Camera {
  constructor(left = -10, right = 10, top = 10, bottom = -10, near = 0.1, far = 800) {
    super();
    this.isOrthographicCamera = true;
    this.type = 'OrthographicCamera';
    this.left = left; this.right = right; this.top = top; this.bottom = bottom;
    this.near = near; this.far = far;
    this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    m4.ortho(this.projectionMatrix.elements, this.left, this.right, this.bottom, this.top, this.near, this.far);
  }
}

class AmbientLight extends Object3D {
  constructor(color, intensity = 1) { super({ type: 'AmbientLight' }); this.isLight = true; this.isAmbientLight = true; this.color = new Color(color ?? 0xffffff); this.intensity = intensity; }
}
class DirectionalLight extends Object3D {
  constructor(color, intensity = 1) {
    super({ type: 'DirectionalLight' });
    this.isLight = true; this.isDirectionalLight = true;
    this.color = new Color(color ?? 0xffffff);
    this.intensity = intensity;
    this.target = new Object3D();
    this.shadow = { camera: {}, mapSize: { width: 2048, height: 2048 }, bias: 0 };
  }
}
class PointLight extends Object3D {
  constructor(color, intensity = 1, distance = 0) { super({ type: 'PointLight' }); this.isLight = true; this.isPointLight = true; this.color = new Color(color ?? 0xffffff); this.intensity = intensity; this.distance = distance; this.decay = 2; }
}
class SpotLight extends Object3D {
  constructor(color, intensity = 1, distance = 0, angle = Math.PI / 6) { super({ type: 'SpotLight' }); this.isLight = true; this.isSpotLight = true; this.color = new Color(color ?? 0xffffff); this.intensity = intensity; this.distance = distance; this.angle = angle; }
}
class HemisphereLight extends Object3D {
  constructor(skyColor, groundColor, intensity = 1) { super({ type: 'HemisphereLight' }); this.isLight = true; this.isHemisphereLight = true; this.color = new Color(skyColor ?? 0xffffff); this.groundColor = new Color(groundColor ?? 0x444444); this.intensity = intensity; }
}

// ---------- materials & geometries ----------

class MeshStandardMaterial {
  constructor(props = {}) {
    this.isMeshStandardMaterial = true;
    this.type = 'MeshStandardMaterial';
    this.color = new Color(props.color ?? 0xffffff);
    this.metalness = props.metalness ?? 0;
    this.roughness = props.roughness ?? 1;
    this.map = props.map ?? null;
    this.emissive = new Color(props.emissive ?? 0x000000);
    this.emissiveIntensity = props.emissiveIntensity ?? 1;
    this.opacity = props.opacity ?? 1;
    this.transparent = props.transparent ?? false;
    this.side = props.side ?? 0;
    this.name = props.name || '';
    this.userData = {};
  }
}
class MeshPhysicalMaterial extends MeshStandardMaterial {
  constructor(props = {}) { super(props); this.isMeshPhysicalMaterial = true; this.type = 'MeshPhysicalMaterial'; this.clearcoat = props.clearcoat ?? 0; }
}
class MeshBasicMaterial extends MeshStandardMaterial {
  constructor(props = {}) { super(props); this.isMeshBasicMaterial = true; this.type = 'MeshBasicMaterial'; }
}
class MeshPhongMaterial extends MeshStandardMaterial {
  constructor(props = {}) { super({ ...props, roughness: 1 - Math.min(1, (props.shininess ?? 30) / 120) }); this.isMeshPhongMaterial = true; this.type = 'MeshPhongMaterial'; this.shininess = props.shininess ?? 30; }
}
class SpriteMaterial extends MeshBasicMaterial {
  constructor(props = {}) { super(props); this.isSpriteMaterial = true; }
}
class LineBasicMaterial extends MeshBasicMaterial {
  constructor(props = {}) { super(props); this.isLineBasicMaterial = true; }
}

class BufferAttribute {
  constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; this.isBufferAttribute = true; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
}
class BufferGeometry {
  constructor() {
    this.isBufferGeometry = true;
    this.type = 'BufferGeometry';
    this.attributes = {};
    this.index = null;
    this.userData = {};
  }
  setAttribute(name, attr) { this.attributes[name] = attr; return this; }
  setIndex(index) {
    if (Array.isArray(index)) this.index = { array: index.length > 65535 ? new Uint32Array(index) : new Uint16Array(index), count: index.length };
    else this.index = index;
    return this;
  }
  computeBoundingSphere() { this.boundingSphere = { radius: 1 }; return this; }
}

// geometry factories — real functions so `new THREE.BoxGeometry()` works
function BoxGeometry(w = 1, h = 1, d = 1) { return wrapGeo(geo.cube(w, h, d)); }
function SphereGeometry(r = 0.5, seg = 24, rings = 16) { return wrapGeo(geo.uvSphere(r, seg, rings)); }
function PlaneGeometry(w = 1, h = 1, s = 1) { return wrapGeo(geo.plane(w, h, s)); }
function CylinderGeometry(r = 0.5, h = 1, seg = 24) { return wrapGeo(geo.cylinder(r, h, seg)); }
function ConeGeometry(r = 0.5, h = 1, seg = 24) { return wrapGeo(geo.cone(r, h, seg)); }
function TorusGeometry(R = 0.5, r = 0.18) { return wrapGeo(geo.torus(R, r)); }
function TorusKnotGeometry(R = 0.42, r = 0.13) { return wrapGeo(geo.torusKnot(R, r)); }
function IcosahedronGeometry(r = 0.5, sub = 2) { return wrapGeo(geo.icosphere(r, sub)); }
function wrapGeo(g) {
  // expose a three-flavored view over a four.js geo object
  const bg = new BufferGeometry();
  bg.setAttribute('position', new BufferAttribute(g.positions, 3));
  bg.setAttribute('normal', new BufferAttribute(g.normals, 3));
  bg.setAttribute('uv', new BufferAttribute(g.uvs, 2));
  bg.setIndex({ array: g.indices, count: g.indices.length });
  bg.__fourGeo = g;
  return bg;
}

class Clock {
  constructor(autoStart = true) {
    this.autoStart = autoStart;
    this.startTime = 0;
    this.oldTime = 0;
    this.elapsedTime = 0;
    this.running = false;
    this.isClock = true;
  }
  start() {
    this.startTime = performance.now() / 1000;
    this.oldTime = this.startTime;
    this.elapsedTime = 0;
    this.running = true;
  }
  stop() { this.getElapsedTime(); this.running = false; }
  getDelta() {
    let d = 0;
    if (this.autoStart && !this.running) { this.start(); return 0; }
    if (this.running) {
      const now = performance.now() / 1000;
      d = Math.max(0, now - this.oldTime);
      this.oldTime = now;
      this.elapsedTime += d;
    }
    return Math.min(d, 0.1);
  }
  getElapsedTime() { this.getDelta(); return this.elapsedTime; }
}

class TextureLoader {
  load(url, onLoad, _onProgress, onError) {
    const tex = new FourTexture(url);
    const poll = setInterval(() => {
      if (tex.ready) { clearInterval(poll); onLoad?.(tex); }
    }, 60);
    setTimeout(() => clearInterval(poll), 30000);
    if (onError) tex.onerror = () => { clearInterval(poll); onError(new Error(`texture failed: ${url}`)); };
    tex.__isThreeTexture = true;
    return tex;
  }
}
class Texture extends FourTexture {
  constructor(image) { super(image); this.__isThreeTexture = true; }
}

class AnimationMixer {
  constructor(root) { this.root = root; this.clips = new Map(); this.time = 0; }
  clipAction(name, fn) {
    if (typeof name === 'object' && name?.name) name = name.name;
    const action = {
      name,
      timeScale: 1,
      playing: false,
      play() { this.playing = true; return this; },
      stop() { this.playing = false; return this; },
      setEffectiveTimeScale(s) { this.timeScale = s; return this; },
    };
    if (typeof fn === 'function') this.clips.set(name, { fn, action });
    else this.clips.set(name, this.clips.get(name)?.fn ? this.clips.get(name) : { fn: null, action });
    return action;
  }
  update(dt) {
    this.time += dt;
    for (const [, entry] of this.clips) {
      if (entry.action.playing && typeof entry.fn === 'function') entry.fn(this.root, dt);
    }
    return this;
  }
}

/**
 * GLTFLoader bridge. Two ways to use it:
 * 1. Inject a real three GLTFLoader: createThreeShim({ GLTFLoader: RealLoader })
 *    — gltf.scene trees (real three Object3Ds) convert via importThreeScene.
 * 2. Standalone: loads JSON .gltf files with embedded base64 buffers and
 *    builds shim Object3D trees (meshes, materials, node transforms).
 *    Binary .glb and external buffers need the injected loader.
 */
class GLTFLoader {
  constructor() { this.crossOrigin = 'anonymous'; }
  async loadAsync(url) { return new Promise((resolve, reject) => this.load(url, resolve, undefined, reject)); }
  load(url, onLoad, onProgress, onError) {
    const fail = (m) => onError?.(new Error(m));
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
      .then(async (text) => {
        if (text.startsWith('glTF')) return fail('.glb (binary) needs an injected parser — createThreeShim({ GLTFLoader: RealGLTFLoader })');
        let gltf;
        try { gltf = JSON.parse(text); } catch (e) { return fail(`invalid glTF JSON: ${e.message}`); }
        try {
          const scene = parseGltfJson(gltf, url, fail);
          onLoad({ scene, animations: gltf.animations || [], json: gltf });
        } catch (e) { fail(e.message); }
      })
      .catch((e) => fail(e.message || String(e)));
  }
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function parseGltfJson(gltf, url, fail) {
  const comp = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const ncomp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const buffers = (gltf.buffers || []).map((b) => {
    if (b.uri?.startsWith('data:')) {
      const b64 = b.uri.slice(b.uri.indexOf(',') + 1);
      return base64ToBytes(b64).buffer;
    }
    return null; // external buffers unsupported standalone
  });
  const accessor = (ai) => {
    const a = gltf.accessors[ai];
    const bv = gltf.bufferViews[a.bufferView];
    const buf = buffers[bv.buffer];
    if (!buf) throw new Error('external glTF buffers need an injected GLTFLoader');
    const n = ncomp[a.type];
    const T = comp[a.componentType];
    const get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
    const bytesPer = T.BYTES_PER_ELEMENT;
    const tight = bytesPer * n;
    const stride = bv.byteStride && bv.byteStride !== tight ? bv.byteStride : tight;
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const out = new Float32Array(a.count * n);
    const dv = new DataView(buf);
    for (let i = 0; i < a.count; i++) {
      for (let k = 0; k < n; k++) out[i * n + k] = dv[get](off + i * stride + k * bytesPer, true);
    }
    return out;
  };
  const root = new Group();
  root.name = gltf.scenes?.[gltf.scene || 0]?.name || 'GLTF';
  const nodeMap = [];
  const buildNode = (ni) => {
    const n = gltf.nodes[ni];
    const node = n.mesh !== undefined ? new Mesh() : new Group();
    node.name = n.name || '';
    if (n.matrix) node.matrix.fromArray(n.matrix);
    else {
      if (n.translation) node.position.fromArray(n.translation);
      if (n.rotation) node.quaternion.fromArray(n.rotation);
      if (n.scale) node.scale.fromArray(n.scale);
      node.updateMatrix();
    }
    if (n.mesh !== undefined) {
      const meshDef = gltf.meshes[n.mesh];
      const prim = meshDef.primitives?.[0];
      if (prim) {
        const g = new BufferGeometry();
        const attrs = prim.attributes || {};
        if (attrs.POSITION !== undefined) g.setAttribute('position', new BufferAttribute(accessor(attrs.POSITION), 3));
        if (attrs.NORMAL !== undefined) g.setAttribute('normal', new BufferAttribute(accessor(attrs.NORMAL), 3));
        if (attrs.TEXCOORD_0 !== undefined) g.setAttribute('uv', new BufferAttribute(accessor(attrs.TEXCOORD_0), 2));
        if (prim.indices !== undefined) {
          const raw = accessor(prim.indices);
          const idx = raw.length > 65535 ? new Uint32Array(raw) : new Uint16Array(raw);
          g.setIndex({ array: idx, count: idx.length });
        }
        node.geometry = g;
        const matDef = prim.material !== undefined ? gltf.materials?.[prim.material] : null;
        if (matDef) {
          const pbr = matDef.pbrMetallicRoughness || {};
          node.material = new MeshStandardMaterial({
            color: pbr.baseColorFactor ? new Color(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]) : 0xffffff,
            metalness: pbr.metallicFactor ?? 1,
            roughness: pbr.roughnessFactor ?? 1,
            emissive: matDef.emissiveFactor ? new Color(matDef.emissiveFactor[0], matDef.emissiveFactor[1], matDef.emissiveFactor[2]) : 0x000000,
            opacity: pbr.baseColorFactor ? pbr.baseColorFactor[3] : 1,
            transparent: pbr.baseColorFactor ? pbr.baseColorFactor[3] < 1 : false,
          });
        }
      }
    }
    nodeMap[ni] = node;
    for (const ci of n.children || []) node.add(buildNode(ci));
    return node;
  };
  for (const ni of gltf.scenes?.[gltf.scene || 0]?.nodes || []) root.add(buildNode(ni));
  return root;
}

/**
 * OrbitControls-style camera controls (mouse + touch + wheel + damping).
 * Cameras need to be inside a scene the shim renderer drives; update() should
 * be called every frame (call renderer.render after it, like three.js).
 */
class OrbitControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement || (typeof document !== 'undefined' ? document : null);
    this.target = new Vector3();
    this.enableDamping = false;
    this.dampingFactor = 0.05;
    this.rotateSpeed = 1;
    this.zoomSpeed = 1;
    this.minDistance = 0;
    this.maxDistance = Infinity;
    this.minPolarAngle = 0;
    this.maxPolarAngle = Math.PI;
    this.enablePan = true;
    this.enabled = true;
    this._sph = { radius: 10, theta: 0, phi: Math.PI / 3 };
    this._dSph = { theta: 0, phi: 0, radius: 0 };
    this._pan = new Vector3();
    this._dragging = false;
    this._px = 0; this._py = 0; this._btn = 0;
    this._bound = null;
    this.update();
    this._bind();
  }
  _bind() {
    const dom = this.domElement;
    if (!dom || typeof dom.addEventListener !== 'function') return;
    const down = (e) => { if (!this.enabled) return; this._dragging = true; this._btn = e.button; this._px = e.clientX; this._py = e.clientY; };
    const move = (e) => {
      if (!this._dragging || !this.enabled) return;
      const dx = e.clientX - this._px, dy = e.clientY - this._py;
      this._px = e.clientX; this._py = e.clientY;
      if (this._btn === 0) {
        this._dSph.theta -= (2 * Math.PI * dx) / dom.clientHeight / this.rotateSpeed;
        this._dSph.phi -= (2 * Math.PI * dy) / dom.clientHeight / this.rotateSpeed;
      } else if (this.enablePan) {
        const panX = -dx * (this._sph.radius / dom.clientHeight);
        const panY = dy * (this._sph.radius / dom.clientHeight);
        const right = new Vector3(Math.cos(this._sph.theta), 0, -Math.sin(this._sph.theta));
        this._pan.addScaledVector(right, panX);
        this._pan.y += panY;
      }
    };
    const up = () => { this._dragging = false; };
    const wheel = (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this._dSph.radius += e.deltaY * 0.01 * this.zoomSpeed;
    };
    dom.addEventListener('pointerdown', down);
    (typeof window !== 'undefined' ? window : dom).addEventListener('pointermove', move);
    (typeof window !== 'undefined' ? window : dom).addEventListener('pointerup', up);
    dom.addEventListener('wheel', wheel, { passive: false });
    this._bound = { dom, down, move, up, wheel };
  }
  update() {
    // damping
    if (this.enableDamping) {
      const f = 1 - this.dampingFactor;
      this._dSph.theta *= f; this._dSph.phi *= f; this._dSph.radius *= f;
      this._pan.multiplyScalar(f);
    }
    const sph = this._sph;
    sph.theta += this._dSph.theta;
    sph.phi = clamp(sph.phi + this._dSph.phi, this.minPolarAngle, this.maxPolarAngle);
    sph.radius = clamp(sph.radius * Math.exp(this._dSph.radius), this.minDistance, this.maxDistance);
    const sinPhi = Math.sin(sph.phi);
    const offset = new Vector3(
      sph.radius * sinPhi * Math.sin(sph.theta),
      sph.radius * Math.cos(sph.phi),
      sph.radius * sinPhi * Math.cos(sph.theta),
    );
    const pos = this.target.clone().add(offset).add(this._pan);
    this.camera.position.copy(pos);
    this.camera.lookAt(this.target.clone().add(this._pan));
    return this;
  }
  dispose() {
    if (this._bound) {
      const { dom, down, move, up, wheel } = this._bound;
      dom.removeEventListener('pointerdown', down);
      (typeof window !== 'undefined' ? window : dom).removeEventListener('pointermove', move);
      (typeof window !== 'undefined' ? window : dom).removeEventListener('pointerup', up);
      dom.removeEventListener('wheel', wheel);
      this._bound = null;
    }
  }
}

class Fog {
  constructor(color = 0x8899aa, near = 10, far = 200) {
    this.isFog = true;
    this.color = new Color(color);
    this.near = near;
    this.far = far;
  }
}
class FogExp2 {
  constructor(color = 0x8899aa, density = 0.05) {
    this.isFogExp2 = true;
    this.color = new Color(color);
    this.density = density;
  }
}

/**
 * WebGLRenderer — the drop-in renderer. Options: { canvas, antialias }.
 * render(scene, camera) converts + syncs the three graph through
 * importThreeScene/syncThreeScene and draws with the four.js pipeline.
 */
class WebGLRenderer {
  constructor(opts = {}) {
    let canvas = opts.canvas;
    if (!canvas && typeof document !== 'undefined') {
      canvas = document.createElement('canvas');
      canvas.style.display = 'block';
    }
    this.domElement = canvas;
    this.isWebGLRenderer = true;
    this.shadowMap = { enabled: false, type: 0 };
    this.outputColorSpace = 'srgb';
    this.toneMapping = 0;
    this.toneMappingExposure = 1;
    this.autoClear = true;
    this.info = { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } };
    this.capabilities = { isWebGL2: true, getMaxAnisotropy: () => 4 };
    this._pixelRatio = 1;
    this._size = { width: 800, height: 600 };
    this._contexts = new WeakMap(); // shim Scene -> { fourScene, map, report }
    this._cameras = new WeakMap(); // shim Camera -> four Camera
    this._renderer = null;
    this._loopFn = null;
    this._clock = new Clock();
    this._clearColor = null;
    if (canvas) this._ensureBackend();
  }
  _ensureBackend() {
    if (this._renderer || this._booting || !this.domElement) return;
    const env = typeof navigator !== 'undefined' ? navigator : null;
    const choice = resolveBackend({}, env);
    if (choice === 'webgpu') {
      // async WebGPU boot; while it runs no context is grabbed (a canvas holds
      // exactly one context type) and render() stays silent.
      this._booting = true;
      WebGPURenderer.create(this.domElement, {}, env)
        .then((gpu) => { this._renderer = gpu; this._backendUsed = 'webgpu'; this._booting = false; })
        .catch(() => {
          this._booting = false;
          if (!this._renderer) {
            this._renderer = new FourRenderer(this.domElement, { antialias: false, preserveDrawingBuffer: true });
            this._backendUsed = 'webgl2';
            if (this._renderer.noGL) this._renderer = null; // retry on each render
          }
        });
    }
    if (!this._renderer && !this._booting) {
      this._renderer = new FourRenderer(this.domElement, { antialias: false, preserveDrawingBuffer: true });
      this._backendUsed = 'webgl2';
      if (this._renderer.noGL) this._renderer = null; // retry on each render
    }
  }
  setSize(width, height, updateStyle = true) {
    this._size.width = width; this._size.height = height;
    if (this.domElement) {
      this.domElement.width = Math.floor(width * this._pixelRatio);
      this.domElement.height = Math.floor(height * this._pixelRatio);
      if (updateStyle && typeof this.domElement.style === 'object') {
        this.domElement.style.width = `${width}px`;
        this.domElement.style.height = `${height}px`;
      }
    }
    return this;
  }
  setPixelRatio(v) { this._pixelRatio = Math.max(0.1, num(v, 1, 0.1, 4)); this.setSize(this._size.width, this._size.height, false); return this; }
  getSize(out) { if (out) { out.x = this._size.width; out.y = this._size.height; return out; } return new Vector2(this._size.width, this._size.height); }
  getPixelRatio() { return this._pixelRatio; }
  setClearColor(color, alpha = 1) { this._clearColor = { color, alpha }; return this; }
  clear() { return this; }
  render(scene, camera) {
    if (!scene?.isScene) throw new Error('WebGLRenderer.render: a shim Scene is required');
    let ctx = this._contexts.get(scene);
    if (!ctx) {
      const imported = importThreeScene(scene);
      ctx = { fourScene: imported.scene, map: imported.map, report: imported.report };
      this._contexts.set(scene, ctx);
    }
    syncThreeScene(scene, { scene: ctx.fourScene, map: ctx.map, report: ctx.report });
    // camera sync
    let fourCam = this._cameras.get(camera);
    if (!fourCam) {
      fourCam = {
        fov: 55, aspect: 1, near: 0.1, far: 800,
        pos: [0, 2, 10], target: [0, 0, 0],
        view: M4(), proj: M4(), isOrtho: false, ortho: null,
      };
      this._cameras.set(camera, fourCam);
    }
    const w = this.domElement ? this.domElement.width || this._size.width : this._size.width;
    const h = this.domElement ? this.domElement.height || this._size.height : this._size.height;
    if (camera.isOrthographicCamera) {
      fourCam.isOrtho = true;
      fourCam.ortho = { l: camera.left, r: camera.right, b: camera.bottom, t: camera.top, n: camera.near, f: camera.far };
      m4.ortho(fourCam.proj, camera.left, camera.right, camera.bottom, camera.top, camera.near, camera.far);
    } else {
      fourCam.isOrtho = false;
      fourCam.fov = num(camera.fov, 55, 8, 150);
      fourCam.aspect = w / Math.max(1, h);
      fourCam.near = num(camera.near, 0.1, 0.001, 100);
      fourCam.far = num(camera.far, 800, fourCam.near + 0.1, 1e5);
      m4.perspective(fourCam.proj, (fourCam.fov * Math.PI) / 180, fourCam.aspect, fourCam.near, fourCam.far);
    }
    camera.updateMatrixWorld?.();
    const e = camera.matrixWorld.elements;
    fourCam.pos = [e[12], e[13], e[14]];
    // forward = -Z column of the world matrix
    const fx = -e[8], fy = -e[9], fz = -e[10];
    fourCam.target = [fourCam.pos[0] + fx, fourCam.pos[1] + fy, fourCam.pos[2] + fz];
    m4.lookAt(fourCam.view, fourCam.pos, fourCam.target, [0, 1, 0]);
    if (camera.isPerspectiveCamera) camera.matrixWorldInverse?.copy?.(camera.matrixWorld).invert?.();
    // scene-level settings live-sync
    if (scene.fog) {
      ctx.fourScene.fog = scene.fog.isFogExp2
        ? { density: Math.min(0.2, scene.fog.density * 0.12), color: scene.fog.color.toArray(), height: 0.15 }
        : { density: Math.min(0.2, 1.2 / Math.max(1, scene.fog.far - scene.fog.near)), color: scene.fog.color.toArray(), height: 0.15 };
    }
    if (scene.background && scene.background.isColor) ctx.fourScene.background = scene.background.toArray();
    if (!this._renderer && !this._booting) this._ensureBackend();
    const r = this._renderer;
    if (!r) { this.info.render.calls = 0; return; } // backend still booting — stay silent
    const state = {
      shadows: this.shadowMap.enabled,
      shadowSize: 2048, shadowExtent: 42,
      bloom: false, ssao: false, ssr: false, volumetric: false, fxaa: false, gi: false,
      exposure: this.toneMappingExposure || 1,
      vignette: 0, grain: 0, chromatic: 0,
      resolutionScale: 1, time: this._clock.getElapsedTime(),
      culling: true, batching: true, lod: false, fogScale: 1, sky: !scene.background,
    };
    r.render(ctx.fourScene, { view: fourCam.view, proj: fourCam.proj, pos: fourCam.pos }, state);
    this.info.render.calls = r.stats.drawCalls;
    this.info.render.triangles = r.stats.tris;
  }
  setAnimationLoop(fn) {
    this._loopFn = fn;
    if (fn && typeof requestAnimationFrame === 'function') {
      const tick = (t) => {
        if (this._loopFn !== fn) return;
        fn(t, { renderer: this });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    return this;
  }
  stopAnimationLoop() { this._loopFn = null; return this; }
  dispose() {
    this._renderer?.dispose?.();
    this._renderer = null;
    this._loopFn = null;
  }
}

/**
 * Build the full THREE-shaped namespace.
 * injections: { GLTFLoader: RealGLTFLoader, THREE: RealTHREE } — optional.
 */
export function createThreeShim(injections = {}) {
  const THREE = {
    REVISION,
    // math
    Vector2, Vector3, Vector4, Quaternion, Euler, Color, Matrix4, Clock,
    // scene graph
    Scene, Group, Object3D, Mesh, SkinnedMesh, InstancedMesh, Line, Points, Sprite,
    Camera, PerspectiveCamera, OrthographicCamera,
    AmbientLight, DirectionalLight, PointLight, SpotLight, HemisphereLight,
    // materials
    MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, MeshPhongMaterial, SpriteMaterial, LineBasicMaterial,
    // geometry
    BufferGeometry, BufferAttribute, BoxGeometry, SphereGeometry, PlaneGeometry,
    CylinderGeometry, ConeGeometry, TorusGeometry, TorusKnotGeometry, IcosahedronGeometry,
    // renderer & controls & loaders
    WebGLRenderer, OrbitControls, TextureLoader, Texture, AnimationMixer, GLTFLoader: injections.GLTFLoader || GLTFLoader,
    Fog, FogExp2,
    // constants
    FrontSide: 0, BackSide: 1, DoubleSide: 2,
    NoBlending: 0, NormalBlending: 1, AdditiveBlending: 2,
    NearestFilter: 1003, LinearFilter: 1006,
    RepeatWrapping: 1000, ClampToEdgeWrapping: 1001,
    sRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'linear-srgb',
    ACESFilmicToneMapping: 4, NoToneMapping: 0,
    PCFSoftShadowMap: 2,
    // four.js escape hatch
    __four: { create: null, Renderer: FourRenderer, importThreeScene, syncThreeScene, geo },
  };
  return THREE;
}

export default createThreeShim;
