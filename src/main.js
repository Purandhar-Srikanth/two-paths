// Boot: Lenis + GSAP ScrollTrigger sync, preloader, section registry, render loop.
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/sections.css';
import './styles/pages.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { site, chapters } from './lib/data.js';
import { reducedMotion } from './lib/device.js';
import { clamp, debounce } from './lib/dom.js';
import { Hud } from './hud/Hud.js';
import { Cursor } from './hud/Cursor.js';
import { AshDissolve } from './scenes/AshDissolve.js';
import { SceneManager, supportsWebGL } from './scenes/SceneManager.js';
import { Preloader } from './sections/Preloader.js';
import { Hero } from './sections/Hero.js';
import { Chapter } from './sections/Chapter.js';
import { GirlInterlude } from './sections/GirlInterlude.js';
import { Finder } from './sections/Finder.js';
import { Archive } from './sections/Archive.js';
import { Epilogue } from './sections/Epilogue.js';
import { Footer } from './sections/Footer.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s) => document.querySelector(s);
const root = document.documentElement;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

$('#skip-link').textContent = site.meta.skip;

const ash = new AshDissolve($('#ash'));
const cursor = new Cursor($('#cursor'));
let lenis = null;
let sm = null;
let ready = false;

const ctx = {
  site, ash,
  get sm() { return sm; },
  get lenis() { return lenis; },
  jumping: false,
  navigate: (t, o) => navigate(t, o),
  refresh: () => { if (ready) measureSoon(); },
};

const hud = new Hud($('#hud'), site.hud, { onNavigate: (t) => navigate(t) });
ctx.hud = hud;
const pre = new Preloader($('#preloader'), site.preloader);
hud.drawIn();

/* ---------------- sections ---------------- */
const sections = [];
const hero = new Hero(site.hero, ctx);
sections.push(hero);
for (const ch of chapters) {
  sections.push(new Chapter(ch, ctx));
  if (ch.id === '04') sections.push(new GirlInterlude(site.interlude, ctx));
}
sections.push(new Finder(site.finder, ctx), new Archive(site.archive, ctx), new Epilogue(site.epilogue, ctx), new Footer(site.footer, ctx));

/* ---------------- layout measurement ---------------- */
function measure() {
  for (const s of sections) { s.top = s.el.offsetTop; s.height = s.el.offsetHeight; }
  ctx.docH = document.documentElement.scrollHeight;
  ScrollTrigger.refresh();
}
const measureSoon = debounce(measure, 120);

/* ---------------- navigation ---------------- */
async function navigate(target, { focus = true, title } = {}) {
  let el = null, y = 0;
  if (typeof target === 'string') {
    el = document.querySelector(target);
    if (!el) return;
    const sec = sections.find((s) => s.el === el);
    y = el.offsetTop + (sec?.entryOffset ? sec.entryOffset() : 0);
  }
  const cur = lenis ? lenis.scroll : window.scrollY;
  const far = Math.abs(y - cur) > window.innerHeight * 2.5;
  const go = (immediate) => {
    if (lenis) lenis.scrollTo(y, { immediate, duration: immediate ? 0 : 1.6, force: true });
    else window.scrollTo({ top: y, behavior: 'auto' });
  };
  if (far) {
    await hud.runLocate(title || (el?.dataset.navTitle ?? ''));
    ctx.jumping = true;
    // land just above the target, then glide the last stretch
    const pre = Math.max(0, y - window.innerHeight * 0.6);
    if (lenis) lenis.scrollTo(pre, { immediate: true, force: true }); else window.scrollTo(0, pre);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    ctx.jumping = false;
    hud.endLocate();
    go(false);
  } else go(reducedMotion);
  if (focus && el) {
    const f = el.querySelector('[data-focus]') || el;
    if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1');
    setTimeout(() => f.focus({ preventScroll: true }), lenis ? 900 : 0);
  }
  if (el?.dataset.navTitle) hud.announce(el.dataset.navTitle);
}

/* ---------------- frame loop ---------------- */
let active = null;
let lastY = 0;
const fxState = {};
function setFx(fx = {}) {
  for (const k of ['halftone', 'grain', 'letterbox', 'split', 'blur']) {
    const on = !!fx[k];
    if (fxState[k] !== on) { fxState[k] = on; root.classList.toggle(`fx-on-${k}`, on); }
  }
}

