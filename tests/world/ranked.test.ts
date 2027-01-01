/** Matches for a place, as the database keeps them: once each, never more than a day allows, and gone with whoever is
 * erased. The points themselves are in `ranks.test.ts`, the search in `rankedQueue.test.ts`. */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type pg from 'pg';
import { checkWallets } from '../../server/world/books';
import { gone } from '../../server/world/erase';
import { judge } from '../../server/world/ranked';
import { leftToday } from '../../server/world/rewards';
import type { WorldStore } from '../../server/world/store';
import { DAILY_ASH } from '../../src/tower/rewards';
import type { Family } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { ashFor, boardPage, locks, perOpponent, rating } from '../../src/world/ranks';
import type { Match, Round, Side } from '../../src/world/versus';
import { accountMark } from '../../server/world/tower';
import { stampOf } from '../../server/protocol';
import { playerMark, Reader, Signer } from '../../server/receipt';
import { receiptKeys, runId } from '../receiptKeys';
import { fighter, lodge } from './household';
import { isolated } from './isolated';

const url = process.env.WORLD_TEST_DB;
const all = 'all,account';
type Somebody = { id: string; token: string; name: string };
/** Somebody who has signed in and made a fighter. */
async function linked(store: WorldStore, name: string, calling?: Calling): Promise<Somebody> {
  const who = { issuer: 'example', subject: randomUUID() },
    { token, id } = await store.login({ who, current: '', expected: null, label: 'Web' }, name, calling);
  return { id, token, name };
}
/** Every code in what a receipt says, from the outside in. */
const codesIn = (said: unknown): string[] =>
  [...JSON.stringify(said).matchAll(/"code":"([\w.]+)"/g)].map((m) => m[1]);
const blades: [Family, Family] = ['slash', 'crush'];
const round = (winner: Side | null, might: [number, number] = [1000, 1000]): Round => ({
  ...{ winner, might, blades, score: [0.5, 1], duration: 40, sets: [0, 0] },
});
/** A match that both have looked for, won by the first in two rounds unless \`over\` says otherwise. */
const match = (a: Somebody, b: Somebody, over: Partial<Match> = {}): Match => ({
  ...{ id: randomUUID(), war: false, members: [a, b].map(({ id, name }) => ({ id, name })), blades, score: [2, 0], winner: 0 },
  ...{ duration: 80, objectives: [0, 0], arena: true, ranked: true, might: [1000, 1000], rounds: [round(0), round(0)] },
  ...over,
});
const write = (store: WorldStore, m: Match) => store.persist([{ grants: {}, match: m }], 0, []);
const heroOf = async (store: WorldStore, s: Somebody) => (await store.lookup(s.token))!.hero;
const ashOf = async (store: WorldStore, s: Somebody) => (await heroOf(store, s)).ash;
const last = async (store: WorldStore, s: Somebody) => (await heroOf(store, s)).journey!.record!.last[0];
const points = async (store: WorldStore, ...people: Somebody[]) => {
  const list = [];
  for (const { id } of people) list.push((await store.standing(id)).rating);
  return list;
};
const books = async (pg: pg.Client) => {
  const { unbalanced, richDays } = (await checkWallets(pg)) as { unbalanced: boolean; richDays?: number };
  return { unbalanced, richDays };
};
const count = async (pg: pg.Client, sql: string, values: unknown[] = []) => Number((await pg.query(`SELECT count(*) AS n FROM ${sql}`, values)).rows[0].n);
const earlier = (pg: pg.Client, time: string) => pg.query('UPDATE world_rank_match SET at=at-$1::interval', [time]);

