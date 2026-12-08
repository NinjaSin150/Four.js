// Four.js — guardrails. A Proxy around the public namespace and around every
// material catches Three.js-isms and typos, maps them, and prints a friendly
// tip (once per name, never in a hot loop).

const ALIASES = {
  MeshStandardMaterial: 'Material',
  MeshPhysicalMaterial: 'Material',
  MeshBasicMaterial: 'Material',
  MeshLambertMaterial: 'Material',
  MeshPhongMaterial: 'Material',
  CubeGeometry: 'BoxGeometry',
  IcosahedronGeometry: 'IcosphereGeometry',
  WebGLRenderer: 'Renderer',
  AnimationMixer: 'Animator',
  Skeleton: 'Rig',
  SkinnedMesh: 'Mesh',
  // Newer Four.js APIs: singular/plural and Blender/Three-flavoured names
  // resolve to whichever spelling the namespace actually exports.
  Modifier: 'Modifiers',
  Modifiers: 'Modifier',
  Collection: 'Collections',
  Collections: 'Collection',
  Constraint: 'Constraints',
  ProceduralTexture: 'Procedural',
  ProceduralMaterial: 'Procedural',
  PrincipledBSDF: 'principled',
  // Lowercase spellings people type from memory of the docs.
  modifiers: 'Modifiers',
  procedural: 'Procedural',
  collections: 'Collections',
  constraints: 'Constraints',
};

// Usage tips for concept names. Shown when the name (or its alias target)
// is first touched, so the new APIs are discoverable from the console.
const TIPS = {
  Modifiers: 'Modifiers are non-destructive: attach a stack (e.g. bevel / array / mirror) and it re-applies when the source geometry changes — bake only when you need raw geometry.',
  Modifier: 'Modifiers are non-destructive: attach a stack (e.g. bevel / array / mirror) and it re-applies when the source geometry changes — bake only when you need raw geometry.',
  Procedural: 'Procedural builds textures/materials from parameters (noise, checker, gradient…) — no image files needed, and they regenerate at any resolution.',
  principled: 'principled is the PBR material preset: set color, metallic and roughness (0..1); add emissive/emissiveIntensity for glow. `metalness` is auto-mapped to `metallic`.',
  Collections: 'Collections group entities under one name with shared visibility: scene collections show/hide every member at once; deleting a collection never deletes its members.',
  Collection: 'Collections group entities under one name with shared visibility: scene collections show/hide every member at once; deleting a collection never deletes its members.',
  Constraints: 'Constraints (copyLocation, limitRotation, dampedTrack, lookAt…) are non-destructive and evaluated in world space — removing one restores the base pose.',
  Constraint: 'Constraints (copyLocation, limitRotation, dampedTrack, lookAt…) are non-destructive and evaluated in world space — removing one restores the base pose.',
};

// Property probes that must stay silent and undefined: promise assimilation,
// inspection, serialization. Mapping these to a "close" export breaks await.
const SILENT = new Set(['then', 'catch', 'finally', 'toJSON', 'inspect', '$$typeof', '__esModule', 'default']);

const warned = new Set();
function tip(msg) {
  if (typeof console === 'undefined' || warned.has(msg)) return;
  if (warned.size > 128) warned.clear(); // hostile key spam must not grow this forever
  warned.add(msg);
  console.info(`Four.js Tip: ${msg}`);
}
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const showKey = (k) => { const s = String(k); return s.length > 64 ? `${s.slice(0, 64)}…` : s; };

