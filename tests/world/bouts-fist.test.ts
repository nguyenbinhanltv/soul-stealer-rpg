import { expect, it } from 'vitest';
import { share } from './duels';

it('gives neither fist nor sword more than fifty-five of a hundred matches for the calling', () => {
  const all = share('fist', 'sword');
  if (process.env.HK_SHOW) console.log(JSON.stringify(all));
  expect(Math.abs(all.share - 0.5), all.levels.join(', ')).toBeLessThan(0.05);
}, 40_000);
