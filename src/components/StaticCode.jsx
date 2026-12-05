import React from 'react';
import { highlight } from '../lib/highlight.js';
import { playUrl } from '../lib/playground-api.js';
import { CopyBtn } from './CopyBtn.jsx';

// Read-only code (shell, TOML, other languages, or Rust that needs crates): highlighted, copyable, no Run button.
export function StaticCode({ code, lang }) {
  const html = lang ? code.replace(/&/g, '&amp;').replace(/</g, '&lt;') : highlight(code);
  return (
    <div className="static card">
      <div className="static-bar">
        <span className="lang">{lang || 'rust'}</span>
        <span className="grow" />
        <CopyBtn text={code} />
        {!lang && <a className="btn ghost sm" href={playUrl(code)} target="_blank" rel="noopener noreferrer">Open in Playground ↗</a>}
      </div>
      <pre className="code" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
