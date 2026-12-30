import { randomUUID } from 'node:crypto';
import { createElement as h } from 'react';
import type { Client } from 'pg';
import { afterEach, expect, it, vi } from 'vitest';
import type { Boards } from '../../server/world/boards';
import type { WorldStore } from '../../server/world/store';
import { flags } from '../../src/flags';
import { WorldBoards } from '../../src/ui/WorldBoards';
import type { AdventureProps } from '../../src/ui/WorldAdventure';
import { lookOf, nameOf, shown, type BoardView, type Look, type RealmLine, type TimeLine } from '../../src/world/boards';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock, type Feature } from '../../src/world/journey';
import { doors } from '../../src/world/progression';
import { HZ } from '../../src/world/protocol';
import { expeditions, type Dungeon, type Passage } from '../../src/world/runs';
import { town } from './browsers';
import { isolated } from './isolated';
import { stage } from './stage';

afterEach(() => vi.unstubAllGlobals());

it('asks for a board by a name, and for nothing else', () => {
  const looks: Look[] = ['realm', { kind: 'kiln', hard: false, people: 1 }, { kind: 'fox', hard: true, people: 4 }];
  expect(looks.map(nameOf)).toEqual(['realm', 'kiln-story-1', 'fox-hard-4']);
  for (const look of looks) expect(lookOf(nameOf(look))).toEqual(look);
  for (const name of ['', 'realms', 'kiln', 'kiln-story-0', 'kiln-story-5', 'kiln-easy-1', 'toString-hard-1', 'kiln-hard-1 ']) expect(lookOf(name), name).toBeUndefined();
});

const db = it.skipIf(!process.env.WORLD_TEST_DB);
type Current = () => WorldStore;
type Someone = { id: string; token: string };
const come = async (store: WorldStore, name: string): Promise<Someone> => {
  const token = await store.create(name);
  return { token, id: (await store.lookup(token))!.id };
};
/** Changes a fighter as an order of his own does. */
const change = async (store: WorldStore, { id, token }: Someone, fn: (h: Hero) => void) =>
  store.command(id, randomUUID(), 'seed', (await store.lookup(token))!.hero.version, (h) => {
    fn(h);
    return 'Chuẩn bị';
  });
const earn = (store: WorldStore, who: Someone, xp: number) => change(store, who, (h) => void (h.xp += xp));
const minute = async (store: WorldStore) => {
  Reflect.set(store, 'cleared', 0);
  await store.maintain();
};
const read = async (store: WorldStore, { token }: Someone, of: Look = 'realm') => store.board((await store.lookup(token))!, of);
const realm = async (store: WorldStore, who: Someone) => (await read(store, who)) as Extract<BoardView, { of: 'realm' }>;
const told = ({ rows }: BoardView) => (rows as RealmLine[]).map((l) => [l.place, l.name, l.xp]);

db('ranks everybody by tu vi, and those who are even by who had it first', () =>
  isolated(async (current, reopen, pg) => {
    const [an, binh, chi, dao] = [await come(current(), 'An'), await come(current(), 'Bình'), await come(current(), 'Chi'), await come(current(), 'Đào')];
    await earn(current(), binh, 300);
    await earn(current(), an, 100);
    await new Promise((r) => setTimeout(r, 5));
    await earn(current(), chi, 60);
    await earn(current(), chi, 240);
    // Nothing is on the board before the minute is over, and somebody without tu vi never is.
    expect(told(await realm(current(), an))).toEqual([]);
    await minute(current());
    const now = await realm(current(), dao);
    expect(told(now)).toEqual([[1, 'Bình', 300], [2, 'Chi', 300], [3, 'An', 100]]);
    expect([now.total, now.own]).toEqual([3, undefined]);
    expect((await realm(current(), an)).rows.map((l) => !!l.you)).toEqual([false, false, true]);

    // What a transaction took back never was.
    (Reflect.get(current(), 'ladders') as { rose(id: string, xp: number): void }).rose(dao.id, 9999);
    await minute(current());
    expect((await realm(current(), dao)).total).toBe(3);

    // Whoever goes further is the last one at the new height.
    await earn(current(), an, 200);
    await minute(current());
    expect(told(await realm(current(), dao))).toEqual([[1, 'Bình', 300], [2, 'Chi', 300], [3, 'An', 300]]);
    // The world stops within the minute, and before it an older release knew nothing of a board.
    await earn(current(), dao, 700);
    await pg.query('DELETE FROM world_board_realm WHERE owner=$1', [chi.id]);
    await reopen();
    await minute(current());
    // The moment comes from the ledger and is not the one of the look.
    expect(told(await realm(current(), dao))).toEqual([[1, 'Đào', 700], [2, 'Bình', 300], [3, 'Chi', 300], [4, 'An', 300]]);
    // Two who had it in the same moment share a place, and the next one comes after both.
    await pg.query("UPDATE world_board_realm SET reached='2026-01-01' WHERE owner=ANY($1)", [[binh.id, chi.id]]);
    expect((await realm(current(), dao)).rows.map((l) => l.place)).toEqual([1, 2, 2, 4]);
  }),
);

