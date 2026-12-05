// Orientation: why Rust, what it is used for, honest comparisons with other
// languages, when (not) to pick it, and “Coming from X” guides. Same lesson
// shape as content-a.js; examples carry real output checked by
// scripts/verify.mjs. Deep sections may carry a comparison table:
// table: { head: [...], rows: [[...], ...] }.
const r = String.raw;

export const partsWhy = [
  {
    part: 'Why Rust?',
    lessons: [
      {
        id: 'why-rust',
        title: 'Why Rust? Honest pros & cons',
        tag: 'safety, speed, tooling, trade-offs',
        official: 'https://www.rust-lang.org/',
        intro: 'Rust promises something that used to sound impossible: the speed and control of C and C++ without their crashes, memory leaks of the dangerous kind, or data races. It pays for that with a stricter compiler and a steeper start. This lesson lays out what you really get, what it really costs, and who already bet on it.',
        points: [
          'Memory safety without a garbage collector: ownership and borrowing are checked at compile time, so there are no pauses and no use-after-free.',
          'Fast: Rust compiles to native code through LLVM, in the same league as C and C++.',
          'Fearless concurrency: sharing data between threads unsafely is a compile error, not a 3 a.m. bug.',
          'Great tooling out of the box: `cargo` builds, tests, documents, formats and lints with one tool.',
          'Real costs: a learning curve (ownership, lifetimes), slower compiles, and more up-front design than a scripting language.',
        ],
        deep: [
          {
            h: 'What Rust actually promises',
            text: [
              'In safe Rust, a program that compiles can’t read freed memory, can’t use a null pointer, can’t read past the end of a buffer without a clean panic, and can’t race on data between threads. These are the bugs behind most serious security holes in C and C++ code. Microsoft and Google have each said that around 70% of their serious security bugs are memory-safety issues.',
              'Rust doesn’t promise bug-free code. Logic errors, deadlocks, panics and leaks through reference cycles are all still possible. What changes is that the worst class of bug, undefined behaviour, is confined to code marked `unsafe`, which you can find with a text search.',
            ],
          },
          {
            h: 'Pros and cons at a glance',
            text: ['Here is the trade, side by side. Most of the cons shrink with experience; the pros don’t.'],
            table: {
              head: ['', 'The good', 'The cost'],
              rows: [
                ['Safety', 'No use-after-free, null derefs, buffer overflows or data races in safe code', 'The borrow checker rejects some correct programs; you learn to restructure'],
                ['Speed', 'Native code, no GC pauses, zero-cost abstractions', 'Release builds take a while; debug builds can be slow at runtime'],
                ['Types', 'Enums, pattern matching, `Option`/`Result` catch mistakes early', 'More annotations and more thinking before code runs'],
                ['Tooling', 'cargo, rustfmt, clippy, rustdoc, test runner all built in', 'Compile times grow with big dependency trees'],
                ['Ecosystem', 'crates.io: excellent for CLI, web backends, async, parsing, WASM', 'Thinner for GUI, game engines, data science and some enterprise SDKs'],
                ['Concurrency', '`Send`/`Sync` make thread-safety a type check', 'async Rust has extra concepts: `Pin`, runtimes, `Send` futures'],
                ['Team', 'Refactors are safe: the compiler finds every place you broke', 'Smaller hiring pool; onboarding takes weeks, not days'],
              ],
            },
          },
          {
            h: 'Who already uses it',
            text: [
              'Rust is no longer an experiment. A few well-documented examples: the Linux kernel accepts Rust code for drivers (since 6.1). Android ships new system components in Rust, and Google credits that with a large drop in memory-safety bugs. Microsoft is rewriting parts of Windows in Rust. AWS built Firecracker, the micro-VM that runs Lambda and Fargate, in Rust. Cloudflare replaced its NGINX-based proxy with Pingora, written in Rust.',
              'Discord moved a latency-sensitive service from Go to Rust to get rid of GC spikes. Dropbox’s file-sync engine is in Rust. Firefox uses Rust for its CSS engine. Python developers use Rust daily without knowing it through tools like Ruff, uv and Polars. Rust has also topped Stack Overflow’s “most admired language” survey every year since 2016.',
            ],
          },
          {
            h: 'The learning curve, honestly',
            text: [
              'Most people find the first two to four weeks hard: the borrow checker says no to code that would “just work” elsewhere. Then it clicks, because the rules are few and consistent. The trick is to stop fighting: clone freely while learning, use owned `String` in structs, and read the compiler message to the end. It usually contains the fix.',
            ],
          },
        ],
        examples: [
          {
            title: 'Safety you can see',
            note: 'No nulls, no unchecked indexes, no silent overflow. Every “might fail” is in the type, so you have to decide what happens.',
            code: r`fn main() {
    let scores = vec![90, 72, 85];

    // Indexing is bounds-checked; .get() makes "maybe missing" explicit.
    match scores.get(5) {
        Some(s) => println!("score 5: {s}"),
        None => println!("there is no score 5"),
    }

    // No null: a missing value is an Option you must handle.
    let best: Option<&i32> = scores.iter().max();
    println!("best: {}", best.copied().unwrap_or(0));

    // Overflow is a choice, not an accident.
    let small: u8 = 250;
    println!("checked: {:?}", small.checked_add(10));
    println!("saturating: {}", small.saturating_add(10));

    // Ownership: the vector moves into total(), so nobody can use it after it is freed.
    let sum = total(scores);
    println!("sum: {sum}");
}

fn total(v: Vec<i32>) -> i32 {
    v.iter().sum()
}`,
            output: r`there is no score 5
best: 90
checked: None
saturating: 255
sum: 247`,
            experiments: [
              { label: 'Read past the end', find: 'match scores.get(5) {', replace: 'println!("{}", scores[5]);\n    match scores.get(5) {', explain: 'Rust checks the index and stops with a clean panic instead of reading random memory, which is what C would do.' },
              { label: 'Use the vector after moving it', find: 'println!("sum: {sum}");', replace: 'println!("sum: {sum}, first: {}", scores[0]);', explain: 'total() took ownership and freed the vector when it returned. In C this would be a use-after-free; in Rust it’s error E0382 at compile time.' },
            ],
          },
          {
            title: 'Fearless concurrency in a few lines',
            note: 'Four threads add to one counter. The Arc lets them share it and the Mutex makes the updates take turns. Leave either out and the program doesn’t compile.',
            code: r`use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let counter = Arc::new(Mutex::new(0));
    let mut handles = Vec::new();

    for _ in 0..4 {
        let counter = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            for _ in 0..1000 {
                *counter.lock().unwrap() += 1;
            }
        }));
    }
    for h in handles {
        h.join().unwrap();
    }
    println!("total: {}", *counter.lock().unwrap());
}`,
            output: r`total: 4000`,
            experiments: [
              { label: 'Leave out the Mutex', find: 'let counter = Arc::new(Mutex::new(0));', replace: 'let counter = Arc::new(0);', explain: 'Arc alone only gives shared, read-only access, so there is no lock() and no way to change the number (E0599). Changing shared data across threads needs a Mutex or an atomic: no accidental data races.' },
              { label: 'Use Rc instead of Arc', find: 'use std::sync::{Arc, Mutex};', replace: 'use std::sync::Mutex;\nuse std::rc::Rc as Arc;', explain: 'Rc’s reference count isn’t thread-safe, so Rc is not Send. The compiler catches it (E0277) before it can corrupt the count.' },
            ],
          },
        ],
        remember: [
          'Safe Rust: no use-after-free, null derefs or data races',
          'Native speed, no garbage collector',
          'Costs: learning curve, compile times, more up-front design',
          'unsafe marks the few places where UB is possible',
        ],
        mistake: {
          bad: r`// "Rust is safe, so my program can't crash"
let v: Vec<i32> = Vec::new();
let first = v[0];   // still panics at runtime`,
          why: 'Rust prevents undefined behaviour, not every failure. Indexing an empty vector is a clean panic, but it is still a crash.',
          fix: r`let first = v.first().copied().unwrap_or(0);
// or: if let Some(x) = v.first() { ... }`,
        },
        quiz: {
          q: 'How does Rust free memory without a garbage collector?',
          options: ['Reference counting on every value', 'The programmer calls free()', 'Ownership: a value is dropped when its owner goes out of scope', 'It never frees memory'],
          answer: 2,
          why: 'Each value has one owner. The compiler inserts the clean-up where the owner goes out of scope. Rc/Arc reference counting exists too, but only when you ask for it.',
        },
      },
      {
        id: 'rust-uses',
        title: 'What Rust is used for',
        tag: 'systems, CLI, web, WASM, embedded, games, infra',
        official: 'https://www.rust-lang.org/what',
        intro: 'Rust is a general-purpose language, but it shines where speed, reliability and low resource use matter at the same time. This lesson walks through the areas where Rust is a strong choice today, the well-known projects in each, and where it is still young.',
        points: [
          'Systems and OS: kernels, drivers, hypervisors, browsers. Anywhere C and C++ ruled.',
          'Command-line tools and developer tooling: fast start-up, a single binary, easy cross-compiling.',
          'Web backends and networking: tokio, axum and hyper power proxies and APIs with tiny memory footprints.',
          'WebAssembly: Rust compiles to small `.wasm` modules for browsers, edge workers and plugins.',
          'Embedded: `no_std` Rust runs on microcontrollers without an operating system.',
        ],
        deep: [
          {
            h: 'The map of Rust’s domains',
            text: ['A quick tour of where Rust is used, why it fits, and names to look up. Maturity is honest: “strong” means a common, production-proven choice, and “growing” means it works but you will hit gaps.'],
            table: {
              head: ['Domain', 'Why Rust fits', 'Well-known projects / crates', 'Maturity'],
              rows: [
                ['Systems & OS', 'Control over memory with safety', 'Linux kernel drivers, Android, Windows components, Redox OS', 'Strong, growing fast'],
                ['CLI & dev tools', 'Fast start, one static binary', 'ripgrep, fd, bat, uv, Ruff, SWC, Turbopack', 'Strong'],
                ['Web backends', 'Low latency, small memory, no GC pauses', 'axum, actix-web, tokio, hyper, Pingora', 'Strong'],
                ['Networking & infra', 'Reliability under load', 'Firecracker, Linkerd proxy, Vector, TiKV', 'Strong'],
                ['WebAssembly', 'Small output, no runtime needed', 'wasm-bindgen, wasm-pack, Leptos, Yew', 'Strong'],
                ['Embedded', 'no_std, zero-cost, no heap required', 'embedded-hal, Embassy, RTIC, probe-rs', 'Growing'],
                ['Data & ML tooling', 'Fast cores behind Python APIs', 'Polars, Hugging Face tokenizers, safetensors, candle', 'Growing'],
                ['Games', 'Performance + safety', 'Bevy, macroquad, wgpu', 'Growing'],
                ['Blockchain', 'Deterministic and performance-critical code', 'Solana programs, Substrate / Polkadot', 'Strong in that niche'],
                ['Desktop GUI', 'Native speed, small apps', 'Tauri, egui, Slint, iced', 'Growing'],
              ],
            },
          },
          {
            h: 'Rust behind other languages',
            text: [
              'A very common use of Rust is invisible: a fast core wrapped for another language. Polars is a Rust DataFrame engine with a Python API. Ruff and uv are Python tools written in Rust. SWC, Turbopack and Rspack speed up JavaScript builds. Bindings come from crates like PyO3 (Python), napi-rs (Node.js) and wasm-bindgen (browsers).',
              'That makes Rust a great second language: you don’t have to rewrite a system, only the hot or risky part.',
            ],
          },
          {
            h: 'Where Rust is still young',
            text: [
              'Data exploration and notebooks are still Python’s world. Mature GUI toolkits and game engines (Qt, Unity, Unreal) have no full Rust equivalent yet. Some enterprise and cloud SDKs arrived late or are less polished than their Java, C# or Go versions. None of this stops you, but plan for some extra glue work.',
            ],
          },
        ],
        examples: [
          {
            title: 'One core, many front-ends',
            note: 'The pattern behind most Rust adoption: write the logic once as plain functions, then wrap it as a CLI, a web handler, a Python module or a WASM export. Here two pretend front-ends share one slugify() core.',
            code: r`// The core: pure logic, no I/O. Easy to test and to reuse anywhere.
fn slugify(title: &str) -> String {
    let mut out = String::new();
    for c in title.trim().chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
        } else if !out.ends_with('-') && !out.is_empty() {
            out.push('-');
        }
    }
    out.trim_end_matches('-').to_string()
}

// Front-end 1: what a CLI would print.
fn cli(args: &[&str]) {
    for a in args {
        println!("{a:?} -> {}", slugify(a));
    }
}

// Front-end 2: what a web handler would return.
fn handle(path: &str) -> (u16, String) {
    match path.strip_prefix("/slug/") {
        Some(t) if !t.is_empty() => (200, format!("{{\"slug\":\"{}\"}}", slugify(&t.replace("%20", " ")))),
        _ => (404, "{\"error\":\"not found\"}".to_string()),
    }
}

fn main() {
    cli(&["Hello, World!", "  Rust 2021 edition  "]);
    println!("{:?}", handle("/slug/Why%20Rust"));
    println!("{:?}", handle("/nope"));
}`,
            output: r`"Hello, World!" -> hello-world
"  Rust 2021 edition  " -> rust-2021-edition
(200, "{\"slug\":\"why-rust\"}")
(404, "{\"error\":\"not found\"}")`,
            experiments: [
              { label: 'Keep uppercase letters', find: 'out.push(c.to_ascii_lowercase());', replace: 'out.push(c);', explain: 'Change the core once and every front-end changes with it. That is the point of keeping logic free of I/O.' },
              { label: 'Return the status as text', find: '_ => (404, "{\\"error\\":\\"not found\\"}".to_string()),', replace: '_ => ("404", "{\\"error\\":\\"not found\\"}".to_string()),', explain: 'Both match arms must have the same type: (u16, String). A &str status is a “mismatched types” error.' },
            ],
          },
          {
            title: 'Where is this program running?',
            note: 'Rust code is compiled for one target: an OS and a CPU architecture. std tells you which. The same source builds for Windows, macOS, Linux, Android, wasm32 or a microcontroller.',
            code: r`fn main() {
    println!("os: {}", std::env::consts::OS);
    println!("family: {}", std::env::consts::FAMILY);
    println!("pointer width: {} bits", usize::BITS);

    if cfg!(target_os = "windows") {
        println!("paths look like C:\\Users\\you");
    } else {
        println!("paths look like /home/you");
    }
    println!("debug build: {}", cfg!(debug_assertions));
}`,
            output: r`os: linux
family: unix
pointer width: 64 bits
paths look like /home/you
debug build: true`,
            experiments: [
              { label: 'Check for wasm', find: 'if cfg!(target_os = "windows") {', replace: 'if cfg!(target_arch = "wasm32") {', explain: 'cfg! is decided at compile time. On a normal desktop build this is false, so the else branch runs. Built with --target wasm32-unknown-unknown it would flip.' },
              { label: 'Misspell a cfg key', find: 'cfg!(debug_assertions)', replace: 'cfg!(debug_assertion)', explain: 'An unknown cfg name is simply false. Rust warns about it (the unexpected_cfgs lint), which this page hides, so watch your warnings for typos like this.' },
            ],
          },
        ],
        remember: [
          'Sweet spots: systems, CLI, web backends, infra, WASM',
          'Growing: embedded, games, GUI, data tooling',
          'Common pattern: a fast Rust core behind another language',
          'Notebooks and data exploration are still Python’s home',
        ],
        mistake: {
          bad: r`// Picking Rust for a weekend data analysis notebook
let df = read_csv("sales.csv")?;   // fighting types for every column`,
          why: 'For exploratory data work, Python with pandas or Polars is faster to iterate on. Rust pays off when the code must be fast, long-lived and reliable.',
          fix: r`# Explore in Python (Polars itself is written in Rust):
import polars as pl
df = pl.read_csv("sales.csv")
# Move the hot, stable part to Rust later, with PyO3 if needed.`,
        },
        quiz: {
          q: 'Which of these is a common, production-proven use of Rust today?',
          options: ['Training large ML models from notebooks', 'Fast command-line tools and web proxies', 'Spreadsheet macros', 'Replacing SQL'],
          answer: 1,
          why: 'CLI tools (ripgrep, uv) and network services (Pingora, Linkerd’s proxy) are core Rust territory. Training ML models still mostly happens in Python, often on top of native libraries.',
        },
      },
      {
        id: 'compare-systems',
        title: 'Rust vs C, C++ and Zig',
        tag: 'memory safety, UB, RAII, build tools',
        official: 'https://doc.rust-lang.org/nomicon/',
        intro: 'C, C++, Zig and Rust all give you control over memory and produce fast native code. The difference is who checks your work. In C and C++, you do. In Zig, you do, with better tools and defaults. In Rust, the compiler does, and you opt out with `unsafe` only where you need to.',
        points: [
          'All four compile to native code with no garbage collector and can call each other through the C ABI.',
          'C: tiny and universal, but every pointer is a promise you have to keep yourself.',
          'C++: RAII, templates and a huge ecosystem, but undefined behaviour is easy to trigger and hard to see.',
          'Zig: explicit allocators, `defer` and compile-time code, aiming to be a better C. Memory safety is checked at runtime in safe build modes, not proven by the compiler.',
          'Rust: ownership and borrowing are proven at compile time; `unsafe` is opt-in and searchable.',
        ],
        deep: [
          {
            h: 'Side by side',
            text: ['The big differences in one table.'],
            table: {
              head: ['', 'C', 'C++', 'Zig', 'Rust'],
              rows: [
                ['Memory safety', 'Manual', 'Manual + smart pointers', 'Manual + runtime checks in safe modes', 'Compile-time proof (safe code)'],
                ['Clean-up', 'free()', 'RAII destructors', 'defer / errdefer', 'RAII (Drop), moves'],
                ['Null', 'NULL', 'nullptr, std::optional', 'Optional types (?T)', 'Option<T>, no null'],
                ['Errors', 'Return codes, errno', 'Exceptions or codes', 'Error unions, try', 'Result<T, E>, ?'],
                ['Generics', 'Macros, void*', 'Templates (checked late)', 'comptime', 'Generics with trait bounds (checked up front)'],
                ['Build & packages', 'make/CMake, no standard', 'CMake, vcpkg, Conan', 'zig build, package manager', 'cargo + crates.io'],
                ['Data races', 'Possible', 'Possible', 'Possible', 'Compile error in safe code'],
                ['Learning curve', 'Small language, hard to use safely', 'Very large language', 'Small, still pre-1.0', 'Steep at first, then consistent'],
              ],
            },
          },
          {
            h: 'C: the dangling pointer',
            text: ['This C compiles with no complaints and has undefined behaviour: the function returns a pointer into its own stack frame, which is gone once it returns.'],
            lang: 'c',
            code: r`char *greeting(void) {
    char buf[16] = "hello";
    return buf;            /* dangling: buf dies here */
}

int main(void) {
    printf("%s\n", greeting());   /* may print garbage, may crash */
}`,
          },
          {
            h: 'C++: iterator invalidation',
            text: ['A classic C++ bug: adding to a vector while looping over it can move the storage, leaving the loop reading freed memory. It compiles cleanly. The Rust version of this is the borrow error in the example below.'],
            lang: 'cpp',
            code: r`std::vector<int> v = {1, 2, 3};
for (int x : v) {
    if (x == 2) v.push_back(4);   // may reallocate: undefined behaviour
}`,
          },
          {
            h: 'Zig: explicit allocators and defer',
            text: [
              'Zig makes allocation visible: functions that allocate take an allocator parameter, and you write `defer` to free. That is clearer than C, but forgetting the `defer` or freeing twice is still your job (debug allocators help catch it). Rust’s `Drop` does the same clean-up automatically and the move rules stop double frees.',
            ],
            lang: 'zig',
            code: r`const std = @import("std");

pub fn main() !void {
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    const alloc = gpa.allocator();
    const buf = try alloc.alloc(u8, 64);
    defer alloc.free(buf);        // you must remember this line
    // ... use buf ...
}`,
          },
          {
            h: 'When to choose which',
            text: [
              'Choose C for tiny embedded targets with no Rust support, or to stay compatible with an existing C codebase. Choose C++ when you depend on its ecosystem: Unreal, Qt, CUDA, large existing codebases. Choose Zig if you like its simplicity and are fine with a pre-1.0 language; it is also an excellent C cross-compiler. Choose Rust for new systems code where security and long-term maintenance matter.',
              'They mix well. Rust can call C directly and use C++ through crates like cxx, and plenty of real projects are part C++, part Rust.',
            ],
          },
        ],
        examples: [
          {
            title: 'Iterator invalidation, caught',
            note: 'The C++ bug from above, in Rust. Pushing while iterating is a compile error, so you either collect first or loop by index.',
            code: r`fn main() {
    let mut v = vec![1, 2, 3];

    // Decide what to add first, then add it: no live iterator while pushing.
    let extra: Vec<i32> = v.iter().filter(|&&x| x == 2).map(|x| x * 10).collect();
    v.extend(extra);
    println!("{v:?}");

    // Or loop by index if each step depends on the last push.
    let mut i = 0;
    while i < v.len() && v.len() < 6 {
        if v[i] % 2 == 0 {
            v.push(v[i] + 1);
        }
        i += 1;
    }
    println!("{v:?}");
}`,
            output: r`[1, 2, 3, 20]
[1, 2, 3, 20, 3, 21]`,
            experiments: [
              { label: 'Push inside the for loop', find: '    let extra: Vec<i32> = v.iter().filter(|&&x| x == 2).map(|x| x * 10).collect();\n    v.extend(extra);', replace: '    for x in &v {\n        if *x == 2 { v.push(20); }\n    }', explain: 'The loop holds a shared borrow of v while push needs a mutable one: error E0502. This is exactly the C++ bug, rejected at compile time.' },
              { label: 'Keep a reference across a push', find: '    println!("{v:?}");\n\n    // Or', replace: '    let first = &v[0];\n    v.push(99);\n    println!("{first}");\n\n    // Or', explain: 'A push may reallocate and move the elements, which would leave first dangling. Rust won’t let first and push overlap (E0502).' },
            ],
          },
          {
            title: 'RAII without the footguns',
            note: 'Like C++ destructors and Zig’s defer, but automatic. Moves transfer the duty to clean up, so a value can’t be freed twice.',
            code: r`struct File {
    name: String,
}

impl Drop for File {
    fn drop(&mut self) {
        println!("closing {}", self.name);
    }
}

fn open(name: &str) -> File {
    println!("opening {name}");
    File { name: name.to_string() }
}

fn consume(f: File) {
    println!("consume() now owns {}", f.name);
} // f is dropped here

fn main() {
    let a = open("a.txt");
    {
        let _b = open("b.txt");
        println!("inner scope ends");
    }
    consume(a);
    println!("end of main");
}`,
            output: r`opening a.txt
opening b.txt
inner scope ends
closing b.txt
consume() now owns a.txt
closing a.txt
end of main`,
            experiments: [
              { label: 'Drop it twice', find: '    consume(a);\n', replace: '    consume(a);\n    drop(a);\n', explain: 'In C this would be a double free. In Rust, a was moved into consume(), so using it again is error E0382.' },
              { label: 'Call drop() by hand', find: 'fn drop(&mut self) {\n        println!("closing {}", self.name);\n    }\n}', replace: 'fn drop(&mut self) {\n        println!("closing {}", self.name);\n    }\n}\nfn early(f: File) { f.drop(); }', explain: 'You may not call the Drop method yourself (E0040), because the compiler would then call it a second time. Use std::mem::drop(value), which takes ownership.' },
            ],
          },
        ],
        remember: [
          'C/C++: you check memory; Rust: the compiler checks',
          'Zig: explicit and simple, safety checked at runtime',
          'RAII + moves = no leaks of the dangerous kind, no double frees',
          'All four talk to each other through the C ABI',
        ],
        mistake: {
          bad: r`// Translating C pointer habits directly
fn longest(a: &str, b: &str) -> &str {
    if a.len() > b.len() { a } else { b }
}`,
          why: 'In C you would return a char* and hope. Rust needs to know which input the result borrows from, so this fails with E0106 (missing lifetime specifier).',
          fix: r`fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}`,
        },
        quiz: {
          q: 'What does Zig use to free memory at the end of a scope?',
          options: ['A garbage collector', 'defer statements you write', 'The borrow checker', 'Reference counting'],
          answer: 1,
          why: 'Zig gives you defer and errdefer; you still decide when and what to free. Rust inserts the equivalent automatically through Drop.',
        },
      },
      {
        id: 'compare-managed',
        title: 'Rust vs Go, Java and C#',
        tag: 'GC vs ownership, errors, concurrency, deployment',
        official: 'https://doc.rust-lang.org/book/ch16-00-concurrency.html',
        intro: 'Go, Java and C# are garbage-collected languages built for productivity at scale. Rust competes with them for backend services, CLIs and infrastructure. The question isn’t “which is faster” so much as “where do you want to pay”: in runtime (GC, memory), or in development time (stricter compiler).',
        points: [
          'Go: simple language, fast compiles, goroutines, great for network services. A GC and `nil` are part of the deal.',
          'Java and C#: huge ecosystems, mature IDEs and frameworks, JIT-compiled, garbage-collected, class-based.',
          'Rust: no GC, so memory use is low and latency predictable. Errors are values, and there is no null.',
          'Deployment: Go and Rust ship one static binary; Java and C# need a runtime unless compiled ahead of time.',
          'Productivity: Go is quickest to learn; Java and C# have the richest frameworks; Rust catches the most at compile time.',
        ],
        deep: [
          {
            h: 'Side by side',
            text: ['How the four compare on the things that matter for services and tools.'],
            table: {
              head: ['', 'Go', 'Java', 'C#', 'Rust'],
              rows: [
                ['Memory', 'GC', 'GC (JVM)', 'GC (.NET)', 'Ownership, no GC'],
                ['Null', 'nil', 'null (Optional helps)', 'null (nullable refs help)', 'No null: Option<T>'],
                ['Errors', 'err != nil', 'Exceptions', 'Exceptions', 'Result<T, E> + ?'],
                ['Concurrency', 'Goroutines + channels', 'Threads, virtual threads', 'async/await, Tasks', 'Threads + async (tokio); data races are compile errors'],
                ['Generics', 'Yes (since 1.18), simple', 'Type erasure', 'Reified', 'Monomorphised, trait bounds'],
                ['Inheritance', 'No (embedding)', 'Classes', 'Classes', 'No (traits + composition)'],
                ['Compile speed', 'Very fast', 'Fast', 'Fast', 'Slower'],
                ['Deploy', 'Static binary', 'JVM or native image', '.NET runtime or Native AOT', 'Static binary'],
                ['Learning', 'Days', 'Weeks', 'Weeks', 'Weeks to months'],
              ],
            },
          },
          {
            h: 'Errors: three styles',
            text: ['Go returns an error as a second value and checks it by hand. Java and C# throw, and the exception can come from any call. Rust returns `Result`, and `?` passes the error up in one character, but you can always see which calls may fail.'],
            lang: 'go',
            code: r`// Go
port, err := strconv.Atoi(raw)
if err != nil {
    return 0, fmt.Errorf("bad port %q: %w", raw, err)
}

// Java: throws NumberFormatException, invisible in the signature
int port = Integer.parseInt(raw);`,
          },
          {
            h: 'Concurrency: goroutines vs Rust',
            text: [
              'Go makes starting concurrent work trivial (`go f()`) and gives you channels. It does not stop two goroutines from writing to the same map, so you find out with the race detector, or in production. Rust has channels too (`std::sync::mpsc`, crossbeam, tokio), and its `Send`/`Sync` traits make sharing a non-thread-safe value a compile error.',
              'For huge numbers of lightweight tasks, Rust uses async with a runtime such as tokio. It is more complex than goroutines, but it has no GC and no hidden allocations per task.',
            ],
          },
          {
            h: 'When to choose which',
            text: [
              'Pick Go for straightforward network services and tools where team velocity and simple code matter most. Pick Java or C# for enterprise apps with big frameworks (Spring, ASP.NET), rich IDE support and a large hiring pool. Pick Rust when latency spikes, memory cost or correctness are the problem: proxies, databases, game servers, high-throughput pipelines, or code that ships to many users’ machines.',
            ],
          },
        ],
        examples: [
          {
            title: 'Errors as values, Rust style',
            note: 'What Go spells as if err != nil and Java hides in exceptions. Every fallible call is marked with ?, and the error type says exactly what can go wrong.',
            code: r`use std::fmt;

#[derive(Debug)]
enum ConfigError {
    Missing(&'static str),
    BadPort(String),
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            ConfigError::Missing(k) => write!(f, "missing key {k}"),
            ConfigError::BadPort(v) => write!(f, "bad port {v:?}"),
        }
    }
}

fn get<'a>(pairs: &[(&'static str, &'a str)], key: &'static str) -> Result<&'a str, ConfigError> {
    pairs.iter().find(|(k, _)| *k == key).map(|(_, v)| *v).ok_or(ConfigError::Missing(key))
}

fn port(pairs: &[(&'static str, &str)]) -> Result<u16, ConfigError> {
    let raw = get(pairs, "port")?;
    raw.parse::<u16>().map_err(|_| ConfigError::BadPort(raw.to_string()))
}

fn main() {
    let good = [("host", "localhost"), ("port", "8080")];
    let bad = [("host", "localhost"), ("port", "80x")];
    let none = [("host", "localhost")];
    for cfg in [&good[..], &bad[..], &none[..]] {
        match port(cfg) {
            Ok(p) => println!("listening on {p}"),
            Err(e) => println!("config error: {e}"),
        }
    }
}`,
            output: r`listening on 8080
config error: bad port "80x"
config error: missing key port`,
            experiments: [
              { label: 'Ignore the error, Go style', find: 'let raw = get(pairs, "port")?;', replace: 'let raw = get(pairs, "port");', explain: 'Without ?, raw is a Result, not a &str, so raw.parse doesn’t exist (E0599). Rust won’t let you forget the check the way Go’s _ = err does.' },
              { label: 'unwrap() like an unchecked exception', find: 'let raw = get(pairs, "port")?;', replace: 'let raw = get(pairs, "port").unwrap();', explain: 'It compiles, but the third config now panics: unwrap() is Rust’s “let it crash”. Fine in quick scripts, a bug in a server.' },
            ],
          },
          {
            title: 'A Go-style worker pool',
            note: 'Goroutines and channels translate directly to threads and mpsc channels. Results arrive in any order, so they are sorted for a stable printout.',
            code: r`use std::sync::{mpsc, Arc, Mutex};
use std::thread;

fn main() {
    let (job_tx, job_rx) = mpsc::channel::<u64>();
    let (res_tx, res_rx) = mpsc::channel::<(u64, u64)>();
    let job_rx = Arc::new(Mutex::new(job_rx));

    let mut workers = Vec::new();
    for _ in 0..3 {
        let rx = Arc::clone(&job_rx);
        let tx = res_tx.clone();
        workers.push(thread::spawn(move || loop {
            let job = rx.lock().unwrap().recv();
            match job {
                Ok(n) => tx.send((n, n * n)).unwrap(),
                Err(_) => break, // channel closed: no more jobs
            }
        }));
    }
    drop(res_tx);

    for n in 1..=6 {
        job_tx.send(n).unwrap();
    }
    drop(job_tx); // like close(jobs) in Go

    let mut results: Vec<(u64, u64)> = res_rx.iter().collect();
    results.sort();
    for w in workers {
        w.join().unwrap();
    }
    println!("{results:?}");
}`,
            output: r`[(1, 1), (2, 4), (3, 9), (4, 16), (5, 25), (6, 36)]`,
            experiments: [
              { label: 'Send after closing the channel', find: '    drop(job_tx); // like close(jobs) in Go\n', replace: '    drop(job_tx); // like close(jobs) in Go\n    job_tx.send(7).unwrap();\n', explain: 'In Go, sending on a closed channel panics at runtime. In Rust, closing means dropping the sender, which moves it away, so a later send is a compile error (E0382).' },
              { label: 'Share the receiver without a Mutex', find: 'let job_rx = Arc::new(Mutex::new(job_rx));', replace: 'let job_rx = Arc::new(job_rx);', explain: 'mpsc::Receiver is single-consumer and not Sync, so sharing it between threads is a compile error, and lock() doesn’t exist on it anyway.' },
            ],
          },
        ],
        remember: [
          'Go/Java/C#: GC + productivity; Rust: no GC + compile-time checks',
          'Errors: err != nil / exceptions / Result + ?',
          'Go and Rust ship static binaries',
          'Pick Rust when latency, memory or correctness is the problem',
        ],
        mistake: {
          bad: r`// Java habit: model everything as a class hierarchy
trait Animal { fn name(&self) -> String; }
trait Dog: Animal { fn bark(&self); }
trait Puppy: Dog { /* ... */ }`,
          why: 'Rust has no inheritance of data, and deep trait hierarchies get awkward fast. Most class hierarchies are better as an enum (closed set) or a small trait (open set).',
          fix: r`enum Animal { Dog { name: String }, Cat { name: String } }
// or one small trait implemented by independent structs`,
        },
        quiz: {
          q: 'In Go you write if err != nil { return err }. What is the Rust equivalent?',
          options: ['try/catch', 'The ? operator on a Result', 'panic!()', 'if err == null'],
          answer: 1,
          why: '? returns the error to the caller (converting it with From if needed) and unwraps the success value otherwise.',
        },
      },
      {
        id: 'compare-scripting',
        title: 'Rust vs Python and JavaScript/TypeScript',
        tag: 'types, speed, packaging, using them together',
        official: 'https://pyo3.rs/',
        intro: 'Python and JavaScript are where most developers start: quick to write, dynamic, with huge ecosystems. Rust is almost their opposite: compiled, statically typed, explicit about memory. That makes them excellent partners. Write the product in Python or TypeScript, and move the slow or critical core to Rust.',
        points: [
          'Python and JS are interpreted or JIT-compiled with a GC; Rust compiles ahead of time to native code.',
          'Typing: Python’s type hints and TypeScript’s types are checked by tools but erased at runtime; Rust’s types are enforced and shape the machine code.',
          'Speed: CPU-heavy Rust code is often 10 to 100 times faster than plain Python. Against JIT-compiled JavaScript the gap is smaller but memory use is much lower.',
          'Concurrency: Python has the GIL (being phased out) and JS has a single-threaded event loop. Rust uses every core safely.',
          'Bridges: PyO3/maturin for Python, napi-rs for Node.js, wasm-bindgen for browsers.',
        ],
        deep: [
          {
            h: 'Side by side',
            text: ['The main differences you will feel day to day.'],
            table: {
              head: ['', 'Python', 'JavaScript / TypeScript', 'Rust'],
              rows: [
                ['Typing', 'Dynamic (hints optional)', 'Dynamic / structural types erased at runtime', 'Static, nominal, enforced'],
                ['Missing values', 'None', 'null and undefined', 'Option<T>'],
                ['Errors', 'Exceptions', 'Exceptions, rejected Promises', 'Result<T, E>'],
                ['Speed (CPU-bound)', 'Slow (native libs help)', 'Fast JIT', 'Native, predictable'],
                ['Memory', 'GC + refcount', 'GC', 'Ownership, no GC'],
                ['Packages', 'pip, uv, poetry', 'npm, pnpm, yarn', 'cargo'],
                ['Running', 'Interpreter, REPL, notebooks', 'Node/Deno/Bun, browser', 'Compile, then run a binary'],
                ['Iteration speed', 'Instant', 'Instant', 'Compile step on every change'],
              ],
            },
          },
          {
            h: 'Word count in Python',
            text: ['Short and readable. Fine for small inputs, but every word is a heap-allocated object and the loop runs in the interpreter.'],
            lang: 'python',
            code: r`from collections import Counter

text = "the cat and the hat and the bat"
counts = Counter(text.split())
for word, n in counts.most_common(3):
    print(word, n)`,
          },
          {
            h: 'The same in TypeScript',
            text: ['TypeScript adds types, but at runtime it is plain JavaScript: the Map is still dynamic and a wrong value from JSON can still slip through.'],
            lang: 'typescript',
            code: r`const text = "the cat and the hat and the bat";
const counts = new Map<string, number>();
for (const w of text.split(" ")) {
  counts.set(w, (counts.get(w) ?? 0) + 1);
}
[...counts].sort((a, b) => b[1] - a[1]).slice(0, 3)
  .forEach(([w, n]) => console.log(w, n));`,
          },
          {
            h: 'Using Rust from Python or Node',
            text: [
              'You rarely rewrite a Python or JS app in Rust. Instead you move one function. With PyO3 and maturin, a Rust function becomes a normal Python import; napi-rs does the same for Node.js. This is how Polars, Ruff and SWC work.',
            ],
            run: false,
            code: r`// Cargo.toml: pyo3 = { version = "0.22", features = ["extension-module"] }
use pyo3::prelude::*;

#[pyfunction]
fn word_count(text: &str) -> usize {
    text.split_whitespace().count()
}

#[pymodule]
fn fasttext(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(word_count, m)?)?;
    Ok(())
}
// Then, in Python:  import fasttext; fasttext.word_count("a b c")`,
          },
        ],
        examples: [
          {
            title: 'Word count in Rust',
            note: 'The same job as the Python and TypeScript versions. Words are borrowed &str slices of the original text, so nothing is copied. Ties are broken alphabetically to keep the output stable.',
            code: r`use std::collections::HashMap;

fn main() {
    let text = "the cat and the hat and the bat";

    let mut counts: HashMap<&str, usize> = HashMap::new();
    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }

    let mut top: Vec<(&str, usize)> = counts.into_iter().collect();
    top.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    for (word, n) in top.iter().take(3) {
        println!("{word} {n}");
    }
}`,
            output: r`the 3
and 2
bat 1`,
            experiments: [
              { label: 'Count a number as a word', find: 'for word in text.split_whitespace() {', replace: 'counts.insert(42, 1);\n    for word in text.split_whitespace() {', explain: 'In Python a dict happily mixes key types. Here the map is HashMap<&str, usize>, so an integer key is a “mismatched types” error.' },
              { label: 'Drop the tie-breaker', find: 'top.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));', replace: 'top.sort_by(|a, b| b.1.cmp(&a.1));', explain: 'HashMap order is randomised on purpose, so equal counts come out in a different order from run to run. Python dicts keep insertion order; Rust makes you choose (BTreeMap, or sort).' },
            ],
          },
          {
            title: 'TypeScript unions become Rust enums',
            note: 'A TypeScript discriminated union like { kind: "circle", r } | { kind: "rect", w, h } maps straight onto a Rust enum. The difference: Rust checks the match is complete, and the value can’t lie at runtime.',
            code: r`enum Shape {
    Circle { r: f64 },
    Rect { w: f64, h: f64 },
    Triangle { base: f64, height: f64 },
}

fn area(s: &Shape) -> f64 {
    match s {
        Shape::Circle { r } => std::f64::consts::PI * r * r,
        Shape::Rect { w, h } => w * h,
        Shape::Triangle { base, height } => 0.5 * base * height,
    }
}

fn main() {
    let shapes = [
        Shape::Circle { r: 1.0 },
        Shape::Rect { w: 2.0, h: 3.0 },
        Shape::Triangle { base: 4.0, height: 2.5 },
    ];
    for s in &shapes {
        println!("{:.2}", area(s));
    }
    let total: f64 = shapes.iter().map(area).sum();
    println!("total {total:.2}");
}`,
            output: r`3.14
6.00
5.00
total 14.14`,
            experiments: [
              { label: 'Forget the triangle', find: '        Shape::Triangle { base, height } => 0.5 * base * height,\n', replace: '', explain: 'TypeScript only catches this with a never-check trick. Rust always does: error E0004, non-exhaustive patterns.' },
              { label: 'Use a field the variant doesn’t have', find: 'Shape::Rect { w, h } => w * h,', replace: 'Shape::Rect { w, r } => w * r,', explain: 'Each variant has its own fields. Rect has no r, so the pattern is rejected (E0026).' },
            ],
          },
        ],
        remember: [
          'Python/JS: fast to write; Rust: fast to run',
          'TS types are erased; Rust types are enforced',
          'Union types ↔ enums; None/null/undefined ↔ Option',
          'PyO3, napi-rs and wasm-bindgen let you mix them',
        ],
        mistake: {
          bad: r`// Expecting dynamic, Python-style values
let mut row = Vec::new();
row.push("Ana");
row.push(31);   // mismatched types`,
          why: 'A Vec holds one type. Mixed rows like this are a struct (named fields) or an enum (one of several kinds).',
          fix: r`struct Person { name: String, age: u32 }
let row = Person { name: "Ana".into(), age: 31 };`,
        },
        quiz: {
          q: 'What happens to TypeScript types at runtime?',
          options: ['They are checked on every call', 'They are erased; the JS runs without them', 'They become Rust types', 'They make the code faster'],
          answer: 1,
          why: 'TypeScript checks types at build time, then emits plain JavaScript. Rust types are also gone at runtime, but the compiler has already proven the program respects them, including data from parsing, which must be checked explicitly.',
        },
      },
      {
        id: 'when-not-rust',
        title: 'When to use Rust, and when not to',
        tag: 'decision guide, team fit, mixing languages',
        official: 'https://www.rust-lang.org/learn',
        intro: 'Rust is a great tool, not a universal one. The best Rust teams are clear about when it pays off and when a scripting language, Go or the JVM would get the job done faster. This lesson is a practical decision guide, including how to bring Rust in next to the language you already use.',
        points: [
          'Strong fits: performance-critical code, long-lived infrastructure, security-sensitive parsing, CLIs, embedded, WASM.',
          'Weak fits: throwaway prototypes, simple CRUD apps, notebooks, rapidly changing UI, glue scripts.',
          'Team matters: a deadline next month with nobody who knows Rust is a reason to wait.',
          'Compile times and strictness cost the most when requirements change daily.',
          'You don’t have to choose one language: put a Rust core behind Python, Node, Go or the JVM.',
        ],
        deep: [
          {
            h: 'A decision table',
            text: ['Common situations and an honest answer.'],
            table: {
              head: ['Situation', 'Rust?', 'Why'],
              rows: [
                ['A CLI tool many people will install', 'Yes', 'Single binary, fast start-up, cross-platform'],
                ['A proxy, database or queue', 'Yes', 'Predictable latency, low memory, no GC'],
                ['Parsing untrusted input (files, network)', 'Yes', 'Memory safety where attacks happen'],
                ['Hot path in a Python/Node service', 'Yes, as an extension', 'Keep the app, speed up one function'],
                ['Browser code that must be fast', 'Often', 'WASM for heavy compute; keep UI in JS'],
                ['Microcontroller firmware', 'Often', 'Good support for ARM Cortex-M, RISC-V, ESP32; check your chip'],
                ['Weekend prototype or hackathon', 'Usually not', 'Iteration speed beats correctness here'],
                ['Simple CRUD web app', 'Usually not', 'Rails, Django, Laravel or Spring ship it faster'],
                ['Data exploration, notebooks', 'No', 'Python’s REPL and libraries win'],
                ['Team has no Rust experience and a tight deadline', 'No', 'Learn on a non-critical piece first'],
                ['Mobile or desktop UI', 'Maybe', 'Native toolkits (Swift, Kotlin) or Tauri; Rust for shared core logic'],
              ],
            },
          },
          {
            h: 'Rust alongside your main language',
            text: [
              'Five ways to adopt Rust without a rewrite, from least to most coupling: 1) a separate CLI tool your scripts call, 2) a separate microservice behind HTTP or gRPC, 3) a WebAssembly module, 4) a native extension (PyO3, napi-rs, JNI, or a C ABI that Go, C# and Java can call), 5) rewriting one module inside an existing C or C++ codebase.',
              'Start with the part that is slow, crashes, or handles untrusted data. Measure before and after, and keep the interface small: plain numbers, strings and byte buffers cross language borders most easily.',
            ],
          },
          {
            h: 'Hidden costs to budget for',
            text: [
              'Compile times: a medium project with many dependencies can take minutes for a clean release build. Incremental builds, `cargo check` and splitting into crates help. Learning: plan for weeks of slower output per developer. Ecosystem gaps: check that crates exist for your database, cloud provider and protocols before you commit. Hiring: fewer experienced Rust developers, though many people are eager to learn.',
            ],
          },
        ],
        examples: [
          {
            title: 'A tiny decision helper',
            note: 'Score a project against the questions from this lesson. Change the answers with the What if chips and watch the recommendation move.',
            code: r`struct Project {
    name: &'static str,
    perf_critical: bool,
    long_lived: bool,
    untrusted_input: bool,
    team_knows_rust: bool,
    prototype: bool,
}

fn advice(p: &Project) -> (i32, &'static str) {
    let mut score = 0;
    if p.perf_critical { score += 2; }
    if p.long_lived { score += 1; }
    if p.untrusted_input { score += 2; }
    if p.team_knows_rust { score += 1; } else { score -= 1; }
    if p.prototype { score -= 3; }
    let verdict = match score {
        s if s >= 4 => "Rust is a strong fit",
        s if s >= 1 => "Rust could work: try it on one module first",
        _ => "use what the team already knows",
    };
    (score, verdict)
}

fn main() {
    let projects = [
        Project { name: "log ingester", perf_critical: true, long_lived: true, untrusted_input: true, team_knows_rust: false, prototype: false },
        Project { name: "admin dashboard", perf_critical: false, long_lived: true, untrusted_input: false, team_knows_rust: false, prototype: false },
        Project { name: "hackathon demo", perf_critical: false, long_lived: false, untrusted_input: false, team_knows_rust: true, prototype: true },
    ];
    for p in &projects {
        let (s, v) = advice(p);
        println!("{:<16} score {:>2}: {}", p.name, s, v);
    }
}`,
            output: r`log ingester     score  4: Rust is a strong fit
admin dashboard  score  0: use what the team already knows
hackathon demo   score -2: use what the team already knows`,
            experiments: [
              { label: 'The team learns Rust', find: 'name: "admin dashboard", perf_critical: false, long_lived: true, untrusted_input: false, team_knows_rust: false', replace: 'name: "admin dashboard", perf_critical: false, long_lived: true, untrusted_input: false, team_knows_rust: true', explain: 'Team skill is a real factor: with Rust experience, the dashboard moves from “use what you know” to “could work”.' },
              { label: 'Forget a field', find: 'Project { name: "hackathon demo", perf_critical: false, ', replace: 'Project { name: "hackathon demo", ', explain: 'Rust has no default field values: every field must be given (E0063). Derive Default and use ..Default::default() if you want shortcuts.' },
            ],
          },
        ],
        remember: [
          'Rust shines: performance, longevity, untrusted input',
          'Skip it for prototypes, simple CRUD, notebooks',
          'Adopt gradually: CLI → service → WASM → extension',
          'Budget for compile times, learning and crate gaps',
        ],
        mistake: {
          bad: r`// "Let's rewrite the whole Django app in Rust"
// 6 months later: half-finished, no new features shipped`,
          why: 'Big-bang rewrites are risky in any language. The value of Rust is highest in a small, well-defined, hot or risky part of the system.',
          fix: r`// Profile first, then move one hot function behind PyO3:
// app.py  ->  import fastcore; fastcore.score(batch)`,
        },
        quiz: {
          q: 'Your Python service is slow in one CPU-heavy function. What is usually the best first step with Rust?',
          options: ['Rewrite the whole service', 'Move that function into a Rust extension with PyO3', 'Switch the database', 'Add more Python threads'],
          answer: 1,
          why: 'A native extension keeps the app as it is and speeds up exactly the part that needs it. Threads in CPython don’t speed up CPU-bound code because of the GIL (on standard builds).',
        },
      },
    ],
  },
];

