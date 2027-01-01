/** The seasons as the open world keeps them: one calendar for the Tower and the arena, what counts for which, and what it
 * leaves with somebody. The clock is that of the database, and the tests move it. The boards of the Tower themselves are in
 * tests/boardSeasons.test.ts. */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { askTerms } from '../../server/almanac';
import { stampOf, type RunDetails } from '../../server/protocol';
import { playerMark, type Receipt } from '../../server/receipt';
import { disguise, Store } from '../../server/store';
import { operate } from '../../server/world/handover';
import { season } from '../../server/world/order';
import type { WorldStore } from '../../server/world/store';
import { calendarOf, giveHonours } from '../../server/world/terms';
import { accountMark } from '../../server/world/tower';
import type { Calling } from '../../src/world/callings';
import type { Match, Round } from '../../src/world/versus';
import { fighter, household, lodge, minute, take } from './household';
import { isolated, setClock } from './isolated';

const url = process.env.WORLD_TEST_DB;
const all = 'all,account,tower,season';
const [MINUTE, HOUR, DAY] = [60_000, 3600_000, 86400_000];
const WEEK = 7 * DAY;
/** A Monday. */
const FIRST = Date.UTC(2027, 2, 1);
const one = { begins: FIRST, ends: FIRST + 8 * WEEK },
  two = { begins: FIRST + 9 * WEEK, ends: FIRST + 17 * WEEK };
const plan = (db: pg.Client, terms: { begins: number; ends: number }[]) =>
  Promise.all(
    terms.map(({ begins, ends }, i) =>
      db.query('INSERT INTO world_rank_term(number,begins,ends) VALUES ($1,to_timestamp($2/1000.0),to_timestamp($3/1000.0))', [i + 1, begins, ends]),
    ),
  );

type Somebody = { id: string; token: string; account: string; name: string };
async function linked(store: WorldStore, db: pg.Client, name: string): Promise<Somebody> {
  const who = { issuer: 'example', subject: randomUUID() },
    { token, id } = await store.login({ who, current: '', expected: null, label: 'Web' }, name),
    { rows } = await db.query('SELECT id FROM world_account WHERE fighter=$1', [id]);
  // Weeks go by in these tests, and nobody has to sign in again.
  await db.query("UPDATE world_device SET expires='infinity'");
  return { id, token, account: rows[0].id, name };
}
const holderOf = ({ account, id }: Somebody) => ({ id: account, fighter: id }) as Parameters<WorldStore['seasons']>[0];
const round: Round = { winner: 0, might: [1000, 1000], blades: ['slash', 'crush'], score: [1, 0], duration: 40, sets: [0, 0] };
const match = (a: Somebody, b: Somebody, over: Partial<Match> = {}): Match => ({
  ...{ id: randomUUID(), war: false, members: [a, b].map(({ id, name }) => ({ id, name })), blades: ['slash', 'crush'], score: [2, 0], winner: 0 },
  ...{ duration: 80, objectives: [0, 0], arena: true, ranked: true, might: [1000, 1000], rounds: [round, round] },
  ...over,
});
const write = (store: WorldStore, m: Match) => store.persist([{ grants: {}, match: m }], 0, []);
/** A receipt of the board for a run it has taken in at this moment. */
const proven = (who: Somebody, wave: number, at: number, calling: Calling = 'sword'): Receipt => ({
  ...{ run: randomUUID(), player: playerMark(who.account), account: accountMark(who.account), wave, points: 100 * wave, kills: 9, time: 40 * wave },
  ...{ season: stampOf(at), at, calling },
});
const honoursOf = async (store: WorldStore, who: Somebody) => ((await store.seasons(holderOf(who))).honours ?? []).map(({ term, mode, title }) => `${mode} ${term}: ${title}`);