describe.skipIf(!url)('a match for the place', () => {
  it('changes points, record and ash once, also when the same result comes ten times at once and after a restart', () =>
    isolated(async (store, reopen, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')],
        m = match(a, b),
        before = [await ashOf(store(), a), await ashOf(store(), b)];
      const told = await Promise.all(Array.from({ length: 10 }, () => write(store(), m)));
      expect(told.filter((rows) => rows.length)).toHaveLength(1);
      await reopen();
      await write(store(), m);
      // The first five matches count double.
      expect(await points(store(), a, b)).toEqual([1032, 968]);
      expect([await ashOf(store(), a), await ashOf(store(), b)]).toEqual([before[0] + ashFor.won, before[1] + ashFor.lost]);
      expect((await heroOf(store(), a)).journey!.record).toMatchObject({ count: 1, medals: 1, last: [{ id: m.id }] });
      expect((await last(store(), a)).ranked).toEqual({ from: 1000, to: 1032, own: { calling: 'sword', from: 1000, to: 1032 }, ash: ashFor.won, early: true });
      expect((await last(store(), b)).ranked).toEqual({ from: 1000, to: 968, own: { calling: 'sword', from: 1000, to: 968 }, ash: ashFor.lost, early: true });
      const { rows } = await pg.query('SELECT source,detail FROM world_receipt WHERE character_id=$1 ORDER BY revision', [a.id]);
      expect(rows.map((r) => r.source)).toEqual(['battle/' + m.id, 'arena/' + m.id]);
      expect(rows.flatMap((r) => codesIn(r.detail.said))).toEqual(['receipts.match', 'things.rankedArena', 'things.won', 'receipts.rated', 'receipts.medal', 'receipts.arena']);
      expect(rows[1].detail.came).toEqual({ ash: ashFor.won });
      expect(await books(pg)).toMatchObject({ unbalanced: false });
    }, all));

  it('of one round or another way of fighting changes no points', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await write(store(), { ...match(a, b), ranked: undefined });
      expect(await points(store(), a, b)).toEqual([1000, 1000]);
      expect((await last(store(), a)).ranked).toBeUndefined();
      expect(await count(pg, 'world_rank')).toBe(0);
      // A draw between two who are alike moves nobody, but it is a match like any other.
      await write(store(), match(a, b, { winner: null, score: [1, 1], rounds: [round(0), round(1), round(null)] }));
      expect(await points(store(), a, b)).toEqual([1000, 1000]);
      expect((await store().standing(a.id)).played).toBe(1);
      expect((await last(store(), a)).ranked).toMatchObject({ from: 1000, to: 1000, ash: ashFor.drawn });
    }, all));

  it('goes by what both brought: the stronger one gets less for a win and loses more', () =>
    isolated(async (store) => {
      const [a, b, c, d] = await Promise.all(['A', 'B', 'C', 'D'].map((n) => linked(store(), n + 'n')));
      // The first set was the weak one, so it is the rounds that count.
      await write(store(), match(a, b, { might: [1000, 1000], rounds: [round(0, [1000, 1000]), round(0, [1400, 1000])] }));
      expect(await points(store(), a, b)).toEqual([1017, 983]);
      await write(store(), match(c, d, { winner: 1, score: [0, 2], rounds: [round(1, [1200, 1000]), round(1, [1200, 1000])] }));
      expect(await points(store(), c, d)).toEqual([953, 1047]);
    }, all));

  it('keeps a rating for each class beside the general one', () =>
    isolated(async (store) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương', 'fist')];
      await write(store(), match(a, b, { callings: ['sword', 'fist'] }));
      await write(store(), match(a, b, { callings: ['seal', 'fist'] }));
      const now = await store().standing(a.id);
      expect(now).toMatchObject({ rating: 1058, played: 2, own: { sword: { rating: 1032, played: 1 }, seal: { rating: 1029, played: 1 } } });
      expect((await store().ranking('fist', 0, a.id)).rows.map((r) => r.name)).toEqual(['Sương']);
      expect((await store().ranking('seal', 0, a.id)).you).toMatchObject({ place: 1, rating: 1029, calling: 'seal' });
    }, all));

  it('is lost by whoever leaves it, who gets no ash and is kept from the next one for longer each time', () =>
    isolated(async (store, _, pg) => {
      const people = await Promise.all(['A', 'B', 'C', 'D', 'E'].map((n) => linked(store(), n + 'n')));
      const [a] = people,
        ash = await ashOf(store(), a);
      const wait = async () => {
        const { until = 0, costs } = await store().standing(a.id);
        return [Math.round((until - Date.now()) / 60000), costs];
      };
      expect(await wait()).toEqual([expect.any(Number), locks[0]]);
      expect((await store().standing(a.id)).until).toBeUndefined();
      await write(store(), match(a, people[1], { winner: 1, score: [0, 0], rounds: [], forfeited: a.id }));
      expect(await wait()).toEqual([2, 10]);
      expect((await last(store(), a)).ranked).toMatchObject({ from: 1000, to: 968, bare: 'left' });
      // Nobody had fought a round to its end, so the other one gets the points only.
      expect((await last(store(), people[1])).ranked).toMatchObject({ from: 1000, to: 1032, bare: 'short' });
      await write(store(), match(a, people[2], { winner: 1, score: [1, 0], rounds: [round(0)], forfeited: a.id }));
      expect(await wait()).toEqual([10, 60]);
      expect((await last(store(), people[2])).ranked).toMatchObject({ ash: ashFor.won });
      // Before it had begun there is no result, and no points are lost.
      const [now] = await points(store(), a),
        id = randomUUID();
      expect(await store().desert(id, a.id, people[3].id, 'sword')).toMatchObject({ own: { rating: now, costs: 60 } });
      await store().desert(id, a.id, people[3].id, 'sword');
      expect(await wait()).toEqual([60, 60]);
      expect(await count(pg, 'world_rank_match WHERE left_it')).toBe(3);
      expect(await ashOf(store(), a)).toBe(ash);
      // A day later nobody remembers it.
      await earlier(pg, '25 hours');
      expect(await store().standing(a.id)).toMatchObject({ costs: 2 });
      expect((await store().standing(a.id)).until).toBeUndefined();
    }, all));
});

