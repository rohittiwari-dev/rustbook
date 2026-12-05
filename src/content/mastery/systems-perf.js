// Mastery: systems & performance. Memory ordering and lock-free code, async runtime internals, custom allocators,
// SIMD, performance engineering, build and binary-size tuning, panics across FFI, zero-copy parsing, security, Rust in Linux.
const r = String.raw;

export const partsMasterySys = [
  {
    part: 'Mastery: systems & performance',
    lessons: [
      {
        id: 'atomics-ordering',
        title: 'Memory ordering & lock-free code',
        tag: 'Relaxed, Acquire/Release, SeqCst, litmus tests, compare_exchange, spin locks, ABA, loom',
        official: 'https://marabos.nl/atomics/',
        intro: 'Atomics let threads share data without locks, but each operation also carries a memory ordering that controls what other memory writes become visible with it. Choosing the ordering is the hard part. This lesson builds the intuition with litmus tests, then builds a spin lock and a lock-free maximum.',
        points: [
          '`Relaxed`: the operation itself is atomic but orders nothing else. Fine for counters and statistics.',
          '`Release` on a store and `Acquire` on a load form a pair: if the load sees the stored value, everything written before the store is visible after the load.',
          '`AcqRel` is for read-modify-write operations (`fetch_add`, `compare_exchange`) that both acquire and release.',
          '`SeqCst` adds one global order of all SeqCst operations. You rarely need it, but it is the safe default while learning.',
          '`compare_exchange(current, new, success, failure)` is the building block of lock-free structures. The `_weak` version may fail spuriously, so use it in a loop.',
          'Lock-free structures have to solve memory reclamation (who frees a node that another thread may still read?) and the ABA problem. Use crossbeam, or test your own with loom and Miri.',
        ],
        deep: [
          {
            h: 'The orderings at a glance',
            table: {
              head: ['Ordering', 'Guarantees', 'Typical use'],
              rows: [
                ['Relaxed', 'Atomicity only; no ordering of other memory', 'Counters, IDs, statistics'],
                ['Release (store)', 'Writes before it become visible to an Acquire load that sees this value', 'Publishing data, unlocking'],
                ['Acquire (load)', 'Sees everything the matching Release wrote before its store', 'Consuming data, locking'],
                ['AcqRel (RMW)', 'Both, for read-modify-write operations', 'compare_exchange in lock-free code'],
                ['SeqCst', 'Acquire/Release plus one total order of all SeqCst operations', 'Algorithms like Dekker’s; when unsure'],
              ],
            },
            text: [],
          },
          {
            h: 'A litmus test: store buffering',
            lang: 'text',
            code: r`initially X = 0, Y = 0

thread 1:              thread 2:
  X.store(1, ORD)        Y.store(1, ORD)
  r1 = Y.load(ORD)       r2 = X.load(ORD)

can r1 == 0 && r2 == 0 happen?
  Relaxed  -> yes
  AcqRel   -> yes  (release/acquire don't order a store before a later load)
  SeqCst   -> no   (all four operations sit in one total order)`,
            text: ['Litmus tests are tiny programs that show which outcomes an ordering allows. Real CPUs produce the surprising result (0, 0) because stores wait in a store buffer before reaching memory. The `loom` crate runs such tests under every interleaving the memory model allows, which is how tokio and crossbeam test their code.'],
          },
          {
            h: 'Lock-free stacks, ABA and reclamation',
            text: [
              'A Treiber stack pushes by reading `head`, pointing the new node at it, then `compare_exchange(head, new)`. Popping is the hard part. Between reading `head` and swapping it, another thread may pop that node, free it, and push a new node at the same address. The compare-exchange then succeeds against a different node: that is the ABA problem.',
              'Solutions are epoch-based reclamation (crossbeam-epoch: free nodes only after every thread has moved past an epoch), hazard pointers, or tagged pointers. Rust ownership doesn’t remove this problem in lock-free code, but `unsafe` marks exactly where it lives.',
            ],
          },
        ],
        examples: [
          {
            title: 'Relaxed counters, Release/Acquire publishing, a spin lock and a CAS loop',
            note: 'Four patterns that cover most real atomic code. The output is the same on every run because each pattern is correctly synchronised.',
            code: r`use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering::*};
use std::sync::Arc;
use std::thread;

pub struct SpinLock<T> { locked: AtomicBool, value: UnsafeCell<T> }
unsafe impl<T: Send> Sync for SpinLock<T> {}
impl<T> SpinLock<T> {
    pub const fn new(v: T) -> Self { SpinLock { locked: AtomicBool::new(false), value: UnsafeCell::new(v) } }
    pub fn with<R>(&self, f: impl FnOnce(&mut T) -> R) -> R {
        while self.locked.compare_exchange_weak(false, true, Acquire, Relaxed).is_err() {
            std::hint::spin_loop();
        }
        // SAFETY: we hold the lock, so no other thread can touch value.
        let r = f(unsafe { &mut *self.value.get() });
        self.locked.store(false, Release);
        r
    }
}

fn store_max(a: &AtomicU64, x: u64) {
    let mut cur = a.load(Relaxed);
    while x > cur {
        match a.compare_exchange_weak(cur, x, AcqRel, Relaxed) {
            Ok(_) => break,
            Err(now) => cur = now,   // someone else changed it: retry with the new value
        }
    }
}

static DATA: AtomicU64 = AtomicU64::new(0);
static READY: AtomicBool = AtomicBool::new(false);

fn main() {
    let hits = Arc::new(AtomicUsize::new(0));
    let hs: Vec<_> = (0..4).map(|_| {
        let h = hits.clone();
        thread::spawn(move || for _ in 0..1000 { h.fetch_add(1, Relaxed); })
    }).collect();
    for h in hs { h.join().unwrap(); }
    println!("relaxed counter = {}", hits.load(Relaxed));

    let w = thread::spawn(|| { DATA.store(42, Relaxed); READY.store(true, Release); });
    let r = thread::spawn(|| {
        while !READY.load(Acquire) { std::hint::spin_loop(); }
        DATA.load(Relaxed)
    });
    w.join().unwrap();
    println!("published value = {}", r.join().unwrap());

    let lock = Arc::new(SpinLock::new(Vec::new()));
    let hs: Vec<_> = (0..4).map(|t| {
        let l = lock.clone();
        thread::spawn(move || for i in 0..3 { l.with(|v| v.push(t * 10 + i)); })
    }).collect();
    for h in hs { h.join().unwrap(); }
    let mut all = lock.with(|v| v.clone());
    all.sort();
    println!("spin-locked pushes = {:?}", all);

    let max = Arc::new(AtomicU64::new(0));
    let hs: Vec<_> = [17u64, 99, 42, 63].into_iter().map(|x| {
        let m = max.clone();
        thread::spawn(move || store_max(&m, x))
    }).collect();
    for h in hs { h.join().unwrap(); }
    println!("lock-free max = {}", max.load(Acquire));
}`,
            output: r`relaxed counter = 4000
published value = 42
spin-locked pushes = [0, 1, 2, 10, 11, 12, 20, 21, 22, 30, 31, 32]
lock-free max = 99`,
            experiments: [
              { label: 'Remove the unsafe impl Sync', find: 'unsafe impl<T: Send> Sync for SpinLock<T> {}', replace: '', explain: 'UnsafeCell is not Sync, so neither is SpinLock, and Arc<SpinLock<_>> can’t be sent to other threads (E0277). The unsafe impl is your promise that the lock really serialises access.' },
              { label: 'Use Release on a load', find: 'while !READY.load(Acquire)', replace: 'while !READY.load(Release)', explain: 'A load can’t release anything. The API checks this at runtime and panics: “there is no such thing as a release load”.' },
            ],
          },
        ],
        remember: [
          'Relaxed for counters; Release store + Acquire load to publish data.',
          'AcqRel for read-modify-write in lock-free code; SeqCst when you need one global order.',
          'compare_exchange_weak belongs in a retry loop.',
          'Lock-free code must solve ABA and memory reclamation: prefer crossbeam, and test with loom and Miri.',
        ],
        mistake: {
          bad: r`use std::cell::Cell;
use std::sync::Arc;
use std::thread;

fn main() {
    let counter = Arc::new(Cell::new(0));
    let c = counter.clone();
    thread::spawn(move || c.set(c.get() + 1)).join().unwrap();
    println!("{}", counter.get());
}`,
          why: 'Cell is not Sync, so Arc<Cell<i32>> can’t cross threads (E0277). Two threads doing get then set would race. Use an atomic.',
          fix: r`use std::sync::atomic::{AtomicI32, Ordering};
use std::sync::Arc;
use std::thread;

fn main() {
    let counter = Arc::new(AtomicI32::new(0));
    let c = counter.clone();
    thread::spawn(move || { c.fetch_add(1, Ordering::Relaxed); }).join().unwrap();
    println!("{}", counter.load(Ordering::Relaxed));
}`,
        },
        quiz: { q: 'A writer stores data, then sets READY with Release. What must the reader use to be sure it sees the data after seeing READY == true?', options: ['Relaxed load', 'Acquire load', 'Release load', 'No atomic needed'], answer: 1, why: 'Release and Acquire pair up: an Acquire load that observes the Release store also sees every write made before that store.' },
      },
      {
        id: 'runtime-internals',
        title: 'Async runtime internals: schedulers & io_uring',
        tag: 'run queues, work stealing, LIFO slot, cooperative budgets, reactors, epoll vs io_uring',
        official: 'https://tokio.rs/blog/2019-10-scheduler',
        intro: 'A runtime like tokio is three parts: a scheduler that decides which task to poll next, a reactor that waits on the operating system for I/O, and timers. Knowing how they fit together explains why blocking calls stall everything, why a task should yield, and why io_uring APIs want to own your buffers.',
        points: [
          'A task is a boxed future plus bookkeeping. Waking it means putting it back on a run queue.',
          'tokio’s multi-thread scheduler gives each worker a local queue and a LIFO slot (the most recently woken task runs next, which is good for cache). Idle workers steal half of a busy worker’s queue.',
          'Cooperative budgeting: each task gets about 128 resource operations per poll before tokio forces it to yield, so one busy task can’t starve the others.',
          'The reactor (mio) waits on epoll, kqueue or IOCP and wakes the tasks whose sockets became ready. Timers live in a hierarchical timer wheel.',
          'Blocking code (`std::fs`, heavy CPU work) stalls the worker thread. Move it to `spawn_blocking` or rayon.',
          'io_uring is completion-based: the kernel reads into your buffer while the task waits, so the buffer must be owned (moved in and handed back), not borrowed.',
        ],
        deep: [
          {
            h: 'Inside tokio’s multi-threaded runtime',
            table: {
              head: ['Piece', 'What it does', 'Why it matters'],
              rows: [
                ['Local run queue (256 slots)', 'Per-worker FIFO of ready tasks', 'No locks on the hot path'],
                ['LIFO slot', 'The task woken last runs next', 'Message ping-pong stays in cache'],
                ['Global inject queue', 'Tasks spawned from outside a worker, plus overflow', 'Checked every 61 ticks for fairness'],
                ['Work stealing', 'Idle workers take half of another queue', 'Balances load without a central queue'],
                ['Coop budget', 'About 128 operations per poll, then forced Pending', 'One busy task can’t starve the others'],
                ['I/O driver (mio)', 'epoll / kqueue / IOCP readiness events', 'Thousands of sockets on a few threads'],
                ['Timer wheel', 'Hierarchical buckets of deadlines', 'Fast sleep and timeout handling'],
                ['Blocking pool', 'Separate threads for spawn_blocking', 'Keeps workers responsive'],
              ],
            },
            text: [],
          },
          {
            h: 'Readiness (epoll) vs completion (io_uring)',
            text: [
              'With epoll the kernel says “this socket is readable now”, and your task then calls `read(&mut buf)`. The buffer is only borrowed during that call, which fits Rust’s `AsyncRead` trait.',
              'With io_uring you submit “read into this buffer” and the kernel fills it later. If the future were dropped mid-read, the kernel would still write into memory you no longer own. So io_uring runtimes (tokio-uring, glommio, monoio, compio) take owned buffers: `let (res, buf) = file.read_at(buf, 0).await;`.',
            ],
            run: false,
            code: r`// tokio-uring style: the buffer is moved in and handed back with the result.
tokio_uring::start(async {
    let file = tokio_uring::fs::File::open("data.bin").await?;
    let buf = vec![0u8; 4096];
    let (res, buf) = file.read_at(buf, 0).await;
    let n = res?;
    println!("read {} bytes: {:?}", n, &buf[..n.min(8)]);
    Ok::<_, std::io::Error>(())
})`,
          },
        ],
        examples: [
          {
            title: 'A round-robin scheduler with real wakers',
            note: 'Three tasks that yield after each step. The executor re-queues a task only if it was woken, so you can watch how tasks interleave and what happens when a wake-up is lost.',
            code: r`use std::collections::VecDeque;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Wake, Waker};

type Task = Pin<Box<dyn Future<Output = ()>>>;

// A future that returns Pending once and wakes itself: like tokio::task::yield_now().
struct YieldNow(bool);
impl Future for YieldNow {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        if self.0 { return Poll::Ready(()); }
        self.0 = true;
        cx.waker().wake_by_ref();
        Poll::Pending
    }
}

struct Flag(Mutex<bool>);
impl Wake for Flag {
    fn wake(self: Arc<Self>) { *self.0.lock().unwrap() = true; }
}

fn worker(name: &'static str, steps: u32, log: Arc<Mutex<Vec<String>>>) -> Task {
    Box::pin(async move {
        for i in 1..=steps {
            log.lock().unwrap().push(format!("{name}{i}"));
            YieldNow(false).await;
        }
    })
}

fn main() {
    let log = Arc::new(Mutex::new(Vec::new()));
    let mut queue: VecDeque<(&str, Task)> = VecDeque::new();
    queue.push_back(("a", worker("a", 2, log.clone())));
    queue.push_back(("b", worker("b", 3, log.clone())));
    queue.push_back(("c", worker("c", 1, log.clone())));

    let mut polls = 0;
    while let Some((name, mut task)) = queue.pop_front() {
        let flag = Arc::new(Flag(Mutex::new(false)));
        let waker = Waker::from(flag.clone());
        polls += 1;
        match task.as_mut().poll(&mut Context::from_waker(&waker)) {
            Poll::Ready(()) => log.lock().unwrap().push(format!("[{name} done]")),
            Poll::Pending => {
                if *flag.0.lock().unwrap() { queue.push_back((name, task)); }
                else { log.lock().unwrap().push(format!("[{name} lost: never woken]")); }
            }
        }
    }
    println!("{}", log.lock().unwrap().join(" "));
    println!("polls = {polls}");
}`,
            output: r`a1 b1 c1 a2 b2 [c done] [a done] b3 [b done]
polls = 9`,
            experiments: [
              { label: 'Forget to wake before Pending', find: '        cx.waker().wake_by_ref();\n', replace: '', explain: 'A future that returns Pending without arranging a wake-up is never polled again: every task is “lost” after its first step. This is the classic lost-wakeup bug, and in a real runtime it looks like a hang.' },
              { label: 'Borrow the log instead of moving it', find: 'Box::pin(async move {', replace: 'Box::pin(async {', explain: 'Without move, the async block borrows the local log parameter, but the task must be \'static to live in the queue. The compiler refuses, because the future may outlive the function.' },
            ],
          },
        ],
        remember: [
          'Waking a task = putting it back on a run queue. Pending without a wake-up means it is never polled again.',
          'tokio: per-worker queues, a LIFO slot, work stealing, and a coop budget of about 128 operations per poll.',
          'Never block a worker thread; use spawn_blocking for blocking I/O and rayon for CPU-heavy work.',
          'io_uring needs owned buffers because the kernel writes into them after you submit.',
        ],
        mistake: {
          bad: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

struct Countdown(u32);
impl Future for Countdown {
    type Output = &'static str;
    fn poll(self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<&'static str> {
        if self.0 == 0 { return Poll::Ready("liftoff"); }
        self.0 -= 1;
        Poll::Pending
    }
}

fn main() {
    let _f = Countdown(3);
}`,
          why: 'self is Pin<&mut Self>, which doesn’t hand out &mut Self automatically, so self.0 -= 1 is rejected. Use mut self (Countdown is Unpin, so Pin derefs mutably), and remember to wake before returning Pending.',
          fix: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll, Waker};

struct Countdown(u32);
impl Future for Countdown {
    type Output = &'static str;
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<&'static str> {
        if self.0 == 0 { return Poll::Ready("liftoff"); }
        self.0 -= 1;
        cx.waker().wake_by_ref();
        Poll::Pending
    }
}

fn main() {
    let mut f = std::pin::pin!(Countdown(3));
    let mut cx = Context::from_waker(Waker::noop());
    let mut polls = 1;
    while f.as_mut().poll(&mut cx).is_pending() { polls += 1; }
    println!("ready after {polls} polls");
}`,
        },
        quiz: { q: 'Why do io_uring-based runtimes take owned buffers?', options: ['They are faster to allocate', 'The kernel writes into the buffer after submission, so it must stay alive even if the future is dropped', 'Borrowing is not allowed in async code', 'To support Windows'], answer: 1, why: 'io_uring completes asynchronously. Owning the buffer guarantees the memory is still valid when the kernel writes into it.' },
      },
      {
        id: 'allocators',
        title: 'Custom allocators: GlobalAlloc, arenas & bump allocation',
        tag: '#[global_allocator], Layout, System, mimalloc/jemalloc, bump arenas, typed arenas, allocator_api',
        official: 'https://doc.rust-lang.org/std/alloc/trait.GlobalAlloc.html',
        intro: 'Every Box, Vec and String asks one global allocator for memory. You can replace it for speed (mimalloc, jemalloc) or for insight (tracking sizes), and for data that dies all at once, an arena hands out memory with a single pointer bump and frees everything in one go.',
        points: [
          '`GlobalAlloc` has two required methods, `alloc(Layout)` and `dealloc(ptr, Layout)`. `realloc` and `alloc_zeroed` have default implementations.',
          '`#[global_allocator] static A: MyAlloc = MyAlloc;` installs it for the whole program. There can be only one.',
          'A `Layout` is a size plus an alignment. You must deallocate with the same layout you allocated with.',
          'Swapping in mimalloc or jemalloc is a one-line change that often helps allocation-heavy servers. Measure before and after.',
          'A bump arena allocates by moving an offset forward and frees everything at once. bumpalo and typed-arena are the common crates, and compilers use arenas for ASTs.',
          'Per-collection allocators (`Vec::new_in(alloc)`, the `allocator_api` feature) are still nightly-only; `allocator-api2` brings the same API to stable crates.',
        ],
        deep: [
          {
            h: 'Which allocator for which job?',
            table: {
              head: ['Option', 'How', 'Good for'],
              rows: [
                ['System (default)', 'glibc malloc, macOS, Windows heap', 'General use'],
                ['mimalloc / jemalloc', '#[global_allocator] static GLOBAL: MiMalloc = MiMalloc;', 'Many threads, many small allocations'],
                ['Tracking wrapper', 'GlobalAlloc that counts, then calls System', 'Tests, profiling, allocation budgets'],
                ['Bump arena (bumpalo)', 'bump.alloc(value) returns &mut T', 'Per-request or per-frame scratch data, ASTs'],
                ['Typed arena / slab', 'Vec-backed storage with indices', 'Graphs, entity storage, object pools'],
                ['no_std heap (embedded-alloc)', 'A global allocator over a static buffer', 'Microcontrollers'],
              ],
            },
            text: [],
          },
          {
            h: 'Using bumpalo (not runnable here)',
            run: false,
            code: r`use bumpalo::Bump;

fn handle_request(bump: &Bump, words: &[&str]) -> usize {
    // Everything allocated in bump is freed when the Bump is reset or dropped.
    let upper: bumpalo::collections::Vec<&str> =
        bumpalo::collections::Vec::from_iter_in(words.iter().map(|w| &*bump.alloc_str(&w.to_uppercase())), bump);
    upper.len()
}

fn main() {
    let mut bump = Bump::new();
    for _ in 0..1000 {
        handle_request(&bump, &["a", "b"]);
        bump.reset();   // free the whole request's memory in O(1)
    }
}`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'A size-class tracking allocator and a bump arena',
            note: 'The global allocator records how big each allocation is (in power-of-two buckets) and passes it on to System. Then a hand-made bump arena allocates Copy values by moving one offset forward.',
            code: r`use std::alloc::{alloc, dealloc, GlobalAlloc, Layout, System};
use std::cell::Cell;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};

// ---- a global allocator that tracks size classes ----
static BUCKETS: [AtomicUsize; 8] = [const { AtomicUsize::new(0) }; 8];
struct Tracking;
unsafe impl GlobalAlloc for Tracking {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        let class = (l.size().max(1).next_power_of_two().trailing_zeros() as usize / 2).min(7);
        BUCKETS[class].fetch_add(1, Relaxed);
        unsafe { System.alloc(l) }
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { unsafe { System.dealloc(p, l) } }
}
#[global_allocator]
static GLOBAL: Tracking = Tracking;

fn snapshot() -> [usize; 8] { std::array::from_fn(|i| BUCKETS[i].load(Relaxed)) }

// ---- a bump arena: one big block, an offset, everything freed together ----
struct Bump { start: *mut u8, cap: usize, used: Cell<usize> }
impl Bump {
    fn new(cap: usize) -> Self {
        let start = unsafe { alloc(Layout::from_size_align(cap, 16).unwrap()) };
        assert!(!start.is_null());
        Bump { start, cap, used: Cell::new(0) }
    }
    // Copy only: the arena never runs destructors.
    fn alloc<T: Copy>(&self, v: T) -> &mut T {
        let l = Layout::new::<T>();
        assert!(l.align() <= 16);
        let offset = (self.used.get() + l.align() - 1) & !(l.align() - 1);
        let end = offset + l.size();
        assert!(end <= self.cap, "bump arena is full");
        self.used.set(end);
        unsafe {
            let p = self.start.add(offset) as *mut T;
            p.write(v);
            &mut *p
        }
    }
}
impl Drop for Bump {
    fn drop(&mut self) { unsafe { dealloc(self.start, Layout::from_size_align(self.cap, 16).unwrap()) } }
}

fn main() {
    let before = snapshot();
    let words: Vec<String> = (0..100).map(|i| format!("item-{i}")).collect();
    let big = vec![0u8; 5000];
    let after = snapshot();
    let labels = ["1-2", "3-8", "9-32", "33-128", "129-512", "513-2K", "2K-8K", "8K+"];
    for i in 0..8 {
        let n = after[i] - before[i];
        if n > 0 { println!("{:>8} bytes: {} allocations", labels[i], n); }
    }
    drop((words, big));

    let arena = Bump::new(256);
    let a = arena.alloc(1u8);
    let b = arena.alloc(1000u64);
    let c = arena.alloc([1.5f32; 3]);
    *b += 1;
    println!("arena values: {a} {b} {:?}, bytes used = {}", c, arena.used.get());
}`,
            output: r`    9-32 bytes: 100 allocations
   2K-8K bytes: 2 allocations
arena values: 1 1001 [1.5, 1.5, 1.5], bytes used = 28`,
            experiments: [
              { label: 'Put a String in the arena', find: 'let c = arena.alloc([1.5f32; 3]);', replace: 'let c = arena.alloc([1.5f32; 3]);\n    let s = arena.alloc(String::from("leak?"));', explain: 'alloc requires T: Copy, and String isn’t Copy (E0277). The arena never runs destructors, so allowing String would leak its heap buffer. bumpalo has the same rule for its fast path.' },
              { label: 'Make the arena too small', find: 'Bump::new(256)', replace: 'Bump::new(8)', explain: 'The u64 needs offset 8..16 after padding, which doesn’t fit in 8 bytes, so the capacity assert panics. Real arenas allocate a new chunk instead.' },
            ],
          },
        ],
        remember: [
          'GlobalAlloc = alloc + dealloc with a Layout (size and alignment); install it with #[global_allocator].',
          'Always deallocate with the same Layout you allocated with.',
          'Arenas trade individual frees for one bulk free: great for per-request or per-frame data.',
          'Swap in mimalloc or jemalloc only after measuring; allocator_api is still nightly.',
        ],
        mistake: {
          bad: r`use std::alloc::{GlobalAlloc, Layout, System};

struct Noisy;
impl GlobalAlloc for Noisy {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 { unsafe { System.alloc(l) } }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { unsafe { System.dealloc(p, l) } }
}

#[global_allocator]
static A: Noisy = Noisy;

fn main() {
    println!("{:?}", vec![1, 2, 3]);
}`,
          why: 'GlobalAlloc is an unsafe trait: implementing it promises to return valid, correctly aligned memory, so the impl itself must be written unsafe impl (E0200).',
          fix: r`use std::alloc::{GlobalAlloc, Layout, System};

struct Noisy;
unsafe impl GlobalAlloc for Noisy {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 { unsafe { System.alloc(l) } }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { unsafe { System.dealloc(p, l) } }
}

#[global_allocator]
static A: Noisy = Noisy;

fn main() {
    println!("{:?}", vec![1, 2, 3]);
}`,
        },
        quiz: { q: 'What makes a bump arena fast?', options: ['It uses SIMD', 'Allocation is just moving an offset forward, and everything is freed at once', 'It never allocates', 'It runs on another thread'], answer: 1, why: 'There is no per-object bookkeeping: allocation is pointer arithmetic, and freeing is resetting the offset or dropping the arena.' },
      },
      {
        id: 'simd',
        title: 'SIMD: auto-vectorisation, intrinsics & portable SIMD',
        tag: 'chunks_exact, std::arch, target_feature, is_x86_feature_detected!, std::simd status',
        official: 'https://doc.rust-lang.org/std/arch/index.html',
        intro: 'SIMD instructions process 4, 8 or 16 numbers in one go. Rust gives you three levels: write loops the compiler can vectorise for you, call CPU-specific intrinsics from `std::arch`, or use portable SIMD types (`std::simd`), which are still nightly-only.',
        points: [
          'LLVM auto-vectorises simple loops in release builds. Help it with `chunks_exact`, fixed-size inner loops, and no early exits.',
          'Several independent accumulators (`acc[0..8]`) break the dependency chain of a single running sum, which is what lets float sums vectorise.',
          '`std::arch::x86_64` and `std::arch::aarch64` expose intrinsics such as `_mm_add_ps`. SSE2 is always available on x86_64; NEON on aarch64.',
          'For newer instruction sets, annotate a function with `#[target_feature(enable = "avx2")]` and pick it at runtime with `is_x86_feature_detected!("avx2")`.',
          '`std::simd` (`f32x8`, `Simd<T, N>`) is portable and pleasant, but still requires nightly (`portable_simd`). On stable, the `wide` and `pulp` crates fill the gap.',
          'Always check results against a scalar version and benchmark. A wrong mask or a misaligned tail is the usual bug.',
        ],
        deep: [
          {
            h: 'Choosing a level',
            table: {
              head: ['Level', 'Stable?', 'Portable?', 'Effort'],
              rows: [
                ['Auto-vectorised loops', 'Yes', 'Yes', 'Low: shape the loop, check the assembly'],
                ['std::arch intrinsics', 'Yes', 'No, one version per CPU family', 'High, needs unsafe for loads and stores'],
                ['#[target_feature] + runtime detection', 'Yes', 'Per CPU', 'Medium'],
                ['std::simd', 'Nightly only', 'Yes', 'Low'],
                ['wide / pulp / macerator crates', 'Yes', 'Mostly', 'Low to medium'],
              ],
            },
            text: [],
          },
          {
            h: 'Runtime dispatch (shape of real code)',
            run: false,
            code: r`#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2")]
fn sum_avx2(v: &[f32]) -> f32 {
    use std::arch::x86_64::*;
    let mut acc = _mm256_setzero_ps();
    let chunks = v.chunks_exact(8);
    let rest: f32 = chunks.remainder().iter().sum();
    for c in chunks { acc = _mm256_add_ps(acc, unsafe { _mm256_loadu_ps(c.as_ptr()) }); }
    let mut out = [0.0f32; 8];
    unsafe { _mm256_storeu_ps(out.as_mut_ptr(), acc) };
    out.iter().sum::<f32>() + rest
}

pub fn sum(v: &[f32]) -> f32 {
    #[cfg(target_arch = "x86_64")]
    if is_x86_feature_detected!("avx2") {
        return unsafe { sum_avx2(v) };   // safe: we just checked the CPU supports AVX2
    }
    v.iter().sum()
}`,
            text: ['Inspect the generated code with `cargo asm` (cargo-show-asm) or on godbolt.org to check that vector instructions really appear.'],
          },
        ],
        examples: [
          {
            title: 'Three ways to sum the same numbers',
            note: 'A plain iterator sum, an eight-lane accumulator layout that LLVM can vectorise, and explicit SSE intrinsics on x86_64 (with a fallback elsewhere). The values are whole numbers, so all three agree exactly.',
            code: r`fn sum_scalar(v: &[f32]) -> f32 { v.iter().sum() }

fn sum_lanes(v: &[f32]) -> f32 {
    let mut acc = [0.0f32; 8];
    let chunks = v.chunks_exact(8);
    let rest: f32 = chunks.remainder().iter().sum();
    for c in chunks {
        for i in 0..8 { acc[i] += c[i]; }   // 8 independent sums: vectorisable
    }
    acc.iter().sum::<f32>() + rest
}

#[cfg(target_arch = "x86_64")]
fn sum_sse(v: &[f32]) -> f32 {
    use std::arch::x86_64::*;
    let chunks = v.chunks_exact(4);
    let rest: f32 = chunks.remainder().iter().sum();
    let mut out = [0.0f32; 4];
    // SAFETY: SSE is always available on x86_64; loadu/storeu accept unaligned pointers
    // and each chunk has exactly 4 floats.
    unsafe {
        let mut acc = _mm_setzero_ps();
        for c in chunks { acc = _mm_add_ps(acc, _mm_loadu_ps(c.as_ptr())); }
        _mm_storeu_ps(out.as_mut_ptr(), acc);
    }
    out.iter().sum::<f32>() + rest
}
#[cfg(not(target_arch = "x86_64"))]
fn sum_sse(v: &[f32]) -> f32 { sum_lanes(v) }

fn dot(a: &[f32], b: &[f32]) -> f32 {
    a.chunks_exact(4).zip(b.chunks_exact(4))
        .map(|(x, y)| x[0] * y[0] + x[1] * y[1] + x[2] * y[2] + x[3] * y[3])
        .sum()
}

fn main() {
    let v: Vec<f32> = (0..1003).map(|i| (i % 10) as f32).collect();
    println!("scalar = {}", sum_scalar(&v));
    println!("lanes  = {}", sum_lanes(&v));
    println!("sse    = {}", sum_sse(&v));
    let a = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0];
    let b = [8.0, 7.0, 6.0, 5.0, 4.0, 3.0, 2.0, 1.0];
    println!("dot    = {}", dot(&a, &b));
}`,
            output: r`scalar = 4503
lanes  = 4503
sse    = 4503
dot    = 120`,
            experiments: [
              { label: 'Use std::simd on stable', find: 'fn sum_scalar(', replace: 'use std::simd::f32x4;\n\nfn sum_scalar(', explain: 'Portable SIMD is still behind the portable_simd feature, so stable rustc rejects the import as unstable (E0658).' },
              { label: 'Mismatch the chunk size', find: 'let chunks = v.chunks_exact(8);', replace: 'let chunks = v.chunks_exact(4);', explain: 'The inner loop still reads c[0..8], but chunks now have 4 elements, so indexing panics. This is the typical tail and lane-count bug that a scalar reference check catches.' },
            ],
          },
        ],
        remember: [
          'Shape loops for the auto-vectoriser: chunks_exact, fixed inner loops, several accumulators.',
          'std::arch intrinsics are per-CPU; use #[target_feature] plus is_x86_feature_detected! for AVX2 and newer.',
          'std::simd is still nightly; on stable, use wide or pulp.',
          'Check SIMD results against a scalar version, and check the assembly.',
        ],
        mistake: {
          bad: r`fn main() {
    let v = [1.0f32, 2.0, 3.0, 4.0];
    let total: f32 = v.chunks_exact(2).map(|c| c[0] + c[1]).sum;
    println!("{total}");
}`,
          why: 'sum is a method, so it needs parentheses (and here a type the compiler can infer). Without them, Rust looks for a field named sum on the Map iterator (E0615).',
          fix: r`fn main() {
    let v = [1.0f32, 2.0, 3.0, 4.0];
    let total: f32 = v.chunks_exact(2).map(|c| c[0] + c[1]).sum();
    println!("{total}");
}`,
        },
        quiz: { q: 'Why do several accumulators help a float sum vectorise?', options: ['They use less memory', 'They break the single dependency chain, so additions can run in parallel lanes', 'Floats can’t be added otherwise', 'They avoid bounds checks'], answer: 1, why: 'With one running total, each add waits for the previous one. Independent lanes can be added in parallel, which is what SIMD does.' },
      },
      {
        id: 'perf-engineering',
        title: 'Performance engineering: data layout, branches & inline storage',
        tag: 'cache lines, AoS vs SoA, padding, branchless code, bounds checks, small vectors, inlining',
        official: 'https://nnethercote.github.io/perf-book/',
        intro: 'Most Rust slowdowns are not about clever algorithms. They come from touching too much memory, allocating in hot loops, unpredictable branches, and missed inlining. This lesson puts numbers on data layout, shows the usual fixes, and ends with a measurement workflow you can repeat.',
        points: [
          'The CPU reads memory in 64-byte cache lines. A loop over one field of a large struct drags the whole struct through the cache.',
          'Struct of arrays (SoA) stores each field in its own Vec, so a scan over one field touches only that data. Array of structs (AoS) is better when you always use all the fields together.',
          'Field order, padding and enum size all matter. `size_of` and `#[repr]` show what you are really storing.',
          'Unpredictable branches cost a pipeline flush each time they are mispredicted. Branchless forms (`min`/`max`, arithmetic on bools, `select_unpredictable`) help on random data.',
          'Iterators and `chunks_exact` let the compiler drop bounds checks. Indexing with arbitrary `i` keeps them.',
          'Inline storage (`smallvec`, `arrayvec`, `tinyvec`) avoids heap allocation for short lists. `#[inline]` matters across crate boundaries.',
        ],
        deep: [
          {
            h: 'A measurement workflow',
            table: {
              head: ['Step', 'Tool', 'Question it answers'],
              rows: [
                ['1. Reproduce', 'A realistic input and a release build', 'Is it really slow?'],
                ['2. Profile', 'perf, samply, cargo flamegraph', 'Where is the time going?'],
                ['3. Count', 'Allocation counters, dhat, perf stat (cache misses, branch misses)', 'Why is it slow?'],
                ['4. Change one thing', 'Layout, an allocation, a branch, an algorithm', ''],
                ['5. Benchmark', 'criterion or divan, with black_box', 'Did it help, beyond noise?'],
                ['6. Guard', 'A benchmark in CI, allocation tests', 'Will it stay fast?'],
              ],
            },
            text: [],
          },
          {
            h: 'A criterion benchmark for the layout change (not runnable here)',
            run: false,
            code: r`use criterion::{black_box, criterion_group, criterion_main, Criterion};

fn bench(c: &mut Criterion) {
    let aos = make_aos(100_000);
    let soa = make_soa(100_000);
    c.bench_function("count alive (AoS)", |b| b.iter(|| black_box(&aos).iter().filter(|p| p.alive).count()));
    c.bench_function("count alive (SoA)", |b| b.iter(|| black_box(&soa).alive.iter().filter(|a| **a).count()));
}

criterion_group!(benches, bench);
criterion_main!(benches);`,
            text: ['Typical result: the SoA scan is several times faster, because it reads a fraction of the memory. The exact ratio depends on the struct size and the machine, so measure on yours.'],
          },
        ],
        examples: [
          {
            title: 'Cache lines touched, padding, branchless code and inline storage',
            note: 'Instead of timings (which vary from run to run), this program computes how much memory each layout makes the CPU read, shows padding, checks that a branchless version gives the same answer, and implements a tiny small-vector.',
            code: r`use std::mem::size_of;

#[derive(Clone, Copy)]
struct ParticleAoS { pos: [f32; 3], vel: [f32; 3], mass: f32, id: u64, alive: bool }

struct ParticlesSoA { pos: Vec<[f32; 3]>, vel: Vec<[f32; 3]>, mass: Vec<f32>, id: Vec<u64>, alive: Vec<bool> }

#[allow(dead_code)]
struct Padded { a: u8, b: u64, c: u8 }      // the compiler reorders fields to cut padding
#[allow(dead_code)]
#[repr(C)]
struct PaddedC { a: u8, b: u64, c: u8 }     // repr(C) keeps declaration order

const LINE: usize = 64;
fn lines(bytes: usize) -> usize { bytes.div_ceil(LINE) }

fn count_above_branchy(v: &[i32], t: i32) -> usize {
    let mut n = 0;
    for &x in v { if x > t { n += 1; } }
    n
}
fn count_above_branchless(v: &[i32], t: i32) -> usize { v.iter().map(|&x| (x > t) as usize).sum() }

// A minimal small-vector: inline up to N items, then spill to the heap.
enum SmallVec<const N: usize> { Inline([u32; N], usize), Heap(Vec<u32>) }
impl<const N: usize> SmallVec<N> {
    fn new() -> Self { SmallVec::Inline([0; N], 0) }
    fn push(&mut self, x: u32) {
        match self {
            SmallVec::Inline(buf, len) if *len < N => { buf[*len] = x; *len += 1; }
            SmallVec::Inline(buf, len) => {
                let mut v = buf[..*len].to_vec();
                v.push(x);
                *self = SmallVec::Heap(v);
            }
            SmallVec::Heap(v) => v.push(x),
        }
    }
    fn on_heap(&self) -> bool { matches!(self, SmallVec::Heap(_)) }
}

fn main() {
    let n = 10_000;
    let aos = vec![ParticleAoS { pos: [0.0; 3], vel: [0.0; 3], mass: 1.0, id: 0, alive: true }; n];
    let soa = ParticlesSoA { pos: vec![[0.0; 3]; n], vel: vec![[0.0; 3]; n], mass: vec![1.0; n], id: vec![0; n], alive: vec![true; n] };
    println!("ParticleAoS = {} bytes", size_of::<ParticleAoS>());
    println!("scan 'alive' over AoS touches {} cache lines", lines(n * size_of::<ParticleAoS>()));
    println!("scan 'alive' over SoA touches {} cache lines", lines(soa.alive.len() * size_of::<bool>()));
    println!("alive counts agree: {}", aos.iter().filter(|p| p.alive).count() == soa.alive.iter().filter(|a| **a).count());
    let _ = (&soa.pos, &soa.vel, &soa.mass, &soa.id);

    println!("Padded = {} bytes, PaddedC = {} bytes", size_of::<Padded>(), size_of::<PaddedC>());

    let data: Vec<i32> = (0..1000).map(|i| (i * 7919) % 1000).collect();
    println!("branchy = {}, branchless = {}", count_above_branchy(&data, 500), count_above_branchless(&data, 500));

    let mut sv = SmallVec::<4>::new();
    for i in 0..6 {
        sv.push(i);
        println!("after push {i}: on heap = {}", sv.on_heap());
    }
}`,
            output: r`ParticleAoS = 40 bytes
scan 'alive' over AoS touches 6250 cache lines
scan 'alive' over SoA touches 157 cache lines
alive counts agree: true
Padded = 16 bytes, PaddedC = 24 bytes
branchy = 499, branchless = 499
after push 0: on heap = false
after push 1: on heap = false
after push 2: on heap = false
after push 3: on heap = false
after push 4: on heap = true
after push 5: on heap = true`,
            experiments: [
              { label: 'Store Strings in the small-vector', find: 'sv.push(i);', replace: 'sv.push(i.to_string());', explain: 'SmallVec stores u32 here, so a String is a type mismatch (E0308). Real crates are generic over the item type and use MaybeUninit for the inline buffer.' },
              { label: 'Grow the particle with a big array', find: 'id: u64, alive: bool }', replace: 'id: u64, alive: bool, history: [f32; 32] }', explain: 'Now the AoS literal is missing the history field (E0063). It’s a reminder that every field you add to a hot struct is dragged through the cache on every AoS scan.' },
            ],
          },
        ],
        remember: [
          'Memory moves in 64-byte cache lines; scan only the data you need (SoA for single-field loops).',
          'Check size_of: padding and enum layout can double what you store.',
          'Branchless forms help on unpredictable data; iterators help remove bounds checks.',
          'Profile, count, change one thing, benchmark with criterion, and guard the result in CI.',
        ],
        mistake: {
          bad: r`fn main() {
    let words = vec!["a", "bb", "ccc"];
    let mut total = 0;
    for i in 0..=words.len() {
        total += words[i].len();
    }
    println!("{total}");
}`,
          why: 'Manual index loops are easy to get wrong (here 0..=len reads one past the end and panics) and keep bounds checks in the hot loop. Iterators are both safer and easier to optimise.',
          fix: r`fn main() {
    let words = vec!["a", "bb", "ccc"];
    let total: usize = words.iter().map(|w| w.len()).sum();
    println!("{total}");
}`,
        },
        quiz: { q: 'You loop over only the alive flag of 1 million 48-byte structs. What layout reads the least memory?', options: ['Array of structs', 'Struct of arrays (alive in its own Vec<bool>)', 'A HashMap', 'A linked list'], answer: 1, why: 'With SoA, the scan reads 1 byte per element instead of pulling every 48-byte struct through the cache.' },
      },
      {
        id: 'build-tuning',
        title: 'Linking, LTO, codegen units & binary size',
        tag: 'profiles, opt-level, lto, codegen-units, panic=abort, strip, lld/mold, PGO, cargo-bloat',
        official: 'https://doc.rust-lang.org/cargo/reference/profiles.html',
        intro: 'The same code can produce a 400 KB or a 4 MB binary, and run 10–20% faster or slower, depending on a few lines in Cargo.toml. This lesson explains what each knob does, the trade-off in build time, and how to find what is bloating your binary.',
        points: [
          '`opt-level`: 0 (debug), 1–3 (speed), "s"/"z" (size). Release defaults to 3.',
          '`lto`: link-time optimisation inlines across crates. "thin" is a good default for speed; "fat" does the most work and builds the slowest.',
          '`codegen-units`: the crate is split into this many pieces (16 in release) for parallel builds. Setting 1 gives better optimisation but slower builds.',
          '`panic = "abort"` removes unwinding tables and landing pads: smaller binaries, but no catch_unwind and no Drop on panic.',
          '`strip = true` removes symbols. `debug = "line-tables-only"` keeps useful backtraces cheaply.',
          'Faster linkers (lld is now the default on x86_64 Linux, plus mold) cut incremental build time. PGO and BOLT can add a few more percent for hot services.',
        ],
        deep: [
          {
            h: 'Profiles for common goals',
            lang: 'toml',
            code: r`[profile.release]            # fast and reasonably quick to build
opt-level = 3
lto = "thin"
codegen-units = 16
debug = "line-tables-only"    # readable backtraces, small cost

[profile.dist]                # final artefacts: slowest build, fastest binary
inherits = "release"
lto = "fat"
codegen-units = 1
panic = "abort"
strip = true

[profile.min-size]            # embedded, WASM, tiny CLIs
inherits = "release"
opt-level = "z"
lto = true
codegen-units = 1
panic = "abort"
strip = true

[profile.dev.package."*"]     # optimise dependencies even in debug builds
opt-level = 2`,
            text: ['Build with `cargo build --profile dist`. Custom profiles must say which profile they inherit from.'],
          },
          {
            h: 'Knobs and their trade-offs',
            table: {
              head: ['Setting', 'Runtime speed', 'Binary size', 'Build time'],
              rows: [
                ['lto = "thin"', 'Often faster', 'Usually smaller', 'Somewhat slower'],
                ['lto = "fat" + codegen-units = 1', 'Fastest', 'Smaller', 'Much slower'],
                ['opt-level = "z"', 'Slower', 'Smallest', 'Similar'],
                ['panic = "abort"', 'Same or slightly faster', 'Smaller', 'Similar'],
                ['strip = true', 'Same', 'Much smaller', 'Same'],
                ['PGO (cargo-pgo)', 'Commonly 5–15% faster', 'Similar', 'Two builds plus a profiling run'],
              ],
            },
            text: ['Find what takes the space with `cargo bloat --release --crates` (by crate) or `cargo bloat -n 20` (by function), and `cargo llvm-lines` (which generics expand the most). For WASM, use `twiggy` and `wasm-opt -Oz`.'],
          },
        ],
        examples: [
          {
            title: 'What the build settings look like from inside the program',
            note: 'debug_assertions and overflow checks are on in this debug build. The cold function stays out of the hot path. The panic strategy is visible through cfg!.',
            code: r`#[cold]
#[inline(never)]
fn fail(code: u32) -> ! {
    panic!("fatal error {code}")
}

#[inline]
fn checked_div(a: u32, b: u32) -> u32 {
    if b == 0 { fail(1) }   // the unlikely path lives in a separate cold function
    a / b
}

fn main() {
    std::panic::set_hook(Box::new(|_| {}));   // keep the demo output quiet

    println!("debug_assertions: {}", cfg!(debug_assertions));
    println!("panic = unwind: {}", cfg!(panic = "unwind"));

    let r = std::panic::catch_unwind(|| {
        let x: u8 = std::hint::black_box(255);
        x + 1
    });
    println!("u8 overflow here: {}", if r.is_err() { "panics (overflow checks on)" } else { "wraps (overflow checks off)" });

    println!("10 / 2 = {}", checked_div(10, 2));
    println!("target: {}-{}", std::env::consts::ARCH, std::env::consts::OS);
}`,
            output: r`debug_assertions: true
panic = unwind: true
u8 overflow here: panics (overflow checks on)
10 / 2 = 5
target: x86_64-linux`,
            experiments: [
              { label: 'Return normally from a never-returning fn', find: '    panic!("fatal error {code}")\n}', replace: '    println!("fatal error {code}")\n}', explain: 'fail promises -> ! (it never returns), but println! returns (). The compiler rejects the mismatch (E0308), and that promise is what lets callers treat fail(1) as a dead end.' },
              { label: 'Take the cold path', find: 'checked_div(10, 2)', replace: 'checked_div(10, 0)', explain: 'b == 0 calls the cold function, which panics. With panic = "abort" in Cargo.toml the process would end at once instead of unwinding.' },
            ],
          },
        ],
        remember: [
          'lto = "thin" for speed; lto = "fat" + codegen-units = 1 for final builds.',
          'opt-level = "z" + panic = "abort" + strip for the smallest binaries.',
          'debug = "line-tables-only" keeps backtraces cheaply in release builds.',
          'Find bloat with cargo bloat and cargo llvm-lines before changing settings.',
        ],
        mistake: {
          bad: r`fn main() {
    let big: u8 = 200;
    let doubled: u8 = big * 2;
    println!("{doubled}");
}`,
          why: 'With constant values the compiler sees the overflow at compile time and rejects it (arithmetic_overflow is deny-by-default). With runtime values it would panic in debug and silently wrap in release, so say what you mean.',
          fix: r`fn main() {
    let big: u8 = 200;
    let doubled = big.checked_mul(2);
    let wrapped = big.wrapping_mul(2);
    let saturated = big.saturating_mul(2);
    println!("{:?} {} {}", doubled, wrapped, saturated);
}`,
        },
        quiz: { q: 'Which setting most directly trades longer builds for better cross-crate inlining?', options: ['strip = true', 'lto = "fat"', 'debug = true', 'opt-level = 0'], answer: 1, why: 'Link-time optimisation lets LLVM inline and optimise across crate boundaries, at the cost of a slower final link.' },
      },
      {
        id: 'ffi-unwind',
        title: 'Panics, unwinding & FFI boundaries',
        tag: 'extern "C" aborts on panic, "C-unwind", catch_unwind, UnwindSafe, panic=abort, C++ exceptions',
        official: 'https://doc.rust-lang.org/nomicon/ffi.html#ffi-and-unwinding',
        intro: 'A panic unwinds the stack and runs destructors until something catches it. Letting that unwinding cross into C or C++ frames used to be undefined behaviour. Today the rules are clear: an `extern "C"` function aborts the process if a panic tries to escape it, and `extern "C-unwind"` lets unwinding cross on purpose.',
        points: [
          'Since Rust 1.81, a panic that reaches the edge of an `extern "C" fn` aborts the process instead of causing undefined behaviour.',
          '`extern "C-unwind"` (stable since 1.71) allows Rust panics and C++ exceptions to unwind through the boundary when both sides expect it.',
          'At a C API boundary, wrap the body in `std::panic::catch_unwind` and turn a panic into an error code.',
          '`catch_unwind` requires `UnwindSafe` closures. `&mut` captures aren’t, so wrap them in `AssertUnwindSafe` when you know broken state won’t be observed.',
          '`catch_unwind` does nothing when the crate is built with `panic = "abort"`; the process just ends.',
          'C++ exceptions entering Rust through `"C-unwind"` run Rust destructors, but `catch_unwind` can’t catch them as values. Catch them on the C++ side.',
        ],
        deep: [
          {
            h: 'Who can unwind through what',
            table: {
              head: ['Function ABI', 'Rust panic escapes it', 'Foreign exception enters it'],
              rows: [
                ['extern "Rust" (default)', 'Unwinds normally', 'Not applicable'],
                ['extern "C"', 'Process aborts (since 1.81)', 'Undefined behaviour, so don’t'],
                ['extern "C-unwind"', 'Unwinds into the caller', 'Unwinds through Rust and runs destructors'],
                ['Any ABI with panic = "abort"', 'Process aborts', 'Process aborts'],
              ],
            },
            text: [],
          },
          {
            h: 'The C++ side',
            lang: 'cpp',
            code: r`// C++ calling a Rust function declared extern "C-unwind":
extern "C" int rust_parse(const char* s);    // Rust guarantees no unwinding (catches panics)
extern "C" int rust_may_throw(int x);        // declared "C-unwind" on the Rust side

int main() {
    if (rust_parse("8080") < 0) { /* error code, never an exception */ }
    try {
        rust_may_throw(-1);     // a Rust panic unwinds through C++ frames here
    } catch (...) {
        // a Rust panic is a foreign exception to C++: catch(...) sees it; then rethrow or terminate
        throw;
    }
}`,
            text: ['The safest rule for public C APIs is still: never let anything unwind across the boundary. Catch everything on your side and return error codes.'],
          },
        ],
        examples: [
          {
            title: 'Error codes at a C boundary, and unwinding on purpose',
            note: 'parse_port is a C-ABI function that never lets a panic escape. may_unwind uses "C-unwind", so its panic can be caught by the Rust caller. The last part shows AssertUnwindSafe.',
            code: r`use std::panic::{self, AssertUnwindSafe};

extern "C" fn parse_port(ptr: *const u8, len: usize) -> i32 {
    let result = panic::catch_unwind(|| {
        // SAFETY: the caller passes a valid pointer to len bytes.
        let bytes = unsafe { std::slice::from_raw_parts(ptr, len) };
        let s = std::str::from_utf8(bytes).expect("not UTF-8");
        s.trim().parse::<u16>().expect("not a port number") as i32
    });
    result.unwrap_or(-1)   // a panic becomes an error code, never an unwind into C
}

extern "C-unwind" fn may_unwind(x: i32) -> i32 {
    if x < 0 { panic!("negative input: {x}"); }
    x * 2
}

fn main() {
    panic::set_hook(Box::new(|_| {}));   // silence the default panic messages

    for input in ["8080", "  443 ", "http", "99999"] {
        println!("{:?} -> {}", input, parse_port(input.as_ptr(), input.len()));
    }

    println!("may_unwind(21) = {}", may_unwind(21));
    match panic::catch_unwind(|| may_unwind(-5)) {
        Ok(v) => println!("value {v}"),
        Err(e) => println!("caught across C-unwind: {}", e.downcast_ref::<String>().unwrap()),
    }

    let mut counter = 0;
    let r = panic::catch_unwind(AssertUnwindSafe(|| { counter += 1; panic!("boom") }));
    println!("AssertUnwindSafe: counter = {counter}, caught = {}", r.is_err());
}`,
            output: r`"8080" -> 8080
"  443 " -> 443
"http" -> -1
"99999" -> -1
may_unwind(21) = 42
caught across C-unwind: negative input: -5
AssertUnwindSafe: counter = 1, caught = true`,
            experiments: [
              { label: 'Let a panic escape extern "C"', find: 'extern "C-unwind" fn may_unwind', replace: 'extern "C" fn may_unwind', explain: 'Now the panic reaches the edge of an extern "C" function. Rust doesn’t unwind into the caller; it aborts the whole process (“panic in a function that cannot unwind”), and catch_unwind never gets a chance.' },
              { label: 'Drop AssertUnwindSafe', find: 'panic::catch_unwind(AssertUnwindSafe(|| { counter += 1; panic!("boom") }))', replace: 'panic::catch_unwind(|| { counter += 1; panic!("boom") })', explain: 'The closure captures &mut counter, which isn’t UnwindSafe: after a panic it might be left half-updated. The compiler asks you to opt in explicitly (E0277).' },
            ],
          },
        ],
        remember: [
          'A panic escaping extern "C" aborts the process; extern "C-unwind" allows deliberate unwinding.',
          'Public C APIs: catch_unwind inside, return error codes outside.',
          '&mut captures need AssertUnwindSafe to be used in catch_unwind.',
          'With panic = "abort", catch_unwind can’t catch anything.',
        ],
        mistake: {
          bad: r`use std::panic;

fn main() {
    let mut log = Vec::new();
    let r = panic::catch_unwind(|| {
        log.push("start");
        panic!("failed");
    });
    println!("{} {:?}", r.is_err(), log);
}`,
          why: 'The closure mutably borrows log, and &mut Vec isn’t UnwindSafe, so catch_unwind rejects it (E0277). You must state that observing log after a panic is acceptable.',
          fix: r`use std::panic::{self, AssertUnwindSafe};

fn main() {
    panic::set_hook(Box::new(|_| {}));
    let mut log = Vec::new();
    let r = panic::catch_unwind(AssertUnwindSafe(|| {
        log.push("start");
        panic!("failed");
    }));
    println!("{} {:?}", r.is_err(), log);
}`,
        },
        quiz: { q: 'Since Rust 1.81, what happens when a Rust panic reaches the edge of an extern "C" function?', options: ['Undefined behaviour', 'It unwinds into the C caller', 'The process aborts', 'It is silently ignored'], answer: 2, why: 'extern "C" functions are marked as non-unwinding, so a panic that reaches the boundary aborts the process. Use "C-unwind" to allow unwinding.' },
      },
      {
        id: 'zero-copy',
        title: 'Zero-copy parsing: slices, Cow, nom & bytes',
        tag: 'borrowing from the input, Cow for escapes, parser combinators, shared buffers, serde borrow',
        official: 'https://docs.rs/nom/latest/nom/',
        intro: 'A zero-copy parser returns pieces of its input instead of new Strings. Lifetimes make that safe: the parsed records simply can’t outlive the buffer. Combine slices with `Cow` (copy only when you must, for example to unescape) and reference-counted buffers (`bytes::Bytes`), and parsing allocates almost nothing.',
        points: [
          'Return `&\'a str` and `&\'a [u8]` that point into the input; the lifetime ties the output to the buffer.',
          '`Cow<\'a, str>` is borrowed in the common case and owned only when the value must change (escapes, normalisation).',
          'Parser combinators (nom, winnow) build parsers from small functions with the shape `fn(input) -> Result<(rest, output)>`.',
          '`bytes::Bytes` is a reference-counted buffer. `slice(a..b)` is O(1) and shares the memory, which is ideal for network protocols.',
          'serde can borrow too: `#[serde(borrow)] name: &\'a str` or `Cow<\'a, str>` with `serde_json::from_str`.',
          'The cost: borrowed results can’t outlive the buffer. Convert to owned (`.into_owned()`, `.to_string()`) at the boundary where data must persist.',
        ],
        deep: [
          {
            h: 'The same parser with nom (not runnable here)',
            run: false,
            code: r`use nom::{bytes::complete::{tag, take_while1}, character::complete::char, sequence::separated_pair, IResult, Parser};

fn key(i: &str) -> IResult<&str, &str> {
    take_while1(|c: char| c.is_ascii_alphanumeric() || c == '_')(i)
}

fn pair(i: &str) -> IResult<&str, (&str, &str)> {
    separated_pair(key, char('='), take_while1(|c| c != ';')).parse(i)
}

fn main() {
    let (rest, (k, v)) = pair("name=ferris;rest").unwrap();
    assert_eq!((k, v, rest), ("name", "ferris", ";rest"));   // no allocation anywhere
}`,
            text: [],
          },
          {
            h: 'Owned vs borrowed results',
            table: {
              head: ['Output type', 'Allocates?', 'Outlives input?', 'Use when'],
              rows: [
                ['String / Vec<u8>', 'Yes, per field', 'Yes', 'Data is stored long-term'],
                ['&\'a str / &\'a [u8]', 'No', 'No', 'Processing in place'],
                ['Cow<\'a, str>', 'Only if modified', 'Only after into_owned()', 'Mostly clean input with rare escapes'],
                ['bytes::Bytes slices', 'No (shared refcount)', 'Yes', 'Network buffers handed between tasks'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Hand-made combinators, Cow values and a shared byte buffer',
            note: 'Records borrow keys straight from the input; a value is copied only if it contains an escape. Bytes-style slices share one buffer through Arc.',
            code: r`use std::borrow::Cow;
use std::sync::Arc;

#[derive(Debug)]
struct Record<'a> { key: &'a str, value: Cow<'a, str> }

type PResult<'a, T> = Option<(T, &'a str)>;

fn take_while1<'a>(p: impl Fn(char) -> bool) -> impl Fn(&'a str) -> PResult<'a, &'a str> {
    move |i| {
        let end = i.find(|c: char| !p(c)).unwrap_or(i.len());
        if end == 0 { None } else { Some((&i[..end], &i[end..])) }
    }
}

fn unescape(s: &str) -> Cow<'_, str> {
    if s.contains("\\n") { Cow::Owned(s.replace("\\n", "\n")) } else { Cow::Borrowed(s) }
}

fn record(i: &str) -> PResult<'_, Record<'_>> {
    let (key, i) = take_while1(|c| c.is_ascii_alphanumeric() || c == '_')(i)?;
    let i = i.strip_prefix('=')?;
    let (raw, i) = take_while1(|c| c != ';')(i)?;
    let i = i.strip_prefix(';').unwrap_or(i);
    Some((Record { key, value: unescape(raw) }, i))
}

#[derive(Clone)]
struct Bytes { buf: Arc<[u8]>, start: usize, end: usize }
impl Bytes {
    fn new(v: Vec<u8>) -> Self { let end = v.len(); Bytes { buf: v.into(), start: 0, end } }
    fn slice(&self, a: usize, b: usize) -> Bytes { Bytes { buf: self.buf.clone(), start: self.start + a, end: self.start + b } }
    fn as_slice(&self) -> &[u8] { &self.buf[self.start..self.end] }
}

fn main() {
    let input = String::from("name=ferris;greeting=hi\\nthere;lang=rust");
    let mut rest = input.as_str();
    let mut records = Vec::new();
    while let Some((rec, r)) = record(rest) { records.push(rec); rest = r; }
    for r in &records {
        let kind = match r.value { Cow::Borrowed(_) => "borrowed", Cow::Owned(_) => "owned" };
        println!("{:<9} {:<8} {:?}", r.key, kind, r.value);
    }

    let packet = Bytes::new(b"HDR1payload-bytes".to_vec());
    let header = packet.slice(0, 4);
    let body = packet.slice(4, 11);
    println!("header {:?}, body {:?}", std::str::from_utf8(header.as_slice()).unwrap(), std::str::from_utf8(body.as_slice()).unwrap());
    println!("one buffer, {} handles", Arc::strong_count(&packet.buf));
}`,
            output: r`name      borrowed "ferris"
greeting  owned    "hi\nthere"
lang      borrowed "rust"
header "HDR1", body "payload"
one buffer, 3 handles`,
            experiments: [
              { label: 'Drop the input while records borrow it', find: '    for r in &records {', replace: '    drop(input);\n    for r in &records {', explain: 'Every key points into input, so it can’t be dropped while records is still used (E0505). Zero-copy results must stay inside the buffer’s lifetime.' },
              { label: 'Make the value a plain &str', find: "struct Record<'a> { key: &'a str, value: Cow<'a, str> }", replace: "struct Record<'a> { key: &'a str, value: &'a str }", explain: 'unescape returns a Cow because the escaped case needs a new String. A plain &str can’t hold that owned value (E0308), which is exactly the job Cow does.' },
            ],
          },
        ],
        remember: [
          'Zero-copy = outputs borrow the input; the lifetime keeps them from outliving it.',
          'Cow<\'a, str>: borrowed by default, owned only when the value changes.',
          'Combinators have the shape fn(input) -> Option/Result<(output, rest)>.',
          'Shared buffers (bytes::Bytes) slice in O(1) and can move between threads and tasks.',
        ],
        mistake: {
          bad: r`fn first_field(line: String) -> &str {
    line.split(',').next().unwrap_or("")
}

fn main() {
    println!("{}", first_field(String::from("a,b,c")));
}`,
          why: 'The function takes ownership of line and frees it on return, so a slice into it would dangle. There is no input lifetime to borrow from (E0106).',
          fix: r`fn first_field(line: &str) -> &str {
    line.split(',').next().unwrap_or("")
}

fn main() {
    let line = String::from("a,b,c");
    println!("{}", first_field(&line));
}`,
        },
        quiz: { q: 'When does a Cow<\'a, str> returned by a parser allocate?', options: ['Always', 'Never', 'Only when the value had to be changed, for example unescaped', 'Only in debug builds'], answer: 2, why: 'Cow::Borrowed points into the input; Cow::Owned is created only for the values that needed modification.' },
      },
      {
        id: 'security-supply-chain',
        title: 'Security: auditing unsafe & the supply chain',
        tag: 'SAFETY comments, cargo-audit, cargo-deny, cargo-vet, cargo-geiger, checked arithmetic, constant-time comparison',
        official: 'https://rustsec.org/',
        intro: 'Safe Rust removes whole classes of memory bugs, but not logic bugs, malicious dependencies, integer overflow in release builds, or mistakes inside `unsafe`. Secure Rust work comes down to auditing the unsafe code you have, controlling which crates you trust, and coding defensively at the edges where input enters.',
        points: [
          'Every `unsafe` block should have a `// SAFETY:` comment saying which invariant holds. Clippy’s `undocumented_unsafe_blocks` lint enforces it.',
          'Prefer a safe API whenever one exists (`split_first_chunk`, `from_le_bytes`, `get()`). Fewer unsafe blocks mean less to audit.',
          '`cargo audit` checks Cargo.lock against the RustSec advisory database. `cargo deny` also checks licences, banned crates and duplicate versions.',
          '`cargo vet` and `cargo crev` record who reviewed which dependency version. `cargo geiger` counts unsafe code in the dependency tree.',
          'Integer overflow wraps silently in release builds. Use `checked_*` or `saturating_*` for sizes and lengths that come from input.',
          'Compare secrets in constant time, keep secrets in zeroizing types, and fuzz every parser that sees untrusted bytes.',
        ],
        deep: [
          {
            h: 'Supply-chain tools',
            table: {
              head: ['Tool', 'Checks', 'Run it'],
              rows: [
                ['cargo audit', 'Known vulnerabilities (RustSec) in Cargo.lock', 'In CI on every PR, and daily'],
                ['cargo deny', 'Advisories, licences, banned and duplicate crates, sources', 'In CI with a deny.toml'],
                ['cargo vet', 'That each dependency version was reviewed by someone you trust', 'When adding or updating crates'],
                ['cargo geiger', 'How much unsafe code each dependency contains', 'When evaluating a crate'],
                ['cargo semver-checks', 'Breaking API changes before you publish', 'Before a release'],
                ['Miri, sanitizers, cargo fuzz', 'UB, memory errors, crashes on hostile input', 'On unsafe code and parsers'],
              ],
            },
            text: [],
          },
          {
            h: 'A starter deny.toml',
            lang: 'toml',
            code: r`[advisories]
yanked = "deny"

[licenses]
allow = ["MIT", "Apache-2.0", "BSD-3-Clause", "ISC", "Unicode-3.0"]

[bans]
multiple-versions = "warn"
deny = [{ name = "openssl", reason = "use rustls" }]

[sources]
unknown-registry = "deny"
unknown-git = "deny"`,
            text: ['Also pin your toolchain (rust-toolchain.toml), commit Cargo.lock for binaries, enable crates.io trusted publishing for your own crates, and treat build.rs and proc macros as code that runs on your machine.'],
          },
        ],
        examples: [
          {
            title: 'Audit-friendly code at the edges',
            note: 'An unsafe header split with its SAFETY reasoning next to the safe equivalent, overflow-checked size calculations, and a constant-time comparison.',
            code: r`/// Splits a packet into a 4-byte header and the body, without copying.
fn split_header(buf: &[u8]) -> Option<(&[u8; 4], &[u8])> {
    if buf.len() < 4 { return None; }
    // SAFETY: buf has at least 4 bytes (checked above), and [u8; 4] has alignment 1,
    // so the pointer cast is in bounds and aligned. The borrow keeps buf alive.
    let header = unsafe { &*(buf.as_ptr() as *const [u8; 4]) };
    Some((header, &buf[4..]))
}

/// The same thing with no unsafe at all: what an auditor will suggest.
fn split_header_safe(buf: &[u8]) -> Option<(&[u8; 4], &[u8])> {
    buf.split_first_chunk::<4>()
}

/// Sizes from untrusted input: overflow must be an error, not a silent wrap.
fn alloc_size(count: usize, elem: usize) -> Option<usize> {
    count.checked_mul(elem)?.checked_add(16)
}

/// Compares secrets without stopping at the first difference (no timing leak).
fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() { return false; }
    a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

fn main() {
    let packet = b"RUSTpayload";
    println!("{:?}", split_header(packet).map(|(h, b)| (h, b.len())));
    println!("same as safe version: {}", split_header(packet) == split_header_safe(packet));
    println!("too short: {:?}", split_header(b"RU"));

    println!("size(1000, 8) = {:?}", alloc_size(1000, 8));
    println!("size(huge)    = {:?}", alloc_size(usize::MAX / 2, 4));

    println!("ct_eq(token, token) = {}", ct_eq(b"s3cret-token", b"s3cret-token"));
    println!("ct_eq(token, guess) = {}", ct_eq(b"s3cret-token", b"s3cret-tokex"));
}`,
            output: r`Some(([82, 85, 83, 84], 7))
same as safe version: true
too short: None
size(1000, 8) = Some(8016)
size(huge)    = None
ct_eq(token, token) = true
ct_eq(token, guess) = false`,
            experiments: [
              { label: 'Remove the unsafe block', find: 'let header = unsafe { &*(buf.as_ptr() as *const [u8; 4]) };', replace: 'let header = &*(buf.as_ptr() as *const [u8; 4]);', explain: 'Dereferencing a raw pointer is only allowed inside unsafe (E0133). That keyword is exactly what an auditor greps for, so keep unsafe blocks small and documented.' },
              { label: 'Use unchecked arithmetic', find: 'count.checked_mul(elem)?.checked_add(16)', replace: 'Some(count * elem + 16)', explain: 'In this debug build the huge multiplication panics with “attempt to multiply with overflow”. In a release build it would silently wrap to a small number, a classic source of undersized buffers.' },
            ],
          },
        ],
        remember: [
          'Each unsafe block gets a SAFETY comment; prefer a safe API when one exists.',
          'cargo audit + cargo deny in CI; cargo vet for reviewed dependencies.',
          'Use checked or saturating arithmetic for sizes from untrusted input: release builds wrap silently.',
          'Fuzz parsers, compare secrets in constant time, and treat build.rs and proc macros as code you run.',
        ],
        mistake: {
          bad: r`fn read_u32(buf: &[u8]) -> u32 {
    let p = buf.as_ptr() as *const u32;
    *p
}

fn main() {
    println!("{}", read_u32(&[1, 0, 0, 0]));
}`,
          why: 'Dereferencing a raw pointer needs unsafe (E0133). And even with unsafe this would be wrong: buf may be shorter than 4 bytes or misaligned for u32. The safe API does it correctly.',
          fix: r`fn read_u32(buf: &[u8]) -> Option<u32> {
    let bytes: [u8; 4] = buf.get(..4)?.try_into().ok()?;
    Some(u32::from_le_bytes(bytes))
}

fn main() {
    println!("{:?} {:?}", read_u32(&[1, 0, 0, 0]), read_u32(&[1]));
}`,
        },
        quiz: { q: 'What does cargo audit check?', options: ['Code formatting', 'Cargo.lock against the RustSec database of known vulnerabilities', 'Unsafe blocks for UB', 'Licences only'], answer: 1, why: 'cargo audit compares your locked dependency versions with published advisories. cargo deny adds licence, ban and source checks.' },
      },
      {
        id: 'rust-kernel',
        title: 'Rust in the Linux kernel',
        tag: 'kernel crate, no panics, fallible allocation, pinned init, error codes, drivers',
        official: 'https://rust-for-linux.com/',
        intro: 'Linux has accepted Rust code since version 6.1 (December 2022). Kernel Rust is still Rust, but without std, with an allocator that can fail, error codes instead of panics, and safe wrappers around C APIs in the `kernel` crate. It is a demanding, real-world example of how Rust abstractions map onto a large C codebase.',
        points: [
          'Kernel code builds on `core` and `alloc` plus the `kernel` crate, which wraps C APIs (locks, devices, files, networking) in safe types.',
          'Panics are unacceptable in most kernel paths. Allocation is fallible (`KBox::new(x, GFP_KERNEL)?`), and errors are `Result<T, Error>` mapped to `-ENOMEM`, `-EINVAL` and so on.',
          'Many kernel objects can’t move once initialised (lists, locks), so the kernel crate uses pinned initialisation (`pin_init!`, `try_pin_init!`).',
          'Bindings to C are generated with bindgen; the safe wrappers carry the SAFETY reasoning so drivers don’t need unsafe.',
          'Rust users in mainline include network PHY drivers, the DRM panic QR-code screen, null-block and NVMe reference drivers, and Android’s Binder rewrite. GPU drivers such as Nova (NVIDIA) and Asahi (Apple) are in progress.',
          'The kernel builds with a pinned minimum Rust version and uses some unstable features, which is why it tracks rustc closely.',
        ],
        deep: [
          {
            h: 'What a minimal kernel module looks like (not runnable here)',
            run: false,
            code: r`// SPDX-License-Identifier: GPL-2.0
use kernel::prelude::*;

module! {
    type: RustHello,
    name: "rust_hello",
    authors: ["You"],
    description: "Hello from Rust",
    license: "GPL",
}

struct RustHello { numbers: KVec<i32> }

impl kernel::Module for RustHello {
    fn init(_module: &'static ThisModule) -> Result<Self> {
        pr_info!("Rust hello (init)\n");
        let mut numbers = KVec::new();
        numbers.push(72, GFP_KERNEL)?;   // allocation can fail: propagate -ENOMEM
        Ok(RustHello { numbers })
    }
}

impl Drop for RustHello {
    fn drop(&mut self) { pr_info!("Rust hello (exit): {:?}\n", self.numbers); }
}`,
            text: [],
          },
          {
            h: 'Userspace habits vs kernel habits',
            table: {
              head: ['Userspace Rust', 'Kernel Rust'],
              rows: [
                ['`Vec::push` (aborts on OOM)', '`KVec::push(x, GFP_KERNEL)?` (returns an error)'],
                ['`panic!` / `unwrap()` on bad input', 'Return `Err(EINVAL)`; panics are reserved for real bugs'],
                ['`std::sync::Mutex`', '`kernel::sync::Mutex` via `new_mutex!`, pinned'],
                ['`println!`', '`pr_info!`, `pr_err!`, `dev_info!`'],
                ['`std::io::Error`', '`kernel::error::Error` (errno codes)'],
                ['Threads', 'Workqueues, kthreads, IRQ handlers'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Kernel-style error handling in userspace',
            note: 'Fallible allocation with try_reserve, errno-style error codes, and conversion at the C boundary: the habits kernel Rust insists on, shown with std.',
            code: r`#[derive(Debug, Clone, Copy, PartialEq)]
struct Error(i32);
const ENOMEM: Error = Error(-12);
const EINVAL: Error = Error(-22);
type KResult<T> = Result<T, Error>;

fn make_buffer(n: usize) -> KResult<Vec<u8>> {
    let mut v = Vec::new();
    v.try_reserve_exact(n).map_err(|_| ENOMEM)?;   // fails instead of aborting
    v.resize(n, 0);
    Ok(v)
}

fn set_mode(m: u32) -> KResult<&'static str> {
    match m { 0 => Ok("off"), 1 => Ok("on"), _ => Err(EINVAL) }
}

// What a C caller sees: 0 on success, a negative errno on failure.
fn to_errno<T>(r: KResult<T>) -> i32 { match r { Ok(_) => 0, Err(e) => e.0 } }

fn main() {
    let b = make_buffer(64);
    println!("make_buffer(64): len = {:?}", b.as_ref().map(|v| v.len()));
    println!("make_buffer(huge) -> errno {}", to_errno(make_buffer(usize::MAX)));
    println!("set_mode(1) = {:?}", set_mode(1));
    println!("set_mode(7) -> errno {}", to_errno(set_mode(7)));
}`,
            output: r`make_buffer(64): len = Ok(64)
make_buffer(huge) -> errno -12
set_mode(1) = Ok("on")
set_mode(7) -> errno -22`,
            experiments: [
              { label: 'Use ? without converting the error', find: 'v.try_reserve_exact(n).map_err(|_| ENOMEM)?;', replace: 'v.try_reserve_exact(n)?;', explain: '? needs From<TryReserveError> for Error, and there isn’t one (E0277). Kernel code maps every error to an errno explicitly, just like this map_err.' },
              { label: 'Use the infallible API', find: 'v.try_reserve_exact(n).map_err(|_| ENOMEM)?;', replace: 'v.reserve_exact(n);', explain: 'reserve_exact can’t report failure, so the huge request panics with “capacity overflow”. In the kernel that would be a crash, which is why the kernel’s collections only offer fallible allocation.' },
            ],
          },
        ],
        remember: [
          'Kernel Rust = core + alloc + the kernel crate; no std.',
          'Allocation is fallible and errors are errno-style Results; panics are for real bugs only.',
          'Kernel objects that must not move use pinned initialisation (pin_init!).',
          'Safe wrappers in the kernel crate hold the unsafe code, so drivers can stay safe.',
        ],
        mistake: {
          bad: r`#[derive(Debug)]
struct Error(i32);

fn parse(n: &str) -> Result<u32, Error> {
    let v = n.parse::<u32>()?;
    Ok(v)
}

fn main() {
    println!("{:?}", parse("7"));
}`,
          why: '? converts errors with From, and there is no From<ParseIntError> for Error (E0277). Kernel-style code maps errors explicitly to errno values.',
          fix: r`#[derive(Debug)]
struct Error(i32);
const EINVAL: Error = Error(-22);

fn parse(n: &str) -> Result<u32, Error> {
    let v = n.parse::<u32>().map_err(|_| EINVAL)?;
    Ok(v)
}

fn main() {
    println!("{:?} {:?}", parse("7"), parse("x"));
}`,
        },
        quiz: { q: 'How does kernel Rust handle running out of memory when growing a vector?', options: ['It panics', 'Allocation returns an error that is propagated (e.g. -ENOMEM)', 'It retries forever', 'It uses swap'], answer: 1, why: 'Kernel collections take allocation flags and return Result, so out-of-memory becomes an error the caller handles.' },
      },
    ],
  },
];
