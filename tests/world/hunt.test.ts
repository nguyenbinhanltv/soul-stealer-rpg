import { it, expect } from 'vitest';
import { beginHunt, directHunt, stopHunt } from '../../server/world/autoHunt';
import { initial } from '../../server/world/store';
import { Region } from '../../server/world/region';
import { freshHero } from '../../src/world/build';
import { budget, parseHunt, huntCredit, recordHunt } from '../../src/world/expedition';
import { features, unlock } from '../../src/world/journey';
import { lot } from '../../src/world/workshop';
import { camps, distance, origin } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { HZ, key } from '../../src/world/protocol';
import { resolveHits, type Contribution } from '../../src/world/hits';
const args = 'trip:20:40:12:1:1:reed:1:0,1';
function setup() {
  const h = freshHero('Lan');
  unlock(h, [...features], 0);
  h.linked = true;
  h.journey!.story.choices.push(0);
  const log = h.journey!.hunt!;
  log.known.push(0, 1, 5, 6);
  const z = new Zone('shore', 'a'),
    p = z.join('a', h);
  return { h, z, p, log };
}
it('requires a linked account, a completed hand lesson and one to three unique known regular camps', () => {
  const { h } = setup();
  expect(parseHunt(h, args, 0).route).toEqual([0, 1]);
  for (const bad of ['0,0', '0,2', '0,5', '0,1,6,3', '0,9', '0,1:1', '1,6', '-1'])
    expect(() => parseHunt(h, args.replace('0,1', bad), 0)).toThrow();
  h.linked = undefined;
  expect(() => parseHunt(h, args, 0)).toThrow();
  h.linked = true;
  h.journey!.story.choices = [];
  expect(() => parseHunt(h, args, 0)).toThrow();
});
it('pays 3/5 only, consumes excess without banking and preserves 60s/24h budgets after reloading', () => {
  const { h, log } = setup();
  const pay = (t: number, n: number) => {
    for (let i = 0; i < n; i++)
      huntCredit(
        h,
        { source: String(i), automatic: { run: 'r', seconds: 1 }, watch: 'east', kind: 'mob', family: 'pierce', camp: 0 },
        t,
        () => 1,
      );
  };
  h.quests.push('bamboo');
  pay(0, 5);
  expect(h.xp).toBe(3);
  expect(h.quests).toEqual(['bamboo']);
  pay(1, 96);
  expect(h.xp).toBe(9);
  expect(log.fraction).toBe(3);
  pay(59999, 4);
  expect(log.fraction).toBe(0);
  expect(h.xp).toBe(9);
  pay(60000, 5);
  expect(h.xp).toBe(12);
  for (let i = 2; i <= 41; i++) pay(i * 60000, 15);
  expect(h.xp).toBe(360);
  expect(h.mastery.pierce).toBe(360);
  expect(budget(structuredClone(log), 86399999).day).toBe(0);
  pay(86400000, 15);
  expect(h.xp).toBe(363);
  expect(log.reports[0].xp).toBe(363);
});
it('limits bound material lots by actual active time and closes a report once', () => {
  const { h } = setup();
  const g = (seconds: number, now = seconds * 1000, reason?: string) =>
    recordHunt(h, { id: 'a', run: 'r', seconds, gather: 'reed', waits: 3, passed: 0, reason }, now);
  g(299);
  g(300);
  g(300);
  g(600, 599999);
  expect(lot(h.journey!.bench!, 'reed')).toEqual({ free: 0, bound: 1 });
  for (let n = 2; n < 11; n++) g(300 * n);
  expect(lot(h.journey!.bench!, 'reed').bound).toBe(8);
  g(3600, 3600000, 'Đã dừng');
  g(86500);
  expect(lot(h.journey!.bench!, 'reed').bound).toBe(8);
});
it('keeps individual provenance after manual takeover and a missile landing late', () => {
  const { z, p, h } = setup();
  Object.assign(p, camps[0]);
  const second = z.join('b', structuredClone(h), origin);
  beginHunt(z, p, args);
  directHunt(z, p);
  const run = p.trip!.run;
  z.step();
  expect(z.flying.length).toBeGreaterThan(0);
  stopHunt(z, p, 'Đã dừng');
  p.auto = false;
  for (let i = 0; i < 20; i++) z.step();
  const automatic =
    [...z.mobs.values()].some((m) => m.credit.a?.automatic?.run === run) ||
    z.settlements.some((e) => e.grants.a?.automatic?.run === run);
  expect(automatic).toBe(true);
  const credits: Record<string, Contribution> = {};
  second.lastActive = p.lastActive = 10;
  resolveHits(
    99,
    [
      { from: p, power: 20, automatic: { run, seconds: 1 } },
      { from: second, power: 18 },
    ],
    credits,
    10,
  );
  resolveHits(60, [{ from: p, power: 60 }], credits, 11);
  expect(credits.a.automatic?.run).toBe(run);
  expect(credits.b.automatic).toBeUndefined();
});
it('walks, fights without guarding, withdraws to heal and loops on the ordinary simulation', () => {
  const { z, p } = setup();
  p.auto = false;
  beginHunt(z, p, args);
  const advance = (n: number) => {
    for (let i = 0; i < n && p.trip; i++) {
      p.lastInput = z.t;
      directHunt(z, p);
      z.step();
      if (p.guard >= 0) throw Error('parried');
    }
  };
  advance(14 * HZ);
  expect(z.settlements.some((e) => e.grants.a?.automatic)).toBe(true);
  expect(p.trip).toBeTruthy();
  p.hp = 45;
  advance(1);
  expect(p.trip?.why).toBe('Cần hồi phục');
  for (let i = 0; i < 25 * HZ && p.trip?.why; i++) advance(1);
  expect(p.hp).toBe(p.max);
  expect(distance(p, origin)).toBeLessThan(4);
  expect(p.trip?.why).toBe('');
  p.trip!.end = z.t;
  advance(2);
  expect(p.trip).toBeUndefined();
  expect(p.auto).toBe(false);
});
it('cancels on keys, loss of heartbeat or change of owner without resuming', () => {
  const { h } = setup();
  const region = new Region({ area: 'shore', limit: 2, saved: null }, () => {});
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place: initial(), epoch: '1', connected: true }] });
  const z = region.zone,
    p = z.people.get('a')!;
  beginHunt(z, p, args);
  region.step();
  region.handle({ op: 'input', id: 'a', seq: 2, data: { x: 0, z: 0, keys: key.dash } });
  expect(p.trip).toBeUndefined();
  expect(p.input.keys).toBe(key.dash);
  beginHunt(z, p, args);
  for (let i = 0; i < 20; i++) region.step();
  expect(p.trip).toBeUndefined();
  beginHunt(z, p, args);
  region.handle({ op: 'presence', id: 'a', epoch: '2', connected: true });
  expect(p.trip).toBeUndefined();
});

