import { partsA } from '../src/content-a.js';
import { partsB } from '../src/content-b.js';
import { partsC } from '../src/content-c.js';
import { partsWhy, partsFrom } from '../src/content-d.js';
import { partsMind, partsSkill } from '../src/content-e.js';
import { partsProjects } from '../src/content-f.js';
import { execSync } from 'child_process';
import fs from 'fs';
const dir = '/tmp/rsv'; fs.mkdirSync(dir, { recursive: true });
let fail = 0, n = 0;
for (const p of [...partsA, ...partsB, ...partsC, ...partsWhy, ...partsFrom, ...partsMind, ...partsSkill, ...partsProjects]) for (const l of p.lessons) l.examples.forEach((e, i) => {
  if (e.verify === false) return;
  n++;
  const f = `${dir}/${l.id}_${i}.rs`; fs.writeFileSync(f, e.code);
  try {
    execSync(`rustc --edition 2021 -A warnings -o ${dir}/bin ${f}`, { stdio: 'pipe' });
    const out = execSync(`${dir}/bin`, { stdio: ['pipe', 'pipe', 'ignore'] }).toString().replace(/\n$/, '');
    if (out !== e.output) { fail++; console.log(`MISMATCH ${l.id}#${i}\n--- got\n${out}\n--- want\n${e.output}`); }
  } catch (err) { fail++; console.log(`ERROR ${l.id}#${i}\n${err.stderr?.toString().slice(0, 1500)}`); }
});
console.log(`${n} checked, ${fail} failed`);
