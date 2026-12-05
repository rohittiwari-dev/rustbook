// Under the hood: dynamic dispatch and vtables, HRTB/variance/drop check, unsafe invariants
// and aliasing, Pin in depth, a hand-built async executor, streams/select/cancellation, proc macros.
const r = String.raw;
const NOM = 'https://doc.rust-lang.org/nomicon/';
const ASYNC = 'https://rust-lang.github.io/async-book/';

export const partsHood = [
  {
    part: 'Under the hood',
    lessons: [
      {
        id: 'dyn-vtables',
        title: 'Dyn dispatch, vtables & dyn compatibility',
        tag: 'fat pointers, vtable layout, object safety rules, where Self: Sized',
        official: 'https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility',
        intro: 'A `&dyn Trait` is two pointers: one to the data and one to a vtable, a static table of function pointers for that concrete type. Seeing that table explains both the cost of dynamic dispatch and the rules for which traits can be used as `dyn`.',
        points: [
          '`&dyn Trait`, `Box<dyn Trait>` and `Arc<dyn Trait>` are fat pointers: (data pointer, vtable pointer).',
          'A vtable holds `drop_in_place`, size, alignment and one function pointer per trait method. There is one vtable per (type, trait) pair, made at compile time.',
          'A call through `dyn` is an indirect call: load the function pointer, jump. It can’t be inlined, which is the real cost.',
          'A trait is dyn-compatible (formerly “object safe”) if every method can be called through a vtable: no generic methods, no `Self` by value in arguments/returns, no associated consts, and the trait isn’t `Sized`.',
          'Opt a method out with `where Self: Sized`: it stays usable on concrete types but is left out of the vtable.',
          'Since 1.86, `&dyn Sub` upcasts to `&dyn Super` automatically when `Sub: Super`.',
        ],
        deep: [
          {
            h: 'Drawing the vtable',
            lang: 'text',
            code: r`let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Circle{r:1.0}), Box::new(Square{s:2.0})];

shapes[0]  = ( data ─▶ Circle { r: 1.0 },   vtable ─▶ VTABLE<Circle as Shape> )
shapes[1]  = ( data ─▶ Square { s: 2.0 },   vtable ─▶ VTABLE<Square as Shape> )

VTABLE<Circle as Shape>          VTABLE<Square as Shape>
┌──────────────────────────┐     ┌──────────────────────────┐
│ drop_in_place::<Circle>  │     │ drop_in_place::<Square>  │
│ size = 8, align = 8      │     │ size = 8, align = 8      │
│ area  = Circle::area     │     │ area  = Square::area     │
│ name  = Circle::name     │     │ name  = Square::name     │
└──────────────────────────┘     └──────────────────────────┘

shape.area()  →  (vtable.area)(data)     // one indirect call`,
            text: [],
          },
          {
            h: 'The dyn-compatibility rules, with reasons',
            table: {
              head: ['Not allowed in a dyn trait', 'Why', 'Workaround'],
              rows: [
                ['`fn map<T>(&self, t: T)` (generic method)', 'A vtable can’t hold infinitely many instantiations', 'Take `&dyn Any` / a concrete type, or add `where Self: Sized`'],
                ['`fn clone(&self) -> Self`', 'Caller doesn’t know the size of Self', 'Return `Box<dyn Trait>` (a `clone_box` method)'],
                ['`fn new() -> Self` (no self)', 'Nothing to dispatch on', '`where Self: Sized`'],
                ['`const N: usize;`', 'Not stored in vtables', 'Use a method returning it'],
                ['`trait T: Sized`', 'dyn T is unsized by definition', 'Drop the bound'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'A vtable built by hand',
            note: 'The real `dyn` mechanism, written out: a struct of function pointers and a type-erased data pointer. Then the same thing with dyn Shape, and the sizes that prove a dyn reference is two words.',
            code: r`use std::mem::size_of;

trait Shape {
    fn area(&self) -> f64;
    fn name(&self) -> String;
    fn scaled(&self, k: f64) -> Self where Self: Sized;   // left out of the vtable
}

#[derive(Debug)] struct Circle { r: f64 }
#[derive(Debug)] struct Square { s: f64 }

impl Shape for Circle {
    fn area(&self) -> f64 { 3.14159 * self.r * self.r }
    fn name(&self) -> String { format!("circle r={}", self.r) }
    fn scaled(&self, k: f64) -> Self { Circle { r: self.r * k } }
}
impl Shape for Square {
    fn area(&self) -> f64 { self.s * self.s }
    fn name(&self) -> String { format!("square s={}", self.s) }
    fn scaled(&self, k: f64) -> Self { Square { s: self.s * k } }
}

// ---- the hand-made version ----
struct VTable { area: fn(*const ()) -> f64, name: fn(*const ()) -> String }
struct DynRef { data: *const (), vtable: &'static VTable }

fn circle_area(p: *const ()) -> f64 { unsafe { &*(p as *const Circle) }.area() }
fn circle_name(p: *const ()) -> String { unsafe { &*(p as *const Circle) }.name() }
static CIRCLE_VT: VTable = VTable { area: circle_area, name: circle_name };

fn main() {
    let c = Circle { r: 1.0 };
    let manual = DynRef { data: &c as *const Circle as *const (), vtable: &CIRCLE_VT };
    println!("manual: {} -> {:.2}", (manual.vtable.name)(manual.data), (manual.vtable.area)(manual.data));

    let shapes: Vec<Box<dyn Shape>> = vec![Box::new(c.scaled(2.0)), Box::new(Square { s: 3.0 })];
    let total: f64 = shapes.iter().map(|s| s.area()).sum();
    for s in &shapes { println!("dyn: {}", s.name()); }
    println!("total area {total:.2}");

    println!("&Circle = {} bytes, &dyn Shape = {} bytes, Box<dyn Shape> = {} bytes",
        size_of::<&Circle>(), size_of::<&dyn Shape>(), size_of::<Box<dyn Shape>>());
}`,
            output: r`manual: circle r=1 -> 3.14
dyn: circle r=2
dyn: square s=3
total area 21.57
&Circle = 8 bytes, &dyn Shape = 16 bytes, Box<dyn Shape> = 16 bytes`,
            experiments: [
              { label: 'Make scaled part of the vtable', find: 'fn scaled(&self, k: f64) -> Self where Self: Sized;   // left out of the vtable', replace: 'fn scaled(&self, k: f64) -> Self;', explain: 'A method returning Self by value can’t go through a vtable (the caller wouldn’t know the size), so Shape is no longer dyn-compatible and Box<dyn Shape> is rejected (E0038).' },
              { label: 'Add a generic method', find: 'fn name(&self) -> String;', replace: 'fn name(&self) -> String;\n    fn describe<W: std::fmt::Write>(&self, w: &mut W);', explain: 'Generic methods would need one vtable entry per type W, an unbounded number. The trait stops being dyn-compatible (E0038); add where Self: Sized or take &mut dyn Write.' },
            ],
          },
        ],
        remember: [
          '&dyn Trait = (data ptr, vtable ptr); the vtable holds drop, size, align and methods.',
          'dyn calls are indirect and not inlined; generics are monomorphised and inlinable.',
          'No generic methods, no Self by value, no associated consts in dyn traits.',
          'where Self: Sized removes a method from the vtable and keeps the trait dyn-compatible.',
        ],
        mistake: {
          bad: r`trait Animal {
    fn name(&self) -> String;
    fn boxed_clone(&self) -> Self;
}

struct Dog;
impl Animal for Dog {
    fn name(&self) -> String { "dog".into() }
    fn boxed_clone(&self) -> Self { Dog }
}

fn main() {
    let zoo: Vec<Box<dyn Animal>> = vec![Box::new(Dog)];
    println!("{}", zoo[0].name());
}`,
          why: 'Returning Self makes the trait not dyn-compatible, so Box<dyn Animal> is an error (E0038). For cloneable trait objects, return Box<dyn Animal> instead.',
          fix: r`trait Animal {
    fn name(&self) -> String;
    fn boxed_clone(&self) -> Box<dyn Animal>;
}

struct Dog;
impl Animal for Dog {
    fn name(&self) -> String { "dog".into() }
    fn boxed_clone(&self) -> Box<dyn Animal> { Box::new(Dog) }
}

fn main() {
    let zoo: Vec<Box<dyn Animal>> = vec![Box::new(Dog)];
    println!("{}", zoo[0].boxed_clone().name());
}`,
        },
        quiz: {
          q: 'Which method keeps a trait dyn-compatible?',
          options: ['fn get<T>(&self) -> T', 'fn make() -> Self', 'fn len(&self) -> usize', 'fn copy(&self) -> Self'],
          answer: 2,
          why: 'len takes &self and returns a sized, non-generic type, so it fits in a vtable. The others are generic or return Self by value (unless marked where Self: Sized).',
        },
      },
      {
        id: 'hrtb-variance',
        title: 'HRTB, variance & the drop check',
        tag: "for<'a>, covariance, invariance, PhantomData, dropck",
        official: NOM + 'subtyping.html',
        intro: 'Three advanced lifetime topics explain the most confusing borrow errors in generic code: higher-ranked trait bounds (closures that work for every lifetime), variance (when a longer lifetime can stand in for a shorter one), and the drop check (why a value’s destructor can keep borrows alive).',
        points: [
          '`for<\'a> F: Fn(&\'a str) -> &\'a str` means “F works for every lifetime \'a”, not one chosen by the caller. `Fn(&str) -> &str` is sugar for exactly that.',
          'Variance: `&\'long T` can be used where `&\'short T` is expected (covariant). `&mut T` is invariant in T, so `&mut &\'static str` can’t become `&mut &\'a str`.',
          '`Cell<T>`, `UnsafeCell<T>` and `&mut T` are invariant in T; `fn(T)` is contravariant in T; most other types are covariant.',
          'Generic structs inherit variance from their fields. `PhantomData<T>` lets you choose variance (and drop semantics) for types that store raw pointers.',
          'Drop check: if a type implements `Drop`, the compiler assumes the destructor may use every borrowed field, so those borrows must outlive the value.',
        ],
        deep: [
          {
            h: 'Variance in one table',
            table: {
              head: ['Type', "Variance in 'a", 'Variance in T', 'Meaning'],
              rows: [
                ["`&'a T`", 'covariant', 'covariant', 'A longer borrow can shrink'],
                ["`&'a mut T`", 'covariant', 'invariant', 'You could write a shorter-lived value into it'],
                ['`Box<T>`, `Vec<T>`, `Option<T>`', '—', 'covariant', 'Owned: safe to shrink'],
                ['`Cell<T>`, `RefCell<T>`, `UnsafeCell<T>`', '—', 'invariant', 'Mutation through a shared ref'],
                ['`fn(T) -> U`', '—', 'contra in T, co in U', 'A fn accepting more is usable where less is needed'],
                ['`*const T` / `*mut T`', '—', 'co / invariant', 'Same as the references'],
                ['`PhantomData<T>`', '—', 'covariant', 'Pick `PhantomData<fn(T)>` or `PhantomData<*mut T>` to change it'],
              ],
            },
            text: ['Why `&mut T` must be invariant: if `&mut &\'static str` could become `&mut &\'a str`, you could store a short-lived string through it, and the original owner would later read it as `\'static`, a dangling reference.'],
          },
          {
            h: 'The drop check in one example',
            lang: 'rust',
            code: r`struct Logger<'a> { sink: &'a mut Vec<String> }

impl Drop for Logger<'_> {
    fn drop(&mut self) { self.sink.push("logger closed".into()); }  // uses the borrow!
}

fn main() {
    let logger;
    let mut lines = Vec::new();     // declared AFTER logger → dropped BEFORE it
    logger = Logger { sink: &mut lines };
    // error[E0597]: lines does not live long enough
    // Variables drop in reverse order, so lines is dropped first, then
    // logger's Drop would push into freed memory. Declare lines first.
}`,
            text: ['Without the `Drop` impl this compiles, because nothing would touch `lines` during cleanup. Std collections use the unstable `#[may_dangle]` to promise they don’t read borrowed data in `drop`, which is why `Vec<&T>` is more relaxed than your own types.'],
          },
        ],
        examples: [
          {
            title: 'Higher-ranked bounds in action',
            note: 'apply_to_all needs a function that works for borrows of any lifetime, because it borrows each line itself, inside the function. That is exactly what for<\'a> expresses. (Closures that return a borrow often can’t be inferred as higher-ranked, so plain fns are used here.)',
            code: r`fn apply_to_all<F>(lines: &[String], f: F) -> Vec<String>
where
    F: for<'a> Fn(&'a str) -> &'a str,
{
    lines.iter().map(|l| f(l.as_str()).to_string()).collect()
}

fn first_word(s: &str) -> &str { s.split_whitespace().next().unwrap_or("") }

struct Parser<F> { rule: F }
impl<F> Parser<F>
where
    F: for<'s> Fn(&'s str) -> Option<&'s str>,
{
    fn run<'t>(&self, text: &'t str) -> Vec<&'t str> {
        text.lines().filter_map(|l| (self.rule)(l)).collect()
    }
}

fn todo_rule(l: &str) -> Option<&str> { l.strip_prefix("TODO: ") }

fn longest<'a>(a: &'a str, b: &'a str) -> &'a str { if a.len() >= b.len() { a } else { b } }

fn main() {
    let lines = vec!["hello rust world".to_string(), "  trim me  ".to_string()];
    println!("{:?}", apply_to_all(&lines, first_word));
    println!("{:?}", apply_to_all(&lines, str::trim));

    let p = Parser { rule: todo_rule };
    let text = String::from("TODO: tests\nnote\nTODO: docs");
    println!("{:?}", p.run(&text));

    // Covariance: a &'static str is accepted where a shorter borrow is needed.
    let local = String::from("a local string");
    let s: &'static str = "static";
    println!("{}", longest(s, &local));
}`,
            output: r`["hello", "trim"]
["hello rust world", "trim me"]
["tests", "docs"]
a local string`,
            experiments: [
              { label: 'Return a borrow of something else', find: 'fn first_word(s: &str) -> &str { s.split_whitespace().next().unwrap_or("") }', replace: 'fn first_word(s: &str) -> &str { let owned = s.to_uppercase(); owned.as_str() }', explain: 'The result must borrow from the input (that’s what the elided lifetime says), but owned is a local that is dropped at the end of the function (E0515).' },
            ],
          },
          {
            title: 'PhantomData chooses variance and ownership',
            note: 'A typed id that stores no T at all, and a raw-pointer wrapper that tells the compiler it owns a T (so the drop check treats it like a Box<T>).',
            code: r`use std::marker::PhantomData;

struct Id<T> { raw: u32, _of: PhantomData<fn() -> T> }  // no T stored; still covariant, Send/Sync
impl<T> Id<T> { fn new(raw: u32) -> Self { Id { raw, _of: PhantomData } } }
impl<T> Clone for Id<T> { fn clone(&self) -> Self { Id::new(self.raw) } }
impl<T> Copy for Id<T> {}

struct User;
struct Order;

fn load_user(id: Id<User>) -> String { format!("user #{}", id.raw) }

struct MyBox<T> { ptr: *mut T, _owns: PhantomData<T> }
impl<T> MyBox<T> {
    fn new(v: T) -> Self { MyBox { ptr: Box::into_raw(Box::new(v)), _owns: PhantomData } }
    fn get(&self) -> &T { unsafe { &*self.ptr } }
}
impl<T> Drop for MyBox<T> {
    fn drop(&mut self) { unsafe { drop(Box::from_raw(self.ptr)) } }
}

struct Noisy(&'static str);
impl Drop for Noisy { fn drop(&mut self) { println!("drop {}", self.0); } }

fn main() {
    let u: Id<User> = Id::new(7);
    let _o: Id<Order> = Id::new(7);
    println!("{}", load_user(u));
    println!("size of Id<User> = {}", std::mem::size_of::<Id<User>>());

    let b = MyBox::new(Noisy("inside MyBox"));
    println!("holding {}", b.get().0);
    drop(b);
    println!("end of main");
}`,
            output: r`user #7
size of Id<User> = 4
holding inside MyBox
drop inside MyBox
end of main`,
            experiments: [
              { label: 'Pass an order id where a user id is expected', find: 'println!("{}", load_user(u));', replace: 'println!("{}", load_user(_o));', explain: 'Id<User> and Id<Order> are different types even though both hold a u32 (E0308). PhantomData makes the type parameter real at zero cost.' },
              { label: 'Remove the PhantomData field', find: 'struct Id<T> { raw: u32, _of: PhantomData<fn() -> T> }  // no T stored; still covariant, Send/Sync', replace: 'struct Id<T> { raw: u32 }', explain: 'A type parameter that no field uses is an error (E0392 “parameter T is never used”). PhantomData is the way to use it without storing a T.' },
            ],
          },
        ],
        remember: [
          "for<'a> Fn(&'a T) = works for every lifetime; Fn(&T) is sugar for it.",
          '&T is covariant; &mut T and Cell<T> are invariant in T.',
          'PhantomData sets variance/ownership for raw-pointer or marker types.',
          'A Drop impl makes borrowed fields need to outlive the value (drop check).',
        ],
        mistake: {
          bad: r`struct Logger<'a> { sink: &'a mut Vec<String> }

impl Drop for Logger<'_> {
    fn drop(&mut self) { self.sink.push("closed".into()); }
}

fn main() {
    let logger;
    let mut lines = Vec::new();
    logger = Logger { sink: &mut lines };
    let _ = &logger;
}`,
          why: 'Locals drop in reverse declaration order: lines (declared second) is dropped before logger, whose Drop then writes into it. The drop check rejects this (E0597).',
          fix: r`struct Logger<'a> { sink: &'a mut Vec<String> }

impl Drop for Logger<'_> {
    fn drop(&mut self) { self.sink.push("closed".into()); }
}

fn main() {
    let mut lines = Vec::new();
    {
        let logger = Logger { sink: &mut lines };
        let _ = &logger;
    }
    println!("{:?}", lines);
}`,
        },
        quiz: {
          q: "Why can't &mut &'static str be used as &mut &'a str?",
          options: ['It could, Rust is just strict', 'You could write a short-lived &str through it that the owner later treats as \'static', 'Because str is unsized', 'Mutable references are always \'static'],
          answer: 1,
          why: '&mut T is invariant in T. If the coercion were allowed, a shorter-lived string could be stored where a \'static one is expected and later read after it was freed.',
        },
      },
      {
        id: 'unsafe-invariants',
        title: 'Unsafe invariants: aliasing, MaybeUninit & repr',
        tag: 'validity vs safety, Stacked/Tree Borrows, NonNull, MaybeUninit, repr(C)',
        official: NOM + 'what-unsafe-does.html',
        intro: '`unsafe` doesn’t switch off the rules; it makes you responsible for them. This lesson lists the rules (the invariants), explains the aliasing model Miri checks, and shows the tools for raw memory: NonNull, MaybeUninit and the repr attributes.',
        points: [
          'Validity invariants must hold at all times, even in unsafe code: a `bool` is 0 or 1, a reference is non-null and aligned and points to a valid value, an enum has a valid discriminant, a `char` is a valid scalar.',
          'Safety invariants are what safe code may assume about a type (`String` holds UTF-8). Unsafe code may break them temporarily but must restore them before safe code can see.',
          'Aliasing: a `&mut T` must be the only way to access that memory while it is live; data behind `&T` must not change (except via UnsafeCell). Stacked Borrows and its successor Tree Borrows are the precise models Miri checks.',
          '`NonNull<T>` is a non-null, covariant raw pointer, so `Option<NonNull<T>>` is pointer-sized. The usual building block for collections.',
          '`MaybeUninit<T>` holds memory that may not be initialised yet; reading it before writing is UB, `assume_init` is your promise that it is ready.',
          '`#[repr(C)]` = C layout (field order kept), `repr(transparent)` = same layout as the single field, `repr(u8)` = fixed enum tag, `repr(packed)` = no padding (unaligned fields).',
        ],
        deep: [
          {
            h: 'The list of undefined behaviour',
            table: {
              head: ['UB', 'Typical cause'],
              rows: [
                ['Dereferencing a dangling, null or unaligned pointer', 'Use-after-free, `ptr.add` off the end'],
                ['Breaking aliasing rules', 'Two live `&mut` to the same data; writing through a pointer derived from `&T`'],
                ['Producing an invalid value', '`transmute::<u8, bool>(2)`, uninitialised `bool`/`&T`/enum, a `str` that isn’t UTF-8'],
                ['Data races', 'Unsynchronised write + access from two threads'],
                ['Calling a function with the wrong ABI', 'Bad FFI signatures'],
                ['Unwinding out of an `extern "C"` function', 'Panics crossing FFI (use `extern "C-unwind"` or catch_unwind)'],
                ['Violating an `unsafe fn`’s documented precondition', '`get_unchecked` out of bounds, `from_utf8_unchecked` on bad bytes'],
              ],
            },
            text: ['Write a `// SAFETY:` comment above every unsafe block saying which precondition holds and why; Clippy’s `undocumented_unsafe_blocks` enforces it.'],
          },
          {
            h: 'Stacked Borrows vs Tree Borrows, briefly',
            text: [
              'Both models track, for every memory location, which pointers are currently allowed to use it. Creating `&mut x` gives a new “tag”; using an older pointer afterwards invalidates the newer ones. Stacked Borrows keeps a stack of tags per location; Tree Borrows (newer, more permissive, `-Zmiri-tree-borrows`) keeps a tree, accepting some common patterns, such as two-phase borrows and raw pointers derived from a mutable reference and used later, that Stacked Borrows rejected.',
              'Practical rules that keep you safe under both: derive all raw pointers from one place and don’t create references while you are using them; don’t create a `&mut` to data that a raw pointer will still be used to access; prefer `ptr::addr_of_mut!`/`&raw mut` over going through a reference.',
            ],
          },
        ],
        examples: [
          {
            title: 'MaybeUninit, NonNull and repr',
            note: 'Initialise an array element by element without a default value; a tiny singly linked stack on NonNull; and the sizes that different repr attributes produce.',
            code: r`use std::mem::{size_of, MaybeUninit};
use std::ptr::NonNull;

fn squares<const N: usize>() -> [String; N] {
    let mut arr: [MaybeUninit<String>; N] = [const { MaybeUninit::uninit() }; N];
    for (i, slot) in arr.iter_mut().enumerate() {
        slot.write(format!("{}", i * i));
    }
    // SAFETY: every element was written in the loop above.
    arr.map(|s| unsafe { s.assume_init() })
}

struct Node { val: i32, next: Option<NonNull<Node>> }
struct Stack { head: Option<NonNull<Node>>, len: usize }
impl Stack {
    fn push(&mut self, val: i32) {
        let node = Box::new(Node { val, next: self.head });
        self.head = Some(NonNull::from(Box::leak(node)));
        self.len += 1;
    }
    fn pop(&mut self) -> Option<i32> {
        self.head.map(|p| {
            // SAFETY: p came from Box::leak in push and is popped exactly once.
            let node = unsafe { Box::from_raw(p.as_ptr()) };
            self.head = node.next;
            self.len -= 1;
            node.val
        })
    }
}
impl Drop for Stack { fn drop(&mut self) { while self.pop().is_some() {} } }

#[allow(dead_code)] struct Rusty { a: u8, b: u32, c: u8 }
#[allow(dead_code)] #[repr(C)] struct CLike { a: u8, b: u32, c: u8 }
#[allow(dead_code)] #[repr(C, packed)] struct Packed { a: u8, b: u32, c: u8 }
#[repr(transparent)] struct Meters(f64);
#[allow(dead_code)] #[repr(u8)] enum Level { Low = 1, High = 9 }

fn main() {
    println!("{:?}", squares::<5>());

    let mut s = Stack { head: None, len: 0 };
    for v in [1, 2, 3] { s.push(v); }
    println!("pop {:?}, len {}", s.pop(), s.len);

    println!("Rusty {}  repr(C) {}  packed {}", size_of::<Rusty>(), size_of::<CLike>(), size_of::<Packed>());
    println!("Meters {}  Level {}  Level::High as u8 = {}", size_of::<Meters>(), size_of::<Level>(), Level::High as u8);
    println!("Option<NonNull<Node>> = {} bytes, *mut Node = {}", size_of::<Option<NonNull<Node>>>(), size_of::<*mut Node>());
    let _ = Meters(1.0).0;
}`,
            output: r`["0", "1", "4", "9", "16"]
pop Some(3), len 2
Rusty 8  repr(C) 12  packed 6
Meters 8  Level 1  Level::High as u8 = 9
Option<NonNull<Node>> = 8 bytes, *mut Node = 8`,
            experiments: [
              { label: 'Read an uninitialised value without unsafe', find: 'arr.map(|s| unsafe { s.assume_init() })', replace: 'arr.map(|s| s.assume_init())', explain: 'assume_init is an unsafe fn: calling it is a promise the memory is initialised. Without an unsafe block it won’t compile (E0133).' },
              { label: 'Dereference a raw pointer in safe code', find: 'let node = unsafe { Box::from_raw(p.as_ptr()) };', replace: 'let node = Box::from_raw(p.as_ptr());', explain: 'Box::from_raw is unsafe: the compiler can’t know the pointer came from a Box and isn’t used again. It must be called in an unsafe block (E0133).' },
            ],
          },
        ],
        remember: [
          'unsafe = you uphold the invariants: valid values, valid pointers, no aliasing violations, no data races.',
          'A &mut is unique while live; never mutate through something derived from &T (except UnsafeCell).',
          'MaybeUninit for delayed initialisation; NonNull for non-null raw pointers.',
          'repr(C) for FFI layout, transparent for newtypes, u8 for enum tags.',
          'Comment every unsafe block with // SAFETY: and run Miri.',
        ],
        mistake: {
          bad: r`fn main() {
    let mut x = 10;
    let r1 = &mut x as *mut i32;
    let r2 = &mut x;              // new unique borrow invalidates r1 (Stacked Borrows)
    unsafe { *r1 += 1; }          // UB: using r1 after r2 was created
    *r2 += 1;
    println!("{x}");
}`,
          why: 'It compiles and prints 12, yet it is undefined behaviour: r1 was invalidated when the unique borrow r2 was created, and Miri reports it. Correct output doesn’t mean correct code.',
          fix: r`fn main() {
    let mut x = 10;
    let p = &mut x as *mut i32;
    unsafe {
        *p += 1;      // use only the raw pointer while it is in play
        *p += 1;
    }
    println!("{x}");
}`,
        },
        quiz: {
          q: 'What does `#[repr(transparent)]` guarantee for struct Meters(f64)?',
          options: ['Fields are reordered for size', 'Meters has exactly the same layout and ABI as f64', 'Meters is Copy', 'Meters is packed'],
          answer: 1,
          why: 'repr(transparent) on a single-field struct guarantees identical layout and calling convention to that field, so it can cross FFI and be transmuted safely.',
        },
      },
      {
        id: 'pin-deep',
        title: 'Pin & Unpin in depth',
        tag: 'self-referential types, Pin<&mut T>, Unpin, PhantomPinned, pin!, projection',
        official: 'https://doc.rust-lang.org/std/pin/index.html',
        intro: 'Async functions compile into state machines that may hold references into themselves. Moving such a value would leave those references pointing at the old location. Pin is the type-level promise “this value won’t move again”, and Unpin marks the (vast majority of) types that don’t care.',
        points: [
          '`Pin<P>` wraps a pointer (`Pin<&mut T>`, `Pin<Box<T>>`) and only promises that the pointee won’t be moved until it is dropped.',
          '`Unpin` is an auto trait: almost every type is Unpin, and for those `Pin` changes nothing (`Pin::new` works, `get_mut` is safe).',
          'Types that are !Unpin: compiler-generated futures from `async`, and types containing `PhantomPinned`. For them, getting `&mut T` out of a `Pin` is unsafe.',
          'Ways to pin: `Box::pin(x)` (heap, any time), `std::pin::pin!(x)` (on the stack, in this scope), or a pinned field in a pinned parent.',
          'Pin projection: from `Pin<&mut Struct>` to a pinned field. Write it with the `pin-project(-lite)` crate rather than by hand.',
          'You mostly meet Pin in `Future::poll(self: Pin<&mut Self>, …)` and when storing futures: `Pin<Box<dyn Future<Output = T>>>`.',
        ],
        deep: [
          {
            h: 'Why moving a self-referential value breaks it',
            lang: 'text',
            code: r`async fn example() {
    let data = [1, 2, 3];
    let first = &data[0];     // reference INTO the future's own state
    some_io().await;          // the state machine pauses here, holding both
    println!("{first}");
}

state machine (one struct):         after a move to a new address:
┌──────────────────────────┐        ┌──────────────────────────┐
│ data  = [1, 2, 3]  @0x100│        │ data  = [1, 2, 3]  @0x900│
│ first = 0x100 ───────────┼─┐      │ first = 0x100 ─────────▶ ??? (old, freed)
└──────────────────────────┘ │      └──────────────────────────┘
         ▲───────────────────┘`,
            text: ['Pin stops the move from happening once polling has started, so internal pointers stay valid. Before the first poll a future can be moved freely; that is why you can pass futures around and only pin them when you are about to poll.'],
          },
          {
            h: 'Pin with and without Unpin',
            table: {
              head: ['Operation', 'T: Unpin', 'T: !Unpin'],
              rows: [
                ['`Pin::new(&mut t)`', 'safe', 'not available (use `pin!` or `Box::pin`)'],
                ['`pin.get_mut()` → `&mut T`', 'safe', '`unsafe get_unchecked_mut`'],
                ['`Pin::into_inner`', 'safe', 'unsafe'],
                ['`pin.as_ref()` → `Pin<&T>`, `&*pin`', 'safe', 'safe (shared access never moves)'],
                ['`pin.set(new_value)`', 'safe', 'safe (drops the old value in place)'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'A self-referential struct, made safe with Pin',
            note: 'Parsed stores a string and a raw pointer to a slice of that same string. PhantomPinned makes it !Unpin, so once it is in a Pin<Box<…>> it can’t be moved and the pointer stays valid.',
            code: r`use std::marker::PhantomPinned;
use std::pin::{pin, Pin};

struct Parsed {
    text: String,
    first_word: *const str,      // points into self.text
    _pin: PhantomPinned,
}

impl Parsed {
    fn new(text: &str) -> Pin<Box<Parsed>> {
        let mut b = Box::pin(Parsed { text: text.to_string(), first_word: "" as *const str, _pin: PhantomPinned });
        let word: *const str = b.text.split_whitespace().next().unwrap_or("");
        // SAFETY: we only write a field; the Parsed value itself is not moved.
        unsafe { b.as_mut().get_unchecked_mut().first_word = word; }
        b
    }
    fn first_word(self: Pin<&Self>) -> &str {
        // SAFETY: first_word points into text, which can't move while we are pinned.
        unsafe { &*self.first_word }
    }
}

struct Counter(u32);   // an ordinary Unpin type

fn main() {
    let p = Parsed::new("hello pinned world");
    println!("first word: {}", p.as_ref().first_word());
    println!("word points into text: {}", std::ptr::eq(p.text.as_ptr(), p.as_ref().first_word().as_ptr()));

    // For Unpin types, Pin is just a wrapper: get_mut is safe.
    let mut c = Counter(1);
    let mut pc = Pin::new(&mut c);
    pc.as_mut().get_mut().0 += 1;
    println!("counter {}", pc.0);

    // pin! pins a value on the stack for the rest of the scope.
    let fut = pin!(async { 40 + 2 });
    println!("pinned future is {} bytes behind a pointer", std::mem::size_of_val(&fut));
}`,
            output: r`first word: hello
word points into text: true
counter 2
pinned future is 8 bytes behind a pointer`,
            experiments: [
              { label: 'Pin::new on a !Unpin type', find: 'let mut pc = Pin::new(&mut c);', replace: 'let mut boxed = Parsed::new("x");\n    let _moved: Parsed = *Pin::into_inner(boxed);\n    let mut pc = Pin::new(&mut c);', explain: 'Pin::into_inner is only safe for Unpin types; Parsed is !Unpin because of PhantomPinned, so moving it out is rejected (E0277 “PhantomPinned cannot be unpinned”).' },
            ],
          },
        ],
        remember: [
          'Pin<P> promises the pointee won’t move again until it is dropped.',
          'Unpin types (almost everything) ignore Pin; async futures and PhantomPinned types don’t.',
          'Pin with Box::pin (heap) or pin! (stack); project with pin-project-lite.',
          'You meet Pin in Future::poll and in Pin<Box<dyn Future>>.',
        ],
        mistake: {
          bad: r`use std::future::Future;

fn main() {
    let fut = async { 1 };
    let mut boxed: Box<dyn Future<Output = i32>> = Box::new(fut);
    let _ = &mut boxed;
    let futs: Vec<Box<dyn Future<Output = i32>>> = vec![boxed];
    // an executor now needs to poll them...
    let f = &mut *futs.into_iter().next().unwrap();
    let _ = std::pin::Pin::new(f);
}`,
          why: 'A future stored as Box<dyn Future> isn’t pinned, and dyn Future isn’t Unpin, so Pin::new can’t be used to poll it (E0277). Store Pin<Box<dyn Future>> from the start.',
          fix: r`use std::future::Future;
use std::pin::Pin;

fn main() {
    let fut = async { 1 };
    let boxed: Pin<Box<dyn Future<Output = i32>>> = Box::pin(fut);
    let futs: Vec<Pin<Box<dyn Future<Output = i32>>>> = vec![boxed];
    let f: Pin<&mut dyn Future<Output = i32>> = futs.into_iter().next().unwrap().as_mut().get_mut().as_mut();
    let _ = f;
    println!("ready to poll");
}`,
        },
        quiz: {
          q: 'Which of these is !Unpin?',
          options: ['String', 'Vec<u8>', 'The future returned by an async fn', 'Box<i32>'],
          answer: 2,
          why: 'Compiler-generated async state machines may hold references into themselves, so they are !Unpin. Ordinary data types are Unpin.',
        },
      },
      {
        id: 'tiny-executor',
        title: 'Build a tiny async executor',
        tag: 'Future, poll, Context, Waker, std::task::Wake, block_on, a task queue',
        official: ASYNC + '02_execution/04_executor.html',
        intro: 'Runtimes like tokio feel magical until you write a small one. An executor is a loop that polls futures; a waker is the callback a future uses to say “poll me again”. With std alone you can build block_on and a multi-task executor in about 80 lines.',
        points: [
          '`Future::poll(self: Pin<&mut Self>, cx: &mut Context) -> Poll<Output>` returns `Ready(v)` or `Pending`.',
          'A future that returns `Pending` must arrange for `cx.waker().wake()` to be called later, or it will never be polled again.',
          '`std::task::Wake` turns an `Arc<YourType>` into a `Waker` without unsafe code.',
          '`block_on` = pin the future, build a waker that unparks the current thread, then loop: poll, park until woken.',
          'A multi-task executor keeps a queue of tasks; each task’s waker pushes the task back onto the queue.',
          'Real runtimes add an I/O reactor (epoll/kqueue/IOCP) that wakes tasks when sockets are ready, timers, and work-stealing threads.',
        ],
        deep: [
          {
            h: 'The contract between futures and executors',
            lang: 'text',
            code: r`executor                         future                       event source
   │  poll(cx) ───────────────────▶ │                                │
   │                                 │ not ready: store cx.waker() ──▶ │ (socket, timer,
   │ ◀────────────────── Pending     │                                │  channel, thread)
   │  (sleep / run other tasks)      │                                │
   │                                 │        ... later ...           │
   │ ◀──────────────────────────────────────────── waker.wake() ──────│
   │  poll(cx) ───────────────────▶ │                                │
   │ ◀────────────────── Ready(v)    │                                │`,
            text: ['Busy-polling in a loop works but burns CPU; correctness only needs that a `Pending` is eventually followed by a `wake()`.'],
          },
        ],
        examples: [
          {
            title: 'block_on and a two-task executor, std only',
            note: 'A Countdown future returns Pending a few times and wakes itself. block_on runs one future to completion; the Executor runs several tasks, each re-queued by its own waker, interleaving them at every .await.',
            code: r`use std::collections::VecDeque;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

// ---------- a hand-written future ----------
struct Countdown { name: &'static str, left: u32 }
impl Future for Countdown {
    type Output = &'static str;
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.left == 0 { return Poll::Ready(self.name); }
        println!("  {} not ready ({} left)", self.name, self.left);
        self.left -= 1;
        cx.waker().wake_by_ref();          // "poll me again soon"
        Poll::Pending
    }
}

// ---------- block_on: one future, park/unpark ----------
struct ThreadWaker(Thread);
impl Wake for ThreadWaker {
    fn wake(self: Arc<Self>) { self.0.unpark(); }
}
fn block_on<F: Future>(fut: F) -> F::Output {
    let mut fut = std::pin::pin!(fut);
    let waker = Waker::from(Arc::new(ThreadWaker(thread::current())));
    let mut cx = Context::from_waker(&waker);
    loop {
        match fut.as_mut().poll(&mut cx) {
            Poll::Ready(v) => return v,
            Poll::Pending => thread::park(),
        }
    }
}

// ---------- a tiny multi-task executor ----------
type BoxFut = Pin<Box<dyn Future<Output = ()> + Send>>;
struct Task { fut: Mutex<Option<BoxFut>>, queue: Arc<Mutex<VecDeque<Arc<Task>>>> }
impl Wake for Task {
    fn wake(self: Arc<Self>) { let q = self.queue.clone(); q.lock().unwrap().push_back(self); }
}
struct Executor { queue: Arc<Mutex<VecDeque<Arc<Task>>>> }
impl Executor {
    fn spawn(&self, f: impl Future<Output = ()> + Send + 'static) {
        let t = Arc::new(Task { fut: Mutex::new(Some(Box::pin(f))), queue: self.queue.clone() });
        self.queue.lock().unwrap().push_back(t);
    }
    fn run(&self) {
        let mut polls = 0;
        loop {
            let next = self.queue.lock().unwrap().pop_front();
            let Some(task) = next else { break };
            let mut slot = task.fut.lock().unwrap();
            if let Some(mut fut) = slot.take() {
                polls += 1;
                let waker = Waker::from(task.clone());
                if fut.as_mut().poll(&mut Context::from_waker(&waker)).is_pending() {
                    *slot = Some(fut);
                }
            }
        }
        println!("executor finished after {polls} polls");
    }
}

fn main() {
    println!("block_on:");
    let who = block_on(Countdown { name: "solo", left: 2 });
    println!("  -> {who} done");

    println!("executor:");
    let ex = Executor { queue: Arc::new(Mutex::new(VecDeque::new())) };
    for (name, n) in [("A", 2), ("B", 1)] {
        ex.spawn(async move {
            let r = Countdown { name, left: n }.await;
            println!("  task {r} finished");
        });
    }
    ex.run();
}`,
            output: r`block_on:
  solo not ready (2 left)
  solo not ready (1 left)
  -> solo done
executor:
  A not ready (2 left)
  B not ready (1 left)
  A not ready (1 left)
  task B finished
  task A finished
executor finished after 5 polls`,
            experiments: [
              { label: 'Forget to put a pending task back', find: '                if fut.as_mut().poll(&mut Context::from_waker(&waker)).is_pending() {\n                    *slot = Some(fut);\n                }', replace: '                let _ = fut.as_mut().poll(&mut Context::from_waker(&waker));', explain: 'It compiles, but a task that returned Pending is dropped after its first poll, which cancels it. Its waker still re-queues the task, but the slot is empty, so neither task ever finishes. Executors must keep pending futures until they complete.' },
              { label: 'Spawn a future that is not Send', find: '        ex.spawn(async move {\n            let r = Countdown { name, left: n }.await;', replace: '        ex.spawn(async move {\n            let rc = std::rc::Rc::new(1);\n            let r = Countdown { name, left: n }.await;\n            let _ = rc;', explain: 'An Rc held across .await is part of the future’s state, and Rc isn’t Send, so the future isn’t Send and spawn rejects it (E0277). This is the classic tokio::spawn error too.' },
            ],
          },
        ],
        remember: [
          'poll returns Ready or Pending; Pending must be followed by a wake.',
          'std::task::Wake turns Arc<T> into a Waker with no unsafe.',
          'block_on = pin + waker that unparks + loop { poll; park }.',
          'Executors re-queue tasks from their wakers; runtimes add I/O reactors and timers.',
        ],
        mistake: {
          bad: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

struct Once(bool);
impl Future for Once {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<()> {
        if self.0 { Poll::Ready(()) } else { self.0 = true; Poll::Pending }
    }
}

fn main() {
    let f = Once(false);
    let _ = f;
    println!("this future never wakes its task");
    let _x: u8 = 300;
}`,
          why: 'Two bugs. The future returns Pending without calling the waker, so a real executor would never poll it again. And 300 doesn’t fit in a u8, which the compiler rejects outright (literal out of range).',
          fix: r`use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

struct Once(bool);
impl Future for Once {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        if self.0 { Poll::Ready(()) } else { self.0 = true; cx.waker().wake_by_ref(); Poll::Pending }
    }
}

fn main() {
    let f = Once(false);
    let _ = f;
    println!("wakes itself before returning Pending");
    let _x: u16 = 300;
}`,
        },
        quiz: {
          q: 'A future returns Poll::Pending but never calls wake. What happens under a normal executor?',
          options: ['It is polled again immediately', 'It is never polled again, so the task hangs', 'It panics', 'The executor cancels it'],
          answer: 1,
          why: 'Executors only re-poll a task when its waker fires. Without a wake the task just sits there forever; this is a classic custom-future bug.',
        },
      },
      {
        id: 'async-streams',
        title: 'Streams, select & cancellation',
        tag: 'Stream/poll_next, join vs select, timeouts, drop = cancel, cancel safety',
        official: ASYNC + '05_streams/01_chapter.html',
        intro: 'Real async programs wait on many things at once: several requests, a stream of messages and a shutdown signal. join waits for all, select for the first, and in Rust cancelling a future is simply dropping it, which is powerful but needs care.',
        points: [
          'A Stream is the async Iterator: `poll_next` returns `Ready(Some(item))`, `Ready(None)` or `Pending`. Use `futures::Stream` / `tokio_stream` with `StreamExt::next().await`.',
          '`join!(a, b)` polls both until both finish (concurrency, not parallelism). `try_join!` stops at the first error.',
          '`select!` polls several futures and runs the branch of the first to finish; the others are dropped.',
          'Dropping a future cancels it at its current `.await` point. Nothing after that `.await` runs (destructors do).',
          'Cancel safety: a future is cancel-safe if dropping it at an `.await` loses no data. `recv()` on a channel is; `read_exact` into a buffer is not.',
          'Timeouts are just `select` with a timer: `tokio::time::timeout(dur, fut)`.',
        ],
        deep: [
          {
            h: 'select and timeouts with tokio',
            lang: 'rust',
            code: r`use tokio::{select, sync::mpsc, time::{sleep, timeout, Duration}};
use tokio_stream::{wrappers::ReceiverStream, StreamExt};

#[tokio::main]
async fn main() {
    let (tx, rx) = mpsc::channel::<u32>(8);
    tokio::spawn(async move {
        for i in 1..=5 { tx.send(i).await.unwrap(); sleep(Duration::from_millis(50)).await; }
    });

    let mut stream = ReceiverStream::new(rx).map(|n| n * 10);
    let shutdown = sleep(Duration::from_millis(180));
    tokio::pin!(shutdown);

    loop {
        select! {
            Some(v) = stream.next() => println!("got {v}"),
            _ = &mut shutdown => { println!("shutting down"); break; }
        }
    }

    match timeout(Duration::from_millis(10), sleep(Duration::from_secs(1))).await {
        Ok(_) => println!("finished"),
        Err(_) => println!("timed out (the sleep future was dropped = cancelled)"),
    }
}`,
            text: ['`select!` in a loop must only use cancel-safe branches: the losing futures are dropped every iteration. Keep long-lived futures (like `shutdown`) pinned outside the loop and poll them by `&mut`.'],
          },
          {
            h: 'join vs select vs spawn',
            table: {
              head: ['Tool', 'Waits for', 'Runs in parallel?', 'Losers'],
              rows: [
                ['`join!` / `join_all`', 'all', 'no (same task)', '—'],
                ['`try_join!`', 'all, or first error', 'no', 'dropped on error'],
                ['`select!`', 'first', 'no', 'dropped (cancelled)'],
                ['`tokio::spawn` + `JoinHandle`', 'whatever you await', 'yes (multi-thread runtime)', 'keep running unless aborted'],
                ['`JoinSet`', 'tasks as they finish', 'yes', '`abort_all` on drop'],
              ],
            },
            text: [],
          },
        ],
        examples: [
          {
            title: 'A stream, join and select from scratch',
            note: 'A minimal Stream trait with poll_next, a Ticks stream, and hand-written join and select futures, driven by a busy-polling block_on. Select returns the winner and drops the loser, which runs its destructor: that is cancellation.',
            code: r`use std::future::Future;
use std::pin::{pin, Pin};
use std::task::{Context, Poll, Waker};

trait Stream { type Item; fn poll_next(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>>; }

struct Ticks { n: u32, max: u32 }
impl Stream for Ticks {
    type Item = u32;
    fn poll_next(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<Option<u32>> {
        if self.n >= self.max { return Poll::Ready(None); }
        self.n += 1;
        Poll::Ready(Some(self.n))
    }
}

// A future that needs "steps" polls, and reports when it is dropped unfinished.
struct Work { name: &'static str, steps: u32, done: bool }
impl Future for Work {
    type Output = &'static str;
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<&'static str> {
        if self.steps == 0 { self.done = true; return Poll::Ready(self.name); }
        self.steps -= 1;
        cx.waker().wake_by_ref();
        Poll::Pending
    }
}
impl Drop for Work {
    fn drop(&mut self) { if !self.done { println!("  {} cancelled with {} steps left", self.name, self.steps); } }
}

enum Either<A, B> { Left(A), Right(B) }
async fn select<A: Future, B: Future>(a: A, b: B) -> Either<A::Output, B::Output> {
    let (mut a, mut b) = (pin!(a), pin!(b));
    std::future::poll_fn(|cx| {
        if let Poll::Ready(v) = a.as_mut().poll(cx) { return Poll::Ready(Either::Left(v)); }
        if let Poll::Ready(v) = b.as_mut().poll(cx) { return Poll::Ready(Either::Right(v)); }
        Poll::Pending
    }).await
}

async fn join<A: Future, B: Future>(a: A, b: B) -> (A::Output, B::Output) {
    let (mut a, mut b) = (pin!(a), pin!(b));
    let (mut ra, mut rb) = (None, None);
    std::future::poll_fn(|cx| {
        if ra.is_none() { if let Poll::Ready(v) = a.as_mut().poll(cx) { ra = Some(v); } }
        if rb.is_none() { if let Poll::Ready(v) = b.as_mut().poll(cx) { rb = Some(v); } }
        if ra.is_some() && rb.is_some() { Poll::Ready((ra.take().unwrap(), rb.take().unwrap())) } else { Poll::Pending }
    }).await
}

fn block_on<F: Future>(f: F) -> F::Output {
    let mut f = pin!(f);
    let mut cx = Context::from_waker(Waker::noop());
    loop { if let Poll::Ready(v) = f.as_mut().poll(&mut cx) { return v; } }
}

fn main() {
    let mut ticks = pin!(Ticks { n: 0, max: 3 });
    let mut cx = Context::from_waker(Waker::noop());
    while let Poll::Ready(Some(t)) = ticks.as_mut().poll_next(&mut cx) { println!("tick {t}"); }

    let (x, y) = block_on(join(Work { name: "fetch", steps: 3, done: false }, Work { name: "parse", steps: 1, done: false }));
    println!("join -> {x} and {y}");

    println!("select:");
    match block_on(select(Work { name: "slow request", steps: 5, done: false }, Work { name: "timeout", steps: 2, done: false })) {
        Either::Left(w) => println!("  winner: {w}"),
        Either::Right(w) => println!("  winner: {w}"),
    }
}`,
            output: r`tick 1
tick 2
tick 3
join -> fetch and parse
select:
  slow request cancelled with 2 steps left
  winner: timeout`,
            experiments: [
              { label: 'Poll a future without pinning it', find: '    let (mut a, mut b) = (pin!(a), pin!(b));\n    std::future::poll_fn(|cx| {\n        if let Poll::Ready(v) = a.as_mut().poll(cx) { return Poll::Ready(Either::Left(v)); }', replace: '    let (mut a, mut b) = (a, pin!(b));\n    std::future::poll_fn(|cx| {\n        if let Poll::Ready(v) = Pin::new(&mut a).poll(cx) { return Poll::Ready(Either::Left(v)); }', explain: 'A generic future A may be !Unpin, so Pin::new(&mut a) isn’t allowed (E0277 “A cannot be unpinned”). Pin it first with pin! or Box::pin.' },
            ],
          },
        ],
        remember: [
          'Stream = async iterator (poll_next); use StreamExt::next().await.',
          'join waits for all, select for the first; losers of select are dropped.',
          'Dropping a future cancels it at its current .await.',
          'Only use cancel-safe futures in a select! loop; pin long-lived ones outside.',
        ],
        mistake: {
          bad: r`// tokio, inside a loop:
// loop {
//     select! {
//         n = reader.read_exact(&mut buf) => handle(&buf),   // NOT cancel-safe
//         _ = tick.tick() => println!("tick"),
//     }
// }
fn main() {
    let partial: Vec<u8> = vec![1, 2];
    let lost: usize = partial.len();
    let total: u32 = lost;
    println!("{total}");
}`,
          why: 'If the tick wins, read_exact is dropped mid-read and the bytes it already read are lost. (The runnable part also mixes usize and u32, which the compiler rejects: E0308.)',
          fix: r`// Read into a buffer owned outside the select, with a cancel-safe call:
// loop {
//     select! {
//         n = reader.read_buf(&mut buf) => { /* bytes stay in buf */ }
//         _ = tick.tick() => println!("tick"),
//     }
// }
fn main() {
    let partial: Vec<u8> = vec![1, 2];
    let kept: usize = partial.len();
    let total = u32::try_from(kept).unwrap();
    println!("{total}");
}`,
        },
        quiz: {
          q: 'In Rust async, how do you cancel a future?',
          options: ['Call future.cancel()', 'Drop it', 'Send it a signal', 'You can’t'],
          answer: 1,
          why: 'Futures only make progress when polled. Dropping one means it is never polled again and its state (including destructors) is cleaned up; select!, timeout and abort all work this way.',
        },
      },
      {
        id: 'proc-macros',
        title: 'Procedural macros step by step',
        tag: 'derive, attribute, function-like, TokenStream, syn, quote',
        official: 'https://doc.rust-lang.org/reference/procedural-macros.html',
        intro: 'Procedural macros are Rust functions that run inside the compiler: they receive a TokenStream and return a new one. They power #[derive(Serialize)], #[tokio::main] and sqlx::query!. Writing one is mostly parsing with syn and generating with quote.',
        points: [
          'Three kinds: `#[proc_macro_derive(Name)]` (adds impls next to a type), `#[proc_macro_attribute]` (rewrites the item it’s attached to), `#[proc_macro]` (function-like, `my_macro!(…)`).',
          'They live in their own crate with `proc-macro = true` in `[lib]`, and can only export macros.',
          '`syn` parses tokens into a syntax tree (`DeriveInput`, `ItemFn`); `quote!` turns Rust-looking code with `#var` interpolation back into tokens; `proc-macro2` makes them testable.',
          'Report errors with `syn::Error::new_spanned(node, "msg").to_compile_error()`, so the user sees a red squiggle on their code, not a panic.',
          'Use `cargo expand` to see what a macro generates. Prefer `macro_rules!` when it can do the job: faster to compile and simpler.',
        ],
        deep: [
          {
            h: 'A derive macro: #[derive(Describe)]',
            lang: 'rust',
            code: r`// describe-derive/Cargo.toml
// [lib]
// proc-macro = true
// [dependencies]
// syn = { version = "2", features = ["full"] }
// quote = "1"
// proc-macro2 = "1"

use proc_macro::TokenStream;
use quote::quote;
use syn::{parse_macro_input, Data, DeriveInput, Fields};

#[proc_macro_derive(Describe)]
pub fn derive_describe(input: TokenStream) -> TokenStream {
    let ast = parse_macro_input!(input as DeriveInput);
    let name = &ast.ident;
    let fields = match &ast.data {
        Data::Struct(s) => match &s.fields {
            Fields::Named(f) => f.named.iter().map(|f| f.ident.clone().unwrap()).collect::<Vec<_>>(),
            _ => vec![],
        },
        _ => return syn::Error::new_spanned(&ast, "Describe only supports structs")
            .to_compile_error().into(),
    };
    let names = fields.iter().map(|f| f.to_string());
    quote! {
        impl #name {
            pub fn describe(&self) -> String {
                let mut parts = Vec::new();
                #( parts.push(format!("{}={:?}", #names, self.#fields)); )*
                format!("{} {{ {} }}", stringify!(#name), parts.join(", "))
            }
        }
    }
    .into()
}`,
            text: ['`#( … )*` repeats once per element of the iterators used inside, just like `$( … )*` in macro_rules.'],
          },
          {
            h: 'Attribute and function-like macros',
            lang: 'rust',
            code: r`// #[timed] fn work() { … }   →   prints how long work() took
#[proc_macro_attribute]
pub fn timed(_args: TokenStream, item: TokenStream) -> TokenStream {
    let f = parse_macro_input!(item as syn::ItemFn);
    let (attrs, vis, sig, body) = (&f.attrs, &f.vis, &f.sig, &f.block);
    let name = sig.ident.to_string();
    quote! {
        #(#attrs)* #vis #sig {
            let __start = std::time::Instant::now();
            let __result = (|| #body)();
            eprintln!("{} took {:?}", #name, __start.elapsed());
            __result
        }
    }
    .into()
}

// sql!(SELECT * FROM users)  →  a checked &'static str at compile time
#[proc_macro]
pub fn sql(input: TokenStream) -> TokenStream {
    let text = input.to_string();
    if !text.to_uppercase().starts_with("SELECT") {
        return quote! { compile_error!("only SELECT is allowed") }.into();
    }
    quote! { #text }.into()
}`,
            text: [],
          },
        ],
        examples: [
          {
            title: 'What a derive expands to',
            note: 'You can’t define a proc macro in a single-file program, so here is the code #[derive(Describe)] would generate, written by hand, next to a macro_rules! version that does the same job for simple structs.',
            code: r`// What the proc macro above would generate for Point:
#[derive(Debug)]
struct Point { x: i32, y: i32 }
impl Point {
    pub fn describe(&self) -> String {
        let mut parts = Vec::new();
        parts.push(format!("{}={:?}", "x", self.x));
        parts.push(format!("{}={:?}", "y", self.y));
        format!("{} {{ {} }}", stringify!(Point), parts.join(", "))
    }
}

// The same idea with macro_rules!: it must see the struct definition itself.
macro_rules! describable {
    (struct $name:ident { $($field:ident : $ty:ty),* $(,)? }) => {
        #[derive(Debug)]
        struct $name { $($field: $ty),* }
        impl $name {
            fn describe(&self) -> String {
                let parts: Vec<String> = vec![$(format!("{}={:?}", stringify!($field), self.$field)),*];
                format!("{} {{ {} }}", stringify!($name), parts.join(", "))
            }
        }
    };
}

describable!(struct User { name: String, age: u8 });

fn main() {
    println!("{}", Point { x: 3, y: -1 }.describe());
    println!("{}", User { name: "Ana".into(), age: 31 }.describe());
}`,
            output: r`Point { x=3, y=-1 }
User { name="Ana", age=31 }`,
            experiments: [
              { label: 'Call the macro with a tuple struct', find: 'describable!(struct User { name: String, age: u8 });', replace: 'describable!(struct User(String, u8));\nstruct Unused;', explain: 'The macro’s only rule expects named fields in braces, so no rule matches (“no rules expected the token”). A proc macro could handle every shape and report a nicer error with a span.' },
            ],
          },
        ],
        remember: [
          'derive adds impls, attribute rewrites an item, function-like is macro!(…).',
          'proc-macro = true crate; syn to parse, quote! to generate, proc-macro2 to test.',
          'Report errors with syn::Error::to_compile_error, never panic.',
          'cargo expand shows the output; use macro_rules! when it is enough.',
        ],
        mistake: {
          bad: r`macro_rules! square {
    ($x:expr) => { $x * $x };
}

fn main() {
    let n = square!(2 + 3);
    let wrong: u8 = n;
    println!("{wrong}");
}`,
          why: '$x:expr is substituted as a whole expression, so square!(2 + 3) is 25, not 11 (macros aren’t text substitution). But n is an i32 and can’t be assigned to a u8 without conversion (E0308).',
          fix: r`macro_rules! square {
    ($x:expr) => { $x * $x };
}

fn main() {
    let n = square!(2 + 3);
    let right: i32 = n;
    println!("{right}");
}`,
        },
        quiz: {
          q: 'Which crate turns Rust-looking code with #var placeholders into a TokenStream?',
          options: ['syn', 'quote', 'serde', 'proc-macro-error'],
          answer: 1,
          why: 'quote! builds tokens from a template with #interpolation and #(…)* repetition. syn goes the other way, parsing tokens into a syntax tree.',
        },
      },
    ],
  },
];
