// Four.js — procedural geometry + Nanite-style mesh clustering.
// Every generator returns { positions, normals, uvs, indices, aabb, edges }.
// buildLods() creates decimated clusters for continuous distance LOD.

import { M4, m4 } from './math.js';

export const MAX_SKIN_BONES = 64;

/** True when g carries usable skin attributes (4 indices + 4 weights/vertex). */
export function hasSkin(g) {
  if (!g || !g.positions) return false;
  const need = (g.positions.length / 3) * 4;
  return !!g.skinIndices && !!g.skinWeights
    && g.skinIndices.length >= need && g.skinWeights.length >= need;
}

function geo(positions, normals, uvs, indices, skin = null) {
  const pos = new Float32Array(positions);
  const nor = new Float32Array(normals);
  const uv = new Float32Array(uvs);
  const idx = pos.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z;
    if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
  }
  const out = { positions: pos, normals: nor, uvs: uv, indices: idx, aabb: [[x0, y0, z0], [x1, y1, z1]], lods: null };
  // Preserve skinning when a well-formed attribute set rides along; malformed
  // lengths are dropped rather than crashing the renderer upload.
  if (skin && hasSkin({ positions: pos, skinIndices: skin.skinIndices, skinWeights: skin.skinWeights })) {
    const need = (pos.length / 3) * 4;
    out.skinIndices = Uint16Array.from({ length: need }, (_, i) =>
      Math.min(MAX_SKIN_BONES - 1, Math.max(0, Math.round(skin.skinIndices[i]) || 0)));
    out.skinWeights = Float32Array.from({ length: need }, (_, i) => {
      const w = skin.skinWeights[i];
      return Number.isFinite(w) && w > 0 ? w : 0;
    });
  }
  return out;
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
  const vCount = g.positions.length / 3;
  const need = vCount * 4;
  const idx = new Uint16Array(need);
  const wgt = new Float32Array(need);
  const si = skinIndices || [], sw = skinWeights || [];
  for (let i = 0; i < need; i++) {
    const b = i < si.length ? Math.round(si[i]) : 0;
    idx[i] = Number.isFinite(b) ? Math.min(MAX_SKIN_BONES - 1, Math.max(0, b)) : 0;
    const w = i < sw.length ? sw[i] : 0;
    wgt[i] = Number.isFinite(w) && w > 0 ? w : 0;
  }
  for (let v = 0; v < vCount; v++) {
    const o = v * 4;
    const sum = wgt[o] + wgt[o + 1] + wgt[o + 2] + wgt[o + 3];
    if (sum > 1e-8) { wgt[o] /= sum; wgt[o + 1] /= sum; wgt[o + 2] /= sum; wgt[o + 3] /= sum; }
  }
  return geo(g.positions, g.normals, g.uvs, g.indices, { skinIndices: idx, skinWeights: wgt });
}

