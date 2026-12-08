// Four.js — showcase scenes for a general creative 3D engine:
// Low Poly Island, Sci-Fi Arena, Neon District, Asteroid Belt, the Atelier
// (modifiers + procedural scatter garden), and the flagship Fight Arena
// (skeletal rigging + animation showcase).
// Each is a real scene graph you can edit at runtime; every demo is lit and
// dressed to the same cinematic bar — no cheap/generic placeholders.
// Staging rule for all six: one motivated key light, one contrasting rim,
// a horizon color the fog agrees with, and a foreground/midground/background
// read from the default camera. Nothing is lit flat from behind the camera.

import { material, MAT } from './materials.js';
import { GENERATORS, icosphere, uvSphere, cube, plane, cylinder, cone, torus, torusKnot, capsule } from './geometry.js';

export const DEMOS = ['island', 'arena', 'neon', 'asteroids', 'atelier', 'fight'];

export function buildDemo(engine, name) {
  if (engine._demoHookOff) { engine._demoHookOff(); engine._demoHookOff = null; }
  engine._demoToken = (engine._demoToken || 0) + 1; // cancels async demo loads
  if (typeof engine.clear === 'function') engine.clear();
  else { engine.scene.clear(); engine.world.clear(); }
  engine.scene.nameCounters = {};
  const s = engine.scene;
  s.particleSystems = [engine.particles];
  switch (name) {
    case 'arena': return arena(engine);
    case 'neon': return neon(engine);
    case 'asteroids': return asteroids(engine);
    case 'atelier':
      // The atelier leans on optional modifier/procedural modules; if its
      // staging ever throws, the gallery must still open — fall back clean.
      try { return atelier(engine); } catch (err) {
        console.warn('Four.js: atelier demo failed, falling back to island.', err?.message || err);
        if (engine._demoHookOff) { engine._demoHookOff(); engine._demoHookOff = null; }
        if (typeof engine.clear === 'function') engine.clear();
        else { engine.scene.clear(); engine.world.clear(); }
        engine.scene.nameCounters = {};
        engine.scene.particleSystems = [engine.particles];
        return island(engine);
      }
    case 'fight': return fight(engine);
    case 'island':
    default: return island(engine);
  }
}

function spawn(engine, geo, mat, pos, opts = {}) {
  return engine.spawn({ geo, material: mat, position: pos, ...opts });
}
/** Register a per-demo frame hook; buildDemo removes it on the next switch. */
function onDemoFrame(engine, fn) {
  engine._demoHookOff = engine.onFrame(fn);
}
const yawQuat = (yaw) => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
const tiltX = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
/** Deterministic pseudo-random so showcase layouts never roll a bad seed. */
function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Principled-BSDF extras (clearcoat, sheen, transmission, anisotropy, …)
 * layered onto a MAT preset — but only fields this build's material()
 * actually retains. Feature-detected by round-tripping a probe material,
 * so the same staging lights up richer shading when the material system
 * grows those fields and stays inert (never broken) until then.
 */
const _principledCache = new Map();
function principled(mat, extra) {
  for (const [key, value] of Object.entries(extra)) {
    if (!_principledCache.has(key)) {
      let kept = false;
      try {
        const probe = material({ [key]: value })[key];
        // numbers must round-trip exactly; colors/procedural specs are
        // normalized into fresh objects, so non-null retention is the test
        kept = typeof value === 'number' ? probe === value : probe != null;
      } catch { kept = false; }
      _principledCache.set(key, kept);
    }
    if (_principledCache.get(key)) { try { mat[key] = value; } catch { /* read-only field */ } }
  }
  return mat;
}

// ------------------------------------------------------------------- island
function island(engine) {
  const s = engine.scene;
  const rand = rng(1234);
  // Golden hour: warm key raking in from back-left (long shadows toward
  // camera, sun disc in frame), cool sky fill so shadow sides stay blue,
  // peach horizon that the fog and sea both agree with.
  s.sky = { top: [0.0, 0.025, 0.2], bottom: [0.65, 0.25, 0.08], sun: [1, 0.72, 0.45], sunIntensity: 3.2, stars: 0 };
  s.fog = { density: 0.0035, color: [0.36, 0.23, 0.2] };
  s.background = [0.3, 0.36, 0.5];
  engine.addLight('sun', { color: [1, 0.78, 0.52], intensity: 3.1, direction: [-0.58, 0.55, -0.38] });
  engine.addLight('hemisphere', { color: [0.45, 0.62, 1], intensity: 0.55 });
  engine.addLight('point', { color: [1, 0.62, 0.25], intensity: 3.5, range: 8, position: [-4.2, 1.6, 3.6] }); // hut lantern
  const sand = principled(MAT.sand({ color: [0.76, 0.58, 0.36] }),
    { sheen: 0.35, procedural: { type: 'noise', scale: 5, strength: 0.45, detail: 3, colors: [[0.6, 0.43, 0.25], [0.86, 0.7, 0.46]] } });
  const grass = principled(MAT.foliage({ color: [0.05, 0.28, 0.11], roughness: 0.95 }), { sheen: 0.5, subsurface: 0.25, procedural: { type: 'noise', scale: 2.2, strength: 0.32, detail: 3, colors: [[0.025, 0.16, 0.06], [0.06, 0.32, 0.11]] } });
  const rock = principled(MAT.rock({ color: [0.3, 0.31, 0.36], roughness: 0.8 }), { clearcoat: 0.15 });
  const trunk = material(MAT.wood({ color: [0.34, 0.2, 0.1] }));
  const leaf = principled(MAT.foliage({ color: [0.035, 0.26, 0.11] }), { sheen: 0.6, subsurface: 0.35, procedural: { type: 'noise', scale: 3, strength: 0.3, detail: 3, colors: [[0.025, 0.18, 0.07], [0.07, 0.38, 0.15]] } });
  const leaf2 = principled(MAT.foliage({ color: [0.06, 0.36, 0.14] }), { sheen: 0.6, subsurface: 0.35 });
  const water = principled(MAT.water({ color: [0.002, 0.06, 0.13], roughness: 0.1, metallic: 0, opacity: 0.94 }),
    { clearcoat: 1, clearcoatRoughness: 0.08, transmission: 0.1, ior: 1.33, specular: 0.3, procedural: { type: 'noise', scale: 0.35, strength: 0.4, detail: 3, colors: [[0.001, 0.04, 0.09], [0.01, 0.13, 0.2]] } });
  const cloudMat = material({ color: [0.98, 0.85, 0.75], roughness: 1, emissive: [0.5, 0.28, 0.2], emissiveIntensity: 0.3 });
  // Round island, not a sand square: beach disc, grass heart, foam collar.
  spawn(engine, cylinder(16, 0.55, 64), sand, [0, -0.27, 0]);
  spawn(engine, cylinder(11.6, 0.16, 56), grass, [0, 0.02, 0]);
  const sea = spawn(engine, plane(130, 130, 1), water, [0, -0.35, 0]);
  const foamMat = material({ color: [0.9, 0.92, 0.94], roughness: 0.35, opacity: 0.55, emissive: [0.4, 0.3, 0.24], emissiveIntensity: 0.25 });
  const foam = spawn(engine, torus(15.9, 0.34, 72, 8), foamMat, [0, -0.3, 0], { scale: [1, 0.32, 1] });
  spawn(engine, torus(17.6, 0.2, 72, 8), foamMat, [0, -0.33, 0], { scale: [1, 0.28, 1] }); // second breaker line
  // distant fogged peaks on the horizon
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const h = 5 + rand() * 5;
    spawn(engine, cone(7 + rand() * 5, h, 9), material({ color: [0.13, 0.18, 0.36], roughness: 0.95 }),
      [Math.cos(a) * 48, h / 2 - 0.6, Math.sin(a) * 48]);
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2, r = 20 + rand() * 20;
    const c = spawn(engine, icosphere(1.6 + rand() * 1.6, 2), cloudMat,
      [Math.cos(a) * r, 12 + rand() * 5, Math.sin(a) * r], { scale: [1.9, 0.5, 1] });
    const puff = spawn(engine, icosphere(1.1 + rand(), 2), cloudMat,
      [c.position[0] + 1.6, c.position[1] + 0.35, c.position[2] + 0.4], { scale: [1.5, 0.55, 1] });
    const speed = 0.12 + rand() * 0.2;
    clouds.push({ e: c, x: c.position[0], speed }, { e: puff, x: puff.position[0], speed });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 6 + (i % 3) * 3.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 2.4 + (i % 3) * 0.7;
    spawn(engine, cylinder(0.16, h, 10), trunk, [x, h / 2, z], { rotation: [0.06, 0, 0.1, 0.99] });
    spawn(engine, icosphere(1.15, 2), i % 2 ? leaf : leaf2, [x + 0.25, h + 0.45, z], { scale: [1.18, 0.88, 1.18] });
    spawn(engine, icosphere(0.7, 2), leaf2, [x - 0.55, h + 0.85, z + 0.4], { scale: [1.05, 0.8, 1.05] });
    spawn(engine, icosphere(0.55, 1), rock, [x + 1.6, 0.35, z + 0.9], { scale: [1, 0.7, 1] });
  }
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2, r = 4 + rand() * 14;
    spawn(engine, icosphere(0.28 + rand() * 0.45, 1), rock, [Math.cos(a) * r, 0.25, Math.sin(a) * r], { scale: [1, 0.65, 1] });
  }
  // hut with lantern, crates and a plank dock — a place, not just props
  const hut = material({ color: [0.86, 0.72, 0.5], roughness: 0.85 });
  spawn(engine, cube(2.4, 1.6, 2), hut, [-5, 0.8, 3]);
  spawn(engine, GENERATORS.Cone(), material({ color: [0.55, 0.2, 0.12], roughness: 0.9 }), [-5, 2.1, 3], { scale: [2.4, 1.1, 2.2] });
  spawn(engine, cube(0.55, 0.75, 0.06), MAT.wood({ color: [0.3, 0.17, 0.08] }), [-5, 0.55, 4.03]);
  spawn(engine, cube(0.16, 0.22, 0.16), MAT.neon([1, 0.62, 0.25]), [-4.2, 1.25, 4.05]);
  spawn(engine, cube(0.62, 0.62, 0.62), MAT.wood(), [-3.4, 0.31, 3.9], { rotation: yawQuat(0.4) });
  spawn(engine, cube(0.48, 0.48, 0.48), MAT.wood({ color: [0.5, 0.33, 0.17] }), [-3.35, 0.86, 3.85], { rotation: yawQuat(-0.25) });
  for (let i = 0; i < 6; i++) {
    spawn(engine, cube(1.5, 0.09, 0.62), MAT.wood(), [7.5 + i * 0.66, 0.22, 6.5], { rotation: yawQuat(0.7) });
  }
  for (const [dx, dz] of [[7.2, 5.9], [10.4, 8.4]]) {
    spawn(engine, cylinder(0.09, 1.1, 8), trunk, [dx, 0.1, dz]);
  }
  // stepping-stone path, hut door to dock — leads the eye across the frame
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    spawn(engine, cylinder(0.42 - u * 0.1, 0.09, 9), rock,
      [-3.6 + u * 10.4, 0.12, 4.6 + u * 1.7 + Math.sin(u * 5.2) * 0.35], { rotation: yawQuat(u * 2.4) });
  }
  // distant sailboat silhouette against the sunset — scale + story
  const boat = [];
  const hull = spawn(engine, cube(2.6, 0.5, 0.7), MAT.wood({ color: [0.16, 0.09, 0.05] }), [-21, -0.12, -15], { rotation: yawQuat(0.5) });
  const mast = spawn(engine, cylinder(0.045, 3.4, 6), trunk, [-21, 1.55, -15]);
  const sail = spawn(engine, cone(1.05, 2.9, 4), material({ color: [0.96, 0.9, 0.8], roughness: 0.9, emissive: [0.5, 0.32, 0.2], emissiveIntensity: 0.35 }),
    [-20.55, 1.6, -14.75], { rotation: yawQuat(0.5), scale: [1, 1, 0.16] });
  boat.push(hull, mast, sail);
  const boatBase = boat.map((e) => [...e.position]);
  onDemoFrame(engine, (dt, t) => {
    sea.position = [0, -0.35 + Math.sin(t * 0.55) * 0.045, 0];
    const breathe = 1 + Math.sin(t * 0.55) * 0.012; // foam collar inhales with the swell
    foam.scale = [breathe, 0.32, breathe];
    boat.forEach((e, i) => {
      e.position = [boatBase[i][0] + Math.sin(t * 0.07) * 1.6, boatBase[i][1] + Math.sin(t * 0.8 + i) * 0.07, boatBase[i][2]];
    });
    for (const c of clouds) {
      const x = ((c.x + t * c.speed + 45) % 90) - 45;
      c.e.position = [x, c.e.position[1], c.e.position[2]];
    }
  });
  engine.setCamera({ target: [0, 1.0, 0], dist: 18.5, yaw: 0.8, pitch: 0.23, fov: 50 });
}

