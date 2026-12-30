use crate::config::*;
use crate::physics::{Body, Contact, hypot};

#[derive(Clone, Copy, Debug)]
pub struct Candidate {
    distance: f32,
    low_id: u32,
    high_id: u32,
}

/// Uma fusão que acabou de acontecer: a partícula criada e as duas que sumiram.
pub struct Fused {
    pub born: Body,
    pub parents: [Body; 2],
    pub touching_gold: bool,
}

/// Cada partícula participa de no máximo uma fusão por passo: vence o par mais próximo e, no
/// empate, o de menor ID.
pub fn step(
    bodies: &mut Vec<Body>,
    contacts: &[Contact],
    candidates: &mut Vec<Candidate>,
    next_id: &mut u32,
    mut emit: impl FnMut(Fused),
) {
    candidates.clear();
    for &(i, j) in contacts {
        let (a, b) = (&bodies[i], &bodies[j]);
        if a.kind != b.kind || a.kind.fused().is_none() || a.growth > 0 || b.growth > 0 {
            continue;
        }
        let distance = hypot(b.x - a.x, b.y - a.y);
        if distance <= a.radius + b.radius + TOUCH_TOLERANCE {
            candidates.push(Candidate {
                distance,
                low_id: a.id.min(b.id),
                high_id: a.id.max(b.id),
            });
        }
    }
    candidates.sort_unstable_by(|p, q| {
        p.distance
            .total_cmp(&q.distance)
            .then(p.low_id.cmp(&q.low_id))
            .then(p.high_id.cmp(&q.high_id))
    });

    for c in candidates.iter() {
        let find = |id: u32| bodies.iter().position(|b| b.id == id);
        // Quem já se fundiu neste passo não está mais na lista.
        let (Some(i), Some(j)) = (find(c.low_id), find(c.high_id)) else {
            continue;
        };
        let (a, b) = (bodies[i], bodies[j]);
        let Some(kind) = a.kind.fused() else { continue };

        let mut born = Body::new(*next_id, kind, (a.x + b.x) / 2.0, (a.y + b.y) / 2.0);
        *next_id += 1;
        born.vx = (a.vx + b.vx) / 2.0;
        born.vy = (a.vy + b.vy) / 2.0;
        born.radius = a.radius;
        born.growth = GROWTH;
        let touching_gold = bodies.iter().any(|gold| {
            gold.kind == Kind::Gold
                && (gold.touches(&a, GOLD_TOLERANCE) || gold.touches(&b, GOLD_TOLERANCE))
        });
        emit(Fused {
            born,
            parents: [a, b],
            touching_gold,
        });
        bodies.remove(i.max(j));
        bodies.remove(i.min(j));
        bodies.push(born);
    }
}

/// Duas do último elemento se encostaram?
pub fn is_critical(bodies: &[Body], contacts: &[Contact]) -> bool {
    contacts.iter().any(|&(i, j)| {
        let (Some(a), Some(b)) = (bodies.get(i), bodies.get(j)) else {
            return false;
        };
        a.kind.is_critical()
            && a.kind == b.kind
            && a.growth == 0
            && b.growth == 0
            && a.touches(b, TOUCH_TOLERANCE)
    })
}
