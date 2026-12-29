//! O que muda a cada era. Da 4 em diante, provisório até a Fase 4: ouro e urânio juntos.
use crate::config::LAUNCH_WEIGHTS;

pub fn launch_weights(era: u32) -> [u32; 3] {
    LAUNCH_WEIGHTS[(era as usize - 1).min(LAUNCH_WEIGHTS.len() - 1)]
}

pub fn has_gold(era: u32) -> bool {
    era == 2 || era >= 4
}

pub fn has_uranium(era: u32) -> bool {
    era >= 3
}
