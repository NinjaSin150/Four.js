// Four.js — mesh modifiers (clean-room, original code).
//
// Blender-inspired *concepts* only (subdivision, mirror, array, solidify,
// bevel, weighted normals, decimate). No Blender source, shaders, or assets
// were copied or consulted; every algorithm below is an original
// implementation written for Four.js's geometry format:
//   { positions, normals, uvs, indices, aabb: [[min],[max]], lods: null,
//     optional skinIndices/skinWeights (4 per vertex) }
//
// Contract for every modifier:
//   - Returns a NEW geometry object; the input is never mutated.
//   - Positions/normals are finite, indices are in range, aabb is correct,
//     lods is null (stale LODs are dropped).
//   - Skin attributes are carried/blended where the topology mapping is
//     well defined (documented per modifier); malformed skin is dropped.
//   - Malformed geometry input yields an empty (but valid) geometry instead
//     of throwing. Malformed options are clamped/coerced with a warning
//     where the clamp changes the request materially.

import { decimate as clusterDecimate, hasSkin } from './geometry.js';

const warn = (...a) => { try { console.warn('[four:modifiers]', ...a); } catch { /* noop */ } };
const fin = (v, def = 0) => { const x = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(x) ? x : def; };
// Finite in float64 is not finite in Float32Array (1e39 -> Infinity), so
// geometry output is clamped to the float32 range, preserving sign.
const F32_MAX = 3.4028234663852886e38;
const f32 = (v) => { const n = fin(v); return n > F32_MAX ? F32_MAX : n < -F32_MAX ? -F32_MAX : n; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function vec3opt(v, def) {
  if (typeof v === 'number' && Number.isFinite(v)) return [v, v, v];
  if (v && typeof v === 'object') {
    if ('x' in v) return [fin(v.x, def[0]), fin(v.y, def[1]), fin(v.z, def[2])];
    if (typeof v.length === 'number') return [fin(v[0], def[0]), fin(v[1], def[1]), fin(v[2], def[2])];
  }
  return [...def];
}

/** Empty-but-valid geometry (the malformed-input result). */
export function emptyGeometry() {
  return {
    positions: new Float32Array(0), normals: new Float32Array(0),
    uvs: new Float32Array(0), indices: new Uint16Array(0),
    aabb: [[0, 0, 0], [0, 0, 0]], lods: null,
  };
}

/**
 * Sanitize arbitrary input into plain arrays:
 * { pos:[], nor:[], uv:[], idx:[], skinIndices|null, skinWeights|null, vCount }
 * Non-finite positions become 0, missing/short normals/uvs are padded,
 * out-of-range / non-integer index triples are dropped.
 */
const MAX_VERTS = 2000000, MAX_INDICES = 6000000;
const isSeq = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
function sanitize(g) {
  if (!g || !isSeq(g.positions)) return null;
  const vCount = Math.floor(g.positions.length / 3);
  if (vCount <= 0 || vCount > MAX_VERTS) return null;
  const pos = new Array(vCount * 3), nor = new Array(vCount * 3), uv = new Array(vCount * 2);
  for (let i = 0; i < vCount; i++) {
    pos[i * 3] = fin(g.positions[i * 3]); pos[i * 3 + 1] = fin(g.positions[i * 3 + 1]); pos[i * 3 + 2] = fin(g.positions[i * 3 + 2]);
    const nx = g.normals ? fin(g.normals[i * 3]) : 0;
    const ny = g.normals ? fin(g.normals[i * 3 + 1], 1) : 1;
    const nz = g.normals ? fin(g.normals[i * 3 + 2]) : 0;
    const m = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (m > 1e-12) { const l = Math.hypot(nx / m, ny / m, nz / m); nor[i * 3] = nx / m / l; nor[i * 3 + 1] = ny / m / l; nor[i * 3 + 2] = nz / m / l; }
    else { nor[i * 3] = 0; nor[i * 3 + 1] = 1; nor[i * 3 + 2] = 0; }
    uv[i * 2] = g.uvs ? fin(g.uvs[i * 2]) : 0;
    uv[i * 2 + 1] = g.uvs ? fin(g.uvs[i * 2 + 1]) : 0;
  }
  const idx = [];
  const src = g.indices;
  if (isSeq(src) && src.length <= MAX_INDICES) {
    for (let i = 0; i + 2 < src.length; i += 3) {
      const a = Math.floor(fin(src[i], -1)), b = Math.floor(fin(src[i + 1], -1)), c = Math.floor(fin(src[i + 2], -1));
      if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) idx.push(a, b, c);
    }
  } else {
    // Non-indexed soup: synthesize sequential indices.
    for (let i = 0; i + 2 < vCount; i += 3) idx.push(i, i + 1, i + 2);
  }
  let skinIndices = null, skinWeights = null;
  if (hasSkin(g)) {
    skinIndices = Array.from({ length: vCount * 4 }, (_, i) => clamp(Math.round(fin(g.skinIndices[i])), 0, 63));
    skinWeights = Array.from({ length: vCount * 4 }, (_, i) => Math.max(0, fin(g.skinWeights[i])));
  }
  return { pos, nor, uv, idx, skinIndices, skinWeights, vCount };
}

