//! Os robôs só usam o que o jogador vê: partículas e linha de mira.
use std::f32::consts::TAU;
use supernova_core::Game;
use supernova_core::config::Kind;

const STEP_MS: f32 = 1000.0 / 120.0;
const DIRECTIONS: u32 = 96;

#[derive(Clone, Copy, PartialEq)]
pub enum Aim {
    Random,
    /// Mira em iguais à vista; sem nenhum, no lado mais baixo.
    Simple,
    /// Também encosta cada peça em quem está perto dela na cadeia, preparando a próxima fusão.
    Careful,
}

#[derive(Clone, Copy)]
pub struct Robot {
    pub name: &'static str,
    pub aim: Aim,
    /// Passos entre lançamentos.
    pub every: u32,
}

#[derive(Clone, Copy)]
pub struct Outcome {
    pub supernovas: u32,
    pub launches: u32,
    pub score: u32,
    pub minutes: f32,
    /// Maior elemento criado, na ordem da cadeia.
    pub best: u32,
    pub finished: bool,
}

pub fn play(robot: Robot, seed: u32, max_launches: u32) -> Outcome {
    let mut game = Game::new(seed);
    let mut random = seed;
    let (mut launches, mut best) = (0, 0);
    while !game.is_over() && launches < max_launches {
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        let angle = match robot.aim {
            Aim::Random => (random >> 16) as f32 / 65536.0 * TAU,
            Aim::Simple => simple(&game),
            Aim::Careful => careful(&game),
        };
        game.launch(angle);
        launches += 1;
        for _ in 0..robot.every {
            game.advance(STEP_MS);
        }
        let chain = game.bodies().iter().filter(|b| b.kind <= Kind::Xenon);
        best = best.max(chain.map(|b| b.kind as u32).max().unwrap_or(0));
    }
    Outcome {
        supernovas: game.era() - 1,
        launches,
        score: game.score(),
        minutes: game.steps() as f32 / 7200.0,
        best,
        finished: game.is_over(),
    }
}

fn directions() -> impl Iterator<Item = f32> {
    (0..DIRECTIONS).map(|i| i as f32 * TAU / DIRECTIONS as f32)
}

fn simple(game: &Game) -> f32 {
    let equal = game
        .bodies()
        .iter()
        .filter(|b| b.kind == game.current())
        .map(|b| {
            let touch = b.x.hypot(b.y) + b.radius + game.current().radius();
            (b.y.atan2(b.x), touch)
        })
        .filter(|&(angle, touch)| game.preview(angle) < touch + 0.01)
        .min_by(|a, b| a.1.total_cmp(&b.1));
    if let Some((angle, _)) = equal {
        return angle;
    }
    directions()
        .min_by(|&a, &b| game.preview(a).total_cmp(&game.preview(b)))
        .unwrap()
}

fn careful(game: &Game) -> f32 {
    let current = game.current();
    let value = |angle: f32| {
        let landing = game.preview(angle);
        let (x, y) = (angle.cos() * landing, angle.sin() * landing);
        let mut value = -2.0 * (landing + current.radius());
        for b in game.bodies() {
            let gap = (b.x - x).hypot(b.y - y) - b.radius - current.radius();
            if gap > 0.03 {
                continue;
            }
            value += match b.kind as i32 - current as i32 {
                0 => 3.0,
                1 => 0.6,
                2 => 0.2,
                // Peça pequena enterrada sob uma grande não se funde mais.
                -8..=-1 => -0.4,
                _ => 0.0,
            };
        }
        value
    };
    directions()
        .chain(game.bodies().iter().map(|b| b.y.atan2(b.x)))
        .max_by(|&a, &b| value(a).total_cmp(&value(b)))
        .unwrap()
}
