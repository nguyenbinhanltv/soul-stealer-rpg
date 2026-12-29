import { describe, expect, it } from 'vitest';
import { paces } from './forging';

describe.each([{ sweep: false }, { sweep: true }])('from +0 to +9, engraved or not, with pursuit and the sweep $sweep', ({ sweep }) => {
  it.each(['sun', 'mist'] as const)('%s shortens three packs by at most 12 of a hundred and Thạch Vệ by at most 10', (weapon) => {
    const [old, best, carved] = paces('pursuit', sweep, weapon);
    for (const gear of [best, carved]) {
      expect(1 - gear.packs / old.packs, 'packs').toBeLessThanOrEqual(0.12);
      expect(1 - gear.boss / old.boss, 'boss').toBeLessThanOrEqual(0.1);
    }
    // The scene does feel the level. Against one enemy the wider blade has nothing to win back what it gives up.
    expect(best.boss).toBeLessThan(old.boss);
    expect(carved.boss).toBeGreaterThanOrEqual(best.boss);
  }, 30_000);
});