/** Build a geometry object from plain arrays (computes aabb, picks index type). */
function makeGeo(pos, nor, uv, idx, skin = null) {
  const vCount = Math.floor(pos.length / 3);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = f32(pos[i * 3]), y = f32(pos[i * 3 + 1]), z = f32(pos[i * 3 + 2]);
    positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z;
    if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
    let nx = fin(nor[i * 3]), ny = fin(nor[i * 3 + 1]), nz = fin(nor[i * 3 + 2]);
    const m = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (m > 1e-12) { const l = Math.hypot(nx / m, ny / m, nz / m); nx = nx / m / l; ny = ny / m / l; nz = nz / m / l; }
    else { nx = 0; ny = 1; nz = 0; }
    normals[i * 3] = nx; normals[i * 3 + 1] = ny; normals[i * 3 + 2] = nz;
    uvs[i * 2] = f32(uv[i * 2]); uvs[i * 2 + 1] = f32(uv[i * 2 + 1]);
  }
  const cleanIdx = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a >= 0 && b >= 0 && c >= 0 && a < vCount && b < vCount && c < vCount) cleanIdx.push(a, b, c);
  }
  const indices = vCount > 65535 ? new Uint32Array(cleanIdx) : new Uint16Array(cleanIdx);
  const out = {
    positions, normals, uvs, indices,
    aabb: vCount ? [[x0, y0, z0], [x1, y1, z1]] : [[0, 0, 0], [0, 0, 0]],
    lods: null,
  };
  if (skin && skin.skinIndices && skin.skinWeights
      && skin.skinIndices.length >= vCount * 4 && skin.skinWeights.length >= vCount * 4) {
    out.skinIndices = Uint16Array.from({ length: vCount * 4 },
      (_, i) => clamp(Math.round(fin(skin.skinIndices[i])), 0, 63));
    out.skinWeights = Float32Array.from({ length: vCount * 4 },
      (_, i) => Math.max(0, fin(skin.skinWeights[i])));
    // Renormalize per vertex (all-zero stays zero = identity in shader).
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const s = out.skinWeights[o] + out.skinWeights[o + 1] + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (s > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= s;
    }
  }
  return out;
}

function cloneSanitized(s) {
  return makeGeo(s.pos, s.nor, s.uv, s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null);
}

/** Blend skin influences of source vertices: parts = [[vertIndex, weight], ...] */
function blendSkin(s, parts, outIdx, outWgt) {
  const acc = new Map();
  for (const [v, w] of parts) {
    if (!s.skinIndices || !(w > 0)) continue;
    for (let k = 0; k < 4; k++) {
      const bone = s.skinIndices[v * 4 + k];
      const weight = s.skinWeights[v * 4 + k] * w;
      if (weight > 0) acc.set(bone, (acc.get(bone) || 0) + weight);
    }
  }
  const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  for (let k = 0; k < 4; k++) {
    outIdx.push(top[k] ? top[k][0] : 0);
    outWgt.push(top[k] ? top[k][1] : 0);
  }
}

// Weld key quantized relative to the mesh size: an absolute 1e-6 grid
// welds every vertex of a micron-scale mesh together (and loses all
// precision on kilometre-scale ones).
function makePosKey(pos) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < pos.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = fin(pos[i + k]);
    if (v < lo[k]) lo[k] = v;
    if (v > hi[k]) hi[k] = v;
  }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const step = diag > 0 && Number.isFinite(diag) ? diag * 1e-6 : 1e-6;
  return (p, i) =>
    `${Math.round(p[i * 3] / step)},${Math.round(p[i * 3 + 1] / step)},${Math.round(p[i * 3 + 2] / step)}`;
}

// ---------------------------------------------------------------- normals

/**
 * Recompute smooth vertex normals. Coincident vertices (same position,
 * e.g. cube face corners) are welded for accumulation so seams shade
 * smoothly. weighted=true weights each face by corner angle × face area
 * (large, wide faces dominate — the "weighted normals" look);
 * weighted=false averages unit face normals equally.
 * Positions/uvs/indices/skin are carried over unchanged.
 */
export function computeNormals(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const weighted = !opts || opts.weighted !== false;
  const weld = new Map();
  const weldId = new Int32Array(s.vCount);
  const posKey = makePosKey(s.pos);
  for (let i = 0; i < s.vCount; i++) {
    const k = posKey(s.pos, i);
    if (!weld.has(k)) weld.set(k, weld.size);
    weldId[i] = weld.get(k);
  }
  const acc = new Float64Array(weld.size * 3);
  const P = s.pos;
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const [a, b, c] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]];
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const e1 = [P[b * 3] - ax, P[b * 3 + 1] - ay, P[b * 3 + 2] - az];
    const e2 = [P[c * 3] - ax, P[c * 3 + 1] - ay, P[c * 3 + 2] - az];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const crossLen = Math.hypot(nx, ny, nz);
    if (crossLen < 1e-14) continue; // degenerate face contributes nothing
    const area = crossLen * 0.5;
    nx /= crossLen; ny /= crossLen; nz /= crossLen;
    const corners = [a, b, c];
    for (let k = 0; k < 3; k++) {
      const v = corners[k], p = corners[(k + 1) % 3], q = corners[(k + 2) % 3];
      let w = 1;
      if (weighted) {
        const u = [P[p * 3] - P[v * 3], P[p * 3 + 1] - P[v * 3 + 1], P[p * 3 + 2] - P[v * 3 + 2]];
        const wv = [P[q * 3] - P[v * 3], P[q * 3 + 1] - P[v * 3 + 1], P[q * 3 + 2] - P[v * 3 + 2]];
        const lu = Math.hypot(...u) || 1, lw = Math.hypot(...wv) || 1;
        const cosA = clamp((u[0] * wv[0] + u[1] * wv[1] + u[2] * wv[2]) / (lu * lw), -1, 1);
        w = Math.acos(cosA) * area;
      }
      const id = weldId[v] * 3;
      acc[id] += nx * w; acc[id + 1] += ny * w; acc[id + 2] += nz * w;
    }
  }
  const nor = new Array(s.vCount * 3);
  for (let i = 0; i < s.vCount; i++) {
    const id = weldId[i] * 3;
    const l = Math.hypot(acc[id], acc[id + 1], acc[id + 2]);
    if (l > 1e-14) { nor[i * 3] = acc[id] / l; nor[i * 3 + 1] = acc[id + 1] / l; nor[i * 3 + 2] = acc[id + 2] / l; }
    else { nor[i * 3] = s.nor[i * 3]; nor[i * 3 + 1] = s.nor[i * 3 + 1]; nor[i * 3 + 2] = s.nor[i * 3 + 2]; }
  }
  return makeGeo(s.pos, nor, s.uv, s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null);
}

