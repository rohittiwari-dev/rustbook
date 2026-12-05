// “Fix the compiler error”: broken programs taken from the lessons’ what-if experiments and
// common-mistake cards, each with its real rustc error. Edit until it compiles and prints what the original did.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LESSONS } from './data.js';
import Editor from './Editor.jsx';
import { store, norm, KNOWN, GEN, Rich, Console, RUSTC } from './shared.jsx';
import { runLive, playUrl } from './playground-api.js';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const LEVEL_OF = {
  'Why Rust?': 'Beginner', 'Start here': 'Beginner', 'Coming from…': 'Beginner', Ownership: 'Beginner',
  'Shaping data': 'Intermediate', 'Reusable code': 'Intermediate', 'Skill builder': 'Intermediate',
  'Power tools': 'Advanced', 'Mental models': 'Advanced', Projects: 'Advanced',
  'Expert corner': 'Expert',
};
const ok0 = (g) => g && g.ok && !g.exit;

function buildPuzzles() {
  const out = [];
  for (const l of LESSONS) {
    const level = LEVEL_OF[l.part] || 'Intermediate';
    l.examples.forEach((e, i) => {
      const base = GEN[`${l.id}/ex${i}`];
      if (!ok0(base)) return; // need a clean reference run to compare against
      e.experiments.forEach((x, j) => {
        const g = GEN[`${l.id}/ex${i}/x${j}`];
        if (!g || g.ok !== false) return;
        out.push({ key: `${l.id}/ex${i}/x${j}`, lesson: l.id, lessonTitle: l.title, part: l.part, level, anchor: 'e' + i,
          title: x.label, context: e.title, broken: x.code, fixed: e.code, expected: base.stdout, error: g.stderr, why: x.explain });
      });
    });
    const bad = GEN[`${l.id}/mistake/xbad`], fix = GEN[`${l.id}/mistake/xfix`];
    if (bad && bad.ok === false && ok0(fix)) {
      out.push({ key: `${l.id}/mistake`, lesson: l.id, lessonTitle: l.title, part: l.part, level, anchor: null,
        title: 'Common mistake', context: l.title, broken: l.mistake.bad, fixed: l.mistake.fix, expected: fix.stdout, error: bad.stderr, why: l.mistake.why });
    }
  }
  return out;
}
export const PUZZLES = buildPuzzles();
const PARTS_IN_GAME = [...new Set(PUZZLES.map((p) => p.part))];

// first line where the broken and fixed programs differ (1-based), for hint #2
function firstDiff(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || '').trim() !== (y[i] || '').trim()) return i + 1;
  return 1;
}
// lines that change between broken and fixed, for “reveal”
function changedLines(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  let s = 0; while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let ex = x.length - 1, ey = y.length - 1;
  while (ex >= s && ey >= s && x[ex] === y[ey]) { ex--; ey--; }
  return { from: x.slice(s, ex + 1), to: y.slice(s, ey + 1), line: s + 1 };
}
const same = (a, b) => (a || '').trimEnd() === (b || '').trimEnd();

const EMPTY = { solved: {}, score: 0, streak: 0, best: 0 };

