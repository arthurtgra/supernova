//! Peças desenhadas como punhados de grãos. É só aparência: lê o estado da partida e nunca o altera.
//!
//! Aqui dentro, distâncias são em grãos: um grão ocupa um ponto do quadro.
#![forbid(unsafe_code)]

mod config;
mod glyphs;

use config::*;
use supernova_core::BODY_FIELDS;
use supernova_core::config::{Kind, MAX_BODIES};
use supernova_core::events::Event;

const KINDS: usize = Kind::ALL.len();
/// Símbolo de cada elemento, na ordem de `Kind`.
const SYMBOLS: [&str; KINDS] = [
    "H", "He", "C", "O", "Si", "Fe", "Kr", "Ag", "Xe", "Au", "U", "Og",
];
const LOOSE: u16 = u16::MAX;

/// Peça acompanhada entre quadros.
#[derive(Clone, Copy, Default)]
struct Slot {
    /// 0 = livre.
    id: u32,
    kind: u8,
    x: f32,
    y: f32,
    previous_x: f32,
    previous_y: f32,
    vx: f32,
    vy: f32,
    /// Raio atual sobre o final: a peça nova ainda cresce.
    scale: f32,
    /// Quanto já cresceu, de 0 a 1.
    growth: f32,
    /// Quantos grãos o raio final comporta.
    count: usize,
    seen: bool,
}

#[derive(Clone, Copy)]
struct Grain {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    /// Lugar na peça, em relação ao centro.
    home_x: i16,
    home_y: i16,
    /// Índice da peça ou `LOOSE`.
    owner: u16,
    kind: u8,
    next_kind: u8,
    /// Tempo até assumir a cor de `next_kind`.
    recolor: f32,
    spring: f32,
    shade: f32,
    /// Fica na borda da peça.
    rim: bool,
    glow: f32,
    /// Só para os soltos.
    life: f32,
    /// Está sendo sugado para o núcleo.
    sucked: bool,
}

/// Lugar de um grão no disco e sua distância ao centro.
#[derive(Clone, Copy)]
struct Place {
    x: i16,
    y: i16,
    distance: f32,
}

pub struct Grains {
    colors: [[f32; 3]; KINDS],
    implosion: f32,
    calm: bool,
    slots: [Slot; MAX_BODIES],
    grains: Vec<Grain>,
    /// Do centro para fora: os primeiros `n` formam um disco.
    places: Vec<Place>,
    /// Índices dos grãos em reorganização.
    moving: Vec<u32>,
    random: u32,
    /// Grãos por raio do limite.
    density: f32,
    columns: usize,
    rows: usize,
    center: [f32; 2],
    pixels: Vec<u8>,
    /// Tempo até a explosão; 0 sem nenhuma a caminho.
    fuse: f32,
    /// Onde ela acontece.
    blast: [f32; 2],
    /// A partida acabou e a estrela se desfez.
    crumbled: bool,
}

impl Grains {
    /// `colors` em 0xRRGGBB, na ordem de `Kind`; `implosion` em segundos.
    pub fn new(colors: &[u32], implosion: f32, calm: bool) -> Self {
        let mut table = [[255.0; 3]; KINDS];
        for (entry, color) in table.iter_mut().zip(colors) {
            *entry = [16, 8, 0].map(|shift| (color >> shift & 255) as f32);
        }
        Self {
            colors: table,
            implosion,
            calm,
            slots: [Slot::default(); MAX_BODIES],
            grains: Vec::with_capacity(MAX_GRAINS),
            places: Vec::new(),
            moving: Vec::with_capacity(MAX_GRAINS),
            random: 0x9e37_79b9,
            density: 1.0,
            columns: 0,
            rows: 0,
            center: [0.0; 2],
            pixels: Vec::new(),
            fuse: 0.0,
            blast: [0.0; 2],
            crumbled: false,
        }
    }

