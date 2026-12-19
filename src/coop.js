// Four.js — co-op game framework. Player rigs, bot teammates, shared camera,
// crystal-run co-op rules with combo scoring, and drop-in multiplayer over any
// NetSession transport. Deterministic: identical inputs produce identical state,
// which is what the netcode and the test suite rely on.
//
// Engine facade contract (works with the real Engine or a headless stub):
//   spawn(opts) -> entity   entity.position / rotation arrays, onDispose
//   remove(entity)          scene + world cleanup
//   scene.touch(entity)     (optional) mark transforms dirty
//   burst(pos, opts)        particles (optional)
//   audio.sfx(name)         sound (optional)

import { encodePlayerState, decodePlayerState, PLAYER_COLORS } from './net.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ARENA_R = 20;          // playable radius
const PICKUP_DIST = 1.35;    // crystal pickup radius
const COMBO_WINDOW = 2.0;    // s between pickups to keep the combo alive
const RESPAWN_FADE = 0.9;    // s respawn delay

/** Crystal placement: deterministic ring pattern, no RNG. */
function crystalPos(i, gen) {
  const a = (i * 2.399963) + gen * 0.7;      // golden-angle spread
  const r = 4.5 + ((i * 7 + gen * 3) % 12) + (gen % 2) * 2.5;
  return [Math.cos(a) * r, 0.95, Math.sin(a) * r];
}

export class PlayerRig {
  constructor(game, opts = {}) {
    this.game = game;
    this.id = opts.id;                       // NetSession peer id, or local slot id
    this.name = opts.name || 'Player';
    this.color = opts.color || PLAYER_COLORS[0];
    this.kind = opts.kind || 'local';        // local | remote | bot
    this.pos = [...(opts.pos || spawnPoint(opts.slot ?? 0, game.players.length + 1))];
    this.yaw = 0;
    this.anim = 0;                           // walk cycle phase
    this.flags = 0;                          // 1 = moving (drives remote anim)
    this._respawnT = 0;
    this._buildMesh();
  }

  _buildMesh() {
    const e = this.game.engine;
    const body = { color: [this.color[0] * 0.22, this.color[1] * 0.22, this.color[2] * 0.22], emissive: this.color, emissiveIntensity: 1.6, roughness: 0.35 };
    const shell = { color: [this.color[0] * 0.1, this.color[1] * 0.1, this.color[2] * 0.1], emissive: this.color, emissiveIntensity: 2.6, roughness: 0.25 };
    this.body = e.spawn({
      name: `${this.name}-body`, geoName: 'Cylinder', position: this.pos,
      scale: [0.42, 0.9, 0.42], material: body, lod: false,
    });
    this.head = e.spawn({
      name: `${this.name}-head`, geoName: 'Icosphere', position: [this.pos[0], this.pos[1] + 1.15, this.pos[2]],
      scale: [0.42, 0.42, 0.42], material: shell, lod: false,
    });
    this.ring = e.spawn({
      name: `${this.name}-ring`, geoName: 'Torus', position: [this.pos[0], 0.12, this.pos[2]],
      rotation: [0.7071, 0, 0, 0.7071], scale: [1.5, 1.5, 1.5], material: shell, lod: false,
    });
    this.entities = [this.body, this.head, this.ring];
  }

  /** axes: [x, y] (x right, y screen-down = +z world), dt in seconds. */
  move(axes, dt, boosting = false) {
    const [ax, ay] = axes;
    const speed = (this.game.speed || 8) * (boosting ? 1.6 : 1);
    const l = Math.hypot(ax, ay);
    if (l > 0.01) {
      const nx = ax / l, ny = ay / l;
      const mag = Math.min(1, l);
      this.pos[0] += nx * speed * mag * dt;
      this.pos[2] += ny * speed * mag * dt;
      this.yaw = Math.atan2(nx, ny);
      this.anim += mag * dt * 9;
      this.flags = 1;
    } else {
      this.flags = 0;
      this.anim += dt * 1.5;
    }
    // keep inside the arena; leaving through the edge bounces you to respawn
    const r = Math.hypot(this.pos[0], this.pos[2]);
    if (r > ARENA_R) { this.queueRespawn(); return; }
    if (this.pos[1] < -6) { this.queueRespawn(); return; }
    this.sync(true);
  }

