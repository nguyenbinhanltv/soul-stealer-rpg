import { expect, it, vi, afterEach } from 'vitest';
import { favourite, weekly } from '../src/engine/weekly';
import { outcomeOf } from '../src/game/replay';
import { createSim } from '../src/game/sim';

afterEach(()=>vi.unstubAllGlobals());
it('rolls over one UTC week and retains an independent personal goal',()=>{
  let raw = '{}';
  vi.stubGlobal('localStorage',{getItem:()=>raw,setItem:(_:string,v:string)=>{raw=v;}});
  const sunday = Date.UTC(2026,2,1,23,59);
  const run=outcomeOf(createSim().state);
  run.time=10;
  run.details.bosses=2;
  weekly(sunday,run,9,{slash:1,pierce:5,crush:0});
  weekly(sunday,run,4);
  const next=weekly(sunday+60000,undefined,0,undefined,50);
  expect(next.previous).toMatchObject({runs:2,parries:13,bosses:4});
  expect(favourite(next.previous)).toBe('pierce');
  expect(next.current.runs).toBe(0);
  expect(weekly(sunday+61000,run,1)).toMatchObject({current:{runs:1,parries:1},target:50,previous:next.previous});
  expect(weekly(sunday+16*86400000).previous.runs).toBe(0);
});
