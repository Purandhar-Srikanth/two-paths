// HERO — split screen. Left: Spider-Man world. Right: Batman world.
// The split follows the mouse (lerped). On scroll the halves slide apart into chapter 01.
import { h, clamp, smooth } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';
import { reducedMotion, isStacked } from '../lib/device.js';
import { makePhoto } from '../lib/photo.js';

export class Hero {
  constructor(data, ctx) {
    this.ctx = ctx;
    this.scene = true;
    this.l1 = h('span', { class: 'l1', text: data.line1 });
    this.l2 = h('span', { class: 'l2', text: data.line2 });
    this.title = h('h1', { class: 'display hero-title rgb' }, this.l1, ' ', this.l2);
    this.copy = h('div', { class: 'hero-copy' },
      h('p', { class: 'pill mono fade' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), data.pill),
      this.title,
      h('p', { class: 'body-sm fade', style: { '--d': '500ms' }, text: data.body }));
    const side = (d, cls) => h('div', { class: `hero-side ${cls} fade`, style: { '--d': '700ms' } },
      h('span', { class: 'mono kicker', text: d.kicker }),
      h('span', { class: 'hero-side-name', text: d.name }),
      h('span', { class: 'mono cap', text: d.caption }));
    // optional user-supplied images, one in each half (see README → Image slots)
    this.photos = [
      makePhoto(data.images?.left, 'spiderman', 'hero-photo'),
      makePhoto(data.images?.right, 'batman', 'hero-photo'),
    ].filter(Boolean);
    this.stage = h('div', { class: 'stage hero-stage' }, this.photos, this.copy, side(data.left, 'left'), side(data.right, 'right'));
    this.el = h('section', { class: 'hero', id: 'hero', 'aria-labelledby': 'hero-title' }, this.stage);
    this.title.id = 'hero-title';
  }

  mount() {
    splitLines(this.l1);
    splitLines(this.l2, { startIndex: +this.l1.dataset.lines || 1 });
  }

  intro() { this.el.classList.add('is-in'); this.photos.forEach((ph) => ph.classList.add('is-in')); }

  update(p) {
    this.p = p;
    const out = smooth(0.08, 0.6, p);
    // photos ride out with their halves as the split opens
    const slide = smooth(0.35, 0.95, p);
    for (const ph of this.photos) {
      const dir = ph.dataset.hero === 'batman' ? 1 : -1;
      ph.style.transform = `translate3d(${dir * slide * 50}vw, 0, 0)`;
      ph.style.opacity = String(1 - slide);
    }
    this.copy.style.transform = `translate3d(0, ${-out * 12}vh, 0)`;
    this.copy.style.opacity = String(1 - out);
    this.copy.style.visibility = out > 0.99 ? 'hidden' : '';
  }

  sceneState(p) {
    const m = this.ctx.sm?.mouse || { x: 0.5 };
    const follow = isStacked() || reducedMotion ? 0 : 1 - smooth(0.05, 0.35, p);
    return {
      mood: 'hero',
      progress: p,
      split: 0.5 + (m.x - 0.5) * 0.34 * follow,
      slide: smooth(0.35, 0.95, p),
      close: 0,
    };
  }

  heroSide() {
    const sm = this.ctx.sm;
    if (!sm || sm.stacked) return 'spidey';
    return sm.mouse.x * sm.W < sm.splitPx() ? 'spidey' : 'bat';
  }

  fx(p) { return { halftone: p < 0.5, grain: p < 0.5, split: p < 0.3 }; }
}
