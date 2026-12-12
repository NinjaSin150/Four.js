// Four.js — procedural audio. Every sound and music loop is synthesized live
// with WebAudio; zero asset files. Starts only after a user gesture.
// Headless-safe: with no window/AudioContext every method is a quiet no-op.

const clamp01 = (v, d = 0) => {
  const x = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d;
};
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const fin = (v, d) => { const x = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(x) ? x : d; };
const clampN = (v, d, lo, hi) => Math.min(hi, Math.max(lo, fin(v, d)));
const OSC_TYPES = new Set(['sine', 'square', 'sawtooth', 'triangle']);
const FILTER_TYPES = new Set(['lowpass', 'highpass', 'bandpass', 'notch', 'peaking', 'lowshelf', 'highshelf', 'allpass']);

// Music themes: root note (MIDI), 16th-note step, chord roots per bar
// (semitone offsets), arp scale degrees, and which layers play.
const THEMES = {
  synthwave: { root: 45, step: 0.125, prog: [0, -4, 5, 7], scale: [0, 3, 7, 10, 12, 15, 19], wave: 'sawtooth', drums: 1, pad: 1 },
  chill:     { root: 57, step: 0.21,  prog: [0, 5, -3, 7], scale: [0, 4, 7, 11, 12, 16, 19], wave: 'triangle', drums: 0, pad: 1 },
  battle:    { root: 40, step: 0.105, prog: [0, 0, 3, 5],  scale: [0, 3, 6, 7, 10, 12, 15], wave: 'square',   drums: 2, pad: 0 },
  ambient:   { root: 52, step: 0.32,  prog: [0, -2, 5, 3], scale: [0, 4, 7, 11, 14, 16, 19], wave: 'sine',     drums: 0, pad: 1 },
  arcade:    { root: 50, step: 0.11,  prog: [0, 7, 5, 7],  scale: [0, 2, 4, 7, 9, 12, 14],   wave: 'square',   drums: 1, pad: 0 },
};
const SFX_ALIASES = {
  coin: 'pickup', powerup: 'levelup', win: 'levelup', hurt: 'hit',
  punch: 'hit', whoosh: 'swing', click: 'ui', hover: 'ui', shoot: 'laser',
  death: 'lose', gameover: 'lose', confirm: 'ui', back: 'cancel',
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.muted = false;
    this.theme = null;
    this.intensity = 0.7; // 0 = pad/bass only, 1 = full drums + arp
    this.volumes = { master: 0.65, sfx: 0.9, music: 0.45 };
    this._timer = null;
    this._step = 0;
    this._next = 0;
    this._noise = null;
    this._verb = null;   // convolver reverb send
    this._delay = null;  // feedback delay send
  }
  ensure() {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volumes.master;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.24;
        this.master.connect(comp);
        comp.connect(ctx.destination);
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = this.volumes.sfx;
        this.sfxBus.connect(this.master);
        this.musicBus = ctx.createGain();
        this.musicBus.gain.value = this.volumes.music;
        this.musicBus.connect(this.master);
        this._buildSends();
      } catch { this.ctx = null; return false; }
    }
    if (this.ctx.state === 'suspended') {
      try { const r = this.ctx.resume(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* gesture required */ }
    }
    return true;
  }
  /** Generated-impulse reverb + feedback delay sends, fed per-voice. */
  _buildSends() {
    const ctx = this.ctx;
    try {
      const dur = 1.9, n = Math.floor(ctx.sampleRate * dur);
      const ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6);
      }
      const verb = ctx.createConvolver();
      verb.buffer = ir;
      const verbGain = ctx.createGain();
      verbGain.gain.value = 0.5;
      verb.connect(verbGain); verbGain.connect(this.master);
      this._verb = verb;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.27;
      const fb = ctx.createGain(); fb.gain.value = 0.34;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass'; damp.frequency.value = 2400;
      const wet = ctx.createGain(); wet.gain.value = 0.4;
      delay.connect(damp); damp.connect(fb); fb.connect(delay);
      delay.connect(wet); wet.connect(this.master);
      this._delay = delay;
    } catch { this._verb = null; this._delay = null; }
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      try { this.master.gain.setTargetAtTime(this.muted ? 0 : clamp01(this.volumes?.master, 0.65), this.ctx.currentTime, 0.02); } catch { /* ctx closing */ }
    }
    return this.muted;
  }
  toggleMute() { return this.setMuted(!this.muted); }
  _vol(key, d) { if (!this.volumes || typeof this.volumes !== 'object') this.volumes = { master: 0.65, sfx: 0.9, music: 0.45 }; return clamp01(this.volumes[key], d); }
  setVolume(v) { const cur = this._vol('master', 0.65); this.volumes.master = clamp01(v, cur); if (!this.muted && this.master) try { this.master.gain.value = this.volumes.master; } catch { /* closing */ } }
  setSfxVolume(v) { const cur = this._vol('sfx', 0.9); this.volumes.sfx = clamp01(v, cur); if (this.sfxBus) try { this.sfxBus.gain.value = this.volumes.sfx; } catch { /* closing */ } }
  setMusicVolume(v) { const cur = this._vol('music', 0.45); this.volumes.music = clamp01(v, cur); if (this.musicBus) try { this.musicBus.gain.value = this.volumes.music; } catch { /* closing */ } }
  /** Live music layer control: 0 sparse, 1 full. Safe before music starts. */
  setIntensity(v) { this.intensity = clamp01(v, clamp01(this.intensity, 0.7)); }
  _noiseBuf(dur = 1) {
    dur = clampN(dur, 1, 0.05, 4); // never allocate an unbounded noise buffer
    if (!this._noise || this._noise.duration < dur) {
      const n = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) { // slightly pink-ish: less harsh than white
        const white = Math.random() * 2 - 1;
        last = last * 0.35 + white * 0.65;
        d[i] = last * 1.4;
      }
      this._noise = buf;
    }
    return this._noise;
  }
  _out(bus, pan, send, delaySend) {
    let node = bus || this.sfxBus;
    pan = clampN(pan, 0, -1, 1); send = clampN(send, 0, 0, 2); delaySend = clampN(delaySend, 0, 0, 2);
    if (pan && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(node);
      node = p;
    }
    if (send > 0 && this._verb) {
      const g = this.ctx.createGain(); g.gain.value = send;
      node.connect(g); g.connect(this._verb);
    }
    if (delaySend > 0 && this._delay) {
      const g = this.ctx.createGain(); g.gain.value = delaySend;
      node.connect(g); g.connect(this._delay);
    }
    return node;
  }
  _tone(o = {}) {
    if (!this.ctx || !o || typeof o !== 'object') return;
    // WebAudio throws on non-finite / out-of-range params — clamp everything.
    const maxF = Math.min(20000, (this.ctx.sampleRate || 44100) / 2);
    const freq = clampN(o.freq, 440, 10, maxF);
    const end = o.end == null ? null : clampN(o.end, freq, 10, maxF);
    const type = OSC_TYPES.has(o.type) ? o.type : 'sine';
    const dur = clampN(o.dur, 0.2, 0.01, 10);
    const gain = clampN(o.gain, 0.3, 0, 2);
    const attack = clampN(o.attack, 0.005, 0.001, dur);
    const delay = clampN(o.delay, 0, 0, 10);
    const { bus, pan = 0, send = 0, echo = 0 } = o;
    const detune = clampN(o.detune, 0, -4800, 4800);
    const lowpass = fin(o.lowpass, 0) > 0 ? clampN(o.lowpass, 0, 20, maxF) : 0;
    try {
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    osc.detune.value = detune;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.max(0.001, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let head = g;
    if (lowpass > 0) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = lowpass;
      g.connect(f); head = f;
    }
    osc.connect(g);
    head.connect(this._out(bus, pan, send, echo));
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    } catch { /* a bad voice must never take down the frame */ }
  }
  _noiseHit(o = {}) {
    if (!this.ctx || !o || typeof o !== 'object') return;
    const maxF = Math.min(20000, (this.ctx.sampleRate || 44100) / 2);
    const dur = clampN(o.dur, 0.3, 0.01, 10);
    const gain = clampN(o.gain, 0.4, 0, 2);
    const freq = clampN(o.freq, 800, 20, maxF);
    const q = clampN(o.q, 1, 0.0001, 100);
    const delay = clampN(o.delay, 0, 0, 10);
    const sweepTo = o.sweepTo == null ? null : clampN(o.sweepTo, freq, 20, maxF);
    const type = FILTER_TYPES.has(o.type) ? o.type : 'bandpass';
    const { bus, pan = 0, send = 0 } = o;
    const attack = clampN(o.attack, 0.002, 0.001, dur);
    try {
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf(Math.max(0.5, dur + 0.1));
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(Math.max(30, freq), t0);
    f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this._out(bus, pan, send, 0));
    src.start(t0, Math.random() * 0.4); src.stop(t0 + dur + 0.05);
    } catch { /* ignore bad voice */ }
  }
  /**
   * Play a synthesized effect. opts: pitch (multiplier), volume 0..1,
   * pan -1..1. Names: pickup jump hit laser explosion ui swing step land
   * dash block heal bounce splash thunder levelup lose cancel error.
   */
  sfx(name, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    if (!this.ensure() || this.muted) return;
    const p = clampN(opts.pitch, 1, 0.01, 16);
    const vol = clamp01(opts.volume ?? opts.gain, 1);
    const pan = clampN(opts.pan, 0, -1, 1);
    const T = (o) => this._tone({ pan, ...o, gain: (o.gain ?? 0.2) * vol });
    const N = (o) => this._noiseHit({ pan, ...o, gain: (o.gain ?? 0.3) * vol });
    const vary = 1 + (Math.random() - 0.5) * 0.08; // avoid machine-gun sameness
    switch ((typeof name === 'string' && Object.prototype.hasOwnProperty.call(SFX_ALIASES, name) ? SFX_ALIASES[name] : name)) {
      case 'pickup':
        T({ freq: 660 * p, end: 1320 * p, type: 'triangle', dur: 0.12, gain: 0.25, send: 0.25 });
        T({ freq: 990 * p, end: 1980 * p, type: 'sine', dur: 0.14, gain: 0.16, delay: 0.06, send: 0.35 });
        break;
      case 'jump':
        T({ freq: 220 * p, end: 660 * p, type: 'square', dur: 0.16, gain: 0.13, lowpass: 1800 });
        T({ freq: 440 * p, end: 990 * p, type: 'sine', dur: 0.14, gain: 0.08 });
        break;
      case 'hit':
        N({ dur: 0.18, gain: 0.35, freq: 420 * vary, q: 0.8, sweepTo: 120 });
        T({ freq: 110 * p * vary, end: 50, type: 'sawtooth', dur: 0.2, gain: 0.18, lowpass: 900 });
        T({ freq: 65, end: 38, type: 'sine', dur: 0.22, gain: 0.22 });
        break;
      case 'laser':
        T({ freq: 1400 * p, end: 320 * p, type: 'sawtooth', dur: 0.16, gain: 0.16, lowpass: 3200, echo: 0.3 });
        T({ freq: 2100 * p, end: 480 * p, type: 'square', dur: 0.12, gain: 0.06, lowpass: 4000 });
        break;
      case 'explosion':
        N({ dur: 0.8, gain: 0.5, freq: 900, q: 0.5, sweepTo: 55, send: 0.4 });
        N({ dur: 0.25, gain: 0.3, freq: 2600, q: 0.7, sweepTo: 500 });
        T({ freq: 90, end: 30, type: 'sine', dur: 0.7, gain: 0.34 });
        break;
      case 'swing':
        N({ dur: 0.22, gain: 0.22, freq: 500 * p, q: 2.2, sweepTo: 2400 * p, attack: 0.07 });
        break;
      case 'dash':
        N({ dur: 0.3, gain: 0.2, freq: 300, q: 1.4, sweepTo: 1800, attack: 0.04, send: 0.2 });
        T({ freq: 180 * p, end: 420 * p, type: 'triangle', dur: 0.2, gain: 0.07 });
        break;
      case 'step':
        N({ dur: 0.07, gain: 0.12, freq: 240 * vary, q: 0.9, sweepTo: 110, type: 'lowpass' });
        break;
      case 'land':
        N({ dur: 0.16, gain: 0.28, freq: 300, q: 0.8, sweepTo: 90, type: 'lowpass' });
        T({ freq: 80, end: 45, type: 'sine', dur: 0.16, gain: 0.2 });
        break;
      case 'block':
        T({ freq: 1250 * p, type: 'triangle', dur: 0.14, gain: 0.16, send: 0.3 });
        T({ freq: 1875 * p, type: 'sine', dur: 0.1, gain: 0.08 });
        N({ dur: 0.05, gain: 0.12, freq: 3200, q: 1 });
        break;
      case 'heal':
        [523.25, 659.25, 783.99].forEach((f, i) =>
          T({ freq: f * p, type: 'sine', dur: 0.35, gain: 0.12, delay: i * 0.09, send: 0.5 }));
        break;
      case 'bounce':
        T({ freq: 300 * p, end: 90 * p, type: 'sine', dur: 0.18, gain: 0.22 });
        break;
      case 'splash':
        N({ dur: 0.45, gain: 0.26, freq: 1400, q: 0.6, sweepTo: 350, attack: 0.03, send: 0.3 });
        break;
      case 'thunder':
        N({ dur: 1.4, gain: 0.42, freq: 220, q: 0.4, sweepTo: 45, type: 'lowpass', attack: 0.01, send: 0.5 });
        N({ dur: 0.18, gain: 0.3, freq: 3800, q: 0.6, sweepTo: 900 });
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          T({ freq: f * p, type: 'triangle', dur: 0.3, gain: 0.16, delay: i * 0.08, send: 0.35 }));
        break;
      case 'lose':
        [392, 329.63, 261.63, 196].forEach((f, i) =>
          T({ freq: f * p, type: 'triangle', dur: 0.34, gain: 0.15, delay: i * 0.14, send: 0.3 }));
        break;
      case 'cancel':
        T({ freq: 520 * p, end: 340 * p, type: 'sine', dur: 0.11, gain: 0.12 });
        break;
      case 'error':
        T({ freq: 196 * p, type: 'square', dur: 0.14, gain: 0.09, lowpass: 1200 });
        T({ freq: 185 * p, type: 'square', dur: 0.18, gain: 0.09, delay: 0.13, lowpass: 1200 });
        break;
      case 'ui':
        T({ freq: 880 * p, type: 'sine', dur: 0.05, gain: 0.11 });
        T({ freq: 1320 * p, type: 'sine', dur: 0.04, gain: 0.05, delay: 0.02 });
        break;
      default:
        T({ freq: 440 * p, type: 'sine', dur: 0.1, gain: 0.15 });
    }
  }
  /**
   * Start a layered procedural loop: chord pad, bass line, arp, and
   * (theme/intensity permitting) kick/hat/snare. Themes: synthwave,
   * chill, battle, ambient, arcade. opts: { intensity: 0..1 }.
   */
  music(theme = 'synthwave', opts = {}) {
    if (!this.ensure()) return;
    this.stopMusic();
    const known = typeof theme === 'string' && Object.prototype.hasOwnProperty.call(THEMES, theme);
    const def = known ? THEMES[theme] : THEMES.synthwave;
    this.theme = known ? theme : 'synthwave';
    if (opts && opts.intensity !== undefined) this.setIntensity(opts.intensity);
    this._step = 0;
    this._next = this.ctx.currentTime + 0.08;
    const arpPattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
    const bassPattern = [0, -1, 0, -1, 12, -1, 0, -1, 0, -1, 0, -1, 10, -1, 12, -1];
    const gen = (this._musicGen = (this._musicGen || 0) + 1);
    const tick = () => {
      if (!this.ctx || !this.theme || gen !== this._musicGen) return;
      const now = this.ctx.currentTime;
      // Tab sleep / long stall: resync instead of scheduling thousands of
      // catch-up steps (and nodes) in one tick.
      if (this._next < now - 0.5) this._next = now + 0.05;
      const inten = clamp01(this.intensity, 0.7);
      while (this._next < now + 0.32) {
        const delay = Math.max(0, this._next - now);
        const s = this._step % 16;
        const bar = Math.floor(this._step / 16);
        const chord = def.root + def.prog[bar % def.prog.length];
        const bus = this.musicBus;
        // Pad: whole-bar triad, detuned pair, only at bar start.
        if (s === 0 && def.pad) {
          for (const semi of [12, 15, 19]) {
            for (const det of [-6, 6]) {
              this._tone({ freq: midi(chord + semi), type: 'triangle', dur: def.step * 16, gain: 0.035, attack: def.step * 3, delay, bus, detune: det, send: 0.5, lowpass: 1600 });
            }
          }
        }
        // Bass line.
        const b = bassPattern[s];
        if (b >= 0 && inten > 0.08) {
          this._tone({ freq: midi(chord + b), type: def.wave === 'sine' ? 'sine' : 'triangle', dur: def.step * 1.8, gain: 0.16, delay, bus, lowpass: 700 });
        }
        // Arp, gated by intensity (sparse at low intensity).
        const arpEvery = inten > 0.66 ? 1 : inten > 0.33 ? 2 : 4;
        if (s % arpEvery === 0) {
          const deg = def.scale[arpPattern[s] % def.scale.length];
          this._tone({ freq: midi(chord + 24 + deg), type: def.wave, dur: def.step * 1.6, gain: 0.055, delay, bus, lowpass: 3400, echo: 0.35, send: 0.2 });
        }
        // Drums.
        if (def.drums && inten > 0.25) {
          if (s % 4 === 0) this._tone({ freq: 130, end: 42, type: 'sine', dur: 0.16, gain: 0.3, delay, bus });
          if (s % 4 === 2) this._noiseHit({ dur: 0.05, gain: 0.07, freq: 7500, q: 0.8, type: 'highpass', delay, bus });
          if (def.drums > 1 && (s === 4 || s === 12)) {
            this._noiseHit({ dur: 0.14, gain: 0.16, freq: 1900, q: 0.9, delay, bus, send: 0.25 });
            this._tone({ freq: 190, end: 120, type: 'triangle', dur: 0.09, gain: 0.1, delay, bus });
          }
        }
        this._step++;
        this._next += def.step;
      }
      this._timer = setTimeout(tick, 110);
    };
    tick();
  }
  stopMusic() {
    this.theme = null;
    this._musicGen = (this._musicGen || 0) + 1;
    if (this._timer) clearTimeout(this._timer);
    this._timer = null;
  }
  dispose() {
    this.stopMusic();
    if (this.ctx) {
      try { const r = this.ctx.close(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* already closed */ }
    }
    this.ctx = null; this.master = null; this.sfxBus = null; this.musicBus = null;
    this._verb = null; this._delay = null; this._noise = null;
  }
}
