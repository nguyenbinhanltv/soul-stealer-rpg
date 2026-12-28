import { expect, it } from 'vitest';
import { Spar } from '../../server/world/spar';
import { callings } from '../../src/world/callings';
import { camps } from '../../src/world/shore';
import { clear, guardian, mean, pairs } from './arena';
import { duel, hands, table, value } from './duels';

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

for (const [a, b] of [['fist', 'sword'], ['seal', 'sword'], ['fist', 'seal']] as const) {
  it(`keeps the ${a}/${b} preview spar within the same five-point band`, () => {
    const levels = Object.values(hands).map(hand =>
      value(table(a, b, hand, 24, (sides, seed) =>
        duel(sides, seed, members => new Spar('m' + seed, members, 0, undefined, true)),
      )).value,
    );
    const share = mean(levels);
    if (process.env.HK_SHOW) console.log(JSON.stringify({ a, b, levels, share }));
    expect(Math.abs(share - 0.5), levels.join(', ')).toBeLessThan(0.05);
  }, 40000);
}
