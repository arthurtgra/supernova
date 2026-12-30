use supernova_core::Game;

/// `frame_ms` muda só como os passos são agrupados, nunca o resultado.
fn replay(frame_ms: f32) -> (Game, u32, u32) {
    let text = include_str!("../../../fixtures/replay.txt");
    let mut lines = text.lines().map(|line| {
        line.split(' ')
            .map(|n| n.parse::<u32>().unwrap())
            .collect::<Vec<_>>()
    });
    let header = lines.next().unwrap();
    let mut inputs = lines.peekable();
    let mut game = Game::new(header[0]);
    // O teto evita laço sem fim quando a gravação está desatualizada.
    while !game.is_over() && game.steps() <= header[1] {
        if let Some(input) = inputs.next_if(|input| input[0] == game.steps()) {
            game.launch(input[1] as f32 / 1024.0);
        }
        game.advance(frame_ms);
    }
    (game, header[1], header[2])
}

#[test]
fn recorded_game_ends_the_same_way() {
    let (game, steps, hash) = replay(1000.0 / 120.0);
    assert_eq!((game.steps(), game.state_hash()), (steps, hash));
}

#[test]
fn different_seeds_give_different_games() {
    let play = |seed| {
        let mut game = Game::new(seed);
        for i in 0..40 {
            game.launch(i as f32);
            for _ in 0..60 {
                game.advance(1000.0 / 120.0);
            }
        }
        game.state_hash()
    };
    assert_eq!(play(5), play(5));
    assert_ne!(play(5), play(6));
}

#[test]
fn frame_rate_does_not_change_the_simulation() {
    let play = |frame_ms: f32| {
        let mut game = Game::new(9);
        for i in 0..30 {
            game.launch(i as f32 * 0.7);
            while game.advance(frame_ms) {}
        }
        game.state_hash()
    };
    assert_eq!(play(1000.0 / 120.0), play(1000.0 / 60.0));
    assert_eq!(play(1000.0 / 120.0), play(1000.0 / 30.0));
}
