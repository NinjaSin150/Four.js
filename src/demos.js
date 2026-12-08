// Four.js — showcase scenes for a general creative 3D engine:
// Low Poly Island, Sci-Fi Arena, Neon District, Asteroid Belt, and the
// flagship Fight Arena (skeletal rigging + animation showcase).
// Each is a real scene graph you can edit at runtime; every demo is lit and
// dressed to the same cinematic bar — no cheap/generic placeholders.

import { material, MAT } from './materials.js';
import { GENERATORS, icosphere, cube, plane, cylinder, cone, torus, torusKnot, capsule } from './geometry.js';

export const DEMOS = ['island', 'arena', 'neon', 'asteroids', 'fight'];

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

// ------------------------------------------------------------------- island
function island(engine) {
  const s = engine.scene;
  const rand = rng(1234);
  s.sky = { top: [0.05, 0.22, 0.62], bottom: [0.55, 0.68, 0.85], sun: [1, 0.88, 0.68], sunIntensity: 3.4, stars: 0 };
  s.fog = { density: 0.0035, color: [0.58, 0.7, 0.84] };
  s.background = [0.42, 0.62, 0.85];
  engine.addLight('sun', { color: [1, 0.9, 0.72], intensity: 2.9, direction: [0.55, 0.8, 0.35] });
  engine.addLight('point', { color: [1, 0.62, 0.25], intensity: 5, range: 8, position: [-4.2, 2.2, 3.6] }); // hut lantern
  const sand = material(MAT.sand());
  const rock = material(MAT.rock({ color: [0.3, 0.31, 0.36], roughness: 0.8 }));
  const trunk = material(MAT.wood({ color: [0.34, 0.2, 0.1] }));
  const leaf = material(MAT.foliage({ color: [0.045, 0.34, 0.15] }));
  const leaf2 = material(MAT.foliage({ color: [0.08, 0.44, 0.18] }));
  const water = MAT.water();
  const cloudMat = material({ color: [0.96, 0.97, 1], roughness: 1, emissive: [0.35, 0.38, 0.45], emissiveIntensity: 0.22 });
  spawn(engine, plane(46, 46, 8), sand, [0, 0, 0]);
  const sea = spawn(engine, plane(110, 110, 1), water, [0, -0.35, 0]);
  spawn(engine, torus(15.5, 0.32, 64, 8), material({ color: [0.85, 0.9, 0.92], roughness: 0.4, opacity: 0.55 }),
    [0, -0.28, 0], { scale: [1, 0.35, 1] }); // foam ring
  // distant fogged peaks on the horizon
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const h = 7 + rand() * 6;
    spawn(engine, cone(6 + rand() * 5, h, 9), material({ color: [0.16, 0.26, 0.4], roughness: 0.95 }),
      [Math.cos(a) * 42, h / 2 - 0.6, Math.sin(a) * 42]);
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2, r = 14 + rand() * 22;
    const c = spawn(engine, icosphere(1.6 + rand() * 1.6, 1), cloudMat,
      [Math.cos(a) * r, 10 + rand() * 5, Math.sin(a) * r], { scale: [1.9, 0.42, 1] });
    clouds.push({ e: c, x: c.position[0], speed: 0.12 + rand() * 0.2 });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 6 + (i % 3) * 3.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 2.4 + (i % 3) * 0.7;
    spawn(engine, cylinder(0.16, h, 10), trunk, [x, h / 2, z], { rotation: [0.06, 0, 0.1, 0.99] });
    spawn(engine, icosphere(1.15, 1), i % 2 ? leaf : leaf2, [x + 0.25, h + 0.35, z], { scale: [1.3, 0.62, 1.3] });
    spawn(engine, icosphere(0.7, 1), leaf2, [x - 0.5, h + 0.15, z + 0.4], { scale: [1.2, 0.55, 1.2] });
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
  onDemoFrame(engine, (dt, t) => {
    sea.position = [0, -0.35 + Math.sin(t * 0.55) * 0.045, 0];
    for (const c of clouds) {
      const x = ((c.x + t * c.speed + 45) % 90) - 45;
      c.e.position = [x, c.e.position[1], c.e.position[2]];
    }
  });
  engine.setCamera({ target: [0, 1.2, 0], dist: 17, yaw: 0.8, pitch: 0.28, fov: 52 });
}