describe.skipIf(!url)('two who hand each other points', () => {
  it('can do so three times a day, which is worth a bounded sum', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')],
        ash = [await ashOf(store(), a), await ashOf(store(), b)];
      for (let i = 0; i < 30; i++) await write(store(), match(a, b));
      const settled = await points(store(), a, b);
      expect(settled).toEqual([1080, 920]);
      expect([(await ashOf(store(), a)) - ash[0], (await ashOf(store(), b)) - ash[1]]).toEqual([
        perOpponent * ashFor.won,
        perOpponent * ashFor.lost,
      ]);
      // Whoever looks at the own page reads why, and the match still stands in the record.
      expect((await last(store(), a)).ranked).toEqual({ why: 'often', from: 1080, to: 1080 });
      expect((await store().lookup(a.token))!.receipt).toContain('Không tính hạng');
      expect((await heroOf(store(), a)).journey!.record!.count).toBe(30);
      // Taking turns brings no more than that either, and after a day it can be done once more.
      await earlier(pg, '25 hours');
      for (let i = 0; i < 30; i++) await write(store(), match(...(i % 2 ? ([a, b] as const) : ([b, a] as const))));
      const later = await points(store(), a, b);
      expect(Math.max(...later.map((n, i) => Math.abs(n - settled[i])))).toBeLessThanOrEqual(perOpponent * rating.most * 2);
      expect((await store().standing(a.id)).played).toBe(2 * perOpponent);
      expect(await books(pg)).toMatchObject({ unbalanced: false });
    }, all));

  it('are known also under another fighter of the same account', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      for (let i = 0; i < 2; i++) await write(store(), match(a, b));
      const token = await store().create('Lam'),
        id = (await store().lookup(token))!.id,
        next = { id, token, name: 'Lam' };
      await pg.query('UPDATE world_account SET fighter=$1 WHERE fighter=$2', [id, a.id]);
      await write(store(), match(next, b));
      expect((await last(store(), next)).ranked).toMatchObject({ from: 1000, to: 1027 });
      await write(store(), match(b, next));
      expect((await last(store(), next)).ranked).toMatchObject({ why: 'often' });
      expect((await last(store(), b)).ranked).toMatchObject({ why: 'often' });
    }, all));

  it('get nothing when they are one person, or when one has no account', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')],
        token = await store().create('Khách'),
        guest = { id: (await store().lookup(token))!.id, token, name: 'Khách' };
      await write(store(), match(a, guest));
      expect((await last(store(), a)).ranked).toEqual({ why: 'unlinked', from: 1000, to: 1000 });
      // This browser has gone from one of them to the other.
      await pg.query("INSERT INTO world_access(owner,device,kind) SELECT $1,device,'switch' FROM world_access WHERE owner=$2 AND device IS NOT NULL LIMIT 1", [
        b.id,
        a.id,
      ]);
      await write(store(), match(a, b));
      expect((await last(store(), a)).ranked).toEqual({ why: 'same', from: 1000, to: 1000 });
      expect(await count(pg, 'world_rank')).toBe(0);
      expect(await count(pg, "world_receipt WHERE source LIKE 'arena/%'")).toBe(0);
    }, all));
});

