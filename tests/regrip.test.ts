import { describe, expect, it } from 'vitest';
import { Regrip, REGRIP } from '../src/engine/regrip';
import { InputQueue } from '../src/engine/input';

describe('a fight that was stopped goes on', () => {
  it('as soon as there is a hand on the controls', () => {
    const regrip = new Regrip();
    regrip.begin();
    expect(regrip.advance(0.1, false)).toBe(false);
    expect(regrip.waits).toBe(true);
    expect(regrip.advance(0.1, true)).toBe(true);
    expect(regrip.waits).toBe(false);
  });

  it('without one once the time is over, and tells of it only once', () => {
    const regrip = new Regrip();
    regrip.begin();
    let seconds = 0;
    while (!regrip.advance(1 / 60, false)) seconds += 1 / 60;
    expect(seconds).toBeCloseTo(REGRIP, 1);
    expect(regrip.advance(1 / 60, false)).toBe(false);
  });

  it('at once if nothing has stopped it', () => {
    expect(new Regrip().waits).toBe(false);
  });

  it('is over when he stops it again', () => {
    const regrip = new Regrip();
    regrip.begin();
    regrip.end();
    expect(regrip.waits).toBe(false);
    expect(regrip.advance(1, false)).toBe(false);
  });
});

it('hears of a press that no sample has had yet', () => {
  const queue = new InputQueue();
  expect(queue.waiting).toBe(false);
  queue.push('dash', 1, 0, 0);
  expect(queue.waiting).toBe(true);
  queue.pop(0);
  expect(queue.waiting).toBe(false);
});
