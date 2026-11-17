// One shared WebGL renderer. Both worlds render into scissored regions of the same canvas:
// Spider-Man on the left (top when stacked), Batman on the right (bottom).
// Only renders while a scene section is on screen; otherwise it idles.
import * as THREE from 'three';
import { SpiderWorld } from './SpiderWorld.js';
import { BatWorld } from './BatWorld.js';
import { DPR, quality, reducedMotion, isStacked } from '../lib/device.js';
import { clamp } from '../lib/dom.js';

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: DPR < 1.5, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.setClearColor('#050505', 1);
    this.renderer.autoClear = false;
    this.pixelRatio = DPR;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.spider = new SpiderWorld(quality);
    this.bat = new BatWorld(quality);
    // target state (set by sections) and eased state (rendered)
    this.target = { active: true, mood: 'hero', progress: 0, split: 0.5, slide: 0, close: 0, intro: 0 };
    this.cur = { split: 0.5, slide: 0, close: 0, progress: 0 };
    this.mouse = { x: 0.5, y: 0.5 }; // 0..1 screen
    this.t = 0;
    this.frames = 0; this.slow = 0;
    this.stacked = isStacked();
    window.addEventListener('pointermove', (e) => { this.mouse.x = e.clientX / innerWidth; this.mouse.y = e.clientY / innerHeight; }, { passive: true });
    window.addEventListener('resize', () => this.resize());
  }

  /** Build both worlds and compile shaders. onStep(fraction, stepIndex) reports progress. */
  async init(onStep = () => {}) {
    const wait = () => new Promise((r) => setTimeout(r, 0));
    this.spider.build(); onStep(0.25, 1); await wait();
    this.bat.build(); onStep(0.5, 2); await wait();
    this.resize();
    const r = this.renderer;
    try {
      if (r.compileAsync) { await r.compileAsync(this.spider.scene, this.spider.camera); onStep(0.7, 3); await r.compileAsync(this.bat.scene, this.bat.camera); }
      else { r.compile(this.spider.scene, this.spider.camera); r.compile(this.bat.scene, this.bat.camera); }
    } catch (e) { /* compile lazily on first render */ }
    onStep(0.9, 4);
    if (import.meta.env.DEV) console.info(`[two-paths] worlds ready in ${Math.round(performance.now())}ms since navigation`);
    // warm every mood once so the first transitions don't hitch
    for (const mood of ['A', 'C', 'hero']) this.frame(0, 1 / 60, { mood, snap: true });
    onStep(1, 5);
  }

  resize() {
    if (!this.bat.smoke) return; // not built yet
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.stacked = isStacked();
    document.documentElement.classList.toggle('is-stacked', this.stacked);
    this.renderer.setSize(this.W, this.H, false);
    const aspect = this.stacked ? this.W / this.H : this.W / this.H;
    const px = this.renderer.getPixelRatio();
    this.spider.setAspect(aspect, px);
    this.bat.setAspect(aspect, px);
    this.dirty = true;
  }

  set(partial) {
    for (const k in partial) {
      const v = partial[k];
      if (this.target[k] !== v && !(typeof v === 'number' && Math.abs(this.target[k] - v) < 1e-4)) { this.target[k] = v; this.dirty = true; }
    }
  }

  frame(time, dt, override) {
    const tg = override ? { ...this.target, ...override } : this.target;
    if (!tg.active && !override) {
      if (!this.cleared) {
        this.renderer.setScissorTest(false);
        this.renderer.setClearColor('#050505', 1);
        this.clearCol?.set('#050505');
        this.renderer.clear();
        this.cleared = true;
      }
      return;
    }
    this.cleared = false;
    if (reducedMotion && !this.dirty && !override) return; // static frame
    this.dirty = false;

    if (!reducedMotion) this.t += dt;
    const k = override?.snap || reducedMotion ? 1 : 1 - Math.pow(0.002, dt);
    const c = this.cur;
    c.split += (tg.split - c.split) * k;
    c.slide += (tg.slide - c.slide) * k;
    c.close += (tg.close - c.close) * k;
    c.progress += (tg.progress - c.progress) * k;

    const W = this.W, H = this.H;
    const r = this.renderer;
    // stage colour behind the worlds: black, or paper-white on the LIGHT DISSOLVE stage
    this.clearCol = this.clearCol || new THREE.Color('#050505');
    this._white = this._white || new THREE.Color('#ECEAE5');
    this._black = this._black || new THREE.Color('#050505');
    this.clearCol.lerp(tg.mood === 'C' ? this._white : this._black, k);
    r.setClearColor(this.clearCol, 1);
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);

    // per-world mouse in its own viewport ndc
    const mx = this.mouse.x * W, my = this.mouse.y * H;
    const common = {
      t: this.t, dt, mood: tg.mood, progress: c.progress, intro: tg.intro, snap: override?.snap,
      noSmoke: reducedMotion, noRain: reducedMotion, stacked: this.stacked,
    };

    if (!this.stacked) {
      const sx = c.split * W;
      // left region [a, b]
      const la = sx * c.close, lb = sx * (1 - c.slide);
      const lcx = sx / 2 - c.slide * sx * 0.5;        // region center (content slides out)
      const ra = sx + (W - sx) * c.slide, rb = sx + (W - sx) * (1 - c.close);
      const rcx = sx + (W - sx) / 2 + c.slide * (W - sx) * 0.5;
      this.renderWorld(this.spider, la, 0, lb - la, H, lcx - W / 2, 0, W, H, { ...common, mouse: { x: (mx - lcx) / (W / 2), y: -(my - H / 2) / (H / 2) } });
      this.renderWorld(this.bat, ra, 0, rb - ra, H, rcx - W / 2, 0, W, H, { ...common, mouse: { x: (mx - rcx) / (W / 2), y: -(my - H / 2) / (H / 2) } });
      this.setCSS(sx, la, rb);
    } else {
      // stacked: spider on top, bat below. GL y is bottom-up.
      const sy = c.split * H;
      const ta = sy * c.close, tb = sy * (1 - c.slide);
      const tcy = sy / 2;
      const ba = sy + (H - sy) * c.slide, bb = sy + (H - sy) * (1 - c.close);
      const bcy = sy + (H - sy) / 2;
      this.renderWorld(this.spider, 0, H - tb, W, tb - ta, 0, H - tcy - H / 2, W, H, { ...common, mouse: { x: 0, y: 0 } });
      this.renderWorld(this.bat, 0, H - bb, W, bb - ba, 0, H - bcy - H / 2, W, H, { ...common, mouse: { x: 0, y: 0 } });
      this.setCSS(sy, ta, bb);
    }
    if (!override) this.adapt(dt);
  }

  renderWorld(world, sx, sy, sw, sh, vx, vy, vw, vh, state) {
    world.update(state);
    if (sw < 1 || sh < 1) return;
    const r = this.renderer;
    r.setScissor(sx, sy, sw, sh);
    r.setViewport(vx, vy, vw, vh);
    r.render(world.scene, world.camera);
  }

  setCSS(split, a, b) {
    const rs = document.documentElement.style;
    const sp = Math.round(split);
    if (sp !== this._sp) { this._sp = sp; rs.setProperty('--split', sp + 'px'); }
    const ca = Math.round(a), cb = Math.round(b);
    if (ca !== this._ca || cb !== this._cb) { this._ca = ca; this._cb = cb; rs.setProperty('--close-l', ca + 'px'); rs.setProperty('--close-r', cb + 'px'); }
  }

  /** Adaptive resolution: if frames are consistently slow, lower the pixel ratio. */
  adapt(dt) {
    this.frames++;
    if (dt > 1 / 45) this.slow++;
    if (this.frames >= 90) {
      if (this.slow > 45 && this.pixelRatio > 1) {
        this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize();
      }
      this.frames = 0; this.slow = 0;
    }
  }

  splitPx() { return (this.stacked ? this.H : this.W) * this.cur.split; }
}

export function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
