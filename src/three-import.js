// Four.js — Three.js scene importer (v1.3.0).
//
// Converts a live THREE.Scene (or any Object3D tree) into native four.js
// entities — recursively, duck-typed, with ZERO dependency on the `three`
// package: anything shaped like three.js works (real three, the three-compat
// shim, GLTF trees, bundled copies).
//
//   import { importThreeScene } from 'four.js';
//   const { scene, map, report } = importThreeScene(threeScene);
//
// Handles: Scene / Group / Object3D / Mesh / InstancedMesh / SkinnedMesh
// (static), BufferGeometry (position/normal/uv/index, interleaved included),
// MeshStandardMaterial / MeshPhysicalMaterial / MeshBasicMaterial /
// MeshPhongMaterial (colors, maps, metalness, roughness, opacity, side),
// PerspectiveCamera / OrthographicCamera (as camera entities), lights
// (sun/ambient/point/spot/hemisphere + shadow flags), scene fog and
// background. Lines/Points/Sprites are reported as skipped, never dropped.
//
// `syncThreeScene` keeps an imported tree live: call it per frame (or on
// demand) to push transform/visibility changes — and added/removed children —
// from the three graph into the four entities. This is what makes the
// three-compat shim work with apps that mutate their scene every frame.

import { Scene as FourScene, Entity } from './scene.js';
import { material as makeMaterial, Texture } from './materials.js';

function numOr(v, d) { return Number.isFinite(v) ? v : d; }

function toArr(v, def = [0, 0, 0]) {
  if (!v) return [...def];
  if (typeof v.toArray === 'function') {
    const a = v.toArray();
    return [numOr(a[0], def[0]), numOr(a[1], def[1]), numOr(a[2], def[2])];
  }
  if (Array.isArray(v)) return [numOr(v[0], def[0]), numOr(v[1], def[1]), numOr(v[2], def[2])];
  return [...def];
}

function toQuat(obj) {
  const q = obj.quaternion;
  if (q && typeof q.toArray === 'function') {
    const [x, y, z, w] = q.toArray();
    return Number.isFinite(x + y + z + w) ? [x, y, z, w] : [0, 0, 0, 1];
  }
  if (q && Array.isArray(q) && q.length >= 4) return [...q];
  return [0, 0, 0, 1];
}

/** Read a 2/3-component attribute into a flat Float32Array (interleaved-safe). */
function readAttr(attr, count, stride) {
  const out = new Float32Array(count * stride);
  if (!attr) return out;
  if (typeof attr.getX === 'function') {
    for (let i = 0; i < count; i++) {
      if (stride >= 1) out[i * stride] = attr.getX(i) || 0;
      if (stride >= 2) out[i * stride + 1] = attr.getY(i) || 0;
      if (stride >= 3) out[i * stride + 2] = attr.getZ(i) || 0;
    }
    return out;
  }
  const arr = attr.array || attr;
  const itemSize = attr.itemSize || stride;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < Math.min(itemSize, stride); k++) out[i * stride + k] = arr[i * itemSize + k] || 0;
  }
  return out;
}

