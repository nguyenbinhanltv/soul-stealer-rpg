import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero, grant } from '../../src/world/build';
import { HZ, key } from '../../src/world/protocol';
import { offset, origin, places } from '../../src/world/shore';
import { telegraph, threatened, windup } from '../../src/world/telegraph';
import { Zone } from '../../src/world/zone';
import { decodeFrame, encodeFrame } from '../../src/world/wire';

function arena(n = 1, on = true) {
  const z = new Zone('shore', 'opening', on);
  z.mobs.clear();
  const members = Array.from({length:n}, (_, i) => {
    const p = z.join('p'+i, freshHero('Bình'), offset(places.boss, i * 2 * Math.PI / n, 2));
    p.auto = false;
    return p;
  });
  const absent = z.join('absent', freshHero('Khách'), places.boss);
  absent.session = false;
  const down = z.join('down', freshHero('Gục'), places.boss);
  down.hp = 0;
  down.dead = 30 * HZ;
  expect(z.summon('p0')).toBe(true);
  const w = [...z.mobs.values()].find(m => m.kind === 'warden')!;
  return {z, w, members, p:members[0]};
}
it('locks health at the bell to nearby living sessions and preserves an in-flight fight', () => {
  expect(arena(4,false).w.max).toBe(4600);
  for (const n of [1,4,8,20]) {
    const {z,w,p} = arena(n);
    expect(w.max).toBe(4600 + 4100 * (n-1));
    expect(w.hp).toBe(w.max);
    expect(z.wardenInfo(p.id)).toMatchObject({count:n, entrants:n, phase:1});
    const stream = new Interest();
    stream.frame(z,p,0);
    w.hp -= 10;
    const wire = encodeFrame(stream.frame(z,p,0));
    if (typeof wire === 'string') throw Error('Expected a binary frame');
    expect(decodeFrame(wire).motion.some(m => m[4] === w.hp)).toBe(true);
    Object.assign(p, origin);
    const late = z.join('late', freshHero('Lam'), offset(places.boss,0,1));
    z.step();
    expect(z.wardenInfo(late.id)).toMatchObject({entrants:n, joined:true, untouched:false});
    expect(w.hp).toBe(w.max-10);
    const saved = z.snapshot();
    expect(Zone.resume(saved,z.t,true).wardenInfo(late.id)).toMatchObject({entrants:n, phase:1});
    const old = Zone.resume(saved,z.t,false);
    expect(old.wardenInfo(late.id)).not.toHaveProperty('phase');
  }
});
it('teaches two complete fans, then a new radial blow with its own shape and a real opening', () => {
  const {z,w,p} = arena();
  w.hp = Math.floor(w.max*0.4);
  const start = () => {
    for (let i = 0; !w.warn && i < 400; i++) z.step();
    expect(w.warn).toBeGreaterThan(z.t);
    return telegraph(w,p,w.warn - z.t,true);
  };
  p.immune = 1000;
  for (let i=0;i<2;i++) {
    expect(start()).toMatchObject({shape:'sector', radius:5, duration:59/HZ, time:0});
    expect(w.warn-z.t).toBe(59);
    for (const r of [0.01,2,4.99,5,5.01]) expect(threatened(w,offset(w,w.face,r),false)).toBe(r<=5);
    expect(threatened(w,offset(w,w.face+Math.PI,2),false)).toBe(false);
    while (w.warn) z.step();
  }
  expect(start()).toMatchObject({shape:'circle', radius:4, duration:68/HZ, x:w.x, z:w.z});
  expect(z.wardenInfo(p.id)).toMatchObject({phase:2, move:'ring'});
  expect(threatened(w,offset(w,w.face+Math.PI,3.99),false)).toBe(true);
  expect(threatened(w,offset(w,w.face,4.01),false)).toBe(false);
  const prior = Zone.resume(z.snapshot(),z.t,false);
  expect([...prior.mobs.values()].find(m => m.kind === 'warden')!.warn).toBe(0);
  while (w.warn) z.step();
  expect(z.wardenInfo(p.id)).toMatchObject({opening:198});
  const x = w.x, y = w.z;
  Object.assign(p, offset(w,0,7));
  for (let i=0;i<197;i++) z.step();
  expect([w.x,w.z,w.warn]).toEqual([x,y,0]);
  expect(windup('warden')).toBe(40);
  expect(windup('husk')).toBe(40);
});
it('sends a useful cause on the fatal tick only to the fallen fighter and clears it on return', () => {
  const {z,w,p} = arena();
  p.hp = 1;
  for (let i=0;i<200 && p.hp;i++) z.step();
  expect(p.hp).toBe(0);
  const f = new Interest().frame(z,p,0);
  expect(f.fallen).toBe('Thạch Vệ · Quét rộng · Lướt qua mép quạt');
  expect(w.warn).toBe(0);
  z.t = p.dead;
  expect(z.respawn(p,false)).toBe(true);
  expect(new Interest().frame(z,p,0).fallen).toBeUndefined();
});
it('keeps the old distinction and earns the second version only by a new clean kill', () => {
  const {z,p,w} = arena();
  p.hero.quests.push('warden-clean');
  w.hp = w.max = 10;
  p.input.keys = key.slash;
  p.lastInput = z.t;
  for (let i=0;i<30;i++) z.step();
  const reward = z.settlements[0].grants[p.id];
  expect(reward).toMatchObject({kind:'boss', untouched:true, cleanVersion:2});
  grant(p.hero,reward,() => 0.99);
  expect(p.hero.quests).toContain('warden-clean');
  expect(p.hero.quests).toContain('warden-clean-v2');
  expect([p.hero.xp,p.hero.ash]).toEqual([60,12]);
});

it.each([1,4,8,20])('keeps the preview bell fight in its target band with %i participating swordsmen', n => {
  const {z,w,members} = arena(n);
  for (const p of members) {
    p.auto = true;
    p.latency = 3; // 50 ms one way in ticks
  }
  let fans = 0, rings = 0, last = 0;
  for (let i=0; i<200*HZ && w.hp; i++) {
    for (const p of members) {
      p.lastInput = z.t;
      const respond = w.warn - z.t === 5 && threatened(w,p,false);
      p.input = {x:0,z:0,keys:respond ? key.slash : 0};
    }
    z.step();
    if (w.warn > last) {
      last = w.warn;
      if (w.anim === 'field_quake') rings++;
      else fans++;
    }
    z.events.length = 0;
  }
  console.log({n, hp:w.max, seconds:z.t/HZ, fans, rings, deaths:z.deaths, left:w.hp});
  expect(w.hp).toBe(0);
  expect(fans).toBeGreaterThanOrEqual(2);
  expect(rings).toBeGreaterThan(0);
  expect(z.t/HZ).toBeGreaterThanOrEqual(60);
  expect(z.t/HZ).toBeLessThanOrEqual(180);
  expect(Object.keys(z.settlements.at(-1)!.grants)).toHaveLength(n);
}, 30000);