    /// Novo tamanho do quadro, centro da estrela nele e grãos por raio do limite.
    pub fn resize(&mut self, columns: usize, rows: usize, center: [f32; 2], density: f32) {
        self.columns = columns.min(MAX_SIDE);
        self.rows = rows.min(MAX_SIDE);
        self.center = center;
        self.density = density.clamp(1.0, 512.0);
        self.pixels.clear();
        self.pixels.resize(self.columns * self.rows * 4, 0);

        let reach = (Kind::Oganesson.radius() * self.density).ceil() as i16;
        self.places.clear();
        for y in -reach..=reach {
            for x in -reach..=reach {
                let distance = length(f32::from(x), f32::from(y));
                self.places.push(Place { x, y, distance });
            }
        }
        self.places
            .sort_by(|a, b| a.distance.total_cmp(&b.distance));
        self.forget();
    }

    /// Partida nova.
    pub fn clear(&mut self) {
        self.forget();
        self.crumbled = false;
    }

    fn forget(&mut self) {
        self.grains.clear();
        self.slots = [Slot::default(); MAX_BODIES];
        self.fuse = 0.0;
    }

    pub fn pixels(&self) -> &[u8] {
        &self.pixels
    }
    pub fn len(&self) -> usize {
        self.grains.len()
    }
    pub fn is_empty(&self) -> bool {
        self.grains.is_empty()
    }

    /// Acompanha a partida por `seconds`. `bodies` vem de `Game::write_bodies`.
    /// Devolve se ainda há grão em movimento.
    pub fn update(&mut self, bodies: &[f32], events: &[Event], seconds: f32) -> bool {
        let seconds = if seconds.is_finite() {
            seconds.clamp(0.0, 0.05)
        } else {
            0.0
        };
        if !self.crumbled {
            self.follow(bodies, seconds);
            self.react(bodies, events);
        }
        let steps = (seconds / MAX_STEP).ceil().max(1.0);
        let dt = seconds / steps;
        let mut moving = false;
        for step in 1..=steps as u32 {
            moving = self.step(dt, step as f32 / steps);
        }
        self.collide();
        moving
    }

    fn follow(&mut self, bodies: &[f32], seconds: f32) {
        for slot in &mut self.slots {
            slot.seen = false;
        }
        for body in bodies.as_chunks::<BODY_FIELDS>().0 {
            let Some(index) = self.slot_of(body[0] as u32) else {
                continue;
            };
            let density = self.density;
            let slot = &mut self.slots[index];
            slot.seen = true;
            slot.previous_x = slot.x;
            slot.previous_y = slot.y;
            slot.x = body[2] * density;
            slot.y = body[3] * density;
            slot.scale = body[4] / target_radius(body);
            slot.growth = body[5];
            if seconds > 0.0 {
                let vx = (slot.x - slot.previous_x) / seconds;
                let vy = (slot.y - slot.previous_y) / seconds;
                let (lost_x, lost_y) = (slot.vx - vx, slot.vy - vy);
                (slot.vx, slot.vy) = (vx, vy);
                let slowing = lost_x * slot.x + lost_y * slot.y < 0.0;
                let lost = length(lost_x, lost_y) / density;
                if slowing && lost > IMPACT_MIN {
                    self.impact(index, lost_x, lost_y, lost);
                }
            }
        }
    }

    fn react(&mut self, bodies: &[f32], events: &[Event]) {
        for event in events {
            match *event {
                Event::Fusion {
                    id, parent, from, ..
                } => {
                    let [xa, ya, xb, yb] = from;
                    let Some(a) = self.vanished_near(parent, xa, ya, None) else {
                        continue;
                    };
                    let Some(b) = self.vanished_near(parent, xb, yb, Some(a)) else {
                        continue;
                    };
                    let born = bodies
                        .as_chunks::<BODY_FIELDS>()
                        .0
                        .iter()
                        .find(|body| body[0] as u32 == id);
                    let Some(body) = born else { continue };
                    self.gather(&[a, b]);
                    self.slots[b].id = 0;
                    self.slots[a] = self.slot_from(body);
                    self.settle_into(a, body[1] as u8, target_radius(body));
                    let slot = self.slots[a];
                    let reach = target_radius(body) * self.density * 2.2;
                    // Quanto maior a peça criada, mais ela sacode as vizinhas.
                    let strength = 0.8 + 0.25 * f32::from(slot.kind);
                    self.shock(slot.x, slot.y, reach, strength, Some(a));
                }
                Event::Supernova { x, y, .. } => {
                    self.release(0.0, [0.0; 2], BLAST_LIFE, true);
                    self.fuse = self.implosion;
                    self.blast = [x * self.density, y * self.density];
                }
                Event::Launch => {}
                Event::GameOver => {
                    for slot in &mut self.slots {
                        slot.seen = false;
                    }
                    self.release(0.25, CRUMBLE_SPEED, BLAST_LIFE, false);
                    self.crumbled = true;
                    return;
                }
            }
        }
        self.release(0.0, FUSION_SPILL, FUSION_LIFE, false);

        for body in bodies.as_chunks::<BODY_FIELDS>().0 {
            if self.slot_of(body[0] as u32).is_some() {
                continue;
            }
            let Some(index) = self.slots.iter().position(|slot| slot.id == 0) else {
                return;
            };
            self.slots[index] = self.slot_from(body);
            self.moving.clear();
            self.settle_into(index, body[1] as u8, target_radius(body));
        }
    }

