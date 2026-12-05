// More lessons, advanced: interior mutability, the concurrency toolkit,
// async under the hood and macros. Same shape as new-lessons.js.
const r = String.raw;
const B = 'https://doc.rust-lang.org/book/';

export const moreLessons3 = {
  'interior-mutability': {
    after: 'smart-pointers',
    title: 'Interior mutability',
    tag: 'Cell, RefCell, OnceCell, LazyLock, Rc<RefCell<T>>',
    official: B + 'ch15-05-interior-mutability.html',
    intro: 'Normally, changing a value needs &mut, checked at compile time. Sometimes that’s too strict: a cache inside a &self method, a counter shared by several owners, a value filled in on first use. Interior mutability types move the check to runtime (or make it unnecessary) so you can change data behind a shared reference, safely.',
    points: [
      'Cell<T>: get() and set() a value through &self. No references are handed out, so there’s nothing to check. Best for small Copy values.',
      'RefCell<T>: borrow() and borrow_mut() hand out guarded references. The borrow rules are checked at runtime and break with a panic.',
      'try_borrow_mut() returns a Result instead of panicking.',
      'Rc<RefCell<T>> = several owners who can all change the value (single thread).',
      'OnceCell / OnceLock / LazyLock: a value that is set exactly once, on first use.',
      'Cell and RefCell are not Sync. Across threads use Mutex, RwLock or atomics instead.',
    ],
    deep: [
      {
        h: 'Why interior mutability exists',
        text: [
          'Some methods are logically read-only but need to change hidden bookkeeping: a memo cache, a statistics counter, a lazily built index. Forcing `&mut self` on them would ripple through your whole API. Interior mutability lets the outside stay `&self` while a well-defined piece of the inside changes.',
          'Under every one of these types sits `UnsafeCell<T>`, the only legal way in Rust to mutate through a shared reference. `Cell`, `RefCell`, `Mutex` and atomics are safe wrappers that add the rules back.',
        ],
        lang: 'text',
        code: r`Type            Checks          Threads?   Hands out refs?   Typical use
--------------------------------------------------------------------------
Cell<T>         none needed     no         no (copy in/out)  counters, flags
RefCell<T>      runtime, panic  no         yes (Ref/RefMut)  caches, graphs
OnceCell<T>     set once        no         yes (&T)          lazy fields
Mutex<T>        runtime, block  yes        yes (guard)       shared state
RwLock<T>       runtime, block  yes        yes (guards)      read-heavy state
AtomicU64 etc.  hardware        yes        no                counters, flags
OnceLock/LazyLock  set once     yes        yes (&T)          globals, config`,
      },
      {
        h: 'Cell: the zero-cost option',
        text: [
          '`Cell<T>` never gives out a reference to its contents. You copy a value out with `get()` (needs `T: Copy`), put one in with `set()`, or swap with `replace()` and `take()`. Because nobody can hold a reference into it, there is nothing to track, and it compiles down to a plain memory write.',
        ],
        code: r`use std::cell::Cell;

struct Page {
    title: String,
    views: Cell<u32>,
}

impl Page {
    fn show(&self) -> &str {           // &self, yet views changes
        self.views.set(self.views.get() + 1);
        &self.title
    }
}

fn main() {
    let page = Page { title: "Home".into(), views: Cell::new(0) };
    for _ in 0..3 {
        page.show();
    }
    println!("{} viewed {} times", page.title, page.views.get());
    let old = page.views.replace(100);
    println!("old {old}, new {}", page.views.get());
}`,
      },
      {
        h: 'OnceCell and LazyLock: initialise exactly once',
        text: [
          '`OnceCell<T>` starts empty and can be filled once; `get_or_init` fills it the first time and returns the stored value afterwards. `LazyLock` does the same for globals and is thread-safe: the closure runs the first time anyone touches the value. This replaces the old `lazy_static!` and `once_cell` crates.',
        ],
        code: r`use std::cell::OnceCell;
use std::collections::HashMap;
use std::sync::LazyLock;

static UNITS: LazyLock<HashMap<&str, f64>> = LazyLock::new(|| {
    println!("(building unit table once)");
    HashMap::from([("km", 1000.0), ("m", 1.0), ("cm", 0.01)])
});

struct Report {
    rows: Vec<i32>,
    summary: OnceCell<String>,
}

impl Report {
    fn summary(&self) -> &str {
        self.summary.get_or_init(|| {
            println!("(computing summary)");
            format!("{} rows, total {}", self.rows.len(), self.rows.iter().sum::<i32>())
        })
    }
}

fn main() {
    println!("2.5 km = {} m", 2.5 * UNITS["km"]);
    println!("40 cm = {} m", 40.0 * UNITS["cm"]);
    let r = Report { rows: vec![3, 4, 5], summary: OnceCell::new() };
    println!("{}", r.summary());
    println!("{}", r.summary());
}`,
      },
    ],
    examples: [
      {
        title: 'Shared, changeable state with Rc<RefCell>',
        note: 'Two tellers own the same account through Rc, and each can change it through RefCell. Borrows are checked while the program runs: many borrow() at once is fine, borrow_mut() must be alone.',
        code: r`use std::cell::RefCell;
use std::rc::Rc;

#[derive(Debug)]
struct Account {
    owner: String,
    balance: i64,
    log: Vec<String>,
}

struct Teller {
    name: &'static str,
    account: Rc<RefCell<Account>>,
}

impl Teller {
    fn deposit(&self, amount: i64) {
        let mut acc = self.account.borrow_mut();
        acc.balance += amount;
        let line = format!("{} deposited {amount}", self.name);
        acc.log.push(line);
    }
}

fn main() {
    let shared = Rc::new(RefCell::new(Account { owner: "Ana".into(), balance: 0, log: vec![] }));
    let morning = Teller { name: "morning", account: Rc::clone(&shared) };
    let evening = Teller { name: "evening", account: Rc::clone(&shared) };
    morning.deposit(100);
    evening.deposit(50);
    {
        let acc = shared.borrow();
        println!("{} has {} ({} owners)", acc.owner, acc.balance, Rc::strong_count(&shared));
        for l in &acc.log {
            println!("  {l}");
        }
    }
    let r1 = shared.borrow();
    let r2 = shared.borrow(); // many readers are fine
    println!("readers agree: {}", r1.balance == r2.balance);
    drop((r1, r2));
    println!("can write now? {}", shared.try_borrow_mut().is_ok());
}`,
        experiments: [
          { label: 'Write while readers are alive', find: 'drop((r1, r2));', replace: 'shared.borrow_mut().balance = 0;', explain: 'r1 and r2 are still borrowing, so borrow_mut() breaks the “one writer OR many readers” rule. The compiler can’t see it; RefCell catches it at runtime and panics with “already borrowed”.' },
          { label: 'Send it to another thread', find: 'println!("can write now? {}", shared.try_borrow_mut().is_ok());', replace: 'std::thread::spawn(move || println!("{}", shared.borrow().balance));', explain: 'Rc’s counter and RefCell’s borrow flag are not thread-safe, so they are not Send. For threads use Arc<Mutex<T>>.' },
        ],
      },
      {
        title: 'A memo cache behind &self',
        note: 'fib is not mut, yet it fills a cache and counts calls. RefCell guards the HashMap, Cell holds the counter. Without the cache this would take billions of calls.',
        code: r`use std::cell::{Cell, RefCell};
use std::collections::HashMap;

struct Fib {
    cache: RefCell<HashMap<u64, u64>>,
    calls: Cell<u32>,
}

impl Fib {
    fn new() -> Self {
        Fib { cache: RefCell::new(HashMap::new()), calls: Cell::new(0) }
    }

    fn get(&self, n: u64) -> u64 {
        self.calls.set(self.calls.get() + 1);
        if n < 2 {
            return n;
        }
        if let Some(&v) = self.cache.borrow().get(&n) {
            return v;
        }
        let v = self.get(n - 1) + self.get(n - 2);
        self.cache.borrow_mut().insert(n, v);
        v
    }
}

fn main() {
    let fib = Fib::new(); // not mut!
    println!("fib(50) = {}", fib.get(50));
    println!("calls so far: {}", fib.calls.get());
    println!("fib(51) = {}", fib.get(51));
    println!("calls so far: {}", fib.calls.get());
    println!("cached values: {}", fib.cache.borrow().len());
}`,
        experiments: [
          { label: 'Keep the read borrow during the write', find: '        if let Some(&v) = self.cache.borrow().get(&n) {', replace: '        let cache = self.cache.borrow();\n        if let Some(&v) = cache.get(&n) {', explain: 'Now the read guard lives until the end of the function, so the later borrow_mut() (in a deeper recursive call) panics with “already borrowed”. Keep RefCell borrows as short as possible.' },
          { label: 'Use Cell for the HashMap', find: 'cache: RefCell<HashMap<u64, u64>>,', replace: 'cache: Cell<HashMap<u64, u64>>,', explain: 'Cell never hands out references, so there is no borrow() method, and get() would need HashMap to be Copy. Use RefCell when you need to look inside.' },
        ],
      },
    ],
    remember: [
      'Cell: copy in/out, zero cost. RefCell: borrow at runtime.',
      'RefCell breaks with a panic, not a compile error',
      'Rc<RefCell<T>> single-thread; Arc<Mutex<T>> multi-thread',
      'OnceCell / LazyLock for lazy, set-once values',
    ],
    mistake: {
      bad: r`let data = RefCell::new(vec![1, 2]);
let first = data.borrow();
data.borrow_mut().push(3);   // first is still alive`,
      why: 'It compiles, then panics at runtime: “already borrowed: BorrowMutError”. The read guard first is still in scope.',
      fix: r`let len = data.borrow().len();   // guard dropped at ;
data.borrow_mut().push(3);`,
    },
    quiz: {
      q: 'What happens if you call borrow_mut() on a RefCell while a borrow() is still alive?',
      options: ['Compile error', 'It waits until the borrow ends', 'It panics at runtime', 'It silently returns a copy'],
      answer: 2,
      why: 'RefCell enforces the borrow rules at runtime and panics on a violation. Use try_borrow_mut() to get a Result instead.',
    },
  },

  'sync-deep': {
    after: 'concurrency',
    title: 'Concurrency toolkit',
    tag: 'scoped threads, RwLock, atomics, bounded channels',
    official: 'https://doc.rust-lang.org/std/sync/index.html',
    intro: 'Threads, channels and Arc<Mutex> get you started. Real programs reach for a few more tools: scoped threads that can borrow local data, read-write locks for read-heavy state, atomics for lock-free counters, and bounded channels that slow producers down. All of them keep Rust’s promise: no data races, checked at compile time.',
    points: [
      'thread::scope(|s| { s.spawn(…) }) lets threads borrow locals; all are joined before scope returns.',
      'RwLock<T>: many readers at once, or one writer. Good when reads vastly outnumber writes.',
      'Atomics (AtomicUsize, AtomicBool…) change a number without a lock. Start with Ordering::SeqCst; Relaxed is fine for plain counters.',
      'mpsc::sync_channel(n) has a buffer of n: senders wait when it’s full (backpressure).',
      'Clone a Sender to have many producers feed one consumer.',
      'If a thread panics while holding a Mutex, the mutex becomes “poisoned” and lock() returns Err.',
      'For data-parallel loops, the rayon crate turns .iter() into .par_iter().',
    ],
    deep: [
      {
        h: 'Scoped threads borrow without Arc',
        text: [
          '`thread::spawn` requires `\'static` data because the thread might outlive the caller. `thread::scope` removes that worry: every thread spawned inside the scope is joined before `scope` returns, so threads may borrow local variables, even mutably, as long as the normal borrow rules hold.',
        ],
        code: r`use std::thread;

fn main() {
    let numbers: Vec<u64> = (1..=1_000).collect();
    let mut results = [0u64; 4];

    thread::scope(|s| {
        for (chunk, slot) in numbers.chunks(250).zip(results.iter_mut()) {
            s.spawn(move || {
                *slot = chunk.iter().sum();   // borrows numbers and results
            });
        }
    }); // all threads joined here

    println!("partial sums: {:?}", results);
    println!("total: {}", results.iter().sum::<u64>());
}`,
      },
      {
        h: 'Atomics and memory ordering in plain words',
        text: [
          'An atomic is a number that the CPU updates in one indivisible step, so several threads can bump it without a lock. The `Ordering` argument controls what *other* memory the threads are guaranteed to see. `Relaxed` only promises the atomic itself is consistent: perfect for statistics counters. `Release` on a store paired with `Acquire` on a load publishes everything written before the store. `SeqCst` is the strictest and simplest to reason about.',
        ],
        code: r`use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

fn main() {
    let processed = Arc::new(AtomicUsize::new(0));
    let stop = Arc::new(AtomicBool::new(false));

    let workers: Vec<_> = (0..3).map(|_| {
        let processed = Arc::clone(&processed);
        let stop = Arc::clone(&stop);
        thread::spawn(move || {
            let mut mine = 0;
            while !stop.load(Ordering::Acquire) && mine < 100 {
                processed.fetch_add(1, Ordering::Relaxed);
                mine += 1;
            }
            mine
        })
    }).collect();

    thread::sleep(Duration::from_millis(20));
    stop.store(true, Ordering::Release);
    let per_thread: usize = workers.into_iter().map(|h| h.join().unwrap()).sum();
    let total = processed.load(Ordering::SeqCst);
    println!("threads report {per_thread} items; the atomic agrees: {}", per_thread == total);
}`,
      },
      {
        h: 'Bounded channels and backpressure',
        text: [
          'A plain `mpsc::channel()` has an unlimited buffer, so a fast producer can fill memory if the consumer is slow. `sync_channel(n)` holds at most n messages; `send` blocks when it is full. That automatically slows the producer down to the consumer’s pace. With `sync_channel(0)` every send waits for a matching receive, a “rendezvous”.',
        ],
        code: r`use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::sync_channel::<u32>(2);
    let producers: Vec<_> = (0..2).map(|id| {
        let tx = tx.clone();
        thread::spawn(move || {
            for n in 0..3 {
                tx.send(id * 100 + n).unwrap(); // blocks while the buffer is full
            }
        })
    }).collect();
    drop(tx); // close our copy so the loop below can end

    let mut got: Vec<u32> = rx.iter().collect();
    for p in producers { p.join().unwrap(); }
    got.sort();
    println!("{:?}", got);
}`,
      },
      {
        h: 'rayon: parallel iterators',
        text: [
          'For “do the same thing to every item” work, rayon is the easiest speed-up in the ecosystem. Change `iter()` to `par_iter()` and rayon splits the work across a thread pool with work stealing. It only compiles if your closure is safe to run in parallel, so you can’t introduce a data race by accident.',
        ],
        run: false,
        code: r`use rayon::prelude::*;   // cargo add rayon

fn main() {
    let files: Vec<String> = (0..10_000).map(|i| format!("file{i}.txt")).collect();
    let total: usize = files.par_iter().map(|f| f.len()).sum();
    let mut nums: Vec<u64> = (0..1_000_000).rev().collect();
    nums.par_sort_unstable();
    println!("{total} {}", nums[0]);
}`,
      },
    ],
    examples: [
      {
        title: 'Parallel word count with scoped threads',
        note: 'Each thread counts two lines, borrowing them straight from the lines vector. No Arc, no cloning: the scope guarantees the threads finish before lines could be dropped.',
        code: r`use std::collections::HashMap;
use std::thread;

fn count_words(text: &str) -> HashMap<&str, usize> {
    let mut m = HashMap::new();
    for w in text.split_whitespace() {
        *m.entry(w).or_insert(0) += 1;
    }
    m
}

fn merge<'a>(into: &mut HashMap<&'a str, usize>, from: HashMap<&'a str, usize>) {
    for (k, v) in from {
        *into.entry(k).or_insert(0) += v;
    }
}

fn main() {
    let lines = vec!["the cat sat", "the dog ran", "a cat and a dog", "the end"];
    let mut total: HashMap<&str, usize> = HashMap::new();

    thread::scope(|s| {
        let handles: Vec<_> = lines
            .chunks(2)
            .map(|chunk| {
                s.spawn(move || {
                    let mut local = HashMap::new();
                    for line in chunk {
                        merge(&mut local, count_words(line));
                    }
                    local
                })
            })
            .collect();
        for h in handles {
            merge(&mut total, h.join().unwrap());
        }
    });

    let mut pairs: Vec<_> = total.into_iter().collect();
    pairs.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    println!("top 4: {:?}", &pairs[..4]);
    println!("lines still usable: {}", lines.len());
}`,
        experiments: [
          { label: 'Use thread::spawn instead of s.spawn', find: 's.spawn(move || {', replace: 'thread::spawn(move || {', explain: 'A normal spawned thread might outlive main’s locals, so it can’t borrow chunks of lines. Only scoped threads may borrow.' },
          { label: 'Forget move on the inner closure', find: 's.spawn(move || {', replace: 's.spawn(|| {', explain: 'chunk is a local of the outer map closure, which ends before the thread does. move copies the chunk reference into the thread instead of borrowing the local.' },
        ],
      },
      {
        title: 'Readers, a writer and an atomic counter',
        note: 'Four threads read the config through an RwLock while the main thread takes the write lock once. The read counter is an atomic, so no lock is needed to count.',
        code: r`use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, RwLock};
use std::thread;

fn main() {
    let config = Arc::new(RwLock::new(String::from("v1")));
    let reads = Arc::new(AtomicUsize::new(0));

    let mut handles = Vec::new();
    for _ in 0..4 {
        let config = Arc::clone(&config);
        let reads = Arc::clone(&reads);
        handles.push(thread::spawn(move || {
            for _ in 0..1000 {
                let c = config.read().unwrap();
                assert!(c.starts_with('v'));
                reads.fetch_add(1, Ordering::Relaxed);
            }
        }));
    }

    {
        let mut c = config.write().unwrap();
        c.push_str("-patched");
    }

    for h in handles {
        h.join().unwrap();
    }
    println!("config = {}", config.read().unwrap());
    println!("reads = {}", reads.load(Ordering::Relaxed));
}`,
        experiments: [
          { label: 'Share the counter without cloning the Arc', find: '        let reads = Arc::clone(&reads);\n', replace: '', explain: 'The first thread’s move closure takes the only Arc, so the second loop round has nothing left to move (E0382). Each thread needs its own Arc clone.' },
          { label: 'Write through a read guard', find: "assert!(c.starts_with('v'));", replace: "c.push('!');", explain: 'A read guard only gives shared access (&String). Changing the value needs config.write(), which waits until no readers remain.' },
        ],
      },
    ],
    remember: [
      'thread::scope = threads that may borrow locals',
      'RwLock for read-heavy, Mutex for everything else',
      'Atomic counters: fetch_add with Relaxed',
      'sync_channel(n) gives backpressure',
    ],
    mistake: {
      bad: r`let data = vec![1, 2, 3];
let h = std::thread::spawn(|| println!("{:?}", data));
h.join().unwrap();`,
      why: 'error[E0373]: closure may outlive the current function, but it borrows data. spawn needs \'static data.',
      fix: r`let data = vec![1, 2, 3];
std::thread::scope(|s| {
    s.spawn(|| println!("{:?}", data));
});`,
    },
    quiz: {
      q: 'Why can threads inside thread::scope borrow local variables?',
      options: ['They run on the same CPU core', 'scope joins them all before returning, so the locals outlive the threads', 'They copy everything automatically', 'Borrowing is unchecked inside scope'],
      answer: 1,
      why: 'The scope guarantees every spawned thread has finished when scope returns, so references to locals can never dangle.',
    },
  },

  'async-deep': {
    after: 'async',
    title: 'Async under the hood',
    tag: 'Future, poll, Waker, Pin, executors',
    official: 'https://rust-lang.github.io/async-book/',
    intro: 'async/await feels like magic until you see the three small pieces behind it: the Future trait with its poll method, a Waker that says “poll me again”, and an executor that loops over futures. This lesson builds a working executor with nothing but std, so you can see exactly what tokio does for you.',
    points: [
      'A Future has one method: poll(self: Pin<&mut Self>, cx: &mut Context) -> Poll<Output>.',
      'poll returns Poll::Ready(value) when done, or Poll::Pending after arranging to be woken.',
      'The Waker inside Context is how a future says “something changed, poll me again”.',
      'An executor (tokio, smol, or our 20-line block_on) polls futures and sleeps between wake-ups.',
      'async fn compiles to a state machine: one state per .await point.',
      'Pin promises a value won’t move in memory, which self-referential state machines need.',
      'Dropping a future cancels it: nothing after its current .await will ever run.',
    ],
    deep: [
      {
        h: 'What async fn turns into',
        text: [
          'The compiler rewrites an `async fn` into an enum with one variant per `.await`, each holding the local variables alive at that point. Its `poll` resumes from the stored state, runs until the next `.await` that isn’t ready, saves its state and returns `Pending`. No threads, no stack per task, just a struct that knows where it left off. That’s why you can have a million async tasks but not a million threads.',
        ],
        lang: 'text',
        code: r`async fn greet(id: u32) -> String {          enum GreetFuture {
    let name = load_name(id).await;              Start { id: u32 },
    let mood = load_mood(id).await;              WaitName { fut: LoadName },
    format!("{name} is {mood}")                  WaitMood { name: String, fut: LoadMood },
}                                                Done,
                                             }
// poll(): match the current state, poll the inner future,
// on Ready move to the next state, on Pending return Pending.`,
      },
      {
        h: 'Pin in plain words',
        text: [
          'A state machine may hold a reference to one of its own fields, for example a borrow of `name` that lives across an `.await`. If the struct were moved to another address, that reference would point at the old place. `Pin<&mut T>` is a promise: “this value will not move again”. Once a future is pinned, polling it is safe.',
          'You rarely touch Pin directly. `Box::pin(fut)` pins on the heap, `std::pin::pin!(fut)` pins on the stack, and most types (anything `Unpin`) don’t care about pinning at all.',
        ],
      },
      {
        h: 'Real-world tokio patterns',
        text: [
          'With a real runtime, these are the moves you’ll make daily: `tokio::spawn` for background tasks, `select!` to race futures (the loser is dropped, which cancels it), `timeout` to bound waits, channels to talk between tasks, and `spawn_blocking` to push CPU-heavy or blocking work off the async threads.',
        ],
        run: false,
        code: r`use std::time::Duration;
use tokio::sync::mpsc;
use tokio::time::{sleep, timeout};

#[tokio::main]
async fn main() {
    let (tx, mut rx) = mpsc::channel::<String>(16);

    let worker = tokio::spawn(async move {
        for i in 0..3 {
            tx.send(format!("job {i}")).await.unwrap();
            sleep(Duration::from_millis(50)).await;
        }
    });

    loop {
        tokio::select! {
            Some(msg) = rx.recv() => println!("got {msg}"),
            _ = sleep(Duration::from_millis(500)) => { println!("idle, stopping"); break; }
        }
    }

    let hash = tokio::task::spawn_blocking(|| (0..10_000_000u64).sum::<u64>()).await.unwrap();
    let slow = timeout(Duration::from_millis(10), sleep(Duration::from_secs(5))).await;
    println!("{hash} {:?}", slow.is_err());   // timed out
    worker.await.unwrap();
}`,
      },
    ],
    examples: [
      {
        title: 'Polling a future by hand',
        note: 'No runtime and no async keyword: just a struct that implements Future and a loop that polls it. Waker::noop() is a waker that does nothing, which is fine because our loop polls again anyway.',
        code: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll, Waker};

struct Countdown {
    left: u32,
}

impl Future for Countdown {
    type Output = &'static str;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.left == 0 {
            Poll::Ready("liftoff!")
        } else {
            println!("  poll: {} to go", self.left);
            self.left -= 1;
            cx.waker().wake_by_ref(); // "poll me again"
            Poll::Pending
        }
    }
}

fn main() {
    let mut fut = Countdown { left: 3 };
    let mut cx = Context::from_waker(Waker::noop());
    let mut polls = 0;
    loop {
        polls += 1;
        match Pin::new(&mut fut).poll(&mut cx) {
            Poll::Ready(msg) => {
                println!("ready after {polls} polls: {msg}");
                break;
            }
            Poll::Pending => println!("pending..."),
        }
    }
}`,
        experiments: [
          { label: 'Call poll without pinning', find: 'match Pin::new(&mut fut).poll(&mut cx) {', replace: 'match fut.poll(&mut cx) {', explain: 'poll takes self: Pin<&mut Self>, so it isn’t callable on a plain Countdown. Pin::new works here because Countdown is Unpin.' },
          { label: 'Use .await in a normal fn', find: '    let mut polls = 0;', replace: '    let early = Countdown { left: 1 }.await;\n    let mut polls = 0;', explain: '.await is only allowed inside async functions and blocks (E0728). Something has to poll the outermost future, and that something is an executor.' },
        ],
      },
      {
        title: 'A tiny executor: block_on and join',
        note: 'block_on polls a future and parks the thread until the waker unparks it. join2 polls two futures in turn, so the two async fns take turns at every .await. This is the heart of every async runtime.',
        code: r`use std::future::{poll_fn, Future};
use std::pin::{pin, Pin};
use std::sync::Arc;
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

struct ThreadWaker(Thread);

impl Wake for ThreadWaker {
    fn wake(self: Arc<Self>) {
        self.0.unpark();
    }
}

fn block_on<F: Future>(fut: F) -> F::Output {
    let mut fut = pin!(fut);
    let waker = Waker::from(Arc::new(ThreadWaker(thread::current())));
    let mut cx = Context::from_waker(&waker);
    loop {
        match fut.as_mut().poll(&mut cx) {
            Poll::Ready(v) => return v,
            Poll::Pending => thread::park(), // sleep until woken
        }
    }
}

// Returns Pending once, giving other futures a turn.
struct YieldNow(bool);

impl Future for YieldNow {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        if self.0 {
            return Poll::Ready(());
        }
        self.0 = true;
        cx.waker().wake_by_ref();
        Poll::Pending
    }
}

