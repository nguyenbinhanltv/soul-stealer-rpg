import pg from 'pg';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { it, expect, vi } from 'vitest';
import { WorldStore, initial } from '../../server/world/store';
import { digest } from '../../server/world/accounts';
import { Reader } from '../../server/world/books';
import { craft } from '../../src/world/build';
import { emptyGate, type Settlement, Zone } from '../../src/world/zone';
import { Region } from '../../server/world/region';
import { emptyMarket } from '../../server/world/exchange';
import { isolated } from './isolated';

const url = process.env.WORLD_TEST_DB;
/** The address of the tables this connection works with, for a second store or a script of its own. */
async function address(admin: pg.Client) {
  const { rows } = await admin.query('SELECT current_schema() AS name');
  const dsn = new URL(url!);
  dsn.searchParams.set('options', '-c search_path=' + rows[0].name);
  return dsn.href;
}
it.skipIf(!url)('never lets PostgreSQL compile a query, on the connection that saves and on the one that reads', () =>
  isolated(async (current, _reopen, admin) => {
    const jit = async (db: pg.Client) => (await db.query('SHOW jit')).rows[0].jit;
    expect(await jit(current()['db'])).toBe('off');
    expect(await new Reader(await address(admin)).read(jit)).toBe('off');
  }),
);
it.skipIf(!url)('ends the clearing of the minute before it closes, whichever step the end comes in', () =>
  isolated(async (current, reopen, admin) => {
    const blocked = async () => {
      const { processID: pid } = current()['db'] as unknown as { processID: number };
      // What a transaction has seen of the others stays the same until it asks for a new look.
      await admin.query('SELECT pg_stat_clear_snapshot()');
      const { rows } = await admin.query('SELECT wait_event_type AS on FROM pg_stat_activity WHERE pid=$1', [pid]);
      expect(rows).toEqual([{ on: 'Lock' }]);
    };
    const { id } = await current().lookup(await current().create('Thiều'));
    // The first step looks for who is due, the second one erases them, the third clears journals, here with nobody due.
    for (const table of ['world_character', 'world_hall', 'world_access']) {
      if (table !== 'world_access') {
        await current().erase(id);
        await admin.query("UPDATE world_character SET erase_at=now()-interval '1 minute'");
      }
      await admin.query('BEGIN; LOCK TABLE ' + table);
      const clearing = current().maintain();
      await vi.waitFor(blocked, 3000);
      const closing = reopen();
      await new Promise((r) => setTimeout(r, 50));
      await admin.query('COMMIT');
      expect(await clearing).toEqual([]);
      await closing;
      const { rows } = await admin.query('SELECT erase_at FROM world_character');
      // Whoever was chosen is erased as well. Otherwise it would have to wait for another day.
      expect(rows).toEqual([{ erase_at: null }]);
    }
  }),
);
it.skipIf(!url)('isolated PostgreSQL · reconnect, restart, rollback, replay, two tabs and stale zone leases', async () => {
  const admin = new pg.Client({ connectionString: url });
  const schema = 'fixture_' + randomUUID().replaceAll('-', '');
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + schema);
  const connection = new URL(url!);
  connection.searchParams.set('options', '-c search_path=' + schema);
  const db = () =>
    new WorldStore(connection.href, (e) => {
      throw e;
    });
  let store = db();
  try {
    await store.open();
    const a = await store.create('Trúc');
    const b = await store.create('Vũ');
    const one = await store.lookup(a),
      two = await store.lookup(b);
    expect(await store.lookup('invalid')).toBeFalsy();
    await store.command(one.id, 'seed', 'test', 0, (h) => {
      h.xp = 120;
      h.ash = 24;
      return craft(h, 'focus');
    });
    const source = 'east/42';
    const event: Settlement = {
      gate: { ...emptyGate(), phase: 'rest', end: 14400 },
      grants: {
        [one.id]: { kind: 'gate', source },
        [two.id]: { kind: 'gate', source },
      },
    };
    await expect(
      store.settle(
        { ...event, grants: { ...event.grants, ['ffffffff-ffff-ffff-ffff-ffffffffffff']: { kind: 'gate', source } } },
        1,
      ),
    ).rejects.toThrow();
    expect((await store.lookup(a)).hero.xp).toBe(120);
    await store.settle(event, 2);
    await store.close();
    store = db();
    await store.open();
    expect((await store.restoreGate())?.state.phase).toBe('rest');
    await store.settle(event, 3);
    expect((await store.lookup(a)).hero).toMatchObject({ xp: 180, ash: 36, version: 2 });
    expect((await store.lookup(b)).hero).toMatchObject({ xp: 60, ash: 12 });
    const forge = (id: string) => store.command(one.id, id, 'link', 2, (h) => craft(h, 'link'));
    const purchases = await Promise.allSettled([forge('first'), forge('first'), forge('second')]);
    expect(purchases.map((p) => p.status)).toEqual(['fulfilled', 'fulfilled', 'rejected']);
    expect((await store.lookup(a)).hero).toMatchObject({ xp: 180, ash: 0, owned: ['link'] });
    await store.settle({ grants: { [one.id]: { kind: 'gate', source: 'east/43' } } }, 4);
    expect((await store.lookup(a)).hero).toMatchObject({ xp: 240, ash: 12 });
    for (const id of [one.id, two.id]) {
      const h = (await store.lookup(id === one.id ? a : b)).hero;
      await store.command(id, 'ferry', 'ferry', h.version, (hero) => {
        hero.quests.push('ferry');
        return 'Ferry';
      });
    }
    const ticket = randomUUID();
    const trip = { ticket, from: 'shore' as const, to: 'lake' as const, expires: Date.now() + 15000 };
    await expect(
      store.reserve({
        ...trip,
        seats: [
          [one.id, initial()],
          [two.id, { ...initial(), owner: 3 }],
        ],
      }),
    ).rejects.toThrow();
    expect((await store.lookup(a)).place.owner).toBe(1);
    const expired = randomUUID();
    await store.reserve({ ...trip, ticket: expired, seats: [[one.id, initial()]] });
    await admin.query('UPDATE ' + schema + '.world_crossing SET expires=now() WHERE ticket=$1', [expired]);
    await expect(store.transfer(expired)).rejects.toThrow();
    expect(await store.resolveCrossing(expired)).toBeNull();
    const stale = randomUUID();
    await store.reserve({
      ...trip,
      ticket: stale,
      seats: [
        [two.id, initial()],
        [one.id, initial()],
      ],
    });
    await store.reserve({
      ...trip,
      seats: [
        [one.id, initial()],
        [two.id, initial()],
      ],
    });
    await store.transfer(ticket);
    await expect(store.transfer(stale)).rejects.toThrow();
    await expect(store.transfer(ticket)).rejects.toThrow();
    expect((await store.resolveCrossing(ticket))?.length).toBe(2);
    await store.save([[one.id, initial()]]);
    expect((await store.lookup(a)).place).toMatchObject({ owner: 2, area: 'lake' });
    const legacy = await store.restoreGate();
    const region = new Region({ area: 'shore', limit: 2, saved: null, legacy }, () => {});
    expect(region.zone.gate.phase).toBe('rest');
    const zone = region.zone;
    zone.summon();
    await store.persist([], zone.t, [], zone.snapshot());
    const saved = await store.restore('shore');
    const restored = Zone.resume(saved!.state, saved!.t);
    expect(restored.summon()).toBe(false);
    expect(restored.gate.phase).toBe('rest');
    const previous = await store.recovery(a, true);
    const issue = await store.recovery(a, true);
    expect(await store.redeem(previous!.code!.replaceAll('-', ''))).toBeFalsy();
    expect(await store.session(a, true)).toBeTruthy();
    expect(await store.lookup(a)).toBeFalsy();
    const code = issue!.code!.replaceAll('-', '');
    const sessions = await Promise.all([store.redeem(code), store.redeem(code)]);
    expect(sessions.filter(Boolean)).toHaveLength(1);
    const active = sessions[0]!.token;
    expect((await store.lookup(active)).id).toBe(one.id);
    expect((await store.journal(active))?.rows[0].xp).toBe(240);
    expect(await store.session(active, true)).toBeFalsy();
    expect((await store.session(active, false)).name).toBe('Trúc');
    const cancelled = await store.recovery(active, true);
    await store.recovery(active, false);
    expect(await store.redeem(cancelled!.code!.replaceAll('-', ''))).toBeFalsy();
    const expiredCode = await store.recovery(active, true);
    await admin.query('UPDATE ' + schema + '.world_character SET recovery_until=now(),session_until=now() WHERE id=$1', [one.id]);
    expect(await store.redeem(expiredCode!.code!.replaceAll('-', ''))).toBeFalsy();
    expect(await store.lookup(active)).toBeFalsy();
    expect(await store.journal(active)).toBeFalsy();
    // A failed first bell must leave both sides unmodified. Replaying an accepted
    // request with a different party must not grant a new weekly seal.
    const newHero = async (name: string, quests: string[]) => {
      const cookie = await store.create(name);
      const { id } = await store.lookup(cookie);
      await store.command(id, 'setup', 'test', 0, (h) => {
        h.quests = quests;
        return 'test';
      });
      return { id, read: async () => (await store.lookup(cookie)).hero };
    };
    const learner = await newHero('Hoa', ['ferry']),
      guide = await newHero('Minh', ['lake', 'warden']),
      other = await newHero('Anh', ['lake', 'warden']),
      firstTimer = await newHero('Mai', ['ferry']);
    const bell = (helpers: string[], version = 1) => store.ringBell(learner.id, 'first-bell', version, 'Chuông', helpers);
    await expect(bell([guide.id], 42)).rejects.toThrow();
    expect((await learner.read()).quests).toEqual(['ferry']);
    expect((await guide.read()).seals).toBe(0);
    const [success, replay] = await Promise.all([bell([guide.id, guide.id, firstTimer.id]), bell([other.id])]);
    expect(success.map((r) => r.id)).toEqual([learner.id, guide.id]);
    expect(replay.map((r) => r.id)).toEqual([learner.id]);
    expect((await other.read()).seals).toBe(0);
    await store.ringBell(firstTimer.id, 'second', 1, 'Chuông', [guide.id]);
    expect(await guide.read()).toMatchObject({ xp: 0, ash: 0, seals: 1, version: 2 });
    expect((await learner.read()).quests).toEqual(['ferry', 'lake']);
  } finally {
    await store.close();
    await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
    await admin.end();
  }
});