describe.skipIf(!url)('two whole seasons', () => {
  it('count for the Tower and both ladders by one calendar, close by themselves and leave a title', () =>
    isolated(
      async (current, _, db) => {
        const store = current(),
          board = new Store(':memory:');
        const at = async (time: number) => {
          await setClock(db, time);
          await minute(store);
          board.learn((await calendarOf(db)).terms, time);
          return time;
        };
        await at(FIRST - WEEK);
        const [a, b] = [await linked(store, db, 'Miên'), await linked(store, db, 'Sương')];
        const others = await Promise.all(['C', 'D', 'E', 'F', 'G', 'H'].map((n) => linked(store, db, n + 'n')));
        /** The way of a run through both servers. */
        const climb = async (who: Somebody, wave: number, time: number, calling: Calling = 'sword') => {
          const player = disguise(who.account),
            run = board.begin(time - HOUR, 'rules'),
            result = { wave, points: 100 * wave, kills: 9, time: 40 * wave };
          board.queue(run, player, who.name, result, { rules: 'rules', tape: new Uint8Array([1]), longest: 9999 }, time, null, calling);
          board.settle(run, { calling, season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} } satisfies RunDetails);
          const { at: taken, ...proof } = board.proofOf(run, player, time)!;
          await store.redeemRun(who.token, { ...proof, at: taken, run, player: playerMark(player), account: accountMark(who.account), season: stampOf(taken) });
        };
        const lines = (span: 'term' | 'term-1' | 'all', time: number) => board.board(span, null, time).rows.map(({ name, wave }) => `${name}: ${wave}`);
        await plan(db, [one, two]);

        // Before the first one everything goes on as it did, and counts for no season.
        let now = await at(FIRST - DAY);
        await climb(a, 28, now);
        await write(store, match(a, b));
        expect((await store.standing(a.id)).term).toBe(0);
        expect(await store.seasons(holderOf(a))).toMatchObject({ bring: ['tower', 'arena', 'even'], terms: [{ number: 1 }, { number: 2 }] });
        expect(await store.seasons(holderOf(a))).not.toHaveProperty('best');

        now = await at(FIRST + DAY);
        await climb(a, 12, now);
        await climb(a, 21, now + MINUTE, 'fist');
        await climb(b, 9, now);
        for (const other of others) await write(store, match(a, other));
        // With equal numbers it is a ladder of its own, and five matches on both together are not enough for a title.
        for (const other of others) await write(store, match(b, other, { even: true }));
        for (const other of others.slice(0, 4)) await write(store, match(a, other, { even: true }));
        expect(await store.standing(a.id)).toMatchObject({ term: 1, played: 6 });
        expect(await store.standing(a.id, 'even')).toMatchObject({ term: 1, played: 4 });
        expect(await store.standing(b.id, 'even')).toMatchObject({ term: 1, played: 6 });
        const [high] = [(await store.standing(a.id)).rating];
        // The highest title counts, not the last one.
        await at(FIRST + 10 * DAY);
        for (const other of others) await write(store, match(a, other, { winner: 1, score: [0, 2] }));
        expect((await store.standing(a.id)).rating).toBeLessThan(high);
        expect((await store.seasons(holderOf(a))).best).toEqual({ term: 1, wave: 21, calling: 'fist' });
        expect(await honoursOf(store, a)).toEqual([]);

        // The end. The last word of the season is what was there before it.
        now = await at(one.ends - 1000);
        await climb(b, 10, now);
        now = await at(one.ends + HOUR);
        await climb(a, 40, now);
        await climb(b, 39, now);
        const late = match(a, b);
        await write(store, late);
        expect((await db.query('SELECT why,term FROM world_rank_match WHERE match=$1', [late.id])).rows).toEqual([{ why: 'closed', term: null }, { why: 'closed', term: null }]);
        expect(lines('term', now)).toEqual(['Miên: 21', 'Sương: 10']);
        expect(lines('all', now)).toEqual(['Miên: 40', 'Sương: 39']);
        expect(await honoursOf(store, a)).toEqual(['tower 1: watch3', 'arena 1: river']);
        expect(await honoursOf(store, b)).toEqual(['tower 1: watch1', 'even 1: step']);
        expect(await honoursOf(store, others[0])).toEqual([]);

        now = await at(two.begins + DAY);
        expect(await store.standing(a.id)).toMatchObject({ term: 2, rating: 1000, played: 0 });
        expect(await store.standing(b.id, 'even')).toMatchObject({ term: 2, rating: 1000, played: 0 });
        expect(await store.seasons(holderOf(a))).not.toHaveProperty('best');
        await climb(a, 31, now);
        for (const other of others) await write(store, match(b, other));
        expect(lines('term', now)).toEqual(['Miên: 31']);
        const kept = await store.ranking('all', 0, a.id, 1);
        expect(kept).toMatchObject({ term: 1, total: 7, you: { played: 12 }, calendar: { terms: [{ number: 1 }, { number: 2 }] } });
        expect(kept).not.toHaveProperty('ends');
        expect(await store.ranking('all', 0, b.id, 1, 'even')).toMatchObject({ term: 1, total: 8, you: { place: 1, played: 6 } });
        expect(await store.ranking('all', 0, b.id, 2, 'even')).toMatchObject({ term: 2, total: 0 });

        now = await at(two.ends + 30 * WEEK);
        expect(await honoursOf(store, a)).toEqual(['tower 2: watch5', 'tower 1: watch3', 'arena 1: river']);
        expect(await honoursOf(store, b)).toEqual(['arena 2: river', 'tower 1: watch1', 'even 1: step']);
        expect(lines('term-1', now)).toEqual(['Miên: 21', 'Sương: 10']);
        // Nothing was taken from what they have in the open world.
        const ash = (await store.lookup(a.token))!.hero.ash;
        await store.seasons(holderOf(a));
        expect((await store.lookup(a.token))!.hero.ash).toBe(ash);
        board.close();
      },
      all,
      true,
    ));

  it('leave a match that runs over the end to the time at which it is over', () =>
    isolated(
      async (store, _, db) => {
        await plan(db, [{ begins: FIRST, ends: one.ends }, { begins: one.ends, ends: one.ends + 8 * WEEK }]);
        await setClock(db, one.ends - MINUTE);
        const [a, b] = [await linked(store(), db, 'Miên'), await linked(store(), db, 'Sương')];
        const begun = match(a, b);
        await setClock(db, one.ends + MINUTE);
        await write(store(), begun);
        expect((await db.query('SELECT DISTINCT term,why FROM world_rank_match')).rows).toEqual([{ term: 2, why: null }]);
      },
      all,
      true,
    ));
});

