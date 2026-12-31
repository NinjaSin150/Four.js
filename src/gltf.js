// Four.js — glTF 2.0 binary (GLB) loading + a minimal GLB writer.
// Zero dependencies. Container-level corruption throws a clear Error;
// per-asset problems (a bad primitive, skin, or animation channel) are
// collected into `warnings` and that asset is skipped, so one broken mesh
// never takes down the whole model.
//
// Geometry matches the rest of Four.js: { positions, normals, uvs, indices }
// typed arrays (plus aabb), with skinIndices (Uint16Array, 4/vertex) and
// skinWeights (Float32Array, 4/vertex) added on skinned primitives, and
// morphTargets [{positions, normals?}] + morphWeights on morph primitives.
// KHR_lights_punctual lights, cameras, scenes and embedded-image metadata
// are returned alongside meshes/rigs/animations/nodes.

import { Rig } from './rig.js';
import { Animator, AnimationClip } from './animation.js';
import { clamp, colorToRGB, m4, M4, num, quat, quatNorm, vec3 } from './math.js';
import { Texture } from './materials.js';
import { decodeImageBytes } from './image.js';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

const COMPONENT = {
  5120: { Array: Int8Array, size: 1, name: 'BYTE' },
  5121: { Array: Uint8Array, size: 1, name: 'UNSIGNED_BYTE' },
  5122: { Array: Int16Array, size: 2, name: 'SHORT' },
  5123: { Array: Uint16Array, size: 2, name: 'UNSIGNED_SHORT' },
  5124: { Array: Int32Array, size: 4, name: 'INT' }, // not in core glTF, tolerated
  5125: { Array: Uint32Array, size: 4, name: 'UNSIGNED_INT' },
  5126: { Array: Float32Array, size: 4, name: 'FLOAT' },
};
const TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const NORMALIZED_MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5124: 2147483647, 5125: 4294967295 };

const MAX_NODES = 100000, MAX_MESHES = 10000, MAX_PRIMS_PER_MESH = 1024;
const MAX_ANIMATIONS = 1024, MAX_CHANNELS = 8192, MAX_MORPH_TARGETS = 64;
const MAX_TOTAL_PRIMS = 65536; // nodes x prims product budget (anti-amplification)
function setOwn(obj, key, value) {
  if (key === '__proto__') Object.defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
  else obj[key] = value;
}
const clampCoord = (v) => Math.min(1e7, Math.max(-1e7, v));

function toBytes(input) {
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return null;
}

function identity16() { return m4.identity(M4()); }

function computeAABB(positions) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k];
      if (!Number.isFinite(v)) continue;
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
  }
  if (!Number.isFinite(lo[0])) return [[0, 0, 0], [0, 0, 0]];
  return [lo, hi];
}

/** Smooth vertex normals from positions + triangle indices. */
function computeNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { normals[o] += nx; normals[o + 1] += ny; normals[o + 2] += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (l > 1e-12 && Number.isFinite(l)) { normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l; }
    else { normals[i] = 0; normals[i + 1] = 1; normals[i + 2] = 0; }
  }
  return normals;
}

