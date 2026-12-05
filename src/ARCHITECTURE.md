# Architecture

A Vite + React single-page app with no router library and no state library: hash routes, plain hooks and localStorage.
Dependencies point one way: **app → features → components / lib → content**.

```
src/
  app/                  shell: wires everything together
    main.jsx            entry (index.html loads it); registers the service worker in production
    App.jsx             top bar + sidebar + current page; owns progress, review, theme, active track
    routes.jsx          #route → page table (ROUTES) + pattern routes (#track-<id>, #track-<id>-summary)
    TopBar.jsx, Sidebar.jsx, navigation.js (hash + in-lesson anchors)
  features/             one folder per user-facing feature (components + hooks + pure logic)
    lessons/            Lesson page, Quiz
    playground/         editor + Run/Run live + What-if chips; free Playground page (#scratch)
    fix-game/           Fix-the-compiler-error game (#fix); puzzles.js builds the puzzle list
    progress/           lesson/remember ticks (useProgress, rs-done / rs-got)
    reminders/          Reminder cards page (#cheatsheet)
    search/             useSearch (Ctrl+K, /), SearchBox, SearchResults
    theme/              useTheme (OS default, saved choice), ThemeToggle
    tracks/             guided tracks (#tracks, #track-<id>, summary), TrackBar, useActiveTrack (rs-track)
    review/             spaced repetition: leitner.js (pure), pool.js, useReview (rs-review), ReviewPage (#review)
    glossary/           gloss.js (term matching, pure), Term tooltip, GlossaryPage (#glossary)
    cheatsheet/         printable cheat sheet (#cheat-sheet)
    home/               landing page
  components/           generic UI with no feature logic: Rich (prose + inline code + glossary terms),
                        Console, Editor, StaticCode, Table, CopyBtn, Doodles (crab + diagrams)
  lib/                  plain JS, no React: storage, highlight, search index, playground API, known outputs
  content/              all teaching data, no React
    index.js            assembles PARTS / LESSONS / BY_ID (order of parts = order on the site)
    core/ intro/ mind-skill/ projects/ stdlib/ advanced/ mastery/ practice/   lesson files by section
    additions/          extra lessons, deep sections and experiments spliced into existing lessons
    learning/           tracks.js, review-questions.js, glossary.js, cheatsheet.js
    generated/          generated.json: real rustc output for every snippet (written by scripts/gen.mjs)
  styles/               index.css imports theme, ui, layout, then one file per feature (features/*.css)
public/                 favicon, icons, manifest.webmanifest, sw.js (copied as-is into dist/)
scripts/                gen.mjs (compile snippets), verify.mjs (check outputs), check-content.mjs (check ids)
```

`components/Rich.jsx` uses `features/glossary/gloss.js` for term tooltips. That is the one place a shared component reaches into a feature, and it is optional: without a `terms` prop, Rich renders plain prose.

## Add a lesson
1. Add a lesson object to the right file in `src/content/<section>/`, or to a new file that you import in `content/index.js`. Fields: `id, title, tag, official, intro, points[], deep[], examples[], remember[], mistake{bad,why,fix}, quiz{q,options,answer,why}`.
2. Write code in `r\`...\`` (String.raw). Don't use backticks or `${` inside it. Set `output: '@@OUT@@'`, then fill it from real rustc output.
3. Run `node scripts/gen.mjs`, then `node scripts/verify.mjs`, then `node scripts/check-content.mjs`. Lesson text automatically becomes searchable, and failing experiments become Fix-the-error puzzles.
4. Optionally add the id to a track (`content/learning/tracks.js`), add review questions (`review-questions.js`) or add glossary terms (`glossary.js`).

## Add a page or feature
1. Create `src/features/<name>/` with a page component (default export) plus any hooks and pure logic.
2. Add one line to `ROUTES` in `app/routes.jsx`. Pages receive `ctx = { go, done, got, toggleDone, toggleGot, review, activeTrack, setActiveTrack }`.
3. Link to the page from the Sidebar `STUDY` list, `TopBar` `LINKS` or a Home study card.
4. Put styles in `src/styles/features/<name>.css` and `@import` it in `styles/index.css`.
5. If the feature stores anything, use `lib/storage.js` (`store.get/set`) with an `rs-` key.
