// Four.js — PBR materials with mistake auto-fixers.
// Every material is a Proxy: `metalness`, `emissiveI`, css colors, negative
// roughness and wrong types are mapped/clamped with a friendly console tip.
//
// Principled-style API (clean-room, parameter names inspired by the familiar
// Principled BSDF vocabulary — no third-party shader code): material() and
// principled() accept baseColor, metallic, roughness, specular (IOR level),
// ior, transmission, emission / emissionStrength, alpha, normalScale,
// clearcoat (+clearcoatRoughness), sheen (+sheenRoughness, sheenColor) and
// subsurface (+subsurfaceColor), plus Blender display names ("Base Color",
// "Coat Weight", "Transmission Weight", ...). All fields are plain
// numbers / strings / [r,g,b] arrays so an editor can bind sliders directly.
//
// Procedural surfaces: material({ procedural: { type: 'noise' | 'voronoi' |
// 'ramp' | 'checker' | 'brick', scale, strength, detail, seed, contrast,
// colors: [colorA, colorB] } }) — evaluated in the fragment shader, no
// texture download. noise/voronoi/ramp are world-space (seamless, scale =
// features per world unit); checker/brick are UV-space (scale = repeats
// across UV 0..1).

import { colorToRGB, num, clamp } from './math.js';

// Key lookup is normalized (lowercase, spaces/underscores stripped) so
// `baseColor`, `base_color` and "Base Color" all land on the same field.
const KEYMAP = {
  // core / legacy aliases
  metalness: 'metallic',
  metalnessmap: 'metallicMap',
  metallicmap: 'metallicMap',
  roughnessmap: 'roughnessMap',
  metallicroughnessmap: 'metallicRoughnessMap',
  metalroughmap: 'metallicRoughnessMap',
  emissivemap: 'emissiveMap',
  emissionmap: 'emissiveMap',
  occlusionmap: 'occlusionMap',
  aomap: 'occlusionMap',
  aomapintensity: 'occlusionStrength',
  occlusionstrength: 'occlusionStrength',
  emissivei: 'emissiveIntensity',
  emissiveintensity: 'emissiveIntensity',
  colorhex: 'color',
  map: 'tex',
  texture: 'tex',
  normalmap: 'normalMap',
  bumpmap: 'normalMap',
  flatshading: 'flat',
  // Principled-style names
  basecolor: 'color',
  alpha: 'opacity',
  emission: 'emissive',
  emissioncolor: 'emissive',
  emissionstrength: 'emissiveIntensity',
  emissionintensity: 'emissiveIntensity',
  specular: 'specular',
  specularlevel: 'specular',
  speculariorlevel: 'specular',
  specularintensity: 'specular',
  ior: 'ior',
  transmission: 'transmission',
  transmissionweight: 'transmission',
  coat: 'clearcoat',
  coatweight: 'clearcoat',
  clearcoat: 'clearcoat',
  coatroughness: 'clearcoatRoughness',
  clearcoatroughness: 'clearcoatRoughness',
  sheen: 'sheen',
  sheenweight: 'sheen',
  sheenroughness: 'sheenRoughness',
  sheencolor: 'sheenColor',
  subsurface: 'subsurface',
  subsurfaceweight: 'subsurface',
  subsurfacecolor: 'subsurfaceColor',
  subsurfaceradius: 'subsurfaceRadius',
  anisotropy: 'anisotropy',
  anisotropic: 'anisotropy',
  normalscale: 'normalScale',
  normalstrength: 'normalScale',
  procedural: 'procedural',
  proc: 'procedural',
};

function canonicalKey(key) {
  if (typeof key !== 'string') return key;
  const norm = key.toLowerCase().replace(/[\s_-]+/g, '');
  // hasOwn: 'constructor' must not resolve through the prototype.
  return Object.hasOwn(KEYMAP, norm) ? KEYMAP[norm] : key;
}

const warned = new Set();
function tip(msg) {
  if (warned.has(msg)) return;
  if (warned.size >= 256) warned.clear(); // bounded retention
  warned.add(msg);
  console.info(`Four.js Tip: ${msg}`);
}

