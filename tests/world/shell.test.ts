import { readdirSync, readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { keyboardInset } from '../../src/ui/hooks';
import { Confirm, under } from '../../src/ui/parts/Confirm';
import { Opening } from '../../src/ui/parts/Opening';
import { glance, rests } from '../../src/ui/parts/Still';
import { isSaved, Pending } from '../../src/ui/pending';
import { nearest } from '../../src/ui/WorldAtlas';
import { LOOT, Notes, PARTY, REFUSED, SAVED } from '../../src/ui/notes';
import { recall, remember } from '../../src/ui/remember';
import { folk } from '../../src/render/worldFolk';
import { WorldAdventure } from '../../src/ui/WorldAdventure';
import { WorldChange } from '../../src/ui/WorldChange';
import { WorldHunt } from '../../src/ui/WorldHunt';
import { bidFor, digits, lastShelf, WorldMarket } from '../../src/ui/WorldMarket';
import { WorldMerits } from '../../src/ui/WorldMerits';
import { Forge, forPin, localActions, Party } from '../../src/ui/WorldPanels';
import { WorldStable } from '../../src/ui/WorldStable';
import { WorldRealm } from '../../src/ui/WorldRealm';
import { leaveField } from '../../src/ui/hub/Frame';
import { SettingsPage } from '../../src/ui/hub/SettingsPage';
import { Sheet } from '../../src/ui/WorldSheet';
import { freshHero } from '../../src/world/build';
import type { HallView } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import type { SaleView } from '../../src/world/market';
import { doors } from '../../src/world/progression';
import { HZ, type Frame, type Pose } from '../../src/world/protocol';
import { distance, places } from '../../src/world/shore';
import { tale } from '../../src/world/story';
import { Zone } from '../../src/world/zone';
import { shown } from './spoken';
import { stage } from './stage';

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
  expect(p.sending(300)).toBe('hall:market:buy:1:1');
  expect(p.take('halt', 300)).toBe(true);
  expect(p.take('hall:read', 300)).toBe(true);
  p.settle();
  expect(p.busy(301)).toBe(false);
  expect(p.sending(301)).toBe('');
  expect(p.take('hall:market:buy:1:1', 302)).toBe(true);
  // An answer that never comes does not lock the page for good.
  expect(p.busy(302 + 4000)).toBe(false);
  for (const live of ['walk:forge', 'team:accept', 'vs:open:slash', 'hall:read:guilds:1', 'revive', 'run:leave', 'trip:20:40'])
    expect(isSaved(live), live).toBe(false);
  for (const saved of ['path:door:bamboo', 'hall:guild:leave', 'run:drop:kiln', 'preset-1', 'link', 'shrine'])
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
  expect(ask(true)).toMatch(/<button type="button" class="button display">Quay lại<\/button>/);
});

it('takes a question back when a fight, a death or what it is about has changed, and not before', () => {
  const { frame } = scene();
  const at = under(frame(), ['lot', 3]);
  expect(under(frame({ tick: 900, combat: false }), ['lot', 3])).toBe(at);
  expect(under(frame({ combat: true }), ['lot', 3])).not.toBe(at);
  expect(under(frame({ dead: 240 }), ['lot', 3])).not.toBe(at);
  expect(under(frame(), ['lot', 4])).not.toBe(at);
  // The wait after a death counts down under a question. That is still the same death.
  expect(under(frame({ dead: 240 }))).toBe(under(frame({ dead: 100 })));
});

it('says a refusal as an alert and an answer as a status', () => {
  const sheet = (props: object) =>
    html(h(Sheet, { title: 'Chợ bến', touch: true, close: nothing, children: h('p', null, 'Lô'), ...props }));
  expect(sheet({ notice: { text: 'Đã mua' } })).toContain('<span role="status">Đã mua</span>');
  expect(sheet({ notice: { text: 'Thiếu đồng', refused: true } })).toContain(
    '<span role="alert" class="hub-refused">Thiếu đồng</span>',
  );
  expect(sheet({ busy: true, notice: { text: 'Đã mua' } })).toContain('Đang gửi…');
  // Without a connection the page stays, but nothing in it can be used.
  const waiting = sheet({ waiting: true, busy: true });
  expect(waiting).toContain('Đang đối chiếu…');
  expect(waiting).toContain('Lô');
  expect(waiting).toMatch(/<section[^>]*inert=""/);
  // Start on a gamepad goes by this class, see tests/gamepad.test.ts.
  expect(sheet({})).toContain('hub-page');
  expect(sheet({ close: undefined })).not.toContain('hub-page');
});

