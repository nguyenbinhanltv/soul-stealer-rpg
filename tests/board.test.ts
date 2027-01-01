/** The board server: who stands where, what it believes, and what it turns down. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { deflateRawSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../server/api.ts';
import { Judge } from '../server/judge.ts';
import { isLevel, isPossible, Turnstile } from '../server/limits.ts';
import { CALLINGS, DAILY, isDailyRun, PLAYER_HEADER, seedOf, tidyCode, tidyName, type Board, type Calling, type ExportLine, type Fate, type Pass, type RunDetails, type RunResult, type Standing, type Ticket } from '../server/protocol.ts';
import { Shelf } from '../server/shelf.ts';
import { dealt, disguise, Store, weekOf } from '../server/store.ts';
import { SAME, TODAY } from '../src/storage/compat';

const WEDNESDAY = Date.UTC(2026, 11, 23, 12);
const HOUR = 3600_000;
const DAY = 24 * HOUR;

const keyOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Something a run could have come to. */
const reached = (wave: number, extra = 0): RunResult => ({ wave, points: (25 * wave * (wave - 1)) / 2 + 300 * wave + extra, kills: 30 * wave, time: 40 * wave });

/**
 * Stands in for the rules of the game, which tests/tape.test.ts plays in earnest. A tape is the result it comes to,
 * as text, and `factor` tells one version from the next. Those from before there were callings say nothing of them.
 */
const rulesOf = (factor = 1) => `
export function replay(tape, seed, mostTicks) {
  const text = new TextDecoder().decode(tape);
  if (text === 'forever') for (;;);
  if (text === 'greedy') { const all = []; for (;;) all.push(new Array(1e5).fill(seed + all.length)); }
  const { wave, points, kills, time, seed: own, calling, vows } = JSON.parse(text);
  if (own !== undefined && own !== seed) throw new Error('another seed');
  if (time * 60 > mostTicks) throw new Error('the tape is too long');
  return { wave, points: points * ${factor}, kills, time, details: { ...(calling && { calling }), ...(vows && { vows }), season: 'autumn', omen: null, bosses: 2, blades: [['crush', 4]], blessings: { gale: 1 } } };
}`;
const DETAILS: RunDetails = { season: 'autumn', omen: null, bosses: 2, blades: [['crush', 4]], blessings: { gale: 1 } };
const taped = (content: unknown) => deflateRawSync(typeof content === 'string' ? content : JSON.stringify(content)).toString('base64');

const closing: (() => void)[] = [];
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
});

const folder = () => {
  const path = mkdtempSync(join(tmpdir(), 'board-'));
  closing.push(() => rmSync(path, { recursive: true, force: true }));
  return path;
};

interface Options {
  shelf?: Shelf;
  /** Milliseconds. */
  now?: number;
}