describe.skipIf(!url)('the ash of the arena', () => {
  /** So much ash from the Tower, on a day of its own in the journal. */
  const climbed = async (pg: pg.Client, s: Somebody, ash: number) => {
    await pg.query(
      `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash,detail)
       SELECT id,'tower/'||gen_random_uuid(),'tower:1:0','',(hero->>'version')::int+1,0,(hero->>'ash')::int+$2,
        jsonb_build_object('came',jsonb_build_object('ash',$2::int)) FROM world_character WHERE id=$1`,
      [s.id, ash],
    );
    await pg.query(
      `UPDATE world_character SET hero=hero||jsonb_build_object('ash',(hero->>'ash')::int+$2,'version',(hero->>'version')::int+1) WHERE id=$1`,
      [s.id, ash],
    );
  };
  it('shares the limit of the day with the Tower, and the points go on without it', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await climbed(pg, a, DAILY_ASH - 25);
      const before = await ashOf(store(), a);
      // Every match against somebody else, so only the limit of the day can hold it up.
      const others = await Promise.all(['B', 'C', 'D', 'E'].map((n) => linked(store(), n + 'n')));
      await Promise.all(others.map((o) => write(store(), match(a, o))));
      expect((await ashOf(store(), a)) - before).toBe(25);
      const list = (await heroOf(store(), a)).journey!.record!.last.map((l) => l.ranked);
      expect(list.map((v) => v!.ash ?? v!.bare)).toEqual(['full', 'full', 25 - ashFor.won, ashFor.won]);
      // The points go on, and the other one has a day of their own.
      expect((await store().standing(a.id)).played).toBe(4);
      await write(store(), match(b, others[0]));
      expect((await last(store(), b)).ranked).toMatchObject({ ash: ashFor.won });
      expect(await books(pg)).toMatchObject({ unbalanced: false });
    }, all));

  it('is not more than the day allows when runs of the Tower and matches end in the same moment', () => {
    const { secret, known } = receiptKeys(),
      signer = new Signer(secret);
    return lodge(
      async (t, pg, store) => {
        const owner = t.browser();
        await owner.signIn('river', fighter);
        const { id } = (await store().lookup(owner.token))!,
          me = { id, token: owner.token, name: fighter.name },
          before = await ashOf(store(), me),
          [account] = (await pg.query('SELECT id FROM world_account WHERE fighter=$1', [id])).rows,
          others = await Promise.all(Array.from({ length: 6 }, (_, i) => linked(store(), 'Bạn' + 'abcdef'[i])));
        const run = () => {
          const at = Date.now();
          return new Reader(known).open(
            signer.write({
              ...{ run: runId(), player: playerMark('one'), account: accountMark(account.id), wave: 25, points: 2500, time: 900 },
              ...{ kills: 90, season: stampOf(at), at },
            }),
          );
        };
        await Promise.all(
          others.flatMap((o) => [store().redeemRun(owner.token, run()), write(store(), match(me, o)), write(store(), match(o, me))]),
        );
        expect((await ashOf(store(), me)) - before).toBe(DAILY_ASH);
        const { rows } = await pg.query(
          `SELECT split_part(source,'/',1) AS way,sum((detail#>>'{came,ash}')::int)::int AS ash FROM world_receipt
           WHERE character_id=$1 AND detail->'came' IS NOT NULL GROUP BY 1 ORDER BY 1`,
          [id],
        );
        expect(rows.map((r) => r.way)).toEqual(['arena', 'tower']);
        expect(rows.reduce((sum, r) => sum + r.ash, 0)).toBe(DAILY_ASH);
        expect((await store().standing(id)).played).toBe(12);
        expect(await books(pg)).toMatchObject({ unbalanced: false });
      },
      { features: 'all,account,tower', receipts: new Reader(known) },
    );
  });

  it('is limited without the tables of the Tower as well', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      expect((await pg.query("SELECT to_regclass('world_tower') AS there")).rows[0].there).toBeNull();
      expect(await count(pg, 'world_migration WHERE version=9')).toBe(1);
      expect(await count(pg, 'world_migration WHERE version=7')).toBe(0);
      // With accounts closed nobody can play for a place, whatever the arena says.
      expect(store().flags).not.toContain('ranked');
      expect(store().ranked(a.id)).toBe(false);
      await write(store(), match(a, b));
      expect((await last(store(), a)).ranked).toBeUndefined();
      await pg.query(
        `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash) VALUES ($1,'arena/x','ranked','Võ Đài · +200 tro',9,0,200)`,
        [a.id],
      );
      expect(await leftToday(pg, a.id)).toBe(DAILY_ASH - 200);
      const verdicts = await judge(pg, match(a, b));
      expect([verdicts.get(a.id)!.ash, verdicts.get(b.id)!.ash]).toEqual([10, ashFor.lost]);
    }, 'all'));
});

