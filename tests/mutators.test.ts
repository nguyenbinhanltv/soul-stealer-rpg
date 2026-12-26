import {it,expect} from 'vitest';
import {clearGate,newRush,records} from '../src/engine/rush';
it('separates records and suppresses attrition recovery',()=>{
  expect(new Set(records).size).toBe(3);
  expect(clearGate(newRush('attrition'),10,false,.5).hp).toBe(.5);
  expect(clearGate(newRush(),10,false,.5).hp).toBe(.7);
});