describe.skipIf(!url)('a run of Tầng Kiếp', () => {
  it('pays like any other, and is no record of the usual Tower nor of its season', () =>
    isolated(
      async (store, _, db) => {
        await plan(db, [one]);
        await setClock(db, FIRST + DAY);
        const a = await linked(store(), db, 'Miên');
        const paid = async (receipt: Receipt) => (await store().redeemRun(a.token, receipt))?.brought;
        const sworn = await paid({ ...proven(a, 30, FIRST + DAY), sworn: 2 });
        const climbs = async () => (await db.query('SELECT wave FROM world_term_climb')).rows;
        expect([sworn?.wave, await climbs()]).toEqual([30, []]);
        expect(sworn?.ash).toBeGreaterThan(0);
        await paid(proven(a, 12, FIRST + DAY));
        expect(await climbs()).toEqual([{ wave: 12 }]);
      },
      all,
      true,
    ));
});

describe.skipIf(!url)('what a season leaves', () => {
  it('is given once, however often and from however many sides it is asked for', () =>
    isolated(
      async (store, _, db) => {
        await plan(db, [one]);
        await setClock(db, FIRST + DAY);
        const a = await linked(store(), db, 'Miên');
        await store().redeemRun(a.token, proven(a, 26, FIRST + DAY));
        await setClock(db, one.ends + 1);
        // Two servers that know nothing of each other, each with a connection of its own.
        const dsn = new URL(url!),
          [{ path }] = (await db.query("SELECT current_setting('search_path') AS path")).rows;
        dsn.searchParams.set('options', '-c search_path=' + path.replaceAll(' ', ''));
        const sides = await Promise.all([0, 1].map(async () => {
          const side = new pg.Client({ connectionString: dsn.href });
          await side.connect();
          return side;
        }));
        const given = await Promise.all(sides.flatMap((side) => Array.from({ length: 5 }, () => giveHonours(side, a.account, a.id))));
        expect(given.reduce((sum, n) => sum + n, 0)).toBe(1);
        await Promise.all(sides.map((side) => side.end()));
        const [first] = (await db.query('SELECT title,reached,at FROM world_term_honour')).rows;
        expect(first).toMatchObject({ title: 'watch4', reached: 26 });
        await Promise.all(Array.from({ length: 10 }, () => store().seasons(holderOf(a))));
        expect((await db.query('SELECT title,reached,at FROM world_term_honour')).rows).toEqual([first]);
      },
      all,
      true,
    ));

  it('rises with a receipt that comes days after the end, and never falls', () =>
    isolated(
      async (store, _, db) => {
        await plan(db, [one]);
        await setClock(db, one.ends - HOUR);
        const a = await linked(store(), db, 'Miên');
        await store().redeemRun(a.token, proven(a, 16, one.ends - HOUR));
        await setClock(db, one.ends + DAY);
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch2']);
        await store().redeemRun(a.token, proven(a, 22, one.ends - 1));
        await store().redeemRun(a.token, proven(a, 30, one.ends));
        await store().redeemRun(a.token, proven(a, 11, one.ends - 2));
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch3']);
        // Nobody has a season without an account, and floors below the first title bring none.
        expect(await store().seasons()).toEqual({ now: expect.any(Number), bring: ['tower', 'arena', 'even'], terms: [{ number: 1, ...one }] });
      },
      all,
      true,
    ));

  it('stays when the clock goes back, and is there after a server that has slept over the end', () =>
    isolated(
      async (store, reopen, db) => {
        await plan(db, [one, two]);
        await setClock(db, one.ends - 30 * MINUTE);
        const a = await linked(store(), db, 'Miên');
        await store().redeemRun(a.token, proven(a, 15, one.ends - 30 * MINUTE));
        // It went to sleep before the end and wakes up in the next season.
        await setClock(db, two.begins + DAY);
        await reopen();
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch2']);
        // An hour is lived twice around the end. What comes in then belongs to the season again.
        await setClock(db, one.ends + 10 * MINUTE);
        await setClock(db, one.ends - 50 * MINUTE);
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch2']);
        expect((await store().standing(a.id)).term).toBe(1);
        await store().redeemRun(a.token, proven(a, 20, one.ends - 50 * MINUTE));
        await setClock(db, one.ends + 20 * MINUTE);
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch3']);
        expect((await db.query('SELECT 1 FROM world_term_honour')).rowCount).toBe(1);
      },
      all,
      true,
    ));

  it('stays while seasons are switched off, and what is climbed meanwhile counts', () =>
    isolated(
      async (store, reopen, db) => {
        await plan(db, [one]);
        await setClock(db, FIRST + DAY);
        const a = await linked(store(), db, 'Miên');
        await store().redeemRun(a.token, proven(a, 12, FIRST + DAY));
        await reopen('all,account,tower');
        expect(store().season).toBe(false);
        expect(await store().ranking('all', 0, a.id, 1)).not.toHaveProperty('calendar');
        await store().redeemRun(a.token, proven(a, 17, FIRST + DAY));
        await setClock(db, one.ends + DAY);
        await reopen(all);
        expect(await honoursOf(store(), a)).toEqual(['tower 1: watch2']);
        await reopen('all,season');
        expect(store().season).toBe(false);
      },
      all,
      true,
    ));

  it('goes along when an account is taken back into another one, and is gone with an account that is erased', () =>
    lodge(
      async (t, db, store) => {
        await plan(db, [one]);
        await setClock(db, FIRST + DAY);
        const { owner, codes } = await household(t, db),
          other = t.browser();
        await other.signIn('sea');
        const accounts = (await db.query('SELECT id,fighter FROM world_account ORDER BY fighter NULLS LAST')).rows,
          [mine, theirs] = accounts.map(({ id, fighter }) => ({ id: fighter, account: id, name: '', token: '' }));
        await db.query("UPDATE world_device SET expires='infinity'");
        await db.query("UPDATE world_account_device SET expires='infinity'");
        await store().redeemRun(owner.token, proven(mine, 12, FIRST + DAY));
        await store().redeemRun(other.token, proven(theirs, 24, FIRST + DAY, 'fist'));
        await setClock(db, one.ends + DAY);
        expect((await owner.read()).season.honours).toEqual([{ term: 1, mode: 'tower', title: 'watch1' }]);
        expect((await other.read()).season.honours).toEqual([{ term: 1, mode: 'tower', title: 'watch3' }]);
        await take(other, 'sea', codes[0]);
        expect((await db.query('SELECT account,title FROM world_term_honour')).rows).toEqual([{ account: mine.account, title: 'watch3' }]);
        expect((await db.query('SELECT calling,wave FROM world_term_climb ORDER BY wave')).rows).toEqual([{ calling: 'sword', wave: 12 }, { calling: 'fist', wave: 24 }]);
        await db.query('DELETE FROM world_account');
        for (const table of ['world_term_climb', 'world_term_honour']) expect((await db.query('SELECT 1 FROM ' + table)).rowCount).toBe(0);
      },
      { features: all, clocked: true },
    ));
});

