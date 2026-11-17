// Preloader: counts with real readiness (fonts, worlds built, shaders compiled).
import { h } from '../lib/dom.js';
import { reducedMotion } from '../lib/device.js';

export class Preloader {
  constructor(root, data) {
    this.root = root;
    this.d = data;
    this.target = 0;
    this.shown = 0;
    this.num = h('b', { text: '000%' });
    this.label = h('span', { class: 'pre-label', text: data.text });
    this.count = h('div', { class: 'pre-count mono' }, this.label, this.num);
    this.step = h('div', { class: 'pre-step mono', text: data.steps[0] });
    this.bar = h('i');
    root.append(h('div', { class: 'pre-box' }, this.count, h('div', { class: 'pre-track' }, this.bar), this.step));
    this.t0 = performance.now();
  }

  /** Report readiness (0..1) and the current step index. */
  report(p, stepIndex) {
    this.target = Math.max(this.target, p);
    if (stepIndex != null) this.step.textContent = this.d.steps[Math.min(stepIndex, this.d.steps.length - 1)];
  }

  /** Animate the counter; resolves when it reaches 100% (min duration keeps it cinematic). */
  run(minMs = reducedMotion ? 300 : 1800) {
    return new Promise((resolve) => {
      const loop = (now) => {
        const timeCap = Math.min(1, (now - this.t0) / minMs);
        const goal = Math.min(this.target, timeCap);
        this.shown += (goal - this.shown) * 0.12 + 0.0015;
        if (this.shown > goal) this.shown = goal;
        const v = Math.round(this.shown * 100);
        this.num.textContent = `${String(v).padStart(3, '0')}%`;
        this.bar.style.transform = `scaleX(${this.shown})`;
        if (v >= 100) { this.step.textContent = this.d.steps[this.d.steps.length - 1]; setTimeout(resolve, 260); return; }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
  }

  /** Exit: counter burns into ash, then the black curtain lifts. */
  exit(ash) {
    ash.burst(this.count, { dir: 1, budget: 2600, spread: 0.4 });
    ash.burst(this.step, { dir: 1, budget: 500, spread: 0.3 });
    this.count.style.visibility = 'hidden';
    this.step.style.visibility = 'hidden';
    this.bar.parentElement.style.opacity = '0';
    return new Promise((r) => setTimeout(() => {
      this.root.classList.add('is-done');
      this.root.setAttribute('aria-hidden', 'true');
      setTimeout(r, reducedMotion ? 0 : 500);
    }, reducedMotion ? 0 : 450));
  }
}
