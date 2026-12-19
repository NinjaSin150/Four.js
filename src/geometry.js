// Four.js — procedural geometry + Nanite-style mesh clustering.
// Every generator returns { positions, normals, uvs, indices, aabb, lods }
// (Float32Array attributes, Uint16/32 indices, aabb = [[min],[max]]), plus
// skinIndices/skinWeights when skinned. All inputs are sanitized: generators
// never emit NaN/Infinity, out-of-range indices, or an infinite AABB.
// buildLods() creates decimated clusters for continuous distance LOD.

import { M4, m4, num, clamp, vec3, catmullRomPoint, resamplePolyline } from './math.js';

export const MAX_SKIN_BONES = 64;

// Clamp dimensions well inside Float32 range: a finite-but-huge size
// (1e308) otherwise overflows to Infinity when stored in Float32Array
// attributes, breaking the never-emit-Infinity contract above.
const dim = (v, def) => Math.min(Math.abs(num(v, def)), 1e6);
const coord = (v) => num(v, 0, -1e7, 1e7);
const isSeq = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
const MAX_VERTS = 4000000;
const segInt = (v, def, min, max) => clamp(Math.round(num(v, def)), min, max);

/** True when g carries usable skin attributes (4 indices + 4 weights/vertex). */
export function hasSkin(g) {
  if (!g || !g.positions) return false;
  const need = (g.positions.length / 3) * 4;
  return !!g.skinIndices && !!g.skinWeights
    && g.skinIndices.length >= need && g.skinWeights.length >= need;
}

/**
 * Assemble a geometry in the canonical format, sanitizing everything:
 * non-finite positions/uvs become 0, normals are renormalized (zero -> +Y),
 * short normal/uv arrays are padded, invalid or degenerate triangles drop,
 * skin weights renormalize per vertex (all-zero stays zero = unskinned).
 */
function geo(positions, normals, uvs, indices, skin = null) {
  const rawCount = isSeq(positions) ? Math.floor(positions.length / 3) : 0;
  const vCount = rawCount > MAX_VERTS ? 0 : rawCount;
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const x = coord(positions[o]), y = coord(positions[o + 1]), z = coord(positions[o + 2]);
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z;
    if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
    let nx = num(normals?.[o]), ny = num(normals?.[o + 1]), nz = num(normals?.[o + 2]);
    const nm = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
    if (!(nm >= 1e-8)) { nx = 0; ny = 1; nz = 0; }
    else { const nl = Math.hypot(nx / nm, ny / nm, nz / nm); nx = nx / nm / nl; ny = ny / nm / nl; nz = nz / nm / nl; }
    nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
    uv[i * 2] = num(uvs?.[i * 2], 0, -1e6, 1e6); uv[i * 2 + 1] = num(uvs?.[i * 2 + 1], 0, -1e6, 1e6);
  }
  const srcIdx = indices || [];
  const indexLimit = Math.min(srcIdx.length || 0, MAX_VERTS * 3);
  const validTriangle = (i) => {
    const a = srcIdx[i], b = srcIdx[i + 1], c = srcIdx[i + 2];
    if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c)) return false;
    if (a < 0 || b < 0 || c < 0 || a >= vCount || b >= vCount || c >= vCount) return false;
    if (a === b || b === c || a === c) return false;
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const abx = pos[b * 3] - ax, aby = pos[b * 3 + 1] - ay, abz = pos[b * 3 + 2] - az;
    const acx = pos[c * 3] - ax, acy = pos[c * 3 + 1] - ay, acz = pos[c * 3 + 2] - az;
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    return nx !== 0 || ny !== 0 || nz !== 0;
  };
  let cleanCount = 0;
  for (let i = 0; i + 2 < indexLimit; i += 3) if (validTriangle(i)) cleanCount += 3;
  const idx = vCount > 65535 ? new Uint32Array(cleanCount) : new Uint16Array(cleanCount);
  let write = 0;
  for (let i = 0; i + 2 < indexLimit; i += 3) {
    if (!validTriangle(i)) continue;
    idx[write++] = srcIdx[i]; idx[write++] = srcIdx[i + 1]; idx[write++] = srcIdx[i + 2];
  }
  const aabb = vCount ? [[x0, y0, z0], [x1, y1, z1]] : [[0, 0, 0], [0, 0, 0]];
  const out = { positions: pos, normals: nor, uvs: uv, indices: idx, aabb, lods: null };
  if (skin && hasSkin({ positions: pos, skinIndices: skin.skinIndices, skinWeights: skin.skinWeights })) {
    const need = vCount * 4;
    out.skinIndices = Uint16Array.from({ length: need }, (_, i) =>
      clamp(Math.round(num(skin.skinIndices[i])), 0, MAX_SKIN_BONES - 1));
    out.skinWeights = Float32Array.from({ length: need }, (_, i) => {
      const w = skin.skinWeights[i];
      return Number.isFinite(w) && w > 0 ? w : 0;
    });
    for (let v = 0; v < vCount; v++) {
      const o = v * 4;
      const sum = out.skinWeights[o] + out.skinWeights[o + 1]
        + out.skinWeights[o + 2] + out.skinWeights[o + 3];
      if (sum > 1e-8) for (let k = 0; k < 4; k++) out.skinWeights[o + k] /= sum;
    }
  }
  return out;
}

