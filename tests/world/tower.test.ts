/** What an account has of the Tower: two devices, imports and the way back, settings, receipts, and where all of it goes when
 * an account changes hands or ends. */
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import WebSocket from 'ws';
import { accountMark, importDays } from '../../server/world/tower';
import { boardsVersion } from '../../server/world/boards';
import { tasksVersion } from '../../server/world/tasks';
import { evenVersion } from '../../server/world/ranked';
import { termsVersion } from '../../server/world/terms';
import { checkWallets } from '../../server/world/books';
import { longestOrder } from '../../server/world/towerRoute';
import { towerVersion, type WorldStore } from '../../server/world/store';
import { RECEIPT_LASTS, stampOf } from '../../server/protocol';
import { playerMark, Reader, Signer, type Receipt } from '../../server/receipt';
import { BONDS, ENEMIES, FORMATIONS } from '../../src/game/config';
import { blankProfile, join, KEPT, readProfile, readSent, type TowerProfile } from '../../src/tower/profile';
import { ashFor, DAILY_ASH } from '../../src/tower/rewards';
import { SHARED } from '../../src/tower/settings';
import { strength } from '../../src/world/build';
import { VERSION } from '../../src/world/protocol';
import { eraseDays } from '../../src/world/rules';
import { receiptKeys, runId } from '../receiptKeys';
import { dice, holds, someProfile } from '../towers';
import type { Browser } from './browsers';
import { earlier, fighter, household, lodge, minute, rows, take, type Town } from './household';

const url = process.env.WORLD_TEST_DB;
const day = 24 * 3600_000;
const { secret, known } = receiptKeys();
const signer = new Signer(secret);
type Test = Parameters<typeof lodge>[0];
const tower = (test: Test) => lodge(test, { features: 'all,account,tower', receipts: new Reader(known) });

const run = (wave: number, points = wave * 100) => ({ wave, points, time: wave * 40 });
const some = (more: object): TowerProfile => readProfile({ ...blankProfile(), ...more });
const build = (name: string, more: object = {}) => ({ name, blade: 'crush', formation: Object.keys(FORMATIONS)[0], attempts: 1, best: 3, parries: 0, ...more });
const red = some({ record: run(9), foes: { husk: 40 }, blades: { crush: 3 }, builds: [build('Đỏ')], school: { xp: 90, bestWave: 9, presets: [] }, days: [20000] });
const blue = some({ record: run(7), foes: { husk: 12, warden: 3 }, blades: { slash: 4 }, builds: [build('Đỏ', { blade: 'slash' })], school: { xp: 30, bestWave: 7, presets: [] }, days: [20001] });
const state = async (b: Browser) => {
  const { status, version, profile } = await b.tower();
  return { status, version, profile };
};
/** Two devices of the same account, which has no fighter. */
async function pair(t: Town, sub = 'river') {
  const [a, b] = [t.browser('Mozilla/5.0 (Android) Chrome/140'), t.browser()];
  await a.signIn(sub);
  await b.signIn(sub);
  return [a, b] as const;
}
/** What the board would have signed for a run of this account. */
const signed = (account: string, more: Partial<Receipt> = {}) => {
  const at = more.at ?? Date.now();
  return signer.write({ run: runId(), player: playerMark('one'), account, ...run(12), kills: 90, season: stampOf(at), at, ...more });
};
const heroOf = async (store: WorldStore, b: Browser) => (await store.lookup(b.token))!.hero;
const journal = (pg: pg.Client) => rows(pg, "SELECT source,message,ash,xp FROM world_receipt WHERE source LIKE 'tower/%' ORDER BY revision");

