use super::*;
use supernova_core::Game;

const FRAME_MS: f32 = 1000.0 / 60.0;

struct Scene {
    game: Game,
    grains: Grains,
    bodies: Vec<f32>,
}

impl Scene {
    fn new(seed: u32) -> Self {
        let mut grains = Grains::new(&[0x7fd8ff; KINDS], 0.26, false);
        grains.resize(180, 320, [90.0, 160.0], 74.0);
        Self {
            game: Game::new(seed),
            grains,
            bodies: Vec::new(),
        }
    }

    fn frame(&mut self) -> bool {
        let active = self.game.advance(FRAME_MS);
        self.game.write_bodies(&mut self.bodies);
        let moving = self
            .grains
            .update(&self.bodies, self.game.events(), FRAME_MS / 1000.0);
        active || moving
    }

    fn settle(&mut self) {
        for _ in 0..60 * 12 {
            if !self.frame() {
                return;
            }
        }
        panic!("os grãos não pararam");
    }

    /// Cada peça tem exatamente os grãos do seu tamanho e nenhum está solto.
    fn assert_whole(&self) {
        let pieces = self.bodies.len() / BODY_FIELDS;
        let used = self.grains.slots.iter().filter(|slot| slot.id != 0);
        assert_eq!(used.count(), pieces);
        for (i, slot) in self.grains.slots.iter().enumerate() {
            let own = self.grains.grains.iter();
            let own = own.filter(|g| usize::from(g.owner) == i).count();
            assert_eq!(own, if slot.id == 0 { 0 } else { slot.count });
        }
        assert!(self.grains.grains.iter().all(|g| g.owner != LOOSE));
    }
}

#[test]
fn a_whole_game_keeps_every_piece_whole_and_goes_to_sleep() {
    let mut scene = Scene::new(3);
    let mut fusions = 0;
    for launch in 0..30 {
        scene.game.launch(launch as f32 * 2.4);
        for _ in 0..40 {
            scene.frame();
            let is_fusion = |e: &&Event| matches!(e, Event::Fusion { .. });
            fusions += scene.game.events().iter().filter(is_fusion).count();
        }
    }
    assert!(fusions > 10);
    scene.settle();
    scene.assert_whole();
    assert!(scene.grains.grains.iter().all(|g| g.kind == g.next_kind));
}

#[test]
fn supernova_burns_the_removed_pieces_away() {
    let mut scene = Scene::new(3);
    scene.game.stress(8);
    scene.settle();
    let pieces = scene.game.bodies().len();
    let before = scene.grains.len();
    scene.game.detonate();
    scene.frame();
    assert!(
        scene.grains.len() >= before,
        "viram grãos soltos, não somem"
    );
    scene.settle();
    scene.assert_whole();
    assert_eq!(scene.game.bodies().len(), pieces - 2, "só o par some");
}

#[test]
fn a_full_field_never_exceeds_the_stock() {
    let mut scene = Scene::new(3);
    scene.grains.resize(640, 640, [320.0; 2], 300.0);
    let room = (
        scene.grains.grains.capacity(),
        scene.grains.moving.capacity(),
    );
    scene.game.stress(MAX_BODIES);
    for _ in 0..60 {
        scene.frame();
        scene.grains.paint(None);
    }
    assert_eq!(scene.grains.len(), MAX_GRAINS);
    let after = (
        scene.grains.grains.capacity(),
        scene.grains.moving.capacity(),
    );
    assert_eq!(room, after);
}

#[test]
fn defeat_dissolves_the_star_until_the_next_game() {
    let mut scene = Scene::new(3);
    scene.game.launch(0.0);
    scene.settle();
    scene
        .grains
        .update(&scene.bodies, &[Event::GameOver], 0.016);
    for _ in 0..180 {
        scene.grains.update(&scene.bodies, &[], 0.016);
    }
    assert!(scene.grains.is_empty());
    scene.grains.clear();
    scene.frame();
    scene.assert_whole();
}

#[test]
fn a_piece_at_rest_is_painted_without_holes() {
    let mut scene = Scene::new(3);
    scene.game.launch(0.7);
    scene.settle();
    scene.grains.paint(None);
    let painted = scene.grains.pixels().chunks(4).filter(|p| p[3] > 0);
    assert_eq!(painted.count(), scene.grains.len());
}

#[test]
fn invalid_time_is_harmless() {
    let mut scene = Scene::new(3);
    scene.game.launch(0.7);
    scene.frame();
    for bad in [f32::NAN, f32::INFINITY, -1.0, 0.0] {
        scene.grains.update(&scene.bodies, &[], bad);
    }
    assert!(scene.grains.grains.iter().all(|g| g.x.is_finite()));
}

#[test]
fn every_symbol_is_drawn_and_fits_its_piece() {
    for (symbol, kind) in SYMBOLS.iter().zip(Kind::ALL) {
        let mut dots = 0;
        glyphs::each_dot(symbol, |x, y| {
            assert!((0..glyphs::width(symbol)).contains(&x) && (0..glyphs::HEIGHT).contains(&y));
            dots += 1;
        });
        assert!(dots > 10, "{symbol} sem desenho");
        // Na menor densidade usada nos celulares.
        assert!(
            glyphs::width(symbol) as f32 <= 2.0 * kind.radius() * 72.0,
            "{symbol}"
        );
    }
}