    fn slot_of(&self, id: u32) -> Option<usize> {
        self.slots.iter().position(|slot| slot.id == id)
    }

    /// Peça que sumiu neste quadro, a mais próxima do ponto.
    fn vanished_near(&self, kind: Kind, x: f32, y: f32, except: Option<usize>) -> Option<usize> {
        let (x, y) = (x * self.density, y * self.density);
        let distance = |i: &usize| length(self.slots[*i].x - x, self.slots[*i].y - y);
        (0..MAX_BODIES)
            .filter(|&i| self.slots[i].id != 0 && !self.slots[i].seen && Some(i) != except)
            .filter(|&i| self.slots[i].kind == kind as u8)
            .min_by(|a, b| distance(a).total_cmp(&distance(b)))
    }

    fn slot_from(&self, body: &[f32]) -> Slot {
        let (x, y) = (body[2] * self.density, body[3] * self.density);
        Slot {
            id: body[0] as u32,
            kind: body[1] as u8,
            x,
            y,
            previous_x: x,
            previous_y: y,
            scale: body[4] / target_radius(body),
            growth: body[5],
            seen: true,
            ..Slot::default()
        }
    }

    /// Junta em `moving` os grãos destas peças.
    fn gather(&mut self, owners: &[usize]) {
        self.moving.clear();
        for (i, grain) in self.grains.iter().enumerate() {
            if grain.owner != LOOSE && owners.contains(&usize::from(grain.owner)) {
                self.moving.push(i as u32);
            }
        }
    }

    /// Dá aos grãos de `moving` um lugar na peça. O que sobra escapa; o que falta é criado.
    fn settle_into(&mut self, index: usize, kind: u8, radius: f32) {
        let radius = radius * self.density;
        let count = self.places.partition_point(|p| p.distance <= radius);
        let fresh = self.moving.is_empty();
        let slot = &mut self.slots[index];
        slot.kind = kind;
        slot.count = count;
        let slot = *slot;

        while self.moving.len() < count && self.grains.len() < MAX_GRAINS {
            self.moving.push(self.grains.len() as u32);
            let place = self.places[self.moving.len() - 1];
            let grain = self.new_grain(
                slot.x + f32::from(place.x) * slot.scale,
                slot.y + f32::from(place.y) * slot.scale,
                kind,
            );
            self.grains.push(grain);
        }

        let spread = if self.calm { 0.25 } else { 1.0 };
        let turn = if self.next() < 0.5 { -1.0 } else { 1.0 };
        for i in 0..self.moving.len() {
            // Lugares sorteados: as duas nuvens se atravessam e se misturam.
            if !fresh {
                let rest = (self.moving.len() - i) as f32;
                let other = i + (self.next() * rest) as usize;
                let last = self.moving.len() - 1;
                self.moving.swap(i, other.min(last));
            }
            let random = [self.next(), self.next(), self.next(), self.next()];
            let density = self.density;
            let grain = &mut self.grains[self.moving[i] as usize];
            let (dx, dy) = (grain.x - slot.x, grain.y - slot.y);
            let distance = length(dx, dy).max(0.5);
            let (ux, uy) = (dx / distance, dy / distance);
            if i < count {
                let place = self.places[i];
                grain.owner = index as u16;
                (grain.home_x, grain.home_y) = (place.x, place.y);
                grain.rim = place.distance > radius - 1.3;
                if !self.calm {
                    let edge = (place.distance / radius).powi(2);
                    grain.spring = between(SPRING, edge) * (0.92 + 0.16 * random[2]);
                }
                if fresh {
                    continue;
                }
                grain.next_kind = kind;
                grain.recolor = random[0] * RECOLOR;
                let swirl = FUSION_SWIRL * density * turn * random[1] * spread;
                grain.vx -= uy * swirl;
                grain.vy += ux * swirl;
            } else {
                grain.owner = LOOSE;
                grain.next_kind = kind;
                grain.recolor = random[0] * RECOLOR;
                grain.glow = 1.0;
                grain.life = between(FUSION_LIFE, random[1]) * spread;
                let speed = between(FUSION_SPILL, random[2]) * density * spread;
                let aside = (random[3] - 0.5) * 1.4;
                grain.vx = (ux - uy * aside) * speed;
                grain.vy = (uy + ux * aside) * speed;
            }
        }
    }

