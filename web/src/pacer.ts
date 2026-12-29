import { TARGET_FRAME_MS } from "./config.ts";

const SAMPLES = 15;

/**
 * Limita os quadros sem perder o ritmo da tela: desenha a cada N atualizações, com N fixo. Um
 * limite exato de 60 em telas de 90 ou 144 Hz alternaria quadros curtos e longos, e isso se vê
 * como engasgo. Por isso 90 Hz fica em 90, 120 em 60 e 144 em 72.
 */
export class FramePacer {
  readonly #gaps = new Float64Array(SAMPLES);
  readonly #sorted = new Float64Array(SAMPLES);
  #count = 0;
  #last = 0;
  #skipped = 0;
  #every = 1;
  #refreshMs = TARGET_FRAME_MS;

  /** Duração esperada de um quadro desenhado. */
  get frameMs(): number {
    return this.#refreshMs * this.#every;
  }

  /** Chamar em toda atualização da tela. */
  shouldDraw(now: number): boolean {
    if (this.#last > 0) this.#measure(now - this.#last);
    this.#last = now;
    if (++this.#skipped < this.#every) return false;
    this.#skipped = 0;
    return true;
  }

  /** O laço vai parar: o próximo quadro sai na hora e o intervalo parado não conta. */
  pause(): void {
    this.#last = 0;
    this.#skipped = this.#every;
  }

  #measure(gap: number): void {
    this.#gaps[this.#count++ % SAMPLES] = gap;
    if (this.#count < SAMPLES) return;
    this.#sorted.set(this.#gaps);
    this.#sorted.sort();
    this.#refreshMs = this.#sorted[SAMPLES >> 1]!;
    this.#every = Math.max(1, Math.floor(TARGET_FRAME_MS / this.#refreshMs + 0.1));
  }
}
