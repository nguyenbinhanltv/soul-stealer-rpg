/** What a player reads of the seasons: on the boards of the Tower and of the arena, on the profile and in the lobby. The board
 * of the Tower is the real one, and the open world answers what each test says. */
import { act, createElement as h, useEffect } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RunDetails, Span } from '../server/protocol';
import { disguise, Store } from '../server/store';
import type { Term } from '../server/terms';
import type { Session } from '../src/net/account';
import { VERSION } from '../src/world/protocol';
import type { Standing } from '../src/world/ranks';
import { markOf, shown, watchAt, type Honour, type Seasons } from '../src/world/terms';
import { stage } from './world/stage';

// Every page is loaded anew, which takes its time on a busy machine.
vi.setConfig({ testTimeout: 60_000 });
const [MINUTE, HOUR, DAY] = [60_000, 3600_000, 86400_000];
const FIRST = Date.UTC(2027, 2, 1);
const one: Term = { number: 1, begins: FIRST, ends: FIRST + 56 * DAY, name: { vi: 'Mùa thứ nhất', en: 'Season One' } };
const two: Term = { number: 2, begins: one.ends + 7 * DAY, ends: one.ends + 63 * DAY };
const terms = [one, two];

let store: Store;
/** Whether the board answers. */
let reached = true;
let now = FIRST;
const kept = new Map<string, string>();
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_WORLD', '1');
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  kept.clear();
  reached = true;
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  store = new Store(':memory:');
});
afterEach(() => {
  store.close();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const at = (time: number) => {
  now = time;
  vi.setSystemTime(time);
  return time;
};
const ME = '11111111-2222-4333-8444-555555555555';
/** Somebody falls on this floor, and the judge finds it good. */
function play(name: string, wave: number, when: number, key = name) {
  const run = store.begin(when - HOUR, 'rules');
  store.queue(run, disguise(key), name, { wave, points: 1000 * wave, kills: 9, time: 40 * wave }, { rules: 'rules', tape: new Uint8Array([1]), longest: 1e5 }, when, null, 'sword');
  store.settle(run, { calling: 'sword', season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} } satisfies RunDetails);
}
const standing: Standing = { term: 1, ends: one.ends, rating: 1093, played: 7, costs: 2 };
const guest = { v: VERSION, invite: false, name: null, account: null } as Session;
const owner = { ...guest, name: 'Sương', account: { codes: 8 }, arena: true, boards: [], ranked: standing, fighter: { name: 'Sương', xp: 14860, area: 'shore', calling: 'sword' } } as Session;
const seasons = (more: Partial<Seasons> = {}): Seasons => ({ now, terms, bring: ['tower', 'arena'], ...more });

type Page = 'tower' | 'boards' | 'profile' | 'world' | 'lobby';
/** A page over both servers. `session`: what the open world says, or nothing if it is away. */
async function open(which: Page, session?: () => Session, language: 'en' | 'vi' = 'en') {
  const asked: string[] = [];
  kept.set('hon-kiem.player', ME);
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    asked.push(init?.method === 'POST' ? `${path} ${init.body as string}` : path);
    const { pathname, searchParams } = new URL(path, 'http://here');
    if (pathname === '/api/scores') {
      if (!reached) throw new TypeError('Failed to fetch');
      const from = searchParams.get('from');
      const board = store.board(searchParams.get('span') as Span, disguise(ME), now, from === 'me' ? 'me' : Number(from), null);
      return { ok: true, json: async () => JSON.parse(JSON.stringify(board)) };
    }
    if (!session) throw new TypeError('Failed to fetch');
    if (pathname === '/world/session') return { ok: true, json: async () => session() };
    if (pathname === '/world/ranks') {
      const term = Number(searchParams.get('term')) || (now >= two.begins ? 2 : now >= one.begins ? 1 : 0);
      const { season } = session();
      return { ok: true, json: async () => ({ board: searchParams.get('board'), term, total: 1, rows: [{ place: 1, name: `Đông ${term}`, calling: 'fist', rating: 1200, played: 9, won: 6, drawn: 0 }], ...(season && { calendar: { now, terms: season.terms } }) }) };
    }
    return { ok: true, json: async () => ({ worn: null }) };
  });
  const [i18n, { hud }, { Ladder }, { SpanChoice }, { Contents, Turns }, { Ladders }, { LobbyBoards }, { Lobby }, { flags }] = await Promise.all([
    import('../src/i18n'),
    import('../src/ui/store'),
    import('../src/net/ladder'),
    import('../src/ui/parts/Choice'),
    import('../src/ui/screens/Ladder'),
    import('../src/ui/profile/Ladders'),
    import('../src/ui/boards/LobbyBoards'),
    import('../src/ui/lobby/Lobby'),
    import('../src/flags'),
  ]);
  Object.assign(flags, { languages: true });
  await Promise.all([i18n.load('en'), i18n.load('vi'), i18n.loadOpenWorld(language)]);
  vi.stubGlobal('document', { documentElement: {} });
  await i18n.speak(language);
  const ladder = new Ladder(hud, false);
  const game = { openLadder: (span: Span, from?: number | 'me') => void ladder.load(span, from), extendLadder() {}, turnLadder() {} };
  const Tower = ({ note }: { note?: unknown }) => {
    useEffect(() => void ladder.load('all'), []);
    return h('div', {}, h(SpanChoice, { runs: true, onChange: (span) => game.openLadder(span) }), h(Turns, { game, note: note as never }), h(Contents, { game }));
  };
  let covered = false;
  const page = await stage(() => {
    if (which === 'tower') return h(Tower);
    if (which === 'boards') return h(LobbyBoards, { tower: (note) => h(Tower, { note }) });
    if (which === 'lobby') return h('div', {}, h(Lobby, { game: { enterGroup() {}, openLadder() {}, ownCalling() {} } as never, open: true, touch: false, join() {}, entry() {} }), covered && h(Ladders, { mode: 'tower' }));
    return h(Ladders, which === 'world' ? { mode: 'world', who: owner.fighter } : { mode: 'tower' });
  });
  const settle = () =>
    act(async () => {
      for (let i = 0; i < 4; i++) await new Promise((done) => setTimeout(done, 5));
      await vi.dynamicImportSettled();
    });
  await settle();
  const press = async (name: string, nth?: number) => {
    await page.press(name, nth);
    await settle();
  };
  /** Opens the profile over the lobby, or closes it. */
  const cover = async (on = true) => {
    covered = on;
    await page.again();
    await settle();
  };
  const leave = async () => {
    ladder.dispose();
    await page.leave();
    vi.resetModules();
  };
  return { page, press, settle, cover, asked, leave, text: () => page.text() };
}

