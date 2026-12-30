import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import type pg from 'pg';
import { WebSocket } from 'ws';
import { codesInSet, digest, inTurn, lookEvery, settling } from '../../server/world/accounts';
import { handOver, operate } from '../../server/world/handover';
import type { WorldStore } from '../../server/world/store';
import { VERSION } from '../../src/world/protocol';
import type { Browser } from './browsers';
import { call, earlier, fighter, household, lodge, minute, rows, take, travelled, type Town } from './household';
import { say } from '../../src/world/say';
import { spoken } from './spoken';

/** How a quarrel about an account ends, and what is left of it: its codes, its guild and the way to the operator. */
const locked = spoken(say(settling));
const url = process.env.WORLD_TEST_DB,
  day = 86400000;
const held = (pg: pg.Client) => rows(pg, 'SELECT subject FROM world_identity ORDER BY subject');
const count = async (pg: pg.Client) => (await rows(pg, 'SELECT count(*)::int AS n FROM world_account_code'))[0].n;
const kinds = async (pg: pg.Client) => (await rows(pg, 'SELECT kind FROM world_access ORDER BY created')).map((r) => r.kind);

it.skipIf(!url)('settles it with one take-back, whatever is left of the stolen set', () =>
  lodge(async (t, pg) => {
    const { owner, codes } = await household(t, pg);
    const thief = t.browser();
    await take(thief, 'thief', codes[0]);
    // A set nobody has kept goes with the others.
    const unkept = await pg.query(
      "INSERT INTO world_account_code(hash,account,batch) SELECT 'waits',id,gen_random_uuid() FROM world_account",
    );
    expect(unkept.rowCount).toBe(1);
    await owner.prove('signin', 'river');
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 0, until: expect.any(Number) } });
    expect(await count(pg)).toBe(0);
    // Every other code of the set, with the same account at the provider and with another one.
    for (const [i, code] of codes.slice(1).entries())
      expect(await take(i % 2 ? thief : t.browser(), i % 2 ? 'thief' : 'other' + i, code)).toEqual({
        status: 403,
        error: 'Mã đã dùng, đã thay hoặc không đúng.',
        said: [{ code: 'gate.codeUsed' }],
      });
    expect(await held(pg)).toEqual([{ subject: 'river' }]);
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
    // Closed for three more days, and then the owner is asked for new codes.
    expect(await owner.post({ action: 'codes' })).toEqual({ status: 409, error: locked, said: [{ code: settling }] });
    expect((await owner.read()).account).not.toHaveProperty('due');
    await earlier(pg, '3 days');
    expect((await owner.read()).account).toEqual({ codes: 0, due: true });
    const [next] = await owner.codes();
    // A quarrel after that is a new one, with the same end.
    expect((await take(thief, 'thief', next)).status).toBe(200);
    await owner.prove('signin', 'river');
    expect((await owner.post({ action: 'confirm' })).account).toMatchObject({ codes: 0 });
  }),
  60000,
);
it.skipIf(!url)('lets the owner win against a code that comes just before or just after', () =>
  lodge(async (t, pg, current) => {
    const { owner, codes } = await household(t, pg);
    const [a, b] = [t.browser(), t.browser()];
    await take(a, 'one', codes[0]);
    await owner.prove('signin', 'river');
    // The accomplice comes while the owner reads the question. It is still the owner's to answer.
    expect((await take(b, 'two', codes[1])).status).toBe(200);
    expect(await owner.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 0 } });
    expect(await held(pg)).toEqual([{ subject: 'river' }]);
    for (const x of [a, b]) expect(await x.read()).toMatchObject({ name: null });
    // The other way round, with the page of the accomplice open already.
    await earlier(pg, '3 days');
    const next = await owner.codes();
    await take(a, 'one', next[0]);
    await b.prove('recover', 'two');
    await owner.prove('signin', 'river');
    expect((await owner.post({ action: 'confirm' })).status).toBe(200);
    expect((await b.post({ action: 'recover', code: next[1] })).status).toBe(403);
    expect(await held(pg)).toEqual([{ subject: 'river' }]);
    // The page sends the former owner to the sign-in. Should they type a code after all, it ends the quarrel as well.
    await earlier(pg, '3 days');
    const last = await owner.codes(),
      [{ issuer }] = await rows(pg, 'SELECT issuer FROM world_identity');
    await take(a, 'one', last[0]);
    const code = last[1].toLowerCase().replaceAll('-', '');
    await current().recover({ who: { issuer, subject: 'river' }, code, label: 'Web', current: '' });
    expect(await count(pg)).toBe(0);
    expect((await take(b, 'two', last[2])).status).toBe(403);
  }),
  60000,
);
it.skipIf(!url)('keeps a set nobody has confirmed for an hour, and shows that it is there', () =>
  lodge(async (t, pg, current) => {
    const { owner, codes } = await household(t, pg);
    const aged = (minutes: number) =>
      pg.query("UPDATE world_account_code SET created=now()-$1*interval '1 minute' WHERE NOT kept", [minutes]);
    await owner.post({ action: 'logout' });
    await owner.signIn('river');
    const made = await owner.post({ action: 'codes' });
    // Both the page before the world and the journal hear of it, and of nothing that would open it.
    for (const seen of [await owner.read(), await owner.read('/world/journal')]) {
      expect(seen.account).toEqual({ codes: codesInSet, made: expect.any(Number), waiting: expect.any(Number) });
      expect(Math.abs(seen.account.waiting - Date.now())).toBeLessThan(60000);
    }
    await aged(59);
    await minute(current());
    expect((await owner.read()).account).toHaveProperty('waiting');
    expect(await count(pg)).toBe(2 * codesInSet);
    // One minute past the hour it is good for nothing, also before anybody has cleaned up.
    await aged(61);
    expect((await owner.read()).account).toEqual({ codes: codesInSet, made: expect.any(Number) });
    expect((await take(t.browser(), 'late', made.codes[0])).status).toBe(403);
    expect((await owner.post({ action: 'saved', set: made.set })).error).toMatch(/hết hạn/);
    expect(await count(pg)).toBe(2 * codesInSet);
    await minute(current());
    expect(await count(pg)).toBe(codesInSet);
    // Those that were kept stay good, however old they are.
    await pg.query("UPDATE world_account_code SET created=now()-interval '3 years'");
    await minute(current());
    expect((await take(t.browser(), 'old', codes[0])).status).toBe(200);

    // At 59 minutes a code still opens it. Whoever has one has the set.
    await owner.signIn('river', {});
    const [bare, finder] = [t.browser(), t.browser()];
    await bare.signIn('brook');
    const second = await bare.post({ action: 'codes' });
    await aged(59);
    expect(await take(finder, 'found', second.codes[3])).toMatchObject({ status: 200, account: { codes: codesInSet - 1 } });
    expect((await finder.read()).account).not.toHaveProperty('waiting');
  }),
  60000,
);
it.skipIf(!url)('makes a waiting set void by hand', () =>
  lodge(async (t, pg) => {
    const { owner, codes } = await household(t, pg);
    await owner.post({ action: 'logout' });
    await owner.signIn('river');
    const { codes: fresh, set } = await owner.post({ action: 'codes' });
    // Later, on a device that signed in long ago. Ending something takes no new proof.
    await pg.query("UPDATE world_device SET created=now()-interval '9 days'");
    expect(await t.browser().post({ action: 'void' })).toMatchObject({ status: 401 });
    expect(await owner.post({ action: 'void' })).toEqual({ status: 200, ok: true });
    expect((await owner.read()).account).toEqual({ codes: codesInSet, made: expect.any(Number) });
    expect((await take(t.browser(), 'finder', fresh[0])).status).toBe(403);
    expect((await owner.post({ action: 'saved', set })).status).toBe(409);
    // A second tap finds nothing left, does no harm to the kept set and writes nothing down.
    expect(await owner.post({ action: 'void' })).toEqual({ status: 200, ok: true });
    expect((await kinds(pg)).filter((k) => k === 'void')).toHaveLength(1);
    expect(await count(pg)).toBe(codesInSet);
    expect((await take(t.browser(), 'finder', codes[0])).status).toBe(200);
  }),
  60000,
);

