//! Números de aparência dos grãos. Distâncias em raios do limite, tempos em segundos.

pub const MAX_GRAINS: usize = 24_000;
pub const MAX_STEP: f32 = 1.0 / 120.0;
/// Lado máximo do quadro, em grãos.
pub const MAX_SIDE: usize = 640;

/// Mola que prende o grão à peça, em rad/s, do centro à borda: miolo firme, para a letra continuar
/// legível, e borda que arrasta.
pub const SPRING: [f32; 2] = [60.0, 17.0];
/// Fração do amortecimento crítico: abaixo de 1, balança.
pub const DAMPING: f32 = 0.34;
/// Preferência por menos movimento: mola rígida, sem balanço.
pub const CALM_SPRING: f32 = 60.0;
pub const CALM_DAMPING: f32 = 1.0;

/// Atração e atrito de grãos soltos.
pub const LOOSE_PULL: f32 = 3.2;
pub const LOOSE_DRAG: f32 = 1.3;
pub const BOUNCE: f32 = 0.35;

pub const FUSION_SWIRL: f32 = 1.5;
pub const FUSION_SPILL: [f32; 2] = [0.5, 2.0];
pub const FUSION_LIFE: [f32; 2] = [0.35, 1.0];
/// Prazo sorteado em que cada grão da fusão muda de cor.
pub const RECOLOR: f32 = 0.22;
/// Brilho perdido por segundo.
pub const COOLING: f32 = 3.2;

/// Freada de uma peça, em velocidade perdida, que já conta como impacto.
pub const IMPACT_MIN: f32 = 0.7;
/// Parte dos grãos que respinga por unidade de velocidade perdida.
pub const SPLASH: f32 = 0.06;
pub const SPLASH_LIFE: [f32; 2] = [0.25, 0.6];

/// Força da implosão: ao fim dela, a distância ao núcleo cai a `exp(-SUCTION / 2)`.
pub const SUCTION: f32 = 6.0;
pub const BLAST_SPEED: [f32; 2] = [0.3, 5.4];
pub const BLAST_LIFE: [f32; 2] = [0.7, 2.3];
pub const CRUMBLE_SPEED: [f32; 2] = [0.1, 0.9];

/// Quanto a diagonal do símbolo pode ocupar do diâmetro da peça.
pub const SYMBOL_FIT: f32 = 1.02;
/// Altura máxima do símbolo, em raios da peça.
pub const SYMBOL_HEIGHT: f32 = 1.5;
pub const SYMBOL_DARKNESS: f32 = 0.9;
