use crate::config::*;
use crate::events::{Event, MAX_EVENTS};
use crate::fusion::{self, Candidate};
use crate::physics::{self, Body, Contact, hypot};
use crate::rng::Rng;

pub const BODY_FIELDS: usize = 7;

#[derive(Clone, Debug)]
pub struct Game {
    rng: Rng,
    bodies: Vec<Body>,
    next_id: u32,
    current: Kind,
    next: Kind,
    /// Lançamento pedido; sai assim que o intervalo permitir.
    queued: Option<f32>,
    cooldown: u32,
    still: u32,
    /// Passos desde o último lançamento ou fusão.
    settling: u32,
    over: bool,
    steps: u32,
    /// Fração de passo ainda não simulada.
    pending: f32,
    events: Vec<Event>,
    contacts: Vec<Contact>,
    candidates: Vec<Candidate>,
}

impl Game {
    pub fn new(seed: u32) -> Self {
        let mut rng = Rng::new(seed);
        let current = draw(&mut rng);
        let next = draw(&mut rng);
        Self {
            rng,
            bodies: Vec::with_capacity(MAX_BODIES),
            next_id: 1,
            current,
            next,
            queued: None,
            cooldown: 0,
            still: REST_TIME,
            settling: 0,
            over: false,
            steps: 0,
            pending: 0.0,
            events: Vec::with_capacity(MAX_EVENTS),
            contacts: Vec::with_capacity(MAX_BODIES * 8),
            candidates: Vec::with_capacity(MAX_BODIES * 4),
        }
    }

    pub fn bodies(&self) -> &[Body] {
        &self.bodies
    }
    /// Eventos do último `advance`.
    pub fn events(&self) -> &[Event] {
        &self.events
    }
    pub fn current(&self) -> Kind {
        self.current
    }
    pub fn next(&self) -> Kind {
        self.next
    }
    pub fn is_over(&self) -> bool {
        self.over
    }
    /// O próximo pedido de lançamento sai na hora?
    pub fn is_ready(&self) -> bool {
        self.cooldown == 0 && !self.over
    }
    pub fn steps(&self) -> u32 {
        self.steps
    }

    /// Contagem de derrota, de 0 a 1.
    pub fn danger(&self) -> f32 {
        let worst = self.bodies.iter().map(|b| b.outside).max().unwrap_or(0);
        worst as f32 / DEFEAT as f32
    }

    /// Há algo em movimento, crescendo ou contando?
    pub fn is_active(&self) -> bool {
        !self.over
            && (self.queued.is_some()
                || self.cooldown > 0
                || self.still < REST_TIME
                || self.bodies.iter().any(Body::is_outside))
    }

    /// Pede um lançamento. Durante o intervalo, vale o último pedido.
    pub fn launch(&mut self, angle: f32) {
        if angle.is_finite() && !self.over {
            self.queued = Some(angle);
        }
    }

    /// Distância do centro em que a partícula atual encostaria, se nada se movesse.
    pub fn preview(&self, angle: f32) -> f32 {
        if !angle.is_finite() {
            return 0.0;
        }
        let (ux, uy) = direction(angle);
        let radius = self.current.radius();
        let mut landing = 0.0_f32;
        for b in &self.bodies {
            let along = b.x * ux + b.y * uy;
            let aside = b.x * uy - b.y * ux;
            let reach = radius + b.radius;
            if aside.abs() < reach {
                landing = landing.max(along + (reach * reach - aside * aside).sqrt());
            }
        }
        landing.min(LAUNCH_RADIUS)
    }

    /// Avança o tempo em passos fixos e informa se ainda há o que simular.
    pub fn advance(&mut self, dt_ms: f32) -> bool {
        self.events.clear();
        if !self.is_active() {
            self.pending = 0.0;
            return false;
        }
        if dt_ms.is_finite() && dt_ms > 0.0 {
            let elapsed = dt_ms * (STEPS_PER_SECOND as f32 / 1000.0);
            self.pending = (self.pending + elapsed).min(MAX_STEPS_PER_ADVANCE as f32);
        }
        // A folga evita que 16,67 ms rendam ora um passo, ora três.
        while self.pending >= 0.99 {
            self.pending -= 1.0;
            self.step();
            if !self.is_active() {
                return false;
            }
        }
        true
    }

    fn step(&mut self) {
        self.steps += 1;
        self.cooldown = self.cooldown.saturating_sub(1);
        if self.cooldown == 0
            && let Some(angle) = self.queued.take()
            && self.bodies.len() < MAX_BODIES
        {
            self.spawn(angle);
        }

        physics::step(&mut self.bodies, &mut self.contacts);
        let events = &mut self.events;
        fusion::step(
            &mut self.bodies,
            &self.contacts,
            &mut self.candidates,
            &mut self.next_id,
            |event| {
                if events.len() < MAX_EVENTS {
                    events.push(event);
                }
            },
        );
        self.update_rest();
        self.update_defeat();
    }

