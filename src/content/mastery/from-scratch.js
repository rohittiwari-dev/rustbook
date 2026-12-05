// Mastery: build it from scratch. A thread pool and channel, a bytecode compiler and VM,
// an LSM storage engine, an HTTP/1.1 parser and server, and large-codebase architecture.
const r = String.raw;

export const partsMasteryBuild = [
  {
    part: 'Mastery: build it from scratch',
    lessons: [
      {
        id: 'thread-pool-channel',
        title: 'A thread pool and a channel from scratch',
        tag: 'Mutex + Condvar, MPMC channel, disconnection, boxed jobs, graceful shutdown',
        official: 'https://doc.rust-lang.org/book/ch21-02-multithreaded.html',
        intro: 'Thread pools and channels feel like magic until you build them. With a Mutex, a Condvar and a VecDeque you can write a working multi-producer, multi-consumer channel in about forty lines, and a thread pool on top of it in twenty more. Along the way you meet the real design questions: disconnection, shutdown and Send bounds.',
        points: [
          'A Condvar lets threads sleep until another thread signals that something changed. Always re-check the condition in a loop, because wake-ups can be spurious.',
          'The channel tracks how many senders are alive. When the last one drops, receivers wake up and get `None`, which is how workers learn to stop.',
          'Jobs are `Box<dyn FnOnce() + Send + \'static>`: any closure that can move to another thread and owns its data.',
          'Graceful shutdown: drop the sender, then join every worker so queued jobs finish first.',
          'Production versions (crossbeam-channel, flume, rayon, tokio’s blocking pool) add lock-free queues, bounded capacity, select and work stealing, but the shape is the same.',
          'Panics inside a job poison nothing in this design, but a real pool should catch them so a worker thread isn’t lost.',
        ],
        deep: [
          {
            h: 'Design choices in real libraries',
            table: {
              head: ['Question', 'This lesson', 'crossbeam / flume', 'rayon'],
              rows: [
                ['Queue', 'Mutex<VecDeque>', 'Lock-free segments or arrays', 'Per-thread deques with work stealing'],
                ['Bounded?', 'No', 'bounded(n) or unbounded()', 'Not applicable'],
                ['Disconnection', 'Count senders', 'Senders and receivers counted', 'Scope ends'],
                ['Blocking wait', 'Condvar', 'Parking with backoff', 'Workers sleep when idle'],
                ['select over channels', 'No', 'select! macro', 'Not applicable'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'MPMC channel + thread pool + graceful shutdown',
            note: 'Four workers compute factorials sent as jobs and send results back through a second channel. Dropping the pool waits for every job to finish.',
            code: r`use std::collections::VecDeque;
use std::sync::{Arc, Condvar, Mutex};
use std::thread;

struct Inner<T> { queue: VecDeque<T>, senders: usize }
struct Shared<T> { inner: Mutex<Inner<T>>, available: Condvar }

pub struct Sender<T> { shared: Arc<Shared<T>> }
pub struct Receiver<T> { shared: Arc<Shared<T>> }

pub fn channel<T>() -> (Sender<T>, Receiver<T>) {
    let shared = Arc::new(Shared { inner: Mutex::new(Inner { queue: VecDeque::new(), senders: 1 }), available: Condvar::new() });
    (Sender { shared: shared.clone() }, Receiver { shared })
}

impl<T> Sender<T> {
    pub fn send(&self, t: T) {
        self.shared.inner.lock().unwrap().queue.push_back(t);
        self.shared.available.notify_one();
    }
}
impl<T> Clone for Sender<T> {
    fn clone(&self) -> Self {
        self.shared.inner.lock().unwrap().senders += 1;
        Sender { shared: self.shared.clone() }
    }
}
impl<T> Drop for Sender<T> {
    fn drop(&mut self) {
        let mut g = self.shared.inner.lock().unwrap();
        g.senders -= 1;
        if g.senders == 0 { self.shared.available.notify_all(); }   // wake receivers so they see the hang-up
    }
}

impl<T> Receiver<T> {
    pub fn recv(&self) -> Option<T> {
        let mut g = self.shared.inner.lock().unwrap();
        loop {
            if let Some(t) = g.queue.pop_front() { return Some(t); }
            if g.senders == 0 { return None; }
            g = self.shared.available.wait(g).unwrap();
        }
    }
}
impl<T> Clone for Receiver<T> {
    fn clone(&self) -> Self { Receiver { shared: self.shared.clone() } }
}

type Job = Box<dyn FnOnce() + Send + 'static>;

pub struct ThreadPool { workers: Vec<thread::JoinHandle<()>>, sender: Option<Sender<Job>> }
impl ThreadPool {
    pub fn new(n: usize) -> Self {
        let (tx, rx) = channel::<Job>();
        let workers = (0..n).map(|_| {
            let rx = rx.clone();
            thread::spawn(move || while let Some(job) = rx.recv() { job() })
        }).collect();
        ThreadPool { workers, sender: Some(tx) }
    }
    pub fn execute(&self, f: impl FnOnce() + Send + 'static) {
        self.sender.as_ref().unwrap().send(Box::new(f));
    }
}
impl Drop for ThreadPool {
    fn drop(&mut self) {
        drop(self.sender.take());                 // hang up: workers exit after the queue drains
        for w in self.workers.drain(..) { w.join().unwrap(); }
    }
}

fn main() {
    let (tx, rx) = channel();
    {
        let pool = ThreadPool::new(4);
        for i in 1..=8u64 {
            let tx = tx.clone();
            pool.execute(move || {
                let f: u64 = (1..=i).product();
                tx.send((i, f));
            });
        }
    } // pool dropped here: waits for all jobs
    drop(tx);
    let mut results: Vec<(u64, u64)> = std::iter::from_fn(|| rx.recv()).collect();
    results.sort();
    for (i, f) in results { println!("{i}! = {f}"); }
}`,
            output: r`1! = 1
2! = 2
3! = 6
4! = 24
5! = 120
6! = 720
7! = 5040
8! = 40320`,
            experiments: [
              { label: 'Let a job borrow instead of move', find: 'pool.execute(move || {', replace: 'pool.execute(|| {', explain: 'Without move, the closure borrows tx and i from the loop, but jobs must be \'static because they run on other threads later. The compiler refuses (E0373).' },
              { label: 'Drop the Send bound on jobs', find: "type Job = Box<dyn FnOnce() + Send + 'static>;", replace: "type Job = Box<dyn FnOnce() + 'static>;", explain: 'thread::spawn needs everything the worker owns to be Send. A receiver of non-Send jobs can’t move to a worker thread (E0277). Send is what stops an Rc from sneaking across threads.' },
            ],
          },
        ],
        remember: [
          'Condvar waits must sit in a loop that re-checks the condition.',
          'Count senders: when the last one drops, wake every receiver so it can return None.',
          'Jobs = Box<dyn FnOnce() + Send + \'static>.',
          'Graceful shutdown: drop the sender, then join every worker.',
        ],
        mistake: {
          bad: r`use std::rc::Rc;
use std::thread;

fn main() {
    let shared = Rc::new(vec![1, 2, 3]);
    let s = shared.clone();
    let h = thread::spawn(move || s.len());
    println!("{}", h.join().unwrap());
}`,
          why: 'Rc’s reference count is not atomic, so Rc is not Send and can’t move into a thread (E0277). Two threads updating the count would race.',
          fix: r`use std::sync::Arc;
use std::thread;

fn main() {
    let shared = Arc::new(vec![1, 2, 3]);
    let s = shared.clone();
    let h = thread::spawn(move || s.len());
    println!("{}", h.join().unwrap());
}`,
        },
        quiz: { q: 'How do the pool’s workers know when to stop?', options: ['A global flag', 'recv() returns None once every Sender is dropped and the queue is empty', 'They time out', 'The OS kills them'], answer: 1, why: 'Dropping the last Sender sets the count to zero and wakes all receivers. Each worker drains the queue, gets None and exits its loop.' },
      },
      {
        id: 'compiler-vm',
        title: 'A bytecode compiler and VM',
        tag: 'lexer, Pratt parser, bytecode, constant folding, stack VM, disassembly',
        official: 'https://craftinginterpreters.com/',
        intro: 'The interpreter project walks a syntax tree. Real language implementations usually compile to bytecode instead: a flat list of simple instructions that a tight loop executes. This lesson builds the whole pipeline (lexer, Pratt parser that emits bytecode directly, a constant-folding pass, and a stack VM) in one std-only program.',
        points: [
          'A lexer turns text into tokens. Enums with data (`Tok::Num(i64)`) make that natural in Rust.',
          'A Pratt parser handles precedence with binding powers: `*` binds tighter than `+`, and a single loop covers every binary operator.',
          'Emitting bytecode while parsing (single pass) skips building a tree. Each expression leaves exactly one value on the VM stack.',
          'Peephole optimisation: `Push a, Push b, Add` becomes `Push (a+b)`. Constant folding runs before the program does.',
          'A stack VM is a `match` in a loop over `Op` values. Adding an opcode means the compiler points at every `match` you must update.',
          'Next steps used by real VMs: jumps for if and while, call frames, a register-based instruction set, and NaN-boxing or tagged values.',
        ],
        deep: [
          {
            h: 'Tree-walking vs bytecode',
            table: {
              head: ['', 'Tree-walking interpreter', 'Bytecode VM'],
              rows: [
                ['Representation', 'Box<Expr> nodes', 'Vec<Op> (flat, cache-friendly)'],
                ['Speed', 'Slower: pointer chasing', 'Usually several times faster'],
                ['Optimisations', 'On the tree', 'Peephole passes on the instructions'],
                ['Complexity', 'Lowest', 'Moderate: a compiler plus a VM'],
                ['Examples', 'Simple scripting, teaching', 'CPython, Lua, rhai, wasmi'],
              ],
            },
            text: [],
          },
          {
            h: 'Binding powers in one picture',
            lang: 'text',
            code: r`expression:  2 + 3 * 4 - 1

operator   left bp  right bp
  + -         1        2        (left-associative: right bp = left bp + 1)
  * /         3        4

parse_expr(min_bp = 0)
  2
  sees +  (1 >= 0)  -> parse_expr(2)
                         3
                         sees *  (3 >= 2) -> parse_expr(4) -> 4   emit Mul
                         sees -  (1 <  2) -> stop
                       emit Add
  sees -  (1 >= 0)  -> parse_expr(2) -> 1   emit Sub

bytecode: Push 2, Push 3, Push 4, Mul, Add, Push 1, Sub`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'Source → tokens → bytecode → folded bytecode → output',
            note: 'A small language with let, print, variables, parentheses and the four operators. The program prints the bytecode before and after constant folding, then runs it.',
            code: r`#[derive(Debug, Clone, PartialEq)]
enum Tok { Num(i64), Ident(String), Op(char), LParen, RParen, Eq, Semi, Let, Print }

fn lex(src: &str) -> Vec<Tok> {
    let cs: Vec<char> = src.chars().collect();
    let (mut i, mut out) = (0, Vec::new());
    while i < cs.len() {
        let c = cs[i];
        if c.is_whitespace() { i += 1; continue; }
        if c.is_ascii_digit() {
            let s = i;
            while i < cs.len() && cs[i].is_ascii_digit() { i += 1; }
            out.push(Tok::Num(cs[s..i].iter().collect::<String>().parse().unwrap()));
            continue;
        }
        if c.is_alphabetic() {
            let s = i;
            while i < cs.len() && cs[i].is_alphanumeric() { i += 1; }
            let w: String = cs[s..i].iter().collect();
            out.push(match w.as_str() { "let" => Tok::Let, "print" => Tok::Print, _ => Tok::Ident(w) });
            continue;
        }
        out.push(match c { '(' => Tok::LParen, ')' => Tok::RParen, '=' => Tok::Eq, ';' => Tok::Semi, _ => Tok::Op(c) });
        i += 1;
    }
    out
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Op { Push(i64), Load(u8), Store(u8), Add, Sub, Mul, Div, Print }

struct Compiler { toks: Vec<Tok>, pos: usize, code: Vec<Op>, vars: Vec<String> }

impl Compiler {
    fn peek(&self) -> Option<&Tok> { self.toks.get(self.pos) }
    fn next(&mut self) -> Option<Tok> { let t = self.toks.get(self.pos).cloned(); self.pos += 1; t }
    fn slot(&mut self, name: &str) -> u8 {
        match self.vars.iter().position(|v| v == name) {
            Some(i) => i as u8,
            None => { self.vars.push(name.to_string()); (self.vars.len() - 1) as u8 }
        }
    }
    fn program(&mut self) {
        while self.peek().is_some() {
            match self.next() {
                Some(Tok::Let) => {
                    let Some(Tok::Ident(name)) = self.next() else { panic!("expected a name") };
                    assert_eq!(self.next(), Some(Tok::Eq));
                    self.expr(0);
                    let s = self.slot(&name);
                    self.code.push(Op::Store(s));
                }
                Some(Tok::Print) => { self.expr(0); self.code.push(Op::Print); }
                t => panic!("unexpected {t:?}"),
            }
            if self.peek() == Some(&Tok::Semi) { self.pos += 1; }
        }
    }
    fn expr(&mut self, min_bp: u8) {
        match self.next() {
            Some(Tok::Num(n)) => self.code.push(Op::Push(n)),
            Some(Tok::Ident(v)) => { let s = self.slot(&v); self.code.push(Op::Load(s)); }
            Some(Tok::LParen) => { self.expr(0); assert_eq!(self.next(), Some(Tok::RParen)); }
            t => panic!("expected an expression, found {t:?}"),
        }
        while let Some(Tok::Op(c)) = self.peek().cloned() {
            let (l_bp, r_bp, op) = match c {
                '+' => (1, 2, Op::Add), '-' => (1, 2, Op::Sub),
                '*' => (3, 4, Op::Mul), '/' => (3, 4, Op::Div),
                _ => panic!("unknown operator {c}"),
            };
            if l_bp < min_bp { break; }
            self.pos += 1;
            self.expr(r_bp);
            self.code.push(op);
        }
    }
}

fn fold(code: &[Op]) -> Vec<Op> {
    let mut out: Vec<Op> = Vec::new();
    for &op in code {
        out.push(op);
        while let [.., Op::Push(a), Op::Push(b), bin] = out[..] {
            let v = match bin { Op::Add => a + b, Op::Sub => a - b, Op::Mul => a * b, Op::Div => a / b, _ => break };
            out.truncate(out.len() - 3);
            out.push(Op::Push(v));
        }
    }
    out
}

fn run(code: &[Op]) -> Vec<i64> {
    let (mut stack, mut vars, mut out) = (Vec::new(), [0i64; 256], Vec::new());
    for op in code {
        match *op {
            Op::Push(n) => stack.push(n),
            Op::Load(s) => stack.push(vars[s as usize]),
            Op::Store(s) => vars[s as usize] = stack.pop().unwrap(),
            Op::Print => out.push(stack.pop().unwrap()),
            Op::Add | Op::Sub | Op::Mul | Op::Div => {
                let (b, a) = (stack.pop().unwrap(), stack.pop().unwrap());
                stack.push(match op { Op::Add => a + b, Op::Sub => a - b, Op::Mul => a * b, _ => a / b });
            }
        }
    }
    out
}

fn main() {
    let src = "let x = 2 + 3 * 4; let y = x * x - 1; print y; print (x + 1) * 2; print 100 / (2 + 3)";
    let mut c = Compiler { toks: lex(src), pos: 0, code: Vec::new(), vars: Vec::new() };
    c.program();
    println!("{} ops: {:?}", c.code.len(), c.code);
    let folded = fold(&c.code);
    println!("{} ops after folding: {:?}", folded.len(), folded);
    println!("output: {:?}", run(&folded));
    println!("same as unfolded: {}", run(&folded) == run(&c.code));
}`,
            output: r`26 ops: [Push(2), Push(3), Push(4), Mul, Add, Store(0), Load(0), Load(0), Mul, Push(1), Sub, Store(1), Load(1), Print, Load(0), Push(1), Add, Push(2), Mul, Print, Push(100), Push(2), Push(3), Add, Div, Print]
18 ops after folding: [Push(14), Store(0), Load(0), Load(0), Mul, Push(1), Sub, Store(1), Load(1), Print, Load(0), Push(1), Add, Push(2), Mul, Print, Push(20), Print]
output: [195, 30, 20]
same as unfolded: true`,
            experiments: [
              { label: 'Add an opcode without handling it', find: 'enum Op { Push(i64), Load(u8), Store(u8), Add, Sub, Mul, Div, Print }', replace: 'enum Op { Push(i64), Load(u8), Store(u8), Add, Sub, Mul, Div, Print, Neg }', explain: 'The VM’s match no longer covers every opcode, and the compiler lists the missing Neg (E0004). Exhaustive matching is why Rust is pleasant for writing VMs.' },
              { label: 'Fold a division by zero', find: 'print 100 / (2 + 3)', replace: 'print 100 / (2 - 2)', explain: 'Constant folding evaluates 100 / 0 before the program even runs and panics with “attempt to divide by zero”. Real compilers leave such expressions unfolded or report a compile-time error.' },
            ],
          },
        ],
        remember: [
          'Lexer → parser → bytecode → optimise → VM: each stage is a plain function over plain data.',
          'Pratt parsing: binding powers decide precedence; left bp < min bp ends the loop.',
          'Peephole folding: Push a, Push b, Op becomes Push(result).',
          'Exhaustive match makes adding opcodes safe: the compiler finds every place to update.',
        ],
        mistake: {
          bad: r`#[derive(Debug)]
enum Expr { Num(i64), Add(Expr, Expr) }

fn main() {
    let e = Expr::Add(Expr::Num(1), Expr::Num(2));
    println!("{:?}", e);
}`,
          why: 'A recursive enum that contains itself directly would have infinite size (E0072). Put the children behind a pointer, or flatten the program into bytecode as this lesson does.',
          fix: r`#[derive(Debug)]
enum Expr { Num(i64), Add(Box<Expr>, Box<Expr>) }

fn eval(e: &Expr) -> i64 { match e { Expr::Num(n) => *n, Expr::Add(a, b) => eval(a) + eval(b) } }

fn main() {
    let e = Expr::Add(Box::new(Expr::Num(1)), Box::new(Expr::Num(2)));
    println!("{:?} = {}", e, eval(&e));
}`,
        },
        quiz: { q: 'In a Pratt parser, why does * get binding powers (3, 4) while + gets (1, 2)?', options: ['Alphabetical order', 'Higher binding power makes * group before +, so 2 + 3 * 4 parses as 2 + (3 * 4)', 'To make + right-associative', 'They are arbitrary'], answer: 1, why: 'Operators with higher binding power capture their operands first. The right bp being one higher than the left gives left-associativity.' },
      },
      {
        id: 'storage-engine',
        title: 'A database storage engine: LSM trees & B-trees',
        tag: 'memtable, SSTables, tombstones, compaction, write-ahead log, B-tree pages',
        official: 'https://github.com/tikv/agatedb',
        intro: 'Under every database sits a storage engine that turns put, get and delete into data structures on disk. The two big families are B-trees (SQLite, Postgres, redb) and log-structured merge trees (RocksDB, sled, fjall). This lesson builds a working in-memory LSM sketch so you can see memtables, immutable sorted runs, tombstones and compaction in action.',
        points: [
          'Writes go to a write-ahead log (for crash safety) and a sorted in-memory memtable (a `BTreeMap`).',
          'When the memtable is full it is frozen and written as an immutable sorted file (an SSTable). Writes never modify old files.',
          'Reads check the memtable, then SSTables from newest to oldest. Bloom filters skip files that can’t contain the key.',
          'A delete writes a tombstone (`None`). Removing the key only from the memtable would let an old value reappear from an older SSTable.',
          'Compaction merges SSTables, keeping the newest version of each key and dropping tombstones once nothing older remains.',
          'B-trees update fixed-size pages in place: better for read-heavy loads and range scans. LSM trees turn random writes into sequential ones: better for write-heavy loads.',
        ],
        deep: [
          {
            h: 'LSM vs B-tree',
            table: {
              head: ['', 'LSM tree', 'B-tree'],
              rows: [
                ['Writes', 'Sequential appends: fast', 'In-place page updates: random I/O'],
                ['Reads', 'May check several levels', 'One root-to-leaf path'],
                ['Space', 'Old versions until compaction', 'Fragmentation inside pages'],
                ['Background work', 'Compaction', 'Page splits and merges, vacuum'],
                ['Rust examples', 'fjall, sled, agatedb', 'redb, sqlite via rusqlite'],
              ],
            },
            text: [],
          },
          {
            h: 'What a real engine adds',
            text: [
              'A write-ahead log flushed with `fsync` before acknowledging a write; checksums on every block; Bloom filters and a block index per SSTable; levelled or tiered compaction; snapshots via sequence numbers; and a manifest that atomically records which files make up the database.',
              'For crash testing, simulate power loss by truncating files at random points and checking invariants on restart. Deterministic-simulation testing (as FoundationDB and TigerBeetle use) is the gold standard.',
            ],
          },
        ],
        examples: [
          {
            title: 'An LSM sketch with tombstones and compaction',
            note: 'The memtable flushes after 3 keys, reads search newest to oldest, deletes write tombstones, and compaction merges everything into one run.',
            code: r`use std::collections::BTreeMap;

type Run = Vec<(String, Option<String>)>;   // a sorted, immutable "SSTable"; None = tombstone

struct Lsm { mem: BTreeMap<String, Option<String>>, runs: Vec<Run>, limit: usize }

impl Lsm {
    fn new(limit: usize) -> Self { Lsm { mem: BTreeMap::new(), runs: Vec::new(), limit } }

    fn put(&mut self, k: &str, v: &str) { self.write(k, Some(v.to_string())); }
    fn delete(&mut self, k: &str) { self.write(k, None); }      // a tombstone, not a removal

    fn write(&mut self, k: &str, v: Option<String>) {
        self.mem.insert(k.to_string(), v);
        if self.mem.len() >= self.limit {
            let run: Run = std::mem::take(&mut self.mem).into_iter().collect();   // already sorted
            self.runs.push(run);
        }
    }

    fn get(&self, k: &str) -> Option<String> {
        if let Some(v) = self.mem.get(k) { return v.clone(); }
        for run in self.runs.iter().rev() {                       // newest first
            if let Ok(i) = run.binary_search_by(|(key, _)| key.as_str().cmp(k)) {
                return run[i].1.clone();
            }
        }
        None
    }

    fn compact(&mut self) {
        if !self.mem.is_empty() { let run: Run = std::mem::take(&mut self.mem).into_iter().collect(); self.runs.push(run); }   // flush first
        let mut merged: BTreeMap<String, Option<String>> = BTreeMap::new();
        for run in &self.runs { for (k, v) in run { merged.insert(k.clone(), v.clone()); } }   // later runs win
        let run: Run = merged.into_iter().filter(|(_, v)| v.is_some()).collect();             // drop tombstones
        self.runs = vec![run];
    }
}

fn main() {
    let mut db = Lsm::new(3);
    for (k, v) in [("apple", "1"), ("pear", "2"), ("fig", "3"), ("kiwi", "4"), ("apple", "5")] { db.put(k, v); }
    db.delete("pear");
    db.put("plum", "6");
    println!("runs = {}, memtable = {:?}", db.runs.len(), db.mem);
    for k in ["apple", "pear", "fig", "kiwi", "plum", "grape"] { println!("get {:<5} -> {:?}", k, db.get(k)); }

    db.compact();
    println!("after compaction: {} run(s): {:?}", db.runs.len(), db.runs[0]);
}`,
            output: r`runs = 2, memtable = {"plum": Some("6")}
get apple -> Some("5")
get pear  -> None
get fig   -> Some("3")
get kiwi  -> Some("4")
get plum  -> Some("6")
get grape -> None
after compaction: 1 run(s): [("apple", Some("5")), ("fig", Some("3")), ("kiwi", Some("4")), ("plum", Some("6"))]`,
            experiments: [
              { label: 'Delete by removing from the memtable', find: 'fn delete(&mut self, k: &str) { self.write(k, None); }', replace: 'fn delete(&mut self, k: &str) { self.mem.remove(k); }', explain: 'pear was already flushed into an older run, so removing it from the memtable does nothing: get("pear") finds the old value again. Tombstones exist precisely to hide older versions.' },
              { label: 'Count reads through &self', find: "    fn get(&self, k: &str) -> Option<String> {\n", replace: "    fn get(&self, k: &str) -> Option<String> {\n        self.limit += 0;\n", explain: 'get takes &self, so it can’t modify any field (E0594). Real engines keep read statistics in atomics or Cell so reads stay &self and can run concurrently.' },
            ],
          },
        ],
        remember: [
          'LSM: WAL + memtable → immutable sorted runs → compaction.',
          'Deletes are tombstones; removing a key only from the memtable resurrects older values.',
          'Reads go newest to oldest; Bloom filters skip runs that can’t contain the key.',
          'B-trees suit read-heavy workloads and range scans; LSM trees suit write-heavy ones.',
        ],
        mistake: {
          bad: r`use std::collections::HashMap;

fn main() {
    let mut index: HashMap<String, u64> = HashMap::new();
    index.insert("b".into(), 2);
    index.insert("a".into(), 1);
    let first = index.range("a".to_string()..).next();
    println!("{:?}", first);
}`,
          why: 'HashMap has no order, so it has no range method (E0599). Storage engines need sorted keys for range scans and merging, which is why memtables are BTreeMaps or skip lists.',
          fix: r`use std::collections::BTreeMap;

fn main() {
    let mut index: BTreeMap<String, u64> = BTreeMap::new();
    index.insert("b".into(), 2);
    index.insert("a".into(), 1);
    let first = index.range("a".to_string()..).next();
    println!("{:?}", first);
}`,
        },
        quiz: { q: 'Why does an LSM tree write a tombstone on delete?', options: ['To save space', 'To hide older versions of the key that live in immutable SSTables', 'Because BTreeMap can’t remove keys', 'For encryption'], answer: 1, why: 'Old runs are immutable and still contain the key. A tombstone in a newer layer tells reads (and compaction) that the key is gone.' },
      },
      {
        id: 'net-from-scratch',
        title: 'Networking from scratch: TCP and an HTTP/1.1 parser',
        tag: 'TcpListener, incremental parsing, Content-Length, pipelining, keep-alive, framing',
        official: 'https://www.rfc-editor.org/rfc/rfc9112',
        intro: 'Frameworks hide the wire, but every HTTP server is a loop that reads bytes from a TCP socket, finds where one request ends, and writes a response. This lesson writes an incremental, zero-copy HTTP/1.1 request parser that copes with partial reads and pipelined requests, and shows the std-only TCP server around it.',
        points: [
          'TCP is a byte stream, not a message stream. One `read` may return half a request, or two requests at once.',
          'Framing: headers end at `\\r\\n\\r\\n`; the body length comes from `Content-Length` (or chunked encoding).',
          'An incremental parser returns Complete(request, bytes used), Partial (read more), or an error. It never blocks.',
          'Borrowing header names and values from the buffer keeps parsing allocation-free; `httparse` (used by hyper) works this way.',
          'Keep-alive and pipelining: after one request, keep parsing from where it ended.',
          'Always limit header size and count, and reject bad lengths. Parsers on the network edge are attack surface, so fuzz them.',
        ],
        deep: [
          {
            h: 'The std-only server loop (not runnable in the Playground: it has no network)',
            run: false,
            code: r`use std::io::{Read, Write};
use std::net::TcpListener;

fn main() -> std::io::Result<()> {
    let listener = TcpListener::bind("127.0.0.1:8080")?;
    for stream in listener.incoming() {
        let mut stream = stream?;
        std::thread::spawn(move || {
            let mut buf = Vec::with_capacity(8192);
            let mut chunk = [0u8; 4096];
            loop {
                let n = match stream.read(&mut chunk) { Ok(0) | Err(_) => return, Ok(n) => n };
                buf.extend_from_slice(&chunk[..n]);
                while let Parse::Complete(req, used) = parse(&buf) {
                    let body = format!("you asked for {}", req.path);
                    let resp = format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n{}", body.len(), body);
                    if stream.write_all(resp.as_bytes()).is_err() { return; }
                    buf.drain(..used);
                }
            }
        });
    }
    Ok(())
}`,
            text: ['A thread per connection is fine for hundreds of clients. For thousands, the same parser plugs into tokio’s `TcpStream` with `read_buf`, which is what hyper does with httparse.'],
          },
          {
            h: 'What a production server adds',
            table: {
              head: ['Concern', 'Why'],
              rows: [
                ['Header size and count limits', 'Stop memory exhaustion (slowloris, huge headers)'],
                ['Timeouts on read and idle', 'Free connections that stall'],
                ['Chunked transfer encoding', 'Bodies of unknown length'],
                ['Reject Content-Length + Transfer-Encoding together', 'Prevents request smuggling'],
                ['TLS (rustls)', 'Encryption; HTTP/2 negotiation via ALPN'],
                ['Backpressure', 'Don’t read faster than you can respond'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'An incremental, zero-copy HTTP/1.1 request parser',
            note: 'Bytes arrive in awkward chunks, as they would from a socket. The parser reports Partial until a whole request is buffered, then handles two pipelined requests, one with a body.',
            code: r`#[derive(Debug)]
struct Request<'a> { method: &'a str, path: &'a str, headers: Vec<(&'a str, &'a str)>, body: &'a [u8] }

#[derive(Debug)]
enum Parse<'a> { Complete(Request<'a>, usize), Partial, Error(&'static str) }

fn find(hay: &[u8], needle: &[u8]) -> Option<usize> { hay.windows(needle.len()).position(|w| w == needle) }

fn parse(buf: &[u8]) -> Parse<'_> {
    let Some(head_end) = find(buf, b"\r\n\r\n") else {
        return if buf.len() > 8192 { Parse::Error("headers too large") } else { Parse::Partial };
    };
    let Ok(head) = std::str::from_utf8(&buf[..head_end]) else { return Parse::Error("not UTF-8") };
    let mut lines = head.split("\r\n");
    let mut first = lines.next().unwrap_or("").split(' ');
    let (Some(method), Some(path), Some("HTTP/1.1")) = (first.next(), first.next(), first.next()) else {
        return Parse::Error("bad request line");
    };
    let mut headers = Vec::new();
    for line in lines {
        let Some((k, v)) = line.split_once(':') else { return Parse::Error("bad header") };
        headers.push((k.trim(), v.trim()));
    }
    let len = match headers.iter().find(|(k, _)| k.eq_ignore_ascii_case("content-length")) {
        Some((_, v)) => match v.parse::<usize>() { Ok(n) => n, Err(_) => return Parse::Error("bad Content-Length") },
        None => 0,
    };
    let body_start = head_end + 4;
    if buf.len() < body_start + len { return Parse::Partial; }
    Parse::Complete(Request { method, path, headers, body: &buf[body_start..body_start + len] }, body_start + len)
}

fn main() {
    let wire = b"GET /hello HTTP/1.1\r\nHost: example.com\r\n\r\nPOST /echo HTTP/1.1\r\nHost: example.com\r\nContent-Length: 5\r\n\r\nhello";
    let mut buf: Vec<u8> = Vec::new();
    for chunk in wire.chunks(23) {                         // simulate partial reads
        buf.extend_from_slice(chunk);
        loop {
            match parse(&buf) {
                Parse::Partial => { println!("partial ({} bytes buffered)", buf.len()); break; }
                Parse::Error(e) => { println!("error: {e}"); return; }
                Parse::Complete(req, used) => {
                    println!("{} {} headers={:?} body={:?}", req.method, req.path, req.headers, String::from_utf8_lossy(req.body));
                    buf.drain(..used);                     // keep any pipelined bytes
                    if buf.is_empty() { break; }
                }
            }
        }
    }
    println!("{:?}", parse(b"GET / HTTP/1.0\r\n\r\n"));
}`,
            output: r`partial (23 bytes buffered)
GET /hello headers=[("Host", "example.com")] body=""
partial (4 bytes buffered)
partial (27 bytes buffered)
partial (50 bytes buffered)
POST /echo headers=[("Host", "example.com"), ("Content-Length", "5")] body="hello"
Error("bad request line")`,
            experiments: [
              { label: 'Remove the lifetime from Request', find: "struct Request<'a> { method: &'a str, path: &'a str, headers: Vec<(&'a str, &'a str)>, body: &'a [u8] }", replace: 'struct Request { method: &str, path: &str, headers: Vec<(&str, &str)>, body: &[u8] }', explain: 'A struct holding references must say how long they live (E0106). The lifetime is the promise that a parsed request never outlives the buffer it points into.' },
              { label: 'Drain the buffer while still using the request', find: "println!(\"{} {} headers={:?} body={:?}\", req.method, req.path, req.headers, String::from_utf8_lossy(req.body));\n                    buf.drain(..used);", replace: "buf.drain(..used);\n                    println!(\"{} {} headers={:?} body={:?}\", req.method, req.path, req.headers, String::from_utf8_lossy(req.body));", explain: 'req borrows buf, so buf can’t be mutated until req’s last use (E0502). In C this is a classic use-after-free in network code; here it doesn’t compile.' },
            ],
          },
        ],
        remember: [
          'TCP delivers bytes, not messages: your parser must handle partial and merged reads.',
          'Headers end at \\r\\n\\r\\n; Content-Length (or chunked encoding) frames the body.',
          'Return Complete / Partial / Error and keep leftover bytes for pipelined requests.',
          'Limit sizes, add timeouts, reject ambiguous lengths, and fuzz the parser.',
        ],
        mistake: {
          bad: r`fn header_value(raw: String, name: &str) -> Option<&str> {
    raw.lines().find_map(|l| l.strip_prefix(name)).map(|v| v.trim())
}

fn main() {
    println!("{:?}", header_value("Host: a.com".to_string(), "Host:"));
}`,
          why: 'raw is owned by the function and freed on return, so a &str pointing into it would dangle (E0515). Elision ties the output to name, the only borrowed input, which is wrong too. Borrow the raw text from the caller and name the lifetime.',
          fix: r`fn header_value<'a>(raw: &'a str, name: &str) -> Option<&'a str> {
    raw.lines().find_map(|l| l.strip_prefix(name)).map(|v| v.trim())
}

fn main() {
    let raw = String::from("Host: a.com");
    println!("{:?}", header_value(&raw, "Host:"));
}`,
        },
        quiz: { q: 'A read() returns the bytes "GET / HTTP/1.1\\r\\nHo". What should an incremental parser return?', options: ['An error', 'Partial: wait for more bytes', 'A request with no headers', 'Close the connection'], answer: 1, why: 'The header terminator \\r\\n\\r\\n hasn’t arrived yet. The parser reports Partial and the server reads more.' },
      },
      {
        id: 'large-architecture',
        title: 'Architecture for large Rust codebases',
        tag: 'workspaces, crate boundaries, hexagonal / ports and adapters, error boundaries, visibility',
        official: 'https://doc.rust-lang.org/cargo/reference/workspaces.html',
        intro: 'Small Rust programs can be one crate. Large ones need boundaries that keep compile times down and dependencies pointing the right way. A common Rust shape is hexagonal architecture: a pure domain crate with traits for its ports, adapter crates that implement those traits (Postgres, HTTP, queues), and a thin binary that wires them together.',
        points: [
          'A workspace shares one Cargo.lock and target directory. Split crates along stable boundaries; each crate is a unit of parallel and incremental compilation.',
          'The domain crate defines types, business rules and port traits (`trait OrderRepo`). It depends on no framework, database or async runtime.',
          'Adapter crates implement the ports; the binary crate wires concrete adapters into services. Dependencies point inwards only.',
          'Error boundaries: precise error enums (thiserror) inside libraries, anyhow-style errors at the application edge, and one place that maps errors to HTTP status codes or exit codes.',
          '`pub(crate)`, private modules and a narrow `lib.rs` keep crate APIs small. Expose types, not internals.',
          'Generics give static dispatch (fast, but more compile time); `dyn Trait` keeps compile times down and allows runtime wiring. Choose per port.',
        ],
        deep: [
          {
            h: 'A typical workspace layout',
            lang: 'text',
            code: r`shop/
  Cargo.toml                  [workspace] members = ["crates/*"], shared [workspace.dependencies]
  crates/
    domain/                   types, rules, port traits      (no tokio, no sqlx, no axum)
    app/                      use cases: OrderService<R: OrderRepo>
    adapters-postgres/        impl OrderRepo for PgRepo        (sqlx)
    adapters-http/            axum routes -> app services, error -> status mapping
    server/                   main.rs: config, wiring, tracing setup
  xtask/                      cargo xtask: codegen, release scripts

dependency direction:  server -> adapters-* -> app -> domain`,
            text: ['`[workspace.dependencies]` pins versions once; members write `serde.workspace = true`. `cargo xtask` replaces shell scripts with Rust.'],
          },
          {
            h: 'Rules of thumb',
            table: {
              head: ['Decision', 'Prefer', 'Because'],
              rows: [
                ['Where errors are defined', 'Next to the code that produces them', 'Callers can match precise variants'],
                ['Port trait object or generic', 'Generic in hot paths, dyn at wiring points', 'Speed vs compile time and flexibility'],
                ['Async in the domain', 'Avoid if possible; or async fn in port traits', 'Keeps the domain runtime-agnostic'],
                ['Shared “utils” crate', 'Avoid; put code where it belongs', 'Utils crates become dependency magnets'],
                ['Feature flags', 'Additive, few, documented', 'Every combination must compile'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Ports and adapters in one file',
            note: 'Modules stand in for crates: a domain with a port trait and its own error type, an in-memory adapter, an application service, and an edge that maps errors to HTTP-style status codes.',
            code: r`mod domain {
    #[derive(Debug, Clone, PartialEq)]
    pub struct Order { pub id: u32, pub item: String, pub qty: u32 }

    #[derive(Debug, PartialEq)]
    pub enum DomainError { InvalidQty(u32), NotFound(u32), Storage(String) }

    // A port: what the domain needs, not how it is done.
    pub trait OrderRepo {
        fn save(&mut self, o: Order) -> Result<(), DomainError>;
        fn find(&self, id: u32) -> Result<Order, DomainError>;
    }

    pub fn validate(qty: u32) -> Result<u32, DomainError> {
        if (1..=100).contains(&qty) { Ok(qty) } else { Err(DomainError::InvalidQty(qty)) }
    }
}

mod adapters {
    use super::domain::{DomainError, Order, OrderRepo};
    use std::collections::HashMap;

    #[derive(Default)]
    pub struct MemRepo { rows: HashMap<u32, Order>, pub fail_writes: bool }

    impl OrderRepo for MemRepo {
        fn save(&mut self, o: Order) -> Result<(), DomainError> {
            if self.fail_writes { return Err(DomainError::Storage("disk full".into())); }
            self.rows.insert(o.id, o);
            Ok(())
        }
        fn find(&self, id: u32) -> Result<Order, DomainError> {
            self.rows.get(&id).cloned().ok_or(DomainError::NotFound(id))
        }
    }
}

mod app {
    use super::domain::{self, DomainError, Order, OrderRepo};

    pub struct OrderService<R: OrderRepo> { repo: R, next_id: u32 }
    impl<R: OrderRepo> OrderService<R> {
        pub fn new(repo: R) -> Self { OrderService { repo, next_id: 1 } }
        pub fn place(&mut self, item: &str, qty: u32) -> Result<u32, DomainError> {
            let qty = domain::validate(qty)?;
            let id = self.next_id;
            self.repo.save(Order { id, item: item.to_string(), qty })?;
            self.next_id += 1;
            Ok(id)
        }
        pub fn get(&self, id: u32) -> Result<Order, DomainError> { self.repo.find(id) }
        pub fn repo_mut(&mut self) -> &mut R { &mut self.repo }
    }
}

// The edge: the only place that knows about HTTP status codes.
fn to_status(e: &domain::DomainError) -> u16 {
    match e { domain::DomainError::InvalidQty(_) => 422, domain::DomainError::NotFound(_) => 404, domain::DomainError::Storage(_) => 503 }
}

fn main() {
    let mut svc = app::OrderService::new(adapters::MemRepo::default());
    for (item, qty) in [("book", 2), ("lamp", 0), ("pen", 10)] {
        match svc.place(item, qty) {
            Ok(id) => println!("201 created order {id} ({item} x{qty})"),
            Err(e) => println!("{} {:?}", to_status(&e), e),
        }
    }
    println!("{:?}", svc.get(2).map(|o| o.item));
    if let Err(e) = svc.get(9) { println!("{} {:?}", to_status(&e), e); }
    svc.repo_mut().fail_writes = true;
    if let Err(e) = svc.place("cup", 1) { println!("{} {:?}", to_status(&e), e); }
}`,
            output: r`201 created order 1 (book x2)
422 InvalidQty(0)
201 created order 2 (pen x10)
Ok("pen")
404 NotFound(9)
503 Storage("disk full")`,
            experiments: [
              { label: 'Make the adapter field private', find: 'pub struct MemRepo { rows: HashMap<u32, Order>, pub fail_writes: bool }', replace: 'pub struct MemRepo { rows: HashMap<u32, Order>, fail_writes: bool }', explain: 'main can no longer reach into the adapter’s internals (E0616). Privacy across modules and crates is how Rust enforces architectural boundaries at compile time.' },
              { label: 'Return a foreign error from the domain', find: "    pub fn validate(qty: u32) -> Result<u32, DomainError> {\n        if (1..=100).contains(&qty) { Ok(qty) } else { Err(DomainError::InvalidQty(qty)) }\n    }", replace: "    pub fn validate(qty: u32) -> Result<u32, std::num::ParseIntError> {\n        qty.to_string().parse::<u32>()\n    }", explain: 'place uses ? to turn validate’s error into DomainError, and there is no From<ParseIntError> for DomainError (E0277). Error boundaries are explicit: each layer converts on purpose.' },
            ],
          },
        ],
        remember: [
          'Dependencies point inwards: binary → adapters → app → domain.',
          'The domain owns types, rules and port traits, with no frameworks.',
          'Precise error enums inside, one mapping to HTTP or exit codes at the edge.',
          'Workspaces with [workspace.dependencies]; crates split along stable boundaries.',
        ],
        mistake: {
          bad: r`mod db {
    struct Pool { size: u32 }
    pub fn connect() -> Pool { Pool { size: 4 } }
}

fn main() {
    let p = db::connect();
    println!("{}", p.size);
}`,
          why: 'Pool and its field are private to db. Returning a private type from a pub fn is only a lint today, but main still can’t read the private field (E0616). Make the type pub and expose an accessor method instead of the raw field, so the module keeps control of its internals.',
          fix: r`mod db {
    pub struct Pool { size: u32 }
    impl Pool { pub fn size(&self) -> u32 { self.size } }
    pub fn connect() -> Pool { Pool { size: 4 } }
}

fn main() {
    let p = db::connect();
    println!("{}", p.size());
}`,
        },
        quiz: { q: 'In hexagonal architecture, where does the OrderRepo trait live?', options: ['In the Postgres adapter', 'In the domain crate, as a port', 'In main.rs', 'In a utils crate'], answer: 1, why: 'The domain declares what it needs (the port); adapters implement it. That keeps the domain free of database and framework dependencies.' },
      },
    ],
  },
];
