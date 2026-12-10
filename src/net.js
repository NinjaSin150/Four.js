// Four.js — zero-dependency multiplayer. Transports + NetSession.
//
// Model: host-authoritative. The host simulates the world; clients send
// compact input snapshots and render interpolated snapshots back. All frames
// are plain JSON with short keys so it stays readable in devtools.
//
// Transports:
//   LoopbackTransport.pair()      in-memory — deterministic, for tests and bots
//   BroadcastChannelTransport()   same-browser tabs — two-tab co-op with ZERO server
//   WebSocketTransport(url)       any relay/room server
//   ManualTransport()             wire your own (postMessage, WebRTC data channels...)
//
// Headless-safe: nothing here requires window at import time.

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// deterministic PRNG for simulated packet loss (tests)
function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- transports ----------

export class LoopbackTransport {
  constructor(opts = {}) {
    this.peer = null;
    this.onData = null;
    this.onOpen = null;
    this.onClose = null;
    this.open = true;
    this.latency = opts.latency ?? 0;      // ms; 0 = synchronous delivery
    this.loss = opts.loss ?? 0;            // 0..1 drop probability
    this._rng = lcg(opts.seed ?? 0x4e454f4e);
    this._queue = [];
    this.stats = { sent: 0, recv: 0, dropped: 0 };
  }
  /** Create two connected transports. */
  static pair(opts = {}) {
    const a = new LoopbackTransport(opts), b = new LoopbackTransport(opts);
    a.peer = b; b.peer = a;
    return [a, b];
  }
  send(msg) {
    if (!this.open || !this.peer || !this.peer.open) return;
    this.stats.sent++;
    if (this.loss > 0 && this._rng() < this.loss) { this.stats.dropped++; return; }
    if (this.latency === 0) {
      this.peer.stats.recv++;
      if (this.peer.onData) this.peer.onData(msg);
      return;
    }
    this._queue.push({ at: now() + this.latency, msg });
  }
  /** Deliver queued messages whose latency elapsed (only needed when latency > 0). */
  flush() {
    const t = now();
    for (let i = 0; i < this._queue.length; i++) {
      if (this._queue[i].at <= t) {
        const { msg } = this._queue.splice(i--, 1)[0];
        if (this.peer.open && this.peer.onData) this.peer.onData(msg);
      }
    }
  }
  close() { this.open = false; this._queue.length = 0; if (this.onClose) this.onClose(); }
}

export class BroadcastChannelTransport {
  constructor(name = 'fourjs-coop') {
    this.onData = null;
    this.onOpen = null;
    this.onClose = null;
    this.supported = typeof BroadcastChannel !== 'undefined';
    this.selfId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    if (!this.supported) { this.ch = null; return; }
    this.ch = new BroadcastChannel(name);
    this.ch.onmessage = (e) => {
      const d = e.data;
      if (!d || d.__fourjs !== true || d.from === this.selfId) return;
      if (this.onData) this.onData(d.msg);
    };
    if (this.onOpen) queueMicrotask(() => this.onOpen());
  }
  send(msg) { if (this.ch) this.ch.postMessage({ __fourjs: true, from: this.selfId, msg }); }
  close() { if (this.ch) { try { this.ch.close(); } catch { /* already closed */ } } if (this.onClose) this.onClose(); }
}

