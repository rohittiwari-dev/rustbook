import { partsA } from './content-a.js';
import { partsB } from './content-b.js';
import { extras } from './extras.js';
import { newLessons } from './new-lessons.js';

const applyEdit = (code, x) => (code.includes(x.find) ? code.replace(x.find, x.replace) : null);

function build() {
  const parts = [...partsA, ...partsB].map((p) => ({ part: p.part, lessons: [...p.lessons] }));
  for (const [id, nl] of Object.entries(newLessons)) {
    const part = parts.find((p) => p.lessons.some((l) => l.id === nl.after));
    const i = part.lessons.findIndex((l) => l.id === nl.after);
    part.lessons.splice(i + 1, 0, { ...nl, id });
  }
  for (const p of parts) {
    p.lessons = p.lessons.map((l) => {
      const ex = extras[l.id] || {};
      const deep = l.deep || ex.deep || [];
      const examples = l.examples.map((e, i) => ({
        ...e,
        experiments: (e.experiments || (ex.experiments || [])[i] || []).map((x) => ({ ...x, code: applyEdit(e.code, x) })),
      }));
      return { ...l, part: p.part, deep, examples };
    });
  }
  return parts;
}

export const PARTS = build();
export const LESSONS = PARTS.flatMap((p) => p.lessons);
// every snippet the page can run: key -> code
export function snippets() {
  const out = [];
  for (const l of LESSONS) {
    l.deep.forEach((d, k) => { if (d.code && !d.lang && d.run !== false) out.push({ key: `${l.id}/deep${k}`, code: d.code }); });
    l.examples.forEach((e, i) => {
      if (e.verify === false) return;
      out.push({ key: `${l.id}/ex${i}`, code: e.code });
      e.experiments.forEach((x, j) => out.push({ key: `${l.id}/ex${i}/x${j}`, code: x.code, label: x.label }));
    });
  }
  return out;
}