/** Equal-weight smooth normals (see computeNormals). */
export function smoothNormals(geo) { return computeNormals(geo, { weighted: false }); }

/** Angle×area weighted smooth normals (see computeNormals). */
export function weightedNormals(geo) { return computeNormals(geo, { weighted: true }); }

// ------------------------------------------------------------ subdivision

function subdivideOnce(s, smooth) {
  const pos = [...s.pos], nor = [...s.nor], uv = [...s.uv];
  const skinIndices = s.skinIndices ? [...s.skinIndices] : null;
  const skinWeights = s.skinWeights ? [...s.skinWeights] : null;
  const midCache = new Map();
  const midpoint = (a, b) => {
    const key = a < b ? a * 67108864 + b : b * 67108864 + a;
    let id = midCache.get(key);
    if (id !== undefined) return id;
    id = pos.length / 3;
    midCache.set(key, id);
    for (let k = 0; k < 3; k++) pos.push((s.pos[a * 3 + k] + s.pos[b * 3 + k]) * 0.5);
    for (let k = 0; k < 3; k++) nor.push((s.nor[a * 3 + k] + s.nor[b * 3 + k]) * 0.5);
    uv.push((s.uv[a * 2] + s.uv[b * 2]) * 0.5, (s.uv[a * 2 + 1] + s.uv[b * 2 + 1]) * 0.5);
    if (skinIndices) blendSkin(s, [[a, 0.5], [b, 0.5]], skinIndices, skinWeights);
    return id;
  };
  const idx = [];
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const a = s.idx[t], b = s.idx[t + 1], c = s.idx[t + 2];
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
    idx.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }
  const out = {
    pos, nor, uv, idx, skinIndices, skinWeights, vCount: pos.length / 3,
  };
  if (smooth > 0) relax(out, smooth);
  return out;
}

/**
 * Laplacian relaxation toward the centroid of edge-neighbours.
 * Neighbourhoods are computed on position-welded vertices and the same
 * displacement is applied to every coincident duplicate, so UV seams and
 * split corners never tear apart.
 */
function relax(s, smooth) {
  const weld = new Map();
  const weldId = new Int32Array(s.vCount);
  const weldPos = [];
  const posKey = makePosKey(s.pos);
  for (let i = 0; i < s.vCount; i++) {
    const k = posKey(s.pos, i);
    if (!weld.has(k)) { weld.set(k, weldPos.length / 3); weldPos.push(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]); }
    weldId[i] = weld.get(k);
  }
  const neighbours = Array.from({ length: weldPos.length / 3 }, () => new Set());
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const ids = [weldId[s.idx[t]], weldId[s.idx[t + 1]], weldId[s.idx[t + 2]]];
    for (let k = 0; k < 3; k++) {
      const a = ids[k], b = ids[(k + 1) % 3];
      if (a !== b) { neighbours[a].add(b); neighbours[b].add(a); }
    }
  }
  const factor = clamp(smooth, 0, 1) * 0.5;
  const moved = new Float64Array(weldPos.length);
  for (let i = 0; i < neighbours.length; i++) {
    const set = neighbours[i];
    if (!set.size) { moved.set(weldPos.slice(i * 3, i * 3 + 3), i * 3); continue; }
    let cx = 0, cy = 0, cz = 0;
    for (const n of set) { cx += weldPos[n * 3]; cy += weldPos[n * 3 + 1]; cz += weldPos[n * 3 + 2]; }
    cx /= set.size; cy /= set.size; cz /= set.size;
    moved[i * 3] = weldPos[i * 3] + (cx - weldPos[i * 3]) * factor;
    moved[i * 3 + 1] = weldPos[i * 3 + 1] + (cy - weldPos[i * 3 + 1]) * factor;
    moved[i * 3 + 2] = weldPos[i * 3 + 2] + (cz - weldPos[i * 3 + 2]) * factor;
  }
  for (let i = 0; i < s.vCount; i++) {
    const id = weldId[i] * 3;
    s.pos[i * 3] = moved[id]; s.pos[i * 3 + 1] = moved[id + 1]; s.pos[i * 3 + 2] = moved[id + 2];
  }
}

