/** The seasons on the boards of the Tower: what counts for which, by a clock that only the test moves, and what the board does
 * while the open world, which keeps the calendar, is away. The other half is in tests/world/seasons.test.ts. */
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askTerms, follow } from '../server/almanac.ts';
import { isSpan, type Calling, type ExportLine, type RunDetails, type RunResult, type Span } from '../server/protocol.ts';
import { disguise, Store, weekOf } from '../server/store.ts';
import { latestAt, readTerms, termAfter, termAt, type Term } from '../server/terms.ts';

const MINUTE = 60_000,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR,
  WEEK = 7 * DAY;
/** A Monday. */
const FIRST = Date.UTC(2027, 2, 1);
/** Eight weeks, a week without any, and eight weeks again. */
const terms: Term[] = [
  { number: 1, begins: FIRST, ends: FIRST + 8 * WEEK, name: { vi: 'Mùa thứ nhất', en: 'Season One' } },
  { number: 2, begins: FIRST + 9 * WEEK, ends: FIRST + 17 * WEEK },
];
const [one, two] = terms;

const closing: (() => void)[] = [];
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
});
const folder = () => {
  const path = mkdtempSync(join(tmpdir(), 'seasons-'));
  closing.push(() => rmSync(path, { recursive: true, force: true }));
  return path;
};
const opened = (file = ':memory:') => {
  const store = new Store(file);
  let open = true;
  const close = () => {
    if (open) store.close();
    open = false;
  };
  closing.push(close);
  return Object.assign(store, { shut: close });
};

const reached = (wave: number, extra = 0): RunResult => ({ wave, points: 1000 * wave + extra, kills: 30 * wave, time: 40 * wave });
const detailed = (calling?: Calling): RunDetails => ({ ...(calling && { calling }), season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} });
const player = (n: number) => disguise(`key ${n}`);
/** Somebody hands a run in at this moment, and the judge finds it good. */
function play(store: Store, who: number, wave: number, at: number, calling: Calling = 'sword', judged = true) {
  const run = store.begin(at - 40 * wave * 1000, 'rules');
  store.queue(run, player(who), `Player ${who}`, reached(wave), { rules: 'rules', tape: new Uint8Array([1]), longest: 1e5 }, at, null, calling);
  if (judged) store.settle(run, detailed(calling));
  return () => store.settle(run, detailed(calling));
}
const on = (store: Store, span: Span, now: number, calling: Calling | null = null) => store.board(span, null, now, 1, calling).rows.map(({ name, wave }) => `${name}: ${wave}`);

describe('the calendar', () => {
  it('has one season at a time, from its first millisecond up to its end', () => {
    expect([FIRST - 1, FIRST, one.ends - 1, one.ends, two.begins - 1, two.begins].map((at) => termAt(terms, at)?.number)).toEqual([undefined, 1, 1, undefined, undefined, 2]);
    expect([FIRST - 1, FIRST, one.ends, two.begins].map((at) => termAfter(terms, at)?.number)).toEqual([1, 2, 2, undefined]);
    expect([FIRST - 1, FIRST, one.ends, two.ends].map((at) => latestAt(terms, at)?.number)).toEqual([undefined, 1, 1, 2]);
  });

  it('is read from another server only if it is one', () => {
    expect(readTerms({ now: 1, terms: [two, { ...one, secret: 'x' }] })).toEqual(terms);
    expect(readTerms({ terms: [] })).toEqual([]);
    for (const wrong of [null, {}, { terms: 'none' }, { terms: [{ ...one, ends: one.begins }] }, { terms: [{ ...one, name: { vi: 'Mùa' } }] }, { terms: [{ ...one, number: 0 }] }, { terms: [one, { ...two, begins: one.ends - 1 }] }, { terms: [{ ...one, number: 2 }, { ...two, number: 1 }] }]) expect(readTerms(wrong), JSON.stringify(wrong)).toBeNull();
  });

  it('has a board for each season by its number, and one word for the last of them', () => {
    expect(['term', 'term-1', 'term-12'].map(isSpan)).toEqual([true, true, true]);
    expect(['term-', 'term-0', 'term-x', 'term-1 ', 'terms', 'sword:term-1'].map(isSpan)).toEqual([false, false, false, false, false, false]);
  });
});