  queueRespawn() {
    if (this._respawnT > 0) return;
    this._respawnT = RESPAWN_FADE;
    const e = this.game.engine;
    if (e.burst) e.burst([...this.pos], { count: 34, color: this.color, speed: 7, size: 0.16, life: 0.7 });
    if (e.audio?.sfx) e.audio.sfx('explosion', { pitch: 1.4 });
  }

  respawn() {
    const slot = (this.slot ?? 0);
    this.pos = [...spawnPoint(slot, Math.max(1, this.game.players.length))];
    this.yaw = 0;
    this._respawnT = 0;
    for (const ent of this.entities) ent.visible = true;
    this.sync(true);
  }

  sync(bob = false) {
    const bobY = bob ? Math.sin(this.anim) * 0.06 : 0;
    this.body.position[0] = this.pos[0];
    this.body.position[1] = this.pos[1] + bobY;
    this.body.position[2] = this.pos[2];
    this.body.rotation = yawQuat(this.yaw);
    this.head.position[0] = this.pos[0];
    this.head.position[1] = this.pos[1] + 1.15 + bobY * 1.6;
    this.head.position[2] = this.pos[2];
    this.head.rotation = yawQuat(this.yaw + Math.sin(this.anim * 0.5) * 0.3);
    this.ring.position[0] = this.pos[0];
    this.ring.position[1] = 0.12;
    this.ring.position[2] = this.pos[2];
    const pulse = 1.35 + Math.sin(this.anim * 2) * 0.12;
    this.ring.scale = [pulse, pulse, pulse];
    const s = this.game.engine.scene;
    if (s?.touch) for (const ent of this.entities) s.touch(ent);
  }

  /** Encode compact wire state (from NetSession.encodePlayerState). */
  encode() { return encodePlayerState(this.id, this.pos, this.yaw, this.flags); }
  applyEncoded(entry) {
    const d = decodePlayerState(entry);
    if (d.id !== this.id) return false;
    this.pos = d.pos;
    this.yaw = d.yaw;
    this.flags = d.flags;
    this.anim += this.flags ? 0.32 : 0.05;
    this.sync(this.flags === 1);
    return true;
  }

  dispose() {
    for (const ent of this.entities) { try { this.game.engine.remove(ent); } catch { /* already gone */ } }
    this.entities.length = 0;
  }
}

function spawnPoint(slot, total = 1) {
  const a = (slot / Math.max(1, total)) * TAU;
  const r = 6;
  return [Math.cos(a) * r, 0, Math.sin(a) * r];
}

function yawQuat(yaw) {
  const h = yaw * 0.5;
  return [0, Math.sin(h), 0, Math.cos(h)];
}

/**
 * CoOpGame — drop-in co-op ruleset: players race to collect crystals together,
 * bots fill empty slots, the camera frames everybody, score is shared.
 *
 * opts:
 *   players    initial local slots: [{ name, input }] (input = InputManager-like with axis()/snapshot())
 *   bots       number of bot teammates (default 1)
 *   crystals   number of crystals in play (default 7)
 *   net        NetSession to join (optional; mode becomes host/client)
 */
export class CoOpGame {
  constructor(engine, opts = {}) {
    this.engine = engine;
    this.opts = opts;
    this.players = [];               // PlayerRig[]
    this.localPlayers = new Map();   // slotId -> rig
    this.crystals = [];
    this.score = 0;
    this.best = 0;
    this.combo = 0;
    this.comboT = 0;
    this.gen = 0;                    // crystal generation counter (deterministic layout)
    this.tickCount = 0;
    this.time = 0;
    this.speed = 8;
    this.boosting = false;
    this.onPickup = null;
    this.onScore = null;
    this.onPlayerJoin = null;
    this.onPlayerLeave = null;
    this.onChat = null;
    this.chatLog = [];
    this.net = opts.net || null;
    this._botCount = opts.bots ?? 1;
    this._crystalCount = opts.crystals ?? 7;
    this._snapAcc = 0;

    this._buildWorld();
    for (const p of opts.players || []) this.addLocalPlayer(p);
    for (let i = 0; i < this._botCount; i++) this.addBot();
    if (this.net) this._wireNet();
    this._frameCamera();
  }

