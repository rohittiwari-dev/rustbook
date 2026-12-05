// A small in-memory full-text index over every lesson: titles, tags, section
// headings, body text, tables and code. No dependencies; ~1k entries, so a
// linear scan per keystroke is instant.
const strip = (s) => String(s || '').replace(/`/g, '');

export function buildIndex(lessons) {
  const out = [];
  const add = (e) => {
    out.push({ ...e, t: e.title.toLowerCase(), g: (e.tag || '').toLowerCase(), b: e.body.toLowerCase(), c: (e.code || '').toLowerCase(), lt: e.lessonTitle.toLowerCase() });
  };
  for (const l of lessons) {
    add({
      kind: 'lesson', id: l.id, anchor: null, title: l.title, lessonTitle: l.title, part: l.part, tag: l.tag,
      body: strip([l.intro, ...l.points, ...l.remember, l.mistake?.why, l.quiz?.q].filter(Boolean).join(' · ')),
      code: [l.mistake?.bad, l.mistake?.fix].filter(Boolean).join('\n'),
    });
    l.deep.forEach((d, k) => add({
      kind: 'section', id: l.id, anchor: 'd' + k, title: d.h, lessonTitle: l.title, part: l.part,
      body: strip([...d.text, ...(d.table ? [...d.table.head, ...d.table.rows.flat()] : [])].join(' · ')),
      code: d.code || '',
    }));
    l.examples.forEach((e, i) => add({
      kind: 'example', id: l.id, anchor: 'e' + i, title: e.title, lessonTitle: l.title, part: l.part,
      body: strip([e.note, ...(e.experiments || []).map((x) => x.label + ': ' + x.explain)].filter(Boolean).join(' · ')),
      code: e.code || '',
    }));
  }
  return out;
}

const count = (hay, needle, cap = 3) => {
  let n = 0, i = hay.indexOf(needle);
  while (i !== -1 && n < cap) { n++; i = hay.indexOf(needle, i + needle.length); }
  return n;
};
const wordStart = (hay, needle) => {
  const i = hay.indexOf(needle);
  return i === 0 || (i > 0 && !/[a-z0-9_]/.test(hay[i - 1]));
};

export function terms(q) {
  return q.toLowerCase().split(/\s+/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
}

// Returns ranked results: { entry, score, snippet: { text, from } | null, field }.
export function search(index, q, limit = 40) {
  const ts = terms(q);
  if (!ts.length) return [];
  const phrase = ts.join(' ');
  const res = [];
  for (const e of index) {
    let score = 0;
    let ok = true;
    for (const t of ts) {
      let s = 0;
      if (e.t.includes(t)) s += 12 + (wordStart(e.t, t) ? 6 : 0) + (e.t === t ? 10 : 0);
      if (e.g.includes(t)) s += 5;
      if (e.lt.includes(t) && e.kind !== 'lesson') s += 2;
      s += 2 * count(e.b, t);
      s += 1.5 * count(e.c, t);
      if (!s) { ok = false; break; }
      score += s;
    }
    if (!ok) continue;
    if (ts.length > 1) {
      if (e.t.includes(phrase)) score += 10;
      else if (e.b.includes(phrase)) score += 4;
    }
    if (e.kind === 'lesson') score += 1;
    res.push({ entry: e, score });
  }
  res.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return res.slice(0, limit).map((r) => ({ ...r, ...snippetFor(r.entry, ts) }));
}

function snippetFor(e, ts) {
  for (const [field, low, orig] of [['text', e.b, e.body], ['code', e.c, e.code || '']]) {
    const hits = ts.map((t) => low.indexOf(t)).filter((i) => i >= 0);
    if (!hits.length) continue;
    const at = Math.min(...hits);
    if (field === 'code') {
      const start = orig.lastIndexOf('\n', at) + 1;
      const end = orig.indexOf('\n', at);
      return { field, snippet: orig.slice(start, end === -1 ? undefined : end).trim().slice(0, 120) };
    }
    const from = Math.max(0, at - 50);
    const to = Math.min(orig.length, at + 90);
    return { field, snippet: (from > 0 ? '…' : '') + orig.slice(from, to).trim() + (to < orig.length ? '…' : '') };
  }
  return { field: null, snippet: null };
}

// Splits text into [{ s, hit }] parts for <mark> highlighting.
export function highlightParts(text, ts) {
  if (!text) return [];
  const esc = ts.filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!esc.length) return [{ s: text, hit: false }];
  const re = new RegExp('(' + esc.sort((a, b) => b.length - a.length).join('|') + ')', 'gi');
  // With one capture group, split() puts the matches at the odd indexes.
  return text.split(re).map((s, i) => ({ s, hit: i % 2 === 1 })).filter((p) => p.s !== '');
}
