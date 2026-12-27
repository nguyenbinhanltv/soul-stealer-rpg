import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { WorldStore, initial } from '../../server/world/store';
import { craft } from '../../src/world/build';
import { emptyGate, type Settlement, Zone } from '../../src/world/zone';
import { Region } from '../../server/world/region';

const url = process.env.WORLD_TEST_DB;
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