describe('two whole seasons', () => {
  it('each have a board for everybody and for every calling, and between them runs count for all time only', () => {
    const store = opened();
    store.learn(terms, FIRST - WEEK);
    play(store, 1, 30, FIRST - 1);
    expect(store.board('term', null, FIRST - 1)).toMatchObject({ term: null, rows: [], total: 0, earlier: null, later: null, calendar: { terms } });

    play(store, 1, 12, FIRST);
    play(store, 2, 14, FIRST + 3 * WEEK, 'fist');
    play(store, 1, 16, one.ends - 1);
    expect(on(store, 'term', one.ends - 1)).toEqual(['Player 1: 16', 'Player 2: 14']);

    // The end. Nothing has to be done for it, and nothing that comes later changes that board.
    play(store, 2, 25, one.ends, 'fist');
    play(store, 1, 40, two.begins - 1);
    for (const at of [one.ends, two.begins - 1]) {
      expect(store.board('term', null, at)).toMatchObject({ term: 1, total: 2, earlier: null, later: null });
      expect(on(store, 'term', at)).toEqual(['Player 1: 16', 'Player 2: 14']);
    }
    expect(on(store, 'all', two.begins - 1)).toEqual(['Player 1: 40', 'Player 2: 25']);

    play(store, 2, 5, two.begins, 'seal');
    expect(store.board('term', null, two.begins)).toMatchObject({ term: 2, total: 1, earlier: 'term-1', later: null });
    play(store, 2, 9, two.ends - 1, 'fist');
    play(store, 3, 50, two.ends);
    const later = two.ends + 60 * WEEK;
    // The weeks are thrown away after a year. The seasons never are.
    play(store, 3, 1, later);
    expect(on(store, weekOf(FIRST) as Span, later)).toEqual([]);
    expect(on(store, 'term-1', later)).toEqual(['Player 1: 16', 'Player 2: 14']);
    expect(on(store, 'term-1', later, 'sword')).toEqual(['Player 1: 16']);
    expect(on(store, 'term-1', later, 'fist')).toEqual(['Player 2: 14']);
    expect(on(store, 'term', later)).toEqual(['Player 2: 9']);
    expect(on(store, 'term-2', later, 'seal')).toEqual(['Player 2: 5']);
    expect(store.board('term-1', null, later, 1, 'fist')).toMatchObject({ term: 1, earlier: null, later: 'term-2', calling: 'fist' });
    expect(store.board('term-3', null, later)).toMatchObject({ term: null, rows: [], total: 0 });
  });

  it('take a run in where it was handed in, however long it was on its way and however late it is judged', () => {
    const store = opened();
    store.learn(terms, FIRST);
    const judge = play(store, 1, 20, one.ends - 1, 'sword', false);
    // Begun long before the end and handed in after it.
    play(store, 2, 21, one.ends + MINUTE);
    expect(on(store, 'term', one.ends + MINUTE)).toEqual([]);
    judge();
    expect(on(store, 'term', one.ends + 2 * MINUTE)).toEqual(['Player 1: 20']);
    const slow = play(store, 3, 22, two.begins - 1, 'sword', false);
    slow();
    expect(on(store, 'term', two.begins + MINUTE)).toEqual([]);
  });

  it('replay a run that is his best of the season only', () => {
    const store = opened();
    // It begins in the middle of a week.
    const midweek = { number: 1, begins: FIRST + 2 * DAY, ends: FIRST + 58 * DAY };
    store.learn([midweek], FIRST);
    play(store, 1, 20, FIRST + DAY);
    expect(store.improves(player(1), reached(10), FIRST + DAY)).toBe(false);
    expect(store.improves(player(1), reached(10), FIRST + 3 * DAY)).toBe(true);
    play(store, 1, 10, FIRST + 3 * DAY);
    expect(store.improves(player(1), reached(10), FIRST + 4 * DAY)).toBe(false);
    expect(on(store, 'term', FIRST + 4 * DAY)).toEqual(['Player 1: 10']);
  });

  it('do not count the trial of the day', () => {
    const store = opened();
    store.learn(terms, FIRST);
    const run = store.begin(FIRST, 'rules', true);
    store.record(run, player(1), 'Player 1', reached(8), FIRST + HOUR, '2027-03-01');
    expect(on(store, 'term', FIRST + HOUR)).toEqual([]);
    expect(on(store, 'day', FIRST + HOUR)).toEqual(['Player 1: 8']);
  });

  it('stand a clock that goes back an hour, in the board or in the open world', () => {
    const store = opened();
    store.learn(terms, FIRST);
    play(store, 1, 10, one.ends - 10 * MINUTE);
    play(store, 2, 11, one.ends + 10 * MINUTE);
    // The hour that is lived twice belongs to the season both times, and nobody loses anything by it.
    store.learn(terms, one.ends - 50 * MINUTE);
    play(store, 2, 9, one.ends - 40 * MINUTE);
    expect(on(store, 'term', one.ends + HOUR)).toEqual(['Player 1: 10', 'Player 2: 9']);
    // The same at a beginning: for an hour it has not begun, and what counted for it is there when it has.
    play(store, 1, 7, two.begins + 5 * MINUTE);
    store.learn(terms, two.begins - 55 * MINUTE);
    expect(store.board('term', null, two.begins - 55 * MINUTE).term).toBe(1);
    play(store, 2, 8, two.begins - 50 * MINUTE);
    expect(on(store, 'term', two.begins + MINUTE)).toEqual(['Player 1: 7']);
  });
});

