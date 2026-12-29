import { createElement as h, useState, type FunctionComponent } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Confirm } from '../../src/ui/parts/Confirm';
import { Opening } from '../../src/ui/parts/Opening';
import type { AdventureProps } from '../../src/ui/WorldAdventure';
import { WorldChange } from '../../src/ui/WorldChange';
import { WorldCommunity } from '../../src/ui/WorldCommunity';
import { WorldHeritage } from '../../src/ui/WorldHeritage';
import { WorldJournal } from '../../src/ui/WorldJournal';
import { Forge } from '../../src/ui/WorldPanels';
import { Sheet } from '../../src/ui/WorldSheet';
import { WorldStable } from '../../src/ui/WorldStable';
import { WorldStory } from '../../src/ui/WorldStory';
import { WorldWorkshop } from '../../src/ui/WorldWorkshop';
import { stable } from '../../src/world/animals';
import { freshHero } from '../../src/world/build';
import { changeCalling } from '../../src/world/callings';
import type { HallView, Report } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { firstLook } from '../../src/world/pages';
import type { Frame, Pose } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { stage } from './stage';
import { say } from '../../src/world/say';
import { shown } from './spoken';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const nothing = () => {};

it('says after four seconds that a book did not come, and asks for it again', async () => {
  vi.useFakeTimers();
  const ask = vi.fn();
  const t = await stage(() => h(Opening, { what: 'sổ chợ', ask }));
  expect(t.text()).toBe('Đang mở sổ chợ…');
  await t.pass(3999);
  expect(t.text()).toBe('Đang mở sổ chợ…');
  await t.pass(1);
  expect(t.text()).toBe('Chưa mở được sổ chợ. Mạng chậm hoặc bến đang bận.Thử lại');
  expect(ask).not.toHaveBeenCalled();
  await t.press('Thử lại');
  expect(ask).toHaveBeenCalledOnce();
  expect(t.text()).toBe('Đang mở sổ chợ…');
  // It waits as long again, and can be asked again.
  await t.pass(3999);
  expect(t.button('Thử lại')).toBeUndefined();
  await t.pass(1);
  await t.press('Thử lại');
  expect(ask).toHaveBeenCalledTimes(2);
  // Nobody waits any more once the book is there.
  await t.leave();
  expect(vi.getTimerCount()).toBe(0);
});

it('puts a question at the foot of the sheet, under the list, and leaves its place in the list', async () => {
  const done = vi.fn();
  function Page() {
    const [asked, ask] = useState(false);
    return asked
      ? h(Confirm, { label: 'Mua', onConfirm: done, onCancel: () => ask(false), children: h('p', null, 'Trả 40 đồng') })
      : h('button', { onClick: () => ask(true) }, 'Mua lô');
  }
  const t = await stage(() => h(Sheet, { title: 'Chợ bến', touch: true, close: nothing, children: h(Page) }));
  const list = t.find('settings__list')!,
    foot = t.find('hub-foot')!;
  expect(foot.childNodes).toEqual([]);
  await t.press('Mua lô');
  expect(t.text(list)).toBe('');
  expect(t.find('world-asked', list)).toBeDefined();
  expect(t.text(foot)).toBe('Trả 40 đồngMuaQuay lại');
  // Between the list and the way out, in the order that the keys walk.
  const { childNodes } = list.parentNode!;
  expect(childNodes.indexOf(foot)).toBe(childNodes.indexOf(list) + 1);
  expect(childNodes.at(-1)!.textContent).toBe('Đóng');
  expect(document.activeElement).toBe(t.button('Quay lại'));
  await t.press('Mua');
  expect(done).toHaveBeenCalledOnce();
  await t.press('Quay lại');
  expect(foot.childNodes).toEqual([]);
  expect(t.text(list)).toBe('Mua lô');
});