it('puts the season among the boards of the Tower only where there is one', async () => {
  at(FIRST + DAY);
  play('Mây', 12, now);
  const without = await open('tower');
  expect(without.page.button('This week')).toBeDefined();
  expect(without.page.button('Season')).toBeUndefined();
  await without.leave();
  // The feature is off in the open world, or nobody has planned anything.
  store.learn(null, now);
  const closed = await open('tower');
  expect(closed.page.button('Season')).toBeUndefined();
  await closed.leave();
  store.learn([], now);
  const empty = await open('tower');
  expect(empty.page.button('Season')).toBeUndefined();
  await empty.leave();
  store.learn(terms, now);
  const { page, press, text, leave } = await open('tower');
  await press('Season');
  expect(text()).toContain('Season One');
  expect(text()).toMatch(/55 days left, until \d\d:00 on 2[56] April 2027\./);
  expect(text()).toContain('Mây');
  expect(page.button('Season')!.attributes['aria-pressed']).toBe('true');
  await leave();
});

it('counts the hours and the minutes of the last day, and turns to the end by itself', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Mây', 12, now);
  at(one.ends - 5.5 * HOUR);
  store.learn(terms, now);
  const vi_ = await open('tower', undefined, 'vi');
  await vi_.press('Mùa');
  expect(vi_.text()).toContain('Mùa thứ nhất');
  expect(vi_.text()).toMatch(/Còn 5 giờ, đến \d\d:00 ngày 2[56] tháng 4, 2027\./);
  await vi_.leave();
  at(one.ends - 50_000);
  store.learn(terms, now);
  const { page, press, text, leave } = await open('tower');
  await press('Season');
  expect(text()).toContain('1 minute left');
  await page.pass(MINUTE);
  expect(text()).not.toContain('left');
  expect(text()).toMatch(/Ended at .+ 2027\. Season 2 begins at \d\d:00 on [23] May 2027\./);
  await leave();
});