/** Public constructor for the canonical geometry format (see geo() rules). */
export function createGeometry(positions, normals, uvs, indices, skin = null) {
  return geo(positions, normals, uvs, indices, skin);
}

/** Area-weighted smooth vertex normals for a position/index pair. */
export function computeVertexNormals(positions, indices) {
  const raw = isSeq(positions) ? Math.floor(positions.length / 3) : 0;
  const vCount = raw > MAX_VERTS ? 0 : raw;
  const nor = new Float32Array(vCount * 3);
  const P = positions || [], I = indices || [];
  for (let i = 0; i + 2 < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (![a, b, c].every((v) => Number.isInteger(v) && v >= 0 && v < vCount)) continue;
    const ax = coord(P[a * 3]), ay = coord(P[a * 3 + 1]), az = coord(P[a * 3 + 2]);
    let ux = coord(P[b * 3]) - ax, uy = coord(P[b * 3 + 1]) - ay, uz = coord(P[b * 3 + 2]) - az;
    let vx = coord(P[c * 3]) - ax, vy = coord(P[c * 3 + 1]) - ay, vz = coord(P[c * 3 + 2]) - az;
    const um = Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz), 1e-30);
    const vm = Math.max(Math.abs(vx), Math.abs(vy), Math.abs(vz), 1e-30);
    ux /= um; uy /= um; uz /= um; vx /= vm; vy /= vm; vz /= vm;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { nor[v * 3] += nx; nor[v * 3 + 1] += ny; nor[v * 3 + 2] += nz; }
  }
  for (let i = 0; i < vCount; i++) {
    const o = i * 3, l = Math.hypot(nor[o], nor[o + 1], nor[o + 2]);
    if (!(l >= 1e-8)) { nor[o] = 0; nor[o + 1] = 1; nor[o + 2] = 0; }
    else { nor[o] /= l; nor[o + 1] /= l; nor[o + 2] /= l; }
  }
  return nor;
}

/** Copy of g with recomputed smooth normals (skin preserved, LODs dropped). */
export function withComputedNormals(g) {
  if (!g || !g.positions) throw new TypeError('withComputedNormals: geometry with positions is required');
  return geo(g.positions, computeVertexNormals(g.positions, g.indices), g.uvs, g.indices,
    hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null);
}

/**
 * De-indexed copy of g with one face normal per triangle (flat shading).
 * The source geometry is untouched, so smooth and flat materials can share
 * it; the renderer caches this variant per source geometry. UVs and skin
 * attributes are expanded alongside positions. Degenerate triangles fall
 * back to the average of their (sanitized) vertex normals. LODs are
 * dropped — a flat LOD is derived from that LOD geometry, not from g.
 */
export function withFlatNormals(g) {
  if (!g || !g.positions) throw new TypeError('withFlatNormals: geometry with positions is required');
  const P = g.positions, N = g.normals || [], U = g.uvs || [], I = g.indices || [];
  const vCount = Math.floor(P.length / 3);
  const skinned = hasSkin(g);
  const positions = [], normals = [], uvs = [], indices = [];
  const skinIndices = skinned ? [] : null, skinWeights = skinned ? [] : null;
  for (let i = 0; i + 2 < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (![a, b, c].every((v) => Number.isInteger(v) && v >= 0 && v < vCount)) continue;
    if (a === b || b === c || a === c) continue;
    const ax = num(P[a * 3]), ay = num(P[a * 3 + 1]), az = num(P[a * 3 + 2]);
    const ux = num(P[b * 3]) - ax, uy = num(P[b * 3 + 1]) - ay, uz = num(P[b * 3 + 2]) - az;
    const vx = num(P[c * 3]) - ax, vy = num(P[c * 3 + 1]) - ay, vz = num(P[c * 3 + 2]) - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-12) {
      nx = num(N[a * 3]) + num(N[b * 3]) + num(N[c * 3]);
      ny = num(N[a * 3 + 1]) + num(N[b * 3 + 1]) + num(N[c * 3 + 1]);
      nz = num(N[a * 3 + 2]) + num(N[b * 3 + 2]) + num(N[c * 3 + 2]);
      const fl = Math.hypot(nx, ny, nz);
      if (fl < 1e-12) { nx = 0; ny = 1; nz = 0; } else { nx /= fl; ny /= fl; nz /= fl; }
    } else { nx /= nl; ny /= nl; nz /= nl; }
    for (const v of [a, b, c]) {
      indices.push(positions.length / 3);
      positions.push(num(P[v * 3]), num(P[v * 3 + 1]), num(P[v * 3 + 2]));
      normals.push(nx, ny, nz);
      uvs.push(num(U[v * 2]), num(U[v * 2 + 1]));
      if (skinned) {
        for (let k = 0; k < 4; k++) {
          skinIndices.push(g.skinIndices[v * 4 + k]);
          skinWeights.push(g.skinWeights[v * 4 + k]);
        }
      }
    }
  }
  return geo(positions, normals, uvs, indices,
    skinned ? { skinIndices, skinWeights } : null);
}