/** The owner has a guild with a deputy in it. */
async function hall(t: Parameters<Parameters<typeof lodge>[0]>[0], pg: pg.Client, store: WorldStore) {
  const { owner, codes } = await household(t, pg);
  const mate = t.browser();
  await mate.signIn('brook', { ...fighter, name: 'Lam' });
  const id = (await store.lookup(owner.token))!.id,
    mateId = (await store.lookup(mate.token))!.id;
  await travelled(store, id, mateId);
  const guild = (await call(store, owner, 'guild:create:0:Mùa Thu')).view!.guild!.id;
  await call(store, mate, 'guild:apply:' + guild);
  await call(store, owner, 'guild:accept:' + mateId);
  const state = async () => (await rows(pg, 'SELECT state FROM world_hall'))[0].state.guilds[0];
  /** What the heroes carry of it. */
  const copies = async () =>
    (await rows(pg, "SELECT hero#>'{journey,friends,guild,closing}' AS c FROM world_character")).map((r) => r.c ?? undefined);
  const closing = (at: number) =>
    pg.query(
      `WITH h AS (UPDATE world_hall SET state=jsonb_set(state,'{guilds,0,closing}',to_jsonb($1::bigint)))
       UPDATE world_character SET hero=jsonb_set(hero,'{journey,friends,guild,closing}',to_jsonb($1::bigint))`,
      [at],
    );
  return { owner, codes, mate, guild, state, copies, closing };
}
it.skipIf(!url)('closes no guild while it is open whose wish that was', () =>
  lodge(async (t, pg, current) => {
    const store = current();
    const { owner, codes, guild, state, copies, closing } = await hall(t, pg, store);
    // The owner has asked for it, and it falls due while a thief has the account.
    await call(store, owner, 'guild:close:' + guild);
    const { closing: due } = await state();
    const thief = t.browser();
    await take(thief, 'thief', codes[0]);
    await closing(Date.now() - 1000);
    await store.maintain();
    expect(await state()).toMatchObject({ id: guild, closing: expect.any(Number) });
    // The owner comes back. The wish was older than the theft, so it stands and goes on waiting for the three days.
    await owner.prove('signin', 'river');
    await owner.post({ action: 'confirm' });
    expect((await state()).closing).toBeLessThan(due);
    await store.maintain();
    expect(await state()).toMatchObject({ id: guild });
    // Whoever has it may call it off at any time.
    await closing(due);
    expect((await call(store, owner, 'guild:cancel')).message).toContain('hủy giải tán');
    expect(await copies()).toEqual([undefined, undefined]);
    await closing(Date.now() - 1000);
    await earlier(pg, '3 days');
    await store.maintain();
    expect(await state()).toBeUndefined();
  }),
  60000,
);
it.skipIf(!url)('takes the wish of a thief to close a guild back with the account', () =>
  lodge(async (t, pg, current) => {
    const store = current();
    const { owner, codes, mate, guild, state, copies, closing } = await hall(t, pg, store);
    const thief = t.browser();
    await take(thief, 'thief', codes[0]);
    await expect(call(store, thief, 'guild:close:' + guild)).rejects.toThrow(locked);
    expect((await state()).closing).toBeUndefined();
    // The release before took such an order. It is less than three days old, so it ends with whoever gave it.
    await closing(Date.now() + 3 * day + 5000);
    const version = (await store.lookup(mate.token))!.hero.version;
    await owner.prove('signin', 'river');
    await owner.post({ action: 'confirm' });
    expect(await state()).toMatchObject({ id: guild, log: expect.arrayContaining([expect.stringMatching(/Đã hủy giải tán$/)]) });
    expect((await state()).closing).toBeUndefined();
    expect(await copies()).toEqual([undefined, undefined]);
    // An order that a member was about to give is still good.
    expect((await store.lookup(mate.token))!.hero.version).toBe(version);
    expect((await call(store, mate, 'guild:hours:me:3')).message).toContain('giờ');
    // A second stolen code does not save the wish either.
    await earlier(pg, '3 days');
    const next = await owner.codes();
    await take(thief, 'thief', next[0]);
    await closing(Date.now() + 3 * day + 5000);
    expect((await take(t.browser(), 'accomplice', next[1])).status).toBe(200);
    expect((await state()).closing).toBeUndefined();
  }),
  60000,
);
/** Where the test keeps its tables, for a connection beside the one of the world. */
async function beside(pg: pg.Client) {
  const [{ schema }] = await rows(pg, 'SELECT current_schema() AS schema');
  const dsn = new URL(url!);
  dsn.searchParams.set('options', '-c search_path=' + schema);
  return dsn;
}
/** The operator beside the world, who knows by its signs whom an account can be given to. */
async function desk(pg: pg.Client) {
  const dsn = (await beside(pg)).href;
  const signs = async (sub: string): Promise<string> =>
    (await pg.query('SELECT left(id::text,8) AS id FROM world_account_ousted WHERE subject=$1', [sub])).rows[0]?.id ??
    '00000000';
  const account = (ref: string) => operate(['--account', ref], dsn);
  return {
    ...{ dsn, signs, account },
    /** Those lines of it that say who else can have the account. */
    others: async (ref: string) => (await account(ref)).filter((l) => /^(somebody|can be|nobody)/.test(l)),
    handOver: async (ref: string, sub: string) => operate(['--hand-over', ref, await signs(sub)], dsn),
  };
}
const outAt = async (pg: pg.Client, sub: string): Promise<Date> =>
  (await pg.query('SELECT ousted_at FROM world_account_ousted WHERE subject=$1', [sub])).rows[0].ousted_at;