  _buildWorld() {
    for (let i = 0; i < this._crystalCount; i++) this._addCrystal(i);
  }

  _addCrystal(i) {
    const pos = crystalPos(i, this.gen);
    const e = this.engine.spawn({
      name: `crystal-${i}-${this.gen}`,
      geoName: 'Icosphere',
      position: pos, scale: [0.5, 1.15, 0.5], lod: false,
      material: { color: [0.02, 0.08, 0.1], emissive: [0.15, 0.9, 1], emissiveIntensity: 3, roughness: 0.2 },
    });
    this.crystals.push({ i, entity: e, pos, alive: true, spin: i * 0.7 });
  }

  _relocate(crystal) {
    this.gen++;
    const pos = crystalPos(crystal.i, this.gen);
    crystal.pos = pos;
    crystal.entity.position = [...pos];
    crystal.alive = true;
    crystal.entity.visible = true;
    if (this.engine.scene?.touch) this.engine.scene.touch(crystal.entity);
  }

  addLocalPlayer({ name = 'You', input = null, slot, id } = {}) {
    const rig = new PlayerRig(this, {
      id: id || `local-${this.players.length}`,
      name,
      color: PLAYER_COLORS[this.players.length % PLAYER_COLORS.length],
      kind: 'local',
      slot: slot ?? this.players.length,
    });
    rig.input = input;
    this.players.push(rig);
    this.localPlayers.set(rig.id, rig);
    this._frameCamera();
    if (this.onPlayerJoin) this.onPlayerJoin(rig);
    return rig;
  }

  addBot(name = null) {
    const n = this.players.filter((p) => p.kind === 'bot').length + 1;
    const bot = new PlayerRig(this, {
      // netted bots carry the host's peer id prefix so clients can adopt them from snapshots
      id: this.net ? `${this.net.selfId}-bot-${n}` : `bot-${n}`,
      name: name || `Bot ${n}`,
      color: PLAYER_COLORS[this.players.length % PLAYER_COLORS.length],
      kind: 'bot',
      slot: this.players.length,
    });
    this.players.push(bot);
    if (this.onPlayerJoin) this.onPlayerJoin(bot);
    return bot;
  }

  /** Register a remote player rig (driven by host snapshots). */
  addRemotePlayer(id, name) {
    const existing = this.players.find((p) => p.id === id);
    if (existing) return existing;
    const rig = new PlayerRig(this, {
      id, name: name || 'Player',
      color: PLAYER_COLORS[this.players.length % PLAYER_COLORS.length],
      kind: 'remote',
      slot: this.players.length,
    });
    this.players.push(rig);
    if (this.onPlayerJoin) this.onPlayerJoin(rig);
    return rig;
  }

  removePlayer(id) {
    const i = this.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    const [rig] = this.players.splice(i, 1);
    this.localPlayers.delete(id);
    rig.dispose();
    if (this.onPlayerLeave) this.onPlayerLeave(rig);
    this._frameCamera();
  }

  _wireNet() {
    const net = this.net;
    net.onJoin = (p) => {
      if (net.isHost) this.addRemotePlayer(p.id, p.name);
      net.broadcastRoster();
    };
    net.onLeave = (p) => { this.removePlayer(p.id); };
    net.onRoster = (players) => {
      for (const p of players) if (p.id !== net.selfId) this.addRemotePlayer(p.id, p.name);
      for (const p of [...this.players]) if (p.kind === 'remote' && !players.find((x) => x.id === p.id)) this.removePlayer(p.id);
    };
    net.onChat = (msg) => {
      this.chatLog.push({ name: msg.name, text: msg.text, at: this.time });
      if (this.chatLog.length > 50) this.chatLog.shift();
      if (this.onChat) this.onChat(msg);
    };
    net.onSnapshot = () => { /* consumed in tick via net.interpolated() */ };
  }

