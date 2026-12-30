/** Three tasks a day: drawn by the day alone, done in any of the three modes, counted by the journal, and paid once and
 * inside the limit that the Tower and the arena have as well. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect, it } from 'vitest';
import { checkWallets } from '../../server/world/books';
import { seasonOf } from '../../server/protocol';
import { playerMark, Reader, Signer } from '../../server/receipt';
import type { WorldStore } from '../../server/world/store';
import { deedsOf, drawn, tasksOf, type Line } from '../../server/world/tasks';
import { accountMark } from '../../server/world/tower';
import { MODES, type ModeId } from '../../src/modes';
import { DAILY_ASH } from '../../src/tower/rewards';
import type { Hero } from '../../src/world/build';
import { detailOf } from '../../src/world/say';
import { asks, taskAsh, taskKinds, waiting, type Task, type TaskKind } from '../../src/world/tasks';
import { battleReceipt, newRecord, type Match, type Round } from '../../src/world/versus';
import type { Grants } from '../../src/world/zone';
import { receiptKeys } from '../receiptKeys';
import { fighter, lodge, minute } from './household';
import { isolated } from './isolated';

const days = Array.from({ length: 400 }, (_, i) => 20000 + i);

it('draws three different tasks for a day, the same ones each time, and every kind and number comes up', () => {
  const seen = new Set<string>();
  for (const day of days) {
    const tasks = drawn(day);
    expect(drawn(day)).toEqual(tasks);
    expect(new Set(tasks.map((t) => t.kind)).size).toBe(3);
    for (const { kind, goal } of tasks) seen.add(`${kind} ${goal}`);
  }
  expect([...seen].sort()).toEqual(taskKinds.flatMap((kind) => asks[kind].map((goal) => `${kind} ${goal}`)).sort());
});

const round = (winner: 0 | 1 | null): Round => ({ winner, might: [1000, 1000], blades: ['slash', 'crush'], score: [0.5, 1], duration: 40, sets: [0, 0] });
/** Won by the first in two rounds unless `over` says otherwise. */
const match = (a: string, b: string, over: Partial<Match> = {}): Match => ({
  ...{ id: randomUUID(), war: false, members: [{ id: a, name: 'An' }, { id: b, name: 'Bình' }], blades: ['slash', 'crush'], score: [2, 0], winner: 0 },
  ...{ duration: 80, objectives: [0, 0], arena: true, might: [1000, 1000], rounds: [round(0), round(0)] },
  ...over,
});
/** What a match counts for whoever is `id` in it, by the line that it really writes. */
const matched = (over: Partial<Match> = {}, id = 'a') => {
  const said = battleReceipt({ journey: { record: newRecord() } } as Hero, id, match('a', 'b', over), 0);
  return deedsOf({ source: 'battle/x', command: 'duel', said: detailOf(said).said, n: 1 });
};
const line = (source: string, command = 'won', more: Partial<Line> = {}): Line => ({ source, command, said: null, n: 1, ...more });

it('counts the rounds and matches of the arena, but none that somebody gave up or fought with a friend outside', () => {
  expect(matched()).toEqual({ wins: 2, endings: 1, lords: 1, far: 1 });
  expect(matched({}, 'b')).toEqual({ wins: 0, endings: 1, lords: 0, far: 0 });
  expect(matched({ score: [2, 1] })).toEqual({ wins: 2, endings: 1, lords: 1, far: 0 });
  expect(matched({ winner: null, score: [1, 1] })).toEqual({ wins: 1, endings: 1, lords: 0, far: 0 });
  // The other one has left: that is a win, though nobody knows of how many rounds.
  expect(matched({ forfeited: 'b' })).toEqual({ wins: 1, endings: 1, lords: 1, far: 1 });
  expect(matched({ forfeited: 'a', winner: 1 })).toEqual({});
  expect(matched({ arena: undefined })).toEqual({});
  expect(matched({ even: true })).toEqual({ wins: 2, endings: 1, lords: 1, far: 1 });
});

it('counts the floors that a run has left behind, and the lords among them', () => {
  const run = (wave: number) => deedsOf(line('tower/x', `tower:${wave}:3`));
  expect(run(1)).toEqual({ wins: 0, endings: 0, lords: 0, far: 0 });
  expect(run(5)).toEqual({ wins: 4, endings: 0, lords: 0, far: 0 });
  expect(run(6)).toEqual({ wins: 5, endings: 1, lords: 1, far: 0 });
  expect(run(11)).toEqual({ wins: 10, endings: 1, lords: 2, far: 1 });
});

