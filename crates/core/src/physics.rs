use crate::config::*;

#[derive(Clone, Copy, Debug)]
pub struct Body {
    pub id: u32,
    pub kind: Kind,
    pub x: f32,
    pub y: f32,
    /// Posição no passo anterior, para desenhar entre dois passos.
    pub previous_x: f32,
    pub previous_y: f32,
    pub vx: f32,
    pub vy: f32,
    pub radius: f32,
    pub target_radius: f32,
    /// Passos que faltam para terminar de crescer.
    pub growth: u32,
    pub grace: u32,
    /// Lançamentos que faltam para decair; só o urânio usa.
    pub fuse: u32,
    /// Passos seguidos além do limite.
    pub outside: u32,
    /// Encostou em alguém neste passo.
    pub touching: bool,
    /// Última posição de referência para detectar repouso.
    pub rest_x: f32,
    pub rest_y: f32,
}

impl Body {
    pub fn new(id: u32, kind: Kind, x: f32, y: f32) -> Self {
        let radius = kind.radius();
        Self {
            id,
            kind,
            x,
            y,
            previous_x: x,
            previous_y: y,
            vx: 0.0,
            vy: 0.0,
            radius,
            target_radius: radius,
            growth: 0,
            grace: 0,
            fuse: 0,
            outside: 0,
            touching: false,
            rest_x: x,
            rest_y: y,
        }
    }

    pub fn touches(&self, other: &Body, tolerance: f32) -> bool {
        hypot(self.x - other.x, self.y - other.y) <= self.radius + other.radius + tolerance
    }

    pub fn is_outside(&self, limit: f32) -> bool {
        hypot(self.x, self.y) + self.radius > limit + TOUCH_TOLERANCE
    }

    /// Proporcional ao raio, não à área: pesos próximos deixam a pilha estável.
    fn inverse_mass(&self) -> f32 {
        1.0 / self.radius
    }
}

pub fn hypot(x: f32, y: f32) -> f32 {
    (x * x + y * y).sqrt()
}

/// Índices de dois corpos próximos.
pub type Contact = (usize, usize);

pub fn step(bodies: &mut [Body], contacts: &mut Vec<Contact>) {
    for b in bodies.iter_mut() {
        if b.growth > 0 {
            b.radius += (b.target_radius - b.radius) / b.growth as f32;
            b.growth -= 1;
        }
        b.previous_x = b.x;
        b.previous_y = b.y;
        b.touching = false;
        apply_forces(b);
    }

    contacts.clear();
    for i in 0..bodies.len() {
        for j in i + 1..bodies.len() {
            let (a, b) = (&bodies[i], &bodies[j]);
            let (dx, dy) = (b.x - a.x, b.y - a.y);
            let reach = a.radius + b.radius + CONTACT_MARGIN;
            if dx * dx + dy * dy < reach * reach {
                contacts.push((i, j));
            }
        }
    }

    for _ in 0..SOLVER_ITERATIONS {
        for &(i, j) in contacts.iter() {
            solve_velocity(bodies, i, j);
        }
    }
    for b in bodies.iter_mut() {
        if b.touching && hypot(b.vx, b.vy) < STATIC_SPEED {
            b.vx = 0.0;
            b.vy = 0.0;
        }
        b.x += b.vx * DT;
        b.y += b.vy * DT;
    }
    for _ in 0..SOLVER_ITERATIONS {
        for &(i, j) in contacts.iter() {
            solve_position(bodies, i, j);
        }
    }
}

fn apply_forces(b: &mut Body) {
    let distance = hypot(b.x, b.y);
    if distance > 0.0 {
        let pull = GRAVITY * (distance / GRAVITY_SOFT_RADIUS).min(1.0) * DT / distance;
        b.vx -= b.x * pull;
        b.vy -= b.y * pull;
    }
    let falling = distance > GRAVITY_SOFT_RADIUS && b.vx * b.x + b.vy * b.y < 0.0;
    let keep = 1.0 - DT * if falling { DRAG } else { DRAG_SETTLING };
    b.vx *= keep;
    b.vy *= keep;
    let speed = hypot(b.vx, b.vy);
    if speed > MAX_SPEED {
        b.vx *= MAX_SPEED / speed;
        b.vy *= MAX_SPEED / speed;
    }
}

/// Normal de `a` para `b` e a distância entre os centros.
fn normal(a: &Body, b: &Body) -> (f32, f32, f32) {
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    let distance = hypot(dx, dy);
    if distance > 1e-6 {
        (dx / distance, dy / distance, distance)
    } else {
        (1.0, 0.0, 0.0)
    }
}

fn solve_velocity(bodies: &mut [Body], i: usize, j: usize) {
    let (a, b) = (bodies[i], bodies[j]);
    let (nx, ny, distance) = normal(&a, &b);
    let gap = distance - a.radius - b.radius;
    let (rvx, rvy) = (b.vx - a.vx, b.vy - a.vy);
    // Permite só a aproximação que fecha a folga neste passo.
    let approach = rvx * nx + rvy * ny + gap.max(0.0) / DT;
    if approach >= 0.0 {
        return;
    }
    bodies[i].touching = true;
    bodies[j].touching = true;
    let slide = (rvy * nx - rvx * ny) * FRICTION;
    let (wa, wb) = (a.inverse_mass(), b.inverse_mass());
    let total = wa + wb;
    let ix = (approach * nx - slide * ny) / total;
    let iy = (approach * ny + slide * nx) / total;
    bodies[i].vx += ix * wa;
    bodies[i].vy += iy * wa;
    bodies[j].vx -= ix * wb;
    bodies[j].vy -= iy * wb;
}

fn solve_position(bodies: &mut [Body], i: usize, j: usize) {
    let (a, b) = (bodies[i], bodies[j]);
    let (nx, ny, distance) = normal(&a, &b);
    let overlap = a.radius + b.radius - distance - POSITION_SLOP;
    if overlap <= 0.0 {
        return;
    }
    let (wa, wb) = (a.inverse_mass(), b.inverse_mass());
    let push = (overlap * POSITION_CORRECTION).min(MAX_CORRECTION) / (wa + wb);
    bodies[i].x -= nx * push * wa;
    bodies[i].y -= ny * push * wa;
    bodies[j].x += nx * push * wb;
    bodies[j].y += ny * push * wb;
}
