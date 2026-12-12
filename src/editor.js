// Four.js — SceneEditor: in-engine DOM overlay for building and tweaking a
// live scene in this general creative 3D engine. Add primitives/lights,
// entity list + click picking, transform fields, drag gizmo
// (Move/Rotate/Scale), material / lighting / post-processing sliders,
// particle + audio hooks, animation preview (one panel among many), and
// Export Code / Export .glb / Capture PNG. Zero dependencies; DOM is built here and
// every class is prefixed `four-editor-` so nothing leaks into host pages.
//
//   import { SceneEditor } from './editor.js';
//   const editor = new SceneEditor(engine);   // F1 or ~ toggles
//   editor.toggle(); editor.select(entity); editor.dispose();
//
// GLB export uses, in order: opts.exportGLB, engine.exportGLB,
// window.FOUR.exportGLB, then a lazy import of './gltf.js' (exportGLB).
// Animation preview reads entity.userData.animator, else engine.animators
// (Array / Map / Set / object). Animators registered on engine.animators are
// assumed to be ticked by the engine; a lone userData animator is ticked by
// the editor while preview is playing.

import { quat, m4, clamp, num } from './math.js';

const CSS = `
.four-editor-root{position:fixed;top:14px;right:14px;width:302px;max-width:calc(100vw - 28px);
 max-height:calc(100vh - 28px);overflow-y:auto;overscroll-behavior:contain;z-index:60;
 background:linear-gradient(165deg,rgba(13,20,32,.92),rgba(5,8,14,.94));
 border:1px solid rgba(56,224,255,.28);border-radius:14px;color:#eaf6ff;
 font:12px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
 box-shadow:0 18px 50px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.06);
 backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);padding:12px 12px 10px;
 scrollbar-width:thin;scrollbar-color:rgba(56,224,255,.35) transparent}
.four-editor-root *{box-sizing:border-box}
.four-editor-head{display:flex;align-items:center;gap:8px;margin-bottom:2px}
.four-editor-title{font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
 letter-spacing:.18em;color:#38e0ff;flex:1}
.four-editor-title span{color:rgba(234,246,255,.55);font-weight:400}
.four-editor-count{font:10px ui-monospace,monospace;color:rgba(234,246,255,.55)}
.four-editor-x{background:none;border:1px solid rgba(234,246,255,.18);color:#eaf6ff;
 width:22px;height:22px;border-radius:6px;cursor:pointer;font-size:13px;line-height:1;padding:0}
.four-editor-x:hover{border-color:#38e0ff;color:#38e0ff}
.four-editor-sec{margin-top:11px}
.four-editor-label{font:600 9.5px/1 ui-monospace,monospace;letter-spacing:.2em;
 color:rgba(234,246,255,.5);text-transform:uppercase;margin-bottom:6px;
 display:flex;justify-content:space-between;align-items:baseline}
.four-editor-label output{color:#7dffb0;letter-spacing:0;font-size:10.5px}
.four-editor-list{max-height:168px;overflow-y:auto;border:1px solid rgba(234,246,255,.1);
 border-radius:9px;background:rgba(0,0,0,.28);scrollbar-width:thin}
.four-editor-item{display:flex;gap:7px;align-items:center;width:100%;text-align:left;
 background:none;border:0;border-bottom:1px solid rgba(234,246,255,.05);color:#eaf6ff;
 padding:5px 9px;cursor:pointer;font:11.5px ui-sans-serif,system-ui,sans-serif}
.four-editor-item:last-child{border-bottom:0}
.four-editor-item:hover{background:rgba(56,224,255,.08)}
.four-editor-item.four-editor-sel{background:rgba(56,224,255,.16);box-shadow:inset 2px 0 0 #38e0ff}
.four-editor-tag{font:600 8.5px ui-monospace,monospace;letter-spacing:.08em;color:#06121a;
 background:rgba(56,224,255,.75);border-radius:3px;padding:1px 4px;flex:none}
.four-editor-tag.four-editor-light{background:rgba(255,209,102,.85)}
.four-editor-tag.four-editor-empty{background:rgba(234,246,255,.35)}
.four-editor-name{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.four-editor-hidden-eye{opacity:.4;font-size:10px}
.four-editor-empty-msg{padding:10px;color:rgba(234,246,255,.5);font-size:11px}
.four-editor-col-head{display:flex;gap:6px;align-items:center;width:100%;
 background:rgba(56,224,255,.07);border:0;border-bottom:1px solid rgba(234,246,255,.08);
 color:#eaf6ff;padding:5px 9px;font:600 11px ui-monospace,monospace;letter-spacing:.04em}
.four-editor-col-toggle{flex:1;text-align:left;background:none;border:0;color:inherit;
 cursor:pointer;padding:0;font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.four-editor-col-count{color:rgba(234,246,255,.5);font-weight:400}
.four-editor-col-eye{background:none;border:1px solid rgba(234,246,255,.18);color:#eaf6ff;
 border-radius:5px;cursor:pointer;font:10px ui-monospace,monospace;padding:1px 6px;flex:none}
.four-editor-col-eye:hover{border-color:#38e0ff;color:#38e0ff}
.four-editor-col-eye.four-editor-off{opacity:.45}
.four-editor-item.four-editor-in-col{padding-left:22px}
.four-editor-constraint{display:flex;gap:7px;align-items:center;padding:4px 2px;
 border-bottom:1px solid rgba(234,246,255,.05);font-size:11px}
.four-editor-constraint:last-child{border-bottom:0}
.four-editor-constraint .four-editor-name{color:rgba(234,246,255,.85)}
.four-editor-row{display:flex;gap:6px;align-items:center}
.four-editor-btn{flex:1;background:rgba(56,224,255,.07);border:1px solid rgba(56,224,255,.25);
 color:#eaf6ff;border-radius:8px;padding:6px 4px;cursor:pointer;
 font:600 11px ui-sans-serif,system-ui,sans-serif;transition:background .12s,border-color .12s}
.four-editor-btn:hover{background:rgba(56,224,255,.16)}
.four-editor-btn.four-editor-on{background:#38e0ff;color:#06121a;border-color:#38e0ff}
.four-editor-btn:disabled{opacity:.45;cursor:wait}
.four-editor-btn.four-editor-primary{background:rgba(125,255,176,.12);border-color:rgba(125,255,176,.4)}
.four-editor-btn.four-editor-primary:hover{background:rgba(125,255,176,.22)}
.four-editor-vec{display:grid;grid-template-columns:52px 1fr 1fr 1fr;gap:5px;align-items:center;margin-bottom:5px}
.four-editor-vec>span{font:10px ui-monospace,monospace;color:rgba(234,246,255,.55);letter-spacing:.06em}
.four-editor-num{width:100%;min-width:0;background:rgba(0,0,0,.35);color:#eaf6ff;
 border:1px solid rgba(234,246,255,.14);border-radius:6px;padding:4px 5px;
 font:11px ui-monospace,monospace;outline:none}
.four-editor-num:focus{border-color:#38e0ff}
.four-editor-slider{display:grid;grid-template-columns:86px 1fr 44px;gap:7px;align-items:center;margin-bottom:5px}
.four-editor-slider>span{font-size:11px;color:rgba(234,246,255,.75)}
.four-editor-slider output{font:10.5px ui-monospace,monospace;color:#7dffb0;text-align:right}
.four-editor-slider input[type=range]{width:100%;accent-color:#38e0ff;height:18px;cursor:pointer}
.four-editor-colors{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}
.four-editor-color{display:flex;align-items:center;gap:7px;font-size:11px;color:rgba(234,246,255,.75)}
.four-editor-color input[type=color]{width:34px;height:22px;border:1px solid rgba(234,246,255,.2);
 border-radius:6px;background:none;padding:1px;cursor:pointer}
.four-editor-note{font-size:10px;color:rgba(255,209,102,.8);margin-top:3px}
.four-editor-clips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.four-editor-clips .four-editor-btn{flex:0 1 auto;padding:5px 9px}
.four-editor-code{width:100%;height:128px;margin-top:7px;background:rgba(0,0,0,.45);color:#b8f4ff;
 border:1px solid rgba(56,224,255,.25);border-radius:9px;padding:8px;resize:vertical;
 font:10.5px/1.5 ui-monospace,monospace;outline:none}
.four-editor-status{min-height:15px;margin-top:6px;font-size:10.5px;color:#7dffb0}
.four-editor-status.four-editor-err{color:#ff8fa3}
.four-editor-select{flex:1.4;min-width:0;background:rgba(0,0,0,.35);color:#eaf6ff;
 border:1px solid rgba(234,246,255,.16);border-radius:8px;padding:6px;font:11.5px ui-sans-serif,system-ui,sans-serif;outline:none}
.four-editor-select:focus{border-color:#38e0ff}
.four-editor-toggles{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}
.four-editor-toggle{display:flex;align-items:center;gap:5px;font-size:11px;cursor:pointer;
 border:1px solid rgba(234,246,255,.14);border-radius:999px;padding:3px 9px 3px 6px;color:rgba(234,246,255,.8)}
.four-editor-toggle input{accent-color:#38e0ff;cursor:pointer}
.four-editor-hint{margin-top:8px;padding-top:8px;border-top:1px solid rgba(234,246,255,.08);
 font:10px/1.6 ui-monospace,monospace;color:rgba(234,246,255,.45)}
.four-editor-pill{position:fixed;top:14px;right:14px;z-index:60;cursor:pointer;
 background:rgba(5,8,14,.82);border:1px solid rgba(56,224,255,.4);color:#38e0ff;
 border-radius:999px;padding:6px 12px;font:600 10px ui-monospace,monospace;letter-spacing:.16em;
 backdrop-filter:blur(8px)}
.four-editor-pill:hover{background:rgba(56,224,255,.18)}
.four-editor-ring{position:fixed;left:0;top:0;z-index:55;width:46px;height:46px;margin:-23px 0 0 -23px;will-change:transform;
 border:1.5px solid rgba(56,224,255,.9);border-radius:50%;pointer-events:none;
 box-shadow:0 0 0 1px rgba(0,0,0,.35),0 0 18px rgba(56,224,255,.35)}
.four-editor-ring::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;
 margin:-2.5px;border-radius:50%;background:#38e0ff}
.four-editor-ring span{position:absolute;left:50%;top:-19px;transform:translateX(-50%);
 font:600 9.5px ui-monospace,monospace;letter-spacing:.08em;color:#38e0ff;white-space:nowrap;
 text-shadow:0 1px 6px #000}
@media (max-width:560px){.four-editor-root{width:min(302px,calc(100vw - 20px));top:10px;right:10px}}
`;

