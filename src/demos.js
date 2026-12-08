// Four.js — showcase scenes: Low Poly Island, Sci-Fi Arena, Neon District,
// Asteroid Belt. Each is a real scene graph you can edit at runtime.

import { material, MAT } from './materials.js';
import { GENERATORS, icosphere, cube, plane, cylinder, torus, torusKnot } from './geometry.js';
import { m4 } from './math.js';

export const DEMOS = ['island', 'arena', 'neon', 'asteroids'];

export function buildDemo(engine, name) {
  engine.scene.clear();
  engine.world.clear();
  engine.scene.nameCounters = {};
  const s = engine.scene;
  s.particleSystems = [engine.particles];
  switch (name) {
    case 'arena': return arena(engine);
    case 'neon': return neon(engine);
    case 'asteroids': return asteroids(engine);
    case 'island':
    default: return island(engine);
  }
}

function spawn(engine, geo, mat, pos, opts = {}) {
  return engine.spawn({ geo, material: mat, position: pos, ...opts });
}

function island(engine) {
  const s = engine.scene;
  s.sky = { top: [0.07, 0.26, 0.66], bottom: [0.46, 0.63, 0.82], sun: [1, 0.95, 0.82], sunIntensity: 3.2, stars: 0 };
  s.fog = { density: 0.0022, color: [0.56, 0.70, 0.85] };
  s.background = [0.42, 0.62, 0.85];
  engine.addLight('sun', { color: [1, 0.95, 0.82], intensity: 2.7, direction: [0.5, 0.85, 0.35] });
  const sand = material(MAT.sand());
  const rock = material(MAT.rock());
  const trunk = material({ color: [0.36, 0.22, 0.11], roughness: 0.9 });
  const leaf = material({ color: [0.1, 0.55, 0.22], roughness: 0.75 });
  const water = material({ color: [0.02, 0.22, 0.38], metallic: 0.2, roughness: 0.06, transparent: true, opacity: 0.8 });
  spawn(engine, plane(46, 46, 8), sand, [0, 0, 0]);
  spawn(engine, plane(90, 90, 1), water, [0, -0.35, 0]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 6 + (i % 3) * 3.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 2.4 + (i % 3) * 0.7;
    spawn(engine, cylinder(0.16, h, 10), trunk, [x, h / 2, z]);
    spawn(engine, icosphere(1.15, 1), leaf, [x, h + 0.35, z], { scale: [1.3, 0.65, 1.3] });
    spawn(engine, icosphere(0.55, 1), rock, [x + 1.6, 0.35, z + 0.9], { scale: [1, 0.7, 1] });
  }
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 14;
    spawn(engine, icosphere(0.28 + Math.random() * 0.45, 1), rock, [Math.cos(a) * r, 0.25, Math.sin(a) * r], { scale: [1, 0.65, 1] });
  }
  const hut = material({ color: [0.85, 0.72, 0.5], roughness: 0.85 });
  spawn(engine, cube(2.4, 1.6, 2), hut, [-5, 0.8, 3]);
  spawn(engine, GENERATORS.Cone(), material({ color: [0.55, 0.2, 0.12], roughness: 0.9 }), [-5, 2.1, 3], { scale: [2.4, 1.1, 2.2] });
  engine.setCamera({ target: [0, 1.2, 0], dist: 17, yaw: 0.8, pitch: 0.28, fov: 52 });
}

function arena(engine) {
  const s = engine.scene;
  s.sky = { top: [0.0008, 0.001, 0.004], bottom: [0.006, 0.002, 0.014], sun: [0.4, 0.75, 1], sunIntensity: 0.5, stars: 0.12 };
  s.fog = { density: 0.008, color: [0.012, 0.005, 0.03] };
  s.background = [0.002, 0.001, 0.006];
  engine.addLight('sun', { color: [0.55, 0.8, 1], intensity: 1.2, direction: [-0.4, 0.9, 0.2] });
  engine.addLight('ambient', { color: [0.2, 0.4, 0.9], intensity: 0.35 });
  const floor = material(MAT.floor());
  const steel = material({ color: [0.06, 0.07, 0.09], metallic: 0.9, roughness: 0.28 });
  const cyan = material({ color: [0.02, 0.05, 0.06], emissive: [0.1, 0.95, 1], emissiveIntensity: 2.8, roughness: 0.2 });
  const magenta = material({ color: [0.06, 0.02, 0.05], emissive: [1, 0.15, 0.75], emissiveIntensity: 2.8, roughness: 0.2 });
  spawn(engine, plane(34, 34, 4), floor, [0, 0, 0]);
  // glossy reflective inlay
  spawn(engine, plane(16, 16, 1), material({ color: [0.01, 0.012, 0.02], metallic: 0.85, roughness: 0.08 }), [0, 0.01, 0]);
  for (let i = -3; i <= 3; i++) {
    spawn(engine, cube(0.12, 0.03, 15), i % 2 ? cyan : magenta, [i * 2.1, 0.03, 0]);
    spawn(engine, cube(15, 0.03, 0.12), i % 2 ? magenta : cyan, [0, 0.03, i * 2.1]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 15, z = Math.sin(a) * 15;
    spawn(engine, cube(0.9, 6, 0.9), steel, [x, 3, z]);
    spawn(engine, torus(0.55, 0.06, 24, 8), i % 2 ? cyan : magenta, [x, 6.03, z], { rotation: [0.7071, 0, 0, 0.7071] });
    engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 26, range: 16, position: [x, 5.2, z] });
  }
  spawn(engine, cube(3.2, 0.5, 3.2), steel, [0, 0.25, 0]);
  spawn(engine, torus(1.5, 0.12, 48, 12), cyan, [0, 2.4, 0], { rotation: [0.7071, 0, 0, 0.7071] });
  spawn(engine, torusKnot(0.55, 0.16, 160, 12), magenta, [0, 4.4, 0]);
  engine.setCamera({ target: [0, 2.0, 0], dist: 20, yaw: 0.65, pitch: 0.3, fov: 55 });
}

