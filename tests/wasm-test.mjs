// Four.js — Wasm speed core tests (headless). Verifies the shared-memory
// ABI, bit-identical physics parity, graceful fallback, and the arena helpers.
// The wasm binary is optional BY DESIGN: where it is absent (CI runners
// without cargo), this suite verifies the pure-JS fallback path instead.
import { WasmCore, loadWasmCore, wasmStatus, PhysicsWorld, Body, setWasmPhysicsCore, math } from '../dist/four.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

// ---- shared fixtures (defined before the load gate so the binary-absent
// fallback path below can use them) ----
const siege = await import('../examples/siege/game-core.js');
const mkWorld = () => {
  const w = new PhysicsWorld({ gravity: [0, -9.81, 0], iterations: 4 });
  w.add({ shape: 'box', half: [20, 0.5, 20], pos: [0, -0.5, 0], dynamic: false });
  for (let i = 0; i < 30; i++) {
    w.add({ shape: 'sphere', radius: 0.4, pos: [(i % 8) * 0.9 - 3, 2 + i * 0.8, (i / 8 | 0) * 0.9], dynamic: true, vel: [(i % 3) - 1, 0, 0.2], restitution: 0.3, linearDamping: 0.02, angularDamping: 0.1 });
    w.add({ shape: 'box', half: [0.3, 0.3, 0.3], pos: [-2 + (i % 5), 3 + i * 0.7, 1], dynamic: true, mass: 2, friction: 0.8, restitution: 0.1, linearDamping: 0.14, angularDamping: 0.8, frozen: i % 3 === 0, mortar: 5 });
  }
  return w;
};

// ---- load + status ----
const core = await loadWasmCore();
if (!core?.available) {
  // The wasm binary is optional BY DESIGN (crates may be absent — e.g. CI
  // runners without cargo, or a checkout without dist/four_core.wasm). The
  // graceful-degradation path IS the contract: verify the pure-JS engine
  // still runs correctly with the core disabled.
  console.log('NOTE: dist/four_core.wasm not present — verifying the pure-JS fallback path. (Full wasm parity runs where the binary exists: node scripts/build-wasm.mjs first.)');
  const w = mkWorld();
  for (let s = 0; s < 120; s++) w.step(1 / 60);
  check('JS fallback: engine runs cleanly without the wasm core', w.bodies.every((b) => b.pos.every(Number.isFinite)) && w.wasmTicks === 0);
  const g2 = siege.createSiegeGame({});
  let guard = 0;
  while (!g2.state.done && guard < 20000) { g2.tick(); guard++; }
  check('JS fallback: siege sim completes deterministically', g2.state.done && g2.state.destroyed === 89 && Math.round(g2.state.score) === 11900, `ticks=${g2.state.tick} destroyed=${g2.state.destroyed} score=${Math.round(g2.state.score)}`);
  console.log(`\nwasm core: ${pass} passed, ${fail} failed (parity suite skipped — binary absent)`);
  process.exit(fail ? 1 : 0);
}
check('wasm core loads and passes its self-test', !!core && core.available, core ? `v${(core.version / 1000).toFixed(1)} ABI ${core.abi}` : 'unavailable');
const status = wasmStatus();
check('wasmStatus reports enabled', status.enabled === true && status.abi === 1, JSON.stringify(status));

// ---- shared-memory alloc / views ----
const reg = core.allocRegion(Float64Array, 9);
check('allocRegion returns aligned offset + live view', reg && reg.off % 8 === 0 && reg.view.length === 9);
reg.view.set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
check('views read/write the same memory wasm operates on', reg.view[8] === 9);

