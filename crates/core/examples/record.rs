//! Joga mirando em iguais, com erros, e grava a partida em `fixtures/replay.txt`, usada pelos testes de repetição em
//! Rust nativo e em WASM. Rode de novo quando uma mudança de regra for intencional.
//!
//! Formato: `semente passos hash` e, em cada linha seguinte, `passo ângulo*1024`.
use std::fmt::Write;
use supernova_core::Game;
use supernova_core::config::Kind;

fn main() {
    // Longa o bastante para usar todas as chances do lançador.
    let (game, text) = (2026..)
        .map(record)
        .find(|(game, _)| game.best() >= Kind::Gold)
        .unwrap();
    std::fs::write("fixtures/replay.txt", &text).unwrap();
    println!(
        "{} entradas, até {:?}, {} pontos: {}",
        text.lines().count() - 1,
        game.best(),
        game.score(),
        text.lines().next().unwrap()
    );
}

fn record(seed: u32) -> (Game, String) {
    let mut game = Game::new(seed);
    let mut lines = String::new();
    let mut random = seed;
    while !game.is_over() {
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        // Erra a mira em um de cada oito lançamentos.
        let angle = if !(random >> 4).is_multiple_of(8) {
            aim(&game)
        } else {
            (random >> 16) % 6434
        };
        writeln!(lines, "{} {angle}", game.steps()).unwrap();
        game.launch(angle as f32 / 1024.0);
        for _ in 0..30 + (random >> 8) % 90 {
            game.advance(1000.0 / 120.0);
        }
    }
    let header = format!("{seed} {} {}\n", game.steps(), game.state_hash());
    (game, header + &lines)
}

/// Ângulo (x1024) de uma partícula igual à vista ou, sem nenhuma, do lado mais baixo.
fn aim(game: &Game) -> u32 {
    let quantize = |angle: f32| (angle.rem_euclid(std::f32::consts::TAU) * 1024.0) as u32;
    let landing = |angle: u32| game.preview(angle as f32 / 1024.0);
    let visible = game.bodies().iter().find_map(|b| {
        let angle = quantize(b.y.atan2(b.x));
        let touch = b.x.hypot(b.y) + b.radius + game.current().radius();
        (b.kind == game.current() && landing(angle) < touch + 0.01).then_some(angle)
    });
    visible.unwrap_or_else(|| {
        (0..64)
            .map(|i| i * 100)
            .min_by(|&a, &b| landing(a).total_cmp(&landing(b)))
            .unwrap()
    })
}
