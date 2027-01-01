import { bouts, vigor, type Numbers } from '../../src/world/bouts';
import type { Family } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { key } from '../../src/world/protocol';
import { distance, toward, type Point } from '../../src/world/shore';
import { ringRadius } from '../../src/world/versus';
import { distances, hands, Mind, type Hand } from '../../server/world/shadow';
import { Spar } from '../../server/world/spar';
export { distances, hands, uneven, type Hand } from '../../server/world/shadow';

/** The same numbers for the same seed. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
/** With `numbers` it is a match of the arena, where both have to bring some. Without them it is one at the old ring. */
export type Side = {
  calling: Calling;
  hand: Hand;
  blade?: Family;
  numbers?: Numbers;
  /** Knows the rules for falls. They hold only where both do. */
  falls?: boolean;
  /** And has all four skills, with the numbers of `withArts`. The same goes for them. */
  arts?: boolean;
  /** And the Q that keeps his feet where they are. */
  still?: boolean;
  /** Gives no ground, and does nothing else otherwise than before: he leans on the edge the whole match, does the very same at
   * a line in the open where nothing holds him, or stands still wherever he happens to be. */
  stays?: 'edge' | 'line' | 'open';
  /** Where he dashes meanwhile, if not where he always does: outwards over the edge or straight away from the other one, along
   * the edge or to the side, or past him. */
  dashes?: 'away' | 'aside' | 'past';
};
/** The line in the open: as far from the edge that a dash over it ends before the edge. */
const line = ringRadius - 5;
/** What he does with the stick when he gives no ground. */
function stay({ stays, dashes }: Side, p: Fighter, foe: Fighter, center: Point) {
  if (!stays) return;
  const out = stays === 'open' ? toward(foe, p) : toward(center, p),
    go = (way: number, by = 1) => Object.assign(p.input, { x: by * Math.sin(way), z: by * Math.cos(way) });
  if (p.input.keys & key.dash) {
    if (dashes) go(dashes === 'past' ? toward(p, foe) : dashes === 'aside' ? out + Math.PI / 2 : out);
  } else if (stays === 'open') go(0, 0);
  else {
    // Along the edge he still goes where he wants to.
    p.input.x += 1.5 * Math.sin(out);
    p.input.z += 1.5 * Math.cos(out);
    if (stays === 'edge' || distance(center, p) < line) return;
    // The edge would take from him whatever leads over it. Here he does so himself, and comes back if he is beyond.
    const { x, z } = p.input,
      way = Math.atan2(x, z),
      by = Math.min(1, Math.hypot(x, z)),
      back = distance(center, p) > line + 0.2 ? -0.8 : 0,
      along = by * Math.sin(way - out);
    Object.assign(p.input, { x: back * Math.sin(out) + along * Math.cos(out), z: back * Math.cos(out) - along * Math.sin(out) });
  }
}
/** One whole match: by how much life the first side wins, in points at the ring and in hundredths in the arena, and how long
 * they needed. */
export function fight(
  sides: [Side, Side],
  seed: number,
  spar = (m: ConstructorParameters<typeof Spar>[1]) => new Spar('m' + seed, m, 0),
) {
  const roll = dice(seed),
    names = ['a', 'b'];
  const r = spar(
    sides.map((s, i) => ({
      id: names[i],
      name: names[i],
      blade: s.blade ?? 'slash',
      calling: s.calling,
      auto: false,
      session: true,
      numbers: s.numbers,
      falls: s.falls,
      arts: s.arts,
      still: s.still,
    })),
  );
  const bodies = names.map((id) => r.z.people.get(id)!);
  const minds = sides.map((s, i) => new Mind(bodies[i], bodies[1 - i], s.numbers ?? bouts[s.calling], s.hand, roll));
  for (const mind of minds) mind.loosen();
  while (!r.result && !r.aborted) {
    for (const mind of minds) mind.act(r);
    sides.forEach((s, i) => stay(s, bodies[i], bodies[1 - i], r.center));
    r.step();
    // Nobody looks at them here, and a long match would pile up thousands.
    r.z.events.length = 0;
  }
  if (r.aborted) return { by: 0, seconds: 0 };
  const { forfeited, winner, score, duration: seconds } = r.result!,
    all = sides[0].numbers ? 100 : vigor.even;
  return { by: forfeited ? (winner ? -all : all) : score[0] - score[1], seconds };
}
export const duel = (...match: Parameters<typeof fight>) => fight(...match).by;
/** The share of a bell curve below so many deviations. */
const odds = (x: number) => 1 / (1 + Math.exp(-1.702 * x));
/** How often somebody wins who has won by `sum` over so many games. From how much and how evenly they win: counting wins
 * would take many times the matches for the same answer. */
export function chance(sum: number, squares: number, games: number) {
  const mean = sum / games;
  return odds(mean / Math.sqrt(Math.max(1, squares / games - mean * mean)));
}
/** How often the first calling wins at every pair of distances, with the same hands on both sides. `bring` gives each its
 * numbers of the arena. */
export function table(
  first: Calling,
  second: Calling,
  hand: Omit<Hand, 'keeps'>,
  games: number,
  play = duel,
  bring?: (c: Calling, side: number) => Numbers,
) {
  return distances.map((mine, i) =>
    distances.map((theirs, j) => {
      let sum = 0,
        squares = 0;
      for (let k = 0; k < games; k++) {
        const by = play(
          [
            { calling: first, hand: { ...hand, keeps: mine }, numbers: bring?.(first, 0) },
            { calling: second, hand: { ...hand, keeps: theirs }, numbers: bring?.(second, 1) },
          ],
          7919 * (9 * k + 3 * i + j) + 1,
        );
        sum += by;
        squares += by * by;
      }
      return chance(sum, squares, games);
    }),
  );
}
/** What a calling wins of a hundred matches against another one, between new, used and good hands that are equal, each at the
 * distance that suits him best. */
export function share(first: Calling, second: Calling, play = duel) {
  const levels = Object.values(hands).map((hand) => value(table(first, second, hand, 24, play)).value);
  return { levels, share: levels.reduce((x, y) => x + y) / levels.length };
}
/** What the first can be sure of when both choose their distance well. Fictitious play is near enough. */
export function value(m: number[][]) {
  const n = m.length,
    rows = Array(n).fill(0),
    cols = Array(n).fill(0),
    mine = Array(n).fill(0),
    theirs = Array(n).fill(0);
  let r = 0;
  const rounds = 20000;
  for (let k = 0; k < rounds; k++) {
    mine[r]++;
    for (let j = 0; j < n; j++) cols[j] += m[r][j];
    const c = cols.indexOf(Math.min(...cols));
    theirs[c]++;
    for (let i = 0; i < n; i++) rows[i] += m[i][c];
    r = rows.indexOf(Math.max(...rows));
  }
  return {
    value: (Math.min(...cols) + Math.max(...rows)) / 2 / rounds,
    mine: mine.map((x) => x / rounds),
    theirs: theirs.map((x) => x / rounds),
  };
}
