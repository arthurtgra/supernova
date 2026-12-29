use crate::config::Kind;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Event {
    /// `id` é da partícula criada; o resto descreve as duas que se fundiram.
    Fusion {
        id: u32,
        parent: Kind,
        radius: f32,
        from: [f32; 4],
    },
    GameOver,
}

pub const EVENT_FIELDS: usize = 8;
/// Folga para o pior caso de um `advance`; o excedente é descartado.
pub const MAX_EVENTS: usize = 256;

impl Event {
    /// `código, id, tipo, raio, xa, ya, xb, yb`
    pub fn encode(self) -> [f32; EVENT_FIELDS] {
        match self {
            Event::Fusion {
                id,
                parent,
                radius,
                from: [xa, ya, xb, yb],
            } => [
                1.0,
                id as f32,
                f32::from(parent as u8),
                radius,
                xa,
                ya,
                xb,
                yb,
            ],
            Event::GameOver => [2.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
        }
    }
}
