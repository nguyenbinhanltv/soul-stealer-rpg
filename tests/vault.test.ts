import { it,expect,vi } from 'vitest';
import { saveCheckpoint,checkpoint,clearCheckpoint } from '../src/engine/checkpoint';
import { recorded } from '../src/game/tape';
import { createSim } from '../src/game/sim';
it('keeps offline slots independent',()=>{
 const m=new Map<string,string>();
 vi.stubGlobal('localStorage',{getItem:(k:string)=>m.get(k),setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)});
 try{
  for(const i of [0,1,2]){
   const s=recorded(createSim());s.startRun({seed:7+i});
   s.step({moveX:0,moveZ:0} as Parameters<typeof s.step>[0]);
   expect(saveCheckpoint('v',s.state,s.snapshotTape(),i)).toBe(true);
  }
  clearCheckpoint(1);
  expect([0,1,2].map(i=>checkpoint('v',false,i)?.seed)).toEqual([7,undefined,9]);
 }finally{vi.unstubAllGlobals()}
});
