import { bouts, vigor, type Numbers } from '../../src/world/bouts';
import type { Family } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { HZ, key, neutral } from '../../src/world/protocol';
import { beyond, distance, offset, pt, toward } from '../../src/world/shore';
import { threatened, drawnAt } from '../../src/world/telegraph';
import { ringRadius } from '../../src/world/versus';
import { Spar } from '../../server/world/spar';

/** How somebody plays. Every number is a guess at people, so only how the callings compare means anything. */
export type Hand = {
  /** Ticks until he acts on what he sees. */
  sees: number;
  /** How often he answers a blow with a guard or a dash, and by how many ticks his guard is off. */
  guards: number;
  dashes: number;
  off: number;
  /** Metres he likes to keep while his second button rests. */
  keeps: number;
  /** How uneven he is. By this share he reacts sooner or later to each blow and keeps more or less distance after each of his
   * own. Up to four times that share of a metre he comes nearer than he must before he presses a button, and of his own
   * reaction he is late to notice that the second one has rested. Without it he is a clock, and two clocks fall into step:
   * then a hundredth in the table of a calling, which nobody would notice, decides who wins, and two of the same calling press
   * the same button in the same tick, pass each other every time and end at nothing to nothing. */
  varies?: number;
};
export const hands = {
  new: { sees: 24, guards: 0.12, dashes: 0.1, off: 7 },
  used: { sees: 17, guards: 0.3, dashes: 0.2, off: 4 },
  good: { sees: 13, guards: 0.45, dashes: 0.3, off: 2.5 },
};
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
export type Side = { calling: Calling; hand: Hand; blade?: Family; numbers?: Numbers };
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
    })),
  );
  const minds = names.map((id, i) => ({
    p: r.z.people.get(id)!,
    ...sides[i],
    seen: 0,
    plan: undefined as { at: number; what: 'guard' | 'dash' } | undefined,
    turn: roll() < 0.5 ? 1 : -1,
    ready: 0,
    sees: sides[i].hand.sees,
    keeps: sides[i].hand.keeps,
    waits: 0,
    late: 0,
  }));
  /** The old matches are played with the same dice as ever, so nothing is rolled for a clock. */
  const about = (n: number, { varies }: Hand) => (varies ? n * (1 + varies * (2 * roll() - 1)) : n);
  const loosen = (a: (typeof minds)[0]) => {
    const { hand } = a;
    if (!hand.varies) return;
    a.keeps = about(hand.keeps, hand);
    a.waits = 4 * hand.varies * roll();
    a.late = Math.round(4 * hand.varies * roll() * hand.sees);
  };
  minds.forEach(loosen);
  while (!r.result && !r.aborted) {
    const t = r.z.t + 1;
    if (t <= r.begins) {
      for (const { p } of minds) Object.assign(p, { input: neutral(), lastInput: r.z.t });
      r.step();
      continue;
    }
    // Both think before either of them moves.
    const d = distance(minds[0].p, minds[1].p);
    for (let i = 0; i < 2; i++) {
      const a = minds[i],
        { p, hand } = a,
        foe = minds[1 - i].p,
        own = a.numbers ?? bouts[a.calling];
      p.input = neutral();
      p.lastInput = r.z.t;
      if (foe.warn > t && foe.warn !== a.seen) {
        a.seen = foe.warn;
        a.sees = about(hand.sees, hand);
        const x = roll(),
          noise = (roll() + roll() + roll() - 1.5) * 1.6 * hand.off;
        a.plan =
          x < hand.guards
            ? { at: foe.warn - 6 + Math.round(noise), what: 'guard' }
            : x < hand.guards + hand.dashes
              ? { at: foe.warn - 7 + Math.round(noise), what: 'dash' }
              : undefined;
      }
      const alarmed = foe.warn > t && t - (foe.warn - 40) >= a.sees;
      let to = 0;
      if (alarmed && !p.warn && threatened(foe, p, true)) {
        // Whoever sees it walks out, straight away from a blow and by the shortest way out of a line or a circle.
        const heavy = foe.anim !== 'slash_1';
        if (heavy && foe.calling === 'seal') {
          const c = drawnAt(foe);
          to = distance(c, p) > 0.1 ? toward(c, p) : toward(foe, p) + a.turn;
        } else if (heavy && foe.calling === 'fist') to = foe.face + (a.turn * Math.PI) / 2;
        else to = toward(foe, p);
      } else {
        const rests = p.cast - t > 0.6 * HZ,
          want = rests ? a.keeps : Math.min(a.keeps, own.far - a.waits - 0.5);
        if (Math.abs(d - want) > 0.4) to = d > want ? toward(p, foe) : toward(foe, p);
        else {
          if (roll() < 0.02) a.turn *= -1;
          to = toward(p, foe) + (a.turn * Math.PI) / 2;
        }
      }
      let x = Math.sin(to),
        z = Math.cos(to);
      // Nobody walks out of the ring by mistake: along the rope instead.
      if (beyond(pt(p.x + x * 0.8, p.z + z * 0.8), r.center, ringRadius - 1)) {
        const out = toward(r.center, p),
          turn = Math.sin(to - out) >= 0 ? 1 : -1;
        to = out + turn * 1.75;
        x = Math.sin(to);
        z = Math.cos(to);
      }
      p.input.x = x;
      p.input.z = z;
      if (a.plan && t >= a.plan.at) {
        if (a.plan.what === 'guard') p.input.keys = key.slash;
        else if (t >= p.dash && threatened(foe, p, true)) {
          p.input.keys = key.dash;
          if (distance(offset(p, to, 4), r.center) > ringRadius - 0.5) {
            const back = toward(p, r.center);
            Object.assign(p.input, { x: Math.sin(back), z: Math.cos(back) });
          }
        }
        a.plan = undefined;
        continue;
      }
      if (p.warn || p.until > t || a.plan) continue;
      // The button of a blow is also the one of a guard. Only those who meant to guard get one.
      if (foe.warn >= t && foe.warn - t <= 13) continue;
      // Out of a blow he needs a moment to begin his own.
      if (t < a.ready) continue;
      const pause = () => {
        a.ready = t + Math.round(4 + roll() * hand.sees);
        loosen(a);
      };
      if (t >= p.cast + a.late && d <= own.far - a.waits - 0.3) {
        p.input.keys = key.cast;
        pause();
      } else if (d <= own.near - a.waits / 4 - 0.6) {
        p.input.keys = key.slash;
        pause();
      }
    }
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
export const distances = [1.7, 4.5, 8.5];
/** How uneven the players of the arena are, see `Hand`. */
export const uneven = 0.25;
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
