import React, { useState } from 'react';

// onAnswer(correct) feeds the first answer into the daily review (spaced repetition).
export function Quiz({ quiz, id, onAnswer }) {
  const [pick, setPick] = useState(null);
  return (
    <section className="card quiz">
      <h3 className="hand">Quick check</h3>
      <p className="q">{quiz.q}</p>
      <div className="opts">
        {quiz.options.map((o, i) => {
          const st = pick == null ? '' : i === quiz.answer ? 'right' : i === pick ? 'wrong' : 'dim';
          return <button key={id + i} className={'opt ' + st} onClick={() => { setPick(i); onAnswer?.(i === quiz.answer); }} disabled={pick != null}>{o}</button>;
        })}
      </div>
      {pick != null && (
        <p className={'verdict ' + (pick === quiz.answer ? 'ok' : 'no')}>
          <b>{pick === quiz.answer ? 'Nailed it! ' : 'Not quite. '}</b>{quiz.why}{' '}
          <button className="link" onClick={() => setPick(null)}>Try again</button>
        </p>
      )}
    </section>
  );
}
