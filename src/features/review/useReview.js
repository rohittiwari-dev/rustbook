import { useEffect, useState } from 'react';
import { store } from '../../lib/storage.js';
import { emptyState, grade as gradeState } from './leitner.js';

const KEY = 'rs-review';
const read = () => { const s = store.get(KEY, null); return s && s.cards && s.days ? s : emptyState(); };

// Review progress in localStorage 'rs-review', shared by the daily review page and every lesson quiz.
export function useReview() {
  const [state, setState] = useState(read);
  useEffect(() => { store.set(KEY, state); }, [state]);
  useEffect(() => {
    const on = (e) => { if (e.key === KEY) setState(read()); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  const grade = (id, correct) => setState((s) => gradeState(s, id, correct));
  const reset = () => setState(emptyState());
  return { state, grade, reset };
}
