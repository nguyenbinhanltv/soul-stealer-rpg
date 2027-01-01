/** Somebody with an account, and the matches they fight for a place, for the tests of both ladders. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { WorldStore } from '../../server/world/store';
import type { Family } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import type { Match, Round, Side } from '../../src/world/versus';

export type Somebody = { id: string; token: string; name: string };
export async function linked(store: WorldStore, name: string, calling?: Calling): Promise<Somebody> {
  const who = { issuer: 'example', subject: randomUUID() },
    { token, id } = await store.login({ who, current: '', expected: null, label: 'Web' }, name, calling);
  return { id, token, name };
}
const blades: [Family, Family] = ['slash', 'crush'];
export const round = (winner: Side | null, might: [number, number] = [1000, 1000]): Round => ({
  ...{ winner, might, blades, score: [0.5, 1], duration: 40, sets: [0, 0] },
});
/** A match for a place that the first has won in two rounds, unless `over` says otherwise. */
export const match = (a: Somebody, b: Somebody, over: Partial<Match> = {}): Match => ({
  ...{ id: randomUUID(), war: false, members: [a, b].map(({ id, name }) => ({ id, name })), blades, score: [2, 0], winner: 0 },
  ...{ duration: 80, objectives: [0, 0], arena: true, ranked: true, might: [1000, 1000], rounds: [round(0), round(0)] },
  ...over,
});
export const write = (store: WorldStore, m: Match) => store.persist([{ grants: {}, match: m }], 0, []);
/** Every code in what a receipt says, from the outside in. */
export const codesIn = (said: unknown): string[] => [...JSON.stringify(said).matchAll(/"code":"([\w.]+)"/g)].map((m) => m[1]);
export const count = async (db: pg.Client, from: string, values: unknown[] = []) =>
  Number((await db.query(`SELECT count(*) AS n FROM ${from}`, values)).rows[0].n);
export const earlier = async (db: pg.Client, time: string) => {
  for (const table of ['world_rank_match', 'world_rank_even_match']) await db.query(`UPDATE ${table} SET at=at-$1::interval`, [time]);
};
