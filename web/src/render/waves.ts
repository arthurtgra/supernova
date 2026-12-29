import { Container, Graphics } from "pixi.js";

export interface WaveStyle {
  readonly ms: number;
  readonly reach: number;
  readonly color: number;
}

interface Wave {
  readonly ring: Graphics;
  style: WaveStyle | null;
  start: number;
}

const MAX_WAVES = 10;
/** O anel é desenhado grande e reduzido, para o PixiJS usar segmentos suficientes. */
const DRAWN_RADIUS = 300;

/** Anéis que se expandem e somem. */
export class WaveLayer {
  readonly container = new Container();
  readonly #waves: Wave[] = [];

  constructor() {
    for (let i = 0; i < MAX_WAVES; i++) {
      const ring = new Graphics()
        .circle(0, 0, DRAWN_RADIUS)
        .stroke({ width: DRAWN_RADIUS * 0.05, color: 0xffffff });
      ring.visible = false;
      this.container.addChild(ring);
      this.#waves.push({ ring, style: null, start: 0 });
    }
  }

  /** `start` pode estar no futuro. */
  add(style: WaveStyle, x: number, y: number, start: number): void {
    const wave = this.#waves.find((candidate) => candidate.style === null);
    if (!wave) return;
    wave.style = style;
    wave.start = start;
    wave.ring.tint = style.color;
    wave.ring.position.set(x, y);
  }

  clear(): void {
    for (const wave of this.#waves) {
      wave.style = null;
      wave.ring.visible = false;
    }
  }

  /** Devolve se ainda há onda na tela. */
  draw(now: number): boolean {
    let animating = false;
    for (const wave of this.#waves) {
      if (!wave.style) continue;
      const progress = (now - wave.start) / wave.style.ms;
      if (progress >= 1) {
        wave.style = null;
        wave.ring.visible = false;
        continue;
      }
      animating = true;
      if (progress < 0) continue;
      const eased = 1 - (1 - progress) ** 3;
      wave.ring.visible = true;
      wave.ring.alpha = 1 - progress;
      wave.ring.scale.set((0.05 + eased * wave.style.reach) / DRAWN_RADIUS);
    }
    return animating;
  }
}
