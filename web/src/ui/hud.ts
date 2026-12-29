import { ELEMENTS } from "../config.ts";
import { STRINGS } from "../strings.ts";

const element = (id: string): HTMLElement => document.getElementById(id)!;

let shownNext = -1;

export function showNext(kind: number): void {
  if (kind === shownNext) return;
  shownNext = kind;
  const { symbol, color } = ELEMENTS[kind]!;
  element("next").hidden = false;
  element("next-label").textContent = STRINGS.next;
  element("next-piece").textContent = symbol;
  element("next-piece").style.background = color;
}

export function hideMessage(): void {
  element("message").hidden = true;
}

function showMessage(title: string, text: string, button: string, action: () => void): void {
  element("message-title").textContent = title;
  element("message-text").textContent = text;
  const control = element("message-button");
  control.textContent = button;
  control.hidden = false;
  control.onclick = action;
  element("message").hidden = false;
}

export function showGameOver(restart: () => void): void {
  showMessage(STRINGS.gameOver, "", STRINGS.playAgain, restart);
}

export function showLoadError(): void {
  showMessage(STRINGS.loadError, STRINGS.loadErrorHint, STRINGS.retry, () => location.reload());
}
