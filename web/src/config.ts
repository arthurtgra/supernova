// Números de aparência. Regras ficam em crates/core/src/config.rs.

/** Na ordem de `Kind` no Rust. */
export const ELEMENTS = [
  { symbol: "H", color: "#7fd8ff" },
  { symbol: "He", color: "#ffe066" },
  { symbol: "C", color: "#6ee7a0" },
  { symbol: "O", color: "#ff8fb8" },
  { symbol: "Si", color: "#b79bff" },
  { symbol: "Fe", color: "#ff8a4c" },
  { symbol: "Au", color: "#f5b800" },
  { symbol: "U", color: "#c6ff3d" },
] as const;

export const COLORS = {
  background: 0x07070d,
  symbol: "#07070d",
  limit: 0x55557a,
  danger: 0xff3048,
  aim: 0xffffff,
} as const;

export const MAX_DENSITY = 2;
export const TARGET_FRAME_MS = 1000 / 60;

export const HUD_HEIGHT = 72;
/** Faixa do botão Supernova. */
export const FOOTER_HEIGHT = 84;
/** Espaço além da órbita de lançamento, em raios do limite, para caber a partícula. */
export const FIELD_MARGIN = 0.14;
export const LIMIT_WIDTH = 2;
export const AIM_WIDTH = 2;
export const AIM_ALPHA = 0.35;
export const WAITING_ALPHA = 0.3;
export const DANGER_PULSES_PER_SECOND = 2;
export const ATLAS_CELL = 160;
/** Maior contagem do urânio que o atlas desenha. */
export const ATLAS_COUNTS = 9;

/** Onda de choque: duração e alcance em raios do limite. */
export const SUPERNOVA_WAVE = { ms: 600, reach: 1.25, color: 0xffd75e } as const;
export const DECAY_WAVE = { ms: 350, reach: 0.45, color: 0xc6ff3d } as const;
export const CARD_MS = 7000;
export const ERA_TITLE_MS = 2500;

/** Fusão orgânica. Tempos em fração do crescimento, cuja duração é regra do Rust. */
export const FUSION = {
  /** Fusões desenhadas ao mesmo tempo; as demais aparecem sem animação. */
  max: 12,
  /** Quando os dois lóbulos viram um só. */
  joined: 0.62,
  /** Largura do pescoço, em raios da partícula original. */
  neck: 1.9,
  /** Balanço depois da união. */
  wobble: 0.13,
  flash: 0.75,
} as const;