function loop(time, deltaMs) {
  const dt = Math.min(deltaMs / 1000, 1 / 20);
  if (lenis) lenis.raf(time * 1000);
  const y = lenis ? lenis.scroll : window.scrollY;
  const H = window.innerHeight;
  if (Math.abs(y - lastY) > H * 1.5) ctx.jumping = true;
  lastY = y;

  let cur = null, curP = 0;
  const mid = y + H * 0.5;
  for (const s of sections) {
    const visible = y + H > s.top && y < s.top + s.height;
    const near = y + H * 2 > s.top && y - H < s.top + s.height;
    if (near !== s.near) { s.near = near; s.el.classList.toggle('is-near', near); }
    const p = clamp((y - s.top) / Math.max(1, s.height - H));
    if (visible && s.update) s.update(p, dt);
    if (!cur && mid >= s.top && mid < s.top + s.height) { cur = s; curP = p; }
  }
  if (cur !== active) { active?.onLeave?.(); cur?.onEnter?.(); active = cur; }

  if (cur?.scene && sm) sm.set({ active: true, ...cur.sceneState(curP) });
  else if (sm) sm.set({ active: false });

  hud.setSeq(curP);
  hud.setProgress(clamp(y / Math.max(1, (ctx.docH || 1) - H)));
  hud.setHero(cur?.heroSide ? cur.heroSide(curP) : hud.hero);
  hud.setLight(!!cur?.light?.(curP));
  setFx(cur?.fx ? cur.fx(curP) : {});
  if (cursor.enabled) {
    let mode = '';
    if (cur?.scene && sm && !sm.stacked) mode = (sm.mouse.x * sm.W < sm.splitPx()) ? 'web' : 'light';
    else if (cur?.cursorMode) mode = cur.cursorMode();
    cursor.setMode(mode);
  }

  sm?.frame(time, dt);
  ash.tick(dt);
  cursor.tick();
  hud.tick(dt);
  ctx.jumping = false;
}

/* ---------------- boot ---------------- */
async function boot() {
  if (import.meta.env.DEV) console.info(`[two-paths] boot at ${Math.round(performance.now())}ms`);
  pre.report(0.04, 0);
  const fast = import.meta.env.DEV && /[?&]fast/.test(location.search); // dev-only: skip the intro count
  const counting = fast ? Promise.resolve() : pre.run();
  const fonts = [
    '800 100px "Inter Tight"', '600 40px "Inter Tight"', '400 16px "Inter"', '500 16px "Inter"', '500 11px "JetBrains Mono"',
  ].map((f) => document.fonts.load(f).catch(() => null));
  await Promise.race([Promise.all(fonts).then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 4000))]);
  pre.report(0.3, 1);
  if (import.meta.env.DEV) console.info(`[two-paths] fonts ready at ${Math.round(performance.now())}ms`);

  const main = $('#main');
  for (const s of sections) main.append(s.el);
  for (const s of sections) s.mount?.();
  ready = true;
  measure();
  new ResizeObserver(measureSoon).observe(main);
  window.addEventListener('resize', measureSoon);

  if (supportsWebGL()) {
    try { sm = new SceneManager($('#gl')); await sm.init((f, i) => pre.report(0.3 + f * 0.7, i + 1)); }
    catch (e) { console.warn('WebGL unavailable, falling back.', e); sm = null; root.classList.add('no-webgl'); }
  } else root.classList.add('no-webgl');
  pre.report(1, 5);

  if (!reducedMotion) {
    lenis = new Lenis({ duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    lenis.stop();
  }
  gsap.ticker.add(loop);
  gsap.ticker.lagSmoothing(0);

  await counting;
  await pre.exit(ash);
  root.classList.remove('is-loading');
  lenis?.start();
  measure();
  hero.intro();
  if (sm) gsap.to(sm.target, { intro: 1, duration: reducedMotion ? 0 : 2.6, ease: 'expo.out' });

  if (import.meta.env.DEV) window.__tp = { sm, lenis, sections, hud, ash };

  // deep links (#chapter-03 etc.)
  if (location.hash && document.querySelector(location.hash)) navigate(location.hash, { focus: false });
}

boot();
