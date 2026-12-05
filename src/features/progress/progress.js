import { store } from '../../lib/storage.js';

// Progress lives in localStorage: rs-done = lesson ids ticked off, rs-got = { lessonId: [remember line indexes] }.
// Old or hand-edited values can be the wrong shape, so they are cleaned on read.
export const readDone = () => { const v = store.get('rs-done', []); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; };
export const readGot = () => { const v = store.get('rs-got', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
export const onKeyToggle = (fn) => (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fn(); } };
export const gotCount = (got, l) => (got[l.id] || []).filter((i) => i < l.remember.length).length;
