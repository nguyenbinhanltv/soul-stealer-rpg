/** The board server: who stands where, what it believes, and what it turns down. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../server/api.ts';
import { isPossible, Turnstile } from '../server/limits.ts';
import { PLAYER_HEADER, tidyName, type Board, type RunResult, type Standing, type Ticket } from '../server/protocol.ts';
import { Store, weekOf } from '../server/store.ts';
import { BIOME_ORDER } from '../src/game/config';
import { playRun, type Skill } from './bot';

const WEDNESDAY = Date.UTC(2026, 11, 23, 12);
const HOUR = 3600_000;
const DAY = 24 * HOUR;

const keyOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Something a run could have come to. */
const reached = (wave: number, extra = 0): RunResult => ({ wave, points: (25 * wave * (wave - 1)) / 2 + 300 * wave + extra, kills: 30 * wave, time: 40 * wave });

const closing: (() => void)[] = [];
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
});

/** A server of its own, with a clock that only the test moves. */
async function open(store: Store | null = new Store(':memory:')) {
  const clock = { now: WEDNESDAY };
  const server: Server = createServer(createApi(store, () => clock.now));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closing.push(() => {
    server.close();
    server.closeAllConnections();
    store?.close();
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/`;

  const call = async (path: string, { player, body, headers }: { player?: number; body?: unknown; headers?: Record<string, string> } = {}) => {
    const response = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(player !== undefined && { [PLAYER_HEADER]: keyOf(player) }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: response.status, answer: (await response.json()) as unknown };
  };
  const ticket = async () => ((await call('runs', { body: {} })).answer as Ticket).run;
  const enter = (player: number, run: string, result: RunResult, name = `Player ${player}`) => call('scores', { player, body: { run, name, ...result } });
  /** Plays a run for as long as the result says, and hands it in. */
  const play = async (player: number, result: RunResult, name?: string) => {
    const run = await ticket();
    clock.now += result.time * 1000;
    const { status, answer } = await enter(player, run, result, name);
    expect(status, JSON.stringify(answer)).toBe(200);
    return answer as Standing;
  };
  const board = async (span: 'all' | 'week' = 'all', player?: number) => (await call(`scores?span=${span}`, { player })).answer as Board;
  return { clock, call, ticket, enter, play, board };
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
    expect(await play(1, reached(12))).toEqual({ all: { place: 1, total: 2 }, week: { place: 1, total: 2 } });
    expect(await play(1, reached(3))).toEqual({ all: { place: 1, total: 2 }, week: { place: 1, total: 2 } });
    expect((await board()).rows.map(({ name, wave }) => [name, wave])).toEqual([['Player 1', 12], ['Player 2', 10]]);
  });

  it('begins anew every Monday on the board of the week', async () => {
    expect(['2026-12-20T23:59:59Z', '2026-12-21T00:00:00Z', '2026-12-27T23:59:59Z', '2027-01-01T08:00:00Z'].map((day) => weekOf(Date.parse(day)))).toEqual(['2026-12-14', '2026-12-21', '2026-12-21', '2026-12-28']);
    const { clock, play, board } = await open();
    await play(1, reached(20));
    clock.now += 7 * DAY;
    expect((await board('week')).rows).toEqual([]);
    await play(2, reached(4));
    expect(await play(1, reached(3))).toEqual({ all: { place: 1, total: 2 }, week: { place: 2, total: 2 } });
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
});

describe('a ticket', () => {
  it('counts once, for whoever used it first', async () => {
    const { clock, ticket, enter, board } = await open();
    const run = await ticket();
    clock.now += HOUR;
    expect((await enter(1, run, reached(5))).status).toBe(200);
    expect(await enter(2, run, reached(6))).toEqual({ status: 409, answer: { error: 'ticket' } });
    // His browser may not have heard the first answer. Asking again changes the name, but not the result.
    expect((await enter(1, run, reached(30), 'Kiếm Khách')).status).toBe(200);
    expect((await board()).rows).toMatchObject([{ name: 'Kiếm Khách', wave: 5 }]);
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
    expect((await enter(1, run, reached(5))).status).toBe(200);
  });

  it('has to fit together', () => {
    const fair = reached(20);
    expect(isPossible(fair, 900)).toBe(true);
    for (const wrong of [{ wave: 0 }, { wave: 2.5 }, { wave: 40 }, { wave: 1e9 }, { points: 100 }, { points: 1e6 }, { points: Number.NaN }, { kills: -1 }, { kills: 5000 }, { time: 60 }, { time: Infinity }, { time: 2000 }]) {
      expect(isPossible({ ...fair, ...wrong }, 900), JSON.stringify(wrong)).toBe(false);
    }
  });

  it('that a real run comes to is always believed', () => {
    const skills: Skill[] = [{ reaction: 0.42, awareness: 0.45 }, { reaction: 0.26, awareness: 0.8 }, { reaction: 0.1, awareness: 1 }];
    let doubted = '';
    for (let i = 0; i < 6; i++) {
      playRun({
        seed: 40 + i,
        biome: BIOME_ORDER[i % 3],
        skill: skills[i % 3],
        inspect: false,
        maxSeconds: 5400,
        onTick: ({ state: { wave, rank, stats, tick } }) => {
          const result = { wave: wave.number, points: rank.points, kills: stats.kills, time: stats.time };
          if (tick % 30 === 0 && !isPossible(result, stats.time)) doubted ||= JSON.stringify(result);
        },
      });
    }
    expect(doubted).toBe('');
  }, 60_000);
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
    const { call, ticket } = await open();
    const run = await ticket();
    const body = { run, name: 'Someone', ...reached(1) };
    const quiet = async (path: string, options: Parameters<typeof call>[1]) => (await call(path, options)).status;
    expect(await quiet('scores', { player: 1, body: '{' })).toBe(400);
    expect(await quiet('scores', { player: 1, body: '[]' })).toBe(400);
    expect(await quiet('scores', { player: 1, body: { ...body, run: 'x' } })).toBe(400);
    expect(await quiet('scores', { body })).toBe(400);
    expect(await quiet('scores', { player: 1, body, headers: { 'Content-Type': 'text/plain' } })).toBe(415);
    expect(await quiet('scores', { player: 1, body: { ...body, name: 'x'.repeat(3000) } })).toBe(413);
    expect(await quiet('nothing', {})).toBe(404);
    expect(await quiet('healthz', {})).toBe(200);
  });

  it('has patience with an address, but not without end', async () => {
    const turnstile = new Turnstile(2, 1);
    expect([0, 1, 2].map((now) => turnstile.pass('a', now))).toEqual([true, true, false]);
    expect([turnstile.pass('b', 3), turnstile.pass('a', 60_001)]).toEqual([true, true]);
    const { call, clock } = await open();
    const from = (address: string) => call('runs', { body: {}, headers: { 'CF-Connecting-IP': address } });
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

describe('the file', () => {
  const folder = () => {
    const path = mkdtempSync(join(tmpdir(), 'board-'));
    closing.push(() => rmSync(path, { recursive: true }));
    return path;
  };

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
    expect(copy.board('all', null, 10, WEDNESDAY).rows).toMatchObject([{ name: 'Lữ Khách', wave: 7 }]);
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
});