import { isolated } from './isolated';
it.skipIf(!process.env.WORLD_TEST_DB)(
  'persists manual discovery, mixed drop budgets, bound lots and the summary exactly once',
  () =>
    isolated(async (current, reopen, admin) => {
      const t = await current().create('Lạc'),
        { id } = await current().lookup(t);
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.linked = true;
        return 'seed';
      });
      const payout = (source: string, auto = true) => ({
        grants: { [id]: { source, kind: 'mob' as const, camp: 0, automatic: auto ? { run: 'r', seconds: 2 } : undefined } },
      });
      const hunt = { id, run: 'r', seconds: 300, waits: 3, passed: 1 };
      const events = [
        payout('old', false),
        payout('z'),
        payout('z2'),
        { grants: {}, hunt: { ...hunt, gather: 'reed' as const } },
        { grants: {}, hunt: { ...hunt, reason: 'Đã dừng' } },
      ];
      await current().persist(events, 5, []);
      await reopen();
      await current().persist(events, 7, []);
      const h = (await current().lookup(t)).hero;
      expect(h.xp).toBe(2);
      expect(h.journey!.hunt).toMatchObject({
        known: [0],
        fraction: 1,
        reports: [{ xp: 1, kills: 2, amount: 1, reason: 'Đã dừng' }],
      });
      expect(lot(h.journey!.bench!, 'reed').bound).toBe(1);
      const rows = await admin.query("select inventory from world_receipt where source='hunt/r/300'");
      expect(rows.rows[0].inventory.supply.reed.bound).toBe(1);
    }),
);
