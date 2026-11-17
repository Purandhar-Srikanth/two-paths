// Custom cursor: dot + ring. Ring becomes a web reticle over Spider-Man halves,
// a thin searchlight circle over Batman halves.
import { finePointer, reducedMotion } from '../lib/device.js';

export class Cursor {
  constructor(el) {
    this.el = el;
    this.enabled = finePointer;
    if (!this.enabled) return;
    this.dot = el.querySelector('.c-dot');
    this.ring = el.querySelector('.c-ring');
    this.x = this.y = this.rx = this.ry = -100;
    this.mode = '';
    document.documentElement.classList.add('has-cursor');
    window.addEventListener('pointermove', (e) => {
      this.x = e.clientX; this.y = e.clientY;
      const t = e.target;
      const hover = !!(t && t.closest && t.closest('a, button, summary, input, select, label, [role="button"]'));
      el.classList.toggle('is-hover', hover);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { this.x = this.y = -100; });
  }

  setMode(mode) {
    if (!this.enabled || mode === this.mode) return;
    this.mode = mode;
    this.el.dataset.mode = mode;
  }

  tick() {
    if (!this.enabled) return;
    const k = reducedMotion ? 1 : 0.18;
    this.rx += (this.x - this.rx) * k;
    this.ry += (this.y - this.ry) * k;
    this.dot.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
    this.ring.style.transform = `translate3d(${this.rx}px, ${this.ry}px, 0)`;
  }
}
