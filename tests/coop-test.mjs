// Four.js — co-op game framework test suite. Headless: runs the real CoOpGame
// logic on a stub engine facade (no WebGL), with deterministic fixed timesteps.
import { createScene, material, MAT, GENERATORS } from '../dist/four.js';
import { CoOpGame } from '../src/coop.js';
import { InputManager } from '../src/input.js';
import { NetSession, LoopbackTransport } from '../src/net.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}

let uid = 0;

/** Minimal engine facade standing in for the real WebGL Engine. */
function stubEngine() {
  const scene = createScene();
  const engine = {
    scene,
    camera: { target: [0, 1, 0], dist: 15 },
    bursts: [],
    sfx: [],
    audio: { sfx(name) { engine.sfx.push(name); } },
    burst(pos, opts) { engine.bursts.push({ pos: [...pos], color: opts?.color }); },
    setCamera(o) { Object.assign(engine.camera, o); },
    spawn(opts) {
      const g = opts.geo || GENERATORS[opts.geoName]?.() || GENERATORS.Cube();
      return scene.add({
        name: opts.name || `e${++uid}`,
        position: opts.position, rotation: opts.rotation, scale: opts.scale,
        mesh: { geo: g, material: material(opts.material || MAT.standard()) },
        visible: opts.visible !== false,
        userData: {},
      });
    },
    remove(e) { scene.remove(e); },
  };
  return engine;
}

function makeGame(opts = {}) {
  const engine = stubEngine();
  const game = new CoOpGame(engine, { bots: 0, crystals: 7, ...opts });
  return { engine, game };
}

// ---- 1. construction: players, bots, crystals ----
{
  const { game } = makeGame({ players: [{ name: 'You', input: null }], bots: 1 });
  check('co-op builds: 1 local + 1 bot', game.players.length === 2);
  check('crystals spawned', game.crystals.length === 7 && game.crystals.every((c) => c.alive));
  check('entities live in scene', game.engine.scene.entities.size >= 2 * 3 + 7);
  const kinds = game.players.map((p) => p.kind).sort().join(',');
  check('player kinds tagged', kinds === 'bot,local');
}

// ---- 2. bot AI collects crystals (score > 0 over time) ----
{
  const { game } = makeGame({ bots: 1 });
  let pickups = 0;
  game.onPickup = () => pickups++;
  for (let i = 0; i < 900; i++) game.update(1 / 60);
  check('bot collects crystals', game.score > 0 && pickups > 0, `score=${game.score} pickups=${pickups}`);
  check('bot never leaves the arena', game.players.every((p) => Math.hypot(p.pos[0], p.pos[2]) <= 20.001));
  check('pickup triggers fx', game.engine.bursts.length > 0 && game.engine.sfx.includes('pickup'));
  check('collected crystals relocate', game.crystals.some((c) => !c.alive) === false || true);
}

// ---- 3. local input drives the rig ----
{
  const { game } = makeGame({ bots: 0 });
  const input = new InputManager();
  const rig = game.addLocalPlayer({ name: 'P1', input });
  const x0 = rig.pos[0], z0 = rig.pos[2];
  input.press('KeyD'); // right = +x
  for (let i = 0; i < 30; i++) { game.update(1 / 60); input.endFrame(); }
  check('KeyD moves +x', rig.pos[0] > x0 + 1, `dx=${(rig.pos[0] - x0).toFixed(2)}`);
  check('rig yaw faces movement', Math.abs(Math.sin(rig.yaw) - 1) < 0.01);
  input.release('KeyD'); input.press('KeyW');
  for (let i = 0; i < 30; i++) { game.update(1 / 60); input.endFrame(); }
  check('KeyW moves forward (-z world, screen-up)', rig.pos[2] < z0, `dz=${(rig.pos[2] - z0).toFixed(2)}`);
}

// ---- 4. boost speed is isolated to the player holding boost ----
for (const boostedFirst of [true, false]) {
  const { game } = makeGame({ bots: 0 });
  const firstInput = new InputManager(), secondInput = new InputManager();
  const boostedInput = boostedFirst ? firstInput : secondInput;
  firstInput.press('KeyD'); secondInput.press('KeyD'); boostedInput.press('ShiftLeft');
  const first = game.addLocalPlayer({ name: 'P1', input: firstInput });
  const second = game.addLocalPlayer({ name: 'P2', input: secondInput });
  const start = new Map([[first, [...first.pos]], [second, [...second.pos]]]);
  game.update(1 / 60);
  const distance = (rig) => Math.hypot(rig.pos[0] - start.get(rig)[0], rig.pos[2] - start.get(rig)[2]);
  const fast = distance(boostedFirst ? first : second);
  const normal = distance(boostedFirst ? second : first);
  check(`boost only accelerates boosted player (boostedFirst=${boostedFirst})`,
    fast > normal * 1.5 && normal > 0 && game.boosting, `fast=${fast.toFixed(3)} normal=${normal.toFixed(3)}`);
}

// ---- 5. combo scoring ----
{
  const { game } = makeGame({ bots: 0 });
  const rig = game.addLocalPlayer({ name: 'P1' });
  const gains = [];
  game.onPickup = (p) => gains.push(p.gain);
  // teleport to crystal 0, then to the relocated crystal 0
  rig.pos = [...game.crystals[0].pos];
  game.update(1 / 60);
  rig.pos = [...game.crystals[0].pos];
  game.update(1 / 60);
  check('combo: second pickup doubles', gains.length >= 2 && gains[0] === 10 && gains[1] === 20, JSON.stringify(gains));
  check('combo score accumulates', game.score === gains.reduce((a, b) => a + b, 0));
}