/** Procedural pattern type -> shader uniform int (renderer contract). */
export const PROC_TYPES = { none: 0, noise: 1, voronoi: 2, ramp: 3, checker: 4, brick: 5 };

/**
 * Normalize a procedural spec into a plain, editor-bindable object (or null).
 * Accepts 'noise', { type, scale, strength, detail, seed, contrast,
 * colors: [a, b] } or { ..., colorA, colorB }. When no colors are given they
 * are derived from `baseColor` (dark/light variants) at assignment time.
 */
export function normalizeProcedural(spec, baseColor = [0.8, 0.8, 0.82]) {
  if (!spec) return null;
  const o = typeof spec === 'string' ? { type: spec } : spec;
  if (typeof o !== 'object') return null;
  const type = (typeof o.type === 'string' ? o.type : 'noise').toLowerCase();
  // hasOwn: 'constructor'/'__proto__' are not procedural types.
  if (!Object.hasOwn(PROC_TYPES, type) || type === 'none') {
    tip(`Unknown procedural type "${type}" — use noise, voronoi, ramp, checker or brick.`);
    return null;
  }
  const base = colorToRGB(baseColor, [0.8, 0.8, 0.82]);
  const colors = Array.isArray(o.colors) ? o.colors : null;
  const colorA = colorToRGB(o.colorA ?? colors?.[0], base.map((c) => c * 0.55));
  const colorB = colorToRGB(o.colorB ?? colors?.[1], base.map((c) => clamp(c * 1.3, 0, 1)));
  return {
    type,
    scale: num(o.scale, type === 'checker' || type === 'brick' ? 8 : 2.5, 0.01, 512),
    strength: num(o.strength, 1, 0, 1),
    detail: num(o.detail, 3, 1, 5),
    seed: num(o.seed, 0, -1000, 1000),
    contrast: num(o.contrast, 1, 0.1, 4),
    // Extra shader controls (uProcFlat/uProcWave/uProcHorizon): flat
    // shading, animated water normals, ground-plane horizon haze.
    flat: num(o.flat, 0, 0, 1),
    wave: num(o.wave, 0, 0, 2),
    horizon: num(o.horizon, 0, 0, 1),
    colorA,
    colorB,
    colors: [colorA, colorB],
  };
}

/**
 * True when a material uses extended Principled/procedural features beyond
 * the base color/metallic/roughness/emissive set. The renderer uses this to
 * keep such materials out of the instanced batch pass (which only forwards
 * the base set) and to forward the extended uniforms.
 */
export function materialUsesExtended(mat) {
  if (!mat) return false;
  // num() so NaN fields on plain-object materials read as defaults
  // instead of silently comparing false everywhere.
  return !!mat.procedural
    || num(mat.clearcoat, 0) > 0.001
    || num(mat.sheen, 0) > 0.001
    || num(mat.subsurface, 0) > 0.001
    || num(mat.transmission, 0) > 0.001
    || num(mat.anisotropy, 0) > 0.001
    || Math.abs(num(mat.specular, 0.5) - 0.5) > 0.001
    || Math.abs(num(mat.ior, 1.5) - 1.5) > 0.001
    || num(mat.opacity, 1) < 0.999;
}

const asProps = (props) => (props && typeof props === 'object' && !Array.isArray(props) ? props : {});

