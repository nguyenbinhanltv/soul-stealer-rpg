import { describe, expect, it } from 'vitest';
import { brandOf, leanOf, PAD, PadReader, type PadButton, type PadSource } from '../src/engine/gamepad';

class FakePad {
  axes = [0, 0, 0, 0];
  down = new Set<PadButton>();
  mapping: GamepadMappingType = 'standard';
  connected = true;
  constructor(
    readonly index = 0,
    readonly id = 'Xbox Wireless Controller',
  ) {}
  get buttons() {
    const names = Object.entries(PAD) as [PadButton, number][];
    return Array.from({ length: 17 }, (_, i) => {
      const pressed = names.some(([name, at]) => at === i && this.down.has(name));
      return { pressed, touched: pressed, value: pressed ? 1 : 0 };
    });
  }
}

const readerOf = (...pads: FakePad[]) => new PadReader(() => pads as unknown as PadSource[]);

describe('a gamepad', () => {
  it('has a dead middle, and goes all the way before the very end', () => {
    expect(leanOf(0.12, -0.1)).toEqual({ x: 0, z: 0 });
    expect(leanOf(0, -0.96)).toEqual({ x: 0, z: -1 });
    const half = leanOf(0.4, 0.4);
    expect(half.x).toBeCloseTo(half.z, 9);
    expect(Math.hypot(half.x, half.z)).toBeGreaterThan(0.4);
    expect(Math.hypot(half.x, half.z)).toBeLessThan(0.6);
  });

  it('tells a press from a button that is still down', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.down.add('south');
    reader.poll();
    expect([reader.pressed('south'), reader.held('south')]).toEqual([true, true]);
    reader.poll();
    expect([reader.pressed('south'), reader.held('south')]).toEqual([false, true]);
    pad.down.clear();
    reader.poll();
    expect([reader.anyPressed, reader.held('south'), reader.active]).toEqual([false, false, false]);
  });

  it('walks with the cross as well as with the stick', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.down.add('left').add('up');
    reader.poll();
    expect([reader.x, reader.z]).toEqual([-1, -1]);
    pad.axes = [1, 0, 0, 0];
    pad.down.clear();
    reader.poll();
    expect([reader.x, reader.z]).toEqual([1, 0]);
  });

  it('looks about with the right stick, which does not walk', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.axes = [0, 0, -1, 0];
    reader.poll();
    expect([reader.x, reader.z, reader.lookZ, reader.active]).toEqual([0, 0, 0, true]);
    expect(reader.lookX).toBe(-1);
    pad.connected = false;
    reader.poll();
    expect([reader.lookX, reader.active]).toEqual([0, false]);
  });

  it('takes one step through a menu, then goes on after a while', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.axes = [0.1, 0.9, 0, 0];
    const steps: (string | null)[] = [];
    for (let i = 0; i < 40; i++) {
      reader.poll();
      steps.push(reader.walk(1 / 60));
    }
    expect(steps[0]).toBe('ArrowDown');
    const taken = steps.flatMap((step, i) => (step ? [i] : []));
    expect(taken).toHaveLength(3);
    expect(taken[1]).toBeGreaterThan(20);
    pad.axes = [0, 0, 0, 0];
    reader.poll();
    expect(reader.walk(1 / 60)).toBeNull();
  });

  it('is whichever was touched last, and says so when it is gone', () => {
    const first = new FakePad(0);
    const second = new FakePad(1, 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)');
    const reader = readerOf(first, second);
    reader.poll();
    expect(reader.connected).toBe(false);
    first.down.add('west');
    reader.poll();
    expect([reader.brand, reader.held('west')]).toEqual(['xbox', true]);
    first.down.clear();
    second.down.add('east');
    reader.poll();
    expect([reader.brand, reader.pressed('east')]).toEqual(['playstation', true]);
    second.connected = false;
    reader.poll();
    expect([reader.connected, reader.held('east'), reader.x, reader.z]).toEqual([false, false, 0, 0]);
  });

  it('is left alone if the browser does not know its layout', () => {
    const pad = new FakePad();
    pad.mapping = '';
    pad.down.add('south');
    const reader = readerOf(pad);
    reader.poll();
    expect([reader.connected, reader.anyPressed]).toEqual([false, false]);
    expect([brandOf('Sony Interactive DualShock 4'), brandOf('Pro Controller')]).toEqual(['playstation', 'xbox']);
  });
});
