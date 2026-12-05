// Templates for the free Playground page.
export const STARTERS = [
  { title: 'Hello', code: `fn main() {\n    let crabs = ["Ferris", "Corro", "Rusty"];\n    for (i, name) in crabs.iter().enumerate() {\n        println!("{}. {name} says hi", i + 1);\n    }\n}` },
  { title: 'Struct + impl', code: `#[derive(Debug)]\nstruct Account { owner: String, balance: i64 }\n\nimpl Account {\n    fn deposit(&mut self, amount: i64) { self.balance += amount; }\n}\n\nfn main() {\n    let mut acc = Account { owner: "Ana".into(), balance: 0 };\n    acc.deposit(50);\n    println!("{:?}", acc);\n}` },
  { title: 'Iterators', code: `fn main() {\n    let words = ["rust", "is", "fun", "and", "fast"];\n    let long: Vec<String> = words\n        .iter()\n        .filter(|w| w.len() > 2)\n        .map(|w| w.to_uppercase())\n        .collect();\n    println!("{:?}", long);\n}` },
  { title: 'Error handling', code: `fn half(n: i32) -> Result<i32, String> {\n    if n % 2 == 0 { Ok(n / 2) } else { Err(format!("{n} is odd")) }\n}\n\nfn main() {\n    for n in [10, 7] {\n        match half(n) {\n            Ok(v) => println!("half of {n} is {v}"),\n            Err(e) => println!("error: {e}"),\n        }\n    }\n}` },
];