// -------------------------------------------------------------------- arena
function arena(engine) {
  const s = engine.scene;
  // Deep indigo void with a violet horizon glow — the neon reads as light
  // sources in a place, not stickers on black. Cool moon-key from upper
  // left; cyan/magenta points do the color work.
  s.sky = { top: [0.004, 0.006, 0.02], bottom: [0.05, 0.016, 0.09], sun: [0.4, 0.75, 1], sunIntensity: 0.5, stars: 0.22 };
  s.fog = { density: 0.006, color: [0.03, 0.012, 0.06] };
  s.background = [0.004, 0.003, 0.012];
  engine.addLight('sun', { color: [0.6, 0.82, 1], intensity: 1.5, direction: [-0.45, 0.85, -0.25] });
  engine.addLight('ambient', { color: [0.25, 0.35, 0.9], intensity: 0.4 });
  const floor = principled(MAT.obsidian({ color: [0.028, 0.034, 0.05], roughness: 0.18 }),
    { clearcoat: 0.8, clearcoatRoughness: 0.12, procedural: { type: 'checker', scale: 24, strength: 0.22, colors: [[0.022, 0.026, 0.04], [0.04, 0.046, 0.066]] } });
  const steel = principled(MAT.armor(), { anisotropy: 0.5 });
  const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.3 });
  const magenta = MAT.neon({ emissive: [1, 0.15, 0.75], emissiveIntensity: 2.3 });
  const gold = principled(MAT.gold(), { anisotropy: 0.65 });
  spawn(engine, plane(38, 38, 4), floor, [0, 0, 0]);
  spawn(engine, plane(17, 17, 1), MAT.obsidian({ roughness: 0.06 }), [0, 0.01, 0]); // glossy inlay
  for (let i = -3; i <= 3; i++) {
    spawn(engine, cube(0.12, 0.03, 15), i % 2 ? cyan : magenta, [i * 2.1, 0.03, 0]);
    spawn(engine, cube(15, 0.03, 0.12), i % 2 ? magenta : cyan, [0, 0.03, i * 2.1]);
  }
  spawn(engine, torus(5.4, 0.05, 72, 8), gold, [0, 0.04, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 15, z = Math.sin(a) * 15;
    spawn(engine, cube(0.95, 6.4, 0.95), steel, [x, 3.2, z], { rotation: yawQuat(-a) });
    spawn(engine, cube(0.06, 5.2, 0.06), i % 2 ? cyan : magenta,
      [Math.cos(a) * 14.45, 3.1, Math.sin(a) * 14.45], { rotation: yawQuat(-a + Math.PI / 2) });
    spawn(engine, torus(0.55, 0.06, 24, 8), i % 2 ? cyan : magenta, [x, 6.45, z]);
    spawn(engine, cube(1.25, 0.24, 1.25), gold, [x, 6.62, z], { rotation: yawQuat(-a) }); // capital
    spawn(engine, cube(1.35, 0.3, 1.35), steel, [x, 0.15, z], { rotation: yawQuat(-a) }); // plinth foot
    if (i % 2 === 0) { // stay inside the renderer's 8 point-light budget
      engine.addLight('point', { color: i % 4 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 30, range: 17, position: [x, 5.2, z] });
    }
  }
  spawn(engine, cylinder(2.1, 0.5, 8), steel, [0, 0.25, 0]);
  spawn(engine, torus(1.7, 0.045, 64, 8), gold, [0, 0.52, 0]);
  const halo = spawn(engine, torus(1.9, 0.08, 56, 12), cyan, [0, 2.5, 0], { rotation: tiltX(Math.PI / 2.25) });
  const knot = spawn(engine, torusKnot(0.8, 0.21, 160, 12), material({ color: [0.9, 0.5, 0.15], metallic: 1, roughness: 0.25, emissive: [1, 0.15, 0.75], emissiveIntensity: 0.35 }), [0, 4.5, 0]);
  // backdrop gate: one huge violet ring on the horizon axis gives the
  // colonnade something to frame; thin gold echo keeps it architectural.
  spawn(engine, torus(11, 0.13, 96, 10), MAT.neon({ emissive: [0.45, 0.3, 1], emissiveIntensity: 1.7 }), [0, 6.4, -17], { rotation: tiltX(Math.PI / 2) });
  spawn(engine, torus(9.7, 0.05, 96, 8), gold, [0, 6.4, -17.15], { rotation: tiltX(Math.PI / 2) });
  const orbiters = [];
  for (let i = 0; i < 3; i++) {
    const e = spawn(engine, uvSphere(0.17, 24, 16), i === 1 ? gold : principled(MAT.chrome(), { anisotropy: 0.4 }), [0, 4.5, 0]);
    orbiters.push({ e, phase: (i / 3) * Math.PI * 2 });
  }
  engine.addLight('point', { color: [1, 0.3, 0.8], intensity: 14, range: 14, position: [0, 4.4, 0] });
  engine.addLight('point', { color: [0.2, 0.85, 1], intensity: 20, range: 12, position: [0, 2.2, 3] });
  onDemoFrame(engine, (dt, t) => {
    knot.rotation = [Math.sin(t * 0.35) * 0.4, Math.sin(t * 0.55) * 0.7, 0, Math.cos(t * 0.45)];
    knot.position = [0, 4.5 + Math.sin(t * 0.9) * 0.14, 0];
    halo.rotation = tiltX(Math.PI / 2.25 + Math.sin(t * 0.4) * 0.12);
    for (const o of orbiters) {
      const a = t * 0.55 + o.phase;
      o.e.position = [Math.cos(a) * 1.95, 4.5 + Math.sin(a * 2) * 0.32, Math.sin(a) * 1.95];
    }
  });
  engine.setCamera({ target: [0, 2.2, 0], dist: 21, yaw: 0.65, pitch: 0.26, fov: 52 });
}