  chat(text) {
    if (this.net) this.net.chat(text);
    this.chatLog.push({ name: 'You', text, at: this.time });
    if (this.chatLog.length > 50) this.chatLog.shift();
  }

  /** One simulation step. dt fixed (e.g. 1/60) for determinism. */
  update(dt) {
    this.time += dt;
    this.tickCount++;
    this.boosting = false;

    // --- gather inputs per player ---
    for (const rig of this.players) {
      let axes = null;
      let boosting = false;
      if (rig.kind === 'local') {
        if (rig.input) {
          const [ax, ay] = rig.input.axis();
          axes = [ax, ay];          // screen space: y already +down; move() maps -y to -z
          boosting = !!(rig.input.down && rig.input.down('boost'));
        } else axes = [0, 0];
      } else if (rig.kind === 'bot') {
        axes = this._botBrain(rig, dt);
      } else if (rig.kind === 'remote') {
        if (this.net?.isHost) {
          const inp = this.net.clientInput(rig.id);
          if (inp) {
            const x = (inp.x | 0) / 127, y = (inp.y | 0) / 127;
            axes = [x, y];
            boosting = !!((inp.b | 0) & 32);
          } else axes = [0, 0];
        }
      }
      if (boosting) this.boosting = true;
      // clients push their local input to the host every tick (rate-limited by the session)
      if (this.net && !this.net.isHost && rig.kind === 'local' && rig.input) {
        this.net.sendInput(rig.input.snapshot(this.tickCount));
      }
      if (axes && (rig.kind !== 'remote' || this.net?.isHost) && rig._respawnT <= 0) rig.move(axes, dt, boosting);
      if (this._respawnCheck(rig, dt)) continue;
    }

    // --- host: send remote players' state + authoritative score to clients ---
    if (this.net?.isHost) {
      const data = { p: this.players.map((p) => p.encode()), s: this.score };
      this.net.broadcastSnapshot(this.tickCount, data);
    }

    // --- crystals: spin + pickup ---
    for (const c of this.crystals) {
      if (!c.alive) continue;
      c.entity.rotation = [0, 0.2588 + Math.sin(this.time * 1.7 + c.spin) * 0.15, 0.15, 0.9659];
      c.entity.position[1] = c.pos[1] + Math.sin(this.time * 2.3 + c.spin) * 0.22;
      if (this.engine.scene?.touch) this.engine.scene.touch(c.entity);
      for (const rig of this.players) {
        if (rig._respawnT > 0) continue;
        const dx = rig.pos[0] - c.entity.position[0];
        const dz = rig.pos[2] - c.entity.position[2];
        if (dx * dx + dz * dz < PICKUP_DIST * PICKUP_DIST) {
          this._collect(c, rig);
          break;
        }
      }
    }

    // --- combo decay ---
    if (this.combo > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }

    // --- crystals picked this tick relocate to their next deterministic spot ---
    if (this._pendingRelocate?.length) {
      for (const c of this._pendingRelocate) this._relocate(c);
      this._pendingRelocate.length = 0;
    }

    // --- client: apply interpolated snapshots to remote rigs ---
    if (this.net && !this.net.isHost && this.net.latestSnapshot) {
      const snap = this.net.interpolated();
      if (snap && snap.d) {
        const entries = Array.isArray(snap.d) ? snap.d : (Array.isArray(snap.d.p) ? snap.d.p : null);
        if (entries) {
          for (const e of entries) {
            let rig = this.players.find((p) => p.id === e[0]);
            if (!rig && e[0] !== this.net.selfId) {
              // adopt rigs we have not seen yet (e.g. the host's bots) — only if the id
              // belongs to a roster peer (exact id or "<peerId>-*" bot prefix)
              const owner = this.net.players.get(e[0])
                || [...this.net.players.values()].find((p) => e[0].startsWith(p.id + '-'));
              if (owner) {
                rig = this.addRemotePlayer(e[0], e[0] === owner.id ? owner.name : `${owner.name}'s bot`);
              }
            }
            if (rig && rig.kind === 'remote') rig.applyEncoded(e);
          }
          if (!Array.isArray(snap.d) && Number.isFinite(snap.d.s)) this.score = snap.d.s;
        }
      }
    }

    this._frameCamera();
  }

