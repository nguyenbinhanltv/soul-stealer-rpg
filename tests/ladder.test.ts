/** The player's side of the leaderboard, against a real board server that now and then cannot be reached. */
import { getEventListeners } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../server/api.ts';
import { Judge } from '../server/judge.ts';
import { PAGE, seedOf, type BoardRow } from '../server/protocol.ts';
import { Shelf } from '../server/shelf.ts';
import { Store } from '../server/store.ts';
import { bundleRules } from '../scripts/rules.ts';
import { DEFAULTS, flags } from '../src/flags';
import { isDaily } from '../src/game/daily';
import { outcomeOf } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { CallingId, OathId } from '../src/game/types';
import { Ladder, type Receipts } from '../src/net/ladder';
import { HudStore } from '../src/ui/store';
import { IDLE } from './bot';

/** The page waits a hundred times as fast here, but the judge, who gives a run minutes, keeps his patience. */
const HASTE = 100;
const A_MINUTE = 60_000;
const A_DAY = 24 * 60 * A_MINUTE;
const wait = globalThis.setTimeout;
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const closing: (() => void)[] = [];
let rules = '';
beforeAll(async () => {
  rules = (await bundleRules()).code;
});

/** What a browser keeps between two visits. */
class Drawer {
  private readonly kept = new Map<string, string>();
  getItem = (key: string) => this.kept.get(key) ?? null;
  setItem = (key: string, value: string) => void this.kept.set(key, value);
  removeItem = (key: string) => void this.kept.delete(key);
}

/** `away` is how many requests in a row will find nobody there. */
const line = { base: '', away: 0, asked: [] as string[], proofs: [] as unknown[], callings: [] as unknown[] };
const own = globalThis.fetch;

beforeEach(() => {
  Object.assign(line, { base: '', away: 0, asked: [], proofs: [], callings: [] });
  vi.stubGlobal('setTimeout', (work: () => void, ms = 0, ...rest: unknown[]) => wait(work, ms < A_MINUTE ? ms / HASTE : ms, ...rest));
  vi.stubGlobal('localStorage', new Drawer());
  vi.stubGlobal('fetch', (path: string, options?: RequestInit) => {
    line.asked.push(path);
    if (path === '/api/scores') {
      const { prove, calling } = JSON.parse(String(options?.body));
      line.proofs.push(prove);
      line.callings.push(calling);
    }
    if (line.away > 0) {
      line.away--;
      return Promise.reject(new TypeError('fetch failed'));
    }
    return own(line.base + path, options);
  });
});
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
  vi.unstubAllGlobals();
});

/** A board of its own, whose clock runs on while a run is played. */
async function openBoard(shelved = rules) {
  // From noon on, so that no run reaches into the trial of the next day.
  const clock = { now: Math.floor(Date.now() / A_DAY) * A_DAY + A_DAY / 2 };
  const store = new Store(':memory:');
  const shelf = new Shelf();
  shelf.own = shelf.put(shelved);
  const judge = new Judge(store, shelf);
  const server = createServer(createApi({ store, judge }, () => clock.now));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  line.base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  closing.push(() => {
    judge.close();
    server.closeAllConnections();
    server.close();
    store.close();
  });
  return { clock, store, shelf };
}

/** Opens the page. */
function visit(receipts?: Receipts) {
  const hud = new HudStore();
  const ladder = new Ladder(hud, true, receipts);
  closing.push(() => ladder.dispose());
  const until = (test: (state: ReturnType<HudStore['get']>) => boolean) => vi.waitFor(() => expect(test(hud.get()), JSON.stringify([hud.get().entry, hud.get().ladder.state, hud.get().own])).toBe(true), { timeout: 20_000, interval: 5 });
  /** Until there is a ticket for the next run. */
  const ready = () => vi.waitFor(() => expect((ladder as unknown as { tickets: { usual: object | null } }).tickets.usual).not.toBeNull(), { timeout: 20_000, interval: 5 });
  return { hud, ladder, until, ready };
}

it('releases each replay poll after its timeout and cancels a pending one on disposal', async () => {
  const ladder = new Ladder(new HudStore(), false);
  const polling = ladder as unknown as { rest(ms: number): Promise<void>; abort: AbortController };
  const listeners = () => getEventListeners(polling.abort.signal, 'abort').length;
  for (let n = 0; n < 15; n++) {
    await polling.rest(100);
    expect(listeners()).toBe(0);
  }
  const last = polling.rest(30_000);
  expect(listeners()).toBe(1);
  ladder.dispose();
  await last;
  expect(listeners()).toBe(0);
  await polling.rest(30_000);
  expect(listeners()).toBe(0);
});

