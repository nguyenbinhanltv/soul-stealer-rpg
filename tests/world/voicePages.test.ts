import { createElement as h } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { chapters, WorldAdventure, type AdventureProps, type Page } from '../../src/ui/WorldAdventure';
import { WorldCompare } from '../../src/ui/WorldCompare';
import { WorldRuns } from '../../src/ui/WorldRuns';
import { Joining } from '../../src/ui/WorldTeaching';
import { Forge, localActions } from '../../src/ui/WorldPanels';
import { agenda } from '../../src/world/agenda';
import { families, freshHero, recipes, type Hero, type Recipe } from '../../src/world/build';
import { callings, type Calling } from '../../src/world/callings';
import { features, unlock } from '../../src/world/journey';
import { doors } from '../../src/world/progression';
import type { Frame, Pose } from '../../src/world/protocol';
import { progressHint, quest } from '../../src/world/route';
import { origin, places } from '../../src/world/shore';
import { DEFAULTS, flags } from '../../src/flags';
import { speak } from '../../src/i18n';
import { wordsNow } from '../../src/ui/words';
import { foreign } from '../names';
import { stage } from './stage';

afterEach(() => {
  Object.assign(flags, DEFAULTS);
  vi.unstubAllGlobals();
});
const nothing = () => {};
const sword = /kiếm|chém|phóng|nhát|lưỡi|nguyệt đao|kinh lôi|phá sơn|(?<!\p{L})họ(?!\p{L})/iu;
/** What is said of a sword and meant so: the class itself, a thing of the story, and another word that is spelt the same. */
const meant = [/Kiếm Sĩ/, /^Nhặt vỏ kiếm gỗ$/, /XP đã kiếm/];

/** Somebody who has come this far on the way. `way` picks what lies beside it. */
function fighter(calling: Calling, xp: number, way: 0 | 1): Hero {
  const hero = freshHero('An', calling);
  unlock(hero, [...features], 0);
  const j = hero.journey!,
    told = Math.min(6, Math.floor(xp / 5000)),
    passed = Math.min(doors.length, Math.floor(xp / 12000));
  Object.assign(hero, { xp, ash: way * 2000, rootKnown: way > 0 });
  hero.owned = (Object.keys(recipes) as Recipe[]).slice(0, Math.floor(xp / 2500));
  hero.quests = xp < 5000 ? [] : ['shrine', 'bridge', 'bamboo', 'gate', 'test-slash', way ? 'test-pierce' : 'test-crush'];
  for (const f of families) hero.mastery[f] = Math.floor(xp / 60);
  Object.assign(hero.presets[0], way ? { weapon: 'sun', root: 'pursuit', sweep: true } : { weapon: 'mist', third: true });
  j.book.passed = passed;
  for (const d of doors.slice(0, passed))
    Object.assign(j.book.trials[d.id], { at: 1, steps: d.hints.map(() => 'lesson') });
  j.story.choices = Array.from({ length: told }, () => way);
  if (told > 3) j.story.oath = 'later';
  j.story.pinned = way ? 'work3' : 'story';
  if (way) {
    j.merits!.focus = 'pierce';
    j.arts!.kits[0] = { art: 'breath', alternate: false, bond: 'slash' };
  }
  return hero;
}

