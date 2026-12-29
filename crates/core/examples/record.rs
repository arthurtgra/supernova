//! Joga mirando mal em iguais e grava a partida em `fixtures/replay.txt`, usada pelos testes de repetição em
//! Rust nativo e em WASM. Rode de novo quando uma mudança de regra for intencional.
//!
//! Formato: `semente passos hash` e, em cada linha seguinte, `passo ângulo*1024`. O valor 9999 no
//! lugar do ângulo é uma supernova.
use std::fmt::Write;
use supernova_core::Game;

fn main() {
    // Curta, mas passando por ouro e urânio.
    let (game, text) = (2026..)
        .map(record)
        .find(|(game, _)| (3..=8).contains(&game.era()))
        .unwrap();
    std::fs::write("fixtures/replay.txt", &text).unwrap();
    println!(
        "{} entradas, era {}, {} pontos: {}",
        text.lines().count() - 1,
        game.era(),
        game.score(),
        text.lines().next().unwrap()
    );
}

fn record(seed: u32) -> (Game, String) {
    let mut game = Game::new(seed);
    let mut lines = String::new();
    let mut random = seed;
    while !game.is_over() && game.era() <= 8 {
        if game.supernova_value() > 0 {
            writeln!(lines, "{} 9999", game.steps()).unwrap();
            game.supernova();
            game.advance(1000.0 / 120.0);
        }
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        // Erra a mira em dois de cada três lançamentos.
        let angle = if (random >> 4).is_multiple_of(3) {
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