    fn new_grain(&mut self, x: f32, y: f32, kind: u8) -> Grain {
        Grain {
            x,
            y,
            vx: 0.0,
            vy: 0.0,
            home_x: 0,
            home_y: 0,
            owner: LOOSE,
            kind,
            next_kind: kind,
            recolor: 0.0,
            spring: CALM_SPRING,
            shade: 0.78 + 0.3 * self.next(),
            rim: false,
            glow: 0.0,
            life: 0.0,
            sucked: false,
        }
    }

    /// Solta os grãos das peças que sumiram e libera os lugares delas.
    fn release(&mut self, glow: f32, speed: [f32; 2], life: [f32; 2], sucked: bool) {
        if !self.slots.iter().any(|slot| slot.id != 0 && !slot.seen) {
            return;
        }
        let spread = if self.calm { 0.25 } else { 1.0 };
        for i in 0..self.grains.len() {
            let owner = self.grains[i].owner;
            if owner == LOOSE || self.slots[usize::from(owner)].seen {
                continue;
            }
            let angle = self.next() * std::f32::consts::TAU;
            let pace = between(speed, self.next()) * self.density * spread;
            let life = between(life, self.next()) * if self.calm { 0.4 } else { 1.0 };
            let grain = &mut self.grains[i];
            grain.owner = LOOSE;
            grain.rim = false;
            grain.vx += angle.cos() * pace;
            grain.vy += angle.sin() * pace;
            grain.glow = grain.glow.max(glow);
            grain.life = life;
            grain.sucked = sucked;
        }
        for slot in &mut self.slots {
            if !slot.seen {
                slot.id = 0;
            }
        }
    }

    /// A peça freou: respinga grãos e empurra os das vizinhas.
    fn impact(&mut self, index: usize, vx: f32, vy: f32, lost: f32) {
        if self.calm {
            return;
        }
        let slot = self.slots[index];
        let distance = length(vx, vy);
        let (ux, uy) = (vx / distance, vy / distance);
        let radius = (slot.count as f32 / std::f32::consts::PI).sqrt();
        let (x, y) = (slot.x + ux * radius, slot.y + uy * radius);
        self.shock(x, y, radius * 2.5, 0.5 * lost, Some(index));
        for _ in 0..(slot.count as f32 * SPLASH * lost) as usize {
            if self.grains.len() == MAX_GRAINS {
                return;
            }
            let side = self.next() * 2.0 - 1.0;
            let speed = (0.25 + 0.5 * self.next()) * distance;
            let mut grain = self.new_grain(x - uy * side * 2.0, y + ux * side * 2.0, slot.kind);
            grain.vx = (-uy * side - ux * 0.5) * speed;
            grain.vy = (ux * side - uy * 0.5) * speed;
            grain.life = between(SPLASH_LIFE, self.next());
            grain.glow = 0.4;
            self.grains.push(grain);
        }
    }