describe.skipIf(!url)('the Tower on the account', () => {
  it('leaves the database as it is until accounts are open, and looks after its tables from then on', async () => {
    const complaints = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await lodge(async (t, pg, store, reopen) => {
        const there = async () => {
          const [found] = await rows(pg, `SELECT to_regclass('world_tower') IS NOT NULL AS tower,to_regclass('world_settings') IS NOT NULL AS settings,
            to_regclass('world_tower_runs') IS NOT NULL AS paid,to_regclass('world_rewards') IS NOT NULL AS limits,
            EXISTS(SELECT 1 FROM world_migration WHERE version=${towerVersion}) AS noted`);
          return [...new Set(Object.values(found))];
        };
        // The switches of the live server when this came. A release alone, and a second start, take no step.
        expect(await there()).toEqual([false]);
        const guest = t.browser();
        expect((await guest.post({ ...fighter })).status).toBe(200);
        await minute(store());
        expect((await checkWallets(pg)).unbalanced).toBe(false);
        await reopen('all');
        await minute(store());
        expect(await there()).toEqual([false]);

        await reopen('all,account');
        expect(await there()).toEqual([true]);
        await pg.query("INSERT INTO world_account(id,issuer,subject) VALUES (gen_random_uuid(),'example','away')");
        await pg.query("INSERT INTO world_tower(account,version,profile,closing) SELECT id,1,'{}',now()-interval '1 minute' FROM world_account WHERE subject='away'");
        // Whoever wanted to go goes in time, also after everything has been switched off again.
        await reopen('realm,classes');
        expect(await there()).toEqual([true]);
        await minute(store());
        expect(await rows(pg, "SELECT 1 FROM world_account WHERE subject='away'")).toEqual([]);
      }, { features: 'realm,classes' });
      expect(complaints.mock.calls).toEqual([]);
    } finally {
      complaints.mockRestore();
    }
  }, 60_000);

  it('is there only with its switch, and for whoever is signed in', async () => {
    await lodge(async (t) => {
      const b = t.browser();
      await b.signIn('river');
      expect((await b.tower()).status).toBe(404);
      expect((await b.tower({ action: 'save', version: 0, profile: red })).status).toBe(404);
    });
    await lodge(async (_t, _pg, store, reopen) => {
      expect([store().accounts, store().tower]).toEqual([true, true]);
      // Playing for a place hangs on accounts as well, and so does the arena for whoever has nothing else.
      const every = store().flags.filter((f) => !['ranked', 'arena_even', 'ranked_even'].includes(f));
      await reopen('all');
      expect([store().accounts, store().tower, store().flags]).toEqual([false, false, every]);
      // It hangs on accounts, so without them there is none.
      await reopen('all,tower');
      expect([store().accounts, store().tower, store().flags]).toEqual([false, false, every]);
    }, { features: 'all,account,tower' });
    await tower(async (t) => {
      const [b, guest] = [t.browser(), t.browser()];
      expect((await b.tower()).status).toBe(401);
      await guest.post({ ...fighter });
      expect((await guest.tower()).status).toBe(401);
      expect((await guest.tower({ action: 'save', version: 0, profile: red })).status).toBe(401);
    });
  }, 60_000);

  it('says in the session what the fighter has on them, and only where the Tower is kept', async () => {
    const worn = { weapon: { model: 'reed', level: 0 }, charm: { model: 'cord', level: 0 } };
    await tower(async (t, pg, store) => {
      const { owner } = await household(t, pg);
      const { id } = (await store().lookup(owner.token))!;
      await store().command(id, randomUUID(), 'seed', 0, (h) => {
        h.ash = 77;
        h.journey!.wallet!.coins = 5;
        return '';
      });
      const { fighter: told } = await owner.read();
      const hero = await heroOf(store(), owner);
      expect(told).toMatchObject({ name: 'Miên', carried: { ...worn, ash: 77, coins: 5, might: strength(hero).total } });
      const newcomer = t.browser();
      await newcomer.signIn('lake');
      expect((await newcomer.read()).fighter).toBeUndefined();
    });
    await lodge(async (t, pg) => {
      const { owner } = await household(t, pg);
      expect((await owner.read()).fighter).toMatchObject({ name: 'Miên' });
      expect((await owner.read()).fighter).not.toHaveProperty('carried');
    });
  }, 60_000);

  it('says in the session how far the account has come, on a device that has never held its saves as well', async () => {
    await tower(async (t) => {
      const [a, b] = await pair(t),
        guest = t.browser();
      const { account } = await a.tower();
      expect((await b.read()).tower).toEqual({ account, record: null });
      await a.tower({ action: 'save', version: 0, profile: red });
      expect(red.record).not.toBeNull();
      expect((await b.read()).tower).toEqual({ account, record: { ...red.record, calling: 'sword' } });
      await guest.post({ ...fighter });
      expect(await guest.read()).not.toHaveProperty('tower');
    });
    await lodge(async (t) => {
      const b = t.browser();
      await b.signIn('river');
      expect(await b.read()).not.toHaveProperty('tower');
    });
  }, 60_000);

  it('keeps what a device has reached, without a fighter and without a region', () =>
    tower(async (t, pg) => {
      const [a, b] = await pair(t);
      const blank = await a.tower();
      expect(blank).toEqual({ status: 200, version: 0, profile: blankProfile(), account: expect.stringMatching(/^[0-9a-f]{32}$/), imports: [], choices: {}, now: expect.any(Number) });
      const [{ id }] = await rows(pg, 'SELECT id FROM world_account');
      expect(blank.account).toBe(accountMark(id));
      expect(await a.tower({ action: 'save', version: 0, profile: red })).toMatchObject({ status: 200, version: 1, profile: red });
      expect(await state(b)).toEqual({ status: 200, version: 1, profile: red });
      // The same again is no new version.
      expect((await b.tower({ action: 'save', version: 1, profile: red })).version).toBe(1);
      for (const region of Object.values(t.game.regions)) Reflect.set(region, 'ready', false);
      Object.defineProperty(t.game, 'ready', { value: false });
      expect((await b.read()).closed).toBe(true);
      expect((await state(b)).version).toBe(1);
      expect((await b.tower({ action: 'save', version: 1, profile: join(red, blue) })).version).toBe(2);
    }), 60_000);

  it('tells the second of two devices, which joins and loses nothing', () =>
    tower(async (t) => {
      const [a, b] = await pair(t);
      const [first, second] = await Promise.all([
        a.tower({ action: 'save', version: 0, profile: red }),
        b.tower({ action: 'save', version: 0, profile: blue }),
      ]);
      expect([first.status, second.status].sort()).toEqual([200, 409]);
      const late = first.status === 409 ? { b: a, had: red, told: first } : { b, had: blue, told: second };
      expect(late.told).toMatchObject({ stale: true, version: 1 });
      const both = join(readProfile(late.told.profile), late.had);
      expect(await late.b.tower({ action: 'save', version: 1, profile: both })).toMatchObject({ status: 200, version: 2, profile: both });
      expect(holds(both, red)).toEqual([]);
      expect(holds(both, blue)).toEqual([]);
      expect(both.builds.map((it) => it.name)).toEqual(['Đỏ', 'Đỏ (2)']);
      expect((await state(a)).profile).toEqual(both);
    }), 60_000);

  it('never lets a page make it less, but lets it delete a build', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      await a.tower({ action: 'save', version: 0, profile: red });
      const less = await a.tower({ action: 'save', version: 1, profile: blankProfile() });
      expect(less).toMatchObject({ status: 200, version: 2, profile: { ...red, builds: [] } });
    }), 60_000);

  it('believes no page that says a run was proven', () =>
    tower(async (t, pg) => {
      const [a, b] = await pair(t);
      const forged = { ...run(500), season: 1, at: 5 };
      const kept = async () => (await rows(pg, 'SELECT profile FROM world_tower'))[0].profile.proven;
      expect((await a.tower({ action: 'save', version: 0, profile: { ...red, proven: forged } })).profile).toEqual(red);
      expect((await a.tower({ action: 'import', id: randomUUID(), version: 1, profile: { ...blue, proven: forged } })).profile).toEqual(join(red, blue));
      expect(await kept()).toBeNull();
      // Nor does it take the place of a true one, or get in with it.
      const { account } = await a.tower();
      const { profile, version } = await a.tower({ action: 'receipt', receipt: signed(account) });
      expect(profile.proven).toMatchObject(run(12));
      for (const order of [{ action: 'save' }, { action: 'import', id: randomUUID() }])
        expect(await b.tower({ ...order, version, profile: { ...profile, proven: forged } })).toMatchObject({ status: 200, version, profile });
      expect(await kept()).toEqual(profile.proven);
    }), 60_000);

  it('keeps the farthest run of each calling, and proves each by its own receipts', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      const mine = some({ record: run(9), callings: { fist: { record: run(14) } } });
      const forged = { ...mine, callings: { ...mine.callings, seal: { record: null, proven: { ...run(500), season: 1, at: 5 } } } };
      expect((await a.tower({ action: 'save', version: 0, profile: forged })).profile).toEqual(mine);
      const { account } = await a.tower();
      const prove = async (calling: Receipt['calling'], wave: number) => (await a.tower({ action: 'receipt', receipt: signed(account, { ...run(wave), calling }) })).profile;
      expect((await prove('fist', 12)).callings).toMatchObject({ fist: { record: run(14), proven: run(12) } });
      expect((await a.read()).tower).toEqual({ account, record: { ...run(14), calling: 'fist' } });
      const both = await prove('seal', 10);
      expect(both).toMatchObject({ record: run(9), proven: null, callings: { fist: { record: run(14), proven: run(12) }, seal: { record: run(10), proven: run(10) } } });
      // A board from before there was a choice says nothing, and means the swordsman.
      expect(await prove(undefined, 11)).toMatchObject({ record: run(11), proven: run(11), callings: both.callings });
    }), 60_000);

  it('keeps names of the game only, and never a list that looks like one', () =>
    tower(async (t, pg) => {
      const [a] = await pair(t);
      const good = build('Đúng', { bond: Object.keys(BONDS)[0] });
      const wrong = (['blade', 'formation', 'bond'] as const).flatMap((field) => {
        const value = (good as unknown as Record<string, string>)[field];
        return [[value], [[value]]].map((odd, i) => ({ ...good, name: field + i, [field]: odd }));
      });
      await a.tower({ action: 'save', version: 0, profile: { ...blankProfile(), builds: [good, ...wrong] } });
      await a.tower({ action: 'import', id: randomUUID(), version: 1, profile: { ...blankProfile(), record: run(2), builds: wrong } });
      const [{ profile }] = await rows(pg, 'SELECT profile FROM world_tower');
      expect(profile).toMatchObject({ record: run(2), builds: [good] });
    }), 60_000);

  it('turns down what makes no sense', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      const wrong = [{}, [], 7, { action: 'save' }, { action: 'save', version: 0 }, { action: 'save', version: 0, profile: {} }, { action: 'save', version: -1, profile: red },
        { action: 'save', version: '0', profile: red }, { action: 'import', version: 0, profile: red }, { action: 'import', version: 0, profile: red, id: 'x' }, { action: 'undo', version: 0 },
        { action: 'settings', choices: {} }, { action: 'wrong', version: 0, profile: red }];
      for (const order of wrong) expect((await a.post(order as object, '/world/tower')).status, JSON.stringify(order)).toBe(400);
      expect((await a.tower({ action: 'save', version: 0, profile: red, more: 'x'.repeat(longestOrder) })).status).toBe(413);
      const other = await fetch(t.api + '/world/tower', { method: 'POST', headers: { origin: 'https://elsewhere.example', 'Content-Type': 'application/json', cookie: a.cookie }, body: '{}' });
      expect(other.status).toBe(403);
      expect((await state(a)).version).toBe(0);
    }), 60_000);

  it('has room for the fullest profile there can be, and for no more builds than that', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      const all = <T>(names: object, of: T) => Object.fromEntries(Object.keys(names).map((name) => [name, of]));
      const many = (n: number) => Array.from({ length: n }, (_, i) => build(`Ầ${i}`.padEnd(28, 'ầ'), { called: `Ẫ${i}`.padEnd(28, 'ẫ'), bond: Object.keys(BONDS)[0], attempts: 1e9, best: 1e9, parries: 1e9 }));
      const full = some({
        record: { wave: 9999, points: 1e9 - 1, time: 123456.789012 }, foes: all(ENEMIES, 1e9 - 1), duels: all(ENEMIES, { time: 123.456789012, unscathed: false }),
        rushes: Object.fromEntries(['expedition', 'classic', 'attrition', 'glass'].map((mode) => [mode, { time: 1234.56789012, flawless: false }])),
        builds: many(KEPT.builds), manual: [12, 8, 15, 1], days: Array.from({ length: 366 }, (_, i) => 100000 + i), medals: Array.from({ length: 52 }, (_, i) => 10000 + i),
      });
      expect(full.builds).toHaveLength(KEPT.builds);
      expect(Buffer.byteLength(JSON.stringify(full))).toBeLessThan(longestOrder / 2);
      expect((await a.tower({ action: 'save', version: 0, profile: full })).profile).toEqual(full);
      // One more has no place here, and everything else goes on all the same.
      const more = { ...full, record: run(9999, 1e9), builds: many(KEPT.builds + 1) };
      expect(await a.tower({ action: 'save', version: 1, profile: more })).toMatchObject({ status: 200, version: 2, profile: { record: more.record, builds: full.builds } });
      expect(await a.tower({ action: 'import', id: randomUUID(), version: 2, profile: some({ builds: [build('Mới')] }) })).toMatchObject({ status: 200, version: 2 });
      expect((await state(a)).profile!.builds).toEqual(full.builds);
      expect((await a.post({ action: 'save', version: 2, profile: { ...full, builds: many(5 * KEPT.builds).map((it, i) => ({ ...it, name: 'n' + i, called: undefined })) } }, '/world/tower')).status).toBe(400);
    }), 60_000);

  it('holds no more builds than that however many new names come', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      const cloister = { skills: ['anchor', 'focus'], augment: 'plain', weapon: 'reed', charm: 'cord' };
      let kept = await a.tower(),
        most = 0;
      for (let i = 0; i < 120; i++) {
        a.address = `10.3.0.${i >> 5}`;
        const fresh = Array.from({ length: 12 }, (_, n) => build(`${i}-${n}`));
        const profile = { ...kept.profile, builds: [...(i % 3 ? kept.profile.builds : []), ...fresh], school: { ...kept.profile.school, presets: [{ slot: 0, build: cloister }] } };
        kept = await a.tower({ action: i % 2 ? 'save' : 'import', id: randomUUID(), version: kept.version, profile });
        expect(kept.status).toBe(200);
        expect(kept.profile.builds.length).toBeLessThanOrEqual(KEPT.builds);
        expect(kept.profile.school.presets.length).toBeLessThanOrEqual(KEPT.presets);
        most = Math.max(most, kept.profile.builds.length);
      }
      expect(most).toBe(KEPT.builds);
    }), 120_000);
});

