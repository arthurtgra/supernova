import { Container, Graphics, Rectangle, Sprite, Texture, Ticker, WebGLRenderer } from "pixi.js";
import { BODY_FIELDS, type Simulation } from "../bridge.ts";
import { FusionLayer } from "./fusion.ts";
import {
  AIM_ALPHA,
  AIM_WIDTH,
  ATLAS_CELL,
  COLORS,
  DANGER_PULSES_PER_SECOND,
  ELEMENTS,
  FIELD_MARGIN,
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
  readonly #fusions: FusionLayer;
  readonly #stage = new Container();
  /** Coordenadas do jogo: origem no núcleo, 1 = raio do limite. */
  readonly #world = new Container();
  /** Em pixels, fora de `#world`: o PixiJS escolhe os segmentos do círculo antes da escala. */
  readonly #limit = new Graphics();
  readonly #aim = new Sprite(Texture.WHITE);
  readonly #held: Sprite;
  readonly #bodies: Sprite[] = [];
  readonly #calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

  static async create(sim: Simulation, canvas: HTMLCanvasElement): Promise<Field> {
    // O PixiJS mantém um requestAnimationFrame próprio e eterno; quem manda aqui é o nosso laço.
    Ticker.system.autoStart = false;
    Ticker.system.stop();
    const renderer = new WebGLRenderer();
    await renderer.init({ canvas, antialias: true, background: COLORS.background });
    return new Field(sim, renderer);
  }

  private constructor(sim: Simulation, renderer: WebGLRenderer) {
    this.#sim = sim;
    this.#renderer = renderer;
    const atlas = createAtlas();
    this.#textures = atlas.bodies;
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
    this.#world.addChild(this.#fusions.container, this.#held);
    this.#stage.addChild(this.#limit, this.#world);
    this.resize();
  }

  #createBody(): Sprite {
    const sprite = new Sprite(this.#textures[0]!);
    sprite.anchor.set(0.5);
    return sprite;
  }

  resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    this.#renderer.resize(width, height, Math.min(devicePixelRatio, MAX_DENSITY));
    const reach = this.#sim.launchRadius + FIELD_MARGIN;
    const scale = Math.min(width, height - HUD_HEIGHT) / 2 / reach;
    this.#world.scale.set(scale);
    this.#world.position.set(width / 2, HUD_HEIGHT + (height - HUD_HEIGHT) / 2);
    this.#limit.position.copyFrom(this.#world.position);
    this.#limit
      .clear()
      .circle(0, 0, this.#sim.limitRadius * scale)
      .stroke({ width: LIMIT_WIDTH, color: 0xffffff });
    this.#aim.height = AIM_WIDTH / scale;
  }

  /** Ângulo do ponto da tela visto do núcleo; `null` em cima dele. */
  angleAt(clientX: number, clientY: number): number | null {
    const dx = clientX - this.#world.x;
    const dy = clientY - this.#world.y;
    return Math.hypot(dx, dy) < 12 ? null : Math.atan2(dy, dx);
  }

  /** Registra a fusão descrita pelo evento em `floats[at...]`. */
  addFusion(floats: Float32Array, at: number): void {
    this.#fusions.add(floats, at);
  }

  draw(now: number, angle: number, aiming: boolean): void {
    this.#drawBodies();
    this.#drawLimit(now);
    this.#drawAim(angle, aiming);
    Ticker.system.update(now);
    this.#renderer.render(this.#stage);
  }

  #drawBodies(): void {
    const { floats, bodiesStart, bodiesEnd } = this.#sim;
    let used = 0;
    this.#fusions.begin();
    for (let at = bodiesStart; at < bodiesEnd; at += BODY_FIELDS) {
      if (floats[at + 6]! < 1 && this.#fusions.draw(floats, at)) continue;
      const sprite = this.#bodies[used++]!;
      this.#place(sprite, floats[at + 1]!, floats[at + 2]!, floats[at + 3]!, floats[at + 4]!);
      sprite.visible = true;
    }
    this.#fusions.end();
    for (; used < this.#bodies.length; used++) this.#bodies[used]!.visible = false;
  }

  #place(sprite: Sprite, kind: number, x: number, y: number, radius: number): void {
    sprite.texture = this.#textures[kind]!;
    sprite.position.set(x, y);
    sprite.scale.set((radius * 2) / ATLAS_CELL);
  }

  #drawLimit(now: number): void {
    if (this.#sim.core.danger() === 0) {
      this.#limit.tint = COLORS.limit;
      this.#limit.alpha = 1;
      return;
    }
    const wave = Math.cos((now / 1000) * DANGER_PULSES_PER_SECOND * Math.PI * 2);
    this.#limit.tint = COLORS.danger;
    this.#limit.alpha = this.#calmMotion.matches ? 1 : 0.65 + 0.35 * wave;
  }

  #drawAim(angle: number, aiming: boolean): void {
    const { core, launchRadius } = this.#sim;
    const playing = !core.is_over();
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    this.#held.visible = playing;
    this.#held.alpha = core.is_ready() ? 1 : WAITING_ALPHA;
    this.#place(this.#held, core.current(), ux * launchRadius, uy * launchRadius, core.current_radius());

    this.#aim.visible = playing && aiming;
    if (!this.#aim.visible) return;
    const landing = core.preview(angle);
    this.#aim.position.set(ux * landing, uy * landing);
    this.#aim.rotation = angle;
    this.#aim.width = Math.max(launchRadius - landing, 0.001);
  }
}

/** Em uma textura só: círculos com símbolo na linha de cima, só os símbolos na de baixo. */
function createAtlas(): { bodies: Texture[]; symbols: Texture[] } {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_CELL * ELEMENTS.length;
  canvas.height = ATLAS_CELL * 2;
  const context = canvas.getContext("2d")!;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${ATLAS_CELL * 0.46}px system-ui, sans-serif`;
  ELEMENTS.forEach(({ symbol, color }, index) => {
    const x = (index + 0.5) * ATLAS_CELL;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, ATLAS_CELL / 2, ATLAS_CELL / 2 - 1, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = COLORS.symbol;
    context.fillText(symbol, x, ATLAS_CELL * 0.53);
    context.fillText(symbol, x, ATLAS_CELL * 1.53);
  });
  const { source } = Texture.from(canvas);
  source.autoGenerateMipmaps = true;
  source.updateMipmaps();
  const row = (y: number): Texture[] =>
    ELEMENTS.map((_, index) => {
      const frame = new Rectangle(index * ATLAS_CELL, y, ATLAS_CELL, ATLAS_CELL);
      return new Texture({ source, frame });
    });
  return { bodies: row(0), symbols: row(ATLAS_CELL) };
}