export class Material {
  constructor(props = {}) {
    props = asProps(props);
    this.color = [0.8, 0.8, 0.82];
    this.metallic = 0.0;
    this.roughness = 0.55;
    this.emissive = [0, 0, 0];
    this.emissiveIntensity = 1;
    this.opacity = 1;
    this.transparent = false;
    this.flat = false;
    this.unlit = false;
    this.side = 'front';
    this.tex = null;
    this.normalMap = null;
    this.normalScale = 1;
    this.texEnabled = false;
    this.metallicRoughnessMap = null;
    this.metallicMap = null;
    this.roughnessMap = null;
    this.emissiveMap = null;
    this.occlusionMap = null;
    this.occlusionStrength = 1;
    // Principled-style extended fields (defaults = legacy look exactly).
    this.specular = 0.5;          // specular IOR level, 0..1 (0.5 -> F0 0.04)
    this.ior = 1.5;               // index of refraction, 1..2.5
    this.transmission = 0;        // glass-like see-through weight, 0..1
    this.clearcoat = 0;           // glossy coat weight, 0..1
    this.clearcoatRoughness = 0.03;
    this.sheen = 0;               // cloth/velvet grazing fuzz, 0..1
    this.sheenRoughness = 0.5;
    this.sheenColor = [1, 1, 1];
    this.subsurface = 0;          // wrap-diffuse / translucency weight, 0..1
    this.subsurfaceColor = [1, 0.35, 0.2];
    this.subsurfaceRadius = 1;    // editor-facing scale hint, 0..10
    this.anisotropy = 0;          // brushed-highlight stretch, 0..1
    this.procedural = null;       // normalized procedural spec or null
    this.name = props.name != null ? String(props.name) : 'Material';
    this._version = 0;
    this.set(props);
  }
  set(props = {}) {
    props = asProps(props);
    // Apply color first so a procedural spec without explicit colors derives
    // its ramp from the intended base color regardless of key order.
    const entries = Object.entries(props);
    entries.sort(([a], [b]) => (canonicalKey(a) === 'color' ? -1 : 0) - (canonicalKey(b) === 'color' ? -1 : 0));
    for (const [key, v] of entries) assign(this, canonicalKey(key), v);
    this._version++;
    return this;
  }
  clone() {
    // Spread + set() re-normalizes arrays/procedural, so clones never share
    // mutable color or procedural objects with the original.
    return material({ ...this });
  }
  dispose() {
    if (this.tex && this.tex.dispose) this.tex.dispose();
    if (this.normalMap && this.normalMap.dispose) this.normalMap.dispose();
    if (this.metallicRoughnessMap && this.metallicRoughnessMap.dispose) this.metallicRoughnessMap.dispose();
    if (this.metallicMap && this.metallicMap.dispose) this.metallicMap.dispose();
    if (this.roughnessMap && this.roughnessMap.dispose) this.roughnessMap.dispose();
    if (this.emissiveMap && this.emissiveMap.dispose) this.emissiveMap.dispose();
    if (this.occlusionMap && this.occlusionMap.dispose) this.occlusionMap.dispose();
    this.tex = null; this.normalMap = null;
    this.metallicRoughnessMap = null; this.metallicMap = null; this.roughnessMap = null;
    this.emissiveMap = null; this.occlusionMap = null;
  }
}

