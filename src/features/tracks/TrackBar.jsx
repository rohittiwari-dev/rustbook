import React from 'react';
import { BY_ID } from '../../content/index.js';
import { TRACK_BY_ID } from './useTrack.js';

// Shown at the top and bottom of a lesson that belongs to the track you are following.
export function TrackBar({ lessonId, activeTrack, go }) {
  const t = TRACK_BY_ID[activeTrack];
  if (!t) return null;
  const i = t.lessons.indexOf(lessonId);
  if (i < 0) return null;
  const next = t.lessons[i + 1];
  return (
    <nav className="trackbar" aria-label="Track progress">
      <button className="link" onClick={() => go('track-' + t.id)}><span aria-hidden="true">{t.emoji} </span>{t.title}</button>
      <span className="trackbar-step">step {i + 1} of {t.lessons.length}</span>
      <span className="grow" />
      {next
        ? <button className="btn sm" onClick={() => go(next)}>Next in track: {BY_ID[next].title} →</button>
        : <button className="btn sm primary" onClick={() => go('track-' + t.id + '-summary')}>Finish: track summary →</button>}
    </nav>
  );
}