db('looks through everybody in portions after a start, and keeps what is written when a later one fails', () =>
  isolated(async (current, reopen, pg) => {
    await pg.query(
      `INSERT INTO world_character(id,session_key,hero,place)
       SELECT gen_random_uuid(),'x'||n,jsonb_build_object('name','Người '||n,'xp',n,'ash',0),'{}' FROM generate_series(1,1201) n`,
    );
    await reopen();
    const store = current(),
      own = Reflect.get(store, 'db') as Client,
      save = (Reflect.get(store, 'run') as (job: () => Promise<unknown>) => Promise<unknown>).bind(store);
    /** How many stand on the board after each order. In between everybody else has a turn. */
    const tend = async (fails = 0) => {
      const after: number[] = [];
      let orders = 0;
      await (Reflect.get(store, 'ladders') as Boards)
        .tend(async (job) => {
          if (++orders === fails) throw Error('timeout');
          await save(() => job(own));
          after.push((await pg.query('SELECT count(*)::int AS n FROM world_board_realm')).rows[0].n);
        })
        .catch((e) => expect(e.message).toBe('timeout'));
      return after;
    };
    expect(await tend(3)).toEqual([0, 500]);
    expect(await tend()).toEqual([500, 1000, 1201]);
    expect(await tend()).toEqual([1201]);
  }),
);

db('shows whoever stands far down their own place, and nobody who is blocked', () =>
  isolated(async (current, reopen, pg) => {
    const me = await come(current(), 'An'),
      foe = await come(current(), 'Khánh');
    await earn(current(), me, 5);
    await earn(current(), foe, 90000);
    await pg.query(
      `INSERT INTO world_character(id,session_key,hero,place)
       SELECT gen_random_uuid(),'x'||n,jsonb_build_object('name','Người '||n,'xp',1000+n,'ash',0),'{}' FROM generate_series(1,${shown + 9}) n`,
    );
    await reopen();
    await minute(current());
    const first = await realm(current(), me);
    expect(first.rows).toHaveLength(shown);
    expect(told(first)[0]).toEqual([1, 'Khánh', 90000]);
    expect([first.total, first.own]).toEqual([shown + 11, { place: shown + 11, name: 'An', xp: 5, passed: 0, you: true }]);
    // One of them is enough. The places stay what they are.
    await change(current(), foe, (h) => void h.journey!.friends!.blocks.push({ id: me.id, name: 'An' }));
    expect(told(await realm(current(), me))[0]).toEqual([2, 'Người ' + (shown + 9), 1000 + shown + 9]);
    const theirs = await realm(current(), foe);
    expect(theirs.rows[0]).toMatchObject({ place: 1, you: true });
    expect(JSON.stringify(theirs)).not.toContain('"An"');
  }),
);

/** One fight of a dungeon that is won, as its room reports it. */
const won = (kind: Dungeon, step: number, id: string, members: string[], seconds: number, { hard = false, earned = members, guests = [] as string[] } = {}): Passage => ({
  ticket: { id, v: 1, kind, hard, step, seed: 1, expires: Date.now() + 3600000, members },
  won: true,
  earned,
  guests,
  proof: Object.fromEntries(earned.map((one) => [one, { ticks: seconds * HZ, hits: 0, solved: true, defended: true }])),
});
const settle = (store: WorldStore, ...all: Passage[]) => all.reduce((before, passage) => before.then(() => store.settle({ grants: {}, passage }, 1)), Promise.resolve([] as unknown[]));
/** A whole dungeon, with a time for each fight. */
const through = (store: WorldStore, kind: Dungeon, members: string[], seconds: number[], more = {}) => {
  const id = randomUUID();
  return settle(store, ...seconds.map((s, step) => won(kind, step, id, members, s, more)));
};
const times = async (store: WorldStore, who: Someone, kind: Dungeon, people: number, hard = false) => (await read(store, who, { kind, hard, people })) as { rows: TimeLine[]; own?: TimeLine };
const table = ({ rows }: { rows: TimeLine[] }) => rows.map((l) => [l.place, [...l.names].sort().join(' '), l.ticks / HZ]);
const party = async (current: Current, names: string[]) => {
  const all: Someone[] = [];
  for (const name of names) all.push(await come(current(), name));
  // They may come through every door.
  for (const one of all) await change(current(), one, (h) => void h.quests.push('warden', ...Object.keys(expeditions)));
  return all;
};