function assign(target, key, value) {
  // Never write through prototype-chain keys (would replace the
  // material's prototype / pollute Object.prototype).
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
  switch (key) {
    case 'color':
      target.color = colorToRGB(value, target.color);
      break;
    case 'emissive':
      target.emissive = colorToRGB(value, [0, 0, 0]);
      break;
    case 'sheenColor':
      target.sheenColor = colorToRGB(value, target.sheenColor);
      break;
    case 'subsurfaceColor':
      target.subsurfaceColor = colorToRGB(value, target.subsurfaceColor);
      break;
    case 'metallic':
      target.metallic = num(value, target.metallic, 0, 1);
      break;
    case 'roughness':
      target.roughness = num(value, target.roughness, 0.02, 1);
      break;
    case 'emissiveIntensity':
      target.emissiveIntensity = num(value, target.emissiveIntensity, 0, 64);
      break;
    case 'opacity':
      target.opacity = num(value, target.opacity, 0, 1);
      target.transparent = target.opacity < 0.999 || target.transmission > 0.02;
      break;
    case 'normalScale':
      target.normalScale = num(value, target.normalScale, 0, 8);
      break;
    case 'occlusionStrength':
      target.occlusionStrength = num(value, target.occlusionStrength, 0, 1);
      break;
    case 'specular':
      target.specular = num(value, target.specular, 0, 1);
      break;
    case 'ior':
      target.ior = num(value, target.ior, 1, 2.5);
      break;
    case 'transmission':
      target.transmission = num(value, target.transmission, 0, 1);
      // Recompute both ways: dialing transmission back to 0 must clear
      // the transparent flag it set (mirrors the opacity case).
      target.transparent = target.transmission > 0.02 || target.opacity < 0.999;
      break;
    case 'clearcoat':
      target.clearcoat = num(value, target.clearcoat, 0, 1);
      break;
    case 'clearcoatRoughness':
      target.clearcoatRoughness = num(value, target.clearcoatRoughness, 0.02, 1);
      break;
    case 'sheen':
      target.sheen = num(value, target.sheen, 0, 1);
      break;
    case 'sheenRoughness':
      target.sheenRoughness = num(value, target.sheenRoughness, 0.02, 1);
      break;
    case 'subsurface':
      target.subsurface = num(value, target.subsurface, 0, 1);
      break;
    case 'subsurfaceRadius':
      target.subsurfaceRadius = num(value, target.subsurfaceRadius, 0, 10);
      break;
    case 'anisotropy':
      target.anisotropy = num(value, target.anisotropy, 0, 1);
      break;
    case 'procedural':
      target.procedural = normalizeProcedural(value, target.color);
      break;
    case 'name':
      target.name = typeof value === 'string' ? value.slice(0, 200) : 'Material';
      break;
    case 'side':
      target.side = value === 2 || value === 'double' || value === 'both' ? 'double' : 'front';
      break;
    case 'flat':
    case 'unlit':
    case 'transparent':
      target[key] = !!value;
      break;
    case 'tex':
    case 'normalMap':
    case 'metallicRoughnessMap':
    case 'metallicMap':
    case 'roughnessMap':
    case 'emissiveMap':
    case 'occlusionMap':
      target[key] = value || null;
      if (key === 'tex') target.texEnabled = !!value;
      break;
    default:
      // Never shadow methods / prototype machinery via a loaded spec.
      if (!['set', 'clone', 'dispose', '__proto__', 'constructor', 'prototype'].includes(key)) {
        target[key] = value;
      }
  }
  target._version = (target._version || 0) + 1;
}

const GUARD = {
  get(target, key) {
    if (typeof key === 'string' && !(key in target)) {
      const k = canonicalKey(key);
      if (k !== key && k in target) {
        tip(`Use \`${k}\` instead of \`${key}\` (auto-mapped).`);
        return target[k];
      }
    }
    return target[key];
  },
  set(target, key, value) {
    let k = key;
    if (typeof key === 'string' && !(key in target)) {
      const c = canonicalKey(key);
      if (c !== key) {
        tip(`Use \`${c}\` instead of \`${key}\` (auto-mapped).`);
        k = c;
      }
    }
    assign(target, k, value);
    return true;
  },
};

export function material(props) {
  // instanceof guard: a spread clone {...mat} carries __fourMaterial but is a
  // plain object and must be re-wrapped, not returned as-is.
  if (props && props.__fourMaterial && props instanceof Material) return props;
  const m = new Material(props);
  const p = new Proxy(m, GUARD);
  p.__fourMaterial = true;
  return p;
}

/**
 * Principled-style material helper. Same forgiving mapping as material(),
 * named for the familiar parameter vocabulary:
 *   principled({ baseColor: '#c33', metallic: 0.1, roughness: 0.4,
 *                clearcoat: 0.6, sheen: 0.3, emission: [1,0.4,0.1],
 *                emissionStrength: 2, procedural: { type: 'noise' } })
 */
export function principled(props = {}) {
  return material(props);
}

/** Procedural checker texture used when a texture URL is missing or broken. */
export function fallbackTexture(kind = 'missing') {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!c) return null;
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#e91e8c';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) & 1) ctx.fillRect(x * 8, y * 8, 8, 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'missing' ? 'NO TEX' : 'FOUR.JS', 32, 36);
  return c;
}