// ---- mat4 batch multiply: bit-identical to math.m4.mul ----
const a = core.allocRegion(Float32Array, 16 * 3);
const b = core.allocRegion(Float32Array, 16 * 3);
const o = core.allocRegion(Float32Array, 16 * 3);
const jsA = [], jsB = [], jsOut = [new Float32Array(16), new Float32Array(16), new Float32Array(16)];
for (let m = 0; m < 3; m++) {
  for (let i = 0; i < 16; i++) {
    a.view[m * 16 + i] = ((i + m * 3) % 5) * 0.7 - 1.1;
    b.view[m * 16 + i] = ((i * 2 + m) % 7) * 0.3 - 0.6;
    jsA[m * 16 + i] = a.view[m * 16 + i];
    jsB[m * 16 + i] = b.view[m * 16 + i];
  }
}
core.mat4Mul(o, a, b, 3);
for (let m = 0; m < 3; m++) math.m4.mul(jsOut[m], jsA.slice(m * 16, m * 16 + 16), jsB.slice(m * 16, m * 16 + 16));
let mulIdent = true;
for (let m = 0; m < 3; m++) for (let i = 0; i < 16; i++) if (!Object.is(o.view[m * 16 + i], jsOut[m][i])) mulIdent = false;
check('batch mat4 mul bit-identical to JS (3 matrices)', mulIdent);

// ---- transform points parity ----
const m0 = core.allocRegion(Float32Array, 16);
m0.view.set(jsOut[0]);
const pts = core.allocRegion(Float32Array, 9);
pts.view.set([0.3, -1.2, 2.5, 1, 2, 3, -7, 0.5, 0.125]);
const tp = core.allocRegion(Float32Array, 9);
core.transformPoints(tp, m0, pts, 3);
let tpOk = true;
for (let i = 0; i < 3; i++) {
  const p = [pts.view[i * 3], pts.view[i * 3 + 1], pts.view[i * 3 + 2]];
  const ref = math.m4.transformPoint(jsOut[0], p);
  for (let k = 0; k < 3; k++) if (Math.abs(tp.view[i * 3 + k] - ref[k]) > 1e-5) tpOk = false;
}
check('transform points match math.m4.transformPoint', tpOk);

// ---- physics integration: full-world JS vs wasm, bit-identical ----
setWasmPhysicsCore(null);
const wJs = mkWorld();
setWasmPhysicsCore(core);
const wWa = mkWorld();
for (let s = 0; s < 150; s++) { wJs.step(1 / 60); wWa.step(1 / 60); }
let bitEq = 0, total = 0;
for (let i = 0; i < wJs.bodies.length; i++) {
  for (let k = 0; k < 3; k++) {
    total++;
    if (Object.is(wJs.bodies[i].pos[k], wWa.bodies[i].pos[k])) bitEq++;
  }
}
check('150-step full-world physics: wasm path bit-identical to JS path', bitEq === total, `${bitEq}/${total} values, wasmTicks=${wWa.wasmTicks}`);
check('wasm path actually engaged', wWa.wasmTicks === 150);
check('no NaNs after 150 steps', wWa.bodies.every((b) => b.pos.every(Number.isFinite) && b.quat.every(Number.isFinite)));

// ---- graceful fallback ----
setWasmPhysicsCore(null);
const wFallback = mkWorld();
for (let s = 0; s < 10; s++) wFallback.step(1 / 60);
check('engine runs with wasm disabled (pure JS fallback)', wFallback.bodies.every((b) => b.pos.every(Number.isFinite)) && wFallback.wasmTicks === 0);

// ---- fast mode is deterministic run-to-run (not compared to JS bit-wise) ----
core.exact = false;
const wFast1 = mkWorld();
const wFast2 = mkWorld();
for (let s = 0; s < 60; s++) { wFast1.step(1 / 60); wFast2.step(1 / 60); }
let fastSame = true;
for (let i = 0; i < wFast1.bodies.length; i++) {
  for (let k = 0; k < 3; k++) if (!Object.is(wFast1.bodies[i].pos[k], wFast2.bodies[i].pos[k])) fastSame = false;
}
core.exact = true;
check('fast mode is deterministic across runs', fastSame);

// ---- game determinism through the wasm path (the siege sim) ----
const g = siege.createSiegeGame({});
let guard = 0;
while (!g.state.done && guard < 20000) { g.tick(); guard++; }
check('siege sim completes deterministically on the wasm path', g.state.done && g.state.destroyed === 89 && Math.round(g.state.score) === 11900, `ticks=${g.state.tick} destroyed=${g.state.destroyed} score=${Math.round(g.state.score)}`);

setWasmPhysicsCore(null);

console.log(`\nwasm core: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
