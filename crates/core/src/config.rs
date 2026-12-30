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
/// Chances de H, He, C, O e Si, em porcentagem. Variedade é o que derrota quem lança sem pensar:
/// iguais raramente se encontram sozinhas. Usa a última linha cujo elemento já foi criado.
pub const LAUNCH_WEIGHTS: [(Kind, [u32; 5]); 3] = [
    (Kind::Hydrogen, [30, 28, 22, 14, 6]),
    (Kind::Krypton, [27, 26, 22, 16, 9]),
    (Kind::Xenon, [24, 25, 22, 18, 11]),
];

/// Cada fusão a menos deste tempo da anterior, sem lançamento no meio, aumenta o multiplicador.
pub const COMBO_WINDOW: u32 = steps(800);
pub const COMBO_MAX: u32 = 5;

/// Duas do último elemento somem e valem isto.
pub const SUPERNOVA_POINTS: u32 = 10_000;

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Kind {
    Hydrogen,
    Helium,
    Carbon,
    Oxygen,
    Silicon,
    Iron,
    Krypton,
    Silver,
    Xenon,
    Gold,
    Uranium,
    Oganesson,
}

impl Kind {
    /// A cadeia de fusão, da menor para a maior.
    pub const ALL: [Kind; 12] = [
        Kind::Hydrogen,
        Kind::Helium,
        Kind::Carbon,
        Kind::Oxygen,
        Kind::Silicon,
        Kind::Iron,
        Kind::Krypton,
        Kind::Silver,
        Kind::Xenon,
        Kind::Gold,
        Kind::Uranium,
        Kind::Oganesson,
    ];

    pub const fn radius(self) -> f32 {
        match self {
            Kind::Hydrogen => 0.066,
            Kind::Helium => 0.080,
            Kind::Carbon => 0.096,
            Kind::Oxygen => 0.113,
            Kind::Silicon => 0.132,
            Kind::Iron => 0.153,
            Kind::Krypton => 0.177,
            Kind::Silver => 0.204,
            Kind::Xenon => 0.235,
            Kind::Gold => 0.270,
            Kind::Uranium => 0.310,
            Kind::Oganesson => 0.355,
        }
    }

    /// Pontos ao ser criado.
    pub const fn points(self) -> u32 {
        match self {
            Kind::Hydrogen => 0,
            Kind::Helium => 2,
            Kind::Carbon => 5,
            Kind::Oxygen => 12,
            Kind::Silicon => 30,
            Kind::Iron => 80,
            Kind::Krypton => 160,
            Kind::Silver => 320,
            Kind::Xenon => 640,
            Kind::Gold => 1250,
            Kind::Uranium => 2500,
            Kind::Oganesson => 5000,
        }
    }

    /// O próximo da cadeia. O último não tem: duas dele viram supernova.
    pub fn fused(self) -> Option<Kind> {
        Kind::ALL.get(self as usize + 1).copied()
    }
}

/// Folga em que duas partículas já contam como encostadas.
pub const TOUCH_TOLERANCE: f32 = 0.004;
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
