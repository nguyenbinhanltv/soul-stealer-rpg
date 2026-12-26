import { expect,it } from 'vitest';
import { InputQueue } from '../src/engine/input';
it('preserves order, direction, duplicate taps and expires old commands', () => {
  const queue = new InputQueue();
  queue.push('dash',1,0,0);
  queue.push('slash',0,0,1);
  queue.push('slash',0,0,2);
  expect(queue.pop(20)).toMatchObject({edge:'dash',x:1});
  expect(queue.pop(30)?.edge).toBe('slash');
  expect(queue.pop(45)).toBeNull();
  expect(queue.pop(60)?.edge).toBe('slash');
  queue.push('dash',0,1,60);
  expect(queue.pop(261)).toBeUndefined();
});