  _respawnCheck(rig, dt) {
    if (rig._respawnT <= 0) return false;
    rig._respawnT -= dt;
    for (const ent of rig.entities) ent.visible = false;
    if (rig._respawnT <= 0) rig.respawn();
    return true;
  }

  _collect(crystal, rig) {
    crystal.alive = false;
    crystal.entity.visible = false;
    if (this.comboT > 0) this.combo++; else this.combo = 1;
    this.comboT = COMBO_WINDOW;
    const gain = 10 * this.combo;
    this.score += gain;
    this.best = Math.max(this.best, this.score);
    const e = this.engine;
    if (e.burst) e.burst([...crystal.entity.position], { count: 26, color: [0.15, 0.9, 1], speed: 6, size: 0.14, life: 0.6 });
    if (e.audio?.sfx) e.audio.sfx('pickup', { pitch: 1 + Math.min(0.6, this.combo * 0.12) });
    // relocation deferred to end of tick so the pickup loop stays stable
    this._pendingRelocate = this._pendingRelocate || [];
    this._pendingRelocate.push(crystal);
    if (this.onPickup) this.onPickup({ rig, crystal, gain, combo: this.combo, score: this.score });
    if (this.onScore) this.onScore(this.score, this.combo);
  }

  /** Bot AI: deterministic seek of the nearest free crystal + gentle orbit. */
  _botBrain(bot, dt) {
    let best = null, bestD = Infinity;
    for (const c of this.crystals) {
      if (!c.alive) continue;
      const dx = c.entity.position[0] - bot.pos[0], dz = c.entity.position[2] - bot.pos[2];
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) return [0, 0];
    const dx = best.entity.position[0] - bot.pos[0], dz = best.entity.position[2] - bot.pos[2];
    const l = Math.hypot(dx, dz) || 1;
    // slight lane offset so bots don't stack on the same pixel
    const side = Math.sin(this.time * 1.3 + bot.anim) * 0.18;
    return [(dx / l) + -(dz / l) * side, (dz / l) + (dx / l) * side];
  }

  /** Shared camera: centroid of all players, distance grows with spread. */
  _frameCamera() {
    const e = this.engine;
    if (!e.camera || !this.players.length) return;
    let cx = 0, cz = 0;
    for (const p of this.players) { cx += p.pos[0]; cz += p.pos[2]; }
    cx /= this.players.length; cz /= this.players.length;
    let spread = 0;
    for (const p of this.players) spread = Math.max(spread, Math.hypot(p.pos[0] - cx, p.pos[2] - cz));
    const dist = clamp(11 + spread * 1.15, 13, 30);
    e.setCamera({ target: [cx, 1.4, cz], dist, pitch: 0.42, fov: 55 });
  }

  /** Stable hash of the full game state — determinism checks and tests. */
  worldHash() {
    let h = 0x811c9dc5;
    const mix = (v) => { h ^= Math.round(v * 1000) & 0xffff; h = (h * 16777619) >>> 0; };
    for (const p of this.players) { mix(p.pos[0]); mix(p.pos[1]); mix(p.pos[2]); mix(p.yaw); }
    for (const c of this.crystals) { mix(c.pos[0]); mix(c.pos[2]); mix(c.alive ? 1 : 0); }
    mix(this.score);
    return h.toString(16);
  }
}