function lathe(profile, seg = 32, closedTop = false) {
  // profile: [[radius, y], ...] from bottom to top
  const positions = [], normals = [], uvs = [], indices = [];
  const rows = profile.length;
  for (let r = 0; r < rows; r++) {
    const [rad, y] = profile[r];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      positions.push(x, y, z);
      // normal from profile tangent
      const p0 = profile[Math.max(0, r - 1)], p1 = profile[Math.min(rows - 1, r + 1)];
      const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
      const nl = Math.hypot(dr, dy) || 1;
      const nr = dy / nl, ny = -dr / nl;
      normals.push(Math.cos(a) * nr, ny, Math.sin(a) * nr);
      uvs.push(s / seg, r / (rows - 1));
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s, b = a + seg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  if (closedTop) {
    const base = positions.length / 3;
    positions.push(0, profile[rows - 1][1], 0);
    normals.push(0, 1, 0); uvs.push(0.5, 1);
    for (let s = 0; s < seg; s++) {
      const a = (rows - 1) * (seg + 1) + s;
      indices.push(base, a, a + 1);
    }
  }
  return geo(positions, normals, uvs, indices);
}

export function cube(sx = 1, sy = 1, sz = 1) {
  const x = sx / 2, y = sy / 2, z = sz / 2;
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

export function plane(w = 1, d = 1, seg = 1) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (let z = 0; z <= seg; z++) for (let x = 0; x <= seg; x++) {
    positions.push((x / seg - 0.5) * w, 0, (z / seg - 0.5) * d);
    normals.push(0, 1, 0); uvs.push(x / seg, z / seg);
  }
  for (let z = 0; z < seg; z++) for (let x = 0; x < seg; x++) {
    const a = z * (seg + 1) + x, b = a + seg + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return geo(positions, normals, uvs, indices);
}

export function uvSphere(r = 0.5, seg = 32, rings = 20) {
  const profile = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    profile.push([Math.max(1e-4, Math.sin(t * Math.PI) * r), -Math.cos(t * Math.PI) * r]);
  }
  return lathe(profile, seg);
}

export function icosphere(r = 0.5, sub = 2) {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((v) => { const l = Math.hypot(...v); return [v[0] / l * r, v[1] / l * r, v[2] / l * r]; });
  let faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let s = 0; s < sub; s++) {
    const cache = new Map();
    const mid = (a, b) => {
      const key = a < b ? a * 100000 + b : b * 100000 + a;
      if (cache.has(key)) return cache.get(key);
      const va = verts[a], vb = verts[b];
      const m = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2];
      const l = Math.hypot(...m) || 1;
      verts.push([m[0] / l * r, m[1] / l * r, m[2] / l * r]);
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
    uvs.push(0.5 + Math.atan2(v[2], v[0]) / (Math.PI * 2), 0.5 - Math.asin(v[1] / l) / Math.PI);
  }
  for (const f of faces) indices.push(...f);
  return geo(positions, normals, uvs, indices);
}

export function cylinder(r = 0.5, h = 1, seg = 24, top = true) {
  return lathe([[r, -h / 2], [r, h / 2]], seg, top);
}

export function cone(r = 0.5, h = 1, seg = 24) {
  return lathe([[r, -h / 2], [0.001, h / 2]], seg, true);
}

export function torus(R = 0.5, r = 0.2, seg = 32, tube = 16) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= seg; i++) {
    const u = (i / seg) * Math.PI * 2;
    for (let j = 0; j <= tube; j++) {
      const v = (j / tube) * Math.PI * 2;
      const cx = Math.cos(u) * R, cz = Math.sin(u) * R;
      const x = (R + r * Math.cos(v)) * Math.cos(u);
      const y = r * Math.sin(v);
      const z = (R + r * Math.cos(v)) * Math.sin(u);
      positions.push(x, y, z);
      normals.push(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u));
      uvs.push(i / seg, j / tube);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
    const a = i * (tube + 1) + j, b = a + tube + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return geo(positions, normals, uvs, indices);
}