// -------------------------------------------------------------------- arena
function arena(engine) {
  const s = engine.scene;
  s.sky = { top: [0.0008, 0.001, 0.004], bottom: [0.008, 0.003, 0.02], sun: [0.4, 0.75, 1], sunIntensity: 0.5, stars: 0.16 };
  s.fog = { density: 0.009, color: [0.014, 0.006, 0.034] };
  s.background = [0.002, 0.001, 0.006];
  engine.addLight('sun', { color: [0.6, 0.82, 1], intensity: 1.35, direction: [-0.4, 0.9, 0.2] });
  engine.addLight('ambient', { color: [0.2, 0.4, 0.9], intensity: 0.35 });
  const floor = MAT.obsidian({ color: [0.02, 0.024, 0.036], roughness: 0.14 });
  const steel = MAT.armor();
  const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.3 });
  const magenta = MAT.neon({ emissive: [1, 0.15, 0.75], emissiveIntensity: 2.3 });
  const gold = MAT.gold();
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
    if (i % 2 === 0) { // stay inside the renderer's 8 point-light budget
      engine.addLight('point', { color: i % 4 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 30, range: 17, position: [x, 5.2, z] });
    }
  }
  spawn(engine, cylinder(2.1, 0.5, 8), steel, [0, 0.25, 0]);
  spawn(engine, torus(1.7, 0.045, 64, 8), gold, [0, 0.52, 0]);
  const halo = spawn(engine, torus(1.5, 0.08, 56, 12), cyan, [0, 2.5, 0], { rotation: tiltX(Math.PI / 2.25) });
  const knot = spawn(engine, torusKnot(0.55, 0.16, 160, 12), magenta, [0, 4.5, 0]);
  engine.addLight('point', { color: [1, 0.3, 0.8], intensity: 26, range: 14, position: [0, 4.4, 0] });
  engine.addLight('point', { color: [0.2, 0.85, 1], intensity: 20, range: 12, position: [0, 2.2, 3] });
  onDemoFrame(engine, (dt, t) => {
    knot.rotation = [Math.sin(t * 0.35) * 0.4, Math.sin(t * 0.55) * 0.7, 0, Math.cos(t * 0.45)];
    knot.position = [0, 4.5 + Math.sin(t * 0.9) * 0.14, 0];
    halo.rotation = tiltX(Math.PI / 2.25 + Math.sin(t * 0.4) * 0.12);
  });
  engine.setCamera({ target: [0, 2.0, 0], dist: 20, yaw: 0.65, pitch: 0.3, fov: 55 });
}

// --------------------------------------------------------------------- neon
function neon(engine) {
  const s = engine.scene;
  s.sky = { top: [0.0002, 0.0002, 0.001], bottom: [0.002, 0.0008, 0.006], sun: [0.8, 0.4, 1], sunIntensity: 0.45, stars: 0.35 };
  s.fog = { density: 0.0042, color: [0.005, 0.0015, 0.01] };
  s.background = [0.001, 0.0005, 0.003];
  engine.addLight('sun', { color: [0.5, 0.42, 1], intensity: 0.85, direction: [-0.3, 0.8, 0.4] });
  engine.addLight('ambient', { color: [0.55, 0.3, 0.9], intensity: 0.3 });
  const road = MAT.obsidian({ color: [0.014, 0.015, 0.026], roughness: 0.07 }); // wet asphalt mirror
  const building = MAT.carbon({ color: [0.04, 0.033, 0.068], roughness: 0.42 });
  const building2 = MAT.obsidian({ color: [0.03, 0.02, 0.05], roughness: 0.3 });
  const winCyan = MAT.neon([0.1, 0.9, 1]);
  const winPink = MAT.neon([1, 0.1, 0.6]);
  const signGreen = MAT.neon([0.2, 1, 0.45]);
  const signGold = MAT.neon([1, 0.72, 0.2]);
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
          spawn(engine, cube(0.7, 0.8, 0.1), (w + v) % 2 ? winCyan : winPink, [side * 6.2, 1.2 + v * 1.8, z - 1.8 + w * 1.8]);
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
  const holo = spawn(engine, torusKnot(0.7, 0.13, 140, 10), MAT.neon([0.35, 0.9, 1]), [0, 5.6, -14]);
  for (let i = 0; i < 5; i++) {
    engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 24, range: 19, position: [(i % 2 ? 3 : -3), 3.5, -20 + i * 10] });
  }
  engine.addLight('point', { color: [0.35, 0.9, 1], intensity: 22, range: 15, position: [0, 5.6, -14] });
  onDemoFrame(engine, (dt, t) => {
    holo.rotation = [0, Math.sin(t * 0.6) * 0.8, 0, Math.cos(t * 0.6)];
    holo.position = [0, 5.6 + Math.sin(t * 1.1) * 0.18, -14];
    for (const m of flicker) m.emissiveIntensity = (Math.sin(t * 23) > 0.86 ? 0.7 : 3.6); // one faulty sign
  });
  engine.setCamera({ target: [0, 2.6, -8], dist: 18, yaw: 0.05, pitch: 0.1, fov: 60 });
}