/**
 * Return a skinned copy of g with sanitized skin attributes (g is untouched,
 * so any cached GPU upload of g stays valid; LODs are dropped as stale).
 * skinIndices/skinWeights are 4-per-vertex array-likes: short inputs are
 * zero-padded, long inputs truncated, bone indices clamped to [0,63],
 * non-finite/negative weights zeroed, weights renormalized per vertex.
 * A vertex left with all-zero weights renders unskinned (identity in shader).
 */
export function skinGeometry(g, skinIndices, skinWeights) {
  if (!g || !g.positions) throw new TypeError('skinGeometry: geometry with positions is required');
  const vCount = Math.floor(g.positions.length / 3);
  const need = vCount * 4;
  const idx = new Uint16Array(need);
  const wgt = new Float32Array(need);
  const si = skinIndices || [], sw = skinWeights || [];
  for (let i = 0; i < need; i++) {
    idx[i] = clamp(Math.round(num(si[i])), 0, MAX_SKIN_BONES - 1);
    const w = sw[i];
    wgt[i] = Number.isFinite(w) && w > 0 ? w : 0;
  }
  return geo(g.positions, g.normals, g.uvs, g.indices, { skinIndices: idx, skinWeights: wgt });
}

/**
 * Surface of revolution around the Y axis.
 * profile: [[radius, y], ...] bottom to top (radius is taken as absolute).
 * opts: boolean (legacy: cap the top) or
 *   { closedTop, closedBottom, phiStart = 0, phiLength = 2PI }.
 * V coordinate follows profile arc length, so textures don't stretch.
 */