export default function FixGame({ go }) {
  const [stats, setStats] = useState(() => ({ ...EMPTY, ...store.get('rs-fix', {}) }));
  const [level, setLevel] = useState(() => store.get('rs-fix-level', 'All'));
  const [topic, setTopic] = useState(() => store.get('rs-fix-topic', 'All'));
  const [hideSolved, setHideSolved] = useState(() => store.get('rs-fix-hide', false));
  const [key, setKey] = useState(() => store.get('rs-fix-pos', null));
  useEffect(() => store.set('rs-fix', stats), [stats]);
  useEffect(() => { store.set('rs-fix-level', level); store.set('rs-fix-topic', topic); store.set('rs-fix-hide', hideSolved); }, [level, topic, hideSolved]);

  const list = useMemo(() => PUZZLES.filter((p) => (level === 'All' || p.level === level) && (topic === 'All' || p.part === topic) && (!hideSolved || !(p.key in stats.solved) || p.key === key)), [level, topic, hideSolved, stats.solved, key]);
  const idx = Math.max(0, list.findIndex((p) => p.key === key));
  const puzzle = list[idx];
  useEffect(() => { if (puzzle && puzzle.key !== key) setKey(puzzle.key); }, [puzzle, key]);
  useEffect(() => { if (key) store.set('rs-fix-pos', key); }, [key]);
  const move = (d) => { if (list.length) setKey(list[(idx + d + list.length) % list.length].key); };

  const nSolved = Object.keys(stats.solved).length;
  return (
    <div className="fix">
      <h1 className="hand title">Fix the compiler error</h1>
      <p className="lede">Each card is a real program from the lessons, broken on purpose, with the exact error {RUSTC} gave. Edit it until it compiles <i>and</i> prints what the original printed. Fixes are checked live on the official Rust Playground; known answers are recognised instantly.</p>
      <div className="fix-score">
        <span className="progress-line">{nSolved} of {PUZZLES.length} fixed</span>
        <span className="fix-stat"><b>{stats.score}</b> points</span>
        <span className="fix-stat"><b>{stats.streak}</b> streak{stats.best ? <> · best {stats.best}</> : null}</span>
      </div>
      <div className="bar"><i style={{ width: (nSolved / PUZZLES.length) * 100 + '%' }} /></div>

      <div className="exps fix-filters">
        <span className="exps-label hand">Level</span>
        {['All', ...LEVELS].map((lv) => <button key={lv} className={'chip' + (level === lv ? ' on' : '')} aria-pressed={level === lv} onClick={() => setLevel(lv)}>{lv}</button>)}
        <label className="fix-topic">
          <span className="exps-label hand">Topic</span>
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="All">All topics</option>
            {PARTS_IN_GAME.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="fix-hide"><input type="checkbox" checked={hideSolved} onChange={(e) => setHideSolved(e.target.checked)} /> Hide fixed</label>
      </div>

      {puzzle
        ? <Puzzle key={puzzle.key} p={puzzle} n={idx + 1} total={list.length} stats={stats} setStats={setStats} move={move} go={go} />
        : <section className="card"><p>No puzzles match these filters{hideSolved ? ' — you’ve fixed them all! Untick “Hide fixed” to replay.' : '.'}</p></section>}
    </div>
  );
}

function Puzzle({ p, n, total, stats, setStats, move, go }) {
  const [code, setCode] = useState(p.broken);
  const [hints, setHints] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [verdict, setVerdict] = useState(null); // {kind:'win'|'no'|'unverified'|'checking', msg, res}
  const ctl = useRef(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const solvedBefore = p.key in stats.solved;
  const diff = useMemo(() => changedLines(p.broken, p.fixed), [p]);

  const award = (how) => {
    setStats((s) => {
      if (p.key in s.solved) return s;
      const pts = revealed ? 0 : Math.max(4, 10 - 3 * hints);
      const streak = revealed ? 0 : s.streak + 1;
      return { ...s, solved: { ...s.solved, [p.key]: pts }, score: s.score + pts, streak, best: Math.max(s.best, streak) };
    });
    const pts = revealed ? 0 : Math.max(4, 10 - 3 * hints);
    setVerdict({ kind: 'win', msg: (solvedBefore ? 'Fixed again. ' : revealed ? 'Fixed (answer revealed, so no points). ' : `Fixed! +${pts} points. `) + how });
  };
  const judge = (res) => {
    if (!res.ok) return setVerdict({ kind: 'no', msg: 'Still doesn’t compile. Read the new error below.', res });
    if (res.exit) return setVerdict({ kind: 'no', msg: 'It compiles now, but it panics at runtime.', res });
    if (same(res.stdout, p.expected)) return award(res.live ? 'Verified live on play.rust-lang.org.' : `Matches the real ${RUSTC} output.`);
    setVerdict({ kind: 'no', msg: 'It compiles, but the output isn’t what the original program printed. Keep the program’s meaning; fix only what the compiler complains about.', res });
  };
  const check = async () => {
    ctl.current?.abort();
    if (norm(code) === norm(p.broken)) return setVerdict({ kind: 'no', msg: 'That’s still the broken code. Change something first.' });
    if (norm(code) === norm(p.fixed)) return award('Same as the lesson’s working version.');
    const known = KNOWN.get(norm(code));
    if (known) return judge(known);
    const c = new AbortController();
    ctl.current = c;
    setVerdict({ kind: 'checking', msg: 'Compiling on play.rust-lang.org…' });
    try {
      const res = await runLive(code, c.signal);
      if (!c.signal.aborted) judge(res);
    } catch (e) {
      if (c.signal.aborted || e.kind === 'aborted') return;
      setVerdict({ kind: 'unverified', msg: `Couldn’t verify this fix automatically (${e.message}) and it isn’t the known answer. Run it on the official Playground and compare the output with “Expected output” below.` });
    }
  };
  const giveHint = () => { setHints((h) => Math.min(h + 1, 2)); };
  const reveal = () => {
    setRevealed(true);
    if (!solvedBefore) setStats((s) => ({ ...s, streak: 0 }));
  };
  const res = verdict && verdict.res;
  const lessonGo = () => go(p.lesson, p.anchor);

  return (
    <section className="pg card fix-card">
      <div className="pg-head">
        <span className="dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="pg-title">{p.title}</span>
        <span className="badge">{p.level}</span>
        {solvedBefore && <span className="badge fixed">✓ fixed</span>}
        <span className="grow" />
        <span className="fix-count">{n} / {total}</span>
      </div>
      <p className="pg-note">From <button className="link" onClick={lessonGo}>{p.lessonTitle}</button> · {p.part} · “{p.context}”</p>
      <div className="console fix-error">
        <div className="c-head"><span className="pill bad">Compile error</span><span className="src">Real output · {RUSTC}</span></div>
        <pre className="c-err-out red">{p.error}</pre>
      </div>
      <Editor value={code} onChange={(v) => { setCode(v); if (verdict && verdict.kind !== 'checking') setVerdict(null); }} onRun={check} label={'Fix: ' + p.title} />
      <div className="pg-actions">
        <button className="btn primary run" onClick={check} disabled={verdict?.kind === 'checking'}>✔ Check fix</button>
        <button className="btn sm" onClick={giveHint} disabled={hints >= 2}>💡 Hint {hints ? `(${hints}/2)` : ''}</button>
        <button className="btn sm" onClick={reveal} disabled={revealed}>Reveal answer</button>
        {code !== p.broken && <button className="btn sm" onClick={() => { setCode(p.broken); setVerdict(null); }}>↺ Reset</button>}
        <span className="grow" />
        <a className="btn ghost sm" href={playUrl(code)} target="_blank" rel="noopener noreferrer">Open in Playground ↗</a>
      </div>
      {(hints > 0 || revealed) && (
        <div className="fix-help">
          {hints >= 1 && <p><b className="hand">Hint 1.</b> <Rich text={p.why} /></p>}
          {hints >= 2 && <p><b className="hand">Hint 2.</b> Look at line {firstDiff(p.broken, p.fixed)}; that’s where the working version differs.</p>}
          {revealed && (
            <div className="fix-reveal">
              <p><b className="hand">Answer.</b> Around line {diff.line}, change</p>
              <pre className="code fix-diff"><span className="del">{diff.from.map((l) => '- ' + l).join('\n') || '- (nothing)'}</span>{'\n'}<span className="add">{diff.to.map((l) => '+ ' + l).join('\n') || '+ (delete those lines)'}</span></pre>
              <button className="btn sm" onClick={() => { setCode(p.fixed); setVerdict(null); }}>Load the fix</button>
            </div>
          )}
        </div>
      )}
      {verdict && (
        <div className={'fix-verdict ' + verdict.kind} aria-live="polite">
          <p><b>{verdict.kind === 'win' ? '🎉 ' : verdict.kind === 'no' ? '✗ ' : verdict.kind === 'checking' ? '' : '? '}</b>{verdict.msg}</p>
          {verdict.kind === 'unverified' && <a className="btn sm" href={playUrl(code)} target="_blank" rel="noopener noreferrer">Compile it on play.rust-lang.org ↗</a>}
        </div>
      )}
      {res && <Console state={{ kind: 'done', res }} href={playUrl(code)} />}
      <div className="fix-expect">
        <span className="exps-label hand">Expected output</span>
        <pre className="c-out">{p.expected || '(no output)'}</pre>
      </div>
      <div className="pg-actions fix-nav">
        <button className="btn sm" onClick={() => move(-1)}>← Previous</button>
        <button className="btn sm" onClick={lessonGo}>Back to the lesson</button>
        <span className="grow" />
        <button className="btn sm" onClick={() => move(1)}>{verdict?.kind === 'win' ? 'Next puzzle →' : 'Skip →'}</button>
      </div>
    </section>
  );
}
