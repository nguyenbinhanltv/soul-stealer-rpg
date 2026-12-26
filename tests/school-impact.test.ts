import { expect, it } from 'vitest';
import { Feeling } from '../src/engine/feel';
import { cueFor } from '../src/audio/cues';
import { starter } from '../src/game/schoolBuild';
import { Field, only } from './field';

it.each([true,false])('keeps one accent, hitstop and the same collision volume with ink=%s',effects=>{
  const f=new Field();
  f.sim.debug.school(starter(),effects);
  f.sheathe();
  Object.assign(f.state.player,{x:0,z:0,home:false,facing:0});
  for(const x of [-.3,.3]){
    const foe=f.enemy('husk',x,1.4);
    Object.assign(foe,{anim:'stagger',animDuration:5,hp:500,facing:0});
  }
  f.tap({slash:true});
  const hits=only(f.run(.25),'hit').filter(e=>e.source==='katana');
  expect(hits).toHaveLength(2);
  const accents=hits.filter(e=>e.technique);
  expect(accents).toHaveLength(1);
  expect(accents[0].technique).toBe('backstab');
  expect(new Feeling().of(accents[0])).toMatchObject({stop:.065,shake:.18});
  expect(cueFor(accents[0])).toMatchObject({sound:'crit',rate:.78});
  expect(f.state.contact.range).toBeGreaterThan(2);
  expect(f.state.contact.tick).toBeGreaterThan(0);
});
