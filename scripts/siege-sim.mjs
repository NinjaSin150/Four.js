// SIEGE headless tuner: runs the shared game-core in Node (no browser),
// reports per-shot results, verifies determinism, prints capture lengths.
import { createSiegeGame, simulateTotalTicks, SEED } from '../examples/siege/game-core.js';

function runOnce(verbose = true) {
  const g = createSiegeGame({ seed: SEED });
  const perShot = [];
  let cur = null;
  let guard = 0;
  while (!g.state.done && guard < 20000) {
    const events = g.tick();
    for (const e of events) {
      if (e.type === 'shot') cur = { label: e.label, destroyed: 0, land: null };
      if (e.type === 'landed' && cur) { cur.destroyed = e.destroyed; perShot.push(cur); cur = null; }
      if (e.type === 'collapse' && verbose) console.log(`   collapse: ${e.label}`);
    }
    guard++;
  }
  const final = {
    destroyed: g.state.destroyed,
    score: Math.round(g.state.score),
    integrity: (g.state.integrity * 100).toFixed(1),
    boulderZ: g.state.boulderPos.map((v) => v.toFixed(1)).join(','),
    checksum: g.bodies.map((b) => b.pos.map((v) => v.toFixed(3)).join(';')).join(';').length,
    posHash: g.bodies.reduce((h, b) => h + b.pos[0] * 7 + b.pos[1] * 13 + b.pos[2] * 29, 0).toFixed(4),
  };
  return { perShot, final, ticks: g.state.tick };
}

const a = runOnce(true);
const b = runOnce(false);
console.log('per-shot destroyed:', a.perShot.map((p) => `${p.label}: ${p.destroyed}`).join(' | '));
console.log('final:', JSON.stringify(a.final));
console.log('determinism:', JSON.stringify(a.final) === JSON.stringify(b.final) && a.ticks === b.ticks ? 'PASS (identical)' : 'FAIL');
console.log('total video ticks (20fps -> seconds):', simulateTotalTicks(), `= ${(simulateTotalTicks() / 20).toFixed(1)}s`);
console.log('SEED:', SEED);
process.exit(JSON.stringify(a.final) === JSON.stringify(b.final) && a.ticks === b.ticks ? 0 : 1);
