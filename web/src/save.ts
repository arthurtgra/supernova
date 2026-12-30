const SEEN_KEY = "supernova:cards";

function readSeen(): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return new Set(Array.isArray(stored) ? stored : []);
  } catch {
    return new Set();
  }
}

const seen = readSeen();

export function readFlag(key: string): boolean {
  return readNumber(key) === 1;
}
export function writeFlag(key: string, value: boolean): void {
  writeNumber(key, value ? 1 : 0);
}

export function readNumber(key: string): number {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}
export function writeNumber(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Sem armazenamento, vale só para esta visita.
  }
}

/** Marca o cartão como visto; devolve `true` só na primeira vez neste aparelho. */
export function firstTime(card: string): boolean {
  if (seen.has(card)) return false;
  seen.add(card);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // Sem armazenamento (navegação privada), vale só para esta visita.
  }
  return true;
}