/** Texture object. Loads an image lazily; falls back to a checker on error. */
export class Texture {
  constructor(src, opts = {}) {
    opts = asProps(opts);
    this.src = src;
    this.wrap = opts.wrap || 'repeat';
    this.filter = opts.filter || 'linear';
    this.image = null;
    this.pixels = null;
    this.ready = false;
    this.version = 0;
    this.onerror = null;
    this._img = null;
    this.colorSpace = opts.colorSpace || opts.encoding || 'srgb';
    if (typeof src === 'string' && typeof Image !== 'undefined') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { this.image = img; this.ready = true; this.version++; };
      img.onerror = () => {
        console.warn(`Four.js: texture failed to load (${src}) — using clean placeholder.`);
        this.image = fallbackTexture('missing');
        this.ready = true;
        this.version++;
        if (this.onerror) this.onerror();
      };
      img.src = src;
      this._img = img;
    } else if (src && src.data && src.width && src.height) {
      this.pixels = { width: src.width, height: src.height, data: src.data };
      this.image = { width: src.width, height: src.height, data: src.data };
      this.ready = true;
      this.version++;
    } else if (src) {
      this.image = src;
      this.ready = true;
      this.version++;
    }
  }
  /** Build a texture from raw RGBA pixels. */
  static fromPixels(width, height, data, opts = {}) {
    return new Texture({ width, height, data }, opts);
  }
  dispose() { this._img = null; this.image = null; this.pixels = null; this.ready = false; }
}

// Premium presets accept either a color (array / 0xRRGGBB / '#rrggbb') or an
// options object: MAT.neon([1, 0.2, 0.7]), MAT.armor({ color: 0x1a2233 }),
// MAT.gold({ roughness: 0.3 }). Existing MAT.neon({ emissive }) still works.
// Presets are built through principled(), so overrides may use Principled
// names too: MAT.ceramic({ baseColor: '#f2e8dc', clearcoat: 0.8 }).
function presetOpts(arg, colorKey = 'color') {
  if (arg == null) return {};
  if (Array.isArray(arg) || typeof arg === 'number' || typeof arg === 'string') return { [colorKey]: arg };
  return arg;
}
function tintOf(color, scale) {
  const c = colorToRGB(color, [0.1, 0.9, 1]);
  return [c[0] * scale, c[1] * scale, c[2] * scale];
}

