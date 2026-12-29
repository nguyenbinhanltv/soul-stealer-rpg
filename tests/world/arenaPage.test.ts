import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Facing, WorldArena } from '../../src/ui/WorldArena';
import { Party, type Team } from '../../src/ui/WorldPanels';
import { Training } from '../../src/ui/WorldTraining';
import { WorldVersus } from '../../src/ui/WorldVersus';
import { freshHero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { features, unlock } from '../../src/world/journey';
import type { Frame, Pose } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { corner, newRecord, ringCenter, rival, type ArenaView } from '../../src/world/versus';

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
const search = (view: Partial<ArenaView>) =>
  text(html(h(WorldArena, { hero: hero(), frame: frame(), self, send: nothing, busy: false, view: { peers: [], rooms: { on: 0, limit: 2 }, ...view } })));
const lien = rival('b', hero('Liên', 'seal')),
  son = rival('c', hero('Sơn', 'sword'));

it('searches instead of raising a flag, and keeps the list of who is there while it does', () => {
  const peers = [lien, son];
  const page = search({ peers });
  expect(page).toContain('[Tìm trận]');
  expect(page).toMatch(/Liên · Trận sư .*\[Mời Liên\]/);
  const waiting = search({ peers, search: { since: 0, might: 1000, reach: 5 } });
  expect(waiting).toContain('Đang tìm 0:10');
  expect(waiting).toContain('[Hủy tìm]');
  expect(waiting).toContain('[Mời Liên]');
  expect(waiting).not.toContain('[Tìm trận]');
  expect(page + waiting).not.toContain('cờ');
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
  const page = html(h(WorldArena, { hero: before, frame: frame(), self, send: nothing, busy: false, view: { peers: [], rooms: { on: 0, limit: 2 } } }));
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
    text(html(h(Facing, { me: 'a', match: { id: 'm', sides: [corner('a', hero('An', a), 'slash', false), corner('b', hero('Liên', b), 'slash', false)] } })));
  expect(sides('fist', 'seal')).toContain('Song Kình · Bày Trận');
  expect(sides('sword', 'sword')).toMatch(/\d Phi kiếm \d/);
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
  expect(inside).toContain('[Võ Đài]');
  for (const name of ['Bản đồ', 'Đồng hành', 'Trang bị']) expect(inside).not.toContain('[' + name + ']');
  const outside = page({ arena: undefined });
  expect(outside).not.toContain('[Võ Đài]');
  expect(outside).toContain('[Trang bị]');
  expect(inside).not.toContain('ngoài tỉ thí');
  expect(page({}, true)).toContain('Trang bị ngoài tỉ thí');
});