describe.skipIf(!url)('over HTTP', () => {
  it('tells the board server when the seasons are, and everybody else', () =>
    lodge(
      async (t, db, store, reopen) => {
        expect(await askTerms(t.api)).toEqual([]);
        await plan(db, [one, two]);
        await db.query(`UPDATE world_rank_term SET name='{"vi":"Mùa thứ nhất","en":"Season One"}' WHERE number=1`);
        Reflect.set(store(), 'told', { at: 0 });
        expect(await askTerms(t.api)).toEqual([{ number: 1, ...one, name: { vi: 'Mùa thứ nhất', en: 'Season One' } }, { number: 2, ...two }]);
        expect((await t.browser().read()).season).toMatchObject({ terms: [{ number: 1 }, { number: 2 }] });
        void reopen;
      },
      { features: all },
    ));

  it('has nothing of it while it is switched off', () =>
    lodge(async (t, db) => {
      await plan(db, [one]);
      expect(await askTerms(t.api)).toBeNull();
      const b = t.browser();
      await b.signIn('river', fighter);
      expect(await b.read()).not.toHaveProperty('season');
      expect((await b.read('/world/ranks?board=all&page=0')).status).toBe(200);
      expect((await b.read('/world/ranks?board=all&page=0&term=1')).status).toBe(404);
      expect((await b.post({ wear: null }, '/world/season')).status).toBe(404);
    }));

  it('lets somebody choose which title is shown', () =>
    lodge(
      async (t, db, store) => {
        await plan(db, [one]);
        await setClock(db, FIRST + DAY);
        const { owner } = await household(t, db),
          [{ id }] = (await db.query('SELECT id FROM world_account')).rows;
        await db.query("UPDATE world_device SET expires='infinity'");
        await store().redeemRun(owner.token, proven({ id: '', token: '', name: '', account: id }, 12, FIRST + DAY));
        await setClock(db, one.ends + DAY);
        expect((await owner.read()).season).not.toHaveProperty('worn');
        expect(await owner.post({ wear: 'tower-1' }, '/world/season')).toEqual({ status: 200, worn: 'tower-1' });
        expect((await owner.read()).season.worn).toBe('tower-1');
        // One that he does not have shows nothing.
        await owner.post({ wear: 'arena-1' }, '/world/season');
        expect((await owner.read()).season).not.toHaveProperty('worn');
        await owner.post({ wear: 'tower-1' }, '/world/season');
        expect((await owner.read()).season.honours).toEqual([{ term: 1, mode: 'tower', title: 'watch1' }]);
        await owner.post({ wear: null }, '/world/season');
        // He does not want to be called that, and it is remembered. Of the next one he has said nothing yet.
        expect((await owner.read()).season).not.toHaveProperty('worn');
        expect((await owner.read()).season.honours).toEqual([{ term: 1, mode: 'tower', title: 'watch1', off: true }]);
        await db.query("INSERT INTO world_term_honour(account,term,mode,title,reached) VALUES ($1,2,'tower','watch2',15)", [id]);
        expect((await owner.read()).season.honours).toEqual([{ term: 2, mode: 'tower', title: 'watch2' }, { term: 1, mode: 'tower', title: 'watch1', off: true }]);
        // One of the balanced ladder can be chosen like the others.
        await db.query("INSERT INTO world_term_honour(account,term,mode,title,reached) VALUES ($1,2,'even','cliff',1210)", [id]);
        expect(await owner.post({ wear: 'even-2' }, '/world/season')).toEqual({ status: 200, worn: 'even-2' });
        expect((await owner.read()).season).toMatchObject({ worn: 'even-2', honours: [{ title: 'watch2' }, { mode: 'even', title: 'cliff' }, { title: 'watch1' }] });
        for (const wrong of [{}, { wear: 5 }, { wear: 'tower' }, { wear: 'fair-2' }]) expect((await owner.post(wrong, '/world/season')).status).toBe(400);
        expect((await t.browser().post({ wear: null }, '/world/season')).status).toBe(401);
        expect((await owner.read('/world/ranks?board=all&page=0&term=1')).term).toBe(1);
        expect((await owner.read('/world/ranks?board=all&page=0&term=7')).term).toBe(1);
      },
      { features: all, clocked: true },
    ));
});