/** A server of its own, with a clock that only the test moves. */
async function open(store: Store | null = new Store(':memory:'), { shelf = new Shelf(join(folder(), 'rules')), now = WEDNESDAY }: Options = {}) {
  const clock = { now };
  shelf.own ??= shelf.put(rulesOf());
  const judge = store && new Judge(store, shelf);
  const server: Server = createServer(createApi(store && judge && { store, judge }, () => clock.now));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    judge?.close();
    server.close();
    server.closeAllConnections();
    store?.close();
  };
  closing.push(close);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/`;

  const call = async (path: string, { player, body, headers, method }: { player?: number; body?: unknown; headers?: Record<string, string>; method?: string } = {}) => {
    const response = await fetch(base + path, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(player !== undefined && { [PLAYER_HEADER]: keyOf(player) }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: response.status, answer: (await response.json()) as unknown };
  };
  const ticket = async (rules = shelf.own) => ((await call('runs', { body: { rules } })).answer as Ticket).run;
  const trial = async () => (await call('runs', { body: { rules: shelf.own, daily: true } })).answer as Required<Ticket>;
  /** Hands a run in. Unless the test says otherwise, the tape bears the player out. */
  const enter = (player: number, run: string, result: RunResult, name = `Player ${player}`, tape: unknown = result) => call('scores', { player, body: { run, name, ...result, tape: taped(tape) } });
  /** Waits until the judge has spoken. */
  const heard = async (player: number, run: string, first: { status: number; answer: unknown }, calling?: string) => {
    let last = first;
    for (let tries = 0; (last.answer as Fate).state === 'checking' && tries < 3000; tries++) {
      await new Promise((done) => setTimeout(done, 10));
      last = await call(`runs/${run}${calling ? `?calling=${calling}` : ''}`, { player, headers: { 'X-Real-IP': `10.0.${tries >> 8}.${tries & 255}` } });
    }
    return last;
  };
  /** Plays a run for as long as the result says, and hands it in. */
  const play = async (player: number, result: RunResult, name?: string, daily = false) => {
    const run = daily ? (await trial()).run : await ticket();
    clock.now += result.time * 1000;
    const { status, answer } = await heard(player, run, await enter(player, run, result, name));
    expect(status, JSON.stringify(answer)).toBe(200);
    return answer as Standing;
  };
  const board = async (span = 'all', player?: number, from: number | 'me' = 1) => (await call(`scores?span=${span}&from=${from}`, { player })).answer as Board;
  return { base, clock, shelf, close, call, ticket, trial, enter, heard, play, board };
}

describe('the order', () => {
  it('goes by the wave, then by points, then by the shorter time', async () => {
    const { play, board } = await open();
    await play(1, reached(9, 100));
    await play(2, reached(12));
    await play(3, reached(9, 200));
    await play(4, { ...reached(9, 200), time: 300 });
    const { rows, total, you } = await board();
    expect(rows.map(({ place, name, wave }) => [place, name, wave])).toEqual([[1, 'Player 2', 12], [2, 'Player 4', 9], [3, 'Player 3', 9], [4, 'Player 1', 9]]);
    expect([total, you]).toEqual([4, null]);
  });

  it('has one line for each player, for his best run', async () => {
    const { play, board } = await open();
    await play(1, reached(8));
    await play(2, reached(10));
    expect(await play(1, reached(12))).toEqual({ state: 'placed', all: { place: 1, total: 2 }, week: { place: 1, total: 2 }, ahead: null });
    expect(await play(1, reached(3))).toEqual({ state: 'placed', all: { place: 1, total: 2 }, week: { place: 1, total: 2 }, ahead: null });
    expect(await play(2, reached(11))).toMatchObject({ all: { place: 2, total: 2 }, ahead: { name: 'Player 1', wave: 12, points: reached(12).points } });
    expect((await board()).rows.map(({ name, wave }) => [name, wave])).toEqual([['Player 1', 12], ['Player 2', 11]]);
  });

  it('begins anew every Monday on the board of the week', async () => {
    expect(['2026-12-20T23:59:59Z', '2026-12-21T00:00:00Z', '2026-12-27T23:59:59Z', '2027-01-01T08:00:00Z'].map((day) => weekOf(Date.parse(day)))).toEqual(['2026-12-14', '2026-12-21', '2026-12-21', '2026-12-28']);
    const { clock, play, board } = await open();
    await play(1, reached(20));
    clock.now += 7 * DAY;
    expect((await board('week')).rows).toEqual([]);
    await play(2, reached(4));
    expect(await play(1, reached(3))).toMatchObject({ all: { place: 1, total: 2 }, week: { place: 2, total: 2 } });
    expect((await board('week')).rows.map(({ name, wave }) => [name, wave])).toEqual([['Player 2', 4], ['Player 1', 3]]);
    expect((await board()).rows.map(({ name, wave }) => [name, wave])).toEqual([['Player 1', 20], ['Player 2', 4]]);
  });

  it('shows the player his own line even far down', async () => {
    const store = new Store(':memory:');
    for (let i = 1; i <= 60; i++) store.record(store.begin(WEDNESDAY), `player ${i}`, `Name ${i}`, reached(70 - i), WEDNESDAY);
    const { play, board } = await open(store);
    expect((await play(7, reached(2))).all).toEqual({ place: 61, total: 61 });
    const { rows, total, you } = await board('all', 7);
    expect(rows).toHaveLength(50);
    expect(rows.some((row) => row.you)).toBe(false);
    expect([total, you]).toMatchObject([61, { place: 61, name: 'Player 7', wave: 2, you: true }]);
  });

  it('can be read page by page, from any place or around the player', async () => {
    const store = new Store(':memory:');
    for (let i = 1; i <= 130; i++) store.record(store.begin(WEDNESDAY), i === 90 ? disguise(keyOf(9)) : `player ${i}`, `Name ${i}`, reached(200 - i), WEDNESDAY);
    const { board, call } = await open(store);
    const places = ({ rows }: Board) => [rows[0]?.place, rows.at(-1)?.place, rows.length];
    expect(places(await board())).toEqual([1, 50, 50]);
    expect(places(await board('all', undefined, 101))).toEqual([101, 130, 30]);
    expect(places(await board('all', undefined, 131))).toEqual([undefined, undefined, 0]);
    const around = await board('all', 9, 'me');
    expect(places(around)).toEqual([65, 114, 50]);
    expect(around.rows.find((row) => row.you)).toMatchObject({ place: 90, name: 'Name 90', wave: 110 });
    // Nobody is around someone who is not on it.
    expect(places(await board('all', 8, 'me'))).toEqual([1, 50, 50]);
    for (const wrong of ['from=0', 'from=1.5', 'from=x', 'from=1e9', 'span=month', 'span=2026-1-1']) expect((await call(`scores?${wrong}`)).status, wrong).toBe(400);
  });

  it('keeps the weeks that are over, for a year', async () => {
    const { clock, play, board } = await open();
    await play(1, reached(20));
    clock.now += 21 * DAY;
    // Nobody has played this week yet, but there is one to go back to.
    expect(await board('week')).toMatchObject({ week: '2027-01-11', earlier: '2026-12-21', later: null, rows: [] });
    await play(2, reached(5));
    expect(await board('week')).toMatchObject({ week: '2027-01-11', earlier: '2026-12-21', later: null, rows: [{ name: 'Player 2' }] });
    expect(await board('2026-12-21')).toMatchObject({ span: '2026-12-21', week: '2026-12-21', earlier: null, later: '2027-01-11', total: 1, rows: [{ name: 'Player 1', wave: 20 }] });
    expect(await board()).toMatchObject({ week: null, earlier: null, later: null, total: 2 });
    clock.now += 51 * 7 * DAY;
    await play(2, reached(6));
    expect((await board('2026-12-21')).rows).toEqual([]);
    expect((await board('2027-01-11')).rows).toHaveLength(1);
    expect((await board()).rows).toMatchObject([{ name: 'Player 1', wave: 20 }, { name: 'Player 2' }]);
  });
});

describe('the trial of the day', () => {
  const THURSDAY = WEDNESDAY + DAY;
  /** Four hours into the day, so that a run ends before it does. */
  const early = { now: WEDNESDAY - 8 * HOUR };

  it('has one seed for everybody until midnight in Greenwich, and another the next day', async () => {
    const { clock, trial, ticket } = await open();
    const [first, second] = [await trial(), await trial()];
    expect(first).toMatchObject({ day: '2026-12-23', lasts: 12 * 3600 });
    expect(first.run).not.toBe(second.run);
    expect(seedOf(first.run)).toBe(seedOf(second.run));
    clock.now += 12 * HOUR - 1;
    expect(await trial()).toMatchObject({ day: '2026-12-23', lasts: 1 });
    clock.now += 1;
    const next = await trial();
    expect(next).toMatchObject({ day: '2026-12-24', lasts: 24 * 3600 });
    expect(seedOf(next.run)).not.toBe(seedOf(first.run));
    expect(isDailyRun(next.run)).toBe(true);
    expect(isDailyRun(await ticket())).toBe(false);
  });

  it('has terms of its own on each of sixty days in a row', () => {
    const terms = Array.from({ length: DAILY.round }, (_, i) => (seedOf(dealt(WEDNESDAY + i * DAY)) & 0xffff) % DAILY.round);
    expect(new Set(terms).size).toBe(DAILY.round);
    for (let i = 0; i < 4000; i++) expect(dealt(WEDNESDAY + i * DAY)).toMatch(/^da1e[0-9a-f]{4}$/);
  });

  it('counts for the board of its day and for no other, the best of all tries', async () => {
    const { play, board } = await open(undefined, early);
    await play(1, reached(20));
    expect(await play(1, reached(6), undefined, true)).toEqual({ state: 'placed', all: { place: 1, total: 1 }, week: { place: 1, total: 1 }, day: { place: 1, total: 1 }, ahead: null });
    expect(await play(2, reached(9), undefined, true)).toMatchObject({ all: { place: 0, total: 1 }, day: { place: 1, total: 2 } });
    expect(await play(1, reached(4), undefined, true)).toMatchObject({ day: { place: 2, total: 2 }, ahead: { name: 'Player 2', wave: 9 } });
    expect(await play(1, reached(8), undefined, true)).toMatchObject({ day: { place: 2, total: 2 } });
    expect(await board('day', 1)).toMatchObject({ week: null, day: '2026-12-23', earlier: null, later: null, total: 2, rows: [{ name: 'Player 2', wave: 9, you: false, details: DETAILS }, { name: 'Player 1', wave: 8, you: true }] });
    for (const span of ['all', 'week']) expect(await board(span)).toMatchObject({ day: null, total: 1, earlier: null, later: null, rows: [{ name: 'Player 1', wave: 20 }] });
  });

  it('is that of the day on which the run began', async () => {
    const { clock, trial, enter, heard, board } = await open();
    const { run } = await trial();
    clock.now += 13 * HOUR;
    expect((await heard(1, run, await enter(1, run, reached(7)))).answer).toMatchObject({ state: 'placed', day: { place: 1, total: 1 } });
    expect(await board('day')).toMatchObject({ day: '2026-12-24', earlier: 'day-2026-12-23', later: null, total: 0 });
    expect(await board('day-2026-12-23')).toMatchObject({ span: 'day-2026-12-23', day: '2026-12-23', earlier: null, later: 'day-2026-12-24', total: 1 });
  });

  it('is replayed like any other run', async () => {
    const { clock, trial, enter, heard, board } = await open(undefined, early);
    const { run } = await trial();
    clock.now += HOUR;
    expect(await heard(1, run, await enter(1, run, reached(9), undefined, reached(8)))).toEqual({ status: 422, answer: { error: 'result' } });
    expect((await board('day')).total).toBe(0);
    const next = await trial();
    clock.now += HOUR;
    const result = reached(9);
    // The tape of another seed proves nothing.
    expect((await heard(1, next.run, await enter(1, next.run, result, undefined, { ...result, seed: seedOf(next.run) + 1 }))).status).toBe(422);
    const last = await trial();
    clock.now += HOUR;
    expect((await heard(1, last.run, await enter(1, last.run, result, undefined, { ...result, seed: seedOf(last.run) }))).status).toBe(200);
  });

  it('keeps thirty boards, and stays out of the way of the weeks', async () => {
    const { clock, play, board } = await open(undefined, early);
    await play(1, reached(6), undefined, true);
    await play(1, reached(5));
    clock.now = THURSDAY - 8 * HOUR;
    await play(2, reached(7), undefined, true);
    expect(await board('week')).toMatchObject({ earlier: null, later: null, total: 1 });
    clock.now += 29 * DAY;
    await play(2, reached(7), undefined, true);
    expect(await board('day-2026-12-23')).toMatchObject({ total: 0, earlier: null, later: 'day-2026-12-24' });
    expect(await board('day')).toMatchObject({ day: '2027-01-22', earlier: 'day-2026-12-24', later: null });
    expect((await board('2026-12-21')).total).toBe(1);
  });

  it('goes with the player to another device, and off the board with him', async () => {
    const { call, play, board } = await open(undefined, early);
    await play(1, reached(6), undefined, true);
    const { code } = (await call('passes', { player: 1, body: {} })).answer as Pass;
    expect((await call('links', { player: 2, body: { code } })).answer).toEqual({ name: 'Player 1' });
    expect((await board('day', 2)).you).toMatchObject({ place: 1, wave: 6 });
    await call('player', { player: 2, method: 'DELETE' });
    expect((await board('day')).total).toBe(0);
  });
});

describe('a ticket', () => {
  it('counts once, for whoever used it first', async () => {
    const { clock, ticket, enter, heard, board, call } = await open();
    const run = await ticket();
    clock.now += HOUR;
    expect((await heard(1, run, await enter(1, run, reached(5)))).status).toBe(200);
    expect(await enter(2, run, reached(6))).toEqual({ status: 409, answer: { error: 'ticket' } });
    // His browser may not have heard the first answer. Asking again changes the name, but not the result.
    expect((await enter(1, run, reached(30), 'Kiếm Khách')).status).toBe(200);
    expect((await board()).rows).toMatchObject([{ name: 'Kiếm Khách', wave: 5 }]);
    // Only he may ask what has become of it.
    expect((await call(`runs/${run}`, { player: 2 })).status).toBe(409);
    expect((await call(`runs/${run}`)).status).toBe(400);
    expect((await call('runs/x', { player: 1 })).status).toBe(409);
  });

  it('is needed, and lasts for a day', async () => {
    const { clock, ticket, enter } = await open();
    expect((await enter(1, keyOf(99), reached(5))).status).toBe(409);
    const run = await ticket();
    clock.now += DAY + 1;
    expect((await enter(1, run, reached(5))).status).toBe(409);
  });
});

describe('a result', () => {
  it('cannot have taken longer than the time since the run began', async () => {
    const { clock, ticket, enter } = await open();
    const run = await ticket();
    clock.now += 60_000;
    expect(await enter(1, run, reached(5))).toEqual({ status: 422, answer: { error: 'result' } });
    clock.now += 140_000;
    expect(await enter(1, run, reached(5))).toEqual({ status: 200, answer: { state: 'checking' } });
  });

  it('has to fit together', () => {
    const fair = reached(20);
    expect(isPossible(fair, 900, 'sword')).toBe(true);
    for (const wrong of [{ wave: 0 }, { wave: 2.5 }, { wave: 40 }, { wave: 1e9 }, { points: 100 }, { points: 1e6 }, { points: Number.NaN }, { kills: -1 }, { kills: 5000 }, { time: 60 }, { time: Infinity }, { time: 2000 }]) {
      expect(isPossible({ ...fair, ...wrong }, 900, 'sword'), JSON.stringify(wrong)).toBe(false);
    }
  });
});

describe('a name', () => {
  it('is tidied, or turned down', () => {
    expect(['  Lãng   Khách ', 'Kie\u0302\u0301m', '李小龍', 'a.b-c_9'].map(tidyName)).toEqual(['Lãng Khách', 'Kiếm', '李小龍', 'a.b-c_9']);
    for (const wrong of ['', ' ', 'a', '.ab', 'a'.repeat(17), '<b>x</b>', 'a\u202eb', 'zz\u0300\u0301\u0302\u0303', '🙂🙂', 42, null, undefined]) expect(tidyName(wrong), String(wrong)).toBeNull();
  });

  it('follows the player to all his lines', async () => {
    const { play, board, call, ticket } = await open();
    await play(1, reached(20), 'Before');
    await play(1, reached(2), 'After');
    expect((await board('all')).rows).toMatchObject([{ name: 'After', wave: 20 }]);
    expect((await board('week')).rows).toMatchObject([{ name: 'After', wave: 20 }]);
    expect((await call('scores', { player: 1, body: { run: await ticket(), name: '<script>', ...reached(1) } })).answer).toEqual({ error: 'name' });
  });
});

describe('the server', () => {
  it('turns down whatever makes no sense', async () => {
    const { call, ticket, clock } = await open();
    const run = await ticket();
    const body = { run, name: 'Someone', ...reached(1) };
    const quiet = async (path: string, options: Parameters<typeof call>[1]) => (await call(path, options)).status;
    clock.now += 60_000;
    expect(await quiet('scores', { player: 1, body })).toBe(400);
    for (const tape of ['', 'not base64!', 7]) expect(await quiet('scores', { player: 1, body: { ...body, tape } })).toBe(400);
    expect(await quiet('scores', { player: 1, body: '{' })).toBe(400);
    expect(await quiet('scores', { player: 1, body: '[]' })).toBe(400);
    expect(await quiet('scores', { player: 1, body: { ...body, run: 'x' } })).toBe(400);
    expect(await quiet('scores', { body })).toBe(400);
    expect(await quiet('scores', { player: 1, body, headers: { 'Content-Type': 'text/plain' } })).toBe(415);
    expect(await quiet('scores', { player: 1, body: { ...body, name: 'x'.repeat(1_000_000) } })).toBe(413);
    expect(await quiet('name', { player: 1, body: { name: 'x'.repeat(3000) } })).toBe(413);
    expect(await quiet('nothing', {})).toBe(404);
    expect(await quiet('healthz', {})).toBe(200);
  });

  it('has patience with an address, but not without end', async () => {
    const turnstile = new Turnstile(2, 1);
    expect([0, 1, 2].map((now) => turnstile.pass('a', now))).toEqual([true, true, false]);
    expect([turnstile.pass('b', 3), turnstile.pass('a', 60_001)]).toEqual([true, true]);
    const { call, clock, shelf } = await open();
    const from = (address: string) => call('runs', { body: { rules: shelf.own }, headers: { 'CF-Connecting-IP': address } });
    for (let i = 0; i < 120; i++) await from('198.51.100.7');
    expect(await from('198.51.100.7')).toEqual({ status: 429, answer: { error: 'busy' } });
    expect((await from('198.51.100.8')).status).toBe(200);
    clock.now += 10 * 60_000 + 1;
    expect((await from('198.51.100.7')).status).toBe(200);
  });

  it('answers politely when it has lost its store', async () => {
    const { call } = await open(null);
    expect(await call('scores')).toEqual({ status: 503, answer: { error: 'down' } });
    const broken = new Store(':memory:');
    const { call: ask } = await open(broken);
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    broken.top = () => {
      throw new Error('the disk is gone');
    };
    expect(await ask('healthz')).toEqual({ status: 503, answer: { error: 'down' } });
    expect(complaint).toHaveBeenCalledOnce();
    complaint.mockRestore();
  });
});

describe('the board of a calling', () => {
  const fist: Calling = 'fist';
  const lines = (store: Store, span: string) => store.top(span, 9).map(({ name, wave }) => [name, wave]);
  /** A run that has been replayed. */
  function count(store: Store, player: string, calling: Calling, result: RunResult, at: number, day: string | null = null) {
    const id = store.begin(at, null, day !== null);
    store.queue(id, player, `Name ${player}`, result, { rules: '', tape: new Uint8Array(1), longest: 9 }, at, day, calling);
    store.settle(id, { ...DETAILS, calling });
  }

  it('is there for all time, for every week and for every day, beside that of everybody', async () => {
    const { clock, play, board, call } = await open();
    const of = async (span: string, player?: number, more = '') => (await call(`scores?span=${span}&calling=sword${more}`, { player })).answer as Board;
    await play(1, reached(9));
    clock.now += 7 * DAY;
    await play(1, reached(5));
    await play(2, reached(7));
    await play(2, reached(6), undefined, true);
    for (const span of ['all', 'week', 'day', '2026-12-21', 'day-2026-12-30']) {
      const [everybody, swordsmen] = [await board(span, 1), await of(span, 1)];
      expect(everybody.total, span).toBeGreaterThan(0);
      expect([everybody.calling, swordsmen.calling]).toEqual([null, 'sword']);
      expect({ ...swordsmen, calling: null }).toEqual(everybody);
    }
    expect(await of('week')).toMatchObject({ week: '2026-12-28', earlier: '2026-12-21', later: null });
    expect(await of('2026-12-21')).toMatchObject({ week: '2026-12-21', earlier: null, later: '2026-12-28' });
    expect(await of('day')).toMatchObject({ day: '2026-12-30', earlier: null, later: null });
    expect((await of('all', 1, '&from=2')).rows).toMatchObject([{ place: 2, name: 'Player 2', wave: 7 }]);
    expect((await call('scores?span=all&calling=seal')).answer).toMatchObject({ calling: 'seal', total: 0, rows: [] });
    for (const calling of ['archer', '', 'all', 'sword:all']) expect(await call(`scores?span=all&calling=${calling}`), calling).toEqual({ status: 400, answer: { error: 'request' } });
  });

  it('has the best run of each as that, and that of everybody the best of them all', () => {
    const store = new Store(':memory:');
    count(store, 'a', 'sword', reached(9), WEDNESDAY);
    count(store, 'a', fist, reached(12), WEDNESDAY);
    count(store, 'b', 'sword', reached(10), WEDNESDAY);
    expect(['all', 'sword:all', 'fist:all'].map((span) => lines(store, span))).toEqual([[['Name a', 12], ['Name b', 10]], [['Name b', 10], ['Name a', 9]], [['Name a', 12]]]);
    // Better than any of his with the sword, though not his best.
    expect([store.improves('a', reached(11), WEDNESDAY, null, 'sword'), store.improves('a', reached(11), WEDNESDAY, null, fist)]).toEqual([true, false]);
    count(store, 'a', 'sword', reached(11), WEDNESDAY);
    expect(['all', 'sword:2026-12-21', 'fist:2026-12-21'].map((span) => lines(store, span))).toEqual([[['Name a', 12], ['Name b', 10]], [['Name a', 11], ['Name b', 10]], [['Name a', 12]]]);
    expect(store.board('all', 'a', WEDNESDAY).you?.details).toEqual({ ...DETAILS, calling: 'fist' });
    count(store, 'b', fist, reached(4), WEDNESDAY, '2026-12-23');
    expect(['day-2026-12-23', 'fist:day-2026-12-23', 'sword:day-2026-12-23'].map((span) => lines(store, span).length)).toEqual([1, 1, 0]);

    // They are his like all the others.
    store.rename('a', 'Somebody');
    expect(lines(store, 'fist:all')).toEqual([['Somebody', 12]]);
    store.link(keyOf(1), store.pass('a', WEDNESDAY)?.code ?? '', WEDNESDAY);
    expect(store.playerOf(keyOf(1))).toBe('a');
    store.remove('a');
    expect([...store.export()].flat().filter(({ name }) => name !== 'Name b')).toEqual([]);
    store.close();
  });

  it('forgets the same weeks and days as that of everybody', () => {
    const store = new Store(':memory:');
    count(store, 'a', 'sword', reached(5), WEDNESDAY);
    count(store, 'a', 'sword', reached(5), WEDNESDAY, '2026-12-23');
    const spans = () => [...store.export()].flat().map(({ span }) => span).sort();
    expect(spans()).toEqual(['2026-12-21', 'all', 'day-2026-12-23', 'sword:2026-12-21', 'sword:all', 'sword:day-2026-12-23']);
    count(store, 'b', 'sword', reached(4), WEDNESDAY + 30 * DAY);
    expect(spans()).not.toEqual(expect.arrayContaining([expect.stringContaining('day-')]));
    count(store, 'b', 'sword', reached(4), WEDNESDAY + 53 * 7 * DAY);
    expect([...new Set(spans())]).toEqual(['2027-01-18', '2027-12-27', 'all', 'sword:2027-01-18', 'sword:2027-12-27', 'sword:all']);
    store.close();
  });

  it('counts a run for what the tape says, and only if the page has said the same', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    closing.push(() => warning.mockRestore());
    const store = new Store(':memory:');
    const { clock, ticket, call, heard } = await open(store);
    const hand = async (said: unknown, played?: string) => {
      const run = await ticket();
      clock.now += HOUR;
      return heard(1, run, await call('scores', { player: 1, body: { run, name: 'Player 1', ...reached(9), calling: said, tape: taped({ ...reached(9), calling: played }) } }));
    };
    expect(await hand('sword', 'fist')).toEqual({ status: 422, answer: { error: 'result' } });
    expect(store.doubts().map(({ doubt }) => doubt)).toEqual(['calling sword, replayed fist']);
    for (const said of ['archer', '', null, 7, ['sword']]) expect(await hand(said, 'sword'), String(said)).toEqual({ status: 400, answer: { error: 'request' } });
    // One that only the rules know, or that the page has not told of.
    expect(await hand(undefined, 'fist')).toEqual({ status: 422, answer: { error: 'result' } });
    // A page from before says nothing, and neither do its rules.
    expect((await hand(undefined)).status).toBe(200);
    expect(lines(store, 'sword:all')).toEqual([['Player 1', 9]]);
    expect((await hand('sword', 'sword')).status).toBe(200);
  });

  it('takes the runs of every calling, says so with each ticket, and tells the place among all and among his own', async () => {
    const { clock, call, heard, ticket, trial } = await open();
    const hand = async (player: number, wave: number, calling?: Calling) => {
      const run = await ticket();
      clock.now += HOUR;
      const body = { run, name: `Player ${player}`, ...reached(wave), ...(calling && { calling }), tape: taped({ ...reached(wave), calling }) };
      const first = await call('scores', { player, body });
      return { run, ...(await heard(player, run, first, calling)) };
    };
    expect((await trial()).callings).toEqual(['sword', 'fist', 'seal']);
    await hand(1, 12, 'sword');
    await hand(2, 9, 'seal');
    await hand(3, 7, 'fist');
    expect((await hand(4, 8, 'fist')).answer).toMatchObject({ state: 'placed', all: { place: 3, total: 4 }, own: { calling: 'fist', all: { place: 1, total: 2 }, week: { place: 1, total: 2 } } });
    // A page from before there was a choice says nothing of a calling, and hears nothing of one.
    const old = await hand(5, 5);
    expect(old.answer).toMatchObject({ state: 'placed', all: { place: 5, total: 5 } });
    expect(old.answer).not.toHaveProperty('own');
    const board = async (calling: string) => ((await call(`scores?span=all${calling}`)).answer as Board).rows.map(({ name }) => name);
    expect([await board(''), await board('&calling=sword'), await board('&calling=fist'), await board('&calling=seal')]).toEqual([
      ['Player 1', 'Player 2', 'Player 4', 'Player 3', 'Player 5'],
      ['Player 1', 'Player 5'],
      ['Player 4', 'Player 3'],
      ['Player 2'],
    ]);
  });

  it('is filled with what the version before it has left, which goes on with the file as before', () => {
    const file = join(folder(), 'board.sqlite');
    // The tables and the statements as they were live until 30 December 2026.
    const old = new DatabaseSync(file);
    old.exec('PRAGMA synchronous = OFF');
    old.exec(`
      CREATE TABLE runs (id TEXT PRIMARY KEY, started INTEGER NOT NULL, player TEXT, rules TEXT) WITHOUT ROWID;
      CREATE TABLE bests (
        player TEXT NOT NULL, span TEXT NOT NULL, name TEXT NOT NULL, wave INTEGER NOT NULL, points INTEGER NOT NULL, kills INTEGER NOT NULL,
        time REAL NOT NULL, at INTEGER NOT NULL, proven INTEGER, details TEXT, PRIMARY KEY (player, span)
      ) WITHOUT ROWID;
      CREATE INDEX bests_in_order ON bests (span, wave DESC, points DESC, time, at, player);
      CREATE TABLE trials (
        id TEXT PRIMARY KEY, player TEXT NOT NULL, name TEXT NOT NULL, wave INTEGER NOT NULL, points INTEGER NOT NULL, kills INTEGER NOT NULL,
        time REAL NOT NULL, at INTEGER NOT NULL, rules TEXT NOT NULL, longest INTEGER NOT NULL, tape BLOB NOT NULL,
        tries INTEGER NOT NULL DEFAULT 0, doubt TEXT, day TEXT
      );
    `);
    const enter = (player: string, span: string, wave: number) => {
      const { points, kills, time } = reached(wave);
      old.prepare(`INSERT INTO bests (player, span, name, wave, points, kills, time, at, proven, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (player, span) DO UPDATE SET wave = excluded.wave, points = excluded.points, kills = excluded.kills, time = excluded.time, at = excluded.at,
          proven = excluded.proven, details = excluded.details WHERE (excluded.wave, excluded.points, -excluded.time) > (wave, points, -time)`)
        .run(player, span, `Name ${player}`, wave, points, kills, time, WEDNESDAY, points, JSON.stringify(DETAILS));
    };
    const seen = () => old.prepare('SELECT player, span, wave FROM bests ORDER BY player, span').all().map((row) => Object.values(row).join(' '));
    for (const span of ['all', '2026-12-21', 'day-2026-12-23']) enter('a', span, 9);
    enter('b', 'all', 7);
    // And a run that nobody has replayed yet.
    old.prepare("INSERT INTO trials (id, player, name, wave, points, kills, time, at, rules, longest, tape) VALUES ('waits', 'b', 'Name b', 1, 0, 0, 5, 0, '', 9, x'00')").run();

    let store = new Store(file);
    expect(['sword:all', 'sword:2026-12-21', 'sword:day-2026-12-23'].map((span) => lines(store, span))).toEqual([[['Name a', 9], ['Name b', 7]], [['Name a', 9]], [['Name a', 9]]]);
    expect(store.nextTrial()).toMatchObject({ id: 'waits', calling: null });
    const filled = seen();
    store.close();
    store = new Store(file);
    expect(seen()).toEqual(filled);
    expect(old.prepare('SELECT calling, count(*) AS n FROM bests GROUP BY calling').all()).toEqual([{ calling: 'sword', n: 8 }]);
    count(store, 'a', fist, reached(20), WEDNESDAY);

    // It is there again for a while. Its boards are the ones it knows, and what it writes over has the right calling without a word from it.
    expect(old.prepare("SELECT max(span) AS week FROM bests WHERE span < 'a'").get()).toEqual({ week: '2026-12-21' });
    expect(old.prepare("SELECT min(span) AS first, max(span) AS last FROM bests WHERE span > 'day-' AND span < 'day.'").get()).toEqual({ first: 'day-2026-12-23', last: 'day-2026-12-23' });
    enter('a', 'all', 30);
    enter('b', 'all', 31);
    old.prepare("UPDATE bests SET name = 'Renamed' WHERE player = 'b'").run();
    expect(old.prepare("SELECT player, calling FROM bests WHERE span = 'all' ORDER BY player").all()).toEqual([{ player: 'a', calling: 'sword' }, { player: 'b', calling: 'sword' }]);
    store.close();
    store = new Store(file);
    expect([lines(store, 'sword:all'), lines(store, 'fist:all')]).toEqual([[['Renamed', 31], ['Name a', 30]], [['Name a', 20]]]);
    // Whoever leaves there has left here as well.
    old.prepare("DELETE FROM bests WHERE player = 'a'").run();
    store.close();
    store = new Store(file);
    expect([...store.export()].flat().map(({ name, span }) => `${name} ${span}`)).toEqual(['Renamed all', 'Renamed sword:all']);
    store.close();
    old.close();
  }, 30_000);
});

describe('the boards of those who have sworn', () => {
  const result = reached(9);
  async function sworn(store = new Store(':memory:')) {
    const { clock, shelf, call, heard, ticket, trial, board } = await open(store);
    const hand = async (player: number, wave: number, said: string, { played = said, run }: { played?: string; run?: string } = {}) => {
      run ??= await ticket();
      clock.now += HOUR;
      const [calling, ...vows] = played.split('-');
      const body = { run, name: `Player ${player}`, ...reached(wave), calling: said, tape: taped({ ...reached(wave), calling, ...(vows.length && { vows }) }) };
      return { run, ...(await heard(player, run, await call('scores', { player, body }), said)) };
    };
    const names = async (span: string, calling = '') => ((await call(`scores?span=${span}${calling && `&calling=${calling}`}`)).answer as Board).rows.map(({ name }) => name);
    return { clock, shelf, call, ticket, trial, board, hand, names, store };
  }

  it('are three for everybody together and three for each calling, and such a run counts on no other', async () => {
    const { board, hand, names, store, trial, call } = await sworn();
    expect(await trial()).toMatchObject({ vows: ['soulless', 'frail', 'hunted'] });
    await hand(1, 5, 'sword');
    expect((await hand(1, 12, 'sword-frail')).answer).toMatchObject({ state: 'placed', sworn: { rules: 1, place: 1, total: 1, own: { calling: 'sword', place: 1, total: 1 } }, all: { place: 1, total: 1 }, ahead: null });
    // The first of his own calling, with nobody of them before him.
    const second = (await hand(2, 9, 'fist-hunted')).answer;
    expect(second).toMatchObject({ sworn: { rules: 1, place: 2, total: 2, own: { calling: 'fist', place: 1, total: 1 } }, ahead: null });
    expect(second).not.toHaveProperty('own');
    await hand(1, 14, 'seal-soulless-hunted');
    await hand(1, 11, 'seal-soulless-frail-hunted');
    // Worse than his own with as many rules, but the first of this calling.
    expect((await hand(1, 10, 'seal-hunted')).answer).toMatchObject({ sworn: { rules: 1, place: 1, total: 2, own: { calling: 'seal', place: 1, total: 1 } } });
    expect((await hand(3, 8, 'seal-frail')).answer).toMatchObject({ sworn: { rules: 1, place: 3, total: 3, own: { calling: 'seal', place: 2, total: 2 } }, ahead: { name: 'Player 1', wave: 10 } });
    // Worse on both, so nobody has to replay it.
    expect(store.improves(store.playerOf(keyOf(3)), reached(7), WEDNESDAY, null, 'seal-soulless')).toBe(false);
    expect([await names('all'), await names('week'), await names('sworn-1'), await names('sworn-2'), await names('sworn-3')]).toEqual([['Player 1'], ['Player 1'], ['Player 1', 'Player 2', 'Player 3'], ['Player 1'], ['Player 1']]);
    expect([await names('sworn-1', 'sword'), await names('sworn-1', 'fist'), await names('sworn-1', 'seal'), await names('sworn-2', 'seal'), await names('sworn-2', 'fist')]).toEqual([['Player 1'], ['Player 2'], ['Player 1', 'Player 3'], ['Player 1'], []]);
    expect((await board('all')).rows).toMatchObject([{ wave: 5 }]);
    expect((await board('sworn-2')).rows[0].details).toMatchObject({ calling: 'seal', vows: ['soulless', 'hunted'] });
    expect([(await call('scores?span=sworn-1&calling=fist')).answer, await board('sworn-1')]).toMatchObject([{ calling: 'fist', total: 1 }, { calling: null, total: 3 }]);
    // None is told of another span or number.
    for (const span of ['sworn', 'sworn-0', 'sworn-4', 'sworn:1']) expect((await call(`scores?span=${span}`)).status, span).toBe(400);
    expect([...new Set([...store.export()].flat().map(({ span }) => span))].sort()).toEqual(['2026-12-21', 'all', 'fist:sworn:1', 'seal:sworn:1', 'seal:sworn:2', 'seal:sworn:3', 'sword:2026-12-21', 'sword:all', 'sword:sworn:1', 'sworn:1', 'sworn:2', 'sworn:3']);
    // They are his like all the others.
    store.rename(store.playerOf(keyOf(2)), 'Somebody');
    expect(await names('sworn-1', 'fist')).toEqual(['Somebody']);
    store.remove(store.playerOf(keyOf(2)));
    expect([await names('sworn-1'), await names('sworn-1', 'fist')]).toEqual([['Player 1', 'Player 3'], []]);
  });

  it('of a calling are filled with what the release before has left, which had them for everybody alone', async () => {
    const file = join(folder(), 'board.sqlite');
    const { call, hand, names, store } = await sworn(new Store(file));
    await hand(1, 12, 'seal-frail');
    await hand(2, 9, 'fist-hunted');
    await hand(2, 7, 'fist-frail-hunted');
    await hand(3, 5, 'fist');
    const lines = () => [...store.export()].flat().map(({ name, span, wave }) => `${name} ${span} ${wave}`).sort();
    const whole = lines();
    const old = new DatabaseSync(file);
    const forget = () => old.prepare("DELETE FROM bests WHERE span GLOB '*:sworn:*'").run();
    forget();
    // The judge of that server may still have taken in a run which this one tells him about.
    const player = store.playerOf(keyOf(2));
    const told = store.standing(player, WEDNESDAY, null, 'fist-hunted');
    expect(told).toMatchObject({ sworn: { rules: 1, place: 2, total: 2 }, ahead: null });
    expect(told.sworn).not.toHaveProperty('own');
    expect(await names('sworn-1', 'fist')).toEqual([]);
    store.fill();
    expect(lines()).toEqual(whole);
    // What is there already and better stays, and nothing of it comes onto a usual board.
    old.prepare("UPDATE bests SET wave = 3 WHERE span = 'sworn:1' AND name = 'Player 2'").run();
    new Store(file).close();
    expect(((await call('scores?span=sworn-1&calling=fist')).answer as Board).rows).toMatchObject([{ name: 'Player 2', wave: 9 }]);
    expect([await names('all'), await names('all', 'fist')]).toEqual([['Player 3'], ['Player 3']]);
    // An export or a copy of that server is filled in as well.
    forget();
    const again = new Store(':memory:');
    again.restoreExport([...store.export()].flat());
    expect(again.board('sworn-2', null, WEDNESDAY, 1, 'fist').rows).toMatchObject([{ name: 'Player 2', wave: 7 }]);
    again.close();
    old.close();
  });

  it('go by the tape, and only if the page has said the same', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    closing.push(() => warning.mockRestore());
    const { hand, names, store, trial } = await sworn();
    const refused = { status: 422, answer: { error: 'result' } };
    expect(await hand(1, 9, 'sword', { played: 'sword-frail' })).toMatchObject(refused);
    expect(await hand(1, 9, 'sword-frail', { played: 'sword' })).toMatchObject(refused);
    expect(await hand(1, 9, 'sword-frail', { played: 'sword-frail-hunted' })).toMatchObject(refused);
    expect(store.doubts().map(({ doubt }) => doubt).sort()).toEqual(['calling sword, replayed sword-frail', 'calling sword-frail, replayed sword', 'calling sword-frail, replayed sword-frail-hunted']);
    for (const said of ['sword-', 'sword-frail-soulless', 'sword-frail-frail', 'frail', 'archer-frail', 'sword-swift']) expect((await hand(1, 9, said)).status, said).toBe(400);
    expect(await names('sworn-1')).toEqual([]);
    // Everybody plays the same trial.
    expect(await hand(1, 9, 'sword-frail', { run: (await trial()).run })).toMatchObject(refused);
  });

  it('are kept level like those of the two others, for the swordsman too', () => {
    const old = [...SAME][0];
    const tickets = [{ rules: old, own: old }, { rules: old, own: 'another' }, { rules: TODAY, own: null }];
    expect(tickets.map((ticket) => isLevel('sword', ticket, TODAY, true))).toEqual([true, false, true]);
    expect(isPossible({ ...result, time: 80 }, 80, 'sword')).toBe(false);
    expect(isPossible({ ...result, time: 80 }, 80, 'sword', true)).toBe(true);
    expect(isPossible({ ...result, time: 60 }, 60, 'sword', true)).toBe(false);
  });
});

describe('one version of the course for all three callings', () => {
  /** One file and one folder of rules, as the servers of one release after the other have them. */
  function house() {
    const [file, place] = [join(folder(), 'board.sqlite'), join(folder(), 'rules')];
    let now = WEDNESDAY;
    let here: Awaited<ReturnType<typeof open>> | undefined;
    /** Another server takes over, with the rules of this version. All of them come to the same here, which nobody can know. */
    const release = async (version: number) => {
      if (here) now = here.clock.now;
      here?.close();
      const shelf = new Shelf(place);
      shelf.own = shelf.put(`${rulesOf()}\n// ${version}`);
      const store = new Store(file);
      here = await open(store, { shelf, now });
      return { ...here, store };
    };
    const hand = async (player: number, run: string, calling: Calling, wave = 9) => {
      const { call, heard } = here!;
      const body = { run, name: `Player ${player}`, ...reached(wave), calling, tape: taped({ ...reached(wave), calling }) };
      const { status, answer } = await heard(player, run, await call('scores', { player, body }), calling);
      return status === 200 ? (answer as Standing).state : (answer as { error: string }).error;
    };
    const names = async (more = '') => ((await here!.call(`scores?span=all${more}`)).answer as Board).rows.map(({ name }) => name);
    return { release, hand, names };
  }

  it('plays by the rules of the server, or was in the middle of his run when they came', async () => {
    const { release, hand, names } = house();
    const first = await release(1),
      old = first.shelf.own!;
    const [across, late, started] = [await first.ticket(), await first.ticket(), await first.ticket()];
    first.clock.now += HOUR;
    const second = await release(2);
    // The old rules give out tickets as before, however often somebody asks, and that changes nothing.
    const asked: string[] = [];
    for (let i = 0; i < 10; i++) {
      asked.push(await second.ticket(old));
      second.clock.now += 60_000;
    }
    second.clock.now += HOUR;
    for (const run of [asked[0], asked[9]]) expect(await hand(1, run, 'seal')).toBe('rules');
    expect(await hand(1, asked[4], 'fist')).toBe('rules');
    expect([await names(), await names('&calling=seal'), await names('&calling=fist')]).toEqual([[], [], []]);
    expect(await hand(2, across, 'seal')).toBe('placed');
    // Nor does a restart change anything.
    const again = await release(2);
    expect(await hand(1, asked[1], 'seal')).toBe('rules');
    expect(await hand(1, await again.ticket(old), 'seal')).toBe('rules');
    expect(await hand(3, late, 'fist')).toBe('placed');
    expect((await names()).sort()).toEqual(['Player 2', 'Player 3']);
    // The old pond omits four zones. Only a ticket that began while it was current may finish there.
    expect(await hand(4, asked[2], 'sword', 12)).toBe('rules');
    expect(await hand(4, started, 'sword', 12)).toBe('placed');
    expect(await names('&calling=sword')).toEqual(['Player 4']);
  }, 30_000);

  it('comes into the boards of a season by the same door', async () => {
    const { release, hand } = house();
    const first = await release(1);
    first.store.learn([{ number: 1, begins: WEDNESDAY - HOUR, ends: WEDNESDAY + 100 * HOUR }], WEDNESDAY);
    const across = await first.ticket();
    first.clock.now += HOUR;
    const second = await release(2);
    expect(await hand(1, await second.ticket(first.shelf.own), 'seal')).toBe('rules');
    expect(await hand(2, across, 'seal')).toBe('placed');
    for (const calling of ['', '&calling=seal']) expect(((await second.call(`scores?span=term${calling}`)).answer as Board).rows.map(({ name }) => name)).toEqual(['Player 2']);
  }, 30_000);

  it('is told with the ticket by which rules the server plays, and counts by them', async () => {
    const { release, hand, names } = house();
    const old = (await release(1)).shelf.own!;
    const { call, shelf, clock } = await release(1);
    expect(shelf.own).toBe(old);
    const { run, rules } = (await call('runs', { body: { rules: old } })).answer as Ticket;
    clock.now += HOUR;
    expect([rules, await hand(1, run, 'seal'), await names('&calling=seal')]).toEqual([old, 'placed', ['Player 1']]);
    const next = await release(2);
    expect(((await next.call('runs', { body: { rules: old } })).answer as Ticket).rules).toBe(next.shelf.own);
  }, 30_000);

  it('goes on with a run of a release that was taken back', async () => {
    const { release, hand } = house();
    await release(1);
    const newer = await release(2);
    const run = await newer.ticket();
    newer.clock.now += 60_000;
    const back = await release(1);
    const late = await back.ticket(newer.shelf.own);
    back.clock.now += HOUR;
    expect([await hand(1, run, 'fist'), await hand(2, late, 'fist')]).toEqual(['placed', 'rules']);
  }, 30_000);

  it('cannot ask for older rules just before a release and be let in with them after it', async () => {
    const { release, hand, names } = house();
    const old = (await release(1)).shelf.own!;
    const second = await release(2);
    const [sly, fair] = [await second.ticket(old), await second.ticket()];
    second.clock.now += HOUR;
    await release(3);
    expect([await hand(1, sly, 'seal'), await hand(2, fair, 'seal'), await hand(3, sly, 'sword')]).toEqual(['rules', 'placed', 'rules']);
    expect(await names('&calling=seal')).toEqual(['Player 2']);
  }, 30_000);

  it('keeps old tapes readable locally without accepting a new run on an old course', () => {
    expect(SAME.size).toBeGreaterThan(6);
    for (const rules of SAME) {
      // From a server that came with these, with others, or that did not say.
      const tickets = [rules, 'another', null].map((own) => ({ rules, own }));
      for (const calling of CALLINGS) expect(tickets.map((ticket) => isLevel(calling, ticket, TODAY)), rules).toEqual([true, false, false]);
    }
    expect(isLevel('fist', { rules: null, own: null }, TODAY)).toBe(false);
  });
});