async fn steps(name: &str, n: u32) -> u32 {
    let mut total = 0;
    for i in 1..=n {
        println!("{name} step {i}");
        total += i;
        YieldNow(false).await;
    }
    total
}

async fn join2<A: Future, B: Future>(a: A, b: B) -> (A::Output, B::Output) {
    let mut a = pin!(a);
    let mut b = pin!(b);
    let (mut ra, mut rb) = (None, None);
    poll_fn(|cx| {
        if ra.is_none() {
            if let Poll::Ready(v) = a.as_mut().poll(cx) { ra = Some(v); }
        }
        if rb.is_none() {
            if let Poll::Ready(v) = b.as_mut().poll(cx) { rb = Some(v); }
        }
        if ra.is_some() && rb.is_some() { Poll::Ready(()) } else { Poll::Pending }
    })
    .await;
    (ra.unwrap(), rb.unwrap())
}

fn main() {
    let (a, b) = block_on(join2(steps("tea", 2), steps("toast", 3)));
    println!("totals: tea={a} toast={b}");
    let solo = block_on(async { steps("solo", 1).await * 10 });
    println!("solo: {solo}");
}`,
        experiments: [
          { label: 'Forget .await on the yield', find: 'YieldNow(false).await;', replace: 'YieldNow(false);', explain: 'It compiles (with an “unused future” warning), but the YieldNow is created and dropped without being polled. Each task now runs start to finish without giving the other a turn: no interleaving.' },
          { label: 'Skip pinning in block_on', find: 'let mut fut = pin!(fut);', replace: 'let mut fut = fut;', explain: 'Now fut is a plain F, which has no as_mut().poll(): poll needs Pin<&mut F>. An arbitrary async state machine isn’t Unpin, so it must be pinned before polling.' },
        ],
      },
    ],
    remember: [
      'Future = poll() → Ready(value) or Pending',
      'Waker = “poll me again”; executor = the loop that listens',
      'async fn = compiler-generated state machine',
      'Dropping a future cancels it',
    ],
    mistake: {
      bad: r`async fn handler() {
    std::thread::sleep(std::time::Duration::from_secs(2));
}`,
      why: 'A blocking sleep freezes the whole executor thread, so every other task on it stalls for 2 seconds.',
      fix: r`async fn handler() {
    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
}`,
    },
    quiz: {
      q: 'What must a future do before returning Poll::Pending?',
      options: ['Spawn a thread', 'Make sure its Waker will be called when it can make progress', 'Call poll again itself', 'Nothing'],
      answer: 1,
      why: 'If nobody calls the waker, the executor never polls the future again and the task hangs forever.',
    },
  },

  macros: {
    after: 'advanced',
    title: 'Macros',
    tag: 'macro_rules!, repetition, hygiene, proc macros',
    official: B + 'ch20-05-macros.html',
    intro: 'Macros write code for you before the type checker runs. println!, vec! and #[derive(Debug)] are all macros. With macro_rules! you match on the shape of the input tokens and expand into Rust code, which removes boilerplate, enables variable numbers of arguments and lets you build small languages inside Rust.',
    points: [
      'macro_rules! name { (pattern) => { expansion }; … } tries each arm in order.',
      'Fragments: $e:expr, $i:ident, $t:ty, $l:literal, $p:pat, $b:block, $tt:tt (any token).',
      'Repetition: $( … ),* means “zero or more, comma separated”; + means one or more; $(,)? allows a trailing comma.',
      'Macros can call themselves recursively to process lists.',
      'Hygiene: variables created inside a macro can’t clash with the caller’s variables.',
      'Procedural macros (derive, attribute, function-like) are Rust functions over token streams, in their own crate.',
      'Prefer functions and generics; reach for a macro when they can’t express it.',
    ],
    deep: [
      {
        h: 'How macro_rules! matches',
        text: [
          'Each arm is a pattern over tokens, not values. The first arm that matches wins, so put specific arms before general ones. Literal tokens in the pattern (like `as` or `=>`) must appear exactly. The expansion is pasted in place of the call and then compiled normally, so type errors appear as if you wrote the code by hand.',
        ],
        code: r`macro_rules! describe {
    () => { "nothing" };
    ($x:literal) => { concat!("the literal ", stringify!($x)) };
    ($name:ident) => { concat!("the name ", stringify!($name)) };
    ($a:expr, $b:expr) => { "two expressions" };
    ($($t:tt)*) => { "something else" };
}

