import { CARD_MS } from "../config.ts";
import { firstTime } from "../save.ts";
import { STRINGS } from "../strings.ts";

const CARDS = {
  start: STRINGS.cardStart,
  combo: STRINGS.cardCombo,
  last: STRINGS.cardLast,
} as const;

const card = document.getElementById("card")!;
let timer = 0;

export function hideCard(): void {
  clearTimeout(timer);
  card.hidden = true;
}

/** Explica uma regra, só na primeira vez. */
export function showCard(name: keyof typeof CARDS): void {
  if (!firstTime(name)) return;
  card.textContent = CARDS[name];
  card.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(hideCard, CARD_MS);
}
