import React from 'react';
import { PARTS, LESSONS, BY_ID } from '../../content/index.js';
import { Crab } from '../../components/Doodles.jsx';
import { PUZZLES } from '../fix-game/puzzles.js';
import { POOL } from '../review/pool.js';
import { buildSession } from '../review/leitner.js';
import { TRACK_BY_ID, trackProgress } from '../tracks/useTrack.js';
import { TERMS } from '../glossary/gloss.js';

export default function Home({ done: rawDone, go, toggleDone, review, activeTrack }) {
  const done = rawDone.filter((id) => BY_ID[id]);
  const next = LESSONS.find((l) => !done.includes(l.id)) || LESSONS[0];
  const nEx = LESSONS.reduce((n, l) => n + l.examples.length + l.deep.filter((d) => d.code && !d.lang && d.run !== false).length, 0);
  const nX = LESSONS.reduce((n, l) => n + l.examples.reduce((m, e) => m + e.experiments.length, 0), 0);
  const ready = review ? buildSession(review.state, POOL).length : 0;
  const track = TRACK_BY_ID[activeTrack];
  const tp = track && trackProgress(track, done);
  const study = [
    ['tracks', '🧭', 'Guided tracks', track ? `Following ${track.title}: ${tp.n} of ${tp.total}` : 'Web, systems, CLI, WASM, embedded, interview prep'],
    ['review', '🔁', 'Daily review', ready ? `${ready} cards ready today` : 'All caught up today'],
    ['cheat-sheet', '📄', 'Cheat sheet', 'Printable: syntax, traits, iterators, cargo'],
    ['glossary', '📖', 'Glossary', `${TERMS.length} terms in plain English`],
  ];
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <h1 className="hand">Rust, sketched out.</h1>
          <p className="lede">The official Rust Book, retold in plain words on notebook paper. {LESSONS.length} lessons, {nEx} runnable programs, {nX} “what if” experiments with real compiler output, a reminder card for every topic, a quiz to check yourself, {POOL.length} spaced-repetition review questions, guided tracks, a glossary, a printable cheat sheet and {PUZZLES.length} “fix the compiler error” puzzles.</p>
          <div className="hero-cta">
            <button className="btn primary big" onClick={() => go(next.id)}>{done.length ? 'Continue: ' : 'Start: '}{next.title} →</button>
            <button className="btn big" onClick={() => go('scratch')}>Open playground</button>
            <button className="btn big" onClick={() => go('fix')}>Fix the compiler error</button>
          </div>
          <p className="progress-line">{done.length} of {LESSONS.length} lessons ticked off</p>
          <div className="bar"><i style={{ width: (done.length / LESSONS.length) * 100 + '%' }} /></div>
        </div>
        <div className="hero-art"><Crab size={260} wave /><span className="sticky">Break things on purpose.<br />The compiler is a friendly teacher.</span></div>
      </section>
      <section className="study-row" aria-label="Study tools">
        {study.map(([id, icon, title, sub], i) => (
          <button key={id} className="card study-card" style={{ '--tilt': ((i % 4) - 1.5) * 0.4 + 'deg' }} onClick={() => go(id)}>
            <span className="study-icon" aria-hidden="true">{icon}</span>
            <span className="study-title hand">{title}</span>
            <span className="stop-tag">{sub}</span>
          </button>
        ))}
      </section>
      <section className="map">
        {PARTS.map((p, pi) => (
          <div className="map-part" key={p.part}>
            <h2 className="hand"><span className="num">{pi + 1}</span>{p.part}</h2>
            <div className="stops">
              {p.lessons.map((l) => (
                <div key={l.id} className="stop-wrap">
                  <button className={'stop card' + (done.includes(l.id) ? ' done' : '')} onClick={() => go(l.id)}>
                    <span className="stop-title">{l.title}</span>
                    <span className="stop-tag">{l.tag}</span>
                  </button>
                  <button className={'tick' + (done.includes(l.id) ? '' : ' off')} role="checkbox" aria-checked={done.includes(l.id)}
                    aria-label={(done.includes(l.id) ? 'Untick ' : 'Tick off ') + l.title} title={done.includes(l.id) ? 'Learned (click to undo)' : 'Mark as learned'}
                    onClick={() => toggleDone(l.id)}>{done.includes(l.id) ? '✓' : ''}</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
