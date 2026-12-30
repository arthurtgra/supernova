// Recompensas por cima do campo: pontos que sobem, elogios, cadeia e recorde.
import { ELEMENTS, FLOAT_MIN_POINTS, FLOAT_MS, PRAISE_MS } from "../config.ts";
import { STRINGS } from "../strings.ts";

const MAX_FLOATS = 10;
const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");
const praise = document.getElementById("praise")!;
const chain = document.getElementById("chain")!;

const floats = Array.from({ length: MAX_FLOATS }, () => {
  const node = document.createElement("span");
  node.className = "float";
  document.body.append(node);
  return node;
});
let nextFloat = 0;

const steps = ELEMENTS.slice(0, STRINGS.elements.length).map(({ symbol, color }) => {
  const node = document.createElement("span");
  node.textContent = symbol;
  node.style.setProperty("--color", color);
  return node;
});
const star = document.createElement("span");
star.textContent = "★";
star.className = "star";
chain.append(...steps, star);

let best = 0;
/** Quanto falta para o elogio em exibição poder ser trocado por um menor. */
let praiseRank = 0;
let praiseEnd = 0;

export function resetRewards(): void {
  best = 0;
  praiseEnd = 0;
  for (const [i, node] of steps.entries()) node.classList.toggle("reached", i === 0);
  star.classList.remove("reached");
}

/** Pontos que sobem de onde a fusão aconteceu. */
export function floatPoints(x: number, y: number, points: number, multiplier: number, color: string): void {
  if (points < FLOAT_MIN_POINTS) return;
  const node = floats[nextFloat]!;
  nextFloat = (nextFloat + 1) % MAX_FLOATS;
  node.textContent = `+${STRINGS.points(points)}`;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.color = color;
  node.style.fontSize = `${Math.min(15 + Math.log2(points) * 1.6 + multiplier, 34)}px`;
  const rise = calmMotion.matches ? 0 : -56;
  node.getAnimations().forEach((animation) => animation.cancel());
  node.animate(
    [
      { opacity: 0, transform: "translate(-50%, -50%) scale(0.5)" },
      { opacity: 1, transform: `translate(-50%, calc(-50% + ${rise * 0.35}px)) scale(1.15)`, offset: 0.2 },
      { opacity: 1, transform: `translate(-50%, calc(-50% + ${rise * 0.7}px)) scale(1)`, offset: 0.65 },
      { opacity: 0, transform: `translate(-50%, calc(-50% + ${rise}px)) scale(0.95)` },
    ],
    { duration: FLOAT_MS, easing: "ease-out" },
  );
}

/** Mensagem grande e curta. Uma mais importante não é coberta por outra menor. */
export function showPraise(text: string, color: string, rank: number, now: number): void {
  if (now < praiseEnd && rank < praiseRank) return;
  praiseRank = rank;
  praiseEnd = now + PRAISE_MS * 0.7;
  praise.textContent = text;
  praise.style.color = color;
  praise.getAnimations().forEach((animation) => animation.cancel());
  const from = calmMotion.matches ? 1 : 0.4;
  const peak = calmMotion.matches ? 1 : 1.15;
  praise.animate(
    [
      { opacity: 0, scale: from },
      { opacity: 1, scale: peak, offset: 0.14 },
      { opacity: 1, scale: 1, offset: 0.25 },
      { opacity: 1, scale: 1, offset: 0.75 },
      { opacity: 0, scale: 1 },
    ],
    { duration: PRAISE_MS },
  );
}

/** Acende o elemento na cadeia. Devolve `true` se é o maior da partida até agora. */
export function reach(kind: number): boolean {
  if (kind <= best || kind >= steps.length) return false;
  best = kind;
  for (const [i, node] of steps.entries()) node.classList.toggle("reached", i <= kind);
  if (!calmMotion.matches) steps[kind]!.animate([{ scale: 2 }, { scale: 1 }], 450);
  return true;
}

export function reachSupernova(): void {
  star.classList.add("reached");
  if (!calmMotion.matches) star.animate([{ scale: 2.6 }, { scale: 1 }], 900);
}

export const bestElement = (): number => best;