describe.skipIf(!url)('an import', () => {
  it('joins once, however often it is sent, and can be taken back exactly', () =>
    tower(async (t, pg) => {
      const [a, b] = await pair(t);
      await a.tower({ action: 'save', version: 0, profile: red });
      const id = randomUUID();
      expect((await b.tower({ action: 'import', id, version: 0, profile: blue })).stale).toBe(true);
      const first = await b.tower({ action: 'import', id, version: 1, profile: blue });
      expect(first).toMatchObject({ status: 200, version: 2, profile: join(red, blue), imports: [{ id, later: false, until: expect.any(Number) }] });
      expect(first.imports[0].until - first.imports[0].at).toBe(importDays * day);
      for (let i = 0; i < 9; i++) expect((await b.tower({ action: 'import', id, version: 1, profile: blue })).version).toBe(2);
      expect((await b.tower()).imports).toHaveLength(1);
      expect((await b.tower({ action: 'undo', id, version: 1 })).stale).toBe(true);
      const back = await b.tower({ action: 'undo', id, version: 2 });
      expect(back).toMatchObject({ status: 200, version: 3, profile: red, imports: [] });
      // The answer was lost.
      expect(await b.tower({ action: 'undo', id, version: 2 })).toMatchObject({ status: 200, version: 3, profile: red });
      expect((await state(a)).profile).toEqual(red);
      // What was given up can still be looked up by the operator.
      expect(readProfile((await rows(pg, 'SELECT after FROM world_tower_import'))[0].after)).toEqual(join(red, blue));
    }), 60_000);

  it('is known within its account only, so that a page can give another one the same name', () =>
    tower(async (t, pg) => {
      const [a, other] = [t.browser(), t.browser()];
      await a.signIn('river');
      await other.signIn('brook');
      const id = randomUUID();
      await a.tower({ action: 'import', id, version: 0, profile: red });
      expect(await other.tower({ action: 'import', id, version: 0, profile: blue })).toMatchObject({ status: 200, version: 1, profile: blue, imports: [{ id }] });
      expect((await a.tower({ action: 'undo', id, version: 1 })).profile).toEqual(blankProfile());
      expect(await other.tower()).toMatchObject({ version: 1, profile: blue, imports: [{ id, later: false }] });
      expect(await rows(pg, 'SELECT 1 FROM world_tower_import WHERE undone IS NULL')).toHaveLength(1);
      expect((await other.tower({ action: 'undo', id, version: 1 })).profile).toEqual(blankProfile());
    }), 60_000);

  it('leaves nothing behind when there is nothing in it', () =>
    tower(async (t) => {
      const [a] = await pair(t);
      await a.tower({ action: 'save', version: 0, profile: red });
      expect(await a.tower({ action: 'import', id: randomUUID(), version: 1, profile: red })).toMatchObject({ version: 1, imports: [] });
    }), 60_000);

  it('goes back from the last one on, for thirty days, and what was proven stays', () =>
    tower(async (t, pg) => {
      const [a] = await pair(t);
      const { account } = await a.tower();
      const [one, two] = [randomUUID(), randomUUID()];
      await a.tower({ action: 'import', id: one, version: 0, profile: red });
      await a.tower({ action: 'import', id: two, version: 1, profile: blue });
      const { imports } = await a.tower();
      expect(imports.map((i: { id: string; later: boolean }) => [i.id, i.later])).toEqual([[two, false], [one, true]]);
      expect(await a.tower({ action: 'undo', id: one, version: 2 })).toMatchObject({ status: 409, error: expect.stringContaining('gần nhất') });
      expect((await a.tower({ action: 'receipt', receipt: signed(account, run(4)) })).version).toBe(3);
      const back = await a.tower({ action: 'undo', id: two, version: 3 });
      expect(back.profile).toEqual({ ...red, proven: { ...run(4), season: expect.any(Number), at: expect.any(Number) } });
      await pg.query(`UPDATE world_tower_import SET at=at-interval '${importDays} days'`);
      expect((await a.tower()).imports).toEqual([]);
      expect((await a.tower({ action: 'undo', id: one, version: back.version })).status).toBe(409);
    }), 60_000);

  it('keeps the pictures of a month and not more than anybody needs', () =>
    tower(async (t, pg, store) => {
      const [a] = await pair(t);
      a.address = '10.0.0.9';
      for (let i = 0; i < 24; i++) await a.tower({ action: 'import', id: randomUUID(), version: i, profile: some({ record: run(i + 1) }) });
      expect((await a.tower()).version).toBe(24);
      expect(await rows(pg, 'SELECT version FROM world_tower_import ORDER BY version')).toHaveLength(20);
      await pg.query(`UPDATE world_tower_import SET at=at-interval '${importDays} days' WHERE version<20`);
      await minute(store());
      expect(await rows(pg, 'SELECT version FROM world_tower_import ORDER BY version')).toHaveLength(5);
    }), 60_000);
});

