import { expect, it } from 'vitest';
import { PLAYER } from '../../src/game/config';
import { freshHero, grant } from '../../src/world/build';
import { recordBeat } from '../../src/world/hits';
import { startWalk, steer } from '../../src/world/navigation';
import { gateAdvice, gateReport, outsideCall } from '../../src/world/gate';
import { HZ, key } from '../../src/world/protocol';
import { camps, distance, move, offset, origin, places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { isolated } from './isolated';
import { say } from '../../src/world/say';
import { shown, spoken } from './spoken';

function openGate(on = true, id = 'caller') {
  const z = new Zone('shore','gate',on);
  const p = z.join(id,freshHero('An'),places.gate);
  p.auto = false;
  z.step();
  return {z,p};
}
it('measures each walk with terrain collision at 60 Hz, allowing a few seconds to notice the call', () => {
  const {z,p} = openGate();
  const times = [origin,...camps].map(c => {
    const sample = Array.from({length:24},(_,i) => {
      const a = offset(c,i*Math.PI/12, i ? 4 : 0);
      const walk = startWalk(a,'gate',z,0)!;
      for (let tick=0;tick<60*HZ;tick++) {
        if (distance(a,places.gate) <= 22) return tick/HZ;
        const heading = steer(a,walk,z,tick);
        if ('code' in heading) throw Error(heading.code);
        move(a,heading.x,heading.z,PLAYER.speed/HZ,'shore',false);
      }
      return Infinity;
    }).sort((a,b) => a-b);
    return Number(sample[Math.ceil(sample.length*.95)-1].toFixed(2));
  });
  console.log('p95 to gate, dock then camps',times);
  expect(z.gateInfo(p.id).left).toBeGreaterThanOrEqual(Math.max(...times)+3);
  expect(openGate(false).z.gateInfo('caller').left).toBe(15);
});
function lose(id = 'caller', on = true) {
  const {z} = openGate(on,id);
  z.t = z.gate.end - 1;
  z.step();
  const g = z.gate;
  for (const n of [3,2,1]) {
    recordBeat(g.marks,id,g.end - n*10*HZ,'crush');
    recordBeat(g.marks,'expired',g.end - (50+n*10)*HZ,'slash');
  }
  recordBeat(g.marks,'late',g.end-2);
  z.t = g.end - 1;
  z.step();
  return {z,event:z.settlements[0]};
}
it('pays only current full contributors on a failed preview gate and stores a private outcome per caller', () => {
  const {z,event} = lose();
  expect(event.grants).toEqual({
    caller: {source:'gate/gate/1',kind:'late', consolation:true},
  });
  const h = freshHero('Mai');
  h.quests.push('bamboo');
  const before = structuredClone(h);
  expect(spoken(grant(h,event.grants.caller,()=>0))).toContain('Giữ cổng');
  expect(h).toEqual({...before,xp:20,ash:4});
  expect(z.gateInfo('caller')).toMatchObject({phase:'rest',result:'lost', share:'effort'});
  expect(z.gateInfo('late').share).toBe('missed');
  expect(z.gateInfo('stranger').share).toBe('missed');
  expect(Zone.resume(z.snapshot(),z.t,true).gateInfo('caller').share).toBe('effort');
  expect(Zone.resume(z.snapshot(),z.t,false).gateInfo('caller').share).toBeUndefined();
  expect(lose('caller',false).event.grants).toEqual({});
  z.t += HZ*61;
  expect(z.gateInfo('caller').result).toBe('lost');
  z.t += HZ*180;
  z.step();
  expect(z.gateInfo('caller').result).toBeUndefined();
});
it.skipIf(!process.env.WORLD_TEST_DB)('keeps a consolation idempotent after a database reconnect without win progress', async () => {
  await isolated(async (store,reopen) => {
    const token = await store().create('Lan');
    const one = await store().lookup(token);
    const {event} = lose(one.id);
    await store().settle(event,1);
    await reopen();
    await store().settle(event,2);
    const h = (await store().lookup(token)).hero;
    expect(h).toMatchObject({version:1,xp:20,ash:4,misses:0});
    expect(h.quests).not.toContain('gate');
    expect(h.mastery).toEqual(one.hero.mastery);
    expect(h.journey?.story).toEqual(one.hero.journey?.story);
    expect(h.bag).toEqual(one.hero.bag);
    expect((await store().restoreGate())?.state.result).toBe('lost');
  });
});

it('lets a new arrival see the current call and the correct result without awarding an observer', () => {
  const {z,p} = openGate();
  expect(outsideCall(z.gateInfo('new'))).toBe(true);
  z.t = z.gate.end - 1;
  z.step();
  const g = z.gate;
  expect(outsideCall(z.gateInfo('new'))).toBe(true);
  g.layer = 3;
  g.broken = true;
  g.hp = z.gateMob!.hp = 1;
  for (const age of [22,11,0]) recordBeat(g.marks,p.id,z.t-age*HZ);
  recordBeat(g.marks,'visitor',z.t);
  expect(shown(gateAdvice(z.gateInfo(p.id)))).toContain('Phá Sơn');
  Object.assign(p,offset(places.gate,0,2));
  p.input.keys = key.slash;
  p.lastInput = z.t;
  for (let i=0;i<27;i++) z.step();
  expect(z.gateInfo(p.id).share).toBe('full');
  expect(z.gateInfo('visitor').share).toBe('late');
  expect(shown(gateReport(z.gateInfo('new'), say('plan.experience')))).toContain('Lỡ cổng');
  expect(shown(gateReport(z.gateInfo('visitor'), say('plan.experience')))).toContain('20');
  expect(shown(gateReport(z.gateInfo(p.id), say('plan.experience')))).toContain('60');
  expect(z.settlements).toHaveLength(1);
  expect(z.settlements[0].grants.visitor.kind).toBe('late');
  expect(z.settlements[0].grants.new).toBeUndefined();
  expect(outsideCall(z.gateInfo('new'))).toBe(true);
  z.t += 12 * HZ;
  expect(outsideCall(z.gateInfo('new'))).toBe(false);
  expect(z.gateInfo('new').result).toBe('won');
});
