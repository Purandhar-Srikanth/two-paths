// Single entry point for all text content. Nothing is hardcoded in the UI.
import conversations from '../data/conversations.json';
import chapters from '../data/chapters.json';
import site from '../data/site.json';

export const byId = Object.fromEntries(conversations.map((c) => [c.id, c]));

/** conversation id -> chapter id that uses it */
export const chapterOf = {};
for (const ch of chapters) for (const id of [...ch.spiderman, ...ch.batman]) chapterOf[id] = ch.id;

export const labelOf = (c) => `${c.label} — ${c.film} (${c.year})`;
export const shortRef = (c) => (c.hero === 'spiderman' ? `#${c.number}` : c.id.replace('bm-', '').toUpperCase());

export const fmt = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export { conversations, chapters, site };
