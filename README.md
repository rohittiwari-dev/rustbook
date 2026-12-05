# Rust, Sketched

A sketch-style React app that retells The Rust Programming Language book in plain words.

- 54 lessons, beginner to expert (getting started → ownership → traits, lifetimes, closures & iterators → smart pointers, concurrency, async, macros → an Expert corner on type patterns, memory layout, unsafe, FFI, the crate ecosystem, a CLI project and idioms)
- Editable examples with syntax highlighting; "Run on Rust Playground" opens the code on play.rust-lang.org
- Real outputs and compiler errors: `node scripts/gen.mjs` compiles every example and every "What if" experiment with rustc and writes src/generated.json
- CodeMirror 6 editor; edited code is checked by Claude inside claude.ai, or sent to play.rust-lang.org
- Reminder cards, common mistakes, quizzes, progress tracking, search
- Paper (light) and Chalkboard (dark) themes

## Run
npm install
npm run dev      # local dev server
npm run build    # single-file build in dist/index.html

Lesson content lives in src/content-a.js, src/content-b.js, src/content-c.js (Expert corner), src/new-lessons.js, src/more-lessons.js, src/more-lessons-2.js, src/more-lessons-3.js, src/extras.js (deep explanations + experiments) and src/deeper.js (extra deep sections and examples for existing lessons) — add a lesson object to extend it.
