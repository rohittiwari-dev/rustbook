import React, { useMemo, useState } from 'react';
import { BY_ID } from '../../content/index.js';
import { TERMS } from './gloss.js';

// Route #glossary: every term, A–Z, with a filter and a link to the lesson that explains it.
export default function GlossaryPage({ go }) {
  const [q, setQ] = useState('');
  const sorted = useMemo(() => [...TERMS].sort((a, b) => a.term.replace(/^\W+/, '').localeCompare(b.term.replace(/^\W+/, ''), 'en', { sensitivity: 'base' })), []);
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((t) => [t.term, ...t.aliases, t.def].some((s) => s.toLowerCase().includes(needle))) : sorted;
  const letter = (t) => { const c = t.term.replace(/^\W+/, '')[0].toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
  const letters = [...new Set(shown.map(letter))];
  return (
    <div className="glossary">
      <h1 className="hand title">Glossary</h1>
      <p className="lede">{TERMS.length} Rust words in plain English. In lessons, terms with a dotted underline show this definition when you hover or tap them.</p>
      <div className="search gloss-filter">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter terms… (e.g. borrow, Pin, vtable)" aria-label="Filter glossary" />
      </div>
      <nav className="gloss-letters" aria-label="Jump to letter">
        {letters.map((c) => <a key={c} href="#glossary" onClick={(e) => { e.preventDefault(); document.getElementById('g-' + c)?.scrollIntoView(); }}>{c}</a>)}
      </nav>
      {shown.length === 0 && <p className="empty">No term matches “{q}”.</p>}
      {letters.map((c) => (
        <section key={c} id={'g-' + c}>
          <h2 className="hand gloss-letter">{c}</h2>
          <dl className="gloss-list">
            {shown.filter((t) => letter(t) === c).map((t) => (
              <div key={t.term} className="gloss-row">
                <dt>{t.term}{t.aliases.length > 0 && <span className="gloss-alias"> · {t.aliases.join(', ')}</span>}</dt>
                <dd>{t.def} {BY_ID[t.lesson] && <button className="link" onClick={() => go(t.lesson)}>{BY_ID[t.lesson].title} →</button>}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
