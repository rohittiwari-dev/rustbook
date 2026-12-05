// More lessons, intermediate: traits in depth, operator overloading, lifetimes
// in depth, testing in depth, closures in depth and iterators in depth.
// Same shape as new-lessons.js (inserted after the lesson named in `after`).
const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const moreLessons2 = {
  'traits-deep': {
    after: 'common-traits',
    title: 'Traits in depth',
    tag: 'default methods, assoc consts, supertraits, orphan rule',
    official: B + 'ch20-02-advanced-traits.html',
    intro: 'Traits are Rust’s main tool for sharing behaviour, and they do far more than list method names. They can provide default code, carry constants, build on other traits, and add methods to types you didn’t write. This lesson collects the patterns you’ll meet in every real codebase.',
    points: [
      'Default methods: implement one required method and get several others for free (that’s how Iterator gives you 70+ methods).',
      'Associated consts: const LEGS: u32; inside a trait, read as Self::LEGS or Dog::LEGS.',
      'Supertraits: trait Animal: Named means “to be an Animal you must also be Named”.',
      'Orphan rule: you may implement a trait for a type only if the trait or the type is defined in your crate.',
      'Newtype pattern: wrap a foreign type in a one-field struct to implement foreign traits on it.',
      'Fully qualified syntax <Type as Trait>::method picks between methods with the same name.',
      'Extension traits add methods to existing types like str or Vec.',
    ],
    deep: [
      {
        h: 'Default methods: write one, get many',
        text: [
          'A trait can ship ready-made methods that are built from the ones you must write. Implementers get them for free and may still override them, for example with a faster version. This is exactly how `Iterator` works: you write `next`, and `map`, `filter`, `sum` and friends come along.',
        ],
        code: r`trait Shape {
    fn area(&self) -> f64;           // required
    fn name(&self) -> String {       // default
        String::from("shape")
    }
    fn describe(&self) -> String {   // default built on the others
        format!("{} with area {:.1}", self.name(), self.area())
    }
}

struct Square(f64);
struct Circle(f64);

impl Shape for Square {
    fn area(&self) -> f64 { self.0 * self.0 }
}

impl Shape for Circle {
    fn area(&self) -> f64 { 3.14159 * self.0 * self.0 }
    fn name(&self) -> String { format!("circle r={}", self.0) } // override
}

fn main() {
    println!("{}", Square(3.0).describe());
    println!("{}", Circle(1.0).describe());
}`,
      },
      {
        h: 'Associated types vs generic parameters',
        text: [
          'Use an associated type when each implementing type has exactly one natural answer: an iterator over a `Vec<String>` yields `String`, full stop. Use a generic parameter when one type can sensibly implement the trait many times: a `Meters` value can be added to `Meters` and also to `Feet`.',
          'The payoff of associated types is less typing for users: you write `I: Iterator<Item = u32>` rather than carrying an extra type parameter around everywhere.',
        ],
        code: r`trait Container {
    type Item;                         // one answer per implementer
    fn get(&self, i: usize) -> Option<&Self::Item>;
    fn first(&self) -> Option<&Self::Item> { self.get(0) }
}

struct Names(Vec<String>);

impl Container for Names {
    type Item = String;
    fn get(&self, i: usize) -> Option<&String> { self.0.get(i) }
}

trait Convert<T> {                     // many answers per implementer
    fn convert(&self) -> T;
}

struct Celsius(f64);
impl Convert<f64> for Celsius { fn convert(&self) -> f64 { self.0 } }
impl Convert<String> for Celsius { fn convert(&self) -> String { format!("{}°C", self.0) } }

fn main() {
    let n = Names(vec!["ana".into(), "bo".into()]);
    println!("{:?} {:?}", n.first(), n.get(5));
    let t = Celsius(21.5);
    let as_num: f64 = t.convert();
    let as_text: String = t.convert();
    println!("{as_num} / {as_text}");
}`,
      },
      {
        h: 'Generic impls and marker traits',
        text: [
          'You can implement a trait for every type that meets a bound: `impl<T: Display> Loud for T`. This is a blanket implementation, and std uses it everywhere (every `T: Display` gets `to_string()` this way).',
          'Marker traits have no methods at all. `Copy`, `Send`, `Sync` and `Eq` are promises about a type rather than behaviour. You can make your own to tag types for your APIs.',
        ],
        code: r`use std::fmt::Display;

trait Loud {
    fn loud(&self) -> String;
}

impl<T: Display> Loud for T {
    fn loud(&self) -> String {
        self.to_string().to_uppercase() + "!"
    }
}

trait Verified {}                // a marker trait
struct Email(String);
impl Verified for Email {}

fn send<T: Verified + AsRef<str>>(to: &T) { println!("sending to {}", to.as_ref()); }
impl AsRef<str> for Email { fn as_ref(&self) -> &str { &self.0 } }

fn main() {
    println!("{} {} {}", "hey".loud(), 42.loud(), 'x'.loud());
    send(&Email("ana@example.com".into()));
}`,
      },
      {
        h: 'Trait objects need dyn-compatible traits',
        text: [
          'If you plan to store `Box<dyn MyTrait>`, keep its methods dyn compatible: no generic methods, and no returning `Self`. A common trick is to put the troublesome method behind `where Self: Sized`, which keeps it callable on concrete types while still allowing `dyn MyTrait`.',
        ],
        code: r`trait Plugin {
    fn name(&self) -> String;
    fn boxed_clone(&self) -> Box<dyn Plugin>;
    fn with_suffix(self, s: &str) -> String where Self: Sized {
        self.name() + s
    }
}

#[derive(Clone)]
struct Upper;
impl Plugin for Upper {
    fn name(&self) -> String { "upper".into() }
    fn boxed_clone(&self) -> Box<dyn Plugin> { Box::new(self.clone()) }
}

fn main() {
    let plugins: Vec<Box<dyn Plugin>> = vec![Box::new(Upper)];
    let copies: Vec<Box<dyn Plugin>> = plugins.iter().map(|p| p.boxed_clone()).collect();
    println!("{} plugin(s), first is {}", copies.len(), copies[0].name());
    println!("{}", Upper.with_suffix("-v2"));
}`,
      },
    ],
    examples: [
      {
        title: 'Defaults, consts and a supertrait',
        note: 'Animal requires Named, so every Animal can call self.name(). Dog relies on the default speak(); Bird overrides it.',
        code: r`trait Named {
    fn name(&self) -> String;
}

trait Animal: Named {
    const LEGS: u32;
    fn sound(&self) -> &'static str;
    fn speak(&self) -> String {
        format!("{} the {}-legged says {}", self.name(), Self::LEGS, self.sound())
    }
}

struct Dog { name: String }
struct Bird;

impl Named for Dog {
    fn name(&self) -> String { self.name.clone() }
}
impl Animal for Dog {
    const LEGS: u32 = 4;
    fn sound(&self) -> &'static str { "woof" }
}

impl Named for Bird {
    fn name(&self) -> String { "Tweety".to_string() }
}
impl Animal for Bird {
    const LEGS: u32 = 2;
    fn sound(&self) -> &'static str { "tweet" }
    fn speak(&self) -> String {
        format!("{} sings {}!", self.name(), self.sound().repeat(2))
    }
}

fn chorus<A: Animal>(animals: &[A]) -> Vec<String> {
    animals.iter().map(|a| a.speak()).collect()
}

fn main() {
    let dogs = [Dog { name: "Rex".into() }, Dog { name: "Fido".into() }];
    for line in chorus(&dogs) {
        println!("{line}");
    }
    println!("{}", Bird.speak());
    println!("total legs: {}", Dog::LEGS * 2 + Bird::LEGS);
}`,
        experiments: [
          { label: 'Skip the supertrait impl', find: 'impl Named for Bird {\n    fn name(&self) -> String { "Tweety".to_string() }\n}\n', replace: '', explain: 'Animal: Named means Bird must be Named before it can be an Animal. The compiler points at the missing impl.' },
          { label: 'Forget the associated const', find: '    const LEGS: u32 = 2;\n', replace: '', explain: 'LEGS has no default, so every implementer must provide it (E0046), exactly like a required method.' },
        ],
      },
      {
        title: 'Orphan rule, newtype and same-named methods',
        note: 'You can’t implement Display for Vec<String> (both are foreign), but you can for your own List wrapper. Human has three fly methods; the call syntax decides which one runs.',
        code: r`use std::fmt;

struct List(Vec<String>);

impl fmt::Display for List {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "[{}]", self.0.join(" | "))
    }
}

trait Pilot { fn fly(&self) -> String; }
trait Wizard { fn fly(&self) -> String; }
struct Human;

impl Pilot for Human {
    fn fly(&self) -> String { "This is your captain speaking.".into() }
}
impl Wizard for Human {
    fn fly(&self) -> String { "Up!".into() }
}
impl Human {
    fn fly(&self) -> String { "*waving arms furiously*".into() }
}

trait Shout {
    fn shout(&self) -> String;
}
impl Shout for str {
    fn shout(&self) -> String { self.to_uppercase() + "!" }
}

fn main() {
    let l = List(vec!["a".into(), "b".into()]);
    println!("{l}");
    let h = Human;
    println!("{}", h.fly());
    println!("{}", Pilot::fly(&h));
    println!("{}", <Human as Wizard>::fly(&h));
    println!("{}", "hello".shout());
}`,
        experiments: [
          { label: 'Implement Display for Vec directly', find: 'impl fmt::Display for List {', replace: 'impl fmt::Display for Vec<String> {', explain: 'Orphan rule (E0117): neither Display nor Vec belongs to your crate. If this were allowed, two crates could write conflicting impls. The newtype List is the standard fix.' },
          { label: 'Remove the inherent fly', find: 'impl Human {\n    fn fly(&self) -> String { "*waving arms furiously*".into() }\n}\n', replace: '', explain: 'Now h.fly() matches both Pilot::fly and Wizard::fly, so the call is ambiguous (E0034). Spell out which one you mean.' },
        ],
      },
    ],
    remember: [
      'Required + default methods = small impls, big APIs',
      'Associated type: one answer per type. Generic param: many.',
      'trait A: B means every A is also a B',
      'Orphan rule: your trait or your type. Otherwise, newtype.',
    ],
    mistake: {
      bad: r`impl std::fmt::Display for Vec<u8> {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { Ok(()) }
}`,
      why: 'error[E0117]: only traits defined in the current crate can be implemented for types defined outside of the crate.',
      fix: r`struct Bytes(Vec<u8>);
impl std::fmt::Display for Bytes { /* … */ }`,
    },
    quiz: {
      q: 'You write trait Animal: Named { … }. What does that require?',
      options: ['Animal inherits Named’s fields', 'Every type implementing Animal must also implement Named', 'Named must implement Animal', 'Nothing, it is a comment'],
      answer: 1,
      why: 'A supertrait is a requirement: impl Animal for T only compiles if T: Named, and Animal’s methods may call Named’s.',
    },
  },

  operators: {
    after: 'traits-deep',
    title: 'Operator overloading',
    tag: 'Add, Mul, Neg, Index, AddAssign, Ord',
    official: 'https://doc.rust-lang.org/std/ops/index.html',
    intro: 'In Rust, every operator is a trait in disguise. a + b is Add::add(a, b), v[i] is Index::index(&v, i), and a < b is PartialOrd::lt(&a, &b). Implement the trait and your own types get the operator, which makes maths-heavy code read like the formula on paper.',
    points: [
      'Arithmetic: Add, Sub, Mul, Div, Rem, Neg. Each has an Output associated type.',
      'Compound assignment: AddAssign (+=), SubAssign (-=), and so on, take &mut self.',
      'Index / IndexMut power v[i] and v[i] = x, with any index type you like.',
      'Comparison: PartialEq (==, !=) and PartialOrd (<, >, <=, >=); Eq and Ord for total orders.',
      'The right-hand side can be a different type: impl Mul<f64> for Vec2.',
      'Overload only when the meaning is obvious. A + that sends an email surprises everyone.',
    ],
    deep: [
      {
        h: 'Operators are just traits',
        text: [
          'The compiler rewrites each operator into a trait method call. That’s why you can look up what `+` means for any type in its docs: find the `Add` impls. It’s also why operators work in generic code: `T: Add<Output = T>` means “T supports +”.',
        ],
        lang: 'text',
        code: r`a + b      Add::add(a, b)              a += b    AddAssign::add_assign(&mut a, b)
a - b      Sub::sub(a, b)              -a        Neg::neg(a)
a * b      Mul::mul(a, b)              !a        Not::not(a)
a / b      Div::div(a, b)              a & b     BitAnd::bitand(a, b)
a % b      Rem::rem(a, b)              a << b    Shl::shl(a, b)
v[i]       *Index::index(&v, i)        v[i] = x  *IndexMut::index_mut(&mut v, i) = x
a == b     PartialEq::eq(&a, &b)       a < b     PartialOrd::lt(&a, &b)
*x         *Deref::deref(&x)           f(x)      Fn::call(&f, (x,))`,
      },
      {
        h: 'Different types on each side',
        text: [
          '`impl Mul<f64> for Meters` covers `meters * 2.0`. Writing `2.0 * meters` needs a second impl, on `f64`. That one is allowed by the orphan rule because `Meters`, a local type, appears as the type parameter. The Output can be anything: multiplying two lengths here gives a plain area number.',
        ],
        code: r`use std::ops::Mul;

#[derive(Debug, Clone, Copy)]
struct Meters(f64);

impl Mul<f64> for Meters {
    type Output = Meters;
    fn mul(self, k: f64) -> Meters { Meters(self.0 * k) }
}

impl Mul<Meters> for f64 {
    type Output = Meters;
    fn mul(self, m: Meters) -> Meters { Meters(self * m.0) }
}

impl Mul for Meters {
    type Output = f64; // square meters
    fn mul(self, other: Meters) -> f64 { self.0 * other.0 }
}

fn main() {
    let side = Meters(3.0);
    println!("{:?} {:?}", side * 2.0, 2.0 * side);
    println!("area = {} m²", side * Meters(4.0));
}`,
      },
      {
        h: 'Operators on references for big types',
        text: [
          '`Add::add` takes `self` by value, so `a + b` moves both sides. That’s free for small `Copy` types, but for a type holding a `Vec` you’d lose your values. Implement the operator for references too, `impl Add for &Poly`, and write `&a + &b` to keep both.',
        ],
        code: r`use std::ops::Add;

#[derive(Debug, Clone, PartialEq)]
struct Poly(Vec<i32>); // coefficients: 3 + 2x + x² = [3, 2, 1]

impl Add for &Poly {
    type Output = Poly;
    fn add(self, other: &Poly) -> Poly {
        let n = self.0.len().max(other.0.len());
        let get = |p: &Poly, i: usize| p.0.get(i).copied().unwrap_or(0);
        Poly((0..n).map(|i| get(self, i) + get(other, i)).collect())
    }
}

fn main() {
    let a = Poly(vec![3, 2, 1]);
    let b = Poly(vec![1, 1]);
    let c = &a + &b;
    println!("{:?} + {:?} = {:?}", a, b, c);
    println!("{}", &c + &Poly(vec![0]) == c);
}`,
      },
      {
        h: 'Comparing by hand: PartialOrd and Ord',
        text: [
          'Derived `Ord` compares fields top to bottom. When you want a different rule, such as highest score first, then name A to Z, implement `Ord` yourself and make `PartialOrd` call it. Keep it consistent with `PartialEq`: if `a == b` then `a.cmp(&b)` must be `Equal`.',
          '`Ordering::then_with` chains tie-breakers; `.reverse()` flips a comparison.',
        ],
        code: r`use std::cmp::Ordering;

#[derive(Debug, PartialEq, Eq)]
struct Player { name: String, score: u32 }

impl Ord for Player {
    fn cmp(&self, other: &Self) -> Ordering {
        other.score.cmp(&self.score)                  // high score first
            .then_with(|| self.name.cmp(&other.name)) // then A to Z
    }
}

impl PartialOrd for Player {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> { Some(self.cmp(other)) }
}

fn main() {
    let mut board = vec![
        Player { name: "cy".into(), score: 70 },
        Player { name: "ana".into(), score: 90 },
        Player { name: "bo".into(), score: 70 },
    ];
    board.sort();
    for p in &board { println!("{:>3} {}", p.score, p.name); }
    println!("ana ranks before bo? {}", board[0] < board[1]);
    println!("best: {:?}", board.iter().min().map(|p| &p.name));
}`,
      },
    ],
    examples: [
      {
        title: 'A 2D vector type',
        note: 'Vec2 is Copy, so using vel several times is fine: each + or * gets its own copy. AddAssign makes pos += vel work in place.',
        code: r`use std::ops::{Add, AddAssign, Mul, Neg, Sub};

#[derive(Debug, Clone, Copy, PartialEq)]
struct Vec2 {
    x: f64,
    y: f64,
}

impl Add for Vec2 {
    type Output = Vec2;
    fn add(self, o: Vec2) -> Vec2 { Vec2 { x: self.x + o.x, y: self.y + o.y } }
}

impl Sub for Vec2 {
    type Output = Vec2;
    fn sub(self, o: Vec2) -> Vec2 { Vec2 { x: self.x - o.x, y: self.y - o.y } }
}

impl Mul<f64> for Vec2 {
    type Output = Vec2;
    fn mul(self, k: f64) -> Vec2 { Vec2 { x: self.x * k, y: self.y * k } }
}

impl Neg for Vec2 {
    type Output = Vec2;
    fn neg(self) -> Vec2 { Vec2 { x: -self.x, y: -self.y } }
}

impl AddAssign for Vec2 {
    fn add_assign(&mut self, o: Vec2) {
        self.x += o.x;
        self.y += o.y;
    }
}

fn main() {
    let mut pos = Vec2 { x: 0.0, y: 0.0 };
    let vel = Vec2 { x: 1.5, y: -0.5 };
    for _ in 0..4 {
        pos += vel;
    }
    println!("after 4 steps: {:?}", pos);
    println!("doubled: {:?}", vel * 2.0);
    println!("reversed: {:?}", -vel);
    println!("back to start: {:?}", pos - vel * 4.0);
    println!("pos == vel * 4? {}", pos == vel * 4.0);
}`,
        experiments: [
          { label: 'Multiply the other way round', find: 'println!("doubled: {:?}", vel * 2.0);', replace: 'println!("doubled: {:?}", 2.0 * vel);', explain: 'Only Vec2 * f64 is implemented. f64 * Vec2 is a different impl (impl Mul<Vec2> for f64) that nobody wrote.' },
          { label: 'Remove Copy from the derive', find: '#[derive(Debug, Clone, Copy, PartialEq)]', replace: '#[derive(Debug, Clone, PartialEq)]', explain: 'Without Copy, the first pos += vel inside the loop is fine, but vel * 2.0 moves vel, and later uses fail with “use of moved value”.' },
        ],
      },
      {
        title: 'A grid you can index with (row, col)',
        note: 'The index type can be anything: here it’s a tuple. Index gives read access, IndexMut makes g[(r, c)] = x work.',
        code: r`use std::fmt;
use std::ops::{Index, IndexMut};

struct Grid {
    w: usize,
    h: usize,
    cells: Vec<char>,
}

impl Grid {
    fn new(w: usize, h: usize) -> Self {
        Grid { w, h, cells: vec!['.'; w * h] }
    }
}

impl Index<(usize, usize)> for Grid {
    type Output = char;
    fn index(&self, (row, col): (usize, usize)) -> &char {
        assert!(row < self.h && col < self.w, "({row}, {col}) is off the grid");
        &self.cells[row * self.w + col]
    }
}

impl IndexMut<(usize, usize)> for Grid {
    fn index_mut(&mut self, (row, col): (usize, usize)) -> &mut char {
        assert!(row < self.h && col < self.w, "({row}, {col}) is off the grid");
        &mut self.cells[row * self.w + col]
    }
}

impl fmt::Display for Grid {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for row in self.cells.chunks(self.w) {
            writeln!(f, "{}", row.iter().collect::<String>())?;
        }
        Ok(())
    }
}

fn main() {
    let mut g = Grid::new(5, 3);
    g[(0, 0)] = 'S';
    g[(1, 2)] = '#';
    g[(2, 4)] = 'E';
    print!("{g}");
    println!("middle cell is {:?}", g[(1, 2)]);
}`,
        experiments: [
          { label: 'Write off the edge', find: "g[(2, 4)] = 'E';", replace: "g[(3, 4)] = 'E';", explain: 'Row 3 doesn’t exist in a 3-row grid. Our assert! catches it with a clear message instead of silently writing into the wrong cell.' },
          { label: 'Remove IndexMut', find: 'impl IndexMut<(usize, usize)> for Grid {\n    fn index_mut(&mut self, (row, col): (usize, usize)) -> &mut char {\n        assert!(row < self.h && col < self.w, "({row}, {col}) is off the grid");\n        &mut self.cells[row * self.w + col]\n    }\n}\n', replace: '', explain: 'Index alone only gives read access. Assigning through g[(0, 0)] = … needs IndexMut.' },
        ],
      },
    ],
    remember: [
      'a + b is Add::add(a, b): operators are traits',
      'Output can differ from the inputs',
      'For big types, implement ops on &T to avoid moves',
      'Custom Ord must agree with PartialEq',
    ],
    mistake: {
      bad: r`#[derive(Debug)]
struct Money(i64);
let total = Money(5) + Money(7);`,
      why: 'error[E0369]: cannot add Money to Money. Deriving Debug does not give you +.',
      fix: r`impl std::ops::Add for Money {
    type Output = Money;
    fn add(self, o: Money) -> Money { Money(self.0 + o.0) }
}`,
    },
    quiz: {
      q: 'Which trait do you implement so that grid[(1, 2)] = \'x\' compiles?',
      options: ['Index', 'IndexMut', 'AddAssign', 'Deref'],
      answer: 1,
      why: 'Reading uses Index; assigning through an index needs IndexMut, which hands out a &mut to the slot.',
    },
  },

  'lifetimes-deep': {
    after: 'lifetimes',
    title: 'Lifetimes in depth',
    tag: "structs with refs, 'static, two lifetimes, variance",
    official: 'https://doc.rust-lang.org/nomicon/lifetimes.html',
    intro: 'Lifetimes never change how long a value lives. They are labels that describe which borrows must stay valid as long as which other borrows. Once you can read them, you can write structs that hold references, explain what \'static really means, and decode the trickiest borrow-checker messages.',
    points: [
      'A struct that holds a reference needs a lifetime: struct Parser<\'a> { input: &\'a str }.',
      'Return &\'a str (not &str tied to &self) to hand out slices that outlive the struct.',
      '&\'static str is text that lives for the whole program, like string literals.',
      'T: \'static means T holds no short-lived borrows. A String or Vec<i32> is \'static; it doesn’t live forever.',
      'Use separate lifetimes when an output only borrows from one of several inputs.',
      'A longer borrow can be used where a shorter one is expected (variance). &mut T is stricter.',
      'for<\'a> Fn(&\'a str) -> &\'a str means “works for every lifetime”.',
    ],
    deep: [
      {
        h: 'Structs that borrow',
        text: [
          'A struct holding `&str` is a view into someone else’s data. The `\'a` on the struct says “a Highlighter can’t outlive the text it points into”. Inside the impl, returning `&\'a str` instead of plain `&str` is the important part: elision would tie the result to `&self`, but the slice actually comes from the original text, so it may outlive the struct.',
        ],
        code: r`struct Highlighter<'a> {
    text: &'a str,
}

impl<'a> Highlighter<'a> {
    fn find(&self, word: &str) -> Option<&'a str> {
        let i = self.text.find(word)?;
        Some(&self.text[i..i + word.len()])
    }
}

fn main() {
    let article = String::from("Rust is fast and Rust is safe");
    let hit;
    {
        let h = Highlighter { text: &article };
        hit = h.find("safe");   // h is dropped at the }, hit lives on
    }
    println!("{:?}", hit);
}`,
      },
      {
        h: 'What \'static really means',
        text: [
          'Two different things share the name. `&\'static T` is a reference that is valid for the entire program: string literals, `static` items, or memory deliberately leaked with `Box::leak`. `T: \'static` is a bound that says “T contains no borrows that could expire”, which is true for every owned type.',
          'That’s why `thread::spawn` asks for `\'static`: the new thread might outlive the caller, so it may not borrow the caller’s locals. Moving owned data in satisfies the bound.',
        ],
        code: r`fn needs_static<T: std::fmt::Debug + 'static>(t: T) -> String {
    format!("{:?}", t)
}

fn main() {
    let literal: &'static str = "baked into the binary";
    let owned = String::from("heap, but owned");
    println!("{}", needs_static(literal));
    println!("{}", needs_static(owned));            // owned types are 'static
    println!("{}", needs_static(vec![1, 2, 3]));
    let leaked: &'static [i32] = Box::leak(vec![7, 8].into_boxed_slice());
    println!("{}", needs_static(leaked));
}`,
      },
      {
        h: 'Variance, in plain words',
        text: [
          'If a function wants a `&\'short str`, you may pass a `&\'long str`: a borrow that lasts longer is always good enough. This is called covariance, and it’s why most lifetime code just works.',
          '`&mut T` is stricter (invariant in `T`). If you could put a short-lived reference into a `&mut &\'long str`, the long-lived owner would later read a dangling pointer. So with `&mut`, the lifetimes inside must match exactly. When a borrow error mentions “invariant”, this is the rule at work.',
        ],
        code: r`fn pick<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let forever: &'static str = "static text";
    let local = String::from("short");
    // 'static shrinks to match local's shorter lifetime: fine.
    let r = pick(forever, &local);
    println!("{r}");
}`,
      },
      {
        h: 'Higher-ranked bounds: for<\'a>',
        text: [
          'Sometimes a closure must work with references of any lifetime, including ones created inside the function that calls it. You can’t name such a lifetime on the outer function, so you write `for<\'a>`: “for every lifetime \'a”. Most of the time the compiler adds this for you when you write `Fn(&str) -> &str`.',
        ],
        code: r`fn apply_to_local<F>(f: F) -> usize
where
    F: for<'a> Fn(&'a str) -> &'a str,
{
    let local = String::from("  borrowed only inside here  ");
    f(&local).len()
}

fn main() {
    println!("{}", apply_to_local(|s| s.trim()));
    println!("{}", apply_to_local(|s| &s[..5]));
}`,
      },
    ],
    examples: [
      {
        title: 'A tokenizer that hands out borrowed slices',
        note: 'Tokens<\'a> borrows the input and yields &\'a str slices of it, so no String is ever allocated. The slices stay valid after the tokenizer is gone.',
        code: r`struct Tokens<'a> {
    rest: &'a str,
}

impl<'a> Tokens<'a> {
    fn new(input: &'a str) -> Self {
        Tokens { rest: input }
    }
}

impl<'a> Iterator for Tokens<'a> {
    type Item = &'a str;
    fn next(&mut self) -> Option<&'a str> {
        let s = self.rest.trim_start();
        if s.is_empty() {
            return None;
        }
        let end = s.find(char::is_whitespace).unwrap_or(s.len());
        let (tok, rest) = s.split_at(end);
        self.rest = rest;
        Some(tok)
    }
}

fn longest_token(text: &str) -> &str {
    Tokens::new(text).max_by_key(|t| t.len()).unwrap_or("")
}

fn main() {
    let text = String::from("  let answer =   42 ;");
    let all: Vec<&str> = Tokens::new(&text).collect();
    println!("{:?}", all);
    println!("longest: {}", longest_token(&text));
    let first;
    {
        let mut t = Tokens::new(&text);
        first = t.next().unwrap(); // borrows text, not t
    }
    println!("first token still usable: {first}");
}`,
        experiments: [
          { label: 'Drop the text while tokens borrow it', find: 'println!("first token still usable: {first}");', replace: 'drop(text);\n    println!("first token still usable: {first}");', explain: 'first points into text. Moving text into drop() while that borrow is still used later is rejected (E0505).' },
          { label: 'Let elision pick the lifetime', find: "fn next(&mut self) -> Option<&'a str> {", replace: "fn next(&mut self) -> Option<&str> {", explain: 'With plain &str, elision ties the result to the short &mut self borrow. That no longer matches the promise type Item = &\'a str, so the impl is rejected. Saying \'a explicitly is what lets tokens outlive the tokenizer.' },

        ],
      },
      {
        title: '\'static bounds and two separate lifetimes',
        note: 'keep_forever moves its value into a thread, so the value must be \'static (own its data). before() returns a slice of text only, so marker gets its own lifetime and may die early.',
        code: r`use std::fmt::Debug;
use std::thread;

fn keep_forever<T: Debug + Send + 'static>(value: T) -> thread::JoinHandle<String> {
    thread::spawn(move || format!("{:?}", value))
}

fn before<'a, 'b>(text: &'a str, marker: &'b str) -> &'a str {
    match text.find(marker) {
        Some(i) => &text[..i],
        None => text,
    }
}

static GREETING: &str = "hello";

fn main() {
    let owned = vec![1, 2, 3];
    println!("{}", keep_forever(owned).join().unwrap());
    println!("{}", keep_forever(GREETING).join().unwrap());

    let line = String::from("key=value");
    let key;
    {
        let marker = String::from("=");
        key = before(&line, &marker); // tied to line only
    }
    println!("key = {key}");

    let leaked: &'static str = Box::leak(String::from("made at runtime").into_boxed_str());
    println!("{leaked}");
}`,
        experiments: [
          { label: 'Send a borrow to the thread', find: 'println!("{}", keep_forever(owned).join().unwrap());', replace: 'println!("{}", keep_forever(&owned).join().unwrap());', explain: '&owned borrows a local, which is not \'static: the thread could, in principle, outlive main’s stack frame. Move the data in, clone it, or use thread::scope.' },
          { label: 'Use one lifetime for both', find: "fn before<'a, 'b>(text: &'a str, marker: &'b str) -> &'a str {", replace: "fn before<'a>(text: &'a str, marker: &'a str) -> &'a str {", explain: 'Now the result might borrow from marker too, so marker would have to outlive key. It doesn’t, so you get “marker does not live long enough”.' },
        ],
      },
    ],
    remember: [
      'Lifetimes describe; they never extend',
      'Struct with a reference → struct Name<\'a>',
      '&\'static T: lives forever. T: \'static: owns its data.',
      'Separate lifetimes when the output borrows from one input only',
    ],
    mistake: {
      bad: r`struct Parser {
    input: &str,
}`,
      why: 'error[E0106]: missing lifetime specifier. A struct must say how long the borrowed text has to live.',
      fix: r`struct Parser<'a> {
    input: &'a str,
}`,
    },
    quiz: {
      q: 'Which of these types satisfies T: \'static?',
      options: ['&\'a str for a local String', 'String', 'A struct holding &\'a i32', 'None of them'],
      answer: 1,
      why: 'String owns its data and holds no borrows, so it meets the \'static bound even though a particular String may be dropped any time.',
    },
  },

  'testing-deep': {
    after: 'testing',
    title: 'Testing in depth',
    tag: 'fakes, table tests, test layout, proptest, benches',
    official: 'https://doc.rust-lang.org/rustc/tests/index.html',
    intro: 'cargo test is built in, but good tests come from good habits: code that can be tested without the real clock or network, table-driven cases, clear failure messages, and the right kind of test in the right folder. This lesson shows the patterns that keep a growing codebase safe to change.',
    points: [
      'Unit tests sit in #[cfg(test)] mod tests next to the code and can test private functions.',
      'Integration tests in tests/*.rs use only your public API, like a real user would.',
      'Doc tests: code blocks in /// comments compile and run with cargo test.',
      'Put dependencies behind a trait (clock, storage, HTTP) and pass a fake in tests.',
      'Table-driven tests: a list of (input, expected) cases and one loop.',
      'assert!(cond, "message {x}") prints your own message on failure.',
      'Property tests (proptest) and benchmarks (criterion) are crates you add as dev-dependencies.',
    ],
    deep: [
      {
        h: 'Where each kind of test lives',
        text: [
          'Unit tests are compiled only for `cargo test` thanks to `#[cfg(test)]`, so they cost nothing in your release binary. Each file in `tests/` is compiled as its own crate; shared helpers go in `tests/common/mod.rs` so cargo doesn’t treat them as a test file. Binary crates can’t be integration-tested directly, which is why most projects keep the logic in `src/lib.rs` and a thin `src/main.rs`.',
        ],
        lang: 'text',
        code: r`my_app/
├── Cargo.toml
├── src/
│   ├── lib.rs          // logic + #[cfg(test)] mod tests
│   └── main.rs         // thin: parse args, call my_app::run()
├── tests/
│   ├── common/mod.rs   // helpers shared by integration tests
│   └── cli.rs          // use my_app::*; #[test] fn …
└── benches/
    └── speed.rs        // criterion benchmarks (cargo bench)

cargo test                    # everything
cargo test --lib              # unit tests only
cargo test --test cli         # one integration test file
cargo test --doc              # doc tests only
cargo test -- --test-threads=1 --nocapture`,
      },
      {
        h: 'Useful test attributes and helpers',
        text: [
          'A test can return `Result<(), E>` so you can use `?` instead of `unwrap()`. `#[ignore]` skips slow tests unless you ask for them, and `#[should_panic(expected = "…")]` checks that the panic message contains the text. Custom messages in `assert!` make CI failures self-explanatory.',
        ],
        run: false,
        code: r`#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_port() -> Result<(), Box<dyn std::error::Error>> {
        let cfg = parse("port=8080")?;            // ? instead of unwrap
        assert_eq!(cfg.port, 8080, "config was {cfg:?}");
        Ok(())
    }

    #[test]
    #[should_panic(expected = "empty input")]
    fn rejects_empty() {
        parse_or_panic("");
    }

    #[test]
    #[ignore = "talks to the real network"]
    fn downloads_index() { /* cargo test -- --ignored */ }
}`,
      },
      {
        h: 'Property-based tests and benchmarks',
        text: [
          'Instead of hand-picking examples, a property test states a rule that must hold for every input and lets the library generate hundreds of random cases, shrinking any failure to the smallest example. For speed, criterion runs a function many times and reports statistics, including whether your change made it faster or slower.',
        ],
        run: false,
        code: r`// Cargo.toml: [dev-dependencies] proptest = "1", criterion = "0.5"
use proptest::prelude::*;

proptest! {
    #[test]
    fn reverse_twice_is_identity(v in proptest::collection::vec(any::<i32>(), 0..100)) {
        let mut w = v.clone();
        w.reverse();
        w.reverse();
        prop_assert_eq!(v, w);
    }
}

// benches/speed.rs  (with [[bench]] name = "speed", harness = false)
use criterion::{criterion_group, criterion_main, Criterion};
fn bench(c: &mut Criterion) {
    c.bench_function("sum 1..1000", |b| b.iter(|| (1..1000u64).sum::<u64>()));
}
criterion_group!(benches, bench);
criterion_main!(benches);`,
      },
      {
        h: 'A quick timing check without crates',
        text: [
          'For a rough idea, `Instant::now()` and `elapsed()` are enough. `std::hint::black_box` stops the optimiser from deleting work whose result you never use. Real comparisons still need many runs, which is what criterion automates.',
        ],
        code: r`use std::hint::black_box;
use std::time::Instant;

fn sum_loop(n: u64) -> u64 {
    let mut s = 0;
    for i in 0..n { s += i; }
    s
}

fn sum_iter(n: u64) -> u64 { (0..n).sum() }

fn main() {
    for (name, f) in [("loop", sum_loop as fn(u64) -> u64), ("iter", sum_iter)] {
        let start = Instant::now();
        let mut total = 0;
        for _ in 0..100 { total += f(black_box(10_000)); }
        let ok = start.elapsed().as_secs() < 5;
        println!("{name}: result {total}, finished quickly: {ok}");
    }
}`,
      },
    ],
    examples: [
      {
        title: 'Fakes through a trait: testing time',
        note: 'Greeter works with anything that implements Clock. Production code passes the real system clock; tests (and this main) pass a FixedClock, so the output is always the same. Choose Test in the official Playground to run the tests too.',
        code: r`trait Clock {
    fn hour(&self) -> u32;
}

struct SystemClock;
impl Clock for SystemClock {
    fn hour(&self) -> u32 {
        let secs = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs();
        ((secs / 3600) % 24) as u32
    }
}

struct FixedClock(u32);
impl Clock for FixedClock {
    fn hour(&self) -> u32 { self.0 }
}

struct Greeter<C: Clock> {
    clock: C,
}

impl<C: Clock> Greeter<C> {
    fn greet(&self, name: &str) -> String {
        let part = match self.clock.hour() {
            5..=11 => "morning",
            12..=17 => "afternoon",
            _ => "evening",
        };
        format!("Good {part}, {name}!")
    }
}

fn main() {
    for h in [8, 13, 22] {
        println!("{}", Greeter { clock: FixedClock(h) }.greet("Ana"));
    }
    let real = Greeter { clock: SystemClock };
    println!("real clock works: {}", real.greet("Bo").starts_with("Good"));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn morning() {
        assert_eq!(Greeter { clock: FixedClock(9) }.greet("x"), "Good morning, x!");
    }

    #[test]
    fn edges() {
        for (h, want) in [(11, "morning"), (12, "afternoon"), (17, "afternoon"), (18, "evening")] {
            let got = Greeter { clock: FixedClock(h) }.greet("x");
            assert!(got.contains(want), "hour {h}: got {got:?}, want {want}");
        }
    }
}`,
        experiments: [
          { label: 'Forget to implement Clock for FixedClock', find: 'impl Clock for FixedClock {\n    fn hour(&self) -> u32 { self.0 }\n}\n', replace: '', explain: 'Greeter<C: Clock> only accepts clocks. The bound turns “I forgot the fake” into a compile error instead of a confusing test failure.' },
          { label: 'Break the afternoon range', find: '12..=17 => "afternoon",', replace: '12..=16 => "afternoon",', explain: 'main still runs, but hour 17 is now “evening”. The edges test in the tests module would fail with the custom message showing the hour and both strings.' },
        ],
      },
      {
        title: 'Table-driven checks',
        note: 'One list of cases, one loop. Adding a case is one line, and the failure message says exactly which case broke. main runs the same table so you can see it here.',
        code: r`fn slugify(title: &str) -> String {
    let mut out = String::new();
    let mut dash = false;
    for c in title.trim().chars() {
        if c.is_alphanumeric() {
            out.extend(c.to_lowercase());
            dash = false;
        } else if !dash && !out.is_empty() {
            out.push('-');
            dash = true;
        }
    }
    out.trim_end_matches('-').to_string()
}

const CASES: &[(&str, &str)] = &[
    ("Hello World", "hello-world"),
    ("  Rust 2024 Edition! ", "rust-2024-edition"),
    ("many   spaces", "many-spaces"),
    ("ÜBER cool", "über-cool"),
    ("---", ""),
];

fn main() {
    let mut failed = 0;
    for (input, want) in CASES {
        let got = slugify(input);
        let ok = &got == want;
        if !ok { failed += 1; }
        println!("{} {input:?} -> {got:?}", if ok { "ok  " } else { "FAIL" });
    }
    println!("{} passed, {failed} failed", CASES.len() - failed);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_cases() {
        for (input, want) in CASES {
            assert_eq!(slugify(input), *want, "input was {input:?}");
        }
    }
}`,
        experiments: [
          { label: 'Stop collapsing repeated dashes', find: '} else if !dash && !out.is_empty() {', replace: '} else if !out.is_empty() {', explain: 'The program still compiles, but "many   spaces" becomes "many---spaces". The table immediately shows which case failed and why.' },
          { label: 'Compare String with &&str', find: 'let ok = &got == want;', replace: 'let ok = got == want;', explain: 'want is a &&str here (we loop over references to tuples). String can be compared with &str but not &&str, so match the levels of reference.' },
        ],
      },
    ],
    remember: [
      'Unit tests: same file. Integration: tests/. Docs: ///',
      'Hide the clock, network and disk behind traits',
      'Tables of cases beat copy-pasted tests',
      'assert!(ok, "context {x}") explains failures',
    ],
    mistake: {
      bad: r`fn greet() -> String {
    let hour = chrono::Local::now().hour(); // real clock inside
    if hour < 12 { "morning".into() } else { "later".into() }
}`,
      why: 'The result depends on when the test runs, so the test passes in the morning and fails after lunch.',
      fix: r`fn greet(clock: &impl Clock) -> String {
    if clock.hour() < 12 { "morning".into() } else { "later".into() }
}`,
    },
    quiz: {
      q: 'Which tests can only use your crate’s pub items?',
      options: ['Unit tests in mod tests', 'Integration tests in tests/', 'Doc tests only', 'All of them'],
      answer: 1,
      why: 'Each file in tests/ is a separate crate that imports yours, so it sees only the public API. Doc tests are also outside, but unit tests in mod tests can reach private items via use super::*.',
    },
  },

  'closures-deep': {
    after: 'closures-iterators',
    title: 'Closures in depth',
    tag: 'Fn, FnMut, FnOnce, move, returning closures',
    official: B + 'ch13-01-closures.html',
    intro: 'A closure is a small anonymous function that remembers the variables around it. Under the hood the compiler turns each closure into a hidden struct holding those captured values, plus an implementation of one of three traits: Fn, FnMut or FnOnce. Knowing which one you have explains every closure error you’ll ever see.',
    points: [
      'Fn: only reads its captures, can be called many times, even at once.',
      'FnMut: changes its captures, needs to be mut, can be called many times.',
      'FnOnce: gives away (moves out) something it captured, so it can run only once.',
      'Every Fn is also FnMut, and every FnMut is also FnOnce. Ask for the loosest bound you can.',
      'move makes the closure take ownership of what it captures. Needed for threads and returned closures.',
      'Return closures with impl Fn(…) or, when several kinds are possible, Box<dyn Fn(…)>.',
      'A closure that captures nothing can be passed where a plain fn pointer is expected.',
    ],
    deep: [
      {
        h: 'What the compiler builds for a closure',
        text: [
          'This program writes by hand roughly what `let add = |x| x + offset;` becomes: a struct with one field per captured variable and a method that runs the body. Captures are stored by reference when possible, by mutable reference when the body changes them, and by value when the body moves them or you write `move`.',
          'Because each closure is its own unnamed struct type, two closures with identical code still have different types. That is why a `Vec` of different closures needs `Box<dyn Fn>`.',
        ],
        code: r`// What you write:
//     let offset = 10;
//     let add = |x: i32| x + offset;
// Roughly what the compiler makes:
struct AddClosure<'a> {
    offset: &'a i32,          // captured by reference
}

impl<'a> AddClosure<'a> {
    fn call(&self, x: i32) -> i32 {
        x + *self.offset
    }
}

fn main() {
    let offset = 10;
    let add = |x: i32| x + offset;
    let by_hand = AddClosure { offset: &offset };
    println!("{} {}", add(5), by_hand.call(5));
    println!("closure size: {} bytes (one reference)", std::mem::size_of_val(&add));
    let nothing = || 42;
    println!("captures nothing: {} bytes", std::mem::size_of_val(&nothing));
}`,
      },
      {
        h: 'Fn, FnMut, FnOnce: picking the bound',
        text: [
          'When you write a function that takes a closure, use the most permissive bound that still lets you do your job. If you call it only once, ask for `FnOnce`: callers can then pass any closure at all. If you call it repeatedly, `FnMut` still accepts closures that keep a counter. Only ask for `Fn` when you need to call it through a shared reference, for example from several threads.',
        ],
        code: r`fn run_once<F: FnOnce() -> String>(f: F) -> String { f() }
fn run_three<F: FnMut()>(mut f: F) { for _ in 0..3 { f(); } }
fn run_shared<F: Fn(i32) -> i32>(f: &F) -> (i32, i32) { (f(1), f(2)) }

fn main() {
    let name = String::from("Ferris");
    let consume = move || name + " was moved"; // FnOnce: gives name away
    println!("{}", run_once(consume));

    let mut count = 0;
    run_three(|| count += 1);                  // FnMut: changes count
    println!("count = {count}");

    let factor = 10;
    let scale = |x| x * factor;                // Fn: only reads
    println!("{:?}", run_shared(&scale));
    println!("{}", run_once(|| String::from("Fn closures work as FnOnce too")));
}`,
      },
      {
        h: 'Edition 2021: closures capture fields, not whole structs',
        text: [
          'Since the 2021 edition, a closure that uses `player.name` captures just that field, not the whole `player`. So you can keep using `player.score` (or even mutate it) while the closure is alive. In older editions this needed a workaround like copying the field into a local first.',
        ],
        code: r`struct Player { name: String, score: u32 }

fn main() {
    let mut player = Player { name: "Ana".into(), score: 0 };
    let greet = || format!("hi {}", player.name); // borrows player.name only
    player.score += 10;                            // other field: still free
    println!("{} (score {})", greet(), player.score);

    let take_name = move || player.name;           // moves only the name out
    println!("{}", take_name());
    println!("score still here: {}", player.score);
}`,
      },
    ],
    examples: [
      {
        title: 'Callbacks stored in a struct',
        note: 'The handlers live in a Vec<Box<dyn FnMut>>, so each can keep its own state. Because of move, the first closure owns a private copy of clicks: the outer variable never changes.',
        code: r`struct Button {
    label: String,
    handlers: Vec<Box<dyn FnMut(&str) -> String>>,
}

impl Button {
    fn new(label: &str) -> Self {
        Button { label: label.to_string(), handlers: Vec::new() }
    }
    fn on_click(&mut self, f: impl FnMut(&str) -> String + 'static) {
        self.handlers.push(Box::new(f));
    }
    fn click(&mut self) {
        for h in self.handlers.iter_mut() {
            println!("{}", h(&self.label));
        }
    }
}

fn main() {
    let mut save = Button::new("Save");
    let mut clicks = 0;
    save.on_click(move |label| {
        clicks += 1;
        format!("{label} clicked {clicks} time(s)")
    });
    let prefix = String::from("[log]");
    save.on_click(move |label| format!("{prefix} {label}"));
    save.click();
    save.click();
    println!("outer clicks is still {clicks}");
}`,
        experiments: [
          { label: 'Remove move from the first closure', find: 'save.on_click(move |label| {', replace: 'save.on_click(|label| {', explain: 'Without move, the closure would borrow clicks from main. But on_click demands \'static (the button may keep it forever), so a borrow of a local isn’t allowed.' },
          { label: 'Store handlers as Fn instead of FnMut', find: 'handlers: Vec<Box<dyn FnMut(&str) -> String>>,', replace: 'handlers: Vec<Box<dyn Fn(&str) -> String>>,', explain: 'The click counter changes its captured state, so it is only FnMut. A Box<dyn Fn> can’t hold it.' },
        ],
      },
      {
        title: 'Functions that return functions',
        note: 'impl Fn returns one concrete closure type with no allocation. Box<dyn Fn> is needed when different branches return different closures.',
        code: r`fn make_adder(n: i32) -> impl Fn(i32) -> i32 {
    move |x| x + n
}

fn make_counter() -> impl FnMut() -> u32 {
    let mut count = 0;
    move || {
        count += 1;
        count
    }
}

fn compose<A, B, C>(f: impl Fn(A) -> B, g: impl Fn(B) -> C) -> impl Fn(A) -> C {
    move |x| g(f(x))
}

fn pick(op: &str) -> Box<dyn Fn(i32, i32) -> i32> {
    match op {
        "+" => Box::new(|a, b| a + b),
        "*" => Box::new(|a, b| a * b),
        _ => Box::new(|a, _| a),
    }
}

fn apply_twice(f: fn(i32) -> i32, x: i32) -> i32 {
    f(f(x))
}

fn double(x: i32) -> i32 {
    x * 2
}

fn main() {
    let add5 = make_adder(5);
    let mut next_id = make_counter();
    println!("{} {}", add5(1), add5(10));
    println!("ids: {} {} {}", next_id(), next_id(), next_id());

    let clean = compose(|s: &str| s.trim().to_string(), |s: String| s.to_uppercase() + "!");
    println!("{}", clean("  hi there "));

    for op in ["+", "*", "?"] {
        println!("6 {op} 7 = {}", pick(op)(6, 7));
    }
    println!("{}", apply_twice(double, 3));
    println!("{}", apply_twice(|x| x - 1, 3));
}`,
        experiments: [
          { label: 'Return the counter without move', find: '    let mut count = 0;\n    move || {', replace: '    let mut count = 0;\n    || {', explain: 'The closure would borrow count, a local that dies when make_counter returns. move puts count inside the closure so it lives as long as the closure does.' },
          { label: 'Pass a capturing closure as fn', find: 'println!("{}", apply_twice(|x| x - 1, 3));', replace: 'let k = 4;\n    println!("{}", apply_twice(|x| x - k, 3));', explain: 'A fn pointer is just an address with no room for captured data. Only closures that capture nothing can become one; otherwise take impl Fn(i32) -> i32.' },
        ],
      },
    ],
    remember: [
      'Fn reads, FnMut changes, FnOnce consumes',
      'Accept FnOnce if you call once; FnMut if repeatedly',
      'move = closure owns its captures (threads, returns)',
      'Many closure types in one Vec → Box<dyn Fn…>',
    ],
    mistake: {
      bad: r`let mut total = 0;
let add = |x| total += x;
add(5);`,
      why: 'error[E0596]: cannot borrow add as mutable. A closure that changes its captures is FnMut, and calling it needs a mutable binding.',
      fix: r`let mut total = 0;
let mut add = |x| total += x;
add(5);`,
    },
    quiz: {
      q: 'A closure moves a captured String out (returns it). Which trait does it implement?',
      options: ['Fn', 'FnMut', 'FnOnce only', 'None'],
      answer: 2,
      why: 'After the first call the String is gone, so it can’t be called again. That is exactly FnOnce.',
    },
  },

  'iterators-deep': {
    after: 'closures-deep',
    title: 'Iterators in depth',
    tag: 'iter vs into_iter, adapters, collect, IntoIterator',
    official: 'https://doc.rust-lang.org/std/iter/trait.Iterator.html',
    intro: 'Iterators are the backbone of idiomatic Rust. Any type with a next() method gets more than seventy adapters for free, and the compiler turns the whole chain into a tight loop. This lesson goes past map and filter into the tools that replace most hand-written loops.',
    points: [
      'The Iterator trait needs only fn next(&mut self) -> Option<Self::Item>.',
      'iter() yields &T, iter_mut() yields &mut T, into_iter() yields T and consumes the collection.',
      'Adapters (map, filter, zip, chain, take, skip, enumerate…) are lazy: nothing runs until a consumer pulls.',
      'Consumers: collect, sum, count, fold, any, all, find, position, min_by_key, max_by, for_each, last.',
      'collect() builds whatever type you ask for: Vec, String, HashMap, HashSet, even Result<Vec<_>, E>.',
      'Slices add windows(n) and chunks(n); peekable() lets you look one item ahead.',
      'Implement IntoIterator (for T and &T) so your own types work in for loops.',
    ],
    deep: [
      {
        h: 'iter, iter_mut and into_iter',
        text: [
          'The three methods differ only in what they hand out. A `for` loop calls `into_iter()` on whatever you give it, so `for x in &v` borrows (same as `v.iter()`), `for x in &mut v` mutably borrows, and `for x in v` consumes the vector. Choose by asking: do I still need the collection afterwards?',
        ],
        code: r`fn main() {
    let mut names = vec![String::from("ana"), String::from("bo")];

    for n in names.iter() {          // &String
        print!("{n} ");
    }
    println!();

    for n in names.iter_mut() {      // &mut String
        n.push('!');
    }

    let lens: Vec<usize> = names.iter().map(|n| n.len()).collect();
    println!("{:?} {:?}", names, lens);

    let owned: Vec<String> = names.into_iter().map(|n| n.to_uppercase()).collect();
    println!("{:?}", owned);         // names is gone now
}`,
      },
      {
        h: 'Laziness you can see',
        text: [
          '`inspect` lets you peek at each value as it flows past. Notice the order: each number travels through the whole chain before the next one starts, and once `take(2)` has two values, the remaining numbers are never even looked at. Without a consumer at the end, nothing would print at all.',
        ],
        code: r`fn main() {
    let found: Vec<i32> = (1..=10)
        .inspect(|n| println!("  looking at {n}"))
        .filter(|n| n % 3 == 0)
        .inspect(|n| println!("  kept {n}"))
        .take(2)
        .collect();
    println!("result {:?}", found);
}`,
      },
      {
        h: 'collect is a shape-shifter',
        text: [
          '`collect` uses the type you ask for to decide what to build, via the `FromIterator` trait. Collecting an iterator of `Result`s into `Result<Vec<_>, _>` stops at the first error, which is the neatest way to validate a whole list. `partition` and `unzip` split one stream into two collections.',
        ],
        code: r`use std::collections::{BTreeMap, HashSet};

fn main() {
    let words = ["apple", "bob", "apple", "kayak", "zed"];

    let unique: HashSet<&str> = words.iter().copied().collect();
    let lengths: BTreeMap<&str, usize> = words.iter().map(|w| (*w, w.len())).collect();
    let joined: String = words.iter().map(|w| &w[..1]).collect();
    let (palindromes, others): (Vec<&str>, Vec<&str>) =
        words.iter().partition(|w| w.chars().eq(w.chars().rev()));
    let (idx, firsts): (Vec<usize>, Vec<char>) =
        words.iter().enumerate().map(|(i, w)| (i, w.chars().next().unwrap())).unzip();

    println!("{} unique, {:?}", unique.len(), lengths);
    println!("{joined} | {:?} | {:?}", palindromes, others);
    println!("{:?} {:?}", idx, firsts);

    let good: Result<Vec<i32>, _> = ["1", "2", "3"].iter().map(|s| s.parse::<i32>()).collect();
    let bad: Result<Vec<i32>, _> = ["1", "x", "3"].iter().map(|s| s.parse::<i32>()).collect();
    println!("{:?} / {}", good, bad.is_err());
}`,
      },
      {
        h: 'fold, try_fold and friends',
        text: [
          '`fold` is the general-purpose consumer: it carries an accumulator through every item. `sum`, `count`, `max` and `collect` could all be written with it. `try_fold` stops early as soon as the closure returns an error or `None`. Reach for the specific consumer when one exists because it says what you mean; use `fold` when none fits.',
        ],
        code: r`fn main() {
    let items = [("pen", 3, 120), ("book", 1, 899), ("mug", 2, 450)];

    let (count, cents) = items.iter().fold((0, 0), |(n, total), (_, qty, price)| (n + qty, total + qty * price));
    println!("{count} items, total {}.{:02}", cents / 100, cents % 100);

    let budget = 1500;
    let affordable = items.iter().try_fold(0, |spent, (name, qty, price)| {
        let next = spent + qty * price;
        if next > budget { Err(format!("over budget at {name}")) } else { Ok(next) }
    });
    println!("{:?}", affordable);

    let longest = items.iter().map(|(n, ..)| *n).max_by_key(|n| n.len());
    let cheapest = items.iter().min_by(|a, b| a.2.cmp(&b.2)).map(|i| i.0);
    println!("{:?} {:?}", longest, cheapest);
    println!("any over 800? {}  all in stock? {}", items.iter().any(|i| i.2 > 800), items.iter().all(|i| i.1 > 0));
    println!("position of mug: {:?}", items.iter().position(|i| i.0 == "mug"));
}`,
      },
    ],
    examples: [
      {
        title: 'Adapter tour: zip, windows, scan, take_while, chunks',
        note: 'Each line replaces a small hand-written loop. Read them out loud: “zip days with temps, keep the warm ones, take the day names”.',
        code: r`fn main() {
    let temps = [12, 14, 13, 17, 21, 19, 25];
    let days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    let warm: Vec<&str> = days
        .iter()
        .zip(temps.iter())
        .filter(|(_, &t)| t >= 18)
        .map(|(d, _)| *d)
        .collect();
    println!("warm days: {:?}", warm);

    let rises = temps.windows(2).filter(|w| w[1] > w[0]).count();
    println!("days warmer than the day before: {rises}");

    let running: Vec<i32> = temps
        .iter()
        .scan(0, |sum, &t| {
            *sum += t;
            Some(*sum)
        })
        .collect();
    println!("running total: {:?}", running);

    let until_hot: Vec<_> = temps.iter().take_while(|&&t| t < 20).collect();
    println!("before the first hot day: {:?}", until_hot);

    let (i, hottest) = temps.iter().enumerate().max_by_key(|&(_, t)| t).unwrap();
    println!("hottest: {} at {hottest}", days[i]);

    let ends: Vec<i32> = temps[..2].iter().chain(&temps[5..]).copied().collect();
    println!("first two + last two: {:?}", ends);

    let sums: Vec<i32> = temps.chunks(3).map(|c| c.iter().sum()).collect();
    println!("sums of 3: {:?}", sums);

    let words = ["one two", "three", "four five six"];
    let flat: Vec<&str> = words.iter().flat_map(|s| s.split(' ')).collect();
    println!("{:?} -> {} words", flat, flat.len());
}`,
        experiments: [
          { label: 'Forget the consumer', find: 'let rises = temps.windows(2).filter(|w| w[1] > w[0]).count();', replace: 'let rises = temps.windows(2).filter(|w| w[1] > w[0]);', explain: 'Without .count(), rises is an unconsumed Filter iterator, not a number, and it can’t be printed with {}. Adapters only describe work; a consumer runs it.' },
          { label: 'collect without saying into what', find: 'let running: Vec<i32> = temps', replace: 'let running = temps', explain: 'collect can build many types, so Rust needs a hint: a type on the variable or collect::<Vec<_>>().' },
        ],
      },
      {
        title: 'Your own collection in for loops and collect',
        note: 'Implementing IntoIterator for Playlist and &Playlist makes both for loops work. FromIterator makes collect() able to build a Playlist. Countdown is a hand-made iterator that instantly gets chain, map and step_by.',
        code: r`struct Playlist {
    songs: Vec<String>,
}

impl Playlist {
    fn iter(&self) -> std::slice::Iter<'_, String> {
        self.songs.iter()
    }
}

impl IntoIterator for Playlist {
    type Item = String;
    type IntoIter = std::vec::IntoIter<String>;
    fn into_iter(self) -> Self::IntoIter {
        self.songs.into_iter()
    }
}

impl<'a> IntoIterator for &'a Playlist {
    type Item = &'a String;
    type IntoIter = std::slice::Iter<'a, String>;
    fn into_iter(self) -> Self::IntoIter {
        self.songs.iter()
    }
}

impl FromIterator<String> for Playlist {
    fn from_iter<I: IntoIterator<Item = String>>(iter: I) -> Self {
        Playlist { songs: iter.into_iter().collect() }
    }
}

struct Countdown(u32);

impl Iterator for Countdown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.0 == 0 {
            return None;
        }
        self.0 -= 1;
        Some(self.0 + 1)
    }
}

fn main() {
    let list: Playlist = ["intro", "verse", "chorus", "outro"].iter().map(|s| s.to_string()).collect();
    for song in &list {
        print!("{song} ");
    }
    println!();

    let loud: Playlist = list.iter().filter(|s| *s != "verse").map(|s| s.to_uppercase()).collect();
    for (i, song) in loud.into_iter().enumerate() {
        println!("{}. {song}", i + 1);
    }
    println!("last two: {:?}", list.iter().rev().take(2).collect::<Vec<_>>());

    let launch: Vec<String> = Countdown(3)
        .map(|n| n.to_string())
        .chain(std::iter::once("liftoff!".to_string()))
        .collect();
    println!("{}", launch.join(" "));
    println!("{:?}", Countdown(5).step_by(2).collect::<Vec<_>>());

    let total_chars: usize = list.into_iter().map(|s| s.len()).sum();
    println!("total chars: {total_chars}");
}`,
        experiments: [
          { label: 'Use the list after into_iter', find: '    println!("total chars: {total_chars}");', replace: '    println!("total chars: {total_chars}");\n    println!("{}", list.songs.len());', explain: 'list.into_iter() consumed the playlist, handing each String to the map. Use list.iter() if you still need it afterwards.' },
          { label: 'Remove the &Playlist impl', find: "impl<'a> IntoIterator for &'a Playlist {\n    type Item = &'a String;\n    type IntoIter = std::slice::Iter<'a, String>;\n    fn into_iter(self) -> Self::IntoIter {\n        self.songs.iter()\n    }\n}\n", replace: '', explain: 'for song in &list calls IntoIterator on &Playlist. Without that impl, the compiler says &Playlist is not an iterator.' },
        ],
      },
    ],
    remember: [
      'for x in &v / &mut v / v  =  iter / iter_mut / into_iter',
      'Adapters are lazy; consumers drive them',
      'collect::<Result<Vec<_>, _>>() validates a whole list',
      'IntoIterator for T and &T makes your type loopable',
    ],
    mistake: {
      bad: r`let v = vec![1, 2, 3];
v.iter().map(|x| println!("{x}"));`,
      why: 'warning: unused Map that must be used. map is lazy, so nothing prints. Iterators do nothing until consumed.',
      fix: r`v.iter().for_each(|x| println!("{x}"));
// or simply: for x in &v { println!("{x}"); }`,
    },
    quiz: {
      q: 'What does for x in &names call under the hood?',
      options: ['names.into_iter()', '(&names).into_iter(), which is names.iter()', 'names.drain(..)', 'names.clone().into_iter()'],
      answer: 1,
      why: 'A for loop calls IntoIterator::into_iter on its expression. For &Vec<T> that yields &T, the same as names.iter().',
    },
  },
};
