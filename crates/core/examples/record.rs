//! Joga ao acaso e grava a partida em `fixtures/replay.txt`, usada pelos testes de repetição em
//! Rust nativo e em WASM. Rode de novo quando uma mudança de regra for intencional.
//!
//! Formato: `semente passos hash` e, em cada linha seguinte, `passo ângulo*1024`.
use std::fmt::Write;
use supernova_core::Game;

fn main() {
    let seed = 2026;
    let mut game = Game::new(seed);
    let mut lines = String::new();
    let mut random = 12345_u32;
    while !game.is_over() {
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        let angle = (random >> 16) % 6434;
        writeln!(lines, "{} {angle}", game.steps()).unwrap();
        game.launch(angle as f32 / 1024.0);
        for _ in 0..30 + (random >> 8) % 90 {
            game.advance(1000.0 / 120.0);
        }
    }
    let header = format!("{seed} {} {}\n", game.steps(), game.state_hash());
    std::fs::write("fixtures/replay.txt", header.clone() + &lines).unwrap();
    print!("{} lançamentos: {header}", lines.lines().count());
}
