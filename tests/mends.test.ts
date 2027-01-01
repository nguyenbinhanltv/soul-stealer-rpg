import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cueFor } from '../src/audio/cues';
import type { GameEvent, SimState } from '../src/game/types';
import type { FrameInfo } from '../src/render/contracts';
import type { Kit } from '../src/render/vfx/kit';
import { createMends, largeness } from '../src/render/vfx/mends';
import { isGain } from '../src/ui/parts/Meter';

/** What is drawn when he wins back so much at one moment, out of 200. */
function mend(...amounts: number[]) {
  const drawn = { rings: 0, threads: 0, leaves: 0, flashes: 0 }, tints: Color[] = [];
  const one = () => ({ to: new Vector3(), tint: new Color(), born: 0 }) as Record<string, unknown>;
  const kit = {
    ctx: { anchors: { chest: new Vector3(0, 1, 0), root: new Vector3() }, env: { flash: (_x: number, _y: number, _z: number, tint: Color) => (drawn.flashes++, tints.push(tint)) } },
    clock: { now: 0 },
    marks: { add: () => (drawn.rings++, one()) },
    glints: { add: () => (drawn.threads++, one()) },
    sparks: { burst: (_: unknown, count: number) => (drawn.leaves += count) },
  } as unknown as Kit;
  const system = createMends(kit), sim = { player: { maxHp: 200 } } as unknown as SimState;
  for (const amount of amounts) system.onEvent!({ type: 'playerHeal', amount }, sim);
  system.update({} as FrameInfo, sim);
  const once = { ...drawn };
  system.update({} as FrameInfo, sim);
  expect(drawn, 'told of a second time').toEqual(once);
  return { ...once, tints };
}

describe('health that comes back', () => {
  it('is seen once, and the more of it the more', () => {
    const [little, much] = [mend(8), mend(60)];
    expect([little.rings, little.flashes, much.rings, much.flashes]).toEqual([1, 1, 1, 1]);
    expect(much.threads).toBeGreaterThan(little.threads);
    expect(much.leaves).toBeGreaterThan(little.leaves);
    expect(little.threads).toBeGreaterThan(2);
    // Never so much that it hides the field.
    expect(mend(5000)).toMatchObject({ threads: much.threads, leaves: much.leaves });
    expect([largeness(0, 200), largeness(60, 200), largeness(900, 200)]).toEqual([0, 1, 1]);
  });

  it('is one thing, however many parts it comes in, and nothing without any', () => {
    const { tints: _, ...parts } = mend(20, 20, 20), { tints: __, ...whole } = mend(60);
    expect(parts).toEqual(whole);
    expect(mend()).toMatchObject({ rings: 0, threads: 0, leaves: 0, flashes: 0 });
  });

  it('has a green of its own: no warning is that, and no soul', () => {
    const { h } = mend(20).tints[0].getHSL({ h: 0, s: 0, l: 0 });
    expect(h * 360).toBeGreaterThan(110);
    expect(h * 360).toBeLessThan(160);
  });

  it('is heard, the more the fuller, and never as loud as a blow that he takes', () => {
    const heal = (amount: number) => cueFor({ type: 'playerHeal', amount } as GameEvent)!;
    expect(heal(9).sound).toBe('mend');
    expect(heal(40).gain!).toBeGreaterThan(heal(9).gain!);
    expect(heal(5000).gain!).toBeLessThanOrEqual(1.2);
  });

  it('lights up on his bar at one stroke, not for a trickle, and not when a new run fills it', () => {
    const gains = (from: number, to: number, won = 20) => isGain({ value: from, won: 100 }, { value: to, won: 100 + won });
    expect([gains(0.5, 0.57), gains(0.9, 1.4), gains(0.5, 0.51), gains(0.6, 0.4), gains(1, 1)]).toEqual([true, true, false, false, false]);
    expect([gains(0.3, 1, 0), gains(0, 1, 0)]).toEqual([false, false]);
  });
});
