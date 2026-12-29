//! Números de regra. Distâncias em frações do raio do limite; tempos em passos.

pub const STEPS_PER_SECOND: u32 = 120;
pub const DT: f32 = 1.0 / STEPS_PER_SECOND as f32;
pub const MAX_STEPS_PER_ADVANCE: u32 = 5;
pub const MAX_BODIES: usize = 128;

const fn steps(ms: u32) -> u32 {
    ms * STEPS_PER_SECOND / 1000
}

pub const LIMIT_RADIUS: f32 = 1.0;
/// Distância do centro em que a partícula é lançada.
pub const LAUNCH_RADIUS: f32 = 1.08;
/// Velocidade inicial: a resposta ao toque tem que ser imediata.
pub const LAUNCH_SPEED: f32 = 1.4;
pub const LAUNCH_COOLDOWN: u32 = steps(350);
/// Chances de H, He e C, em porcentagem, por era. A última vale para as seguintes.
pub const LAUNCH_WEIGHTS: [[u32; 3]; 5] = [
    [60, 30, 10],
    [55, 32, 13],
    [50, 35, 15],
    [45, 37, 18],
    [40, 40, 20],
];

/// Cada fusão a menos deste tempo da anterior aumenta o multiplicador.
pub const COMBO_WINDOW: u32 = steps(800);
pub const COMBO_MAX: u32 = 5;
pub const GOLD_MULTIPLIER: u32 = 2;

/// Ferros exigidos na era 1; a cada `SUPERNOVA_ERAS_PER_IRON` eras, exige mais um.
pub const SUPERNOVA_MIN_IRON: u32 = 3;
pub const SUPERNOVA_ERAS_PER_IRON: u32 = 2;
pub const SUPERNOVA_POINTS: u32 = 100;

/// Lançamentos até o urânio decair.
pub const URANIUM_FUSE: u32 = 8;
/// Lançamentos entre um urânio e o próximo.
pub const URANIUM_INTERVAL: u32 = 12;
pub const URANIUM_TARGETS: usize = 2;

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Hydrogen,
    Helium,
    Carbon,
    Oxygen,
    Silicon,
    Iron,
    Gold,
    Uranium,
}

impl Kind {
    pub const fn radius(self) -> f32 {
        match self {
            Kind::Hydrogen => 0.077,
            Kind::Helium => 0.105,
            Kind::Carbon => 0.138,
            Kind::Oxygen => 0.176,
            Kind::Silicon => 0.220,
            Kind::Iron => 0.264,
            Kind::Gold => 0.154,
            Kind::Uranium => 0.143,
        }
    }

    /// Pontos ao ser criado.
    pub const fn points(self) -> u32 {
        match self {
            Kind::Helium => 2,
            Kind::Carbon => 5,
            Kind::Oxygen => 12,
            Kind::Silicon => 30,
            Kind::Iron => 80,
            Kind::Hydrogen | Kind::Gold | Kind::Uranium => 0,
        }
    }

    pub const fn survives_supernova(self) -> bool {
        matches!(self, Kind::Carbon | Kind::Oxygen | Kind::Silicon)
    }

    pub const fn fused(self) -> Option<Kind> {
        match self {
            Kind::Hydrogen => Some(Kind::Helium),
            Kind::Helium => Some(Kind::Carbon),
            Kind::Carbon => Some(Kind::Oxygen),
            Kind::Oxygen => Some(Kind::Silicon),
            Kind::Silicon => Some(Kind::Iron),
            Kind::Iron | Kind::Gold | Kind::Uranium => None,
        }
    }
}

/// Folga em que duas partículas já contam como encostadas.
pub const TOUCH_TOLERANCE: f32 = 0.004;
/// Folga para uma fusão contar como encostada no ouro.
pub const GOLD_TOLERANCE: f32 = 0.012;
/// Folga para o urânio alcançar um vizinho.
pub const URANIUM_TOLERANCE: f32 = 0.012;
/// Tempo em que a partícula criada cresce até o raio final, sem poder se fundir.
pub const GROWTH: u32 = steps(250);

pub const DEFEAT: u32 = steps(2000);
pub const LAUNCH_GRACE: u32 = steps(1000);

pub const GRAVITY: f32 = 5.0;
/// Perto do núcleo a gravidade cai linearmente a zero, para a partícula central não vibrar.
pub const GRAVITY_SOFT_RADIUS: f32 = 0.08;
pub const MAX_SPEED: f32 = 3.0;
/// Amortecimento por segundo na queda.
pub const DRAG: f32 = 1.0;
/// Amortecimento no núcleo ou ao se afastar dele: mata os quiques.
pub const DRAG_SETTLING: f32 = 6.0;
/// Fração da velocidade tangencial removida por iteração de contato.
pub const FRICTION: f32 = 0.1;

/// Atrito estático: entre partículas encostadas, velocidade menor que esta vira zero.
/// Precisa ficar abaixo de `GRAVITY * DT`, senão nada começa a cair.
pub const STATIC_SPEED: f32 = 0.03;

pub const SOLVER_ITERATIONS: u32 = 8;
pub const CONTACT_MARGIN: f32 = 0.02;
pub const POSITION_SLOP: f32 = 0.001;
pub const POSITION_CORRECTION: f32 = 0.35;
pub const MAX_CORRECTION: f32 = 0.004;

/// Em repouso: ninguém se afastou mais que `REST_DISTANCE` durante `REST_TIME`.
pub const REST_DISTANCE: f32 = 0.004;
pub const REST_TIME: u32 = steps(300);
/// Sem lançamento nem fusão por este tempo, só resta deslize imperceptível: repousa à força.
pub const SETTLE_TIMEOUT: u32 = steps(5000);
