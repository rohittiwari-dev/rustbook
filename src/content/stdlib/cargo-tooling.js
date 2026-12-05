// Cargo & tooling: features, build scripts, profiles, workspaces, publishing and semver,
// cross-compilation and CI, profiling and benchmarks, property tests / fuzzing / Miri, clippy.
const r = String.raw;
const CB = 'https://doc.rust-lang.org/cargo/';

export const partsCargo = [
  {
    part: 'Cargo & tooling',
    lessons: [
      {
        id: 'cargo-deep',
        title: 'Cargo deep dive: features, build.rs, profiles, workspaces',
        tag: 'features, cfg, build scripts, profiles, workspaces, lockfiles',
        official: CB + 'reference/features.html',
        intro: 'Cargo is more than “download and build”. Features switch optional code on and off, build scripts generate code or compile C before your crate, profiles tune optimisation, and workspaces keep many crates in one repository with one lockfile.',
        points: [
          'A feature is a named flag in `[features]`. Code inside `#[cfg(feature = "x")]` only exists when it is enabled. Features must be additive: turning one on must never break code.',
          'Optional dependencies become features automatically (`dep:serde` syntax keeps the names tidy). `default = [...]` lists features on by default; users opt out with `default-features = false`.',
          '`build.rs` runs before your crate compiles. It can compile C (`cc`), generate Rust (`OUT_DIR`), and tell Cargo things with `cargo::rustc-cfg=…` / `cargo::rerun-if-changed=…` lines.',
          'Profiles: `dev` (fast compile, debug info, overflow checks) and `release` (optimised). Tune `opt-level`, `lto`, `codegen-units`, `debug`, `panic = "abort"`, `strip`.',
          'A workspace shares one `target/` folder and one `Cargo.lock`. Put shared versions in `[workspace.dependencies]` and inherit them with `serde.workspace = true`.',
          'Commit `Cargo.lock` for applications and libraries alike (current guidance); CI then builds exactly what you tested.',
        ],
        deep: [
          {
            h: 'Features in Cargo.toml',
            lang: 'toml',
            code: r`[package]
name = "imgtool"
version = "0.3.0"
edition = "2021"
rust-version = "1.75"          # MSRV: the oldest compiler you support

[dependencies]
serde = { version = "1", features = ["derive"], optional = true }
rayon = { version = "1", optional = true }

[features]
default = ["parallel"]
parallel = ["dep:rayon"]       # cargo build --no-default-features turns this off
json = ["dep:serde"]           # cargo build --features json
full = ["parallel", "json"]

[profile.release]
lto = "thin"
codegen-units = 1
panic = "abort"
strip = "symbols"

[profile.dev.package."*"]
opt-level = 2                  # optimise dependencies even in dev builds`,
            text: ['`cargo build --features json`, `--all-features` and `--no-default-features` control them from the command line. `cargo tree -e features` shows who turned on what.'],
          },
          {
            h: 'A build script',
            lang: 'rust',
            code: r`// build.rs — runs on the build machine before the crate compiles.
use std::{env, fs, path::Path};

fn main() {
    // Re-run only when this file changes (otherwise: on every package change).
    println!("cargo::rerun-if-changed=data/words.txt");

    // Generate Rust code into OUT_DIR …
    let words = fs::read_to_string("data/words.txt").unwrap();
    let list: Vec<String> = words.lines().map(|w| format!("{:?}", w)).collect();
    let code = format!("pub const WORDS: &[&str] = &[{}];", list.join(", "));
    let out = Path::new(&env::var("OUT_DIR").unwrap()).join("words.rs");
    fs::write(out, code).unwrap();

    // … and set a cfg flag the crate can test with #[cfg(has_simd)].
    if env::var("CARGO_CFG_TARGET_ARCH").unwrap() == "x86_64" {
        println!("cargo::rustc-check-cfg=cfg(has_simd)");
        println!("cargo::rustc-cfg=has_simd");
    }
}

// src/lib.rs:
// include!(concat!(env!("OUT_DIR"), "/words.rs"));`,
            text: ['Keep build scripts small and deterministic; they slow every clean build and run with full access to the machine.'],
          },
          {
            h: 'Workspaces',
            lang: 'toml',
            code: r`# Cargo.toml at the repository root
[workspace]
members = ["crates/core", "crates/cli", "crates/server"]
resolver = "2"

[workspace.package]
edition = "2021"
license = "MIT OR Apache-2.0"

[workspace.dependencies]
serde = { version = "1", features = ["derive"] }
tokio = { version = "1", features = ["full"] }

# crates/cli/Cargo.toml
# [package]
# name = "app-cli"
# edition.workspace = true
# [dependencies]
# app-core = { path = "../core" }
# serde.workspace = true`,
            text: ['`cargo build -p app-cli` builds one member; `cargo test --workspace` tests them all.'],
          },
        ],
        examples: [
          {
            title: 'Conditional compilation with cfg',
            note: 'This is how feature-gated code looks. Here no features are enabled (we compile with plain rustc), so the "json" branch disappears entirely; debug_assertions is on in debug builds.',
            code: r`#[cfg(feature = "json")]
fn export(v: &[u32]) -> String {
    format!("{{\"values\": {:?}}}", v)
}

#[cfg(not(feature = "json"))]
fn export(v: &[u32]) -> String {
    v.iter().map(|n| n.to_string()).collect::<Vec<_>>().join(",")
}

fn main() {
    let data = [3, 1, 4];
    println!("export: {}", export(&data));
    println!("json feature on? {}", cfg!(feature = "json"));
    println!("debug assertions? {}", cfg!(debug_assertions));
    println!("unix? {}  64-bit? {}", cfg!(unix), cfg!(target_pointer_width = "64"));

    if cfg!(debug_assertions) {
        println!("(dev build: extra checks enabled)");
    }
    debug_assert!(data.len() == 3, "only checked in debug builds");
}`,
            output: r`export: 3,1,4
json feature on? false
debug assertions? true
unix? true  64-bit? true
(dev build: extra checks enabled)`,
            experiments: [
              { label: 'Delete the non-json version', find: '#[cfg(not(feature = "json"))]\nfn export(v: &[u32]) -> String {\n    v.iter().map(|n| n.to_string()).collect::<Vec<_>>().join(",")\n}', replace: '', explain: 'With the feature off, the only export function is compiled out, so main can’t find it (E0425). Every combination of features must compile; test with cargo hack --each-feature.' },
            ],
          },
        ],
        remember: [
          'Features are additive flags; #[cfg(feature = "x")] removes code when off.',
          'build.rs runs first; write generated code to OUT_DIR, declare rerun-if-changed.',
          'Release profile knobs: lto, codegen-units = 1, panic = "abort", strip.',
          'Workspaces share target/ and Cargo.lock; use [workspace.dependencies].',
        ],
        mistake: {
          bad: r`[features]
default = []
# "fast" turns OFF the safe parser — enabling it removes an API
fast = []

# src/lib.rs
# #[cfg(not(feature = "fast"))]
# pub fn parse_checked(s: &str) -> Result<u32, String> { … }`,
          why: 'Features are unified across the whole dependency graph: if any crate enables "fast", everyone gets it, and code that called parse_checked breaks. Features must only add things.',
          fix: r`[features]
default = []
fast = []   # adds parse_unchecked; never removes anything

# src/lib.rs
# pub fn parse_checked(s: &str) -> Result<u32, String> { … }
# #[cfg(feature = "fast")]
# pub fn parse_unchecked(s: &str) -> u32 { … }`,
        },
        quiz: {
          q: 'Crate A depends on log with features ["std"], crate B on log with ["serde"]. Your app uses A and B. Which features does log get?',
          options: ['Only std', 'Only serde', 'Both std and serde', 'Build error'],
          answer: 2,
          why: 'Cargo unifies features: one copy of log is built with the union of all requested features. That is why features must be additive.',
        },
      },
      {
        id: 'publishing',
        title: 'Publishing, semver & editions',
        tag: 'crates.io, cargo publish, semver rules, MSRV, editions',
        official: CB + 'reference/publishing.html',
        intro: 'Publishing a crate takes five minutes; keeping it pleasant to depend on takes discipline. Cargo assumes semantic versioning, so knowing what counts as a breaking change matters as soon as anyone else uses your code.',
        points: [
          'Version `MAJOR.MINOR.PATCH`. In Cargo, `serde = "1.0.130"` means `^1.0.130`: any `1.x.y` at least that version.',
          'Before 1.0 the leftmost non-zero number is “major”: `0.3.1` → `0.4.0` is breaking, `0.3.1` → `0.3.2` is not.',
          'Breaking: removing or renaming public items, adding a required trait method, adding a field to a public struct with public fields, raising MSRV (debated), changing a function signature.',
          'Usually non-breaking: adding functions, modules, impls of your own traits, optional fields behind `#[non_exhaustive]` types, new enum variants on `#[non_exhaustive]` enums.',
          'Steps: fill `description`, `license`, `repository`, `readme`; `cargo publish --dry-run`; `cargo publish`. Published versions are permanent; `cargo yank` only stops new lockfiles from picking one.',
          'Editions (2015, 2018, 2021, 2024) are opt-in language versions per crate; crates of different editions link together fine. `cargo fix --edition` migrates.',
        ],
        deep: [
          {
            h: 'Semver cheat sheet',
            table: {
              head: ['Change', 'Bump', 'Why'],
              rows: [
                ['Fix a bug, same API', 'PATCH', 'Nobody’s code can break'],
                ['Add a new pub fn / type / module', 'MINOR', 'Additive (rare glob-import clashes are accepted)'],
                ['Add a variant to an exhaustive pub enum', 'MAJOR', 'Users’ match statements stop compiling'],
                ['Add a variant to a #[non_exhaustive] enum', 'MINOR', 'Users were forced to have a _ arm'],
                ['Add a required method to a pub trait', 'MAJOR', 'Every implementor breaks'],
                ['Add a provided (default) method to a trait', 'MINOR', 'Could shadow a method, accepted risk'],
                ['Make a fn generic over a new parameter', 'MAJOR (often)', 'Turbofish callers and inference can break'],
                ['Bump MSRV', 'MINOR (policy)', 'Document it; many crates treat it as minor'],
              ],
            },
            text: ['`cargo semver-checks` compares your crate against the last published version and flags breaking changes automatically.'],
          },
          {
            h: 'What each edition changed',
            table: {
              head: ['Edition', 'Highlights'],
              rows: [
                ['2015', 'The original: `extern crate` everywhere, `try!` macro'],
                ['2018', 'Path clarity (`crate::`), no more `extern crate`, `async`/`await` keywords reserved, `dyn Trait` syntax, NLL'],
                ['2021', 'Disjoint closure captures, arrays `IntoIterator` by value, or-patterns in macros, `TryFrom`/`TryInto` in the prelude, panic! formatting'],
                ['2024', 'RPIT lifetime capture rules, `unsafe extern` blocks, `gen` keyword reserved, `if let` temporaries drop earlier, `Future`/`IntoFuture` in the prelude'],
              ],
            },
            text: ['Editions never split the ecosystem: a 2024 crate can depend on a 2015 crate. Only syntax and some defaults differ.'],
          },
        ],
        examples: [
          {
            title: 'A tiny semver resolver',
            note: 'How Cargo reads "^1.2.3" and "0.3": the leftmost non-zero component must match, and the version must be at least the requirement.',
            code: r`#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
struct Version(u64, u64, u64);

fn parse(s: &str) -> Option<Version> {
    let mut it = s.split('.').map(|p| p.parse::<u64>().ok());
    let v = Version(it.next()??, it.next().unwrap_or(Some(0))?, it.next().unwrap_or(Some(0))?);
    Some(v)
}

// Cargo's default "caret" requirement.
fn caret_matches(req: Version, v: Version) -> bool {
    if v < req { return false; }
    match req {
        Version(0, 0, p) => v.0 == 0 && v.1 == 0 && v.2 == p,
        Version(0, m, _) => v.0 == 0 && v.1 == m,
        Version(maj, _, _) => v.0 == maj,
    }
}

fn main() {
    let published = ["0.3.0", "0.3.9", "0.4.0", "1.0.130", "1.2.0", "1.9.9", "2.0.0"];
    for req in ["1.0.130", "0.3", "1.2", "0.0.3"] {
        let r = parse(req).unwrap();
        let ok: Vec<&str> = published.iter().copied().filter(|v| caret_matches(r, parse(v).unwrap())).collect();
        let newest = ok.last().copied().unwrap_or("none");
        println!("^{req:<8} matches {ok:?} -> picks {newest}");
    }
}`,
            output: r`^1.0.130  matches ["1.0.130", "1.2.0", "1.9.9"] -> picks 1.9.9
^0.3      matches ["0.3.0", "0.3.9"] -> picks 0.3.9
^1.2      matches ["1.2.0", "1.9.9"] -> picks 1.9.9
^0.0.3    matches [] -> picks none`,
            experiments: [
              { label: 'Compare versions without PartialOrd', find: '#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]', replace: '#[derive(Debug, Clone, Copy, PartialEq)]', explain: 'v < req needs PartialOrd (E0369). Deriving it compares tuple-struct fields left to right, exactly semver precedence for plain versions.' },
            ],
          },
          {
            title: 'non_exhaustive and deprecated: evolving an API',
            note: 'Inside one file the attribute has no effect (it only binds other crates), but this is the shape: a wildcard arm and a constructor instead of a struct literal keep downstream code compiling when you add variants or fields.',
            code: r`#[non_exhaustive]
#[derive(Debug)]
pub enum Format { Json, Csv }

#[non_exhaustive]
#[derive(Debug, Default)]
pub struct Options { pub pretty: bool, pub indent: u8 }

impl Options {
    pub fn new() -> Self { Options { pretty: false, indent: 2 } }
}

#[deprecated(since = "0.4.0", note = "use export_with instead")]
pub fn export(_f: Format) -> String { "old".into() }

pub fn export_with(f: Format, o: &Options) -> String {
    format!("{f:?} pretty={} indent={}", o.pretty, o.indent)
}

fn describe(f: &Format) -> &'static str {
    match f {
        Format::Json => "json",
        Format::Csv => "csv",
        #[allow(unreachable_patterns)]
        _ => "something newer",
    }
}

fn main() {
    let mut o = Options::new();
    o.pretty = true;
    println!("{}", export_with(Format::Json, &o));
    println!("{}", describe(&Format::Csv));
    #[allow(deprecated)]
    let old = export(Format::Csv);
    println!("{old}");
}`,
            output: r`Json pretty=true indent=2
csv
old`,
          },
        ],
        remember: [
          '"1.2.3" in Cargo.toml means ^1.2.3: any compatible 1.x ≥ 1.2.3.',
          'Pre-1.0, the minor number is the breaking one.',
          '#[non_exhaustive] lets you add variants/fields later without a major bump.',
          'Editions are per crate and interoperate; cargo fix --edition migrates.',
          'Run cargo publish --dry-run and cargo semver-checks before releasing.',
        ],
        mistake: {
          bad: r`// v1.4.0 of your library
pub trait Storage {
    fn get(&self, key: &str) -> Option<String>;
    fn put(&mut self, key: &str, value: String);
    fn delete(&mut self, key: &str);   // NEW in 1.4.0, no default body
}`,
          why: 'Adding a required method to a public trait breaks every downstream implementor, so it is a major change even though it “only adds” something.',
          fix: r`// v1.4.0 of your library
pub trait Storage {
    fn get(&self, key: &str) -> Option<String>;
    fn put(&mut self, key: &str, value: String);
    /// New in 1.4.0. Default keeps old implementors compiling.
    fn delete(&mut self, key: &str) {
        let _ = key;
    }
}`,
        },
        quiz: {
          q: 'Your Cargo.toml says rand = "0.8.3". Which version may Cargo choose?',
          options: ['0.9.0', '0.8.5', '1.0.0', '0.8.2'],
          answer: 1,
          why: 'For 0.x versions the minor number acts as major, so ^0.8.3 allows 0.8.3 ≤ v < 0.9.0. 0.8.5 is the only match.',
        },
      },
      {
        id: 'cross-ci',
        title: 'Cross-compilation & CI',
        tag: 'targets, rustup target add, cross, cargo-zigbuild, GitHub Actions',
        official: 'https://rust-lang.github.io/rustup/cross-compilation.html',
        intro: 'rustc is a cross-compiler out of the box: the same toolchain can build for Linux, Windows, macOS, ARM boards and WebAssembly. The hard part is usually the linker and C libraries, which tools like cross and cargo-zigbuild handle. A good CI pipeline then checks formatting, lints, tests and every target on every push.',
        points: [
          'A target triple names architecture-vendor-OS-ABI: `x86_64-unknown-linux-gnu`, `aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, `wasm32-unknown-unknown`, `thumbv7em-none-eabihf`.',
          '`rustup target add <triple>` downloads the standard library for that target; `cargo build --target <triple>` builds for it.',
          'Pure-Rust crates cross-compile easily. C dependencies need a cross linker and sysroot: `cross` (Docker images) or `cargo zigbuild` (Zig as the linker) solve that.',
          'Static Linux binaries: target `x86_64-unknown-linux-musl`. Smaller binaries: `opt-level = "z"`, `lto`, `strip`, `panic = "abort"`.',
          'A solid CI runs `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, docs, MSRV build, and optionally `cargo deny`/`cargo audit` for licences and advisories.',
          'Cache `~/.cargo` and `target/` (e.g. `Swatinem/rust-cache`) to keep CI fast.',
        ],
        deep: [
          {
            h: 'Cross-compiling in practice',
            lang: 'bash',
            code: r`# Windows .exe from Linux (GNU ABI) — needs mingw-w64 installed
rustup target add x86_64-pc-windows-gnu
cargo build --release --target x86_64-pc-windows-gnu

# Raspberry Pi 4 (64-bit) with a C dependency: let cross bring the toolchain
cargo install cross
cross build --release --target aarch64-unknown-linux-gnu

# Fully static Linux binary, or an older glibc, via Zig as the linker
cargo install cargo-zigbuild
cargo zigbuild --release --target x86_64-unknown-linux-musl
cargo zigbuild --release --target x86_64-unknown-linux-gnu.2.17

# WebAssembly
rustup target add wasm32-unknown-unknown
cargo build --release --target wasm32-unknown-unknown`,
            text: [],
          },
          {
            h: 'A GitHub Actions workflow',
            lang: 'yaml',
            code: r`name: ci
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with: { components: "rustfmt, clippy" }
      - uses: Swatinem/rust-cache@v2
      - run: cargo fmt --all --check
      - run: cargo clippy --all-targets --all-features -- -D warnings
      - run: cargo test --all-features
      - run: cargo doc --no-deps
  test-os:
    strategy:
      matrix: { os: [ubuntu-latest, macos-latest, windows-latest] }
    runs-on: ${'$'}{{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
      - run: cargo test
  msrv:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@1.75
      - run: cargo check`,
            text: ['Add `cargo deny check` (licences, duplicate deps, advisories) and `cargo semver-checks` for libraries. Release binaries with `cargo-dist` or a matrix build that uploads artifacts.'],
          },
        ],
        examples: [
          {
            title: 'What am I running on?',
            note: 'std::env::consts and cfg! report the target the binary was compiled for, not the machine that compiled it. That is the key idea of cross-compilation.',
            code: r`use std::env::consts;

fn exe_name(base: &str) -> String {
    format!("{base}{}", consts::EXE_SUFFIX)
}

#[cfg(target_os = "windows")]
fn config_dir() -> &'static str { "%APPDATA%" }
#[cfg(not(target_os = "windows"))]
fn config_dir() -> &'static str { "~/.config" }

fn main() {
    println!("os = {}, family = {}, arch = {}", consts::OS, consts::FAMILY, consts::ARCH);
    println!("binary name: {}", exe_name("rustsketch"));
    println!("config lives in {}", config_dir());
    println!("pointer width: {} bits", usize::BITS);
    println!("little endian? {}", cfg!(target_endian = "little"));
    println!("1u32 as bytes: {:?}", 1u32.to_ne_bytes());
    println!("portable big-endian bytes: {:?}", 1u32.to_be_bytes());
}`,
            output: r`os = linux, family = unix, arch = x86_64
binary name: rustsketch
config lives in ~/.config
pointer width: 64 bits
little endian? true
1u32 as bytes: [1, 0, 0, 0]
portable big-endian bytes: [0, 0, 0, 1]`,
          },
        ],
        remember: [
          'rustup target add <triple>, then cargo build --target <triple>.',
          'C dependencies make cross-compiling hard: use cross or cargo zigbuild.',
          'musl target for static Linux binaries.',
          'CI: fmt --check, clippy -D warnings, test on 3 OSes, MSRV, cache.',
        ],
        mistake: {
          bad: r`fn main() {
    let n: u32 = 1;
    let bytes = n.to_ne_bytes();   // "native endian"
    // ... written to a file and read on another machine
    println!("{:?}", bytes);
}`,
          why: 'Native-endian bytes depend on the target CPU. A file written on a little-endian PC and read on a big-endian device gives a different number.',
          fix: r`fn main() {
    let n: u32 = 1;
    let bytes = n.to_le_bytes();   // pick one byte order for files and networks
    let back = u32::from_le_bytes(bytes);
    println!("{:?} {}", bytes, back);
}`,
        },
        quiz: {
          q: 'What does `rustup target add aarch64-unknown-linux-gnu` install?',
          options: ['A new compiler', 'The prebuilt standard library for that target', 'A cross linker and C toolchain', 'A Docker image'],
          answer: 1,
          why: 'rustc can already generate code for the target; rustup adds the precompiled std for it. The linker and C libraries are separate, which is why tools like cross exist.',
        },
      },
      {
        id: 'perf-tools',
        title: 'Profiling & benchmarking',
        tag: 'criterion, black_box, flamegraph, perf, allocation counting',
        official: 'https://nnethercote.github.io/perf-book/',
        intro: 'Fast Rust comes from measuring, not guessing. Benchmarks tell you whether a change helped; profilers tell you where the time goes; allocation counts often explain both. This lesson shows the tools and a std-only allocation counter you can run here.',
        points: [
          'Always measure release builds (`cargo build --release`, `cargo bench`). Debug builds can be 10–100× slower.',
          '`criterion` runs a function many times, does statistics and reports changes between runs. `divan` is a lighter alternative.',
          '`std::hint::black_box(x)` stops the optimiser from deleting work whose result you don’t use.',
          'Profilers: `cargo flamegraph` (perf/dtrace under the hood), `samply` (Firefox profiler UI), `perf record`/`perf report`, Instruments on macOS, VTune.',
          'Add `debug = true` (or `"line-tables-only"`) to `[profile.release]` so profiles show function names and lines.',
          'Common wins: fewer allocations (reuse buffers, `with_capacity`), avoid `clone` in loops, `BufWriter` for output, better algorithms, then `rayon`.',
        ],
        deep: [
          {
            h: 'A criterion benchmark',
            lang: 'rust',
            code: r`// Cargo.toml
// [dev-dependencies]
// criterion = "0.5"
// [[bench]]
// name = "parse"
// harness = false

// benches/parse.rs
use criterion::{criterion_group, criterion_main, Criterion};
use std::hint::black_box;

fn parse_csv_line(s: &str) -> Vec<u32> {
    s.split(',').filter_map(|p| p.trim().parse().ok()).collect()
}

fn bench(c: &mut Criterion) {
    let line = "1, 2, 3, 4, 5, 6, 7, 8, 9, 10";
    c.bench_function("parse_csv_line", |b| b.iter(|| parse_csv_line(black_box(line))));
}

criterion_group!(benches, bench);
criterion_main!(benches);

// cargo bench            → "parse_csv_line  time: [182.31 ns 183.02 ns 183.80 ns]"
// change code, run again → "change: -12.4% (p = 0.00 < 0.05) Performance has improved."`,
            text: [],
          },
          {
            h: 'Flamegraphs and perf',
            lang: 'bash',
            code: r`# One-time setup
cargo install flamegraph        # Linux needs perf; macOS uses dtrace
cargo install samply

# Profile a release binary
cargo flamegraph --release --bin mytool -- input.txt   # writes flamegraph.svg
samply record ./target/release/mytool input.txt          # opens the Firefox profiler

# Raw perf
perf record -g ./target/release/mytool input.txt
perf report

# Count instructions and cache misses
perf stat -e instructions,cache-misses ./target/release/mytool input.txt`,
            text: ['Read a flamegraph bottom-up: width is time. Look for wide plateaus that are your code (not std), then for allocator calls (`malloc`, `realloc`) and hashing.'],
          },
        ],
        examples: [
          {
            title: 'Count allocations with a custom global allocator',
            note: 'A GlobalAlloc wrapper around the system allocator counts every allocation. Comparing two versions of the same function shows why with_capacity and reusing buffers matter. Counts are deterministic, unlike timings.',
            code: r`use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicUsize, Ordering};

struct Counting;
static ALLOCS: AtomicUsize = AtomicUsize::new(0);

unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        ALLOCS.fetch_add(1, Ordering::Relaxed);
        unsafe { System.alloc(l) }
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { unsafe { System.dealloc(p, l) } }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
        ALLOCS.fetch_add(1, Ordering::Relaxed);
        unsafe { System.realloc(p, l, n) }
    }
}

#[global_allocator]
static GLOBAL: Counting = Counting;

fn count<R>(label: &str, f: impl FnOnce() -> R) -> R {
    let before = ALLOCS.load(Ordering::Relaxed);
    let r = f();
    println!("{label:<28} {:>5} allocations", ALLOCS.load(Ordering::Relaxed) - before);
    r
}

fn main() {
    let words: Vec<String> = (0..1000).map(|i| format!("w{i}")).collect();

    count("push without capacity", || { let mut v = Vec::new(); for i in 0..1000 { v.push(i); } v.len() });
    count("Vec::with_capacity", || { let mut v = Vec::with_capacity(1000); for i in 0..1000 { v.push(i); } v.len() });
    count("format! in a loop", || words.iter().map(|w| format!("{w}!")).count());
    count("one String, reused", || {
        let mut buf = String::with_capacity(16);
        let mut n = 0;
        for w in &words { buf.clear(); buf.push_str(w); buf.push('!'); n += buf.len(); }
        n
    });
    count("clone every word", || words.iter().cloned().filter(|w| w.ends_with('7')).count());
    count("borrow every word", || words.iter().filter(|w| w.ends_with('7')).count());
}`,
            output: r`push without capacity            9 allocations
Vec::with_capacity               1 allocations
format! in a loop             1000 allocations
one String, reused               1 allocations
clone every word              1000 allocations
borrow every word                0 allocations`,
            experiments: [
              { label: 'Forget the unsafe impl', find: 'unsafe impl GlobalAlloc for Counting {', replace: 'impl GlobalAlloc for Counting {', explain: 'GlobalAlloc is an unsafe trait: implementing it is a promise the compiler can’t check (that you return valid memory). It must be written unsafe impl (E0200).' },
            ],
          },
        ],
        remember: [
          'Benchmark and profile release builds only.',
          'criterion for benchmarks, black_box to keep the work alive.',
          'flamegraph / samply / perf to find where the time goes.',
          'Allocation count is a great proxy: with_capacity, reuse buffers, borrow instead of clone.',
        ],
        mistake: {
          bad: r`use std::time::Instant;

fn main() {
    let t = Instant::now();
    let mut sum = 0u64;
    for i in 0..1_000_000u64 { sum += i * 2; }
    let _ = sum;          // result unused: the optimiser may delete the loop
    println!("took {:?}", t.elapsed() > std::time::Duration::ZERO);
}`,
          why: 'In a release build the optimiser sees the result is never used and can remove the loop entirely, so you time nothing. Benchmarks need black_box (or criterion).',
          fix: r`use std::hint::black_box;
use std::time::Instant;

fn main() {
    let t = Instant::now();
    let mut sum = 0u64;
    for i in 0..black_box(1_000_000u64) { sum += i * 2; }
    black_box(sum);
    println!("took {:?}", t.elapsed() > std::time::Duration::ZERO);
}`,
        },
        quiz: {
          q: 'Why add debug = "line-tables-only" to [profile.release] when profiling?',
          options: ['It makes the code faster', 'It turns on overflow checks', 'So the profiler can map addresses to function names and lines', 'It is required by criterion'],
          answer: 2,
          why: 'Release builds strip most debug info. Line tables let flamegraph, perf and samply show which function and line each sample came from, with no runtime cost.',
        },
      },
      {
        id: 'test-tools',
        title: 'Property tests, fuzzing, Miri & sanitizers',
        tag: 'proptest, quickcheck, cargo-fuzz, Miri, ASan/TSan, cargo-mutants',
        official: 'https://github.com/rust-lang/miri',
        intro: 'Example-based tests check the cases you thought of. Property tests and fuzzers generate the cases you didn’t; Miri and sanitizers catch undefined behaviour in unsafe code that normal tests can’t see. Together they are how serious Rust libraries stay correct.',
        points: [
          'Property test: state a rule that holds for all inputs (“decode(encode(x)) == x”), let the tool try hundreds of random inputs and shrink any failure to a minimal case. Crates: `proptest`, `quickcheck`.',
          'Fuzzing: `cargo fuzz` (libFuzzer) mutates bytes guided by code coverage to find panics and crashes in parsers and decoders. `arbitrary` turns bytes into structured inputs.',
          'Miri (`cargo +nightly miri test`) interprets your program and reports undefined behaviour: out-of-bounds, use-after-free, invalid values, data races, aliasing violations.',
          'Sanitizers (nightly): `-Zsanitizer=address` finds memory errors at native speed, `thread` finds data races, `memory` uninitialised reads, especially in FFI code.',
          '`cargo-mutants` changes your code on purpose and checks your tests notice: a measure of test quality, not just coverage.',
          'Coverage: `cargo llvm-cov` shows lines your tests never run.',
        ],
        deep: [
          {
            h: 'proptest and cargo-fuzz',
            lang: 'rust',
            code: r`// proptest — tests/roundtrip.rs
use proptest::prelude::*;

proptest! {
    #[test]
    fn roundtrip(s in "\\PC*") {                 // any printable string
        let encoded = mylib::encode(&s);
        prop_assert_eq!(mylib::decode(&encoded).unwrap(), s);
    }

    #[test]
    fn sort_is_ordered(mut v in prop::collection::vec(any::<i32>(), 0..100)) {
        mylib::my_sort(&mut v);
        prop_assert!(v.windows(2).all(|w| w[0] <= w[1]));
    }
}

// cargo-fuzz — fuzz/fuzz_targets/parse.rs  (cargo fuzz init; cargo +nightly fuzz run parse)
#![no_main]
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    if let Ok(s) = std::str::from_utf8(data) {
        let _ = mylib::parse_config(s);           // must never panic
    }
});`,
            text: [],
          },
          {
            h: 'Running Miri and sanitizers',
            lang: 'bash',
            code: r`rustup +nightly component add miri
cargo +nightly miri test                 # runs your tests under the interpreter
MIRIFLAGS="-Zmiri-tree-borrows" cargo +nightly miri test   # newer aliasing model

# AddressSanitizer on Linux
RUSTFLAGS="-Zsanitizer=address" cargo +nightly test --target x86_64-unknown-linux-gnu
# ThreadSanitizer
RUSTFLAGS="-Zsanitizer=thread" cargo +nightly test -Zbuild-std --target x86_64-unknown-linux-gnu

cargo install cargo-mutants && cargo mutants      # are the tests strong enough?
cargo install cargo-llvm-cov && cargo llvm-cov    # line coverage`,
            text: ['Miri is slow (an interpreter), so run it on unit tests, not on big integration suites. It can’t call most foreign functions.'],
          },
        ],
        examples: [
          {
            title: 'A property test by hand, with shrinking',
            note: 'A tiny deterministic random generator feeds 500 inputs to two properties. The buggy run-length encoder breaks on runs longer than 9; the test finds a failure and then shrinks it to the smallest failing input, the way proptest does.',
            code: r`struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 { self.0 ^= self.0 << 13; self.0 ^= self.0 >> 7; self.0 ^= self.0 << 17; self.0 }
    fn below(&mut self, n: u64) -> u64 { self.next() % n }
}

// Run-length encoding: "aaab" -> "3a1b". Bug: counts are written as one digit.
fn encode(s: &str) -> String {
    let mut out = String::new();
    let chars: Vec<char> = s.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let mut j = i;
        while j < chars.len() && chars[j] == chars[i] { j += 1; }
        let n = (j - i) % 10;            // BUG: 12 becomes 2
        out.push(char::from_digit(n as u32, 10).unwrap());
        out.push(chars[i]);
        i = j;
    }
    out
}

fn decode(s: &str) -> String {
    let c: Vec<char> = s.chars().collect();
    c.chunks(2).map(|p| p[1].to_string().repeat(p[0].to_digit(10).unwrap() as usize)).collect()
}

fn roundtrips(s: &str) -> bool { decode(&encode(s)) == s }

fn shrink(mut s: String) -> String {
    loop {
        let shorter = (0..s.len()).map(|i| { let mut t = s.clone(); t.remove(i); t }).find(|t| !roundtrips(t));
        match shorter { Some(t) => s = t, None => return s }
    }
}

fn main() {
    let mut rng = Rng(0x2545F4914F6CDD1D);
    let mut failure = None;
    for case in 0..500 {
        let len = rng.below(30) as usize;
        let s: String = (0..len).map(|_| ['a', 'b'][(rng.below(10) / 9) as usize]).collect();
        if !roundtrips(&s) { failure = Some((case, s)); break; }
    }
    match failure {
        None => println!("500 cases passed"),
        Some((case, s)) => {
            println!("case {case} failed for {s:?} ({} chars)", s.len());
            let min = shrink(s);
            println!("shrunk to {min:?} ({} chars) -> encoded {:?}", min.len(), encode(&min));
        }
    }
    println!("sorted property: {}", (0..200).all(|_| {
        let mut v: Vec<u64> = (0..rng.below(20)).map(|_| rng.below(100)).collect();
        v.sort();
        v.windows(2).all(|w| w[0] <= w[1])
    }));
}`,
            output: r`case 0 failed for "aaaaaaaaaaaaaaaaaaaaa" (21 chars)
shrunk to "aaaaaaaaaa" (10 chars) -> encoded "0a"
sorted property: true`,
            experiments: [
              { label: 'Fix the bug: use the full count', find: 'let n = (j - i) % 10;            // BUG: 12 becomes 2', replace: 'let n = (j - i).min(9);         // still wrong: now 12 becomes 9', explain: 'Clamping is still lossy, so the property test still fails, just differently. The real fix is to write the full number (and make decode read several digits) or to split long runs into chunks of at most 9.' },
            ],
          },
        ],
        remember: [
          'Property tests state rules for all inputs and shrink failures: proptest, quickcheck.',
          'cargo fuzz finds panics in parsers by coverage-guided mutation.',
          'cargo +nightly miri test catches UB in unsafe code; sanitizers do it at native speed.',
          'cargo-mutants measures whether your tests notice real changes.',
        ],
        mistake: {
          bad: r`fn first_byte(v: &Vec<u8>) -> u8 {
    unsafe { *v.as_ptr() }      // "the tests pass"
}

fn main() {
    let v: Vec<u8> = Vec::new();
    println!("{}", first_byte(&v));
}`,
          why: 'Reading through the pointer of an empty Vec is undefined behaviour. It may print garbage, crash, or “work” in tests forever. Miri reports it immediately; safe code (v.first()) can’t have the bug.',
          fix: r`fn first_byte(v: &[u8]) -> Option<u8> {
    v.first().copied()
}

fn main() {
    let v: Vec<u8> = Vec::new();
    println!("{:?}", first_byte(&v));
}`,
        },
        quiz: {
          q: 'What does Miri detect that normal tests don’t?',
          options: ['Slow code', 'Undefined behaviour such as use-after-free or invalid aliasing, even when the output looks right', 'Compile errors', 'Missing documentation'],
          answer: 1,
          why: 'UB often produces correct-looking output by luck. Miri executes the program on an abstract machine that tracks every allocation and pointer, so it reports the UB itself.',
        },
      },
      {
        id: 'clippy-lints',
        title: 'Clippy lints that matter',
        tag: 'clippy groups, the lints worth knowing, configuring, #[expect]',
        official: 'https://rust-lang.github.io/rust-clippy/master/index.html',
        intro: 'Clippy has over 750 lints. You don’t need to memorise them; you need to know the groups, a few dozen lints that catch real bugs or teach idioms, and how to configure them for a project.',
        points: [
          'Groups: `correctness` (deny by default, real bugs), `suspicious`, `style`, `complexity`, `perf` (warn), plus opt-in `pedantic`, `nursery`, `restriction`, `cargo`.',
          'Run `cargo clippy --all-targets --all-features -- -D warnings` in CI; `cargo clippy --fix` applies many suggestions automatically.',
          'Configure per crate in `Cargo.toml` `[lints.clippy]`, or with `#![warn(clippy::pedantic)]` at the top of lib.rs.',
          'Prefer `#[expect(clippy::lint, reason = "…")]` over `#[allow]`: it warns when the lint no longer fires, so stale allows don’t pile up.',
          'Restriction lints worth considering in libraries: `unwrap_used`, `expect_used`, `indexing_slicing`, `print_stdout`, `dbg_macro`.',
        ],
        deep: [
          {
            h: 'Twenty lints worth knowing',
            table: {
              head: ['Lint', 'Catches', 'Better'],
              rows: [
                ['`needless_range_loop`', '`for i in 0..v.len() { v[i] }`', '`for x in &v`'],
                ['`redundant_clone`', '`.clone()` of a value never used again', 'Move it'],
                ['`ptr_arg`', '`fn f(v: &Vec<T>)`, `&String`', '`&[T]`, `&str`'],
                ['`len_zero`', '`v.len() == 0`', '`v.is_empty()`'],
                ['`manual_map` / `manual_unwrap_or`', 'match that rebuilds Option', '`.map()`, `.unwrap_or()`'],
                ['`single_match`', '`match` with one arm and `_ => {}`', '`if let`'],
                ['`needless_return`', '`return x;` at the end', '`x`'],
                ['`collapsible_if` / `collapsible_else_if`', 'nested ifs', '`&&` / `else if`'],
                ['`map_unwrap_or`', '`.map(f).unwrap_or(d)`', '`.map_or(d, f)`'],
                ['`iter_nth_zero`', '`.nth(0)`', '`.next()`'],
                ['`unnecessary_to_owned`', '`.to_string()` just to borrow', 'Borrow directly'],
                ['`large_enum_variant`', 'one huge variant bloats all', '`Box` the big one'],
                ['`mutex_atomic`', '`Mutex<bool>`', '`AtomicBool`'],
                ['`await_holding_lock`', 'std Mutex guard held across `.await`', 'Drop it first, or tokio Mutex'],
                ['`float_cmp`', '`a == b` on floats', 'Compare with a tolerance'],
                ['`cast_possible_truncation` (pedantic)', '`x as u8`', '`u8::try_from(x)`'],
                ['`unwrap_used` (restriction)', '`.unwrap()`', '`?` or `expect` with context'],
                ['`missing_errors_doc` (pedantic)', 'pub fn returning Result w/o “# Errors”', 'Document errors'],
                ['`must_use_candidate` (pedantic)', 'pure fn without `#[must_use]`', 'Add it'],
                ['`dbg_macro` (restriction)', 'leftover `dbg!`', 'Remove before commit'],
              ],
            },
            text: [],
          },
          {
            h: 'Configuring lints for a project',
            lang: 'toml',
            code: r`# Cargo.toml
[lints.rust]
unsafe_code = "forbid"
missing_docs = "warn"

[lints.clippy]
pedantic = { level = "warn", priority = -1 }
module_name_repetitions = "allow"
unwrap_used = "deny"

# clippy.toml (thresholds)
# too-many-arguments-threshold = 8
# msrv = "1.75"`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'Before and after Clippy',
            note: 'Both functions give the same answers. The first is what Clippy flags (needless_range_loop, ptr_arg, len_zero, needless_return, manual_map); the second is the idiomatic rewrite.',
            code: r`// What clippy would flag:
#[allow(clippy::ptr_arg, clippy::needless_range_loop, clippy::len_zero, clippy::needless_return, clippy::manual_map)]
fn longest_before(words: &Vec<String>) -> Option<usize> {
    if words.len() == 0 {
        return None;
    }
    let mut best = 0;
    for i in 0..words.len() {
        if words[i].len() > best {
            best = words[i].len();
        }
    }
    let first = words.get(0);
    let _shout = match first { Some(w) => Some(w.to_uppercase()), None => None };
    return Some(best);
}

// Idiomatic:
fn longest_after(words: &[String]) -> Option<usize> {
    let _shout = words.first().map(|w| w.to_uppercase());
    words.iter().map(String::len).max()
}

fn main() {
    let words: Vec<String> = ["crab", "ferris", "rust"].iter().map(|s| s.to_string()).collect();
    println!("{:?} {:?}", longest_before(&words), longest_after(&words));
    println!("{:?} {:?}", longest_before(&vec![]), longest_after(&[]));
}`,
            output: r`Some(6) Some(6)
None None`,
          },
        ],
        remember: [
          'cargo clippy --all-targets -- -D warnings in CI; cargo clippy --fix locally.',
          'correctness lints are real bugs; style/complexity teach idioms.',
          'Configure in [lints.clippy]; use #[expect(…, reason = "…")] over #[allow].',
          'Take &[T] / &str, not &Vec<T> / &String (ptr_arg).',
        ],
        mistake: {
          bad: r`fn main() {
    let v = vec![1, 2, 3];
    let mut total = 0;
    for i in 0..v.len() {
        total += v[i];
    }
    println!("{total}");
}`,
          why: 'It works, but Clippy flags needless_range_loop: index loops add bounds checks and off-by-one risk for no benefit.',
          fix: r`fn main() {
    let v = vec![1, 2, 3];
    let total: i32 = v.iter().sum();
    println!("{total}");
}`,
        },
        quiz: {
          q: 'Why is #[expect(clippy::x)] better than #[allow(clippy::x)]?',
          options: ['It is faster', 'It warns you when the lint stops firing, so outdated suppressions get cleaned up', 'It turns the lint into an error', 'It only applies in tests'],
          answer: 1,
          why: 'expect (stable since 1.81) suppresses the lint like allow, but reports unfulfilled_lint_expectations if the code no longer triggers it.',
        },
      },
    ],
  },
];
