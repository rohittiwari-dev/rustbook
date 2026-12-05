// Tiny Rust syntax highlighter -> HTML string (escaped).
const KW = new Set(('as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while').split(' '));
const PRIM = new Set(('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String').split(' '));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const RE = new RegExp([
  String.raw`(\/\/[^\n]*)`,                                  // 1 comment
  String.raw`("(?:\\.|[^"\\])*")`,                           // 2 string
  String.raw`('(?:\\.|[^'\\])')`,                            // 3 char
  String.raw`('[a-zA-Z_]\w*)`,                               // 4 lifetime
  String.raw`(#!?\[[^\]]*\])`,                               // 5 attribute
  String.raw`(\b\d[\d_]*(?:\.\d+)?(?:_?[iuf](?:8|16|32|64|128|size))?\b)`, // 6 number
  String.raw`([A-Za-z_]\w*!)`,                               // 7 macro
  String.raw`([A-Za-z_]\w*)`,                                // 8 ident
].join('|'), 'g');

export function highlight(code) {
  let out = '';
  let last = 0;
  code.replace(RE, (m, com, str, ch, life, attr, num, mac, id, off) => {
    out += esc(code.slice(last, off));
    let cls = null;
    if (com) cls = 'c';
    else if (str || ch) cls = 's';
    else if (life) cls = 'l';
    else if (attr) cls = 'a';
    else if (num) cls = 'n';
    else if (mac) cls = 'm';
    else if (id) {
      if (KW.has(id)) cls = 'k';
      else if (PRIM.has(id) || /^[A-Z]/.test(id)) cls = 't';
      else if (code[off + id.length] === '(') cls = 'f';
    }
    out += cls ? `<span class="t-${cls}">${esc(m)}</span>` : esc(m);
    last = off + m.length;
    return m;
  });
  return out + esc(code.slice(last));
}
