import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type pg from 'pg';
import WebSocket from 'ws';
import { codesInSet, digest, readCode, summary } from '../../server/world/accounts';
import type { Hero } from '../../src/world/build';
import { VERSION } from '../../src/world/protocol';
import { isolated } from './isolated';
import { town, type Browser } from './browsers';

const url = process.env.WORLD_TEST_DB,
  issuer = 'https://accounts.example',
  on = 'all,account';
type Town = Awaited<ReturnType<typeof town>>;
/** A gateway of its own on a schema of its own. */
const lodge = (test: (t: Town, pg: pg.Client) => Promise<void>, features = on) =>
  isolated(async (current, _, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    try {
      await test(t, pg);
    } finally {
      await t.close();
    }
  }, features);
const fighter = { name: 'Miên', invite: 'lantern' };

it('tells the page the class of a fighter, and how far they are only where there are realms', () => {
  const place = { area: 'lake' } as Parameters<typeof summary>[1];
  const hero = (journey?: object) => ({ name: 'Miên', xp: 900, calling: 'fist', journey }) as unknown as Hero;
  expect(summary(hero({ active: true, book: { passed: 2 } }), place)).toMatchObject({ name: 'Miên', xp: 900, area: 'lake', calling: 'fist', passed: 2 });
  for (const journey of [undefined, { active: false, book: { passed: 2 } }]) expect(summary(hero(journey), place).passed).toBeUndefined();
});
/** Every table and what is in it, without an order. */
async function contents(pg: pg.Client) {
  const { rows } = await pg.query<{ t: string }>(
    "SELECT tablename AS t FROM pg_tables WHERE schemaname=current_schema() AND tablename LIKE 'world\\_%' ORDER BY 1",
  );
  const all: Record<string, string[]> = {};
  for (const { t } of rows) all[t] = (await pg.query(`SELECT to_jsonb(x)::text AS r FROM ${t} x`)).rows.map((r) => r.r).sort();
  return all;
}
const count = async (pg: pg.Client, table: string) => Number((await pg.query(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
/** As if everybody had signed in a while ago. */
const later = (pg: pg.Client) =>
  pg.query("UPDATE world_device SET created=now()-interval '1 hour'").then(() =>
    pg.query("UPDATE world_account_device SET created=now()-interval '1 hour'"),
  );
/** As if the last change of hands of every account had been so many days earlier. */
const days = (pg: pg.Client, n: number) =>
  pg.query(`UPDATE world_account SET moved=moved-interval '${n} days'`).then(() =>
    pg.query(`UPDATE world_identity SET created=created-interval '${n} days'`),
  );
const knock = (t: Town, b: Browser) =>
  new Promise<boolean>((done) => {
    const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + VERSION, {
      origin: t.origin,
      headers: { cookie: b.cookie },
    });
    ws.on('open', () => (ws.terminate(), done(true)));
    ws.on('error', () => done(false));
  });

it('reads a code the way people type it', () => {
  expect(readCode('0123-4567-89ab-cdef-ghjk')).toBe('0123456789abcdefghjk');
  expect(readCode(' o1l3 4567 89AB CDEF GHJI ')).toBe('0113456789abcdefghj1');
  for (const bad of ['', '0123', '0123-4567-89ab-cdef-ghju', '0'.repeat(21), 5, null, ['0'.repeat(20)]])
    expect(readCode(bad), String(bad)).toBeUndefined();
});
it.skipIf(!url)('answers as before while the feature is closed, and only writes down the account', () =>
  lodge(
    async (t, pg) => {
      const b = t.browser();
      // Everything else is open here, and the arena says so.
      expect(Object.keys(await b.read()).sort()).toEqual(['arena', 'callings', 'invite', 'name', 'provider', 'status', 'v']);
      const back = await b.prove('signin', 'river');
      const { callings } = back;
      expect(back).toEqual({ status: 200, name: null, invite: true, callings, arena: true, v: VERSION, provider: 'Làng Trúc', pending: {} });
      expect(await b.post({ action: 'confirm' })).toEqual({ status: 403, error: 'Mã mời không đúng', said: [{ code: 'gate.wrongInvite' }] });
      expect(await b.post({ action: 'confirm', ...fighter })).toEqual({ status: 200, ok: true, v: VERSION });
      const home = await b.read();
      expect(Object.keys(home).sort()).toEqual(['arena', 'callings', 'invite', 'linked', 'name', 'provider', 'status', 'v']);
      expect(await b.read('/world/journal')).not.toHaveProperty('account');
      // Unknown words, as they were.
      expect(await b.post({ action: 'codes' })).toMatchObject({ status: 409 });
      expect(await t.browser().post({ action: 'codes' })).toEqual({ status: 400 });
      expect(await t.browser().post({ action: 'recover' })).toEqual({ status: 400 });
      expect(await t.browser().post({ action: 'saved', set: randomUUID() })).toEqual({ status: 400 });
      const { rows } = await pg.query('SELECT a.subject FROM world_account a JOIN world_identity i ON i.owner=a.fighter');
      expect(rows).toEqual([{ subject: 'river' }]);
      expect(await count(pg, 'world_account_device')).toBe(0);
    },
    'all',
  ),
);
it.skipIf(!url)('lets somebody in without an invitation, and asks for it with the fighter', () =>
  lodge(async (t, pg) => {
    const b = t.browser();
    expect(await b.read()).toMatchObject({ status: 200, name: null, account: null });
    const back = await b.prove('signin', 'river');
    expect(back).toMatchObject({ name: null, account: null, pending: {} });
    expect(await b.post({ action: 'confirm' })).toEqual({ status: 200, ok: true, account: { codes: 0 } });
    const home = await b.read();
    expect(home).toMatchObject({ name: null, account: { codes: 0 } });
    expect(home).not.toHaveProperty('fighter');
    // They are known, and take no place anywhere in the open world.
    expect(await count(pg, 'world_character')).toBe(0);
    expect(await knock(t, b)).toBe(false);
    expect((await b.read('/world/journal')).status).toBe(401);
    for (const action of ['link', 'signin']) expect((await b.post({ action })).status, action).toBe(409);
    for (const action of ['issue', 'cancel', 'continue', 'keep']) expect((await b.post({ action })).status, action).toBe(401);
    // Coming back is the same account.
    const phone = t.browser('Mozilla/5.0 (Android) Chrome/140');
    expect(await phone.signIn('river')).toMatchObject({ ok: true });
    expect(await count(pg, 'world_account')).toBe(1);

    expect(await b.post({ name: 'Miên' })).toEqual({ status: 403, error: 'Mã mời không đúng', said: [{ code: 'gate.wrongInvite' }] });
    expect((await b.post({ name: '!', invite: 'lantern' })).status).toBe(400);
    expect((await b.post({ ...fighter, calling: 'nobody' })).status).toBe(400);
    expect(await count(pg, 'world_character')).toBe(0);
    const token = b.token;
    expect(await b.post(fighter)).toEqual({ status: 200, name: 'Miên', v: VERSION });
    expect(b.token).toBe(token);
    // The reply can be lost on the way. Asking again makes no second one, and no other name either.
    expect(await b.post(fighter)).toEqual({ status: 200, name: 'Miên', v: VERSION });
    expect((await b.post({ ...fighter, name: 'Khác' })).status).toBe(409);
    expect((await phone.post({ ...fighter, name: 'Khác' })).status).toBe(409);
    expect(await count(pg, 'world_character')).toBe(1);
    for (const x of [b, phone]) expect(await x.read()).toMatchObject({ name: 'Miên', linked: true, fighter: { name: 'Miên' } });
    expect(await knock(t, phone)).toBe(true);
    // Sessions and log moved to where an earlier release looks for them.
    expect([await count(pg, 'world_account_device'), await count(pg, 'world_account_access')]).toEqual([0, 0]);
    const { rows } = await pg.query('SELECT kind FROM world_access ORDER BY kind');
    expect(rows.map((r) => r.kind)).toEqual(['account', 'create', 'login']);
    const devices = (await b.read('/world/journal')).devices;
    expect(devices).toHaveLength(2);
    // Each can put the other out.
    expect(await b.post({ action: 'revoke', device: devices.find((d: any) => !d.current).id })).toMatchObject({ ok: true, out: false });
    expect(await phone.read()).toMatchObject({ name: null, account: null });
  }),
  30000,
);
it.skipIf(!url)('tells the title who is there without the open world, and at once when nobody is', () =>
  isolated(async (current, _, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    try {
      const b = t.browser(),
        bare = t.browser();
      await b.signIn('river', fighter);
      await bare.signIn('brook');
      const asked = [vi.spyOn(current(), 'lookup'), vi.spyOn(current(), 'account'), vi.spyOn(current(), 'owner')];
      expect(await t.browser().read()).toMatchObject({ status: 200, name: null, account: null, provider: 'Làng Trúc' });
      for (const spy of asked) expect(spy).not.toHaveBeenCalled();
      // A region comes back after a fall. Nobody can go in, but who they are has not changed.
      vi.spyOn(t.game, 'ready', 'get').mockReturnValue(false);
      expect(await b.read()).toMatchObject({ status: 200, closed: true, fighter: { name: 'Miên' }, account: { codes: 0 } });
      expect(await bare.read()).toMatchObject({ status: 200, closed: true, name: null, account: { codes: 0 } });
      expect((await b.post({ action: 'codes' })).status).toBe(503);
      expect((await b.read('/world/journal')).status).toBe(503);
      expect(await knock(t, b)).toBe(false);
      Object.assign(current(), { accounts: false });
      expect((await b.read()).status).toBe(503);
      expect(await count(pg, 'world_character')).toBe(1);
    } finally {
      vi.restoreAllMocks();
      await t.close();
    }
  }, on),
  30000,
);
it.skipIf(!url)('leaves guests as they are, and gives them an account when they link one', () =>
  lodge(async (t, pg) => {
    const b = t.browser();
    expect(await b.post(fighter)).toEqual({ status: 200, name: 'Miên', v: VERSION });
    expect(await b.read()).toMatchObject({ name: 'Miên', account: null });
    expect((await b.post({ action: 'codes' })).status).toBe(401);
    expect(await count(pg, 'world_account')).toBe(0);
    expect(await b.prove('link', 'river')).toMatchObject({ pending: { current: { name: 'Miên' } }, account: null });
    expect(await b.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: 0 } });
    expect(await b.read()).toMatchObject({ name: 'Miên', linked: true, account: { codes: 0 } });
    // An account that was there before takes the guest in, with everything that hung on it.
    const other = t.browser(),
      earlier = t.browser();
    await earlier.signIn('brook');
    const codes = await earlier.codes();
    await other.post({ ...fighter, name: 'Lam' });
    await other.prove('link', 'brook');
    expect(await other.post({ action: 'confirm' })).toMatchObject({ ok: true, account: { codes: codesInSet } });
    expect(await earlier.read()).toMatchObject({ name: 'Lam', account: { codes: codesInSet } });
    expect(codes).toHaveLength(codesInSet);
    // The code of a guest does not work from an account, or one session would end up with two owners.
    const guest = t.browser(),
      bare = t.browser();
    await guest.post({ ...fighter, name: 'Vân' });
    const { code } = await guest.post({ action: 'issue' });
    await bare.signIn('lake');
    expect((await bare.post({ action: 'restore', code })).status).toBe(409);
    expect(await t.browser().post({ action: 'restore', code })).toMatchObject({ status: 200, name: 'Vân' });
  }),
  30000,
);
it.skipIf(!url)('shows codes once, only to somebody who has just signed in', () =>
  lodge(async (t, pg) => {
    const b = t.browser();
    await b.signIn('river', fighter);
    const { codes, set } = await b.post({ action: 'codes' });
    expect(await b.post({ action: 'saved', set })).toEqual({ status: 200, ok: true });
    expect(new Set(codes).size).toBe(codesInSet);
    for (const c of codes) expect(c).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/);
    const kept = (await pg.query<{ hash: string }>('SELECT hash FROM world_account_code')).rows.map((r) => r.hash);
    expect(kept.sort()).toEqual(codes.map((c: string) => digest(readCode(c)!)).sort());
    const page = JSON.stringify([await b.read(), await b.read('/world/journal'), await contents(pg)]).toUpperCase();
    for (const c of codes) for (const s of [c, c.replaceAll('-', '')]) expect(page).not.toContain(s);
    expect((await b.read()).account).toEqual({ codes: codesInSet, made: expect.any(Number) });

    await later(pg);
    // An open game is not enough.
    const sent = await b.post({ action: 'codes' });
    expect(sent.codes).toBeUndefined();
    // Nor is another account.
    expect(await b.visit(sent.url, 'thief')).toMatchObject({ note: expect.stringContaining('tài khoản khác') });
    expect((await b.post({ action: 'codes' })).codes).toBeUndefined();
    // Nor a proof for something else.
    await b.prove('erase', 'river');
    expect((await b.post({ action: 'codes' })).codes).toBeUndefined();
    expect((await contents(pg)).world_account_code).toHaveLength(codesInSet);
    expect(await b.prove('codes', 'river')).toMatchObject({ pending: { codes: true }, name: 'Miên' });
    // The proof opens nothing and deletes nothing.
    expect((await b.post({ action: 'confirm' })).status).toBe(409);
    const fresh = await b.post({ action: 'codes' });
    expect(fresh.codes).toHaveLength(codesInSet);
    expect(fresh.codes.some((c: string) => codes.includes(c))).toBe(false);
    expect((await b.post({ action: 'codes' })).codes).toBeUndefined();
    expect(await b.post({ action: 'saved', set: fresh.set })).toMatchObject({ status: 200 });
    expect(await count(pg, 'world_account_code')).toBe(codesInSet);
    // The old set is worth nothing.
    const lost = t.browser();
    await lost.prove('recover', 'new');
    expect((await lost.post({ action: 'recover', code: codes[0] })).status).toBe(403);
    expect(await lost.post({ action: 'recover', code: fresh.codes[0] })).toMatchObject({ status: 200, account: { codes: 7 } });
  }),
  30000,
);
it.skipIf(!url)('gives a lost account back once per code, and puts everybody else out', () =>
  lodge(async (t, pg) => {
    const old = t.browser(),
      phone = t.browser();
    await old.signIn('river', fighter);
    await phone.signIn('river');
    const codes = await old.codes();
    await pg.query("UPDATE world_identity SET created=now()-interval '90 days'");
    const before = (await pg.query('SELECT id,hero FROM world_character')).rows;

    const b = t.browser();
    // Without going to the provider first there is nobody to give it to.
    expect((await b.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    expect(await b.prove('recover', 'new')).toMatchObject({ pending: { recover: true }, name: null, account: null });
    // That proof signs nobody in.
    expect((await b.post({ action: 'confirm', ...fighter })).status).toBe(409);
    const nonsense = ['', 'x', '0000-0000-0000-0000-0000', codes[0].slice(1), { a: 1 }, 7];
    const words = new Set<string>();
    for (const code of nonsense) {
      const { status, error } = await b.post({ action: 'recover', code });
      expect(status).toBe(403);
      words.add(error);
    }
    expect(await b.post({ action: 'recover', code: ' ' + codes[0].toLowerCase().replaceAll('-', ' ') })).toMatchObject({
      status: 200,
      ok: true,
      account: { codes: codesInSet - 1 },
    });
    expect(await b.read()).toMatchObject({ name: 'Miên', linked: true, account: { codes: codesInSet - 1 } });
    for (const x of [old, phone]) {
      expect(await x.read()).toMatchObject({ name: null, account: null });
      expect((await x.read('/world/journal')).status).toBe(401);
      expect(await knock(t, x)).toBe(false);
    }
    expect((await pg.query('SELECT id,hero FROM world_character')).rows).toEqual(before);
    const { rows } = await pg.query('SELECT subject,created>now()-interval \'1 minute\' AS fresh FROM world_identity');
    // The link counts as new, for the wait of the market.
    expect(rows).toEqual([{ subject: 'new', fresh: true }]);
    expect((await pg.query("SELECT kind FROM world_access WHERE kind='recover'")).rowCount).toBe(1);
    expect(await count(pg, 'world_device')).toBe(1);
    // The Google account from before opens nothing by itself, and is told what has become of it.
    expect(await t.browser().prove('signin', 'river')).toMatchObject({ name: null, account: null, pending: { undo: {} } });
    // A used code says the same as one that never was.
    const again = t.browser();
    await again.prove('recover', 'third');
    const used = await again.post({ action: 'recover', code: codes[0] });
    expect(used.status).toBe(403);
    words.add(used.error);
    expect(words.size).toBe(1);
    // The rest of the set still works, so whoever had a code stolen can take the account back.
    expect(await again.post({ action: 'recover', code: codes[1] })).toMatchObject({ status: 200 });
    expect(await b.read()).toMatchObject({ name: null, account: null });
    expect(await count(pg, 'world_character')).toBe(1);
  }),
  30000,
);
it.skipIf(!url)('gives no code away and spends none for somebody who already has a fighter', () =>
  lodge(async (t, pg) => {
    const owner = t.browser(),
      other = t.browser(),
      b = t.browser();
    await owner.signIn('river', fighter);
    const codes = await owner.codes();
    await other.signIn('brook', { ...fighter, name: 'Lam' });
    // With a fighter on the device there is nothing to look for.
    expect((await other.post({ action: 'recover' })).status).toBe(409);
    expect((await other.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    expect(await b.prove('recover', 'brook')).toMatchObject({ name: null, note: expect.stringContaining('đã có nhân vật') });
    expect((await b.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    // They made one between the way to the provider and the code. A right code and a wrong one get the same answer.
    await b.prove('recover', 'late');
    await t.browser().signIn('late', { ...fighter, name: 'Vân' });
    const answers = [];
    for (const code of [codes[0], '0000-0000-0000-0000-0000']) answers.push(await b.post({ action: 'recover', code }));
    expect(answers[0].status).toBe(409);
    expect(answers[0]).toEqual(answers[1]);
    expect(await count(pg, 'world_account_code')).toBe(codesInSet);
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
  }),
  30000,
);
it.skipIf(!url)('brings an account without a fighter back too, and drops the empty one they had meanwhile', () =>
  lodge(async (t, pg) => {
    const owner = t.browser(),
      b = t.browser(),
      phone = t.browser();
    await owner.signIn('river');
    const codes = await owner.codes();
    const id = (await pg.query('SELECT id FROM world_account')).rows[0].id;
    await b.signIn('new');
    await phone.signIn('new');
    await b.codes();
    expect(await b.prove('recover', 'new')).toMatchObject({ pending: { recover: true }, account: { codes: codesInSet } });
    expect(await b.post({ action: 'recover', code: codes[3] })).toMatchObject({ status: 200, account: { codes: codesInSet - 1 } });
    expect((await pg.query('SELECT id,subject,fighter FROM world_account')).rows).toEqual([{ id, subject: 'new', fighter: null }]);
    expect(await count(pg, 'world_account_device')).toBe(1);
    expect(await count(pg, 'world_account_code')).toBe(codesInSet - 1);
    for (const x of [owner, phone]) expect(await x.read()).toMatchObject({ account: null });
    // One's own code with one's own account does no harm. While somebody could still want this one back it is refused.
    await b.prove('recover', 'new');
    expect((await b.post({ action: 'recover', code: codes[4] })).status).toBe(409);
    await days(pg, 3);
    expect(await b.post({ action: 'recover', code: codes[4] })).toMatchObject({ status: 200, account: { codes: codesInSet - 2 } });
    expect(await b.post(fighter)).toMatchObject({ status: 200 });
    expect(await b.read()).toMatchObject({ name: 'Miên' });
  }),
  30000,
);
it.skipIf(!url)('keeps a proof with the browser and the purpose it was made for', () =>
  lodge(async (t, pg) => {
    const owner = t.browser(),
      thief = t.browser();
    await owner.signIn('river', fighter);
    const codes = await owner.codes();
    // Taken along by somebody with another session.
    await thief.prove('recover', 'thief');
    const stranger = t.browser();
    await stranger.signIn('lake');
    stranger.jar.set('hk_login', thief.jar.get('hk_login')!);
    expect((await stranger.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    // Signing in is not a way to recover, and recovering is not a way to erase or to see codes.
    const b = t.browser();
    await b.prove('signin', 'elsewhere');
    expect((await b.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    await later(pg);
    await stranger.prove('recover', 'lake');
    expect((await stranger.post({ action: 'codes' })).codes).toBeUndefined();
    await stranger.prove('recover', 'lake');
    expect((await stranger.post({ action: 'erase' })).out).toBeUndefined();
    expect(await stranger.read()).toMatchObject({ account: { codes: 0 } });
    // A proof runs out while the page stays open.
    await b.prove('recover', 'elsewhere');
    const now = Date.now;
    Date.now = () => now() + 11 * 60000;
    try {
      expect((await b.post({ action: 'recover', code: codes[0] })).status).toBe(409);
    } finally {
      Date.now = now;
    }
    // Another page cannot ask on their behalf.
    const r = await fetch(t.api + '/world/session', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'Content-Type': 'application/json', cookie: owner.cookie },
      body: '{"action":"codes"}',
    });
    expect(r.status).toBe(403);
    expect(await count(pg, 'world_account_code')).toBe(codesInSet);
    // A device of somebody else stays where it is.
    const device = (await owner.read('/world/journal')).devices[0].id;
    expect((await stranger.post({ action: 'revoke', device })).status).toBe(409);
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
  }),
  30000,
);
it.skipIf(!url)('stops guessing, wherever it comes from', () =>
  lodge(async (t) => {
    const owner = t.browser(),
      thief = t.browser();
    await owner.signIn('river', fighter);
    const codes = await owner.codes();
    await thief.prove('recover', 'thief');
    for (let i = 0; i < 100; i++) {
      thief.address = '10.0.1.' + (i % 4);
      expect((await thief.post({ action: 'recover', code: randomUUID().slice(0, 23) })).status).toBe(403);
    }
    thief.address = '10.0.2.1';
    expect((await thief.post({ action: 'recover', code: codes[0] })).status).toBe(429);
    // Whoever is in already notices nothing.
    expect(await owner.read()).toMatchObject({ name: 'Miên' });
    expect((await owner.post({ action: 'codes' })).codes).toHaveLength(codesInSet);
  }),
  30000,
);
it.skipIf(!url)('decides between two devices', () =>
  lodge(async (t, pg) => {
    const [a, b] = [t.browser(), t.browser()];
    await a.signIn('river');
    await b.signIn('river');
    // One account, two devices, two names.
    const made = await Promise.all([a.post(fighter), b.post({ ...fighter, name: 'Lam' })]);
    expect(made.map((r) => r.status).sort()).toEqual([200, 409]);
    expect([await count(pg, 'world_character'), await count(pg, 'world_identity')]).toEqual([1, 1]);
    const name = made.find((r) => r.status === 200)!.name;
    for (const x of [a, b]) expect(await x.read()).toMatchObject({ name });
    // Both ask for codes. The later set counts, and only that one. Whoever wrote down the other one is told so.
    const sets = await Promise.all([a.post({ action: 'codes' }), b.post({ action: 'codes' })]);
    const kept = (await pg.query('SELECT hash FROM world_account_code')).rows.map((r) => r.hash).sort();
    expect(sets.map((s) => s.codes.map((c: string) => digest(readCode(c)!)).sort())).toContainEqual(kept);
    const good = sets.findIndex((s) => kept.includes(digest(readCode(s.codes[0])!))),
      { codes } = sets[good];
    const saved = await Promise.all([a, b].map((x, i) => x.post({ action: 'saved', set: sets[i].set })));
    expect(saved.map((r) => r.status)).toEqual(good ? [409, 200] : [200, 409]);
    // One code in two hands.
    const [c, d] = [t.browser(), t.browser()];
    await c.prove('recover', 'one');
    await d.prove('recover', 'two');
    const got = await Promise.all([c, d].map((x) => x.post({ action: 'recover', code: codes[0] })));
    expect(got.map((r) => r.status).sort()).toEqual([200, 403]);
    expect(await count(pg, 'world_device')).toBe(1);
    // Two new accounts sign in with the same Google account at the same moment.
    const [e, f] = [t.browser(), t.browser()];
    await e.prove('signin', 'lake');
    await f.prove('signin', 'lake');
    const both = await Promise.all([e.post({ action: 'confirm' }), f.post({ action: 'confirm', ...fighter, name: 'Vân' })]);
    // Whoever comes second is asked to look again, or finds what the first one made.
    expect(both.some((r) => r.status === 200)).toBe(true);
    expect((await pg.query("SELECT 1 FROM world_account WHERE subject='lake'")).rowCount).toBe(1);
    expect((await pg.query("SELECT 1 FROM world_identity WHERE subject='lake'")).rowCount).toBe(1);
  }),
  30000,
);
it.skipIf(!url)('ends the sign-in of a stolen Google account that was under way during the recovery', () =>
  lodge(async (t, pg) => {
    const owner = t.browser(),
      thief = t.browser(),
      b = t.browser();
    await owner.signIn('river', fighter);
    const codes = await owner.codes();
    // The thief has the Google account and sees the fighter they are about to open.
    expect(await thief.prove('signin', 'river')).toMatchObject({ pending: { target: { name: 'Miên' } } });
    await b.prove('recover', 'new');
    expect((await b.post({ action: 'recover', code: codes[0] })).status).toBe(200);
    expect((await thief.post({ action: 'confirm' })).status).toBe(409);
    expect(await thief.read()).toMatchObject({ name: null, account: null });
    expect(await count(pg, 'world_device')).toBe(1);
  }),
  30000,
);
it.skipIf(!url)('gives back a fighter who waits to be erased, still waiting', () =>
  lodge(async (t) => {
    const owner = t.browser(),
      b = t.browser();
    await owner.signIn('river', fighter);
    const codes = await owner.codes();
    await owner.prove('erase', 'river');
    const { leaving } = await owner.post({ action: 'erase' });
    expect(leaving).toBeGreaterThan(Date.now());
    await b.prove('recover', 'new');
    expect(await b.post({ action: 'recover', code: codes[0] })).toMatchObject({ status: 200, leaving });
    expect(await b.post({ action: 'keep' })).toMatchObject({ status: 200, name: 'Miên' });
    expect((await b.read()).leaving).toBeUndefined();
  }),
  30000,
);
it.skipIf(!url)('erases everything there is about an account', () =>
  isolated(async (current, _, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    try {
      const b = t.browser(),
        thief = t.browser();
      await b.signIn('river');
      await b.codes();
      // Nobody else can do it, and not without the provider.
      await thief.signIn('brook');
      expect(await b.prove('erase', 'brook')).toMatchObject({ note: expect.stringContaining('Chưa xóa gì') });
      expect((await b.post({ action: 'erase' })).out).toBeUndefined();
      expect(await count(pg, 'world_account')).toBe(2);
      expect(await b.prove('erase', 'river')).toMatchObject({ pending: { erase: true } });
      expect(await b.post({ action: 'erase' })).toEqual({ status: 200, out: true });
      expect(b.token).toBe('');
      expect(JSON.stringify(await contents(pg))).not.toContain('river');
      for (const [table, left] of Object.entries({ world_account: 1, world_account_device: 1, world_account_code: 0 }))
        expect(await count(pg, table), table).toBe(left);
      // A fighter was made on the other device while this one went to the provider.
      const [c, d] = [t.browser(), t.browser()];
      await c.signIn('lake');
      await d.signIn('lake');
      await c.prove('erase', 'lake');
      await d.post(fighter);
      const asked = await c.post({ action: 'erase' });
      // Then the thirty days count, as for every fighter.
      expect(asked).toMatchObject({ status: 200, leaving: expect.any(Number) });
      expect((await d.post({ action: 'codes' })).codes).toHaveLength(codesInSet);
      await pg.query('UPDATE world_character SET erase_at=now()');
      Reflect.set(current(), 'cleared', 0);
      await current().maintain();
      const all = await contents(pg);
      expect(JSON.stringify(all)).not.toContain('lake');
      for (const table of ['world_identity', 'world_device', 'world_account_code']) expect(all[table], table).toEqual([]);
      expect(all.world_access.map((r) => JSON.parse(r).kind)).toEqual(['erased', 'forgotten']);
      expect(all.world_account).toHaveLength(1);
      expect(await d.read()).toMatchObject({ name: null, account: null });
      // The same Google account starts anew.
      expect(await t.browser().signIn('lake')).toMatchObject({ ok: true, account: { codes: 0 } });
    } finally {
      await t.close();
    }
  }, on),
  30000,
);
it.skipIf(!url)('keeps a session alive for as long as somebody comes back', () =>
  isolated(async (current, reopen, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    const [a, b] = [t.browser(), t.browser()];
    try {
      await a.signIn('river');
      await b.signIn('brook', fighter);
      for (const table of ['world_device', 'world_account_device'])
        await pg.query(`UPDATE ${table} SET seen=now()-interval '20 days',expires=now()+interval '10 days'`);
      for (const x of [a, b]) await x.read();
      for (const table of ['world_device', 'world_account_device'])
        expect((await pg.query(`SELECT 1 FROM ${table} WHERE expires>now()+interval '29 days'`)).rowCount, table).toBe(1);
      expect(await a.post({ action: 'logout' })).toMatchObject({ status: 200, name: null });
      expect(await a.read()).toMatchObject({ account: null });
      expect(await count(pg, 'world_account_device')).toBe(0);
      expect((await b.read()).name).toBe('Miên');
      await pg.query('UPDATE world_device SET expires=now()');
      expect(await b.read()).toMatchObject({ name: null, account: null });
    } finally {
      await t.close();
    }
    // Without the feature a visit alone does not lengthen anything.
    await pg.query("UPDATE world_device SET seen=now()-interval '20 days',expires=now()+interval '10 days'");
    await reopen('all');
    expect(await current().lookup(b.token)).toBeTruthy();
    expect((await pg.query("SELECT 1 FROM world_device WHERE expires>now()+interval '29 days'")).rowCount).toBe(0);
  }, on),
  30000,
);

// The statements of the release before accounts, word for word where they touch these tables.
const former = {
  link: async (pg: pg.Client, sub: string, owner: string, token: string) => {
    const device = randomUUID();
    await pg.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', [issuer, sub, owner]);
    await pg.query("UPDATE world_character SET hero=jsonb_set(hero,'{linked}','true'::jsonb) WHERE id=$1", [owner]);
    await former.login(pg, owner, token, device);
  },
  login: async (pg: pg.Client, owner: string, token: string, device: string = randomUUID()) => {
    await pg.query('DELETE FROM world_device WHERE owner=$1 AND expires<=now()', [owner]);
    await pg.query('INSERT INTO world_device(id,owner,session_hash,label) VALUES ($1,$2,$3,$4)', [device, owner, digest(token), 'Web']);
    await pg.query('INSERT INTO world_access(owner,device,kind) VALUES ($1,$2,$3)', [owner, device, 'login']);
  },
  erase: async (pg: pg.Client, id: string) => {
    await pg.query('DELETE FROM world_device WHERE owner=$1', [id]);
    await pg.query('DELETE FROM world_identity WHERE owner=$1', [id]);
    await pg.query('DELETE FROM world_access WHERE owner=$1', [id]);
  },
};
/** What came after them hangs on the accounts too. */
const tower = ['world_tower', 'world_tower_link', 'world_tower_run', 'world_tower_import', 'world_settings'];
const own = ['world_term_climb', 'world_term_honour', ...tower, ...['access', 'code', 'device', 'ended', 'ousted'].map((k) => 'world_account_' + k), 'world_account'];
it.skipIf(!url)('fills the accounts of a database from before without touching anything else', () =>
  isolated(async (current, reopen, pg) => {
    const guest = await current().create('Khách'),
      linked = await current().create('Miên'),
      second = await current().create('Lam');
    const ids = await Promise.all([linked, second].map(async (x) => (await current().lookup(x))!.id));
    await former.link(pg, 'river', ids[0], 'a'.repeat(64));
    await former.link(pg, 'brook', ids[1], 'b'.repeat(64));
    await former.login(pg, ids[1], 'c'.repeat(64));
    await pg.query("UPDATE world_identity SET created=now()-interval '40 days' WHERE subject='river'");
    for (const t of own) await pg.query('DROP TABLE IF EXISTS ' + t);
    await pg.query('DELETE FROM world_migration WHERE version>5');
    const before = await contents(pg);
    const rest = async () => {
      const all = await contents(pg);
      for (const t of own) delete all[t];
      return {
        ...all,
        world_migration: all.world_migration.filter((r) => !/"version": ([6789]|1[0-3])\b/.test(r)),
        // What of the arena needs an account opens together with them.
        world_opening: all.world_opening.filter((r) => !/"feature": "(ranked|arena_even|ranked_even)"/.test(r)),
      };
    };
    // Once without the feature, once with it, and again and again: always the same.
    await reopen('all');
    expect(await rest()).toEqual(before);
    const accounts = (await contents(pg)).world_account;
    expect(accounts).toHaveLength(2);
    const { rowCount } = await pg.query(
      `SELECT 1 FROM world_account a JOIN world_identity i
       ON i.owner=a.fighter AND i.issuer=a.issuer AND i.subject=a.subject AND i.created=a.created`,
    );
    expect(rowCount).toBe(2);
    await reopen(on);
    await reopen(on);
    expect(await rest()).toEqual(before);
    expect((await contents(pg)).world_account).toEqual(accounts);
    expect(await current().account('c'.repeat(64))).toMatchObject({ subject: 'brook', fighter: ids[1], codes: 0 });
    expect(await current().account(guest)).toBeUndefined();
    expect((await current().lookup(guest))!.hero.name).toBe('Khách');
  }, 'all'),
  30000,
);
it.skipIf(!url)('lets the release before run on the new tables, and catches up afterwards', () =>
  isolated(async (current, reopen, pg) => {
    const t = await town(current(), { invite: 'lantern' });
    const [river, brook, lake] = [t.browser(), t.browser(), t.browser()];
    await river.signIn('river', fighter);
    await river.codes();
    await brook.signIn('brook');
    await brook.codes();
    await lake.signIn('lake');
    await t.close();
    const who = (await pg.query('SELECT issuer FROM world_account LIMIT 1')).rows[0].issuer;
    const id = (await current().lookup(river.token))!.id;
    const newcomer = (await current().lookup(await current().create('Lam')))!.id;
    // The release before links somebody new, signs in somebody who had an account without a fighter, and erases one.
    await former.link(pg, 'hill', newcomer, 'd'.repeat(64));
    const third = (await current().lookup(await current().create('Vân')))!.id;
    await pg.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', [who, 'brook', third]);
    await former.login(pg, third, 'e'.repeat(64));
    await former.erase(pg, id);
    await reopen(on);
    const { rows } = await pg.query('SELECT subject,fighter FROM world_account ORDER BY subject');
    expect(rows).toEqual([
      { subject: 'brook', fighter: third },
      { subject: 'hill', fighter: newcomer },
      { subject: 'lake', fighter: null },
    ]);
    expect(await current().account(river.token)).toBeUndefined();
    // Both sessions of theirs open the fighter they made meanwhile, and their codes are still theirs.
    for (const token of [brook.token, 'e'.repeat(64)])
      expect(await current().account(token)).toMatchObject({ fighter: third, codes: codesInSet });
    expect((await current().lookup(brook.token))!.id).toBe(third);
    expect(await current().account(lake.token)).toMatchObject({ subject: 'lake', fighter: null });
    expect(await count(pg, 'world_account_code')).toBe(codesInSet);
    // Erased there and linked anew there: another fighter, so the codes from before are gone.
    await former.erase(pg, third);
    const fourth = (await current().lookup(await current().create('Tùng')))!.id;
    await pg.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', [who, 'brook', fourth]);
    await reopen(on);
    expect((await pg.query("SELECT fighter FROM world_account WHERE subject='brook'")).rows).toEqual([{ fighter: fourth }]);
    expect(await count(pg, 'world_account_code')).toBe(0);
  }, on),
  30000,
);
it.skipIf(!url)('asks for accounts by name, and never by everything', () =>
  isolated(async (current, reopen) => {
    expect(current().accounts).toBe(false);
    const every = current().flags;
    await reopen('account,all');
    expect(current().accounts).toBe(true);
    // Nobody plays for a place without an account, and nobody comes to the arena with nothing else, so these come with them.
    const own = ['ranked', 'arena_even', 'ranked_even'];
    for (const flag of own) expect(every).not.toContain(flag);
    expect(current().flags).toEqual([...every, ...own]);
    await reopen(' account ');
    expect([current().accounts, current().flags]).toEqual([true, []]);
    await reopen('realm,classes');
    expect(current().accounts).toBe(false);
  }, 'all'),
);
