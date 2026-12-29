import { expect, it } from 'vitest';
import { RegionalLoad } from '../../server/world/load';
import { gateDamage, gateRank, player, recentCredit, resolveHits, type Contribution, type Marks } from '../../src/world/hits';
import { bladeTier, freshHero, grant } from '../../src/world/build';
import { key } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import { distance, places } from '../../src/world/shore';
import { spoken } from './spoken';

it('advances the two swords on alternate twelve-soul milestones and caps each at tier III', () => {
  expect([0, 11, 12, 23, 24, 36, 47, 48, 501].map((n) => [bladeTier(n, 0), bladeTier(n, 1)])).toEqual([
    [1, 1],
    [1, 1],
    [2, 1],
    [2, 1],
    [2, 2],
    [3, 2],
    [3, 2],
    [3, 3],
    [3, 3],
  ]);
});

it('shows individual gate progress, expires it after inactivity and distinguishes a partial reward', () => {
  const z = new Zone('shore', 'contribution');
  const g = z.gate;
  g.phase = 'fight';
  g.end = 100 + 240 * 60;
  g.layer = 1;
  z.t = 100;
  gateDamage(g.marks, 'A', z.t, 100, 1, 10000, 50, false);
  expect(z.gateInfo('A')).toMatchObject({ credit: 1, creditLeft: 45, recorded: true });
  expect(z.gateInfo('B')).toMatchObject({ credit: 0 });
  z.t += 600;
  expect(z.gateInfo('A').recorded).toBeFalsy();
  z.t += 2101;
  expect(z.gateInfo('A').creditLeft).toBe(0);
  gateDamage(g.marks, 'A', z.t, 100, 1, 10000, 50, false);
  expect(z.gateInfo('A')).toMatchObject({ credit: 2, creditLeft: 45, recorded: true });
  const hero = freshHero('An');
  const receipt = grant(hero, { source: 'gate1', kind: 'late' }, () => 0);
  expect(spoken(receipt)).toMatch(/Quỷ Môn.*3 nhịp.*20 XP.*4 tro/);
  expect(hero).toMatchObject({ xp: 20, ash: 4, seals: 0 });
});

it('counts cumulative gate damage by event-relative ten second window, never mixing layers', () => {
  const marks: Record<string, Marks> = {};
  const strike = (tick: number, layer = 1, cracked = false) => gateDamage(marks, 'A', tick, 497, layer, 10000, 25, cracked);
  strike(590);
  expect(marks.A.beats).toEqual([]);
  strike(610);
  expect(marks.A.beats).toEqual([0]);
  strike(1100);
  strike(1200, 2);
  expect(marks.A.beats).toEqual([0]);
  strike(1220, 2);
  strike(1700, 3, true);
  expect(marks.A.beats).toEqual([0, 1, 2]);
  expect(gateRank(marks.A, 1700)).toBe('gate');
  expect(gateRank(marks.A, 4500)).toBeUndefined();
});

it('locks gate HP by connected swordsmen at the start of each layer and caps scaling at twenty', () => {
  const z = new Zone('shore', 'layers');
  const join = (id: string) => {
    const p = z.join(id, freshHero(id), { ...places.gate, z: places.gate.z - 1.5 });
    p.auto = false;
    return p;
  };
  const a = join('a'),
    b = join('b');
  join('disconnected').session = false;
  const outside = join('outside');
  outside.x += 23;
  z.step();
  z.t = z.gate.end - 1;
  z.step();
  expect(z.gate).toMatchObject({ layer: 1, hp: 4200, max: 4200 });
  b.session = false;
  z.step();
  expect(z.gate.max).toBe(4200);
  function breakLayer() {
    z.gate.hp = z.gateMob!.hp = 1;
    z.gate.broken = true;
    a.auto = true;
    const layer = z.gate.layer;
    for (let i = 0; i < 60 && z.gate.layer === layer; i++) {
      a.lastInput = z.t;
      z.step();
    }
    a.auto = false;
  }
  breakLayer();
  expect(z.gate).toMatchObject({ layer: 2, max: 2100 });
  for (let i = 0; i < 23; i++) join('late' + i);
  expect(z.gate.max).toBe(2100);
  breakLayer();
  expect(z.gate).toMatchObject({ layer: 3, max: 42000 });
});

