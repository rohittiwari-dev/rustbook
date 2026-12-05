import React from 'react';
import { PARTS } from '../content/index.js';
import { RUSTC } from '../lib/known-outputs.js';
import { SearchBox } from '../features/search/SearchBox.jsx';
import { SearchResults } from '../features/search/SearchResults.jsx';
import { SideLink } from '../features/progress/SideLink.jsx';

// Study tools, pinned above the lesson list.
const STUDY = [
  ['tracks', '🧭', 'Guided tracks'],
  ['review', '🔁', 'Daily review'],
  ['cheat-sheet', '📄', 'Cheat sheet'],
  ['glossary', '📖', 'Glossary'],
  ['cheatsheet', '🗂️', 'Reminder cards'],
  ['fix', '🐞', 'Fix the error'],
];

export function Sidebar({ s, route, done, toggleDone, go, navOpen, openHit }) {
  return (
    <aside className={'side' + (navOpen ? ' open' : '')}>
      <SearchBox s={s} />
      {s.results ? (
        <SearchResults results={s.results} sel={s.sel} setSel={s.setSel} q={s.q} open={openHit} />
      ) : (
        <>
        <div className="side-part side-study">
          <h3 className="hand">Study</h3>
          {STUDY.map(([id, icon, label]) => (
            <button key={id} className={'side-link' + (route === id || (id === 'tracks' && route.startsWith('track-')) ? ' on' : '')} onClick={() => go(id)}>
              <span className="side-icon" aria-hidden="true">{icon}</span>{label}
            </button>
          ))}
        </div>
        {PARTS.map((p) => (
          <div className="side-part" key={p.part}>
            <h3 className="hand">{p.part}</h3>
            {p.lessons.map((l) => <SideLink key={l.id} l={l} route={route} done={done} toggleDone={toggleDone} go={go} />)}
          </div>
        ))}
        </>
      )}
      <p className="side-foot">Based on <a href="https://doc.rust-lang.org/book/" target="_blank" rel="noopener noreferrer">The Rust Programming Language</a> (MIT / Apache-2.0), rewritten for easy reading. Outputs compiled with {RUSTC}.</p>
    </aside>
  );
}
