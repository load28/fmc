//! Emit the demo player dataset as JSON on stdout.
//! Usage: gen_demo [count] [seed]
//! The web app's SSR demo mode consumes this at build time (npm run gen:demo).

fn main() {
    let mut args = std::env::args().skip(1);
    let count: u32 = args.next().and_then(|a| a.parse().ok()).unwrap_or(2000);
    let seed: u64 = args.next().and_then(|a| a.parse().ok()).unwrap_or(20260718);
    let players = fm_parser::demo::generate(count, seed);
    println!("{}", serde_json::to_string(&players).expect("serialize demo players"));
}