/** A page as the world shows it. `props` can be changed between two drawings, as an answer of the server does. */
async function open(page: FunctionComponent<AdventureProps>, prepare: (at: AdventureProps) => void) {
  const hero = freshHero('An');
  unlock(hero, [...features], 0);
  const props = {
    ...{ hero, track: nothing, open: nothing, sending: '', busy: false },
    self: { id: 'a', name: 'An', ...places.dock } as unknown as Pose,
    frame: { tick: 600, area: 'shore', winter: false, iceOpen: false, combat: false, dead: 0 } as unknown as Frame,
    send: vi.fn((command: string) => void Object.assign(props, { sending: command, busy: true })),
  };
  prepare(props);
  const t = await stage(() =>
    h(Sheet, { title: 'Trang', touch: true, close: nothing, busy: props.busy, children: h(page, { ...props }) }),
  );
  const buttons = () => {
    const all = [...t.each('BUTTON')];
    const shut = (b: (typeof all)[number]) => 'aria-disabled' in b.attributes || 'disabled' in b.attributes;
    return {
      waiting: all.filter((b) => b.attributes['aria-disabled'] === 'true').map((b) => b.textContent),
      locked: all.filter((b) => 'disabled' in b.attributes).map((b) => b.textContent),
      free: all.filter((b) => !shut(b)).map((b) => b.textContent),
    };
  };
  /** The tap, and the page as it is right after it. */
  const press = async (label: string) => {
    await t.press(label);
    await t.again();
  };
  const settle = async (change: () => void) => {
    change();
    Object.assign(props, { sending: '', busy: false });
    await t.again();
  };
  return { ...t, props, hero, press, settle, buttons };
}

it('asks for the ash of a lamp first, sends it once and stays locked until the answer', async () => {
  const p = await open(WorldHeritage, ({ hero }) => Object.assign(hero, { xp: 40000, ash: 1000 }));
  await p.press('Bến nhà');
  await p.press('Thả đèn · 240 tro');
  expect(p.props.send).not.toHaveBeenCalled();
  const foot = p.find('hub-foot')!;
  expect(p.text(foot)).toBe('Dùng 240 tro, còn 760. Cất đi và thả lại miễn phí.Xác nhận · Thả đènQuay lại');
  await p.press('Xác nhận · Thả đèn');
  expect(p.props.send.mock.calls).toEqual([['path:memory:lamp:0']]);
  expect(p.text(p.find('hub-sending')!)).toBe('Đang gửi…');
  expect(p.buttons().locked).toEqual(['Đang gửi…']);
  expect(p.buttons().free).toContain('Quay lại');
  await p.press('Đang gửi…');
  expect(p.props.send).toHaveBeenCalledOnce();
  await p.settle(() => {
    p.hero.ash -= 240;
    p.hero.journey!.heritage!.lamps = 1;
  });
  // The next lamp costs more, so it is asked about anew.
  expect(p.text(foot)).toBe('');
  expect(p.button('Thả đèn · 480 tro')).toBeDefined();
  await p.press('Thả đèn · 480 tro');
  p.hero.ash = 470;
  await p.again();
  expect(p.text()).toContain('Đèn kế cần 480 tro · Đang có 470');
  expect(p.text(foot)).toBe('');
});

it('lets only the pressed button wait on the pages of what is remembered, kept and followed', async () => {
  const own = async (
    page: FunctionComponent<AdventureProps>,
    prepare: (at: AdventureProps) => void,
    [tab, label, other]: string[],
    command: string,
  ) => {
    const p = await open(page, prepare);
    if (tab) await p.press(tab);
    await p.press(label);
    expect(p.props.send.mock.calls, label).toEqual([[command]]);
    expect(p.buttons(), label).toMatchObject({ waiting: [label], locked: [] });
    expect(p.buttons().free, label).toContain(other);
    // A second tap sends nothing.
    await p.press(label);
    expect(p.props.send, label).toHaveBeenCalledOnce();
    await p.settle(nothing);
    expect(p.buttons().waiting, label).toEqual([]);
    await p.leave();
  };
  const kept = ({ hero }: AdventureProps) => void (hero.journey!.heritage!.keeps = [0, 1]);
  await own(WorldHeritage, kept, ['Bến nhà', 'Đặt Nét trúc', 'Đặt Đèn miếu'], 'path:memory:show:0');
  const herd = ({ hero }: AdventureProps) =>
    void Object.assign(hero.journey!.stable!, { owned: ['horse', 'deer'], mount: 'horse' });
  await own(WorldStable, herd, ['', 'Về chuồng', 'Chọn ' + stable.deer], 'path:pet:rest');
  await own(WorldStory, nothing, ['', 'Theo đuổi', 'Hồi tưởng'], 'path:story:pin:story');
});

