//! Ponte fina: expõe `supernova-core` ao navegador com dados em blocos de `f32`.
use supernova_core::config::{LAUNCH_RADIUS, LIMIT_RADIUS, MAX_BODIES};
use supernova_core::events::{EVENT_FIELDS, MAX_EVENTS};
use supernova_core::{BODY_FIELDS, Game};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Bridge {
    game: Game,
    bodies: Vec<f32>,
    events: Vec<f32>,
}

#[wasm_bindgen]
impl Bridge {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Self {
        Self {
            game: Game::new(seed),
            bodies: Vec::with_capacity(MAX_BODIES * BODY_FIELDS),
            events: Vec::with_capacity(MAX_EVENTS * EVENT_FIELDS),
        }
    }

    pub fn restart(&mut self, seed: u32) {
        self.game = Game::new(seed);
        self.sync();
    }

    pub fn launch(&mut self, angle: f32) {
        self.game.launch(angle);
    }

    pub fn supernova(&mut self) {
        self.game.supernova();
    }
    /// Pontos que a supernova daria agora; 0 se não está disponível.
    pub fn supernova_value(&self) -> u32 {
        self.game.supernova_value()
    }
    /// Ferros no campo.
    pub fn iron(&self) -> u32 {
        self.game.iron()
    }
    /// Ferros que a era atual exige para explodir.
    pub fn iron_needed(&self) -> u32 {
        self.game.iron_needed()
    }
    pub fn score(&self) -> u32 {
        self.game.score()
    }
    pub fn era(&self) -> u32 {
        self.game.era()
    }
    pub fn combo(&self) -> u32 {
        self.game.combo()
    }

    pub fn advance(&mut self, dt_ms: f32) -> bool {
        let active = self.game.advance(dt_ms);
        self.sync();
        active
    }

    pub fn preview(&self, angle: f32) -> f32 {
        self.game.preview(angle)
    }

    fn sync(&mut self) {
        self.game.write_bodies(&mut self.bodies);
        self.events.clear();
        for event in self.game.events() {
            self.events.extend_from_slice(&event.encode());
        }
    }

    pub fn bodies_ptr(&self) -> *const f32 {
        self.bodies.as_ptr()
    }
    /// Quantidade de `f32`, não de partículas.
    pub fn bodies_len(&self) -> usize {
        self.bodies.len()
    }
    pub fn events_ptr(&self) -> *const f32 {
        self.events.as_ptr()
    }
    pub fn events_len(&self) -> usize {
        self.events.len()
    }

    pub fn current(&self) -> u8 {
        self.game.current() as u8
    }
    pub fn next(&self) -> u8 {
        self.game.next() as u8
    }
    pub fn current_radius(&self) -> f32 {
        self.game.current().radius()
    }
    pub fn danger(&self) -> f32 {
        self.game.danger()
    }
    pub fn is_over(&self) -> bool {
        self.game.is_over()
    }
    pub fn is_ready(&self) -> bool {
        self.game.is_ready()
    }
    pub fn steps(&self) -> u32 {
        self.game.steps()
    }
    pub fn state_hash(&self) -> u32 {
        self.game.state_hash()
    }
    pub fn stress(&mut self, count: usize) {
        self.game.stress(count);
        self.sync();
    }

    pub fn limit_radius() -> f32 {
        LIMIT_RADIUS
    }
    pub fn launch_radius() -> f32 {
        LAUNCH_RADIUS
    }
    pub fn max_bodies() -> usize {
        MAX_BODIES
    }
}
