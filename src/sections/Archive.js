// ARCHIVE — every conversation, as collapsible glass case files.
// Filters: hero (All / Spider-Man / Batman), film dropdown, free-text search across every line.
import { h, debounce } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';
import { conversations, chapterOf, labelOf, shortRef, fmt, site } from '../lib/data.js';

const HEROES = ['spiderman', 'batman'];

export class Archive {
  constructor(data, ctx) {
    this.d = data;
    this.ctx = ctx;
    this.filter = { hero: 'all', film: 'all', q: '' };
    const films = [];
    for (const c of conversations) if (!films.find((f) => f.film === c.film)) films.push({ film: c.film, year: c.year, hero: c.hero });

    // controls
    const radio = (value, label) => {
      const id = `arch-hero-${value}`;
      return h('span', { class: 'seg-item' },
        h('input', { type: 'radio', name: 'arch-hero', id, value, checked: value === 'all', onchange: () => { this.filter.hero = value; this.apply(); } }),
        h('label', { class: 'mono', for: id, text: label }));
    };
    this.select = h('select', { id: 'arch-film', onchange: (e) => { this.filter.film = e.target.value; this.apply(); } },
      h('option', { value: 'all', text: data.allFilms }),
      HEROES.map((hero) => h('optgroup', { label: site.chapter.sides[hero] },
        films.filter((f) => f.hero === hero).map((f) => h('option', { value: f.film, text: `${f.film} (${f.year})` })))));
    this.search = h('input', {
      type: 'search', id: 'arch-q', placeholder: data.searchPlaceholder, autocomplete: 'off', spellcheck: 'false',
      oninput: debounce((e) => { this.filter.q = e.target.value.trim(); this.apply(); }, 160),
    });
    this.status = h('p', { class: 'mono arch-status', role: 'status', 'aria-live': 'polite' });
    this.empty = h('p', { class: 'arch-empty', text: data.empty, hidden: true });

    const controls = h('div', { class: 'arch-controls' },
      h('fieldset', { class: 'seg' }, h('legend', { class: 'sr-only', text: data.filters.legend }),
        radio('all', data.filters.all), radio('spiderman', data.filters.spiderman), radio('batman', data.filters.batman)),
      h('div', { class: 'field' }, h('label', { class: 'mono', for: 'arch-film', text: data.filmLabel }), h('div', { class: 'select-wrap' }, this.select)),
      h('div', { class: 'field grow' }, h('label', { class: 'mono', for: 'arch-q', text: data.searchLabel }), this.search));

    // cards grouped by film, two columns
    this.cards = [];
    this.groups = [];
    this.cols = {};
    const columns = HEROES.map((hero) => {
      const col = h('div', { class: `arch-col arch-col-${hero}` }, h('h3', { class: 'mono arch-col-title', text: data.columns[hero] }));
      this.cols[hero] = col;
      for (const f of films.filter((x) => x.hero === hero)) {
        const list = conversations.filter((c) => c.film === f.film);
        const group = h('div', { class: 'arch-group' }, h('h4', { class: 'arch-film' }, f.film, h('span', { class: 'mono', text: ` ${f.year}` })));
        group.film = f.film; group.hero = hero; group.items = [];
        for (const c of list) {
          const card = this.card(c);
          group.items.push(card);
          group.append(card);
          this.cards.push(card);
        }
        this.groups.push(group);
        col.append(group);
      }
      return col;
    });

    this.l1 = h('span', { class: 'l1', text: data.line1 });
    this.l2 = h('span', { class: 'l2', text: data.line2 });
    this.head = h('header', { class: 'arch-head' },
      h('p', { class: 'pill mono fade' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), data.pill),
      h('h2', { class: 'display arch-title', id: 'archive-title', 'data-focus': '' }, this.l1, ' ', this.l2));
    this.el = h('section', { class: 'archive', id: 'archive', 'aria-labelledby': 'archive-title', dataset: { navTitle: data.pill } },
      this.head, controls, this.status, this.empty, h('div', { class: 'arch-cols' }, columns));
    this.apply();
  }

  card(c) {
    const chId = chapterOf[c.id];
    const lines = c.lines.map((l) => {
      const text = h('span', { class: 'al-text', text: l.text });
      const li = h('li', { class: 'al' },
        h('span', { class: 'mono al-speaker', text: l.speaker }),
        text,
        l.filmQuote ? h('span', { class: 'mono b-badge', text: site.chapter.filmQuote }) : null);
      li.raw = l.text; li.textEl = text;
      return li;
    });
    const tag = chId ? h('a', {
      class: 'mono arch-tag', href: `#chapter-${chId}`, text: fmt(this.d.chapterTag, { id: chId }),
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); this.ctx.navigate(`#chapter-${chId}`); },
    }) : null;
    const details = h('details', { class: 'case glass', dataset: { hero: c.hero } },
      h('summary', {},
        h('span', { class: 'mono case-ref', text: shortRef(c) }),
        h('span', { class: 'case-title', text: c.title }),
        h('span', { class: 'mono case-label', text: labelOf(c) }),
        h('span', { class: 'case-chev', 'aria-hidden': 'true' })),
      h('ol', { class: 'case-lines' }, lines));
    const wrap = h('div', { class: 'case-wrap' }, details, tag);
    wrap.conv = c; wrap.lines = lines; wrap.details = details;
    wrap.hay = `${c.title} ${c.lines.map((l) => `${l.speaker} ${l.text}`).join(' ')}`.toLowerCase();
    details.addEventListener('toggle', () => this.ctx.refresh());
    return wrap;
  }

  apply() {
    const { hero, film, q } = this.filter;
    const ql = q.toLowerCase();
    let n = 0;
    for (const card of this.cards) {
      const c = card.conv;
      const ok = (hero === 'all' || c.hero === hero) && (film === 'all' || c.film === film) && (!ql || card.hay.includes(ql));
      card.hidden = !ok;
      if (ok) n++;
      // highlight matches inside lines
      for (const li of card.lines) {
        const raw = li.raw;
        li.textEl.textContent = '';
        const i = ql ? raw.toLowerCase().indexOf(ql) : -1;
        if (i < 0) li.textEl.textContent = raw;
        else li.textEl.append(raw.slice(0, i), h('mark', { text: raw.slice(i, i + q.length) }), raw.slice(i + q.length));
      }
      if (ql && ok) card.details.open = true;
    }
    for (const g of this.groups) g.hidden = g.items.every((c) => c.hidden);
    for (const hk of HEROES) this.cols[hk].hidden = hero !== 'all' && hero !== hk;
    this.el.classList.toggle('one-col', hero !== 'all');
    this.empty.hidden = n > 0;
    this.status.textContent = fmt(this.d.count, { n, total: this.cards.length });
    this.ctx.refresh?.();
  }

  mount() {
    splitLines(this.l1);
    splitLines(this.l2, { startIndex: +this.l1.dataset.lines || 1 });
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')), { rootMargin: '0px 0px -15% 0px' });
    io.observe(this.head);
  }

  cursorMode() { return ''; }
}