it.skipIf(!url)('answers a recovery code again for the same try only, for ten minutes, until the player goes on', () =>
  isolated(async (store, reopen, admin) => {
    const old = await store().create('Trúc'),
      { id } = await store().lookup(old);
    const issue = async (token: string) => (await store().recovery(token, true))!.code!.replaceAll('-', '');
    const code = await issue(old);
    const lost = (await store().redeem(code, 'mine'))!;
    expect(await store().lookup(old)).toBeFalsy();
    await reopen();
    expect(await store().redeem(code, 'other')).toBeFalsy();
    expect(await store().redeem(code)).toBeFalsy();
    expect(await store().redeem('f'.repeat(32), 'mine')).toBeFalsy();
    const again = (await store().redeem(code, 'mine'))!;
    expect(again).toMatchObject({ id, name: 'Trúc' });
    expect(again.token).not.toBe(lost.token);
    expect(await store().lookup(lost.token)).toBeFalsy();
    expect((await store().lookup(again.token)).id).toBe(id);
    // Asking again does not make the ten minutes longer.
    const { rows } = await admin.query("SELECT attempt_until<now()+interval '10 minutes' AS kept FROM world_character");
    expect(rows).toEqual([{ kept: true }]);
    await admin.query('UPDATE world_character SET attempt_until=now()');
    expect(await store().redeem(code, 'mine')).toBeFalsy();
    // A new code, and leaving this device, both end it.
    const second = await issue(again.token);
    const { token } = (await store().redeem(second, 'mine'))!;
    const third = await issue(token);
    expect(await store().redeem(second, 'mine')).toBeFalsy();
    const last = (await store().redeem(third, 'mine'))!;
    await issue(last.token);
    await admin.query("UPDATE world_character SET attempt_key=$1,attempt_until=now()+interval '10 minutes'", [
      digest('redeem/mine/' + third),
    ]);
    expect(await store().session(last.token, true)).toBeTruthy();
    expect(await store().redeem(third, 'mine')).toBeFalsy();
    // So does linking. From then on only the account opens this fighter.
    const guest = await store().create('Sen');
    const fourth = await issue(guest);
    const { token: current } = (await store().redeem(fourth, 'mine'))!;
    const who = { issuer: 'https://id.test', subject: 'sen' };
    await store().login({ who, current, expected: null, label: 'Web' });
    expect(await store().redeem(fourth, 'mine')).toBeFalsy();
  }),
);
it.skipIf(!url)('makes one fighter when the same creation is sent again after a lost reply', () =>
  isolated(async (store, reopen, admin) => {
    const first = await store().create('An', 'mine'),
      { id } = await store().lookup(first);
    await reopen();
    const [again, other, plain] = [
      await store().create('An', 'mine'),
      await store().create('An', 'theirs'),
      await store().create('An'),
    ];
    expect((await store().lookup(again)).id).toBe(id);
    expect(await store().lookup(first)).toBeFalsy();
    const ids = [id, (await store().lookup(other)).id, (await store().lookup(plain)).id];
    expect(new Set(ids).size).toBe(3);
    // Another name is another fighter, and so is the same try after ten minutes.
    await store().create('Bình', 'mine');
    await admin.query('UPDATE world_character SET attempt_until=now()');
    await store().create('An', 'mine');
    expect((await admin.query('SELECT count(*)::int AS n FROM world_character')).rows[0].n).toBe(5);
  }),
);
it.skipIf(!url)('leaves a receipt with the whole bench when its stock changes, so the audit finds other changes', () =>
  isolated(async (store, _reopen, admin) => {
    const script = new URL('../../scripts/verify/world-audit.mjs', import.meta.url).href;
    const { checkWallets } = await import(/* @vite-ignore */ script);
    const audit = async () => {
      const { benches, unexplainedStock, unbalanced } = await checkWallets(admin);
      return [benches, unexplainedStock, unbalanced];
    };
    const { id } = await store().lookup(await store().create('Trúc'));
    await store().command(id, 'a', 'test', 0, (h) => {
      h.journey!.bench!.supply.ore = { free: 1, bound: 0 };
      return 'a';
    });
    expect(await audit()).toEqual([1, 0, false]);
    // A weapon that is not bought by a command enters the bench with the next change of any kind.
    await admin.query(`UPDATE world_character SET hero=jsonb_set(hero,'{owned}','["mist"]')`);
    await store().settle({ grants: { [id]: { kind: 'gate', source: 'east/1' } } }, 1);
    expect(await audit()).toEqual([1, 0, false]);
    const { rows } = await admin.query("SELECT 1 FROM world_receipt WHERE inventory->'items' @> '[{\"id\":\"mist\"}]'");
    expect(rows).toHaveLength(1);
    await admin.query(`UPDATE world_character SET hero=jsonb_set(hero,'{journey,bench,supply,ore,free}','2')`);
    expect(await audit()).toEqual([1, 1, true]);
  }),
);
it.skipIf(!url)('lets one process own the world and the next one only after it has closed', () =>
  isolated(async (store, reopen, admin) => {
    const dsn = await address(admin);
    const second = () =>
      new WorldStore(dsn, (e) => {
        throw e;
      });
    const token = await store().create('Trúc'),
      { id } = await store().lookup(token);
    // A process that starts while another one runs must not even touch the boats that are under way.
    const ticket = randomUUID();
    await store().command(id, 'ferry', 'ferry', 0, (h) => {
      h.quests.push('ferry');
      return '';
    });
    await store().reserve({ ticket, from: 'shore', to: 'lake', expires: Date.now() + 15000, seats: [[id, initial()]] });
    for (let i = 0; i < 2; i++) await expect(second().open()).rejects.toThrow('World already has an owner');
    await store().transfer(ticket);
    expect((await store().lookup(token)).place).toMatchObject({ area: 'lake', owner: 2 });
    await store().close();
    const next = second();
    await next.open();
    try {
      expect((await next.lookup(token)).id).toBe(id);
      const late = second();
      await expect(late.open()).rejects.toThrow('World already has an owner');
    } finally {
      await next.close();
    }
    await reopen();
    expect((await store().lookup(token)).id).toBe(id);
  }),
);
it.skipIf(!url)('makes the audit command fail for every amount that was changed by hand', () =>
  isolated(async (store, _reopen, admin) => {
    const env = { ...process.env, WORLD_DB: await address(admin) },
      file = fileURLToPath(new URL('../../scripts/verify/world-audit.mjs', import.meta.url));
    const audit = () =>
      new Promise<{ code: unknown; out: string }>((done) =>
        execFile(process.execPath, [file], { env }, (error, out) => done({ code: error ? error.code : 0, out })),
      );
    const { id } = await store().lookup(await store().create('Trúc'));
    await store().command(id, 'a', 'test', 0, (h) => {
      h.journey!.wallet!.coins = 48;
      h.journey!.bench!.supply.ore = { free: 3, bound: 0 };
      return 'a';
    });
    await admin.query("UPDATE world_hall SET state=jsonb_set(state,'{exchange}',$1)", [
      { ...emptyMarket(), issued: 50, fees: 2 },
    ]);
    const clean = await audit();
    expect(clean.code).toBe(0);
    expect(JSON.parse(clean.out)).toMatchObject({ available: 48, difference: 0, unbalanced: false });
    const wrong: [string, string, string, object][] = [
      ['world_character', 'hero', '{journey,wallet,coins}', { difference: 1 }],
      ['world_character', 'hero', '{journey,bench,supply,ore,free}', { difference: 0, unexplainedStock: 1 }],
      ['world_hall', 'state', '{exchange,fees}', { difference: 1 }],
      ['world_hall', 'state', '{exchange,issued}', { difference: -1 }],
      ['world_hall', 'state', '{exchange,refunds}', { difference: -1, refunds: 1, bookedRefunds: 0 }],
    ];
    for (const [table, column, path, found] of wrong) {
      const add = (n: number) =>
        admin.query(
          `UPDATE ${table} SET ${column}=jsonb_set(${column},$1,to_jsonb(coalesce((${column}#>>$1)::int,0)+$2::int))`,
          [path, n],
        );
      await add(1);
      const { code, out } = await audit();
      expect(code, path).toBe(1);
      expect(JSON.parse(out), path).toMatchObject({ ...found, unbalanced: true });
      expect(out).not.toContain(id);
      await add(-1);
    }
    expect((await audit()).code).toBe(0);
  }),
);
