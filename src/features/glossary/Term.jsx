import React from 'react';
import { BY_ID } from '../../content/index.js';
import { TERMS } from './gloss.js';

// A dotted-underlined term; hover, keyboard focus or a tap shows its definition (pure CSS via :hover/:focus-within).
export function Term({ i, children }) {
  const t = TERMS[i];
  const l = BY_ID[t.lesson];
  return (
    <span className="gloss" tabIndex={0} aria-label={`${children}: glossary term`}>
      {children}
      <span className="gloss-tip" role="tooltip">
        <b>{t.term}</b> {t.def}
        {l && <> <a href={'#' + l.id}>Read: {l.title} →</a></>}
      </span>
    </span>
  );
}
