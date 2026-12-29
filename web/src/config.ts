// Números de aparência. Regras ficam em crates/core/src/config.rs.

/** Na ordem de `Kind` no Rust. */
export const ELEMENTS = [
  { symbol: "H", color: "#7fd8ff" },
  { symbol: "He", color: "#ffe066" },
  { symbol: "C", color: "#6ee7a0" },
  { symbol: "O", color: "#ff8fb8" },
  { symbol: "Si", color: "#b79bff" },
  { symbol: "Fe", color: "#ff8a4c" },
] as const;

export const COLORS = {
  background: 0x07070d,
  symbol: "#07070d",
  limit: 0x55557a,
  danger: 0xff3048,
  aim: 0xffffff,
} as const;

export const MAX_DENSITY = 2;
/** Um pouco menos que 1/60 s, para não pular quadros em telas de 60 Hz. */
export const MIN_FRAME_MS = 16.6;

export const HUD_HEIGHT = 64;
/** Espaço além da órbita de lançamento, em raios do limite, para caber a partícula. */
export const FIELD_MARGIN = 0.14;
export const LIMIT_WIDTH = 2;
export const AIM_WIDTH = 2;
export const AIM_ALPHA = 0.35;
export const WAITING_ALPHA = 0.3;
export const DANGER_PULSES_PER_SECOND = 2;
export const ATLAS_CELL = 160;
