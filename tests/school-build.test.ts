import { afterEach, expect, it, vi } from 'vitest';
import { stat, starter, resolveBuild } from '../src/game/schoolBuild';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import { fresh, migrate, readSchool, writeSchool } from '../src/storage/school';
import { IDLE } from './bot';

afterEach(()=>vi.unstubAllGlobals());
it('applies flat, percent, soft and hard limits in order',()=>{
  expect(stat(100,10,10,115,125)).toBeCloseTo(118);
  expect(stat(100,50,100,115,125)).toBe(125);
  expect(resolveBuild({...starter(),weapon:'sun',charm:'coal'}).resonance).toBe('Dawn');
});

it('keeps old XP, rejects invalid presets and preserves future profiles and malformed saves',()=>{
  expect(migrate({schemaVersion:1,xp:56})).toEqual({...fresh(),xp:56});
  expect(migrate({...fresh(),active:-1})).toBeNull();
  const p=fresh();
  p.presets[1].skills=['flow'];
  expect(migrate(p)).toBeNull();
  p.presets[1].skills=['focus','focus'];
  expect(migrate(p)).toBeNull();
  const setItem=vi.fn();
  for(const raw of ['{','{"schemaVersion":3,"xp":5}']){
    vi.stubGlobal('localStorage',{getItem:()=>raw,setItem});
    expect(readSchool()).toBeNull();
    expect(writeSchool(fresh())).toBe(false);
  }
  expect(setItem).not.toHaveBeenCalled();
});

it('freezes equipment at entry, drops the tape and resets without carrying school stats',()=>{
  const sim=recorded(createSim());
  sim.startRun({seed:321});
  const hp=sim.state.player.maxHp;
  const build=starter();
  build.skills.push('anchor');
  sim.debug.school(build,true);
  build.skills.length=0;
  expect(sim.state.school?.skills).toEqual(['anchor']);
  expect(sim.state.player.maxHp).toBe(hp+6);
  sim.step(IDLE);
  expect(sim.takeTape()).toBeNull();
  sim.startRun({seed:321});
  expect(sim.state.school).toBeUndefined();
  expect(sim.state.player.maxHp).toBe(hp);
  sim.step(IDLE);
  expect(sim.takeTape()).not.toBeNull();
});
