import { expect, it } from 'vitest';
import { Bot } from './bot';
import { createSim } from '../src/game/sim';
import { starter } from '../src/game/schoolBuild';
import { recorded } from '../src/game/tape';
import { outcomeOf, replay } from '../src/game/replay';

it('repeats the same school fight with presentation toggles on or off',()=>{
  function run(effects: boolean) {
    const sim=createSim();
    const bot=new Bot(321);
    sim.startRun({seed:321});
    sim.debug.school(starter(),effects);
    for(let t=0;t<1800 && sim.state.phase==='playing';t++) {
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    expect(sim.state.tick).toBeGreaterThan(100);
    return outcomeOf(sim.state);
  }
  expect(run(true)).toEqual(run(false));
});

it('keeps ordinary runs compatible with the reference rules when supplied',async()=>{
  const path=process.env.HK_REFERENCE_RULES;
  const reference = path ? (await import(/* @vite-ignore */ path)).replay : replay;
  for(const seed of [7,321,2077]){
    const sim=recorded(createSim());
    const bot=new Bot(seed);
    sim.startRun({seed});
    for(let i=0;i<3600 && sim.state.phase==='playing';i++){
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    const tape=sim.takeTape()!;
    expect(reference(tape,seed,3600)).toEqual(outcomeOf(sim.state));
  }
},30000);

it('can exchange event containers without mutating previously delivered events',()=>{
  const sim=recorded(createSim());
  sim.startRun({seed:7});
  const next:ReturnType<typeof sim.drainEvents>=[];
  const start=sim.drainEvents(next);
  const copy=structuredClone(start);
  sim.step({...new Bot(7).decide(sim.state),dash:true});
  expect(sim.drainEvents()).toBe(next);
  expect(start).toEqual(copy);
  expect(next.some(e=>e.type==='dash')).toBe(true);
});

it('restores an ordinary capture without retaining optional combat state',()=>{
  const sim=createSim();
  sim.startRun({seed:321});
  const undo=sim.capture();
  sim.debug.school({...starter(),skills:['anchor']},true);
  sim.debug.arts();
  undo();
  expect(sim.state.school).toBeUndefined();
  expect(sim.state.stance).toBeUndefined();
});