/** He stands still until he falls. */
function play(ladder: Ladder, clock: { now: number }, seed?: number, calling: CallingId = 'sword', vows: readonly OathId[] = []) {
  seed ??= ladder.begin(calling, vows.length > 0);
  const sim = recorded(createSim());
  sim.startRun({ seed, biome: 'winter', calling, vows });
  while (sim.state.phase === 'playing') {
    sim.step(IDLE);
    sim.drainEvents();
  }
  const { details, ...result } = outcomeOf(sim.state);
  clock.now += result.time * 1000;
  ladder.finish(outcomeOf(sim.state), sim.takeTape());
  return { result, details, seed };
}

it('takes an honest run from the title to its place, and asks for the name only once', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, until, ready } = visit();
  await ready();
  const { result, details } = play(ladder, clock);
  expect(hud.get().entry).toEqual({ state: 'unsigned' });

  const seen: string[] = [];
  hud.subscribe(() => seen.at(-1) !== hud.get().entry.state && seen.push(hud.get().entry.state));
  await ladder.sign('  Kiếm   Khách ');
  expect(seen.filter((state) => state !== 'unsigned')).toEqual(['sending', 'checking', 'placed']);
  expect(line.callings).toEqual(['sword']);
  await ladder.load('all');
  expect(hud.get().ladder.board?.rows).toMatchObject([{ place: 1, name: 'Kiếm Khách', you: true, details, ...result }]);

  await ready();
  play(ladder, clock);
  await until(({ entry }) => entry.state === 'placed');
});

it('hands in the runs of whoever he plays as, and shows the board of one calling or of everybody', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, until, ready } = visit();
  expect(hud.get().taken).toBeNull();
  await ready();
  expect(hud.get().taken).toEqual(['sword', 'fist', 'seal']);
  play(ladder, clock, undefined, 'fist');
  await ladder.sign('Kiếm Khách');
  expect(line.callings).toEqual(['fist']);
  expect(hud.get().entry).toMatchObject({ standing: { all: { place: 1, total: 1 }, own: { calling: 'fist', all: { place: 1, total: 1 } } } });
  await ready();
  play(ladder, clock, undefined, 'seal');
  await until(({ entry }) => entry.state === 'placed');
  // The better of the two is his line among everybody, and each is one of its own.
  const shown = () => hud.get().ladder.board?.rows.map(({ details }) => details?.calling);
  await ladder.load('all', 1, 'seal');
  expect([hud.get().ladder.calling, shown()]).toEqual(['seal', ['seal']]);
  // The next span is that of the same calling, until he turns to another.
  await ladder.load('week');
  expect([hud.get().ladder.board?.calling, shown()]).toEqual(['seal', ['seal']]);
  await ladder.load('week', 1, 'sword');
  expect(hud.get().ladder.board).toMatchObject({ calling: 'sword', total: 0, rows: [] });
  await ladder.load('week', 1, null);
  expect([hud.get().ladder.board?.calling, shown()?.length]).toEqual([null, 1]);
});

it('hands in a run of Tầng Kiếp as such, and shows the board of as many rules, first among his own calling', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, ready } = visit();
  await ready();
  expect(hud.get().takesSworn).toBe(true);
  play(ladder, clock, undefined, 'fist', ['frail', 'hunted']);
  await ladder.sign('Kiếm Khách');
  expect(line.callings).toEqual(['fist-frail-hunted']);
  expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { sworn: { rules: 2, place: 1, total: 1, own: { calling: 'fist', place: 1, total: 1 } }, all: { total: 0 } } });
  // Among the usual boards he was looking at that of the seal masters.
  await ladder.load('all', 1, 'seal');
  hud.set({ calling: 'fist' });
  const shown = () => [hud.get().ladder.span, hud.get().ladder.calling, hud.get().ladder.board?.calling, hud.get().ladder.board?.total];
  await ladder.load('sworn-2');
  expect(hud.get().ladder.board).toMatchObject({ calling: 'fist', rows: [{ name: 'Kiếm Khách', details: { calling: 'fist', vows: ['frail', 'hunted'] } }] });
  // Whoever he has turned to stays for another number of rules, until his next run.
  await ladder.load('sworn-2', 1, null);
  expect(shown()).toEqual(['sworn-2', null, null, 1]);
  await ladder.load('sworn-1');
  expect(shown()).toEqual(['sworn-1', null, null, 0]);
  await ladder.load('sworn-2', 1, 'seal');
  expect(shown()).toEqual(['sworn-2', 'seal', 'seal', 0]);
  // The usual ones begin with that of everybody again.
  await ladder.load('all');
  expect(shown()).toEqual(['all', null, null, 0]);
  await ladder.load('sworn-2');
  expect(shown()).toEqual(['sworn-2', 'seal', 'seal', 0]);
  ladder.begin('fist', true);
  await ladder.load('sworn-2');
  expect(shown()).toEqual(['sworn-2', 'fist', 'fist', 1]);
});

