//! O que muda a cada era. Da 4 em diante, provisório até a Fase 4: ouro e urânio juntos.
use crate::config::{LAUNCH_WEIGHTS, LIMIT_RADIUS, LIMIT_SHRINK, MIN_LIMIT};

pub fn launch_weights(era: u32) -> &'static [u32] {
    &LAUNCH_WEIGHTS[(era as usize - 1).min(LAUNCH_WEIGHTS.len() - 1)]
}

/// Raio do limite: a estrela encolhe a cada era.
pub fn limit(era: u32) -> f32 {
    (LIMIT_RADIUS - LIMIT_SHRINK * (era - 1) as f32).max(MIN_LIMIT)
}

pub fn has_gold(era: u32) -> bool {
    era == 2 || era >= 4
}

pub fn has_uranium(era: u32) -> bool {
    era >= 3
}
