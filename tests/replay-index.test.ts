import {it,expect} from 'vitest';
import {ReplayIndex} from '../src/engine/replayIndex';
import {recorded} from '../src/game/tape';
import {createSim} from '../src/game/sim';
import {IDLE} from './bot';
it('restores the RNG, active effects and partially consumed runs of input',()=>{
 const sim=recorded(createSim());sim.startRun({seed:321});
 for(let t=0;t<1300;t++)sim.step({...IDLE,moveX:Math.sin(Math.floor(t/19)),dash:t%80===0});
 const core=createSim(), idx=new ReplayIndex(core,sim.takeTape()!,321);
 const step=()=>{idx.next();idx.events(core.drainEvents());idx.remember();};
 for(let i=0;i<1300;i++)step();
 const marks=idx.marks;
 expect(marks.some(m=>m.category==='Input')).toBe(true);
 const end=structuredClone(core.state);
 for(const tick of [601,301,999]){
  expect(idx.seek(tick)).toBe(true);
  expect(core.state.tick).toBe(Math.floor(tick/300)*300);
  while(core.state.tick<1300)step();
  expect(idx.marks).toBe(marks);
  expect(core.state).toEqual(end);
 }
});
