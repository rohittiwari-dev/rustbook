import React, { useMemo, useState } from 'react';
import { BY_ID } from '../../content/index.js';
import { POOL, PARTS_IN_POOL } from './pool.js';
import { buildSession, boxCounts, streak, mistakes, today, isDue, SESSION_SIZE } from './leitner.js';
import { ReviewCard } from './ReviewCard.jsx';

// Route #review: today’s spaced-repetition session, the mistakes list, and box stats.
export default function ReviewPage({ go, review }) {
  const { state, grade, reset } = review;
  const [part, setPart] = useState('');
  const [tab, setTab] = useState('today');
  const pool = useMemo(() => (part ? POOL.filter((q) => q.part === part) : POOL), [part]);
  // A session is a fixed list of card ids, built when you start it, so grading doesn’t reshuffle it.
  const [session, setSession] = useState(null); // { ids, at, right, label }
  const day = today();
  const dueNow = pool.filter((q) => isDue(state, q.id, day)).length;
  const counts = boxCounts(state, pool);
  const wrongs = mistakes(state, pool);
  const todayStats = state.days[day] || { seen: 0, right: 0 };
  const byId = useMemo(() => Object.fromEntries(POOL.map((q) => [q.id, q])), []);

  const start = (ids, label) => { if (ids.length) setSession({ ids, at: 0, right: 0, label }); setTab('today'); };
  const startToday = () => start(buildSession(state, pool, day).map((q) => q.id), 'Today’s review');
  const startMistakes = () => start(wrongs.slice(0, SESSION_SIZE).map((q) => q.id), 'Mistakes drill');
  const startRandom = () => start([...pool].sort(() => Math.random() - 0.5).slice(0, 10).map((q) => q.id), 'Random practice');
  const upcoming = buildSession(state, pool, day).length;

  const card = session && byId[session.ids[session.at]];
  return (
    <div className="review">
      <h1 className="hand title">Daily review</h1>
      <p className="lede">Spaced repetition: {POOL.length} questions from every lesson’s quiz plus extra drills. Get one right and it moves up a box and comes back later (1, 3, 7, 16, then 35 days); get it wrong and it returns to box 1 tomorrow. Answers in lesson quizzes count too.</p>
      <div className="review-stats">
        <span className="stat"><b>{dueNow}</b> due</span>
        <span className="stat"><b>{todayStats.seen}</b> answered today{todayStats.seen ? ` (${Math.round((todayStats.right / todayStats.seen) * 100)}% right)` : ''}</span>
        <span className="stat"><b>{streak(state, day)}</b> day streak</span>
        <label className="stat review-filter">Topic:{' '}
          <select value={part} onChange={(e) => { setPart(e.target.value); setSession(null); }}>
            <option value="">All parts</option>
            {PARTS_IN_POOL.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <div className="boxes" aria-label="Cards per box">
        {['New', 'Box 1', 'Box 2', 'Box 3', 'Box 4', 'Box 5'].map((label, i) => (
          <div key={label} className={'box-col b' + i}><span className="box-n">{counts[i]}</span><span className="box-l">{label}</span></div>
        ))}
      </div>
      <div className="mode review-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'today'} className={tab === 'today' ? 'on' : ''} onClick={() => setTab('today')}>Review</button>
        <button role="tab" aria-selected={tab === 'mistakes'} className={tab === 'mistakes' ? 'on' : ''} onClick={() => setTab('mistakes')}>Mistakes ({wrongs.length})</button>
      </div>

      {tab === 'today' && !card && (
        <section className="card review-start">
          {session && session.at >= session.ids.length
            ? <h2 className="hand">{session.label} done: {session.right} of {session.ids.length} right</h2>
            : <h2 className="hand">{upcoming ? `${upcoming} cards ready for today` : 'All caught up for today'}</h2>}
          <p>{upcoming ? 'Due cards come first, then up to 10 new ones a day.' : 'Come back tomorrow, drill your mistakes, or practise a random set.'}</p>
          <div className="track-actions">
            {upcoming > 0 && <button className="btn primary big" onClick={startToday}>Start review →</button>}
            {wrongs.length > 0 && <button className="btn" onClick={startMistakes}>Drill mistakes ({Math.min(wrongs.length, SESSION_SIZE)})</button>}
            <button className="btn" onClick={startRandom}>Random 10</button>
          </div>
        </section>
      )}
      {tab === 'today' && card && (
        <>
          <p className="progress-line">{session.label}: card {session.at + 1} of {session.ids.length}</p>
          <div className="bar"><i style={{ width: (session.at / session.ids.length) * 100 + '%' }} /></div>
          <ReviewCard key={card.id + session.at} card={card} box={state.cards[card.id]?.box} go={go}
            onAnswer={(ok) => { grade(card.id, ok); if (ok) setSession((s) => ({ ...s, right: s.right + 1 })); }}
            onNext={() => setSession((s) => ({ ...s, at: s.at + 1 }))} />
          <button className="link" onClick={() => setSession(null)}>End session</button>
        </>
      )}

      {tab === 'mistakes' && (
        <section>
          {wrongs.length === 0
            ? <p className="empty">No mistakes yet{part ? ' in this topic' : ''}. Questions you get wrong land here.</p>
            : <>
                <button className="btn primary" onClick={startMistakes}>Drill these →</button>
                <ul className="mistake-list">
                  {wrongs.map((q) => (
                    <li key={q.id} className="card">
                      <p className="q">{q.q}</p>
                      <p><b className="ok-text">Answer:</b> {q.options[q.answer]}</p>
                      <p className="why">{q.why}</p>
                      <p className="crumb">Wrong {state.cards[q.id].wrong}× · right {state.cards[q.id].right}× · box {state.cards[q.id].box} · <button className="link" onClick={() => go(q.lesson)}>{BY_ID[q.lesson].title}</button></p>
                    </li>
                  ))}
                </ul>
              </>}
        </section>
      )}
      <p className="side-foot">Progress is saved in this browser only. <button className="link" onClick={() => { if (confirm('Reset all review progress?')) { reset(); setSession(null); } }}>Reset review progress</button></p>
    </div>
  );
}