describe.skipIf(!url)('the settings of an account', () => {
  it('are the newest of each, whatever clock a device has', () =>
    tower(async (t) => {
      const [a, b] = await pair(t);
      const { now } = await a.tower();
      const said = async (who: Browser, choices: object, clock = now) => (await who.tower({ action: 'settings', now: clock, choices })).choices;
      await said(a, { language: { at: now - 5000, value: 'en' }, largeText: { at: now - 5000, value: true } });
      // An hour fast, and it set the language before the other one did.
      const both = await said(b, { language: { at: now + 3600_000 - 9000, value: 'vi' }, radar: { at: now + 3600_000 - 1000, value: false } }, now + 3600_000);
      expect(both).toMatchObject({ language: { value: 'en' }, largeText: { value: true }, radar: { value: false } });
      expect((await said(a, { language: { at: now - 1000 } })).language).toEqual({ at: expect.any(Number) });
      // Neither the volume nor something from the future.
      const odd = await said(a, { music: { at: now, value: 0 }, sharp: { at: now, value: true }, largeText: { at: now + 9e9, value: false } });
      expect(Object.keys(odd).every((field) => (SHARED as readonly string[]).includes(field))).toBe(true);
      expect(odd.largeText.at).toBeLessThanOrEqual((await a.tower()).now);
      expect((await a.tower()).version).toBe(0);
    }), 60_000);
});

