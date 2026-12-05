// Pieces shared by the lesson pages, the playground and the “Fix the compiler
// error” game: storage, rich text, the precompiled-output lookup and the console.
import React from 'react';
import { LESSONS, snippets } from './data.js';
import GEN from './generated.json';

export { GEN };
export const RUSTC = 'rustc 1.97';

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
export const norm = (c) => c.replace(/\s+/g, ' ').trim();

// Every snippet we compiled ahead of time, looked up by its (whitespace-normalised) code.
export const KNOWN = new Map();
for (const s of snippets()) if (s.code && GEN[s.key]) KNOWN.set(norm(s.code), GEN[s.key]);
for (const l of LESSONS) l.examples.forEach((e) => { if (e.verify === false) KNOWN.set(norm(e.code), { ok: true, stdout: e.output + '\n', stderr: '', exit: 0, manual: true }); });

export function Rich({ text }) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((p, i) => (p.startsWith('`') && p.endsWith('`') && p.length > 2 ? <code key={i} className="ic">{p.slice(1, -1)}</code> : <React.Fragment key={i}>{p}</React.Fragment>));
}

export function Console({ state, href, idleText }) {
  if (state.kind === 'idle') return <div className="console idle"><span className="prompt">$</span> {idleText || <>Press <b>Run</b> (or Ctrl/⌘ + Enter). Unchanged examples show their precompiled output instantly; edited code runs live on the official Rust Playground.</>}</div>;
  if (state.kind === 'running') return <div className="console" aria-live="polite"><span className="prompt">$</span> {state.msg}<span className="blink">▌</span></div>;
  if (state.kind === 'offline') {
    return (
      <div className="console" aria-live="polite">
        <p className="c-note">{state.reason ? state.reason + ' ' : ''}This edited version hasn’t been compiled here before, so there is no saved output to fall back on. Run it on the official Rust Playground instead; it takes a couple of seconds.</p>
        <a className="btn primary sm" href={href} target="_blank" rel="noopener noreferrer">Compile it on play.rust-lang.org ↗</a>
      </div>
    );
  }
  if (state.kind === 'fail') return <div className="console" aria-live="polite"><p className="c-err">{state.msg}</p><a className="btn sm" href={href} target="_blank" rel="noopener noreferrer">Open in Rust Playground ↗</a></div>;
  const r = state.res;
  const panicked = r.ok && r.exit && r.exit !== 0;
  const src = r.live ? 'Live · play.rust-lang.org (stable)'
    : r.claude ? 'Predicted by Claude — confirm on the official Playground'
    : r.manual ? 'Output from the official Playground (needs tokio)'
    : r.fallback ? `Precompiled output · ${RUSTC} (live run failed: ${r.fallback.replace(/\.$/, "")})`
    : `Real output · ${RUSTC}`;
  return (
    <div className="console" aria-live="polite">
      <div className="c-head">
        {!r.ok ? <span className="pill bad">Compile error</span> : panicked ? <span className="pill warn">Panicked at runtime</span> : <span className="pill good">Ran fine</span>}
        <span className={'src ' + (r.claude ? 'ai' : r.live ? 'live' : '')}>{src}</span>
      </div>
      {r.ok && <pre className="c-out">{r.stdout || '(no output)'}</pre>}
      {r.stderr && <pre className={'c-err-out' + (!r.ok || panicked ? ' red' : '')}>{r.stderr}</pre>}
      {r.explanation && <p className="c-note"><Rich text={r.explanation} /></p>}
    </div>
  );
}