// Longest names first so the name-regex fallback in _geoName matches
// TorusKnot before Torus, RoundedBox before Box, etc.
const GEO_NAMES = ['TorusKnot', 'RoundedBox', 'Icosphere', 'Cylinder', 'Capsule', 'Sphere', 'Torus', 'Plane', 'Lathe', 'Tube', 'Cone', 'Cube', 'Box'];
const fmt = (n, d = 3) => {
  const v = num(n);
  // Scaling a huge finite value (1e308) by 10**d overflows to Infinity,
  // which must never leak into exported code or UI readouts.
  if (Math.abs(v) >= 1e15) return String(v);
  return String(Math.round(v * 10 ** d) / 10 ** d);
};
// Hostile scene data (strings where arrays belong, NaN, huge values) must
// never throw or leak non-finite numbers into exported code. arrN always
// emits exactly n components (defaults fill gaps), so exported position /
// rotation / scale / color literals are well-formed even for raw entities
// that bypassed scene sanitization.
const arrN = (v, defaults, d = 4) => `[${defaults.map((def, i) =>
  fmt(num(Array.isArray(v) ? v[i] : undefined, def), d)).join(', ')}]`;
// JSON.stringify alone is not enough for code pasted into an HTML
// <script> block: a name containing "</script>" would break out of it,
// and literal U+2028/U+2029 are line terminators. Escape all three.
const safeName = (v) => JSON.stringify(String(v ?? 'Entity') || 'Entity')
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
const setDisplay = (node, display) => { if (node && node.style.display !== display) node.style.display = display; };
const rgbToHex = (c) => '#' + [0, 1, 2].map((i) =>
  Math.round(clamp(num(c?.[i], 0), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const hexToRgb = (hex) => {
  const s = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(s)) return [1, 1, 1];
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
};
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export class SceneEditor {
  constructor(engine, opts = {}) {
    this.engine = engine || null;
    this.opts = opts && typeof opts === 'object' ? opts : {};
    opts = this.opts;
    this.selected = null;
    this.mode = ['move', 'rotate', 'scale'].includes(opts.mode) ? opts.mode : 'move';
    this.visible = opts.visible !== false;
    this.el = null;
    this._disposed = false;
    this._drag = null;
    this._downAt = null;
    this._listSig = '';
    this._collapsedCollections = new Set();
    this._constraintSig = '';
    this._animPlaying = false;
    this._animSuspended = null; // { animator, entity } unregistered while paused
    this._animator = null;
    this._animEntity = null;
    this._animRegistered = false;
    this._lastT = 0;
    this._lastSync = 0;
    this._raf = 0;
    this._vp = new Float32Array(16);
    // Scratch reused by the per-frame ring projection and pick(): the hot
    // path must not allocate fresh vectors/objects every frame.
    this._scratchPos = [0, 0, 0];
    this._scratchProj = { x: 0, y: 0, nx: 0, ny: 0 };
    this._scratchCtx = { m: this._vp, rect: null };
    this._selectedInScene = false;
    if (typeof document === 'undefined') return; // headless: API stays safe
    this._build();
    this._bind();
    this.refresh(true);
    const first = this._entities().find((e) => e.mesh) || this._entities()[0];
    if (first && opts.selectFirst !== false) this.select(first);
    this._applyVisibility();
    this._loop = (t) => {
      if (this._disposed) return;
      this._raf = requestAnimationFrame(this._loop);
      const dt = this._lastT ? Math.min(0.05, (t - this._lastT) / 1000) : 0;
      this._lastT = t;
      this._tick(dt, t);
    };
    this._raf = requestAnimationFrame(this._loop);
  }

  // ---------- public API ----------
  toggle() { this.visible ? this.hide() : this.show(); return this; }
  show() { this.visible = true; this._applyVisibility(); this.refresh(true); return this; }
  hide() { this.visible = false; this._applyVisibility(); return this; }
  setMode(mode) {
    if (['move', 'rotate', 'scale'].includes(mode)) {
      this.mode = mode;
      for (const [m, b] of Object.entries(this._modeBtns || {})) {
        b.classList.toggle('four-editor-on', m === mode);
        b.setAttribute('aria-pressed', String(m === mode));
      }
    }
    return this;
  }
  select(entityOrId) {
    const list = this._entities();
    const e = entityOrId == null ? null
      : typeof entityOrId === 'object' ? (list.includes(entityOrId) ? entityOrId : entityOrId)
      : list.find((x) => x.id === entityOrId || x.name === entityOrId) || null;
    this.selected = e || null;
    // A host may select an entity before adding it to the scene; only a
    // selection that WAS in the scene gets cleared when it leaves it.
    this._selectedInScene = !!e && list.includes(e);
    this._listSig = '';
    this.refresh(true);
    try { this.opts.onSelect?.(this.selected, this); } catch { /* host callback */ }
    return this.selected;
  }
  refresh(force = false) {
    if (!this.el || this._disposed) return this;
    if (this.selected && this._selectedInScene && !this._entities().includes(this.selected)) {
      this.selected = null;
      this._selectedInScene = false;
    }
    this._syncList(force);
    this._syncInspector(force);
    this._syncLighting();
    this._syncPost();
    return this;
  }
  dispose() {
    this._restoreAnim();
    this._disposed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._unbind?.();
    this.el?.remove();
    this._pill?.remove();
    this._ring?.remove();
    this.el = this._pill = this._ring = null;
  }

  // ---------- scene access (all defensive: empty / no-GL scenes are fine) ----------
  _entities() {
    try {
      const map = this.engine?.scene?.entities;
      if (!map) return [];
      const values = map instanceof Map ? [...map.values()] : Object.values(map);
      return values.filter((e) => e && typeof e === 'object');
    } catch { return []; }
  }
  _worldPos(e, evaluate = false) {
    return this._worldPosInto(e, [0, 0, 0], evaluate);
  }
  _worldPosInto(e, out, evaluate = false) {
    // Evaluating the whole scene per entity made pick() O(n^2); callers
    // that need fresh matrices evaluate once, then read cached worlds.
    if (evaluate) { try { this.engine?.scene?.evaluate?.(); } catch { /* stale matrices ok */ } }
    const w = e?.world;
    if (w && Number.isFinite(w[12]) && Number.isFinite(w[13]) && Number.isFinite(w[14])) {
      out[0] = w[12]; out[1] = w[13]; out[2] = w[14];
      return out;
    }
    const p = Array.isArray(e?.position) ? e.position : null;
    out[0] = num(p?.[0]); out[1] = num(p?.[1]); out[2] = num(p?.[2]);
    return out;
  }
  /** One projection context (VP matrix + canvas rect) reused for a batch. */
  _projectCtx(out = null) {
    const cam = this.engine?.camera;
    const canvas = this.engine?.canvas;
    if (!cam?.view || !cam?.proj || !canvas?.getBoundingClientRect) return null;
    try { this.engine.updateCamera?.(); } catch { /* use last matrices */ }
    m4.mul(this._vp, cam.proj, cam.view);
    const ctx = out || { m: this._vp, rect: null };
    ctx.m = this._vp;
    ctx.rect = canvas.getBoundingClientRect();
    return ctx;
  }
  _project(pos, ctx = this._projectCtx()) {
    return this._projectInto(pos, ctx, { x: 0, y: 0, nx: 0, ny: 0 });
  }
  _projectInto(pos, ctx, out) {
    if (!ctx?.rect || !Array.isArray(pos)) return null;
    const { m, rect: r } = ctx, [x, y, z] = pos;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (!Number.isFinite(w) || w <= 1e-6) return null; // behind camera
    const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    const ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
    out.x = r.left + ((nx + 1) / 2) * r.width;
    out.y = r.top + ((1 - ny) / 2) * r.height;
    out.nx = nx; out.ny = ny;
    return out;
  }
  /** Nearest entity to a client-space point, by projected screen distance. */
  pick(clientX, clientY, maxPx = 90) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const ctx = this._projectCtx();
    if (!ctx) return null;
    try { this.engine?.scene?.evaluate?.(); } catch { /* stale matrices ok */ }
    let best = null, bestD = num(maxPx, 90, 0, 1e6);
    for (const e of this._entities()) {
      if (e.visible === false) continue;
      const p = this._projectInto(this._worldPosInto(e, this._scratchPos), ctx, this._scratchProj);
      if (!p) continue;
      const d = Math.hypot(p.x - clientX, p.y - clientY);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  // ---------- scene building / fx ----------
  _spawnPos() {
    const t = this.engine?.camera?.target;
    const tx = num(Array.isArray(t) ? t[0] : t?.x);
    const ty = num(Array.isArray(t) ? t[1] : t?.y, 1);
    const tz = num(Array.isArray(t) ? t[2] : t?.z);
    const n = this._entities().length;
    return [tx + ((n % 5) - 2) * 0.6, Math.max(0.6, ty), tz + ((n % 3) - 1) * 0.6];
  }
  /** Add a primitive at the camera target and select it. Returns the entity. */
  addPrimitive(geoName = 'Cube') {
    if (!GEO_NAMES.includes(geoName)) geoName = 'Cube';
    if (typeof this.engine?.spawn !== 'function') {
      this._setStatus?.('engine.spawn unavailable.', true);
      return null;
    }
    const palette = [[0.2, 0.75, 0.95], [0.95, 0.45, 0.2], [0.45, 0.9, 0.4], [0.8, 0.4, 0.95], [0.95, 0.8, 0.25]];
    const color = palette[this._entities().length % palette.length];
    let e = null;
    try {
      e = this.engine.spawn({
        geoName,
        position: this._spawnPos(),
        scale: geoName === 'Plane' ? [6, 1, 6] : [1.4, 1.4, 1.4],
        material: { color, metallic: 0.15, roughness: 0.35 },
        userData: { geoName },
      });
    } catch (err) { this._setStatus?.(`Add failed: ${err?.message || err}`, true); return null; }
    if (e) { e.userData = { ...e.userData, geoName }; this.select(e); this._setStatus?.(`Added ${e.name}.`); }
    return e || null;
  }
  /** Add a light at the camera target and select it. Returns the entity. */
  addLight(type = 'point') {
    if (!['point', 'spot', 'sun', 'ambient', 'hemisphere'].includes(type)) type = 'point';
    if (typeof this.engine?.addLight !== 'function') {
      this._setStatus?.('engine.addLight unavailable.', true);
      return null;
    }
    let e = null;
    try {
      e = this.engine.addLight(type, {
        position: this._spawnPos().map((v, i) => (i === 1 ? v + 2.5 : v)),
        color: [1, 0.9, 0.75],
        intensity: type === 'sun' ? 2.4 : type === 'ambient' || type === 'hemisphere' ? 0.4 : 24,
        range: 20,
      });
    } catch (err) { this._setStatus?.(`Add failed: ${err?.message || err}`, true); return null; }
    if (e) { this.select(e); this._setStatus?.(`Added ${e.name}.`); }
    return e || null;
  }
  duplicateSelected() {
    const e = this.selected;
    if (!e || !this.engine) return null;
    const vec = (v, defaults) => defaults.map((def, i) => num(Array.isArray(v) ? v[i] : undefined, def));
    const pos = vec(e.position, [0, 0, 0]);
    pos[0] += 1.2;
    let copy = null;
    const copyName = typeof this.engine.scene?.uniqueName === 'function'
      ? this.engine.scene.uniqueName(`${e.name || 'Entity'} copy`) : undefined;
    try {
      if (e.light && typeof this.engine.addLight === 'function') {
        const type = ['point', 'spot', 'sun', 'ambient', 'hemisphere'].includes(e.light.type)
          ? e.light.type : 'point';
        copy = this.engine.addLight(type, {
          name: copyName,
          color: vec(e.light.color, [1, 1, 1]),
          intensity: num(e.light.intensity, 1),
          range: num(e.light.range, 20),
          direction: vec(e.light.direction, [0, 1, 0]),
          castShadow: e.light.castShadow,
          position: pos,
        });
      } else if (e.mesh && typeof this.engine.spawn === 'function') {
        const m = e.mesh.material || {};
        copy = this.engine.spawn({
          name: copyName,
          geo: e.mesh.geo,
          position: pos,
          rotation: vec(e.rotation, [0, 0, 0, 1]),
          scale: vec(e.scale, [1, 1, 1]),
          visible: e.visible !== false,
          material: {
            color: vec(m.color, [0.8, 0.8, 0.8]),
            metallic: num(m.metallic, 0, 0, 1),
            roughness: num(m.roughness, 0.55, 0, 1),
            emissive: vec(m.emissive, [0, 0, 0]),
            emissiveIntensity: num(m.emissiveIntensity, 1, 0, 1e6),
            opacity: num(m.opacity, 1, 0, 1),
            // Extended/principled look must survive duplication too.
            // tex/normalMap deliberately excluded: sharing them would let
            // disposing the copy dispose the original's textures.
            flat: !!m.flat, unlit: !!m.unlit,
            side: typeof m.side === 'string' ? m.side : undefined,
            specular: num(m.specular, 0.5), ior: num(m.ior, 1.5),
            transmission: num(m.transmission, 0), clearcoat: num(m.clearcoat, 0),
            clearcoatRoughness: num(m.clearcoatRoughness, 0.03),
            sheen: num(m.sheen, 0), sheenRoughness: num(m.sheenRoughness, 0.5),
            sheenColor: vec(m.sheenColor, [1, 1, 1]),
            subsurface: num(m.subsurface, 0),
            subsurfaceColor: vec(m.subsurfaceColor, [1, 0.35, 0.2]),
            subsurfaceRadius: num(m.subsurfaceRadius, 1),
            anisotropy: num(m.anisotropy, 0),
            procedural: m.procedural && typeof m.procedural === 'object'
              ? { ...m.procedural } : undefined,
            // Last: opacity/transmission assignment recomputes transparent,
            // so the explicit flag must be applied after both.
            transparent: !!m.transparent,
          },
          userData: { geoName: e.userData?.geoName },
        });
      }
    } catch (err) { this._setStatus?.(`Duplicate failed: ${err?.message || err}`, true); return null; }
    if (copy) {
      // addLight has no visible opt and neither path carries collection
      // membership; restore both (collection add may hide the copy when
      // the collection is hidden, so visibility is restored after it).
      try {
        if (typeof e.collection === 'string' && e.collection) {
          if (typeof this.engine.scene?.createCollection === 'function') {
            this.engine.scene.createCollection(e.collection).add(copy);
          } else copy.collection = e.collection;
        }
      } catch { /* exotic scene object: copy still exists */ }
      copy.visible = e.visible !== false;
    }
    if (copy) { this.select(copy); this._setStatus?.(`Duplicated as ${copy.name}.`); }
    return copy;
  }
  deleteSelected() {
    const e = this.selected;
    if (!e) return false;
    let ok;
    try {
      ok = typeof this.engine?.remove === 'function'
        ? this.engine.remove(e)
        : this.engine?.scene?.remove?.(e);
    } catch (err) { this._setStatus?.(`Delete failed: ${err?.message || err}`, true); return false; }
    if (ok !== false) {
      this.selected = null;
      this._selectedInScene = false;
      this._setStatus?.(`Deleted ${e.name || 'entity'}.`);
      this.refresh(true);
    }
    return ok !== false;
  }
  /** Particle burst at the selected entity (or camera target). */
  burst(opts = {}) {
    if (!opts || typeof opts !== 'object' || Array.isArray(opts)) opts = {};
    const t = this.engine?.camera?.target;
    const pos = this.selected ? this._worldPos(this.selected, true)
      : [num(Array.isArray(t) ? t[0] : t?.x), num(Array.isArray(t) ? t[1] : t?.y, 1),
         num(Array.isArray(t) ? t[2] : t?.z)];
    const m = this.selected?.mesh?.material;
    const emissive = Array.isArray(m?.emissive) ? m.emissive : null;
    const raw = emissive?.some((c) => num(c) > 0.05) ? emissive
      : Array.isArray(m?.color) ? m.color : [0.2, 0.9, 1];
    const base = [num(raw[0], 0.2), num(raw[1], 0.9), num(raw[2], 1)];
    try {
      if (typeof this.engine?.burst === 'function') {
        this.engine.burst(pos, { count: 90, speed: 5, color: [...base, 1], ...opts });
      } else if (typeof this.engine?.particles?.burst === 'function') {
        this.engine.particles.burst(pos, { count: 90, speed: 5, color: [...base, 1], ...opts });
      } else { this._setStatus?.('Particles unavailable.', true); return false; }
      this._setStatus?.('Particle burst ✦');
      return true;
    } catch { this._setStatus?.('Particle burst failed.', true); return false; }
  }
  _toggleMusic() {
    const audio = this.engine?.audio;
    if (!audio) { this._setStatus('Audio unavailable.', true); return; }
    try {
      if (audio.theme) {
        audio.stopMusic();
        this._musicBtn.textContent = '▶ Music';
        this._setStatus('Music stopped.');
      } else {
        audio.music('synthwave');
        this._musicBtn.textContent = '⏸ Music';
        this._setStatus('Music playing (synthwave).');
      }
    } catch { this._setStatus('Audio unavailable.', true); }
  }
  _syncPost() {
    if (!this._postSliders) return;
    const preset = this.engine?.preset || {};
    for (const [key, s] of Object.entries(this._postSliders)) {
      const v = num(preset[key], key === 'grain' ? 0.004 : key === 'vignette' ? 0.26 : 1);
      if (document.activeElement !== s.input) s.input.value = String(v);
      setText(s.out, fmt(v, key === 'grain' ? 3 : 2));
    }
    for (const [key, box] of Object.entries(this._postToggles || {})) {
      box.checked = this.engine?.[key] !== false;
    }
  }
  /** PNG data URL of the current frame, or null when capture is impossible. */
  capture() {
    try {
      const url = typeof this.engine?.capture === 'function'
        ? this.engine.capture()
        : this.engine?.canvas?.toDataURL?.('image/png');
      return typeof url === 'string' && url.startsWith('data:image/') ? url : null;
    } catch { return null; }
  }
  _captureUI() {
    const url = this.capture();
    if (!url) { this._setStatus('Capture unavailable (no WebGL frame).', true); return; }
    const a = el('a');
    a.href = url;
    a.download = this.opts.captureFilename || 'four-scene.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    this._setStatus(`Downloaded ${a.download}.`);
  }

  // ---------- DOM ----------
  _build() {
    // document.body is null when constructed from a <head> script.
    const host = this.opts.host?.appendChild ? this.opts.host
      : document.body || document.documentElement;
    const root = el('div', 'four-editor-root');
    root.setAttribute('role', 'complementary');
    root.setAttribute('aria-label', 'Four.js scene editor');
    const style = el('style');
    style.textContent = CSS;
    root.appendChild(style);

    const head = el('div', 'four-editor-head');
    const title = el('div', 'four-editor-title', 'FOUR.JS ');
    title.appendChild(el('span', null, '// SCENE EDITOR'));
    this._count = el('span', 'four-editor-count', '0 entities');
    const close = el('button', 'four-editor-x', '×');
    close.title = 'Hide editor (F1 or ~)';
    close.addEventListener('click', () => this.hide());
    head.append(title, this._count, close);
    root.appendChild(head);

    // Entity list
    const listSec = this._section(root, 'Entities');
    this._list = el('div', 'four-editor-list');
    listSec.appendChild(this._list);

    // Scene building: add primitives / lights, duplicate, delete.
    const createSec = this._section(root, 'Create');
    const mkAddRow = (options, label, fn) => {
      const row = el('div', 'four-editor-row');
      row.style.marginBottom = '6px';
      const sel = el('select', 'four-editor-select');
      sel.setAttribute('aria-label', label);
      for (const o of options) {
        const opt = el('option', null, o);
        opt.value = o;
        sel.appendChild(opt);
      }
      const btn = el('button', 'four-editor-btn', `+ ${label}`);
      btn.addEventListener('click', () => fn(sel.value));
      row.append(sel, btn);
      createSec.appendChild(row);
      return sel;
    };
    mkAddRow(['Cube', 'RoundedBox', 'Sphere', 'Cylinder', 'Cone', 'Torus', 'TorusKnot', 'Capsule', 'Plane', 'Icosphere', 'Tube', 'Lathe'],
      'Primitive', (name) => this.addPrimitive(name));
    mkAddRow(['point', 'spot', 'sun', 'ambient', 'hemisphere'],
      'Light', (type) => this.addLight(type));
    const editRow = el('div', 'four-editor-row');
    const dupBtn = el('button', 'four-editor-btn', 'Duplicate');
    dupBtn.addEventListener('click', () => this.duplicateSelected());
    const delBtn = el('button', 'four-editor-btn', 'Delete');
    delBtn.addEventListener('click', () => this.deleteSelected());
    editRow.append(dupBtn, delBtn);
    createSec.appendChild(editRow);

    // Gizmo modes
    const gizSec = this._section(root, 'Gizmo — drag on canvas');
    const modes = el('div', 'four-editor-row');
    this._modeBtns = {};
    for (const [mode, label] of [['move', 'Move'], ['rotate', 'Rotate'], ['scale', 'Scale']]) {
      const b = el('button', 'four-editor-btn', label);
      b.addEventListener('click', () => this.setMode(mode));
      this._modeBtns[mode] = b;
      modes.appendChild(b);
    }
    gizSec.appendChild(modes);

    // Transform
    const trSec = this._section(root, 'Transform');
    this._selName = el('output', null, '—');
    trSec.querySelector('.four-editor-label').appendChild(this._selName);
    this._fields = {};
    for (const [key, label, step] of [['pos', 'Position', '0.1'], ['rot', 'Rotation°', '1'], ['scale', 'Scale', '0.05']]) {
      const row = el('div', 'four-editor-vec');
      row.appendChild(el('span', null, label));
      this._fields[key] = [0, 1, 2].map((axis) => {
        const input = el('input', 'four-editor-num');
        input.type = 'number';
        input.step = step;
        input.setAttribute('aria-label', `${label} ${'XYZ'[axis]}`);
        input.addEventListener('input', () => this._applyField(key));
        row.appendChild(input);
        return input;
      });
      trSec.appendChild(row);
    }
    this._transformSec = trSec;

    // Constraints on the selected entity (read-only display; authored
    // via scene.addConstraint). Hidden when the selection has none.
    this._constraintSec = this._section(root, 'Constraints');
    this._constraintList = el('div');
    this._constraintSec.appendChild(this._constraintList);
    this._constraintSec.style.display = 'none';

    // Material
    this._matSec = this._section(root, 'Material');
    const colors = el('div', 'four-editor-colors');
    this._colorInput = this._colorField(colors, 'Color');
    this._emissiveInput = this._colorField(colors, 'Emissive');
    this._matSec.appendChild(colors);
    this._matSliders = {
      metallic: this._slider(this._matSec, 'Metallic', 0, 1, 0.01),
      roughness: this._slider(this._matSec, 'Roughness', 0.02, 1, 0.01),
      emissiveIntensity: this._slider(this._matSec, 'Emissive ×', 0, 8, 0.05),
    };
    this._matNote = el('div', 'four-editor-note');
    this._matSec.appendChild(this._matNote);
    this._colorInput.addEventListener('input', () => this._applyMaterial());
    this._emissiveInput.addEventListener('input', () => this._applyMaterial());
    for (const s of Object.values(this._matSliders)) {
      s.input.addEventListener('input', () => this._applyMaterial());
    }

    // Animation preview
    this._animSec = this._section(root, 'Animation');
    const animRow = el('div', 'four-editor-row');
    this._animBtn = el('button', 'four-editor-btn four-editor-primary', '▶ Play');
    this._animBtn.addEventListener('click', () => this._toggleAnim());
    animRow.appendChild(this._animBtn);
    this._animSec.appendChild(animRow);
    this._clipRow = el('div', 'four-editor-clips');
    this._animSec.appendChild(this._clipRow);

    // Lighting
    const lightSec = this._section(root, 'Lighting');
    this._lightSliders = {
      sun: this._slider(lightSec, 'Sun intensity', 0, 6, 0.05),
      fog: this._slider(lightSec, 'Fog density', 0, 0.05, 0.0005),
    };
    if (typeof this.engine?.exposure === 'number') {
      this._lightSliders.exposure = this._slider(lightSec, 'Exposure', 0.2, 2.5, 0.01);
    }
    this._lightSliders.sun.input.addEventListener('input', (e) => this._applySun(parseFloat(e.target.value)));
    this._lightSliders.fog.input.addEventListener('input', (e) => {
      const scene = this.engine?.scene;
      if (scene) { scene.fog = scene.fog || {}; scene.fog.density = num(parseFloat(e.target.value), 0, 0, 1); }
      this._syncLighting();
    });
    this._lightSliders.exposure?.input.addEventListener('input', (e) => {
      if (this.engine) this.engine.exposure = num(parseFloat(e.target.value), 1, 0.05, 8);
      this._syncLighting();
    });

    // Post-processing (engine.preset + engine feature flags)
    const postSec = this._section(root, 'Post');
    this._postSliders = {
      bloomStrength: this._slider(postSec, 'Bloom', 0, 2.5, 0.01),
      vignette: this._slider(postSec, 'Vignette', 0, 0.8, 0.01),
      grain: this._slider(postSec, 'Film grain', 0, 0.03, 0.001),
    };
    for (const [key, s] of Object.entries(this._postSliders)) {
      s.input.addEventListener('input', () => {
        if (this.engine?.preset) {
          this.engine.preset[key] = num(parseFloat(s.input.value), 0,
            parseFloat(s.input.min), parseFloat(s.input.max));
        }
        this._syncPost();
      });
    }
    const toggles = el('div', 'four-editor-toggles');
    this._postToggles = {};
    for (const [key, label] of [['bloom', 'Bloom'], ['shadows', 'Shadows'], ['fxaa', 'FXAA'], ['volumetric', 'Volumetric']]) {
      const wrap = el('label', 'four-editor-toggle');
      const box = el('input');
      box.type = 'checkbox';
      box.addEventListener('change', () => {
        // setPost records an explicit override; a bare engine[key] write is
        // silently undone by adaptive-resolution pass cut-offs.
        if (typeof this.engine?.setPost === 'function') this.engine.setPost({ [key]: box.checked });
        else if (this.engine) this.engine[key] = box.checked;
      });
      wrap.append(box, el('span', null, label));
      toggles.appendChild(wrap);
      this._postToggles[key] = box;
    }
    postSec.appendChild(toggles);

    // Particles + audio hooks
    const fxSec = this._section(root, 'Particles & Audio');
    const fxRow = el('div', 'four-editor-row');
    const burstBtn = el('button', 'four-editor-btn', '✦ Burst');
    burstBtn.title = 'Particle burst at the selected entity';
    burstBtn.addEventListener('click', () => this.burst());
    const sfxBtn = el('button', 'four-editor-btn', '♪ SFX');
    sfxBtn.addEventListener('click', () => {
      try { this.engine?.audio?.sfx('pickup'); this._setStatus('Played SFX "pickup".'); }
      catch { this._setStatus('Audio unavailable.', true); }
    });
    this._musicBtn = el('button', 'four-editor-btn', '▶ Music');
    this._musicBtn.addEventListener('click', () => this._toggleMusic());
    fxRow.append(burstBtn, sfxBtn, this._musicBtn);
    fxSec.appendChild(fxRow);

    // Export
    const exSec = this._section(root, 'Export');
    const exRow = el('div', 'four-editor-row');
    const codeBtn = el('button', 'four-editor-btn four-editor-primary', 'Export Code');
    codeBtn.addEventListener('click', () => this._exportCodeUI());
    this._glbBtn = el('button', 'four-editor-btn', 'Export .glb');
    this._glbBtn.addEventListener('click', () => this._exportGLBUI());
    exRow.append(codeBtn, this._glbBtn);
    exSec.appendChild(exRow);
    const capRow = el('div', 'four-editor-row');
    capRow.style.marginTop = '6px';
    const capBtn = el('button', 'four-editor-btn', '📷 Capture PNG');
    capBtn.addEventListener('click', () => this._captureUI());
    capRow.appendChild(capBtn);
    exSec.appendChild(capRow);
    this._codeArea = el('textarea', 'four-editor-code');
    this._codeArea.readOnly = true;
    this._codeArea.spellcheck = false;
    this._codeArea.style.display = 'none';
    this._codeArea.setAttribute('aria-label', 'Exported Four.js code');
    exSec.appendChild(this._codeArea);
    this._status = el('div', 'four-editor-status');
    this._status.setAttribute('role', 'status');
    exSec.appendChild(this._status);

    root.appendChild(el('div', 'four-editor-hint',
      'F1 / ~ toggle · click entity to pick · drag selected to ' +
      'move/rotate/scale (Alt = depth, Shift = fine) · drag elsewhere to orbit'));
    host.appendChild(root);
    this.el = root;

    this._pill = el('button', 'four-editor-pill', 'EDITOR ~');
    this._pill.title = 'Show scene editor (F1 or ~)';
    this._pill.addEventListener('click', () => this.show());
    host.appendChild(this._pill);

    this._ring = el('div', 'four-editor-ring');
    this._ring.appendChild(el('span'));
    this._ring.style.display = 'none';
    host.appendChild(this._ring);
    this.setMode(this.mode);
  }
  _section(root, label) {
    const sec = el('div', 'four-editor-sec');
    sec.appendChild(el('div', 'four-editor-label', label));
    root.appendChild(sec);
    return sec;
  }
  _colorField(parent, label) {
    const wrap = el('label', 'four-editor-color');
    const input = el('input');
    input.type = 'color';
    input.value = '#ffffff';
    wrap.append(input, el('span', null, label));
    parent.appendChild(wrap);
    return input;
  }
  _slider(parent, label, min, max, step) {
    const row = el('div', 'four-editor-slider');
    const input = el('input');
    input.type = 'range';
    input.min = String(min); input.max = String(max); input.step = String(step);
    input.setAttribute('aria-label', label);
    const out = el('output', null, '—');
    row.append(el('span', null, label), input, out);
    parent.appendChild(row);
    return { input, out };
  }
  _applyVisibility() {
    if (this.el) this.el.style.display = this.visible ? '' : 'none';
    if (this._pill) this._pill.style.display = this.visible ? 'none' : '';
    if (this._ring && !this.visible) this._ring.style.display = 'none';
  }
  _setStatus(msg, isErr = false) {
    if (!this._status) return;
    this._status.textContent = msg || '';
    this._status.classList.toggle('four-editor-err', !!isErr);
  }

  // ---------- sync ----------
  /** Scene collections as [{name, visible, collection}], defensive. */
  _collections() {
    try {
      const cols = this.engine?.scene?.collections;
      if (!cols) return [];
      const values = cols instanceof Map ? [...cols.values()] : Object.values(cols);
      return values.filter((c) => c && typeof c.name === 'string')
        .map((c) => ({ name: c.name, visible: c.visible !== false, collection: c }));
    } catch { return []; }
  }
  _entityItem(e, inCollection = false) {
    const item = el('button', 'four-editor-item' +
      (e === this.selected ? ' four-editor-sel' : '') +
      (inCollection ? ' four-editor-in-col' : ''));
    const kind = e.light ? e.light.type : e.mesh ? 'mesh' : 'empty';
    item.appendChild(el('span',
      'four-editor-tag' + (e.light ? ' four-editor-light' : e.mesh ? '' : ' four-editor-empty'), kind));
    item.appendChild(el('span', 'four-editor-name', e.name || 'Entity'));
    if (e.visible === false) item.appendChild(el('span', 'four-editor-hidden-eye', 'hidden'));
    item.title = e.name || 'Entity';
    item.addEventListener('click', () => this.select(e));
    return item;
  }
  _syncList(force = false) {
    const list = this._entities();
    const collections = this._collections();
    setText(this._count, `${list.length} ${list.length === 1 ? 'entity' : 'entities'}`);
    const sig = list.map((e) =>
      `${e.id}:${e.name}:${e.visible === false ? 0 : 1}:${e.collection || ''}:` +
      `${e.light ? e.light.type : e.mesh ? 'mesh' : 'empty'}`).join('|') +
      `#${this.selected?.id ?? ''}` +
      collections.map((c) =>
        `@${c.name}:${c.visible ? 1 : 0}:${this._collapsedCollections.has(c.name) ? 1 : 0}`).join('');
    if (!force && sig === this._listSig) return;
    this._listSig = sig;
    this._list.textContent = '';
    if (!list.length && !collections.length) {
      this._list.appendChild(el('div', 'four-editor-empty-msg', 'Scene is empty — spawn something, then refresh.'));
      return;
    }
    if (!collections.length) {
      // No collections: flat list, exactly as before.
      for (const e of list) this._list.appendChild(this._entityItem(e));
    } else {
      const grouped = new Set();
      for (const { name, visible, collection } of collections) {
        const members = list.filter((e) => e.collection === name);
        for (const e of members) grouped.add(e.id);
        const collapsed = this._collapsedCollections.has(name);
        const head = el('div', 'four-editor-col-head');
        const toggle = el('button', 'four-editor-col-toggle',
          `${collapsed ? '▸' : '▾'} ${name} `);
        toggle.appendChild(el('span', 'four-editor-col-count', `(${members.length})`));
        toggle.title = collapsed ? `Expand collection ${name}` : `Collapse collection ${name}`;
        toggle.setAttribute('aria-expanded', String(!collapsed));
        toggle.addEventListener('click', () => {
          if (collapsed) this._collapsedCollections.delete(name);
          else this._collapsedCollections.add(name);
          this._listSig = '';
          this._syncList(true);
        });
        const eye = el('button',
          'four-editor-col-eye' + (visible ? '' : ' four-editor-off'),
          visible ? 'visible' : 'hidden');
        eye.title = visible ? `Hide collection ${name}` : `Show collection ${name}`;
        eye.setAttribute('aria-pressed', String(visible));
        eye.addEventListener('click', () => {
          try {
            if (typeof collection.setVisible === 'function') collection.setVisible(!visible);
            else for (const e of members) e.visible = !visible;
          } catch { /* exotic collection object */ }
          this._listSig = '';
          this.refresh(true);
        });
        head.append(toggle, eye);
        this._list.appendChild(head);
        if (!collapsed) {
          if (!members.length) {
            const empty = el('div', 'four-editor-empty-msg four-editor-in-col', '(empty)');
            empty.style.paddingLeft = '22px';
            this._list.appendChild(empty);
          }
          for (const e of members) this._list.appendChild(this._entityItem(e, true));
        }
      }
      const ungrouped = list.filter((e) => !grouped.has(e.id));
      if (ungrouped.length) {
        const head = el('div', 'four-editor-col-head');
        head.appendChild(el('span', 'four-editor-col-toggle', 'Ungrouped '));
        head.firstChild.appendChild(el('span', 'four-editor-col-count', `(${ungrouped.length})`));
        this._list.appendChild(head);
        for (const e of ungrouped) this._list.appendChild(this._entityItem(e, true));
      }
    }
    this._list.querySelector('.four-editor-sel')?.scrollIntoView({ block: 'nearest' });
  }
  /** Read-only constraint list for the selected entity. */
  _syncConstraints() {
    if (!this._constraintSec) return;
    const e = this.selected;
    let items = [];
    try {
      const scene = this.engine?.scene;
      if (e && scene) {
        items = typeof scene.constraintsFor === 'function'
          ? scene.constraintsFor(e)
          : (Array.isArray(scene.constraints) ? scene.constraints : [])
            .filter((c) => c && (c.entityId === e.id || c.entity === e));
        if (!Array.isArray(items)) items = [];
        items = items.filter((c) => c && typeof c === 'object');
      }
    } catch { items = []; }
    const sig = `${e?.id ?? ''}:` + items.map((c) =>
      `${c.id}:${c.type}:${c.influence}:${c.enabled === false ? 0 : 1}:` +
      `${Array.isArray(c.target) ? c.target.join(',') : c.target?.name ?? c.target ?? ''}`).join('|');
    setDisplay(this._constraintSec, items.length ? '' : 'none');
    if (sig === this._constraintSig) return;
    this._constraintSig = sig;
    this._constraintList.textContent = '';
    for (const c of items) {
      const row = el('div', 'four-editor-constraint');
      row.appendChild(el('span', 'four-editor-tag', String(c.type || 'constraint')));
      let targetName = '';
      const t = c.target;
      if (Array.isArray(t)) targetName = ` → [${t.map((v) => fmt(v, 2)).join(', ')}]`;
      else if (t && typeof t === 'object') targetName = ` → ${t.name || 'entity'}`;
      else if (t != null) {
        const found = this._entities().find((x) => x.id === t || x.name === t);
        targetName = ` → ${found?.name || t}`;
      }
      const inf = Number.isFinite(c.influence) && c.influence !== 1
        ? ` · ${fmt(c.influence, 2)}` : '';
      const off = c.enabled === false ? ' · off' : '';
      row.appendChild(el('span', 'four-editor-name', `${targetName}${inf}${off}`.trim() || '—'));
      this._constraintList.appendChild(row);
    }
  }
  _syncInspector(force = false) {
    const e = this.selected;
    const has = !!e;
    this._transformSec.style.opacity = has ? '' : '0.45';
    setText(this._selName, has ? (e.name || 'Entity') : 'none selected');
    for (const row of Object.values(this._fields)) {
      for (const input of row) input.disabled = !has;
    }
    if (has) {
      const values = {
        pos: e.position || [0, 0, 0],
        rot: quat.toEulerDeg(e.rotation || [0, 0, 0, 1]),
        scale: e.scale || [1, 1, 1],
      };
      for (const [key, inputs] of Object.entries(this._fields)) {
        inputs.forEach((input, i) => {
          if (force || document.activeElement !== input) {
            const v = fmt(values[key][i], key === 'rot' ? 1 : 3);
            if (input.value !== v) input.value = v;
          }
        });
      }
    }
    // Material
    const mat = e?.mesh?.material || null;
    setDisplay(this._matSec, mat ? '' : 'none');
    if (mat) {
      if (document.activeElement !== this._colorInput) this._colorInput.value = rgbToHex(mat.color);
      if (document.activeElement !== this._emissiveInput) this._emissiveInput.value = rgbToHex(mat.emissive);
      for (const [key, s] of Object.entries(this._matSliders)) {
        if (document.activeElement !== s.input) s.input.value = String(num(mat[key], 0));
        setText(s.out, fmt(mat[key], 2));
      }
      const shared = this._entities().filter((x) => x.mesh?.material === mat).length;
      setText(this._matNote, shared > 1 ? `Shared material — edits affect ${shared} entities.` : '');
    }
    this._syncConstraints();
    this._syncAnimSection();
  }
  _syncLighting() {
    if (!this._lightSliders) return;
    const scene = this.engine?.scene;
    const sunEntity = this._entities().find((e) => e.light?.type === 'sun');
    const sun = sunEntity ? sunEntity.light.intensity : scene?.sky?.sunIntensity;
    const set = (s, v, d) => {
      if (!s || !Number.isFinite(v)) return;
      if (document.activeElement !== s.input) s.input.value = String(v);
      setText(s.out, fmt(v, d));
    };
    set(this._lightSliders.sun, num(sun, 2.2), 2);
    set(this._lightSliders.fog, num(scene?.fog?.density, 0.006), 4);
    set(this._lightSliders.exposure, num(this.engine?.exposure, 1), 2);
  }
  _applySun(v) {
    const value = num(v, 2.2, 0, 64);
    const scene = this.engine?.scene;
    if (scene) { scene.sky = scene.sky || {}; scene.sky.sunIntensity = value; }
    // A sun light entity overrides sky.sunIntensity in the renderer — sync both.
    for (const e of this._entities()) {
      if (e.light?.type === 'sun') { e.light.intensity = value; break; }
    }
    this._syncLighting();
  }
  _applyField(key) {
    const e = this.selected;
    if (!e) return;
    const vals = this._fields[key].map((input, i) => {
      const fallback = key === 'pos' ? e.position?.[i] : key === 'scale' ? e.scale?.[i] : 0;
      return num(parseFloat(input.value), num(fallback, key === 'scale' ? 1 : 0));
    });
    if (key === 'pos') e.position = vals.map((v) => clamp(v, -1e6, 1e6));
    // Signed clamp: negative scale is mirroring, not an error — editing
    // one axis must not flip a mirrored entity's other axes positive.
    // (Entity's scale setter normalizes 0 / tiny magnitudes.)
    else if (key === 'scale') e.scale = vals.map((v) => clamp(v, -1e6, 1e6));
    else e.rotation = quat.fromEulerDeg(vals.map((v) => clamp(v, -3600, 3600)));
    this.engine?.scene?.touch?.(e);
  }
  _applyMaterial() {
    const mat = this.selected?.mesh?.material;
    if (!mat) return;
    try {
      mat.color = hexToRgb(this._colorInput.value);
      mat.emissive = hexToRgb(this._emissiveInput.value);
      for (const [key, s] of Object.entries(this._matSliders)) {
        mat[key] = num(parseFloat(s.input.value), num(mat[key], 0),
          parseFloat(s.input.min), parseFloat(s.input.max));
        setText(s.out, fmt(mat[key], 2));
      }
    } catch { /* exotic material objects: leave them alone */ }
  }

  // ---------- animation preview ----------
  _animators() {
    const out = [];
    const seen = new Set();
    const push = (animator, entity, registered) => {
      if (animator && typeof animator === 'object' && !seen.has(animator)) {
        seen.add(animator);
        out.push({ animator, entity: entity || null, registered });
      }
    };
    push(this.selected?.userData?.animator || this.selected?.animator, this.selected, false);
    const reg = this.engine?.animators;
    try {
      if (reg instanceof Map) for (const [k, v] of reg) push(v?.animator || v, v?.entity || (typeof k === 'object' ? k : null), true);
      else if (reg instanceof Set || Array.isArray(reg)) {
        for (const v of reg) push(v?.animator || v, v?.entity || v?.target || null, true);
      } else if (reg && typeof reg === 'object') {
        for (const v of Object.values(reg)) push(v?.animator || v, v?.entity || null, true);
      }
    } catch { /* unknown registry shape */ }
    // A selected entity's animator that is also registered counts as registered.
    if (out[0] && reg) {
      const flat = reg instanceof Map || reg instanceof Set || Array.isArray(reg)
        ? [...reg.values?.() || reg] : Object.values(reg);
      if (flat.some((v) => v === out[0].animator || v?.animator === out[0].animator)) out[0].registered = true;
    }
    return out;
  }
  _clipNames(animator) {
    const src = animator?.clips ?? animator?.clipNames ?? animator?.animations ?? animator?.actions;
    try {
      if (src instanceof Map) return [...src.keys()].map(String);
      if (Array.isArray(src)) return src.map((c) => String(c?.name ?? c)).filter(Boolean);
      if (src && typeof src === 'object') return Object.keys(src);
    } catch { /* fall through */ }
    return [];
  }
  _currentClip(animator) {
    const c = animator?.currentClip ?? animator?.current ?? animator?.clip ?? animator?.playingClip;
    return typeof c === 'string' ? c : c?.name ? String(c.name) : null;
  }
  _syncAnimSection() {
    const found = this._animators()[0] || null;
    const changed = found?.animator !== this._animator || found?.entity !== this._animEntity;
    if (changed) this._restoreAnim();
    this._animator = found?.animator || null;
    this._animEntity = found?.entity || this.selected;
    this._animRegistered = !!found?.registered || this._animSuspended?.animator === this._animator;
    setDisplay(this._animSec, this._animator ? '' : 'none');
    if (!this._animator) { this._animPlaying = false; return; }
    if (changed) this._animPlaying = false;
    setText(this._animBtn, this._animPlaying ? '⏸ Pause' : '▶ Play');
    const clips = this._clipNames(this._animator);
    const sig = clips.join('|') + '#' + (this._currentClip(this._animator) || '');
    if (sig !== this._clipSig) {
      this._clipSig = sig;
      this._clipRow.textContent = '';
      for (const name of clips) {
        const b = el('button', 'four-editor-btn' +
          (name === this._currentClip(this._animator) ? ' four-editor-on' : ''), name);
        b.addEventListener('click', () => this._playClip(name));
        this._clipRow.appendChild(b);
      }
      if (!clips.length) {
        this._clipRow.appendChild(el('span', 'four-editor-empty-msg', 'Animator has no named clips.'));
      }
    }
  }
  _playClip(name) {
    const a = this._animator;
    if (!a) return;
    try {
      if (typeof a.play === 'function') a.play(name);
      else if (typeof a.playClip === 'function') a.playClip(name);
      else if (typeof a.setClip === 'function') a.setClip(name);
      else a.current = name;
    } catch (err) { this._setStatus(`Clip "${name}" failed: ${err?.message || err}`, true); return; }
    this._animPlaying = true;
    this._setAnimPaused(false);
    this._clipSig = '';
    this._syncAnimSection();
  }
  /** Re-register an animator suspended by pause (switch/dispose/resume). */
  _restoreAnim() {
    const held = this._animSuspended;
    if (!held) return;
    this._animSuspended = null;
    try { this.engine?.addAnimator?.(held.animator, held.entity); } catch { /* engine gone */ }
  }
  _setAnimPaused(paused) {
    const a = this._animator;
    if (!a) return;
    try {
      if (paused && typeof a.pause === 'function') { a.pause(); return; }
      if (!paused && typeof a.resume === 'function') { a.resume(); return; }
      // Four.js Animator has no pause(): for an engine-registered animator
      // the honest pause is unregistering it (engine ticks the registry);
      // resume re-registers with the same bound entity. A lone animator is
      // ticked by the editor itself, so _animPlaying already gates it.
      if (paused && this._animRegistered && !this._animSuspended &&
          typeof this.engine?.removeAnimator === 'function') {
        this.engine.removeAnimator(a);
        this._animSuspended = { animator: a, entity: this._animEntity || this.selected };
      } else if (!paused && this._animSuspended) {
        this._restoreAnim();
        this._animRegistered = true; // engine ticks it again; don't double-step
      }
      if ('paused' in a) a.paused = paused;
      if ('playing' in a) a.playing = !paused;
    } catch { /* animator manages itself */ }
  }
  _toggleAnim() {
    if (!this._animator) return;
    if (!this._animPlaying && !this._currentClip(this._animator)) {
      const first = this._clipNames(this._animator)[0];
      if (first) { this._playClip(first); return; }
    }
    this._animPlaying = !this._animPlaying;
    this._setAnimPaused(!this._animPlaying);
    this._syncAnimSection();
  }

  // ---------- input: toggle keys, picking, gizmo drag ----------
  _bind() {
    const canvas = this.engine?.canvas;
    this._onKey = (e) => {
      if (this.opts.toggleKey === false || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== 'F1' && e.code !== 'Backquote') return;
      const t = e.target;
      // Backquote is a typing character — ignore it in fields. F1 never types.
      if (e.code === 'Backquote' && t &&
          (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault();
      this.toggle();
    };
    window.addEventListener('keydown', this._onKey);

    this._onDown = (e) => {
      if (!this.visible || e.button !== 0 || this._drag) return;
      this._downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      // Grab the gizmo when the press lands on/near an entity: select + drag
      // in one motion, and keep the engine's orbit drag out of it.
      const hit = this.pick(e.clientX, e.clientY, 56);
      if (hit) {
        if (hit !== this.selected) this.select(hit);
        // World-units-per-pixel at the ENTITY's depth, not the orbit
        // target's: off-target entities otherwise lag or race the cursor.
        const cam = this.engine?.camera;
        const wp = this._worldPosInto(hit, this._scratchPos);
        const cp = Array.isArray(cam?.pos) ? cam.pos : null;
        const dist = cp
          ? Math.hypot(wp[0] - num(cp[0]), wp[1] - num(cp[1]), wp[2] - num(cp[2]))
          : num(cam?.dist, 13, 0.2, 500);
        const rectH = Math.max(1, canvas?.getBoundingClientRect?.().height || 600);
        const vec = (v, defaults) => defaults.map((def, i) => num(Array.isArray(v) ? v[i] : undefined, def));
        this._drag = {
          id: e.pointerId, x: e.clientX, y: e.clientY,
          pos: vec(hit.position, [0, 0, 0]),
          rot: vec(hit.rotation, [0, 0, 0, 1]),
          scale: vec(hit.scale, [1, 1, 1]),
          perPx: (2 * clamp(dist, 0.2, 500) * Math.tan((num(cam?.fov, 52, 10, 140) * Math.PI) / 360)) / rectH,
        };
        e.preventDefault();
        e.stopPropagation();
        try { canvas.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
      }
    };
    this._onMove = (e) => {
      const d = this._drag;
      if (!d || !this.selected || (d.id != null && e.pointerId !== d.id)) return;
      const dx = clamp(num(e.clientX - d.x), -4000, 4000);
      const dy = clamp(num(e.clientY - d.y), -4000, 4000);
      const fine = e.shiftKey ? 0.25 : 1;
      const ent = this.selected;
      if (this.mode === 'move') {
        const view = this.engine?.camera?.view;
        // Camera basis straight from the view matrix rows; Alt drags along
        // view-forward (depth) instead of view-up. No per-move arrays:
        // mutate position in place (other systems may hold the reference).
        const rx = view ? num(view[0], 1) : 1, ry = view ? num(view[4]) : 0, rz = view ? num(view[8]) : 0;
        const ax = view ? num(e.altKey ? -view[2] : view[1]) : 0;
        const ay = view ? num(e.altKey ? -view[6] : view[5], e.altKey ? 0 : 1) : (e.altKey ? 0 : 1);
        const az = view ? num(e.altKey ? -view[10] : view[9], e.altKey ? -1 : 0) : (e.altKey ? -1 : 0);
        const k = d.perPx * fine;
        if (!Array.isArray(ent.position) || ent.position.length < 3) ent.position = [...d.pos];
        ent.position[0] = clamp(d.pos[0] + (rx * dx - ax * dy) * k, -1e6, 1e6);
        ent.position[1] = clamp(d.pos[1] + (ry * dx - ay * dy) * k, -1e6, 1e6);
        ent.position[2] = clamp(d.pos[2] + (rz * dx - az * dy) * k, -1e6, 1e6);
      } else if (this.mode === 'rotate') {
        const view = this.engine?.camera?.view;
        const right = view ? [num(view[0], 1), num(view[4]), num(view[8])] : [1, 0, 0];
        const yaw = quat.fromAxisAngle([0, 1, 0], dx * 0.01 * fine);
        const pitch = quat.fromAxisAngle(right, dy * 0.01 * fine);
        ent.rotation = quat.mul(pitch, quat.mul(yaw, d.rot));
      } else {
        const f = Math.exp((dx - dy) * 0.005 * fine);
        if (!Array.isArray(ent.scale) || ent.scale.length < 3) ent.scale = [...d.scale];
        // Preserve mirroring: clamp magnitude, keep the sign.
        for (let i = 0; i < 3; i++) {
          const s = d.scale[i] * f;
          ent.scale[i] = (s < 0 ? -1 : 1) * clamp(Math.abs(s), 0.0001, 1e6);
        }
      }
      this.engine?.scene?.touch?.(ent);
      this._syncInspector();
    };
    this._onUp = (e) => {
      // A second pointer lifting must not end the first pointer's drag.
      if (this._drag && e.pointerId !== undefined && e.pointerId !== this._drag.id) return;
      const wasDrag = !!this._drag;
      this._drag = null;
      if (!this.visible || wasDrag || !this._downAt) { this._downAt = null; return; }
      const moved = Math.hypot(e.clientX - this._downAt.x, e.clientY - this._downAt.y);
      const quick = performance.now() - this._downAt.t < 500;
      this._downAt = null;
      if (moved < 6 && quick) {
        const hit = this.pick(e.clientX, e.clientY, 90);
        if (hit) this.select(hit);
      }
    };
    this._onCancel = (e) => {
      if (this._drag && e?.pointerId !== undefined && e.pointerId !== this._drag.id) return;
      this._drag = null; this._downAt = null;
    };
    canvas?.addEventListener?.('pointerdown', this._onDown, true);
    window.addEventListener('pointermove', this._onMove, true);
    window.addEventListener('pointerup', this._onUp, true);
    window.addEventListener('pointercancel', this._onCancel, true);
    window.addEventListener('blur', this._onCancel);
    this._unbind = () => {
      window.removeEventListener('keydown', this._onKey);
      canvas?.removeEventListener?.('pointerdown', this._onDown, true);
      window.removeEventListener('pointermove', this._onMove, true);
      window.removeEventListener('pointerup', this._onUp, true);
      window.removeEventListener('pointercancel', this._onCancel, true);
      window.removeEventListener('blur', this._onCancel);
    };
  }

  _tick(dt, t) {
    // Drive a lone userData animator during preview; registered animators
    // are ticked by the engine, so driving them here would double-step.
    if (this._animPlaying && this._animator && !this._animRegistered &&
        typeof this._animator.update === 'function' && dt > 0) {
      try { this._animator.update(dt, this._animEntity || this.selected); }
      catch { this._animPlaying = false; this._syncAnimSection(); }
    }
    if (!this.visible) return;
    // Selection ring follows the projected entity every frame.
    if (this.selected && this._ring) {
      if (this.selected._dirty) {
        try { this.engine?.scene?.evaluate?.(); } catch { /* stale ok */ }
      }
      const ctx = this._projectCtx(this._scratchCtx);
      const p = ctx && this._projectInto(
        this._worldPosInto(this.selected, this._scratchPos), ctx, this._scratchProj);
      if (p) {
        setDisplay(this._ring, '');
        this._ring.style.transform = `translate(${p.x}px, ${p.y}px)`;
        setText(this._ring.firstChild, this.selected.name || '');
      } else setDisplay(this._ring, 'none');
    } else if (this._ring) setDisplay(this._ring, 'none');
    if (t - this._lastSync > 400) {
      this._lastSync = t;
      this.refresh();
    }
  }

  // ---------- export ----------
  _geoName(e) {
    const known = e.userData?.geoName || e.userData?.geometryName || e.mesh?.geo?.name;
    if (typeof known === 'string') {
      const exact = GEO_NAMES.find((g) => g.toLowerCase() === known.toLowerCase());
      if (exact) return { name: exact, known: true };
    }
    // Name fallback needs a word boundary: "Sphere2" is a sphere, but
    // "Boxwood" / "Planeswalker" must not export as Box / Plane.
    const label = typeof e.name === 'string' ? e.name : '';
    const hit = GEO_NAMES.find((g) =>
      new RegExp(`(?:^|[^A-Za-z])${g}(?=$|[^A-Za-z])`, 'i').test(label));
    return { name: hit || 'Cube', known: false };
  }
  /** Copy-pasteable Four.js code that rebuilds the current scene. */
  exportCode() {
    const scene = this.engine?.scene;
    const lines = [
      '// Exported from the Four.js SceneEditor — paste into your project.',
      "import * as FOUR from 'four.js';",
      "const app = FOUR.create('#c');",
    ];
    if (Number.isFinite(scene?.sky?.sunIntensity)) {
      lines.push(`app.scene.sky.sunIntensity = ${fmt(scene.sky.sunIntensity)};`);
    }
    if (Number.isFinite(scene?.fog?.density)) {
      lines.push(`app.scene.fog.density = ${fmt(scene.fog.density, 5)};`);
    }
    if (typeof this.engine?.exposure === 'number') {
      lines.push(`app.exposure = ${fmt(this.engine.exposure)};`);
    }
    const preset = this.engine?.preset;
    if (preset) {
      lines.push(`app.preset.bloomStrength = ${fmt(num(preset.bloomStrength, 1))};` +
        ` app.preset.vignette = ${fmt(num(preset.vignette, 0.26))};` +
        ` app.preset.grain = ${fmt(num(preset.grain, 0.004), 4)};`);
      // setPost, not bare flag writes: only setPost records the explicit
      // override that adaptive-resolution cut-offs must respect.
      lines.push(`app.setPost({ bloom: ${this.engine.bloom !== false}, shadows: ${this.engine.shadows !== false}, ` +
        `fxaa: ${this.engine.fxaa !== false}, volumetric: ${this.engine.volumetric !== false} });`);
    }
    for (const c of this._collections()) {
      lines.push(`app.scene.createCollection(${safeName(c.name)})` +
        `${c.visible ? '' : '.setVisible(false)'};`);
    }
    lines.push('');
    let approximated = false;
    // Wrap a spawn/addLight call so collection membership (and, for
    // lights, hidden state — addLight has no visible opt) survives export.
    const wrap = (call, e) => {
      let expr = call;
      if (typeof e.collection === 'string' && e.collection) {
        expr = `app.scene.createCollection(${safeName(e.collection)}).add(${expr})`;
      }
      if (e.light && e.visible === false) expr = `(() => { const l = ${expr}; l.visible = false; return l; })()`;
      return `${expr};`;
    };
    for (const e of this._entities()) {
      const name = safeName(e.name);
      if (e.light) {
        const l = e.light;
        const type = ['point', 'spot', 'sun', 'ambient', 'hemisphere'].includes(l.type) ? l.type : 'point';
        lines.push(wrap(`app.addLight(${JSON.stringify(type)}, { name: ${name}, ` +
          `color: ${arrN(l.color, [1, 1, 1])}, intensity: ${fmt(num(l.intensity, 1))}, ` +
          `range: ${fmt(num(l.range, 20))}, direction: ${arrN(l.direction, [0, 1, 0])}, ` +
          `position: ${arrN(e.position, [0, 0, 0])} })`, e));
        continue;
      }
      if (!e.mesh) {
        lines.push(`// ${String(e.name || 'Entity').replace(/[\r\n\u2028\u2029]+/g, ' ')}: empty entity (no mesh/light) — skipped`);
        continue;
      }
      const geo = this._geoName(e);
      let scale = Array.isArray(e.scale) ? [...e.scale] : [1, 1, 1];
      if (!geo.known) {
        approximated = true;
        // Unknown baked geometry: fold its AABB into a unit Cube's scale so
        // the exported blockout keeps roughly the right size.
        const aabb = e.mesh.geo?.aabb;
        if (Array.isArray(aabb?.[0]) && Array.isArray(aabb?.[1])) {
          scale = scale.map((v, i) => {
            const s = num(v, 1) * Math.max(0.001, num(aabb[1][i] - aabb[0][i], 1) || 1);
            return s === 0 ? 0.001 : clamp(s, -1e6, 1e6);
          });
        }
      }
      const m = e.mesh.material || {};
      const mat = [
        `color: ${arrN(m.color, [0.8, 0.8, 0.8])}`,
        `metallic: ${fmt(num(m.metallic, 0))}`,
        `roughness: ${fmt(num(m.roughness, 0.55))}`,
      ];
      const emissive = Array.isArray(m.emissive) ? m.emissive : [0, 0, 0];
      if (emissive.some((c) => num(c) > 0.001) && num(m.emissiveIntensity, 1) > 0) {
        mat.push(`emissive: ${arrN(emissive, [0, 0, 0])}`,
          `emissiveIntensity: ${fmt(num(m.emissiveIntensity, 1))}`);
      }
      if (num(m.opacity, 1) < 0.999) mat.push(`opacity: ${fmt(num(m.opacity, 1))}`);
      lines.push(wrap(
        `app.spawn({ name: ${name}, geoName: ${JSON.stringify(geo.name)}, ` +
        `position: ${arrN(e.position, [0, 0, 0])}, rotation: ${arrN(e.rotation, [0, 0, 0, 1])}, ` +
        `scale: ${arrN(scale, [1, 1, 1])}${e.visible === false ? ', visible: false' : ''}, ` +
        `material: { ${mat.join(', ')} } })`, e));
    }
    if (approximated) {
      lines.push('', '// Note: entities without a known geoName were approximated ' +
        '(name-guessed or unit Cube, sized from their bounds) — swap geoName for the real geometry.');
    }
    if (!this._entities().length) lines.push('// (scene was empty)');
    return lines.join('\n') + '\n';
  }
  async _exportCodeUI() {
    const code = this.exportCode();
    this._codeArea.value = code;
    this._codeArea.style.display = '';
    let copied = false;
    try {
      await navigator.clipboard.writeText(code);
      copied = true;
    } catch {
      try {
        this._codeArea.select();
        copied = document.execCommand?.('copy');
      } catch { copied = false; }
    }
    this._setStatus(copied ? 'Code copied to clipboard.' : 'Code ready below — select all and copy.');
    return code;
  }
  /** Resolve the GLB exporter and return an ArrayBuffer (or Blob/Uint8Array). */
  async exportGLB() {
    let fn = this.opts.exportGLB || this.engine?.exportGLB || globalThis.FOUR?.exportGLB;
    if (typeof fn !== 'function') {
      const mod = await import('./gltf.js');
      fn = mod.exportGLB || mod.default;
    }
    if (typeof fn !== 'function') throw new Error('exportGLB not found in src/gltf.js');
    const data = await fn(this._entities(), this.engine);
    const size = data?.byteLength ?? data?.size ?? data?.length;
    if (!data || !Number.isFinite(size) || size === 0) {
      throw new Error('GLB exporter returned no data');
    }
    return data;
  }
  async _exportGLBUI() {
    this._glbBtn.disabled = true;
    this._setStatus('Exporting .glb…');
    try {
      const data = await this.exportGLB();
      const blob = data instanceof Blob ? data
        : new Blob([data], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = el('a');
      a.href = url;
      a.download = this.opts.glbFilename || 'four-scene.glb';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this._setStatus(`Downloaded ${a.download} (${Math.max(1, Math.round(blob.size / 1024))} KB).`);
    } catch (err) {
      this._setStatus(`.glb export unavailable: ${err?.message || err}`, true);
    } finally {
      this._glbBtn.disabled = false;
    }
  }
}

export default SceneEditor;
