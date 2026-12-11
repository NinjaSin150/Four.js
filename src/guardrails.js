// Four.js — guardrails. A Proxy around the public namespace and around every
// material catches Three.js-isms and typos, maps them, and prints a friendly tip.

const ALIASES = {
  MeshStandardMaterial: 'Material',
  MeshPhysicalMaterial: 'Material',
  MeshBasicMaterial: 'Material',
  MeshLambertMaterial: 'Material',
  MeshPhongMaterial: 'Material',
  BoxGeometry: 'BoxGeometry',
  CubeGeometry: 'BoxGeometry',
  SphereGeometry: 'SphereGeometry',
  PlaneGeometry: 'PlaneGeometry',
  CylinderGeometry: 'CylinderGeometry',
  ConeGeometry: 'ConeGeometry',
  TorusGeometry: 'TorusGeometry',
  TorusKnotGeometry: 'TorusKnotGeometry',
  IcosahedronGeometry: 'IcosphereGeometry',
  PerspectiveCamera: 'PerspectiveCamera',
  OrthographicCamera: 'OrthographicCamera',
  WebGLRenderer: 'Renderer',
  PointLight: 'PointLight',
  DirectionalLight: 'DirectionalLight',
  AmbientLight: 'AmbientLight',
  SpotLight: 'SpotLight',
  HemisphereLight: 'HemisphereLight',
  Group: 'Group',
  Mesh: 'Mesh',
  Vector3: 'Vector3',
  Color: 'Color',
  Fog: 'Fog',
  Clock: 'Clock',
  AnimationMixer: 'Animator',
  // v1.3.0 migration aliases
  importScene: 'importThreeScene',
  loadThree: 'importThreeScene',
  importGLTF: 'importThreeScene',
  createShim: 'createThreeShim',
  threeShim: 'createThreeShim',
  useWebGPU: 'WebGPURenderer',
  webgpu: 'WebGPURenderer',
};

const warned = new WeakSet();
function tip(msg) {
  if (typeof console === 'undefined') return;
  console.info(`Four.js Tip: ${msg}`);
}

function closest(key, keys) {
  let best = null, bestD = Infinity;
  const k = String(key).toLowerCase();
  for (const c of keys) {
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
      if (key in target) return target[key];
      if (key in ALIASES && ALIASES[key] in target) {
        tip(`\`${key}\` is a Three.js name — Four.js maps it to \`${ALIASES[key]}\` automatically.`);
        return target[ALIASES[key]];
      }
      const near = closest(key, Object.keys(target).concat(Object.keys(ALIASES)));
      if (near) {
        tip(`Unknown export \`${String(key)}\` — did you mean \`${near}\`?`);
        const mapped = near in ALIASES ? ALIASES[near] : near;
        return target[mapped];
      }
      tip(`Unknown export \`${String(key)}\`. See https://github.com/fourjs/four.js for the API list.`);
      return undefined;
    },
    has(target, key) { return key in target || key in ALIASES; },
  });
}

/** Wrap an Entity so `entity.material.metalness` and friends auto-map. */
export function guardEntity(entity) {
  return new Proxy(entity, {
    get(t, k) {
      if (k === 'material') return t.mesh?.material || null;
      if (k in t) return t[k];
      if (k === 'metalness' || k === 'metallic') return t.mesh?.material?.metallic;
      if (k === 'emissiveIntensity' || k === 'emissiveI') return t.mesh?.material?.emissiveIntensity;
      return undefined;
    },
    set(t, k, v) {
      if (k === 'material') { if (t.mesh) t.mesh.material = v; return true; }
      if (k === 'metalness') { if (t.mesh?.material) t.mesh.material.metallic = v; return true; }
      if (k === 'emissiveI') { if (t.mesh?.material) t.mesh.material.emissiveIntensity = v; return true; }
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
    // Silent backward-compatible alias for early adopters.
    window.VoltForge = FOUR;
  } catch { /* non-writable global: ignore */ }
}
