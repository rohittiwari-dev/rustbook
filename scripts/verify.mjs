// Compiles and runs every lesson example (except verify:false ones that need crates). Where a lesson states
// its output, the real output must match it exactly; examples without an output field just have to run cleanly.
import { LESSONS } from '../src/content/index.js';
import { execSync } from 'child_process';
import fs from 'fs';
const dir = '/tmp/rsv'; fs.mkdirSync(dir, { recursive: true });
let fail = 0, n = 0;
for (const l of LESSONS) l.examples.forEach((e, i) => {
  if (e.verify === false) return;
  n++;
  const f = `${dir}/${l.id}_${i}.rs`; fs.writeFileSync(f, e.code);
  try {
    execSync(`rustc --edition 2021 -A warnings -o ${dir}/bin ${f}`, { stdio: 'pipe' });
    const out = execSync(`${dir}/bin`, { stdio: ['pipe', 'pipe', 'ignore'] }).toString().replace(/\n$/, '');
    if (e.output !== undefined && out !== e.output) { fail++; console.log(`MISMATCH ${l.id}#${i}\n--- got\n${out}\n--- want\n${e.output}`); }
  } catch (err) { fail++; console.log(`ERROR ${l.id}#${i}\n${err.stderr?.toString().slice(0, 1500)}`); }
});
console.log(`${n} checked, ${fail} failed`);