    fn spawn(&mut self, angle: f32) {
        let (ux, uy) = direction(angle);
        let mut body = Body::new(
            self.next_id,
            self.current,
            ux * LAUNCH_RADIUS,
            uy * LAUNCH_RADIUS,
        );
        body.vx = -ux * LAUNCH_SPEED;
        body.vy = -uy * LAUNCH_SPEED;
        body.grace = LAUNCH_GRACE;
        self.next_id += 1;
        self.bodies.push(body);
        self.current = self.next;
        self.next = draw(&mut self.rng);
        self.cooldown = LAUNCH_COOLDOWN;
        self.still = 0;
        self.settling = 0;
    }

    fn update_rest(&mut self) {
        self.still = (self.still + 1).min(REST_TIME);
        self.settling += 1;
        for b in &mut self.bodies {
            if b.growth > 0 {
                self.settling = 0;
            }
            if b.growth > 0 || hypot(b.x - b.rest_x, b.y - b.rest_y) > REST_DISTANCE {
                b.rest_x = b.x;
                b.rest_y = b.y;
                self.still = 0;
            }
        }
        if self.settling >= SETTLE_TIMEOUT && !self.bodies.iter().any(Body::is_outside) {
            self.still = REST_TIME;
        }
        if self.still == REST_TIME {
            for b in &mut self.bodies {
                b.vx = 0.0;
                b.vy = 0.0;
            }
        }
    }

    fn update_defeat(&mut self) {
        for b in &mut self.bodies {
            b.grace = b.grace.saturating_sub(1);
            b.outside = if b.grace == 0 && b.is_outside() {
                b.outside + 1
            } else {
                0
            };
            self.over |= b.outside >= DEFEAT;
        }
        if self.over {
            self.queued = None;
            if self.events.len() < MAX_EVENTS {
                self.events.push(Event::GameOver);
            }
        }
    }

    /// `id, tipo, x, y, raio, contador, crescimento` de cada partícula, em sequência.
    ///
    /// A posição fica entre os dois últimos passos, conforme o tempo ainda não simulado: assim o
    /// movimento é contínuo em qualquer taxa de quadros. O crescimento vai de 0 a 1.
    pub fn write_bodies(&self, out: &mut Vec<f32>) {
        out.clear();
        let ahead = if self.is_active() {
            self.pending.clamp(0.0, 1.0)
        } else {
            1.0
        };
        for b in &self.bodies {
            let fields: [f32; BODY_FIELDS] = [
                b.id as f32,
                f32::from(b.kind as u8),
                b.previous_x + (b.x - b.previous_x) * ahead,
                b.previous_y + (b.y - b.previous_y) * ahead,
                b.radius,
                b.outside as f32,
                1.0 - (b.growth as f32 - ahead).max(0.0) / GROWTH as f32,
            ];
            out.extend_from_slice(&fields);
        }
    }

    /// Resumo exato do estado, para comparar repetições (FNV-1a).
    pub fn state_hash(&self) -> u32 {
        let mut hash = 0x811c_9dc5_u32;
        let mut add = |value: u32| {
            for byte in value.to_le_bytes() {
                hash = (hash ^ u32::from(byte)).wrapping_mul(0x0100_0193);
            }
        };
        add(self.steps);
        add(self.over.into());
        for b in &self.bodies {
            add(b.id);
            add(b.kind as u32);
            for value in [b.x, b.y, b.vx, b.vy, b.radius] {
                add(value.to_bits());
            }
        }
        hash
    }

    /// Campo artificial para medir desempenho e testar empilhamento.
    pub fn stress(&mut self, count: usize) {
        self.bodies.clear();
        self.over = false;
        self.queued = None;
        for i in 0..count.min(MAX_BODIES) {
            // Espiral áurea; ferro miúdo, porque ferro não se funde.
            let distance = (i as f32 + 0.5).sqrt() * 0.12;
            let (ux, uy) = direction(i as f32 * 2.399_963);
            let mut body = Body::new(self.next_id, Kind::Iron, ux * distance, uy * distance);
            body.radius = [0.07, 0.09, 0.11][i % 3];
            body.target_radius = body.radius;
            body.grace = LAUNCH_GRACE;
            self.next_id += 1;
            self.bodies.push(body);
        }
        self.still = 0;
        self.settling = 0;
    }

    #[cfg(test)]
    pub(crate) fn place(&mut self, kind: Kind, x: f32, y: f32) {
        self.bodies.push(Body::new(self.next_id, kind, x, y));
        self.next_id += 1;
        self.still = 0;
        self.settling = 0;
    }
}

