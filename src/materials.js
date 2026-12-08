// Four.js — PBR materials with mistake auto-fixers.
// Every material is a Proxy: `metalness`, `emissiveI`, css colors, negative
// roughness and wrong types are mapped/clamped with a friendly console tip.

import { colorToRGB, num, clamp } from './math.js';

const ALIASES = {
  metalness: 'metallic',
  metalnessMap: 'metallicMap',
  emissiveI: 'emissiveIntensity',
  emissive_intensity: 'emissiveIntensity',
  colorHex: 'color',
  map: 'tex',
  texture: 'tex',
  normalmap: 'normalMap',
  bumpMap: 'normalMap',
  transparent: 'transparent',
  opacity: 'opacity',
  side: 'side',
  flatShading: 'flat',
  unlit: 'unlit',
};

const warned = new Set();
function tip(msg) {
  if (warned.has(msg)) return;
  warned.add(msg);
  console.info(`Four.js Tip: ${msg}`);
}

export class Material {
  constructor(props = {}) {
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
    this.name = props.name || 'Material';
    this._version = 0;
    this.set(props);
  }
  set(props = {}) {
    for (const [key, v] of Object.entries(props)) {
      const k = key in ALIASES && !(key in this) ? ALIASES[key] : key;
      assign(this, k, v);
    }
    this._version++;
    return this;
  }
  clone() { return new Material({ ...this }); }
  dispose() {
    if (this.tex && this.tex.dispose) this.tex.dispose();
    if (this.normalMap && this.normalMap.dispose) this.normalMap.dispose();
    this.tex = null; this.normalMap = null;
  }
}

function assign(target, key, value) {
  switch (key) {
    case 'color':
      target.color = colorToRGB(value, target.color);
      break;
    case 'emissive':
      target.emissive = colorToRGB(value, [0, 0, 0]);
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
      target.transparent = target.opacity < 0.999;
      break;
    case 'normalScale':
      target.normalScale = num(value, target.normalScale, 0, 8);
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
      target[key] = value || null;
      if (key === 'tex') target.texEnabled = !!value;
      break;
    default:
      target[key] = value;
  }
  target._version = (target._version || 0) + 1;
}

const GUARD = {
  get(target, key) {
    if (key in ALIASES && !(key in target)) {
      tip(`Use \`${ALIASES[key]}\` instead of \`${String(key)}\` (auto-mapped).`);
      return target[ALIASES[key]];
    }
    return target[key];
  },
  set(target, key, value) {
    let k = key;
    if (key in ALIASES && !(key in target)) {
      tip(`Use \`${ALIASES[key]}\` instead of \`${String(key)}\` (auto-mapped).`);
      k = ALIASES[key];
    }
    assign(target, k, value);
    return true;
  },
};

export function material(props) {
  if (props && props.__fourMaterial) return props;
  const m = new Material(props);
  const p = new Proxy(m, GUARD);
  p.__fourMaterial = true;
  return p;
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
    this.src = src;
    this.wrap = opts.wrap || 'repeat';
    this.filter = opts.filter || 'linear';
    this.image = null;
    this.ready = false;
    this.version = 0;
    this.onerror = null;
    this._img = null;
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
    } else if (src) {
      this.image = src;
      this.ready = true;
      this.version++;
    }
  }
  dispose() { this._img = null; this.image = null; this.ready = false; }
}

