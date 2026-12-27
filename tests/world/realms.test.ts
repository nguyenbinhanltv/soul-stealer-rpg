import { describe, expect, it } from 'vitest';
import { freshHero, thresholds, craft, canGreet, grant } from '../../src/world/build';
import { profile, progression, doors, realms, newBook, proof } from '../../src/world/progression';
import { unlock, journeyCommand, fieldStep, applyField, features } from '../../src/world/journey';
import { drills } from '../../src/world/realmTrials';
import { places } from '../../src/world/shore';
import { WorldStore } from '../../server/world/store';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

function hero(xp = 0, inherited = 0) {
  const h = freshHero('Mộc');
  h.xp = xp;
  unlock(h, [...features], inherited);
  return h;
}
const stone = { ...places.shrine, area: 'shore' as const };
const dummy = { ...places.dummy, area: 'shore' as const };

describe('a lifetime of practice', () => {
  it('maps the eight old thresholds, including exact and adjacent XP for all 28 steps', () => {
    const list = realms.flatMap(([, ...r]) => r);
    expect(list).toHaveLength(28);
    expect(thresholds.every((x) => list.includes(x as (typeof list)[number]))).toBe(true);
    for (const [i, v] of list.entries()) {
      expect(progression(v, 3).index).toBe(i);
      if (v > 0) expect(progression(v - 1, 3).index).toBe(i - 1);
      expect(progression(v + 1, 3).index).toBe(i);
    }
  });
  it('keeps excess from all three bottlenecks, with no extra xp, stat or mastery for simulated practice', () => {
    const h = hero(110000);
    expect(() => journeyCommand(h, stone, 'door:bamboo', 100)).toThrow();
    for (const [i, g] of doors.entries()) {
      expect(profile(h)?.held).toBe([98000, 77000, 2000][i]);
      for (const [n, part] of drills[g.id].entries()) {
        for (const [step, q] of part.entries()) {
          const command = 'lesson:' + g.id + ':' + n + ':' + step + ':';
          expect(() => journeyCommand(h, stone, command + q[2], 100)).toThrow();
          expect(journeyCommand(h, dummy, command + ((q[2] + 1) % q[1].length), 100)).toBe(q[3]);
          journeyCommand(h, dummy, command + q[2], 100);
          expect(() => journeyCommand(h, dummy, command + q[2], 100)).toThrow();
        }
      }
      expect(() => journeyCommand(h, dummy, 'door:' + g.id, 100)).toThrow();
      journeyCommand(h, stone, 'door:' + g.id, 100);
      expect(() => journeyCommand(h, stone, 'door:' + g.id, 100)).toThrow();
    }
    expect(profile(h)).toMatchObject({ name: 'Quy Chân', marks: 0, earned: 2000, span: 3000 });
    expect(h).toMatchObject({ xp: 110000, ash: 0, seals: 0, mastery: { slash: 0, pierce: 0, crush: 0 } });
    expect(progression(219000, 3).marks).toBe(37);
    expect(progression(328500, 3).marks).toBe(73);
  });
  it('retains skill entitlements and refuses skipped, replayed or unsigned proofs', () => {
    const h = hero(11990);
    grant(h, { kind: 'gate', source: 'gate' });
    expect(canGreet(h.xp)).toBe(true);
    expect(profile(h)).toMatchObject({ held: 50, name: 'Thông Mạch', waiting: true });
    h.ash = 960;
    craft(h, 'ink');
    expect(h.owned).toContain('ink');
    const e = { kind: 'cut' as const, source: 'a', id: 'a' };
    applyField(h, e);
    expect(fieldStep(h, e)).toBeUndefined();
    expect(proof(newBook(), 'rhythm', 0, 'field')).toBe(false);
    expect(proof(newBook(), 'bamboo', 1, 'field')).toBe(false);
    journeyCommand(h, stone, 'door:bamboo', 50);
    expect(profile(h)).toMatchObject({ name: 'Nội Kình', earned: 50 });
    expect(() => journeyCommand(h, dummy, 'lesson:__proto__:0:0:1', 60)).toThrow();
  });
  it('honors old saves without granting the real-world certificate', () => {
    const h = hero(20315, 20315);
    expect(profile(h)).toMatchObject({ name: 'Hóa Kình', phase: 1, earned: 315, remaining: 1685 });
    expect(h.journey!.book.trials.bamboo.steps).toEqual([]);
    unlock(h, [], 0);
    expect(profile(h)).toBeUndefined();
    unlock(h, ['realm'], 0);
    expect(profile(h)?.earned).toBe(315);
  });
});

const url = process.env.WORLD_TEST_DB;
it.skipIf(!url)(
  'snapshots absent characters, accepts each field event once and locks proof across restart',
  async () => {
    const admin = new pg.Client({ connectionString: url });
    const schema = 'realm_' + randomUUID().replaceAll('-', '');
    await admin.connect();
    await admin.query('CREATE SCHEMA ' + schema);
    const dsn = new URL(url!);
    dsn.searchParams.set('options', '-c search_path=' + schema);
    const make = (mode = 'realm') =>
      new WorldStore(
        dsn.href,
        (e) => {
          throw e;
        },
        mode,
      );
    let db = make('');
    try {
      await db.open();
      const legacy = await db.create('Cũ');
      const id = (await db.lookup(legacy)).id;
      await db.command(id, 'seed', 'test', 0, (h) => {
        h.xp = 20315;
        return 'ok';
      });
      await db.close();
      db = make();
      await db.open();
      const fresh = await db.create('Mới');
      const owner = (await db.lookup(fresh)).id;
      await db.command(owner, 'seed', 'test', 0, (h) => {
        h.xp = 110000;
        return 'ok';
      });
      await db.close();
      db = make();
      await db.open();
      expect(profile((await db.lookup(legacy)).hero)?.title).toBe('Hóa Kình · Trung kỳ');
      expect(profile((await db.lookup(fresh)).hero)?.held).toBe(98000);
      const field = (kind: 'cut' | 'reply', source: string) =>
        db.settle({ grants: {}, field: [{ kind, id: owner, source }] }, 123);
      await field('cut', 't1');
      const pass = () =>
        db.command(owner, 'confirm', 'path:door:bamboo', 2, (h) => journeyCommand(h, stone, 'door:bamboo', 100));
      await Promise.all([pass(), pass()]);
      await field('reply', 'same');
      await field('reply', 'same');
      expect((await db.lookup(fresh)).hero.journey!.book.trials.rhythm.steps).toEqual(['field']);
      await field('reply', 'next');
      await db.close();
      db = make();
      await db.open();
      expect((await db.lookup(fresh)).hero.journey!.book.trials.rhythm.steps).toEqual(['field', 'field']);
      expect((await db.journal(fresh))!.rows.filter((a) => a.message.includes('Đã vào'))).toHaveLength(1);
    } finally {
      await db.close();
      await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      await admin.end();
    }
  },
  30000,
);