fn draw(rng: &mut Rng) -> Kind {
    let roll = rng.below(LAUNCH_WEIGHTS.iter().sum());
    if roll < LAUNCH_WEIGHTS[0] {
        Kind::Hydrogen
    } else if roll < LAUNCH_WEIGHTS[0] + LAUNCH_WEIGHTS[1] {
        Kind::Helium
    } else {
        Kind::Carbon
    }
}

fn direction(angle: f32) -> (f32, f32) {
    (libm::cosf(angle), libm::sinf(angle))
}

#[cfg(test)]
mod tests {
    use super::*;

    const STEP_MS: f32 = 1000.0 / STEPS_PER_SECOND as f32;

    /// Simula até repousar ou esgotar o tempo; devolve as fusões.
    fn settle(game: &mut Game, seconds: u32) -> Vec<Kind> {
        let mut fusions = Vec::new();
        for _ in 0..seconds * STEPS_PER_SECOND {
            let active = game.advance(STEP_MS);
            for event in game.events() {
                if let Event::Fusion { parent, .. } = event {
                    fusions.extend(parent.fused());
                }
            }
            if !active {
                break;
            }
        }
        fusions
    }

    fn kinds(game: &Game) -> Vec<Kind> {
        game.bodies().iter().map(|b| b.kind).collect()
    }

    fn worst_overlap(game: &Game) -> f32 {
        let bodies = game.bodies();
        let mut worst = 0.0_f32;
        for (i, a) in bodies.iter().enumerate() {
            for b in &bodies[i + 1..] {
                let overlap = a.radius + b.radius - hypot(a.x - b.x, a.y - b.y);
                worst = worst.max(overlap / a.radius.min(b.radius));
            }
        }
        worst
    }

    #[test]
    fn single_particle_rests_at_the_core() {
        let mut game = Game::new(1);
        assert!(!game.advance(STEP_MS), "vazio não deve gastar quadros");
        game.launch(0.7);
        settle(&mut game, 10);
        assert!(!game.is_active());
        assert!(game.steps() < 3 * STEPS_PER_SECOND, "{}", game.steps());
        assert!(hypot(game.bodies()[0].x, game.bodies()[0].y) < 0.02);
    }

    #[test]
    fn every_equal_pair_becomes_the_next_element() {
        let mut kind = Kind::Hydrogen;
        while let Some(expected) = kind.fused() {
            let mut game = Game::new(1);
            game.place(kind, -0.3, 0.0);
            game.place(kind, 0.3, 0.0);
            assert_eq!(settle(&mut game, 10), [expected]);
            assert_eq!(kinds(&game), [expected]);
            assert_eq!(game.bodies()[0].radius, expected.radius());
            kind = expected;
        }
    }

    #[test]
    fn different_elements_do_not_fuse() {
        let mut game = Game::new(1);
        game.place(Kind::Hydrogen, -0.3, 0.0);
        game.place(Kind::Helium, 0.3, 0.0);
        assert!(settle(&mut game, 10).is_empty());
        assert_eq!(game.bodies().len(), 2);
    }

    #[test]
    fn fusions_chain() {
        let mut game = Game::new(1);
        game.place(Kind::Hydrogen, -0.07, 0.0);
        game.place(Kind::Hydrogen, 0.07, 0.0);
        game.place(Kind::Helium, 0.0, 0.3);
        game.place(Kind::Carbon, 0.0, -0.4);
        assert_eq!(
            settle(&mut game, 10),
            [Kind::Helium, Kind::Carbon, Kind::Oxygen]
        );
        assert_eq!(kinds(&game), [Kind::Oxygen]);
    }

    #[test]
    fn iron_never_fuses() {
        let mut game = Game::new(1);
        game.place(Kind::Iron, -0.3, 0.0);
        game.place(Kind::Iron, 0.3, 0.0);
        assert!(settle(&mut game, 10).is_empty());
        assert_eq!(kinds(&game), [Kind::Iron, Kind::Iron]);
    }

    #[test]
    fn closest_pair_wins_and_each_particle_fuses_once() {
        let mut game = Game::new(1);
        game.place(Kind::Hydrogen, -0.139, 0.0);
        game.place(Kind::Hydrogen, 0.0, 0.0);
        game.place(Kind::Hydrogen, 0.130, 0.0);
        let mut fuse = |contacts: &[Contact]| {
            let mut fusions = 0;
            fusion::step(
                &mut game.bodies,
                contacts,
                &mut Vec::new(),
                &mut game.next_id,
                |_| fusions += 1,
            );
            fusions
        };
        assert_eq!(fuse(&[(0, 1), (1, 2)]), 1);
        assert_eq!(kinds(&game), [Kind::Hydrogen, Kind::Helium]);
        assert_eq!(game.bodies()[0].id, 1);
    }