/**
 * Midpoint-split subdivision with Laplacian relaxation (original,
 * Loop-inspired in spirit: each triangle becomes four, then vertices relax
 * toward their neighbour centroid). levels is clamped to 0..3 and further
 * reduced if the result would exceed ~2M triangles. smooth 0..1 controls
 * relaxation (0 = pure midpoint split, shape preserved exactly).
 * UVs are midpoint-interpolated (approximate across seams); skin weights
 * are blended at new vertices. Normals are recomputed (weighted, welded).
 */
export function subdivision(geo, opts = {}) {
  const s0 = sanitize(geo);
  if (!s0) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  let levels = Math.round(fin(o.levels, 1));
  if (levels < 0 || levels > 3) { warn(`subdivision levels ${levels} clamped to 0..3`); levels = clamp(levels, 0, 3); }
  const smooth = clamp(fin(o.smooth, 0.5), 0, 1);
  const tris = s0.idx.length / 3;
  while (levels > 0 && tris * (4 ** levels) > 2_000_000) {
    levels--; warn('subdivision levels reduced to stay under 2M triangles');
  }
  let s = s0;
  for (let i = 0; i < levels; i++) s = subdivideOnce(s, smooth);
  const built = makeGeo(s.pos, s.nor, s.uv, s.idx,
    s.skinIndices ? { skinIndices: s.skinIndices, skinWeights: s.skinWeights } : null);
  return levels > 0 ? computeNormals(built, { weighted: true }) : built;
}

// ----------------------------------------------------------------- mirror

/**
 * Duplicate the geometry mirrored across a plane (axis 'x'|'y'|'z' or
 * 0|1|2, plane at `offset`/`center` along that axis, default 0).
 * Mirrored triangles get reversed winding and reflected normals.
 * merge=true (default) welds mirrored vertices that lie ON the plane back
 * to their originals (the half-model workflow); merge=false keeps a fully
 * separate copy. Skin attributes are duplicated.
 */
export function mirror(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  const axisName = typeof o.axis === 'string' ? o.axis.toLowerCase() : o.axis;
  const axis = axisName === 'y' || axisName === 1 ? 1 : axisName === 'z' || axisName === 2 ? 2 : 0;
  const plane = fin(o.offset ?? o.center, 0);
  const merge = o.merge !== false;
  if (s.vCount > 1_000_000) { warn('mirror skipped: geometry over 1M vertices'); return cloneSanitized(s); }
  let extent = 0;
  for (let i = 0; i < s.pos.length; i++) extent = Math.max(extent, Math.abs(s.pos[i]));
  const mergeTol = Math.max(1e-6, extent * 1e-6);
  const pos = [...s.pos], nor = [...s.nor], uv = [...s.uv], idx = [...s.idx];
  const skinIndices = s.skinIndices ? [...s.skinIndices] : null;
  const skinWeights = s.skinWeights ? [...s.skinWeights] : null;
  const remap = new Int32Array(s.vCount);
  for (let i = 0; i < s.vCount; i++) {
    const onPlane = Math.abs(s.pos[i * 3 + axis] - plane) < mergeTol;
    if (merge && onPlane) { remap[i] = i; continue; }
    remap[i] = pos.length / 3;
    for (let k = 0; k < 3; k++) {
      pos.push(k === axis ? 2 * plane - s.pos[i * 3 + k] : s.pos[i * 3 + k]);
      nor.push(k === axis ? -s.nor[i * 3 + k] : s.nor[i * 3 + k]);
    }
    uv.push(s.uv[i * 2], s.uv[i * 2 + 1]);
    if (skinIndices) for (let k = 0; k < 4; k++) {
      skinIndices.push(s.skinIndices[i * 4 + k]); skinWeights.push(s.skinWeights[i * 4 + k]);
    }
  }
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    idx.push(remap[s.idx[t]], remap[s.idx[t + 2]], remap[s.idx[t + 1]]); // reversed winding
  }
  return makeGeo(pos, nor, uv, idx,
    skinIndices ? { skinIndices, skinWeights } : null);
}

// ------------------------------------------------------------------ array

function eulerQuat(e) {
  // q = qY * qX * qZ (yaw, then pitch, then roll applied to the vector).
  const [x, y, z] = e;
  const qx = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  const qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const qz = [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
  const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
  return mul(qy, mul(qx, qz));
}

function quatRotate(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ];
}

/**
 * Merge `count` copies of the geometry. Linear mode (default): copy i is
 * scaled by scale^i, rotated by rotation*i (Euler radians [x,y,z], about
 * its own origin), then translated by offset*i.
 * Radial mode ({mode:'radial', radius, angle=2π}): copies are placed
 * around the Y axis at `radius`, facing outward, plus the same cumulative
 * rotation/scale. count is clamped to 1..1000 and reduced if the merged
 * result would exceed ~2M vertices. Skin attributes are duplicated.
 */
