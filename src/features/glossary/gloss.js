// Glossary matching: which terms to underline in a lesson’s prose, and where.
// Pure functions so re-renders always give the same result.
import { GLOSSARY, EXACT_ONLY } from '../../content/learning/glossary.js';

export const TERMS = GLOSSARY.map(([term, aliases, def, lesson]) => ({ term, aliases, def, lesson }));

// phrase as written in text → term index
const PHRASES = new Map();
TERMS.forEach((t, i) => {
  const add = (p) => { if (!PHRASES.has(p)) PHRASES.set(p, i); };
  add(t.term);
  t.aliases.forEach(add);
  if (!EXACT_ONLY.has(t.term) && /^[A-Z][a-z]/.test(t.term)) add(t.term[0].toLowerCase() + t.term.slice(1));
});
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alts = [...PHRASES.keys()].sort((a, b) => b.length - a.length).map((p) => esc(p) + (/[A-Za-z]$/.test(p) ? 's?' : ''));
const RE = new RegExp(`(?<![A-Za-z0-9_'])(?:${alts.join('|')})(?![A-Za-z0-9_])`, 'g');

export function termOf(match) {
  const i = PHRASES.get(match) ?? PHRASES.get(match.slice(0, -1));
  return i == null ? null : i;
}

// Split plain text (no code spans) into strings and {match, i} hits.
export function splitTerms(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(RE)) {
    const i = termOf(m[0]);
    if (i == null) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ match: m[0], i });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const MAX_PER_PARAGRAPH = 3;
// Given a lesson’s paragraphs in reading order, decide which terms each paragraph explains:
// each term once per lesson, at its first appearance, at most 3 per paragraph.
// Returns Map(text → Set(term index)). Terms whose lesson is this lesson are skipped.
export function planGloss(texts, lessonId) {
  const seen = new Set();
  const plan = new Map();
  for (const text of texts) {
    const prose = text.replace(/`[^`]+`/g, (m) => ' '.repeat(m.length));
    const mine = plan.get(text) || new Set();
    for (const part of splitTerms(prose)) {
      if (typeof part === 'string' || seen.has(part.i) || mine.size >= MAX_PER_PARAGRAPH) continue;
      if (TERMS[part.i].lesson === lessonId) continue;
      seen.add(part.i);
      mine.add(part.i);
    }
    if (mine.size) plan.set(text, mine);
  }
  return plan;
}
