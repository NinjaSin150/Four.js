// Four.js — procedural audio. Every sound and music loop is synthesized live
// with WebAudio; zero asset files. Starts only after a user gesture.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.muted = false;
    this.theme = null;
    this._timer = null;
    this._step = 0;
    this._next = 0;
  }
  ensure() {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.65;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 6;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.9;
        this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.45;
        this.musicBus.connect(this.master);
      } catch { return false; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.65;
  }
  _noiseBuf(dur = 1) {
    if (!this._noise || this._noise.duration < dur) {
      const n = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
    }
    return this._noise;
  }
  _tone({ freq = 440, end, type = 'sine', dur = 0.2, gain = 0.3, attack = 0.005, delay = 0, bus, detune = 0 }) {
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (end) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    o.detune.value = detune;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(bus || this.sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  _noiseHit({ dur = 0.3, gain = 0.4, freq = 800, q = 1, delay = 0, sweepTo }) {
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf(Math.max(0.5, dur + 0.1));
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }
  sfx(name, opts = {}) {
    if (!this.ensure() || this.muted) return;
    const p = opts.pitch ?? 1;
    switch (name) {
      case 'pickup':
        this._tone({ freq: 660 * p, end: 1320 * p, type: 'triangle', dur: 0.12, gain: 0.25 });
        this._tone({ freq: 990 * p, end: 1980 * p, type: 'sine', dur: 0.1, gain: 0.16, delay: 0.06 });
        break;
      case 'jump':
        this._tone({ freq: 220 * p, end: 660 * p, type: 'square', dur: 0.16, gain: 0.16 });
        break;
      case 'hit':
        this._noiseHit({ dur: 0.18, gain: 0.35, freq: 420, q: 0.8, sweepTo: 120 });
        this._tone({ freq: 110 * p, end: 50, type: 'sawtooth', dur: 0.2, gain: 0.18 });
        break;
      case 'laser':
        this._tone({ freq: 1400 * p, end: 320 * p, type: 'sawtooth', dur: 0.16, gain: 0.18 });
        break;
      case 'explosion':
        this._noiseHit({ dur: 0.7, gain: 0.5, freq: 900, q: 0.5, sweepTo: 60 });
        this._tone({ freq: 90, end: 32, type: 'sine', dur: 0.6, gain: 0.3 });
        break;
      case 'ui':
        this._tone({ freq: 880 * p, type: 'sine', dur: 0.05, gain: 0.12 });
        break;
      default:
        this._tone({ freq: 440 * p, type: 'sine', dur: 0.1, gain: 0.15 });
    }
  }
  music(theme = 'synthwave') {
    if (!this.ensure()) return;
    this.stopMusic();
    this.theme = theme;
    const scale = theme === 'chill'
      ? [220, 261.63, 329.63, 392, 440, 523.25]
      : [110, 130.81, 164.81, 196, 220, 261.63, 329.63];
    this._step = 0;
    this._next = this.ctx.currentTime + 0.1;
    const tick = () => {
      if (!this.ctx || !this.theme) return;
      const now = this.ctx.currentTime;
      while (this._next < now + 0.3) {
        const t = this._next;
        const n = scale[this._step % scale.length];
        this._tone({ freq: n, type: 'triangle', dur: 0.5, gain: 0.12, delay: t - now, bus: this.musicBus });
        if (this._step % 4 === 0) this._tone({ freq: n / 2, type: 'sine', dur: 0.9, gain: 0.18, delay: t - now, bus: this.musicBus });
        if (this._step % 8 === 4) this._tone({ freq: n * 2, type: 'sine', dur: 0.25, gain: 0.06, delay: t - now, bus: this.musicBus });
        this._step++;
        this._next += theme === 'chill' ? 0.42 : 0.24;
      }
      this._timer = setTimeout(tick, 200);
    };
    tick();
  }
  stopMusic() {
    this.theme = null;
    if (this._timer) clearTimeout(this._timer);
    this._timer = null;
  }
  dispose() {
    this.stopMusic();
    if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; }
  }
}
