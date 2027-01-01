import { expect, it } from 'vitest';
import type { Blows, Count, Counted } from '../../src/world/tally';
import { advantage, changed, leftIn, share, timedOut, verdictOf } from '../../src/world/verdict';
import { callings, craftsmen, type Calling } from '../../src/world/callings';
import { numbers, withArts } from '../../src/world/bouts';
import { weighed, type Corner, type Outcome, type Round, type Side } from '../../src/world/versus';

const round = (winner: Side | null, score: [number, number], duration = 48): Round => ({
  ...{ winner, score, duration },
  sets: [0, 0],
  blades: ['slash', 'slash'],
  might: [1000, 1000],
});
const ended = (rounds: Round[], more: Partial<Outcome> = {}) => {
  const wins = [0, 1].map((s) => rounds.filter((r) => r.winner === s).length) as [number, number];
  return { id: 'm', rounds, score: wins, winner: wins[0] === wins[1] ? null : wins[0] > wins[1] ? 0 : 1, ...more } as Outcome;
};
const count = (hit: number, parried: number, dodged: number, damage: number): Count => ({ hit, parried, dodged, damage });
const none = (): Blows => ({ plain: count(0, 0, 0, 0), second: count(0, 0, 0, 0) });
const counted = (mine: Partial<Blows>, theirs: Partial<Blows>): Counted => ({ id: 'm', mine: { ...none(), ...mine }, theirs: { ...none(), ...theirs } });
const won = ended([round(0, [100, 56]), round(1, [79, 100]), round(0, [100, 69], 57)]);

it('says of a win what was avoided, and otherwise what did the harm', () => {
  const quick = counted({ plain: count(19, 4, 4, 300) }, { plain: count(17, 9, 5, 200), second: count(4, 2, 5, 120) });
  expect(verdictOf(won, 0, 'a', quick)).toEqual({ why: 'avoided', blow: 'second', n: 7, of: 11 });
  // Two of them are too few to speak of, so the next kind has its turn.
  const rare = counted({ plain: count(19, 4, 4, 300) }, { plain: count(5, 9, 5, 60), second: count(0, 1, 1, 0) });
  expect(verdictOf(won, 0, 'a', rare)).toEqual({ why: 'avoided', blow: 'plain', n: 14, of: 19 });
  const hard = counted({ plain: count(9, 4, 4, 100), second: count(6, 1, 2, 180) }, { plain: count(9, 1, 2, 90) });
  expect(verdictOf(won, 0, 'a', hard)).toEqual({ why: 'struck', blow: 'second', n: 6, of: 9, damage: 180 });
});
it('says of a loss which blow took the most', () => {
  const beaten = counted({ plain: count(9, 0, 0, 90) }, { plain: count(13, 9, 4, 160), second: count(7, 1, 4, 294) });
  expect(verdictOf(won, 1, 'b', beaten)).toEqual({ why: 'suffered', blow: 'second', n: 7, of: 12, damage: 294 });
});
it('goes by the last round that was won if nobody has counted', () => {
  expect(verdictOf(won, 0, 'a')).toEqual({ why: 'fell', mine: true, round: 3, seconds: 57, left: 31 });
  expect(verdictOf(won, 1, 'b')).toEqual({ why: 'fell', mine: false, round: 3, seconds: 57, left: 31 });
  const slow = ended([round(null, [40, 40], 90), round(1, [40, 57.4], 90), round(null, [0, 0], 90)]);
  expect(verdictOf(slow, 0, 'a')).toEqual({ why: 'clock', mine: false, round: 2, seconds: 90, left: 17 });
  // Nor if there was next to nothing to count.
  expect(verdictOf(slow, 0, 'a', counted({}, {}))).toMatchObject({ why: 'clock' });
  expect(verdictOf(slow, 0, 'a', counted({}, { plain: count(2, 0, 0, 20) }))).toMatchObject({ why: 'clock' });
});
it('knows a match that nobody has won, and one that somebody has left', () => {
  expect(verdictOf(ended([round(0, [100, 0]), round(1, [0, 100]), round(null, [3, 3])]), 0, 'a')).toEqual({ why: 'even', each: 1 });
  const gone = ended([round(1, [0, 100])], { winner: 0, forfeited: 'b' });
  expect(verdictOf(gone, 0, 'a')).toEqual({ why: 'left', mine: false });
  expect(verdictOf(gone, 1, 'b')).toEqual({ why: 'left', mine: true });
});
it('tells the share of health that was left, whole where that says enough', () => {
  expect(leftIn(round(0, [100, 56]), 0)).toEqual([44, 0]);
  expect(leftIn(round(0, [100, 56]), 1)).toEqual([0, 44]);
  expect([timedOut(round(0, [100, 56])), timedOut(round(0, [60, 56], 90))]).toEqual([false, true]);
  // Both have fallen in the same tick.
  expect(timedOut(round(null, [100, 100]))).toBe(false);
  expect([share(17.4), share(0.314), share(0)]).toEqual([17, 0.3, 0]);
});
it('knows whether both were the same in every round', () => {
  const sides = [{ might: 1000 }, { might: 1000 }] as [Corner, Corner],
    first = round(0, [100, 0]);
  const after = (more: Partial<Round>) => changed({ sides, rounds: [first, { ...first, ...more }] });
  expect(changed({ sides, rounds: [] })).toBe(false);
  expect(after({})).toBe(false);
  // Another set can be as strong as the one before.
  expect(after({ sets: [0, 2] })).toBe(true);
  expect(after({ might: [1100, 1000] })).toBe(true);
});
it('compares what two callings strike with by what a new fighter of each has', () => {
  const who = (calling: Calling, health: number, times: number) =>
    ({ calling, numbers: { health, blow: numbers(calling).power * times } }) as Corner;
  expect(advantage(who('sword', 232, 1.2), who('sword', 250, 1))).toEqual({ health: -18, blow: 20 });
  // A brawler always strikes harder than a swordsman, which says nothing about how strong either of them is.
  expect(advantage(who('sword', 217, 1.1), who('fist', 200, 1.1))).toEqual({ health: 17, blow: 0 });
});
it('finds no difference between two with all skills who have grown alike, whatever their callings', () => {
  for (const [power, still] of [100, 113, 131].flatMap((power) => [[power, false], [power, true]] as const)) {
    const alike = callings.map((calling) => {
      const n = withArts(numbers(calling, { max: craftsmen[calling].health, power, tempo: 100 }), calling, still);
      return { calling, arts: true, still, numbers: weighed(n, 'slash') } as unknown as Corner;
    });
    for (const a of alike) for (const b of alike) expect(Object.values(advantage(a, b)).map(Math.abs)).toEqual([0, 0]);
  }
});
