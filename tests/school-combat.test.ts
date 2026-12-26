import { expect, it } from 'vitest';
import { starter } from '../src/game/schoolBuild';
import { setAction } from '../src/game/vitals';
import { Field, only } from './field';

function training(){
  const f=new Field();
  f.sim.debug.school(starter(),true);
  f.sheathe();
  f.state.player.home=false;
  return f;
}

it('links a pressed dash follow-up to the directional third clip and consumes it once',()=>{
  const f=training();
  f.tap({dash:true,moveX:1});
  f.run(.1);
  f.tap({slash:true});
  const cuts=only(f.run(.4,{moveX:1}),'slash');
  expect(cuts).toMatchObject([{combo:2,form:'thrust'}]);
  expect(f.state.school?.finishers).toBe(1);
  expect(f.state.school?.followUntil).toBe(-1);
});

it('uses exactly five grace ticks after combo expiry',()=>{
  for (const wait of [0,4,5]){
    const f=training();
    Object.assign(f.state.player,{comboLeft:1/60,nextCombo:1});
    f.run(wait/60);
    expect(only(f.tap({slash:true}),'slash')[0].combo).toBe(wait<5?1:0);
  }
});

it.each(['dash','volley'] as const)('buffers %s through impact without repeating damage',action=>{
  const f=training();
  f.state.blades.forEach(b=>b.phase='orbit');
  const enemy=f.enemy('husk',0,1.25);
  Object.assign(enemy,{anim:'idle',hp:999,cooldown:9});
  f.tap({slash:true});
  f.tap({[action]:true});
  expect(f.state.player.action).toBe('slash');
  const events=f.run(.22);
  expect(only(events,'hit').filter(e=>e.source==='katana')).toHaveLength(1);
  expect(f.state.school?.cancels).toBe(1);
  f.run(2);
  expect(f.state.player.action).not.toBe('cast');
  expect(f.state.player.action).not.toBe('dash');
});

it('releases stagger naturally and expires stale requests',()=>{
  const f=training();
  setAction(f.state.player,'hurt',.3);
  f.tap({dash:true,volley:true,slash:true});
  f.run(.1);
  expect(f.state.player.action).toBe('hurt');
  f.run(.3);
  expect(f.state.player.action).toBe('idle');
  expect(f.state.player.dashCooldownLeft).toBe(0);
});