export function lathe(profile, seg = 32, opts = false) {
  const o = typeof opts === 'boolean' ? { closedTop: opts, closedBottom: opts } : (opts || {});
  let segments = segInt(seg, 32, 3, 1024);
  const phiStart = num(o.phiStart);
  const phiLength = clamp(Math.abs(num(o.phiLength, Math.PI * 2)), 1e-4, Math.PI * 2);
  let rows = (Array.isArray(profile) ? profile.slice(0, 4096) : [])
    .map((p) => {
      if (Array.isArray(p) || ArrayBuffer.isView(p)) return [Math.min(Math.abs(num(p[0])), 1e6), num(p[1], 0, -1e6, 1e6)];
      if (p && typeof p === 'object') return [Math.min(Math.abs(num(p.radius ?? p.x)), 1e6), num(p.y, 0, -1e6, 1e6)];
      return null;
    })
    .filter(Boolean);
  if (rows.length < 2) rows = [[0.5, -0.5], [0.5, 0.5]];
  segments = Math.max(3, Math.min(segments, Math.floor(2000000 / rows.length) - 1));
  const rowCount = rows.length;
  const vCoord = [0];
  for (let r = 1; r < rowCount; r++) {
    vCoord.push(vCoord[r - 1] + Math.hypot(rows[r][0] - rows[r - 1][0], rows[r][1] - rows[r - 1][1]));
  }
  const totalV = vCoord[rowCount - 1] || 1;
  const positions = [], normals = [], uvs = [], indices = [];
  for (let r = 0; r < rowCount; r++) {
    const [rad, y] = rows[r];
    const p0 = rows[Math.max(0, r - 1)], p1 = rows[Math.min(rowCount - 1, r + 1)];
    const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
    const nl = Math.hypot(dr, dy);
    const nr = nl < 1e-8 ? 1 : dy / nl, ny = nl < 1e-8 ? 0 : -dr / nl;
    for (let s = 0; s <= segments; s++) {
      const a = phiStart + (s / segments) * phiLength;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(ca * rad, y, sa * rad);
      normals.push(ca * nr, ny, sa * nr);
      uvs.push(s / segments, vCoord[r] / totalV);
    }
  }
  for (let r = 0; r < rowCount - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s, b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const cap = (row, up) => {
    const base = positions.length / 3;
    positions.push(0, rows[row][1], 0);
    normals.push(0, up ? 1 : -1, 0); uvs.push(0.5, up ? 1 : 0);
    for (let s = 0; s < segments; s++) {
      const a = row * (segments + 1) + s;
      if (up) indices.push(base, a + 1, a);
      else indices.push(base, a, a + 1);
    }
  };
  if (o.closedBottom) cap(0, false);
  if (o.closedTop) cap(rowCount - 1, true);
  return geo(positions, normals, uvs, indices);
}

export function cube(sx = 1, sy = 1, sz = 1) {
  const x = dim(sx, 1) / 2, y = dim(sy, 1) / 2, z = dim(sz, 1) / 2;
  const P = [
    -x, -y, z, x, -y, z, x, y, z, -x, y, z,      // front
    -x, -y, -z, -x, y, -z, x, y, -z, x, -y, -z,  // back
    -x, y, -z, -x, y, z, x, y, z, x, y, -z,      // top
    -x, -y, -z, x, -y, -z, x, -y, z, -x, -y, z,  // bottom
    x, -y, -z, x, y, -z, x, y, z, x, -y, z,      // right
    -x, -y, -z, -x, -y, z, -x, y, z, -x, y, -z,  // left
  ];
  const N = [
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
    0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
    0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
    -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
  ];
  const UV = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const I = [];
  for (let f = 0; f < 6; f++) {
    const b = f * 4;
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return geo(P, N, UV, I);
}

/**
 * Box with rounded edges/corners. radius is clamped to half the smallest
 * side; segments subdivides each face edge (more = smoother corners).
 * Built by projecting a subdivided box onto the rounded shape, so face
 * interiors stay flat and normals are exact everywhere.
 */
export function roundedBox(sx = 1, sy = 1, sz = 1, radius = 0.15, segments = 5) {
  const half = [dim(sx, 1) / 2, dim(sy, 1) / 2, dim(sz, 1) / 2];
  const r = clamp(dim(radius, 0.15), 0, Math.min(...half));
  if (r < 1e-6) return cube(sx, sy, sz);
  const seg = segInt(segments, 5, 1, 32);
  const inner = half.map((h) => h - r);
  // [normalAxis, normalSign, uAxis, uSign, vAxis, vSign] with u x v = outward normal
  const faces = [
    [2, 1, 0, 1, 1, 1], [2, -1, 0, -1, 1, 1],
    [0, 1, 2, -1, 1, 1], [0, -1, 2, 1, 1, 1],
    [1, 1, 0, 1, 2, -1], [1, -1, 0, 1, 2, 1],
  ];
  const positions = [], normals = [], uvs = [], indices = [];
  for (const [na, ns, ua, us, va, vs] of faces) {
    const base = positions.length / 3;
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const p = [0, 0, 0];
      p[na] = ns * half[na];
      p[ua] = us * (i / seg * 2 - 1) * half[ua];
      p[va] = vs * (j / seg * 2 - 1) * half[va];
      const c = p.map((v, axis) => clamp(v, -inner[axis], inner[axis]));
      const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      const l = Math.hypot(...d);
      const n = l < 1e-8 ? [0, 0, 0].map((_, axis) => (axis === na ? ns : 0)) : d.map((v) => v / l);
      positions.push(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r);
      normals.push(...n);
      uvs.push(i / seg, j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1;
      indices.push(a, b, c, b, c + 1, c);
    }
  }
  return geo(positions, normals, uvs, indices);
}

/** Ground plane in XZ, +Y normal. segZ defaults to segX. */
export function plane(w = 1, d = 1, segX = 1, segZ = segX) {
  const width = dim(w, 1), depth = dim(d, 1);
  const sx = segInt(segX, 1, 1, 256), sz = segInt(segZ, sx, 1, 256);
  const positions = [], normals = [], uvs = [], indices = [];
  for (let z = 0; z <= sz; z++) for (let x = 0; x <= sx; x++) {
    positions.push((x / sx - 0.5) * width, 0, (z / sz - 0.5) * depth);
    normals.push(0, 1, 0); uvs.push(x / sx, z / sz);
  }
  for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const a = z * (sx + 1) + x, b = a + sx + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return geo(positions, normals, uvs, indices);
}

export function uvSphere(r = 0.5, seg = 32, rings = 20) {
  const radius = dim(r, 0.5);
  const ringCount = segInt(rings, 20, 2, 256);
  const profile = [];
  for (let i = 0; i <= ringCount; i++) {
    const t = i / ringCount;
    profile.push([Math.max(1e-4, Math.sin(t * Math.PI) * radius), -Math.cos(t * Math.PI) * radius]);
  }
  return lathe(profile, seg, { closedTop: true, closedBottom: true });
}

export function icosphere(r = 0.5, sub = 2) {
  const radius = dim(r, 0.5);
  const subdiv = segInt(sub, 2, 0, 7);
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((v) => { const l = Math.hypot(...v); return [v[0] / l * radius, v[1] / l * radius, v[2] / l * radius]; });
  let faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let s = 0; s < subdiv; s++) {
    const cache = new Map();
    const mid = (a, b) => {
      // Vertex count stays below 2^21 at sub <= 7, so this key cannot collide.
      const key = a < b ? a * 2097152 + b : b * 2097152 + a;
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      const va = verts[a], vb = verts[b];
      const m = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2];
      const l = Math.hypot(...m) || 1;
      verts.push([m[0] / l * radius, m[1] / l * radius, m[2] / l * radius]);
      cache.set(key, verts.length - 1);
      return verts.length - 1;
    };
    const next = [];
    for (const [a, b, c] of faces) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const positions = [], normals = [], uvs = [], indices = [];
  for (const v of verts) {
    positions.push(...v);
    const l = Math.hypot(...v) || 1;
    normals.push(v[0] / l, v[1] / l, v[2] / l);
    uvs.push(0.5 + Math.atan2(v[2], v[0]) / (Math.PI * 2),
      0.5 - Math.asin(clamp(v[1] / l, -1, 1)) / Math.PI);
  }
  for (const f of faces) indices.push(...f);
  return geo(positions, normals, uvs, indices);
}

/**
 * Cylinder along Y, capped at both ends by default.
 * caps: boolean, or { top, bottom, radiusTop } (radiusTop makes a frustum).
 */
export function cylinder(r = 0.5, h = 1, seg = 24, caps = true) {
  const radius = dim(r, 0.5), height = dim(h, 1);
  const o = typeof caps === 'boolean' ? { top: caps, bottom: caps } : (caps || {});
  const radiusTop = o.radiusTop === undefined ? radius : dim(o.radiusTop, radius);
  return lathe([[radius, -height / 2], [radiusTop, height / 2]], seg,
    { closedTop: o.top !== false, closedBottom: o.bottom !== false });
}

export function cone(r = 0.5, h = 1, seg = 24, capped = true) {
  const radius = dim(r, 0.5), height = dim(h, 1);
  return lathe([[radius, -height / 2], [0.001, height / 2]], seg,
    { closedTop: true, closedBottom: capped !== false });
}

export function torus(R = 0.5, r = 0.2, seg = 32, tubeSeg = 16) {
  const ringR = dim(R, 0.5), tubeR = dim(r, 0.2);
  const segments = segInt(seg, 32, 3, 512), tubeSegments = segInt(tubeSeg, 16, 3, 256);
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= tubeSegments; j++) {
      const v = (j / tubeSegments) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const ring = ringR + tubeR * cv;
      positions.push(ring * cu, tubeR * sv, ring * su);
      normals.push(cv * cu, sv, cv * su);
      uvs.push(i / segments, j / tubeSegments);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < tubeSegments; j++) {
    const a = i * (tubeSegments + 1) + j, b = a + tubeSegments + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return geo(positions, normals, uvs, indices);
}

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function norm3(a, fallback = [0, 0, 1]) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-8 ? [...fallback] : [a[0] / l, a[1] / l, a[2] / l];
}
function anyPerp(t) {
  const axis = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return norm3(cross3(axis, t), [1, 0, 0]);
}
function rotateAround(v, axis, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const k = cross3(axis, v), d = dot3(axis, v) * (1 - c);
  return [v[0] * c + k[0] * s + axis[0] * d,
    v[1] * c + k[1] * s + axis[1] * d,
    v[2] * c + k[2] * s + axis[2] * d];
}

