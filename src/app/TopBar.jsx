import React from 'react';
import { Crab } from '../components/Doodles.jsx';
import { ThemeToggle } from '../features/theme/ThemeToggle.jsx';

// [route, label, hide on small screens?] (Reminder cards, Cheat sheet and Glossary live in the sidebar’s Study block.)
const LINKS = [
  ['tracks', 'Tracks', true],
  ['review', 'Review', true],
  ['scratch', 'Playground'],
  ['fix', 'Fix the error'],
];

export function TopBar({ route, go, navOpen, setNavOpen, focusSearch, theme, setTheme }) {
  return (
    <header className="top">
      <button className="menu btn ghost" onClick={() => setNavOpen((o) => !o)} aria-label="Open lessons menu" aria-expanded={navOpen}>☰</button>
      <button className="brand" onClick={() => go('')}><Crab size={52} /><span className="hand">Rust, Sketched</span></button>
      <nav className="top-links">
        {LINKS.map(([id, label, extra]) => <button key={id} className={'tl' + (extra ? ' tl-extra' : '') + (route === id || (id === 'tracks' && route.startsWith('track-')) ? ' on' : '')} onClick={() => go(id)}>{label}</button>)}
        <button className="tl tl-search" onClick={focusSearch} aria-label="Search lessons (Ctrl+K)">Search <kbd>Ctrl K</kbd></button>
      </nav>
      <ThemeToggle theme={theme} setTheme={setTheme} />
    </header>
  );
}
