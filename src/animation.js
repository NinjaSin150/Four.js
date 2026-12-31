// Four.js — skeletal animation: clips, cross-fading layered Animator,
// root-motion extraction, lightweight two-bone foot IK, procedural fight clips.
//
// Rig contract (duck-typed, nothing imported from rig.js):
//   rig.getBone(name) -> bone | undefined
//   rig.setPose(pose), rig.update(), rig.resetPose()
//   bone.position / rotation / scale, bone.bindPosition / bindRotation
//   rig.bones may be a Map, an array of bones/{name}, or a plain object;
//   if absent, the standard bone names are probed via getBone().
// Pose format passed to rig.setPose():
//   { BoneName: { position:[x,y,z], rotation:[x,y,z,w], scale:[x,y,z] } }
// Clip track values are ABSOLUTE local TRS (they replace the bind value for
// that channel); channels a clip omits fall back to the bind pose / lower
// layers. Assumed rig conventions (matching Rig.humanoid()): Y up,
// character faces +Z, left side is +X, T-pose bind (arms along ±X, legs
// down, identity bind rotations), Root at the ground origin, Hips above it.
// Fight clips are authored in arms-down space and conjugated into T-pose
// space at build time (see fixArmsForTPose).

import { clamp, lerp, num, vec3, quatNorm, quat, v3, smoothstep, EPS } from './math.js';

export const STANDARD_BONES = [
  'Root', 'Hips', 'Spine', 'Chest', 'Head',
  'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL',
  'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR',
  'ThighL', 'ShinL', 'FootL', 'ToeL',
  'ThighR', 'ShinR', 'FootR', 'ToeR',
];

export const UPPER_BODY_BONES = [
  'Spine', 'Chest', 'Head',
  'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL',
  'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR',
];

export const LOWER_BODY_BONES = [
  'Hips',
  'ThighL', 'ShinL', 'FootL', 'ToeL',
  'ThighR', 'ShinR', 'FootR', 'ToeR',
];

// Standard humanoid hierarchy, used only for foot-IK forward kinematics
// when a bone does not expose its own parent.
const STANDARD_PARENT = {
  Hips: 'Root', Spine: 'Hips', Chest: 'Spine', Head: 'Chest',
  ShoulderL: 'Chest', UpperArmL: 'ShoulderL', ForearmL: 'UpperArmL', HandL: 'ForearmL',
  ShoulderR: 'Chest', UpperArmR: 'ShoulderR', ForearmR: 'UpperArmR', HandR: 'ForearmR',
  ThighL: 'Hips', ShinL: 'ThighL', FootL: 'ShinL', ToeL: 'FootL',
  ThighR: 'Hips', ShinR: 'ThighR', FootR: 'ShinR', ToeR: 'FootR',
};

const CHANNELS = ['position', 'rotation', 'scale'];
const TRACK_CHANNELS = [['positions', 'position'], ['rotations', 'rotation'], ['scales', 'scale']];

function sanitizeChannelValue(channel, v) {
  if (channel === 'rotation') return quatNorm(v);
  const out = channel === 'scale' ? vec3(v, [1, 1, 1]) : vec3(v, [0, 0, 0]);
  for (let i = 0; i < 3; i++) out[i] = Math.min(1e7, Math.max(-1e7, out[i]));
  return out;
}

function blendChannel(channel, a, b, t) {
  if (channel === 'rotation') return quat.slerp(quatNorm(a), quatNorm(b), clamp(t, 0, 1));
  return v3.lerp(vec3(a), vec3(b), t);
}

// Bone/clip names are untrusted strings: '__proto__' must become a real own
// entry, not mutate the object's prototype and vanish.
function setOwn(obj, key, value) {
  if (key === '__proto__') Object.defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
  else obj[key] = value;
}
const MAX_TRACK_BONES = 1024, MAX_KEYS_PER_CHANNEL = 100000, MAX_EVENTS = 4096;

function clonePoseEntry(e) {
  const out = {};
  if (!e) return out;
  for (const ch of CHANNELS) if (e[ch]) out[ch] = [...e[ch]];
  return out;
}

/**
 * One animation clip.
 * tracks: { boneName: { times:[s..], positions?:[[x,y,z]..],
 *                       rotations?:[[x,y,z,w]..], scales?:[[x,y,z]..] } }
 * Malformed tracks/keys are dropped at construction, never thrown on.
 */
export class AnimationClip {
  constructor(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    this.name = typeof o.name === 'string' && o.name ? o.name : 'clip';
    this.loop = o.loop !== false;
    this.tracks = {};
    let maxTime = 0;
    const src = o.tracks && typeof o.tracks === 'object' ? o.tracks : {};
    let boneCount = 0, totalKeys = 0;
    for (const [bone, track] of Object.entries(src)) {
      if (++boneCount > MAX_TRACK_BONES || totalKeys > 500000) break;
      if (!track || typeof track !== 'object' || !Array.isArray(track.times)) continue;
      const clean = { times: [] };
      // Per-channel key lists, so a channel shorter than `times` (or with
      // holes) degrades to its own valid keys instead of corrupting others.
      for (const [srcKey, channel] of TRACK_CHANNELS) {
        const values = track[srcKey];
        if (!Array.isArray(values) || values.length === 0) continue;
        const keys = [];
        const n = Math.min(track.times.length, values.length, MAX_KEYS_PER_CHANNEL);
        for (let i = 0; i < n; i++) {
          const t = track.times[i];
          if (!Number.isFinite(t) || values[i] == null) continue;
          keys.push({ t: Math.min(86400, Math.max(0, t)), v: sanitizeChannelValue(channel, values[i]) });
        }
        if (!keys.length) continue;
        totalKeys += keys.length;
        keys.sort((a, b) => a.t - b.t);
        clean[channel] = keys;
        maxTime = Math.max(maxTime, keys[keys.length - 1].t);
      }
      if (CHANNELS.some((ch) => clean[ch])) {
        clean.times = [...new Set(CHANNELS.flatMap((ch) => (clean[ch] || []).map((k) => k.t)))].sort((a, b) => a - b);
        setOwn(this.tracks, bone, clean);
      }
    }
    this._trackEntries = Object.entries(this.tracks); // cached for sample()
    const d = num(o.duration, NaN);
    const requestedDuration = Number.isFinite(d) && d > 0 ? d : 0;
    this.duration = Math.min(86400, Math.max(maxTime, requestedDuration));
    // Timed events: [{ time, name, data? }] (t/type aliases accepted).
    // Malformed entries are dropped; looping clips wrap times into range.
    this.events = [];
    if (Array.isArray(o.events)) {
      for (const e of o.events.slice(0, MAX_EVENTS)) {
        if (!e || typeof e !== 'object') continue;
        const name = typeof e.name === 'string' && e.name ? e.name
          : typeof e.type === 'string' && e.type ? e.type : null;
        let t = num(e.time ?? e.t, NaN);
        if (!name || !Number.isFinite(t) || t < 0) continue;
        if (this.loop && this.duration > EPS) t %= this.duration;
        this.events.push({ time: t, name, data: e.data });
      }
      this.events.sort((a, b) => a.time - b.time);
    }
  }

  /** Add a timed event (see constructor). Returns this. */
  addEvent(time, name, data) {
    if (this.events.length >= MAX_EVENTS) return this;
    const t = num(time, NaN);
    if (typeof name === 'string' && name && Number.isFinite(t) && t >= 0) {
      const at = this.loop && this.duration > EPS ? t % this.duration : t;
      this.events.push({ time: at, name, data });
      this.events.sort((a, b) => a.time - b.time);
    }
    return this;
  }

  /** Clip-local time for an elapsed time, honouring loop/clamp. */
  localTime(time, loop = this.loop) {
    const t = num(time, 0);
    if (!(this.duration > EPS)) return 0;
    if (loop) return ((t % this.duration) + this.duration) % this.duration;
    return clamp(t, 0, this.duration);
  }

  /**
   * Sample into outPose (created if omitted) and return it. Only bones in
   * this clip are written; other entries in outPose are left untouched.
   * `loopOverride` forces loop/clamp regardless of the clip's own flag.
   */
  sample(time, outPose = {}, loopOverride) {
    const out = outPose && typeof outPose === 'object' ? outPose : {};
    const t = this.localTime(time, loopOverride === undefined ? this.loop : !!loopOverride);
    const entries = Array.isArray(this._trackEntries) ? this._trackEntries
      : Object.entries(this.tracks && typeof this.tracks === 'object' ? this.tracks : {});
    for (const pair of entries) {
      if (!Array.isArray(pair)) continue;
      const [bone, track] = pair;
      if (typeof bone !== 'string' || !track || typeof track !== 'object') continue;
      let entry = Object.prototype.hasOwnProperty.call(out, bone) && out[bone] && typeof out[bone] === 'object' ? out[bone] : null;
      if (!entry) { entry = {}; try { setOwn(out, bone, entry); } catch { continue; } }
      for (const ch of CHANNELS) {
        const keys = track[ch];
        if (!Array.isArray(keys) || !keys.length) continue;
        try {
          entry[ch] = sampleKeys(keys, t, ch);
        } catch {
          // Frozen/sealed entry in outPose: replace it with a writable copy
          // (or skip the bone if outPose itself is frozen).
          try {
            entry = { ...entry };
            setOwn(out, bone, entry);
            entry[ch] = sampleKeys(keys, t, ch);
          } catch { break; }
        }
      }
    }
    return out;
  }
}