describe('without the open world', () => {
  it('everything is as it was before there were seasons', () => {
    const store = opened();
    play(store, 1, 10, FIRST);
    for (const span of ['all', 'week'] as const) expect(store.board(span, null, FIRST)).not.toHaveProperty('calendar');
    expect(store.heard(FIRST)).toBeNull();
    // The open world is there and has them switched off, or knows of none yet.
    for (const said of [null, []]) {
      store.learn(said, FIRST);
      expect(store.board('all', null, FIRST)).not.toHaveProperty('calendar');
    }
    expect(store.board('term', null, FIRST)).toMatchObject({ term: null, rows: [] });
  });

  it('it keeps to the last calendar it has heard, and says since when', () => {
    const store = opened();
    store.learn(terms, FIRST);
    expect(store.board('term', null, FIRST + MINUTE).calendar).toEqual({ now: FIRST + MINUTE, terms });
    // Hours later, over the end of one and into the next one.
    play(store, 1, 10, FIRST + DAY);
    play(store, 1, 11, two.begins + DAY);
    expect(store.board('term', null, two.begins + DAY)).toMatchObject({ term: 2, calendar: { terms, unheard: FIRST } });
    expect(on(store, 'term-1', two.begins + DAY)).toEqual(['Player 1: 10']);
    expect(on(store, 'term-2', two.begins + DAY)).toEqual(['Player 1: 11']);
    store.learn(terms, two.begins + 2 * DAY);
    expect(store.board('all', null, two.begins + 2 * DAY).calendar).not.toHaveProperty('unheard');
  });

  it('a season to come can still be moved or called off', () => {
    const store = opened(), now = FIRST + DAY;
    store.learn(terms, now);
    store.learn([one], now);
    expect(store.board('term', null, now).calendar?.terms).toEqual([one]);
    const moved = { ...two, begins: two.begins + DAY };
    store.learn([one, moved], now);
    expect(store.board('term', null, now).calendar?.terms).toEqual([one, moved]);
  });

  it('one that was called off while it could not ask ends with the next answer, and leaves nothing to the next of its number', () => {
    const store = opened();
    store.learn([one], FIRST - MINUTE);
    // The open world was away from then on, and the board had to believe that the season has begun.
    play(store, 1, 12, FIRST + HOUR);
    expect(on(store, 'term', FIRST + HOUR)).toEqual(['Player 1: 12']);
    // Switched off is not called off.
    store.learn(null, FIRST + 2 * HOUR);
    store.learn([one], FIRST + 2 * HOUR);
    expect(on(store, 'term', FIRST + 2 * HOUR)).toEqual(['Player 1: 12']);
    store.learn([], FIRST + 3 * HOUR);
    expect(store.board('term', null, FIRST + 3 * HOUR)).toMatchObject({ term: null, rows: [], total: 0 });
    expect(store.board('term', null, FIRST + 3 * HOUR)).not.toHaveProperty('calendar');
    play(store, 1, 11, FIRST + DAY);
    const again = { ...one, begins: FIRST + 2 * WEEK, ends: FIRST + 10 * WEEK };
    store.learn([again], FIRST + WEEK);
    expect(on(store, 'term', again.begins)).toEqual([]);
    play(store, 1, 9, again.begins + MINUTE);
    expect(on(store, 'term', again.begins + HOUR)).toEqual(['Player 1: 9']);
  });

  it('a calendar that is empty by mistake costs a season nothing', () => {
    const store = opened();
    store.learn(terms, FIRST);
    play(store, 1, 10, one.ends - DAY);
    play(store, 2, 7, two.begins + HOUR);
    store.learn([], two.begins + 2 * HOUR);
    play(store, 3, 8, two.begins + 3 * HOUR, 'fist');
    store.learn(terms, two.begins + DAY);
    expect(on(store, 'term-1', two.begins + DAY)).toEqual(['Player 1: 10']);
    expect(on(store, 'term', two.begins + DAY)).toEqual(['Player 3: 8', 'Player 2: 7']);
    expect(on(store, 'term', two.begins + DAY, 'fist')).toEqual(['Player 3: 8']);
  });

  it('switched off again it keeps every board, and counts on by the calendar it knows', () => {
    const store = opened();
    store.learn(terms, FIRST);
    play(store, 1, 10, FIRST + DAY);
    store.learn(null, FIRST + 2 * DAY);
    expect(store.board('all', null, FIRST + 2 * DAY)).not.toHaveProperty('calendar');
    play(store, 2, 12, FIRST + 3 * DAY);
    store.learn(terms, FIRST + 4 * DAY);
    expect(on(store, 'term', FIRST + 4 * DAY)).toEqual(['Player 2: 12', 'Player 1: 10']);
  });

  it('a board that was down over the end goes on from its file', () => {
    const file = join(folder(), 'board.sqlite');
    const before = opened(file);
    before.learn(terms, FIRST);
    play(before, 1, 10, one.ends - HOUR);
    // Taken in, and not judged any more before the server went.
    play(before, 2, 13, one.ends - MINUTE, 'fist', false);
    before.shut();
    const after = opened(file), waiting = after.nextTrial();
    if (waiting) after.settle(waiting.id, detailed('fist'));
    play(after, 1, 30, one.ends + DAY);
    expect(on(after, 'term', one.ends + DAY)).toEqual(['Player 2: 13', 'Player 1: 10']);
  }, 30_000);
});