db('counts the fights of one party on one ticket, and keeps their best', () =>
  isolated(async (current, _reopen, pg) => {
    const [an, binh, chi] = await party(current, ['An', 'Bình', 'Chi']),
      [a, b, c] = [an.id, binh.id, chi.id];
    const all = async (kind: Dungeon, people: number, hard = false) => table(await times(current(), an, kind, people, hard));
    await through(current(), 'kiln', [a], [100, 150]);
    await through(current(), 'kiln', [b], [90, 130]);
    expect(await all('kiln', 1)).toEqual([[1, 'Bình', 220], [2, 'An', 250]]);
    // Slower changes nothing, faster takes its place, and each party has one line.
    await through(current(), 'kiln', [a], [200, 200]);
    await through(current(), 'kiln', [b], [80, 120]);
    await through(current(), 'kiln', [a], [90, 109]);
    expect(await all('kiln', 1)).toEqual([[1, 'An', 199], [2, 'Bình', 200]]);
    // Two and one, story and hard, one dungeon and another are races of their own.
    await through(current(), 'kiln', [b, a], [60, 60]);
    await through(current(), 'kiln', [a, b], [50, 60]);
    await through(current(), 'dragon', [a], [77], { hard: true });
    expect(await all('kiln', 2)).toEqual([[1, 'An Bình', 110]]);
    expect([await all('dragon', 1), await all('dragon', 1, true)]).toEqual([[], [[1, 'An', 77]]]);

    // Told twice, it is one clear. The second time comes from a room that did not hear that it was saved.
    const twice = randomUUID(),
      fights = [won('kiln', 0, twice, [c], 70), won('kiln', 1, twice, [c], 70)];
    await settle(current(), fights[0], fights[0], fights[1], fights[1]);
    expect((await all('kiln', 1))[0]).toEqual([1, 'Chi', 140]);
    // Even, whoever was first stays before the other.
    await through(current(), 'kiln', [a], [70, 70]);
    expect((await all('kiln', 1)).slice(0, 2)).toEqual([[1, 'Chi', 140], [2, 'An', 140]]);
    // Whoever did nothing in one of the fights has no name in it.
    const idle = randomUUID();
    await settle(current(), won('kiln', 0, idle, [a, b, c], 40, { earned: [a, b] }), won('kiln', 1, idle, [a, b, c], 40));
    expect((await times(current(), chi, 'kiln', 3)).rows).toMatchObject([{ place: 1, names: ['An', 'Bình'], people: 3, ticks: 80 * HZ }]);
    expect((await pg.query('SELECT 1 FROM world_board_stage')).rowCount).toBe(0);
  }),
);

db('gives no time to a dungeon that was not walked by the same people, or not from its beginning', () =>
  isolated(async (current, reopen, pg) => {
    const [an, binh] = await party(current, ['An', 'Bình']),
      [a, b] = [an.id, binh.id];
    // The first fight was won before there was a board.
    await reopen('realm,runs,lords');
    const old = randomUUID();
    await settle(current(), won('kiln', 0, old, [a], 10));
    await through(current(), 'dragon', [a], [5]);
    for (const t of ['world_board_stage', 'world_board_time', 'world_board_realm']) expect((await pg.query('SELECT 1 FROM ' + t)).rowCount, t).toBe(0);
    await reopen('all');
    await settle(current(), won('kiln', 1, old, [a], 10));
    // Somebody left, somebody came, or a new ticket was drawn between the fights.
    const left = randomUUID(),
      came = randomUUID();
    await settle(current(), won('kiln', 0, left, [a, b], 10), won('kiln', 1, left, [a], 10));
    await settle(current(), won('kiln', 0, came, [a], 10), won('kiln', 1, came, [a, b], 10, { guests: [b] }));
    await settle(current(), won('palace', 0, randomUUID(), [a], 10), won('palace', 1, randomUUID(), [a], 10), won('palace', 2, randomUUID(), [a], 10));
    // What a room of another release says without a proof.
    await settle(current(), { ...won('dragon', 0, randomUUID(), [a], 10), proof: undefined });
    expect((await pg.query('SELECT 1 FROM world_board_time')).rowCount).toBe(0);
    // What was left open is thrown away once no ticket can lead on from it.
    await pg.query("UPDATE world_board_stage SET at=now()-interval '30 days'");
    await minute(current());
    expect((await pg.query('SELECT 1 FROM world_board_stage')).rowCount).toBe(0);
  }),
);