it('fetches only what fits into the day as a whole, first what is left from yesterday', () => {
  const task = (kind: TaskKind, done = 2, paid = false): Task => ({ kind, goal: 2, done, ...(paid && { paid }) });
  const [old, a, b] = [task('far'), task('wins'), task('lords')],
    all = { before: [old], tasks: [a, b, task('endings', 1)] };
  expect(waiting({ ...all, left: DAILY_ASH })).toEqual({ due: [old, a, b], now: [old, a, b] });
  expect(waiting({ ...all, left: 2 * taskAsh + 5 }).now).toEqual([old, a]);
  expect(waiting({ ...all, left: taskAsh - 1 })).toEqual({ due: [old, a, b], now: [] });
  expect(waiting({ before: [], tasks: [task('wins', 2, true)], left: DAILY_ASH }).due).toEqual([]);
});

const db = it.skipIf(!process.env.WORLD_TEST_DB);
type Someone = { id: string; token: string };
const everything = 'all,account,tower';
const linked = async (store: WorldStore, name: string): Promise<Someone> =>
  store.login({ who: { issuer: 'example', subject: randomUUID() }, current: '', expected: null, label: 'Web' }, name);
const ashOf = async (store: WorldStore, { token }: Someone) => (await store.lookup(token))!.hero.ash;
const books = async (pg: pg.Client) => {
  const { unbalanced, richDays, unexplainedAsh } = (await checkWallets(pg)) as Record<string, unknown>;
  return { unbalanced, richDays, unexplainedAsh };
};
const balanced = { unbalanced: false, richDays: 0, unexplainedAsh: 0 };
const { secret, known } = receiptKeys(),
  signer = new Signer(secret);
/** A run of the Tower that came to this floor, handed in by its owner. */
async function climb(store: WorldStore, pg: pg.Client, me: Someone, wave: number) {
  const { rows } = await pg.query('SELECT id FROM world_account WHERE fighter=$1', [me.id]),
    at = Date.now();
  const run = signer.write({
    ...{ run: randomUUID(), player: playerMark('one'), account: accountMark(rows[0].id), wave, points: wave * 100, time: 900 },
    ...{ kills: 90, season: seasonOf(at), at },
  });
  return store.redeemRun(me.token, new Reader(known).open(run));
}
const given = (store: WorldStore, { id }: Someone, ...grants: Grants[string][]) => store.persist(grants.map((grant) => ({ grants: { [id]: grant } })), 0, []);
const mobs = (n: number, more: Partial<Grants[string]> = {}) =>
  Array.from({ length: n }, () => ({ kind: 'mob' as const, source: randomUUID(), family: 'slash' as const, ...more }));
/** All of a hunt, up to its lord. */
const hunt = async (store: WorldStore, { id }: Someone) => {
  const trail = { id: randomUUID(), grade: 0 as const, number: 7, members: [id] };
  await store.persist([{ grants: {}, trail }], 0, []);
  for (let stage = 0; stage < 5; stage++) await store.persist([{ grants: {}, trail: { ...trail, stage, earned: [id] } }], 0, []);
};
/** Enough for any task of any day, in this mode alone. */
const enough: Record<ModeId, (store: WorldStore, pg: pg.Client, me: Someone) => Promise<unknown>> = {
  tower: async (store, pg, me) => {
    for (const wave of [12, 11, 6]) await climb(store, pg, me, wave);
  },
  world: async (store, _, me) => {
    await hunt(store, me);
    await given(store, me, { kind: 'gate', source: 'one' }, { kind: 'boss', source: 'two' }, ...mobs(25));
  },
  arena: async (store, _, me) => {
    const others = [];
    for (let i = 0; i < 6; i++) others.push(await linked(store, 'Bạn ' + 'abcdef'[i]));
    for (const other of others) await store.persist([{ grants: {}, match: match(me.id, other.id) }], 0, []);
  },
};

