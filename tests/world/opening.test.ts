/** The rest of the open world opens one group after the other. What is written down for whoever turns the switch, what the
 * checks run with and what somebody finds who has only these switches are one and the same. */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
// @ts-expect-error The scripts that check the running game are plain JavaScript.
import * as sets from '../../scripts/verify/world-sets.mjs';
import { agenda, type Step } from '../../src/world/agenda';
import { freshHero, type Hero } from '../../src/world/build';
import { features, requested, unlock, type Feature } from '../../src/world/journey';
import type { Frame } from '../../src/world/protocol';
import { deedsOf, lordsOf } from '../../src/world/relics';
import { leaf, nextRecipe, quest } from '../../src/world/route';
import { doorsOf } from '../../src/world/runs';
import { thing } from '../../src/world/say';
import { places } from '../../src/world/shore';
import { barred, journal, storyGoal, storyPin } from '../../src/world/story';
import { add } from '../../src/world/workshop';
import { Forge } from '../../src/ui/WorldPanels';
import { Counted } from '../../src/ui/WorldVersus';
import { WorldWorkshop } from '../../src/ui/WorldWorkshop';
import { readOut, shown } from './spoken';

const { closed, groups, setOf } = sets as { closed: string[]; groups: string[]; setOf(group: string): string };
/** Names that the server reads by itself and that no fighter carries. */
const served = ['account', 'tower'];
/** What has to be open for the page that a step leads to. */
const needs: Record<NonNullable<Step['page']>, Feature | undefined> = {
  forge: undefined,
  realm: 'realm',
  merits: 'realm',
  story: 'story',
  memories: 'story',
  workshop: 'gear',
  professions: 'jobs',
  arts: 'arts',
  stable: 'pets',
  runs: 'runs',
  teaching: 'teaching',
  market: 'market',
};
const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
/** Fighters along the whole road, each as far in the story as a set lets him come. */
function* road(on: Feature[]) {
  for (const xp of [0, 40, 180, 1200, 3000, 12500, 34000, 50000, 109000, 219000])
    for (let told = 0; told <= (xp < 180 ? 0 : 6); told++) {
      const h = freshHero('An');
      Object.assign(h, { xp, ash: xp / 5, rootKnown: xp > 40, linked: true });
      if (xp > 180) h.quests = [...quests];
      if (xp > 1200) h.owned = ['link', 'sun', 'coal', 'anchor', 'form', 'ink'];
      unlock(h, on, 0);
      h.journey!.book.passed = [12000, 33000, 108000].filter((n) => n < xp).length;
      // The last two chapters are behind the dungeons.
      const far = on.includes('runs') ? told : Math.min(told, 4);
      if (on.includes('story')) h.journey!.story.choices = Array(far).fill(0);
      if (far > 4) h.quests.push('kiln');
      if (far > 5) h.quests.push('palace');
      yield h;
    }
}
const atForge = { self: { ...places.forge }, frame: { area: 'shore', combat: false, dead: 0 } };
const everywhere = ['shore', 'lake'].map((area) => ({ area, camps: [0], gate: { phase: 'rest' }, combat: false }) as unknown as Frame);

describe.each(groups)('with %s open', (group) => {
  const line = setOf(group),
    on = requested(line);
  it('names only switches there are, and none of those that stay closed', () => {
    const names = line.split(',');
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect([...features, ...served]).toContain(name);
    for (const name of closed) expect(names).not.toContain(name);
    // Nothing comes along that the line does not say.
    expect([...on].sort()).toEqual(names.filter((name) => !served.includes(name)).sort());
  });
  it('is the line that is written down for whoever opens it', () => {
    const book = readFileSync('docs/mmorpg/operations.md', 'utf8').replaceAll('\r\n', '\n'),
      block = /\n## Mở nhóm\n([^]*?)\n## /.exec(book)![1];
    expect(block).toContain('\n' + line + '\n');
  });
  it('leads nobody to a page that is closed, and speaks of nothing that is', () => {
    for (const h of road(on))
      for (const now of [1, 86400001]) {
        for (const step of agenda(h, now)) {
          const need = needs[step.page ?? 'forge'];
          expect(!need || on.includes(need), step.kind + ' leads to ' + step.page).toBe(true);
        }
        const told: string[] = readOut(agenda(h, now)).flatMap((s) => [s.title, s.detail]);
        for (const f of everywhere) told.push(shown(quest(h, f, { x: 0, z: 0 }, now)[1]));
        const words = told.join('\n');
        expect(words).not.toMatch(/\bbang\b|chợ|tranh đèn/i);
        if (!on.includes('runs')) expect(words).not.toMatch(/Lò chìm|Điện Vọng Chuông|phụ bản/i);
        if (!on.includes('pets')) expect(words).not.toMatch(/Ngựa|Hươu|Cáo|Chim đèn/);
      }
  });
});