db('leaves the time of a party to the others, without the name of whoever is gone or blocked', () =>
  isolated(async (current, reopen, pg) => {
    const [an, binh, chi, dao] = await party(current, ['An', 'Bình', 'Chi', 'Đào']);
    for (const who of [an, binh]) await earn(current(), who, 50);
    await through(current(), 'fox', [an.id, binh.id, chi.id], [100]);
    await through(current(), 'fox', [an.id, binh.id, dao.id], [110]);
    await through(current(), 'fox', [an.id], [300]);
    await settle(current(), won('kiln', 0, randomUUID(), [an.id], 10));
    await minute(current());
    expect(table(await times(current(), dao, 'fox', 3))).toEqual([[1, 'An Bình Chi', 100], [2, 'An Bình Đào', 110]]);
    await change(current(), chi, (h) => void h.journey!.friends!.blocks.push({ id: dao.id, name: 'Đào' }));
    expect(table(await times(current(), dao, 'fox', 3))).toEqual([[1, 'An Bình', 100], [2, 'An Bình Đào', 110]]);
    // Also with the boards switched off.
    await reopen('realm,runs,lords');
    await pg.query('UPDATE world_character SET erase_at=now() WHERE id=$1', [an.id]);
    await minute(current());
    expect(await current().lookup(an.token)).toBeFalsy();
    for (const t of ['world_board_stage', 'world_board_time', 'world_board_realm']) expect(JSON.stringify((await pg.query('SELECT * FROM ' + t)).rows), t).not.toContain(an.id);
    await reopen('all');
    await minute(current());
    expect((await realm(current(), binh)).rows.map((l) => l.name)).toEqual(['Bình', 'Chi', 'Đào']);
    expect(table(await times(current(), binh, 'fox', 3))).toEqual([[1, 'Bình Chi', 100], [2, 'Bình Đào', 110]]);
    expect((await times(current(), binh, 'fox', 1)).rows).toEqual([]);
    // An older release does not know the boards, and leaves the notes behind that this one does. Whoever it has erased is
    // gone from them with the next start.
    await earn(current(), chi, 70);
    await settle(current(), won('kiln', 0, randomUUID(), [chi.id], 10));
    await minute(current());
    await pg.query(`UPDATE world_character SET hero=hero||'{"xp":0}' WHERE id=$1`, [chi.id]);
    await pg.query("INSERT INTO world_access(owner,kind) VALUES ($1,'erased'),($1,'forgotten')", [chi.id]);
    await reopen('all');
    await minute(current());
    for (const t of ['world_board_stage', 'world_board_time', 'world_board_realm']) expect(JSON.stringify((await pg.query('SELECT * FROM ' + t)).rows), t).not.toContain(chi.id);
    expect((await realm(current(), binh)).rows.map((l) => l.name)).toEqual(['Bình', 'Đào']);
    expect(table(await times(current(), binh, 'fox', 3))).toEqual([[1, 'Bình', 100], [2, 'Bình Đào', 110]]);
  }),
);

db('answers over HTTP whoever has a fighter here, and nobody while it is off', () =>
  isolated(async (current, reopen) => {
    const an = await come(current(), 'An');
    await earn(current(), an, 40);
    await minute(current());
    const visit = async () => {
      const t = await town(current()),
        guest = t.browser(),
        stranger = t.browser();
      guest.jar.set('hk_world', an.token);
      const ask = (of: string, by = guest) => by.read('/world/boards' + of);
      const seen = [await ask('?of=realm'), await ask('?of=kiln-hard-2'), await ask('?of=nothing'), await ask(''), await ask('?of=realm', stranger)];
      await t.close();
      return seen;
    };
    const [board, race, ...rest] = await visit();
    expect(board).toEqual({ status: 200, of: 'realm', total: 1, rows: [{ place: 1, name: 'An', xp: 40, passed: 0, you: true }] });
    expect(race).toEqual({ status: 200, of: { kind: 'kiln', hard: true, people: 2 }, rows: [] });
    expect(rest.map((r) => r.status)).toEqual([404, 404, 401]);
    await reopen('realm');
    expect((await visit()).map((r) => r.status)).toEqual([404, 404, 404, 404, 404]);
  }),
);

