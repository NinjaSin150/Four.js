// Four.js — multiplayer/netcode test suite. Deterministic: loopback transports,
// virtual-time reliable resends, seeded packet loss. No browser needed.
import {
  NetSession, LoopbackTransport, BroadcastChannelTransport, ManualTransport,
  encodePlayerState, decodePlayerState, interpolateSnapshots,
} from '../src/net.js';
import { InputManager } from '../src/input.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? '  ' + detail : ''}`); }
}
const settle = (sessions, ticks = 10) => { for (let i = 0; i < ticks; i++) for (const s of sessions) s.tick(1 / 60); };
const pair = (opts, so = {}) => {
  const [a, b] = LoopbackTransport.pair(opts || {});
  return [
    new NetSession({ transport: a, inputRate: 1000, snapRate: 1000, ...so }),
    new NetSession({ transport: b, inputRate: 1000, snapRate: 1000, ...so }),
  ];
};

// ---- 1. handshake + player registry ----
{
  const [a, b] = LoopbackTransport.pair();
  const h = new NetSession({ transport: a, host: true, id: 'alpha', name: 'Host', inputRate: 1000, snapRate: 1000 });
  const c = new NetSession({ transport: b, host: false, id: 'beta', name: 'Client', inputRate: 1000, snapRate: 1000 });
  h.start(); c.start();
  check('handshake: both see 2 players', h.players.size === 2 && c.players.size === 2, `${h.players.size}/${c.players.size}`);
  check('explicit host: only h is host', h.isHost && !c.isHost);
  check('roster names match', [...h.players.values()].every((p) => c.players.get(p.id)?.name === p.name));
  const colors = [...h.players.values()].map((p) => p.color);
  check('players get distinct colors', colors[0].join() !== colors[1].join(), colors.map((c2) => c2.join()).join(' vs '));
}

// ---- 2. auto host election (no explicit host) ----
{
  const [a, b] = pair();
  a.start(); b.start();
  const hosts = [a.isHost && b.isHost, !a.isHost && !b.isHost];
  check('auto election: exactly one host', !hosts[0] && !hosts[1], `a=${a.isHost} b=${b.isHost}`);
  check('auto election: both agree on host id', a.hostId === b.hostId, `${a.hostId.slice(-6)} vs ${b.hostId.slice(-6)}`);
}

// ---- 3. input relay host-side ----
{
  const [h, c] = pair();
  h.start(); c.start();
  const seen = [];
  h.onInput = (id, msg) => seen.push([id, msg.x, msg.b]);
  c.sendInput({ s: 5, x: 127, y: -64, b: 1 | 16 });
  check('input relay reaches host', seen.length === 1 && seen[0][0] === c.selfId && seen[0][1] === 127, JSON.stringify(seen[0] || []));
  check('clientInput() returns latest', h.clientInput(c.selfId)?.s === 5);
  c.sendInput({ s: 6, x: 0, y: 0, b: 0 });
  check('clientInput() overwrites', h.clientInput(c.selfId)?.s === 6);
  check('host.sendInput refused', h.sendInput({ s: 1, x: 0, y: 0, b: 0 }) === false);
}

// ---- 4. snapshot broadcast + quantization ----
{
  const [h, c] = pair();
  h.start(); c.start();
  h.broadcastSnapshot(100, [encodePlayerState('p1', [12.345, -0.5, -30.678], 2.7, 1)]);
  check('snapshot delivered', c.latestSnapshot?.k === 100 && c.stats.snapIn === 1);
  const dec = decodePlayerState(c.latestSnapshot.d[0]);
  check('quantized pos within 1.1cm', Math.abs(dec.pos[0] - 12.345) < 0.011 && Math.abs(dec.pos[2] + 30.678) < 0.011, JSON.stringify(dec.pos));
  check('quantized yaw wraps', Math.abs(dec.yaw - 2.7) < 0.002, dec.yaw.toFixed(4));
  check('client cannot broadcast', (c.broadcastSnapshot(1, []), c.latestSnapshot.k === 100));
}

// ---- 5. interpolation between snapshots ----
{
  const s1 = { d: [['p', 0, 0, 0, 0, 0]] };
  const s2 = { d: [['p', 1000, 200, -400, 500, 1]] };
  const mid = interpolateSnapshots(s1, s2, 0.5);
  check('interp midpoint', mid.d[0][1] === 500 && mid.d[0][2] === 100 && mid.d[0][3] === -200);
  const start = interpolateSnapshots(s1, s2, 0);
  check('interp t=0 stays at a', start.d[0][1] === 0);
}

// ---- 6. reliable chat under 35% packet loss ----
{
  const [h, c] = pair({ loss: 0.35, seed: 0x4e454f4e }, { reliableResendMs: 10 });
  const got = [];
  const gotRev = [];
  c.onChat = (m) => got.push(m.text);
  h.onChat = (m) => gotRev.push(m.text);
  h.start(); c.start();
  for (let i = 0; i < 20; i++) h.chat('host-' + i);
  c.chat('client-hello');
  settle([h, c], 300);
  check('chat: 20/20 delivered under 35% loss', new Set(got).size === 20, `unique ${new Set(got).size}`);
  check('chat: no duplicates', got.length === 20, got.length);
  check('chat: reverse direction', gotRev.length === 1 && gotRev[0] === 'client-hello');
  check('chat: reliable queues drained', h._reliable.inflight === 0 && c._reliable.inflight === 0);
}

