import { snippets, LESSONS } from '../src/data.js';
import { spawnSync } from 'child_process';
import fs from 'fs';
const root = '/tmp/rsgen'; fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root + '/src', { recursive: true });
const res = {};
let bad = 0;
for (const l of LESSONS) l.examples.forEach((e, i) => e.experiments.forEach((x, j) => { if (!x.code) { bad++; console.log('FIND MISSING', l.id, i, j, x.label); } }));
for (const s of snippets()) {
  if (!s.code) continue;
  fs.writeFileSync(root + '/src/main.rs', s.code);
  const c = spawnSync('rustc', ['--edition', '2021', '-A', 'warnings', '--color', 'never', '-o', root + '/bin', 'src/main.rs'], { cwd: root, encoding: 'utf8' });
  if (c.status !== 0) {
    const err = c.stderr.replace(/\n*error: aborting[^\n]*\n?/g, '\n').replace(/For more information[^\n]*\n?/g, '').replace(/\n{3,}/g, '\n\n').trim();
    res[s.key] = { ok: false, stderr: err };
    if (!s.key.includes('/x')) { bad++; console.log('BASE FAILS', s.key, err.slice(0, 400)); }
    continue;
  }
  const r = spawnSync(root + '/bin', [], { encoding: 'utf8', timeout: 10000 });
  res[s.key] = { ok: true, stdout: r.stdout, stderr: r.stderr, exit: r.status };
  if (r.status !== 0 && !s.key.includes('/x')) { bad++; console.log('BASE PANICS', s.key, r.stderr); }
}
fs.writeFileSync('src/generated.json', JSON.stringify(res));
const xs = Object.entries(res).filter(([k]) => k.includes('/x'));
console.log(Object.keys(res).length, 'snippets;', xs.filter(([, v]) => !v.ok).length, 'experiments fail to compile;', xs.filter(([, v]) => v.ok && v.exit !== 0).length, 'panic;', 'problems:', bad);