describe('what came in while nobody here knew of the season', () => {
  it('is found again among the best of its weeks', () => {
    const store = opened();
    play(store, 1, 30, FIRST - DAY);
    play(store, 1, 9, FIRST + DAY);
    play(store, 1, 12, FIRST + 10 * DAY);
    play(store, 2, 11, FIRST + 11 * DAY, 'fist');
    store.learn(terms, FIRST + 12 * DAY);
    expect(on(store, 'term', FIRST + 12 * DAY)).toEqual(['Player 1: 12', 'Player 2: 11']);
    expect(on(store, 'term', FIRST + 12 * DAY, 'fist')).toEqual(['Player 2: 11']);
  });

  it('goes again if the season turns out to have ended before', () => {
    const store = opened();
    store.learn([one], FIRST);
    play(store, 1, 9, FIRST + DAY);
    play(store, 1, 12, FIRST + 10 * DAY);
    store.learn([{ ...one, ends: FIRST + 8 * DAY }], FIRST + 11 * DAY);
    expect(on(store, 'term', FIRST + 11 * DAY)).toEqual(['Player 1: 9']);
  });

  /** What a server of the release before does with a run. */
  const older = (file: string, who: number, wave: number, at: number) => {
    const old = new DatabaseSync(file);
    for (const span of ['all', weekOf(at)])
      old
        .prepare(`INSERT INTO bests (player, span, name, wave, points, kills, time, at) VALUES (?, ?, ?, ?, ?, 9, 280, ?)
          ON CONFLICT (player, span) DO UPDATE SET wave = excluded.wave, points = excluded.points, at = excluded.at WHERE excluded.wave > wave`)
        .run(player(who), span, `Player ${who}`, wave, 1000 * wave, at);
    old.close();
  };
  it('comes with the next look after a server of the release before has written beside this one', () => {
    const file = join(folder(), 'board.sqlite');
    const store = opened(file);
    store.learn(terms, FIRST);
    older(file, 4, 7, FIRST + DAY);
    store.arrangeTerms(FIRST + 2 * DAY);
    expect(on(store, 'term', FIRST + 2 * DAY)).toEqual(['Player 4: 7']);
  });

  it('is looked for only since a server that knows the seasons was last at work, however long that is', () => {
    const file = join(folder(), 'board.sqlite');
    const before = opened(file);
    before.learn(terms, FIRST);
    play(before, 1, 20, FIRST + HOUR);
    before.learn(terms, FIRST + 3 * WEEK);
    // Somebody has taken a line away by hand. It is older than what can be missing.
    before.shut();
    const byHand = new DatabaseSync(file);
    byHand.exec("DELETE FROM bests WHERE span LIKE '%term-1'");
    byHand.close();
    older(file, 1, 5, FIRST + 3 * WEEK + DAY);
    older(file, 1, 9, FIRST + 4 * WEEK);
    older(file, 2, 8, one.ends - 1);
    older(file, 3, 30, one.ends);
    const now = one.ends + 40 * DAY, after = opened(file);
    after.arrangeTerms(now);
    expect(on(after, 'term-1', now)).toEqual(['Player 1: 9', 'Player 2: 8']);
    // That server goes on for a moment, and the calendar comes in meanwhile.
    after.learn(terms, now);
    older(file, 4, 6, now + MINUTE);
    after.arrangeTerms(now + HOUR);
    expect(on(after, 'term', now + HOUR)).toEqual(['Player 4: 6']);
  });

  it('is found in an export of a server that had no seasons', () => {
    const from = opened(), store = opened();
    play(from, 1, 10, FIRST - DAY);
    play(from, 1, 8, FIRST + DAY, 'fist');
    store.learn(terms, FIRST + 2 * DAY);
    store.restoreExport([...from.export()].flat());
    expect(on(store, 'term', FIRST + 2 * DAY)).toEqual(['Player 1: 8']);
    expect(on(store, 'term', FIRST + 2 * DAY, 'fist')).toEqual(['Player 1: 8']);
  });

  it('comes along in a copy and in an export', () => {
    const store = opened(), place = folder();
    store.learn(terms, FIRST);
    play(store, 1, 10, FIRST + DAY, 'fist');
    store.backup(join(place, 'copy.sqlite'));
    const copied = opened();
    copied.restoreCopy(join(place, 'copy.sqlite'));
    expect(on(copied, 'term-1', FIRST + 2 * DAY, 'fist')).toEqual(['Player 1: 10']);
    const exported = opened(), lines: ExportLine[] = [...store.export()].flat();
    expect(lines.map(({ span }) => span).sort()).toEqual(['2027-03-01', 'all', 'fist:2027-03-01', 'fist:all', 'fist:term-1', 'term-1']);
    exported.restoreExport(lines);
    exported.learn(terms, FIRST + 2 * DAY);
    expect(on(exported, 'term', FIRST + 2 * DAY)).toEqual(['Player 1: 10']);
  });
});

