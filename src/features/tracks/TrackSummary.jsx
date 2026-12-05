import React from 'react';
import { BY_ID } from '../../content/index.js';
import { Crab } from '../../components/Doodles.jsx';
import { trackProgress } from './useTrack.js';

// Route #track-<id>-summary: what the track covered and where to go next.
export default function TrackSummary({ track, go, done }) {
  const p = trackProgress(track, done);
  const complete = p.n === p.total;
  const missing = track.lessons.filter((id) => !done.includes(id));
  return (
    <div className="track-summary">
      <p className="crumb"><button className="link" onClick={() => go('tracks')}>Guided tracks</button> · <button className="link" onClick={() => go('track-' + track.id)}>{track.title}</button> · summary</p>
      <div className="summary-hero">
        <div>
          <h1 className="hand title">{complete ? `${track.title}: done!` : `${track.title}: summary`}</h1>
          <p className="lede">{complete ? `All ${p.total} lessons ticked off. Here is what you can now do, and where to take it next.` : `${p.n} of ${p.total} lessons ticked off. Here is where this track takes you.`}</p>
          <div className="bar"><i style={{ width: p.pct + '%' }} /></div>
        </div>
        {complete && <Crab size={150} wave />}
      </div>
      <div className="duo">
        <section className="card remember">
          <span className="tape" aria-hidden="true" />
          <h2 className="hand">{complete ? 'You learned' : 'You will learn'}</h2>
          <ul>{track.summary.learned.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section className="card">
          <h2 className="hand">Next steps</h2>
          <ul className="tips">{track.summary.next.map((s) => <li key={s}>{s}</li>)}</ul>
          <p><button className="link" onClick={() => go('review')}>Lock it in with a daily review →</button></p>
        </section>
      </div>
      {missing.length > 0 && (
        <section className="card">
          <h2 className="hand">Still to tick off ({missing.length})</h2>
          <ul className="track-missing">{missing.map((id) => <li key={id}><button className="link" onClick={() => go(id)}>{BY_ID[id].title}</button></li>)}</ul>
        </section>
      )}
    </div>
  );
}