// --------------------------------------------------------------------- neon
function neon(engine) {
  const s = engine.scene;
  // Rainy midnight: magenta city-glow on the horizon, blue-violet moon
  // key, fog thin enough to read the whole street to its vanishing gate.
  s.sky = { top: [0.001, 0.001, 0.006], bottom: [0.045, 0.008, 0.055], sun: [0.8, 0.4, 1], sunIntensity: 0.45, stars: 0.4 };
  s.fog = { density: 0.0032, color: [0.02, 0.006, 0.032] };
  s.background = [0.003, 0.001, 0.008];
  engine.addLight('sun', { color: [0.5, 0.48, 1], intensity: 0.95, direction: [-0.35, 0.8, -0.3] });
  engine.addLight('ambient', { color: [0.55, 0.3, 0.9], intensity: 0.42 });
  const road = principled(MAT.obsidian({ color: [0.014, 0.015, 0.026], roughness: 0.07 }),
    { clearcoat: 1, clearcoatRoughness: 0.06 }); // wet asphalt mirror
  const building = MAT.carbon({ color: [0.055, 0.045, 0.09], roughness: 0.5 });
  const building2 = MAT.obsidian({ color: [0.045, 0.03, 0.07], roughness: 0.38 });
  const winCyan = MAT.neon({ emissive: [0.1, 0.9, 1], emissiveIntensity: 2.2 });
  const winPink = MAT.neon({ emissive: [1, 0.1, 0.6], emissiveIntensity: 2.2 });
  const signGreen = MAT.neon({ emissive: [0.2, 1, 0.45], emissiveIntensity: 2.6 });
  const signGold = MAT.neon({ emissive: [1, 0.72, 0.2], emissiveIntensity: 2.4 });
  spawn(engine, plane(18, 76, 2), road, [0, 0, 0]);
  spawn(engine, plane(3.4, 9, 1), MAT.obsidian({ roughness: 0.03 }), [1.8, 0.012, -6]); // puddle sheen
  spawn(engine, plane(2.6, 7, 1), MAT.obsidian({ roughness: 0.03 }), [-2.2, 0.012, 4]);
  const flicker = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 7;
      const h = 5 + ((i * 37) % 9);
      spawn(engine, cube(4.5, h, 5.5), (i + (side > 0 ? 1 : 0)) % 2 ? building : building2, [side * 8.5, h / 2, z]);
      spawn(engine, cube(4.7, 0.18, 5.7), i % 2 ? winCyan : winPink, [side * 8.5, h + 0.09, z]); // roofline trim
      for (let w = 0; w < 3; w++) {
        for (let v = 0; v < Math.floor(h / 1.8); v++) {
          if ((w + v + i) % 3 === 0) continue;
          // mostly cyan/pink glass, every fifth window warm — lived-in
          const winMat = (w * 3 + v + i) % 5 === 0 ? signGold : (w + v) % 2 ? winCyan : winPink;
          spawn(engine, cube(0.7, 0.8, 0.1), winMat, [side * 6.2, 1.2 + v * 1.8, z - 1.8 + w * 1.8]);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const z = -24 + i * 16;
      const signMat = [winCyan, signGreen, winPink, signGold][i];
      const sign = spawn(engine, torus(0.8, 0.09, 36, 8), signMat, [side * 5.9, 4 + i * 0.4, z], { rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2] });
      if (i === 1) flicker.push(signMat);
      spawn(engine, cube(0.08, 0.08, 2.6), MAT.carbon(), [side * 5.9, 5.6 + i * 0.4, z]); // sign strut
    }
  }
  spawn(engine, cube(0.25, 0.22, 64), winCyan, [2.6, 0.18, 0]);
  spawn(engine, cube(0.25, 0.22, 64), winPink, [-2.6, 0.18, 0]);
  for (let i = 0; i < 11; i++) { // gold lane dashes racing to the vanishing point
    spawn(engine, cube(0.16, 0.03, 1.5), signGold, [0, 0.025, -28 + i * 5.4]);
  }
  // festoon string lights sagging across the street — foreground sparkle,
  // emissive only (point-light budget stays with the street lamps below)
  const bulbMats = [winCyan, winPink, signGold, signGreen];
  for (const z of [-19, -3, 13]) {
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = -6 + u * 12;
      const y = 6.4 - Math.sin(u * Math.PI) * 0.85;
      spawn(engine, icosphere(0.085, 0), bulbMats[(i + (z > 0 ? 1 : 0)) % 4], [x, y, z]);
    }
  }
  // vanishing-point gate: the street ends in light, not in fog
  spawn(engine, torus(4.6, 0.1, 72, 10), MAT.neon({ emissive: [0.5, 0.3, 1], emissiveIntensity: 2.0 }), [0, 4.4, -35], { rotation: tiltX(Math.PI / 2) });
  spawn(engine, torus(3.7, 0.045, 72, 8), winCyan, [0, 4.4, -35.2], { rotation: tiltX(Math.PI / 2) });
  const holo = spawn(engine, torusKnot(0.7, 0.13, 140, 10), MAT.neon([0.35, 0.9, 1]), [0, 5.6, -14]);
  for (let i = 0; i < 5; i++) {
    engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 24, range: 19, position: [(i % 2 ? 3 : -3), 3.5, -20 + i * 10] });
  }
  engine.addLight('point', { color: [0.35, 0.9, 1], intensity: 22, range: 15, position: [0, 5.6, -14] });
  onDemoFrame(engine, (dt, t) => {
    holo.rotation = [0, Math.sin(t * 0.6) * 0.8, 0, Math.cos(t * 0.6)];
    holo.position = [0, 5.6 + Math.sin(t * 1.1) * 0.18, -14];
    for (const m of flicker) m.emissiveIntensity = (Math.sin(t * 23) > 0.86 ? 0.6 : 2.6); // one faulty sign
  });
  engine.setCamera({ target: [0, 2.4, -10], dist: 19, yaw: 0.13, pitch: 0.12, fov: 58 });
}