describe.skipIf(!url)('a receipt', () => {
  it('pays its ash once, however often it is handed in, and nothing but ash', () =>
    tower(async (t, pg, store) => {
      const b = t.browser();
      await b.signIn('river', fighter);
      const { account, today } = await b.tower();
      expect(today).toEqual({ paid: 0, most: DAILY_ASH });
      const before = await heroOf(store(), b);
      const receipt = signed(account);
      for (let i = 0; i < 10; i++) {
        const answer = await b.tower({ action: 'receipt', receipt });
        expect(answer).toMatchObject({ status: 200, version: 1, today: { paid: 33 }, profile: { record: run(12), proven: run(12) } });
      }
      const after = await heroOf(store(), b);
      expect(after).toEqual({ ...before, ash: before.ash + 33, version: before.version + 1 });
      expect(await journal(pg)).toEqual([{ source: expect.stringMatching(/^tower\/[0-9a-f-]{36}$/), message: 'Tháp Vô Hạn · tầng 12 · +33 tro', ash: before.ash + 33, xp: before.xp }]);
      expect((await b.read('/world/journal')).rows[0].message).toBe('Tháp Vô Hạn · tầng 12 · +33 tro');
      expect(await checkWallets(pg)).toMatchObject({ unbalanced: false, wrongReceipts: 0, unexplainedAsh: 0, rewardAsh: 33, richDays: 0 });
    }), 60_000);

  it('is refused when somebody has written in it, and for anybody else', () =>
    tower(async (t, pg) => {
      const [b, other] = [t.browser(), t.browser()];
      await b.signIn('river', fighter);
      await other.signIn('brook', { ...fighter, name: 'Lam' });
      const { account } = await b.tower();
      const good = signed(account),
        [name, body, signature] = good.split('.');
      const better = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), wave: 60 })).toString('base64url');
      const strange = new Signer(receiptKeys().secret).write({ run: runId(), player: playerMark('one'), account, ...run(12), kills: 1, season: stampOf(Date.now()), at: Date.now() });
      const wrong = [undefined, '', 7, `${name}.${better}.${signature}`, `${name}.${body}.`, `${name}.${strange.split('.').slice(1).join('.')}`];
      for (const receipt of wrong) expect(await b.tower({ action: 'receipt', receipt })).toEqual({ status: 409, error: 'Phiếu này không đúng.', said: [{ code: 'gate.runWrong' }] });
      // With a key that is not known here it may only be too early, so the page is to come again.
      expect(await b.tower({ action: 'receipt', receipt: strange })).toEqual({ status: 503, error: 'Chưa nhận được phiếu này. Hãy thử lại sau.', said: [{ code: 'gate.runLater' }] });
      expect(await other.tower({ action: 'receipt', receipt: good })).toEqual({ status: 409, error: 'Phiếu này thuộc tài khoản khác.', said: [{ code: 'gate.runOther' }] });
      expect(await b.tower({ action: 'receipt', receipt: signed(account, { at: Date.now() - RECEIPT_LASTS - 1000 }) })).toEqual({ status: 409, error: 'Phiếu này đã quá bảy ngày.', said: [{ code: 'gate.runOld' }] });
      expect((await b.tower({ action: 'receipt', receipt: signed(account, { at: Date.now() + 3600_000 }) })).status).toBe(409);
      expect((await b.tower({ action: 'receipt', receipt: signed(account, { season: 99 }) })).status).toBe(409);
      // The board signs it again for whoever has the key of the player, and it is still one run.
      const once = randomUUID();
      expect((await b.tower({ action: 'receipt', receipt: signed(account, { run: once }) })).status).toBe(200);
      const theirs = (await other.tower()).account;
      expect(await other.tower({ action: 'receipt', receipt: signed(theirs, { run: once }) })).toEqual({ status: 409, error: 'Lượt này đã được nhận.', said: [{ code: 'gate.runTaken' }] });
      expect((await other.tower()).version).toBe(0);
      // And the same run cannot say something else the second time.
      expect((await b.tower({ action: 'receipt', receipt: signed(account, { run: once, ...run(60) }) })).status).toBe(409);
      expect(await journal(pg)).toHaveLength(1);
    }), 60_000);

  it('counts for nobody if it is for a trial of the day, which everybody plays alike', () =>
    tower(async (t, pg, store) => {
      const [b, bare] = [t.browser(), t.browser()];
      await b.signIn('river', fighter);
      await bare.signIn('hill');
      const { ash } = await heroOf(store(), b);
      // As a board from before this rule would have signed it.
      for (const who of [b, bare]) {
        const receipt = signed((await who.tower()).account, { run: 'da1e0011' + randomUUID().slice(8) });
        expect(await who.tower({ action: 'receipt', receipt })).toEqual({ status: 409, error: 'Thử thách ngày không có tro.', said: [{ code: 'gate.runDaily' }] });
        expect(await who.tower()).toMatchObject({ version: 0, profile: { proven: null } });
      }
      expect((await heroOf(store(), b)).ash).toBe(ash);
      expect(await journal(pg)).toEqual([]);
      for (const table of ['world_tower_link', 'world_tower_run']) expect(await rows(pg, 'SELECT 1 FROM ' + table), table).toEqual([]);
    }), 60_000);

  it('is for the first account that brings its run, also while nobody is paid for it', () =>
    tower(async (t, pg, store) => {
      const [first, second] = [t.browser(), t.browser()];
      await first.signIn('river');
      await second.signIn('brook');
      const [mine, theirs] = [(await first.tower()).account, (await second.tower()).account];
      // The second one has a player of the board and a record already.
      const before = await second.tower({ action: 'receipt', receipt: signed(theirs, { player: playerMark('two'), ...run(4) }) });
      expect(before).toMatchObject({ status: 200, profile: { proven: { wave: 4 } } });
      const links = () => rows(pg, 'SELECT account,player FROM world_tower_link ORDER BY player');
      const once = randomUUID();
      const proven = await first.tower({ action: 'receipt', receipt: signed(mine, { run: once }) });
      expect(proven).toMatchObject({ status: 200, profile: { proven: { wave: 12 } } });
      const linked = await links();
      expect(linked).toHaveLength(2);

      // Whoever holds the key of the player can have the same run signed for any account.
      expect(await second.tower({ action: 'receipt', receipt: signed(theirs, { run: once }) })).toEqual({ status: 409, error: 'Lượt này đã được nhận.', said: [{ code: 'gate.runTaken' }] });
      expect(await second.tower()).toMatchObject({ version: before.version, profile: before.profile });
      expect(await links()).toEqual(linked);
      // The first may not have heard the answer.
      const again = await first.tower({ action: 'receipt', receipt: signed(mine, { run: once }) });
      expect(again).toMatchObject({ status: 200, version: proven.version, profile: proven.profile });
      expect(await links()).toEqual(linked);

      await first.post({ ...fighter });
      await second.post({ ...fighter, name: 'Lam' });
      const { ash } = await heroOf(store(), first);
      expect((await second.tower({ action: 'receipt', receipt: signed(theirs, { run: once }) })).status).toBe(409);
      for (let i = 0; i < 3; i++) expect(await first.tower({ action: 'receipt', receipt: signed(mine, { run: once }) })).toMatchObject({ status: 200, today: { paid: 33 } });
      expect((await heroOf(store(), first)).ash).toBe(ash + 33);
      expect(await journal(pg)).toHaveLength(1);
    }), 60_000);

  it('says whose its run is for as long as somebody could bring it', () =>
    tower(async (t, pg, store) => {
      const b = t.browser();
      await b.signIn('river');
      const { account } = await b.tower();
      await b.tower({ action: 'receipt', receipt: signed(account, { at: Date.now() - RECEIPT_LASTS + 60_000 }) });
      const left = async () => (await rows(pg, 'SELECT 1 FROM world_tower_run')).length;
      await minute(store());
      expect(await left()).toBe(1);
      await pg.query("UPDATE world_tower_run SET at=at-interval '25 hours'");
      await minute(store());
      expect(await left()).toBe(0);
    }), 60_000);

  it('pays one of the accounts that bring the same run at the same moment', () =>
    tower(async (t, pg) => {
      const people = [],
        once = randomUUID();
      for (const sub of ['river', 'brook', 'hill', 'lake']) {
        const b = t.browser();
        await b.signIn(sub, { ...fighter, name: 'Lam ' + sub });
        people.push({ b, receipt: signed((await b.tower()).account, { run: once }) });
      }
      const heard = await Promise.all(people.map(({ b, receipt }) => b.tower({ action: 'receipt', receipt })));
      expect(heard.map((it) => it.status).sort()).toEqual([200, 409, 409, 409]);
      expect(await journal(pg)).toHaveLength(1);
      expect(await rows(pg, 'SELECT 1 FROM world_tower')).toHaveLength(1);
    }), 60_000);

  it('brings no more than the day allows, together with the arena, and more the next day', () =>
    tower(async (t, pg, store) => {
      const b = t.browser();
      await b.signIn('river', fighter);
      const { account } = await b.tower();
      const { id } = (await store().lookup(b.token))!;
      const ash = (await heroOf(store(), b)).ash;
      // As the arena will book it.
      await pg.query(
        `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash)
         SELECT id,'arena/one','arena','Võ Đài · thắng · +100 tro',1,(hero->>'xp')::int,(hero->>'ash')::int+100 FROM world_character WHERE id=$1`,
        [id],
      );
      await pg.query(`UPDATE world_character SET hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+100,'version',1) WHERE id=$1`, [id]);
      expect((await b.tower()).today.paid).toBe(100);
      const hand = async (wave: number) => (await b.tower({ action: 'receipt', receipt: signed(account, run(wave)) })).today.paid;
      expect(await hand(30)).toBe(187);
      expect(await hand(30)).toBe(DAILY_ASH);
      expect(await hand(30)).toBe(DAILY_ASH);
      expect((await heroOf(store(), b)).ash).toBe(ash + DAILY_ASH);
      const again = signed(account, run(30));
      expect((await b.tower({ action: 'receipt', receipt: again })).brought).toEqual({ wave: 30, ash: 0 });
      expect((await b.tower({ action: 'receipt', receipt: again })).brought).toBeUndefined();
      expect((await journal(pg)).map((r) => r.message)).toEqual(['Tháp Vô Hạn · tầng 30 · +87 tro', 'Tháp Vô Hạn · tầng 30 · +23 tro', ...Array(2).fill('Tháp Vô Hạn · tầng 30 · đã đủ 210 tro hôm nay')]);
      expect(await checkWallets(pg)).toMatchObject({ unbalanced: false, rewardAsh: DAILY_ASH, richDays: 0 });
      await pg.query("UPDATE world_receipt SET at=at-interval '1 day'");
      expect((await b.tower()).today.paid).toBe(0);
      expect(await hand(2)).toBe(3);
      // The look finds whoever got more, however that came about.
      await pg.query("UPDATE world_receipt SET at=now() WHERE source LIKE 'tower/%' OR source LIKE 'arena/%'");
      expect(await checkWallets(pg)).toMatchObject({ unbalanced: true, richDays: 1 });
    }), 60_000);

  it('waits for the fighter of an account without one, but counts for the Tower at once', () =>
    tower(async (t, pg, store) => {
      const b = t.browser();
      await b.signIn('river');
      const { account } = await b.tower();
      const receipt = signed(account);
      const bare = await b.tower({ action: 'receipt', receipt });
      expect(bare).toMatchObject({ status: 200, version: 1, profile: { proven: run(12) } });
      expect(bare.today).toBeUndefined();
      await b.post(fighter);
      expect(await b.tower({ action: 'receipt', receipt })).toMatchObject({ version: 1, today: { paid: 33 } });
      expect((await heroOf(store(), b)).ash).toBe(33);
      expect(await journal(pg)).toHaveLength(1);
    }), 60_000);

  it('ties a player of the board to one account and one account to one player', () =>
    tower(async (t, pg) => {
      const [a, b] = [t.browser(), t.browser()];
      await a.signIn('river');
      await b.signIn('brook');
      const [x, y] = [(await a.tower()).account, (await b.tower()).account];
      const links = () => rows(pg, 'SELECT subject,player FROM world_tower_link JOIN world_account ON id=account ORDER BY subject');
      await a.tower({ action: 'receipt', receipt: signed(x) });
      expect(await links()).toEqual([{ subject: 'river', player: playerMark('one') }]);
      await a.tower({ action: 'receipt', receipt: signed(x, { player: playerMark('two') }) });
      expect(await links()).toEqual([{ subject: 'river', player: playerMark('two') }]);
      await b.tower({ action: 'receipt', receipt: signed(y, { player: playerMark('two') }) });
      expect(await links()).toEqual([{ subject: 'brook', player: playerMark('two') }]);
    }), 60_000);

  it('is told at once to a game that is open somewhere', () =>
    tower(async (t, _pg, store) => {
      const b = t.browser();
      await b.signIn('river', fighter);
      const { account } = await b.tower();
      const heard: { op: string; hero?: { ash: number }; message?: string }[] = [];
      const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + VERSION, { origin: t.origin, headers: { cookie: b.cookie } });
      ws.on('message', (data) => heard.push(JSON.parse(String(data))));
      await expect.poll(() => heard.length, { timeout: 20_000 }).toBeGreaterThan(0);
      const { ash } = await heroOf(store(), b);
      const receipt = signed(account);
      await b.tower({ action: 'receipt', receipt });
      const booked = () => heard.filter((m) => m.op === 'hero' && m.message?.startsWith('Tháp Vô Hạn'));
      await expect.poll(() => booked().length, { timeout: 20_000 }).toBe(1);
      expect(booked()[0].hero?.ash).toBe(ash + 33);
      // Handed in twice it is told once.
      await b.tower({ action: 'receipt', receipt });
      await b.read();
      expect(booked()).toHaveLength(1);
      ws.close();
      await vi.waitFor(() => expect([...t.game.players.values()].filter((c) => c.ws)).toEqual([]));
      await store().over([]);
    }), 60_000);
});

