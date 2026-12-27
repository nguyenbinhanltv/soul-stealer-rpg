import { expect, it } from 'vitest';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { agenda, sitting } from '../../src/world/agenda';
import { quest } from '../../src/world/route';
import { marks, places } from '../../src/world/shore';
import type { Frame } from '../../src/world/protocol';

function hero(xp: number, passed: number, change: (h: Hero) => void = () => {}) {
  const h = freshHero('An');
  h.xp = xp;
  h.rootKnown = xp >= 40;
  change(h);
  unlock(h, [...features], 0);
  h.journey!.book.passed = passed;
  return h;
}
const all = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
const veteran = (h: Hero) => {
  h.quests = [...all];
  h.owned = ['link', 'sun', 'coal', 'anchor', 'form', 'ink'];
  h.presets[0].weapon = 'sun';
  h.presets[0].charm = 'coal';
};
it('always has a reason to go on, from the first minute to a year after Quy Chân', () => {
  for (let xp = 0; xp <= 219000; xp += xp < 3000 ? 7 : 911)
    for (let passed = 0; passed <= [12000, 33000, 108000].filter((n) => n <= xp).length; passed++) {
      const h = hero(xp, passed, xp > 12000 ? veteran : undefined);
      for (const minutes of [10, 20, 40, 60]) {
        const steps = sitting(h, minutes, 1);
        expect(steps.length, xp + '/' + passed + '/' + minutes).toBeGreaterThan(0);
        expect(steps.reduce((n, s) => n + s.minutes, 0)).toBeLessThanOrEqual(minutes);
        expect(new Set(steps.map((s) => s.kind)).size).toBe(steps.length);
        for (const s of steps) if (s.pin) expect(marks(s.area ?? 'shore')[s.pin], s.pin).toBeDefined();
      }
    }
});
it('puts a finished door first and names the missing lesson otherwise', () => {
  const h = hero(12315, 0, veteran);
  expect(agenda(h, 1)[0]).toMatchObject({ title: 'Qua ải Mượn lực', pin: 'dummy' });
  h.journey!.book.trials.bamboo.steps = ['lesson'];
  expect(sitting(h, 10, 1)[0]).toMatchObject({ title: 'Phá cảnh', pin: 'shrine' });
});
it('gives a longer sitting at least as many layers as a short one', () => {
  const h = hero(20315, 1, veteran);
  const kinds = (m: number) => sitting(h, m, 1).length;
  expect(kinds(20)).toBeGreaterThanOrEqual(kinds(10));
  expect(kinds(60)).toBeGreaterThanOrEqual(kinds(20));
  expect(sitting(h, 40, 1).map((s) => s.kind)).toContain('story');
});
it('replaces the endless seal hunt on the HUD with a goal of the swordsman', () => {
  const f = { area: 'shore', camps: [0], gate: { phase: 'rest' }, combat: false } as unknown as Frame;
  const h = hero(20315, 1, veteran);
  const [id, text] = quest(h, f, places.dock);
  expect(marks('shore')[id]).toBeDefined();
  expect(text).not.toMatch(/vân kiếm/);
  // Without the expansion the released hint stays as it was.
  unlock(h, [], 0);
  h.mastery = { slash: 0, pierce: 0, crush: 0 };
  expect(quest(h, f, places.dock)).toEqual(['boss', 'Săn vân kiếm bên bờ tây']);
});
it('lets ten minutes a day reach the last chapter and never starves a layer', () => {
  const h = hero(58000, 2, veteran);
  h.quests.push('kiln');
  h.journey!.story.choices = [0, 0, 0, 0, 0];
  h.journey!.merits!.goals.push({ path: 'dock', from: 0 });
  const seen = new Set<string>();
  for (let day = 0; day < 20; day++)
    for (const s of sitting(h, 10, day * 86400000 + 1)) {
      seen.add(s.kind);
      if (s.kind === 'story') expect(s).toMatchObject({ page: 'runs', minutes: 5, pin: 'dock' });
    }
  for (const kind of ['story', 'goal', 'forge', 'art', 'job']) expect([...seen], kind).toContain(kind);
  // The same evening keeps the same plan.
  expect(sitting(h, 20, 86400000 * 5 + 1)).toEqual(sitting(h, 20, 86400000 * 6 - 1));
});
it('turns to the second pair and the dock once the first pair is finished', () => {
  const h = hero(120000, 3, veteran);
  h.ash = 9000;
  for (const it of h.journey!.bench!.items) it.level = 9;
  const titles = agenda(h, 1).map((s) => s.title);
  expect(titles).toContain('Rèn Vũ kiếm');
  expect(titles).toContain('Thả đèn trên nước');
});
it('offers the marks of Quy Chân and the goals before them', () => {
  const h = hero(111500, 3, veteran);
  const titles = agenda(h, 1).map((s) => s.title);
  expect(titles).toContain('Ghi trang ở dấu 1');
  expect(titles).toContain('Chọn mục tiêu 1/6');
  expect(titles.at(-1)).toBe('Dấu 2');
});
