import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { ALLOWED } from '../../src/engine/settings';
import { keyboardInset } from '../../src/ui/hooks';
import { Confirm } from '../../src/ui/parts/Confirm';
import { glance, rests } from '../../src/ui/parts/Still';
import { isSaved, Pending } from '../../src/ui/pending';
import { nearest } from '../../src/ui/WorldAtlas';
import { LOOT, Notes, PARTY, REFUSED, SAVED } from '../../src/ui/notes';
import { recall, remember } from '../../src/ui/remember';
import { Forge, forPin, localActions, Party } from '../../src/ui/WorldPanels';
import { WorldStable } from '../../src/ui/WorldStable';
import { WorldRealm } from '../../src/ui/WorldRealm';
import { parts } from '../../src/ui/WorldSettings';
import { leaveField, Sheet } from '../../src/ui/WorldSheet';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { doors } from '../../src/world/progression';
import { HZ, type Frame, type Pose } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';

afterEach(() => vi.unstubAllGlobals());
const nothing = () => {};

it('makes room for a keyboard, and not for the bars of the browser or a page that is pinched larger', () => {
  const view = { height: 390, offsetTop: 0, scale: 1 };
  expect(keyboardInset(390, view)).toBe(0);
  expect(keyboardInset(390, { ...view, height: 334 })).toBe(0);
  expect(keyboardInset(390, { ...view, height: 180 })).toBe(210);
  expect(keyboardInset(844, { ...view, height: 500, offsetTop: 60 })).toBe(284);
  expect(keyboardInset(390, { ...view, height: 130, scale: 3 })).toBe(0);
});

it('sends a purchase once until it is answered, and does not hold up what is played live', () => {
  const p = new Pending();
  expect(p.busy(0)).toBe(false);
  expect(p.take('hall:market:buy:1:1', 0)).toBe(true);
  expect(p.take('hall:market:buy:1:1', 300)).toBe(false);
  expect(p.busy(300)).toBe(true);
  expect(p.take('halt', 300)).toBe(true);
  expect(p.take('hall:read', 300)).toBe(true);
  p.settle();
  expect(p.busy(301)).toBe(false);
  expect(p.take('hall:market:buy:1:1', 302)).toBe(true);
  // An answer that never comes does not lock the page for good.
  expect(p.busy(302 + 4000)).toBe(false);
  for (const live of ['walk:forge', 'team:accept', 'vs:open:slash', 'hall:read:guilds:1', 'revive', 'trip:20:40'])
    expect(isSaved(live), live).toBe(false);
  for (const saved of ['path:door:bamboo', 'hall:guild:leave', 'preset-1', 'link', 'shrine'])
    expect(isSaved(saved), saved).toBe(true);
});

it('gives a finger the nearest landmark within its reach', () => {
  const marks = { left: { x: 0, z: 0 }, right: { x: 20, z: 0 } };
  expect(nearest(marks, { x: 8, z: 3 }, 22)).toBe('left');
  expect(nearest(marks, { x: 13, z: 0 }, 22)).toBe('right');
  expect(nearest(marks, { x: 13, z: 0 }, 6)).toBeUndefined();
  expect(nearest(marks, { x: 60, z: 0 }, 22)).toBeUndefined();
});

it('lets the keys that leave a field through and keeps those that are typed', () => {
  class Field extends EventTarget {
    parentElement = new EventTarget();
  }
  class Key extends Event {
    constructor(
      type: string,
      readonly init: KeyboardEventInit,
    ) {
      super(type, init);
    }
  }
  vi.stubGlobal('HTMLInputElement', Field);
  vi.stubGlobal('KeyboardEvent', Key);
  const press = (key: string, target: EventTarget, isComposing = false) => {
    const heard: string[] = [];
    const event = {
      key,
      target,
      nativeEvent: { code: key, repeat: false, isComposing },
      preventDefault: () => heard.push('prevented'),
      stopPropagation: () => heard.push('stopped'),
    };
    if (target instanceof Field)
      target.parentElement.addEventListener('keydown', (e) => heard.push('beside ' + (e as Key).init.key));
    leaveField(event as unknown as Parameters<typeof leaveField>[0]);
    return heard;
  };
  for (const key of ['Escape', 'ArrowUp', 'ArrowDown'])
    expect(press(key, new Field())).toEqual(['prevented', 'stopped', 'beside ' + key]);
  for (const key of ['w', 'm', 'ArrowLeft', 'Enter']) expect(press(key, new Field())).toEqual([]);
  // Escape first ends a word that an input method has not finished.
  expect(press('Escape', new Field(), true)).toEqual([]);
  expect(press('Escape', new EventTarget())).toEqual([]);
});

