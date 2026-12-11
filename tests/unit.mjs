// Four.js — headless unit checks (no browser). Verifies math, geometry LOD,
// scene graph, physics and material guardrails against the built bundle.
import { createScene, material, math, geo, PhysicsWorld, Body, quat, VERSION, InputManager, NetSession, LoopbackTransport, BroadcastChannelTransport, encodePlayerState, decodePlayerState, CoOpGame } from '../dist/four.js';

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

// v1.3.0 — collision fixes: clean resting contact + CCD (no tunneling)
{
  const wRest = new PhysicsWorld({ gravity: [0, -9.81, 0] });
  wRest.add({ shape: 'box', half: [10, 0.5, 10], pos: [0, -0.5, 0], dynamic: false });
  const ballRest = wRest.add({ shape: 'sphere', radius: 0.5, pos: [0, 1, 0], dynamic: true, restitution: 0.2 });
  for (let i = 0; i < 240; i++) wRest.step(1 / 60);
  check('sphere rests ON the floor surface (was embedding 0.22 deep)', Math.abs(ballRest.pos[1] - 0.5) < 0.02, `y=${ballRest.pos[1].toFixed(4)}`);
  check('resting sphere actually sleeps', ballRest.sleeping === true);

  const wWall = new PhysicsWorld({ gravity: [0, 0, 0] });
  wWall.add({ shape: 'box', half: [0.5, 3, 3], pos: [5, 0, 0], dynamic: false });
  const slider = wWall.add({ shape: 'sphere', radius: 0.5, pos: [0, 0, 0], dynamic: true, vel: [8, 0, 0], restitution: 0, linearDamping: 0, angularDamping: 0 });
  for (let i = 0; i < 120; i++) wWall.step(1 / 60);
  check('sphere dead-stops at the wall face (was embedding 0.2 deep)', Math.abs(slider.pos[0] - 4.0) < 0.02, `x=${slider.pos[0].toFixed(4)}`);

  const wCcd = new PhysicsWorld({ gravity: [0, 0, 0] });
  wCcd.add({ shape: 'box', half: [0.15, 2, 2], pos: [0, 0, 0], dynamic: false });
  const fast = wCcd.add({ shape: 'sphere', radius: 0.5, pos: [-8, 0, 0], dynamic: true, vel: [40, 0, 0], restitution: 0.5, linearDamping: 0, ccd: true });
  let crossed = false;
  for (let i = 0; i < 20; i++) { wCcd.step(1 / 60); if (fast.pos[0] > 0.35) { crossed = true; break; } }
  check('CCD body never tunnels through a thin wall', !crossed, `x=${fast.pos[0].toFixed(3)} vx=${fast.vel[0].toFixed(2)}`);

  const wNoCcd = new PhysicsWorld({ gravity: [0, 0, 0] });
  wNoCcd.add({ shape: 'box', half: [0.15, 2, 2], pos: [0, 0, 0], dynamic: false });
  const fast2 = wNoCcd.add({ shape: 'sphere', radius: 0.5, pos: [-8, 0, 0], dynamic: true, vel: [40, 0, 0], restitution: 0.5, linearDamping: 0 });
  let tunneled = false;
  for (let i = 0; i < 20; i++) { wNoCcd.step(1 / 60); if (fast2.pos[0] > 0.35) { tunneled = true; break; } }
  check('non-CCD fast body still tunnels (CCD is opt-in and works)', tunneled === true);
}

// material guardrails
const m = material({ color: '#ff0000', metalness: 0.5, emissiveI: 3, roughness: -2 });
const mClamp = material({ metallic: 9 });
check('material maps metalness', m.metallic === 0.5);
check('material maps emissiveI', m.emissiveIntensity === 3);
check('material clamps roughness', m.roughness === 0.02);
check('material clamps metallic', mClamp.metallic === 1);
check('material parses css color', m.color[0] === 1 && m.color[1] === 0 && m.color[2] === 0);

// v1.1.0+ — input / net / co-op surface
{
  check('v1.3.0 version bump', VERSION === '1.3.0');
  const im = new InputManager();
  check('input manager headless-safe', im.enabled === false);
  im.press('KeyW');
  const snap = im.snapshot(1);
  check('input snapshot up bit', InputManager.decode(snap).down('up'));
  im.release('KeyW');
  const enc = encodePlayerState('p', [1, 2, 3], 1, 0);
  check('player state encode', enc.length === 6 && decodePlayerState(enc).pos.every(Number.isFinite));
  const [ta, tb] = LoopbackTransport.pair();
  const s1 = new NetSession({ transport: ta, host: true, inputRate: 1000, snapRate: 1000 });
  const s2 = new NetSession({ transport: tb, host: false, inputRate: 1000, snapRate: 1000 });
  s1.start(); s2.start();
  check('net session handshake', s1.players.size === 2 && s2.players.size === 2);
  const bc = new BroadcastChannelTransport('unit');
  check('broadcast transport headless-safe', typeof bc.supported === 'boolean');
  bc.close();
  const coop = new CoOpGame({ scene: createScene(), camera: null, audio: {}, burst() {}, setCamera() {}, spawn: (o) => createScene().add(o), remove() {} }, { bots: 1, crystals: 3 });
  check('co-op game headless build', coop.crystals.length === 3 && coop.players.length === 1);
  coop.update(1 / 60);
  check('co-op world hash stable', /^[0-9a-f]{8}$/.test(coop.worldHash()));
}

console.log(`\n${pass}/${pass + fail} unit checks passed`);
if (fail) process.exit(1);
