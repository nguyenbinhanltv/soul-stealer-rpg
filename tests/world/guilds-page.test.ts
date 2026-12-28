import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WorldCommunity } from '../../src/ui/WorldCommunity';
import { WorldVersus } from '../../src/ui/WorldVersus';
import { freshHero } from '../../src/world/build';
import { newFriends, trialTime, type Guild, type HallView } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { firstLook } from '../../src/world/pages';
import type { Frame, Pose } from '../../src/world/protocol';
import { newRecord, ringCenter, type Banner } from '../../src/world/versus';

// Asks the browser, which there is none of here.
vi.mock('../../src/ui/hooks', async (original) => ({ ...(await original<object>()), useMediaQuery: () => false }));

const now = 1.8e12,
  hour = 3600000,
  nothing = () => {};
beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());
const book = (change: Partial<Guild> = {}): Guild => ({
  ...{ id: 'g'.repeat(8), name: 'Hội Trúc', crest: 0, owner: 'boss', active: now, requests: [], invited: [], log: [] },
  ...{ message: 0, points: 0, stage: 0, flags: 0 },
  members: [
    { id: 'boss', name: 'Vân', rank: 3, since: 0, points: 0 },
    { id: 'a', name: 'An', rank: 0, since: 0, points: 0 },
    { id: 'mate', name: 'Lam', rank: 1, since: 0, points: 0 },
  ],
  ...change,
});
const view = (guild?: Guild, change: Partial<HallView> = {}): HallView => ({
  ...{ at: now, directory: [], guildPage: { page: 0, pages: 1, total: 0 }, guild, near: [], staff: false },
  look: firstLook,
  ...(change as object),
});
function hero(rank?: number) {
  const o = freshHero('An');
  o.linked = true;
  unlock(o, [...features], 0);
  o.journey!.record = newRecord();
  const s = (o.journey!.friends = newFriends());
  if (rank !== undefined) s.guild = { id: 'g'.repeat(8), name: 'Hội Trúc', rank, since: 0, crest: 0 } as typeof s.guild;
  return o;
}
const scene = (o: ReturnType<typeof hero>, hall: HallView, frame: Partial<Frame> = {}) => ({
  ...{ hero: o, hall, send: nothing, track: nothing, open: nothing },
  self: { id: 'a', name: 'An', x: 0, z: 78 } as unknown as Pose,
  frame: { tick: 600, area: 'shore', camps: [], combat: false, dead: 0, ...frame } as unknown as Frame,
});
/** The page as one line of text, each button in brackets, and locked ones with a mark. */
const text = (markup: string) =>
  markup
    .replace(/<button[^>]*?( disabled="")?[^>]*>/g, (tag) => (/ disabled=""/.test(tag) ? ' [x ' : ' ['))
    .replace(/<\/button>/g, '] ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\[(x )? /g, (all) => all.trimEnd());
const community = (o: ReturnType<typeof hero>, hall: HallView, more: object = {}) =>
  text(html(h(WorldCommunity, { ...scene(o, hall), ...more })));

it('tells a recruit what waits and shows a member the jobs and the invitation to a party', () => {
  const trial = book();
  trial.members[1].trial = now + 30 * hour;
  const recruit = community(hero(0), view(trial, { mates: ['mate'] }));
  expect(recruit).toContain('Tân binh · Bang chủ Vân');
  expect(recruit).toContain('Tân binh đọc bảng tin và góp công.');
  expect(recruit).toContain('[Góp đèn · 1 điểm');
  expect(recruit).not.toContain('Nhận việc');
  // The 72 hours are over and nobody was there to raise them.
  trial.members[1].trial = now - 1;
  const member = community(hero(0), view(trial, { mates: ['mate'] }));
  expect(member).toContain('Thành viên · Bang chủ Vân');
  expect(member).not.toContain('Tân binh đọc');
  expect(member).toContain('[Nhận việc');
  const taken = community(hero(1), view(book({ takers: ['a', 'mate'] })));
  expect(taken).toContain('Đã nhận việc · An, Lam');
  expect(taken).toContain('[Trả việc');
});
it('asks for the ash of the next lamp, says what is missing and stops at four', () => {
  const o = hero(1);
  o.ash = 200;
  expect(community(o, view(book()))).not.toContain('Đèn treo thêm');
  expect(community(o, view(book({ stage: 1 })))).toContain('[Treo đèn thứ 1 · 120 tro');
  const short = html(h(WorldCommunity, scene(o, view(book({ stage: 1, lights: 1 })))));
  expect(short).toContain('<p class="world-unmet">Đèn thứ 2 cần 240 tro · Đang có 200</p>');
  expect(community(o, view(book({ stage: 1, lights: 4 })))).toContain('Nhà đèn đã treo đủ.');
  expect(community(o, view(book({ stage: 1, lights: 1, closing: now + hour })))).not.toContain('Đèn treo thêm');
});
it('leaves the colour and the greeting to the owner once the flag stands', () => {
  const g = book({ stage: 2, greet: 1 });
  expect(community(hero(2), view(g))).not.toContain('Màu đèn');
  expect(community(hero(3), view(book({ stage: 1 })))).not.toContain('Màu đèn');
  const own = community(hero(3), view(g));
  for (const word of ['Màu đèn', '[Ngọc trúc', 'Câu chào', 'Giờ của bang', 'Giờ của bạn']) expect(own).toContain(word);
});
it('shows eight lines of a long history and the rest on demand', () => {
  const page = community(hero(1), view(book({ log: Array.from({ length: 40 }, (_, i) => 'Dòng ' + i + '.') })));
  expect(page).toContain('Dòng 7.');
  expect(page).not.toContain('Dòng 8.');
  expect(page).toContain('[Xem cả sổ');
});
it('shows the guild of somebody nearby with the way in, and to a member only what it is', () => {
  const guild = {
    ...{ id: 'other', name: 'Hội Sen', crest: 1, count: 7, hours: 6 },
    ...{ closed: false, asked: false, invited: false },
  };
  const near = { near: [{ id: 'far', name: 'Tùng', guild }] };
  const stranger = community(hero(), view(undefined, near), { tab: 'Quanh đây' });
  expect(stranger).toMatch(/Hội Sen · othe · 7\/24/);
  expect(stranger).toContain('Thường có mặt · ');
  expect(stranger).toContain('[Xin gia nhập');
  const member = community(hero(1), view(book(), near), { tab: 'Quanh đây' });
  expect(member).toContain('Hội Sen');
  expect(member).not.toContain('Xin gia nhập');
});
it('locks what is saved while a command is on its way', () => {
  const o = hero(3);
  o.ash = 9000;
  o.journey!.friends!.led = 1;
  const page = community(o, view(book({ stage: 1 })), { busy: true });
  for (const word of ['Góp đèn · 1 điểm', 'Góp công dẫn đường · 10 điểm', 'Treo đèn thứ 1 · 120 tro', 'Nhận việc'])
    expect(page).toContain('[x ' + word);
});

const banner = (change: Partial<Banner> = {}): Banner => ({
  ...{ id: 'w', guilds: ['g'.repeat(8), 'other'], names: ['Hội Trúc', 'Hội Sen'], at: now + 5 * 60000 },
  ...{ confirmed: true, squads: [['x', 'y'], []], subs: [null, null] },
  ...change,
});
const versus = (o: ReturnType<typeof hero>, war?: Banner, frame: Partial<Frame> = {}, tab = 'Chiến bang') =>
  text(html(h(WorldVersus, { ...scene(o, view(book(), { war }), frame), tab })));
it('offers the place of a substitute, also to somebody who finds the squad full', () => {
  const page = versus(hero(1), banner());
  expect(page).toContain('Người thay 0/2');
  expect(page).toContain('[Đăng ký thay người');
  expect(page).not.toContain('[Đăng ký thi đấu');
  expect(versus(hero(1), banner({ subs: ['mate', null] }))).not.toContain('Đăng ký thay người');
  // A war that was booked before this release has no substitutes yet, and may still get them.
  const { subs: _, ...older } = banner({ squads: [[], []] });
  expect(versus(hero(1), older)).toContain('[Đăng ký thi đấu');
  const mine = versus(hero(1), banner({ subs: ['a', null] }));
  expect(mine).toContain('Bạn là người thay.');
  expect(mine).toContain('[Rút đăng ký');
  const recruit = book();
  Object.assign(recruit.members[1], { since: now - hour, trial: now - hour + trialTime });
  const late = text(
    html(h(WorldVersus, { ...scene(hero(0), view(recruit, { war: banner() })), tab: 'Chiến bang' })),
  );
  expect(late).toContain('Ở bang đủ 72 giờ mới giữ đèn · Còn');
  expect(late).not.toContain('Đăng ký thay người');
});
it('tells somebody who was put back to recruit how long that lasts and who can end it', () => {
  const g = book(),
    page = () => text(html(h(WorldVersus, { ...scene(hero(0), view(g, { war: banner() })), tab: 'Chiến bang' })));
  Object.assign(g.members[1], { since: now - 100 * 24 * hour, trial: now + trialTime });
  expect(page()).toContain('Tân binh chưa được giữ đèn · Còn 72 giờ, hoặc phó bang nhận làm thành viên');
  expect(page()).not.toContain('Đăng ký thay người');
  g.members[1].trial = now - 1;
  expect(page()).toContain('[Đăng ký thay người');
  // A rank ends it at once, also when the old date is still written down.
  Object.assign(g.members[1], { rank: 1, trial: now + trialTime });
  expect(page()).toContain('[Đăng ký thay người');
});
it('lets the substitute wait during the match and a player leave the place in the break only', () => {
  const on = banner({ at: now - 200000, squads: [['x', 'y'], ['p', 'q']], subs: ['a', null] }),
    wait = (ready: boolean) => ({ challenge: { peers: [], sub: { ready, left: 40 } } });
  expect(versus(hero(1), on, wait(false))).toMatch(/Nghỉ giữa hiệp sau 40 giây.*\[Đứng chờ thay người/);
  const waiting = versus(hero(1), on, wait(true));
  expect(waiting).toContain('[Thôi chờ');
  // How many of the four are ready says nothing any more.
  expect(waiting).not.toContain('Sẵn sàng');
  expect(versus(hero(1), banner(), { challenge: { peers: [], ready: 1 } })).toContain('Sẵn sàng 1/4');
  const duel = {
    ...{ blade: 'slash', id: 'w', war: true, opponents: [], score: [3, 2], side: 0, count: 0, left: 200 },
    ...{ protection: 0, lights: [], respawn: 0 },
  } as unknown as Frame['duel'];
  const half = versus(hero(1), on, { duel });
  expect(half).not.toContain('Nhường chỗ');
  expect(half).toContain('[Bỏ cuộc');
  const rest = versus(hero(1), on, { duel: { ...duel!, count: 21, rest: { bench: 'Nhi', gone: 'Lam' } } });
  expect(rest).toContain('Hiệp hai sau 21 giây');
  expect(rest).toContain('Lam đã rời trận.');
  expect(rest).toContain('[Nhường chỗ cho Nhi');
  // Leaving in the break is a concession and not a cancelled match.
  expect(rest).toContain('[Bỏ cuộc');
});
it('lists every opponent of a result with block and report, wherever they are', () => {
  const o = hero(1);
  o.journey!.record!.last = [
    {
      ...{ id: 'match-0001', opponent: { id: 'p', name: 'Tùng' }, others: [{ id: 'q', name: 'Đông' }], at: now },
      summary: 'Giữ đèn · Thắng 4–1',
    },
  ];
  o.journey!.friends!.blocks = [{ id: 'q', name: 'Đông' }];
  const page = versus(o, undefined, { area: 'lake' }, 'Kết quả');
  expect(page).toMatch(/Tùng \[Chặn.*\[Báo cáo trận.*Đông Đã chặn/);
  expect(page.match(/Báo cáo trận/g)).toHaveLength(2);
});
it('says at the ring what keeps somebody from a duel', () => {
  const at = { self: { id: 'a', name: 'An', ...ringCenter } as unknown as Pose };
  const o = hero(1);
  o.journey!.record!.protection = now + 12000;
  const page = html(h(WorldVersus, { ...scene(o, view(book()), { area: 'lake' }), ...at }));
  expect(page).toContain('<p class="world-unmet">Có thể đăng ký sau 12 giây</p>');
});
