import {expect,it} from 'vitest';
import {FrameProfiler} from '../src/engine/profiler';
it('retains actual long frames, wraps and resets',()=>{
 const p=new FrameProfiler();
 for(let i=0;i<200;i++){p.frame(i);p.add('scene',2)}
 expect(p.report()).toMatchObject({p99:198,gcMax:null,systems:[{name:'scene',ms:2}]});
 p.reset();
 expect(p.report().ms).toEqual([]);
});