db.each(MODES.map((mode) => [mode] as const))('can all be done in one mode: %s', (mode) =>
  isolated(async (store, _, pg) => {
    const me = await linked(store(), 'Miên');
    expect((await store().tasks(me.id)).tasks.map((t) => t.done)).toEqual([0, 0, 0]);
    await enough[mode](store(), pg, me);
    const { day, tasks } = await store().tasks(me.id);
    expect(tasks).toEqual(drawn(day).map((task) => ({ ...task, done: task.goal })));
    // Whatever the day asks for, there is enough of it.
    const { rows } = await pg.query<Line>("SELECT source,command,detail->'said' AS said,1 AS n FROM world_receipt WHERE character_id=$1 AND command<>'mob'", [me.id]);
    const deeds = rows.filter((r) => !/^(cmd|arena|trail\/.*entry)/.test(r.source)).map(deedsOf);
    for (const kind of taskKinds) {
      const sum = deeds.reduce((n, deed) => n + (deed[kind] ?? 0), mode === 'world' && kind === 'wins' ? 5 : 0);
      expect(sum, kind).toBeGreaterThanOrEqual(Math.max(...asks[kind]));
    }
  }, everything),
);

db('counts five enemies by hand as a fight, and none that were hunted automatically', () =>
  isolated(async (store, _, pg) => {
    const me = await linked(store(), 'Miên'),
      wins = async () => (await pg.query<{ n: number }>("SELECT count(*)::int AS n FROM world_receipt WHERE command='mob'")).rows[0].n;
    const done = async () => {
      const { tasks, before } = await tasksOf(pg, me.id);
      expect(before).toEqual([]);
      return tasks.find((t) => t.kind === 'wins')?.done;
    };
    const asked = drawn((await tasksOf(pg, me.id)).day).some((t) => t.kind === 'wins');
    const trip = { run: randomUUID(), seconds: 1 };
    await given(store(), me, ...mobs(9));
    expect(await done()).toBe(asked ? 1 : undefined);
    await given(store(), me, ...mobs(20, { automatic: trip, camp: 0 } as object));
    expect(await wins()).toBe(29);
    expect(await done()).toBe(asked ? 1 : undefined);
    await given(store(), me, ...mobs(1));
    expect(await done()).toBe(asked ? 2 : undefined);
  }, everything),
);

db('pays once, however often it is asked for, also after a restart', () =>
  isolated(async (store, reopen, pg) => {
    const me = await linked(store(), 'Miên');
    await enough.tower(store(), pg, me);
    const before = await ashOf(store(), me);
    const told = await Promise.all(Array.from({ length: 10 }, () => store().tasks(me.id, true)));
    expect(told.map((t) => t.paid.length).sort()).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
    expect(await ashOf(store(), me)).toBe(before + 3 * taskAsh);
    await reopen();
    const after = await store().tasks(me.id, true);
    expect([after.paid, after.tasks.map((t) => t.paid)]).toEqual([[], [true, true, true]]);
    expect(await ashOf(store(), me)).toBe(before + 3 * taskAsh);
    const { rows } = await pg.query("SELECT source,command,detail FROM world_receipt WHERE source LIKE 'task/%' ORDER BY revision");
    expect(rows.map((r) => r.source)).toEqual(after.tasks.map((t) => `task/${after.day}/${t.kind}`));
    expect(rows[0].detail).toEqual({ said: [{ code: 'tasks.paid', params: { ash: taskAsh, task: { code: `tasks.${after.tasks[0].kind}` } } }], came: { ash: taskAsh } });
    expect(await books(pg)).toEqual(balanced);
  }, everything),
);

db('shares the limit of the day with the Tower and the arena, when all three come in the same minute', () =>
  isolated(async (store, _, pg) => {
    const me = await linked(store(), 'Miên'),
      others = [];
    for (let i = 0; i < 6; i++) others.push(await linked(store(), 'Bạn ' + 'abcdef'[i]));
    const before = await ashOf(store(), me);
    await Promise.all(
      others.flatMap((other, i) => [
        climb(store(), pg, me, 12 + i),
        store().tasks(me.id, true),
        store().persist([{ grants: {}, match: match(me.id, other.id, { ranked: true }) }], 0, []),
      ]),
    );
    const last = await store().tasks(me.id, true),
      came = (await ashOf(store(), me)) - before;
    expect(came).toBeLessThanOrEqual(DAILY_ASH);
    expect(last.left).toBe(DAILY_ASH - came);
    // The Tower and the arena fill the day to the end, and a task is never cut short.
    expect(last.left).toBe(0);
    const { rows } = await pg.query<{ way: string; ash: number }>(
      `SELECT split_part(source,'/',1) AS way,sum((detail#>>'{came,ash}')::int)::int AS ash FROM world_receipt
       WHERE character_id=$1 AND detail->'came' IS NOT NULL GROUP BY 1 ORDER BY 1`,
      [me.id],
    );
    expect(rows.reduce((sum, r) => sum + r.ash, 0)).toBe(DAILY_ASH);
    expect((rows.find((r) => r.way === 'task')?.ash ?? 0) % taskAsh).toBe(0);
    expect(await books(pg)).toEqual(balanced);
  }, everything),
);