function scene() {
  const zone = new Zone('shore', 'shell');
  const hero = freshHero('An');
  unlock(hero, [...features], 0);
  const me = zone.join('a', hero);
  const frame = (change: Partial<Frame> = {}) =>
    ({
      ...{ tick: 600, area: 'shore', winter: false, iceOpen: false, camps: [0, 1], combat: false, dead: 0 },
      gate: { phase: 'ready', left: 0 },
      ...change,
    }) as unknown as Frame;
  const self = { ...me, id: 'a', kind: 'ronin', x: places.shrine.x, z: places.shrine.z } as unknown as Pose;
  return { hero, frame, self };
}

it('draws an open page once a second or when its state changes, and a covered one not at all', () => {
  const { frame } = scene();
  const at = glance(frame());
  expect(glance(frame({ tick: 600 + HZ - 1, ack: 9, dash: 3, poise: 50 }))).toBe(at);
  expect(glance(frame({ tick: 600 + HZ }))).not.toBe(at);
  expect(glance(frame({ combat: true }))).not.toBe(at);
  expect(glance(frame({ lobby: { kind: 'kiln', left: 9 } as unknown as Frame['lobby'] }))).not.toBe(at);
  const draw = () => null;
  expect(rests({ draw, on: [1, at] }, { draw, on: [1, at] })).toBe(true);
  expect(rests({ draw, on: [1, at] }, { draw, on: [2, at] })).toBe(false);
  expect(rests({ draw, on: [1, at] }, { draw, on: undefined })).toBe(true);
  expect(rests({ draw, on: undefined }, { draw, on: [1, at] })).toBe(false);
});