function sampleKeys(keys, t, channel) {
  if (t <= keys[0].t) return [...keys[0].v];
  const last = keys[keys.length - 1];
  if (t >= last.t) return [...last.v];
  let lo = 0, hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = keys[lo], b = keys[hi];
  const span = b.t - a.t;
  const f = span > EPS ? (t - a.t) / span : 0;
  // Keys were sanitized at construction: slerp/lerp directly, no re-checks.
  if (channel === 'rotation') return quat.slerp(a.v, b.v, f);
  return [
    a.v[0] + (b.v[0] - a.v[0]) * f,
    a.v[1] + (b.v[1] - a.v[1]) * f,
    a.v[2] + (b.v[2] - a.v[2]) * f,
  ];
}

/** Blend two sampled poses channel-wise; fallback supplies missing channels. */
function blendPoses(from, to, fallbackPose, alpha) {
  const out = {};
  const bones = new Set([...Object.keys(from), ...Object.keys(to)]);
  for (const bone of bones) {
    const a0 = from[bone], b0 = to[bone], fb = fallbackPose?.[bone];
    const entry = {};
    for (const ch of CHANNELS) {
      const a = a0?.[ch] ?? fb?.[ch];
      const b = b0?.[ch] ?? fb?.[ch] ?? a;
      if (a && b) entry[ch] = blendChannel(ch, a, b, alpha);
      else if (b) entry[ch] = [...b];
      else if (a) entry[ch] = [...a];
    }
    if (Object.keys(entry).length) setOwn(out, bone, entry);
  }
  return out;
}

function resolveMask(mask, layer) {
  // No explicit mask: a layer named after a preset inherits that preset, so
  // play('punch', {layer:'upper'}) blends over the base instead of replacing
  // the whole body. Pass mask:null explicitly for a full-body layer.
  if (mask === undefined) {
    if (layer === 'upper') return new Set(UPPER_BODY_BONES);
    if (layer === 'lower') return new Set(LOWER_BODY_BONES);
    return null;
  }
  if (mask === null) return null;
  if (mask === 'upper' || mask === 'upperBody') return new Set(UPPER_BODY_BONES);
  if (mask === 'lower' || mask === 'lowerBody') return new Set(LOWER_BODY_BONES);
  if (Array.isArray(mask)) return new Set(mask.filter((m) => typeof m === 'string'));
  if (typeof mask === 'string') return new Set([mask]); // single bone name
  return null;
}

/**
 * Layered animator. Backward compatible with the legacy function animator:
 *   const a = new Animator(); a.add('spin', (entity, dt) => {...});
 *   a.play('spin'); a.update(dt, entity);
 * With a rig, clips are sampled, cross-faded and layer-blended into a pose
 * applied via rig.setPose(pose) + rig.update() each update.
 */
export class Animator {
  /**
   * new Animator(rig?, clips?) — clips is a catalog: {name: clip},
   * a Map, or an array of clips (keyed by clip.name). A catalog may also
   * be passed as the only argument when there is no rig yet.
   */
  constructor(rig = null, clips = null) {
    const rigLike = rig && typeof rig === 'object' &&
      (typeof rig.getBone === 'function' || typeof rig.setPose === 'function' || 'bones' in rig);
    if (rig && !rigLike && clips === null) { clips = rig; rig = null; }
    this.rig = rig || null;
    this.onEvent = null; // optional global clip-event callback (see play opts.onEvent)
    this._boneCache = null;
    this.clips = new Map();       // name -> AnimationClip | function (legacy)
    this.layers = new Map();      // layer name -> layer state, insertion ordered
    this.current = null;          // name on the base layer (or first layer)
    this.time = 0;                // clip-local time of that layer
    this.rootMotion = { delta: [0, 0, 0], velocity: [0, 0, 0], total: [0, 0, 0] };
    this._warned = new Set();
    this._poseApplied = false;
    this._footIK = {
      enabled: false, groundY: 0, maxReach: 0,
      left: { hip: 'ThighL', knee: 'ShinL', foot: 'FootL' },
      right: { hip: 'ThighR', knee: 'ShinR', foot: 'FootR' },
    };
    if (clips) this.addClips(clips);
  }

  setRig(rig) { this.rig = rig || null; this._boneCache = null; return this; }

  /** Register a whole catalog: {name: clip} | Map | clip[]. Returns this. */
  addClips(catalog) {
    if (!catalog || typeof catalog !== 'object') return this;
    if (catalog instanceof Map) {
      for (const [name, clip] of catalog) this.add(name, clip);
    } else if (Array.isArray(catalog)) {
      for (const clip of catalog) {
        if (clip && typeof clip === 'object' && typeof clip.name === 'string') this.add(clip.name, clip);
      }
    } else {
      let n = 0;
      for (const [name, clip] of Object.entries(catalog)) { if (++n > 1024) break; this.add(name, clip); }
    }
    return this;
  }

  _warnOnce(key, msg) {
    if (this._warned.has(key)) return;
    if (this._warned.size > 128) this._warned.clear();
    this._warned.add(key);
    console.warn(msg);
  }

  /** Register a clip (AnimationClip or plain clip spec) or legacy fn(entity, dt). */
  add(name, clipOrFn) {
    if (typeof name !== 'string' || !name) {
      this._warnOnce('add:name', 'Four.js Animator.add: name must be a non-empty string');
      return this;
    }
    if (!this.clips.has(name) && this.clips.size >= 1024) {
      this._warnOnce('add:cap', 'Four.js Animator.add: clip cap (1024) reached');
      return this;
    }
    if (typeof clipOrFn === 'function') { this.clips.set(name, clipOrFn); return this; }
    if (clipOrFn instanceof AnimationClip) { this.clips.set(name, clipOrFn); return this; }
    if (clipOrFn && typeof clipOrFn === 'object' && typeof clipOrFn.sample === 'function') {
      // Normalize duck clips so update() can rely on duration/loop/localTime
      // (best-effort: a frozen clip object simply keeps its own fields, and
      // the update paths already guard missing localTime/duration).
      try {
        if (!Number.isFinite(clipOrFn.duration) || clipOrFn.duration < 0) clipOrFn.duration = 0;
        if (typeof clipOrFn.localTime !== 'function') {
          clipOrFn.localTime = (t, loop) => {
            const d = clipOrFn.duration;
            if (!(d > EPS)) return 0;
            const x = num(t, 0);
            return loop ? ((x % d) + d) % d : clamp(x, 0, d);
          };
        }
      } catch { /* frozen clip */ }
      this.clips.set(name, clipOrFn); return this;
    }
    if (clipOrFn && typeof clipOrFn === 'object' && clipOrFn.tracks) {
      // Registered name wins over any name inside the spec.
      this.clips.set(name, new AnimationClip({ ...clipOrFn, name })); return this;
    }
    this._warnOnce(`add:${name}`, `Four.js Animator.add: "${name}" is not a clip or function`);
    return this;
  }

  addClip(nameOrClip, maybeClip) {
    const clip = maybeClip !== undefined ? maybeClip : nameOrClip;
    const c = clip instanceof AnimationClip ? clip
      : clip && typeof clip === 'object' ? new AnimationClip(clip) : null;
    if (!c) { this._warnOnce('addClip', 'Four.js Animator.addClip: not a clip'); return this; }
    const name = maybeClip !== undefined ? nameOrClip : c.name;
    if (typeof name !== 'string' || !name) {
      this._warnOnce('addClip:name', 'Four.js Animator.addClip: name must be a non-empty string');
      return this;
    }
    if (!this.clips.has(name) && this.clips.size >= 1024) {
      this._warnOnce('add:cap', 'Four.js Animator.add: clip cap (1024) reached');
      return this;
    }
    this.clips.set(name, c);
    return this;
  }

  has(name) { return this.clips.has(name); }

