// Platforms & ecosystem (no_std/embedded, mobile, databases, reading real crates, open source)
// and Career & reference (interview questions, the Rust bookshelf mapped to these lessons).
const r = String.raw;

export const partsPlatforms = [
  {
    part: 'Platforms & ecosystem',
    lessons: [
      {
        id: 'embedded-nostd',
        title: 'no_std & embedded: HAL, PACs and embassy',
        tag: '#![no_std], core/alloc, embedded-hal, PACs, RTIC, embassy, probe-rs',
        official: 'https://docs.rust-embedded.org/book/',
        intro: 'Rust runs on microcontrollers with a few kilobytes of RAM. You give up std (no OS, often no heap) and keep core: the whole language, Option/Result, iterators, slices and formatting. Hardware is reached through layered crates, and embassy brings async/await to bare metal.',
        points: [
          '`#![no_std]` links only `core` (and optionally `alloc` if you provide an allocator). No files, threads or `println!`.',
          'Layers: PAC (generated register access from the vendor SVD) → HAL (safe drivers implementing `embedded-hal` traits) → BSP (board pin names) → your app.',
          '`embedded-hal` traits (`OutputPin`, `SpiBus`, `I2c`, `DelayNs`) let one sensor driver crate work on every chip.',
          'Concurrency: interrupts with `critical_section`, RTIC (compile-time scheduled tasks) or embassy (async executor + timers + HALs).',
          'Tooling: `probe-rs` / `cargo embed` flash and debug, `defmt` for tiny logging, `heapless` for fixed-capacity Vec/String/queues.',
          'Ownership models hardware well: a pin or peripheral is a value you can own, move into a driver and never alias.',
        ],
        deep: [
          {
            h: 'A blinky with embassy (read-only)',
            lang: 'rust',
            code: r`#![no_std]
#![no_main]

use embassy_executor::Spawner;
use embassy_rp::gpio::{Level, Output};
use embassy_time::Timer;
use {defmt_rtt as _, panic_probe as _};

#[embassy_executor::task]
async fn heartbeat(mut led: Output<'static>) {
    loop {
        led.toggle();
        Timer::after_millis(500).await;   // the CPU sleeps here
    }
}

#[embassy_executor::main]
async fn main(spawner: Spawner) {
    let p = embassy_rp::init(Default::default());   // owns every peripheral, once
    let led = Output::new(p.PIN_25, Level::Low);       // PIN_25 is moved: nobody else can use it
    spawner.spawn(heartbeat(led)).unwrap();
    defmt::info!("started");
}

// Cargo: embassy-executor, embassy-rp, embassy-time, defmt, defmt-rtt, panic-probe
// Run:   cargo run --release   (runner = "probe-rs run --chip RP2040" in .cargo/config.toml)`,
            text: [],
          },
          {
            h: 'A driver generic over embedded-hal (read-only)',
            lang: 'rust',
            code: r`use embedded_hal::digital::OutputPin;
use embedded_hal::delay::DelayNs;

pub struct Buzzer<P, D> { pin: P, delay: D }

impl<P: OutputPin, D: DelayNs> Buzzer<P, D> {
    pub fn new(pin: P, delay: D) -> Self { Buzzer { pin, delay } }
    pub fn beep(&mut self, ms: u32) -> Result<(), P::Error> {
        self.pin.set_high()?;
        self.delay.delay_ms(ms);
        self.pin.set_low()
    }
}
// Works with the STM32, nRF, RP2040, ESP32 HALs — and with a mock pin in tests.`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'no_std-style code: fixed buffers and registers',
            note: 'This core logic uses no heap and nothing from std beyond printing in main, so it would compile for a microcontroller. A fixed-capacity ring buffer, a register modelled with bit masks, and a ticked state machine.',
            code: r`// Everything except main() would work under #![no_std].
struct Ring<const N: usize> { buf: [u8; N], head: usize, len: usize }
impl<const N: usize> Ring<N> {
    const fn new() -> Self { Ring { buf: [0; N], head: 0, len: 0 } }
    fn push(&mut self, b: u8) -> Result<(), u8> {
        if self.len == N { return Err(b); }
        self.buf[(self.head + self.len) % N] = b;
        self.len += 1;
        Ok(())
    }
    fn pop(&mut self) -> Option<u8> {
        if self.len == 0 { return None; }
        let b = self.buf[self.head];
        self.head = (self.head + 1) % N;
        self.len -= 1;
        Some(b)
    }
}

// A memory-mapped control register, modelled as a u32.
#[derive(Clone, Copy)]
struct Ctrl(u32);
impl Ctrl {
    const ENABLE: u32 = 1 << 0;
    const IRQ: u32 = 1 << 1;
    const BAUD_SHIFT: u32 = 4;
    const BAUD_MASK: u32 = 0b111 << 4;
    fn with(self, bit: u32, on: bool) -> Self { Ctrl(if on { self.0 | bit } else { self.0 & !bit }) }
    fn baud(self, code: u32) -> Self { Ctrl((self.0 & !Self::BAUD_MASK) | ((code << Self::BAUD_SHIFT) & Self::BAUD_MASK)) }
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Led { Off, On(u8) }   // u8 = ticks left
fn tick(s: Led, button: bool) -> Led {
    match (s, button) {
        (_, true) => Led::On(3),
        (Led::On(0), false) => Led::Off,
        (Led::On(n), false) => Led::On(n - 1),
        (Led::Off, false) => Led::Off,
    }
}

static mut _UNUSED: u8 = 0;

fn main() {
    let mut uart_rx: Ring<4> = Ring::new();
    for b in b"hello" {
        if let Err(dropped) = uart_rx.push(*b) { println!("buffer full, dropped {:?}", *b as char); let _ = dropped; }
    }
    let mut got = [0u8; 4];
    let mut n = 0;
    while let Some(b) = uart_rx.pop() { got[n] = b; n += 1; }
    println!("received {:?}", core::str::from_utf8(&got[..n]).unwrap());

    let reg = Ctrl(0).with(Ctrl::ENABLE, true).with(Ctrl::IRQ, true).baud(5).with(Ctrl::IRQ, false);
    println!("ctrl = {:#010b}", reg.0);

    let presses = [true, false, false, false, false, false];
    let mut s = Led::Off;
    let trace: Vec<Led> = presses.iter().map(|&p| { s = tick(s, p); s }).collect();
    println!("{trace:?}");
    println!("size of Ring<64> = {} bytes, no heap", core::mem::size_of::<Ring<64>>());
}`,
            output: r`buffer full, dropped 'o'
received "hell"
ctrl = 0b01010001
[On(3), On(2), On(1), On(0), Off, Off]
size of Ring<64> = 80 bytes, no heap`,
            experiments: [
              { label: 'Forget a state in the match', find: '        (Led::Off, false) => Led::Off,\n', replace: '', explain: 'match must be exhaustive (E0004): the state (Off, no press) isn’t handled. In firmware, exhaustive state machines are a big safety win.' },
            ],
          },
        ],
        remember: [
          '#![no_std] = core only (+ alloc if you bring an allocator).',
          'PAC → HAL → BSP; drivers are generic over embedded-hal traits.',
          'embassy = async on bare metal; RTIC = compile-time scheduled interrupts.',
          'probe-rs to flash/debug, defmt to log, heapless for fixed-size collections.',
        ],
        mistake: {
          bad: r`fn main() {
    let mut buf = [0u8; 4];
    let data = [1u8, 2, 3, 4, 5];
    buf.copy_from_slice(&data);
    println!("{:?}", buf);
}`,
          why: 'copy_from_slice panics when the lengths differ. On a microcontroller a panic usually means a reset, so check lengths (or copy a sub-slice) explicitly.',
          fix: r`fn main() {
    let mut buf = [0u8; 4];
    let data = [1u8, 2, 3, 4, 5];
    let n = buf.len().min(data.len());
    buf[..n].copy_from_slice(&data[..n]);
    println!("{:?}", buf);
}`,
        },
        quiz: {
          q: 'What does a HAL crate typically implement so that sensor drivers work across chips?',
          options: ['std::io traits', 'embedded-hal traits such as OutputPin and I2c', 'tokio traits', 'The PAC'],
          answer: 1,
          why: 'embedded-hal defines the common interfaces. HALs implement them for their chip, and driver crates are generic over them.',
        },
      },
      {
        id: 'mobile-rust',
        title: 'Rust on Android & iOS',
        tag: 'uniffi, cargo-ndk, cdylib/staticlib, JNI, Swift/Kotlin bindings',
        official: 'https://mozilla.github.io/uniffi-rs/',
        intro: 'Rust rarely builds whole mobile apps; it shines as a shared core (sync, crypto, parsing, business rules) used from Kotlin and Swift. UniFFI generates the bindings, cargo-ndk builds the Android libraries, and the same crate compiles to an XCFramework for iOS.',
        points: [
          'Architecture: UI in Kotlin/Swift, logic in one Rust crate. Bugs are fixed once, and behaviour is identical on both platforms.',
          'UniFFI: annotate Rust (`#[uniffi::export]`, `#[derive(uniffi::Record)]`) and it generates idiomatic Kotlin and Swift with automatic type conversion, errors as exceptions, and async support.',
          'Android: `cargo ndk -t arm64-v8a -t x86_64 -o app/src/main/jniLibs build --release` builds `.so` files for each ABI. The raw alternative is the `jni` crate.',
          'iOS: build `staticlib` for `aarch64-apple-ios` and `aarch64-apple-ios-sim`, combine with `xcodebuild -create-xcframework`, or use `cargo-swift`.',
          'Keep the FFI surface small and coarse-grained (few calls, simple data); every crossing has a cost and an ABI to get right.',
          'Alternatives: Tauri 2 and Dioxus (whole apps in Rust/webviews), crux (shared core architecture), Flutter + flutter_rust_bridge.',
        ],
        deep: [
          {
            h: 'A UniFFI core (read-only)',
            lang: 'rust',
            code: r`// Cargo.toml: [lib] crate-type = ["cdylib", "staticlib"]
//             [dependencies] uniffi = "0.28"
uniffi::setup_scaffolding!();

#[derive(uniffi::Record)]
pub struct Note { pub id: u64, pub title: String, pub done: bool }

#[derive(Debug, thiserror::Error, uniffi::Error)]
pub enum NoteError { #[error("title is empty")] EmptyTitle }

#[derive(uniffi::Object)]
pub struct NoteStore { notes: std::sync::Mutex<Vec<Note>> }

#[uniffi::export]
impl NoteStore {
    #[uniffi::constructor]
    pub fn new() -> Self { NoteStore { notes: Default::default() } }

    pub fn add(&self, title: String) -> Result<u64, NoteError> {
        if title.trim().is_empty() { return Err(NoteError::EmptyTitle); }
        let mut n = self.notes.lock().unwrap();
        let id = n.len() as u64 + 1;
        n.push(Note { id, title, done: false });
        Ok(id)
    }
    pub fn open_count(&self) -> u32 { self.notes.lock().unwrap().iter().filter(|n| !n.done).count() as u32 }
}

// Kotlin:  val store = NoteStore(); store.add("Buy milk")      // throws NoteException.EmptyTitle
// Swift:   let store = NoteStore(); try store.add(title: "Buy milk")`,
            text: [],
          },
          {
            h: 'Building for both platforms',
            lang: 'bash',
            code: r`# Android
cargo install cargo-ndk
rustup target add aarch64-linux-android x86_64-linux-android
cargo ndk -t arm64-v8a -t x86_64 -o android/app/src/main/jniLibs build --release
cargo run --bin uniffi-bindgen generate --library target/release/libnotes.so --language kotlin --out-dir android/app/src/main/java

# iOS
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
cargo build --release --target aarch64-apple-ios
cargo build --release --target aarch64-apple-ios-sim
cargo run --bin uniffi-bindgen generate --library target/aarch64-apple-ios/release/libnotes.a --language swift --out-dir ios/Generated
xcodebuild -create-xcframework \
  -library target/aarch64-apple-ios/release/libnotes.a -headers ios/Generated \
  -library target/aarch64-apple-ios-sim/release/libnotes.a -headers ios/Generated \
  -output Notes.xcframework`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'An FFI-friendly core',
            note: 'The shape of a good shared core: plain data in and out, errors as values, no references escaping the boundary, and one coarse call per user action. The extern "C" function is what a JNI or Swift wrapper would call.',
            code: r`use std::ffi::{c_char, CStr, CString};

#[derive(Debug, Clone, PartialEq)]
pub struct Quote { pub subtotal_cents: u64, pub tax_cents: u64, pub total_cents: u64 }

#[derive(Debug, PartialEq)]
pub enum QuoteError { Empty, BadLine(usize) }

/// Pure core: "qty x price" lines in, a Quote out.
pub fn quote(cart: &str, tax_permille: u64) -> Result<Quote, QuoteError> {
    let mut subtotal = 0u64;
    let mut lines = 0;
    for (i, line) in cart.lines().filter(|l| !l.trim().is_empty()).enumerate() {
        let (q, p) = line.split_once('x').ok_or(QuoteError::BadLine(i + 1))?;
        let q: u64 = q.trim().parse().map_err(|_| QuoteError::BadLine(i + 1))?;
        let p: u64 = p.trim().parse().map_err(|_| QuoteError::BadLine(i + 1))?;
        subtotal += q * p;
        lines += 1;
    }
    if lines == 0 { return Err(QuoteError::Empty); }
    let tax = subtotal * tax_permille / 1000;
    Ok(Quote { subtotal_cents: subtotal, tax_cents: tax, total_cents: subtotal + tax })
}

/// C ABI wrapper: returns a newly allocated C string the caller must free with quote_free.
#[no_mangle]
pub extern "C" fn quote_json(cart: *const c_char, tax_permille: u64) -> *mut c_char {
    let cart = if cart.is_null() { "" } else { unsafe { CStr::from_ptr(cart) }.to_str().unwrap_or("") };
    let json = match quote(cart, tax_permille) {
        Ok(q) => format!(r#"{{"ok":true,"total":{}}}"#, q.total_cents),
        Err(e) => format!(r#"{{"ok":false,"error":"{:?}"}}"#, e),
    };
    CString::new(json).unwrap().into_raw()
}
#[no_mangle]
pub extern "C" fn quote_free(s: *mut c_char) {
    if !s.is_null() { unsafe { drop(CString::from_raw(s)); } }
}

fn main() {
    println!("{:?}", quote("2 x 350\n1 x 1299\n", 80));
    println!("{:?}", quote("   \n", 80));
    println!("{:?}", quote("2 x 350\nthree x 10", 80));

    // Simulate a call from Kotlin/Swift through the C ABI.
    let input = CString::new("3 x 100").unwrap();
    let out = quote_json(input.as_ptr(), 200);
    println!("{}", unsafe { CStr::from_ptr(out) }.to_str().unwrap());
    quote_free(out);
}`,
            output: r`Ok(Quote { subtotal_cents: 1999, tax_cents: 159, total_cents: 2158 })
Err(Empty)
Err(BadLine(2))
{"ok":true,"total":360}`,
            experiments: [
              { label: 'Return a Rust &str across the C ABI', find: 'pub extern "C" fn quote_json(cart: *const c_char, tax_permille: u64) -> *mut c_char {', replace: 'pub extern "C" fn quote_name() -> &\'static str { "quote" }\n#[no_mangle]\npub extern "C" fn quote_json(cart: *const c_char, tax_permille: u64) -> *mut c_char {', explain: 'It compiles, with a warning that &str is not FFI-safe (it is a fat pointer with no C equivalent). Across FFI use *const c_char plus a length, or a CString.' },
            ],
          },
        ],
        remember: [
          'Rust as a shared core; UI stays native in Kotlin/Swift.',
          'UniFFI generates Kotlin and Swift bindings from annotations.',
          'cargo-ndk for Android .so files; XCFramework of staticlibs for iOS.',
          'Keep the boundary coarse and plain: simple data, errors as values.',
        ],
        mistake: {
          bad: r`use std::ffi::CString;

fn make() -> *const i8 {
    let s = CString::new("hello").unwrap();
    s.as_ptr()            // s is dropped at the end of the function
}

fn main() {
    let p = make();
    println!("{}", p.is_null());
    let n: i32 = p;
}`,
          why: 'Returning as_ptr() of a local CString hands out a dangling pointer (it compiles, which makes it nasty; use into_raw). And a raw pointer isn’t an i32 (E0308).',
          fix: r`use std::ffi::{CStr, CString};

fn make() -> *mut std::ffi::c_char {
    CString::new("hello").unwrap().into_raw()   // caller now owns it
}

fn main() {
    let p = make();
    println!("{}", unsafe { CStr::from_ptr(p) }.to_str().unwrap());
    unsafe { drop(CString::from_raw(p)); }      // give it back to Rust to free
}`,
        },
        quiz: {
          q: 'What does UniFFI generate?',
          options: ['A Rust GUI', 'Kotlin and Swift (and Python) bindings for your Rust crate', 'An Android emulator', 'C headers only'],
          answer: 1,
          why: 'UniFFI reads your annotated Rust API and generates idiomatic foreign-language bindings, handling type conversion, errors and object lifetimes.',
        },
      },
      {
        id: 'databases',
        title: 'Databases: sqlx, diesel & SeaORM',
        tag: 'compile-time checked SQL, connection pools, migrations, transactions, repositories',
        official: 'https://github.com/launchbadge/sqlx',
        intro: 'Rust has three popular ways to talk to SQL databases: sqlx (write SQL, checked against a real database at compile time), diesel (a typed query builder, synchronous by default) and SeaORM (an async ORM on top of sqlx). All support Postgres, MySQL and SQLite.',
        points: [
          '`sqlx::query_as!` checks your SQL and the result columns against the database at build time (or against cached `.sqlx` metadata with `SQLX_OFFLINE=true`).',
          'Use a pool (`PgPool`) shared through `Arc`/axum state; it hands out connections and returns them on drop.',
          'Migrations: `sqlx migrate add`, `sqlx migrate run`, or `sqlx::migrate!()` at startup; diesel has `diesel migration`.',
          'Transactions are RAII: `let mut tx = pool.begin().await?; … tx.commit().await?;` If you return early, the dropped transaction rolls back.',
          'Always bind parameters (`$1`, `?`), never format values into SQL strings.',
          'Hide the database behind a trait (repository) so business logic can be tested with an in-memory fake.',
        ],
        deep: [
          {
            h: 'sqlx with Postgres (read-only)',
            lang: 'rust',
            code: r`use sqlx::postgres::PgPoolOptions;

#[derive(Debug, sqlx::FromRow)]
struct User { id: i64, email: String, active: bool }

#[tokio::main]
async fn main() -> Result<(), sqlx::Error> {
    let pool = PgPoolOptions::new().max_connections(5)
        .connect(&std::env::var("DATABASE_URL").unwrap()).await?;
    sqlx::migrate!("./migrations").run(&pool).await?;

    // Checked at compile time: column names and types must match the table.
    let user = sqlx::query_as!(User,
        "INSERT INTO users (email, active) VALUES ($1, true) RETURNING id, email, active",
        "ana@example.com")
        .fetch_one(&pool).await?;

    let mut tx = pool.begin().await?;
    sqlx::query!("UPDATE users SET active = false WHERE id = $1", user.id).execute(&mut *tx).await?;
    sqlx::query!("INSERT INTO audit (user_id, action) VALUES ($1, 'deactivate')", user.id).execute(&mut *tx).await?;
    tx.commit().await?;              // dropped without commit → rollback

    let actives: Vec<User> = sqlx::query_as!(User, "SELECT id, email, active FROM users WHERE active")
        .fetch_all(&pool).await?;
    println!("{} active users", actives.len());
    Ok(())
}`,
            text: [],
          },
          {
            h: 'diesel in one glance (read-only)',
            lang: 'rust',
            code: r`// schema.rs is generated by "diesel print-schema"
use diesel::prelude::*;
use crate::schema::users::dsl::*;

let active_users: Vec<User> = users
    .filter(active.eq(true))
    .order(email.asc())
    .limit(10)
    .load(&mut conn)?;                 // a typo in a column name is a compile error

diesel::update(users.find(7)).set(active.eq(false)).execute(&mut conn)?;`,
            text: ['Choose sqlx if you like writing SQL, diesel for a strongly typed query DSL with sync code (diesel-async exists), SeaORM for ActiveRecord-style async entities.'],
          },
        ],
        examples: [
          {
            title: 'A repository trait with an in-memory implementation',
            note: 'Business logic depends on a trait, not on a database. In production the trait would be implemented with sqlx; in tests (and here) with a HashMap. A “transaction” is a guard that rolls back unless committed.',
            code: r`use std::collections::BTreeMap;

#[derive(Debug, Clone, PartialEq)]
struct Account { id: u32, owner: String, balance: i64 }

#[derive(Debug, PartialEq)]
enum DbError { NotFound(u32), Insufficient { id: u32, balance: i64 } }

trait AccountRepo {
    fn get(&self, id: u32) -> Result<Account, DbError>;
    fn save(&mut self, a: Account);
}

#[derive(Default, Clone)]
struct MemRepo { rows: BTreeMap<u32, Account> }
impl AccountRepo for MemRepo {
    fn get(&self, id: u32) -> Result<Account, DbError> { self.rows.get(&id).cloned().ok_or(DbError::NotFound(id)) }
    fn save(&mut self, a: Account) { self.rows.insert(a.id, a); }
}

// A transaction: works on a copy, writes back only on commit (RAII rollback).
struct Tx<'a> { repo: &'a mut MemRepo, work: MemRepo, committed: bool }
impl<'a> Tx<'a> {
    fn begin(repo: &'a mut MemRepo) -> Self { let work = repo.clone(); Tx { repo, work, committed: false } }
    fn commit(mut self) { *self.repo = std::mem::take(&mut self.work); self.committed = true; }
}
impl Drop for Tx<'_> {
    fn drop(&mut self) { if !self.committed { println!("  (rolled back)"); } }
}

fn transfer(repo: &mut MemRepo, from: u32, to: u32, amount: i64) -> Result<(), DbError> {
    let tx = Tx::begin(repo);
    let mut work = tx.work.clone();
    let mut a = work.get(from)?;
    let mut b = work.get(to)?;
    a.balance -= amount;
    b.balance += amount;
    work.save(a.clone());
    work.save(b);
    if a.balance < 0 { return Err(DbError::Insufficient { id: from, balance: a.balance }); }
    let mut tx = tx;
    tx.work = work;
    tx.commit();
    Ok(())
}

fn main() {
    let mut repo = MemRepo::default();
    repo.save(Account { id: 1, owner: "ana".into(), balance: 100 });
    repo.save(Account { id: 2, owner: "bo".into(), balance: 20 });

    println!("{:?}", transfer(&mut repo, 1, 2, 30));
    println!("{:?}", transfer(&mut repo, 2, 1, 500));
    println!("{:?}", transfer(&mut repo, 1, 9, 5));
    for a in repo.rows.values() { println!("{} {:>4}", a.owner, a.balance); }
}`,
            output: r`Ok(())
  (rolled back)
Err(Insufficient { id: 2, balance: -450 })
  (rolled back)
Err(NotFound(9))
ana   70
bo   50`,
            experiments: [
              { label: 'Use the repo while a transaction borrows it', find: '    let tx = Tx::begin(repo);\n    let mut work = tx.work.clone();', replace: '    let tx = Tx::begin(repo);\n    repo.save(Account { id: 3, owner: "eve".into(), balance: 0 });\n    let mut work = tx.work.clone();', explain: 'The transaction holds &mut repo until it is committed or dropped, so nothing else can write behind its back (E0499). Real sqlx transactions use the same trick.' },
            ],
          },
        ],
        remember: [
          'sqlx: raw SQL checked at compile time; diesel: typed DSL; SeaORM: async ORM.',
          'Share a pool; bind parameters, never format values into SQL.',
          'Transactions roll back on drop unless committed.',
          'Put the database behind a trait to test logic without it.',
        ],
        mistake: {
          bad: r`fn find_user_sql(name: &str) -> String {
    format!("SELECT * FROM users WHERE name = '{}'", name)
}

fn main() {
    let q = find_user_sql("x' OR '1'='1");
    println!("{q}");
    let n: usize = q;
}`,
          why: 'Formatting user input into SQL is an injection hole: the printed query matches every user. Bind parameters instead. (The last line also assigns a String to a usize: E0308.)',
          fix: r`fn find_user_sql(name: &str) -> (&'static str, Vec<String>) {
    ("SELECT * FROM users WHERE name = $1", vec![name.to_string()])
}

fn main() {
    let (q, params) = find_user_sql("x' OR '1'='1");
    println!("{q} with {:?}", params);
    let n: usize = params.len();
    println!("{n} parameter");
}`,
        },
        quiz: {
          q: 'In sqlx, what happens to a transaction that is dropped without commit()?',
          options: ['It commits automatically', 'It is rolled back', 'It panics', 'It stays open forever'],
          answer: 1,
          why: 'Transaction implements Drop to roll back, so early returns and ? errors leave the database unchanged.',
        },
      },
      {
        id: 'reading-crates',
        title: 'Reading real crates: tokio, serde, anyhow',
        tag: 'how popular crates work inside, at a high level, and how to read source',
        official: 'https://docs.rs/',
        intro: 'Reading the source of crates you use daily is one of the fastest ways to level up. This lesson sketches how three of them work inside, and the habits that make unfamiliar codebases readable.',
        points: [
          'How to read a crate: start at `lib.rs` (re-exports show the public shape), read the docs’ examples, then follow one call from the outside in. Use docs.rs “source” links and `cargo doc --open --document-private-items`.',
          'serde: types implement `Serialize`/`Deserialize` by describing themselves to a `Serializer` (the data format). Formats and types never know each other, so N types × M formats needs N + M impls.',
          'Deserialize uses the visitor pattern: the format calls `visit_str`, `visit_map`… on a visitor generated by the derive.',
          'anyhow: `anyhow::Error` is a thin pointer to a heap block holding your error, a vtable and the context chain; `.context()` wraps errors in layers.',
          'tokio: a multi-threaded work-stealing scheduler, an I/O driver built on mio (epoll/kqueue/IOCP) that wakes tasks, a timer wheel, and cooperative budgeting so one task can’t hog a thread.',
          'thiserror is just a derive for Display + Error + From, generating the code you would write by hand.',
        ],
        deep: [
          {
            h: 'Inside tokio, in one picture',
            lang: 'text',
            code: r`         ┌──────────── worker threads (one per core) ─────────────┐
spawn ─▶ │ local run queue ◀─ steal ─▶ local run queue  …  global queue │
         └────────┬──────────────────────────────────────────┬────────┘
                  │ poll(task)                               │
                  ▼                                          ▼
           your future ── .await on socket ──▶ registers interest with
                                                the I/O driver (mio: epoll/kqueue/IOCP)
                                                        │ readiness event
           waker.wake() ◀───────────────────────────────┘
           (task pushed back on a run queue)

timer wheel → wakes sleeping tasks;  blocking pool → spawn_blocking work`,
            text: ['That is why blocking inside async code (std::thread::sleep, heavy CPU, a std Mutex held long) stalls a whole worker: the scheduler can only switch tasks at `.await` points.'],
          },
        ],
        examples: [
          {
            title: 'Mini serde and mini anyhow',
            note: 'The serde idea in 40 lines: types describe themselves to a Serializer trait, and two formats (JSON-ish and key=value) work for every type. Then an anyhow-style error with a context chain.',
            code: r`use std::error::Error;
use std::fmt;

// ---------- mini serde ----------
trait Serializer { fn field(&mut self, name: &str, value: &str); fn begin(&mut self, ty: &str); fn end(&mut self); }
trait Serialize { fn serialize(&self, s: &mut dyn Serializer); }

struct Json(String, bool);
impl Serializer for Json {
    fn begin(&mut self, _ty: &str) { self.0.push('{'); self.1 = true; }
    fn field(&mut self, n: &str, v: &str) { if !self.1 { self.0.push(','); } self.1 = false; self.0 += &format!("\"{n}\":\"{v}\""); }
    fn end(&mut self) { self.0.push('}'); }
}
struct Kv(Vec<String>);
impl Serializer for Kv {
    fn begin(&mut self, ty: &str) { self.0.push(format!("[{ty}]")); }
    fn field(&mut self, n: &str, v: &str) { self.0.push(format!("{n}={v}")); }
    fn end(&mut self) {}
}

struct User { name: String, age: u8 }
impl Serialize for User {   // what #[derive(Serialize)] would write
    fn serialize(&self, s: &mut dyn Serializer) { s.begin("User"); s.field("name", &self.name); s.field("age", &self.age.to_string()); s.end(); }
}
struct Point(i32, i32);
impl Serialize for Point {
    fn serialize(&self, s: &mut dyn Serializer) { s.begin("Point"); s.field("x", &self.0.to_string()); s.field("y", &self.1.to_string()); s.end(); }
}

// ---------- mini anyhow ----------
struct Report { msg: String, source: Option<Box<dyn Error>> }
impl fmt::Debug for Report {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Error: {}", self.msg)?;
        let mut cur: Option<&dyn Error> = self.source.as_deref();
        while let Some(e) = cur { write!(f, "\n  caused by: {e}")?; cur = e.source(); }
        Ok(())
    }
}
trait Context<T> { fn context(self, msg: &str) -> Result<T, Report>; }
impl<T, E: Error + 'static> Context<T> for Result<T, E> {
    fn context(self, msg: &str) -> Result<T, Report> { self.map_err(|e| Report { msg: msg.into(), source: Some(Box::new(e)) }) }
}

fn read_port(cfg: &str) -> Result<u16, Report> {
    let raw = cfg.strip_prefix("port=").unwrap_or(cfg);
    raw.parse::<u16>().context("reading port from config")
}

fn main() {
    let items: Vec<Box<dyn Serialize>> = vec![Box::new(User { name: "ana".into(), age: 31 }), Box::new(Point(3, -4))];
    for it in &items {
        let mut j = Json(String::new(), true);
        it.serialize(&mut j);
        let mut k = Kv(vec![]);
        it.serialize(&mut k);
        println!("{}   {}", j.0, k.0.join(" "));
    }
    println!("{:?}", read_port("port=8080").map_err(|e| format!("{e:?}")));
    if let Err(e) = read_port("port=99999") { println!("{e:?}"); }
}`,
            output: r`{"name":"ana","age":"31"}   [User] name=ana age=31
{"x":"3","y":"-4"}   [Point] x=3 y=-4
Ok(8080)
Error: reading port from config
  caused by: number too large to fit in target type`,
            experiments: [
              { label: 'Add context to a non-Error type', find: '    raw.parse::<u16>().context("reading port from config")', replace: '    let r: Result<u16, &str> = Err("nope");\n    r.context("reading port from config")', explain: 'Context is only implemented for Result<T, E> where E: Error. &str doesn’t implement Error, so the method doesn’t apply (E0599). The real anyhow has the same rule.' },
            ],
          },
        ],
        remember: [
          'Read lib.rs first; follow one public call inwards; use docs.rs source links.',
          'serde: types and formats meet through the Serializer/Visitor traits (N + M impls).',
          'anyhow::Error = boxed error + context chain; thiserror = generated impls.',
          'tokio = work-stealing scheduler + mio I/O driver + timers; never block in async.',
        ],
        mistake: {
          bad: r`use std::time::Duration;

// inside an async fn on a tokio worker thread:
// async fn handler() { std::thread::sleep(Duration::from_secs(1)); }
fn main() {
    let d = Duration::from_secs(1);
    let ms: u32 = d.as_millis();
    println!("{ms}");
}`,
          why: 'Blocking calls (thread::sleep, heavy CPU) inside async code freeze a worker thread for every task on it; use tokio::time::sleep or spawn_blocking. The runnable part also has a type error: as_millis returns u128 (E0308).',
          fix: r`use std::time::Duration;

// async fn handler() { tokio::time::sleep(Duration::from_secs(1)).await; }
fn main() {
    let d = Duration::from_secs(1);
    let ms: u128 = d.as_millis();
    println!("{ms}");
}`,
        },
        quiz: {
          q: 'Why does serde need only N + M implementations for N types and M formats?',
          options: ['Because it uses reflection', 'Types serialise into an abstract Serializer interface that each format implements once', 'Because JSON is the only real format', 'It generates N × M impls at compile time'],
          answer: 1,
          why: 'Each type implements Serialize once against the Serializer trait, and each format implements Serializer once. They meet through the trait.',
        },
      },
      {
        id: 'open-source',
        title: 'Contributing to open source Rust',
        tag: 'finding issues, building big repos, PR etiquette, the Rust project itself',
        official: 'https://rustc-dev-guide.rust-lang.org/',
        intro: 'Contributing is the fastest way to learn idiomatic Rust: you read code written by experienced people and get reviews from them. Most crates welcome first-timers, and the Rust project itself has mentored issues and a full guide.',
        points: [
          'Find work: “good first issue” / “E-easy” / “E-mentor” labels, docs gaps you hit yourself, failing examples, clippy lint ideas, This Week in Rust “Call for Participation”.',
          'Before coding: comment on the issue, read CONTRIBUTING.md, build and run the tests locally (`cargo test --workspace`, `cargo fmt`, `cargo clippy`).',
          'Small focused PRs with a test and a clear description get merged; big unrequested refactors don’t.',
          'Docs and examples count: improving a confusing doc comment is a real, valued contribution.',
          'The Rust project: `rust-lang/rust` (compiler + std), clippy, rustfmt, rust-analyzer, cargo, the Book. `x.py`/`./x` builds the compiler; the rustc-dev-guide explains it; Zulip is where people talk.',
          'Be patient and kind: maintainers are often volunteers. Licences are usually MIT OR Apache-2.0; you contribute under them.',
        ],
        deep: [
          {
            h: 'A first contribution, step by step',
            lang: 'bash',
            code: r`gh repo fork owner/crate --clone && cd crate
git switch -c fix-typo-in-parse-docs
cargo test --workspace            # green before you change anything
# … make the change, add a test or a doc example …
cargo fmt --all && cargo clippy --all-targets -- -D warnings && cargo test --workspace
git commit -am "docs: clarify that parse() trims whitespace"
git push -u origin fix-typo-in-parse-docs
gh pr create --fill               # link the issue: "Fixes #123"

# Hacking on the compiler itself
git clone https://github.com/rust-lang/rust && cd rust
./x setup                         # choose "compiler" or "library"
./x check                         # fast type-check
./x test tests/ui --bless         # UI tests compare compiler output`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'A doc example and a regression test, the shape maintainers want',
            note: 'A typical first PR: fix a bug (empty input), add a test that would have caught it, and document the behaviour. Here the tests run from main so you can see them.',
            code: r`/// Splits "key=value" pairs separated by ';'.
///
/// Whitespace around keys and values is trimmed; empty segments are ignored.
///
/// ~~~
/// let kv = parse_pairs("a=1; b = 2;;");
/// assert_eq!(kv, vec![("a", "1"), ("b", "2")]);
/// ~~~
pub fn parse_pairs(s: &str) -> Vec<(&str, &str)> {
    s.split(';')
        .map(str::trim)
        .filter(|seg| !seg.is_empty())                      // the fix: used to panic on ""
        .filter_map(|seg| seg.split_once('=').map(|(k, v)| (k.trim(), v.trim())))
        .collect()
}

fn check(name: &str, ok: bool) { println!("test {name} ... {}", if ok { "ok" } else { "FAILED" }); }

fn main() {
    check("basic", parse_pairs("a=1;b=2") == vec![("a", "1"), ("b", "2")]);
    check("trims_whitespace", parse_pairs(" a = 1 ") == vec![("a", "1")]);
    check("empty_input_regression_issue_123", parse_pairs("").is_empty());
    check("skips_segments_without_equals", parse_pairs("a=1;oops;b=2").len() == 2);
    check("doc_example", parse_pairs("a=1; b = 2;;") == vec![("a", "1"), ("b", "2")]);
}`,
            output: r`test basic ... ok
test trims_whitespace ... ok
test empty_input_regression_issue_123 ... ok
test skips_segments_without_equals ... ok
test doc_example ... ok`,
          },
        ],
        remember: [
          'Start with good-first-issue / E-easy / docs you found confusing.',
          'Comment first, read CONTRIBUTING.md, get tests green before changing anything.',
          'Small PR + test + clear description = merged.',
          'rustc-dev-guide and Zulip for contributing to Rust itself.',
        ],
        mistake: {
          bad: r`pub fn mean(xs: &[f64]) -> f64 {
    xs.iter().sum::<f64>() / xs.len() as f64
}

fn main() {
    // "fixed" by changing behaviour silently, no test, no docs
    let m: f64 = mean(&[]);
    let shown: String = m;
    println!("{shown}");
}`,
          why: 'mean(&[]) returns NaN silently, and the program also assigns an f64 to a String (E0308). A good PR makes the edge case explicit (Option) and adds a test for it.',
          fix: r`/// Returns None for an empty slice.
pub fn mean(xs: &[f64]) -> Option<f64> {
    if xs.is_empty() { None } else { Some(xs.iter().sum::<f64>() / xs.len() as f64) }
}

fn main() {
    assert_eq!(mean(&[]), None);
    assert_eq!(mean(&[1.0, 3.0]), Some(2.0));
    println!("{:?}", mean(&[2.0, 4.0]));
}`,
        },
        quiz: {
          q: 'What is usually the best first PR to an unfamiliar crate?',
          options: ['A large refactor to modern style', 'A small, focused fix or doc improvement with a test, linked to an issue', 'Bumping every dependency', 'Rewriting it in a different architecture'],
          answer: 1,
          why: 'Small focused changes are easy to review and merge, and they build trust with maintainers for bigger work later.',
        },
      },
    ],
  },
];

