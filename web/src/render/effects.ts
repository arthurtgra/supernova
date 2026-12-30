import { Container, Sprite } from "pixi.js";
import { BODY_FIELDS } from "../bridge.ts";
import { COLORS, DECAY_WAVE, EFFECTS, ELEMENTS, SUPERNOVA_WAVES } from "../config.ts";
import { createDot, ParticleLayer } from "./particles.ts";
import { WaveLayer } from "./waves.ts";

const TINTS = ELEMENTS.map(({ color }) => parseInt(color.slice(1), 16));

/** Transforma o que acontece na partida em faíscas, ondas, clarão e tremor. */
export class Effects {
  readonly container = new Container();
  /** Deslocamento do campo, em raios do limite. */
  shakeX = 0;
  shakeY = 0;
  readonly #particles = new ParticleLayer();
  readonly #waves = new WaveLayer();
  readonly #flash = new Sprite(createDot());
  readonly #calm = matchMedia("(prefers-reduced-motion: reduce)");
  /** Partículas do quadro anterior: dizem quem se moveu e quem sumiu. */
  readonly #previous: Float32Array;
  #previousLength = 0;
  #last = 0;
  #blast = -Infinity;
  /** Última fusão grande: começo, força e lugar. */
  #heavyStart = -Infinity;
  #heavyLevel = 0;
  #heavyX = 0;
  #heavyY = 0;

  /** Com peças de grãos, a própria matéria voa: faíscas e anéis coloridos sobram. */
  readonly #grains: boolean;

  constructor(maxBodies: number, grains: boolean) {
    this.#grains = grains;
    this.#previous = new Float32Array(maxBodies * BODY_FIELDS);
    this.#flash.anchor.set(0.5);
    this.#flash.blendMode = "add";
    this.#flash.tint = COLORS.flash;
    this.#flash.visible = false;
    this.container.addChild(this.#flash, this.#particles.container, this.#waves.container);
  }

  #amount(count: number): number {
    return this.#calm.matches ? Math.ceil(count * EFFECTS.calmShare) : count;
  }

