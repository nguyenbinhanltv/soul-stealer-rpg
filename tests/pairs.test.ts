import { describe, expect, it } from 'vitest';
import { pairStep, STEPS } from '../src/engine/pairs';
import { bondOf, twinOf, wakenedBy } from '../src/game/bonds';
import { BLESSINGS, BONDS, MAX_BLESSING } from '../src/game/config';
import type { BlessingId } from '../src/game/types';

const ALL = Object.keys(BLESSINGS) as BlessingId[];
const levels = (has: Partial<Record<BlessingId, number>>) => ({ ...(Object.fromEntries(ALL.map((id) => [id, 0])) as Record<BlessingId, number>), ...has });

describe('a lotus says which pair it is a step towards', () => {
  it('once the pair is begun, by itself or by its twin', () => {
    expect(pairStep(levels({}), 'gale')).toBeNull();
    expect(pairStep(levels({ gale: 1 }), 'gale')).toEqual({ bond: 'storm', step: 2 });
    expect(pairStep(levels({ gale: 1 }), 'thunder')).toEqual({ bond: 'storm', step: 2 });
    expect(pairStep(levels({ gale: 2 }), 'thunder')).toEqual({ bond: 'storm', step: 3 });
  });

  it('but not where it brings him no closer', () => {
    expect(pairStep(levels({ gale: 2 }), 'gale')).toBeNull();
    expect(pairStep(levels({ gale: 2, thunder: 2 }), 'thunder')).toBeNull();
  });

  it('counts a third level of the twin for no more than the second', () => {
    expect(pairStep(levels({ gale: 3 }), 'thunder')).toEqual({ bond: 'storm', step: 3 });
  });

  it('and leaves the last step to the words of what it wakes, whatever he has', () => {
    for (const id of ALL)
      for (let own = 0; own < MAX_BLESSING; own++)
        for (let twin = 0; twin <= MAX_BLESSING; twin++) {
          const has = levels({ [id]: own, [twinOf(id)]: twin }), step = pairStep(has, id);
          if (wakenedBy(has, id)) expect(step).toBeNull();
          if (!step) continue;
          expect(step.bond).toBe(bondOf(id));
          expect(BONDS[step.bond].pair).toContain(id);
          expect(step.step).toBeGreaterThan(1);
          expect(step.step).toBeLessThan(STEPS);
        }
  });
});
