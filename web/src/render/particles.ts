import { Particle, ParticleContainer, Texture } from "pixi.js";
import { MAX_PARTICLES } from "../config.ts";

const DOT_SIZE = 64;

/** Uma faísca. Distâncias em raios do limite, tempos em segundos. */
interface Spark {
  readonly view: Particle;
  /** Negativo enquanto espera para nascer. */
  age: number;
  life: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  /** Quanto estica na direção do movimento. */
  streak: number;
}

export interface Burst {
  readonly count: number;
  readonly speed: number;
  readonly life: number;
  readonly size: number;
  readonly drag?: number;
  readonly streak?: number;
  /** Segundos até nascer. */
  readonly delay?: number;
  /** Raio do anel de onde as faíscas saem. */
  readonly from?: number;
}

/**
 * Faíscas luminosas em uma única chamada de desenho. O estoque é fixo: nada é alocado durante a
 * partida, e com ele cheio as mais antigas dão lugar às novas.
 */
export class ParticleLayer {
  readonly container: ParticleContainer;
  readonly #sparks: Spark[] = [];
  #cursor = 0;

  constructor() {
    this.container = new ParticleContainer({
      blendMode: "add",
      dynamicProperties: { position: true, rotation: true, vertex: true, color: true },
    });
    this.container.visible = false;
    const texture = createDot();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const view = new Particle({ texture, anchorX: 0.5, anchorY: 0.5, scaleX: 0, scaleY: 0 });
      this.container.addParticle(view);
      this.#sparks.push({ view, age: 0, life: 0, vx: 0, vy: 0, drag: 0, size: 0, streak: 0 });
    }
  }

  /** Uma faísca com velocidade definida. */
  emit(
    color: number, x: number, y: number, vx: number, vy: number,
    life: number, size: number, drag = 0, streak = 0, delay = 0,
  ): void {
    const spark = this.#sparks[this.#cursor]!;
    this.#cursor = (this.#cursor + 1) % MAX_PARTICLES;
    spark.age = -delay;
    spark.life = life;
    spark.vx = vx;
    spark.vy = vy;
    spark.drag = drag;
    spark.size = size;
    spark.streak = streak;
    spark.view.x = x;
    spark.view.y = y;
    spark.view.tint = color;
    spark.view.scaleX = 0;
    spark.view.scaleY = 0;
    this.container.visible = true;
  }

  /** Faíscas em todas as direções, com variação para não parecer um padrão. */
  burst(color: number, x: number, y: number, style: Burst): void {
    const { count, speed, life, size, drag = 4, streak = 0.06, delay = 0, from = 0 } = style;
    const turn = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + Math.random() * 0.8) / count) * Math.PI * 2;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const pace = speed * (0.35 + Math.random() * 0.65);
      const vary = 0.6 + Math.random() * 0.6;
      this.emit(
        color, x + ux * from, y + uy * from, ux * pace, uy * pace,
        life * vary, size * vary, drag, streak, delay,
      );
    }
  }

  clear(): void {
    for (const spark of this.#sparks) {
      spark.life = 0;
      spark.view.scaleX = spark.view.scaleY = 0;
    }
    this.container.visible = false;
  }

  /** Devolve se ainda há faísca viva. */
  draw(seconds: number): boolean {
    if (!this.container.visible) return false;
    let alive = false;
    for (const spark of this.#sparks) {
      if (spark.life === 0) continue;
      const { view } = spark;
      spark.age += seconds;
      if (spark.age >= spark.life) {
        spark.life = 0;
        view.scaleX = view.scaleY = 0;
        continue;
      }
      alive = true;
      if (spark.age < 0) continue;
      const keep = Math.exp(-spark.drag * seconds);
      spark.vx *= keep;
      spark.vy *= keep;
      view.x += spark.vx * seconds;
      view.y += spark.vy * seconds;
      const left = 1 - spark.age / spark.life;
      const width = (spark.size * (0.3 + 0.7 * left)) / DOT_SIZE;
      view.scaleY = width;
      view.scaleX = width + (Math.hypot(spark.vx, spark.vy) * spark.streak) / DOT_SIZE;
      view.rotation = Math.atan2(spark.vy, spark.vx);
      view.alpha = Math.min(left * 1.6, 1);
    }
    this.container.visible = alive;
    return alive;
  }
}

/** Ponto de luz: miolo cheio e borda que se apaga. O brilho já vem pronto na textura. */
export function createDot(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = DOT_SIZE;
  const context = canvas.getContext("2d")!;
  const half = DOT_SIZE / 2;
  const light = context.createRadialGradient(half, half, 0, half, half, half);
  light.addColorStop(0, "#ffffffff");
  light.addColorStop(0.25, "#ffffffe0");
  light.addColorStop(0.5, "#ffffff50");
  light.addColorStop(1, "#ffffff00");
  context.fillStyle = light;
  context.fillRect(0, 0, DOT_SIZE, DOT_SIZE);
  return Texture.from(canvas);
}