    #[test]
    fn equal_distances_are_decided_by_the_lowest_id() {
        let mut game = Game::new(1);
        for x in [0.125, 0.0, -0.125] {
            game.place(Kind::Hydrogen, x, 0.0);
        }
        fusion::step(
            &mut game.bodies,
            &[(1, 2), (0, 1)],
            &mut Vec::new(),
            &mut game.next_id,
            |_| {},
        );
        assert_eq!(game.bodies()[0].id, 3);
    }

    #[test]
    fn staying_outside_ends_the_game() {
        let mut game = Game::new(1);
        // Ferros demais para caber no limite.
        for i in 0..24 {
            let (ux, uy) = direction(i as f32 * 2.4);
            game.place(Kind::Iron, ux * 0.04 * i as f32, uy * 0.04 * i as f32);
        }
        settle(&mut game, 20);
        assert!(game.is_over());
        assert_eq!(game.events().last(), Some(&Event::GameOver));
        game.launch(0.0);
        assert!(!game.advance(STEP_MS), "acabou: nada mais se move");
    }

    #[test]
    fn defeat_takes_exactly_two_seconds_and_resets_inside() {
        let mut game = Game::new(1);
        game.place(Kind::Hydrogen, 0.99, 0.0);
        for _ in 0..DEFEAT - 1 {
            game.bodies[0].x = 0.99;
            game.update_defeat();
        }
        assert!(!game.is_over());
        game.bodies[0].x = 0.5;
        game.update_defeat();
        assert_eq!(game.danger(), 0.0);
        game.bodies[0].x = 0.99;
        for _ in 0..DEFEAT {
            game.update_defeat();
        }
        assert!(game.is_over());
    }

    #[test]
    fn fresh_launch_has_one_second_of_grace() {
        let mut game = Game::new(1);
        game.spawn(0.0);
        for _ in 0..LAUNCH_GRACE - 1 {
            game.update_defeat();
        }
        assert_eq!(game.danger(), 0.0);
        game.update_defeat();
        assert!(game.danger() > 0.0);
    }

    #[test]
    fn launches_respect_the_interval() {
        let mut game = Game::new(1);
        game.launch(0.0);
        game.advance(STEP_MS);
        game.launch(2.0);
        for _ in 0..LAUNCH_COOLDOWN - 1 {
            game.advance(STEP_MS);
            assert_eq!(game.bodies().len(), 1);
        }
        game.advance(STEP_MS);
        assert_eq!(game.bodies().len(), 2);
    }

    #[test]
    fn sixty_bodies_settle_without_overlap_or_jitter() {
        let mut game = Game::new(1);
        game.stress(60);
        settle(&mut game, 20);
        assert!(!game.is_active());
        assert!(game.steps() < 6 * STEPS_PER_SECOND, "{}", game.steps());
        assert!(worst_overlap(&game) < 0.08, "{}", worst_overlap(&game));
        assert!(!game.bodies().iter().any(Body::is_outside));
    }

    #[test]
    fn drawn_motion_does_not_depend_on_frame_pacing() {
        let drawn = |frames: &[f32]| {
            let mut game = Game::new(1);
            game.launch(0.0);
            for &frame in frames {
                game.advance(frame);
            }
            let mut out = Vec::new();
            game.write_bodies(&mut out);
            out[2]
        };
        // 200 ms em telas de 60 Hz, 90 Hz com quadros perdidos e 144 Hz.
        let steady = drawn(&[1000.0 / 60.0; 12]);
        for other in [
            drawn(&[100.0 / 9.0, 200.0 / 9.0].repeat(6)),
            drawn(&[200.0 / 29.0; 29]),
        ] {
            assert!((other - steady).abs() < 5e-4, "{other} {steady}");
        }
    }

    #[test]
    fn preview_matches_where_the_particle_touches() {
        let mut game = Game::new(1);
        game.place(Kind::Iron, 0.0, 0.0);
        let expected = Kind::Iron.radius() + game.current().radius();
        assert!((game.preview(1.0) - expected).abs() < 1e-5);
    }

    #[test]
    fn invalid_input_is_harmless() {
        let mut game = Game::new(1);
        for bad in [f32::NAN, f32::INFINITY, f32::NEG_INFINITY] {
            game.launch(bad);
            game.advance(bad);
            assert_eq!(game.preview(bad), 0.0);
        }
        assert!(game.bodies().is_empty());
        game.launch(f32::MAX);
        game.advance(-5.0);
        game.advance(f32::MAX);
        assert_eq!(game.steps(), MAX_STEPS_PER_ADVANCE);
        assert!(game.bodies()[0].x.is_finite());
    }
}