function flatNormals(positions, indices) {
  const n = new Float32Array(positions.length);
  const triCount = indices ? indices.length / 3 : Math.floor(positions.length / 9);
  for (let t = 0; t < triCount; t++) {
    let i0, i1, i2;
    if (indices) { i0 = indices[t * 3]; i1 = indices[t * 3 + 1]; i2 = indices[t * 3 + 2]; }
    else { i0 = t * 3; i1 = t * 3 + 1; i2 = t * 3 + 2; }
    const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
    const bx = positions[i1 * 3], by = positions[i1 * 3 + 1], bz = positions[i1 * 3 + 2];
    const cx = positions[i2 * 3], cy = positions[i2 * 3 + 1], cz = positions[i2 * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const fx = nx / l, fy = ny / l, fz = nz / l;
    for (const i of [i0, i1, i2]) { n[i * 3] = fx; n[i * 3 + 1] = fy; n[i * 3 + 2] = fz; }
  }
  return n;
}

/** Convert a three BufferGeometry into the four.js geo object. */
export function convertThreeGeometry(g) {
  const posAttr = g?.attributes?.position;
  if (!posAttr) return null;
  const count = posAttr.count ?? Math.floor((posAttr.array?.length || 0) / 3);
  if (!count) return null;
  const positions = readAttr(posAttr, count, 3);
  const normals = g.attributes.normal ? readAttr(g.attributes.normal, count, 3) : flatNormals(positions, null);
  const uvs = g.attributes.uv ? readAttr(g.attributes.uv, count, 2) : new Float32Array(count * 2);
  let indices;
  if (g.index) {
    const arr = g.index.array;
    indices = g.index.count > 65535 || arr instanceof Uint32Array ? new Uint32Array(arr) : new Uint16Array(arr);
  } else {
    indices = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i = 0; i < count; i++) indices[i] = i;
  }
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i] < x0) x0 = positions[i];
    if (positions[i + 1] < y0) y0 = positions[i + 1];
    if (positions[i + 2] < z0) z0 = positions[i + 2];
    if (positions[i] > x1) x1 = positions[i];
    if (positions[i + 1] > y1) y1 = positions[i + 1];
    if (positions[i + 2] > z1) z1 = positions[i + 2];
  }
  if (!Number.isFinite(x0)) { x0 = y0 = z0 = -0.5; x1 = y1 = z1 = 0.5; }
  return { positions, normals, uvs, indices, aabb: [[x0, y0, z0], [x1, y1, z1]], lods: null };
}

/** Phong shininess (0..200) -> roughness approximation. */
function shininessToRoughness(shininess) {
  const s = Number.isFinite(shininess) ? shininess : 30;
  return Math.min(1, Math.max(0.03, 1 - Math.min(1, s / 120)));
}

/** Convert a three material into a four.js material (Proxy-guarded). */
export function convertThreeMaterial(m) {
  if (!m) return makeMaterial();
  if (m.__fourMaterial) return m; // already a four.js material — share it
  const colorArr = m.color && typeof m.color.toArray === 'function'
    ? [...m.color.toArray()] // THREE.Color — linear RGB triple
    : m.color ?? 0xffffff;
  const out = makeMaterial({
    color: colorArr,
    metallic: numOr(m.metalness, 0),
    roughness: numOr(m.roughness, m.shininess != null ? shininessToRoughness(m.shininess) : 0.55),
    opacity: numOr(m.opacity, 1),
    transparent: !!m.transparent,
    side: m.side === 2 || m.side === 'double' ? 'double' : 'front',
    flat: !!m.flatShading,
  });
  if (m.emissive) {
    const e = toArr(m.emissive, [0, 0, 0]);
    out.emissive = [e[0], e[1], e[2]];
    out.emissiveIntensity = numOr(m.emissiveIntensity, 1);
  }
  const mapSrc = m.map ?? m.texture;
  if (mapSrc) {
    const img = mapSrc.image ?? mapSrc;
    if (img) out.tex = new Texture(img);
  }
  if (m.isMeshBasicMaterial) out.unlit = true;
  out.name = m.name || 'ImportedMaterial';
  return out;
}

