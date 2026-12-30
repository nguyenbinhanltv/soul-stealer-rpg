import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { key, unpack } from '../../src/world/protocol';
import { camps, distance, origin, safe, stones } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { Reactions, separate, fallen } from '../../src/world/reactions';

function fight(enabled = true) {
  const z = new Zone('shore', 'field', enabled);
  z.mobs.clear();
  const m = z.spawn('husk', camps[0]);
  const p = z.join('a', freshHero('An'), { x: m.x, z: m.z - 1.1 });
  Object.assign(p, { auto: false, lastInput: z.t, face: 0 });
  p.input.keys = key.slash;
  return { z, m, p };
}

it.each([false, true])('only shows light contact in a selected area and does not freeze the AI (%s)', enabled => {
  const { z, m, p } = fight(enabled);
  for (let i = 0; i < 50 && m.hp === m.max; ++i) z.step();
  expect(m.hp).toBeLessThan(m.max);
  const foe = new Interest().frame(z, p, 0).actors.map(unpack).find(a => a.id === m.id)!;
  expect(foe.anim === 'hurt').toBe(enabled);
  expect(m.until).toBeLessThanOrEqual(z.t);
  m.next = z.t;
  z.step();
  expect(m.warn).toBeGreaterThan(z.t);
  const warning = new Interest().frame(z, p, 0).actors.map(unpack).find(a => a.id === m.id)!;
  expect(warning.anim).toContain('windup');
});

it('limits control per target, not per player, and chooses the same heavy blow in either order', () => {
  const counts = [1, 4, 20].map(size => {
    const { m, p } = fight();
    const reactions = new Reactions();
    const heavy = Array.from({ length: size }, (_, i) => ({ from: { ...p, id: 'p' + i }, heavy: true, power: 2 }));
    let locked = 0;
    for (let t = 0; t < 920; t++) {
      reactions.contact(m, heavy, t);
      if (reactions.at(m, t)?.anim === 'stagger') locked++;
    }
    return locked;
  });
  expect(counts).toEqual([140, 140, 140]);
  const { m, p } = fight();
  const a = { from: p, power: 1, heavy: true };
  const b = { from: { ...p, id: 'b', x: m.x + 2 }, power: 1, heavy: true };
  expect(new Reactions().contact(m, [a,b], 4)).toEqual(new Reactions().contact(m, [b,a], 4));
  const r = new Reactions();
  r.contact(m,[a],10);
  expect(r.at(m,23)?.anim).toBe('stagger');
  expect(r.at(m,24)).toBeUndefined();
  expect(r.contact(m,[a],101)).toBeUndefined();
  expect(r.contact(m,[a],102)).toBeDefined();
  const chain = new Reactions();
  chain.contact(m,[{ from:p, power:10 }],1);
  expect(chain.contact(m,[a],44)?.anim).toBe('stagger');
  expect(chain.contact(m,[a],50)).toBeUndefined();
});

it('takes whoever is shaken along, but not out of the reach of the next blow', () => {
  const { m, p } = fight(), r = new Reactions(), from = m.z;
  r.contact(m, [{ from: p, power: 1, heavy: true }], 0);
  const way = Array.from({ length: 14 }, (_, t) => (r.stunned(m, t + 1, 'shore', false, true), m.z - from));
  expect(way[0]).toBeCloseTo(0.06);
  expect(way.at(-1)).toBeCloseTo(0.12);
});

it('keeps telegraphs still and never pushes a guardian, gate or practice dummy', () => {
  const { z, m, p } = fight();
  const r = new Reactions();
  m.warn = 10;
  const fixed = [m,...(['gate','warden','dummy'] as const).map(k => z.spawn(k, m))];
  for (const a of fixed) expect(r.contact(a,[{ from:p,power:30,heavy:true }],1)).toBeUndefined();
  expect(m.warn).toBe(10);
});

it('separates a pile deterministically, keeping rocks and the refuge solid', () => {
  const run = (reverse: boolean) => {
    const {z,m} = fight();
    const b = z.spawn('husk',m);
    m.target=b.target='a';
    for (let i=0;i<14;i++) separate(reverse ? [m,b] : [b,m], [], 'shore',false,true);
    expect(distance(m,b)).toBeGreaterThan(0.58);
    Object.assign(m,{x:origin.x,z:origin.z-24.02});Object.assign(b,{x:m.x,z:m.z-0.1});
    separate([m,b], [],'shore',false,true);
    expect(safe(m)).toBe(false);
    Object.assign(m,{x:stones[0].x+2.12,z:stones[0].z});Object.assign(b,{x:m.x+0.1,z:m.z});
    separate([b,m], [],'shore',false,true);
    expect(distance(m,stones[0])).toBeGreaterThanOrEqual(2.099);
    return [m.x,b.x];
  };
  expect(run(false)).toEqual(run(true));
});

it('retires a kill once without delaying rewards, never animating a despawn as a kill', () => {
  const {z,m}=fight();
  m.hp=1;
  for(let i=0;i<50&&m.hp;i++)z.step();
  expect(z.visible(m)).toBe(false);
  expect(z.events.filter(e=>e.type==='death').map(e=>e.amount)).toEqual([Number(m.id.slice(1))]);
  expect(z.settlements).toHaveLength(1);
  expect(fallen(0.3,false)?.dissolve).toBeGreaterThan(0);
  expect(fallen(0.3,true)).toBeUndefined();
  expect(fallen(0.65,false)).toBeUndefined();
});
