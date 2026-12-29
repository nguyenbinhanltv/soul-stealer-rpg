import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import type pg from 'pg';
import { emptyMarket } from '../../server/world/exchange';
import { forget, forgetAnswer, forgetLines, gone, resign, ties } from '../../server/world/erase';
import { newHall, type HallData } from '../../server/world/hall';
import { SignIn } from '../../server/world/identity';
import type { WorldStore } from '../../server/world/store';
import { eraseDays } from '../../src/world/rules';
import { origin } from '../../src/world/shore';
import { add } from '../../src/world/workshop';
import { isolated } from './isolated';
import { say } from '../../src/world/say';
import { spoken } from './spoken';

const day = 86400000;
it('takes a name out of an answer only where the order says it stands', () => {
  const [id, other] = ['x', 'y'];
  const cases: [string, string, string | null, string, string][] = [
    ['Nam mời Nam', 'Nam', id, 'guild:invite:' + other, gone + ' mời Nam'],
    ['Nam mời Nam', 'Nam', other, 'guild:invite:' + id, 'Nam mời ' + gone],
    ['Nam gia nhập', 'Nam', other, 'guild:accept:' + id, gone + ' gia nhập'],
    ['Nam rời bang', 'Nam', other, 'guild:expel:' + id, gone + ' rời bang'],
    ['Nam đổi chức của Na', 'Na', other, 'guild:role:' + id + ':1', 'Nam đổi chức của ' + gone],
    ['Đã gửi lời đáp cho Nam', 'Nam', other, 'teach:reply:' + id, 'Đã gửi lời đáp cho ' + gone],
    ['Nam góp 3 điểm · Hoàn thành Nhà đèn', 'Nam', id, 'guild:give:blank', gone + ' góp 3 điểm · Hoàn thành Nhà đèn'],
    // Somebody named after a common word or like a guild spoils nothing.
    ['Bang Bình An · Hoàn thành Nhà đèn', 'An', id, 'guild:give:blank', 'Bang Bình An · Hoàn thành Nhà đèn'],
    ['Đã rút đơn', 'Đã', id, 'guild:withdraw:g', 'Đã rút đơn'],
    ['Đã xin gia nhập Bình An', 'An', id, 'guild:apply:g', 'Đã xin gia nhập Bình An'],
    ['Ghi hạn nhà đèn', 'Ghi', null, 'sweep', 'Ghi hạn nhà đèn'],
  ];
  for (const [text, name, actor, op, to] of cases) expect(forgetAnswer(text, name, id, actor, op), text).toBe(to);
});
it('changes only their own lines in the book of a guild', () => {
  const at = Date.UTC(2026, 11, 28, 9),
    d = '2026-12-28 · ';
  const book = (id: string, name: string, ...log: string[]) => ({ id, name, log: log.map((l) => d + l) });
  let n = 0;
  const order = (actor: string | null, op: string, result: string, later = 0) => ({
    ...{ id: String(++n), request: String(n), actor, op, result },
    at: at + later * 60000 + n,
  });
  const all = [
    'Hoàn góp 3 điểm',
    'Hoàn góp 9 điểm',
    'Hoàn thành Nhà đèn',
    'Hoàn Vũ góp 3 điểm',
    'Lan mời Hoàn',
    'Hoàn gia nhập',
    'Hoàn tiếp quản bang',
  ];
  const mine = book('g', 'Miên Sơn', ...all),
    // A namesake lives here.
    foreign = book('h', 'Bình An', ...all.filter((l) => l !== 'Lan mời Hoàn'));
  const untouched = structuredClone(foreign.log);
  forgetLines(
    [mine, foreign],
    [
      order('x', 'guild:join:g', 'Hoàn gia nhập'),
      order('l', 'guild:invite:x', 'Lan mời Hoàn'),
      order('x', 'guild:give:light', 'Hoàn góp 1 điểm', 1),
      // Letting somebody else in does not start their own line anew.
      order('x', 'guild:accept:l', 'Lan gia nhập', 1.5),
      order('x', 'guild:give:light', 'Hoàn góp 1 điểm', 2),
      order('x', 'guild:give:light', 'Hoàn góp 1 điểm · ' + d + 'Hoàn thành Nhà đèn', 3),
      order(null, 'sweep', 'Ghi hạn nhà đèn', 4),
    ],
    'Hoàn',
    'x',
  );
  expect(mine.log.map((l) => l.slice(d.length))).toEqual([
    gone + ' góp 3 điểm',
    // Not a sum they ever reached.
    'Hoàn góp 9 điểm',
    'Hoàn thành Nhà đèn',
    'Hoàn Vũ góp 3 điểm',
    'Lan mời ' + gone,
    gone + ' gia nhập',
    gone + ' tiếp quản bang',
  ]);
  expect(foreign.log).toEqual(untouched);
});
it('hands a guild on when its head is erased while guilds are closed', () => {
  const m = (id: string, rank: number, since: number) => ({ id, name: id, rank, since, points: 0 });
  const book = () =>
    ({
      ...newHall(),
      guilds: [{ id: 'g', owner: 'a', members: [m('a', 3, 1), m('b', 1, 1), m('c', 2, 5), m('d', 2, 3)], successor: { id: 'c' } }],
    }) as unknown as HallData;
  let data = book();
  expect(resign(data, 'a')?.id).toBe('d');
  expect(data.guilds[0]).toMatchObject({ owner: 'd', members: [{ id: 'b' }, { id: 'c' }, { id: 'd', rank: 3 }] });
  expect(data.guilds[0].successor).toBeUndefined();
  data = book();
  expect(resign(data, 'c')).toBeUndefined();
  expect(data.guilds[0]).toMatchObject({ owner: 'a', members: [{ id: 'a' }, { id: 'b' }, { id: 'd' }] });
  data.guilds[0].members = data.guilds[0].members.slice(0, 1);
  resign(data, 'a');
  expect(data.guilds).toEqual([]);
});
it('finds every copy of a person by their code, whatever they are called', () => {
  const book = { a: [{ id: 'x', name: 'Nam' }, { id: 'y', name: 'Nam' }], b: { peer: { id: 'x', name: 'Nam' }, n: null } };
  expect(forget(book, 'x')).toBe(true);
  expect(book).toEqual({ a: [{ id: 'x', name: gone }, { id: 'y', name: 'Nam' }], b: { peer: { id: 'x', name: gone }, n: null } });
  expect(forget(book, 'x')).toBe(false);
});
it('names what others still wait for', () => {
  const data = (over: object) => ({ ...newHall(), ...over }) as HallData;
  const guild = (owner: string, ...ids: string[]) => ({ guilds: [{ owner, members: ids.map((id) => ({ id })) }] });
  const market = (over: object) => ({ exchange: { ...emptyMarket(), ...over } });
  const tied = (...at: Parameters<typeof ties>) => ties(...at) && spoken(say(ties(...at)!));
  expect(tied(data({}), 'a', true)).toBeUndefined();
  expect(tied(data(guild('b', 'b', 'a')), 'a', true)).toMatch(/^Rời bang/);
  expect(tied(data(guild('a', 'b', 'a')), 'a', true)).toMatch(/^Trao chức/);
  expect(tied(data(guild('a', 'a')), 'a', true)).toMatch(/^Giải tán/);
  expect(tied(data(market({ sales: [{ seller: { id: 'a' } }] })), 'a', true)).toMatch(/^Chợ còn giữ/);
  expect(tied(data(market({ sales: [{ seller: { id: 'b' }, leader: 'a' }] })), 'a', true)).toMatch(/^Chợ còn giữ/);
  expect(tied(data(market({ deals: [{ members: [{ id: 'b' }, { id: 'a' }] }] })), 'a', true)).toMatch(/^Khép lượt/);
  // Nobody can leave a guild while guilds are closed, so it is no reason to keep them.
  expect(tied(data(guild('a', 'b', 'a')), 'a', false)).toBeUndefined();
  expect(tied(data({ ...guild('b', 'b'), ...market({ sales: [{ seller: { id: 'b' } }] }) }), 'a', true)).toBeUndefined();
});
it('asks Google only for what Google knows, and lets it be tried on this computer', async () => {
  const oidc = await import('openid-client');
  const begin = async (origin: string, issuer: string) => {
    const gate = new SignIn(origin, { WORLD_OIDC_ISSUER: issuer, WORLD_OIDC_CLIENT_ID: 'game', WORLD_OIDC_SECRET: 'fixture' });
    if (!gate.label) return;
    const config = new oidc.Configuration({ issuer, authorization_endpoint: issuer + '/auth' }, 'game', 'fixture');
    Object.assign(gate, { config: Promise.resolve(config) });
    const { searchParams: q } = new URL((await gate.begin('')).url);
    return [q.get('scope'), q.get('prompt'), q.get('redirect_uri')];
  };
  const google = 'https://accounts.google.com';
  expect(await begin('https://game.test', google)).toEqual([
    'openid profile',
    'select_account',
    'https://game.test/world/identity/return',
  ]);
  expect(await begin('https://game.test', 'https://id.test')).toEqual([
    'openid',
    'login',
    'https://game.test/world/identity/return',
  ]);
  expect((await begin('http://localhost:5189', google))?.[2]).toBe('http://localhost:5189/world/identity/return');
  // Anywhere else both ends need https.
  expect(await begin('http://game.test', google)).toBeUndefined();
  expect(await begin('https://game.test', 'http://id.test')).toBeUndefined();
});