/**
 * Tube swept along a curve with parallel-transport frames (no twisting or
 * flipping where the curve bends; closed loops get their seam twist spread
 * evenly around the loop).
 * path: function(t) -> [x,y,z], or an array of points (Catmull-Rom through
 *   them; opts.curve = 'polyline' for arc-length-even straight segments).
 * radius: number, or function(t) -> number for tapering.
 * opts (or positional): { radius, tubularSegments, radialSegments, closed,
 *   capStart, capEnd, tension }. Open tubes are capped by default.
 */
export function tube(path, radius = 0.1, tubularSegments = 64, radialSegments = 12, closed = false) {
  const o = (radius && typeof radius === 'object') ? radius : {};
  const radiusFn = typeof (o.radius ?? radius) === 'function' ? (o.radius ?? radius) : null;
  const baseRadius = dim(o.radius ?? radius, 0.1);
  const tubular = segInt(o.tubularSegments ?? tubularSegments, 64, 1, 1024);
  const radial = segInt(o.radialSegments ?? radialSegments, 12, 3, 128);
  const isClosed = !!(o.closed ?? closed);
  const capStart = !isClosed && o.capStart !== false;
  const capEnd = !isClosed && o.capEnd !== false;

  let centers;
  if (typeof path === 'function') {
    centers = [];
    for (let i = 0; i <= tubular; i++) centers.push(vec3(path(i / tubular)));
  } else if (Array.isArray(path) && path.length) {
    centers = o.curve === 'polyline'
      ? resamplePolyline(path, tubular, isClosed)
      : Array.from({ length: tubular + 1 }, (_, i) =>
        catmullRomPoint(path, i / tubular, { closed: isClosed, tension: o.tension ?? 0.5 }));
  } else {
    centers = [[0, -0.5, 0], [0, 0.5, 0]];
    centers = resamplePolyline(centers, tubular, false);
  }
  if (isClosed) centers[tubular] = [...centers[0]];

  const tangents = centers.map((_, i) => {
    let a, b;
    if (isClosed) {
      a = centers[(i - 1 + tubular) % tubular];
      b = centers[(i + 1) % tubular];
      if (i === tubular) { a = centers[tubular - 1]; b = centers[1 % tubular]; }
    } else {
      a = centers[Math.max(0, i - 1)];
      b = centers[Math.min(tubular, i + 1)];
    }
    const d = sub3(b, a);
    return Math.hypot(...d) < 1e-8 ? null : norm3(d);
  });
  // Fill degenerate tangents (duplicate points) from neighbours.
  let lastTangent = tangents.find(Boolean) || [0, 1, 0];
  for (let i = 0; i < tangents.length; i++) {
    if (tangents[i]) lastTangent = tangents[i]; else tangents[i] = lastTangent;
  }

  const frameNormals = [anyPerp(tangents[0])];
  for (let i = 1; i <= tubular; i++) {
    const t = tangents[i], prev = frameNormals[i - 1];
    const projected = sub3(prev, t.map((c) => c * dot3(prev, t)));
    frameNormals.push(Math.hypot(...projected) < 1e-6 ? anyPerp(t) : norm3(projected));
  }
  if (isClosed && tubular > 1) {
    // Spread the parallel-transport seam mismatch evenly around the loop.
    const t0 = tangents[0], n0 = frameNormals[0], nEnd = frameNormals[tubular];
    const angle = Math.atan2(dot3(cross3(nEnd, n0), t0), clamp(dot3(nEnd, n0), -1, 1));
    if (Math.abs(angle) > 1e-8) {
      for (let i = 1; i <= tubular; i++) {
        frameNormals[i] = rotateAround(frameNormals[i], tangents[i], angle * (i / tubular));
      }
    }
  }

  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const r = radiusFn ? dim(radiusFn(t), baseRadius) : baseRadius;
    const n = frameNormals[i], b = cross3(tangents[i], n), c = centers[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dir = [n[0] * ca + b[0] * sa, n[1] * ca + b[1] * sa, n[2] * ca + b[2] * sa];
      positions.push(c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r);
      normals.push(...dir);
      uvs.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const cap = (ring, tangent, flip) => {
    const base = positions.length / 3;
    positions.push(...centers[ring]);
    normals.push(tangent[0] * flip, tangent[1] * flip, tangent[2] * flip);
    uvs.push(0.5, 0.5);
    const ringBase = ring * (radial + 1);
    for (let j = 0; j < radial; j++) {
      if (flip < 0) indices.push(base, ringBase + j + 1, ringBase + j);
      else indices.push(base, ringBase + j, ringBase + j + 1);
    }
  };
  if (capStart) cap(0, tangents[0], -1);
  if (capEnd) cap(tubular, tangents[tubular], 1);
  return geo(positions, normals, uvs, indices);
}
/** Alias matching the generator naming style. */
export const tubeGeometry = tube;

export function torusKnot(R = 0.5, r = 0.15, seg = 128, tubeSeg = 16, p = 2, q = 3) {
  const ringR = dim(R, 0.5), tubeR = dim(r, 0.15);
  const pp = segInt(p, 2, 1, 32), qq = segInt(q, 3, 1, 32);
  const curve = (t) => {
    const phi = t * Math.PI * 2;
    const ring = ringR + 0.35 * Math.cos(qq * phi);
    return [ring * Math.cos(pp * phi), 0.35 * Math.sin(qq * phi), ring * Math.sin(pp * phi)];
  };
  return tube(curve, tubeR, segInt(seg, 128, 8, 1024), segInt(tubeSeg, 16, 3, 128), true);
}

/** Capsule along Y: h is the straight mid-section length, caps add r each end. */
export function capsule(r = 0.35, h = 1, seg = 24, capRings = 6) {
  const radius = dim(r, 0.35), height = dim(h, 1);
  const rings = segInt(capRings, 6, 1, 64);
  const profile = [];
  for (let i = 0; i <= rings; i++) {
    const a = -Math.PI / 2 + (i / rings) * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * radius), -height / 2 + Math.sin(a) * radius]);
  }
  for (let i = 0; i <= rings; i++) {
    const a = (i / rings) * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * radius), height / 2 + Math.sin(a) * radius]);
  }
  return lathe(profile, seg, { closedTop: true, closedBottom: true });
}

