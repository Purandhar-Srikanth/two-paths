// THE GIRL — white dissolve interlude. One line at a time; each burns into ash before the next.
import { h, clamp, smooth } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';
import { reducedMotion } from '../lib/device.js';

export class GirlInterlude {
  constructor(data, ctx) {
    this.ctx = ctx;
    this.scene = true;
    this.n = data.lines.length;
    this.lines = data.lines.map((t, i) => h('p', { class: 'gi-line', text: t, style: { '--n': i } }));
    this.count = h('span', { class: 'mono gi-count', 'aria-hidden': 'true' });
    this.stage = h('div', { class: 'stage gi-stage' },
      h('p', { class: 'mono gi-kicker' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), data.kicker),
      h('div', { class: 'gi-lines' }, this.lines),
      this.count);
    this.el = h('section', { class: 'interlude', id: 'interlude', 'aria-label': data.kicker, dataset: { navTitle: data.kicker } }, this.stage);
    if (!reducedMotion) this.el.style.height = `${100 + this.n * 42}vh`;
    this.i = -1;
  }

  mount() {
    this.lines.forEach((l) => splitLines(l));
    if (reducedMotion) {
      this.el.classList.add('is-static');
      const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')), { rootMargin: '0px 0px -12% 0px' });
      this.lines.forEach((l) => io.observe(l));
    }
  }

  entryOffset() { return 0; }

  update(p) {
    if (reducedMotion) return;
    const i = clamp(Math.floor(((p - 0.05) / 0.88) * this.n), -1, this.n - 1);
    if (i === this.i) return;
    const prev = this.i;
    this.i = i;
    this.lines.forEach((l, k) => {
      if (k === i) { l.classList.remove('is-gone'); l.classList.add('is-in'); }
      else if (k === prev && i > prev && !this.ctx.jumping) {
        // forward: burn the previous line into ash
        this.ctx.ash.burst(l, { dir: k % 2 ? 1 : -1, budget: 3600, spread: 0.6 });
        l.classList.add('is-gone'); l.classList.remove('is-in');
      } else { l.classList.remove('is-in'); l.classList.remove('is-gone'); }
    });
    this.count.textContent = i >= 0 ? `${String(i + 1).padStart(2, '0')} / ${String(this.n).padStart(2, '0')}` : '';
  }

  sceneState(p) {
    return { mood: 'C', progress: p, split: 0.5, slide: 0, close: Math.max(1 - smooth(0, 0.05, p), smooth(0.95, 1, p)) };
  }

  heroSide() { return this.i >= 0 && this.i % 2 ? 'bat' : 'spidey'; }
  light() { return true; }
  fx() { return {}; }
}
