// Único arquivo que conversa com o WASM.
import init, { Bridge, type InitInput } from "./wasm/supernova_wasm.js";
import wasmUrl from "./wasm/supernova_wasm_bg.wasm?url";

/** `id, tipo, x, y, raio, contador, crescimento` */
export const BODY_FIELDS = 7;
/** Formato de cada evento em `crates/core/src/events.rs`. */
export const EVENT_FIELDS = 10;
export const EVENT_FUSION = 1;
export const EVENT_GAME_OVER = 2;
export const EVENT_SUPERNOVA = 3;
export const EVENT_DECAY = 4;

/** Valores de `Kind` no Rust que a apresentação trata de forma especial. */
export const KIND_SILICON = 4;
export const KIND_IRON = 5;
export const KIND_URANIUM = 7;

export type Core = Omit<Bridge, "bodies_ptr" | "bodies_len" | "events_ptr" | "events_len" | "grains_ptr" | "grains_len">;

export class Simulation {
  readonly core: Core;
  readonly limitRadius = Bridge.limit_radius();
  readonly launchRadius = Bridge.launch_radius();
  readonly maxBodies = Bridge.max_bodies();
  readonly #bridge: Bridge;
  readonly #memory: WebAssembly.Memory;
  #floats: Float32Array;

  constructor(memory: WebAssembly.Memory, seed: number) {
    this.#memory = memory;
    this.#floats = new Float32Array(memory.buffer);
    this.#bridge = new Bridge(seed);
    this.core = this.#bridge;
  }

  /**
   * A memória do WASM inteira, como `f32`. Os dados ficam em `[bodiesStart, bodiesEnd)` e
   * `[eventsStart, eventsEnd)`. Reler a cada quadro: se a memória crescer, a visão antiga morre.
   */
  get floats(): Float32Array {
    if (this.#floats.buffer !== this.#memory.buffer) {
      this.#floats = new Float32Array(this.#memory.buffer);
    }
    return this.#floats;
  }

  get bodiesStart(): number {
    return this.#bridge.bodies_ptr() / 4;
  }
  get bodiesEnd(): number {
    return this.bodiesStart + this.#bridge.bodies_len();
  }
  get eventsStart(): number {
    return this.#bridge.events_ptr() / 4;
  }
  get eventsEnd(): number {
    return this.eventsStart + this.#bridge.events_len();
  }
  /** Copia o quadro de grãos para `target`, do mesmo tamanho. */
  copyGrains(target: Uint8Array): void {
    const start = this.#bridge.grains_ptr();
    target.set(new Uint8Array(this.#memory.buffer, start, this.#bridge.grains_len()));
  }
  get memoryBytes(): number {
    return this.#memory.buffer.byteLength;
  }
}

export async function loadSimulation(
  seed: number,
  source: InitInput | Promise<InitInput> = wasmUrl,
): Promise<Simulation> {
  const { memory } = await init({ module_or_path: source });
  return new Simulation(memory, seed);
}
