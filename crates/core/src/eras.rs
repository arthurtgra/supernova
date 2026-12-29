//! O que muda a cada era. Da 4 em diante, provisório até a Fase 4: ouro e urânio juntos.
use crate::config::{LAUNCH_WEIGHTS, SUPERNOVA_ERAS_PER_IRON, SUPERNOVA_MIN_IRON};

pub fn launch_weights(era: u32) -> [u32; 3] {
    LAUNCH_WEIGHTS[(era as usize - 1).min(LAUNCH_WEIGHTS.len() - 1)]
}

/// Ferros para poder explodir. Cresce sem teto: é o que garante que toda partida acaba.
pub fn iron_needed(era: u32) -> u32 {
    SUPERNOVA_MIN_IRON + (era - 1) / SUPERNOVA_ERAS_PER_IRON
}

pub fn has_gold(era: u32) -> bool {
    era == 2 || era >= 4
}

pub fn has_uranium(era: u32) -> bool {
    era >= 3
}
