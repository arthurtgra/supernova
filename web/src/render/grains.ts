import { BufferImageSource, Sprite, Texture } from "pixi.js";
import type { Simulation } from "../bridge.ts";
import { EFFECTS, ELEMENTS, GRAINS } from "../config.ts";

/** Quadro de grãos calculado em Rust, ampliado sem suavizar. */
export class GrainLayer {
  /** Em pixels da tela, fora da escala do jogo. */
  readonly sprite = new Sprite();
  readonly #sim: Simulation;
  #source: BufferImageSource | null = null;
  #pixels = new Uint8Array(0);

  constructor(sim: Simulation) {
    this.#sim = sim;
    const colors = Uint32Array.from(ELEMENTS, ({ color }) => parseInt(color.slice(1), 16));
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    sim.core.grains_enable(colors, EFFECTS.supernova.implosion, calm);
  }

  /** `scale` em pixels de CSS por raio do limite; `x, y` é o centro da estrela. */
  resize(width: number, height: number, x: number, y: number, scale: number, ratio: number): void {
    const fitting = Math.max((scale * ratio) / GRAINS.density, 1);
    const smallest = (Math.max(width, height) * ratio) / GRAINS.maxSide;
    const cell = Math.max(Math.round(fitting), Math.ceil(smallest)) / ratio;
    const columns = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    this.#sim.core.grains_resize(columns, rows, x / cell, y / cell, scale / cell);

    if (this.#source) this.sprite.texture.destroy(true);
    this.#pixels = new Uint8Array(columns * rows * 4);
    this.#source = new BufferImageSource({
      resource: this.#pixels,
      width: columns,
      height: rows,
      format: "rgba8unorm",
      alphaMode: "premultiplied-alpha",
      scaleMode: "nearest",
    });
    this.sprite.texture = new Texture({ source: this.#source });
    this.sprite.scale.set(cell);
  }

  draw(x: number, y: number, size: number, alpha: number): void {
    this.#sim.core.grains_paint(x, y, size, alpha);
    this.#sim.copyGrains(this.#pixels);
    this.#source?.update();
  }
}