export const partsFrom = [
  {
    part: 'Coming from…',
    lessons: [
      {
        id: 'from-python',
        title: 'Coming from Python',
        tag: 'None → Option, exceptions → Result, classes → structs',
        official: 'https://doc.rust-lang.org/book/ch03-00-common-programming-concepts.html',
        intro: 'Python developers usually love Rust’s iterators, pattern matching and tooling, and struggle with ownership and the compile step. This guide maps the Python you know onto Rust, lists the traps, and shows when Rust is worth adding to a Python project and when it isn’t.',
        points: [
          'Variables are immutable by default; add `mut` to change them. Types are inferred, but function signatures must spell them out.',
          '`None` becomes `Option<T>`, exceptions become `Result<T, E>`, and both must be handled before you get the value.',
          'Lists, dicts and sets become `Vec`, `HashMap` and `HashSet`, each holding one element type.',
          'Comprehensions become iterator chains: `[x*x for x in xs if x > 0]` is `xs.iter().filter(..).map(..).collect()`.',
          'Classes become a `struct` plus `impl` blocks. No inheritance: share behaviour with traits.',
        ],
        deep: [
          {
            h: 'Python → Rust phrasebook',
            text: ['The everyday translations.'],
            table: {
              head: ['Python', 'Rust', 'Note'],
              rows: [
                ['`x = 5`', '`let x = 5;` / `let mut x = 5;`', 'Immutable unless mut'],
                ['`def f(a: int) -> str:`', '`fn f(a: i64) -> String`', 'Types required in signatures'],
                ['`None`', '`Option<T>`: `Some(v)` / `None`', 'Must be handled'],
                ['`raise` / `try/except`', '`Result<T, E>`, `?`, `match`', 'Errors are return values'],
                ['`list`, `dict`, `set`', '`Vec<T>`, `HashMap<K, V>`, `HashSet<T>`', 'One type per collection'],
                ['`[f(x) for x in xs if p(x)]`', '`xs.iter().filter(p).map(f).collect()`', 'Lazy until collect'],
                ['`for i, x in enumerate(xs)`', '`for (i, x) in xs.iter().enumerate()`', ''],
                ['`class` + `__init__`', '`struct` + `impl` + `fn new()`', 'new is just a convention'],
                ['`__str__` / `__repr__`', '`impl Display` / `#[derive(Debug)]`', '`{}` vs `{:?}`'],
                ['`with open(..) as f:`', 'RAII: the file closes when dropped', 'No with needed'],
                ['`pip` / `requirements.txt`', '`cargo add` / `Cargo.toml`', 'Lock file built in'],
                ['`pytest`', '`#[test]` + `cargo test`', 'Built in'],
              ],
            },
          },
          {
            h: 'What transfers, what doesn’t',
            text: [
              'Transfers well: thinking in small functions, iterators and generators (Rust iterators are lazy like generators), unpacking (`let (a, b) = pair;`), f-strings (`format!("{name}")`), and duck typing, which becomes traits: instead of “anything with a .read() method”, you write `impl Read`.',
              'Doesn’t transfer: mutating something you are looping over, storing references everywhere (Python names are all shared references; Rust has owners), mixing types in one list, monkey-patching, and catching every error at the top. In Rust each function decides what to do with its errors.',
            ],
          },
          {
            h: 'Pitfalls Python developers hit',
            text: [
              '1) `String` vs `&str`: owned text vs borrowed text. Use `&str` for parameters, `String` for struct fields and return values. 2) Integer types: Python ints never overflow; Rust picks a size (`i32`, `u64`) and panics on overflow in debug builds. 3) Moving: `let b = a;` moves a `Vec`, so `a` is no longer usable. Use `&a` to lend it or `.clone()` to copy. 4) Indexing strings: `s[0]` doesn’t compile because text is UTF-8; use `s.chars()`.',
            ],
          },
          {
            h: 'When to add Rust to a Python project, and when not',
            text: [
              'Add Rust when profiling shows a CPU-bound hot spot that NumPy or Polars can’t vectorise, when you need true multi-core parallelism (Rust threads aren’t held back by the GIL), when you ship a CLI to users who shouldn’t need Python installed, or when you parse untrusted binary formats.',
              'Don’t add Rust for notebooks and data exploration, for glue scripts, for I/O-bound web apps where the database is the bottleneck, or when your team would be the only ones able to maintain it. Remember that many fast Python libraries are already Rust or C underneath.',
            ],
          },
        ],
        examples: [
          {
            title: 'Comprehensions, dicts and None, the Rust way',
            note: 'Each block mirrors a common Python idiom; the Python is in the comment above it.',
            code: r`use std::collections::HashMap;

fn main() {
    let nums = vec![3, -1, 4, -1, 5, 9, -2, 6];

    // squares = [n * n for n in nums if n > 0]
    let squares: Vec<i32> = nums.iter().filter(|&&n| n > 0).map(|n| n * n).collect();
    println!("{squares:?}");

    // ages = {"ana": 31, "bo": 25}; ages.get("cy", 0)
    let ages = HashMap::from([("ana", 31), ("bo", 25)]);
    println!("cy is {}", ages.get("cy").copied().unwrap_or(0));

    // first_neg = next((n for n in nums if n < 0), None)
    let first_neg = nums.iter().find(|&&n| n < 0);
    if let Some(n) = first_neg {
        println!("first negative: {n}");
    }

    // a, b = b, a  /  name = f"{a}-{b}"
    let (mut a, mut b) = ("left", "right");
    std::mem::swap(&mut a, &mut b);
    println!("{a}-{b}");

    // total = sum(nums); biggest = max(nums)
    println!("sum {} max {:?}", nums.iter().sum::<i32>(), nums.iter().max());
}`,
            output: r`[9, 16, 25, 81, 36]
cy is 0
first negative: -1
right-left
sum 23 max Some(9)`,
            experiments: [
              { label: 'Use the Option as a number', find: 'println!("cy is {}", ages.get("cy").copied().unwrap_or(0));', replace: 'println!("cy is {}", ages.get("cy") + 1);', explain: 'get() returns Option<&i32>, not a number. Python would raise at runtime if the key were missing; Rust makes you decide now (E0369).' },
              { label: 'Skip the type on collect', find: 'let squares: Vec<i32> =', replace: 'let squares =', explain: 'collect() can build many collection types, so Rust needs to know which one (E0283). Python lists have no such choice.' },
            ],
          },
          {
            title: 'A class, translated',
            note: 'A Python class with __init__, a method that mutates, __str__ and an exception becomes a struct, an impl block, Display and a Result.',
            code: r`use std::fmt;

// class Account:
//     def __init__(self, owner): self.owner = owner; self.balance = 0
#[derive(Debug)]
struct Account {
    owner: String,
    balance: i64,
}

impl Account {
    fn new(owner: &str) -> Self {
        Account { owner: owner.to_string(), balance: 0 }
    }

    fn deposit(&mut self, amount: i64) {
        self.balance += amount;
    }

    // def withdraw(self, amount): if amount > self.balance: raise ValueError(...)
    fn withdraw(&mut self, amount: i64) -> Result<i64, String> {
        if amount > self.balance {
            return Err(format!("{} can't withdraw {amount}: balance is {}", self.owner, self.balance));
        }
        self.balance -= amount;
        Ok(self.balance)
    }
}

// def __str__(self)
impl fmt::Display for Account {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{}: {} coins", self.owner, self.balance)
    }
}

fn main() {
    let mut acc = Account::new("Ana");
    acc.deposit(100);
    match acc.withdraw(30) {
        Ok(left) => println!("ok, {left} left"),
        Err(e) => println!("error: {e}"),
    }
    if let Err(e) = acc.withdraw(500) {
        println!("error: {e}");
    }
    println!("{acc}");
    println!("{acc:?}");
}`,
            output: r`ok, 70 left
error: Ana can't withdraw 500: balance is 70
Ana: 70 coins
Account { owner: "Ana", balance: 70 }`,
            experiments: [
              { label: 'Forget mut on the variable', find: 'let mut acc = Account::new("Ana");', replace: 'let acc = Account::new("Ana");', explain: 'deposit takes &mut self, so acc must be declared mut (E0596). In Python every object is mutable; in Rust you opt in.' },
              { label: 'Ignore the Result', find: 'if let Err(e) = acc.withdraw(500) {\n        println!("error: {e}");\n    }', replace: 'acc.withdraw(500);', explain: 'It compiles with an unused_must_use warning (hidden here). The failure is silently ignored, the Rust version of a bare except: pass.' },
            ],
          },
        ],
        remember: [
          'None → Option, exceptions → Result',
          'Comprehensions → iter().filter().map().collect()',
          '&str for parameters, String for owned fields',
          'Add Rust for hot CPU paths, not notebooks',
        ],
        mistake: {
          bad: r`let names = vec![String::from("ana"), String::from("bo")];
let copy = names;          // Python: both names point to the same list
println!("{:?}", names);   // error: borrow of moved value`,
          why: 'In Python, assignment shares the object. In Rust, assigning a Vec moves ownership, and the old name becomes unusable.',
          fix: r`let copy = names.clone();   // a real, independent copy
// or lend it: let view = &names;`,
        },
        quiz: {
          q: 'What is the Rust version of [x * 2 for x in xs]?',
          options: ['for x in xs { x * 2 }', 'xs.iter().map(|x| x * 2).collect::<Vec<_>>()', 'xs * 2', 'map(xs, x * 2)'],
          answer: 1,
          why: 'Iterator adapters are lazy; collect() runs them and builds the Vec. The turbofish (or a type on the variable) says which collection to build.',
        },
      },
      {
        id: 'from-js-ts',
        title: 'Coming from JavaScript / TypeScript',
        tag: 'undefined → Option, Promise → Future, npm → cargo',
        official: 'https://rustwasm.github.io/docs/book/',
        intro: 'If you write JavaScript or TypeScript, Rust will feel familiar in places (closures, `async`/`await`, array methods, a package manager) and strange in others (no GC, many number types, no `undefined`). This guide maps the concepts, flags the traps, and covers where Rust fits next to a JS stack: WASM, Node addons and tooling.',
        points: [
          '`let` is immutable in Rust (like `const`); `let mut` is like JS `let`.',
          '`null` and `undefined` collapse into one `Option<T>`; `?.` and `??` become `.and_then()`/`?` and `.unwrap_or()`.',
          'Array methods (`map`, `filter`, `reduce`) exist on iterators, but they are lazy until you `collect()` or consume them.',
          '`async` functions return a Future that does nothing until awaited, and you need a runtime such as tokio to run it.',
          'One `number` becomes many types: `i32`, `u8`, `usize`, `f64`. Converting between them is explicit.',
        ],
        deep: [
          {
            h: 'JS/TS → Rust phrasebook',
            text: ['The everyday translations.'],
            table: {
              head: ['JavaScript / TypeScript', 'Rust', 'Note'],
              rows: [
                ['`const x = 1` / `let x = 1`', '`let x = 1;` / `let mut x = 1;`', ''],
                ['`number`', '`i32`, `i64`, `u32`, `usize`, `f64`…', 'Pick a size; no implicit conversion'],
                ['`string`', '`String` (owned) / `&str` (borrowed)', 'UTF-8, not UTF-16'],
                ['`T | undefined`, `x?.y ?? d`', '`Option<T>`, `x.map(|v| v.y).unwrap_or(d)`', ''],
                ['`throw` / `try/catch`', '`Result<T, E>`, `?`', ''],
                ['`arr.map(f).filter(p)`', '`v.iter().map(f).filter(p).collect()`', 'Lazy'],
                ['`interface` / `type`', '`struct` / `trait`', 'Nominal, not structural'],
                ['Discriminated union', '`enum` with data', 'Exhaustive match'],
                ['`Promise<T>`, `await`', '`impl Future<Output = T>`, `.await`', 'Needs a runtime'],
                ['`npm i lodash`', '`cargo add itertools`', 'Cargo.toml + Cargo.lock'],
                ['`JSON.parse`', '`serde_json::from_str::<T>`', 'Parses into a typed struct'],
              ],
            },
          },
          {
            h: 'Structural vs nominal types',
            text: [
              'In TypeScript, any object with the right fields fits an interface. In Rust, a type implements a trait only if someone wrote `impl Trait for Type`. That feels heavier, but it means behaviour is always explicit and you can add traits to existing types (within the orphan rule, covered in the traits lessons).',
            ],
          },
          {
            h: 'Pitfalls JS developers hit',
            text: [
              '1) Expecting `.map()` to run: `v.iter().map(|x| println!("{x}"));` does nothing because iterators are lazy. Use a `for` loop for side effects. 2) Closures capturing by reference: a closure that outlives the function needs `move`. 3) String lengths: `"héllo".len()` is 6 bytes, not 5 characters. 4) Async: you can’t `.await` in `fn main` without a runtime (`#[tokio::main]`). 5) Comparing with `==` works only for types that implement `PartialEq`.',
            ],
          },
          {
            h: 'Where Rust fits in a JS stack',
            text: [
              'WebAssembly for heavy browser work (image processing, parsing, simulations) via wasm-bindgen and wasm-pack. Node.js native addons with napi-rs when a hot function needs native speed. Build tooling: SWC, Turbopack, Rspack, Biome, Oxc and Lightning CSS are all Rust. Edge and serverless functions that compile to WASM. Desktop apps with Tauri (a Rust backend with a web front end).',
              'Not a fit: replacing React, simple Express/Next.js APIs that mostly wait on a database, or a team that needs to ship UI changes hourly.',
            ],
          },
        ],
        examples: [
          {
            title: 'Array methods, but lazy',
            note: 'The chain looks like JavaScript. The difference: nothing runs until collect(), sum() or a for loop pulls values through, and there is no intermediate array.',
            code: r`fn main() {
    let prices = [12.5_f64, 8.0, 30.0, 4.25, 19.99];

    // const cheap = prices.filter(p => p < 15).map(p => p * 1.2)
    let cheap: Vec<f64> = prices.iter().filter(|&&p| p < 15.0).map(|p| p * 1.2).collect();
    println!("{cheap:.2?}");

    // const total = prices.reduce((a, p) => a + p, 0)
    let total: f64 = prices.iter().fold(0.0, |a, p| a + p);
    println!("total {total:.2}");

    // prices.some(p => p > 25), prices.every(p => p > 1)
    println!("any > 25: {}, all > 1: {}", prices.iter().any(|&p| p > 25.0), prices.iter().all(|&p| p > 1.0));

    // prices.findIndex(p => p === 4.25)
    println!("index of 4.25: {:?}", prices.iter().position(|&p| p == 4.25));

    // Laziness: this map prints nothing until something consumes it.
    let lazy = prices.iter().map(|p| { println!("  visiting {p}"); p * 2.0 });
    println!("built the chain, nothing visited yet");
    let first_two: Vec<f64> = lazy.take(2).collect();
    println!("{first_two:?}");
}`,
            output: r`[15.00, 9.60, 5.10]
total 74.74
any > 25: true, all > 1: true
index of 4.25: Some(3)
built the chain, nothing visited yet
  visiting 12.5
  visiting 8
[25.0, 16.0]`,
            experiments: [
              { label: 'Compare an integer with a float', find: '|&&p| p < 15.0)', replace: '|&&p| p < 15)', explain: 'JS has one number type. Rust won’t compare f64 with an integer literal: “mismatched types”. Write 15.0.' },
              { label: 'Take everything', find: 'lazy.take(2).collect();', replace: 'lazy.collect();', explain: 'Now all five values are visited. With take(2), the chain stopped early: iterators only do the work you ask for.' },
            ],
          },
          {
            title: 'undefined, ?. and ?? in Rust',
            note: 'Option chaining reads like optional chaining. The ? operator inside a function returning Option is the closest thing to ?. on a whole expression.',
            code: r`struct Address { city: Option<String> }
struct User { name: String, address: Option<Address> }

// user?.address?.city ?? "unknown"
fn city(u: &User) -> &str {
    u.address.as_ref().and_then(|a| a.city.as_deref()).unwrap_or("unknown")
}

// The same with ?: returns None early if any step is missing.
fn city_len(u: &User) -> Option<usize> {
    let addr = u.address.as_ref()?;
    let c = addr.city.as_ref()?;
    Some(c.len())
}

fn main() {
    let users = [
        User { name: "Ana".into(), address: Some(Address { city: Some("Lisbon".into()) }) },
        User { name: "Bo".into(), address: Some(Address { city: None }) },
        User { name: "Cy".into(), address: None },
    ];
    for u in &users {
        println!("{}: {} ({:?})", u.name, city(u), city_len(u));
    }
}`,
            output: r`Ana: Lisbon (Some(6))
Bo: unknown (None)
Cy: unknown (None)`,
            experiments: [
              { label: 'Read the field directly', find: 'let addr = u.address.as_ref()?;', replace: 'let addr = u.address;', explain: 'u.address is an Option<Address>, not an Address, so it has no city field (E0609). There is no implicit undefined: handle the None case with ?, match or and_then.' },
              { label: 'Use ? in a function returning &str', find: 'u.address.as_ref().and_then(|a| a.city.as_deref()).unwrap_or("unknown")', replace: 'u.address.as_ref()?.city.as_deref().unwrap_or("unknown")', explain: '? on an Option only works in a function that returns Option (E0277). city() returns &str, so use and_then/unwrap_or instead.' },
            ],
          },
        ],
        remember: [
          'let = const, let mut = let',
          'null/undefined → Option; ?. → and_then / ?',
          'Iterators are lazy: collect() or loop to run them',
          'async needs a runtime; Rust fits JS via WASM, napi-rs, tooling',
        ],
        mistake: {
          bad: r`let names = vec!["ana", "bo"];
names.iter().map(|n| println!("hi {n}"));   // prints nothing`,
          why: 'map() only builds a lazy iterator. Nothing consumes it, so the closure never runs (Rust even warns: unused Map that must be used).',
          fix: r`for n in &names {
    println!("hi {n}");
}`,
        },
        quiz: {
          q: 'How many bytes does "héllo".len() return in Rust?',
          options: ['5', '6', '10', 'It doesn’t compile'],
          answer: 1,
          why: 'len() counts UTF-8 bytes, and é takes two. Use .chars().count() for characters (5). JavaScript’s .length counts UTF-16 code units instead.',
        },
      },
      {
        id: 'from-go',
        title: 'Coming from Go',
        tag: 'interfaces → traits, goroutines → threads/async, defer → Drop',
        official: 'https://doc.rust-lang.org/book/ch17-00-oop.html',
        intro: 'Go and Rust both produce static binaries, both reject inheritance, and both treat errors as values. Go chooses simplicity and a garbage collector; Rust chooses zero-cost abstractions and compile-time guarantees. Here is how your Go instincts map onto Rust.',
        points: [
          'Interfaces become traits, but implementations are explicit: `impl Writer for File`.',
          '`if err != nil { return err }` becomes `?`; `nil` becomes `Option`.',
          '`defer` is replaced by `Drop`: clean-up runs automatically when a value goes out of scope.',
          'Goroutines become OS threads (`std::thread`) or async tasks (tokio). Channels exist in both.',
          'Zero values become `Default`; struct embedding becomes composition plus traits.',
        ],
        deep: [
          {
            h: 'Go → Rust phrasebook',
            text: ['The everyday translations.'],
            table: {
              head: ['Go', 'Rust', 'Note'],
              rows: [
                ['`type Shape interface { Area() float64 }`', '`trait Shape { fn area(&self) -> f64; }`', 'Explicit impl'],
                ['`func (c Circle) Area() float64`', '`impl Shape for Circle { fn area(&self) -> f64 {..} }`', ''],
                ['`val, err := f()`', '`let val = f()?;`', 'Result<T, E>'],
                ['`nil`', '`None` (Option)', 'No nil pointers'],
                ['`defer f.Close()`', 'Drop runs at scope end', 'Automatic'],
                ['`go work()`', '`thread::spawn(move || work())` / `tokio::spawn`', ''],
                ['`ch := make(chan int)`', '`let (tx, rx) = mpsc::channel();`', 'tx can be cloned'],
                ['`select { ... }`', '`tokio::select!` / crossbeam `select!`', 'Not in std'],
                ['`sync.Mutex` + data', '`Mutex<T>` wraps the data', 'Lock to get access'],
                ['Zero values', '`#[derive(Default)]`', 'Opt in'],
                ['`go mod`, `go test`', '`cargo`, `cargo test`', ''],
                ['`interface{}` / `any`', 'Generics, `enum`, or `Box<dyn Any>`', 'Rarely needed'],
              ],
            },
          },
          {
            h: 'The Mutex owns the data',
            text: [
              'In Go a `sync.Mutex` sits next to the data it protects, and nothing stops you from touching the data without locking. In Rust the data lives inside the `Mutex<T>`, and the only way to reach it is `lock()`, which returns a guard. When the guard is dropped, the lock is released, so you can’t forget `Unlock()` either.',
            ],
          },
          {
            h: 'Pitfalls Go developers hit',
            text: [
              '1) Expecting implicit interfaces: a type with the right methods still needs `impl Trait for Type`. 2) Sharing everything by pointer: Rust wants one owner, so reach for `Arc<Mutex<T>>` only when you really share. 3) Goroutine-per-request habits in async Rust: blocking calls inside async tasks stall the runtime; use `spawn_blocking`. 4) Slower builds: use `cargo check` while editing. 5) Big error enums: use `thiserror` for libraries and `anyhow` for apps.',
            ],
          },
          {
            h: 'When to use Rust next to Go, and when not',
            text: [
              'Use Rust where Go’s GC pauses hurt tail latency (Discord’s well-known case), for CPU-heavy work like compression, parsing or crypto, for WASM modules, or where memory per instance is a large cost. Go can call Rust through cgo and a C ABI, though it is often simpler to run a separate service.',
              'Stay with Go for typical microservices, Kubernetes operators and internal tools where fast builds and simple code win, and when the team is productive in Go.',
            ],
          },
        ],
        examples: [
          {
            title: 'An interface becomes a trait',
            note: 'The Go Shape interface, in Rust. Both static (generic) and dynamic (dyn) use are shown; Go always uses the dynamic kind.',
            code: r`trait Shape {
    fn area(&self) -> f64;
    fn name(&self) -> String { "shape".to_string() } // default method: Go has none
}

struct Circle { r: f64 }
struct Square { side: f64 }

impl Shape for Circle {
    fn area(&self) -> f64 { 3.14159 * self.r * self.r }
    fn name(&self) -> String { format!("circle r={}", self.r) }
}
impl Shape for Square {
    fn area(&self) -> f64 { self.side * self.side }
}

// Static dispatch: one copy per type, can be inlined.
fn describe<S: Shape>(s: &S) -> String {
    format!("{} has area {:.2}", s.name(), s.area())
}

fn main() {
    println!("{}", describe(&Circle { r: 2.0 }));
    println!("{}", describe(&Square { side: 3.0 }));

    // Dynamic dispatch, like a Go []Shape slice.
    let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Circle { r: 1.0 }), Box::new(Square { side: 2.0 })];
    let total: f64 = shapes.iter().map(|s| s.area()).sum();
    println!("total area {total:.2}");
}`,
            output: r`circle r=2 has area 12.57
shape has area 9.00
total area 7.14`,
            experiments: [
              { label: 'Rely on an implicit interface', find: 'impl Shape for Square {\n    fn area(&self) -> f64 { self.side * self.side }\n}', replace: 'impl Square {\n    fn area(&self) -> f64 { self.side * self.side }\n}', explain: 'Square now has an area method, but it doesn’t implement Shape. Go would accept it; Rust says the trait bound Square: Shape is not satisfied (E0277).' },
              { label: 'Leave out a required method', find: 'impl Shape for Circle {\n    fn area(&self) -> f64 { 3.14159 * self.r * self.r }\n', replace: 'impl Shape for Circle {\n', explain: 'area has no default body, so every impl must provide it (E0046). name() has a default, so Square could skip it.' },
            ],
          },
          {
            title: 'defer becomes Drop',
            note: 'In Go you write defer unlock() and defer f.Close(). In Rust the guard objects clean up by themselves, in reverse order, even on early return.',
            code: r`use std::sync::Mutex;

struct Conn(&'static str);
impl Drop for Conn {
    fn drop(&mut self) { println!("  close {}", self.0); }
}

fn transfer(balance: &Mutex<i64>, amount: i64) -> Result<i64, String> {
    let _db = Conn("db");          // defer db.Close()
    let _cache = Conn("cache");    // defer cache.Close()
    let mut b = balance.lock().unwrap(); // defer mu.Unlock(), via the guard
    if *b < amount {
        return Err(format!("only {} available", *b)); // everything above is cleaned up
    }
    *b -= amount;
    Ok(*b)
}

fn main() {
    let balance = Mutex::new(100);
    println!("{:?}", transfer(&balance, 30));
    println!("{:?}", transfer(&balance, 500));
    println!("final {}", balance.lock().unwrap());
}`,
            output: r`  close cache
  close db
Ok(70)
  close cache
  close db
Err("only 70 available")
final 70`,
            experiments: [
              { label: 'Touch the data without locking', find: '*b -= amount;', replace: '*balance -= amount;', explain: 'The i64 lives inside the Mutex, so there is no way to reach it except through lock(). Go would let this race; Rust can’t even express it: -= isn’t defined for a Mutex (E0368).' },
              { label: 'Name the guard _', find: 'let _db = Conn("db");', replace: 'let _ = Conn("db");', explain: 'A bare _ doesn’t bind the value, so it is dropped immediately: “close db” prints first. Use a name like _db to keep it alive.' },
            ],
          },
        ],
        remember: [
          'Interfaces → traits with explicit impls',
          'err != nil → ?, nil → Option, defer → Drop',
          'Mutex<T> owns its data; the guard unlocks',
          'Rust next to Go: hot CPU paths, tail latency, WASM',
        ],
        mistake: {
          bad: r`// Go habit: a lock next to the data
struct Bank { mu: Mutex<()>, balance: i64 }
// nothing stops code from touching balance without mu`,
          why: 'Separating the lock from the data throws away Rust’s main advantage: the compiler can’t check that you locked.',
          fix: r`struct Bank { balance: Mutex<i64> }
// the only way to the balance is bank.balance.lock()`,
        },
        quiz: {
          q: 'What replaces Go’s defer file.Close() in Rust?',
          options: ['A finally block', 'The Drop trait, run automatically at the end of scope', 'A defer! macro', 'Calling close() manually'],
          answer: 1,
          why: 'Types that hold resources implement Drop. Their clean-up runs when the owner goes out of scope, including early returns and panics.',
        },
      },
      {
        id: 'from-java-csharp',
        title: 'Coming from Java / C#',
        tag: 'classes → structs + traits, exceptions → Result, LINQ → iterators',
        official: 'https://doc.rust-lang.org/book/ch17-00-oop.html',
        intro: 'Java and C# developers bring strong habits around classes, interfaces, generics and exceptions. Rust keeps the good ideas (interfaces, generics, rich collections, LINQ-style pipelines) and drops inheritance, null and exceptions. This guide shows how to translate an object-oriented design into idiomatic Rust.',
        points: [
          'No classes or inheritance: data goes in a `struct` or `enum`, behaviour in `impl` blocks and traits.',
          'Interfaces become traits, which can have default methods and can be implemented for types you didn’t write.',
          'Exceptions become `Result`; `null` becomes `Option`. Both show up in function signatures.',
          'Generics are monomorphised (like C++ templates) rather than erased (Java) or reified at runtime (C#).',
          '`equals`/`hashCode`/`toString` become derived traits: `PartialEq`, `Hash`, `Debug` and a hand-written `Display`.',
        ],
        deep: [
          {
            h: 'Java / C# → Rust phrasebook',
            text: ['The everyday translations.'],
            table: {
              head: ['Java / C#', 'Rust', 'Note'],
              rows: [
                ['`class Point { int x, y; }`', '`struct Point { x: i32, y: i32 }`', 'Data only'],
                ['Methods', '`impl Point { fn len(&self) -> f64 }`', 'self is explicit'],
                ['`interface` / default methods', '`trait` / default methods', 'Can impl for foreign types'],
                ['`extends`', 'Composition, traits, enums', 'No inheritance'],
                ['`abstract class` with subclasses', '`enum` (closed set) or `dyn Trait` (open set)', ''],
                ['`throws` / `try-catch`', '`Result<T, E>` + `?`', 'Visible in the signature'],
                ['`null`, `Optional<T>`, `T?`', '`Option<T>`', ''],
                ['`equals`, `hashCode`, `toString`', '`#[derive(PartialEq, Eq, Hash, Debug)]`, `impl Display`', ''],
                ['Streams / LINQ', 'Iterators', 'Lazy, zero-cost'],
                ['`List<T>`, `Map<K,V>`', '`Vec<T>`, `HashMap<K, V>`', ''],
                ['Maven / Gradle / NuGet', 'cargo / crates.io', ''],
                ['DI containers', 'Constructor parameters, generics, trait objects', 'Plain code'],
              ],
            },
          },
          {
            h: 'From a class hierarchy to an enum',
            text: [
              'An abstract `Payment` class with `Card`, `BankTransfer` and `Voucher` subclasses is a closed set: you know all the cases. In Rust that is an `enum`, and `match` forces every place that handles payments to cover every kind. Adding a new kind turns into a list of compile errors pointing at every place to update, instead of a runtime surprise.',
              'If the set must stay open (plugins written by others), use a trait and `Box<dyn Trait>`, which is the closest thing to a Java interface reference.',
            ],
          },
          {
            h: 'Pitfalls Java and C# developers hit',
            text: [
              '1) Building deep object graphs with back-references (parent ↔ child): in Rust use indices into a `Vec`, or `Rc`/`Weak`. 2) Getters and setters for everything: public fields inside a module are fine. 3) Expecting runtime reflection: Rust uses derive macros (serde) at compile time. 4) Catching exceptions for control flow: panics are for bugs, `Result` is for expected failures. 5) Putting everything behind an interface for testing: generics or small traits are enough.',
            ],
          },
          {
            h: 'When to use Rust next to the JVM or .NET, and when not',
            text: [
              'Use Rust for a latency-critical service (no GC pauses, small containers, instant start), for a native library shared across platforms, or for CLI tools your Java/C# team ships. The JVM can call Rust through JNI (the `jni` crate) or the newer Foreign Function & Memory API; .NET calls it through P/Invoke against a C ABI.',
              'Stay on the JVM or .NET for enterprise apps leaning on Spring, Hibernate, ASP.NET or Entity Framework, for heavy reflection-based frameworks, and when the team and tooling are already there.',
            ],
          },
        ],
        examples: [
          {
            title: 'A class hierarchy as an enum',
            note: 'abstract class Payment with three subclasses, as one enum. fee() is the overridden method; match replaces virtual dispatch and must be exhaustive.',
            code: r`#[derive(Debug, Clone, PartialEq)]
enum Payment {
    Card { last4: String, cents: u64 },
    BankTransfer { iban: String, cents: u64 },
    Voucher { code: String, cents: u64 },
}

impl Payment {
    fn cents(&self) -> u64 {
        match self {
            Payment::Card { cents, .. } | Payment::BankTransfer { cents, .. } | Payment::Voucher { cents, .. } => *cents,
        }
    }

    // In Java: an abstract method overridden in each subclass.
    fn fee(&self) -> u64 {
        match self {
            Payment::Card { cents, .. } => cents * 2 / 100 + 30,
            Payment::BankTransfer { .. } => 50,
            Payment::Voucher { .. } => 0,
        }
    }

    fn label(&self) -> String {
        match self {
            Payment::Card { last4, .. } => format!("card ****{last4}"),
            Payment::BankTransfer { iban, .. } => format!("transfer {}...", &iban[..6]),
            Payment::Voucher { code, .. } => format!("voucher {code}"),
        }
    }
}

fn main() {
    let payments = vec![
        Payment::Card { last4: "4242".into(), cents: 10_000 },
        Payment::BankTransfer { iban: "DE89370400440532013000".into(), cents: 25_000 },
        Payment::Voucher { code: "WELCOME".into(), cents: 1_500 },
    ];
    for p in &payments {
        println!("{:<22} {:>6} cents, fee {:>3}", p.label(), p.cents(), p.fee());
    }
    let fees: u64 = payments.iter().map(Payment::fee).sum();
    println!("total fees: {fees}");
    println!("equal? {}", payments[2] == payments[2].clone());
}`,
            output: r`card ****4242           10000 cents, fee 230
transfer DE8937...      25000 cents, fee  50
voucher WELCOME          1500 cents, fee   0
total fees: 280
equal? true`,
            experiments: [
              { label: 'Add a subclass, forget the override', find: '    Voucher { code: String, cents: u64 },\n}', replace: '    Voucher { code: String, cents: u64 },\n    Crypto { wallet: String, cents: u64 },\n}', explain: 'Every match on Payment now fails to compile (E0004) until Crypto is handled. In Java a missing override would silently use the base class behaviour.' },
              { label: 'Remove PartialEq from derive', find: '#[derive(Debug, Clone, PartialEq)]', replace: '#[derive(Debug, Clone)]', explain: 'There is no inherited equals(). Without PartialEq, == isn’t defined for Payment (E0369).' },
            ],
          },
          {
            title: 'Streams / LINQ as iterators',
            note: 'GroupBy, Where, Select, OrderBy and Sum, as Rust iterator code. BTreeMap keeps the groups sorted by key.',
            code: r`use std::collections::BTreeMap;

struct Order { customer: &'static str, total: u32, paid: bool }

fn main() {
    let orders = [
        Order { customer: "ana", total: 120, paid: true },
        Order { customer: "bo", total: 80, paid: false },
        Order { customer: "ana", total: 45, paid: true },
        Order { customer: "cy", total: 300, paid: true },
        Order { customer: "bo", total: 60, paid: true },
    ];

    // orders.Where(o => o.Paid).GroupBy(o => o.Customer).Select(g => (g.Key, g.Sum(o => o.Total)))
    let mut by_customer: BTreeMap<&str, u32> = BTreeMap::new();
    for o in orders.iter().filter(|o| o.paid) {
        *by_customer.entry(o.customer).or_default() += o.total;
    }
    println!("{by_customer:?}");

    // .OrderByDescending(x => x.total).First()
    let top = by_customer.iter().max_by_key(|(_, &t)| t).map(|(c, t)| (*c, *t));
    println!("top: {top:?}");

    // .Any(o => !o.Paid), .Count()
    println!("unpaid? {} of {}", orders.iter().any(|o| !o.paid), orders.len());
}`,
            output: r`{"ana": 165, "bo": 60, "cy": 300}
top: Some(("cy", 300))
unpaid? true of 5`,
            experiments: [
              { label: 'Use a HashMap instead', find: 'use std::collections::BTreeMap;', replace: 'use std::collections::HashMap as BTreeMap;', explain: 'It still works, but HashMap’s Debug output comes in a random order that changes between runs, like a Java HashMap. BTreeMap is sorted, like TreeMap or SortedDictionary.' },
              { label: 'Mutate through a shared reference', find: 'for o in orders.iter().filter(|o| o.paid) {', replace: 'for o in orders.iter().filter(|o| o.paid) {\n        o.total += 1;', explain: 'iter() hands out shared references and orders isn’t mut. Unlike a Java object reference, &Order is read-only (E0594).' },
            ],
          },
        ],
        remember: [
          'Classes → struct + impl; interfaces → traits',
          'Closed hierarchy → enum; open → Box<dyn Trait>',
          'Exceptions → Result, null → Option',
          'equals/hashCode/toString → derive + Display',
        ],
        mistake: {
          bad: r`struct Node { parent: Option<Box<Node>>, children: Vec<Node> }
// Java habit: parent and child pointing at each other`,
          why: 'A Box owns what it points to, so a child can’t own its parent while the parent owns the child. Cyclic object graphs need a different shape.',
          fix: r`struct Tree { nodes: Vec<Node> }
struct Node { parent: Option<usize>, children: Vec<usize> }  // indices
// or Rc<RefCell<Node>> for children + Weak<RefCell<Node>> for the parent`,
        },
        quiz: {
          q: 'You have an abstract base class with a fixed set of four subclasses. What is the most idiomatic Rust shape?',
          options: ['A trait with four impls and Box<dyn Trait> everywhere', 'An enum with four variants', 'Four unrelated structs and a lot of if/else', 'A macro'],
          answer: 1,
          why: 'A closed set of cases is exactly what enums are for, and match checks every case is handled. Use a trait object when outsiders need to add new cases.',
        },
      },
      {
        id: 'from-c-cpp',
        title: 'Coming from C / C++',
        tag: 'pointers → references, unique_ptr → Box, templates → generics',
        official: 'https://doc.rust-lang.org/book/ch15-00-smart-pointers.html',
        intro: 'C and C++ developers already think about the stack, the heap, lifetimes and moves. Rust turns those thoughts into rules the compiler checks. Much will feel familiar (RAII, zero-cost abstractions, smart pointers); the new parts are destructive moves, the borrow checker and trait bounds on generics.',
        points: [
          'References (`&T`, `&mut T`) are pointers that can never be null or dangling; the borrow checker proves it.',
          '`unique_ptr<T>` → `Box<T>`, `shared_ptr<T>` → `Rc<T>` / `Arc<T>`, `weak_ptr<T>` → `Weak<T>`.',
          'Moves are destructive: after `let b = a;` the compiler forbids using `a`, and no destructor runs for it.',
          'Templates → generics with trait bounds, checked when the generic is defined, not when it is used, so errors are short.',
          'Headers and the preprocessor are replaced by modules, `cargo` and hygienic macros.',
        ],
        deep: [
          {
            h: 'C / C++ → Rust phrasebook',
            text: ['The everyday translations.'],
            table: {
              head: ['C / C++', 'Rust', 'Note'],
              rows: [
                ['`const T&` / `T&`', '`&T` / `&mut T`', 'Never null, never dangling'],
                ['`T*` (raw)', '`*const T` / `*mut T`', 'Only dereferenced in unsafe'],
                ['`std::unique_ptr<T>`', '`Box<T>`', ''],
                ['`std::shared_ptr<T>`', '`Rc<T>` (one thread) / `Arc<T>`', ''],
                ['`std::optional<T>`', '`Option<T>`', 'Option<Box<T>> is pointer-sized'],
                ['`std::variant`', '`enum`', 'With exhaustive match'],
                ['`std::move(x)`', '`let y = x;` (moves by default)', 'Copy types are copied'],
                ['Copy constructor', '`.clone()` (explicit)', 'Or derive Copy for plain data'],
                ['Destructor', '`impl Drop`', ''],
                ['Templates / concepts', 'Generics + trait bounds', 'Checked at definition'],
                ['`#include`, headers', '`mod`, `use`', 'No header files'],
                ['CMake + vcpkg/Conan', 'cargo + crates.io', ''],
                ['UB sanitizers', 'Safe code has no UB; Miri for unsafe', ''],
              ],
            },
          },
          {
            h: 'Destructive moves vs C++ moves',
            text: [
              'In C++, `std::move` leaves the source in a “valid but unspecified” state, and its destructor still runs. Using it afterwards compiles. In Rust, a move is a bitwise copy plus a rule: the source is dead. No destructor runs for it, and any later use is a compile error. That is why Rust doesn’t need move constructors.',
            ],
            lang: 'cpp',
            code: r`std::string a = "hello";
std::string b = std::move(a);
std::cout << a.size();   // compiles; a is "valid but unspecified"`,
          },
          {
            h: 'Pitfalls C and C++ developers hit',
            text: [
              '1) Linked lists and graphs with raw pointers: use `Vec` plus indices, `Box` for trees, or an arena; save `unsafe` for when you have measured. 2) Expecting implicit conversions: `i32` to `i64` needs `as` or `into()`. 3) Thinking of `&mut` as just a pointer: it is an exclusive borrow, so two at once is an error. 4) Fighting the borrow checker over self-referential structs: store indices or split the struct. 5) Overusing `unsafe` for speed: safe iterator code usually optimises just as well, since bounds checks often disappear.',
            ],
          },
          {
            h: 'Mixing Rust into a C or C++ codebase',
            text: [
              'Rust calls C directly with `extern "C"` blocks, and bindgen can generate them from headers. C calls Rust through `#[no_mangle] pub extern "C"` functions, with cbindgen writing the header. For C++, the cxx crate builds a safe bridge for both directions. Firefox, Chromium and the Linux kernel all mix Rust with C or C++ this way.',
              'Good first targets: parsers for untrusted input, a new self-contained component, or a library that keeps crashing. Leave stable, well-tested C++ alone, and don’t mix in Rust where your build system would fight cargo.',
            ],
          },
        ],
        examples: [
          {
            title: 'Smart pointers, side by side',
            note: 'Box = unique_ptr, Rc = shared_ptr, Weak = weak_ptr. Counts and drops are printed so you can watch ownership.',
            code: r`use std::rc::{Rc, Weak};

struct Texture(&'static str);
impl Drop for Texture {
    fn drop(&mut self) { println!("free texture {}", self.0); }
}

fn main() {
    // std::unique_ptr<Texture>
    let unique = Box::new(Texture("logo"));
    let moved = unique;            // like std::move, but unique is now unusable
    println!("box holds {}", moved.0);

    // std::shared_ptr<Texture>
    let shared = Rc::new(Texture("atlas"));
    let second = Rc::clone(&shared);
    println!("strong count: {}", Rc::strong_count(&shared));

    // std::weak_ptr<Texture>
    let weak: Weak<Texture> = Rc::downgrade(&shared);
    drop(shared);
    println!("after one drop, still alive: {}", weak.upgrade().is_some());
    drop(second);
    println!("after both drops, still alive: {}", weak.upgrade().is_some());

    println!("end of main");
}`,
            output: r`box holds logo
strong count: 2
after one drop, still alive: true
free texture atlas
after both drops, still alive: false
end of main
free texture logo`,
            experiments: [
              { label: 'Use the moved-from Box', find: 'println!("box holds {}", moved.0);', replace: 'println!("box holds {}", unique.0);', explain: 'In C++ a moved-from unique_ptr is null and dereferencing it is UB. Rust rejects the use at compile time (E0382).' },
              { label: 'Mutate through an Rc', find: 'println!("strong count: {}", Rc::strong_count(&shared));', replace: 'shared.0 = "changed";\n    println!("strong count: {}", Rc::strong_count(&shared));', explain: 'Shared ownership means shared, read-only access: an Rc gives no &mut (E0594). Add RefCell inside if you need mutation.' },
            ],
          },
          {
            title: 'Templates vs generics with bounds',
            note: 'A C++ template is checked only when you use it, so errors appear deep inside the library. A Rust generic states what it needs up front, and the error points at your call.',
            code: r`use std::fmt::Display;

// template<typename T> T largest(const std::vector<T>& v)
fn largest<T: PartialOrd + Copy>(v: &[T]) -> Option<T> {
    let mut it = v.iter().copied();
    let mut best = it.next()?;
    for x in it {
        if x > best {
            best = x;
        }
    }
    Some(best)
}

// A bound can combine several traits, like a C++20 concept.
fn show_all<T: Display>(items: &[T]) -> String {
    items.iter().map(|i| format!("[{i}]")).collect::<Vec<_>>().join(" ")
}

fn main() {
    println!("{:?}", largest(&[3, 9, 2]));
    println!("{:?}", largest(&[1.5, -2.0]));
    println!("{:?}", largest::<char>(&[]));
    println!("{}", show_all(&["a", "b", "c"]));
}`,
            output: r`Some(9)
Some(1.5)
None
[a] [b] [c]`,
            experiments: [
              { label: 'Call it with a type that isn’t Copy', find: 'println!("{:?}", largest(&[1.5, -2.0]));', replace: 'println!("{:?}", largest(&[vec![1], vec![2]]).is_some());', explain: 'Vec<i32> is PartialOrd but not Copy, so the bound fails. The error names the missing trait at your call site (E0277), not inside largest.' },
              { label: 'Drop the PartialOrd bound', find: 'fn largest<T: PartialOrd + Copy>', replace: 'fn largest<T: Copy>', explain: 'Rust checks the generic body on its own: x > best needs PartialOrd, so the definition fails (E0369) even before anyone calls it. C++ would only complain on instantiation.' },
            ],
          },
        ],
        remember: [
          'unique_ptr → Box, shared_ptr → Rc/Arc, weak_ptr → Weak',
          'Moves are destructive: the source is dead',
          'Generic bounds are checked at definition',
          'C ABI, bindgen, cbindgen, cxx for mixing',
        ],
        mistake: {
          bad: r`struct List { head: *mut Node }   // C-style raw pointers
// ... unsafe everywhere to walk and free it`,
          why: 'Translating pointer-heavy C directly gives you unsafe Rust with all of C’s risks and none of Rust’s checks.',
          fix: r`// Usually just use Vec<T> or VecDeque<T>.
// For trees: enum Tree { Leaf, Node(Box<Tree>, i32, Box<Tree>) }
// For graphs: Vec<Node> with usize indices.`,
        },
        quiz: {
          q: 'After let b = a; where a is a String, what happens to a?',
          options: ['It is an empty string', 'It still holds the text; both share it', 'It can no longer be used, and no destructor runs for it', 'It is freed immediately'],
          answer: 2,
          why: 'Rust moves are destructive: ownership moves to b, the compiler forbids using a, and only b’s drop will free the buffer.',
        },
      },
    ],
  },
];
