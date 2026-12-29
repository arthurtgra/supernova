import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { BODY_FIELDS, EVENT_FIELDS, EVENT_GAME_OVER, loadSimulation, type Simulation } from "./bridge.ts";

const STEP_MS = 1000 / 120;
const wasm = readFileSync("web/src/wasm/supernova_wasm_bg.wasm");
let sim: Simulation;

beforeEach(async () => {
  sim = await loadSimulation(1, wasm);
});

describe("ponte com o WASM", () => {
  it("lê as partículas direto da memória", () => {
    sim.core.launch(0);
    expect(sim.core.advance(1.5 * STEP_MS)).toBe(true);
    const body = sim.floats.subarray(sim.bodiesStart, sim.bodiesEnd);
    expect(body.length).toBe(BODY_FIELDS);
    expect(body[0]).toBe(1);
    expect(body[2]).toBeLessThan(sim.launchRadius);
    expect(body[2]).toBeGreaterThan(sim.limitRadius);
    expect(body[3]).toBe(0);
  });

  it("recria a visão quando a memória cresce", async () => {
    const memory = new WebAssembly.Memory({ initial: 1 });
    const { Simulation } = await import("./bridge.ts");
    const other = new Simulation(memory, 1);
    const before = other.floats;
    expect(other.floats).toBe(before);
    memory.grow(1);
    expect(before.length).toBe(0);
    expect(other.floats.length).toBe((2 * 65536) / 4);
  });

  it("adormece quando tudo repousa", () => {
    sim.core.launch(1);
    let frames = 0;
    while (sim.core.advance(1000 / 60)) frames++;
    expect(frames).toBeLessThan(60 * 3);
    const steps = sim.core.steps();
    expect(sim.core.advance(1000 / 60)).toBe(false);
    expect(sim.core.steps()).toBe(steps);
  });

  it("não aloca memória nova durante a simulação", () => {
    const bytes = sim.memoryBytes;
    sim.core.stress(sim.maxBodies);
    for (let i = 0; i < 1200; i++) sim.core.advance(1000 / 60);
    expect(sim.memoryBytes).toBe(bytes);
  });

  it("termina a partida gravada igual ao Rust nativo", () => {
    const [header, ...inputs] = readFileSync("fixtures/replay.txt", "utf8")
      .trim()
      .split("\n")
      .map((line) => line.split(" ").map(Number));
    const [seed, steps, hash] = header!;
    sim.core.restart(seed!);
    let next = 0;
    while (!sim.core.is_over()) {
      const input = inputs[next];
      if (input && input[0] === sim.core.steps()) {
        if (input[1] === 9999) sim.core.supernova();
        else sim.core.launch(input[1]! / 1024);
        next++;
      }
      sim.core.advance(STEP_MS);
    }
    expect(sim.floats[sim.eventsEnd - EVENT_FIELDS]).toBe(EVENT_GAME_OVER);
    expect([sim.core.steps(), sim.core.state_hash()]).toEqual([steps, hash]);
  });
});
