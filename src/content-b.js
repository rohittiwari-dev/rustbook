const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const partsB = [
  {
    part: 'Reusable code',
    lessons: [
      {
        id: 'generics',
        title: 'Generics',
        tag: '<T>, bounds, monomorphization',
        official: B + 'ch10-01-syntax.html',
        intro: 'Generics let one piece of code work with many types. You write <T> as a placeholder, and the compiler makes a fast, specialised copy for each real type you use. No runtime cost.',
        points: [
          'fn largest<T: PartialOrd>(list: &[T]) -> &T — T must support comparing.',
          'Structs and enums can be generic too: Option<T>, Vec<T>, Point<T>.',
          'Bounds say what a T must be able to do. Write many with + or in a where clause.',
          'impl<T> Point<T> adds methods for every T; impl Point<f64> only for f64.',
        ],
        examples: [
          {
            title: 'One function, many types',
            code: r`use std::fmt::Display;

fn largest<T: PartialOrd>(list: &[T]) -> &T {
    let mut big = &list[0];
    for item in list {
        if item > big { big = item; }
    }
    big
}

#[derive(Debug)]
struct Pair<T> {
    a: T,
    b: T,
}

impl<T: PartialOrd + Display> Pair<T> {
    fn show_bigger(&self) {
        let winner = if self.a >= self.b { &self.a } else { &self.b };
        println!("bigger is {winner}");
    }
}

impl Pair<f64> {
    fn mean(&self) -> f64 { (self.a + self.b) / 2.0 }
}

fn main() {
    println!("{}", largest(&[34, 50, 25]));
    println!("{}", largest(&['y', 'm', 'q']));
    println!("{}", largest(&["pear", "apple"]));

    Pair { a: 3, b: 9 }.show_bigger();
    let p = Pair { a: 1.0, b: 4.0 };
    println!("{:?} mean {}", p, p.mean());
}`,
            output: r`50
y
pear
bigger is 9
Pair { a: 1.0, b: 4.0 } mean 2.5`,
          },
        ],
        remember: [
          '<T> = “any type”; bounds = “any type that can …”',
          'Generic code is as fast as hand-written code',
          'Use where clauses when bounds get long',
        ],
        mistake: {
          bad: r`fn biggest<T>(a: T, b: T) -> T {
    if a > b { a } else { b }
}`,
          why: 'error[E0369]: binary operation > cannot be applied to type T. Not every type can be compared.',
          fix: r`fn biggest<T: PartialOrd>(a: T, b: T) -> T {
    if a > b { a } else { b }
}`,
        },
        quiz: {
          q: 'Do generics slow down your program at runtime?',
          options: ['Yes, always', 'No, the compiler makes a copy per type', 'Only for structs', 'Only in debug builds'],
          answer: 1,
          why: 'Monomorphization creates a concrete version for each type, so there is no runtime lookup.',
        },
      },
      {
        id: 'traits',
        title: 'Traits',
        tag: 'shared behaviour, impl Trait, derive',
        official: B + 'ch10-02-traits.html',
        intro: 'A trait is a list of abilities a type promises to have, like an interface. Types opt in with impl Trait for Type. Functions can then accept “anything that has this ability”.',
        points: [
          'trait Summary { fn summarize(&self) -> String; } declares the ability.',
          'Methods can have a default body that types may override.',
          'fn notify(item: &impl Summary) accepts any type with that trait.',
          'Common std traits: Debug, Clone, Copy, PartialEq, Default, Display, From, Iterator.',
          'Implementing Display gives you .to_string() for free.',
        ],
        examples: [
          {
            title: 'Defining and using a trait',
            code: r`use std::fmt;

trait Describe {
    fn name(&self) -> String;
    fn describe(&self) -> String {          // default method
        format!("This is {}.", self.name())
    }
}

struct Crab { legs: u8 }
struct Robot { model: String }

impl Describe for Crab {
    fn name(&self) -> String { format!("a crab with {} legs", self.legs) }
}

impl Describe for Robot {
    fn name(&self) -> String { self.model.clone() }
    fn describe(&self) -> String { format!("BEEP. I AM {}.", self.model) }
}

fn introduce(thing: &impl Describe) {
    println!("{}", thing.describe());
}

#[derive(Default, Debug)]
struct Settings { volume: u8, dark: bool }

struct Celsius(f64);
impl fmt::Display for Celsius {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:.1}°C", self.0)
    }
}

fn main() {
    introduce(&Crab { legs: 10 });
    introduce(&Robot { model: "RX-8".into() });
    println!("{:?}", Settings::default());
    let t = Celsius(21.456);
    let s: String = t.to_string();
    println!("{t} / {s}");
}`,
            output: r`This is a crab with 10 legs.
BEEP. I AM RX-8.
Settings { volume: 0, dark: false }
21.5°C / 21.5°C`,
          },
        ],
        remember: [
          'trait = promise of abilities; impl Trait for Type = keeping it',
          '&impl Trait in arguments, impl Trait in return position',
          'Implement Display, get to_string() free',
        ],
        mistake: {
          bad: r`impl std::fmt::Display for Vec<i32> { /* … */ }`,
          why: 'error[E0117]: orphan rule. You can only implement a trait if you own the trait or the type.',
          fix: r`struct Numbers(Vec<i32>);   // newtype wrapper
impl std::fmt::Display for Numbers { /* … */ }`,
        },
        quiz: {
          q: 'You implement Display for your type. What else do you get?',
          options: ['Debug', 'Clone', '.to_string()', 'PartialEq'],
          answer: 2,
          why: 'std has a blanket impl: every type with Display gets ToString.',
        },
      },
      {
        id: 'lifetimes',
        title: 'Lifetimes',
        tag: "'a, borrowing across functions",
        official: B + 'ch10-03-lifetime-syntax.html',
        intro: 'Lifetimes are labels that tell the compiler how long references live compared to each other. They don’t change how long anything lives; they just describe it so the compiler can check that no reference outlives its data.',
        points: [
          'Most of the time Rust infers lifetimes (elision). You write them only when it is unclear.',
          'fn longest<\'a>(x: &\'a str, y: &\'a str) -> &\'a str — the result lives as long as the shorter of x and y.',
          'Structs that hold references need a lifetime: struct Excerpt<\'a> { part: &\'a str }',
          '\'static means “lives for the whole program”, like string literals.',
        ],
        examples: [
          {
            title: 'Telling the compiler how references relate',
            code: r`fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() >= y.len() { x } else { y }
}

struct Highlight<'a> {
    text: &'a str,
}

impl<'a> Highlight<'a> {
    fn first_word(&self) -> &'a str {
        self.text.split(' ').next().unwrap_or("")
    }
}

fn main() {
    let a = String::from("a long sentence");
    let result;
    {
        let b = String::from("short");
        result = longest(a.as_str(), b.as_str()).to_string();
    }
    println!("longest: {result}");

    let novel = String::from("Call me Ishmael. Some years ago...");
    let h = Highlight { text: novel.split('.').next().unwrap() };
    println!("'{}' starts with '{}'", h.text, h.first_word());

    let forever: &'static str = "I live all program long";
    println!("{forever}");
}`,
            output: r`longest: a long sentence
'Call me Ishmael' starts with 'Call'
I live all program long`,
          },
        ],
        remember: [
          'Lifetimes describe, they never extend',
          "'a on inputs and output = output can't outlive inputs",
          'When stuck, return an owned String instead of &str',
        ],
        mistake: {
          bad: r`fn dangle() -> &String {
    let s = String::from("hi");
    &s
}`,
          why: 'error[E0106]: missing lifetime. s is dropped at the end of the function, so the reference would point to nothing.',
          fix: r`fn no_dangle() -> String {
    String::from("hi")   // give ownership away
}`,
        },
        quiz: {
          q: 'What does adding a lifetime annotation do to how long a value lives?',
          options: ['Makes it live longer', 'Makes it static', 'Nothing — it only describes', 'Frees it early'],
          answer: 2,
          why: 'Annotations only describe relationships so the borrow checker can verify them.',
        },
      },
      {
        id: 'testing',
        title: 'Writing tests',
        tag: '#[test], assert!, cargo test',
        official: B + 'ch11-00-testing.html',
        intro: 'Tests live right next to your code. Mark a function with #[test], run cargo test, and Rust runs them all in parallel and reports what failed.',
        points: [
          'assert!(cond), assert_eq!(a, b), assert_ne!(a, b) check things.',
          '#[should_panic] expects the code to panic.',
          'Tests can return Result<(), String> and use ?.',
          'Put unit tests in a mod tests with #[cfg(test)]. Integration tests go in the tests/ folder.',
          'cargo test name runs only tests whose name contains name.',
        ],
        examples: [
          {
            title: 'Tests beside the code',
            note: 'In the official Playground, pick “Test” from the menu to run the tests. Running normally just runs main.',
            code: r`pub fn add_two(n: i32) -> i32 {
    n + 2
}

pub fn divide(a: i32, b: i32) -> i32 {
    if b == 0 { panic!("divide by zero"); }
    a / b
}

fn main() {
    println!("add_two(3) = {}", add_two(3));
    println!("divide(9, 3) = {}", divide(9, 3));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adds_two() {
        assert_eq!(add_two(2), 4);
    }

    #[test]
    #[should_panic(expected = "divide by zero")]
    fn zero_panics() {
        divide(1, 0);
    }

    #[test]
    fn with_result() -> Result<(), String> {
        if divide(10, 2) == 5 { Ok(()) } else { Err("bad math".into()) }
    }
}`,
            output: r`add_two(3) = 5
divide(9, 3) = 3`,
          },
        ],
        remember: [
          'cargo test runs everything; cargo test foo filters',
          'assert_eq! prints both values when it fails',
          '#[cfg(test)] keeps test code out of release builds',
        ],
        mistake: {
          bad: r`#[test]
fn check() { assert!(1 + 1 = 2); }`,
          why: 'error[E0070]: = is assignment. Comparisons use ==.',
          fix: r`#[test]
fn check() { assert_eq!(1 + 1, 2); }`,
        },
        quiz: {
          q: 'Where do unit tests usually live?',
          options: ['A separate repo', 'A #[cfg(test)] mod tests in the same file', 'Only in tests/', 'In main()'],
          answer: 1,
          why: 'Unit tests sit in the same file so they can reach private functions with use super::*.',
        },
      },
      {
        id: 'closures-iterators',
        title: 'Closures & iterators',
        tag: '|x|, map, filter, collect',
        official: B + 'ch13-00-functional-features.html',
        intro: 'A closure is a small unnamed function you can store in a variable; it can use variables around it. Iterators produce items one by one, and you chain steps like map and filter to transform them. Iterators are lazy: nothing runs until you consume them.',
        points: [
          '|x| x + 1 is a closure. Types are usually inferred.',
          'move |x| … makes the closure own what it captures (needed for threads).',
          'iter() borrows items, iter_mut() borrows mutably, into_iter() takes ownership.',
          'Adapters (map, filter, zip, take, enumerate) build a pipeline. Consumers (collect, sum, count, fold, find) run it.',
          'collect() needs to know the target type: Vec<_>, String, HashMap<_, _>…',
        ],
        examples: [
          {
            title: 'Pipelines that read like sentences',
            code: r`fn main() {
    let scores = vec![72, 95, 40, 88, 61];

    let passed: Vec<i32> = scores.iter().copied().filter(|&s| s >= 60).collect();
    println!("passed: {:?}", passed);

    let total: i32 = scores.iter().sum();
    let avg = total as f64 / scores.len() as f64;
    println!("avg: {avg:.1}");

    let best = scores.iter().max().unwrap();
    let pos = scores.iter().position(|&s| s == *best).unwrap();
    println!("best {best} at index {pos}");

    let bonus = 5;
    let curved: Vec<i32> = scores.iter().map(|s| (s + bonus).min(100)).collect();
    println!("curved: {:?}", curved);

    let names = ["ana", "bo", "cy"];
    let line = names.iter()
        .zip(scores.iter())
        .map(|(n, s)| format!("{n}={s}"))
        .collect::<Vec<_>>()
        .join(", ");
    println!("{line}");

    let evens_squared: u32 = (1..=10).filter(|n| n % 2 == 0).map(|n| n * n).sum();
    println!("sum of even squares: {evens_squared}");

    let mut counter = 0;
    let mut tick = || { counter += 1; counter };   // FnMut closure
    tick();
    tick();
    println!("ticked {} times", tick());
}`,
            output: r`passed: [72, 95, 88, 61]
avg: 71.2
best 95 at index 1
curved: [77, 100, 45, 93, 66]
ana=72, bo=95, cy=40
sum of even squares: 220
ticked 3 times`,
          },
          {
            title: 'Make your own iterator',
            note: 'Implement next() and you get every adapter for free.',
            code: r`struct Fib { a: u64, b: u64 }

impl Iterator for Fib {
    type Item = u64;
    fn next(&mut self) -> Option<u64> {
        let out = self.a;
        self.a = self.b;
        self.b += out;
        Some(out)
    }
}

fn main() {
    let first: Vec<u64> = Fib { a: 0, b: 1 }.take(10).collect();
    println!("{:?}", first);
    let big = Fib { a: 0, b: 1 }.find(|&n| n > 1000).unwrap();
    println!("first over 1000: {big}");
}`,
            output: r`[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
first over 1000: 1597`,
          },
        ],
        remember: [
          'Lazy: map/filter do nothing until collect/sum/for',
          'Fn reads, FnMut changes, FnOnce consumes captured values',
          'Iterator chains compile to loops as fast as hand-written ones',
        ],
        mistake: {
          bad: r`let v = vec![1, 2, 3];
v.iter().map(|x| x * 2);
println!("{:?}", v);`,
          why: 'warning: unused Map that must be used. Iterators are lazy, so nothing happened.',
          fix: r`let doubled: Vec<i32> = v.iter().map(|x| x * 2).collect();`,
        },
        quiz: {
          q: 'Which of these actually runs an iterator chain?',
          options: ['map', 'filter', 'collect', 'zip'],
          answer: 2,
          why: 'collect is a consumer. map, filter and zip only build up the pipeline.',
        },
      },
    ],
  },
  {
    part: 'Power tools',
    lessons: [
      {
        id: 'smart-pointers',
        title: 'Smart pointers',
        tag: 'Box, Rc, RefCell, Weak',
        official: B + 'ch15-00-smart-pointers.html',
        intro: 'Smart pointers are structs that act like references but add powers. Box puts data on the heap, Rc lets several owners share one value, and RefCell lets you change data behind a shared reference, with the rules checked while the program runs.',
        points: [
          'Box<T>: one owner, data on the heap. Needed for recursive types like trees.',
          'Rc<T>: shared ownership (single thread). Rc::clone just bumps a counter.',
          'RefCell<T>: borrow() / borrow_mut() checked at runtime. Breaking the rules panics.',
          'Rc<RefCell<T>> = many owners who can all change it.',
          'Weak<T> breaks reference cycles so memory can be freed.',
        ],
        examples: [
          {
            title: 'Box, Rc and RefCell together',
            code: r`use std::cell::RefCell;
use std::rc::Rc;

#[derive(Debug)]
enum List {
    Node(i32, Box<List>),
    End,
}
use List::{End, Node};

fn sum(list: &List) -> i32 {
    match list {
        Node(v, rest) => v + sum(rest),
        End => 0,
    }
}

fn main() {
    let list = Node(1, Box::new(Node(2, Box::new(Node(3, Box::new(End))))));
    println!("sum = {}", sum(&list));

    let shared = Rc::new(RefCell::new(vec![1]));
    let alice = Rc::clone(&shared);
    let bob = Rc::clone(&shared);
    println!("owners: {}", Rc::strong_count(&shared));

    alice.borrow_mut().push(2);
    bob.borrow_mut().push(3);
    println!("everyone sees {:?}", shared.borrow());

    drop(alice);
    println!("owners after drop: {}", Rc::strong_count(&shared));
}`,
            output: r`sum = 6
owners: 3
everyone sees [1, 2, 3]
owners after drop: 2`,
          },
        ],
        remember: [
          'Box = heap + one owner',
          'Rc = shared owner (counted); Arc = same, thread-safe',
          'RefCell = borrow rules at runtime instead of compile time',
        ],
        mistake: {
          bad: r`enum List { Node(i32, List), End }`,
          why: 'error[E0072]: recursive type has infinite size. The compiler can’t know how big List is.',
          fix: r`enum List { Node(i32, Box<List>), End }`,
        },
        quiz: {
          q: 'What happens if you call borrow_mut() twice at once on a RefCell?',
          options: ['Compile error', 'Panic at runtime', 'Both succeed', 'The second waits'],
          answer: 1,
          why: 'RefCell enforces the borrow rules while running, so a second active mutable borrow panics.',
        },
      },
      {
        id: 'concurrency',
        title: 'Fearless concurrency',
        tag: 'threads, channels, Arc<Mutex>',
        official: B + 'ch16-00-concurrency.html',
        intro: 'Rust’s ownership rules also stop data races. If two threads could touch the same data unsafely, the code simply won’t compile. You share work with threads, pass messages with channels, or guard shared state with Mutex.',
        points: [
          'thread::spawn(move || …) starts a thread; .join() waits for it.',
          'Channels: let (tx, rx) = mpsc::channel(); send from many, receive in one.',
          'Arc<T> is Rc for threads. Mutex<T> lets one thread at a time change the data.',
          'thread::scope lets threads borrow local data safely.',
          'Send and Sync are marker traits the compiler checks for you.',
        ],
        examples: [
          {
            title: 'Threads, channels and a shared counter',
            code: r`use std::sync::{mpsc, Arc, Mutex};
use std::thread;

fn main() {
    // 1. spawn + join, each returns a value
    let handles: Vec<_> = (1..=3)
        .map(|i| thread::spawn(move || i * 10))
        .collect();
    let results: Vec<i32> = handles.into_iter().map(|h| h.join().unwrap()).collect();
    println!("results: {:?}", results);

    // 2. channel: workers send, main receives
    let (tx, rx) = mpsc::channel();
    for id in 0..3 {
        let tx = tx.clone();
        thread::spawn(move || tx.send(id * id).unwrap());
    }
    drop(tx);                                  // close our copy
    let mut got: Vec<i32> = rx.iter().collect();
    got.sort();
    println!("received: {:?}", got);

    // 3. shared state
    let counter = Arc::new(Mutex::new(0));
    let mut hs = vec![];
    for _ in 0..8 {
        let c = Arc::clone(&counter);
        hs.push(thread::spawn(move || {
            for _ in 0..1000 { *c.lock().unwrap() += 1; }
        }));
    }
    for h in hs { h.join().unwrap(); }
    println!("counter = {}", *counter.lock().unwrap());

    // 4. scoped threads can borrow
    let data = vec![1, 2, 3, 4];
    let (left, right) = data.split_at(2);
    let (a, b) = thread::scope(|s| {
        let x = s.spawn(|| left.iter().sum::<i32>());
        let y = s.spawn(|| right.iter().sum::<i32>());
        (x.join().unwrap(), y.join().unwrap())
    });
    println!("halves: {a} + {b}");
}`,
            output: r`results: [10, 20, 30]
received: [0, 1, 4]
counter = 8000
halves: 3 + 7`,
          },
        ],
        remember: [
          'move closures for threads; join to wait',
          'Arc<Mutex<T>> = shared + changeable across threads',
          'If it compiles, there are no data races',
        ],
        mistake: {
          bad: r`let v = vec![1, 2, 3];
let h = std::thread::spawn(|| println!("{:?}", v));`,
          why: 'error[E0373]: closure may outlive v. The thread could run after v is dropped.',
          fix: r`let h = std::thread::spawn(move || println!("{:?}", v));`,
        },
        quiz: {
          q: 'Why use Arc instead of Rc with threads?',
          options: ['Arc is faster', 'Rc counts are not thread-safe', 'Arc allows mutation', 'Rc can’t be cloned'],
          answer: 1,
          why: 'Arc updates its counter atomically, so it is safe to share across threads. Rc is not Send.',
        },
      },
      {
        id: 'async',
        title: 'Async & await',
        tag: 'futures, .await, runtimes',
        official: B + 'ch17-00-async-await.html',
        intro: 'Async lets one thread juggle many waiting tasks, like network calls. An async fn returns a Future, which does nothing until you .await it. You need a runtime such as tokio to drive futures.',
        points: [
          'async fn fetch() -> T actually returns impl Future<Output = T>.',
          '.await pauses this task until the result is ready, letting others run.',
          'Use a runtime: #[tokio::main] async fn main() { … }',
          'join! runs futures at the same time; select! takes whichever finishes first.',
          'Threads are best for heavy CPU work; async is best for lots of waiting.',
        ],
        examples: [
          {
            title: 'Two tasks taking turns (tokio)',
            note: 'Uses the tokio crate, which the official Playground includes. The total time is about 300ms, not 500ms, because both waits overlap.',
            verify: false,
            code: r`use std::time::{Duration, Instant};
use tokio::time::sleep;

async fn brew(name: &str, ms: u64) -> String {
    sleep(Duration::from_millis(ms)).await;
    format!("{name} ready")
}

#[tokio::main]
async fn main() {
    let start = Instant::now();
    let (tea, coffee) = tokio::join!(brew("tea", 300), brew("coffee", 200));
    println!("{tea}, {coffee}");
    println!("took ~{}ms", start.elapsed().as_millis() / 100 * 100);
}`,
            output: r`tea ready, coffee ready
took ~300ms`,
          },
        ],
        remember: [
          'Futures are lazy: nothing happens without .await',
          'async needs a runtime (tokio, smol, …)',
          'Don’t block inside async code; use the async versions of sleep and I/O',
        ],
        mistake: {
          bad: r`async fn hi() { println!("hi"); }
fn main() { hi(); }`,
          why: 'warning: unused future. hi() built a Future but nobody ran it, so nothing prints.',
          fix: r`#[tokio::main]
async fn main() { hi().await; }`,
        },
        quiz: {
          q: 'What does calling an async fn without .await do?',
          options: ['Runs it in the background', 'Runs it right away', 'Creates a Future that does nothing yet', 'Panics'],
          answer: 2,
          why: 'Futures are lazy; they only make progress when awaited or polled by a runtime.',
        },
      },
      {
        id: 'patterns',
        title: 'Patterns everywhere',
        tag: 'destructuring, guards, @ bindings',
        official: B + 'ch19-00-patterns.html',
        intro: 'Patterns describe the shape of data. You use them in match, if let, while let, let, function parameters and for loops to pull values apart in one step.',
        points: [
          'Destructure tuples, structs, enums, arrays and slices.',
          '| means “or”, ..= is a range, _ ignores, .. ignores the rest.',
          'Match guards add a condition: Some(x) if x > 5 =>',
          'name @ pattern binds the value while also testing it.',
          'while let keeps looping as long as the pattern matches.',
        ],
        examples: [
          {
            title: 'A pattern tasting menu',
            code: r`struct Point { x: i32, y: i32 }

fn classify(p: &Point) -> String {
    match p {
        Point { x: 0, y: 0 } => "origin".into(),
        Point { x: 0, y } => format!("on y-axis at {y}"),
        Point { x, y: 0 } => format!("on x-axis at {x}"),
        Point { x, y } if x == y => "on the diagonal".into(),
        _ => "somewhere else".into(),
    }
}

fn main() {
    for p in [Point { x: 0, y: 0 }, Point { x: 0, y: 4 }, Point { x: 3, y: 3 }, Point { x: 1, y: 9 }] {
        println!("{}", classify(&p));
    }

    let msg = 7;
    match msg {
        1 | 2 => println!("tiny"),
        n @ 3..=9 => println!("{n} is single digit"),
        _ => println!("big"),
    }

    let nums = [1, 2, 3, 4, 5];
    if let [first, .., last] = nums {
        println!("first {first}, last {last}");
    }
    match &nums[..] {
        [] => println!("empty"),
        [one] => println!("one: {one}"),
        [a, b, rest @ ..] => println!("{a}, {b} and {} more", rest.len()),
    }

    let mut stack = vec![1, 2, 3];
    let mut popped = vec![];
    while let Some(top) = stack.pop() {
        popped.push(top);
    }
    println!("popped {:?}", popped);

    let ((a, b), Point { x, .. }) = ((1, 2), Point { x: 8, y: 0 });
    println!("a={a} b={b} x={x}");
}`,
            output: r`origin
on y-axis at 4
on the diagonal
somewhere else
7 is single digit
first 1, last 5
1, 2 and 3 more
popped [3, 2, 1]
a=1 b=2 x=8`,
          },
        ],
        remember: [
          'Patterns work in let, match, if let, while let, fn params, for',
          '.. skips the rest, _ skips one, @ binds and tests',
          'Guards (if …) add extra conditions',
        ],
        mistake: {
          bad: r`let Some(x) = some_option;`,
          why: 'error[E0005]: refutable pattern in local binding. None would not match.',
          fix: r`let Some(x) = some_option else { return; };`,
        },
        quiz: {
          q: 'In [a, b, rest @ ..], what is rest?',
          options: ['The last item', 'A slice of the remaining items', 'Always empty', 'The count'],
          answer: 1,
          why: 'rest @ .. binds whatever is left over as a slice.',
        },
      },
      {
        id: 'trait-objects',
        title: 'Trait objects & OOP',
        tag: 'dyn Trait, Box<dyn …>',
        official: B + 'ch18-00-oop.html',
        intro: 'Rust has no inheritance. Instead, to keep different types in one list and call the same method on each, you use trait objects: Box<dyn Trait>. The right method is found at runtime.',
        points: [
          'Vec<Box<dyn Draw>> holds anything that implements Draw.',
          'dyn = dynamic dispatch (looked up at runtime). Generics = static dispatch (decided at compile time).',
          'Use generics when you know the type; use dyn when you need a mixed collection.',
          'Encapsulation comes from pub/private; code reuse comes from traits and default methods.',
        ],
        examples: [
          {
            title: 'A mixed list of shapes',
            code: r`trait Draw {
    fn draw(&self) -> String;
}

struct Button { label: String }
struct Slider { value: u8 }

impl Draw for Button {
    fn draw(&self) -> String { format!("[ {} ]", self.label) }
}
impl Draw for Slider {
    fn draw(&self) -> String {
        let filled = (self.value / 10) as usize;
        format!("|{}{}|", "#".repeat(filled), "-".repeat(10 - filled))
    }
}

struct Screen {
    parts: Vec<Box<dyn Draw>>,
}

impl Screen {
    fn render(&self) {
        for p in &self.parts {
            println!("{}", p.draw());
        }
    }
}

fn main() {
    let screen = Screen {
        parts: vec![
            Box::new(Button { label: "OK".into() }),
            Box::new(Slider { value: 70 }),
            Box::new(Button { label: "Cancel".into() }),
        ],
    };
    screen.render();
}`,
            output: r`[ OK ]
|#######---|
[ Cancel ]`,
          },
        ],
        remember: [
          'Composition + traits instead of inheritance',
          'Box<dyn Trait> for mixed collections',
          'Generics are faster; dyn is more flexible',
        ],
        mistake: {
          bad: r`let items: Vec<dyn Draw> = vec![];`,
          why: 'error[E0277]: size of dyn Draw cannot be known at compile time.',
          fix: r`let items: Vec<Box<dyn Draw>> = vec![];`,
        },
        quiz: {
          q: 'When is the method on a Box<dyn Trait> chosen?',
          options: ['At compile time', 'At runtime', 'At link time', 'Never'],
          answer: 1,
          why: 'Trait objects use a vtable, so the method is picked at runtime.',
        },
      },
      {
        id: 'advanced',
        title: 'Advanced features',
        tag: 'operators, assoc types, macros, unsafe',
        official: B + 'ch20-00-advanced-features.html',
        intro: 'A grab bag of power features you’ll meet in real code: overloading operators, associated types, type aliases, writing your own macros, and the unsafe escape hatch.',
        points: [
          'Implement std::ops::Add to make + work on your type.',
          'Associated types (type Item;) fix one output type per implementation.',
          'type Km = f64; is an alias, just a nickname.',
          'macro_rules! writes code that writes code.',
          'unsafe unlocks raw pointers and FFI. Keep it tiny and wrap it in a safe API.',
        ],
        examples: [
          {
            title: 'Operators, aliases and a macro',
            code: r`use std::ops::{Add, Mul};

#[derive(Debug, Clone, Copy, PartialEq)]
struct V2 { x: f64, y: f64 }

impl Add for V2 {
    type Output = V2;
    fn add(self, o: V2) -> V2 { V2 { x: self.x + o.x, y: self.y + o.y } }
}

impl Mul<f64> for V2 {
    type Output = V2;
    fn mul(self, k: f64) -> V2 { V2 { x: self.x * k, y: self.y * k } }
}

type Meters = f64;

macro_rules! square_all {
    ($($n:expr),*) => { vec![$($n * $n),*] };
}

fn main() {
    let a = V2 { x: 1.0, y: 2.0 };
    let b = V2 { x: 0.5, y: 0.5 };
    println!("{:?}", a + b);
    println!("{:?}", (a + b) * 2.0);

    let run: Meters = 5000.0;
    println!("ran {} km", run / 1000.0);

    println!("{:?}", square_all!(1, 2, 3, 4));

    let n = 42;
    let p = &n as *const i32;        // raw pointer: safe to make
    let back = unsafe { *p };        // unsafe to read
    println!("through raw pointer: {back}");
}`,
            output: r`V2 { x: 1.5, y: 2.5 }
V2 { x: 3.0, y: 5.0 }
ran 5 km
[1, 4, 9, 16]
through raw pointer: 42`,
          },
        ],
        remember: [
          'std::ops traits = operator overloading',
          'macro_rules! for repetition the type system can’t express',
          'unsafe doesn’t turn off the borrow checker; it unlocks 5 extra abilities',
        ],
        mistake: {
          bad: r`let p = &5 as *const i32;
let v = *p;`,
          why: 'error[E0133]: dereference of raw pointer is unsafe and requires an unsafe block.',
          fix: r`let v = unsafe { *p };`,
        },
        quiz: {
          q: 'Which trait makes a + b work for your type?',
          options: ['std::ops::Add', 'std::cmp::Plus', 'Display', 'From'],
          answer: 0,
          why: 'Operators map to traits in std::ops; + calls Add::add.',
        },
      },
      {
        id: 'project',
        title: 'Mini project: word stats CLI',
        tag: 'putting it all together',
        official: B + 'ch12-00-an-io-project.html',
        intro: 'Like the book’s minigrep chapter, this ties everything together: a struct for config, Result for errors, iterators for processing, and a HashMap for counting. In a real project you would read args with std::env::args() and a file with fs::read_to_string.',
        points: [
          'Keep main small: parse config, call run, report errors.',
          'Put logic in functions that return Result so they are testable.',
          'Read arguments with std::env::args().collect::<Vec<String>>().',
          'Print errors with eprintln! and exit with std::process::exit(1).',
        ],
        examples: [
          {
            title: 'Search and count, minigrep-style',
            code: r`use std::collections::HashMap;
use std::error::Error;

struct Config {
    query: String,
    ignore_case: bool,
}

impl Config {
    fn build(args: &[&str]) -> Result<Config, &'static str> {
        let query = args.get(1).ok_or("missing query")?.to_string();
        let ignore_case = args.contains(&"-i");
        Ok(Config { query, ignore_case })
    }
}

fn search<'a>(cfg: &Config, text: &'a str) -> Vec<(usize, &'a str)> {
    let q = if cfg.ignore_case { cfg.query.to_lowercase() } else { cfg.query.clone() };
    text.lines()
        .enumerate()
        .filter(|(_, line)| {
            let l = if cfg.ignore_case { line.to_lowercase() } else { line.to_string() };
            l.contains(&q)
        })
        .map(|(i, line)| (i + 1, line))
        .collect()
}

fn top_words(text: &str, n: usize) -> Vec<(String, usize)> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for w in text.split(|c: char| !c.is_alphabetic()).filter(|w| w.len() > 3) {
        *counts.entry(w.to_lowercase()).or_default() += 1;
    }
    let mut v: Vec<_> = counts.into_iter().collect();
    v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    v.truncate(n);
    v
}

fn run(args: &[&str], text: &str) -> Result<(), Box<dyn Error>> {
    let cfg = Config::build(args)?;
    for (n, line) in search(&cfg, text) {
        println!("{n:>2}: {line}");
    }
    println!("top words: {:?}", top_words(text, 3));
    Ok(())
}

const POEM: &str = "Rust is safe.
Rust is fast and safe.
Trust the compiler, trust the borrow checker.
The crab says: rust on!";

fn main() {
    if let Err(e) = run(&["stats", "rust", "-i"], POEM) {
        eprintln!("error: {e}");
    }
    if let Err(e) = run(&["stats"], POEM) {
        println!("error: {e}");
    }
}`,
            output: r` 1: Rust is safe.
 2: Rust is fast and safe.
 3: Trust the compiler, trust the borrow checker.
 4: The crab says: rust on!
top words: [("rust", 3), ("safe", 2), ("trust", 2)]
error: missing query`,
          },
        ],
        remember: [
          'main: parse → run → handle error',
          'Return Result from logic functions',
          'Iterators + HashMap solve most text problems',
        ],
        mistake: {
          bad: r`let query = &args[1];   // panics if missing`,
          why: 'Indexing panics with “index out of bounds” when the user forgets an argument.',
          fix: r`let query = args.get(1).ok_or("missing query")?;`,
        },
        quiz: {
          q: 'Why does “Trust …” match the search for "rust" with -i?',
          options: ['It contains “rust” inside “Trust”', 'Regex is used', 'It is the first line', 'Bug'],
          answer: 0,
          why: 'contains() looks for the text anywhere in the line, and “trust” contains “rust”.',
        },
      },
    ],
  },
];