  /**
   * Play a clip/function on a layer. opts: fade (s, default 0.12), loop
   * (default: the clip's own loop flag), speed, layer ('base'), mask
   * ('upper'|'lower'|[boneNames]|null), weight (0..1), rootMotion (bool),
   * restart (bool), time (start offset s), onFinish (non-looping clips).
   * Re-playing the clip already running on that layer is a no-op (opts are
   * refreshed) unless restart:true or it had finished — safe to call per frame.
   * Returns true, or false (warned once) for an unknown name.
   */
  play(name, opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const clip = this.clips.get(name);
    if (clip === undefined) {
      this._warnOnce(`play:${name}`, `Four.js Animator.play: no clip named "${name}"`);
      return false;
    }
    const layerName = typeof o.layer === 'string' && o.layer ? o.layer.slice(0, 128) : 'base';
    const existing = this.layers.get(layerName);
    if (!existing && this.layers.size >= 64) { this._warnOnce('layers', 'Four.js Animator: layer cap (64) reached'); return false; }
    const isFn = typeof clip === 'function';
    if (existing && !existing.blend && !existing.fadingOut && existing.name === name && !o.restart && !existing.finished) {
      existing.speed = clamp(num(o.speed, existing.speed), -8, 8);
      existing.weight = clamp(num(o.weight, existing.weight), 0, 1);
      if (typeof o.onFinish === 'function') existing.onFinish = o.onFinish;
      if (typeof o.onEvent === 'function') existing.onEvent = o.onEvent;
      if ('mask' in o) existing.mask = resolveMask(o.mask, layerName);
      if ('loop' in o) existing.loop = !!o.loop;
      if ('rootMotion' in o) existing.rootMotion = !!o.rootMotion;
      this._syncCurrent();
      return true;
    }
    // Snapshot the outgoing layer's blended pose so the new clip cross-fades
    // from exactly what is on screen, even mid-fade.
    let fromPose = null;
    if (existing && existing.clip && !isFn) fromPose = this._snapshotPose(existing);
    const fade = clamp(num(o.fade, 0.12), 0, 5);
    const layer = {
      name,
      clip: isFn ? null : clip,
      fn: isFn ? clip : null,
      elapsed: Math.max(0, num(o.time, 0)),
      speed: clamp(num(o.speed, 1), -8, 8),
      loop: o.loop === undefined ? (isFn ? true : clip.loop !== false) : !!o.loop,
      mask: resolveMask(o.mask, layerName),
      weight: clamp(num(o.weight, 1), 0, 1),
      rootMotion: !!o.rootMotion,
      onFinish: typeof o.onFinish === 'function' ? o.onFinish : null,
      onEvent: typeof o.onEvent === 'function' ? o.onEvent : null,
      blend: null, blendDuration: 0, _eventPrimed: false,
      fadeDur: fade, fadeT: 0, fromPose,
      fadingOut: false, finished: false, finishFired: false,
      prevRootPos: null, prevElapsed: 0, rootOrigin: null, rootBone: null,
    };
    if (layer.rootMotion && layer.clip) {
      // Seed root tracking at the start pose so the first frame's travel
      // is not dropped.
      const start = this._safeSample(layer.clip, layer.elapsed, layer.loop);
      const bone = start.Root?.position ? 'Root' : start.Hips?.position ? 'Hips' : null;
      if (bone) {
        layer.rootBone = bone;
        layer.rootOrigin = vec3(start[bone].position);
        layer.prevRootPos = [...layer.rootOrigin];
        layer.prevElapsed = layer.elapsed;
      }
    }
    this.layers.set(layerName, layer);
    this._syncCurrent();
    return true;
  }

  /**
   * Blend-tree-lite: 1D blend space on one layer (locomotion etc.).
   *   animator.playBlend([{name:'idle',at:0},{name:'run',at:1}],
   *                      { layer:'base', value: speed01, rootMotion:false });
   *   animator.setBlendValue(0.6);            // per frame, cheap
   * Entries are {name|clip, at}; the two bracketing clips are phase-synced
   * (sampled at the same normalized cycle position) and blended. opts as
   * play() (fade/weight/mask/speed/loop/onFinish). Root motion and
   * per-clip events are not extracted from blend layers. Returns true, or
   * false (warned once) when no entry resolves to a known clip.
   */
  playBlend(entries, opts = {}) {
    if (typeof entries === 'string') { // playBlend(layerName, entries, opts)
      opts = (opts && typeof opts === 'object' && Array.isArray(opts)) ? {} : opts;
      const layerArg = entries;
      entries = arguments[1];
      opts = { ...(arguments[2] || {}), layer: layerArg };
    }
    const o = opts && typeof opts === 'object' ? opts : {};
    const resolved = [];
    if (Array.isArray(entries)) {
      for (const e of entries.slice(0, 64)) {
        if (!e || typeof e !== 'object') continue;
        const clip = typeof e.name === 'string' ? this.clips.get(e.name)
          : e.clip instanceof AnimationClip ? e.clip
          : e.clip && typeof e.clip === 'object' && e.clip.tracks ? new AnimationClip(e.clip) : null;
        if (!clip || typeof clip === 'function') continue;
        resolved.push({ clip, name: typeof e.name === 'string' ? e.name : clip.name, at: num(e.at ?? e.value, 0) });
      }
    }
    if (!resolved.length) {
      this._warnOnce('playBlend', 'Four.js Animator.playBlend: no entries resolve to known clips');
      return false;
    }
    resolved.sort((a, b) => a.at - b.at);
    const layerName = typeof o.layer === 'string' && o.layer ? o.layer.slice(0, 128) : 'base';
    const existing = this.layers.get(layerName);
    if (!existing && this.layers.size >= 64) { this._warnOnce('layers', 'Four.js Animator: layer cap (64) reached'); return false; }
    let fromPose = null;
    if (existing && existing.clip) fromPose = this._snapshotPose(existing);
    if (o.rootMotion) this._warnOnce('playBlend:root', 'Four.js Animator.playBlend: rootMotion is not extracted from blend layers');
    const fade = clamp(num(o.fade, 0.12), 0, 5);
    const layer = {
      name: typeof o.name === 'string' && o.name ? o.name : 'blend',
      clip: resolved[0].clip, fn: null,
      elapsed: Math.max(0, num(o.time, 0)),
      speed: clamp(num(o.speed, 1), -8, 8),
      loop: o.loop === undefined ? true : !!o.loop,
      mask: resolveMask(o.mask, layerName),
      weight: clamp(num(o.weight, 1), 0, 1),
      rootMotion: false,
      onFinish: typeof o.onFinish === 'function' ? o.onFinish : null,
      onEvent: typeof o.onEvent === 'function' ? o.onEvent : null,
      blend: { entries: resolved, value: num(o.value ?? o.param, resolved[0].at) },
      blendDuration: Math.max(...resolved.map((e) => e.clip.duration || 0)),
      _eventPrimed: false,
      fadeDur: fade, fadeT: 0, fromPose,
      fadingOut: false, finished: false, finishFired: false,
      prevRootPos: null, prevElapsed: 0, rootOrigin: null, rootBone: null,
    };
    this.layers.set(layerName, layer);
    this._syncCurrent();
    return true;
  }

  /** Set a blend layer's parameter. setBlendValue(value, layer='base'). */
  setBlendValue(value, layer = 'base') {
    if (typeof value === 'string' && typeof layer === 'number') [value, layer] = [layer, value];
    const l = this.layers.get(typeof layer === 'string' ? layer : 'base');
    if (!l?.blend || !Number.isFinite(value)) return false;
    l.blend.value = value;
    return true;
  }

  /**
   * Stop one layer, or all layers with no argument. Fades out over
   * opts.fade seconds (default 0.12; pass 0 for an immediate stop).
   * Returns false if that layer was not playing.
   */
  stop(layer, opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : (layer && typeof layer === 'object' ? layer : {});
    const fade = clamp(num(o.fade, 0.12), 0, 5);
    const names = typeof layer === 'string' ? [layer] : [...this.layers.keys()];
    let stopped = false;
    for (const name of names) {
      const l = this.layers.get(name);
      if (!l) continue;
      stopped = true;
      if (fade <= 0 || l.fadingOut || !l.clip) this.layers.delete(name);
      else {
        // Fade from exactly what is on screen: snapshot the current pose and
        // remember its effective weight factor. (Previously fromPose was
        // cleared and fadeT reset, so weight became alpha*(1-alpha) and the
        // pose popped to bind the frame after stop().)
        l._fadeOutFactor = this._effectiveFactor(l);
        l.fromPose = this._layerPose(l, null);
        l.fadingOut = true; l.fadeDur = fade; l.fadeT = 0;
      }
    }
    this._syncCurrent();
    return stopped;
  }

  /**
   * Configure foot IK. Honest scope: a lightweight analytic two-bone solve
   * in the leg's sagittal (YZ) plane that lifts a foot out of ground
   * penetration (foot world Y below groundY, in rig-local space) by pitching
   * thigh/shin. It does not lock stance feet to the world (no foot-slide
   * fix), does not sample terrain, ignores bone scale, and assumes the knee
   * bends toward +Z. Feet above ground are untouched. Never emits NaN.
   */
  setFootIK(opts = {}) {
    if (typeof opts === 'boolean') opts = { enabled: opts };
    const o = opts && typeof opts === 'object' ? opts : {};
    const ik = this._footIK;
    if ('enabled' in o) ik.enabled = !!o.enabled;
    if ('groundY' in o) ik.groundY = num(o.groundY, 0);
    if ('maxReach' in o) ik.maxReach = Math.max(0, num(o.maxReach, 0));
    for (const side of ['left', 'right']) {
      if (o[side] && typeof o[side] === 'object') {
        for (const part of ['hip', 'knee', 'foot']) {
          if (typeof o[side][part] === 'string') ik[side][part] = o[side][part];
        }
      }
    }
    return this;
  }