const teller = (on: string, choices: number, more: string[] = []): Hero => {
  const h = freshHero('An');
  h.xp = 5000;
  h.quests = [...quests, ...more];
  unlock(h, requested(on), 0);
  h.journey!.story.choices = Array(choices).fill(0);
  return h;
};
it('lets a chapter behind a dungeon rest until dungeons open, and goes on with it then', () => {
  for (const [n, door, more] of [
    [4, 'kiln', []],
    [5, 'palace', ['kiln']],
  ] as const) {
    const h = teller(setOf('people'), n, [...more]);
    expect(barred(h)).toBe(door);
    expect([storyGoal(h), storyPin(h)]).toEqual([undefined, undefined]);
    expect(agenda(h, 1).filter((s) => s.kind === 'story')).toEqual([]);
    unlock(h, requested(setOf('runs')), 0);
    expect(barred(h)).toBeUndefined();
    expect(storyGoal(h)).toBeDefined();
    expect(agenda(h, 1).find((s) => s.kind === 'story')).toMatchObject({ page: 'runs', pin: 'dock' });
  }
  // Whoever has been through goes on with the story, open or not.
  const h = teller(setOf('people'), 4, ['kiln']);
  expect(storyGoal(h)).toBe(journal[4].stop);
});
it('asks for no dungeon and shows no lord while there is no door to them', () => {
  const h = teller(setOf('people'), 3);
  expect([doorsOf(h), lordsOf(h), deedsOf(h)]).toEqual([[], [], ['forest', 'gate']]);
  // What was won before stays in sight.
  h.quests.push('kiln');
  h.journey!.relics!.won = [0, 1];
  expect([lordsOf(h), deedsOf(h)]).toEqual([[0, 1], ['forest', 'gate', 'kiln']]);
  unlock(h, requested(setOf('runs')), 0);
  expect([doorsOf(h), lordsOf(h).length, deedsOf(h).length]).toEqual([['kiln', 'palace'], 5, 4]);
});
it('opens the book at what the line above it tells of', () => {
  const h = freshHero('An');
  unlock(h, requested(setOf('ground')), 0);
  expect(leaf(h)).toBe('skills');
  h.rootKnown = true;
  /** The pages of the book on which that recipe stands. */
  const holds = (name: string) =>
    ['skills', 'gear', 'blades', 'store', 'ink'].filter((tab) =>
      renderToStaticMarkup(createElement(Forge, { hero: h, ...atForge, send() {}, open() {}, tab, setTab() {} } as never)).includes(`<b>${name}</b>`),
    );
  for (const [recipe, page] of [
    ['link', 'skills'],
    ['sun', 'gear'],
    ['coal', 'gear'],
    ['anchor', 'skills'],
    ['form', 'skills'],
    ['ink', 'ink'],
  ] as const) {
    expect([nextRecipe(h), leaf(h)]).toEqual([recipe, page]);
    expect(holds(shown(thing(recipe), h))).toEqual([page]);
    h.owned.push(recipe);
  }
  expect(leaf(h)).toBe('gear');
});
it('offers no saddle before there is anything to ride, and says that one waits to whoever has made it', () => {
  const page = (group: string, own = false) => {
    const h = freshHero('An');
    Object.assign(h, { xp: 9000, owned: ['link', 'sun', 'coal'] });
    unlock(h, requested(setOf(group)), 0);
    if (own) add(h.journey!.bench!, 'seat', 1, true);
    return (['materials', 'trade0'] as const).map((tab) =>
      renderToStaticMarkup(createElement(WorldWorkshop, { hero: h, ...atForge, track() {}, send() {}, jobsFirst: tab === 'trade0', tab } as never)),
    );
  };
  const waits = 'Chỉ hiện khi cưỡi thú. Thú chưa mở.';
  for (const group of groups.slice(0, groups.indexOf('pets'))) {
    const [ornaments, trade] = page(group);
    expect(ornaments).toContain('Chuông gió');
    expect(ornaments).not.toContain('Yên thêu');
    // Whoever learns the trade sees it there, with what is missing for it.
    expect(trade).toMatch(/Yên thêu.*Chỉ hiện khi cưỡi thú\. Thú chưa mở\./);
    expect(page(group, true)[0]).toContain(waits);
  }
  for (const html of page('pets')) {
    expect(html).toContain('Yên thêu');
    expect(html).not.toContain(waits);
  }
});
it('says that animals count for nothing in a match only once there are any', () => {
  const words = (group: string, even: boolean) => {
    const hero = freshHero('An');
    unlock(hero, requested(setOf(group)), 0);
    return renderToStaticMarkup(createElement(Counted, { hero, even }));
  };
  for (const group of groups) {
    const ridden = groups.indexOf(group) >= groups.indexOf('pets');
    expect(words(group, false)).toMatch(/lấy từ nhân vật của bạn\. Phước/);
    expect(/thú/i.test(words(group, false))).toBe(ridden);
    // With the plain numbers of the class nobody asks about them.
    expect(words(group, true)).not.toMatch(/thú/i);
    for (const even of [true, false]) expect(words(group, even)).toContain('Áo và ngọc');
  }
});
