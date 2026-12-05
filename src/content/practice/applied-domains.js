// Applied domains: desktop GUIs, game development with an ECS, data & ML, and the WASI component model.
// Crate code (egui, Tauri, iced, Bevy, polars, ndarray, candle, burn, cargo-component) is read-only;
// every runnable example simulates the core idea with std only.
const r = String.raw;

export const partsDomains = [
  {
    part: 'Applied domains',
    lessons: [
      {
        id: 'gui-desktop',
        title: 'Desktop GUIs: egui, iced, Tauri & friends',
        tag: 'immediate mode vs retained mode, the Elm architecture, webview shells, choosing a toolkit',
        official: 'https://areweguiyet.com/',
        intro: 'Rust has no single official GUI toolkit, but it has several good ones built on different ideas. egui redraws the whole UI every frame from your state (immediate mode). iced and Relm follow the Elm architecture: messages flow into update, and view describes the UI from read-only state. Tauri puts a web front end in a small native shell with a Rust back end. Once you know these three shapes, every Rust GUI library looks familiar.',
        points: [
          'Immediate mode (egui): each frame you call `ui.button("+")`, and it returns whether it was clicked. No widget objects to keep in sync; great for tools, debug panels and game overlays.',
          'Elm architecture (iced, Relm4): `enum Message`, `update(&mut State, Message)` and `view(&State) -> Element`. Ownership fits perfectly: only update can change state.',
          'Webview shells (Tauri, Dioxus desktop): HTML/CSS/JS or Rust-to-DOM for the UI, Rust commands for the logic. Small binaries compared with Electron, because they use the OS webview.',
          'Declarative native toolkits: Slint (its own markup language, also for embedded), gtk-rs (GNOME), and Xilem/Floem (experimental reactive designs).',
          'Accessibility, IME input and native look are where toolkits differ most. Check them before you commit to one.',
          'Keep logic in plain Rust types with tests; keep the GUI layer thin. Then you can swap toolkits or add a CLI.',
        ],
        deep: [
          {
            h: 'Choosing a toolkit',
            table: {
              head: ['Toolkit', 'Model', 'Best for', 'Watch out for'],
              rows: [
                ['egui / eframe', 'Immediate mode', 'Tools, editors, game overlays, quick apps', 'Not a native look; layout is per frame'],
                ['iced', 'Elm architecture', 'Typed, testable apps; cross-platform', 'API still changes between versions'],
                ['Tauri', 'Webview + Rust commands', 'Teams with web skills; polished UIs', 'Two languages; OS webview differences'],
                ['Slint', 'Declarative markup', 'Embedded and desktop products', 'Licensing: check GPL / royalty-free terms'],
                ['Dioxus', 'React-like, RSX', 'One codebase for web, desktop, mobile', 'Younger ecosystem'],
                ['gtk-rs', 'Retained, GObject', 'Linux and GNOME apps', 'Heavier on Windows and macOS'],
              ],
            },
            text: [],
          },
          {
            h: 'egui: a counter in immediate mode (needs the eframe crate)',
            run: false,
            code: r`use eframe::egui;

struct Counter { count: i32 }

impl eframe::App for Counter {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.heading("Counter");
            ui.horizontal(|ui| {
                if ui.button("-").clicked() { self.count -= 1; }
                ui.label(self.count.to_string());
                if ui.button("+").clicked() { self.count += 1; }
            });
        });
    }
}

fn main() -> eframe::Result {
    eframe::run_native("counter", eframe::NativeOptions::default(),
        Box::new(|_cc| Ok(Box::new(Counter { count: 0 }))))
}`,
            text: [],
          },
          {
            h: 'iced: the same counter in the Elm architecture (needs the iced crate)',
            run: false,
            code: r`use iced::widget::{button, column, text};
use iced::Element;

#[derive(Default)]
struct Counter { count: i32 }

#[derive(Debug, Clone)]
enum Message { Inc, Dec }

impl Counter {
    fn update(&mut self, msg: Message) {
        match msg { Message::Inc => self.count += 1, Message::Dec => self.count -= 1 }
    }
    fn view(&self) -> Element<Message> {
        column![button("+").on_press(Message::Inc), text(self.count), button("-").on_press(Message::Dec)].into()
    }
}

fn main() -> iced::Result { iced::run("counter", Counter::update, Counter::view) }`,
            text: [],
          },
          {
            h: 'Tauri: a Rust command called from JavaScript (needs the tauri crate)',
            run: false,
            code: r`#[tauri::command]
fn word_count(text: String) -> usize {
    text.split_whitespace().count()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![word_count])
        .run(tauri::generate_context!())
        .expect("error while running tauri app");
}

// front end (JavaScript):
//   import { invoke } from "@tauri-apps/api/core";
//   const n = await invoke("word_count", { text: "hello rust world" });`,
            text: ['Tauri commands are ordinary functions; arguments and return values cross the bridge as JSON via serde. Permissions (capabilities) decide which commands and OS APIs each window may call.'],
          },
        ],
        examples: [
          {
            title: 'Both models in plain Rust: immediate mode and the Elm architecture',
            note: 'A fake “frame loop” feeds click events to an immediate-mode UI, then the same counter is rebuilt Elm-style with messages, update and a view that returns a widget tree. The label shows the value at the moment it was drawn; a click changes it for the next frame, which is why immediate-mode UIs simply redraw every frame.',
            code: r`// ---------- immediate mode: the UI is a function called every frame ----------
struct Ui { clicked: Option<&'static str>, drawn: Vec<String> }
impl Ui {
    fn button(&mut self, label: &'static str) -> bool {
        self.drawn.push(format!("[{label}]"));
        self.clicked == Some(label)
    }
    fn label(&mut self, text: String) { self.drawn.push(text); }
}

fn counter_ui(ui: &mut Ui, count: &mut i32) {
    if ui.button("-") { *count -= 1; }
    ui.label(count.to_string());
    if ui.button("+") { *count += 1; }
}

// ---------- Elm architecture: messages, update, view ----------
#[derive(Debug, Clone, Copy)]
enum Msg { Inc, Dec, Reset }

#[derive(Debug, Default)]
struct State { count: i32, history: Vec<i32> }

fn update(state: &mut State, msg: Msg) {
    match msg {
        Msg::Inc => state.count += 1,
        Msg::Dec => state.count -= 1,
        Msg::Reset => state.count = 0,
    }
    state.history.push(state.count);
}

#[derive(Debug)]
enum Widget { Button(&'static str, Msg), Text(String), Column(Vec<Widget>) }

fn view(state: &State) -> Widget {
    Widget::Column(vec![
        Widget::Button("+", Msg::Inc),
        Widget::Text(format!("count = {}", state.count)),
        Widget::Button("-", Msg::Dec),
        Widget::Button("reset", Msg::Reset),
    ])
}

fn main() {
    let mut count = 0;
    for click in [Some("+"), Some("+"), None, Some("-")] {
        let mut ui = Ui { clicked: click, drawn: Vec::new() };
        counter_ui(&mut ui, &mut count);
        println!("frame (click {:?}): {}", click, ui.drawn.join(" "));
    }

    let mut state = State::default();
    for msg in [Msg::Inc, Msg::Inc, Msg::Inc, Msg::Dec, Msg::Reset, Msg::Inc] { update(&mut state, msg); }
    println!("history = {:?}", state.history);
    if let Widget::Column(children) = view(&state) {
        for w in children { println!("  {:?}", w); }
    }
}`,
            output: r`frame (click Some("+")): [-] 0 [+]
frame (click Some("+")): [-] 1 [+]
frame (click None): [-] 2 [+]
frame (click Some("-")): [-] 1 [+]
history = [1, 2, 3, 2, 0, 1]
  Button("+", Inc)
  Text("count = 1")
  Button("-", Dec)
  Button("reset", Reset)`,
            experiments: [
              { label: 'Add a message the update ignores', find: 'enum Msg { Inc, Dec, Reset }', replace: 'enum Msg { Inc, Dec, Reset, Double }', explain: 'update’s match no longer covers every message (E0004). In the Elm architecture the compiler tells you every place a new message must be handled.' },
              { label: 'Change state inside view', find: '    Widget::Column(vec![\n        Widget::Button("+", Msg::Inc),', replace: '    state.count += 1;\n    Widget::Column(vec![\n        Widget::Button("+", Msg::Inc),', explain: 'view gets &State, so it can’t mutate anything (E0594). This is the Elm rule enforced by the borrow checker: only update changes state.' },
            ],
          },
        ],
        remember: [
          'Immediate mode (egui): rebuild the UI every frame; widgets return what happened.',
          'Elm architecture (iced): Message → update(&mut State) → view(&State).',
          'Tauri: web UI + Rust commands; small binaries via the OS webview.',
          'Keep logic in plain, tested Rust; keep the GUI layer thin.',
        ],
        mistake: {
          bad: r`struct App { count: i32 }

impl App {
    fn view(&self) -> String {
        self.count += 1;
        format!("count = {}", self.count)
    }
}

fn main() {
    let app = App { count: 0 };
    println!("{}", app.view());
}`,
          why: 'Rendering mutates state through &self (E0594). Views that change state cause flicker and infinite redraw loops in real toolkits. Move the change into an update step that takes &mut self.',
          fix: r`struct App { count: i32 }

impl App {
    fn update(&mut self) { self.count += 1; }
    fn view(&self) -> String { format!("count = {}", self.count) }
}

fn main() {
    let mut app = App { count: 0 };
    app.update();
    println!("{}", app.view());
}`,
        },
        quiz: { q: 'In egui, how do you know a button was clicked?', options: ['Register an on_click callback', '`ui.button("+").clicked()` returns true in the frame when it was clicked', 'Poll a global event queue', 'Subclass Button'], answer: 1, why: 'Immediate mode has no stored widget objects. The call that draws the button also reports its interaction for that frame.' },
      },
      {
        id: 'gamedev-bevy',
        title: 'Game development with Bevy & ECS',
        tag: 'entities, components, systems, schedules, queries, resources, the game loop',
        official: 'https://bevyengine.org/learn/',
        intro: 'Games mutate huge amounts of shared state every frame, which fights a borrow checker built around one owner. The Entity Component System (ECS) pattern solves this: entities are just IDs, components are plain data stored in columns, and systems are functions that ask for exactly the components they read or write. Bevy is the leading Rust engine built on this idea; this lesson builds a tiny ECS in std so you understand what Bevy does for you.',
        points: [
          'Entity = an ID. Component = a plain struct (`Position`, `Velocity`, `Health`). System = a function over the components it needs.',
          'Components are stored by type in contiguous columns (archetypes or sparse sets), which is cache-friendly and avoids `Rc<RefCell<GameObject>>` webs.',
          'Bevy systems declare access in their signature: `Query<(&mut Transform, &Velocity)>`, `Res<Time>`, `Commands`. The scheduler runs systems in parallel when their access doesn’t conflict.',
          'Resources are singletons (time, score, input). Events and observers carry messages between systems.',
          'Structural changes (spawn, despawn, add component) go through `Commands` and apply at sync points, which avoids invalidating iterators mid-frame.',
          'Alternatives: macroquad and ggez (simple, non-ECS 2D), Fyrox (editor-first 3D), and engine-agnostic crates such as hecs, wgpu, rapier (physics) and kira (audio).',
        ],
        deep: [
          {
            h: 'A Bevy app (needs the bevy crate)',
            run: false,
            code: r`use bevy::prelude::*;

#[derive(Component)]
struct Velocity(Vec3);

#[derive(Component)]
struct Health(i32);

fn setup(mut commands: Commands) {
    commands.spawn(Camera2d);
    commands.spawn((Transform::default(), Velocity(Vec3::new(50.0, 0.0, 0.0)), Health(3)));
}

fn movement(time: Res<Time>, mut q: Query<(&mut Transform, &Velocity)>) {
    for (mut t, v) in &mut q {
        t.translation += v.0 * time.delta_secs();
    }
}

fn despawn_dead(mut commands: Commands, q: Query<(Entity, &Health)>) {
    for (e, h) in &q {
        if h.0 <= 0 { commands.entity(e).despawn(); }
    }
}

fn main() {
    App::new()
        .add_plugins(DefaultPlugins)
        .add_systems(Startup, setup)
        .add_systems(Update, (movement, despawn_dead))
        .run();
}`,
            text: ['movement writes Transform; despawn_dead only reads Health, so Bevy may run them on different threads in the same frame. Two systems that both write Transform are ordered instead. A single system with `Query<&mut Transform>` and `Query<&Transform>` is rejected at startup with an access-conflict error (use a `ParamSet`).'],
          },
          {
            h: 'Game architecture choices',
            table: {
              head: ['Approach', 'How state is shared', 'Fits'],
              rows: [
                ['ECS (Bevy, hecs)', 'Columns of components, systems borrow columns', 'Many similar entities, parallel systems'],
                ['Simple loop (macroquad)', 'One struct, update(&mut self) and draw(&self)', 'Small 2D games, game jams'],
                ['Object graph', 'Rc<RefCell<…>> everywhere', 'Usually a poor fit in Rust'],
                ['Generational arena', 'Vec plus index + generation handles', 'Graphs and references between entities'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'A tiny ECS: entities, component columns, systems and a schedule',
            note: 'Components live in Vec<Option<T>> columns indexed by entity. Systems are plain functions run in order each tick; despawning is deferred to the end of the tick, like Bevy’s Commands.',
            code: r`#[derive(Debug, Clone, Copy)] struct Pos { x: i32, y: i32 }
#[derive(Debug, Clone, Copy)] struct Vel { dx: i32, dy: i32 }
#[derive(Debug, Clone, Copy)] struct Health(i32);

#[derive(Default)]
struct World {
    names: Vec<&'static str>,
    positions: Vec<Option<Pos>>,
    velocities: Vec<Option<Vel>>,
    healths: Vec<Option<Health>>,
    alive: Vec<bool>,
    to_despawn: Vec<usize>,      // deferred "commands"
    tick: u32,
}

impl World {
    fn spawn(&mut self, name: &'static str, p: Option<Pos>, v: Option<Vel>, h: Option<Health>) -> usize {
        self.names.push(name); self.positions.push(p); self.velocities.push(v); self.healths.push(h); self.alive.push(true);
        self.names.len() - 1
    }
}

// Systems: each touches only the columns it needs.
fn movement(w: &mut World) {
    for (p, v) in w.positions.iter_mut().zip(w.velocities.iter()) {
        if let (Some(p), Some(v)) = (p, v) { p.x += v.dx; p.y += v.dy; }
    }
}

fn lava(w: &mut World) {
    for e in 0..w.names.len() {
        if let (Some(p), Some(h)) = (w.positions[e], w.healths[e].as_mut()) {
            if p.y < 0 { h.0 -= 1; }
            if h.0 <= 0 && w.alive[e] { w.to_despawn.push(e); }
        }
    }
}

fn apply_commands(w: &mut World) {
    for e in w.to_despawn.drain(..) {
        w.alive[e] = false; w.positions[e] = None; w.velocities[e] = None; w.healths[e] = None;
        println!("  tick {}: {} despawned", w.tick, w.names[e]);
    }
}

fn main() {
    let mut world = World::default();
    world.spawn("player", Some(Pos { x: 0, y: 0 }), Some(Vel { dx: 1, dy: 0 }), Some(Health(3)));
    world.spawn("rock", Some(Pos { x: 5, y: 1 }), Some(Vel { dx: 0, dy: -1 }), Some(Health(2)));
    world.spawn("tree", Some(Pos { x: 9, y: 9 }), None, None);

    let schedule: [(&str, fn(&mut World)); 3] = [("movement", movement), ("lava", lava), ("commands", apply_commands)];
    println!("schedule: {:?}", schedule.iter().map(|(n, _)| *n).collect::<Vec<_>>());
    for tick in 1..=4 {
        world.tick = tick;
        for (_, system) in &schedule { system(&mut world); }
    }
    for e in 0..world.names.len() {
        println!("{:<6} alive={:<5} pos={:?} health={:?}", world.names[e], world.alive[e], world.positions[e], world.healths[e]);
    }
}`,
            output: r`schedule: ["movement", "lava", "commands"]
  tick 3: rock despawned
player alive=true  pos=Some(Pos { x: 4, y: 0 }) health=Some(Health(3))
rock   alive=false pos=None health=None
tree   alive=true  pos=Some(Pos { x: 9, y: 9 }) health=None`,
            experiments: [
              { label: 'Borrow one column mutably twice', find: 'for (p, v) in w.positions.iter_mut().zip(w.velocities.iter()) {', replace: 'let again = w.positions.iter_mut();\n    for (p, v) in w.positions.iter_mut().zip(w.velocities.iter()) {\n        let _ = &again;', explain: 'Two live mutable borrows of the same column (E0499). Bevy enforces the same rule for queries: conflicting access in one system is rejected when the app starts, and ParamSet lets you take the borrows one at a time.' },
              { label: 'Ask for a component that doesn’t exist', find: 'if let (Some(p), Some(v)) = (p, v) { p.x += v.dx; p.y += v.dy; }', replace: 'if let (Some(p), Some(v)) = (p, v) { p.x += v.dx; p.y += v.dy; let _ = &w.gravity; }', explain: 'There is no gravity column (E0609). In this static mini-ECS missing components are compile errors; in Bevy, querying a component no entity has simply matches nothing.' },
            ],
          },
        ],
        remember: [
          'Entities are IDs, components are data, systems are functions.',
          'Component columns avoid Rc<RefCell> object graphs and are cache-friendly.',
          'Bevy parallelises systems whose access doesn’t conflict; Commands defer structural changes.',
          'Simple games can skip ECS: a struct with update(&mut self) and draw(&self) is fine.',
        ],
        mistake: {
          bad: r`struct Enemy { hp: i32 }

fn main() {
    let mut enemies = vec![Enemy { hp: 0 }, Enemy { hp: 5 }];
    for (i, e) in enemies.iter().enumerate() {
        if e.hp <= 0 { enemies.remove(i); }
    }
    println!("{}", enemies.len());
}`,
          why: 'Removing from the Vec while iterating over it (E0502): the iterator would point at shifted or freed memory. Games defer despawns, or use retain.',
          fix: r`struct Enemy { hp: i32 }

fn main() {
    let mut enemies = vec![Enemy { hp: 0 }, Enemy { hp: 5 }];
    enemies.retain(|e| e.hp > 0);
    println!("{}", enemies.len());
}`,
        },
        quiz: { q: 'Why can Bevy run two systems in parallel?', options: ['It clones the world', 'Their declared component and resource access doesn’t conflict', 'It uses unsafe everywhere without checks', 'Systems never run in parallel'], answer: 1, why: 'Each system’s parameters (Query, Res, ResMut) declare reads and writes. Systems with disjoint or read-only access run at the same time.' },
      },
      {
        id: 'data-ml',
        title: 'Data & ML: polars, ndarray, candle & burn',
        tag: 'columnar dataframes, n-dimensional arrays, tensors, autodiff, inference vs training',
        official: 'https://docs.pola.rs/',
        intro: 'Rust is now a serious language for data work. polars is a fast columnar DataFrame library (also used from Python), ndarray provides NumPy-style arrays, and candle (Hugging Face) and burn run neural networks for inference and training. This lesson builds the core ideas (a columnar frame with group-by, shape-checked matrix multiply and gradient descent) in std so the libraries feel familiar.',
        points: [
          'Columnar storage keeps each column in its own contiguous Vec, so scans and aggregations are cache-friendly and vectorise well. polars and Apache Arrow use this layout.',
          'polars has lazy queries: `scan_csv(...).filter(...).group_by(...).agg(...)` builds a plan that is optimised (predicate pushdown, projection pruning) before running in parallel.',
          'ndarray handles n-dimensional arrays with views, slicing and broadcasting; it can call BLAS for matrix multiply.',
          'candle: minimal tensors with CPU, CUDA and Metal back ends; good for shipping inference (LLMs, Whisper) in a single binary. burn: a full framework with autodiff, training loops and swappable back ends.',
          'Shapes can be checked at compile time with const generics (as in this lesson) or at run time (as most tensor libraries do).',
          'Typical split: research in Python, then Rust for data pipelines, feature engineering at scale, and low-latency inference services.',
        ],
        deep: [
          {
            h: 'polars: a lazy query (needs the polars crate with the lazy feature)',
            run: false,
            code: r`use polars::prelude::*;

fn main() -> PolarsResult<()> {
    let df = LazyCsvReader::new("weather.csv").finish()?
        .filter(col("temp").is_not_null())
        .group_by([col("city")])
        .agg([col("temp").mean().alias("avg_temp"), col("temp").count().alias("n")])
        .sort(["avg_temp"], SortMultipleOptions::default().with_order_descending(true))
        .collect()?;
    println!("{df}");
    Ok(())
}`,
            text: [],
          },
          {
            h: 'ndarray and candle (need the crates)',
            run: false,
            code: r`// ndarray: NumPy-style arrays
use ndarray::{array, Array2};
let a: Array2<f64> = array![[1., 2.], [3., 4.]];
let b = a.dot(&a.t());            // matrix multiply with a transposed view
let col_means = a.mean_axis(ndarray::Axis(0)).unwrap();

// candle: tensors on CPU, CUDA or Metal
use candle_core::{Device, Tensor};
let dev = Device::Cpu;
let x = Tensor::new(&[[1f32, 2.], [3., 4.]], &dev)?;
let y = x.matmul(&x.t()?)?.relu()?;
println!("{y}");`,
            text: ['burn adds autodiff: wrap a back end as `Autodiff<NdArray>` or `Autodiff<Wgpu>`, define a `Module` struct, compute the loss and call `loss.backward()` to get gradients.'],
          },
          {
            h: 'Which crate for which job',
            table: {
              head: ['Need', 'Crate', 'Python equivalent'],
              rows: [
                ['Tables, CSV and Parquet, group-by and joins', 'polars, datafusion', 'pandas, polars'],
                ['N-dimensional numeric arrays', 'ndarray, nalgebra (linear algebra)', 'NumPy'],
                ['Neural network inference', 'candle, ort (ONNX Runtime), tract', 'PyTorch, onnxruntime'],
                ['Training with autodiff', 'burn, tch (libtorch bindings)', 'PyTorch, JAX'],
                ['Classic ML', 'linfa, smartcore', 'scikit-learn'],
                ['Calling Rust from Python', 'PyO3 + maturin', '–'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'Columnar group-by, shape-checked matmul and gradient descent',
            note: 'A two-column frame is grouped by city, matrices carry their shapes in their types, and a two-parameter linear regression is trained with plain gradient descent.',
            code: r`use std::collections::BTreeMap;

// ---------- a columnar "DataFrame" ----------
struct Frame { city: Vec<&'static str>, temp: Vec<f64> }
impl Frame {
    fn new(city: Vec<&'static str>, temp: Vec<f64>) -> Self {
        assert_eq!(city.len(), temp.len(), "columns must have the same length");
        Frame { city, temp }
    }
    fn group_mean(&self) -> BTreeMap<&'static str, (f64, usize)> {
        let mut acc: BTreeMap<&str, (f64, usize)> = BTreeMap::new();
        for (c, t) in self.city.iter().zip(&self.temp) {
            let e = acc.entry(c).or_insert((0.0, 0));
            e.0 += t; e.1 += 1;
        }
        acc.into_iter().map(|(c, (s, n))| (c, (s / n as f64, n))).collect()
    }
}

// ---------- matrices whose shapes are part of the type ----------
fn matmul<const M: usize, const K: usize, const N: usize>(a: &[[f64; K]; M], b: &[[f64; N]; K]) -> [[f64; N]; M] {
    let mut out = [[0.0; N]; M];
    for i in 0..M { for j in 0..N { for k in 0..K { out[i][j] += a[i][k] * b[k][j]; } } }
    out
}

fn main() {
    let df = Frame::new(vec!["Pune", "Delhi", "Pune", "Delhi", "Goa"], vec![24.0, 31.0, 26.0, 35.0, 29.0]);
    for (city, (mean, n)) in df.group_mean() { println!("{city:<6} mean={mean:.1} n={n}"); }

    let a = [[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]];          // 2x3
    let b = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]];        // 3x2
    println!("a x b = {:?}", matmul(&a, &b));            // 2x2

    // ---------- linear regression y = w*x + b by gradient descent ----------
    let xs = [0.0, 1.0, 2.0, 3.0, 4.0];
    let ys: Vec<f64> = xs.iter().map(|x| 2.0 * x + 1.0).collect();
    let (mut w, mut bias, lr) = (0.0f64, 0.0f64, 0.05);
    for epoch in 0..=600 {
        let n = xs.len() as f64;
        let (mut gw, mut gb, mut loss) = (0.0, 0.0, 0.0);
        for (x, y) in xs.iter().zip(&ys) {
            let err = w * x + bias - y;
            gw += 2.0 * err * x / n; gb += 2.0 * err / n; loss += err * err / n;
        }
        w -= lr * gw; bias -= lr * gb;
        if epoch % 200 == 0 { println!("epoch {epoch:>3}: loss={loss:.4} w={w:.4} b={bias:.4}"); }
    }
    println!("prediction for x=10: {:.2}", w * 10.0 + bias);
}`,
            output: r`Delhi  mean=33.0 n=2
Goa    mean=29.0 n=1
Pune   mean=25.0 n=2
a x b = [[4.0, 5.0], [10.0, 11.0]]
epoch   0: loss=33.0000 w=1.4000 b=0.5000
epoch 200: loss=0.0000 w=2.0002 b=0.9994
epoch 400: loss=0.0000 w=2.0000 b=1.0000
epoch 600: loss=0.0000 w=2.0000 b=1.0000
prediction for x=10: 21.00`,
            experiments: [
              { label: 'Multiply incompatible shapes', find: 'println!("a x b = {:?}", matmul(&a, &b));', replace: 'println!("a x a = {:?}", matmul(&a, &a));', explain: 'A 2x3 matrix times a 2x3 matrix: the inner dimensions (3 and 2) don’t match, and because shapes are const generics this is a type error (E0308) instead of a runtime crash.' },
              { label: 'Give one column an extra value', find: 'vec![24.0, 31.0, 26.0, 35.0, 29.0]', replace: 'vec![24.0, 31.0, 26.0, 35.0, 29.0, 30.0]', explain: 'Columns of different lengths break the frame’s invariant, so Frame::new panics. polars returns a ShapeMismatch error for the same mistake.' },
            ],
          },
        ],
        remember: [
          'polars = fast columnar DataFrames with lazy, optimised queries.',
          'ndarray = NumPy-style arrays; nalgebra = linear algebra.',
          'candle for lean inference, burn for training with autodiff, ort for ONNX models.',
          'Check shapes: at compile time with const generics or at run time with clear errors.',
        ],
        mistake: {
          bad: r`fn mean(xs: &[f64]) -> f64 {
    xs.iter().sum() / xs.len()
}

fn main() {
    println!("{}", mean(&[1.0, 2.0, 3.0]));
}`,
          why: 'sum can produce many types, so it needs an annotation (E0283). Even with one, f64 / usize has no impl: Rust never converts numeric types implicitly. Write sum::<f64>() and convert the length with as f64.',
          fix: r`fn mean(xs: &[f64]) -> f64 {
    xs.iter().sum::<f64>() / xs.len() as f64
}

fn main() {
    println!("{}", mean(&[1.0, 2.0, 3.0]));
}`,
        },
        quiz: { q: 'Why do polars and Arrow store data by column rather than by row?', options: ['It uses less code', 'Scans and aggregations over one column read contiguous memory and vectorise well', 'Rows can’t hold strings', 'For compatibility with JSON'], answer: 1, why: 'Analytics usually touch a few columns of many rows. Contiguous columns make that cache-friendly and SIMD-friendly, and compress well.' },
      },
      {
        id: 'wasi-components',
        title: 'WASI & the WebAssembly component model',
        tag: 'WASI preview 2, WIT interfaces, worlds, canonical ABI, capabilities, wasmtime',
        official: 'https://component-model.bytecodealliance.org/',
        intro: 'Plain WebAssembly modules only exchange numbers. The component model adds rich interface types (strings, records, lists, variants, resources) described in WIT, and a canonical ABI that copies those values in and out of each component’s private linear memory. WASI 0.2 is a set of standard WIT interfaces (filesystem, clocks, HTTP, sockets) built on it, and access is capability-based: a component can only use what the host grants.',
        points: [
          'A core Wasm module sees only its own linear memory and imports or exports of i32, i64, f32 and f64.',
          'WIT describes interfaces and worlds: what a component imports from the host and what it exports.',
          'The canonical ABI lowers a string into memory (pointer + length) when it is passed in and lifts it back out when it is returned, using the component’s own allocator (cabi_realloc).',
          'Components don’t share memory. Two components written in different languages can be linked, and each still has its own sandbox.',
          'Capabilities: no ambient filesystem or network. The host decides which directories, sockets or HTTP hosts a component may use.',
          'Tooling: `cargo component` or the `wasm32-wasip2` target plus `wit-bindgen` for guests; `wasmtime` (CLI or embedding API) for hosts; `wasm-tools` to inspect and compose.',
        ],
        deep: [
          {
            h: 'A WIT package and world',
            lang: 'text',
            code: r`package demo:greeter@0.1.0;

interface types {
    record person { name: string, age: u8 }
    variant greeting-error { empty-name, too-young(u8) }
}

world greeter {
    use types.{person, greeting-error};
    import wasi:clocks/wall-clock@0.2.0;          // a capability the host may provide
    export greet: func(p: person) -> result<string, greeting-error>;
}`,
            text: [],
          },
          {
            h: 'Guest implementation with wit-bindgen (needs the crate and a wasm32-wasip2 build)',
            run: false,
            code: r`wit_bindgen::generate!({ world: "greeter", path: "wit" });

struct Component;

impl Guest for Component {
    fn greet(p: Person) -> Result<String, GreetingError> {
        if p.name.is_empty() { return Err(GreetingError::EmptyName); }
        if p.age < 13 { return Err(GreetingError::TooYoung(p.age)); }
        Ok(format!("hello, {}!", p.name))
    }
}

export!(Component);

// build:  cargo build --target wasm32-wasip2 --release
// run a CLI component:  wasmtime run --dir ./data::/data app.wasm`,
            text: ['The `--dir` flag is a capability grant: without it, the component has no filesystem at all. The host side embeds wasmtime and uses `bindgen!` from wasmtime to call `greet` with ordinary Rust types.'],
          },
          {
            h: 'Core modules vs components',
            table: {
              head: ['', 'Core Wasm module', 'Component'],
              rows: [
                ['Types at the boundary', 'i32, i64, f32, f64', 'strings, lists, records, variants, resources'],
                ['Memory', 'Exported, often shared with the host', 'Private; values copied via the canonical ABI'],
                ['Interface description', 'Ad hoc (wasm-bindgen JS glue)', 'WIT'],
                ['Composition', 'Manual linking', 'wasm-tools compose / wac'],
                ['System access', 'WASI preview 1 (POSIX-like)', 'WASI 0.2 interfaces, capability-based'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'The canonical ABI and capabilities, simulated in std',
            note: 'A guest has its own linear memory and bump allocator. The host lowers a string into it, calls the guest export with (ptr, len), and lifts the result back. The guest only sees the capabilities the host passes in.',
            code: r`// ---------- the guest's private linear memory ----------
struct Memory { bytes: Vec<u8>, next: usize }
impl Memory {
    fn new(size: usize) -> Self { Memory { bytes: vec![0; size], next: 8 } }
    fn cabi_realloc(&mut self, len: usize) -> usize {     // the guest's allocator, called by the host
        let ptr = self.next;
        assert!(ptr + len <= self.bytes.len(), "out of guest memory");
        self.next += len;
        ptr
    }
}

// canonical ABI: string -> (ptr, len) in guest memory, and back
fn lower_string(mem: &mut Memory, s: &str) -> (usize, usize) {
    let ptr = mem.cabi_realloc(s.len());
    mem.bytes[ptr..ptr + s.len()].copy_from_slice(s.as_bytes());
    (ptr, s.len())
}
fn lift_string(mem: &Memory, ptr: usize, len: usize) -> String {
    String::from_utf8(mem.bytes[ptr..ptr + len].to_vec()).expect("invalid UTF-8")
}

// ---------- capabilities: interfaces the host may or may not grant ----------
trait WallClock { fn hour(&self) -> u8; }
struct FixedClock(u8);
impl WallClock for FixedClock { fn hour(&self) -> u8 { self.0 } }

// ---------- the guest export: greet(name: string) -> string ----------
fn guest_greet(mem: &mut Memory, clock: &dyn WallClock, ptr: usize, len: usize) -> (usize, usize) {
    let name = lift_string(mem, ptr, len);
    let part = if clock.hour() < 12 { "morning" } else { "evening" };
    let reply = format!("good {part}, {name}!");
    lower_string(mem, &reply)
}

fn main() {
    let mut mem = Memory::new(256);
    let clock = FixedClock(9);                            // the host grants only a clock
    for name in ["Asha", "Ferris"] {
        let (p, l) = lower_string(&mut mem, name);
        let (rp, rl) = guest_greet(&mut mem, &clock, p, l);
        println!("lowered {name:?} to ({p}, {l}); result at ({rp}, {rl}): {:?}", lift_string(&mem, rp, rl));
    }
    println!("guest memory used: {} of {} bytes", mem.next, mem.bytes.len());
    println!("bytes 8..12 = {:?}", &mem.bytes[8..12]);
}`,
            output: r`lowered "Asha" to (8, 4); result at (12, 19): "good morning, Asha!"
lowered "Ferris" to (31, 6); result at (37, 21): "good morning, Ferris!"
guest memory used: 58 of 256 bytes
bytes 8..12 = [65, 115, 104, 97]`,
            experiments: [
              { label: 'Lift with the wrong length', find: 'let name = lift_string(mem, ptr, len);', replace: 'let name = lift_string(mem, ptr, len + 300);', explain: 'Reading past the end of linear memory panics with an out-of-range slice. In a real runtime that is a trap: the component stops, but the host stays safe.' },
              { label: 'Use a capability the host never granted', find: 'let part = if clock.hour() < 12 { "morning" } else { "evening" };', replace: 'let part = if clock.hour() < 12 { "morning" } else { "evening" }; let _ = read_file("/etc/passwd");', explain: 'The guest has no read_file in scope (E0425): it can only call what it was given. WASI works the same way: without a granted directory the component has no filesystem.' },
            ],
          },
        ],
        remember: [
          'Core Wasm speaks numbers; components speak WIT types via the canonical ABI.',
          'Lowering copies values into the callee’s memory (via cabi_realloc); lifting reads them out.',
          'Components never share memory; they are sandboxed from each other and the host.',
          'WASI 0.2 is capability-based: the host grants directories, sockets and clocks explicitly.',
        ],
        mistake: {
          bad: r`fn lift(mem: &[u8], ptr: usize, len: usize) -> &str {
    std::str::from_utf8(&mem[ptr..ptr + len]).unwrap()
}

fn main() {
    let mut mem = b"..hello..".to_vec();
    let s = lift(&mem, 2, 5);
    mem.resize(64 * 1024, 0);          // like memory.grow: the buffer may move
    println!("{}", s);
}`,
          why: 's borrows guest memory, and growing that memory needs &mut while s is still alive (E0502). Growing can move the buffer, so a kept view would dangle. Hosts copy lifted values out instead of holding views into guest memory across calls.',
          fix: r`fn lift(mem: &[u8], ptr: usize, len: usize) -> String {
    String::from_utf8(mem[ptr..ptr + len].to_vec()).unwrap()
}

fn main() {
    let mut mem = b"..hello..".to_vec();
    let s = lift(&mem, 2, 5);
    mem.resize(64 * 1024, 0);
    println!("{}", s);
}`,
        },
        quiz: { q: 'How does a string get from the host into a component’s export?', options: ['The host passes a pointer to its own memory', 'The canonical ABI copies it into the component’s linear memory (via cabi_realloc) and passes (ptr, len)', 'Strings can’t cross the boundary', 'It is serialised to JSON'], answer: 1, why: 'Components don’t share memory. Lowering allocates in the callee’s memory, copies the bytes and passes the pointer and length as i32s.' },
      },
    ],
  },
];
