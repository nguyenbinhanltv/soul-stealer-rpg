/** An account alone is enough for the arena: who gets in like that, why they get nowhere else, and that a match with equal
 * numbers is fought by two who have just set out. */
import { describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { operate } from '../../server/world/handover';
import { strength } from '../../src/world/build';
import { features, type Feature } from '../../src/world/journey';
import { HZ, VERSION } from '../../src/world/protocol';
import { agreed, arenaTest, falls, fighter, warmed } from './gateway';
import { lodge, rows, travelled, type Town } from './household';
import type { Browser } from './browsers';

const url = process.env.WORLD_TEST_DB;
const only = 'Nhân vật này mới vào được Võ Đài. Nhập mã mời ở sảnh để sang Thế Giới Mở.';
/** As it is before the switch, or after it was closed again. */
const before = features.filter((f) => f !== 'arena_even');

describe.each<[string, readonly Feature[]]>([
  ['while the switch is open', features],
  ['after it was closed again', before],
])('somebody who came for the arena alone, %s', (_, flags) => {
  const guest = { arenaOnly: true, hero: fighter('guest', flags) };
  it('is let into no region, by no way', () =>
    arenaTest({}, async (w) => {
      // The page of the open world, or a connection made by hand.
      const plain = w.join('guest', guest);
      expect([plain.in, plain.notes]).toEqual([false, [only]]);
      expect(plain.ws.close).toHaveBeenCalledWith(4002);
      const a = w.join('guest', { ...guest, arena: true });
      await w.step(4);
      expect(a.frame).toMatchObject({ arena: true });
      expect(a.replies.find((r) => r.op === 'welcome')).toMatchObject({ arenaOnly: true });
      for (const way of ['arena:leave', 'travel', 'tower:enter']) {
        await a.act(way);
        await w.step(4);
        expect(a.frame!.arena, way).toBe(true);
      }
      expect(a.notes).toContain(only);
      expect([w.parts.shore!.zone.people.size, w.parts.lake!.zone.people.size]).toEqual([0, 0]);
    }));
  it('goes on with the same fighter once they have shown an invitation', () =>
    arenaTest({}, async (w) => {
      const a = w.join('guest', { ...guest, arena: true });
      await w.step(4);
      w.game.invited('guest');
      await a.act('arena:leave');
      await w.step(4);
      expect(a.frame!.arena).toBeUndefined();
      expect(a.frame!.area).toBe('shore');
    }));
  it('fights while the dock is full', () =>
    arenaTest({ limit: 2 }, async (w) => {
      for (const id of ['x', 'y']) expect(w.join(id).in).toBe(true);
      expect(w.join('z').notes).toEqual(['Vùng đã đầy. Thử lại sau.']);
      for (const id of ['a', 'b']) expect(w.join(id, { ...guest, hero: fighter(id, flags), arena: true }).in).toBe(true);
      await agreed(w, ':even', ['c', 'd']);
      await w.step(4);
      expect(w.parts.arena!.match('c')).toBeDefined();
    }));
});

describe('a match with equal numbers', () => {
  const grown = (id: string, flags: readonly Feature[] = features) => {
    const h = fighter(id, flags);
    Object.assign(h, { xp: 50000, owned: ['link', 'sun', 'coal', 'anchor', 'form', 'ink'] });
    h.presets[1].weapon = 'sun';
    h.body = 'female';
    return h;
  };
  it('is fought by two who have just set out', () =>
    arenaTest({}, async (w) => {
      w.heroes.set('a', grown('a'));
      const [a, b] = await agreed(w, ':even');
      await w.step(4);
      const [mine, theirs] = a.view!.match!.sides;
      expect(mine).toMatchObject({ id: 'a', name: 'a', might: theirs.might });
      // What they wear stays at home. All four skills are there all the same.
      expect([mine.arts, theirs.arts]).toEqual([true, true]);
      expect(mine.numbers.health).toBe(theirs.numbers.health);
      await warmed(w, a, b);
      await falls(w, 'b');
      // There is one set, so there is nothing to change into.
      await a.act('vs:set:1');
      expect(a.notes.at(-1)).toBe('Chưa mở bộ kiếm này');
      await falls(w, 'b');
      await w.step(3 * HZ);
      // What it brings goes to the fighter that is their own.
      expect(w.heroes.get('a')).toMatchObject({ xp: expect.toSatisfy((xp: number) => xp >= 50000), owned: expect.arrayContaining(['sun']) });
      expect(w.matches).toHaveLength(1);
      expect(w.matches[0]).toMatchObject({ even: true, winner: 0 });
    }));
  it('is fought like that against a machine, too', () =>
    arenaTest({}, async (w) => {
      const a = w.join('a', { hero: grown('a'), arena: true });
      await w.step(4);
      await a.act('vs:machine:slash:even');
      await w.step(4);
      const [mine, machine] = a.view!.match!.sides;
      expect(mine.might).toBe(machine.might);
      expect(mine.might).toBeLessThan(strength(grown('a')).total);
    }));
  it('stays as it was without the switch, and so does a match with what is their own', () =>
    arenaTest({}, async (w) => {
      for (const id of ['a', 'b']) w.heroes.set(id, grown(id, before));
      for (const id of ['c', 'd']) w.heroes.set(id, grown(id));
      const [a] = await agreed(w, ':even'),
        [c] = await agreed(w, '', ['c', 'd']);
      await w.step(4);
      const { total } = strength(grown('a'));
      for (const { view } of [a, c]) expect(view!.match!.sides[0].might).toBe(total);
    }));
});

/** Signs in and has an account with nothing on it. */
async function arrive(t: Town, sub: string) {
  const b = t.browser();
  expect(await b.signIn(sub)).toMatchObject({ status: 200 });
  expect(await b.read()).toMatchObject({ name: null, account: {} });
  return b;
}
const make = (b: Browser, name: string, more: object = {}) => b.post({ name, calling: 'fist', arena: true, ...more });
/** What a connection made by hand is told. */
const knock = (t: Town, b: Browser, query = '') =>
  new Promise<unknown>((done) => {
    const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + VERSION + query, { origin: t.origin, headers: { cookie: b.cookie } });
    ws.on('message', (m, binary) => {
      if (!binary) done(JSON.parse(String(m)));
      ws.terminate();
    });
    ws.on('error', () => done('refused'));
  });

