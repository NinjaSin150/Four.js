// Four.js — headless unit checks (no browser). Verifies math, geometry LOD,
// scene graph, physics and material guardrails against the built bundle,
// plus the v2 rig/animation/combat/physics/GLB contract. Numeric assertions
// use ranges and finiteness, never exact values, so solver/clip tuning can move.
import { execFileSync } from 'node:child_process';
import * as FOUR from '../dist/four.js';
import { Renderer, shaderTime, SHADER_TIME_PERIOD } from '../src/renderer.js';
import { createGeometry } from '../src/geometry.js';
import {
  createScene, material, math, geo, PhysicsWorld, Body, quat,
  Rig, Animator, AnimationClip, createFightClips, parseGLB, loadGLB, exportGLB,
  CombatSystem, attachFighterBoxes, Physics, CharacterController, createFighter, create,
} from '../dist/four.js';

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
const sanitized = createGeometry(
  [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0], [], [], [0, 1, 2, 0, 1, 3]);
check('geometry drops zero-area triangles', sanitized.indices.length === 3);
const interleaved = createGeometry(
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 2, 0, 1, 2, 0], [], [],
  [0, 1, 2, 0, 0, 1, 0, 3, 4]);
check('geometry filtering preserves valid triangle order',
  Array.from(interleaved.indices).join(',') === '0,1,2,0,3,4');
const durationClip = new AnimationClip({ duration: 0.5, loop: false, tracks: {
  Bone: { times: [0, 1], positions: [[0, 0, 0], [1, 0, 0]] },
} });
check('animation duration covers latest key', durationClip.duration === 1
  && Math.abs(durationClip.sample(0.75).Bone.position[0] - 0.75) < 1e-6);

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
const giBudgetScene = createScene();
for (let i = 0; i < 10; i++) giBudgetScene.add({
  name: `GI source ${i}`,
  position: [i, 0, 0],
  light: { type: 'point', color: [1, 0.5, 0.25], intensity: i + 1, range: 10 },
});
giBudgetScene.add({ name: 'hidden GI source', visible: false, position: [99, 0, 0],
  light: { type: 'point', color: [1, 1, 1], intensity: 1e4, range: 80 } });
giBudgetScene.evaluate();
const rankedProbes = giBudgetScene.buildGI();
check('dynamic GI keeps strongest visible probes within the fixed budget', rankedProbes.length === 8
  && rankedProbes[0].pos[0] === 9 && rankedProbes[7].pos[0] === 2);
const movingSource = giBudgetScene.find('GI source 9');
movingSource.position = [25, 0, 0];
giBudgetScene.evaluate();
check('dynamic GI refresh follows moving light sources', giBudgetScene.buildGI()[0].pos[0] === 25);
const detachScene = createScene();
const parent = detachScene.add({ position: [3, 0, 0], rotation: quat.fromEulerDeg([0, 35, 0]) });
const child = detachScene.add({ parent: parent.id, position: [0, 0, -2] });
detachScene.evaluate();
const beforeDetach = [...child.world];
detachScene.remove(parent);
detachScene.evaluate();
check('scene parent removal preserves child world transform', child.parent === null
  && beforeDetach.every((v, i) => Math.abs(v - child.world[i]) < 1e-5));
const shearScene = createScene();
const shearParent = shearScene.add({ scale: [2, 1, 0.5] });
const shearChild = shearScene.add({ parent: shearParent.id, position: [1, 0, 0], rotation: quat.fromEulerDeg([0, 0, 45]) });
shearScene.evaluate();
const beforeShearDetach = [...shearChild.world];
shearScene.remove(shearParent);
shearScene.evaluate();
check('scene parent removal preserves sheared child world matrix', shearChild.parent === null
  && beforeShearDetach.every((v, i) => Math.abs(v - shearChild.world[i]) < 1e-5));
const editScene = createScene();
const editParent = editScene.add({ position: [3, 0, 0], rotation: quat.fromEulerDeg([0, 35, 0]) });
const editChild = editScene.add({ parent: editParent.id, position: [0, 0, -2] });
editScene.evaluate();
const detachedWorld = [...editChild.world];
editScene.remove(editParent);
editScene.evaluate();
check('detached child TRS matches preserved world pose',
  Math.abs(editChild.position[0] - detachedWorld[12]) < 1e-5
  && Math.abs(editChild.position[1] - detachedWorld[13]) < 1e-5
  && Math.abs(editChild.position[2] - detachedWorld[14]) < 1e-5);
editChild.position[0] = 9;
editScene.touch(editChild);
editScene.evaluate();
check('detached child responds to in-place transform edit + touch',
  Math.abs(editChild.world[12] - 9) < 1e-5
  && Math.abs(editChild.position[0] - 9) < 1e-5);
const readdScene = createScene();
const readdParent = readdScene.add({ position: [4, 0, 0] });
const readdChild = readdScene.add({ parent: readdParent.id, position: [1, 2, 3] });
readdScene.evaluate();
readdScene.remove(readdParent);
readdScene.evaluate();
readdScene.remove(readdChild);
readdScene.add(readdChild);
readdChild.position[1] = 8;
readdScene.touch(readdChild);
readdScene.evaluate();
check('re-added detached child responds to in-place transform edit + touch',
  Math.abs(readdChild.world[13] - 8) < 1e-5
  && Math.abs(readdChild.position[1] - 8) < 1e-5);
shearChild.position[0] = 4;
shearScene.touch(shearChild);
shearScene.evaluate();
check('sheared detached child responds to in-place transform edit + touch',
  Math.abs(shearChild.world[12] - 4) < 1e-5
  && Math.abs(shearChild.position[0] - 4) < 1e-5);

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


// ================= v2 contract =================
// Shape-tolerant adapters: the contract fixes names and behaviour, not every
// property layout, so these helpers accept the plausible layouts (array/Map/
// object collections, .position/.pos, update/tick/step) while the checks
// themselves assert real behaviour.
let skipped = 0;
function skip(name, why) { skipped++; console.log(`SKIP  ${name}  ${why}`); }
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const flatNums = (v, out = []) => {
  if (v == null) return out;
  if (typeof v === 'number') { out.push(v); return out; }
  if (ArrayBuffer.isView(v) || Array.isArray(v)) { for (const x of v) flatNums(x, out); return out; }
  if (typeof v === 'object') {
    if (isNum(v.x) && isNum(v.y)) { out.push(v.x, v.y, isNum(v.z) ? v.z : 0); return out; }
    for (const k of ['position', 'pos', 'translation', 'quaternion', 'quat', 'rotation']) if (v[k] != null) flatNums(v[k], out);
  }
  return out;
};
const allFinite = (v) => { const n = flatNums(v); return n.length > 0 && n.every(Number.isFinite); };
function captureWarn(fn) {
  const warnings = [];
  const orig = console.warn;
  console.warn = (...a) => warnings.push(a.map(String).join(' '));
  try { return { result: fn(), warnings, threw: null }; }
  catch (e) { return { result: undefined, warnings, threw: e }; }
  finally { console.warn = orig; }
}
async function captureWarnAsync(fn) {
  const warnings = [];
  const orig = console.warn;
  console.warn = (...a) => warnings.push(a.map(String).join(' '));
  try { return { result: await fn(), warnings, threw: null }; }
  catch (e) { return { result: undefined, warnings, threw: e }; }
  finally { console.warn = orig; }
}
const asList = (c) => {
  if (!c) return [];
  if (Array.isArray(c)) return c;
  if (c instanceof Map) return [...c.values()];
  if (typeof c === 'object') return Object.values(c);
  return [];
};
const nameOf = (b, fallback = '') => (b && (b.name || b.id)) || fallback;
function bonesOf(rig) {
  if (!rig) return [];
  for (const c of [rig.bones, rig.joints, rig.boneList, rig.skeleton?.bones, rig.skeleton?.joints]) {
    if (!c) continue;
    if (c instanceof Map) return [...c.entries()].map(([n, b]) => ({ name: nameOf(b, String(n)), bone: b }));
    if (Array.isArray(c)) return c.map((b, i) => ({ name: nameOf(b, `bone${i}`), bone: b }));
    if (typeof c === 'object') return Object.entries(c).map(([n, b]) => ({ name: nameOf(b, n), bone: b }));
  }
  return [];
}
function matricesOf(rig) {
  if (!rig) return [];
  for (const m of [rig.boneMatrices, rig.skinMatrices, rig.jointMatrices, rig.poseMatrices, rig.worldMatrices, rig.matrices]) {
    const n = flatNums(m);
    if (n.length >= 16) return n;
  }
  const out = [];
  for (const { bone } of bonesOf(rig)) {
    const m = bone?.matrixWorld || bone?.worldMatrix || bone?.matrix || bone?.world;
    const n = flatNums(m);
    if (n.length >= 16) out.push(...n.slice(0, 16));
  }
  return out;
}
function boneTranslations(rig) {
  // Prefer bone world matrices (skin matrices are identity at bind pose).
  const world = [];
  for (const { bone } of bonesOf(rig)) {
    const m = bone?.worldMatrix || bone?.matrixWorld;
    const n = flatNums(m);
    if (n.length >= 16) world.push([n[12], n[13], n[14]]);
  }
  if (world.length) return world;
  const mats = matricesOf(rig);
  const pts = [];
  for (let i = 0; i + 15 < mats.length; i += 16) pts.push([mats[i + 12], mats[i + 13], mats[i + 14]]);
  if (pts.length) return pts;
  for (const { bone } of bonesOf(rig)) {
    const p = bone?.worldPosition || bone?.position || bone?.pos || bone?.translation;
    const n = flatNums(p);
    if (n.length >= 3) pts.push(n.slice(0, 3));
  }
  return pts;
}
function updateRig(rig, dt = 1 / 60) {
  if (!rig) return;
  if (typeof rig.update === 'function') rig.update(dt);
  else if (typeof rig.evaluate === 'function') rig.evaluate(dt);
  else if (typeof rig.computeMatrices === 'function') rig.computeMatrices();
  else if (typeof rig.updateMatrices === 'function') rig.updateMatrices();
  else if (typeof rig.refresh === 'function') rig.refresh();
}
function clipsCatalog(rig) {
  let raw = null;
  try { raw = createFightClips(); } catch { raw = null; }
  let list = asList(raw).map((c, i) => ({ name: nameOf(c, raw instanceof Map ? [...raw.keys()][i] : `clip${i}`), clip: c }));
  if (raw && !Array.isArray(raw) && !(raw instanceof Map) && typeof raw === 'object') {
    list = Object.entries(raw).map(([n, c]) => ({ name: n, clip: c }));
  }
  if (!list.length && rig) {
    try {
      const r2 = createFightClips(rig);
      list = (r2 && typeof r2 === 'object' && !Array.isArray(r2) && !(r2 instanceof Map))
        ? Object.entries(r2).map(([n, c]) => ({ name: n, clip: c }))
        : asList(r2).map((c, i) => ({ name: nameOf(c, `clip${i}`), clip: c }));
    } catch { /* catalog stays empty; check below reports it */ }
  }
  const byName = {};
  for (const { name, clip } of list) byName[String(name).toLowerCase()] = clip;
  return { list, byName, raw };
}
const findClipName = (byName, re) => Object.keys(byName).find((n) => re.test(n)) || null;
function registerClips(anim, catalog) {
  if (!anim) return;
  for (const { name, clip } of catalog.list) {
    const key = String(name);
    try {
      if (typeof anim.addClip === 'function') { try { anim.addClip(key, clip); } catch { anim.addClip(clip); } }
      else if (typeof anim.register === 'function') anim.register(key, clip);
      else if (typeof anim.add === 'function') anim.add(key, clip);
      else if (typeof anim.setClip === 'function') anim.setClip(key, clip);
    } catch { /* container fill below may still work */ }
    try {
      if (anim.clips instanceof Map && !anim.clips.has(key)) anim.clips.set(key, clip);
      else if (anim.clips && typeof anim.clips === 'object' && !anim.clips[key]) anim.clips[key] = clip;
    } catch { /* read-only clips container */ }
  }
}
function makeAnimator(rig, catalog) {
  const clipsObj = {};
  for (const { name, clip } of catalog.list) clipsObj[String(name)] = clip;
  const attempts = [[rig, clipsObj], [clipsObj], [rig], []];
  let best = null, bestScore = -1;
  for (const args of attempts) {
    let anim = null;
    try { anim = new Animator(...args); } catch { continue; }
    if (!anim || typeof anim.play !== 'function') continue;
    registerClips(anim, catalog);
    let score = 0;
    if (typeof anim.update === 'function' || typeof anim.tick === 'function' || typeof anim.step === 'function') score += 2;
    const known = anim.clips instanceof Map ? anim.clips.size : asList(anim.clips).length;
    if (known > 0) score += 2;
    const probe = findClipName(catalog.byName, /idle|run|walk/);
    if (probe) {
      const r = captureWarn(() => anim.play(probe, { fade: 0, loop: true }));
      if (!r.threw && r.warnings.length === 0) score += 3;
    }
    if (score > bestScore) { best = anim; bestScore = score; }
    if (bestScore >= 7) break;
  }
  return best;
}
function updateAnimator(anim, rig, dt = 1 / 60) {
  if (!anim) return undefined;
  let ret;
  if (typeof anim.update === 'function') ret = anim.update(dt, rig);
  else if (typeof anim.tick === 'function') ret = anim.tick(dt, rig);
  else if (typeof anim.step === 'function') ret = anim.step(dt, rig);
  else if (typeof anim.evaluate === 'function') ret = anim.evaluate(dt, rig);
  updateRig(rig, dt);
  return ret;
}
const poseOf = (rig) => {
  const mats = matricesOf(rig);
  if (mats.length) return mats;
  const out = [];
  for (const { bone } of bonesOf(rig)) out.push(...flatNums(bone?.position || bone?.pos), ...flatNums(bone?.quaternion || bone?.quat || bone?.rotation));
  return out;
};
const poseDiff = (a, b) => {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};
const rootPoint = (rig) => {
  const bones = bonesOf(rig);
  const idx = bones.findIndex(({ name }) => /hips|pelvis|root/i.test(String(name)));
  const pts = boneTranslations(rig);
  return pts[idx >= 0 ? idx : 0] || flatNums(rig?.rootPosition || rig?.position || rig?.pos).slice(0, 3);
};

// --- exports present ---
{
  const names = ['Rig', 'Animator', 'AnimationClip', 'createFightClips', 'parseGLB', 'exportGLB',
    'CombatSystem', 'attachFighterBoxes', 'Physics', 'CharacterController', 'createFighter', 'create'];
  const missing = names.filter((n) => FOUR[n] == null);
  check('v2 exports present', missing.length === 0 && typeof create === 'function',
    missing.length ? `missing=${missing.join(',')}` : `${names.length} exports`);
}

