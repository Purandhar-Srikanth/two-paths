// Splits an element's text into visual lines wrapped in masks:
// <span class="line"><span class="line-in" style="--i:n">…</span></span>
// Words stay real text so screen readers read the sentence normally.
import { debounce } from './dom.js';

const registry = new Set();

export function splitLines(el, { startIndex = 0 } = {}) {
  if (!el.dataset.text) el.dataset.text = el.textContent.trim();
  el.dataset.splitStart = startIndex;
  build(el);
  registry.add(el);
  return el;
}

function build(el) {
  const text = el.dataset.text;
  const start = +el.dataset.splitStart || 0;
  const words = text.split(/\s+/);
  el.textContent = '';
  const spans = words.map((w, i) => {
    const s = document.createElement('span');
    s.textContent = w;
    s.style.display = 'inline-block';
    el.append(s);
    if (i < words.length - 1) el.append(' ');
    return s;
  });
  // group by offsetTop
  const lines = [];
  let top = null;
  for (const s of spans) {
    const t = s.offsetTop;
    if (top === null || Math.abs(t - top) > 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(s.textContent);
  }
  el.textContent = '';
  lines.forEach((ws, i) => {
    const line = document.createElement('span');
    line.className = 'line';
    const inner = document.createElement('span');
    inner.className = 'line-in';
    inner.style.setProperty('--i', i + start);
    inner.textContent = ws.join(' ');
    line.append(inner);
    el.append(line);
    if (i < lines.length - 1) el.append(' ');
  });
  el.dataset.lines = lines.length;
}

export function resplitAll() {
  for (const el of registry) if (el.isConnected) build(el);
}

window.addEventListener('resize', debounce(() => {
  if (window.innerWidth === resplitAll._w) return; // ignore mobile URL-bar height changes
  resplitAll._w = window.innerWidth;
  resplitAll();
}, 200));
resplitAll._w = window.innerWidth;
