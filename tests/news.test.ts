/** The one place for news over a fight, and the numbers beside it. */
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GLANCE_MS, NOTHING, queued, READ_MS, reel, SCENES, staysFor, type News, type Queue } from '../src/ui/hud/queue';
import { HOLD_MS, Notes } from '../src/ui/hud/Banners';
import { speakers } from '../src/i18n';
import { secondsLeft } from '../src/ui/format';
import { Hints, notices, type Notice } from '../src/ui/notices';
import type { HudBanner } from '../src/ui/store';
import { stage } from './world/stage';

let ids = 0;
const news = (kind: HudBanner['kind'], more: Partial<HudBanner> = {}): HudBanner => ({ id: ++ids, kind, title: kind, sub: '', ...more });
/** A hint, which may be told again if he could not read it. */
const hint = (kind: HudBanner['kind'], when?: HudBanner['when']): HudBanner => news(kind, { when, missed: vi.fn() });
const told = (...said: [HudBanner, number][]) => said.reduce<Queue>((queue, [banner, at]) => queued(queue, { type: 'show', banner, at }), NOTHING);
const kinds = ({ now, next }: Queue) => [now, ...next].map((piece) => piece?.banner.kind);
const over = ({ now }: Queue, at: number): News => ({ type: 'over', id: now!.banner.id, at });

describe('the news of a fight', () => {
  it('waits for its turn, and is told once', () => {
    const [rank, blessing] = [news('rank'), news('blessing')];
    const queue = told([rank, 0], [blessing, 500], [rank, 600], [blessing, 700]);
    expect(kinds(queue)).toEqual(['rank', 'blessing']);
    const after = queued(queue, over(queue, READ_MS));
    expect(after).toEqual({ now: { banner: blessing, from: 500, seen: 0 }, since: READ_MS, next: [], lost: [] });
    // A clock that ends too late ends nothing.
    expect(queued(after, over(queue, 9000))).toBe(after);
    expect(queued(after, { type: 'clear', at: 9000 })).toMatchObject({ now: null, next: [], lost: [] });
  });

  it('tells of the floor at once, and of what he had no time to read after it', () => {
    expect(kinds(told([news('relic'), 0], [news('wave'), 800]))).toEqual(['wave', 'relic']);
    expect(kinds(told([news('relic'), 0], [news('wave'), READ_MS]))).toEqual(['wave']);
    expect(kinds(told([news('wave'), 0], [news('phase'), 800]))).toEqual(['phase']);
    // He has had it before him long enough, if not at one time.
    const twice = told([news('omen'), 0], [news('wave'), 1600]);
    expect(kinds(queued(queued(twice, over(twice, 3400)), { type: 'show', banner: news('phase'), at: 4800 }))).toEqual(['phase']);
  });

  it('warns at once of what is there, before all that can wait', () => {
    const [army, gong, counter] = [hint('army', 'soon'), hint('army', 'now'), hint('counter')];
    // It takes the place of what is only good to know, and of a blade, which nobody has to read again.
    const queue = told([news('blade'), 0], [counter, 100], [army, 200], [gong, 700]);
    expect([queue.now, ...queue.next].map((piece) => piece!.banner)).toEqual([gong, army, counter]);
    expect(kinds(told([news('merge'), 0], [hint('elite', 'soon'), 10]))).toEqual(['elite']);
    // What will still be there in a moment lets him read where he is, but no longer than a glance.
    const floor = told([news('wave'), 0], [army, 0], [counter, 0], [hint('toll', 'soon'), 10]);
    expect(kinds(floor)).toEqual(['wave', 'army', 'toll', 'counter']);
    expect(staysFor(floor, 2300, 0)).toBe(GLANCE_MS);
  });

  it('never lets news of the blades hold up anything else', () => {
    const many = told(...(['rank', 'blade', 'merge', 'blessing', 'merge', 'wheel', 'blade'] as const).map((kind, i): [HudBanner, number] => [news(kind), i]));
    expect(kinds(many)).toEqual(['rank', 'blessing', 'wheel', 'merge', 'blade']);
    // By the time that it would be their turn nobody wants to know.
    const late = queued({ ...many, next: many.next.slice(2) }, over(many, 9000));
    expect(kinds(late)).toEqual([undefined]);
    // Of two ranks and of two formations only the last one counts.
    expect(kinds(told([news('wheel'), 0], [news('rank'), 1], [news('rank'), 2]))).toEqual(['wheel', 'rank']);
    const last = news('formation');
    expect(told([news('formation'), 0], [last, 100])).toMatchObject({ now: { banner: last }, since: 100, next: [] });
    expect(kinds(told([news('rank'), 0], [news('formation'), 1], [last, 2]))).toEqual(['rank', 'formation']);
  });

  it('gives back a hint whose moment has passed, and keeps what will not be told again', () => {
    const [gong, bell, blessing] = [hint('army', 'now'), hint('toll', 'soon'), news('blessing')];
    const queue = told([hint('issen', 'now'), 0], [bell, 10], [blessing, 20], [gong, 30]);
    // The one before it had no time to be read, so it comes again after this one.
    expect(kinds(queue)).toEqual(['army', 'issen', 'toll', 'blessing']);
    const after = queued(queue, over(queue, 7000));
    expect(kinds(after)).toEqual(['blessing']);
    expect(after.lost.map(({ kind }) => kind)).toEqual(['issen', 'toll']);
    expect(queued(told([gong, 0], [bell, 1]), { type: 'clear', at: 500 }).lost).toEqual([gong, bell]);
    expect(queued(told([gong, 0], [bell, 1]), { type: 'clear', at: READ_MS }).lost).toEqual([bell]);
  });

  it('says that the keys have changed until he has read all of it', () => {
    const keys = news('keys', { read: vi.fn() });
    // Neither the match that begins with it nor the first floor takes it away.
    const queue = told([keys, 0], [news('duel'), 0], [news('wave'), 1700]);
    expect(kinds(queue)).toEqual(['wave', 'keys']);
    const after = queued(queue, over(queue, 3500));
    expect(after).toMatchObject({ now: { banner: keys, seen: 1700 }, since: 3500 });
    expect(kinds(queued(after, { type: 'show', banner: news('wave'), at: 3500 + READ_MS }))).toEqual(['wave', 'keys']);
    expect(kinds(queued(after, { type: 'show', banner: news('wave'), at: 3500 + 2 * READ_MS }))).toEqual(['wave']);
  });

  it('leaves scenes to the headline', () => {
    for (const kind of SCENES) expect(told([news(kind), 0])).toBe(NOTHING);
  });

  it('gives way sooner if more is to come, but not before it can be read', () => {
    const alone = told([news('rank'), 1000]);
    expect(staysFor(alone, 5000, 2000)).toBe(4000);
    const crowded = queued(alone, { type: 'show', banner: news('blessing'), at: 2000 });
    expect(staysFor(crowded, 5000, 2000)).toBe(READ_MS - 1000);
    expect(staysFor(crowded, 5000, 60_000)).toBe(0);
  });
});