/** Linked fighters at the dock who hold coins that were given out. */
async function company(current: () => WorldStore, db: pg.Client, names: string[], coins: number) {
  const made = [];
  for (const name of names) {
    const who = { issuer: 'https://id.test', subject: name },
      label = 'Web';
    const { token, id } = await current().login({ who, current: '', expected: null, label }, name);
    await current().command(id, 'seed', 'seed', 0, (h) => {
      h.quests.push('lake');
      h.journey!.wallet!.coins = coins;
      add(h.journey!.bench!, 'blank', 2, false);
      return 'Chuẩn bị';
    });
    made.push({ name, id, token, who });
  }
  await db.query("UPDATE world_identity SET created=now()-interval '9 days'");
  await db.query("UPDATE world_hall SET state=jsonb_set(state,'{exchange}',$1)", [
    { ...emptyMarket(), issued: coins * names.length },
  ]);
  const ids = made.map((m) => m.id),
    live = Object.fromEntries(ids.map((id) => [id, { ...origin, epoch: id }]));
  return made.map((m) => {
    const read = async () => (await current().lookup(m.token)).hero;
    const near = ids.filter((id) => id !== m.id);
    const call = async (cmd: string) =>
      current().hall({ id: m.id, key: randomUUID(), cmd, version: (await read()).version, near, close: near, dock: ids, live });
    return { ...m, read, call };
  });
}
const audit = async (db: pg.Client) => {
  const { checkWallets } = await import(/* @vite-ignore */ new URL('../../scripts/verify/world-audit.mjs', import.meta.url).href);
  return checkWallets(db);
};
/** Lets the next look at the waiting ones happen at once. */
const soon = (s: WorldStore) => {
  Reflect.set(s, 'cleared', 0);
  return s;
};
const due = (db: pg.Client, id: string) => db.query('UPDATE world_character SET erase_at=now() WHERE id=$1', [id]);