// ---------------------------------------------------------------- asteroids
function asteroids(engine) {
  const s = engine.scene;
  const rand = rng(777);
  // Hard vacuum key from upper left, violet nebula glow low in frame,
  // magenta rim from behind-right and a whisper of cyan fill opposite.
  s.sky = { top: [0.001, 0.002, 0.01], bottom: [0.018, 0.006, 0.038], sun: [1, 0.9, 0.75], sunIntensity: 2.2, stars: 1 };
  s.fog = { density: 0.0007, color: [0.03, 0.02, 0.06] };
  s.background = [0.002, 0.002, 0.01];
  engine.addLight('sun', { color: [1, 0.9, 0.75], intensity: 3.4, direction: [-0.68, 0.48, 0.18] });
  engine.addLight('ambient', { color: [0.2, 0.3, 0.8], intensity: 0.16 });
  engine.addLight('point', { color: [1, 0.25, 0.75], intensity: 30, range: 30, position: [14, 3, -10] }); // magenta rim
  engine.addLight('point', { color: [0.15, 0.7, 1], intensity: 14, range: 26, position: [-13, -3, 6] }); // cyan bounce
  // flat-shaded facets: asteroids must read as broken rock, not potatoes
  const rock = principled(MAT.rock({ color: [0.36, 0.33, 0.34], roughness: 0.85, metallic: 0.08, flat: true }),
    { procedural: { type: 'voronoi', scale: 2.2, strength: 0.38, colors: [[0.24, 0.23, 0.27], [0.44, 0.42, 0.46]] } });
  const rock2 = material(MAT.rock({ color: [0.17, 0.16, 0.22], roughness: 0.95, flat: true }));
  const crystal = principled(MAT.neon({ emissive: [0.1, 0.8, 1], emissiveIntensity: 2.6 }), { transmission: 0.4, clearcoat: 0.8, ior: 1.6 });
  const crystalGold = principled(MAT.neon({ emissive: [1, 0.72, 0.2], emissiveIntensity: 2.6 }), { clearcoat: 0.8, ior: 1.6 });
  const planet = principled(material({ color: [0.42, 0.19, 0.1], roughness: 0.72, metallic: 0.05 }), { sheen: 0.3 });
  spawn(engine, uvSphere(6, 48, 32), planet, [-16, 4, -26]);
  // cloud bands hugging the sphere + a thin atmosphere shell for the rim
  spawn(engine, torus(5.88, 0.34, 64, 10), material({ color: [0.85, 0.62, 0.42], roughness: 0.85 }), [-16, 5.2, -26], { scale: [1, 0.42, 1] });
  spawn(engine, torus(5.78, 0.28, 64, 10), material({ color: [0.42, 0.2, 0.13], roughness: 0.85 }), [-16, 2.4, -26], { scale: [1, 0.42, 1] });
  spawn(engine, uvSphere(6.35, 40, 26), principled(MAT.glass({ color: [0.35, 0.55, 1], opacity: 0.13, roughness: 0.04 }),
    { transmission: 0.6, ior: 1.2 }), [-16, 4, -26]);
  spawn(engine, uvSphere(1.5, 32, 22), material({ color: [0.55, 0.56, 0.6], roughness: 0.95 }), [19, 8.5, -22]); // pale moon, counterweight
  spawn(engine, torus(9, 0.45, 72, 8), MAT.gold({ color: [0.72, 0.56, 0.36], roughness: 0.6 }), [-16, 4, -26],
    { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
  spawn(engine, torus(10.6, 0.16, 72, 6), material({ color: [0.8, 0.68, 0.5], roughness: 0.85 }), [-16, 4, -26],
    { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
  const drifters = [];
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2;
    const r = 15 + rand() * 26;
    const y = (rand() - 0.5) * 12;
    const size = 0.25 + rand() * 0.95;
    const e = spawn(engine, icosphere(size, 1), i % 5 === 0 ? rock2 : rock, [Math.cos(a) * r, y, Math.sin(a) * r], {
      scale: [1 + rand() * 0.6, 0.7 + rand() * 0.6, 1 + rand() * 0.4],
      rotation: [rand(), rand(), rand(), 1],
    });
    if (i % 6 === 0) drifters.push({ e, y, phase: rand() * 6.28, spin: 0.1 + rand() * 0.25 });
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = 5 + rand() * 9;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.5 + rand() * 2;
    spawn(engine, icosphere(0.22, 1), i % 3 === 0 ? crystalGold : crystal, [x, y, z], { scale: [0.6, 2.2, 0.6] });
    if (i % 3 === 0) engine.addLight('point', { color: [0.1, 0.8, 1], intensity: 11, range: 8, position: [x, y, z] });
  }
  // hero foreground rock, low in frame — depth cue the belt alone lacks
  const hero = spawn(engine, icosphere(1.7, 1), rock2, [9.5, -1.6, 6.5], { scale: [1.25, 0.85, 1], rotation: [0.3, 0.5, 0.1, 0.85] });
  spawn(engine, icosphere(0.3, 0), crystal, [8.7, -0.55, 6.9], { scale: [0.55, 1.9, 0.55], rotation: [0.2, 0, 0.35, 0.93] });
  const dustMat = material({ color: [0.7, 0.75, 0.9], roughness: 1, emissive: [0.35, 0.4, 0.6], emissiveIntensity: 0.5 });
  for (let i = 0; i < 42; i++) { // suspended dust motes catching the key light
    const a = rand() * Math.PI * 2, r = 4 + rand() * 20;
    spawn(engine, icosphere(0.035 + rand() * 0.05, 0), dustMat, [Math.cos(a) * r, (rand() - 0.5) * 10, Math.sin(a) * r]);
  }
  onDemoFrame(engine, (dt, t) => {
    for (const d of drifters) {
      d.e.position = [d.e.position[0], d.y + Math.sin(t * 0.4 + d.phase) * 0.35, d.e.position[2]];
      const a = t * d.spin + d.phase;
      d.e.rotation = [Math.sin(a / 2) * 0.6, Math.sin(a / 2) * 0.8, 0, Math.cos(a / 2)];
    }
    const ha = t * 0.05;
    hero.rotation = [Math.sin(ha) * 0.4, Math.sin(ha * 0.7) * 0.6, 0.1, Math.cos(ha * 0.85)];
    hero.position = [9.5, -1.6 + Math.sin(t * 0.3) * 0.18, 6.5];
  });
  engine.setCamera({ target: [0, 1, -2], dist: 24, yaw: 0.9, pitch: 0.13, fov: 56 });
}

// ------------------------------------------------------------------ atelier
// The creative-tools showcase: a sunlit sculptor's garden where each exhibit
// is one modeling idea — subdivision (smooth marble form), mirror (paired
// copper arch), radial array (gold fins), and procedural scatter (seeded
// blossom beds). It is fully staged with local geometry first; if the
// optional ./modifiers.js / ./procedural.js modules are present they are
// loaded lazily and their output is swapped in only after validation, so a
// missing or differently-shaped module can never break or uglify the scene.
function atelier(engine) {
  const s = engine.scene;
  const token = engine._demoToken;
  const rand = rng(2026);
  s.sky = { top: [0.004, 0.05, 0.3], bottom: [0.3, 0.26, 0.2], sun: [1, 0.84, 0.62], sunIntensity: 3.0, stars: 0 };
  s.fog = { density: 0.0012, color: [0.3, 0.34, 0.42] };
  s.background = [0.34, 0.46, 0.66];
  engine.addLight('sun', { color: [1, 0.86, 0.66], intensity: 3.0, direction: [0.55, 0.8, -0.35] });
  engine.addLight('hemisphere', { color: [0.5, 0.68, 1], intensity: 0.6 });
  engine.addLight('point', { color: [1, 0.85, 0.65], intensity: 10, range: 22, position: [0, 2.6, 9.5] }); // warm bounce fill

  const stone = principled(material({ color: [0.55, 0.52, 0.47], roughness: 0.38, metallic: 0.02 }),
    { clearcoat: 0.35, procedural: { type: 'noise', scale: 1.4, strength: 0.26, colors: [[0.64, 0.61, 0.55], [0.8, 0.77, 0.71]] } });
  const marble = principled(MAT.marble(),
    { clearcoat: 0.6, clearcoatRoughness: 0.15, sheen: 0.25, procedural: { type: 'noise', scale: 2.4, strength: 0.42, detail: 4, colors: [[0.82, 0.84, 0.9], [0.97, 0.97, 0.98]] } });
  const ceramic = principled(MAT.ceramic({ color: [0.94, 0.92, 0.88] }), { clearcoat: 0.8 });
  const copper = principled(MAT.copper(), { anisotropy: 0.6 });
  const gold = principled(MAT.gold(), { anisotropy: 0.65 });
  const chrome = principled(MAT.chrome(), { anisotropy: 0.4 });
  const wood = MAT.wood({ color: [0.4, 0.25, 0.13] });
  const hedge = principled(MAT.foliage({ color: [0.04, 0.2, 0.09], roughness: 0.95 }), { sheen: 0.5, subsurface: 0.2 });
  const lawn = principled(MAT.foliage({ color: [0.02, 0.1, 0.04], roughness: 1 }), { sheen: 0.45, procedural: { type: 'noise', scale: 1.6, strength: 0.35, detail: 3, colors: [[0.014, 0.075, 0.03], [0.035, 0.15, 0.055]] } });
  const soil = material({ color: [0.16, 0.1, 0.06], roughness: 1 });
  const terracotta = principled(material({ color: [0.62, 0.3, 0.17], roughness: 0.8 }), { sheen: 0.3 });
  const poolWater = principled(MAT.water({ color: [0.02, 0.3, 0.42], roughness: 0.03, opacity: 0.9 }),
    { clearcoat: 1, clearcoatRoughness: 0.05, transmission: 0.4, ior: 1.33 });
  poolWater.emissive = [0.02, 0.12, 0.16];
  poolWater.emissiveIntensity = 0.35;

  const exhibits = [];
  let exhibitCollection = null; // set below; async exhibits join it too
  const exhibit = (geo, mat, pos, opts) => {
    const e = spawn(engine, geo, mat, pos, opts);
    exhibits.push(e);
    if (exhibitCollection) { try { exhibitCollection.add(e); } catch { /* optional */ } }
    return e;
  };

  // grounds: lawn, round stone terrace, gold inlay rings
  spawn(engine, plane(96, 96, 1), lawn, [0, -0.36, 0]);
  spawn(engine, cylinder(11, 0.36, 64), stone, [0, -0.18, 0]);
  spawn(engine, torus(7.9, 0.035, 96, 8), gold, [0, 0.012, 0]);
  spawn(engine, torus(10.55, 0.05, 96, 8), copper, [0, 0.012, 0]);
  // hedge wall + garden trees behind the exhibits: dark backdrop, bright art
  spawn(engine, cube(17, 1.7, 0.9), hedge, [0, 0.85, -8.4]);
  for (let i = 0; i < 9; i++) {
    spawn(engine, icosphere(0.85, 1), hedge, [-8 + i * 2, 1.85, -8.4], { scale: [1.15, 0.62, 0.8] });
  }
  for (const tx of [-8.5, 0, 8.5]) {
    spawn(engine, cylinder(0.22, 3.4, 10), wood, [tx, 1.7, -10.6]);
    spawn(engine, icosphere(2.1, 2), hedge, [tx, 4.9, -10.6], { scale: [1, 0.85, 1] });
    spawn(engine, icosphere(1.4, 1), lawn, [tx + 1.1, 4.1, -10.3], { scale: [1, 0.8, 1] });
  }
  // pergola frame over the back row — striped shadows, gallery architecture
  for (const px of [-7.4, 7.4]) {
    spawn(engine, cube(0.34, 5.4, 0.34), wood, [px, 2.7, -6.6]);
    spawn(engine, icosphere(0.75, 1), hedge, [px, 4.6, -6.6], { scale: [0.8, 1.3, 0.8] });
  }
  spawn(engine, cube(15.6, 0.3, 0.4), wood, [0, 5.45, -6.6]);
  for (let i = 0; i < 13; i++) {
    spawn(engine, cube(0.22, 0.16, 2.6), wood, [-7.2 + i * 1.2, 5.68, -6.6]);
  }

  const plinth = (x, z, h, r = 0.95) => {
    exhibit(cylinder(r, h, 36), stone, [x, h / 2, z]);
    exhibit(torus(r, 0.032, 48, 8), gold, [x, h, z]);
    return h;
  };

  // Exhibit 1 — SUBDIVISION: smooth marble form, gold orbit rings.
  // (Async module pass may swap in a true subdivided cube; see below.)
  plinth(-4.6, -1.6, 1.0);
  const hero = exhibit(icosphere(0.78, 3), marble, [-4.6, 1.8, -1.6]);
  const heroRings = [
    exhibit(torus(1.12, 0.028, 72, 8), gold, [-4.6, 1.8, -1.6], { rotation: tiltX(Math.PI / 2.6) }),
    exhibit(torus(1.28, 0.018, 72, 8), copper, [-4.6, 1.8, -1.6], { rotation: tiltX(Math.PI / 1.8) }),
  ];

  // Exhibit 2 — RADIAL ARRAY: twelve gold fins around a ceramic sphere.
  plinth(0, -3.4, 1.5, 1.05);
  exhibit(cylinder(0.16, 0.55, 14), copper, [0, 1.78, -3.4]);
  const arrayHub = exhibit(uvSphere(0.56, 36, 24), ceramic, [0, 2.62, -3.4]);
  const fins = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fin = exhibit(cube(0.07, 1.15, 0.44), i % 3 === 0 ? copper : gold,
      [Math.cos(a) * 1.38, 2.62, -3.4 + Math.sin(a) * 1.38], { rotation: yawQuat(Math.PI / 2 - a) });
    fins.push({ e: fin, a });
  }

  // Exhibit 3 — MIRROR: paired copper pillars leaning into a shared ring,
  // chrome spheres mirrored across the same plane.
  plinth(4.6, -1.6, 0.7, 1.1);
  const zTilt = (phi) => [0, 0, Math.sin(phi / 2), Math.cos(phi / 2)];
  const mirrorPillars = [
    exhibit(capsule(0.17, 1.7, 16, 6), copper, [3.78, 1.72, -1.6], { rotation: zTilt(-0.34) }),
    exhibit(capsule(0.17, 1.7, 16, 6), copper, [5.42, 1.72, -1.6], { rotation: zTilt(0.34) }),
  ];
  exhibit(torus(0.52, 0.045, 48, 10), gold, [4.6, 2.72, -1.6], { rotation: tiltX(Math.PI / 2) });
  exhibit(uvSphere(0.3, 28, 20), chrome, [3.95, 0.98, -0.95]);
  exhibit(uvSphere(0.3, 28, 20), chrome, [5.25, 0.98, -0.95]);

  // reflecting pool in the foreground, terracotta pots flanking it
  spawn(engine, cylinder(2.75, 0.3, 48), stone, [0, 0.15, 3.9]);
  spawn(engine, torus(2.75, 0.045, 72, 8), gold, [0, 0.3, 3.9]);
  spawn(engine, cylinder(2.5, 0.07, 48), poolWater, [0, 0.27, 3.9]);
  const fountain = spawn(engine, uvSphere(0.34, 28, 20), chrome, [0, 0.62, 3.9]);
  spawn(engine, cylinder(0.09, 0.4, 10), copper, [0, 0.42, 3.9]);
  for (const px of [-3.6, 3.6]) {
    spawn(engine, cylinder(0.52, 0.78, 18), terracotta, [px, 0.39, 4.4]);
    spawn(engine, torus(0.52, 0.06, 28, 8), terracotta, [px, 0.78, 4.4]);
    spawn(engine, icosphere(0.58, 1), hedge, [px, 1.18, 4.4], { scale: [1, 0.82, 1] });
  }
  for (let i = 0; i < 4; i++) { // stepping stones to the pool
    spawn(engine, cylinder(0.46, 0.09, 10), stone, [Math.sin(i * 1.7) * 0.4, 0.045, 8.6 - i * 1.15], { rotation: yawQuat(i * 0.8) });
  }

  // Exhibit 4 — PROCEDURAL SCATTER: seeded rejection sampling (min-distance
  // Poisson-style) fills two blossom beds; same seed, same garden, always.
  const blossomMats = [
    principled(material({ color: [0.88, 0.48, 0.58], roughness: 0.7 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(material({ color: [0.97, 0.93, 0.88], roughness: 0.7 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(material({ color: [0.9, 0.52, 0.26], roughness: 0.7 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(MAT.foliage({ color: [0.08, 0.34, 0.13] }), { sheen: 0.6, subsurface: 0.3 }),
  ];
  const beds = [[-5.6, 4.6], [5.6, 4.6]];
  for (const [bx, bz] of beds) {
    spawn(engine, cylinder(2.85, 0.22, 40), soil, [bx, 0.11, bz]);
    spawn(engine, torus(2.85, 0.05, 56, 8), stone, [bx, 0.22, bz]);
    const placed = [];
    for (let attempt = 0; attempt < 340 && placed.length < 48; attempt++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 2.55;
      const x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r;
      if (placed.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 0.34 ** 2)) continue;
      placed.push([x, z]);
      const size = 0.1 + rand() * 0.13;
      exhibit(icosphere(size, 1), blossomMats[Math.floor(rand() * blossomMats.length)],
        [x, 0.24 + size * 0.7, z], { scale: [1, 0.78, 1] });
    }
  }
  for (let i = 0; i < 44; i++) { // grass tufts softening the terrace rim
    const a = rand() * Math.PI * 2, r = 10.1 + rand() * 0.7;
    spawn(engine, cone(0.16 + rand() * 0.1, 0.42 + rand() * 0.3, 7), lawn,
      [Math.cos(a) * r, 0.05, Math.sin(a) * r], { rotation: [rand() * 0.2 - 0.1, 0, rand() * 0.2 - 0.1, 1] });
  }

  // collections + a constraint, if the scene API offers them
  // (feature-detected; both are organizational/editor glue, staging stands
  // without them). The orbit rings copy the hero's location, so dragging
  // the sculpture in the editor carries its rings along.
  if (typeof s.createCollection === 'function') {
    try {
      const col = s.createCollection('Atelier Exhibits');
      if (col && typeof col.add === 'function') {
        exhibitCollection = col;
        for (const e of exhibits) { try { col.add(e); } catch { /* one bad add */ } }
      }
    } catch { /* collections are organizational only */ }
  }
  if (typeof s.addConstraint === 'function') {
    for (const ring of heroRings) {
      try { s.addConstraint(ring, { type: 'copyLocation', target: hero }); } catch { /* optional */ }
    }
  }

  let modifierPiece = null; // set by the async module pass, if it lands
  onDemoFrame(engine, (dt, t) => {
    hero.rotation = [Math.sin(t * 0.22) * 0.18, Math.sin(t * 0.3) * 0.5, 0, Math.cos(t * 0.26)];
    heroRings[0].rotation = tiltX(Math.PI / 2.6 + Math.sin(t * 0.4) * 0.16);
    heroRings[1].rotation = tiltX(Math.PI / 1.8 - Math.sin(t * 0.31) * 0.14);
    for (const f of fins) { // the array slowly revolves as one mechanism
      const a = f.a + t * 0.16;
      f.e.position = [Math.cos(a) * 1.38, 2.62 + Math.sin(t * 0.9 + f.a * 3) * 0.05, -3.4 + Math.sin(a) * 1.38];
      f.e.rotation = yawQuat(Math.PI / 2 - a);
    }
    arrayHub.position = [0, 2.62 + Math.sin(t * 0.9) * 0.045, -3.4];
    fountain.position = [0, 0.62 + Math.sin(t * 1.4) * 0.035, 3.9];
    poolWater.emissiveIntensity = 0.32 + Math.sin(t * 1.1) * 0.1;
    if (modifierPiece) {
      modifierPiece.rotation = [Math.sin(t * 0.3) * 0.25, Math.sin(t * 0.42) * 0.7, 0, Math.cos(t * 0.36)];
      modifierPiece.position = [0, 3.55 + Math.sin(t * 0.8) * 0.12, 3.9];
    }
  });
  engine.setCamera({ target: [0, 1.45, -0.6], dist: 17.5, yaw: -0.52, pitch: 0.29, fov: 50 });

  const api = { exhibits, hero };
  engine.atelier = api;

  // ---- optional modifier/procedural modules, validated before use.
  // Dynamic import (same pattern as the fight rig): a static import would
  // take down every demo if these modules have not landed yet.
  (async () => {
    const [mod, proc] = await Promise.all([
      import('./modifiers.js').catch(() => null),
      import('./procedural.js').catch(() => null),
    ]);
    if (engine._demoToken !== token || (!mod && !proc)) return;
    const Modifiers = mod?.Modifiers || mod?.default || mod;
    const Procedural = proc?.Procedural || proc?.default || proc;
    const validGeo = (g, minVerts) => !!g && g.positions?.length >= minVerts * 3 &&
      g.indices?.length >= 3 && Number.isFinite(g.positions[0]) && Number.isFinite(g.positions[1]);
    const fitScale = (g, target) => {
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      if (g.aabb?.[0] && g.aabb?.[1]) { [lo, hi] = g.aabb; }
      else for (let i = 0; i < g.positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], g.positions[i + k]);
          hi[k] = Math.max(hi[k], g.positions[i + k]);
        }
      }
      const maxDim = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-5);
      return target / maxDim;
    };
    const firstValid = (attempts, minVerts) => {
      for (const attempt of attempts) {
        try { const g = attempt(); if (validGeo(g, minVerts)) return g; } catch { /* next signature */ }
      }
      return null;
    };
    if (Modifiers) {
      // SUBDIVISION: a cube relaxed into the marble hero. Must actually add
      // vertices — an echo of the input cube is rejected, placeholder stays.
      const subdivided = firstValid([
        () => Modifiers.subdivision?.(cube(1.15, 1.15, 1.15), { levels: 2, smooth: 0.55 }),
      ], 60);
      if (subdivided && hero.mesh) {
        const sc = fitScale(subdivided, 1.55);
        hero.mesh.geo = subdivided;
        hero.scale = [sc, sc, sc];
      }
      // MIRROR: one leaning pillar, mirrored across x=0 into the arch pair;
      // replaces the two hand-placed pillars when it lands.
      const mirrored = firstValid([
        () => {
          const half = Procedural?.transformGeometry?.(capsule(0.17, 1.7, 16, 6),
            { position: [-0.82, 0, 0], rotation: [0, 0, -0.34] });
          return half && Modifiers.mirror?.(half, { axis: 'x' });
        },
      ], 120);
      if (mirrored) {
        for (const p of mirrorPillars) {
          try { engine.remove?.(p); } catch { /* already gone */ }
          const i = exhibits.indexOf(p);
          if (i >= 0) exhibits.splice(i, 1);
        }
        exhibit(mirrored, copper, [4.6, 1.72, -1.6], { name: 'AtelierMirrorArch' });
      }
      // ARRAY: radial crown of fins floating over the reflecting pool.
      const arrayed = firstValid([
        () => Modifiers.array?.(capsule(0.09, 0.9, 10, 4), { mode: 'radial', count: 12, radius: 1.05 }),
      ], 120);
      if (arrayed) {
        const sc = fitScale(arrayed, 2.6);
        modifierPiece = exhibit(arrayed, copper, [0, 3.55, 3.9], { scale: [sc, sc, sc], name: 'AtelierArrayCrown' });
      }
    }
    if (Procedural?.scatterInVolume) {
      // SCATTER: seeded volume scatter over the front garden, filtered to
      // the blossom beds / terrace rim so nothing lands on art or water.
      let points = null;
      try {
        points = Procedural.scatterInVolume({
          count: 220, seed: 11,
          bounds: { center: [0, 0, 4.6], size: [19, 0, 7] },
        });
      } catch { points = null; }
      if (Array.isArray(points)) {
        let spawned = 0;
        for (const p of points) {
          if (spawned >= 60) break;
          const pos = Array.isArray(p) ? p : p?.position;
          if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) continue;
          const [x, z] = [pos[0], pos[2]];
          const inBed = beds.some(([bx, bz]) => (x - bx) ** 2 + (z - bz) ** 2 < 2.7 ** 2);
          const r = Math.hypot(x, z);
          if (!inBed && !(r > 8.6 && r < 10.4)) continue;
          const size = 0.08 + rand() * 0.09;
          exhibit(icosphere(size, 1), blossomMats[Math.floor(rand() * blossomMats.length)],
            [x, 0.26 + size * 0.7, z], { scale: [1, 0.78, 1] });
          spawned++;
        }
      }
    }
  })();

  return api;
}

// -------------------------------------------------------------------- fight
// Flagship showcase: two rigged armored fighters in a neon ring. Fighters and
// clips load lazily (rig/animation modules); if they are unavailable the demo
// still stages primitive stance fighters — it never breaks the gallery.
// Impacts are timed to the choreography (hitStop + shake + spark burst);
// combat hitboxes can replace the timing without changing the staging.
function fight(engine) {
  const s = engine.scene;
  const token = engine._demoToken;
  s.sky = { top: [0.001, 0.001, 0.008], bottom: [0.025, 0.006, 0.055], sun: [0.55, 0.8, 1], sunIntensity: 0.55, stars: 0.6 };
  s.fog = { density: 0.007, color: [0.016, 0.006, 0.038] };
  s.background = [0.003, 0.001, 0.01];
  engine.addLight('sun', { color: [1, 0.92, 0.8], intensity: 2.5, direction: [-0.45, 0.9, 0.35] });
  engine.addLight('ambient', { color: [0.35, 0.25, 0.8], intensity: 0.26 });
  // rim + key lights first so they win the renderer's 8 point-light budget
  engine.addLight('point', { color: [0.1, 0.9, 1], intensity: 46, range: 19, position: [-6.5, 4.2, -5.5] });
  engine.addLight('point', { color: [1, 0.16, 0.72], intensity: 46, range: 19, position: [6.5, 4.2, -5.5] });
  engine.addLight('point', { color: [0.85, 0.92, 1], intensity: 34, range: 17, position: [0, 7.5, 2.5] });
  engine.addLight('point', { color: [1, 0.75, 0.5], intensity: 15, range: 15, position: [0, 2.4, 7.5] });
  const flash = engine.addLight('point', { color: [1, 0.95, 0.85], intensity: 0, range: 10, position: [0, 1.7, 0] });

  const obsidian = principled(MAT.obsidian(), { clearcoat: 0.9, clearcoatRoughness: 0.1 });
  const steel = principled(MAT.armor(), { anisotropy: 0.5 });
  const carbon = MAT.carbon();
  const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.4 });
  const magenta = MAT.neon({ emissive: [1, 0.16, 0.72], emissiveIntensity: 2.4 });
  const gold = principled(MAT.gold(), { anisotropy: 0.65 });

  spawn(engine, plane(70, 70, 2), MAT.carbon({ color: [0.006, 0.007, 0.011], roughness: 0.5 }), [0, -0.02, 0]);
  spawn(engine, cylinder(6.1, 0.18, 56), carbon, [0, -0.09, 0]); // apron step up to the ring
  spawn(engine, torus(6.1, 0.028, 96, 8), cyan, [0, 0.005, 0]);
  spawn(engine, cylinder(5.1, 0.36, 48), obsidian, [0, 0, 0]); // raised ring platform, top at y=0.18
  spawn(engine, cylinder(4.55, 0.04, 48), MAT.obsidian({ color: [0.01, 0.012, 0.02], roughness: 0.18 }), [0, 0.19, 0]); // mirror inlay
  spawn(engine, torus(4.35, 0.045, 96, 8), cyan, [0, 0.22, 0]);
  spawn(engine, torus(4.85, 0.03, 96, 8), magenta, [0, 0.2, 0]);
  spawn(engine, torus(1.15, 0.028, 64, 8), gold, [0, 0.22, 0]);
  for (let i = 0; i < 24; i++) { // ring tick marks, alternating colors
    const a = (i / 24) * Math.PI * 2;
    spawn(engine, cube(0.34, 0.035, 0.09), i % 2 ? cyan : magenta,
      [Math.cos(a) * 3.85, 0.22, Math.sin(a) * 3.85], { rotation: yawQuat(-a) });
  }
  // monolith pillars with light slits + distant silhouettes in the fog
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 12.5, z = Math.sin(a) * 12.5;
    const h = 7.5 + (i % 3) * 1.6;
    spawn(engine, cube(1.15, h, 1.15), obsidian, [x, h / 2 - 0.2, z], { rotation: yawQuat(-a) });
    spawn(engine, cube(0.09, h * 0.78, 0.06), i % 2 ? cyan : magenta,
      [Math.cos(a) * 11.85, h / 2, Math.sin(a) * 11.85], { rotation: yawQuat(-a + Math.PI / 2) });
    spawn(engine, cube(1.35, 0.22, 1.35), gold, [x, h - 0.05, z], { rotation: yawQuat(-a) });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const h = 13 + (i % 4) * 4;
    spawn(engine, cube(2.4, h, 2.4), carbon, [Math.cos(a) * 27, h / 2 - 0.4, Math.sin(a) * 27], { rotation: yawQuat(-a + 0.3) });
  }
  // halo gate behind the fighters + floating shards
  const halo = spawn(engine, torus(4.6, 0.06, 96, 10), MAT.neon({ emissive: [0.45, 0.35, 1], emissiveIntensity: 2.0 }), [0, 3.6, -7.5], { rotation: tiltX(Math.PI / 2) });
  const halo2 = spawn(engine, torus(3.7, 0.035, 96, 8), gold, [0, 3.6, -7.6], { rotation: tiltX(Math.PI / 2) });
  spawn(engine, torus(5.45, 0.022, 96, 8), cyan, [0, 3.6, -7.65], { rotation: tiltX(Math.PI / 2) }); // outer echo ring
  // corner braziers: warm practicals against the cold neon (2 of the 8
  // point-light slots; rim/key/fill/flash above keep priority by intensity)
  const flames = [];
  const flameMat = MAT.neon({ emissive: [1, 0.5, 0.14], emissiveIntensity: 2.4 });
  for (const [bx, bz] of [[-5.7, -5.7], [5.7, -5.7], [-5.7, 5.7], [5.7, 5.7]]) {
    spawn(engine, cylinder(0.16, 0.85, 10), steel, [bx, 0.42, bz]);
    spawn(engine, cylinder(0.42, 0.22, 14), gold, [bx, 0.95, bz]);
    const f = spawn(engine, cone(0.22, 0.65, 10), flameMat, [bx, 1.34, bz]);
    flames.push({ e: f, phase: bx * bz });
    if (bz < 0) engine.addLight('point', { color: [1, 0.55, 0.2], intensity: 13, range: 11, position: [bx, 1.6, bz] });
  }
  const shards = [];
  const rand = rng(4242);
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, r = 6.5 + rand() * 5;
    const e = spawn(engine, icosphere(0.26 + rand() * 0.3, 0), i % 4 === 0 ? gold : steel,
      [Math.cos(a) * r, 1.2 + rand() * 4.2, Math.sin(a) * r], { scale: [0.45, 1.5, 0.45] });
    shards.push({ e, y: e.position[1], phase: rand() * 6.28, spin: 0.25 + rand() * 0.5 });
  }

  engine.setCamera({ target: [0, 1.15, 0], dist: 8.8, yaw: 0.3, pitch: 0.1, fov: 40 });

  // ---- fighters + choreography
  const PLATFORM_Y = 0.21;
  const fighters = []; // {entities, rig, animator, accent, home, facing, clip, lunge, basePos[]}
  let flashEnergy = 0;
  let manualUntil = -1;

  function playClip(f, name) {
    if (!f) return;
    f.clip = name;
    const a = f.animator;
    if (!a) return;
    try {
      if (typeof a.play === 'function') a.play(name, { restart: true, fade: 0.1, rootMotion: name === 'run' || name === 'dash' });
      else if (typeof a.setClip === 'function') a.setClip(name);
      else if (typeof a.crossFade === 'function') a.crossFade(name, 0.12);
    } catch { /* clip name unknown to this animator — staging continues */ }
    if (name === 'punch' || name === 'kick' || name === 'dash') f.lunge = 1;
  }
  function impact(attacker, defender, power = 1) {
    const p = [0, PLATFORM_Y + 1.45, 0];
    engine.burst?.(p, { count: Math.round(42 * power), speed: 5.2 * power, color: [...attacker.accent, 1], size: 0.16, life: 0.55, gravity: -5 });
    engine.burst?.(p, { count: 18, speed: 3.4, color: [1, 0.95, 0.85, 1], size: 0.1, life: 0.4, gravity: -3 });
    flashEnergy = Math.min(1.4, power);
    flash.position = p;
    engine.hitStop?.(0.055 * power);
    engine.shake?.(0.11 * power, 0.28);
    playClip(defender, 'hitstun');
    defender.lunge = -0.8 * power; // knocked back
  }
  // [time, action] loop — idle face-off, traded strikes, reset
  const timeline = [
    [0.0, () => { playClip(fighters[0], 'idle'); playClip(fighters[1], 'idle'); }],
    [1.3, () => playClip(fighters[0], 'punch')],
    [1.62, () => impact(fighters[0], fighters[1], 1)],
    [2.2, () => playClip(fighters[0], 'idle')],
    [2.5, () => playClip(fighters[1], 'kick')],
    [2.9, () => impact(fighters[1], fighters[0], 1.15)],
    [3.65, () => playClip(fighters[1], 'idle')],
    [3.9, () => playClip(fighters[0], 'dash')],
    [4.5, () => playClip(fighters[1], 'punch')],
    [4.82, () => impact(fighters[1], fighters[0], 0.9)],
    [5.45, () => { playClip(fighters[0], 'idle'); playClip(fighters[1], 'idle'); }],
    [5.9, () => playClip(fighters[0], 'run')],
    [6.7, () => playClip(fighters[0], 'kick')],
    [7.12, () => impact(fighters[0], fighters[1], 1.35)],
    [8.3, () => { playClip(fighters[0], 'idle'); playClip(fighters[1], 'idle'); }],
  ];
  const LOOP = 9.6;
  let lastT = 0;

  const api = {
    fighters,
    play(name, who = 0) {
      manualUntil = performance.now() / 1000 + 2.4;
      playClip(fighters[who] || fighters[0], name);
      if (name === 'punch' || name === 'kick') {
        const atk = fighters[who] || fighters[0];
        const def = fighters[who ? 0 : 1];
        if (atk && def) setTimeout(() => { if (engine._demoToken === token) impact(atk, def, name === 'kick' ? 1.2 : 1); }, 300);
      }
    },
    clips: ['idle', 'run', 'punch', 'kick', 'hitstun', 'dash'],
  };
  engine.fight = api;
  if (typeof globalThis !== 'undefined') globalThis.__FOUR_FIGHT__ = api;

  onDemoFrame(engine, (dt, t) => {
    // slow intro dolly, then hands off to the user
    if (t < 3.2 && engine.camera.dist > 6.3) engine.camera.dist = Math.max(6.3, 8.8 - t * 0.8);
    halo.rotation = tiltX(Math.PI / 2 + Math.sin(t * 0.22) * 0.05);
    halo2.rotation = tiltX(Math.PI / 2 - Math.sin(t * 0.17) * 0.06);
    for (const f of flames) {
      const s = 1 + Math.sin(t * 11 + f.phase) * 0.14 + Math.sin(t * 23 + f.phase * 2) * 0.07;
      f.e.scale = [1 / Math.sqrt(s), s, 1 / Math.sqrt(s)];
    }
    for (const sh of shards) {
      sh.e.position = [sh.e.position[0], sh.y + Math.sin(t * 0.7 + sh.phase) * 0.22, sh.e.position[2]];
      const a = Math.sin(t * sh.spin + sh.phase) * 0.35; // vertical crystals, gentle sway
      sh.e.rotation = [Math.sin(a / 2), Math.sin(a), 0, Math.cos(a / 2)];
    }
    if (flashEnergy > 0.01) {
      flashEnergy = Math.max(0, flashEnergy - dt * 7);
      flash.light.intensity = flashEnergy * 55;
    } else if (flash.light.intensity !== 0) flash.light.intensity = 0;
    if (Math.random() < dt * 2.2) { // drifting embers
      engine.trail?.([(Math.random() - 0.5) * 8, 0.4, (Math.random() - 0.5) * 8],
        { rate: 26, dt, color: [0.4, 0.75, 1, 1], size: 0.07, life: 1.6, vel: [0, 0.55, 0], spread: 0.35 });
    }
    // choreography clock (paused briefly after a manual key trigger)
    const lt = t % LOOP;
    if (fighters.length === 2 && performance.now() / 1000 > manualUntil) {
      for (const [at, fn] of timeline) {
        const crossed = lastT <= lt ? (at > lastT && at <= lt) : (at > lastT || at <= lt);
        if (crossed) fn();
      }
    }
    lastT = lt;
    // entity-level life: breathing bob + lunge/knockback decay. With a real
    // animator this layers under the clips; without one it IS the motion.
    for (const f of fighters) {
      f.lunge *= Math.exp(-dt * 5.5);
      const bob = Math.sin(t * 2.6 + f.phase) * 0.028;
      const dx = Math.sin(f.facing) * f.lunge * 0.34;
      const dz = Math.cos(f.facing) * f.lunge * 0.34;
      f.entities.forEach((e, i) => {
        const b = f.basePos[i];
        e.position = [b[0] + dx, b[1] + bob, b[2] + dz];
      });
      if (f.rig && !f.animatorRegistered) f.rig.update?.();
    }
  });

  // ---- load rigged fighters; fall back to stance statues if unavailable
  const specs = [
    { color: [0.13, 0.17, 0.24], accent: [0.1, 0.95, 1], home: [-1.18, PLATFORM_Y, 0], facing: Math.PI / 2, phase: 0 },
    { color: [0.26, 0.11, 0.15], accent: [1, 0.16, 0.72], home: [1.18, PLATFORM_Y, 0], facing: -Math.PI / 2, phase: 2.1 },
  ];
  (async () => {
    let createFighter = null, Animator = null, createFightClips = null;
    try {
      ({ createFighter } = await import('./fighter.js'));
      const anim = await import('./animation.js').catch(() => ({}));
      Animator = anim.Animator || null;
      createFightClips = anim.createFightClips || null;
    } catch { /* rig module not present yet — statue fallback below */ }
    if (engine._demoToken !== token) return; // demo switched while loading
    const clips = (() => { try { return createFightClips?.() || null; } catch { return null; } })();
    for (const spec of specs) {
      const f = { entities: [], rig: null, animator: null, animatorRegistered: false,
        accent: spec.accent, home: spec.home, facing: spec.facing, phase: spec.phase, lunge: 0, clip: 'idle', basePos: [] };
      if (createFighter) {
        try {
          const built = createFighter({ color: spec.color, accent: spec.accent, height: 1.86 });
          f.rig = built.rig;
          if (Animator) {
            try { f.animator = new Animator(built.rig, clips); }
            catch { try { f.animator = new Animator(built.rig); } catch { f.animator = null; } }
            if (f.animator && clips) {
              const entries = clips instanceof Map ? [...clips.entries()]
                : Array.isArray(clips) ? clips.map((c) => [c?.name, c]) : Object.entries(clips);
              const have = f.animator.clips;
              const haveCount = have instanceof Map ? have.size : have ? Object.keys(have).length : 0;
              if (!haveCount) {
                for (const [name, clip] of entries) {
                  if (!name) continue;
                  try {
                    if (typeof f.animator.add === 'function') f.animator.add(name, clip);
                    else if (typeof f.animator.addClip === 'function') f.animator.addClip(clip);
                    else if (have instanceof Map) have.set(name, clip);
                  } catch { /* one bad clip must not kill the demo */ }
                }
              }
            }
          }
          for (const part of built.parts) {
            const e = spawn(engine, part.geometry, part.material, spec.home,
              { rotation: yawQuat(spec.facing), lod: false, name: 'Fighter' });
            e.rig = built.rig; // skinned rendering contract
            if (f.animator) e.animator = f.animator;
            f.entities.push(e);
            f.basePos.push([...spec.home]);
          }
          if (f.animator && typeof engine.addAnimator === 'function') {
            engine.addAnimator(f.animator, f.entities[0]);
            f.animatorRegistered = true;
          }
          playClip(f, 'idle');
        } catch { f.entities = []; f.basePos = []; f.rig = null; f.animator = null; }
      }
      if (!f.entities.length) buildStatueFighter(engine, f, spec);
      fighters.push(f);
    }
  })();

  return api;
}

/** Primitive stance fighter — only if the rig/animation modules are absent. */
function buildStatueFighter(engine, f, spec) {
  const armor = MAT.armor({ color: spec.color });
  const trim = MAT.neon(spec.accent);
  const dark = MAT.carbon();
  const [hx, hy, hz] = spec.home;
  const dir = Math.sin(spec.facing); // +1 faces +X, -1 faces -X
  const parts = [
    [cube(0.46, 0.58, 0.3), armor, 0, 1.32, 0],            // chest
    [cube(0.34, 0.34, 0.26), dark, 0, 0.92, 0],             // pelvis
    [icosphere(0.17, 1), armor, 0, 1.78, 0],                // helmet
    [cube(0.2, 0.035, 0.05), trim, dir * 0.15, 1.8, 0],     // visor
    [cube(0.05, 0.1, 0.3), trim, 0, 1.58, 0],               // core stripe (side)
    [icosphere(0.21, 1), armor, 0, 1.56, 0.34],             // pauldron L
    [icosphere(0.21, 1), armor, 0, 1.56, -0.34],            // pauldron R
    [capsule(0.09, 0.34, 10, 4), armor, dir * 0.22, 1.28, 0.36],  // lead arm raised
    [capsule(0.09, 0.34, 10, 4), armor, dir * 0.1, 1.22, -0.36],
    [cube(0.14, 0.14, 0.14), dark, dir * 0.42, 1.42, 0.36], // lead fist
    [cube(0.14, 0.14, 0.14), dark, dir * 0.3, 1.34, -0.36],
    [capsule(0.12, 0.5, 10, 4), armor, dir * 0.14, 0.52, 0.17],  // lead leg
    [capsule(0.12, 0.5, 10, 4), armor, -dir * 0.16, 0.52, -0.17],
    [cube(0.3, 0.1, 0.15), dark, dir * 0.24, 0.06, 0.17],   // boots
    [cube(0.3, 0.1, 0.15), dark, -dir * 0.06, 0.06, -0.17],
    [cube(0.04, 0.3, 0.04), trim, dir * 0.2, 0.55, 0.17],   // shin light
  ];
  for (const [geo, mat, dx, dy, dz] of parts) {
    const pos = [hx + dx, hy + dy, hz + dz];
    const e = spawn(engine, geo, mat, pos, { name: 'FighterStatue' });
    f.entities.push(e);
    f.basePos.push(pos);
  }
}
