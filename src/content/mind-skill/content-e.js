// Mental models (how to think about ownership, the compiler, zero-cost
// abstractions, memory and traits) and the Skill builder (roadmap, must-know
// checklist, drills and progressive challenges). Same lesson shape as
// content-a.js; examples carry real output checked by scripts/verify.mjs.
const r = String.raw;

export const partsMind = [
  {
    part: 'Mental models',
    lessons: [
      {
        id: 'mm-ownership',
        title: 'One model for ownership, borrowing & lifetimes',
        tag: 'owners, permissions, regions, aliasing XOR mutation',
        official: 'https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html',
        intro: 'Ownership, borrowing and lifetimes are usually taught as three topics. They are really one idea: every value has exactly one owner responsible for cleaning it up, and anyone else only gets temporary permission to look at it or change it. Lifetimes are just the compiler’s name for “how long that permission lasts”.',
        points: [
          'Owner: the one variable (or field, or collection slot) that will drop the value. Ownership can move, but there is always exactly one owner.',
          'Borrow: a temporary permission. `&T` = read permission, shareable. `&mut T` = write permission, exclusive.',
          'The core rule is aliasing XOR mutation: many readers, or one writer, never both at once.',
          'A lifetime is the stretch of code where a borrow is used. The compiler checks it is shorter than the owner’s life.',
          'Lifetime annotations don’t change how long anything lives; they describe relationships between borrows so the compiler can check them.',
        ],
        deep: [
          {
            h: 'Three questions the borrow checker asks',
            text: [
              'For every use of a value, the compiler asks: 1) Is it still owned here, or was it moved away? (otherwise E0382) 2) If it is borrowed, does the owner outlive the borrow? (otherwise E0597, “does not live long enough”) 3) Is there a writer and another reader or writer active at the same moment? (otherwise E0499 or E0502).',
              'Almost every borrow-checker error is one of these three. Reading the message with that in mind tells you which kind of fix you need: clone or borrow instead of move, keep the owner alive longer, or end one borrow before starting the other.',
            ],
          },
          {
            h: 'Permissions, as a table',
            text: ['What each way of holding a value lets you do.'],
            table: {
              head: ['You hold', 'Read', 'Write', 'Move out / drop', 'How many at once'],
              rows: [
                ['`T` (owner)', 'Yes', 'If declared `mut`', 'Yes', 'Exactly one owner'],
                ['`&T` (shared borrow)', 'Yes', 'No (except interior mutability)', 'No', 'Any number'],
                ['`&mut T` (exclusive borrow)', 'Yes', 'Yes', 'No (but `mem::take`/`replace` work)', 'One, and no `&T` at the same time'],
                ['`Rc<T>` / `Arc<T>`', 'Yes', 'No', 'Last one drops', 'Many owners, counted'],
              ],
            },
          },
          {
            h: 'Borrows end at their last use',
            text: [
              'Since the 2018 edition, a borrow lasts until its last use, not until the end of the block (this is called non-lexical lifetimes, NLL). So you can take a reference, use it, and then mutate the original on the next line. It is only a conflict if the reference is used again after the mutation.',
            ],
            code: r`fn main() {
    let mut scores = vec![10, 20, 30];

    let first = &scores[0];      // read permission starts
    println!("first is {first}"); // ...and ends here, at its last use

    scores.push(40);             // so writing is fine now
    println!("{scores:?}");

    // Two-phase borrow: v.len() is read before push starts writing.
    scores.push(scores.len() as i32);
    println!("{scores:?}");
}`,
          },
          {
            h: 'Lifetimes describe, they don’t decide',
            text: [
              'In `fn longest<\'a>(x: &\'a str, y: &\'a str) -> &\'a str`, the `\'a` doesn’t keep anything alive. It is a promise in the signature: “the result borrows from x or y, so it is only valid while both are”. The caller’s code then has to respect that. If you return something that borrows only from x, say so with separate lifetimes, and callers get more freedom.',
            ],
            code: r`// The result borrows only from text, so query gets its own lifetime.
fn find_line<'t>(text: &'t str, query: &str) -> Option<&'t str> {
    text.lines().find(|l| l.contains(query))
}

fn main() {
    let text = String::from("alpha\nbeta gamma\ndelta");
    let hit;
    {
        let query = String::from("gam"); // query dies at the end of this block
        hit = find_line(&text, &query);
    }
    println!("{hit:?}"); // fine: hit borrows text, not query
}`,
          },
        ],
        examples: [
          {
            title: 'Watch ownership move',
            note: 'A Ticket announces when it is dropped. Follow who owns it at each line: main, then the queue, then serve(), which drops it.',
            code: r`struct Ticket(u32);

impl Drop for Ticket {
    fn drop(&mut self) {
        println!("  ticket {} dropped", self.0);
    }
}

fn peek(t: &Ticket) -> u32 {      // read permission only
    t.0
}

fn stamp(t: &mut Ticket) {       // write permission, exclusive
    t.0 += 100;
}

fn serve(t: Ticket) {            // takes ownership
    println!("serving {}", t.0);
}                                 // t is dropped here

fn main() {
    let mut a = Ticket(1);
    println!("peek: {}", peek(&a));
    stamp(&mut a);
    println!("after stamp: {}", peek(&a));

    let mut queue = vec![a];      // ownership moves into the Vec
    queue.push(Ticket(2));
    let next = queue.remove(0);   // ...and out again
    serve(next);
    println!("queue still owns {} ticket(s)", queue.len());
}                                 // queue drops ticket 2`,
            output: r`peek: 1
after stamp: 101
serving 101
  ticket 101 dropped
queue still owns 1 ticket(s)
  ticket 2 dropped`,
            experiments: [
              { label: 'Use a after it moved into the Vec', find: 'queue.push(Ticket(2));', replace: 'queue.push(Ticket(2));\n    println!("{}", peek(&a));', explain: 'Question 1: a was moved into the Vec, so main no longer owns it (E0382). Use queue[0] instead.' },
              { label: 'Read while a write is active', find: '    stamp(&mut a);\n', replace: '    let w = &mut a;\n    println!("peek: {}", peek(&a));\n    stamp(w);\n', explain: 'Question 3: the &mut borrow w is still used afterwards, so a shared borrow in between breaks “one writer XOR many readers” (E0502).' },
            ],
          },
          {
            title: 'Fixing “does not live long enough”',
            note: 'The three classic fixes side by side: return an owned value, borrow from something that lives longer, or keep the owner alive.',
            code: r`fn make_greeting(name: &str) -> String {
    format!("hello, {name}")        // owned: no borrow to outlive anything
}

fn first_word(s: &str) -> &str {    // borrows from the caller’s text
    s.split(' ').next().unwrap_or("")
}

fn main() {
    // 1. Return owned data instead of a reference to a local.
    let g = make_greeting("Ana");
    println!("{g}");

    // 2. Borrow from something that outlives the borrow.
    let sentence = String::from("rust is fun");
    let w = first_word(&sentence);
    println!("{w}");

    // 3. Move the owner out of the inner scope so it lives long enough.
    let kept;
    {
        let temp = String::from("inner value");
        kept = temp;                // move, not borrow
    }
    println!("{kept}");
}`,
            output: r`hello, Ana
rust
inner value`,
            experiments: [
              { label: 'Borrow instead of move in step 3', find: 'let kept;\n    {\n        let temp = String::from("inner value");\n        kept = temp;', replace: 'let kept: &String;\n    {\n        let temp = String::from("inner value");\n        kept = &temp;', explain: 'Question 2: temp is dropped at the closing brace, but kept is used after it. The owner doesn’t outlive the borrow (E0597).' },
              { label: 'Return a reference to a local', find: 'fn make_greeting(name: &str) -> String {\n    format!("hello, {name}")', replace: 'fn make_greeting(name: &str) -> &str {\n    &format!("hello, {name}")', explain: 'The formatted String is created inside the function and dropped when it returns, so a reference to it would dangle (E0515). Return the String itself.' },
            ],
          },
        ],
        remember: [
          'One owner drops the value; borrows are permissions',
          'Aliasing XOR mutation: many readers or one writer',
          'Borrows end at their last use (NLL)',
          'Lifetimes describe relationships; they never extend life',
        ],
        mistake: {
          bad: r`fn longest<'a>(x: &'a str, y: &str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}`,
          why: 'The signature promises the result borrows only from x, but the body can return y. The compiler holds you to the promise (explicit lifetime required in the type of y).',
          fix: r`fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}`,
        },
        quiz: {
          q: 'Which rule does E0502 (“cannot borrow as mutable because it is also borrowed as immutable”) enforce?',
          options: ['Every value has one owner', 'Aliasing XOR mutation', 'Values are dropped at the end of scope', 'Lifetimes must be annotated'],
          answer: 1,
          why: 'A shared borrow was still in use when a mutable borrow started. Many readers or one writer, never both.',
        },
      },
      {
        id: 'mm-compiler',
        title: 'How the compiler thinks',
        tag: 'pipeline, inference, monomorphisation, MIR, borrow check',
        official: 'https://rustc-dev-guide.rust-lang.org/overview.html',
        intro: 'Knowing roughly what rustc does with your code turns cryptic errors into readable ones. It parses, expands macros, resolves names, infers types and solves traits, lowers everything to a simple control-flow form called MIR, checks borrows there, then stamps out a copy of each generic for every type you use and hands it to LLVM.',
        points: [
          'Macros are expanded before type checking, so a macro error looks like an error in the code it generated.',
          'Type inference works inside one function body. Signatures are the contract between functions and are never inferred.',
          'Trait resolution picks which method or impl a call means. Most “trait bound not satisfied” errors come from this step.',
          'The borrow checker runs on MIR, a simplified control-flow graph, which is why it understands branches and loops.',
          'Monomorphisation creates one copy of a generic per concrete type: fast code, longer compiles, bigger binaries.',
        ],
        deep: [
          {
            h: 'The pipeline',
            text: ['Each stage can produce its own family of errors. Knowing the stage helps you read the message.'],
            table: {
              head: ['Stage', 'What happens', 'Typical errors'],
              rows: [
                ['Lexing & parsing', 'Text → syntax tree', 'expected `;`, unclosed delimiter'],
                ['Macro expansion', '`println!`, `vec!`, derives become ordinary code', 'errors inside expanded code, no rules expected this token'],
                ['Name resolution', 'Which item does each path name?', 'E0425 cannot find value, E0433 unresolved import'],
                ['Type check & traits', 'Infer types, pick impls and methods', 'E0308 mismatched types, E0277 trait bound, E0282 annotations needed'],
                ['MIR borrow check', 'Moves, borrows and lifetimes on a control-flow graph', 'E0382, E0499, E0502, E0597'],
                ['Monomorphisation', 'One copy of each generic per type used', 'rare: recursion limits'],
                ['LLVM codegen', 'Optimise, emit machine code', 'linker errors'],
              ],
            },
          },
          {
            h: 'Inference is local, signatures are contracts',
            text: [
              'Inside a function, Rust infers types from how values are used later, even several lines later. Across functions it never guesses: you must write parameter and return types. That keeps errors local. Changing a function body can’t silently change what its callers see, and the compiler can check each function on its own.',
            ],
            code: r`fn main() {
    let mut names = Vec::new();   // Vec<?> for now...
    names.push("ana");            // ...now the compiler knows: Vec<&str>

    let total = [1, 2, 3].iter().sum::<i32>(); // turbofish picks the result type
    let parsed: u8 = "42".parse().unwrap();     // the annotation picks parse::<u8>

    println!("{names:?} {total} {parsed}");
}`,
          },
          {
            h: 'Seeing what the compiler sees',
            text: [
              'A few tools let you look behind the curtain. `cargo expand` (from the cargo-expand crate) shows code after macros. The Playground has buttons for MIR, LLVM IR and assembly. `cargo asm` (cargo-show-asm) shows the machine code for one function. `rustc --explain E0502` prints the long explanation of any error code.',
            ],
            lang: 'bash',
            code: r`cargo install cargo-expand cargo-show-asm
cargo expand            # code after macro expansion
cargo asm mycrate::sum  # assembly for one function
rustc --explain E0502   # long-form error explanation`,
          },
        ],
        examples: [
          {
            title: 'Inference from later use',
            note: 'None of the collection types are written next to the let. The compiler works them out from what happens later in the same function.',
            code: r`use std::collections::HashMap;

fn main() {
    let mut seen = HashMap::new();   // key and value types unknown yet
    let mut order = Vec::new();

    for word in "to be or not to be".split(' ') {
        let count = seen.entry(word).or_insert(0);
        *count += 1u32;              // now values are u32, keys are &str
        if *count == 1 {
            order.push(word);        // and order is Vec<&str>
        }
    }

    let report: Vec<String> = order.iter().map(|w| format!("{w}={}", seen[w])).collect();
    println!("{}", report.join(" "));
}`,
            output: r`to=2 be=2 or=1 not=1`,
            experiments: [
              { label: 'Never use the Vec', find: '            order.push(word);        // and order is Vec<&str>\n', replace: '', explain: 'Now nothing ever tells the compiler what order holds, so it asks for a type annotation (E0282). Inference needs at least one use.' },
              { label: 'Leave the report type out', find: 'let report: Vec<String> =', replace: 'let report =', explain: 'collect() could build a Vec, a String, a HashSet… and nothing later pins it down before report.join() is called, so the compiler asks for an annotation (E0282).' },
            ],
          },
          {
            title: 'Monomorphisation, made visible',
            note: 'std::any::type_name shows the concrete type of each copy the compiler made. Two calls with two types mean two separate functions in the binary.',
            code: r`use std::any::type_name;
use std::fmt::Debug;

fn describe<T: Debug>(x: T) -> String {
    format!("{} is a {}", format!("{x:?}"), type_name::<T>())
}

fn main() {
    println!("{}", describe(42));
    println!("{}", describe(2.5));
    println!("{}", describe("hi"));
    println!("{}", describe(vec![1u8, 2]));
    println!("{}", describe(Some('x')));
}`,
            output: r`42 is a i32
2.5 is a f64
"hi" is a &str
[1, 2] is a alloc::vec::Vec<u8>
Some('x') is a core::option::Option<char>`,
            experiments: [
              { label: 'Pass a type without Debug', find: 'println!("{}", describe(Some(\'x\')));', replace: 'struct Secret;\n    println!("{}", describe(Secret));', explain: 'Trait resolution fails for this one copy: Secret doesn’t implement Debug (E0277). The error points at your call, not inside describe.' },
              { label: 'Change the default integer', find: 'describe(42)', replace: 'describe(42u64)', explain: 'An unsuffixed integer defaults to i32. With a suffix, a different copy of describe is generated, for u64.' },
            ],
          },
        ],
        remember: [
          'parse → macros → names → types/traits → MIR borrowck → monomorphise → LLVM',
          'Inference stays inside a function; signatures are contracts',
          'E0277 = trait resolution; E0382/E0502 = borrow check',
          'cargo expand, Playground MIR/ASM, rustc --explain',
        ],
        mistake: {
          bad: r`fn parse_all(items: &[&str]) -> _ {    // hoping for inference
    items.iter().map(|s| s.parse::<i32>().unwrap()).collect()
}`,
          why: 'Return types are never inferred from the body (E0121: placeholder not allowed in signatures). The signature is the contract callers rely on.',
          fix: r`fn parse_all(items: &[&str]) -> Vec<i32> {
    items.iter().map(|s| s.parse::<i32>().unwrap()).collect()
}`,
        },
        quiz: {
          q: 'Where does Rust infer types?',
          options: ['Everywhere, including function signatures', 'Inside function bodies only', 'Only for integers', 'Nowhere; every type must be written'],
          answer: 1,
          why: 'Local variables, closures and generic arguments are inferred within a body. Function parameters and return types are always explicit (impl Trait in return position still names a contract).',
        },
      },
      {
        id: 'mm-zero-cost',
        title: 'Zero-cost abstractions',
        tag: 'iterators, generics, niches, what does cost',
        official: 'https://doc.rust-lang.org/book/ch13-04-performance.html',
        intro: '“Zero-cost” means two things: you don’t pay for features you don’t use, and the features you do use are as fast as the code you would have written by hand. Iterators, generics, closures, newtypes and `Option` all compile away. Knowing which abstractions really are free, and which ones cost something, is a big part of writing fast Rust.',
        points: [
          'Iterator chains compile to the same loop you would write by hand, often with bounds checks removed.',
          'Generics are monomorphised: each use gets specialised, inlinable code. No boxing, no virtual calls.',
          'Newtypes and zero-sized types (`PhantomData`, unit structs) have no runtime cost at all.',
          'Niche optimisation: `Option<&T>`, `Option<Box<T>>` and `Option<NonZeroU32>` are the same size as the inner type.',
          'Not free: `dyn Trait` calls (a vtable lookup), `Rc`/`Arc` counting, `clone()`, heap allocation, and bounds checks that can’t be proven away.',
        ],
        deep: [
          {
            h: 'Free vs not free',
            text: ['A practical cheat sheet. “Cost” here means work done at runtime.'],
            table: {
              head: ['Abstraction', 'Runtime cost', 'Notes'],
              rows: [
                ['Iterator adapters (`map`, `filter`, `zip`)', 'None', 'Inlined into one loop'],
                ['Closures', 'None (usually)', 'A struct of captures; calls are inlined'],
                ['Generics `<T: Trait>`', 'None at runtime', 'Costs compile time and binary size'],
                ['Newtype `struct Meters(f64)`', 'None', 'Same layout as f64'],
                ['`Option<&T>`, `Option<Box<T>>`', 'None', 'Null is used as the None niche'],
                ['`Result<T, E>` + `?`', 'A branch', 'Cheaper than exceptions on the error path'],
                ['`dyn Trait`', 'Indirect call', 'No inlining across the call'],
                ['`Box<T>`', 'One allocation', 'Then just a pointer'],
                ['`Rc<T>` / `Arc<T>`', 'Count updates (atomic for Arc)', 'Clone is cheap but not free'],
                ['`.clone()` of String/Vec', 'Allocation + copy', 'Borrow instead when you can'],
                ['Indexing `v[i]`', 'Bounds check', 'Often removed for iterators and known ranges'],
              ],
            },
          },
          {
            h: 'Why iterators can beat index loops',
            text: [
              'With `for i in 0..v.len() { v[i] }` the compiler must prove `i` is in range to remove the check, and sometimes it can’t. With `v.iter()` there is no index to check. Chains like `a.iter().zip(&b).map(|(x, y)| x * y).sum()` are a common case where the iterator version vectorises (uses SIMD) and the index version doesn’t.',
            ],
          },
          {
            h: 'Static vs dynamic dispatch',
            text: [
              '`fn area<S: Shape>(s: &S)` produces a separate, fully inlinable function for each shape type. `fn area(s: &dyn Shape)` is one function that calls through a vtable pointer. Static dispatch is faster per call and makes bigger binaries. Dynamic dispatch allows mixed collections and keeps code size down. Both are fine; choose deliberately.',
            ],
          },
        ],
        examples: [
          {
            title: 'Sizes prove the niche optimisation',
            note: 'size_of shows that many abstractions take no extra space at all. Option<u32> does need an extra tag, because every u32 bit pattern is a valid number.',
            code: r`use std::mem::size_of;
use std::marker::PhantomData;
use std::num::NonZeroU32;

struct Meters(f64);
struct Marker;

fn main() {
    println!("{:<22} {:>2} bytes", "&u64", size_of::<&u64>());
    println!("{:<22} {:>2} bytes", "Option<&u64>", size_of::<Option<&u64>>());
    println!("{:<22} {:>2} bytes", "Option<Box<u64>>", size_of::<Option<Box<u64>>>());
    println!("{:<22} {:>2} bytes", "u32", size_of::<u32>());
    println!("{:<22} {:>2} bytes", "Option<u32>", size_of::<Option<u32>>());
    println!("{:<22} {:>2} bytes", "Option<NonZeroU32>", size_of::<Option<NonZeroU32>>());
    println!("{:<22} {:>2} bytes", "Meters(f64)", size_of::<Meters>());
    println!("{:<22} {:>2} bytes", "Marker", size_of::<Marker>());
    println!("{:<22} {:>2} bytes", "PhantomData<String>", size_of::<PhantomData<String>>());
    println!("{:<22} {:>2} bytes", "&[u8] (fat pointer)", size_of::<&[u8]>());
    println!("{:<22} {:>2} bytes", "Box<dyn Fn()>", size_of::<Box<dyn Fn()>>());
}`,
            output: r`&u64                    8 bytes
Option<&u64>            8 bytes
Option<Box<u64>>        8 bytes
u32                     4 bytes
Option<u32>             8 bytes
Option<NonZeroU32>      4 bytes
Meters(f64)             8 bytes
Marker                  0 bytes
PhantomData<String>     0 bytes
&[u8] (fat pointer)    16 bytes
Box<dyn Fn()>          16 bytes`,
            experiments: [
              { label: 'Measure Option<Option<bool>>', find: 'println!("{:<22} {:>2} bytes", "Marker", size_of::<Marker>());', replace: 'println!("{:<22} {:>2} bytes", "Option<Option<bool>>", size_of::<Option<Option<bool>>>());', explain: 'bool uses only 2 of 256 byte values, so both None cases fit in the spare values: still 1 byte.' },
              { label: 'Make NonZeroU32 from zero', find: 'struct Marker;', replace: 'struct Marker;\nconst Z: NonZeroU32 = NonZeroU32::new(0).unwrap();', explain: 'NonZeroU32::new(0) returns None, and unwrapping it in a const fails at compile time (E0080). The type promises zero never appears, which is what frees up the niche.' },
            ],
          },
          {
            title: 'Three ways to sum, same answer',
            note: 'A hand-written loop, an index loop and an iterator chain. In release builds the first and third compile to essentially the same machine code; the iterator needs no bounds checks.',
            code: r`fn by_loop(a: &[i64], b: &[i64]) -> i64 {
    let mut total = 0;
    for i in 0..a.len().min(b.len()) {
        total += a[i] * b[i];      // two bounds checks the optimiser must remove
    }
    total
}

fn by_iter(a: &[i64], b: &[i64]) -> i64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

fn by_fold(a: &[i64], b: &[i64]) -> i64 {
    a.iter().zip(b).fold(0, |acc, (x, y)| acc + x * y)
}

fn main() {
    let a: Vec<i64> = (1..=1000).collect();
    let b: Vec<i64> = (1..=1000).rev().collect();
    println!("loop {}", by_loop(&a, &b));
    println!("iter {}", by_iter(&a, &b));
    println!("fold {}", by_fold(&a, &b));
    assert_eq!(by_loop(&a, &b), by_iter(&a, &b));
    println!("all equal");
}`,
            output: r`loop 167167000
iter 167167000
fold 167167000
all equal`,
            experiments: [
              { label: 'Index past the shorter slice', find: 'for i in 0..a.len().min(b.len()) {', replace: 'for i in 0..a.len() {', explain: 'Equal lengths here, so it runs. With a shorter b this would panic at b[i]; zip() simply stops at the shorter one, so the iterator version can’t make this mistake.' },
              { label: 'Box every number', find: 'a.iter().zip(b).map(|(x, y)| x * y).sum()', replace: 'a.iter().zip(b).map(|(x, y)| Box::new(x * y)).map(|bx| *bx).sum()', explain: 'Same answer, but now there is a heap allocation per element. The optimiser can sometimes remove it, but this is how “abstractions” stop being free: by adding real work.' },
            ],
          },
        ],
        remember: [
          'Iterators, closures, generics, newtypes: free at runtime',
          'Option<&T> and Option<Box<T>> are pointer-sized',
          'dyn calls, Rc/Arc, clone, allocation: real costs',
          'Generics cost compile time and binary size instead',
        ],
        mistake: {
          bad: r`fn total(v: &Vec<i32>) -> i32 {
    let mut t = 0;
    for i in 0..v.len() { t += v.clone()[i]; }  // clones the whole Vec each time
    t
}`,
          why: 'clone() is never zero-cost: it allocates and copies. Hidden in a loop it turns O(n) into O(n²).',
          fix: r`fn total(v: &[i32]) -> i32 {
    v.iter().sum()
}`,
        },
        quiz: {
          q: 'How big is Option<Box<u64>> on a 64-bit machine?',
          options: ['16 bytes', '9 bytes', '8 bytes', '1 byte'],
          answer: 2,
          why: 'A Box is never null, so Rust uses the null pointer to mean None. The Option takes no extra space.',
        },
      },
      {
        id: 'mm-memory',
        title: 'The memory model',
        tag: 'stack, heap, Sized, fat pointers, Send/Sync, atomics',
        official: 'https://doc.rust-lang.org/nomicon/',
        intro: 'Rust’s memory model is simple to state: every value lives somewhere (stack, heap or static memory), has a size known at compile time unless it sits behind a pointer, and may be accessed from several places only under rules the type system checks. This lesson connects those pieces, up to how threads see each other’s writes.',
        points: [
          'Stack: fast, fixed-size, freed automatically on return. Heap: anything sized at runtime, owned by `Box`, `Vec`, `String`…',
          'Every type is `Sized` unless it is a slice (`[T]`, `str`) or a trait object (`dyn Trait`). Those live behind fat pointers: address plus length or vtable.',
          '`UnsafeCell` is the only legal way to mutate through a shared reference; `Cell`, `RefCell`, `Mutex` and atomics are built on it.',
          '`Send`: safe to move to another thread. `Sync`: safe to share `&T` between threads. The compiler works both out automatically.',
          'Atomics come with memory orderings: `Relaxed` (only the value is atomic), `Acquire`/`Release` (publishes other writes too), `SeqCst` (one global order).',
        ],
        deep: [
          {
            h: 'Where values live',
            text: ['A quick map of the three places, and what puts a value in each.'],
            table: {
              head: ['Region', 'What lives there', 'Freed when', 'Example'],
              rows: [
                ['Stack', 'Locals, function arguments, fixed-size values', 'The function returns', '`let x = 5; let p = Point { x: 1, y: 2 };`'],
                ['Heap', 'Data owned by Box, Vec, String, HashMap, Rc…', 'Its owner is dropped', '`let v = vec![1, 2, 3];`'],
                ['Static', 'String literals, `static` items, code', 'Never (program lifetime)', '`let s: &\'static str = "hi";`'],
              ],
            },
          },
          {
            h: 'Send and Sync, the thread-safety traits',
            text: [
              'You almost never implement these yourself. A struct is `Send` if all its fields are `Send`, and `Sync` if all its fields are `Sync`. `Rc` is neither (its count isn’t atomic). `RefCell` is `Send` but not `Sync` (its borrow flag isn’t thread-safe). `Mutex<T>` is `Sync` when `T` is `Send`, which is exactly why wrapping something in a Mutex makes it shareable.',
              '`thread::spawn` requires its closure to be `Send + \'static`. That one bound is what turns “you shared an Rc across threads” into a compile error.',
            ],
          },
          {
            h: 'Memory orderings in one picture',
            text: [
              'Modern CPUs and compilers reorder memory operations. An atomic ordering says how much reordering is allowed around it. `Relaxed` makes only that one variable atomic, which is perfect for counters. A `Release` store “publishes” every write made before it, and an `Acquire` load that sees the value also sees all of them. That pair is how one thread safely hands data to another. `SeqCst` adds a single global order; it is the safe default when unsure.',
            ],
            code: r`use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;

fn main() {
    let data = Arc::new(AtomicU64::new(0));
    let ready = Arc::new(AtomicBool::new(false));

    let (d, r) = (Arc::clone(&data), Arc::clone(&ready));
    let producer = thread::spawn(move || {
        d.store(42, Ordering::Relaxed);     // write the payload
        r.store(true, Ordering::Release);   // publish: everything above becomes visible
    });

    while !ready.load(Ordering::Acquire) {  // once we see true...
        std::hint::spin_loop();
    }
    println!("payload: {}", data.load(Ordering::Relaxed)); // ...we are guaranteed to see 42
    producer.join().unwrap();
}`,
          },
        ],
        examples: [
          {
            title: 'Thin and fat pointers',
            note: 'A reference to a sized type is one machine word. A reference to a slice or trait object carries a second word: the length, or a pointer to the vtable.',
            code: r`use std::fmt::Display;
use std::mem::size_of;

fn main() {
    let word = size_of::<usize>();
    println!("one word = {word} bytes");
    println!("&i32          {} words", size_of::<&i32>() / word);
    println!("&[i32]        {} words (ptr + len)", size_of::<&[i32]>() / word);
    println!("&str          {} words (ptr + len)", size_of::<&str>() / word);
    println!("&dyn Display  {} words (ptr + vtable)", size_of::<&dyn Display>() / word);
    println!("String        {} words (ptr + len + cap)", size_of::<String>() / word);
    println!("Vec<u8>       {} words (ptr + len + cap)", size_of::<Vec<u8>>() / word);

    let s = String::from("héllo");
    let slice: &str = &s[0..3];
    println!("slice {slice:?} has len {} and points into s: {}", slice.len(), slice.as_ptr() == s.as_ptr());
}`,
            output: r`one word = 8 bytes
&i32          1 words
&[i32]        2 words (ptr + len)
&str          2 words (ptr + len)
&dyn Display  2 words (ptr + vtable)
String        3 words (ptr + len + cap)
Vec<u8>       3 words (ptr + len + cap)
slice "hé" has len 3 and points into s: true`,
            experiments: [
              { label: 'Store a str by value', find: 'let slice: &str = &s[0..3];', replace: 'let slice: str = *s;', explain: 'str has no size known at compile time, so it can’t sit in a local variable (E0277: the size cannot be known). Unsized types always live behind a pointer.' },
              { label: 'Slice inside a character', find: '&s[0..3]', replace: '&s[0..2]', explain: 'é takes bytes 1 and 2, so byte 2 is in the middle of a character. Slicing there panics instead of producing invalid UTF-8.' },
            ],
          },
          {
            title: 'Send and Sync checked by the compiler',
            note: 'Tiny helper functions with Send or Sync bounds act as compile-time tests. Uncomment-style experiments show which types fail and why.',
            code: r`use std::cell::RefCell;
use std::rc::Rc;
use std::sync::{Arc, Mutex};

fn is_send<T: Send>() {}
fn is_sync<T: Sync>() {}

fn main() {
    is_send::<String>();
    is_sync::<String>();
    is_send::<Arc<Mutex<Vec<i32>>>>();
    is_sync::<Arc<Mutex<Vec<i32>>>>();
    is_send::<RefCell<i32>>();         // can move to another thread...
    println!("String, Arc<Mutex<..>> and RefCell (Send only) pass");

    // Mutex<T> is Sync as long as T is Send: it adds the missing safety.
    is_sync::<Mutex<RefCell<i32>>>();
    println!("Mutex<RefCell<i32>> is Sync");
    let _unused: Option<Rc<i32>> = None;
}`,
            output: r`String, Arc<Mutex<..>> and RefCell (Send only) pass
Mutex<RefCell<i32>> is Sync`,
            experiments: [
              { label: 'Share a RefCell', find: 'is_send::<RefCell<i32>>();         // can move to another thread...', replace: 'is_sync::<RefCell<i32>>();', explain: 'RefCell’s borrow counter isn’t thread-safe, so &RefCell can’t be shared between threads (E0277: cannot be shared between threads safely).' },
              { label: 'Send an Rc', find: 'let _unused: Option<Rc<i32>> = None;', replace: 'is_send::<Rc<i32>>();', explain: 'Rc updates its count without atomics, so two threads holding clones could corrupt it. Rc is not Send (E0277); use Arc.' },
            ],
          },
        ],
        remember: [
          'Stack: fixed size, auto-freed; heap: owned by Box/Vec/String',
          'Unsized types live behind fat pointers (ptr + len/vtable)',
          'Send = can move to a thread; Sync = &T can be shared',
          'Relaxed for counters; Release/Acquire to publish data',
        ],
        mistake: {
          bad: r`static mut COUNTER: u32 = 0;
fn hit() { unsafe { COUNTER += 1; } }   // racy if called from threads`,
          why: 'static mut gives every thread unsynchronised access: a data race and undefined behaviour. Rust 2024 makes references to static mut an error by default.',
          fix: r`use std::sync::atomic::{AtomicU32, Ordering};
static COUNTER: AtomicU32 = AtomicU32::new(0);
fn hit() { COUNTER.fetch_add(1, Ordering::Relaxed); }`,
        },
        quiz: {
          q: 'Why is Rc<T> not Send?',
          options: ['It is too big', 'Its reference count is updated without atomic operations', 'It lives on the stack', 'Because T might be a String'],
          answer: 1,
          why: 'Two threads cloning or dropping the same Rc could race on the count and free the value too early. Arc uses atomic counting and is Send + Sync when T is.',
        },
      },
      {
        id: 'mm-traits-types',
        title: 'Thinking in traits & types',
        tag: 'capabilities, coherence, associated types, blanket impls',
        official: 'https://doc.rust-lang.org/book/ch10-02-traits.html',
        intro: 'In Rust, a type says what a value is, and traits say what it can do. Instead of “an Animal base class”, you ask “which capabilities does this function need?” and write them as bounds. This lesson builds the mental model behind traits: capabilities, coherence (the orphan rule), associated types, and blanket impls that give whole families of types new powers at once.',
        points: [
          'A trait is a capability: `Display` = can be shown, `Iterator` = can produce items, `Hash` = can be hashed.',
          'Bounds ask for exactly the capabilities a function needs: `fn log<T: Display>(x: T)`.',
          'Coherence (the orphan rule): you may implement a trait for a type only if you own the trait or the type. This keeps impls from different crates from clashing.',
          'Associated types fix one output per implementation (`Iterator::Item`); generic parameters allow many (`From<T>`).',
          'Blanket impls (`impl<T: Display> MyTrait for T`) give a trait to every type that already has some capability.',
        ],
        deep: [
          {
            h: 'Generic parameter or associated type?',
            text: ['A frequent design question. The rule of thumb: if a type can implement the trait several ways, use a generic parameter; if there is exactly one natural answer, use an associated type.'],
            table: {
              head: ['', 'Generic parameter `Trait<T>`', 'Associated type `type Item`'],
              rows: [
                ['Impls per type', 'Many: `impl From<u8> for X`, `impl From<&str> for X`', 'One: a Counter yields one kind of Item'],
                ['At the use site', 'Sometimes needs annotations to pick one', 'Inferred from the type'],
                ['Examples', '`From<T>`, `Add<Rhs>`, `PartialEq<Rhs>`', '`Iterator::Item`, `Deref::Target`, `Add::Output`'],
              ],
            },
          },
          {
            h: 'Coherence and the newtype escape hatch',
            text: [
              'You can’t write `impl Display for Vec<i32>`: neither the trait nor the type is yours, and if two crates did it, the program would have two conflicting answers. The fix is a newtype, `struct Scores(Vec<i32>)`, which is yours. It costs nothing at runtime and lets you add any trait.',
            ],
            code: r`use std::fmt;

struct Scores(Vec<i32>);   // a newtype we own

impl fmt::Display for Scores {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let parts: Vec<String> = self.0.iter().map(|s| s.to_string()).collect();
        write!(f, "[{}] (avg {:.1})", parts.join(" | "), self.0.iter().sum::<i32>() as f64 / self.0.len() as f64)
    }
}

fn main() {
    println!("{}", Scores(vec![7, 9, 8]));
}`,
          },
          {
            h: 'Types as a design tool',
            text: [
              'The strongest Rust designs push rules into types: an enum where a value can only be one of a few states, a newtype that can only be built by a validating constructor, a typestate builder whose methods only exist in the right order. The more rules the types carry, the fewer tests and runtime checks you need. See the Type-driven design lesson in the Expert corner for the full toolkit.',
            ],
          },
        ],
        examples: [
          {
            title: 'A blanket impl adds a capability to everything',
            note: 'Describe is implemented once, for every T that is Debug. Integers, strings, vectors and your own derived types all get .describe() for free.',
            code: r`use std::fmt::Debug;

trait Describe {
    fn describe(&self) -> String;
}

// Blanket impl: any Debug type is Describe.
impl<T: Debug> Describe for T {
    fn describe(&self) -> String {
        let s = format!("{self:?}");
        if s.len() > 24 { format!("{}… ({} chars)", &s[..24], s.len()) } else { s }
    }
}

#[derive(Debug)]
struct Point { x: i32, y: i32 }

fn main() {
    println!("{}", 42.describe());
    println!("{}", "hello".describe());
    println!("{}", vec![1, 2, 3].describe());
    println!("{}", Point { x: 3, y: -4 }.describe());
    println!("{}", (0..15).collect::<Vec<_>>().describe());
}`,
            output: r`42
"hello"
[1, 2, 3]
Point { x: 3, y: -4 }
[0, 1, 2, 3, 4, 5, 6, 7,… (50 chars)`,
            experiments: [
              { label: 'Also implement it by hand for Point', find: 'fn main() {', replace: 'impl Describe for Point {\n    fn describe(&self) -> String { "a point".into() }\n}\n\nfn main() {', explain: 'Point already gets Describe from the blanket impl, so a second impl conflicts (E0119). Coherence guarantees one answer per type.' },
              { label: 'Remove Debug from Point', find: '#[derive(Debug)]\nstruct Point', replace: 'struct Point', explain: 'Without Debug, Point doesn’t satisfy the blanket impl’s bound, so it has no describe() method (E0599).' },
            ],
          },
          {
            title: 'Associated types in your own trait',
            note: 'Each Parser decides its own Output type. Callers never have to name it; it follows from which parser they use.',
            code: r`trait Parser {
    type Output;
    fn parse(&self, input: &str) -> Option<Self::Output>;
}

struct IntParser;
struct ListParser;

impl Parser for IntParser {
    type Output = i64;
    fn parse(&self, input: &str) -> Option<i64> {
        input.trim().parse().ok()
    }
}

impl Parser for ListParser {
    type Output = Vec<String>;
    fn parse(&self, input: &str) -> Option<Vec<String>> {
        let items: Vec<String> = input.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
        if items.is_empty() { None } else { Some(items) }
    }
}

fn parse_or_report<P: Parser>(p: &P, input: &str) -> String
where
    P::Output: std::fmt::Debug,
{
    match p.parse(input) {
        Some(v) => format!("{input:?} -> {v:?}"),
        None => format!("{input:?} -> could not parse"),
    }
}

fn main() {
    println!("{}", parse_or_report(&IntParser, " 42 "));
    println!("{}", parse_or_report(&IntParser, "forty-two"));
    println!("{}", parse_or_report(&ListParser, "a, b,, c"));
}`,
            output: r`" 42 " -> 42
"forty-two" -> could not parse
"a, b,, c" -> ["a", "b", "c"]`,
            experiments: [
              { label: 'Drop the Debug bound on Output', find: 'where\n    P::Output: std::fmt::Debug,\n', replace: '', explain: 'Inside the generic function, nothing says Output can be printed with {:?}, so the format fails (E0277). Bounds can constrain associated types too.' },
              { label: 'Return the wrong type', find: 'fn parse(&self, input: &str) -> Option<i64> {', replace: 'fn parse(&self, input: &str) -> Option<u64> {', explain: 'The impl said Output = i64, so the method must return Option<i64>. The signature no longer matches the trait (E0053).' },
            ],
          },
        ],
        remember: [
          'Types say what a value is; traits say what it can do',
          'Orphan rule: own the trait or the type (or use a newtype)',
          'One natural answer → associated type; many → generic',
          'Blanket impls: impl<T: Cap> Trait for T',
        ],
        mistake: {
          bad: r`impl std::fmt::Display for Vec<String> {   // E0117
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { todo!() }
}`,
          why: 'Neither Display nor Vec is defined in your crate, so the orphan rule forbids it: only impls involving a local type are allowed.',
          fix: r`struct Lines(Vec<String>);
impl std::fmt::Display for Lines {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "{}", self.0.join("\n"))
    }
}`,
        },
        quiz: {
          q: 'Why does Iterator use an associated type (type Item) instead of Iterator<T>?',
          options: ['It is faster at runtime', 'Each iterator yields exactly one kind of item, so callers shouldn’t have to name it', 'Generic traits are not allowed', 'For backwards compatibility only'],
          answer: 1,
          why: 'An iterator type has one natural item type. An associated type expresses that, and lets the compiler infer it everywhere.',
        },
      },
    ],
  },
];

