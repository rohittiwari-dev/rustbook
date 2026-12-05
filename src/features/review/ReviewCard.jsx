import React, { useMemo, useState } from 'react';
import { BY_ID } from '../../content/index.js';

// Deterministic shuffle per card, so the right answer isn’t always in the same slot.
function shuffled(n, seed) {
  const idx = [...Array(n).keys()];
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}

export function ReviewCard({ card, onAnswer, onNext, go, box }) {
  const [pick, setPick] = useState(null);
  const order = useMemo(() => shuffled(card.options.length, card.id), [card.id]);
  const l = BY_ID[card.lesson];
  const choose = (i) => { if (pick != null) return; setPick(i); onAnswer(i === card.answer); };
  return (
    <section className="card quiz review-card">
      <p className="crumb">{l.part} · <button className="link" onClick={() => go(l.id)}>{l.title}</button>{box ? ` · box ${box}` : ' · new'}</p>
      <p className="q">{card.q}</p>
      <div className="opts">
        {order.map((i) => {
          const st = pick == null ? '' : i === card.answer ? 'right' : i === pick ? 'wrong' : 'dim';
          return <button key={card.id + i} className={'opt ' + st} onClick={() => choose(i)} disabled={pick != null}>{card.options[i]}</button>;
        })}
      </div>
      {pick != null && (
        <>
          <p className={'verdict ' + (pick === card.answer ? 'ok' : 'no')}>
            <b>{pick === card.answer ? 'Right! ' : 'Not quite. '}</b>{card.why}
            {pick !== card.answer && <> <button className="link" onClick={() => go(l.id)}>Re-read the lesson</button></>}
          </p>
          <button className="btn primary review-next" onClick={onNext} autoFocus>Next →</button>
        </>
      )}
    </section>
  );
}