function closest(key, keys) {
  let best = null, bestD = Infinity;
  const k = String(key).toLowerCase();
  if (k.length > 64) return null; // edit distance on a huge key is a CPU DoS
  for (const c of keys) {
    if (Math.abs(c.length - k.length) > 3) continue;
    const d = levenshtein(k, c.toLowerCase());
    if (d < bestD) { bestD = d; best = c; }
  }
  return bestD <= 3 ? best : null;
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function guardNamespace(ns) {
  return new Proxy(ns, {
    get(target, key) {
      if (typeof key === 'symbol') return target[key];
      // Own exports only: inherited Object.prototype members (constructor,
      // __proto__, toString…) are not Four.js API and must not leak through.
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
      if (own(target, key)) {
        if (own(TIPS, key)) tip(TIPS[key]);
        return target[key];
      }
      if (SILENT.has(key)) return undefined;
      // principled may live on MAT rather than the top-level namespace.
      if ((key === 'principled' || key === 'PrincipledBSDF') && typeof target.MAT?.principled === 'function') {
        tip(TIPS.principled);
        return target.MAT.principled;
      }
      if (own(ALIASES, key) && own(target, ALIASES[key])) {
        const mapped = ALIASES[key];
        tip((own(TIPS, key) ? TIPS[key] : null) || (own(TIPS, mapped) ? TIPS[mapped] : null) ||
          `\`${key}\` is a Three.js name — Four.js maps it to \`${mapped}\` automatically.`);
        return target[mapped];
      }
      if (own(TIPS, key)) { // known concept, not exported in this build
        tip(`${TIPS[key]} (Not present in this build's namespace — check the version.)`);
        return undefined;
      }
      const near = closest(key, Object.keys(target).concat(Object.keys(ALIASES)));
      if (near) {
        tip(`Unknown export \`${showKey(key)}\` — did you mean \`${near}\`?`);
        const mapped = own(target, near) ? near : ALIASES[near];
        return target[mapped];
      }
      tip(`Unknown export \`${showKey(key)}\`. See https://github.com/NinjaSin150/Four.js for the API list.`);
      return undefined;
    },
    has(target, key) { return own(target, key) || own(ALIASES, key); },
    // Namespace is read-only: writes/deletes never reach the target, so
    // __proto__ assignment cannot swap its prototype and exports cannot
    // be overwritten or deleted through the guard.
    set() { return true; },
    deleteProperty() { return true; },
    defineProperty() { return true; },
  });
}

// Entity-level shortcuts onto the material, Three.js spellings included.
const ENTITY_MAT = {
  metalness: 'metallic', metallic: 'metallic', roughness: 'roughness',
  emissiveIntensity: 'emissiveIntensity', emissiveI: 'emissiveIntensity',
  color: 'color', emissive: 'emissive', opacity: 'opacity',
};

/** Wrap an Entity so `entity.material.metalness` and friends auto-map. */
export function guardEntity(entity) {
  if (!entity || typeof entity !== 'object') return entity;
  return new Proxy(entity, {
    get(t, k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return undefined;
      if (k === 'material') return t.mesh?.material || null;
      if (k in t) return t[k];
      if (typeof k === 'string' && own(ENTITY_MAT, k)) return t.mesh?.material?.[ENTITY_MAT[k]];
      if (k === 'addConstraint' || k === 'addModifier') {
        tip(k === 'addConstraint'
          ? 'Constraints live on the scene: add { type, target, … } to scene.constraints (copyLocation, dampedTrack, lookAt…).'
          : 'Modifiers are a non-destructive stack on the entity/geometry — attach the stack and it re-applies when the source changes.');
        return undefined;
      }
      return undefined;
    },
    set(t, k, v) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return true; // never mutate prototypes
      if (k === 'material') { if (t.mesh) t.mesh.material = v; return true; }
      if (typeof k === 'string' && own(ENTITY_MAT, k) && !(k in t)) {
        if (t.mesh?.material) t.mesh.material[ENTITY_MAT[k]] = v;
        return true;
      }
      t[k] = v;
      return true;
    },
  });
}

export function installGlobals(FOUR) {
  if (typeof window === 'undefined') return;
  try {
    window.FOUR = FOUR;
    window.Four = FOUR;
  } catch { /* non-writable global: ignore */ }
}