  update(dt, entity) {
    const step = clamp(num(dt, 0), 0, 10);
    if (!this.rootMotion || typeof this.rootMotion !== 'object') this.rootMotion = { delta: [0,0,0], velocity: [0,0,0], total: [0,0,0] };
    this.rootMotion.delta = [0, 0, 0];
    this.rootMotion.velocity = [0, 0, 0];
    const finishedCallbacks = [];
    const eventCallbacks = []; // [callback, event] fired after pose applies

    // Advance layers; legacy functions run exactly as the old Animator did.
    for (const [layerName, l] of [...this.layers]) {
      if (!Number.isFinite(l.elapsed)) l.elapsed = 0;
      if (!Number.isFinite(l.speed)) l.speed = 1;
      // Keep looping elapsed bounded: at huge magnitudes (play time 1e308,
      // or a very long session) elapsed+dt stops changing the double, which
      // breaks event crossing math and freezes phase. Wrapping by whole
      // cycles preserves phase, root-motion wrap counting and events.
      const wrapDur = !l.blend && l.clip ? l.clip.duration : 0;
      if (l.loop && wrapDur > EPS && Math.abs(l.elapsed) > 1e6) {
        l.elapsed = ((l.elapsed % wrapDur) + wrapDur) % wrapDur;
      }
      l.prevElapsed = l.elapsed;
      const prevElapsed = l.elapsed;
      l.elapsed += step * l.speed;
      if (l.clip && !l.blend && !l.fadingOut) {
        this._collectEvents(l, layerName, prevElapsed, l.elapsed, eventCallbacks);
      }
      l._eventPrimed = true;
      if (l.fadeT < l.fadeDur) l.fadeT = Math.min(l.fadeDur, l.fadeT + step);
      if (l.fn) {
        try { l.fn(entity, step); }
        catch (err) { this._warnOnce(`fn:${l.name}`, `Four.js Animator: "${l.name}" threw — ${err?.message || err}`); }
      }
      const layerDur = l.blend ? l.blendDuration : l.clip?.duration;
      if (l.clip && !l.loop && !l.finished && layerDur > EPS) {
        if ((l.speed >= 0 && l.elapsed >= layerDur) || (l.speed < 0 && l.elapsed <= 0)) {
          l.finished = true;
          if (l.onFinish && !l.finishFired) { l.finishFired = true; finishedCallbacks.push(l.onFinish); }
        }
      }
      if (l.fadingOut && l.fadeT >= l.fadeDur) this.layers.delete(layerName);
    }

    const clipLayers = [];
    const baseLayer = this.layers.get('base');
    if (baseLayer?.clip) clipLayers.push(baseLayer);
    for (const l of this.layers.values()) if (l !== baseLayer && l.clip) clipLayers.push(l);
    if (this.rig && (clipLayers.length || this._poseApplied)) {
      const pose = this._bindPose();
      const bindRoot = { Root: pose.Root?.position, Hips: pose.Hips?.position };
      for (const l of clipLayers) {
        const layerPose = this._layerPose(l, pose);
        const alpha = l.fadeDur > EPS ? smoothstep(0, 1, l.fadeT / l.fadeDur) : 1;
        // With a snapshot the pose itself cross-fades at full weight; without
        // one (new layer over lower layers) the weight ramps in instead.
        // Fading out decays from the factor captured at stop() time.
        const weight = l.fadingOut
          ? l.weight * (l._fadeOutFactor ?? (l.fromPose ? 1 : alpha)) * (1 - alpha)
          : l.weight * (l.fromPose ? 1 : alpha);
        if (weight > EPS) blendPoseInto(pose, layerPose, l.mask, weight);
        // A zero-weight layer contributes nothing, root travel included
        // (and must not pin the root pose over lower layers).
        if (l.rootMotion && weight > EPS) this._extractRootMotion(l, pose, bindRoot);
      }
      if (this._footIK.enabled) this._applyFootIK(pose);
      try {
        this.rig.setPose(pose);
        if (typeof this.rig.update === 'function') this.rig.update();
        this._poseApplied = clipLayers.length > 0;
      } catch (err) {
        this._warnOnce('rig', `Four.js Animator: rig.setPose/update threw — ${err?.message || err}`);
      }
    } else if (clipLayers.length) {
      // No rig: still track root motion so game code can consume it.
      for (const l of clipLayers) {
        if (l.rootMotion && l.weight > EPS) this._extractRootMotion(l, null);
      }
    }

    if (step > EPS) this.rootMotion.velocity = v3.scale(this.rootMotion.delta, 1 / step);
    this.rootMotion.total = v3.add(this.rootMotion.total, this.rootMotion.delta);
    this._syncCurrent();
    for (const [cb, ev] of eventCallbacks) {
      try { cb(ev); } catch (err) { this._warnOnce(`onEvent:${ev.name}`, `Four.js Animator onEvent threw — ${err?.message || err}`); }
    }
    for (const cb of finishedCallbacks) {
      try { cb(); } catch (err) { console.warn(`Four.js Animator onFinish threw — ${err?.message || err}`); }
    }
    return this;
  }

  /**
   * Queue clip events crossed between prev and curr elapsed (loop wraps and
   * reverse playback included; capped per layer per update so a huge dt
   * cannot spiral). An event exactly at the start time fires on the first
   * advance after play().
   */
  _collectEvents(l, layerName, prev, curr, out) {
    const events = Array.isArray(l.clip.events) ? l.clip.events : null;
    if (!events?.length || (!l.onEvent && !this.onEvent)) return;
    if (!Number.isFinite(prev) || !Number.isFinite(curr)) return;
    const dur = l.clip.duration;
    const hits = [];
    for (const e of events.slice(0, MAX_EVENTS)) {
      if (!e || typeof e !== 'object' || !Number.isFinite(e.time) || typeof e.name !== 'string') continue;
      if (curr === prev) {
        // No time advanced (dt 0, or elapsed so large dt vanished in the
        // double): only the unprimed start-time event may fire, once.
        if (!l._eventPrimed) {
          const phase = l.loop && dur > EPS ? ((prev % dur) + dur) % dur : prev;
          if (e.time === phase) hits.push([prev, e]);
        }
      } else if (l.loop && dur > EPS) {
        if (curr > prev) {
          const kMin = Math.floor((prev - e.time) / dur) + 1;
          const kMax = Math.floor((curr - e.time) / dur);
          // Keep only the most recent crossings; the counter cap also stops
          // the loop when k++ cannot change k at huge magnitudes.
          const kStart = Math.max(kMin, kMax - 127);
          for (let k = kStart, n = 0; k <= kMax && n < 128; k++, n++) hits.push([e.time + k * dur, e]);
          if (!l._eventPrimed && e.time === prev) hits.push([prev, e]);
        } else {
          const kMin = Math.ceil((curr - e.time) / dur);
          const kMax = Math.ceil((prev - e.time) / dur) - 1;
          const kStart = Math.min(kMax, kMin + 127);
          for (let k = kStart, n = 0; k >= kMin && n < 128; k--, n++) hits.push([e.time + k * dur, e]);
        }
      } else if (curr > prev) {
        if ((e.time > prev && e.time <= curr) || (!l._eventPrimed && e.time === prev)) hits.push([e.time, e]);
      } else if (e.time >= curr && e.time < prev) hits.push([e.time, e]);
    }
    hits.sort((a, b) => (curr >= prev ? a[0] - b[0] : b[0] - a[0]));
    for (const [, e] of hits.slice(0, 128)) {
      const ev = { name: e.name, time: e.time, data: e.data, clip: l.name, layer: layerName };
      if (l.onEvent) out.push([l.onEvent, ev]);
      if (this.onEvent) out.push([this.onEvent, ev]);
    }
  }

  _orderedLayers() {
    const all = [...this.layers.values()];
    const base = this.layers.get('base');
    return base ? [base, ...all.filter((l) => l !== base)] : all;
  }

  _syncCurrent() {
    let primary = null;
    const baseLayer = this.layers.get('base');
    if (baseLayer && !baseLayer.fadingOut) primary = baseLayer;
    else for (const l of this.layers.values()) { if (!l.fadingOut) { primary = l; break; } }
    this.current = primary ? primary.name : null;
    if (!primary) this.time = 0;
    else if (primary.blend) {
      const d = primary.blendDuration;
      this.time = d > EPS
        ? (primary.loop ? ((primary.elapsed % d) + d) % d : clamp(primary.elapsed, 0, d))
        : 0;
    } else this.time = primary.clip && typeof primary.clip.localTime === 'function' ? primary.clip.localTime(primary.elapsed, primary.loop) : primary.elapsed;
  }

