import React from 'react';
import { LESSONS } from '../../content/index.js';
import { RememberList } from '../progress/RememberList.jsx';
import { gotCount } from '../progress/progress.js';

// Every lesson’s “Remember” list on one page (route #cheatsheet).
export default function ReminderCards({ go, got, toggleGot }) {
  const total = LESSONS.reduce((n, l) => n + l.remember.length, 0);
  const ticked = LESSONS.reduce((n, l) => n + gotCount(got, l), 0);
  return (
    <div className="cheat">
      <h1 className="hand title">Reminder cards</h1>
      <p className="lede">Every “Remember” note in one place. Skim it before an interview, a code review, or whenever Rust feels foggy. Tick a card line once you know it cold.</p>
      <p className="progress-line">{ticked} of {total} reminders ticked</p>
      <div className="bar"><i style={{ width: (total ? (ticked / total) * 100 : 0) + '%' }} /></div>
      <div className="cheat-grid">
        {LESSONS.map((l, i) => (
          <section key={l.id} className="card cheat-card" style={{ '--tilt': ((i % 5) - 2) * 0.45 + 'deg' }}>
            <h2 className="hand"><button className="link" onClick={() => go(l.id)}>{l.title}</button></h2>
            <RememberList lesson={l} got={got} toggleGot={toggleGot} />
          </section>
        ))}
      </div>
    </div>
  );
}