export const GENERATORS = {
  Cube: () => cube(1, 1, 1), Box: () => cube(1, 1, 1),
  RoundedBox: () => roundedBox(1, 1, 1, 0.18, 5),
  Plane: () => plane(1, 1, 1), Sphere: () => uvSphere(0.5, 32, 20),
  Icosphere: () => icosphere(0.5, 2), Cylinder: () => cylinder(0.5, 1, 24),
  Cone: () => cone(0.5, 1, 24), Torus: () => torus(0.5, 0.18, 32, 16),
  TorusKnot: () => torusKnot(0.42, 0.13, 128, 16), Capsule: () => capsule(0.3, 0.7, 24, 6),
  Tube: () => tube([[-0.6, -0.4, 0], [-0.2, 0.35, 0.25], [0.25, -0.3, -0.2], [0.6, 0.4, 0]],
    { radius: 0.12, tubularSegments: 64, radialSegments: 12 }),
  Lathe: () => lathe([[0.28, -0.5], [0.42, -0.32], [0.46, -0.05], [0.3, 0.25], [0.2, 0.42], [0.26, 0.5]],
    32, { closedBottom: true }),
};

/** Vertex-clustering decimation: snap vertices to a grid, average clusters,
 *  rebuild the index buffer. This is the mesh-clustering half of Nanite. */
