/** Two accounts of one person, in one browser. Each time somebody signs in the tables get another device, so the browser has to be
 * known by itself, or they could hand each other points. */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import type { WorldStore } from '../../server/world/store';
import type { Browser } from './browsers';
import { fighter, lodge, rows } from './household';
import { match, write, type Somebody } from './ladder';

const url = process.env.WORLD_TEST_DB;
/** Signs in and has a fighter, whom the page of this browser then reads like every page does. */
async function enter(b: Browser, pg: pg.Client, sub: string, name: string): Promise<Somebody> {
  if (!(await b.read()).account) expect(await b.signIn(sub)).toMatchObject({ status: 200 });
  if (!(await b.read()).name) expect(await b.post({ name, invite: 'lantern' })).toMatchObject({ status: 200 });
  expect(await b.read()).toMatchObject({ name, linked: true });
  const [{ id }] = await rows(pg, `SELECT id FROM world_character WHERE hero->>'name'='${name}'`);
  return { id, token: b.token, name };
}
const verdict = async (store: WorldStore, s: Somebody) => (await store.lookup(s.token))!.hero.journey!.record!.last[0].ranked;

describe.skipIf(!url)('two accounts in one browser', () => {
  it.each(['own', 'even'] as const)('change no points of each other, on the ladder %s', (of) =>
    lodge(async (t, pg, store) => {
      const b = t.browser(),
        over = of === 'even' ? { even: true as const } : {};
      const a = await enter(b, pg, 'river', 'Miên');
      expect(await b.post({ action: 'logout' })).toMatchObject({ status: 200 });
      const c = await enter(b, pg, 'brook', 'Sương');
      await write(store(), match(a, c, over));
      expect(await verdict(store(), c)).toEqual({ why: 'same', from: 1000, to: 1000 });
      // Two people who have never sat at the same browser go on playing for points.
      const d = await enter(t.browser(), pg, 'lake', 'Lan');
      await write(store(), match(c, d, over));
      expect((await verdict(store(), d))!.why).toBeUndefined();
    }));
  it('are known by a number that says nothing, of which only the hash is kept, for ninety days', () =>
    lodge(async (t, pg, store) => {
      const b = t.browser(),
        kept = () => rows(pg, 'SELECT fighter,browser FROM world_browser ORDER BY at');
      // A guest cannot play for a place, and neither can somebody without a fighter.
      const guest = t.browser();
      await guest.post(fighter);
      await guest.read();
      await b.signIn('river');
      await b.read();
      expect([guest.jar.has('hk_browser'), b.jar.has('hk_browser'), await kept()]).toEqual([false, false, []]);
      const a = await enter(b, pg, 'river', 'Sương'),
        number = b.jar.get('hk_browser')!;
      expect(number).toMatch(/^[a-f0-9]{64}$/);
      expect(await kept()).toEqual([{ fighter: a.id, browser: createHash('sha256').update(number).digest('hex') }]);
      const { headers } = await fetch(t.api + '/world/session', { headers: { cookie: b.cookie } });
      expect(headers.getSetCookie().find((line) => line.startsWith('hk_browser='))).toBe(
        `hk_browser=${number}; Max-Age=7776000; Path=/world; HttpOnly; SameSite=Strict`,
      );
      // It stays with the browser, and a second visit on the same day writes nothing.
      const [{ at }] = await rows(pg, 'SELECT at FROM world_browser');
      await b.post({ action: 'logout' });
      await b.signIn('river');
      expect(b.jar.get('hk_browser')).toBe(number);
      await b.read();
      expect(await rows(pg, 'SELECT at FROM world_browser')).toEqual([{ at }]);
      // After ninety days without a visit it is as if they had never been there.
      const c = await enter(b, pg, 'river', 'Sương').then(() => enter(t.browser(), pg, 'lake', 'Lan'));
      await pg.query('INSERT INTO world_browser(fighter,browser) SELECT $1,browser FROM world_browser WHERE fighter=$2', [c.id, a.id]);
      await pg.query("UPDATE world_browser SET at=now()-interval '90 days' WHERE fighter=$1", [a.id]);
      await write(store(), match(a, c));
      expect((await verdict(store(), c))!.why).toBeUndefined();
      Reflect.set(store(), 'cleared', 0);
      await store().maintain();
      expect(await rows(pg, 'SELECT DISTINCT fighter FROM world_browser')).toEqual([{ fighter: c.id }]);
    }));
  it('are not looked for while nobody can play for a place', () =>
    lodge(
      async (t, pg) => {
        const b = t.browser();
        await enter(b, pg, 'river', 'Miên');
        expect([b.jar.has('hk_browser'), await rows(pg, 'SELECT 1 FROM world_browser')]).toEqual([false, []]);
      },
      { features: 'realm,classes,arena,arena_even,account' },
    ));
});
