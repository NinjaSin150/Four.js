// Four.js — Unreal-style cinematic defaults.
// One call gives a scene the "not flat or plastic" look: ACES tone mapping with
// a filmic exposure, soft PCF shadows, warm sky + sun + hemisphere bounce,
// height fog and bloom. Beginners get a good-looking first frame instantly;
// pros override any individual piece afterwards.

const finite = (v, d) => (Number.isFinite(v) ? v : d);

const LOOKS = {
  day: {
    sky: { top: [0.14, 0.24, 0.42], bottom: [0.66, 0.76, 0.86], sun: [1, 0.95, 0.85], sunIntensity: 2.1, stars: 0 },
    fog: { density: 0.0038, color: [0.62, 0.72, 0.84], height: 0.14 },
    background: [0.55, 0.65, 0.78],
    sunColor: [1.0, 0.96, 0.88], sunIntensity: 1.25,
    hemi: [[0.55, 0.68, 0.9], [0.32, 0.28, 0.24], 0.55],
    ambient: [[0.42, 0.46, 0.55], 0.22],
    exposure: 1.04,
  },
  goldenHour: {
    sky: { top: [0.10, 0.10, 0.26], bottom: [0.92, 0.48, 0.22], sun: [1, 0.72, 0.42], sunIntensity: 2.6, stars: 0.12 },
    fog: { density: 0.0052, color: [0.78, 0.42, 0.24], height: 0.18 },
    background: [0.72, 0.38, 0.20],
    sunColor: [1.0, 0.72, 0.45], sunIntensity: 1.45,
    hemi: [[0.65, 0.45, 0.4], [0.3, 0.2, 0.18], 0.5],
    ambient: [[0.5, 0.35, 0.3], 0.24],
    exposure: 1.08,
  },
  night: {
    sky: { top: [0.004, 0.005, 0.02], bottom: [0.02, 0.04, 0.09], sun: [0.6, 0.7, 1], sunIntensity: 0.5, stars: 0.8 },
    fog: { density: 0.006, color: [0.02, 0.03, 0.07], height: 0.2 },
    background: [0.01, 0.015, 0.035],
    sunColor: [0.55, 0.65, 1.0], sunIntensity: 0.5,
    hemi: [[0.18, 0.24, 0.42], [0.05, 0.06, 0.1], 0.4],
    ambient: [[0.16, 0.2, 0.34], 0.22],
    exposure: 1.12,
  },
};

/**
 * cinematicDefaults(app, opts) — apply the full "looks good instantly" stack.
 * @param app anything with `.scene` plus optional engine flags (exposure, bloom,
 *   shadows, gi, ssao) and `addLight` — the Engine instance or a stub.
 * @param opts.look 'day' | 'goldenHour' | 'night' (default 'goldenHour')
 * @param opts.sunDirection [x,y,z] normalized-ish direction TO the sun.
 * @param opts.exposure overrides the look's exposure.
 * @param opts.shadowSize soft-shadow map size (default 2048).
 * @returns { sun, hemi, ambient, dispose } — handles for later tweaking.
 */
export function cinematicDefaults(app, opts = {}) {
  if (!app || !app.scene) throw new Error('Four.js cinematicDefaults: pass an engine (or any object with a .scene).');
  const look = LOOKS[opts.look] || LOOKS.goldenHour; // unknown look names fall back to the default
  const s = app.scene;
  const merged = {
    sky: { ...look.sky, ...(opts.sky || {}) },
    fog: { ...look.fog, ...(opts.fog || {}) },
    background: opts.background || look.background,
  };
  if ('sky' in s) s.sky = merged.sky;
  if ('fog' in s) s.fog = merged.fog;
  if ('background' in s) s.background = merged.background;

  // Engine-level post/shadow flags — set only what exists (works on stubs in tests).
  if ('exposure' in app) app.exposure = finite(opts.exposure, look.exposure);
  if ('bloom' in app) app.bloom = opts.bloom !== false;
  if ('shadows' in app) app.shadows = opts.shadows !== false;
  if ('gi' in app) app.gi = opts.gi !== false;
  if ('ssao' in app && opts.ssao !== undefined) app.ssao = !!opts.ssao;
  if (opts.shadowSize && app.preset && 'shadowSize' in app.preset) {
    app.preset = { ...app.preset, shadowSize: Math.max(256, opts.shadowSize | 0) };
  }

  const dir = Array.isArray(opts.sunDirection) && opts.sunDirection.length === 3 ? opts.sunDirection : [-0.45, 0.8, 0.35];
  const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const sun = typeof app.addLight === 'function'
    ? app.addLight('sun', { name: 'Cinematic Sun', color: look.sunColor, intensity: look.sunIntensity, direction: [dir[0] / dl, dir[1] / dl, dir[2] / dl], castShadow: true })
    : null;
  const hemi = typeof app.addLight === 'function'
    ? app.addLight('hemisphere', { name: 'Cinematic Bounce', color: look.hemi[0], intensity: look.hemi[2], groundColor: look.hemi[1] })
    : null;
  const ambient = typeof app.addLight === 'function'
    ? app.addLight('ambient', { name: 'Cinematic Fill', color: look.ambient[0], intensity: look.ambient[1] })
    : null;
  if (typeof app.log === 'function') app.log(`Cinematic defaults: ${opts.look || 'goldenHour'} look enabled.`);
  return {
    sun, hemi, ambient,
    dispose() {
      for (const l of [sun, hemi, ambient]) { if (l) app.remove?.(l); }
    },
  };
}

export const CINEMATIC_LOOKS = Object.keys(LOOKS);
