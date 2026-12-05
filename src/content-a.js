// Lessons rewritten in plain words from The Rust Programming Language book
// (doc.rust-lang.org/book, MIT/Apache-2.0). Every runnable example is compiled
// and its output checked by scripts/verify.mjs.
const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const partsA = [
  {
    part: 'Start here',
    lessons: [
      {
        id: 'hello',
        title: 'Hello, Rust',
        tag: 'cargo, println!, macros',
        official: B + 'ch01-00-getting-started.html',
        intro: 'Rust is a fast language that catches memory bugs before your program ever runs. You write code, the compiler checks it very carefully, and if it compiles, a whole class of crashes simply cannot happen.',
        points: [
          'Install with rustup. It gives you rustc (the compiler) and cargo (the project tool).',
          'cargo new hello makes a project. cargo run builds and runs it. cargo check only checks, which is much faster.',
          'Every program starts at fn main().',
          'Names ending in ! like println! are macros. They write code for you at compile time.',
          'Statements end with a semicolon.',
        ],
        examples: [
          {
            title: 'Your first program',
            note: '{} is a hole that gets filled with the next value. You can also put a variable name straight in the braces.',
            code: r`fn main() {
    let name = "Ferris";
    let year = 2015;
    println!("Hello, {}!", name);
    println!("Rust 1.0 shipped in {year}.");
    println!("{name} says: {} + {} = {}", 2, 3, 2 + 3);
}`,
            output: r`Hello, Ferris!
Rust 1.0 shipped in 2015.
Ferris says: 2 + 3 = 5`,
          },
          {
            title: 'Formatting tricks',
            note: '{:?} prints debug view, {:>6} pads to the right, {:.2} rounds to 2 decimals.',
            code: r`fn main() {
    let scores = [90, 72, 100];
    println!("debug: {:?}", scores);
    println!("[{:>6}]", "right");
    println!("[{:<6}]", "left");
    println!("pi is about {:.2}", 3.14159);
    eprintln!("this goes to stderr");
}`,
            output: r`debug: [90, 72, 100]
[ right]
[left  ]
pi is about 3.14`,
          },
        ],
        remember: [
          'cargo new, cargo run, cargo check, cargo build --release',
          '{} = Display, {:?} = Debug, {:#?} = pretty Debug',
          'A ! means macro, not a function',
        ],
        mistake: {
          bad: r`fn main() {
    let n = 5;
    println!(n);
}`,
          why: 'println! needs a format string first. It cannot print a value on its own.',
          fix: r`println!("{n}");`,
        },
        quiz: {
          q: 'Which command checks your code without building a binary?',
          options: ['cargo run', 'cargo check', 'cargo build', 'rustc --fast'],
          answer: 1,
          why: 'cargo check runs the compiler checks and skips making the final program, so it is the quickest feedback loop.',
        },
      },
      {
        id: 'variables',
        title: 'Variables & mutability',
        tag: 'let, mut, const, shadowing',
        official: B + 'ch03-01-variables-and-mutability.html',
        intro: 'In Rust, variables cannot change by default. You must say mut to allow change. This makes code easier to reason about: if you don’t see mut, the value stays put.',
        points: [
          'let x = 5; makes an unchangeable (immutable) binding.',
          'let mut x = 5; lets you change x later.',
          'const MAX: u32 = 100; is a constant. It needs a type and lives for the whole program.',
          'Shadowing: writing let x again makes a brand new variable with the same name. It can even have a different type.',
        ],
        examples: [
          {
            title: 'mut vs shadowing',
            note: 'mut changes the same box. Shadowing builds a new box that hides the old one.',
            code: r`const MAX_LIVES: u32 = 3;

fn main() {
    let mut lives = MAX_LIVES;
    lives -= 1;
    println!("lives left: {lives}");

    let spaces = "   ";          // a text value
    let spaces = spaces.len();   // shadowed: now a number
    println!("spaces: {spaces}");

    let x = 5;
    {
        let x = x * 2;           // only inside this block
        println!("inner x: {x}");
    }
    println!("outer x: {x}");
}`,
            output: r`lives left: 2
spaces: 3
inner x: 10
outer x: 5`,
          },
        ],
        remember: [
          'Immutable by default. Add mut only when needed.',
          'Shadowing (let again) can change the type; mut cannot.',
          'const = SCREAMING_CASE + a written type.',
        ],
        mistake: {
          bad: r`let count = 0;
count += 1;`,
          why: 'error[E0384]: cannot assign twice to immutable variable count.',
          fix: r`let mut count = 0;
count += 1;`,
        },
        quiz: {
          q: 'What does this print?  let a = 1; let a = a + 1; println!("{a}");',
          options: ['1', '2', 'Compile error', '11'],
          answer: 1,
          why: 'The second let shadows the first, so a becomes a new variable holding 2. No mut is needed.',
        },
      },
      {
        id: 'types',
        title: 'Data types',
        tag: 'integers, floats, char, tuples, arrays',
        official: B + 'ch03-02-data-types.html',
        intro: 'Every value has a type, and Rust knows all of them when it compiles. Usually it figures types out for you; sometimes you write them yourself.',
        points: [
          'Integers: i8 … i128 (can be negative) and u8 … u128 (never negative). Default is i32. usize is for indexes and sizes.',
          'Floats: f64 (default) and f32.',
          'bool is true or false. char is one Unicode character in single quotes, like \'🦀\'.',
          'Tuple: a fixed group of mixed types, (i32, f64, char). Read with .0, .1 or by unpacking.',
          'Array: a fixed number of same-type items, [i32; 3]. Use Vec when the size can change.',
        ],
        examples: [
          {
            title: 'Tour of the basic types',
            code: r`fn main() {
    let age: u8 = 30;
    let temp = -4.5;            // f64
    let crab = '🦀';
    let is_rusty = true;
    println!("{age} {temp} {crab} {is_rusty}");

    let point = (3, 7.5, 'p');
    let (x, y, label) = point;  // unpack
    println!("x={x} y={y} label={label} first={}", point.0);

    let days = ["Mon", "Tue", "Wed"];
    let zeros = [0; 4];         // [0, 0, 0, 0]
    println!("{} days, first is {}", days.len(), days[0]);
    println!("{:?}", zeros);

    println!("u8 max = {}", u8::MAX);
    println!("7 / 2 = {}, 7.0 / 2.0 = {}", 7 / 2, 7.0 / 2.0);
}`,
            output: r`30 -4.5 🦀 true
x=3 y=7.5 label=p first=3
3 days, first is Mon
[0, 0, 0, 0]
u8 max = 255
7 / 2 = 3, 7.0 / 2.0 = 3.5`,
          },
          {
            title: 'Converting between number types',
            note: 'Rust never converts silently. Use as for quick casts, or try_from when the value might not fit.',
            code: r`fn main() {
    let big: i32 = 300;
    let small = big as u8;               // wraps: 300 - 256
    println!("300 as u8 = {small}");

    let ok = u8::try_from(200_i32);
    let bad = u8::try_from(300_i32);
    println!("{:?} / {}", ok, bad.is_err());

    let sum = 250_u8.checked_add(10);    // None on overflow
    let sat = 250_u8.saturating_add(10); // stops at 255
    println!("{:?} {}", sum, sat);
}`,
            output: r`300 as u8 = 44
Ok(200) / true
None 255`,
          },
        ],
        remember: [
          'Integer division drops the remainder: 7 / 2 == 3',
          'as can lose data silently; try_from tells you',
          'Arrays are fixed size; Vec grows',
        ],
        mistake: {
          bad: r`let a: i32 = 5;
let b: i64 = 10;
let c = a + b;`,
          why: 'error[E0308]: mismatched types. Rust will not mix i32 and i64 for you.',
          fix: r`let c = a as i64 + b;`,
        },
        quiz: {
          q: 'What is the type of x in  let x = 42; ?',
          options: ['u32', 'i64', 'i32', 'usize'],
          answer: 2,
          why: 'With no other hint, an integer literal defaults to i32.',
        },
      },
      {
        id: 'functions',
        title: 'Functions',
        tag: 'fn, parameters, return values',
        official: B + 'ch03-03-how-functions-work.html',
        intro: 'Functions are declared with fn. Parameters always need types. The last expression in the body, without a semicolon, is the value the function returns.',
        points: [
          'fn add(a: i32, b: i32) -> i32 — inputs and output are typed.',
          'An expression gives back a value. A statement (ends with ;) does not.',
          'Blocks { } are expressions too, so you can do let y = { … };',
          'return works for leaving early, but the usual style is a final expression.',
        ],
        examples: [
          {
            title: 'Expressions make the return value',
            note: 'Look at the missing ; on the last line of each function. That is the return value.',
            code: r`fn square(n: i32) -> i32 {
    n * n
}

fn grade(score: u32) -> char {
    if score >= 90 { return 'A'; }
    if score >= 75 { 'B' } else { 'C' }
}

fn main() {
    println!("square(7) = {}", square(7));
    let y = {
        let x = 3;
        x + 1        // block value
    };
    println!("y = {y}");
    for s in [95, 80, 40] {
        println!("{s} -> {}", grade(s));
    }
}`,
            output: r`square(7) = 49
y = 4
95 -> A
80 -> B
40 -> C`,
          },
        ],
        remember: [
          'No semicolon on the last line = that value is returned',
          'Parameters must have types; return type goes after ->',
          'A function with no -> returns () (the "unit" value)',
        ],
        mistake: {
          bad: r`fn five() -> i32 {
    5;
}`,
          why: 'error[E0308]: the semicolon turns 5 into a statement, so the function returns () instead of i32.',
          fix: r`fn five() -> i32 {
    5
}`,
        },
        quiz: {
          q: 'What does  fn f() -> i32 { let x = 2; x * 10 }  return?',
          options: ['2', '()', '20', 'It does not compile'],
          answer: 2,
          why: 'x * 10 has no semicolon, so it is the return value: 20.',
        },
      },
      {
        id: 'control-flow',
        title: 'Control flow',
        tag: 'if, loop, while, for, labels',
        official: B + 'ch03-05-control-flow.html',
        intro: 'Rust has if, loop, while and for. if is an expression, so it can hand back a value. for loops over anything you can iterate, which is how most loops are written.',
        points: [
          'Conditions must be a real bool. if 1 { } is an error.',
          'loop repeats forever until break. break value hands a value out of the loop.',
          'for i in 0..5 counts 0 to 4. 0..=5 includes 5.',
          'Labels like \'outer: let you break out of nested loops.',
        ],
        examples: [
          {
            title: 'All the loops',
            code: r`fn main() {
    let n = 7;
    let kind = if n % 2 == 0 { "even" } else { "odd" };
    println!("{n} is {kind}");

    let mut tries = 0;
    let found = loop {
        tries += 1;
        if tries * tries > 50 { break tries; }
    };
    println!("first square over 50: {found}^2");

    let mut countdown = 3;
    while countdown > 0 {
        print!("{countdown}… ");
        countdown -= 1;
    }
    println!("liftoff!");

    for (i, fruit) in ["apple", "kiwi"].iter().enumerate() {
        println!("{i}: {fruit}");
    }
    let odds: Vec<i32> = (1..10).step_by(4).rev().collect();
    println!("{:?}", odds);

    'grid: for row in 0..3 {
        for col in 0..3 {
            if row * col == 2 {
                println!("stop at ({row},{col})");
                break 'grid;
            }
        }
    }
}`,
            output: r`7 is odd
first square over 50: 8^2
3… 2… 1… liftoff!
0: apple
1: kiwi
[9, 5, 1]
stop at (1,2)`,
          },
        ],
        remember: [
          'if is an expression: let x = if c { a } else { b };',
          'loop + break value for retry logic',
          'a..b excludes b, a..=b includes it',
        ],
        mistake: {
          bad: r`let x = 3;
if x { println!("yes"); }`,
          why: 'error[E0308]: expected bool, found integer. Rust never treats numbers as true or false.',
          fix: r`if x != 0 { println!("yes"); }`,
        },
        quiz: {
          q: 'How many times does  for i in 1..4 { }  run?',
          options: ['3', '4', '5', 'Forever'],
          answer: 0,
          why: '1..4 is 1, 2, 3. The end is not included.',
        },
      },
    ],
  },
  {
    part: 'Ownership',
    lessons: [
      {
        id: 'ownership',
        title: 'Ownership',
        tag: 'move, clone, Copy, drop',
        official: B + 'ch04-01-what-is-ownership.html',
        intro: 'This is Rust’s big idea. Every value has exactly one owner. When the owner goes out of scope, the value is cleaned up. No garbage collector, no manual free.',
        points: [
          'Rule 1: each value has one owner.',
          'Rule 2: only one owner at a time. Assigning or passing a String moves it; the old name can no longer be used.',
          'Rule 3: when the owner leaves its scope ({ }), the value is dropped.',
          'Small, simple types (numbers, bool, char) are Copy: they are copied, not moved.',
          '.clone() makes a real deep copy when you truly need two.',
        ],
        diagram: 'move',
        examples: [
          {
            title: 'Moves, clones and copies',
            note: 'Try un-commenting the println! after the move to see the compiler stop you.',
            code: r`fn take(s: String) {
    println!("took: {s}");
}   // s is dropped here

fn give() -> String {
    String::from("fresh")
}

fn main() {
    let a = String::from("crab");
    let b = a;                 // a MOVES into b
    // println!("{a}");        // error: a was moved
    println!("b = {b}");

    let c = b.clone();         // real copy on the heap
    take(b);                   // b moves into the function
    println!("c still here: {c}");

    let n = 5;
    let m = n;                 // i32 is Copy
    println!("n = {n}, m = {m}");

    let got = give();          // ownership moves out
    println!("got {got}");
}`,
            output: r`b = crab
took: crab
c still here: crab
n = 5, m = 5
got fresh`,
          },
          {
            title: 'See drop happen',
            note: 'The Drop trait lets you watch the clean-up. Values drop in reverse order.',
            code: r`struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("drop {}", self.0);
    }
}

fn main() {
    let _a = Noisy("a");
    {
        let _b = Noisy("b");
        println!("inner scope ends");
    }
    let _c = Noisy("c");
    println!("main ends");
}`,
            output: r`inner scope ends
drop b
main ends
drop c
drop a`,
          },
        ],
        remember: [
          'One owner. Assign = move (unless the type is Copy).',
          'Scope ends → value dropped',
          'Need two? .clone(). Just want to look? Borrow with & (next lesson).',
        ],
        mistake: {
          bad: r`let s = String::from("hi");
let t = s;
println!("{s}");`,
          why: 'error[E0382]: borrow of moved value: s. Ownership went to t.',
          fix: r`let t = s.clone();   // or: let t = &s;`,
        },
        quiz: {
          q: 'After  let b = a;  where a is a String, can you still use a?',
          options: ['Yes, both point to it', 'No, a was moved', 'Only to read it', 'Only inside unsafe'],
          answer: 1,
          why: 'String is not Copy, so assignment moves ownership to b and a becomes unusable.',
        },
      },
      {
        id: 'borrowing',
        title: 'References & borrowing',
        tag: '&, &mut, the borrow rules',
        official: B + 'ch04-02-references-and-borrowing.html',
        intro: 'Moving things around all the time would be painful. Instead you can lend a value with &. The owner keeps it; the borrower just gets to use it for a while.',
        points: [
          '&x is a shared reference: you can read, not change.',
          '&mut x is a mutable reference: you can change it.',
          'The golden rule: at any moment you can have many & OR exactly one &mut. Never both.',
          'References must never outlive the value they point to (no dangling pointers).',
          'A borrow ends after its last use, not at the end of the block.',
        ],
        diagram: 'borrow',
        examples: [
          {
            title: 'Lending without giving away',
            code: r`fn length(s: &String) -> usize {
    s.len()              // read only
}

fn shout(s: &mut String) {
    s.push_str("!!!");   // allowed: &mut
}

fn main() {
    let mut word = String::from("hello");
    let n = length(&word);
    println!("{word} has {n} letters");

    shout(&mut word);
    println!("{word}");

    let r1 = &word;
    let r2 = &word;           // many readers: fine
    println!("{r1} / {r2}");  // last use of r1, r2

    let w = &mut word;        // ok now: readers are done
    w.make_ascii_uppercase();
    println!("{word}");
}`,
            output: r`hello has 5 letters
hello!!!
hello!!! / hello!!!
HELLO!!!`,
          },
        ],
        remember: [
          'Many readers (&) OR one writer (&mut)',
          'Borrows end at their last use',
          'Functions should usually take &T or &mut T, not T, unless they need to own it',
        ],
        mistake: {
          bad: r`let mut v = vec![1, 2, 3];
let first = &v[0];
v.push(4);
println!("{first}");`,
          why: 'error[E0502]: push needs &mut v while first still borrows v. Pushing may move the data in memory, which would leave first dangling.',
          fix: r`let first = v[0];   // copy the number out
v.push(4);
println!("{first}");`,
        },
        quiz: {
          q: 'Which combination is allowed at the same time?',
          options: ['Two &mut', 'One &mut and one &', 'Three &', 'One &mut and the owner reading'],
          answer: 2,
          why: 'Any number of shared references is fine as long as no mutable reference exists at that moment.',
        },
      },
      {
        id: 'slices',
        title: 'Slices & strings',
        tag: '&str, &[T], ranges',
        official: B + 'ch04-03-slices.html',
        intro: 'A slice is a borrowed view into part of a collection. &str is a slice of text, &[T] is a slice of a list. They let functions work with “some of the data” without copying.',
        points: [
          'String owns its text and can grow. &str just borrows text.',
          'String literals like "hi" are &str.',
          'Write functions to take &str: then both String and literals work.',
          '&s[0..5] takes bytes 0 to 4. Text is UTF-8, so slicing in the middle of a letter panics. Use .chars() to work by character.',
        ],
        examples: [
          {
            title: 'Slicing text and arrays',
            code: r`fn first_word(s: &str) -> &str {
    match s.find(' ') {
        Some(i) => &s[..i],
        None => s,
    }
}

fn sum(nums: &[i32]) -> i32 {
    nums.iter().sum()
}

fn main() {
    let owned = String::from("hello wide world");
    println!("{}", first_word(&owned));   // String -> &str
    println!("{}", first_word("solo"));    // literal works too

    let nums = [1, 2, 3, 4, 5];
    println!("middle: {:?}", &nums[1..4]);
    println!("sum of last two: {}", sum(&nums[3..]));

    let word = "héllo";
    println!("bytes: {}, chars: {}", word.len(), word.chars().count());
    let first_three: String = word.chars().take(3).collect();
    println!("{first_three}");
}`,
            output: r`hello
solo
middle: [2, 3, 4]
sum of last two: 9
bytes: 6, chars: 5
hél`,
          },
        ],
        remember: [
          'Take &str in, return String out (usually)',
          '.len() counts bytes, .chars().count() counts letters',
          '&v[a..b] borrows part of v, no copying',
        ],
        mistake: {
          bad: r`let s = "héllo";
let h = &s[0..2];`,
          why: 'Runtime panic: byte index 2 is not a char boundary. é takes 2 bytes.',
          fix: r`let h: String = s.chars().take(2).collect();`,
        },
        quiz: {
          q: 'Best parameter type for a function that only reads text?',
          options: ['String', '&String', '&str', 'Box<str>'],
          answer: 2,
          why: '&str accepts string literals, String (via &) and slices, so it is the most flexible.',
        },
      },
    ],
  },
  {
    part: 'Shaping data',
    lessons: [
      {
        id: 'structs',
        title: 'Structs & methods',
        tag: 'struct, impl, self, derive',
        official: B + 'ch05-00-structs.html',
        intro: 'A struct groups related values under one name, like a form with labelled fields. You attach behaviour with an impl block.',
        points: [
          'Named-field struct: struct User { name: String, age: u32 }',
          'Tuple struct: struct Meters(f64);  Unit struct: struct Marker;',
          'Methods take self, &self or &mut self as the first parameter.',
          'Associated functions (no self), like new, are called with ::',
          '#[derive(Debug, Clone, PartialEq)] gives you common abilities for free.',
        ],
        examples: [
          {
            title: 'A rectangle with methods',
            code: r`#[derive(Debug, Clone, PartialEq)]
struct Rect {
    w: u32,
    h: u32,
}

impl Rect {
    fn new(w: u32, h: u32) -> Self {
        Self { w, h }               // field init shorthand
    }
    fn square(size: u32) -> Self {
        Self { w: size, h: size }
    }
    fn area(&self) -> u32 {
        self.w * self.h
    }
    fn can_hold(&self, other: &Rect) -> bool {
        self.w > other.w && self.h > other.h
    }
    fn grow(&mut self, by: u32) {
        self.w += by;
        self.h += by;
    }
}

fn main() {
    let mut big = Rect::new(10, 8);
    let small = Rect::square(3);
    println!("{:?} area {}", big, big.area());
    println!("holds small? {}", big.can_hold(&small));

    big.grow(2);
    println!("{:#?}", big);

    let copy = Rect { h: 1, ..big.clone() };  // update syntax
    println!("{:?} same? {}", copy, copy == big);
}`,
            output: r`Rect { w: 10, h: 8 } area 80
holds small? true
Rect {
    w: 12,
    h: 10,
}
Rect { w: 12, h: 1 } same? false`,
          },
        ],
        remember: [
          '&self to read, &mut self to change, self to consume',
          'Self:: for constructors, value. for methods',
          'derive Debug early so you can print things',
        ],
        mistake: {
          bad: r`struct P { x: i32 }
let p = P { x: 1 };
println!("{:?}", p);`,
          why: 'error[E0277]: P doesn’t implement Debug.',
          fix: r`#[derive(Debug)]
struct P { x: i32 }`,
        },
        quiz: {
          q: 'How do you call an associated function new on Rect?',
          options: ['Rect.new()', 'Rect::new()', 'new Rect()', 'Rect->new()'],
          answer: 1,
          why: 'Functions without self belong to the type and are called with ::',
        },
      },
      {
        id: 'enums',
        title: 'Enums & match',
        tag: 'enum, Option, match, if let',
        official: B + 'ch06-00-enums.html',
        intro: 'An enum is a value that is exactly one of several variants, and each variant can carry its own data. match makes you handle every variant, so you cannot forget a case.',
        points: [
          'Variants can hold nothing, a tuple, or named fields.',
          'Option<T> is Some(value) or None. Rust has no null; Option replaces it.',
          'match must cover every case. _ is the “anything else” arm.',
          'if let Some(x) = … handles just one case. let … else exits early when it doesn’t match.',
        ],
        examples: [
          {
            title: 'Modelling messages',
            code: r`#[derive(Debug)]
enum Shape {
    Circle(f64),
    Rect { w: f64, h: f64 },
    Dot,
}

impl Shape {
    fn area(&self) -> f64 {
        match self {
            Shape::Circle(r) => 3.14 * r * r,
            Shape::Rect { w, h } => w * h,
            Shape::Dot => 0.0,
        }
    }
}

fn main() {
    let shapes = [Shape::Circle(1.0), Shape::Rect { w: 2.0, h: 3.0 }, Shape::Dot];
    for s in &shapes {
        println!("{:?} -> {:.2}", s, s.area());
    }
}`,
            output: r`Circle(1.0) -> 3.14
Rect { w: 2.0, h: 3.0 } -> 6.00
Dot -> 0.00`,
          },
          {
            title: 'Option instead of null',
            code: r`fn find_even(nums: &[i32]) -> Option<i32> {
    for &n in nums {
        if n % 2 == 0 { return Some(n); }
    }
    None
}

fn describe(n: i32) -> &'static str {
    match n {
        0 => "zero",
        1..=9 => "small",
        x if x < 0 => "negative",
        _ => "big",
    }
}

fn main() {
    println!("{:?}", find_even(&[1, 3, 8, 5]));
    println!("{:?}", find_even(&[1, 3]));

    if let Some(n) = find_even(&[7, 4]) {
        println!("found {n}");
    }
    let value = find_even(&[9]).unwrap_or(-1);
    println!("default: {value}");

    for n in [0, 5, -3, 42] {
        println!("{n} is {}", describe(n));
    }
}`,
            output: r`Some(8)
None
found 4
default: -1
0 is zero
5 is small
-3 is negative
42 is big`,
          },
        ],
        remember: [
          'Option<T>: Some(x) or None — handle both',
          'match is exhaustive; _ catches the rest',
          'if let for one case, let-else for early exit',
        ],
        mistake: {
          bad: r`let x: Option<i32> = Some(5);
let y = x + 1;`,
          why: 'error[E0369]: cannot add i32 to Option<i32>. You must deal with None first.',
          fix: r`let y = x.map(|v| v + 1);      // Some(6)
let z = x.unwrap_or(0) + 1;    // 6`,
        },
        quiz: {
          q: 'What happens if a match forgets one enum variant?',
          options: ['It returns None', 'It panics at runtime', 'Compile error', 'It is ignored'],
          answer: 2,
          why: 'Matches must be exhaustive, so the compiler refuses to build and names the missing variant.',
        },
      },
      {
        id: 'modules',
        title: 'Packages, crates & modules',
        tag: 'mod, pub, use, Cargo.toml',
        official: B + 'ch07-00-managing-growing-projects-with-packages-crates-and-modules.html',
        intro: 'As code grows you split it into modules. A crate is one compiled unit (a library or a program). A package is a folder with Cargo.toml that holds one or more crates.',
        points: [
          'mod name { } or a file name.rs creates a module.',
          'Everything is private by default. pub makes it visible to the parent.',
          'use brings a path into scope so you can write short names.',
          'crate:: starts from the root, super:: goes up one level, self:: is here.',
          'Add libraries under [dependencies] in Cargo.toml, e.g. rand = "0.8". Find them on crates.io.',
        ],
        examples: [
          {
            title: 'Modules in one file',
            code: r`mod kitchen {
    pub mod menu {
        pub fn special() -> &'static str { "crab cakes" }
    }

    pub struct Order {
        pub dish: String,
        secret_sauce: bool,          // private field
    }

    impl Order {
        pub fn new(dish: &str) -> Self {
            Self { dish: dish.to_string(), secret_sauce: true }
        }
        pub fn has_sauce(&self) -> bool { self.secret_sauce }
    }

    fn clean() {}                    // private: outside can't call
    pub fn open() { clean(); }
}

use kitchen::menu;
use kitchen::Order;

fn main() {
    kitchen::open();
    let o = Order::new(menu::special());
    println!("{} (sauce: {})", o.dish, o.has_sauce());
}`,
            output: r`crab cakes (sauce: true)`,
          },
        ],
        remember: [
          'Private by default; pub opens one door at a time',
          'A pub struct still has private fields unless each is pub',
          'src/main.rs = binary crate, src/lib.rs = library crate',
        ],
        mistake: {
          bad: r`mod a { fn hi() {} }
fn main() { a::hi(); }`,
          why: 'error[E0603]: function hi is private.',
          fix: r`mod a { pub fn hi() {} }`,
        },
        quiz: {
          q: 'A struct is pub but its field is not. Can outside code read the field?',
          options: ['Yes', 'No', 'Only with use', 'Only in tests'],
          answer: 1,
          why: 'Fields have their own privacy. Each one needs pub to be visible outside the module.',
        },
      },
      {
        id: 'collections',
        title: 'Vec, String & HashMap',
        tag: 'the everyday collections',
        official: B + 'ch08-00-common-collections.html',
        intro: 'Three collections cover most needs: Vec<T> for a growing list, String for growing text, and HashMap<K, V> for looking things up by key.',
        points: [
          'vec![1, 2, 3] builds a Vec. push adds, pop removes from the end.',
          'v[i] panics if out of range; v.get(i) gives an Option.',
          'Join text with push_str, format!, or + (which moves the left side).',
          'HashMap: insert, get, and the entry API for “insert or update”.',
          'HashMap order is random. Use BTreeMap when you want keys sorted.',
        ],
        examples: [
          {
            title: 'Vec and String',
            code: r`fn main() {
    let mut v = vec![3, 1, 4];
    v.push(1);
    v.sort();
    v.dedup();
    println!("{:?} len={}", v, v.len());
    println!("get(10) = {:?}", v.get(10));
    for x in v.iter_mut() { *x *= 10; }
    println!("{:?}, popped {:?}", v.clone(), v.pop());

    let mut s = String::from("Hello");
    s.push(',');
    s.push_str(" world");
    let full = format!("{s}! ({} chars)", s.len());
    println!("{full}");
    let words: Vec<&str> = "a-b-c".split('-').collect();
    println!("{:?} -> {}", words, words.join("+"));
}`,
            output: r`[1, 3, 4] len=3
get(10) = None
[10, 30, 40], popped Some(40)
Hello, world! (12 chars)
["a", "b", "c"] -> a+b+c`,
          },
          {
            title: 'Counting words with a map',
            note: 'entry().or_insert(0) gives back a &mut to the count, creating it if missing.',
            code: r`use std::collections::{BTreeMap, HashMap};

fn main() {
    let text = "the cat saw the other cat";
    let mut counts: BTreeMap<&str, u32> = BTreeMap::new();
    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }
    println!("{:?}", counts);

    let mut ages = HashMap::new();
    ages.insert("ana", 31);
    ages.insert("bo", 25);
    ages.insert("ana", 32);   // overwrites
    match ages.get("ana") {
        Some(a) => println!("ana is {a}"),
        None => println!("no ana"),
    }
    println!("has zoe? {}", ages.contains_key("zoe"));
}`,
            output: r`{"cat": 2, "other": 1, "saw": 1, "the": 2}
ana is 32
has zoe? false`,
          },
        ],
        remember: [
          '.get() is the safe index; [] can panic',
          'format!() is the friendliest way to build strings',
          '*map.entry(k).or_insert(0) += 1 is the counting idiom',
        ],
        mistake: {
          bad: r`let s = String::from("hi");
let c = s[0];`,
          why: 'error[E0277]: String cannot be indexed by integer, because letters may take several bytes.',
          fix: r`let c = s.chars().next();   // Some('h')`,
        },
        quiz: {
          q: 'Which map keeps keys in sorted order?',
          options: ['HashMap', 'BTreeMap', 'Vec', 'HashSet'],
          answer: 1,
          why: 'BTreeMap stores keys in a sorted tree, so iteration is in order.',
        },
      },
      {
        id: 'errors',
        title: 'Error handling',
        tag: 'panic!, Result, ?, custom errors',
        official: B + 'ch09-00-error-handling.html',
        intro: 'Rust splits errors in two. Bugs you can’t recover from use panic!. Things that may go wrong in normal use (a missing file, bad input) return Result<T, E>, so the caller decides what to do.',
        points: [
          'Result<T, E> is Ok(value) or Err(error).',
          'The ? operator: if it’s Err, return it right away; if it’s Ok, unwrap the value.',
          'unwrap() and expect("why") panic on Err. Fine for quick tests, risky in real code.',
          'main can return Result<(), Box<dyn Error>> so you can use ? there too.',
          'Make your own error enum and implement Display for clear messages.',
        ],
        examples: [
          {
            title: 'Result and the ? operator',
            code: r`use std::fmt;
use std::num::ParseIntError;

#[derive(Debug)]
enum AgeError {
    NotANumber(ParseIntError),
    TooOld(u32),
}

impl fmt::Display for AgeError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            AgeError::NotANumber(e) => write!(f, "not a number ({e})"),
            AgeError::TooOld(n) => write!(f, "{n} is too old"),
        }
    }
}

impl From<ParseIntError> for AgeError {
    fn from(e: ParseIntError) -> Self { AgeError::NotANumber(e) }
}

fn parse_age(input: &str) -> Result<u32, AgeError> {
    let n: u32 = input.trim().parse()?;   // ? converts via From
    if n > 150 {
        return Err(AgeError::TooOld(n));
    }
    Ok(n)
}

fn main() {
    for raw in ["42", " 7 ", "abc", "200"] {
        match parse_age(raw) {
            Ok(age) => println!("ok: {age}"),
            Err(e) => println!("error: {e}"),
        }
    }
    let fallback = parse_age("x").unwrap_or(0);
    println!("fallback = {fallback}");
}`,
            output: r`ok: 42
ok: 7
error: not a number (invalid digit found in string)
error: 200 is too old
fallback = 0`,
          },
        ],
        remember: [
          'Recoverable → Result. Bug → panic!',
          '? = “return the error, otherwise give me the value”',
          'Prefer expect("reason") over unwrap() when you must',
        ],
        mistake: {
          bad: r`fn main() {
    let n: i32 = "5".parse()?;
}`,
          why: 'error[E0277]: ? only works in a function that returns Result or Option.',
          fix: r`fn main() -> Result<(), Box<dyn std::error::Error>> {
    let n: i32 = "5".parse()?;
    Ok(())
}`,
        },
        quiz: {
          q: 'What does ? do on an Err value?',
          options: ['Panics', 'Returns the error from the current function', 'Ignores it', 'Retries'],
          answer: 1,
          why: '? returns early with the error (converted with From if needed).',
        },
      },
    ],
  },
];