it.skipIf(!process.env.WORLD_TEST_DB)(
  'waits thirty days, lets the fighter be kept, then leaves no name behind and every book in balance',
  () =>
    isolated(async (current, reopen, db) => {
      const name = 'Quỳnh Dao';
      const [a, b, c] = await company(current, db, [name, 'Bách', 'Cầm'], 100);
      // They trade, share a guild and a lesson, fight, are blocked and reported.
      await a.call('market:trade:start:' + b.id);
      const deal = async () => (await b.call('read')).view!.market!.mine!;
      const { id: ref } = await deal();
      const step = async (who: typeof a, op: string, rest = '') =>
        who.call('market:trade:' + op + ':' + ref + ':' + (await deal()).revision + rest);
      await step(b, 'accept');
      await step(a, 'add', ':blank:1');
      await step(b, 'pay', ':30');
      await step(a, 'lock');
      await step(b, 'lock');
      await step(a, 'finish');
      await step(b, 'finish');
      expect((await b.read()).journey!.wallet!.history[0].note).toContain(name);
      const guild = (await b.call('guild:create:1:Miên Sơn')).view!.guild!;
      await b.call('guild:invite:' + a.id);
      await a.call('guild:join:' + guild.id).catch(() => a.call('guild:apply:' + guild.id));
      if (!(await a.read()).journey!.friends!.guild) await b.call('guild:accept:' + a.id);
      await c.call('guild:apply:' + guild.id);
      await b.call('guild:accept:' + c.id);
      await c.call('safe:block:' + a.id);
      await c.call('safe:report:' + a.id + ':1');
      const peer = { id: a.id, name };
      await current().command(b.id, 'letters', 'seed', (await b.read()).version, (h) => {
        const lesson = { v: 1 as const, form: 0, tip: 0, loan: 'base' as const, key: 'k' };
        h.journey!.school!.received = { peer, lesson, accepted: true };
        h.journey!.record!.last = [{ id: 'm', opponent: peer, at: 1, summary: 'Hòa' }];
        return 'Có thư';
      });
      await db.query('INSERT INTO world_match(id,detail) VALUES ($1,$2)', [
        randomUUID(),
        { members: [peer, { id: b.id, name: 'Bách' }], score: [1, 0], winner: 0 },
      ]);

      // Others still count on them, so the request is refused and nothing starts.
      await expect(current().erase(a.id)).rejects.toThrow('Rời bang');
      await a.call('guild:leave');
      const { id: lot } = (await a.call('market:sell:buy:blank:1:9')).view!.market!.own[0];
      await expect(current().erase(a.id, true)).rejects.toThrow('Chợ còn giữ');
      await a.call('market:cancel:' + lot);
      // The last thing Bách ever does names them. That line is kept beside the fighter as well.
      await b.call('guild:invite:' + a.id);
      expect((await current().lookup(b.token)).receipt).toBe('Bách mời ' + name);
      await a.call('guild:apply:' + guild.id);
      expect(await current().erase(a.id, true)).toBeUndefined();
      expect((await current().lookup(a.token)).leaving).toBeNull();

      const at = (await current().erase(a.id))!;
      expect(Math.abs(at - Date.now() - eraseDays * day)).toBeLessThan(60000);
      expect((await current().lookup(a.token)).leaving).toBe(at);
      // Asking again does not start the wait again, and nobody can take them in meanwhile.
      expect(await current().erase(a.id)).toBe(at);
      await expect(b.call('guild:accept:' + a.id)).rejects.toThrow();
      await expect(a.call('market:style:0')).rejects.toThrow('đang chờ xóa');
      await current().keep(a.id);
      expect((await current().lookup(a.token)).leaving).toBeNull();
      await current().erase(a.id);
      await current().maintain();
      expect((await a.read()).name).toBe(name);

      const before = await audit(db);
      expect(before).toMatchObject({ unbalanced: false, difference: 0 });
      const coins = (await a.read()).journey!.wallet!.coins,
        { version } = await a.read();
      expect(coins).toBeGreaterThan(100);
      const others = async () => {
        const list = [await b.read(), await c.read()];
        return list.map((h) => [h.xp, h.version, h.journey!.wallet!.coins, h.journey!.bench]);
      };
      const kept = await others();
      await due(db, a.id);
      await reopen();
      await current().maintain();

      expect(await current().lookup(a.token)).toBeFalsy();
      const { rows: tables } = await db.query('SELECT tablename FROM pg_tables WHERE schemaname=current_schema()');
      expect(tables.length).toBeGreaterThan(9);
      for (const { tablename } of tables) {
        const { rows } = await db.query(`SELECT t::text AS row FROM ${tablename} t WHERE t::text LIKE '%${name}%'`);
        expect(rows, tablename).toEqual([]);
      }
      const { rows: left } = await db.query('SELECT hero,erase_at,recovery_key FROM world_character WHERE id=$1', [a.id]);
      expect(left[0]).toMatchObject({ hero: { name: gone, xp: 0, version }, erase_at: null, recovery_key: null });
      expect((await db.query('SELECT kind,device FROM world_access WHERE owner=$1', [a.id])).rows).toEqual([
        { kind: 'erased', device: null },
        { kind: 'forgotten', device: null },
      ]);
      const { rows: receipts } = await db.query('SELECT source,message,inventory FROM world_receipt WHERE character_id=$1', [a.id]);
      expect(receipts.length).toBeGreaterThan(0);
      for (const r of receipts) expect([r.source.slice(0, 5), r.message, r.inventory]).toEqual(['hall/', '', null]);

      // The others keep everything of theirs, and the coins that left are booked.
      expect(await others()).toEqual(kept);
      const bach = (await b.read()).journey!;
      expect(bach.wallet!.history[0].note).toContain(gone);
      expect([bach.school!.received!.peer, bach.record!.last[0].opponent]).toEqual([
        { id: a.id, name: gone },
        { id: a.id, name: gone },
      ]);
      expect((await c.read()).journey!.friends!.blocks).toEqual([{ id: a.id, name: gone }]);
      const after = await audit(db);
      expect(after).toMatchObject({ unbalanced: false, difference: 0, fees: before.fees + coins, issued: before.issued });
      const { guilds, cases } = (await db.query('SELECT state FROM world_hall')).rows[0].state as HallData;
      expect(cases).toEqual([]);
      expect(guilds[0].log.filter((l) => l.includes(gone)).length).toBeGreaterThan(0);
      expect(guilds[0].log.some((l) => l.includes('Bách lập bang'))).toBe(true);
      expect((await current().lookup(b.token)).receipt).toBe('Bách mời ' + gone);
      await b.call('market:style:0');

      // The account is free again and starts with somebody new.
      const again = await current().login({ who: a.who, current: '', expected: null, label: 'Web' }, 'Sương');
      expect(again).toMatchObject({ created: true });
      expect(again.id).not.toBe(a.id);
    }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('keeps a guest who came back through an earlier release, and lets a waiting one go', () =>
  isolated(async (current, _reopen, db) => {
    const token = await current().create('Thiều'),
      { id } = await current().lookup(token);
    await db.query(
      "UPDATE world_character SET session_until=now()+interval '1 day',recovery_key='k',recovery_until=now()+interval '1 day'",
    );
    await current().erase(id);
    // The only ways back are this session and the code, so both last as long as the wait.
    const { rows } = await db.query('SELECT session_until>=erase_at AS lasts,recovery_until>=erase_at AS code FROM world_character');
    expect(rows).toEqual([{ lasts: true, code: true }]);
    await db.query('UPDATE world_character SET recovery_key=NULL,recovery_until=NULL');
    await db.query("UPDATE world_access SET created=now()-interval '30 days'");
    await current().command(id, 'played', 'test', 0, () => 'Săn quái');
    await due(db, id);
    await soon(current()).maintain();
    expect(await current().lookup(token)).toMatchObject({ hero: { name: 'Thiều' }, leaving: null });
    // The last blows of the fight they left are no return.
    await current().erase(id);
    await current().command(id, 'last', 'test', 1, () => 'Hạ quái');
    await due(db, id);
    // Without a recovery code a guest cannot sign out, except from a fighter that is going anyway.
    expect(await current().session(token, true)).toMatchObject({ id });
    expect(await current().lookup(token)).toBeFalsy();
    // Years of play are cleared away bit by bit.
    await db.query(
      `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash)
       SELECT $1,'hunt/'||n,'hunt','Săn quái',1,0,0 FROM generate_series(1,6000) n`,
      [id],
    );
    await soon(current()).maintain();
    expect((await db.query("SELECT hero->>'name' AS name FROM world_character")).rows).toEqual([{ name: gone }]);
    const left = async () => (await db.query('SELECT count(*)::int AS n FROM world_receipt')).rows[0].n;
    expect(await left()).toBe(1002);
    // There is more, so the next look does not wait for a minute.
    await current().maintain();
    expect(await left()).toBe(0);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('leaves nothing of a guild member on the shelf and in the lists of the others', () =>
  isolated(async (current, _reopen, db) => {
    const name = 'Quỳnh Dao',
      [a, b] = await company(current, db, [name, 'Bách'], 0);
    const guild = (await b.call('guild:create:1:Miên Sơn')).view!.guild!;
    await a.call('guild:apply:' + guild.id);
    await b.call('guild:accept:' + a.id);
    await b.call('guild:role:' + a.id + ':1');
    await db.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds,0,stage}','2')");
    const { version } = await a.read();
    await current().command(a.id, 'more', 'seed', version, (h) => {
      h.ash = 500;
      h.journey!.heritage!.display = 0;
      return 'Chuẩn bị';
    });
    await a.call('guild:exhibit');
    await a.call('guild:lamps:0');
    await a.call('guild:take:0');
    await a.call('guild:hours:me:4');
    expect((await a.read()).ash).toBe(380);
    expect((await b.read()).journey!.friends!.guild!.shown).toMatchObject([{ id: a.id, name }]);
    // The result of a war where they came in as a substitute.
    const detail = { members: [], subs: [{ side: 1, id: a.id, name }], lost: [a.id] };
    await db.query('INSERT INTO world_match(id,detail) VALUES ($1,$2)', [randomUUID(), detail]);
    await current().command(b.id, 'war', 'seed', (await b.read()).version, (h) => {
      const others = [{ id: a.id, name }];
      h.journey!.record!.last = [{ id: 'm', opponent: { id: 'x', name: 'Bách' }, others, at: 1, summary: 'Hòa' }];
      return 'Trận cũ';
    });
    // Guilds are closed, so nobody could leave one.
    Reflect.set(current(), 'flags', ['realm']);
    await current().erase(a.id);
    await due(db, a.id);
    await soon(current()).maintain();
    expect(await current().lookup(a.token)).toBeFalsy();
    const { rows: tables } = await db.query('SELECT tablename FROM pg_tables WHERE schemaname=current_schema()');
    for (const { tablename } of tables) {
      const { rows } = await db.query(`SELECT t::text AS row FROM ${tablename} t WHERE t::text LIKE '%${name}%'`);
      expect(rows, tablename).toEqual([]);
    }
    const { state } = (await db.query('SELECT state FROM world_hall')).rows[0],
      hero = await b.read();
    expect(state.guilds[0]).toMatchObject({ lights: 1, takers: [], members: [{ id: b.id }] });
    expect(state.guilds[0].log[0].slice(13)).toBe(gone + ' treo đèn thứ 1 cho bang · −120 tro');
    expect(hero.journey!.friends!.guild!.shown).toEqual([]);
    expect(hero.journey!.record!.last[0].others).toEqual([{ id: a.id, name: gone }]);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('erases nobody who could not have come back', () =>
  isolated(async (current, reopen, db) => {
    const [a] = await company(current, db, ['Thiều'], 0);
    const state = async () => {
      const { rows } = await db.query(
        `SELECT hero->>'name' AS name, round(extract(epoch from erase_at-now())/86400)::int AS days,
         (SELECT expires>=erase_at FROM world_device WHERE owner=c.id) AS device FROM world_character c`,
      );
      return rows[0];
    };
    await db.query("UPDATE world_device SET expires=now()+interval '1 day'");
    await current().erase(a.id);
    expect(await state()).toEqual({ name: 'Thiều', days: 30, device: true });
    // Without sign-in a linked fighter cannot be kept.
    await due(db, a.id);
    current().signIn = false;
    await soon(current()).maintain();
    expect(await state()).toMatchObject({ name: 'Thiều', days: 7 });
    // Nor while the world was away, or an earlier release ran that does not know of this.
    await db.query("UPDATE world_character SET erase_at=now()-interval '2 days'");
    await reopen();
    await current().maintain();
    expect(await state()).toMatchObject({ name: 'Thiều', days: 7 });
    await due(db, a.id);
    await soon(current()).maintain();
    expect((await state()).name).toBe(gone);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('goes on when one of them cannot be erased', () =>
  isolated(async (current, _reopen, db) => {
    const ids = [];
    for (const name of ['Hỏng', 'Lành']) {
      const { id } = await current().lookup(await current().create(name, name));
      await current().erase(id);
      await due(db, id);
      ids.push(id);
    }
    // Coins that no book knows of.
    await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{journey,wallet,coins}','5') WHERE id=$1", [ids[0]]);
    await db.query("UPDATE world_character SET erase_at=now()-interval '1 hour' WHERE id=$1", [ids[0]]);
    const told = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await soon(current()).maintain();
      expect(told.mock.calls[0].slice(0, 2)).toEqual(['World erasure failed', ids[0]]);
      await soon(current()).maintain();
      const { rows } = await db.query("SELECT hero->>'name' AS name FROM world_character ORDER BY 1");
      expect(rows.map((r) => r.name).sort()).toEqual(['Hỏng', gone].sort());
      expect(told).toHaveBeenCalledTimes(1);
    } finally {
      told.mockRestore();
    }
  }),
);
