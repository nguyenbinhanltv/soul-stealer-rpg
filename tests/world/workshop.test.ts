import { expect, it } from 'vitest';
import { freshHero, craft, resolveHero, grant, type Hero } from '../../src/world/build';
import { features, unlock, journeyCommand, applyField } from '../../src/world/journey';
import {
  applied,
  credit,
  syncBench,
  upgrade,
  lot,
  add,
  usedBy,
  capacity,
  total,
  techniques,
  work,
} from '../../src/world/workshop';
import { places } from '../../src/world/shore';
import { Zone, equip } from '../../src/world/zone';
import { WorldStore } from '../../server/world/store';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
const forge = { ...places.forge, area: 'shore' as const };
function seed(h: Hero, xp = 73200) {
  h.xp = xp;
  h.ash = 10000;
  h.owned.push('sun', 'coal', 'link');
  for (const p of h.presets) {
    p.weapon = 'sun';
    p.charm = 'coal';
  }
  syncBench(h);
  return 'fixture';
}
function setup(xp = 73200) {
  const h = freshHero('Uyển');
  unlock(h, [...features], 0);
  seed(h, xp);
  const b = h.journey!.bench!;
  const run = (arg: string) => journeyCommand(h, forge, 'shop:' + arg, 100);
  const next = (k: string, op = 'raise', tail = '') =>
    run(op + ':' + k + ':' + b.items.find((x) => x.id === k)!.revision + tail);
  return { h, b, run, next };
}
it('pays only previously unissued stone thresholds, across toggles and combat grants', () => {
  const { h, b } = setup(20315);
  expect(b.issued).toBe(191);
  b.spent = 120;
  unlock(h, [], 0);
  h.xp = 20599;
  unlock(h, [...features], 0);
  expect(b.issued - b.spent).toBe(73);
  grant(h, { kind: 'mob', source: 'kill' });
  expect(b.issued - b.spent).toBe(74);
  expect([0, 1200, 1299, 1300, 73200].map(credit)).toEqual([0, 0, 0, 1, 720]);
});
it('uses the nine published prices, independent of the realm cap, with no HP exploit or compound growth', () => {
  const { h, b, next, run } = setup();
  const base = resolveHero(h);
  const p = new Zone('shore', 'abc').join('u', structuredClone(h));
  const hp = p.hp;
  for (let i = 0; i < 4; i++) run('buy:blank:10');
  run('buy:blank:5');
  for (const id of ['sun', 'coal']) {
    for (let n = 1; n <= 9; n++) {
      if (n === 3 && !b.learned) {
        expect(() => next(id)).toThrow(/Học/);
        run('lesson:blank');
      }
      if (n === 9 && !b.proof) {
        expect(() => next(id)).toThrow(/hình nhân/);
        applyField(h, { kind: 'temper', id: 'u', source: 'lesson' });
      }
      next(id);
      expect(b.items.find((i) => i.id === id)!.level).toBe(n);
    }
    expect(() => next(id)).toThrow();
  }
  expect(b.spent).toBe(720);
  expect(h.ash).toBe(10000 - 8640 - 675);
  expect(total(b, 'blank')).toBe(3);
  expect(resolveHero(h).power).toBeCloseTo(base.power * 1.045);
  expect(resolveHero(h).max).toBe(Math.round(base.max * 1.09));
  expect(usedBy(b, 'sun')).toEqual([0, 1, 2]);
  equip(p, h);
  expect(p.hp).toBe(hp);
  for (let t = 0; t < 10; t++) syncBench(h);
  expect(b.items).toHaveLength(2);
  expect(resolveHero(h).power).toBeCloseTo(base.power * 1.045);
  next('sun', 'line', ':1:wide');
  next('sun', 'switch', ':1');
  expect(applied(h).wide).toBe(true);
  craft(h, 'preset-1');
  expect(applied(h).wide).toBe(false);
  unlock(h, ['realm'], 0);
  expect(resolveHero(h)).toEqual(base);
  unlock(h, [...features], 0);
  expect(applied(h).weapon).toBe(9);
});
it('binds stock per output, charges only full batches and never gives tradeable bought ore', () => {
  const { h, b, run } = setup();
  add(b, 'ore', 13, false);
  add(b, 'ore', 7, true);
  add(b, 'reed', 8, false);
  add(b, 'reed', 2, true);
  const clone = structuredClone(h);
  run('make:8:10');
  for (let i = 0; i < 10; i++) work(clone, forge, 'make:8:1', 0);
  expect(clone.journey!.bench).toEqual(b);
  expect(lot(b, 'blank')).toEqual({ free: 6, bound: 4 });
  expect(() => run('make:8:1')).toThrow();
  expect(b.skill[2]).toBe(10);
  run('buy:ore:10');
  expect(lot(b, 'ore')).toEqual({ free: 0, bound: 10 });
  expect(techniques).toHaveLength(12);
  for (const [i, t] of techniques.entries())
    for (const mat of Object.keys(t.cost)) expect(techniques.findIndex((a) => a.id === mat)).toBeLessThan(i);
  expect(() => run('make:8:0')).toThrow();
  expect(() => run('make:8:11')).toThrow();
});
it('uses independent node cooldowns and rejects foreign positions, locked recipes, moved items and protected duplicates', () => {
  const { b, next, h, run } = setup(),
    other = setup();
  const gather = (h: Hero, t: number) => work(h, { ...places.shrine, area: 'shore' }, 'gather:5', t);
  gather(h, 1000);
  gather(other.h, 1000);
  expect(() => gather(h, 2000)).toThrow();
  expect(() => run('gather:5')).toThrow();
  gather(h, 301000);
  expect(b.skill[1]).toBe(2);
  expect(() => run('learn:1:1')).toThrow();
  expect(() => run('make:5:1')).toThrow();
  run('buy:blank:10');
  next('sun', 'copy');
  next('r1', 'equip');
  expect(() => next('r1', 'melt')).toThrow();
  next('sun', 'equip');
  next('r1', 'protect');
  expect(() => next('r1', 'melt')).toThrow();
  next('r1', 'protect');
  next('r1', 'melt');
  expect(total(b, 'blank')).toBe(8);
  expect(() => run('melt:r1:4')).toThrow();
  expect(() => next('sun', 'melt')).toThrow();
  expect(() => run('raise:sun:0')).toThrow();
  expect(upgrade(h, b.items[0]).crystals).toBe(2);
});
it('retains overflow and allows a single claim', () => {
  const { b, next, run } = setup();
  add(b, 'blank', 100, false);
  for (let i = 0; i < capacity - 1; i++) next('sun', 'copy');
  const id = b.waiting[0].id;
  expect(() => run('take:' + id)).toThrow();
  next('r1', 'melt');
  run('take:' + id);
  expect(b.items).toHaveLength(capacity);
  expect(() => run('take:' + id)).toThrow();
});
const url = process.env.WORLD_TEST_DB;
it.skipIf(!url)('one revision, one item debit and one receipt even across restart and stale devices', async () => {
  const suffix = 'forge_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + suffix);
  const dsn = new URL(url!);
  dsn.searchParams.set('options', '-c search_path=' + suffix);
  const make = () =>
    new WorldStore(
      dsn.href,
      (e) => {
        throw e;
      },
      'all',
    );
  let db = make();
  try {
    await db.open();
    const token = await db.create('Mưa'),
      id = (await db.lookup(token)).id;
    await db.command(id, 's', 'seed', 0, (h) => seed(h));
    const buy = (req: string) => db.command(id, req, 'path:shop:buy:blank:1', 1, (h) => work(h, forge, 'buy:blank:1', 0));
    const [ok, stale] = await Promise.allSettled([buy('buy'), buy('other')]);
    expect(ok.status).toBe('fulfilled');
    expect(stale.status).toBe('rejected');
    const raise = () => db.command(id, 'r', 'path:shop:raise:sun:0', 2, (h) => work(h, forge, 'raise:sun:0', 0));
    const result = await raise();
    await db.close();
    db = make();
    await db.open();
    const replay = await raise();
    expect(replay.hero).toEqual(result.hero);
    const latest = (await db.lookup(token)).hero;
    expect(latest.ash).toBe(9961);
    expect(latest.journey!.bench!.spent).toBe(2);
    const log = await admin.query('SELECT inventory FROM ' + suffix + '.world_receipt WHERE revision=3');
    expect(log.rows).toHaveLength(1);
    expect(log.rows[0].inventory.items[0].level).toBe(1);
    await expect(
      db.command(id, 'fail', 'x', 3, (h) => {
        work(h, forge, 'buy:blank:1', 0);
        throw Error('lost');
      }),
    ).rejects.toThrow();
    expect((await db.lookup(token)).hero).toEqual(latest);
  } finally {
    await db.close();
    await admin.query('DROP SCHEMA ' + suffix + ' CASCADE');
    await admin.end();
  }
});
