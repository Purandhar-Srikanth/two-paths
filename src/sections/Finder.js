// "WHAT ARE YOU GOING THROUGH?" — glass buttons that locate the chapter that answers it.
import { h } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';
import { chapters } from '../lib/data.js';

export class Finder {
  constructor(data, ctx) {
    this.ctx = ctx;
    this.l1 = h('span', { class: 'l1', text: data.line1 });
    this.l2 = h('span', { class: 'l2', text: data.line2 });
    const titleId = 'finder-title';
    this.buttons = data.options.map((o, i) => {
      const ch = chapters.find((c) => c.id === o.chapter);
      return h('button', {
        class: 'finder-btn glass', type: 'button', style: { '--d': `${i * 60}ms` },
        'aria-describedby': `finder-to-${o.chapter}`,
        onclick: () => ctx.navigate(`#chapter-${o.chapter}`, { title: `CH ${ch.id} — ${ch.title}` }),
      },
      h('span', { class: 'mono fb-num', text: `→ ${o.chapter}` }),
      h('span', { class: 'fb-label', text: o.label }),
      h('span', { class: 'mono fb-to', id: `finder-to-${o.chapter}`, text: ch.title }));
    });
    this.grid = h('div', { class: 'finder-grid', role: 'group', 'aria-labelledby': titleId }, this.buttons);
    this.grid.addEventListener('keydown', (e) => this.keys(e));
    this.head = h('header', { class: 'finder-head' },
      h('p', { class: 'pill mono fade' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), data.pill),
      h('h2', { class: 'display finder-title', id: titleId, 'data-focus': '' }, this.l1, ' ', this.l2),
      h('p', { class: 'body-sm fade', style: { '--d': '400ms' }, text: data.body }));
    this.el = h('section', { class: 'finder', id: 'finder', 'aria-labelledby': titleId, dataset: { navTitle: data.pill } }, this.head, this.grid);
  }

  mount() {
    splitLines(this.l1);
    splitLines(this.l2, { startIndex: +this.l1.dataset.lines || 1 });
    this.io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting || e.target.classList.contains('is-in'))), { rootMargin: '0px 0px -15% 0px' });
    this.io.observe(this.head);
    this.io.observe(this.grid);
  }

  /** Arrow-key navigation across the button grid. */
  keys(e) {
    const i = this.buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const cols = getComputedStyle(this.grid).gridTemplateColumns.split(' ').length;
    const map = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -i, End: this.buttons.length - 1 - i };
    if (!(e.key in map)) return;
    e.preventDefault();
    const n = Math.min(this.buttons.length - 1, Math.max(0, i + map[e.key]));
    this.buttons[n].focus();
  }

  cursorMode() { return ''; }
}
