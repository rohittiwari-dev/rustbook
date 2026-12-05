import { useEffect, useState } from 'react';
import { store } from '../../lib/storage.js';
import { readDone, readGot } from './progress.js';

// Lesson ticks and remember-line ticks, saved to localStorage and kept in sync across tabs.
export function useProgress() {
  const [done, setDone] = useState(readDone);
  const [got, setGot] = useState(readGot);
  useEffect(() => { store.set('rs-done', done); }, [done]);
  useEffect(() => { store.set('rs-got', got); }, [got]);
  useEffect(() => {
    const on = (e) => { if (e.key === 'rs-done') setDone(readDone()); if (e.key === 'rs-got') setGot(readGot()); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  const toggleDone = (id) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const toggleGot = (id, i) => setGot((g) => { const cur = g[id] || []; return { ...g, [id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] }; });
  return { done, got, toggleDone, toggleGot };
}
