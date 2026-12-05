// Round-2 conceptual depth for core lessons that were still thin: mental
// models, comparison tables and “how it works” sections. Merged into the
// lessons by data.js after deeper.js, so existing deep/example indices stay.
const r = String.raw;

export const deeper2 = {
  variables: {
    deep: [
      {
        h: 'Mental model: names bind to values',
        text: [
          'A `let` doesn’t create a box you keep refilling; it binds a name to a value. `let mut` allows the binding’s value to be changed in place. Shadowing (`let x = x + 1;`) creates a brand-new binding that happens to reuse the name, possibly with a different type. The old value still exists until its scope ends, it just can’t be named any more.',
        ],
        table: {
          head: ['', '`let x`', '`let mut x`', 'Shadowing `let x = …` again', '`const X`'],
          rows: [
            ['Can change value', 'No', 'Yes, same type', 'New binding, any type', 'No'],
            ['Known at', 'Runtime', 'Runtime', 'Runtime', 'Compile time'],
            ['Typical use', 'Most variables', 'Counters, buffers being built', 'Transforming a value step by step', 'Fixed settings, limits'],
          ],
        },
      },
    ],
  },
  'option-result': {
    deep: [
      {
        h: 'Mental model: two enums, many shortcuts',
        text: [
          '`Option<T>` is just `enum Option<T> { Some(T), None }` and `Result<T, E>` is `enum Result<T, E> { Ok(T), Err(E) }`. Everything else (`?`, `map`, `unwrap_or`, `and_then`) is a shortcut for a `match` you could write yourself. When a chain of combinators gets confusing, rewrite it as a `match` and it becomes obvious again.',
        ],
        table: {
          head: ['You want…', 'Option', 'Result'],
          rows: [
            ['Transform the inside', '`map(f)`', '`map(f)` / `map_err(f)`'],
            ['Chain another fallible step', '`and_then(f)`', '`and_then(f)`'],
            ['A fallback value', '`unwrap_or(v)`, `unwrap_or_default()`', '`unwrap_or(v)`, `unwrap_or_else(f)`'],
            ['Pass the failure up', '`?` (in a fn returning Option)', '`?` (in a fn returning Result)'],
            ['Convert between them', '`ok_or(err)`', '`ok()`'],
            ['Just check', '`is_some()`, `is_none()`', '`is_ok()`, `is_err()`'],
            ['Crash with a message (tests/prototypes)', '`expect("msg")`', '`expect("msg")`'],
          ],
        },
        code: r`fn parse_port(s: &str) -> Option<u16> {
    // The long way: what the shortcut below does.
    let n = match s.trim().parse::<u16>() {
        Ok(n) => n,
        Err(_) => return None,
    };
    if n == 0 { None } else { Some(n) }
}

fn parse_port_short(s: &str) -> Option<u16> {
    s.trim().parse::<u16>().ok().filter(|&n| n != 0)
}

fn main() {
    for s in ["8080", " 443 ", "0", "http"] {
        println!("{s:>6?} -> {:?} {:?}", parse_port(s), parse_port_short(s));
    }
}`,
      },
    ],
  },
  traits: {
    deep: [
      {
        h: 'Traits compared with interfaces elsewhere',
        text: ['If you know interfaces from another language, these are the differences that matter.'],
        table: {
          head: ['', 'Java / C# interface', 'Go interface', 'TypeScript interface', 'Rust trait'],
          rows: [
            ['Implemented', 'Explicitly, in the class', 'Implicitly (structural)', 'Implicitly (structural)', 'Explicitly, in a separate impl block'],
            ['For types you didn’t write', 'No', 'Yes (implicitly)', 'Yes (structurally)', 'Yes, if you own the trait'],
            ['Default methods', 'Yes', 'No', 'No', 'Yes'],
            ['Static dispatch', 'No (JIT may devirtualise)', 'No', 'n/a', 'Yes, via generics'],
            ['Associated types / consts', 'No', 'No', 'No', 'Yes'],
          ],
        },
      },
    ],
  },
  'common-traits': {
    deep: [
      {
        h: 'Which traits to derive, and when',
        text: ['A quick guide for new types. Deriving is free to write, but each derive is a public promise about your type, so add only what makes sense.'],
        table: {
          head: ['Trait', 'Gives you', 'Derive when', 'Watch out'],
          rows: [
            ['`Debug`', '`{:?}` printing', 'Almost always', 'Can leak secrets in logs: hand-write it for passwords'],
            ['`Clone`', '`.clone()`', 'Copies make sense', 'Cloning big data is expensive'],
            ['`Copy`', 'Implicit copies', 'Small, plain data (numbers, ids)', 'Not possible with String, Vec, Box'],
            ['`PartialEq` / `Eq`', '`==`', 'Values can be compared', 'Floats are PartialEq only (NaN != NaN)'],
            ['`Hash`', 'HashMap/HashSet keys', 'With Eq, for keys', 'Must agree with Eq'],
            ['`PartialOrd` / `Ord`', '`<`, sort, BTreeMap', 'A natural order exists', 'Derived order follows field order'],
            ['`Default`', '`Type::default()`', 'An obvious empty value', 'Enums need #[default] on a variant'],
          ],
        },
      },
    ],
  },
  lifetimes: {
    deep: [
      {
        h: 'The three elision rules, as a table',
        text: ['You can leave lifetimes out of most signatures because the compiler fills them in with three rules. If the rules don’t settle the output lifetime, you must write it.'],
        table: {
          head: ['Rule', 'What the compiler does', 'Example'],
          rows: [
            ['1', 'Each reference parameter gets its own lifetime', "`fn f(a: &str, b: &str)` → `fn f<'a, 'b>(a: &'a str, b: &'b str)`"],
            ['2', 'If there is exactly one input lifetime, outputs get it', "`fn first(s: &str) -> &str` → output borrows s"],
            ['3', 'If one input is `&self` or `&mut self`, outputs get its lifetime', "`fn name(&self) -> &str` → output borrows self"],
            ['Otherwise', 'Error E0106: write the lifetime yourself', "`fn longest(a: &str, b: &str) -> &str`"],
          ],
        },
      },
    ],
  },
  testing: {
    deep: [
      {
        h: 'Where tests live',
        text: [
          'Rust has three homes for tests, all run by `cargo test`. Unit tests sit in a `#[cfg(test)] mod tests` at the bottom of each file and can test private functions. Integration tests live in the `tests/` folder and use your crate only through its public API, like a user would. Doc tests are code blocks in `///` comments, so your examples can never go stale.',
        ],
        table: {
          head: ['Kind', 'Where', 'Can see private items?', 'Best for'],
          rows: [
            ['Unit', '`#[cfg(test)] mod tests` in the same file', 'Yes', 'Small functions, edge cases'],
            ['Integration', '`tests/*.rs`', 'No, public API only', 'Whole features, as a user would call them'],
            ['Doc tests', 'Code blocks inside `///` doc comments', 'No', 'Examples that must keep compiling'],
            ['Benchmarks', '`benches/` with criterion', 'No', 'Performance regressions'],
          ],
        },
        run: false,
        code: [
          '/// Adds two numbers.',
          '///',
          '/// ' + '`'.repeat(3),
          '/// assert_eq!(mycrate::add(2, 3), 5);   // this runs as a doc test',
          '/// ' + '`'.repeat(3),
          'pub fn add(a: i32, b: i32) -> i32 { a + b }',
          '',
          '#[cfg(test)]',
          'mod tests {',
          '    use super::*;',
          '',
          '    #[test]',
          '    fn adds() { assert_eq!(add(2, 2), 4); }',
          '',
          '    #[test]',
          '    #[should_panic(expected = "overflow")]',
          '    fn overflows() { let _ = add(i32::MAX, 1); }',
          '}',
        ].join('\n'),
      },
    ],
  },
  async: {
    deep: [
      {
        h: 'Mental model: a future is a paused state machine',
        text: [
          'The compiler turns an `async fn` into a state machine: an enum with one state per `.await` point, holding the local variables alive at that point. Nothing runs until an executor (tokio, async-std, smol) calls its `poll` method. Each poll runs until the next `.await` that isn’t ready yet, then returns `Pending`, and the runtime gets woken when progress is possible.',
          'That is why async in Rust has no hidden threads and no allocation per task by default, and also why you need a runtime, why futures must be pinned (they can hold references into themselves), and why blocking calls inside async code stall everything on that thread.',
        ],
        table: {
          head: ['', 'Threads', 'async tasks'],
          rows: [
            ['Scheduling', 'Pre-emptive, by the OS', 'Cooperative, at .await points'],
            ['Cost per unit', 'MBs of stack, kernel resources', 'A small state machine (bytes to KBs)'],
            ['Good for', 'CPU-bound work, simple code', 'Many concurrent I/O waits (sockets, timers)'],
            ['Blocking call inside', 'Fine', 'Stalls other tasks: use spawn_blocking'],
          ],
        },
      },
    ],
  },
  'guessing-game': {
    deep: [
      {
        h: 'What this small program already teaches',
        text: ['The guessing game touches more of Rust than it looks. Here is where each idea is covered in depth later.'],
        table: {
          head: ['In the guessing game', 'Concept', 'Deep dive'],
          rows: [
            ['`let mut guess = String::new()`', 'Mutability, owned strings', 'Variables; Strings in depth'],
            ['`read_line(&mut guess)`', 'Mutable borrows', 'References & borrowing'],
            ['`.trim().parse::<u32>()`', 'Result, turbofish, &str methods', 'Option & Result'],
            ['`match guess.cmp(&secret)`', 'Enums, exhaustive match', 'Enums; Patterns'],
            ['`loop { … break; }`', 'Loops as expressions', 'Control flow'],
            ['`use std::cmp::Ordering`', 'Modules and paths', 'Modules'],
          ],
        },
      },
    ],
  },
};