  _safeSample(clip, time, loop) {
    try {
      const pose = clip.sample(time, {}, loop);
      return pose && typeof pose === 'object' ? pose : {};
    } catch (err) {
      this._warnOnce('sample', `Four.js Animator: clip.sample threw \u2014 ${err?.message || err}`);
      return {};
    }
  }

  /** This layer's pose at its current time, cross-faded from its snapshot. */
  _layerPose(l, fallbackPose) {
    const sampled = l.blend ? this._blendPose(l, fallbackPose)
      : this._safeSample(l.clip, l.elapsed, l.loop);
    if (!l.fromPose) return sampled;
    const alpha = l.fadeDur > EPS ? smoothstep(0, 1, l.fadeT / l.fadeDur) : 1;
    if (alpha >= 1) return sampled;
    return blendPoses(l.fromPose, sampled, fallbackPose, alpha);
  }

  /** How much of this layer is actually on screen right now, 0..1
   *  (relative to its weight): fade-in ramp, crossfade, or fade-out decay. */
  _effectiveFactor(l) {
    const alpha = l.fadeDur > EPS ? smoothstep(0, 1, clamp(l.fadeT / l.fadeDur, 0, 1)) : 1;
    if (l.fadingOut) return (l._fadeOutFactor ?? (l.fromPose ? 1 : alpha)) * (1 - alpha);
    return l.fromPose ? 1 : alpha;
  }

  /** Snapshot of what this layer currently contributes, for cross-fading
   *  into a replacement clip without a pop. A layer only part-way faded
   *  in/out contributes only that fraction over the bind pose. */
  _snapshotPose(l) {
    const pose = this._layerPose(l, null);
    const factor = this._effectiveFactor(l);
    if (!(factor < 1) || !this.rig) return pose;
    const bind = this._bindPose();
    return blendPoses(bind, pose, bind, clamp(factor, 0, 1));
  }

  /** Phase-synced 1D blend of the two entries bracketing the value. */
  _blendPose(l, fallbackPose) {
    const { entries, value } = l.blend;
    let a = entries[0], b = entries[entries.length - 1];
    if (value <= a.at) b = a;
    else if (value >= b.at) a = b;
    else {
      for (let i = 0; i < entries.length - 1; i++) {
        if (value >= entries[i].at && value <= entries[i + 1].at) { a = entries[i]; b = entries[i + 1]; break; }
      }
    }
    const refDur = a.clip.duration > EPS ? a.clip.duration : b.clip.duration;
    const phase = refDur > EPS ? l.elapsed / refDur : 0;
    const sampleAt = (e) => this._safeSample(e.clip, phase * (e.clip.duration || 0), l.loop);
    if (a === b) return sampleAt(a);
    const span = b.at - a.at;
    const w = span > EPS ? clamp((value - a.at) / span, 0, 1) : 0;
    if (w <= 0) return sampleAt(a);
    if (w >= 1) return sampleAt(b);
    return blendPoses(sampleAt(a), sampleAt(b), fallbackPose, w);
  }

  _boneNames() {
    const rig = this.rig;
    if (!rig) return STANDARD_BONES;
    const bones = rig.bones;
    // Cached (this runs per frame); validated cheaply against the live list.
    const cache = this._boneCache;
    if (cache && cache.rig === rig && cache.bonesRef === bones && Array.isArray(bones) &&
        cache.names.length === bones.length &&
        cache.names.every((n, i) => n === (typeof bones[i] === 'string' ? bones[i] : bones[i]?.name))) {
      return cache.names;
    }
    let names = null;
    if (bones instanceof Map) names = [...bones.keys()];
    else if (Array.isArray(bones)) names = bones.map((b) => (typeof b === 'string' ? b : b?.name));
    else if (bones && typeof bones === 'object') names = Object.keys(bones);
    names = (names || []).filter((n) => typeof n === 'string' && n);
    if (!names.length && typeof rig.getBone === 'function') {
      names = STANDARD_BONES.filter((n) => { try { return !!rig.getBone(n); } catch { return false; } });
    }
    if (!names.length) names = STANDARD_BONES;
    this._boneCache = { rig, bonesRef: bones, names, bind: null };
    return names;
  }

  _bone(name) {
    const rig = this.rig;
    if (!rig) return null;
    try { if (typeof rig.getBone === 'function') return rig.getBone(name) || null; } catch { return null; }
    const bones = rig.bones;
    if (bones instanceof Map) return bones.get(name) || null;
    if (Array.isArray(bones)) return bones.find((b) => b?.name === name) || null;
    return bones?.[name] || null;
  }

  _bindPose() {
    const names = this._boneNames();
    // Cached bind template, revalidated against live bind values each call
    // (no allocation unless a bind value actually changed). Entry objects
    // are fresh per call; channel arrays are shared with the template —
    // blend/root-motion/foot-IK replace channels, never mutate them, and
    // Rig.setPose copies components out.
    let bind = this._boneCache?.bind;
    if (bind) {
      const bindBones = this._boneCache.bindBones;
      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const bone = bindBones?.[i], t = bind[name];
        if (Array.isArray(this.rig?.bones) && this.rig.bones[i] !== bone) { bind = null; break; }
        const bp = bone?.bindPosition, br = bone?.bindRotation, bs = bone?.bindScale;
        if (!t || !bp || !br ||
            t.position[0] !== bp[0] || t.position[1] !== bp[1] || t.position[2] !== bp[2] ||
            t.rotation[0] !== br[0] || t.rotation[1] !== br[1] ||
            t.rotation[2] !== br[2] || t.rotation[3] !== br[3] ||
            (bs && (t.scale[0] !== bs[0] || t.scale[1] !== bs[1] || t.scale[2] !== bs[2]))) {
          bind = null; break;
        }
      }
    }
    if (!bind) {
      bind = {};
      const bindBones = [];
      for (const name of names) {
        const bone = this._bone(name);
        bindBones.push(bone);
        bind[name] = {
          // Contract guarantees bindPosition/bindRotation. Fallbacks are
          // neutral values, never the live transform (that would feed the
          // animated pose back in as next frame's "bind" and drift).
          position: vec3(bone?.bindPosition, [0, 0, 0]),
          rotation: quatNorm(bone?.bindRotation),
          scale: vec3(bone?.bindScale, [1, 1, 1]),
        };
      }
      if (this._boneCache) { this._boneCache.bind = bind; this._boneCache.bindBones = bindBones; }
    }
    const pose = {};
    for (const name of names) {
      const t = bind[name];
      pose[name] = { position: t.position, rotation: t.rotation, scale: t.scale };
    }
    return pose;
  }

  _extractRootMotion(l, finalPose, bindRoot = {}) {
    // Sample the clip directly, not the cross-faded layer pose: a snapshot
    // from a displaced clip (e.g. dash ending at z=1.6) would otherwise
    // inject a backward delta while fading into the next clip.
    const layerPose = this._safeSample(l.clip, l.elapsed, l.loop);
    const bone = layerPose.Root?.position ? 'Root'
      : layerPose.Hips?.position ? 'Hips' : null;
    if (!bone) return;
    const pos = vec3(layerPose[bone].position);
    if (!l.rootOrigin || l.rootBone !== bone) { l.rootOrigin = [...pos]; l.rootBone = bone; }
    if (l.prevRootPos) {
      let delta = v3.sub(pos, l.prevRootPos);
      const dur = l.clip.duration;
      if (l.loop && dur > EPS) {
        const wraps = Math.floor(l.elapsed / dur) - Math.floor(l.prevElapsed / dur);
        if (wraps !== 0) {
          const start = this._safeSample(l.clip, 0, false)[bone]?.position;
          const end = this._safeSample(l.clip, dur, false)[bone]?.position;
          if (start && end) delta = v3.add(delta, v3.scale(v3.sub(vec3(end), vec3(start)), wraps));
        }
      }
      if (delta.every(Number.isFinite)) this.rootMotion.delta = v3.add(this.rootMotion.delta, delta);
    }
    l.prevRootPos = pos;
    if (!finalPose?.[bone]) return;
    // A layer masked away from the root bone must not drive its pose at
    // all (delta above is still extracted: rootMotion was opted into).
    if (l.mask && !l.mask.has(bone)) return;
    // Keep the character in place; the game moves it by rootMotion.delta.
    // XZ is pinned to bind; Y comes from the already-blended pose, so run
    // bob / jump height survive at full weight, ramp with fade/weight
    // below it, and a Hips-rooted clip does not sink to the floor.
    const bind = bindRoot[bone] || [0, 0, 0];
    const blendedY = finalPose[bone].position?.[1];
    finalPose[bone].position = [bind[0], Number.isFinite(blendedY) ? blendedY : pos[1], bind[2]];
  }

  _applyFootIK(pose) {
    for (const side of ['left', 'right']) {
      const leg = this._footIK[side];
      for (let iter = 0; iter < 3; iter++) {
        const hipW = this._worldPos(pose, leg.hip);
        const kneeW = this._worldPos(pose, leg.knee);
        const footW = this._worldPos(pose, leg.foot);
        if (!hipW || !kneeW || !footW) break;
        if (footW[1] >= this._footIK.groundY - 1e-4) break;
        // Pitch-only solve: work with YZ-projected segment lengths (pitch
        // about X preserves them and the X offsets). Using full 3D lengths
        // overstates reach for an abducted leg and misplaces the knee.
        const l1 = Math.hypot(kneeW[1] - hipW[1], kneeW[2] - hipW[2]);
        const l2 = Math.hypot(footW[1] - kneeW[1], footW[2] - kneeW[2]);
        if (l1 < EPS || l2 < EPS) break;
        // Target: same XZ, lifted to the ground plane, reach-clamped in YZ.
        let target = [footW[0], this._footIK.groundY, footW[2]];
        let d = Math.hypot(target[1] - hipW[1], target[2] - hipW[2]);
        const maxD = Math.min(l1 + l2 - 1e-4, this._footIK.maxReach > 0 ? this._footIK.maxReach : Infinity);
        const minD = Math.abs(l1 - l2) + 1e-4;
        if (!(d > EPS) || maxD <= minD) break;
        if (d > maxD || d < minD) {
          const clamped = clamp(d, minD, maxD);
          const s = clamped / d;
          target = [target[0], hipW[1] + (target[1] - hipW[1]) * s, hipW[2] + (target[2] - hipW[2]) * s];
          d = clamped;
        }
        // Angles in the YZ plane, measured from straight down toward +Z.
        const ang = (from, to) => Math.atan2(to[2] - from[2], -(to[1] - from[1]));
        const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
        const thighAng = ang(hipW, target) + Math.acos(cosA); // knee toward +Z
        const kneeTarget = [
          kneeW[0],
          hipW[1] - l1 * Math.cos(thighAng),
          hipW[2] + l1 * Math.sin(thighAng),
        ];
        const shinAng = ang(kneeTarget, target);
        // Pitch about X: Rx(theta) sends straight-down to angle -theta, so
        // the needed world pitch change is the negated angle change. The
        // shin inherits the thigh's change, hence the subtraction. Parent
        // frames are assumed near-aligned; iteration absorbs the error.
        const thighDelta = clamp(-(thighAng - ang(hipW, kneeW)), -0.6, 0.6);
        const shinWorldDelta = clamp(-(shinAng - ang(kneeW, footW)), -0.6, 0.6);
        const shinDelta = clamp(shinWorldDelta - thighDelta, -0.6, 0.6);
        if (![thighDelta, shinDelta].every(Number.isFinite)) break;
        pitchBone(pose, leg.hip, thighDelta);
        pitchBone(pose, leg.knee, shinDelta);
        if (Math.abs(thighDelta) < 1e-5 && Math.abs(shinDelta) < 1e-5) break;
      }
    }
  }

  /** FK world position of a bone from a pose (scale ignored). */
  _worldPos(pose, name) {
    const chain = [];
    let cur = name;
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.unshift(cur);
      const bone = this._bone(cur);
      const parent = bone?.parent;
      cur = typeof parent === 'string' ? parent
        : parent && typeof parent === 'object' ? parent.name
        : typeof parent === 'number' && parent >= 0 && Array.isArray(this.rig?.bones)
          ? this.rig.bones[parent]?.name
        : typeof bone?.parentName === 'string' ? bone.parentName
        : STANDARD_PARENT[cur];
    }
    if (!chain.length || chain[0] === name && name !== 'Root' && !pose[name] && !this._bone(name)) return null;
    let pos = [0, 0, 0];
    let rot = [0, 0, 0, 1];
    for (const boneName of chain) {
      const entry = pose[boneName];
      const local = vec3(entry?.position, [0, 0, 0]);
      pos = v3.add(pos, rotateVec(rot, local));
      rot = quatNorm(quat.mul(rot, quatNorm(entry?.rotation)));
    }
    return pos.every(Number.isFinite) ? pos : null;
  }
}

