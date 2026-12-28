import type { Hero } from '../world/build';
import { finished } from '../world/deeds';

export type Visit = { hero: Hero; at: number };
const KEY = 'hk-world-visit';
/** Away for longer than this, whoever comes back begins a new trip. */
const PAUSE = 30 * 60000;

/** The start of this trip. It outlives a reload of the tab, so its summary goes on. */
export function begin(owner: string, hero: Hero, now: number): Visit {
  const fresh = { hero, at: now };
  if (!hero.journey?.active) return fresh;
  try {
    const old = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as (Visit & { owner: string }) | null,
      left = Number(sessionStorage.getItem(KEY + '-left'));
    if (old?.owner === owner && now >= old.at && Math.abs(now - Math.max(old.at, left)) < PAUSE) {
      // Written by a release that may have known the swordsman differently.
      finished(old.hero, hero);
      return { hero: old.hero, at: old.at };
    }
  } catch {
    // Unreadable or no storage. The trip begins here.
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ owner, ...fresh }));
    leave(now);
  } catch {
    // It still lasts as long as the page.
  }
  return fresh;
}
function leave(now: number) {
  try {
    sessionStorage.setItem(KEY + '-left', String(now));
  } catch {
    // Nothing was kept at the start either.
  }
}
/** Notes when the page goes away. A phone may never tell more than that it is hidden. */
export function watchVisit() {
  const away = () => leave(Date.now()),
    stop = new AbortController();
  window.addEventListener('pagehide', away, { signal: stop.signal });
  document.addEventListener('visibilitychange', away, { signal: stop.signal });
  return () => stop.abort();
}