// Premium presets accept either a color (array / 0xRRGGBB / '#rrggbb') or an
// options object: MAT.neon([1, 0.2, 0.7]), MAT.armor({ color: 0x1a2233 }),
// MAT.gold({ roughness: 0.3 }). Existing MAT.neon({ emissive }) still works.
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
  standard: (o = {}) => material({ color: [0.8, 0.8, 0.82], metallic: 0, roughness: 0.55, ...o }),
  metal: (o = {}) => material({ color: [0.9, 0.9, 0.95], metallic: 1, roughness: 0.18, ...o }),
  plastic: (o = {}) => material({ color: [0.2, 0.35, 0.8], metallic: 0, roughness: 0.32, ...o }),
  glass: (o = {}) => material({ color: [0.6, 0.8, 1], metallic: 0, roughness: 0.05, opacity: 0.35, ...o }),
  floor: (o = {}) => material({ color: [0.035, 0.04, 0.05], metallic: 0.35, roughness: 0.16, ...o }),
  sand: (o = {}) => material({ color: [0.78, 0.65, 0.42], roughness: 0.95, ...o }),
  rock: (o = {}) => material({ color: [0.32, 0.33, 0.36], roughness: 0.85, ...o }),

  // --- premium / cinematic presets (v2) ---
  /** Dark blued-steel plate: near-black, hard specular edge, reads expensive
   *  under cyan/magenta rim light instead of flat grey. */
  armor: (arg) => material({
    color: [0.055, 0.07, 0.105], metallic: 0.92, roughness: 0.3, ...presetOpts(arg),
  }),
  /** Gunmetal underlayer for joints / undersuit between armor plates. */
  carbon: (arg) => material({
    color: [0.018, 0.02, 0.028], metallic: 0.55, roughness: 0.46, ...presetOpts(arg),
  }),
  /** Polished black stone / monolith: mirror-dark, catches one long highlight. */
  obsidian: (arg) => material({
    color: [0.012, 0.014, 0.022], metallic: 0.72, roughness: 0.11, ...presetOpts(arg),
  }),
  /** Brushed championship gold — warm counterpoint to cold neon. */
  gold: (arg) => material({
    color: [1.0, 0.66, 0.24], metallic: 1, roughness: 0.24, ...presetOpts(arg),
  }),
  /** Bright chrome for blades, trim rings and hero accents. */
  chrome: (arg) => material({
    color: [0.92, 0.96, 1.0], metallic: 1, roughness: 0.07, ...presetOpts(arg),
  }),
  /** Emissive neon tube/trim. MAT.neon(color) or MAT.neon({ emissive, ... }). */
  neon: (arg) => {
    const o = presetOpts(arg, 'emissive');
    const emissive = o.emissive ?? [0.1, 0.9, 1];
    return material({
      color: tintOf(emissive, 0.08), emissive, emissiveIntensity: 3.6,
      metallic: 0.1, roughness: 0.22, ...o,
    });
  },
  // --- general creative presets: props, architecture, products, nature ---
  wood: (arg) => material({ color: [0.42, 0.26, 0.13], metallic: 0, roughness: 0.72, ...presetOpts(arg) }),
  marble: (arg) => material({ color: [0.88, 0.89, 0.92], metallic: 0.05, roughness: 0.16, ...presetOpts(arg) }),
  ceramic: (arg) => material({ color: [0.92, 0.94, 0.96], metallic: 0, roughness: 0.22, ...presetOpts(arg) }),
  rubber: (arg) => material({ color: [0.03, 0.03, 0.035], metallic: 0, roughness: 0.92, ...presetOpts(arg) }),
  leather: (arg) => material({ color: [0.3, 0.16, 0.09], metallic: 0, roughness: 0.58, ...presetOpts(arg) }),
  copper: (arg) => material({ color: [0.95, 0.45, 0.28], metallic: 1, roughness: 0.28, ...presetOpts(arg) }),
  water: (arg) => material({
    color: [0.015, 0.16, 0.26], metallic: 0.25, roughness: 0.05, opacity: 0.82, ...presetOpts(arg),
  }),
  foliage: (arg) => material({ color: [0.08, 0.42, 0.16], metallic: 0, roughness: 0.8, ...presetOpts(arg) }),
  /** Dark visor glass with a faint self-glow — helmets, cockpits, visors. */
  visor: (arg) => {
    const o = presetOpts(arg, 'emissive');
    const emissive = o.emissive ?? [0.1, 0.85, 1];
    return material({
      color: [0.01, 0.02, 0.035], metallic: 0.9, roughness: 0.06,
      emissive, emissiveIntensity: 1.6, ...o,
    });
  },
};