function neon(engine) {
  const s = engine.scene;
  s.sky = { top: [0.0002, 0.0002, 0.001], bottom: [0.0015, 0.0006, 0.004], sun: [0.8, 0.4, 1], sunIntensity: 0.45, stars: 0.3 };
  s.fog = { density: 0.0035, color: [0.004, 0.001, 0.008] };
  s.background = [0.001, 0.0005, 0.003];
  engine.addLight('sun', { color: [0.5, 0.4, 1], intensity: 0.8, direction: [-0.3, 0.8, 0.4] });
  engine.addLight('ambient', { color: [0.55, 0.3, 0.9], intensity: 0.3 });
  const road = material({ color: [0.015, 0.015, 0.025], metallic: 0.4, roughness: 0.14 });
  const building = material({ color: [0.045, 0.035, 0.07], metallic: 0.3, roughness: 0.5 });
  const winCyan = material({ color: [0.01, 0.04, 0.05], emissive: [0.1, 0.9, 1], emissiveIntensity: 2.6, roughness: 0.25 });
  const winPink = material({ color: [0.05, 0.01, 0.04], emissive: [1, 0.1, 0.6], emissiveIntensity: 2.5, roughness: 0.25 });
  const signGreen = material({ color: [0.01, 0.05, 0.02], emissive: [0.2, 1, 0.45], emissiveIntensity: 3.0, roughness: 0.2 });
  spawn(engine, plane(18, 70, 2), road, [0, 0, 0]);
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 7;
      const h = 5 + ((i * 37) % 9);
      spawn(engine, cube(4.5, h, 5.5), building, [side * 8.5, h / 2, z]);
      for (let w = 0; w < 3; w++) {
        for (let v = 0; v < Math.floor(h / 1.8); v++) {
          if ((w + v + i) % 3 === 0) continue;
          spawn(engine, cube(0.7, 0.8, 0.1), (w + v) % 2 ? winCyan : winPink, [side * 6.2, 1.2 + v * 1.8, z - 1.8 + w * 1.8]);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const z = -24 + i * 16;
      spawn(engine, torus(0.8, 0.09, 32, 8), i % 2 ? winCyan : signGreen, [side * 5.9, 4 + i * 0.4, z], { rotation: [0, 0.7071, 0, 0.7071] });
      engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [0.3, 1, 0.5], intensity: 22, range: 14, position: [side * 5.5, 4.2, z] });
    }
  }
  spawn(engine, cube(0.25, 0.25, 60), winCyan, [2.6, 0.2, 0]);
  spawn(engine, cube(0.25, 0.25, 60), winPink, [-2.6, 0.2, 0]);
  for (let i = 0; i < 5; i++) {
    engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 18, range: 18, position: [(i % 2 ? 3 : -3), 3.5, -20 + i * 10] });
  }
  engine.setCamera({ target: [0, 2.6, -8], dist: 18, yaw: 0.05, pitch: 0.1, fov: 60 });
}

function asteroids(engine) {
  const s = engine.scene;
  s.sky = { top: [0.002, 0.002, 0.007], bottom: [0.009, 0.006, 0.022], sun: [1, 0.9, 0.75], sunIntensity: 3.6, stars: 1 };
  s.fog = { density: 0.0008, color: [0.02, 0.03, 0.06] };
  s.background = [0.002, 0.002, 0.008];
  engine.addLight('sun', { color: [1, 0.9, 0.75], intensity: 3.2, direction: [-0.6, 0.5, 0.4] });
  engine.addLight('ambient', { color: [0.2, 0.3, 0.8], intensity: 0.12 });
  const rock = material({ color: [0.28, 0.27, 0.3], roughness: 0.88, metallic: 0.05 });
  const rock2 = material({ color: [0.16, 0.16, 0.2], roughness: 0.95 });
  const crystal = material({ color: [0.02, 0.08, 0.1], emissive: [0.1, 0.8, 1], emissiveIntensity: 3, roughness: 0.2 });
  const planet = material({ color: [0.55, 0.3, 0.18], roughness: 0.8, metallic: 0.1 });
  spawn(engine, icosphere(6, 4), planet, [-16, 4, -26]);
  const ring = material({ color: [0.7, 0.55, 0.35], roughness: 0.9 });
  spawn(engine, torus(9, 0.45, 64, 8), ring, [-16, 4, -26], { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 15 + Math.random() * 26;
    const y = (Math.random() - 0.5) * 12;
    const size = 0.25 + Math.random() * 0.95;
    spawn(engine, icosphere(size, 1), i % 5 === 0 ? rock2 : rock, [Math.cos(a) * r, y, Math.sin(a) * r], {
      scale: [1 + Math.random() * 0.6, 0.7 + Math.random() * 0.6, 1 + Math.random() * 0.4],
      rotation: [Math.random(), Math.random(), Math.random(), 1],
    });
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = 5 + Math.random() * 9;
    spawn(engine, icosphere(0.22, 1), crystal, [Math.cos(a) * r, 0.5 + Math.random() * 2, Math.sin(a) * r], { scale: [0.6, 2.2, 0.6] });
    engine.addLight('point', { color: [0.1, 0.8, 1], intensity: 9, range: 7, position: [Math.cos(a) * r, 1, Math.sin(a) * r] });
  }
  engine.setCamera({ target: [0, 1, -2], dist: 24, yaw: 0.9, pitch: 0.14, fov: 58 });
}