it('leads to the seasons before, which stay as they were', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Mây', 12, now);
  store.learn(terms, at(two.begins + DAY));
  const { page, press, text, leave } = await open('tower');
  await press('Season');
  expect(text()).toContain('Season 2');
  expect(text()).toContain('Nobody is on the board of this season yet. The first run leads.');
  await press('‹');
  expect(text()).toContain('Season One');
  expect(text()).toMatch(/Ended at .+ April 2027\.(?! Season 2)/);
  expect(text()).toContain('Mây');
  expect(page.button('Season')!.attributes['aria-pressed']).toBe('true');
  await press('›');
  expect(text()).toContain('Season 2');
  await leave();
});

it('says before the first season when it begins, and when nobody knows of a next one', async () => {
  store.learn(terms, at(FIRST - DAY));
  const before = await open('tower');
  await before.press('Season');
  expect(before.text()).toMatch(/Season One begins at \d\d:00 on (28 February|1 March) 2027\./);
  expect(before.text()).toContain('No season has begun yet.');
  await before.leave();
  store.learn([one], at(one.ends + DAY));
  const after = await open('tower');
  await after.press('Season');
  expect(after.text()).toMatch(/Ended at .+There is no date for the next season yet\./);
  expect(after.text()).toContain('Nobody fell in that season.');
  await after.leave();
});

it('goes on with the calendar it knew last, and says since when', async () => {
  store.learn(terms, at(FIRST + DAY));
  at(FIRST + 3 * DAY);
  const { press, text, leave } = await open('tower');
  await press('Season');
  expect(text()).toContain('53 days left');
  expect(text()).toMatch(/These dates could not be checked again since \d\d:00 on [12] March 2027\./);
  await leave();
});

const forGuests = 'Only runs played after signing in count for the title at the end of the season.';
it('tells a guest that he counts here and gets nothing, and nobody else', async () => {
  store.learn(terms, at(FIRST + DAY));
  const told = async (session?: () => Session) => {
    const { press, text, leave } = await open('boards', session);
    const before = text().includes(forGuests);
    await press('Season');
    const then = text().includes(forGuests);
    await leave();
    return [before, then];
  };
  expect(await told(() => ({ ...guest, season: seasons() }))).toEqual([false, true]);
  expect(await told(() => ({ ...owner, season: seasons() }))).toEqual([false, false]);
  // Without accounts there is nothing to sign in to, and without the Tower on them nothing to get for it.
  expect(await told(() => ({ ...guest, account: undefined }))).toEqual([false, false]);
  expect(await told(() => ({ ...guest, season: seasons({ bring: ['arena'] }) }))).toEqual([false, false]);
  expect(await told()).toEqual([false, false]);
  // Between two seasons nothing counts for either of them, nor for one that is over while the next one runs.
  const visitor = () => ({ ...guest, season: seasons() });
  store.learn(terms, at(one.ends + DAY));
  expect(await told(visitor)).toEqual([false, false]);
  const between = await open('profile', visitor);
  expect(between.text()).toContain('Season 2 begins at');
  expect(between.text()).not.toContain('signing in');
  await between.leave();
  store.learn(terms, at(two.begins + DAY));
  const { press, text, leave } = await open('boards', visitor);
  await press('Season');
  expect(text()).toContain(forGuests);
  await press('‹');
  expect(text()).toContain('Season One');
  expect(text()).not.toContain('signing in');
  await leave();
  // It goes by itself when the season ends before his eyes.
  store.learn(terms, at(two.ends - 50_000));
  const last = await open('boards', visitor);
  await last.press('Season');
  expect(last.text()).toContain(forGuests);
  await last.page.pass(MINUTE);
  expect(last.text()).toContain('There is no date for the next season yet.');
  expect(last.text()).not.toContain('signing in');
  await last.leave();
});

it('says the same on the boards of the arena, and leads back there as well', async () => {
  at(two.begins + DAY);
  const { press, text, asked, leave } = await open('boards', () => ({ ...owner, season: seasons() }));
  await press('Arena');
  expect(text()).toContain('Season 2');
  expect(text()).toMatch(/55 days left, until/);
  expect(text()).toContain('Đông 2');
  await press('‹');
  expect(text()).toContain('Season One');
  expect(text()).toMatch(/Ended at/);
  expect(text()).toContain('Đông 1');
  await press('Brawler');
  expect(asked.at(-1)).toBe('/world/ranks?board=fist&page=0&term=1');
  await leave();
  at(FIRST - DAY);
  const trial = await open('boards', () => ({ ...owner, ranked: { ...standing, term: 0, ends: undefined }, season: seasons() }));
  await trial.press('Arena');
  expect(trial.text()).toContain('This is a trial.');
  expect(trial.text()).toContain('Season One begins at');
  await trial.leave();
  // Without the feature it is as it was, by number and without a way back.
  at(FIRST + DAY);
  const { ranked: _, ...bare } = owner;
  const off = await open('boards', () => ({ ...bare, ranked: standing }));
  await off.press('Arena');
  expect(off.page.button('‹')).toBeUndefined();
  await off.leave();
});