export function decimate(g, segments = 24) {
  if (!g || !g.positions || !g.indices) return null;
  const segs = segInt(segments, 24, 1, 256);
  const lo = g.aabb?.[0] ? vec3(g.aabb[0]) : [0, 0, 0];
  const hi = g.aabb?.[1] ? vec3(g.aabb[1]) : [0, 0, 0];
  const sx = Math.max(hi[0] - lo[0], 1e-5), sy = Math.max(hi[1] - lo[1], 1e-5), sz = Math.max(hi[2] - lo[2], 1e-5);
  const cell = Math.max(sx, sy, sz) / segs;
  const base = segs + 1;
  const map = new Map();
  const positions = [], normals = [], uvs = [], counts = [];
  const skinned = hasSkin(g);
  const skinIndices = [], skinWeights = [];
  const vCount = Math.floor(g.positions.length / 3);
  const remap = new Int32Array(vCount).fill(-1);
  const P = g.positions, N = g.normals || [], U = g.uvs || [];
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const px = num(P[o]), py = num(P[o + 1]), pz = num(P[o + 2]);
    const cx = clamp(Math.floor((px - lo[0]) / cell), 0, segs);
    const cy = clamp(Math.floor((py - lo[1]) / cell), 0, segs);
    const cz = clamp(Math.floor((pz - lo[2]) / cell), 0, segs);
    const key = cx + cy * base + cz * base * base;
    let id = map.get(key);
    if (id === undefined) {
      id = counts.length;
      map.set(key, id);
      positions.push(px, py, pz);
      normals.push(num(N[o]), num(N[o + 1]), num(N[o + 2]));
      uvs.push(num(U[i * 2]), num(U[i * 2 + 1]));
      counts.push(1);
      if (skinned) {
        // Cluster keeps its first member's influences — LODs stay skinned.
        const so = i * 4;
        for (let k = 0; k < 4; k++) { skinIndices.push(g.skinIndices[so + k]); skinWeights.push(g.skinWeights[so + k]); }
      }
    } else {
      const j = id * 3;
      positions[j] += px; positions[j + 1] += py; positions[j + 2] += pz;
      normals[j] += num(N[o]); normals[j + 1] += num(N[o + 1]); normals[j + 2] += num(N[o + 2]);
      uvs[id * 2] += num(U[i * 2]); uvs[id * 2 + 1] += num(U[i * 2 + 1]);
      counts[id]++;
    }
    remap[i] = id;
  }
  for (let i = 0; i < counts.length; i++) {
    const inv = 1 / counts[i], j = i * 3;
    positions[j] *= inv; positions[j + 1] *= inv; positions[j + 2] *= inv;
    uvs[i * 2] *= inv; uvs[i * 2 + 1] *= inv;
    const l = Math.hypot(normals[j], normals[j + 1], normals[j + 2]) || 1;
    normals[j] /= l; normals[j + 1] /= l; normals[j + 2] /= l;
  }
  const indices = [];
  for (let i = 0; i + 2 < g.indices.length; i += 3) {
    const a = remap[g.indices[i]], b = remap[g.indices[i + 1]], c = remap[g.indices[i + 2]];
    if (a === undefined || b === undefined || c === undefined) continue;
    if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    indices.push(a, b, c);
  }
  if (indices.length < 12) return null;
  return geo(positions, normals, uvs, indices, skinned ? { skinIndices, skinWeights } : null);
}

/** Build a chain of decimated LODs for continuous distance-based selection. */
export function buildLods(g, levels = 4) {
  if (!g || !g.positions) return [];
  if (g.lods) return g.lods;
  const count = segInt(levels, 4, 0, 5);
  const segs = [64, 32, 16, 8, 4].slice(0, count);
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const d = decimate(g, segs[i]);
    if (!d) break;
    out.push(d);
    if (d.indices.length <= g.indices.length * 0.06) break;
  }
  try { g.lods = out; } catch { /* frozen geometry: return uncached */ }
  return out;
}

/** Pick a LOD geometry for a world-space bounding sphere, or null for full detail. */
export function pickLod(geoData, worldRadius, distance, maxScreenRatio = 0.28) {
  const lods = geoData?.lods;
  if (!lods || !lods.length) return null;
  const radius = Math.abs(num(worldRadius));
  const dist = Math.abs(num(distance, Infinity));
  const ratio = clamp(num(maxScreenRatio, 0.28), 0.01, 10);
  // projected radius ≈ radius / (distance * tan(fov/2)); approximate with a fixed lens factor
  const proj = radius / Math.max(dist, 0.001) / 0.9;
  if (proj > ratio) return null;             // close: full detail
  const t = clamp(proj / ratio, 0, 1);
  const idx = Math.min(lods.length - 1, Math.floor((1 - t) * lods.length));
  return lods[idx];
}

/** Concatenate geometries into one (skin attributes unioned; unskinned parts
 *  get zero weights = identity in the shader). Invalid entries are skipped. */
