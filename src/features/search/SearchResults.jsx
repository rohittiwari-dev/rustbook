import React, { useEffect, useRef } from 'react';
import { terms, highlightParts } from '../../lib/search.js';

// Ranked search hits with highlighted matches. Arrow keys move, Enter opens, Esc clears (handled on the input).
export function SearchResults({ results, sel, setSel, q, open }) {
  const ts = terms(q);
  const list = useRef(null);
  useEffect(() => { list.current?.querySelector('.hit.on')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const Hl = ({ text }) => highlightParts(text, ts).map((p, i) => (p.hit ? <mark key={i}>{p.s}</mark> : <React.Fragment key={i}>{p.s}</React.Fragment>));
  const kindLabel = { lesson: 'Lesson', section: 'Section', example: 'Example' };
  return (
    <div className="side-part">
      <h3 className="hand">{results.length === 40 ? '40+ matches' : `${results.length} match${results.length === 1 ? '' : 'es'}`}</h3>
      {results.length === 0 && <p className="empty">Nothing found. Try “ownership”, “iterator” or a bit of code like “&mut”.</p>}
      <ul className="hits" id="search-results" role="listbox" ref={list} aria-label="Search results">
        {results.map((h, i) => (
          <li key={h.entry.id + (h.entry.anchor || '')} id={'hit-' + i} role="option" aria-selected={i === sel}
            className={'hit' + (i === sel ? ' on' : '')} onMouseEnter={() => setSel(i)} onClick={() => open(h)}>
            <span className="hit-title"><Hl text={h.entry.title} /></span>
            <span className="hit-meta">{kindLabel[h.entry.kind]}{h.entry.kind !== 'lesson' ? ' · ' + h.entry.lessonTitle : ' · ' + h.entry.part}</span>
            {h.snippet && <span className={'hit-snip' + (h.field === 'code' ? ' code-snip' : '')}><Hl text={h.snippet} /></span>}
          </li>
        ))}
      </ul>
      <p className="empty">↑ ↓ to move · Enter to open · Esc to clear</p>
    </div>
  );
}
