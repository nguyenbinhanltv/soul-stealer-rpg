/**
 * Which piece of news he reads. There is one place for it, so what comes while another stands there has to wait, but
 * not for long: news of the floor goes first, and whatever has been read gives way to the next.
 */
import type { HudBanner } from '../store';

type Kind = HudBanner['kind'];

/** These are scenes over the whole picture. */
export const SCENES: ReadonlySet<Kind> = new Set<Kind>(['boss', 'entrance', 'duel']);
/** They tell where he is and what begins now. */
const MAJOR: ReadonlySet<Kind> = new Set<Kind>(['wave', 'ordeal', 'zone', 'phase', 'offer']);

/** Long enough to read two lines. */
export const READ_MS = 3000;
const MOST_WAIT = 3;

export interface Queue {
  now: HudBanner | null;
  /** When it came up. */
  since: number;
  next: readonly HudBanner[];
}

export type News = { type: 'show'; banner: HudBanner; at: number } | { type: 'over'; id: number; at: number } | { type: 'clear' };

export const NOTHING: Queue = { now: null, since: 0, next: [] };

export function queued(queue: Queue, news: News): Queue {
  const { now, since, next } = queue;
  switch (news.type) {
    case 'clear':
      return NOTHING;
    case 'over':
      return now?.id === news.id ? { now: next[0] ?? null, since: news.at, next: next.slice(1) } : queue;
    case 'show': {
      const { banner, at } = news;
      if (SCENES.has(banner.kind) || now?.id === banner.id || next.some(({ id }) => id === banner.id)) return queue;
      if (!now) return { now: banner, since: at, next };
      if (MAJOR.has(banner.kind)) {
        // Of two floors he is only told the one that he stands on, and what he had no time to read comes again.
        const cut = !MAJOR.has(now.kind) && at - since < READ_MS;
        return { now: banner, since: at, next: (cut ? [now, ...next] : next).slice(0, MOST_WAIT) };
      }
      if (banner.kind === 'formation' && now.kind === 'formation') return { now: banner, since: at, next };
      return { now, since, next: [...next.filter(({ kind }) => kind !== 'formation' || banner.kind !== kind), banner].slice(-MOST_WAIT) };
    }
  }
}

/** For how much longer it stands there. `hold` is its own time, which it has if nothing waits. */
export const staysFor = ({ since, next }: Queue, hold: number, at: number): number => Math.max(0, since + (next.length ? Math.min(hold, READ_MS) : hold) - at);
