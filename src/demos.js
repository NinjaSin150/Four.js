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
import { GENERATORS, icosphere, uvSphere, cube, roundedBox, plane, cylinder, cone, torus, torusKnot, capsule, lathe } from './geometry.js';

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
  // Vivid golden hour: deep indigo zenith falling to a hot orange horizon,
  // warm key raking from back-left (long shadows toward camera), cool sky
  // fill so shadow sides stay blue. Fog agrees with the horizon color.
  s.sky = { top: [0.004, 0.018, 0.15], bottom: [0.95, 0.3, 0.09], sun: [1, 0.62, 0.32], sunIntensity: 4.6, stars: 0 };
  s.fog = { density: 0.0021, color: [0.36, 0.2, 0.19] };
  s.background = [0.3, 0.3, 0.48];
  engine.addLight('sun', { color: [1, 0.74, 0.47], intensity: 3.4, direction: [-0.55, 0.72, -0.36] });
  engine.addLight('hemisphere', { color: [0.42, 0.6, 1], intensity: 0.68 });
  engine.addLight('point', { color: [1, 0.6, 0.24], intensity: 4, range: 9, position: [-4.4, 3.1, 4.2] }); // hut lantern

  const sand = principled(MAT.sand({ color: [0.8, 0.6, 0.37] }),
    { sheen: 0.35, procedural: { type: 'noise', scale: 5, strength: 0.45, detail: 3, colors: [[0.62, 0.45, 0.27], [0.9, 0.73, 0.49]] } });
  const grass = principled(MAT.foliage({ color: [0.035, 0.22, 0.08], roughness: 0.95 }), { sheen: 0.45, subsurface: 0.2, procedural: { type: 'noise', scale: 3.2, strength: 0.5, detail: 4, colors: [[0.015, 0.11, 0.04], [0.06, 0.3, 0.1]] } });
  const rock = principled(MAT.rock({ color: [0.32, 0.33, 0.38], roughness: 0.85, flat: true }), { clearcoat: 0.12 });
  const cliff = principled(MAT.rock({ color: [0.38, 0.3, 0.26], roughness: 0.95, flat: true }),
    { procedural: { type: 'voronoi', scale: 1.1, strength: 0.55, detail: 3, flat: 1, colors: [[0.24, 0.18, 0.15], [0.5, 0.4, 0.33]] } });
  const trunk = material(MAT.wood({ color: [0.32, 0.19, 0.1] }));
  // Faceted canopies: flat shading + low-detail icospheres read as carved
  // low-poly foliage, not smooth green balloons.
  const leaf = principled(MAT.foliage({ color: [0.03, 0.24, 0.085], flat: true }), { sheen: 0.5, subsurface: 0.3, procedural: { type: 'noise', scale: 3.4, strength: 0.42, detail: 3, flat: 1, colors: [[0.015, 0.14, 0.045], [0.06, 0.34, 0.12]] } });
  const leaf2 = principled(MAT.foliage({ color: [0.05, 0.32, 0.11], flat: true }), { sheen: 0.5, subsurface: 0.3, procedural: { type: 'noise', scale: 3, strength: 0.36, detail: 3, flat: 1, colors: [[0.03, 0.2, 0.07], [0.09, 0.42, 0.15]] } });
  const pine = principled(MAT.foliage({ color: [0.015, 0.16, 0.09], flat: true }), { sheen: 0.4, subsurface: 0.2, procedural: { type: 'noise', scale: 4, strength: 0.4, detail: 3, flat: 1, colors: [[0.01, 0.1, 0.05], [0.03, 0.24, 0.12]] } });
  const water = principled(MAT.water({ color: [0.002, 0.07, 0.14], roughness: 0.09, metallic: 0, opacity: 0.97 }),
    { clearcoat: 0.25, clearcoatRoughness: 0.07, transmission: 0.05, ior: 1.33, specular: 0.35, procedural: { type: 'noise', scale: 0.45, strength: 0.65, detail: 3, wave: 1.25, horizon: 0.12, colors: [[0.0, 0.025, 0.075], [0.004, 0.13, 0.21]] } });
  const cloudMat = material({ color: [0.99, 0.82, 0.72], roughness: 1, flat: true, emissive: [0.55, 0.26, 0.18], emissiveIntensity: 0.38 });

  // Shared unit geometries scaled per-entity: one instanced draw per
  // geo+material pair instead of a fresh mesh per prop.
  const canopyGeo = icosphere(1, 1);
  const rockGeo = icosphere(1, 1);
  const tuftGeo = cone(0.11, 0.42, 5);
  const flowerGeo = icosphere(0.07, 0);
  const pineGeo = cone(1, 1, 8);

  // Terrain: a real domed island — grass hill falling to a sand beach and
  // a faceted cliff skirt — not flat discs stacked on the sea.
  const heightAt = (x, z) => {
    const r = Math.hypot(x, z);
    return Math.max(0.04, 1.72 - (r / 13) ** 2 * 1.68);
  };
  spawn(engine, lathe([[16.9, -1.0], [16.3, -0.4], [15.3, 0.02], [14.2, 0.22]], 64), cliff, [0, 0, 0]);
  spawn(engine, lathe([[15.6, -0.25], [14.6, 0.1], [13.4, 0.3], [12.4, 0.42]], 64), sand, [0, 0, 0]);
  spawn(engine, lathe([[13.2, 0.02], [11.5, 0.45], [9, 0.95], [6, 1.36], [3, 1.63], [0.01, 1.72]], 72), grass, [0, 0, 0]);
  const sea = spawn(engine, plane(240, 240, 1), water, [0, -0.38, 0]);
  const foamMat = material({ color: [0.92, 0.94, 0.96], roughness: 0.35, opacity: 0.6, emissive: [0.45, 0.3, 0.22], emissiveIntensity: 0.3 });
  const foam = spawn(engine, torus(16.1, 0.36, 72, 8), foamMat, [0, -0.32, 0], { scale: [1, 0.3, 1] });
  spawn(engine, torus(17.9, 0.2, 72, 8), foamMat, [0, -0.35, 0], { scale: [1, 0.26, 1] }); // second breaker line

  // Snow-capped faceted peaks across the background arc (camera looks
  // toward -x/-z), layered so the horizon has depth, not pyramids on water.
  const peakMat = principled(material({ color: [0.16, 0.2, 0.36], roughness: 0.95, flat: true }),
    { procedural: { type: 'noise', scale: 0.3, strength: 0.4, flat: 1, colors: [[0.1, 0.13, 0.28], [0.24, 0.29, 0.48]] } });
  const snowMat = material({ color: [0.95, 0.93, 0.97], roughness: 0.6, flat: true, emissive: [0.5, 0.32, 0.26], emissiveIntensity: 0.22 });
  for (let i = 0; i < 7; i++) {
    const a = -2.95 + i * 0.34 + rand() * 0.1;
    const dist = 46 + (i % 3) * 9 + rand() * 5;
    const h = 7 + rand() * 6.5;
    const r = 8 + rand() * 5;
    const px = Math.cos(a) * dist, pz = Math.sin(a) * dist;
    spawn(engine, cone(r, h, 6), peakMat, [px, h / 2 - 0.8, pz], { rotation: yawQuat(rand() * 3) });
    spawn(engine, cone(r * 0.34, h * 0.34, 6), snowMat, [px, h - h * 0.17 - 0.8, pz], { rotation: yawQuat(rand() * 3) });
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2, r = 22 + rand() * 22;
    const cx = Math.cos(a) * r, cy = 13 + rand() * 5, cz = Math.sin(a) * r;
    const speed = 0.12 + rand() * 0.2;
    for (let p = 0; p < 3; p++) {
      const puff = spawn(engine, canopyGeo, cloudMat,
        [cx + (p - 1) * 1.9, cy + (p === 1 ? 0.45 : 0), cz + (p - 1) * 0.5],
        { scale: [2.6 - Math.abs(p - 1) * 0.7, 0.75, 1.5], rotation: yawQuat(rand() * 3) });
      clouds.push({ e: puff, x: puff.position[0], speed });
    }
  }

  // Broadleaf trees: tapered trunk, two branch stubs, 3-4 faceted canopy
  // clusters in two greens — silhouette first, detail second.
  const treeSpots = [[-1.5, -4.5, 1.15], [3.8, -3.2, 1.0], [6.4, 1.8, 0.9], [-7.6, -1.2, 1.05],
    [0.4, 6.4, 0.62], [-3.4, 7.4, 0.66], [8.6, -4.6, 0.95], [-9.2, 4.6, 0.8], [5.6, 8.6, 0.52]];
  for (const [x, z, k] of treeSpots) {
    const gy = heightAt(x, z);
    const h = 2.5 * k;
    spawn(engine, cylinder(0.15 * k, h, 8), trunk, [x, gy + h / 2 - 0.1, z], { rotation: [0.05, 0, 0.07, 0.995] });
    spawn(engine, cylinder(0.07 * k, 1.1 * k, 6), trunk, [x + 0.42 * k, gy + h - 0.25, z + 0.15], { rotation: [0, 0, -0.7, 0.88] });
    spawn(engine, cylinder(0.06 * k, 0.95 * k, 6), trunk, [x - 0.38 * k, gy + h - 0.1, z - 0.2], { rotation: [0.35, 0, 0.65, 0.9] });
    const blobs = [[0, 0.55, 0, 1.35], [0.85, 0.95, 0.3, 0.95], [-0.8, 1.05, -0.35, 0.85], [0.15, 1.45, -0.1, 0.8]];
    blobs.forEach(([dx, dy, dz, r], bi) => {
      spawn(engine, canopyGeo, (bi + Math.round(x)) % 2 ? leaf : leaf2,
        [x + dx * k, gy + h + dy * k, z + dz * k],
        { scale: [r * k * 1.15, r * k * 0.88, r * k * 1.15], rotation: yawQuat(rand() * 3) });
    });
  }
  // Pines on the back slope: three stacked faceted tiers.
  for (const [x, z, k] of [[-5.8, -6.4, 1.1], [-2.2, -8.2, 1.25], [2.6, -7.6, 1.0], [6.8, -6.2, 0.9], [-8.8, -4.2, 0.95]]) {
    const gy = heightAt(x, z);
    spawn(engine, cylinder(0.13 * k, 1.1 * k, 7), trunk, [x, gy + 0.45 * k, z]);
    for (let tier = 0; tier < 3; tier++) {
      const r = (1.25 - tier * 0.34) * k, th = 1.5 * k;
      spawn(engine, pineGeo, pine, [x, gy + 0.8 * k + tier * 0.85 * k + th / 2, z],
        { scale: [r, th, r], rotation: yawQuat(tier * 0.5) });
    }
  }
  // Grass tufts + wildflowers: instanced scatter so the hill reads alive
  // up close without costing draw calls.
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2, r = 1.5 + Math.sqrt(rand()) * 11;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    spawn(engine, tuftGeo, i % 2 ? leaf : leaf2, [x, heightAt(x, z) + 0.14, z],
      { scale: [1, 0.8 + rand() * 0.9, 1], rotation: [rand() * 0.24 - 0.12, 0, rand() * 0.24 - 0.12, 1] });
  }
  const flowerMats = [0xffd166, 0xff7fab, 0xf5f0e6].map((c) => material({
    color: [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255],
    roughness: 0.6, emissive: [0.4, 0.25, 0.12], emissiveIntensity: 0.35,
  }));
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = 2 + Math.sqrt(rand()) * 9.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    spawn(engine, flowerGeo, flowerMats[i % 3], [x, heightAt(x, z) + 0.16, z]);
  }
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2, r = 5 + rand() * 10.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const sc = 0.3 + rand() * 0.55;
    spawn(engine, rockGeo, rock, [x, Math.max(heightAt(x, z), -0.1) + sc * 0.3, z],
      { scale: [sc * 1.2, sc * 0.75, sc], rotation: yawQuat(rand() * 3) });
  }

  // Hut on the slope: stone base, warm windows, chimney, porch, fence.
  const hutX = -5, hutZ = 3, hutY = heightAt(hutX, hutZ);
  const hut = material({ color: [0.88, 0.73, 0.52], roughness: 0.85 });
  const roofMat = material({ color: [0.58, 0.22, 0.13], roughness: 0.9, flat: true });
  const glowMat = MAT.neon({ emissive: [1, 0.66, 0.3], emissiveIntensity: 1.7 });
  spawn(engine, cylinder(1.95, 0.5, 10), rock, [hutX, hutY + 0.1, hutZ]);
  spawn(engine, roundedBox(2.4, 1.6, 2, 0.08, 3), hut, [hutX, hutY + 1.05, hutZ]);
  spawn(engine, cone(2.05, 1.25, 4), roofMat, [hutX, hutY + 2.45, hutZ], { rotation: yawQuat(Math.PI / 4), scale: [1.12, 1, 0.98] });
  spawn(engine, cube(0.34, 0.85, 0.34), rock, [hutX + 0.72, hutY + 2.75, hutZ - 0.4]);
  spawn(engine, cube(0.55, 0.85, 0.07), MAT.wood({ color: [0.3, 0.17, 0.08] }), [hutX - 0.45, hutY + 0.72, hutZ + 1.02]);
  spawn(engine, cube(0.42, 0.42, 0.06), glowMat, [hutX + 0.55, hutY + 1.2, hutZ + 1.02]);
  spawn(engine, cube(0.06, 0.42, 0.42), glowMat, [hutX + 1.22, hutY + 1.2, hutZ]);
  spawn(engine, cube(0.16, 0.22, 0.16), glowMat, [hutX + 0.35, hutY + 1.55, hutZ + 1.25]); // porch lantern
  spawn(engine, cube(1.9, 0.09, 0.85), MAT.wood(), [hutX, hutY + 0.32, hutZ + 1.35]); // porch deck
  for (const px of [-0.85, 0.85]) spawn(engine, cylinder(0.06, 1.15, 7), trunk, [hutX + px, hutY + 0.9, hutZ + 1.68]);
  spawn(engine, cube(2.0, 0.07, 0.95), roofMat, [hutX, hutY + 1.52, hutZ + 1.42], { rotation: [0.16, 0, 0, 0.987] });
  spawn(engine, cube(0.62, 0.62, 0.62), MAT.wood(), [hutX + 1.75, hutY + 0.31, hutZ + 0.9], { rotation: yawQuat(0.4) });
  spawn(engine, cube(0.48, 0.48, 0.48), MAT.wood({ color: [0.5, 0.33, 0.17] }), [hutX + 1.8, hutY + 0.86, hutZ + 0.85], { rotation: yawQuat(-0.25) });
  spawn(engine, cylinder(0.3, 0.72, 12), MAT.wood({ color: [0.42, 0.27, 0.14] }), [hutX - 1.7, hutY + 0.36, hutZ + 0.7]); // barrel
  for (let i = 0; i < 5; i++) { // split-rail fence curving away from the hut
    const fx = hutX - 2.2 - i * 1.05, fz = hutZ + 1.9 + Math.sin(i * 0.9) * 0.35;
    const fy = heightAt(fx, fz);
    spawn(engine, cube(0.11, 0.85, 0.11), trunk, [fx, fy + 0.42, fz]);
    if (i < 4) spawn(engine, cube(1.1, 0.09, 0.07), trunk, [fx - 0.52, fy + 0.62, fz + 0.12], { rotation: yawQuat(0.22) });
  }

  // Dock: planks marching from the beach into the water on paired posts,
  // aligned to one heading so it reads as built, not scattered.
  const dockDir = [0.72, 0.69];
  const dockYaw = Math.atan2(dockDir[0], dockDir[1]);
  for (let i = 0; i < 8; i++) {
    const px = 7.1 + dockDir[0] * i * 0.92, pz = 6.1 + dockDir[1] * i * 0.92;
    spawn(engine, cube(1.7, 0.09, 0.78), MAT.wood({ color: [0.48, 0.33, 0.19] }), [px, 0.34, pz], { rotation: yawQuat(dockYaw) });
    if (i % 2 === 0) {
      for (const side of [-0.72, 0.72]) {
        spawn(engine, cylinder(0.085, 1.25, 8), trunk,
          [px + Math.cos(dockYaw) * side, -0.1, pz - Math.sin(dockYaw) * side]);
      }
    }
  }
  // stepping-stone path, hut porch to dock head, following the slope
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const px = -4.2 + u * 12.2, pz = 5.1 + u * 2.1 + Math.sin(u * 5.2) * 0.4;
    spawn(engine, cylinder(0.44 - u * 0.1, 0.1, 9), rock, [px, heightAt(px, pz) + 0.05, pz], { rotation: yawQuat(u * 2.4) });
  }
  // distant sailboat silhouette against the sunset — scale + story
  const boat = [];
  const hull = spawn(engine, cube(2.6, 0.5, 0.7), MAT.wood({ color: [0.16, 0.09, 0.05] }), [-21, -0.12, -15], { rotation: yawQuat(0.5) });
  const mast = spawn(engine, cylinder(0.045, 3.4, 6), trunk, [-21, 1.55, -15]);
  const sail = spawn(engine, cone(1.05, 2.9, 4), material({ color: [0.97, 0.9, 0.8], roughness: 0.9, emissive: [0.55, 0.33, 0.2], emissiveIntensity: 0.4 }),
    [-20.55, 1.6, -14.75], { rotation: yawQuat(0.5), scale: [1, 1, 0.16] });
  boat.push(hull, mast, sail);
  const boatBase = boat.map((e) => [...e.position]);
  // drifting pollen motes catching the last light
  const moteMat = material({ color: [1, 0.85, 0.55], roughness: 1, emissive: [1, 0.7, 0.35], emissiveIntensity: 0.9 });
  const motes = [];
  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI * 2, r = 2 + rand() * 10;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const e = spawn(engine, flowerGeo, moteMat, [x, heightAt(x, z) + 0.7 + rand() * 1.6, z], { scale: [0.55, 0.55, 0.55] });
    motes.push({ e, base: [...e.position], phase: rand() * 6.28 });
  }
  onDemoFrame(engine, (dt, t) => {
    sea.position = [0, -0.38 + Math.sin(t * 0.55) * 0.045, 0];
    const breathe = 1 + Math.sin(t * 0.55) * 0.012; // foam collar inhales with the swell
    foam.scale = [breathe, 0.3, breathe];
    boat.forEach((e, i) => {
      e.position = [boatBase[i][0] + Math.sin(t * 0.07) * 1.6, boatBase[i][1] + Math.sin(t * 0.8 + i) * 0.07, boatBase[i][2]];
    });
    for (const c of clouds) {
      const x = ((c.x + t * c.speed + 48) % 96) - 48;
      c.e.position = [x, c.e.position[1], c.e.position[2]];
    }
    for (const m of motes) {
      m.e.position = [m.base[0] + Math.sin(t * 0.4 + m.phase) * 0.5,
        m.base[1] + Math.sin(t * 0.7 + m.phase * 2) * 0.22,
        m.base[2] + Math.cos(t * 0.33 + m.phase) * 0.5];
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
  // Authored in linear HDR: ACES+gamma lifts these hard, so the horizon
  // violet stays deep (the old [0.28,0.05,0.34] rendered as a flat bright
  // magenta slab). Fog agrees with the horizon so monoliths melt into it.
  s.sky = { top: [0.002, 0.008, 0.045], bottom: [0.055, 0.01, 0.11], sun: [0.4, 0.75, 1], sunIntensity: 0.7, stars: 0.9 };
  s.fog = { density: 0.0038, color: [0.03, 0.012, 0.06] };
  s.background = [0.004, 0.003, 0.012];
  engine.addLight('sun', { color: [0.6, 0.82, 1], intensity: 1.5, direction: [-0.45, 0.85, -0.25] });
  engine.addLight('ambient', { color: [0.25, 0.35, 0.9], intensity: 0.4 });
  const floor = principled(MAT.obsidian({ color: [0.028, 0.034, 0.05], roughness: 0.18 }),
    { clearcoat: 0.8, clearcoatRoughness: 0.12, procedural: { type: 'checker', scale: 24, strength: 0.22, colors: [[0.022, 0.026, 0.04], [0.04, 0.046, 0.066]] } });
  const steel = principled(MAT.armor(), { anisotropy: 0.5 });
  const cyan = MAT.neon({ emissive: [0.1, 0.95, 1], emissiveIntensity: 1.65 });
  const magenta = MAT.neon({ emissive: [1, 0.15, 0.75], emissiveIntensity: 1.65 });
  const gold = principled(MAT.gold(), { anisotropy: 0.65 });
  spawn(engine, plane(38, 38, 4), floor, [0, 0, 0]);
  spawn(engine, plane(17, 17, 1), MAT.obsidian({ roughness: 0.06 }), [0, 0.01, 0]); // glossy inlay
  for (let i = -3; i <= 3; i++) {
    spawn(engine, cube(0.065, 0.02, 15), i % 2 ? cyan : magenta, [i * 2.1, 0.025, 0]);
    spawn(engine, cube(15, 0.02, 0.065), i % 2 ? magenta : cyan, [0, 0.025, i * 2.1]);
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
  const knot = spawn(engine, torusKnot(1.15, 0.3, 160, 12), material({ color: [0.9, 0.5, 0.15], metallic: 1, roughness: 0.22, emissive: [1, 0.15, 0.75], emissiveIntensity: 0.55 }), [0, 4.5, 0]);
  // Marathon recovery visual leap: energy beam through the knot, holo
  // panels between pillars, backdrop monoliths, floating shards — the
  // arena reads as a powered place, not an empty platform in a void.
  const beamMat = material({ color: [0.1, 0.7, 1], emissive: [0.1, 0.8, 1], emissiveIntensity: 1.2, opacity: 0.07, roughness: 0.1 });
  spawn(engine, cylinder(0.55, 11, 20), beamMat, [0, 5.5, 0]);
  spawn(engine, cylinder(1.5, 0.5, 24), beamMat, [0, 0.55, 0]);
  const panelCyan = material({ color: [0.02, 0.2, 0.3], emissive: [0.1, 0.85, 1], emissiveIntensity: 0.85, opacity: 0.16, roughness: 0.15 });
  const panelMagenta = material({ color: [0.3, 0.02, 0.2], emissive: [1, 0.15, 0.75], emissiveIntensity: 0.7, opacity: 0.16, roughness: 0.15 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    if (Math.cos(a) > 0.1 && Math.sin(a) > 0.1) continue; // never block the default camera
    spawn(engine, cube(3.8, 2.0, 0.08), i % 2 ? panelCyan : panelMagenta,
      [Math.cos(a) * 15.8, 4.4, Math.sin(a) * 15.8], { rotation: yawQuat(-a + Math.PI / 2) });
    spawn(engine, cube(3.8, 0.09, 0.1), i % 2 ? magenta : cyan,
      [Math.cos(a) * 15.8, 5.45, Math.sin(a) * 15.8], { rotation: yawQuat(-a + Math.PI / 2) });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    const h = 9 + (i % 4) * 3.2;
    spawn(engine, cube(2.2, h, 2.2), MAT.carbon({ color: [0.03, 0.025, 0.07], roughness: 0.5 }),
      [Math.cos(a) * 27, h / 2 - 0.4, Math.sin(a) * 27], { rotation: yawQuat(-a + 0.3) });
    spawn(engine, cube(0.12, h * 0.7, 0.08), i % 2 ? cyan : magenta,
      [Math.cos(a) * 25.8, h / 2, Math.sin(a) * 25.8], { rotation: yawQuat(-a + Math.PI / 2) });
  }
  const arenaRand = rng(909);
  for (let i = 0; i < 26; i++) {
    const a = arenaRand() * Math.PI * 2, r = 6.5 + arenaRand() * 7;
    spawn(engine, cone(0.13 + arenaRand() * 0.16, 0.7 + arenaRand() * 0.8, 6),
      i % 3 === 0 ? gold : i % 2 ? cyan : magenta,
      [Math.cos(a) * r, 1.2 + arenaRand() * 5.2, Math.sin(a) * r], { rotation: [Math.PI, 0, 0, 0] });
  }
  // backdrop gate: one huge violet ring on the horizon axis gives the
  // colonnade something to frame; thin gold echo keeps it architectural.
  spawn(engine, torus(11, 0.13, 96, 10), MAT.neon({ emissive: [0.45, 0.3, 1], emissiveIntensity: 1.3 }), [0, 6.4, -17], { rotation: tiltX(Math.PI / 2) });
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
  s.sky = { top: [0.004, 0.004, 0.03], bottom: [0.22, 0.03, 0.26], sun: [0.8, 0.4, 1], sunIntensity: 0.8, stars: 0.5 };
  s.fog = { density: 0.0028, color: [0.07, 0.015, 0.1] };
  s.background = [0.003, 0.001, 0.008];
  engine.addLight('sun', { color: [0.5, 0.48, 1], intensity: 0.95, direction: [-0.35, 0.8, -0.3] });
  engine.addLight('ambient', { color: [0.55, 0.3, 0.9], intensity: 0.42 });
  const road = principled(MAT.obsidian({ color: [0.014, 0.015, 0.026], roughness: 0.07 }),
    { clearcoat: 1, clearcoatRoughness: 0.06 }); // wet asphalt mirror
  const building = MAT.carbon({ color: [0.055, 0.045, 0.09], roughness: 0.5 });
  const building2 = MAT.obsidian({ color: [0.045, 0.03, 0.07], roughness: 0.38 });
  const winCyan = MAT.neon({ emissive: [0.1, 0.9, 1], emissiveIntensity: 1.5 });
  const winPink = MAT.neon({ emissive: [1, 0.1, 0.6], emissiveIntensity: 1.5 });
  const signGreen = MAT.neon({ emissive: [0.2, 1, 0.45], emissiveIntensity: 1.9 });
  const signGold = MAT.neon({ emissive: [1, 0.72, 0.2], emissiveIntensity: 1.8 });
  spawn(engine, plane(18, 76, 2), road, [0, 0, 0]);
  spawn(engine, plane(3.4, 9, 1), MAT.obsidian({ roughness: 0.03 }), [1.8, 0.012, -6]); // puddle sheen
  spawn(engine, plane(2.6, 7, 1), MAT.obsidian({ roughness: 0.03 }), [-2.2, 0.012, 4]);
  const flicker = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 7;
      const h = 5 + ((i * 37) % 9);
      spawn(engine, cube(4.5, h, 5.5), (i + (side > 0 ? 1 : 0)) % 2 ? building : building2, [side * 8.5, h / 2, z]);
      spawn(engine, cube(4.7, 0.1, 5.7), i % 2 ? winCyan : winPink, [side * 8.5, h + 0.05, z]); // roofline trim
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
  spawn(engine, cube(0.15, 0.14, 64), winCyan, [2.6, 0.12, 0]);
  spawn(engine, cube(0.15, 0.14, 64), winPink, [-2.6, 0.12, 0]);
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
  // Marathon recovery visual leap: sky bridges, giant sign slabs, hover
  // traffic with light trails, moon + skyline — a lived-in district.
  const bridgeMat = MAT.carbon({ color: [0.04, 0.035, 0.08], roughness: 0.45 });
  for (const z of [-26, -10, 6]) {
    spawn(engine, cube(13.4, 0.5, 1.6), bridgeMat, [0, 7.6, z]);
    spawn(engine, cube(13.4, 0.09, 0.12), z === -10 ? winPink : winCyan, [0, 7.28, z + 0.82]);
    spawn(engine, cube(13.4, 0.09, 0.12), z === -10 ? winCyan : winPink, [0, 7.28, z - 0.82]);
    for (let i = 0; i < 7; i++) spawn(engine, icosphere(0.09, 0), bulbMats[i % 4], [-5.4 + i * 1.8, 7.05, z]);
  }
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const z = -27 + i * 15;
      const slabMat = [winPink, signGold, winCyan, signGreen][(i + (side > 0 ? 2 : 0)) % 4];
      spawn(engine, cube(0.14, 3.6, 1.15), slabMat, [side * 6.05, 5.4, z]);
      spawn(engine, cube(0.18, 3.85, 0.14), bridgeMat, [side * 6.05, 5.4, z - 0.65]);
      spawn(engine, cube(0.18, 3.85, 0.14), bridgeMat, [side * 6.05, 5.4, z + 0.65]);
    }
  }
  const hoverBody = principled(MAT.chrome(), { anisotropy: 0.5 });
  const hovers = [];
  for (let i = 0; i < 5; i++) {
    const lane = i % 2 ? 1.7 : -1.7;
    const y = 1.15 + (i % 3) * 0.55;
    const z = -24 + i * 11;
    const body = spawn(engine, capsule(0.42, 1.5, 14, 6), hoverBody, [lane, y, z], { rotation: tiltX(Math.PI / 2) });
    const glow = spawn(engine, cube(0.7, 0.07, 2.1), i % 2 ? winCyan : winPink, [lane, y - 0.42, z]);
    const trail = spawn(engine, cube(0.16, 0.05, 4.6), i % 2 ? winPink : winCyan, [lane, y - 0.18, z + (i % 2 ? 3.4 : -3.4)]);
    hovers.push({ parts: [body, glow, trail], lane, y, z, dir: i % 2 ? -1 : 1, speed: 2.2 + i * 0.35 });
  }
  spawn(engine, uvSphere(3.4, 32, 22), material({ color: [0.75, 0.8, 0.95], emissive: [0.55, 0.62, 0.9], emissiveIntensity: 0.85, roughness: 0.9 }), [-13, 15, -52]);
  for (let i = 0; i < 10; i++) {
    const h = 10 + (i % 4) * 4.5;
    spawn(engine, cube(4.2, h, 4.2), bridgeMat, [-24 + i * 5.4, h / 2, -50 - (i % 3) * 4]);
    spawn(engine, cube(4.3, 0.12, 4.3), i % 2 ? winCyan : winPink, [-24 + i * 5.4, h + 0.06, -50 - (i % 3) * 4]);
  }
  for (let i = 0; i < 5; i++) {
    engine.addLight('point', { color: i % 2 ? [0.1, 0.9, 1] : [1, 0.15, 0.7], intensity: 24, range: 19, position: [(i % 2 ? 3 : -3), 3.5, -20 + i * 10] });
  }
  engine.addLight('point', { color: [0.35, 0.9, 1], intensity: 22, range: 15, position: [0, 5.6, -14] });
  onDemoFrame(engine, (dt, t) => {
    holo.rotation = [0, Math.sin(t * 0.6) * 0.8, 0, Math.cos(t * 0.6)];
    holo.position = [0, 5.6 + Math.sin(t * 1.1) * 0.18, -14];
    for (const m of flicker) m.emissiveIntensity = (Math.sin(t * 23) > 0.86 ? 0.45 : 1.9); // one faulty sign
    for (const hv of hovers) {
      const span = 58;
      const zz = ((hv.z + hv.dir * t * hv.speed + span / 2) % span + span) % span - span / 2;
      const bob = Math.sin(t * 2.1 + hv.z) * 0.07;
      hv.parts[0].position = [hv.lane, hv.y + bob, zz];
      hv.parts[1].position = [hv.lane, hv.y - 0.42 + bob, zz];
      hv.parts[2].position = [hv.lane, hv.y - 0.18 + bob, zz - hv.dir * 3.4];
    }
  });
  engine.setCamera({ target: [0, 2.4, -10], dist: 19, yaw: 0.13, pitch: 0.12, fov: 58 });
}

// ---------------------------------------------------------------- asteroids
function asteroids(engine) {
  const s = engine.scene;
  const rand = rng(777);
  // Hard vacuum key from upper left, violet nebula glow low in frame,
  // magenta rim from behind-right and a whisper of cyan fill opposite.
  s.sky = { top: [0.004, 0.006, 0.035], bottom: [0.14, 0.03, 0.22], sun: [1, 0.9, 0.75], sunIntensity: 2.6, stars: 1 };
  s.fog = { density: 0.0006, color: [0.07, 0.03, 0.13] };
  s.background = [0.002, 0.002, 0.01];
  engine.addLight('sun', { color: [1, 0.9, 0.75], intensity: 3.4, direction: [-0.68, 0.48, 0.18] });
  engine.addLight('ambient', { color: [0.2, 0.3, 0.8], intensity: 0.16 });
  engine.addLight('point', { color: [1, 0.25, 0.75], intensity: 30, range: 30, position: [14, 3, -10] }); // magenta rim
  engine.addLight('point', { color: [0.15, 0.7, 1], intensity: 14, range: 26, position: [-13, -3, 6] }); // cyan bounce
  // flat-shaded facets: asteroids must read as broken rock, not potatoes
  const rock = principled(MAT.rock({ color: [0.36, 0.33, 0.34], roughness: 0.85, metallic: 0.08, flat: true }),
    { procedural: { type: 'voronoi', scale: 1.7, strength: 0.6, detail: 3, flat: 1, colors: [[0.13, 0.12, 0.16], [0.52, 0.49, 0.52]] } });
  const rock2 = principled(MAT.rock({ color: [0.2, 0.19, 0.26], roughness: 0.95, flat: true }),
    { procedural: { type: 'voronoi', scale: 1.4, strength: 0.6, detail: 3, flat: 1, colors: [[0.09, 0.09, 0.14], [0.34, 0.33, 0.42]] } });
  const crystal = principled(MAT.neon({ emissive: [0.1, 0.8, 1], emissiveIntensity: 1.85 }), { transmission: 0.35, clearcoat: 0.8, ior: 1.6, procedural: { type: 'noise', scale: 2, strength: 0.25, flat: 1, colors: [[0.01, 0.1, 0.16], [0.05, 0.3, 0.42]] } });
  const crystalGold = principled(MAT.neon({ emissive: [1, 0.72, 0.2], emissiveIntensity: 1.85 }), { clearcoat: 0.8, ior: 1.6, procedural: { type: 'noise', scale: 2, strength: 0.25, flat: 1, colors: [[0.16, 0.09, 0.02], [0.42, 0.28, 0.06]] } });
  const planet = principled(material({ color: [0.55, 0.26, 0.13], roughness: 0.68, metallic: 0.05, emissive: [0.3, 0.11, 0.04], emissiveIntensity: 1.1 }), { sheen: 0.3, procedural: { type: 'ramp', scale: 0.32, strength: 0.55, detail: 4, contrast: 1.35, colors: [[0.38, 0.16, 0.09], [0.78, 0.47, 0.27]] } });
  spawn(engine, uvSphere(7.2, 48, 32), planet, [-15, 4.5, -25]);
  // cloud bands hugging the sphere + a thin atmosphere shell for the rim
  spawn(engine, torus(7.05, 0.4, 64, 10), material({ color: [0.92, 0.68, 0.46], roughness: 0.85 }), [-15, 5.9, -25], { scale: [1, 0.42, 1] });
  spawn(engine, torus(6.9, 0.32, 64, 10), material({ color: [0.5, 0.24, 0.15], roughness: 0.85 }), [-15, 2.6, -25], { scale: [1, 0.42, 1] });
  spawn(engine, torus(7.45, 0.07, 72, 8), MAT.neon({ emissive: [0.35, 0.6, 1], emissiveIntensity: 1.1 }), [-15, 4.5, -25], { rotation: tiltX(Math.PI / 2.3) }); // atmosphere rim
  spawn(engine, uvSphere(1.9, 32, 22), material({ color: [0.68, 0.7, 0.76], emissive: [0.2, 0.22, 0.3], emissiveIntensity: 0.5, roughness: 0.95 }), [19, 9, -22]); // pale moon, counterweight
  spawn(engine, torus(10.8, 0.55, 72, 8), MAT.gold({ color: [0.85, 0.66, 0.42], roughness: 0.55, emissive: [0.3, 0.18, 0.05], emissiveIntensity: 0.45 }), [-15, 4.5, -25],
    { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
  spawn(engine, torus(12.7, 0.2, 72, 6), material({ color: [0.92, 0.78, 0.58], emissive: [0.35, 0.24, 0.1], emissiveIntensity: 0.5, roughness: 0.85 }), [-15, 4.5, -25],
    { rotation: [0.35, 0.2, 0, 0.91], scale: [1, 1, 0.35] });
  // Marathon recovery visual leap: nebula washes, a comet, sun glow.
  // (nebula washes tried and cut: transparent shells darkened the planet)
  spawn(engine, uvSphere(2.6, 24, 16), material({ color: [1, 0.9, 0.7], emissive: [1, 0.85, 0.55], emissiveIntensity: 2.2, roughness: 1 }), [-30, 16, -40]);
  const cometHead = spawn(engine, icosphere(0.55, 1), material({ color: [0.8, 0.95, 1], emissive: [0.5, 0.9, 1], emissiveIntensity: 2.4, roughness: 0.4 }), [13, 8.5, -18]);
  const cometTail = spawn(engine, cone(0.85, 7.5, 14), material({ color: [0.2, 0.7, 1], emissive: [0.15, 0.65, 1], emissiveIntensity: 1.3, opacity: 0.34, roughness: 0.6 }), [16.6, 10.1, -18], { rotation: [0, 0, 0.72, 0.69] });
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
    spawn(engine, cone(0.17, 0.95, 6), i % 3 === 0 ? crystalGold : crystal, [x, y, z], { rotation: [0.25, 0, 0.2, 0.96] });
    if (i % 3 === 0) engine.addLight('point', { color: [0.1, 0.8, 1], intensity: 11, range: 8, position: [x, y, z] });
  }
  // hero foreground rock, low in frame — depth cue the belt alone lacks
  const hero = spawn(engine, icosphere(1.7, 1), rock2, [9.5, -1.6, 6.5], { scale: [1.25, 0.85, 1], rotation: [0.3, 0.5, 0.1, 0.85] });
  spawn(engine, cone(0.24, 1.15, 6), crystal, [8.7, -0.45, 6.9], { rotation: [0.2, 0, 0.35, 0.93] });
  spawn(engine, cone(0.34, 1.9, 6), crystal, [10.4, -0.2, 6.1], { rotation: [0.15, 0, -0.3, 0.95] });
  spawn(engine, cone(0.26, 1.45, 6), crystalGold, [9.9, -0.55, 7.4], { rotation: [0.3, 0, 0.42, 0.9] });
  spawn(engine, cone(0.2, 1.1, 6), crystal, [8.2, -0.75, 5.9], { rotation: [-0.2, 0, 0.5, 0.86] });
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
    const cx = 13 - ((t * 0.55) % 9);
    cometHead.position = [cx, 8.5 + (13 - cx) * 0.22, -18];
    cometTail.position = [cx + 3.6, 10.1 + (13 - cx) * 0.22, -18];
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
  // Golden hour (marathon recovery): deep blue zenith, hot amber horizon,
  // low warm key raking long shadows — the garden glows instead of washing.
  s.sky = { top: [0.008, 0.05, 0.26], bottom: [0.92, 0.42, 0.16], sun: [1, 0.66, 0.34], sunIntensity: 4.4, stars: 0 };
  s.fog = { density: 0.0032, color: [0.52, 0.34, 0.26] };
  s.background = [0.42, 0.34, 0.42];
  engine.addLight('sun', { color: [1, 0.68, 0.4], intensity: 3.6, direction: [0.55, 0.78, -0.35] });
  engine.addLight('hemisphere', { color: [0.38, 0.52, 0.95], intensity: 0.5 });
  engine.addLight('point', { color: [1, 0.85, 0.65], intensity: 10, range: 22, position: [0, 2.6, 9.5] }); // warm bounce fill

  const stone = principled(material({ color: [0.4, 0.36, 0.32], roughness: 0.42, metallic: 0.02 }),
    { clearcoat: 0.35, procedural: { type: 'noise', scale: 1.4, strength: 0.34, colors: [[0.42, 0.38, 0.33], [0.66, 0.6, 0.52]] } });
  const marble = principled(MAT.marble(),
    { clearcoat: 0.6, clearcoatRoughness: 0.15, sheen: 0.25, procedural: { type: 'noise', scale: 2.4, strength: 0.42, detail: 4, colors: [[0.82, 0.84, 0.9], [0.97, 0.97, 0.98]] } });
  const ceramic = principled(MAT.ceramic({ color: [0.94, 0.92, 0.88] }), { clearcoat: 0.8 });
  const copper = principled(MAT.copper(), { anisotropy: 0.6 });
  const gold = principled(MAT.gold(), { anisotropy: 0.65 });
  const chrome = principled(MAT.chrome(), { anisotropy: 0.4 });
  const wood = MAT.wood({ color: [0.4, 0.25, 0.13] });
  const hedge = principled(MAT.foliage({ color: [0.02, 0.14, 0.05], roughness: 0.95, flat: true }), { sheen: 0.5, subsurface: 0.22, procedural: { type: 'noise', scale: 2.6, strength: 0.5, detail: 3, flat: 0.8, colors: [[0.01, 0.08, 0.03], [0.045, 0.26, 0.09]] } });
  const autumn = principled(MAT.foliage({ color: [0.55, 0.2, 0.05], roughness: 0.95, flat: true }), { sheen: 0.5, subsurface: 0.25, procedural: { type: 'noise', scale: 2.4, strength: 0.5, detail: 3, flat: 0.8, colors: [[0.42, 0.12, 0.03], [0.78, 0.34, 0.08]] } });
  const lawn = principled(MAT.foliage({ color: [0.012, 0.075, 0.028], roughness: 1 }), { sheen: 0.4, subsurface: 0.12, procedural: { type: 'noise', scale: 2.8, strength: 0.55, detail: 4, horizon: 1, colors: [[0.008, 0.045, 0.018], [0.028, 0.14, 0.045]] } });
  const soil = material({ color: [0.16, 0.1, 0.06], roughness: 1 });
  const terracotta = principled(material({ color: [0.62, 0.3, 0.17], roughness: 0.8 }), { sheen: 0.3 });
  const poolWater = principled(MAT.water({ color: [0.02, 0.3, 0.42], roughness: 0.03, opacity: 0.9 }),
    { clearcoat: 1, clearcoatRoughness: 0.05, transmission: 0.4, ior: 1.33, procedural: { type: 'noise', scale: 1.1, strength: 0.4, wave: 0.55, colors: [[0.01, 0.16, 0.26], [0.05, 0.4, 0.52]] } });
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
  spawn(engine, plane(150, 150, 1), lawn, [0, -0.36, 0]);
  // distant tree line: the lawn ends in a hazy wood, not a green slab edge
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rand() * 0.14;
    const r = 33 + rand() * 13;
    const tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    const th = 3.2 + rand() * 2.6;
    spawn(engine, cylinder(0.28, th, 7), wood, [tx, th / 2 - 0.3, tz]);
    spawn(engine, icosphere(2 + rand() * 1.5, 1), i % 4 === 1 ? autumn : hedge, [tx, th + 1.1, tz], { scale: [1.15, 0.85, 1.15], rotation: yawQuat(rand() * 3) });
    spawn(engine, icosphere(1.3 + rand(), 1), i % 5 === 2 ? autumn : hedge, [tx + 1.4, th + 0.4, tz + 0.6], { scale: [1, 0.8, 1], rotation: yawQuat(rand() * 3) });
  }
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
    spawn(engine, icosphere(2.1, 1), tx === 0 ? autumn : hedge, [tx, 4.9, -10.6], { scale: [1.1, 0.85, 1.1], rotation: yawQuat(tx) });
    spawn(engine, icosphere(1.35, 1), hedge, [tx - 1.15, 4.25, -10.35], { scale: [1, 0.8, 1], rotation: yawQuat(tx * 2) });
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
    principled(material({ color: [0.95, 0.28, 0.45], emissive: [0.35, 0.06, 0.14], emissiveIntensity: 0.45, roughness: 0.65 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(material({ color: [0.98, 0.9, 0.78], emissive: [0.3, 0.22, 0.12], emissiveIntensity: 0.4, roughness: 0.65 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(material({ color: [0.98, 0.45, 0.12], emissive: [0.4, 0.14, 0.02], emissiveIntensity: 0.45, roughness: 0.65 }), { sheen: 0.7, subsurface: 0.4 }),
    principled(MAT.foliage({ color: [0.04, 0.3, 0.1] }), { sheen: 0.6, subsurface: 0.3 }),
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
  s.sky = { top: [0.004, 0.004, 0.03], bottom: [0.2, 0.03, 0.24], sun: [0.55, 0.8, 1], sunIntensity: 0.85, stars: 0.75 };
  s.fog = { density: 0.0055, color: [0.07, 0.015, 0.1] };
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
  spawn(engine, torus(4.35, 0.028, 96, 8), cyan, [0, 0.22, 0]);
  spawn(engine, torus(4.85, 0.02, 96, 8), magenta, [0, 0.2, 0]);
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
  // Marathon recovery visual leap: arena screen, light beams, underglow,
  // radial spokes, ember motes — a televised main event, not a dark disc.
  const screenMat = material({ color: [0.05, 0.02, 0.14], emissive: [0.3, 0.08, 0.65], emissiveIntensity: 0.45, opacity: 0.26, roughness: 0.2 });
  spawn(engine, cube(13.5, 5.6, 0.12), screenMat, [0, 4.1, -13.5]);
  spawn(engine, cube(13.5, 0.14, 0.14), cyan, [0, 6.95, -13.4]);
  spawn(engine, cube(13.5, 0.14, 0.14), magenta, [0, 1.25, -13.4]);
  for (let i = 0; i < 9; i++) spawn(engine, cube(0.1, 5.6, 0.1), i % 2 ? cyan : magenta, [-6 + i * 1.5, 4.1, -13.38]);
  const fightBeamCyan = material({ color: [0.1, 0.7, 1], emissive: [0.1, 0.8, 1], emissiveIntensity: 1.0, opacity: 0.05, roughness: 0.1 });
  const fightBeamMagenta = material({ color: [1, 0.15, 0.7], emissive: [1, 0.16, 0.72], emissiveIntensity: 1.0, opacity: 0.05, roughness: 0.1 });
  spawn(engine, cone(1.7, 8.5, 20), fightBeamCyan, [-4.6, 4.4, -4.6], { rotation: [0.32, 0, -0.32, 0.89] });
  spawn(engine, cone(1.7, 8.5, 20), fightBeamMagenta, [4.6, 4.4, -4.6], { rotation: [0.32, 0, 0.32, 0.89] });
  spawn(engine, torus(6.15, 0.09, 96, 8), magenta, [0, -0.02, 0]); // platform underglow
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spawn(engine, cube(3.1, 0.025, 0.13), i % 2 ? cyan : magenta,
      [Math.cos(a) * 2.7, 0.225, Math.sin(a) * 2.7], { rotation: yawQuat(-a) });
  }
  const emberMat = material({ color: [1, 0.6, 0.2], emissive: [1, 0.5, 0.12], emissiveIntensity: 1.8, roughness: 1 });
  const emberRand = rng(31337);
  for (let i = 0; i < 36; i++) {
    const a = emberRand() * Math.PI * 2, r = 2.5 + emberRand() * 6.5;
    spawn(engine, icosphere(0.03 + emberRand() * 0.045, 0), i % 3 ? emberMat : cyan,
      [Math.cos(a) * r, 0.4 + emberRand() * 4.6, Math.sin(a) * r]);
  }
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
  // Crystal shards, not black slabs: dark glass body, tinted emissive core
  // glow, flat facets so each one catches a hard rim highlight.
  const shardCyan = principled(MAT.neon({ emissive: [0.1, 0.85, 1], emissiveIntensity: 0.32 }),
    { clearcoat: 0.8, transmission: 0.25, procedural: { type: 'noise', scale: 2.4, strength: 0.3, flat: 1, colors: [[0.008, 0.05, 0.09], [0.03, 0.22, 0.32]] } });
  const shardMagenta = principled(MAT.neon({ emissive: [1, 0.16, 0.72], emissiveIntensity: 0.32 }),
    { clearcoat: 0.8, transmission: 0.25, procedural: { type: 'noise', scale: 2.4, strength: 0.3, flat: 1, colors: [[0.07, 0.01, 0.05], [0.3, 0.04, 0.2]] } });
  const shardGold = principled(MAT.gold(), { procedural: { type: 'noise', scale: 2.4, strength: 0.25, flat: 1, colors: [[0.45, 0.27, 0.08], [0.95, 0.62, 0.22]] } });
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, r = 7.6 + rand() * 4.6;
    const e = spawn(engine, cone(0.17 + rand() * 0.13, 0.8 + rand() * 0.5, 6),
      i % 4 === 0 ? shardGold : i % 2 ? shardCyan : shardMagenta,
      [Math.cos(a) * r, 1.6 + rand() * 4.0, Math.sin(a) * r], { rotation: [Math.PI, 0, 0, 0] });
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
