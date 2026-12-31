// Four.js — image-based lighting helpers.
// Builds a cosine-weighted irradiance map, a roughness-prefiltered specular
// chain, and a split-sum BRDF LUT from an equirectangular environment.
// All math is original; the split-sum layout matches the usual real-time
// convention (NdotV, roughness) -> (scale, bias).

const PI = Math.PI;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

export function equirectUV(dir) {
  const x = dir[0], y = dir[1], z = dir[2];
  const len = Math.hypot(x, y, z) || 1;
  const nx = x / len, ny = y / len, nz = z / len;
  return [
    Math.atan2(nz, nx) * 0.15915494309189535 + 0.5,
    Math.asin(clamp(ny, -1, 1)) * 0.3183098861837907 + 0.5,
  ];
}

export function directionFromUV(u, v) {
  const phi = (u - 0.5) * PI * 2;
  const theta = (v - 0.5) * PI;
  const cy = Math.sin(theta);
  return [Math.cos(theta) * Math.cos(phi), cy, Math.cos(theta) * Math.sin(phi)];
}

function sampleEquirect(src, u, v) {
  const w = src.width, h = src.height, data = src.data;
  let x = u * w - 0.5;
  let y = (1 - v) * h - 0.5; // match UNPACK_FLIP_Y used at upload
  x = ((x % w) + w) % w;
  y = clamp(y, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = (x0 + 1) % w, y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0, ty = y - y0;
  const idx = (xx, yy) => (yy * w + xx) * 4;
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const a = data[idx(x0, y0) + c] / 255;
    const b = data[idx(x1, y0) + c] / 255;
    const d = data[idx(x0, y1) + c] / 255;
    const e = data[idx(x1, y1) + c] / 255;
    out[c] = (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
  }
  return out;
}

export function downsampleEquirect(src, maxW = 256) {
  const w = src.width, h = src.height;
  if (w <= maxW) return src;
  const dw = maxW, dh = Math.max(1, Math.round(h * (maxW / w)));
  const data = new Uint8Array(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const u = (x + 0.5) / dw, v = (y + 0.5) / dh;
      const c = sampleEquirect(src, u, 1 - v);
      const i = (y * dw + x) * 4;
      data[i] = Math.round(c[0] * 255);
      data[i + 1] = Math.round(c[1] * 255);
      data[i + 2] = Math.round(c[2] * 255);
      data[i + 3] = 255;
    }
  }
  return { width: dw, height: dh, data };
}

function orthonormalBasis(n) {
  const up = Math.abs(n[1]) < 0.999 ? [0, 1, 0] : [1, 0, 0];
  let tx = up[1] * n[2] - up[2] * n[1];
  let ty = up[2] * n[0] - up[0] * n[2];
  let tz = up[0] * n[1] - up[1] * n[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = n[1] * tz - n[2] * ty;
  const by = n[2] * tx - n[0] * tz;
  const bz = n[0] * ty - n[1] * tx;
  return [[tx, ty, tz], [bx, by, bz]];
}

function hammersley(i, n) {
  let bits = i >>> 0;
  bits = ((bits << 16) | (bits >>> 16)) >>> 0;
  bits = (((bits & 0x55555555) << 1) | ((bits & 0xaaaaaaaa) >>> 1)) >>> 0;
  bits = (((bits & 0x33333333) << 2) | ((bits & 0xcccccccc) >>> 2)) >>> 0;
  bits = (((bits & 0x0f0f0f0f) << 4) | ((bits & 0xf0f0f0f0) >>> 4)) >>> 0;
  bits = (((bits & 0x00ff00ff) << 8) | ((bits & 0xff00ff00) >>> 8)) >>> 0;
  return [i / n, bits * 2.3283064365386963e-10];
}

function importanceGGX(xi, roughness, n) {
  const a = Math.max(roughness * roughness, 0.001);
  const phi = 2 * PI * xi[0];
  const cosT = Math.sqrt((1 - xi[1]) / (1 + (a * a - 1) * xi[1]));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const hx = Math.cos(phi) * sinT, hy = Math.sin(phi) * sinT, hz = cosT;
  const [t, b] = orthonormalBasis(n);
  return [
    t[0] * hx + b[0] * hy + n[0] * hz,
    t[1] * hx + b[1] * hy + n[1] * hz,
    t[2] * hx + b[2] * hy + n[2] * hz,
  ];
}

/** Cosine-weighted irradiance, returned as linear RGB floats 0..1+. */
export function buildIrradiance(src, outW = 32, outH = 16, samples = 24) {
  const env = downsampleEquirect(src, 128);
  const data = new Float32Array(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const n = directionFromUV((x + 0.5) / outW, 1 - (y + 0.5) / outH);
      const [t, b] = orthonormalBasis(n);
      let r = 0, g = 0, bl = 0, wsum = 0;
      for (let i = 0; i < samples; i++) {
        const xi = hammersley(i, samples);
        const phi = 2 * PI * xi[0];
        const cosT = Math.sqrt(1 - xi[1]);
        const sinT = Math.sqrt(xi[1]);
        const lx = Math.cos(phi) * sinT, ly = Math.sin(phi) * sinT, lz = cosT;
        const dir = [
          t[0] * lx + b[0] * ly + n[0] * lz,
          t[1] * lx + b[1] * ly + n[1] * lz,
          t[2] * lx + b[2] * ly + n[2] * lz,
        ];
        const uv = equirectUV(dir);
        const c = sampleEquirect(env, uv[0], uv[1]);
        r += c[0]; g += c[1]; bl += c[2]; wsum += 1;
      }
      const i = (y * outW + x) * 4;
      data[i] = r / wsum; data[i + 1] = g / wsum; data[i + 2] = bl / wsum; data[i + 3] = 1;
    }
  }
  return { width: outW, height: outH, data, float: true };
}

