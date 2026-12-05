// Live runs on the official Rust Playground (play.rust-lang.org).
// The /execute endpoint sends `access-control-allow-origin: *` and answers the
// CORS preflight, so browsers can call it directly. If a direct call fails at
// the network level during `npm run dev`, we retry through the Vite proxy
// (/play-api → https://play.rust-lang.org, see vite.config.js). The built
// single-file app has no proxy; “Open in Playground” always works.
const API = 'https://play.rust-lang.org/execute';
const DEV_PROXY = '/play-api/execute';
const TIMEOUT_MS = 25000;

export const playUrl = (code) => 'https://play.rust-lang.org/?version=stable&mode=debug&edition=2021&code=' + encodeURIComponent(code);

// Cargo prints its own progress lines on stderr; keep only what rustc and the program said.
export function cleanStderr(s) {
  return s
    .split('\n')
    .filter((l) => !/^\s*(Compiling playground|Finished `|Running `target)/.test(l) && !/^error: could not compile `playground`/.test(l))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

export class LiveError extends Error {
  constructor(kind, msg) { super(msg); this.kind = kind; } // kind: offline | timeout | rate | http | network
}

async function post(url, code, signal) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ channel: 'stable', mode: 'debug', edition: '2021', crateType: 'bin', tests: false, code, backtrace: false }),
    signal,
  });
}

// Returns the same shape as generated.json entries: { ok, stdout, stderr, exit, live: true }.
// ok = it compiled; exit != 0 with ok = it panicked or exited with an error.
export async function runLive(code, outer) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new LiveError('offline', 'You seem to be offline.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  outer?.addEventListener('abort', () => ctl.abort());
  let res;
  try {
    try {
      res = await post(API, code, ctl.signal);
    } catch (e) {
      if (ctl.signal.aborted) throw e;
      if (!import.meta.env?.DEV) throw e;
      res = await post(DEV_PROXY, code, ctl.signal); // blocked or unreachable: try the dev proxy
    }
  } catch (e) {
    if (ctl.signal.aborted && !outer?.aborted) throw new LiveError('timeout', 'The Playground took too long to answer.');
    if (outer?.aborted) throw new LiveError('aborted', 'Cancelled.');
    throw new LiveError('network', 'Couldn’t reach play.rust-lang.org.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new LiveError('rate', 'The Playground is rate-limiting requests. Wait a moment and try again.');
  if (!res.ok) throw new LiveError('http', `The Playground answered with HTTP ${res.status}.`);
  const j = await res.json();
  const raw = String(j.stderr || '');
  const compiled = !!j.success || /Running `target\//.test(raw);
  const m = /status (\d+)/.exec(j.exitDetail || '');
  const exit = j.success ? 0 : compiled ? (m ? Number(m[1]) : 101) : 1;
  return { ok: compiled, stdout: String(j.stdout || ''), stderr: cleanStderr(raw), exit, live: true };
}