function blendPoseInto(acc, layerPose, mask, weight) {
  for (const [bone, entry] of Object.entries(layerPose)) {
    if (mask && !mask.has(bone)) continue;
    let target = Object.prototype.hasOwnProperty.call(acc, bone) ? acc[bone] : null;
    if (!target) { target = {}; setOwn(acc, bone, target); }
    for (const ch of CHANNELS) {
      if (!entry[ch]) continue;
      target[ch] = target[ch] && weight < 1
        ? blendChannel(ch, target[ch], entry[ch], weight)
        : [...entry[ch]];
    }
  }
}

function pitchBone(pose, name, delta) {
  const entry = pose[name] || (pose[name] = {});
  const q = quat.fromAxisAngle([1, 0, 0], delta);
  entry.rotation = quatNorm(quat.mul(q, quatNorm(entry.rotation)));
}

function rotateVec(q, v) {
  const [x, y, z, w] = quatNorm(q);
  const uv = v3.cross([x, y, z], v);
  const uuv = v3.cross([x, y, z], uv);
  return v3.add(v, v3.add(v3.scale(uv, 2 * w), v3.scale(uuv, 2)));
}

// ---------- Procedural fight clips ----------
// Authoring helpers. Rotations are Euler degrees [x,y,z] in arms-down
// authoring space: arm/leg swing forward = -X, elbow bend = -X,
// knee bend = +X, spine lean forward = +X, yaw = Y,
// left-side abduction = +Z / right-side = -Z. Arm tracks are converted to
// the rig's T-pose bind by fixArmsForTPose below.

/**
 * Convert arm rotations from arms-down authoring space to T-pose bind
 * space. Q rotates the bind arm direction (±X) to straight down (-Y):
 * the upper arm needs q·Q (so its world direction matches the authored
 * one), while forearm/hand need Q⁻¹·q·Q (same rotation, expressed in the
 * T-pose parent frame). Legs/spine/head bind directions already match
 * authoring space and pass through untouched.
 */
function fixArmsForTPose(tracks) {
  const qL = quat.fromAxisAngle([0, 0, 1], -Math.PI / 2); // +X -> -Y
  const qR = quat.fromAxisAngle([0, 0, 1], Math.PI / 2);  // -X -> -Y
  const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
  const conv = {
    UpperArmL: (q) => quat.mul(q, qL),
    ForearmL: (q) => quat.mul(inv(qL), quat.mul(q, qL)),
    HandL: (q) => quat.mul(inv(qL), quat.mul(q, qL)),
    UpperArmR: (q) => quat.mul(q, qR),
    ForearmR: (q) => quat.mul(inv(qR), quat.mul(q, qR)),
    HandR: (q) => quat.mul(inv(qR), quat.mul(q, qR)),
  };
  for (const [bone, fn] of Object.entries(conv)) {
    const track = tracks[bone];
    if (track?.rotations) track.rotations = track.rotations.map((q) => quatNorm(fn(q)));
  }
  return tracks;
}
const fightClip = (opts) => new AnimationClip({ ...opts, tracks: fixArmsForTPose(opts.tracks) });

function rotTrack(keys) {
  return {
    times: keys.map((k) => k[0]),
    rotations: keys.map((k) => quat.fromEulerDeg(k[1])),
  };
}
function posTrack(keys) {
  return { times: keys.map((k) => k[0]), positions: keys.map((k) => k[1]) };
}
function mergeTracks(...parts) {
  const out = {};
  for (const part of parts) {
    for (const [bone, track] of Object.entries(part)) {
      if (!out[bone]) { out[bone] = track; continue; }
      // Same bone from two helpers (e.g. Root position + rotation): merge
      // channels; they must share key times, which the clips below ensure
      // by only combining a position track with a rotation track.
      out[bone] = { ...out[bone], ...track, times: out[bone].times };
    }
  }
  return out;
}

// Orthodox guard stance (left lead), the home pose clips start/end in.
const GUARD = {
  Hips: [4, -10, 0], Spine: [6, -8, 0], Chest: [8, -14, 0], Head: [-6, 12, 0],
  ShoulderL: [0, 0, 4], UpperArmL: [-30, 0, 7], ForearmL: [-98, 0, 0], HandL: [-10, 0, 0],
  ShoulderR: [0, 0, -4], UpperArmR: [-26, 0, -7], ForearmR: [-102, 0, 0], HandR: [-10, 0, 0],
  ThighL: [-14, 0, 4], ShinL: [20, 0, 0], FootL: [-6, 8, 0], ToeL: [0, 0, 0],
  ThighR: [-10, 0, -4], ShinR: [16, 0, 0], FootR: [-6, -8, 0], ToeR: [0, 0, 0],
};
const guardTracks = (times, overrides = {}) => {
  const out = {};
  for (const [bone, e] of Object.entries(GUARD)) {
    const keys = overrides[bone] || times.map((t) => [t, e]);
    out[bone] = rotTrack(keys);
  }
  return out;
};