function convertLight(obj, report) {
  const color = toArr(obj.color, [1, 1, 1]);
  const intensity = numOr(obj.intensity, 1);
  if (obj.isDirectionalLight) {
    report.lights++;
    // three: light travels from .position toward .target. four's 'sun'
    // direction convention points TOWARD the light (renderer normalizes and
    // lamberts with it), so we pass normalize(position - target).
    const p = toArr(obj.position);
    const t = obj.target ? toArr(obj.target.position) : [0, 0, 0];
    const d = [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
    const len = Math.hypot(...d) || 1;
    return { light: { type: 'sun', color, intensity: intensity * 2.2, direction: [d[0] / len, d[1] / len, d[2] / len], castShadow: !!obj.castShadow } };
  }
  if (obj.isAmbientLight) { report.lights++; return { light: { type: 'ambient', color, intensity: intensity * 0.35 } }; }
  if (obj.isHemisphereLight) { report.lights++; return { light: { type: 'hemisphere', color, intensity: intensity * 0.6 } }; }
  if (obj.isPointLight) { report.lights++; return { light: { type: 'point', color, intensity: intensity * 4, range: numOr(obj.distance, 18) || 18, castShadow: !!obj.castShadow } }; }
  if (obj.isSpotLight) { report.lights++; return { light: { type: 'spot', color, intensity: intensity * 4, range: numOr(obj.distance, 22) || 22, castShadow: !!obj.castShadow } }; }
  report.skipped.push({ type: obj.type || 'Light', name: obj.name || '', reason: 'unsupported light type' });
  return null;
}

function convertCamera(obj, report) {
  report.cameras++;
  if (obj.isOrthographicCamera) {
    return { cameraData: { kind: 'ortho', left: numOr(obj.left, -10), right: numOr(obj.right, 10), top: numOr(obj.top, 10), bottom: numOr(obj.bottom, -10), near: numOr(obj.near, 0.1), far: numOr(obj.far, 800) } };
  }
  return { cameraData: { kind: 'perspective', fov: numOr(obj.fov, 55), aspect: numOr(obj.aspect, 1), near: numOr(obj.near, 0.1), far: numOr(obj.far, 800) } };
}

/** Column-major decompose (assumes no shear). */
export function decomposeMatrix(m) {
  const sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  const r00 = m[0] / (sx || 1), r01 = m[4] / (sy || 1), r02 = m[8] / (sz || 1);
  const r10 = m[1] / (sx || 1), r11 = m[5] / (sy || 1), r12 = m[9] / (sz || 1);
  const r20 = m[2] / (sx || 1), r21 = m[6] / (sy || 1), r22 = m[10] / (sz || 1);
  const tr = r00 + r11 + r22;
  let x, y, z, w;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s; x = (r21 - r12) / s; y = (r02 - r20) / s; z = (r10 - r01) / s;
  } else if (r00 > r11 && r00 > r22) {
    const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
    w = (r21 - r12) / s; x = 0.25 * s; y = (r01 + r10) / s; z = (r02 + r20) / s;
  } else if (r11 > r22) {
    const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
    w = (r02 - r20) / s; x = (r01 + r10) / s; y = 0.25 * s; z = (r12 + r21) / s;
  } else {
    const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
    w = (r10 - r01) / s; x = (r02 + r20) / s; y = (r12 + r21) / s; z = 0.25 * s;
  }
  const l = Math.hypot(x, y, z, w) || 1;
  return { position: [m[12], m[13], m[14]], quaternion: [x / l, y / l, z / l, w / l], scale: [sx, sy, sz] };
}

/** Read instance matrix i from an InstancedMesh (needs a Matrix4-like with .elements). */
function instanceMatrix(obj, i, tmp) {
  if (typeof obj.getMatrixAt !== 'function' || !obj.instanceMatrix) return null;
  try {
    obj.getMatrixAt(i, tmp);
    return decomposeMatrix(tmp.elements);
  } catch {
    return null;
  }
}

const matrix4Like = () => ({
  elements: new Float32Array(16),
  // three's Matrix4.fromArray copies EXACTLY 16 elements from the offset
  // (TypedArray.set would try to copy the whole instance buffer and throw)
  fromArray(arr, offset = 0) {
    for (let i = 0; i < 16; i++) this.elements[i] = arr[i + offset];
    return this;
  },
});

/**
 * Import a three.js scene graph into a four.js scene.
 * Returns { scene, map (threeObj -> fourEntity), report }.
 * opts: { scene: existing four Scene to merge into, maxInstances, onEntity }
 */
