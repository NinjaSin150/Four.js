// SIEGE — Stones & Strongholds: deterministic game-core shared by BOTH engine
// builds. This file owns 100% of gameplay: the castle layout, the physics
// simulation, the 8-shot script, the camera direction, the scoring rules.
// The engine builds (four.html / three.html) are thin rendering adapters over
// this core, so both engines play byte-identical gameplay.
//
// Physics: the same solver in both builds — src/physics.js, the rigid-body
// module that ships inside Four.js (spheres/boxes, impulses, friction,
// sleeping). Three.js has no built-in physics, so its adapter imports this
// module explicitly; Four.js ships it in core. Same code, same results.

import { PhysicsWorld } from '../../src/physics.js';

export const TICK = 0.05; // fixed timestep — 20 ticks per simulated second
export const SEED = 20261210;

// ---------- deterministic RNG (mulberry32) ----------
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const deg = (d) => (d * Math.PI) / 180;

// ---------- castle layout (axis-aligned blocks) ----------
// Material keys: stone, stoneDark, timber, gold (adapters map to PBR mats)
export function castlePieces() {
  const pieces = [];
  const block = (kind, x, y, z, sx, sy, sz, mass, mat) =>
    pieces.push({ kind, spawn: [x, y, z], half: [sx / 2, sy / 2, sz / 2], mass, mat });

  // Curtain walls: front z=-18, back z=-30. 8 blocks of 2.2 x 1.2 x 1.3 that fit
  // EXACTLY between the corner towers (tower inner faces at |x|=8.8).
  // The front wall's two center columns are TIMBER — the breakable gate.
  const wallRow = (z, isFront = false) => {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 8; i++) {
        const x = -7.7 + i * 2.2;
        const gateCol = isFront && (i === 3 || i === 4);
        const mat = gateCol ? 'timber' : row === 3 ? 'stoneDark' : 'stone';
        const kind = gateCol ? 'gate' : 'wall';
        block(kind, x, 0.62 + row * 1.2, z, 2.2, 1.2, 1.3, gateCol ? 4 : 5, mat);
      }
    }
  };
  // Towers: 2.4 x 1.2 x 2.4 chunks, 6 tall, at the 4 corners + timber caps.
  const tower = (x, z) => {
    for (let row = 0; row < 6; row++) {
      block('tower', x, 0.62 + row * 1.2, z, 2.4, 1.2, 2.4, 6, row >= 4 ? 'stoneDark' : 'stone');
    }
    block('towerRoof', x, 7.5, z, 2.8, 0.35, 2.8, 3, 'timber');
  };
  // Keep: 8 wide, 5 tall, 5 deep at z=-24, from 4x1.2x2.5 chunks; gold crown row.
  for (let row = 0; row < 5; row++) {
    for (let ix = 0; ix < 4; ix++) {
      for (let iz = 0; iz < 2; iz++) {
        const x = -3 + ix * 2;
        const z = -23 + iz * 2.5;
        block('keep', x, 0.62 + row * 1.2, z, 2, 1.2, 2.5, 8, row === 4 ? 'gold' : 'stone');
      }
    }
  }
  wallRow(-18, true);
  wallRow(-30);
  tower(-10, -18); tower(10, -18); tower(-10, -30); tower(10, -30);
  return pieces.map((p, i) => ({ ...p, pieceId: i }));
}

export const CATAPULT = { pos: [0, 0, 8], facing: -1 }; // faces -z toward the castle
export const GROUND = { half: [70, 0.5, 70] };
export const ROCKS = [
  [-14, 0.7, 4, 1.4], [15, 0.9, -2, 1.8], [-18, 0.6, -14, 1.2], [17, 0.7, -20, 1.4], [-16, 0.8, -30, 1.6], [13, 0.6, 6, 1.2],
].map(([x, y, z, r]) => ({ x, y, z, r }));

