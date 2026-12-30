import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WorldCommunity } from '../../src/ui/WorldCommunity';
import { WorldVersus } from '../../src/ui/WorldVersus';
import { freshHero } from '../../src/world/build';
import { newFriends, notices, trialTime, type Guild, type HallView } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { firstLook } from '../../src/world/pages';
import type { Frame, Pose } from '../../src/world/protocol';
import { numbered } from '../../src/world/say';
import { newRecord, ringCenter, type Banner } from '../../src/world/versus';
import { shown } from './spoken';

const notice = (i: number) => shown(numbered('notice', i));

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
  const stranger = community(hero(), view(undefined, near), { tab: 'near' });
  expect(stranger).toMatch(/Hội Sen · othe · 7\/24/);
  expect(stranger).toContain('Thường có mặt · ');
  expect(stranger).toContain('[Xin gia nhập');
  const member = community(hero(1), view(book(), near), { tab: 'near' });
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
it('locks what needs the dock while somebody is away from it, and says so once', () => {
  const o = hero(3);
  o.ash = 9000;
  o.journey!.friends!.led = 1;
  o.journey!.heritage!.keeps = [0];
  o.journey!.heritage!.display = 0;
  const g = view(book({ stage: 1 }));
  const works = [
    ...['Góp bản Nét trúc', 'Góp đèn · 1 điểm', 'Góp phôi khóa · 3 điểm', 'Góp công dẫn đường · 10 điểm'],
    'Treo đèn thứ 1 · 120 tro',
  ];
  const line = 'Góp công, đặt kỷ vật và treo đèn tại Bến Đèn.';
  const here = community(o, g);
  for (const work of works) expect(here).toContain('[' + work);
  expect(here).not.toContain(line);
  const far = { self: { id: 'a', name: 'An', x: 0, z: 60 } as unknown as Pose };
  for (const [page, road] of [
    [community(o, g, far), line + ' [Chỉ đường về bến'],
    [community(o, g, { frame: { ...scene(o, g).frame, area: 'lake' } }), line + ' [Chỉ đường về bến'],
    [community(o, g, { frame: { ...scene(o, g).frame, combat: true } }), 'Hãy thoát giao tranh trước'],
  ]) {
    for (const work of works) expect(page).toContain('[x ' + work);
    expect(page.split(road)).toHaveLength(2);
    // What is not done at the dock stays open.
    expect(page).toContain('[Nhận việc');
  }
  expect(html(h(WorldCommunity, { ...scene(o, g), ...far }))).toContain('<p class="world-unmet">' + line);
  // Nothing left to do there.
  const done = book({ stage: 3, lights: 4 });
  done.members[1].display = 'Nét trúc';
  expect(community(o, view(done), far)).not.toContain(line);
});
it('locks all that the server refuses to a guild that waits to be dissolved, and leaves the ways out open', () => {
  const o = hero(3);
  o.ash = 9000;
  o.journey!.friends!.led = 1;
  o.journey!.heritage!.keeps = [0];
  o.journey!.heritage!.display = 0;
  const all = (closing?: number) => {
    const g = book({ stage: 1, closing, owner: 'a', requests: [{ id: 'r', name: 'Tùng' }], message: 2 });
    Object.assign(g.members[0], { rank: 2, display: 'Đèn miếu' });
    Object.assign(g.members[1], { rank: 3, display: 'Đèn miếu' });
    g.successor = { id: 'boss', end: now + hour };
    return view(g, { near: [{ id: 'far', name: 'Đông' }] });
  };
  const works = [
    ...['Góp bản Nét trúc', 'Góp đèn · 1 điểm', 'Góp phôi khóa · 3 điểm', 'Góp công dẫn đường · 10 điểm'],
    ...['Duyệt đơn', 'Từ chối', 'Nhận chức', 'Hủy đề cử', notice(0)],
  ];
  const open = community(o, all()),
    closing = community(o, all(now + hour));
  for (const work of works) {
    expect(open).toContain('[' + work);
    expect(closing).toContain('[x ' + work);
  }
  expect(closing.split('Việc của bang tạm khóa.')).toHaveLength(2);
  for (const way of ['Cất bản trưng bày', 'Hủy giải tán']) expect(closing).toContain('[' + way);
  expect(community(hero(1), all(now + hour))).toContain('[Rời bang');
  // Nothing waits at the dock, nobody can be asked in, and no war can be set.
  const away = { self: { id: 'a', name: 'An', x: 0, z: 60 } as unknown as Pose };
  expect(community(o, all(now + hour), away)).not.toContain('Chỉ đường về bến');
  expect(community(o, all(), { tab: 'near' })).toContain('[Mời vào bang');
  expect(community(o, all(now + hour), { tab: 'near' })).not.toContain('Mời vào bang');
  const war = (hall: HallView) => text(html(h(WorldVersus, { ...scene(o, hall), tab: 'war' })));
  expect(war(all())).toContain('Hẹn sau');
  expect(war(all(now + hour))).toContain('Bang đang chờ giải tán');
  expect(war(all(now + hour))).not.toContain('Hẹn sau');
});
it('founds a guild only at the dock and after the bell', () => {
  const o = hero();
  expect(community(o, view())).toMatch(/Gióng chuông ở Miếu cổ rồi về bến\..*\[x Lập bang/);
  o.quests.push('lake');
  expect(community(o, view())).toContain('[Lập bang');
  const far = community(o, view(), { self: { id: 'a', name: 'An', x: 30, z: 60 } as unknown as Pose });
  expect(far).toMatch(/Lập bang tại Bến Đèn\. \[Chỉ đường về bến ?\].*\[x Lập bang/);
});
it('does not offer to hang the notice that hangs already', () => {
  const page = community(hero(2), view(book({ message: 2 })));
  expect(page).toContain('Đang treo · ' + notice(2));
  for (const i of notices) expect(page).toContain((i === 2 ? '[x ' : '[') + notice(i));
});

const banner = (change: Partial<Banner> = {}): Banner => ({
  ...{ id: 'w', guilds: ['g'.repeat(8), 'other'], names: ['Hội Trúc', 'Hội Sen'], at: now + 5 * 60000 },
  ...{ confirmed: true, squads: [['x', 'y'], []], subs: [null, null] },
  ...change,
});
const versus = (o: ReturnType<typeof hero>, war?: Banner, frame: Partial<Frame> = {}, tab = 'war') =>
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
    html(h(WorldVersus, { ...scene(hero(0), view(recruit, { war: banner() })), tab: 'war' })),
  );
  expect(late).toContain('Ở bang đủ 72 giờ mới giữ đèn · Còn');
  expect(late).not.toContain('Đăng ký thay người');
});
it('tells somebody who was put back to recruit how long that lasts and who can end it', () => {
  const g = book(),
    page = () => text(html(h(WorldVersus, { ...scene(hero(0), view(g, { war: banner() })), tab: 'war' })));
  Object.assign(g.members[1], { since: now - 100 * 24 * hour, trial: now + trialTime });
  expect(page()).toContain('Tân binh chưa được giữ đèn · Còn 72 giờ, hoặc phó bang nhận làm thành viên');
  expect(page()).not.toContain('Đăng ký thay người');
  g.members[1].trial = now - 1;
  expect(page()).toContain('[Đăng ký thay người');
  // A rank ends it at once, also when the old date is still written down.
  Object.assign(g.members[1], { rank: 1, trial: now + trialTime });
  expect(page()).toContain('[Đăng ký thay người');
});
const sub = (ready: boolean) => ({ challenge: { peers: [], sub: { ready, left: 40 } } });
it('locks the dates of a war away from the dock', () => {
  const far = { self: { id: 'a', name: 'An', x: 0, z: 40 } as unknown as Pose };
  const page = (o: ReturnType<typeof hero>, war?: Banner, more: object = {}) =>
    text(html(h(WorldVersus, { ...scene(o, view(book(), { war })), ...more, tab: 'war' })));
  const line = 'Hẹn giờ và giữ đèn tại Bến Đèn.';
  for (const [war, label] of [
    [banner(), 'Đăng ký thay người'],
    [banner({ subs: ['a', null] }), 'Rút đăng ký'],
    [banner({ at: now - 1000 }), 'Sẵn sàng giữ đèn'],
  ] as const) {
    expect(page(hero(1), war)).toContain('[' + label);
    expect(page(hero(1), war)).not.toContain(line);
    expect(page(hero(1), war, far)).toContain('[x ' + label);
    expect(page(hero(1), war, far)).toContain(line + ' [Chỉ đường về bến');
  }
  expect(page(hero(2), banner(), far)).toContain('[x Hủy lịch đấu');
  // Long after the start the substitute is still wanted, and has only seconds to come.
  const on = banner({ at: now - 200000, squads: [['x', 'y'], ['p', 'q']], subs: ['a', null] }),
    { frame } = scene(hero(1), view()),
    called = (ready: boolean) => page(hero(1), on, { ...far, frame: { ...frame, ...sub(ready) } });
  expect(called(false)).toMatch(/Hẹn giờ và giữ đèn tại Bến Đèn\. \[Chỉ đường về bến ?\].*\[x Đứng chờ thay người/);
  expect(called(true)).not.toContain(line);
});
it('lets the substitute wait during the match and a player leave the place in the break only', () => {
  const on = banner({ at: now - 200000, squads: [['x', 'y'], ['p', 'q']], subs: ['a', null] });
  expect(versus(hero(1), on, sub(false))).toMatch(/Nghỉ giữa hiệp sau 40 giây.*\[Đứng chờ thay người/);
  const waiting = versus(hero(1), on, sub(true));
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
  const page = versus(o, undefined, { area: 'lake' }, 'results');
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