fn main() {
    println!("{}", describe!());
    println!("{}", describe!(42));
    println!("{}", describe!(ferris));
    println!("{}", describe!(1 + 2, "x"));
    println!("{}", describe!(fn main));
}`,
      },
      {
        h: 'Hygiene: macros keep to themselves',
        text: [
          'A variable defined inside a macro lives in its own naming world. Here the macro’s `temp` and the caller’s `temp` are different variables, so the macro can’t accidentally overwrite yours. If you want the macro to use a name the caller chose, pass it in as an `$x:ident`.',
        ],
        code: r`macro_rules! swap_double {
    ($a:ident, $b:ident) => {
        let temp = $a;   // the macro's own temp
        $a = $b * 2;
        $b = temp * 2;
    };
}

fn main() {
    let temp = "caller's temp";
    let mut x = 1;
    let mut y = 10;
    swap_double!(x, y);
    println!("x={x} y={y} temp={temp}");
}`,
      },
      {
        h: 'Procedural macros in one picture',
        text: [
          'A derive macro is a function from tokens to tokens, compiled as a separate crate with `proc-macro = true`. The `syn` crate parses the input into a syntax tree and `quote!` builds the output. Running `cargo expand` (a cargo plugin) shows what any macro expands to, which is the best way to learn and to debug them.',
        ],
        run: false,
        code: r`// hello_derive/src/lib.rs   ([lib] proc-macro = true)
