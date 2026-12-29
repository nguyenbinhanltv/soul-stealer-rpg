import { expect, it } from 'vitest';
import { freshHero, grant, resolveHero, type Hero, type Reward } from '../../src/world/build';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import {
  dares,
  goalMarks,
  goalState,
  marksOf,
  meritLoot,
  merits,
  openPage,
  pageLimit,
  strokes,
  trial,
  trialState,
  verses,
} from '../../src/world/merits';
import { work } from '../../src/world/workshop';
import { places } from '../../src/world/shore';
import { quest } from '../../src/world/route';
import type { Frame } from '../../src/world/protocol';
import { isolated } from './isolated';
import { shown, spoken } from './spoken';

const forge = { ...places.forge, area: 'shore' as const };
const away = { ...places.shrine, area: 'shore' as const };
function hero(xp: number, passed = 3) {
  const h = freshHero('An');
  h.xp = xp;
  h.rootKnown = true;
  h.ash = 9000;
  h.owned = ['link', 'sun', 'mist', 'coal', 'pearl', 'anchor', 'form', 'ink'];
  unlock(h, [...features], 0);
  h.journey!.book.passed = passed;
  return h;
}
const run = (h: Hero, arg: string, at = forge, now = 1) => journeyCommand(h, at, 'merit:' + arg, now);
const loot = (h: Hero, r: Partial<Reward>) => meritLoot(h, { source: 'x', kind: 'mob', ...r });

it('opens every optional mark by tu vi alone, one step below and at the threshold', () => {
  for (const [xp, arg] of [
    [12600, 'focus:slash'],
    [15000, 'spare:save'],
    [25500, 'dare:2'],
    [58000, 'goal:hunt'],
  ] as const) {
    expect(() => run(hero(xp - 1, 0), arg)).toThrow(/Cần/);
    expect(run(hero(xp, 0), arg)).toBeTruthy();
  }
  const h = hero(48000, 0);
  expect(() => run(h, 'style:crest:slash')).toThrow();
  h.quests.push('test-slash');
  run(h, 'style:crest:slash');
  expect(h.style).toBe('crest-slash');
});

it('leads the HUD to the pinned family until its last lesson is done', () => {
  const h = hero(12600, 1);
  h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden');
  h.mastery.pierce = 47;
  run(h, 'focus:pierce', away);
  const f = { area: 'shore', camps: [1], gate: { phase: 'rest' }, combat: false } as unknown as Frame;
  const [pin, task] = quest(h, f, places.dock);
  expect([pin, shown(task)]).toEqual(['camp1', 'Kinh Lôi · còn 1 thông thạo tới 48']);
  h.mastery.pierce = 48;
  expect(quest(h, f, places.dock)[0]).toBe('dummy');
  h.quests.push('test-pierce', 'master-pierce');
  h.mastery.pierce = 960;
  expect(shown(quest(h, f, places.dock)[1])).not.toMatch(/Kinh Lôi/);
});

it('swaps a spare set at the forge without adding a slot, a piece or any strength', () => {
  const h = hero(15000, 1);
  h.presets[0].weapon = 'sun';
  h.journey!.bench!.items.find((i) => i.id === 'sun')!.level = 9;
  unlock(h, [...features], 0);
  const strong = resolveHero(h);
  expect(() => run(h, 'spare:save', away)).toThrow(/lò rèn/);
  expect(() => run(h, 'spare:swap')).toThrow(/Chưa lưu/);
  run(h, 'spare:save');
  h.presets[0].weapon = 'mist';
  h.presets[0].pair = ['pierce', 'slash'];
  unlock(h, [...features], 0);
  const other = resolveHero(h);
  run(h, 'spare:swap');
  unlock(h, [...features], 0);
  expect(resolveHero(h)).toEqual(strong);
  run(h, 'spare:swap');
  unlock(h, [...features], 0);
  expect(resolveHero(h)).toEqual(other);
  expect(h.presets).toHaveLength(3);
});

it('falls back to the original piece when a saved copy has been melted', () => {
  const h = hero(15000, 1);
  h.presets[0].weapon = 'sun';
  unlock(h, [...features], 0);
  const b = h.journey!.bench!;
  b.supply.blank = { free: 0, bound: 3 };
  const shop = (op: string, id: string) =>
    work(h, forge, op + ':' + id + ':' + b.items.find((i) => i.id === id)!.revision, 0);
  shop('copy', 'sun');
  shop('equip', 'r1');
  run(h, 'spare:save');
  shop('equip', 'sun');
  shop('melt', 'r1');
  run(h, 'spare:swap');
  unlock(h, [...features], 0);
  expect(b.refs[0].weapon?.id).toBe('sun');
});

