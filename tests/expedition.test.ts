import {expect,it} from 'vitest';
import {newRush,clearGate} from '../src/engine/rush';
it('awards the expedition at four gates with no automatic healing',()=>{
  let r=newRush('expedition');
  for(let gate=0;gate<4;gate++) {
    expect(r.best).toBeNull();
    r=clearGate({...r,gate},12,true,.6);
    expect(r.hp).toBe(.6);
  }
  expect(r.best).toEqual({time:48,flawless:true});
});
