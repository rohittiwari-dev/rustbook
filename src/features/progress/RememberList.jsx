import React from 'react';
import { onKeyToggle } from './progress.js';

// A tickable “Remember” list. Ticks are kept per lesson in localStorage (rs-got) and shared with the Reminders page.
export function RememberList({ lesson, got, toggleGot }) {
  const mine = got[lesson.id] || [];
  return (
    <ul className="ticklist">
      {lesson.remember.map((r, i) => {
        const on = mine.includes(i);
        return (
          <li key={i} className={on ? 'got' : ''} role="checkbox" aria-checked={on} tabIndex={0}
            onClick={() => toggleGot(lesson.id, i)} onKeyDown={onKeyToggle(() => toggleGot(lesson.id, i))}>
            <span className={'check' + (on ? ' yes' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
            <span className="tick-text">{r}</span>
          </li>
        );
      })}
    </ul>
  );
}
