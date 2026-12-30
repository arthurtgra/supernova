import { Sprite, Texture } from "pixi.js";
import { COLORS, EFFECTS } from "../config.ts";

/** Clarão e tremor das fusões grandes e da supernova. A matéria que voa são os próprios grãos. */
export class Effects {
  readonly flash = new Sprite(createGlow());
  /** Deslocamento do campo, em raios do limite. */
  shakeX = 0;
  shakeY = 0;
  readonly #calm = matchMedia("(prefers-reduced-motion: reduce)");
  #start = -Infinity;
  #ms = 1;
  #alpha = 0;
  #reach = 0;
  #shake = 0;

  constructor() {
    this.flash.anchor.set(0.5);
    this.flash.blendMode = "add";
    this.flash.tint = COLORS.flash;
    this.flash.visible = false;
  }

  /** Quanto maior a peça criada, mais forte. */
  fusion(kind: number, x: number, y: number, now: number): void {
    const { fromKind, ms, flashAlpha, flashReach, shake } = EFFECTS.heavy;
    const level = kind - fromKind + 1;
    // A supernova a caminho não é interrompida.
    if (level < 1 || now < this.#start) return;
    this.#hit(x, y, now, ms, flashAlpha * level, 0.2 + flashReach * level, shake * level);
  }

  supernova(x: number, y: number, now: number): void {
    const { implosion, ms, flashAlpha, flashReach, shake } = EFFECTS.supernova;
    this.#hit(x, y, now + implosion * 1000, ms, flashAlpha, flashReach, shake);
  }

  #hit(x: number, y: number, start: number, ms: number, alpha: number, reach: number, shake: number): void {
    this.flash.position.set(x, y);
    this.#start = start;
    this.#ms = ms;
    this.#alpha = Math.min(alpha, 1);
    this.#reach = reach;
    this.#shake = shake;
  }

  clear(): void {
    this.#start = -Infinity;
  }

  /** Devolve se ainda há efeito em andamento. */
  draw(now: number): boolean {
    const elapsed = now - this.#start;
    const left = 1 - elapsed / this.#ms;
    this.shakeX = this.shakeY = 0;
    this.flash.visible = elapsed >= 0 && left > 0;
    if (this.flash.visible) {
      const calm = this.#calm.matches;
      this.flash.alpha = left * left * this.#alpha * (calm ? 0.35 : 1);
      this.flash.width = this.flash.height = 2 * this.#reach * (1 - left ** 4 * 0.6);
      if (!calm) {
        const power = this.#shake * left * left;
        this.shakeX = Math.sin(elapsed * 0.09) * power;
        this.shakeY = Math.cos(elapsed * 0.113) * power;
      }
    }
    return left > 0;
  }
}

function createGlow(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const light = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  light.addColorStop(0, "#ffffffff");
  light.addColorStop(0.25, "#ffffffe0");
  light.addColorStop(0.5, "#ffffff50");
  light.addColorStop(1, "#ffffff00");
  context.fillStyle = light;
  context.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}
