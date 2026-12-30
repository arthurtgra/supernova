import type { Core } from "../bridge.ts";
import { ELEMENTS } from "../config.ts";
import { STRINGS } from "../strings.ts";

const element = (id: string): HTMLElement => document.getElementById(id)!;

const ui = {
  status: element("status"),
  era: element("era"),
  score: element("score"),
  combo: element("combo"),
  record: element("record"),
  mute: element("mute"),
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

const shown = { era: -1, score: -1, combo: -1, record: -1, next: -1 };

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
}

export function showRecord(points: number): void {
  if (points === shown.record) return;
  shown.record = points;
  ui.record.textContent = points > 0 ? STRINGS.record(STRINGS.points(points)) : "";
}

export function onMute(muted: boolean, toggle: () => boolean): void {
  const show = (off: boolean): void => {
    ui.mute.textContent = off ? "🔇" : "🔊";
    ui.mute.setAttribute("aria-label", off ? STRINGS.unmute : STRINGS.mute);
  };
  show(muted);
  ui.mute.addEventListener("click", () => show(toggle()));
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

/** `record` é o de antes desta partida. */
export function showGameOver(core: Core, record: number, best: number, restart: () => void): void {
  const score = core.score();
  const lines = [
    `${STRINGS.score}: ${STRINGS.points(score)} · ${STRINGS.era(core.era())}`,
    STRINGS.biggest(STRINGS.elements[best]!),
  ];
  if (record > 0 && score <= record) lines.push(STRINGS.missing(STRINGS.points(record - score + 1)));
  const title = score > record && score > 0 ? STRINGS.newRecord : STRINGS.gameOver;
  showMessage(title, lines.join("\n"), STRINGS.playAgain, restart);
}

export function showLoadError(): void {
  showMessage(STRINGS.loadError, STRINGS.loadErrorHint, STRINGS.retry, () => location.reload());
}
