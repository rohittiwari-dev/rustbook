// Standard library tour: the modules you reach for every week, formatting, conversions,
// numbers, iterator and Vec internals, hashing/Any/ops. Same lesson shape as content/core/content-a.js.
const r = String.raw;
const STD = 'https://doc.rust-lang.org/std/';

export const partsStd = [
  {
    part: 'Standard library tour',
    lessons: [
      {
        id: 'std-tour',
        title: 'A tour of std: io, fs, path, env, process, time',
        tag: 'std::io, fs, path, env, process, time, net',
        official: STD + 'index.html',
        intro: 'The standard library is small next to Python’s or Go’s, but it covers everything a program needs to talk to the operating system: files, paths, environment variables, child processes, clocks and sockets. This lesson is a map: which module does what, and the handful of functions you will use again and again.',
        points: [
          '`std::fs` reads and writes files: `fs::read_to_string`, `fs::write`, `fs::create_dir_all`, `fs::read_dir`, `fs::remove_file`.',
          '`std::io` holds the traits: `Read`, `Write`, `BufRead`, plus `BufReader`/`BufWriter` and `io::Error`. Files, sockets, stdin and `Vec<u8>` all implement them.',
          '`std::path::{Path, PathBuf}` are to paths what `&str`/`String` are to text. Join with `.join()`, never with string `+ "/"`.',
          '`std::env` gives `args()`, `var("NAME")`, `current_dir()` and `temp_dir()`. `std::process` runs other programs and exits with a code.',
          '`std::time::Instant` measures elapsed time (monotonic); `SystemTime` is wall-clock time. Dates and time zones need a crate (`chrono`, `time`, `jiff`).',
          '`std::net` has blocking TCP/UDP. Async networking comes from a runtime like tokio.',
        ],
        deep: [
          {
            h: 'Which module, for which job',
            text: ['Keep this table nearby for the first few months. Everything here is in std, no crates needed.'],
            table: {
              head: ['I want to…', 'Use', 'Notes'],
              rows: [
                ['read a whole file as text', '`fs::read_to_string(path)?`', 'Fails on invalid UTF-8; use `fs::read` for bytes'],
                ['read a big file line by line', '`BufReader::new(File::open(p)?).lines()`', 'Each line is an `io::Result<String>`'],
                ['write a file in one go', '`fs::write(path, contents)?`', 'Creates or truncates'],
                ['append to a file', '`OpenOptions::new().append(true).create(true).open(p)?`', 'Then `writeln!(file, …)?`'],
                ['list a directory', '`fs::read_dir(p)?`', 'Entries come in no particular order; sort them'],
                ['build a path', '`Path::new("data").join("a.txt")`', 'Uses the right separator on every OS'],
                ['get an env var', '`env::var("HOME")`', 'Returns `Result<String, VarError>`'],
                ['command-line args', '`env::args().skip(1)`', 'First item is the program name'],
                ['run another program', '`Command::new("git").arg("status").output()?`', '`status()` inherits stdout instead'],
                ['exit with a code', '`std::process::exit(2)`', 'Skips destructors; prefer returning from main'],
                ['time some code', '`let t = Instant::now(); …; t.elapsed()`', 'Monotonic, never goes backwards'],
                ['open a TCP connection', '`TcpStream::connect("host:80")?`', 'Blocking; see the web-server project'],
              ],
            },
          },
          {
            h: 'Path vs PathBuf, and why paths aren’t strings',
            text: [
              'File names on Linux can be any bytes except `/` and NUL; on Windows they are UTF-16. So a path is not guaranteed to be valid UTF-8, and Rust gives it its own types: `Path` (borrowed, like `&str`) and `PathBuf` (owned, like `String`). Converting to text is explicit: `path.display()` for printing, `path.to_str()` returning an `Option`.',
              'Functions that take a path should accept `impl AsRef<Path>`, so callers can pass `&str`, `String`, `&Path` or `PathBuf`.',
            ],
            code: r`use std::path::{Path, PathBuf};

fn describe(p: impl AsRef<Path>) {
    let p = p.as_ref();
    println!("{:<22} file={:?} ext={:?} parent={:?}",
        p.display(), p.file_name(), p.extension(), p.parent());
}

fn main() {
    let mut out = PathBuf::from("reports");
    out.push("2026");
    out.push("summary.csv");
    describe(&out);
    describe("notes/todo.md");
    out.set_extension("json");
    println!("now: {}", out.display());
    let joined = Path::new("assets").join("img").join("crab.png");
    println!("components: {:?}", joined.components().count());
}`,
          },
          {
            h: 'Running other programs',
            text: [
              '`std::process::Command` builds a command line without a shell, so there is no quoting to get wrong. `output()` waits and captures stdout and stderr; `status()` lets the child print straight to your terminal; `spawn()` starts it and gives you a `Child` to wait on later.',
            ],
            lang: 'rust',
            code: r`use std::process::Command;

fn main() -> std::io::Result<()> {
    let out = Command::new("git")
        .args(["log", "--oneline", "-3"])
        .current_dir(".")
        .env("GIT_PAGER", "cat")
        .output()?;                       // waits for it to finish
    if out.status.success() {
        print!("{}", String::from_utf8_lossy(&out.stdout));
    } else {
        eprintln!("git failed: {}", String::from_utf8_lossy(&out.stderr));
    }
    Ok(())
}`,
          },
        ],
        examples: [
          {
            title: 'Write, read and list files',
            note: 'Everything happens in a fresh folder under the system temp directory, so it is safe to run anywhere. Note how every fallible call is a Result, and ? passes errors up to main.',
            code: r`use std::fs::{self, OpenOptions};
use std::io::{self, BufRead, BufReader, Write};

fn main() -> io::Result<()> {
    let dir = std::env::temp_dir().join("rustsketch-std-tour");
    let _ = fs::remove_dir_all(&dir);          // start clean, ignore "not found"
    fs::create_dir_all(&dir)?;

    let notes = dir.join("notes.txt");
    fs::write(&notes, "buy milk\nwalk the crab\n")?;
    let mut f = OpenOptions::new().append(true).open(&notes)?;
    writeln!(f, "learn std::fs")?;

    let text = fs::read_to_string(&notes)?;
    println!("{} bytes, {} lines", text.len(), text.lines().count());

    let reader = BufReader::new(fs::File::open(&notes)?);
    for (n, line) in reader.lines().enumerate() {
        println!("{:>2}: {}", n + 1, line?);
    }

    fs::write(dir.join("b.md"), "# b")?;
    fs::write(dir.join("a.md"), "# a")?;
    let mut names: Vec<String> = fs::read_dir(&dir)?
        .map(|e| e.map(|e| e.file_name().to_string_lossy().into_owned()))
        .collect::<Result<_, _>>()?;
    names.sort();
    println!("files: {:?}", names);

    match fs::read_to_string(dir.join("missing.txt")) {
        Ok(_) => println!("?"),
        Err(e) => println!("missing.txt: {:?}", e.kind()),
    }
    fs::remove_dir_all(&dir)?;
    Ok(())
}`,
            output: r`37 bytes, 3 lines
 1: buy milk
 2: walk the crab
 3: learn std::fs
files: ["a.md", "b.md", "notes.txt"]
missing.txt: NotFound`,
            experiments: [
              { label: 'Forget the ? on fs::write', find: 'fs::write(&notes, "buy milk\\nwalk the crab\\n")?;', replace: 'fs::write(&notes, "buy milk\\nwalk the crab\\n");', explain: 'It still compiles, but the Result is ignored and the compiler warns “unused Result that must be used”. A silent failure to write is exactly the bug #[must_use] exists to catch.' },
              { label: 'Use ? in a main that returns ()', find: 'fn main() -> io::Result<()> {', replace: 'fn main() {', explain: 'The ? operator needs a function that returns Result (or Option) to send the error to. main returning () has nowhere to put it (E0277).' },
            ],
          },
          {
            title: 'Environment, arguments and timing',
            note: 'env::var returns a Result because the variable may be missing or not valid Unicode. Instant measures elapsed time; we only print whether it took “under a second” so the output is the same on every machine.',
            code: r`use std::env;
use std::time::{Duration, Instant};

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    println!("extra args: {}", args.len());

    match env::var("RUSTSKETCH_MODE") {
        Ok(v) => println!("mode = {v}"),
        Err(env::VarError::NotPresent) => println!("mode not set, using default"),
        Err(e) => println!("bad mode: {e}"),
    }
    let level: u8 = env::var("RUSTSKETCH_LEVEL").ok().and_then(|s| s.parse().ok()).unwrap_or(3);
    println!("level = {level}");

    let start = Instant::now();
    let total: u64 = (1..=1_000_000u64).sum();
    let took = start.elapsed();
    println!("sum = {total}, under a second: {}", took < Duration::from_secs(1));
    println!("90 seconds = {:?}", Duration::from_secs(90));
    println!("1.5 s in ms = {}", Duration::from_secs_f64(1.5).as_millis());
}`,
            output: r`extra args: 0
mode not set, using default
level = 3
sum = 500000500000, under a second: true
90 seconds = 90s
1.5 s in ms = 1500`,
            experiments: [
              { label: 'Treat env::var as a plain String', find: 'let level: u8 = env::var("RUSTSKETCH_LEVEL").ok().and_then(|s| s.parse().ok()).unwrap_or(3);', replace: 'let level: u8 = env::var("RUSTSKETCH_LEVEL").parse().unwrap_or(3);', explain: 'env::var returns Result<String, VarError>, not a String, so there is no parse method on it (E0599). Unwrap the Result first, here with .ok().and_then(…).' },
            ],
          },
        ],
        remember: [
          'fs::read_to_string / fs::write for whole files; BufReader + lines() for big ones.',
          'Build paths with Path::join, accept impl AsRef<Path>, print with .display().',
          'env::var returns a Result; Command runs programs without a shell.',
          'Instant for measuring, SystemTime for timestamps, a crate for calendars.',
        ],
        mistake: {
          bad: r`fn main() {
    let dir = String::from("data");
    let file = dir + "/" + "report.txt";
    let text = std::fs::read_to_string(file).unwrap();
    println!("{}", text.len());
}`,
          why: 'Gluing paths with "/" breaks on Windows and makes edge cases (trailing slashes, absolute parts) your problem, and unwrap() turns a missing file into a crash with no context.',
          fix: r`use std::path::Path;

fn main() {
    let file = Path::new("data").join("report.txt");
    match std::fs::read_to_string(&file) {
        Ok(text) => println!("{}", text.len()),
        Err(e) => println!("can't read {}: {e}", file.display()),
    }
}`,
        },
        quiz: {
          q: 'Why does Rust have Path/PathBuf instead of using String for paths?',
          options: ['Paths are faster as a separate type', 'File names need not be valid UTF-8', 'Strings can’t contain slashes', 'To support URLs'],
          answer: 1,
          why: 'Operating systems allow file names that aren’t valid UTF-8 (raw bytes on Unix, UTF-16 on Windows). Path wraps OsStr, which can hold them; converting to text is explicit.',
        },
      },
      {
        id: 'formatting',
        title: 'Formatting in depth: Display, Debug & format!',
        tag: 'width, precision, alignment, {:#?}, Formatter, write!',
        official: STD + 'fmt/index.html',
        intro: 'println!, format!, write! and friends share one mini-language inside the braces. Once you can read `{:>8.2}` and `{:#?}` you can line up tables, print hex dumps and make your own types print nicely, all without extra crates.',
        points: [
          '`{}` uses `Display` (for users), `{:?}` uses `Debug` (for developers), `{:#?}` is pretty-printed Debug.',
          'The spec is `{name:fill align sign # 0 width .precision type}`, e.g. `{:>8}`, `{:^10}`, `{:08.3}`, `{:+}`, `{:#x}`, `{:b}`, `{:e}`.',
          'Width and precision can come from arguments: `{:>w$}` or `{:.*}`. Variables can be captured inline: `{name}`, `{x:?}`.',
          'Implement `Display` by writing to the `Formatter`; use `f.pad()` or `f.width()` if you want your type to respect width and alignment.',
          '`#[derive(Debug)]` is usually enough for Debug; hand-write it with `f.debug_struct()` to hide or reshape fields.',
          '`write!` works on anything that implements `fmt::Write` (String) or `io::Write` (files, stdout, Vec<u8>).',
        ],
        deep: [
          {
            h: 'The format spec, piece by piece',
            text: ['Every part is optional, but they must come in this order after the colon.'],
            table: {
              head: ['Piece', 'Example', 'Result'],
              rows: [
                ['argument', '`{0}` `{name}`', 'Pick an argument by position or name'],
                ['fill + align', '`{:*<6}` `{:>6}` `{:^6}`', '`ab****`, `    ab`, `  ab  `'],
                ['sign', '`{:+}`', '`+5`'],
                ['alternate `#`', '`{:#x}` `{:#b}` `{:#?}`', '`0xff`, `0b101`, pretty Debug'],
                ['zero pad', '`{:05}`', '`00042`'],
                ['width', '`{:8}` `{:w$}`', 'At least 8 / `w` characters'],
                ['precision', '`{:.2}` `{:.*}`', '2 decimals; or max chars for strings'],
                ['type', '`?` `x` `X` `o` `b` `e`', 'Debug, hex, octal, binary, exponent'],
              ],
            },
          },
          {
            h: 'Making your own type respect width',
            text: [
              'A plain `write!(f, …)` in `Display` ignores `{:>10}` because you wrote straight to the output. To honour width, fill and alignment, build the text first and hand it to `f.pad(&text)`, which applies them for you. Numbers can use `f.precision()` to read the requested precision.',
              'The alternate flag is visible through `f.alternate()`, which is how `{:#}` can mean “long form” for your type.',
            ],
            code: r`use std::fmt;

struct Money { cents: i64 }

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let s = format!("{}{}.{:02}", '$', self.cents / 100, self.cents % 100);
        if f.alternate() {
            f.pad(&format!("{s} USD"))
        } else {
            f.pad(&s)
        }
    }
}

fn main() {
    let items = [("coffee", Money { cents: 450 }), ("bagel", Money { cents: 1295 })];
    for (name, price) in &items {
        println!("|{:<8}|{:>9}|", name, price);
    }
    println!("{:#}", items[1].1);
    println!("[{:^12}]", Money { cents: 7 });
}`,
          },
        ],
        examples: [
          {
            title: 'A tidy table, numbers in every base',
            note: 'Width, alignment, precision and radix in one go. The widths come from a variable with w$ so the table adapts to the longest name.',
            code: r`fn main() {
    let rows = [("ferris", 3.14159, 42u32), ("corro", 2.5, 7), ("rustacean", 100.0, 255)];
    let w = rows.iter().map(|r| r.0.len()).max().unwrap();

    println!("{:<w$} | {:>8} | {:>5}", "name", "score", "id");
    println!("{:-<w$}-+-{:->8}-+-{:->5}", "", "", "");
    for (name, score, id) in rows {
        println!("{name:<w$} | {score:>8.2} | {id:>5}");
    }

    let n = 255;
    println!("dec {n} hex {n:x} HEX {n:#X} oct {n:o} bin {n:#b} padded {n:08b}");
    println!("sci {:e}  signed {:+}  zero {:05}", 1234.5, 7, -42);
    println!("truncate: {:.3}", "formatting");
    let pi = 3.14159265;
    let digits = 4;
    println!("pi to {digits} places: {:.*}", digits, pi);
    println!("{{literal braces}} and a debug string: {:?}", "tab\there");
}`,
            output: r`name      |    score |    id
----------+----------+------
ferris    |     3.14 |    42
corro     |     2.50 |     7
rustacean |   100.00 |   255
dec 255 hex ff HEX 0xFF oct 377 bin 0b11111111 padded 11111111
sci 1.2345e3  signed +7  zero -0042
truncate: for
pi to 4 places: 3.1416
{literal braces} and a debug string: "tab\there"`,
            experiments: [
              { label: 'Use {:x} on a float', find: 'let n = 255;', replace: 'let n = 255.0;', explain: 'Hex, octal and binary formatting are only implemented for integers. f64 doesn’t implement LowerHex (E0277).' },
              { label: 'Print a struct with {}', find: 'println!("{{literal braces}} and a debug string: {:?}", "tab\\there");', replace: 'struct P;\n    println!("{}", P);', explain: 'Your own types don’t get Display for free (E0277). Derive Debug and use {:?}, or implement Display yourself.' },
            ],
          },
          {
            title: 'Display, Debug and write! by hand',
            note: 'Display is the user-facing form; a hand-written Debug hides the password. write! appends to a String because String implements fmt::Write.',
            code: r`use std::fmt::{self, Write as _};

struct User { name: String, password: String, logins: u32 }

impl fmt::Display for User {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} ({} logins)", self.name, self.logins)
    }
}

impl fmt::Debug for User {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("User")
            .field("name", &self.name)
            .field("password", &"********")
            .field("logins", &self.logins)
            .finish()
    }
}

fn main() {
    let u = User { name: "ana".into(), password: "hunter2".into(), logins: 3 };
    println!("{u}");
    println!("{u:?}");
    println!("{u:#?}");

    let mut report = String::new();
    for i in 1..=3 {
        write!(report, "[{i}]").unwrap();
    }
    writeln!(report, " done").unwrap();
    print!("{report}");
    let _ = &u.password;
}`,
            output: r`ana (3 logins)
User { name: "ana", password: "********", logins: 3 }
User {
    name: "ana",
    password: "********",
    logins: 3,
}
[1][2][3] done`,
            experiments: [
              { label: 'Forget to import fmt::Write', find: 'use std::fmt::{self, Write as _};', replace: 'use std::fmt;', explain: 'write! on a String calls the write_fmt method of the fmt::Write trait. Without the trait in scope the method can’t be found (E0599); the compiler even suggests the import.' },
            ],
          },
        ],
        remember: [
          '{} = Display (users), {:?} = Debug (devs), {:#?} = pretty Debug.',
          'Spec order: fill, align, sign, #, 0, width, .precision, type.',
          'Use f.pad() in Display if you want width/alignment to apply to your type.',
          'write! needs fmt::Write (String) or io::Write (files, stdout) in scope.',
        ],
        mistake: {
          bad: r`struct Point { x: i32, y: i32 }

fn main() {
    let p = Point { x: 1, y: 2 };
    println!("{:?}", p);
}`,
          why: 'Debug isn’t automatic. Without #[derive(Debug)] (or a hand-written impl) the type can’t be printed with {:?}.',
          fix: r`#[derive(Debug)]
struct Point { x: i32, y: i32 }

fn main() {
    let p = Point { x: 1, y: 2 };
    println!("{:?}", p);
}`,
        },
        quiz: {
          q: 'What does println!("{:>6.1}", 3.14159) print?',
          options: ['"3.1   "', '"   3.1"', '"3.14159"', '"  3.14"'],
          answer: 1,
          why: '.1 keeps one decimal (3.1), width 6 pads it to six characters, and > aligns right: three spaces then 3.1.',
        },
      },
      {
        id: 'conversions',
        title: 'Conversions: From, TryFrom, AsRef, Borrow & Cow',
        tag: 'From/Into, TryFrom, FromStr, AsRef, Borrow, ToOwned, Cow',
        official: STD + 'convert/index.html',
        intro: 'Rust never converts types behind your back, so it has a small family of traits that make conversions explicit but painless. Knowing which one to implement and which one to accept as a parameter makes APIs feel natural to use.',
        points: [
          '`From<T>` = an infallible conversion. Implement `From`, and you get `Into` for free. `?` uses `From` to convert error types.',
          '`TryFrom<T>` = a conversion that can fail and returns `Result`. `u8::try_from(300)` is an `Err`. `TryInto` comes free.',
          '`FromStr` powers `"42".parse::<T>()`. Implement it for your own types to parse them from text.',
          '`AsRef<T>` = a cheap reference conversion, great for parameters: `fn open(p: impl AsRef<Path>)`.',
          '`Borrow<T>` is like AsRef but promises Eq/Hash/Ord behave the same, which is why `HashMap<String, V>` can be looked up with a `&str`.',
          '`Cow<str>` holds either a borrowed `&str` or an owned `String`, so a function can return the input unchanged without copying.',
        ],
        deep: [
          {
            h: 'Which conversion trait?',
            table: {
              head: ['Trait', 'Signature (roughly)', 'Use when', 'Example'],
              rows: [
                ['`From` / `Into`', '`fn from(T) -> Self`', 'Always succeeds, may allocate', '`String::from("hi")`, `i64::from(5i32)`'],
                ['`TryFrom` / `TryInto`', '`fn try_from(T) -> Result<Self, E>`', 'Can fail', '`u8::try_from(300)`'],
                ['`FromStr`', '`fn from_str(&str) -> Result<Self, E>`', 'Parsing text', '`"1.5".parse::<f64>()`'],
                ['`AsRef` / `AsMut`', '`fn as_ref(&self) -> &T`', 'Cheap borrowed view', '`String: AsRef<str>`, `AsRef<Path>`, `AsRef<[u8]>`'],
                ['`Borrow`', '`fn borrow(&self) -> &T`', 'Lookups in maps and sets', '`map.get("key")` on `HashMap<String, _>`'],
                ['`ToOwned`', '`fn to_owned(&self) -> Owned`', 'Borrowed → owned', '`"a".to_owned()`, `[1, 2].to_owned()`'],
                ['`as`', 'built in', 'Numeric casts (may truncate!)', '`300i32 as u8 == 44`'],
              ],
            },
            text: ['Prefer `From`/`TryFrom` over `as` for numbers: `as` silently truncates and wraps, while `try_from` tells you when a value doesn’t fit.'],
          },
          {
            h: 'Cow: borrow when you can, own when you must',
            text: [
              '`Cow<\'a, str>` (“clone on write”) is an enum: `Borrowed(&\'a str)` or `Owned(String)`. A function that usually returns its input unchanged but sometimes has to build a new string can return a `Cow` and only allocate in the rare case. Callers treat it like a `&str` thanks to `Deref`, and can call `.into_owned()` if they need a `String`.',
            ],
          },
        ],
        examples: [
          {
            title: 'From, TryFrom and FromStr for your own types',
            note: 'Celsius converts infallibly from a float; Percent can fail; Rgb parses from "#rrggbb". Notice how ? turns a ParseIntError into our own error via From.',
            code: r`use std::convert::TryFrom;
use std::num::ParseIntError;
use std::str::FromStr;

#[derive(Debug)]
struct Celsius(f64);
impl From<f64> for Celsius {
    fn from(v: f64) -> Self { Celsius(v) }
}

#[derive(Debug)]
struct Percent(u8);
impl TryFrom<i32> for Percent {
    type Error = String;
    fn try_from(v: i32) -> Result<Self, Self::Error> {
        if (0..=100).contains(&v) { Ok(Percent(v as u8)) } else { Err(format!("{v} is not a percentage")) }
    }
}

#[derive(Debug)]
struct Rgb(u8, u8, u8);
#[derive(Debug)]
enum ColorError { Format, Digits(ParseIntError) }
impl From<ParseIntError> for ColorError {
    fn from(e: ParseIntError) -> Self { ColorError::Digits(e) }
}
impl FromStr for Rgb {
    type Err = ColorError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        let hex = s.strip_prefix('#').filter(|h| h.len() == 6).ok_or(ColorError::Format)?;
        let p = |i: usize| u8::from_str_radix(&hex[i..i + 2], 16);
        Ok(Rgb(p(0)?, p(2)?, p(4)?))
    }
}

fn main() {
    let t: Celsius = 21.5.into();
    println!("{:?}", t);
    for v in [42, 150] {
        println!("{v} -> {:?}", Percent::try_from(v));
    }
    println!("300 as u8 = {}, u8::try_from(300) = {:?}", 300i32 as u8, u8::try_from(300i32));
    for s in ["#ff8800", "ff8800", "#ff88zz"] {
        println!("{s:>8} -> {:?}", s.parse::<Rgb>());
    }
}`,
            output: r`Celsius(21.5)
42 -> Ok(Percent(42))
150 -> Err("150 is not a percentage")
300 as u8 = 44, u8::try_from(300) = Err(TryFromIntError(PosOverflow))
 #ff8800 -> Ok(Rgb(255, 136, 0))
  ff8800 -> Err(Format)
 #ff88zz -> Err(Digits(ParseIntError { kind: InvalidDigit }))`,
            experiments: [
              { label: 'Call .into() without saying the target type', find: 'let t: Celsius = 21.5.into();', replace: 'let t = 21.5.into();', explain: 'into() can produce many types; with no annotation the compiler can’t pick one (E0282 “type annotations needed”). Name the target type on the variable.' },
              { label: 'Remove the From<ParseIntError> impl', find: 'impl From<ParseIntError> for ColorError {\n    fn from(e: ParseIntError) -> Self { ColorError::Digits(e) }\n}', replace: '', explain: '? converts the error with From::from. Without an impl From<ParseIntError> for ColorError there is no way to convert (E0277).' },
            ],
          },
          {
            title: 'AsRef, Borrow and Cow in practice',
            note: 'One function accepts &str, String and &String via AsRef. HashMap<String, _> is queried with a &str thanks to Borrow. normalise only allocates when it must.',
            code: r`use std::borrow::Cow;
use std::collections::HashMap;

fn shout<S: AsRef<str>>(s: S) -> String {
    s.as_ref().to_uppercase()
}

fn normalise(input: &str) -> Cow<str> {
    if input.contains('\t') {
        Cow::Owned(input.replace('\t', "    "))
    } else {
        Cow::Borrowed(input)
    }
}

fn main() {
    let owned = String::from("owned");
    println!("{} {} {}", shout("literal"), shout(&owned), shout(owned.clone()));

    let mut stock: HashMap<String, u32> = HashMap::new();
    stock.insert("apples".to_string(), 3);
    println!("apples: {:?}", stock.get("apples"));

    for line in ["no tabs here", "\tindented"] {
        match normalise(line) {
            Cow::Borrowed(s) => println!("borrowed: {s:?}"),
            Cow::Owned(s) => println!("owned:    {s:?}"),
        }
    }
    let c = normalise("x\ty");
    println!("len via Deref: {}", c.len());
}`,
            output: r`LITERAL OWNED OWNED
apples: Some(3)
borrowed: "no tabs here"
owned:    "    indented"
len via Deref: 6`,
            experiments: [
              { label: 'Accept &str only', find: 'fn shout<S: AsRef<str>>(s: S) -> String {\n    s.as_ref().to_uppercase()', replace: 'fn shout(s: &str) -> String {\n    s.to_uppercase()', explain: '&owned and "literal" still work (a &String derefs to &str), but owned.clone() is a String, not a &str (E0308). AsRef<str> accepts all three.' },
            ],
          },
        ],
        remember: [
          'Implement From (get Into free); implement TryFrom for fallible conversions.',
          'Implement FromStr to make "text".parse::<YourType>() work.',
          'Parameters: impl AsRef<str> / AsRef<Path> accept owned and borrowed input.',
          'Prefer u8::try_from(x) over x as u8; as truncates silently.',
          'Return Cow<str> when you usually hand back the input unchanged.',
        ],
        mistake: {
          bad: r`fn main() {
    let big: i64 = 5_000_000_000;
    let small = big as i32;
    println!("{small}");
}`,
          why: '`as` silently wraps: 5,000,000,000 doesn’t fit in an i32, so you get 705032704 with no warning. This compiles and runs, which is what makes it dangerous.',
          fix: r`fn main() {
    let big: i64 = 5_000_000_000;
    match i32::try_from(big) {
        Ok(small) => println!("{small}"),
        Err(_) => println!("{big} doesn't fit in an i32"),
    }
}`,
        },
        quiz: {
          q: 'You implement From<MyErr> for AppError. What else do you get?',
          options: ['Nothing else', 'Into<AppError> for MyErr, and ? can convert MyErr into AppError', 'TryFrom<AppError> for MyErr', 'Display for AppError'],
          answer: 1,
          why: 'A blanket impl gives Into whenever From exists, and the ? operator calls From::from on the error, so MyErr flows into functions that return Result<_, AppError>.',
        },
      },
      {
        id: 'numeric',
        title: 'Numbers in depth: casts, checked maths & numeric traits',
        tag: 'checked_*, saturating_*, wrapping_*, Sum, Product, generic maths',
        official: STD + 'primitive.i32.html',
        intro: 'Integer overflow, lossy casts and float comparisons are the classic numeric bugs. Rust makes you pick a behaviour explicitly, and its traits let you write maths once for many number types.',
        points: [
          'In debug builds, overflow panics; in release it wraps. Say what you mean with `checked_add` (Option), `saturating_add` (clamps), `wrapping_add` (wraps) or `overflowing_add` (value + flag).',
          'Widening conversions are `From` (`i64::from(x_i32)`); narrowing ones are `TryFrom`. `as` truncates ints and saturates float→int casts.',
          'Floats implement `PartialOrd` but not `Ord` (NaN). Sort with `f64::total_cmp`.',
          'std has no `Num` trait, but `Add`, `Mul`, `Sum`, `Product`, `Default` and `Copy` bounds cover most generic maths. The `num-traits` crate fills the gap.',
          'Integer helpers worth knowing: `pow`, `abs_diff`, `rem_euclid`, `div_ceil`, `leading_zeros`, `count_ones`, `is_power_of_two`, `ilog10`.',
          '`NonZeroU32` and friends give `Option<NonZeroU32>` the same size as a `u32`.',
        ],
        deep: [
          {
            h: 'Four ways to handle overflow',
            table: {
              head: ['Method', '250u8 + 10', 'Use when'],
              rows: [
                ['`+` (debug)', 'panic', 'Overflow is a bug you want to catch in tests'],
                ['`checked_add`', '`None`', 'You want to handle it (money, sizes from input)'],
                ['`saturating_add`', '`255`', 'Clamping is the right answer (volume, health bars)'],
                ['`wrapping_add`', '`4`', 'Hashes, checksums, ring counters'],
                ['`overflowing_add`', '`(4, true)`', 'Big-number arithmetic, carry flags'],
              ],
            },
            text: ['`std::num::Wrapping<T>` and `Saturating<T>` are wrapper types that make every operator on them wrap or saturate, for code that does a lot of it.'],
          },
          {
            h: 'Writing generic maths with std traits',
            text: [
              'To sum any numeric slice, ask for exactly what you use: `T: Copy + std::iter::Sum<T>` for `iter().copied().sum()`, or `T: Copy + Default + Add<Output = T>` for a manual fold. For averages you also need a conversion to `f64`, which `Into<f64>` gives for small integer types and f32.',
            ],
          },
        ],
        examples: [
          {
            title: 'Overflow on purpose, four ways',
            note: 'Each method makes the overflow behaviour visible in the code. The final line sorts floats, which needs total_cmp because f64 is only PartialOrd.',
            code: r`fn main() {
    let a: u8 = 250;
    println!("checked:     {:?} {:?}", a.checked_add(5), a.checked_add(10));
    println!("saturating:  {}", a.saturating_add(10));
    println!("wrapping:    {}", a.wrapping_add(10));
    println!("overflowing: {:?}", a.overflowing_add(10));

    println!("i64::from(7i32) = {}", i64::from(7i32));
    println!("u8::try_from(-1) = {:?}", u8::try_from(-1i32).is_err());
    println!("-1i32 as u8 = {}, 3.99 as i32 = {}, 1e10 as i32 = {}", -1i32 as u8, 3.99f64 as i32, 1e10 as i32);

    println!("-7 % 3 = {}, (-7).rem_euclid(3) = {}", -7 % 3, (-7i32).rem_euclid(3));
    println!("10.div_ceil(4) = {}, 2^10 = {}, 1000.ilog10() = {}", 10u32.div_ceil(4), 2u32.pow(10), 1000u32.ilog10());
    println!("0b1011 ones = {}, 64 pow2? {}", 0b1011u8.count_ones(), 64u32.is_power_of_two());
    println!("abs_diff(3, 10) = {}", 3u32.abs_diff(10));

    let mut xs = vec![2.5, -1.0, f64::NAN, 0.0];
    xs.sort_by(|a, b| a.total_cmp(b));
    println!("{:?}", xs);
    println!("0.1 + 0.2 == 0.3? {}  close? {}", 0.1 + 0.2 == 0.3, (0.1f64 + 0.2 - 0.3).abs() < 1e-9);
}`,
            output: r`checked:     Some(255) None
saturating:  255
wrapping:    4
overflowing: (4, true)
i64::from(7i32) = 7
u8::try_from(-1) = true
-1i32 as u8 = 255, 3.99 as i32 = 3, 1e10 as i32 = 2147483647
-7 % 3 = -1, (-7).rem_euclid(3) = 2
10.div_ceil(4) = 3, 2^10 = 1024, 1000.ilog10() = 3
0b1011 ones = 3, 64 pow2? true
abs_diff(3, 10) = 7
[-1.0, 0.0, 2.5, NaN]
0.1 + 0.2 == 0.3? false  close? true`,
            experiments: [
              { label: 'Sort floats with sort()', find: 'xs.sort_by(|a, b| a.total_cmp(b));', replace: 'xs.sort();', explain: 'sort() needs Ord, and f64 is only PartialOrd because NaN isn’t comparable (E0277). total_cmp defines a total order, including NaN.' },
              { label: 'Add a u8 and a u32', find: 'println!("abs_diff(3, 10) = {}", 3u32.abs_diff(10));', replace: 'let x: u32 = a + 1000u32;', explain: 'Rust never mixes integer types implicitly (E0308). Convert first with u32::from(a).' },
            ],
          },
          {
            title: 'Generic sum, mean and dot product',
            note: 'The bounds say exactly which operations the functions use, so the same code works for i32, u8, f32 and f64.',
            code: r`use std::iter::Sum;
use std::ops::{Add, Mul};

fn total<T: Copy + Sum<T>>(xs: &[T]) -> T {
    xs.iter().copied().sum()
}

fn mean<T: Copy + Into<f64>>(xs: &[T]) -> Option<f64> {
    if xs.is_empty() { return None; }
    let s: f64 = xs.iter().map(|&x| x.into()).sum();
    Some(s / xs.len() as f64)
}

fn dot<T>(a: &[T], b: &[T]) -> T
where
    T: Copy + Default + Add<Output = T> + Mul<Output = T>,
{
    a.iter().zip(b).fold(T::default(), |acc, (&x, &y)| acc + x * y)
}

fn main() {
    println!("{}", total(&[1, 2, 3, 4]));
    println!("{}", total(&[0.5f32, 0.25]));
    println!("{:?} {:?}", mean(&[1u8, 2, 4]), mean::<i32>(&[]));
    println!("{}", dot(&[1, 2, 3], &[4, 5, 6]));
    println!("{}", dot(&[1.5, 2.0], &[2.0, 0.25]));
}`,
            output: r`10
0.75
Some(2.3333333333333335) None
32
3.5`,
            experiments: [
              { label: 'Drop the Mul bound', find: 'T: Copy + Default + Add<Output = T> + Mul<Output = T>,', replace: 'T: Copy + Default + Add<Output = T>,', explain: 'Inside a generic function you can only use what the bounds promise. x * y needs Mul (E0369 “cannot multiply”).' },
              { label: 'mean of i64', find: 'println!("{}", dot(&[1, 2, 3], &[4, 5, 6]));', replace: 'println!("{:?}", mean(&[1i64, 2]));', explain: 'i64 doesn’t implement Into<f64> because large i64 values can’t be represented exactly as f64 (E0277). Use as f64 knowingly, or a different bound.' },
            ],
          },
        ],
        remember: [
          'Choose overflow behaviour: checked_, saturating_, wrapping_, overflowing_.',
          'Widen with From, narrow with TryFrom; as truncates and wraps.',
          'f64 is PartialOrd only: sort with total_cmp, compare with a tolerance.',
          'Generic maths = Copy + the operator traits you use (Add, Mul, Sum…).',
        ],
        mistake: {
          bad: r`fn main() {
    let price: u32 = 5;
    let discount: u32 = 8;
    let after = price - discount;
    println!("{after}");
}`,
          why: 'Unsigned subtraction below zero overflows: it panics in debug builds (“attempt to subtract with overflow”) and wraps to a huge number in release.',
          fix: r`fn main() {
    let price: u32 = 5;
    let discount: u32 = 8;
    let after = price.saturating_sub(discount);
    println!("{after}");
}`,
        },
        quiz: {
          q: 'What is 200u8.checked_mul(2)?',
          options: ['Some(400)', 'Some(144)', 'None', 'It panics'],
          answer: 2,
          why: '400 doesn’t fit in a u8 (max 255), so checked_mul returns None instead of wrapping or panicking.',
        },
      },
      {
        id: 'iter-internals',
        title: 'Iterator & IntoIterator internals',
        tag: 'next(), for desugaring, IntoIterator for &T, size_hint, DoubleEnded',
        official: STD + 'iter/index.html',
        intro: 'Every for loop, every map and collect is built on one tiny trait with one required method, next(). Writing your own iterators and implementing IntoIterator for your collections makes them work with the entire adapter toolkit for free.',
        points: [
          '`Iterator` needs only `type Item` and `fn next(&mut self) -> Option<Self::Item>`. Over 70 adapter methods come for free.',
          '`for x in c` desugars to `let mut it = IntoIterator::into_iter(c); while let Some(x) = it.next() { … }`.',
          'Implement `IntoIterator` for `MyColl`, `&MyColl` and `&mut MyColl` to support `for x in c`, `for x in &c` and `for x in &mut c`.',
          'Optional extras: `size_hint` (helps collect pre-allocate), `DoubleEndedIterator` (`rev()`), `ExactSizeIterator` (`len()`), `FusedIterator`.',
          '`iter::from_fn`, `iter::successors`, `iter::repeat_with` and `iter::once` build iterators from closures without a struct.',
          'Adapters are structs wrapping the inner iterator; the whole chain is compiled into one loop.',
        ],
        deep: [
          {
            h: 'What a for loop really is',
            lang: 'rust',
            code: r`// You write:
for x in &v {
    println!("{x}");
}

// The compiler turns it into (roughly):
{
    let mut iter = IntoIterator::into_iter(&v); // &Vec<T> → std::slice::Iter<T>
    loop {
        match iter.next() {
            Some(x) => { println!("{x}"); }
            None => break,
        }
    }
}`,
            text: ['That is why a `for` loop over `v` moves the vector (it calls `Vec::into_iter`), while `&v` borrows it: they pick different `IntoIterator` impls.'],
          },
          {
            h: 'How adapters work',
            text: [
              '`map` returns a `Map<I, F>` struct holding the inner iterator and your closure. Its `next()` calls the inner `next()` and applies the closure. Nothing runs until somebody calls `next()` at the end of the chain, usually `collect`, `sum` or a `for` loop. That is why iterators are lazy, and why the optimiser can fuse the chain into one tight loop.',
            ],
          },
        ],
        examples: [
          {
            title: 'Your own iterator, and your own collection',
            note: 'Countdown implements Iterator (and DoubleEndedIterator, so rev() works). Playlist implements IntoIterator for itself and for &Playlist, so both for-loop styles work and all adapters are available.',
            code: r`struct Countdown { from: u32, to: u32 }

impl Iterator for Countdown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.from > self.to { let v = self.from; self.from -= 1; Some(v) } else { None }
    }
    fn size_hint(&self) -> (usize, Option<usize>) {
        let n = (self.from - self.to) as usize;
        (n, Some(n))
    }
}
impl DoubleEndedIterator for Countdown {
    fn next_back(&mut self) -> Option<u32> {
        if self.from > self.to { self.to += 1; Some(self.to) } else { None }
    }
}

struct Playlist { songs: Vec<String> }

impl IntoIterator for Playlist {
    type Item = String;
    type IntoIter = std::vec::IntoIter<String>;
    fn into_iter(self) -> Self::IntoIter { self.songs.into_iter() }
}
impl<'a> IntoIterator for &'a Playlist {
    type Item = &'a String;
    type IntoIter = std::slice::Iter<'a, String>;
    fn into_iter(self) -> Self::IntoIter { self.songs.iter() }
}

fn main() {
    let c = Countdown { from: 5, to: 0 };
    println!("hint {:?}", c.size_hint());
    println!("{:?}", c.collect::<Vec<_>>());
    println!("{:?}", Countdown { from: 5, to: 0 }.rev().collect::<Vec<_>>());
    let evens: u32 = Countdown { from: 10, to: 0 }.filter(|n| n % 2 == 0).sum();
    println!("sum of evens = {evens}");

    let p = Playlist { songs: vec!["Intro".into(), "Crab Rave".into(), "Outro".into()] };
    for s in &p {
        print!("{s}; ");
    }
    println!();
    let longest = (&p).into_iter().max_by_key(|s| s.len()).unwrap();
    println!("longest: {longest}");
    let upper: Vec<String> = p.into_iter().map(|s| s.to_uppercase()).collect();
    println!("{upper:?}");
}`,
            output: r`hint (5, Some(5))
[5, 4, 3, 2, 1]
[1, 2, 3, 4, 5]
sum of evens = 30
Intro; Crab Rave; Outro; 
longest: Crab Rave
["INTRO", "CRAB RAVE", "OUTRO"]`,
            experiments: [
              { label: 'Remove IntoIterator for &Playlist', find: "impl<'a> IntoIterator for &'a Playlist {\n    type Item = &'a String;\n    type IntoIter = std::slice::Iter<'a, String>;\n    fn into_iter(self) -> Self::IntoIter { self.songs.iter() }\n}", replace: '', explain: 'for s in &p needs IntoIterator for &Playlist. Only the owning impl is left, so the borrow form is rejected (E0277 “is not an iterator”).' },
              { label: 'Use p after the consuming loop', find: 'println!("{upper:?}");', replace: 'println!("{upper:?} {}", p.songs.len());', explain: 'p.into_iter() took the Playlist by value, so p is moved (E0382). Iterate over &p if you still need it.' },
            ],
          },
          {
            title: 'Iterators without a struct',
            note: 'from_fn, successors, repeat_with and once build iterators from closures. take, skip_while, step_by and chain shape them.',
            code: r`use std::iter;

fn main() {
    let mut state = (0u64, 1u64);
    let fib = iter::from_fn(move || {
        let r = state.0;
        state = (state.1, state.0 + state.1);
        Some(r)
    });
    println!("fib: {:?}", fib.take(10).collect::<Vec<_>>());

    let powers: Vec<u32> = iter::successors(Some(1u32), |&x| x.checked_mul(10)).collect();
    println!("powers of ten that fit in u32: {}", powers.len());

    let collatz: Vec<u64> = iter::successors(Some(6u64), |&n| if n == 1 { None } else if n % 2 == 0 { Some(n / 2) } else { Some(3 * n + 1) }).collect();
    println!("collatz(6): {collatz:?}");

    let mut n = 0;
    let squares: Vec<i32> = iter::repeat_with(|| { n += 1; n * n }).take(5).collect();
    println!("squares: {squares:?}");

    let line: String = iter::once("start").chain(["a", "b"]).chain(iter::once("end")).collect::<Vec<_>>().join(" > ");
    println!("{line}");
    println!("{:?}", (0..20).step_by(5).collect::<Vec<_>>());
    println!("{:?}", [1, 1, 2, 3, 1].iter().skip_while(|&&x| x == 1).collect::<Vec<_>>());
}`,
            output: r`fib: [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
powers of ten that fit in u32: 10
collatz(6): [6, 3, 10, 5, 16, 8, 4, 2, 1]
squares: [1, 4, 9, 16, 25]
start > a > b > end
[0, 5, 10, 15]
[2, 3, 1]`,
            experiments: [
              { label: 'Forget move on the from_fn closure', find: 'let fib = iter::from_fn(move || {', replace: 'let fib = iter::from_fn(|| {', explain: 'Here it still compiles: the closure borrows state mutably and is used while state is alive. move matters when the iterator must outlive the local, e.g. when you return it from a function.' },
            ],
          },
        ],
        remember: [
          'Iterator = type Item + next(). Everything else is free.',
          'for x in c calls IntoIterator::into_iter(c); implement it for T, &T and &mut T.',
          'Adapters are lazy structs; the chain runs when consumed.',
          'from_fn / successors / repeat_with make quick iterators from closures.',
        ],
        mistake: {
          bad: r`fn main() {
    let names = vec![String::from("a"), String::from("b")];
    for n in names {
        println!("{n}");
    }
    println!("{}", names.len());
}`,
          why: 'for n in names calls Vec::into_iter, which consumes the vector. It is gone after the loop (E0382).',
          fix: r`fn main() {
    let names = vec![String::from("a"), String::from("b")];
    for n in &names {
        println!("{n}");
    }
    println!("{}", names.len());
}`,
        },
        quiz: {
          q: 'Which single method must you write to implement Iterator?',
          options: ['iter()', 'next()', 'into_iter()', 'collect()'],
          answer: 1,
          why: 'next() is the only required method (plus the Item type). map, filter, collect and the rest are default methods built on it.',
        },
      },
      {
        id: 'vec-internals',
        title: 'Slices, arrays & Vec internals',
        tag: 'ptr/len/cap, growth, [T; N], fat pointers, chunks, drain, retain',
        official: STD + 'vec/struct.Vec.html',
        intro: 'Vec, arrays and slices are the workhorses of Rust. Knowing how they are laid out (a pointer, a length, a capacity) explains why pushes are usually cheap, why reallocation invalidates references, and which methods avoid needless copying.',
        points: [
          '`Vec<T>` is three words: pointer to the heap buffer, `len` (used) and `capacity` (allocated). Pushing beyond capacity reallocates, roughly doubling.',
          '`[T; N]` is a fixed-size value stored inline (on the stack or inside a struct); its size is part of the type.',
          '`&[T]` is a fat pointer: address + length. Vec, arrays and Box<[T]> all hand out slices, so write functions over `&[T]`.',
          '`Vec::with_capacity(n)` avoids repeated reallocations when you know the size; `shrink_to_fit` gives memory back.',
          'Order-changing removals are O(1): `swap_remove`. Bulk edits: `retain`, `dedup`, `drain(range)`, `extend`, `truncate`, `split_off`.',
          'Read in groups with `chunks(n)`, `windows(n)`, `split_at(i)`, `split(|x| …)`; search sorted data with `binary_search`.',
        ],
        deep: [
          {
            h: 'The three words of a Vec',
            lang: 'text',
            code: r`stack                          heap
┌──────────┐                   ┌────┬────┬────┬────┬────┬────┐
│ ptr  ────┼──────────────────▶│ 10 │ 20 │ 30 │ ?? │ ?? │ ?? │
│ len  = 3 │                   └────┴────┴────┴────┴────┴────┘
│ cap  = 6 │                     used ─────────▶ spare capacity
└──────────┘
&v[1..3]  = (ptr + 1 element, len 2)      ← a slice is two words
Box<[T]>  = (ptr, len)                    ← no spare capacity`,
            text: ['When `len == cap` and you push, Vec allocates a bigger buffer, copies the elements and frees the old one. Any reference into the old buffer would now dangle, which is exactly why the borrow checker won’t let you hold `&v[0]` across a `push`.'],
          },
          {
            h: 'Which removal method?',
            table: {
              head: ['Method', 'Cost', 'Keeps order?', 'Note'],
              rows: [
                ['`pop()`', 'O(1)', 'yes', 'From the end, returns Option'],
                ['`remove(i)`', 'O(n)', 'yes', 'Shifts everything after i'],
                ['`swap_remove(i)`', 'O(1)', 'no', 'Moves the last element into i'],
                ['`retain(|x| …)`', 'O(n)', 'yes', 'Keep only matching elements'],
                ['`drain(a..b)`', 'O(n)', 'yes', 'Removes a range and yields it'],
                ['`truncate(n)` / `clear()`', 'O(dropped)', 'yes', 'Capacity is kept'],
                ['`dedup()`', 'O(n)', 'yes', 'Removes consecutive duplicates; sort first'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Watch len and capacity grow',
            note: 'Capacity grows in jumps (the exact growth policy is an implementation detail; today it doubles). with_capacity allocates once up front.',
            code: r`use std::mem::size_of;

fn main() {
    let mut v: Vec<u32> = Vec::new();
    let mut last = usize::MAX;
    for i in 0..20 {
        v.push(i);
        if v.capacity() != last {
            println!("len {:>2} -> cap {:>2}", v.len(), v.capacity());
            last = v.capacity();
        }
    }
    let w: Vec<u32> = Vec::with_capacity(20);
    println!("with_capacity(20): len {}, cap {}", w.len(), w.capacity());
    v.truncate(3);
    println!("after truncate: len {}, cap {}", v.len(), v.capacity());
    v.shrink_to_fit();
    println!("after shrink_to_fit: cap {}", v.capacity());

    println!("size_of Vec<u32> = {} bytes (ptr, len, cap)", size_of::<Vec<u32>>());
    println!("size_of &[u32]   = {} bytes (ptr, len)", size_of::<&[u32]>());
    println!("size_of [u32; 8] = {} bytes (inline)", size_of::<[u32; 8]>());
    println!("size_of Box<[u32]> = {} bytes", size_of::<Box<[u32]>>());
}`,
            output: r`len  1 -> cap  4
len  5 -> cap  8
len  9 -> cap 16
len 17 -> cap 32
with_capacity(20): len 0, cap 20
after truncate: len 3, cap 32
after shrink_to_fit: cap 3
size_of Vec<u32> = 24 bytes (ptr, len, cap)
size_of &[u32]   = 16 bytes (ptr, len)
size_of [u32; 8] = 32 bytes (inline)
size_of Box<[u32]> = 16 bytes`,
            experiments: [
              { label: 'Hold a reference across push', find: '    let w: Vec<u32> = Vec::with_capacity(20);', replace: '    let first = &v[0];\n    v.push(99);\n    println!("{first}");\n    let w: Vec<u32> = Vec::with_capacity(20);', explain: 'push may reallocate and move every element, leaving first dangling. The borrow checker stops it: you can’t borrow v mutably while first is alive (E0502).' },
            ],
          },
          {
            title: 'Slice and Vec toolkit',
            note: 'One function over &[i32] serves arrays and Vecs. Then a tour of chunks, windows, split_at, retain, drain, dedup, swap_remove and binary_search.',
            code: r`fn stats(xs: &[i32]) -> (i32, i32) {
    (*xs.iter().min().unwrap(), *xs.iter().max().unwrap())
}

fn main() {
    let arr = [7, 3, 9, 1];
    let vec = vec![4, 8, 15, 16, 23, 42];
    println!("{:?} {:?} {:?}", stats(&arr), stats(&vec), stats(&vec[1..3]));

    println!("chunks(4): {:?}", vec.chunks(4).collect::<Vec<_>>());
    let rising = vec.windows(2).all(|w| w[0] < w[1]);
    println!("windows(2) all rising: {rising}");
    let (left, right) = vec.split_at(2);
    println!("split_at(2): {left:?} | {right:?}");

    let mut v: Vec<i32> = (1..=10).collect();
    v.retain(|x| x % 3 != 0);
    println!("retain not /3: {v:?}");
    let taken: Vec<i32> = v.drain(1..3).collect();
    println!("drained {taken:?}, left {v:?}");
    let gone = v.swap_remove(0);
    println!("swap_remove(0) = {gone}, now {v:?}");

    let mut d = vec![3, 1, 3, 2, 1, 3];
    d.sort_unstable();
    d.dedup();
    println!("sorted+dedup: {d:?}, search 2 -> {:?}, search 5 -> {:?}", d.binary_search(&2), d.binary_search(&5));

    let mut grid = [[0u8; 3]; 2];
    grid[1][2] = 9;
    println!("grid {grid:?}, arrays compare: {}", [1, 2] == [1, 2]);
}`,
            output: r`(1, 9) (4, 42) (8, 15)
chunks(4): [[4, 8, 15, 16], [23, 42]]
windows(2) all rising: true
split_at(2): [4, 8] | [15, 16, 23, 42]
retain not /3: [1, 2, 4, 5, 7, 8, 10]
drained [2, 4], left [1, 5, 7, 8, 10]
swap_remove(0) = 1, now [10, 5, 7, 8]
sorted+dedup: [1, 2, 3], search 2 -> Ok(1), search 5 -> Err(3)
grid [[0, 0, 0], [0, 0, 9]], arrays compare: true`,
            experiments: [
              { label: 'Index past the end', find: 'grid[1][2] = 9;', replace: 'grid[2][2] = 9;', explain: 'The array has two rows, and the index is a constant, so the compiler rejects it at compile time (“this operation will panic at runtime”). With a runtime index it would panic instead.' },
              { label: 'Pass a Vec by value to stats', find: 'stats(&vec), stats(&vec[1..3])', replace: 'stats(vec), stats(&vec[1..3])', explain: 'stats wants a &[i32]; a Vec<i32> is a different type (E0308). Borrow it with &vec and it coerces to a slice.' },
            ],
          },
        ],
        remember: [
          'Vec = (ptr, len, cap); slice = (ptr, len); array = N values inline.',
          'Write functions over &[T]; they accept arrays, Vecs and sub-slices.',
          'with_capacity when you know the size; references don’t survive a push.',
          'swap_remove is O(1) but reorders; retain/drain/dedup edit in bulk.',
        ],
        mistake: {
          bad: r`fn main() {
    let mut v = vec![1, 2, 3, 4];
    for (i, x) in v.iter().enumerate() {
        if x % 2 == 0 {
            v.remove(i);
        }
    }
    println!("{:?}", v);
}`,
          why: 'Removing while iterating would shift the elements under the iterator. Rust refuses: v is borrowed by the loop, so it can’t be borrowed mutably (E0502).',
          fix: r`fn main() {
    let mut v = vec![1, 2, 3, 4];
    v.retain(|x| x % 2 != 0);
    println!("{:?}", v);
}`,
        },
        quiz: {
          q: 'How many bytes is a &[u64] on a 64-bit machine?',
          options: ['8', '16', '24', 'Depends on the length'],
          answer: 1,
          why: 'A slice reference is a fat pointer: an 8-byte address plus an 8-byte length. The elements themselves live elsewhere.',
        },
      },
      {
        id: 'hash-any-ops',
        title: 'Hash, Any & the ops traits',
        tag: 'Hash/Hasher, BuildHasher, Any + downcast, Deref, Index, RangeBounds',
        official: STD + 'hash/index.html',
        intro: 'A few std modules show up whenever you build your own containers or plug-in systems: hash (how HashMap keys are hashed), any (runtime type checks), and ops (the traits behind operators, indexing, ranges and closures).',
        points: [
          '`#[derive(Hash, PartialEq, Eq)]` makes a type usable as a HashMap key. Rule: if `a == b` then `hash(a) == hash(b)`.',
          'HashMap uses SipHash with a random seed (DoS-resistant). For speed with trusted keys, swap the `BuildHasher` (e.g. `ahash`, `rustc-hash`).',
          '`std::any::Any` lets `\'static` types be stored as `Box<dyn Any>` and recovered with `downcast_ref::<T>()`. Use it sparingly; enums and traits are usually better.',
          '`std::ops` holds the operator traits (`Add`, `Index`, `Neg`, `Not`), `Deref`/`DerefMut`, `Drop`, `Fn*`, `RangeBounds` and `ControlFlow`.',
          'Implement `Index<usize>` (and `IndexMut`) to make `thing[i]` work; take `impl RangeBounds<usize>` to accept `..`, `a..`, `..b` and `a..=b`.',
        ],
        deep: [
          {
            h: 'Hash and Eq must agree',
            text: [
              'HashMap first hashes the key to find a bucket, then uses `==` to find the exact entry. If two values are equal but hash differently, lookups randomly fail. Deriving both keeps them consistent. If you hand-write `PartialEq` (say, case-insensitive), hand-write `Hash` to match (hash the lowercased text).',
            ],
          },
          {
            h: 'When Any is the right tool',
            text: [
              'Any is for genuinely open-ended storage: a type-map of extensions (as in `http::Extensions` or Bevy resources), or a plug-in system where the host can’t know all types. Downcasting is a cheap TypeId comparison. If you can list all the possible types, an enum is clearer and checked at compile time.',
            ],
          },
        ],
        examples: [
          {
            title: 'Custom Hash, a type map with Any',
            note: 'Tag compares and hashes case-insensitively, consistently. The Extensions map stores one value per type and gets it back with downcast_ref.',
            code: r`use std::any::{Any, TypeId};
use std::collections::hash_map::DefaultHasher;
use std::collections::{HashMap, HashSet};
use std::hash::{Hash, Hasher};

#[derive(Debug, Clone)]
struct Tag(String);
impl PartialEq for Tag {
    fn eq(&self, o: &Self) -> bool { self.0.eq_ignore_ascii_case(&o.0) }
}
impl Eq for Tag {}
impl Hash for Tag {
    fn hash<H: Hasher>(&self, h: &mut H) { self.0.to_ascii_lowercase().hash(h) }
}

fn hash_of<T: Hash>(t: &T) -> u64 {
    let mut h = DefaultHasher::new();
    t.hash(&mut h);
    h.finish()
}

#[derive(Default)]
struct Extensions { map: HashMap<TypeId, Box<dyn Any>> }
impl Extensions {
    fn insert<T: Any>(&mut self, v: T) { self.map.insert(TypeId::of::<T>(), Box::new(v)); }
    fn get<T: Any>(&self) -> Option<&T> { self.map.get(&TypeId::of::<T>())?.downcast_ref::<T>() }
}

struct RequestId(u64);

fn main() {
    let tags: HashSet<Tag> = ["Rust", "rust", "RUST", "Go"].iter().map(|s| Tag(s.to_string())).collect();
    println!("unique tags: {}", tags.len());
    println!("same hash: {}", hash_of(&Tag("Rust".into())) == hash_of(&Tag("rUST".into())));

    let mut ext = Extensions::default();
    ext.insert(RequestId(42));
    ext.insert(String::from("ana"));
    println!("request id: {:?}", ext.get::<RequestId>().map(|r| r.0));
    println!("user: {:?}", ext.get::<String>());
    println!("missing: {:?}", ext.get::<u8>());

    let values: Vec<Box<dyn Any>> = vec![Box::new(5i32), Box::new("five"), Box::new(5.0f64)];
    for v in &values {
        if let Some(i) = v.downcast_ref::<i32>() { println!("i32 {i}"); }
        else if let Some(s) = v.downcast_ref::<&str>() { println!("str {s}"); }
        else { println!("something else"); }
    }
}`,
            output: r`unique tags: 2
same hash: true
request id: Some(42)
user: Some("ana")
missing: None
i32 5
str five
something else`,
            experiments: [
              { label: 'Use a key type without Hash', find: 'impl Hash for Tag {\n    fn hash<H: Hasher>(&self, h: &mut H) { self.0.to_ascii_lowercase().hash(h) }\n}', replace: '', explain: 'HashSet<Tag> needs Tag: Hash + Eq. Without Hash, collect() into a HashSet is rejected (E0277), and hash_of(&Tag) too.' },
            ],
          },
          {
            title: 'Index, IndexMut and RangeBounds',
            note: 'A tiny 2-D grid with grid[(row, col)] indexing, plus a function that accepts any range form.',
            code: r`use std::ops::{Bound, Index, IndexMut, RangeBounds};

struct Grid { w: usize, cells: Vec<char> }

impl Index<(usize, usize)> for Grid {
    type Output = char;
    fn index(&self, (r, c): (usize, usize)) -> &char { &self.cells[r * self.w + c] }
}
impl IndexMut<(usize, usize)> for Grid {
    fn index_mut(&mut self, (r, c): (usize, usize)) -> &mut char { &mut self.cells[r * self.w + c] }
}

fn count_in(xs: &[i32], range: impl RangeBounds<i32>) -> usize {
    xs.iter().filter(|x| range.contains(x)).count()
}

fn describe(r: impl RangeBounds<i32>) -> String {
    let s = match r.start_bound() { Bound::Included(a) => format!("[{a}"), Bound::Excluded(a) => format!("({a}"), Bound::Unbounded => "(-inf".into() };
    let e = match r.end_bound() { Bound::Included(b) => format!("{b}]"), Bound::Excluded(b) => format!("{b})"), Bound::Unbounded => "+inf)".into() };
    format!("{s}, {e}")
}

fn main() {
    let mut g = Grid { w: 3, cells: vec!['.'; 9] };
    g[(1, 1)] = '#';
    g[(0, 2)] = '@';
    for row in g.cells.chunks(g.w) {
        println!("{}", row.iter().collect::<String>());
    }
    println!("centre = {}", g[(1, 1)]);

    let xs = [1, 5, 10, 15, 20];
    println!("{} {} {} {}", count_in(&xs, 5..15), count_in(&xs, 5..=15), count_in(&xs, ..10), count_in(&xs, ..));
    println!("{} {} {}", describe(1..5), describe(..=9), describe(3..));
}`,
            output: r`..@
.#.
...
centre = #
2 3 2 5
[1, 5) (-inf, 9] [3, +inf)`,
            experiments: [
              { label: 'Write through Index without IndexMut', find: 'impl IndexMut<(usize, usize)> for Grid {\n    fn index_mut(&mut self, (r, c): (usize, usize)) -> &mut char { &mut self.cells[r * self.w + c] }\n}', replace: '', explain: 'g[(1, 1)] = … needs a mutable place, which comes from IndexMut. With only Index the grid is read-only (E0594 “cannot assign”).' },
            ],
          },
        ],
        remember: [
          'Derive Hash + Eq together; if you hand-write one, hand-write the other to match.',
          'Default HashMap hashing is SipHash: safe, not the fastest; the hasher is swappable.',
          'Box<dyn Any> + downcast_ref for open-ended type maps; enums otherwise.',
          'Index/IndexMut give you [], RangeBounds accepts every range syntax.',
        ],
        mistake: {
          bad: r`use std::collections::HashMap;

#[derive(PartialEq)]
struct Point { x: i32, y: i32 }

fn main() {
    let mut seen = HashMap::new();
    seen.insert(Point { x: 1, y: 2 }, "a");
    println!("{}", seen.len());
}`,
          why: 'A HashMap key must implement Eq and Hash. PartialEq alone isn’t enough (E0599: the insert method exists only when K: Eq + Hash).',
          fix: r`use std::collections::HashMap;

#[derive(PartialEq, Eq, Hash)]
struct Point { x: i32, y: i32 }

fn main() {
    let mut seen = HashMap::new();
    seen.insert(Point { x: 1, y: 2 }, "a");
    println!("{}", seen.len());
}`,
        },
        quiz: {
          q: 'What must hold for a type used as a HashMap key?',
          options: ['a == b implies hash(a) == hash(b)', 'hash(a) == hash(b) implies a == b', 'It must be Copy', 'It must implement Ord'],
          answer: 0,
          why: 'Equal keys must hash equally, or lookups break. The reverse isn’t required: different keys may collide, and == sorts them out.',
        },
      },
    ],
  },
];
