// Precompiled results for every snippet in the lessons (content/generated/generated.json, made by scripts/gen.mjs),
// looked up by whitespace-normalised code so unchanged examples show their real output instantly.
import { LESSONS, snippets } from '../content/index.js';
import GEN from '../content/generated/generated.json';

export { GEN };
export const RUSTC = 'rustc 1.97';
export const norm = (c) => c.replace(/\s+/g, ' ').trim();

export const KNOWN = new Map();
for (const s of snippets()) if (s.code && GEN[s.key]) KNOWN.set(norm(s.code), GEN[s.key]);
for (const l of LESSONS) l.examples.forEach((e) => { if (e.verify === false) KNOWN.set(norm(e.code), { ok: true, stdout: e.output + '\n', stderr: '', exit: 0, manual: true }); });
