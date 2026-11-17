// EPILOGUE — the closing lines of both collections, revealed one by one.
import { h } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';

export class Epilogue {
  constructor(data) {
    const sm = data.spiderman.map((l) => ({ ...l, hero: 'spiderman' }));
    const bm = data.batman.map((l) => ({ ...l, hero: 'batman' }));
    const rows = [];
    for (let i = 0; i < Math.max(sm.length, bm.length); i++) { if (sm[i]) rows.push(sm[i]); if (bm[i]) rows.push(bm[i]); }
    this.texts = [];
    this.rows = rows.map((r) => {
      const t = h('p', { class: 'ep-text', text: r.text });
      this.texts.push(t);
      return h('li', { class: `ep-row ep-${r.hero}` }, h('p', { class: 'mono ep-speaker fade', text: r.speaker }), t);
    });
    this.finalText = h('p', { class: 'ep-final-text accent-glow', text: data.final.text });
    this.final = h('div', { class: 'ep-final' }, h('p', { class: 'mono ep-speaker fade', text: data.final.speaker }), this.finalText);
    this.el = h('section', { class: 'epilogue', id: 'epilogue', 'aria-label': data.kicker },
      h('p', { class: 'mono ep-kicker' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), data.kicker),
      h('ol', { class: 'ep-list' }, this.rows),
      this.final);
  }

  mount() {
    this.texts.forEach((t) => splitLines(t));
    splitLines(this.finalText);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -18% 0px' });
    [...this.rows, this.final].forEach((r) => io.observe(r));
  }

  heroSide() {
    // accent follows whichever line is nearest the middle of the screen
    const mid = window.innerHeight / 2;
    let best = null, d = Infinity;
    for (const r of this.rows) {
      const b = r.getBoundingClientRect();
      const dd = Math.abs(b.top + b.height / 2 - mid);
      if (dd < d) { d = dd; best = r; }
    }
    return best && best.classList.contains('ep-batman') ? 'bat' : 'spidey';
  }
}
