// Four.js — glTF 2.0 binary (GLB) loading + a minimal GLB writer.
// Zero dependencies. Container-level corruption throws a clear Error;
// per-asset problems (a bad primitive, skin, or animation channel) are
// collected into `warnings` and that asset is skipped, so one broken mesh
// never takes down the whole model.
//
// Geometry matches the rest of Four.js: { positions, normals, uvs, indices }
// typed arrays (plus aabb), with skinIndices (Uint16Array, 4/vertex) and
// skinWeights (Float32Array, 4/vertex) added on skinned primitives.

import { Rig } from './rig.js';
import { clamp, colorToRGB, m4, M4, num, quat, quatNorm, vec3 } from './math.js';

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
    if (l > 1e-12) { normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l; }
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
  const scale = [sx || 1, sy || 1, sz || 1];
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
  const warn = (msg) => { if (!warnings.includes(msg)) warnings.push(msg); };
  if (declaredLength < bytes.byteLength) {
    warn(`GLB has ${bytes.byteLength - declaredLength} trailing byte(s) past the declared length; ignored`);
  }

  let json = null;
  let bin = null;
  let offset = 12;
  while (offset < declaredLength) {
    if (offset + 8 > declaredLength) throw new Error('parseGLB: truncated chunk header at end of file');
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + chunkLength > declaredLength) {
      throw new Error(`parseGLB: chunk at offset ${offset} overruns the file (length ${chunkLength})`);
    }
    if (chunkType === CHUNK_JSON) {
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
    offset = start + chunkLength;
  }
  if (!json || typeof json !== 'object') throw new Error('parseGLB: missing JSON chunk');
  if (json.asset?.version && !String(json.asset.version).startsWith('2')) {
    warn(`glTF asset version "${json.asset.version}" is not 2.x; parsing as 2.0 anyway`);
  }
  for (const ext of json.extensionsRequired || []) {
    warn(`glTF requires extension "${ext}", which Four.js does not implement; affected data may be missing`);
  }

  // ---- buffers ------------------------------------------------------------
  const buffers = (Array.isArray(json.buffers) ? json.buffers : []).map((buf, i) => {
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

  function readRawView(viewIndex, what) {
    const bv = bufferViews[viewIndex];
    if (!bv) throw new Error(`${what}: bufferView ${viewIndex} does not exist`);
    const buffer = buffers[bv.buffer ?? 0];
    if (!buffer) throw new Error(`${what}: buffer ${bv.buffer ?? 0} is unavailable`);
    const start = bv.byteOffset || 0;
    const length = bv.byteLength;
    if (!Number.isFinite(length) || length < 0 || start < 0 || start + length > buffer.byteLength) {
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
    const comp = COMPONENT[acc.componentType];
    if (!comp) throw new Error(`${what}: unknown componentType ${acc.componentType}`);
    const components = TYPE_COMPONENTS[acc.type];
    if (!components) throw new Error(`${what}: unknown accessor type "${acc.type}"`);
    const count = acc.count;
    if (!Number.isInteger(count) || count < 0) throw new Error(`${what}: invalid count ${count}`);
    const normalized = !!acc.normalized && acc.componentType !== 5126;
    const elemSize = comp.size * components;
    const total = count * components;

    let raw;
    if (acc.bufferView === undefined || acc.bufferView === null) {
      raw = new comp.Array(total); // sparse-only accessor: base is zeros
    } else {
      const { buffer, start, length, byteStride } = readRawView(acc.bufferView, what);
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
        for (let s = 0; s < acc.sparse.count; s++) {
          const target = idxDv[idxGet](idxView.start + (acc.sparse.indices.byteOffset || 0) + s * idxComp.size, true);
          if (target >= count) continue;
          const vBase = valView.start + (acc.sparse.values.byteOffset || 0) + s * elemSize;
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
    if (pbr.baseColorTexture || pbr.metallicRoughnessTexture || m.normalTexture || m.emissiveTexture) {
      warn(`material "${m.name || index}": textures are not loaded by parseGLB; using factor values only`);
    }
    const opacity = clamp(num(base[3], 1), 0, 1);
    return {
      name: m.name || null,
      color: [clamp(num(base[0], 1), 0, 1), clamp(num(base[1], 1), 0, 1), clamp(num(base[2], 1), 0, 1)],
      metallic: clamp(num(pbr.metallicFactor, 1), 0, 1),
      roughness: clamp(num(pbr.roughnessFactor, 1), 0, 1),
      emissive: Array.isArray(m.emissiveFactor)
        ? [num(m.emissiveFactor[0]), num(m.emissiveFactor[1]), num(m.emissiveFactor[2])]
        : [0, 0, 0],
      opacity,
      transparent: m.alphaMode === 'BLEND' || opacity < 0.999,
      side: m.doubleSided ? 'double' : 'front',
    };
  }

  // ---- nodes --------------------------------------------------------------
  const jsonNodes = Array.isArray(json.nodes) ? json.nodes : [];
  const nodes = jsonNodes.map((n, i) => {
    const node = n && typeof n === 'object' ? n : {};
    let position = vec3(node.translation, [0, 0, 0]);
    let rotation = quatNorm(Array.isArray(node.rotation) ? node.rotation : [0, 0, 0, 1]);
    let scale = vec3(node.scale, [1, 1, 1]);
    let matrix = null;
    if (Array.isArray(node.matrix) && node.matrix.length === 16) {
      matrix = Float32Array.from(node.matrix.map((v) => num(v)));
      ({ position, rotation, scale } = decomposeMatrix(matrix));
    } else if (node.matrix !== undefined) {
      warn(`node ${i} ("${node.name || ''}"): matrix is not 16 numbers; using TRS instead`);
    }
    const localMatrix = matrix ? Float32Array.from(matrix) : m4.fromTRS(M4(), position, rotation, scale);
    return {
      index: i,
      name: node.name || `node_${i}`,
      parent: -1,
      children: Array.isArray(node.children) ? node.children.filter((c) => Number.isInteger(c)) : [],
      mesh: Number.isInteger(node.mesh) ? node.mesh : null,
      skin: Number.isInteger(node.skin) ? node.skin : null,
      position,
      translation: position,
      rotation,
      scale,
      matrix,
      localMatrix,
      worldMatrix: identity16(),
    };
  });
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
  // World matrices, cycle-safe.
  const worldDone = new Set();
  function computeWorld(index, stack) {
    if (worldDone.has(index)) return nodes[index].worldMatrix;
    if (stack.has(index)) {
      warn(`node hierarchy has a cycle at "${nodes[index].name}"; treating it as a root`);
      nodes[index].worldMatrix.set(nodes[index].localMatrix);
      worldDone.add(index);
      return nodes[index].worldMatrix;
    }
    stack.add(index);
    const node = nodes[index];
    if (node.parent >= 0 && nodes[node.parent]) {
      m4.mul(node.worldMatrix, computeWorld(node.parent, stack), node.localMatrix);
    } else {
      node.worldMatrix.set(node.localMatrix);
    }
    stack.delete(index);
    worldDone.add(index);
    return node.worldMatrix;
  }
  for (const node of nodes) computeWorld(node.index, new Set());

  // ---- skins / rigs ---------------------------------------------------------
  const jsonSkins = Array.isArray(json.skins) ? json.skins : [];
  const rigs = [];
  const rigBySkin = new Map();
  jsonSkins.forEach((skin, skinIndex) => {
    try {
      const joints = Array.isArray(skin?.joints) ? skin.joints.filter((j) => Number.isInteger(j)) : [];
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
      const seenNames = new Map();
      const bones = joints.map((nodeIndex, slot) => {
        const node = nodes[nodeIndex];
        if (!node) warn(`skin ${skinIndex}: joint node ${nodeIndex} does not exist; bone ${slot} is a placeholder`);
        let name = node?.name || `bone_${slot}`;
        if (seenNames.has(name)) {
          const n = seenNames.get(name) + 1;
          seenNames.set(name, n);
          warn(`skin ${skinIndex}: duplicate bone name "${name}" renamed to "${name}.${n}"`);
          name = `${name}.${n}`;
        } else seenNames.set(name, 0);
        const parentSlot = node && jointSlot.has(node.parent) ? jointSlot.get(node.parent) : -1;
        return {
          name,
          parent: parentSlot,
          parentName: null, // filled below once names settle
          nodeIndex,
          position: node ? [...node.position] : [0, 0, 0],
          rotation: node ? [...node.rotation] : [0, 0, 0, 1],
          scale: node ? [...node.scale] : [1, 1, 1],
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
  const jsonMeshes = Array.isArray(json.meshes) ? json.meshes : [];
  const meshes = [];

  function parsePrimitive(prim, label) {
    const attrs = prim?.attributes || {};
    if (attrs.POSITION === undefined) throw new Error(`${label}: primitive has no POSITION attribute`);
    const pos = readFloats(attrs.POSITION, 3, `${label} POSITION`);
    const vertexCount = pos.count;
    if (vertexCount === 0) throw new Error(`${label}: primitive has zero vertices`);
    const positions = new Float32Array(pos.data);
    let bad = 0;
    for (let i = 0; i < positions.length; i++) {
      if (!Number.isFinite(positions[i])) { positions[i] = 0; bad++; }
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
      if (a >= vertexCount || b >= vertexCount || c >= vertexCount || a < 0 || b < 0 || c < 0) { dropped++; continue; }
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

    const geometry = { positions, normals, uvs, indices, aabb: computeAABB(positions), lods: null };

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
          for (let i = 0; i < skinIndices.length; i++) skinIndices[i] = clamp(Math.round(num(j.data[i])), 0, 65535);
          const skinWeights = new Float32Array(w.data);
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
    if (prim.targets?.length) warn(`${label}: morph targets are not supported; base geometry used`);
    return geometry;
  }

  function emitMesh(meshIndex, node) {
    const meshDef = jsonMeshes[meshIndex];
    if (!meshDef) {
      warn(`node "${node?.name || '?'}": mesh ${meshIndex} does not exist; skipped`);
      return;
    }
    const prims = Array.isArray(meshDef.primitives) ? meshDef.primitives : [];
    if (!prims.length) warn(`mesh ${meshIndex} ("${meshDef.name || ''}") has no primitives`);
    const rig = node && node.skin !== null ? (rigBySkin.get(node.skin) ?? null) : null;
    if (node && node.skin !== null && !rig) {
      warn(`node "${node.name}": skin ${node.skin} could not be built; mesh loads unskinned`);
    }
    prims.forEach((prim, primIndex) => {
      const baseName = node?.name || meshDef.name || `mesh_${meshIndex}`;
      const label = prims.length > 1 ? `${baseName} primitive ${primIndex}` : baseName;
      try {
        const geometry = parsePrimitive(prim, label);
        meshes.push({
          name: label,
          geometry,
          material: parseMaterial(prim?.material),
          rig: geometry.skinIndices ? rig : null,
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
  const jsonAnimations = Array.isArray(json.animations) ? json.animations : [];
  const PATHS = { translation: ['positions', 3], rotation: ['rotations', 4], scale: ['scales', 3] };
  const animations = [];
  jsonAnimations.forEach((anim, animIndex) => {
    const name = anim?.name || `animation_${animIndex}`;
    const tracks = {};
    let duration = 0;
    const samplers = Array.isArray(anim?.samplers) ? anim.samplers : [];
    const channels = Array.isArray(anim?.channels) ? anim.channels : [];
    for (const channel of channels) {
      try {
        const sampler = samplers[channel?.sampler];
        if (!sampler) throw new Error(`sampler ${channel?.sampler} does not exist`);
        const target = channel.target || {};
        const path = target.path;
        if (path === 'weights') {
          warn(`animation "${name}": morph-weight channels are not supported; channel skipped`);
          continue;
        }
        if (!PATHS[path]) throw new Error(`unknown channel path "${path}"`);
        const node = nodes[target.node];
        if (!node) throw new Error(`target node ${target.node} does not exist`);
        const [field, components] = PATHS[path];
        const timesAcc = readFloats(sampler.input, 1, `animation "${name}" times`);
        const valuesAcc = readFloats(sampler.output, components, `animation "${name}" ${path} values`);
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
        let track = tracks[node.name];
        if (!track) {
          track = { times, interpolations: {}, timesByField: {} };
          tracks[node.name] = track;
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

  return {
    json,
    meshes,
    rigs,
    animations,
    nodes,
    warnings,
    scene: Number.isInteger(json.scene) ? json.scene : 0,
  };
}

/**
 * Load a GLB from a URL (fetch) or an in-memory buffer.
 * @param {string|ArrayBuffer|Uint8Array|Blob} urlOrBuffer
 * @param {{fetchImpl?:Function, headers?:object, signal?:AbortSignal}} [opts]
 */
export async function loadGLB(urlOrBuffer, opts = {}) {
  if (typeof urlOrBuffer === 'string') {
    const fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchImpl) throw new Error('loadGLB: no fetch implementation available in this environment');
    const response = await fetchImpl(urlOrBuffer, { headers: opts.headers, signal: opts.signal });
    if (!response || response.ok === false) {
      throw new Error(`loadGLB: failed to fetch "${urlOrBuffer}"${response ? ` (HTTP ${response.status})` : ''}`);
    }
    const buffer = await response.arrayBuffer();
    const result = parseGLB(buffer);
    result.url = urlOrBuffer;
    return result;
  }
  if (urlOrBuffer && typeof urlOrBuffer.arrayBuffer === 'function') {
    return parseGLB(await urlOrBuffer.arrayBuffer()); // Blob / File
  }
  return parseGLB(urlOrBuffer);
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

function collectEntities(input) {
  const out = [];
  const seen = new Set();
  const visit = (entity) => {
    if (!entity || typeof entity !== 'object' || seen.has(entity)) return;
    seen.add(entity);
    out.push(entity);
    if (Array.isArray(entity.children)) {
      for (const child of entity.children) {
        if (child && typeof child === 'object') visit(child);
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
 * Round-trips through parseGLB. Skinning/animation are not written.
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
  entities.forEach((e, i) => { if (e.id !== undefined && e.id !== null) nodeIndexById.set(e.id, i); });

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
    if (geo && geo.positions && geo.positions.length >= 3) {
      const vertexCount = Math.floor(geo.positions.length / 3);
      const positions = toFloat32(geo.positions, 3, vertexCount, [0, 0, 0]);
      let indices;
      if (geo.indices && geo.indices.length >= 3) {
        const clean = [];
        for (let k = 0; k + 2 < geo.indices.length; k += 3) {
          const a = geo.indices[k], b = geo.indices[k + 1], c = geo.indices[k + 2];
          if (a < vertexCount && b < vertexCount && c < vertexCount && a >= 0 && b >= 0 && c >= 0) {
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
        if (opacity < 0.999 || mat.transparent) materialDef.alphaMode = 'BLEND';
        if (mat.side === 'double' || mat.side === 2) materialDef.doubleSided = true;
        materials.push(materialDef);

        meshes.push({
          name: node.name,
          primitives: [{
            attributes: {
              POSITION: addAccessor(positions, 5126, 'VEC3', true),
              NORMAL: addAccessor(normals, 5126, 'VEC3'),
              TEXCOORD_0: addAccessor(uvs, 5126, 'VEC2'),
            },
            indices: addAccessor(indexArray, vertexCount > 65535 ? 5125 : 5123, 'SCALAR'),
            material: materials.length - 1,
            mode: 4,
          }],
        });
        node.mesh = meshes.length - 1;
      } else if (typeof console !== 'undefined') {
        console.warn(`Four.js exportGLB: entity "${node.name}" has no valid triangles; exported as an empty node`);
      }
    }
    nodes.push(node);
  });

  // Hierarchy from parent links (object reference or entity id).
  const roots = [];
  entities.forEach((entity, i) => {
    let parentIndex = -1;
    if (entity.parent && typeof entity.parent === 'object') {
      parentIndex = nodeIndexByEntity.get(entity.parent) ?? -1;
    } else if (entity.parent !== null && entity.parent !== undefined) {
      parentIndex = nodeIndexById.get(entity.parent) ?? -1;
    }
    if (parentIndex >= 0 && parentIndex !== i) {
      (nodes[parentIndex].children ||= []).push(i);
    } else {
      roots.push(i);
    }
  });

  const gltf = {
    asset: { version: '2.0', generator: 'Four.js exportGLB' },
    scene: 0,
    scenes: [{ name: 'Scene', nodes: roots }],
    nodes,
  };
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