it.skipIf(!url)('hands an account over with the orders that the operator reads in the guide', () =>
  lodge(async (t, pg, current) => {
    const store = current(),
      { dsn, signs } = await desk(pg);
    const guide = readFileSync('docs/mmorpg/operations.md', 'utf8');
    /** Exactly what stands there behind `node world.mjs`, with the numbers of this account in place of the examples. */
    const order = (name: string, ref: string, who = '7d21e0aa') => {
      const [line, ...more] = guide.split(/\r?\n/).filter((l) => l.includes(' node world.mjs ' + name));
      const example = / -- node world\.mjs (--account 3f2a9c1b|--hand-over 3f2a9c1b 7d21e0aa)$/;
      expect([line, more]).toEqual([expect.stringMatching(example), []]);
      return operate(example.exec(line)![1].replace('3f2a9c1b', ref).replace('7d21e0aa', who).split(' '), dsn);
    };
    // The Google account of the owner is in other hands. The owner still has the codes and comes with another account.
    const { owner: robber, codes, guild, state, closing } = await hall(t, pg, store);
    const owner = t.browser('Mozilla/5.0 (iPhone) Safari/600');
    await take(owner, 'fresh', codes[0]);
    const [{ id, fighter: hero }] = await rows(pg, 'SELECT id,fighter FROM world_account WHERE moved IS NOT NULL');
    const ref = id.slice(0, 8);
    // Nobody has taken it back yet, so there is nobody to hand it to.
    await expect(order('--hand-over', ref)).rejects.toThrow('nobody had to give');
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const told = (await owner.read()).moved;
    expect(told).toMatchObject({ way: 'operator', ref });

    const log = await order('--account', told.ref);
    expect(log.map((l) => l.split('  ')[2]).filter(Boolean)).toEqual(expect.arrayContaining(['codes', 'recover', 'undo']));
    expect(log.slice(-2)).toEqual([
      expect.stringMatching(/^fighter [0-9a-f-]{36}, 0 codes, closed until \S+$/),
      expect.stringMatching(/^can be handed over to [0-9a-f]{8}, put out \S+$/),
    ]);
    // The log names nobody, and reading it changes nothing.
    expect(log.join()).not.toMatch(/river|fresh|Miên/);
    expect(await held(pg)).toEqual([{ subject: 'brook' }, { subject: 'river' }]);

    // Meanwhile they have signed in and have an empty account. It makes room for the old one.
    await owner.signIn('fresh');
    await closing(Date.now() + 3 * day + 5000);
    const out = /^can be handed over to (\w{8})/.exec(log.at(-1)!)![1];
    const done = await order('--hand-over', ref.toUpperCase(), out.toUpperCase());
    const beaten = await signs('river');
    expect(done).toEqual([
      `handed over to ${out}. ${beaten} had it until now and is out`,
      'every code is void and every session over. A game that is open ends within 10 seconds',
    ]);
    expect(await held(pg)).toEqual([{ subject: 'brook' }, { subject: 'fresh' }]);
    expect(await rows(pg, "SELECT id,fighter FROM world_account WHERE subject='fresh'")).toEqual([{ id, fighter: hero }]);
    expect(await state()).toMatchObject({ id: guild });
    expect((await state()).closing).toBeUndefined();
    expect((await kinds(pg)).at(-1)).toBe('handover');
    // Every session is over. Those of the other side say why, and signing in there leads to nothing of it.
    expect(await robber.read()).toMatchObject({ name: null, account: null, moved: { way: 'operator', ref } });
    expect((await robber.prove('signin', 'river')).pending).toEqual({});
    // The owner had an empty account open. That page is told to sign in again, and gets no number to report.
    expect(await owner.read()).toMatchObject({ name: null, account: null, moved: { way: 'back' } });
    expect((await owner.read()).moved).not.toHaveProperty('ref');
    expect(await owner.signIn('fresh')).toMatchObject({ ok: true, account: { codes: 0, until: expect.any(Number) } });
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
    // Given a second time, because its answer was lost on the way, the order does nothing.
    await expect(order('--hand-over', ref, out)).rejects.toThrow('nobody with this number');
    await expect(operate(['--hand-over', ref], dsn)).rejects.toThrow('say who gets it');
    expect(await held(pg)).toEqual([{ subject: 'brook' }, { subject: 'fresh' }]);
    // Three days to find out about a mistake, with nothing final in between. The other number undoes it.
    expect(await owner.post({ action: 'erase' })).toEqual({ status: 409, error: locked, said: [{ code: settling }] });
    await order('--hand-over', ref, beaten);
    expect(await held(pg)).toEqual([{ subject: 'brook' }, { subject: 'river' }]);
    await order('--hand-over', ref, await signs('fresh'));
    // Not to somebody who has a fighter by now, and not after thirty days.
    await robber.signIn('river', { ...fighter, name: 'Vân' });
    await expect(order('--hand-over', ref, await signs('river'))).rejects.toThrow('another fighter');
    await earlier(pg, '29 days');
    await minute(store);
    expect((await order('--account', ref)).slice(-2)).toEqual([
      expect.stringMatching(/ codes, open$/),
      expect.stringMatching(/^can be handed over/),
    ]);
    await earlier(pg, '1 day');
    await minute(store);
    expect(await rows(pg, 'SELECT * FROM world_account_ousted')).toEqual([]);
    expect((await order('--account', ref)).at(-1)).toBe('nobody to hand it over to');
    await expect(order('--hand-over', ref)).rejects.toThrow('nobody had to give');
    for (const wrong of ['', 'zzzzzzzz', ref + '0', "' OR ''='", '%'])
      await expect(operate(['--hand-over', wrong, out], dsn)).rejects.toThrow('eight signs');
    await expect(operate(['--account', '00000000'], dsn)).rejects.toThrow('no account');
    expect(await held(pg)).toEqual([{ subject: 'brook' }, { subject: 'fresh' }, { subject: 'river' }]);
  }),
  60000,
);
it.skipIf(!url)('still knows the owner when a thief moves the account on and on', () =>
  lodge(async (t, pg, current) => {
    const { dsn, handOver: give, signs, others } = await desk(pg);
    // `robber` has the Google account of the owner, who has only the codes and comes with another account.
    const { owner: robber, codes } = await household(t, pg);
    const [owner, helper] = [t.browser(), t.browser()];
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    // Three days later: codes of their own, one of them used with a third account, and that one put out as well.
    await earlier(pg, '3 days');
    const next = await robber.codes();
    await take(helper, 'third', next[0]);
    expect(await rows(pg, 'SELECT subject FROM world_account_ousted')).toEqual([{ subject: 'fresh' }]);
    // Until then signing in as before is a way back as well, and the operator reads that there is one.
    const [{ moved }] = await rows(pg, 'SELECT moved FROM world_account');
    expect(await others(ref)).toEqual([
      'somebody can still take it back by signing in, until ' + new Date(+moved + 3 * day).toISOString(),
      expect.stringMatching(/^can be handed over to /),
    ]);
    await give(ref, 'fresh');
    expect(await held(pg)).toEqual([{ subject: 'fresh' }]);
    // That way is over now, and whoever had it stands beside the one who was put out, with the time from their own page.
    expect(await others(ref)).toEqual([
      `can be handed over to ${await signs('river')}, put out ${moved.toISOString()}`,
      expect.stringMatching(/^can be handed over to /),
    ]);
    await robber.prove('signin', 'river');
    // Handed over is handed over. Signing in where it was before leads to nothing.
    expect((await robber.read()).pending).toEqual({});
    // Had the operator chosen wrongly, the one who could have signed in gets it with the next order.
    await give(ref, 'river');
    expect(await held(pg)).toEqual([{ subject: 'river' }]);
    await give(ref, 'third');
    expect(await held(pg)).toEqual([{ subject: 'third' }]);

    // The other way: they come back with that Google account.
    const [who, first] = [await signs('fresh'), await outAt(pg, 'fresh')];
    await earlier(pg, '3 days');
    await helper.signIn('third');
    const [again] = await helper.codes();
    await take(robber, 'river', again);
    await helper.prove('signin', 'third');
    await helper.post({ action: 'confirm' });
    const out = await others(ref);
    expect(out).toHaveLength(2);
    // The moment stands on the page of whoever was put out, and does not move with the account.
    expect(out[0]).toBe('can be handed over to ' + who + ', put out ' + new Date(+first - 3 * day).toISOString());
    await expect(operate(['--hand-over', ref], dsn)).rejects.toThrow('say who gets it');
    await expect(operate(['--hand-over', ref, '00000000'], dsn)).rejects.toThrow('nobody with this number');
    await expect(operate(['--hand-over', ref, '%'], dsn)).rejects.toThrow('eight signs');
    expect(await held(pg)).toEqual([{ subject: 'third' }]);
    await operate(['--hand-over', ref, who.toUpperCase()], dsn);
    expect(await held(pg)).toEqual([{ subject: 'fresh' }]);

    // Thirty days from when they were put out, each on their own. Nobody is told apart by when it was moved last.
    const left = async () => (await rows(pg, 'SELECT subject FROM world_account_ousted ORDER BY subject')).map((r) => r.subject);
    expect(await left()).toEqual(['river', 'third']);
    await pg.query("UPDATE world_account_ousted SET ousted_at=now()-interval '29 days 23 hours' WHERE subject='river'");
    await minute(current());
    expect(await left()).toEqual(['river', 'third']);
    await pg.query("UPDATE world_account_ousted SET ousted_at=now()-interval '30 days' WHERE subject='river'");
    // Also before anybody has cleaned up.
    expect(await others(ref)).toEqual([expect.stringContaining(await signs('third'))]);
    await minute(current());
    expect(await left()).toEqual(['third']);
  }),
  60000,
);
/** In the world with a real connection. `closed` says how it ended. */
async function play(t: Town, b: Browser) {
  const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + VERSION, {
    origin: t.origin,
    headers: { cookie: b.cookie },
  });
  const closed = new Promise<[number, string]>((done) => ws.on('close', (code, why) => done([code, String(why)])));
  await new Promise((done) => ws.once('message', done));
  return { ws, closed };
}
/** As if the server had not looked for that long. The rest of what it does now and then would outlast the test. */
const look = (t: Town) => {
  Reflect.set(t.game, 'maintained', Date.now());
  Reflect.set(t.game, 'looked', Date.now() - lookEvery * 1000);
  t.game.tick();
};
it.skipIf(!url)('ends a game whose session was ended beside the world, and saves nothing it had under way', () =>
  lodge(async (t, pg, current) => {
    const store = current(),
      { handOver: give } = await desk(pg);
    const { owner: robber, codes } = await household(t, pg);
    const [owner, guest, stays] = [t.browser(), t.browser(), t.browser()];
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    const a = (await store.lookup(robber.token))!;
    expect(a.session).toBe(digest(robber.token));
    await guest.post({ name: 'Khách', invite: 'lantern' });
    await stays.signIn('lake', { name: 'Hồ', invite: 'lantern' });
    const games = [await play(t, robber), await play(t, guest), await play(t, stays)];
    look(t);
    await store.over([]);
    expect(games.map((g) => g.ws.readyState)).toEqual([WebSocket.OPEN, WebSocket.OPEN, WebSocket.OPEN]);

    await give(ref, 'fresh');
    // The world does not know yet. What is ordered now comes too late all the same, by every way there is.
    const [hero] = await rows(pg, 'SELECT hero FROM world_character WHERE id=' + pg.escapeLiteral(a.id));
    const { version } = hero.hero,
      changes = (h: { quests: string[] }) => (h.quests.push('mine'), '');
    const req = { id: a.id, key: 'late', cmd: 'safe:quiet', version, dock: [], near: [], by: a.session };
    for (const late of [
      () => store.command(a.id, 'late-1', 'preset-1', version, changes, a.session),
      () => store.guided(a.id, 'late-2', version, 'x', a.id, a.session),
      () => store.ringBell(a.id, 'late-3', version, 'x', [], a.session),
      () => store.hall(req),
      () => store.hall({ ...req, cmd: 'read' }),
    ])
      await expect(late()).rejects.toThrow('Phiên trên thiết bị này đã kết thúc.');
    await store.keepRoad(a.id, { at: Date.now(), shore: 'forge' }, a.session);
    expect(await rows(pg, 'SELECT hero FROM world_character WHERE id=' + pg.escapeLiteral(a.id))).toEqual([hero]);

    // A guest has a session of another kind, which runs out, and it ends with other words.
    await pg.query("UPDATE world_character SET session_until=now() WHERE hero->>'name'='Khách'");
    look(t);
    expect(await games[0].closed).toEqual([4004, 'Account moved']);
    expect(await games[1].closed).toEqual([4004, 'Session ended']);
    expect(games[2].ws.readyState).toBe(WebSocket.OPEN);
    // Whoever has the fighter now goes on where they stand, with a session of their own.
    expect(await owner.signIn('fresh')).toMatchObject({ ok: true });
    const mine = await play(t, owner);
    look(t);
    await store.over([]);
    expect(mine.ws.readyState).toBe(WebSocket.OPEN);
    const again = (await store.lookup(owner.token))!;
    expect(await store.command(a.id, 'mine', 'preset-1', version, changes, again.session)).toMatchObject({ id: a.id });
    // The world still saves where they stood when they go.
    for (const g of [mine, games[2]]) g.ws.close();
    await vi.waitFor(() => expect([...t.game.players.values()].filter((c) => c.ws)).toEqual([]));
    await store.over([]);
  }),
  60000,
);
it.skipIf(!url)('never lets an order of the operator come between the check of a session and what it does', () =>
  lodge(async (t, pg, current) => {
    const { dsn, signs } = await desk(pg);
    const { owner: robber, codes } = await household(t, pg);
    const owner = t.browser();
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    const a = (await current().lookup(robber.token))!;
    const command = (id: string) => current().command(a.id, id, 'preset-1', a.hero.version, () => 'x', a.session);
    /** Nothing has come of it after a while in which it would have been done long ago. */
    const waits = async (job: Promise<unknown>) => {
      const first = await Promise.race([job.catch(() => 'over'), new Promise((r) => setTimeout(r, 300, 'waits'))]);
      expect(first).toBe('waits');
    };
    // The operator is in the middle of it when the robber orders something. The order waits, and then finds no session.
    const who = await signs('fresh');
    await pg.query(inTurn);
    await handOver(pg, ref, who);
    const late = command('late');
    late.catch(() => {});
    await waits(late);
    await pg.query('COMMIT');
    await expect(late).rejects.toThrow('Phiên trên thiết bị này đã kết thúc.');
    // The other way round, the operator waits for an order that has begun.
    const beaten = await signs('river');
    await pg.query(inTurn);
    const back = operate(['--hand-over', ref, beaten], dsn);
    await waits(back);
    await pg.query('COMMIT');
    expect((await back).join()).toContain('ends within 10 seconds');
    expect(await held(pg)).toEqual([{ subject: 'river' }]);
  }),
  60000,
);
it.skipIf(!url)('can hand over a fighter who waits to be erased, for as long as there is one', () =>
  lodge(async (t, pg, current) => {
    const { dsn, handOver: give, others } = await desk(pg);
    const { owner: robber, codes } = await household(t, pg);
    const owner = t.browser();
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    await earlier(pg, '29 days');
    await robber.post({ action: 'logout' });
    await robber.signIn('river');
    // It goes through the sign-in once more, and then takes thirty days.
    await robber.prove('erase', 'river');
    expect(await robber.post({ action: 'erase' })).toMatchObject({ status: 200, leaving: expect.any(Number) });
    const waits = (days: number) => pg.query("UPDATE world_character SET erase_at=now()+$1*interval '1 day'", [days]);
    await waits(1);
    await earlier(pg, '29 days');
    await minute(current());
    expect(await others(ref)).toEqual([expect.stringMatching(/^can be handed over/)]);
    // It was not the owner who wished that, and they may not sign in before it is due.
    await give(ref, 'fresh');
    expect(await rows(pg, 'SELECT erase_at FROM world_character')).toEqual([{ erase_at: null }]);
    expect(await kinds(pg)).toContain('keep');
    const back = await owner.signIn('fresh');
    expect(back).toMatchObject({ ok: true });
    expect(back.leaving).toBeFalsy();
    // With nobody waiting for that it is counted in days again. Erased, nothing is left to hand over.
    await earlier(pg, '31 days');
    await minute(current());
    expect(await rows(pg, 'SELECT subject FROM world_account_ousted')).toEqual([]);
    await pg.query("INSERT INTO world_account_ousted(account,issuer,subject) SELECT id,issuer,'someone' FROM world_account");
    await waits(0);
    await minute(current());
    for (const table of ['world_account', 'world_account_ousted']) expect(await rows(pg, 'SELECT * FROM ' + table)).toEqual([]);
    await expect(operate(['--hand-over', ref, '7d21e0aa'], dsn)).rejects.toThrow('no account');
  }),
  60000,
);
it.skipIf(!url)('takes back with the account whatever else was ordered in it, however often it moved since', () =>
  lodge(async (t, pg, current) => {
    const store = current(),
      { handOver: give } = await desk(pg);
    const { owner: robber, codes, mate, guild, state, copies, closing } = await hall(t, pg, store);
    const [owner, helper] = [t.browser(), t.browser()];
    const mateId = (await store.lookup(mate.token))!.id;
    // The Google account is stolen: the owner comes with a code and is put out by whoever signs in there.
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    await earlier(pg, '3 days');
    // With the three days over they make an accomplice deputy and offer them the guild.
    const next = await robber.codes();
    await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds,0,members,1,rank}','2')");
    expect((await call(store, robber, 'guild:offer:' + mateId)).message).toContain('đề cử');
    expect(await state()).toMatchObject({ successor: { id: mateId } });
    await give(ref, 'fresh');
    expect(await state()).toMatchObject({ id: guild, log: expect.arrayContaining([expect.stringMatching(/Đã rút đề cử$/)]) });
    expect((await state()).successor).toBeUndefined();
    await expect(call(store, mate, 'guild:agree')).rejects.toThrow('Đề cử đã hết');
    // Back to the robber, who now closes the guild and passes the account on, three days and an hour ago.
    await give(ref, 'river');
    await earlier(pg, '3 days');
    await robber.signIn('river');
    expect((await take(helper, 'late', next[0])).status).toBe(403);
    const more = await robber.codes();
    await call(store, robber, 'guild:close:' + guild);
    await take(helper, 'third', more[0]);
    // The release before did not look at what was begun before the last move, so it can still be there.
    await closing((await rows(pg, 'SELECT floor(extract(epoch from now())*1000)::float8 AS n'))[0].n + 3 * day - 1000);
    await pg.query("UPDATE world_account SET moved=now()+interval '1 hour'");
    await give(ref, 'fresh');
    expect((await state()).closing).toBeUndefined();
    expect(await copies()).toEqual([undefined, undefined]);
    await store.maintain();
    expect(await state()).toMatchObject({ id: guild });
  }),
  60000,
);
it.skipIf(!url)('leaves what the owner had ordered before they lost it, and what the deputies vote on', () =>
  lodge(async (t, pg, current) => {
    const store = current(),
      { handOver: give } = await desk(pg);
    const { owner: robber, codes, mate, guild, state } = await hall(t, pg, store);
    const owner = t.browser(),
      mateId = (await store.lookup(mate.token))!.id;
    await call(store, robber, 'guild:close:' + guild);
    await take(owner, 'fresh', codes[0]);
    await robber.prove('signin', 'river');
    await robber.post({ action: 'confirm' });
    const { ref } = (await owner.read()).moved;
    await give(ref, 'fresh');
    expect(await state()).toMatchObject({ closing: expect.any(Number) });
    const vote = { id: mateId, end: Date.now() + 7 * day, voters: [mateId] };
    await pg.query("UPDATE world_hall SET state=jsonb_set(state#-'{guilds,0,closing}','{guilds,0,successor}',$1::jsonb)", [vote]);
    await give(ref, 'river');
    expect(await state()).toMatchObject({ successor: vote });
  }),
  60000,
);
it.skipIf(!url)('takes the orders of a thief back with a second code too, when nobody can sign in as before any more', () =>
  lodge(async (t, pg, current) => {
    const store = current();
    const { codes, mate, state } = await hall(t, pg, store);
    const [thief, owner] = [t.browser(), t.browser()],
      mateId = (await store.lookup(mate.token))!.id;
    // With a code of the owner, and nobody missed the account for three days.
    await take(thief, 'thief', codes[0]);
    await earlier(pg, '3 days');
    await pg.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds,0,members,1,rank}','2')");
    await call(store, thief, 'guild:offer:' + mateId);
    expect((await take(owner, 'fresh', codes[1])).status).toBe(200);
    expect((await state()).successor).toBeUndefined();
    await expect(call(store, mate, 'guild:agree')).rejects.toThrow('Đề cử đã hết');
    expect(await state()).toMatchObject({ owner: (await store.lookup(owner.token))!.id });
  }),
  60000,
);
it.skipIf(!url)('says to everybody what they can do themselves, and the number only to whom the operator can help', () =>
  lodge(async (t, pg, current) => {
    const { handOver: give } = await desk(pg);
    const { owner: laptop, codes } = await household(t, pg);
    const [phone, thief, second] = [t.browser(), t.browser(), t.browser()];
    await phone.signIn('river');
    const way = async (b: Browser) => (await b.read()).moved;
    const [{ ref }] = await rows(pg, 'SELECT left(id::text,8) AS ref FROM world_account');
    // Both devices of the owner are put out by the thief.
    await take(thief, 'thief', codes[0]);
    for (const b of [laptop, phone]) expect(await way(b)).toEqual({ at: expect.any(Number), until: expect.any(Number), way: 'former' });
    // Another code puts the thief out. Signing in as before is not theirs to do, but had they been the owner with a new
    // account, another code would still help them, and so would the operator.
    await take(second, 'second', codes[1]);
    expect(await way(thief)).toMatchObject({ way: 'code', ref });
    // The owner takes it back on the laptop. The phone only has to sign in again, and reads nothing it could report.
    await laptop.prove('signin', 'river');
    await laptop.post({ action: 'confirm' });
    expect(await way(phone)).toEqual({ at: expect.any(Number), until: expect.any(Number), way: 'back' });
    expect(await way(laptop)).toBeUndefined();
    const out = { at: +(await outAt(pg, 'second')), until: +(await outAt(pg, 'second')) + 30 * day };
    expect(await way(second)).toEqual({ ...out, way: 'operator', ref });
    // Their codes are void now, so the first of the two is told the same. Neither of them knows of the other.
    expect(await way(thief)).toMatchObject({ way: 'operator', ref, at: +(await outAt(pg, 'thief')) });

    // Handed over, the page of the one who has it now says so, and the one who had it reads the number.
    await give(ref, 'second');
    expect(await way(second)).toMatchObject({ way: 'back' });
    for (const b of [laptop, phone]) expect(await way(b)).toMatchObject({ way: 'operator', ref });
    // It is no longer news after three days for whoever has it. The number is there for as long as it is good for something.
    await earlier(pg, '29 days');
    await minute(current());
    expect(await way(second)).toBeUndefined();
    expect(await way(laptop)).toMatchObject({ way: 'operator', ref });
    // Most try to sign in first, and find an account with nothing in it. It says the number as well.
    await laptop.signIn('river');
    expect(await laptop.read()).toMatchObject({ name: null, account: { codes: 0 }, moved: { way: 'operator', ref } });
    await earlier(pg, '1 day');
    for (const b of [laptop, phone]) expect(await way(b)).toBeUndefined();
    await minute(current());
    expect(await rows(pg, 'SELECT * FROM world_account_ended')).toEqual([]);
  }),
  60000,
);
it.skipIf(!url)('forgets whoever had to give an account back when they are erased', () =>
  lodge(async (t, pg, current) => {
    const { owner, codes } = await household(t, pg);
    const thief = t.browser();
    await take(thief, 'thief', codes[0]);
    await owner.prove('signin', 'river');
    await owner.post({ action: 'confirm' });
    const left = async () =>
      JSON.stringify([await rows(pg, 'SELECT * FROM world_account_ousted'), await rows(pg, 'SELECT * FROM world_account_ended')]);
    expect(await left()).toContain('thief');
    await thief.signIn('thief', { ...fighter, name: 'Vân' });
    await pg.query("UPDATE world_character SET erase_at=now() WHERE hero->>'name'='Vân'");
    await minute(current());
    expect(await left()).not.toContain('thief');
  }),
  60000,
);