it('shows on the profile the floor of the season beside that of all time, with an account and without', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Sương', 13, now, ME);
  const season = () => seasons({ best: { term: 1, wave: 16, calling: 'sword' } });
  const mine = await open('profile', () => ({ ...owner, season: season() }));
  expect(mine.text()).toContain('Season One: floor 16');
  expect(mine.text()).toMatch(/55 days left/);
  expect(mine.text()).toContain('So far this season: Second Watch. 4 floors to Third Watch.');
  expect(mine.text()).not.toContain('signing in');
  await mine.leave();
  const nobody = await open('profile', () => ({ ...guest, season: seasons() }));
  expect(nobody.text()).toContain('Season One: floor 13');
  expect(nobody.text()).toContain(forGuests);
  expect(nobody.text()).not.toContain('Watch');
  await nobody.leave();
  // Whoever has not played in it, or of whom only an older season is known.
  at(two.begins + DAY);
  const fresh = await open('profile', () => ({ ...owner, season: season() }), 'vi');
  expect(fresh.text()).toContain('Mùa 2: chưa có lượt nào');
  expect(fresh.text()).toContain('Còn 10 tầng nữa là Canh Một.');
  await fresh.leave();
  // Between two of them it is that of the last one, and nothing is promised for it any more.
  at(one.ends + DAY);
  const between = await open('profile', () => ({ ...owner, season: season() }));
  expect(between.text()).toContain('Season One: floor 16');
  expect(between.text()).toContain('Season 2 begins at');
  expect(between.text()).not.toContain('Third Watch');
  await between.leave();
  // With the open world away, the board still knows of the season, and how far this browser has come.
  at(FIRST + 2 * DAY);
  store.learn(terms, now);
  const away = await open('profile');
  expect(away.text()).toContain('Season One: floor 13');
  expect(away.text()).toMatch(/54 days left/);
  await away.leave();
  // Switched off there is not a word of it, and the board is not asked for one.
  const off = await open('profile', () => owner);
  expect(off.text()).not.toContain('Season One');
  expect(off.asked).toEqual(['/world/session']);
  await off.leave();
});

it('says on the profile which floors the title does not count, because he had not signed in yet', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Sương', 28, now, ME);
  const none = await open('profile', () => ({ ...owner, season: seasons() }));
  expect(none.text()).toContain('Season One: floor 28');
  expect(none.text()).toContain('Only runs played after signing in count for the title. The account has none this season yet. 10 floors to First Watch.');
  await none.leave();
  const some = await open('profile', () => ({ ...owner, season: seasons({ best: { term: 1, wave: 12, calling: 'sword' } }) }), 'vi');
  expect(some.text()).toContain('Mùa thứ nhất: tầng 28');
  expect(some.text()).toMatch(/Tài khoản đang ở tầng 12\. Mùa này bạn đang đạt Canh Một\. Còn 3 tầng nữa là Canh Hai\./);
  await some.leave();
});

it('puts the points and the time below the run they belong to, and the season after that', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Sương', 13, now, ME);
  kept.set('hon-kiem.record', JSON.stringify({ wave: 21, points: 35713, time: 924 }));
  const { text, leave } = await open('profile', () => ({ ...owner, season: seasons() }));
  // With the callings open it also says as whom.
  expect(text()).toMatch(/Floor 2135,713 points in 15:24(, as a Swordsman)?Season One: floor 13/);
  await leave();
});

it('says nothing of a floor in the season before the board has answered, and not that there was no run', async () => {
  store.learn(terms, at(FIRST + DAY));
  play('Sương', 17, now, ME);
  reached = false;
  const nobody = await open('profile', () => ({ ...guest, season: seasons() }));
  expect(nobody.text()).toMatch(/Season One\s*55 days left/);
  expect(nobody.text()).not.toContain('Season One:');
  await nobody.leave();
  // The account knows its own part without the board.
  const mine = await open('profile', () => ({ ...owner, season: seasons({ best: { term: 1, wave: 12, calling: 'sword' } }) }));
  expect(mine.text()).toContain('Season One: floor 12');
  await mine.leave();
  // The board has not heard of the season that runs, so it cannot say that he was not in it.
  reached = true;
  at(two.begins + DAY);
  store.learn([one], now);
  const unknown = await open('profile', () => ({ ...guest, season: seasons() }));
  expect(unknown.text()).toContain('Season 2');
  expect(unknown.text()).not.toContain('Season 2:');
  await unknown.leave();
});

