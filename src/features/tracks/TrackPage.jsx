import React from 'react';
import { BY_ID } from '../../content/index.js';
import { trackProgress } from './useTrack.js';

// Route #track-<id>: the ordered lesson list for one track.
export default function TrackPage({ track, go, done, toggleDone, activeTrack, setActiveTrack }) {
  const p = trackProgress(track, done);
  const following = activeTrack === track.id;
  const start = (id) => { setActiveTrack(track.id); go(id); };
  return (
    <div className="track">
      <p className="crumb"><button className="link" onClick={() => go('tracks')}>Guided tracks</button> · {track.lessons.length} lessons</p>
      <h1 className="hand title"><span aria-hidden="true">{track.emoji} </span>{track.title}</h1>
      <p className="lede">{track.blurb}</p>
      <p className="progress-line">{p.n} of {p.total} lessons ticked off ({p.pct}%)</p>
      <div className="bar"><i style={{ width: p.pct + '%' }} /></div>
      <div className="track-actions">
        {p.next
          ? <button className="btn primary big" onClick={() => start(p.next)}>{p.n ? 'Continue: ' : 'Start: '}{BY_ID[p.next].title} →</button>
          : <button className="btn primary big" onClick={() => go('track-' + track.id + '-summary')}>Track complete: see summary →</button>}
        {following
          ? <button className="btn ghost" onClick={() => setActiveTrack(null)}>Stop following</button>
          : <button className="btn" onClick={() => setActiveTrack(track.id)}>Follow this track</button>}
        <button className="btn ghost" onClick={() => go('track-' + track.id + '-summary')}>Summary page</button>
      </div>
      {following && <p className="hint">Following: every lesson in this track shows a “step n of {p.total}” bar with a link to the next step.</p>}
      <ol className="track-steps">
        {track.lessons.map((id, i) => {
          const l = BY_ID[id];
          const on = done.includes(id);
          return (
            <li key={id} className={'track-step' + (on ? ' done' : '') + (id === p.next ? ' next' : '')}>
              <button className="check-btn" role="checkbox" aria-checked={on} aria-label={(on ? 'Untick ' : 'Tick off ') + l.title} onClick={() => toggleDone(id)}>
                <span className={'check' + (on ? ' yes' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
              </button>
              <span className="step-n">{i + 1}</span>
              <button className="side-link" onClick={() => start(id)}><span>{l.title}</span><span className="stop-tag">{l.part}</span></button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
