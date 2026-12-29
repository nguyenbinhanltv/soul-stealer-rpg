import { expect, it } from 'vitest';
import { Spar } from '../../server/world/spar';
import { callings, type Calling } from '../../src/world/callings';
import { camps } from '../../src/world/shore';
import { clear, guardian, mean, pairs } from './arena';
import { distances, duel, hands, type Hand } from './duels';

for (const grown of [false, true]) {
  for (const calling of callings) {
    it(`can clear all nine camps and all five guardians alone as ${calling}, grown ${grown}`, () => {
      const fields = camps.map((_, camp) =>
        mean(pairs.flatMap(pair => [0, Math.PI].map(angle => {
          const seconds = clear(calling, pair, camp, angle, grown, true);
          expect(seconds, `camp ${camp + 1}, ${pair}, ${angle}`).toBeLessThan(90);
          return seconds;
        }))),
      );
      const bosses = [0, 1, 2, 3, 4].map(stage =>
        mean(pairs.map(pair => {
          const { won, seconds } = guardian(calling, pair, stage, grown, true);
          expect(won, `stage ${stage}, ${pair}`).toBe(true);
          return seconds;
        })),
      );
      if (process.env.HK_SHOW) console.log(JSON.stringify({ calling, grown, camps: mean(fields), fields, bosses }));
    }, 30000);
  }
}

/** Where both are after every tick of a match, what they have left, and when their blows and their guards count. */
function course(first: Calling, second: Calling, hand: Omit<Hand, 'keeps'>, [mine, theirs]: [number, number], preview: boolean) {
  const seen: number[] = [];
  const sides: Parameters<typeof duel>[0] = [
    { calling: first, hand: { ...hand, keeps: mine } },
    { calling: second, hand: { ...hand, keeps: theirs } },
  ];
  const score = duel(sides, 1 + mine * 10 + theirs * 1000, (members) => {
    const r = new Spar('m', members, 0, undefined, preview),
      step = r.step.bind(r);
    r.step = () => {
      step();
      for (const { p } of r.fighters.values()) seen.push(p.x, p.z, p.face, p.hp, p.warn, p.guard);
    };
    return r;
  });
  return { score, seen };
}
// How evenly the callings are matched is asked in bouts-*.test.ts, for the preview as well: it changes nothing in a match.
// The day it does, this fails, and the preview needs those tables for itself. `play` of duels.ts takes its matches.
for (const [a, b] of [['fist', 'sword'], ['seal', 'sword'], ['fist', 'seal']] as const) {
  it(`plays a match of ${a} and ${b} in the preview step by step as any other`, () => {
    for (const hand of Object.values(hands))
      for (const mine of distances)
        for (const theirs of distances) {
          const [plain, preview] = [false, true].map((on) => course(a, b, hand, [mine, theirs], on));
          expect(plain.seen.length).toBeGreaterThan(300 * 12);
          expect(preview.score).toBe(plain.score);
          expect(preview.seen.length).toBe(plain.seen.length);
          expect(preview.seen.findIndex((x, i) => x !== plain.seen[i]), a + ' ' + b + ' ' + mine + ' ' + theirs).toBe(-1);
        }
  }, 10000);
}