it('counts a goal from the moment it was chosen and pays it once', () => {
  const h = hero(108000);
  h.mastery.slash = 5000;
  run(h, 'goal:hunt', away);
  expect(goalState(h)).toMatchObject({ done: 0, need: 900 });
  h.mastery.crush += 899;
  expect(() => run(h, 'claim', away)).toThrow();
  h.mastery.crush++;
  // A finished goal cannot be exchanged for another one, only claimed.
  expect(() => run(h, 'goal:craft', away)).toThrow();
  expect(spoken(run(h, 'claim', away))).toContain(verses[3]);
  expect(() => run(h, 'claim', away)).toThrow();
  run(h, 'goal:craft', away);
  h.journey!.bench!.skill[1] += 30;
  run(h, 'goal:dock', away);
  run(h, 'goal:craft', away);
  expect(goalState(h)).toMatchObject({ done: 0 });
  for (let i = 1; i < 6; i++) {
    h.journey!.bench!.skill[0] += 40;
    run(h, 'claim', away);
    if (i < 5) run(h, 'goal:craft', away);
  }
  expect(() => run(h, 'goal:hunt', away)).toThrow(/trọn sáu/);
  run(h, 'style:stroke:2', away);
  expect(h.style).toBe('stroke-2');
  expect(() => run(h, 'style:stroke:3', away)).toThrow();
});
it('writes one page for each stretch before Quy Chân, each with a set unlike the last two', () => {
  const kill = (h: Hero, n: number, r: Partial<Reward> = {}) => {
    for (let i = 0; i < n; i++) loot(h, r);
  };
  expect(trialState(hero(trial.from - 1, 0))).toBeUndefined();
  expect(() => run(hero(trial.from - 1, 0), 'trial:0', away)).toThrow(/Cần/);
  const h = hero(trial.from, 1);
  h.presets[0].pair = ['slash', 'pierce'];
  kill(h, trial.kills, { automatic: { run: 'r', seconds: 1 } });
  kill(h, 1, { kind: 'lesson' });
  expect(trialState(h)).toMatchObject({ step: 1, fresh: true, done: 0 });
  kill(h, trial.kills - 1);
  expect(() => run(h, 'trial:0', away)).toThrow(/Săn thêm 1/);
  // Another set starts its own count.
  h.presets[0].pair = ['crush', 'slash'];
  expect(trialState(h)!.done).toBe(0);
  kill(h, trial.kills - 1);
  expect(spoken(loot(h, {}))).toMatch(/Ghi trang chặng 1/);
  expect(spoken(loot(h, {}))).toBe('');
  expect(() => run(h, 'trial:9', away)).toThrow(/lời đề/);
  run(h, 'trial:0', away);
  expect(() => run(h, 'trial:0', away)).toThrow(/đã có trang/);
  expect(trialState(h)).toBeUndefined();
  // The order of the pair does not make a new set.
  h.xp += trial.every;
  h.presets[0].pair = ['slash', 'crush'];
  expect(trialState(h)).toMatchObject({ step: 2, fresh: false, done: 0 });
  kill(h, trial.kills);
  expect(() => run(h, 'trial:0', away)).toThrow(/hai trang trước/);
  // A long absence leaves one page to write, not a pile.
  h.xp += trial.every * 10;
  h.presets[0].pair = ['pierce', 'crush'];
  kill(h, trial.kills);
  run(h, 'trial:0', away);
  expect(merits(h)!.trials!.map((p) => p.mark)).toEqual([12, 1]);
  h.presets[0].pair = ['slash', 'pierce'];
  run(h, 'wear:road:1');
  expect(h.presets[0].pair).toEqual(['crush', 'slash']);
  expect(() => run(h, 'wear:1')).toThrow();
  // Nothing after Quy Chân: from there on the marks have their own pages.
  h.xp = 500000;
  h.presets[0].pair = ['slash', 'pierce'];
  kill(h, trial.kills);
  run(h, 'trial:0', away);
  expect(trialState(h)).toBeUndefined();
  const bare = structuredClone(h);
  delete merits(bare)!.trials;
  expect(resolveHero(h)).toEqual(resolveHero(bare));
});
it('waits for the threshold of each goal in turn', () => {
  for (const [i, xp] of goalMarks.entries()) {
    const h = hero(xp - 1, 2);
    for (let k = 0; k < i; k++) merits(h)!.goals.push({ path: 'hunt', from: 0, done: 1 });
    expect(() => run(h, 'goal:hunt', away)).toThrow(/Cần/);
    h.xp++;
    run(h, 'goal:hunt', away);
  }
});