export const partsCareer = [
  {
    part: 'Career & reference',
    lessons: [
      {
        id: 'interview',
        title: 'Rust interview questions, with answers',
        tag: 'ownership, traits, lifetimes, async, unsafe, design, coding tasks',
        official: 'https://doc.rust-lang.org/book/',
        intro: 'Rust interviews tend to probe whether you understand why the rules exist, not whether you memorised syntax. Here are the questions that come up again and again, short model answers, and three classic coding tasks solved idiomatically.',
        points: [
          'Answer with the reason, then an example: “a value has one owner so it is freed exactly once; for example…”.',
          'Know the trade-offs: generics vs dyn, Rc vs Arc, Mutex vs RwLock vs atomics, threads vs async, String vs &str.',
          'Be able to read and fix borrow errors out loud: which of the three rules is being broken?',
          'For coding tasks: get a correct version with iterators and std collections first, then discuss complexity and edge cases.',
          'Senior roles add: unsafe invariants, API design and semver, async runtime behaviour, performance profiling, error-handling strategy.',
        ],
        deep: [
          {
            h: 'Core questions',
            table: {
              head: ['Question', 'Model answer'],
              rows: [
                ['What problem does ownership solve?', 'Memory safety without a GC: each value has one owner that frees it once; borrows are checked so no reference outlives its data and no data race is possible.'],
                ['Move vs Copy vs Clone?', 'Move transfers ownership (bitwise copy, source unusable). Copy types are duplicated implicitly (cheap, no Drop). Clone is an explicit, possibly expensive duplicate.'],
                ['String vs &str?', 'String owns a growable UTF-8 heap buffer; &str is a borrowed view (ptr + len) into any UTF-8 text. Take &str, return String.'],
                ['What are the borrowing rules?', 'Any number of & or exactly one &mut at a time, and references must not outlive the data. Aliasing XOR mutation.'],
                ['What does a lifetime annotation do?', 'Nothing at runtime. It names relationships between borrows so the compiler can check that a returned reference doesn’t outlive its inputs.'],
                ['Generics vs trait objects?', 'Generics are monomorphised: fast, inlinable, bigger binaries, one type per call site. dyn Trait uses a vtable: one copy of code, heterogeneous collections, indirect calls.'],
                ['Rc vs Arc; Box vs Rc?', 'Box = single owner on the heap. Rc = shared ownership, single thread (non-atomic count). Arc = atomic count, thread-safe.'],
                ['What are Send and Sync?', 'Send: safe to move to another thread. Sync: safe to share &T between threads (T: Sync iff &T: Send). Auto traits; Rc is neither, RefCell is Send but not Sync.'],
                ['Why RefCell?', 'Interior mutability with borrow rules checked at runtime (panics on violation), for cases the compiler can’t prove, single-threaded.'],
                ['How does ? work?', 'On Err(e) it returns Err(From::from(e)) early; on Ok(v) it yields v. Works for Option too.'],
                ['panic! vs Result?', 'Result for expected, recoverable failures; panic for bugs and broken invariants.'],
                ['What is a Future?', 'A state machine with poll(); it does nothing until an executor polls it. .await yields Pending up the chain until a waker re-schedules the task.'],
                ['Why is Pin needed?', 'Async state machines can hold references into themselves; Pin guarantees they won’t move after polling starts.'],
                ['What can unsafe do?', 'Dereference raw pointers, call unsafe fns, implement unsafe traits, access mutable statics and union fields. The borrow checker still runs; you must uphold the invariants.'],
                ['What is the orphan rule?', 'You can implement a trait for a type only if the trait or the type is local to your crate. Newtypes work around it.'],
                ['Zero-cost abstractions?', 'You don’t pay for what you don’t use, and what you use is as fast as hand-written code: iterators, generics and Option<&T> compile to the same machine code.'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Three classic coding tasks',
            note: 'Two-sum with a HashMap (O(n)), top-k frequent words with a BinaryHeap, and validating brackets with a stack: idiomatic, with the edge cases interviewers ask about.',
            code: r`use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

fn two_sum(nums: &[i32], target: i32) -> Option<(usize, usize)> {
    let mut seen: HashMap<i32, usize> = HashMap::new();
    for (i, &n) in nums.iter().enumerate() {
        if let Some(&j) = seen.get(&(target - n)) { return Some((j, i)); }
        seen.insert(n, i);
    }
    None
}

fn top_k(text: &str, k: usize) -> Vec<(String, usize)> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for w in text.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()) {
        *counts.entry(w.to_lowercase()).or_default() += 1;
    }
    // min-heap of size k: (count, Reverse(word)) so ties keep alphabetical order
    let mut heap = BinaryHeap::new();
    for (w, c) in counts {
        heap.push(Reverse((c, Reverse(w))));
        if heap.len() > k { heap.pop(); }
    }
    let mut out: Vec<(String, usize)> = heap.into_iter().map(|Reverse((c, Reverse(w)))| (w, c)).collect();
    out.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    out
}

fn balanced(s: &str) -> bool {
    let mut stack = Vec::new();
    for c in s.chars() {
        match c {
            '(' | '[' | '{' => stack.push(c),
            ')' | ']' | '}' => {
                let want = match c { ')' => '(', ']' => '[', _ => '{' };
                if stack.pop() != Some(want) { return false; }
            }
            _ => {}
        }
    }
    stack.is_empty()
}

fn main() {
    println!("{:?} {:?}", two_sum(&[2, 7, 11, 15], 9), two_sum(&[1, 2], 7));
    let text = "the crab and the rust and the crab; Rust!";
    println!("{:?}", top_k(text, 3));
    for s in ["{[()]}", "([)]", "((", ""] { println!("{s:>8} balanced? {}", balanced(s)); }
}`,
            output: r`Some((0, 1)) None
[("the", 3), ("and", 2), ("crab", 2)]
  {[()]} balanced? true
    ([)] balanced? false
      (( balanced? false
         balanced? true`,
            experiments: [
              { label: 'Insert before looking up', find: '        if let Some(&j) = seen.get(&(target - n)) { return Some((j, i)); }\n        seen.insert(n, i);', replace: '        seen.insert(n, i);\n        if let Some(&j) = seen.get(&(target - n)) { return Some((j, i)); }', explain: 'It compiles, but now an element can pair with itself: two_sum(&[3], 6) would return (0, 0). Order of operations is a classic interview edge case.' },
            ],
          },
        ],
        remember: [
          'Explain the why: one owner, aliasing XOR mutation, borrows can’t outlive data.',
          'Know the trade-off tables: generics/dyn, Box/Rc/Arc, Mutex/RwLock/atomics.',
          'Send = can move to another thread; Sync = &T can be shared.',
          'Coding tasks: HashMap, BinaryHeap, Vec-as-stack, iterators; mention edge cases.',
        ],
        mistake: {
          bad: r`fn longest(a: &str, b: &str) -> &str {
    if a.len() > b.len() { a } else { b }
}

fn main() {
    println!("{}", longest("rust", "crab!"));
}`,
          why: 'A favourite interview question: with two reference inputs the compiler can’t tell which one the output borrows from (E0106). Annotate both with one lifetime.',
          fix: r`fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}

fn main() {
    println!("{}", longest("rust", "crab!"));
}`,
        },
        quiz: {
          q: 'Rc<T> is not Send. Why?',
          options: ['It is too big', 'Its reference count is updated non-atomically, so two threads could corrupt it', 'It contains a lifetime', 'Rc is deprecated'],
          answer: 1,
          why: 'Rc increments and decrements a plain counter. Concurrent updates from two threads would race. Arc uses atomic operations instead, at a small cost.',
        },
      },
      {
        id: 'bookshelf',
        title: 'The Rust bookshelf, mapped to these lessons',
        tag: 'The Book, Rust by Example, Nomicon, Async Book, Cargo Book, Reference, std, Patterns',
        official: 'https://www.rust-lang.org/learn',
        intro: 'Rust’s official and community books are excellent but scattered. This page maps each book’s main chapters to the lessons here, so you can read the deep original next to the sketched version, and shows what each book is best for.',
        points: [
          'The Rust Programming Language (“the Book”): the main course; every chapter is covered in Start here → Power tools.',
          'Rust by Example: short runnable examples per topic; matches the playgrounds here.',
          'The Rustonomicon: unsafe Rust, layout, variance, drop check; see Expert corner and Under the hood.',
          'Asynchronous Programming in Rust (Async Book) and the tokio tutorial: Async lessons plus Pin, executor and streams.',
          'The Cargo Book: Cargo & tooling. The Reference: the precise rules, used whenever a lesson says “exactly”.',
          'Rust Design Patterns and the API Guidelines: Patterns & design. The std docs: the Standard library tour.',
        ],
        deep: [
          {
            h: 'Book → lessons map',
            table: {
              head: ['Book / chapter', 'Lessons here'],
              rows: [
                ['Book ch. 1–3: getting started, guessing game, common concepts', 'Hello, Guessing game, Toolbox, Variables, Data types, Numbers, Functions, Control flow'],
                ['Book ch. 4: ownership', 'Ownership, References & borrowing, Slices, Strings in depth, Drop & RAII, Mental model'],
                ['Book ch. 5–6: structs, enums', 'Structs & methods, Enums & match, Patterns everywhere'],
                ['Book ch. 7: packages and modules', 'Packages, crates & modules, Cargo deep dive'],
                ['Book ch. 8: collections', 'Vec, String & HashMap, More collections, Slices/arrays/Vec internals'],
                ['Book ch. 9: errors', 'Error handling, Option & Result toolkit, Designing error types'],
                ['Book ch. 10: generics, traits, lifetimes', 'Generics, Traits, Traits in depth, Lifetimes (+ in depth), HRTB & variance'],
                ['Book ch. 11: testing', 'Writing tests, Testing in depth, Property tests & fuzzing'],
                ['Book ch. 12: I/O project', 'Mini project: word stats CLI, Task tracker CLI, A tour of std'],
                ['Book ch. 13: closures, iterators', 'Closures & iterators, Closures in depth, Iterators in depth, Iterator internals'],
                ['Book ch. 14: more Cargo', 'Cargo & crates.io, Publishing & semver, Cross-compilation & CI'],
                ['Book ch. 15: smart pointers', 'Smart pointers, Interior mutability'],
                ['Book ch. 16: concurrency', 'Fearless concurrency, Concurrency toolkit'],
                ['Book ch. 17: async', 'Async & await, Async under the hood, Pin in depth, Tiny executor, Streams & select'],
                ['Book ch. 18: OOP', 'Trait objects & OOP, Dyn dispatch & vtables, Design patterns'],
                ['Book ch. 19: patterns', 'Patterns everywhere'],
                ['Book ch. 20: advanced features', 'Advanced features, Advanced generics, Operators, Macros, Proc macros, Unsafe Rust'],
                ['Book ch. 21: web server', 'Final project: a web server, REST API with axum'],
                ['Rustonomicon', 'Memory layout, Unsafe Rust in practice, Unsafe invariants & aliasing, HRTB/variance/dropck, FFI'],
                ['Async Book', 'Async lessons, Pin, Tiny executor, Streams/select/cancellation'],
                ['Cargo Book', 'Cargo deep dive, Publishing, Cross & CI, Toolbox'],
                ['Reference', 'Dyn compatibility, repr, error index, Lifetimes in depth'],
                ['std docs', 'Standard library tour (std modules, formatting, conversions, numbers, hashing/Any/ops)'],
                ['Design Patterns / API Guidelines', 'Design patterns, API guidelines, Idioms & anti-patterns, Type-driven design'],
                ['Embedded Book / Discovery', 'no_std & embedded, Project: embedded-style firmware'],
                ['rustc-dev-guide', 'How the compiler thinks, Contributing to open source'],
              ],
            },
            text: [],
          },
          {
            h: 'Where to go after this site',
            table: {
              head: ['If you want…', 'Read'],
              rows: [
                ['Lots of practice', 'Rustlings, Exercism Rust track, Advent of Code in Rust'],
                ['Deep systems understanding', '“Rust for Rustaceans” (Jon Gjengset), “Rust Atomics and Locks” (Mara Bos)'],
                ['Web backends', '“Zero To Production in Rust”, the axum examples'],
                ['Performance', 'The Rust Performance Book (Nicholas Nethercote)'],
                ['Language lawyering', 'The Reference, the Unsafe Code Guidelines, RFCs'],
                ['Keeping up', 'This Week in Rust, the Rust blog, release notes'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Your reading plan, generated',
            note: 'A little program that turns a goal into an ordered reading list, the same idea as the guided tracks on this site.',
            code: r`#[derive(Debug, Clone, Copy, PartialEq)]
enum Goal { Backend, Systems, Embedded }

fn plan(goal: Goal) -> Vec<&'static str> {
    let mut steps = vec!["The Book ch. 1-10", "Rust by Example (skim)", "Rustlings"];
    steps.extend(match goal {
        Goal::Backend => vec!["Async Book", "tokio tutorial", "Zero To Production"],
        Goal::Systems => vec!["Rust Atomics and Locks", "Rustonomicon", "Rust for Rustaceans"],
        Goal::Embedded => vec!["Discovery book", "Embedded Book", "embassy docs"],
    });
    steps.push("Contribute to a crate you use");
    steps
}

fn main() {
    for g in [Goal::Backend, Goal::Systems, Goal::Embedded] {
        println!("{g:?}:");
        for (i, s) in plan(g).iter().enumerate() { println!("  {}. {s}", i + 1); }
    }
}`,
            output: r`Backend:
  1. The Book ch. 1-10
  2. Rust by Example (skim)
  3. Rustlings
  4. Async Book
  5. tokio tutorial
  6. Zero To Production
  7. Contribute to a crate you use
Systems:
  1. The Book ch. 1-10
  2. Rust by Example (skim)
  3. Rustlings
  4. Rust Atomics and Locks
  5. Rustonomicon
  6. Rust for Rustaceans
  7. Contribute to a crate you use
Embedded:
  1. The Book ch. 1-10
  2. Rust by Example (skim)
  3. Rustlings
  4. Discovery book
  5. Embedded Book
  6. embassy docs
  7. Contribute to a crate you use`,
          },
        ],
        remember: [
          'The Book = main course; Rust by Example = quick runnable reference.',
          'Nomicon for unsafe/layout; Async Book + tokio tutorial for async.',
          'Cargo Book for builds; Reference for exact rules; std docs daily.',
          'Practice: Rustlings, Exercism, Advent of Code.',
        ],
        mistake: {
          bad: r`fn main() {
    let books = ["Book", "Nomicon"];
    let first: String = books[0];
    println!("{first}");
}`,
          why: 'The array holds &str literals; a &str isn’t a String (E0308). Convert with .to_string(), or keep it as &str.',
          fix: r`fn main() {
    let books = ["Book", "Nomicon"];
    let first: String = books[0].to_string();
    println!("{first}");
}`,
        },
        quiz: {
          q: 'Which book covers variance, the drop check and unsafe invariants?',
          options: ['The Cargo Book', 'Rust by Example', 'The Rustonomicon', 'The Async Book'],
          answer: 2,
          why: 'The Rustonomicon is the guide to unsafe Rust: layout, variance, dropck, aliasing and what you must uphold.',
        },
      },
    ],
  },
];
