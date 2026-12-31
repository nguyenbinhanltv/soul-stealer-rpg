import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { Encounter } from '../../server/world/encounter';
import { HuntRoom } from '../../server/world/huntRoom';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { HZ, key, unpack } from '../../src/world/protocol';
import { camps, distance, origin, safe, stones } from '../../src/world/shore';
import type { Fighter } from '../../src/world/hits';
import { Zone, type Mob } from '../../src/world/zone';
import { Reactions, separate, fallen, fallTime } from '../../src/world/reactions';

function fight(enabled = true) {
  const z = new Zone('shore', 'field', enabled);
  z.mobs.clear();
  const m = z.spawn('husk', camps[0]);
  const p = z.join('a', freshHero('An'), { x: m.x, z: m.z - 1.1 });
  Object.assign(p, { auto: false, lastInput: z.t, face: 0 });
  p.input.keys = key.slash;
  return { z, m, p };
}

/** What the page of this one is told about that foe. */
const shown = (z: Zone, p: Fighter, m: Mob) => new Interest().frame(z, p, 0).actors.map(unpack).find(a => a.id === m.id);
const felled = (z: Zone) => z.events.filter(e => e.type === 'death').map(e => e.amount);

it.each([false, true])('shows light contact in every area and does not freeze the AI (%s)', enabled => {
  const { z, m, p } = fight(enabled);
  for (let i = 0; i < 50 && m.hp === m.max; ++i) z.step();
  expect(m.hp).toBeLessThan(m.max);
  expect(shown(z, p, m)?.anim).toBe('hurt');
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

it.each([false, true])('retires a kill once without delaying rewards, never animating a despawn as a kill (%s)', enabled => {
  const {z,m}=fight(enabled);
  m.hp=1;
  for(let i=0;i<50&&m.hp;i++)z.step();
  expect(z.visible(m)).toBe(false);
  expect(felled(z)).toEqual([Number(m.id.slice(1))]);
  expect(z.settlements).toHaveLength(1);
});

it('burns away without coming back, sooner with less motion, and stays for no longer than a second unless he is a guardian', () => {
  for (const kind of ['husk','wisp','brute','warden'] as const)
    for (const calm of [false,true]) {
      const all = Array.from({length:180}, (_,i) => fallen(i/60,kind,calm)?.dissolve ?? 1);
      expect(all[0]).toBe(0);
      expect(all.every((d,i) => !i || d >= all[i-1])).toBe(true);
      expect(fallen(fallTime(kind,calm),kind,calm)).toBeUndefined();
      expect(fallTime(kind,calm)).toBeLessThanOrEqual(calm ? 0.25 : kind === 'warden' ? 2 : 1);
    }
});

it('lets nothing in the region depend on a flinch', () => {
  const run = (flinches: boolean) => {
    const {z,m,p} = fight(false);
    let seen = 0;
    if (!flinches) z.reactions.contact = () => undefined;
    Object.assign(m,{hp:4000,max:4000});
    const all = Array.from({length:20*HZ}, () => {
      Object.assign(p,{hp:p.max,lastInput:z.t});
      z.step();
      if (shown(z,p,m)?.anim === 'hurt') seen++;
      return [m.x,m.z,m.hp,m.anim,m.until,m.warn,m.next,m.target,p.x,p.z,p.hp,p.anim,p.until];
    });
    return {all,seen};
  };
  const [with_,without] = [run(true),run(false)];
  expect(with_.all).toEqual(without.all);
  expect(with_.seen).toBeGreaterThan(0);
  expect(without.seen).toBe(0);
  // However fast he is struck, he looks like himself for most of the time.
  expect(with_.seen / (20*HZ)).toBeLessThan(0.2);
});

it('never takes a foe out of what he is busy with to show that he was struck', () => {
  const {z,m,p} = fight(false);
  for (const anim of ['fall','get_up','stagger','spawn','cleave']) {
    const fresh = z.spawn('husk', m);
    Object.assign(fresh,{anim,until:z.t+30});
    expect(z.reactions.contact(fresh,[{from:p,power:1}],z.t)?.anim).toBe('hurt');
    expect(shown(z,p,fresh)).toMatchObject({anim,until:z.t+30});
  }
  z.reactions.contact(m,[{from:p,power:1}],z.t);
  expect(shown(z,p,m)?.anim).toBe('hurt');
  Object.assign(m,{anim:'cleave_windup',warn:z.t+30,until:z.t+30});
  expect(shown(z,p,m)).toMatchObject({anim:'cleave_windup',warn:z.t+30});
});

it('tells everybody who sees it once who fell, and nobody that a foe fell who did not', () => {
  const {z,m,p} = fight(false);
  const other = z.join('b', freshHero('Lan'), { x: m.x + 2, z: m.z - 1.1 });
  const pages = [p,other].map(who => ({ who, page: new Interest(), told: [] as unknown[] }));
  m.hp = 1;
  for (let i = 0; i < 90; i++) {
    z.events.length = 0;
    z.step();
    for (const { who, page, told } of pages) told.push(...page.frame(z, who, 0).events.filter(e => e.type === 'death').map(e => e.amount));
  }
  for (const { told } of pages) expect(told).toEqual([Number(m.id.slice(1))]);
});

it('shows it in a dungeon and on a hunt as well, where no blow makes a small foe reel', () => {
  const members = ['a'];
  const rooms = [
    new Encounter({ id: randomUUID(), seed: 4, v: 1, kind: 'kiln', step: 0, hard: false, members, expires: Date.now() + 1e8 }, 0),
    new HuntRoom({ id: randomUUID(), grade: 1, number: 1, members }, 0),
  ];
  for (const { zone: z } of rooms) {
    // Nothing stands under the shield of a guardian here.
    z.challenge!.damage = (m, hits) => Math.min(m.hp, hits.reduce((sum, h) => sum + h.power, 0));
    const p = z.join('a', freshHero('An'));
    z.step();
    const m = z.spawn('husk', { x: p.x, z: p.z + 1 });
    Object.assign(m,{hp:60,max:60,anim:'idle',until:0,warn:0});
    z.hit(m,p,5,'crush',false,undefined,true);
    z['resolve'](m,z.hits.get(m)!);
    expect(m.hp).toBe(55);
    expect(shown(z,p,m)?.anim).toBe('hurt');
    expect(z.reactions.stunned(m,z.t,z.area,z.winter,z.iceOpen)).toBe(false);
    z.events.length = 0;
    z.hit(m,p,500);
    z['resolve'](m,z.hits.get(m)!);
    expect(felled(z)).toEqual([Number(m.id.slice(1))]);
  }
});
