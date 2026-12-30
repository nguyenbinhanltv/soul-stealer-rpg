import * as React from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { looming, LOOT, Notes, PARTY, REFUSED, SAVED } from '../../src/ui/notes';
import { chapters, WorldAdventure, type AdventureProps, type Page } from '../../src/ui/WorldAdventure';
import { freshHero, type Hero } from '../../src/world/build';
import type { HallView } from '../../src/world/community';
import { features, unlock, type Feature } from '../../src/world/journey';
import { firstLook } from '../../src/world/pages';
import { reached, realms } from '../../src/world/progression';
import type { Frame, Pose } from '../../src/world/protocol';
import { offset, places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { textOf } from '../../src/world/say';

const { createElement: h, useState } = React;
// Asks the browser, which there is none of here.
vi.mock('../../src/ui/hooks', async (original) => ({ ...(await original<object>()), useMediaQuery: () => false }));
beforeEach(() => void vi.useFakeTimers({ now: 1.8e12 }));
afterEach(() => void vi.useRealTimers());

const hero = (xp: number, flags: readonly Feature[] = features) => {
  const o = freshHero('An');
  Object.assign(o, { xp, linked: true, rootKnown: true });
  unlock(o, [...flags], 0);
  return o;
};

it('holds the notice of a new stretch while a boss warns, and shows it once the blow has fallen', () => {
  const z = new Zone('shore', 'boss'),
    [, , , next] = realms[0],
    before = hero(next - 1);
  before.quests.push('gate');
  const p = z.join('a', before, offset(places.boss, 0, 3));
  Object.assign(p, { auto: false, session: true, hp: 9000, max: 9000 });
  expect(z.summon('a')).toBe(true);
  const boss = () => [...z.mobs.values()].find((m) => m.kind === 'warden')!;
  const seen: string[] = [];
  const notes = new Notes((n) => n && seen.push(n.text + (n.refused ? '!' : '')));
  const tick = () => {
    p.lastInput = z.t;
    z.step();
    notes.hold(looming([boss()], z.t));
  };
  for (let i = 0; i < 1200 && !looming([boss()], z.t); i++) tick();
  expect(boss().warn).toBeGreaterThan(z.t);
  // A last kill carries the swordsman over a mark in the middle of the warning.
  const after = structuredClone(before);
  after.xp = next + 1;
  const mark = textOf(reached(before, after)!);
  expect(mark).toMatch(/^Đã tới /);
  notes.add('+2 tu vi', LOOT);
  notes.add(mark, SAVED);
  notes.add('+3 tu vi', LOOT);
  // The party and the answer to a key are not put off.
  notes.add('Tới cổng', PARTY);
  expect(seen).toEqual(['Tới cổng']);
  while (looming([boss()], z.t)) {
    tick();
    if (looming([boss()], z.t)) expect(seen).toEqual(['Tới cổng']);
  }
  // The word of the party has its time first, then comes the mark. The loot around it is not worth a note of its own.
  vi.advanceTimersByTime(3600);
  expect(seen).toEqual(['Tới cổng', mark]);
  notes.dispose();
});
it('can say a note once more, for a page whose language changes while it is read', () => {
  let word = 'Saved';
  const seen: (string | undefined)[] = [];
  const notes = new Notes((n) => seen.push(n?.text, n?.again?.()));
  notes.add('+1 ash', LOOT);
  notes.add(word, SAVED, undefined, () => word);
  word = 'Đã lưu';
  notes.add('Too far', REFUSED);
  expect(seen).toEqual(['+1 ash', undefined, 'Saved', 'Saved', 'Too far', undefined]);
  notes.clear();
  notes.add('Saved', SAVED, undefined, () => word);
  expect(seen.slice(-2)).toEqual(['Saved', 'Đã lưu']);
  notes.dispose();
});
it('shows what waited at once after the warning, and keeps it when a note runs out during the next one', () => {
  const seen: (string | undefined)[] = [];
  const notes = new Notes((n) => seen.push(n?.text));
  notes.hold(true);
  notes.add('Mốc', SAVED);
  vi.advanceTimersByTime(9000);
  expect(seen).toEqual([]);
  notes.hold(false);
  expect(seen).toEqual(['Mốc']);
  notes.add('Chưa đủ', REFUSED);
  notes.add('Mốc hai', SAVED);
  notes.hold(true);
  vi.advanceTimersByTime(6100);
  expect(seen).toEqual(['Mốc', 'Chưa đủ', undefined]);
  notes.hold(false);
  expect(seen.at(-1)).toBe('Mốc hai');
  // Without a boss nothing changes for anybody.
  const foe = { hp: 5, warn: 10 } as Pose;
  expect(looming([undefined, foe], 9)).toBe(true);
  expect(looming([foe], 10)).toBe(false);
  expect(looming([{ ...foe, hp: 0 }], 9)).toBe(false);
  expect(looming([], 9)).toBe(false);
  notes.dispose();
});

it('brings back what is said only once, and takes it as read after its whole time', () => {
  const seen: (string | undefined)[] = [];
  const read = vi.fn();
  const notes = new Notes((n) => seen.push(n?.text));
  notes.add('Phím đã đổi', SAVED, read);
  vi.advanceTimersByTime(2000);
  notes.add('Đã lưu', SAVED);
  vi.advanceTimersByTime(3500);
  expect(seen).toEqual(['Phím đã đổi', 'Đã lưu', 'Phím đã đổi']);
  vi.advanceTimersByTime(5900);
  expect(read).not.toHaveBeenCalled();
  vi.advanceTimersByTime(200);
  expect(read).toHaveBeenCalledTimes(1);
  expect(seen.at(-1)).toBeUndefined();
  // A page that he opens takes it away before he has read it.
  notes.add('Nút tay cầm đã đổi', SAVED, read);
  notes.clear();
  vi.advanceTimersByTime(9000);
  expect(read).toHaveBeenCalledTimes(1);
  notes.dispose();
});

const nothing = () => {};
const hall: HallView = {
  ...{ at: 1.8e12, directory: [], guildPage: { page: 0, pages: 1, total: 0 }, look: firstLook, near: [], staff: false },
};
const scene = (page: Page, o: Hero, area: 'shore' | 'lake', view?: HallView): AdventureProps & { page: Page } => ({
  ...{ page, hero: o, hall: view, send: nothing, track: nothing, open: nothing },
  self: { ...places.dock, id: 'a', name: 'An', kind: 'ronin', hp: 90, max: 90 } as unknown as Pose,
  frame: {
    ...{ tick: 600, area, camps: [0, 1], combat: false, dead: 0, actors: [], winter: false, iceOpen: true, online: 1 },
    gate: { phase: 'rest', left: 60 },
  } as unknown as Frame,
});
type Drawn = React.ReactElement<object, string | ((p: object) => React.ReactElement)>;
const draw = ({ type, props }: Drawn) => (type as (p: object) => React.ReactElement)(props);
/** One page kept open while its data changes: it draws again with the state it already has. */
function Kept({ first, then }: { first: Drawn; then: Drawn }) {
  const [step, next] = useState(0);
  if (!step) next(1);
  return draw(step ? then : first);
}
/** The hooks of a component in their order. React stops the page when a later drawing calls others. The server
 * renderer does not check that, so they are read from where React looks them up. */
const inside = (React as unknown as Record<string, { H: object }>)[
  '__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE'
];
function hooks(page: Drawn) {
  const called: string[] = [];
  html(
    h(() => {
      const real = inside.H as Record<string, (...a: unknown[]) => unknown>;
      inside.H = new Proxy(real, { get: (t, name: string) => (called.push(name), t[name]) });
      try {
        return draw(page);
      } finally {
        inside.H = real;
      }
    }),
  );
  return called;
}
it.each([0, 20315, 120000])('draws every page for a swordsman of %i tu vi whose feature goes off or comes back while the page is open', (xp) => {
  const pages = [...Object.keys(chapters), 'relics'] as Page[];
  const failed: string[] = [];
  let kept = 0;
  for (const away of [...features, 'all'] as const) {
    const on = hero(xp),
      off = structuredClone(on);
    unlock(off, away === 'all' ? [] : features.filter((f) => f !== away), 0);
    for (const page of pages)
      for (const [area, view] of [['shore', hall], ['lake', undefined]] as const) {
        const name = [xp, away, page, area].join(' ');
        const [a, b] = [on, off].map((o) => WorldAdventure(scene(page, o, area, view)) as Drawn);
        try {
          expect(html(b).replace(/<[^>]+>/g, '').length, name).toBeGreaterThan(10);
          // Another component starts afresh. The same one goes on with the state it has, in either direction.
          if (typeof a.type !== 'function' || a.type !== b.type) continue;
          expect(hooks(b), name).toEqual(hooks(a));
          html(h(Kept, { first: a, then: b }));
          html(h(Kept, { first: b, then: a }));
          kept++;
        } catch (e) {
          failed.push(name + ': ' + (e as Error).message);
        }
      }
  }
  expect(failed).toEqual([]);
  expect(kept).toBeGreaterThan(500);
}, 60_000);
it('notices a page that forgets a hook when its feature is away', () => {
  const Broken = ({ on }: { on: boolean }) => {
    useState(0);
    if (!on) return h('p', null, 'away');
    useState(1);
    return h('p', null, 'here');
  };
  const page = (on: boolean) => h(Broken, { on }) as unknown as Drawn;
  expect(hooks(page(true))).toEqual(['useState', 'useState']);
  expect(hooks(page(false))).toEqual(['useState']);
});
