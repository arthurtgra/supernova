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