describe('asking the open world', () => {
  const world = async (answer: RequestListener) => {
    const server = createServer(answer);
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    closing.push(() => (server.closeAllConnections(), server.close()));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  };

  it('knows a calendar, none, and an answer that is neither', async () => {
    let [status, body] = [200, JSON.stringify({ now: FIRST, terms })];
    const url = await world((request, response) => response.writeHead(request.url === '/world/terms' ? status : 500).end(body));
    expect(await askTerms(url)).toEqual(terms);
    [status, body] = [404, '{}'];
    expect(await askTerms(url)).toBeNull();
    [status, body] = [503, '{}'];
    await expect(askTerms(url)).rejects.toThrow('503');
    [status, body] = [200, '{"terms":[1]}'];
    await expect(askTerms(url)).rejects.toThrow('no calendar');
  });

  it('goes on asking when nobody answers, and says so once', async () => {
    const [warn, log] = [vi.spyOn(console, 'warn').mockImplementation(() => {}), vi.spyOn(console, 'log').mockImplementation(() => {})];
    closing.push(() => (warn.mockRestore(), log.mockRestore()));
    let away = true, asked = 0;
    const url = await world((_, response) => (asked++, away ? response.destroy() : response.end(JSON.stringify({ now: FIRST, terms }))));
    const store = opened();
    closing.push(follow(store, url, () => FIRST, 10));
    await vi.waitFor(() => expect(asked).toBeGreaterThan(2));
    expect(store.heard(FIRST)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    away = false;
    await vi.waitFor(() => expect(store.heard(FIRST)).toEqual({ known: 2, shown: true, heard: new Date(FIRST).toISOString() }));
    expect(log).toHaveBeenCalledTimes(1);
  });
});
