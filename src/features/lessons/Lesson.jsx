import React, { useEffect, useMemo } from 'react';
import { LESSONS } from '../../content/index.js';
import { Rich } from '../../components/Rich.jsx';
import { Table } from '../../components/Table.jsx';
import { StaticCode } from '../../components/StaticCode.jsx';
import { MoveDiagram, BorrowDiagram } from '../../components/Doodles.jsx';
import { highlight } from '../../lib/highlight.js';
import { anchorId, takePendingAnchor, scrollToAnchor } from '../../app/navigation.js';
import { Playground } from '../playground/Playground.jsx';
import { RememberList } from '../progress/RememberList.jsx';
import { gotCount } from '../progress/progress.js';
import { Quiz } from './Quiz.jsx';
import { planGloss } from '../glossary/gloss.js';
import { TrackBar } from '../tracks/TrackBar.jsx';
import { QUIZ_CARD } from '../review/pool.js';

export default function Lesson({ lesson, done, toggleDone, got, toggleGot, go, activeTrack, review }) {
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const isDone = done.includes(lesson.id);
  // Glossary tooltips: each term underlined once, where it first appears in the prose.
  const gloss = useMemo(() => planGloss([lesson.intro, ...lesson.points, ...lesson.deep.flatMap((d) => d.text)], lesson.id), [lesson]);
  useEffect(() => {
    const target = takePendingAnchor();
    if (!target) return;
    // wait a frame so the hashchange scroll-to-top has happened first
    requestAnimationFrame(() => scrollToAnchor(target));
  }, [lesson.id]);
  return (
    <article className="lesson">
      <p className="crumb">{lesson.part} · lesson {idx + 1} of {LESSONS.length}</p>
      <h1 className="hand title">{lesson.title}</h1>
      <TrackBar lessonId={lesson.id} activeTrack={activeTrack} go={go} />
      <p className="lede"><Rich text={lesson.intro} terms={gloss.get(lesson.intro)} /></p>
      <nav className="toc scroll" aria-label="On this page">
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('ideas')?.scrollIntoView(); }}>Big ideas</a>
        {lesson.deep.length > 0 && <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('explained')?.scrollIntoView(); }}>Explained</a>}
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('try')?.scrollIntoView(); }}>Playground</a>
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('recap')?.scrollIntoView(); }}>Recap & quiz</a>
      </nav>

      <section className="card points" id="ideas">
        <h2 className="hand">The big ideas</h2>
        <ul>{lesson.points.map((p, i) => <li key={i}><Rich text={p} terms={gloss.get(p)} /></li>)}</ul>
      </section>

      {lesson.diagram === 'move' && <MoveDiagram />}
      {lesson.diagram === 'borrow' && <BorrowDiagram />}

      {lesson.deep.length > 0 && (
        <section id="explained">
          <h2 className="hand section">Explained, step by step</h2>
          {lesson.deep.map((d, k) => (
            <div className="deep" key={k} id={anchorId(lesson.id, 'd' + k)}>
              <h3 className="hand"><span className="deep-n">{k + 1}</span>{d.h}</h3>
              {d.text.map((t, i) => <p key={i}><Rich text={t} terms={gloss.get(t)} /></p>)}
              {d.table && <Table t={d.table} />}
              {d.code && (d.lang || d.run === false
                ? <StaticCode code={d.code} lang={d.lang} />
                : <Playground compact example={{ title: 'Try it', code: d.code }} storeKey={`rs2-deep-${lesson.id}-${k}`} />)}
            </div>
          ))}
        </section>
      )}

      <section id="try">
        <h2 className="hand section">Playground</h2>
        <p className="hint">Press <b>Run</b> to see the real output. Tap a <b>What if…</b> chip to break the code on purpose and read the actual compiler message. Edit anything you like; your changes are kept in this browser.</p>
        {lesson.examples.map((ex, i) => <Playground key={lesson.id + i} id={anchorId(lesson.id, 'e' + i)} example={ex} storeKey={`rs2-code-${lesson.id}-${i}`} />)}
      </section>

      <div className="duo" id="recap">
        <section className="card remember">
          <span className="tape" aria-hidden="true" />
          <h2 className="hand">Remember</h2>
          <p className="tick-count">{gotCount(got, lesson)} of {lesson.remember.length} ticked: tap a line once it sticks</p>
          <RememberList lesson={lesson} got={got} toggleGot={toggleGot} />
        </section>
        <section className="card mistake">
          <h2 className="hand">Common mistake</h2>
          <pre className="code bad" dangerouslySetInnerHTML={{ __html: highlight(lesson.mistake.bad) }} />
          <p className="why">{lesson.mistake.why}</p>
          <p className="fix-label">Fix:</p>
          <pre className="code good" dangerouslySetInnerHTML={{ __html: highlight(lesson.mistake.fix) }} />
        </section>
      </div>

      <Quiz quiz={lesson.quiz} id={lesson.id} onAnswer={review ? (ok) => review.grade(QUIZ_CARD(lesson.id), ok) : undefined} />

      <div className="lesson-foot">
        <button className={'btn ' + (isDone ? '' : 'primary')} aria-pressed={isDone} onClick={() => toggleDone(lesson.id)}>{isDone ? '✓ Learned (undo)' : 'Mark as learned'}</button>
        <a className="btn ghost" href={lesson.official} target="_blank" rel="noopener noreferrer">Official chapter ↗</a>
      </div>
      <TrackBar lessonId={lesson.id} activeTrack={activeTrack} go={go} />
      <nav className="pager">
        {prev ? <button className="btn" onClick={() => go(prev.id)}>← {prev.title}</button> : <span />}
        {next ? <button className="btn primary" onClick={() => go(next.id)}>{next.title} →</button> : <button className="btn" onClick={() => go('cheatsheet')}>Reminder cards →</button>}
      </nav>
    </article>
  );
}