export function importThreeScene(src, opts = {}) {
  const target = opts.scene || new FourScene();
  const report = { meshes: 0, groups: 0, lights: 0, cameras: 0, instanced: 0, skipped: [], warnings: [] };
  const map = new Map();
  if (!src || typeof src !== 'object') {
    report.warnings.push('importThreeScene: source is not an object — returned an empty scene.');
    return { scene: target, map, report };
  }

  const tmpMatrix = matrix4Like();

  const convert = (obj, parentId) => {
    if (!obj) return null;
    const isLight = !!obj.isLight;
    const isCamera = !!obj.isCamera;
    // lines / points / sprites have no four.js equivalent yet — report, skip
    if (obj.isLine || obj.isPoints || obj.isSprite) {
      report.skipped.push({ type: obj.type || 'Object3D', name: obj.name || '', reason: 'lines/points/sprites are not ported yet' });
      return null;
    }
    const isMesh = !!(obj.isMesh || obj.isInstancedMesh) || (!!(obj.geometry && obj.material));
    const isGroup = !isMesh && !isLight && !isCamera;
    const props = {
      name: obj.name || undefined,
      parent: parentId ?? null,
      position: toArr(obj.position),
      rotation: toQuat(obj),
      scale: toArr(obj.scale, [1, 1, 1]),
      visible: obj.visible !== false,
    };
    let entity = null;
    if (isLight) {
      const light = convertLight(obj, report);
      if (!light) return null;
      entity = new Entity({ ...props, ...light, name: obj.name || 'Light' });
    } else if (isCamera) {
      const cam = convertCamera(obj, report);
      entity = new Entity({ ...props, userData: { camera: cam.cameraData }, name: obj.name || 'Camera' });
    } else if (isMesh) {
      if (obj.isInstancedMesh) report.instanced++;
      else report.meshes++;
      const geo = convertThreeGeometry(obj.geometry);
      if (!geo) {
        if (obj.isInstancedMesh) report.instanced--;
        else report.meshes--;
        report.skipped.push({ type: obj.type || 'Mesh', name: obj.name || '', reason: 'geometry without position attribute' });
        return null;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.length > 1) report.warnings.push(`Mesh "${obj.name || '?'}" has ${mats.length} materials (multi-group) — using the first.`);
      const mat = convertThreeMaterial(mats[0]);
      entity = new Entity({ ...props, mesh: { geo, material: mat }, name: obj.name || (obj.isInstancedMesh ? 'InstancedMesh' : 'Mesh') });
      if (obj.isSkinnedMesh) report.warnings.push(`SkinnedMesh "${obj.name || '?'}" imported as a static mesh (bone animation is not ported).`);
      if (obj.isInstancedMesh) {
        const n = obj.count ?? 0;
        const max = opts.maxInstances ?? 256;
        const limit = Math.min(n, max);
        for (let i = 0; i < limit; i++) {
          const im = instanceMatrix(obj, i, tmpMatrix);
          if (!im) break;
          const child = new Entity({
            name: `${entity.name}.${String(i).padStart(3, '0')}`,
            parent: entity.id,
            position: im.position,
            rotation: im.quaternion,
            scale: im.scale,
            mesh: { geo, material: mat },
          });
          target.entities.set(child.id, child);
        }
        if (n > max) report.warnings.push(`InstancedMesh "${obj.name || '?'}": imported the first ${max} of ${n} instances (raise opts.maxInstances).`);
      }
    } else if (isGroup) {
      report.groups++;
      entity = new Entity({ ...props, name: obj.name || 'Group' });
    }
    if (!entity) {
      if (!isLight && !obj.isLine && !obj.isPoints && !obj.isSprite) report.skipped.push({ type: obj.type || obj.constructor?.name || 'Object3D', name: obj.name || '', reason: 'unsupported object type' });
      return null;
    }
    target.entities.set(entity.id, entity);
    if (parentId == null) target.roots.push(entity.id);
    target._kids = null;
    map.set(obj, entity);
    if (typeof opts.onEntity === 'function') { try { opts.onEntity(entity, obj); } catch { /* user hook errors are not fatal */ } }
    const kids = obj.children;
    if (Array.isArray(kids)) for (const k of kids) convert(k, entity.id);
    return entity;
  };

  // scene-level settings
  if (src.isScene || src.background !== undefined || src.fog !== undefined) {
    const bg = src.background;
    if (bg && typeof bg.toArray === 'function') target.background = bg.toArray();
    else if (bg && Number.isFinite(bg)) target.background = [((bg >> 16) & 255) / 255, ((bg >> 8) & 255) / 255, (bg & 255) / 255];
    else if (bg && bg.isTexture) report.warnings.push('background texture not ported — using the color/sky pipeline.');
    const f = src.fog;
    if (f) {
      const c = f.color ? toArr(f.color, [0.65, 0.72, 0.78]) : [0.65, 0.72, 0.78];
      if (f.isFogExp2 || f.density != null) {
        target.fog = { density: Math.min(0.2, numOr(f.density, 0.05) * 0.12), color: c, height: 0.15 };
      } else {
        const near = numOr(f.near, 10), far = numOr(f.far, 200);
        target.fog = { density: Math.min(0.2, 1.2 / Math.max(1, far - near)), color: c, height: 0.15 };
      }
    }
  }

  if (Array.isArray(src.children) && src.children.length) {
    for (const kid of src.children) convert(kid, null);
  } else if (src.isObject3D) {
    convert(src, null);
  } else {
    report.warnings.push('importThreeScene: source had no children and was not an Object3D.');
  }

  return { scene: target, map, report };
}