export function mergeGeos(list) {
  const parts = (Array.isArray(list) ? list : []).filter((g) => g && isSeq(g.positions) && g.positions.length / 3 <= MAX_VERTS);
  let vCount = 0, iCount = 0;
  const kept = [];
  for (const g of parts) {
    const vc = Math.floor(g.positions.length / 3);
    if (vCount + vc > MAX_VERTS) break;
    kept.push(g); vCount += vc;
    iCount += Math.floor((isSeq(g.indices) ? g.indices.length : 0) / 3) * 3;
  }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  const anySkin = kept.some(hasSkin);
  const skinIndices = anySkin ? new Uint16Array(vCount * 4) : null;
  const skinWeights = anySkin ? new Float32Array(vCount * 4) : null;
  let vo = 0, io = 0;
  for (const g of kept) {
    const vc = Math.floor(g.positions.length / 3);
    pos.set(Array.from({ length: vc * 3 }, (_, i) => num(g.positions[i])), vo * 3);
    if (isSeq(g.normals)) nor.set(Array.from({ length: vc * 3 }, (_, i) => num(g.normals[i])), vo * 3);
    if (isSeq(g.uvs)) uv.set(Array.from({ length: vc * 2 }, (_, i) => num(g.uvs[i])), vo * 2);
    if (anySkin && hasSkin(g)) {
      const need = vc * 4;
      skinIndices.set(Array.from({ length: need }, (_, i) => clamp(Math.round(num(g.skinIndices[i])), 0, 63)), vo * 4);
      skinWeights.set(Array.from({ length: need }, (_, i) => Math.max(0, num(g.skinWeights[i]))), vo * 4);
    }
    const gi = isSeq(g.indices) ? g.indices : [];
    for (let i = 0; i + 2 < gi.length; i += 3) {
      idx[io++] = gi[i] + vo; idx[io++] = gi[i + 1] + vo; idx[io++] = gi[i + 2] + vo;
    }
    vo += vc;
  }
  return geo(pos, nor, uv, idx, anySkin ? { skinIndices, skinWeights } : null);
}

/** Copy of g transformed by matrix m (normals via inverse-transpose).
 *  A mirrored matrix (negative determinant) also flips each triangle's
 *  winding, so baked negative scale keeps outward faces outward instead
 *  of turning the mesh inside-out under back-face culling.
 *  Skin attributes carry over verbatim (bind-pose change is the caller's call). */
export function transformGeo(g, m) {
  if (!g || !g.positions) throw new TypeError('transformGeo: geometry with positions is required');
  const mat = (m && typeof m.length === 'number' && m.length >= 16 && Array.from({ length: 16 }, (_, i) => m[i]).every(Number.isFinite)) ? m : m4.identity(M4());
  const vCount = Math.floor(g.positions.length / 3);
  const p = new Float32Array(vCount * 3);
  const n = new Float32Array(vCount * 3);
  const nm = m4.transpose(M4(), m4.invert(M4(), mat));
  const P = g.positions, N = g.normals || [];
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const x = num(P[o]), y = num(P[o + 1]), z = num(P[o + 2]);
    let w = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
    if (Math.abs(w) < 1e-8) w = 1;
    p[o] = (mat[0] * x + mat[4] * y + mat[8] * z + mat[12]) / w;
    p[o + 1] = (mat[1] * x + mat[5] * y + mat[9] * z + mat[13]) / w;
    p[o + 2] = (mat[2] * x + mat[6] * y + mat[10] * z + mat[14]) / w;
    const nx = num(N[o]), ny = num(N[o + 1]), nz = num(N[o + 2]);
    n[o] = nm[0] * nx + nm[4] * ny + nm[8] * nz;
    n[o + 1] = nm[1] * nx + nm[5] * ny + nm[9] * nz;
    n[o + 2] = nm[2] * nx + nm[6] * ny + nm[10] * nz;
  }
  let indices = g.indices;
  // Determinant of the upper 3x3: negative = mirrored, winding flips.
  const det = mat[0] * (mat[5] * mat[10] - mat[6] * mat[9])
    - mat[4] * (mat[1] * mat[10] - mat[2] * mat[9])
    + mat[8] * (mat[1] * mat[6] - mat[2] * mat[5]);
  if (det < 0 && indices) {
    indices = Array.from(indices);
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }
  return geo(p, n, g.uvs, indices, hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null);
}

/** Unique undirected edges from a triangle index buffer, as index pairs. */
export function edgesFromIndices(indices) {
  const set = new Set();
  const out = [];
  const I = indices || [];
  const push = (x, y) => {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x === y) return;
    const lo = Math.min(x, y), hi = Math.max(x, y);
    // Numeric key exact below 2^21 verts; string key beyond that.
    const k = hi < 2097152 ? lo * 4294967296 + hi : `${lo},${hi}`;
    if (!set.has(k)) { set.add(k); out.push(x, y); }
  };
  for (let i = 0; i + 2 < I.length; i += 3) {
    push(I[i], I[i + 1]); push(I[i + 1], I[i + 2]); push(I[i + 2], I[i]);
  }
  return new Uint32Array(out);
}
