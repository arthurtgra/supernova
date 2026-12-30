import { Container, Graphics, Rectangle, Sprite, Texture, Ticker, WebGLRenderer } from "pixi.js";
import { BODY_FIELDS, KIND_URANIUM, type Simulation } from "../bridge.ts";
import { FusionLayer } from "./fusion.ts";
import { GrainLayer } from "./grains.ts";
import { Effects } from "./effects.ts";
import {
  AIM_ALPHA,
  AIM_WIDTH,
  ATLAS_CELL,
  ATLAS_COUNTS,
  COLORS,
  DANGER_PULSES_PER_SECOND,
  ELEMENTS,
  FIELD_MARGIN,
  FOOTER_HEIGHT,
  GRAINS,
  HELD_POP_MS,
  HUD_HEIGHT,
  LIMIT_WIDTH,
  MAX_DENSITY,
  WAITING_ALPHA,
} from "../config.ts";

/** Desenha o estado da simulação. Só trabalha quando `draw` é chamado. */
export class Field {
  readonly #sim: Simulation;
  readonly #renderer: WebGLRenderer;
  readonly #textures: Texture[];
  readonly #symbols: Texture[];
  /** Peças de grãos no lugar de discos. */
  readonly #grains: GrainLayer | null;
  readonly #fusions: FusionLayer;
  /** Urânio com cada contagem. */
  readonly #uranium: Texture[];
  readonly effects: Effects;
  readonly #stage = new Container();
  /** Coordenadas do jogo: origem no núcleo, 1 = raio do limite. */
  readonly #world = new Container();
  /** Em pixels, fora de `#world`: o PixiJS escolhe os segmentos do círculo antes da escala. */
  readonly #limit = new Graphics();
  readonly #aim = new Sprite(Texture.WHITE);
  readonly #held: Sprite;
  readonly #bodies: Sprite[] = [];
  /** Centro do campo na tela, sem o tremor. */
  #centerX = 0;
  #centerY = 0;
  /** Raio desenhado; vai aos poucos até o da simulação. */
  #limitRadius = 1;
  #wasReady = true;
  #heldSince = -Infinity;
  readonly #calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

  static async create(sim: Simulation, canvas: HTMLCanvasElement, grains: boolean): Promise<Field> {
    // O PixiJS mantém um requestAnimationFrame próprio e eterno; quem manda aqui é o nosso laço.
    Ticker.system.autoStart = false;
    Ticker.system.stop();
    const renderer = new WebGLRenderer();
    await renderer.init({ canvas, antialias: true, background: COLORS.background });
    return new Field(sim, renderer, grains);
  }

  private constructor(sim: Simulation, renderer: WebGLRenderer, grains: boolean) {
    this.#sim = sim;
    this.#renderer = renderer;
    this.#grains = grains ? new GrainLayer(sim) : null;
    const atlas = createAtlas(grains);
    this.#textures = atlas.bodies;
    this.#symbols = atlas.symbols;
    this.#uranium = atlas.uranium;
    this.effects = new Effects(sim.maxBodies, grains);
    this.#fusions = new FusionLayer(atlas.symbols);
    this.#aim.anchor.set(0, 0.5);
    this.#aim.tint = COLORS.aim;
    this.#aim.alpha = AIM_ALPHA;
    this.#held = this.#createBody();
    this.#world.addChild(this.#aim);
    for (let i = 0; i < sim.maxBodies; i++) {
      const sprite = this.#createBody();
      sprite.visible = false;
      this.#bodies.push(sprite);
      this.#world.addChild(sprite);
    }
    this.#world.addChild(this.#fusions.container, this.effects.container, this.#held);
    this.#stage.addChild(this.#limit);
    if (this.#grains) this.#stage.addChild(this.#grains.sprite);
    this.#stage.addChild(this.#world);
    this.resize();
  }

  #createBody(): Sprite {
    const sprite = new Sprite(this.#textures[0]!);
    sprite.anchor.set(0.5);
    return sprite;
  }

  resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const ratio = Math.min(devicePixelRatio, MAX_DENSITY);
    this.#renderer.resize(width, height, ratio);
    const reach = this.#sim.launchRadius + FIELD_MARGIN;
    const scale = Math.min(width, height - HUD_HEIGHT - FOOTER_HEIGHT) / 2 / reach;
    this.#world.scale.set(scale);
    this.#centerX = width / 2;
    this.#centerY = HUD_HEIGHT + (height - HUD_HEIGHT - FOOTER_HEIGHT) / 2;
    this.#outlineLimit(this.#sim.core.limit_radius());
    this.#aim.height = AIM_WIDTH / scale;
    this.#grains?.resize(width, height, this.#centerX, this.#centerY, scale, ratio);
  }

