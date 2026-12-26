import { expect,it } from 'vitest';
import { Lesson,validPages } from '../src/engine/manual';
it('gates Jade behind three skills, caps seals and validates imports',()=>{
  const a=new Lesson();
  a.counts=[12,9,14,1];
  expect(a.apply([0,0,0,0])).toEqual([12,8,14,0]);
  expect(a.apply([0,0,1,0])).toEqual([12,8,15,1]);
  expect(validPages([12,9,15,1])).toBe(false);
});