use proc_macro::TokenStream;
use quote::quote;
use syn::{parse_macro_input, DeriveInput};

#[proc_macro_derive(Hello)]
pub fn derive_hello(input: TokenStream) -> TokenStream {
    let ast = parse_macro_input!(input as DeriveInput);
    let name = &ast.ident;
    quote! {
        impl #name {
            pub fn hello() -> String {
                format!("Hello from {}!", stringify!(#name))
            }
        }
    }
    .into()
}

// in your app:
// #[derive(Hello)] struct Pancakes;
// Pancakes::hello()  ->  "Hello from Pancakes!"`,
      },
    ],
    examples: [
      {
        title: 'Your own vec!-style macros',
        note: 'hashmap! accepts any number of key => value pairs with an optional trailing comma. max! peels off one argument at a time by calling itself. square_all! repeats an expression for every input.',
        code: r`macro_rules! hashmap {
    () => { std::collections::HashMap::new() };
    ($($key:expr => $value:expr),+ $(,)?) => {{
        let mut m = std::collections::HashMap::new();
        $( m.insert($key, $value); )+
        m
    }};
}

macro_rules! max {
    ($x:expr) => { $x };
    ($x:expr, $($rest:expr),+) => {{
        let a = $x;
        let b = max!($($rest),+);
        if a > b { a } else { b }
    }};
}

macro_rules! square_all {
    ($($n:expr),*) => { [$($n * $n),*] };
}

fn main() {
    let ages = hashmap! { "ana" => 31, "bo" => 27, };
    let empty: std::collections::HashMap<&str, i32> = hashmap!();
    let mut names: Vec<_> = ages.keys().collect();
    names.sort();
    println!("{:?} bo={} empty={}", names, ages["bo"], empty.len());
    println!("max = {}", max!(3, 9, 4, 7));
    println!("{:?}", square_all!(1, 2, 3, 4));
}`,
        experiments: [
          { label: 'Call max! with nothing', find: 'max!(3, 9, 4, 7)', replace: 'max!()', explain: 'Neither arm matches an empty input, so expansion fails with “unexpected end of macro invocation”. Macro errors happen before type checking.' },
          { label: 'Use : instead of =>', find: '"ana" => 31, "bo" => 27,', replace: '"ana": 31, "bo": 27', explain: 'The pattern demands the literal token => between key and value. A : doesn’t match any arm: “no rules expected the token :”.' },
        ],
      },
      {
        title: 'Generating types and impls',
        note: 'One macro call creates a newtype plus its Display and Add impls. Each call makes a distinct type, so you can’t mix up metres and seconds. stringify! turns code into text, which check! uses to print the condition it tested.',
        code: r`use std::fmt;

macro_rules! unit_type {
    ($name:ident, $suffix:literal) => {
        #[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
        struct $name(f64);

        impl fmt::Display for $name {
            fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
                write!(f, "{:.1}{}", self.0, $suffix)
            }
        }

        impl std::ops::Add for $name {
            type Output = $name;
            fn add(self, o: $name) -> $name {
                $name(self.0 + o.0)
            }
        }
    };
}

unit_type!(Meters, " m");
unit_type!(Seconds, " s");
unit_type!(Celsius, "°C");

macro_rules! check {
    ($cond:expr) => {
        if $cond {
            println!("ok:   {}", stringify!($cond));
        } else {
            println!("FAIL: {}", stringify!($cond));
        }
    };
}

fn main() {
    let d = Meters(1.5) + Meters(2.25);
    let t = Seconds(9.58);
    println!("{d} in {t}");
    println!("{}", Celsius(21.0) + Celsius(0.5));
    check!(d > Meters(3.0));
    check!(t.0 < 9.0);
    println!("{} on line {}", concat!("built", "-in"), line!());
}`,
        experiments: [
          { label: 'Add metres to seconds', find: 'let d = Meters(1.5) + Meters(2.25);', replace: 'let d = Meters(1.5) + Seconds(2.25);', explain: 'The macro generated two separate types, and Add was only implemented for each with itself. Type safety survives macro generation.' },
          { label: 'Pass a string where an ident is expected', find: 'unit_type!(Celsius, "°C");', replace: 'unit_type!("Celsius", "°C");', explain: '$name:ident only matches an identifier, not a string literal, so no rule matches.' },
        ],
      },
    ],
    remember: [
      'macro_rules!: match token patterns, paste code',
      '$( … ),* repeats; $(,)? allows a trailing comma',
      'Macro locals are hygienic; pass names in as $x:ident',
      'cargo expand shows what a macro generated',
    ],
    mistake: {
      bad: r`fn main() {
    println!("{}", square!(4));
}

macro_rules! square {
    ($x:expr) => {{ let v = $x; v * v }};
}`,
      why: 'error: cannot find macro square in this scope. Unlike functions, macro_rules! macros only exist below the place they are defined in the file.',
      fix: r`macro_rules! square {
    ($x:expr) => {{ let v = $x; v * v }};  // binding v also avoids evaluating $x twice
}

fn main() {
    println!("{}", square!(4));
}`,
    },
    quiz: {
      q: 'In macro_rules!, what does $( $x:expr ),+ match?',
      options: ['Exactly one expression', 'Zero or more comma-separated expressions', 'One or more comma-separated expressions', 'Any tokens at all'],
      answer: 2,
      why: '+ means one or more repetitions; * would allow zero. The , between ) and + is the separator.',
    },
  },
};