/**
 * Procedural fight set for Rig.humanoid(): {idle, run, punch, kick,
 * hitstun, dash}. idle/run loop; the rest are one-shots ending near guard
 * (dash ends displaced). run/dash carry forward Root travel — play them
 * with {rootMotion:true} so the game moves the character by
 * animator.rootMotion.delta instead of the pose translating (and snapping
 * back each run cycle).
 */
export function createFightClips() {
  const idle = fightClip({
    name: 'idle', duration: 2.4, loop: true,
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.02, 0]], [0.6, [0, -0.045, 0]], [1.2, [0, -0.02, 0]], [1.8, [0, -0.045, 0]], [2.4, [0, -0.02, 0]]]) },
      guardTracks([0, 2.4], {
        Chest: [[0, [8, -14, 0]], [1.2, [11, -12, 0]], [2.4, [8, -14, 0]]],
        Spine: [[0, [6, -8, 0]], [1.2, [8, -7, 0]], [2.4, [6, -8, 0]]],
        Head: [[0, [-6, 12, 0]], [1.2, [-8, 11, 0]], [2.4, [-6, 12, 0]]],
        UpperArmL: [[0, [-30, 0, 7]], [0.6, [-34, 0, 9]], [1.2, [-30, 0, 7]], [1.8, [-34, 0, 9]], [2.4, [-30, 0, 7]]],
        ForearmL: [[0, [-98, 0, 0]], [0.6, [-104, 0, 0]], [1.2, [-98, 0, 0]], [1.8, [-104, 0, 0]], [2.4, [-98, 0, 0]]],
        UpperArmR: [[0, [-26, 0, -7]], [0.6, [-30, 0, -9]], [1.2, [-26, 0, -7]], [1.8, [-30, 0, -9]], [2.4, [-26, 0, -7]]],
        ForearmR: [[0, [-102, 0, 0]], [0.6, [-108, 0, 0]], [1.2, [-102, 0, 0]], [1.8, [-108, 0, 0]], [2.4, [-102, 0, 0]]],
        ThighL: [[0, [-14, 0, 4]], [0.6, [-17, 0, 4]], [1.2, [-14, 0, 4]], [1.8, [-17, 0, 4]], [2.4, [-14, 0, 4]]],
        ShinL: [[0, [20, 0, 0]], [0.6, [24, 0, 0]], [1.2, [20, 0, 0]], [1.8, [24, 0, 0]], [2.4, [20, 0, 0]]],
        ThighR: [[0, [-10, 0, -4]], [0.6, [-13, 0, -4]], [1.2, [-10, 0, -4]], [1.8, [-13, 0, -4]], [2.4, [-10, 0, -4]]],
        ShinR: [[0, [16, 0, 0]], [0.6, [20, 0, 0]], [1.2, [16, 0, 0]], [1.8, [20, 0, 0]], [2.4, [16, 0, 0]]],
      }),
    ),
  });

  // 0.72s cycle, ~2.2m of Root travel. Left leg forward at t=0.
  const run = fightClip({
    name: 'run', duration: 0.72, loop: true,
    events: [{ time: 0, name: 'footstep', data: { foot: 'L' } }, { time: 0.36, name: 'footstep', data: { foot: 'R' } }],
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.02, 0]], [0.18, [0, 0.03, 0.55]], [0.36, [0, -0.02, 1.1]], [0.54, [0, 0.03, 1.65]], [0.72, [0, -0.02, 2.2]]]) },
      {
        Hips: rotTrack([[0, [6, -9, 2]], [0.18, [6, 0, -2]], [0.36, [6, 9, -2]], [0.54, [6, 0, 2]], [0.72, [6, -9, 2]]]),
        Spine: rotTrack([[0, [8, 6, 0]], [0.36, [8, -6, 0]], [0.72, [8, 6, 0]]]),
        Chest: rotTrack([[0, [12, 10, 0]], [0.18, [13, 0, 0]], [0.36, [12, -10, 0]], [0.54, [13, 0, 0]], [0.72, [12, 10, 0]]]),
        Head: rotTrack([[0, [-10, -6, 0]], [0.36, [-10, 6, 0]], [0.72, [-10, -6, 0]]]),
        ShoulderL: rotTrack([[0, [0, 0, 3]], [0.72, [0, 0, 3]]]),
        UpperArmL: rotTrack([[0, [34, 0, 10]], [0.18, [-18, 0, 10]], [0.36, [-64, 0, 10]], [0.54, [-18, 0, 10]], [0.72, [34, 0, 10]]]),
        ForearmL: rotTrack([[0, [-62, 0, 0]], [0.36, [-88, 0, 0]], [0.72, [-62, 0, 0]]]),
        HandL: rotTrack([[0, [-8, 0, 0]], [0.72, [-8, 0, 0]]]),
        ShoulderR: rotTrack([[0, [0, 0, -3]], [0.72, [0, 0, -3]]]),
        UpperArmR: rotTrack([[0, [-64, 0, -10]], [0.18, [-18, 0, -10]], [0.36, [34, 0, -10]], [0.54, [-18, 0, -10]], [0.72, [-64, 0, -10]]]),
        ForearmR: rotTrack([[0, [-88, 0, 0]], [0.36, [-62, 0, 0]], [0.72, [-88, 0, 0]]]),
        HandR: rotTrack([[0, [-8, 0, 0]], [0.72, [-8, 0, 0]]]),
        ThighL: rotTrack([[0, [-58, 0, 2]], [0.18, [-6, 0, 2]], [0.36, [38, 0, 2]], [0.54, [-34, 0, 2]], [0.72, [-58, 0, 2]]]),
        ShinL: rotTrack([[0, [26, 0, 0]], [0.18, [14, 0, 0]], [0.36, [52, 0, 0]], [0.54, [96, 0, 0]], [0.72, [26, 0, 0]]]),
        FootL: rotTrack([[0, [18, 4, 0]], [0.18, [-8, 4, 0]], [0.36, [34, 4, 0]], [0.54, [10, 4, 0]], [0.72, [18, 4, 0]]]),
        ToeL: rotTrack([[0, [-14, 0, 0]], [0.18, [8, 0, 0]], [0.72, [-14, 0, 0]]]),
        ThighR: rotTrack([[0, [38, 0, -2]], [0.18, [-34, 0, -2]], [0.36, [-58, 0, -2]], [0.54, [-6, 0, -2]], [0.72, [38, 0, -2]]]),
        ShinR: rotTrack([[0, [52, 0, 0]], [0.18, [96, 0, 0]], [0.36, [26, 0, 0]], [0.54, [14, 0, 0]], [0.72, [52, 0, 0]]]),
        FootR: rotTrack([[0, [34, -4, 0]], [0.18, [10, -4, 0]], [0.36, [18, -4, 0]], [0.54, [-8, -4, 0]], [0.72, [34, -4, 0]]]),
        ToeR: rotTrack([[0, [8, 0, 0]], [0.36, [-14, 0, 0]], [0.72, [8, 0, 0]]]),
      },
    ),
  });

  // Left jab: chamber, snap out with hip/chest rotation, hold, recover.
  const punch = fightClip({
    name: 'punch', duration: 0.45, loop: false,
    events: [{ time: 0.2, name: 'strike', data: { limb: 'HandL' } }],
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.03, 0]], [0.1, [0, -0.04, -0.02]], [0.2, [0, -0.02, 0.09]], [0.28, [0, -0.02, 0.09]], [0.45, [0, -0.03, 0]]]) },
      guardTracks([0, 0.45], {
        Hips: [[0, GUARD.Hips], [0.1, [4, -4, 0]], [0.2, [5, -17, 0]], [0.28, [5, -17, 0]], [0.45, GUARD.Hips]],
        Chest: [[0, GUARD.Chest], [0.1, [7, -6, 0]], [0.2, [10, -27, 0]], [0.28, [10, -27, 0]], [0.45, GUARD.Chest]],
        Head: [[0, GUARD.Head], [0.2, [-8, 22, 0]], [0.45, GUARD.Head]],
        UpperArmL: [[0, GUARD.UpperArmL], [0.1, [-24, 0, 10]], [0.2, [-88, 0, 4]], [0.28, [-88, 0, 4]], [0.45, GUARD.UpperArmL]],
        ForearmL: [[0, GUARD.ForearmL], [0.1, [-86, 0, 0]], [0.2, [-4, 0, 0]], [0.28, [-4, 0, 0]], [0.45, GUARD.ForearmL]],
        HandL: [[0, GUARD.HandL], [0.2, [0, 0, 0]], [0.45, GUARD.HandL]],
        UpperArmR: [[0, GUARD.UpperArmR], [0.2, [-22, 0, -10]], [0.45, GUARD.UpperArmR]],
        ForearmR: [[0, GUARD.ForearmR], [0.2, [-112, 0, 0]], [0.45, GUARD.ForearmR]],
        ThighL: [[0, GUARD.ThighL], [0.2, [-20, 0, 4]], [0.45, GUARD.ThighL]],
        ShinL: [[0, GUARD.ShinL], [0.2, [26, 0, 0]], [0.45, GUARD.ShinL]],
        FootR: [[0, GUARD.FootR], [0.2, [22, -18, 0]], [0.45, GUARD.FootR]],
      }),
    ),
  });

  // Right front kick: chamber high, extend, rechamber, set down.
  const kick = fightClip({
    name: 'kick', duration: 0.6, loop: false,
    events: [{ time: 0.3, name: 'strike', data: { limb: 'FootR' } }],
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.03, 0]], [0.16, [0, -0.05, -0.03]], [0.3, [0, -0.01, 0.05]], [0.4, [0, -0.01, 0.05]], [0.6, [0, -0.03, 0]]]) },
      guardTracks([0, 0.6], {
        Hips: [[0, GUARD.Hips], [0.16, [2, -13, 0]], [0.3, [-2, -14, 0]], [0.4, [-2, -14, 0]], [0.6, GUARD.Hips]],
        Chest: [[0, GUARD.Chest], [0.16, [4, -16, 0]], [0.3, [-8, -18, 0]], [0.4, [-8, -18, 0]], [0.6, GUARD.Chest]],
        Head: [[0, GUARD.Head], [0.3, [2, 16, 0]], [0.6, GUARD.Head]],
        UpperArmL: [[0, GUARD.UpperArmL], [0.3, [-52, 0, 26]], [0.6, GUARD.UpperArmL]],
        ForearmL: [[0, GUARD.ForearmL], [0.3, [-40, 0, 0]], [0.6, GUARD.ForearmL]],
        UpperArmR: [[0, GUARD.UpperArmR], [0.3, [28, 0, -30]], [0.6, GUARD.UpperArmR]],
        ForearmR: [[0, GUARD.ForearmR], [0.3, [-24, 0, 0]], [0.6, GUARD.ForearmR]],
        ThighL: [[0, GUARD.ThighL], [0.16, [-18, 0, 4]], [0.3, [-8, 0, 4]], [0.6, GUARD.ThighL]],
        ShinL: [[0, GUARD.ShinL], [0.16, [26, 0, 0]], [0.3, [12, 0, 0]], [0.6, GUARD.ShinL]],
        FootL: [[0, GUARD.FootL], [0.3, [-4, 14, 0]], [0.6, GUARD.FootL]],
        ThighR: [[0, GUARD.ThighR], [0.16, [-74, 0, -4]], [0.3, [-84, 0, -4]], [0.4, [-84, 0, -4]], [0.48, [-70, 0, -4]], [0.6, GUARD.ThighR]],
        ShinR: [[0, GUARD.ShinR], [0.16, [92, 0, 0]], [0.3, [6, 0, 0]], [0.4, [6, 0, 0]], [0.48, [88, 0, 0]], [0.6, GUARD.ShinR]],
        FootR: [[0, GUARD.FootR], [0.16, [10, -4, 0]], [0.3, [38, -4, 0]], [0.4, [38, -4, 0]], [0.6, GUARD.FootR]],
        ToeR: [[0, [0, 0, 0]], [0.3, [24, 0, 0]], [0.6, [0, 0, 0]]],
      }),
    ),
  });

  // Snapped back, arms flail out, stagger, partial recovery to a slump.
  const hitstun = fightClip({
    name: 'hitstun', duration: 0.5, loop: false,
    events: [{ time: 0.08, name: 'hit' }],
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.03, 0]], [0.08, [0, -0.01, -0.1]], [0.22, [0, -0.06, -0.2]], [0.5, [0, -0.05, -0.14]]]) },
      guardTracks([0, 0.5], {
        Hips: [[0, GUARD.Hips], [0.08, [-4, -2, 3]], [0.22, [2, 2, 4]], [0.5, [6, -6, 2]]],
        Spine: [[0, GUARD.Spine], [0.08, [-10, 0, 0]], [0.5, [10, -4, 0]]],
        Chest: [[0, GUARD.Chest], [0.08, [-18, 4, 6]], [0.22, [-8, 6, 8]], [0.5, [14, -8, 3]]],
        Head: [[0, GUARD.Head], [0.08, [-28, 4, 8]], [0.22, [-16, 6, 10]], [0.5, [2, 8, 4]]],
        UpperArmL: [[0, GUARD.UpperArmL], [0.08, [18, 0, 52]], [0.22, [6, 0, 44]], [0.5, [-24, 0, 22]]],
        ForearmL: [[0, GUARD.ForearmL], [0.08, [-18, 0, 0]], [0.5, [-52, 0, 0]]],
        UpperArmR: [[0, GUARD.UpperArmR], [0.08, [22, 0, -54]], [0.22, [10, 0, -46]], [0.5, [-20, 0, -24]]],
        ForearmR: [[0, GUARD.ForearmR], [0.08, [-14, 0, 0]], [0.5, [-56, 0, 0]]],
        ThighL: [[0, GUARD.ThighL], [0.08, [-4, 0, 6]], [0.22, [-20, 0, 6]], [0.5, [-16, 0, 5]]],
        ShinL: [[0, GUARD.ShinL], [0.22, [30, 0, 0]], [0.5, [24, 0, 0]]],
        ThighR: [[0, GUARD.ThighR], [0.08, [8, 0, -6]], [0.22, [-14, 0, -6]], [0.5, [-12, 0, -5]]],
        ShinR: [[0, GUARD.ShinR], [0.22, [26, 0, 0]], [0.5, [20, 0, 0]]],
      }),
    ),
  });

  // Explosive forward dash: deep lean, arms swept back, legs split,
  // 1.6m of Root travel eased out. Ends in a low lunge, displaced.
  const dash = fightClip({
    name: 'dash', duration: 0.35, loop: false,
    events: [{ time: 0, name: 'dash' }],
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.03, 0]], [0.07, [0, -0.09, 0.1]], [0.18, [0, -0.04, 0.95]], [0.28, [0, -0.06, 1.45]], [0.35, [0, -0.05, 1.6]]]) },
      guardTracks([0, 0.35], {
        Hips: [[0, GUARD.Hips], [0.07, [10, -6, 0]], [0.18, [14, -14, 0]], [0.35, [8, -12, 0]]],
        Spine: [[0, GUARD.Spine], [0.18, [16, -8, 0]], [0.35, [10, -8, 0]]],
        Chest: [[0, GUARD.Chest], [0.07, [18, -10, 0]], [0.18, [30, -16, 0]], [0.35, [16, -14, 0]]],
        Head: [[0, GUARD.Head], [0.18, [-22, 12, 0]], [0.35, [-12, 12, 0]]],
        UpperArmL: [[0, GUARD.UpperArmL], [0.18, [42, 0, 18]], [0.35, [-30, 0, 16]]],
        ForearmL: [[0, GUARD.ForearmL], [0.18, [-16, 0, 0]], [0.35, [-64, 0, 0]]],
        UpperArmR: [[0, GUARD.UpperArmR], [0.18, [46, 0, -18]], [0.35, [-26, 0, -16]]],
        ForearmR: [[0, GUARD.ForearmR], [0.18, [-12, 0, 0]], [0.35, [-68, 0, 0]]],
        ThighL: [[0, GUARD.ThighL], [0.07, [-24, 0, 4]], [0.18, [-46, 0, 4]], [0.35, [-24, 0, 4]]],
        ShinL: [[0, GUARD.ShinL], [0.18, [34, 0, 0]], [0.35, [30, 0, 0]]],
        FootL: [[0, GUARD.FootL], [0.18, [16, 8, 0]], [0.35, [-8, 8, 0]]],
        ThighR: [[0, GUARD.ThighR], [0.07, [-16, 0, -4]], [0.18, [40, 0, -4]], [0.35, [12, 0, -4]]],
        ShinR: [[0, GUARD.ShinR], [0.18, [18, 0, 0]], [0.35, [14, 0, 0]]],
        FootR: [[0, GUARD.FootR], [0.18, [36, -8, 0]], [0.35, [10, -8, 0]]],
      }),
    ),
  });

  const block = fightClip({
    name: 'block', duration: 0.5, loop: false,
    tracks: mergeTracks(
      { Root: posTrack([[0, [0, -0.03, 0]], [0.12, [0, -0.06, -0.04]], [0.5, [0, -0.03, 0]]]) },
      guardTracks([0, 0.5], {
        Chest: [[0, GUARD.Chest], [0.12, [14, -6, 0]], [0.5, GUARD.Chest]],
        UpperArmL: [[0, GUARD.UpperArmL], [0.12, [-52, 0, 16]], [0.5, GUARD.UpperArmL]],
        ForearmL: [[0, GUARD.ForearmL], [0.12, [-128, 0, 0]], [0.5, GUARD.ForearmL]],
        UpperArmR: [[0, GUARD.UpperArmR], [0.12, [-52, 0, -16]], [0.5, GUARD.UpperArmR]],
        ForearmR: [[0, GUARD.ForearmR], [0.12, [-128, 0, 0]], [0.5, GUARD.ForearmR]],
      }),
    ),
  });

  return { idle, run, punch, kick, hitstun, hit: hitstun, block, dash };
}