it('counts the time from when the session was heard, and goes by the board while the open world is away', async () => {
  store.learn(terms, at(one.ends - 3 * HOUR));
  play('Sương', 16, now, ME);
  let up = true;
  const { cover, text, leave } = await open('lobby', () => {
    if (!up) throw new TypeError('Failed to fetch');
    return { ...owner, season: seasons({ best: { term: 1, wave: 16, calling: 'sword' } }) };
  });
  // The lobby has heard it, and the profile is opened much later, when nobody answers any more.
  [up, reached] = [false, false];
  at(one.ends - 30 * MINUTE);
  await cover();
  expect(text()).toContain('30 minutes left');
  expect(text()).toMatch(/These dates could not be checked again since \d\d:00 on/);
  expect(text()).toContain('So far this season: Second Watch.');
  await cover(false);
  at(one.ends + HOUR);
  await cover();
  expect(text()).toContain('Ended at');
  expect(text()).not.toContain('Third Watch');
  await cover(false);
  // The board answers, and it has heard that the season goes on for a week.
  reached = true;
  store.learn([{ ...one, ends: one.ends + 6 * DAY }, two], now);
  await cover();
  expect(text()).toContain('5 days left');
  expect(text()).not.toContain('could not be checked');
  expect(text()).toContain('Season One: floor 16');
  await leave();
});

it('counts in the open world only the floors of whoever is signed in there', async () => {
  vi.stubGlobal('location', { search: '?try=languages,tower' });
  store.learn(terms, at(FIRST + DAY));
  play('Sương', 19, now, ME);
  const session = () => ({ ...owner, tower: { account: 'mine', record: null }, season: seasons({ best: { term: 1, wave: 12, calling: 'sword' } }) }) as Session;
  const theirs = await open('world', session);
  expect(theirs.text()).toContain('Season One: floor 12');
  await theirs.leave();
  kept.set('hon-kiem.tower', JSON.stringify({ tie: { account: 'mine', seen: {}, had: { builds: [], presets: [] } } }));
  const mine = await open('world', session);
  expect(mine.text()).toContain('Season One: floor 19');
  await mine.leave();
});

it('lists what the seasons have left, and lets him show one of it with his name', async () => {
  at(two.begins + DAY);
  const honours: Seasons['honours'] = [{ term: 1, mode: 'tower', title: 'watch3' }, { term: 1, mode: 'arena', title: 'falls' }];
  let worn: string | undefined;
  const { page, press, text, asked, leave } = await open('profile', () => ({ ...owner, season: seasons({ honours, ...(worn && { worn }) }) }));
  expect(text()).toContain('Titles from past seasons');
  expect(text()).toContain('Third Watch, Season One');
  expect(text()).toContain('Waterfall, Season One');
  const pressed = () => page.each('BUTTON').map((b) => b.attributes['aria-pressed']);
  // He has a title in the arena, which stands beside his name until he chooses another one.
  expect(pressed()).toEqual(['false', 'false']);
  worn = 'tower-1';
  await press('Show with my name');
  expect(asked).toContain('/world/season {"wear":"tower-1"}');
  expect(pressed()).toEqual(['true', 'false']);
  worn = undefined;
  await press('Show with my name');
  expect(asked).toContain('/world/season {"wear":null}');
  expect(pressed()).toEqual(['false', 'false']);
  await leave();
  worn = 'tower-1';
  const lobby = await open('lobby', () => ({ ...owner, season: seasons({ honours, worn }) }));
  expect(lobby.text()).toContain('Third Watch');
  await lobby.leave();
});

