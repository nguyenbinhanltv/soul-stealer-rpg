import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { WorldStore } from '../../server/world/store';
import type { Reader } from '../../server/receipt';
import { isolated } from './isolated';
import { town, type Browser } from './browsers';

/** An owner with a fighter and codes, and what somebody else can do with one of those. */
export const fighter = { name: 'Miên', invite: 'lantern' };
export type Town = Awaited<ReturnType<typeof town>>;
export const lodge = (
  test: (t: Town, pg: pg.Client, store: () => WorldStore, reopen: (f?: string) => Promise<void>) => Promise<void>,
  { features = 'all,account', receipts, clocked }: { features?: string; receipts?: Reader; clocked?: boolean } = {},
) =>
  isolated(async (current, reopen, pg) => {
    const t = await town(current(), { invite: 'lantern', receipts });
    try {
      await test(t, pg, current, reopen);
    } finally {
      await t.close();
    }
  }, features, clocked);
/** As if the account had changed hands that much earlier. Only the database knows. */
export const earlier = async (pg: pg.Client, time: string) => {
  await pg.query('UPDATE world_account SET moved=moved-$1::interval', [time]);
  await pg.query('UPDATE world_account_ousted SET ousted_at=ousted_at-$1::interval', [time]);
  await pg.query('UPDATE world_identity SET created=created-$1::interval', [time]);
};
export const rows = async (pg: pg.Client, sql: string) => (await pg.query(sql)).rows;
/** The owner has a fighter and codes, and signed in some days ago. */
export async function household(t: Town, pg: pg.Client) {
  const owner = t.browser('Mozilla/5.0 (Android) Chrome/140');
  await owner.signIn('river', fighter);
  const codes = await owner.codes();
  await pg.query("UPDATE world_identity SET created=now()-interval '90 days'");
  await pg.query("UPDATE world_device SET created=now()-interval '9 days'");
  return { owner, codes };
}
/** Somebody types a code, with an account at the provider that has no fighter. */
export async function take(b: Browser, sub: string, code: string) {
  await b.prove('recover', sub);
  return b.post({ action: 'recover', code });
}
/** They have been where guilds and the market begin. */
export const travelled = async (store: WorldStore, ...ids: string[]) => {
  for (const id of ids)
    await store.command(id, randomUUID(), 'seed', 0, (h) => {
      h.quests.push('lake');
      return '';
    });
};
export const call = async (store: WorldStore, b: Browser, cmd: string) => {
  const a = (await store.lookup(b.token))!;
  const near = { dock: [a.id], near: [] };
  return store.hall({ id: a.id, cmd, device: a.device, version: a.hero.version, key: randomUUID(), ...near });
};
/** What the server does every minute. */
export const minute = async (store: WorldStore) => {
  Reflect.set(store, 'cleared', 0);
  await store.maintain();
};
