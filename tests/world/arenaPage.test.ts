import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { flags } from '../../src/flags';
import { Found, Pause } from '../../src/ui/arena/Pause';
import { useRematch } from '../../src/ui/arena/rematch';
import { Result } from '../../src/ui/arena/Result';
import { WorldArena } from '../../src/ui/WorldArena';
import { answerTo, termsOf } from '../../src/ui/WorldRivals';
import { Sets, setsOf } from '../../src/ui/WorldBout';
import { Party, type Team } from '../../src/ui/WorldPanels';
import { Training } from '../../src/ui/WorldTraining';
import { WorldVersus } from '../../src/ui/WorldVersus';
import { freshHero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { features, unlock } from '../../src/world/journey';
import { HZ, type Frame, type Pose } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { corner, newRecord, ringCenter, rival, type ArenaView, type Corner, type DuelView, type Outcome } from '../../src/world/versus';
import { shown as line } from './spoken';

// Asks the browser, which there is none of here.
vi.mock('../../src/ui/hooks', async (original) => ({ ...(await original<object>()), useMediaQuery: () => false }));
const now = 1.8e12;
beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

const nothing = () => {};
function hero(name = 'An', calling: Calling = 'fist') {
  const o = freshHero(name);
  o.linked = true;
  unlock(o, [...features], 0);
  o.calling = calling;
  o.journey!.record = newRecord();
  return o;
}
const self = { id: 'a', name: 'An', calling: 'fist', x: 0, z: 78, hp: 100, max: 100 } as unknown as Pose;
const frame = (change: Partial<Frame> = {}) =>
  ({ tick: 600, area: 'lake', arena: true, camps: [], combat: false, dead: 0, ...change }) as unknown as Frame;
/** The page as one line of text, each button in brackets. */
const text = (markup: string) =>
  markup
    .replace(/<button[^>]*>/g, ' [')
    .replace(/<\/button>/g, '] ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\[ /g, '[');
type Page = Parameters<typeof WorldArena>[0];
const arms = { blade: 'slash', even: false, level: 'used' } as const;
const shown = (view: Partial<ArenaView>, change: Partial<Page> = {}) =>
  text(html(h(WorldArena, {
    ...{ hero: hero(), frame: frame(), self, send: nothing, busy: false, arms, bring: nothing },
    ...{ view: { peers: [], rooms: { on: 0, limit: 2 }, ...view }, ...change },
  })));
const search = (view: Partial<ArenaView>) => shown(view);
/** The page after a match. */
const result = (last: Outcome, change: Partial<Parameters<typeof Result>[0]> = {}) =>
  text(html(h(Result, {
    ...{ last, me: 'a', hero: hero('An', 'sword'), touch: true, open: true, busy: false, level: 'used', called: false },
    ...{ send: nothing, close: nothing, exit: nothing, shift: nothing, ...change },
  })));
const lien = rival('b', hero('Liên', 'seal')),
  son = rival('c', hero('Sơn', 'sword'));

it('searches instead of raising a flag, and keeps the list of who is there while it does', () => {
  const peers = [lien, son];
  const page = search({ peers });
  expect(page).toContain('[Tìm trận]');
  const list = shown({ peers }, { tab: 'invite' });
  expect(list).toMatch(/Liên Trận sư, .*\[Mời Liên \]/);
  const seeking = { since: 0, might: 1000, reach: 5 };
  const waiting = search({ peers, search: seeking });
  expect(waiting).toContain('Đang tìm 0:10');
  expect(waiting).toContain('[Hủy tìm]');
  expect(waiting).not.toContain('[Tìm trận]');
  expect(shown({ peers, search: seeking }, { tab: 'invite' })).toContain('[Mời Liên ]');
  expect(page + list + waiting).not.toContain('cờ');
});
it('says before and during a search when a machine comes, and afterwards that it was one', () => {
  const at = (since: number, more = {}) => search({ search: { since, might: 1000, reach: 5, ...more } });
  expect(search({})).toContain('Quá 30 giây chưa có ai thì bạn đấu với máy.');
  expect(at(0)).toMatch(/0:30 máy .*Chưa có ai khác đang tìm\. Sau 20 giây đấu với máy\./);
  // Then only a room can be missing, or the answer to a question about somebody real.
  expect(at(600 - 40 * HZ)).toContain('Sàn cho máy đang kín');
  expect(at(600 - 40 * HZ, { wide: { ...son, might: 1100, until: 700 } })).not.toContain('máy đang kín');
  // Nothing of it stands in a search for the place.
  const ranked = at(0, { ranked: true });
  expect(ranked).toContain('1:00 đấu bóng');
  // One comes only to whoever asks for it meanwhile.
  expect(ranked).not.toMatch(/đấu máy/i);
  const lost = { ...fallen, winner: 1 as const, score: [40, 100] as [number, number] },
    foe = { ...pair()[1], id: 'shade', name: '' },
    page = result({ id: 'm', shade: true, machine: 'used', sides: [pair()[0], foe], score: [0, 2], winner: 1, blades: ['slash', 'slash'], rounds: [lost, lost] });
  expect(page).toContain('Võ Đài, đấu với máy, tay nghề quen. Không ghi kết quả.');
  expect(page).toMatch(/Máy (hạ bạn|còn|thắng)/);
  expect(page).not.toMatch(/bóng/i);
});
it('says of somebody further away what the difference goes by and how long the question stands', () => {
  const wide = { ...son, might: 1100, until: 600 + 14.5 * 60 };
  const page = search({ search: { since: 0, might: 1000, reach: 10, wide } });
  expect(page).toContain('Có người lệch 10%');
  expect(page).toContain('Tính theo bộ mạnh nhất của hai bên.');
  expect(page).toMatch(/Còn 15 giây · Chỉ đấu khi cả hai cùng nhận\. .*\[Nhận đấu\] \[Tìm tiếp\]/);
  const taken = search({ search: { since: 0, might: 1000, reach: 10, wide: { ...wide, yes: true } } });
  expect(taken).toContain('Còn 15 giây · Bạn đã nhận, chờ Sơn');
  expect(taken).not.toContain('[Nhận đấu]');
});
it('names the weapon and the charm of each set between two rounds, and the kind of blade where it tells them apart', () => {
  const rich = hero('An', 'sword');
  Object.assign(rich, { xp: 6000 });
  rich.presets[1].weapon = 'sun';
  rich.presets[1].charm = 'coal';
  const cards = () => text(html(h(Sets, { hero: rich, set: 0, round: 2, send: nothing })));
  expect(cards()).toMatch(/\[Bộ 1 1 Kiếm trúc, Dây buộc HP [\d.]+, đòn [\d.,]+ \] \[Bộ 2 2 Nhật kiếm, Bùa lửa HP/);
  rich.presets[1].pair = ['crush', 'slash'];
  expect(cards()).toMatch(/Nguyệt Đao, Kiếm trúc, Dây buộc .*Phá Sơn, Nhật kiếm, Bùa lửa/);
});
it('says that sets are alike instead of naming the same gear again and again', () => {
  const plain = hero('An', 'sword');
  Object.assign(plain, { xp: 6000 });
  const { length } = setsOf(plain).sets,
    page = () => text(html(h(Sets, { hero: plain, set: 0, round: 2, send: nothing })));
  expect(length).toBeGreaterThan(2);
  expect(page()).toContain('Các bộ của bạn như nhau trong trận.');
  expect(page()).not.toContain('[');
  // One of them is another one now, and the last is still like the first.
  plain.presets[1].weapon = 'sun';
  const { alike, sets } = setsOf(plain);
  expect([alike, ...sets.map(({ like }) => like)].slice(0, 4)).toEqual([false, undefined, undefined, 0]);
  expect(sets[0].gear.map((x) => line(x))).toEqual(['Kiếm trúc']);
  expect(page()).toContain('Giống bộ 1');
  // Where an account alone is enough for the arena, equal strength takes only the one set that everybody has.
  expect(setsOf(plain, true).sets).toHaveLength(1);
  // Before that, with equal strength a weapon changes nothing.
  plain.journey!.features = plain.journey!.features.filter((f) => f !== 'arena_even');
  expect(setsOf(plain, true).sets).toHaveLength(length);
  expect(setsOf(plain, true).alike).toBe(true);
  // The set he came with goes by the blade he has chosen, so it is no longer like one that begins with another.
  expect(setsOf(plain, true, 'crush').alike).toBe(false);
});
it('says that somebody has left, whether he wanted to or lost the connection', () => {
  const sides = [corner('a', hero(), 'slash', false), corner('b', hero('Liên', 'seal'), 'slash', false)] as [Corner, Corner];
  const last = (forfeited: string) => result({ id: 'm', sides, score: [0, 0], winner: forfeited === 'a' ? 1 : 0, forfeited, rounds: [], blades: ['slash', 'slash'] });
  expect(last('b')).toContain('Thắng Liên đã rời trận.');
  expect(last('a')).toContain('Thua Bạn đã rời trận.');
});
it('tells what decided a match, how its rounds went and who was stronger, and offers another one', () => {
  const sides = [corner('a', hero('An', 'sword'), 'slash', false), corner('b', hero('Liên', 'seal'), 'slash', false)] as [Corner, Corner];
  sides[1].might = 1100;
  const view: ArenaView = { peers: [lien], rooms: { on: 0, limit: 2 } };
  expect(result({ ...{ id: 'm', sides, score: [0, 0], winner: 0, forfeited: 'b', rounds: [], blades: ['slash', 'slash'] } }, { view: { ...view, from: lien } })).toMatch(/\[Nhận lời\].*Liên muốn đấu lại/);
  const round = (score: [number, number], winner: 0 | 1, duration: number) => ({ ...{ score, winner, duration }, sets: [0, 0], blades: ['slash', 'slash'], might: [1000, 1100] }) satisfies Outcome['rounds'][number];
  const last: Outcome = { id: 'm', sides, score: [2, 1], winner: 0, blades: ['slash', 'slash'], rounds: [round([100, 40], 0, 62), round([20, 35], 1, 90), round([100, 90], 0, 45)] };
  const uncounted = result(last, { view });
  expect(uncounted).toContain('Thắng 2–1 Bạn hạ Liên ở hiệp 3 sau 0:45, còn 10% HP.');
  expect(uncounted).toMatch(/Hiệp 1 Thắng 1:02, bạn còn 60% .*Hiệp 2 Thua Hết giờ, kém 15% .*Hiệp 3 Thắng 0:45, bạn còn 10%/);
  expect(uncounted).toMatch(/Lực chiến của bạn 1\.000 .*Liên mạnh hơn 10% Trang này/);
  // All it knows is that it has not seen everything: the connection may have held all the time.
  expect(uncounted).toContain('Trang này không theo dõi trọn trận nên không có số đòn.');
  expect(uncounted).toMatch(/\[Đấu lại\] \[Tìm trận khác\] \[Võ Đài\] \[Về sảnh\]/);
  const none = { hit: 0, parried: 0, dodged: 0, damage: 0 };
  const counted = { id: 'm', mine: { plain: { hit: 9, parried: 3, dodged: 2, damage: 200 }, second: none }, theirs: { plain: none, second: { hit: 2, parried: 1, dodged: 5, damage: 80 } } };
  const all = result(last, { counted });
  // Nobody asks somebody who cannot be asked, and nothing is made up about the reason.
  expect(all).toContain('Hiện không mời được Liên');
  expect(all).not.toContain('đã rời');
  expect(all).not.toContain('[Đấu lại]');
  expect(all).toContain('Bạn tránh được 6 trên 8 cú Bày Trận, đòn nặng nhất của Liên.');
  expect(all).toMatch(/Đòn của bạn 200 sát thương .*9 \/ 14 .*Liên đỡ 3, né 2 Đòn của Liên 80 sát thương .*2 \/ 8 Bạn đỡ 1, né 5/);
  // With equal strength nobody was stronger, and whoever came for this match only goes back to where he stood.
  const home = result({ ...last, even: true, home: true });
  expect(home).not.toContain('mạnh hơn');
  expect(home).toMatch(/\[Đóng\] $/);
});
const fallen = { winner: null, score: [100, 100], duration: 31, sets: [0, 0], blades: ['slash', 'slash'], might: [1000, 1000] } satisfies Outcome['rounds'][number];
const pair = (mine: Calling = 'sword'): [Corner, Corner] => [corner('a', hero('An', mine), 'slash', false), corner('b', hero('Liên', 'seal'), 'slash', false)];
it('says that both fell instead of blaming the time', () => {
  const late = { ...fallen, score: [40, 40] as [number, number], duration: 90 },
    match = { id: 'm', sides: pair(), score: [0, 0] as [number, number] };
  const after = result({ ...match, winner: null, blades: ['slash', 'slash'], rounds: [fallen, late] });
  expect(after).toMatch(/Hiệp 1 Hòa Cả hai cùng ngã .*Hiệp 2 Hòa Hết giờ/);
  const pause = (rounds: Outcome['rounds']) =>
    text(html(h(Pause, { ...{ me: 'a', hero: hero('An', 'sword'), send: nothing, duel: { count: 5, round: 2 } as DuelView }, match: { ...match, set: 0, rounds } })));
  expect(pause([fallen])).toContain('Cả hai cùng ngã');
  expect(pause([fallen])).not.toContain('Hết giờ');
  expect(pause([late])).toContain('Hết giờ');
});
it('compares both for each round once somebody has put on another set', () => {
  const sides = pair();
  sides[0].might = 1200;
  sides[0].numbers.health += 20;
  const rounds = [{ ...fallen }, { ...fallen, sets: [1, 0] as [number, number], might: [1200, 1000] as [number, number] }];
  const page = result({ id: 'm', sides, score: [0, 0], winner: null, blades: ['slash', 'slash'], rounds });
  expect(page).toMatch(/Lực chiến Bạn Liên Hiệp 1 1\.000 1\.000 .*Hiệp 2 1\.200 1\.000 yếu hơn bạn 20%/);
  // What was true of the last round only is not said of every one of them.
  expect(page).not.toContain('mỗi hiệp');
  expect(result({ id: 'm', sides, score: [0, 0], winner: null, blades: ['slash', 'slash'], rounds: [rounds[1]] })).toMatch(/Bạn mạnh hơn 20% .*mỗi hiệp/);
});
it('asks for another match with the blade of the last one, also if no round of it was fought to its end', () => {
  const orders: string[] = [];
  const press = (view?: Partial<ArenaView>, change: Partial<Outcome> = {}) => {
    const last: Outcome = { id: 'm', sides: pair(), score: [0, 0], winner: 0, forfeited: 'b', rounds: [], blades: ['pierce', 'crush'], ...change };
    let go = nothing;
    const Page = () => {
      [, , go] = useRematch({
        ...{ last, me: 'a', hero: hero('An', 'sword'), device: ':desk', level: 'used', send: (order) => orders.push(order) },
        view: view && { peers: [lien], rooms: { on: 0, limit: 2 }, ...view },
      });
      return null;
    };
    html(h(Page));
    go();
    return orders.pop();
  };
  expect(press({})).toBe('vs:invite:pierce:b:desk');
  expect(press({ from: lien })).toBe('vs:accept:pierce:b:desk');
  expect(press({}, { shade: true })).toBe('vs:shade:pierce:used:desk');
  expect(press({}, { shade: true, machine: 'good' })).toBe('vs:machine:pierce:desk');
  // With equal numbers also as the same class, which need not be his own.
  const even = { even: true as const, sides: pair('seal') };
  expect(press({}, { ...even, shade: true, machine: 'good' })).toBe('vs:machine:pierce:even:seal:desk');
  expect(press({}, even)).toBe('vs:invite:pierce:b:even:seal:desk');
  expect(press({ from: { ...lien, even: true } }, even)).toBe('vs:accept:pierce:b:even:seal:desk');
});
it('lets him choose a class for a match with equal numbers, and for no other', () => {
  const classes = '[Kiếm Sĩ] [Võ phu] [Trận sư]';
  expect(search({})).not.toContain(classes);
  const even = { ...arms, even: true };
  expect(shown({}, { arms: even })).toContain(classes);
  // The names of the arms are those of the class he has chosen.
  expect(shown({}, { arms: even })).toContain('Hệ quyền');
  expect(shown({}, { arms: { ...even, calling: 'seal' } })).toContain('Hệ trận');
  expect(shown({}, { arms: { ...arms, calling: 'seal' } })).toContain('Hệ quyền');
  // The terms of an invitation are those of whoever has asked.
  const asked = (from: object, more: object = {}) => shown({ from: { ...lien, ...from } }, { arms: { ...arms, calling: 'seal', ...more } });
  expect(asked({ even: true })).toContain(classes);
  expect(asked({}, { even: true })).not.toContain(classes);
  const before = hero();
  before.journey!.features = before.journey!.features.filter((f) => f !== 'arena_even');
  expect(shown({}, { hero: before, arms: even })).not.toContain(classes);
});
it('puts the class into an order only where it is a choice', () => {
  const now = hero(),
    before = hero();
  before.journey!.features = before.journey!.features.filter((f) => f !== 'arena_even');
  const terms = { even: true, calling: 'seal' } as const;
  expect([termsOf(now, terms), termsOf(now, { even: true }), termsOf(now, { ...terms, even: false })]).toEqual([':even:seal', ':even:fist', '']);
  expect([termsOf(before, terms), termsOf(before, { ...terms, even: false })]).toEqual([':even', '']);
  // A server from before the classes knows no such answer.
  expect([answerTo(now, terms), answerTo(now, { ...terms, even: false }), answerTo(before, terms)]).toEqual([':even:seal', '', '']);
});
it('names the classes of a match with equal numbers afterwards, in the result and in the list', () => {
  const last: Outcome = { id: 'm', even: true, sides: pair('seal'), score: [0, 0], winner: null, rounds: [fallen], blades: ['slash', 'slash'] };
  expect(result(last)).toContain('Trận sư đấu Trận sư');
  expect(result({ ...last, even: undefined })).not.toContain(' đấu Trận sư');
  const own = hero();
  own.journey!.record!.last.push({ id: 'm', opponent: { id: 'b', name: 'Liên' }, at: now, summary: 'x', callings: ['seal', 'sword'] });
  expect(shown({}, { hero: own, tab: 'record' })).toContain('Trận sư đấu Kiếm Sĩ');
});
it('keeps health and danger on the result of whoever is out in the open world again', () => {
  const last: Outcome = { id: 'm', sides: pair(), score: [0, 0], winner: null, rounds: [fallen], blades: ['slash', 'slash'], home: true };
  const page = (change: object) => html(h(Result, {
    ...{ last, me: 'a', hero: hero('An', 'sword'), touch: true, open: true, busy: false, level: 'used', called: false },
    ...{ send: nothing, close: nothing, exit: nothing, shift: nothing, ...change },
  } as Parameters<typeof Result>[0]));
  expect(page({ safety: '40 / 100' })).toContain('<div class="result__safety">40 / 100</div>');
  expect(page({ safety: false })).not.toContain('result__safety');
});
it('shows whose shadow others meet, and that it has no name unless he lends his', () => {
  const page = (o = hero('An', 'sword')) => shown({}, { hero: o, tab: 'shades' });
  expect(page()).toMatch(/Bóng của bạn Kiếm Sĩ, Nguyệt Đao, Kiếm trúc, Dây buộc Lực chiến [\d.]+\. Bóng không có tên\./);
  const lends = hero('An', 'sword');
  Object.assign((lends.journey!.friends ??= {} as NonNullable<NonNullable<typeof lends.journey>['friends']>), { shade: true });
  expect(page(lends)).toMatch(/Bóng đang mang tên An\..*\[Bỏ tên tôi khỏi bóng\]/);
});
it('says in one line why somebody cannot fight here', () => {
  const alone = hero();
  delete alone.linked;
  for (const tab of ['search', 'invite', 'shades'] as const) {
    const page = shown({ peers: [lien] }, { hero: alone, tab });
    expect(page).toContain('Liên kết tài khoản để vào Võ Đài.');
    expect(page).not.toMatch(/\[(Tìm trận|Mời Liên|Đấu bóng)/);
  }
});
it('shows the flags at the ring too once it leads into the arena', () => {
  const ring = (challenge: Frame['challenge']) =>
    text(html(h(WorldVersus, {
      ...{ hero: hero(), send: nothing, track: nothing, open: nothing, hall: undefined, first: null, busy: false },
      ...{ self: { ...self, ...ringCenter }, frame: frame({ arena: undefined, challenge }) },
    } as unknown as Parameters<typeof WorldVersus>[0])));
  const peers = [{ id: 'b', name: 'Liên', might: 1200, flag: 'own' as const }];
  const waiting = ring({ arena: true, flag: true, peers });
  expect(waiting).toMatch(/\[Tắt cờ\].*\[Thách đấu Liên\].*Đang bật cờ Sức thật/);
  expect(waiting).not.toContain('[Bật cờ');
  // As it always was where there is no arena behind it.
  expect(ring({ flag: true, peers: [{ id: 'b', name: 'Liên' }] })).not.toContain('Thách đấu');
});
it('says that robes and jades do nothing in a match, where there are any, and counts the souls of the lords', () => {
  expect(search({})).toContain('Áo và ngọc cũng không có tác dụng trong trận.');
  const before = hero();
  before.journey!.features = before.journey!.features.filter((f) => f !== 'relics');
  const page = shown({}, { hero: before });
  expect(page).not.toContain('Áo và ngọc');
  const plain = hero('Liên', 'seal'),
    dressed = hero('Liên', 'seal');
  Object.assign(dressed.presets[dressed.active], { robe: 'shade', jade: 'twin' });
  expect(corner('b', dressed, 'slash', false)).toEqual(corner('b', plain, 'slash', false));
  Object.assign(dressed.journey!.relics!, { won: [0, 1, 2, 3, 4], taken: [0, 1, 2, 3, 4] });
  expect(rival('b', dressed).parts.map(([name]) => name)).toContain('soul');
  expect(search({ from: rival('b', dressed) })).toMatch(/0 Hồn thủ lĩnh \+\d/);
});
it('names the second button of both callings beside their numbers', () => {
  const sides = (a: Calling, b: Calling) =>
    text(html(h(Found, {
      ...{ me: 'a', duel: { count: 5, round: 1 } as DuelView },
      match: { id: 'm', rounds: [], set: 0, sides: [corner('a', hero('An', a), 'slash', false), corner('b', hero('Liên', b), 'slash', false)] },
    })));
  expect(sides('fist', 'seal')).toContain('Song Kình · Bày Trận');
  expect(sides('sword', 'sword')).toMatch(/Đòn thường Phi kiếm Thu đòn/);
  // Whom he meets and that he has nothing to press is said above that.
  expect(sides('sword', 'sword')).toMatch(/Đã có đối thủ Trận tự bắt đầu, không cần bấm\. Hiệp 1 sau 5/);
});
it('shows whoever is in the arena as being there, and neither on the way to the boat nor to be walked to', () => {
  const at = { area: 'shore' as const, ...places.ferry, hp: 100, max: 100, goal: 'ferry' };
  const members = [
    { id: 'a', name: 'An', boat: 'ready' as const, ...at },
    { id: 'b', name: 'Liên', arena: true as const, ...at },
  ];
  const page = text(html(h(Party, {
    ...{ team: { op: 'team', members } as Team, actors: [self], send: nothing, self, hero: hero(), area: 'shore' as const, track: nothing, go: nothing },
  })));
  expect(page).toContain('Thuyền · 1/2 sẵn sàng');
  expect(page).toMatch(/Liên Võ Đài/);
  expect(page).not.toContain('Đi tới');
});
it('leads from the pages of the fighter to nothing of the region while in the arena, and says when gear counts', () => {
  const page = (change: Partial<Frame>, plain?: boolean) =>
    text(html(h(Training, { hero: hero(), frame: frame(change), self, page: 'stats', open: nothing, track: nothing, plain })));
  const inside = page({});
  // Where the six groups stand over every page, they lead there, and no page has to.
  expect(inside.includes('[Võ Đài]')).toBe(!flags.hub);
  expect(inside).toContain('[Võ kỹ]');
  for (const name of ['Bản đồ', 'Đồng hành', 'Trang bị']) expect(inside).not.toContain('[' + name + ']');
  const outside = page({ arena: undefined });
  expect(outside).not.toContain('[Võ Đài]');
  expect(outside).toContain('[Trang bị]');
  expect(inside).not.toContain('ngoài tỉ thí');
  expect(page({}, true)).toContain('Trang bị ngoài tỉ thí');
});
