//! Os robôs só usam o que o jogador vê: partículas, linha de mira e botão Supernova.
use std::f32::consts::TAU;
use supernova_core::Game;

const STEP_MS: f32 = 1000.0 / 120.0;
/// Uma pessoa lança a cada segundo, mais ou menos.
const LAUNCH_EVERY: u32 = 120;
const DIRECTIONS: u32 = 64;

#[derive(Clone, Copy, PartialEq)]
pub enum Aim {
    Random,
    /// Mira em iguais à vista; sem nenhum, no lado mais baixo.
    Simple,
}

#[derive(Clone, Copy)]
pub struct Robot {
    pub name: &'static str,
    pub aim: Aim,
    /// Ferros que espera além do exigido. Com a derrota em contagem, explode com o que tiver.
    pub extra_iron: u32,
}

#[derive(Clone, Copy)]
pub struct Outcome {
    pub supernovas: u32,
    pub launches: u32,
    pub score: u32,
    pub minutes: f32,
    pub finished: bool,
}

pub fn play(robot: Robot, seed: u32, max_launches: u32) -> Outcome {
    let mut game = Game::new(seed);
    let mut random = seed;
    let mut launches = 0;
    while !game.is_over() && launches < max_launches {
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        let angle = match robot.aim {
            Aim::Random => (random >> 16) as f32 / 65536.0 * TAU,
            Aim::Simple => aim(&game),
        };
        game.launch(angle);
        launches += 1;
        for _ in 0..LAUNCH_EVERY {
            if game.supernova_value() > 0
                && (game.iron() >= game.iron_needed() + robot.extra_iron || game.danger() > 0.5)
            {
                game.supernova();
            }
            game.advance(STEP_MS);
        }
    }
    Outcome {
        supernovas: game.era() - 1,
        launches,
        score: game.score(),
        minutes: launches as f32 / 60.0,
        finished: game.is_over(),
    }
}

fn aim(game: &Game) -> f32 {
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
    (0..DIRECTIONS)
        .map(|i| i as f32 * TAU / DIRECTIONS as f32)
        .min_by(|&a, &b| game.preview(a).total_cmp(&game.preview(b)))
        .unwrap()
}