describe.skipIf(!url)('an account with a Tower', () => {
  it('that changes hands takes in what the other one had, and can be cleaned of it afterwards', () =>
    tower(async (t, pg) => {
      const { owner, codes } = await household(t, pg);
      const { account } = await owner.tower();
      await owner.tower({ action: 'save', version: 0, profile: red });
      const receipt = signed(account);
      await owner.tower({ action: 'receipt', receipt });
      const had = (await owner.tower()).profile;
      const phone = t.browser();
      await phone.signIn('brook');
      const { now } = await phone.tower();
      await phone.tower({ action: 'save', version: 0, profile: blue });
      await phone.tower({ action: 'settings', now, choices: { language: { at: now, value: 'en' } } });
      await phone.tower({ action: 'receipt', receipt: signed((await phone.tower()).account, { player: playerMark('phone'), ...run(3) }) });
      await phone.post({ action: 'logout' });
      expect((await take(phone, 'brook', codes[0])).status).toBe(200);
      const both = await phone.tower();
      expect(holds(both.profile, readProfile(had))).toEqual([]);
      expect(holds(both.profile, blue)).toEqual([]);
      expect(both).toMatchObject({ account, choices: { language: { value: 'en' } }, held: expect.stringContaining('ba ngày'), imports: [{ later: false }] });
      expect(await rows(pg, 'SELECT player FROM world_tower_link')).toEqual([{ player: playerMark('one') }]);
      expect(await rows(pg, 'SELECT subject FROM world_account')).toEqual([{ subject: 'brook' }]);
      // Both have brought a run, and those are his too. So nobody else can come with one of them.
      expect(await rows(pg, 'SELECT account=(SELECT id FROM world_account) AS his FROM world_tower_run')).toEqual([{ his: true }, { his: true }]);
      // Nothing is written while somebody else can still have the account back.
      const [{ id }] = both.imports;
      const orders = [{ action: 'save', version: both.version, profile: blankProfile() }, { action: 'undo', id, version: both.version }, { action: 'import', id: randomUUID(), version: both.version, profile: red },
        { action: 'settings', now, choices: {} }, { action: 'receipt', receipt: signed(account) }];
      for (const order of orders) expect(await phone.tower(order), order.action).toEqual({ status: 409, error: expect.stringContaining('ba ngày'), said: [{ code: 'gate.settling' }] });
      await earlier(pg, '4 days');
      expect((await phone.tower({ action: 'undo', id, version: both.version })).profile).toEqual(had);
    }), 60_000);

  it('waits thirty days before it is deleted if it has no fighter, and can be kept until then', () =>
    tower(async (t, pg, store) => {
      const [a, b] = await pair(t);
      await a.tower({ action: 'save', version: 0, profile: red });
      await pg.query("UPDATE world_account_device SET expires=now()+interval '2 days'");
      const wish = async () => {
        await a.prove('erase', 'river');
        return a.post({ action: 'erase' });
      };
      const { leaving, out } = await wish();
      expect(out).toBeUndefined();
      expect(Math.abs(leaving - Date.now() - eraseDays * day)).toBeLessThan(60_000);
      expect((await b.read()).account).toEqual({ codes: 0, leaving });
      expect((await a.post({ action: 'erase' })).leaving).toBe(leaving);
      // Every device can still keep it on the last day, and nothing else is written meanwhile.
      expect(await rows(pg, `SELECT 1 FROM world_account_device WHERE expires>now()+interval '29 days'`)).toHaveLength(2);
      expect(await b.tower()).toMatchObject({ version: 1, held: 'Tài khoản đang chờ xóa.' });
      expect((await b.tower({ action: 'save', version: 1, profile: blue })).status).toBe(409);
      expect(await b.post({ action: 'keep' })).toMatchObject({ status: 200, account: { codes: 0 } });
      expect((await a.read()).account).toEqual({ codes: 0 });
      expect(await a.tower()).toMatchObject({ version: 1, profile: red });
      expect((await rows(pg, 'SELECT kind FROM world_account_access ORDER BY created')).map((r) => r.kind)).toEqual(['account', 'login', 'erase', 'keep']);

      await wish();
      const due = (time: string) => pg.query('UPDATE world_tower SET closing=now()-$1::interval', [time]);
      // Not while nobody can sign in, nor right after the world has been away for days.
      store().signIn = false;
      await due('1 minute');
      await minute(store());
      store().signIn = true;
      await due('2 days');
      await minute(store());
      expect((await a.tower()).version).toBe(1);
      expect((await a.read()).account.leaving).toBeGreaterThan(Date.now() + 6 * day);
      await due('1 minute');
      await minute(store());
      for (const table of ['world_account', 'world_account_device', 'world_tower', 'world_tower_run', 'world_tower_import', 'world_settings']) expect(await rows(pg, 'SELECT 1 FROM ' + table), table).toEqual([]);
      expect((await a.tower()).status).toBe(401);
    }), 60_000);

  it('stays when they make a fighter instead, and one without a Tower still goes at once', () =>
    tower(async (t, pg, store) => {
      const [a] = await pair(t);
      await a.tower({ action: 'save', version: 0, profile: red });
      await a.prove('erase', 'river');
      await a.post({ action: 'erase' });
      await a.post(fighter);
      await pg.query("UPDATE world_tower SET closing=now()-interval '1 minute'");
      expect((await a.tower()).held).toBeUndefined();
      await minute(store());
      expect(await rows(pg, 'SELECT closing FROM world_tower')).toEqual([{ closing: null }]);
      const c = t.browser();
      await c.signIn('brook');
      await c.prove('erase', 'brook');
      expect(await c.post({ action: 'erase' })).toEqual({ status: 200, out: true });
      expect(await rows(pg, 'SELECT subject FROM world_account')).toEqual([{ subject: 'river' }]);
    }), 60_000);

  it('goes with its fighter, settings and all', () =>
    tower(async (t, pg, store) => {
      const b = t.browser();
      await b.signIn('river', fighter);
      const { account, now } = await b.tower();
      await b.tower({ action: 'import', id: randomUUID(), version: 0, profile: red });
      await b.tower({ action: 'settings', now, choices: { language: { at: now, value: 'en' } } });
      await b.tower({ action: 'receipt', receipt: signed(account) });
      await b.prove('erase', 'river');
      expect((await b.post({ action: 'erase' })).leaving).toEqual(expect.any(Number));
      expect((await b.tower()).held).toBe('Tài khoản đang chờ xóa.');
      expect((await b.tower({ action: 'receipt', receipt: signed(account) })).status).toBe(409);
      // They played before they asked for it, and nothing since.
      await pg.query("UPDATE world_receipt SET at=at-interval '30 days'");
      await pg.query("UPDATE world_character SET erase_at=now()-interval '1 minute'");
      await minute(store());
      for (const table of ['world_account', 'world_tower', 'world_tower_link', 'world_tower_run', 'world_tower_import', 'world_settings']) expect(await rows(pg, 'SELECT 1 FROM ' + table), table).toEqual([]);
      expect(await journal(pg)).toEqual([]);
      expect(await checkWallets(pg)).toMatchObject({ unexplainedAsh: 0, richDays: 0 });
    }), 60_000);
});

