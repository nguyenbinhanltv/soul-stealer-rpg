/**
 * The board server asks the open world when the seasons are (terms.ts). There is nothing secret in the answer, so it takes
 * no key. The board goes on without one: until it can ask again it keeps to what it has heard last, and says so.
 *
 *   WORLD_URL   where the open world listens, http://127.0.0.1:8092. Without it nobody is asked, and there are no seasons
 */
import type { Store } from './store.ts';
import { readTerms, type Term } from './terms.ts';

const PATIENCE = 5_000;
const EVERY = 60_000;

/** Null if the open world has none to tell of: they are switched off there, or it is from before there were any. */
export async function askTerms(world: string): Promise<Term[] | null> {
  const response = await fetch(new URL('/world/terms', world), { signal: AbortSignal.timeout(PATIENCE), redirect: 'error' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`it answers with ${response.status}`);
  const terms = readTerms(await response.json());
  if (!terms) throw new Error('its answer is no calendar');
  return terms;
}

/** Asks now and then every minute. Returns what stops it. */
export function follow(store: Store, world: string, clock: () => number = Date.now, every = EVERY): () => void {
  let silent = false, stopped = false;
  const ask = async () => {
    try {
      const terms = await askTerms(world);
      if (stopped) return;
      store.learn(terms, clock());
      if (silent) console.log('the open world tells of the seasons again');
      silent = false;
    } catch (error) {
      // Once is enough: it can be away for hours.
      if (!silent && !stopped) console.warn('cannot ask the open world for the seasons, so the last ones known stay:', error instanceof Error ? error.message : error);
      silent = true;
    }
  };
  void ask();
  const timer = setInterval(() => void ask(), every);
  timer.unref();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