it('resets a dare on the wrong blow, ignores automatic hunting and records each win', () => {
  const h = hero(25500, 1);
  h.quests.push('lake');
  expect(() => run(h, 'dare:0', away)).toThrow(/họ kiếm/);
  run(h, 'dare:0:slash', away);
  for (let i = 0; i < 59; i++) loot(h, { family: 'slash' });
  loot(h, { family: 'slash', automatic: { run: 'r', seconds: 1 } });
  expect(merits(h)!.dare!.count).toBe(59);
  loot(h, {});
  for (let i = 0; i < 20; i++) loot(h, { family: 'crush' });
  expect(merits(h)!.dare).toMatchObject({ count: 59, miss: 20 });
  loot(h, { family: 'crush' });
  expect(merits(h)!.dare).toMatchObject({ count: 0, miss: 0 });
  for (let i = 0; i < 59; i++) expect(spoken(loot(h, { family: 'slash' }))).toBe('');
  expect(spoken(loot(h, { family: 'slash' }))).toContain(dares[0][0]);
  expect(merits(h)!.dare).toBeUndefined();
  run(h, 'dare:2', away);
  loot(h, { kind: 'gate' });
  loot(h, { kind: 'gate' });
  loot(h, { kind: 'late' });
  loot(h, { kind: 'gate' });
  loot(h, { kind: 'gate' });
  loot(h, { kind: 'gate' });
  run(h, 'dare:1', away);
  loot(h, { kind: 'boss' });
  loot(h, { kind: 'boss', untouched: true });
  expect(merits(h)!.won).toEqual([1, 1, 1]);
});

it('writes one page for each mark after Quy Chân and never before the last door', () => {
  const early = hero(200000, 2);
  expect(marksOf(early)).toBe(0);
  expect(() => run(early, 'page:1:0', away)).toThrow(/Quy Chân/);
  const h = hero(108000 + 3000 * 30);
  expect(marksOf(h)).toBe(30);
  expect(() => run(h, 'page:31:0', away)).toThrow();
  expect(() => run(h, 'page:1:3', away)).toThrow(/lời đề/);
  for (let i = 1; i <= 30; i++) run(h, 'page:' + i + ':0', away, i);
  expect(() => run(h, 'page:30:0', away)).toThrow(/đã có/);
  const pages = merits(h)!.pages;
  expect(pages).toHaveLength(pageLimit);
  expect(pages[0].mark).toBe(30);
  expect(pages.at(-1)!.mark).toBe(7);
  // The book is full. A mark that already gave its place up may not push a kept page out again.
  expect(openPage(h)).toBeUndefined();
  expect(() => run(h, 'page:6:0', away, 99)).toThrow(/trang mới hơn/);
  expect(merits(h)!.pages.map((p) => [p.mark, p.at])).toEqual(Array.from({ length: 24 }, (_, i) => [30 - i, 30 - i]));
  h.presets[0].pair = ['pierce', 'crush'];
  run(h, 'wear:30');
  expect(h.presets[0].pair).toEqual(['slash', 'crush']);
  h.xp += 3000;
  expect(openPage(h)).toBe(31);
  run(h, 'page:31:0', away, 31);
  expect(merits(h)!.pages.map((p) => p.mark)).toEqual(Array.from({ length: 24 }, (_, i) => 31 - i));
  for (const i of [3, 4]) run(h, 'style:stroke:' + i, away);
  expect(() => run(h, 'style:stroke:5', away)).toThrow();
  expect(strokes[5][3]).toBe(36);
});

it('survives the feature being switched off and on with every record intact', () => {
  const h = hero(120000);
  run(h, 'goal:hunt', away);
  run(h, 'page:4:1', away);
  const saved = structuredClone(merits(h));
  unlock(h, [], 0);
  expect(merits(h)).toBeUndefined();
  expect(() => run(h, 'claim', away)).toThrow();
  grant(h, { source: 's', kind: 'mob', family: 'slash' });
  unlock(h, [...features], 0);
  expect(merits(h)).toEqual(saved);
  expect(goalState(h)!.done).toBe(1);
});

it.skipIf(!process.env.WORLD_TEST_DB)(
  'saves a dare with the reward that finishes it, once across retries and restarts',
  () =>
    isolated(async (current, reopen) => {
      const token = await current().create('An'),
        id = (await current().lookup(token)).id;
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.xp = 30000;
        return journeyCommand(h, away, 'merit:dare:2', 0);
      });
      const gate = (n: number) =>
        current().persist([{ grants: { [id]: { kind: 'gate' as const, source: 'g' + n } } }], n, []);
      await gate(1);
      await gate(1);
      await gate(2);
      await reopen();
      await gate(2);
      expect((await current().lookup(token)).hero.journey!.merits!.dare!.count).toBe(2);
      const [r] = await gate(3);
      expect(r.message).toContain('Ba lần giữ cổng');
      await gate(3);
      const { hero: h } = await current().lookup(token);
      expect(h.journey!.merits!.won).toEqual([0, 0, 1]);
      expect(h.xp).toBe(30180);
    }),
);