export function torusKnot(R = 0.5, r = 0.15, seg = 128, tube = 16, p = 2, q = 3) {
  const positions = [], normals = [], uvs = [], indices = [];
  const curve = (t) => {
    const phi = t * Math.PI * 2;
    const x = (R + 0.35 * Math.cos(q * phi)) * Math.cos(p * phi);
    const y = 0.35 * Math.sin(q * phi);
    const z = (R + 0.35 * Math.cos(q * phi)) * Math.sin(p * phi);
    return [x, y, z];
  };
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = curve(t), c2 = curve(t + 0.001);
    let tx = c2[0] - c[0], ty = c2[1] - c[1], tz = c2[2] - c[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let nx = -tz, ny = 0, nz = tx;             // arbitrary perpendicular
    let nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    for (let j = 0; j <= tube; j++) {
      const a = (j / tube) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(c[0] + (nx * ca + bx * sa) * r, c[1] + (ny * ca + by * sa) * r, c[2] + (nz * ca + bz * sa) * r);
      normals.push(nx * ca + bx * sa, ny * ca + by * sa, nz * ca + bz * sa);
      uvs.push(i / seg, j / tube);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
    const a = i * (tube + 1) + j, b = a + tube + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return geo(positions, normals, uvs, indices);
}

export function capsule(r = 0.35, h = 1, seg = 24, capRings = 6) {
  const profile = [];
  for (let i = 0; i <= capRings; i++) {
    const a = -Math.PI / 2 + (i / capRings) * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * r), -h / 2 + Math.sin(a) * r]);
  }
  for (let i = 0; i <= capRings; i++) {
    const a = (i / capRings) * (Math.PI / 2);
    profile.push([Math.max(1e-4, Math.cos(a) * r), h / 2 + Math.sin(a) * r]);
  }
  return lathe(profile, seg);
}

export const GENERATORS = {
  Cube: () => cube(1, 1, 1), Box: () => cube(1, 1, 1),
  Plane: () => plane(1, 1, 1), Sphere: () => uvSphere(0.5, 32, 20),
  Icosphere: () => icosphere(0.5, 2), Cylinder: () => cylinder(0.5, 1, 24),
  Cone: () => cone(0.5, 1, 24), Torus: () => torus(0.5, 0.18, 32, 16),
  TorusKnot: () => torusKnot(0.42, 0.13, 128, 16), Capsule: () => capsule(0.3, 0.7, 24, 6),
};

/** Vertex-clustering decimation: snap vertices to a grid, average clusters,
 *  rebuild the index buffer. This is the mesh-clustering half of Nanite. */