export function array(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  let count = Math.round(fin(o.count, 2));
  if (count < 1 || count > 1000) { warn(`array count ${count} clamped to 1..1000`); count = clamp(count, 1, 1000); }
  while (count > 1 && s.vCount * count > 2_000_000) { count--; warn('array count reduced to stay under 2M vertices'); }
  const offset = vec3opt(o.offset, [1, 0, 0]).map((v) => clamp(v, -1e6, 1e6));
  const rotation = vec3opt(o.rotation, [0, 0, 0]).map((v) => v % (Math.PI * 2));
  const scaleStep = vec3opt(o.scale, [1, 1, 1]);
  const radial = o.mode === 'radial' || o.radial === true;
  const radius = clamp(fin(o.radius, 1), -1e7, 1e7);
  const arc = fin(o.angle, Math.PI * 2);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  for (let i = 0; i < count; i++) {
    const sc = [scaleStep[0] ** i, scaleStep[1] ** i, scaleStep[2] ** i]
      .map((v) => (v === 0 || Number.isNaN(v) ? 1
        : Number.isFinite(v) ? v : Math.sign(v) * 1e30));
    let quat = eulerQuat([rotation[0] * i, rotation[1] * i, rotation[2] * i]);
    let place;
    if (radial) {
      const a = count > 1 ? (arc * i) / (Math.abs(arc) >= Math.PI * 2 - 1e-6 ? count : count - 1) : 0;
      place = [Math.cos(a) * radius, 0, Math.sin(a) * radius];
      const yaw = eulerQuat([0, Math.PI / 2 - a, 0]);
      const mul = (p, q) => [
        p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1],
        p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0],
        p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3],
        p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2],
      ];
      quat = mul(yaw, quat);
    } else {
      place = [offset[0] * i, offset[1] * i, offset[2] * i];
    }
    const base = pos.length / 3;
    for (let v = 0; v < s.vCount; v++) {
      const p = quatRotate(quat, [s.pos[v * 3] * sc[0], s.pos[v * 3 + 1] * sc[1], s.pos[v * 3 + 2] * sc[2]]);
      pos.push(p[0] + place[0], p[1] + place[1], p[2] + place[2]);
      const n = quatRotate(quat, [s.nor[v * 3] / sc[0], s.nor[v * 3 + 1] / sc[1], s.nor[v * 3 + 2] / sc[2]]);
      nor.push(n[0], n[1], n[2]);
      uv.push(s.uv[v * 2], s.uv[v * 2 + 1]);
      if (skinIndices) for (let k = 0; k < 4; k++) {
        skinIndices.push(s.skinIndices[v * 4 + k]); skinWeights.push(s.skinWeights[v * 4 + k]);
      }
    }
    // A negative-determinant scale mirrors the copy: flip winding so
    // front faces stay front (normals already flip via inverse scale).
    if (sc[0] * sc[1] * sc[2] < 0) {
      for (let t = 0; t + 2 < s.idx.length; t += 3) {
        idx.push(s.idx[t] + base, s.idx[t + 2] + base, s.idx[t + 1] + base);
      }
    } else {
      for (const id of s.idx) idx.push(id + base);
    }
  }
  return makeGeo(pos, nor, uv, idx,
    skinIndices ? { skinIndices, skinWeights } : null);
}

// --------------------------------------------------------------- solidify

/**
 * Give a surface thickness: an outer shell offset +thickness/2 along the
 * vertex normals, an inner shell at -thickness/2 with reversed winding and
 * negated normals, and rim walls along boundary edges (edges used by only
 * one triangle) so open surfaces become closed solids. Closed meshes get
 * the double shell with no rim. Skin attributes are carried to all shells.
 */
export function solidify(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  const thickness = clamp(fin(o.thickness, 0.1), -10, 10);
  if (thickness === 0) return cloneSanitized(s);
  if (s.vCount > 1_000_000) { warn('solidify skipped: geometry over 1M vertices'); return cloneSanitized(s); }
  const half = thickness / 2;
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;
  const pushVert = (v, sign, normalOverride = null, posOverride = null) => {
    const id = pos.length / 3;
    if (posOverride) pos.push(...posOverride);
    else pos.push(
      s.pos[v * 3] + s.nor[v * 3] * half * sign,
      s.pos[v * 3 + 1] + s.nor[v * 3 + 1] * half * sign,
      s.pos[v * 3 + 2] + s.nor[v * 3 + 2] * half * sign);
    if (normalOverride) nor.push(...normalOverride);
    else nor.push(s.nor[v * 3] * sign, s.nor[v * 3 + 1] * sign, s.nor[v * 3 + 2] * sign);
    uv.push(s.uv[v * 2], s.uv[v * 2 + 1]);
    if (skinIndices) for (let k = 0; k < 4; k++) {
      skinIndices.push(s.skinIndices[v * 4 + k]); skinWeights.push(s.skinWeights[v * 4 + k]);
    }
    return id;
  };
  const outer = [], inner = [];
  for (let v = 0; v < s.vCount; v++) outer.push(pushVert(v, 1));
  for (let v = 0; v < s.vCount; v++) inner.push(pushVert(v, -1));
  const edgeUse = new Map(); // undirected key -> {count, a, b} (directed as first seen)
  for (let t = 0; t + 2 < s.idx.length; t += 3) {
    const [a, b, c] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]];
    idx.push(outer[a], outer[b], outer[c]);
    idx.push(inner[a], inner[c], inner[b]);
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const key = x < y ? x * 67108864 + y : y * 67108864 + x;
      const rec = edgeUse.get(key);
      if (rec) rec.count++;
      else edgeUse.set(key, { count: 1, a: x, b: y });
    }
  }
  // Rim walls on boundary edges, duplicated verts with a flat outward normal.
  for (const { count, a, b } of edgeUse.values()) {
    if (count !== 1) continue;
    const e = [s.pos[b * 3] - s.pos[a * 3], s.pos[b * 3 + 1] - s.pos[a * 3 + 1], s.pos[b * 3 + 2] - s.pos[a * 3 + 2]];
    const nAvg = [
      (s.nor[a * 3] + s.nor[b * 3]) * 0.5,
      (s.nor[a * 3 + 1] + s.nor[b * 3 + 1]) * 0.5,
      (s.nor[a * 3 + 2] + s.nor[b * 3 + 2]) * 0.5,
    ];
    // Outward in-plane direction for a CCW boundary edge is e × n.
    let rim = [
      e[1] * nAvg[2] - e[2] * nAvg[1],
      e[2] * nAvg[0] - e[0] * nAvg[2],
      e[0] * nAvg[1] - e[1] * nAvg[0],
    ];
    const rl = Math.hypot(...rim);
    rim = rl > 1e-12 ? rim.map((v) => v / rl) : [0, 1, 0];
    if (thickness < 0) rim = rim.map((v) => -v);
    const oA = pushVert(a, 1, rim), oB = pushVert(b, 1, rim);
    const iA = pushVert(a, -1, rim), iB = pushVert(b, -1, rim);
    idx.push(oA, iB, oB, oA, iA, iB);
  }
  return makeGeo(pos, nor, uv, idx,
    skinIndices ? { skinIndices, skinWeights } : null);
}

