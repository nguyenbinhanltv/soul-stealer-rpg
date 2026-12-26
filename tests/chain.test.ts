import { expect, it } from 'vitest';
import { answer, swordArts } from '../src/game/arts';
it('requires three timely guards without taking a hit', () => {
  const a = swordArts();
  expect([0,240,400,450,700].map(t => answer(a,t,0))).toEqual([1,2,3,1,1]);
  expect(answer(a,800,1)).toBe(1);
});
