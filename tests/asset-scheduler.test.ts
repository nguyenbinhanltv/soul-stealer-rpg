import { expect,it } from 'vitest';
import { createSim } from '../src/game/sim';
import { FIGURES } from '../src/render/figures';
import { LATE_MODELS, modelsOf } from '../src/render/late';
import { AssetScheduler, groups } from '../src/engine/AssetScheduler';
it('covers each late asset once and unblocks an encounter independently', () => {
  expect(Object.values(groups).flat().sort()).toEqual([...LATE_MODELS, ...FIGURES.flatMap(modelsOf)].sort());
  const plan = new AssetScheduler();
  const sim = createSim();
  sim.startRun({seed:321});
  sim.debug.spawn('toad',0,0);
  expect(plan.needed(sim.state)).toBe('crowd');
  plan.ready.add('crowd');
  expect(plan.needed(sim.state)).toBeUndefined();
  expect(plan.next(sim.state)).toBe('lords');
});