it('preserves a gate, contribution and defeated spawns when restarting on an irregular tick', () => {
  const z = new Zone('shore', 'continuity'),
    p = z.join('A', freshHero('Điệp'), places.gate);
  p.lastActive = 0;
  for (let i = 0; i < 1029; i++) {
    p.input.keys = key.slash;
    p.lastInput = z.t;
    z.step();
    z.events.length = 0;
  }
  expect(z.gate.phase).toBe('fight');
  const enemy = [...z.mobs.values()].find((m) => m.kind === 'husk' && !m.child)!;
  enemy.hp = 0;
  enemy.respawn = z.t + 1000;
  const saved = z.snapshot();
  const restored = Zone.resume(saved, z.t + 17);
  expect(restored.gate.id).toBe(z.gate.id);
  expect(restored.gate.marks).toEqual(z.gate.marks);
  expect(restored.gateMob?.hp).toBe(z.gateMob?.hp);
  expect(restored.mobs.get(enemy.id)?.hp).toBe(0);
  restored.t = enemy.respawn - 1;
  restored.step();
  expect(restored.mobs.get(enemy.id)?.hp).toBe(enemy.max);
  expect(restored.mobs.get(enemy.id)?.born).toBe(restored.t);
  expect(restored.mobs.get(enemy.id)?.credit).toEqual({});
});

it('does not generate indefinite activity from a held direction or auto mode', () => {
  const z = new Zone('shore', 'held'),
    p = z.join('A', freshHero('Bảo'));
  for (let i = 0; i < 1200; i++) {
    p.input = { x: 1, z: 0, keys: 0 };
    p.lastInput = z.t;
    z.step();
  }
  expect(distance(p, places.dock)).toBeGreaterThan(20);
  expect(z.t - p.lastActive).toBeGreaterThan(900);
  p.input = { x: 0, z: -1, keys: 0 };
  z.step();
  expect(p.lastActive).toBe(z.t);
});

it('throttles after five continuous minutes and waits for a sustained recovery', () => {
  const pressure = new RegionalLoad();
  expect(pressure.observe(0, 0.8, 9, 4)).toBe(false);
  expect(pressure.observe(299999, 0.8, 9, 4)).toBe(false);
  expect(pressure.observe(300000, 0.6, 9, 4)).toBe(false);
  pressure.observe(301000, 0.6, 15, 1);
  expect(pressure.observe(601000, 0.6, 15, 1)).toBe(true);
  expect(pressure.observe(602000, 0.6, 9, 1)).toBe(true);
  expect(pressure.observe(632000, 0.6, 9, 1)).toBe(false);
});

it('expires damage, support and family credit individually even when another hit lands later', () => {
  const a = player('A', freshHero('Mai'));
  const credits: Record<string, Contribution> = {};
  a.lastActive = 1;
  resolveHits(60, [{ from: a, power: 11, family: 'pierce', support: true }], credits, 1);
  a.lastActive = 899;
  resolveHits(49, [{ from: a, power: 2 }], credits, 899);
  expect(recentCredit(credits.A, 901)).toMatchObject({ damage: 13, defended: true, family: 'pierce' });
  expect(recentCredit(credits.A, 902)).toMatchObject({ damage: 2, defended: false, family: undefined });
  resolveHits(47, [{ from: a, power: 4, family: 'slash' }], credits, 1000);
  expect(recentCredit(credits.A, 1000)).toMatchObject({ damage: 6, defended: false, family: 'slash' });
  expect(recentCredit(credits.A, 1901)).toMatchObject({ damage: 0, defended: false, family: undefined });
});

it('keeps the player’s auto-slash choice through defeat and reviving', () => {
  const z = new Zone('shore', 'revive'),
    p = z.join('A', freshHero('Tiêu'));
  p.auto = false;
  p.hp = 0;
  p.dead = 1;
  z.t = 1;
  expect(z.respawn(p, false)).toBe(true);
  expect(p.auto).toBe(false);
});

it.each([
  [3, 30, true],
  [3, 1, false],
  [2, 30, false],
] as const)('checks the held third cut at combo %s with %s poise', (combo, poise, held) => {
  const z = new Zone('shore', 'windup'),
    p = z.join('An', freshHero('An'));
  const foe = [...z.mobs.values()].find((m) => m.kind === 'husk')!;
  z.mobs.clear();
  z.mobs.set(foe.id, foe);
  Object.assign(p, {
    x: foe.x,
    z: foe.z + 1,
    auto: false,
    combo,
    poise,
    hitAt: 6,
    until: 14,
    power: 15,
    attackFace: Math.PI,
    anim: 'slash_' + combo,
  });
  Object.assign(foe, { target: p.id, face: 0, radius: 3, warn: 1 });
  z.step();
  expect(p.hp).toBeLessThan(p.max);
  expect(p.poise).toBeLessThan(poise);
  expect(p.anim).toBe(held ? 'slash_3' : 'hurt');
  expect(p.hitAt).toBe(held ? 6 : 0);
  const left = p.poise;
  z.mobs.clear();
  while (z.t < p.recoverAt - 1) z.step();
  expect(p.poise).toBe(left);
  z.step();
  expect(p.poise).toBe(left + 0.5);
});
