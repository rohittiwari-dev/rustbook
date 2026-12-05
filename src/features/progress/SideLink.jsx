import React from 'react';

// The box toggles “learned”; the title opens the lesson. They are separate buttons so neither swallows the other’s click.
export function SideLink({ l, route, done, toggleDone, go }) {
  const on = done.includes(l.id);
  return (
    <div className={'side-row' + (route === l.id ? ' on' : '')}>
      <button className="check-btn" role="checkbox" aria-checked={on} aria-label={(on ? 'Untick ' : 'Tick off ') + l.title}
        title={on ? 'Learned (click to undo)' : 'Mark as learned'} onClick={() => toggleDone(l.id)}>
        <span className={'check' + (on ? ' yes' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
      </button>
      <button className="side-link" onClick={() => go(l.id)}>{l.title}</button>
    </div>
  );
}