/** Decompose a column-major 4x4 into translation / quaternion / scale. */
function decomposeMatrix(m) {
  const position = [num(m[12]), num(m[13]), num(m[14])];
  let sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  // Negative determinant = mirrored basis; fold the flip into X scale.
  const det =
    m[0] * (m[5] * m[10] - m[6] * m[9]) -
    m[4] * (m[1] * m[10] - m[2] * m[9]) +
    m[8] * (m[1] * m[6] - m[2] * m[5]);
  if (det < 0) sx = -sx;
  const scale = [sx, sy, sz].map((v) => (Number.isFinite(v) && v !== 0 ? Math.sign(v) * Math.min(1e6, Math.max(1e-6, Math.abs(v))) : 1));
  // Rotation basis = columns normalized by scale (row-major view for quat).
  const r00 = m[0] / scale[0], r10 = m[1] / scale[0], r20 = m[2] / scale[0];
  const r01 = m[4] / scale[1], r11 = m[5] / scale[1], r21 = m[6] / scale[1];
  const r02 = m[8] / scale[2], r12 = m[9] / scale[2], r22 = m[10] / scale[2];
  const trace = r00 + r11 + r22;
  let q;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    q = [(r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s, s / 4];
  } else if (r00 > r11 && r00 > r22) {
    const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
    q = [s / 4, (r01 + r10) / s, (r02 + r20) / s, (r21 - r12) / s];
  } else if (r11 > r22) {
    const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
    q = [(r01 + r10) / s, s / 4, (r12 + r21) / s, (r02 - r20) / s];
  } else {
    const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
    q = [(r02 + r20) / s, (r12 + r21) / s, s / 4, (r10 - r01) / s];
  }
  return { position, rotation: quatNorm(q), scale };
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

function decodeDataUri(uri) {
  if (uri.length > 268435456) return null; // 256MB data-URI cap
  const comma = uri.indexOf(',');
  if (comma < 0) return null;
  const meta = uri.slice(0, comma);
  const data = uri.slice(comma + 1);
  try {
    if (/;base64$/i.test(meta) || meta.includes('base64')) {
      const bin = atob(data.replace(/\s/g, ''));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new TextEncoder().encode(decodeURIComponent(data));
  } catch {
    return null;
  }
}

/**
 * Parse a GLB (glTF 2.0 binary) buffer.
 * @param {ArrayBuffer|Uint8Array} arrayBuffer
 * @returns {{json:object, meshes:Array, rigs:Array, animations:Array, nodes:Array, warnings:string[]}}
 * Throws only for unrecoverable container problems (bad magic/version,
 * truncated chunks, unparseable JSON). Everything else lands in `warnings`.
 */
export function parseGLB(arrayBuffer) {
  const bytes = toBytes(arrayBuffer);
  if (!bytes) throw new Error('parseGLB: expected an ArrayBuffer or typed array');
  if (bytes.byteLength < 12) {
    throw new Error(`parseGLB: buffer too small (${bytes.byteLength} bytes) — not a GLB file`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== GLB_MAGIC) {
    throw new Error('parseGLB: bad magic — not a GLB file (expected "glTF" header)');
  }
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error(`parseGLB: unsupported GLB version ${version} (expected 2)`);
  const declaredLength = view.getUint32(8, true);
  if (declaredLength < 12) throw new Error(`parseGLB: invalid declared length ${declaredLength}`);
  if (declaredLength > bytes.byteLength) {
    throw new Error(`parseGLB: truncated file — header declares ${declaredLength} bytes, buffer has ${bytes.byteLength}`);
  }

  const warnings = [];
  const warnedSet = new Set();
  const warn = (msg) => {
    const m = String(msg).slice(0, 500);
    if (warnedSet.has(m) || warnings.length >= 500) return;
    warnedSet.add(m);
    warnings.push(m);
  };
  if (declaredLength < bytes.byteLength) {
    warn(`GLB has ${bytes.byteLength - declaredLength} trailing byte(s) past the declared length; ignored`);
  }

  if (declaredLength % 4 !== 0) warn(`GLB declared length ${declaredLength} is not a multiple of 4`);
  let json = null;
  let bin = null;
  let offset = 12;
  let chunkIndex = 0;
  while (offset < declaredLength) {
    if (offset + 8 > declaredLength) throw new Error('parseGLB: truncated chunk header at end of file');
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + chunkLength > declaredLength) {
      throw new Error(`parseGLB: chunk at offset ${offset} overruns the file (length ${chunkLength})`);
    }
    if (chunkLength % 4 !== 0) warn(`GLB chunk at offset ${offset} has length ${chunkLength}, not a multiple of 4`);
    if (chunkType === CHUNK_JSON) {
      if (chunkIndex !== 0) warn('GLB JSON chunk is not the first chunk (spec requires it first)');
      if (json) warn('GLB has multiple JSON chunks; using the first');
      else {
        const text = new TextDecoder('utf-8').decode(bytes.subarray(start, start + chunkLength));
        try {
          json = JSON.parse(text.replace(/[\0\s]+$/, ''));
        } catch (e) {
          throw new Error(`parseGLB: JSON chunk is not valid JSON (${e.message})`);
        }
      }
    } else if (chunkType === CHUNK_BIN) {
      if (bin) warn('GLB has multiple BIN chunks; using the first');
      else bin = bytes.subarray(start, start + chunkLength);
    }
    // Unknown chunk types are skipped per spec.
    chunkIndex++;
    offset = start + chunkLength;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('parseGLB: missing JSON chunk');
  if (json.asset?.version && !String(json.asset.version).startsWith('2')) {
    warn(`glTF asset version "${json.asset.version}" is not 2.x; parsing as 2.0 anyway`);
  }
  const SUPPORTED_EXTENSIONS = new Set(['KHR_lights_punctual', 'KHR_materials_emissive_strength']);
  for (const ext of (Array.isArray(json.extensionsRequired) ? json.extensionsRequired.slice(0, 128) : [])) {
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      warn(`glTF requires extension "${ext}", which Four.js does not implement; affected data may be missing`);
    }
  }

  // ---- buffers ------------------------------------------------------------
  const buffers = (Array.isArray(json.buffers) ? json.buffers.slice(0, 1024) : []).map((buf, i) => {
    if (buf && typeof buf.uri === 'string') {
      if (buf.uri.startsWith('data:')) {
        const decoded = decodeDataUri(buf.uri);
        if (!decoded) warn(`buffer ${i}: could not decode data URI`);
        return decoded;
      }
      warn(`buffer ${i}: external buffer "${buf.uri}" cannot be loaded from a GLB buffer; skipped`);
      return null;
    }
    if (i === 0) {
      if (!bin && (buf?.byteLength || 0) > 0) warn('GLB declares a binary buffer but has no BIN chunk');
      if (bin && Number.isFinite(buf?.byteLength) && buf.byteLength > bin.byteLength) {
        warn(`buffer 0 declares ${buf.byteLength} bytes but the BIN chunk holds ${bin.byteLength}; reads past the chunk will fail`);
      }
      return bin;
    }
    warn(`buffer ${i}: only buffer 0 may live in the BIN chunk; skipped`);
    return null;
  });
  if (!buffers.length && bin) buffers.push(bin);

  // ---- accessors ----------------------------------------------------------
  const bufferViews = Array.isArray(json.bufferViews) ? json.bufferViews : [];
  const accessors = Array.isArray(json.accessors) ? json.accessors : [];
  const accessorCache = new Map();
  let accessorBudget = 0;

  function readRawView(viewIndex, what) {
    const bv = bufferViews[viewIndex];
    if (!bv) throw new Error(`${what}: bufferView ${viewIndex} does not exist`);
    const buffer = buffers[bv.buffer ?? 0];
    if (!buffer) throw new Error(`${what}: buffer ${bv.buffer ?? 0} is unavailable`);
    const start = bv.byteOffset || 0;
    const length = bv.byteLength;
    if (!Number.isInteger(start) || !Number.isInteger(length) || length < 0 || start < 0 || start + length > buffer.byteLength) {
      throw new Error(`${what}: bufferView ${viewIndex} [${start}, ${start + length}) is outside its buffer (${buffer.byteLength} bytes)`);
    }
    return { buffer, start, length, byteStride: bv.byteStride || 0 };
  }

  /**
   * Read an accessor into a fresh typed array. Normalized integers and
   * floats come back as Float32Array; plain integers keep their type.
   * Throws on structural problems — callers turn that into a warning.
   */
  function readAccessor(index, what = `accessor ${index}`) {
    if (accessorCache.has(index)) return accessorCache.get(index);
    const acc = accessors[index];
    if (!acc) throw new Error(`${what}: accessor ${index} does not exist`);
    const comp = Object.hasOwn(COMPONENT, acc.componentType) ? COMPONENT[acc.componentType] : null;
    if (!comp) throw new Error(`${what}: unknown componentType ${acc.componentType}`);
    const components = Object.hasOwn(TYPE_COMPONENTS, acc.type) ? TYPE_COMPONENTS[acc.type] : 0;
    if (!components) throw new Error(`${what}: unknown accessor type "${acc.type}"`);
    const count = acc.count;
    if (!Number.isInteger(count) || count < 0) throw new Error(`${what}: invalid count ${count}`);
    if (count * components > 16777216) {
      throw new Error(`${what}: accessor ${index} declares ${count} elements (${count * components} components), over the 16M-component safety cap`);
    }
    // Cumulative budget: many medium accessors must not amplify a tiny file.
    accessorBudget += count * components;
    if (accessorBudget > 33554432) {
      throw new Error(`${what}: cumulative accessor budget (32M components) exceeded`);
    }
    if (acc.byteOffset !== undefined && (!Number.isInteger(acc.byteOffset) || acc.byteOffset < 0)) {
      throw new Error(`${what}: invalid byteOffset ${acc.byteOffset}`);
    }
    const normalized = !!acc.normalized && acc.componentType !== 5126;
    const elemSize = comp.size * components;
    const total = count * components;

    let raw;
    if (acc.bufferView === undefined || acc.bufferView === null) {
      raw = new comp.Array(total); // sparse-only accessor: base is zeros
    } else {
      const { buffer, start, length, byteStride } = readRawView(acc.bufferView, what);
      if (byteStride && (!Number.isInteger(byteStride) || byteStride < elemSize || byteStride > 252)) {
        throw new Error(`${what}: invalid byteStride ${byteStride} for ${elemSize}-byte elements`);
      }
      const base = start + (acc.byteOffset || 0);
      const stride = byteStride && byteStride !== elemSize ? byteStride : 0;
      const needed = count === 0 ? 0 : stride ? stride * (count - 1) + elemSize : elemSize * count;
      if (base < start || base + needed > start + length) {
        throw new Error(`${what}: accessor ${index} needs ${needed} bytes at offset ${acc.byteOffset || 0}, bufferView holds ${length}`);
      }
      if (!stride && (bytesAlignmentOk(buffer, base, comp.size))) {
        raw = new comp.Array(buffer.buffer, buffer.byteOffset + base, total).slice();
      } else {
        // Deinterleave / unaligned copy through a DataView.
        raw = new comp.Array(total);
        const dv = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        const getters = {
          5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16',
          5123: 'getUint16', 5124: 'getInt32', 5125: 'getUint32', 5126: 'getFloat32',
        };
        const get = getters[acc.componentType];
        for (let i = 0; i < count; i++) {
          const elemBase = base + i * (stride || elemSize);
          for (let c = 0; c < components; c++) {
            raw[i * components + c] = dv[get](elemBase + c * comp.size, true);
          }
        }
      }
    }

    // Sparse overrides.
    if (acc.sparse && Number.isInteger(acc.sparse.count) && acc.sparse.count > 0) {
      try {
        const idxView = readRawView(acc.sparse.indices.bufferView, `${what} sparse indices`);
        const valView = readRawView(acc.sparse.values.bufferView, `${what} sparse values`);
        const idxComp = COMPONENT[acc.sparse.indices.componentType];
        if (!idxComp) throw new Error('unknown sparse index componentType');
        const idxDv = new DataView(idxView.buffer.buffer, idxView.buffer.byteOffset, idxView.buffer.byteLength);
        const valDv = new DataView(valView.buffer.buffer, valView.buffer.byteOffset, valView.buffer.byteLength);
        const idxGet = { 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32' }[acc.sparse.indices.componentType];
        const valGet = {
          5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16',
          5123: 'getUint16', 5124: 'getInt32', 5125: 'getUint32', 5126: 'getFloat32',
        }[acc.componentType];
        if (!idxGet || !valGet) throw new Error('unsupported sparse componentType');
        const idxOff = acc.sparse.indices.byteOffset || 0;
        const valOff = acc.sparse.values.byteOffset || 0;
        if (!Number.isInteger(idxOff) || idxOff < 0 || idxOff + acc.sparse.count * idxComp.size > idxView.length
          || !Number.isInteger(valOff) || valOff < 0 || valOff + acc.sparse.count * elemSize > valView.length) {
          throw new Error('sparse indices/values overrun their bufferViews');
        }
        for (let s = 0; s < acc.sparse.count; s++) {
          const target = idxDv[idxGet](idxView.start + idxOff + s * idxComp.size, true);
          if (target >= count) continue;
          const vBase = valView.start + valOff + s * elemSize;
          for (let c = 0; c < components; c++) {
            raw[target * components + c] = valDv[valGet](vBase + c * comp.size, true);
          }
        }
      } catch (e) {
        warn(`${what}: sparse overrides ignored (${e.message})`);
      }
    }

    let data = raw;
    if (normalized) {
      const max = NORMALIZED_MAX[acc.componentType];
      const signed = acc.componentType === 5120 || acc.componentType === 5122 || acc.componentType === 5124;
      data = new Float32Array(total);
      for (let i = 0; i < total; i++) {
        data[i] = signed ? Math.max(raw[i] / max, -1) : raw[i] / max;
      }
    }
    const result = {
      data, count, components, componentType: acc.componentType,
      normalized, min: acc.min || null, max: acc.max || null,
    };
    accessorCache.set(index, result);
    return result;
  }

  function bytesAlignmentOk(buffer, base, size) {
    return (buffer.byteOffset + base) % size === 0;
  }

  function readFloats(index, components, what) {
    const acc = readAccessor(index, what);
    if (acc.components !== components) {
      throw new Error(`${what}: expected ${components} component(s), accessor has ${acc.components}`);
    }
    const out = acc.data instanceof Float32Array ? acc.data : Float32Array.from(acc.data);
    return { data: out, count: acc.count };
  }

  // ---- materials ----------------------------------------------------------
  const jsonMaterials = Array.isArray(json.materials) ? json.materials : [];
  function parseMaterial(index) {
    const fallback = { color: [1, 1, 1], metallic: 1, roughness: 1, emissive: [0, 0, 0], opacity: 1 };
    if (index === undefined || index === null) return { ...fallback, name: null };
    const m = jsonMaterials[index];
    if (!m) {
      warn(`material ${index} does not exist; using default material`);
      return { ...fallback, name: null };
    }
    const pbr = m.pbrMetallicRoughness || {};
    const base = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
    const texRef = (info) => (info && Number.isInteger(info.index) ? { textureIndex: info.index, texCoord: info.texCoord || 0, scale: info.scale } : null);
    const opacity = clamp(num(base[3], 1), 0, 1);
    const emissiveStrength = clamp(num(m.extensions?.KHR_materials_emissive_strength?.emissiveStrength, 1), 0, 1024);
    return {
      name: m.name || null,
      color: [clamp(num(base[0], 1), 0, 1), clamp(num(base[1], 1), 0, 1), clamp(num(base[2], 1), 0, 1)],
      metallic: clamp(num(pbr.metallicFactor, 1), 0, 1),
      roughness: clamp(num(pbr.roughnessFactor, 1), 0, 1),
      emissive: Array.isArray(m.emissiveFactor)
        ? [0, 1, 2].map((i) => clamp(num(m.emissiveFactor[i]), 0, 1) * emissiveStrength)
        : [0, 0, 0],
      emissiveIntensity: emissiveStrength,
      opacity,
      alphaMode: ['OPAQUE', 'MASK', 'BLEND'].includes(m.alphaMode) ? m.alphaMode : 'OPAQUE',
      alphaCutoff: clamp(num(m.alphaCutoff, 0.5), 0, 1),
      transparent: m.alphaMode === 'BLEND' || opacity < 0.999,
      side: m.doubleSided ? 'double' : 'front',
      normalScale: clamp(num(m.normalTexture?.scale, 1), 0, 8),
      occlusionStrength: clamp(num(m.occlusionTexture?.strength, 1), 0, 1),
      maps: {
        baseColor: texRef(pbr.baseColorTexture),
        metallicRoughness: texRef(pbr.metallicRoughnessTexture),
        normal: texRef(m.normalTexture),
        emissive: texRef(m.emissiveTexture),
        occlusion: texRef(m.occlusionTexture),
      },
    };
  }

  // ---- nodes --------------------------------------------------------------
  const jsonNodes = Array.isArray(json.nodes) ? json.nodes.slice(0, MAX_NODES) : [];
  if (Array.isArray(json.nodes) && json.nodes.length > MAX_NODES) warn(`nodes truncated to ${MAX_NODES}`);
  const nodes = jsonNodes.map((n, i) => {
    const node = n && typeof n === 'object' ? n : {};
    let position = vec3(node.translation, [0, 0, 0], -1e7, 1e7);
    let rotation = quatNorm(Array.isArray(node.rotation) ? node.rotation : [0, 0, 0, 1]);
    let scale = vec3(node.scale, [1, 1, 1], -1e6, 1e6);
    let matrix = null;
    if (Array.isArray(node.matrix) && node.matrix.length === 16) {
      matrix = Float32Array.from(node.matrix.map((v, i) => num(v, 0, i >= 12 && i <= 14 ? -1e7 : -1e6, i >= 12 && i <= 14 ? 1e7 : 1e6)));
      ({ position, rotation, scale } = decomposeMatrix(matrix));
    } else if (node.matrix !== undefined) {
      warn(`node ${i} ("${node.name || ''}"): matrix is not 16 numbers; using TRS instead`);
    }
    const localMatrix = matrix ? Float32Array.from(matrix) : m4.fromTRS(M4(), position, rotation, scale);
    return {
      index: i,
      name: node.name || `node_${i}`,
      parent: -1,
      children: Array.isArray(node.children) ? node.children.slice(0, MAX_NODES).filter((c) => Number.isInteger(c)) : [],
      mesh: Number.isInteger(node.mesh) ? node.mesh : null,
      skin: Number.isInteger(node.skin) ? node.skin : null,
      camera: Number.isInteger(node.camera) ? node.camera : null,
      light: Number.isInteger(node.extensions?.KHR_lights_punctual?.light)
        ? node.extensions.KHR_lights_punctual.light : null,
      weights: Array.isArray(node.weights) ? node.weights.slice(0, MAX_MORPH_TARGETS).map((v) => num(v, 0, -10, 10)) : null,
      position,
      translation: position,
      rotation,
      scale,
      matrix,
      localMatrix,
      worldMatrix: identity16(),
    };
  });
  // Animation tracks and rig bones are name-keyed; keep a stable unique key
  // for duplicate node names while leaving the original display name intact.
  const usedTrackNames = new Set();
  const nextTrackSuffix = new Map();
  for (const node of nodes) {
    let trackName = node.name;
    if (usedTrackNames.has(trackName)) {
      let suffix = nextTrackSuffix.get(node.name) || 1;
      while (usedTrackNames.has(`${node.name}.${suffix}`)) suffix++;
      trackName = `${node.name}.${suffix}`;
      nextTrackSuffix.set(node.name, suffix + 1);
    } else nextTrackSuffix.set(node.name, 1);
    node.trackName = trackName;
    usedTrackNames.add(trackName);
  }
  for (const node of nodes) {
    node.children = node.children.filter((c) => {
      if (!nodes[c]) { warn(`node "${node.name}": child ${c} does not exist; dropped`); return false; }
      if (c === node.index) { warn(`node "${node.name}": lists itself as a child; dropped`); return false; }
      return true;
    });
    for (const c of node.children) {
      if (nodes[c].parent !== -1 && nodes[c].parent !== node.index) {
        warn(`node "${nodes[c].name}" has multiple parents; keeping the last one`);
      }
      nodes[c].parent = node.index;
    }
  }
  // World matrices, iterative + cycle-safe (deep hierarchies must not
  // overflow the call stack).
  const worldDone = new Set();
  for (const startNode of nodes) {
    if (worldDone.has(startNode.index)) continue;
    const chain = [];
    const inChain = new Set();
    let cur = startNode;
    while (cur && !worldDone.has(cur.index)) {
      if (inChain.has(cur.index)) {
        warn(`node hierarchy has a cycle at "${cur.name}"; treating it as a root`);
        cur.parent = -1;
        break;
      }
      inChain.add(cur.index);
      chain.push(cur);
      cur = cur.parent >= 0 ? nodes[cur.parent] : null;
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      const parent = node.parent >= 0 ? nodes[node.parent] : null;
      if (parent && worldDone.has(parent.index)) {
        m4.mul(node.worldMatrix, parent.worldMatrix, node.localMatrix);
      } else {
        node.worldMatrix.set(node.localMatrix);
      }
      for (let i = 0; i < 16; i++) {
        const v = node.worldMatrix[i];
        node.worldMatrix[i] = Number.isFinite(v) ? Math.max(-1e30, Math.min(1e30, v)) : 0;
      }
      worldDone.add(node.index);
    }
  }

  // ---- skins / rigs ---------------------------------------------------------
  const jsonSkins = Array.isArray(json.skins) ? json.skins.slice(0, 1024) : [];
  const rigs = [];
  const rigBySkin = new Map();
  jsonSkins.forEach((skin, skinIndex) => {
    try {
      const joints = Array.isArray(skin?.joints) ? skin.joints.slice(0, 8192).filter((j) => Number.isInteger(j)) : [];
      if (!joints.length) throw new Error('skin has no joints');
      let ibm = null;
      if (skin.inverseBindMatrices !== undefined && skin.inverseBindMatrices !== null) {
        const acc = readAccessor(skin.inverseBindMatrices, `skin ${skinIndex} inverseBindMatrices`);
        if (acc.components !== 16) throw new Error('inverseBindMatrices accessor is not MAT4');
        if (acc.count < joints.length) {
          warn(`skin ${skinIndex}: inverseBindMatrices has ${acc.count} matrices for ${joints.length} joints; missing ones default to identity`);
        }
        ibm = acc.data instanceof Float32Array ? acc.data : Float32Array.from(acc.data);
      }
      const jointSlot = new Map(joints.map((nodeIndex, slot) => [nodeIndex, slot]));
      const usedBoneNames = new Set();
      const bones = joints.map((nodeIndex, slot) => {
        const node = nodes[nodeIndex];
        if (!node) warn(`skin ${skinIndex}: joint node ${nodeIndex} does not exist; bone ${slot} is a placeholder`);
        let name = node?.trackName || `bone_${slot}`;
        if (usedBoneNames.has(name)) {
          const baseName = name;
          let suffix = 1;
          while (usedBoneNames.has(`${baseName}.${suffix}`)) suffix++;
          name = `${baseName}.${suffix}`;
          warn(`skin ${skinIndex}: duplicate joint node ${nodeIndex} renamed to "${name}"`);
        }
        usedBoneNames.add(name);
        let ancestor = node?.parent ?? -1;
        const seenAncestors = new Set();
        while (ancestor >= 0 && ancestor < nodes.length && !seenAncestors.has(ancestor) && !jointSlot.has(ancestor)) {
          seenAncestors.add(ancestor);
          ancestor = nodes[ancestor]?.parent ?? -1;
        }
        const parentSlot = ancestor >= 0 && jointSlot.has(ancestor) ? jointSlot.get(ancestor) : -1;
        let jointTransform = node?.worldMatrix || identity16();
        if (node && parentSlot >= 0) {
          const parentNode = nodes[joints[parentSlot]];
          const pm = parentNode?.worldMatrix;
          const det = pm ? pm[0] * (pm[5] * pm[10] - pm[6] * pm[9])
            - pm[4] * (pm[1] * pm[10] - pm[2] * pm[9])
            + pm[8] * (pm[1] * pm[6] - pm[2] * pm[5]) : 0;
          if (pm && Number.isFinite(det) && Math.abs(det) > 1e-12) {
            jointTransform = m4.mul(M4(), m4.invert(M4(), pm), node.worldMatrix);
          } else {
            warn(`skin ${skinIndex}: cannot invert parent transform for joint "${name}"; using its local transform`);
            jointTransform = node.localMatrix;
          }
        }
        const jointTRS = decomposeMatrix(jointTransform);
        return {
          name,
          parent: parentSlot,
          parentName: null, // filled below once names settle
          nodeIndex,
          position: jointTRS.position,
          rotation: jointTRS.rotation,
          scale: jointTRS.scale,
          inverseBindMatrix: ibm && slot * 16 + 16 <= ibm.length
            ? ibm.slice(slot * 16, slot * 16 + 16)
            : identity16(),
        };
      });
      for (const bone of bones) {
        bone.parentName = bone.parent >= 0 ? bones[bone.parent].name : null;
      }
      const rigName = skin.name || `skin_${skinIndex}`;
      let rig;
      try {
        rig = new Rig({ name: rigName, bones, upAxis: 'y', scale: 1 });
      } catch (firstError) {
        // Tolerate a Rig that wants parent names instead of parent indices.
        try {
          const byName = bones.map((b) => ({ ...b, parent: b.parentName }));
          rig = new Rig({ name: rigName, bones: byName, upAxis: 'y', scale: 1 });
        } catch {
          throw firstError;
        }
      }
      // glTF joint matrices already transform skinned vertices into world space.
      rig.gltfWorldSpace = true;
      if (Array.isArray(rig.warnings)) {
        for (const w of rig.warnings) warn(`rig "${rigName}": ${w}`);
      }
      rigs.push(rig);
      rigBySkin.set(skinIndex, rig);
    } catch (e) {
      warn(`skin ${skinIndex} skipped: ${e.message}`);
      rigBySkin.set(skinIndex, null);
    }
  });

  // ---- meshes ---------------------------------------------------------------
  const jsonMeshes = Array.isArray(json.meshes) ? json.meshes.slice(0, MAX_MESHES) : [];
  const meshes = [];

  function parsePrimitive(prim, label, jointCount = null) {
    const attrs = prim?.attributes || {};
    if (attrs.POSITION === undefined) throw new Error(`${label}: primitive has no POSITION attribute`);
    const pos = readFloats(attrs.POSITION, 3, `${label} POSITION`);
    const vertexCount = pos.count;
    if (vertexCount === 0) throw new Error(`${label}: primitive has zero vertices`);
    const positions = new Float32Array(pos.data);
    let bad = 0;
    for (let i = 0; i < positions.length; i++) {
      if (!Number.isFinite(positions[i])) { positions[i] = 0; bad++; }
      else positions[i] = clampCoord(positions[i]);
    }
    if (bad) warn(`${label}: ${bad} non-finite position component(s) replaced with 0`);

    // Indices (or sequential), converted to a triangle list.
    let rawIndices;
    if (prim.indices !== undefined && prim.indices !== null) {
      const acc = readAccessor(prim.indices, `${label} indices`);
      if (acc.components !== 1) throw new Error(`${label}: index accessor is not SCALAR`);
      rawIndices = acc.data;
    } else {
      rawIndices = Uint32Array.from({ length: vertexCount }, (_, i) => i);
    }
    const mode = prim.mode === undefined ? 4 : prim.mode;
    let triIndices;
    if (mode === 4) {
      triIndices = Array.from(rawIndices);
    } else if (mode === 5) { // TRIANGLE_STRIP
      triIndices = [];
      for (let i = 0; i + 2 < rawIndices.length; i++) {
        if (i % 2 === 0) triIndices.push(rawIndices[i], rawIndices[i + 1], rawIndices[i + 2]);
        else triIndices.push(rawIndices[i + 1], rawIndices[i], rawIndices[i + 2]);
      }
    } else if (mode === 6) { // TRIANGLE_FAN
      triIndices = [];
      for (let i = 1; i + 1 < rawIndices.length; i++) {
        triIndices.push(rawIndices[0], rawIndices[i], rawIndices[i + 1]);
      }
    } else {
      throw new Error(`${label}: primitive mode ${mode} (points/lines) is not renderable as triangles`);
    }
    const clean = [];
    let dropped = 0;
    for (let i = 0; i + 2 < triIndices.length; i += 3) {
      const a = triIndices[i], b = triIndices[i + 1], c = triIndices[i + 2];
      if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c)
        || a >= vertexCount || b >= vertexCount || c >= vertexCount || a < 0 || b < 0 || c < 0) { dropped++; continue; }
      clean.push(a, b, c);
    }
    if (dropped) warn(`${label}: dropped ${dropped} triangle(s) with out-of-range indices`);
    if (!clean.length) throw new Error(`${label}: primitive has no valid triangles`);
    const indices = vertexCount > 65535 ? new Uint32Array(clean) : new Uint16Array(clean);

    // Normals.
    let normals = null;
    if (attrs.NORMAL !== undefined) {
      try {
        const n = readFloats(attrs.NORMAL, 3, `${label} NORMAL`);
        if (n.count !== vertexCount) warn(`${label}: NORMAL count ${n.count} != vertex count ${vertexCount}; recomputing normals`);
        else {
          normals = new Float32Array(n.data);
          for (let i = 0; i < normals.length; i += 3) {
            const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
            if (l > 1e-12 && Number.isFinite(l)) {
              normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
            } else { normals[i] = 0; normals[i + 1] = 1; normals[i + 2] = 0; }
          }
        }
      } catch (e) {
        warn(`${label}: NORMAL ignored (${e.message}); recomputing normals`);
      }
    }
    if (!normals) normals = computeNormals(positions, indices);

    // UVs.
    let uvs = new Float32Array(vertexCount * 2);
    if (attrs.TEXCOORD_0 !== undefined) {
      try {
        const uv = readFloats(attrs.TEXCOORD_0, 2, `${label} TEXCOORD_0`);
        if (uv.count !== vertexCount) warn(`${label}: TEXCOORD_0 count ${uv.count} != vertex count ${vertexCount}; using zero UVs`);
        else {
          uvs = new Float32Array(uv.data);
          for (let i = 0; i < uvs.length; i++) if (!Number.isFinite(uvs[i])) uvs[i] = 0;
        }
      } catch (e) {
        warn(`${label}: TEXCOORD_0 ignored (${e.message}); using zero UVs`);
      }
    }

    let uvs1 = null;
    if (attrs.TEXCOORD_1 !== undefined) {
      try {
        const uv = readFloats(attrs.TEXCOORD_1, 2, `${label} TEXCOORD_1`);
        if (uv.count === vertexCount) {
          uvs1 = new Float32Array(uv.data);
          for (let i = 0; i < uvs1.length; i++) if (!Number.isFinite(uvs1[i])) uvs1[i] = 0;
        } else {
          warn(`${label}: TEXCOORD_1 count ${uv.count} != vertex count ${vertexCount}; ignored`);
        }
      } catch (e) {
        warn(`${label}: TEXCOORD_1 ignored (${e.message})`);
      }
    }

    const geometry = { positions, normals, uvs, indices, aabb: computeAABB(positions), lods: null };
    if (uvs1) geometry.uvs1 = uvs1;

    // Skinning.
    if (attrs.JOINTS_0 !== undefined || attrs.WEIGHTS_0 !== undefined) {
      if (attrs.JOINTS_0 === undefined || attrs.WEIGHTS_0 === undefined) {
        warn(`${label}: JOINTS_0/WEIGHTS_0 must come as a pair; skinning data dropped`);
      } else {
        try {
          const j = readAccessor(attrs.JOINTS_0, `${label} JOINTS_0`);
          const w = readFloats(attrs.WEIGHTS_0, 4, `${label} WEIGHTS_0`);
          if (j.components !== 4) throw new Error('JOINTS_0 is not VEC4');
          if (j.count !== vertexCount || w.count !== vertexCount) {
            throw new Error(`skin attribute count mismatch (joints ${j.count}, weights ${w.count}, vertices ${vertexCount})`);
          }
          const skinIndices = new Uint16Array(vertexCount * 4);
          const skinWeights = new Float32Array(w.data);
          let invalidJointRefs = 0;
          for (let i = 0; i < skinIndices.length; i++) {
            const joint = clamp(Math.round(num(j.data[i])), 0, 65535);
            const invalid = Number.isInteger(jointCount) && jointCount > 0 && joint >= jointCount;
            skinIndices[i] = invalid ? 0 : joint;
            if (invalid && Number.isFinite(skinWeights[i]) && skinWeights[i] > 0) {
              skinWeights[i] = 0;
              invalidJointRefs++;
            }
          }
          if (invalidJointRefs) warn(`${label}: dropped ${invalidJointRefs} skin influence(s) outside the active joint palette`);
          for (let v = 0; v < vertexCount; v++) {
            const o = v * 4;
            let sum = 0;
            for (let k = 0; k < 4; k++) {
              if (!Number.isFinite(skinWeights[o + k]) || skinWeights[o + k] < 0) skinWeights[o + k] = 0;
              sum += skinWeights[o + k];
            }
            if (sum > 1e-8) {
              for (let k = 0; k < 4; k++) skinWeights[o + k] /= sum;
            } else {
              skinIndices[o] = 0;
              skinWeights[o] = 1; skinWeights[o + 1] = skinWeights[o + 2] = skinWeights[o + 3] = 0;
            }
          }
          geometry.skinIndices = skinIndices;
          geometry.skinWeights = skinWeights;
          if (attrs.JOINTS_1 !== undefined || attrs.WEIGHTS_1 !== undefined) {
            warn(`${label}: JOINTS_1/WEIGHTS_1 (influences 5-8) are not supported; first 4 influences kept`);
          }
        } catch (e) {
          warn(`${label}: skinning data dropped (${e.message})`);
        }
      }
    }
    if (Array.isArray(prim.targets) && prim.targets.length) {
      const morphTargets = [];
      prim.targets.slice(0, MAX_MORPH_TARGETS).forEach((target, ti) => {
        try {
          if (target?.POSITION === undefined) throw new Error(`morph target ${ti} has no POSITION deltas`);
          const tp = readFloats(target.POSITION, 3, `${label} morph target ${ti} POSITION`);
          if (tp.count !== vertexCount) throw new Error(`morph target ${ti} has ${tp.count} vertices, base has ${vertexCount}`);
          const entry = { positions: new Float32Array(tp.data) };
          for (let i = 0; i < entry.positions.length; i++) {
            if (!Number.isFinite(entry.positions[i])) entry.positions[i] = 0;
          }
          if (target.NORMAL !== undefined) {
            const tn = readFloats(target.NORMAL, 3, `${label} morph target ${ti} NORMAL`);
            if (tn.count === vertexCount) {
              entry.normals = new Float32Array(tn.data);
              for (let i = 0; i < entry.normals.length; i++) {
                if (!Number.isFinite(entry.normals[i])) entry.normals[i] = 0;
              }
            } else warn(`${label}: morph target ${ti} NORMAL count mismatch; normal deltas dropped`);
          }
          morphTargets.push(entry);
        } catch (e) {
          warn(`${label}: morph target skipped (${e.message})`);
        }
      });
      if (morphTargets.length) {
        geometry.morphTargets = morphTargets;
        const declared = Array.isArray(prim._weights) ? prim._weights : null;
        geometry.morphWeights = morphTargets.map((_, i) => num(declared?.[i], 0, -10, 10));
      }
    }
    return geometry;
  }

  let emittedPrims = 0, primBudgetWarned = false;
  function emitMesh(meshIndex, node) {
    const meshDef = jsonMeshes[meshIndex];
    if (!meshDef) {
      warn(`node "${node?.name || '?'}": mesh ${meshIndex} does not exist; skipped`);
      return;
    }
    const prims = Array.isArray(meshDef.primitives) ? meshDef.primitives.slice(0, MAX_PRIMS_PER_MESH) : [];
    if (!prims.length) warn(`mesh ${meshIndex} ("${meshDef.name || ''}") has no primitives`);
    const rig = node && node.skin !== null ? (rigBySkin.get(node.skin) ?? null) : null;
    if (node && node.skin !== null && !rig) {
      warn(`node "${node.name}": skin ${node.skin} could not be built; mesh loads unskinned`);
    }
    prims.forEach((prim, primIndex) => {
      if (emittedPrims >= MAX_TOTAL_PRIMS) {
        if (!primBudgetWarned) { primBudgetWarned = true; warn(`total primitive budget (${MAX_TOTAL_PRIMS}) reached; remaining primitives skipped`); }
        return;
      }
      emittedPrims++;
      const baseName = node?.name || meshDef.name || `mesh_${meshIndex}`;
      const label = prims.length > 1 ? `${baseName} primitive ${primIndex}` : baseName;
      try {
        const geometry = parsePrimitive(
          { ...prim, _weights: node?.weights ?? meshDef.weights }, label, rig?.bones?.length ?? null);
        meshes.push({
          name: label,
          geometry,
          material: parseMaterial(prim?.material),
          rig: geometry.skinIndices ? rig : null,
          morphWeights: geometry.morphWeights ? [...geometry.morphWeights] : null,
          weights: geometry.morphWeights ? [...geometry.morphWeights] : null,
          nodeIndex: node ? node.index : null,
          meshIndex,
          primitiveIndex: primIndex,
          position: node ? [...node.position] : [0, 0, 0],
          rotation: node ? [...node.rotation] : [0, 0, 0, 1],
          scale: node ? [...node.scale] : [1, 1, 1],
          worldMatrix: node ? Float32Array.from(node.worldMatrix) : identity16(),
        });
      } catch (e) {
        warn(`mesh skipped — ${e.message}`);
      }
    });
  }

  const referencedMeshes = new Set();
  for (const node of nodes) {
    if (node.mesh !== null) {
      referencedMeshes.add(node.mesh);
      emitMesh(node.mesh, node);
    }
  }
  jsonMeshes.forEach((_, meshIndex) => {
    if (!referencedMeshes.has(meshIndex)) emitMesh(meshIndex, null);
  });

  // ---- animations -----------------------------------------------------------
  const jsonAnimations = Array.isArray(json.animations) ? json.animations.slice(0, MAX_ANIMATIONS) : [];
  const PATHS = { translation: ['positions', 3], rotation: ['rotations', 4], scale: ['scales', 3] };
  const animations = [];
  jsonAnimations.forEach((anim, animIndex) => {
    const name = anim?.name || `animation_${animIndex}`;
    const tracks = {};
    let duration = 0;
    const samplers = Array.isArray(anim?.samplers) ? anim.samplers : [];
    const channels = Array.isArray(anim?.channels) ? anim.channels.slice(0, MAX_CHANNELS) : [];
    for (const channel of channels) {
      try {
        const sampler = samplers[channel?.sampler];
        if (!sampler) throw new Error(`sampler ${channel?.sampler} does not exist`);
        const target = channel.target || {};
        const path = target.path;
        if (!PATHS[path] && path !== 'weights') throw new Error(`unknown channel path "${path}"`);
        const node = nodes[target.node];
        if (!node) throw new Error(`target node ${target.node} does not exist`);
        // Morph weights: component count = target count of the node's mesh
        // (inferred from value/time counts when the mesh is unknown).
        let field, components;
        if (path === 'weights') {
          field = 'weights';
          const meshDef = node.mesh !== null ? jsonMeshes[node.mesh] : null;
          components = meshDef?.primitives?.[0]?.targets?.length || 0;
        } else {
          [field, components] = PATHS[path];
        }
        const timesAcc = readFloats(sampler.input, 1, `animation "${name}" times`);
        let valuesAcc;
        if (path === 'weights' && !components) {
          const raw = readAccessor(sampler.output, `animation "${name}" weights values`);
          if (!timesAcc.count || raw.count % timesAcc.count !== 0) {
            throw new Error(`weights channel on "${node.name}" has ${raw.count} values for ${timesAcc.count} times`);
          }
          components = raw.count / timesAcc.count;
          valuesAcc = { data: raw.data instanceof Float32Array ? raw.data : Float32Array.from(raw.data), count: timesAcc.count };
        } else if (path === 'weights') {
          const raw = readAccessor(sampler.output, `animation "${name}" weights values`);
          if (raw.components !== 1 || raw.count !== timesAcc.count * components
            && !(sampler.interpolation === 'CUBICSPLINE' && raw.count === timesAcc.count * components * 3)) {
            throw new Error(`weights channel on "${node.name}" has ${raw.count} values, expected ${timesAcc.count * components}`);
          }
          valuesAcc = { data: raw.data instanceof Float32Array ? raw.data : Float32Array.from(raw.data), count: raw.count / components };
        } else {
          valuesAcc = readFloats(sampler.output, components, `animation "${name}" ${path} values`);
        }
        const interpolation = sampler.interpolation || 'LINEAR';
        if (!['LINEAR', 'STEP', 'CUBICSPLINE'].includes(interpolation)) {
          warn(`animation "${name}": unknown interpolation "${interpolation}"; treating as LINEAR`);
        }
        let values = valuesAcc.data;
        let keyCount = valuesAcc.count;
        if (interpolation === 'CUBICSPLINE') {
          // Each key stores [in-tangent, value, out-tangent]; keep the value.
          if (valuesAcc.count !== timesAcc.count * 3) {
            throw new Error(`CUBICSPLINE output has ${valuesAcc.count} values for ${timesAcc.count} keys`);
          }
          warn(`animation "${name}": CUBICSPLINE channel on "${node.name}" (${path}) sampled at key values only; tangents dropped`);
          const sampled = new Float32Array(timesAcc.count * components);
          for (let k = 0; k < timesAcc.count; k++) {
            sampled.set(
              values.subarray((k * 3 + 1) * components, (k * 3 + 2) * components),
              k * components,
            );
          }
          values = sampled;
          keyCount = timesAcc.count;
        }
        if (keyCount !== timesAcc.count) {
          throw new Error(`${path} channel on "${node.name}" has ${keyCount} values for ${timesAcc.count} times`);
        }
        const times = new Float32Array(timesAcc.data);
        for (let i = 0; i < times.length; i++) {
          if (!Number.isFinite(times[i]) || times[i] < 0) times[i] = i > 0 ? times[i - 1] : 0;
          if (i > 0 && times[i] < times[i - 1]) times[i] = times[i - 1];
        }
        const out = new Float32Array(values);
        if (path === 'rotation') {
          for (let i = 0; i < out.length; i += 4) {
            const q = quatNorm([out[i], out[i + 1], out[i + 2], out[i + 3]]);
            out.set(q, i);
          }
        } else {
          for (let i = 0; i < out.length; i++) if (!Number.isFinite(out[i])) out[i] = path === 'scale' ? 1 : 0;
        }
        const trackName = node.trackName || node.name;
        let track = Object.prototype.hasOwnProperty.call(tracks, trackName) ? tracks[trackName] : null;
        if (!track) {
          track = { times, interpolations: {}, timesByField: {} };
          setOwn(tracks, trackName, track);
        }
        if (track[field]) warn(`animation "${name}": duplicate ${path} channel for "${node.name}"; keeping the last`);
        // Channels for one bone usually share a time base. If they don't,
        // track.times keeps the longest and timesByField stays exact.
        const sameTimes = times.length === track.times.length
          && times.every((t, i) => Math.abs(t - track.times[i]) < 1e-6);
        if (!sameTimes && Object.keys(track.timesByField).length) {
          warn(`animation "${name}": "${node.name}" channels have different time bases; see track.timesByField`);
        }
        if (times.length > track.times.length) track.times = times;
        track.timesByField[field] = times;
        track[field] = out;
        track.interpolations[field] = interpolation === 'CUBICSPLINE' ? 'LINEAR' : interpolation;
        if (times.length) duration = Math.max(duration, times[times.length - 1]);
      } catch (e) {
        warn(`animation "${name}": channel skipped (${e.message})`);
      }
    }
    animations.push({ name, duration, tracks });
  });

  // ---- punctual lights / cameras / scenes / images (metadata) -------------
  const lightDefs = Array.isArray(json.extensions?.KHR_lights_punctual?.lights)
    ? json.extensions.KHR_lights_punctual.lights : [];
  const lights = [];
  for (const node of nodes) {
    if (node.light === null) continue;
    const def = lightDefs[node.light];
    if (!def) { warn(`node "${node.name}": light ${node.light} does not exist; skipped`); continue; }
    const type = ['directional', 'point', 'spot'].includes(def.type) ? def.type : null;
    if (!type) { warn(`light ${node.light} ("${def.name || ''}"): unknown type "${def.type}"; skipped`); continue; }
    lights.push({
      name: def.name || node.name,
      type,
      color: Array.isArray(def.color)
        ? [clamp(num(def.color[0], 1), 0, 1), clamp(num(def.color[1], 1), 0, 1), clamp(num(def.color[2], 1), 0, 1)]
        : [1, 1, 1],
      intensity: clamp(num(def.intensity, 1), 0, 1e5),
      range: Number.isFinite(def.range) && def.range > 0 ? Math.min(def.range, 1e7) : null,
      innerConeAngle: type === 'spot' ? clamp(num(def.spot?.innerConeAngle), 0, Math.PI / 2) : null,
      outerConeAngle: type === 'spot' ? clamp(num(def.spot?.outerConeAngle, Math.PI / 4), 0, Math.PI / 2) : null,
      nodeIndex: node.index,
      position: [...node.position],
      rotation: [...node.rotation],
      worldMatrix: Float32Array.from(node.worldMatrix),
    });
  }
  const cameras = (Array.isArray(json.cameras) ? json.cameras.slice(0, 1024) : []).map((cam, i) => ({
    index: i,
    name: cam?.name || `camera_${i}`,
    type: cam?.type === 'orthographic' ? 'orthographic' : 'perspective',
    yfov: clamp(num(cam?.perspective?.yfov, Math.PI / 4), 0.01, Math.PI - 0.01),
    aspectRatio: Number.isFinite(cam?.perspective?.aspectRatio) ? clamp(cam.perspective.aspectRatio, 0.01, 100) : null,
    znear: clamp(num(cam?.perspective?.znear ?? cam?.orthographic?.znear, 0.1), 1e-4, 1e6),
    zfar: Number.isFinite(cam?.perspective?.zfar ?? cam?.orthographic?.zfar)
      ? clamp(cam.perspective?.zfar ?? cam.orthographic.zfar, 1e-3, 1e7) : null,
    xmag: clamp(num(cam?.orthographic?.xmag, 1), -1e6, 1e6),
    ymag: clamp(num(cam?.orthographic?.ymag, 1), -1e6, 1e6),
    nodeIndex: nodes.find((n) => n.camera === i)?.index ?? null,
  }));
  const scenes = (Array.isArray(json.scenes) ? json.scenes.slice(0, 1024) : []).map((sc, i) => ({
    index: i,
    name: sc?.name || `scene_${i}`,
    nodes: Array.isArray(sc?.nodes) ? sc.nodes.filter((n) => nodes[n]) : [],
  }));
  const images = (Array.isArray(json.images) ? json.images.slice(0, 4096) : []).map((img, i) => {
    let data = null;
    let mimeFromUri = null;
    if (Number.isInteger(img?.bufferView)) {
      try {
        const { buffer, start, length } = readRawView(img.bufferView, `image ${i}`);
        data = buffer.subarray(start, start + length);
      } catch (e) { warn(`image ${i} ("${img?.name || ''}"): ${e.message}`); }
    } else if (typeof img?.uri === 'string' && img.uri.startsWith('data:')) {
      try {
        const comma = img.uri.indexOf(',');
        const meta = comma >= 0 ? img.uri.slice(5, comma) : '';
        const payload = comma >= 0 ? img.uri.slice(comma + 1) : '';
        if (/;base64/i.test(meta) && typeof atob === 'function') {
          const bin = atob(payload);
          data = new Uint8Array(bin.length);
          for (let b = 0; b < bin.length; b++) data[b] = bin.charCodeAt(b);
        } else if (payload) {
          data = new TextEncoder().encode(decodeURIComponent(payload));
        }
        if (!img.mimeType && meta) mimeFromUri = meta.split(';')[0];
      } catch (e) { warn(`image ${i} ("${img?.name || ''}"): data URI could not be decoded (${e.message})`); }
    }
    return {
      index: i,
      name: img?.name || `image_${i}`,
      mimeType: img?.mimeType || mimeFromUri || null,
      uri: typeof img?.uri === 'string' && !img.uri.startsWith('data:') ? img.uri : null,
      data, // embedded bytes (not decoded); null for external images
    };
  });
  const jsonTextures = Array.isArray(json.textures) ? json.textures : [];
  for (const mesh of meshes) {
    const maps = mesh.material?.maps;
    if (!maps) continue;
    for (const key of Object.keys(maps)) {
      const ref = maps[key];
      if (!ref) continue;
      const tex = jsonTextures[ref.textureIndex];
      const image = Number.isInteger(tex?.source) ? images[tex.source] : null;
      maps[key] = image ? { ...ref, image, sampler: Number.isInteger(tex?.sampler) ? tex.sampler : null } : null;
    }
  }

  return {
    json,
    meshes,
    rigs,
    animations,
    nodes,
    lights,
    cameras,
    scenes,
    images,
    warnings,
    scene: Number.isInteger(json.scene) ? json.scene : 0,
  };
}


/** Convert parsed glTF animations to AnimationClips (flat typed arrays -> key lists). */
function toClips(animations) {
  const clips = {};
  for (const anim of animations || []) {
    const tracks = {};
    for (const [bone, track] of Object.entries(anim.tracks || {})) {
      const times = Array.from(track.times || []);
      const out = { times };
      const conv = (flat, n) => {
        if (!flat) return undefined;
        const arr = [];
        for (let i = 0; i + n <= flat.length; i += n) arr.push(Array.from(flat.slice(i, i + n)));
        return arr;
      };
      out.positions = conv(track.positions, 3);
      out.rotations = conv(track.rotations, 4);
      out.scales = conv(track.scales, 3);
      setOwn(tracks, bone, out);
    }
    setOwn(clips, anim.name, new AnimationClip({ name: anim.name, duration: anim.duration, loop: true, tracks }));
  }
  return clips;
}

/**
 * Attach a parsed GLB to an engine/scene: spawns mesh entities (skinned
 * where a rig exists), builds an Animator from the clips, registers it.
 * Adds {entities, rig, animator, clips} to the parse result.
 */
function attachGLB(result, opts) {
  const engine = opts.engine || null;
  const scene = opts.scene || engine?.scene || null;
  result.clips = toClips(result.animations);
  result.rig = result.rigs?.[0] || null;
  result.animator = result.rig ? new Animator(result.rig, result.clips) : null;
  result.entities = [];
  if (!scene) return result;
  const nodePivots = new Map();
  const ensureNodePivot = (nodeIndex) => {
    const nodes = result.nodes || [];
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= nodes.length) return null;
    const chain = [];
    const seen = new Set();
    let index = nodeIndex;
    while (index >= 0 && index < nodes.length && !nodePivots.has(index) && !seen.has(index)) {
      seen.add(index);
      chain.push(nodes[index]);
      index = nodes[index].parent;
    }
    let parent = nodePivots.get(index) || null;
    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      parent = scene.add({
        name: `${node.name} (glTF node)`,
        position: node.position,
        rotation: node.rotation,
        scale: node.scale,
        parent: parent?.id ?? null,
      });
      nodePivots.set(node.index, parent);
    }
    return nodePivots.get(nodeIndex) || null;
  };
  for (const mesh of (result.meshes || []).slice(0, MAX_MESHES)) {
    try {
    const pivot = ensureNodePivot(mesh.nodeIndex);
    const position = pivot ? [0, 0, 0] : mesh.position;
    const rotation = pivot ? [0, 0, 0, 1] : mesh.rotation;
    const scale = pivot ? [1, 1, 1] : mesh.scale;
    const props = {
      name: mesh.name, position, rotation, scale, parent: pivot?.id ?? null,
      mesh: { geo: mesh.geometry, material: mesh.material },
    };
    const e = engine?.spawn
      ? engine.spawn({ geo: mesh.geometry, material: mesh.material, position, rotation, scale, name: mesh.name, lod: false })
      : scene.add(props);
    if (e && typeof e === 'object') {
      if (pivot && engine?.spawn) e.parent = pivot.id;
      if (mesh.rig) e.rig = mesh.rig;
      if (result.animator) e.animator = result.animator;
      result.entities.push(e);
    }
    } catch { /* one bad mesh must not abort attaching the rest */ }
  }
  for (const light of result.lights || []) {
    const type = light.type === 'directional' ? 'sun' : light.type;
    if (engine?.addLight) engine.addLight(type, { color: light.color, intensity: light.intensity, range: light.range || undefined, position: light.position, name: light.name });
  }
  if (result.animator && typeof engine?.addAnimator === 'function') {
    engine.addAnimator(result.animator, result.entities[0] || null);
  }
  return result;
}

