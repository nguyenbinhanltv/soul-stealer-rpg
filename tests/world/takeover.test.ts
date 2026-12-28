import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type pg from 'pg';
import WebSocket from 'ws';
import { codesInSet, settling, undoDays } from '../../server/world/accounts';
import type { WorldStore } from '../../server/world/store';
import { VERSION } from '../../src/world/protocol';
import { isolated } from './isolated';
import { town, type Browser } from './browsers';

/** What a stolen recovery code is good for, and how the owner gets the account back. */
const url = process.env.WORLD_TEST_DB,
  fighter = { name: 'Miên', invite: 'lantern' },
  hour = 3600000,
  window = undoDays * 24 * hour;
type Town = Awaited<ReturnType<typeof town>>;
const lodge = (test: (t: Town, pg: pg.Client, store: () => WorldStore, reopen: (f?: string) => Promise<void>) => Promise<void>) =>
  isolated(async (current, reopen, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    try {
      await test(t, pg, current, reopen);
    } finally {
      await t.close();
    }
  }, 'all,account');
/** As if the account had changed hands that much earlier. Only the database knows. */
const earlier = async (pg: pg.Client, time: string) => {
  await pg.query('UPDATE world_account SET moved=moved-$1::interval', [time]);
  await pg.query('UPDATE world_identity SET created=created-$1::interval', [time]);
};
const rows = async (pg: pg.Client, sql: string) => (await pg.query(sql)).rows;
/** The owner has a fighter and codes, and signed in some days ago. */
async function household(t: Town, pg: pg.Client) {
  const owner = t.browser('Mozilla/5.0 (Android) Chrome/140');
  await owner.signIn('river', fighter);
  const codes = await owner.codes();
  await pg.query("UPDATE world_identity SET created=now()-interval '90 days'");
  await pg.query("UPDATE world_device SET created=now()-interval '9 days'");
  return { owner, codes };
}
/** Somebody types a code, with an account at the provider that has no fighter. */
async function take(b: Browser, sub: string, code: string) {
  await b.prove('recover', sub);
  return b.post({ action: 'recover', code });
}
/** They have been where guilds and the market begin. */
const travelled = async (store: WorldStore, ...ids: string[]) => {
  for (const id of ids)
    await store.command(id, randomUUID(), 'seed', 0, (h) => {
      h.quests.push('lake');
      return '';
    });
};
const call = async (store: WorldStore, b: Browser, cmd: string) => {
  const a = (await store.lookup(b.token))!;
  const near = { dock: [a.id], near: [] };
  return store.hall({ id: a.id, cmd, device: a.device, version: a.hero.version, key: randomUUID(), ...near });
};

