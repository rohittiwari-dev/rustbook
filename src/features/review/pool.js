// The question pool: every lesson’s quick-check quiz plus the extra review questions.
import { LESSONS, BY_ID } from '../../content/index.js';
import { EXTRA_QUESTIONS } from '../../content/learning/review-questions.js';

// Stable id from the question text, so adding questions never reshuffles saved progress.
function hash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const fromLessons = LESSONS.map((l) => ({ id: 'q:' + l.id, lesson: l.id, part: l.part, q: l.quiz.q, options: l.quiz.options, answer: l.quiz.answer, why: l.quiz.why }));
const extras = EXTRA_QUESTIONS.map(([lesson, q, options, answer, why]) => ({ id: 'x:' + hash(lesson + q), lesson, part: BY_ID[lesson].part, q, options, answer, why }));

// Interleave so a new learner meets questions in course order, alternating sources.
const order = Object.fromEntries(LESSONS.map((l, i) => [l.id, i]));
export const POOL = [...fromLessons, ...extras].sort((a, b) => order[a.lesson] - order[b.lesson]);
export const QUIZ_CARD = (lessonId) => 'q:' + lessonId;
export const PARTS_IN_POOL = [...new Set(LESSONS.map((l) => l.part))];
