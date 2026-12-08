// Four.js — lightweight DOM HUD. Brand pill, glass stats panel with an FPS
// graph, quality badge, help line. Zero dependencies, pointer-events: none
// so it never blocks game input. Headless-safe (no document = no-op).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeColor = (c, d) => (/^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : d);
const QUALITY_COLORS = { ULTRA: '#c792ff', HIGH: '#7dffb0', MEDIUM: '#ffd166', LOW: '#ff9f6e', POTATO: '#ff6e6e' };

export class HUD {
  /**
   * opts: title, help (string with \n, or string[]), accent (#hex),
   * graph (default true), visible (default true).
   */
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts && typeof opts === 'object' ? opts : {};
    this.el = null;
    this.q = null;
    this.visible = this.opts.visible !== false;
    this._last = 0;
    this._history = new Float32Array(96); // recent fps samples for the graph
    this._histN = 0;
    this._build();
  }
  _build() {
    if (typeof document === 'undefined') return;
    const accent = safeColor(this.opts.accent, '#38e0ff');
    const glass = 'background:rgba(8,14,22,.55);border:1px solid rgba(140,210,255,.16);' +
      'border-radius:10px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
      'box-shadow:0 6px 24px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);';
    const el = document.createElement('div');
    el.className = 'four-hud';
    el.style.cssText = 'position:absolute;inset:0;pointer-events:none;' +
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
      'color:#eaf6ff;z-index:10;user-select:none;';
    const help = this._helpHtml();
    el.innerHTML = `
      <div data-brand style="position:absolute;top:14px;left:16px;padding:6px 11px;${glass}
        letter-spacing:.16em;font-size:11px;">
        <span style="color:${accent};font-weight:700">FOUR.JS</span>
        <span style="opacity:.55">//</span>
        <span data-title style="opacity:.85">${esc(String(this.opts.title || 'REALTIME ENGINE').slice(0, 200))}</span>
      </div>
      <div data-stats style="position:absolute;left:16px;bottom:14px;padding:9px 12px;${glass}
        font-size:11px;line-height:1.65;min-width:150px;">
        <div style="display:flex;align-items:baseline;gap:6px;">
          <b data-fps style="color:#7dffb0;font-size:17px;line-height:1;">60</b>
          <span style="opacity:.65">fps</span>
          <span data-ms style="opacity:.65">16.7 ms</span>
          <span data-quality style="margin-left:auto;padding:1px 7px;border-radius:99px;
            border:1px solid currentColor;color:#7dffb0;font-size:9px;letter-spacing:.12em;">HIGH</span>
        </div>
        ${this.opts.graph === false ? '' :
          '<canvas data-graph width="156" height="34" style="display:block;margin:6px 0 4px;width:156px;height:34px;"></canvas>'}
        <div style="opacity:.85"><span data-dc>0</span> draws · <span data-tris>0</span> tris · <span data-inst>0</span> inst</div>
        <div style="opacity:.65"><span data-res>1.00x</span> res<span data-part-wrap> · <span data-part>0</span> particles</span></div>
      </div>
      <div data-help style="position:absolute;right:16px;bottom:14px;padding:7px 11px;${glass}
        font-size:11px;opacity:.8;text-align:right;line-height:1.6;">${help}</div>`;
    const parent = this.host && typeof this.host.appendChild === 'function' ? this.host : document.body;
    if (!parent || typeof parent.appendChild !== 'function') return;
    try { parent.appendChild(el); } catch { return; }
    this.el = el;
    const pick = (s) => el.querySelector(s);
    this.q = {
      fps: pick('[data-fps]'), ms: pick('[data-ms]'), res: pick('[data-res]'),
      dc: pick('[data-dc]'), tris: pick('[data-tris]'), inst: pick('[data-inst]'),
      part: pick('[data-part]'), partWrap: pick('[data-part-wrap]'),
      quality: pick('[data-quality]'), title: pick('[data-title]'),
      help: pick('[data-help]'), graph: pick('[data-graph]'),
    };
    this._accent = accent;
    if (!this.visible) el.style.display = 'none';
  }
  _helpHtml() {
    const h = this.opts.help;
    const lines = Array.isArray(h) ? h
      : String(h || 'drag orbit · wheel zoom\nACES · GI · LOD · DRS').slice(0, 4096).split('\n');
    // Cap hostile/huge help text so it cannot blow up the DOM.
    return lines.slice(0, 12).map((l) => esc(String(l ?? '').slice(0, 200))).join('<br>');
  }
  setTitle(title) { if (this.q?.title) this.q.title.textContent = String(title ?? '').slice(0, 200); }
  setHelp(help) { this.opts.help = help; if (this.q?.help) this.q.help.innerHTML = this._helpHtml(); }
  update(stats, quality, resScale) {
    stats = stats && typeof stats === 'object' ? stats : {};
    // Sample every call so the graph stays smooth; DOM writes are throttled.
    const fps = Number.isFinite(stats.fps) ? Math.min(1000, Math.max(0, stats.fps)) : 0;
    if (fps > 0) {
      if (this._histN < this._history.length) this._history[this._histN++] = fps;
      else { this._history.copyWithin(0, 1); this._history[this._history.length - 1] = fps; }
    }
    if (!this.el || !this.q || !this.visible) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this._last < 160) return;
    this._last = now;
    const q = this.q;
    q.fps.textContent = String(Math.round(fps));
    q.fps.style.color = fps >= 50 ? '#7dffb0' : fps >= 30 ? '#ffd166' : '#ff6e6e';
    q.ms.textContent = fps > 0 ? `${(1000 / fps).toFixed(1)} ms` : '— ms';
    q.res.textContent = `${(Number.isFinite(resScale) ? Math.min(8, Math.max(0, resScale)) : 1).toFixed(2)}x`;
    q.dc.textContent = formatNum(stats.drawCalls || 0);
    q.tris.textContent = formatNum(stats.tris || 0);
    q.inst.textContent = formatNum(stats.instances || 0);
    if (q.partWrap) {
      const has = Number.isFinite(stats.particles);
      q.partWrap.style.display = has ? '' : 'none';
      if (has && q.part) q.part.textContent = formatNum(stats.particles);
    }
    const label = String(quality || 'HIGH').toUpperCase().slice(0, 16);
    q.quality.textContent = label;
    q.quality.style.color = Object.hasOwn(QUALITY_COLORS, label) ? QUALITY_COLORS[label] : '#ffd166';
    this._drawGraph();
  }
  _drawGraph() {
    const canvas = this.q?.graph;
    if (!canvas || this._histN < 2 || typeof canvas.getContext !== 'function') return;
    const ctx = this._graphCtx || (this._graphCtx = canvas.getContext('2d'));
    if (!ctx) return;
    const W = canvas.width, H = canvas.height, hist = this._history, n = this._histN;
    const max = Math.max(60, ...hist.subarray(0, n)) * 1.1;
    ctx.clearRect(0, 0, W, H);
    // 60fps guide line.
    const y60 = H - (60 / max) * (H - 4) - 2;
    ctx.strokeStyle = 'rgba(234,246,255,.22)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(0, y60); ctx.lineTo(W, y60); ctx.stroke();
    ctx.setLineDash([]);
    // Area fill + line.
    const x = (i) => (i / (hist.length - 1)) * W;
    const y = (v) => H - (Math.min(v, max) / max) * (H - 4) - 2;
    ctx.beginPath();
    ctx.moveTo(x(hist.length - n), H);
    for (let i = 0; i < n; i++) ctx.lineTo(x(hist.length - n + i), y(hist[i]));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56,224,255,.16)';
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = x(hist.length - n + i), py = y(hist[i]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = this._accent || '#38e0ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  setVisible(v) {
    this.visible = !!v;
    if (this.el) this.el.style.display = this.visible ? '' : 'none';
  }
  dispose() {
    if (this.el && this.el.parentElement) {
      try { this.el.parentElement.removeChild(this.el); } catch { /* already detached */ }
    }
    this.el = null;
    this.q = null;
    this._graphCtx = null;
    this.visible = false;
  }
}

function formatNum(n) {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}
