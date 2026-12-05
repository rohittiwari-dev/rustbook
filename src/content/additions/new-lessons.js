// Extra lessons that fill gaps: ch2, Option/Result combinators, common traits,
// Cargo & crates.io (ch14) and the final web server project (ch21).
const r = String.raw;
const T3 = '`'.repeat(3);
const B = 'https://doc.rust-lang.org/book/';

export const newLessons = {
  // inserted after: hello
  'guessing-game': {
    after: 'hello',
    title: 'Guessing game',
    tag: 'input, parse, match, Ordering',
    official: B + 'ch02-00-guessing-game-tutorial.html',
    intro: 'The book’s first real program: the computer picks a secret number and you guess until you get it. It sneaks in a lot of Rust at once: reading input, turning text into numbers, handling bad input, and comparing with match.',
    points: [
      'std::io::stdin().read_line(&mut s) reads a line of typed text into a String.',
      '.trim().parse::<u32>() turns text into a number and returns a Result, because the text might not be a number.',
      'match guess.cmp(&secret) gives Ordering::Less, Greater or Equal.',
      'continue skips to the next loop round; break leaves the loop.',
      'Random numbers come from the rand crate: rand::thread_rng().gen_range(1..=100).',
    ],
    deep: [
      {
        h: 'The real interactive version',
        text: [
          'This version reads from the keyboard and uses the rand crate, so it’s best run on your own machine with cargo run. On the Playground, stdin is empty, so the loop would end straight away.',
        ],
        code: r`use rand::Rng;
use std::cmp::Ordering;
use std::io;

fn main() {
    let secret = rand::thread_rng().gen_range(1..=100);
    loop {
        println!("Your guess:");
        let mut guess = String::new();
        io::stdin().read_line(&mut guess).expect("failed to read line");
        let guess: u32 = match guess.trim().parse() {
            Ok(n) => n,
            Err(_) => continue,
        };
        match guess.cmp(&secret) {
            Ordering::Less => println!("Too small!"),
            Ordering::Greater => println!("Too big!"),
            Ordering::Equal => { println!("You win!"); break; }
        }
    }
}`,
        run: false,
      },
      {
        h: 'Why read_line takes &mut',
        text: [
          'read_line adds the typed text to the end of the String you lend it, so it needs permission to change it: `&mut guess`. It returns a Result because reading can fail (for example if input is closed), and `.expect()` turns a failure into a clear crash message.',
        ],
      },
    ],
    examples: [
      {
        title: 'Guessing game with pretend input',
        note: 'Instead of the keyboard, this list plays the part of the person typing, so you can run it anywhere.',
        code: r`use std::cmp::Ordering;

fn main() {
    let secret = 42; // the real game uses rand::thread_rng().gen_range(1..=100)
    let typed = ["50", "abc", "25", "42", "7"]; // pretend keyboard input

    for (round, input) in typed.iter().enumerate() {
        let guess: u32 = match input.trim().parse() {
            Ok(num) => num,
            Err(_) => {
                println!("round {}: '{input}' is not a number", round + 1);
                continue;
            }
        };
        print!("round {}: {guess} -> ", round + 1);
        match guess.cmp(&secret) {
            Ordering::Less => println!("too small"),
            Ordering::Greater => println!("too big"),
            Ordering::Equal => {
                println!("you win!");
                break;
            }
        }
    }
}`,
        experiments: [
          { label: 'Forget the type on guess', find: 'let guess: u32 = match', replace: 'let guess = match', explain: 'parse can produce many number types. Without : u32, Rust can’t tell which one you want.' },
          { label: 'Compare with a String secret', find: 'let secret = 42;', replace: 'let secret = String::from("42");', explain: 'cmp needs both sides to be the same type: a u32 can’t be compared with a String.' },
        ],
      },
    ],
    remember: [
      'parse() returns a Result — match it or use ?',
      'trim() removes the newline that read_line keeps',
      'match on cmp() for less / greater / equal',
    ],
    mistake: {
      bad: r`let guess: u32 = guess.parse().unwrap();`,
      why: 'Typing “abc” (or a number followed by the Enter key, if you forget trim) crashes the game.',
      fix: r`let guess: u32 = match guess.trim().parse() {
    Ok(n) => n,
    Err(_) => continue,
};`,
    },
    quiz: {
      q: 'Why do we call .trim() before .parse()?',
      options: ['To make it faster', 'To remove the newline from pressing Enter', 'To convert to lowercase', 'It is required by match'],
      answer: 1,
      why: 'read_line keeps the “\\n” at the end, and “42\\n” isn’t a valid number.',
    },
  },

  'option-result': {
    after: 'errors',
    title: 'Option & Result toolkit',
    tag: 'map, and_then, ok_or, ?, combinators',
    official: 'https://doc.rust-lang.org/std/option/enum.Option.html',
    intro: 'Option and Result come with dozens of small helper methods. Learning ten of them removes most of your match boilerplate and makes code read like a pipeline.',
    points: [
      'map changes the value inside Some/Ok and leaves None/Err alone.',
      'and_then chains another step that can also fail (it flattens the result).',
      'unwrap_or, unwrap_or_else, unwrap_or_default give a fallback value.',
      'ok_or turns Option into Result; .ok() turns Result into Option.',
      'map_err changes the error type, which is handy right before ?.',
      '? works on Option too, inside functions that return Option.',
    ],
    deep: [
      {
        h: 'Pick the right method',
        text: [
          'Want a default? `unwrap_or(x)`. Is the default expensive to make? `unwrap_or_else(|| …)`, so it’s only built when needed. Need to transform the value? `map`. The transform can also fail? `and_then`. Need a Result for `?` but have an Option? `ok_or("message")`.',
        ],
      },
      {
        h: 'Collecting Results',
        text: [
          'A neat trick: collecting an iterator of `Result<T, E>` into `Result<Vec<T>, E>` stops at the first error. If everything succeeds, you get the whole list.',
        ],
        code: r`fn main() {
    let good: Result<Vec<i32>, _> = ["1", "2", "3"].iter().map(|s| s.parse::<i32>()).collect();
    let bad: Result<Vec<i32>, _> = ["1", "x", "3"].iter().map(|s| s.parse::<i32>()).collect();
    println!("{:?}", good);
    println!("{}", bad.is_err());
}`,
      },
    ],
    examples: [
      {
        title: 'Combinators in action',
        code: r`#[derive(Debug)]
struct User { name: String, age: Option<u32> }

fn find_user(id: u32) -> Option<User> {
    match id {
        1 => Some(User { name: "Ana".into(), age: Some(31) }),
        2 => Some(User { name: "Bo".into(), age: None }),
        _ => None,
    }
}

fn age_next_year(id: u32) -> Option<u32> {
    let user = find_user(id)?;      // ? on Option: return None early
    let age = user.age?;
    Some(age + 1)
}

fn require_user(id: u32) -> Result<String, String> {
    find_user(id)
        .map(|u| u.name)
        .ok_or(format!("no user with id {id}"))
}

fn main() {
    println!("{:?}", find_user(1).map(|u| u.name.to_uppercase()));
    println!("{:?}", find_user(2).and_then(|u| u.age));
    println!("{}", find_user(9).map(|u| u.name).unwrap_or_else(|| "guest".into()));

    for id in [1, 2, 3] {
        println!("id {id}: next year {:?}", age_next_year(id));
    }
    println!("{:?}", require_user(1));
    println!("{:?}", require_user(7));

    let n: Result<i32, String> = "12".parse::<i32>().map_err(|e| e.to_string());
    println!("{:?} doubled = {:?}", n, n.clone().map(|v| v * 2));
    println!("{:?}", "oops".parse::<i32>().ok());
}`,
        experiments: [
          { label: 'Use map instead of and_then', find: 'find_user(2).and_then(|u| u.age)', replace: 'find_user(2).map(|u| u.age)', explain: 'map gives Option<Option<u32>>: an Option inside an Option. and_then flattens it.' },
          { label: 'Use ? on Option inside a Result fn', find: '    find_user(id)\n        .map(|u| u.name)\n        .ok_or(format!("no user with id {id}"))', replace: '    let u = find_user(id)?;\n    Ok(u.name)', explain: '? on an Option needs the function to return Option. Convert first with ok_or.' },
        ],
      },
    ],
    remember: [
      'map = change inside; and_then = chain a step that can fail',
      'ok_or: Option → Result; ok(): Result → Option',
      'unwrap_or_else(|| …) for expensive defaults',
    ],
    mistake: {
      bad: r`let len = name.map(|n| n.len()).unwrap();`,
      why: 'unwrap panics when name is None. In real code, a missing value is usually normal.',
      fix: r`let len = name.map(|n| n.len()).unwrap_or(0);`,
    },
    quiz: {
      q: 'Some(3).and_then(|x| if x > 5 { Some(x) } else { None }) gives…',
      options: ['Some(3)', 'None', 'Some(None)', 'Panic'],
      answer: 1,
      why: 'and_then runs the closure, which returns None because 3 is not greater than 5.',
    },
  },

  'common-traits': {
    after: 'traits',
    title: 'The traits you meet everywhere',
    tag: 'Clone, Copy, Eq, Ord, Hash, Default, From',
    official: 'https://doc.rust-lang.org/book/appendix-03-derivable-traits.html',
    intro: 'A handful of standard traits show up in almost every Rust program. Knowing what each one unlocks tells you which derive to add when the compiler complains.',
    points: [
      'Debug: {:?} printing. Display: {} printing (write it by hand).',
      'Clone: .clone() deep copy. Copy: implicit copy for small stack-only types.',
      'PartialEq / Eq: == and !=. PartialOrd / Ord: <, >, sort().',
      'Hash: needed to be a HashMap key or HashSet item (together with Eq).',
      'Default: a sensible empty value, Type::default().',
      'From / Into: conversions. Implement From and you get Into for free.',
    ],
    deep: [
      {
        h: 'Why Partial?',
        text: [
          'Floats have NaN, which isn’t equal to itself, so f64 can only be `PartialEq` and `PartialOrd`. Types where every value compares cleanly can also be `Eq` and `Ord`. That’s why `vec_of_f64.sort()` doesn’t compile; use `sort_by(|a, b| a.total_cmp(b))` instead.',
        ],
        code: r`fn main() {
    let mut v: Vec<f64> = vec![2.5, -1.0, 9.75];
    v.sort_by(|a, b| a.total_cmp(b));
    println!("{:?}", v);
    println!("NaN == NaN? {}", f64::NAN == f64::NAN);
}`,
      },
      {
        h: 'AsRef, Deref and friends',
        text: [
          '`AsRef<str>` lets a function accept String, &str and more: `fn f(s: impl AsRef<str>)`. `Deref` makes smart pointers act like what they point to. `Iterator` and `IntoIterator` make for loops work. `Drop` runs clean-up code. You’ll recognise them in docs now.',
        ],
      },
    ],
    examples: [
      {
        title: 'Derive, compare, sort, hash, convert',
        code: r`use std::collections::HashSet;

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
struct Version {
    major: u32,
    minor: u32,
}

impl From<(u32, u32)> for Version {
    fn from((major, minor): (u32, u32)) -> Self {
        Version { major, minor }
    }
}

fn main() {
    let mut list = vec![
        Version::from((1, 2)),
        (0, 9).into(),            // Into comes free with From
        Version { major: 1, minor: 0 },
        Version::default(),
    ];
    list.sort();                  // Ord compares fields in order
    println!("{:?}", list);

    let newest = list.iter().max().unwrap();
    println!("newest: {}.{}", newest.major, newest.minor);

    let unique: HashSet<Version> = list.iter().cloned().chain([Version::default()]).collect();
    println!("unique count: {}", unique.len());

    println!("1.2 > 1.0? {}", Version::from((1, 2)) > Version::from((1, 0)));
    let s: String = "abc".into();
    let n: i64 = 7_i32.into();
    println!("{s} {n}");
}`,
        experiments: [
          { label: 'Remove Hash from derive', find: 'Ord, Hash, Default', replace: 'Ord, Default', explain: 'HashSet needs Hash. The error appears at the collect() call.' },
          { label: 'Swap field order', find: '    major: u32,\n    minor: u32,', replace: '    minor: u32,\n    major: u32,', explain: 'Derived Ord compares fields top to bottom, so the sort order changes.' },
        ],
      },
    ],
    remember: [
      'Compiler says “doesn’t implement X”? Try #[derive(X)]',
      'HashMap keys need Eq + Hash',
      'Implement From, get Into for free',
    ],
    mistake: {
      bad: r`let mut v = vec![1.5, 0.2];
v.sort();`,
      why: 'error[E0277]: f64 is not Ord, because NaN can’t be ordered.',
      fix: r`v.sort_by(|a, b| a.total_cmp(b));`,
    },
    quiz: {
      q: 'Which pair must a type implement to be a HashMap key?',
      options: ['Clone + Debug', 'Eq + Hash', 'Ord + Default', 'Copy + Display'],
      answer: 1,
      why: 'HashMap hashes keys to find a bucket, then uses == to confirm the match.',
    },
  },

  'cargo-crates': {
    after: 'testing',
    title: 'Cargo & crates.io',
    tag: 'profiles, docs, workspaces, publishing',
    official: B + 'ch14-00-more-about-cargo.html',
    intro: 'Cargo does much more than build. It manages dependencies, runs tests and benchmarks, builds documentation, splits big projects into workspaces, and publishes your library to crates.io.',
    points: [
      'cargo add serde adds a dependency for you. cargo update refreshes Cargo.lock.',
      'cargo doc --open builds HTML docs for your code and all dependencies.',
      'cargo fmt formats code; cargo clippy gives smart lint suggestions.',
      '[profile.release] in Cargo.toml tunes optimisation (opt-level, lto…).',
      'A workspace shares one Cargo.lock and target/ folder across several crates.',
      'cargo install ripgrep installs Rust command-line tools from crates.io.',
    ],
    deep: [
      {
        h: 'A typical Cargo.toml',
        text: ['Version numbers follow SemVer: "1.0" means “any 1.x.y that’s compatible”. Cargo.lock records the exact versions used, so builds are repeatable.'],
        lang: 'toml',
        code: r`[package]
name = "weather"
version = "0.3.1"
edition = "2021"
description = "Tiny weather CLI"
license = "MIT OR Apache-2.0"

[dependencies]
serde = { version = "1", features = ["derive"] }
reqwest = "0.12"

[dev-dependencies]   # only for tests and examples
pretty_assertions = "1"

[profile.release]
opt-level = 3
lto = true`,
      },
      {
        h: 'Workspaces',
        text: ['When a project grows, split it into several crates in one workspace. They build together and share dependencies.'],
        lang: 'toml',
        code: r`# Cargo.toml at the top level
[workspace]
members = ["app", "core", "cli"]
resolver = "2"`,
      },
      {
        h: 'Doc comments that are tested',
        text: ['`//!` documents the module or crate it sits in, `///` documents the next item. Code blocks inside run with cargo test, so examples stay correct.'],
      },
    ],
    examples: [
      {
        title: 'Documented library code',
        note: 'On the Playground choose “Test” to run the unit test. Run normally to see main.',
        code: r`//! # mathkit
//! Small helpers for everyday math.

/// Returns the average of the numbers, or None for an empty slice.
///
/// # Examples
/// ${T3}
/// assert_eq!(mathkit::average(&[2.0, 4.0]), Some(3.0));
/// ${T3}
pub fn average(nums: &[f64]) -> Option<f64> {
    if nums.is_empty() {
        return None;
    }
    Some(nums.iter().sum::<f64>() / nums.len() as f64)
}

fn main() {
    println!("{:?}", average(&[1.0, 2.0, 6.0]));
    println!("{:?}", average(&[]));
}

#[cfg(test)]
mod tests {
    #[test]
    fn empty_is_none() {
        assert_eq!(super::average(&[]), None);
    }
}`,
        experiments: [
          { label: 'Return f64 instead of Option', find: 'pub fn average(nums: &[f64]) -> Option<f64> {\n    if nums.is_empty() {\n        return None;\n    }\n    Some(nums.iter().sum::<f64>() / nums.len() as f64)', replace: 'pub fn average(nums: &[f64]) -> f64 {\n    nums.iter().sum::<f64>() / nums.len() as f64', explain: 'Now an empty slice gives 0.0 / 0.0 = NaN, and the callers no longer match. Option made the empty case explicit.' },
        ],
      },
    ],
    remember: [
      'cargo add / fmt / clippy / doc --open',
      'Cargo.lock = exact versions; commit it for apps',
      'Workspaces for multi-crate projects',
    ],
    mistake: {
      bad: r`[dependencies]
serde = "*"`,
      why: 'A * version accepts any future version, including ones that break your code. crates.io won’t even publish crates with * dependencies.',
      fix: r`[dependencies]
serde = "1"`,
    },
    quiz: {
      q: 'What does cargo clippy do?',
      options: ['Formats code', 'Suggests more idiomatic, correct code', 'Publishes crates', 'Removes unused deps'],
      answer: 1,
      why: 'Clippy is a linter with hundreds of checks for common mistakes and style improvements.',
    },
  },

  'web-server': {
    after: 'project',
    title: 'Final project: a web server',
    tag: 'TcpListener, threads, thread pool',
    official: B + 'ch21-00-final-project-a-web-server.html',
    intro: 'The book ends by building a small multi-threaded web server from scratch with only std. It listens for connections, reads the HTTP request, sends back a response, and uses a thread pool so slow requests don’t block fast ones.',
    points: [
      'TcpListener::bind("127.0.0.1:7878") waits for connections.',
      'Each TcpStream is one browser connection: read the request, write a response.',
      'An HTTP response is text: status line, headers, blank line, body.',
      'Spawning a thread per request can overload the machine; a fixed pool of workers is safer.',
      'The pool sends jobs (Box<dyn FnOnce() + Send>) through a channel shared by workers with Arc<Mutex<Receiver>>.',
    ],
    deep: [
      {
        h: 'The single-threaded server',
        text: ['Run this on your machine (the Playground has no network) and open http://127.0.0.1:7878 in a browser.'],
        code: r`use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};

fn main() {
    let listener = TcpListener::bind("127.0.0.1:7878").unwrap();
    for stream in listener.incoming() {
        handle(stream.unwrap());
    }
}

fn handle(mut stream: TcpStream) {
    let request_line = BufReader::new(&stream).lines().next().unwrap().unwrap();
    let (status, body) = if request_line == "GET / HTTP/1.1" {
        ("HTTP/1.1 200 OK", "<h1>Hello from Rust!</h1>")
    } else {
        ("HTTP/1.1 404 NOT FOUND", "<h1>Not found</h1>")
    };
    let response = format!("{status}\r\nContent-Length: {}\r\n\r\n{body}", body.len());
    stream.write_all(response.as_bytes()).unwrap();
}`,
        run: false,
      },
      {
        h: 'Graceful shutdown',
        text: [
          'The book finishes by implementing `Drop` for the pool: it closes the channel, so each worker’s `recv()` returns an error and the loop ends, then it `join`s every worker thread. This is the same pattern real servers use to finish in-flight requests before exiting.',
        ],
      },
    ],
    examples: [
      {
        title: 'The thread pool, runnable without a network',
        note: 'Same ThreadPool design as the book, but the “requests” are just numbers so you can run it in the Playground. Output order between workers varies, so we collect and sort the results.',
        code: r`use std::sync::{mpsc, Arc, Mutex};
use std::thread;

type Job = Box<dyn FnOnce() + Send + 'static>;

struct ThreadPool {
    workers: Vec<thread::JoinHandle<()>>,
    sender: Option<mpsc::Sender<Job>>,
}

impl ThreadPool {
    fn new(size: usize) -> ThreadPool {
        assert!(size > 0);
        let (sender, receiver) = mpsc::channel::<Job>();
        let receiver = Arc::new(Mutex::new(receiver));
        let workers = (0..size)
            .map(|_| {
                let rx = Arc::clone(&receiver);
                thread::spawn(move || loop {
                    let msg = rx.lock().unwrap().recv();
                    match msg {
                        Ok(job) => job(),
                        Err(_) => break, // channel closed: shut down
                    }
                })
            })
            .collect();
        ThreadPool { workers, sender: Some(sender) }
    }

    fn execute<F: FnOnce() + Send + 'static>(&self, f: F) {
        self.sender.as_ref().unwrap().send(Box::new(f)).unwrap();
    }
}

impl Drop for ThreadPool {
    fn drop(&mut self) {
        drop(self.sender.take()); // close the channel
        for w in self.workers.drain(..) {
            w.join().unwrap();
        }
        println!("pool shut down cleanly");
    }
}

fn main() {
    let results = Arc::new(Mutex::new(Vec::new()));
    {
        let pool = ThreadPool::new(3);
        for request in 1..=6 {
            let results = Arc::clone(&results);
            pool.execute(move || {
                let response = format!("request {request} -> 200 OK");
                results.lock().unwrap().push(response);
            });
        }
    } // pool dropped here: waits for all jobs
    let mut done = results.lock().unwrap().clone();
    done.sort();
    for line in done {
        println!("{line}");
    }
}`,
        experiments: [
          { label: 'Leave out + Send on Job', find: "type Job = Box<dyn FnOnce() + Send + 'static>;", replace: "type Job = Box<dyn FnOnce() + 'static>;", explain: 'Jobs travel to other threads, so they must be Send. The compiler catches it.' },
          { label: 'Create a pool of size 0', find: 'ThreadPool::new(3)', replace: 'ThreadPool::new(0)', explain: 'The assert! at the top of new() panics, which is the book’s chosen way to reject a nonsense size.' },
        ],
      },
    ],
    remember: [
      'TcpListener::bind → incoming() → handle each stream',
      'Thread pool = fixed workers + a shared job channel',
      'Implement Drop for graceful shutdown',
    ],
    mistake: {
      bad: r`for stream in listener.incoming() {
    thread::spawn(|| handle(stream.unwrap()));
}`,
      why: 'Unbounded threads: a flood of requests creates a flood of threads. Also missing move.',
      fix: r`let pool = ThreadPool::new(4);
for stream in listener.incoming() {
    let stream = stream.unwrap();
    pool.execute(move || handle(stream));
}`,
    },
    quiz: {
      q: 'How do the pool’s workers know to stop?',
      options: ['A global flag', 'The channel closes, so recv() returns Err', 'They time out', 'They are killed'],
      answer: 1,
      why: 'Dropping the sender closes the channel; each worker’s recv() fails and the loop breaks.',
    },
  },
};