describe('the file', () => {
  it('lasts, never holds the key of a player, and can be copied while in use', async () => {
    const place = folder();
    const file = join(place, 'deeper/board.sqlite');
    const { play } = await open(new Store(file));
    await play(1, reached(7), 'Lữ Khách');
    expect(readFileSync(file).includes(keyOf(1))).toBe(false);
    const second = new Store(file);
    second.backup(join(place, 'copy.sqlite'));
    second.close();
    const copy = new Store(join(place, 'copy.sqlite'));
    expect(copy.board('all', null, WEDNESDAY).rows).toMatchObject([{ name: 'Lữ Khách', wave: 7 }]);
    copy.close();
  });

  it('can be shared by two servers for a while', () => {
    const file = join(folder(), 'board.sqlite');
    const [old, young] = [new Store(file), new Store(file)];
    const run = old.begin(WEDNESDAY);
    expect(young.claim(run, 'a', WEDNESDAY).state).toBe('open');
    young.record(run, 'a', 'Anyone', reached(5), WEDNESDAY);
    expect(old.claim(run, 'a', WEDNESDAY).state).toBe('counted');
    expect(old.record(run, 'a', 'Anyone', reached(9), WEDNESDAY).all).toEqual({ place: 1, total: 1 });
    expect(old.top('all', 5)[0].wave).toBe(5);
    old.close();
    young.close();
  });

  it('of the first version keeps every line, and the tickets given out before are honoured', async () => {
    const file = join(folder(), 'board.sqlite');
    const first = new DatabaseSync(file);
    // As it was created on 23 December 2026.
    first.exec(`
      CREATE TABLE runs (id TEXT PRIMARY KEY, started INTEGER NOT NULL, player TEXT) WITHOUT ROWID;
      CREATE INDEX runs_by_age ON runs (started);
      CREATE TABLE bests (
        player TEXT NOT NULL, span TEXT NOT NULL, name TEXT NOT NULL, wave INTEGER NOT NULL, points INTEGER NOT NULL,
        kills INTEGER NOT NULL, time REAL NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, span)
      ) WITHOUT ROWID;
      CREATE INDEX bests_in_order ON bests (span, wave DESC, points DESC, time, at, player);
    `);
    const line = first.prepare('INSERT INTO bests (player, span, name, wave, points, kills, time, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    // In one go. Eighty times by itself is eighty times to wait for the disk.
    first.exec('BEGIN');
    for (let i = 1; i <= 40; i++) for (const span of ['all', '2026-12-21']) line.run(disguise(keyOf(i)), span, `Old ${i}`, 60 - i, reached(60 - i).points, 9, 1000, WEDNESDAY - i);
    first.exec('COMMIT');
    const old = first.prepare('INSERT INTO runs (id, started, player) VALUES (?, ?, NULL)');
    old.run(keyOf(900), WEDNESDAY - HOUR);

    const { board, call, enter, play } = await open(new Store(file));
    expect((await board()).rows).toHaveLength(40);
    expect((await board('week', 3)).you).toEqual({ place: 3, name: 'Old 3', wave: 57, points: reached(57).points, kills: 9, time: 1000, at: WEDNESDAY - 3, details: null, you: true });
    // Begun before the release, and handed in by a page that knows nothing of tapes.
    expect(await call('scores', { player: 77, body: { run: keyOf(900), name: 'Late', ...reached(12) } })).toMatchObject({ status: 200, answer: { state: 'placed', all: { place: 41, total: 41 } } });
    expect((await board('all', 77)).you).toMatchObject({ wave: 12, details: null });
    // The old server is still there for a moment, and still writes.
    old.run(keyOf(901), WEDNESDAY);
    line.run('a stranger', 'all', 'Stranger', 3, 300, 9, 200, WEDNESDAY);
    expect((await enter(78, keyOf(901), { ...reached(1), time: 5 })).status).toBe(200);
    expect((await play(3, reached(70))).all).toEqual({ place: 1, total: 43 });
    expect((await board('all', 3)).you).toMatchObject({ place: 1, name: 'Player 3', wave: 70, details: DETAILS });
    // What it writes over a line that was replayed does not pass for replayed.
    first.prepare("UPDATE bests SET wave = 80, points = 99999 WHERE name = 'Player 3'").run();
    expect((await board('all', 3)).you).toMatchObject({ wave: 80, details: null });
    first.close();
  });

  it('is copied once a day, and the last seven copies stay', () => {
    const place = folder();
    const store = new Store(join(place, 'board.sqlite'));
    store.record(store.begin(WEDNESDAY), 'a', 'Anyone', reached(5), WEDNESDAY);
    const copies = join(place, 'copies');
    expect(store.keepCopy(copies, WEDNESDAY)).toBe(join(copies, 'board-2026-12-23.sqlite'));
    expect(store.keepCopy(copies, WEDNESDAY + HOUR)).toBeNull();
    for (let day = 1; day <= 9; day++) store.keepCopy(copies, WEDNESDAY + day * DAY);
    expect(readdirSync(copies)).toEqual([26, 27, 28, 29, 30, 31].map((day) => `board-2026-12-${day}.sqlite`).concat('board-2027-01-01.sqlite'));
    store.close();
  });

  it('can be put together again from a copy', () => {
    const place = folder();
    const store = new Store(join(place, 'board.sqlite'));
    for (const [player, wave] of [['a', 9], ['b', 7]] as const) store.record(store.begin(WEDNESDAY), player, `Name ${player}`, reached(wave), WEDNESDAY);
    store.link(keyOf(5), store.pass('a', WEDNESDAY)?.code ?? '', WEDNESDAY);
    store.backup(join(place, 'copy.sqlite'));
    store.close();
    const fresh = new Store(join(place, 'new.sqlite'));
    // He has played since, and better.
    fresh.record(fresh.begin(WEDNESDAY), 'b', 'Name b', reached(12), WEDNESDAY);
    // For each of them two lines among everybody and two among the swordsmen.
    expect(fresh.restoreCopy(join(place, 'copy.sqlite'))).toBe(8);
    expect(fresh.top('all', 9).map(({ name, wave }) => [name, wave])).toEqual([['Name b', 12], ['Name a', 9]]);
    expect(fresh.playerOf(keyOf(5))).toBe('a');
    fresh.close();
  });

  it('can be put together again from an export, and everyone gets his line back', async () => {
    const exported = async ({ base }: { base: string }) => {
      const response = await fetch(`${base}export`);
      expect(response.headers.get('content-type')).toContain('ndjson');
      return (await response.text()).split('\n').filter(Boolean).map((line) => JSON.parse(line) as ExportLine);
    };
    const first = await open();
    expect(await exported(first)).toEqual([]);
    await first.play(1, reached(9), 'First');
    await first.play(2, reached(7), 'Second');
    const lines = await exported(first);
    // For each of them two lines among everybody and two among the swordsmen.
    expect(lines).toHaveLength(8);
    expect(lines).toContainEqual({ owner: expect.any(String), span: 'all', name: 'Second', ...reached(7), at: expect.any(Number), proven: reached(7).points, details: DETAILS });
    // Nothing in it says who that is, and the next one calls him something else.
    expect(JSON.stringify(lines)).not.toContain(disguise(keyOf(1)));
    const owners = new Set([...lines, ...(await exported(first))].map(({ owner }) => owner));
    expect(owners.size).toBe(4);

    // The disk is gone. Two exports later everything is still there, and somebody has never come back.
    const lost = new Store(':memory:');
    expect(lost.restoreExport(lines)).toBe(8);
    const second = await open(lost);
    expect((await second.board('all', 1)).you).toMatchObject({ name: 'First', wave: 9, details: DETAILS });
    expect(await second.play(1, reached(5), 'First')).toMatchObject({ all: { place: 1, total: 2 } });
    const again = new Store(':memory:');
    again.restoreExport(await exported(second));
    const third = await open(again);
    expect((await third.board('all', 2)).you).toMatchObject({ place: 2, name: 'Second', wave: 7 });
    expect((await third.board('all', 1)).you).toMatchObject({ place: 1, name: 'First', wave: 9 });
    expect((await third.board()).total).toBe(2);
  });

  it('is exported whole, however long it is', async () => {
    const store = new Store(':memory:');
    for (let i = 0; i < 620; i++) store.record(store.begin(WEDNESDAY), `player ${i}`, `Name ${i}`, reached(1 + (i % 50)), WEDNESDAY);
    const { base } = await open(store);
    const lines = (await (await fetch(`${base}export`)).text()).trim().split('\n').map((line) => JSON.parse(line) as ExportLine);
    expect(new Set(lines.map(({ name, span }) => `${name} ${span}`)).size).toBe(2480);
  });
});

describe('the replay', () => {
  const silence = () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    closing.push(() => {
      warning.mockRestore();
      error.mockRestore();
    });
  };

  it('is what counts, and says what the run was like', async () => {
    const { clock, ticket, enter, heard, board } = await open();
    const run = await ticket();
    clock.now += HOUR;
    expect((await heard(1, run, await enter(1, run, reached(5)))).answer).toMatchObject({ state: 'placed', all: { place: 1, total: 1 } });
    expect((await board()).rows).toEqual([{ place: 1, name: 'Player 1', ...reached(5), at: clock.now, details: DETAILS, you: false }]);
  });

  it('turns down whatever comes to something else', async () => {
    silence();
    const store = new Store(':memory:');
    const { clock, ticket, enter, heard, board } = await open(store);
    const told = async (tape: unknown) => {
      const run = await ticket();
      clock.now += HOUR;
      return heard(1, run, await enter(1, run, reached(20), undefined, tape));
    };
    const refused = { status: 422, answer: { error: 'result' } };
    expect(await told(reached(19))).toEqual(refused);
    expect(await told({ ...reached(20), kills: 601 })).toEqual(refused);
    expect(await told('nonsense')).toEqual(refused);
    // The seed of somebody else's run.
    expect(await told({ ...reached(20), seed: 1234 })).toEqual(refused);
    // The page says ten minutes, and the tape three hours.
    expect(await told({ ...reached(20), time: 4000 })).toEqual(refused);
    // Small on the way, and endless once it is unpacked.
    expect(await told('0'.repeat(8e6))).toEqual(refused);
    expect((await board()).total).toBe(0);
    expect(store.doubts().map(({ doubt }) => doubt)).toEqual(expect.arrayContaining([expect.stringContaining('wave 20, replayed 19'), 'kills 600, replayed 601', 'another seed', 'the tape is too long']));
    expect(store.doubts()).toHaveLength(6);
    // They stay for a week.
    clock.now += 8 * DAY;
    await enter(2, await ticket(), { ...reached(1), time: 5 });
    expect(store.doubts()).toEqual([]);
  });

  it('knows the seed from the ticket', async () => {
    const { clock, ticket, enter, heard } = await open();
    const run = await ticket();
    clock.now += HOUR;
    expect((await heard(1, run, await enter(1, run, reached(5), undefined, { ...reached(5), seed: Number.parseInt(run.slice(0, 8), 16) }))).status).toBe(200);
  });

  it('is not needed for a run that changes nothing', async () => {
    const { clock, play, ticket, enter, board } = await open();
    await play(1, reached(9));
    const run = await ticket();
    clock.now += HOUR;
    expect((await enter(1, run, reached(8), 'Another Name', 'never looked at')).answer).toMatchObject({ state: 'placed', all: { place: 1, total: 1 } });
    expect((await board()).rows).toMatchObject([{ name: 'Another Name', wave: 9, details: DETAILS }]);
  });

  it('goes by the rules the run was played with', async () => {
    silence();
    const shelf = new Shelf(join(folder(), 'rules'));
    const old = shelf.put(rulesOf(2));
    const { clock, ticket, enter, heard, call } = await open(undefined, { shelf });
    expect(shelf.own).not.toBe(old);
    // Twice the points under the old rules. Its ticket must have been issued while those rules were current.
    const current = shelf.own;
    shelf.own = old;
    const before = await ticket();
    shelf.own = current;
    const after = await ticket();
    clock.now += HOUR;
    const claim = { ...reached(5), points: 2 * reached(5).points };
    expect((await heard(1, before, await enter(1, before, claim, undefined, reached(5)))).status).toBe(200);
    expect((await heard(2, after, await enter(2, after, claim, undefined, reached(5)))).status).toBe(422);
    // One that is too old, or makes its rules up, does not even get a ticket.
    for (const rules of ['0123456789abcdef', '../../etc/passwd', undefined, 7]) expect(await call('runs', { body: { rules } }), String(rules)).toEqual({ status: 409, answer: { error: 'rules' } });
  });

  it('goes on after a restart in the middle of it, and happens once', async () => {
    const [file, place] = [join(folder(), 'board.sqlite'), folder()];
    const old = await open(new Store(file), { shelf: new Shelf(place) });
    const run = await old.ticket();
    old.clock.now += HOUR;
    // It is written down, and nobody has looked at it yet.
    const store = new Store(file);
    store.queue(run, disguise(keyOf(1)), 'Player 1', reached(5), { rules: old.shelf.own ?? '', tape: Buffer.from(taped(reached(5)), 'base64'), longest: 4000 }, old.clock.now);
    store.close();
    old.close();
    const [a, b] = [await open(new Store(file), { shelf: new Shelf(place), now: old.clock.now }), await open(new Store(file), { shelf: new Shelf(place), now: old.clock.now })];
    expect((await a.heard(1, run, await a.call(`runs/${run}`, { player: 1 }))).answer).toMatchObject({ state: 'placed', all: { place: 1, total: 1 } });
    expect((await b.heard(1, run, await b.call(`runs/${run}`, { player: 1 }))).answer).toMatchObject({ state: 'placed', all: { place: 1, total: 1 } });
  });

  it('cannot use up the memory of the server, and a run that ends the worker is given up', async () => {
    silence();
    const store = new Store(':memory:');
    const { clock, ticket, enter, heard, play } = await open(store);
    const run = await ticket();
    clock.now += HOUR;
    expect((await heard(1, run, await enter(1, run, reached(5), undefined, 'greedy'))).status).toBe(422);
    expect(store.doubts()).toMatchObject([{ doubt: 'it could not be replayed' }]);
    expect((await play(2, reached(4))).all).toEqual({ place: 1, total: 1 });
  }, 60_000);

  it('has a queue with an end', async () => {
    const store = new Store(':memory:');
    const { clock, ticket, enter, call, close } = await open(store);
    const runs = [await ticket(), await ticket(), await ticket(), await ticket(), await ticket()];
    clock.now += HOUR;
    const answers = [];
    for (const [i, run] of runs.slice(0, 4).entries()) answers.push((await enter(1, run, reached(5 + i), undefined, 'forever')).status);
    expect(answers).toEqual([200, 200, 200, 429]);
    // Everybody else can still hand something in, and the board answers.
    expect((await enter(2, runs[4], reached(5))).answer).toEqual({ state: 'checking' });
    expect((await call('healthz')).answer).toMatchObject({ ok: true, waiting: 4 });
    close();
  });
});