    /// Empurra para longe do ponto os grãos presos ao alcance.
    fn shock(&mut self, x: f32, y: f32, reach: f32, strength: f32, except: Option<usize>) {
        if self.calm {
            return;
        }
        let strength = strength * self.density;
        for grain in &mut self.grains {
            if grain.owner == LOOSE || Some(usize::from(grain.owner)) == except {
                continue;
            }
            let (dx, dy) = (grain.x - x, grain.y - y);
            let distance = length(dx, dy).max(0.5);
            if distance < reach {
                let push = strength * (1.0 - distance / reach) / distance;
                grain.vx += dx * push;
                grain.vy += dy * push;
            }
        }
    }

    fn explode(&mut self) {
        let spread = if self.calm { 0.3 } else { 1.0 };
        let turns = [self.next(), self.next()].map(|t| t * std::f32::consts::TAU);
        for i in 0..self.grains.len() {
            if !self.grains[i].sucked {
                continue;
            }
            let angle = self.next() * std::f32::consts::TAU;
            // Jatos: nenhuma explosão real é um círculo perfeito.
            let jets = 0.7
                + 0.10 * (5.0 * angle + turns[0]).sin()
                + 0.09 * (13.0 * angle + turns[1]).sin();
            let speed = between(BLAST_SPEED, self.next().powf(0.7)) * jets * self.density * spread;
            let grain = &mut self.grains[i];
            grain.sucked = false;
            grain.glow = 1.6;
            grain.vx = angle.cos() * speed;
            grain.vy = angle.sin() * speed;
        }
        let [x, y] = self.blast;
        self.shock(x, y, 1.6 * self.density, 2.4, None);
    }

    /// `ahead` vai de 0 a 1 entre a posição anterior e a atual das peças.
    fn step(&mut self, dt: f32, ahead: f32) -> bool {
        if self.fuse > 0.0 {
            self.fuse = (self.fuse - dt).max(0.0);
            if self.fuse == 0.0 {
                self.explode();
            }
        }
        let mut moving = self.fuse > 0.0;
        let damping = if self.calm { CALM_DAMPING } else { DAMPING };
        let pull = LOOSE_PULL * self.density * dt;
        // Começa devagar e acelera até a explosão.
        let implosion = self.implosion.max(dt);
        let suction = SUCTION * (1.0 - self.fuse / implosion) * dt / implosion;
        let mut i = 0;
        while i < self.grains.len() {
            let grain = &mut self.grains[i];
            if grain.recolor > 0.0 {
                grain.recolor -= dt;
                if grain.recolor <= 0.0 {
                    grain.kind = grain.next_kind;
                    grain.glow = grain.glow.max(0.9);
                }
                moving = true;
            }
            if grain.glow > 0.0 {
                grain.glow = (grain.glow - COOLING * dt).max(0.0);
                moving = true;
            }
            if grain.owner == LOOSE {
                moving = true;
                if grain.sucked {
                    // Chega ao núcleo pouco antes da explosão.
                    let (dx, dy) = (grain.x - self.blast[0], grain.y - self.blast[1]);
                    grain.x -= dx * suction;
                    grain.y -= dy * suction;
                    grain.glow = grain.glow.max(1.0 - 2.0 * length(dx, dy) / self.density);
                    i += 1;
                    continue;
                }
                grain.life -= dt;
                if grain.life <= 0.0 {
                    self.grains.swap_remove(i);
                    continue;
                }
                let distance = length(grain.x, grain.y).max(1.0);
                let keep = 1.0 - LOOSE_DRAG * dt;
                grain.vx = grain.vx * keep - grain.x / distance * pull;
                grain.vy = grain.vy * keep - grain.y / distance * pull;
            } else {
                let slot = &self.slots[usize::from(grain.owner)];
                let x = slot.previous_x + (slot.x - slot.previous_x) * ahead;
                let y = slot.previous_y + (slot.y - slot.previous_y) * ahead;
                let dx = grain.x - x - f32::from(grain.home_x) * slot.scale;
                let dy = grain.y - y - f32::from(grain.home_y) * slot.scale;
                let stiffness = grain.spring * grain.spring * dt;
                let keep = 1.0 - (2.0 * damping * grain.spring * dt).min(1.0);
                grain.vx = grain.vx * keep - dx * stiffness;
                grain.vy = grain.vy * keep - dy * stiffness;
                let still = dx.abs() < 0.3
                    && dy.abs() < 0.3
                    && grain.vx.abs() < 4.0
                    && grain.vy.abs() < 4.0;
                if still && ahead >= 1.0 {
                    // Perto o bastante para nem mudar de ponto no quadro.
                    grain.x -= dx;
                    grain.y -= dy;
                    (grain.vx, grain.vy) = (0.0, 0.0);
                    i += 1;
                    continue;
                }
                moving = true;
            }
            grain.x += grain.vx * dt;
            grain.y += grain.vy * dt;
            i += 1;
        }
        moving
    }