// --- rig + clips + animator ---
let rig = null, catalog = { list: [], byName: {} }, animator = null;
try {
  rig = Rig.humanoid();
  catalog = clipsCatalog(rig);
  const clipNames = catalog.list.map((c) => String(c.name).toLowerCase());
  const durationsOk = catalog.list.length > 0 && catalog.list.every(({ clip }) =>
    clip instanceof AnimationClip || isNum(clip?.duration) && clip.duration > 0 || isNum(clip?.length) && clip.length > 0);
  check('fight clips catalog (punch/kick/locomotion)',
    catalog.list.length >= 3 && clipNames.some((n) => /punch/.test(n)) &&
    clipNames.some((n) => /kick/.test(n)) && clipNames.some((n) => /run|walk|idle/.test(n)) && durationsOk,
    `clips=${clipNames.join(',') || 'none'}`);

  const bones = bonesOf(rig);
  const names = bones.map((b) => String(b.name));
  check('rig humanoid bones', bones.length >= 12 && new Set(names).size === names.length &&
    names.some((n) => /hips|pelvis|root/i.test(n)) && names.some((n) => /head/i.test(n)) &&
    names.some((n) => /hand|arm/i.test(n)) && names.some((n) => /foot|leg/i.test(n)),
    `${bones.length} bones: ${names.slice(0, 8).join(',')}...`);

  updateRig(rig);
  const mats = matricesOf(rig);
  check('rig humanoid finite matrices', mats.length >= 16 && mats.every(Number.isFinite) &&
    (bones.length === 0 || mats.length >= bones.length * 16),
    `${mats.length} matrix floats for ${bones.length} bones`);

  // Z-up conversion: however the rig is authored, the posed humanoid must
  // stand Y-up (head above hips above feet, height along Y, not Z). If a
  // conversion helper is exported, verify it maps +Z to +Y as well.
  const pts = boneTranslations(rig);
  const ext = [0, 1, 2].map((axis) => {
    const vs = pts.map((p) => p[axis]).filter(Number.isFinite);
    return vs.length ? Math.max(...vs) - Math.min(...vs) : 0;
  });
  const headI = names.findIndex((n) => /head/i.test(n));
  let hipsI = names.findIndex((n) => /hips|pelvis/i.test(n)); if (hipsI < 0) hipsI = names.findIndex((n) => /root/i.test(n));
  const footI = names.findIndex((n) => /foot/i.test(n));
  const stacked = pts.length > 2 && headI >= 0 && hipsI >= 0 &&
    pts[headI][1] > pts[hipsI][1] && (footI < 0 || pts[hipsI][1] > pts[footI][1] - 0.05);
  const helper = FOUR.zUpToYUp || FOUR.convertZUp || FOUR.fromZUp || Rig.zUpToYUp || Rig.fromZUp || math.zUpToYUp;
  let helperOk = null;
  if (typeof helper === 'function') {
    try { const v = flatNums(helper([0, 0, 1])); helperOk = v.length >= 3 && Math.abs(v[1]) > 0.9 && Math.abs(v[2]) < 0.1; }
    catch { helperOk = false; }
  }
  check('rig Z-up -> Y-up conversion', stacked && ext[1] > 0.5 && ext[1] > ext[2] * 1.2 && helperOk !== false,
    `extents xyz=${ext.map((v) => v.toFixed(2)).join('/')} helper=${helperOk === null ? 'none (pose-checked)' : helperOk}`);

  animator = makeAnimator(rig, catalog);
  const idleName = findClipName(catalog.byName, /idle/) || findClipName(catalog.byName, /run|walk/);
  const punchName = findClipName(catalog.byName, /punch/);
  const kickName = findClipName(catalog.byName, /kick/);

  // cross-fade: pose stays finite mid-fade and lands on the new clip
  {
    let ok = !!animator && !!idleName && !!punchName, detail = '';
    try {
      animator.play(idleName, { fade: 0, loop: true });
      for (let i = 0; i < 30; i++) updateAnimator(animator, rig);
      const before = poseOf(rig);
      animator.play(punchName, { fade: 0.3, loop: false });
      let finiteMid = true;
      for (let i = 0; i < 6; i++) { updateAnimator(animator, rig); finiteMid = finiteMid && poseOf(rig).every(Number.isFinite); }
      const mid = poseOf(rig);
      for (let i = 0; i < 60; i++) updateAnimator(animator, rig);
      const after = poseOf(rig);
      ok = ok && finiteMid && after.every(Number.isFinite) &&
        (poseDiff(before, after) > 1e-4 || poseDiff(mid, after) > 1e-4);
      detail = `diff=${poseDiff(before, after).toFixed(4)} finiteMid=${finiteMid}`;
    } catch (e) { ok = false; detail = 'threw: ' + e.message; }
    check('animator cross-fade', ok, detail);
  }

  // layer + mask: upper-body strike layered over locomotion stays finite
  {
    let ok = !!animator && !!kickName, detail = '';
    try {
      const runName = findClipName(catalog.byName, /run|walk/) || idleName;
      animator.play(runName, { fade: 0.1, loop: true, layer: 0 });
      const upper = names.filter((n) => /spine|chest|arm|hand|head|shoulder/i.test(n));
      let maskUsed = 'upperBody';
      try { animator.play(punchName, { fade: 0.1, loop: false, layer: 1, mask: 'upperBody' }); }
      catch { maskUsed = 'bone-list'; animator.play(punchName, { fade: 0.1, loop: false, layer: 1, mask: upper }); }
      for (let i = 0; i < 45; i++) updateAnimator(animator, rig);
      ok = ok && poseOf(rig).length > 0 && poseOf(rig).every(Number.isFinite);
      detail = `mask=${maskUsed} finite=${poseOf(rig).every(Number.isFinite)}`;
    } catch (e) { ok = false; detail = 'threw: ' + e.message; }
    check('animator layer + mask finite', ok, detail);
  }

  // missing clip: warn / falsy, never throw, pose stays finite
  {
    const r = captureWarn(() => animator && animator.play('__no_such_clip__', { fade: 0.1 }));
    let finite = false;
    try { updateAnimator(animator, rig); finite = poseOf(rig).every(Number.isFinite); } catch { finite = false; }
    check('animator missing clip graceful', !!animator && !r.threw && finite &&
      (r.warnings.length > 0 || !r.result || r.result === animator),
      `warned=${r.warnings.length > 0} threw=${!!r.threw} finite=${finite}`);
  }

  // root motion: fresh rig so cross-fade state cannot leak in
  {
    let ok = false, detail = '';
    try {
      const rig2 = Rig.humanoid();
      const anim2 = makeAnimator(rig2, catalog);
      const runName = findClipName(catalog.byName, /run|walk/);
      try { anim2.rootMotion = true; } catch { /* option below covers it */ }
      anim2.play(runName, { fade: 0, loop: true, rootMotion: true });
      let prev = rootPoint(rig2), path = 0, deltaSum = 0;
      for (let i = 0; i < 180; i++) {
        const ret = updateAnimator(anim2, rig2);
        const d = flatNums(ret?.rootDelta || ret?.delta || anim2.rootMotion?.delta || anim2.rootDelta);
        if (d.length >= 2) deltaSum += Math.hypot(d[0], d.length > 2 ? d[2] : d[1]);
        const p = rootPoint(rig2);
        if (prev && p && p.length >= 3 && prev.length >= 3) {
          const step = Math.hypot(p[0] - prev[0], p[2] - prev[2]);
          if (step < 1) path += step; // ignore loop-wrap teleports
        }
        prev = p;
      }
      const declared = flatNums(anim2.rootMotion?.total || anim2.rootMotionTotal || anim2.totalRootMotion);
      const declaredMag = declared.length ? Math.hypot(...declared.slice(0, 3)) : 0;
      ok = poseOf(rig2).every(Number.isFinite) && (path > 0.05 || deltaSum > 0.05 || declaredMag > 0.05);
      detail = `rootPath=${path.toFixed(3)} rootDelta=${deltaSum.toFixed(3)} declared=${declaredMag.toFixed(3)}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('animator root motion accumulates', ok, detail);
  }

  // hitboxes: valid bone attaches, invalid bone -> null + warning (contract)
  {
    const handName = names.find((n) => /hand/i.test(n)) || names.find((n) => /arm/i.test(n)) || names[0];
    let ok = false, detail = '';
    try {
      const hb = rig.attachHitbox(handName, { radius: 0.25, active: true });
      updateRig(rig);
      const center = hb && flatNums(hb.center || hb.position || hb.pos || hb.worldPosition);
      ok = !!hb && (center.length < 3 || center.slice(0, 3).every(Number.isFinite));
      detail = `bone=${handName} center=${center.length >= 3 ? center.slice(0, 3).map((v) => v.toFixed(2)).join(',') : 'n/a'}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('hitbox valid bone attaches', ok, detail);

    const bad = captureWarn(() => rig.attachHitbox('NonExistentBone', { radius: 0.25, active: true }));
    check('hitbox invalid bone -> null + warning', !bad.threw && bad.result === null && bad.warnings.length > 0,
      `result=${String(bad.result)} warnings=${bad.warnings.length} threw=${!!bad.threw}`);
  }
} catch (e) {
  check('rig/animator section completes', false, 'threw: ' + (e.stack || e));
}

// --- createFighter (opportunistic: may require a live engine) ---
let fighterSample = null;
{
  const attempts = [() => createFighter(), () => createFighter({ position: [0, 0, 0] }),
    () => createFighter(createScene()), () => createFighter({ scene: createScene() })];
  for (const fn of attempts) {
    try { const f = fn(); if (f && (f.rig || f.animator || f.entity)) { fighterSample = f; break; } } catch { /* next shape */ }
  }
  if (fighterSample) {
    const fr = fighterSample.rig || fighterSample;
    updateRig(fr);
    check('createFighter builds rigged fighter', bonesOf(fr).length >= 8 && poseOf(fr).every(Number.isFinite),
      `bones=${bonesOf(fr).length} animator=${!!fighterSample.animator}`);
  } else {
    skip('createFighter builds rigged fighter', 'needs live engine/scene shape; covered by torture fighters100');
  }
}

// --- combat: one hit per activation, re-activation hits again ---
{
  let phase1 = -1, phase2Total = -1, detail = '';
  try {
    const mkCombatant = (team) => {
      const r = Rig.humanoid();
      try { r.position = [0, 0, 0]; } catch { /* rig may own its transform */ }
      const f = { rig: r, position: [0, 0, 0], pos: [0, 0, 0], health: 100, team, faction: team, id: team };
      try { attachFighterBoxes(f); } catch { try { attachFighterBoxes(r); } catch { /* manual boxes below */ } }
      return f;
    };
    const attacker = mkCombatant(0), defender = mkCombatant(1);
    const boxesOf = (f, kind) => asList(f[kind] || f.rig?.[kind] || f.boxes?.[kind]);
    // Guarantee overlap regardless of authored offsets: big spheres, same spot.
    for (const f of [attacker, defender]) {
      for (const hb of boxesOf(f, 'hitboxes')) { hb.radius = 3; hb.active = f === attacker; }
      for (const hb of boxesOf(f, 'hurtboxes')) { hb.radius = 3; hb.active = true; }
    }
    const aNames = bonesOf(attacker.rig).map((b) => String(b.name));
    const handName = aNames.find((n) => /hand/i.test(n)) || aNames[0];
    const existingStrikes = boxesOf(attacker, 'hitboxes');
    const strike = existingStrikes[0] || attacker.rig.attachHitbox(handName, { radius: 3, active: true });
    for (const hb of existingStrikes) { hb.active = hb === strike; hb.radius = 3; }
    if (strike) { strike.radius = 3; strike.active = true; }
    const defenderHurt = boxesOf(defender, 'hurtboxes');
    defenderHurt.forEach((hb, i) => { hb.active = i === 0; hb.radius = 3; });
    try { defender.rig.attachHurtbox?.(aNames.find((n) => /hips|chest|spine/i.test(n)) || aNames[0], { radius: 3, active: true }); } catch { /* attachFighterBoxes hurtbox may suffice */ }

    let callbackHits = 0, returnedHits = 0, healthHits = 0, prevHealth = defender.health;
    const onHit = () => { callbackHits++; };
    let cs = null;
    for (const args of [[], [{ onHit }], [createScene()]]) {
      try { cs = new CombatSystem(...args); if (cs) break; } catch { cs = null; }
    }
    if (!cs) throw new Error('CombatSystem constructor rejected all shapes');
    try { cs.onHit = onHit; } catch { /* event-return / health signals remain */ }
    const register = ['addFighter', 'register', 'add', 'track', 'addCombatant'].find((m) => typeof cs[m] === 'function');
    if (register) { cs[register](attacker); cs[register](defender); }
    else if (Array.isArray(cs.fighters)) cs.fighters.push(attacker, defender);
    else if (Array.isArray(cs.combatants)) cs.combatants.push(attacker, defender);

    const stepCombat = () => {
      updateRig(attacker.rig); updateRig(defender.rig);
      const m = ['update', 'step', 'tick', 'checkHits', 'check', 'resolve'].find((k) => typeof cs[k] === 'function');
      const ret = m ? cs[m](1 / 60) : undefined;
      if (Array.isArray(ret)) returnedHits += ret.filter((e) => !e?.type || /hit|damage/i.test(String(e.type))).length;
      if (isNum(defender.health) && defender.health < prevHealth) { healthHits++; prevHealth = defender.health; }
    };
    const totalHits = () => callbackHits > 0 ? callbackHits
      : returnedHits > 0 ? returnedHits
      : healthHits > 0 ? healthHits
      : Array.isArray(cs.events) ? cs.events.filter((e) => !e?.type || /hit|damage/i.test(String(e.type))).length : 0;
    const setActive = (on) => {
      if (strike && typeof strike[on ? 'activate' : 'deactivate'] === 'function') strike[on ? 'activate' : 'deactivate']();
      else if (strike && typeof strike.setActive === 'function') strike.setActive(on);
      else if (on && typeof cs.beginAttack === 'function') cs.beginAttack(attacker);
      else if (on && typeof cs.activate === 'function') cs.activate(strike || attacker);
      if (strike) strike.active = on;
      for (const hb of boxesOf(attacker, 'hitboxes')) hb.active = on && hb === strike;
    };
    setActive(true);
    for (let i = 0; i < 12; i++) stepCombat();
    phase1 = totalHits();
    setActive(false);
    for (let i = 0; i < 3; i++) stepCombat();
    setActive(true);
    for (let i = 0; i < 12; i++) stepCombat();
    phase2Total = totalHits();
    detail = `callback=${callbackHits} returned=${returnedHits} healthDrops=${healthHits} health=${defender.health}`;
  } catch (e) { detail = 'threw: ' + e.message; }
  check('combat one hit per activation', phase1 === 1, `phase1Hits=${phase1} ${detail}`);
  check('combat re-activation hits again', phase2Total === 2, `totalHits=${phase2Total} ${detail}`);
}

// --- physics capsule + character controller ---
const PhysicsClass = typeof Physics === 'function' ? Physics
  : (Physics && (Physics.World || Physics.PhysicsWorld)) || PhysicsWorld;
function makePhysicsWorld(withWall = false) {
  let w = null;
  try { w = new PhysicsClass({ gravity: [0, -9.81, 0] }); } catch { w = new PhysicsWorld({ gravity: [0, -9.81, 0] }); }
  w.add({ shape: 'box', half: [20, 0.5, 20], pos: [0, -0.5, 0], dynamic: false });
  if (withWall) w.add({ shape: 'box', half: [0.25, 2, 3], pos: [1.4, 2, 0], dynamic: false });
  return w;
}
{
  let ok = false, detail = '';
  try {
    const w = makePhysicsWorld();
    const cap = w.add({ shape: 'capsule', radius: 0.35, height: 1.1, halfHeight: 0.55, pos: [0, 3, 0], dynamic: true, restitution: 0.05 });
    for (let i = 0; i < 360; i++) w.step(1 / 60);
    const pos = flatNums(cap.pos || cap.position);
    const vel = flatNums(cap.vel || cap.velocity);
    ok = pos.length >= 3 && pos.every(Number.isFinite) && pos[1] > 0.15 && pos[1] < 1.8 &&
      (cap.sleeping === true || (vel.length >= 3 && Math.hypot(...vel.slice(0, 3)) < 0.6));
    detail = `y=${pos[1]?.toFixed(3)} sleeping=${!!cap.sleeping} speed=${vel.length >= 3 ? Math.hypot(...vel.slice(0, 3)).toFixed(3) : 'n/a'}`;
  } catch (e) { detail = 'threw: ' + e.message; }
  check('physics capsule rests on floor', ok, detail);
}
const ccPos = (cc) => flatNums(cc?.position || cc?.pos || cc?.body?.pos || cc?.entity?.position).slice(0, 3);
const ccVel = (cc) => flatNums(cc?.velocity || cc?.vel || cc?.body?.vel).slice(0, 3);
const ccGrounded = (cc) => !!(cc?.grounded ?? cc?.onGround ?? cc?.isGrounded ?? cc?.body?.grounded);
function makeController(world, position = [0, 3, 0]) {
  const opts = { position, pos: position, radius: 0.35, height: 1.7, world };
  const attempts = [[world, opts], [opts], [world], [{ ...opts, physics: world }]];
  for (const args of attempts) {
    try { const cc = new CharacterController(...args); if (cc && ccPos(cc).length >= 3) return cc; } catch { /* next shape */ }
  }
  return null;
}
function ccStep(cc, world, dt, input = {}) {
  if (typeof cc.update === 'function') return cc.update(dt, input);
  if (typeof cc.step === 'function') return cc.step(dt, input);
  if (typeof cc.tick === 'function') return cc.tick(dt, input);
  if (typeof cc.move === 'function') {
    const m = input.move || [0, 0, 0];
    cc.move([m[0] * dt * 4, 0, (m[2] || 0) * dt * 4], dt);
  }
  world?.step(dt);
  return undefined;
}
function ccSettle(cc, world, maxSteps = 300) {
  for (let i = 0; i < maxSteps; i++) {
    ccStep(cc, world, 1 / 60, {});
    if (i > 30 && ccGrounded(cc)) break;
  }
  return ccPos(cc);
}
{
  let landOk = false, jumpOk = false, dashOk = false, detail = '';
  try {
    const w = makePhysicsWorld();
    const cc = makeController(w);
    if (!cc) throw new Error('CharacterController constructor rejected all shapes');
    const rest = ccSettle(cc, w);
    const vel = ccVel(cc);
    landOk = rest.length >= 3 && rest.every(Number.isFinite) && rest[1] > -0.1 && rest[1] < 2.2 &&
      (ccGrounded(cc) || (vel.length >= 3 && Math.abs(vel[1]) < 0.6));

    if (typeof cc.jump === 'function') cc.jump();
    else ccStep(cc, w, 1 / 60, { jump: true });
    let maxY = rest[1];
    for (let i = 0; i < 45; i++) { ccStep(cc, w, 1 / 60, {}); maxY = Math.max(maxY, ccPos(cc)[1]); }
    const relanded = ccSettle(cc, w);
    jumpOk = maxY > rest[1] + 0.15 && relanded[1] < rest[1] + 0.35 && relanded.every(Number.isFinite);

    const before = ccPos(cc);
    if (typeof cc.dash === 'function') {
      try { cc.dash([1, 0, 0]); } catch { try { cc.dash(1, 0, 0); } catch { cc.dash(); } }
    } else {
      ccStep(cc, w, 1 / 60, { dash: true, move: [1, 0, 0] });
    }
    for (let i = 0; i < 30; i++) ccStep(cc, w, 1 / 60, {});
    const afterDash = ccPos(cc);
    const dashDist = Math.hypot(afterDash[0] - before[0], afterDash[2] - before[2]);
    dashOk = dashDist > 0.25 && afterDash.every(Number.isFinite);
    detail = `restY=${rest[1]?.toFixed(2)} grounded=${ccGrounded(cc)} jumpPeak=${maxY.toFixed(2)} dashDist=${dashDist.toFixed(2)}`;
  } catch (e) { detail = 'threw: ' + e.message; }
  check('character controller lands + grounded', landOk, detail);
  check('character controller jump rises + lands', jumpOk, detail);
  check('character controller dash displaces', dashOk, detail);
}
{
  let ok = false, detail = '';
  try {
    const w = makePhysicsWorld(true); // wall face at x = 1.15
    const cc = makeController(w, [0, 1, 0]);
    if (!cc) throw new Error('CharacterController constructor rejected all shapes');
    ccSettle(cc, w, 180);
    const input = { move: [1, 0, 0], axis: [1, 0], x: 1, right: true };
    for (let i = 0; i < 180; i++) ccStep(cc, w, 1 / 60, input);
    const p = ccPos(cc);
    ok = p.length >= 3 && p.every(Number.isFinite) && p[0] > 0.15 && p[0] < 1.05;
    detail = `x=${p[0]?.toFixed(3)} (wall face 1.15) y=${p[1]?.toFixed(3)}`;
  } catch (e) { detail = 'threw: ' + e.message; }
  check('character controller blocked by wall', ok, detail);
}

// --- GLB export -> parse round-trip + malformed input ---
{
  const glbScene = createScene();
  glbScene.add({ name: 'unit-cube', mesh: { geo: geo.cube(), material: material() }, position: [0, 1, 0] });
  const unwrapBytes = async (out) => {
    let v = out?.data || out?.bytes || out?.buffer || out;
    if (v && typeof v.arrayBuffer === 'function') v = await v.arrayBuffer();
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    return null;
  };
  const isGLB = (b) => !!b && b.length > 20 && b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46; // 'glTF'
  let bytes = null, exportDetail = '';
  for (const input of [glbScene, rig, fighterSample, { scene: glbScene }, geo.cube()]) {
    if (!input) continue;
    try {
      const candidate = await unwrapBytes(await exportGLB(input));
      if (isGLB(candidate)) { bytes = candidate; exportDetail = `${candidate.length} bytes`; break; }
    } catch { /* next input shape */ }
  }
  check('GLB export produces glTF binary', isGLB(bytes), exportDetail || 'no input shape produced a GLB');

  let roundTripOk = false, rtDetail = '';
  if (bytes) {
    try {
      const parsed = await parseGLB(bytes);
      const structure = parsed && (asList(parsed.meshes).length || asList(parsed.nodes).length ||
        asList(parsed.entities).length || bonesOf(parsed.rig || parsed).length ||
        parsed.scene || parsed.geometry || parsed.rig || (Array.isArray(parsed) && parsed.length));
      let finitePositions = true;
      const seen = new Set();
      const scan = (v, depth) => {
        if (!v || depth > 4 || seen.has(v)) return;
        if (typeof v === 'object') seen.add(v);
        if (ArrayBuffer.isView(v)) return;
        if (typeof v === 'object') {
          if (v.positions && (ArrayBuffer.isView(v.positions) || Array.isArray(v.positions))) {
            finitePositions = finitePositions && flatNums(v.positions).every(Number.isFinite);
          }
          for (const k of Object.keys(v).slice(0, 40)) scan(v[k], depth + 1);
        }
      };
      scan(parsed, 0);
      let reexport = 'n/a';
      try { reexport = isGLB(await unwrapBytes(await exportGLB(parsed))) ? 'ok' : 'no'; } catch { reexport = 'threw'; }
      roundTripOk = !!structure && finitePositions;
      rtDetail = `structure=${!!structure} finitePositions=${finitePositions} reexport=${reexport}`;
    } catch (e) { rtDetail = 'threw: ' + e.message; }
  }
  check('GLB parse round-trip', roundTripOk, rtDetail || 'no bytes to parse');

  const malformed = [
    new Uint8Array(0),
    new Uint8Array([1, 2, 3]),
    new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 255, 255, 255, 255]),
    new TextEncoder().encode('this is not a glb at all........'),
  ];
  let graceful = true, warnCount = 0;
  for (const bad of malformed) {
    const r = await captureWarnAsync(() => parseGLB(bad));
    warnCount += r.warnings.length;
    const empty = !r.result || r.result.error ||
      (typeof r.result === 'object' && !asList(r.result.meshes).length && !asList(r.result.nodes).length && !r.result.scene && !r.result.rig);
    const clearThrow = r.threw && /parseGLB|glb|magic|truncated|too small/i.test(String(r.threw.message || r.threw));
    if ((r.threw && !clearThrow) || (!r.threw && !empty)) graceful = false;
  }
  check('malformed GLB graceful (clear error or empty result)', graceful, `warnings=${warnCount}`);

  const skinJson = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: 152 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 12 },
      { buffer: 0, byteOffset: 48, byteLength: 48 },
      { buffer: 0, byteOffset: 96, byteLength: 8 },
      { buffer: 0, byteOffset: 104, byteLength: 24 },
      { buffer: 0, byteOffset: 128, byteLength: 24 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'VEC4' },
      { bufferView: 2, componentType: 5126, count: 3, type: 'VEC4' },
      { bufferView: 3, componentType: 5126, count: 2, type: 'SCALAR' },
      { bufferView: 4, componentType: 5126, count: 2, type: 'VEC3' },
      { bufferView: 5, componentType: 5126, count: 2, type: 'VEC3' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } }] }],
    nodes: [
      { name: 'Armature', translation: [10, 0, 0], children: [1, 4] },
      { name: 'Joint', translation: [0, 1, 0], children: [2] },
      { name: 'Helper', translation: [0, 2, 0], children: [3] },
      { name: 'Joint', translation: [0, 3, 0] },
      { name: 'SkinnedMesh', mesh: 0, skin: 0 },
    ],
    skins: [{ joints: [1, 3] }],
    animations: [{
      name: 'duplicate-joints',
      samplers: [{ input: 3, output: 4 }, { input: 3, output: 5 }],
      channels: [
        { sampler: 0, target: { node: 1, path: 'translation' } },
        { sampler: 1, target: { node: 3, path: 'translation' } },
      ],
    }],
  };
  const skinBin = new Uint8Array(152);
  new Float32Array(skinBin.buffer, 0, 9).set([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  new Uint8Array(skinBin.buffer, 36, 12).set([0, 5, 1, 0, 5, 5, 5, 5, 1, 0, 0, 0]);
  new Float32Array(skinBin.buffer, 48, 12).set([0.25, 0.25, 0.5, 0, 0.25, 0.25, 0.25, 0.25, 1, 0, 0, 0]);
  new Float32Array(skinBin.buffer, 96, 2).set([0, 1]);
  new Float32Array(skinBin.buffer, 104, 6).set([0, 0, 0, 2, 0, 0]);
  new Float32Array(skinBin.buffer, 128, 6).set([0, 0, 0, 0, 3, 0]);
  const jsonBytes = new TextEncoder().encode(JSON.stringify(skinJson));
  const jsonLength = (jsonBytes.length + 3) & ~3;
  const binLength = (skinBin.length + 3) & ~3;
  const skinGlb = new Uint8Array(12 + 8 + jsonLength + 8 + binLength);
  const skinView = new DataView(skinGlb.buffer);
  skinView.setUint32(0, 0x46546c67, true);
  skinView.setUint32(4, 2, true);
  skinView.setUint32(8, skinGlb.length, true);
  skinView.setUint32(12, jsonLength, true);
  skinView.setUint32(16, 0x4e4f534a, true);
  skinGlb.fill(0x20, 20, 20 + jsonLength);
  skinGlb.set(jsonBytes, 20);
  const binOffset = 20 + jsonLength;
  skinView.setUint32(binOffset, binLength, true);
  skinView.setUint32(binOffset + 4, 0x004e4942, true);
  skinGlb.set(skinBin, binOffset + 8);
  let skinRigOk = false, skinWeightsOk = false, skinAttachOk = false, duplicateTracksOk = false, skinDetail = '';
  try {
    const skinned = await parseGLB(skinGlb);
    const bones = skinned.rigs?.[0]?.bones || [];
    const rootBone = bones.find((bone) => bone.name === 'Joint');
    const handBone = bones.find((bone) => bone.name === 'Joint.1');
    const mesh = skinned.meshes?.[0];
    const rootPosition = rootBone?.bindPosition || rootBone?.position || [];
    const handPosition = handBone?.bindPosition || handBone?.position || [];
    skinRigOk = skinned.rigs?.[0]?.gltfWorldSpace === true
      && rootBone?.parentIndex === -1 && handBone?.parentIndex === 0
      && Math.abs(rootPosition[0] - 10) < 1e-3 && Math.abs(rootPosition[1] - 1) < 1e-3
      && Math.abs(handPosition[1] - 5) < 1e-3;
    const joints = mesh?.geometry?.skinIndices;
    const weights = mesh?.geometry?.skinWeights;
    skinWeightsOk = !!joints && !!weights && Array.from(joints).every((index) => index < 2)
      && [0, 1, 2].every((v) => Math.abs(weights[v * 4] + weights[v * 4 + 1] + weights[v * 4 + 2] + weights[v * 4 + 3] - 1) < 1e-5)
      && skinned.warnings.some((warning) => warning.includes('outside the active joint palette'));
    const attachedScene = createScene();
    const attached = await loadGLB(skinGlb, { scene: attachedScene });
    const animatedPose = attached.clips?.['duplicate-joints']?.sample(0.5) || {};
    duplicateTracksOk = Math.abs(animatedPose.Joint?.position?.[0] - 1) < 1e-5
      && Math.abs(animatedPose['Joint.1']?.position?.[1] - 1.5) < 1e-5;
    attachedScene.evaluate();
    const attachedMesh = attached.entities?.[0];
    skinAttachOk = !!attachedMesh && attachedMesh.parent !== null
      && Math.abs(attachedMesh.world[12] - 10) < 1e-3
      && Math.abs(attachedMesh.world[13]) < 1e-3
      && attachedMesh.rig?.gltfWorldSpace === true;
    skinDetail = `root=${rootPosition.slice(0, 3).join(',')} handLocal=${handPosition.slice(0, 3).join(',')}`;
  } catch (e) { skinDetail = `threw: ${e.message}`; }
  check('glTF skin includes non-joint ancestor transforms', skinRigOk, skinDetail);
  check('glTF skin drops JOINTS_0 outside active palette', skinWeightsOk);
  check('glTF load preserves node ancestor transforms', skinAttachOk);
  check('glTF duplicate-name joints keep independent animation channels', duplicateTracksOk);
  const cullRenderer = Object.create(Renderer.prototype);
  const cullResult = cullRenderer._cullAABB(null, {
    rig: { gltfWorldSpace: true, bounds: { min: [0, 0, 0], max: [0, 0, 0] } },
    mesh: { geo: { positions: new Float32Array(3), skinIndices: new Uint16Array(4), skinWeights: new Float32Array(4) } },
  });
  check('glTF world-space skin avoids placeholder-bound culling', cullResult === null);
}

// --- render-mode option parsing (only if a helper is exported) ---
{
  const helper = FOUR.parseRenderMode || FOUR.normalizeRenderMode || FOUR.resolveRenderMode;
  if (typeof helper === 'function') {
    let ok = true, detail = '';
    try {
      const valid = ['headless', 'headed', 'hybrid'].map((m) => String(helper(m)));
      const invalid = [helper('banana'), helper(null), helper(NaN)].map(String);
      ok = valid.every((v, i) => v.includes(['headless', 'headed', 'hybrid'][i])) &&
        invalid.every((v) => ['headless', 'headed', 'hybrid', 'null', 'undefined'].includes(v) || v.length > 0);
      detail = `valid=${valid.join('/')} invalid=${invalid.join('/')}`;
    } catch (e) { ok = false; detail = 'threw: ' + e.message; }
    check('render-mode option parsing', ok, detail);
  } else if (FOUR.RENDER_MODES) {
    const modes = asList(FOUR.RENDER_MODES).map(String);
    check('render-mode option parsing', modes.some((m) => /headless/.test(m)), `modes=${modes.join(',')}`);
  } else {
    skip('render-mode option parsing', 'no exported parse/normalize helper; create({renderMode}) covered in browser stages');
  }
}

// ================= creative APIs (v2.1) =================
// Modifiers / procedural scatter / principled material / collections /
// constraints / keyframes / drivers / setQuality / setPost. Every section
// feature-detects against the built bundle: absent API -> SKIP (dist may
// predate the feature), present API -> real behavioural assertions. Like
// the v2 contract above, adapters accept the plausible shapes (namespace
// vs flat exports, descriptor factories vs plain {type,...} specs,
// entity vs scene methods) while the checks assert outcomes, not shapes.
{
  const geoOf = (g) => g?.mesh?.geo || g?.geo || g?.geometry || g;
  const geoStats = (raw) => {
    const g = geoOf(raw);
    const pos = g?.positions || g?.position;
    const idx = g?.indices || g?.index;
    if (!pos || !idx || pos.length < 9 || idx.length < 3) return null;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let finite = true;
    for (let i = 0; i + 2 < pos.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = pos[i + k];
        if (!Number.isFinite(v)) finite = false;
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
    const normals = g.normals;
    return {
      g, finite, min, max,
      verts: pos.length / 3, tris: idx.length / 3, indexCount: idx.length,
      normalsFinite: !normals || Array.from(normals).every(Number.isFinite),
      indicesInRange: Array.from(idx).every((i) => Number.isInteger(i) && i >= 0 && i < pos.length / 3),
    };
  };
  const geoOk = (s) => !!s && s.finite && s.normalsFinite && s.indicesInRange;

  // --- modifiers: subdivision / mirror / array / solidify / unknown type ---
  const Mods = FOUR.Modifiers || FOUR.modifiers || geo.modifiers || FOUR.Modifier || null;
  const applyModifiers = FOUR.applyModifiers || Mods?.applyModifiers || Mods?.apply || geo.applyModifiers || null;
  const ModifierStack = FOUR.ModifierStack || Mods?.ModifierStack || Mods?.Stack || null;
  const modFn = (type) => Mods?.[type] || FOUR[type] || null;
  const hasModifiers = typeof applyModifiers === 'function' || typeof ModifierStack === 'function' ||
    ['subdivision', 'mirror', 'array', 'solidify'].some((t) => typeof modFn(t) === 'function');

  // Apply one modifier to a fresh base geometry through whichever entry
  // point the bundle exposes; returns geometry stats or null.
  function applyOneModifier(base, type, opts) {
    const attempts = [];
    if (typeof applyModifiers === 'function') {
      attempts.push(() => applyModifiers(base(), [{ type, ...opts }]));
      const f = modFn(type);
      if (typeof f === 'function') attempts.push(() => applyModifiers(base(), [f({ ...opts })]));
    }
    if (typeof ModifierStack === 'function') {
      attempts.push(() => {
        const s = createScene();
        const e = s.add({ mesh: { geo: base(), material: material() } });
        const stack = new ModifierStack(e);
        const f = modFn(type);
        let desc = { type, ...opts };
        if (typeof f === 'function') { try { desc = f({ ...opts }) || desc; } catch { /* plain spec */ } }
        if (typeof stack.add === 'function') stack.add(desc);
        else if (Array.isArray(stack.modifiers)) stack.modifiers.push(desc);
        if (typeof stack.apply === 'function') stack.apply();
        else if (typeof stack.evaluate === 'function') stack.evaluate();
        return e.mesh?.geo || e.geo || e.geometry;
      });
    }
    const direct = modFn(type);
    if (typeof direct === 'function') attempts.push(() => direct(base(), { ...opts }));
    for (const fn of attempts) {
      try {
        const stats = geoStats(fn());
        if (geoOk(stats)) return stats;
      } catch { /* next shape */ }
    }
    return null;
  }

  if (!hasModifiers) {
    for (const n of ['modifier subdivision grows + finite', 'modifier mirror duplicates across axis',
      'modifier array repeats + offsets', 'modifier solidify gives shell thickness',
      'applyModifiers unknown type graceful']) skip(n, 'no Modifiers/applyModifiers/ModifierStack in dist yet');
  } else {
    const cubeStats = geoStats(geo.cube());
    {
      const s = applyOneModifier(() => geo.cube(), 'subdivision', { levels: 1, renderLevels: 1 });
      check('modifier subdivision grows + finite',
        geoOk(s) && s.indexCount > cubeStats.indexCount &&
        s.max.every((v) => v <= 0.65) && s.min.every((v) => v >= -0.65) && s.max[0] > 0.2,
        s ? `tris ${cubeStats.tris}->${s.tris} bounds x[${s.min[0].toFixed(2)},${s.max[0].toFixed(2)}]` : 'no entry point produced geometry');
    }
    {
      // Cube shifted +1.2 on X so a mirror across X must duplicate it to -X.
      const shifted = () => {
        const g = geo.cube();
        g.positions = Float32Array.from(g.positions, (v, i) => (i % 3 === 0 ? v + 1.2 : v));
        if (g.aabb) g.aabb = [[0.7, -0.5, -0.5], [1.7, 0.5, 0.5]];
        return g;
      };
      const s = applyOneModifier(shifted, 'mirror', { axis: 'x', clip: false });
      check('modifier mirror duplicates across axis',
        geoOk(s) && s.min[0] < -0.4 && s.max[0] > 0.4 && s.indexCount > cubeStats.indexCount,
        s ? `tris=${s.tris} bounds x[${s.min[0].toFixed(2)},${s.max[0].toFixed(2)}]` : 'no entry point produced geometry');
    }
    {
      const s = applyOneModifier(() => geo.cube(), 'array',
        { count: 3, offset: [2, 0, 0], relativeOffset: [2, 0, 0] });
      check('modifier array repeats + offsets',
        geoOk(s) && s.indexCount >= cubeStats.indexCount * 2.5 && s.max[0] > 3,
        s ? `tris ${cubeStats.tris}->${s.tris} maxX=${s.max[0].toFixed(2)}` : 'no entry point produced geometry');
    }
    {
      const planeStats = geoStats(geo.plane(2, 2, 1));
      const s = applyOneModifier(() => geo.plane(2, 2, 1), 'solidify', { thickness: 0.2 });
      check('modifier solidify gives shell thickness',
        geoOk(s) && s.indexCount > planeStats.indexCount && (s.max[1] - s.min[1]) > 0.05,
        s ? `tris ${planeStats.tris}->${s.tris} yExtent=${(s.max[1] - s.min[1]).toFixed(3)}` : 'no entry point produced geometry');
    }
    {
      // Unknown modifier type: warn + skip, never throw, geometry survives.
      let ok = false, detail = '';
      if (typeof applyModifiers === 'function') {
        const r = captureWarn(() => applyModifiers(geo.cube(), [{ type: '__no_such_modifier__' }]));
        const s = geoStats(r.result);
        ok = !r.threw && geoOk(s) && s.indexCount >= cubeStats.indexCount &&
          (r.warnings.length > 0 || s.indexCount === cubeStats.indexCount);
        detail = `threw=${!!r.threw} warnings=${r.warnings.length} tris=${s?.tris ?? 'n/a'}`;
      } else if (typeof ModifierStack === 'function') {
        const r = captureWarn(() => {
          const s = createScene();
          const e = s.add({ mesh: { geo: geo.cube(), material: material() } });
          const stack = new ModifierStack(e);
          if (typeof stack.add === 'function') stack.add({ type: '__no_such_modifier__' });
          if (typeof stack.apply === 'function') stack.apply();
          return e.mesh?.geo;
        });
        const s = geoStats(r.result);
        ok = !r.threw && geoOk(s) && s.indexCount >= cubeStats.indexCount;
        detail = `via ModifierStack threw=${!!r.threw} warnings=${r.warnings.length} tris=${s?.tris ?? 'n/a'}`;
      } else {
        detail = 'modifiers present but no applyModifiers/ModifierStack to reject unknown type';
      }
      check('applyModifiers unknown type graceful', ok, detail);
    }
  }

  // --- procedural: seeded scatter determinism ---
  const Procedural = FOUR.Procedural || FOUR.procedural || null;
  const scatterPlain = FOUR.scatter || Procedural?.scatter || geo.scatter || null;
  const scatterVolume = FOUR.scatterInVolume || Procedural?.scatterInVolume || Procedural?.scatterInBox || null;
  const scatterSurface = FOUR.scatterOnSurface || Procedural?.scatterOnSurface || null;
  const seededRandomFn = FOUR.seededRandom || FOUR.createRNG ||
    Procedural?.seededRandom || Procedural?.createRNG || Procedural?.rng || null;
  const transformPos = (t) => {
    const p = t?.position || t?.pos || t?.translation || (Array.isArray(t) ? t : null);
    const n = flatNums(p);
    return n.length >= 3 ? n.slice(0, 3) : null;
  };
  // One seeded scatter call through whichever entry point exists.
  const scatterCall = (seed) => {
    if (typeof scatterVolume === 'function') {
      return { kind: 'scatterInVolume', points: scatterVolume({ count: 24, seed, bounds: [[-10, 0, -10], [10, 2, 10]] }) };
    }
    if (typeof scatterSurface === 'function') {
      return { kind: 'scatterOnSurface', points: scatterSurface(geo.plane(20, 20, 1), { count: 24, seed }) };
    }
    return {
      kind: 'scatter',
      points: scatterPlain({ count: 24, seed, area: [20, 20], minDistance: 0.5, scale: [0.6, 1.6], rotationY: true }),
    };
  };
  if (!scatterPlain && !scatterVolume && !scatterSurface) {
    skip('procedural scatter seeded determinism', 'no scatter/scatterInVolume/scatterOnSurface in dist yet');
  } else {
    let ok = false, detail = '';
    try {
      const first = scatterCall(1337);
      const a = asList(first.points).map(transformPos);
      const b = asList(scatterCall(1337).points).map(transformPos);
      const c = asList(scatterCall(4242).points).map(transformPos);
      const same = a.length === b.length && a.every((p, i) => p && b[i] &&
        p.every((v, k) => Math.abs(v - b[i][k]) < 1e-9));
      const differs = c.length !== a.length || c.some((p, i) => !p || !a[i] ||
        p.some((v, k) => Math.abs(v - a[i][k]) > 1e-6));
      const finite = a.length > 0 && a.every((p) => p && p.every(Number.isFinite));
      ok = finite && a.length >= 12 && same && differs;
      detail = `via=${first.kind} count=${a.length} sameSeedIdentical=${same} otherSeedDiffers=${differs} finite=${finite}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('procedural scatter seeded determinism', ok, detail);
  }
  if (typeof seededRandomFn !== 'function') {
    skip('procedural seeded RNG determinism', 'no createRNG/seededRandom in dist yet');
  } else {
    let ok = false, detail = '';
    try {
      const seq = (seed) => { const r = seededRandomFn(seed); return [r(), r(), r(), r()]; };
      const a = seq(42), b = seq(42), c = seq(43);
      ok = a.every((v) => Number.isFinite(v) && v >= 0 && v < 1) &&
        a.every((v, i) => v === b[i]) && a.some((v, i) => v !== c[i]);
      detail = `seq42=${a.map((v) => v.toFixed(3)).join(',')}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('procedural seeded RNG determinism', ok, detail);
  }
  if (typeof seededRandomFn === 'function') {
    let ok = false, detail = '';
    try {
      const rng = seededRandomFn('uniform-int-regression');
      const expected = seededRandomFn('uniform-int-regression');
      const counts = [0, 0, 0, 0, 0];
      for (let i = 0; i < 10000; i++) {
        const n = rng.int(-2, 2);
        if (n < -2 || n > 2) throw new Error(`out of range: ${n}`);
        counts[n + 2]++;
      }
      for (let i = 0; i < 10000; i++) expected();
      const next = rng();
      const expectedNext = expected();
      ok = counts.every((n) => n > 1800 && n < 2200) && next === expectedNext;
      detail = `counts=${counts.join('/')} oneSample=${next === expectedNext}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('procedural seeded integer sampling', ok, detail);
  }

  // --- principled material aliases + procedural field ---
  const principledFn = FOUR.principledMaterial || FOUR.principled || null;
  // Probe: stale dist stores baseColor verbatim without mapping it to
  // color, so alias behaviour (not field presence) is the feature test.
  let aliasProbe = false;
  try { const p = material({ baseColor: '#00ff00' }); aliasProbe = Math.abs(p.color[1] - 1) < 1e-6 && p.color[0] < 0.01; } catch { aliasProbe = false; }
  if (typeof principledFn !== 'function' && !aliasProbe) {
    for (const n of ['principled material aliases (baseColor/alpha)',
      'principled fields clamped (clearcoat/ior)', 'material procedural field retained + sanitized']) {
      skip(n, 'no principledMaterial/baseColor alias in dist yet');
    }
  } else {
    const makePrincipled = (props) => (typeof principledFn === 'function' ? principledFn(props) : material(props));
    {
      let ok = false, detail = '';
      try {
        const m = makePrincipled({ baseColor: '#ff0000', alpha: 0.5, metallic: 0.85, roughness: 0.42 });
        ok = Math.abs(m.color[0] - 1) < 1e-6 && m.color[1] < 0.01 && m.color[2] < 0.01 &&
          Math.abs(m.opacity - 0.5) < 1e-6 && Math.abs(m.metallic - 0.85) < 1e-6;
        detail = `color=${m.color.map((v) => v.toFixed(2)).join(',')} opacity=${m.opacity}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('principled material aliases (baseColor/alpha)', ok, detail);
    }
    {
      let ok = false, detail = '';
      try {
        const m = makePrincipled({ clearcoat: 2, clearcoatRoughness: -1, ior: 99, specular: 0.6 });
        ok = isNum(m.clearcoat) && m.clearcoat >= 0 && m.clearcoat <= 1 &&
          isNum(m.ior) && m.ior >= 1 && m.ior <= 3 &&
          (m.clearcoatRoughness == null || (isNum(m.clearcoatRoughness) && m.clearcoatRoughness >= 0 && m.clearcoatRoughness <= 1));
        detail = `clearcoat=${m.clearcoat} clearcoatRoughness=${m.clearcoatRoughness} ior=${m.ior} specular=${m.specular}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('principled fields clamped (clearcoat/ior)', ok, detail);
    }
    {
      let ok = false, detail = '';
      try {
        const good = makePrincipled({ procedural: { type: 'noise', scale: 4, detail: 5 } });
        const bad = makePrincipled({ procedural: { type: 'noise', scale: NaN, detail: Infinity } });
        const retained = good.procedural && (good.procedural.type === 'noise' || good.procedural.kind === 'noise') &&
          isNum(good.procedural.scale) && good.procedural.scale > 0;
        const sanitized = !bad.procedural || isNum(bad.procedural.scale);
        ok = !!retained && sanitized;
        detail = `procedural=${JSON.stringify(good.procedural)} badScale=${bad.procedural?.scale ?? 'dropped'}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('material procedural field retained + sanitized', ok, detail);
    }
  }

  // --- collections + constraints + keyframes/drivers ---
  const constraintFactories = FOUR.constraints || null;
  const probeScene = createScene();
  const probeEntity = probeScene.add({ name: 'probe', collection: 'Probe', position: [0, 0, 0] });
  const hasCollections = typeof FOUR.Collection === 'function' ||
    ['createCollection', 'addCollection', 'getCollection', 'collection', 'setCollectionVisible']
      .some((m) => typeof probeScene[m] === 'function') ||
    probeEntity.collection === 'Probe';
  const hasConstraints = typeof probeEntity.addConstraint === 'function' ||
    typeof probeScene.addConstraint === 'function' ||
    typeof FOUR.addConstraint === 'function' || !!constraintFactories ||
    typeof FOUR.updateConstraints === 'function';
  const evaluateScene = (s, time) => {
    try { FOUR.updateConstraints?.(s, 1 / 60); } catch { /* scene.evaluate may own it */ }
    if (isNum(time)) { try { s.time = time; } catch { /* read-only time */ } }
    s.evaluate(time);
  };
  const addConstraint = (s, entity, type, opts) => {
    const spec = { type, ...opts };
    if (typeof entity.addConstraint === 'function') {
      const r = entity.addConstraint(spec);
      if (r !== null && r !== false) return r;
      const factory = constraintFactories?.[type];
      if (typeof factory === 'function') return entity.addConstraint(factory({ ...opts }));
      return r;
    }
    if (typeof s.addConstraint === 'function') {
      const r = s.addConstraint(entity, spec);
      return (r !== null && r !== false) ? r : s.addConstraint({ entity, ...spec });
    }
    if (typeof FOUR.addConstraint === 'function') return FOUR.addConstraint(s, entity, spec);
    return null;
  };
  const worldPos = (e) => [e.world?.[12], e.world?.[13], e.world?.[14]];
  const near = (a, b, eps = 0.05) => a.every((v, i) => Number.isFinite(v) && Math.abs(v - b[i]) <= eps);

  if (!hasCollections) {
    skip('collections group + visibility', 'no Collection/collection API in dist yet');
  } else {
    let ok = false, detail = '';
    try {
      const s = createScene();
      const a = s.add({ name: 'col-a', collection: 'Props', position: [0, 0, 0] });
      const b = s.add({ name: 'col-b', collection: 'Props', position: [1, 0, 0] });
      let col = null, mode = 'entity-tag';
      if (typeof s.createCollection === 'function') { col = s.createCollection('Props'); mode = 'scene.createCollection'; }
      else if (typeof s.addCollection === 'function') { col = s.addCollection('Props'); mode = 'scene.addCollection'; }
      else if (typeof FOUR.Collection === 'function') {
        mode = 'Collection class';
        for (const args of [[s, 'Props'], ['Props'], [{ name: 'Props', scene: s }]]) {
          try { col = new FOUR.Collection(...args); if (col) break; } catch { col = null; }
        }
      }
      if (col) {
        if (typeof col.add === 'function') { col.add(a); col.add(b); }
        else if (typeof col.addEntity === 'function') { col.addEntity(a); col.addEntity(b); }
        else if (Array.isArray(col.entities)) col.entities.push(a, b);
        // Register only a standalone collection; scene-owned ones already are.
        if (col.scene !== s && s.getCollection?.('Props') !== col) {
          try { s.add(col); } catch { /* collection may not be a scene entity */ }
        }
      }
      const lookup = s.getCollection?.('Props') || s.collection?.('Props') ||
        s.collections?.get?.('Props') || s.collections?.Props || col;
      const members = asList(
        (typeof lookup?.entities === 'function' ? lookup.entities() : lookup?.entities) ||
        lookup?.children || lookup?.members || lookup?.items ||
        (typeof s.findInCollection === 'function' ? s.findInCollection('Props') : null) || lookup);
      const memberHas = (e) => members.includes(e) || lookup?.has?.(e) === true ||
        (typeof s.entitiesInCollection === 'function' && asList(s.entitiesInCollection('Props')).includes(e));
      const grouped = (memberHas(a) && memberHas(b)) ||
        (a.collection === 'Props' && b.collection === 'Props' && !!lookup) ||
        (a.collection === 'Props' && b.collection === 'Props' && mode === 'entity-tag');
      // Visibility toggle only where the API offers one.
      let visibility = 'n/a';
      const setVis = (v) => {
        if (typeof lookup?.setVisible === 'function') lookup.setVisible(v);
        else if (typeof s.setCollectionVisible === 'function') s.setCollectionVisible('Props', v);
        else if (lookup && 'visible' in lookup) lookup.visible = v;
        else return false;
        return true;
      };
      if (setVis(false)) {
        const hidden = (a.visible === false && b.visible === false) || lookup?.visible === false;
        setVis(true);
        const restored = (a.visible !== false && b.visible !== false) || lookup?.visible !== false;
        visibility = hidden && restored ? 'toggle ok' : `hidden=${hidden} restored=${restored}`;
        ok = grouped && hidden && restored;
      } else {
        ok = grouped;
      }
      detail = `mode=${mode} members=${members.length} grouped=${grouped} visibility=${visibility}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('collections group + visibility', ok, detail);
  }

  if (!hasConstraints) {
    for (const n of ['constraint copyLocation/copyRotation', 'constraint limitLocation clamps',
      'constraint lookAt aims -Z at target']) skip(n, 'no constraint API in dist yet');
  } else {
    {
      let ok = false, detail = '';
      try {
        const s = createScene();
        const target = s.add({ name: 'copy-target', position: [3, 2, 1], rotation: quat.fromEulerDeg([0, 90, 0]) });
        const follower = s.add({ name: 'copy-follower', position: [0, 0, 0] });
        addConstraint(s, follower, 'copyLocation', { target, influence: 1 });
        addConstraint(s, follower, 'copyRotation', { target, influence: 1 });
        evaluateScene(s);
        const posOk = near(worldPos(follower), [3, 2, 1]) || near(follower.position, [3, 2, 1]);
        const dot = Math.abs(follower.rotation.reduce((sum, v, i) => sum + v * target.rotation[i], 0));
        ok = posOk && dot > 0.99;
        detail = `pos=${follower.position.map((v) => v.toFixed(2)).join(',')} rotDot=${dot.toFixed(3)}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('constraint copyLocation/copyRotation', ok, detail);
    }
    {
      let ok = false, detail = '';
      try {
        const s = createScene();
        const e = s.add({ name: 'limited', position: [10, -5, 0] });
        addConstraint(s, e, 'limitLocation', { min: [-1, 0, -1], max: [1, 2, 1] });
        evaluateScene(s);
        const p = worldPos(e).every(Number.isFinite) ? worldPos(e) : e.position;
        ok = p[0] <= 1.01 && p[0] >= -1.01 && p[1] >= -0.01 && p[1] <= 2.01 && p[2] >= -1.01 && p[2] <= 1.01 &&
          Math.abs(p[0] - 1) < 0.05 && Math.abs(p[1]) < 0.05;
        detail = `clamped=${p.map((v) => v.toFixed(2)).join(',')}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('constraint limitLocation clamps', ok, detail);
    }
    {
      let ok = false, detail = '';
      try {
        const s = createScene();
        const target = s.add({ name: 'look-target', position: [5, 0, 0] });
        const e = s.add({ name: 'looker', position: [0, 0, 0] });
        addConstraint(s, e, 'lookAt', { target, trackAxis: '-Z', upAxis: 'Y' });
        evaluateScene(s);
        const [x, y, z, w] = e.rotation;
        // Rotate local -Z by the entity quaternion.
        const fwd = [
          -2 * (x * z + w * y),
          -2 * (y * z - w * x),
          -(1 - 2 * (x * x + y * y)),
        ];
        const dot = fwd[0]; // target direction is +X
        ok = fwd.every(Number.isFinite) && dot > 0.9;
        detail = `forward=${fwd.map((v) => v.toFixed(2)).join(',')} dot(+X)=${dot.toFixed(3)}`;
      } catch (e) { detail = 'threw: ' + e.message; }
      check('constraint lookAt aims -Z at target', ok, detail);
    }
  }

  const hasKeyframes = typeof probeEntity.keyframe === 'function' ||
    typeof probeScene.addKeyframe === 'function' || typeof probeScene.addKeyframeTrack === 'function' ||
    typeof FOUR.KeyframeTrack === 'function';
  if (!hasKeyframes) {
    skip('keyframes interpolate + hold ends', 'no keyframe API in dist yet');
  } else {
    let ok = false, detail = '';
    try {
      const s = createScene();
      const e = s.add({ name: 'keyframed', position: [0, 0, 0] });
      let sample = null;
      if (typeof e.keyframe === 'function') {
        e.keyframe('position.y', 0, 0);
        e.keyframe('position.y', 4, 2);
      } else if (typeof s.addKeyframe === 'function') {
        s.addKeyframe(e, 'position.y', 0, 0);
        s.addKeyframe(e, 'position.y', 4, 2);
      } else if (typeof s.addKeyframeTrack === 'function') {
        const track = s.addKeyframeTrack(e, { target: 'position.y', keys: [[0, 0], [2, 4]] });
        if (typeof track?.sample === 'function') sample = (t) => track.sample(t);
      } else if (typeof FOUR.KeyframeTrack === 'function') {
        const track = new FOUR.KeyframeTrack({ entity: e, target: 'position.y', keys: [[0, 0], [2, 4]] });
        if (typeof s.addKeyframeTrack === 'function') s.addKeyframeTrack(track);
        else if (Array.isArray(s.keyframeTracks)) s.keyframeTracks.push(track);
        if (typeof track.sample === 'function') sample = (t) => track.sample(t);
      }
      evaluateScene(s, 1);
      const mid = e.position[1];
      evaluateScene(s, 99);
      const end = e.position[1];
      evaluateScene(s, 0);
      const start = e.position[1];
      const sceneDriven = mid > 1.5 && mid < 2.5 && Math.abs(end - 4) < 0.05 && Math.abs(start) < 0.05;
      const sampleDriven = sample && Math.abs(sample(1) - 2) < 0.05 &&
        Math.abs(sample(99) - 4) < 1e-6 && Math.abs(sample(-5)) < 1e-6;
      ok = sceneDriven || !!sampleDriven;
      detail = `y@0=${start.toFixed(2)} y@1=${mid.toFixed(2)} y@99=${end.toFixed(2)}${sample ? ` sample@1=${sample(1)}` : ''}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('keyframes interpolate + hold ends', ok, detail);
  }

  const hasDrivers = typeof probeEntity.addDriver === 'function' ||
    typeof probeScene.addDriver === 'function' || typeof FOUR.Driver === 'function';
  if (!hasDrivers) {
    skip('drivers drive target path live', 'no driver API in dist yet');
  } else {
    // Expression may be a string ('x * 2', codegen form) or a function
    // (Driver class form); try both on fresh scenes.
    const attemptDriver = (expression) => {
      const s = createScene();
      const src = s.add({ name: 'driver-src', position: [0, 3, 0] });
      const dst = s.add({ name: 'driver-dst', position: [0, 0, 0] });
      if (typeof dst.addDriver === 'function') {
        dst.addDriver('position.x', { target: src, path: 'position.y', expression });
      } else if (typeof s.addDriver === 'function') {
        s.addDriver(dst, {
          source: { entity: src, path: 'position.y' }, path: 'position.x', expression,
        });
      } else if (typeof FOUR.Driver === 'function') {
        const driver = new FOUR.Driver({
          source: { entity: src, path: 'position.y' },
          target: dst, path: 'position.x',
          expression: typeof expression === 'function' ? expression : (x) => x * 2,
        });
        if (Array.isArray(s.drivers)) s.drivers.push(driver);
        else if (typeof driver.evaluate === 'function') driver.evaluate(s);
      }
      evaluateScene(s);
      const first = dst.position[0];
      src.position = [0, 4, 0];
      s.touch?.(src);
      evaluateScene(s);
      return { first, second: dst.position[0] };
    };
    let ok = false, detail = '';
    for (const expr of ['x * 2', (x) => x * 2]) {
      try {
        const { first, second } = attemptDriver(expr);
        detail = `expr=${typeof expr} x@srcY3=${first} x@srcY4=${second}`;
        if (Math.abs(first - 6) < 0.05 && Math.abs(second - 8) < 0.05) { ok = true; break; }
      } catch (e) { detail = 'threw: ' + e.message; }
    }
    check('drivers drive target path live', ok, detail);
  }

  // --- setQuality / setPost (Engine methods; fake-this in Node) ---
  const engineProto = FOUR.Engine?.prototype;
  const fakeEngine = () => ({
    quality: 'high', bloom: true, ssao: true, ssr: true, volumetric: true,
    fxaa: true, gi: true, shadows: true, _postOverrides: {},
    log() {}, resize() {},
  });
  if (typeof engineProto?.setQuality !== 'function') {
    skip('engine setQuality presets + unknown keeps', 'Engine.setQuality absent in dist');
  } else {
    let ok = false, detail = '';
    try {
      const names = FOUR.PRESETS ? Object.keys(FOUR.PRESETS) : ['low', 'high'];
      const low = names.includes('low') ? 'low' : names[0];
      const high = names.includes('cinematic') ? 'cinematic' : (names.includes('high') ? 'high' : names[names.length - 1]);
      const fake = fakeEngine();
      engineProto.setQuality.call(fake, low);
      const appliedLow = fake.quality === low;
      engineProto.setQuality.call(fake, '__no_such_quality__');
      const keptAfterUnknown = fake.quality === low;
      engineProto.setQuality.call(fake, high);
      ok = appliedLow && keptAfterUnknown && fake.quality === high &&
        [fake.bloom, fake.ssao, fake.shadows].every((v) => typeof v === 'boolean');
      detail = `presets=${names.join('/')} low=${appliedLow} unknownKept=${keptAfterUnknown} final=${fake.quality}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('engine setQuality presets + unknown keeps', ok, detail);
  }
  if (typeof engineProto?.setPost !== 'function') {
    skip('engine setPost toggles + unknown key ignored', 'Engine.setPost absent in dist yet');
  } else {
    let ok = false, detail = '';
    try {
      const fake = fakeEngine();
      engineProto.setPost.call(fake, { bloom: false, ssao: true, __bogus_pass__: true });
      const toggled = fake.bloom === false && fake.ssao === true && fake.__bogus_pass__ === undefined;
      let getPostOk = true;
      if (typeof engineProto.getPost === 'function') {
        const post = engineProto.getPost.call(fake);
        getPostOk = post.bloom === false && post.ssao === true;
      }
      ok = toggled && getPostOk;
      detail = `bloom=${fake.bloom} ssao=${fake.ssao} bogus=${String(fake.__bogus_pass__)} getPost=${getPostOk}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('engine setPost toggles + unknown key ignored', ok, detail);
  }
}

// ================= wasm core / core entry / hostile surfaces =================
// Direct assertions (no feature-detect skips): these surfaces ship in the
// current dist, so a regression must fail loudly. Hostile batteries group
// many sub-cases into one check and name any failing sub-case in detail.
{
  const maxDiff = (a, b) => {
    let m = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    return m;
  };
  const particleData = (n) => {
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    const life = new Float32Array(n), grav = new Float32Array(n), drag = new Float32Array(n);
    const swirl = new Float32Array(n), turb = new Float32Array(n), seed = new Float32Array(n);
    const center = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([i % 7 - 3, i % 5, i % 3], i * 3);
      vel.set([0.1, -0.2, 0.05], i * 3);
      life[i] = 1 + (i % 3); grav[i] = -9.8; drag[i] = 0.99;
      swirl[i] = 0.1; turb[i] = 0.2; seed[i] = i * 0.37;
    }
    return [pos, vel, life, grav, drag, swirl, turb, seed, center];
  };

  // --- wasm exports / thresholds ---
  {
    const t = FOUR.DEFAULT_THRESHOLDS || {};
    const kernels = ['particlesStep', 'physicsSpheres', 'worldMatrices', 'skinPalette', 'skinVertices'];
    const ok = Number.isInteger(FOUR.WASM_ABI_VERSION) && FOUR.WASM_ABI_VERSION >= 1 &&
      Object.isFrozen(t) &&
      ['particles', 'physics', 'worldMatrices', 'skinPalette', 'skinVertices']
        .every((k) => t[k] > 0) && // Infinity (never copy-path) is a valid threshold
      kernels.every((k) => typeof FOUR.jsKernels?.[k] === 'function') &&
      ['loadWasmCore', 'createCoreFromBytes', 'createJsCore', 'FourCore', 'WasmBuffer']
        .every((k) => typeof FOUR[k] === 'function');
    check('wasm exports + frozen thresholds', ok,
      `abi=${FOUR.WASM_ABI_VERSION} thresholds=${Object.entries(t).map(([k, v]) => k + '=' + v).join(',')}`);
  }

  // --- wasm embedded load + garbage-bytes fallback ---
  let wasmCore = null;
  {
    let ok = false, detail = '';
    try {
      wasmCore = await FOUR.loadWasmCore(undefined, { force: 'wasm' });
      ok = wasmCore.wasmAvailable === true && wasmCore.backend === 'wasm' &&
        wasmCore.loadError === null && wasmCore.memoryBytes > 0;
      detail = `backend=${wasmCore.backend} memoryBytes=${wasmCore.memoryBytes} loadError=${wasmCore.loadError}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm embedded core loads', ok, detail);
  }
  {
    let ok = false, detail = '';
    try {
      const bad = await FOUR.createCoreFromBytes(new Uint8Array([1, 2, 3]));
      const empty = await FOUR.loadWasmCore(new Uint8Array(0));
      const data = particleData(4);
      const alive = bad.particlesStep(...data, 1 / 60, [0, 0, 0], 0);
      ok = bad.wasmAvailable === false && bad.backend === 'js' &&
        typeof bad.loadError === 'string' && bad.loadError.length > 0 &&
        empty.backend === 'js' && !!empty.loadError &&
        alive === 4 && data[0].every(Number.isFinite) && bad.stats.jsCalls === 1;
      detail = `backend=${bad.backend} loadError=${JSON.stringify(bad.loadError)} alive=${alive}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm garbage bytes fall back to JS kernels', ok, detail);
  }
  {
    const js = FOUR.createJsCore();
    let ptrMsg = '', allocMsg = '';
    try { js.ptr.particlesStep(); } catch (e) { ptrMsg = e.message; }
    try { js.allocF32(4); } catch (e) { allocMsg = e.message; }
    check('JS core ptr/alloc throw clear WASM error',
      js.wasmAvailable === false && js.backend === 'js' && js.memoryBytes === 0 &&
      /WASM/.test(ptrMsg) && /JS fallback/.test(ptrMsg) && /WASM/.test(allocMsg),
      `ptr=${JSON.stringify(ptrMsg.slice(0, 60))}...`);
  }

  // --- wasm vs JS kernel equivalence (forced wasm, epsilon equality) ---
  {
    let ok = false, detail = '';
    try {
      const a = particleData(64), b = particleData(64);
      const aliveW = wasmCore.particlesStep(...a, 1 / 60, [0.5, 0, -0.25], 1.25);
      const aliveJ = FOUR.createJsCore().particlesStep(...b, 1 / 60, [0.5, 0, -0.25], 1.25);
      const diff = Math.max(maxDiff(a[0], b[0]), maxDiff(a[1], b[1]), maxDiff(a[2], b[2]));
      ok = aliveW === aliveJ && aliveW === 64 && diff < 1e-5 && a[0].every(Number.isFinite);
      detail = `alive wasm/js=${aliveW}/${aliveJ} maxDiff=${diff.toExponential(2)}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm particlesStep matches JS twin', ok, detail);
  }
  {
    let ok = false, detail = '';
    try {
      // Overlapping pair + floor contact + static body.
      const mk = () => [
        new Float32Array([0, 0.4, 0, 0.6, 0.4, 0, 5, 5, 5]),
        new Float32Array([1, 0, 0, -1, 0, 0, 0, 0, 0]),
        new Float32Array([0.5, 0.5, 0.5]),
        new Float32Array([1, 1, 0]),
      ];
      const a = mk(), b = mk();
      wasmCore.physicsSpheres(...a, 1 / 60, { restitution: 0.5, friction: 0.1 });
      FOUR.createJsCore().physicsSpheres(...b, 1 / 60, { restitution: 0.5, friction: 0.1 });
      const diff = Math.max(maxDiff(a[0], b[0]), maxDiff(a[1], b[1]));
      const separated = a[0][3] - a[0][0] > 0.6; // pushed apart from 0.6 overlap
      const floored = a[0][1] >= 0.5 - 1e-6 && a[0][4] >= 0.5 - 1e-6;
      const staticHeld = a[0][6] === 5 && a[0][7] === 5 && a[0][8] === 5;
      ok = diff < 1e-5 && separated && floored && staticHeld && a[0].every(Number.isFinite);
      detail = `maxDiff=${diff.toExponential(2)} separated=${separated} floored=${floored} staticHeld=${staticHeld}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm physicsSpheres matches JS twin', ok, detail);
  }
  {
    let ok = false, detail = '';
    try {
      const js = FOUR.createJsCore();
      // worldMatrices: parent chain, zero quat (identity), NaN quat, bad parent.
      const mkWorld = () => [
        new Float32Array([
          0, 1, 0, 0, 0, 0, 1, 1, 1, 1,
          2, 0, 0, 0, 0, 0, 0, 2, 2, 2,
          0, 0, 3, NaN, NaN, NaN, NaN, 1, 1, 1,
        ]),
        new Int32Array([-1, 0, 99]),
        new Float32Array(48),
      ];
      const wa = mkWorld(), wb = mkWorld();
      const nW = wasmCore.worldMatrices(...wa), nJ = js.worldMatrices(...wb);
      const worldDiff = maxDiff(wa[2], wb[2]);
      const childWorld = [wa[2][28], wa[2][29], wa[2][30]]; // parent offset applied
      // skinPalette: translate +3 then inverse-bind -3 cancels.
      const bw = new Float32Array(16); bw[0] = bw[5] = bw[10] = bw[15] = 1; bw[12] = 3;
      const ib = new Float32Array(16); ib[0] = ib[5] = ib[10] = ib[15] = 1; ib[12] = -3;
      const palW = new Float32Array(16), palJ = new Float32Array(16);
      wasmCore.skinPalette(bw, ib, palW); js.skinPalette(bw, ib, palJ);
      // skinVertices: out-of-range bone index clamps, zero weights pass through.
      const palette = new Float32Array(32);
      palette[0] = palette[5] = palette[10] = palette[15] = 1;
      palette[16] = palette[21] = palette[26] = palette[31] = 1; palette[28] = 2;
      const mkSkin = () => [
        new Float32Array([1, 0, 0, 1, 0, 0, 1, 2, 3]),
        new Float32Array([0, 1, 0, 0, 1, 0, 0, 0, 1]),
        new Uint32Array([0, 999, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]),
        new Float32Array([0.5, 0.5, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]),
        palette, new Float32Array(9), new Float32Array(9),
      ];
      const sa = mkSkin(), sb = mkSkin();
      const vW = wasmCore.skinVertices(...sa), vJ = js.skinVertices(...sb);
      const skinDiff = Math.max(maxDiff(sa[5], sb[5]), maxDiff(sa[6], sb[6]));
      ok = nW === 3 && nJ === 3 && worldDiff < 1e-6 &&
        childWorld[0] === 2 && childWorld[1] === 1 &&
        wa[2].every(Number.isFinite) &&
        maxDiff(palW, palJ) < 1e-6 && Math.abs(palW[12]) < 1e-6 &&
        vW === 3 && vJ === 3 && skinDiff < 1e-6 &&
        sa[5][0] === 2 && sa[5][3] === 3 && // blended / bone-1 translated
        sa[5][6] === 1 && sa[5][7] === 2 && sa[5][8] === 3; // zero-weight passthrough
      detail = `worldDiff=${worldDiff.toExponential(2)} child=${childWorld.join(',')} skinDiff=${skinDiff.toExponential(2)} out=${[...sa[5]].join(',')}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm worldMatrices/skin matches JS twin (hostile inputs)', ok, detail);
  }
  {
    // Auto routing: small batch stays on JS even when WASM is available.
    let ok = false, detail = '';
    try {
      const auto = await FOUR.loadWasmCore();
      auto.particlesStep(...particleData(4), 1 / 60, [0, 0, 0], 0);
      const buf = wasmCore.allocF32(4);
      buf.view().set([1, 2, 3, 4]);
      const readBack = [...buf.view()];
      buf.free(); buf.free(); // double-free is a no-op
      let afterFree = '';
      try { buf.view(); } catch (e) { afterFree = e.message; }
      const ibuf = wasmCore.allocI32(2);
      ibuf.view().set([-3, 7]);
      const iRead = [...ibuf.view()];
      ibuf.free();
      wasmCore.dispose();
      ok = auto.wasmAvailable && auto.stats.jsCalls === 1 && auto.stats.wasmCalls === 0 &&
        readBack.join(',') === '1,2,3,4' && iRead.join(',') === '-3,7' &&
        /already freed/.test(afterFree);
      detail = `autoStats=${JSON.stringify(auto.stats)} readBack=${readBack.join(',')} afterFree=${JSON.stringify(afterFree)}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('wasm threshold routing + buffer lifecycle', ok, detail);
  }
  {
    // JS kernels directly: empty batches and a NaN particle.
    const empty = new Float32Array(0);
    const r0 = FOUR.jsKernels.particlesStep(empty, empty, empty, empty, empty, empty, empty, empty, empty, NaN, null, NaN);
    const r1 = FOUR.jsKernels.worldMatrices(empty, new Int32Array(0), empty);
    const r2 = FOUR.jsKernels.skinVertices(new Float32Array(3), new Float32Array(3),
      new Uint32Array(4), new Float32Array(4), empty, new Float32Array(3), new Float32Array(3));
    const data = particleData(2);
    data[0][0] = NaN; // poisoned particle is skipped, the other still steps
    const alive = FOUR.jsKernels.particlesStep(...data, 1 / 60, [0, 0, 0], 0);
    check('jsKernels empty/NaN inputs safe',
      r0 === 0 && r1 === 0 && r2 === 0 && alive === 1 &&
      [data[0][3], data[0][4], data[0][5]].every(Number.isFinite),
      `empty=${r0}/${r1}/${r2} aliveWithNaN=${alive}`);
  }

  // --- core entry (dist/four.core.js): included surfaces + exclusions ---
  const CORE = await import('../dist/four.core.js');
  {
    let ok = false, detail = '';
    try {
      const s = CORE.createScene();
      const e = s.add({ mesh: { geo: CORE.geo.cube(), material: CORE.material() }, position: [1, 2, 3] });
      s.evaluate();
      const mod = CORE.applyModifiers(CORE.geo.cube(), [{ type: 'array', count: 2, offset: [2, 0, 0] }]);
      const pts = CORE.scatter({ count: 8, seed: 7 });
      const pts2 = CORE.scatter({ count: 8, seed: 7 });
      ok = Math.abs(e.world[12] - 1) < 1e-6 && Math.abs(e.world[13] - 2) < 1e-6 &&
        mod.indices.length === 72 && mod.positions.every(Number.isFinite) &&
        pts.length === 8 && JSON.stringify(pts) === JSON.stringify(pts2) &&
        typeof CORE.create === 'function' && typeof CORE.Engine === 'function' &&
        typeof CORE.PhysicsWorld === 'function' && typeof CORE.ModifierStack === 'function';
      detail = `world=${e.world[12]},${e.world[13]} modTris=${mod.indices.length / 3} scatter=${pts.length}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('core entry included surfaces work', ok, detail);
  }
  {
    const attempts = [
      ['Rig', () => new CORE.Rig()], ['Bone', () => new CORE.Bone()],
      ['Animator', () => new CORE.Animator()], ['AnimationClip', () => new CORE.AnimationClip()],
      ['CombatSystem', () => new CORE.CombatSystem()], ['ImpactFX', () => new CORE.ImpactFX()],
      ['SceneEditor', () => new CORE.SceneEditor()],
      ['parseGLB', () => CORE.parseGLB()], ['loadGLB', () => CORE.loadGLB()],
      ['exportGLB', () => CORE.exportGLB()], ['createFighter', () => CORE.createFighter()],
      ['buildDemo', () => CORE.buildDemo()], ['createFightClips', () => CORE.createFightClips()],
      ['normalizeSkinWeights', () => CORE.normalizeSkinWeights()],
      ['attachFighterBoxes', () => CORE.attachFighterBoxes()],
    ];
    const bad = [];
    for (const [name, fn] of attempts) {
      try { fn(); bad.push(name + ':no-throw'); }
      catch (e) { if (!/core build excludes/.test(e.message)) bad.push(name + ':' + e.message); }
    }
    check('core entry exclusions throw clear error',
      bad.length === 0 && Array.isArray(CORE.DEMOS) && CORE.DEMOS.length === 0 &&
      Array.isArray(CORE.HUMANOID_BONES) && CORE.HUMANOID_BONES.length === 0 &&
      Object.isFrozen(CORE.DEMOS) && Object.isFrozen(CORE.HUMANOID_BONES),
      bad.length ? `bad=${bad.join(';')}` : `${attempts.length} stubs throw, DEMOS/HUMANOID_BONES empty+frozen`);
  }
  {
    // No-globals can only be proven in a fresh process (full entry already
    // installed window/global FOUR in this one).
    let ok = false, detail = '';
    try {
      const coreUrl = new URL('../dist/four.core.js', import.meta.url).href;
      const script = `const C = await import(${JSON.stringify(coreUrl)});` +
        `const s = C.createScene(); const e = s.add({ position: [1, 0, 0] }); s.evaluate();` +
        `console.log(JSON.stringify({ four: typeof globalThis.FOUR, Four: typeof globalThis.Four, x: e.world[12] }));`;
      const out = execFileSync(process.execPath,
        ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 15000 });
      const parsed = JSON.parse(out.trim().split('\n').pop());
      ok = parsed.four === 'undefined' && parsed.Four === 'undefined' && parsed.x === 1;
      detail = `child=${out.trim()}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('core entry installs no globals (fresh process)', ok, detail);
  }

  // --- modifiers: hostile battery ---
  {
    const geoFinite = (g) => !!g && g.positions.length > 0 &&
      g.positions.every(Number.isFinite) &&
      (!g.normals || g.normals.every(Number.isFinite)) &&
      Array.from(g.indices).every((i) => Number.isInteger(i) && i >= 0 && i < g.positions.length / 3);
    const cases = [
      ['subdiv levels NaN', [{ type: 'subdivision', levels: NaN }], (g) => g.indices.length > 36],
      ['subdiv levels 99 clamped', [{ type: 'subdivision', levels: 99 }], (g) => g.indices.length / 3 <= 768],
      ['subdiv levels -5 clamped', [{ type: 'subdivision', levels: -5 }], (g) => g.indices.length === 36],
      ['array count NaN', [{ type: 'array', count: NaN, offset: [2, 0, 0] }], null],
      ['array count 1e9 clamped', [{ type: 'array', count: 1e9, offset: [2, 0, 0] }], (g) => g.indices.length / 3 <= 12000],
      ['array count -3 + NaN offset', [{ type: 'array', count: -3, offset: [NaN, Infinity, null] }], null],
      ['mirror bogus axis', [{ type: 'mirror', axis: 'banana' }], null],
      ['mirror axis array', [{ type: 'mirror', axis: ['x', 'y'] }], null],
      ['solidify thickness NaN', [{ type: 'solidify', thickness: NaN }], null],
      ['solidify thickness -1', [{ type: 'solidify', thickness: -1 }], null],
      ['bevel NaN', [{ type: 'bevel', width: NaN, segments: NaN }], null],
      ['decimate ratio NaN', [{ type: 'decimate', ratio: NaN }], null],
      ['decimate ratio 99', [{ type: 'decimate', ratio: 99 }], null],
      ['null spec', [null], (g) => g.indices.length === 36],
      ['string spec', ['mirror'], null],
      ['empty stack', [], (g) => g.indices.length === 36],
      ['__proto__ type', [{ type: '__proto__' }], (g) => g.indices.length === 36],
      ['constructor type', [{ type: 'constructor' }], (g) => g.indices.length === 36],
    ];
    const bad = [];
    let warnings = 0;
    for (const [name, specs, extra] of cases) {
      const r = captureWarn(() => FOUR.applyModifiers(geo.cube(), specs));
      warnings += r.warnings.length;
      if (r.threw || !geoFinite(r.result) || (extra && !extra(r.result))) {
        bad.push(name + (r.threw ? ':threw' : ':bad-geo'));
      }
    }
    const nullGeo = captureWarn(() => FOUR.applyModifiers(null, [{ type: 'mirror' }]));
    const nullStack = captureWarn(() => FOUR.applyModifiers(geo.cube(), null));
    warnings += nullGeo.warnings.length + nullStack.warnings.length;
    if (nullGeo.threw || !nullGeo.result || nullGeo.result.positions.length !== 0) bad.push('null geo');
    if (nullStack.threw || !geoFinite(nullStack.result)) bad.push('null stack');
    check('modifiers hostile battery finite + clamped',
      bad.length === 0 && warnings > 0 && ({}).polluted === undefined,
      `${cases.length + 2} cases warnings=${warnings}${bad.length ? ' bad=' + bad.join(';') : ''}`);
  }
  {
    let ok = false, detail = '';
    const r = captureWarn(() => {
      const s = createScene();
      const e = s.add({ mesh: { geo: geo.cube(), material: material() } });
      const stack = new FOUR.ModifierStack(e);
      stack.add(null); stack.add({}); stack.add('mirror');
      stack.add(FOUR.modifiers.array({ count: 2, offset: [2, 0, 0] }));
      const g = stack.apply();
      return { stackLen: stack.stack.length, tris: g.indices.length / 3, finite: g.positions.every(Number.isFinite) };
    });
    const factories = [FOUR.modifiers.mirror(null), FOUR.modifiers.mirror('x'), FOUR.modifiers.array({ count: NaN })];
    ok = !r.threw && r.result.stackLen === 1 && r.result.tris === 24 && r.result.finite &&
      r.warnings.length >= 3 &&
      factories.every((d) => d && typeof d.type === 'string' && d.enabled === true);
    detail = r.threw ? 'threw: ' + r.threw.message
      : `stack=${r.result.stackLen} tris=${r.result.tris} warnings=${r.warnings.length}`;
    check('ModifierStack hostile descriptors rejected', ok, detail);
  }

  // --- procedural: hostile battery ---
  {
    const ptsFinite = (a) => Array.isArray(a) && a.every((p) => {
      const q = p?.position || p;
      return Array.isArray(q) && q.length >= 3 && q.slice(0, 3).every(Number.isFinite) &&
        (!p?.scale || p.scale.every(Number.isFinite)) &&
        (!p?.rotation || p.rotation.every(Number.isFinite));
    });
    const nanPlane = () => { const g = geo.plane(2, 2, 1); g.positions[0] = NaN; return g; };
    const cases = [
      ['scatter count NaN defaults', () => FOUR.scatter({ count: NaN, seed: 1 }), (a) => a.length > 0],
      ['scatter count -5 empty', () => FOUR.scatter({ count: -5 }), (a) => a.length === 0],
      ['scatter impossible minDistance terminates',
        () => FOUR.scatter({ count: 1000, area: [1, 1], minDistance: 10, seed: 1 }), (a) => a.length >= 1 && a.length < 1000],
      ['scatter area/seed NaN', () => FOUR.scatter({ count: 5, area: [NaN, Infinity], seed: NaN }), (a) => a.length === 5],
      ['scatter null opts', () => FOUR.scatter(null), (a) => a.length > 0],
      ['scatter hostile scale', () => FOUR.scatter({ count: 3, seed: 1, scale: [NaN, Infinity] }), (a) => a.length === 3],
      ['scatterInVolume inverted bounds',
        () => FOUR.scatterInVolume({ count: 10, seed: 1, bounds: [[10, 2, 10], [-10, 0, -10]] }), (a) => a.length === 10],
      ['scatterInVolume NaN bounds',
        () => FOUR.scatterInVolume({ count: 10, seed: 1, bounds: [[NaN, 0, 0], [Infinity, 1, 1]] }), (a) => a.length === 10],
      ['scatterOnSurface empty geo',
        () => FOUR.scatterOnSurface({ positions: new Float32Array(0), indices: new Uint32Array(0) }, { count: 5, seed: 1 }),
        (a) => a.length === 0],
      ['scatterOnSurface null geo', () => FOUR.scatterOnSurface(null, { count: 5 }), (a) => a.length === 0],
      ['scatterOnSurface NaN verts', () => FOUR.scatterOnSurface(nanPlane(), { count: 5, seed: 1 }), (a) => a.length === 5],
      ['instanceTransforms hostile',
        () => FOUR.instanceTransforms([{ position: [NaN, Infinity, 0], scale: NaN }, {}, null, 'x'], { seed: 1 }),
        (a) => a.length === 4],
      ['radialArray hostile', () => FOUR.radialArray({ count: NaN, radius: NaN }), (a) => a.length > 0 && a.length <= 100000],
      ['gridArray hostile', () => FOUR.gridArray({ count: [NaN, -1], spacing: NaN }), (a) => a.length > 0 && a.length <= 100000],
    ];
    const bad = [];
    for (const [name, fn, extra] of cases) {
      try {
        const a = fn();
        if (!ptsFinite(a) || !extra(a)) bad.push(name);
      } catch { bad.push(name + ':threw'); }
    }
    // RNG / merge / transform / instances hostile inputs.
    const rngVals = [NaN, -1, 'x', Infinity].map((s) => FOUR.createRNG(s)());
    if (!rngVals.every((v) => Number.isFinite(v) && v >= 0 && v < 1)) bad.push('createRNG hostile seed');
    const merged = captureWarn(() => FOUR.mergeGeometries([geo.cube(), null, {}]));
    if (merged.threw || merged.result.positions.length !== 72 ||
      !merged.result.positions.every(Number.isFinite)) bad.push('mergeGeometries hostile');
    const transformed = FOUR.transformGeometry(geo.cube(),
      { position: [NaN, 0, 0], scale: NaN, rotation: [NaN, 0, 0, NaN] });
    if (!transformed.positions.every(Number.isFinite)) bad.push('transformGeometry NaN');
    const inst = FOUR.createInstances({ geoName: 'constructor', transforms: [{ position: [0, 0, 0] }] });
    if (!inst.mesh.geo.positions.every(Number.isFinite) || !inst.mesh.geo.positions.length) {
      bad.push('createInstances geoName=constructor');
    }
    check('procedural hostile battery finite + bounded', bad.length === 0,
      `${cases.length + 4} cases${bad.length ? ' bad=' + bad.join(';') : ''}`);
  }

  // --- constraints / drivers / keyframes: hostile battery ---
  {
    const bad = [];
    const run = (name, fn) => {
      const r = captureWarn(fn);
      if (r.threw) bad.push(name + ':threw');
      else if (!r.result) bad.push(name);
    };
    run('unknown type', () => {
      const s = createScene(); const e = s.add({ position: [0, 0, 0] });
      const r = captureWarn(() => s.addConstraint(e, { type: '__nope__' }));
      s.evaluate();
      return !r.threw && e.position.every(Number.isFinite);
    });
    run('null target', () => {
      const s = createScene(); const e = s.add({ position: [1, 2, 3] });
      captureWarn(() => s.addConstraint(e, { type: 'copyLocation', target: null, influence: NaN }));
      s.evaluate();
      return JSON.stringify(e.position) === '[1,2,3]';
    });
    run('self target', () => {
      const s = createScene(); const e = s.add({ position: [1, 0, 0] });
      captureWarn(() => s.addConstraint(e, { type: 'copyLocation', target: e }));
      s.evaluate();
      return e.position[0] === 1 && e.position.every(Number.isFinite);
    });
    run('cycle A<->B detected', () => {
      const s = createScene();
      const a = s.add({ position: [1, 0, 0] }); const b = s.add({ position: [0, 2, 0] });
      captureWarn(() => {
        s.addConstraint(a, { type: 'copyLocation', target: b });
        s.addConstraint(b, { type: 'copyLocation', target: a });
      });
      s.evaluate(); s.evaluate();
      return a.position.every(Number.isFinite) && b.position.every(Number.isFinite);
    });
    run('limit inverted/NaN bounds finite', () => {
      const s = createScene(); const e = s.add({ position: [10, -5, 0] });
      s.addConstraint(e, { type: 'limitLocation', min: [5, NaN, 0], max: [-5, 1, Infinity] });
      s.evaluate();
      return e.position.every(Number.isFinite);
    });
    run('influence clamped', () => {
      const xs = [NaN, 99, -1, 0.5].map((inf) => {
        const s = createScene();
        const t = s.add({ position: [4, 0, 0] }); const e = s.add({ position: [0, 0, 0] });
        s.addConstraint(e, { type: 'copyLocation', target: t, influence: inf });
        s.evaluate();
        return e.position[0];
      });
      return xs.every((x) => Number.isFinite(x) && x >= 0 && x <= 4) &&
        xs[1] === 4 && xs[2] === 0 && xs[3] === 2;
    });
    run('lookAt coincident finite', () => {
      const s = createScene();
      const t = s.add({ position: [0, 0, 0] }); const e = s.add({ position: [0, 0, 0] });
      s.addConstraint(e, { type: 'lookAt', target: t });
      s.evaluate();
      return e.rotation.every(Number.isFinite);
    });
    run('copyScale/Rotation hostile target', () => {
      const s = createScene();
      const t = s.add({ position: [0, 0, 0], scale: [2, NaN, Infinity] });
      t.rotation = [NaN, 0, 0, 0];
      const e = s.add({});
      s.addConstraint(e, { type: 'copyScale', target: t });
      s.addConstraint(e, { type: 'copyRotation', target: t });
      s.evaluate();
      return e.scale.every(Number.isFinite) && e.rotation.every(Number.isFinite);
    });
    check('constraints hostile battery safe', bad.length === 0,
      `8 cases${bad.length ? ' bad=' + bad.join(';') : ''}`);
  }
  {
    const bad = [];
    const run = (name, fn) => { try { if (!fn()) bad.push(name); } catch { bad.push(name + ':threw'); } };
    const driverScene = (path, expression) => {
      const s = createScene();
      const src = s.add({ position: [0, 3, 0] }); const dst = s.add({ position: [7, 0, 0] });
      captureWarn(() => dst.addDriver(path, { target: src, path: 'position.y', expression }));
      s.evaluate();
      return dst;
    };
    run('driver injection expression inert', () => {
      const dst = driverScene('position.x', 'x; globalThis.PWNED=1');
      return globalThis.PWNED === undefined && dst.position.every(Number.isFinite);
    });
    run('driver __proto__ path no pollution', () => {
      driverScene('__proto__.polluted', 'x');
      return ({}).polluted === undefined;
    });
    run('driver constructor path no pollution', () => {
      driverScene('constructor.prototype.polluted', 'x');
      return ({}).polluted === undefined;
    });
    run('driver x/0 finite', () => driverScene('position.x', 'x/0').position.every(Number.isFinite));
    run('keyframe hostile keys finite', () => {
      const s = createScene(); const e = s.add({ position: [0, 0, 0] });
      s.addKeyframeTrack(e, { target: 'position.y', keys: [[NaN, NaN], [1, Infinity], ['x', 'y'], null] });
      s.evaluate(0.5);
      return e.position.every(Number.isFinite);
    });
    run('keyframe __proto__ target no pollution', () => {
      const s = createScene(); const e = s.add({ position: [0, 0, 0] });
      s.addKeyframeTrack(e, { target: '__proto__.polluted', keys: [[0, 1], [1, 2]] });
      s.evaluate(1);
      return ({}).polluted === undefined && e.position.every(Number.isFinite);
    });
    run('updateConstraints hostile args', () =>
      FOUR.updateConstraints(null, NaN) === null && !!FOUR.updateConstraints({}, NaN));
    check('drivers/keyframes hostile battery safe', bad.length === 0,
      `7 cases${bad.length ? ' bad=' + bad.join(';') : ''}`);
  }

  // --- editor export sanitization (headless: no document in Node) ---
  {
    let ok = false, detail = '';
    try {
      // Raw hostile entities bypass scene sanitization on purpose: this
      // exercises the editor's own fmt/arr/JSON escaping.
      const entities = new Map([
        [1, {
          name: 'x"\n; globalThis.PWNED=1 //',
          mesh: {
            geo: { aabb: [[0, 0, 0], [NaN, 1, 1]] },
            material: { color: 'red', metallic: NaN, roughness: Infinity, emissive: 'x', emissiveIntensity: NaN, opacity: NaN },
          },
          position: 'nope', rotation: [NaN, Infinity, null, 'a'], scale: [Infinity, 0, -1],
        }],
        [2, { name: 'empty\n; globalThis.PWNED2=1', mesh: null, light: null }],
        [3, {
          name: 'lamp',
          light: { type: 'point"\n;evil()//', color: 'red', intensity: NaN, range: Infinity, direction: null },
          position: [0, 1, 0],
        }],
      ]);
      const editor = new FOUR.SceneEditor({
        scene: { entities, sky: { sunIntensity: NaN }, fog: { density: Infinity } },
        exposure: 'x', preset: { bloomStrength: NaN, vignette: Infinity, grain: 'x' },
      });
      const code = editor.exportCode();
      let parses = false;
      try { new Function(code.replace(/^import.*$/m, '')); parses = true; } catch { parses = false; }
      const injectedLine = code.split('\n').some((l) => /^\s*;\s*globalThis\.PWNED/.test(l));
      const emptyCode = new FOUR.SceneEditor(null).exportCode();
      ok = typeof code === 'string' && parses && !injectedLine &&
        !/\bNaN\b|\bInfinity\b/.test(code) &&
        code.includes('globalThis.PWNED=1') && // present only JSON-escaped
        globalThis.PWNED === undefined && globalThis.PWNED2 === undefined &&
        /scene was empty/.test(emptyCode);
      detail = `parses=${parses} injectedLine=${injectedLine} nonFiniteTokens=${/\bNaN\b|\bInfinity\b/.test(code)} lines=${code.split('\n').length}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('editor exportCode hostile sanitization', ok, detail);
  }
  {
    let ok = false, detail = '';
    try {
      const good = new FOUR.SceneEditor({ scene: createScene() },
        { exportGLB: async () => new Uint8Array([1, 2, 3]) });
      const bytes = await good.exportGLB();
      const empty = new FOUR.SceneEditor({ scene: createScene() },
        { exportGLB: async () => new Uint8Array(0) });
      let emptyMsg = '';
      try { await empty.exportGLB(); } catch (e) { emptyMsg = e.message; }
      ok = bytes.length === 3 && bytes[0] === 1 && /no data/.test(emptyMsg);
      detail = `bytes=${bytes.length} emptyRejects=${JSON.stringify(emptyMsg)}`;
    } catch (e) { detail = 'threw: ' + e.message; }
    check('editor exportGLB headless resolution', ok, detail);
  }
}


// Marathon 5 reliability: finite-but-huge inputs must not overflow
// Float32 attributes / world matrices to Infinity.
{
  const huge = geo.cube(1e308, 1, 1);
  const finiteGeo = [...huge.positions].every(Number.isFinite)
    && huge.aabb.flat().every(Number.isFinite);
  const s5 = createScene();
  const e5 = s5.add({ position: [1e308, -1e308, 0], scale: [1e308, 1, 1] });
  s5.evaluate();
  const finiteWorld = [...e5.world].every(Number.isFinite);
  check('huge finite inputs stay finite (geo + world)', finiteGeo && finiteWorld,
    `geo=${finiteGeo} world=${finiteWorld}`);
}

// Marathon 5: fast body must not tunnel through a thin floor.
{
  const w5 = new PhysicsWorld({ gravity: [0, 0, 0] });
  w5.add({ shape: 'box', half: [10, 0.05, 10], pos: [0, 0, 0], dynamic: false });
  const fast = w5.add({ shape: 'sphere', radius: 0.5, pos: [0, 3, 0], vel: [0, -100, 0], dynamic: true, restitution: 0.5 });
  w5.step(1 / 20);
  check('physics fast body no tunneling', fast.pos[1] > 0, `y=${fast.pos[1].toFixed(3)}`);
  const wFast = new PhysicsWorld({ gravity: [0, 0, 0] });
  wFast.add({ shape: 'box', half: [10, 0.01, 10], pos: [0, 0, 0], dynamic: false });
  const faster = wFast.add({ shape: 'sphere', radius: 0.5, pos: [0, 10, 0], vel: [0, -1000, 0], dynamic: true, restitution: 0 });
  wFast.step(1 / 20);
  check('physics fast body above bounded substep threshold stays supported', faster.pos[1] > 0.25,
    `y=${faster.pos[1].toFixed(3)}`);
  const skin = FOUR.normalizeSkinWeights([0, 1, 0, 0], [1e308, 1e308, 0, 0], 2);
  const wsum = skin.weights.reduce((a, b) => a + b, 0);
  check('skin weights huge values normalize', Math.abs(wsum - 1) < 1e-9, `sum=${wsum}`);
}

// Marathon 6 reliability: prototype-name lookups, parent cycles,
// deep hierarchies, Vector3 overflow.
{
  let colorOk = true;
  try {
    colorOk = new FOUR.Color('__proto__').toArray().every(Number.isFinite)
      && new FOUR.Color('constructor').toArray().every(Number.isFinite);
  } catch { colorOk = false; }
  check('color prototype names fall back', colorOk);

  const sc = createScene();
  const ga = new FOUR.Group({ name: 'ga', position: [1, 0, 0] });
  const gb = new FOUR.Group({ name: 'gb', position: [2, 0, 0] });
  sc.add(ga); ga.add(gb); gb.add(ga); // parent cycle
  let cycleOk = true;
  try { sc.evaluate(); } catch { cycleOk = false; }
  check('scene parent cycle no stack overflow',
    cycleOk && [...ga.world, ...gb.world].every(Number.isFinite),
    `a=${ga.world[12]} b=${gb.world[12]}`);

  const deep = createScene();
  let parent = deep.add({ name: 'root', position: [1, 0, 0] });
  for (let i = 0; i < 20000; i++) {
    const e = deep.add({ name: 'n' + i, position: [0, 0, 0] });
    e.parent = parent.id; parent = e;
  }
  const t0 = Date.now(); deep.evaluate();
  check('deep hierarchy evaluates linear-time',
    parent.world[12] === 1 && Date.now() - t0 < 5000, `${Date.now() - t0}ms`);

  const v = new FOUR.Vector3(1e308, 0, 0).multiplyScalar(1e308);
  check('Vector3 huge math stays finite', v.toArray().every(Number.isFinite),
    v.toArray().join(','));
}

// Marathon 6 hostile-input hardening (audits: audio/particles/hud/guardrails,
// materials/procedural/modifiers/constraints, gltf/geometry/scene/math).
{
  const finite = (a) => [...a].every(Number.isFinite);
  check('fake-length geometry rejected, not allocated',
    FOUR.mergeGeometries([{ positions: { length: 4e12 } }]).positions.length === 0
    && FOUR.Modifiers.mirror({ positions: { length: 4e12 } }).positions.length === 0);
  check('rng huge range stays finite',
    Number.isFinite(FOUR.createRNG(1).range(-1e308, 1e308))
    && Number.isFinite(FOUR.createRNG(1).int(-1e308, 1e308)));
  check('scatter/grid huge bounds stay finite',
    finite(FOUR.scatterInVolume({ count: 1, bounds: [[-1e308, -1e308, -1e308], [1e308, 1e308, 1e308]] })[0].position)
    && FOUR.gridArray({ nx: 5, ny: 1, nz: 1, spacing: [1e308, 1, 1] }).every((t) => finite(t.position)));
  let symOk = true;
  try {
    symOk = Number.isFinite(FOUR.material({ roughness: Symbol() }).roughness)
      && typeof FOUR.material({ set: 123 }).set === 'function'
      && FOUR.scatterInVolume({ count: Symbol() }).length >= 0;
  } catch { symOk = false; }
  check('Symbol inputs sanitized, material methods unshadowable', symOk);
  check('array modifier huge rotation stays finite',
    finite(FOUR.Modifiers.array(FOUR.CubeGeometry(), { count: 3, rotation: [1e308, 0, 0], offset: [10, 0, 0] }).positions));
  check('decompose huge matrix scale clamped finite',
    finite(FOUR.Constraints.decompose([1.7e308, 1.7e308, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).scale));
  let nullOk = true;
  try {
    nullOk = new FOUR.KeyframeTrack(null).keys.length === 0
      && new FOUR.Driver(null).scale === 1
      && FOUR.Constraints.applyConstraints({ constraints: {} }, null) === 0
      && FOUR.Constraints.applyDrivers({ drivers: 42 }) === 0;
  } catch { nullOk = false; }
  check('null/malformed constraint inputs never throw', nullOk);
  check('keyframe sample huge endpoints finite',
    Number.isFinite(new FOUR.KeyframeTrack({ keys: [[0, -1e308], [1, 1e308]] }).sample(0.5)));
  const cyc = { mesh: {} }; cyc.mesh.material = cyc;
  check('driver path length capped (no quadratic hang)',
    FOUR.Constraints.getPath(cyc, 'material.'.repeat(1000) + 'position') === undefined);
  const sc2 = createScene();
  check('scene null add/remove + proto names safe',
    !!sc2.add(null) && sc2.remove(null) === false
    && sc2.uniqueName('__proto__') === '__proto__'
    && sc2.uniqueName('__proto__') === '__proto__.002');
}

// Marathon 8: shader-time wrap keeps float32 sin() precise at any uptime,
// phase-continuous for every animated shader coefficient.
{
  const P = SHADER_TIME_PERIOD;
  check('shaderTime wraps + sanitizes',
    shaderTime(0) === 0 && Math.abs(shaderTime(P + 1) - 1) < 1e-9
    && shaderTime(Infinity) === 0 && shaderTime(NaN) === 0
    && shaderTime(-1) > P - 2 && shaderTime(1e12) >= 0 && shaderTime(1e12) < P);
  check('shaderTime wrap phase-continuous',
    [1.15, 1.5, 2.2, 2.85, 2.4, 2.0].every((k) =>
      Math.abs(Math.sin(k * P) - Math.sin(0)) < 1e-9));
  const w = FOUR.MAT.water();
  check('water preset wave/horizon bounded',
    w.procedural.wave > 0 && w.procedural.wave <= 2
    && w.procedural.horizon >= 0 && w.procedural.horizon <= 1);
}

console.log(`\n${pass}/${pass + fail} unit checks passed${skipped ? ` (${skipped} skipped)` : ''}`);
if (fail) process.exit(1);
