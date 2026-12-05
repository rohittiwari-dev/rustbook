import React, { useState } from 'react';
import { Playground } from './Playground.jsx';
import { STARTERS } from './starters.js';

export default function FreePlay() {
  const [pick, setPick] = useState(0);
  const ex = STARTERS[pick];
  return (
    <div className="free">
      <h1 className="hand title">Playground</h1>
      <p className="lede">Your own scratch pad. Start from a template or paste any Rust program. Programs from the lessons show their real output straight away; new code is compiled live on the official Rust Playground (play.rust-lang.org).</p>
      <div className="exps">
        <span className="exps-label hand">Start from</span>
        {STARTERS.map((s, i) => <button key={s.title} className={'chip' + (pick === i ? ' on' : '')} onClick={() => setPick(i)}>{s.title}</button>)}
      </div>
      <Playground key={pick} example={ex} storeKey={'rs2-scratch-' + pick} />
      <section className="card tips">
        <h2 className="hand">Playground tips</h2>
        <ul>
          <li>Ctrl + Enter (⌘ + Enter on Mac) runs the code. Tab indents, Ctrl/⌘ + Z undoes.</li>
          <li>Brackets and quotes close themselves, and matching brackets light up.</li>
          <li>The official Playground can also run tests, Clippy and the top 100 crates (tokio, serde, rand…).</li>
        </ul>
      </section>
    </div>
  );
}