    /// Grãos soltos batem nas peças e escorrem por elas.
    fn collide(&mut self) {
        if self.crumbled {
            return;
        }
        // Peça e raio atual, com as vivas na frente.
        let mut solid = [(Slot::default(), 0.0); MAX_BODIES];
        let mut used = 0;
        for slot in self.slots.iter().filter(|slot| slot.id != 0) {
            let radius = (slot.count as f32 / std::f32::consts::PI).sqrt() * slot.scale;
            solid[used] = (*slot, radius);
            used += 1;
        }
        for grain in &mut self.grains {
            if grain.owner != LOOSE || grain.sucked {
                continue;
            }
            for (slot, radius) in &solid[..used] {
                let (dx, dy) = (grain.x - slot.x, grain.y - slot.y);
                let squared = dx * dx + dy * dy;
                if squared >= radius * radius || squared < 0.01 {
                    continue;
                }
                let distance = squared.sqrt();
                let (nx, ny) = (dx / distance, dy / distance);
                // Aos poucos, para quem nasceu dentro da peça sair voando, não saltar.
                let out = (radius - distance).min(1.5);
                grain.x += nx * out;
                grain.y += ny * out;
                let along = (grain.vx - slot.vx) * nx + (grain.vy - slot.vy) * ny;
                if along < 0.0 {
                    grain.vx -= nx * along * (1.0 + BOUNCE);
                    grain.vy -= ny * along * (1.0 + BOUNCE);
                }
            }
        }
    }

    /// Desenha tudo. `held` é a peça na mão: tipo, x, y, tamanho e opacidade.
    pub fn paint(&mut self, held: Option<(Kind, [f32; 4])>) {
        self.pixels.fill(0);
        for loose in [false, true] {
            for grain in &self.grains {
                if (grain.owner == LOOSE) != loose {
                    continue;
                }
                let (x, y, alpha) = if loose {
                    (grain.x, grain.y, (grain.life * 2.5).min(1.0))
                } else {
                    // Centro e lugar arredondados à parte: a peça anda inteira, sem cintilar.
                    let slot = &self.slots[usize::from(grain.owner)];
                    let x = f32::from(grain.home_x) * slot.scale;
                    let y = f32::from(grain.home_y) * slot.scale;
                    let offset_x = grain.x - slot.x - x;
                    let offset_y = grain.y - slot.y - y;
                    (
                        (slot.x + 0.5).floor() + (x + offset_x + 0.5).floor(),
                        (slot.y + 0.5).floor() + (y + offset_y + 0.5).floor(),
                        1.0,
                    )
                };
                let kind = usize::from(grain.kind);
                let (shade, glow) = match grain.rim {
                    true => (grain.shade * 0.72, grain.glow),
                    false => (grain.shade, grain.glow),
                };
                let color = mix(self.colors[kind], shade, glow);
                put(
                    &mut self.pixels,
                    self.columns,
                    self.rows,
                    self.center,
                    x,
                    y,
                    color,
                    alpha,
                );
            }
        }
        for i in 0..MAX_BODIES {
            let slot = self.slots[i];
            if slot.id != 0 {
                let radius = (slot.count as f32 / std::f32::consts::PI).sqrt() * slot.scale;
                self.write(slot.kind, slot.x, slot.y, radius, slot.growth.powi(2));
            }
        }
        let Some((kind, [x, y, size, alpha])) = held else {
            return;
        };
        let radius = kind.radius() * size * self.density;
        let (x, y) = (
            (x * self.density + 0.5).floor(),
            (y * self.density + 0.5).floor(),
        );
        for (i, place) in self.places.iter().enumerate() {
            if place.distance > radius {
                break;
            }
            let rim = if place.distance > radius - 1.3 {
                0.72
            } else {
                1.0
            };
            let shade = 0.78 + 0.3 * ((i * 61 % 97) as f32 / 97.0);
            let color = mix(self.colors[kind as usize], shade * rim, 0.0);
            let (px, py) = (x + f32::from(place.x), y + f32::from(place.y));
            put(
                &mut self.pixels,
                self.columns,
                self.rows,
                self.center,
                px,
                py,
                color,
                alpha,
            );
        }
        self.write(kind as u8, x, y, radius, alpha);
    }

