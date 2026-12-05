import React, { useEffect, useRef, useState } from 'react';
import Editor from '../../components/Editor.jsx';
import { Rich } from '../../components/Rich.jsx';
import { Console } from '../../components/Console.jsx';
import { CopyBtn } from '../../components/CopyBtn.jsx';
import { store } from '../../lib/storage.js';
import { norm, KNOWN } from '../../lib/known-outputs.js';
import { runLive, playUrl } from '../../lib/playground-api.js';
import { getSample, claudeRun, claudeExplain } from '../../lib/claude.js';

// An editable, runnable example with “What if…” experiment chips.
export function Playground({ example, storeKey, compact, id }) {
  const [code, setCode] = useState(() => store.get(storeKey, example.code));
  const [state, setState] = useState({ kind: 'idle' });
  const [active, setActive] = useState(null); // experiment index
  const [explain, setExplain] = useState(null);
  const [canAsk, setCanAsk] = useState(false);
  const timer = useRef(null);
  const live = useRef(null); // AbortController of the live run in flight
  const edited = norm(code) !== norm(example.code);
  const exps = example.experiments || [];

  useEffect(() => { store.set(storeKey, code); }, [code, storeKey]);
  useEffect(() => { getSample().then((s) => setCanAsk(!!s)); return () => { clearTimeout(timer.current); live.current?.abort(); }; }, []);


  // Unchanged code shows its precompiled output instantly; edited code (or “Run live”) goes to the Rust Playground.
  // If the Playground can’t be reached, precompiled output is the fallback, then Claude, then the offline note.
  const run = async (src = code, forceLive = false) => {
    clearTimeout(timer.current);
    live.current?.abort();
    const known = KNOWN.get(norm(src));
    if (known && !forceLive) {
      setState({ kind: 'running', msg: 'cargo run' });
      timer.current = setTimeout(() => setState({ kind: 'done', res: known }), 380);
      return;
    }
    const ctl = new AbortController();
    live.current = ctl;
    setState({ kind: 'running', msg: 'Compiling on play.rust-lang.org…' });
    let why = '';
    try {
      const res = await runLive(src, ctl.signal);
      if (!ctl.signal.aborted) setState({ kind: 'done', res });
      return;
    } catch (e) {
      if (ctl.signal.aborted || e.kind === 'aborted') return;
      why = e.message;
    }
    if (known) { setState({ kind: 'done', res: { ...known, fallback: why } }); return; }
    const s = await getSample();
    if (!s) { setState({ kind: 'offline', reason: why }); return; }
    setState({ kind: 'running', msg: 'Playground unreachable. Asking Claude to check your edit…' });
    try {
      const res = await claudeRun(src);
      setState(res ? { kind: 'done', res } : { kind: 'offline' });
    } catch (e) {
      setState({ kind: 'fail', msg: e && e.code === 'rate_limited' ? 'Too many checks in a row. Wait a moment, or run it on the official Playground.' : 'Couldn’t check this edit right now. Run it on the official Playground instead.' });
    }
  };

  const tryExp = (i) => {
    const x = exps[i];
    setActive(i);
    setCode(x.code);
    run(x.code);
  };
  const reset = () => { setCode(example.code); setActive(null); setState({ kind: 'idle' }); };

  const doExplain = async () => {
    setExplain({ text: '', busy: true });
    try {
      await claudeExplain(code, (t) => setExplain({ text: t, busy: true }));
      setExplain((e) => ({ ...e, busy: false }));
    } catch { setExplain({ text: 'Couldn’t get an explanation right now.', busy: false }); }
  };

  return (
    <div className={'pg card' + (compact ? ' compact' : '')} id={id}>
      <div className="pg-head">
        <span className="dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="pg-title">{example.title}</span>
        {edited && <span className="badge">edited</span>}
      </div>
      {example.note && <p className="pg-note"><Rich text={example.note} /></p>}
      <Editor value={code} onChange={(v) => { setCode(v); if (active != null && v !== exps[active].code) setActive(null); }} onRun={() => run()} label={example.title} />
      <div className="pg-actions">
        <button className="btn primary run" onClick={() => run()}>▶ Run</button>
        {KNOWN.has(norm(code)) && <button className="btn sm" onClick={() => run(code, true)} title="Compile this exact code on play.rust-lang.org now">⚡ Run live</button>}
        {edited && <button className="btn sm" onClick={reset}>↺ Reset</button>}
        <CopyBtn text={code} />
        {canAsk && <button className="btn ghost sm" onClick={doExplain}>Explain this code</button>}
        <a className="btn ghost sm" href={playUrl(code)} target="_blank" rel="noopener noreferrer">Open in Playground ↗</a>
      </div>
      {exps.length > 0 && (
        <div className="exps">
          <span className="exps-label hand">What if…</span>
          {exps.map((x, i) => (
            <button key={i} className={'chip' + (active === i ? ' on' : '')} onClick={() => tryExp(i)}>{x.label}</button>
          ))}
        </div>
      )}
      {active != null && <p className="exp-explain"><b>Why: </b><Rich text={exps[active].explain} /></p>}
      <Console state={state} href={playUrl(code)} />
      {explain && (
        <div className="explain">
          <div className="c-head"><span className="pill">Explained by Claude</span><button className="link" onClick={() => setExplain(null)}>Close</button></div>
          <div className="explain-text">{explain.text ? explain.text.split('\n').filter(Boolean).map((p, i) => <p key={i}><Rich text={p} /></p>) : <p>Thinking…</p>}</div>
        </div>
      )}
    </div>
  );
}
