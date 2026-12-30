import type { BoardView } from '../world/boards';

/** One board of the open world, by its name (`nameOf`), as whoever is at this browser may see it. */
export async function readBoard(name: string, signal: AbortSignal): Promise<BoardView> {
  const r = await fetch('/world/boards?of=' + name, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!r.ok) throw Error('Board unavailable');
  return r.json();
}