// ------------------------------------------------------------------ bevel

/**
 * BEVEL-LITE (honest scope): a real chamfer, but not a full
 * edge-topology bevel. Each triangle is inset from its corners by
 * `amount` (world units along each edge, capped at 45% of the edge),
 * adjacent inset faces are joined by chamfer strips (subdivided into
 * `segments` 1..4 with a slight outward bulge for a rounded read), and
 * the gap around each original vertex is closed with a fan. Boundary
 * edges get a flat strip back to the original outline.
 * Works best on convex / low-poly meshes; on dense or strongly concave
 * meshes strips may self-intersect. Coplanar neighbours (e.g. a cube
 * face's diagonal) get a flat fill strip, not a groove.
 * Skin attributes are blended at inset points.
 */
export function bevel(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = opts && typeof opts === 'object' ? opts : {};
  const amount = clamp(Math.abs(fin(o.amount, 0.03)), 0, 10);
  const segments = clamp(Math.round(fin(o.segments, 1)), 1, 4);
  if (amount <= 1e-9 || s.idx.length === 0) return cloneSanitized(s);
  if (s.idx.length / 3 > 200_000) { warn('bevel skipped: geometry over 200k triangles'); return cloneSanitized(s); }

  const P = s.pos;
  const posKey = makePosKey(P);
  const pos = [], nor = [], uv = [], idx = [];
  const skinIndices = s.skinIndices ? [] : null;
  const skinWeights = s.skinWeights ? [] : null;

  const faceNormal = (a, b, c) => {
    const e1 = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
    const e2 = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n);
    return l > 1e-14 ? n.map((v) => v / l) : [0, 1, 0];
  };

  // Inset point near vertex `from`, toward `to`, by `amount` along the edge.
  const insetCache = new Map(); // "tri:corner:dir" handled by caller records
  const makeInset = (from, to, normal) => {
    const dx = P[to * 3] - P[from * 3], dy = P[to * 3 + 1] - P[from * 3 + 1], dz = P[to * 3 + 2] - P[from * 3 + 2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const f = clamp(amount / len, 0, 0.45);
    const id = pos.length / 3;
    pos.push(P[from * 3] + dx * f, P[from * 3 + 1] + dy * f, P[from * 3 + 2] + dz * f);
    nor.push(...normal);
    uv.push(s.uv[from * 2] + (s.uv[to * 2] - s.uv[from * 2]) * f,
            s.uv[from * 2 + 1] + (s.uv[to * 2 + 1] - s.uv[from * 2 + 1]) * f);
    if (skinIndices) blendSkin(s, [[from, 1 - f], [to, f]], skinIndices, skinWeights);
    return { id, f };
  };
  void insetCache;

  // Per-triangle inset records + central inset hexagon.
  const triCount = s.idx.length / 3;
  const triNormals = [];
  // edgeKey -> [{tri, a, b, nearA:{id}, nearB:{id}}] directed as in the tri
  const edgeMap = new Map();
  // welded vertex key -> {points:[ids], normalSum, vert}
  const cornerFans = new Map();

  for (let t = 0; t < triCount; t++) {
    const v = [s.idx[t * 3], s.idx[t * 3 + 1], s.idx[t * 3 + 2]];
    const fn = faceNormal(v[0], v[1], v[2]);
    triNormals.push(fn);
    // near[i] = inset point at corner i toward corner i+1; prev[i] toward i-1
    const near = [], prev = [];
    for (let i = 0; i < 3; i++) {
      near.push(makeInset(v[i], v[(i + 1) % 3], fn));
      prev.push(makeInset(v[i], v[(i + 2) % 3], fn));
    }
    const hex = [near[0].id, prev[1].id, near[1].id, prev[2].id, near[2].id, prev[0].id];
    for (let i = 1; i + 1 < hex.length; i++) idx.push(hex[0], hex[i], hex[i + 1]);
    for (let i = 0; i < 3; i++) {
      const a = v[i], b = v[(i + 1) % 3];
      const key = a < b ? a * 67108864 + b : b * 67108864 + a;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key).push({ tri: t, a, b, nearA: near[i].id, nearB: prev[(i + 1) % 3].id });
      const ck = posKey(P, a);
      if (!cornerFans.has(ck)) cornerFans.set(ck, { points: [], vert: a });
      cornerFans.get(ck).points.push(near[i].id, prev[i].id);
    }
  }

  const vertPos = (id) => [pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]];
  const pushStripVert = (p, n, uvSrcId) => {
    const id = pos.length / 3;
    pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]);
    uv.push(uv[uvSrcId * 2], uv[uvSrcId * 2 + 1]);
    if (skinIndices) {
      for (let k = 0; k < 4; k++) {
        skinIndices.push(skinIndices[uvSrcId * 4 + k]);
        skinWeights.push(skinWeights[uvSrcId * 4 + k]);
      }
    }
    return id;
  };

  // Chamfer strips between adjacent inset faces (or to the boundary).
  for (const recs of edgeMap.values()) {
    const r0 = recs[0];
    if (recs.length >= 2) {
      const r1 = recs[1];
      // r0 runs a->b; r1 runs b->a. Strip corners: r0.nearA, r0.nearB,
      // r1.nearA (near b), r1.nearB (near a).
      const n0 = triNormals[r0.tri], n1 = triNormals[r1.tri];
      const coplanar = n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] > 0.999;
      const sideA = [vertPos(r0.nearA), vertPos(r0.nearB)];   // along edge, face 0 side
      const sideB = [vertPos(r1.nearB), vertPos(r1.nearA)];   // along edge, face 1 side
      const rows = [];
      for (let k = 0; k <= segments; k++) {
        const f = k / segments;
        const n = [n0[0] + (n1[0] - n0[0]) * f, n0[1] + (n1[1] - n0[1]) * f, n0[2] + (n1[2] - n0[2]) * f];
        const nl = Math.hypot(...n) || 1;
        const nn = n.map((x) => x / nl);
        const bulge = coplanar ? 0 : Math.sin(Math.PI * f) * amount * 0.25;
        const row = [];
        for (let e = 0; e < 2; e++) {
          const p = [
            sideA[e][0] + (sideB[e][0] - sideA[e][0]) * f + nn[0] * bulge,
            sideA[e][1] + (sideB[e][1] - sideA[e][1]) * f + nn[1] * bulge,
            sideA[e][2] + (sideB[e][2] - sideA[e][2]) * f + nn[2] * bulge,
          ];
          row.push(pushStripVert(p, nn, e === 0 ? r0.nearA : r0.nearB));
        }
        rows.push(row);
      }
      for (let k = 0; k < segments; k++) {
        const [a0, b0] = rows[k], [a1, b1] = rows[k + 1];
        idx.push(a0, b0, b1, a0, b1, a1);
      }
    } else {
      // Boundary: flat strip from inset edge back to the original outline.
      const fn = triNormals[r0.tri];
      const aId = pushStripVert([P[r0.a * 3], P[r0.a * 3 + 1], P[r0.a * 3 + 2]], fn, r0.nearA);
      const bId = pushStripVert([P[r0.b * 3], P[r0.b * 3 + 1], P[r0.b * 3 + 2]], fn, r0.nearB);
      const na = pushStripVert(vertPos(r0.nearA), fn, r0.nearA);
      const nb = pushStripVert(vertPos(r0.nearB), fn, r0.nearB);
      idx.push(na, nb, bId, na, bId, aId);
    }
  }

  // Vertex fans closing the gap around each original (welded) vertex.
  for (const fan of cornerFans.values()) {
    const v = fan.vert;
    const center = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    const avgN = [s.nor[v * 3], s.nor[v * 3 + 1], s.nor[v * 3 + 2]];
    // Unique points by position.
    const seen = new Set(), pts = [];
    for (const id of fan.points) {
      const k = posKey(pos, id);
      if (!seen.has(k)) { seen.add(k); pts.push(id); }
    }
    if (pts.length < 3) continue;
    // Tangent basis around avgN, sort points by angle.
    const ref = Math.abs(avgN[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tan = [avgN[1] * ref[2] - avgN[2] * ref[1], avgN[2] * ref[0] - avgN[0] * ref[2], avgN[0] * ref[1] - avgN[1] * ref[0]];
    const tl = Math.hypot(...tan) || 1; tan = tan.map((x) => x / tl);
    const bitan = [avgN[1] * tan[2] - avgN[2] * tan[1], avgN[2] * tan[0] - avgN[0] * tan[2], avgN[0] * tan[1] - avgN[1] * tan[0]];
    const sorted = pts.map((id) => {
      const p = vertPos(id);
      const d = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
      return { id, ang: Math.atan2(d[0] * bitan[0] + d[1] * bitan[1] + d[2] * bitan[2],
                                   d[0] * tan[0] + d[1] * tan[1] + d[2] * tan[2]) };
    }).sort((a, b) => a.ang - b.ang).map((r) => r.id);
    // Centroid hub with the vertex normal.
    const hubPos = [0, 0, 0];
    for (const id of sorted) { const p = vertPos(id); hubPos[0] += p[0]; hubPos[1] += p[1]; hubPos[2] += p[2]; }
    hubPos[0] /= sorted.length; hubPos[1] /= sorted.length; hubPos[2] /= sorted.length;
    const hub = pushStripVert(hubPos, avgN, sorted[0]);
    // Duplicated ring verts carry avgN so the fan shades as the corner.
    const ring = sorted.map((id) => pushStripVert(vertPos(id), avgN, id));
    // Pick winding whose normal agrees with avgN.
    const p0 = vertPos(ring[0]), p1 = vertPos(ring[1]);
    const e1 = [p0[0] - hubPos[0], p0[1] - hubPos[1], p0[2] - hubPos[2]];
    const e2 = [p1[0] - hubPos[0], p1[1] - hubPos[1], p1[2] - hubPos[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const flip = cr[0] * avgN[0] + cr[1] * avgN[1] + cr[2] * avgN[2] < 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (flip) idx.push(hub, b, a); else idx.push(hub, a, b);
    }
  }

  return makeGeo(pos, nor, uv, idx,
    skinIndices ? { skinIndices, skinWeights } : null);
}

// --------------------------------------------------------------- decimate

/**
 * Ratio-based wrapper over geometry.js's vertex-clustering decimate().
 * Accepts decimate(geo, {ratio}) / {segments} / a bare ratio number.
 * ratio 1 (or >=1) returns a sanitized copy; smaller ratios map to a
 * coarser clustering grid (approximate — clustering is not exact-ratio).
 * If clustering collapses the mesh, the sanitized original is returned.
 */
export function decimate(geo, opts = {}) {
  const s = sanitize(geo);
  if (!s) return emptyGeometry();
  const o = typeof opts === 'number' ? { ratio: opts } : (opts && typeof opts === 'object' ? opts : {});
  if (o.segments !== undefined) {
    const seg = clamp(Math.round(fin(o.segments, 24)), 2, 256);
    const out = clusterDecimate(cloneSanitized(s), seg);
    const so = out && sanitize(out);
    return so ? cloneSanitized(so) : cloneSanitized(s);
  }
  const ratio = clamp(fin(o.ratio, 0.5), 0.01, 1);
  if (ratio >= 0.999) return cloneSanitized(s);
  // Clustering is nonlinear in grid resolution, so walk the grid coarser
  // until the triangle count is near the target (bounded attempts).
  const target = Math.max(4, (s.idx.length / 3) * ratio);
  let best = null, bestErr = Infinity;
  for (let segments = 48; segments >= 3; segments = Math.max(3, Math.floor(segments * 0.85))) {
    const out = clusterDecimate(cloneSanitized(s), segments);
    if (out) {
      const err = Math.abs(Math.log((out.indices.length / 3) / target));
      if (err < bestErr) { best = out; bestErr = err; }
      if (out.indices.length / 3 <= target) break; // crossed the target; closest wins
    }
    if (segments === 3) break;
  }
  if (!best) { warn('decimate collapsed the mesh; returning original'); return cloneSanitized(s); }
  const so = sanitize(best);
  return so ? cloneSanitized(so) : cloneSanitized(s);
}

// ----------------------------------------------------------- apply stack

const STACK = {
  subdivision, subdiv: subdivision, subdivide: subdivision,
  mirror, array, solidify, bevel, decimate,
  smoothnormals: smoothNormals, smooth: smoothNormals,
  weightednormals: weightedNormals, computenormals: computeNormals,
};

/**
 * Apply a modifier stack in order. Entries may be
 *   {type:'subdivision', levels:1}  |  ['mirror', {axis:'x'}]  |  'bevel'
 * Unknown types and malformed entries are warned about and skipped;
 * a throwing modifier is skipped too. Never throws: malformed geometry
 * returns an empty geometry, a malformed stack returns a sanitized copy.
 */
export function applyModifiers(geo, stack) {
  const s = sanitize(geo);
  if (!s) { warn('applyModifiers: malformed geometry, returning empty geometry'); return emptyGeometry(); }
  let current = cloneSanitized(s);
  if (!Array.isArray(stack)) {
    if (stack !== undefined) warn('applyModifiers: stack is not an array, returning copy');
    return current;
  }
  for (const entry of stack.slice(0, 64)) {
    if (current.positions.length / 3 > 2000000) { warn('applyModifiers: vertex budget reached, stopping stack'); break; }
    let type, opts;
    if (typeof entry === 'string') { type = entry; opts = {}; }
    else if (Array.isArray(entry)) { [type, opts] = entry; }
    else if (entry && typeof entry === 'object') { type = entry.type ?? entry.name; opts = entry; }
    else { warn('applyModifiers: skipping malformed entry', entry); continue; }
    if (entry && typeof entry === 'object' && !Array.isArray(entry) && entry.enabled === false) continue;
    const stackKey = typeof type === 'string' ? type.toLowerCase().replace(/[\s_-]/g, '') : '';
    const fn = Object.hasOwn(STACK, stackKey) ? STACK[stackKey] : null;
    if (!fn) { warn(`applyModifiers: unknown modifier "${type}", skipping`); continue; }
    try {
      const next = fn(current, opts && typeof opts === 'object' ? opts : {});
      if (next && next.positions && next.positions.length) current = next;
      else warn(`applyModifiers: "${type}" produced empty geometry, keeping previous`);
    } catch (err) {
      warn(`applyModifiers: "${type}" failed (${err && err.message}), skipping`);
    }
  }
  return current;
}

export const Modifiers = {
  subdivision, mirror, array, solidify, bevel,
  smoothNormals, weightedNormals, computeNormals, decimate,
  apply: applyModifiers, applyModifiers,
};