/** Alias — reads better for single-object imports. */
export function fromThree(src, opts) { return importThreeScene(src, opts); }

function isInTree(obj, root) {
  let p = obj;
  while (p) { if (p === root) return true; p = p.parent; }
  return false;
}

/**
 * Live-sync an imported three graph into four entities: transforms, visibility,
 * added children (converted on the fly), removed branches (entities disposed).
 * Cheap enough for per-frame use: no re-conversion after first import.
 * `ctx` is the object returned by importThreeScene ({ scene, map, report }).
 */
export function syncThreeScene(src, ctx) {
  if (!src || !ctx?.map) return null;
  const { scene: target, map, report } = ctx;

  const convertNew = (obj, parentId) => {
    const before = report.meshes + report.groups + report.lights;
    const sub = importThreeScene({ isScene: false, children: [obj] }, { scene: target, maxInstances: 256 });
    report.meshes += sub.report.meshes; report.groups += sub.report.groups;
    report.lights += sub.report.lights; report.cameras += sub.report.cameras;
    report.instanced += sub.report.instanced;
    report.skipped.push(...sub.report.skipped);
    for (const [o, e] of sub.map) {
      map.set(o, e);
      if (o === obj && parentId != null) e.parent = parentId;
    }
    target._kids = null;
    return before;
  };

  const walk = (obj, parentId) => {
    let entity = map.get(obj);
    if (!entity) { convertNew(obj, parentId); entity = map.get(obj); }
    if (!entity) return;
    if (parentId != null && entity.parent !== parentId) entity.parent = parentId;
    entity.position = toArr(obj.position);
    entity.rotation = toQuat(obj);
    entity.scale = toArr(obj.scale, [1, 1, 1]);
    entity.visible = obj.visible !== false;
    const kids = Array.isArray(obj.children) ? obj.children : [];
    // removal scan only when this object's children array actually changed
    if (obj.__fourKidsRef !== kids) {
      obj.__fourKidsRef = kids;
      const live = new Set(kids);
      for (const [srcObj, ent] of map) {
        if (srcObj.parent === obj && !live.has(srcObj)) {
          target.remove(ent.id);
          map.delete(srcObj);
        }
      }
    }
    for (const k of kids) walk(k, entity.id);
  };

  if (src.isObject3D && Array.isArray(src.children)) {
    const live = new Set(src.children);
    if (src.__fourKidsRef !== src.children) {
      src.__fourKidsRef = src.children;
      for (const [srcObj, ent] of map) {
        const rootLevel = srcObj.parent === src;
        if ((rootLevel && !live.has(srcObj)) || (!rootLevel && !isInTree(srcObj, src))) {
          target.remove(ent.id);
          map.delete(srcObj);
        }
      }
    }
    for (const kid of src.children) walk(kid, null);
  }
  target._kids = null;
  return report;
}