function prefilterLevel(env, width, height, roughness, samples) {
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const n = directionFromUV((x + 0.5) / width, 1 - (y + 0.5) / height);
      let r = 0, g = 0, b = 0, wsum = 0;
      if (roughness < 0.04) {
        const uv = equirectUV(n);
        const c = sampleEquirect(env, uv[0], uv[1]);
        r = c[0]; g = c[1]; b = c[2]; wsum = 1;
      } else {
        for (let i = 0; i < samples; i++) {
          const h = importanceGGX(hammersley(i, samples), roughness, n);
          const ndoth = Math.max(0, n[0] * h[0] + n[1] * h[1] + n[2] * h[2]);
          const l = [
            2 * ndoth * h[0] - n[0],
            2 * ndoth * h[1] - n[1],
            2 * ndoth * h[2] - n[2],
          ];
          const ndotl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2];
          if (ndotl <= 0) continue;
          const uv = equirectUV(l);
          const c = sampleEquirect(env, uv[0], uv[1]);
          r += c[0] * ndotl; g += c[1] * ndotl; b += c[2] * ndotl; wsum += ndotl;
        }
      }
      const i = (y * width + x) * 4;
      const inv = wsum > 0 ? 1 / wsum : 0;
      data[i] = r * inv; data[i + 1] = g * inv; data[i + 2] = b * inv; data[i + 3] = 1;
    }
  }
  return { width, height, data, float: true };
}

/** Roughness mip chain. Level 0 is the (downsampled) environment. */
export function buildPrefilter(src, maxSize = 128, samples = 16) {
  const env = downsampleEquirect(src, maxSize);
  const levels = [];
  let w = env.width, h = env.height;
  const maxLod = Math.max(1, Math.floor(Math.log2(Math.max(w, h))));
  for (let lod = 0; lod <= maxLod; lod++) {
    const roughness = lod / maxLod;
    if (lod === 0) {
      const data = new Float32Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        data[i * 4] = env.data[i * 4] / 255;
        data[i * 4 + 1] = env.data[i * 4 + 1] / 255;
        data[i * 4 + 2] = env.data[i * 4 + 2] / 255;
        data[i * 4 + 3] = 1;
      }
      levels.push({ width: w, height: h, data, float: true });
    } else {
      levels.push(prefilterLevel(env, w, h, roughness, samples));
    }
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
  }
  return levels;
}

function geometrySchlickGGX(ndotv, roughness) {
  const k = (roughness * roughness) / 2;
  return ndotv / (ndotv * (1 - k) + k);
}

/** Split-sum BRDF LUT, RG = (scale, bias), 8-bit. */
export function buildBrdfLut(size = 128, samples = 32) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const roughness = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const ndotv = Math.max((x + 0.5) / size, 0.001);
      const v = [Math.sqrt(1 - ndotv * ndotv), 0, ndotv];
      const n = [0, 0, 1];
      let a = 0, b = 0;
      for (let i = 0; i < samples; i++) {
        const h = importanceGGX(hammersley(i, samples), roughness, n);
        const vdoth = Math.max(0, v[0] * h[0] + v[1] * h[1] + v[2] * h[2]);
        const l = [2 * vdoth * h[0] - v[0], 2 * vdoth * h[1] - v[1], 2 * vdoth * h[2] - v[2]];
        const ndotl = Math.max(l[2], 0);
        const ndoth = Math.max(h[2], 0);
        if (ndotl <= 0) continue;
        const g = geometrySchlickGGX(ndotv, roughness) * geometrySchlickGGX(ndotl, roughness);
        const gvis = (g * vdoth) / Math.max(ndoth * ndotv, 1e-5);
        const fc = Math.pow(1 - vdoth, 5);
        a += (1 - fc) * gvis;
        b += fc * gvis;
      }
      const i = (y * size + x) * 4;
      data[i] = Math.round(clamp(a / samples, 0, 1) * 255);
      data[i + 1] = Math.round(clamp(b / samples, 0, 1) * 255);
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

/** Practical split scheme distances from camera near to shadowFar. */
export function cascadeSplits(near, far, count, lambda = 0.65) {
  const n = Math.max(0.05, near);
  const f = Math.max(n + 0.1, far);
  const c = Math.max(1, Math.min(4, count | 0));
  const splits = [];
  for (let i = 1; i <= c; i++) {
    const p = i / c;
    const log = n * Math.pow(f / n, p);
    const uni = n + (f - n) * p;
    splits.push(lambda * log + (1 - lambda) * uni);
  }
  return splits;
}

export function floatToRGBA16(level) {
  // Pack linear floats into 8-bit for upload; values above 1 clamp.
  const data = new Uint8Array(level.width * level.height * 4);
  for (let i = 0; i < level.width * level.height; i++) {
    data[i * 4] = Math.round(clamp(level.data[i * 4], 0, 1) * 255);
    data[i * 4 + 1] = Math.round(clamp(level.data[i * 4 + 1], 0, 1) * 255);
    data[i * 4 + 2] = Math.round(clamp(level.data[i * 4 + 2], 0, 1) * 255);
    data[i * 4 + 3] = 255;
  }
  return { width: level.width, height: level.height, data };
}
