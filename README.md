# Rust, Sketched

A sketch-style React app that teaches Rust from first program to expert topics in plain words. It started as a retelling of The Rust Programming Language book and now also covers Rust by Example, the Cargo Book, the Async Book, the Rustonomicon, the Reference, the standard library docs, the API Guidelines and common design patterns.

- **139 lessons in 21 parts.** Why Rust? (honest pros and cons, uses, comparisons) → Start here → Coming from… → Ownership → Shaping data → Reusable code → Power tools → **Standard library tour** (std map, formatting, conversions, numeric traits, iterator internals, Vec/slice internals, hashing/Any/operators) → **Cargo & tooling** (features, build.rs, workspaces, profiles, publishing, semver, editions, cross-compiling, CI, profiling/benchmarks, proptest/fuzzing/Miri/sanitizers, clippy) → Expert corner → **Under the hood** (dyn and vtables, dyn compatibility, HRTB, variance, drop check, unsafe invariants, aliasing, MaybeUninit, repr, Pin/Unpin, a tiny executor and waker, streams, cancellation and select, proc macros) → **Patterns & design** (design patterns, API guidelines, error-code index) → **Mastery: language & types** (attributes and grammar, coherence, specialization, GATs and lending iterators, const evaluation, type-level programming, self-referential structs, async fn in traits) → **Mastery: systems & performance** (memory ordering, async runtime internals, custom allocators, SIMD, performance engineering, LTO/codegen units/binary size, panics across FFI, zero-copy parsing, security and supply chain, Rust in the Linux kernel) → **Mastery: build it from scratch** (thread pool and channel, bytecode compiler and VM, LSM storage engine, HTTP/1.1 parser, large-codebase architecture) → Mental models → Skill builder → Projects → **Platforms & ecosystem** (no_std/embedded, Android/iOS, databases, reading real crates, contributing to open source) → **Applied domains** (desktop GUIs with egui/iced/Tauri, games with Bevy and ECS, data and ML with polars/ndarray/candle/burn, WASI and the component model) → **Career & reference** (interview Q&A, bookshelf).
- **712 compiled snippets.** Every example, deep-section program and "What if" experiment has real rustc output (`node scripts/gen.mjs`, written to `src/content/generated/generated.json`).
- **Live Run** on play.rust-lang.org, a CodeMirror 6 editor, search (Ctrl/⌘ + K) and the **Fix the compiler error** game (344 puzzles).
- **Guided tracks** (`#tracks`): Web backend, Systems, CLI, WASM & frontend, Embedded, Interview prep, Performance, and Games & GUI. Each is an ordered path with its own progress, a "step n of m → next" bar on lessons while you follow it, and a summary page.
- **Daily review** (`#review`): spaced repetition with Leitner boxes over 297 questions (every lesson quiz plus 158 extra drills). Wrong answers go to a Mistakes list. Answers in lesson quizzes count too. You can filter by part. Progress is saved in localStorage `rs-review`.
- **Cheat sheet** (`#cheat-sheet`): syntax, ownership rules, common traits, iterator adapters, collections, error handling, smart pointers, concurrency, formatting, cargo commands, attributes, and performance & build settings. It prints to about 5 A4 pages.
- **Glossary** (`#glossary`): 140 terms. In lessons, the first appearance of each term gets a dotted underline that shows the definition on hover, focus or tap.
- **Reminder cards, common mistakes, quizzes and progress ticks**, saved in localStorage and synced across tabs.
- **Paper (light) and Chalk (dark) themes.** The app follows the OS setting until you pick one, then saves your choice.
- **Works offline (PWA).** It includes a manifest, icons and a small service worker (`public/sw.js`), so it can be installed and reopened offline. Live Run still needs the network.

## Run
```
npm install
npm run dev      # local dev server
npm run build    # single-file build in dist/index.html (+ manifest, icons, sw.js)
```

## Scripts
```
node scripts/gen.mjs            # compile every snippet with rustc → src/content/generated/generated.json
node scripts/verify.mjs         # check saved outputs still match
node scripts/check-content.mjs  # check tracks, review questions, glossary and cheat sheet point at real lessons
```

See **src/ARCHITECTURE.md** for the folder layout and how to add a lesson, a page or a feature.

## Live Run, search and the “Fix the compiler error” game

- **▶ Run / ⚡ Run live.** Unchanged lesson code shows its precompiled output straight away. Edited code, or a click on *⚡ Run live*, is POSTed to `https://play.rust-lang.org/execute` (stable, debug, edition 2021) from `src/lib/playground-api.js`. If the Playground can’t be reached, the precompiled output is shown when the code is known. Otherwise you get an “Open in Playground” link.
- **CORS.** The Playground API answers with `access-control-allow-origin: *`, so the built site calls it directly. The `/play-api` proxy in `vite.config.js` is a dev-only fallback.
- **Search.** Press Ctrl/⌘ + K, or `/` when you aren’t typing. It searches titles, headings, text and code. Use ↑/↓ and Enter to jump to a section, and Esc to clear (`src/lib/search.js`).
- **Fix the compiler error** (`#fix`, `src/features/fix-game/`). The puzzles are experiments and common-mistake programs that really fail to compile. A fix passes if it matches the working version or if it compiles and prints the same output. The game has hints, a reveal option, level and topic filters, and saves score, streak and position.
