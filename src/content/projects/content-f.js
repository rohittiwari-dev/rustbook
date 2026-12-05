// Guided projects across levels: a log analyser, a REST API with axum, a
// concurrent job queue / scraper, a tiny interpreter, a WebAssembly module
// and an embedded-style firmware core. Each lesson has goals, steps, the
// real-world setup (static code, not compiled here), runnable std-only cores
// with real output (checked by scripts/verify.mjs), and stretch goals.
const r = String.raw;

export const partsProjects = [
  {
    part: 'Projects',
    lessons: [
      {
        id: 'proj-text',
        title: 'Project: a log file analyser',
        tag: 'beginner+ · BufRead, parsing, HashMap, errors',
        official: 'https://doc.rust-lang.org/std/io/trait.BufRead.html',
        intro: 'Your first real tool: read a web-server log, skip bad lines with a useful message, and print a report (requests per status, slowest endpoints, error rate). It practises string parsing, structs and enums, `HashMap`, iterators and error handling, and it is genuinely useful on real logs.',
        points: [
          'Goal: `loganalyse access.log` prints totals, status counts, the slowest paths and the bad lines it skipped.',
          'Parse each line into a typed `Entry` struct; never pass raw strings around after parsing.',
          'Read through `BufRead` so the same code works on a file, stdin or an in-memory string (great for tests).',
          'Collect stats with `HashMap` and the `entry` API, then sort for a stable report.',
          'Practises: ownership of lines, `&str` slicing, `Result` with line numbers, iterator chains.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Build it in this order and run it after every step.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', '`cargo new loganalyse`; read a file path from `std::env::args()`', 'cargo, args, Option'],
                ['2', 'Open the file with `BufReader::new(File::open(path)?)` and loop over `.lines()`', 'I/O, ?, Result'],
                ['3', 'Write `parse_line(&str) -> Result<Entry, ParseError>`', 'split, parse, enums'],
                ['4', 'Aggregate into a `Stats` struct with `HashMap`s', 'entry API, structs'],
                ['5', 'Print a sorted report with `{:>8}` alignment', 'formatting, sort_by'],
                ['6', 'Add `#[test]`s using an in-memory `Cursor`', 'testing, generics over BufRead'],
              ],
            },
          },
          {
            h: 'The real main',
            text: ['On your machine, main opens a file (or reads stdin when no path is given) and passes any `BufRead` to the analyser. This is the version to put in `src/main.rs`; the examples below run the same analyser on an in-memory log.'],
            run: false,
            code: r`use std::fs::File;
use std::io::{self, BufRead, BufReader};

fn main() -> io::Result<()> {
    let reader: Box<dyn BufRead> = match std::env::args().nth(1) {
        Some(path) => Box::new(BufReader::new(File::open(path)?)),
        None => Box::new(BufReader::new(io::stdin())),
    };
    let stats = analyse(reader)?;   // same function as in the examples
    stats.print();
    Ok(())
}`,
          },
          {
            h: 'Stretch goals',
            text: [
              'Add flags with clap (`--top 10`, `--status 5xx`). Accept gzip files with the flate2 crate. Process huge files in parallel with rayon (`par_bridge()`). Output JSON with serde_json. Watch a file as it grows, like `tail -f`. Benchmark against `awk` on a 1 GB log.',
            ],
          },
        ],
        examples: [
          {
            title: 'Parse lines into typed entries',
            note: 'Each line is “METHOD PATH STATUS MILLIS”. Bad lines become errors with their line number instead of crashing the tool.',
            code: r`use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
enum Method { Get, Post, Delete }

#[derive(Debug)]
struct Entry<'a> { method: Method, path: &'a str, status: u16, millis: u32 }

#[derive(Debug)]
enum ParseError { Fields(usize), Method(String), Number(String) }

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            ParseError::Fields(n) => write!(f, "expected 4 fields, got {n}"),
            ParseError::Method(m) => write!(f, "unknown method {m:?}"),
            ParseError::Number(s) => write!(f, "not a number: {s:?}"),
        }
    }
}

fn parse_line(line: &str) -> Result<Entry<'_>, ParseError> {
    let parts: Vec<&str> = line.split_whitespace().collect();
    let [m, path, status, millis] = parts[..] else {
        return Err(ParseError::Fields(parts.len()));
    };
    let method = match m {
        "GET" => Method::Get,
        "POST" => Method::Post,
        "DELETE" => Method::Delete,
        other => return Err(ParseError::Method(other.to_string())),
    };
    let status = status.parse().map_err(|_| ParseError::Number(status.to_string()))?;
    let millis = millis.parse().map_err(|_| ParseError::Number(millis.to_string()))?;
    Ok(Entry { method, path, status, millis })
}

const LOG: &str = "GET /home 200 12
POST /login 302 40
GET /home 200 9
PATCH /x 200 1
GET /search 500 812
GET /broken
DELETE /item/7 204 25
GET /search 200 640";

fn main() {
    for (n, line) in LOG.lines().enumerate() {
        match parse_line(line) {
            Ok(e) => println!("{:>2}: {:?} {} -> {} in {}ms", n + 1, e.method, e.path, e.status, e.millis),
            Err(err) => println!("{:>2}: skipped ({err})", n + 1),
        }
    }
}`,
            output: r` 1: Get /home -> 200 in 12ms
 2: Post /login -> 302 in 40ms
 3: Get /home -> 200 in 9ms
 4: skipped (unknown method "PATCH")
 5: Get /search -> 500 in 812ms
 6: skipped (expected 4 fields, got 2)
 7: Delete /item/7 -> 204 in 25ms
 8: Get /search -> 200 in 640ms`,
            experiments: [
              { label: 'Store the path as an owned String', find: 'struct Entry<\'a> { method: Method, path: &\'a str, status: u16, millis: u32 }', replace: 'struct Entry<\'a> { method: Method, path: String, status: u16, millis: u32 }', explain: 'Now path has the wrong type in parse_line (mismatched types), and the unused lifetime is an error too (E0392). Borrowing slices of the line avoids one allocation per entry; owning is simpler if entries must outlive the text.' },
              { label: 'Accept PATCH requests', find: '"DELETE" => Method::Delete,', replace: '"DELETE" => Method::Delete,\n        "PATCH" => Method::Patch,', explain: 'The enum has no Patch variant yet (E0599). Add it to Method first; then every exhaustive match on Method would make you handle it too.' },
            ],
          },
          {
            title: 'The analyser: stats from any BufRead',
            note: 'analyse() takes anything that implements BufRead, here a Cursor over a string. In the real tool it gets a BufReader<File>, with no code changes.',
            code: r`use std::collections::HashMap;
use std::io::{BufRead, Cursor};

#[derive(Default)]
struct Stats {
    total: usize,
    by_status: HashMap<u16, usize>,
    time_by_path: HashMap<String, (u32, u32)>, // (total ms, count)
    skipped: Vec<(usize, String)>,
}

fn analyse<R: BufRead>(reader: R) -> std::io::Result<Stats> {
    let mut st = Stats::default();
    for (i, line) in reader.lines().enumerate() {
        let line = line?;
        let f: Vec<&str> = line.split_whitespace().collect();
        let parsed = match f[..] {
            [_, path, status, ms] => status.parse::<u16>().ok().zip(ms.parse::<u32>().ok()).map(|(s, m)| (path, s, m)),
            _ => None,
        };
        let Some((path, status, ms)) = parsed else {
            st.skipped.push((i + 1, line.clone()));
            continue;
        };
        st.total += 1;
        *st.by_status.entry(status).or_default() += 1;
        let t = st.time_by_path.entry(path.to_string()).or_default();
        t.0 += ms;
        t.1 += 1;
    }
    Ok(st)
}

impl Stats {
    fn print(&self) {
        println!("requests: {}", self.total);
        let mut codes: Vec<_> = self.by_status.iter().collect();
        codes.sort();
        for (code, n) in codes {
            println!("  {code}: {n}");
        }
        let errors: usize = self.by_status.iter().filter(|(c, _)| **c >= 500).map(|(_, n)| n).sum();
        println!("error rate: {:.1}%", 100.0 * errors as f64 / self.total as f64);
        let mut slow: Vec<(&String, u32)> = self.time_by_path.iter().map(|(p, (t, n))| (p, t / n)).collect();
        slow.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
        println!("slowest (avg ms):");
        for (p, avg) in slow.iter().take(3) {
            println!("  {avg:>5}  {p}");
        }
        for (n, l) in &self.skipped {
            println!("skipped line {n}: {l:?}");
        }
    }
}

fn main() -> std::io::Result<()> {
    let log = "GET /home 200 12\nPOST /login 302 40\nGET /home 200 9\nGET /search 500 812\nGET /broken\nDELETE /item/7 204 25\nGET /search 200 640\nGET /home 200 abc";
    let stats = analyse(Cursor::new(log))?;
    stats.print();
    Ok(())
}`,
            output: r`requests: 6
  200: 3
  204: 1
  302: 1
  500: 1
error rate: 16.7%
slowest (avg ms):
    726  /search
     40  /login
     25  /item/7
skipped line 5: "GET /broken"
skipped line 8: "GET /home 200 abc"`,
            experiments: [
              { label: 'Keep a borrowed path in the map', find: 'let t = st.time_by_path.entry(path.to_string()).or_default();', replace: 'let t = st.time_by_path.entry(path).or_default();', explain: 'path borrows from line, which is dropped at the end of each loop iteration, while the map lives on. The map needs owned Strings (mismatched types here; with a HashMap<&str, _> it would be E0597).' },
              { label: 'Feed it a garbage line', find: 'let log = "GET /home 200 12', replace: 'let log = "garbage\\nGET /home 200 12', explain: 'One extra bad line is simply skipped. But with only bad lines, total would be 0 and the error rate would be NaN: floats don’t panic on 0.0 / 0.0. Guard it in the real tool.' },
            ],
          },
        ],
        remember: [
          'Parse once into typed structs; report bad lines',
          'Write code against BufRead; test with Cursor',
          'HashMap entry API for counting',
          'Sort before printing for stable output',
        ],
        mistake: {
          bad: r`let content = std::fs::read_to_string(path)?;   // a 10 GB log in memory
for line in content.lines() { /* ... */ }`,
          why: 'Reading the whole file at once uses as much memory as the file is big. Logs can be huge.',
          fix: r`let reader = BufReader::new(File::open(path)?);
for line in reader.lines() { let line = line?; /* ... */ }   // one line at a time`,
        },
        quiz: {
          q: 'Why make analyse() generic over R: BufRead?',
          options: ['It is faster than File', 'The same code works for files, stdin and in-memory test data', 'BufRead is required by HashMap', 'To avoid lifetimes'],
          answer: 1,
          why: 'Coding against the trait lets tests feed a Cursor<&str> while production passes a BufReader<File> or stdin.',
        },
      },
      {
        id: 'proj-api',
        title: 'Project: a REST API with axum',
        tag: 'intermediate · axum, tokio, serde, shared state',
        official: 'https://docs.rs/axum/latest/axum/',
        intro: 'Build a small JSON API for a todo list with axum, the most popular Rust web framework, on top of tokio. You will define routes, share state safely between requests, turn errors into proper HTTP responses, and test handlers without starting a server. The framework code can’t run in this page, so the examples run the same core logic with std only.',
        points: [
          'Goal: `GET /todos`, `POST /todos`, `PATCH /todos/:id`, `DELETE /todos/:id`, with JSON bodies and status codes.',
          'Handlers are plain async functions; axum extracts arguments (`Path`, `Json`, `State`) from the request by type.',
          'Shared state lives in an `Arc` (here `Arc<Mutex<..>>`; a real app uses a database pool).',
          'An error enum that implements `IntoResponse` turns `?` into correct 4xx/5xx responses.',
          'Keep business logic in plain structs and functions so you can test it without HTTP.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['A path from empty folder to tested API.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', '`cargo new todo-api`; add axum, tokio, serde, serde_json', 'Cargo.toml, features'],
                ['2', 'Hello route: `Router::new().route("/", get(|| async { "ok" }))`', 'async, tokio::main'],
                ['3', 'Define `Todo` with `#[derive(Serialize, Deserialize)]`', 'serde derive'],
                ['4', 'Add `AppState` with a store; pass it with `.with_state()`', 'Arc, Mutex, State extractor'],
                ['5', 'Write the four handlers and an `ApiError` enum', 'Json, Path, IntoResponse'],
                ['6', 'Test with `tower::ServiceExt::oneshot`, then swap the store for sqlx + Postgres', 'testing, databases'],
              ],
            },
          },
          {
            h: 'Cargo.toml',
            text: ['Versions current as of late 2026; `cargo add` picks the latest for you.'],
            lang: 'toml',
            code: r`[package]
name = "todo-api"
version = "0.1.0"
edition = "2021"

[dependencies]
axum = "0.8"
tokio = { version = "1", features = ["full"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"`,
          },
          {
            h: 'The axum app',
            text: ['The full server. Note how each handler’s parameters say what it needs, and how `ApiError` maps to status codes in one place. (Path syntax is `/{id}` in axum 0.8; older versions used `/:id`.)'],
            run: false,
            code: r`use axum::{extract::{Path, State}, http::StatusCode, response::{IntoResponse, Response},
           routing::{get, patch}, Json, Router};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Clone, Serialize)]
struct Todo { id: u64, title: String, done: bool }

#[derive(Deserialize)]
struct NewTodo { title: String }

#[derive(Default)]
struct Store { next: u64, items: Vec<Todo> }
type AppState = Arc<Mutex<Store>>;

enum ApiError { NotFound(u64), BadInput(&'static str) }

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::NotFound(id) => (StatusCode::NOT_FOUND, format!("todo {id} not found")).into_response(),
            ApiError::BadInput(m) => (StatusCode::UNPROCESSABLE_ENTITY, m).into_response(),
        }
    }
}

async fn list(State(s): State<AppState>) -> Json<Vec<Todo>> {
    Json(s.lock().unwrap().items.clone())
}

async fn create(State(s): State<AppState>, Json(body): Json<NewTodo>) -> Result<(StatusCode, Json<Todo>), ApiError> {
    if body.title.trim().is_empty() { return Err(ApiError::BadInput("title is empty")); }
    let mut st = s.lock().unwrap();
    st.next += 1;
    let todo = Todo { id: st.next, title: body.title, done: false };
    st.items.push(todo.clone());
    Ok((StatusCode::CREATED, Json(todo)))
}

async fn toggle(State(s): State<AppState>, Path(id): Path<u64>) -> Result<Json<Todo>, ApiError> {
    let mut st = s.lock().unwrap();
    let t = st.items.iter_mut().find(|t| t.id == id).ok_or(ApiError::NotFound(id))?;
    t.done = !t.done;
    Ok(Json(t.clone()))
}

async fn remove(State(s): State<AppState>, Path(id): Path<u64>) -> Result<StatusCode, ApiError> {
    let mut st = s.lock().unwrap();
    let before = st.items.len();
    st.items.retain(|t| t.id != id);
    if st.items.len() == before { Err(ApiError::NotFound(id)) } else { Ok(StatusCode::NO_CONTENT) }
}

#[tokio::main]
async fn main() {
    let state = AppState::default();
    let app = Router::new()
        .route("/todos", get(list).post(create))
        .route("/todos/{id}", patch(toggle).delete(remove))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}`,
          },
          {
            h: 'Try it and stretch goals',
            text: [
              'Run with `cargo run`, then `curl -X POST localhost:3000/todos -H "content-type: application/json" -d \'{"title":"learn axum"}\'`. Stretch goals: persist to SQLite or Postgres with sqlx, add request logging with tower-http’s TraceLayer and tracing, validate input, add pagination, write integration tests with `oneshot`, add JWT auth middleware, and containerise it (the release binary is a few MB).',
            ],
          },
        ],
        examples: [
          {
            title: 'The API core, without the framework',
            note: 'A std-only router that mirrors the axum app: (method, path, body) in, (status, JSON) out. Testing logic like this needs no server at all.',
            code: r`#[derive(Clone, Debug)]
struct Todo { id: u64, title: String, done: bool }

impl Todo {
    fn json(&self) -> String {
        format!("{{\"id\":{},\"title\":{:?},\"done\":{}}}", self.id, self.title, self.done)
    }
}

#[derive(Default)]
struct Store { next: u64, items: Vec<Todo> }

enum ApiError { NotFound(u64), BadInput(&'static str), NoRoute }

impl ApiError {
    fn response(&self) -> (u16, String) {
        match self {
            ApiError::NotFound(id) => (404, format!("{{\"error\":\"todo {id} not found\"}}")),
            ApiError::BadInput(m) => (422, format!("{{\"error\":\"{m}\"}}")),
            ApiError::NoRoute => (404, "{\"error\":\"no such route\"}".to_string()),
        }
    }
}

fn route(store: &mut Store, method: &str, path: &str, body: &str) -> Result<(u16, String), ApiError> {
    let segs: Vec<&str> = path.trim_matches('/').split('/').collect();
    match (method, segs.as_slice()) {
        ("GET", ["todos"]) => {
            let all: Vec<String> = store.items.iter().map(Todo::json).collect();
            Ok((200, format!("[{}]", all.join(","))))
        }
        ("POST", ["todos"]) => {
            let title = body.trim();
            if title.is_empty() {
                return Err(ApiError::BadInput("title is empty"));
            }
            store.next += 1;
            let t = Todo { id: store.next, title: title.to_string(), done: false };
            store.items.push(t.clone());
            Ok((201, t.json()))
        }
        ("PATCH", ["todos", id]) => {
            let id: u64 = id.parse().map_err(|_| ApiError::BadInput("id must be a number"))?;
            let t = store.items.iter_mut().find(|t| t.id == id).ok_or(ApiError::NotFound(id))?;
            t.done = !t.done;
            Ok((200, t.json()))
        }
        ("DELETE", ["todos", id]) => {
            let id: u64 = id.parse().map_err(|_| ApiError::BadInput("id must be a number"))?;
            let before = store.items.len();
            store.items.retain(|t| t.id != id);
            if store.items.len() == before { Err(ApiError::NotFound(id)) } else { Ok((204, String::new())) }
        }
        _ => Err(ApiError::NoRoute),
    }
}

fn main() {
    let mut store = Store::default();
    let requests = [
        ("POST", "/todos", "learn axum"),
        ("POST", "/todos", "write tests"),
        ("POST", "/todos", "   "),
        ("PATCH", "/todos/1", ""),
        ("DELETE", "/todos/9", ""),
        ("DELETE", "/todos/2", ""),
        ("GET", "/todos", ""),
        ("GET", "/users", ""),
    ];
    for (m, p, b) in requests {
        let (status, json) = route(&mut store, m, p, b).unwrap_or_else(|e| e.response());
        println!("{m:<6} {p:<10} -> {status} {json}");
    }
}`,
            output: r`POST   /todos     -> 201 {"id":1,"title":"learn axum","done":false}
POST   /todos     -> 201 {"id":2,"title":"write tests","done":false}
POST   /todos     -> 422 {"error":"title is empty"}
PATCH  /todos/1   -> 200 {"id":1,"title":"learn axum","done":true}
DELETE /todos/9   -> 404 {"error":"todo 9 not found"}
DELETE /todos/2   -> 204 
GET    /todos     -> 200 [{"id":1,"title":"learn axum","done":true}]
GET    /users     -> 404 {"error":"no such route"}`,
            experiments: [
              { label: 'Forget the catch-all route', find: '        _ => Err(ApiError::NoRoute),\n', replace: '', explain: 'Method and path can be any strings, so the match must have a fallback (E0004). In axum, unknown routes get a 404 automatically from the Router.' },
              { label: 'Mutate through a shared store', find: 'fn route(store: &mut Store,', replace: 'fn route(store: &Store,', explain: 'POST, PATCH and DELETE change the store, so they need &mut (E0594/E0596). In the axum version, concurrent requests share the store, which is why it sits behind Arc<Mutex<..>>.' },
            ],
          },
          {
            title: 'Shared state across concurrent requests',
            note: 'Each thread plays one client hitting the API at the same time. Arc shares the store, Mutex serialises writes, and every id is unique, which is the guarantee axum’s State<Arc<Mutex<..>>> gives you.',
            code: r`use std::sync::{Arc, Mutex};
use std::thread;

#[derive(Default)]
struct Store { next: u64, items: Vec<(u64, String)> }

fn create(store: &Mutex<Store>, title: String) -> u64 {
    let mut st = store.lock().unwrap();   // one request at a time in here
    st.next += 1;
    let id = st.next;
    st.items.push((id, title));
    id
}

fn main() {
    let store = Arc::new(Mutex::new(Store::default()));
    let mut clients = Vec::new();
    for c in 0..4 {
        let store = Arc::clone(&store);
        clients.push(thread::spawn(move || {
            (0..25).map(|i| create(&store, format!("client {c} todo {i}"))).collect::<Vec<u64>>()
        }));
    }
    let mut ids: Vec<u64> = clients.into_iter().flat_map(|h| h.join().unwrap()).collect();
    ids.sort();
    ids.dedup();
    let st = store.lock().unwrap();
    println!("{} todos created, {} unique ids, last id {}", st.items.len(), ids.len(), st.next);
}`,
            output: r`100 todos created, 100 unique ids, last id 100`,
            experiments: [
              { label: 'Give each client its own store', find: 'let store = Arc::clone(&store);', replace: 'let store = Arc::new(Mutex::new(Store::default()));', explain: 'It compiles, but each client now writes to a private store: main’s store stays empty and every client hands out ids 1 to 25. Sharing means cloning one Arc, not creating new state per request.' },
              { label: 'Pass the Store without Arc', find: 'let store = Arc::clone(&store);', replace: 'let store = &store;', explain: 'Spawned threads may outlive main’s locals, so borrowing store needs a \'static lifetime the reference doesn’t have (E0597/E0373). Arc gives each thread its own owning handle.' },
            ],
          },
        ],
        remember: [
          'Handlers are async fns; extractors come from the types',
          'State<Arc<..>> shares data between requests',
          'An error enum + IntoResponse makes ? return HTTP errors',
          'Keep logic in plain functions; test without a server',
        ],
        mistake: {
          bad: r`async fn handler(State(s): State<AppState>) -> String {
    let guard = s.lock().unwrap();
    let data = fetch_remote().await;   // std MutexGuard held across .await
    format!("{} {}", guard.len(), data)
}`,
          why: 'A std MutexGuard isn’t Send, so axum rejects the handler, and even when allowed, holding a lock while waiting blocks every other request.',
          fix: r`let len = { s.lock().unwrap().len() };   // lock, read, unlock
let data = fetch_remote().await;
format!("{len} {data}")`,
        },
        quiz: {
          q: 'How does an axum handler get the JSON body of a request?',
          options: ['It reads the socket by hand', 'It declares a Json<T> parameter, and axum deserialises the body into T', 'Through a global variable', 'From std::env::args'],
          answer: 1,
          why: 'Extractors are chosen by type. Json<T> uses serde to parse the body, and a parse failure becomes an error response before your code even runs.',
        },
      },
      {
        id: 'proj-jobqueue',
        title: 'Project: a concurrent job queue & scraper',
        tag: 'intermediate+ · threads, channels, retries, async',
        official: 'https://doc.rust-lang.org/book/ch16-02-message-passing.html',
        intro: 'Build a worker pool that processes jobs in parallel: fetch pages, resize images, send emails. You will use channels to hand out work, collect results, retry failures, and shut down cleanly. Then you’ll see how the same design looks with tokio for thousands of network requests (a concurrent web scraper).',
        points: [
          'Goal: N workers pull jobs from a shared queue, report results, retry failures up to a limit, and exit when the queue closes.',
          'A channel is the queue; dropping every sender is the shutdown signal.',
          'Results come back on a second channel, tagged with the job id so order doesn’t matter.',
          'Retries: a failed job is re-queued with an attempt counter, and given up after a limit.',
          'For network-bound work, async (tokio + reqwest) with a semaphore scales to thousands of requests on a few threads.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Grow the queue one feature at a time.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Spawn 4 threads that each print a message; join them', 'thread::spawn, JoinHandle'],
                ['2', 'Send jobs over an mpsc channel shared with `Arc<Mutex<Receiver>>`', 'channels, Arc, Mutex'],
                ['3', 'Return results on a second channel; collect and sort them', 'multiple producers'],
                ['4', 'Add failures and retries with an attempt counter', 'enums, re-queueing'],
                ['5', 'Clean shutdown: drop senders, join workers, print a summary', 'Drop as a signal'],
                ['6', 'Port the fetch step to tokio + reqwest with a Semaphore limit', 'async, backpressure'],
              ],
            },
          },
          {
            h: 'The async scraper version',
            text: ['For I/O-bound work like HTTP, async tasks are cheaper than threads. A semaphore caps how many requests run at once so you don’t overwhelm the site (and be polite: respect robots.txt and rate limits).'],
            run: false,
            code: r`// Cargo.toml: tokio = { version = "1", features = ["full"] }, reqwest = "0.12"
use std::sync::Arc;
use tokio::sync::Semaphore;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let urls = vec!["https://example.com", "https://www.rust-lang.org", "https://docs.rs"];
    let client = reqwest::Client::new();
    let limit = Arc::new(Semaphore::new(2));   // at most 2 requests in flight

    let mut tasks = tokio::task::JoinSet::new();
    for url in urls {
        let (client, limit) = (client.clone(), Arc::clone(&limit));
        tasks.spawn(async move {
            let _permit = limit.acquire().await.unwrap();
            let body = client.get(url).send().await?.text().await?;
            Ok::<_, reqwest::Error>((url, body.len()))
        });
    }
    while let Some(res) = tasks.join_next().await {
        match res? {
            Ok((url, len)) => println!("{url}: {len} bytes"),
            Err(e) => println!("failed: {e}"),
        }
    }
    Ok(())
}`,
          },
          {
            h: 'Stretch goals',
            text: [
              'Swap std channels for crossbeam-channel (multi-consumer, faster). Add exponential backoff between retries. Persist the queue to disk so jobs survive a restart. Add per-domain rate limits to the scraper and parse links with the scraper crate to crawl one level deep. Report progress with the indicatif crate. Compare rayon’s `par_iter()` for CPU-bound jobs.',
            ],
          },
        ],
        examples: [
          {
            title: 'A worker pool with retries',
            note: 'Jobs whose id is divisible by 4 fail on their first attempt and succeed on retry; job 7 always fails and is given up after 3 attempts. Results are sorted because threads finish in any order.',
            code: r`use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::thread;

#[derive(Debug, Clone)]
struct Job { id: u32, attempt: u32 }

#[derive(Debug)]
enum Outcome { Done { id: u32, value: u32, attempts: u32 }, GaveUp { id: u32 } }

const MAX_ATTEMPTS: u32 = 3;

fn process(job: &Job) -> Result<u32, String> {
    if job.id == 7 || (job.id % 4 == 0 && job.attempt == 1) {
        Err(format!("job {} failed on attempt {}", job.id, job.attempt))
    } else {
        Ok(job.id * job.id)
    }
}

fn main() {
    let (job_tx, job_rx) = channel::<Job>();
    let (out_tx, out_rx) = channel::<Outcome>();
    let job_rx = Arc::new(Mutex::new(job_rx));
    let pending = Arc::new(Mutex::new(0u32)); // jobs not yet finished
    let job_tx = Arc::new(Mutex::new(Some(job_tx)));

    let submit = |tx: &Arc<Mutex<Option<Sender<Job>>>>, job: Job| {
        if let Some(s) = tx.lock().unwrap().as_ref() {
            s.send(job).unwrap();
        }
    };

    for id in 1..=8 {
        *pending.lock().unwrap() += 1;
        submit(&job_tx, Job { id, attempt: 1 });
    }

    let mut workers = Vec::new();
    for _ in 0..3 {
        let (rx, out, tx, pending) = (Arc::clone(&job_rx), out_tx.clone(), Arc::clone(&job_tx), Arc::clone(&pending));
        workers.push(thread::spawn(move || loop {
            let next = rx.lock().unwrap().recv();
            let Ok(job) = next else { break };
            let finished = match process(&job) {
                Ok(value) => { out.send(Outcome::Done { id: job.id, value, attempts: job.attempt }).unwrap(); true }
                Err(_) if job.attempt < MAX_ATTEMPTS => {
                    submit(&tx, Job { id: job.id, attempt: job.attempt + 1 });
                    false
                }
                Err(_) => { out.send(Outcome::GaveUp { id: job.id }).unwrap(); true }
            };
            if finished {
                let mut p = pending.lock().unwrap();
                *p -= 1;
                if *p == 0 {
                    tx.lock().unwrap().take(); // last job done: close the queue
                }
            }
        }));
    }
    drop(out_tx);

    let mut results: Vec<Outcome> = out_rx.iter().collect();
    for w in workers {
        w.join().unwrap();
    }
    results.sort_by_key(|o| match o { Outcome::Done { id, .. } | Outcome::GaveUp { id } => *id });
    for r in &results {
        println!("{r:?}");
    }
    let done = results.iter().filter(|o| matches!(o, Outcome::Done { .. })).count();
    println!("{done} done, {} gave up", results.len() - done);
}`,
            output: r`Done { id: 1, value: 1, attempts: 1 }
Done { id: 2, value: 4, attempts: 1 }
Done { id: 3, value: 9, attempts: 1 }
Done { id: 4, value: 16, attempts: 2 }
Done { id: 5, value: 25, attempts: 1 }
Done { id: 6, value: 36, attempts: 1 }
GaveUp { id: 7 }
Done { id: 8, value: 64, attempts: 2 }
7 done, 1 gave up`,
            experiments: [
              { label: 'Allow only one attempt', find: 'const MAX_ATTEMPTS: u32 = 3;', replace: 'const MAX_ATTEMPTS: u32 = 1;', explain: 'Now jobs 4 and 8 give up on their first failure, along with 7: retries were what rescued them.' },
              { label: 'Use eight workers', find: 'for _ in 0..3 {', replace: 'for _ in 0..8 {', explain: 'The report is identical: results are tagged with ids and sorted, so the number of workers changes speed, not output. (Careful elsewhere: if main kept a clone of out_tx without dropping it, out_rx.iter() would wait forever.)' },
            ],
          },
          {
            title: 'A simulated concurrent scraper',
            note: 'Threads “fetch” pages from a fake web (a HashMap), extract links, and a coordinator crawls breadth-first without visiting a page twice. The real version swaps the HashMap for HTTP requests.',
            code: r`use std::collections::{BTreeSet, HashMap, HashSet};
use std::sync::Arc;
use std::thread;

fn fake_web() -> HashMap<&'static str, &'static str> {
    HashMap::from([
        ("/", "welcome <a href=/docs> <a href=/blog>"),
        ("/docs", "docs <a href=/docs/intro> <a href=/>"),
        ("/docs/intro", "intro <a href=/docs>"),
        ("/blog", "blog <a href=/blog/rust> <a href=/missing>"),
        ("/blog/rust", "why rust <a href=/>"),
    ])
}

fn links(body: &str) -> Vec<String> {
    body.split("<a href=").skip(1).filter_map(|s| s.split('>').next()).map(|s| s.to_string()).collect()
}

fn main() {
    let web = Arc::new(fake_web());
    let mut seen: HashSet<String> = HashSet::from(["/".to_string()]);
    let mut frontier = vec!["/".to_string()];
    let mut depth = 0;

    while !frontier.is_empty() {
        // Fetch the whole frontier in parallel, one thread per page.
        let handles: Vec<_> = frontier.drain(..).map(|url| {
            let web = Arc::clone(&web);
            thread::spawn(move || {
                let body = web.get(url.as_str()).copied();
                (url, body.map(links))
            })
        }).collect();

        let mut found = BTreeSet::new();
        for h in handles {
            let (url, result) = h.join().unwrap();
            match result {
                Some(ls) => { println!("depth {depth}: {url} -> {} links", ls.len()); found.extend(ls); }
                None => println!("depth {depth}: {url} -> 404"),
            }
        }
        frontier = found.into_iter().filter(|l| seen.insert(l.clone())).collect();
        frontier.sort();
        depth += 1;
    }
    let mut all: Vec<_> = seen.into_iter().collect();
    all.sort();
    println!("visited {} urls: {all:?}", all.len());
}`,
            output: r`depth 0: / -> 2 links
depth 1: /blog -> 2 links
depth 1: /docs -> 2 links
depth 2: /blog/rust -> 1 links
depth 2: /docs/intro -> 1 links
depth 2: /missing -> 404
visited 6 urls: ["/", "/blog", "/blog/rust", "/docs", "/docs/intro", "/missing"]`,
            experiments: [
              { label: 'Limit the crawl depth', find: 'while !frontier.is_empty() {', replace: 'while !frontier.is_empty() && depth < 1 {', explain: 'Only / is fetched. Its links are still recorded as seen, but never fetched. A depth limit, plus the visited set (pages link back to /), is what keeps a real crawler from running forever.' },
              { label: 'Share the web with Rc', find: 'let web = Arc::new(fake_web());', replace: 'let web = std::rc::Rc::new(fake_web());', explain: 'Arc::clone(&web) now gets an Rc, a type mismatch, and Rc couldn’t be sent to the threads anyway: it isn’t Send.' },
            ],
          },
        ],
        remember: [
          'Channel = queue; dropping all senders = shutdown',
          'Tag results with ids; sort when order matters',
          'Retries need an attempt counter and a limit',
          'I/O-bound at scale → tokio + Semaphore',
        ],
        mistake: {
          bad: r`let rx = rx.lock().unwrap();       // guard lives for the whole loop
for job in rx.iter() { process(job); }  // other workers can never receive`,
          why: 'The MutexGuard is held for the entire loop, so only one worker ever gets jobs: the pool silently runs single-threaded.',
          fix: r`loop {
    let job = rx.lock().unwrap().recv();   // lock only while receiving
    let Ok(job) = job else { break };
    process(job);
}`,
        },
        quiz: {
          q: 'How do workers looping on recv() learn that there are no more jobs?',
          options: ['A special STOP job is required', 'recv() returns Err once every Sender has been dropped', 'They poll a global boolean', 'The channel times out after one second'],
          answer: 1,
          why: 'When all senders are gone and the queue is empty, recv() returns Err(RecvError), which the loop treats as “shut down”. A STOP message also works but is easy to get wrong with many workers.',
        },
      },
      {
        id: 'proj-interpreter',
        title: 'Project: a tiny interpreter',
        tag: 'advanced · enums, Box, recursion, parsing',
        official: 'https://craftinginterpreters.com/',
        intro: 'Write a small language: arithmetic with variables (`let x = 2 * (3 + 4)`), evaluated line by line. It is the classic project for learning enums, `Box`, recursion, pattern matching and error handling, and Rust is a superb language for it. Many real interpreters, compilers and query engines are written exactly this way.',
        points: [
          'Pipeline: source text → tokens (lexer) → syntax tree (parser) → value (evaluator).',
          'Tokens and the AST are enums; recursive AST nodes hold their children in `Box`.',
          'A recursive-descent parser has one function per precedence level: expression → term → factor.',
          'The evaluator is one `match` over the AST, with a `HashMap` for variables.',
          'Every stage returns `Result` with a helpful message instead of panicking.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Each step is testable on its own.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Lexer: turn "2*(x+1)" into [Num(2), Star, LParen, Ident("x"), …]', 'chars().peekable(), enums'],
                ['2', 'AST enum: Num, Var, Neg, Bin(op, Box, Box)', 'Box for recursion'],
                ['3', 'Parser with precedence: expr = term (+|- term)*', 'recursion, slices, Result'],
                ['4', 'Evaluator with an environment HashMap', 'match, HashMap'],
                ['5', 'Statements: `let name = expr` and bare expressions', 'enums, ownership of env'],
                ['6', 'A REPL reading stdin line by line; good error messages', 'BufRead, Display'],
              ],
            },
          },
          {
            h: 'Why Box?',
            text: [
              'An enum’s size is the size of its largest variant. If `Expr::Bin` contained two `Expr`s directly, the size of `Expr` would include itself, which is infinite (error E0072). `Box<Expr>` is a fixed-size pointer to a heap-allocated child, so the enum has a known size and trees can be any depth.',
            ],
          },
          {
            h: 'Stretch goals',
            text: [
              'Add comparison operators and booleans, `if` expressions, functions with closures (the environment becomes a chain of scopes), and strings. Then compile the AST to bytecode for a small stack machine and compare speed. Crates to look at later: logos (lexers), nom or chumsky (parser combinators), and the book Crafting Interpreters (its first half translates nicely to Rust).',
            ],
          },
        ],
        examples: [
          {
            title: 'Lexer, parser and evaluator',
            note: 'About 100 lines for a working calculator language with variables, precedence, unary minus, parentheses and real error messages.',
            code: r`use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq)]
enum Tok { Num(f64), Ident(String), Op(char), LParen, RParen, Let, Eq }

fn lex(src: &str) -> Result<Vec<Tok>, String> {
    let mut out = Vec::new();
    let mut it = src.chars().peekable();
    while let Some(&c) = it.peek() {
        match c {
            ' ' => { it.next(); }
            '0'..='9' | '.' => {
                let mut s = String::new();
                while let Some(&d) = it.peek() {
                    if d.is_ascii_digit() || d == '.' { s.push(d); it.next(); } else { break; }
                }
                out.push(Tok::Num(s.parse().map_err(|_| format!("bad number {s:?}"))?));
            }
            'a'..='z' | 'A'..='Z' | '_' => {
                let mut s = String::new();
                while let Some(&d) = it.peek() {
                    if d.is_alphanumeric() || d == '_' { s.push(d); it.next(); } else { break; }
                }
                out.push(if s == "let" { Tok::Let } else { Tok::Ident(s) });
            }
            '+' | '-' | '*' | '/' => { out.push(Tok::Op(c)); it.next(); }
            '(' => { out.push(Tok::LParen); it.next(); }
            ')' => { out.push(Tok::RParen); it.next(); }
            '=' => { out.push(Tok::Eq); it.next(); }
            other => return Err(format!("unexpected character {other:?}")),
        }
    }
    Ok(out)
}

#[derive(Debug)]
enum Expr { Num(f64), Var(String), Neg(Box<Expr>), Bin(char, Box<Expr>, Box<Expr>) }

struct Parser { toks: Vec<Tok>, pos: usize }

impl Parser {
    fn peek(&self) -> Option<&Tok> { self.toks.get(self.pos) }
    fn next(&mut self) -> Option<Tok> { let t = self.toks.get(self.pos).cloned(); self.pos += 1; t }

    // expr = term (('+' | '-') term)*
    fn expr(&mut self) -> Result<Expr, String> {
        let mut left = self.term()?;
        while let Some(Tok::Op(op @ ('+' | '-'))) = self.peek().cloned() {
            self.next();
            left = Expr::Bin(op, Box::new(left), Box::new(self.term()?));
        }
        Ok(left)
    }
    // term = factor (('*' | '/') factor)*
    fn term(&mut self) -> Result<Expr, String> {
        let mut left = self.factor()?;
        while let Some(Tok::Op(op @ ('*' | '/'))) = self.peek().cloned() {
            self.next();
            left = Expr::Bin(op, Box::new(left), Box::new(self.factor()?));
        }
        Ok(left)
    }
    // factor = number | name | '-' factor | '(' expr ')'
    fn factor(&mut self) -> Result<Expr, String> {
        match self.next() {
            Some(Tok::Num(n)) => Ok(Expr::Num(n)),
            Some(Tok::Ident(name)) => Ok(Expr::Var(name)),
            Some(Tok::Op('-')) => Ok(Expr::Neg(Box::new(self.factor()?))),
            Some(Tok::LParen) => {
                let e = self.expr()?;
                match self.next() {
                    Some(Tok::RParen) => Ok(e),
                    _ => Err("expected ')'".into()),
                }
            }
            other => Err(format!("unexpected {other:?}")),
        }
    }
}

fn eval(e: &Expr, env: &HashMap<String, f64>) -> Result<f64, String> {
    Ok(match e {
        Expr::Num(n) => *n,
        Expr::Var(v) => *env.get(v).ok_or(format!("unknown variable {v:?}"))?,
        Expr::Neg(x) => -eval(x, env)?,
        Expr::Bin(op, a, b) => {
            let (a, b) = (eval(a, env)?, eval(b, env)?);
            match op {
                '+' => a + b,
                '-' => a - b,
                '*' => a * b,
                '/' if b == 0.0 => return Err("division by zero".into()),
                '/' => a / b,
                _ => unreachable!(),
            }
        }
    })
}

fn run_line(line: &str, env: &mut HashMap<String, f64>) -> Result<String, String> {
    let toks = lex(line)?;
    if let [Tok::Let, Tok::Ident(name), Tok::Eq, ..] = toks.as_slice() {
        let name = name.clone();
        let mut p = Parser { toks: toks[3..].to_vec(), pos: 0 };
        let v = eval(&p.expr()?, env)?;
        env.insert(name.clone(), v);
        return Ok(format!("{name} = {v}"));
    }
    let mut p = Parser { toks, pos: 0 };
    let e = p.expr()?;
    if p.pos < p.toks.len() {
        return Err(format!("unexpected {:?}", p.toks[p.pos]));
    }
    Ok(eval(&e, env)?.to_string())
}

fn main() {
    let program = ["1 + 2 * 3", "(1 + 2) * 3", "let r = 2.5", "let area = 3.14159 * r * r", "area / -2", "x + 1", "4 / (2 - 2)", "2 $ 3", "(1 + 2"];
    let mut env = HashMap::new();
    for line in program {
        match run_line(line, &mut env) {
            Ok(v) => println!("> {line:<26} {v}"),
            Err(e) => println!("> {line:<26} error: {e}"),
        }
    }
}`,
            output: r`> 1 + 2 * 3                  7
> (1 + 2) * 3                9
> let r = 2.5                r = 2.5
> let area = 3.14159 * r * r area = 19.6349375
> area / -2                  -9.81746875
> x + 1                      error: unknown variable "x"
> 4 / (2 - 2)                error: division by zero
> 2 $ 3                      error: unexpected character '$'
> (1 + 2                     error: expected ')'`,
            experiments: [
              { label: 'Store children without Box', find: 'Bin(char, Box<Expr>, Box<Expr>) }', replace: 'Bin(char, Expr, Expr) }', explain: 'Expr would contain itself, so its size would be infinite (E0072: recursive type has infinite size). Box gives each child a fixed-size pointer.' },
              { label: 'Swap the precedence levels', find: 'let mut left = self.term()?;\n        while let Some(Tok::Op(op @ (\'+\' | \'-\'))) = self.peek().cloned() {\n            self.next();\n            left = Expr::Bin(op, Box::new(left), Box::new(self.term()?));', replace: 'let mut left = self.term()?;\n        while let Some(Tok::Op(op @ (\'+\' | \'-\'))) = self.peek().cloned() {\n            self.next();\n            left = Expr::Bin(op, Box::new(left), Box::new(self.factor()?));', explain: 'Now the right side of + is only a factor, so 1 + 2 * 3 parses as (1 + 2) and then stops at *: the leftover token is reported as an error. Precedence lives in which function calls which.' },
            ],
          },
          {
            title: 'Pretty-printing and folding the AST',
            note: 'Two more passes over the same tree: print it back with explicit parentheses, and simplify constant sub-expressions at “compile time”. Both are just recursive matches.',
            code: r`#[derive(Debug, Clone, PartialEq)]
enum Expr { Num(f64), Var(&'static str), Bin(char, Box<Expr>, Box<Expr>) }

use Expr::*;

fn bin(op: char, a: Expr, b: Expr) -> Expr { Bin(op, Box::new(a), Box::new(b)) }

fn show(e: &Expr) -> String {
    match e {
        Num(n) => n.to_string(),
        Var(v) => v.to_string(),
        Bin(op, a, b) => format!("({} {op} {})", show(a), show(b)),
    }
}

// Constant folding: evaluate any sub-tree that has no variables.
fn fold(e: Expr) -> Expr {
    match e {
        Bin(op, a, b) => match (fold(*a), fold(*b)) {
            (Num(x), Num(y)) => Num(match op { '+' => x + y, '-' => x - y, '*' => x * y, _ => x / y }),
            (a, Num(z)) | (Num(z), a) if op == '*' && z == 1.0 => a, // e * 1 = e
            (a, b) => Bin(op, Box::new(a), Box::new(b)),
        },
        other => other,
    }
}

fn depth(e: &Expr) -> usize {
    match e {
        Bin(_, a, b) => 1 + depth(a).max(depth(b)),
        _ => 1,
    }
}

fn main() {
    // (2 * 3 + 4) * x * (10 / 10)
    let e = bin('*', bin('*', bin('+', bin('*', Num(2.0), Num(3.0)), Num(4.0)), Var("x")), bin('/', Num(10.0), Num(10.0)));
    println!("before: {}  (depth {})", show(&e), depth(&e));
    let f = fold(e.clone());
    println!("after:  {}  (depth {})", show(&f), depth(&f));
    println!("changed: {}", e != f);
}`,
            output: r`before: ((((2 * 3) + 4) * x) * (10 / 10))  (depth 5)
after:  (10 * x)  (depth 2)
changed: true`,
            experiments: [
              { label: 'Remove the x * 1 rule', find: "            (a, Num(z)) | (Num(z), a) if op == '*' && z == 1.0 => a, // e * 1 = e\n", replace: '', explain: 'Folding still computes 2*3+4 = 10 and 10/10 = 1, but leaves the useless * 1 in place. Optimisers are collections of small rules like this one.' },
              { label: 'Use a moved child again', find: "            (a, b) => Bin(op, Box::new(a), Box::new(b)),", replace: "            (a, b) => Bin(op, Box::new(a), Box::new(b.clone())),\n            _ => fold(e),", explain: 'e was moved apart in the outer match (its Box children were moved out), so it can’t be used again (E0382). Ownership makes tree rewrites explicit about what they consume.' },
            ],
          },
        ],
        remember: [
          'Lex → parse → evaluate, each returning Result',
          'Recursive enums need Box',
          'One parser function per precedence level',
          'Every pass over the tree is a recursive match',
        ],
        mistake: {
          bad: r`enum Expr { Num(f64), Add(Expr, Expr) }   // E0072`,
          why: 'A recursive enum stored inline would need infinite size. The compiler suggests inserting indirection.',
          fix: r`enum Expr { Num(f64), Add(Box<Expr>, Box<Expr>) }`,
        },
        quiz: {
          q: 'In a recursive-descent parser, how is “* binds tighter than +” expressed?',
          options: ['With a precedence table at runtime', 'The + level calls the * level for its operands', 'By sorting the tokens', 'It can’t be expressed'],
          answer: 1,
          why: 'expr() parses terms separated by + and -, and term() parses factors separated by * and /. Since term() runs first for each operand, multiplication groups first.',
        },
      },
      {
        id: 'proj-wasm',
        title: 'Project: a WebAssembly module',
        tag: 'intermediate+ · wasm-bindgen, wasm-pack, pure cores',
        official: 'https://rustwasm.github.io/docs/book/',
        intro: 'Compile Rust to WebAssembly and call it from JavaScript in the browser. The project is Conway’s Game of Life: the simulation runs in Rust, the page draws it. You will learn the WASM toolchain, what can cross the JS/Rust boundary cheaply, and why a pure, well-tested core is the key to good WASM.',
        points: [
          'Goal: a `Universe` type in Rust, exported to JS with `#[wasm_bindgen]`, ticking and rendering a grid at 60 fps.',
          'Toolchain: `rustup target add wasm32-unknown-unknown`, `cargo install wasm-pack`, then `wasm-pack build --target web`.',
          'Crossing the boundary has a cost: pass numbers and byte buffers, not thousands of small objects.',
          'Keep the core pure (no DOM, no I/O) so it can be tested natively with `cargo test`.',
          'The output is a `.wasm` file plus generated JS glue you import like any ES module.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['From empty crate to a running page.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', '`cargo new --lib life`; set `crate-type = ["cdylib", "rlib"]`', 'library crates'],
                ['2', 'Write the pure `Universe` (tick, get cell) and test it natively', 'Vec<u8>, indexing, tests'],
                ['3', 'Add wasm-bindgen and annotate the public API', 'attributes, exports'],
                ['4', '`wasm-pack build --target web`', 'targets, toolchain'],
                ['5', 'Load it from index.html and draw on a canvas each frame', 'JS interop'],
                ['6', 'Read cells directly from WASM memory instead of calling get() per cell', 'performance, memory views'],
              ],
            },
          },
          {
            h: 'Cargo.toml and the exported API',
            text: ['The wrapper is thin: the real logic is the same `Universe` as in the example below.'],
            run: false,
            code: r`// Cargo.toml
// [lib] crate-type = ["cdylib", "rlib"]
// [dependencies] wasm-bindgen = "0.2"

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Life { inner: Universe }   // Universe = the pure core

#[wasm_bindgen]
impl Life {
    #[wasm_bindgen(constructor)]
    pub fn new(w: u32, h: u32) -> Life { Life { inner: Universe::glider(w, h) } }
    pub fn tick(&mut self) { self.inner.tick(); }
    pub fn cells_ptr(&self) -> *const u8 { self.inner.cells.as_ptr() }  // zero-copy view for JS
    pub fn render(&self) -> String { self.inner.to_string() }
}`,
          },
          {
            h: 'Using it from JavaScript',
            text: ['wasm-pack generates `pkg/life.js`. Import it, initialise once, and call methods like a normal class.'],
            lang: 'javascript',
            code: r`import init, { Life } from "./pkg/life.js";

const wasm = await init();
const life = new Life(32, 32);
const pre = document.getElementById("board");

function frame() {
  life.tick();
  pre.textContent = life.render();
  // Faster: new Uint8Array(wasm.memory.buffer, life.cells_ptr(), 32 * 32)
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);`,
          },
          {
            h: 'Stretch goals',
            text: [
              'Draw on a canvas from the shared memory view instead of strings. Let users click to toggle cells. Use the web-sys crate to touch the DOM from Rust directly. Try a Rust front-end framework (Leptos or Yew). Run the same module server-side in an edge runtime or with wasmtime. Measure the `.wasm` size and shrink it with `opt-level = "z"` and wasm-opt.',
            ],
          },
        ],
        examples: [
          {
            title: 'The pure core: Game of Life',
            note: 'This is the exact code the WASM wrapper calls. A glider moves one cell diagonally every four generations; the grid wraps around at the edges.',
            code: r`use std::fmt;

pub struct Universe { w: usize, h: usize, cells: Vec<u8> } // 1 = alive

impl Universe {
    pub fn glider(w: usize, h: usize) -> Universe {
        let mut u = Universe { w, h, cells: vec![0; w * h] };
        for (r, c) in [(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)] {
            let i = u.idx(r, c);
            u.cells[i] = 1;
        }
        u
    }

    fn idx(&self, r: usize, c: usize) -> usize { r * self.w + c }

    fn live_neighbours(&self, r: usize, c: usize) -> u8 {
        let mut n = 0;
        for dr in [self.h - 1, 0, 1] {
            for dc in [self.w - 1, 0, 1] {
                if dr == 0 && dc == 0 { continue; }
                let (rr, cc) = ((r + dr) % self.h, (c + dc) % self.w);
                n += self.cells[self.idx(rr, cc)];
            }
        }
        n
    }

    pub fn tick(&mut self) {
        let mut next = self.cells.clone();
        for r in 0..self.h {
            for c in 0..self.w {
                let alive = self.cells[self.idx(r, c)] == 1;
                next[self.idx(r, c)] = match (alive, self.live_neighbours(r, c)) {
                    (true, 2) | (true, 3) | (false, 3) => 1,
                    _ => 0,
                };
            }
        }
        self.cells = next;
    }

    pub fn population(&self) -> usize { self.cells.iter().filter(|&&c| c == 1).count() }
}

impl fmt::Display for Universe {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for row in self.cells.chunks(self.w) {
            let line: String = row.iter().map(|&c| if c == 1 { '#' } else { '.' }).collect();
            writeln!(f, "{line}")?;
        }
        Ok(())
    }
}

fn main() {
    let mut u = Universe::glider(6, 6);
    print!("generation 0 (population {}):\n{u}", u.population());
    for _ in 0..4 {
        u.tick();
    }
    print!("generation 4 (population {}):\n{u}", u.population());
}`,
            output: r`generation 0 (population 5):
.#....
..#...
###...
......
......
......
generation 4 (population 5):
......
..#...
...#..
.###..
......
......`,
            experiments: [
              { label: 'Let lonely cells survive', find: '(true, 2) | (true, 3) | (false, 3) => 1,', replace: '(true, 1) | (true, 2) | (true, 3) | (false, 3) => 1,', explain: 'Changing one rule changes the whole universe: the glider no longer keeps its shape and the population grows. The pure core makes rule experiments like this easy to test.' },
              { label: 'Forget the wrap-around', find: 'let (rr, cc) = ((r + dr) % self.h, (c + dc) % self.w);', replace: 'let (rr, cc) = (r + dr, c + dc);', explain: 'Without % the neighbour index runs off the end of the Vec, and Rust stops with an index-out-of-bounds panic. In C this would quietly read other memory; in WASM it would read whatever is next in linear memory.' },
            ],
          },
          {
            title: 'Designing a cheap boundary',
            note: 'Calling across the JS/WASM boundary per cell is slow; handing over one flat buffer is fast. This compares the number of crossings for each design, and packs cells into bits to shrink the buffer 8x.',
            code: r`fn pack_bits(cells: &[u8]) -> Vec<u8> {
    cells.chunks(8).map(|chunk| {
        chunk.iter().enumerate().fold(0u8, |byte, (i, &c)| byte | (c << i))
    }).collect()
}

fn unpack_bits(bytes: &[u8], len: usize) -> Vec<u8> {
    (0..len).map(|i| (bytes[i / 8] >> (i % 8)) & 1).collect()
}

fn main() {
    let (w, h) = (64, 64);
    let cells: Vec<u8> = (0..w * h).map(|i| ((i * 7 + i / 3) % 5 == 0) as u8).collect();

    println!("design A: get(r, c) per cell -> {} calls per frame", w * h);
    println!("design B: one pointer + length -> 1 call per frame, {} bytes viewed", cells.len());

    let packed = pack_bits(&cells);
    println!("design C: bit-packed -> 1 call, {} bytes ({}x smaller)", packed.len(), cells.len() / packed.len());

    let back = unpack_bits(&packed, cells.len());
    println!("round trip ok: {}", back == cells);
    println!("first byte {:08b} = cells {:?}", packed[0], &cells[..8]);
}`,
            output: r`design A: get(r, c) per cell -> 4096 calls per frame
design B: one pointer + length -> 1 call per frame, 4096 bytes viewed
design C: bit-packed -> 1 call, 512 bytes (8x smaller)
round trip ok: true
first byte 00000001 = cells [1, 0, 0, 0, 0, 0, 0, 0]`,
            experiments: [
              { label: 'Shift into the wrong bit', find: 'byte | (c << i)', replace: 'byte | (c << (7 - i))', explain: 'Packing now stores bits in the opposite order from unpacking, so the round trip fails. Both sides of a boundary must agree on the layout, which is why the format belongs in one shared Rust function.' },
              { label: 'Shift a u8 by 8', find: '(0..len).map(|i| (bytes[i / 8] >> (i % 8)) & 1)', replace: '(0..len).map(|i| (bytes[i / 8] >> 8) & 1)', explain: 'Shifting a u8 by 8 or more is an overflow. Rust catches the constant case at compile time (an error-by-default lint) rather than producing a platform-specific result.' },
            ],
          },
        ],
        remember: [
          'wasm32-unknown-unknown + wasm-pack + wasm-bindgen',
          'Keep the core pure; test it natively',
          'Cross the boundary rarely, with flat buffers',
          'cdylib crate type for the .wasm output',
        ],
        mistake: {
          bad: r`#[wasm_bindgen]
pub fn get_cell(r: u32, c: u32) -> u8 { /* ... */ }
// JS: for every cell, every frame -> 4096 boundary calls`,
          why: 'Each call across the JS/WASM boundary has overhead. Thousands per frame can cost more than the simulation itself.',
          fix: r`#[wasm_bindgen]
pub fn cells_ptr(&self) -> *const u8 { self.cells.as_ptr() }
// JS: new Uint8Array(wasm.memory.buffer, ptr, w * h)  -> one call`,
        },
        quiz: {
          q: 'Why keep the Game of Life logic free of wasm-bindgen and DOM code?',
          options: ['WASM can’t run loops', 'So it can be tested natively with cargo test and reused elsewhere', 'wasm-bindgen is slow', 'Browsers forbid it'],
          answer: 1,
          why: 'A pure core runs anywhere: in unit tests, a CLI, a server, or WASM. The thin wrapper is the only part tied to the browser.',
        },
      },
      {
        id: 'proj-embedded',
        title: 'Project: embedded-style firmware core',
        tag: 'advanced · no_std thinking, bit fields, ring buffers, state machines',
        official: 'https://docs.rust-embedded.org/book/',
        intro: 'Microcontrollers have kilobytes of RAM, no operating system and often no heap. Embedded Rust (`no_std`) handles this well: zero-cost abstractions, no runtime, and the type system catching hardware misuse. This project builds the core of a firmware: register bit manipulation, a fixed-size ring buffer for serial data, and a debounced button state machine. All of it is heap-free and testable on your PC.',
        points: [
          'Goal: firmware logic that reads a button, debounces it, toggles an LED and logs events to a ring buffer, all without allocation.',
          '`#![no_std]` drops the standard library; `core` (Option, Result, iterators, slices) still works.',
          'Hardware registers are bit fields; Rust’s bit operators and newtypes make them readable and safe.',
          'Fixed-capacity data structures (`[T; N]` with const generics, or the heapless crate) replace `Vec`.',
          'Keep logic in plain functions and state machines so it can be unit-tested on the host.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Develop on your PC first, then move to a board.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Model a GPIO register as a newtype over u32 with set/clear/read bit methods', 'bit ops, newtypes'],
                ['2', 'Write a `RingBuffer<const N: usize>` over an array', 'const generics, no heap'],
                ['3', 'Write a debouncer state machine fed one sample per millisecond', 'enums, match'],
                ['4', 'Test all three on the host with `cargo test`', 'host testing'],
                ['5', 'Create a board project (e.g. Raspberry Pi Pico or an STM32 Nucleo) with `#![no_std]` + `#![no_main]`', 'targets, linker scripts'],
                ['6', 'Wire the core to embedded-hal pins and flash with probe-rs', 'HAL traits, tooling'],
              ],
            },
          },
          {
            h: 'What a real no_std main looks like',
            text: ['On a Cortex-M board with a HAL crate, the core logic from the examples plugs in like this. The HAL types differ per chip; the embedded-hal traits (`OutputPin`, `InputPin`) are shared.'],
            run: false,
            code: r`#![no_std]
#![no_main]

use cortex_m_rt::entry;
use embedded_hal::digital::{InputPin, OutputPin};
use panic_halt as _;   // what to do on panic: halt the CPU

#[entry]
fn main() -> ! {
    let (mut led, mut button, mut delay) = board::init();   // chip-specific HAL setup
    let mut deb = Debouncer::new(5);                          // same type as in the example
    let mut on = false;
    loop {
        if let Some(Edge::Pressed) = deb.feed(button.is_low().unwrap()) {
            on = !on;
            if on { led.set_high().unwrap() } else { led.set_low().unwrap() }
        }
        delay.delay_ms(1);
    }
}`,
          },
          {
            h: 'Tools and stretch goals',
            text: [
              'Tools: probe-rs (flash and debug), defmt (tiny logging), RTIC or Embassy (concurrency on bare metal; Embassy uses async). Stretch goals: drive the ring buffer from a UART interrupt, use typestate pins (an `Output` pin type that can’t be read as input), add a low-power sleep state, or port the same core to an ESP32 with esp-hal.',
            ],
          },
        ],
        examples: [
          {
            title: 'Registers and a heap-free ring buffer',
            note: 'A GPIO register newtype with named bit operations, and a RingBuffer whose capacity is a const generic, so it lives entirely in a fixed array. Nothing here allocates.',
            code: r`#[derive(Clone, Copy, PartialEq, Eq)]
struct Gpio(u32);

impl Gpio {
    fn set(self, pin: u8) -> Gpio { Gpio(self.0 | (1 << pin)) }
    fn clear(self, pin: u8) -> Gpio { Gpio(self.0 & !(1 << pin)) }
    fn toggle(self, pin: u8) -> Gpio { Gpio(self.0 ^ (1 << pin)) }
    fn is_set(self, pin: u8) -> bool { self.0 & (1 << pin) != 0 }
}

struct RingBuffer<const N: usize> {
    buf: [u8; N],
    head: usize,   // next write
    len: usize,
}

impl<const N: usize> RingBuffer<N> {
    const fn new() -> Self { RingBuffer { buf: [0; N], head: 0, len: 0 } }

    fn push(&mut self, b: u8) -> bool {
        let overwrote = self.len == N;
        self.buf[self.head] = b;
        self.head = (self.head + 1) % N;
        if !overwrote { self.len += 1; }
        overwrote
    }

    fn pop(&mut self) -> Option<u8> {
        if self.len == 0 { return None; }
        let tail = (self.head + N - self.len) % N;
        self.len -= 1;
        Some(self.buf[tail])
    }
}

fn main() {
    let led = 5;
    let mut reg = Gpio(0);
    reg = reg.set(led).set(0);
    println!("after set:    {:#010b}", reg.0);
    reg = reg.toggle(led);
    println!("after toggle: {:#010b} led on? {}", reg.0, reg.is_set(led));
    reg = reg.clear(0);
    println!("after clear:  {:#010b}", reg.0);

    let mut uart: RingBuffer<4> = RingBuffer::new();
    for b in b"HELLO" {
        if uart.push(*b) {
            println!("buffer full: oldest byte overwritten by {:?}", *b as char);
        }
    }
    let mut out = String::new();
    while let Some(b) = uart.pop() {
        out.push(b as char);
    }
    println!("drained: {out:?}");
    println!("RingBuffer<4> uses {} bytes, no heap", std::mem::size_of::<RingBuffer<4>>());
}`,
            output: r`after set:    0b00100001
after toggle: 0b00000001 led on? false
after clear:  0b00000000
buffer full: oldest byte overwritten by 'O'
drained: "ELLO"
RingBuffer<4> uses 24 bytes, no heap`,
            experiments: [
              { label: 'Use pin 32 on a 32-bit register', find: 'let led = 5;', replace: 'let led = 32;', explain: 'Shifting a u32 by 32 overflows. Debug builds panic at runtime (attempt to shift left with overflow) instead of silently setting nothing: a classic firmware bug caught early.' },
              { label: 'Make a zero-capacity buffer', find: 'let mut uart: RingBuffer<4> = RingBuffer::new();', replace: 'let mut uart: RingBuffer<0> = RingBuffer::new();', explain: 'With N = 0, push indexes buf[0] in an empty array and panics (and % N would divide by zero next). A real library would reject N = 0 at compile time with a const assertion.' },
            ],
          },
          {
            title: 'A debounced button state machine',
            note: 'Mechanical buttons bounce: one press looks like several flickers. The debouncer only accepts a new state after it has been stable for a number of samples. The input is a recorded trace, one sample per millisecond.',
            code: r`#[derive(Debug, Clone, Copy, PartialEq)]
enum Edge { Pressed, Released }

#[derive(Debug, Clone, Copy, PartialEq)]
enum State { Up, MaybeDown(u8), Down, MaybeUp(u8) }

struct Debouncer { state: State, needed: u8 }

impl Debouncer {
    const fn new(needed: u8) -> Self { Debouncer { state: State::Up, needed } }

    fn feed(&mut self, pressed: bool) -> Option<Edge> {
        let (next, edge) = match (self.state, pressed) {
            (State::Up, true) => (State::MaybeDown(1), None),
            (State::MaybeDown(n), true) if n + 1 >= self.needed => (State::Down, Some(Edge::Pressed)),
            (State::MaybeDown(n), true) => (State::MaybeDown(n + 1), None),
            (State::MaybeDown(_), false) => (State::Up, None),       // it was a bounce
            (State::Down, false) => (State::MaybeUp(1), None),
            (State::MaybeUp(n), false) if n + 1 >= self.needed => (State::Up, Some(Edge::Released)),
            (State::MaybeUp(n), false) => (State::MaybeUp(n + 1), None),
            (State::MaybeUp(_), true) => (State::Down, None),
            (s, _) => (s, None),                                      // stable, nothing to do
        };
        self.state = next;
        edge
    }
}

fn main() {
    // 1 = contact closed. Bouncy press, held, bouncy release, then a short glitch.
    let trace = "0001010111111111110101000000000100000";
    let mut deb = Debouncer::new(3);
    let mut led = false;
    let mut events = Vec::new();
    for (ms, ch) in trace.chars().enumerate() {
        if let Some(edge) = deb.feed(ch == '1') {
            if edge == Edge::Pressed { led = !led; }
            events.push(format!("{ms}ms {edge:?} (led {})", if led { "on" } else { "off" }));
        }
    }
    let raw_edges = trace.as_bytes().windows(2).filter(|w| w[0] != w[1]).count();
    println!("raw signal changes: {raw_edges}");
    for e in &events {
        println!("{e}");
    }
    println!("final state: {:?}", deb.state);
}`,
            output: r`raw signal changes: 12
9ms Pressed (led on)
24ms Released (led on)
final state: Up`,
            experiments: [
              { label: 'No debouncing (needed = 1)', find: 'Debouncer::new(3)', replace: 'Debouncer::new(1)', explain: 'Every flicker now counts as a press or release, so the LED toggles several times for one physical press. That is the bug debouncing exists to fix.' },
              { label: 'Forget the stable catch-all', find: '            (s, _) => (s, None),                                      // stable, nothing to do\n', replace: '', explain: 'The (Up, false) and (Down, true) cases are no longer covered, so the match is not exhaustive (E0004). Matching on (state, input) pairs makes forgotten transitions a compile error.' },
            ],
          },
        ],
        remember: [
          '#![no_std]: core only, no heap by default',
          'Registers are bit fields: |, &, !, ^, <<',
          'Const generics for fixed-capacity buffers',
          'State machines as match on (state, input)',
        ],
        mistake: {
          bad: r`static mut BUTTON_PRESSED: bool = false;
// set in an interrupt handler, read in main: a data race`,
          why: 'An interrupt can fire in the middle of main’s access. static mut makes that undefined behaviour and the compiler can’t help.',
          fix: r`use core::sync::atomic::{AtomicBool, Ordering};
static BUTTON_PRESSED: AtomicBool = AtomicBool::new(false);
// interrupt: BUTTON_PRESSED.store(true, Ordering::Release);
// main:      if BUTTON_PRESSED.swap(false, Ordering::Acquire) { ... }`,
        },
        quiz: {
          q: 'What does #![no_std] remove?',
          options: ['The core library and Option', 'The standard library (heap collections, threads, files), leaving core', 'All generics', 'The borrow checker'],
          answer: 1,
          why: 'core still provides Option, Result, iterators, slices, formatting traits and more. Collections come back with the alloc crate if you set up an allocator, or the heapless crate without one.',
        },
      },
    ],
  },
];