describe.skipIf(!url)('a term', () => {
  const begin = (pg: pg.Client, number: number, from: string, to: string) =>
    pg.query('INSERT INTO world_rank_term VALUES ($1,now()+$2::interval,now()+$3::interval)', [number, from, to]);
  it('wipes the trial when it begins, stops the ranking when it ends and leaves the title', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      const others = await Promise.all(['C', 'D', 'E', 'F', 'G'].map((n) => linked(store(), n + 'n')));
      await write(store(), match(a, b));
      expect(await store().standing(a.id)).toMatchObject({ term: 0, rating: 1032 });
      // One that is still to come changes nothing yet.
      await begin(pg, 1, '8 weeks', '16 weeks');
      expect(await store().standing(a.id)).toMatchObject({ term: 0, rating: 1032 });
      await pg.query('DELETE FROM world_rank_term');

      await begin(pg, 1, '-1 hour', '8 weeks');
      const now = await store().standing(a.id);
      expect(now).toMatchObject({ term: 1, rating: 1000, played: 0 });
      expect(now.ends! - Date.now()).toBeGreaterThan(55 * 86400_000);
      expect((await store().ranking('all', 0, a.id)).rows).toEqual([]);
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      expect(await count(pg, 'world_rank WHERE term=0')).toBe(0);
      for (const o of others) await write(store(), match(a, o));
      expect(await store().standing(a.id)).toMatchObject({ term: 1, played: 5 });
      const [reached] = await points(store(), a);

      // Between two terms nothing counts, the board stays, and everybody can read why.
      await pg.query("UPDATE world_rank_term SET ends=now()-interval '1 minute'");
      expect(await store().standing(a.id)).toMatchObject({ term: null, rating: 1000, former: reached });
      await write(store(), match(a, b));
      expect((await last(store(), a)).ranked).toMatchObject({ why: 'closed' });
      expect(await store().ranking('all', 0, a.id)).toMatchObject({ term: 1, total: 6, you: { place: 1, rating: reached } });

      await begin(pg, 2, '-10 seconds', '8 weeks');
      expect(await store().standing(a.id)).toMatchObject({ term: 2, rating: 1000, played: 0, former: reached });
      // Whoever was hardly there has no title to bring.
      expect((await store().standing(others[0].id)).former).toBeUndefined();
      await expect(begin(pg, 3, '4 weeks', '12 weeks')).rejects.toThrow();
    }, all));
});

