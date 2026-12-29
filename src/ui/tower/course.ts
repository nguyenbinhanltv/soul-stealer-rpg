/** The way up as the map shows it: what a run has seen of it, and of what is still ahead only what he can work out from that. */
import type { Leg } from '../../engine/course';
import { BIOME_ORDER, OMENS_FROM, WAVES_PER_ZONE } from '../../game/config';
import { GATES, routes, type Rush } from '../../engine/rush';
import type { BiomeId, LordKind, OmenId } from '../../game/types';

/** The warden is always the first. Then the other four come in an order that differs from run to run, and after them all five again in the same. */
const FIRST: LordKind = 'warden';
const OTHERS: readonly LordKind[] = ['rival', 'dragon', 'giant', 'fox'];
const ROUND = OTHERS.length + 1;

export interface Stretch {
  zone: number;
  from: number;
  /** The floor of its lord. */
  to: number;
  season: BiomeId;
  state: 'behind' | 'here' | 'ahead';
  /** Null for a clear sky, and left out as long as he cannot know. */
  omen?: OmenId | null;
  lord: LordKind | null;
  /** Where he does not know the lord: who is left of those he has met, and how many more there are. */
  among: readonly LordKind[];
  strangers: number;
}

interface Known {
  course: readonly Leg[];
  /** The next run would begin in it. */
  season: BiomeId;
  /** The trial of the day has the same omen from beginning to end. */
  trial: boolean;
  met(lord: LordKind): boolean;
}

/** Which lord it has to be, as far as this run has shown. */
function lordAt(course: readonly Leg[], zone: number): { lord: LordKind | null; left: readonly LordKind[] } {
  const seen = course[zone - 1]?.lord;
  if (seen) return { lord: seen, left: [] };
  const turn = (zone - 1) % ROUND;
  if (turn === 0) return { lord: FIRST, left: [] };
  if (zone > ROUND) return lordAt(course, zone - ROUND);
  const gone = course.slice(0, ROUND).map(({ lord }) => lord);
  const left = OTHERS.filter((lord) => !gone.includes(lord));
  return left.length === 1 ? { lord: left[0], left: [] } : { lord: null, left };
}

function stretch(zone: number, { course, season, trial, met }: Known): Stretch {
  const here = Math.max(1, course.length);
  const last = course.at(-1);
  const leg = course[zone - 1];
  const { lord, left } = lordAt(course, zone);
  const named = lord !== null && (!!leg?.lord || met(lord));
  // A name that he has never heard stays unsaid, even where it could be nobody else.
  const open = named ? [] : lord ? [lord] : left;
  const among = open.filter(met);
  const from = (last ? BIOME_ORDER.indexOf(last.season) - (here - 1) : BIOME_ORDER.indexOf(season)) + zone - 1;
  const { length } = BIOME_ORDER;
  return {
    zone,
    from: (zone - 1) * WAVES_PER_ZONE + 1,
    to: zone * WAVES_PER_ZONE,
    season: leg?.season ?? BIOME_ORDER[((from % length) + length) % length],
    state: course.length === 0 || zone > here ? 'ahead' : zone === here ? 'here' : 'behind',
    omen: leg ? leg.omen : trial && last ? last.omen : zone < OMENS_FROM ? null : undefined,
    lord: named ? lord : null,
    among,
    strangers: open.length - among.length,
  };
}

type Foe = (typeof GATES)[number] | (typeof routes)[number][number];

export interface Gate {
  state: Stretch['state'];
  /** Two of them where he may still choose, and null for whoever he has never met. */
  foes: readonly (Foe | null)[];
  split?: Rush['splits'][number];
}

/** The gates of a rush. They are the same every time, but nobody is named before he has been met. */
export function gatesOf({ route, gate, splits }: Rush, met: (foe: Foe) => boolean): Gate[] {
  return (route ? routes : GATES).map((stand, i) => {
    const ways: readonly Foe[] = typeof stand === 'string' ? [stand] : [...new Set<Foe>(stand)];
    const come = i <= gate;
    // The way taken after one gate says who stands in the next.
    const foes = come && route && ways.length > 1 ? [ways[route[i - 1] ?? 0]] : ways;
    return { state: splits[i] ? 'behind' : come ? 'here' : 'ahead', foes: foes.map((foe) => (come || met(foe) ? foe : null)), split: splits[i] };
  });
}

/** The four seasons he is in the middle of, and all those before them. */
export function wayOf(known: Known): { behind: readonly Stretch[]; round: readonly Stretch[] } {
  const { length } = BIOME_ORDER;
  const first = Math.floor((Math.max(1, known.course.length) - 1) / length) * length + 1;
  const zones = (from: number, count: number) => Array.from({ length: count }, (_, i) => stretch(from + i, known));
  return { behind: zones(1, first - 1), round: zones(first, length) };
}