it('shows the boards of Tầng Kiếp among everybody without the switch that tells the callings apart', async () => {
  await openBoard();
  const { hud, ladder } = visit();
  Object.assign(flags, { tower_classes: false });
  closing.push(() => Object.assign(flags, DEFAULTS));
  hud.set({ calling: 'fist' });
  await ladder.load('sworn-1');
  expect(hud.get().ladder).toMatchObject({ span: 'sworn-1', state: 'ready', calling: null, board: { calling: null } });
});

describe('a board with those of Tầng Kiếp for everybody alone', () => {
  /** The one of the release before answers with that whoever is asked for, and says nothing of his place among his own. */
  const older = () => {
    const { fetch } = globalThis;
    const back = { now: true };
    vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
      const answer = await fetch(back.now && path.includes('span=sworn') ? path.replace(/&calling=\w+/, '') : path, options);
      if (!back.now || !/\/(runs|scores)/.test(path) || !answer.ok) return answer;
      const { sworn, ...rest } = await answer.json();
      const { own, ...place } = sworn ?? {};
      return Response.json({ ...rest, ...(sworn && { sworn: place }) }, answer);
    });
    return back;
  };

  it('is shown for what it is, with no choice of a calling, until the new one is there', async () => {
    const { clock, store } = await openBoard();
    const back = older();
    const { hud, ladder, ready } = visit();
    await ready();
    play(ladder, clock, undefined, 'fist', ['frail']);
    await ladder.sign('Kiếm Khách');
    expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { sworn: { rules: 1, place: 1, total: 1 } } });
    hud.set({ calling: 'fist' });
    await ladder.load('sworn-1');
    expect(hud.get()).toMatchObject({ swornMixed: true, ladder: { span: 'sworn-1', state: 'ready', calling: null, board: { calling: null, total: 1 } } });
    // The usual ones are as ever.
    await ladder.load('all', 1, 'fist');
    expect(hud.get()).toMatchObject({ swornMixed: true, ladder: { calling: 'fist', board: { calling: 'fist' } } });
    back.now = false;
    await ladder.load('sworn-1');
    expect(hud.get()).toMatchObject({ swornMixed: false, ladder: { calling: 'fist', board: { calling: 'fist', total: 1 } } });
    // It is back while he reads on. Its lines are not put behind those of a calling.
    const id = store.begin(clock.now - A_MINUTE);
    store.queue(id, 'another', 'Người Khác', { wave: 9, points: 9000, kills: 90, time: 500 }, { rules: '', tape: new Uint8Array(1), longest: 999 }, clock.now, null, 'seal-frail');
    store.settle(id, { calling: 'seal', vows: ['frail'], season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} });
    back.now = true;
    await ladder.extend('after');
    expect(hud.get()).toMatchObject({ swornMixed: true, ladder: { calling: null } });
    expect(hud.get().ladder.board?.rows.map(({ place }) => place)).toEqual([2]);
  });
});