it('asks about a turn of the story with the shared question, and takes it back when the talk is over', async () => {
  const p = await open(WorldStory, ({ hero, self }) => {
    // Everything of the first chapter is done but the answer.
    hero.quests.push('shrine', 'bridge', 'bamboo');
    Object.assign(self, places.dock);
  });
  const first = shown(say('chronicle.choice0x0')),
    second = shown(say('chronicle.choice0x1'));
  expect(p.button(first), p.text()).toBeDefined();
  await p.press(first);
  const foot = p.find('hub-foot')!;
  expect(p.text(foot)).toBe(
    first + ' · Sau khi chọn có thể xem lại nhánh kia trong Hồi tưởng.' + 'Xác nhận' + 'Quay lại',
  );
  p.props.frame = { ...p.props.frame, combat: true };
  await p.again();
  expect(p.text(foot)).toBe('');
  p.props.frame = { ...p.props.frame, combat: false };
  await p.again();
  expect(p.text(foot)).toBe('');
  await p.press(second);
  await p.press('Xác nhận');
  expect(p.props.send.mock.calls).toEqual([['path:story:choose:0:1']]);
  expect(p.buttons().locked).toEqual(['Đang gửi…']);
  await p.settle(() => p.hero.journey!.story.choices.push(1));
  expect(p.text(foot)).toBe('');
});

it('names the calling on the button that takes it, since a small screen has scrolled its name away', async () => {
  const p = await open(WorldChange, ({ hero, self }) => {
    Object.assign(hero, { xp: 6000, calling: 'fist', worn: 'fist' });
    Object.assign(self, places.shrine);
  });
  await p.press('Trận sư');
  await p.press('Làm Trận sư');
  expect(p.text(p.find('hub-foot')!)).toMatch(/Lần đổi kế sau 30 ngày\.Xác nhận · Trận sưQuay lại$/);
  await p.press('Xác nhận · Trận sư');
  expect(p.props.send.mock.calls).toEqual([['path:class:seal']]);
});

it('shows what the forge takes with a drawn arrow that a screen reader can say', async () => {
  const p = await open(WorldWorkshop, ({ hero, self }) => {
    Object.assign(hero, { xp: 20315, ash: 800, active: 1, owned: ['sun', 'link'], rootKnown: true });
    for (const set of hero.presets) set.weapon = 'sun';
    unlock(hero, [...features], 0);
    hero.journey!.bench!.supply = { blank: { free: 0, bound: 5 } };
    Object.assign(self, places.forge);
  });
  expect(p.text()).toContain('Bộ 2 · ');
  expect(p.text()).toContain('Đang dùng ở bộ 1, 2, 3');
  await p.press('Cường hóa +1');
  const foot = p.find('hub-foot')!;
  expect(p.text(p.find('settings__list')!)).toContain('Lò rèn · Bộ 2');
  const signs = p.each('svg').filter((m) => foot.contains(m));
  expect(signs.map((m) => [m.attributes['data-of'], m.attributes.role, m.attributes['aria-label']])).toEqual(
    Array(3).fill(['next', 'img', 'thành']),
  );
  expect(p.text(foot)).toBe('Tro 800  776 · Tinh thạch 191  189Phôi 5  4 (4 khóa)Xác nhậnQuay lại');
});

