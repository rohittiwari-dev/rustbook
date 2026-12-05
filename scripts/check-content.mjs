// Checks the learning data that points at lessons: tracks, review questions, glossary, cheat sheet.
// Run: node scripts/check-content.mjs   (exits 1 on any problem)
import { LESSONS, BY_ID } from '../src/content/index.js';
import { TRACKS } from '../src/content/learning/tracks.js';
import { EXTRA_QUESTIONS } from '../src/content/learning/review-questions.js';
import { GLOSSARY } from '../src/content/learning/glossary.js';
import { CHEATSHEET } from '../src/content/learning/cheatsheet.js';

const problems = [];
const need = (ok, msg) => { if (!ok) problems.push(msg); };

const ids = LESSONS.map((l) => l.id);
need(new Set(ids).size === ids.length, 'duplicate lesson ids');
for (const l of LESSONS) {
  need(l.quiz && l.quiz.answer >= 0 && l.quiz.answer < l.quiz.options.length, `${l.id}: quiz answer out of range`);
  need(l.remember?.length > 0, `${l.id}: empty remember list`);
}
need(new Set(TRACKS.map((t) => t.id)).size === TRACKS.length, 'duplicate track ids');
for (const t of TRACKS) {
  need(/^[a-z]+$/.test(t.id), `track ${t.id}: id must be lowercase letters (used in #track-<id>)`);
  for (const id of t.lessons) need(BY_ID[id], `track ${t.id}: unknown lesson ${id}`);
  need(new Set(t.lessons).size === t.lessons.length, `track ${t.id}: lesson listed twice`);
  need(t.summary?.learned?.length && t.summary?.next?.length, `track ${t.id}: summary missing`);
}
const qs = new Set();
EXTRA_QUESTIONS.forEach(([lesson, q, options, answer, why], i) => {
  need(BY_ID[lesson], `question ${i}: unknown lesson ${lesson}`);
  need(Array.isArray(options) && answer >= 0 && answer < options.length, `question ${i}: answer out of range`);
  need(typeof why === 'string' && why.length > 0, `question ${i}: missing explanation`);
  need(!qs.has(lesson + q), `question ${i}: duplicate`);
  qs.add(lesson + q);
});
const terms = new Set();
for (const [term, aliases, def, lesson] of GLOSSARY) {
  need(!terms.has(term), `glossary: duplicate term ${term}`);
  terms.add(term);
  need(Array.isArray(aliases) && def, `glossary ${term}: bad entry`);
  need(BY_ID[lesson], `glossary ${term}: unknown lesson ${lesson}`);
}
for (const s of CHEATSHEET) need(BY_ID[s.lesson], `cheat sheet ${s.title}: unknown lesson ${s.lesson}`);

console.log(`${LESSONS.length} lessons, ${TRACKS.length} tracks, ${EXTRA_QUESTIONS.length + LESSONS.length} review questions, ${GLOSSARY.length} glossary terms, ${CHEATSHEET.length} cheat-sheet sections; problems: ${problems.length}`);
problems.forEach((p) => console.log('  ' + p));
process.exit(problems.length ? 1 : 0);