/**
 * Load a GLB from a URL (fetch) or an in-memory buffer.
 * @param {string|ArrayBuffer|Uint8Array|Blob} urlOrBuffer
 * @param {{fetchImpl?:Function, headers?:object, signal?:AbortSignal, engine?:object, scene?:object}} [opts]
 * With opts.engine/scene, meshes attach to the scene and the result gains
 * {entities, rig, animator, clips}.
 */
export async function loadGLB(urlOrBuffer, opts = {}) {
  opts = opts && typeof opts === 'object' ? opts : {};
  if (typeof urlOrBuffer === 'string') {
    const fetchImpl = typeof opts.fetchImpl === 'function' ? opts.fetchImpl : (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchImpl) throw new Error('loadGLB: no fetch implementation available in this environment');
    const response = await fetchImpl(urlOrBuffer, { headers: opts.headers, signal: opts.signal });
    if (!response || response.ok === false) {
      throw new Error(`loadGLB: failed to fetch "${urlOrBuffer}"${response ? ` (HTTP ${response.status})` : ''}`);
    }
    if (typeof response.arrayBuffer !== 'function') {
      throw new Error(`loadGLB: response for "${urlOrBuffer}" has no arrayBuffer()`);
    }
    const buffer = await response.arrayBuffer();
    const parsed = parseGLB(buffer);
    await bindGLBTextures(parsed, { ...opts, baseUrl: urlOrBuffer });
    const result = attachGLB(parsed, opts);
    result.url = urlOrBuffer;
    return result;
  }
  if (urlOrBuffer && typeof urlOrBuffer.arrayBuffer === 'function') {
    const parsed = parseGLB(await urlOrBuffer.arrayBuffer());
    await bindGLBTextures(parsed, opts);
    return attachGLB(parsed, opts); // Blob / File
  }
  const parsed = parseGLB(urlOrBuffer);
  await bindGLBTextures(parsed, opts);
  return attachGLB(parsed, opts);
}

