import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { key, HZ } from '../../src/world/protocol';
import { camps, distance, offset, origin } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { boons, packRole, trailHint } from '../../src/world/huntingGrounds';
import { shown } from './spoken';

function around(i: number, on = true, d = 2) {
  const z = new Zone('shore','bamboo',on);
  const p = z.join('one',freshHero('Mơ'),offset(camps[i],0,d));
  p.auto = false;
  const pack = [...z.mobs.values()].filter(m => !m.extras && distance(m.home,camps[i])<8);
  expect(pack).toHaveLength(4);
  return {z,p,pack};
}
it.each([2,6])('one leader covers its regular pack at camp %i, never itself or a reserve', i => {
  const {z,p,pack} = around(i);
  const [leader,guard] = pack;
  expect(pack.map(m=>packRole(m))).toEqual(['leader','','','']);
  expect(z.guarded(guard)).toBe(true);
  expect(z.guarded(leader)).toBe(false);
  expect(z.guarded({...guard,extras:true})).toBe(false);
  const rows = new Interest().frame(z,p,0).actors;
  expect(rows.find(a=>a[0]===leader.id)?.[10]).toBe('leader');
  expect(rows.find(a=>a[0]===guard.id)?.[10]).toBe('covered');
  Object.assign(guard,offset(leader,0,4.81));
  expect(z.guarded(guard)).toBe(false);
  Object.assign(guard,guard.home);
  leader.hp=0;
  expect(z.guarded(guard)).toBe(false);
  const old = around(i,false);
  expect(old.z.guarded(old.pack[1])).toBe(false);
  expect(shown(trailHint(i))).toContain('Hộ Hồn');
});
it('applies the advertised 35% damage, breaking cover when the leader falls', () => {
  const damage = (on:boolean) => {
    const {z,p,pack:[leader,m,...rest]} = around(2,on);
    rest.forEach(x => x.hp = 0);
    Object.assign(leader,offset(m,Math.PI,4));
    leader.next = 999;
    Object.assign(p,offset(m,0,1.5));
    p.face = Math.PI;
    p.input.keys = key.slash;
    for (let i=0;i<22;i++) {
      p.lastInput = z.t;
      Object.assign(leader,offset(m,Math.PI,4));
      z.step();
    }
    return m.max - m.hp;
  };
  expect(damage(false)).toBeGreaterThan(1);
  expect(damage(true)).toBe(Math.round(damage(false)*0.35));
});
it.each([3,7])('can skirt the ambush at camp %i or deliberately spring it once, with no instant hit', i => {
  const {z,p,pack} = around(i,true,8.2);
  const hidden = pack.filter(m => !z.visible(m));
  expect(hidden).toHaveLength(2);
  z.step();
  expect(z.activeCamps).toContain(i);
  expect(hidden.every(m => !z.visible(m))).toBe(true);
  Object.assign(p,offset(camps[i],0,6));
  z.step();
  const first = hidden[0].until;
  expect(first-z.t).toBeGreaterThanOrEqual(HZ);
  expect(hidden.every(m => z.visible(m) && m.anim === 'spawn' && !m.warn)).toBe(true);
  Object.assign(p,origin);
  z.step();
  expect(hidden[0].until).toBe(first);
  const resumed = Zone.resume(z.snapshot(),z.t,true);
  expect(resumed.visible(resumed.mobs.get(hidden[0].id)!)).toBe(true);
  const old = around(i,false);
  expect(old.pack.filter(m=>old.z.visible(m))).toHaveLength(4);
  expect(shown(trailHint(i))).toContain('phục kích');
});
it('grants a fifty second defensive blessing by staying off the road, does not refresh passively or persist it', () => {
  for (const mark of boons) {
    const z = new Zone('shore','blessing',true);
    z.mobs.clear();
    const p = z.join('one',freshHero('Mơ'),mark);
    p.auto=false;
    const stream = new Interest();
    const frame = () => stream.frame(z,p,0);
    for (let tick=0; tick<HZ; tick++) z.step();
    expect(frame().blessing).toBe(50);
    expect(JSON.stringify(z.snapshot())).not.toContain('"blessing":');
    expect(p.hero.xp).toBe(0);
    Object.assign(p,camps[0]);
    const m = z.spawn('husk',offset(p,Math.PI,1.5));
    Object.assign(m,{face:0,warn:z.t+6,radius:2.65});
    p.input.keys=key.slash;
    p.lastInput=z.t;
    for(let tick=0;tick<6;tick++) z.step();
    expect(p.souls).toBe(1);
    z.mobs.clear();
    z.t+=50*HZ;
    z.step();
    expect(frame().blessing).toBeUndefined();
    expect(p.hero).not.toHaveProperty('blessing');
  }
});
it('does not steal a returning spawn when a second player arrives', () => {
  const {z,p,pack} = around(7,true,7);
  const m=pack[1];
  m.hp=0; m.respawn=2;
  const other=z.join('two',freshHero('Lan'),m.home);
  z.step();
  z.step();
  expect(m.hp).toBe(0);
  expect(m.respawn).toBe(2+HZ);
  Object.assign(other,origin);
  Object.assign(p,origin);
  while (z.t<2+HZ) z.step();
  expect(m.hp).toBe(m.max);
  expect(z.visible(m)).toBe(false);
  expect(z.settlements).toHaveLength(0);
});

it.each([0, 7])('stages a return at camp %i only for the original pack in preview', i => {
  function killedAfter(on: boolean, kind: string, separation = 0, active = true) {
    const { z, p, pack } = around(i, on, 6);
    const target = pack.find(m => m.kind === kind)!;
    for (const m of pack) if (m !== target) z.mobs.delete(m.id);
    if (separation) {
      const second = z.join('two', freshHero('Lan'), { x: target.home.x + separation, z: target.home.z });
      second.auto = false;
      if (active) second.lastActive = z.t;
    }
    target.hp = 1;
    target.next = 999;
    Object.assign(p, offset(target, 0, 1.5));
    p.face = Math.PI;
    p.input.keys = key.slash;
    while (target.hp && z.t < 30) {
      p.lastInput = z.t;
      z.step();
    }
    expect(target.hp).toBe(0);
    expect(Zone.resume(z.snapshot(), z.t, on).mobs.get(target.id)?.respawn).toBe(target.respawn);
    expect(Zone.resume(z.snapshot(), z.t, false).mobs.get(target.id)?.respawn).toBe(z.t + 75 * HZ);
    return (target.respawn - z.t) / HZ;
  }
  expect(killedAfter(false, 'wisp')).toBe(75);
  expect(killedAfter(false, 'husk')).toBe(75);
  expect(killedAfter(true, 'wisp')).toBe(45);
  expect(killedAfter(true, 'husk')).toBe(75);
  expect(killedAfter(true, 'wisp', 24)).toBe(45);
  expect(killedAfter(true, 'wisp', 30, false)).toBe(45);
  expect(killedAfter(true, 'wisp', 30)).toBe(40);
  expect(killedAfter(true, 'husk', 30)).toBe(70);
  expect(killedAfter(false, 'wisp', 30)).toBe(75);
});

it('omits distant ambushes, announces a nearby one and removes it when sprung', () => {
  const {z, p} = around(3, true, 9);
  const stream = new Interest();
  expect(stream.frame(z, p, 0).ambushes).toEqual([3]);
  Object.assign(p, offset(camps[3], 0, 6));
  z.step();
  expect(stream.frame(z, p, 0).ambushes).toBeUndefined();
  Object.assign(p, origin);
  expect(stream.frame(z, p, 0).ambushes).toBeUndefined();
});