it('marks the title that really stands beside the name, also when nobody has chosen it, and takes it away', async () => {
  at(two.begins + DAY);
  let honours: Honour[] = [{ term: 2, mode: 'tower', title: 'watch3' }, { term: 1, mode: 'tower', title: 'watch1' }];
  const climber = () => ({ ...guest, account: { codes: 8 }, season: seasons({ honours }) }) as Session;
  const { page, press, asked, leave } = await open('profile', climber);
  const pressed = () => page.each('BUTTON').flatMap((b) => b.attributes['aria-pressed'] ?? []);
  expect(pressed()).toEqual(['true', 'false']);
  honours = honours.map((it) => ({ ...it, off: true }));
  await press('Show with my name');
  expect(asked).toContain('/world/season {"wear":null}');
  expect(pressed()).toEqual(['false', 'false']);
  await leave();
  // Whoever plays the Tower alone has no fighter, and the lobby shows the title of the seasons all the same.
  const hidden = await open('lobby', climber);
  expect(hidden.text()).toContain('Signed inNo character yet');
  await hidden.leave();
  honours = [{ term: 3, mode: 'tower', title: 'watch2' }, ...honours];
  const lobby = await open('lobby', climber);
  expect(lobby.text()).toContain('Signed inSecond Watch');
  await lobby.leave();
});

it('lets whoever has a title on both ladders say which one stands beside the name', async () => {
  at(FIRST + 20 * DAY);
  const honours: Honour[] = [{ term: 1, mode: 'even', title: 'step' }];
  let worn: string | undefined;
  // That of the balanced ladder is the higher one.
  const both = () => ({ ...owner, even: true, fair: { ...standing, rating: 1240 }, season: seasons({ honours, ...(worn && { worn }) }) }) as Session;
  const { page, text, press, asked, leave } = await open('profile', both);
  const pressed = () => page.each('BUTTON').flatMap((b) => b.attributes['aria-pressed'] ?? []);
  const wear = (nth: number) => press('Show with my name', nth);
  expect(text()).toContain('Stone Step, Season One');
  // First come the two ladders, the balanced one before the other, and then what the seasons have left.
  expect(pressed()).toEqual(['true', 'false', 'false']);
  await wear(1);
  expect(pressed()).toEqual(['false', 'true', 'false']);
  expect(asked.filter((a) => a.includes('wear'))).toEqual([]);
  // A title of a season before goes first, and makes room for the one that is chosen after it.
  worn = 'even-1';
  await wear(2);
  expect(pressed()).toEqual(['false', 'false', 'true']);
  worn = undefined;
  await wear(0);
  expect(asked).toContain('/world/season {"wear":null}');
  expect(pressed()).toEqual(['true', 'false', 'false']);
  await wear(1);
  await leave();
  const lobby = await open('lobby', both);
  expect(lobby.text()).toContain('Brook');
  expect(lobby.text()).not.toContain('Cliff');
  await lobby.leave();
  // With a title on one ladder alone there is nothing to choose.
  const single = await open('profile', () => ({ ...both(), fair: { ...standing, rating: 1000, played: 0 }, season: seasons() }) as Session);
  expect(single.text()).not.toContain('Show with my name');
  await single.leave();
});

it('gives a watch of the night for every five floors from the tenth on, and shows one title at a time', () => {
  expect([9, 10, 14, 15, 20, 25, 29, 30, 99].map(watchAt)).toEqual([undefined, 'watch1', 'watch1', 'watch2', 'watch3', 'watch4', 'watch4', 'watch5', 'watch5']);
  const honours: Seasons['honours'] = [{ term: 2, mode: 'tower', title: 'watch2' }, { term: 1, mode: 'arena', title: 'sea' }];
  at(FIRST);
  expect(shown()).toBeUndefined();
  expect(shown(undefined, { own: standing })).toBe('brook');
  expect(shown(seasons({ honours }))).toBe('watch2');
  expect(shown(seasons({ honours }), { own: standing })).toBe('brook');
  expect(shown(seasons({ honours, worn: 'arena-1' }), { own: standing })).toBe('sea');
  expect(shown(seasons({ honours: honours.map((it) => ({ ...it, off: true })) }))).toBeUndefined();
  expect(honours!.map(markOf)).toEqual(['tower-2', 'arena-1']);
  // Of two titles that are as high it is the one of the own strength, unless its owner says otherwise.
  const places = { own: standing, even: standing };
  expect([shown(undefined, places), shown(undefined, places, 'even'), shown(undefined, places, 'own')]).toEqual(['brook', 'step', 'brook']);
  expect(shown(undefined, { own: standing, even: { ...standing, rating: 1400 } })).toBe('range');
  // Whoever has lost the one that they chose is not left without any.
  expect(shown(undefined, { own: standing, even: { ...standing, played: 0 } }, 'even')).toBe('brook');
});
