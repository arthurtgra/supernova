use crate::config::Kind;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Event {
    /// `id` é da partícula criada; o resto descreve as duas que se fundiram.
    Fusion {
        id: u32,
        parent: Kind,
        radius: f32,
        from: [f32; 4],
        points: u32,
        multiplier: u32,
    },
    /// `era` é a que começa.
    Supernova {
        points: u32,
        era: u32,
    },
    /// Um urânio decaiu.
    Decay {
        x: f32,
        y: f32,
    },
    GameOver,
    /// A peça da vez saiu.
    Launch,
}

pub const EVENT_FIELDS: usize = 10;
/// Folga para o pior caso de um `advance`; o excedente é descartado.
pub const MAX_EVENTS: usize = 256;

impl Event {
    /// - Fusão: `1, id, tipo, raio, xa, ya, xb, yb, pontos, multiplicador`
    /// - Fim: `2`
    /// - Supernova: `3, pontos, era`
    /// - Decaimento: `4, x, y`
    /// - Lançamento: `5`
    pub fn encode(self) -> [f32; EVENT_FIELDS] {
        let mut out = [0.0; EVENT_FIELDS];
        match self {
            Event::Fusion {
                id,
                parent,
                radius,
                from: [xa, ya, xb, yb],
                points,
                multiplier,
            } => {
                out = [
                    1.0,
                    id as f32,
                    f32::from(parent as u8),
                    radius,
                    xa,
                    ya,
                    xb,
                    yb,
                    points as f32,
                    multiplier as f32,
                ];
            }
            Event::GameOver => out[0] = 2.0,
            Event::Launch => out[0] = 5.0,
            Event::Supernova { points, era } => {
                out[..3].copy_from_slice(&[3.0, points as f32, era as f32]);
            }
            Event::Decay { x, y } => out[..3].copy_from_slice(&[4.0, x, y]),
        }
        out
    }
}