export const MAT = {
  standard: (o = {}) => principled({ color: [0.8, 0.8, 0.82], metallic: 0, roughness: 0.55, ...presetOpts(o) }),
  metal: (o = {}) => principled({ color: [0.9, 0.9, 0.95], metallic: 1, roughness: 0.18, ...presetOpts(o) }),
  /** Matte plastic: soft sheen, almost no coat — toy / product-shell look. */
  plastic: (o = {}) => principled({
    color: [0.2, 0.35, 0.8], metallic: 0, roughness: 0.42,
    clearcoat: 0.18, clearcoatRoughness: 0.35, sheen: 0.12, ...presetOpts(o),
  }),
  mattePlastic: (o = {}) => principled({
    color: [0.55, 0.57, 0.6], metallic: 0, roughness: 0.62,
    specular: 0.35, sheen: 0.2, sheenRoughness: 0.7, ...presetOpts(o),
  }),
  /** Glass-ish: transmission + IOR fresnel over a faint tint. */
  glass: (o = {}) => principled({
    color: [0.75, 0.88, 1], metallic: 0, roughness: 0.05,
    transmission: 0.9, ior: 1.5, opacity: 0.75, specular: 0.6, ...presetOpts(o),
  }),
  ice: (o = {}) => principled({
    color: [0.65, 0.82, 0.95], metallic: 0, roughness: 0.28,
    transmission: 0.55, ior: 1.31, opacity: 0.85, subsurface: 0.4,
    subsurfaceColor: [0.45, 0.7, 1],
    procedural: { type: 'voronoi', scale: 3, strength: 0.35, detail: 2,
      colors: [[0.5, 0.72, 0.9], [0.85, 0.94, 1]] },
    ...presetOpts(o),
  }),
  floor: (o = {}) => principled({ color: [0.035, 0.04, 0.05], metallic: 0.35, roughness: 0.16, clearcoat: 0.4, clearcoatRoughness: 0.12, ...presetOpts(o) }),
  sand: (o = {}) => principled({
    color: [0.72, 0.58, 0.38], roughness: 0.95, sheen: 0.15,
    procedural: { type: 'noise', scale: 14, strength: 0.4, detail: 4,
      colors: [[0.56, 0.43, 0.26], [0.82, 0.68, 0.46]] },
    ...presetOpts(o),
  }),
  rock: (o = {}) => principled({
    color: [0.32, 0.33, 0.36], roughness: 0.85,
    procedural: { type: 'voronoi', scale: 2.2, strength: 0.5, detail: 3, flat: 1,
      colors: [[0.15, 0.16, 0.19], [0.47, 0.48, 0.52]] },
    ...presetOpts(o),
  }),

  // --- premium / cinematic presets (v2) ---
  /** Dark blued-steel plate: near-black, hard specular edge, reads expensive
   *  under cyan/magenta rim light instead of flat grey. */
  armor: (arg) => principled({
    color: [0.055, 0.07, 0.105], metallic: 0.92, roughness: 0.3,
    clearcoat: 0.35, clearcoatRoughness: 0.22, ...presetOpts(arg),
  }),
  /** Gunmetal underlayer for joints / undersuit between armor plates. */
  carbon: (arg) => principled({
    color: [0.018, 0.02, 0.028], metallic: 0.55, roughness: 0.46, ...presetOpts(arg),
  }),
  /** Polished black stone / monolith: mirror-dark, catches one long highlight. */
  obsidian: (arg) => principled({
    color: [0.012, 0.014, 0.022], metallic: 0.72, roughness: 0.11,
    clearcoat: 0.5, clearcoatRoughness: 0.06, ...presetOpts(arg),
  }),
  /** Brushed championship gold — warm counterpoint to cold neon. */
  gold: (arg) => principled({
    color: [1.0, 0.66, 0.24], metallic: 1, roughness: 0.24, anisotropy: 0.35, ...presetOpts(arg),
  }),
  /** Bright chrome for blades, trim rings and hero accents. */
  chrome: (arg) => principled({
    color: [0.92, 0.96, 1.0], metallic: 1, roughness: 0.07, ...presetOpts(arg),
  }),
  /** Brushed metal: anisotropic highlight stretch + fine procedural grain. */
  brushedMetal: (arg) => principled({
    color: [0.72, 0.74, 0.78], metallic: 1, roughness: 0.38, anisotropy: 0.85,
    procedural: { type: 'noise', scale: 48, strength: 0.16, detail: 2, contrast: 1.4,
      colors: [[0.6, 0.62, 0.66], [0.84, 0.86, 0.9]] },
    ...presetOpts(arg),
  }),
  /** Emissive neon tube/trim. MAT.neon(color) or MAT.neon({ emissive, ... }). */
  neon: (arg) => {
    const o = presetOpts(arg, 'emissive');
    const emissive = o.emissive ?? o.emission ?? [0.1, 0.9, 1];
    return principled({
      color: tintOf(emissive, 0.08), emissive, emissiveIntensity: 2.8,
      metallic: 0.1, roughness: 0.22, clearcoat: 0.45, clearcoatRoughness: 0.1, ...o,
    });
  },
  // --- general creative presets: props, architecture, products, nature ---
  wood: (arg) => principled({
    color: [0.42, 0.26, 0.13], metallic: 0, roughness: 0.72, sheen: 0.1,
    procedural: { type: 'ramp', scale: 1.6, strength: 0.38, detail: 4, contrast: 1.25,
      colors: [[0.3, 0.17, 0.08], [0.55, 0.36, 0.19]] },
    ...presetOpts(arg),
  }),
  marble: (arg) => principled({
    color: [0.88, 0.89, 0.92], metallic: 0.05, roughness: 0.16,
    clearcoat: 0.55, clearcoatRoughness: 0.08,
    procedural: { type: 'ramp', scale: 1.1, strength: 0.5, detail: 5, contrast: 1.7,
      colors: [[0.62, 0.66, 0.74], [0.94, 0.95, 0.97]] },
    ...presetOpts(arg),
  }),
  /** Glazed ceramic: clearcoat over a soft body — sinks, vases, tiles. */
  ceramic: (arg) => principled({
    color: [0.92, 0.94, 0.96], metallic: 0, roughness: 0.34,
    specular: 0.6, clearcoat: 0.75, clearcoatRoughness: 0.1, ...presetOpts(arg),
  }),
  rubber: (arg) => principled({
    color: [0.03, 0.03, 0.035], metallic: 0, roughness: 0.92,
    specular: 0.3, sheen: 0.12, sheenRoughness: 0.8, ...presetOpts(arg),
  }),
  leather: (arg) => principled({
    color: [0.3, 0.16, 0.09], metallic: 0, roughness: 0.58,
    clearcoat: 0.16, clearcoatRoughness: 0.4, sheen: 0.28, sheenRoughness: 0.6,
    sheenColor: [0.9, 0.7, 0.55],
    procedural: { type: 'voronoi', scale: 26, strength: 0.22, detail: 2,
      colors: [[0.24, 0.12, 0.07], [0.38, 0.21, 0.12]] },
    ...presetOpts(arg),
  }),
  copper: (arg) => principled({ color: [0.95, 0.45, 0.28], metallic: 1, roughness: 0.28, anisotropy: 0.25, ...presetOpts(arg) }),
  water: (arg) => principled({
    color: [0.008, 0.11, 0.19], metallic: 0.05, roughness: 0.06, opacity: 0.86,
    transmission: 0.45, ior: 1.33, clearcoat: 0.7, clearcoatRoughness: 0.05,
    procedural: { type: 'noise', scale: 0.4, strength: 0.45, detail: 3, wave: 0.9, horizon: 0.3,
      colors: [[0.001, 0.035, 0.09], [0.008, 0.15, 0.22]] },
    ...presetOpts(arg),
  }),
  /** Foliage: subsurface backlight so leaves glow against the sun + sheen. */
  foliage: (arg) => principled({
    color: [0.055, 0.33, 0.12], metallic: 0, roughness: 0.8,
    subsurface: 0.45, subsurfaceColor: [0.35, 0.85, 0.25],
    sheen: 0.3, sheenRoughness: 0.65, sheenColor: [0.6, 1, 0.6], ...presetOpts(arg),
  }),
  /** Skin-ish: warm subsurface wrap, soft specular, faint sheen. */
  skin: (arg) => principled({
    color: [0.72, 0.5, 0.4], metallic: 0, roughness: 0.55, specular: 0.45,
    subsurface: 0.65, subsurfaceColor: [0.95, 0.38, 0.26], subsurfaceRadius: 1.2,
    sheen: 0.15, sheenRoughness: 0.7, sheenColor: [1, 0.8, 0.7], ...presetOpts(arg),
  }),
  /** Velvet / cloth: strong tinted sheen, dead diffuse. */
  velvet: (arg) => principled({
    color: [0.28, 0.04, 0.1], metallic: 0, roughness: 0.9, specular: 0.25,
    sheen: 1, sheenRoughness: 0.45, sheenColor: [1, 0.45, 0.55], ...presetOpts(arg),
  }),
  /** Wax / candle / jade-ish: deep subsurface, glossy coat. */
  wax: (arg) => principled({
    color: [0.92, 0.85, 0.72], metallic: 0, roughness: 0.42,
    subsurface: 0.85, subsurfaceColor: [1, 0.62, 0.35], subsurfaceRadius: 2,
    clearcoat: 0.3, clearcoatRoughness: 0.25, ...presetOpts(arg),
  }),
  /** Dark visor glass with a faint self-glow — helmets, cockpits, visors. */
  visor: (arg) => {
    const o = presetOpts(arg, 'emissive');
    const emissive = o.emissive ?? o.emission ?? [0.1, 0.85, 1];
    return principled({
      color: [0.01, 0.02, 0.035], metallic: 0.9, roughness: 0.06,
      clearcoat: 0.8, clearcoatRoughness: 0.05,
      emissive, emissiveIntensity: 1.6, ...o,
    });
  },
};