export const partsSkill = [
  {
    part: 'Skill builder',
    lessons: [
      {
        id: 'roadmap',
        title: 'Your Rust roadmap: beginner to expert',
        tag: 'stages, milestones, resources',
        official: 'https://www.rust-lang.org/learn',
        intro: 'Rust rewards learning in the right order. Trying async or lifetimes on day two is the most common way to give up. This roadmap splits the journey into seven stages, each with goals, the lessons on this site that cover it, something to build, and a clear sign that you are ready to move on.',
        points: [
          'Go in order: syntax → ownership → modelling data → traits and errors → idiomatic collections and iterators → concurrency and async → unsafe, FFI and macros.',
          'Build something small at every stage. Reading alone won’t make the borrow checker click.',
          'Clone freely and use `String` in structs while learning. Optimise ownership later.',
          'Read compiler errors to the end: they usually include the fix. Run `cargo clippy` for idiom tips.',
          'Most people feel productive after 4 to 8 weeks of regular practice, and fluent after a few months of real projects.',
        ],
        deep: [
          {
            h: 'The seven stages',
            text: ['Use this as a checklist. Tick lessons off in the sidebar as you go.'],
            table: {
              head: ['Stage', 'Goals', 'Lessons here', 'Build this', 'Ready when'],
              rows: [
                ['0. Set up', 'rustup, cargo, editor with rust-analyzer', 'Hello, Rust; Your toolbox', 'Hello world, guessing game', '`cargo run`, `check`, `clippy` feel normal'],
                ['1. Basics', 'Variables, types, functions, control flow', 'Start here', 'FizzBuzz, temperature converter', 'You can write small programs without looking things up'],
                ['2. Ownership', 'Moves, borrows, slices, String vs &str', 'Ownership part, One model for ownership', 'Word counter, text stats', 'E0382 and E0502 make sense on sight'],
                ['3. Data', 'Structs, enums, match, modules', 'Shaping data', 'Inventory or library system', 'You reach for enums instead of flags'],
                ['4. Abstraction', 'Traits, generics, error handling, lifetimes', 'Reusable code, Error design, Thinking in traits', 'A CLI with clean errors', '? and custom error types feel easy'],
                ['5. Idioms', 'Iterators, closures, collections, testing', 'Closures & iterators, Drills', 'Log analyser project', 'You write iterator chains by default'],
                ['6. Concurrency', 'Threads, channels, Arc/Mutex, async/tokio', 'Power tools, Concurrent job queue', 'Job queue, small axum API', 'You can explain Send/Sync'],
                ['7. Expert', 'Unsafe, FFI, macros, performance, API design', 'Expert corner, Mental models', 'Interpreter, WASM or embedded project', 'You review others’ unsafe code'],
              ],
            },
          },
          {
            h: 'Resources worth your time',
            text: [
              'Free and official: The Rust Programming Language (“the Book”), Rust by Example, Rustlings (small exercises that run in your terminal), the standard library docs, and Google’s Comprehensive Rust course. For practice with mentoring: the Exercism Rust track.',
              'Books for later stages: Rust for Rustaceans (Jon Gjengset) for intermediate to advanced idioms, Rust Atomics and Locks (Mara Bos, free online) for concurrency, Zero To Production in Rust (Luca Palmieri) for web backends, and the Rustonomicon for unsafe code. This Week in Rust is a good newsletter to follow.',
            ],
          },
          {
            h: 'How to practise well',
            text: [
              'Short daily sessions beat long weekly ones. Re-type examples rather than copying them. When the compiler rejects something, try to predict the error code before reading it. Once a week, take something you wrote earlier and make it more idiomatic using clippy’s suggestions. And read real code: ripgrep, serde and tokio are all well-commented.',
            ],
          },
        ],
        examples: [
          {
            title: 'Where am I on the roadmap?',
            note: 'A self-check. Answer honestly by flipping the booleans (or use the What if chips), and the program tells you which stage to focus on next.',
            code: r`struct Skill {
    stage: u8,
    name: &'static str,
    confident: bool,
}

fn main() {
    let skills = [
        Skill { stage: 1, name: "variables, functions, loops", confident: true },
        Skill { stage: 2, name: "moves vs borrows, String vs &str", confident: true },
        Skill { stage: 3, name: "structs, enums and match", confident: true },
        Skill { stage: 4, name: "traits, generics, ? and error types", confident: false },
        Skill { stage: 5, name: "iterator chains and closures", confident: false },
        Skill { stage: 6, name: "threads, Arc/Mutex, async", confident: false },
        Skill { stage: 7, name: "unsafe, FFI, macros", confident: false },
    ];

    let done = skills.iter().take_while(|s| s.confident).count();
    println!("solid stages: {done} of {}", skills.len());
    match skills.iter().find(|s| !s.confident) {
        Some(next) => println!("focus next: stage {} ({})", next.stage, next.name),
        None => println!("all stages done: time to contribute to open source!"),
    }
    let bar: String = skills.iter().map(|s| if s.confident { '#' } else { '.' }).collect();
    println!("[{bar}]");
}`,
            output: r`solid stages: 3 of 7
focus next: stage 4 (traits, generics, ? and error types)
[###....]`,
            experiments: [
              { label: 'Master traits and errors', find: 'name: "traits, generics, ? and error types", confident: false', replace: 'name: "traits, generics, ? and error types", confident: true', explain: 'take_while stops at the first false, so the next focus moves to stage 5.' },
              { label: 'Skip ahead to async', find: 'name: "threads, Arc/Mutex, async", confident: false', replace: 'name: "threads, Arc/Mutex, async", confident: true', explain: 'The count of solid stages doesn’t change: take_while only counts the unbroken run from the start. Gaps lower down still need filling first, which is the point of the roadmap.' },
            ],
          },
        ],
        remember: [
          'Syntax → ownership → data → traits/errors → idioms → concurrency → expert',
          'Build something at every stage',
          'Clone freely while learning; optimise later',
          'The Book, Rustlings, Exercism, Rust for Rustaceans',
        ],
        mistake: {
          bad: r`// Week 1: "I'll learn Rust by writing an async web crawler"
#[tokio::main]
async fn main() { /* lifetimes, Pin, Send futures... */ }`,
          why: 'Async combines ownership, traits, generics, lifetimes and closures. Starting there means fighting all of them at once.',
          fix: r`// Week 1-2: CLI tools with std only
// Week 3-4: structs, enums, errors, tests
// Then threads, then async`,
        },
        quiz: {
          q: 'You keep getting E0382 and E0502. Which stage should you focus on?',
          options: ['Async and tokio', 'Ownership and borrowing', 'Macros', 'Unsafe Rust'],
          answer: 1,
          why: 'Those are the classic move and borrow errors. Stage 2 (ownership) is the foundation everything else rests on.',
        },
      },
      {
        id: 'must-know',
        title: 'Must-know essentials checklist',
        tag: 'the core every Rust developer uses daily',
        official: 'https://doc.rust-lang.org/std/',
        intro: 'This is the short list: the ideas, APIs and habits that show up in nearly every Rust program. If you know everything on this page cold, you can read most Rust code and write solid everyday Rust. Tick off each line in the Remember card as it sticks.',
        points: [
          'Ownership: one owner, moves by default, `&` to lend, `&mut` to lend exclusively, `.clone()` for a real copy.',
          'Text: `String` owns, `&str` borrows. Parameters take `&str`; struct fields usually hold `String`.',
          'Errors: `Option` for maybe-absent, `Result` for may-fail, `?` to pass errors up, `unwrap` only in tests and prototypes.',
          'Data: `struct` for “and”, `enum` for “or”, `match` must cover every case.',
          'Daily tools: `cargo check`, `cargo clippy`, `cargo fmt`, `cargo test`, `cargo doc --open`.',
        ],
        deep: [
          {
            h: 'The std APIs you will use every day',
            text: ['If you learn only these, you will still be well equipped.'],
            table: {
              head: ['Area', 'Know these'],
              rows: [
                ['Option', '`map`, `and_then`, `unwrap_or`, `unwrap_or_default`, `ok_or`, `as_ref`, `as_deref`, `take`, `if let Some(x)`'],
                ['Result', '`?`, `map_err`, `ok`, `unwrap_or_else`, `expect`, `is_ok`'],
                ['Iterator', '`iter`/`iter_mut`/`into_iter`, `map`, `filter`, `filter_map`, `enumerate`, `zip`, `take`, `skip`, `rev`, `sum`, `count`, `collect`, `fold`, `any`, `all`, `find`, `position`, `max_by_key`, `chain`, `flat_map`'],
                ['Vec / slices', '`push`, `pop`, `len`, `get`, `first`, `last`, `contains`, `sort`, `sort_by_key`, `dedup`, `retain`, `extend`, `windows`, `chunks`, `join`'],
                ['String / &str', '`push_str`, `format!`, `trim`, `split`, `split_whitespace`, `lines`, `chars`, `parse`, `to_lowercase`, `starts_with`, `contains`, `replace`'],
                ['HashMap', '`insert`, `get`, `entry().or_insert()`, `or_default`, `contains_key`, `remove`, `iter`, `values`'],
                ['Traits to derive', '`Debug`, `Clone`, `Copy`, `PartialEq`, `Eq`, `Hash`, `PartialOrd`, `Ord`, `Default`'],
                ['Traits to implement', '`Display`, `From`, `Iterator`, `Error`, `Drop` (rarely)'],
              ],
            },
          },
          {
            h: 'Ten habits of solid Rust code',
            text: [
              '1) Take `&str` and `&[T]` parameters, not `&String` and `&Vec<T>`. 2) Return owned values from constructors. 3) Prefer iterators to index loops. 4) Make illegal states unrepresentable with enums. 5) Use `?` and a real error type instead of `unwrap`. 6) Derive `Debug` on every type. 7) Keep `unsafe` out of application code. 8) Write tests next to the code with `#[cfg(test)]`. 9) Let `cargo fmt` decide style. 10) Treat clippy warnings as free code review.',
            ],
          },
          {
            h: 'Concepts you should be able to explain',
            text: [
              'Move vs copy vs clone. Why `&mut` is exclusive. What a lifetime annotation means (and doesn’t). Static vs dynamic dispatch. What `Send` and `Sync` mean. Why iterators are lazy. Why `HashMap` iteration order is random. The difference between `panic!` and returning `Err`. If you can explain these to a colleague, you understand Rust’s core.',
            ],
          },
        ],
        examples: [
          {
            title: 'The essentials in one program',
            note: 'A small grade report that touches most of the checklist: structs, enums, Option, Result with ?, iterators, HashMap entry, Display and sorting.',
            code: r`use std::collections::HashMap;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
enum Grade { A, B, C, F }

impl Grade {
    fn from_score(s: u32) -> Grade {
        match s {
            90..=100 => Grade::A,
            75..=89 => Grade::B,
            60..=74 => Grade::C,
            _ => Grade::F,
        }
    }
}

#[derive(Debug)]
struct Student { name: String, score: u32 }

impl fmt::Display for Student {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:<5} {:>3} {:?}", self.name, self.score, Grade::from_score(self.score))
    }
}

fn parse_line(line: &str) -> Result<Student, String> {
    let (name, score) = line.split_once(':').ok_or(format!("no ':' in {line:?}"))?;
    let score: u32 = score.trim().parse().map_err(|e| format!("{line:?}: {e}"))?;
    if score > 100 {
        return Err(format!("{line:?}: score above 100"));
    }
    Ok(Student { name: name.trim().to_string(), score })
}

fn main() {
    let input = "ana: 93\nbo: 71\ncy: abc\ndee: 88\neve 50\nfin: 59";
    let (ok, bad): (Vec<_>, Vec<_>) = input.lines().map(parse_line).partition(|r| r.is_ok());
    let mut students: Vec<Student> = ok.into_iter().map(Result::unwrap).collect();
    students.sort_by_key(|s| std::cmp::Reverse(s.score));

    for s in &students {
        println!("{s}");
    }
    for e in bad.into_iter().filter_map(Result::err) {
        println!("skipped: {e}");
    }

    let mut per_grade: HashMap<Grade, usize> = HashMap::new();
    for s in &students {
        *per_grade.entry(Grade::from_score(s.score)).or_default() += 1;
    }
    let mut summary: Vec<_> = per_grade.into_iter().collect();
    summary.sort();
    println!("{summary:?}");
    let best = students.first().map(|s| s.name.as_str()).unwrap_or("nobody");
    println!("best: {best}");
}`,
            output: r`ana    93 A
dee    88 B
bo     71 C
fin    59 F
skipped: "cy: abc": invalid digit found in string
skipped: no ':' in "eve 50"
[(A, 1), (B, 1), (C, 1), (F, 1)]
best: ana`,
            experiments: [
              { label: 'Forget the F grade', find: '            _ => Grade::F,\n', replace: '', explain: 'Scores are u32, and 0..=59 and 101.. are not covered, so the match isn’t exhaustive (E0004). match must cover every possible value.' },
              { label: 'unwrap instead of ?', find: 'let score: u32 = score.trim().parse().map_err(|e| format!("{line:?}: {e}"))?;', replace: 'let score: u32 = score.trim().parse().unwrap();', explain: 'It compiles, but “cy: abc” now panics the whole program instead of being skipped with a message. That is why ? and real errors are on the must-know list.' },
            ],
          },
        ],
        remember: [
          'One owner; & lends; &mut lends exclusively; clone copies',
          '&str in parameters, String in structs',
          'Option / Result / ? — unwrap only in tests',
          'struct = and, enum = or, match is exhaustive',
          'Iterators are lazy; collect() needs a type',
          'Derive Debug, Clone, PartialEq; implement Display',
          'HashMap entry().or_insert() for counting',
          'cargo check, clippy, fmt, test before every commit',
        ],
        mistake: {
          bad: r`fn count_words(text: &String) -> usize { text.split(' ').count() }
let n = count_words(&"a b c".to_string());`,
          why: '&String only accepts Strings, forcing callers to allocate. Clippy flags this (ptr_arg).',
          fix: r`fn count_words(text: &str) -> usize { text.split_whitespace().count() }
let n = count_words("a b c");   // works with &String too, via deref`,
        },
        quiz: {
          q: 'Which parameter type is most flexible for read-only text?',
          options: ['String', '&String', '&str', 'Box<str>'],
          answer: 2,
          why: '&str accepts string literals, slices and (through deref coercion) &String, without forcing an allocation.',
        },
      },
      {
        id: 'drills-ownership',
        title: 'Drills: ownership & borrowing',
        tag: 'predict, fix, refactor',
        official: 'https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html',
        intro: 'Short, focused exercises. Each drill shows a program: predict the output (or the error) before pressing Run, then use the What if chips to break and fix it. Doing ten minutes of these a day is the fastest way to make ownership automatic.',
        points: [
          'Predict first, then run: guessing wrong is where the learning happens.',
          'For every error, name which rule broke: moved value, outlived owner, or reader/writer conflict.',
          'Try at least two fixes per error: borrow instead of move, clone, restructure, or shorten a borrow.',
          'Prefer the fix that removes the conflict over the one that hides it with `clone()`.',
          'Repeat drills a few days later. Recognition speed is the goal.',
        ],
        deep: [
          {
            h: 'Drill 1: predict the output',
            text: ['Which lines print, in what order? Think about when each value is dropped. Then press Run.'],
            code: r`struct Noisy(&'static str);
impl Drop for Noisy {
    fn drop(&mut self) { println!("drop {}", self.0); }
}

fn main() {
    let a = Noisy("a");
    let b = Noisy("b");
    {
        let c = Noisy("c");
        let _ = Noisy("temp");
        println!("inner end");
    }
    let moved = a;
    drop(b);
    println!("main end");
}`,
          },
          {
            h: 'Drill 2: make it compile, two ways',
            text: [
              'This version is already fixed. Try to write the broken version in your head: `let first = &names[0]; names.push(...); println!("{first}");`. Fix A (below) ends the borrow before the push by copying out what you need. Fix B would be to do the push first. Which is better depends on what the code means.',
            ],
            code: r`fn main() {
    let mut names = vec![String::from("ana"), String::from("bo")];

    // Fix A: take an owned copy of what you need, so no borrow is alive during push.
    let first = names[0].clone();
    names.push(String::from("cy"));
    println!("first was {first}, now {} names", names.len());

    // Fix B: just reorder, so the borrow starts after the mutation.
    names.push(String::from("dee"));
    let last = &names[names.len() - 1];
    println!("last is {last}");
}`,
          },
          {
            h: 'Drill 3: choose the parameter type',
            text: [
              'For each function, pick `T`, `&T` or `&mut T`: `fn print_report(r: ?)` (reads only) → `&Report`. `fn add_line(r: ?, line: &str)` (changes it) → `&mut Report`. `fn send(r: ?)` (hands it to another thread or stores it) → `Report`. The rule: borrow if you only need it during the call, take ownership if you need to keep it.',
            ],
          },
        ],
        examples: [
          {
            title: 'Drill 4: the borrow puzzle box',
            note: 'Four small functions, each using the right kind of access. Every What if chip breaks exactly one rule; name the rule before reading the explanation.',
            code: r`#[derive(Debug)]
struct Report { title: String, lines: Vec<String> }

fn word_count(r: &Report) -> usize {
    r.lines.iter().map(|l| l.split_whitespace().count()).sum()
}

fn add_line(r: &mut Report, line: &str) {
    r.lines.push(line.to_string());
}

fn longest_line(r: &Report) -> &str {
    r.lines.iter().max_by_key(|l| l.len()).map(|s| s.as_str()).unwrap_or("")
}

fn archive(r: Report) -> String {
    format!("archived {:?} with {} lines", r.title, r.lines.len())
}

fn main() {
    let mut r = Report { title: "Daily".into(), lines: vec![] };
    add_line(&mut r, "shipped the login page");
    add_line(&mut r, "fixed two bugs");

    let longest = longest_line(&r);
    println!("longest: {longest}");
    println!("words: {}", word_count(&r));

    add_line(&mut r, "wrote tests");
    println!("{}", archive(r));
}`,
            output: r`longest: shipped the login page
words: 7
archived "Daily" with 3 lines`,
            experiments: [
              { label: 'Use longest after adding a line', find: '    add_line(&mut r, "wrote tests");\n', replace: '    add_line(&mut r, "wrote tests");\n    println!("still longest: {longest}");\n', explain: 'Reader/writer conflict: longest borrows from r, and add_line needs exclusive access while that borrow is still used afterwards (E0502).' },
              { label: 'Print the report after archiving', find: '    println!("{}", archive(r));', replace: '    println!("{}", archive(r));\n    println!("{:?}", r);', explain: 'Moved value: archive took ownership, so r is gone (E0382). If archive only needed to read, it should take &Report.' },
            ],
          },
          {
            title: 'Drill 5: refactor away the clones',
            note: 'A beginner version cloned everything to keep the compiler quiet. This version borrows instead; the What if chips show which clones were really needed.',
            code: r`fn initials(names: &[String]) -> String {
    names.iter().filter_map(|n| n.chars().next()).collect()
}

fn shout_all(names: &mut [String]) {
    for n in names.iter_mut() {
        *n = n.to_uppercase();
    }
}

fn main() {
    let mut team = vec![String::from("ana"), String::from("bo"), String::from("cy")];

    println!("initials: {}", initials(&team));   // borrow, no clone
    let backup = team.clone();                    // a clone that IS needed: we want the old values
    shout_all(&mut team);
    println!("now: {team:?}");
    println!("before: {backup:?}");
}`,
            output: r`initials: abc
now: ["ANA", "BO", "CY"]
before: ["ana", "bo", "cy"]`,
            experiments: [
              { label: 'Keep a reference instead of the backup clone', find: 'let backup = team.clone();', replace: 'let backup = &team;', explain: 'A reference would see the shouted names (if it were allowed at all): backup is used after shout_all mutates team, which is a reader/writer conflict (E0502). Here the clone is the right tool.' },
              { label: 'Pass the Vec by value', find: 'println!("initials: {}", initials(&team));', replace: 'println!("initials: {}", initials(team));', explain: 'initials expects &[String], a borrow. Passing team itself is a type mismatch, and if it compiled it would move team away.' },
            ],
          },
        ],
        remember: [
          'Predict, run, then name the broken rule',
          'Borrow if you only need it during the call',
          'Take ownership if you need to keep it',
          'Clone when you truly need two independent values',
        ],
        mistake: {
          bad: r`fn total_len(v: Vec<String>) -> usize { v.iter().map(|s| s.len()).sum() }
let n = total_len(names.clone());   // clone just to call a read-only fn`,
          why: 'The function only reads, but it takes ownership, so callers clone the whole Vec to keep using it.',
          fix: r`fn total_len(v: &[String]) -> usize { v.iter().map(|s| s.len()).sum() }
let n = total_len(&names);`,
        },
        quiz: {
          q: 'A function needs to store a String inside a struct it returns. What parameter type fits best?',
          options: ['&str, then clone inside', 'String (take ownership)', '&mut String', '&String'],
          answer: 1,
          why: 'If the function keeps the value, taking ownership lets the caller move it in for free, or clone only if they still need it. (Taking &str and calling to_string() is also common for convenience.)',
        },
      },
      {
        id: 'drills-iterators',
        title: 'Drills: iterators & closures',
        tag: 'loops → chains, adapters, collect',
        official: 'https://doc.rust-lang.org/std/iter/trait.Iterator.html',
        intro: 'Iterator fluency is what makes Rust code short and fast. These drills take ordinary loops and turn them into iterator chains, one adapter at a time. Run each, then use the What if chips to see what each adapter really does.',
        points: [
          '`iter()` borrows items, `iter_mut()` borrows them mutably, `into_iter()` takes ownership.',
          'Adapters (`map`, `filter`, `zip`…) are lazy; consumers (`sum`, `collect`, `count`, `for`) do the work.',
          '`filter_map` = filter + map in one step, ideal with `Option` (e.g. parsing).',
          '`fold` is the general “reduce”: anything you can do with a loop and an accumulator.',
          '`collect` can build a `Vec`, `String`, `HashMap`, `HashSet`, or a `Result<Vec<_>, _>` that stops at the first error.',
        ],
        deep: [
          {
            h: 'Drill 1: loop → chain',
            text: ['The same computation written as a loop and as a chain. Predict both results, then run.'],
            code: r`fn main() {
    let words = ["apple", "kiwi", "banana", "fig", "cherry"];

    // Loop version
    let mut lens = Vec::new();
    for w in words.iter() {
        if w.len() > 3 {
            lens.push(w.len());
        }
    }

    // Chain version
    let lens2: Vec<usize> = words.iter().filter(|w| w.len() > 3).map(|w| w.len()).collect();

    println!("{lens:?} {lens2:?} same: {}", lens == lens2);
}`,
          },
          {
            h: 'Drill 2: collect into different shapes',
            text: ['One source, four destinations. The type annotation decides what collect builds.'],
            code: r`use std::collections::{BTreeMap, HashSet};

fn main() {
    let raw = ["3", "1", "4", "1", "5", "x", "9"];

    let nums: Vec<i32> = raw.iter().filter_map(|s| s.parse().ok()).collect();
    let unique: HashSet<i32> = nums.iter().copied().collect();
    let text: String = nums.iter().map(|n| n.to_string()).collect::<Vec<_>>().join("-");
    let index: BTreeMap<usize, &str> = raw.iter().copied().enumerate().collect();
    let all: Result<Vec<i32>, _> = raw.iter().map(|s| s.parse::<i32>()).collect();

    println!("{nums:?}");
    println!("{} unique", unique.len());
    println!("{text}");
    println!("{:?}", index.get(&5));
    println!("all parsed? {}", all.is_ok());
}`,
          },
          {
            h: 'Drill 3: closures capture',
            text: [
              'A closure borrows what it uses by default, or mutably borrows if it changes it, or takes ownership with `move`. Predict whether each line compiles: a closure that changes `count` must be declared `let mut`; a closure returned from a function needs `move`, because the locals it uses die when the function returns.',
            ],
            code: r`fn make_adder(n: i32) -> impl Fn(i32) -> i32 {
    move |x| x + n          // move: n is copied into the closure
}

fn main() {
    let mut count = 0;
    let mut tick = || count += 1;   // mutably borrows count
    tick();
    tick();
    println!("count = {count}");    // borrow ended: we can read count again

    let add5 = make_adder(5);
    println!("{}", add5(10));
}`,
          },
        ],
        examples: [
          {
            title: 'Drill 4: a sales report with only iterators',
            note: 'No loops at all. Read each chain from top to bottom and say what type flows out of each line.',
            code: r`use std::collections::HashMap;

fn main() {
    let sales = "north,120\nsouth,80\nnorth,45\neast,bad\nwest,300\nsouth,60";

    let rows: Vec<(&str, u32)> = sales
        .lines()
        .filter_map(|l| l.split_once(','))
        .filter_map(|(region, amount)| amount.parse().ok().map(|a| (region, a)))
        .collect();

    let total: u32 = rows.iter().map(|(_, a)| a).sum();
    let biggest = rows.iter().max_by_key(|(_, a)| *a).unwrap();
    let per_region = rows.iter().fold(HashMap::new(), |mut m, (r, a)| {
        *m.entry(*r).or_insert(0) += a;
        m
    });
    let mut regions: Vec<_> = per_region.into_iter().collect();
    regions.sort_by(|a, b| b.1.cmp(&a.1));

    println!("{} valid rows, total {total}", rows.len());
    println!("biggest sale: {biggest:?}");
    println!("{regions:?}");
    let pairs: Vec<String> = rows.windows(2).map(|w| format!("{}>{}", w[0].1, w[1].1)).collect();
    println!("{}", pairs.join(" "));
}`,
            output: r`5 valid rows, total 605
biggest sale: ("west", 300)
[("west", 300), ("north", 165), ("south", 140)]
120>80 80>45 45>300 300>60`,
            experiments: [
              { label: 'Use map instead of filter_map', find: '.filter_map(|l| l.split_once(\',\'))', replace: '.map(|l| l.split_once(\',\'))', explain: 'map keeps the Option wrapper, so the next step receives Option<(&str, &str)>, not a tuple: “mismatched types”. filter_map unwraps Some and drops None.' },
              { label: 'Let fold borrow the map', find: 'fold(HashMap::new(), |mut m, (r, a)| {', replace: 'fold(HashMap::<&str, u32>::new(), |m, (r, a)| {', explain: 'The accumulator is passed by value into each step. To change it, the closure parameter must be mut (E0596).' },
            ],
          },
          {
            title: 'Drill 5: write your own iterator',
            note: 'Implementing Iterator means writing one method, next(). Every adapter then works on your type for free.',
            code: r`struct Countdown { n: u32 }

impl Iterator for Countdown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.n == 0 {
            None
        } else {
            self.n -= 1;
            Some(self.n + 1)
        }
    }
}

fn main() {
    let launch: Vec<u32> = Countdown { n: 5 }.collect();
    println!("{launch:?}");

    let evens: Vec<u32> = Countdown { n: 10 }.filter(|n| n % 2 == 0).collect();
    println!("{evens:?}");

    let sum_sq: u32 = Countdown { n: 4 }.map(|n| n * n).sum();
    println!("sum of squares: {sum_sq}");

    for (i, n) in (Countdown { n: 3 }).zip(["three", "two", "one"]).enumerate() {
        println!("{i}: {n:?}");
    }
}`,
            output: r`[5, 4, 3, 2, 1]
[10, 8, 6, 4, 2]
sum of squares: 30
0: (3, "three")
1: (2, "two")
2: (1, "one")`,
            experiments: [
              { label: 'Never return None', find: 'if self.n == 0 {\n            None\n        } else {', replace: 'if false {\n            None\n        } else {', explain: 'An iterator that never ends makes collect() run forever, until n underflows: subtracting 1 from 0 panics in debug builds. Adapters trust next() to eventually return None.' },
              { label: 'Forget the Item type', find: '    type Item = u32;\n', replace: '', explain: 'Item is a required associated type: E0046, not all trait items implemented.' },
            ],
          },
        ],
        remember: [
          'iter / iter_mut / into_iter = borrow / borrow mut / own',
          'Adapters are lazy; consumers do the work',
          'filter_map for parsing; fold for anything',
          'collect into Vec, String, HashMap, Result<Vec<_>, _>',
        ],
        mistake: {
          bad: r`let doubled = v.iter().map(|x| x * 2);
println!("{:?}", doubled);   // prints Map { iter: Iter([...]) }`,
          why: 'map() returns a lazy adapter, not a Vec. Nothing has been computed yet.',
          fix: r`let doubled: Vec<i32> = v.iter().map(|x| x * 2).collect();
println!("{:?}", doubled);`,
        },
        quiz: {
          q: 'What does collect::<Result<Vec<i32>, _>>() do if one item is an Err?',
          options: ['Skips it', 'Panics', 'Stops and returns that Err', 'Returns a Vec with the Err inside'],
          answer: 2,
          why: 'Collecting into Result short-circuits: the first Err is returned and the rest of the iterator is not consumed.',
        },
      },
      {
        id: 'drills-traits',
        title: 'Drills: traits, generics & errors',
        tag: 'design small traits, bounds, error types',
        official: 'https://doc.rust-lang.org/book/ch10-00-generics.html',
        intro: 'These drills practise the abstraction tools: writing a small trait, adding the right bounds, converting between error types with `From`, and choosing between generics and trait objects. Each one is a working program with chips that break it in instructive ways.',
        points: [
          'Start with concrete code; extract a trait only when a second type needs the same behaviour.',
          'Add bounds one at a time, guided by the compiler’s “consider restricting type parameter” hints.',
          'Implement `From<SourceError> for MyError` so `?` converts errors automatically.',
          'Use generics for speed and when one type is used at a time; `dyn Trait` for mixed collections.',
          'Implement `std::error::Error` and `Display` for library error types.',
        ],
        deep: [
          {
            h: 'Drill 1: add the missing bounds',
            text: ['This generic function needs three capabilities. Before reading the signature, list them by looking at the body: comparing, copying out of a slice, and printing.'],
            code: r`use std::fmt::Display;

fn top_two<T: PartialOrd + Copy + Display>(items: &[T]) -> String {
    let mut sorted: Vec<T> = items.to_vec();
    sorted.sort_by(|a, b| b.partial_cmp(a).unwrap());
    match sorted.as_slice() {
        [a, b, ..] => format!("{a} and {b}"),
        [a] => format!("only {a}"),
        [] => "nothing".to_string(),
    }
}

fn main() {
    println!("{}", top_two(&[3, 9, 4]));
    println!("{}", top_two(&[1.5]));
    println!("{}", top_two::<char>(&[]));
}`,
          },
          {
            h: 'Drill 2: generic or dyn?',
            text: [
              'For each case, decide: a) a function that formats any one kind of number → generic. b) a list of plugins of different types → `Vec<Box<dyn Plugin>>`. c) a hot loop over millions of items of one type → generic (inlinable). d) a function returning one of two different iterator types depending on a flag → `Box<dyn Iterator>` (or an enum). The deciding question: is the concrete type known at compile time, and is it always the same one?',
            ],
          },
        ],
        examples: [
          {
            title: 'Drill 3: one trait, three types',
            note: 'A small Priced trait with a default method. A generic function and a dyn collection both use it.',
            code: r`trait Priced {
    fn cents(&self) -> u64;
    fn label(&self) -> String;
    fn display_price(&self) -> String {        // default method
        format!("{}: {}.{:02}", self.label(), self.cents() / 100, self.cents() % 100)
    }
}

struct Book { title: String, cents: u64 }
struct Coffee { size: char }
struct Bundle { items: Vec<Box<dyn Priced>> }

impl Priced for Book {
    fn cents(&self) -> u64 { self.cents }
    fn label(&self) -> String { format!("book {:?}", self.title) }
}
impl Priced for Coffee {
    fn cents(&self) -> u64 { match self.size { 'S' => 250, 'M' => 320, _ => 400 } }
    fn label(&self) -> String { format!("coffee ({})", self.size) }
}
impl Priced for Bundle {
    fn cents(&self) -> u64 { self.items.iter().map(|i| i.cents()).sum::<u64>() * 90 / 100 }
    fn label(&self) -> String { format!("bundle of {}", self.items.len()) }
}

fn cheapest<'a, T: Priced>(a: &'a T, b: &'a T) -> &'a T {
    if a.cents() <= b.cents() { a } else { b }
}

fn main() {
    let b = Book { title: "Rust".into(), cents: 3999 };
    println!("{}", b.display_price());
    println!("cheaper: {}", cheapest(&Coffee { size: 'S' }, &Coffee { size: 'L' }).label());

    let bundle = Bundle { items: vec![Box::new(b), Box::new(Coffee { size: 'M' })] };
    println!("{}", bundle.display_price());
}`,
            output: r`book "Rust": 39.99
cheaper: coffee (S)
bundle of 2: 38.87`,
            experiments: [
              { label: 'Compare a book with a coffee', find: "cheapest(&Coffee { size: 'S' }, &Coffee { size: 'L' })", replace: "cheapest(&Coffee { size: 'S' }, &Book { title: \"Cheap\".into(), cents: 100 })", explain: 'One T means one concrete type for both arguments. A Coffee and a Book are different types (E0308). Use two type parameters or &dyn Priced if you need to mix them.' },
              { label: 'Override the default method', find: '    fn label(&self) -> String { format!("bundle of {}", self.items.len()) }\n', replace: '    fn label(&self) -> String { format!("bundle of {}", self.items.len()) }\n    fn display_price(&self) -> String { format!("{} (10% off!)", self.cents()) }\n', explain: 'Any impl may replace a default method. The bundle now prints its own format; Book still uses the default.' },
            ],
          },
          {
            title: 'Drill 4: errors that convert themselves',
            note: 'Two different source errors (parsing and validation) become one AppError through From impls, so every ? in load() just works.',
            code: r`use std::fmt;
use std::num::ParseIntError;

#[derive(Debug)]
enum AppError {
    Parse(ParseIntError),
    Range { value: i64, max: i64 },
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            AppError::Parse(e) => write!(f, "not a number: {e}"),
            AppError::Range { value, max } => write!(f, "{value} is above the limit of {max}"),
        }
    }
}

impl std::error::Error for AppError {}

impl From<ParseIntError> for AppError {
    fn from(e: ParseIntError) -> Self { AppError::Parse(e) }
}

fn check(value: i64, max: i64) -> Result<i64, AppError> {
    if value > max { Err(AppError::Range { value, max }) } else { Ok(value) }
}

fn load(raw: &str) -> Result<i64, AppError> {
    let n = raw.trim().parse::<i64>()?;   // ParseIntError -> AppError via From
    let n = check(n, 100)?;
    Ok(n * 2)
}

fn main() {
    for raw in ["21", "abc", "500"] {
        match load(raw) {
            Ok(v) => println!("{raw:>4} -> {v}"),
            Err(e) => println!("{raw:>4} -> error: {e}"),
        }
    }
    let boxed: Box<dyn std::error::Error> = Box::new(load("x").unwrap_err());
    println!("as Box<dyn Error>: {boxed}");
}`,
            output: r`  21 -> 42
 abc -> error: not a number: invalid digit found in string
 500 -> error: 500 is above the limit of 100
as Box<dyn Error>: not a number: invalid digit found in string`,
            experiments: [
              { label: 'Remove the From impl', find: 'impl From<ParseIntError> for AppError {\n    fn from(e: ParseIntError) -> Self { AppError::Parse(e) }\n}', replace: '', explain: '? can’t turn a ParseIntError into an AppError any more (E0277: ? couldn’t convert the error). Add the From impl, or map_err by hand.' },
              { label: 'Remove the Error impl', find: 'impl std::error::Error for AppError {}', replace: '', explain: 'Box<dyn Error> needs the Error trait, so the last line fails (E0277). Library errors should implement Error so callers can box them or use anyhow.' },
            ],
          },
        ],
        remember: [
          'Extract a trait when a second type needs it',
          'Bounds = the capabilities the body uses',
          'From impls make ? convert errors',
          'Generic for one known type; dyn for mixed collections',
        ],
        mistake: {
          bad: r`fn total<T>(items: &[T]) -> u64 {
    items.iter().map(|i| i.cents()).sum()   // no method cents on T
}`,
          why: 'A bare T has no capabilities. The compiler can’t assume a method exists (E0599).',
          fix: r`fn total<T: Priced>(items: &[T]) -> u64 {
    items.iter().map(|i| i.cents()).sum()
}`,
        },
        quiz: {
          q: 'What lets ? convert a ParseIntError into your own AppError?',
          options: ['A Display impl', 'impl From<ParseIntError> for AppError', 'derive(Debug)', 'Nothing, it is automatic for all errors'],
          answer: 1,
          why: '? calls From::from on the error before returning it. Without a matching From impl, the conversion fails to compile.',
        },
      },
      {
        id: 'challenges',
        title: 'Progressive challenges',
        tag: 'five levels, from FizzBuzz to an LRU cache',
        official: 'https://exercism.org/tracks/rust',
        intro: 'Five challenges of rising difficulty, each with a spec and hints. Try each one on your own in the Playground first; a reference solution is included so you can compare. Solving all five means you have the core language under your fingers.',
        points: [
          'Level 1: control flow and formatting. Level 2: strings and collections.',
          'Level 3: structs, enums and error handling. Level 4: traits and generics.',
          'Level 5: data structures with ownership: an LRU cache using a HashMap and a VecDeque.',
          'Write tests for the edge cases in the spec before you write the solution.',
          'Afterwards, run clippy on your solution and compare with the reference.',
        ],
        deep: [
          {
            h: 'Level 1: FizzBuzz, but configurable',
            text: ['Spec: print 1 to 15, replacing multiples of each rule’s divisor with its word, and concatenating words when several match (15 → FizzBuzz). Hint: build a String for each number and fall back to the number if it is empty.'],
            code: r`fn fizz(n: u32, rules: &[(u32, &str)]) -> String {
    let words: String = rules.iter().filter(|(d, _)| n % d == 0).map(|(_, w)| *w).collect();
    if words.is_empty() { n.to_string() } else { words }
}

fn main() {
    let rules = [(3, "Fizz"), (5, "Buzz")];
    let out: Vec<String> = (1..=15).map(|n| fizz(n, &rules)).collect();
    println!("{}", out.join(" "));
}`,
          },
          {
            h: 'Level 2: anagram groups',
            text: ['Spec: group words that are anagrams of each other (case-insensitive), sorted, and print groups with more than one word. Hint: the sorted lowercase letters make a perfect HashMap key.'],
            code: r`use std::collections::BTreeMap;

fn main() {
    let words = ["listen", "Silent", "enlist", "google", "banana", "tinsel", "elgoog", "rust"];
    let mut groups: BTreeMap<String, Vec<&str>> = BTreeMap::new();
    for w in words {
        let mut key: Vec<char> = w.to_lowercase().chars().collect();
        key.sort();
        groups.entry(key.into_iter().collect()).or_default().push(w);
    }
    for g in groups.values().filter(|g| g.len() > 1) {
        println!("{g:?}");
    }
}`,
          },
          {
            h: 'Level 3: a bank with errors',
            text: ['Spec: accounts with deposit, withdraw and transfer. Withdrawing too much or using an unknown account returns a typed error, and a failed transfer must leave both balances unchanged. Hint: check everything before changing anything. The reference solution is the first example below.'],
          },
          {
            h: 'Level 4: a generic statistics trait',
            text: ['Spec: write a trait Stats with mean() and max() for any slice of numbers that can be converted into f64. Hint: a blanket impl over `[T] where T: Copy + Into<f64>`.'],
            code: r`trait Stats {
    fn mean(&self) -> Option<f64>;
    fn max_f64(&self) -> Option<f64>;
}

impl<T: Copy + Into<f64>> Stats for [T] {
    fn mean(&self) -> Option<f64> {
        if self.is_empty() { return None; }
        Some(self.iter().map(|&x| x.into()).sum::<f64>() / self.len() as f64)
    }
    fn max_f64(&self) -> Option<f64> {
        self.iter().map(|&x| x.into()).fold(None, |m: Option<f64>, x| Some(m.map_or(x, |m| m.max(x))))
    }
}

fn main() {
    let ints: [i32; 4] = [4, 8, 15, 16];
    let floats = [2.5f32, 7.25];
    let none: [u8; 0] = [];
    println!("{:?} {:?}", ints.mean(), ints.max_f64());
    println!("{:?} {:?}", floats.mean(), floats.max_f64());
    println!("{:?}", none.mean());
}`,
          },
          {
            h: 'Level 5: an LRU cache',
            text: ['Spec: a fixed-capacity cache. get() marks a key as recently used; put() inserts and, when full, evicts the least recently used key. Hint: a HashMap for values plus a VecDeque for usage order. (A production cache would use a linked list for O(1) updates; the lru crate does this.) The reference solution is the second example below.'],
          },
        ],
        examples: [
          {
            title: 'Level 3 solution: a bank with typed errors',
            note: 'Validate everything first, then mutate. That keeps a failed transfer from half-happening.',
            code: r`use std::collections::HashMap;
use std::fmt;

#[derive(Debug, PartialEq)]
enum BankError {
    NoAccount(String),
    Insufficient { need: u64, have: u64 },
}

impl fmt::Display for BankError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            BankError::NoAccount(n) => write!(f, "no account named {n}"),
            BankError::Insufficient { need, have } => write!(f, "need {need}, have {have}"),
        }
    }
}

#[derive(Default)]
struct Bank { accounts: HashMap<String, u64> }

impl Bank {
    fn open(&mut self, name: &str, initial: u64) {
        self.accounts.insert(name.to_string(), initial);
    }
    fn balance(&self, name: &str) -> Result<u64, BankError> {
        self.accounts.get(name).copied().ok_or_else(|| BankError::NoAccount(name.to_string()))
    }
    fn withdraw(&mut self, name: &str, amount: u64) -> Result<u64, BankError> {
        let have = self.balance(name)?;
        if amount > have {
            return Err(BankError::Insufficient { need: amount, have });
        }
        let left = have - amount;
        self.accounts.insert(name.to_string(), left);
        Ok(left)
    }
    fn transfer(&mut self, from: &str, to: &str, amount: u64) -> Result<(), BankError> {
        self.balance(to)?;            // check the target exists before touching anything
        self.withdraw(from, amount)?;
        *self.accounts.get_mut(to).unwrap() += amount;
        Ok(())
    }
}

fn main() {
    let mut bank = Bank::default();
    bank.open("ana", 100);
    bank.open("bo", 20);

    println!("{:?}", bank.transfer("ana", "bo", 30));
    println!("{:?}", bank.transfer("bo", "ana", 500).map_err(|e| e.to_string()));
    println!("{:?}", bank.transfer("ana", "zed", 10).map_err(|e| e.to_string()));
    println!("ana {:?}, bo {:?}", bank.balance("ana"), bank.balance("bo"));
}`,
            output: r`Ok(())
Err("need 500, have 50")
Err("no account named zed")
ana Ok(70), bo Ok(50)`,
            experiments: [
              { label: 'Check the target after withdrawing', find: '        self.balance(to)?;            // check the target exists before touching anything\n        self.withdraw(from, amount)?;', replace: '        self.withdraw(from, amount)?;\n        self.balance(to)?;', explain: 'Now the transfer to zed takes 10 from ana and then fails: ana ends at 60 instead of 70. Money vanished. Order of checks matters.' },
              { label: 'Use u64 subtraction without the check', find: '        if amount > have {\n            return Err(BankError::Insufficient { need: amount, have });\n        }\n', replace: '', explain: '50 - 500 underflows a u64: in a debug build that is a panic (attempt to subtract with overflow), not a negative balance.' },
            ],
          },
          {
            title: 'Level 5 solution: an LRU cache',
            note: 'HashMap for the values, VecDeque for recency (front = oldest). Generic over any hashable, cloneable key.',
            code: r`use std::collections::{HashMap, VecDeque};
use std::hash::Hash;

struct Lru<K, V> {
    cap: usize,
    map: HashMap<K, V>,
    order: VecDeque<K>,
}

impl<K: Hash + Eq + Clone, V> Lru<K, V> {
    fn new(cap: usize) -> Self {
        Lru { cap, map: HashMap::new(), order: VecDeque::new() }
    }

    fn touch(&mut self, k: &K) {
        if let Some(pos) = self.order.iter().position(|x| x == k) {
            let key = self.order.remove(pos).unwrap();
            self.order.push_back(key);
        }
    }

    fn get(&mut self, k: &K) -> Option<&V> {
        if self.map.contains_key(k) {
            self.touch(k);
        }
        self.map.get(k)
    }

    fn put(&mut self, k: K, v: V) -> Option<K> {
        if self.map.contains_key(&k) {
            self.touch(&k);
            self.map.insert(k, v);
            return None;
        }
        let mut evicted = None;
        if self.map.len() == self.cap {
            if let Some(old) = self.order.pop_front() {
                self.map.remove(&old);
                evicted = Some(old);
            }
        }
        self.order.push_back(k.clone());
        self.map.insert(k, v);
        evicted
    }
}

fn main() {
    let mut c = Lru::new(2);
    println!("{:?}", c.put("a", 1));
    println!("{:?}", c.put("b", 2));
    println!("{:?}", c.get(&"a"));        // a is now the most recent
    println!("{:?}", c.put("c", 3));      // evicts b, the least recent
    println!("{:?} {:?} {:?}", c.get(&"a").copied(), c.get(&"b").copied(), c.get(&"c").copied());
    println!("order: {:?}", c.order);
}`,
            output: r`None
None
Some(1)
Some("b")
Some(1) None Some(3)
order: ["a", "c"]`,
            experiments: [
              { label: 'Skip touch() in get', find: '        if self.map.contains_key(k) {\n            self.touch(k);\n        }\n', replace: '', explain: 'Without updating recency, the cache becomes FIFO: putting c now evicts a (the oldest insert) even though it was just used.' },
              { label: 'Drop the Clone bound', find: 'impl<K: Hash + Eq + Clone, V>', replace: 'impl<K: Hash + Eq, V>', explain: 'The key is stored twice (in the map and the deque), so put() needs k.clone(). Without the bound, the method doesn’t exist on K (E0599).' },
            ],
          },
        ],
        remember: [
          'L1 control flow → L2 collections → L3 errors',
          'L4 traits/generics → L5 data structures',
          'Validate first, then mutate',
          'Write edge-case tests before the solution',
        ],
        mistake: {
          bad: r`fn transfer(&mut self, from: &str, to: &str, amt: u64) -> Result<(), BankError> {
    self.withdraw(from, amt)?;
    self.deposit(to, amt)?;      // may fail after money already left
    Ok(())
}`,
          why: 'If the second step fails, the first has already happened. The system is left in an inconsistent state.',
          fix: r`self.balance(to)?;               // validate everything first
self.withdraw(from, amt)?;       // then perform the steps that can't fail halfway`,
        },
        quiz: {
          q: 'In the LRU cache, why must K be Clone?',
          options: ['HashMap requires Clone keys', 'The key is stored in both the HashMap and the VecDeque', 'To print it', 'For thread safety'],
          answer: 1,
          why: 'Two collections each own a copy of the key. (An index-based or linked design can avoid the clone; the lru crate does this with raw pointers inside a safe API.)',
        },
      },
    ],
  },
];
