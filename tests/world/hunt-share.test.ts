import { expect, it } from 'vitest';
import { shift } from './hunters';

// Two camps beside each other and a round of three. docs/mmorpg/expansion-balance.md, section 4.
it.each([{ route: [0, 1] }, { route: [0, 1, 4] }])(
  'earns about half of what a hand earns, and takes next to nothing from a hand on the same camps $route',
  ({ route }) => {
    const hand = shift(route, 1, 0),
      trip = shift(route, 0, 1),
      both = shift(route, 1, 1);
    expect(hand.kills[0], 'hand on ' + route).toBeGreaterThan(100);
    expect(hand.xp).toEqual(hand.kills);
    const share = trip.xp[0] / hand.xp[0];
    expect(share, 'share on ' + route).toBeGreaterThanOrEqual(0.45);
    expect(share, 'share on ' + route).toBeLessThanOrEqual(0.65);
    expect(both.kills[0] / hand.kills[0], 'beside a trip on ' + route).toBeGreaterThanOrEqual(0.9);
  },
  60_000,
);
it('feeds a trip all the same at a camp the hand does not go to', () => {
  const shared = shift([0, 1], 1, 1, 1, [0, 1, 4]);
  expect(shared.kills[1]).toBeGreaterThanOrEqual(40);
  expect(shared.ends).toEqual([]);
}, 60_000);