describe.skipIf(!url)('the board', () => {
  /** So many who have each played once, the first of them the best. */
  const crowd = async (pg: pg.Client, n: number) =>
    pg.query(
      `WITH c AS (INSERT INTO world_character(id,session_key,hero,place) SELECT gen_random_uuid(),gen_random_uuid()::text,
        jsonb_build_object('name','Người '||i,'xp',0,'ash',0),'{}' FROM generate_series(1,$1::int) i RETURNING id,hero->>'name' AS name)
       INSERT INTO world_rank SELECT id,0,'all',3000-substring(name from '[0-9]+')::int,1,1,0,now() FROM c`,
      [n],
    );
  it('comes a page at a time, always with the own line', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      expect(await store().ranking('all', 0, a.id)).toEqual({ board: 'all', term: 0, total: 0, rows: [] });
      await crowd(pg, 60);
      await write(store(), match(a, b));
      const first = await store().ranking('all', 0, b.id);
      expect(first).toMatchObject({ total: 62, you: { place: 62, name: 'Sương', rating: 968, you: true } });
      expect(first.rows).toHaveLength(boardPage);
      expect(first.rows.map((r) => r.place)).toEqual(Array.from({ length: boardPage }, (_, i) => i + 1));
      expect(first.rows[0]).toEqual({ place: 1, name: 'Người 1', calling: 'sword', rating: 2999, played: 1, won: 1, drawn: 0 });
      // Nobody else's number leaves the server.
      expect(JSON.stringify(first)).not.toMatch(/[0-9a-f]{8}-/);
      const mine = await store().ranking('all', 'mine', b.id);
      expect(mine.rows.map((r) => r.place)).toEqual(Array.from({ length: 12 }, (_, i) => i + 51));
      expect(mine.rows.at(-1)).toMatchObject({ name: 'Sương', you: true });
      // A page behind the last one is the last one.
      expect((await store().ranking('all', 900, b.id)).rows).toEqual(mine.rows);
      // Whoever has the same points stands behind whoever had them first.
      await pg.query("UPDATE world_rank SET rating=1500 WHERE board='all' AND fighter=ANY($1)", [[a.id, b.id]]);
      await pg.query("UPDATE world_rank SET at=at-interval '1 hour' WHERE fighter=$1", [b.id]);
      const { rows } = await store().ranking('all', 'mine', b.id);
      expect(rows.slice(-2).map((r) => [r.place, r.name])).toEqual([[61, 'Sương'], [62, 'Miên']]);
      expect((await store().ranking('all', 0, a.id)).you!.place).toBe(62);
    }, all));

  it('reads a page and the own place by the index', () =>
    isolated(async (store, _, pg) => {
      const a = await linked(store(), 'Miên'),
        b = await linked(store(), 'Sương');
      await write(store(), match(a, b));
      await crowd(pg, 5000);
      await pg.query('ANALYZE world_rank');
      const { rows } = await pg.query(
        "EXPLAIN SELECT * FROM world_rank WHERE term=0 AND board='all' ORDER BY rating DESC,at,fighter LIMIT 25 OFFSET 50",
      );
      expect(JSON.stringify(rows)).toContain('world_rank_board');
    }, all));

  it('forgets whoever is erased, and the other one keeps the result without the name', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await write(store(), match(a, b));
      const kept = (await last(store(), a)).ranked;
      await store().erase(b.id);
      await pg.query("UPDATE world_character SET erase_at=now()-interval '1 minute' WHERE id=$1", [b.id]);
      await pg.query("UPDATE world_receipt SET at=at-interval '41 days'");
      await pg.query("UPDATE world_access SET created=created-interval '40 days'");
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      const board = await store().ranking('all', 0, a.id);
      expect(board.rows.map((r) => r.name)).toEqual(['Miên']);
      expect(await last(store(), a)).toMatchObject({ opponent: { name: gone }, ranked: kept });
      expect(await count(pg, 'world_rank_match WHERE fighter=$1', [b.id])).toBe(0);
      expect(await count(pg, 'world_rank_match WHERE fighter=$1 AND opposed IS NULL', [a.id])).toBe(1);
      expect(JSON.stringify((await pg.query('SELECT detail FROM world_match')).rows)).not.toContain('Sương');
      expect(await points(store(), a)).toEqual([1032]);
      expect(await books(pg)).toMatchObject({ unbalanced: false });
    }, all));

  // The second one has the codes already and marks what it has done as finished, but knows nothing of the places.
  it.each([[['erased']], [['erased', 'forgotten']]])('is cleared of somebody whom an earlier release has erased, with the notes %j', (notes) =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await write(store(), match(a, b));
      const kept = (await last(store(), a)).ranked;
      await pg.query('INSERT INTO world_access(owner,kind) SELECT $1,unnest($2::text[])', [b.id, notes]);
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      expect((await store().ranking('all', 0, a.id)).rows.map((r) => r.name)).toEqual(['Miên']);
      expect(await count(pg, 'world_rank_match WHERE fighter=$1 OR opposed IS NOT NULL', [b.id])).toBe(0);
      expect((await last(store(), a)).ranked).toEqual(kept);
      expect(await points(store(), a)).toEqual([1032]);
    }, all));

  it('shows the one title that somebody has on the board of a class too, and only that class', () =>
    isolated(async (store, _, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      for (let i = 0; i < perOpponent; i++) await write(store(), match(a, b));
      const place = (board: string, rating: number, played: number) =>
        pg.query('UPDATE world_rank SET rating=$2,played=$3 WHERE fighter=$1 AND board=$4', [a.id, rating, played, board]);
      await place('all', 1205, 9);
      await place('sword', 1190, 7);
      // He plays another class by now.
      await pg.query(`UPDATE world_character SET hero=jsonb_set(hero,'{calling}','"fist"') WHERE id=$1`, [a.id]);
      const [general, sword] = [await store().ranking('all', 0, b.id), await store().ranking('sword', 0, b.id)];
      expect(general.rows[0]).toMatchObject({ name: 'Miên', calling: 'fist', title: 'falls', rating: 1205 });
      expect(sword.rows[0]).toMatchObject({ name: 'Miên', calling: 'sword', title: 'falls', rating: 1190 });
      // Whoever has not played enough has none on either.
      expect([general.you!.title, sword.you!.title]).toEqual([undefined, undefined]);
    }, all));
});

describe.skipIf(!url)('with the ranking switched off again', () => {
  it('a match is played like any other, and all points are still there afterwards', () =>
    isolated(async (store, reopen, pg) => {
      const [a, b] = [await linked(store(), 'Miên'), await linked(store(), 'Sương')];
      await write(store(), match(a, b));
      const ash = await ashOf(store(), a);
      await reopen('realm,arena,account');
      expect(store().ranked(a.id)).toBe(false);
      await write(store(), match(a, b));
      expect(await ashOf(store(), a)).toBe(ash);
      expect((await heroOf(store(), a)).journey!.record).toMatchObject({ count: 2 });
      expect((await last(store(), a)).ranked).toBeUndefined();
      expect(await count(pg, 'world_rank')).toBe(4);
      await reopen(all);
      expect(await points(store(), a, b)).toEqual([1032, 968]);
    }, all));
});
