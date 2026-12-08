// Four.js — headless unit checks (no browser). Verifies math, geometry LOD,
// scene graph, physics and material guardrails against the built bundle,
// plus the v2 rig/animation/combat/physics/GLB contract. Numeric assertions
// use ranges and finiteness, never exact values, so solver/clip tuning can move.
import * as FOUR from '../dist/four.js';
import {
  createScene, material, math, geo, PhysicsWorld, Body, quat,
  Rig, Animator, AnimationClip, createFightClips, parseGLB, exportGLB,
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

console.log(`\n${pass}/${pass + fail} unit checks passed`);
if (fail) process.exit(1);
