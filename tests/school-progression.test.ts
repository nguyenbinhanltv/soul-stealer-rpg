import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSim } from '../src/game/sim';
import { mastery, points, starter } from '../src/game/schoolBuild';
import { finishSchool, fresh, migrate, readSchool, SCHOOL, schoolResult, writeSchool } from '../src/storage/school';
import { portable, importProfile } from '../src/storage/portable';

const data = new Map<string,string>();
beforeEach(() => {
  data.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key:string) => data.get(key) ?? null,
    setItem: (key:string, value:string) => data.set(key,value),
    removeItem: (key:string) => data.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('grants points on rank boundaries, with no writes on preview or an empty exit', () => {
  const sim = createSim();
  sim.startRun({seed:321});
  expect(finishSchool(sim.state)).toBeNull();
  sim.debug.school(starter(),false);
  expect(finishSchool(sim.state)?.gained).toBe(0);
  Object.assign(sim.state.stats, {kills:16, bossKills:1});
  Object.assign(sim.state.school!, {perfects:2, flanks:4, finishers:3});
  expect(schoolResult(sim.state)?.gained).toBe(25);
  expect(data.size).toBe(0);
  const last = finishSchool(sim.state);
  expect(readSchool()).toMatchObject({xp:25, bestWave:1, last});
  expect(last).toMatchObject({gained:25,flanks:4,finishers:3});
  expect([points(24),points(25),points(100),mastery(500)]).toEqual([2,3,6,4]);
  writeSchool({...fresh(), xp:9_999_999, bestWave:12});
  expect(finishSchool(sim.state)?.gained).toBe(1);
  expect(readSchool()).toMatchObject({xp:10_000_000,bestWave:12});
});

it('migrates XP and restores three independent presets, preferences and their active slot', async () => {
  data.set(SCHOOL,JSON.stringify({schemaVersion:1,xp:25}));
  const profile = readSchool()!;
  profile.active = 1;
  profile.effects = false;
  profile.presets[1] = {skills:['pursuit','flow'],augment:'lunge',weapon:'sun',charm:'coal'};
  expect(writeSchool(profile)).toBe(true);
  const raw = portable();
  data.clear();
  await importProfile(raw,'rules');
  expect(readSchool()).toEqual(profile);
  expect(readSchool()!.presets[2]).toEqual(starter());
  const future = '{"schemaVersion":3,"xp":80}';
  data.set(SCHOOL,future);
  await expect(importProfile(raw,'rules')).rejects.toThrow();
  expect(data.get(SCHOOL)).toBe(future);
});

it('rejects stale edits, bad gear, locked sets, missing skill parents and overspending', () => {
  expect(writeSchool({...fresh(),xp:25})).toBe(true);
  expect(writeSchool(fresh(),fresh())).toBe(false);
  expect(readSchool()?.xp).toBe(25);
  for (const patch of [
    {charm:'coal'}, {weapon:'cord'}, {weapon:'constructor'}, {skills:['flow']},
    {skills:['anchor','focus','pursuit']}, {augment:'cyclone'}, {skills:null},
  ]) {
    const p = fresh();
    Object.assign(p.presets[1],patch);
    expect(migrate(p)).toBeNull();
  }
  vi.stubGlobal('localStorage',{getItem:() => null, setItem:() => {throw Error('quota');}});
  expect(writeSchool(fresh())).toBe(false);
});
