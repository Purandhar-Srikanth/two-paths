// Optional user-supplied images ("image slots").
// Data shape: { "src": "/images/ch01-spiderman.jpg", "alt": "Description of the image", "credit": "Your name / licence",
//               "position": "50% 40%",    // optional focal point for the crop
//               "shape": "wide" }         // optional 4:3 slot for images with two subjects
// Files live in /public/images. Only use images you own or have permission to use.
// A missing or broken file removes its slot quietly, so the procedural scene shows instead.
import { h } from './dom.js';

export function makePhoto(spec, hero, cls = '') {
  if (!spec || !spec.src) return null;
  const img = h('img', {
    src: spec.src, alt: spec.alt || '', loading: 'lazy', decoding: 'async', draggable: 'false',
  });
  // optional "shape": "wide" gives a 4:3 slot with an oval fade, for images with two subjects
  const shape = spec.shape === 'wide' ? ' photo-wide' : '';
  const fig = h('figure', { class: `photo photo-${hero}${shape} ${cls}`, dataset: { hero } },
    h('div', { class: 'photo-frame' }, img, h('span', { class: 'photo-rim', 'aria-hidden': 'true' })),
    spec.credit ? h('figcaption', { class: 'mono photo-credit', text: spec.credit }) : null);
  // optional focal point for the crop, e.g. "80% 40%" (x y), like CSS object-position
  if (spec.position) img.style.objectPosition = spec.position;
  img.addEventListener('error', () => fig.remove(), { once: true });
  img.addEventListener('load', () => fig.classList.add('is-loaded'), { once: true });
  fig.img = img;
  return fig;
}
