// Patterns & design: classic design patterns in Rust, API guidelines, and an index of
// common compiler error codes with fixes.
const r = String.raw;
const PAT = 'https://rust-unofficial.github.io/patterns/';

export const partsPatterns = [
  {
    part: 'Patterns & design',
    lessons: [
      {
        id: 'design-patterns',
        title: 'Design patterns, the Rust way',
        tag: 'builder, newtype, RAII guard, strategy, visitor, typestate, extension traits',
        official: PAT + 'intro.html',
        intro: 'Many Gang-of-Four patterns exist to work around missing language features. Rust has enums, traits, closures and ownership, so some patterns vanish, some become one-liners, and a few Rust-specific ones appear: newtypes, RAII guards, typestate and extension traits.',
        points: [
          'Builder: a separate struct with chained setters and a final `build()`, because Rust has no default or named arguments. Return `Result` from `build` if fields are required.',
          'Newtype: `struct Email(String)` gives a distinct type with its own invariants and trait impls at zero cost.',
          'RAII guard: an object whose `Drop` undoes something (unlock, restore, log “done”). `MutexGuard` is the canonical example.',
          'Strategy: pass behaviour as a trait object, a generic `impl Trait`, or simply a closure. Command and observer often become `Vec<Box<dyn Fn…>>`.',
          'Visitor: walk a tree of enums with `match`; a `Visitor` trait helps when many passes share the traversal (serde and syn use it).',
          'Typestate: encode states as types (`Request<Draft>` → `Request<Sent>`) so invalid transitions don’t compile. Extension traits add methods to foreign types.',
        ],
        deep: [
          {
            h: 'Which GoF patterns change in Rust',
            table: {
              head: ['Pattern', 'In Rust'],
              rows: [
                ['Singleton', '`static` + `LazyLock`/`OnceLock`; or better, pass a context value'],
                ['Factory', 'Associated functions: `Shape::circle(r)`; `impl Trait` return'],
                ['Strategy / Command', 'Closures or `Box<dyn Fn>`; generics for static dispatch'],
                ['Observer', '`Vec<Box<dyn Fn(&Event)>>` or channels'],
                ['State', 'An enum with `match`, or typestate generics'],
                ['Visitor', '`match` on enums; a Visitor trait for reusable traversals'],
                ['Iterator', 'Built in: implement `Iterator`'],
                ['Decorator', 'Wrapper types implementing the same trait (`BufReader<R: Read>`)'],
                ['Template method', 'Trait default methods calling required ones'],
                ['Null object', '`Option<T>`'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Builder, newtype, RAII guard and extension trait',
            note: 'Four small patterns that show up in almost every Rust codebase.',
            code: r`use std::cell::RefCell;

// Newtype with a validating constructor.
#[derive(Debug, Clone)]
struct Email(String);
impl Email {
    fn parse(s: &str) -> Result<Email, String> {
        if s.contains('@') { Ok(Email(s.to_lowercase())) } else { Err(format!("{s:?} is not an email")) }
    }
}

// Builder with a required field checked in build().
#[derive(Debug)]
struct Mail { to: Email, subject: String, cc: Vec<Email>, urgent: bool }
#[derive(Default)]
struct MailBuilder { to: Option<Email>, subject: String, cc: Vec<Email>, urgent: bool }
impl MailBuilder {
    fn to(mut self, e: Email) -> Self { self.to = Some(e); self }
    fn subject(mut self, s: &str) -> Self { self.subject = s.into(); self }
    fn cc(mut self, e: Email) -> Self { self.cc.push(e); self }
    fn urgent(mut self) -> Self { self.urgent = true; self }
    fn build(self) -> Result<Mail, &'static str> {
        Ok(Mail { to: self.to.ok_or("missing recipient")?, subject: self.subject, cc: self.cc, urgent: self.urgent })
    }
}

// RAII guard: indentation that is undone automatically.
struct Indent<'a>(&'a RefCell<usize>);
impl<'a> Indent<'a> {
    fn new(level: &'a RefCell<usize>) -> Self { *level.borrow_mut() += 2; Indent(level) }
}
impl Drop for Indent<'_> {
    fn drop(&mut self) { *self.0.borrow_mut() -= 2; }
}
fn log(level: &RefCell<usize>, msg: &str) { println!("{}{msg}", " ".repeat(*level.borrow())); }

// Extension trait: new methods on a type we don't own.
trait StrExt { fn initials(&self) -> String; }
impl StrExt for str {
    fn initials(&self) -> String { self.split_whitespace().filter_map(|w| w.chars().next()).collect() }
}

fn main() {
    let mail = MailBuilder::default()
        .to(Email::parse("Ana@Example.com").unwrap())
        .subject("Release")
        .cc(Email::parse("bo@example.com").unwrap())
        .urgent()
        .build();
    println!("{mail:?}");
    println!("{:?}", MailBuilder::default().subject("oops").build());
    println!("{:?}", Email::parse("not-an-email"));

    let level = RefCell::new(0);
    log(&level, "start");
    {
        let _g = Indent::new(&level);
        log(&level, "step 1");
        {
            let _g2 = Indent::new(&level);
            log(&level, "detail");
        }
        log(&level, "step 2");
    }
    log(&level, "end");
    println!("{}", "Rust Programming Language".initials());
}`,
            output: r`Ok(Mail { to: Email("ana@example.com"), subject: "Release", cc: [Email("bo@example.com")], urgent: true })
Err("missing recipient")
Err("\"not-an-email\" is not an email")
start
  step 1
    detail
  step 2
end
RPL`,
            experiments: [
              { label: 'Name the guard just _', find: '        let _g = Indent::new(&level);', replace: '        let _ = Indent::new(&level);', explain: 'let _ = … doesn’t bind the value, so the guard is dropped immediately and the indentation is undone before “step 1” is printed. Use a named binding like _g to keep a guard alive. (It compiles; watch the output.)' },
              { label: 'Pass a String where an Email is expected', find: '        .cc(Email::parse("bo@example.com").unwrap())', replace: '        .cc(String::from("bo@example.com"))', explain: 'The newtype is a different type from String (E0308), which is the point: you can’t skip validation by accident.' },
            ],
          },
          {
            title: 'Strategy, visitor and typestate',
            note: 'Pricing strategies are closures; an expression tree is visited with match and with a Visitor trait; a Door can only be opened when it is Unlocked, checked at compile time.',
            code: r`use std::marker::PhantomData;

// Strategy as closures.
struct Checkout { rules: Vec<(&'static str, Box<dyn Fn(f64) -> f64>)> }
impl Checkout {
    fn total(&self, base: f64) -> f64 {
        self.rules.iter().fold(base, |acc, (name, f)| { let v = f(acc); println!("  {name:<10} {acc:>7.2} -> {v:>7.2}"); v })
    }
}

// Visitor over an enum tree.
enum Expr { Num(f64), Add(Box<Expr>, Box<Expr>), Mul(Box<Expr>, Box<Expr>) }
trait Visitor { type Out; fn num(&mut self, n: f64) -> Self::Out; fn bin(&mut self, op: char, a: Self::Out, b: Self::Out) -> Self::Out; }
fn walk<V: Visitor>(e: &Expr, v: &mut V) -> V::Out {
    match e {
        Expr::Num(n) => v.num(*n),
        Expr::Add(a, b) => { let (x, y) = (walk(a, v), walk(b, v)); v.bin('+', x, y) }
        Expr::Mul(a, b) => { let (x, y) = (walk(a, v), walk(b, v)); v.bin('*', x, y) }
    }
}
struct Eval;
impl Visitor for Eval { type Out = f64; fn num(&mut self, n: f64) -> f64 { n } fn bin(&mut self, op: char, a: f64, b: f64) -> f64 { if op == '+' { a + b } else { a * b } } }
struct Print;
impl Visitor for Print { type Out = String; fn num(&mut self, n: f64) -> String { n.to_string() } fn bin(&mut self, op: char, a: String, b: String) -> String { format!("({a} {op} {b})") } }

// Typestate.
struct Locked; struct Unlocked;
struct Door<S> { name: String, _s: PhantomData<S> }
impl Door<Locked> {
    fn new(name: &str) -> Self { Door { name: name.into(), _s: PhantomData } }
    fn unlock(self, code: u32) -> Result<Door<Unlocked>, Door<Locked>> {
        if code == 1234 { Ok(Door { name: self.name, _s: PhantomData }) } else { Err(self) }
    }
}
impl Door<Unlocked> {
    fn open(&self) -> String { format!("{} is open", self.name) }
}

fn main() {
    let c = Checkout { rules: vec![
        ("member", Box::new(|p| p * 0.9)),
        ("coupon", Box::new(|p: f64| (p - 5.0).max(0.0))),
        ("tax", Box::new(|p| p * 1.2)),
    ]};
    println!("total {:.2}", c.total(50.0));

    let e = Expr::Add(Box::new(Expr::Num(2.0)), Box::new(Expr::Mul(Box::new(Expr::Num(3.0)), Box::new(Expr::Num(4.0)))));
    println!("{} = {}", walk(&e, &mut Print), walk(&e, &mut Eval));

    let door = Door::new("front door");
    let door = match door.unlock(1111) { Ok(_) => unreachable!(), Err(d) => { println!("wrong code"); d } };
    let open = door.unlock(1234).ok().unwrap();
    println!("{}", open.open());
}`,
            output: r`  member       50.00 ->   45.00
  coupon       45.00 ->   40.00
  tax          40.00 ->   48.00
total 48.00
(2 + (3 * 4)) = 14
wrong code
front door is open`,
            experiments: [
              { label: 'Open a locked door', find: '    let door = Door::new("front door");', replace: '    let door = Door::new("front door");\n    println!("{}", door.open());', explain: 'open() only exists on Door<Unlocked> (E0599). The typestate pattern turns “must unlock first” into a compile-time rule.' },
            ],
          },
        ],
        remember: [
          'Builder for many optional args; return Result from build() for required ones.',
          'Newtype for invariants and distinct types; RAII guard for “undo on scope exit”.',
          'Strategy/command/observer are usually closures or Box<dyn Fn>.',
          'Typestate makes invalid transitions fail to compile.',
          'let _ = guard drops immediately; bind guards to _name.',
        ],
        mistake: {
          bad: r`struct Config { verbose: bool, retries: u32, name: String }

fn main() {
    let c = Config { name: "svc".into() };
    println!("{}", c.name);
}`,
          why: 'Struct literals need every field (E0063). Rust has no default arguments, which is exactly why Default and builders exist.',
          fix: r`#[derive(Default)]
struct Config { verbose: bool, retries: u32, name: String }

fn main() {
    let c = Config { name: "svc".into(), ..Default::default() };
    println!("{} {} {}", c.name, c.verbose, c.retries);
}`,
        },
        quiz: {
          q: 'What is the idiomatic Rust replacement for the Singleton pattern?',
          options: ['A global mut variable', 'static + LazyLock/OnceLock, or passing a shared context explicitly', 'A struct with a private constructor only', 'unsafe static mut'],
          answer: 1,
          why: 'LazyLock/OnceLock give thread-safe lazily initialised globals without unsafe; often it is even cleaner to pass a context (Arc<AppState>) to the code that needs it.',
        },
      },
      {
        id: 'api-guidelines',
        title: 'API design guidelines',
        tag: 'naming, conversions, common traits, flexibility, #[must_use], future-proofing',
        official: 'https://rust-lang.github.io/api-guidelines/checklist.html',
        intro: 'The Rust API Guidelines are the checklist std and the big crates follow. Following them makes your library feel “obviously right” to Rust developers: names they can guess, traits they expect, and room to evolve without breaking users.',
        points: [
          'Naming: `as_` (cheap, borrowed), `to_` (expensive, new value), `into_` (consumes self). Getters are `name()`, not `get_name()`. Iterators: `iter()`, `iter_mut()`, `into_iter()`.',
          'Implement the common traits eagerly: `Debug` always, then `Clone`, `PartialEq`/`Eq`, `Hash`, `Default`, `Display` where sensible, and `Send + Sync` should hold.',
          'Accept generic, borrowed inputs (`&str`, `&[T]`, `impl AsRef<Path>`, `impl IntoIterator`) and return concrete, owned outputs.',
          'Errors: a meaningful error type implementing `std::error::Error + Send + Sync + \'static`; document them in an `# Errors` section.',
          'Future-proofing: private fields with constructors, `#[non_exhaustive]`, sealed traits, and newtypes instead of exposing dependency types.',
          'Mark pure functions and builders `#[must_use]`; put examples in doc comments (they are tested).',
        ],
        deep: [
          {
            h: 'Naming conventions',
            table: {
              head: ['Prefix / form', 'Cost', 'Ownership', 'Example'],
              rows: [
                ['`as_…`', 'free', '&self → &T', '`str::as_bytes`, `String::as_str`'],
                ['`to_…`', 'expensive', '&self → owned', '`str::to_uppercase`, `Path::to_path_buf`'],
                ['`into_…`', 'varies', 'self → owned', '`String::into_bytes`, `Vec::into_boxed_slice`'],
                ['`…_mut`', '—', '&mut', '`get_mut`, `iter_mut`, `as_mut_slice`'],
                ['`try_…`', '—', 'returns Result', '`try_from`, `try_reserve`'],
                ['`with_…`', '—', 'constructor variant', '`Vec::with_capacity`'],
                ['`is_…` / `has_…`', 'cheap', 'returns bool', '`is_empty`, `has_key`'],
                ['Types / traits', '—', 'UpperCamelCase', '`HashMap`, `IntoIterator`'],
                ['fns, vars, modules', '—', 'snake_case', '`read_to_string`'],
                ['consts, statics', '—', 'SCREAMING_SNAKE', '`MAX_RETRIES`'],
              ],
            },
            text: [],
          },
          {
            h: 'Sealed traits',
            lang: 'rust',
            code: r`mod private { pub trait Sealed {} }

/// Users can call and name this trait, but can't implement it,
/// so you may add methods later without a breaking change.
pub trait Shape: private::Sealed {
    fn area(&self) -> f64;
}

pub struct Square(pub f64);
impl private::Sealed for Square {}
impl Shape for Square { fn area(&self) -> f64 { self.0 * self.0 } }`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'A small library API that follows the guidelines',
            note: 'Temperature has private fields and a validating constructor, as_/to_/into_ names, the common traits, a proper error type, flexible inputs and #[must_use].',
            code: r`use std::error::Error;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd, Default)]
pub struct Celsius(f64);

#[derive(Debug, Clone, PartialEq)]
pub enum TempError { BelowAbsoluteZero(f64), Parse(String) }
impl fmt::Display for TempError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            TempError::BelowAbsoluteZero(v) => write!(f, "{v} °C is below absolute zero"),
            TempError::Parse(s) => write!(f, "can't parse {s:?} as a temperature"),
        }
    }
}
impl Error for TempError {}

impl Celsius {
    /// # Errors
    /// Returns BelowAbsoluteZero for values under -273.15.
    pub fn new(v: f64) -> Result<Self, TempError> {
        if v < -273.15 { Err(TempError::BelowAbsoluteZero(v)) } else { Ok(Celsius(v)) }
    }
    #[must_use] pub fn as_f64(&self) -> f64 { self.0 }
    #[must_use] pub fn to_fahrenheit(&self) -> f64 { self.0 * 9.0 / 5.0 + 32.0 }
    #[must_use] pub fn into_kelvin(self) -> f64 { self.0 + 273.15 }
}
impl fmt::Display for Celsius {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { write!(f, "{:.1} °C", self.0) }
}
impl std::str::FromStr for Celsius {
    type Err = TempError;
    fn from_str(s: &str) -> Result<Self, TempError> {
        let v: f64 = s.trim().trim_end_matches("C").trim().parse().map_err(|_| TempError::Parse(s.into()))?;
        Celsius::new(v)
    }
}

/// Accepts any iterable of anything string-like.
pub fn parse_all<I, S>(items: I) -> Vec<Result<Celsius, TempError>>
where I: IntoIterator<Item = S>, S: AsRef<str> {
    items.into_iter().map(|s| s.as_ref().parse()).collect()
}

fn assert_traits<T: Send + Sync + Clone + fmt::Debug + 'static>() {}

fn main() {
    let t = Celsius::new(21.5).unwrap();
    println!("{t}  = {:.1} °F = {:.2} K", t.to_fahrenheit(), t.into_kelvin());
    println!("{}", Celsius::new(-300.0).unwrap_err());
    for r in parse_all(["18C", " 25.5 ", "warm"]) {
        match r { Ok(c) => println!("ok  {c}"), Err(e) => println!("err {e}") }
    }
    let owned: Vec<String> = vec!["0".into()];
    println!("{:?}", parse_all(&owned));
    assert_traits::<Celsius>();
    assert_traits::<TempError>();
    let boxed: Box<dyn Error + Send + Sync> = Box::new(TempError::Parse("x".into()));
    println!("as Box<dyn Error>: {boxed}");
    println!("default {:?}, compare {}", Celsius::default(), t > Celsius::default());
}`,
            output: r`21.5 °C  = 70.7 °F = 294.65 K
-300 °C is below absolute zero
ok  18.0 °C
ok  25.5 °C
err can't parse "warm" as a temperature
[Ok(Celsius(0.0))]
as Box<dyn Error>: can't parse "x" as a temperature
default Celsius(0.0), compare true`,
            experiments: [
              { label: 'Drop the Error impl', find: 'impl Error for TempError {}', replace: '', explain: 'Box<dyn Error> requires the type to implement std::error::Error (E0277). Libraries should always implement it so callers can use ?, anyhow and friends.' },
            ],
          },
        ],
        remember: [
          'as_ = cheap borrow, to_ = expensive copy, into_ = consumes self.',
          'Derive Debug always; Clone, PartialEq, Hash, Default where they make sense.',
          'Take &str / &[T] / impl AsRef / impl IntoIterator; return owned, concrete types.',
          'Error types implement Error + Send + Sync + \'static, documented under # Errors.',
          'Private fields, #[non_exhaustive], sealed traits keep you free to evolve.',
        ],
        mistake: {
          bad: r`pub struct Rgb { pub r: u8, pub g: u8, pub b: u8 }

impl Rgb {
    pub fn get_hex(&self) -> String { format!("#{:02x}{:02x}{:02x}", self.r, self.g, self.b) }
}

fn main() {
    let c = Rgb { r: 255, g: 136, b: 0 };
    println!("{}", c.get_hex());
    println!("{:?}", c);
}`,
          why: 'No Debug derive, so {:?} doesn’t compile (E0277). The get_ prefix is un-Rusty, and public fields lock you into this representation forever.',
          fix: r`#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub struct Rgb { r: u8, g: u8, b: u8 }

impl Rgb {
    pub fn new(r: u8, g: u8, b: u8) -> Self { Rgb { r, g, b } }
    #[must_use] pub fn to_hex(&self) -> String { format!("#{:02x}{:02x}{:02x}", self.r, self.g, self.b) }
}

fn main() {
    let c = Rgb::new(255, 136, 0);
    println!("{}", c.to_hex());
    println!("{:?}", c);
}`,
        },
        quiz: {
          q: 'A method takes self by value and returns the inner Vec. What should it be called?',
          options: ['as_vec', 'to_vec', 'into_vec', 'get_vec'],
          answer: 2,
          why: 'into_ means “consumes self and gives you an owned value”. to_vec would imply a copy that leaves self intact; as_ a cheap borrow.',
        },
      },
      {
        id: 'error-codes',
        title: 'Compiler error index: the E0xxx you’ll meet',
        tag: 'E0382, E0499, E0502, E0505, E0506, E0597, E0106, E0308, E0277, E0599…',
        official: 'https://doc.rust-lang.org/error_codes/error-index.html',
        intro: 'rustc has about 500 error codes, but a couple of dozen cover nearly everything you will see. Each has a long explanation (rustc --explain E0502). This lesson is a field guide: what each common code means, the usual cause and the usual fix, and a program you can break in many ways.',
        points: [
          'Run `rustc --explain E0XXX` (or click the code online) for a full explanation with examples.',
          'Ownership: E0382 use after move, E0505 move while borrowed, E0507 move out of a borrow, E0509 move out of a Drop type.',
          'Borrowing: E0499 two &mut, E0502 & and &mut overlap, E0506 assign while borrowed, E0596 borrow immutable as mutable, E0384 assign twice to immutable.',
          'Lifetimes: E0106 missing lifetime specifier, E0597 doesn’t live long enough, E0515 return reference to local, E0716 temporary dropped while borrowed, E0373 closure may outlive.',
          'Types & traits: E0308 mismatched types, E0277 trait bound not satisfied, E0599 no method, E0369 binary op not supported, E0282 type annotations needed, E0038 not dyn-compatible.',
          'Names & items: E0425 unresolved name, E0433 failed to resolve path, E0603 private item, E0004 non-exhaustive patterns, E0063 missing struct field, E0061 wrong number of args.',
        ],
        deep: [
          {
            h: 'The field guide',
            table: {
              head: ['Code', 'Message (short)', 'Usual fix'],
              rows: [
                ['E0382', 'borrow of moved value', 'Borrow (`&x`) instead of moving, `.clone()`, or restructure'],
                ['E0499', 'second mutable borrow', 'End the first `&mut` before the second; split the borrow'],
                ['E0502', 'mutable borrow while immutably borrowed', 'Finish reading first (copy the value out), then write'],
                ['E0505', 'move out while borrowed', 'Drop the borrow first or clone'],
                ['E0506', 'assign to borrowed value', 'Assign after the last use of the borrow'],
                ['E0507', 'move out of borrowed content', '`.clone()`, `mem::take`, `Option::take`, or iterate by reference'],
                ['E0596', 'cannot borrow as mutable', 'Declare `let mut`, or take `&mut self`'],
                ['E0384', 'assign twice to immutable variable', 'Add `mut` or shadow with `let`'],
                ['E0106', 'missing lifetime specifier', 'Add `<\'a>` and tie output to an input; or return an owned value'],
                ['E0597', 'does not live long enough', 'Make the owner live longer (declare it earlier/outside)'],
                ['E0515', 'returns a reference to local data', 'Return the owned value'],
                ['E0716', 'temporary value dropped while borrowed', 'Bind the temporary to a `let` first'],
                ['E0373', 'closure may outlive borrowed value', 'Use a `move` closure'],
                ['E0308', 'mismatched types', 'Convert (`into`, `as`, `&`/`*`), or fix the signature'],
                ['E0277', 'trait bound not satisfied', 'Derive/implement the trait, or add the bound to the generic'],
                ['E0599', 'no method named … found', 'Import the trait, add a bound, or call it on the right type'],
                ['E0369', 'binary operation cannot be applied', 'Implement the operator trait or add a bound like `T: Add`'],
                ['E0282', 'type annotations needed', 'Annotate the variable or use turbofish `::<T>`'],
                ['E0038', 'trait is not dyn compatible', 'Remove generic methods/Self returns or add `where Self: Sized`'],
                ['E0425', 'cannot find value in this scope', 'Typo, wrong scope, or missing `use`'],
                ['E0433', 'failed to resolve', 'Add a `use`, or the crate to Cargo.toml'],
                ['E0603', 'item is private', 'Make it `pub` or use the public API'],
                ['E0004', 'non-exhaustive patterns', 'Add the missing arms or `_`'],
                ['E0063', 'missing field in initializer', 'Provide it or use `..Default::default()`'],
                ['E0061', 'wrong number of arguments', 'Match the function signature'],
                ['E0133', 'call to unsafe function requires unsafe block', 'Wrap in `unsafe {}` with a SAFETY comment'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'One program, many ways to break it',
            note: 'A small inventory program that compiles. Each What if… chip introduces one classic error so you can read the real message for that code and connect it to the field guide.',
            code: r`use std::collections::HashMap;

#[derive(Debug, Clone)]
struct Item { name: String, qty: u32 }

fn restock(items: &mut Vec<Item>, name: &str, n: u32) {
    for it in items.iter_mut() {
        if it.name == name { it.qty += n; }
    }
}

fn biggest(items: &[Item]) -> Option<&Item> {
    items.iter().max_by_key(|i| i.qty)
}

fn main() {
    let mut items = vec![
        Item { name: "bolts".to_string(), qty: 40 },
        Item { name: "nuts".to_string(), qty: 25 },
    ];
    restock(&mut items, "nuts", 30);

    let top = biggest(&items).cloned();
    println!("top: {:?}", top);

    let names: Vec<String> = items.iter().map(|i| i.name.clone()).collect();
    let first = &items[0];
    println!("first is {}", first.name);
    items.push(Item { name: "washers".into(), qty: 5 });

    let mut by_name: HashMap<&str, u32> = HashMap::new();
    for it in &items { by_name.insert(it.name.as_str(), it.qty); }
    println!("{} names, nuts = {:?}", names.len(), by_name.get("nuts"));

    let total: u32 = items.iter().map(|i| i.qty).sum();
    println!("total {total}");
}`,
            output: r`top: Some(Item { name: "nuts", qty: 55 })
first is bolts
2 names, nuts = Some(55)
total 100`,
            experiments: [
              { label: 'E0382: use after move', find: '    let names: Vec<String> = items.iter().map(|i| i.name.clone()).collect();', replace: '    let moved = items;\n    let names: Vec<String> = items.iter().map(|i| i.name.clone()).collect();', explain: 'E0382: items was moved into moved, so it can’t be used again. Borrow (&items) or clone if you need two owners.' },
              { label: 'E0502: push while a borrow is alive', find: '    items.push(Item { name: "washers".into(), qty: 5 });', replace: '    items.push(Item { name: "washers".into(), qty: 5 });\n    println!("{}", first.name);', explain: 'E0502: first borrows items, and is used after the push (which needs &mut items). Finish using first before pushing.' },
              { label: 'E0507: move a field out of a borrow', find: '    let top = biggest(&items).cloned();', replace: '    let top = biggest(&items).map(|i| i.name);', explain: 'E0507: i is a &Item, so i.name would move the String out of something you only borrow. Clone it (i.name.clone()) or return a &str.' },
              { label: 'E0308: wrong type', find: '    restock(&mut items, "nuts", 30);', replace: '    restock(&mut items, "nuts", -30);', explain: 'Here it is actually E0600 “cannot apply unary operator -” because u32 can’t be negative; with a value of another type, such as 30i64, you get E0308 mismatched types.' },
              { label: 'E0106: missing lifetime', find: 'fn biggest(items: &[Item]) -> Option<&Item> {', replace: 'fn biggest(items: &[Item], other: &[Item]) -> Option<&Item> {\n    let _ = other;', explain: 'E0106: with two reference inputs, elision can’t tell which one the output borrows from. Add <\'a> and tie the output to items.' },
              { label: 'E0596: borrow as mutable without mut', find: '    let mut items = vec![', replace: '    let items = vec![', explain: 'E0596: items isn’t declared mut, so &mut items isn’t allowed. Add mut to the binding.' },
              { label: 'E0599: method on the wrong type', find: '    let total: u32 = items.iter().map(|i| i.qty).sum();', replace: '    let total: u32 = items.qty_sum();', explain: 'E0599: Vec<Item> has no method qty_sum. Write it as a function, or an extension trait, or use the iterator chain.' },
              { label: 'E0277: trait not implemented', find: '#[derive(Debug, Clone)]', replace: '#[derive(Clone)]', explain: 'E0277: println!("{:?}", top) needs Item: Debug. Derive it.' },
            ],
          },
        ],
        remember: [
          'rustc --explain E0XXX gives the full story with examples.',
          'E0382/E0505/E0507: moves. E0499/E0502/E0506/E0596: borrows.',
          'E0106/E0597/E0515/E0716: lifetimes. E0308/E0277/E0599: types and traits.',
          'Read the first error first; later ones are often consequences.',
        ],
        mistake: {
          bad: r`fn main() {
    let s = String::from("hi");
    let t = s;
    println!("{s} {t}");
}`,
          why: 'E0382: assigning s to t moves the String; s can’t be used afterwards.',
          fix: r`fn main() {
    let s = String::from("hi");
    let t = s.clone();
    println!("{s} {t}");
}`,
        },
        quiz: {
          q: 'Which code means “cannot borrow as mutable because it is also borrowed as immutable”?',
          options: ['E0382', 'E0499', 'E0502', 'E0308'],
          answer: 2,
          why: 'E0502 is the shared-vs-mutable overlap. E0499 is two mutable borrows, E0382 use after move, E0308 mismatched types.',
        },
      },
    ],
  },
];