  /** `floats[at...]` é o evento de fusão. */
  fusion(floats: Float32Array, at: number, now: number): void {
    const kind = floats[at + 2]! + 1;
    const x = (floats[at + 4]! + floats[at + 6]!) / 2;
    const y = (floats[at + 5]! + floats[at + 7]!) / 2;
    this.#hit(kind, x, y, now);
    if (this.#grains) return;
    const multiplier = floats[at + 9]!;
    const radius = floats[at + 3]!;
    const color = TINTS[kind]!;
    const { sparks, perKind, perCombo, maxSparks, delay } = EFFECTS.fusion;
    const count = Math.min(sparks + kind * perKind + (multiplier - 1) * perCombo, maxSparks);
    const speed = 1.4 + kind * 0.18;
    this.#particles.burst(color, x, y, {
      count: this.#amount(count), speed, life: 0.65, size: 0.075 + kind * 0.008, delay, from: radius,
    });
    // Miolo branco e rápido: dá o estalo.
    this.#particles.burst(0xffffff, x, y, {
      count: this.#amount(count >> 1), speed: speed * 1.7, life: 0.32, size: 0.045, delay, from: radius,
    });
    if (kind >= EFFECTS.fusion.waveFromKind || multiplier > 2) {
      this.#waves.add({ ms: 320, reach: radius * 3, color }, x, y, now + delay * 1000);
    }
  }

  #hit(kind: number, x: number, y: number, now: number): void {
    const level = kind - EFFECTS.heavy.fromKind + 1;
    if (level < 1) return;
    this.#heavyStart = now;
    this.#heavyLevel = level;
    this.#heavyX = x;
    this.#heavyY = y;
  }

  decay(x: number, y: number, now: number): void {
    if (this.#grains) return;
    this.#waves.add(DECAY_WAVE, x, y, now);
    this.#particles.burst(DECAY_WAVE.color, x, y, {
      count: this.#amount(26), speed: 1.5, life: 0.6, size: 0.05,
    });
  }

  /** Quem sumiu é sugado para o núcleo; depois vem a explosão. */
  supernova(floats: Float32Array, start: number, end: number, now: number): void {
    const { implosion, sucked, debris, colors } = EFFECTS.supernova;
    this.#blast = now + implosion * 1000;
    if (this.#grains) return;
    const vanished = (at: number) => this.#indexOf(floats, start, end, this.#previous[at]!) < 0;
    let radii = 0;
    for (let at = 0; at < this.#previousLength; at += BODY_FIELDS) {
      if (vanished(at)) radii += this.#previous[at + 4]!;
    }
    for (let at = 0; at < this.#previousLength; at += BODY_FIELDS) {
      if (!vanished(at)) continue;
      const color = TINTS[this.#previous[at + 1]!]!;
      const radius = this.#previous[at + 4]!;
      const count = this.#amount(Math.floor((sucked * radius) / radii));
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.sqrt(Math.random()) * radius;
        const x = this.#previous[at + 2]! + Math.cos(angle) * distance;
        const y = this.#previous[at + 3]! + Math.sin(angle) * distance;
        this.#particles.emit(color, x, y, -x / implosion, -y / implosion, implosion, 0.09, 0, 0.04);
      }
    }
    for (const color of colors) {
      this.#particles.burst(color, 0, 0, {
        count: this.#amount(debris), speed: 3.6, life: 1.1, size: 0.08, drag: 2.2, streak: 0.09,
        delay: implosion,
      });
    }
    for (const wave of SUPERNOVA_WAVES) this.#waves.add(wave, 0, 0, this.#blast + wave.delay);
  }

  gameOver(): void {
    if (this.#grains) return;
    for (let at = 0; at < this.#previousLength; at += BODY_FIELDS) {
      const color = TINTS[this.#previous[at + 1]!]!;
      this.#particles.burst(color, this.#previous[at + 2]!, this.#previous[at + 3]!, {
        count: this.#amount(6), speed: 0.8, life: 0.9, size: 0.06, from: this.#previous[at + 4]!,
      });
    }
  }

  clear(): void {
    this.#waves.clear();
    this.#particles.clear();
    this.#blast = this.#heavyStart = -Infinity;
    this.#previousLength = 0;
  }

  /** Devolve se ainda há efeito em andamento. */
  draw(now: number, floats: Float32Array, start: number, end: number): boolean {
    const seconds = this.#last === 0 ? 0 : Math.min(now - this.#last, 50) / 1000;
    if (seconds > 0 && !this.#grains && !this.#calm.matches) this.#trails(floats, start, end, seconds);
    this.#previous.set(floats.subarray(start, end));
    this.#previousLength = end - start;

    const waving = this.#waves.draw(now);
    const sparkling = this.#particles.draw(seconds);
    const blasting = this.#drawBlast(now);
    const animating = waving || sparkling || blasting;
    this.#last = now;
    return animating;
  }

  /** O laço vai dormir: o próximo quadro não conta o tempo parado. */
  pause(): void {
    this.#last = 0;
  }

  /** Rastro de quem está caindo depressa. */
  #trails(floats: Float32Array, start: number, end: number, seconds: number): void {
    const { minSpeed, spacing, life, size } = EFFECTS.trail;
    for (let at = start; at < end; at += BODY_FIELDS) {
      const before = this.#indexOf(this.#previous, 0, this.#previousLength, floats[at]!);
      if (before < 0) continue;
      const x = floats[at + 2]!;
      const y = floats[at + 3]!;
      const dx = x - this.#previous[before + 2]!;
      const dy = y - this.#previous[before + 3]!;
      const moved = Math.hypot(dx, dy);
      if (moved < minSpeed * seconds) continue;
      const radius = floats[at + 4]!;
      const color = TINTS[floats[at + 1]!]!;
      // Pela distância, para o rastro ser igual em qualquer taxa de quadros.
      for (let left = moved / spacing; left > Math.random(); left--) {
        const side = (Math.random() * 2 - 1) * radius * 0.7;
        const back = Math.random();
        this.#particles.emit(
          color,
          x - dx * back - (dx / moved) * radius * 0.6 - (dy / moved) * side,
          y - dy * back - (dy / moved) * radius * 0.6 + (dx / moved) * side,
          (dx / seconds) * 0.15, (dy / seconds) * 0.15, life, radius * size,
        );
      }
    }
  }

  #indexOf(floats: Float32Array, start: number, end: number, id: number): number {
    for (let at = start; at < end; at += BODY_FIELDS) if (floats[at] === id) return at;
    return -1;
  }

  #drawBlast(now: number): boolean {
    const elapsed = now - this.#blast;
    const { flashMs, flashReach, flashAlpha, shakeMs, shake } = EFFECTS.supernova;
    this.shakeX = this.shakeY = 0;
    const flashing = elapsed >= 0 && elapsed < flashMs;
    this.#flash.visible = flashing;
    const pounding = elapsed < 0 || elapsed >= Math.max(flashMs, shakeMs) ? this.#drawHeavy(now) : false;
    if (flashing) {
      this.#flash.position.set(0);
      const left = 1 - elapsed / flashMs;
      this.#flash.alpha = left * left * (this.#calm.matches ? 0.3 : flashAlpha);
      const size = flashReach * (1 - left ** 4 * 0.6);
      this.#flash.width = this.#flash.height = size * 2;
    }
    if (elapsed >= 0 && elapsed < shakeMs && !this.#calm.matches) {
      const power = shake * (1 - elapsed / shakeMs) ** 2;
      this.shakeX = Math.sin(elapsed * 0.09) * power;
      this.shakeY = Math.cos(elapsed * 0.113) * power;
    }
    return pounding || elapsed < Math.max(flashMs, shakeMs);
  }

  /** Clarão no lugar da fusão e tremor, tanto maiores quanto a peça criada. */
  #drawHeavy(now: number): boolean {
    const { ms, shake, flashAlpha, flashReach } = EFFECTS.heavy;
    const left = 1 - (now - this.#heavyStart) / ms;
    if (left <= 0) return false;
    const level = this.#heavyLevel;
    const calm = this.#calm.matches;
    this.#flash.visible = true;
    this.#flash.position.set(this.#heavyX, this.#heavyY);
    this.#flash.alpha = left * left * flashAlpha * level * (calm ? 0.4 : 1);
    this.#flash.width = this.#flash.height = 2 * (0.2 + flashReach * level);
    if (!calm) {
      this.shakeX = Math.sin(now * 0.11) * shake * level * left;
      this.shakeY = Math.cos(now * 0.13) * shake * level * left;
    }
    return true;
  }
}
