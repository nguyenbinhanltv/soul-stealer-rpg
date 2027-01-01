import { expect, it } from 'vitest';
import { numbers, withArts } from '../../src/world/bouts';
import { callings, craftsmen, type Calling } from '../../src/world/callings';
import { chance, distances, fight, hands, uneven } from './duels';

/** At which of the three `distances` the callings fight best against each other, by weight. scripts/verify/world-duels.mjs
 * finds that out, and it is nearly the same for every level of skill. A mix a little off the best one hardly changes who
 * wins, so with it fixed a fifth of the matches is enough. */
const habits = [
  ['fist', 'sword', [0.25, 0.75, 0], [0.5, 0.2, 0.3]],
  ['seal', 'sword', [1, 0, 0], [0, 0, 1]],
  ['fist', 'seal', [0.2, 0, 0.8], [0.6, 0.4, 0]],
] as const;
type Level = keyof typeof hands;
type Habit = readonly [Calling, Calling, readonly number[], readonly number[]];
/** How often the first of a pair wins between equals, with all four skills or without, and with the Q that stays or the former one. */
function share([a, b, mine, theirs]: Habit, level: Level, games: number, arts = false, still = false) {
  let share = 0;
  for (const [i, x] of mine.entries())
    for (const [j, y] of theirs.entries()) {
      const n = Math.round(games * x * y);
      let sum = 0,
        squares = 0;
      for (let k = 0; k < n; k++) {
        const side = (calling: Calling, keeps: number) => ({
            calling,
            hand: { ...hands[level], keeps, varies: uneven },
            numbers: arts ? withArts(numbers(calling), calling, still) : numbers(calling),
            falls: arts,
            arts,
            still,
          }),
          { by } = fight([side(a, distances[i]), side(b, distances[j])], 7919 * (9 * k + 3 * i + j) + 1);
        sum += by;
        squares += by * by;
      }
      if (n) share += x * y * chance(sum, squares, n);
    }
  return share;
}

// The plan wants every pair within 45 to 55 of a hundred at every level of skill. Measured over 4500 matches each, eight of
// the nine are, and the worst is seal against sword between new players with 44. Steps Vf and 6a of docs/plan-tong.md settle
// that one. Until then it may not get worse: 200 matches are off by three of a hundred, or six if one is unlucky.
it('lets the worst pair of callings in the arena be no worse than it is', () => {
  expect(Math.abs(share(habits[1], 'new', 200) - 0.5)).toBeLessThan(0.06 + 0.06);
}, 60000);
// The numbers of `arena` were chosen for this pair above all. With those of the ring a good seal wins two of three, and at
// the distances above that is 35 of a hundred for the fist, with today's numbers 44. An average over the levels does not
// show it, because there the fist of a new player makes up for it.
it('does not let a good seal run away from a good fist again', () => {
  expect(share(habits[2], 'good', 200)).toBeGreaterThan(0.4);
}, 60000);
// Only a rough look at the rest, about four of a hundred off, so that nobody waits for it. What one level loses and another
// wins evens out here. When it fails, or after the numbers of a calling have changed, scripts/verify/world-duels.mjs tells
// how things stand in all nine.
it.each(habits.map((h) => [h[0], h[1], h] as const))('lets neither %s nor %s run away from the other', (_, __, habit) => {
  const levels = (['new', 'used', 'good'] as const).map((level) => share(habit, level, 48));
  expect(Math.abs(levels.reduce((x, y) => x + y) / 3 - 0.5), levels.join(' ')).toBeLessThan(0.12);
}, 60000);