describe.skipIf(!url)('the order of the operator', () => {
  const on = 'all,account,tower,season';
  it('shows first what it would do, and begins a season only with go', () =>
    isolated(async (store, _, db) => {
      await setClock(db, FIRST - 3 * DAY);
      const [a, b] = [await linked(store(), db, 'Miên'), await linked(store(), db, 'Sương')];
      await write(store(), match(a, b));
      const c = await linked(store(), db, 'Đông');
      for (const other of [b, c]) await write(store(), match(a, other, { even: true }));
      expect(await season(db, [], on)).toEqual(['no season runs']);
      const shown = await season(db, ['begin', '2027-03-01'], on);
      expect(shown).toEqual([
        'season 1, "Mùa thứ nhất" / "Season One", to come',
        '  begins 2027-03-01 00:00 UTC (2027-03-01 07:00 in Vietnam)',
        '  ends   2027-04-26 00:00 UTC (2027-04-26 07:00 in Vietnam), after 56 days',
        '  the trial of the ranking ends with it. The points of 2 fighters on the ladder of the Open World and of 3 on the balanced one are wiped and cannot be had back',
        'nothing is written yet. The same with go at the end does it',
      ]);
      expect((await calendarOf(db)).terms).toEqual([]);
      expect((await season(db, ['begin', '2027-03-01', 'go'], on)).at(-1)).toMatch(/^written/);
      expect((await calendarOf(db)).terms).toEqual([{ number: 1, ...one, name: { vi: 'Mùa thứ nhất', en: 'Season One' } }]);
      // Whoever orders without the switch is told that nobody sees it.
      expect((await season(db, [], 'realm')).at(-1)).toMatch(/`season` is not switched on/);
      // `all` alone does not hold the Tower, and without the arena nobody plays for a place.
      expect((await season(db, [], 'all,account,season')).slice(-1)).toEqual(['`tower` is not switched on here, so no floor counts for a title']);
      const balanced = '`ranked_even` is not switched on here, so there are none on the balanced ladder either';
      expect((await season(db, [], 'realm,account,tower,season')).slice(-2)).toEqual(['`ranked` is not switched on here, so there are no matches to get a title for', balanced]);
      expect((await season(db, [], 'realm,arena,ranked,account,tower,season')).slice(-1)).toEqual([balanced]);
    }, 'all,account', true));

  it('refuses an overlap, a time that is over and what it cannot read', () =>
    isolated(async (_, __, db) => {
      await setClock(db, FIRST - DAY);
      const order = (...args: string[]) => season(db, [...args, 'go'], on);
      await expect(order('begin', '2027-02-01')).rejects.toThrow('at the earliest');
      await expect(order('begin', 'tomorrow')).rejects.toThrow('say when');
      await expect(order('begin', '2027-03-01T20:00')).rejects.toThrow('with its zone');
      await expect(order('begin', '2027-04-31')).rejects.toThrow('say when');
      await expect(order('begin', '2027-03-01', '0')).rejects.toThrow('how many weeks');
      await expect(order('end', '2027-03-05')).rejects.toThrow('none is planned');
      await expect(order('begins', '2027-03-01')).rejects.toThrow('use begin, end, name or drop');
      await order('begin', '2027-03-01');
      await expect(order('begin', '2027-04-25T23:59Z')).rejects.toThrow('cannot overlap');
      await expect(order('begin', '2027-02-28T12:00+07:00', '1')).rejects.toThrow('cannot overlap');
      await order('begin', '2027-04-26T00:00Z', '6');
      await expect(order('end', '2027-05-01')).rejects.toThrow('cannot overlap');
      expect((await season(db, ['end', '2027-04-20T19:00+07:00'], on))[0]).toContain('until now it was to end 2027-04-26 00:00 UTC');
      await order('end', '2027-04-20T19:00+07:00');
      await order('name', '2', 'Mùa Sương', 'Season of Mist');
      const { terms } = await calendarOf(db);
      expect(terms).toEqual([
        { number: 1, begins: FIRST, ends: Date.UTC(2027, 3, 20, 12), name: { vi: 'Mùa thứ nhất', en: 'Season One' } },
        { number: 2, begins: one.ends, ends: one.ends + 6 * WEEK, name: { vi: 'Mùa Sương', en: 'Season of Mist' } },
      ]);
      // The board asks once a minute. A season that it has not heard is called off would begin there.
      await setClock(db, one.ends - 9 * MINUTE);
      await expect(order('drop')).rejects.toThrow('10 minutes before that');
      await setClock(db, one.ends - 11 * MINUTE);
      await order('drop');
      await expect(order('drop')).rejects.toThrow('has not begun');
      expect((await calendarOf(db)).terms).toHaveLength(1);
    }, 'all,account', true));

  it('goes the way of every other order, and writes nothing without go', () =>
    isolated(async (_, __, db) => {
      const dsn = new URL(url!),
        [{ path }] = (await db.query("SELECT current_setting('search_path') AS path")).rows;
      dsn.searchParams.set('options', '-c search_path=' + path.replaceAll(' ', ''));
      const day = new Date(Date.now() + 3 * DAY).toISOString().slice(0, 10);
      await operate(['--season', 'begin', day], dsn.href);
      expect((await calendarOf(db)).terms).toEqual([]);
      await operate(['--season', 'begin', day, '2', 'go'], dsn.href);
      expect((await calendarOf(db)).terms).toMatchObject([{ number: 1, begins: Date.parse(day), ends: Date.parse(day) + 2 * WEEK }]);
      expect((await operate(['--season'], dsn.href))[0]).toContain('season 1');
    }, 'all,account'));
});