it('starts the page of the party with those who are in it', () => {
  const { hero, self } = scene();
  const mate = { ...self, name: 'Bình', max: 120, area: 'shore' as const, goal: 'forge', craft: undefined };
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
    h(Forge, { hero, self, frame: frame(), send: nothing, open: nothing, tab: 'gear', setTab: nothing }),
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
  expect(page(false).match(/display-italic"><svg class="world-mark" data-of="full"/g)).toHaveLength(1);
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

it('finds Mrs Tầm on every side of where she stands, and before the smith when the tale waits for her', () => {
  const { hero, frame, self } = scene();
  hero.linked = true;
  const tam = folk[0],
    named = () => localActions({ hero, frame: frame(), self }).flatMap(([id, said]) => (id === 'story' ? [shown(said)] : []));
  const s = hero.journey!.story;
  Object.assign(s, { choices: [], trees: 1, reeds: 3, pinned: 'story' });
  if (!hero.quests.includes('shrine')) hero.quests.push('shrine');
  for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    Object.assign(self, { x: tam.x + x, z: tam.z + z });
    expect(named()).toEqual(['Bà Tầm']);
    expect(tale(structuredClone(hero), { ...self, area: 'shore' }, 'choose:0:0')).toBeTruthy();
  }
  // At the forge the smith answers, whose tale it is not yet.
  Object.assign(self, places.forge);
  Object.assign(s, { trees: 0 });
  expect(named()).toEqual(['Thợ Lâm']);
  // Close to her it is she, also on the side of the forge and while the tale leads him elsewhere.
  Object.assign(self, { x: -2.6, z: 72.75 });
  expect(named()).toEqual(['Bà Tầm']);
});
it('lets Mrs Tầm greet whoever is new before anybody else, wherever they are in her reach', () => {
  const { hero, frame, self } = scene(),
    [tam] = folk;
  let beside = 0;
  for (let x = -8; x <= 6; x += 0.25)
    for (let z = 70; z <= 84; z += 0.25) {
      Object.assign(self, { x, z });
      const list = localActions({ hero, frame: frame(), self }).map(([id, said]) => [id, shown(said)]),
        [near, dock] = [distance(self, tam) <= 3, distance(self, places.dock) <= 6];
      if (near) beside++;
      // The dummy, with its lessons, is the only other thing on that side.
      if (near || dock) expect(list[0], `${x} ${z}`).toEqual(['story', 'Bà Tầm']);
      else expect(list.map(([, said]) => said), `${x} ${z}`).not.toContain('Bà Tầm');
    }
  expect(beside).toBeGreaterThan(400);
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
    h(Forge, { hero, self, frame: frame(), send: nothing, open: nothing, tab: 'blades', setTab: nothing }),
  );
  expect(page).toMatch(/Bản mệnh · Kinh Lôi · Sở trường · Truy Ảnh · Tạm ngưng\. \S/);
});

it('calls each setting the same for the eye and for a screen reader', async () => {
  for (const calling of ['sword', 'fist', 'seal'] as const) {
    const page = await stage(() => h(SettingsPage, { mode: 'world', preview: true, touch: true, sound: 'full', game: { set: nothing }, calling }));
    const lines = page.each('P').filter((e) => e.attributes.class === 'settings__label');
    const told = page.each('DIV').flatMap((e) => (e.attributes.role === 'group' ? e.attributes['aria-label'] : []));
    expect(told).toEqual(lines.map((e) => e.firstChild!.textContent));
    expect(told).toContain(calling === 'sword' ? 'Kiếm và quái' : 'Đòn đánh và quái');
  }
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
  expect(act('train', 2)).toEqual({ op: 'notice', id: 'a', message: expect.stringContaining('Tập 30 giây'), said: [{ code: 'lessons.drillStarts' }] });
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

it('gives the question at the foot no ground, frame or shadow of its own', () => {
  const all = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)];
  const rules = all.filter(([, who]) => /\.world-(foot|confirm|asked)/.test(who));
  expect(rules.length).toBeGreaterThan(5);
  for (const [, who, what] of rules) expect(what, who).not.toMatch(/background|border|shadow|position|padding/);
});

it('keeps the name on one line on the smallest phone on its side, or the status lies on the ring of the stick', () => {
  const [, small] = css.match(/@media \(--side-tight\) \{(\s*\.world \.rank__title[^]*?)\n\}/)!;
  expect(small).toMatch(/\.world \.rank__title \{\s*flex-wrap: nowrap/);
  expect(small).toMatch(/\.world \.rank__name \{[^}]*text-overflow: ellipsis/);
  // It has to come after the rule that lets the name wrap.
  expect(css.indexOf(small)).toBeGreaterThan(css.lastIndexOf('flex-wrap: wrap', css.indexOf(small)));
});

it('gives every control of the world the size of a fingertip', () => {
  const small = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, who, what]) => who.includes("data-touch='true'") && /min-height: (\d+)px/.test(what) && Number(RegExp.$1) < 44,
  );
  expect(small.map(([, who]) => who.trim())).toEqual([]);
});