export class WebSocketTransport {
  constructor(url, opts = {}) {
    this.onData = null;
    this.onOpen = null;
    this.onClose = null;
    if (typeof WebSocket === 'undefined') throw new Error('Four.js net: WebSocket requires a browser environment.');
    this.ws = new WebSocket(url);
    this.ws.onopen = () => { if (this.onOpen) this.onOpen(); };
    this.ws.onclose = () => { if (this.onClose) this.onClose(); };
    this.ws.onmessage = (e) => {
      try { const msg = JSON.parse(e.data); if (this.onData) this.onData(msg); } catch { /* non-JSON frame */ }
    };
    if (opts.autoOpen !== false && this.onOpen) { /* handled by ws.onopen */ }
  }
  send(msg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  close() { try { this.ws?.close(); } catch { /* ignore */ } }
}

export class ManualTransport {
  constructor() {
    this.onData = null;
    this.onOpen = null;
    this.onClose = null;
    this.open = true;
  }
  /** Call this when your channel receives a message. */
  receive(msg) { if (this.open && this.onData) this.onData(msg); }
  send(msg) { if (!this.open) return; if (this._out) this._out(msg); }
  /** Wire the outbound direction once. */
  onSend(fn) { this._out = fn; }
  close() { this.open = false; if (this.onClose) this.onClose(); }
}

// ---------- reliable wrapper (resend until acked) ----------

class Reliable {
  constructor(session, resendMs = 450, maxTries = 10) {
    this.s = session;
    this.resendMs = resendMs;
    this.maxTries = maxTries;
    this.nextSeq = 1;
    this._t = 0;               // virtual clock driven by session.tick(dt) — deterministic
    this.pending = new Map(); // seq -> {payload, tries, at}
    this.inbox = new Set();   // seqs already delivered
  }
  send(payload) {
    const seq = this.nextSeq++;
    this.pending.set(seq, { payload, tries: 0, at: this._t });
    this._wire(seq, payload);
    return seq;
  }
  _wire(seq, payload) { this.s.transport.send({ t: 'rl', s: seq, p: payload }); }
  onMessage(msg) {
    if (msg.t === 'rl') {
      if (!this.inbox.has(msg.s)) {
        this.inbox.add(msg.s);
        if (this.inbox.size > 512) this.inbox = new Set([...this.inbox].slice(-256));
        if (this.s._deliver) this.s._deliver(msg.p);
      }
      this.s.transport.send({ t: 'ak', s: msg.s });
      return true;
    }
    if (msg.t === 'ak') { this.pending.delete(msg.s); return true; }
    return false;
  }
  tick(dtMs = 16) {
    this._t += dtMs;
    for (const [seq, e] of this.pending) {
      while (this._t - e.at >= this.resendMs) {
        e.at += this.resendMs;
        e.tries++;
        if (e.tries > this.maxTries) { this.pending.delete(seq); this.s._dropPending?.(e.payload); break; }
        this._wire(seq, e.payload);
      }
    }
  }
  get inflight() { return this.pending.size; }
}

// ---------- NetSession ----------

export const PLAYER_COLORS = [
  [0.10, 0.92, 1.00], [1.00, 0.45, 0.14], [0.55, 1.00, 0.30], [1.00, 0.22, 0.62],
  [1.00, 0.85, 0.20], [0.62, 0.42, 1.00],
];

/**
 * A peer in a co-op room. Events (all optional callbacks in opts):
 *   onJoin(player), onLeave(player), onChat({name, text}),
 *   onSnapshot(snap), onRoster(players), onHost(player), onStatus(text)
 */
export class NetSession {
  constructor(opts = {}) {
    this.transport = opts.transport;
    if (!this.transport) throw new Error('Four.js net: a transport is required (LoopbackTransport.pair(), BroadcastChannelTransport, ...).');
    this.selfId = opts.id || `${now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    this.name = opts.name || 'Player';
    this.explicitHost = opts.host === true ? this.selfId : (opts.host === false ? null : undefined);
    this.hostId = this.explicitHost ?? this.selfId; // optimistic; election corrects it
    this.players = new Map();
    this.onJoin = opts.onJoin || null;
    this.onLeave = opts.onLeave || null;
    this.onChat = opts.onChat || null;
    this.onSnapshot = opts.onSnapshot || null;
    this.onRoster = opts.onRoster || null;
    this.onHost = opts.onHost || null;
    this.onStatus = opts.onStatus || null;
    this.onInput = opts.onInput || null;   // host: latest input per client
    this.onBye = opts.onBye || null;
    this.inputRate = opts.inputRate ?? 30;     // Hz client -> host (>=1000 = unlimited, for tests)
    this.snapRate = opts.snapRate ?? 15;       // Hz host -> clients (>=1000 = unlimited)
    this.pingEvery = opts.pingEvery ?? 2;      // s
    this.timeout = opts.timeout ?? 9;          // s of silence before drop (BC rooms)
    this._reliable = new Reliable(this, Math.max(1, opts.reliableResendMs ?? 450));
    this._acc = { in: -1e9, snap: -1e9, ping: 0, prune: 0 }; // -1e9: first send always passes the rate limiter
    this._seq = 0;
    this._lastInputs = new Map();  // host: peerId -> latest input snapshot
    this._pendingPings = new Map(); // peerId -> sentAt
    this.latestSnapshot = null;
    this._snapshotBuf = [];        // client: recent snapshots (interp)
    this.rtt = 0;
    this.stats = { msgsIn: 0, msgsOut: 0, bytesIn: 0, bytesOut: 0, snapIn: 0, snapOut: 0 };
    this._open = false;
    this._started = false;

    this.transport.onData = (msg) => this._onMessage(msg);
    if (this.transport.onOpen !== undefined && this.transport.onOpen === null) {
      this.transport.onOpen = () => { this._open = true; };
    }
    this.transport.onClose = () => { this._open = false; this._setStatus('disconnected'); };
  }

  get isHost() { return this.hostId === this.selfId; }
  get host() { return this.players.get(this.hostId) || null; }
  get playerCount() { return this.players.size; }
  get color() { return colorFor(this.selfId); }

  /** Begin announcing presence. Call once after wiring callbacks. */
  start() {
    if (this._started) return this;
    this._started = true;
    this._open = true;
    this._startTs = Date.now();
    this._addPlayer({ id: this.selfId, name: this.name, joinedAt: this._startTs });
    this._send({ t: 'h', id: this.selfId, name: this.name, ts: this._startTs });
    this._send({ t: 'q', id: this.selfId, ts: this._startTs }); // who-is-here probe
    this._setStatus('connecting');
    return this;
  }

  _setStatus(text) { if (this.onStatus) this.onStatus(text); }
  _send(msg) {
    this.stats.msgsOut++;
    this.stats.bytesOut += JSON.stringify(msg).length;
    this.transport.send(msg);
  }
  _deliver(payload) { if (payload && payload.__rel) this._onMessage(payload.__rel); }

  _addPlayer({ id, name, joinedAt }) {
    if (this.players.has(id)) return this.players.get(id);
    const p = { id, name: String(name || 'Player').slice(0, 24), color: colorFor(id), isHost: false, lastSeen: now(), joinedAt: joinedAt || Date.now() };
    this.players.set(id, p);
    if (id !== this.selfId && this.onJoin) this.onJoin(p);
    return p;
  }

  _removePlayer(id, reason = 'left') {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this._lastInputs.delete(id);
    if (id === this.hostId) this._electHost();
    if (id !== this.selfId && this.onLeave) this.onLeave(p, reason);
  }

  _electHost() {
    if (this.explicitHost === this.selfId) return; // pinned host: never yields; peers learn via roster
    // deterministic: earliest joined wins, tie-break by id
    let best = null;
    for (const p of this.players.values()) {
      if (!best || p.joinedAt < best.joinedAt || (p.joinedAt === best.joinedAt && p.id < best.id)) best = p;
    }
    if (best && best.id !== this.hostId) {
      this.hostId = best.id;
      for (const p of this.players.values()) p.isHost = p.id === this.hostId;
      if (this.onHost) this.onHost(best);
      this._setStatus(this.isHost ? 'host' : `connected (host ${best.name})`);
    }
  }

  _onMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    this.stats.msgsIn++;
    this.stats.bytesIn += JSON.stringify(msg).length;
    if (this._reliable.onMessage(msg)) return;
    const peer = msg.id ? this.players.get(msg.id) : null;
    if (peer) peer.lastSeen = now();
    switch (msg.t) {
      case 'h': { // hello — reply only when the peer is new, otherwise two live peers ping-pong forever
        const isNew = !this.players.has(msg.id);
        this._addPlayer({ id: msg.id, name: msg.name, joinedAt: msg.ts });
        if (isNew) {
          this._send({ t: 'h', id: this.selfId, name: this.name, ts: this._startTs });
          this._electHost();
          if (this.isHost && this.players.size > 1) this.broadcastRoster();
          this._setStatus(this.isHost ? 'host' : 'connected');
        }
        break;
      }
      case 'r': { // authoritative roster from host
        const seen = new Set();
        for (const [id, name, joinedAt] of msg.p) {
          seen.add(id);
          const isNew = !this.players.has(id);
          const p = this._addPlayer({ id, name, joinedAt });
          if (p) p.joinedAt = joinedAt || p.joinedAt;
        }
        for (const id of [...this.players.keys()]) if (!seen.has(id) && id !== this.selfId) this._removePlayer(id, 'roster');
        if (msg.host && this.explicitHost !== this.selfId) {
          // auto-elected peers follow the roster; a pinned host never does
          const changed = msg.host !== this.hostId;
          this.hostId = msg.host;
          for (const p of this.players.values()) p.isHost = p.id === this.hostId;
          if (changed && this.onHost) this.onHost(this.players.get(this.hostId) || { id: this.hostId });
          this._setStatus(this.isHost ? 'host' : 'connected');
        } else if (this.explicitHost === this.selfId && msg.host !== this.selfId) {
          // someone else's election raced ours — re-assert authority
          this.broadcastRoster();
        }
        if (this.onRoster) this.onRoster([...this.players.values()]);
        break;
      }
      case 'i': // input from a client (host consumes)
        if (this.isHost) {
          this._lastInputs.set(msg.id, msg);
          if (this.onInput) this.onInput(msg.id, msg);
        }
        break;
      case 's': // world snapshot from host
        if (msg.id === this.hostId || this.hostId === undefined) {
          this.latestSnapshot = msg;
          this.stats.snapIn++;
          this._snapshotBuf.push({ snap: msg, at: now() });
          if (this._snapshotBuf.length > 30) this._snapshotBuf.shift();
          if (this.onSnapshot) this.onSnapshot(msg);
        }
        break;
      case 'c': // chat
        if (this.onChat) this.onChat({ id: msg.id, name: peer?.name || msg.n || 'Player', text: String(msg.x || '').slice(0, 240) });
        break;
      case 'q': // who is here? answer with hello + (host) roster
        this._send({ t: 'h', id: this.selfId, name: this.name, ts: this._startTs });
        if (this.isHost) this.broadcastRoster();
        break;
      case 'p': // ping
        this._send({ t: 'P', id: this.selfId, ts: msg.ts });
        break;
      case 'P': // pong
        if (this._pendingPings.has(msg.id)) {
          this.rtt = Math.max(0, Math.round(now() - this._pendingPings.get(msg.id)));
          this._pendingPings.delete(msg.id);
        }
        break;
      case 'b': // bye
        this._removePlayer(msg.id, 'bye');
        break;
      default: break;
    }
  }

  /** Send local input to the host. Call from the client each frame (rate-limited internally). */
  sendInput(snap) {
    if (this.isHost || !this._open) return false;
    const t = now();
    if (this.inputRate < 1000 && t - this._acc.in < 1000 / this.inputRate) return false;
    this._acc.in = t;
    this._send({ t: 'i', id: this.selfId, ...snap });
    return true;
  }

  /** Host: latest input snapshot from a client (or null). */
  clientInput(peerId) { return this._lastInputs.get(peerId) || null; }

  /** Host: broadcast a world snapshot. tick = host sim tick, data = compact player array. */
  broadcastSnapshot(tick, data) {
    if (!this.isHost || !this._open) return;
    const t = now();
    if (this.snapRate < 1000 && t - this._acc.snap < 1000 / this.snapRate) return;
    this._acc.snap = t;
    const msg = { t: 's', id: this.selfId, k: tick, d: data };
    this.stats.snapOut++;
    this._send(msg);
    this.latestSnapshot = msg;
  }

  /** Host: push the authoritative player list (also fixes host election lag). */
  broadcastRoster() {
    if (!this.isHost) return;
    const host = this.players.has(this.selfId) && this.hostId === this.selfId;
    const chosen = host ? this.selfId : this.hostId;
    this._send({
      t: 'r', id: this.selfId, host: chosen,
      p: [...this.players.values()].map((p) => [p.id, p.name, Math.round(p.joinedAt)]),
    });
  }

  chat(text) {
    if (!text || !this._open) return;
    this._reliable.send({ __rel: { t: 'c', id: this.selfId, n: this.name, x: String(text).slice(0, 240) } });
  }

  /** Client: interpolated player transforms between two snapshots. delayMs = interp buffer. */
  interpolated(delayMs = 110) {
    const buf = this._snapshotBuf;
    if (!buf.length) return null;
    const target = now() - delayMs;
    let a = buf[0], b = buf[buf.length - 1];
    for (let i = 0; i < buf.length - 1; i++) {
      if (buf[i].at <= target && buf[i + 1].at >= target) { a = buf[i]; b = buf[i + 1]; break; }
    }
    if (a === b || b.at === a.at) return a.snap;
    const f = Math.min(1, Math.max(0, (target - a.at) / (b.at - a.at)));
    return interpolateSnapshots(a.snap, b.snap, f);
  }

  /** Per-frame housekeeping: pings, reliable resends, stale peers. Call from the game loop. */
  tick(dt) {
    if (!this._started) return;
    this._reliable.tick(Math.max(0, dt) * 1000);
    this._acc.ping += dt;
    if (this._acc.ping >= this.pingEvery) {
      this._acc.ping = 0;
      this._pendingPings.set(this.selfId, now()); // self RTT baseline (loopback = 0)
      this._send({ t: 'p', id: this.selfId, ts: Date.now() });
    }
    this._acc.prune += dt;
    if (this._acc.prune >= 3) {
      this._acc.prune = 0;
      if (!(this.transport instanceof LoopbackTransport) || this.transport.loss > 0) {
        const t = now();
        for (const p of this.players.values()) {
          if (p.id !== this.selfId && t - p.lastSeen > this.timeout * 1000) this._removePlayer(p.id, 'timeout');
        }
      }
    }
  }

  leave() {
    if (this._open) this._send({ t: 'b', id: this.selfId });
    this._setStatus('left');
  }

  close() { this.leave(); this.transport.close?.(); this._started = false; }
}

function colorFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PLAYER_COLORS[h % PLAYER_COLORS.length];
}

// snapshot data: array of [id, qx, qy, qz, yaw, flags] with positions quantized to cm
export function encodePlayerState(id, pos, yaw, flags = 0) {
  return [id, Math.round(pos[0] * 100), Math.round(pos[1] * 100), Math.round(pos[2] * 100), Math.round(yaw * 1000) & 0xffff, flags];
}
export function decodePlayerState(entry) {
  const yaw = entry[4] > 32768 ? ((entry[4] & 0xffff) - 65536) / 1000 : (entry[4] & 0xffff) / 1000;
  return { id: entry[0], pos: [entry[1] / 100, entry[2] / 100, entry[3] / 100], yaw, flags: entry[5] || 0 };
}
export function interpolateSnapshots(a, b, f) {
  const ap = Array.isArray(a.d) ? a.d : (a.d?.p || []);
  const bp = Array.isArray(b.d) ? b.d : (b.d?.p || []);
  const da = new Map(ap.map((e) => [e[0], e]));
  const d = bp.map((e) => {
    const oa = da.get(e[0]);
    if (!oa) return e;
    return [e[0], Math.round(oa[1] + (e[1] - oa[1]) * f), Math.round(oa[2] + (e[2] - oa[2]) * f), Math.round(oa[3] + (e[3] - oa[3]) * f), e[4], e[5]];
  });
  const payload = Array.isArray(b.d) ? d : { ...b.d, p: d };
  return { ...b, d: payload };
}
