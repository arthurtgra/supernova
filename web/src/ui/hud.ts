import type { Core } from "../bridge.ts";
import { ELEMENTS } from "../config.ts";
import { STRINGS } from "../strings.ts";

const element = (id: string): HTMLElement => document.getElementById(id)!;

const ui = {
  status: element("status"),
  era: element("era"),
  score: element("score"),
  combo: element("combo"),
  supernova: element("supernova"),
  iron: element("iron"),
  next: element("next"),
  nextLabel: element("next-label"),
  nextPiece: element("next-piece"),
  message: element("message"),
  messageTitle: element("message-title"),
  messageText: element("message-text"),
  messageButton: element("message-button"),
};

const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");
const COMBO_POP = [{ scale: 1.9 }, { scale: 0.9, offset: 0.6 }, { scale: 1 }];

const shown = { era: -1, score: -1, combo: -1, supernova: -1, iron: "", next: -1 };

/** Só toca no DOM quando um valor muda. */
export function updateHud(core: Core): void {
  const next = core.next();
  if (next !== shown.next) {
    shown.next = next;
    const { symbol, color } = ELEMENTS[next]!;
    ui.next.hidden = false;
    ui.nextLabel.textContent = STRINGS.next;
    ui.nextPiece.textContent = symbol;
    ui.nextPiece.style.background = color;
  }
  const era = core.era();
  if (era !== shown.era) {
    shown.era = era;
    ui.status.hidden = false;
    ui.era.textContent = STRINGS.era(era);
  }
  const score = core.score();
  if (score !== shown.score) {
    shown.score = score;
    ui.score.textContent = STRINGS.points(score);
  }
  const combo = core.combo();
  if (combo !== shown.combo) {
    shown.combo = combo;
    ui.combo.textContent = combo > 1 ? `x${combo}` : "";
    if (combo > 1 && !calmMotion.matches) ui.combo.animate(COMBO_POP, 260);
  }
  const value = core.supernova_value();
  if (value !== shown.supernova) {
    shown.supernova = value;
    ui.supernova.hidden = value === 0;
    ui.supernova.textContent = `${STRINGS.supernova} +${STRINGS.points(value)}`;
  }
  // No lugar do botão, enquanto ele não aparece.
  const count = core.iron();
  const needed = core.iron_needed();
  const iron = count > 0 && count < needed ? STRINGS.iron(count, needed) : "";
  if (iron !== shown.iron) {
    shown.iron = iron;
    ui.iron.hidden = iron === "";
    ui.iron.textContent = iron;
  }
}

export function onSupernova(action: () => void): void {
  ui.supernova.addEventListener("click", action);
}

export function hideMessage(): void {
  ui.message.hidden = true;
}

function showMessage(title: string, text: string, button: string, action: () => void): void {
  ui.messageTitle.textContent = title;
  ui.messageText.textContent = text;
  ui.messageButton.textContent = button;
  ui.messageButton.hidden = false;
  ui.messageButton.onclick = action;
  ui.message.hidden = false;
}

export function showGameOver(core: Core, restart: () => void): void {
  const summary = `${STRINGS.score}: ${STRINGS.points(core.score())} · ${STRINGS.era(core.era())}`;
  showMessage(STRINGS.gameOver, summary, STRINGS.playAgain, restart);
}

export function showLoadError(): void {
  showMessage(STRINGS.loadError, STRINGS.loadErrorHint, STRINGS.retry, () => location.reload());
}
