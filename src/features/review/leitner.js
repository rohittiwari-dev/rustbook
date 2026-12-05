// Spaced repetition with Leitner boxes. Pure functions over a plain state object, so they are easy to test.
// state = { cards: { [cardId]: { box, due, right, wrong, last } }, days: { [day]: { seen, right, fresh } } }
// A day is a local calendar day number. Right answer → next box; wrong → back to box 1.
export const INTERVALS = [0, 1, 3, 7, 16, 35]; // days until due again, indexed by box (1..5)
export const MAX_BOX = 5;
export const NEW_PER_DAY = 10;
export const SESSION_SIZE = 20;

export function today(now = Date.now()) {
  const d = new Date(now);
  return Math.floor((now - d.getTimezoneOffset() * 60000) / 86400000);
}

export const emptyState = () => ({ cards: {}, days: {} });

export function grade(state, id, correct, day = today()) {
  const prev = state.cards[id];
  const box = correct ? Math.min(MAX_BOX, (prev?.box || 0) + 1) : 1;
  const card = { box, due: day + (correct ? INTERVALS[box] : 0), right: (prev?.right || 0) + (correct ? 1 : 0), wrong: (prev?.wrong || 0) + (correct ? 0 : 1), last: day };
  const d = state.days[day] || { seen: 0, right: 0, fresh: 0 };
  return {
    cards: { ...state.cards, [id]: card },
    days: { ...state.days, [day]: { seen: d.seen + 1, right: d.right + (correct ? 1 : 0), fresh: d.fresh + (prev ? 0 : 1) } },
  };
}

export const isDue = (state, id, day = today()) => { const c = state.cards[id]; return !!c && c.due <= day; };

// Today’s session: due cards (lowest box first, then oldest), then new cards up to the daily allowance.
export function buildSession(state, pool, day = today(), size = SESSION_SIZE) {
  const due = pool.filter((q) => isDue(state, q.id, day))
    .sort((a, b) => state.cards[a.id].box - state.cards[b.id].box || state.cards[a.id].due - state.cards[b.id].due);
  const freshToday = state.days[day]?.fresh || 0;
  const room = Math.max(0, Math.min(NEW_PER_DAY - freshToday, size - due.length));
  const fresh = pool.filter((q) => !state.cards[q.id]).slice(0, room);
  return [...due.slice(0, size), ...fresh].slice(0, size);
}

export function boxCounts(state, pool) {
  const counts = [0, 0, 0, 0, 0, 0]; // [new, box1..box5]
  for (const q of pool) counts[state.cards[q.id]?.box || 0]++;
  return counts;
}

// Consecutive days (ending today or yesterday) with at least one review.
export function streak(state, day = today()) {
  let d = state.days[day] ? day : day - 1, n = 0;
  while (state.days[d]) { n++; d--; }
  return n;
}

export const mistakes = (state, pool) => pool.filter((q) => state.cards[q.id]?.wrong > 0)
  .sort((a, b) => state.cards[b.id].wrong - state.cards[a.id].wrong || state.cards[a.id].box - state.cards[b.id].box);
