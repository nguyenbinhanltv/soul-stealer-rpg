/** What decided a match, as one plain fact. The page finds the words for it. */
import { arena, skilled, stilled } from './bouts';
import { thrown, type Count, type Counted } from './tally';
import type { Corner, Outcome, Round, Side } from './versus';

/** The share of their health that each had left, the own side first. */
export const leftIn = ({ score }: Pick<Round, 'score'>, side: Side) => [100 - score[1 - side], 100 - score[side]] as const;
/** A round in which nobody fell was ended by the clock. */
export const timedOut = ({ score }: Pick<Round, 'score'>) => score.every((taken) => taken < 100);
/** Shares are whole, unless that would hide who was ahead. */
export const share = (n: number) => (n >= 1 ? Math.round(n) : Number(n.toPrecision(1)));

/** Whether somebody has put on another set between two rounds, and was another opponent from then on. */
export const changed = ({ rounds, sides }: Pick<Outcome, 'rounds' | 'sides'>) =>
  rounds.some((r) => r.sets.some((set, i) => set !== rounds[0].sets[i]) || r.might.some((might, i) => might !== sides[i].might));

type Blow = 'plain' | 'second';
export type Verdict =
  | { why: 'left'; mine: boolean }
  /** The match ended even, with so many rounds won by each. */
  | { why: 'even'; each: number }
  /** Most of what the other one struck with did no harm. */
  | { why: 'avoided'; blow: Blow; n: number; of: number }
  /** What did the most harm, to the other one or to oneself. */
  | { why: 'struck' | 'suffered'; blow: Blow; n: number; of: number; damage: number }
  /** Without a count of the blows there is only how the last round went that was won. */
  | { why: 'fell' | 'clock'; mine: boolean; round: number; seconds: number; left: number };

/** What the stronger of two has more of, or less: health in points, and the weight of the blows in hundredths. Each calling
 * strikes with a weight of its own, so theirs are measured by what a new fighter of the calling has. */
export function advantage(strong: Corner, weak: Corner) {
  const weight = ({ calling, arts, still, numbers: { blow } }: Corner) => blow / (arts ? (still ? stilled : skilled) : arena)[calling].power;
  return { health: strong.numbers.health - weak.numbers.health, blow: Math.round(100 * (weight(strong) / weight(weak) - 1)) };
}

/** So many blows have to be thrown before it means anything what became of them. */
const enough = 3;
const kinds: Blow[] = ['second', 'plain'];
const missed = ({ parried, dodged }: Count) => parried + dodged;

export function verdictOf({ winner, forfeited, score, rounds }: Outcome, side: Side, me: string, counted?: Counted): Verdict {
  if (forfeited) return { why: 'left', mine: forfeited === me };
  if (winner === null) return { why: 'even', each: score[0] };
  const mine = winner === side;
  if (counted) {
    const { mine: own, theirs } = counted,
      // The second button strikes harder, so what was avoided of it counts first.
      escaped = kinds.find((blow) => thrown(theirs[blow]) >= enough && 2 * missed(theirs[blow]) >= thrown(theirs[blow]));
    if (mine && escaped) return { why: 'avoided', blow: escaped, n: missed(theirs[escaped]), of: thrown(theirs[escaped]) };
    const by = mine ? own : theirs,
      blow = by.second.damage >= by.plain.damage ? 'second' : 'plain',
      { hit, damage } = by[blow];
    if (damage && thrown(by[blow]) >= enough) return { why: mine ? 'struck' : 'suffered', blow, n: hit, of: thrown(by[blow]), damage };
  }
  const at = rounds.findLastIndex((r) => r.winner === winner),
    last = rounds[at],
    [own, theirs] = leftIn(last, side);
  return {
    why: timedOut(last) ? 'clock' : 'fell',
    mine,
    round: at + 1,
    seconds: last.duration,
    left: share(timedOut(last) ? Math.abs(own - theirs) : mine ? own : theirs),
  };
}
