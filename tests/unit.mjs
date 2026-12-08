// Four.js — headless unit checks (no browser). Verifies math, geometry LOD,
// scene graph, physics and material guardrails against the built bundle.
import { createScene, material, math, geo, PhysicsWorld, Body, quat } from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

// math
check('num(NaN) falls back', math.num(NaN, 5) === 5);
check('num(Infinity) falls back', math.num(Infinity, 5) === 5);
check('vec3 sanitizes', JSON.stringify(math.vec3([NaN, Infinity, null], [1, 2, 3])) === '[1,2,3]');
const p = new Float32Array(16);
math.m4.perspective(p, NaN, 0, 0, -5);
check('perspective guards aspect/near/far', Array.from(p).every(Number.isFinite));
const inv = math.m4.invert(new Float32Array(16), math.m4.identity(new Float32Array(16)));
check('mat4 invert identity', Array.from(inv).every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-6));
check('quat normalize', Math.abs(Math.hypot(...quat.fromEulerDeg([30, 40, 50])) - 1) < 1e-6);

// geometry + LOD
const cube = geo.cube();
check('cube geometry', cube.indices.length === 36 && cube.positions.length === 72);
const knot = geo.torusKnot(0.4, 0.12, 64, 8);
const lod = geo.decimate(knot, 16);
check('decimation reduces triangles', !!lod && lod.indices.length < knot.indices.length, `${knot.indices.length} -> ${lod?.indices.length}`);
const lods = geo.buildLods(knot, 4);
check('buildLods creates levels', lods.length >= 2, `${lods.length} levels`);
const picked = geo.pickLod(knot, 1, 100);
check('pickLod selects a distant LOD', !!picked);

// scene
const scene = createScene();
const e = scene.add({ mesh: { geo: geo.cube(), material: material() }, position: [1, 2, 3] });
scene.evaluate();
check('scene world matrix', Math.abs(e.world[12] - 1) < 1e-6 && Math.abs(e.world[13] - 2) < 1e-6);
const aabb = scene.worldAABB(e);
check('world AABB', !!aabb && aabb[0][0] < 1 && aabb[1][0] > 1);
scene.remove(e);
check('scene remove disposes', scene.entities.size === 0);
const probes = scene.buildGI();
check('GI probes array', Array.isArray(probes));

// physics
const world = new PhysicsWorld({ gravity: [0, -9.81, 0] });
const floor = world.add({ shape: 'box', half: [10, 0.5, 10], pos: [0, -0.5, 0], dynamic: false });
const ball = world.add({ shape: 'sphere', radius: 0.5, pos: [0, 5, 0], dynamic: true, restitution: 0.1 });
for (let i = 0; i < 240; i++) world.step(1 / 60);
check('physics gravity + floor contact', ball.pos[1] > -0.2 && ball.pos[1] < 0.6, `y=${ball.pos[1].toFixed(3)}`);
check('physics sleeping', ball.sleeping === true);
const hit = world.raycast([0, 8, 0], [0, -1, 0], 20);
check('physics raycast', !!hit && hit.body === ball, hit ? `dist=${hit.distance.toFixed(2)}` : 'no hit');
check('physics no NaN', ball.pos.every(Number.isFinite) && ball.quat.every(Number.isFinite));

// material guardrails
const m = material({ color: '#ff0000', metalness: 0.5, emissiveI: 3, roughness: -2 });
const mClamp = material({ metallic: 9 });
check('material maps metalness', m.metallic === 0.5);
check('material maps emissiveI', m.emissiveIntensity === 3);
check('material clamps roughness', m.roughness === 0.02);
check('material clamps metallic', mClamp.metallic === 1);
check('material parses css color', m.color[0] === 1 && m.color[1] === 0 && m.color[2] === 0);

console.log(`\n${pass}/${pass + fail} unit checks passed`);
if (fail) process.exit(1);