/** Every text of every page, for somebody of these classes at six points of the way. */
async function everyPage(classes: readonly Calling[], hear: (text: string) => void) {
  for (const calling of classes)
    for (const [xp, way] of [[60, 0], [700, 1], [6500, 0], [13000, 1], [60000, 0], [130000, 1]] as const) {
      const hero = fighter(calling, xp, way),
        other = structuredClone(hero),
        v = wordsNow(hero);
      Object.assign(other.presets[0], { weapon: 'reed', root: 'focus', pair: ['pierce', 'crush'], sweep: !way, spread: true });
      const self = { id: 'a', kind: 'ronin', calling, area: 'shore', ...places.dummy } as unknown as Pose;
      const frame = {
        ...{ tick: 600, area: 'shore', areaPreview: true, camps: [0, 1], skills: [], blades: [] },
        gate: { phase: way ? 'fight' : 'ready', left: 0 },
      } as unknown as Frame;
      const props: AdventureProps = { hero, self, frame, send: nothing, track: nothing, open: nothing };
      hear(v(progressHint(hero)));
      hear(v(quest(hero, frame, self, 0)[1]));
      for (const [, name] of localActions(props)) hear(v(name));
      for (const step of agenda(hero, 0)) [step.title, step.detail].forEach((said) => hear(v(said)));
      const drawn = [
        ...(Object.keys(chapters) as Page[]).map((page) => () => h(WorldAdventure, { page, ...props })),
        ...['skills', 'gear', 'blades', 'ink'].map((tab) => () => h(Forge, { ...props, open: nothing, tab, setTab: nothing })),
        () => h(WorldCompare, { before: hero, after: other }),
        () => h(WorldCompare, { before: other, after: hero }),
      ];
      for (const draw of drawn) {
        vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing }));
        const page = await stage(draw);
        for (const node of page.nodes())
          if (node.nodeType === 3) hear(node.nodeValue);
          else for (const name of ['aria-label', 'title', 'placeholder']) hear(node.attributes[name] ?? '');
        await page.leave();
      }
    }
}

it('shows somebody who is no swordsman every page without a sword', async () => {
  const left = new Set<string>();
  let read = 0;
  await everyPage(['fist', 'seal'], (text) => {
    read++;
    if (sword.test(text) && !meant.some((m) => m.test(text))) left.add(text);
  });
  expect([...left]).toEqual([]);
  expect(read).toBeGreaterThan(5000);
}, 30000);

it('shows an English reader every page in English', async () => {
  vi.stubGlobal('document', { documentElement: { lang: 'vi' } });
  Object.assign(flags, { languages: true });
  await speak('en');
  const left = new Set<string>();
  let read = 0;
  await everyPage(callings, (text) => {
    read++;
    // A sentence of the dictionary brings its own stop, and no page adds another one.
    if (foreign(text).length > 0 || /[^.]\.\.(?!\.)/.test(text)) left.add(text);
  });
  expect([...left]).toEqual([]);
  expect(read).toBeGreaterThan(7500);
}, 45000);

it('ends the reason why the forms cannot be joined yet with one stop, in either language', async () => {
  const hero = fighter('sword', 130000, 1);
  hero.journey!.book.passed = doors.length;
  hero.journey!.arts!.ways = [];
  const why = async () => {
    const page = await stage(() => h(Joining, { hero, here: true, send: nothing }));
    const text = page.text(page.find('world-unmet'));
    await page.leave();
    return text;
  };
  vi.stubGlobal('document', { documentElement: {} });
  Object.assign(flags, { languages: true });
  await speak('vi');
  expect(await why()).toBe('Đi lại đường trúc trong ba hoàn cảnh trước.');
  await speak('en');
  expect(await why()).toBe('Walk the bamboo road in all three ways first.');
});
it('looks for a party with signals when the page is read in English, and with Vietnamese otherwise', async () => {
  const hero = fighter('sword', 13000, 1),
    self = { id: 'a', ...origin } as unknown as Pose,
    frame = { area: 'shore' } as unknown as Frame,
    asked: string[] = [];
  hero.quests.push('lake', 'warden');
  const seek = async (label: string) => {
    const page = await stage(() => h(WorldRuns, { hero, self, frame, send: (s: string) => asked.push(s), track: nothing, open: nothing }));
    await page.press(label);
    await page.leave();
  };
  vi.stubGlobal('document', { documentElement: {} });
  Object.assign(flags, { languages: true });
  await speak('vi');
  await seek('Tìm người cùng ải');
  await speak('en');
  await seek('Look for others on this stage');
  expect(asked.map((s) => s.split(':').at(-1))).toEqual(['vi', 'sign']);
});
