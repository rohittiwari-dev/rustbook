// More lessons, beginner → intermediate: tooling, numbers, strings in depth,
// Drop & RAII, more collections and error-type design. Same shape as
// new-lessons.js: each one is inserted right after the lesson named in `after`.
const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const moreLessons = {
  tooling: {
    after: 'guessing-game',
    title: 'Your toolbox: cargo, clippy & dbg!',
    tag: 'rustup, cargo commands, clippy, rustfmt, dbg!',
    official: B + 'appendix-04-useful-development-tools.html',
    intro: 'Rust ships with a whole workshop, not just a compiler. rustup keeps the compiler up to date, cargo builds and tests, rustfmt tidies your code, clippy reviews it, and dbg! shows you what a value really is while the program runs. Learning these early makes every later lesson easier.',
    points: [
      'rustup update gets the newest stable Rust. rustup component add clippy rustfmt adds the helpers.',
      '`cargo check` is the fast feedback loop: all the compiler checks, no binary.',
      '`cargo fmt` formats every file the same way, so nobody argues about style.',
      '`cargo clippy` is a linter with hundreds of rules that point out slow, risky or un-idiomatic code.',
      '`dbg!(expr)` prints the file, line, expression and value to stderr, then hands the value back.',
      'Debug builds check for integer overflow and run debug_assert!. Release builds (`--release`) are optimised and skip those checks.',
    ],
    deep: [
      {
        h: 'The cargo commands you’ll actually use',
        text: [
          'You will type a small handful of commands thousands of times. `check` while writing, `run` to try it, `test` before you commit, `clippy` and `fmt` before you push. Anything after `--` is passed to your program (or to the test runner) instead of to cargo.',
        ],
        lang: 'text',
        code: r`cargo new app            # new binary project (src/main.rs)
cargo new --lib util     # new library project (src/lib.rs)
cargo check              # type-check only: fastest
cargo run -- --verbose   # build + run, pass --verbose to YOUR program
cargo build --release    # optimised build in target/release/
cargo test               # unit, integration and doc tests
cargo test parse -- --nocapture   # only tests matching "parse", show println!
cargo fmt                # format everything
cargo clippy             # lint everything
cargo doc --open         # build HTML docs for you + every dependency
cargo add serde --features derive  # add a dependency to Cargo.toml
cargo tree               # see the dependency tree
cargo update             # bump dependencies within their version ranges`,
      },
      {
        h: 'rustup: toolchains and components',
        text: [
          'rustup manages whole toolchains. Most people live on stable, which updates every six weeks. Nightly has unfinished features behind `#![feature(...)]` flags. A `rust-toolchain.toml` file in a project pins the version so everyone on the team builds with the same compiler.',
        ],
        lang: 'text',
        code: r`rustup update                      # newest stable
rustup toolchain install nightly   # try upcoming features
cargo +nightly build               # use nightly just once
rustup component add clippy rustfmt rust-src
rustup target add wasm32-unknown-unknown   # cross-compile targets
rustup doc --book                  # the Rust Book, offline`,
      },
      {
        h: 'Clippy, your strict friend',
        text: [
          'This program compiles and runs fine, but clippy would leave four comments on it: compare with `is_empty()` instead of `len() == 0`, drop the `== true`, use `iter().sum()` instead of a manual loop, and don’t take `&Vec<i32>` when `&[i32]` accepts more callers.',
          'Clippy groups its lints: `clippy::correctness` (almost surely a bug), `style`, `complexity`, `perf` and the opt-in `pedantic`. You can silence one lint on one item with `#[allow(clippy::lint_name)]` when you disagree.',
        ],
        code: r`fn total(values: &Vec<i32>) -> i32 {
    let mut sum = 0;
    for i in 0..values.len() {
        sum += values[i];
    }
    sum
}

fn main() {
    let values = vec![3, 4, 5];
    let ready = values.len() != 0;
    if ready == true {
        println!("total = {}", total(&values));
    }
    // What clippy would like instead:
    let total2: i32 = values.iter().sum();
    if !values.is_empty() {
        println!("total = {total2}");
    }
}`,
      },
      {
        h: 'Debug builds vs release builds',
        text: [
          'A debug build compiles quickly and keeps safety nets switched on: integer overflow panics, and `debug_assert!` runs. A release build spends more time optimising, and in exchange overflow quietly wraps around and `debug_assert!` disappears. Benchmarks and real deployments should always use `--release`; it is often 10 to 50 times faster.',
          '`cfg!(debug_assertions)` tells you at runtime which kind of build you are in. The examples on this site run as debug builds.',
        ],
        code: r`fn main() {
    if cfg!(debug_assertions) {
        println!("debug build: overflow checks and debug_assert! are on");
    } else {
        println!("release build: optimised, checks removed");
    }
    debug_assert!(1 + 1 == 2, "maths is broken");
    println!("std::env::consts::OS = {}", std::env::consts::OS);
}`,
      },
    ],
    examples: [
      {
        title: 'dbg! shows file, line and value',
        note: 'dbg! writes to stderr, so its lines appear below the normal output. It returns the value you give it, which means you can wrap it around any expression without changing the program.',
        code: r`#[derive(Debug)]
struct Order {
    item: String,
    qty: u32,
}

fn total(price: u32, qty: u32) -> u32 {
    dbg!(price * qty)
}

fn main() {
    let order = Order { item: String::from("crab plushie"), qty: 3 };
    dbg!(&order);
    let cost = total(12, order.qty);
    println!("{} x {} costs {cost}", order.qty, order.item);
}`,
        experiments: [
          { label: 'Pass order by value to dbg!', find: 'dbg!(&order);', replace: 'dbg!(order);', explain: 'dbg! takes ownership of what you give it (and returns it). The returned value is thrown away here, so order is gone and the next lines can’t use it. Pass a reference: dbg!(&order).' },
          { label: 'Remove #[derive(Debug)]', find: '#[derive(Debug)]\n', replace: '', explain: 'dbg! prints with {:#?}, so the type must implement Debug. One derive line fixes it.' },
        ],
      },
      {
        title: 'assert!, debug_assert! and todo!',
        note: 'assert! always runs and crashes loudly when your assumption is wrong. debug_assert! only runs in debug builds, so it can check expensive things for free in production.',
        code: r`fn average(values: &[f64]) -> f64 {
    assert!(!values.is_empty(), "average of an empty list");
    let sum: f64 = values.iter().sum();
    let avg = sum / values.len() as f64;
    debug_assert!(avg.is_finite(), "avg should be a real number");
    avg
}

fn main() {
    println!("avg = {}", average(&[2.0, 4.0, 9.0]));
    println!("debug checks on? {}", cfg!(debug_assertions));
}`,
        experiments: [
          { label: 'Average an empty list', find: 'average(&[2.0, 4.0, 9.0])', replace: 'average(&[])', explain: 'The assert! fires and the program panics with your message. That’s far better than silently dividing 0.0 by 0 and printing NaN.' },
          { label: 'Leave the body as todo!()', find: '    assert!(!values.is_empty(), "average of an empty list");', replace: '    todo!("write average");', explain: 'todo!() type-checks as any type, so unfinished code still compiles. It panics with “not yet implemented” if it actually runs.' },
        ],
      },
    ],
    remember: [
      'check while typing, test before committing, clippy + fmt before pushing',
      'dbg!(&x) borrows; dbg!(x) moves and returns x',
      'Measure speed only with --release',
      'todo!() and unimplemented!() compile now, panic later',
    ],
    mistake: {
      bad: r`let order = Order { qty: 3 };
dbg!(order);
println!("{}", order.qty);`,
      why: 'error[E0382]: borrow of moved value: order. dbg! took ownership and the value it handed back was dropped.',
      fix: r`dbg!(&order);
println!("{}", order.qty);`,
    },
    quiz: {
      q: 'Which tool reformats your code to the standard Rust style?',
      options: ['cargo clippy', 'cargo fmt', 'cargo check', 'rustup fmt'],
      answer: 1,
      why: 'cargo fmt runs rustfmt over the whole project. Clippy suggests improvements but does not reformat.',
    },
  },

  numbers: {
    after: 'types',
    title: 'Numbers & maths',
    tag: 'overflow, wrapping, floats, remainders, bits',
    official: B + 'ch03-02-data-types.html#integer-overflow',
    intro: 'Numbers look simple until one overflows, a float refuses to equal 0.3, or -7 % 3 gives an answer you didn’t expect. Rust makes all of these choices visible: you pick what happens on overflow, and the compiler stops you from mixing types by accident.',
    points: [
      'Literals can have separators and suffixes: 1_000_000, 0xff, 0o17, 0b1010, 2.5e3, 42u8, b\'A\' (a byte).',
      'Overflow panics in debug builds and wraps in release builds. If overflow is possible, say what you want.',
      'checked_add returns an Option, wrapping_add wraps, saturating_add sticks at the limit, overflowing_add returns (value, did_overflow).',
      'Floats follow IEEE 754: 0.1 + 0.2 is not exactly 0.3, and NaN is not equal to itself. Compare with a tolerance.',
      'f64 is not Ord, so sort floats with sort_by(|a, b| a.total_cmp(b)).',
      '% keeps the sign of the left side (-7 % 3 == -1). Use rem_euclid for a result that is never negative.',
    ],
    deep: [
      {
        h: 'Integer overflow: debug vs release',
        text: [
          'A `u8` holds 0 to 255. Adding 10 to 250 can’t fit. In a debug build Rust panics with “attempt to add with overflow”, because silently wrong numbers are a famous source of bugs. In a release build it wraps around (250 + 10 = 4), because checking every addition costs speed.',
          'Relying on either behaviour is a bug. When overflow is possible, use the explicit methods so the code says what you mean, in every build.',
        ],
        code: r`fn main() {
    let a: u8 = 250;
    println!("{:?}", a.checked_add(10));     // None: didn't fit
    println!("{}", a.wrapping_add(10));      // 4: wrapped around
    println!("{}", a.saturating_add(10));    // 255: stuck at max
    println!("{:?}", a.overflowing_add(10)); // (4, true)
    println!("{}", i32::MAX.wrapping_add(1) == i32::MIN);
    println!("u64 max: {}", u64::MAX);
}`,
      },
      {
        h: 'Why 0.1 + 0.2 != 0.3',
        text: [
          'Floats are stored in binary, and 0.1 has no exact binary form, just like 1/3 has no exact decimal form. The tiny rounding errors add up. That is why you should never compare floats with `==` after doing maths: check that the difference is smaller than a tolerance instead.',
          'For money, don’t use floats at all. Store whole cents in an integer (or use a decimal crate).',
        ],
        code: r`fn main() {
    let x: f64 = 0.1 + 0.2;
    println!("{x}");               // 0.30000000000000004
    println!("{}", x == 0.3);      // false
    println!("{}", (x - 0.3).abs() < f64::EPSILON * 4.0);

    let price_cents: u64 = 1999;   // money as an integer
    let total = price_cents * 3;
    println!("total: {}.{:02}", total / 100, total % 100);

    println!("{} {} {}", 1.0 / 0.0, -1.0 / 0.0, (0.0_f64 / 0.0).is_nan());
}`,
      },
      {
        h: 'Division and remainder with negative numbers',
        text: [
          'Integer division rounds toward zero, so `-7 / 2` is `-3`. The `%` operator is a remainder, not a mathematical modulo: it takes the sign of the left side. When you need wrap-around indexes (like stepping backwards around a circular list) use `rem_euclid`, which is always between 0 and the divisor.',
        ],
        code: r`fn main() {
    println!("-7 / 2 = {}", -7 / 2);
    println!("-7 % 3 = {}", -7 % 3);
    println!("(-7).rem_euclid(3) = {}", (-7_i32).rem_euclid(3));
    println!("(-7).div_euclid(2) = {}", (-7_i32).div_euclid(2));

    let days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    let today: i32 = 1; // Tue
    let three_days_ago = (today - 3).rem_euclid(7) as usize;
    println!("three days before Tue is {}", days[three_days_ago]);
}`,
      },
      {
        h: 'Bits and bytes',
        text: [
          'Integers double as bit sets. `&`, `|`, `^` and `!` work bit by bit, `<<` and `>>` shift. Handy helpers like `count_ones`, `leading_zeros` and `is_power_of_two` compile to single CPU instructions. When you write numbers into files or network packets, `to_be_bytes` and `from_le_bytes` choose the byte order explicitly.',
        ],
        code: r`const READ: u8 = 0b100;
const WRITE: u8 = 0b010;
const EXEC: u8 = 0b001;

fn main() {
    let mut perms = READ | WRITE;
    println!("perms = {perms:03b}, can write? {}", perms & WRITE != 0);
    perms &= !WRITE;                 // clear a bit
    perms ^= EXEC;                   // flip a bit
    println!("perms = {perms:03b}");

    let n: u32 = 40;
    println!("{n} = {n:b}, ones = {}, leading zeros = {}", n.count_ones(), n.leading_zeros());
    println!("64 is a power of two? {}", 64u32.is_power_of_two());
    println!("1 << 10 = {}", 1u32 << 10);
    println!("{:?}", 0x12345678u32.to_be_bytes());
    println!("{:#x}", u32::from_le_bytes([0x78, 0x56, 0x34, 0x12]));
}`,
      },
    ],
    examples: [
      {
        title: 'The four overflow strategies',
        note: 'Pick a strategy on purpose: checked when overflow is an error, saturating for things like health bars and volume, wrapping for hashes and ring counters.',
        code: r`fn main() {
    let level: u8 = 250;
    println!("checked:     {:?}", level.checked_add(10));
    println!("wrapping:    {}", level.wrapping_add(10));
    println!("saturating:  {}", level.saturating_add(10));
    println!("overflowing: {:?}", level.overflowing_add(10));

    let health: u32 = 10;
    let damage: u32 = 25;
    let left = health.saturating_sub(damage);
    println!("health left: {left}");

    let total = [200_u8, 100, 50].iter().try_fold(0u8, |acc, &x| acc.checked_add(x));
    println!("sum fits in u8? {:?}", total);
}`,
        experiments: [
          { label: 'Just use +', find: 'level.checked_add(10)', replace: 'level + 10', explain: 'The compiler can see this will overflow, so it refuses to build (the arithmetic_overflow lint). With a value only known at runtime, a debug build would panic instead.' },
          { label: 'Plain subtraction below zero', find: 'let left = health.saturating_sub(damage);', replace: 'let left = health - damage;', explain: 'A u32 can’t be negative. Here the compiler works out that 10 - 25 can’t fit and refuses to build; if damage came from user input, a debug build would panic with “attempt to subtract with overflow” instead.' },
        ],
      },
      {
        title: 'Floats: close enough is the goal',
        note: 'f64 has partial ordering only (because of NaN). total_cmp gives a full, consistent order so you can sort.',
        code: r`fn approx_eq(a: f64, b: f64) -> bool {
    (a - b).abs() < 1e-9
}

fn main() {
    let sum = 0.1 + 0.2;
    println!("0.1 + 0.2 = {sum}");
    println!("== 0.3? {}", sum == 0.3);
    println!("approx 0.3? {}", approx_eq(sum, 0.3));

    let nan = f64::NAN;
    println!("NaN == NaN? {}", nan == nan);

    let mut temps: Vec<f64> = vec![21.5, -3.0, 37.2, 0.0];
    temps.sort_by(|a, b| a.total_cmp(b));
    println!("{:?}", temps);
    let hottest = temps.iter().cloned().fold(f64::MIN, f64::max);
    println!("hottest: {hottest}");
    println!("sqrt(2) = {:.4}, 2^10 = {}, round(2.5) = {}", 2f64.sqrt(), 2i32.pow(10), 2.5f64.round());
}`,
        experiments: [
          { label: 'Sort floats with sort()', find: 'temps.sort_by(|a, b| a.total_cmp(b));', replace: 'temps.sort();', explain: 'sort() needs Ord, a total order. f64 only has PartialOrd because NaN can’t be compared, so Rust refuses.' },
          { label: 'Parse text that isn’t a number', find: 'let nan = f64::NAN;', replace: 'let nan: f64 = "not a number".parse().unwrap();', explain: 'parse returns Err(ParseFloatError) and unwrap turns that into a panic. Note: the text "NaN" would parse fine!' },
        ],
      },
    ],
    remember: [
      'Debug: overflow panics. Release: overflow wraps. Neither is a plan.',
      'checked_ → Option, saturating_ → clamps, wrapping_ → wraps',
      'Never == floats after maths; never use floats for money',
      '-7 % 3 == -1, (-7).rem_euclid(3) == 2',
    ],
    mistake: {
      bad: r`let total = 7;
let count = 2;
let avg: f64 = total / count;`,
      why: 'error[E0308]: mismatched types. total / count is integer division (3), and an integer is not an f64.',
      fix: r`let avg = total as f64 / count as f64; // 3.5`,
    },
    quiz: {
      q: 'What does -7 % 3 evaluate to in Rust?',
      options: ['2', '-1', '1', '-2'],
      answer: 1,
      why: '% is a remainder and keeps the sign of the left operand. (-7).rem_euclid(3) gives 2.',
    },
  },

  'strings-deep': {
    after: 'slices',
    title: 'Strings in depth',
    tag: 'chars, bytes, UTF-8, building & parsing text',
    official: B + 'ch08-02-strings.html',
    intro: 'Text is harder than it looks, and Rust refuses to pretend otherwise. A String is a growable buffer of UTF-8 bytes, a &str is a borrowed view into such bytes, and a “character” can take one to four of them. Once that clicks, Rust’s string API becomes a pleasure to use.',
    points: [
      'String owns its text and can grow. &str borrows text from somewhere else (a String, or the program binary).',
      '.len() counts bytes, not characters. "🦀".len() is 4.',
      'You can’t write s[0]. Use s.chars(), s.bytes(), s.char_indices() or s.get(range).',
      'Byte slices like &s[0..3] must start and end on character boundaries, or they panic.',
      'Build text with push_str, push, format! and +. Use with_capacity when you know the size.',
      'Functions should usually take &str: a &String coerces to &str automatically.',
    ],
    deep: [
      {
        h: 'Why s[0] doesn’t compile',
        text: [
          'In UTF-8, ASCII letters take one byte, “é” takes two, most Asian scripts take three, and emoji take four. So “the 0th item” is ambiguous: the 0th byte? the 0th character? the 0th thing a human sees? Rust makes you choose explicitly, and it refuses the version that would be slow (finding the nth char means scanning from the start).',
          'A `char` is a Unicode scalar value (always 4 bytes in memory). What a person sees as one letter can be several chars, like a flag emoji or “e” plus a combining accent; for that level you need the unicode-segmentation crate.',
        ],
        code: r`fn main() {
    for s in ["hello", "héllo", "日本", "🦀"] {
        println!("{s:>6}: {} bytes, {} chars, bytes = {:?}", s.len(), s.chars().count(), s.as_bytes());
    }
    let s = "héllo";
    println!("nth char: {:?}", s.chars().nth(1));
    println!("first byte: {}", s.as_bytes()[0]);
}`,
      },
      {
        h: 'Three ways to glue strings',
        text: [
          '`a + &b` takes ownership of `a`, appends `b` and hands back the same buffer, so it is cheap but `a` is gone afterwards. `format!` borrows everything and builds a brand new String; it’s the most readable for mixed values. `push_str` appends in place to a `mut` String, which is perfect inside loops.',
        ],
        code: r`fn main() {
    let first = String::from("Ferris");
    let last = String::from("Crab");

    let full = first + " " + &last;     // first is moved into full
    println!("{full}");

    let label = format!("{last}-{}-{:03}", 2015, 7); // borrows, makes new
    println!("{label}");

    let mut csv = String::new();
    for (i, n) in [3, 1, 4, 1, 5].iter().enumerate() {
        if i > 0 { csv.push(','); }
        csv.push_str(&n.to_string());
    }
    println!("{csv}");
    println!("{}", ["a", "b", "c"].concat());
    println!("{}", vec!["x", "y"].join(" + "));
}`,
      },
      {
        h: 'Take &str, return String',
        text: [
          'A function that only reads text should take `&str`. Callers can pass a literal, a `&String`, or a slice of a bigger string, and nothing gets copied. Return a `String` when you create new text, because a function can’t return a reference to something it made locally.',
          'For constructors that store the text, `impl Into<String>` lets callers pass either a `&str` or a `String` without writing `.to_string()` everywhere.',
        ],
        code: r`struct User {
    name: String,
}

impl User {
    fn new(name: impl Into<String>) -> Self {
        User { name: name.into() }
    }
}

fn shout(s: &str) -> String {
    s.to_uppercase() + "!"
}

fn main() {
    let owned = String::from("hello");
    println!("{}", shout("hi"));          // &'static str
    println!("{}", shout(&owned));        // &String -> &str
    println!("{}", shout(&owned[1..4]));  // a slice
    let a = User::new("Ana");
    let b = User::new(String::from("Bo"));
    println!("{} {}", a.name, b.name);
}`,
      },
      {
        h: 'Cow: borrow when you can, own when you must',
        text: [
          '`Cow<str>` (“clone on write”) holds either a borrowed `&str` or an owned `String`. It shines in functions that usually return their input unchanged but sometimes need to modify it: the common case allocates nothing.',
        ],
        code: r`use std::borrow::Cow;

fn no_tabs(input: &str) -> Cow<str> {
    if input.contains('\t') {
        Cow::Owned(input.replace('\t', "    "))
    } else {
        Cow::Borrowed(input)
    }
}

fn main() {
    for line in ["plain line", "has\ttab"] {
        let out = no_tabs(line);
        let kind = match &out { Cow::Borrowed(_) => "borrowed", Cow::Owned(_) => "owned" };
        println!("{kind:>8}: {out}");
    }
}`,
      },
    ],
    examples: [
      {
        title: 'What you see vs what is stored',
        note: 'char_indices gives the byte position of each character, which is exactly what you need to slice safely. get(range) returns None instead of panicking.',
        code: r`fn main() {
    let word = "naïve 🦀";
    println!("bytes: {}", word.len());
    println!("chars: {}", word.chars().count());
    for (i, c) in word.char_indices() {
        println!("{i:>2}: {c} ({} bytes)", c.len_utf8());
    }
    let first_three: String = word.chars().take(3).collect();
    println!("first three chars: {first_three}");
    println!("get(0..2): {:?}", word.get(0..2));
    println!("get(0..3): {:?}", word.get(0..3));
    println!("rev: {}", word.chars().rev().collect::<String>());
}`,
        experiments: [
          { label: 'Index with [0]', find: 'println!("bytes: {}", word.len());', replace: 'println!("first: {}", word[0]);', explain: 'str can’t be indexed by a number, because a number could mean a byte or a character. Rust makes you pick: .chars().nth(0) or .as_bytes()[0].' },
          { label: 'Slice through the ï', find: 'word.get(0..3)', replace: '&word[0..3]', explain: 'Byte 3 is in the middle of ï (bytes 2 and 3). Slicing there would create invalid UTF-8, so Rust panics. get() returns None instead.' },
        ],
      },
      {
        title: 'A tiny text toolkit',
        note: 'split, trim, parse, replace and join cover most day-to-day text work. split_whitespace also skips runs of several spaces.',
        code: r`fn title_case(s: &str) -> String {
    s.split_whitespace()
        .map(|w| {
            let mut cs = w.chars();
            match cs.next() {
                Some(first) => first.to_uppercase().collect::<String>() + &cs.as_str().to_lowercase(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn main() {
    let raw = "  the RUST   programming language  ";
    println!("[{}]", raw.trim());
    println!("{}", title_case(raw));

    let csv = "ferris,7,true";
    let parts: Vec<&str> = csv.split(',').collect();
    let age: u32 = parts[1].parse().unwrap();
    println!("name={} age+1={} flag={}", parts[0], age + 1, parts[2] == "true");

    if let Some((key, value)) = "port=8080".split_once('=') {
        println!("key={key} value={value}");
    }

    let mut log = String::with_capacity(32);
    log.push_str("level=");
    log.push('3');
    log += "; ok";
    println!("{log} (len {}, starts with level? {})", log.len(), log.starts_with("level"));
    println!("{}", "abc".replace('b', "🦀").repeat(2));
}`,
        experiments: [
          { label: 'Add two Strings directly', find: 'log += "; ok";', replace: 'log = log + String::from("; ok");', explain: '+ wants a String on the left and a &str on the right. Borrow the right side: log + &String::from("; ok").' },
          { label: 'Parse a word as a number', find: 'parts[1].parse()', replace: 'parts[0].parse()', explain: '"ferris" is not a u32, so parse returns Err(InvalidDigit) and unwrap panics. Real code would match on the Result or use ?.' },
        ],
      },
    ],
    remember: [
      '.len() = bytes; .chars().count() = chars',
      'No s[i]. Use chars(), bytes(), char_indices(), get()',
      'Take &str in, give String out',
      'a + &b moves a; format! borrows everything',
    ],
    mistake: {
      bad: r`fn greet(name: String) { println!("hi {name}"); }
greet("Ana");`,
      why: 'error[E0308]: expected String, found &str. And a String parameter forces every caller to allocate.',
      fix: r`fn greet(name: &str) { println!("hi {name}"); }
greet("Ana");
greet(&my_string);`,
    },
    quiz: {
      q: 'What does "🦀".len() return?',
      options: ['1', '2', '4', '0'],
      answer: 2,
      why: 'len() counts bytes, and this emoji takes 4 bytes in UTF-8. "🦀".chars().count() is 1.',
    },
  },

  'drop-raii': {
    after: 'strings-deep',
    title: 'Drop, RAII & moving out',
    tag: 'Drop, scope guards, mem::take, replace, swap',
    official: B + 'ch15-03-drop.html',
    intro: 'When an owner goes out of scope, Rust runs its clean-up code automatically. This idea, called RAII (“resource acquisition is initialisation”), is why you never close files or unlock mutexes by hand in Rust. This lesson shows exactly when drops happen and how to move values out of places you only borrow.',
    points: [
      'impl Drop for T { fn drop(&mut self) { … } } runs when a T is destroyed.',
      'Local variables drop in reverse order of creation. Struct fields drop in the order they are declared.',
      'Call drop(x) (std::mem::drop) to destroy something early. You may not call x.drop() yourself.',
      'let _ = value; drops the value straight away. let _guard = value; keeps it until the end of scope.',
      'You can’t move a field out of a &mut. Swap something in its place: mem::take, mem::replace, Option::take.',
      'A type can be Copy or have Drop, never both.',
    ],
    deep: [
      {
        h: 'RAII: clean-up tied to scope',
        text: [
          'Files, sockets, mutex locks, database transactions and temporary directories all need “undo” work. In Rust the value that represents the resource does the undo work in its `Drop`. Because the compiler knows exactly where every owner dies, clean-up can’t be forgotten, can’t run twice, and still happens if you return early or hit `?`.',
          'A “guard” is a small value whose whole job is to do something on drop. `MutexGuard` unlocks, `File` closes, and you can write your own, like this timer.',
        ],
        code: r`use std::time::Instant;

struct Timer {
    label: &'static str,
    start: Instant,
}

impl Timer {
    fn new(label: &'static str) -> Self {
        println!("start {label}");
        Timer { label, start: Instant::now() }
    }
}

impl Drop for Timer {
    fn drop(&mut self) {
        let ok = self.start.elapsed().as_secs() < 5;
        println!("end {} (fast? {ok})", self.label);
    }
}

fn work(fail: bool) -> Result<u32, String> {
    let _t = Timer::new(if fail { "failing job" } else { "good job" });
    if fail {
        return Err("gave up".into()); // _t still drops here
    }
    Ok(42)
}

fn main() {
    println!("{:?}", work(false));
    println!("{:?}", work(true));
}`,
      },
      {
        h: 'Moving out of something you only borrow',
        text: [
          'With `&mut self` you may change a field, but you may not take it away, because the struct would be left with a hole. The trick is to leave something valid behind. `mem::take` leaves the type’s `Default` (an empty Vec, an empty String, None). `mem::replace` leaves whatever you pass in. `Option::take` is `mem::take` for Options, and `mem::swap` exchanges two values.',
        ],
        code: r`use std::mem;

struct Buffer {
    lines: Vec<String>,
    title: String,
}

impl Buffer {
    fn flush(&mut self) -> Vec<String> {
        mem::take(&mut self.lines)          // leaves an empty Vec behind
    }
    fn rename(&mut self, new: &str) -> String {
        mem::replace(&mut self.title, new.to_string()) // returns the old one
    }
}

fn main() {
    let mut b = Buffer { lines: vec!["a".into(), "b".into()], title: "draft".into() };
    let out = b.flush();
    let old = b.rename("final");
    println!("flushed {:?}, left {:?}", out, b.lines);
    println!("old title {old}, new title {}", b.title);
}`,
      },
      {
        h: 'Drop during panics and process exit',
        text: [
          'When a thread panics, Rust “unwinds” the stack and still runs every `Drop` on the way out, so locks are released and files flushed. Two exceptions: `std::process::exit()` ends the process immediately without running drops, and a panic inside a `drop` while already panicking aborts the program.',
          '`std::mem::forget(x)` deliberately skips the destructor. It is safe (leaking memory is not undefined behaviour) but rarely what you want. `ManuallyDrop<T>` is the controlled version used inside data structures.',
        ],
      },
    ],
    examples: [
      {
        title: 'Watching drops happen',
        note: 'Predict the order of the “drop” lines before you press Run. Then check: locals go in reverse, fields go top to bottom.',
        code: r`struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

struct Pair {
    first: Noisy,
    second: Noisy,
}

fn main() {
    let _a = Noisy("a");
    let _b = Noisy("b");
    {
        let _inner = Noisy("inner");
        println!("leaving block");
    }
    let _pair = Pair { first: Noisy("pair.first"), second: Noisy("pair.second") };
    let _ = Noisy("underscore");
    let c = Noisy("c");
    drop(c);
    println!("end of main");
}`,
        experiments: [
          { label: 'Call .drop() yourself', find: 'drop(c);', replace: 'c.drop();', explain: 'Calling the destructor directly is forbidden (E0040), because Rust would then run it a second time at the end of scope. Use the free function drop(c), which takes ownership.' },
          { label: 'Use c after dropping it', find: 'println!("end of main");', replace: 'println!("end of main, c = {}", c.0);', explain: 'drop(c) moved c into the drop function. Like any move, the old name can’t be used afterwards.' },
        ],
      },
      {
        title: 'mem::replace, mem::take and Option::take',
        note: 'publish() only has &mut self, yet it needs to move the text from one enum variant into another. mem::replace swaps a cheap placeholder in, so the old value can be taken out by value.',
        code: r`use std::mem;

#[derive(Debug)]
enum State {
    Draft { text: String },
    Published { text: String, views: u32 },
}

struct Post {
    state: State,
    history: Vec<String>,
}

impl Post {
    fn publish(&mut self) {
        let old = mem::replace(&mut self.state, State::Draft { text: String::new() });
        self.state = match old {
            State::Draft { text } => State::Published { text, views: 0 },
            other => other,
        };
    }
    fn archive_history(&mut self) -> Vec<String> {
        mem::take(&mut self.history)
    }
}

fn main() {
    let mut post = Post {
        state: State::Draft { text: "Hello".into() },
        history: vec!["created".into(), "edited".into()],
    };
    post.publish();
    println!("{:?}", post.state);
    let old = post.archive_history();
    println!("archived {:?}, left {:?}", old, post.history);

    let mut slot: Option<String> = Some("token".into());
    let taken = slot.take();
    println!("taken {:?}, slot now {:?}", taken, slot);

    let (mut x, mut y) = (1, 2);
    mem::swap(&mut x, &mut y);
    println!("x={x} y={y}");
}`,
        experiments: [
          { label: 'Move the state out directly', find: 'let old = mem::replace(&mut self.state, State::Draft { text: String::new() });', replace: 'let old = self.state;', explain: 'E0507: you can’t move out of self.state because self is only borrowed. The Post would be left with no state at all.' },
          { label: 'take() on an immutable Option', find: 'let mut slot', replace: 'let slot', explain: 'take() changes the Option (it leaves None behind), so it needs a mutable binding.' },
        ],
      },
    ],
    remember: [
      'Locals drop in reverse order; fields in declaration order',
      'drop(x) early, never x.drop()',
      'let _ = x drops now; let _x = x drops at end of scope',
      'Need to move out of &mut? mem::take / mem::replace / Option::take',
    ],
    mistake: {
      bad: r`let _ = lock.lock().unwrap();
// ... code that thinks it holds the lock`,
      why: 'let _ = … drops the MutexGuard immediately, so the lock is released on the very same line.',
      fix: r`let _guard = lock.lock().unwrap();
// lock is held until _guard goes out of scope`,
    },
    quiz: {
      q: 'Two locals are created: first a, then b. In what order are they dropped at the end of the scope?',
      options: ['a then b', 'b then a', 'In parallel', 'Only when the program exits'],
      answer: 1,
      why: 'Locals are dropped in reverse order of declaration, so b (which might depend on a) goes first.',
    },
  },

  'more-collections': {
    after: 'collections',
    title: 'More collections & the entry API',
    tag: 'HashSet, BTreeMap, VecDeque, BinaryHeap, entry',
    official: 'https://doc.rust-lang.org/std/collections/index.html',
    intro: 'Vec and HashMap cover most needs, but std has a collection for every common shape of data: queues, sorted maps, sets and priority queues. Choosing the right one turns a tangle of loops into a single method call.',
    points: [
      'VecDeque: a ring buffer with fast push and pop at both ends. Use it as a queue.',
      'BTreeMap / BTreeSet: keys kept sorted, so iteration is ordered and range queries work.',
      'HashSet / BTreeSet: no duplicates; union, intersection and difference built in.',
      'BinaryHeap: always pops the biggest item first. Wrap items in Reverse for smallest first.',
      'map.entry(key) gets or creates a slot in one lookup: or_insert, or_default, and_modify.',
      'Hash keys need Eq + Hash; BTree keys need Ord. derive them on your own key types.',
    ],
    deep: [
      {
        h: 'Choosing a collection',
        text: [
          'Ask two questions: do I look things up by position or by key, and do I need an order? Then pick from this table. When in doubt, start with Vec: it is the fastest for small sizes because everything sits next to each other in memory.',
        ],
        lang: 'text',
        code: r`Need                                   Use
---------------------------------------------------------------
A list, push at the end, index by i    Vec<T>
A queue / sliding window (both ends)   VecDeque<T>
Look up by key, order doesn't matter   HashMap<K, V>
Look up by key, keep keys sorted       BTreeMap<K, V>
"Have I seen this?" / unique items     HashSet<T> / BTreeSet<T>
Always take the most urgent next       BinaryHeap<T>
Lots of inserts in the middle          usually still Vec (measure!)`,
      },
      {
        h: 'The entry API, step by step',
        text: [
          'Without entry you’d write “if the key exists, update it, else insert it”, which looks the key up twice and fights the borrow checker. `entry(key)` does a single lookup and gives you a slot. `or_insert(v)` fills an empty slot and returns `&mut V` either way, so you can update through it at once.',
        ],
        code: r`use std::collections::HashMap;

fn main() {
    let text = "the cat and the hat and the bat";
    let mut counts: HashMap<&str, u32> = HashMap::new();
    for w in text.split(' ') {
        *counts.entry(w).or_insert(0) += 1;
    }

    let mut scores: HashMap<&str, Vec<u32>> = HashMap::new();
    scores.entry("ana").or_default().push(90);
    scores.entry("ana").or_default().push(75);
    scores.entry("bo").or_insert_with(Vec::new).push(60);

    let mut stock = HashMap::from([("apple", 3)]);
    stock.entry("apple").and_modify(|n| *n -= 1).or_insert(10);
    stock.entry("pear").and_modify(|n| *n -= 1).or_insert(10);

    let mut sorted: Vec<_> = counts.into_iter().collect();
    sorted.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    println!("{:?}", sorted);
    println!("ana: {:?}, bo: {:?}", scores["ana"], scores["bo"]);
    println!("apple {} pear {}", stock["apple"], stock["pear"]);
}`,
      },
      {
        h: 'Your own types as keys',
        text: [
          'Any type can be a key if it can be compared and hashed consistently. Derive `PartialEq, Eq, Hash` for HashMap/HashSet, and `PartialOrd, Ord` for BTreeMap/BTreeSet. Derived Ord compares fields top to bottom, so put the most important field first.',
        ],
        code: r`use std::collections::{BTreeSet, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
struct Pos { row: i32, col: i32 }

fn main() {
    let mut board: HashMap<Pos, char> = HashMap::new();
    board.insert(Pos { row: 0, col: 0 }, 'X');
    board.insert(Pos { row: 1, col: 1 }, 'O');
    println!("{:?}", board.get(&Pos { row: 1, col: 1 }));

    let visited: BTreeSet<Pos> = [Pos { row: 2, col: 0 }, Pos { row: 0, col: 5 }, Pos { row: 0, col: 1 }].into();
    println!("{:?}", visited.iter().map(|p| (p.row, p.col)).collect::<Vec<_>>());
}`,
      },
    ],
    examples: [
      {
        title: 'A queue and a priority queue',
        note: 'VecDeque pops in arrival order. BinaryHeap pops the largest first, and tuples compare their first item first, so the priority number decides.',
        code: r`use std::cmp::Reverse;
use std::collections::{BinaryHeap, VecDeque};

fn main() {
    let mut queue: VecDeque<&str> = VecDeque::new();
    queue.push_back("wash");
    queue.push_back("dry");
    queue.push_front("sort");
    while let Some(job) = queue.pop_front() {
        print!("{job} ");
    }
    println!();

    let mut tasks = BinaryHeap::new();
    tasks.push((2, "write docs"));
    tasks.push((9, "fix outage"));
    tasks.push((5, "review PR"));
    println!("peek: {:?}", tasks.peek());
    while let Some((prio, name)) = tasks.pop() {
        println!("[{prio}] {name}");
    }

    let mut times = BinaryHeap::new();
    for t in [30, 5, 12] {
        times.push(Reverse(t));
    }
    let Reverse(fastest) = times.pop().unwrap();
    println!("fastest: {fastest}");
}`,
        experiments: [
          { label: 'Drop the Reverse wrapper', find: 'times.push(Reverse(t));', replace: 'times.push(t);', explain: 'Now the heap holds plain integers, but the let Reverse(fastest) pattern still expects Reverse values, so the types don’t match.' },
          { label: 'Pop from an empty heap', find: 'let Reverse(fastest) = times.pop().unwrap();', replace: 'times.clear();\n    let Reverse(fastest) = times.pop().unwrap();', explain: 'pop() returns None on an empty heap, and unwrap() on None panics. while let or if let handle the empty case gracefully.' },
        ],
      },
      {
        title: 'Sorted totals, groups and sets',
        note: 'BTreeMap prints in key order every time, and range() pulls out a slice of keys. HashSet operations return iterators, so sort before printing to get a stable order.',
        code: r`use std::collections::{BTreeMap, HashMap, HashSet};

fn main() {
    let sales = [("apple", 3), ("pear", 1), ("apple", 2), ("fig", 4), ("pear", 5)];

    let mut totals: BTreeMap<&str, u32> = BTreeMap::new();
    for (fruit, n) in sales {
        *totals.entry(fruit).or_insert(0) += n;
    }
    println!("{:?}", totals);
    println!("first: {:?}", totals.first_key_value());
    let mid: Vec<_> = totals.range("b".."g").collect();
    println!("b..g: {:?}", mid);

    let mut by_len: HashMap<usize, Vec<&str>> = HashMap::new();
    for word in ["hi", "rust", "go", "zig", "crab"] {
        by_len.entry(word.len()).or_default().push(word);
    }
    let mut keys: Vec<_> = by_len.keys().copied().collect();
    keys.sort();
    for k in keys {
        println!("{k}: {:?}", by_len[&k]);
    }

    let team_a: HashSet<&str> = ["ana", "bo", "cy"].into();
    let team_b: HashSet<&str> = ["bo", "cy", "di"].into();
    let mut both: Vec<_> = team_a.intersection(&team_b).collect();
    both.sort();
    let mut only_a: Vec<_> = team_a.difference(&team_b).collect();
    only_a.sort();
    println!("in both: {:?}, only in a: {:?}", both, only_a);
}`,
        experiments: [
          { label: 'Skip the * on the counter', find: '*totals.entry(fruit).or_insert(0) += n;', replace: 'totals.entry(fruit).or_insert(0) += n;', explain: 'or_insert returns &mut u32, a reference. You have to dereference it with * to change the number it points to.' },
          { label: 'Index a key that isn’t there', find: 'by_len[&k]', replace: 'by_len[&(k + 10)]', explain: 'map[&key] panics when the key is missing. Use map.get(&key), which returns an Option.' },
        ],
      },
    ],
    remember: [
      'Queue → VecDeque, sorted → BTreeMap, unique → HashSet, most urgent → BinaryHeap',
      '*map.entry(k).or_insert(0) += 1 is the counting idiom',
      'HashMap order is random; BTreeMap order is sorted',
      'Reverse(x) turns the max-heap into a min-heap',
    ],
    mistake: {
      bad: r`if map.contains_key(&k) {
    *map.get_mut(&k).unwrap() += 1;
} else {
    map.insert(k, 1);
}`,
      why: 'Works, but looks the key up twice or three times and is noisy. The entry API does it in one lookup.',
      fix: r`*map.entry(k).or_insert(0) += 1;`,
    },
    quiz: {
      q: 'You need to iterate over keys in sorted order. Which map do you pick?',
      options: ['HashMap', 'BTreeMap', 'VecDeque', 'BinaryHeap'],
      answer: 1,
      why: 'BTreeMap keeps its keys sorted at all times. HashMap iteration order is unspecified and changes between runs.',
    },
  },

  'error-design': {
    after: 'option-result',
    title: 'Designing error types',
    tag: 'Error trait, From, source, thiserror, anyhow',
    official: 'https://doc.rust-lang.org/std/error/trait.Error.html',
    intro: 'Returning Result<T, String> works for a while, but callers can’t tell one failure from another and the original cause is lost. Real Rust code models errors as types: an enum of everything that can go wrong, with From conversions so ? stays effortless.',
    points: [
      'Libraries: define an enum of failure cases. Callers can match on it and decide what to do.',
      'Implement Display (the message for humans) and std::error::Error (so it works with ? and Box<dyn Error>).',
      'impl From<OtherError> for MyError lets ? convert automatically.',
      'source() returns the underlying cause, building a chain you can print.',
      'Applications: Box<dyn Error> or the anyhow crate. Libraries: your own enum, often with thiserror.',
      'Keep the original error inside yours instead of turning it into a string too early.',
    ],
    deep: [
      {
        h: 'What a good error type needs',
        text: [
          'Three things. Debug, for developers (derive it). Display, a short lowercase message without trailing punctuation, like “missing key port”. And `impl std::error::Error`, which is mostly empty but unlocks `?` into `Box<dyn Error>` and lets others treat your error generically.',
          'Make each variant carry the data needed to understand it: which key, which value, which file. The person reading the error at 3am will thank you.',
        ],
      },
      {
        h: 'thiserror: the same thing with less typing',
        text: [
          'The thiserror crate writes the Display, Error and From impls for you from attributes. It generates exactly the code you would write by hand, so it adds nothing to your public API. Add it with `cargo add thiserror`.',
        ],
        run: false,
        code: r`use thiserror::Error;

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("missing key {0}")]
    Missing(String),

    #[error("{key} is not a number")]
    BadNumber {
        key: String,
        #[source]
        source: std::num::ParseIntError,
    },

    #[error("could not read config file")]
    Io(#[from] std::io::Error),   // also generates From<io::Error>
}`,
      },
      {
        h: 'anyhow for applications',
        text: [
          'In a binary you usually don’t match on errors, you report them. `anyhow::Result<T>` accepts any error type through `?`, and `.context("…")` wraps it with a human explanation while keeping the cause. Printing with `{:#}` shows the whole chain on one line.',
        ],
        run: false,
        code: r`use anyhow::{bail, Context, Result};

fn load_port(path: &str) -> Result<u16> {
    let text = std::fs::read_to_string(path)
        .with_context(|| format!("reading {path}"))?;
    let port: u16 = text.trim().parse().context("port must be a number")?;
    if port < 1024 {
        bail!("port {port} needs root, pick one above 1023");
    }
    Ok(port)
}

fn main() -> Result<()> {
    let port = load_port("port.txt")?;   // Error: reading port.txt: No such file...
    println!("listening on {port}");
    Ok(())
}`,
      },
      {
        h: 'Adding context without any crate',
        text: [
          'Here is the core of what anyhow’s `.context()` does, built by hand: a wrapper error that stores a message plus the original error, and returns it from `source()`. Walking `source()` in a loop prints the full chain from outer to inner.',
        ],
        code: r`use std::error::Error;
use std::fmt;

#[derive(Debug)]
struct Context {
    msg: String,
    cause: Box<dyn Error>,
}

impl fmt::Display for Context {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{}", self.msg)
    }
}

impl Error for Context {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        Some(self.cause.as_ref())
    }
}

fn parse_age(s: &str) -> Result<u8, Context> {
    s.parse::<u8>().map_err(|e| Context { msg: format!("bad age {s:?}"), cause: Box::new(e) })
}

fn main() {
    let err = parse_age("300").unwrap_err();
    let mut current: Option<&dyn Error> = Some(&err);
    let mut depth = 0;
    while let Some(e) = current {
        println!("{:indent$}{e}", "", indent = depth * 2);
        current = e.source();
        depth += 1;
    }
}`,
      },
    ],
    examples: [
      {
        title: 'A config reader with a real error enum',
        note: 'Each failure is its own variant with the details attached. main() prints the message and, when there is one, the underlying cause from source().',
        code: r`use std::error::Error;
use std::fmt;
use std::num::ParseIntError;

#[derive(Debug)]
enum ConfigError {
    Missing(String),
    BadNumber { key: String, source: ParseIntError },
    OutOfRange { key: String, value: i64 },
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            ConfigError::Missing(k) => write!(f, "missing key '{k}'"),
            ConfigError::BadNumber { key, .. } => write!(f, "'{key}' is not a number"),
            ConfigError::OutOfRange { key, value } => write!(f, "'{key}' = {value} is out of range"),
        }
    }
}

impl Error for ConfigError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            ConfigError::BadNumber { source, .. } => Some(source),
            _ => None,
        }
    }
}

fn get_port(text: &str) -> Result<u16, ConfigError> {
    let line = text
        .lines()
        .find(|l| l.starts_with("port="))
        .ok_or_else(|| ConfigError::Missing("port".into()))?;
    let raw = &line["port=".len()..];
    let value: i64 = raw.trim().parse::<i64>().map_err(|e| ConfigError::BadNumber { key: "port".into(), source: e })?;
    if !(1..=65535).contains(&value) {
        return Err(ConfigError::OutOfRange { key: "port".into(), value });
    }
    Ok(value as u16)
}

fn main() {
    for cfg in ["port=8080", "host=x", "port=eighty", "port=70000"] {
        match get_port(cfg) {
            Ok(p) => println!("ok: {p}"),
            Err(e) => {
                print!("error: {e}");
                if let Some(cause) = e.source() {
                    print!(" (caused by: {cause})");
                }
                println!();
            }
        }
    }
}`,
        experiments: [
          { label: 'Forget map_err before ?', find: '.parse::<i64>().map_err(|e| ConfigError::BadNumber { key: "port".into(), source: e })?', replace: '.parse::<i64>()?', explain: '? needs to turn a ParseIntError into a ConfigError, and there is no From impl for that. Either map_err by hand or add impl From<ParseIntError> for ConfigError.' },
          { label: 'Return a String as the error', find: 'return Err(ConfigError::OutOfRange { key: "port".into(), value });', replace: 'return Err(format!("{value} out of range"));', explain: 'The function promised Result<u16, ConfigError>. A String is a different type, which is exactly the point: the error type is part of the contract.' },
        ],
      },
      {
        title: 'From impls make ? convert for you',
        note: 'Inside sum_all, ? turns a ParseIntError into AppError::Parse thanks to From. Inside run, ? turns AppError into Box<dyn Error> because AppError implements Error.',
        code: r`use std::fmt;
use std::num::ParseIntError;

#[derive(Debug)]
enum AppError {
    Parse(ParseIntError),
    Negative(i64),
}

impl From<ParseIntError> for AppError {
    fn from(e: ParseIntError) -> Self {
        AppError::Parse(e)
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::Parse(e) => write!(f, "parse error: {e}"),
            AppError::Negative(n) => write!(f, "{n} is negative"),
        }
    }
}

impl std::error::Error for AppError {}

fn sum_all(items: &[&str]) -> Result<i64, AppError> {
    let mut total = 0;
    for s in items {
        let n = s.parse::<i64>()?; // ParseIntError -> AppError via From
        if n < 0 {
            return Err(AppError::Negative(n));
        }
        total += n;
    }
    Ok(total)
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    println!("total = {}", sum_all(&["4", "5", "6"])?);
    match sum_all(&["4", "-2"]) {
        Err(AppError::Negative(n)) => println!("skipping negative {n}"),
        other => println!("{:?}", other),
    }
    println!("total = {}", sum_all(&["4", "x"])?);
    println!("never printed");
    Ok(())
}

fn main() {
    if let Err(e) = run() {
        println!("run failed: {e}");
    }
}`,
        experiments: [
          { label: 'Delete the From impl', find: 'impl From<ParseIntError> for AppError {\n    fn from(e: ParseIntError) -> Self {\n        AppError::Parse(e)\n    }\n}\n', replace: '', explain: 'Without From, ? has no way to turn ParseIntError into AppError. The compiler error even names the missing From impl.' },
          { label: 'Drop the Error impl', find: 'impl std::error::Error for AppError {}', replace: '', explain: 'Box<dyn Error> can only hold types that implement Error, so ? in run() can no longer convert AppError.' },
        ],
      },
    ],
    remember: [
      'Library: error enum + Display + Error (+ thiserror)',
      'Application: Box<dyn Error> or anyhow + context',
      'impl From<E> for MyError → ? converts automatically',
      'Keep the cause in source(); don’t stringify early',
    ],
    mistake: {
      bad: r`fn load(s: &str) -> Result<u16, String> {
    s.parse::<u16>().map_err(|e| e.to_string())
}`,
      why: 'Callers get a bare string: they can’t match on the kind of failure, and the original error and its source are gone.',
      fix: r`#[derive(Debug)]
enum LoadError { BadPort(std::num::ParseIntError) }
fn load(s: &str) -> Result<u16, LoadError> {
    s.parse::<u16>().map_err(LoadError::BadPort)
}`,
    },
    quiz: {
      q: 'What lets ? automatically turn a ParseIntError into your AppError?',
      options: ['impl Display for AppError', 'impl From<ParseIntError> for AppError', '#[derive(Debug)]', 'impl Into<AppError> for main'],
      answer: 1,
      why: '? calls From::from on the error. Implementing From<ParseIntError> for AppError is exactly what it looks for.',
    },
  },
};