it.skipIf(!url)('keeps everything that lasts from a thief with a code for three days', () =>
  lodge(async (t, pg, current) => {
    const store = current();
    const { owner, codes } = await household(t, pg);
    const mate = t.browser(),
      thief = t.browser();
    await mate.signIn('brook', { ...fighter, name: 'Lam' });
    const id = (await store.lookup(owner.token))!.id,
      mateId = (await store.lookup(mate.token))!.id;
    await travelled(store, id, mateId);
    const guild = (await call(store, owner, 'guild:create:0:Mùa Thu')).view!.guild!.id;
    await call(store, mate, 'guild:apply:' + guild);
    await call(store, owner, 'guild:accept:' + mateId);
    await call(store, owner, 'guild:role:' + mateId + ':2');
    const chief = async () => (await rows(pg, 'SELECT state FROM world_hall'))[0].state.guilds[0];
    vi.stubEnv('WORLD_SUPPORT_IDS', id);
    try {
      expect(await take(thief, 'thief', codes[0])).toMatchObject({
        status: 200,
        account: { codes: codesInSet - 1, former: true, until: expect.any(Number) },
      });
      const everything = async (b: Browser) => {
        expect((await call(store, b, 'read')).view!.staff).toBe(false);
        for (const cmd of ['guild:offer:' + mateId, 'guild:elect:' + mateId, 'guild:agree'])
          await expect(call(store, b, cmd), cmd).rejects.toThrow(settling);
        await expect(call(store, b, 'market:sell:bid:ore:1:20')).rejects.toThrow(/giờ sau khi liên kết/);
        for (const action of ['codes', 'erase'])
          expect(await b.post({ action }), action).toEqual({ status: 409, error: settling });
        // Straight from the provider, which is what opens these two on any other day.
        for (const action of ['codes', 'erase']) {
          const { url } = await b.post({ action });
          expect(url).toBeUndefined();
        }
      };
      await everything(thief);
      // The new Google account signs in like any other. That makes no difference.
      await thief.post({ action: 'logout' });
      expect(await thief.signIn('thief')).toMatchObject({ ok: true });
      await everything(thief);
      expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_account_code')).toEqual([{ n: codesInSet - 1 }]);
      expect(await rows(pg, 'SELECT 1 FROM world_character WHERE erase_at IS NOT NULL')).toEqual([]);
      expect(await chief()).toMatchObject({ owner: id });
      expect((await chief()).successor).toBeUndefined();

      // The clock is the one of the database, whatever this machine believes.
      const now = Date.now;
      for (const off of [-30, 30]) {
        Date.now = () => now() + off * 24 * hour;
        try {
          expect((await thief.post({ action: 'codes' })).status).toBe(409);
          await expect(call(store, thief, 'guild:offer:' + mateId)).rejects.toThrow(settling);
        } finally {
          Date.now = now;
        }
      }
      await earlier(pg, '71 hours 59 minutes');
      expect((await thief.post({ action: 'codes' })).status).toBe(409);
      await expect(call(store, thief, 'guild:offer:' + mateId)).rejects.toThrow(settling);

      // After three days it is an account like any other, for whoever signs in once more.
      await earlier(pg, '2 minutes');
      await pg.query("UPDATE world_device SET created=now()-interval '3 days'");
      expect((await call(store, thief, 'read')).view!.staff).toBe(false);
      await thief.post({ action: 'logout' });
      await thief.signIn('thief');
      expect((await call(store, thief, 'read')).view!.staff).toBe(true);
      expect((await call(store, thief, 'guild:offer:' + mateId)).message).toContain('đề cử');
      expect(await thief.codes()).toHaveLength(codesInSet);
      expect((await thief.read()).account).toEqual({ codes: codesInSet, made: expect.any(Number) });
      await call(store, thief, 'market:drop').catch((e) => expect(e.message).not.toMatch(/liên kết/));
      // The guild still stands in the way, but nothing else does.
      expect((await thief.post({ action: 'erase' })).error).toMatch(/bang/);
    } finally {
      vi.unstubAllEnvs();
    }
  }),
  60000,
);
it.skipIf(!url)('holds a vote for a guild back while the chosen one may be a thief', () =>
  lodge(async (t, pg, current) => {
    const store = current();
    const { owner, codes } = await household(t, pg);
    const mate = t.browser();
    await mate.signIn('brook', { ...fighter, name: 'Lam' });
    const id = (await store.lookup(owner.token))!.id,
      mateId = (await store.lookup(mate.token))!.id;
    await travelled(store, id, mateId);
    const guild = (await call(store, mate, 'guild:create:0:Mùa Thu')).view!.guild!.id;
    await call(store, owner, 'guild:apply:' + guild);
    await call(store, mate, 'guild:accept:' + id);
    await call(store, mate, 'guild:role:' + id + ':2');
    await take(t.browser(), 'thief', codes[0]);
    // The head has been away for a month and everybody has voted for the deputy whose code was stolen.
    const vote = () =>
      pg.query(
        `UPDATE world_hall SET state=jsonb_set(jsonb_set(state,'{guilds,0,active}','0'),'{guilds,0,successor}',$1::jsonb)`,
        [JSON.stringify({ id, end: 1, voters: [id, mateId] })],
      );
    await pg.query("UPDATE world_device SET seen=now()-interval '40 days' WHERE owner=$1", [mateId]);
    await vote();
    await store.maintain();
    const state = async () => (await rows(pg, 'SELECT state FROM world_hall'))[0].state.guilds[0];
    expect(await state()).toMatchObject({ owner: mateId });
    expect((await state()).successor).toBeUndefined();
    await earlier(pg, '3 days');
    await vote();
    await store.maintain();
    expect(await state()).toMatchObject({ owner: id });
  }),
  60000,
);
it.skipIf(!url)('gives the account back to whoever had it before, and tells both sides', () =>
  lodge(async (t, pg) => {
    const { owner, codes } = await household(t, pg);
    const thief = t.browser();
    const before = await rows(pg, 'SELECT id,hero FROM world_character');
    await take(thief, 'thief', codes[0]);
    // The thief reads until when it can be undone. What was stolen from whom stays with the server.
    const theirs = await thief.read();
    expect(theirs).toMatchObject({ name: 'Miên', account: { codes: 7, former: true, until: expect.any(Number) } });
    expect(Math.abs(theirs.account.until - Date.now() - window)).toBeLessThan(hour);
    expect(JSON.stringify([theirs, await thief.read('/world/journal')])).not.toContain('river');
    // The phone of the owner was put out, and says why.
    const told = await owner.read();
    expect(told).toMatchObject({ name: null, account: null, moved: { former: true, until: theirs.account.until } });
    expect(told.moved.until - told.moved.at).toBe(window);
    expect(JSON.stringify(told)).not.toMatch(/thief|Miên/);
    // Nobody else is told anything, and a session that never was gets no other answer than none at all.
    const stranger = t.browser();
    stranger.jar.set('hk_world', 'f'.repeat(64));
    expect(await stranger.read()).not.toHaveProperty('moved');

    // The thief is in the world when the owner signs in as before.
    const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + VERSION, {
      origin: t.origin,
      headers: { cookie: thief.cookie },
    });
    const closed = new Promise<[number, string]>((done) => ws.on('close', (code, why) => done([code, String(why)])));
    await new Promise((done) => ws.on('message', done));
    const back = await owner.prove('signin', 'river');
    expect(back).toMatchObject({ name: null, pending: { target: { name: 'Miên' }, undo: { until: theirs.account.until } } });
    // Looking at it moves nothing.
    expect(await thief.read()).toMatchObject({ name: 'Miên' });
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 7, until: expect.any(Number) } });
    expect(await closed).toEqual([4004, 'Account moved']);
    expect(await owner.read()).toMatchObject({ name: 'Miên', linked: true });
    expect(await rows(pg, 'SELECT id,hero FROM world_character')).toEqual(before);
    const put = await thief.read();
    expect(put).toMatchObject({ name: null, account: null, moved: { at: expect.any(Number) } });
    expect(put.moved.former).toBe(false);
    expect((await rows(pg, "SELECT kind FROM world_access WHERE kind IN ('recover','undo') ORDER BY created")).map((r) => r.kind)).toEqual(
      ['recover', 'undo'],
    );
    // The thief is a stranger now. Being put out by the owner is nothing that they can undo.
    expect(await thief.prove('signin', 'thief')).toMatchObject({ name: null, pending: {} });
    expect((await thief.read()).pending).not.toHaveProperty('undo');
    expect(await thief.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 0 } });
    expect(await thief.read()).toMatchObject({ name: null });
    // Nothing can be made final for three more days, or a stolen Google account would beat the codes the same way.
    expect((await owner.post({ action: 'codes' })).status).toBe(409);
    await earlier(pg, '3 days');
    expect(await owner.codes()).toHaveLength(codesInSet);
  }),
  60000,
);
it.skipIf(!url)('lets another old code take the account back, and never the thief afterwards', () =>
  lodge(async (t, pg) => {
    const { owner, codes } = await household(t, pg);
    const [thief, b] = [t.browser(), t.browser()];
    await take(thief, 'thief', codes[0]);
    // The owner has lost that Google account as well, so another one and another code have to do.
    expect(await take(b, 'fresh', codes[1])).toMatchObject({ status: 200, account: { codes: 6, former: true } });
    expect(await b.read()).toMatchObject({ name: 'Miên' });
    expect(await thief.read()).toMatchObject({ name: null, moved: {} });
    expect((await thief.prove('signin', 'thief')).pending).not.toHaveProperty('undo');
    // A thief with a second code does not push the owner out of the way either.
    expect((await take(t.browser(), 'accomplice', codes[2])).status).toBe(200);
    expect(await owner.prove('signin', 'river')).toMatchObject({ pending: { undo: {}, target: { name: 'Miên' } } });
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 5 } });
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
    // With a code and the old Google account it is the same, only that nobody could come after them.
    await take(t.browser(), 'third', codes[3]);
    const c = t.browser();
    expect(await c.prove('recover', 'river')).toMatchObject({ note: expect.stringContaining('không cần mã') });
    expect(await rows(pg, 'SELECT former_subject FROM world_account')).toContainEqual({ former_subject: 'river' });
    // Too late, and nobody is asked about it any more.
    await earlier(pg, '3 days');
    const late = t.browser();
    expect((await late.prove('signin', 'river')).pending).toEqual({});
    expect(await late.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 0 } });
    expect(await late.read()).toMatchObject({ name: null });
    expect(await owner.read()).not.toHaveProperty('moved');
  }),
  60000,
);
it.skipIf(!url)('decides between two who recover, or take back, at the same moment', () =>
  lodge(async (t, pg) => {
    const { owner, codes } = await household(t, pg);
    const [a, b] = [t.browser(), t.browser()];
    await a.prove('recover', 'one');
    await b.prove('recover', 'two');
    const got = await Promise.all([a, b].map((x, i) => x.post({ action: 'recover', code: codes[i] })));
    // Both codes were good. One of the two has the account, the other one is out, and the owner can still undo it all.
    expect(got.map((r) => r.status)).toEqual([200, 200]);
    const names = (await Promise.all([a.read(), b.read()])).map((r) => r.name);
    expect(names.sort()).toEqual(['Miên', null].sort());
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_device')).toEqual([{ n: 1 }]);
    expect(await rows(pg, 'SELECT former_subject FROM world_account')).toEqual([{ former_subject: 'river' }]);

    // The owner comes back on two devices at once. The second one is asked to sign in again, and finds the fighter.
    const phone = t.browser();
    await owner.prove('signin', 'river');
    await phone.prove('signin', 'river');
    const back = await Promise.all([owner, phone].map((x) => x.post({ action: 'confirm' })));
    expect(back.map((r) => r.status).sort()).toEqual([200, 409]);
    const second = back[0].status === 409 ? owner : phone;
    expect(await second.signIn('river')).toMatchObject({ ok: true });
    for (const x of [owner, phone]) expect(await x.read()).toMatchObject({ name: 'Miên' });
    for (const x of [a, b]) expect(await x.read()).toMatchObject({ name: null });

    // A code is typed while the owner looks at the question. Whoever comes last is asked again, and nothing is torn.
    const [c, d] = [t.browser(), t.browser()];
    await take(c, 'three', codes[2]);
    await d.prove('recover', 'four');
    await owner.prove('signin', 'river');
    const race = await Promise.all([owner.post({ action: 'confirm' }), d.post({ action: 'recover', code: codes[3] })]);
    expect(race.map((r) => r.status)).toEqual([200, 200]);
    const { rows: held } = await pg.query(
      'SELECT a.subject FROM world_account a JOIN world_identity i ON i.owner=a.fighter AND i.subject=a.subject',
    );
    expect(held).toHaveLength(1);
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_device')).toEqual([{ n: 1 }]);
    // Renewing at the moment of a recovery: the codes are either all good or all void, and never a set of the thief.
    await earlier(pg, '3 days');
    const holder = held[0].subject === 'river' ? owner : d;
    await holder.post({ action: 'logout' });
    await holder.signIn(held[0].subject);
    const { set } = await holder.post({ action: 'codes' });
    const e = t.browser();
    await e.prove('recover', 'five');
    const [kept, taken] = await Promise.all([
      holder.post({ action: 'saved', set }),
      e.post({ action: 'recover', code: codes[4] }),
    ]);
    expect([kept.status, taken.status].sort()).toEqual(kept.status === 200 ? [200, 403] : [200, 401]);
  }),
  60000,
);
it.skipIf(!url)('lets a guest who links the old account hear first that it was taken', () =>
  lodge(async (t, pg) => {
    const { codes } = await household(t, pg);
    const guest = t.browser();
    await guest.post({ ...fighter, name: 'Vân' });
    await guest.prove('link', 'river');
    await take(t.browser(), 'thief', codes[0]);
    // Linking now would give their old account another fighter, and nothing could bring the first one back.
    await guest.signIn('river').catch(() => {});
    const linked = await guest.post({ action: 'confirm' });
    expect(linked.status).toBe(409);
    expect(await guest.prove('link', 'river')).toMatchObject({ pending: { current: { name: 'Vân' }, target: { name: 'Miên' }, undo: {} } });
    expect((await guest.post({ action: 'confirm' })).error).toMatch(/mã khôi phục/);
    const { code } = await guest.post({ action: 'issue' });
    await guest.prove('link', 'river');
    expect(await guest.post({ action: 'confirm' })).toMatchObject({ ok: true });
    expect(await guest.read()).toMatchObject({ name: 'Miên', linked: true });
    expect(await t.browser().post({ action: 'restore', code })).toMatchObject({ name: 'Vân' });
  }),
  60000,
);
it.skipIf(!url)('protects an account without a fighter in the same way', () =>
  lodge(async (t, pg) => {
    const [owner, thief, other] = [t.browser(), t.browser(), t.browser()];
    await owner.signIn('river');
    const codes = await owner.codes();
    await other.signIn('lake', { ...fighter, name: 'Vân' });
    const theirs = await other.codes();
    const { id } = (await rows(pg, "SELECT id FROM world_account WHERE subject='river'"))[0];
    await take(thief, 'thief', codes[0]);
    // Deleting it would leave the owner nothing to come back to. So would taking another account in its place.
    expect(await thief.post({ action: 'erase' })).toEqual({ status: 409, error: settling });
    expect((await thief.post({ action: 'codes' })).status).toBe(409);
    await thief.prove('recover', 'thief');
    expect((await thief.post({ action: 'recover', code: theirs[0] })).error).toMatch(/Hãy chọn tài khoản khác/);
    expect((await thief.post({ action: 'recover', code: '0000-0000-0000-0000-0000' })).status).toBe(409);
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_account_code')).toEqual([{ n: 2 * codesInSet - 1 }]);
    expect(await owner.read()).toMatchObject({ name: null, moved: { former: true } });
    expect((await owner.prove('signin', 'river')).pending).toMatchObject({ undo: { until: expect.any(Number) } });
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: codesInSet - 1 } });
    expect(await rows(pg, "SELECT id FROM world_account WHERE subject='river'")).toEqual([{ id }]);
    expect(await thief.read()).toMatchObject({ account: null });
    // The thief makes a fighter in it. The owner gets the account all the same, and only once.
    await take(thief, 'thief', codes[1]);
    expect(await thief.post(fighter)).toMatchObject({ status: 200 });
    await owner.prove('signin', 'river');
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true });
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
    expect(await thief.read()).toMatchObject({ name: null });
    expect(await rows(pg, 'SELECT id FROM world_account ORDER BY subject')).toHaveLength(2);
  }),
  60000,
);
it.skipIf(!url)('forgets who had an account before once nothing can be undone', () =>
  lodge(async (t, pg, current, reopen) => {
    const { codes } = await household(t, pg);
    const thief = t.browser();
    await take(thief, 'thief', codes[0]);
    const sweep = async () => {
      Reflect.set(current(), 'cleared', 0);
      await current().maintain();
    };
    const left = async () =>
      JSON.stringify([await rows(pg, 'SELECT * FROM world_account'), await rows(pg, 'SELECT * FROM world_account_ended')]);
    await sweep();
    expect(await left()).toContain('river');
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_account_ended')).toEqual([{ n: 1 }]);
    // Closing the feature changes nothing about the wait, nor about who may undo it.
    await reopen('all');
    const { id } = (await current().lookup(thief.token))!;
    await expect(current().erase(id)).rejects.toThrow(settling);
    const [{ issuer }] = await rows(pg, 'SELECT issuer FROM world_account');
    expect(await current().opens({ issuer, subject: 'river' })).toMatchObject({ id, undo: {} });
    await earlier(pg, '3 days');
    await sweep();
    expect(await left()).not.toContain('river');
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_account_ended')).toEqual([{ n: 0 }]);
    // Whoever is erased while they could still have taken another account back leaves no trace there either.
    await pg.query("UPDATE world_account SET former_issuer=issuer,former_subject='thief',moved=now()");
    await pg.query("INSERT INTO world_account(id,issuer,subject,former_issuer,former_subject,moved) SELECT gen_random_uuid(),issuer,'hill',issuer,subject,now() FROM world_account");
    await pg.query('UPDATE world_character SET erase_at=now()');
    await sweep();
    expect(await left()).not.toContain('thief');
    expect(await left()).toContain('hill');
  }),
  60000,
);
it.skipIf(!url)('counts new codes only once somebody has kept them', () =>
  lodge(async (t, pg) => {
    const b = t.browser();
    await b.signIn('river', fighter);
    const first = await b.post({ action: 'codes' });
    // The answer may never have arrived. So the page goes on offering them.
    expect((await b.read()).account).toEqual({ codes: 0 });
    expect(await b.post({ action: 'saved', set: first.set })).toEqual({ status: 200, ok: true });
    // Said twice, because this answer can get lost too.
    expect(await b.post({ action: 'saved', set: first.set })).toEqual({ status: 200, ok: true });
    expect((await b.read()).account).toMatchObject({ codes: codesInSet });
    const lost = await b.post({ action: 'codes' }),
      second = await b.post({ action: 'codes' });
    expect((await b.read()).account).toMatchObject({ codes: codesInSet });
    expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_account_code')).toEqual([{ n: 2 * codesInSet }]);
    expect((await b.post({ action: 'saved', set: lost.set })).status).toBe(409);
    // Nobody says it for somebody else.
    const other = t.browser();
    await other.signIn('brook');
    expect((await other.post({ action: 'saved', set: second.set })).status).toBe(409);
    expect((await t.browser().post({ action: 'saved', set: second.set })).status).toBe(401);
    for (const set of [undefined, 5, '', "'", 'x'.repeat(36)]) expect((await b.post({ action: 'saved', set })).status).toBe(401);
    // Until then the old ones work. A code of the new set works too, because whoever types it must have it.
    expect((await take(t.browser(), 'new', first.codes[0])).status).toBe(200);
    expect(await take(t.browser(), 'newer', second.codes[0])).toMatchObject({ status: 200, account: { codes: 2 * codesInSet - 2 } });
  }),
  60000,
);
it.skipIf(!url)('answers a right code also while a crowd is at the door', () =>
  lodge(async (t, pg) => {
    const { codes } = await household(t, pg);
    const [b, c, guest] = [t.browser(), t.browser(), t.browser()];
    await b.prove('recover', 'new');
    await c.prove('signin', 'brook');
    await guest.post({ ...fighter, name: 'Vân' });
    const { code } = await guest.post({ action: 'issue' });
    const crowd = Array.from({ length: 40 }, () => {
      const x = t.browser();
      x.jar.set('hk_world', 'a'.repeat(64));
      return x.read().catch(() => undefined);
    });
    const [got, signed, restored] = await Promise.all([
      b.post({ action: 'recover', code: codes[0] }),
      c.post({ action: 'confirm' }),
      t.browser().post({ action: 'restore', code }),
    ]);
    await Promise.all(crowd);
    expect(got).toMatchObject({ status: 200, account: { codes: codesInSet - 1 } });
    expect(signed).toMatchObject({ status: 200, account: { codes: 0 } });
    expect(restored).toMatchObject({ status: 200, name: 'Vân' });
  }),
  60000,
);
it.skipIf(!url)('gives the cookie as long a life as the session that a visit renews', () =>
  lodge(async (t, pg) => {
    const [a, b, guest] = [t.browser(), t.browser(), t.browser()];
    await a.signIn('river');
    await b.signIn('brook', fighter);
    await guest.post({ ...fighter, name: 'Vân' });
    const cookie = async (x: Browser) =>
      (await fetch(t.api + '/world/session', { headers: { cookie: x.cookie } })).headers.getSetCookie().join();
    for (const x of [a, b]) expect(await cookie(x)).toBe('');
    for (const table of ['world_device', 'world_account_device'])
      await pg.query(`UPDATE ${table} SET seen=now()-interval '2 hours'`);
    for (const x of [a, b]) {
      expect(await cookie(x)).toMatch(new RegExp('^hk_world=' + x.token + '; Max-Age=15552000; Path=/world; HttpOnly; SameSite=Strict'));
      expect(await cookie(x)).toBe('');
    }
    expect(await cookie(guest)).toBe('');
  }),
  60000,
);