// ---- 7. leave / bye ----
{
  const [h, c] = pair();
  const left = [];
  h.onLeave = (p, why) => left.push([p.id, why]);
  h.start(); c.start();
  c.leave();
  settle([h, c], 5);
  check('bye removes player', h.players.size === 1 && left.length === 1 && left[0][1] === 'bye');
}

// ---- 8. host migration when the host leaves ----
{
  const [a, b] = pair();
  let newHost = null;
  b.onHost = (p) => { newHost = p.id; };
  a.start(); b.start();
  const bWasHost = b.isHost;
  a.leave();
  settle([a, b], 5);
  check('host migration: sole survivor is host', b.isHost, `b host=${b.isHost}`);
  check('host migration: onHost fired on change', bWasHost ? true : newHost === b.selfId);
}

// ---- 9. ping/rtt ----
{
  const [h, c] = pair();
  h.start(); c.start();
  settle([h, c], 200); // pingEvery 2s at 60Hz virtual ticks
  check('rtt measured + finite', Number.isFinite(h.rtt) && h.rtt >= 0, `${h.rtt}ms`);
}

// ---- 10. stats accounting ----
{
  const [h, c] = pair();
  h.start(); c.start();
  c.sendInput({ s: 1, x: 0, y: 0, b: 0 });
  h.broadcastSnapshot(1, []);
  check('stats counted both sides', h.stats.msgsIn > 0 && c.stats.msgsIn > 0 && h.stats.bytesIn > 0 && h.stats.bytesOut > 0);
}

// ---- 11. manual transport round trip ----
{
  const tA = new ManualTransport(), tB = new ManualTransport();
  tA.onSend((m) => tB.receive(m));
  tB.onSend((m) => tA.receive(m));
  const h = new NetSession({ transport: tA, host: true, inputRate: 1000, snapRate: 1000 });
  const c = new NetSession({ transport: tB, host: false, inputRate: 1000, snapRate: 1000 });
  h.start(); c.start();
  check('manual transport handshake', h.players.size === 2 && c.players.size === 2);
}

// ---- 12. BroadcastChannel transport is headless-safe ----
{
  const bc = new BroadcastChannelTransport('fourjs-test');
  check('BroadcastChannel constructs headless', typeof bc.supported === 'boolean');
  bc.send({ t: 'h' }); // no-op when unsupported, never throws
  bc.close();
}

// ---- 13. input snapshot codec ----
{
  const im = new InputManager();
  im.press('KeyW'); im.press('Space');
  const s = im.snapshot(42);
  const d = InputManager.decode(s);
  check('input snapshot: forward + action bits', d.down('up') && d.down('action') && !d.down('left'));
  check('input snapshot: seq roundtrip', d.seq === 42);
  im.release('KeyW'); im.release('Space');
  im.press('KeyA');
  const d2 = InputManager.decode(im.snapshot(43));
  check('input snapshot: left bit', d2.down('left') && !d2.down('up'));
}

// ---- 14. gamepad disconnect clears held state ----
{
  let pads = [{ id: 'test-pad', axes: [0.9, -0.8], buttons: [{ pressed: true }, { pressed: true }] }];
  const im = new InputManager({ getGamepads: () => pads });
  im.pollPads();
  const connected = im.pad.present && im.pad.axes[0] > 0.8 && im.pad.axes[1] < -0.7
    && im.down('action') && im.down('boost');
  pads = [null];
  im.pollPads();
  check('gamepad disconnect resets axes, buttons and edges', connected && !im.pad.present &&
    im.axis().every((v) => v === 0) && !im.down('action') && !im.down('boost') &&
    !im.pressed('action') && im.pad.buttons.size === 0 && im.pad.pressed.size === 0);
}

// ---- 15. disabling input clears held and per-frame state ----
{
  const im = new InputManager();
  im.enabled = true;
  im.press('Space');
  im.release('KeyW');
  im.pad.present = true;
  im.pad.id = 'test-pad';
  im.pad.axes = [0.8, -0.7];
  im.pad.buttons.add('action');
  im.pad.pressed.add('boost');
  im.disable();
  check('input disable clears keyboard/gamepad state', !im.down('action') && !im.pressed('action') &&
    !im.pressed('boost') && im.axis().every((v) => v === 0) && !im.pad.present && im.pad.id === '' &&
    im.keys.size === 0 && im._pressed.size === 0 && im._released.size === 0 &&
    im.pad.buttons.size === 0 && im.pad.pressed.size === 0);
}

// ---- 16. encode/decode player state edge cases ----
{
  const e = encodePlayerState('x', [-19.99, 0.01, 19.99], -3.14159, 3);
  const d = decodePlayerState(e);
  check('player state: negative arena bounds', Math.abs(d.pos[0] + 19.99) < 0.011 && Math.abs(d.pos[2] - 19.99) < 0.011);
  check('player state: yaw -pi wraps', Math.abs(Math.abs(d.yaw) - 3.14159) < 0.002, d.yaw.toFixed(4));
  check('player state: flags pass through', d.flags === 3);
}

console.log(`\n${pass}/${pass + fail} net checks passed`);
if (fail) process.exit(1);
