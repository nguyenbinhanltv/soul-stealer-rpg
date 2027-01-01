/** What the page says about playing for a place: before a match, during it, after it, and on the boards. */
import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lines } from '../../src/ui/arena/Board';
import { Found } from '../../src/ui/arena/Pause';
import { rankedOrder } from '../../src/ui/arena/Ranked';
import { Result } from '../../src/ui/arena/Result';
import { Coin } from '../../src/ui/lobby/Coin';
import { WorldArena } from '../../src/ui/WorldArena';
import type { Arms } from '../../src/ui/WorldRivals';
import { flags } from '../../src/flags';
import { speak, speakers } from '../../src/i18n';
import { reader } from '../../src/ui/words';
import { freshHero } from '../../src/world/build';
import { features, unlock, type Feature } from '../../src/world/journey';
import type { Frame, Pose } from '../../src/world/protocol';
import { stones, titles, type BoardLine, type RankBoard, type Standing, type Verdict } from '../../src/world/ranks';
import { battleReceipt, corner, newRecord, type ArenaView, type DuelView, type Outcome } from '../../src/world/versus';

// Asks the browser, which there is none of here.
vi.mock('../../src/ui/hooks', async (original) => ({ ...(await original<object>()), useMediaQuery: () => false }));
const now = 1.8e12;
beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

const nothing = () => {};
/** As it was while there was one ladder only. */
const single = features.filter((f) => f !== 'arena_even' && f !== 'ranked_even');
function hero(name = 'An', more: { xp?: number; flags?: readonly Feature[]; verdict?: Verdict } = {}) {
  const o = freshHero(name);
  Object.assign(o, { linked: true, xp: more.xp ?? 900, calling: 'sword' });
  unlock(o, [...(more.flags ?? features)], 0);
  o.journey!.record = newRecord();
  if (more.verdict)
    o.journey!.record.last.push({ id: 'm', opponent: { id: 'b', name: 'Liên' }, at: now, summary: '', ranked: more.verdict });
  return o;
}
const self = { id: 'a', name: 'An', calling: 'sword', x: 0, z: 78, hp: 100, max: 100 } as unknown as Pose;
const frame = (change: Partial<Frame> = {}) =>
  ({ tick: 600, area: 'lake', arena: true, camps: [], combat: false, dead: 0, ...change }) as unknown as Frame;