// ---------- the 8-shot script (calibrated via headless ballistic sims) ----------
export const SHOTS = [
  { label: 'GATE CRACKER',    yaw: 0,     angle: 34, power: 20.5, aimTicks: 90 },
  { label: 'LEFT TOWER',      yaw: -21,   angle: 46, power: 19.5, aimTicks: 90 },
  { label: 'RIGHT TOWER',     yaw: 21,    angle: 46, power: 19.5, aimTicks: 90 },
  { label: 'COURTYARD RAIN',  yaw: 0,     angle: 50, power: 21.0, aimTicks: 90 },
  { label: 'BACK WALL BREACH',yaw: 0,     angle: 30, power: 26.0, aimTicks: 90 },
  { label: 'REAR LEFT TOWER', yaw: -14.7, angle: 42, power: 27.0, aimTicks: 90 },
  { label: 'THE LONG SHOT',   yaw: 0,     angle: 32, power: 25.0, aimTicks: 110 },
  { label: 'REAR RIGHT TOWER',yaw: 14.7,  angle: 38, power: 27.0, aimTicks: 110 },
];
const SETTLE_TICKS = 110;
const MAX_FLY_TICKS = 150;

// ---------- game ----------
export function createSiegeGame(opts = {}) {
  const rng = makeRng(opts.seed ?? SEED);
  const pieces = castlePieces();
  const world = new PhysicsWorld({ iterations: 4, cellSize: 5 });

  // static ground + rocks
  const ground = world.add({ shape: 'box', half: GROUND.half, pos: [0, -0.5, 0], dynamic: false, friction: 0.95, restitution: 0.05 });
  const rocks = ROCKS.map((r) => world.add({ shape: 'sphere', radius: r.r, pos: [r.x, r.y, r.z], dynamic: false, friction: 0.9 }));

  // dynamic castle bodies — start frozen ("mortared") so the castle stands
  // rock-solid until the boulder genuinely strikes it (impulse > mortar).
  const bodies = pieces.map((p) => world.add({
    shape: 'box', half: p.half, pos: p.spawn, quat: [0, 0, 0, 1],
    mass: p.mass, friction: 1.0, restitution: 0.02,
    linearDamping: 0.14, angularDamping: 0.8,
    frozen: true, mortar: 9,
  }));

  // boulder — ccd: swept per tick so a full-power shot can never tunnel
  // through a thin gate column in a single 50 ms step (v1.3.0 collision fix)
  const boulder = world.add({ shape: 'sphere', radius: 0.75, pos: [0, -100, 0], dynamic: true, mass: 16, friction: 0.55, restitution: 0.08, linearDamping: 0.005, angularDamping: 0.2, ccd: true });
  boulder.active = false;

  // Support graph: which pieces rest directly beneath each piece. Frozen mortar
  // crumbles when every support below is gone — smashed bases let tops fall.
  const supports = pieces.map((p, i) => {
    const bottom = p.spawn[1] - p.half[1];
    const ids = [];
    pieces.forEach((q, j) => {
      if (j === i || q.spawn[1] >= p.spawn[1]) return;
      const top = q.spawn[1] + q.half[1];
      const ox = Math.min(p.spawn[0] + p.half[0], q.spawn[0] + q.half[0]) - Math.max(p.spawn[0] - p.half[0], q.spawn[0] - p.half[0]);
      const oz = Math.min(p.spawn[2] + p.half[2], q.spawn[2] + q.half[2]) - Math.max(p.spawn[2] - p.half[2], q.spawn[2] - p.half[2]);
      if (ox > 0.4 && oz > 0.4 && top <= bottom + 0.25 && top >= bottom - 0.6) ids.push(j);
    });
    return ids;
  });

  const state = {
    tick: 0,
    shotIndex: -1,
    phase: 'briefing', // briefing -> aim -> fly -> settle -> ... -> done
    phaseTick: 0,
    score: 0,
    destroyed: 0,
    lastShotDestroyed: 0,
    integrity: 1,
    armAngle: -0.25,
    aimPower: 0,
    boulderVisible: false,
    boulderPos: [0, -100, 0],
    done: false,
    totalTicks: 0,
  };
  const destroyedFlag = new Array(pieces.length).fill(false);
  const events = [];
  const collapseFired = new Set();
  let totalDestroyedBeforeShot = 0;

  function collectImpacts() {
    for (const ev of world.events) {
      if (ev.type !== 'collide') continue;
      const j = Math.abs(ev.impulse || 0);
      if (j < 30) continue;
      const a = ev.a, b = ev.b;
      const aLive = a.dynamic && !a.frozen;
      const bLive = b.dynamic && !b.frozen;
      // contact position: the live body (static ground center is world origin!)
      const p = aLive && bLive
        ? [(a.pos[0] + b.pos[0]) / 2, Math.max(0.1, (a.pos[1] + b.pos[1]) / 2), (a.pos[2] + b.pos[2]) / 2]
        : (aLive ? a.pos : b.pos);
      events.push({ type: 'impact', pos: [...p], power: j });
    }
    world.events.length = 0; // drain — otherwise the array grows every step
  }

  function launchShot(i) {
    const s = SHOTS[i];
    const yaw = deg(s.yaw), th = deg(s.angle);
    const cA = Math.cos(th), sA = Math.sin(th);
    const dir = [Math.sin(yaw) * cA, sA, -Math.cos(yaw) * cA];
    const v0 = s.power;
    boulder.pos = [CATAPULT.pos[0] + dir[0] * 2.2, CATAPULT.pos[1] + 3.2 + dir[1] * 0.6, CATAPULT.pos[2] + dir[2] * 2.2];
    boulder.vel = [dir[0] * v0, dir[1] * v0, dir[2] * v0];
    boulder.angVel = [-3.5 * dir[2], 0, 3.5 * dir[0]];
    boulder.sleeping = false;
    boulder.active = true;
    state.boulderVisible = true;
    state.phase = 'fly';
    state.phaseTick = 0;
    state.flyTicks = 0;
    events.push({ type: 'launch', pos: [...boulder.pos], power: v0 });
  }

  function beginAim(i) {
    state.shotIndex = i;
    state.phase = 'aim';
    state.phaseTick = 0;
    totalDestroyedBeforeShot = state.destroyed;
    events.push({ type: 'shot', label: SHOTS[i].label, index: i, total: SHOTS.length });
  }

  function finishShot() {
    state.lastShotDestroyed = state.destroyed - totalDestroyedBeforeShot;
    state.phase = 'settle';
    state.phaseTick = 0;
    events.push({ type: 'landed', destroyed: state.lastShotDestroyed });
  }

  function tickGame() {
    if (state.done) return;
    state.tick++;
    state.phaseTick++;

    if (state.phase === 'aim') {
      const s = SHOTS[state.shotIndex];
      const t = Math.min(1, state.phaseTick / s.aimTicks);
      state.aimPower = t;
      state.armAngle = -0.25 - t * 0.85;
      if (state.phaseTick >= s.aimTicks) {
        state.armAngle = 1.0; // release swing
        launchShot(state.shotIndex);
      }
    } else if (state.phase === 'fly') {
      state.armAngle = Math.max(-0.25, state.armAngle - 0.12);
      state.flyTicks = (state.flyTicks || 0) + 1;
      const grounded = boulder.pos[1] < 1.0 && Math.hypot(boulder.vel[0], boulder.vel[1], boulder.vel[2]) < 3.5;
      if (grounded || state.flyTicks > MAX_FLY_TICKS) finishShot();
    } else if (state.phase === 'settle') {
      state.armAngle += (-0.25 - state.armAngle) * 0.04;
      if (state.phaseTick >= SETTLE_TICKS) {
        if (state.shotIndex >= SHOTS.length - 1) {
          state.phase = 'done';
          state.done = true;
          events.push({ type: 'done', destroyed: state.destroyed, score: Math.round(state.score) });
        } else beginAim(state.shotIndex + 1);
      }
    } else if (state.phase === 'briefing') {
      state.armAngle = -0.25;
      if (state.phaseTick >= 40) beginAim(0);
    }

    world.step(TICK);
    collectImpacts();
    state.boulderPos = [...boulder.pos];

    // mortar crumbles: frozen piece whose supports are all knocked away falls
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.frozen) continue;
      const sup = supports[i];
      if (!sup.length) continue; // ground-supported rows stay mortared
      let gone = true;
      for (const j of sup) {
        const s = bodies[j];
        if (s.frozen) { gone = false; break; }
        const d = Math.hypot(s.pos[0] - pieces[j].spawn[0], s.pos[1] - pieces[j].spawn[1], s.pos[2] - pieces[j].spawn[2]);
        if (d <= 0.55) { gone = false; break; }
      }
      if (gone) { b.frozen = false; b.sleeping = false; }
    }

    // scoring: displacement-based destruction
    for (let i = 0; i < bodies.length; i++) {
      if (destroyedFlag[i]) continue;
      const b = bodies[i];
      const dxz = Math.hypot(b.pos[0] - pieces[i].spawn[0], b.pos[2] - pieces[i].spawn[2]);
      const dy = b.pos[1] - pieces[i].spawn[1];
      if (dxz > 1.4 || dy < -1.2 || dy > 2.2) {
        destroyedFlag[i] = true;
        state.destroyed++;
        state.score += 100;
      }
    }
    state.integrity = Math.max(0, 1 - state.destroyed / pieces.length);

    // tower/keep collapse events
    const towerIds = [[], [], [], []];
    pieces.forEach((p, i) => {
      if (p.kind === 'tower' || p.kind === 'towerRoof') {
        const ti = p.spawn[0] < 0 ? (p.spawn[2] > -24 ? 0 : 1) : (p.spawn[2] > -24 ? 2 : 3);
        towerIds[ti].push(i);
      }
    });
    towerIds.forEach((ids, ti) => {
      if (collapseFired.has(ti) || !ids.length) return;
      const down = ids.filter((i) => destroyedFlag[i]).length;
      if (down / ids.length > 0.5) {
        collapseFired.add(ti);
        events.push({ type: 'collapse', pos: [...bodies[ids[0]].pos], label: ['LEFT FRONT TOWER', 'LEFT REAR TOWER', 'RIGHT FRONT TOWER', 'RIGHT REAR TOWER'][ti] });
        state.score += 500;
      }
    });
    if (!collapseFired.has('keep')) {
      const keepIds = [];
      pieces.forEach((p, i) => { if (p.kind === 'keep') keepIds.push(i); });
      const down = keepIds.filter((i) => destroyedFlag[i]).length;
      if (down / keepIds.length > 0.5) {
        collapseFired.add('keep');
        events.push({ type: 'collapse', pos: [0, 2.5, -24], label: 'THE KEEP' });
        state.score += 1000;
      }
    }
  }

  // ---------- camera direction (identical for both engines) ----------
  const catapult = CATAPULT.pos;
  function cameraFor() {
    const { phase, phaseTick, shotIndex } = state;
    if (phase === 'briefing') {
      const a = 0.9 + phaseTick * 0.004;
      return { eye: [Math.sin(a) * 20, 6.5, catapult[2] + Math.cos(a) * 20], look: [0, 2.5, -24], fov: 55, cut: 'wide' };
    }
    if (phase === 'aim') {
      const sway = Math.sin(phaseTick * 0.02) * 4;
      return { eye: [catapult[0] + sway, 3.4 + Math.sin(phaseTick * 0.01) * 0.4, catapult[2] + 7.5], look: [0, 3.2, -24], fov: 52, cut: 'aim' };
    }
    if (phase === 'fly') {
      const bp = state.boulderPos;
      const t = Math.min(1, phaseTick / 40);
      if (phaseTick < 26) return { eye: [bp[0] - 5, bp[1] + 2.2, bp[2] + 8], look: bp, fov: 58, cut: 'chase' };
      const a = -0.7 + t * 0.9;
      return { eye: [Math.sin(a) * 36, 9.5 + t * 4, -12 + Math.cos(a) * 32], look: [bp[0] * 0.6, Math.max(1.5, bp[1] * 0.5 + 1), Math.min(-14, bp[2])], fov: 50, cut: 'cinematic' };
    }
    if (phase === 'settle') {
      const t = phaseTick / SETTLE_TICKS;
      const a = -1.7 + t * 1.15;
      return { eye: [Math.sin(a) * 35, 9.5 + Math.sin(t * 3) * 1.5, -24 + Math.cos(a) * 35], look: [0, 2.6, -24], fov: 50, cut: 'sweep' };
    }
    const a = -2.2 + Math.min(1, phaseTick / 400) * 1.3;
    return { eye: [Math.sin(a) * 36, 10, -24 + Math.cos(a) * 36], look: [0, 2.5, -24], fov: 50, cut: 'hero' };
  }

  return {
    tick() { tickGame(); return events.splice(0, events.length); },
    state,
    pieces,
    bodies,
    boulder,
    rocks,
    ground,
    cameraFor,
    SHOTS,
  };
}

// ---------- headless total length (deterministic, used by capture + video) ----------
export function simulateTotalTicks() {
  const g = createSiegeGame({ seed: SEED });
  let guard = 0;
  while (!g.state.done && guard < 20000) { g.tick(); guard++; }
  return g.state.tick + 420; // 420 extra ticks = 21s of hero-orbit outro
}