    /// Símbolo no centro da peça, no maior tamanho inteiro que cabe nela.
    fn write(&mut self, kind: u8, x: f32, y: f32, radius: f32, alpha: f32) {
        let symbol = SYMBOLS[usize::from(kind)];
        let (width, height) = (glyphs::width(symbol), glyphs::HEIGHT);
        let diagonal = length(width as f32, height as f32);
        let fitting =
            (2.0 * radius * SYMBOL_FIT / diagonal).min(radius * SYMBOL_HEIGHT / height as f32);
        let size = (fitting as i32).max(1);
        let left = (x + 0.5).floor() - (width * size / 2) as f32;
        let top = (y + 0.5).floor() - (height * size / 2) as f32;
        let (columns, rows, center) = (self.columns, self.rows, self.center);
        let pixels = &mut self.pixels;
        glyphs::each_dot(symbol, |dot_x, dot_y| {
            for i in 0..size * size {
                let x = (left + (dot_x * size + i % size) as f32 + center[0]).floor();
                let y = (top + (dot_y * size + i / size) as f32 + center[1]).floor();
                if x < 0.0 || y < 0.0 || x >= columns as f32 || y >= rows as f32 {
                    continue;
                }
                // Escurece os grãos de baixo em vez de cobri-los.
                let at = (y as usize * columns + x as usize) * 4;
                for pixel in &mut pixels[at..at + 3] {
                    *pixel = (f32::from(*pixel) * (1.0 - alpha * SYMBOL_DARKNESS)) as u8;
                }
            }
        });
    }

    /// De 0 a 1.
    fn next(&mut self) -> f32 {
        self.random ^= self.random << 13;
        self.random ^= self.random >> 17;
        self.random ^= self.random << 5;
        (self.random >> 8) as f32 / 16_777_216.0
    }
}

/// `f32::hypot` é várias vezes mais lenta em WASM.
fn length(x: f32, y: f32) -> f32 {
    (x * x + y * y).sqrt()
}

fn between(range: [f32; 2], at: f32) -> f32 {
    range[0] + (range[1] - range[0]) * at
}

/// Raio final da peça: o tamanho atual, a não ser que ainda esteja crescendo.
fn target_radius(body: &[f32]) -> f32 {
    if body[5] < 1.0 {
        kind_radius(body[1] as u8)
    } else {
        body[4]
    }
}

fn kind_radius(kind: u8) -> f32 {
    Kind::ALL[usize::from(kind).min(KINDS - 1)].radius()
}

fn mix(color: [f32; 3], shade: f32, glow: f32) -> [f32; 3] {
    let glow = glow.min(1.0);
    color.map(|c| {
        let c = (c * shade).min(255.0);
        c + (255.0 - c) * glow * 0.85
    })
}

/// Pinta um ponto, com a cor já multiplicada pela opacidade.
#[allow(clippy::too_many_arguments)]
fn put(
    pixels: &mut [u8],
    columns: usize,
    rows: usize,
    center: [f32; 2],
    x: f32,
    y: f32,
    color: [f32; 3],
    alpha: f32,
) {
    let (x, y) = ((x + center[0]).floor(), (y + center[1]).floor());
    if x < 0.0 || y < 0.0 || x >= columns as f32 || y >= rows as f32 {
        return;
    }
    let at = (y as usize * columns + x as usize) * 4;
    for (pixel, c) in pixels[at..at + 3].iter_mut().zip(color) {
        *pixel = (c * alpha) as u8;
    }
    pixels[at + 3] = (alpha * 255.0) as u8;
}

#[cfg(test)]
mod tests;
