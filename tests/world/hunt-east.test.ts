import { expect, it } from 'vitest';
import { beside } from './hunters';

// A round of two near camps and a far one: the hand comes back a little after the enemies do.
it('takes at most a tenth from a hand in the east, also with two trips on the same camps', () => {
  const { kept, walks, ends } = beside([6, 7, 8]);
  expect(ends).toEqual([]);
  expect(kept[0], 'beside one trip').toBeGreaterThanOrEqual(0.9);
  expect(kept[1], 'beside two trips').toBeGreaterThanOrEqual(0.9);
  // With all its camps taken a trip waits at the dock instead of walking up and down for twenty minutes.
  expect(Math.max(...walks), 'walk').toBeLessThan(240);
}, 120_000);