describe('a board from before Tầng Kiếp', () => {
  /** It has no word of them, and what it does not know is no calling to it. */
  const older = (hides = true) => {
    const { fetch } = globalThis;
    vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
      const said = options?.body ? JSON.parse(String(options.body)) : {};
      if (said.calling?.includes('-') || path.includes('sworn')) return Response.json({ error: 'request' }, { status: 400 });
      const answer = await fetch(path, options);
      if (!hides || !/\/(runs|scores)/.test(path) || !answer.ok) return answer;
      const { vows, ...rest } = await answer.json();
      return Response.json(rest, answer);
    });
  };

  it('is not asked about them, keeps its ticket for a usual run, and shows the board of everybody instead', async () => {
    const { clock } = await openBoard();
    older();
    const { hud, ladder, ready } = visit();
    await ready();
    expect(hud.get()).toMatchObject({ takesSworn: false, taken: ['sword', 'fist', 'seal'] });
    line.asked = [];
    play(ladder, clock, undefined, 'sword', ['frail']);
    expect([hud.get().entry, line.asked]).toEqual([{ state: 'untaken', sworn: true }, []]);
    await ladder.load('sworn-1');
    expect(hud.get().ladder).toMatchObject({ span: 'all', state: 'ready' });
    play(ladder, clock);
    await ladder.sign('Kiếm Khách');
    expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { all: { place: 1 } } });
  });

  it('may be back while such a run goes on, and then says the same', async () => {
    const { clock } = await openBoard();
    const { hud, ladder, ready } = visit();
    await ready();
    older(false);
    play(ladder, clock, undefined, 'sword', ['frail']);
    await ladder.sign('Kiếm Khách');
    expect(hud.get().entry).toEqual({ state: 'untaken', sworn: true });
    expect(localStorage.getItem('hon-kiem.unsent')).toBeNull();
  });
});

it('hears of a board without the sworn even where it is given no ticket, because that board has other rules', async () => {
  const { clock, shelf } = await openBoard();
  vi.spyOn(shelf, 'use').mockReturnValue(null as never);
  const fetch = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    const answer = await fetch(path, options);
    if (!path.includes('/scores?') || !answer.ok) return answer;
    const { vows, ...rest } = await answer.json();
    return Response.json(rest, answer);
  });
  const { hud, ladder, until } = visit();
  await until(({ outdated }) => outdated);
  expect(hud.get().takesSworn).toBeNull();
  const seed = ladder.begin('sword', true);
  await until(({ takesSworn }) => takesSworn === false);
  play(ladder, clock, seed, 'sword', ['frail']);
  expect(hud.get().entry).toEqual({ state: 'untaken', sworn: true });
  await ladder.load('sworn-1');
  expect(hud.get().ladder).toMatchObject({ span: 'all', state: 'ready' });
});

describe('a board from before there was a choice', () => {
  /** It says nothing of callings with its tickets and its boards, and turns down whatever it does not know. */
  const older = (hides = true) => {
    const { fetch } = globalThis;
    vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
      const said = options?.body ? JSON.parse(String(options.body)) : {};
      if ((said.calling ?? 'sword') !== 'sword') return Response.json({ error: 'request' }, { status: 400 });
      const answer = await fetch(path, options);
      if (!hides || !/\/(runs|scores)/.test(path) || !answer.ok) return answer;
      const { callings, ...rest } = await answer.json();
      return Response.json(rest, answer);
    });
  };

  it('is handed the runs of the swordsman, and is not asked about the others', async () => {
    const { clock } = await openBoard();
    older();
    const { hud, ladder, ready } = visit();
    await ready();
    expect(hud.get().taken).toEqual(['sword']);
    line.asked = [];
    play(ladder, clock, undefined, 'fist');
    expect(hud.get().entry).toEqual({ state: 'untaken' });
    expect(line.asked).toEqual([]);
    expect(localStorage.getItem('hon-kiem.unsent')).toBeNull();
    // It has no board of theirs, so he is shown that of everybody.
    await ladder.load('all', 1, 'fist');
    expect(hud.get().ladder).toMatchObject({ state: 'ready', calling: null });
    // The ticket is still there.
    play(ladder, clock);
    await ladder.sign('Kiếm Khách');
    expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { all: { place: 1 } } });
  });

  it('may be back while a run goes on, and then says the same', async () => {
    const { clock } = await openBoard();
    const { hud, ladder, ready } = visit();
    await ready();
    older(false);
    play(ladder, clock, undefined, 'seal');
    await ladder.sign('Kiếm Khách');
    expect(hud.get().entry).toEqual({ state: 'untaken' });
    expect(localStorage.getItem('hon-kiem.unsent')).toBeNull();
  });
});

