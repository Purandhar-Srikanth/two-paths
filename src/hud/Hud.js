// Persistent HUD: brackets, nav, live readouts, SEQ counter, progress, locating overlay.
import { h, clamp } from '../lib/dom.js';
import { reducedMotion } from '../lib/device.js';

const corner = (cls) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 26 26');
  svg.setAttribute('class', cls);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M1 25 V1 H25');
  svg.append(p);
  return svg;
};

export class Hud {
  constructor(root, data, { onNavigate }) {
    this.d = data;
    this.hero = 'spidey';
    this.light = false;
    this.onNavigate = onNavigate;

    const navLink = (item, cls) => h('a', {
      class: `mono ${cls}`, href: item.target, text: item.label,
      onclick: (e) => { e.preventDefault(); onNavigate(item.target); },
    });

    this.brackets = h('div', { class: 'hud-brackets', 'aria-hidden': 'true' },
      corner('tl'), corner('tr'), corner('bl'), corner('br'));

    const header = h('header', { class: 'hud-el hud-nav' },
      h('a', { class: 'mono hud-brand', href: '#main', onclick: (e) => { e.preventDefault(); onNavigate(0); } },
        h('span', { class: 'dot', 'aria-hidden': 'true' }), data.brand),
      h('nav', { class: 'hud-links', 'aria-label': data.navLabel }, data.nav.map((n) => navLink(n, ''))),
      navLink(data.engage, 'hud-engage'));

    this.labelText = h('span', { text: data.sceneLabel.spidey });
    this.readName = h('span');
    this.readVal = h('b');
    this.seqVal = h('b', { text: '001' });
    this.diag = h('span');
    this.progressBar = h('i');
    this.railThumb = h('i');

    const deco = h('div', { 'aria-hidden': 'true' },
      h('div', { class: 'hud-el hud-label mono' }, h('span', { class: 'bar' }), this.labelText),
      h('div', { class: 'hud-el hud-readout mono' }, this.readName, ' ', this.readVal),
      h('div', { class: 'hud-el hud-bottom hud-seq mono' }, `${data.seq.prefix} `, this.seqVal, ` / ${String(data.seq.total).padStart(3, '0')}`),
      h('div', { class: 'hud-el hud-bottom hud-diag mono' }, h('span', { class: 'blink', text: '● ' }), this.diag),
      h('div', { class: 'hud-el hud-bottom hud-scroll mono', text: data.scroll }),
      h('div', { class: 'hud-el hud-progress' }, this.progressBar),
      h('div', { class: 'hud-el hud-rail' }, this.railThumb));

    // locating overlay
    this.locTitle = h('span', { class: 'ttl' });
    this.locPct = h('span', { text: '000%' });
    this.locCoords = h('span');
    this.locBar = h('i');
    this.locate = h('div', { class: 'hud-locate mono', 'aria-hidden': 'true' },
      h('div', { class: 'box' },
        h('div', { class: 'ring' }),
        h('div', { class: 'row' }, h('span', { text: data.locating }), this.locPct),
        h('div', { class: 'track' }, this.locBar),
        h('div', { class: 'row' }, this.locTitle, this.locCoords)));
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });

    root.append(this.brackets, header, deco, this.live);
    document.body.append(this.locate);

    this.setHero('spidey', true);
    this.flickerT = 0;
  }

  drawIn() { requestAnimationFrame(() => this.brackets.classList.add('is-drawn')); }

  setHero(hero, force) {
    if (hero === this.hero && !force) return;
    this.hero = hero;
    document.documentElement.dataset.hero = hero;
    const d = this.d;
    this.labelText.textContent = d.sceneLabel[hero];
    this.readName.textContent = d.readout[hero][0];
    this.readBase = d.readout[hero][1];
    this.readUnit = d.readout[hero][2];
    this.diag.textContent = d.diagnostic[hero];
    this.renderReadout(this.readBase);
  }

  setLight(on) {
    if (on === this.light) return;
    this.light = on;
    document.documentElement.classList.toggle('is-light', on);
  }

  renderReadout(v) {
    const digits = this.hero === 'bat' ? 2 : 1;
    const s = v.toFixed(digits);
    this.readVal.textContent = (this.hero === 'bat' ? s.padStart(5, '0') : s) + this.readUnit;
  }

  /** p: progress of current pinned scene 0..1 */
  setSeq(p) {
    const n = 1 + Math.round(clamp(p) * (this.d.seq.total - 1));
    if (n !== this._seq) { this._seq = n; this.seqVal.textContent = String(n).padStart(3, '0'); }
  }

  setProgress(p) {
    this.progressBar.style.transform = `scaleX(${p})`;
    this.railThumb.style.top = `${p * 86}%`;
  }

  tick(dt) {
    if (reducedMotion) return;
    this.flickerT += dt;
    if (this.flickerT > 0.14) {
      this.flickerT = 0;
      const jitter = (Math.random() - 0.5) * (this.hero === 'bat' ? 0.18 : 0.6);
      this.renderReadout(Math.max(0, this.readBase + jitter));
    }
  }

  announce(msg) { this.live.textContent = msg; }

  /** Short "LOCATING…" sequence. Resolves when the screen is covered. */
  runLocate(title) {
    this.locTitle.textContent = title;
    this.locate.classList.add('is-on');
    const dur = reducedMotion ? 200 : 1100;
    const t0 = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const p = clamp((now - t0) / dur);
        this.locPct.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
        this.locBar.style.transform = `scaleX(${p})`;
        this.locCoords.textContent = `${(40.7 + Math.random() * 0.01).toFixed(4)}N ${(73.9 + Math.random() * 0.01).toFixed(4)}W`;
        if (p < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  endLocate() { this.locate.classList.remove('is-on'); }
}
