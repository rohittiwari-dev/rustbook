import React from 'react';
import { splitTerms } from '../features/glossary/gloss.js';
import { Term } from '../features/glossary/Term.jsx';

// Prose with `inline code` spans. Pass terms (a Set of glossary term indexes, from planGloss)
// to underline the first appearance of each of those terms with a definition tooltip.
export function Rich({ text, terms }) {
  const parts = text.split(/(`[^`]+`)/g);
  const left = terms ? new Set(terms) : null;
  return parts.map((p, i) => {
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="ic">{p.slice(1, -1)}</code>;
    if (!left || !left.size) return <React.Fragment key={i}>{p}</React.Fragment>;
    return (
      <React.Fragment key={i}>
        {splitTerms(p).map((s, j) => {
          if (typeof s === 'string') return s;
          if (!left.has(s.i)) return s.match;
          left.delete(s.i);
          return <Term key={j} i={s.i}>{s.match}</Term>;
        })}
      </React.Fragment>
    );
  });
}