it.skipIf(!url)('comes into a database of version 6 without touching anything there', () =>
  lodge(async (t, pg, store, reopen) => {
    const { owner } = await household(t, pg);
    const guest = await store().create('Khách');
    await t.browser().signIn('brook');
    const mine = ['world_tower_import', 'world_tower_link', 'world_tower_run', 'world_tower', 'world_settings'];
    for (const table of mine) await pg.query('DROP TABLE ' + table);
    await pg.query('DROP INDEX world_tower_runs,world_rewards; DELETE FROM world_migration WHERE version=7');
    const contents = async () => {
      const tables = await rows(pg, "SELECT tablename AS t FROM pg_tables WHERE schemaname=current_schema() AND tablename LIKE 'world\\_%' ORDER BY 1");
      const all: Record<string, string[]> = {};
      for (const { t } of tables) if (!mine.includes(t)) all[t] = (await rows(pg, `SELECT to_jsonb(x)::text AS r FROM ${t} x ORDER BY 1`)).map((r) => r.r);
      return { ...all, world_migration: all.world_migration.filter((r) => !r.includes('"version": 7')) };
    };
    const before = await contents();
    for (const features of ['all,account', 'all,account,tower', 'all', 'all,account,tower']) {
      await reopen(features);
      expect(await contents()).toEqual(before);
      for (const table of mine) expect(await rows(pg, 'SELECT 1 FROM ' + table)).toEqual([]);
    }
    expect((await store().lookup(guest))!.hero.name).toBe('Khách');
    expect((await store().towerOf(owner.token))!.view.version).toBe(0);
    expect((await rows(pg, 'SELECT version AS v FROM world_migration ORDER BY 1')).map((r) => r.v)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, boardsVersion, tasksVersion, termsVersion, evenVersion]);
  }), 60_000);