/** The same where both have all four skills. There a level of skill also changes from where one fights best. */
type Habits = readonly (readonly [Calling, Calling, Record<Level, readonly [readonly number[], readonly number[]]>])[];
const formerHabits: Habits = [
  ['fist', 'sword', { new: [[0, 0, 1], [1, 0, 0]], used: [[0, 0, 1], [1, 0, 0]], good: [[0, 0, 1], [1, 0, 0]] }],
  ['seal', 'sword', { new: [[0, 1, 0], [0, 0, 1]], used: [[0, 1, 0], [0, 0, 1]], good: [[0, 0.8, 0.2], [0.7, 0, 0.3]] }],
  ['fist', 'seal', { new: [[0.2, 0, 0.8], [0.9, 0.1, 0]], used: [[0, 0, 1], [0, 1, 0]], good: [[0, 0, 1], [1, 0, 0]] }],
];
/** With a Q that takes nobody to the other one, a fist fighter stays near all the time and nobody else does. */
const stillHabits: Habits = [
  ['fist', 'sword', { new: [[1, 0, 0], [0, 0, 1]], used: [[1, 0, 0], [0, 0, 1]], good: [[1, 0, 0], [0.2, 0.8, 0]] }],
  ['seal', 'sword', { new: [[0.5, 0, 0.5], [0.8, 0.2, 0]], used: [[0.3, 0.7, 0], [0.5, 0.5, 0]], good: [[0.1, 0.9, 0], [0.5, 0.5, 0]] }],
  ['fist', 'seal', { new: [[1, 0, 0], [0, 1, 0]], used: [[1, 0, 0], [0, 0, 1]], good: [[1, 0, 0], [0, 1, 0]] }],
];
// Measured over 4500 matches each, all nine lie between 48 and 53 of a hundred with the former Q and between 46 and 54 with the one
// that stays. Here it is 100 each, which is off by four of a hundred, or by twelve if one is unlucky. The three together are off by
// two or three.
it.each([
  ...formerHabits.map(([a, b, at]) => [a, b, 'the former Q', at] as const),
  ...stillHabits.map(([a, b, at]) => [a, b, 'the Q that stays', at] as const),
])(
  'keeps %s and %s even with all four skills and %s, whether they are new to it or good',
  (a, b, which, at) => {
    const levels = (['new', 'used', 'good'] as const).map((level) => share([a, b, ...at[level]], level, 100, true, which === 'the Q that stays')),
      all = which + ': ' + levels.join(' ');
    for (const one of levels) expect(Math.abs(one - 0.5), all).toBeLessThan(0.05 + 0.12);
    expect(Math.abs(levels.reduce((x, y) => x + y) / 3 - 0.5), all).toBeLessThan(0.09);
  },
  60000,
);

/** So much more Lực chiến than a new fighter, half of it in health and half in the blow. */
const stronger = (c: Calling, percent: number) => {
  const each = Math.sqrt(1 + percent / 100);
  return numbers(c, { max: craftsmen[c].health * each, power: 100 * each, tempo: 100 });
};
it('gives the stronger one of two alike more with every step of strength, and still not every match', () => {
  const lead = (percent: number) => {
    let wins = 0,
      by = 0,
      games = 0;
    for (const c of callings)
      for (const keeps of distances)
        for (let k = 0; k < 8; k++) {
          const hand = { ...hands.used, keeps, varies: uneven },
            [strong, weak] = [stronger(c, percent), numbers(c)].map((n) => ({ calling: c, hand, numbers: n })),
            // From either side of the ring, so that it does not matter who stands where.
            swap = k % 2 === 1,
            result = fight(swap ? [weak, strong] : [strong, weak], 104729 * games + 7).by * (swap ? -1 : 1);
          by += result;
          wins += result > 0 ? 1 : result ? 0 : 0.5;
          games++;
        }
    return { by: by / games, wins: wins / games };
  };
  const [none, more, much] = [0, 10, 20].map(lead);
  expect(Math.abs(none.by)).toBeLessThan(8);
  expect(more.by).toBeGreaterThan(none.by);
  expect(much.by).toBeGreaterThan(more.by);
  expect(much.wins).toBeGreaterThan(0.55);
  expect(much.wins).toBeLessThan(0.9);
}, 60000);
