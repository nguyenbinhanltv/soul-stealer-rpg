import { expect, it, vi, afterEach } from 'vitest';
import { GATES, clearGate, newRush, RUSH_KEY } from '../src/engine/rush';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';

afterEach(()=>vi.unstubAllGlobals());
it('opens ten unrecorded gates and saves only a complete clear',()=>{
  const map=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k),setItem:(k:string,v:string)=>map.set(k,v)});
  const sim=recorded(createSim());
  let r = newRush();
  for (const [gate,kind] of GATES.entries()) {
    sim.startDuel(kind,7100+gate);
    expect(sim.state.duel?.kind).toBe(kind);
    expect(sim.takeTape()).toBeNull();
    expect(map.size).toBe(0);
    r=clearGate({...r,gate},10,true,gate===0?0.4:0.95);
    expect(r.hp).toBeCloseTo(gate===0?0.6:1);
    expect(clearGate(r,2,false,1)).toBe(r);
  }
  expect(map.has(RUSH_KEY)).toBeTruthy();
  expect(newRush().best).toEqual({time:100,flawless:true});
  r=newRush();
  for(let gate=0;gate<10;gate++) r=clearGate({...r,gate},9,false,1);
  expect(newRush().best).toEqual({time:90,flawless:true});
});