describe.skipIf(!url)('at the gateway', () => {
  it('makes a fighter for the arena with an account and without an invitation', () =>
    lodge(async (t, pg) => {
      // Whoever has no account is told to get one, whatever they say they came for.
      const stranger = t.browser();
      expect(await stranger.read()).toMatchObject({ even: true, arena: true, invite: true });
      expect(await make(stranger, 'Lạ')).toMatchObject({ status: 401 });
      const b = await arrive(t, 'river');
      expect(await make(b, 'Miên', { arena: undefined })).toMatchObject({ status: 403, said: [{ code: 'gate.wrongInvite' }] });
      expect(await make(b, '!')).toMatchObject({ status: 400 });
      expect(await make(b, 'Miên')).toMatchObject({ status: 200, name: 'Miên' });
      expect(await b.read()).toMatchObject({ name: 'Miên', calling: 'fist', linked: true, arenaOnly: true, even: true });
      expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_arena_guest')).toEqual([{ n: 1 }]);
      expect((await b.read('/world/tasks')).modes ?? []).not.toContain('world');
      // By the connection that a page would make, and by one that says it goes to the arena where there is none.
      for (const query of ['', '&arena=1']) expect(await knock(t, b, query)).toMatchObject({ op: 'blocked', message: only });
    }));
  it('shows them where they stand with equal numbers, apart from the other ladder', () =>
    lodge(async (t, _, store, reopen) => {
      const b = await arrive(t, 'river'),
        board = (of = '') => b.read('/world/ranks?board=all&page=mine' + of);
      expect((await b.read()).fair).toBeUndefined();
      await make(b, 'Miên');
      expect(await b.read()).toMatchObject({ ranked: { rating: 1000, played: 0 }, fair: { rating: 1000, played: 0 } });
      expect(await board('&of=even')).toMatchObject({ status: 200, board: 'all', total: 0 });
      expect((await board('&of=own')).status).toBe(404);
      // Each of the two has a switch of its own, and the one of equal numbers needs that of the arena with an account alone.
      const open = async (flags: string) => {
        await reopen('realm,classes,arena,account,' + flags);
        const { id } = (await store().lookup(b.token))!;
        return [store().ranked(id), store().ranked(id, 'even'), Object.keys(await store().standings(id))];
      };
      expect(await open('arena_even,ranked_even')).toEqual([false, true, ['even']]);
      expect(await open('ranked')).toEqual([true, false, ['own']]);
      expect(await open('ranked_even')).toEqual([false, false, []]);
      expect(store().flags).not.toContain('ranked_even');
    }));
  it('tells everybody how many look for a match', () =>
    lodge(async (t) => {
      expect(await t.browser().read('/world/waiting')).toMatchObject({ status: 200, own: 0, even: 0 });
      expect((await fetch(t.api + '/world/waiting', { method: 'POST', headers: { origin: t.origin } })).status).toBe(405);
    }));
  it('opens the rest with an invitation, for the same fighter', () =>
    lodge(async (t, pg) => {
      const b = await arrive(t, 'river');
      await make(b, 'Miên');
      const [{ fighter: id }] = await rows(pg, 'SELECT fighter FROM world_arena_guest');
      expect(await t.browser().post({ action: 'invite', invite: 'lantern' })).toMatchObject({ status: 401 });
      for (const invite of ['candle', undefined, ['lantern']])
        expect(await b.post({ action: 'invite', invite })).toMatchObject({ status: 403, said: [{ code: 'gate.wrongInvite' }] });
      expect((await b.read()).arenaOnly).toBe(true);
      expect(await b.post({ action: 'invite', invite: 'lantern' })).toMatchObject({ status: 200, ok: true });
      expect((await b.read()).arenaOnly).toBeUndefined();
      expect(await knock(t, b)).toMatchObject({ op: 'welcome', me: id, hero: { name: 'Miên' } });
      // Once more changes nothing, and neither does it for somebody who came with one.
      expect(await b.post({ action: 'invite' })).toMatchObject({ status: 200 });
    }));
  it('keeps them out of the world after the switch was closed, and lets nobody new in', () =>
    lodge(async (t, pg, store, reopen) => {
      const b = await arrive(t, 'river');
      await make(b, 'Miên');
      await reopen(before.join(',') + ',account');
      expect(store().evens).toBe(false);
      expect(await store().lookup(b.token)).toMatchObject({ arenaOnly: true });
      expect(store().even()).toBe(false);
      expect(await rows(pg, 'SELECT count(*)::int AS n FROM world_arena_guest')).toEqual([{ n: 1 }]);
    }));
  it('says so while the switch is closed', () =>
    lodge(
      async (t) => {
        const b = await arrive(t, 'river');
        expect((await b.read()).even).toBeUndefined();
        expect((await b.read('/world/waiting')).status).toBe(404);
        expect(await make(b, 'Miên')).toMatchObject({ status: 409, said: [{ code: 'gate.arenaInvites' }] });
        expect(await make(b, 'Miên', { arena: undefined, invite: 'lantern' })).toMatchObject({ status: 200 });
        expect((await b.read()).arenaOnly).toBeUndefined();
      },
      { features: before.join(',') + ',account' },
    ));
  it('lets twenty in from one address within an hour', () =>
    lodge(async (t) => {
      const b = await arrive(t, 'river');
      // A fighter that was not made counts, too. Otherwise somebody could try names all day.
      for (let i = 0; i < 20; i++) expect((await make(b, 'Miên', { calling: 'archer' })).status).toBe(400);
      const more = await arrive(t, 'brook');
      for (let i = 0; i < 20; i++) expect((await make(more, 'Lan ' + i)).status).toBe(i ? 409 : 200);
      expect(await make(b, 'Miên')).toMatchObject({ status: 200 });
    }));
  it('lets the operator give somebody another name', () =>
    lodge(async (t, pg, store) => {
      const b = await arrive(t, 'river'),
        other = await arrive(t, 'brook');
      await make(b, 'Xấu');
      await make(other, 'Xấu');
      const [{ path }] = await rows(pg, 'SELECT current_schema() AS path'),
        dsn = url + (url!.includes('?') ? '&' : '?') + 'options=' + encodeURIComponent('-c search_path=' + path),
        order = (...args: string[]) => operate(['--rename', ...args], dsn);
      const listed = (await order('xấu'))!;
      expect(listed).toHaveLength(2);
      expect(listed[0]).toMatch(/^[0-9a-f]{8}  Xấu, 0 cultivation, since \d{4}-\d\d-\d\d, only in the arena$/);
      await expect(order('Xấu', 'Đẹp')).rejects.toThrow('more than one fighter');
      await expect(order(listed[0].slice(0, 8), '<b>')).rejects.toThrow('2 to 18');
      await expect(order('Nobody')).rejects.toThrow('no fighter');
      expect(await order(listed[0].slice(0, 8), 'Đẹp')).toEqual(['Xấu is now Đẹp']);
      expect([(await b.read()).name, (await other.read()).name].sort()).toEqual(['Xấu', 'Đẹp'].sort());
      // It stays when the world goes on with the same fighter, and an order that was on its way still counts.
      const [{ id }] = await rows(pg, "SELECT id FROM world_character WHERE hero->>'name'='Đẹp'");
      await travelled(store(), id);
      expect(await rows(pg, `SELECT hero->>'name' AS name FROM world_character WHERE id='${id}'`)).toEqual([{ name: 'Đẹp' }]);
    }));
});
