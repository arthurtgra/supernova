import { CARD_MS, ERA_TITLE_MS } from "../config.ts";
import { firstTime } from "../save.ts";
import { STRINGS } from "../strings.ts";

const CARDS = {
  start: STRINGS.cardStart,
  combo: STRINGS.cardCombo,
  xenon: STRINGS.cardXenon,
  gold: STRINGS.cardGold,
  uranium: STRINGS.cardUranium,
} as const;

const ERA_CARDS: Partial<Record<number, keyof typeof CARDS>> = { 2: "gold", 3: "uranium" };

const card = document.getElementById("card")!;
let timer = 0;

export function hideCard(): void {
  clearTimeout(timer);
  card.hidden = true;
}

function show(title: string, text: string, ms: number): void {
  const heading = document.createElement("strong");
  heading.textContent = title;
  card.replaceChildren(...(title ? [heading] : []), text);
  card.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(hideCard, ms);
}

/** Explica uma regra, só na primeira vez. */
export function showCard(name: keyof typeof CARDS): void {
  if (firstTime(name)) show("", CARDS[name], CARD_MS);
}

/** Anuncia a era e, na primeira vez, a regra dela. */
export function showEra(era: number): void {
  const names = STRINGS.eraNames;
  const title = `${STRINGS.era(era)}: ${names[Math.min(era, names.length) - 1]}`;
  const name = ERA_CARDS[era];
  const isNew = name !== undefined && firstTime(name);
  show(title, isNew ? CARDS[name] : "", isNew ? CARD_MS : ERA_TITLE_MS);
}
