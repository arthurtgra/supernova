import { describe, expect, it } from "vitest";
import { FramePacer } from "./pacer.ts";

/** Intervalos entre quadros desenhados, já com o ritmo aprendido. */
function drawnGaps(hertz: number): number[] {
  const pacer = new FramePacer();
  const drawn: number[] = [];
  for (let i = 1; i <= 200; i++) {
    const now = (i * 1000) / hertz;
    if (pacer.shouldDraw(now) && i > 50) drawn.push(now);
  }
  return drawn.slice(1).map((time, i) => time - drawn[i]!);
}

describe("ritmo dos quadros", () => {
  it.each([
    [60, 60],
    [90, 90],
    [120, 60],
    [144, 72],
  ])("tela de %i Hz desenha %i por segundo, sem alternar", (hertz, expected) => {
    for (const gap of drawnGaps(hertz)) expect(gap).toBeCloseTo(1000 / expected, 6);
  });

  it("desenha na hora ao acordar", () => {
    const pacer = new FramePacer();
    for (let i = 1; i <= 41; i++) pacer.shouldDraw((i * 1000) / 120);
    pacer.pause();
    expect(pacer.shouldDraw(5000)).toBe(true);
  });
});
