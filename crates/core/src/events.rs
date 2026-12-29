use crate::config::Kind;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Event {
    Fusion { kind: Kind, x: f32, y: f32 },
    GameOver,
}

pub const EVENT_FIELDS: usize = 4;
/// Folga para o pior caso de um `advance`; o excedente é descartado.
pub const MAX_EVENTS: usize = 256;

impl Event {
    /// `código, tipo, x, y`
    pub fn encode(self) -> [f32; EVENT_FIELDS] {
        match self {
            Event::Fusion { kind, x, y } => [1.0, f32::from(kind as u8), x, y],
            Event::GameOver => [2.0, 0.0, 0.0, 0.0],
        }
    }
}
