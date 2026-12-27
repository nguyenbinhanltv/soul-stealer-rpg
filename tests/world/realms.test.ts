import { describe, expect, it } from 'vitest';
import { freshHero, thresholds, craft, canGreet, grant } from '../../src/world/build';
import { profile, progression, doors, realms, newBook, proof } from '../../src/world/progression';
import { unlock, journeyCommand, fieldStep, applyField, features } from '../../src/world/journey';
import { drills } from '../../src/world/realmTrials';
import { places } from '../../src/world/shore';
import { schemaVersion, WorldStore } from '../../server/world/store';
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

it.each([
  [11999, 0, 0],
  [12000, 1, 1],
  [20315, 1, 2],
  [33000, 2, 1],
  [162000, 3, 18],
] as const)(
  'reads an old hero of %i tu vi the same however often and in whatever order it is opened',
  (xp, passed, last) => {
    const old = () => Object.assign(freshHero('Cũ'), { xp, ash: 77, seals: 3 });
    const once = old();
    unlock(once, [...features], xp);
    const at = profile(once)!;
    expect(once.journey!.book).toMatchObject({ inherited: xp, passed });
    expect(at.waiting).toBe(false);
    if (xp === 162000) expect(at).toMatchObject({ name: 'Quy Chân', marks: last });
    const twice = structuredClone(once);
    unlock(twice, [...features], xp);
    expect(twice).toEqual(once);
    // Story and forge first, with a pause, and the realm at last: nobody is put back behind a door.
    const late = old();
    unlock(late, ['story', 'gear'], 0);
    expect(profile(late)).toBeUndefined();
    unlock(late, [], 0);
    unlock(late, ['story', 'gear'], 0);
    unlock(late, [...features], xp);
    expect(late.journey!.book).toEqual(once.journey!.book);
    expect(profile(late)).toEqual(at);
    expect(late).toMatchObject({ xp, ash: 77, seals: 3 });
  },
);
it('never seeds a book again once somebody has begun to work in it', () => {
  const h = hero(12500);
  journeyCommand(h, dummy, 'lesson:bamboo:0:0:' + drills.bamboo[0][0][2], 1);
  journeyCommand(h, dummy, 'lesson:bamboo:0:1:' + drills.bamboo[0][1][2], 1);
  const book = structuredClone(h.journey!.book);
  unlock(h, [...features], 12500);
  expect(h.journey!.book).toEqual(book);
});
it('keeps half a lesson, a passed door and all three sets while any one feature is away', () => {
  for (const away of features) {
    const h = hero(34000);
    journeyCommand(h, dummy, 'lesson:bamboo:0:0:' + drills.bamboo[0][0][2], 1);
    journeyCommand(h, dummy, 'lesson:bamboo:0:1:' + drills.bamboo[0][1][2], 1);
    journeyCommand(h, stone, 'door:bamboo', 2);
    journeyCommand(h, dummy, 'lesson:rhythm:0:0:' + drills.rhythm[0][0][2], 3);
    h.presets[1].pair = ['crush', 'pierce'];
    h.active = 1;
    unlock(h, [...features], 0);
    // The same swordsman, for whom nothing was ever switched off.
    const other = structuredClone(h);
    other.xp += 500;
    unlock(other, [...features], 0);
    unlock(
      h,
      features.filter((f) => f !== away),
      0,
    );
    h.xp += 500;
    unlock(h, [...features], 0);
    expect(h, away).toEqual(other);
    journeyCommand(h, dummy, 'lesson:rhythm:0:1:' + drills.rhythm[0][1][2], 4);
    expect(h.journey!.book.trials.rhythm.steps).toEqual(['lesson']);
  }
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
/** A schema of its own, so nothing here meets another test. */
async function sandbox(
  work: (open: (modes: string, preview?: string) => Promise<WorldStore>, admin: pg.Client) => Promise<void>,
) {
  const admin = new pg.Client({ connectionString: url }),
    schema = 'opening_' + randomUUID().replaceAll('-', '');
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + schema);
  await admin.query('SET search_path=' + schema);
  const dsn = new URL(url!);
  dsn.searchParams.set('options', '-c search_path=' + schema);
  let db: WorldStore | undefined;
  const close = async () => {
    await db?.close();
    db = undefined;
  };
  try {
    await work(async (modes, preview) => {
      await close();
      db = new WorldStore(
        dsn.href,
        (e) => {
          throw e;
        },
        modes,
        preview,
      );
      await db.open();
      return db;
    }, admin);
  } finally {
    await close();
    await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
    await admin.end();
  }
}
async function seed(db: WorldStore, token: string, xp: number, source = 'seed') {
  const { id, hero } = await db.lookup(token);
  await db.command(id, source, 'test', hero.version, (h) => {
    h.xp = xp;
    return 'ok';
  });
}
it.skipIf(!url)(
  'opens feature by feature without putting an old hero back or giving a new one a door',
  () =>
    sandbox(async (open, admin) => {
      let db = await open('');
      const old = await db.create('Cũ');
      await seed(db, old, 20315);
      db = await open('story,gear');
      await seed(db, old, 20400, 'later');
      expect((await db.lookup(old)).hero.journey!.active).toBe(false);
      db = await open('all');
      expect(profile((await db.lookup(old)).hero)).toMatchObject({ name: 'Hóa Kình', waiting: false });
      await seed(db, old, 20500, 'open');
      expect((await db.lookup(old)).hero.journey!.book).toMatchObject({ inherited: 20400, passed: 1 });
      // Somebody who comes while the realm is switched off still begins at the first door.
      db = await open('story');
      const late = await db.create('Muộn');
      await seed(db, late, 15000);
      db = await open('all');
      expect(profile((await db.lookup(late)).hero)).toMatchObject({ waiting: true, held: 3000 });
      // The release before this one writes no mark for somebody it makes while the realm is off.
      db = await open('');
      const older = await db.create('Bản trước');
      await seed(db, older, 15000);
      await admin.query('DELETE FROM world_realm_start WHERE id=$1', [(await db.lookup(older)).id]);
      db = await open('all');
      expect(profile((await db.lookup(older)).hero)).toMatchObject({ waiting: true, held: 3000 });
      expect((await db.lookup(old)).hero.journey!.book).toMatchObject({ inherited: 20400, passed: 1 });
    }),
  30000,
);
it.skipIf(!url)(
  'shows a preview to the chosen guest alone and counts what the others earned until the opening',
  () =>
    sandbox(async (open, admin) => {
      let db = await open('');
      const [a, b] = [await db.create('Xem trước'), await db.create('Đợi')];
      const [first, second] = [(await db.lookup(a)).id, (await db.lookup(b)).id];
      await seed(db, a, 12100);
      await seed(db, b, 12100);
      db = await open('all', first);
      expect(profile((await db.lookup(a)).hero)?.name).toBe('Nội Kình');
      expect((await db.lookup(b)).hero.journey?.active).toBeFalsy();
      await expect(
        db.command(second, 'try', 'path:story:pin:1', 1, (h) => journeyCommand(h, stone, 'story:pin:1', 1)),
      ).rejects.toThrow();
      const newcomer = await db.create('Mới'),
        third = (await db.lookup(newcomer)).id;
      const marked = async () => (await admin.query('SELECT id FROM world_realm_start')).rows.map((r) => r.id).sort();
      expect(await marked()).toEqual([first]);
      expect((await admin.query('SELECT * FROM world_opening')).rows).toEqual([]);
      await seed(db, b, 33500, 'more');
      await seed(db, newcomer, 12200);
      db = await open('all');
      expect(await marked()).toEqual([first, second, third].sort());
      expect((await db.lookup(b)).hero.journey!.book).toMatchObject({ inherited: 33500, passed: 2 });
      expect((await db.lookup(newcomer)).hero.journey!.book).toMatchObject({ inherited: 12200, passed: 1 });
      expect((await admin.query('SELECT max(version) AS top FROM world_migration')).rows[0].top).toBe(schemaVersion);
    }),
  30000,
);
it.skipIf(!url)(
  'opens a door once for two sessions, and never away from the stone',
  () =>
    sandbox(async (open) => {
      let db = await open('all');
      const token = await db.create('Mộc'),
        { id } = await db.lookup(token);
      await db.command(id, 'seed', 'test', 0, (h) => {
        h.xp = 12500;
        h.journey!.book.trials.bamboo.steps = ['lesson'];
        return 'ok';
      });
      const version = (await db.lookup(token)).hero.version;
      const door = (source: string, site = stone) =>
        db.command(id, source, 'path:door:bamboo', version, (h) => journeyCommand(h, site, 'door:bamboo', 100));
      await expect(door('far', dummy)).rejects.toThrow('Đến bia đá');
      expect((await db.lookup(token)).hero.journey!.book.passed).toBe(0);
      const tries = await Promise.allSettled([door('phone'), door('laptop')]);
      expect(tries.map((t) => t.status).sort()).toEqual(['fulfilled', 'rejected']);
      // The reply was lost and the service came back in between. The same request gets the same answer.
      db = await open('all');
      const won = tries[0].status === 'fulfilled' ? 'phone' : 'laptop';
      expect((await door(won)).message).toMatch(/^Đã vào Nội Kình/);
      const { hero: h } = await db.lookup(token);
      expect(h).toMatchObject({ xp: 12500, ash: 0 });
      expect(h.journey!.book.passed).toBe(1);
    }),
  30000,
);
