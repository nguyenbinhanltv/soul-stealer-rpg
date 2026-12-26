import { expect,it } from 'vitest';
import {encode,decode} from '../src/engine/challenge';
it('round trips a constrained setup and rejects edits and incompatible rules',()=>{
  const p={wave:5,seed:65535,pattern:'leap',biome:'summer',blade:'pierce',safe:false,holdDash:true,arts:true,formation:'peacock'} as const;
  const code=encode(p,'abc');
  expect(decode(code,'abc')).toMatchObject(p);
  expect(decode(code,'abcd')).toBeNull();
  expect(decode(code+'a','abc')).toBeNull();
  expect(decode(encode({...p,wave:20},'abc'),'abc')).toBeNull();
});