function resolveUrl(baseUrl, uri) {
  if (!uri) return null;
  if (/^(https?:|data:|blob:)/i.test(uri)) return uri;
  if (!baseUrl || typeof baseUrl !== 'string') return uri;
  try { return new URL(uri, baseUrl).href; } catch { return uri; }
}

/**
 * Decode glTF images and attach Texture objects to parsed materials.
 * Safe to call more than once; already-bound maps are left alone.
 */
export async function bindGLBTextures(parsed, opts = {}) {
  if (!parsed || !Array.isArray(parsed.meshes)) return parsed;
  const cache = new Map();
  const fetchImpl = typeof opts.fetchImpl === 'function' ? opts.fetchImpl : (typeof fetch !== 'undefined' ? fetch : null);
  const loadImage = async (image) => {
    if (!image) return null;
    const key = image.index;
    if (cache.has(key)) return cache.get(key);
    let tex = null;
    try {
      if (image.data?.length) {
        const decoded = await decodeImageBytes(image.data, image.mimeType || 'image/png');
        tex = decoded.data
          ? Texture.fromPixels(decoded.width, decoded.height, decoded.data, { wrap: 'repeat' })
          : new Texture(decoded.image, { wrap: 'repeat' });
      } else if (image.uri && fetchImpl) {
        const url = resolveUrl(opts.baseUrl, image.uri);
        tex = new Texture(url, { wrap: 'repeat' });
      }
    } catch (err) {
      parsed.warnings?.push?.(`image ${image.index}: ${err?.message || err}`);
    }
    cache.set(key, tex);
    return tex;
  };
  for (const mesh of parsed.meshes) {
    const mat = mesh.material;
    const maps = mat?.maps;
    if (!maps) continue;
    const base = await loadImage(maps.baseColor?.image);
    const mr = await loadImage(maps.metallicRoughness?.image);
    const nrm = await loadImage(maps.normal?.image);
    const em = await loadImage(maps.emissive?.image);
    const ao = await loadImage(maps.occlusion?.image);
    if (base) mat.tex = base;
    if (mr) mat.metallicRoughnessMap = mr;
    if (nrm) mat.normalMap = nrm;
    if (em) mat.emissiveMap = em;
    if (ao) mat.occlusionMap = ao;
    if (maps.normal?.scale != null) mat.normalScale = maps.normal.scale;
    if (mat.alphaMode) mat.alphaCutoff = mat.alphaCutoff ?? 0.5;
    const uvSets = [maps.baseColor, maps.metallicRoughness, maps.normal, maps.emissive, maps.occlusion]
      .filter(Boolean).map((ref) => ref.texCoord || 0);
    const wantsUv1 = uvSets.some((set) => set === 1);
    if (wantsUv1 && mesh.geometry?.uvs1) {
      if (uvSets.some((set) => set !== 1)) {
        parsed.warnings?.push?.(`mesh "${mesh.name}": mixed UV sets; using TEXCOORD_1 for this primitive`);
      }
      mesh.geometry.uvs = mesh.geometry.uvs1;
    } else if (uvSets.some((set) => set > 0)) {
      parsed.warnings?.push?.(`mesh "${mesh.name}": texture texCoord ${uvSets.find((set) => set > 0)} is unavailable; using TEXCOORD_0`);
    }
  }
  parsed.texturesBound = true;
  return parsed;
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

function collectEntities(input) {
  // A parseGLB result: rebuild entities from its nodes + mesh primitives so
  // exportGLB(parseGLB(bytes)) round-trips instead of writing an empty node.
  if (input && typeof input === 'object' && !Array.isArray(input)
    && Array.isArray(input.meshes) && Array.isArray(input.nodes)
    && input.meshes.every((m) => m && typeof m === 'object' && 'geometry' in m)) {
    const byNode = new Map();
    const entities = input.nodes.map((node, i) => {
      const entity = {
        id: `node_${i}`, name: node.name,
        position: node.position, rotation: node.rotation, scale: node.scale,
        parent: node.parent >= 0 ? `node_${node.parent}` : null,
        children: [],
      };
      byNode.set(i, entity);
      return entity;
    });
    const extra = [];
    for (const mesh of input.meshes) {
      const holder = mesh.nodeIndex !== null && byNode.has(mesh.nodeIndex)
        ? byNode.get(mesh.nodeIndex) : null;
      if (holder && !holder.geometry) {
        holder.geometry = mesh.geometry;
        holder.material = mesh.material;
      } else {
        // Extra primitive on a node (or unreferenced mesh): child entity
        // carrying the geometry, inheriting the holder's transform via parent.
        extra.push({
          name: mesh.name, geometry: mesh.geometry, material: mesh.material,
          position: holder ? [0, 0, 0] : mesh.position,
          rotation: holder ? [0, 0, 0, 1] : mesh.rotation,
          scale: holder ? [1, 1, 1] : mesh.scale,
          parent: holder || null,
        });
      }
    }
    for (const light of input.lights || []) {
      const holder = byNode.get(light.nodeIndex);
      if (holder) holder.light = light;
    }
    return [...entities, ...extra];
  }
  const out = [];
  const seen = new Set();
  const visit = (root) => {
    const stack = [root];
    while (stack.length && out.length < 100000) {
      const entity = stack.pop();
      if (!entity || typeof entity !== 'object' || seen.has(entity)) continue;
      seen.add(entity);
      out.push(entity);
      if (Array.isArray(entity.children)) {
        for (let i = entity.children.length - 1; i >= 0; i--) {
          const child = entity.children[i];
          if (child && typeof child === 'object') stack.push(child);
        }
      }
    }
  };
  if (Array.isArray(input)) {
    for (const e of input) visit(e);
  } else if (input && typeof input === 'object') {
    if (input.entities instanceof Map) for (const e of input.entities.values()) visit(e);
    else if (Array.isArray(input.entities)) for (const e of input.entities) visit(e);
    else visit(input); // a single entity (possibly with children)
  }
  return out;
}

function entityGeometry(entity) {
  return entity.mesh?.geo || entity.mesh?.geometry || entity.geometry || entity.geo || null;
}

function entityMaterial(entity) {
  return entity.mesh?.material || entity.material || {};
}

function toFloat32(data, components, vertexCount, fill) {
  const out = new Float32Array(vertexCount * components);
  if (data && typeof data.length === 'number') {
    const n = Math.min(data.length, out.length);
    for (let i = 0; i < n; i++) out[i] = Number.isFinite(data[i]) ? data[i] : fill[i % components];
    for (let i = n; i < out.length; i++) out[i] = fill[i % components];
  } else {
    for (let i = 0; i < out.length; i++) out[i] = fill[i % components];
  }
  return out;
}

/**
 * Write entities (or a Scene) as a minimal valid GLB.
 * Reads entity.mesh.geo {positions,normals,uvs,indices}, entity
 * position/rotation(quaternion)/scale, and material color/metallic/roughness
 * (+ emissive/opacity when present). Parent links (object or id) are kept.
 * Morph targets/weights and entity.light (KHR_lights_punctual) are written;
 * a parseGLB result may be passed back in. Skinning/animation are not written.
 * @returns {ArrayBuffer}
 */
export function exportGLB(entitiesOrScene) {
  const entities = collectEntities(entitiesOrScene);
  const binParts = [];
  let binLength = 0;
  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const materials = [];
  const nodes = [];

  function addBufferView(typedArray) {
    const byteLength = typedArray.byteLength;
    const padding = (4 - (binLength % 4)) % 4;
    if (padding) { binParts.push(new Uint8Array(padding)); binLength += padding; }
    const byteOffset = binLength;
    binParts.push(new Uint8Array(typedArray.buffer, typedArray.byteOffset, byteLength));
    binLength += byteLength;
    bufferViews.push({ buffer: 0, byteOffset, byteLength });
    return bufferViews.length - 1;
  }

  function addAccessor(typedArray, componentType, type, withMinMax = false) {
    const components = TYPE_COMPONENTS[type];
    const accessor = {
      bufferView: addBufferView(typedArray),
      componentType,
      count: typedArray.length / components,
      type,
    };
    if (withMinMax) {
      const min = new Array(components).fill(Infinity);
      const max = new Array(components).fill(-Infinity);
      for (let i = 0; i < typedArray.length; i++) {
        const c = i % components;
        if (typedArray[i] < min[c]) min[c] = typedArray[i];
        if (typedArray[i] > max[c]) max[c] = typedArray[i];
      }
      accessor.min = min.map((v) => (Number.isFinite(v) ? v : 0));
      accessor.max = max.map((v) => (Number.isFinite(v) ? v : 0));
    }
    accessors.push(accessor);
    return accessors.length - 1;
  }

  const nodeIndexByEntity = new Map(entities.map((e, i) => [e, i]));
  const nodeIndexById = new Map();
  entities.forEach((e, i) => {
    if (e.id === undefined || e.id === null) return;
    if (nodeIndexById.has(e.id)) {
      if (typeof console !== 'undefined') console.warn(`Four.js exportGLB: duplicate entity id "${e.id}"; parent links resolve to the first`);
    } else nodeIndexById.set(e.id, i);
  });

  entities.forEach((entity, i) => {
    const node = { name: String(entity.name || `entity_${i}`) };
    const position = vec3(entity.position, [0, 0, 0]);
    if (position.some((v) => v !== 0)) node.translation = position;
    let rotation = null;
    if (Array.isArray(entity.rotation) || ArrayBuffer.isView(entity.rotation)) {
      rotation = entity.rotation.length === 3
        ? quat.fromEulerDeg(entity.rotation) // tolerate Euler degrees
        : quatNorm(Array.from(entity.rotation));
    }
    if (rotation && rotation.some((v, k) => Math.abs(v - [0, 0, 0, 1][k]) > 1e-7)) node.rotation = rotation;
    const scale = typeof entity.scale === 'number'
      ? [entity.scale, entity.scale, entity.scale].map((v) => num(v, 1))
      : vec3(entity.scale, [1, 1, 1]);
    if (scale.some((v) => v !== 1)) node.scale = scale;

    const geo = entityGeometry(entity);
    if (geo && geo.positions && geo.positions.length >= 3 && geo.positions.length <= 12000000) {
      const vertexCount = Math.floor(geo.positions.length / 3);
      const positions = toFloat32(geo.positions, 3, vertexCount, [0, 0, 0]);
      let indices;
      if (geo.indices && geo.indices.length >= 3) {
        const clean = [];
        for (let k = 0; k + 2 < geo.indices.length; k += 3) {
          const a = geo.indices[k], b = geo.indices[k + 1], c = geo.indices[k + 2];
          if (Number.isInteger(a) && Number.isInteger(b) && Number.isInteger(c)
            && a < vertexCount && b < vertexCount && c < vertexCount && a >= 0 && b >= 0 && c >= 0) {
            clean.push(a, b, c);
          }
        }
        indices = clean;
      } else {
        indices = Array.from({ length: vertexCount - (vertexCount % 3) }, (_, k) => k);
      }
      if (indices.length >= 3) {
        const indexArray = vertexCount > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
        const normals = geo.normals && geo.normals.length >= vertexCount * 3
          ? toFloat32(geo.normals, 3, vertexCount, [0, 1, 0])
          : computeNormals(positions, indexArray);
        for (let k = 0; k < normals.length; k += 3) {
          const l = Math.hypot(normals[k], normals[k + 1], normals[k + 2]);
          if (l > 1e-12) { normals[k] /= l; normals[k + 1] /= l; normals[k + 2] /= l; }
          else { normals[k] = 0; normals[k + 1] = 1; normals[k + 2] = 0; }
        }
        const uvs = toFloat32(geo.uvs, 2, vertexCount, [0, 0]);

        const mat = entityMaterial(entity) || {};
        const color = colorToRGB(mat.color, [0.8, 0.8, 0.82]);
        const opacity = clamp(num(mat.opacity, 1), 0, 1);
        const materialDef = {
          name: String(mat.name || `${node.name} material`),
          pbrMetallicRoughness: {
            baseColorFactor: [color[0], color[1], color[2], opacity],
            metallicFactor: clamp(num(mat.metallic ?? mat.metalness, 0), 0, 1),
            roughnessFactor: clamp(num(mat.roughness, 0.55), 0, 1),
          },
        };
        const emissive = colorToRGB(mat.emissive, [0, 0, 0]);
        const emissiveIntensity = num(mat.emissiveIntensity, 1, 0, 64);
        if (emissive.some((v) => v > 0)) {
          materialDef.emissiveFactor = emissive.map((v) => clamp(v * emissiveIntensity, 0, 1));
        }
        if (mat.alphaMode === 'MASK') {
          materialDef.alphaMode = 'MASK';
          materialDef.alphaCutoff = clamp(num(mat.alphaCutoff, 0.5), 0, 1);
        } else if (opacity < 0.999 || mat.transparent) materialDef.alphaMode = 'BLEND';
        if (mat.side === 'double' || mat.side === 2) materialDef.doubleSided = true;
        materials.push(materialDef);

        const primitive = {
          attributes: {
            POSITION: addAccessor(positions, 5126, 'VEC3', true),
            NORMAL: addAccessor(normals, 5126, 'VEC3'),
            TEXCOORD_0: addAccessor(uvs, 5126, 'VEC2'),
          },
          indices: addAccessor(indexArray, vertexCount > 65535 ? 5125 : 5123, 'SCALAR'),
          material: materials.length - 1,
          mode: 4,
        };
        const meshDef = { name: node.name, primitives: [primitive] };
        if (Array.isArray(geo.morphTargets) && geo.morphTargets.length) {
          primitive.targets = geo.morphTargets.slice(0, MAX_MORPH_TARGETS).map((target) => {
            const def = {
              POSITION: addAccessor(
                toFloat32(target?.positions, 3, vertexCount, [0, 0, 0]), 5126, 'VEC3', true),
            };
            if (target?.normals) {
              def.NORMAL = addAccessor(
                toFloat32(target.normals, 3, vertexCount, [0, 0, 0]), 5126, 'VEC3');
            }
            return def;
          });
          const weights = geo.morphWeights || entity.morphWeights || entity.weights;
          meshDef.weights = primitive.targets.map((_, ti) => num(weights?.[ti]));
        }
        meshes.push(meshDef);
        node.mesh = meshes.length - 1;
      } else if (typeof console !== 'undefined') {
        console.warn(`Four.js exportGLB: entity "${node.name}" has no valid triangles; exported as an empty node`);
      }
    }
    nodes.push(node);
  });

  // Punctual lights from entity.light {type,color,intensity,range,spot...}.
  const lightDefs = [];
  entities.forEach((entity, i) => {
    const light = entity.light;
    if (!light || typeof light !== 'object') return;
    const type = light.type === 'sun' ? 'directional'
      : ['directional', 'point', 'spot'].includes(light.type) ? light.type : 'point';
    const color = colorToRGB(light.color, [1, 1, 1]);
    const def = {
      name: String(light.name || nodes[i].name),
      type,
      color,
      intensity: Math.max(0, num(light.intensity, 1)),
    };
    if (Number.isFinite(light.range) && light.range > 0) def.range = light.range;
    if (type === 'spot') {
      def.spot = {
        innerConeAngle: clamp(num(light.innerConeAngle ?? light.spot?.innerConeAngle), 0, Math.PI / 2),
        outerConeAngle: clamp(num(light.outerConeAngle ?? light.spot?.outerConeAngle, Math.PI / 4), 0, Math.PI / 2),
      };
    }
    nodes[i].extensions = { KHR_lights_punctual: { light: lightDefs.length } };
    lightDefs.push(def);
  });

  // Hierarchy from parent links (object reference or entity id). Parent
  // cycles are broken (the repeated node becomes a root) so the output is
  // always a valid forest.
  const parentOf = entities.map((entity, i) => {
    let parentIndex = -1;
    if (entity.parent && typeof entity.parent === 'object') {
      parentIndex = nodeIndexByEntity.get(entity.parent) ?? -1;
    } else if (entity.parent !== null && entity.parent !== undefined) {
      parentIndex = nodeIndexById.get(entity.parent) ?? -1;
    }
    return parentIndex === i ? -1 : parentIndex;
  });
  for (let i = 0; i < parentOf.length; i++) {
    const seen = new Set([i]);
    let cur = parentOf[i];
    while (cur >= 0) {
      if (seen.has(cur)) {
        if (typeof console !== 'undefined') console.warn('Four.js exportGLB: parent cycle broken at node ' + i);
        parentOf[i] = -1;
        break;
      }
      seen.add(cur);
      cur = parentOf[cur];
    }
  }
  const roots = [];
  parentOf.forEach((parentIndex, i) => {
    if (parentIndex >= 0) (nodes[parentIndex].children ||= []).push(i);
    else roots.push(i);
  });

  const gltf = {
    asset: { version: '2.0', generator: 'Four.js exportGLB' },
    scene: 0,
    scenes: [{ name: 'Scene', nodes: roots }],
    nodes,
  };
  if (lightDefs.length) {
    gltf.extensionsUsed = ['KHR_lights_punctual'];
    gltf.extensions = { KHR_lights_punctual: { lights: lightDefs } };
  }
  if (meshes.length) gltf.meshes = meshes;
  if (materials.length) gltf.materials = materials;
  if (accessors.length) {
    gltf.accessors = accessors;
    gltf.bufferViews = bufferViews;
    gltf.buffers = [{ byteLength: binLength }];
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPadding = (4 - (jsonBytes.length % 4)) % 4;
  const binPadding = (4 - (binLength % 4)) % 4;
  const totalLength = 12 + 8 + jsonBytes.length + jsonPadding
    + (binLength ? 8 + binLength + binPadding : 0);
  const out = new ArrayBuffer(totalLength);
  const bytes = new Uint8Array(out);
  const dv = new DataView(out);
  dv.setUint32(0, GLB_MAGIC, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, totalLength, true);
  let offset = 12;
  dv.setUint32(offset, jsonBytes.length + jsonPadding, true);
  dv.setUint32(offset + 4, CHUNK_JSON, true);
  bytes.set(jsonBytes, offset + 8);
  bytes.fill(0x20, offset + 8 + jsonBytes.length, offset + 8 + jsonBytes.length + jsonPadding);
  offset += 8 + jsonBytes.length + jsonPadding;
  if (binLength) {
    dv.setUint32(offset, binLength + binPadding, true);
    dv.setUint32(offset + 4, CHUNK_BIN, true);
    let p = offset + 8;
    for (const part of binParts) { bytes.set(part, p); p += part.byteLength; }
  }
  return out;
}
