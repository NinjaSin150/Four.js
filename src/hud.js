// Four.js — lightweight DOM HUD. Brand, live stats, quality badge, help line.
// Zero dependencies, pointer-events: none so it never blocks game input.

export class HUD {
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts;
    this.el = null;
    this.visible = opts.visible !== false;
    this._last = 0;
    this._build();
  }
  _build() {
    if (typeof document === 'undefined') return;
    const el = document.createElement('div');
    el.className = 'four-hud';
    el.style.cssText = `position:absolute;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#eaf6ff;z-index:10;user-select:none;`;
    el.innerHTML = `
      <div data-brand style="position:absolute;top:16px;left:18px;letter-spacing:.16em;font-size:11px;opacity:.85;">
        <span style="color:#38e0ff;font-weight:700">FOUR.JS</span> <span style="opacity:.6">// ${this.opts.title || 'REALTIME ENGINE'}</span>
      </div>
      <div data-stats style="position:absolute;left:18px;bottom:16px;font-size:11px;line-height:1.65;opacity:.9;text-shadow:0 1px 6px #000;">
        <div><b data-fps style="color:#7dffb0">60</b> fps · <span data-res>1.0x</span></div>
        <div><span data-dc>0</span> draws · <span data-tris>0</span> tris · <span data-inst>0</span> inst</div>
        <div data-quality style="color:#ffd166">HIGH</div>
      </div>
      <div data-help style="position:absolute;right:18px;bottom:16px;font-size:11px;opacity:.55;text-align:right;line-height:1.6;">
        drag orbit · wheel zoom<br>ACES · GI · LOD · DRS
      </div>`;
    (this.host || document.body).appendChild(el);
    this.el = el;
    this.q = {
      fps: el.querySelector('[data-fps]'),
      res: el.querySelector('[data-res]'),
      dc: el.querySelector('[data-dc]'),
      tris: el.querySelector('[data-tris]'),
      inst: el.querySelector('[data-inst]'),
      quality: el.querySelector('[data-quality]'),
    };
    if (!this.visible) el.style.display = 'none';
  }
  update(stats, quality, resScale) {
    if (!this.el || !this.q) return;
    const now = performance.now();
    if (now - this._last < 180) return;
    this._last = now;
    this.q.fps.textContent = String(Math.round(stats.fps || 0));
    this.q.res.textContent = `${(resScale ?? 1).toFixed(2)}x`;
    this.q.dc.textContent = String(stats.drawCalls || 0);
    this.q.tris.textContent = formatNum(stats.tris || 0);
    this.q.inst.textContent = formatNum(stats.instances || 0);
    this.q.quality.textContent = String(quality || 'HIGH').toUpperCase();
  }
  setVisible(v) {
    this.visible = !!v;
    if (this.el) this.el.style.display = this.visible ? '' : 'none';
  }
  dispose() {
    if (this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
    this.el = null;
  }
}

function formatNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}
