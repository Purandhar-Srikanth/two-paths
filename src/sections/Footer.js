// FOOTER — the two film quotes in giant glowing type, then the disclaimer.
import { h } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';

export class Footer {
  constructor(data, ctx) {
    this.quoteTexts = [];
    const quotes = data.quotes.map((q) => {
      const t = h('p', { class: 'fq-text', text: q.text });
      this.quoteTexts.push(t);
      return h('figure', { class: `fq fq-${q.hero}` },
        h('span', { class: 'mono b-badge fq-badge', text: q.label }),
        h('blockquote', {}, t),
        h('figcaption', { class: 'mono fq-source', text: `— ${q.source}` }));
    });
    this.quotes = quotes;
    this.el = h('footer', { class: 'site-footer', id: 'footer' },
      h('div', { class: 'fq-wrap' }, quotes),
      h('div', { class: 'foot-bottom' },
        h('div', { class: 'mono disclaimer' }, data.disclaimer.map((l) => h('p', { text: l }))),
        h('p', { class: 'mono foot-credit', text: data.credit }),
        h('button', { class: 'mono foot-top', type: 'button', text: data.top, onclick: () => ctx.navigate(0) })));
  }

  mount() {
    this.quoteTexts.forEach((t) => splitLines(t));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -12% 0px' });
    this.quotes.forEach((q) => io.observe(q));
  }

  heroSide() {
    const b = this.quotes[1].getBoundingClientRect();
    return b.top < window.innerHeight * 0.55 ? 'bat' : 'spidey';
  }
}