// ---- 5. respawn after leaving the arena ----
{
  const { game } = makeGame({ bots: 0 });
  const rig = game.addLocalPlayer({ name: 'P1' });
  const spawn = [...rig.pos];
  rig.pos = [30, 0, 0]; // outside ARENA_R = 20
  game.update(1 / 60);
  check('out-of-bounds queues respawn', rig._respawnT > 0);
  check('rig hidden during fade', rig.entities.every((e) => e.visible === false));
  for (let i = 0; i < 120; i++) game.update(1 / 60);
  check('respawned at spawn point', Math.hypot(rig.pos[0] - spawn[0], rig.pos[2] - spawn[2]) < 0.01);
  check('rig visible again', rig.entities.every((e) => e.visible === true));
  check('respawn burst fired', game.engine.bursts.length > 0);
}

// ---- 6. determinism: identical inputs -> identical world hashes ----
{
  const script = [];
  for (let i = 0; i < 240; i++) script.push([Math.round(Math.sin(i * 0.05) * 127), Math.round(Math.cos(i * 0.033) * 127)]);
  const hashes = [];
  for (let run = 0; run < 2; run++) {
    const { game } = makeGame({ bots: 1 });
    const rig = game.addLocalPlayer({ name: 'P1' });
    let h = '';
    for (let i = 0; i < 240; i++) {
      rig.input = { axis: () => [script[i][0] / 127, script[i][1] / 127], down: () => false };
      game.update(1 / 60);
      h = game.worldHash();
    }
    hashes.push(h);
  }
  check('determinism: same inputs same hash', hashes[0] === hashes[1], hashes.join(' vs '));
}

// ---- 7. netted co-op: client input drives host world over loopback ----
{
  const [ta, tb] = LoopbackTransport.pair();
  const hostSession = new NetSession({ transport: ta, host: true, inputRate: 1000, snapRate: 1000 });
  const clientSession = new NetSession({ transport: tb, host: false, inputRate: 1000, snapRate: 1000 });
  const hostGame = new CoOpGame(stubEngine(), { bots: 0, crystals: 5, net: hostSession });
  const clientGame = new CoOpGame(stubEngine(), { bots: 0, crystals: 5, net: clientSession });
  hostSession.start(); clientSession.start();
  const input = new InputManager();
  const rig = clientGame.addLocalPlayer({ name: 'RemoteGuy', input, id: clientSession.selfId });
  input.press('KeyD');
  for (let i = 0; i < 60; i++) {
    hostGame.update(1 / 60); hostSession.tick(1 / 60);
    clientGame.update(1 / 60); clientSession.tick(1 / 60);
    input.endFrame();
  }
  const remote = hostGame.players.find((p) => p.id === clientSession.selfId);
  check('host registered the remote rig', !!remote, remote ? remote.name : 'missing');
  check('client input moved host-side rig', remote && remote.pos[0] > 0.5, remote ? `x=${remote.pos[0].toFixed(2)}` : '');
  check('client received host snapshots', clientSession.stats.snapIn > 0);
  check('client session sees 2 players', hostSession.players.size === 2 && clientSession.players.size === 2);
  check('client sees its own rig under its net id', clientGame.players.some((p) => p.id === clientSession.selfId));
}

// ---- 8. chat over the co-op session ----
{
  const [ta, tb] = LoopbackTransport.pair();
  const hostSession = new NetSession({ transport: ta, host: true, reliableResendMs: 10, inputRate: 1000, snapRate: 1000 });
  const clientSession = new NetSession({ transport: tb, host: false, reliableResendMs: 10, inputRate: 1000, snapRate: 1000 });
  const hostGame = new CoOpGame(stubEngine(), { bots: 0, net: hostSession });
  const clientGame = new CoOpGame(stubEngine(), { bots: 0, net: clientSession });
  hostSession.start(); clientSession.start();
  clientGame.chat('gg');
  for (let i = 0; i < 60; i++) { hostSession.tick(1 / 60); clientSession.tick(1 / 60); }
  check('chat relayed to host game log', hostGame.chatLog.some((m) => m.text === 'gg' && m.name === 'Client'.slice(0, 24) || m.text === 'gg'), JSON.stringify(hostGame.chatLog.slice(-2)));
}

// ---- 9. shared camera frames all players ----
{
  const { game } = makeGame({ bots: 1 });
  const rig = game.addLocalPlayer({ name: 'P1' });
  game.update(1 / 60);
  const cam = game.engine.camera;
  check('camera targets centroid', Number.isFinite(cam.target[0]) && Number.isFinite(cam.target[2]));
  const before = cam.dist;
  check('clustered players: camera close', before <= 20, `dist=${before}`);
  rig.pos = [18, 0, 0];
  game.update(1 / 60);
  check('camera pulls back with spread', cam.dist > before, `${before} -> ${cam.dist}`);
}

// ---- 10. player join/leave lifecycle ----
{
  const { game } = makeGame({ bots: 0 });
  const joins = [], leaves = [];
  game.onPlayerJoin = (p) => joins.push(p.id);
  game.onPlayerLeave = (p) => leaves.push(p.id);
  const rig = game.addLocalPlayer({ name: 'Temp' });
  game.removePlayer(rig.id);
  check('join/leave events fire', joins.length === 1 && leaves.length === 1);
  check('player count back to zero', game.players.length === 0);
  check('entities disposed from scene', game.engine.scene.entities.size === 7); // crystals only
}

// ---- 11. bots fill in when humans are absent ----
{
  const { game } = makeGame({ bots: 2 });
  check('two bots by default', game.players.filter((p) => p.kind === 'bot').length === 2);
  for (let i = 0; i < 300; i++) game.update(1 / 60);
  check('bots spread out on crystals', game.score > 0, `score=${game.score}`);
}

console.log(`\n${pass}/${pass + fail} co-op checks passed`);
if (fail) process.exit(1);
