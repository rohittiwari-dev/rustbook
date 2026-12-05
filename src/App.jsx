import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PARTS, LESSONS } from './data.js';
import { highlight } from './highlight.js';
import Editor from './Editor.jsx';
import { Wobble, Crab, MoveDiagram, BorrowDiagram } from './Doodles.jsx';
import { store, norm, KNOWN, Rich, Console, RUSTC } from './shared.jsx';
import { runLive, playUrl } from './playground-api.js';
import { buildIndex, search, terms, highlightParts } from './search.js';
import FixGame, { PUZZLES } from './FixGame.jsx';

const BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
const INDEX = buildIndex(LESSONS);

// Section jumps from search: the target element id is remembered here and scrolled to once the lesson has rendered.
let pendingAnchor = null;
const anchorId = (lessonId, anchor) => `s-${lessonId}-${anchor}`;
function scrollToAnchor(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ block: 'start' });
  el.classList.remove('flash');
  void el.offsetWidth; // restart the animation
  el.classList.add('flash');
  return true;
}
// Progress lives in localStorage. Old or hand-edited values can be the wrong shape, so they are cleaned on read.
const readDone = () => { const v = store.get('rs-done', []); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; };
const readGot = () => { const v = store.get('rs-got', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
const onKeyToggle = (fn) => (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fn(); } };

/* ---------- Claude (sample capability), optional ---------- */
let sampleP = null;
const getSample = () => {
  if (!sampleP) sampleP = window.claude && window.claude.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
  return sampleP;
};

async function claudeRun(code) {
  const sample = await getSample();
  if (!sample) return null;
  const prompt = `You are acting as the Rust compiler (rustc 1.97, edition 2021, std only) and then as the running program.
Decide exactly what happens when this program is compiled and run with no stdin and no network.
Reply with ONLY a JSON object, no prose, in this shape:
{"compiles": true|false, "stdout": "exact program output", "stderr": "rustc errors in rustc's own format if it does not compile, or the panic message, otherwise empty", "explanation": "one or two short sentences for a beginner about what happened and, if there is an error, how to fix it"}

Program:
${code}`;
  const res = await sample(prompt, { modelTier: 'default' });
  const m = (res.text || '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('No answer');
  const j = JSON.parse(m[0]);
  return { ok: !!j.compiles, stdout: String(j.stdout || ''), stderr: String(j.stderr || ''), exit: j.compiles && /panicked/.test(j.stderr || '') ? 101 : 0, explanation: String(j.explanation || ''), claude: true };
}

async function claudeExplain(code, onText) {
  const sample = await getSample();
  if (!sample) return false;
  const prompt = `Explain this Rust program to a beginner in plain, friendly English.
Walk through it in small chunks: for each chunk, write the relevant code in backticks, then 1-3 short sentences on what it does and why.
Point out any ownership, borrowing or type ideas it shows. End with a line starting "Key idea:".
Under 280 words. No headings, no tables.

${code}`;
  await sample(prompt, { modelTier: 'default', onText: ({ text }) => onText(text) });
  return true;
}

/* ---------- small helpers ---------- */
function CopyBtn({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  const go = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* clipboard refused */ }
  };
  return <button className="btn ghost sm" onClick={go}>{done ? 'Copied ✓' : label}</button>;
}

// Comparison tables in deep sections: { head: [...], rows: [[...], ...] }. Cells use the same Rich text as paragraphs.
function Table({ t }) {
  return (
    <div className="tbl-wrap scroll">
      <table className="tbl">
        <thead><tr>{t.head.map((h, i) => <th key={i} scope="col"><Rich text={h} /></th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row"><Rich text={c} /></th> : <td key={j}><Rich text={c} /></td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

function StaticCode({ code, lang }) {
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

/* ---------- the playground ---------- */
function Playground({ example, storeKey, compact, id }) {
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

function Quiz({ quiz, id }) {
  const [pick, setPick] = useState(null);
  return (
    <section className="card quiz">
      <h3 className="hand">Quick check</h3>
      <p className="q">{quiz.q}</p>
      <div className="opts">
        {quiz.options.map((o, i) => {
          const st = pick == null ? '' : i === quiz.answer ? 'right' : i === pick ? 'wrong' : 'dim';
          return <button key={id + i} className={'opt ' + st} onClick={() => setPick(i)} disabled={pick != null}>{o}</button>;
        })}
      </div>
      {pick != null && (
        <p className={'verdict ' + (pick === quiz.answer ? 'ok' : 'no')}>
          <b>{pick === quiz.answer ? 'Nailed it! ' : 'Not quite. '}</b>{quiz.why}{' '}
          <button className="link" onClick={() => setPick(null)}>Try again</button>
        </p>
      )}
    </section>
  );
}

// A tickable “Remember” list. Ticks are kept per lesson in localStorage (rs-got) and shared with the Reminders page.
function RememberList({ lesson, got, toggleGot }) {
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
const gotCount = (got, l) => (got[l.id] || []).filter((i) => i < l.remember.length).length;

/* ---------- views ---------- */
function Home({ done: rawDone, go, toggleDone }) {
  const done = rawDone.filter((id) => BY_ID[id]);
  const next = LESSONS.find((l) => !done.includes(l.id)) || LESSONS[0];
  const nEx = LESSONS.reduce((n, l) => n + l.examples.length + l.deep.filter((d) => d.code && !d.lang && d.run !== false).length, 0);
  const nX = LESSONS.reduce((n, l) => n + l.examples.reduce((m, e) => m + e.experiments.length, 0), 0);
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <h1 className="hand">Rust, sketched out.</h1>
          <p className="lede">The official Rust Book, retold in plain words on notebook paper. {LESSONS.length} lessons, {nEx} runnable programs, {nX} “what if” experiments with real compiler output, a reminder card for every topic, a quiz to check yourself and {PUZZLES.length} “fix the compiler error” puzzles.</p>
          <div className="hero-cta">
            <button className="btn primary big" onClick={() => go(next.id)}>{done.length ? 'Continue: ' : 'Start: '}{next.title} →</button>
            <button className="btn big" onClick={() => go('scratch')}>Open playground</button>
            <button className="btn big" onClick={() => go('fix')}>Fix the compiler error</button>
          </div>
          <p className="progress-line">{done.length} of {LESSONS.length} lessons ticked off</p>
          <div className="bar"><i style={{ width: (done.length / LESSONS.length) * 100 + '%' }} /></div>
        </div>
        <div className="hero-art"><Crab size={260} wave /><span className="sticky">Break things on purpose.<br />The compiler is a friendly teacher.</span></div>
      </section>
      <section className="map">
        {PARTS.map((p, pi) => (
          <div className="map-part" key={p.part}>
            <h2 className="hand"><span className="num">{pi + 1}</span>{p.part}</h2>
            <div className="stops">
              {p.lessons.map((l) => (
                <div key={l.id} className="stop-wrap">
                  <button className={'stop card' + (done.includes(l.id) ? ' done' : '')} onClick={() => go(l.id)}>
                    <span className="stop-title">{l.title}</span>
                    <span className="stop-tag">{l.tag}</span>
                  </button>
                  <button className={'tick' + (done.includes(l.id) ? '' : ' off')} role="checkbox" aria-checked={done.includes(l.id)}
                    aria-label={(done.includes(l.id) ? 'Untick ' : 'Tick off ') + l.title} title={done.includes(l.id) ? 'Learned (click to undo)' : 'Mark as learned'}
                    onClick={() => toggleDone(l.id)}>{done.includes(l.id) ? '✓' : ''}</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function Lesson({ lesson, done, toggleDone, got, toggleGot, go }) {
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const isDone = done.includes(lesson.id);
  useEffect(() => {
    if (!pendingAnchor) return;
    const target = pendingAnchor;
    pendingAnchor = null;
    // wait a frame so the hashchange scroll-to-top has happened first
    requestAnimationFrame(() => scrollToAnchor(target));
  }, [lesson.id]);
  return (
    <article className="lesson">
      <p className="crumb">{lesson.part} · lesson {idx + 1} of {LESSONS.length}</p>
      <h1 className="hand title">{lesson.title}</h1>
      <p className="lede"><Rich text={lesson.intro} /></p>
      <nav className="toc scroll" aria-label="On this page">
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('ideas')?.scrollIntoView(); }}>Big ideas</a>
        {lesson.deep.length > 0 && <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('explained')?.scrollIntoView(); }}>Explained</a>}
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('try')?.scrollIntoView(); }}>Playground</a>
        <a href={'#' + lesson.id} onClick={(e) => { e.preventDefault(); document.getElementById('recap')?.scrollIntoView(); }}>Recap & quiz</a>
      </nav>

      <section className="card points" id="ideas">
        <h2 className="hand">The big ideas</h2>
        <ul>{lesson.points.map((p, i) => <li key={i}><Rich text={p} /></li>)}</ul>
      </section>

      {lesson.diagram === 'move' && <MoveDiagram />}
      {lesson.diagram === 'borrow' && <BorrowDiagram />}

      {lesson.deep.length > 0 && (
        <section id="explained">
          <h2 className="hand section">Explained, step by step</h2>
          {lesson.deep.map((d, k) => (
            <div className="deep" key={k} id={anchorId(lesson.id, 'd' + k)}>
              <h3 className="hand"><span className="deep-n">{k + 1}</span>{d.h}</h3>
              {d.text.map((t, i) => <p key={i}><Rich text={t} /></p>)}
              {d.table && <Table t={d.table} />}
              {d.code && (d.lang || d.run === false
                ? <StaticCode code={d.code} lang={d.lang} />
                : <Playground compact example={{ title: 'Try it', code: d.code }} storeKey={`rs2-deep-${lesson.id}-${k}`} />)}
            </div>
          ))}
        </section>
      )}

      <section id="try">
        <h2 className="hand section">Playground</h2>
        <p className="hint">Press <b>Run</b> to see the real output. Tap a <b>What if…</b> chip to break the code on purpose and read the actual compiler message. Edit anything you like; your changes are kept in this browser.</p>
        {lesson.examples.map((ex, i) => <Playground key={lesson.id + i} id={anchorId(lesson.id, 'e' + i)} example={ex} storeKey={`rs2-code-${lesson.id}-${i}`} />)}
      </section>

      <div className="duo" id="recap">
        <section className="card remember">
          <span className="tape" aria-hidden="true" />
          <h2 className="hand">Remember</h2>
          <p className="tick-count">{gotCount(got, lesson)} of {lesson.remember.length} ticked: tap a line once it sticks</p>
          <RememberList lesson={lesson} got={got} toggleGot={toggleGot} />
        </section>
        <section className="card mistake">
          <h2 className="hand">Common mistake</h2>
          <pre className="code bad" dangerouslySetInnerHTML={{ __html: highlight(lesson.mistake.bad) }} />
          <p className="why">{lesson.mistake.why}</p>
          <p className="fix-label">Fix:</p>
          <pre className="code good" dangerouslySetInnerHTML={{ __html: highlight(lesson.mistake.fix) }} />
        </section>
      </div>

      <Quiz quiz={lesson.quiz} id={lesson.id} />

      <div className="lesson-foot">
        <button className={'btn ' + (isDone ? '' : 'primary')} aria-pressed={isDone} onClick={() => toggleDone(lesson.id)}>{isDone ? '✓ Learned (undo)' : 'Mark as learned'}</button>
        <a className="btn ghost" href={lesson.official} target="_blank" rel="noopener noreferrer">Official chapter ↗</a>
      </div>
      <nav className="pager">
        {prev ? <button className="btn" onClick={() => go(prev.id)}>← {prev.title}</button> : <span />}
        {next ? <button className="btn primary" onClick={() => go(next.id)}>{next.title} →</button> : <button className="btn" onClick={() => go('cheatsheet')}>Reminder cards →</button>}
      </nav>
    </article>
  );
}

function CheatSheet({ go, got, toggleGot }) {
  const total = LESSONS.reduce((n, l) => n + l.remember.length, 0);
  const ticked = LESSONS.reduce((n, l) => n + gotCount(got, l), 0);
  return (
    <div className="cheat">
      <h1 className="hand title">Reminder cards</h1>
      <p className="lede">Every “Remember” note in one place. Skim it before an interview, a code review, or whenever Rust feels foggy. Tick a card line once you know it cold.</p>
      <p className="progress-line">{ticked} of {total} reminders ticked</p>
      <div className="bar"><i style={{ width: (total ? (ticked / total) * 100 : 0) + '%' }} /></div>
      <div className="cheat-grid">
        {LESSONS.map((l, i) => (
          <section key={l.id} className="card cheat-card" style={{ '--tilt': ((i % 5) - 2) * 0.45 + 'deg' }}>
            <h2 className="hand"><button className="link" onClick={() => go(l.id)}>{l.title}</button></h2>
            <RememberList lesson={l} got={got} toggleGot={toggleGot} />
          </section>
        ))}
      </div>
    </div>
  );
}

const STARTERS = [
  { title: 'Hello', code: `fn main() {\n    let crabs = ["Ferris", "Corro", "Rusty"];\n    for (i, name) in crabs.iter().enumerate() {\n        println!("{}. {name} says hi", i + 1);\n    }\n}` },
  { title: 'Struct + impl', code: `#[derive(Debug)]\nstruct Account { owner: String, balance: i64 }\n\nimpl Account {\n    fn deposit(&mut self, amount: i64) { self.balance += amount; }\n}\n\nfn main() {\n    let mut acc = Account { owner: "Ana".into(), balance: 0 };\n    acc.deposit(50);\n    println!("{:?}", acc);\n}` },
  { title: 'Iterators', code: `fn main() {\n    let words = ["rust", "is", "fun", "and", "fast"];\n    let long: Vec<String> = words\n        .iter()\n        .filter(|w| w.len() > 2)\n        .map(|w| w.to_uppercase())\n        .collect();\n    println!("{:?}", long);\n}` },
  { title: 'Error handling', code: `fn half(n: i32) -> Result<i32, String> {\n    if n % 2 == 0 { Ok(n / 2) } else { Err(format!("{n} is odd")) }\n}\n\nfn main() {\n    for n in [10, 7] {\n        match half(n) {\n            Ok(v) => println!("half of {n} is {v}"),\n            Err(e) => println!("error: {e}"),\n        }\n    }\n}` },
];

function FreePlay() {
  const [pick, setPick] = useState(0);
  const ex = STARTERS[pick];
  return (
    <div className="free">
      <h1 className="hand title">Playground</h1>
      <p className="lede">Your own scratch pad. Start from a template or paste any Rust program. Programs from the lessons show their real output straight away; new code is compiled live on the official Rust Playground (play.rust-lang.org).</p>
      <div className="exps">
        <span className="exps-label hand">Start from</span>
        {STARTERS.map((s, i) => <button key={s.title} className={'chip' + (pick === i ? ' on' : '')} onClick={() => setPick(i)}>{s.title}</button>)}
      </div>
      <Playground key={pick} example={ex} storeKey={'rs2-scratch-' + pick} />
      <section className="card tips">
        <h2 className="hand">Playground tips</h2>
        <ul>
          <li>Ctrl + Enter (⌘ + Enter on Mac) runs the code. Tab indents, Ctrl/⌘ + Z undoes.</li>
          <li>Brackets and quotes close themselves, and matching brackets light up.</li>
          <li>The official Playground can also run tests, Clippy and the top 100 crates (tokio, serde, rand…).</li>
        </ul>
      </section>
    </div>
  );
}

/* ---------- app shell ---------- */
const readHash = () => decodeURIComponent((location.hash || '').slice(1));

function initialTheme() {
  const saved = store.get('rs-mode', null);
  if (saved === 'light' || saved === 'dark') return saved;
  const host = document.documentElement.getAttribute('data-theme');
  if (host === 'light' || host === 'dark') return host;
  try { return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'light'; }
}

export default function App() {
  const [route, setRoute] = useState(readHash());
  const [done, setDone] = useState(readDone);
  const [got, setGot] = useState(readGot);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const searchRef = useRef(null);
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute('data-mode', theme);
    el.style.colorScheme = theme;
    store.set('rs-mode', theme);
  }, [theme]);
  useEffect(() => { store.set('rs-done', done); }, [done]);
  useEffect(() => { store.set('rs-got', got); }, [got]);
  // Keep ticks in sync when the site is open in more than one tab.
  useEffect(() => {
    const on = (e) => { if (e.key === 'rs-done') setDone(readDone()); if (e.key === 'rs-got') setGot(readGot()); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  useEffect(() => {
    const on = () => { setRoute(readHash()); setNavOpen(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // go(id) opens a page; go(id, anchor) also scrolls to a section ('d3') or example ('e1') of a lesson.
  const go = (id, anchor) => {
    const target = anchor ? anchorId(id, anchor) : null;
    if (readHash() === id) {
      setNavOpen(false);
      if (!target || !scrollToAnchor(target)) window.scrollTo(0, 0);
      return;
    }
    pendingAnchor = target;
    location.hash = id;
    if (!id) setRoute('');
  };
  const focusSearch = () => {
    setNavOpen(true);
    requestAnimationFrame(() => { searchRef.current?.focus(); searchRef.current?.select(); });
  };
  // Ctrl/⌘ + K anywhere, or / when not typing, jumps to the search box.
  useEffect(() => {
    const on = (e) => {
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); focusSearch(); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); focusSearch(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const toggleDone = (id) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const toggleGot = (id, i) => setGot((g) => { const cur = g[id] || []; return { ...g, [id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] }; });

  const results = useMemo(() => (q.trim() ? search(INDEX, q) : null), [q]);
  useEffect(() => { setSel(0); }, [q]);
  const openHit = (h) => go(h.entry.id, h.entry.anchor);
  const onSearchKey = (e) => {
    if (!results) { if (e.key === 'Escape') e.currentTarget.blur(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); openHit(results[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); setQ(''); }
  };

  const lesson = BY_ID[route];
  let view;
  if (lesson) view = <Lesson key={lesson.id} lesson={lesson} done={done} toggleDone={toggleDone} got={got} toggleGot={toggleGot} go={go} />;
  else if (route === 'cheatsheet') view = <CheatSheet go={go} got={got} toggleGot={toggleGot} />;
  else if (route === 'scratch') view = <FreePlay />;
  else if (route === 'fix') view = <FixGame go={go} />;
  else view = <Home done={done} go={go} toggleDone={toggleDone} />;

  return (
    <div className="shell">
      <Wobble />
      <header className="top">
        <button className="menu btn ghost" onClick={() => setNavOpen((o) => !o)} aria-label="Open lessons menu" aria-expanded={navOpen}>☰</button>
        <button className="brand" onClick={() => go('')}><Crab size={52} /><span className="hand">Rust, Sketched</span></button>
        <nav className="top-links">
          <button className={'tl' + (route === 'cheatsheet' ? ' on' : '')} onClick={() => go('cheatsheet')}>Reminders</button>
          <button className={'tl' + (route === 'scratch' ? ' on' : '')} onClick={() => go('scratch')}>Playground</button>
          <button className={'tl' + (route === 'fix' ? ' on' : '')} onClick={() => go('fix')}>Fix the error</button>
          <button className="tl tl-search" onClick={focusSearch} aria-label="Search lessons (Ctrl+K)">Search <kbd>Ctrl K</kbd></button>
        </nav>
        <div className="mode" role="group" aria-label="Theme">
          <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-pressed={theme === 'light'}>☀<span className="mode-label"> Paper</span></button>
          <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'}>☾<span className="mode-label"> Chalk</span></button>
        </div>
      </header>

      <div className="body">
        <aside className={'side' + (navOpen ? ' open' : '')}>
          <label className="search">
            <span className="sr">Search lessons, sections and code</span>
            <input ref={searchRef} type="search" placeholder="Search: borrow, Vec, ?, trait…  ( / )" value={q}
              onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey}
              role="combobox" aria-expanded={!!results} aria-controls="search-results" aria-autocomplete="list"
              aria-activedescendant={results && results[sel] ? 'hit-' + sel : undefined} />
          </label>
          {results ? (
            <SearchResults results={results} sel={sel} setSel={setSel} q={q} open={openHit} />
          ) : (
            PARTS.map((p) => (
              <div className="side-part" key={p.part}>
                <h3 className="hand">{p.part}</h3>
                {p.lessons.map((l) => <SideLink key={l.id} l={l} route={route} done={done} toggleDone={toggleDone} go={go} />)}
              </div>
            ))
          )}
          <p className="side-foot">Based on <a href="https://doc.rust-lang.org/book/" target="_blank" rel="noopener noreferrer">The Rust Programming Language</a> (MIT / Apache-2.0), rewritten for easy reading. Outputs compiled with {RUSTC}.</p>
        </aside>
        {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
        <main>{view}</main>
      </div>
    </div>
  );
}

// Ranked search hits with highlighted matches. Arrow keys move, Enter opens, Esc clears (handled on the input).
function SearchResults({ results, sel, setSel, q, open }) {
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

// The box toggles “learned”; the title opens the lesson. They are separate buttons so neither swallows the other’s click.
function SideLink({ l, route, done, toggleDone, go }) {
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
