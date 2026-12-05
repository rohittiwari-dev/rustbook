// Extra depth for existing lessons: more "Explained" sections and more
// playground examples, appended after the ones from content-*.js / extras.js.
// Shape: { lessonId: { deep: [...], examples: [...] } }. Examples carry their
// own experiments; outputs come from scripts/gen.mjs like new-lessons.js.
const r = String.raw;

export const deeper = {
  'control-flow': {
    deep: [
      {
        h: 'Loops that return values, and labelled breaks',
        text: [
          '`loop` is an expression: `break value` hands a value back, which is perfect for “retry until it works”. Labels (`\'outer:`) let `break` and `continue` jump out of nested loops in one step. Even a plain block can be labelled and exited early with a value.',
        ],
        code: r`fn main() {
    let mut attempts = 0;
    let code = loop {
        attempts += 1;
        if attempts * 7 % 5 == 1 {
            break attempts * 100;
        }
    };
    println!("found code {code} after {attempts} attempts");

    'outer: for row in 0..5 {
        for col in 0..5 {
            if row * col == 6 {
                println!("first product 6 at ({row}, {col})");
                break 'outer;
            }
            if col > row {
                continue 'outer;
            }
        }
    }

    let size = 'check: {
        if code > 250 {
            break 'check "big";
        }
        "small"
    };
    println!("the code is {size}");
}`,
      },
    ],
    examples: [
      {
        title: 'match, while let and if as expressions',
        note: 'match checks arms top to bottom and must cover every possible value. Ranges, | alternatives and if guards make it far more powerful than a switch statement.',
        code: r`fn classify(n: i32) -> &'static str {
    match n {
        i32::MIN..=-1 => "negative",
        0 => "zero",
        1..=9 => "small",
        10 | 20 | 30 => "round",
        x if x % 2 == 0 => "big even",
        _ => "big odd",
    }
}

fn main() {
    for n in [-5, 0, 7, 20, 44, 51] {
        println!("{n:>3} is {}", classify(n));
    }

    let mut stack = vec![1, 2, 3];
    while let Some(top) = stack.pop() {
        print!("{top} ");
    }
    println!();

    let maybe: Option<i32> = "42".parse().ok();
    if let Some(n) = maybe {
        println!("parsed {n}");
    } else {
        println!("not a number");
    }

    let state = if stack.is_empty() { "empty" } else { "has items" };
    println!("stack is {state}");
}`,
        experiments: [
          { label: 'Remove the catch-all arm', find: '        _ => "big odd",\n', replace: '', explain: 'match must handle every i32. Without _, odd numbers above 9 (other than the round ones) have no arm, and the compiler lists them (E0004).' },
          { label: 'Return different types from if', find: 'let state = if stack.is_empty() { "empty" } else { "has items" };', replace: 'let state = if stack.is_empty() { "empty" } else { 0 };', explain: 'if is an expression, so both branches must produce the same type. A &str and an integer can’t share one variable.' },
        ],
      },
    ],
  },

  functions: {
    deep: [
      {
        h: 'Recursion, and when to loop instead',
        text: [
          'A function can call itself. Recursion is natural for things like factorials, greatest common divisors and trees. Rust does not guarantee tail-call optimisation, and the main thread’s stack is a few megabytes, so for input of unknown depth prefer a loop or an explicit stack (`Vec`).',
        ],
        code: r`fn factorial(n: u64) -> u64 {
    if n == 0 { 1 } else { n * factorial(n - 1) }
}

fn gcd(a: u64, b: u64) -> u64 {
    if b == 0 { a } else { gcd(b, a % b) }
}

fn sum_digits(mut n: u64) -> u64 {
    let mut s = 0;
    while n > 0 {
        s += n % 10;
        n /= 10;
    }
    s
}

fn main() {
    println!("10! = {}", factorial(10));
    println!("gcd(84, 36) = {}", gcd(84, 36));
    println!("digits of 9875 add up to {}", sum_digits(9875));
}`,
      },
      {
        h: 'Functions are values too',
        text: [
          'A function’s name can be passed around like any other value. Its type is a function pointer, written `fn(i32) -> i32`. You can store them in arrays, pass them to `map`, and even pass methods like `ToString::to_string` by name.',
        ],
        code: r`fn double(x: i32) -> i32 { x * 2 }
fn square(x: i32) -> i32 { x * x }

fn apply_all(fs: &[(&str, fn(i32) -> i32)], x: i32) {
    for (name, f) in fs {
        println!("{name}({x}) = {}", f(x));
    }
}

fn main() {
    apply_all(&[("double", double), ("square", square), ("negate", |x| -x)], 7);
    let squares: Vec<i32> = [1, 2, 3].iter().copied().map(square).collect();
    let words: Vec<String> = ["a", "b"].iter().map(ToString::to_string).collect();
    println!("{:?} {:?}", squares, words);
}`,
      },
    ],
    examples: [
      {
        title: 'Early returns and the ? shortcut',
        note: 'validate_username returns as soon as something is wrong, so the happy path stays at the left margin. In signup, ? does the same thing in one character: on Err it returns that error to the caller.',
        code: r`fn validate_username(name: &str) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("username is empty".to_string());
    }
    if name.len() > 12 {
        return Err(format!("'{name}' is longer than 12 characters"));
    }
    if let Some(bad) = name.chars().find(|c| !c.is_ascii_alphanumeric() && *c != '_') {
        return Err(format!("'{bad}' is not allowed"));
    }
    Ok(name.to_lowercase())
}

fn signup(raw: &str) -> Result<String, String> {
    let user = validate_username(raw)?; // leave early on error
    Ok(format!("welcome, {user}!"))
}

fn main() {
    for raw in ["  Ferris_99 ", "", "a-very-long-name-indeed", "crab!"] {
        match signup(raw) {
            Ok(msg) => println!("{msg}"),
            Err(e) => println!("rejected: {e}"),
        }
    }
}`,
        experiments: [
          { label: 'Add a semicolon to the last line', find: '    Ok(name.to_lowercase())\n', replace: '    Ok(name.to_lowercase());\n', explain: 'With a semicolon the last line becomes a statement, so the function falls off the end returning (), not a Result. The compiler even suggests removing the semicolon.' },
          { label: 'Use ? inside main', find: '        match signup(raw) {\n            Ok(msg) => println!("{msg}"),\n            Err(e) => println!("rejected: {e}"),\n        }', replace: '        println!("{}", signup(raw)?);', explain: '? can only be used in a function that returns Result or Option. This main returns (), so there is nowhere to send the error. main can return Result<(), E> if you want.' },
        ],
      },
    ],
  },

  borrowing: {
    deep: [
      {
        h: 'Borrows end at their last use',
        text: [
          'A reference doesn’t live until the closing brace; it lives until the last line that uses it (this is called non-lexical lifetimes). So you can read through a reference, and mutate the original right afterwards, as long as the reference is never used again. Even `v.push(v.len())` works, because `v.len()` is evaluated before the mutable borrow for `push` becomes active.',
        ],
        code: r`fn main() {
    let mut scores = vec![10, 20, 30];
    let first = &scores[0];        // shared borrow starts
    println!("first = {first}");   // ...and ends here, its last use
    scores.push(40);               // so changing scores is fine now

    let total: i32 = scores.iter().sum();
    scores.push(total);

    scores.push(scores.len() as i32); // len() runs before push borrows mutably
    println!("{:?}", scores);
}`,
      },
      {
        h: 'Reborrowing: lending a &mut without giving it away',
        text: [
          '`&mut T` isn’t Copy, yet you can pass the same `&mut` to several functions in a row. Rust quietly creates a shorter “reborrow” (`&mut *v`) for each call, and your original reference becomes usable again when the call returns.',
        ],
        code: r`fn add_one(v: &mut Vec<i32>) {
    v.push(1);
}

fn add_two(v: &mut Vec<i32>) {
    add_one(v); // implicit reborrow
    add_one(v); // v is still usable
}

fn main() {
    let mut v = Vec::new();
    let r = &mut v;
    add_two(r);
    add_one(&mut *r); // the same reborrow, written out
    r.push(9);
    println!("{:?}", v);
}`,
      },
    ],
    examples: [
      {
        title: 'Fixing the classic borrow errors',
        note: 'Three real-world fixes: borrow two different fields at once, copy what you need out of a borrow before mutating, and remember an index instead of holding a reference across a push.',
        code: r`#[derive(Debug)]
struct Inventory {
    items: Vec<String>,
    log: Vec<String>,
}

impl Inventory {
    fn add(&mut self, item: &str) {
        self.items.push(item.to_string());
        self.log.push(format!("added {item}"));
    }

    // Borrowing two different fields at the same time is allowed.
    fn log_all(&mut self) {
        for item in &self.items {
            self.log.push(format!("have {item}"));
        }
    }
}

fn longest_name(items: &[String]) -> Option<&String> {
    items.iter().max_by_key(|s| s.len())
}

fn main() {
    let mut inv = Inventory { items: vec![], log: vec![] };
    inv.add("rope");
    inv.add("lantern");
    inv.log_all();

    let longest = longest_name(&inv.items).cloned(); // own it, end the borrow
    inv.add("map");
    println!("longest before map: {:?}", longest);

    let idx = inv.items.len() - 1;                    // an index, not a reference
    inv.items.push("compass".into());
    println!("item at idx: {}", inv.items[idx]);
    println!("{} log lines, last: {:?}", inv.log.len(), inv.log.last());
}`,
        experiments: [
          { label: 'Keep the borrow instead of cloning', find: 'let longest = longest_name(&inv.items).cloned(); // own it, end the borrow', replace: 'let longest = longest_name(&inv.items);', explain: 'longest now points into inv.items, and it is printed after inv.add("map"), which needs &mut inv. One reader plus one writer at once: E0502.' },
          { label: 'Call a &mut self method while iterating', find: 'self.log.push(format!("have {item}"));', replace: 'self.add(item);', explain: 'self.add borrows all of self mutably, including items, which the for loop is still reading. Borrowing a single field (self.log) is fine; borrowing the whole struct is not.' },
        ],
      },
    ],
  },

  slices: {
    deep: [
      {
        h: 'Slice patterns',
        text: [
          'You can match on the shape of a slice: empty, one item, first and last with anything in between. `..` skips any number of items, and `rest @ ..` captures them as a sub-slice. It’s a neat replacement for checking lengths and indexing by hand.',
        ],
        code: r`fn describe(xs: &[i32]) -> String {
    match xs {
        [] => "empty".to_string(),
        [one] => format!("just {one}"),
        [first, second] => format!("a pair: {first} and {second}"),
        [first, .., last] => format!("{} items from {first} to {last}", xs.len()),
    }
}

fn main() {
    let inputs: [&[i32]; 4] = [&[], &[7], &[1, 2], &[3, 1, 4, 1, 5]];
    for xs in inputs {
        println!("{}", describe(xs));
    }
    let path = ["home", "ferris", "notes.txt"];
    if let [root, .., file] = path {
        println!("root {root}, file {file}");
    }
    let [head, rest @ ..] = [1, 2, 3, 4];
    println!("head {head}, rest {:?}", rest);
}`,
      },
    ],
    examples: [
      {
        title: 'The slice toolbox',
        note: 'Every method here works on arrays, Vecs and sub-slices alike, because they are all defined on [T]. binary_search needs sorted data and returns Err(position) where the item would go.',
        code: r`fn main() {
    let mut v = vec![5, 3, 9, 1, 7, 3];
    println!("contains 9? {}  position of 7: {:?}", v.contains(&9), v.iter().position(|&x| x == 7));

    let (left, right) = v.split_at(2);
    println!("split_at(2): {:?} {:?}", left, right);

    v.sort();
    println!("sorted {:?}", v);
    println!("binary_search(7) = {:?}, (4) = {:?}", v.binary_search(&7), v.binary_search(&4));

    v.dedup();
    v.reverse();
    println!("dedup + reverse: {:?}", v);
    println!("first {:?} last {:?} max {:?}", v.first(), v.last(), v.iter().max());
    println!("starts with [9, 7]? {}", v.starts_with(&[9, 7]));

    let gaps: Vec<i32> = v.windows(2).map(|w| w[0] - w[1]).collect();
    println!("gaps {:?}", gaps);

    v.rotate_left(1);
    v.swap(0, 1);
    println!("{:?} | concat {:?}", v, [[1, 2], [3, 4]].concat());
}`,
        experiments: [
          { label: 'Split past the end', find: 'v.split_at(2)', replace: 'v.split_at(10)', explain: 'split_at panics if the index is greater than the length. Use split_at_checked (or check v.len()) when the index comes from input.' },
          { label: 'Sort while a slice is borrowed', find: '    v.sort();\n', replace: '    v.sort();\n    println!("{:?}", left);\n', explain: 'left still borrows v, and sorting needs &mut v. Using left after the sort keeps the shared borrow alive across the mutation: E0502.' },
        ],
      },
    ],
  },

  structs: {
    deep: [
      {
        h: 'Display and Debug for your own types',
        text: [
          '`#[derive(Debug)]` is great for developers, but users want a nice format. Implement `fmt::Display` once and you get `{}` in every macro plus a free `to_string()`. You can also hand-write `Debug` with helpers like `debug_struct` to hide or rename fields.',
          'Width and alignment like `{:>10}` are only honoured if your impl uses `f.pad(…)`; the simple trick is to format `x.to_string()` instead.',
        ],
        code: r`use std::fmt;

struct Rgb(u8, u8, u8);

impl fmt::Display for Rgb {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "#{:02x}{:02x}{:02x}", self.0, self.1, self.2)
    }
}

impl fmt::Debug for Rgb {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        f.debug_struct("Rgb").field("r", &self.0).field("g", &self.1).field("b", &self.2).finish()
    }
}

fn main() {
    let orange = Rgb(255, 128, 0);
    println!("{orange}");
    println!("{orange:?}");
    println!("[{:>10}]", orange.to_string());
}`,
      },
      {
        h: 'Associated consts, constructors and Self',
        text: [
          'Inside an impl, `Self` means “the type this impl is for”, which saves typing and survives renames. Associated consts hang named values on the type, and associated functions (no `self`) act as constructors. A constructor returning `Option` or `Result` is the usual way to reject bad input.',
        ],
        code: r`struct Temperature {
    celsius: f64,
}

impl Temperature {
    const FREEZING: Temperature = Temperature { celsius: 0.0 };
    const ABSOLUTE_ZERO: f64 = -273.15;

    fn from_fahrenheit(f: f64) -> Self {
        Self { celsius: (f - 32.0) * 5.0 / 9.0 }
    }
    fn try_new(celsius: f64) -> Option<Self> {
        if celsius < Self::ABSOLUTE_ZERO { None } else { Some(Self { celsius }) }
    }
    fn is_freezing(&self) -> bool {
        self.celsius <= Self::FREEZING.celsius
    }
}

fn main() {
    let boiling = Temperature::from_fahrenheit(212.0);
    println!("{:.1}°C, freezing? {}", boiling.celsius, boiling.is_freezing());
    println!("{}", Temperature::FREEZING.is_freezing());
    println!("{:?}", Temperature::try_new(-300.0).map(|t| t.celsius));
}`,
      },
    ],
    examples: [
      {
        title: 'A validated item with chained methods',
        note: 'new() validates and returns a Result. restock returns &mut Self so calls can be chained. Display gives a human-friendly format for {}.',
        code: r`use std::fmt;

#[derive(Debug, Clone, PartialEq)]
struct Item {
    name: String,
    price_cents: u32,
    qty: u32,
}

impl Item {
    fn new(name: &str, price_cents: u32) -> Result<Self, String> {
        if name.trim().is_empty() {
            return Err("name can't be empty".into());
        }
        Ok(Item { name: name.trim().to_string(), price_cents, qty: 0 })
    }
    fn restock(&mut self, n: u32) -> &mut Self {
        self.qty += n;
        self
    }
    fn sell(&mut self, n: u32) -> Result<u32, String> {
        if n > self.qty {
            return Err(format!("only {} {} left", self.qty, self.name));
        }
        self.qty -= n;
        Ok(n * self.price_cents)
    }
    fn value(&self) -> u32 {
        self.qty * self.price_cents
    }
}

impl fmt::Display for Item {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{} x{} @ {}.{:02} each", self.name, self.qty, self.price_cents / 100, self.price_cents % 100)
    }
}

fn main() {
    let mut pen = Item::new(" pen ", 150).unwrap();
    pen.restock(10).restock(5);
    println!("{pen}");
    println!("sold for {:?}", pen.sell(4));
    println!("sell 20: {:?}", pen.sell(20));
    println!("{pen} (stock value {} cents)", pen.value());
    println!("{:?}", Item::new("   ", 99));
}`,
        experiments: [
          { label: 'Make the item immutable', find: 'let mut pen', replace: 'let pen', explain: 'restock and sell take &mut self, so they need a mutable binding. The error points at the first call and suggests adding mut.' },
          { label: 'Have restock take self by value', find: 'fn restock(&mut self, n: u32) -> &mut Self {', replace: 'fn restock(mut self, n: u32) -> Self {', explain: 'Now restock consumes the item and returns a new one. pen.restock(10).restock(5) moves pen away and throws the result out, so later uses of pen fail. Builders that consume self must be reassigned: let pen = pen.restock(10);' },
        ],
      },
    ],
  },

  enums: {
    deep: [
      {
        h: 'Explicit discriminants and converting from numbers',
        text: [
          'Fieldless enums can be given specific numbers, and `as` turns a variant into its number. Going the other way can fail, because not every number is a valid variant, so write a function that returns `Option` (or implement `TryFrom`). `#[repr(u16)]` fixes the size of the stored number.',
        ],
        code: r`#[derive(Debug, Clone, Copy, PartialEq)]
#[repr(u16)]
enum Status {
    Ok = 200,
    NotFound = 404,
    Teapot = 418,
}

impl TryFrom<u16> for Status {
    type Error = String;
    fn try_from(code: u16) -> Result<Self, String> {
        match code {
            200 => Ok(Status::Ok),
            404 => Ok(Status::NotFound),
            418 => Ok(Status::Teapot),
            other => Err(format!("unknown status {other}")),
        }
    }
}

fn main() {
    println!("{}", Status::Teapot as u16);
    println!("{:?}", Status::try_from(404));
    println!("{:?}", Status::try_from(500));
    println!("size: {} bytes", std::mem::size_of::<Status>());
}`,
      },
    ],
    examples: [
      {
        title: 'A traffic light state machine',
        note: 'Methods on an enum keep the rules in one place. Matching on a (state, event) tuple lists every transition explicitly, and the compiler checks that none is forgotten.',
        code: r`#[derive(Debug, Clone, Copy, PartialEq)]
enum Light { Red, Green, Yellow, FlashingRed }

impl Light {
    fn next(self) -> Light {
        match self {
            Light::Red => Light::Green,
            Light::Green => Light::Yellow,
            Light::Yellow => Light::Red,
            Light::FlashingRed => Light::FlashingRed,
        }
    }
    fn seconds(self) -> u32 {
        match self {
            Light::Red => 30,
            Light::Green => 25,
            Light::Yellow => 5,
            Light::FlashingRed => 0,
        }
    }
    fn can_go(self) -> bool {
        matches!(self, Light::Green | Light::Yellow)
    }
}

#[derive(Debug)]
enum Event { Tick, PowerFailure, Restore }

fn handle(light: Light, e: &Event) -> Light {
    match (light, e) {
        (_, Event::PowerFailure) => Light::FlashingRed,
        (Light::FlashingRed, Event::Restore) => Light::Red,
        (Light::FlashingRed, Event::Tick) => Light::FlashingRed,
        (l, Event::Tick) => l.next(),
        (l, Event::Restore) => l,
    }
}

fn main() {
    let events = [Event::Tick, Event::Tick, Event::PowerFailure, Event::Tick, Event::Restore, Event::Tick];
    let mut light = Light::Red;
    let mut elapsed = 0;
    for e in &events {
        elapsed += light.seconds();
        light = handle(light, e);
        println!("{:<12} -> {:?} (go? {})", format!("{e:?}"), light, light.can_go());
    }
    println!("time spent: {elapsed}s");
}`,
        experiments: [
          { label: 'Add a variant without handling it', find: 'enum Light { Red, Green, Yellow, FlashingRed }', replace: 'enum Light { Red, Green, Yellow, FlashingRed, Off }', explain: 'Every match on Light must now say what Off does. The compiler finds each one for you (E0004): this is why adding a variant to an enum is so safe in Rust.' },
          { label: 'Forget the Restore fallback', find: '        (l, Event::Restore) => l,\n', replace: '', explain: 'Restore is only handled for FlashingRed now. The compiler names a missing case, such as (Light::Red, &Event::Restore), instead of letting it crash at runtime.' },
        ],
      },
    ],
  },

  modules: {
    deep: [
      {
        h: 'Paths: crate::, self:: and super::',
        text: [
          '`crate::` starts from the root of your crate (an absolute path), `super::` goes to the parent module, and `self::` means the current module. Absolute paths survive moving the calling code around; relative paths survive moving a whole subtree together.',
        ],
        code: r`mod app {
    pub mod config {
        pub fn name() -> &'static str { "rustsketch" }
    }

    pub mod ui {
        use super::config;            // the parent's sibling module
        use crate::helpers::shout;    // absolute, from the crate root

        pub fn title() -> String {
            shout(config::name())
        }
        pub fn footer() -> String {
            format!("{} / {} letters", self::brand(), super::config::name().len())
        }
        fn brand() -> &'static str { "Sketch" }
    }
}

mod helpers {
    pub fn shout(s: &str) -> String { s.to_uppercase() }
}

fn main() {
    println!("{}", app::ui::title());
    println!("{}", app::ui::footer());
}`,
      },
      {
        h: 'Re-exports: shape your public API',
        text: [
          '`pub use` re-exports an item under a new path. Libraries use it to keep a deep internal folder structure while offering users short paths like `geometry::Circle`. A `prelude` module that re-exports the most common items is a popular convention: users write one `use crate::prelude::*;`.',
        ],
        code: r`mod geometry {
    mod shapes {
        pub mod circle {
            pub struct Circle { pub r: f64 }
            impl Circle {
                pub fn area(&self) -> f64 { std::f64::consts::PI * self.r * self.r }
            }
        }
        pub mod square {
            pub struct Square { pub side: f64 }
            impl Square {
                pub fn area(&self) -> f64 { self.side * self.side }
            }
        }
    }

    pub use shapes::circle::Circle;   // geometry::Circle
    pub use shapes::square::Square;   // geometry::Square

    pub mod prelude {
        pub use super::{Circle, Square};
    }
}

use geometry::prelude::*;

fn main() {
    println!("{:.2} {:.2}", Circle { r: 1.0 }.area(), Square { side: 2.0 }.area());
}`,
      },
    ],
    examples: [
      {
        title: 'Visibility in detail',
        note: 'pub on a struct does not make its fields public: each field opts in. pub(crate) is visible anywhere in this crate, and pub(super) only in the parent module.',
        code: r`mod shop {
    pub struct Order {
        pub id: u32,      // anyone can read and write it
        total_cents: u32, // only code inside shop can touch it
    }

    impl Order {
        pub fn new(id: u32) -> Self {
            Order { id, total_cents: 0 }
        }
        pub fn add(&mut self, cents: u32) {
            self.total_cents += cents;
            audit::record(self.id);
        }
        pub fn total(&self) -> u32 {
            self.total_cents
        }
    }

    pub(crate) fn tax_rate() -> u32 {
        18
    }

    mod audit {
        pub(super) fn record(id: u32) {
            println!("audit: order {id} changed");
        }
    }
}

fn main() {
    let mut o = shop::Order::new(7);
    o.add(500);
    o.id = 8;
    println!("order {} total {} tax {}%", o.id, o.total(), shop::tax_rate());
}`,
        experiments: [
          { label: 'Touch a private field', find: 'o.id = 8;', replace: 'o.total_cents = 0;', explain: 'total_cents has no pub, so only code inside mod shop may use it (E0616). That’s how a type protects its invariants: the total can only change through add().' },
          { label: 'Call the private audit module', find: '    o.add(500);\n', replace: '    o.add(500);\n    shop::audit::record(1);\n', explain: 'audit is a private module of shop, and record is pub(super), visible to shop only. main is outside both, so E0603.' },
        ],
      },
    ],
  },

  generics: {
    deep: [
      {
        h: 'impl blocks for specific types',
        text: [
          'Methods in `impl<T> Point<T>` exist for every T. You can also write `impl Point<f64>` with methods only for that one type, or `impl<T: Add + Copy> Point<T>` with methods for every T that meets the bound. Callers only see the methods their T qualifies for.',
        ],
        code: r`use std::ops::Add;

#[derive(Debug, Clone, Copy)]
struct Point<T> {
    x: T,
    y: T,
}

impl<T> Point<T> {
    fn new(x: T, y: T) -> Self { Point { x, y } }
    fn swap(self) -> Point<T> { Point { x: self.y, y: self.x } }
}

impl Point<f64> {
    fn dist(&self) -> f64 { (self.x * self.x + self.y * self.y).sqrt() }
}

impl<T: Add<Output = T> + Copy> Point<T> {
    fn sum(&self) -> T { self.x + self.y }
}

fn main() {
    let p = Point::new(3.0, 4.0);
    let q = Point::new(1, 2);
    println!("{:?} dist {} sum {}", p.swap(), p.dist(), p.sum());
    println!("{:?} sum {}", q.swap(), q.sum());
}`,
      },
    ],
    examples: [
      {
        title: 'A generic Stack<T> with bonus methods',
        note: 'push, pop and peek work for any T. render() only exists when T: Display, and max() only when T: PartialOrd + Copy, so each stack gets exactly the methods that make sense for it.',
        code: r`use std::fmt::Display;

#[derive(Debug, Default)]
struct Stack<T> {
    items: Vec<T>,
}

impl<T> Stack<T> {
    fn new() -> Self { Stack { items: Vec::new() } }
    fn push(&mut self, x: T) { self.items.push(x); }
    fn pop(&mut self) -> Option<T> { self.items.pop() }
    fn peek(&self) -> Option<&T> { self.items.last() }
    fn len(&self) -> usize { self.items.len() }
}

impl<T: Display> Stack<T> {
    fn render(&self) -> String {
        self.items.iter().map(|x| x.to_string()).collect::<Vec<_>>().join(" | ")
    }
}

impl<T: PartialOrd + Copy> Stack<T> {
    fn max(&self) -> Option<T> {
        self.items.iter().copied().fold(None, |best, x| match best {
            Some(b) if b >= x => Some(b),
            _ => Some(x),
        })
    }
}

fn main() {
    let mut nums = Stack::new();
    for n in [4, 9, 2] {
        nums.push(n);
    }
    println!("{} (max {:?}, top {:?})", nums.render(), nums.max(), nums.peek());
    nums.pop();
    println!("after pop: {} items", nums.len());

    let mut words: Stack<String> = Stack::new();
    words.push("hello".into());
    words.push("world".into());
    println!("{}", words.render());

    let mut pairs: Stack<(i32, i32)> = Stack::new();
    pairs.push((1, 2));
    println!("{:?}", pairs.peek());
}`,
        experiments: [
          { label: 'render() a stack of tuples', find: 'println!("{:?}", pairs.peek());', replace: 'println!("{}", pairs.render());', explain: 'Tuples don’t implement Display, so the render() impl doesn’t apply to Stack<(i32, i32)>. The error says the method exists but its trait bounds were not satisfied.' },
          { label: 'max() on a stack of Strings', find: 'println!("{}", words.render());', replace: 'println!("{:?}", words.max());', explain: 'String is PartialOrd but not Copy, so max() isn’t available. You could write a version that returns Option<&T> instead.' },
        ],
      },
    ],
  },

  patterns: {
    deep: [
      {
        h: 'matches!, filter_map and let-else',
        text: [
          '`matches!(value, pattern)` is a one-line boolean check, handy inside `filter` and `assert!`. `if let` inside `filter_map` pulls data out of one variant and skips the rest. `let … else` binds a pattern or bails out, which keeps the following code flat.',
        ],
        code: r`#[derive(Debug)]
enum Token { Num(i64), Op(char), LParen, RParen }

fn main() {
    let tokens = vec![Token::LParen, Token::Num(2), Token::Op('+'), Token::Num(40), Token::RParen];

    let additive = tokens.iter().filter(|t| matches!(t, Token::Op('+' | '-'))).count();
    let wrapped = matches!(tokens.as_slice(), [Token::LParen, .., Token::RParen]);
    println!("{additive} additive op(s), wrapped in parens: {wrapped}");

    let sum: i64 = tokens.iter().filter_map(|t| if let Token::Num(n) = t { Some(*n) } else { None }).sum();
    println!("numbers add up to {sum}");

    let Some(Token::Num(first)) = tokens.get(1) else {
        panic!("expected a number");
    };
    println!("first number: {first}");
}`,
      },
    ],
    examples: [
      {
        title: 'Parsing commands with slice and nested patterns',
        note: 'parse() matches the shape of the word list; describe() matches nested enums with guards, literal fields and @ bindings. Order matters: more specific arms come first.',
        code: r`#[derive(Debug)]
enum Shape {
    Circle { r: f64 },
    Rect { w: f64, h: f64 },
}

#[derive(Debug)]
enum Cmd {
    Draw(Shape),
    Move { dx: i32, dy: i32 },
    Undo(u32),
    Help,
}

fn parse(line: &str) -> Result<Cmd, String> {
    let words: Vec<&str> = line.split_whitespace().collect();
    let num = |s: &str| s.parse::<f64>().map_err(|_| format!("bad number {s}"));
    match words.as_slice() {
        ["circle", r] => Ok(Cmd::Draw(Shape::Circle { r: num(r)? })),
        ["rect", w, h] => Ok(Cmd::Draw(Shape::Rect { w: num(w)?, h: num(h)? })),
        ["move", dx, dy] => Ok(Cmd::Move { dx: num(dx)? as i32, dy: num(dy)? as i32 }),
        ["undo"] => Ok(Cmd::Undo(1)),
        ["undo", n] => Ok(Cmd::Undo(num(n)? as u32)),
        ["help" | "?"] => Ok(Cmd::Help),
        [] => Err("nothing typed".into()),
        [other, ..] => Err(format!("unknown command {other}")),
    }
}

fn describe(cmd: &Cmd) -> String {
    match cmd {
        Cmd::Draw(Shape::Circle { r }) if *r <= 0.0 => "an invisible circle".into(),
        Cmd::Draw(Shape::Circle { r }) => format!("circle, area {:.1}", 3.14159 * r * r),
        Cmd::Draw(Shape::Rect { w, h }) if w == h => format!("square of side {w}"),
        Cmd::Draw(Shape::Rect { w, h }) => format!("rect {w}x{h}"),
        Cmd::Move { dx: 0, dy: 0 } => "stay put".into(),
        Cmd::Move { dx, dy: 0 } => format!("slide {dx} sideways"),
        Cmd::Move { dx, dy } => format!("move by ({dx}, {dy})"),
        Cmd::Undo(n @ 1..=3) => format!("undo {n} step(s)"),
        Cmd::Undo(n) => format!("undo {n}? that's a lot"),
        Cmd::Help => "commands: circle, rect, move, undo".into(),
    }
}

fn main() {
    for line in ["circle 2", "circle 0", "rect 3 3", "rect 2 5", "move 4 0", "move 0 0", "undo", "undo 10", "?", "jump", "circle x"] {
        match parse(line) {
            Ok(cmd) => println!("{line:<10} => {}", describe(&cmd)),
            Err(e) => println!("{line:<10} => error: {e}"),
        }
    }
}`,
        experiments: [
          { label: 'Forget the Help arm', find: '        Cmd::Help => "commands: circle, rect, move, undo".into(),\n', replace: '', explain: 'describe() no longer covers Cmd::Help, so the match is not exhaustive (E0004). Exhaustiveness is checked through nested enums too.' },
          { label: 'Put the general circle arm first', find: '        Cmd::Draw(Shape::Circle { r }) if *r <= 0.0 => "an invisible circle".into(),\n        Cmd::Draw(Shape::Circle { r }) => format!("circle, area {:.1}", 3.14159 * r * r),', replace: '        Cmd::Draw(Shape::Circle { r }) => format!("circle, area {:.1}", 3.14159 * r * r),\n        Cmd::Draw(Shape::Circle { r }) if *r <= 0.0 => "an invisible circle".into(),', explain: 'It compiles (with an “unreachable pattern” warning), but “circle 0” now prints an area of 0.0: arms are tried top to bottom, so the general arm swallows the special case.' },
        ],
      },
    ],
  },

  'smart-pointers': {
    deep: [
      {
        h: 'Rc::make_mut: share until someone writes',
        text: [
          '`Rc::make_mut` gives you `&mut` access to the value inside an `Rc`. If this `Rc` is the only owner, it hands out the original. If others share it, it first clones the value so the others never see your change. This “clone on write” trick makes cheap snapshots and undo history easy.',
        ],
        code: r`use std::rc::Rc;

fn main() {
    let original = Rc::new(vec![1, 2, 3]);
    let mut copy = Rc::clone(&original);
    println!("before: {} owners", Rc::strong_count(&original));

    Rc::make_mut(&mut copy).push(4); // shared, so the Vec is cloned first
    println!("original {:?}, copy {:?}", original, copy);
    println!("still sharing? {}", Rc::ptr_eq(&original, &copy));

    let mut solo = Rc::new(String::from("only me"));
    Rc::make_mut(&mut solo).push('!'); // sole owner: no clone needed
    println!("{solo}");
}`,
      },
    ],
    examples: [
      {
        title: 'An expression tree with Box',
        note: 'Expr contains Exprs, so each child is boxed: a Box is always pointer-sized, which gives the enum a fixed size. Recursive functions walk the tree.',
        code: r`#[derive(Debug)]
enum Expr {
    Num(f64),
    Var(&'static str),
    Add(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
    Neg(Box<Expr>),
}

use Expr::*;

fn eval(e: &Expr, x: f64) -> f64 {
    match e {
        Num(n) => *n,
        Var(_) => x,
        Add(a, b) => eval(a, x) + eval(b, x),
        Mul(a, b) => eval(a, x) * eval(b, x),
        Neg(a) => -eval(a, x),
    }
}

fn show(e: &Expr) -> String {
    match e {
        Num(n) => n.to_string(),
        Var(v) => v.to_string(),
        Add(a, b) => format!("({} + {})", show(a), show(b)),
        Mul(a, b) => format!("{} * {}", show(a), show(b)),
        Neg(a) => format!("-{}", show(a)),
    }
}

fn count_nodes(e: &Expr) -> usize {
    match e {
        Num(_) | Var(_) => 1,
        Neg(a) => 1 + count_nodes(a),
        Add(a, b) | Mul(a, b) => 1 + count_nodes(a) + count_nodes(b),
    }
}

fn main() {
    // 3 * (x + 2) + -x
    let e = Add(
        Box::new(Mul(Box::new(Num(3.0)), Box::new(Add(Box::new(Var("x")), Box::new(Num(2.0)))))),
        Box::new(Neg(Box::new(Var("x")))),
    );
    println!("{}", show(&e));
    for x in [0.0, 1.0, 10.0] {
        println!("x = {x}: {}", eval(&e, x));
    }
    println!("{} nodes", count_nodes(&e));
}`,
        experiments: [
          { label: 'Remove a Box', find: '    Neg(Box<Expr>),', replace: '    Neg(Expr),', explain: 'An Expr that directly contains an Expr would need infinite space (E0072). Box breaks the cycle with a fixed-size pointer to the heap.' },
          { label: 'Forget a variant in eval', find: '        Neg(a) => -eval(a, x),\n', replace: '', explain: 'eval must handle every kind of node. The compiler points out that Neg(_) is not covered.' },
        ],
      },
    ],
  },

  'trait-objects': {
    deep: [
      {
        h: '&dyn, Box<dyn> and Arc<dyn>',
        text: [
          'A trait object always sits behind a pointer, and the pointer decides the ownership. `&dyn Trait` borrows (no allocation, great for function parameters). `Box<dyn Trait>` owns a single value on the heap (mixed collections). `Arc<dyn Trait + Send + Sync>` is shared ownership that can cross threads.',
        ],
        code: r`use std::fmt::Display;
use std::sync::Arc;

fn show_all(items: &[&dyn Display]) -> String {
    items.iter().map(|i| i.to_string()).collect::<Vec<_>>().join(", ")
}

fn main() {
    let (n, s, f) = (42, "text", 2.5);
    println!("{}", show_all(&[&n, &s, &f])); // borrowed: nothing allocated

    let owned: Vec<Box<dyn Display>> = vec![Box::new(1), Box::new("two")];
    println!("{}", owned.iter().map(|b| b.to_string()).collect::<Vec<_>>().join(" "));

    let shared: Arc<dyn Display + Send + Sync> = Arc::new("shared across threads");
    let s2 = Arc::clone(&shared);
    let h = std::thread::spawn(move || s2.to_string());
    println!("{} / {}", shared, h.join().unwrap());
}`,
      },
    ],
    examples: [
      {
        title: 'A plugin registry with downcasting',
        note: 'The registry stores Box<dyn Plugin> by name. as_any() plus downcast_ref lets you get the concrete type back when you really need it, safely: it returns None for the wrong type.',
        code: r`use std::any::Any;
use std::collections::BTreeMap;

trait Plugin {
    fn name(&self) -> &str;
    fn run(&mut self, input: &str) -> String;
    fn as_any(&self) -> &dyn Any;
}

struct Upper;
struct Counter {
    calls: u32,
}

impl Plugin for Upper {
    fn name(&self) -> &str { "upper" }
    fn run(&mut self, input: &str) -> String { input.to_uppercase() }
    fn as_any(&self) -> &dyn Any { self }
}

impl Plugin for Counter {
    fn name(&self) -> &str { "counter" }
    fn run(&mut self, input: &str) -> String {
        self.calls += 1;
        format!("{} chars (call #{})", input.chars().count(), self.calls)
    }
    fn as_any(&self) -> &dyn Any { self }
}

struct Registry {
    plugins: BTreeMap<String, Box<dyn Plugin>>,
}

impl Registry {
    fn register(&mut self, p: Box<dyn Plugin>) {
        self.plugins.insert(p.name().to_string(), p);
    }
    fn run(&mut self, name: &str, input: &str) -> Option<String> {
        self.plugins.get_mut(name).map(|p| p.run(input))
    }
}

fn main() {
    let mut reg = Registry { plugins: BTreeMap::new() };
    reg.register(Box::new(Upper));
    reg.register(Box::new(Counter { calls: 0 }));
    println!("{:?}", reg.run("upper", "hello"));
    println!("{:?}", reg.run("counter", "héllo"));
    println!("{:?}", reg.run("counter", "hi"));
    println!("{:?}", reg.run("missing", "x"));
    println!("plugins: {:?}", reg.plugins.keys().collect::<Vec<_>>());
    if let Some(c) = reg.plugins["counter"].as_any().downcast_ref::<Counter>() {
        println!("counter plugin was called {} times", c.calls);
    }
}`,
        experiments: [
          { label: 'Add a generic method to the trait', find: '    fn as_any(&self) -> &dyn Any;\n}', replace: '    fn as_any(&self) -> &dyn Any;\n    fn convert<T: From<String>>(&self, s: String) -> T { T::from(s) }\n}', explain: 'A generic method would need a separate vtable entry for every T, which is impossible, so Plugin is no longer dyn compatible (E0038). Add where Self: Sized to the method to keep it off the vtable.' },
          { label: 'Downcast the wrong plugin', find: 'reg.plugins["counter"].as_any()', replace: 'reg.plugins["upper"].as_any()', explain: 'It compiles and runs, but the last line disappears: that box holds an Upper, so downcast_ref::<Counter>() returns None. Downcasting is checked at runtime, never a blind cast.' },
        ],
      },
    ],
  },

  'cargo-crates': {
    deep: [
      {
        h: 'Writing docs people actually read',
        text: [
          'rustdoc turns `///` comments into a website. By convention a doc comment starts with a one-line summary, then sections with headings like `# Examples`, `# Errors`, `# Panics` and `# Safety`. Square-bracket links such as `[Config::load]` become clickable intra-doc links, and lines in examples starting with `# ` are compiled but hidden from readers.',
          '`//!` documents the enclosing item, usually the whole crate at the top of lib.rs. `#![warn(missing_docs)]` reminds you about anything public without docs, and `cargo test --doc` runs every example.',
        ],
        lang: 'text',
        code: r`//! Tiny config loader. Start with [Config::load].

/// Settings read from a key=value file.
pub struct Config { pub port: u16 }

impl Config {
    /// Parses settings from text.
    ///
    /// # Examples
    ///
    /// (inside a rust code fence)
    /// # use mycrate::Config;            <- hidden line, still compiled
    /// let cfg = Config::load("port=80").unwrap();
    /// assert_eq!(cfg.port, 80);
    ///
    /// # Errors
    ///
    /// Returns [ConfigError::BadPort] if the port isn't a number.
    pub fn load(text: &str) -> Result<Config, ConfigError> { /* … */ }
}`,
      },
      {
        h: 'Features and conditional compilation',
        text: [
          '`#[cfg(…)]` includes or removes code at compile time based on the target OS, pointer width, build type or Cargo features. Features are declared in `[features]` and enabled with `cargo build --features fancy`; they should only ever add functionality. `cfg!(…)` is the expression form that evaluates to a bool.',
        ],
        code: r`#[cfg(target_os = "linux")]
fn platform() -> &'static str { "Linux" }

#[cfg(not(target_os = "linux"))]
fn platform() -> &'static str { "not Linux" }

#[cfg(feature = "fancy")]
fn banner() -> String { "✨ fancy ✨".into() }

#[cfg(not(feature = "fancy"))]
fn banner() -> String { "plain".into() }

fn main() {
    println!("running on {}", platform());
    println!("banner: {}", banner());
    println!("64-bit pointers? {}", cfg!(target_pointer_width = "64"));
    if cfg!(debug_assertions) {
        println!("debug build");
    }
}`,
      },
    ],
  },

  concurrency: {
    deep: [
      {
        h: 'Named threads, and panics that stay contained',
        text: [
          '`thread::Builder` lets you name a thread (names show up in panic messages and debuggers) and set its stack size. If a spawned thread panics, the panic doesn’t bring down the program: `join()` returns `Err`, and the main thread decides what to do.',
        ],
        code: r`use std::thread;

fn main() {
    let named = thread::Builder::new()
        .name("calculator".into())
        .spawn(|| format!("hello from {}", thread::current().name().unwrap()))
        .unwrap();
    println!("{}", named.join().unwrap());

    let doomed = thread::spawn(|| {
        let v: Vec<i32> = Vec::new();
        v[0] // index out of bounds: this thread panics
    });
    match doomed.join() {
        Ok(v) => println!("got {v}"),
        Err(_) => println!("the thread panicked, but main carries on"),
    }
}`,
      },
    ],
    examples: [
      {
        title: 'A worker pool feeding a results channel',
        note: 'Three named workers pull jobs from a shared iterator behind a Mutex, and send primes back over a channel. The lock is held for just one line, so workers rarely wait for each other.',
        code: r`use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::thread;

fn is_prime(n: u64) -> bool {
    n >= 2 && (2..).take_while(|d| d * d <= n).all(|d| n % d != 0)
}

fn main() {
    let jobs: Vec<u64> = (1..=30).collect();
    let queue = Arc::new(Mutex::new(jobs.into_iter()));
    let (tx, rx) = mpsc::channel();

    let workers: Vec<_> = (0..3)
        .map(|id| {
            let queue = Arc::clone(&queue);
            let tx = tx.clone();
            thread::Builder::new()
                .name(format!("worker-{id}"))
                .spawn(move || {
                    let mut handled: u32 = 0;
                    loop {
                        let next = queue.lock().unwrap().next(); // lock held for this line only
                        let Some(n) = next else { break };
                        if is_prime(n) {
                            tx.send(n).unwrap();
                        }
                        handled += 1;
                    }
                    handled
                })
                .unwrap()
        })
        .collect();
    drop(tx); // our own sender must go, or rx.iter() never ends

    let mut primes: Vec<u64> = rx.iter().collect();
    primes.sort();
    let handled: u32 = workers.into_iter().map(|w| w.join().unwrap()).sum();
    println!("primes: {:?}", primes);
    println!("{handled} jobs handled by 3 workers");
}`,
        experiments: [
          { label: 'Share the queue without a Mutex', find: 'Arc::new(Mutex::new(jobs.into_iter()))', replace: 'Arc::new(jobs.into_iter())', explain: 'Advancing an iterator needs &mut, but an Arc only gives shared access, and there is no lock() to call. Shared mutable state across threads needs a Mutex (or another sync type).' },
          { label: 'Forget to clone the sender', find: '            let tx = tx.clone();\n', replace: '', explain: 'Each worker’s move closure would take the one and only tx, but the outer map closure runs three times, so Rust refuses (E0507 / E0382). Each producer needs its own clone.' },
        ],
      },
    ],
  },

  collections: {
    deep: [
      {
        h: 'Sorting by keys, ties and searching',
        text: [
          '`sort_by_key` sorts by one computed key. `sort_by` takes a full comparison, and `then_with` adds tie-breakers. `sort_by_cached_key` computes an expensive key once per element. All of these sorts are stable: equal elements keep their previous order. After sorting, `binary_search_by_key` finds things in O(log n).',
        ],
        code: r`#[derive(Debug, Clone)]
struct Book {
    title: &'static str,
    year: u16,
    rating: f32,
}

fn main() {
    let mut books = vec![
        Book { title: "Dune", year: 1965, rating: 4.3 },
        Book { title: "Neuromancer", year: 1984, rating: 3.9 },
        Book { title: "Foundation", year: 1951, rating: 4.2 },
        Book { title: "Hyperion", year: 1989, rating: 4.3 },
    ];

    books.sort_by_key(|b| b.year);
    println!("{:?}", books.iter().map(|b| b.year).collect::<Vec<_>>());

    books.sort_by(|a, b| b.rating.total_cmp(&a.rating).then_with(|| a.title.cmp(b.title)));
    println!("{:?}", books.iter().map(|b| b.title).collect::<Vec<_>>());

    books.sort_by_cached_key(|b| b.title.to_lowercase());
    println!("Hyperion at {:?}", books.binary_search_by_key(&"Hyperion", |b| b.title));

    let (old, new): (Vec<&Book>, Vec<&Book>) = books.iter().partition(|b| b.year < 1970);
    println!("{} older than 1970, {} newer", old.len(), new.len());
}`,
      },
    ],
  },

  errors: {
    deep: [
      {
        h: 'main can return a Result',
        text: [
          'Declare `fn main() -> Result<(), E>` and you can use `?` right in main. If main returns `Err(e)`, Rust prints `Error: ` followed by the Debug form of e and exits with code 1, which scripts and CI understand as failure.',
        ],
        code: r`use std::num::ParseIntError;

fn parse_pair(s: &str) -> Result<(i32, i32), ParseIntError> {
    let (a, b) = s.split_once(',').unwrap_or((s, "0"));
    Ok((a.trim().parse()?, b.trim().parse()?))
}

fn main() -> Result<(), ParseIntError> {
    let (x, y) = parse_pair("3, 4")?;
    println!("{x} + {y} = {}", x + y);
    let (a, b) = parse_pair("10")?;
    println!("{a} and {b}");
    Ok(()) // returning Err(e) would print "Error: …" and exit with code 1
}`,
      },
      {
        h: 'unwrap, expect or ?: a quick guide',
        text: [
          'Use `?` whenever the caller can do something sensible with the error, which is most of the time in real code. Use `expect("why this can’t fail")` when failure would be a bug in your program, such as a regex literal you know is valid; the message documents your reasoning and shows up if you were wrong. Keep bare `unwrap()` for tests, examples and quick experiments.',
          'Never unwrap user input, file contents or network data: those fail in normal operation, and a crash is the worst possible error message.',
        ],
      },
    ],
  },
};
