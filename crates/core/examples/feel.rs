//! Mede repouso, sobreposição e duração de partidas ao acaso, para ajustar a física.
use supernova_core::Game;

fn main() {
    let step = 1000.0 / 120.0;
    for count in [20, 40, 60] {
        let mut game = Game::new(1);
        game.stress(count);
        while game.advance(step) && game.steps() < 2_400 {}
        println!(
            "{count} corpos: repouso em {:.1} s",
            game.steps() as f32 / 120.0
        );
    }
    let results: Vec<_> = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..4)
            .map(|part| {
                scope.spawn(move || (0..15).map(|i| play(part * 15 + i)).collect::<Vec<_>>())
            })
            .collect();
        handles
            .into_iter()
            .flat_map(|h| h.join().unwrap())
            .collect()
    });
    let rests = results.iter().flat_map(|r| r.0.clone()).collect();
    let launches = results.iter().map(|r| r.1).collect();
    let overlaps = results.iter().map(|r| r.2).collect();
    let summary: [(&str, Vec<f32>); 3] = [
        ("repouso após lançar (s)", rests),
        ("lançamentos por partida", launches),
        ("pior sobreposição da partida", overlaps),
    ];
    for (name, mut list) in summary {
        list.sort_by(f32::total_cmp);
        let at = |q: f32| list[((list.len() - 1) as f32 * q) as usize];
        println!(
            "{name}: p50 {:.2}  p95 {:.2}  p99 {:.2}  máx {:.2}",
            at(0.5),
            at(0.95),
            at(0.99),
            at(1.0)
        );
    }
}

/// Repousos, número de lançamentos e pior sobreposição relativa ao menor raio.
fn play(seed: u32) -> (Vec<f32>, f32, f32) {
    let step = 1000.0 / 120.0;
    let mut game = Game::new(seed);
    let mut random = seed.wrapping_mul(7919).wrapping_add(1);
    let (mut rests, mut count, mut worst) = (vec![], 0, 0.0_f32);
    while !game.is_over() && count < 2000 {
        random = random.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        game.launch((random >> 16) as f32 / 65536.0 * std::f32::consts::TAU);
        count += 1;
        let start = game.steps();
        while game.advance(step) && game.steps() - start < 1200 {}
        if !game.is_over() {
            rests.push((game.steps() - start) as f32 / 120.0);
        }
        let bodies = game.bodies();
        for (i, a) in bodies.iter().enumerate() {
            for b in &bodies[i + 1..] {
                let gap = ((a.x - b.x).powi(2) + (a.y - b.y).powi(2)).sqrt();
                worst = worst.max((a.radius + b.radius - gap) / a.radius.min(b.radius));
            }
        }
    }
    (rests, count as f32, worst)
}