it('locks only the answer that commits while a command is on its way', () => {
  const ask = (busy: boolean) =>
    html(h(Confirm, { label: 'Xác nhận', busy, onConfirm: nothing, onCancel: nothing, children: h('p', null, 'Giá') }));
  expect(ask(false)).toMatch(/<button type="button" class="button button--primary[^>]*>Xác nhận<\/button>/);
  expect(ask(true)).toMatch(/<button disabled="" type="button" class="button button--primary[^>]*>Đang gửi…<\/button>/);
  expect(ask(true)).toMatch(/<button type="button" class="button display">Để sau<\/button>/);
});

it('says a refusal as an alert and an answer as a status', () => {
  const sheet = (props: object) =>
    html(h(Sheet, { title: 'Chợ bến', touch: true, close: nothing, children: h('p', null, 'Lô'), ...props }));
  expect(sheet({ notice: { text: 'Đã mua' } })).toContain('<span role="status">Đã mua</span>');
  expect(sheet({ notice: { text: 'Thiếu đồng', refused: true } })).toContain(
    '<span role="alert" class="world-alert">Thiếu đồng</span>',
  );
  expect(sheet({ busy: true, notice: { text: 'Đã mua' } })).toContain('Đang gửi…');
  // Without a connection the page stays, but nothing in it can be used.
  const waiting = sheet({ waiting: true, busy: true });
  expect(waiting).toContain('Đang đối chiếu…');
  expect(waiting).toContain('Lô');
  expect(waiting).toMatch(/<section[^>]*inert=""/);
  // Start on a gamepad goes by this class, see tests/gamepad.test.ts.
  expect(sheet({})).toContain('world-page');
  expect(sheet({ close: undefined })).not.toContain('world-page');
});

it('starts the page of the party with those who are in it', () => {
  const { hero, self } = scene();
  const mate = { ...self, name: 'Bình', max: 120, area: 'shore' as const, goal: 'forge' };
  const page = html(
    h(
      Party,
      {
        ...{ hero, self, actors: [self], area: 'shore', track: nothing, send: nothing },
        team: { op: 'team', members: [mate, { ...mate, id: 'b', name: 'Chi' }], invite: { id: 'c', name: 'Dương' } },
      },
      h('button', null, 'Chợ bến'),
    ),
  );
  const order = ['Thành viên · 2/4', 'Dương mời bạn', 'Chi', 'Chợ bến', 'Ở gần'].map((word) => page.indexOf(word));
  expect(order.every((at) => at > 0)).toBe(true);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

it('writes large amounts with separators in the forge', () => {
  const { hero, frame, self } = scene();
  Object.assign(hero, { xp: 1190, ash: 123456, seals: 1200 });
  const page = html(
    h(Forge, { hero, self, frame: frame(), send: nothing, open: nothing, tab: 'Trang bị', setTab: nothing }),
  );
  for (const amount of ['1.190', '123.456 tro', '1.200 ấn', '· 1.200', '· 6.000']) expect(page).toContain(amount);
  expect(page).not.toMatch(/123456|· 6000/);
});

it('locks the breakthrough while it is being saved', () => {
  const { hero, frame, self } = scene();
  hero.xp = doors[0].xp + 100;
  hero.journey!.book.trials.bamboo.steps = ['lesson'];
  const page = (busy: boolean) =>
    html(h(WorldRealm, { hero, self, frame: frame(), busy, send: nothing, track: nothing, open: nothing }));
  expect(page(false)).toMatch(/<button type="button" class="button button--primary[^>]*>Phá cảnh/);
  expect(page(true)).toMatch(/<button disabled="" type="button" class="button button--primary[^>]*>Phá cảnh/);
  // Gold is not the only sign of where the swordsman stands.
  expect(page(false).match(/display-italic">◆ /g)).toHaveLength(1);
});

it('shows where a form can be done in the open, also after the dummy has passed it', () => {
  const { hero, frame, self } = scene();
  hero.xp = doors[2].xp + 100;
  hero.journey!.book.passed = 2;
  const { trials } = hero.journey!.book;
  const pinned: string[] = [];
  const page = (change: Partial<Frame> = {}) => {
    const element = { hero, self, frame: { ...frame(), camps: [3], ...change } as Frame };
    return html(h(WorldRealm, { ...element, send: nothing, track: (id) => pinned.push(id), open: nothing }));
  };
  expect(page()).toContain('Thực chiến 0/3');
  expect(page()).toContain('Ghim Bãi trúc 6');
  trials.return.steps = ['field'];
  expect(page()).toContain('Thực chiến 1/3');
  expect(page()).toContain('Ghim Bãi trúc 4');
  trials.return.steps = ['field', 'field'];
  expect(page()).toContain('Ghim Vong Thuyền');
  expect(page({ area: 'lake' })).toContain('Ghim Miếu cổ');
  trials.return.steps = ['lesson', 'field', 'lesson'];
  expect(page()).toContain('Thực chiến 1/3');
  expect(page()).toContain('Ghim Bãi trúc 6');
  trials.return.steps = ['field', 'field', 'field'];
  expect(page()).toContain('Thực chiến 3/3');
  expect(page()).not.toContain('Ghim Bãi trúc');
});

it('puts the errand of the pin on the button and loses none of the others', () => {
  const { hero, frame, self } = scene();
  hero.linked = true;
  // Between the dummy and the forge, in reach of both.
  Object.assign(self, { x: places.dummy.x - 2, z: places.dummy.z });
  const at = { hero, frame: frame(), self };
  const list = localActions(at);
  const ids = (pin: string) => forPin(list, pin, at).map(([id]) => id);
  expect(ids('')).toEqual(list.map(([id]) => id));
  expect(ids('forge')[0]).toBe('open');
  expect(ids('dummy')[0]).toBe('train');
  // The lesson of the door is not what waits at the stone on the other side of the bay.
  expect(ids('shrine')).toEqual(ids(''));
  expect([...ids('forge')].sort()).toEqual([...ids('')].sort());
});

it('reads a refusal before the party, the party before what is saved, and that before loot', () => {
  vi.useFakeTimers();
  const seen: (string | undefined)[] = [];
  const notes = new Notes((n) => seen.push(n && n.text + (n.refused ? '!' : '')));
  notes.add('+1 tro', LOOT);
  notes.add('Đã lưu', SAVED);
  notes.add('Không đủ tro', REFUSED);
  notes.add('+2 tro', LOOT);
  notes.add('Tới cổng', PARTY);
  notes.add('+3 tro', LOOT);
  expect(seen).toEqual(['+1 tro', 'Đã lưu', 'Không đủ tro!']);
  vi.advanceTimersByTime(5900);
  expect(seen).toHaveLength(3);
  vi.advanceTimersByTime(200);
  expect(seen.at(-1)).toBe('Tới cổng');
  vi.advanceTimersByTime(3500);
  expect(seen.at(-1)).toBeUndefined();
  notes.add('Đã lưu', SAVED);
  notes.clear();
  vi.advanceTimersByTime(9000);
  expect(seen.slice(-2)).toEqual(['Đã lưu', undefined]);
  vi.useRealTimers();
});

it('drops just the obsolete ready check, even while a refusal has priority', () => {
  vi.useFakeTimers();
  try {
    const seen: (string | undefined)[] = [];
    const notes = new Notes(n => seen.push(n?.text));
    const ready = 'Điện Vọng Chuông · Mở Đồng hành để xác nhận';
    notes.add(ready, SAVED);
    notes.add('+1 tro', LOOT);
    notes.dismiss(ready);
    expect(seen).toEqual([ready, '+1 tro']);
    notes.add('Không đủ tro', REFUSED);
    notes.add(ready, SAVED);
    notes.dismiss(ready);
    expect(seen.at(-1)).toBe('Không đủ tro');
    vi.advanceTimersByTime(6000);
    expect(seen).toEqual([ready, '+1 tro', 'Không đủ tro', undefined]);
    notes.add('Đã lưu', SAVED);
    notes.dismiss(ready);
    expect(seen.at(-1)).toBe('Đã lưu');
    notes.dispose();
  } finally {
    vi.useRealTimers();
  }
});

it('remembers through a reload, and as long as the page without a storage', () => {
  const shelf = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => shelf.get(k) ?? null,
    setItem: (k: string, v: string) => shelf.set(k, v),
    removeItem: (k: string) => shelf.delete(k),
  });
  remember('pin-shore', 'me forge');
  expect(recall('pin-shore')).toBe('me forge');
  expect([...shelf.keys()]).toEqual(['hk-world-pin-shore']);
  remember('pin-shore', '');
  expect(recall('pin-shore')).toBeUndefined();
  expect(shelf.size).toBe(0);
  const refuse = () => {
    throw Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
  remember('sitting', '40');
  expect(recall('sitting')).toBe('40');
});

it('says what a companion of this grade brings, and the bonded sword with the reason an art rests', () => {
  const { hero, frame, self } = scene();
  Object.assign(hero.journey!.stable!, { owned: ['horse'], mount: 'horse' });
  hero.journey!.stable!.visits.horse = ['shore/dock', 'shore/forge', 'shore/shrine'];
  const stable = html(h(WorldStable, { hero, self, frame: frame(), send: nothing, track: nothing, open: nothing }));
  expect(stable).toContain('Đang có · Biết cúi đầu chờ chủ. Bậc sau · Khăn yên màu');
  hero.journey!.arts!.kits[0] = { art: 'breath', alternate: false, bond: 'pierce' };
  const page = html(
    h(Forge, { hero, self, frame: frame(), send: nothing, open: nothing, tab: 'Phi kiếm', setTab: nothing }),
  );
  expect(page).toMatch(/Bản mệnh · Kinh Lôi · Sở trường · Truy Ảnh · Tạm ngưng\. \S/);
});

it('offers only what the lake game can set as well', () => {
  const fields = parts.flatMap(([, lines]) => lines.map(([field]) => field));
  expect(new Set(fields).size).toBe(fields.length);
  for (const field of ['quality', 'sound', 'warning', 'flashes', 'looks'] as const) expect(fields).toContain(field);
  for (const field of fields) expect(ALLOWED[field].length).toBeGreaterThan(1);
});

it('marks a refusal of the world, and only that', () => {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: 3, saved: null }, (m) => events.push(m));
  const place = { ...initial(), ...places.dummy };
  const seat = { id: 'a', hero: freshHero('An'), receipt: '', place, epoch: '1', connected: true };
  region.handle({ op: 'join', seats: [seat] });
  const act = (arg: string, seq: number) => {
    const request = { op: 'action' as const, epoch: '1', arg, seq, id: 'act-' + seq, version: 0 };
    region.handle({ op: 'action', id: 'a', request });
    return events.pop();
  };
  expect(act('lantern', 1)).toMatchObject({ op: 'notice', refused: true });
  expect(act('train', 2)).toEqual({ op: 'notice', id: 'a', message: expect.stringContaining('Tập 30 giây') });
});

const css = readFileSync(new URL('../../src/styles/world.css', import.meta.url), 'utf8');
it('mixes every channel token into a colour, so that no declaration is dropped', () => {
  expect(css.match(/(?<!rgb\()var\(--(ink|paper|danger|danger-text|divine|companion)\)/g)).toBeNull();
});

it('leaves the ink on the primary button wherever it stands', () => {
  const recipe = css.match(/^\.world-recipe button[^{]*\{/m)![0];
  expect(recipe).toContain(':not(.button--primary)');
  expect(css).toMatch(/\.world-alert[^{]*\{\s*color: rgb\(var\(--danger-text\)\)/);
});

it('gives every control of the world the size of a fingertip', () => {
  const small = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, who, what]) => who.includes("data-touch='true'") && /min-height: (\d+)px/.test(what) && Number(RegExp.$1) < 44,
  );
  expect(small.map(([, who]) => who.trim())).toEqual([]);
});
