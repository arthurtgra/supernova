// Números de aparência. Regras ficam em crates/core/src/config.rs.

/** Na ordem de `Kind` no Rust. */
export const ELEMENTS = [
  { symbol: "H", color: "#7fd8ff" },
  { symbol: "He", color: "#ffe066" },
  { symbol: "C", color: "#6ee7a0" },
  { symbol: "O", color: "#ff8fb8" },
  { symbol: "Si", color: "#b79bff" },
  { symbol: "Fe", color: "#ff8a4c" },
  { symbol: "Kr", color: "#4d7dff" },
  { symbol: "Ag", color: "#d5dcec" },
  { symbol: "Xe", color: "#ff4d5e" },
  { symbol: "Au", color: "#f5b800" },
  { symbol: "U", color: "#b6ff2e" },
  { symbol: "Og", color: "#f45cff" },
] as const;

export const COLORS = {
  background: 0x07070d,
  limit: 0x55557a,
  danger: 0xff3048,
  aim: 0xffffff,
  flash: 0xfff0c8,
} as const;

export const MAX_DENSITY = 2;
export const TARGET_FRAME_MS = 1000 / 60;

export const HUD_HEIGHT = 84;
/** Faixa da cadeia de elementos. */
export const FOOTER_HEIGHT = 84;
/** Espaço além da órbita de lançamento, em raios do limite, para caber a partícula. */
export const FIELD_MARGIN = 0.14;
export const LIMIT_WIDTH = 2;
export const AIM_WIDTH = 2;
export const AIM_ALPHA = 0.35;
export const WAITING_ALPHA = 0.3;
export const DANGER_PULSES_PER_SECOND = 2;
/** Peças feitas de grãos. O movimento é definido em `crates/grains/src/config.rs`. */
export const GRAINS = {
  /** Grãos por raio do limite; ajustado para cada grão ocupar pontos inteiros da tela. */
  density: 76,
  /** Precisa caber em `MAX_SIDE` do Rust. */
  maxSide: 640,
} as const;
export const AUDIO = {
  volume: 1.6,
  /** Dó 4, em Hz. */
  root: 261.63,
  /** Elementos da cadeia: o maior soa na nota mais grave. */
  kinds: 12,
  /** Sem som novo por este tempo, o áudio dorme. Maior que o som mais longo. */
  idleMs: 4000,
} as const;
/** Pontos que sobem e mensagens grandes. */
export const FLOAT_MIN_POINTS = 5;
export const FLOAT_MS = 950;
export const PRAISE_MS = 1300;
/** Tempos em milissegundos e distâncias em raios do limite, salvo indicação. */
export const EFFECTS = {
  /** Fusões grandes, por nível a partir de `fromKind`. */
  heavy: { fromKind: 5, shake: 0.006, flashAlpha: 0.12, flashReach: 0.2, ms: 260 },
  /** `implosion` em segundos. */
  supernova: { implosion: 0.26, ms: 520, flashReach: 1.7, flashAlpha: 0.9, shake: 0.045 },
} as const;
/** A próxima peça surge com um pequeno salto. */
export const HELD_POP_MS = 180;
export const CARD_MS = 6000;
