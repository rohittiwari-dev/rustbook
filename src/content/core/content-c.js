// Expert corner: type-driven design, advanced generics, memory layout,
// unsafe, FFI, the ecosystem, a full CLI project and idioms. Same shape as
// content-a.js (examples carry their real output, checked by
// scripts/verify.mjs); deep sections and experiments are inline.
const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const partsC = [
  {
    part: 'Expert corner',
    lessons: [
      {
        id: 'type-patterns',
        title: 'Type-driven design',
        tag: 'newtype, PhantomData, typestate, sealed traits',
        official: 'https://rust-unofficial.github.io/patterns/patterns/behavioural/newtype.html',
        intro: 'The best Rust code lets the compiler catch mistakes in your business logic, not just in memory use. Wrap raw numbers in meaningful types, encode “has this been validated?” or “is a URL set yet?” in the type itself, and whole categories of bugs become compile errors, at zero runtime cost.',
        points: [
          'Newtype: struct UserId(u64). Same machine code as a u64, but it can’t be mixed up with an OrderId.',
          'Parse, don’t validate: check input once in a constructor, then let the type prove it is valid everywhere else.',
          'PhantomData<T> lets a type carry a type parameter it doesn’t store, such as Id<User> vs Id<Order>.',
          'Typestate: put the state in a type parameter (Builder<NoUrl> → Builder<HasUrl>) so calling methods in the wrong order doesn’t compile.',
          'Sealed traits: a public trait that outside crates can use but not implement.',
          'All of these are zero-sized or zero-cost: the checks vanish after compilation.',
        ],
        deep: [
          {
            h: 'Parse, don’t validate',
            text: [
              'If a function takes a `String` called email, every caller and every callee has to wonder whether it was checked. Make an `Email` type whose only constructor validates, and keep its field private inside a module. Now any function taking `&Email` knows, without checking, that it holds a real address. The validation happens exactly once, at the edge of your program.',
            ],
            code: r`mod email {
    #[derive(Debug, Clone)]
    pub struct Email(String); // private field: only parse() can build one

    impl Email {
        pub fn parse(s: &str) -> Result<Email, String> {
            let s = s.trim();
            match s.split_once('@') {
                Some((user, domain)) if !user.is_empty() && domain.contains('.') => Ok(Email(s.to_lowercase())),
                _ => Err(format!("{s:?} is not an email address")),
            }
        }
        pub fn as_str(&self) -> &str { &self.0 }
        pub fn domain(&self) -> &str { self.0.split_once('@').map(|(_, d)| d).unwrap_or("") }
    }
}

use email::Email;

fn send_welcome(to: &Email) -> String {
    format!("welcome mail -> {} (domain {})", to.as_str(), to.domain())
}

fn main() {
    for raw in ["Ana@Example.com", "not-an-email", "bo@localhost"] {
        match Email::parse(raw) {
            Ok(e) => println!("{}", send_welcome(&e)),
            Err(msg) => println!("rejected: {msg}"),
        }
    }
}`,
          },
          {
            h: 'PhantomData: a tag without a value',
            text: [
              'Rust rejects a type parameter that no field uses. `PhantomData<T>` is a zero-sized field that says “act as if I contain a T”. Here it lets `Id<User>` and `Id<Order>` be different types while both are just a `u64` in memory.',
              'Notice the hand-written `Clone` and `Copy`: `#[derive(Clone)]` would require `T: Clone`, but `User` itself never needs to be cloned to copy its id.',
            ],
            code: r`use std::marker::PhantomData;

struct Id<T> {
    raw: u64,
    _of: PhantomData<T>,
}

impl<T> Id<T> {
    fn new(raw: u64) -> Self { Id { raw, _of: PhantomData } }
}
impl<T> Clone for Id<T> { fn clone(&self) -> Self { *self } }
impl<T> Copy for Id<T> {}

struct User;
struct Order;

fn load_user(id: Id<User>) -> String { format!("user {}", id.raw) }

fn main() {
    let u: Id<User> = Id::new(1);
    let o: Id<Order> = Id::new(1);
    println!("{}", load_user(u));
    println!("same number, different types: {} and {}", u.raw, o.raw);
    println!("size of Id<User>: {} bytes", std::mem::size_of::<Id<User>>());
}`,
          },
          {
            h: 'Sealed traits',
            text: [
              'Sometimes you want people to use a trait in bounds but not implement it themselves, so you can add methods later without breaking anyone. Make it require a supertrait that lives in a private module. Outside code can name `Format` but can never satisfy `sealed::Sealed`.',
            ],
            code: r`mod format {
    mod sealed {
        pub trait Sealed {}
    }

    pub trait Format: sealed::Sealed {
        fn ext(&self) -> &'static str;
    }

    pub struct Json;
    pub struct Toml;
    impl sealed::Sealed for Json {}
    impl sealed::Sealed for Toml {}
    impl Format for Json { fn ext(&self) -> &'static str { "json" } }
    impl Format for Toml { fn ext(&self) -> &'static str { "toml" } }
}

use format::{Format, Json, Toml};

fn save(name: &str, f: &impl Format) -> String {
    format!("{name}.{}", f.ext())
}

fn main() {
    println!("{} {}", save("config", &Json), save("Cargo", &Toml));
}`,
          },
        ],
        examples: [
          {
            title: 'Units and ids that can’t be mixed up',
            note: 'Meters and Feet are both an f64 inside, but the compiler keeps them apart. From<Feet> for Meters is the one sanctioned way across.',
            code: r`use std::ops::Add;

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
struct Meters(f64);

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
struct Feet(f64);

impl From<Feet> for Meters {
    fn from(f: Feet) -> Meters {
        Meters(f.0 * 0.3048)
    }
}

impl Add for Meters {
    type Output = Meters;
    fn add(self, o: Meters) -> Meters {
        Meters(self.0 + o.0)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
struct UserId(u64);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
struct OrderId(u64);

fn cancel(order: OrderId, by: UserId) -> String {
    format!("order #{} cancelled by user #{}", order.0, by.0)
}

fn main() {
    let runway = Meters(1200.0);
    let extra: Meters = Feet(1000.0).into();
    let total = runway + extra;
    println!("total runway: {:.1} m", total.0);
    println!("longer than 1.5 km? {}", total > Meters(1500.0));

    let user = UserId(7);
    let order = OrderId(1042);
    println!("{}", cancel(order, user));
    println!("UserId is {} bytes, same as u64", std::mem::size_of::<UserId>());
}`,
            output: r`total runway: 1504.8 m
longer than 1.5 km? true
order #1042 cancelled by user #7
UserId is 8 bytes, same as u64`,
            experiments: [
              { label: 'Swap the arguments', find: 'println!("{}", cancel(order, user));', replace: 'println!("{}", cancel(user, order));', explain: 'With plain u64s this bug would compile and cancel the wrong order. With newtypes it’s two “mismatched types” errors.' },
              { label: 'Add feet to metres directly', find: 'let total = runway + extra;', replace: 'let total = runway + Feet(1000.0);', explain: 'Add is only implemented for Meters + Meters. Converting explicitly with .into() is the only way, which is exactly what you want after the Mars Climate Orbiter.' },
            ],
          },
          {
            title: 'A typestate request builder',
            note: 'send() exists only on RequestBuilder<HasUrl>, and url() only on RequestBuilder<NoUrl>. Forgetting the URL, or setting it twice, is a compile error. The state markers take zero bytes.',
            code: r`use std::marker::PhantomData;

struct NoUrl;
struct HasUrl;

struct RequestBuilder<State> {
    url: String,
    headers: Vec<(String, String)>,
    _state: PhantomData<State>,
}

impl RequestBuilder<NoUrl> {
    fn new() -> Self {
        RequestBuilder { url: String::new(), headers: Vec::new(), _state: PhantomData }
    }
    fn url(self, url: &str) -> RequestBuilder<HasUrl> {
        RequestBuilder { url: url.to_string(), headers: self.headers, _state: PhantomData }
    }
}

impl<S> RequestBuilder<S> {
    fn header(mut self, k: &str, v: &str) -> Self {
        self.headers.push((k.to_string(), v.to_string()));
        self
    }
}

impl RequestBuilder<HasUrl> {
    fn send(&self) -> String {
        let hs: Vec<String> = self.headers.iter().map(|(k, v)| format!("{k}: {v}")).collect();
        format!("GET {} [{}]", self.url, hs.join(", "))
    }
}

fn main() {
    let req = RequestBuilder::new()
        .header("Accept", "text/plain")
        .url("https://example.com")
        .header("User-Agent", "rustsketch");
    println!("{}", req.send());
    println!("size of the state marker: {}", std::mem::size_of::<PhantomData<HasUrl>>());
}`,
            output: r`GET https://example.com [Accept: text/plain, User-Agent: rustsketch]
size of the state marker: 0`,
            experiments: [
              { label: 'Send without a URL', find: '        .url("https://example.com")\n', replace: '', explain: 'The builder is still RequestBuilder<NoUrl>, which has no send() method. The bug is caught before the program ever runs.' },
              { label: 'Set the URL twice', find: '.header("User-Agent", "rustsketch");', replace: '.header("User-Agent", "rustsketch")\n        .url("https://other.com");', explain: 'url() is only defined for NoUrl, so a second call doesn’t exist on RequestBuilder<HasUrl>.' },
            ],
          },
        ],
        remember: [
          'Newtype = meaning + type safety for free',
          'Validate once in a constructor; private fields keep it honest',
          'PhantomData<T> tags a type with T at zero cost',
          'Typestate: wrong-order calls become missing methods',
        ],
        mistake: {
          bad: r`fn transfer(from: u64, to: u64, cents: u64) { /* … */ }
transfer(amount, alice, bob);   // compiles!`,
          why: 'Three u64 parameters can be passed in any order and the compiler can’t help. The bug ships.',
          fix: r`struct AccountId(u64);
struct Cents(u64);
fn transfer(from: AccountId, to: AccountId, amount: Cents) { /* … */ }`,
        },
        quiz: {
          q: 'How much memory does PhantomData<T> take?',
          options: ['The size of T', 'One pointer', 'Zero bytes', 'One byte'],
          answer: 2,
          why: 'PhantomData is a zero-sized marker. It only exists for the type checker and disappears from the compiled program.',
        },
      },
      {
        id: 'advanced-generics',
        title: 'Advanced generics',
        tag: 'const generics, GATs, ?Sized, where clauses',
        official: 'https://doc.rust-lang.org/reference/items/generics.html',
        intro: 'Generics go much further than Vec<T>. You can make array sizes part of a type, accept unsized types like str, put bounds on associated types, and let a trait’s associated type borrow from self. These tools power the most flexible APIs in the ecosystem while keeping everything checked at compile time.',
        points: [
          'where clauses move long bounds out of the signature and can constrain associated types: where I::Item: Display.',
          'Const generics: struct Ring<T, const N: usize> makes the size part of the type.',
          'Every generic parameter is Sized by default. T: ?Sized also accepts str, [T] and dyn Trait (behind a reference).',
          'Default type parameters: trait Add<Rhs = Self> means you usually don’t write Rhs.',
          'GATs (generic associated types) let an associated type take a lifetime: type Item<\'a> where Self: \'a.',
          'Turbofish ::<T> picks a type when inference can’t: "42".parse::<u8>().',
          'Generics are monomorphised: fast, but each type used makes another copy of the code.',
        ],
        deep: [
          {
            h: 'Const generics: sizes in the type',
            text: [
              'With `const N: usize` parameters, matrix dimensions become part of the type. Multiplying a 2×3 by a 3×2 matrix compiles and produces a 2×2; multiplying a 2×3 by a 2×3 is rejected by the compiler, because the inner dimensions don’t line up. No runtime checks needed.',
            ],
            code: r`#[derive(Debug, Clone, Copy)]
struct Matrix<const R: usize, const C: usize>([[i32; C]; R]);

impl<const R: usize, const C: usize> Matrix<R, C> {
    fn mul<const K: usize>(&self, other: &Matrix<C, K>) -> Matrix<R, K> {
        let mut out = [[0; K]; R];
        for i in 0..R {
            for j in 0..K {
                for k in 0..C {
                    out[i][j] += self.0[i][k] * other.0[k][j];
                }
            }
        }
        Matrix(out)
    }
    fn transpose(&self) -> Matrix<C, R> {
        let mut out = [[0; R]; C];
        for i in 0..R {
            for j in 0..C {
                out[j][i] = self.0[i][j];
            }
        }
        Matrix(out)
    }
}

fn main() {
    let a = Matrix([[1, 2, 3], [4, 5, 6]]);   // 2x3
    let b = Matrix([[1, 0], [0, 1], [1, 1]]); // 3x2
    println!("{:?}", a.mul(&b).0);           // 2x2
    println!("{:?}", a.transpose().0);       // 3x2
    // a.mul(&a) is a compile error: (2x3) * (2x3)
}`,
          },
          {
            h: '?Sized: accepting str, [T] and dyn Trait',
            text: [
              'Generic parameters quietly assume `T: Sized` (the size is known at compile time). That rules out `str`, `[i32]` and `dyn Trait`, which only ever live behind a pointer. Adding `?Sized` relaxes the rule, so a function taking `&T` works for those too. This is why `HashMap::get` accepts a `&str` when the keys are `String`s.',
            ],
            code: r`use std::fmt::Debug;

fn show<T: Debug + ?Sized>(x: &T) -> String {
    format!("{x:?}")
}

fn total_len<T: AsRef<str> + ?Sized>(x: &T) -> usize {
    x.as_ref().len()
}

fn main() {
    println!("{}", show("a str"));          // T = str
    println!("{}", show(&[1, 2, 3][..]));   // T = [i32]
    let d: &dyn Debug = &3.5;
    println!("{}", show(d));                // T = dyn Debug
    println!("{}", total_len("abc") + total_len(&String::from("de")));
}`,
          },
          {
            h: 'GATs: associated types that borrow',
            text: [
              'A normal `Iterator` can’t hand out overlapping `&mut` windows into its data, because every item must stay valid after the next call to `next`. A generic associated type ties the item to the borrow of `self`: you must drop one window before asking for the next. This “lending iterator” shape was impossible before GATs.',
            ],
            code: r`trait Lender {
    type Item<'a> where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<Self::Item<'a>>;
}

struct WindowsMut<'s> {
    data: &'s mut [i32],
    pos: usize,
    size: usize,
}

impl<'s> Lender for WindowsMut<'s> {
    type Item<'a> = &'a mut [i32] where Self: 'a;
    fn next<'a>(&'a mut self) -> Option<&'a mut [i32]> {
        let w = self.data.get_mut(self.pos..self.pos + self.size)?;
        self.pos += 1;
        Some(w)
    }
}

fn main() {
    let mut nums = [1, 2, 3, 4, 5];
    let mut w = WindowsMut { data: &mut nums, pos: 0, size: 2 };
    while let Some(win) = w.next() {
        win[1] += win[0]; // overlapping windows, changed in place
    }
    println!("{:?}", nums); // running totals
}`,
          },
          {
            h: 'Monomorphisation vs dynamic dispatch',
            text: [
              'For every concrete type you use with a generic function, the compiler stamps out a specialised copy. Calls are direct and can be inlined, which is why generic code is as fast as hand-written code. The price is compile time and binary size.',
              '`dyn Trait` makes one copy that calls through a vtable. It’s slightly slower per call and blocks inlining, but keeps binaries small and allows mixed collections. A common pattern is a generic public API that immediately forwards to a private non-generic function, getting the convenience of generics with only one big copy of the code.',
            ],
          },
        ],
        examples: [
          {
            title: 'A fixed-size ring buffer with const generics',
            note: 'The capacity N is part of the type, so the buffer is a plain array with no heap allocation, and Ring<i32, 3> and Ring<i32, 4> are different types.',
            code: r`#[derive(Debug)]
struct Ring<T, const N: usize> {
    buf: [Option<T>; N],
    next: usize,
    len: usize,
}

impl<T: Copy, const N: usize> Ring<T, N> {
    const CAPACITY: usize = N;

    fn new() -> Self {
        Ring { buf: [None; N], next: 0, len: 0 }
    }

    fn push(&mut self, v: T) -> Option<T> {
        let old = self.buf[self.next].replace(v);
        self.next = (self.next + 1) % N;
        self.len = (self.len + 1).min(N);
        old
    }

    fn items(&self) -> Vec<T> {
        let start = if self.len < N { 0 } else { self.next };
        (0..self.len).filter_map(|i| self.buf[(start + i) % N]).collect()
    }
}

fn sum<const N: usize>(xs: [i32; N]) -> i32 {
    xs.iter().sum()
}

fn main() {
    let mut last3: Ring<i32, 3> = Ring::new();
    for n in 1..=5 {
        if let Some(evicted) = last3.push(n) {
            println!("pushed {n}, evicted {evicted}");
        }
    }
    println!("kept {:?} (capacity {})", last3.items(), Ring::<i32, 3>::CAPACITY);
    println!("{} {}", sum([1, 2, 3]), sum([10; 4]));
    println!("size of Ring<u8, 16>: {} bytes", std::mem::size_of::<Ring<u8, 16>>());
}`,
            output: r`pushed 4, evicted 1
pushed 5, evicted 2
kept [3, 4, 5] (capacity 3)
6 40
size of Ring<u8, 16>: 48 bytes`,
            experiments: [
              { label: 'Make a zero-capacity ring', find: 'let mut last3: Ring<i32, 3> = Ring::new();', replace: 'let mut last3: Ring<i32, 0> = Ring::new();', explain: 'N = 0 is a valid type, but push indexes buf[0] of an empty array and panics. You could reject it at compile time with a const assertion: const { assert!(N > 0) } inside new().' },
              { label: 'Pass a slice to sum', find: 'sum([1, 2, 3])', replace: 'sum(&[1, 2, 3][..])', explain: 'sum wants an array whose length is known at compile time. A slice’s length is only known at runtime, so N can’t be inferred.' },
            ],
          },
          {
            title: 'where clauses, bounds on associated types and ?Sized',
            note: 'summarize works with anything iterable whose items can be printed, compared and copied: Vecs, arrays, even chars of a string. group_by takes the key function as a generic F.',
            code: r`use std::collections::HashMap;
use std::fmt::Display;
use std::hash::Hash;

fn summarize<I>(items: I) -> String
where
    I: IntoIterator,
    I::Item: Display + PartialOrd + Copy,
{
    let mut it = items.into_iter();
    let Some(first) = it.next() else {
        return "empty".to_string();
    };
    let (mut lo, mut hi, mut n) = (first, first, 1);
    for x in it {
        if x < lo { lo = x; }
        if x > hi { hi = x; }
        n += 1;
    }
    format!("{n} items from {lo} to {hi}")
}

fn group_by<T, K, F>(items: &[T], key: F) -> HashMap<K, Vec<&T>>
where
    K: Eq + Hash,
    F: Fn(&T) -> K,
{
    let mut map: HashMap<K, Vec<&T>> = HashMap::new();
    for item in items {
        map.entry(key(item)).or_default().push(item);
    }
    map
}

fn print_all<T: ?Sized + Display>(things: &[&T]) {
    for t in things {
        print!("[{t}] ");
    }
    println!();
}

fn main() {
    println!("{}", summarize(vec![3, 9, 1, 7]));
    println!("{}", summarize([2.5, -1.0]));
    println!("{}", summarize("hello".chars()));
    println!("{}", summarize(Vec::<u8>::new()));

    let words = ["apple", "avocado", "banana", "blueberry", "cherry"];
    let groups = group_by(&words, |w| w.chars().next().unwrap());
    let mut keys: Vec<_> = groups.keys().collect();
    keys.sort();
    for k in keys {
        println!("{k}: {:?}", groups[k]);
    }

    let strs: [&str; 2] = ["unsized", "str"];
    print_all::<str>(&strs);
    println!("turbofish parsed {}", "42".parse::<u8>().unwrap());
}`,
            output: r`4 items from 1 to 9
2 items from -1 to 2.5
5 items from e to o
empty
a: ["apple", "avocado"]
b: ["banana", "blueberry"]
c: ["cherry"]
[unsized] [str] 
turbofish parsed 42`,
            experiments: [
              { label: 'Remove Copy from the bound', find: 'I::Item: Display + PartialOrd + Copy,', replace: 'I::Item: Display + PartialOrd,', explain: '(first, first, 1) uses first twice. Without Copy, the first use moves it and the second is a “use of moved value”.' },
              { label: 'Drop ?Sized from print_all', find: 'fn print_all<T: ?Sized + Display>', replace: 'fn print_all<T: Display>', explain: 'Now T must be Sized, and str isn’t: its length is only known at runtime. ?Sized lifts that default.' },
            ],
          },
        ],
        remember: [
          'where I::Item: Bound constrains associated types',
          'const N: usize puts sizes in types',
          'T: ?Sized accepts str, [T], dyn Trait behind &',
          'Generics copy code per type; dyn shares one copy',
        ],
        mistake: {
          bad: r`fn print_it<T: std::fmt::Display>(x: &T) { println!("{x}"); }
let s: &str = "hi";
print_it::<str>(s);`,
          why: 'error[E0277]: the size for values of type str cannot be known at compilation time. T is implicitly Sized.',
          fix: r`fn print_it<T: std::fmt::Display + ?Sized>(x: &T) { println!("{x}"); }`,
        },
        quiz: {
          q: 'What does T: ?Sized allow?',
          options: ['T can be any size, even unknown, like str or [i32]', 'T must be zero-sized', 'T is optional', 'T is heap-allocated'],
          answer: 0,
          why: '?Sized removes the default Sized bound, so dynamically sized types (used behind a reference or pointer) are accepted.',
        },
      },
      {
        id: 'memory-layout',
        title: 'Memory layout & performance',
        tag: 'size_of, niches, fat pointers, allocations',
        official: 'https://doc.rust-lang.org/reference/type-layout.html',
        intro: 'Rust gives you C-level control over memory without making you manage it by hand. Knowing how big your types are, where they live and when they allocate explains why Option<&T> is free, why a String is three words, and how to make hot code fast. Measure first, then use these tools.',
        points: [
          'std::mem::size_of::<T>() and align_of::<T>() tell you exactly how big a type is.',
          'String and Vec are three words on the stack (pointer, capacity, length); the contents live on the heap.',
          '&str, &[T] and &dyn Trait are “fat pointers”: two words (pointer + length or vtable).',
          'Niche optimisation: Option<&T>, Option<Box<T>> and Option<NonZeroU32> are the same size as the inner type.',
          'Rust may reorder struct fields to reduce padding; #[repr(C)] keeps the declared order for C interop.',
          'An enum is as big as its largest variant plus a tag. Box a huge variant to shrink the rest.',
          'Allocations are the usual hidden cost: reuse buffers, use with_capacity, prefer &str and iterators.',
        ],
        deep: [
          {
            h: 'Stack, heap and the three-word String',
            text: [
              'A `String` value on the stack is just three numbers: where the heap buffer is, how much room it has, and how much is used. Moving a String copies those three words and nothing else; the text on the heap stays put. A `&str` slice into it is two words: a pointer and a length.',
            ],
            code: r`fn main() {
    let mut s = String::with_capacity(10);
    s.push_str("hi");
    println!("len {} cap {} on the heap", s.len(), s.capacity());
    let moved = s; // copies 3 words; the heap buffer is untouched
    println!("a String is {} bytes on the stack", std::mem::size_of_val(&moved));
    let slice: &str = &moved[..1];
    println!("a &str is (ptr, len) = {} bytes", std::mem::size_of_val(&slice));
    let v: Vec<u64> = vec![1, 2, 3];
    println!("Vec<u64> heap bytes in use: {}", v.len() * std::mem::size_of::<u64>());
}`,
          },
          {
            h: 'Field order and padding',
            text: [
              'Each type has an alignment: a u32 must start at an address divisible by 4. In C layout, fields stay in the order you wrote, so a u8 followed by a u32 leaves 3 bytes of padding. Rust’s default layout is allowed to reorder fields to pack them tightly. Use `#[repr(C)]` only when the exact layout matters, such as sharing structs with C.',
            ],
            code: r`use std::mem::{align_of, size_of};

struct Loose { a: u8, b: u32, c: u8 }          // Rust may reorder

#[repr(C)]
struct LooseC { a: u8, b: u32, c: u8 }         // keeps order: padding

#[repr(C)]
struct TightC { b: u32, a: u8, c: u8 }         // big fields first

fn main() {
    println!("Rust layout:   {} bytes", size_of::<Loose>());
    println!("repr(C) a,b,c: {} bytes", size_of::<LooseC>());
    println!("repr(C) b,a,c: {} bytes", size_of::<TightC>());
    println!("align of u32:  {}", align_of::<u32>());
}`,
          },
          {
            h: 'Profile before you optimise',
            text: [
              'Guessing where time goes is usually wrong. Build with `--release`, measure with a profiler, fix the hot spot, measure again. A few Cargo profile settings can also squeeze out extra speed for the final build.',
            ],
            lang: 'toml',
            code: r`# Cargo.toml
[profile.release]
lto = "fat"          # optimise across crates
codegen-units = 1    # slower build, faster binary
panic = "abort"      # smaller binary, no unwinding
debug = true         # keep symbols so profilers show function names

# Then:
#   cargo build --release
#   cargo install flamegraph && cargo flamegraph   (CPU flame graph)
#   cargo bench                                      (criterion benchmarks)
#   heaptrack / dhat                                 (allocation profiling)`,
          },
        ],
        examples: [
          {
            title: 'How big is that type?',
            note: 'Read the Option line carefully: Option<&u8> and Option<Box<u8>> are 8 bytes, because a reference can never be null and None reuses that impossible value. Option<u32> needs an extra tag.',
            code: r`use std::mem::size_of;
use std::num::NonZeroU32;

#[allow(dead_code)]
enum Shape { Dot, Circle(f32), Rect { w: f32, h: f32 } }
#[allow(dead_code)]
enum Message { Quit, Big([u8; 1024]) }
#[allow(dead_code)]
enum SmallMessage { Quit, Big(Box<[u8; 1024]>) }

fn main() {
    println!("u8 {} | u32 {} | u64 {} | char {} | bool {}",
        size_of::<u8>(), size_of::<u32>(), size_of::<u64>(), size_of::<char>(), size_of::<bool>());
    println!("&u8 {} | &str {} | &[u8] {} | &dyn Fn() {}",
        size_of::<&u8>(), size_of::<&str>(), size_of::<&[u8]>(), size_of::<&dyn Fn()>());
    println!("String {} | Vec<u8> {} | Box<u8> {}",
        size_of::<String>(), size_of::<Vec<u8>>(), size_of::<Box<u8>>());
    println!("Option<&u8> {} | Option<Box<u8>> {} | Option<NonZeroU32> {} | Option<u32> {}",
        size_of::<Option<&u8>>(), size_of::<Option<Box<u8>>>(), size_of::<Option<NonZeroU32>>(), size_of::<Option<u32>>());
    println!("Shape {} | Message {} | SmallMessage {}",
        size_of::<Shape>(), size_of::<Message>(), size_of::<SmallMessage>());
    println!("() {} | [u8; 0] {}", size_of::<()>(), size_of::<[u8; 0]>());
}`,
            output: r`u8 1 | u32 4 | u64 8 | char 4 | bool 1
&u8 8 | &str 16 | &[u8] 16 | &dyn Fn() 16
String 24 | Vec<u8> 24 | Box<u8> 8
Option<&u8> 8 | Option<Box<u8>> 8 | Option<NonZeroU32> 4 | Option<u32> 8
Shape 12 | Message 1025 | SmallMessage 8
() 0 | [u8; 0] 0`,
            experiments: [
              { label: 'A recursive enum without Box', find: 'enum SmallMessage { Quit, Big(Box<[u8; 1024]>) }', replace: 'enum SmallMessage { Quit, Next(SmallMessage) }', explain: 'A type that contains itself directly would be infinitely big (E0072). Box adds a fixed-size pointer, which is exactly how linked lists and trees are built.' },
              { label: 'Ask for the size of str', find: 'println!("() {} | [u8; 0] {}", size_of::<()>(), size_of::<[u8; 0]>());', replace: 'println!("str {}", size_of::<str>());', explain: 'str has no fixed size; its length is only known at runtime, which is why it always sits behind a fat pointer like &str. Use size_of_val(s) for one value.' },
            ],
          },
          {
            title: 'Counting allocations',
            note: 'A custom global allocator counts every heap allocation. Growing a Vec one push at a time reallocates as it doubles; with_capacity allocates once. Building text with + and to_string allocates on every round.',
            code: r`use std::alloc::{GlobalAlloc, Layout, System};
use std::fmt::Write;
use std::sync::atomic::{AtomicUsize, Ordering};

struct Counting;
static ALLOCS: AtomicUsize = AtomicUsize::new(0);

unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        ALLOCS.fetch_add(1, Ordering::Relaxed);
        unsafe { System.alloc(layout) }
    }
    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        unsafe { System.dealloc(ptr, layout) }
    }
}

#[global_allocator]
static GLOBAL: Counting = Counting;

fn count<R>(f: impl FnOnce() -> R) -> (R, usize) {
    let before = ALLOCS.load(Ordering::Relaxed);
    let r = f();
    (r, ALLOCS.load(Ordering::Relaxed) - before)
}

fn main() {
    let (v, n) = count(|| {
        let mut v = Vec::new();
        for i in 0..1000 { v.push(i); }
        v
    });
    println!("Vec::new + 1000 pushes: {n} allocations (len {})", v.len());

    let (v2, n) = count(|| {
        let mut v = Vec::with_capacity(1000);
        for i in 0..1000 { v.push(i); }
        v
    });
    println!("with_capacity(1000):    {n} allocation (len {})", v2.len());

    let (s, n) = count(|| {
        let mut s = String::new();
        for i in 0..100 { s = s + &i.to_string(); }
        s
    });
    println!("s + &i.to_string():     {n} allocations (len {})", s.len());

    let (s2, n) = count(|| {
        let mut s = String::with_capacity(200);
        for i in 0..100 { write!(s, "{i}").unwrap(); }
        s
    });
    println!("write! into capacity:   {n} allocation (len {})", s2.len());

    let words = ["a", "bb", "ccc"];
    let (total, n) = count(|| words.iter().map(|w| w.len()).sum::<usize>());
    println!("iterator sum:           {n} allocations (total {total})");
}`,
            output: r`Vec::new + 1000 pushes: 9 allocations (len 1000)
with_capacity(1000):    1 allocation (len 1000)
s + &i.to_string():     106 allocations (len 190)
write! into capacity:   1 allocation (len 190)
iterator sum:           0 allocations (total 6)`,
            experiments: [
              { label: 'Guess the capacity too small', find: 'Vec::with_capacity(1000)', replace: 'Vec::with_capacity(10)', explain: 'Still correct, just slower: once the 10 slots are full the Vec doubles and copies again and again. A capacity hint is a performance promise, never a limit.' },
              { label: 'Forget the unsafe on the impl', find: 'unsafe impl GlobalAlloc for Counting {', replace: 'impl GlobalAlloc for Counting {', explain: 'GlobalAlloc is an unsafe trait (E0200): implementing it promises the allocator returns valid memory. Rust makes you write unsafe to sign that promise.' },
            ],
          },
        ],
        remember: [
          'String/Vec = 3 words; &str/&[T]/&dyn = 2 words',
          'Option<&T> and Option<Box<T>> cost nothing extra',
          'Box big enum variants; repr(C) only for interop',
          'Measure in --release before optimising',
        ],
        mistake: {
          bad: r`let mut out = String::new();
for row in &rows {
    out = out + &format!("{},{}\n", row.a, row.b);
}`,
          why: 'Every round builds a temporary String with format! and may reallocate out. For large inputs this is many times slower than needed.',
          fix: r`use std::fmt::Write;
let mut out = String::with_capacity(rows.len() * 16);
for row in &rows {
    writeln!(out, "{},{}", row.a, row.b).unwrap();
}`,
        },
        quiz: {
          q: 'How many bytes is Option<Box<u8>> on a 64-bit machine?',
          options: ['16', '9', '8', '1'],
          answer: 2,
          why: 'A Box is never null, so Rust uses the null value to represent None. The Option costs nothing extra: 8 bytes.',
        },
      },
      {
        id: 'unsafe-rust',
        title: 'Unsafe Rust in practice',
        tag: 'raw pointers, unsafe fn, safe abstractions, Miri',
        official: B + 'ch20-01-unsafe-rust.html',
        intro: 'unsafe doesn’t switch off Rust’s checks. It unlocks five extra abilities and makes you, not the compiler, responsible for a few rules. The craft is to keep unsafe code tiny, explain why each block is sound, and wrap it in a safe API so nobody else has to think about it.',
        points: [
          'Inside unsafe you may: deref raw pointers, call unsafe fns, access static mut, implement unsafe traits, and read union fields.',
          'The borrow checker, type checker and bounds checks still run inside unsafe blocks.',
          'Creating a raw pointer (*const T / *mut T) is safe. Dereferencing it is unsafe.',
          'Write a // SAFETY: comment on every unsafe block explaining why the rules hold.',
          'Undefined behaviour (dangling pointers, data races, invalid values, aliasing &mut) can break the whole program, not just one line.',
          'Wrap unsafe internals in a safe function or type; check inputs with assert! before the unsafe part.',
          'Run tests under Miri (cargo +nightly miri test) to catch many kinds of undefined behaviour.',
        ],
        deep: [
          {
            h: 'Writing a safe abstraction: split_at_mut',
            text: [
              'The borrow checker can’t see that two halves of a slice don’t overlap, so it refuses two `&mut` borrows of the same slice. The standard library solves this once with a little unsafe code, guarded by an `assert!`, and exposes a perfectly safe function. That is the model for all good unsafe code.',
            ],
            code: r`fn my_split_at_mut(v: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
    let len = v.len();
    let ptr = v.as_mut_ptr();
    assert!(mid <= len, "mid {mid} is past the end ({len})");
    // SAFETY: both halves lie inside the original slice, they don't overlap,
    // and the &mut input guarantees nobody else can touch it meanwhile.
    unsafe {
        (
            std::slice::from_raw_parts_mut(ptr, mid),
            std::slice::from_raw_parts_mut(ptr.add(mid), len - mid),
        )
    }
}

fn main() {
    let mut v = [1, 2, 3, 4, 5, 6];
    let (left, right) = my_split_at_mut(&mut v, 2);
    left[0] = 100;
    right[0] *= 10;
    println!("{:?} {:?}", left, right);
    println!("{:?}", v);
}`,
          },
          {
            h: 'Avoid static mut: safe globals',
            text: [
              '`static mut` lets any code anywhere mutate a global, which is a data race waiting to happen, and taking references to it is now linted as an error in the 2024 edition. Atomics, `Mutex` (which can be built in a `static` because `Mutex::new` is `const`) and `OnceLock` give you mutable globals without any unsafe code.',
            ],
            code: r`use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

static COUNTER: AtomicU32 = AtomicU32::new(0);
static NAMES: Mutex<Vec<&str>> = Mutex::new(Vec::new());

fn register(name: &'static str) -> u32 {
    NAMES.lock().unwrap().push(name);
    COUNTER.fetch_add(1, Ordering::SeqCst) + 1
}

fn main() {
    let a = register("ana");
    let b = register("bo");
    println!("ids {a} {b}");
    println!("{:?}", NAMES.lock().unwrap());
}`,
          },
          {
            h: 'Undefined behaviour and Miri',
            text: [
              'Undefined behaviour means the compiler is allowed to assume it never happens. If it does, optimisations can produce results that make no sense anywhere in the program, sometimes only in release builds. Common sources: reading uninitialised memory, two live `&mut` to the same data, dangling pointers, misaligned reads, creating an invalid `bool` or `char`, and data races.',
              'Miri is an interpreter for Rust’s mid-level IR that checks these rules while your tests run. It’s slow, but it finds bugs that normal tests can’t.',
            ],
            lang: 'text',
            code: r`rustup +nightly component add miri
cargo +nightly miri test          # run the test suite under Miri
cargo +nightly miri run           # run main under Miri

# Also useful:
RUSTFLAGS="-Zsanitizer=address" cargo +nightly test   # AddressSanitizer
cargo clippy -- -W clippy::undocumented_unsafe_blocks  # demand SAFETY comments`,
          },
        ],
        examples: [
          {
            title: 'Raw pointers with SAFETY comments',
            note: 'Making the pointers is safe; only reading and writing through them needs unsafe. Each block says why it is sound.',
            code: r`fn main() {
    let mut nums = [10, 20, 30, 40];
    let p = nums.as_mut_ptr();          // creating raw pointers is safe
    let q = p.wrapping_add(1) as *const i32;

    // SAFETY: p points to the start of a live 4-element array, and
    // offsets 0..4 stay inside it. No references to nums exist meanwhile.
    unsafe {
        *p.add(3) += 2;
        println!("first {}, last {}", *p, *p.add(3));
    }

    // SAFETY: q points at element 1 of the same live array.
    let second = unsafe { *q };
    println!("second {second}");
    println!("{:?}", nums);

    let maybe: *const i32 = std::ptr::null();
    println!("null? {}", maybe.is_null());
    // SAFETY: as_ref returns None for null; a non-null pointer would also need to be valid.
    println!("{:?}", unsafe { maybe.as_ref() });

    let x = 5u32;
    let addr = &x as *const u32 as usize;
    println!("u32 aligned to 4? {}", addr % 4 == 0);
}`,
            output: r`first 10, last 42
second 20
[10, 20, 30, 42]
null? true
None
u32 aligned to 4? true`,
            experiments: [
              { label: 'Dereference outside unsafe', find: 'let second = unsafe { *q };', replace: 'let second = *q;', explain: 'Dereferencing a raw pointer is one of the five unsafe superpowers (E0133). The compiler can’t prove the pointer is valid, so you must vouch for it.' },
              { label: 'Write through a *const', find: 'let second = unsafe { *q };', replace: 'let second = unsafe { *q = 5; *q };', explain: 'Even inside unsafe, the type system applies: *const means read-only. You’d need a *mut, and a good reason.' },
            ],
          },
          {
            title: 'A fixed-capacity stack on MaybeUninit',
            note: 'The array starts uninitialised, so no T has to exist up front. The invariant “slots below len are initialised” is what makes every unsafe block sound, and Drop cleans up the live ones.',
            code: r`use std::mem::MaybeUninit;

struct StackVec<T, const N: usize> {
    data: [MaybeUninit<T>; N],
    len: usize, // invariant: data[..len] is initialised
}

impl<T, const N: usize> StackVec<T, N> {
    fn new() -> Self {
        StackVec { data: [const { MaybeUninit::uninit() }; N], len: 0 }
    }

    fn push(&mut self, v: T) -> Result<(), T> {
        if self.len == N {
            return Err(v);
        }
        self.data[self.len].write(v);
        self.len += 1;
        Ok(())
    }

    fn pop(&mut self) -> Option<T> {
        if self.len == 0 {
            return None;
        }
        self.len -= 1;
        // SAFETY: this slot was below the old len, so push initialised it,
        // and lowering len means it will never be read again.
        Some(unsafe { self.data[self.len].assume_init_read() })
    }

    fn as_slice(&self) -> &[T] {
        // SAFETY: the first len slots are initialised, and MaybeUninit<T>
        // has the same layout as T.
        unsafe { std::slice::from_raw_parts(self.data.as_ptr() as *const T, self.len) }
    }
}

impl<T, const N: usize> Drop for StackVec<T, N> {
    fn drop(&mut self) {
        while self.pop().is_some() {}
    }
}

fn main() {
    let mut s: StackVec<String, 3> = StackVec::new();
    for w in ["a", "b", "c", "d"] {
        match s.push(w.to_string()) {
            Ok(()) => println!("pushed {w}"),
            Err(back) => println!("full, got {back} back"),
        }
    }
    println!("{:?}", s.as_slice());
    println!("pop {:?}", s.pop());
    println!("{:?}", s.as_slice());
}`,
            output: r`pushed a
pushed b
pushed c
full, got d back
["a", "b", "c"]
pop Some("c")
["a", "b"]`,
            experiments: [
              { label: 'Call assume_init_read without unsafe', find: 'Some(unsafe { self.data[self.len].assume_init_read() })', replace: 'Some(self.data[self.len].assume_init_read())', explain: 'assume_init_read is an unsafe fn: reading a slot that was never written is undefined behaviour, so the caller must promise it was initialised.' },
              { label: 'Remove the Drop impl', find: 'impl<T, const N: usize> Drop for StackVec<T, N> {\n    fn drop(&mut self) {\n        while self.pop().is_some() {}\n    }\n}\n', replace: '', explain: 'It still runs, but MaybeUninit never drops its contents, so the remaining Strings leak. Leaks are safe in Rust, just wasteful; real collections always implement Drop.' },
            ],
          },
        ],
        remember: [
          'unsafe unlocks 5 powers; every other check stays on',
          'Every unsafe block gets a // SAFETY: comment',
          'Small unsafe core, safe public API, assert inputs first',
          'Test unsafe code with Miri',
        ],
        mistake: {
          bad: r`fn first<'a>(v: &'a Vec<i32>) -> &'a i32 {
    let p = v.as_ptr();
    unsafe { &*p }   // what if v is empty?
}`,
          why: 'Undefined behaviour for an empty Vec: the pointer is dangling. unsafe let it compile; nothing checked the invariant.',
          fix: r`fn first(v: &[i32]) -> Option<&i32> {
    v.first()   // no unsafe needed at all
}`,
        },
        quiz: {
          q: 'Which of these requires an unsafe block?',
          options: ['Creating a raw pointer with as_ptr()', 'Dereferencing a raw pointer', 'Using Box::new', 'Calling Vec::push'],
          answer: 1,
          why: 'Making a raw pointer is harmless; reading or writing through it is where things can go wrong, so that part needs unsafe.',
        },
      },
      {
        id: 'ffi',
        title: 'FFI: talking to C',
        tag: 'extern "C", CString, repr(C), callbacks',
        official: 'https://doc.rust-lang.org/nomicon/ffi.html',
        intro: 'Rust can call C libraries and be called from C, Python, Node and nearly anything else, with zero overhead. The foreign function interface (FFI) is where Rust’s guarantees stop at the border, so you learn to translate carefully: C strings, C structs, who owns which memory, and how to pass callbacks.',
        points: [
          'Declare foreign functions in an extern "C" { … } block. Calling them is unsafe.',
          'C strings end with a 0 byte. CString owns one (to pass to C); CStr borrows one (received from C).',
          '#[repr(C)] gives a struct the exact layout C expects.',
          '#[no_mangle] pub extern "C" fn makes a Rust function callable from C.',
          'Callbacks cross the border as extern "C" fn pointers.',
          'Whoever allocates memory frees it: Box::into_raw hands ownership to C, Box::from_raw takes it back.',
          'Tooling: bindgen generates Rust declarations from C headers, cbindgen generates headers from Rust, cc compiles C files.',
        ],
        deep: [
          {
            h: 'Strings across the border',
            text: [
              'Rust strings are UTF-8 with a length; C strings are bytes ending in a zero. `CString::new` adds the zero (and fails if your text contains one in the middle). `as_ptr()` lends it to C. Going the other way, `CStr::from_ptr` wraps a C pointer, and `to_str()` checks it is valid UTF-8, while `to_string_lossy()` replaces bad bytes.',
              'If C needs to keep the string, `into_raw()` hands ownership over, and C must later give it back to Rust to be freed with `CString::from_raw`. Never free Rust memory with C’s `free`, or C memory with Rust.',
            ],
            code: r`use std::ffi::{CStr, CString};

fn main() {
    let owned = CString::new("héllo").unwrap();
    println!("bytes incl. NUL: {:?}", owned.as_bytes_with_nul());

    let borrowed: &CStr = owned.as_c_str();
    println!("{:?} -> {:?}", borrowed, borrowed.to_str());

    let raw = owned.into_raw();                // C would own it now
    // SAFETY: raw came from CString::into_raw and is returned exactly once.
    let back = unsafe { CString::from_raw(raw) };
    println!("back in Rust: {}", back.to_string_lossy());

    let literal: &CStr = c"C string literal";  // Rust 1.77+
    println!("{} bytes", literal.to_bytes().len());
    println!("{:?}", CString::new("bad\0byte").is_err());
}`,
          },
          {
            h: 'Exposing a Rust library to C',
            text: [
              'Build your crate as a C-compatible library with `crate-type = ["cdylib"]` (or `staticlib`). Every exported function is `#[no_mangle] pub extern "C"`, takes and returns only C-compatible types, and never lets a panic cross the border (catch it with `std::panic::catch_unwind` if needed). cbindgen can write the header for you.',
            ],
            lang: 'text',
            code: r`# Cargo.toml
[lib]
crate-type = ["cdylib"]

/* counter.h (what cbindgen would generate) */
typedef struct Counter Counter;          /* opaque: C never sees inside */
typedef struct { double x; double y; } Point;

Counter *counter_new(const char *label);
uint64_t counter_bump(Counter *c, uint64_t by);
void     counter_free(Counter *c);
Point    midpoint(Point a, Point b);

/* main.c */
Counter *c = counter_new("clicks");
counter_bump(c, 2);
counter_free(c);`,
          },
          {
            h: 'Build tooling: cc and bindgen',
            text: [
              'A `build.rs` script runs before your crate compiles. The cc crate compiles bundled C sources into your binary; bindgen reads a C header and writes the matching `extern "C"` declarations, so you never hand-type struct layouts. Wrap the generated raw API in a small safe Rust module.',
            ],
            run: false,
            code: r`// build.rs   ([build-dependencies] cc = "1", bindgen = "0.70")
fn main() {
    cc::Build::new().file("c/fastmath.c").compile("fastmath");

    let bindings = bindgen::Builder::default()
        .header("c/fastmath.h")
        .generate()
        .expect("bindgen failed");
    let out = std::path::PathBuf::from(std::env::var("OUT_DIR").unwrap());
    bindings.write_to_file(out.join("bindings.rs")).unwrap();
}

// src/lib.rs
mod ffi {
    include!(concat!(env!("OUT_DIR"), "/bindings.rs"));
}
pub fn fast_sqrt(x: f64) -> f64 {
    // SAFETY: fast_sqrt is a pure C function with no pointer arguments.
    unsafe { ffi::fast_sqrt(x) }
}`,
          },
        ],
        examples: [
          {
            title: 'Calling libc: abs, strlen and qsort with a Rust callback',
            note: 'These functions come from the C standard library that every Rust program on Linux already links. qsort calls back into our extern "C" comparison function.',
            code: r`use std::ffi::{c_char, c_int, c_void, CStr, CString};

extern "C" {
    fn abs(x: c_int) -> c_int;
    fn strlen(s: *const c_char) -> usize;
    fn qsort(
        base: *mut c_void,
        n: usize,
        size: usize,
        cmp: extern "C" fn(*const c_void, *const c_void) -> c_int,
    );
}

extern "C" fn by_value(a: *const c_void, b: *const c_void) -> c_int {
    // SAFETY: qsort only passes pointers into the i32 array we gave it.
    let (a, b) = unsafe { (*(a as *const i32), *(b as *const i32)) };
    a.cmp(&b) as c_int
}

fn main() {
    let n = unsafe { abs(-42) };
    println!("abs(-42) = {n}");

    let greeting = CString::new("hello, C").unwrap();
    // SAFETY: greeting is a valid NUL-terminated string that outlives the call.
    let len = unsafe { strlen(greeting.as_ptr()) };
    println!("strlen = {len}");

    let mut data = [42, 7, 19, 3, 25];
    // SAFETY: base/n/size describe our array exactly; by_value matches the element type.
    unsafe {
        qsort(data.as_mut_ptr() as *mut c_void, data.len(), std::mem::size_of::<i32>(), by_value);
    }
    println!("sorted by C: {:?}", data);

    let back: &CStr = greeting.as_c_str();
    println!("back to Rust: {}", back.to_str().unwrap());
}`,
            output: r`abs(-42) = 42
strlen = 8
sorted by C: [3, 7, 19, 25, 42]
back to Rust: hello, C`,
            experiments: [
              { label: 'Call C without unsafe', find: 'let n = unsafe { abs(-42) };', replace: 'let n = abs(-42);', explain: 'The compiler can’t check what foreign code does, so every call into an extern block is unsafe (E0133), even for something as harmless as abs.' },
              { label: 'Put a NUL byte inside the text', find: 'CString::new("hello, C").unwrap()', replace: 'CString::new("hello\0C").unwrap()', explain: 'A zero byte would end the C string early, so CString::new returns Err(NulError) and unwrap panics. Rust refuses to silently truncate.' },
            ],
          },
          {
            title: 'A Rust API shaped for C callers',
            note: 'main pretends to be a C program: it only passes raw pointers and C-layout structs. The Counter stays opaque; C just holds a pointer and must hand it back to counter_free.',
            code: r`use std::ffi::{c_char, CStr, CString};

#[repr(C)]
#[derive(Debug, Clone, Copy)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

pub struct Counter {
    count: u64,
    label: String,
}

#[no_mangle]
pub extern "C" fn counter_new(label: *const c_char) -> *mut Counter {
    // SAFETY: the caller promises label is a valid NUL-terminated string.
    let label = unsafe { CStr::from_ptr(label) }.to_string_lossy().into_owned();
    Box::into_raw(Box::new(Counter { count: 0, label }))
}

#[no_mangle]
pub extern "C" fn counter_bump(c: *mut Counter, by: u64) -> u64 {
    // SAFETY: c came from counter_new and has not been freed yet.
    let c = unsafe { &mut *c };
    c.count += by;
    c.count
}

#[no_mangle]
pub extern "C" fn counter_free(c: *mut Counter) {
    if c.is_null() {
        return;
    }
    // SAFETY: c came from counter_new; from_raw takes ownership back and drops it.
    let c = unsafe { Box::from_raw(c) };
    println!("freeing counter '{}' at {}", c.label, c.count);
}

#[no_mangle]
pub extern "C" fn midpoint(a: Point, b: Point) -> Point {
    Point { x: (a.x + b.x) / 2.0, y: (a.y + b.y) / 2.0 }
}

fn main() {
    let name = CString::new("clicks").unwrap();
    let h = counter_new(name.as_ptr());
    counter_bump(h, 2);
    let now = counter_bump(h, 3);
    println!("count is {now}");
    counter_free(h);

    let f: extern "C" fn(Point, Point) -> Point = midpoint;
    println!("{:?}", f(Point { x: 0.0, y: 0.0 }, Point { x: 4.0, y: 2.0 }));
    println!("Point is {} bytes, same as the C struct", std::mem::size_of::<Point>());
}`,
            output: r`count is 5
freeing counter 'clicks' at 5
Point { x: 2.0, y: 1.0 }
Point is 16 bytes, same as the C struct`,
            experiments: [
              { label: 'Deref the handle without unsafe', find: 'let c = unsafe { &mut *c };', replace: 'let c = &mut *c;', explain: 'Turning a raw pointer into a &mut is a dereference, so it needs unsafe. The SAFETY comment is the contract C callers must keep.' },
              { label: 'Drop #[repr(C)] from Point', find: '#[repr(C)]\n', replace: '', explain: 'It still runs here, but with only a warning: Rust’s default layout is not guaranteed to match C, so a real C caller could read garbage. Always use repr(C) for structs that cross the border.' },
            ],
          },
        ],
        remember: [
          'extern "C" { … } to import; #[no_mangle] extern "C" fn to export',
          'CString to send, CStr to receive',
          '#[repr(C)] for shared structs',
          'Allocator that allocates is the one that frees',
        ],
        mistake: {
          bad: r`let ptr = CString::new("hi").unwrap().as_ptr();
unsafe { puts(ptr) };`,
          why: 'The CString is a temporary dropped at the end of the first line, so ptr dangles. This compiles (with a warning) and is undefined behaviour.',
          fix: r`let s = CString::new("hi").unwrap();
unsafe { puts(s.as_ptr()) };   // s lives until the end of scope`,
        },
        quiz: {
          q: 'C gave you a const char* it owns. Which type do you wrap it in?',
          options: ['String', 'CString', '&CStr (via CStr::from_ptr)', 'Box<str>'],
          answer: 2,
          why: 'CStr is a borrowed view of a C string, so Rust won’t try to free memory that C owns. CString is for strings Rust owns.',
        },
      },
      {
        id: 'ecosystem',
        title: 'The crates everyone uses',
        tag: 'serde, clap, tokio, reqwest, tracing, anyhow',
        official: 'https://blessed.rs/crates',
        intro: 'std is deliberately small; the ecosystem fills in the rest. A handful of crates appear in almost every real Rust project. This lesson shows what each one does, a minimal example you can copy, and a runnable look at what serde’s derive actually generates, so the magic is no longer magic.',
        points: [
          'serde + serde_json/toml/yaml: turn structs into data formats and back with #[derive(Serialize, Deserialize)].',
          'clap: command-line parsing with --help generated from a struct.',
          'tokio: the most used async runtime; reqwest: an HTTP client built on it; axum: web servers.',
          'anyhow (apps) and thiserror (libraries) for errors.',
          'tracing + tracing-subscriber: structured, levelled logging.',
          'rayon for parallel iterators, regex for regular expressions, chrono or jiff for dates.',
          'cargo add name pulls a crate in; features turn optional parts on.',
        ],
        deep: [
          {
            h: 'A typical Cargo.toml for a real tool',
            text: [
              'Optional parts of crates are behind features, which keeps compile times down. Here serde gets its derive macros, tokio gets the full runtime, and reqwest is told to parse JSON. Versions follow semver: "1" means any 1.x.',
            ],
            lang: 'toml',
            code: r`[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
clap = { version = "4", features = ["derive"] }
tokio = { version = "1", features = ["full"] }
reqwest = { version = "0.12", features = ["json"] }
anyhow = "1"
tracing = "0.1"
tracing-subscriber = "0.3"

[dev-dependencies]
proptest = "1"`,
          },
          {
            h: 'serde and clap in practice',
            text: [
              'serde’s derive writes the conversion code for each field; attributes like `rename_all` and `default` adjust it. clap’s derive turns doc comments into help text and fields into flags, with types checked for you.',
            ],
            run: false,
            code: r`use clap::Parser;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Config {
    server_name: String,
    #[serde(default = "default_port")]
    port: u16,
    tags: Vec<String>,
}
fn default_port() -> u16 { 8080 }

/// Search files for a pattern
#[derive(Parser)]
struct Cli {
    /// What to look for
    pattern: String,
    /// Where to look
    #[arg(default_value = ".")]
    path: std::path::PathBuf,
    /// Ignore case
    #[arg(short, long)]
    ignore_case: bool,
}

fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();                 // exits with help on --help
    let cfg: Config = serde_json::from_str(r#"{"serverName":"api","tags":["a"]}"#)?;
    println!("{} -> port {}", cfg.server_name, cfg.port);   // api -> port 8080
    println!("{}", serde_json::to_string_pretty(&cfg)?);
    println!("searching {:?} for {}", cli.path, cli.pattern);
    Ok(())
}`,
          },
          {
            h: 'tokio + reqwest + tracing',
            text: [
              'An async HTTP call with structured logs. `#[tokio::main]` starts the runtime, reqwest does the request, and tracing records events with key-value fields that can be printed as text or shipped as JSON to a log system.',
            ],
            run: false,
            code: r`use serde::Deserialize;
use tracing::{info, warn};

#[derive(Deserialize, Debug)]
struct Repo { full_name: String, stargazers_count: u32 }

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();
    let client = reqwest::Client::builder().user_agent("rustsketch").build()?;
    let repo: Repo = client
        .get("https://api.github.com/repos/rust-lang/rust")
        .send().await?
        .error_for_status()?
        .json().await?;
    info!(name = %repo.full_name, stars = repo.stargazers_count, "fetched repo");
    if repo.stargazers_count < 10 { warn!("suspiciously few stars"); }
    Ok(())
}`,
          },
        ],
        examples: [
          {
            title: 'What #[derive(Serialize)] writes for you',
            note: 'A tiny serde look-alike: a ToJson trait, impls for basic types, generic impls for Vec and Option, and one impl for User written exactly the way the derive macro would generate it.',
            code: r`trait ToJson {
    fn to_json(&self, out: &mut String);
}

impl ToJson for u32 {
    fn to_json(&self, out: &mut String) { out.push_str(&self.to_string()); }
}
impl ToJson for bool {
    fn to_json(&self, out: &mut String) { out.push_str(if *self { "true" } else { "false" }); }
}
impl ToJson for str {
    fn to_json(&self, out: &mut String) {
        out.push('"');
        for c in self.chars() {
            match c {
                '"' => out.push_str("\\\""),
                '\\' => out.push_str("\\\\"),
                '\n' => out.push_str("\\n"),
                c => out.push(c),
            }
        }
        out.push('"');
    }
}
impl ToJson for String {
    fn to_json(&self, out: &mut String) { self.as_str().to_json(out) }
}
impl<T: ToJson> ToJson for Vec<T> {
    fn to_json(&self, out: &mut String) {
        out.push('[');
        for (i, item) in self.iter().enumerate() {
            if i > 0 { out.push(','); }
            item.to_json(out);
        }
        out.push(']');
    }
}
impl<T: ToJson> ToJson for Option<T> {
    fn to_json(&self, out: &mut String) {
        match self {
            Some(v) => v.to_json(out),
            None => out.push_str("null"),
        }
    }
}

struct User {
    name: String,
    age: u32,
    admin: bool,
    tags: Vec<String>,
    nickname: Option<String>,
}

// This is what #[derive(Serialize)] would generate (in spirit).
impl ToJson for User {
    fn to_json(&self, out: &mut String) {
        out.push('{');
        out.push_str("\"name\":"); self.name.to_json(out);
        out.push_str(",\"age\":"); self.age.to_json(out);
        out.push_str(",\"admin\":"); self.admin.to_json(out);
        out.push_str(",\"tags\":"); self.tags.to_json(out);
        out.push_str(",\"nickname\":"); self.nickname.to_json(out);
        out.push('}');
    }
}

fn to_string<T: ToJson + ?Sized>(v: &T) -> String {
    let mut s = String::new();
    v.to_json(&mut s);
    s
}

fn main() {
    let u = User {
        name: "Ana \"the crab\"".into(),
        age: 31,
        admin: true,
        tags: vec!["rust".into(), "cli".into()],
        nickname: None,
    };
    println!("{}", to_string(&u));
    println!("{}", to_string(&vec![Some(1u32), None, Some(3)]));
}`,
            output: r`{"name":"Ana \"the crab\"","age":31,"admin":true,"tags":["rust","cli"],"nickname":null}
[1,null,3]`,
            experiments: [
              { label: 'Remove the bool impl', find: 'impl ToJson for bool {\n    fn to_json(&self, out: &mut String) { out.push_str(if *self { "true" } else { "false" }); }\n}\n', replace: '', explain: 'User’s impl calls self.admin.to_json(), which no longer exists. With real serde you’d see the same kind of error when a field’s type doesn’t implement Serialize.' },
              { label: 'Serialize a Vec of f64', find: 'println!("{}", to_string(&vec![Some(1u32), None, Some(3)]));', replace: 'println!("{}", to_string(&vec![1.5, 2.5]));', explain: 'Vec<T> is ToJson only when T is. There’s no impl for f64, so the blanket impl doesn’t apply: f64: ToJson is not satisfied.' },
            ],
          },
          {
            title: 'Argument parsing by hand (what clap automates)',
            note: 'A slice of strings stands in for std::env::args(). Writing this once shows why clap exists: every flag, value, error message and help line is boilerplate.',
            code: r`#[derive(Debug)]
struct Args {
    pattern: String,
    path: String,
    ignore_case: bool,
    max: Option<usize>,
}

fn parse_args(args: &[&str]) -> Result<Args, String> {
    let mut positional = Vec::new();
    let mut ignore_case = false;
    let mut max = None;
    let mut it = args.iter();
    while let Some(&arg) = it.next() {
        match arg {
            "-i" | "--ignore-case" => ignore_case = true,
            "-m" | "--max" => {
                let v = it.next().ok_or("--max needs a value")?;
                max = Some(v.parse().map_err(|_| format!("--max: '{v}' is not a number"))?);
            }
            s if s.starts_with('-') => return Err(format!("unknown flag {s}")),
            s => positional.push(s.to_string()),
        }
    }
    match positional.as_slice() {
        [pattern, path] => Ok(Args { pattern: pattern.clone(), path: path.clone(), ignore_case, max }),
        _ => Err(format!("expected PATTERN PATH, got {} positional args", positional.len())),
    }
}

fn main() {
    let tries: [&[&str]; 5] = [
        &["fn", "src/main.rs"],
        &["-i", "TODO", "lib.rs", "--max", "5"],
        &["--max", "lots", "x", "y"],
        &["-v", "x", "y"],
        &["only-one"],
    ];
    for t in tries {
        match parse_args(t) {
            Ok(a) => println!("ok:  {:?}", a),
            Err(e) => println!("err: {e}"),
        }
    }
}`,
            output: r`ok:  Args { pattern: "fn", path: "src/main.rs", ignore_case: false, max: None }
ok:  Args { pattern: "TODO", path: "lib.rs", ignore_case: true, max: Some(5) }
err: --max: 'lots' is not a number
err: unknown flag -v
err: expected PATTERN PATH, got 1 positional args`,
            experiments: [
              { label: 'Leave --max without a value', find: '&["-i", "TODO", "lib.rs", "--max", "5"],', replace: '&["-i", "TODO", "lib.rs", "--max"],', explain: 'Runs fine and reports “--max needs a value”: ok_or turned the missing item into an error, and ? returned it (converting &str into String via From).' },
              { label: 'Make the error type &str', find: 'fn parse_args(args: &[&str]) -> Result<Args, String> {', replace: 'fn parse_args(args: &[&str]) -> Result<Args, &str> {', explain: 'The inputs hold several references, so Rust can’t tell which one the returned &str would borrow from (E0106). And format! builds brand-new Strings that could never be returned as a borrow anyway. Owned error messages need String, or a proper error enum.' },
            ],
          },
        ],
        remember: [
          'serde = derive Serialize/Deserialize; formats are separate crates',
          'clap derive: a struct becomes your CLI and its --help',
          'tokio runtime, reqwest client, axum server',
          'anyhow for apps, thiserror for libs, tracing for logs',
        ],
        mistake: {
          bad: r`# Cargo.toml
serde = "1"

#[derive(Serialize)]   // error: cannot find derive macro Serialize
struct User { name: String }`,
          why: 'serde’s derive macros live behind a feature flag. Without it, only the traits exist.',
          fix: r`# Cargo.toml
serde = { version = "1", features = ["derive"] }

use serde::Serialize;
#[derive(Serialize)]
struct User { name: String }`,
        },
        quiz: {
          q: 'Which crate would you add to parse command-line flags with automatic --help?',
          options: ['serde', 'clap', 'tokio', 'rayon'],
          answer: 1,
          why: 'clap builds a full CLI parser, including help and error messages, from a struct with #[derive(Parser)].',
        },
      },
      {
        id: 'cli-project',
        title: 'Project: a task tracker CLI',
        tag: 'modules, enums, traits, errors, tests together',
        official: B + 'ch12-00-an-io-project.html',
        intro: 'Time to combine everything: modules for structure, enums for commands, FromStr for parsing, a trait for storage, an error enum with From conversions, slice patterns, iterators and sorting. The result is a small but real to-do tracker. A scripted list of commands stands in for the keyboard so it runs anywhere.',
        points: [
          'model: Task and Priority, with FromStr and Display so they parse and print themselves.',
          'cli: turns a line of text into a Command enum using slice patterns.',
          'store: a Store trait plus an in-memory implementation, easy to swap for a file or database.',
          'AppError wraps both parse and store errors; From impls keep ? effortless.',
          'run() is pure logic that returns a String, so it’s trivial to test.',
          'main() is a thin loop: read a line, call run, print the result.',
        ],
        deep: [
          {
            h: 'How the pieces fit',
            text: [
              'In a real project each module becomes a file, and the logic lives in a library crate so integration tests can use it. main.rs only deals with the outside world: arguments, files, exit codes.',
            ],
            lang: 'text',
            code: r`tasks/
├── Cargo.toml
├── src/
│   ├── main.rs     // args, file I/O, exit code
│   ├── lib.rs      // pub mod model; pub mod cli; pub mod store; pub fn run(...)
│   ├── model.rs    // Task, Priority (+ FromStr, Display)
│   ├── cli.rs      // Command enum, parse()
│   └── store.rs    // trait Store, MemoryStore, FileStore
└── tests/
    └── session.rs  // feeds commands to run(), checks the output`,
          },
          {
            h: 'The real main: arguments, a file, an exit code',
            text: [
              'On your machine you’d read the command from `std::env::args`, load tasks from a file in the user’s data directory, save after every change, and exit with a non-zero code on errors so shell scripts can react.',
            ],
            run: false,
            code: r`use std::process::ExitCode;

fn main() -> ExitCode {
    let line = std::env::args().skip(1).collect::<Vec<_>>().join(" ");
    let path = "tasks.txt";
    let text = std::fs::read_to_string(path).unwrap_or_default();
    let mut store = match tasks::FileStore::load(&text) {
        Ok(s) => s,
        Err(e) => { eprintln!("corrupt {path}: {e}"); return ExitCode::from(2); }
    };
    match tasks::run(&mut store, &line) {
        Ok(out) => {
            println!("{out}");
            if let Err(e) = std::fs::write(path, store.save()) {
                eprintln!("could not save: {e}");
                return ExitCode::FAILURE;
            }
            ExitCode::SUCCESS
        }
        Err(e) => { eprintln!("error: {e}"); ExitCode::FAILURE }
    }
}`,
          },
          {
            h: 'Where to take it next',
            text: [
              'Swap the hand-written parser for clap, store tasks as JSON with serde, add due dates with jiff or chrono, colour the output with owo-colors, and put the file in the right per-OS folder with the directories crate. Because run() only depends on the Store trait, none of these changes touch the core logic or its tests.',
            ],
          },
        ],
        examples: [
          {
            title: 'The task tracker',
            note: 'Follow one command through: cli::parse turns text into a Command, run matches on it and talks to the Store, and errors from either side become an AppError thanks to From.',
            code: r`use std::fmt;

mod model {
    use std::fmt;
    use std::str::FromStr;

    #[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
    pub enum Priority {
        Low,
        Normal,
        High,
    }

    impl FromStr for Priority {
        type Err = String;
        fn from_str(s: &str) -> Result<Self, String> {
            match s.to_ascii_lowercase().as_str() {
                "low" | "l" => Ok(Priority::Low),
                "normal" | "n" => Ok(Priority::Normal),
                "high" | "h" => Ok(Priority::High),
                other => Err(format!("unknown priority '{other}'")),
            }
        }
    }

    impl fmt::Display for Priority {
        fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
            let s = match self {
                Priority::Low => "low",
                Priority::Normal => "normal",
                Priority::High => "HIGH",
            };
            write!(f, "{s}")
        }
    }

    #[derive(Debug, Clone)]
    pub struct Task {
        pub id: u32,
        pub title: String,
        pub priority: Priority,
        pub done: bool,
    }
}

mod cli {
    use super::model::Priority;

    #[derive(Debug)]
    pub enum Command {
        Add { title: String, priority: Priority },
        Done(u32),
        Remove(u32),
        List { all: bool },
    }

    pub fn parse(line: &str) -> Result<Command, String> {
        let words: Vec<&str> = line.split_whitespace().collect();
        match words.as_slice() {
            ["add", rest @ ..] if !rest.is_empty() => {
                let (priority, title) = match rest {
                    ["-p", p, title @ ..] => (p.parse()?, title),
                    title => (Priority::Normal, title),
                };
                if title.is_empty() {
                    return Err("add needs a title".into());
                }
                Ok(Command::Add { title: title.join(" "), priority })
            }
            ["done", id] => Ok(Command::Done(parse_id(id)?)),
            ["rm", id] => Ok(Command::Remove(parse_id(id)?)),
            ["list"] => Ok(Command::List { all: false }),
            ["list", "--all"] => Ok(Command::List { all: true }),
            [] => Err("empty command".into()),
            [cmd, ..] => Err(format!("unknown command '{cmd}'")),
        }
    }

    fn parse_id(s: &str) -> Result<u32, String> {
        s.trim_start_matches('#').parse().map_err(|_| format!("'{s}' is not a task id"))
    }
}

mod store {
    use super::model::{Priority, Task};

    #[derive(Debug)]
    pub enum StoreError {
        NotFound(u32),
        AlreadyDone(u32),
    }

    pub trait Store {
        fn add(&mut self, title: String, priority: Priority) -> u32;
        fn get_mut(&mut self, id: u32) -> Result<&mut Task, StoreError>;
        fn remove(&mut self, id: u32) -> Result<Task, StoreError>;
        fn all(&self) -> Vec<&Task>;
    }

    #[derive(Default)]
    pub struct MemoryStore {
        tasks: Vec<Task>,
        next_id: u32,
    }

    impl Store for MemoryStore {
        fn add(&mut self, title: String, priority: Priority) -> u32 {
            self.next_id += 1;
            self.tasks.push(Task { id: self.next_id, title, priority, done: false });
            self.next_id
        }
        fn get_mut(&mut self, id: u32) -> Result<&mut Task, StoreError> {
            self.tasks.iter_mut().find(|t| t.id == id).ok_or(StoreError::NotFound(id))
        }
        fn remove(&mut self, id: u32) -> Result<Task, StoreError> {
            let i = self.tasks.iter().position(|t| t.id == id).ok_or(StoreError::NotFound(id))?;
            Ok(self.tasks.remove(i))
        }
        fn all(&self) -> Vec<&Task> {
            self.tasks.iter().collect()
        }
    }
}

use cli::Command;
use store::{MemoryStore, Store, StoreError};

#[derive(Debug)]
enum AppError {
    Parse(String),
    Store(StoreError),
}

impl From<String> for AppError {
    fn from(e: String) -> Self { AppError::Parse(e) }
}
impl From<StoreError> for AppError {
    fn from(e: StoreError) -> Self { AppError::Store(e) }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            AppError::Parse(msg) => write!(f, "{msg}"),
            AppError::Store(StoreError::NotFound(id)) => write!(f, "no task #{id}"),
            AppError::Store(StoreError::AlreadyDone(id)) => write!(f, "task #{id} is already done"),
        }
    }
}

fn run(store: &mut impl Store, line: &str) -> Result<String, AppError> {
    match cli::parse(line)? {
        Command::Add { title, priority } => {
            let id = store.add(title, priority);
            Ok(format!("added #{id}"))
        }
        Command::Done(id) => {
            let task = store.get_mut(id)?;
            if task.done {
                return Err(StoreError::AlreadyDone(id).into());
            }
            task.done = true;
            Ok(format!("completed #{id}: {}", task.title))
        }
        Command::Remove(id) => {
            let t = store.remove(id)?;
            Ok(format!("removed #{}: {}", t.id, t.title))
        }
        Command::List { all } => {
            let mut tasks: Vec<_> = store.all().into_iter().filter(|t| all || !t.done).collect();
            tasks.sort_by(|a, b| b.priority.cmp(&a.priority).then(a.id.cmp(&b.id)));
            let lines: Vec<String> = tasks
                .iter()
                .map(|t| format!("  [{}] #{} {} ({})", if t.done { "x" } else { " " }, t.id, t.title, t.priority))
                .collect();
            Ok(if lines.is_empty() { "  nothing to do!".into() } else { lines.join("\n") })
        }
    }
}

fn main() {
    let mut store = MemoryStore::default();
    let session = [
        "add buy milk",
        "add -p high fix the login bug",
        "add -p low water plants",
        "list",
        "done 2",
        "done #2",
        "rm 7",
        "add -p urgent panic",
        "frobnicate",
        "rm 3",
        "list --all",
    ];
    for line in session {
        println!("> {line}");
        match run(&mut store, line) {
            Ok(out) => println!("{out}"),
            Err(e) => println!("error: {e}"),
        }
    }
}`,
            output: r`> add buy milk
added #1
> add -p high fix the login bug
added #2
> add -p low water plants
added #3
> list
  [ ] #2 fix the login bug (HIGH)
  [ ] #1 buy milk (normal)
  [ ] #3 water plants (low)
> done 2
completed #2: fix the login bug
> done #2
error: task #2 is already done
> rm 7
error: no task #7
> add -p urgent panic
error: unknown priority 'urgent'
> frobnicate
error: unknown command 'frobnicate'
> rm 3
removed #3: water plants
> list --all
  [x] #2 fix the login bug (HIGH)
  [ ] #1 buy milk (normal)`,
            experiments: [
              { label: 'Add a command but don’t handle it', find: '        List { all: bool },\n    }', replace: '        List { all: bool },\n        Undo,\n    }', explain: 'run() matches on Command, and match must be exhaustive (E0004). The compiler hands you a to-do list of every place the new command needs handling.' },
              { label: 'Pass the store immutably', find: 'fn run(store: &mut impl Store, line: &str)', replace: 'fn run(store: &impl Store, line: &str)', explain: 'add, get_mut and remove take &mut self, so they can’t be called through a shared reference. The signature documents that run changes the store.' },
            ],
          },
          {
            title: 'Saving and loading with line-numbered errors',
            note: 'A simple “id|status|title” text format. load() collects into Result<Vec<Task>, LoadError>, so the first bad line stops everything and the error says exactly where it is.',
            code: r`#[derive(Debug, Clone, PartialEq)]
struct Task {
    id: u32,
    title: String,
    done: bool,
}

#[derive(Debug, PartialEq)]
enum LoadError {
    BadLine { line: usize, reason: String },
}

fn save(tasks: &[Task]) -> String {
    tasks
        .iter()
        .map(|t| format!("{}|{}|{}\n", t.id, if t.done { "x" } else { "-" }, t.title.replace('|', "/")))
        .collect()
}

fn load(text: &str) -> Result<Vec<Task>, LoadError> {
    text.lines()
        .enumerate()
        .filter(|(_, l)| !l.trim().is_empty() && !l.starts_with('#'))
        .map(|(i, l)| {
            let bad = |reason: &str| LoadError::BadLine { line: i + 1, reason: reason.to_string() };
            let mut parts = l.splitn(3, '|');
            let id = parts.next().and_then(|s| s.parse().ok()).ok_or_else(|| bad("missing or bad id"))?;
            let done = match parts.next() {
                Some("x") => true,
                Some("-") => false,
                _ => return Err(bad("status must be x or -")),
            };
            let title = parts.next().filter(|t| !t.is_empty()).ok_or_else(|| bad("missing title"))?;
            Ok(Task { id, title: title.to_string(), done })
        })
        .collect()
}

fn main() {
    let tasks = vec![
        Task { id: 1, title: "buy milk".into(), done: false },
        Task { id: 2, title: "fix|bug".into(), done: true },
    ];
    let text = save(&tasks);
    print!("{text}");
    let back = load(&text).unwrap();
    println!("round trip ok? {}", back[0] == tasks[0] && back[1].title == "fix/bug");

    let edited = "# my tasks\n1|-|buy milk\n\n2|?|broken\n";
    println!("{:?}", load(edited));
    println!("{:?}", load("x|-|no id").unwrap_err());
}`,
            output: r`1|-|buy milk
2|x|fix/bug
round trip ok? true
Err(BadLine { line: 4, reason: "status must be x or -" })
BadLine { line: 1, reason: "missing or bad id" }`,
            experiments: [
              { label: 'Return a plain Vec', find: 'fn load(text: &str) -> Result<Vec<Task>, LoadError> {', replace: 'fn load(text: &str) -> Vec<Task> {', explain: 'The map produces Results, and a Vec<Task> can’t be collected from Result items. Collecting into Result<Vec<_>, _> is what makes the first error stop the whole load.' },
              { label: 'Accept any status', find: '                Some("-") => false,\n                _ => return Err(bad("status must be x or -")),', replace: '                _ => false,', explain: 'Now it compiles and loads the broken line as “not done” without complaint. Silent fallbacks hide corrupt data; explicit errors surface it.' },
            ],
          },
        ],
        remember: [
          'Parse text into enums at the edge',
          'Traits for storage make logic testable',
          'One error enum + From impls = clean ?',
          'Keep main thin; keep run() pure',
        ],
        mistake: {
          bad: r`fn main() {
    // 300 lines: parse args, read file, update tasks,
    // print output, write file, all in one function
}`,
          why: 'Nothing can be tested without running the whole program against real files, so bugs hide until users find them.',
          fix: r`fn main() {
    let line = read_args();
    match run(&mut store, &line) {   // pure, tested logic
        Ok(out) => println!("{out}"),
        Err(e) => eprintln!("error: {e}"),
    }
}`,
        },
        quiz: {
          q: 'Why does run() take &mut impl Store instead of &mut MemoryStore?',
          options: ['It is faster', 'Any storage (memory, file, database, fake) can be used without changing run()', 'MemoryStore is private', 'Traits are required for &mut'],
          answer: 1,
          why: 'Depending on the trait, not the concrete type, lets you swap implementations, including fakes in tests.',
        },
      },
      {
        id: 'idioms',
        title: 'Idioms & anti-patterns',
        tag: 'borrow wisely, flat code, clear types, no clone-itis',
        official: 'https://rust-unofficial.github.io/patterns/',
        intro: 'Code that compiles isn’t always code that reads well. Experienced Rustaceans share a set of habits: borrow instead of cloning, take the most general input, return early, encode states in enums, and lean on iterators. This lesson collects them, along with the anti-patterns that make code slow, noisy or fragile.',
        points: [
          'Take &str, &[T] and impl AsRef / impl IntoIterator; return owned values.',
          'Avoid clone() just to silence the borrow checker. Restructure, borrow, or move instead.',
          'Use ?, let-else and early returns to keep the happy path flat.',
          'Prefer enums over bool flags and Option fields that only make sense together.',
          'Implement Default and use ..Default::default() for structs with many fields.',
          'Use iterators instead of index loops; use retain, dedup, sort_by_key instead of manual removal.',
          'unwrap() is for tests, examples and truly impossible cases; prefer expect("why") or ?.',
        ],
        deep: [
          {
            h: 'Accept borrowed, general inputs',
            text: [
              'The most flexible signature asks for the least. `&str` accepts literals, `&String` and slices. `&[T]` accepts arrays, Vecs and parts of them. `impl AsRef<Path>` takes `&str`, `String` and `PathBuf` alike. `impl IntoIterator` takes any collection or iterator. Your function gets easier to call and copies nothing.',
            ],
            code: r`use std::path::Path;

fn file_ext(p: impl AsRef<Path>) -> Option<String> {
    p.as_ref().extension().map(|e| e.to_string_lossy().into_owned())
}

fn total(xs: &[i32]) -> i32 {
    xs.iter().sum()
}

fn shout_all<I, S>(items: I) -> Vec<String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    items.into_iter().map(|s| s.as_ref().to_uppercase()).collect()
}

fn main() {
    let owned = String::from("notes.md");
    println!("{:?} {:?} {:?}", file_ext("main.rs"), file_ext(&owned), file_ext(Path::new("README")));
    let v = vec![1, 2, 3];
    println!("{} {} {}", total(&v), total(&[4, 5]), total(&v[1..]));
    println!("{:?} {:?}", shout_all(["a", "b"]), shout_all(vec![String::from("c")]));
}`,
          },
          {
            h: 'Make invalid states unrepresentable',
            text: [
              'A struct with `connected: bool, authed: bool, user: Option<String>` has eight combinations, and most of them are nonsense (authed but not connected?). An enum with one variant per real state, each carrying only the data that state needs, makes the nonsense impossible to write. Transitions become methods that consume the old state.',
            ],
            code: r`#[derive(Debug)]
enum Conn {
    Disconnected,
    Connected { addr: String },
    Authed { addr: String, user: String },
}

impl Conn {
    fn login(self, user: &str) -> Result<Conn, (Conn, String)> {
        match self {
            Conn::Connected { addr } => Ok(Conn::Authed { addr, user: user.to_string() }),
            other => {
                let msg = format!("can't log in from {other:?}");
                Err((other, msg))
            }
        }
    }
}

fn main() {
    let c = Conn::Connected { addr: "10.0.0.1".into() };
    let c = c.login("ana").unwrap();
    println!("{:?}", c);
    if let Err((_, msg)) = Conn::Disconnected.login("bo") {
        println!("{msg}");
    }
}`,
          },
          {
            h: 'Iterators over index loops',
            text: [
              'Index loops invite off-by-one errors and bounds checks. `zip` walks two collections together, `enumerate` gives positions when you truly need them, and `retain` removes items in place without the classic “removing while iterating” bug.',
            ],
            code: r`fn main() {
    let names = ["ana", "bo", "cy"];
    let scores = [90, 72, 85];

    // Instead of: for i in 0..names.len() { if scores[i] > 80 { … names[i] … } }
    for (name, score) in names.iter().zip(scores) {
        if score > 80 {
            println!("{name}: {score}");
        }
    }
    let best = names.iter().zip(scores).max_by_key(|&(_, s)| s).map(|(n, _)| n);
    println!("best: {:?}", best);

    let mut v = vec![1, 2, 3, 4, 5, 6];
    v.retain(|x| x % 2 == 0); // instead of removing by index in a loop
    let mut words = vec!["b", "a", "b", "c", "a"];
    words.sort_unstable();
    words.dedup();
    println!("{:?} {:?}", v, words);
}`,
          },
          {
            h: 'Anti-patterns to unlearn',
            text: [
              'Each of these compiles, which is what makes them sneaky. Clippy catches several of them automatically.',
            ],
            lang: 'text',
            code: r`Anti-pattern                              Do this instead
------------------------------------------------------------------------------
.clone() to make the borrow checker quiet  borrow, restructure, or move
fn f(s: &String) / fn f(v: &Vec<T>)        fn f(s: &str) / fn f(v: &[T])
.unwrap() on user input / I/O              ?, expect("reason"), or match
for i in 0..v.len() { v[i] … }             for x in &v / iter().enumerate()
bool flags that must agree                 an enum of real states
Rc<RefCell<T>> everywhere                  clear ownership; pass &mut
Deref to fake inheritance                  composition + explicit methods
String everywhere for ids, units           newtypes
catch-all _ => {} hiding new variants      list variants explicitly
#[allow(warnings)] at the crate root       fix or narrowly allow one lint`,
          },
        ],
        examples: [
          {
            title: 'Constructors, Default and general parameters',
            note: 'Settings::new sets the fields that matter and fills the rest from Default. Struct update syntax (..base.clone()) copies everything else. count_tags accepts any iterator of &str.',
            code: r`use std::collections::HashMap;

#[derive(Debug, Clone, Default)]
struct Settings {
    name: String,
    retries: u32,
    verbose: bool,
    tags: Vec<String>,
}

impl Settings {
    fn new(name: impl Into<String>) -> Self {
        Settings { name: name.into(), retries: 3, ..Default::default() }
    }
}

fn count_tags<'a>(items: impl IntoIterator<Item = &'a str>) -> HashMap<&'a str, usize> {
    let mut map = HashMap::new();
    for t in items {
        *map.entry(t).or_insert(0) += 1;
    }
    map
}

fn longest<'a>(words: &[&'a str]) -> Option<&'a str> {
    words.iter().copied().max_by_key(|w| w.len())
}

fn main() {
    let base = Settings::new("crawler");
    let loud = Settings { verbose: true, tags: vec!["net".into(), "io".into()], ..base.clone() };
    println!("{:?}", base);
    println!("{} retries={} verbose={} tags={:?}", loud.name, loud.retries, loud.verbose, loud.tags);

    let counts = count_tags(["io", "net", "io"]);
    let from_vec = count_tags(loud.tags.iter().map(|s| s.as_str()));
    println!("io x{} | {} distinct", counts["io"], from_vec.len());

    let words = vec!["hi", "hello", "hey"];
    println!("{:?} {:?}", longest(&words), longest(&[]));
}`,
            output: r`Settings { name: "crawler", retries: 3, verbose: false, tags: [] }
crawler retries=3 verbose=true tags=["net", "io"]
io x2 | 2 distinct
Some("hello") None`,
            experiments: [
              { label: 'Use base after moving it', find: '..base.clone() };', replace: '..base };', explain: 'Struct update moves the remaining fields out of base, and name is a String, so base is partly moved. Clone it (as before) or stop using base afterwards.' },
              { label: 'Take &Vec instead of a slice', find: "fn longest<'a>(words: &[&'a str]) -> Option<&'a str> {", replace: "fn longest<'a>(words: &Vec<&'a str>) -> Option<&'a str> {", explain: '&Vec only accepts Vecs, so longest(&[]) (an array) no longer compiles. &[T] accepts arrays, Vecs and slices of either.' },
            ],
          },
          {
            title: 'Flat code with guard clauses, let-else and ?',
            note: 'No pyramid of nested if and match: each problem returns early, and the happy path reads straight down. as_deref turns &Option<String> into Option<&str> so it can be matched against literals.',
            code: r`struct Order {
    id: u32,
    items: Vec<(String, u32)>,
    coupon: Option<String>,
}

fn checkout(order: &Order, stock: &[(&str, u32)]) -> Result<u32, String> {
    if order.items.is_empty() {
        return Err(format!("order {} is empty", order.id));
    }
    let mut total = 0;
    for (name, qty) in &order.items {
        let Some(&(_, price)) = stock.iter().find(|(n, _)| *n == name.as_str()) else {
            return Err(format!("{name} is not sold here"));
        };
        total += price * qty;
    }
    let discount = match order.coupon.as_deref() {
        Some("HALF") => total / 2,
        Some(code) => return Err(format!("coupon {code} is not valid")),
        None => 0,
    };
    Ok(total - discount)
}

fn main() {
    let stock = [("pen", 120), ("book", 900)];
    let orders = [
        Order { id: 1, items: vec![("pen".into(), 2), ("book".into(), 1)], coupon: None },
        Order { id: 2, items: vec![("book".into(), 2)], coupon: Some("HALF".into()) },
        Order { id: 3, items: vec![], coupon: None },
        Order { id: 4, items: vec![("lamp".into(), 1)], coupon: None },
        Order { id: 5, items: vec![("pen".into(), 1)], coupon: Some("FREE".into()) },
    ];
    for o in &orders {
        match checkout(o, &stock) {
            Ok(cents) => println!("order {}: {}.{:02}", o.id, cents / 100, cents % 100),
            Err(e) => println!("order {}: error: {e}", o.id),
        }
    }
}`,
            output: r`order 1: 11.40
order 2: 9.00
order 3: error: order 3 is empty
order 4: error: lamp is not sold here
order 5: error: coupon FREE is not valid`,
            experiments: [
              { label: 'let-else that doesn’t leave', find: 'return Err(format!("{name} is not sold here"));', replace: 'println!("skipping {name}");', explain: 'The else block of let-else must diverge (return, break, continue or panic), because after it there’d be no price to use. The compiler insists (E0308).' },
              { label: 'Match the Option<String> directly', find: 'match order.coupon.as_deref() {', replace: 'match order.coupon {', explain: 'Now the patterns compare a String with "HALF", a &str literal, which doesn’t match types. as_deref borrows the inside as Option<&str>.' },
            ],
          },
        ],
        remember: [
          'Borrow general, return owned',
          'Flat code: guard clauses, let-else, ?',
          'Enums for states, newtypes for meanings',
          'clippy is your idiom tutor',
        ],
        mistake: {
          bad: r`fn print_names(names: Vec<String>) {
    for n in names { println!("{n}"); }
}
print_names(team.clone());   // clone just to keep team`,
          why: 'The function takes ownership it doesn’t need, forcing every caller to clone the whole Vec and every String in it.',
          fix: r`fn print_names(names: &[String]) {
    for n in names { println!("{n}"); }
}
print_names(&team);`,
        },
        quiz: {
          q: 'Which parameter type accepts the most callers for read-only text?',
          options: ['String', '&String', '&str', 'Box<str>'],
          answer: 2,
          why: '&str accepts string literals, &String (by deref coercion) and slices of either, without any allocation.',
        },
      },
    ],
  },
];
