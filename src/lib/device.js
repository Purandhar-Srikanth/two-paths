// Device + preference detection, shared by every module.
const mq = (q) => window.matchMedia(q);

// `?reduced` forces the reduced-motion experience in development, for testing.
export const reducedMotion = mq('(prefers-reduced-motion: reduce)').matches
  || (import.meta.env.DEV && /[?&]reduced/.test(location.search));
export const finePointer = mq('(pointer: fine)').matches && mq('(hover: hover)').matches;
export const isStacked = () => window.innerWidth < 768;

const cores = navigator.hardwareConcurrency || 8;
const mem = navigator.deviceMemory || 8;
const smallScreen = window.innerWidth < 768 || !finePointer;

/** 1 = full particle budgets, 0.5 = mobile / low-end */
export const quality = smallScreen || cores <= 4 || mem <= 4 ? 0.5 : 1;
export const maxDPR = 1.75;
export const DPR = Math.min(window.devicePixelRatio || 1, maxDPR);