  #outlineLimit(radius: number): void {
    this.#limitRadius = radius;
    this.#limit
      .clear()
      .circle(0, 0, radius * this.#world.scale.x)
      .stroke({ width: LIMIT_WIDTH, color: 0xffffff });
  }

  /** Posição na tela de um ponto do jogo. */
  toScreen(x: number, y: number): [number, number] {
    const scale = this.#world.scale.x;
    return [this.#centerX + x * scale, this.#centerY + y * scale];
  }

  /** Ângulo do ponto da tela visto do núcleo; `null` em cima dele. */
  angleAt(clientX: number, clientY: number): number | null {
    const dx = clientX - this.#centerX;
    const dy = clientY - this.#centerY;
    return Math.hypot(dx, dy) < 12 ? null : Math.atan2(dy, dx);
  }

  /** Registra a fusão descrita pelo evento em `floats[at...]`. */
  addFusion(floats: Float32Array, at: number): void {
    if (!this.#grains) this.#fusions.add(floats, at);
  }

  supernova(now: number): void {
    const { floats, bodiesStart, bodiesEnd } = this.#sim;
    this.effects.supernova(floats, bodiesStart, bodiesEnd, now);
  }

  reset(): void {
    this.effects.clear();
  }

  /** Devolve se ainda há efeito em andamento. */
  draw(now: number, angle: number, aiming: boolean): boolean {
    const { floats, bodiesStart, bodiesEnd } = this.#sim;
    const animating = this.effects.draw(now, floats, bodiesStart, bodiesEnd);
    const { shakeX, shakeY } = this.effects;
    const scale = this.#world.scale.x;
    this.#world.position.set(this.#centerX + shakeX * scale, this.#centerY + shakeY * scale);
    this.#limit.position.copyFrom(this.#world.position);
    this.#grains?.sprite.position.set(shakeX * scale, shakeY * scale);
    if (this.#grains) this.#drawSymbols();
    else this.#drawBodies();
    const shrinking = this.#drawLimit(now);
    const popping = this.#drawAim(now, angle, aiming);
    Ticker.system.update(now);
    this.#renderer.render(this.#stage);
    return animating || popping || shrinking;
  }

  /** Só as letras: o corpo da peça são os grãos. */
  #drawSymbols(): void {
    const { floats, bodiesStart, bodiesEnd } = this.#sim;
    const playing = !this.#sim.core.is_over();
    let used = 0;
    for (let at = bodiesStart; playing && at < bodiesEnd; at += BODY_FIELDS) {
      const sprite = this.#bodies[used++]!;
      const kind = floats[at + 1]!;
      const counting = kind === KIND_URANIUM ? this.#uranium[floats[at + 5]!] : undefined;
      const texture = counting ?? this.#symbols[kind]!;
      this.#place(sprite, texture, floats[at + 2]!, floats[at + 3]!, floats[at + 4]!);
      sprite.alpha = floats[at + 6]! ** 2 * GRAINS.symbolAlpha;
      sprite.visible = true;
    }
    for (; used < this.#bodies.length; used++) this.#bodies[used]!.visible = false;
  }

  #drawBodies(): void {
    const { floats, bodiesStart, bodiesEnd } = this.#sim;
    let used = 0;
    this.#fusions.begin();
    for (let at = bodiesStart; at < bodiesEnd; at += BODY_FIELDS) {
      if (floats[at + 6]! < 1 && this.#fusions.draw(floats, at)) continue;
      const sprite = this.#bodies[used++]!;
      const kind = floats[at + 1]!;
      let texture = this.#textures[kind]!;
      if (kind === KIND_URANIUM) texture = this.#uranium[floats[at + 5]!] ?? texture;
      this.#place(sprite, texture, floats[at + 2]!, floats[at + 3]!, floats[at + 4]!);
      sprite.visible = true;
    }
    this.#fusions.end();
    for (; used < this.#bodies.length; used++) this.#bodies[used]!.visible = false;
  }

  #place(sprite: Sprite, texture: Texture, x: number, y: number, radius: number): void {
    sprite.texture = texture;
    sprite.position.set(x, y);
    sprite.scale.set((radius * 2) / ATLAS_CELL);
  }

  /** Devolve se o limite ainda está mudando de tamanho. */
  #drawLimit(now: number): boolean {
    const target = this.#sim.core.limit_radius();
    const gap = target - this.#limitRadius;
    if (gap !== 0) this.#outlineLimit(Math.abs(gap) < 0.001 ? target : this.#limitRadius + gap * 0.06);
    const shrinking = this.#limitRadius !== target;
    if (this.#sim.core.danger() === 0) {
      this.#limit.tint = COLORS.limit;
      this.#limit.alpha = 1;
      return shrinking;
    }
    const wave = Math.cos((now / 1000) * DANGER_PULSES_PER_SECOND * Math.PI * 2);
    this.#limit.tint = COLORS.danger;
    this.#limit.alpha = this.#calmMotion.matches ? 1 : 0.65 + 0.35 * wave;
    return shrinking;
  }

  /** Devolve se a peça da vez ainda está surgindo. */
  #drawAim(now: number, angle: number, aiming: boolean): boolean {
    const { core, launchRadius } = this.#sim;
    const playing = !core.is_over();
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    this.#held.visible = playing;
    const ready = core.is_ready();
    if (ready && !this.#wasReady) this.#heldSince = now;
    this.#wasReady = ready;
    const pop = Math.min((now - this.#heldSince) / HELD_POP_MS, 1);
    // Passa do tamanho e volta.
    const size = this.#calmMotion.matches ? 1 : 0.6 + 0.4 * pop + 0.35 * Math.sin(pop * Math.PI);
    this.#held.alpha = ready ? 1 : WAITING_ALPHA;
    const texture = (this.#grains ? this.#symbols : this.#textures)[core.current()]!;
    this.#place(this.#held, texture, ux * launchRadius, uy * launchRadius, core.current_radius() * size);
    this.#grains?.draw(ux * launchRadius, uy * launchRadius, size, this.#held.alpha);

    this.#aim.visible = playing && aiming;
    if (!this.#aim.visible) return pop < 1;
    const landing = core.preview(angle);
    this.#aim.position.set(ux * landing, uy * landing);
    this.#aim.rotation = angle;
    this.#aim.width = Math.max(launchRadius - landing, 0.001);
    return pop < 1;
  }
}

interface Atlas {
  bodies: Texture[];
  symbols: Texture[];
  uranium: Texture[];
}

/** Tudo em uma textura só, para o campo inteiro sair em uma chamada de desenho. */
function createAtlas(grains: boolean): Atlas {
  const columns = 8;
  const cells = ELEMENTS.length * 2 + ATLAS_COUNTS + 1;
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_CELL * columns;
  canvas.height = ATLAS_CELL * Math.ceil(cells / columns);
  const context = canvas.getContext("2d")!;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const { source } = Texture.from(canvas);

  let used = 0;
  const cell = (paint: () => void): Texture => {
    const x = (used % columns) * ATLAS_CELL;
    const y = Math.floor(used++ / columns) * ATLAS_CELL;
    context.save();
    context.translate(x + ATLAS_CELL / 2, y + ATLAS_CELL / 2);
    paint();
    context.restore();
    return new Texture({ source, frame: new Rectangle(x, y, ATLAS_CELL, ATLAS_CELL) });
  };
  const disc = (color: string, radius: number): void => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fill();
  };
  const text = (value: string, size: number, y: number): void => {
    context.font = `700 ${ATLAS_CELL * size}px system-ui, sans-serif`;
    context.fillStyle = COLORS.symbol;
    context.fillText(value, 0, ATLAS_CELL * y);
  };
  const edge = ATLAS_CELL / 2 - 1;

  const bodies = ELEMENTS.map(({ symbol, color }) =>
    cell(() => {
      disc(color, edge);
      text(symbol, 0.46, 0.03);
    }),
  );
  const symbols = ELEMENTS.map(({ symbol }) => cell(() => text(symbol, 0.46, 0.03)));
  const { symbol, color } = ELEMENTS[KIND_URANIUM]!;
  const uranium = Array.from({ length: ATLAS_COUNTS + 1 }, (_, count) =>
    cell(() => {
      if (!grains) disc(color, edge);
      text(symbol, 0.28, -0.24);
      text(String(count), 0.5, 0.13);
    }),
  );

  source.autoGenerateMipmaps = true;
  source.update();
  return { bodies, symbols, uranium };
}