const read = (page: ReactElement) =>
  html(page)
    .replace(/<button[^>]*>/g, (tag) => (tag.includes(' disabled=""') ? ' [off: ' : ' ['))
    .replace(/<\/button>/g, '] ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\[ /g, '[');
type Page = Parameters<typeof WorldArena>[0];
const page = (view: Partial<ArenaView>, change: Partial<Page> = {}) =>
  read(
    h(WorldArena, {
      ...{ hero: hero(), frame: frame(), self, send: nothing, busy: false, bring: nothing },
      ...{ arms: { blade: 'slash', even: false, level: 'used', ranked: true } as const },
      ...{ view: { peers: [], rooms: { on: 0, limit: 2 }, ...view }, ...change },
    }),
  );
const standing = (more: Partial<Standing> = {}): Standing => ({ term: 0, rating: 1032, played: 7, costs: 2, own: { sword: { rating: 1016, played: 4 } }, ...more });

it('offers a match for the place beside the other one, and only where there is such a thing', () => {
  const plain = { blade: 'slash', even: false, level: 'used' } as const;
  const open = page({ standing: standing() }, { arms: plain });
  expect(open).toContain('[Đấu thường] [Đấu hạng]');
  expect(open).toContain('[Bảng hạng]');
  expect(open).toMatch(/\[Tìm trận ?\]/);
  // Whoever had it chosen gets the usual page back as soon as it is switched off.
  const off = page({}, { hero: hero('An', { flags: single.filter((f) => f !== 'ranked') }) });
  expect(off).not.toMatch(/hạng/);
  expect(off).toMatch(/\[Tìm trận ?\]/);
});

it('says where somebody stands, what comes next and what the match counts for', () => {
  const text = page({ standing: standing() }, { hero: hero('An', { flags: single }) });
  expect(text).toMatch(/Khe Suối Còn 68 điểm nữa là Dòng Sông/);
  expect(text).toMatch(/Điểm hạng 1\.032 Riêng Kiếm Sĩ 1\.016 Trận đấu hạng 7/);
  expect(text).toContain('[Tìm trận đấu hạng]');
  expect(text).toContain('Thắng được 20 tro, hòa 15, thua 10. Tính chung với Tháp, mỗi ngày tối đa 210.');
  expect(text).toContain('chỉ tính 3 trận trong 24 giờ');
  expect(text).toContain('phải chờ 2 phút');
  expect(text).toContain('Ai cũng thấy tên và điểm của bạn');
  expect(text).toContain('mọi người về lại 1.000 điểm');
  // One's own strength is all there is to it, so there is nothing to choose there.
  expect(text).not.toMatch(/Cân bằng|Thế Giới Mở|luồng/);
  const fresh = page({ standing: standing({ rating: 1000, played: 2, own: undefined, former: 1210, term: 2, ends: now + 864e5 }) });
  expect(fresh).toMatch(/Ngọn Thác, từ mùa trước Còn 3 trận tính điểm gấp đôi\. Đủ 5 trận thì bạn có danh hiệu\./);
  expect(fresh).toMatch(/Mùa 2, đến \d+ tháng 1/);
  expect(page({ standing: standing({ rating: 1612 }) })).toMatch(/Mây Trời Bạn đang giữ danh hiệu cao nhất/);
});

it('says why no search can begin, and takes no press for it', () => {
  const why = (view: Partial<ArenaView>, more = {}) => {
    const text = page(view, { hero: hero('An', more) });
    expect(text).toContain('[off: Tìm trận đấu hạng]');
    return text;
  };
  const short = 'Cần 480 tu vi để đấu hạng. Bạn có 300.';
  expect(why({}, { xp: 300, flags: single })).toContain(short);
  expect(why({}, { xp: 300, flags: single })).not.toContain(short + ' Trong lúc đó');
  // Where the other ladder is open it takes them as they are.
  expect(why({}, { xp: 300 })).toContain(short + ' Trong lúc đó bạn đấu hạng được ở luồng Cân bằng.');
  expect(why({})).toContain('Đang đọc điểm hạng của bạn');
  expect(why({ standing: standing({ until: now + 95_000 }) })).toContain('Tìm lại được sau 1:35');
  expect(why({ standing: standing({ term: null }) })).toContain('Chưa có mùa nào đang mở');
  // The page knows when the term ends, and does not wait for the server to say so.
  const over = why({ standing: standing({ term: 2, ends: now }) });
  expect(over).toContain('Chưa có mùa nào đang mở');
  expect(over).toContain('Mùa 2 đã kết thúc');
  expect(over).not.toContain('Mùa 2, đến');
  expect(page({ standing: standing({ until: now - 1 }) })).toContain('[Tìm trận đấu hạng]');
  expect(page({ standing: standing(), search: { since: 0, might: 1000, reach: 5, ranked: true } })).toContain('Đang tìm trận đấu hạng 0:10');
});

const sides = () => [corner('a', hero('An'), 'slash', false), { ...corner('b', hero('Liên'), 'slash', false), title: 'falls' as const }] as Outcome['sides'];
it('tells before the match that it counts and against which title, and what leaving costs', () => {
  const match = { id: 'm', ranked: true as const, sides: sides(), rounds: [], set: 0 },
    duel = { id: 'm', count: 4, round: 1, side: 0, blade: 'slash', score: [0, 0] } as unknown as DuelView;
  const found = read(h(Found, { match, duel, me: 'a' }));
  expect(found).toContain('Trận đấu hạng. Tự bắt đầu, không cần bấm.');
  expect(found).toMatch(/Liên Ngọn Thác/);
  const text = page({ match, standing: standing({ costs: 10 }) }, { frame: frame({ duel }) });
  expect(text).toContain('Kiếm Sĩ, Ngọn Thác');
  expect(text).toContain('[Hủy trận]');
});

describe('the two ladders beside each other', () => {
  const balanced = { blade: 'slash', even: true, level: 'used', ranked: true } as const;
  const fair = standing({ rating: 1212, own: { seal: { rating: 1100, played: 2 } } });
  it('puts the choice of the ladder first, with how many look on each', () => {
    const text = page({ standing: standing(), waiting: { even: 1, fair: 2 } }, { arms: { ...balanced, ranked: undefined } });
    expect(text).toMatch(/\[Cân bằng 3 người đang tìm ?\] \[Thế Giới Mở\].*\[Đấu thường\] \[Đấu hạng\]/);
    // What both fight with has been settled by it.
    expect(text).toContain('[Tập với máy]');
    expect(text).not.toContain('Lực chiến');
    expect(text).not.toContain('[Theo nhân vật]');
    expect(page({ standing: standing() }, { arms: { ...balanced, even: false, ranked: undefined } })).toContain('Lực chiến');
  });
  it('says on the one with equal numbers where he stands there, by the class he takes', () => {
    const text = page({ standing: standing(), fair }, { arms: { ...balanced, calling: 'seal' }, hero: hero('An', { xp: 0 }) });
    expect(text).toMatch(/Vách Đá Còn 138 điểm nữa là Dãy Núi/);
    expect(text).toMatch(/Điểm hạng 1\.212 Riêng Trận sư 1\.100/);
    // No cultivation is asked for.
    expect(text).toContain('[Tìm trận đấu hạng]');
    expect(text).not.toContain('480');
    expect(text).toContain('Cả hai dùng chỉ số chuẩn của lớp');
    expect(text).toContain('chưa đủ 5 trận ở luồng này thì thắng hay thua đều chỉ tính một nửa');
    expect(text).toContain('Rời trận ở luồng này thì luồng kia cũng phải chờ.');
    expect(page({ standing: standing() }, { arms: balanced })).toContain('Đang đọc điểm hạng của bạn');
  });
  it('offers both ladders at once only to somebody who could look on either', () => {
    const view = { standing: standing(), fair };
    expect(page(view, { arms: balanced })).toContain('[Luồng này] [Cả hai luồng]');
    expect(page(view, { arms: balanced })).not.toContain('Ai chỉ nhận một luồng');
    const own = { ...balanced, even: false, both: true };
    expect(page(view, { arms: own })).toMatch(/Ai chỉ nhận một luồng thì trận theo luồng đó\..*Nếu là trận cân bằng, bạn là Kiếm Sĩ\./);
    for (const [more, other] of [
      [view, { hero: hero('An', { xp: 300 }) }],
      [view, { hero: hero('An', { flags: features.filter((f) => f !== 'ranked') }) }],
      [{ fair }, {}],
      [{ fair, standing: standing({ until: now + 9e4 }) }, {}],
    ] as const)
      expect(page(more, { arms: balanced, ...other })).not.toContain('Cả hai luồng');
  });
  it('sends what has been chosen, and names a class only where the numbers can be equal', () => {
    const order = (of: Feature[] | readonly Feature[], arms: Partial<Arms>) => rankedOrder(hero('An', { flags: of }), { blade: 'slash', even: false, ...arms }, ':desk');
    expect(order(features, {})).toBe('vs:open:slash:ranked:desk');
    expect(order(features, { calling: 'fist' })).toBe('vs:open:slash:ranked:desk');
    expect(order(features, { calling: 'fist', even: true })).toBe('vs:open:slash:fair:fist:desk');
    expect(order(features, { calling: 'fist', both: true })).toBe('vs:open:slash:ranked:fist:both:desk');
    expect(order(features, { even: true, both: true })).toBe('vs:open:slash:fair:sword:both:desk');
    // With one ladder there are no two to take.
    expect(order(single, { calling: 'fist', both: true })).toBe('vs:open:slash:ranked:desk');
  });
  it('counts during the search who looks for the same, and promises nobody who will not come', () => {
    const look = (more: object, waiting = { ranked: 1, fair: 4 }) => page({ standing: standing(), fair, others: 9, waiting, search: { since: 0, might: 1000, reach: 5, ranked: true, ...more } });
    const even = look({ even: true, calling: 'fist' });
    expect(even).toContain('4 người khác đang tìm');
    expect(even).not.toMatch(/đấu bóng|1:00/i);
    expect(even).toContain('[Tập với máy]');
    expect(look({})).toMatch(/1:00 đấu bóng 1 người khác đang tìm/);
    expect(look({ both: true, calling: 'fist' })).toContain('Đang tìm: 1 ở Thế Giới Mở, 4 ở Cân bằng');
  });
  it('speaks of the right ladder before, during and after a match', () => {
    const duel = { id: 'm', count: 4, round: 1, side: 0, blade: 'slash', score: [0, 0] } as unknown as DuelView,
      match = { id: 'm', ranked: true as const, even: true as const, sides: sides(), rounds: [], set: 0 };
    expect(read(h(Found, { match, duel, me: 'a' }))).toContain('Đấu hạng cân bằng. Tự bắt đầu, không cần bấm.');
    const verdict = { from: 1190, to: 1206, ash: 20 },
      view = { peers: [], rooms: { on: 0, limit: 2 }, standing: standing() };
    const told = (more: Partial<ArenaView>) => after(verdict, undefined, { last: { ...last(), even: true }, view: { ...view, ...more } });
    expect(told({ fair: standing({ rating: 1206 }) })).toMatch(/Võ Đài, đấu hạng cân bằng.*Danh hiệu của bạn: Vách Đá\./);
    // Where he stands on the other ladder says nothing about the next match on this one.
    expect(told({})).toContain('[off: Tìm trận khác]');
  });
});

const round = { winner: 0, score: [100, 40], duration: 62, sets: [0, 0], blades: ['slash', 'slash'], might: [1000, 1000] } satisfies Outcome['rounds'][number];
const last = (): Outcome => ({ id: 'm', ranked: true, sides: sides(), score: [2, 0], winner: 0, blades: ['slash', 'slash'], rounds: [round, round] });
const after = (verdict?: Verdict, place: Standing | undefined = standing(), more: Partial<Parameters<typeof Result>[0]> = {}) =>
  read(
    h(Result, {
      ...{ last: last(), me: 'a', hero: hero('An', { verdict }), touch: true, open: true, busy: false, level: 'used', called: false },
      ...{ view: { peers: [], rooms: { on: 0, limit: 2 }, standing: place }, send: nothing, close: nothing, exit: nothing, shift: nothing },
      ...more,
    }),
  );
it('shows after a match what it has changed', () => {
  const text = after({ from: 1090, to: 1104, own: { calling: 'sword', from: 1040, to: 1050 }, ash: 20 }, standing({ rating: 1104 }));
  expect(text).toContain('Võ Đài, đấu hạng');
  expect(text).toMatch(/Điểm hạng 1\.104 \+14 Riêng Kiếm Sĩ 1\.050 \+10/);
  expect(text).toContain('Danh hiệu của bạn: Dòng Sông. +20 tro. Đấu lại là trận thường.');
  // The same title as before is no news.
  expect(after({ from: 1010, to: 1024, ash: 20 }, standing())).not.toContain('Danh hiệu');
  // The first one comes with the fifth match, wherever that leads.
  expect(after({ from: 1010, to: 1024, ash: 5, early: true }, standing({ played: 5 }))).toContain('Danh hiệu của bạn: Khe Suối. +5 tro. Tính gấp đôi.');
  expect(after({ from: 1010, to: 1024, ash: 5, early: true }, standing({ played: 4 }))).not.toContain('Danh hiệu');
  expect(after({ from: 1024, to: 1010, bare: 'full' })).toMatch(/1\.010 −14 Không thêm tro, vì hôm nay bạn đã nhận đủ\./);
  expect(after({ from: 1024, to: 1024, ash: 15 })).toContain('1.024 ±0');
  expect(after()).toContain('Đang ghi điểm hạng');
});
it('takes no press for the next one before it is known where somebody stands after this one', () => {
  const waiting = after(undefined, undefined, { view: { peers: [], rooms: { on: 0, limit: 2 } } });
  expect(waiting).toContain('[off: Tìm trận khác]');
  expect(after({ from: 1010, to: 1024, ash: 20 })).toContain('[Tìm trận khác]');
});
it('tells both when one of them has done nothing in the first round', () => {
  const idle = (who: string, verdict: Verdict) =>
    after(verdict, standing(), { last: { ...last(), rounds: [], score: [0, 0], winner: who === 'a' ? 1 : 0, forfeited: who, idle: true } });
  expect(idle('b', { from: 1000, to: 1016, bare: 'short' })).toContain('Liên không làm gì suốt hiệp một, nên tính là rời trận.');
  expect(idle('a', { from: 1000, to: 984, bare: 'left' })).toContain('Bạn không làm gì suốt hiệp một, nên tính là rời trận.');
});
describe('in English', () => {
  beforeEach(async () => {
    vi.stubGlobal('document', { documentElement: { lang: 'vi' } });
    Object.assign(flags, { languages: true });
    await speak('en');
  });
  afterEach(() => {
    Object.assign(flags, { languages: false });
    vi.unstubAllGlobals();
  });
  /** The page after the server has written this match down, with what the server says about it at that moment. */
  function told(verdict: Verdict) {
    const h = hero(),
      { id, rounds, score, winner } = last();
    h.journey!.record!.last = [];
    const said = battleReceipt(
      h,
      'a',
      {
        ...{ id, rounds, score, winner, war: false, members: [{ id: 'a', name: 'An' }, { id: 'b', name: 'Liên' }] },
        ...{ duration: 124, objectives: [0, 0], arena: true, ranked: true },
      },
      now,
      verdict,
    );
    return { text: after(undefined, standing(), { hero: h, notice: { text: reader(speakers.en, h)(said) } }), said: reader(speakers.en, h)(said) };
  }
  it('gives the reason once, and ends every sentence', () => {
    const { text, said } = told({ why: 'often', from: 1010, to: 1010 });
    expect(said).toContain('Did not count · These two have already played 3 ranked matches within 24 hours');
    expect(text).toContain('Your rating stays the same. You two have already played 3 ranked matches within 24 hours.');
    expect(text).not.toContain('Did not count');
    expect(told({ from: 1010, to: 1024, bare: 'full' }).text).not.toContain('Rating 1,010 → 1,024');
    expect(after({ from: 1090, to: 1104, ash: 20 }, standing({ rating: 1104 }))).toContain('Your title: River. +20 ash. A rematch is unranked.');
  });
});
it('gives the reason on the own page when a match has not counted', () => {
  const why = (reason: Verdict['why']) => after({ why: reason, from: 1010, to: 1010 });
  expect(why('often')).toContain('Điểm hạng của bạn giữ nguyên. Hai người đã đấu hạng đủ 3 trận trong 24 giờ.');
  expect(why('same')).toContain('Hai nhân vật từng chơi trong cùng một trình duyệt.');
  expect(why('unlinked')).toContain('Một trong hai người không còn tài khoản.');
  expect(why('closed')).toContain('Mùa đã kết thúc.');
});

it('keeps what it has changed, or the reason, in the list of the last matches', () => {
  const listed = (verdict: Verdict) => page({}, { hero: hero('An', { verdict }), tab: 'record' });
  expect(listed({ from: 1090, to: 1104, ash: 20 })).toContain('Điểm hạng 1.090 → 1.104, +20 tro');
  expect(listed({ from: 1104, to: 1090, bare: 'full' })).toContain('Điểm hạng 1.104 → 1.090 ');
  expect(listed({ why: 'often', from: 1104, to: 1104 })).toContain('Điểm hạng của bạn giữ nguyên. Hai người đã đấu hạng đủ 3 trận trong 24 giờ.');
});

const line = (place: number, more: Partial<BoardLine> = {}): BoardLine => ({ place, name: 'Người ' + place, calling: 'fist', title: 'sea', rating: 1500 - place, played: 9, won: 5, drawn: 1, ...more });
const board = (from: number, n: number, more: Partial<RankBoard> = {}): RankBoard => ({ board: 'all', term: 0, total: 62, rows: Array.from({ length: n }, (_, i) => line(from + i)), ...more });
it('lists a page of a board with the own line below it, and leads to the pages around it', () => {
  const show = (b: RankBoard, mode: 'world' | 'tower' = 'world') => read(h(Lines, { board: b, mode, busy: false, to: nothing }));
  const you = line(48, { name: 'An', calling: 'sword', rating: 990, played: 3, won: 1, drawn: 0, title: undefined, you: true });
  const first = show(board(1, 25, { you }));
  expect(first).toMatch(/1 Người 1 Võ phu Biển Cả 5–1–3 1\.499/);
  expect(first).toMatch(/48 An bạn Kiếm Sĩ 1–0–2 990/);
  expect(first).toContain('[Xem hạng của tôi]');
  expect(first).toContain('[Hạng 26 đến 50]');
  expect(first).not.toContain('Hạng 1 đến 25');
  const last = show(board(51, 12, { you }), 'tower');
  expect(last).toContain('[Places 26 to 50]');
  expect(last).toContain('Brawler Open Sea');
  // Whoever is on the page himself has no second line.
  const own = show(board(26, 25, { rows: [...board(26, 22).rows, you, line(49), line(50)], you }));
  expect(own.match(/An/g)).toHaveLength(1);
  expect(own).not.toContain('Xem hạng của tôi');
  expect(own).toContain('[Hạng 1 đến 25]');
  expect(own).toContain('[Hạng 51 đến 62]');
  expect(show(board(1, 0, { total: 0 }))).toContain('Bảng này chưa có ai.');
  expect(show(board(1, 5, { total: 5 }))).toContain('Bạn chưa có mặt trên bảng này.');
});

it('draws more around the portrait the higher the title is, and nothing without one', () => {
  const drawn = titles.map(({ id }) => html(h(Coin, { title: id })).length),
    cut = stones.map(({ id }) => html(h(Coin, { title: id })).length);
  expect(html(h(Coin, {}))).not.toContain('laurel');
  for (const lengths of [drawn, cut]) expect(lengths).toEqual([...new Set(lengths)].sort((a, b) => a - b));
  expect(new Set(drawn).size).toBe(titles.length);
});
