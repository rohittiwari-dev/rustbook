# Rust, Sketched

A sketch-style React app that retells The Rust Programming Language book in plain words.

- 82 lessons, beginner to expert: Why Rust? (honest pros & cons, what it is used for, comparisons with C/C++/Zig, Go/Java/C#, Python/JS/TS, when not to use it) → getting started → Coming from Python, JS/TS, Go, Java/C#, C/C++ → ownership → traits, lifetimes, closures & iterators → smart pointers, concurrency, async, macros → Expert corner → Mental models → Skill builder (roadmap, must-know checklist, drills, challenges) → Projects (log analyser, axum REST API, job queue & scraper, interpreter, WASM, embedded)
- Editable examples with syntax highlighting; "Run on Rust Playground" opens the code on play.rust-lang.org
- Real outputs and compiler errors: `node scripts/gen.mjs` compiles every example and every "What if" experiment with rustc and writes src/generated.json
- CodeMirror 6 editor; edited code is checked by Claude inside claude.ai, or sent to play.rust-lang.org
- Reminder cards, common mistakes, quizzes, search
- Progress tracking: tick lessons off from the sidebar box, the home cards or the lesson footer, and tick individual Remember lines; everything is saved in localStorage (rs-done, rs-got) and synced across tabs
- Comparison tables inside Explained sections (a deep section can carry `table: { head, rows }`)
- Paper (light) and Chalkboard (dark) themes

## Run
npm install
npm run dev      # local dev server
npm run build    # single-file build in dist/index.html

Lesson content lives in src/content-a.js, src/content-b.js, src/content-c.js (Expert corner), src/new-lessons.js, src/more-lessons.js, src/more-lessons-2.js, src/more-lessons-3.js, src/content-d.js (Why Rust? + Coming from…), src/content-e.js (Mental models + Skill builder), src/content-f.js (Projects), src/extras.js (deep explanations + experiments), src/deeper.js and src/deeper-2.js (extra deep sections and examples for existing lessons) — add a lesson object to extend it.

## Live Run, search and the “Fix the compiler error” game

- **▶ Run / ⚡ Run live.** Unchanged lesson code shows its precompiled output (`src/generated.json`) instantly. Edited code, or a click on *⚡ Run live*, is POSTed to `https://play.rust-lang.org/execute` (stable, debug, edition 2021) from `src/playground-api.js`, and the real stdout/stderr appear in the console. If the Playground can’t be reached (offline, timeout, rate limit, HTTP error), the precompiled output is shown when the code is known; otherwise you get an “Open in Playground” link (`?code=`).
- **CORS.** The Playground API answers with `access-control-allow-origin: *` and accepts the `content-type` preflight, so the built site calls it directly from the browser. `vite.config.js` also adds a `/play-api` proxy that the app only tries as a fallback in `npm run dev`. That proxy is **dev-only**: it does not exist in the built `dist/index.html`.
- **Search.** Press Ctrl/⌘ + K, or `/` when you aren’t typing, to search lesson titles, section headings, body text and code. Results are ranked and highlighted. Use ↑/↓ to move, Enter to jump to the lesson section or example, and Esc to clear (`src/search.js`, no dependencies).
- **Fix the compiler error** (`#fix`, `src/FixGame.jsx`). The puzzles are what-if experiments and common-mistake programs that really fail to compile, shown with their saved rustc error. A fix passes if it is the lesson’s working version, or if it compiles and prints the same output as the original (checked on the Playground). There are two hints, a reveal option, level/topic filters, and score, streak and position saved in localStorage (`rs-fix`, `rs-fix-pos`).
