// Ash dissolve: samples the pixels of rendered text into particles, then scatters
// them sideways with curl noise, like the text is burning away into smoke.
import { createNoise3D } from 'simplex-noise';
import { quality, reducedMotion } from '../lib/device.js';

const MAX = Math.round(9000 * quality);

export class AshDissolve {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.noise = createNoise3D();
    this.n = 0;
    this.x = new Float32Array(MAX); this.y = new Float32Array(MAX);
    this.vx = new Float32Array(MAX); this.vy = new Float32Array(MAX);
    this.age = new Float32Array(MAX); this.delay = new Float32Array(MAX);
    this.life = new Float32Array(MAX); this.size = new Float32Array(MAX);
    this.col = new Uint16Array(MAX); // palette index
    this.palette = [];
    this.paletteMap = new Map();
    this.t = 0;
    this.off = document.createElement('canvas');
    this.octx = this.off.getContext('2d', { willReadFrequently: true });
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.c.width = Math.round(window.innerWidth * this.dpr);
    this.c.height = Math.round(window.innerHeight * this.dpr);
  }

  colorIndex(css) {
    let i = this.paletteMap.get(css);
    if (i === undefined) { this.palette.push(css); i = this.palette.length - 1; this.paletteMap.set(css, i); }
    return i;
  }

  /**
   * Burn the text of `el` (its .line-in children, or itself) into ash.
   * Options: dir (+1 drift right / -1 left), budget (max particles).
   */
  burst(el, { dir = 1, budget = 3200, spread = 0.55 } = {}) {
    if (reducedMotion || !el) return;
    const nodes = el.querySelectorAll('.line-in').length ? el.querySelectorAll('.line-in') : [el];
    const rects = [];
    let area = 0;
    for (const n of nodes) {
      const r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > window.innerHeight) continue;
      rects.push([n, r]); area += r.width * r.height;
    }
    if (!rects.length) return;
    const quota = Math.min(Math.round(budget * quality), MAX);
    for (const [node, r] of rects) {
      const share = Math.max(40, Math.round(quota * (r.width * r.height) / area));
      this.sampleNode(node, r, share, dir, spread);
    }
  }

  /** Burn an <img> into ash, keeping its colours (feathered like its circular mask). */
  burstImage(img, { dir = 1, budget = 4200, spread = 0.7 } = {}) {
    if (reducedMotion || !img || !img.complete || !img.naturalWidth) return;
    const r = img.getBoundingClientRect();
    if (r.width < 2 || r.bottom < 0 || r.top > window.innerHeight) return;
    const w = Math.min(220, Math.round(r.width)), hgt = Math.round(w * (r.height / r.width));
    this.off.width = w; this.off.height = hgt;
    const o = this.octx;
    o.clearRect(0, 0, w, hgt);
    // object-fit: cover crop, honouring object-position (percentages)
    const s = Math.max(w / img.naturalWidth, hgt / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    const [px, py] = (getComputedStyle(img).objectPosition || '50% 50%').split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    try { o.drawImage(img, (w - dw) * px, (hgt - dh) * py, dw, dh); } catch { return; }
    let data;
    try { data = o.getImageData(0, 0, w, hgt).data; } catch { return; } // cross-origin image: skip ash
    const quota = Math.min(Math.round(budget * quality), MAX - this.n);
    const step = Math.max(1, Math.round(Math.sqrt((w * hgt * 0.6) / Math.max(1, quota))));
    const sx = r.width / w, sy = r.height / hgt;
    for (let y = 0; y < hgt; y += step) {
      for (let x = 0; x < w; x += step) {
        // follow the radial mask: skip the faded corners
        const dx = x / w - 0.5, dy = y / hgt - 0.5;
        const rad = Math.sqrt(dx * dx * 4 + dy * dy * 4);
        if (rad > 1 || Math.random() < rad * rad * 0.8) continue;
        const k = (y * w + x) * 4;
        if (data[k + 3] < 40 || this.n >= MAX) continue;
        // quantise colour so the palette stays small
        const q = (v) => (v >> 5) << 5;
        const i = this.n++;
        this.x[i] = r.left + x * sx; this.y[i] = r.top + y * sy;
        this.vx[i] = (Math.random() - 0.5) * 16; this.vy[i] = (Math.random() - 0.5) * 16;
        this.age[i] = 0;
        const rel = x / w;
        this.delay[i] = (dir > 0 ? rel : 1 - rel) * spread + Math.random() * 0.2;
        this.life[i] = 1.6 + Math.random() * 1.6;
        this.size[i] = step * sx * (0.8 + Math.random() * 0.5);
        this.col[i] = this.colorIndex(`rgb(${q(data[k])},${q(data[k + 1])},${q(data[k + 2])})`);
      }
    }
    this.dir = dir;
  }

  sampleNode(node, r, share, dir, spread) {
    const cs = getComputedStyle(node);
    const w = Math.ceil(r.width) + 8, hgt = Math.ceil(r.height) + 8;
    this.off.width = w; this.off.height = hgt;
    const o = this.octx;
    o.clearRect(0, 0, w, hgt);
    o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in o) o.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    o.textBaseline = 'middle';
    o.fillStyle = '#fff';
    const text = node.textContent;
    const transform = cs.textTransform;
    const t = transform === 'uppercase' ? text.toUpperCase() : text;
    o.fillText(t, 4, hgt / 2 + 1);
    const data = o.getImageData(0, 0, w, hgt).data;
    const step = Math.max(1, Math.round(Math.sqrt((w * hgt * 0.22) / share)));
    const ci = this.colorIndex(cs.color);
    const fs = parseFloat(cs.fontSize);
    for (let y = 0; y < hgt; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] < 110) continue;
        if (this.n >= MAX) return;
        const i = this.n++;
        this.x[i] = r.left - 4 + x; this.y[i] = r.top - 4 + y;
        this.vx[i] = (Math.random() - 0.5) * 20; this.vy[i] = (Math.random() - 0.5) * 20;
        this.age[i] = 0;
        // dissolve sweeps from one side like smoke peeling away
        const rel = x / w;
        this.delay[i] = (dir > 0 ? rel : 1 - rel) * spread + Math.random() * 0.18;
        this.life[i] = 1.4 + Math.random() * 1.4;
        this.size[i] = Math.max(1, step * (0.7 + Math.random() * 0.6)) * (fs > 60 ? 1 : 0.9);
        this.col[i] = ci;
      }
    }
    this.dir = dir;
  }

  tick(dt) {
    const ctx = this.ctx;
    const c = this.c;
    if (!this.n) { if (this._dirty) { ctx.clearRect(0, 0, c.width, c.height); this._dirty = false; } return; }
    this._dirty = true;
    this.t += dt;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const nz = this.noise, t = this.t * 0.25, s = 0.0045, e = 1;
    const wind = 70 * (this.dir || 1);
    let w = 0;
    let lastCol = -1;
    for (let i = 0; i < this.n; i++) {
      let a = (this.age[i] += dt);
      const d = this.delay[i];
      if (a > d) {
        const k = a - d;
        const x = this.x[i] * s, y = this.y[i] * s;
        // curl of a 2D noise potential
        const dndy = nz(x, y + e * s, t) - nz(x, y - e * s, t);
        const dndx = nz(x + e * s, y, t) - nz(x - e * s, y, t);
        const cx = dndy, cy = -dndx;
        const f = 180 * Math.min(1, k * 1.5);
        this.vx[i] += (cx * f + wind * 0.9) * dt * 3;
        this.vy[i] += (cy * f - 30) * dt * 3;
        this.vx[i] *= 0.965; this.vy[i] *= 0.965;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        a = k / this.life[i];
        if (a >= 1) continue; // dead: drop
      } else a = 0;
      // compact array in place
      if (w !== i) {
        this.x[w] = this.x[i]; this.y[w] = this.y[i]; this.vx[w] = this.vx[i]; this.vy[w] = this.vy[i];
        this.age[w] = this.age[i]; this.delay[w] = this.delay[i]; this.life[w] = this.life[i];
        this.size[w] = this.size[i]; this.col[w] = this.col[i];
      }
      const alpha = (1 - a) * (1 - a);
      if (this.col[w] !== lastCol) { lastCol = this.col[w]; ctx.fillStyle = this.palette[lastCol]; }
      ctx.globalAlpha = alpha;
      const sz = this.size[w] * (1 - a * 0.6);
      ctx.fillRect(this.x[w], this.y[w], sz, sz);
      w++;
    }
    ctx.globalAlpha = 1;
    this.n = w;
  }
}
