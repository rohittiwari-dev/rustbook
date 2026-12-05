// Mastery: language & types. Attributes and grammar, the trait solver and coherence, specialization,
// GATs and lending iterators, const evaluation, type-level programming, self-referential data, async traits.
const r = String.raw;
const REF = 'https://doc.rust-lang.org/reference/';

export const partsMasteryLang = [
  {
    part: 'Mastery: language & types',
    lessons: [
      {
        id: 'reference-grammar',
        title: 'Attributes & grammar highlights',
        tag: 'cfg, derive, inline, must_use, repr, macro fragments, expressions vs statements, patterns',
        official: REF + 'attributes.html',
        intro: 'The Rust Reference is the precise rulebook. You don’t need to read it cover to cover, but a handful of its chapters explain a lot of everyday code: attributes like `#[derive]` and `#[cfg]`, the difference between expressions and statements, macro fragment types, and the full pattern grammar.',
        points: [
          'Attributes are metadata: `#[outer]` applies to the next item, `#![inner]` to the enclosing one (a crate or module).',
          '`#[cfg(...)]` removes code at compile time; `cfg!(...)` is a macro that evaluates to `true` or `false` and keeps both branches compiled.',
          '`#[derive]` generates trait impls; `#[must_use]` warns when a value is ignored; `#[inline]` is a hint that allows inlining across crates.',
          '`#[repr(C)]`, `#[repr(u8)]` and `#[repr(transparent)]` fix a type’s memory layout for FFI or tags.',
          'Almost everything is an expression. A `;` turns an expression into a statement whose value is `()`.',
          'Patterns appear in `let`, `match`, `if let`, `while let`, function parameters and `for` loops, and share one grammar: literals, ranges, bindings with `@`, slices with `..`, or-patterns with `|`.',
        ],
        deep: [
          {
            h: 'Attributes you meet every week',
            table: {
              head: ['Attribute', 'What it does', 'Typical use'],
              rows: [
                ['`#[derive(Debug, Clone, PartialEq)]`', 'Generates trait impls from the fields', 'Data types'],
                ['`#[cfg(test)]`, `#[cfg(feature = "x")]`, `#[cfg(windows)]`', 'Compiles the item only when the condition holds', 'Tests, features, platforms'],
                ['`#[cfg_attr(feature = "serde", derive(Serialize))]`', 'Applies an attribute conditionally', 'Optional integrations'],
                ['`#[must_use]`', 'Warns if a return value or type is ignored', '`Result`, builders, guards'],
                ['`#[inline]`, `#[inline(always)]`, `#[cold]`', 'Inlining and branch-layout hints', 'Small hot functions, error paths'],
                ['`#[repr(C)]`, `#[repr(u8)]`, `#[repr(transparent)]`', 'Fixes layout or the enum tag type', 'FFI, wire formats, newtypes'],
                ['`#[non_exhaustive]`', 'Downstream code must handle future variants and fields', 'Public enums and structs'],
                ['`#[deprecated(note = "...")]`', 'Warns users of an item', 'API evolution'],
                ['`#[allow(...)]`, `#[expect(...)]`, `#[deny(...)]`', 'Lint levels; expect warns if the lint never fires', 'Local exceptions'],
                ['`#[track_caller]`', 'Panics report the caller’s location', 'Helpers that panic'],
              ],
            },
            text: [],
          },
          {
            h: 'Macro fragment specifiers',
            text: ['In `macro_rules!`, each `$name:kind` says what the macro accepts at that spot. Picking the narrowest kind gives better error messages; `tt` (one token tree) is the escape hatch when nothing else fits.'],
            table: {
              head: ['Fragment', 'Matches', 'Example input'],
              rows: [
                ['`expr`', 'An expression', '`a + b * 2`'],
                ['`ident`', 'An identifier', '`my_fn`'],
                ['`ty`', 'A type', '`Vec<u8>`'],
                ['`pat` / `pat_param`', 'A pattern (with or without top-level |)', '`Some(x) | None`'],
                ['`path`', 'A path', '`std::io::Result`'],
                ['`literal`', 'A literal', '`42`, `"hi"`'],
                ['`block`', 'A block', '`{ x + 1 }`'],
                ['`stmt`', 'A statement without the trailing ;', '`let x = 1`'],
                ['`item`', 'An item', '`fn f() {}`'],
                ['`lifetime`', 'A lifetime', '`\'a`'],
                ['`vis`', 'A visibility (may be empty)', '`pub(crate)`'],
                ['`meta`', 'The inside of an attribute', '`derive(Debug)`'],
                ['`tt`', 'Any single token tree', 'anything'],
              ],
            },
          },
          {
            h: 'The pattern grammar, all at once',
            text: ['Slice patterns, guards, `@` bindings and or-patterns combine freely. The compiler checks that a `match` is exhaustive across all of them.'],
            code: r`fn classify(v: &[i32]) -> &'static str {
    match v {
        [] => "empty",
        [x] if *x < 0 => "one negative",
        [_] => "one",
        [first, .., last] if first == last => "same ends",
        [_, rest @ ..] if rest.len() > 3 => "long",
        _ => "other",
    }
}

fn main() {
    let cases: [&[i32]; 6] = [&[], &[-1], &[5], &[1, 2, 1], &[1, 2, 3, 4, 5], &[1, 2]];
    for v in cases {
        println!("{:?} -> {}", v, classify(v));
    }
    let n = 42u32;
    let size = match n {
        0 => "zero",
        1..=9 => "digit",
        10 | 20 | 30 => "round",
        x @ 31..=99 if x % 2 == 0 => "even two-digit",
        _ => "big",
    };
    println!("{n} -> {size}");
}`,
          },
        ],
        examples: [
          {
            title: 'Attributes, macros and blocks in one file',
            note: 'derive, repr, must_use, inline and cfg on real items, two macros with different fragment kinds, and blocks used as expressions.',
            code: r`use std::mem::size_of;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Default)]
struct Version { major: u8, minor: u8 }

#[repr(u8)]
#[derive(Debug, Clone, Copy)]
enum Level { Low = 1, High = 10 }

#[repr(C)]
struct Header { tag: u8, len: u32 }

#[must_use = "the Option tells you whether it overflowed"]
fn checked_double(x: u8) -> Option<u8> { x.checked_mul(2) }

#[inline]
fn square(x: i32) -> i32 { x * x }

#[cfg(target_pointer_width = "64")]
const WORD: &str = "64-bit";
#[cfg(not(target_pointer_width = "64"))]
const WORD: &str = "not 64-bit";

macro_rules! show {
    ($label:literal, $e:expr) => { println!("{:<12} = {:?}", $label, $e) };
}
macro_rules! make_fn {
    ($name:ident, $t:ty, $body:block) => { fn $name() -> $t $body };
}
make_fn!(answer, u32, { 6 * 7 });

fn main() {
    let v = Version { major: 1, minor: 2 };
    show!("version", v);
    show!("default", Version::default());
    show!("newer?", Version { major: 1, minor: 3 } > v);
    show!("High as u8", Level::High as u8);
    show!("Low as u8", Level::Low as u8);
    show!("Header size", size_of::<Header>());
    show!("square(7)", square(7));
    show!("checked", checked_double(200));
    show!("word", WORD);
    show!("answer()", answer());
    let y = { let t = 3; t * 2 };
    let unit = { let t = 3; t * 2; };
    show!("block", y);
    show!("with ;", unit);
}`,
            output: r`version      = Version { major: 1, minor: 2 }
default      = Version { major: 0, minor: 0 }
newer?       = true
High as u8   = 10
Low as u8    = 1
Header size  = 8
square(7)    = 49
checked      = None
word         = "64-bit"
answer()     = 42
block        = 6
with ;       = ()`,
            experiments: [
              { label: 'Pass a number where a type goes', find: 'make_fn!(answer, u32, { 6 * 7 });', replace: 'make_fn!(answer, 42, { 6 * 7 });', explain: 'The macro said $t:ty, and 42 is not a type, so no macro rule matches. Fragment kinds are checked when the macro is expanded.' },
              { label: 'Remove Ord from the derive', find: 'PartialOrd, Ord, Default)]', replace: 'Default)]', explain: 'Without PartialOrd, Version has no > operator (E0369). derive only gives you the traits you list.' },
              { label: 'Give the u8 enum a value of 300', find: 'High = 10', replace: 'High = 300', explain: 'repr(u8) makes the tag a u8, and 300 doesn’t fit: the compiler rejects the discriminant as out of range.' },
            ],
          },
        ],
        remember: [
          '#[outer] attributes apply to the next item; #![inner] ones to the enclosing crate or module.',
          '#[cfg] deletes code; cfg!() keeps both branches and returns a bool.',
          'A trailing ; turns the last expression of a block into a statement, so the block’s value becomes ().',
          'Use the narrowest macro fragment (expr, ty, ident…) and fall back to tt only when needed.',
        ],
        mistake: {
          bad: r`fn main() {
    let total = {
        let a = 2;
        a * 21;
    };
    println!("{}", total + 1);
}`,
          why: 'The semicolon after a * 21 makes it a statement, so the block evaluates to () and you can’t add 1 to () (E0369).',
          fix: r`fn main() {
    let total = {
        let a = 2;
        a * 21
    };
    println!("{}", total + 1);
}`,
        },
        quiz: { q: 'What is the value of the block { let t = 3; t * 2; } ?', options: ['6', '()', '3', 'It doesn’t compile'], answer: 1, why: 'The trailing semicolon makes t * 2 a statement; a block that ends in a statement has the value ().' },
      },
      {
        id: 'trait-coherence',
        title: 'The trait solver, coherence & the orphan rule',
        tag: 'impl selection, overlap checks, fundamental types, newtypes, extension traits',
        official: REF + 'items/implementations.html#trait-implementation-coherence',
        intro: 'Every time you call a trait method, the compiler’s trait solver finds exactly one impl that fits. Coherence is the promise that there is never more than one, even after you add dependencies. The orphan rule is how Rust keeps that promise across crates, and it explains most “only traits defined in the current crate can be implemented” errors.',
        points: [
          'Coherence: for any trait and type there is at most one impl in the whole program. No impl order, no “most specific wins”.',
          'The orphan rule: you may write `impl Trait for Type` only if the trait or the type is local to your crate.',
          'More precisely, a foreign trait can be implemented when a local type appears early enough in its parameters, so `impl From<MyType> for Vec<u8>` is allowed.',
          '`&T`, `&mut T`, `Box<T>` and `Pin<T>` are fundamental: `impl ForeignTrait for Box<MyType>` counts as local.',
          'Blanket impls such as `impl<T: Display> ToString for T` cover every type at once, so nobody can add a conflicting impl later.',
          'Workarounds: wrap the type in a newtype, define an extension trait, or put the impl in the crate that owns the trait or the type.',
        ],
        deep: [
          {
            h: 'What may you implement?',
            table: {
              head: ['Impl', 'Allowed?', 'Why'],
              rows: [
                ['`impl Display for MyType`', 'Yes', 'Local type'],
                ['`impl MyTrait for Vec<i32>`', 'Yes', 'Local trait'],
                ['`impl Display for Vec<i32>`', 'No (E0117)', 'Foreign trait and foreign type'],
                ['`impl From<MyType> for String`', 'Yes', 'A local type is a parameter of the trait'],
                ['`impl Display for Box<MyType>`', 'Yes', 'Box is fundamental, so this counts as local'],
                ['`impl<T> Display for T`', 'No (E0210)', 'An uncovered type parameter would claim every type'],
                ['`impl<T> MyTrait for T` and `impl MyTrait for String`', 'No (E0119)', 'The two impls overlap on String'],
              ],
            },
            text: [],
          },
          {
            h: 'How the solver picks an impl',
            text: [
              'For `x.method()` the compiler first finds candidate methods by auto-referencing and dereferencing the receiver (`T`, `&T`, `&mut T`, then `*T`…). For each candidate it asks: is there an impl whose header unifies with these types and whose `where` clauses can be proven? Proving a bound may need other impls, recursively.',
              'Because coherence guarantees there is at most one matching impl, the solver never has to choose between two. That is also why “negative reasoning” is limited: the compiler won’t assume `String: !MyTrait` just because no impl exists today, since an upstream crate may add one in a minor release. The overlap checker therefore treats “might exist later” as “exists”.',
              'The next-generation trait solver (`-Znext-solver`) is replacing the old one inside rustc. It keeps these rules but handles more cases with associated types and higher-ranked bounds correctly.',
            ],
          },
        ],
        examples: [
          {
            title: 'Four legal ways around the orphan rule',
            note: 'A newtype for a foreign trait on a foreign type, an extension trait, a foreign trait with a local type parameter, and a blanket impl.',
            code: r`use std::fmt;

// Foreign trait (Display) + foreign type (Vec): wrap it in a local newtype.
struct Csv(Vec<i32>);
impl fmt::Display for Csv {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let parts: Vec<String> = self.0.iter().map(|n| n.to_string()).collect();
        write!(f, "{}", parts.join(","))
    }
}

// Extension trait: a local trait may be implemented for any foreign type.
trait WordCount { fn words(&self) -> usize; }
impl WordCount for str { fn words(&self) -> usize { self.split_whitespace().count() } }

// A foreign trait with a local type as its parameter is allowed.
struct Meters(f64);
impl From<Meters> for f64 { fn from(m: Meters) -> f64 { m.0 } }

// Blanket impl: every Display type gets shout() for free.
trait Shout { fn shout(&self) -> String; }
impl<T: fmt::Display + ?Sized> Shout for T {
    fn shout(&self) -> String { self.to_string().to_uppercase() }
}

fn main() {
    let c = Csv(vec![3, 1, 4]);
    println!("csv: {c}");
    println!("words: {}", "the quick brown fox".words());
    let x: f64 = Meters(2.5).into();
    println!("meters as f64: {x}");
    println!("{}", "hello".shout());
    println!("{}", c.shout());
}`,
            output: r`csv: 3,1,4
words: 4
meters as f64: 2.5
HELLO
3,1,4`,
            experiments: [
              { label: 'Implement Display for Vec directly', find: 'impl fmt::Display for Csv {', replace: 'impl fmt::Display for Vec<i32> {', explain: 'Both Display and Vec come from std, so the orphan rule rejects the impl (E0117). That is exactly why the newtype exists.' },
              { label: 'Add an overlapping impl', find: 'fn main() {', replace: 'impl Shout for String { fn shout(&self) -> String { self.clone() } }\n\nfn main() {', explain: 'String is Display, so the blanket impl already covers it. Two impls for the same type break coherence (E0119), and Rust has no “more specific wins” rule on stable.' },
            ],
          },
        ],
        remember: [
          'At most one impl per (trait, type) in the whole program: that is coherence.',
          'Orphan rule: the trait or the type must be yours. &T, &mut T, Box and Pin count as transparent.',
          'Newtype or extension trait: the two standard ways around the orphan rule.',
          'A blanket impl reserves every matching type; you can’t add a special case for one of them later.',
        ],
        mistake: {
          bad: r`use std::fmt;

impl fmt::Display for Vec<String> {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{}", self.join(", "))
    }
}

fn main() {
    println!("{}", vec![String::from("a"), String::from("b")]);
}`,
          why: 'Display and Vec are both defined in std. If this were allowed, two crates could each add their own impl and nobody could pick between them, so it is error E0117.',
          fix: r`use std::fmt;

struct List(Vec<String>);
impl fmt::Display for List {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{}", self.0.join(", "))
    }
}

fn main() {
    println!("{}", List(vec![String::from("a"), String::from("b")]));
}`,
        },
        quiz: { q: 'Which impl does the orphan rule allow in your crate (MyType is local)?', options: ['impl Display for Vec<u8>', 'impl From<MyType> for String', 'impl<T> Display for T', 'impl Iterator for String'], answer: 1, why: 'From is foreign and String is foreign, but the local type MyType appears as the trait’s parameter, which makes the impl local enough.' },
      },
      {
        id: 'specialization',
        title: 'Specialization: status & workarounds',
        tag: 'why it is still unstable, min_specialization, autoref trick, TypeId and Any',
        official: 'https://rust-lang.github.io/rfcs/1210-impl-specialization.html',
        intro: 'Specialization would let you write a general impl and a faster special case for some types. It has been on nightly since 2016 and is still not stable, because the full version is unsound with lifetimes. Meanwhile, a few reliable patterns give you most of the benefit on stable Rust.',
        points: [
          '`#![feature(specialization)]` allows `default fn` in a general impl that a more specific impl may override. It is nightly-only and known to be unsound.',
          '`min_specialization` is a restricted subset that std uses internally, for example to make `.to_string()` on `&str` skip the formatting machinery.',
          'On stable, overlapping impls are always an error (E0119). There is no “most specific wins”.',
          'Workaround 1: autoref-based specialization. Method lookup tries `&&T` before `&T`, so a macro can prefer one trait impl over another. It works only where the concrete type is known, for example inside macros.',
          'Workaround 2: check `TypeId::of::<T>()` or downcast with `Any` for `\'static` types; the optimiser removes the branch after monomorphisation.',
          'Workaround 3: give the trait a default method and override it in each concrete impl, or generate the impls with a macro.',
        ],
        deep: [
          {
            h: 'What it would look like (nightly only)',
            run: false,
            code: r`#![feature(specialization)]

trait Describe { fn describe(&self) -> String; }

impl<T: std::fmt::Debug> Describe for T {
    default fn describe(&self) -> String { format!("{:?}", self) }
}

impl Describe for String {
    fn describe(&self) -> String { self.clone() }   // overrides the default
}`,
            text: ['The unsoundness comes from lifetimes. An impl for `&\'static str` would be chosen differently from one for `&\'a str`, but lifetimes are erased before code generation, so the compiler can’t actually tell those types apart at that point. `min_specialization` forbids that kind of impl, which is why it is safe enough for std.'],
          },
          {
            h: 'Which workaround to pick',
            table: {
              head: ['Technique', 'Works in generic code?', 'Cost', 'Best for'],
              rows: [
                ['Autoref specialization', 'No, only where the type is concrete (macros)', 'Zero', 'Macros like anyhow!, format helpers'],
                ['TypeId / Any downcast', 'Yes, for \'static types', 'A branch that the optimiser removes', 'Fast paths for String, Vec<u8>'],
                ['Default trait method + overrides', 'Yes', 'Zero', 'A closed set of types you control'],
                ['Macro-generated impls', 'Yes', 'Zero', 'Numeric types, tuples'],
                ['Separate traits', 'Yes', 'Zero, but less ergonomic', 'Public APIs'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Autoref specialization and a TypeId fast path',
            note: 'describe!() prefers Display and falls back to Debug, decided by method lookup. fast_len has a special path for String chosen through Any.',
            code: r`use std::any::Any;
use std::fmt::{Debug, Display};

struct Wrap<T>(T);

// Higher priority: implemented for &&Wrap<T>, found first by method lookup.
trait ViaDisplay { fn describe(self) -> String; }
impl<T: Display> ViaDisplay for &&Wrap<T> {
    fn describe(self) -> String { format!("display: {}", self.0) }
}
// Fallback: implemented for &Wrap<T>, found after one auto-deref.
trait ViaDebug { fn describe(self) -> String; }
impl<T: Debug> ViaDebug for &Wrap<T> {
    fn describe(self) -> String { format!("debug:   {:?}", self.0) }
}

macro_rules! describe {
    ($e:expr) => { (&&Wrap($e)).describe() };
}

fn fast_len<T: Any + Debug>(x: &T) -> String {
    if let Some(s) = (x as &dyn Any).downcast_ref::<String>() {
        format!("String fast path: {} bytes", s.len())
    } else {
        format!("generic path: {} chars of Debug", format!("{:?}", x).len())
    }
}

fn main() {
    println!("{}", describe!(42));
    println!("{}", describe!("text"));
    println!("{}", describe!(vec![1, 2]));
    println!("{}", describe!(Some(3)));
    println!("{}", fast_len(&String::from("hello")));
    println!("{}", fast_len(&vec!['a', 'b']));
}`,
            output: r`display: 42
display: text
debug:   [1, 2]
debug:   Some(3)
String fast path: 5 bytes
generic path: 10 chars of Debug`,
            experiments: [
              { label: 'Turn on real specialization', find: 'use std::any::Any;', replace: '#![feature(specialization)]\nuse std::any::Any;', explain: 'Feature gates only work on nightly. On stable rustc refuses any #![feature] attribute (E0554).' },
              { label: 'Describe a type with neither trait', find: 'println!("{}", describe!(Some(3)));', replace: 'println!("{}", describe!(Some(3)));\n    struct Opaque;\n    println!("{}", describe!(Opaque));', explain: 'Opaque implements neither Display nor Debug, so neither impl applies and there is no describe method to find (E0599).' },
            ],
          },
        ],
        remember: [
          'Specialization is nightly-only and unsound in general; std uses the safer min_specialization internally.',
          'Overlapping impls are always E0119 on stable.',
          'Autoref specialization works only where types are concrete, typically inside macros.',
          'TypeId or Any checks give zero-cost fast paths for \'static types after monomorphisation.',
        ],
        mistake: {
          bad: r`trait Name { fn name(&self) -> String; }

impl<T: std::fmt::Debug> Name for T {
    fn name(&self) -> String { format!("{:?}", self) }
}
impl Name for String {
    fn name(&self) -> String { self.clone() }
}

fn main() {
    println!("{}", String::from("hi").name());
}`,
          why: 'This is specialization, and stable Rust rejects it: String is Debug, so both impls apply to it (E0119).',
          fix: r`trait Name { fn name(&self) -> String; }

impl Name for String {
    fn name(&self) -> String { self.clone() }
}
impl Name for i32 {
    fn name(&self) -> String { format!("int {}", self) }
}

fn main() {
    println!("{} {}", String::from("hi").name(), 7.name());
}`,
        },
        quiz: { q: 'Why is full specialization still unstable?', options: ['Nobody has implemented it', 'It is unsound when impls differ only by lifetimes', 'It makes compile times worse', 'It conflicts with async'], answer: 1, why: 'Lifetimes are erased before code generation, so impls that differ only in lifetimes can’t be chosen reliably. min_specialization rules those cases out.' },
      },
      {
        id: 'gats-lending',
        title: 'GATs & lending iterators',
        tag: 'generic associated types, type Item<\'a>, where Self: \'a, type families',
        official: 'https://blog.rust-lang.org/2022/10/28/gats-stabilization.html',
        intro: 'A generic associated type (GAT) is an associated type with its own generic parameters, such as `type Item<\'a>`. GATs became stable in Rust 1.65. They let an iterator hand out items that borrow from the iterator itself (a lending iterator), which the ordinary Iterator trait can’t express.',
        points: [
          '`Iterator::next(&mut self) -> Option<Self::Item>`: Item can’t mention the lifetime of that `&mut self`, so items may outlive the next call.',
          'A lending iterator declares `type Item<\'a> where Self: \'a;` and `fn next<\'a>(&\'a mut self) -> Option<Self::Item<\'a>>`.',
          'The price: you can hold only one item at a time, and `for` loops don’t work. Use `while let Some(x) = it.next()`.',
          'The `where Self: \'a` bound is required, so the compiler knows Self outlives the borrow.',
          'GATs can also take type parameters (`type With<U>`), which lets a trait describe a family of containers.',
          'Current limits: traits with GATs aren’t dyn-compatible, and some higher-ranked uses still trip the compiler.',
        ],
        deep: [
          {
            h: 'Iterator vs lending iterator',
            table: {
              head: ['', 'Iterator', 'Lending iterator (GAT)'],
              rows: [
                ['Item type', '`type Item;`', '`type Item<\'a> where Self: \'a;`'],
                ['Items alive at once', 'As many as you like', 'One (it borrows the iterator)'],
                ['for loops, adapters, collect', 'Yes', 'No (write while let)'],
                ['Overlapping &mut windows', 'Impossible', 'Possible'],
                ['Reusing an internal buffer', 'Must allocate per item', 'Hand out &buf each time'],
              ],
            },
            text: [],
          },
          {
            h: 'Where GATs show up in real code',
            text: [
              'Database cursors and parsers that reuse one buffer (`fn next(&mut self) -> Option<&[u8]>`), async traits that return borrowed futures, and “pointer family” abstractions such as `type Pointer<T>` that can be `Rc<T>` or `Arc<T>`.',
              'Before GATs, crates faked this with higher-ranked trait bounds and helper traits. Today the plain syntax works, and crates such as `lending-iterator` add adapters on top of it.',
            ],
          },
        ],
        examples: [
          {
            title: 'Overlapping mutable windows and a container family',
            note: 'A lending iterator over &mut windows (each window overlaps the next), plus a GAT with a type parameter.',
            code: r`trait LendingIterator {
    type Item<'a> where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<Self::Item<'a>>;
}

struct WindowsMut<'s, T> { data: &'s mut [T], pos: usize, size: usize }

impl<'s, T> LendingIterator for WindowsMut<'s, T> {
    type Item<'a> = &'a mut [T] where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<Self::Item<'a>> {
        let end = self.pos + self.size;
        if end > self.data.len() { return None; }
        let w = &mut self.data[self.pos..end];
        self.pos += 1;
        Some(w)
    }
}

// A GAT with a type parameter: "this family's container of U".
trait Family { type With<U>; fn wrap<U>(u: U) -> Self::With<U>; }
struct VecFamily;
struct OptionFamily;
impl Family for VecFamily { type With<U> = Vec<U>; fn wrap<U>(u: U) -> Vec<U> { vec![u] } }
impl Family for OptionFamily { type With<U> = Option<U>; fn wrap<U>(u: U) -> Option<U> { Some(u) } }

fn main() {
    let mut nums = [1, 2, 3, 4, 5];
    let mut it = WindowsMut { data: &mut nums, pos: 0, size: 3 };
    while let Some(w) = it.next() {
        w[2] += w[0];   // each window overlaps the next one
    }
    println!("{:?}", nums);

    let v: Vec<&str> = VecFamily::wrap("x");
    let o: Option<u8> = OptionFamily::wrap(7);
    println!("{:?} {:?}", v, o);
}`,
            output: r`[1, 2, 4, 6, 9]
["x"] Some(7)`,
            experiments: [
              { label: 'Hold two windows at once', find: 'while let Some(w) = it.next() {\n        w[2] += w[0];   // each window overlaps the next one\n    }', replace: 'let a = it.next().unwrap();\n    let b = it.next().unwrap();\n    a[0] += b[0];', explain: 'Each item borrows the iterator mutably, so the second next() call conflicts with the first window, which is still alive (E0499). That restriction is what makes overlapping windows safe.' },
              { label: 'Drop the where clause', find: "type Item<'a> where Self: 'a;", replace: "type Item<'a>;", explain: 'The compiler insists on where Self: \'a: without it an impl could name Item<\'a> for a lifetime that Self doesn’t outlive.' },
            ],
          },
        ],
        remember: [
          'GAT = associated type with its own parameters: type Item<\'a>, type With<U>.',
          'A lending iterator’s items borrow the iterator, so only one item can be alive at a time.',
          'Write where Self: \'a on lifetime GATs; the compiler requires it.',
          'Lending iterators don’t work with for loops; use while let.',
        ],
        mistake: {
          bad: r`struct Lines { buf: String }

impl Iterator for Lines {
    type Item = &str;
    fn next(&mut self) -> Option<&str> { Some(&self.buf) }
}

fn main() {
    let mut l = Lines { buf: String::from("hello") };
    println!("{:?}", l.next());
}`,
          why: 'Iterator::Item can’t borrow from the iterator, so there is no lifetime to put on &str (E0106). You need a lending iterator.',
          fix: r`trait Lending {
    type Item<'a> where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<Self::Item<'a>>;
}

struct Lines { buf: String, done: bool }

impl Lending for Lines {
    type Item<'a> = &'a str where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<&'a str> {
        if self.done { None } else { self.done = true; Some(&self.buf) }
    }
}

fn main() {
    let mut l = Lines { buf: String::from("hello"), done: false };
    while let Some(s) = l.next() { println!("{s}"); }
}`,
        },
        quiz: { q: 'What can a lending iterator do that Iterator can’t?', options: ['Run in parallel', 'Return items that borrow from the iterator itself', 'Be used in for loops', 'Avoid generics'], answer: 1, why: 'Its Item<\'a> is tied to the &\'a mut self borrow, so items may point into the iterator’s own buffer, as long as you hold one at a time.' },
      },
      {
        id: 'const-eval',
        title: 'const fn, const generics & compile-time evaluation',
        tag: 'const fn limits, const items, inline const, [T; N], post-monomorphisation asserts',
        official: REF + 'const_eval.html',
        intro: 'Rust can run a growing subset of ordinary code at compile time: `const fn` functions, `const` items, array lengths and generic parameters like `N` in `[T; N]`. Done well, this turns lookup tables, sizes and checks into constants with zero runtime cost.',
        points: [
          '`const fn` can be called at compile time (in a const, static or array length) and also at runtime like a normal function.',
          'Inside const fn: `if`, `match`, `loop`/`while`, `let mut`, references, and calls to other const fns. Not allowed: heap allocation, trait method calls (except a few built-ins), floating-point in older versions, or I/O.',
          'Const generics: `struct Matrix<const R: usize, const C: usize>`. Stable parameter kinds are integers, `bool` and `char`.',
          '`const { ... }` blocks (stable since 1.79) force evaluation at compile time in any expression position.',
          'An associated const with `assert!` inside, used from a function, gives a compile-time check per instantiation (a post-monomorphisation error).',
          'Not stable yet: generic const expressions such as `[T; N + 1]` (`generic_const_exprs`), and const trait methods.',
        ],
        deep: [
          {
            h: 'const vs static vs let',
            table: {
              head: ['', 'const', 'static', 'let'],
              rows: [
                ['Evaluated', 'At compile time, inlined at each use', 'At compile time, one memory location', 'At runtime'],
                ['Has an address?', 'No, each use is a fresh copy', 'Yes, \'static', 'Yes, on the stack'],
                ['Mutable?', 'Never', '`static mut` (unsafe) or interior mutability', 'With mut'],
                ['Good for', 'Numbers, sizes, small tables', 'Big tables, global state', 'Everything else'],
              ],
            },
            text: [],
          },
          {
            h: 'The limits you will hit',
            text: [
              'Generic parameters can’t be used in expressions on the type level yet: `fn split<const N: usize>() -> ([u8; N / 2], [u8; N / 2])` is rejected on stable. The usual workarounds are two separate parameters, a trait with an associated const, or a runtime slice.',
              'Calling trait methods (`impl Add`, `Default::default()`) inside const fn is not stable, so const code uses inherent methods and plain loops. `for` loops call `IntoIterator`, a trait, which is why const code writes `while i < N`.',
            ],
          },
        ],
        examples: [
          {
            title: 'Tables, matrices and checks at compile time',
            note: 'A Fibonacci number and a squares table computed by the compiler, a const-generic transpose that changes the type’s shape, and a power-of-two check that fails at compile time.',
            code: r`const fn fib(n: u32) -> u64 {
    let (mut a, mut b) = (0u64, 1u64);
    let mut i = 0;
    while i < n { let t = a + b; a = b; b = t; i += 1; }
    a
}
const FIB_50: u64 = fib(50);

const fn make_table<const N: usize>() -> [u32; N] {
    let mut t = [0u32; N];
    let mut i = 0;
    while i < N { t[i] = (i * i) as u32; i += 1; }
    t
}
static SQUARES: [u32; 8] = make_table::<8>();

struct Matrix<const R: usize, const C: usize>([[i32; C]; R]);
impl<const R: usize, const C: usize> Matrix<R, C> {
    fn transpose(&self) -> Matrix<C, R> {
        let mut out = [[0; R]; C];
        for r in 0..R { for c in 0..C { out[c][r] = self.0[r][c]; } }
        Matrix(out)
    }
}

struct Ring<const N: usize> { data: [u8; N] }
impl<const N: usize> Ring<N> {
    const CHECK: () = assert!(N.is_power_of_two(), "Ring size must be a power of two");
    fn new() -> Self { let () = Self::CHECK; Ring { data: [0; N] } }
    fn mask(&self) -> usize { N - 1 }
}

fn main() {
    println!("fib(50) = {FIB_50}");
    println!("squares = {:?}", SQUARES);
    let m = Matrix([[1, 2, 3], [4, 5, 6]]);
    let t = m.transpose();
    println!("transposed = {:?}", t.0);
    let ring = Ring::<16>::new();
    println!("ring len {} mask {:#x}", ring.data.len(), ring.mask());
    let x = const { 3 * 7 };
    println!("inline const = {x}");
}`,
            output: r`fib(50) = 12586269025
squares = [0, 1, 4, 9, 16, 25, 36, 49]
transposed = [[1, 4], [2, 5], [3, 6]]
ring len 16 mask 0xf
inline const = 21`,
            experiments: [
              { label: 'Use a ring size of 12', find: 'Ring::<16>::new()', replace: 'Ring::<12>::new()', explain: 'Ring::<12>::CHECK is evaluated when new() is instantiated for 12, and the assert fails during compilation (E0080). The check costs nothing at runtime.' },
              { label: 'Expect the wrong shape', find: 'let t = m.transpose();', replace: 'let t: Matrix<2, 3> = m.transpose();', explain: 'Transposing a 2×3 matrix gives Matrix<3, 2>. The dimensions are part of the type, so the mismatch is a compile error (E0308).' },
              { label: 'Call a non-const function in a const', find: 'const FIB_50: u64 = fib(50);', replace: 'const FIB_50: u64 = fib(50) + String::from("7").len() as u64;', explain: 'String::from allocates and isn’t a const fn, so it can’t run at compile time (E0015).' },
            ],
          },
        ],
        remember: [
          'const fn runs at compile time when used in a const context, and as normal code otherwise.',
          'Use while loops in const fn: for loops need a trait (IntoIterator).',
          'const items are copied into each use; static items have one address.',
          'An assert! in an associated const gives a compile-time check per generic instantiation.',
        ],
        mistake: {
          bad: r`fn main() {
    let n = 3;
    let zeros = [0u8; n];
    println!("{:?}", zeros);
}`,
          why: 'An array length must be known at compile time, and n is a runtime variable (E0435).',
          fix: r`fn main() {
    const N: usize = 3;
    let zeros = [0u8; N];
    println!("{:?}", zeros);
}`,
        },
        quiz: { q: 'Why does const code use while loops instead of for loops?', options: ['for is slower', 'for calls IntoIterator, a trait method, which const fn can’t call yet', 'while is the only loop in Rust', 'Style preference'], answer: 1, why: 'A for loop desugars to IntoIterator::into_iter and Iterator::next, which are trait methods. Calling trait methods in const fn is not stable yet.' },
      },
      {
        id: 'type-level',
        title: 'Type-level programming',
        tag: 'zero-sized types, PhantomData, type-level numbers and booleans, units of measure',
        official: 'https://doc.rust-lang.org/std/marker/struct.PhantomData.html',
        intro: 'Traits with associated types and consts form a small language that runs inside the compiler. You can encode numbers, booleans and units in types, compute with them during type checking, and pay nothing at runtime, because the types carrying them are zero-sized.',
        points: [
          'A zero-sized type (ZST) such as `struct Meters;` or `PhantomData<T>` takes no memory but carries information in its type.',
          '`PhantomData<T>` marks a type parameter as “used” and tells the compiler how T relates to the struct for variance and drop check.',
          'Associated types act as type-level functions: `<A as AddNat<B>>::Sum` computes a type.',
          'Associated consts let you read type-level values back as runtime numbers.',
          'Units of measure as phantom types stop meters being added to seconds, at zero runtime cost.',
          'Use this sparingly. Error messages get long, and const generics now cover most numeric cases, as `typenum`-style crates did in the past.',
        ],
        deep: [
          {
            h: 'Patterns and where they’re used',
            table: {
              head: ['Pattern', 'Example', 'Real-world use'],
              rows: [
                ['Phantom unit / tag', '`Qty<Meters>`', 'uom crate, ID types (`Id<User>`)'],
                ['Typestate', '`Connection<Open>`', 'Builders, protocol states, embedded HAL pins'],
                ['Type-level numbers', '`Succ<Succ<Zero>>`', 'typenum (pre-const-generics), nalgebra'],
                ['Type-level booleans', '`Config<True>`', 'Compile-time feature switches'],
                ['Sealed marker traits', '`trait Mode: sealed::Sealed`', 'Closing a set of allowed types'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Numbers, units and switches in the type system',
            note: 'Peano numbers added by the trait solver, meters and seconds that can’t mix, and a compile-time logging switch. Every marker type is zero bytes.',
            code: r`use std::marker::PhantomData;
use std::ops::Add;

// Type-level natural numbers.
struct Zero;
struct Succ<N>(PhantomData<N>);
trait Nat { const VALUE: u32; }
impl Nat for Zero { const VALUE: u32 = 0; }
impl<N: Nat> Nat for Succ<N> { const VALUE: u32 = N::VALUE + 1; }

// Type-level addition, computed by the trait solver.
trait AddNat<B> { type Sum; }
impl<B> AddNat<B> for Zero { type Sum = B; }
impl<A: AddNat<B>, B> AddNat<B> for Succ<A> { type Sum = Succ<A::Sum>; }

type One = Succ<Zero>;
type Two = Succ<One>;
type Three = <One as AddNat<Two>>::Sum;

// Units of measure with no runtime cost.
#[derive(Debug, Clone, Copy)]
struct Qty<U> { v: f64, _u: PhantomData<U> }
#[derive(Debug, Clone, Copy)] struct Meters;
#[derive(Debug, Clone, Copy)] struct Seconds;
fn qty<U>(v: f64) -> Qty<U> { Qty { v, _u: PhantomData } }
impl<U> Add for Qty<U> {
    type Output = Qty<U>;
    fn add(self, o: Self) -> Self { qty(self.v + o.v) }
}

// Type-level booleans choose behaviour at compile time.
trait Bool { const NAME: &'static str; }
struct True;
struct False;
impl Bool for True { const NAME: &'static str = "on"; }
impl Bool for False { const NAME: &'static str = "off"; }
struct Config<Logging: Bool>(PhantomData<Logging>);
impl<L: Bool> Config<L> {
    fn describe(&self) -> String { format!("logging {}", L::NAME) }
}

fn main() {
    println!("Three = {}", <Three as Nat>::VALUE);
    let d = qty::<Meters>(3.0) + qty::<Meters>(4.5);
    println!("distance = {} m, Qty size = {} bytes", d.v, std::mem::size_of::<Qty<Meters>>());
    let _t = qty::<Seconds>(1.0);
    println!("{}", Config::<True>(PhantomData).describe());
    println!("{}", Config::<False>(PhantomData).describe());
    println!("marker sizes: {} {}", std::mem::size_of::<Two>(), std::mem::size_of::<Config<True>>());
}`,
            output: r`Three = 3
distance = 7.5 m, Qty size = 8 bytes
logging on
logging off
marker sizes: 0 0`,
            experiments: [
              { label: 'Add meters to seconds', find: 'let _t = qty::<Seconds>(1.0);', replace: 'let _t = qty::<Seconds>(1.0) + qty::<Meters>(1.0);', explain: 'Add is implemented only for Qty<U> + Qty<U> with the same U. Mixing units is a type mismatch (E0308), caught before the program runs.' },
              { label: 'Use a type that isn’t a Bool', find: 'Config::<False>(PhantomData)', replace: 'Config::<Meters>(PhantomData)', explain: 'Config requires Logging: Bool, and Meters doesn’t implement it (E0277). Trait bounds restrict which types are valid “values” here.' },
            ],
          },
        ],
        remember: [
          'Zero-sized types carry information in the type, not in memory.',
          'PhantomData<T> uses an otherwise unused type parameter and sets variance and drop-check behaviour.',
          'Associated types compute types; associated consts read type-level values back.',
          'Prefer const generics for numbers; keep type-level tricks for units, states and markers.',
        ],
        mistake: {
          bad: r`struct Id<T> { raw: u64 }

struct User;

fn main() {
    let id: Id<User> = Id { raw: 7 };
    println!("{}", id.raw);
}`,
          why: 'T is declared but never used in a field, and Rust rejects unused type parameters (E0392) because it can’t work out variance or drop behaviour for them.',
          fix: r`use std::marker::PhantomData;

struct Id<T> { raw: u64, _t: PhantomData<T> }

struct User;

fn main() {
    let id: Id<User> = Id { raw: 7, _t: PhantomData };
    println!("{}", id.raw);
}`,
        },
        quiz: { q: 'How many bytes does PhantomData<String> take?', options: ['24', '8', '0', 'It depends on the String'], answer: 2, why: 'PhantomData is a zero-sized marker. It only affects type checking, variance and drop check.' },
      },
      {
        id: 'self-referential',
        title: 'Advanced lifetimes & self-referential structs',
        tag: 'why you can’t borrow your own field, offsets, owner/view split, arenas, ouroboros, self_cell',
        official: 'https://doc.rust-lang.org/std/pin/index.html',
        intro: 'Sooner or later you will want a struct that owns a String and also keeps `&str` slices into it. Safe Rust can’t express that directly: moving the struct would move the String’s owner while the slices still point at it. There are several good designs instead, and choosing one is a mark of Rust experience.',
        points: [
          'A struct can’t hold a reference into its own field, because there is no lifetime to name and a move would leave the reference pointing at the old location.',
          'Store offsets or indices instead of references, and turn them into `&str` on demand. This is the simplest fix and often the fastest.',
          'Split the owner and the view into two values: `let text = load(); let doc = Doc::parse(&text);`.',
          'Use shared ownership (`Rc<str>`/`Arc<str>`) or an arena so that “references” are cheap handles.',
          'When you truly need one self-contained value, crates like `self_cell` and `ouroboros` wrap the unsafe code. `Pin` plus raw pointers is the do-it-yourself version.',
          '`Box::leak` gives `&\'static` data for things that live as long as the program, such as configuration loaded once.',
        ],
        deep: [
          {
            h: 'Picking a design',
            table: {
              head: ['Design', 'Unsafe?', 'Can move freely?', 'Good for'],
              rows: [
                ['Offsets / indices', 'No', 'Yes', 'Parsers, tokenizers, text spans'],
                ['Owner + view (two values)', 'No', 'The view borrows the owner', 'Short-lived processing'],
                ['Rc<str> / Arc<str> pieces', 'No', 'Yes', 'Shared substrings, caches'],
                ['Arena (bumpalo, typed-arena)', 'No for users', 'The arena stays put', 'ASTs, graphs, compilers'],
                ['self_cell / ouroboros', 'Hidden inside the crate', 'Yes (the data is boxed)', 'Owner plus parsed borrowing view'],
                ['Pin + raw pointers', 'Yes', 'No, it is pinned', 'Futures, intrusive lists'],
                ['Box::leak', 'No', '&\'static, never freed', 'Program-wide config'],
            ],
            },
            text: [],
          },
          {
            h: 'With a crate (not runnable here)',
            run: false,
            code: r`use self_cell::self_cell;

struct Ast<'a> { tokens: Vec<&'a str> }

self_cell!(
    struct Document {
        owner: String,
        #[covariant]
        dependent: Ast,
    }
);

fn main() {
    let doc = Document::new("let x = 1".to_string(), |s| Ast { tokens: s.split(' ').collect() });
    println!("{:?}", doc.borrow_dependent().tokens);   // owner and view travel together
}`,
            text: ['The macro boxes the owner so its address never changes, then builds the dependent value from a reference to it. The unsafe code is reviewed once, inside the crate.'],
          },
        ],
        examples: [
          {
            title: 'Three safe designs instead of a self-reference',
            note: 'Offsets that survive moves, an owner with a separate borrowing view, and a leaked \'static config.',
            code: r`// Design 1: store offsets, not references.
struct Parsed { text: String, words: Vec<(usize, usize)> }
impl Parsed {
    fn new(text: String) -> Self {
        let mut words = Vec::new();
        let mut start = None;
        for (i, c) in text.char_indices() {
            match (c.is_whitespace(), start) {
                (false, None) => start = Some(i),
                (true, Some(s)) => { words.push((s, i)); start = None; }
                _ => {}
            }
        }
        if let Some(s) = start { words.push((s, text.len())); }
        Parsed { text, words }
    }
    fn word(&self, i: usize) -> &str { let (a, b) = self.words[i]; &self.text[a..b] }
}

// Design 2: an owner and a borrowing view, as two values.
struct View<'a> { first: &'a str, rest: Vec<&'a str> }
fn view(text: &str) -> View<'_> {
    let mut it = text.split_whitespace();
    View { first: it.next().unwrap_or(""), rest: it.collect() }
}

// Design 3: leak once to get &'static (for data that lives for the whole program).
fn leak_config(s: String) -> &'static str { Box::leak(s.into_boxed_str()) }

fn main() {
    let p = Parsed::new(String::from("ownership makes moves safe"));
    println!("{} words, third = {:?}", p.words.len(), p.word(2));
    let moved = p;   // moving is fine: the offsets stay valid
    println!("after the move: {:?}", moved.word(0));

    let owner = String::from("borrowed views stay cheap");
    let v = view(&owner);
    println!("first = {:?}, rest = {:?}", v.first, v.rest);

    let cfg: &'static str = leak_config(String::from("mode=fast"));
    println!("config = {cfg}");
}`,
            output: r`4 words, third = "moves"
after the move: "ownership"
first = "borrowed", rest = ["views", "stay", "cheap"]
config = mode=fast`,
            experiments: [
              { label: 'Try a real self-reference', find: 'struct View<\'a> { first: &\'a str, rest: Vec<&\'a str> }', replace: 'struct View<\'a> { first: &\'a str, rest: Vec<&\'a str> }\nstruct SelfRef<\'a> { text: String, first: &\'a str }\nfn make<\'a>() -> SelfRef<\'a> {\n    let text = String::from("hi there");\n    let first = &text[..2];\n    SelfRef { text, first }\n}', explain: 'text is moved into the struct while first still borrows it, so the borrow checker refuses (cannot move out of text because it is borrowed). That is the self-reference problem in one line.' },
              { label: 'Drop the owner while the view lives', find: 'println!("first = {:?}, rest = {:?}", v.first, v.rest);', replace: 'drop(owner);\n    println!("first = {:?}, rest = {:?}", v.first, v.rest);', explain: 'The view borrows owner, so owner can’t be dropped or moved until the view’s last use (E0505).' },
            ],
          },
        ],
        remember: [
          'A struct can’t safely borrow its own field: a move would leave the borrow pointing at the old location.',
          'Offsets and indices are the simplest self-reference replacement, and they survive moves.',
          'Keep the owner and the borrowing view as two values when you can.',
          'Reach for self_cell or ouroboros, or Pin, only when one self-contained value is really required.',
        ],
        mistake: {
          bad: r`fn first_word() -> &str {
    let s = String::from("hello world");
    s.split(' ').next().unwrap()
}

fn main() {
    println!("{}", first_word());
}`,
          why: 'The returned &str would point into s, which is freed when the function returns. There is nothing for the lifetime to refer to (E0106).',
          fix: r`fn first_word() -> String {
    let s = String::from("hello world");
    s.split(' ').next().unwrap().to_string()
}

fn main() {
    println!("{}", first_word());
}`,
        },
        quiz: { q: 'Which design lets a parsed document move freely without unsafe code?', options: ['Storing &str slices into its own String', 'Storing (start, end) offsets into its own String', 'Storing raw pointers', 'It is impossible'], answer: 1, why: 'Offsets don’t point anywhere by themselves, so moving the struct keeps them valid. You rebuild &str slices from them when needed.' },
      },
      {
        id: 'async-traits',
        title: 'Async fn in traits & dyn async',
        tag: 'async fn in traits (1.75), RPITIT, Send bounds, boxing for dyn, async closures',
        official: 'https://blog.rust-lang.org/2023/12/21/async-fn-rpit-in-traits.html',
        intro: 'Since Rust 1.75 you can write `async fn` directly in traits, and it works with generics. Using such a trait as `dyn Trait` is still not possible, because each impl returns a differently sized future. This lesson shows the static and dynamic options, including the boxing pattern that the `async-trait` crate generates for you.',
        points: [
          '`async fn get(&self) -> T` in a trait means `fn get(&self) -> impl Future<Output = T>`, a return-position impl Trait in a trait (RPITIT).',
          'Generic code (`fn f<S: Store>(s: &S)`) gets zero-cost static dispatch.',
          'Traits with async fn aren’t dyn-compatible: the future types differ per impl and have no fixed size.',
          'For dyn, return `Pin<Box<dyn Future<Output = T> + Send + \'a>>`. That is what `#[async_trait]` writes for you.',
          'Spawning on a multi-threaded runtime needs Send futures. Write `fn get(&self) -> impl Future<Output = T> + Send` in the trait, or use the `trait_variant` crate.',
          'Async closures (`async || {}`) and the `AsyncFn` traits are stable since 1.85.',
        ],
        deep: [
          {
            h: 'Your options',
            table: {
              head: ['Approach', 'dyn?', 'Allocation per call', 'Send control'],
              rows: [
                ['async fn in trait', 'No', 'None', 'Callers can’t require Send'],
                ['-> impl Future<Output = T> + Send', 'No', 'None', 'Yes, declared in the trait'],
                ['-> Pin<Box<dyn Future + Send + \'a>> (by hand)', 'Yes', 'One Box', 'Yes'],
                ['#[async_trait] crate', 'Yes', 'One Box', 'Send by default, ?Send to opt out'],
                ['Enum of the implementations', 'No dyn needed', 'None', 'Yes'],
              ],
            },
            text: [],
          },
          {
            h: 'The async_trait crate (not runnable here)',
            run: false,
            code: r`use async_trait::async_trait;

#[async_trait]
trait Store {
    async fn get(&self, key: &str) -> Option<String>;
}

// Expands to roughly:
// fn get<'a>(&'a self, key: &'a str)
//     -> Pin<Box<dyn Future<Output = Option<String>> + Send + 'a>>;

async fn use_any(stores: &[Box<dyn Store>]) {
    for s in stores { let _ = s.get("k").await; }
}`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'Static and dynamic async traits, with a tiny executor',
            note: 'block_on polls a future until it is ready, enough for futures that never wait. The first trait uses async fn; the second boxes its future so it can be used as dyn.',
            code: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll, Waker};

fn block_on<F: Future>(fut: F) -> F::Output {
    let mut fut = std::pin::pin!(fut);
    let mut cx = Context::from_waker(Waker::noop());
    loop {
        if let Poll::Ready(v) = fut.as_mut().poll(&mut cx) { return v; }
    }
}

// Static dispatch: async fn in a trait (stable since 1.75).
trait Store {
    async fn get(&self, key: &str) -> Option<String>;
}
struct MemStore(Vec<(&'static str, &'static str)>);
impl Store for MemStore {
    async fn get(&self, key: &str) -> Option<String> {
        self.0.iter().find(|(k, _)| *k == key).map(|(_, v)| v.to_string())
    }
}
async fn lookup<S: Store>(s: &S, k: &str) -> String {
    s.get(k).await.unwrap_or_else(|| "<missing>".into())
}

// Dynamic dispatch: box the future so every impl returns the same type.
trait DynStore {
    fn get<'a>(&'a self, key: &'a str) -> Pin<Box<dyn Future<Output = Option<String>> + 'a>>;
}
impl DynStore for MemStore {
    fn get<'a>(&'a self, key: &'a str) -> Pin<Box<dyn Future<Output = Option<String>> + 'a>> {
        Box::pin(async move { Store::get(self, key).await })
    }
}

fn main() {
    let s = MemStore(vec![("lang", "rust"), ("year", "2015")]);
    println!("{}", block_on(lookup(&s, "lang")));
    println!("{}", block_on(lookup(&s, "color")));
    let stores: Vec<Box<dyn DynStore>> = vec![Box::new(MemStore(vec![("a", "1")])), Box::new(s)];
    for st in &stores {
        println!("{:?}", block_on(st.get("a")));
    }
}`,
            output: r`rust
<missing>
Some("1")
None`,
            experiments: [
              { label: 'Use the async-fn trait as dyn', find: 'let stores: Vec<Box<dyn DynStore>>', replace: 'let _nope: Box<dyn Store> = Box::new(MemStore(vec![]));\n    let stores: Vec<Box<dyn DynStore>>', explain: 'Store has an async fn, so each impl returns its own unnamed future type. A vtable can’t describe that, and the trait is not dyn-compatible (E0038).' },
              { label: 'Forget .await', find: 's.get(k).await.unwrap_or_else', replace: 's.get(k).unwrap_or_else', explain: 'Without .await you have a future, not an Option, and futures have no unwrap_or_else method (E0599). Calling an async fn only builds the future.' },
            ],
          },
        ],
        remember: [
          'async fn in a trait = a method returning impl Future; static dispatch only.',
          'For dyn, return Pin<Box<dyn Future + Send + \'a>> by hand or with #[async_trait].',
          'Declare + Send in the trait when futures must be spawnable on a multi-threaded runtime.',
          'Calling an async fn does nothing until the future is awaited or polled.',
        ],
        mistake: {
          bad: r`async fn answer() -> u32 { 42 }

fn main() {
    let x: u32 = answer();
    println!("{x}");
}`,
          why: 'answer() returns a future, not a u32 (E0308). Something has to poll it, either .await inside async code or an executor’s block_on.',
          fix: r`use std::future::Future;
use std::task::{Context, Poll, Waker};

async fn answer() -> u32 { 42 }

fn block_on<F: Future>(f: F) -> F::Output {
    let mut f = std::pin::pin!(f);
    let mut cx = Context::from_waker(Waker::noop());
    loop { if let Poll::Ready(v) = f.as_mut().poll(&mut cx) { return v; } }
}

fn main() {
    let x: u32 = block_on(answer());
    println!("{x}");
}`,
        },
        quiz: { q: 'Why can’t a trait with an async fn be used as dyn Trait?', options: ['async is unstable', 'Each impl returns a different, unsized future type that a vtable can’t describe', 'dyn doesn’t support &self', 'Futures aren’t Send'], answer: 1, why: 'The return type is an anonymous future per impl. Boxing it as Pin<Box<dyn Future>> gives every impl one common return type.' },
      },
    ],
  },
];