export function decimate(g, segments = 24) {
  const [lo, hi] = g.aabb;
  const sx = Math.max(hi[0] - lo[0], 1e-5), sy = Math.max(hi[1] - lo[1], 1e-5), sz = Math.max(hi[2] - lo[2], 1e-5);
  const cell = Math.max(sx, sy, sz) / segments;
  const map = new Map();
  const positions = [], normals = [], uvs = [];
  const skinned = hasSkin(g);
  const skinIndices = [], skinWeights = [];
  const remap = new Int32Array(g.positions.length / 3).fill(-1);
  const P = g.positions, N = g.normals, U = g.uvs;
  for (let i = 0; i < P.length; i += 3) {
    const key = `${Math.floor((P[i] - lo[0]) / cell)},${Math.floor((P[i + 1] - lo[1]) / cell)},${Math.floor((P[i + 2] - lo[2]) / cell)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = positions.length / 3;
      map.set(key, id);
      positions.push(P[i], P[i + 1], P[i + 2]);
      normals.push(N[i], N[i + 1], N[i + 2]);
      uvs.push(U[(i / 3) * 2], U[(i / 3) * 2 + 1]);
      if (skinned) {
        // Cluster keeps its first member's influences — LODs stay skinned.
        const so = (i / 3) * 4;
        for (let k = 0; k < 4; k++) { skinIndices.push(g.skinIndices[so + k]); skinWeights.push(g.skinWeights[so + k]); }
      }
    } else {
      const j = id * 3;
      positions[j] = (positions[j] + P[i]) * 0.5;
      positions[j + 1] = (positions[j + 1] + P[i + 1]) * 0.5;
      positions[j + 2] = (positions[j + 2] + P[i + 2]) * 0.5;
      normals[j] += N[i]; normals[j + 1] += N[i + 1]; normals[j + 2] += N[i + 2];
    }
    remap[i / 3] = id;
  }
  // renormalize averaged normals
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  const indices = [];
  for (let i = 0; i < g.indices.length; i += 3) {
    const a = remap[g.indices[i]], b = remap[g.indices[i + 1]], c = remap[g.indices[i + 2]];
    if (a === b || b === c || a === c) continue;
    indices.push(a, b, c);
  }
  if (indices.length < 12) return null;
  return geo(positions, normals, uvs, indices, skinned ? { skinIndices, skinWeights } : null);
}

/** Build a chain of decimated LODs for continuous distance-based selection. */
export function buildLods(g, levels = 4) {
  if (g.lods) return g.lods;
  const segs = [64, 32, 16, 8, 4].slice(0, levels);
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const d = decimate(g, segs[i]);
    if (!d) break;
    out.push(d);
    if (d.indices.length <= g.indices.length * 0.06) break;
  }
  g.lods = out;
  return out;
}

/** Pick a LOD index for a world-space bounding sphere. 0 = highest detail. */
export function pickLod(geoData, worldRadius, distance, maxScreenRatio = 0.28) {
  const lods = geoData.lods;
  if (!lods || !lods.length) return null;
  // projected radius ≈ radius / (distance * tan(fov/2)); approximate with a fixed lens factor
  const proj = worldRadius / Math.max(distance, 0.001) / 0.9;
  if (proj > maxScreenRatio) return null;             // close: full detail
  const t = Math.min(1, proj / maxScreenRatio);
  const idx = Math.min(lods.length - 1, Math.floor((1 - t) * lods.length));
  return lods[idx];
}

export function mergeGeos(list) {
  let vCount = 0, iCount = 0;
  for (const g of list) { vCount += g.positions.length / 3; iCount += g.indices.length; }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  const anySkin = list.some(hasSkin);
  const skinIndices = anySkin ? new Uint16Array(vCount * 4) : null;
  const skinWeights = anySkin ? new Float32Array(vCount * 4) : null;
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.positions, vo * 3); nor.set(g.normals, vo * 3); uv.set(g.uvs, vo * 2);
    if (anySkin && hasSkin(g)) {
      const need = (g.positions.length / 3) * 4;
      skinIndices.set(g.skinIndices.subarray ? g.skinIndices.subarray(0, need) : g.skinIndices.slice(0, need), vo * 4);
      skinWeights.set(g.skinWeights.subarray ? g.skinWeights.subarray(0, need) : g.skinWeights.slice(0, need), vo * 4);
    } // unskinned parts keep zero weights -> identity in the shader
    for (let i = 0; i < g.indices.length; i++) idx[io + i] = g.indices[i] + vo;
    vo += g.positions.length / 3; io += g.indices.length;
  }
  return geo(pos, nor, uv, idx, anySkin ? { skinIndices, skinWeights } : null);
}

export function transformGeo(g, m) {
  const p = new Float32Array(g.positions.length);
  const n = new Float32Array(g.normals.length);
  const nm = M4();
  m4.transpose(nm, m4.invert(M4(), m));
  for (let i = 0; i < g.positions.length; i += 3) {
    const pt = m4.transformPoint(m, [g.positions[i], g.positions[i + 1], g.positions[i + 2]]);
    p[i] = pt[0]; p[i + 1] = pt[1]; p[i + 2] = pt[2];
    const nn = m4.transformDir(nm, [g.normals[i], g.normals[i + 1], g.normals[i + 2]]);
    const l = Math.hypot(...nn) || 1;
    n[i] = nn[0] / l; n[i + 1] = nn[1] / l; n[i + 2] = nn[2] / l;
  }
  // Skin attributes carry over verbatim (bind-pose change is the caller's call).
  return geo(p, n, g.uvs, g.indices, hasSkin(g) ? { skinIndices: g.skinIndices, skinWeights: g.skinWeights } : null);
}

export function edgesFromIndices(indices) {
  const set = new Set();
  const out = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const push = (x, y) => { const k = x < y ? x * 100000 + y : y * 100000 + x; if (!set.has(k)) { set.add(k); out.push(x, y); } };
    push(a, b); push(b, c); push(c, a);
  }
  return new Uint32Array(out);
}
