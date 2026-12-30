import { BODY_FIELDS, type Simulation } from "../bridge.ts";

const SAMPLES = 300;
const REFRESH_MS = 250;

/** Painel de `?debug=1`. */
export class DebugPanel {
  readonly #sim: Simulation;
  readonly #text = document.createElement("pre");
  readonly #wasm = new Float32Array(SAMPLES);
  readonly #draw = new Float32Array(SAMPLES);
  readonly #interval = new Float32Array(SAMPLES);
  #count = 0;
  #drawCalls = 0;
  #frameCalls = 0;
  #refreshed = 0;
  #lastFrame = 0;

  constructor(sim: Simulation, canvas: HTMLCanvasElement, wake: () => void) {
    this.#sim = sim;
    const panel = document.createElement("div");
    panel.id = "debug";
    const stress = document.createElement("button");
    stress.textContent = "60 corpos";
    stress.onclick = () => {
      this.#count = 0;
      sim.core.stress(60);
      wake();
    };
    const supernova = document.createElement("button");
    supernova.textContent = "supernova";
    supernova.onclick = () => {
      sim.core.detonate();
      wake();
    };
    panel.append(this.#text, stress, supernova);
    document.body.append(panel);

    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext;
    for (const name of ["drawElements", "drawArrays"] as const) {
      const original = gl[name].bind(gl) as (...args: number[]) => void;
      gl[name] = (...args: number[]) => {
        this.#frameCalls++;
        original(...args);
      };
    }
  }

  frame(now: number, wasmMs: number, drawMs: number, sleeping: boolean): void {
    this.#drawCalls = this.#frameCalls;
    this.#frameCalls = 0;
    if (this.#lastFrame > 0) {
      const slot = this.#count++ % SAMPLES;
      this.#wasm[slot] = wasmMs;
      this.#draw[slot] = drawMs;
      this.#interval[slot] = now - this.#lastFrame;
    }
    this.#lastFrame = sleeping ? 0 : now;
    if (!sleeping && now - this.#refreshed < REFRESH_MS) return;
    this.#refreshed = now;
    const bodies = (this.#sim.bodiesEnd - this.#sim.bodiesStart) / BODY_FIELDS;
    this.#text.textContent = [
      `laço     ${sleeping ? "dormindo" : "ativo"}`,
      `FPS      ${this.#fps().toFixed(0)}`,
      `wasm p95 ${this.#quantile(this.#wasm, 0.95).toFixed(2)} ms`,
      `js p95   ${this.#quantile(this.#draw, 0.95).toFixed(2)} ms`,
      `memória  ${(this.#sim.memoryBytes / 1024).toFixed(0)} KiB`,
      `corpos   ${bodies}`,
      `grãos    ${this.#sim.core.grains_count()}`,
      `desenhos ${this.#drawCalls}`,
    ].join("\n");
  }

  #fps(): number {
    const used = Math.min(this.#count, SAMPLES);
    let total = 0;
    for (let i = 0; i < used; i++) total += this.#interval[i]!;
    return total > 0 ? (used * 1000) / total : 0;
  }

  #quantile(samples: Float32Array, q: number): number {
    const sorted = samples.slice(0, Math.min(this.#count, SAMPLES)).sort();
    return sorted[Math.floor((sorted.length - 1) * q)] ?? 0;
  }
}