const reader = (on: Feature[]) => {
  const hero = freshHero('An');
  unlock(hero, on, 0);
  hero.quests.push('kiln');
  if (hero.journey!.runs) hero.journey!.runs.clears.kiln = 2;
  return hero;
};
/** The page, with a server that has these boards. */
async function open(boards: Record<string, BoardView>, on: Feature[] = [...features]) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const name = url.split('of=')[1];
    asked.push(name);
    return boards[name] ? { ok: true, json: async () => boards[name] } : { ok: false, status: 503 };
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const props = { hero: reader(on), frame: {} } as unknown as AdventureProps;
  const page = await stage(() => h(WorldBoards, props));
  return { page, asked, rows: () => page.each('TR').map((tr) => tr.childNodes.map((cell) => cell.textContent)) };
}
it('draws the realm of each one, the own line below, and who else was in a party', async () => {
  const { page, asked, rows } = await open({
    realm: {
      of: 'realm',
      total: 4010,
      rows: [
        { place: 1, name: 'Bình', xp: doors[0].xp + 40, passed: 1 },
        { place: 2, name: 'Chi', xp: doors[0].xp + 30, passed: 0 },
      ],
      own: { place: 312, name: 'An', xp: 40, passed: 0, you: true },
    },
    'kiln-story-1': { of: { kind: 'kiln', hard: false, people: 1 }, rows: [] },
    'kiln-story-3': { of: { kind: 'kiln', hard: false, people: 3 }, rows: [{ place: 1, names: ['Bình', 'Chi'], people: 3, ticks: 80.5 * HZ }] },
  });
  // The door that Chi has not been through holds the realm back, however much waits behind it.
  expect(rows().slice(1).map((r) => r.slice(0, 3))).toEqual([['1', 'Bình', 'Tụ Nguyên'], ['2', 'Chi', 'Khai Khiếu'], ['312', 'Anbạn', 'Cảm Khí']]);
  expect(page.text()).toContain('4.010 người chơi');
  await page.press('Phụ bản');
  expect(page.text()).toContain('Chưa có thành tích nào.');
  await page.press('3');
  expect(rows()[1]).toEqual(['1', 'Bình, Chi và 1 người khác', '1:20.5']);
  // Out of reach it says so, and a press asks again.
  await page.press('Hiểm');
  expect(page.text()).toContain('Chưa nối được bảng xếp hạng.');
  await page.press('Thử lại');
  expect(asked).toEqual(['realm', 'kiln-story-1', 'kiln-story-3', 'kiln-hard-3', 'kiln-hard-3']);
  // With the hub the Tower has a tab of its own beside them, and without it there is no word of it.
  expect(!!page.button('Tháp Vô Hạn')).toBe(flags.hub);
  await page.leave();
});
it('has no board of the dungeons while they are closed', async () => {
  const { page, asked } = await open({ realm: { of: 'realm', total: 0, rows: [] } }, ['realm', 'classes', 'boards']);
  expect(page.text()).toContain('Chưa ai có tu vi.');
  expect(page.button('Phụ bản')).toBeUndefined();
  expect(asked).toEqual(['realm']);
  await page.leave();
});
it('leads to no board of the open world that the server does not keep yet', async () => {
  Object.assign(flags, { hub: true });
  try {
    const { page, asked } = await open({}, ['realm', 'classes']);
    // Only the Tower keeps its own, and with one board there is nothing to choose from.
    for (const name of ['Tháp Vô Hạn', 'Võ cảnh', 'Phụ bản', 'Võ Đài']) expect(page.button(name), name).toBeUndefined();
    expect(page.each('BUTTON')).not.toHaveLength(0);
    expect(asked.filter((name) => name === 'realm')).toEqual([]);
    await page.leave();
  } finally {
    Object.assign(flags, { hub: false });
  }
});
