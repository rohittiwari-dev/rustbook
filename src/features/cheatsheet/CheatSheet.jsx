import React from 'react';
import { BY_ID } from '../../content/index.js';
import { CHEATSHEET } from '../../content/learning/cheatsheet.js';
import { Rich } from '../../components/Rich.jsx';

// Route #cheat-sheet: the essentials on a few printable pages.
export default function CheatSheet({ go }) {
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1 className="hand title">Rust cheat sheet</h1>
        <button className="btn primary no-print" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
      <p className="lede no-print">Syntax, ownership rules, the traits you meet every day, iterator adapters, collections, errors, formatting and cargo, on a few pages. Printing hides the menus and switches to black on white.</p>
      <div className="sheet-grid">
        {CHEATSHEET.map((s) => (
          <section key={s.title} className="card sheet-card">
            <h2 className="hand">{s.title}{BY_ID[s.lesson] && <button className="link sheet-more no-print" onClick={() => go(s.lesson)}>lesson →</button>}</h2>
            <table className="sheet-table">
              <tbody>
                {s.rows.map(([code, meaning], i) => (
                  <tr key={i}><td><code>{code}</code></td><td><Rich text={meaning} /></td></tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