it.skipIf(!url)('balances to the last bit of ash after five hundred runs, imports and orders in any order', () =>
  tower(async (t, pg, store) => {
    const d = dice(2027);
    const people = [];
    for (const sub of ['river', 'brook', 'hill', 'lake']) {
      const devices = [t.browser(), t.browser()];
      await devices[0].signIn(sub, { ...fighter, name: 'Người ' + sub });
      await devices[1].signIn(sub);
      const { account } = await devices[0].tower();
      people.push({ devices, account, has: blankProfile(), receipts: [] as string[], worth: 0, seen: [0, 0] });
    }
    const counts: Record<string, number> = {};
    for (let i = 0; i < 500; i++) {
      const who = d.one(people),
        n = d.below(2),
        device = who.devices[n];
      // The gateway counts by address, and this is a day of play in a minute.
      device.address = `10.2.0.${i >> 5}`;
      const kind = d.one(['run', 'run', 'again', 'import', 'save', 'forged', 'spend']);
      counts[kind] = (counts[kind] ?? 0) + 1;
      if (kind === 'run') {
        const reached = { wave: 1 + d.below(40), points: d.below(9000), time: 30 + d.below(999) };
        const receipt = signed(who.account, reached);
        who.receipts.push(receipt);
        who.worth += ashFor(reached);
        expect((await device.tower({ action: 'receipt', receipt })).status).toBe(200);
      } else if (kind === 'again') {
        if (who.receipts.length) expect((await device.tower({ action: 'receipt', receipt: d.one(who.receipts) })).status).toBe(200);
      } else if (kind === 'forged') {
        const receipt = who.receipts.length ? d.one(who.receipts).slice(0, -3) : 'x.y.z';
        expect((await device.tower({ action: 'receipt', receipt })).status).toBe(409);
      } else if (kind === 'spend') {
        const { id } = (await store().lookup(device.token))!;
        const { ash, version, owned } = await heroOf(store(), device);
        if (ash >= 36 && !owned.includes('link'))
          await store().command(id, randomUUID(), 'link', version, (h) => {
            h.ash -= 36;
            h.owned.push('link');
            return 'Đã mở Liên Hoàn';
          });
      } else {
        const mine = someProfile(d);
        const what = { action: kind, profile: mine, ...(kind === 'import' && { id: randomUUID() }) };
        let answer = await device.tower({ ...what, version: who.seen[n], ...(kind === 'save' && { profile: join(who.has, mine) }) });
        if (answer.stale) {
          const profile = kind === 'save' ? join(readProfile(answer.profile), mine) : mine;
          answer = await device.tower({ ...what, version: answer.version, profile });
        }
        expect(answer.status, JSON.stringify(answer.error)).toBe(200);
        who.seen[n] = answer.version;
        expect(holds(readProfile(answer.profile), readSent(mine)!)).toEqual([]);
        who.has = readProfile(answer.profile);
      }
    }
    expect(Object.values(counts).reduce((a, b) => a + b)).toBe(500);
    for (const { devices, worth, has } of people) {
      const { today, profile } = await devices[0].tower();
      expect(today.paid).toBe(Math.min(DAILY_ASH, worth));
      const hero = await heroOf(store(), devices[0]);
      expect(hero.ash).toBe(today.paid - (hero.owned.includes('link') ? 36 : 0));
      expect(hero.xp).toBe(0);
      expect(holds(readProfile(profile), has)).toEqual([]);
    }
    const audit = await checkWallets(pg);
    expect(audit).toMatchObject({ unbalanced: false, wrongReceipts: 0, unexplainedAsh: 0, richDays: 0, ash: { difference: 0 } });
    expect(audit.rewardAsh).toBe(people.reduce((n, { worth }) => n + Math.min(DAILY_ASH, worth), 0));
  }), 300_000);
