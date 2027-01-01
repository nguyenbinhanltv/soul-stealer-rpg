/** The arena has two rankings. What holds for one is in `ranked.test.ts`, and here is that they never mix. */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { onTrial } from '../../server/world/ranked';
import type { WorldStore } from '../../server/world/store';
import { DAILY_ASH } from '../../src/tower/rewards';
import { ashFor, early, locks, perOpponent } from '../../src/world/ranks';
import { isolated } from './isolated';
import { codesIn, count, earlier, linked, match, round, write, type Somebody } from './ladder';

const all = 'all,account',
  even = { even: true } as const;
const points = async (store: WorldStore, { id }: Somebody) => [(await store.standing(id)).rating, (await store.standing(id, 'even')).rating];

describe.skipIf(!process.env.WORLD_TEST_DB)('the two ladders of the arena', () => {
  it('have points, boards and matches of their own, also after a restart', () =>
    isolated(async (store, reopen, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương', 'fist')];
      const fought = match(a, b, { ...even, callings: ['seal', 'fist'] });
      await write(store(), fought);
      await reopen();
      await write(store(), fought);
      expect(await points(store(), a)).toEqual([1000, 1016]);
      const { rows } = await pg.query("SELECT detail FROM world_receipt WHERE character_id=$1 AND source LIKE 'battle/%'", [a.id]);
      expect(rows.flatMap((r) => codesIn(r.detail.said))).toEqual(['receipts.match', 'things.fairArena', 'things.won', 'receipts.rated', 'receipts.medal']);
      expect((await store().standing(a.id, 'even')).own).toEqual({ seal: { rating: 1016, played: 1 } });
      expect(await store().ranking('all', 0, a.id)).toMatchObject({ total: 0, rows: [] });
      expect(await store().ranking('fist', 0, a.id, undefined, 'even')).toMatchObject({ total: 1, rows: [{ name: 'Sương', rating: 984 }] });
      await write(store(), match(b, a, { callings: ['fist', 'sword'] }));
      expect([await points(store(), a), await points(store(), b)]).toEqual([
        [968, 1016],
        [1032, 984],
      ]);
      expect([await count(pg, 'world_rank_match'), await count(pg, 'world_rank_even_match')]).toEqual([2, 2]);
    }, all));

  it('of equal numbers ask nobody how strong they are, and count half against somebody who is new to it', () =>
    isolated(async (store) => {
      const [a, b, c] = await Promise.all(['Miên', 'Sương', 'Lam'].map((name) => linked(store(), name)));
      // What both are worth outside, which the first round still shows, is not what they have fought with.
      const apart = { ...even, might: [1900, 1000] as [number, number], rounds: [round(0, [1900, 1000]), round(0, [1900, 1000])] };
      const points = async (who: Somebody) => (await store().standing(who.id, 'even')).rating;
      await write(store(), match(a, b, apart));
      expect([await points(a), await points(b)]).toEqual([1016, 984]);
      // On the other ladder it counts, and nobody is spared for being new.
      await write(store(), match(a, b, { ...apart, even: undefined }));
      const own = await Promise.all([a, b].map(async ({ id }) => (await store().standing(id)).rating));
      expect(own).toEqual([1009, 991]);
      for (let i = 0; i < early.matches - 1; i++) await write(store(), match(a, (await linked(store(), 'Khách ' + i)), { ...even, winner: null, score: [1, 1] }));
      expect(await store().standing(a.id, 'even')).toMatchObject({ played: early.matches });
      const before = [await points(a), await points(c)];
      await write(store(), match(a, c, even));
      // Eight at most for whoever has settled, and the whole of the double for the one who is new and has met one who is not.
      const [won, lost] = [(await points(a)) - before[0], (await points(c)) - before[1]];
      expect([won, lost]).toEqual([expect.any(Number), expect.any(Number)]);
      expect(won).toBeGreaterThan(5);
      expect(won).toBeLessThanOrEqual(8);
      expect(lost).toBeLessThanOrEqual(-28);
    }, all));

  it('let the same two play for each of them so many times a day', () =>
    isolated(async (store) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      for (let i = 0; i <= perOpponent; i++) for (const over of [{}, even]) await write(store(), match(a, b, over));
      for (const of of ['own', 'even'] as const) expect(await store().standing(a.id, of)).toMatchObject({ played: perOpponent });
    }, all));

  it('bring no more ash in a day than the Tower has left of it', () =>
    isolated(async (store, _, pg) => {
      const [a, b, c] = await Promise.all(['Miên', 'Sương', 'Lam'].map((name) => linked(store(), name)));
      const ash = async () => (await pg.query("SELECT (hero->>'ash')::int AS ash FROM world_character WHERE id=$1", [a.id])).rows[0].ash;
      // All that a day may bring, but for one victory and five more.
      const climbed = DAILY_ASH - ashFor.won - 5;
      await pg.query(
        `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash,detail)
         SELECT id,'tower/'||gen_random_uuid(),'tower:1:0','',(hero->>'version')::int+1,0,(hero->>'ash')::int+$2,
          jsonb_build_object('came',jsonb_build_object('ash',$2::int)) FROM world_character WHERE id=$1`,
        [a.id, climbed],
      );
      await pg.query(
        `UPDATE world_character SET hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+$2,'version',(hero->>'version')::int+1) WHERE id=$1`,
        [a.id, climbed],
      );
      const before = await ash(),
        came: number[] = [];
      for (const [other, over] of [[b, even], [c, {}], [c, even]] as const) {
        await write(store(), match(a, other, over));
        came.push((await ash()) - before);
      }
      expect(came).toEqual([ashFor.won, ashFor.won + 5, ashFor.won + 5]);
      // The points do not wait for the next day.
      expect(await points(store(), a)).toEqual([1032, expect.any(Number)]);
      expect(await store().standing(a.id, 'even')).toMatchObject({ played: 2 });
    }, all));

  it('both wait for whoever has left a match on either', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      const wait = async (of: 'own' | 'even') => Math.round(((await store().standing(a.id, of)).until! - Date.now()) / 60000);
      await write(store(), match(a, b, { ...even, winner: 1, score: [0, 0], rounds: [], forfeited: a.id }));
      expect([await wait('own'), await wait('even')]).toEqual([locks[0], locks[0]]);
      expect(await points(store(), a)).toEqual([1000, 984]);
      // Before it had begun, and on the other one: the second time within a day.
      expect(await store().desert(randomUUID(), a.id, b.id, 'sword')).toMatchObject({ own: { rating: 1000, costs: locks[2] }, even: { rating: 984 } });
      expect([await wait('own'), await wait('even')]).toEqual([locks[1], locks[1]]);
      await store().desert(randomUUID(), b.id, a.id, 'sword', 'even');
      expect(await count(pg, 'world_rank_even_match WHERE left_it')).toBe(2);
      await earlier(pg, '25 hours');
      expect((await store().standing(a.id, 'even')).until).toBeUndefined();
    }, all));

  it('begin anew together when the trial ends', () =>
    isolated(async (store, _, pg) => {
      const [a, b, c] = await Promise.all(['Miên', 'Sương', 'Lam'].map((name) => linked(store(), name)));
      await write(store(), match(a, b));
      await write(store(), match(a, c, even));
      expect(await onTrial(pg)).toEqual({ own: 2, even: 2 });
      await pg.query("INSERT INTO world_rank_term VALUES (1,now()-interval '1 hour',now()+interval '8 weeks')");
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      expect([await count(pg, 'world_rank'), await count(pg, 'world_rank_even')]).toEqual([0, 0]);
      await write(store(), match(a, b, even));
      expect(await store().standing(a.id, 'even')).toMatchObject({ term: 1, rating: 1016, played: 1 });
      expect(await store().ranking('all', 0, a.id, undefined, 'even')).toMatchObject({ term: 1, total: 2 });
    }, all));

  it.each([
    ['by this release', []],
    ['by an earlier one, which knows of one ladder only', ['erased']],
    ['by an earlier one that has marked it as finished', ['erased', 'forgotten']],
  ])('and everything around them forget whoever is erased %s', (_name, notes) =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await write(store(), match(a, b));
      await write(store(), match(a, b, even));
      for (const { id } of [a, b]) {
        await pg.query('INSERT INTO world_arena_guest(fighter) VALUES ($1)', [id]);
        await pg.query("INSERT INTO world_browser(fighter,browser) VALUES ($1,'same')", [id]);
      }
      if (notes.length) await pg.query('INSERT INTO world_access(owner,kind) SELECT $1,unnest($2::text[])', [b.id, notes]);
      else {
        await store().erase(b.id);
        await pg.query("UPDATE world_character SET erase_at=now()-interval '1 minute' WHERE id=$1", [b.id]);
      }
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      for (const table of ['world_rank', 'world_rank_match', 'world_rank_even', 'world_rank_even_match', 'world_arena_guest', 'world_browser'])
        expect([table, await count(pg, `${table} WHERE fighter=$1`, [b.id]), (await count(pg, table)) > 0]).toEqual([table, 0, true]);
      for (const table of ['world_rank_match', 'world_rank_even_match'])
        expect(await count(pg, `${table} WHERE opposed IS NOT NULL`)).toBe(0);
    }, all));

  it('are added to what an earlier release has left, whose honours stay as they are', () =>
    isolated(async (store, reopen, pg) => {
      const { id } = await linked(store(), 'Miên'),
        honour = (term: number, mode: string) =>
          pg.query(
            `INSERT INTO world_term_honour(account,term,mode,title,reached) SELECT id,$2,$3,'river',1100 FROM world_account WHERE fighter=$1`,
            [id, term, mode],
          );
      // As the release before this one has made it.
      await pg.query(`DROP TABLE world_rank_even,world_rank_even_match,world_arena_guest,world_browser;
        DELETE FROM world_migration WHERE version=13; DELETE FROM world_term_honour;
        ALTER TABLE world_term_honour DROP CONSTRAINT world_term_honour_mode_check, ADD CHECK (mode IN ('tower','arena'))`);
      await honour(1, 'arena');
      await expect(honour(1, 'even')).rejects.toThrow('world_term_honour_mode_check');
      const before = (await pg.query('SELECT * FROM world_term_honour')).rows;
      await reopen();
      expect((await pg.query('SELECT * FROM world_term_honour')).rows).toEqual(before);
      expect(await count(pg, 'world_migration WHERE version=13')).toBe(1);
      await honour(1, 'even');
      await expect(honour(2, 'market')).rejects.toThrow('world_term_honour_mode_check');
      // A second start finds everything in its place.
      await reopen();
      expect(await count(pg, 'world_term_honour')).toBe(2);
      expect(await count(pg, "pg_constraint WHERE conrelid='world_term_honour'::regclass AND contype='c' AND conname LIKE '%mode%'")).toBe(1);
    }, all));
});
