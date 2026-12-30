// Números de aparência. Regras ficam em crates/core/src/config.rs.

/** Na ordem de `Kind` no Rust. */
export const ELEMENTS = [
  { symbol: "H", color: "#7fd8ff" },
  { symbol: "He", color: "#ffe066" },
  { symbol: "C", color: "#6ee7a0" },
  { symbol: "O", color: "#ff8fb8" },
  { symbol: "Si", color: "#b79bff" },
  { symbol: "Fe", color: "#ff8a4c" },
  { symbol: "Kr", color: "#5b8cff" },
  { symbol: "Xe", color: "#ff4d5e" },
  { symbol: "Au", color: "#f5b800" },
  { symbol: "U", color: "#c6ff3d" },
] as const;

export const COLORS = {
  background: 0x07070d,
  symbol: "#07070d",
  limit: 0x55557a,
  danger: 0xff3048,
  aim: 0xffffff,
  flash: 0xfff0c8,
} as const;

export const MAX_DENSITY = 2;
export const TARGET_FRAME_MS = 1000 / 60;

export const HUD_HEIGHT = 72;
/** Faixa da cadeia de elementos. */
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
export const SUPERNOVA_WAVES = [
  { ms: 700, reach: 1.5, color: 0xffffff, delay: 0 },
  { ms: 900, reach: 1.3, color: 0xffd75e, delay: 90 },
  { ms: 1100, reach: 1.05, color: 0xff8a4c, delay: 200 },
] as const;
export const DECAY_WAVE = { ms: 350, reach: 0.45, color: 0xc6ff3d } as const;
/** Peças feitas de grãos (`?graos=0` volta aos discos). O movimento é definido em `crates/grains/src/config.rs`. */
export const GRAINS = {
  /** Grãos por raio do limite; ajustado para cada grão ocupar pontos inteiros da tela. */
  density: 76,
  /** Precisa caber em `MAX_SIDE` do Rust. */
  maxSide: 640,
  symbolAlpha: 0.85,
} as const;
export const AUDIO = {
  volume: 1.6,
  /** Dó 4, em Hz. */
  root: 261.63,
  /** Elementos da cadeia: o maior soa na nota mais grave. */
  kinds: 8,
  /** Sem som novo por este tempo, o áudio dorme. Maior que o som mais longo. */
  idleMs: 4000,
} as const;
/** Pontos que sobem e mensagens grandes. */
export const FLOAT_MIN_POINTS = 5;
export const FLOAT_MS = 950;
export const PRAISE_MS = 1300;
/** Estoque fixo de faíscas. */
export const MAX_PARTICLES = 420;
/** Tempos em segundos e distâncias em raios do limite, salvo indicação. */
export const EFFECTS = {
  /** Parte das faíscas mantida quando a pessoa pede menos movimento. */
  calmShare: 0.3,
  /** Espera a união das gotas, em `FUSION.joined`. */
  fusion: { sparks: 10, perKind: 4, perCombo: 4, maxSparks: 40, delay: 0.11, waveFromKind: 3 },
  trail: { minSpeed: 0.5, spacing: 0.02, life: 0.36, size: 1.2 },
  /** Clarão e tremor das fusões grandes, por nível a partir de `fromKind`. */
  heavy: { fromKind: 4, shake: 0.006, flashAlpha: 0.16, flashReach: 0.28, ms: 260 },
  supernova: {
    implosion: 0.26,
    /** Faíscas da implosão, divididas entre quem sumiu conforme o raio. */
    sucked: 220,
    /** Faíscas de cada cor. */
    debris: 56,
    colors: [0xffffff, 0xffd75e, 0xff8a4c],
    flashMs: 520,
    flashReach: 1.7,
    flashAlpha: 0.9,
    shakeMs: 450,
    shake: 0.035,
  },
} as const;
/** A próxima peça surge com um pequeno salto. */
export const HELD_POP_MS = 180;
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