it('marks a condition that is not met without colour and without an alarm', () => {
  const mark = (name: string) => css.match(new RegExp('^\\.' + name + '::before \\{([^}]*)\\}', 'm'))![1];
  expect(css).toMatch(/\.world-unmet[^{]*\{\s*color: rgb\(var\(--danger-text\)\)/);
  // An alert is a full lozenge, a condition an open one.
  expect(mark('world-alert')).toMatch(/background: currentColor/);
  expect(mark('world-unmet')).toMatch(/border: 1\.5px solid currentColor/);
  expect(mark('world-unmet')).not.toContain('background');
  const { hero, frame, self } = scene();
  const at = { hero, self, send: nothing, track: nothing, open: nothing };
  const hunt = html(h(WorldHunt, { ...at, frame: frame({ area: 'lake' }) }));
  expect(hunt).toContain('<p class="world-unmet">Về Bến Đèn để tự săn</p>');
  expect(html(h(WorldMerits, { ...at, frame: frame() }))).toMatch(/<p class="world-unmet">Mục tiêu 1\/6 mở ở 58\.000/);
  // Whoever has the realms reads it on a line of its own. The forge without them stays as it is.
  const forge = () => html(h(Forge, { ...at, frame: frame(), tab: 'gear', setTab: nothing }));
  expect(forge()).toContain('<p class="world-unmet">Cần 1.200 tu vi</p>');
  hero.journey!.active = false;
  expect(forge()).toMatch(/ · Cần 1\.200 XP<\/p>/);
  expect(forge()).not.toContain('world-unmet');
  // An animal says what is missing until that is done, and its button waits for it.
  hero.journey!.active = true;
  Object.assign(self, places.bridge);
  const fox = () => html(h(WorldStable, { ...at, frame: frame() })).replace(/^[^]*Bạn đường/, '');
  expect(fox()).toContain('<p class="world-unmet">Xong chương III');
  expect(fox()).toMatch(/<button disabled="" [^>]*>Xem dấu vó/);
  hero.journey!.story.choices = [0, 0, 0];
  expect(fox()).toContain('<p>Xong chương III');
  expect(fox()).toMatch(/<button type="button" [^>]*>Xem dấu vó/);
  // Another calling can be taken only once in a while.
  const change = () => html(h(WorldChange, { ...at, frame: frame() }));
  expect(change()).not.toContain('world-unmet');
  Object.assign(hero, { xp: 6000, calling: 'fist', turned: Date.now() });
  expect(change()).toMatch(/<p class="world-unmet">Đổi lớp được sau 30 ngày\.<\/p>/);
});

it('writes no missing condition as if it were ordinary text', () => {
  const plain = /<(p|span)>\s*(?:\{?['"`])?(?:Cần|Thiếu|Mở ở|Hãy|Chưa đủ|Đã đủ người|Đèn kế cần)[ .][^\n]*/g;
  for (const file of readdirSync(new URL('../../src/ui', import.meta.url)).filter((n) => /^World.*\.tsx$/.test(n)))
    expect(readFileSync(new URL('../../src/ui/' + file, import.meta.url), 'utf8').match(plain) ?? [], file).toEqual([]);
});

it('numbers the three sets the same way on every page', () => {
  for (const folder of ['../../src/ui', '../../src/world', '../../server/world'])
    for (const file of readdirSync(new URL(folder, import.meta.url)).filter((n) => /\.tsx?$/.test(n))) {
      const source = readFileSync(new URL(folder + '/' + file, import.meta.url), 'utf8');
      expect(source, file).not.toMatch(/bộ I{1,3}(?!\p{L})/iu);
    }
});

function market(tab: string, over: { coins?: number; busy?: boolean; combat?: boolean } = {}) {
  const { hero, frame, self } = scene();
  const now = 1.8e12;
  hero.linked = true;
  hero.quests.push('lake');
  hero.journey!.wallet!.coins = over.coins ?? 1500;
  const seller = { id: 'b', name: 'Bạch' };
  const lot = (id: string, change: Partial<SaleView> = {}) =>
    ({
      ...{ id, seller, format: 'buy', good: 'ore', n: 2, price: 1200, opens: now, expires: now + 7200000, revision: 1 },
      ...{ leading: false, bid: false, ...change },
    }) as SaleView;
  const cut = { page: 0, pages: 1, total: 1200 };
  const sales = [lot('x'), lot('y', { format: 'bid', price: 40 }), lot('z', { format: 'bid', price: 70 })];
  const hall = {
    ...{ at: now, linkedAt: 1, look: { good: 'all', order: 'unit', find: '' }, directory: [] },
    market: { sales, salePage: cut, own: [], led: [], members: [], paused: [] },
  } as unknown as HallView;
  Object.assign(self, { x: 0, z: 75 });
  const at = { hero, self, hall, tab, busy: over.busy, frame: frame({ combat: !!over.combat }) };
  return html(h(WorldMarket, { ...at, send: nothing, track: nothing, open: nothing }));
}

it('opens the market on its lots, with all kinds of goods behind one line', () => {
  const page = market('buy');
  expect(page).toMatch(/<details class="world-options"><summary>Tất cả · Giá đơn vị · 1\.200 lô đang bán<\/summary>/);
  expect(page.indexOf('</details>')).toBeLessThan(page.indexOf('2 Quặng'));
  expect(page).toContain('Mua cả lô · 1.200 đồng');
  // What cannot be paid says how much is missing in the place of its button.
  const poor = market('buy', { coins: 50 });
  expect(poor).toContain('<p class="world-unmet">Thiếu 1.150 đồng</p>');
  expect(poor).not.toContain('Mua cả lô');
  expect(poor).toContain('Đặt 40 đồng');
  expect(market('buy', { combat: true })).toContain('<p class="world-unmet">Hãy thoát giao tranh trước</p>');
});

it('locks the button that commits on every page while its command is on its way', () => {
  const order = (busy: boolean) => market('orders', { busy });
  expect(order(false)).toMatch(/<button type="button" class="button button--primary[^>]*>Nhận đơn thợ/);
  expect(order(true)).toMatch(/<button disabled="" type="button" class="button button--primary[^>]*>Nhận đơn thợ/);
  const { hero, frame, self } = scene();
  Object.assign(hero, { xp: 60000, linked: true });
  hero.journey!.book.passed = 3;
  hero.journey!.merits!.goals = [{ path: 'dock', from: -10 }];
  hero.journey!.story.choices = [0];
  hero.journey!.hunt!.known = [0];
  const at = { hero, self, frame: frame(), send: nothing, track: nothing, open: nothing };
  for (const [page, label] of [
    [WorldMerits, 'Nhận lời đề'],
    [WorldHunt, 'Bắt đầu tự săn'],
  ] as const) {
    const locked = new RegExp('<button disabled="" type="button" class="button button--primary[^>]*>' + label);
    expect(html(h(page, { ...at, busy: true })), label).toMatch(locked);
    expect(html(h(page, at)), label).not.toMatch(locked);
    expect(html(h(page, at)), label).toContain(label);
  }
  // In the forge every button commits. Only the one that was pressed waits, and it keeps the focus.
  Object.assign(self, places.forge);
  hero.rootKnown = true;
  const forge = html(h(Forge, { ...at, tab: 'skills', setTab: nothing, sending: 'pursuit' }));
  expect(forge.match(/aria-disabled="true"/g)).toHaveLength(1);
  expect(forge).toMatch(/aria-disabled="true"[^>]*>Lướt Kiếm · Pursuit/);
});

it('keeps a typed price with its own lot, and the shelf somebody looked at', () => {
  const typed = (text: string) => ({ y: { text, revision: 3 } });
  expect(bidFor(typed('55'), { id: 'y', revision: 3 }, 40)).toBe('55');
  expect(bidFor(typed('55'), { id: 'z', revision: 3 }, 70)).toBe('70');
  // Half typed it stays, also below the limit. Once others have gone past it, the next possible price is offered.
  expect(bidFor(typed(''), { id: 'y', revision: 3 }, 40)).toBe('');
  expect(bidFor(typed('55'), { id: 'y', revision: 4 }, 50)).toBe('55');
  expect(bidFor(typed('55'), { id: 'y', revision: 4 }, 60)).toBe('60');
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null });
  expect(lastShelf()).toBe('read');
  kept.set('hk-world-shelf', 'mold:time');
  expect(lastShelf()).toBe('read:sales:mold:time:0');
  for (const broken of ['mold', 'gone:unit', 'ore:unit:0:x', '']) {
    kept.set('hk-world-shelf', broken);
    expect(lastShelf(), broken).toBe('read');
  }
});
it('writes a typed number the only way the market reads it', () => {
  expect(['007', '0', '00', '10', '1.200đ', ''].map(digits)).toEqual(['7', '0', '0', '10', '1200', '']);
});

it('leaves no page blank while its book is on its way or closed', () => {
  expect(html(h(Opening, { what: 'sổ chợ', ask: nothing }))).toBe('<p role="status">Đang mở sổ chợ…</p>');
  const { hero, frame, self } = scene();
  const at = { hero, self, frame: frame(), send: nothing, track: nothing, open: nothing };
  expect(html(h(WorldAdventure, { ...at, page: 'market' }))).toContain('Đang mở sổ chợ…');
  delete hero.journey!.wallet;
  const closed = html(h(WorldAdventure, { ...at, page: 'market' }));
  expect(closed).toContain('Chợ bến đang tạm nghỉ');
  expect(closed).toContain('Mở bản đồ');
});

it('holds every accent of the language in each cut of a typeface that is used', () => {
  const css = readFileSync(new URL('../../src/styles/fonts.css', import.meta.url), 'utf8');
  const held = new Map<string, number[][]>();
  for (const [, face] of css.matchAll(/@font-face \{([^}]*)\}/g)) {
    const of = (what: string, usual: string) => face.match(new RegExp('font-' + what + ": '?([\\w ]+)"))?.[1] ?? usual;
    const cut = [of('family', ''), of('weight', '400'), of('style', 'normal')].join(' · ');
    const ranges = [...face.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(([, a, b]) => [parseInt(a, 16), parseInt(b ?? a, 16)]);
    held.set(cut, [...(held.get(cut) ?? []), ...ranges]);
  }
  expect([...held.keys()]).toEqual(expect.arrayContaining(['Hon Kiem Display · 500 · normal', 'Hon Kiem Display · 500 · italic']));
  const tones = ['', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323'];
  const letters = [...'aăâeêioôơuưy'].flatMap((letter) => tones.map((tone) => (letter + tone).normalize('NFC'))).concat('đ');
  for (const [cut, ranges] of held)
    expect(
      letters.flatMap((c) => [c, c.toUpperCase()]).filter((c) => !ranges.some(([a, b]) => c.codePointAt(0)! >= a && c.codePointAt(0)! <= b)),
      cut,
    ).toEqual([]);
});

it('writes only what the typefaces of the game hold', () => {
  const read = (path: string) => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8');
  const ranges = [...read('styles/fonts.css').matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(([, a, b]) => [
    parseInt(a, 16),
    parseInt(b ?? a, 16),
  ]);
  const strange = (path: string) =>
    [...new Set(read(path).replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, ''))].filter(
      (c) => c !== '\n' && !ranges.some(([a, b]) => c.codePointAt(0)! >= a && c.codePointAt(0)! <= b),
    );
  const files = (folder: string) => readdirSync(new URL('../../src/' + folder, import.meta.url));
  for (const file of files('ui').filter((n) => /^World.*\.tsx$/.test(n)))
    expect(strange('ui/' + file), file).toEqual([]);
  for (const file of files('world').filter((n) => n.endsWith('.ts')))
    expect(strange('world/' + file), file).toEqual([]);
  // What the server answers is read in the same typefaces.
  for (const file of files('../server/world').filter((n) => n.endsWith('.ts')))
    expect(strange('../server/world/' + file), file).toEqual([]);
});