db('keeps for tomorrow what does not fit into today, and no longer than that', () =>
  isolated(async (store, _, pg) => {
    const me = await linked(store(), 'Miên');
    // Ninety floors and more are a whole day.
    await climb(store(), pg, me, 90);
    await enough.tower(store(), pg, me);
    const before = await ashOf(store(), me),
      full = await store().tasks(me.id, true);
    expect([full.paid, full.left, full.tasks.every((t) => t.done === t.goal && !t.paid)]).toEqual([[], 0, true]);
    const pass = (n: number) => pg.query("UPDATE world_receipt SET at=at-$1*interval '1 day'", [n]);
    await pass(1);
    const next = await store().tasks(me.id);
    // The tasks of that day follow from the day, so what was enough for one is enough for the other.
    expect([next.tasks.map((t) => t.done), next.before.length, next.left]).toEqual([[0, 0, 0], 3, DAILY_ASH]);
    const { paid, ...view } = await store().tasks(me.id, true);
    expect([paid.length, view.before, view.left]).toEqual([3, [], DAILY_ASH - 3 * taskAsh]);
    expect(await ashOf(store(), me)).toBe(before + 3 * taskAsh);
    // After another day nothing is owed, and nothing is lost either.
    await pg.query("DELETE FROM world_receipt WHERE source LIKE 'task/%'");
    await pass(1);
    expect((await store().tasks(me.id, true)).paid).toEqual([]);
  }, everything),
);

db('goes with the journal of whoever is erased, and off again it leaves the ash and closes the way', () =>
  isolated(async (store, reopen, pg) => {
    const me = await linked(store(), 'Miên');
    await enough.arena(store(), pg, me);
    await store().tasks(me.id, true);
    const ash = await ashOf(store(), me);
    await reopen('all,account,tower'.replace('all', 'realm,arena,ranked,boards'));
    expect(store().flags).not.toContain('daily_tasks');
    expect(await ashOf(store(), me)).toBe(ash);
    expect(await books(pg)).toEqual(balanced);
    await reopen(everything);
    expect((await store().tasks(me.id, true)).paid).toEqual([]);
    // The journal goes with its owner.
    await store().erase(me.id);
    await pg.query("UPDATE world_character SET erase_at=now()-interval '1 minute' WHERE id=$1", [me.id]);
    for (let i = 0; i < 3; i++) await minute(store());
    expect((await pg.query("SELECT count(*)::int AS n FROM world_receipt WHERE character_id=$1", [me.id])).rows[0].n).toBe(0);
  }, everything),
);

db('answers a page only about its own fighter, and only while they are open', () =>
  lodge(
    async (t, pg, store) => {
      const b = t.browser();
      expect((await b.read('/world/tasks')).status).toBe(401);
      expect((await b.post({}, '/world/tasks')).status).toBe(401);
      await b.signIn('river', fighter);
      const me = { id: (await store().lookup(b.token))!.id, token: b.token };
      expect((await b.read()).tasks).toBe(true);
      const { status, tasks, before, left, ends, modes, ...rest } = await b.read('/world/tasks');
      expect([status, tasks.length, before, left, modes, rest]).toEqual([200, 3, [], DAILY_ASH, [...MODES], {}]);
      expect(ends).toBeGreaterThan(0);
      expect(ends).toBeLessThanOrEqual(86400);
      await enough.tower(store(), pg, me);
      const now = await b.post({}, '/world/tasks');
      expect([now.status, now.tasks.map((one: Task) => one.paid)]).toEqual([200, [true, true, true]]);
      expect((await b.read()).fighter.carried.ash).toBe(await ashOf(store(), me));
      // A guest has no account that a run or a match could belong to.
      const guest = t.browser();
      await guest.post(fighter);
      expect((await guest.read('/world/tasks')).modes).toEqual(['world', 'arena']);
    },
    { features: everything },
  ),
);

db('is closed with its feature', () =>
  lodge(
    async (t) => {
      const b = t.browser();
      await b.signIn('river', fighter);
      expect((await b.read()).tasks).toBeUndefined();
      expect((await b.read('/world/tasks')).status).toBe(404);
      expect((await b.post({}, '/world/tasks')).status).toBe(404);
    },
    { features: 'realm,arena,account,tower' },
  ),
);
