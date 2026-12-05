import { partsA } from './content-a.js';
import { partsB } from './content-b.js';
import { partsC } from './content-c.js';
import { partsWhy, partsFrom } from './content-d.js';
import { partsMind, partsSkill } from './content-e.js';
import { partsProjects } from './content-f.js';
import { extras } from './extras.js';
import { newLessons } from './new-lessons.js';
import { moreLessons } from './more-lessons.js';
import { moreLessons2 } from './more-lessons-2.js';
import { moreLessons3 } from './more-lessons-3.js';
import { deeper } from './deeper.js';
import { deeper2 } from './deeper-2.js';

const applyEdit = (code, x) => (code.includes(x.find) ? code.replace(x.find, x.replace) : null);

function build() {
  // Order: why Rust → Start here → coming from another language → the core book parts → expert → mental models → skills → projects.
  const core = [...partsA, ...partsB, ...partsC];
  const parts = [...partsWhy, core[0], ...partsFrom, ...core.slice(1), ...partsMind, ...partsSkill, ...partsProjects].map((p) => ({ part: p.part, lessons: [...p.lessons] }));
  for (const [id, nl] of Object.entries({ ...newLessons, ...moreLessons, ...moreLessons2, ...moreLessons3 })) {
    const part = parts.find((p) => p.lessons.some((l) => l.id === nl.after));
    const i = part.lessons.findIndex((l) => l.id === nl.after);
    part.lessons.splice(i + 1, 0, { ...nl, id });
  }
  for (const p of parts) {
    p.lessons = p.lessons.map((l) => {
      const ex = extras[l.id] || {};
      const more = deeper[l.id] || {};
      const more2 = deeper2[l.id] || {};
      const deep = [...(l.deep || ex.deep || []), ...(more.deep || []), ...(more2.deep || [])];
      const examples = [...l.examples, ...(more.examples || []), ...(more2.examples || [])].map((e, i) => ({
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
    // Common-mistake cards that are whole programs feed the “Fix the compiler error” game.
    // Keys contain /x so gen.mjs treats them like experiments (allowed to fail).
    if (/fn main/.test(l.mistake.bad) && /fn main/.test(l.mistake.fix)) {
      out.push({ key: `${l.id}/mistake/xbad`, code: l.mistake.bad });
      out.push({ key: `${l.id}/mistake/xfix`, code: l.mistake.fix });
    }
  }
  return out;
}