it('deals a seed of the board with every ticket, and a different one for each run', async () => {
  const { clock, store } = await openBoard();
  const { ladder, ready } = visit();
  const dealt: number[] = [];
  const begin = store.begin.bind(store);
  vi.spyOn(store, 'begin').mockImplementation((...args) => {
    const run = begin(...args);
    dealt.push(seedOf(run));
    return run;
  });
  for (let i = 0; i < 3; i++) {
    await ready();
    const { seed } = play(ladder, clock);
    expect(dealt).toContain(seed);
  }
  expect(new Set(dealt).size).toBe(dealt.length);
});

it('hands a run in by itself when the board was away for a moment', async () => {
  const { clock } = await openBoard();
  const { ladder, until, ready } = visit();
  await ready();
  play(ladder, clock);
  line.away = 4;
  void ladder.sign('Lan');
  await until(({ entry }) => entry.state === 'placed');
});

it('says so when a browser cannot pack a run, and lets him try again', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, ready } = visit();
  await ready();
  vi.stubGlobal('CompressionStream', class {
    constructor() {
      throw new TypeError('Unsupported compression format');
    }
  });
  play(ladder, clock, undefined, 'fist');
  // Nobody waits for the packing, nor for what the button sets off, so a rejection of either would be nobody's.
  await new Promise((done) => wait(done, 20));
  await ladder.sign('Lan');
  expect(hud.get().entry).toEqual({ state: 'refused', reason: 'down', again: true });
  expect(line.asked).not.toContain('/api/scores');
});

it('says so when the board stays away, and keeps the run for the next visit', async () => {
  const { clock, store } = await openBoard();
  const first = visit();
  await first.ready();
  const { result } = play(first.ladder, clock);
  await first.ladder.sign('Lan');
  await first.until(({ entry }) => entry.state === 'placed');
  store.remove(store.top('all', 1)[0].player);

  await first.ready();
  line.away = 1000;
  const { result: second } = play(first.ladder, clock);
  await first.until(({ entry }) => entry.state === 'refused');
  expect(first.hud.get().entry).toEqual({ state: 'refused', reason: 'down', again: true });
  first.ladder.dispose();
  expect(store.top('all', 1)).toEqual([]);

  line.away = 0;
  visit();
  await vi.waitFor(() => expect(store.top('all', 1)).toMatchObject([{ name: 'Lan', wave: second.wave, points: second.points }]), { timeout: 20_000 });
  expect(result.wave).toBeGreaterThan(0);
  // It is not handed in twice.
  await vi.waitFor(() => expect(localStorage.getItem('hon-kiem.unsent')).toBeNull());
});

it('asks for a proof as long as somebody wants receipts, and tells them of every run that was counted', async () => {
  const { clock } = await openBoard();
  const receipts = { wanted: false, runs: [] as string[], earned: (run: string) => void receipts.runs.push(run) };
  const first = visit(receipts);
  await first.ready();
  play(first.ladder, clock);
  await first.ladder.sign('Lan');
  expect([line.proofs, receipts.runs]).toEqual([[undefined], []]);

  receipts.wanted = true;
  // Under another name it is the same run, and the end of it finds what that has brought.
  await first.ladder.sign('Mai');
  expect(first.hud.get().entry).toMatchObject({ state: 'placed', run: receipts.runs[0] });
  await first.ladder.sign('Lan');
  expect(receipts.runs).toEqual([receipts.runs[0], receipts.runs[0]]);
  receipts.runs = [];
  line.proofs = [];
  await first.ready();
  line.away = 1000;
  play(first.ladder, clock);
  await first.until(({ entry }) => entry.state === 'refused');
  expect(receipts.runs).toEqual([]);
  first.ladder.dispose();
  // The next page hands it in, and only that one hears of it.
  Object.assign(line, { away: 0, proofs: [] });
  visit(receipts);
  await vi.waitFor(() => expect(receipts.runs).toHaveLength(1), { timeout: 20_000 });
  expect(line.proofs).toEqual([true]);
});

it('asks for no proof of a trial of the day, which brings nothing', async () => {
  const { clock } = await openBoard();
  const receipts = { wanted: true, runs: [] as string[], earned: (run: string) => void receipts.runs.push(run) };
  const { hud, ladder, until, ready } = visit(receipts);
  await ladder.load('day');
  await until(({ daily }) => daily !== null);
  play(ladder, clock, ladder.beginDaily()!);
  await ladder.sign('Lan');
  expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { day: { place: 1 } } });
  expect([line.proofs, receipts.runs]).toEqual([[undefined], []]);
  await ready();
  play(ladder, clock);
  await until(({ entry }) => entry.state === 'placed');
  expect(line.proofs).toEqual([undefined, true]);
  expect(receipts.runs).toHaveLength(1);
});