// ---------------------------------------------------------------- asteroids
function asteroids(engine) {
  const s = engine.scene;
  const rand = rng(777);
  s.sky = { top: [0.002, 0.002, 0.008], bottom: [0.012, 0.007, 0.03], sun: [1, 0.9, 0.75], sunIntensity: 3.6, stars: 1 };
  s.fog = { density: 0.0009, color: [0.02, 0.03, 0.06] };
  s.background = [0.002, 0.002, 0.008];
  engine.addLight('sun', { color: [1, 0.9, 0.75], intensity: 3.2, direction: [-0.6, 0.5, 0.4] });
  engine.addLight('ambient', { color: [0.2, 0.3, 0.8], intensity: 0.12 });
  engine.addLight('point', { color: [1, 0.25, 0.75], intensity: 30, range: 30, position: [14, 3, -10] }); // magenta rim
  const rock = material(MAT.rock({ color: [0.3, 0.29, 0.33], roughness: 0.85, metallic: 0.08 }));
  const rock2 = material(MAT.rock({ color: [0.15, 0.15, 0.2], roughness: 0.95 }));
  const crystal = MAT.neon([0.1, 0.8, 1]);
  const crystalGold = MAT.neon([1, 0.72, 0.2]);
  const planet = material({ color: [0.55, 0.3, 0.18], roughness: 0.75, metallic: 0.1 });
  spawn(engine, icosphere(6, 4), planet, [-16, 4, -26]);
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
  onDemoFrame(engine, (dt, t) => {
    for (const d of drifters) {
      d.e.position = [d.e.position[0], d.y + Math.sin(t * 0.4 + d.phase) * 0.35, d.e.position[2]];
      const a = t * d.spin + d.phase;
      d.e.rotation = [Math.sin(a / 2) * 0.6, Math.sin(a / 2) * 0.8, 0, Math.cos(a / 2)];
    }
  });
  engine.setCamera({ target: [0, 1, -2], dist: 24, yaw: 0.9, pitch: 0.14, fov: 58 });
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
  s.sky = { top: [0.001, 0.001, 0.006], bottom: [0.01, 0.003, 0.028], sun: [0.55, 0.8, 1], sunIntensity: 0.55, stars: 0.55 };
  s.fog = { density: 0.013, color: [0.012, 0.005, 0.03] };
  s.background = [0.002, 0.001, 0.007];
  engine.addLight('sun', { color: [1, 0.92, 0.8], intensity: 2.3, direction: [-0.45, 0.9, 0.35] });
  engine.addLight('ambient', { color: [0.35, 0.25, 0.8], intensity: 0.3 });
  // rim + key lights first so they win the renderer's 8 point-light budget
  engine.addLight('point', { color: [0.1, 0.9, 1], intensity: 46, range: 19, position: [-6.5, 4.2, -5.5] });
  engine.addLight('point', { color: [1, 0.16, 0.72], intensity: 46, range: 19, position: [6.5, 4.2, -5.5] });
  engine.addLight('point', { color: [0.85, 0.92, 1], intensity: 34, range: 17, position: [0, 7.5, 2.5] });
  engine.addLight('point', { color: [1, 0.75, 0.5], intensity: 15, range: 15, position: [0, 2.4, 7.5] });
  const flash = engine.addLight('point', { color: [1, 0.95, 0.85], intensity: 0, range: 10, position: [0, 1.7, 0] });

  const obsidian = MAT.obsidian();
  const steel = MAT.armor();
  const carbon = MAT.carbon();
  const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 2.4 });
  const magenta = MAT.neon({ emissive: [1, 0.16, 0.72], emissiveIntensity: 2.4 });
  const gold = MAT.gold();

  spawn(engine, plane(70, 70, 2), MAT.carbon({ color: [0.006, 0.007, 0.011], roughness: 0.5 }), [0, -0.02, 0]);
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
  const shards = [];
  const rand = rng(4242);
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, r = 6.5 + rand() * 5;
    const e = spawn(engine, icosphere(0.32 + rand() * 0.4, 0), i % 4 === 0 ? gold : obsidian,
      [Math.cos(a) * r, 1.2 + rand() * 4.2, Math.sin(a) * r], { scale: [0.55, 1.9, 0.55] });
    shards.push({ e, y: e.position[1], phase: rand() * 6.28, spin: 0.25 + rand() * 0.5 });
  }

  engine.setCamera({ target: [0, 1.12, 0], dist: 8.6, yaw: 0.3, pitch: 0.09, fov: 42 });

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
    if (t < 3.2 && engine.camera.dist > 6.3) engine.camera.dist = Math.max(6.3, 8.6 - t * 0.8);
    halo.rotation = tiltX(Math.PI / 2 + Math.sin(t * 0.22) * 0.05);
    halo2.rotation = tiltX(Math.PI / 2 - Math.sin(t * 0.17) * 0.06);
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
