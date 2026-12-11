// Four.js — Wasm speed core verification: parity + benchmark (dev script).
import { readFileSync } from 'node:fs';

const bytes = readFileSync(new URL('../dist/four_core.wasm', import.meta.url));
const mod = new WebAssembly.Module(bytes);
const instance = new WebAssembly.Instance(mod, {
  env: { js_exp: Math.exp, js_hypot: (a, b, c, d) => Math.hypot(a, b, c, d), exp: Math.exp },
});
const E = instance.exports;
const g = [0, -9.81, 0], dt = 1 / 60;
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); } else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); } };

// ---- 30-tick bit-identity, exact mode ----
const N = 64;
const bo = { pos: E.four_alloc(N * 24), vel: E.four_alloc(N * 24), quat: E.four_alloc(N * 32), angvel: E.four_alloc(N * 24), damp: E.four_alloc(N * 8), adamp: E.four_alloc(N * 8), live: E.four_alloc(N) };
const mkJs = (count) => Array.from({ length: count }, (_, i) => ({ pos: [i * 0.37, 2 + i * 0.1, -i * 0.21], vel: [1 + i * 0.01, -2 - i * 0.02, 0.5], angVel: [0.4 + i * 0.001, -0.2, 0.1], quat: [0.1 + i * 0.001, 0.2, 0.3, 0.9], damp: 0.02 + (i % 7) * 0.004, adamp: 0.12 }));
const jsStep = (bodies) => {
  for (const b of bodies) {
    for (let i = 0; i < 3; i++) b.vel[i] += g[i] * dt;
    const ld = Math.exp(-b.damp * dt * 60);
    b.vel[0] *= ld; b.vel[1] *= ld; b.vel[2] *= ld;
    b.pos[0] += b.vel[0] * dt; b.pos[1] += b.vel[1] * dt; b.pos[2] += b.vel[2] * dt;
    const ad = Math.exp(-b.adamp * dt * 60);
    b.angVel[0] *= ad; b.angVel[1] *= ad; b.angVel[2] *= ad;
    const half = 0.5 * dt;
    const dq = [b.angVel[0] * half, b.angVel[1] * half, b.angVel[2] * half, 0];
    const q = b.quat;
    const nx = q[3] * dq[0] + q[0] * dq[3] + q[1] * dq[2] - q[2] * dq[1];
    const ny = q[3] * dq[1] - q[0] * dq[2] + q[1] * dq[3] + q[2] * dq[0];
    const nz = q[3] * dq[2] + q[0] * dq[1] - q[1] * dq[0] + q[2] * dq[3];
    const nw = q[3] * dq[3] - q[0] * dq[0] - q[1] * dq[1] - q[2] * dq[2];
    q[0] += nx; q[1] += ny; q[2] += nz; q[3] += nw;
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
  }
};
const pack = (bodies) => {
  const bp = new Float64Array(E.memory.buffer, bo.pos, N * 3);
  const bv = new Float64Array(E.memory.buffer, bo.vel, N * 3);
  const bq = new Float64Array(E.memory.buffer, bo.quat, N * 4);
  const ba = new Float64Array(E.memory.buffer, bo.angvel, N * 3);
  const dm = new Float64Array(E.memory.buffer, bo.damp, N);
  const am = new Float64Array(E.memory.buffer, bo.adamp, N);
  bodies.forEach((b, i) => { bp.set(b.pos, i * 3); bv.set(b.vel, i * 3); bq.set(b.quat, i * 4); ba.set(b.angVel, i * 3); dm[i] = b.damp; am[i] = b.adamp; });
  new Uint8Array(E.memory.buffer, bo.live, N).fill(1);
};
let jsBodies = mkJs(N);
pack(jsBodies);
for (let s = 0; s < 30; s++) {
  E.four_physics_integrate(dt, 0, -9.81, 0, bo.pos, bo.vel, bo.damp, bo.quat, bo.angvel, bo.adamp, bo.live, N, 1);
  jsStep(jsBodies);
}
const bp2 = new Float64Array(E.memory.buffer, bo.pos, N * 3);
let exactOk = true;
jsBodies.forEach((b, i) => { for (let k = 0; k < 3; k++) if (!Object.is(bp2[i * 3 + k], b.pos[k])) exactOk = false; });
check('30-tick physics integrate BIT-IDENTICAL (exact mode)', exactOk);

// ---- mat4 mul bit-identity ----
const A = new Float32Array(16), B = new Float32Array(16);
for (let i = 0; i < 16; i++) { A[i] = (i * 3.7) % 5 - 1.3; B[i] = (i * 1.31) % 3 - 0.7; }
const offA = E.four_alloc(64), offB = E.four_alloc(64), offO = E.four_alloc(64);
new Float32Array(E.memory.buffer, offA, 16).set(A);
new Float32Array(E.memory.buffer, offB, 16).set(B);
E.four_mat4_mul(offO, offA, offB, 1);
const js = new Float32Array(16);
for (let c = 0; c < 4; c++) {
  const b0 = B[c * 4], b1 = B[c * 4 + 1], b2 = B[c * 4 + 2], b3 = B[c * 4 + 3];
  js[c * 4] = A[0] * b0 + A[4] * b1 + A[8] * b2 + A[12] * b3;
  js[c * 4 + 1] = A[1] * b0 + A[5] * b1 + A[9] * b2 + A[13] * b3;
  js[c * 4 + 2] = A[2] * b0 + A[6] * b1 + A[10] * b2 + A[14] * b3;
  js[c * 4 + 3] = A[3] * b0 + A[7] * b1 + A[11] * b2 + A[15] * b3;
}
const got = new Float32Array(E.memory.buffer, offO, 16);
check('mat4 mul BIT-IDENTICAL to JS (f64 intermediates)', got.every((v, i) => Object.is(v, js[i])));

