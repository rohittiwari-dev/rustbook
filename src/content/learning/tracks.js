// Guided tracks: ordered lesson paths for a goal, each ending in a summary page.
// Every id must be a lesson id from content/index.js (checked by scripts/check-content.mjs).
export const TRACKS = [
  {
    id: 'web',
    title: 'Web backend',
    emoji: '🌐',
    blurb: 'From your first program to a JSON API with axum, tokio, sqlx-style data access and good errors.',
    lessons: ['hello', 'variables', 'functions', 'ownership', 'borrowing', 'slices', 'structs', 'enums', 'collections', 'errors', 'option-result', 'error-design', 'modules', 'traits', 'generics', 'closures-iterators', 'smart-pointers', 'concurrency', 'async', 'async-deep', 'async-streams', 'ecosystem', 'formatting', 'conversions', 'databases', 'testing-deep', 'web-server', 'proj-api', 'cross-ci'],
    summary: {
      learned: ['Model requests and responses with structs, enums and serde-style traits', 'Handle errors with Result, ?, thiserror-style types and context', 'Share state across tasks with Arc and Mutex', 'Write async handlers and understand what .await does', 'Keep the database behind a trait and test logic without it', 'Ship with CI: fmt, clippy, tests on every push'],
      next: ['Build the REST API project and add auth (JWT or sessions) and pagination', 'Read “Zero To Production in Rust”', 'Add tracing spans and metrics; profile a slow endpoint'],
    },
  },
  {
    id: 'systems',
    title: 'Systems programming',
    emoji: '⚙️',
    blurb: 'Memory, layout, unsafe, concurrency primitives, FFI and performance: Rust as a C/C++ replacement.',
    lessons: ['compare-systems', 'types', 'numbers', 'ownership', 'borrowing', 'drop-raii', 'lifetimes', 'lifetimes-deep', 'smart-pointers', 'interior-mutability', 'vec-internals', 'memory-layout', 'mm-memory', 'concurrency', 'sync-deep', 'trait-objects', 'dyn-vtables', 'advanced-generics', 'hrtb-variance', 'atomics-ordering', 'thread-pool-channel', 'unsafe-rust', 'unsafe-invariants', 'allocators', 'ffi', 'ffi-unwind', 'zero-copy', 'perf-tools', 'perf-engineering', 'simd', 'build-tuning', 'test-tools', 'mm-zero-cost', 'rust-kernel'],
    summary: {
      learned: ['How values are laid out: stack, heap, fat pointers, niches, repr', 'RAII, Drop order and the drop check', 'Atomics, memory orderings, Mutex/RwLock and scoped threads', 'vtables and when dynamic dispatch costs', 'Unsafe invariants, aliasing models and how Miri checks them', 'Calling C and being called from C, and what happens when a panic meets the boundary', 'Custom allocators, arenas, SIMD, cache-aware layout and build tuning (LTO, codegen units)', 'How Rust is used in the Linux kernel'],
      next: ['Read “Rust Atomics and Locks” and the Rustonomicon', 'Write a lock-free SPSC queue and test it with Miri and loom', 'Profile a real program with flamegraph and remove allocations'],
    },
  },
  {
    id: 'cli',
    title: 'CLI tools',
    emoji: '⌨️',
    blurb: 'Fast, friendly command-line tools: arguments, files, errors, tests and releasing binaries.',
    lessons: ['hello', 'guessing-game', 'tooling', 'variables', 'control-flow', 'ownership', 'strings-deep', 'structs', 'enums', 'collections', 'more-collections', 'errors', 'error-design', 'std-tour', 'formatting', 'closures-iterators', 'iterators-deep', 'modules', 'testing', 'project', 'cli-project', 'proj-text', 'cargo-deep', 'publishing', 'cross-ci'],
    summary: {
      learned: ['Read arguments, environment variables, files and stdin', 'Parse text robustly and report errors with an exit code', 'Organise a crate into modules with tests', 'Format tables and output nicely', 'Use features, profiles and cross-compilation to ship binaries'],
      next: ['Rebuild a tool you use daily (grep, wc, a todo app) with clap', 'Publish it to crates.io and release binaries with cargo-dist', 'Add shell completions and a man page'],
    },
  },
  {
    id: 'wasm',
    title: 'WASM & frontend',
    emoji: '🕸️',
    blurb: 'Rust compiled to WebAssembly: pure cores, wasm-bindgen, talking to JavaScript and keeping bundles small.',
    lessons: ['compare-scripting', 'from-js-ts', 'hello', 'ownership', 'borrowing', 'structs', 'enums', 'errors', 'traits', 'closures-iterators', 'conversions', 'formatting', 'vec-internals', 'modules', 'cargo-deep', 'testing', 'proj-wasm', 'wasi-components', 'mm-zero-cost', 'perf-tools', 'build-tuning', 'cross-ci'],
    summary: {
      learned: ['Where WASM helps (heavy compute, shared logic) and where JS is fine', 'Design a pure Rust core with a small exported API', 'Convert between Rust and JS types', 'Keep wasm binaries small with profiles and features'],
      next: ['Finish the WASM project and use it from a web page', 'Try Leptos, Dioxus or Yew for a full Rust frontend', 'Measure the bundle with twiggy and wasm-opt'],
    },
  },
  {
    id: 'embedded',
    title: 'Embedded',
    emoji: '🔌',
    blurb: 'Microcontrollers without an OS: no_std, fixed-size data, bit twiddling, state machines and embassy.',
    lessons: ['compare-systems', 'types', 'numbers', 'ownership', 'borrowing', 'structs', 'enums', 'patterns', 'traits', 'generics', 'advanced-generics', 'interior-mutability', 'memory-layout', 'unsafe-rust', 'unsafe-invariants', 'async', 'tiny-executor', 'pin-deep', 'embedded-nostd', 'proj-embedded', 'cross-ci'],
    summary: {
      learned: ['What no_std means and what core still gives you', 'Bit masks, registers and exhaustive state machines', 'Fixed-capacity buffers with const generics', 'Generic drivers over embedded-hal traits', 'How async executors (embassy) work underneath'],
      next: ['Get a Raspberry Pi Pico or micro:bit and work through the Discovery book', 'Blink, read a sensor over I2C, then do it async with embassy', 'Use defmt and probe-rs for logging and debugging'],
    },
  },
  {
    id: 'interview',
    title: 'Interview prep',
    emoji: '🎯',
    blurb: 'The concepts interviewers probe, the errors you must explain, and coding drills in idiomatic Rust.',
    lessons: ['must-know', 'mm-ownership', 'ownership', 'borrowing', 'lifetimes', 'traits', 'trait-objects', 'generics', 'common-traits', 'smart-pointers', 'interior-mutability', 'concurrency', 'atomics-ordering', 'thread-pool-channel', 'async', 'async-traits', 'errors', 'error-codes', 'idioms', 'trait-coherence', 'gats-lending', 'drills-ownership', 'drills-iterators', 'drills-traits', 'challenges', 'design-patterns', 'large-architecture', 'api-guidelines', 'interview'],
    summary: {
      learned: ['Explain ownership, borrowing and lifetimes in one consistent model', 'Compare generics vs dyn, Rc vs Arc, threads vs async with trade-offs', 'Read and fix the common E0xxx errors', 'Solve classic tasks idiomatically with iterators and std collections'],
      next: ['Do the daily review until every card reaches box 5', 'Time yourself on the progressive challenges', 'Explain one lesson out loud to a friend (or a rubber crab)'],
    },
  },
  {
    id: 'perf',
    title: 'Performance',
    emoji: '🚀',
    blurb: 'Make Rust code fast on purpose: memory layout, allocation, iterators, SIMD, concurrency, measuring and build settings.',
    lessons: ['mm-zero-cost', 'memory-layout', 'vec-internals', 'iterators-deep', 'smart-pointers', 'allocators', 'zero-copy', 'perf-engineering', 'simd', 'concurrency', 'sync-deep', 'atomics-ordering', 'thread-pool-channel', 'runtime-internals', 'perf-tools', 'build-tuning', 'compiler-vm', 'storage-engine'],
    summary: {
      learned: ['Why iterators and generics cost nothing, and where dyn and allocation do', 'Lay out data for the cache: struct of arrays, padding, small vectors', 'Cut allocations with arenas, borrowing and zero-copy parsing', 'Use SIMD-friendly loops and know when auto-vectorisation happens', 'Pick the right memory ordering and build your own pool', 'Measure with benchmarks and profilers; tune LTO, codegen units and panic strategy'],
      next: ['Profile one real program with flamegraph and fix its top hotspot', 'Read “The Rust Performance Book” and “Rust Atomics and Locks”', 'Benchmark with criterion or divan before and after every change'],
    },
  },
  {
    id: 'games',
    title: 'Games & GUI',
    emoji: '🎮',
    blurb: 'Interactive programs: game loops and ECS with Bevy, desktop apps with egui, iced and Tauri, and shipping to the web.',
    lessons: ['hello', 'variables', 'ownership', 'borrowing', 'structs', 'enums', 'patterns', 'traits', 'generics', 'closures-iterators', 'collections', 'smart-pointers', 'interior-mutability', 'concurrency', 'perf-engineering', 'gamedev-bevy', 'gui-desktop', 'proj-wasm', 'wasi-components', 'cross-ci'],
    summary: {
      learned: ['Why object graphs fight the borrow checker and how ECS avoids them', 'Entities, components, systems, resources and deferred commands', 'Immediate mode (egui) vs the Elm architecture (iced) vs webview shells (Tauri)', 'Keep logic in plain, tested Rust and the UI layer thin', 'Ship to desktop and the web'],
      next: ['Make a small Bevy game (Pong or Breakout) and publish it to itch.io as WASM', 'Build a desktop tool with egui or iced', 'Try Tauri for an app with a web front end'],
    },
  },
];