it('keeps a trial forge quote at the foot and drops it on combat, departure, or a changed hero', async () => {
  const p = await open((props) => h(Forge, { ...props, open: nothing, tab: 'gear', setTab: nothing }), ({ hero, self, frame }) => {
    Object.assign(hero, { xp: 480, ash: 60, rootKnown: true, owned: ['link'] });
    Object.assign(self, places.forge);
    frame.areaPreview = true;
  });
  const foot = p.find('hub-foot')!;
  const price = () => p.press('60 tro');
  await price();
  expect(p.text(foot)).toContain('Nhật kiếm · 60 tro');
  expect(p.text(foot)).toContain('Xác nhậnGiữ đồ');
  expect(document.activeElement).toBe(p.button('Giữ đồ'));
  await p.press('Giữ đồ');
  for (const change of [
    () => p.hero.version++,
    () => Object.assign(p.props.frame, { combat: true }),
    () => Object.assign(p.props.self, places.shrine),
  ]) {
    await price();
    expect(p.find('world-compare')).toBeDefined();
    await p.settle(change);
    expect(p.text(foot)).toBe('');
    expect(p.find('world-compare')).toBeUndefined();
    await p.settle(() => {
      p.props.frame.combat = false;
      Object.assign(p.props.self, places.forge);
    });
  }
  expect(p.props.send).not.toHaveBeenCalled();
  await price();
  await p.press('Xác nhận');
  await price();
  expect(p.props.send).toHaveBeenCalledExactlyOnceWith('sun');
  expect(p.find('world-compare')).toBeUndefined();
  expect(p.hero.ash).toBe(60);
});

it('says which other calling still wears a piece, and does not offer to melt it', async () => {
  const p = await open(WorldWorkshop, ({ hero, self }) => {
    Object.assign(hero, { xp: 6000, ash: 800, owned: ['sun', 'link'], rootKnown: true });
    for (const set of hero.presets) set.weapon = 'sun';
    unlock(hero, [...features], 0);
    const b = hero.journey!.bench!;
    const first = b.items.find((i) => i.model === 'sun')!;
    b.items.push({ ...first, id: 'worn', level: 3 }, { ...first, id: 'spare', level: 2 });
    for (const r of b.refs) r.weapon!.id = 'worn';
    changeCalling(hero, 'fist', 1);
    // A new calling starts with the pieces in use, and only then puts on others.
    for (const r of b.refs) r.weapon!.id = first.id;
    Object.assign(self, places.forge);
  });
  const show = (level: string) => p.press(p.buttons().free.find((name) => name!.includes(level))!);
  await show('+3');
  expect(p.text()).toContain('Đang dùng ở bộ của Kiếm Sĩ');
  expect(p.buttons().free).not.toContain('Tháo món này');
  await show('+2');
  expect(p.text()).toContain('Trong kho');
  expect(p.buttons().free).toContain('Tháo món này');
});

it('names at the foot which device goes, since the list may be scrolled away from it', async () => {
  const at = (hour: number) => new Date(2026, 11, 5, hour, 12).toISOString();
  const devices = [
    { id: 'd1', label: 'macOS · Chrome', seen: at(9), current: true },
    { id: 'd2', label: 'Android · Chrome', seen: at(10), current: false },
    { id: 'd3', label: 'Android · Chrome', seen: at(17), current: false },
  ];
  const journal = { expires: null, rows: [], provider: 'Google', devices };
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => journal })));
  const frame = { combat: false, dead: 0 };
  const page = () => h(WorldJournal, { hero: freshHero('An'), frame, first: null });
  const t = await stage(() => h(Sheet, { title: 'Nhật ký', touch: true, close: nothing, children: page() }));
  await t.press('Khôi phục');
  await t.again();
  const foot = t.find('hub-foot')!;
  // Two phones of the same kind are told apart by when they were last here.
  const ways = t.each('BUTTON').filter((b) => b.textContent === 'Đăng xuất thiết bị');
  expect(ways).toHaveLength(2);
  await t.press('Đăng xuất thiết bị');
  expect(t.text(foot)).toMatch(/^Android · Chrome, 10:12 .*, sẽ thoát ngay\.Xác nhận đăng xuấtGiữ phiên$/);
  await t.press('Giữ phiên');
  await t.press('Đăng xuất');
  expect(t.text(foot)).toMatch(/^Lần sau đăng nhập lại bằng tài khoản này\./);
});

