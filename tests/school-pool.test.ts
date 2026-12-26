import { it, expect } from 'vitest';
import { createWorld } from '../src/game/world';
import { fireBolt } from '../src/game/hazards';
import { combatPool } from '../src/game/combatPool';
import { sweep } from '../src/game/waves';
import { turnBolts } from '../src/game/turning';

it('never drops live shots, recycles without leaking stale owners or poses', () => {
  const w = createWorld();
  for (let i=0; i<150; i++) fireBolt(w, { id:i }, 'skull', 2, 1, 3, 0, 5, .3, 7);
  const old = w.state.projectiles.slice();
  old.forEach(b=>{ b.spent=true; b.age=3; });
  expect(new Set(old).size).toBe(150);
  sweep(w);
  expect(combatPool(w).shots.length).toBe(128);
  const lastId=w.lastId;
  fireBolt(w,{id:751},'wisp',0,1,1,0,10,.1,8);
  const [shot]=w.state.projectiles;
  expect(old.includes(shot)).toBe(true);
  expect(shot).toMatchObject({id:lastId+1,ownerId:751,spent:false,age:0,kind:'wisp',pz:1,damage:8});
  turnBolts(w,0,20,Math.PI);
  expect(w.state.returned).toHaveLength(1);
  expect(w.state.projectiles).toHaveLength(0);
  expect(combatPool(w).shots).toHaveLength(128);
});
