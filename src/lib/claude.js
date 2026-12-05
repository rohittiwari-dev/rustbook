// Optional: when the host page offers Claude (window.claude), it can predict output for edited code and explain code.
let sampleP = null;
export const getSample = () => {
  if (!sampleP) sampleP = window.claude && window.claude.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
  return sampleP;
};

export async function claudeRun(code) {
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

export async function claudeExplain(code, onText) {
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