it('sums up a trip in the words of the calling that did each thing, also after a change', async () => {
  const start = freshHero('An');
  unlock(start, ['realm', 'classes'], 0);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ expires: null, rows: [] }) })));
  const told = async (to: string) => {
    const hero = structuredClone(start);
    hero.mastery.slash = 48;
    if (to !== 'sword') changeCalling(hero, to, 1);
    hero.mastery.pierce = 48;
    const first = { hero: start, at: 0 };
    const t = await stage(() => h(WorldJournal, { hero, first, frame: { combat: false, dead: 0 } }));
    await t.again();
    return t.each('P').map((e) => e.textContent).find((line) => line.startsWith('Đã xong'));
  };
  expect(await told('sword')).toBe('Đã xong · Nguyệt Đao 48 điểm · Kinh Lôi 48 điểm');
  expect(await told('fist')).toBe('Đã xong · Nguyệt Đao 48 điểm · Điểm Kình 48 điểm');
  expect(await told('seal')).toBe('Đã xong · Nguyệt Đao 48 điểm · Lôi Trận 48 điểm');
});

it('names at the foot the ticket and the person that support decides about, and who is put forward', async () => {
  const at = 1.8e12;
  const review = { charge: { id: 'f', ref: 'e'.repeat(36), owner: 'x', amount: 40 }, question: 0 };
  const proposal = { by: 'other', reason: 0, code: 'abcd', at };
  const report = (id: string, name: string, more: Partial<Report>): Report => ({
    ...{ id: id.repeat(36), at, from: 'x', target: { id: name, name }, reason: 2, ...more },
  });
  const goods = { owner: 'x', ref: 'd'.repeat(36), at, question: 1, lines: [{ good: 'ore' as const, n: 3 }] };
  const cases = [
    report('1', 'Lan', { review: { ...review, proposal } }),
    report('2', 'Nhi', { parcel: goods }),
    report('3', 'Đông', { held: at + 3600000 }),
    report('4', 'Tùng', { review }),
  ];
  const guild = {
    ...{ id: 'g', name: 'Hội Trúc', crest: 0, owner: 'boss', active: at - 31 * 86400000, requests: [], invited: [] },
    ...{ log: [], message: 0, points: 0, stage: 0, flags: 0 },
    members: [
      { id: 'boss', name: 'Vân', rank: 3, since: 0, points: 0 },
      { id: 'a', name: 'An', rank: 2, since: 0, points: 0 },
      { id: 'mate', name: 'Lam', rank: 2, since: 0, points: 0 },
    ],
  };
  const p = await open(WorldCommunity, (at0) => {
    const guildPage = { page: 0, pages: 1, total: 0 };
    const hall = { at, directory: [], guildPage, near: [], staff: true, look: firstLook };
    at0.hero.linked = true;
    at0.hero.journey!.friends!.guild = { id: 'g', rank: 2, since: 0, crest: 0 } as never;
    at0.hall = { ...hall, cases, guild } as HallView;
  });
  // The book has come.
  await p.settle(nothing);
  const foot = p.find('hub-foot')!;
  const asks = async (label: string) => {
    await p.press(label);
    const said = p.text(foot);
    await p.press('Quay lại');
    return said;
  };
  await p.press('Lam · Phó bang · 0 điểm');
  expect(await asks('Đề cử')).toContain('Cả bang bỏ phiếu cho Lam trong bảy ngày.');
  await p.press('Hỗ trợ');
  expect(await asks('Duyệt hoàn 40 đồng')).toContain('Phiếu 11111111 · Lan. ');
  expect(await asks('Hàng đã giao đủ')).toContain('Phiếu 22222222 · Nhi. ');
  expect(await asks('Đề nghị · Giao thiếu')).toContain('Phiếu 22222222 · Nhi. Đề nghị bù 1 Quặng.');
  expect(await asks('Đóng phiếu')).toContain('Phiếu 33333333 · Đông. ');
  expect(await asks('Đề nghị · Thu trùng')).toContain('Phiếu 44444444 · Tùng. Hoàn 40 đồng');
  expect(await asks('Giữ nguyên phí')).toContain('Phiếu 11111111 · Lan. ');
});
