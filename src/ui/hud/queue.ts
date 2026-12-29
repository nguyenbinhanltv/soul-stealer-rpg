/**
 * Which piece of news he reads. There is one place for it, so what comes while another stands there has to wait. What is
 * about this very moment never does: it takes the place at once. News of his blades goes last, and is dropped first.
 */
import type { HudBanner } from '../store';

type Kind = HudBanner['kind'];

/** These are scenes over the whole picture. */
export const SCENES: ReadonlySet<Kind> = new Set<Kind>(['boss', 'entrance', 'duel']);
/** They tell where he is and what begins now. */
const MAJOR: ReadonlySet<Kind> = new Set<Kind>(['wave', 'ordeal', 'zone', 'phase', 'offer']);
/** These come again and again, and the fan shows them as well. */
const ROUTINE: ReadonlySet<Kind> = new Set<Kind>(['blade', 'merge', 'formation', 'myriad']);

/** Long enough to read two lines, and long enough for one that he knows by heart. */
export const READ_MS = 3000;
export const GLANCE_MS = 1800;
/** A whole list of keys takes longer. */
export const needs = ({ kind }: HudBanner) => (kind === 'keys' ? 2 * READ_MS : READ_MS);

/** What matters more comes sooner. */
const NOW = 3;
const SOON = 2;
const LATER = 1;
const LEAST = 0;
/** After waiting for so long it is about something that is over. */
const WORTH_MS = { [NOW]: 2500, [SOON]: 5000, [LATER]: 20_000, [LEAST]: 6000 };

const weightOf = ({ kind, when, missed }: HudBanner) =>
  when === 'now' || MAJOR.has(kind) ? NOW : when === 'soon' ? SOON : ROUTINE.has(kind) && !missed ? LEAST : LATER;

export interface Piece {
  banner: HudBanner;
  /** When it was news. */
  from: number;
  /** For how long he has had it before him, until something else took its place. */
  seen: number;
}

export interface Queue {
  now: Piece | null;
  /** When it came up. */
  since: number;
  next: readonly Piece[];
  /** What this last piece of news has pushed out before he could read it. */
  lost: readonly HudBanner[];
}

export type News = { type: 'show'; banner: HudBanner; at: number } | { type: 'over'; id: number; at: number } | { type: 'clear'; at: number };

export const NOTHING: Queue = { now: null, since: 0, next: [], lost: [] };

/** Behind all that matter as much, or before them if he has seen a part of it. */
function lined(next: readonly Piece[], piece: Piece, first = false): readonly Piece[] {
  const weight = weightOf(piece.banner);
  const at = next.findIndex(({ banner }) => (first ? weightOf(banner) <= weight : weightOf(banner) < weight));
  return at < 0 ? [...next, piece] : [...next.slice(0, at), piece, ...next.slice(at)];
}

/** Only the last of these counts. */
const outdates = ({ kind, missed }: HudBanner, old: HudBanner) => kind === old.kind && !missed && !old.missed && (kind === 'rank' || ROUTINE.has(kind));
/** A rank or a blessing comes once and is never told again, so it waits for as long as it takes. */
const isOver = ({ banner, from }: Piece, at: number) => at - from > WORTH_MS[weightOf(banner)] && (!!banner.missed || ROUTINE.has(banner.kind));

export function queued(queue: Queue, news: News): Queue {
  const { now, since, next } = queue;
  const seen = now ? now.seen + news.at - since : 0;
  const unread = !!now && seen < needs(now.banner);
  switch (news.type) {
    case 'clear':
      return now || next.length ? { ...NOTHING, lost: [...(unread ? [now] : []), ...next].map(({ banner }) => banner) } : NOTHING;
    case 'over': {
      if (now?.banner.id !== news.id) return queue;
      const fresh = next.filter((piece) => !isOver(piece, news.at));
      return { now: fresh[0] ?? null, since: news.at, next: fresh.slice(1), lost: next.filter((piece) => !fresh.includes(piece)).map(({ banner }) => banner) };
    }
    case 'show': {
      const { banner, at } = news;
      if (SCENES.has(banner.kind) || now?.banner.id === banner.id || next.some((piece) => piece.banner.id === banner.id)) return queue;
      const piece = { banner, from: at, seen: 0 };
      if (!now) return { now: piece, since: at, next, lost: [] };
      const [weight, standing] = [weightOf(banner), weightOf(now.banner)];
      if (weight === NOW || (weight === SOON && standing < SOON)) {
        // Of two floors he is only told the one that he stands on. Any other thing that he had no time to read comes again.
        const again = unread && !MAJOR.has(now.banner.kind) && standing !== LEAST;
        return { now: piece, since: at, next: again ? lined(next, { ...now, seen }, true) : next, lost: unread && !again ? [now.banner] : [] };
      }
      if (banner.kind === 'formation' && outdates(banner, now.banner)) return { now: piece, since: at, next, lost: [] };
      return { now, since, next: lined(next.filter((old) => !outdates(banner, old.banner)), piece), lost: [] };
    }
  }
}

/** For how much longer it stands there. `hold` is its own time, which it has if nothing waits. */
export function staysFor({ now, since, next }: Queue, hold: number, at: number): number {
  const brief = now && (now.banner.kind === 'wave' || weightOf(now.banner) === LEAST);
  return Math.max(0, since + (now && next.length ? Math.min(hold, brief ? GLANCE_MS : needs(now.banner)) : hold) - at);
}

export interface Reel {
  tell(banner: HudBanner | null): void;
  /** It stands still while he has a page before him. */
  run(on: boolean): void;
  end(): void;
}

/** Turns from one piece to the next. `show` gets what he reads now, and `holds` says how long each kind stands. */
export function reel(show: (banner: HudBanner | null) => void, holds: Record<Kind, number>): Reel {
  let queue = NOTHING;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Milliseconds that it has run for, and since when it does so again. */
  let ran = 0;
  let from: number | null = null;
  const at = () => ran + (from === null ? 0 : performance.now() - from);
  const wait = () => {
    clearTimeout(timer);
    const { now } = queue;
    if (now && from !== null) timer = setTimeout(() => pass({ type: 'over', id: now.banner.id, at: at() }), staysFor(queue, holds[now.banner.kind], at()));
  };
  const pass = (news: News) => {
    const before = queue.now;
    const seen = before ? before.seen + news.at - queue.since : 0;
    queue = queued(queue, news);
    for (const banner of queue.lost) banner.missed?.();
    if (before && queue.now !== before && seen >= needs(before.banner)) before.banner.read?.();
    if (queue.now !== before) show(queue.now?.banner ?? null);
    wait();
  };
  return {
    tell: (banner) => pass(banner ? { type: 'show', banner, at: at() } : { type: 'clear', at: at() }),
    run(on) {
      ran = at();
      from = on ? performance.now() : null;
      wait();
    },
    end() {
      pass({ type: 'clear', at: at() });
      clearTimeout(timer);
    },
  };
}
