import React from 'react';
import { TRACKS } from '../../content/learning/tracks.js';
import { trackProgress } from './useTrack.js';

// Route #tracks: pick a goal; each track is an ordered path through the lessons.
export default function TracksPage({ go, done, activeTrack }) {
  return (
    <div className="tracks">
      <h1 className="hand title">Guided tracks</h1>
      <p className="lede">Not sure what to read next? Pick a goal. Each track is a hand-picked order through the lessons, with its own progress bar and a summary page at the end. Ticking a lesson anywhere counts toward every track that includes it.</p>
      <div className="track-grid">
        {TRACKS.map((t, i) => {
          const p = trackProgress(t, done);
          return (
            <section key={t.id} className={'card track-card' + (activeTrack === t.id ? ' active' : '')} style={{ '--tilt': ((i % 3) - 1) * 0.5 + 'deg' }}>
              <h2 className="hand"><span className="track-emoji" aria-hidden="true">{t.emoji}</span>{t.title}</h2>
              <p>{t.blurb}</p>
              <p className="progress-line">{p.n} of {p.total} lessons{activeTrack === t.id ? ' · following' : ''}</p>
              <div className="bar"><i style={{ width: p.pct + '%' }} /></div>
              <div className="track-actions">
                <button className="btn primary" onClick={() => go('track-' + t.id)}>{p.n ? 'Continue' : 'Open track'} →</button>
                {p.n === p.total && <button className="btn" onClick={() => go('track-' + t.id + '-summary')}>Summary</button>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
