const PLACE = 'hk-world-';
const kept = new Map<string, string>();

/** What this browser keeps of the open world, such as a pin on the map. Without storage it lasts as long as the page. */
export function recall(name: string): string | undefined {
  try {
    return localStorage.getItem(PLACE + name) ?? undefined;
  } catch {
    return kept.get(name);
  }
}
export function remember(name: string, value: string): void {
  kept.set(name, value);
  try {
    if (value) localStorage.setItem(PLACE + name, value);
    else localStorage.removeItem(PLACE + name);
  } catch {
    // The page still has its own copy.
  }
}