describe('the news in turn', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
  afterEach(() => void vi.useRealTimers());

  /** Plays what a run has to say, and writes down when each piece came up. */
  function run(said: readonly (readonly [at: number, make: (hints: Hints) => Notice | null])[], until = 120_000) {
    const hints = new Hints();
    const shown: { title: string; at: number; late: number }[] = [];
    const came = new Map<number, number>();
    const from = performance.now();
    const line = reel((banner) => banner && shown.push({ title: `${banner.kind} ${typeof banner.title === 'string' ? banner.title : banner.title(speakers.vi)}`, at: performance.now() - from, late: performance.now() - from - came.get(banner.id)! }), HOLD_MS);
    line.run(true);
    for (const [at, make] of said) {
      vi.advanceTimersByTime(at - (performance.now() - from));
      const notice = make(hints);
      if (!notice) continue;
      came.set(++ids, at);
      line.tell({ id: ids, ...notice });
    }
    vi.advanceTimersByTime(until);
    return { shown, hints, line };
  }

  it('takes news as read only once he has had the time for it', () => {
    const start = (read: () => void) => {
      const { line } = run([[0, () => notices.keys({ title: () => 'keys', line: () => 'Z', read })], [100, () => notices.floor(1, 'spring')]], 0);
      return line;
    };
    const [cut, whole] = [vi.fn(), vi.fn()];
    const short = start(cut);
    vi.advanceTimersByTime(4000);
    // He has given up and begins again.
    short.tell(null);
    vi.advanceTimersByTime(20_000);
    expect(cut).not.toHaveBeenCalled();
    start(whole);
    vi.advanceTimersByTime(4000);
    expect(whole).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20_000);
    expect(whole).toHaveBeenCalledTimes(1);
  });

  it('counts the same in the old layout, where newer notes push it out', async () => {
    const note = news('keys', { read: vi.fn() });
    const page = await stage(() => h(Notes, { banners: [note], dispatch: vi.fn() }));
    vi.advanceTimersByTime(4000);
    expect(note.read).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(note.read).toHaveBeenCalledTimes(1);
    await page.leave();
    const short = news('keys', { read: vi.fn() });
    const gone = await stage(() => h(Notes, { banners: [short], dispatch: vi.fn() }));
    vi.advanceTimersByTime(4000);
    await gone.leave();
    vi.advanceTimersByTime(20_000);
    expect(short.read).not.toHaveBeenCalled();
  });

  /** What the bot was told in the first minute of a run, as it happened. */
  const FIRST: readonly (readonly [number, (hints: Hints) => Notice | null])[] = [
    [0, () => notices.floor(1, 'spring')],
    [300, (hints) => hints.give('toll')],
    [1400, (hints) => hints.give('slashCounters')],
    [2600, (hints) => hints.give('formations')],
    [4000, () => notices.blade('crush')],
    [4300, (hints) => hints.give('crashed')],
    [5000, (hints) => hints.give('turned')],
    [7000, (hints) => hints.give('edge')],
    [11_000, () => notices.blade('slash')],
    [11_500, (hints) => hints.give('wheel')],
    [12_000, () => notices.forged('slash', 2, false)],
    [15_400, () => notices.blade('pierce')],
    [17_500, (hints) => hints.give('temper')],
    [17_500, (hints) => hints.give('offer')],
    [19_700, () => notices.forged('pierce', 2, false)],
    [20_100, () => notices.blessing('thunder', 1)],
    [22_100, () => notices.floor(2, 'spring')],
    [22_600, (hints) => hints.give('point')],
    [25_100, (hints) => hints.give('beyond')],
    [26_000, () => notices.blade('pierce')],
    [26_300, (hints) => hints.give('grove')],
    [30_000, (hints) => hints.give('pierceCounters')],
    [30_900, () => notices.rank(1)],
  ];

  it('tells every hint of a first minute, and what cannot wait does not', () => {
    const { shown, hints } = run(FIRST);
    const names = shown.map(({ title }) => title);
    for (const name of ['Hồng Chung', 'Nhiếp Hồn', 'Trùng Lãng', 'Phản Kiếm', 'Phệ Hồn Trảm', 'Kiếm Luân', 'Tôi Luyện', 'Lôi Ấn', 'Kiếm Chỉ', 'Trúc Lâm', 'Liệt Chỉ', 'Kiếm Khách']) expect(names.join()).toContain(name);
    for (const id of ['toll', 'formations', 'crashed', 'turned', 'edge', 'wheel', 'temper', 'offer', 'point', 'beyond', 'grove', 'pierceCounters'] as const) expect(hints.give(id)).toBeNull();
    const late = (name: string) => shown.find(({ title }) => title.includes(name))!.late;
    expect(late('Hồng Chung')).toBeLessThan(GLANCE_MS);
    expect(shown.filter(({ title }) => title.startsWith('wave') || title.startsWith('offer') || title.startsWith('beyond')).map(({ late }) => late)).toEqual([0, 0, 0, 0]);
    expect(Math.max(...shown.map(({ late }) => late))).toBeLessThan(20_000);
  });

  it('warns of the gong before it sounds, whatever else there is to say', () => {
    const { shown } = run([
      [0, () => notices.floor(13, 'summer')],
      [0, (hints) => hints.give('gate')],
      [400, () => notices.rank(3)],
      [900, () => notices.forged('pierce', 2, false)],
      [5000, (hints) => hints.give('army')],
      [5600, () => notices.blade('crush')],
      [8200, (hints) => hints.give('armyGong')],
      [8900, (hints) => hints.give('armySpear')],
    ]);
    const late = (name: string) => shown.find(({ title }) => title.includes(name))!.late;
    expect([late('Âm Binh Quá Lộ'), late('Chiêng Gọi Hồn'), late('Âm Thương')]).toEqual([0, 0, 0]);
    expect(late('Quỷ Môn')).toBeLessThanOrEqual(GLANCE_MS);
  });

  it('tells a hint again when it could not be read, and stands still behind a page', () => {
    const { hints, line, shown } = run([[0, (hints) => hints.give('issen')], [300, (hints) => hints.give('iceHolds')]], 0);
    expect(hints.give('issen')).toBeNull();
    line.run(false);
    vi.advanceTimersByTime(60_000);
    expect(shown).toHaveLength(2);
    line.run(true);
    // It comes up once more, if he is out of the ice soon enough. Here he is not.
    vi.advanceTimersByTime(READ_MS);
    expect(hints.give('issen')).not.toBeNull();
    expect(hints.give('iceHolds')).toBeNull();
    line.end();
  });
});

it('counts a rest in whole seconds, and the last one in tenths', () => {
  expect([4.2, 1.0001, 1, 0.96, 0.31, 0.3, 0.02].map(secondsLeft)).toEqual([5, 2, 1, 1, 0.4, 0.3, 0.1]);
});
