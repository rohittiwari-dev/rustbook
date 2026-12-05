import { useEffect, useState } from 'react';
import { store } from '../../lib/storage.js';
import { TRACKS } from '../../content/learning/tracks.js';

export const TRACK_BY_ID = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

// How far along a track is, given the list of ticked lesson ids.
export function trackProgress(track, done) {
  const n = track.lessons.filter((id) => done.includes(id)).length;
  const next = track.lessons.find((id) => !done.includes(id)) || null;
  return { n, total: track.lessons.length, next, pct: Math.round((n / track.lessons.length) * 100) };
}

// The track you are following (saved in localStorage 'rs-track'); lessons show a “step n of m” bar for it.
export function useActiveTrack() {
  const [active, setActive] = useState(() => { const t = store.get('rs-track', null); return TRACK_BY_ID[t] ? t : null; });
  useEffect(() => { store.set('rs-track', active); }, [active]);
  useEffect(() => {
    const on = (e) => { if (e.key === 'rs-track') { const t = store.get('rs-track', null); setActive(TRACK_BY_ID[t] ? t : null); } };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  return [active, setActive];
}
