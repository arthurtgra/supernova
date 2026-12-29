//! Joga muitas partidas com robôs e grava os resultados em `docs/BALANCE.md`.
//!
//! `cargo run --release -p supernova-balance -- [partidas]`. Só grava com as 1.000 padrão.
mod robots;

use robots::{Aim, Outcome, Robot, play};
use std::fmt::Write;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Instant;

const GAMES: u32 = 1000;
const MAX_LAUNCHES: u32 = 2000;
const ROBOTS: [Robot; 3] = [
    Robot {
        name: "Ao acaso, explode assim que pode",
        aim: Aim::Random,
        extra_iron: 0,
    },
    Robot {
        name: "Simples, explode assim que pode",
        aim: Aim::Simple,
        extra_iron: 0,
    },
    Robot {
        name: "Simples, espera 2 ferros a mais",
        aim: Aim::Simple,
        extra_iron: 2,
    },
];

fn main() {
    let games = std::env::args()
        .nth(1)
        .map_or(GAMES, |n| n.parse().expect("número de partidas"));
    let start = Instant::now();
    let mut table = String::from(
        "| Robô | Supernovas p10 / mediana / p90 | Máx. | Lançamentos (mediana) | Minutos (mediana) | Pontos (mediana) | Sem fim |\n|---|---|---|---|---|---|---|\n",
    );
    for robot in ROBOTS {
        let outcomes = simulate(robot, games);
        let of = |value: fn(&Outcome) -> f32| {
            let mut values: Vec<f32> = outcomes.iter().map(value).collect();
            values.sort_by(f32::total_cmp);
            move |at: f32| values[((values.len() - 1) as f32 * at) as usize]
        };
        let novas = of(|o| o.supernovas as f32);
        writeln!(
            table,
            "| {} | {} / {} / {} | {} | {} | {:.1} | {} | {} |",
            robot.name,
            novas(0.1),
            novas(0.5),
            novas(0.9),
            novas(1.0),
            of(|o| o.launches as f32)(0.5),
            of(|o| o.minutes)(0.5),
            of(|o| o.score as f32)(0.5),
            outcomes.iter().filter(|o| !o.finished).count(),
        )
        .unwrap();
    }
    println!("{table}\n{games} partidas cada, {:.0?}", start.elapsed());
    if games == GAMES {
        let text = format!(
            "# Equilíbrio\n\nGerado por `cargo run --release -p supernova-balance`: {GAMES} partidas por robô, um lançamento por segundo, até {MAX_LAUNCHES} lançamentos. \"Sem fim\" conta as que chegaram a esse teto. As decisões estão em `DECISIONS.md`.\n\n{table}"
        );
        std::fs::write("docs/BALANCE.md", text).unwrap();
    }
}

fn simulate(robot: Robot, games: u32) -> Vec<Outcome> {
    let next = AtomicU32::new(0);
    let threads = std::thread::available_parallelism().map_or(1, usize::from);
    std::thread::scope(|scope| {
        let workers: Vec<_> = (0..threads)
            .map(|_| {
                scope.spawn(|| {
                    let mut done = Vec::new();
                    loop {
                        let seed = next.fetch_add(1, Ordering::Relaxed);
                        if seed >= games {
                            return done;
                        }
                        done.push(play(robot, seed + 1, MAX_LAUNCHES));
                    }
                })
            })
            .collect();
        workers
            .into_iter()
            .flat_map(|w| w.join().unwrap())
            .collect()
    })
}
