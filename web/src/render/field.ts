import { Container, Graphics, Sprite, Texture, Ticker, WebGLRenderer } from "pixi.js";
import type { Simulation } from "../bridge.ts";
import {
  AIM_ALPHA,
  AIM_WIDTH,
  COLORS,
  DANGER_PULSES_PER_SECOND,
  FIELD_MARGIN,
  FOOTER_HEIGHT,
  HELD_POP_MS,
  HUD_HEIGHT,
  LIMIT_WIDTH,
  MAX_DENSITY,
  WAITING_ALPHA,
} from "../config.ts";
import { Effects } from "./effects.ts";
import { GrainLayer } from "./grains.ts";

/** Desenha o estado da simulação. Só trabalha quando `draw` é chamado. */
export class Field {
  readonly effects = new Effects();
  readonly #sim: Simulation;
  readonly #renderer: WebGLRenderer;
  readonly #grains: GrainLayer;
  readonly #stage = new Container();
  /** Coordenadas do jogo: origem no núcleo, 1 = raio do limite. */
  readonly #world = new Container();
  /** Em pixels, fora de `#world`: o PixiJS escolhe os segmentos do círculo antes da escala. */
  readonly #limit = new Graphics();
  readonly #aim = new Sprite(Texture.WHITE);
  /** Centro do campo na tela, sem o tremor. */
  #centerX = 0;
  #centerY = 0;
  #wasReady = true;
  #heldSince = -Infinity;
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
    this.#grains = new GrainLayer(sim);
    this.#aim.anchor.set(0, 0.5);
    this.#aim.tint = COLORS.aim;
    this.#aim.alpha = AIM_ALPHA;
    this.#world.addChild(this.#aim, this.effects.flash);
    this.#stage.addChild(this.#limit, this.#grains.sprite, this.#world);
    this.resize();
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
    this.#limit
      .clear()
      .circle(0, 0, this.#sim.limitRadius * scale)
      .stroke({ width: LIMIT_WIDTH, color: 0xffffff });
    this.#aim.height = AIM_WIDTH / scale;
    this.#grains.resize(width, height, this.#centerX, this.#centerY, scale, ratio);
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

  /** Devolve se ainda há efeito em andamento. */
  draw(now: number, angle: number, aiming: boolean): boolean {
    const animating = this.effects.draw(now);
    const scale = this.#world.scale.x;
    const shakeX = this.effects.shakeX * scale;
    const shakeY = this.effects.shakeY * scale;
    this.#world.position.set(this.#centerX + shakeX, this.#centerY + shakeY);
    this.#limit.position.copyFrom(this.#world.position);
    this.#grains.sprite.position.set(shakeX, shakeY);
    this.#drawLimit(now);
    this.#drawAim(angle, aiming);
    const popping = this.#drawPieces(now, angle);
    Ticker.system.update(now);
    this.#renderer.render(this.#stage);
    return animating || popping;
  }

  /** Devolve se a peça da vez ainda está surgindo. */
  #drawPieces(now: number, angle: number): boolean {
    const { core, launchRadius } = this.#sim;
    const ready = core.is_ready();
    if (ready && !this.#wasReady) this.#heldSince = now;
    this.#wasReady = ready;
    const pop = Math.min((now - this.#heldSince) / HELD_POP_MS, 1);
    // Passa do tamanho e volta.
    const size = this.#calmMotion.matches ? 1 : 0.6 + 0.4 * pop + 0.35 * Math.sin(pop * Math.PI);
    const x = Math.cos(angle) * launchRadius;
    const y = Math.sin(angle) * launchRadius;
    this.#grains.draw(x, y, size, ready ? 1 : WAITING_ALPHA);
    return pop < 1;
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
    this.#aim.visible = aiming && !core.is_over();
    if (!this.#aim.visible) return;
    const landing = core.preview(angle);
    this.#aim.position.set(Math.cos(angle) * landing, Math.sin(angle) * landing);
    this.#aim.rotation = angle;
    this.#aim.width = Math.max(launchRadius - landing, 0.001);
  }
}