it('lets the game begin without a board, and has a ticket as soon as there is one', async () => {
  const { clock } = await openBoard();
  line.away = 3;
  const { hud, ladder, ready, until } = visit();
  play(ladder, clock);
  expect(hud.get().entry).toEqual({ state: 'apart' });
  await ready();
  play(ladder, clock);
  expect(hud.get().entry).toEqual({ state: 'unsigned' });
  await ladder.sign('Lan');
  await until(({ entry }) => entry.state === 'placed');
});

it('notices that the game has moved on, and asks for no name in vain', async () => {
  const { clock } = await openBoard('export const replay = () => null;');
  const { hud, ladder, until } = visit();
  await until(({ outdated }) => outdated);
  play(ladder, clock);
  expect(hud.get().entry).toEqual({ state: 'refused', reason: 'rules', again: false });
});

it('finishes a ticket already issued before the new rules and rejects fresh requests for the old course', async () => {
  const { clock, shelf } = await openBoard();
  const { hud, ladder, ready, until } = visit();
  await ready();
  expect(hud.get().renewed).toBe(false);
  await ladder.sign('Lan');
  play(ladder, clock);
  await ladder.sign('Lan');
  // The release is there between two runs.
  shelf.own = shelf.put(`${rules}\n// Newer.`);
  await ready();
  play(ladder, clock);
  await until(({ entry, renewed }) => entry.state === 'placed' && renewed);
  await ready();
  play(ladder, clock);
  await until(({ entry }) => entry.state === 'refused');
  expect(hud.get().entry).toMatchObject({ state: 'refused', reason: 'rules' });
  await ready();
  play(ladder, clock, undefined, 'seal');
  await until(({ entry }) => entry.state === 'refused');
  expect(hud.get()).toMatchObject({ entry: { state: 'refused', reason: 'rules', again: false }, outdated: false });
  // It would be turned down the next time as well.
  expect(localStorage.getItem('hon-kiem.unsent')).toBeNull();
});

it('hands in nothing that a debug shortcut had a hand in', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, ready } = visit();
  await ready();
  const sim = recorded(createSim());
  sim.startRun({ seed: ladder.begin() });
  sim.debug.gotoWave(30);
  clock.now += 60_000;
  ladder.finish({ wave: 30, points: 9000, kills: 0, time: 1 }, sim.takeTape());
  expect(hud.get().entry).toEqual({ state: 'refused', reason: 'result', again: false });
  expect(line.asked.filter((path) => path === '/api/scores')).toEqual([]);
});

it('turns the pages of a long board without a gap, and finds the player in it', async () => {
  const { clock, store } = await openBoard();
  const lines = Array.from({ length: 180 }, (_, i) => ({ owner: `lost:salt:${i}`, span: 'all', name: `Player ${i}`, wave: 2 + i, points: 3000 + i, kills: 1, time: 900, at: clock.now, proven: null, details: null }));
  store.restoreExport(lines);
  const { hud, ladder, ready, until } = visit();
  await ready();
  play(ladder, clock);
  await ladder.sign('Lan');
  await until(({ entry }) => entry.state === 'placed');
  const rows = (): BoardRow[] => hud.get().ladder.board?.rows ?? [];
  const inOrder = () => rows().every(({ place }, i) => i === 0 || place === rows()[i - 1].place + 1);

  await ladder.load('all');
  expect([rows().length, rows()[0].place]).toEqual([PAGE, 1]);
  await ladder.extend('after');
  expect([rows().length, inOrder()]).toEqual([2 * PAGE, true]);
  const { opened } = hud.get().ladder;

  await ladder.load('all', 'me');
  expect(hud.get().ladder.opened).toBe(opened + 1);
  expect(rows().some(({ you }) => you)).toBe(true);
  while (rows()[0].place > 1) await ladder.extend('before');
  expect([rows().length, inOrder()]).toEqual([181, true]);

  // Whoever changes his mind gets what he asked for last.
  await Promise.all([ladder.load('week'), ladder.load('all')]);
  expect(hud.get().ladder).toMatchObject({ span: 'all', state: 'ready', board: { span: 'all' } });

  // What is there stays when the next page does not come.
  line.away = 1;
  await ladder.extend('after');
  expect([hud.get().ladder.state, rows().length]).toEqual(['failed', PAGE]);
});