// ---- transform points parity ----
const offP = E.four_alloc(64), offPt = E.four_alloc(24), offOut = E.four_alloc(24);
new Float32Array(E.memory.buffer, offP, 16).set(A);
new Float32Array(E.memory.buffer, offPt, 6).set(new Float32Array([1, 2, 3, -1, 0.5, 2.5]));
E.four_transform_points(offOut, offP, offPt, 2);
const tp = (m, p) => {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] || 1;
  return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w];
};
const out = new Float32Array(E.memory.buffer, offOut, 6);
const r0 = tp(A, [1, 2, 3]), r1 = tp(A, [-1, 0.5, 2.5]);
check('transform points parity', Math.abs(out[0] - r0[0]) < 1e-6 && Math.abs(out[1] - r0[1]) < 1e-6 && Math.abs(out[3] - r1[0]) < 1e-6 && Math.abs(out[4] - r1[1]) < 1e-6);

// ---- growth / heap ----
const oBig = E.four_alloc(4 * 1024 * 1024);
check('four_alloc grows memory', oBig > 0 && oBig + 4 * 1024 * 1024 <= E.memory.buffer.byteLength, `${(E.memory.buffer.byteLength / 1048576).toFixed(1)} MB`);

// ---- benchmarks ----
const NB = 5000;
const bOff = { pos: E.four_alloc(NB * 24), vel: E.four_alloc(NB * 24), quat: E.four_alloc(NB * 32), angvel: E.four_alloc(NB * 24), damp: E.four_alloc(NB * 8), adamp: E.four_alloc(NB * 8), live: E.four_alloc(NB) };
new Uint8Array(E.memory.buffer, bOff.live, NB).fill(1);
new Float64Array(E.memory.buffer, bOff.damp, NB).fill(0.02);
new Float64Array(E.memory.buffer, bOff.adamp, NB).fill(0.12);
const jsBench = mkJs(NB);
let t0 = performance.now();
for (let s = 0; s < 100; s++) E.four_physics_integrate(dt, 0, -9.81, 0, bOff.pos, bOff.vel, bOff.damp, bOff.quat, bOff.angvel, bOff.adamp, bOff.live, NB, 1);
const exactMs = performance.now() - t0;
t0 = performance.now();
for (let s = 0; s < 100; s++) E.four_physics_integrate(dt, 0, -9.81, 0, bOff.pos, bOff.vel, bOff.damp, bOff.quat, bOff.angvel, bOff.adamp, bOff.live, NB, 0);
const fastMs = performance.now() - t0;
t0 = performance.now();
let sink = 0;
for (let s = 0; s < 100; s++) {
  jsStep(jsBench);
  sink += jsBench[0].pos[0] + jsBench[N - 1].pos[0]; // consume so the JIT cannot DCE the loop
}
const jsMs = performance.now() - t0;
if (sink === NaN) console.log('unreachable');
console.log(`BENCH physics 5000 bodies x 100 ticks: JS ${jsMs.toFixed(0)}ms | wasm exact ${exactMs.toFixed(0)}ms (${(jsMs / exactMs).toFixed(2)}x) | wasm fast ${fastMs.toFixed(0)}ms (${(jsMs / fastMs).toFixed(2)}x)`);

const NM = 20000;
const mOff = E.four_alloc(NM * 64), mOffB = E.four_alloc(NM * 64), mOffO = E.four_alloc(NM * 64);
const ma = new Float32Array(E.memory.buffer, mOff, NM * 16);
const mb = new Float32Array(E.memory.buffer, mOffB, NM * 16);
for (let i = 0; i < NM * 16; i++) { ma[i] = (i % 7) * 0.13 - 0.4; mb[i] = (i % 5) * 0.11 - 0.2; }
t0 = performance.now();
for (let s = 0; s < 20; s++) E.four_mat4_mul(mOffO, mOff, mOffB, NM);
const mWasm = performance.now() - t0;
const jsO = new Float32Array(NM * 16);
t0 = performance.now();
for (let s = 0; s < 20; s++) {
  for (let n = 0; n < NM; n++) {
    const a = n * 16, b = n * 16, o = n * 16;
    for (let c = 0; c < 4; c++) {
      const b0 = mb[b + c * 4], b1 = mb[b + c * 4 + 1], b2 = mb[b + c * 4 + 2], b3 = mb[b + c * 4 + 3];
      jsO[o + c * 4] = ma[a] * b0 + ma[a + 4] * b1 + ma[a + 8] * b2 + ma[a + 12] * b3;
      jsO[o + c * 4 + 1] = ma[a + 1] * b0 + ma[a + 5] * b1 + ma[a + 9] * b2 + ma[a + 13] * b3;
      jsO[o + c * 4 + 2] = ma[a + 2] * b0 + ma[a + 6] * b1 + ma[a + 10] * b2 + ma[a + 14] * b3;
      jsO[o + c * 4 + 3] = ma[a + 3] * b0 + ma[a + 7] * b1 + ma[a + 11] * b2 + ma[a + 15] * b3;
    }
  }
}
const mJs = performance.now() - t0;
console.log(`BENCH mat4 20000 x 20: JS ${mJs.toFixed(0)}ms | wasm ${mWasm.toFixed(0)}ms (${(mJs / mWasm).toFixed(2)}x)`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