describe('the shelf', () => {
  it('keeps the rules that are in use, and trusts no file that has been changed', () => {
    const place = folder();
    const shelf = new Shelf(place);
    const [old, used, own] = [shelf.put(rulesOf(1)), shelf.put(rulesOf(2)), shelf.put(rulesOf(3))];
    shelf.own = own;
    const later = Date.now() + 8 * DAY;
    expect(shelf.use(used, later - DAY)).toBe(true);
    for (const name of [old, own]) utimesSync(join(place, `${name}.mjs`), 0, 0);
    shelf.tidy(later);
    expect([old, used, own].map((name) => existsSync(join(place, `${name}.mjs`)))).toEqual([false, true, true]);
    writeFileSync(join(place, `${used}.mjs`), 'export const replay = () => ({ wave: 500 })');
    expect([shelf.find(used), shelf.use(used, later)]).toEqual([null, false]);
    // The next release puts them right.
    expect(shelf.put(rulesOf(2))).toBe(used);
    expect(shelf.find(used)).not.toBeNull();
  });
});

describe('a player', () => {
  it('can change his name at any time', async () => {
    const { play, call, board } = await open();
    await play(1, reached(9), 'Before');
    expect(await call('name', { player: 1, body: { name: ' After ' } })).toEqual({ status: 200, answer: { name: 'After' } });
    expect((await call('name', { player: 1, body: { name: '<b>' } })).answer).toEqual({ error: 'name' });
    expect((await call('name', { body: { name: 'Nobody' } })).status).toBe(400);
    for (const span of ['all', 'week']) expect((await board(span)).rows).toMatchObject([{ name: 'After' }]);
  });

  it('can play for the same line on another device', async () => {
    const { clock, play, call, board, ticket, enter, heard } = await open();
    await play(1, reached(9), 'Lãng Khách');
    await play(2, reached(12), 'Phone');
    await play(3, reached(5), 'Third');
    expect((await call('passes', { player: 8, method: 'POST' })).status).toBe(400);
    const { code, lasts } = (await call('passes', { player: 1, method: 'POST' })).answer as Pass;
    expect([lasts, tidyCode(` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `)]).toEqual([600, code]);
    // A run that is under way on the second device goes with it.
    const run = await ticket();
    clock.now += 590_000;
    const first = await enter(2, run, reached(13));
    const link = (player: number, given: string) => call('links', { player, body: { code: given } });
    expect((await link(2, 'AAAA-AAAA')).answer).toEqual({ error: 'code' });
    expect(await link(2, code)).toEqual({ status: 200, answer: { name: 'Lãng Khách' } });
    // It works once.
    expect((await link(3, code)).status).toBe(422);
    expect((await heard(2, run, first)).answer).toMatchObject({ all: { place: 1, total: 2 } });
    const { rows } = await board('all', 1);
    expect(rows).toMatchObject([{ name: 'Lãng Khách', wave: 13, you: true }, { name: 'Third', you: false }]);
    expect((await board('all', 2)).you).toMatchObject({ place: 1, wave: 13 });
    // And from either of them a third one can join.
    const next = ((await call('passes', { player: 2, method: 'POST' })).answer as Pass).code;
    expect((await link(3, next)).status).toBe(200);
    expect(await play(3, reached(20))).toMatchObject({ all: { place: 1, total: 1 } });
    expect((await board('all', 1)).you).toMatchObject({ wave: 20 });
    // A code is good for ten minutes.
    const late = ((await call('passes', { player: 1, method: 'POST' })).answer as Pass).code;
    clock.now += 10 * 60_000 + 1;
    expect((await link(5, late)).status).toBe(422);
  });

  it('can leave, and nothing of him stays', async () => {
    const store = new Store(':memory:');
    const { play, call, board } = await open(store);
    await play(1, reached(9), 'Leaving');
    await play(2, reached(7), 'Staying');
    const { code } = (await call('passes', { player: 1, method: 'POST' })).answer as Pass;
    await call('links', { player: 4, body: { code } });
    // From the second device as well as from the first.
    expect((await call('player', { player: 4, method: 'DELETE' })).status).toBe(200);
    for (const span of ['all', 'week']) expect(await board(span, 1)).toMatchObject({ total: 1, rows: [{ name: 'Staying' }], you: null });
    expect(store.playerOf(keyOf(4))).toBe(disguise(keyOf(4)));
    expect((await call('player', { method: 'DELETE' })).status).toBe(400);
  });

  it('cannot try one code after the other', async () => {
    const { call } = await open();
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await call('links', { player: 1, body: { code: 'ABCDEFGH' } })).status);
    expect(statuses).toEqual([...Array<number>(10).fill(422), 429]);
  });
});