it('takes a page that somebody else has sent in its place for a board that is away', async () => {
  const server = createServer((_, response) => response.setHeader('Content-Type', 'text/html').end('<!doctype html>'));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closing.push(() => (server.closeAllConnections(), server.close()));
  line.base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const { hud, ladder } = visit();
  await ladder.load('all');
  expect(hud.get().ladder).toMatchObject({ state: 'failed', board: null });
});

it('gives a line another name, shares it with a second device, and takes it off', async () => {
  const { clock, store } = await openBoard();
  const phone = visit();
  await phone.ready();
  play(phone.ladder, clock);
  await phone.ladder.sign('Lan');
  await phone.until(({ entry }) => entry.state === 'placed');

  await phone.ladder.rename('x');
  expect(phone.hud.get().own).toEqual({ state: 'failed', reason: 'name' });
  await phone.ladder.rename('Minh Châu');
  expect(phone.hud.get()).toMatchObject({ playerName: 'Minh Châu', own: { state: 'done', what: 'renamed' } });
  await phone.ladder.makeCode();
  const { own: pass } = phone.hud.get();
  if (pass.state !== 'code') throw new Error('no code');

  vi.stubGlobal('localStorage', new Drawer());
  const computer = visit();
  await computer.ladder.makeCode();
  expect(computer.hud.get().own).toEqual({ state: 'failed', reason: 'request' });
  await computer.ladder.useCode('nonsense');
  expect(computer.hud.get().own).toEqual({ state: 'failed', reason: 'code' });
  await computer.ladder.useCode(` ${pass.code.toLowerCase()} `);
  expect(computer.hud.get()).toMatchObject({ playerName: 'Minh Châu', own: { state: 'done', what: 'linked' } });
  await computer.until(({ ladder }) => ladder.board?.you?.name === 'Minh Châu');

  await computer.ladder.leave();
  expect(computer.hud.get()).toMatchObject({ playerName: '', own: { state: 'done', what: 'left' } });
  expect(store.top('all', 10)).toEqual([]);
});

it('takes the trial of the day by its own ticket, as often as he likes', async () => {
  const { clock } = await openBoard();
  const { hud, ladder, until, ready } = visit();
  await ready();
  expect([hud.get().daily, ladder.beginDaily()]).toEqual([null, null]);
  await ladder.load('day');
  await until(({ daily }) => daily !== null);
  const { day, seed } = hud.get().daily ?? { day: '', seed: 0 };
  expect(isDaily(seed)).toBe(true);
  expect(hud.get().ladder.board).toMatchObject({ span: 'day', day, rows: [] });

  const begun = ladder.beginDaily();
  expect(begun).toBe(seed);
  play(ladder, clock, seed);
  await ladder.sign('Kiếm Khách');
  expect(hud.get().entry).toMatchObject({ state: 'placed', standing: { all: { place: 0, total: 0 }, day: { place: 1, total: 1 } } });

  // The next ticket is there already, for the same trial.
  await vi.waitFor(() => expect((ladder as unknown as { tickets: { daily: object | null } }).tickets.daily).not.toBeNull(), { timeout: 20_000, interval: 5 });
  expect(ladder.beginDaily()).toBe(seed);
  // A run like any other is none.
  await ready();
  expect(isDaily(ladder.begin())).toBe(false);
});

it('plays the trial apart from the board when that is away, and never takes one for a usual run', async () => {
  await openBoard();
  const { hud, ladder, until, ready } = visit();
  await ready();
  await ladder.load('day');
  await until(({ daily }) => daily !== null);
  ladder.beginDaily();
  // No answer has come yet, so there is no other ticket.
  const seed = ladder.beginDaily();
  expect(seed).toBe(hud.get().daily?.seed);
  ladder.finish({ wave: 1, points: 0, kills: 0, time: 9 }, new Uint8Array(4));
  expect(hud.get().entry).toEqual({ state: 'apart' });
  ladder.begin();
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => (new Uint8Array((array as Uint32Array).buffer).fill(0xff), array));
  expect(isDaily(ladder.begin())).toBe(false);
  vi.restoreAllMocks();
});
