# Rust, Sketched

A sketch-style React app that retells The Rust Programming Language book in plain words.

- 25 lessons (getting started → async, patterns, advanced features, mini project)
- Editable examples with syntax highlighting; "Run on Rust Playground" opens the code on play.rust-lang.org
- Real outputs and compiler errors: `node scripts/gen.mjs` compiles every example and every "What if" experiment with rustc and writes src/generated.json
- CodeMirror 6 editor; edited code is checked by Claude inside claude.ai, or sent to play.rust-lang.org
- Reminder cards, common mistakes, quizzes, progress tracking, search
- Paper (light) and Chalkboard (dark) themes

## Run
npm install
npm run dev      # local dev server
npm run build    # single-file build in dist/index.html

Lesson content lives in src/content-a.js, src/content-b.js, src/new-lessons.js and src/extras.js (deep explanations + experiments) — add a lesson object to extend it.
