// CHAPTER ENGINE — a pinned (sticky) side-by-side chapter.
// Phases over scroll progress p (0..1):
//   0.00–0.12  number + title appear big, then burn to ash
//   0.15–0.80  lines appear one by one as glass bubbles, alternating Spider-Man / Batman
//   0.82–1.00  the split closes, both worlds blur, the lesson appears with accent glow
import { h, clamp, smooth } from '../lib/dom.js';
import { splitLines } from '../lib/splitLines.js';
import { byId, labelOf, site } from '../lib/data.js';
import { reducedMotion, isStacked } from '../lib/device.js';
import { makePhoto } from '../lib/photo.js';

const T_TITLE = 0.12, D0 = 0.15, D1 = 0.8, L0 = 0.84;
const HERO_KEY = { spiderman: 'spidey', batman: 'bat' };

export class Chapter {
  constructor(ch, ctx) {
    this.ch = ch;
    this.ctx = ctx;
    this.scene = true;
    this.mood = ch.scene;
    const ui = site.chapter;
    const sm = ch.spiderman.map((id) => byId[id]);
    const bm = ch.batman.map((id) => byId[id]);

    // interleave the two conversations so they answer each other
    const flat = (convs, hero) => convs.flatMap((c) => c.lines.map((l, i) => ({ ...l, conv: c, hero, first: i === 0 })));
    const a = flat(sm, 'spiderman'), b = flat(bm, 'batman');
    this.items = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) this.items.push(a[i]);
      if (b[i]) this.items.push(b[i]);
    }
    this.N = this.items.length;

    const idBase = `chapter-${ch.id}`;
    // --- title block
    this.l1 = h('span', { class: 'l1', text: `${ui.word} ${ch.id}` });
    this.l2 = h('span', { class: 'l2', text: ch.title });
    this.titleH = h('h2', { class: 'display ch-title rgb', id: `${idBase}-title`, 'data-focus': '' }, this.l1, ' ', this.l2);
    this.head = h('header', { class: 'ch-head' },
      h('p', { class: 'pill mono fade' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), `${ui.word} ${ch.id} // ${ui.moods[ch.scene]}`),
      this.titleH,
      h('p', { class: 'body-sm ch-sub fade', style: { '--d': '450ms' } },
        h('span', { class: 'mono s-sm', text: ui.sides.spiderman }), ' ', sm.map((c) => c.title).join(' / '), h('br'),
        h('span', { class: 'mono s-bm', text: ui.sides.batman }), ' ', bm.map((c) => c.title).join(' / ')));

    // --- floating glass quote card (the closing line of the first Spider-Man conversation)
    const q = sm[0].lines[sm[0].lines.length - 1];
    this.card = h('figure', { class: 'ch-card glass fade', 'aria-hidden': 'true', style: { '--d': '650ms' } },
      h('div', { class: 'mono card-top', text: `${ch.id} — ${ch.title}` }),
      h('blockquote', { text: q.text }),
      h('figcaption', { class: 'mono card-foot' }, h('span', { text: q.speaker }), h('span', { text: `${sm[0].film} — ${sm[0].year}` })));

    // --- labels at the top of each half
    const label = (hero) => {
      const t = h('span', { class: 'lab-text' });
      const el = h('div', { class: `ch-label mono ch-label-${hero}`, 'aria-hidden': 'true' },
        h('span', { class: 'lab-side', text: ui.sides[hero] }), t);
      el.t = t;
      return el;
    };
    this.labS = label('spiderman');
    this.labB = label('batman');
    this.labS.t.textContent = labelOf(sm[0]);
    this.labB.t.textContent = labelOf(bm[0]);

    // --- the conversation feed (real text, in reading order)
    this.bubbles = this.items.map((it) => h('li', { class: 'bubble', dataset: { hero: it.hero } },
      it.first ? h('span', { class: 'sr-only', text: `${labelOf(it.conv)}.` }) : null,
      h('div', { class: 'b-meta' },
        h('span', { class: 'mono b-speaker', text: it.speaker }),
        it.filmQuote ? h('span', { class: 'mono b-badge', text: ui.filmQuote }) : null),
      h('p', { class: 'b-text', text: it.text })));
    this.feed = h('ol', { class: 'ch-feed', 'aria-label': `${ui.feedLabel} — ${ch.title}` }, this.bubbles);
    this.feedWrap = h('div', { class: 'ch-feed-wrap' }, this.feed);

    // --- lesson
    this.lessonText = h('p', { class: 'ch-lesson-text accent-glow', text: ch.lesson });
    this.lesson = h('div', { class: 'ch-lesson' },
      h('p', { class: 'mono ch-lesson-kicker fade', text: `${ui.lessonKicker} // ${ch.id}` }),
      this.lessonText);

    // --- optional user-supplied images, one per half, sitting on the subject
    this.photos = [
      makePhoto(ch.images?.spiderman, 'spiderman', 'ch-photo'),
      makePhoto(ch.images?.batman, 'batman', 'ch-photo'),
    ].filter(Boolean);

    this.stage = h('div', { class: 'stage ch-stage' }, this.photos, this.head, this.card, this.labS, this.labB, this.feedWrap, this.lesson);
    this.el = h('section', {
      class: `chapter mood-${ch.scene}`, id: idBase, 'aria-labelledby': `${idBase}-title`,
      dataset: { navTitle: `CH ${ch.id} — ${ch.title}` },
    }, this.stage);

    // scroll length: ~250vh for a 10-line chapter, longer for longer conversations
    this.distVh = 130 + this.N * 12;
    if (!reducedMotion) this.el.style.height = `${100 + this.distVh}vh`;

    this.k = -1;
    this.state = { title: false, burnt: false, lesson: false };
  }

  mount() {
    splitLines(this.l1);
    splitLines(this.l2, { startIndex: +this.l1.dataset.lines || 1 });
    splitLines(this.lessonText);
    if (reducedMotion) {
      this.el.classList.add('is-static');
      this.io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')), { rootMargin: '0px 0px -10% 0px' });
      [this.head, this.lesson, ...this.bubbles].forEach((n) => this.io.observe(n));
      this.head.classList.add('is-in');
      this.bubbles.forEach((b) => b.classList.add('is-in'));
      this.photos.forEach((ph) => ph.classList.add('is-in'));
    }
  }

  entryOffset() { return Math.max(0, this.height - window.innerHeight) * 0.035; }

  update(p) {
    if (reducedMotion) return;
    this.p = p;
    const ctx = this.ctx;
    const near = this.top - (ctx.lenis ? ctx.lenis.scroll : window.scrollY) < window.innerHeight * 0.35;
    const showPhotos = near && p > 0.04 && p <= L0;
    if (showPhotos !== this.state.photos) { this.state.photos = showPhotos; this.photos.forEach((ph) => ph.classList.toggle('is-in', showPhotos)); }

    // ---- title: reveal, then burn to ash on the way in
    const wantTitle = near && p < T_TITLE;
    if (wantTitle && !this.state.title) {
      this.state.title = true;
      this.state.burnt = false;
      this.head.classList.remove('is-burnt');
      this.card.classList.remove('is-burnt');
      this.head.classList.add('is-in');
      this.card.classList.add('is-in');
    } else if (!wantTitle && this.state.title) {
      this.state.title = false;
      if (p >= T_TITLE && !ctx.jumping) {
        ctx.ash.burst(this.titleH, { dir: this.mood === 'B' ? -1 : 1, budget: 4200 });
        this.state.burnt = true;
        this.head.classList.add('is-burnt');
        this.card.classList.add('is-burnt');
      }
      this.head.classList.remove('is-in');
      this.card.classList.remove('is-in');
    }

    // ---- bubbles
    const k = clamp(Math.ceil(((p - D0) / (D1 - D0)) * this.N), 0, this.N);
    if (k !== this.k) this.setBubbles(k);

    const talk = p > T_TITLE && p <= L0;
    if (talk !== this.state.talk) { this.state.talk = talk; this.el.classList.toggle('is-talk', talk); }

    // ---- lesson
    const wantLesson = p > L0;
    if (wantLesson !== this.state.lesson) {
      this.state.lesson = wantLesson;
      // images burn into ash as the lesson arrives, and come back if you scroll up
      for (const ph of this.photos) {
        if (!ph.isConnected) continue;
        if (wantLesson && !ctx.jumping && ph.classList.contains('is-loaded')) ctx.ash.burstImage(ph.img, { dir: ph.dataset.hero === 'batman' ? 1 : -1 });
        ph.classList.toggle('is-burnt', wantLesson);
      }
      this.el.classList.toggle('is-lesson', wantLesson);
      this.lesson.classList.toggle('is-in', wantLesson);
    }
  }

  setBubbles(k) {
    this.k = k;
    const stacked = isStacked();
    const keep = stacked ? 3 : 5;
    this.bubbles.forEach((b, i) => {
      b.classList.toggle('is-in', i < k);
      b.classList.toggle('is-dim', i < k - 2);
      b.classList.toggle('is-old', i < k - keep);
    });
    // scroll the feed so the newest bubble sits on the baseline
    const stageH = this.stage.clientHeight;
    const base = stageH * (stacked ? 0.86 : 0.8);
    const last = this.bubbles[Math.max(0, k - 1)];
    const bottom = k ? last.offsetTop + last.offsetHeight : 0;
    this.feed.style.transform = `translate3d(0, ${Math.round(base - bottom)}px, 0)`;

    // labels follow the conversation that is currently speaking on each side
    const lastOf = (hero) => { for (let i = k - 1; i >= 0; i--) if (this.items[i].hero === hero) return this.items[i].conv; return null; };
    const cs = lastOf('spiderman'), cb = lastOf('batman');
    if (cs) this.labS.t.textContent = labelOf(cs);
    if (cb) this.labB.t.textContent = labelOf(cb);
    this.lastHero = k ? HERO_KEY[this.items[k - 1].hero] : null;
  }

  sceneState(p) {
    const open = smooth(0.0, 0.1, p);
    const shut = smooth(0.8, 0.92, p);
    return { mood: this.mood, progress: p, split: 0.5, slide: 0, close: Math.max(1 - open, shut) };
  }

  heroSide(p) {
    if (p > L0) return this.lastHero || 'spidey';
    return this.lastHero && p > D0 ? this.lastHero : 'spidey';
  }

  light() { return this.mood === 'C'; }

  fx(p) {
    const mid = p > 0.08 && p < 0.82;
    return {
      halftone: mid && this.mood !== 'C',
      grain: mid && this.mood !== 'C',
      letterbox: mid && this.mood === 'B',
      split: mid,
      blur: p > 0.82,
    };
  }

  onEnter() { if (!reducedMotion) this.setBubbles(this.k < 0 ? 0 : this.k); }
}
