import { expect, it } from 'vitest';
import { cueDelay, stamp, type Presented } from '../src/engine/combatClock';
import { threats } from '../src/render/vfx/threatPriority';
it('retains tick and order across five catch-up steps', () => {
  const events: Presented[] = [];
  events.push({ type:'windBlow', duration:1 } as Presented);
  stamp(events, 71);
  expect(events[0].presentationTick).toBe(71);
  for (let i=1; i<5; i++) expect(cueDelay(i,5)).toBeGreaterThan(cueDelay(i-1,5));
  expect(cueDelay(4,5)).toBeLessThanOrEqual(.032);
});
it('preserves the marked blow, imminent area and simulation order on overflow', () => {
  const list = Array.from({length:40},(_,id)=>({id, ownerId:id, shape:'circle' as const, x:40-id,z:0,radius:1,time:0,duration:1,width:1,facing:0,halfAngle:1}));
  const selected = threats(list, 1, 0, 0, 28);
  expect(selected.length).toBe(28);
  expect(selected.slice(0,2).map(t=>t.id)).toEqual([1,39]);
  expect(list[0].id).toBe(0);
});
