/** Whom he plays the Tower as: the choice, his farthest run, the boards, and what the pages say of whatever is the swordsman's alone. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board, BoardRow } from '../server/protocol';
import { readRecord, readRecords, writeRecord } from '../src/engine/record';
import { ReplayIndex } from '../src/engine/replayIndex';
import { DEFAULTS, flags } from '../src/flags';
import { CALLING_ORDER } from '../src/game/config';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { CallingId } from '../src/game/types';
import { load, speak, speakers } from '../src/i18n';
import type { Language } from '../src/i18n/language';
import { importProfile, portable } from '../src/storage/portable';
import { CallingChoice } from '../src/ui/parts/CallingChoice';
import { DailyTrial } from '../src/ui/parts/DailyTrial';
import { Runs } from '../src/ui/parts/Journal';
import { Outdated } from '../src/ui/parts/Outdated';
import { Signature } from '../src/ui/parts/Signature';
import { SwordOnly } from '../src/ui/parts/SwordOnly';
import { Contents, Ladder } from '../src/ui/screens/Ladder';
import { Record as Book } from '../src/ui/screens/Record';
import { PAGES } from '../src/ui/screens/pages';
import { hud, INITIAL_HUD, type GameCommands, type HudState } from '../src/ui/store';
import { bodies } from '../src/world/bodies';
import { FistBot, IDLE } from './bot';
import { stage } from './world/stage';

class Drawer {
  private readonly kept = new Map<string, string>();
  getItem = (key: string) => this.kept.get(key) ?? null;
  setItem = (key: string, value: string) => void this.kept.set(key, value);
  removeItem = (key: string) => void this.kept.delete(key);
}
beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
beforeEach(() => {
  vi.stubGlobal('localStorage', new Drawer());
  hud.set(INITIAL_HUD);
  Object.assign(flags, { tower_classes: true, languages: true });
});
afterEach(async () => {
  vi.stubGlobal('document', { documentElement: {} });
  await speak('en');
  Object.assign(flags, DEFAULTS);
  vi.unstubAllGlobals();
});
const told = () => {
  const said: unknown[][] = [];
  return { said, game: new Proxy({}, { get: (_, name) => (...args: unknown[]) => void said.push([name, ...args]) }) as GameCommands };
};
const show = (patch: Partial<HudState>) => act(async () => hud.set(patch));

describe('the farthest run', () => {
  const run = (wave: number) => ({ wave, points: 100 * wave, time: 60 * wave });
  it('is kept for each calling, that of the swordsman where it always was', () => {
    writeRecord(run(12));
    writeRecord(run(9), 'fist');
    expect([localStorage.getItem('hon-kiem.record'), readRecord(), readRecords()]).toEqual([JSON.stringify(run(12)), run(12), { sword: run(12), fist: run(9) }]);
    writeRecord(run(15), 'seal');
    expect(readRecords()).toEqual({ sword: run(12), fist: run(9), seal: run(15) });
  });

  it('leaves alone what somebody else has written there, and reads no nonsense', () => {
    localStorage.setItem('hon-kiem.records', JSON.stringify({ archer: run(40), fist: { wave: 'x' }, seal: null }));
    expect(readRecords()).toEqual({});
    writeRecord(run(3), 'fist');
    expect(JSON.parse(localStorage.getItem('hon-kiem.records')!)).toEqual({ archer: run(40), fist: run(3), seal: null });
    localStorage.setItem('hon-kiem.records', '[');
    expect(readRecords()).toEqual({});
  });

  it('goes with a file of his saves', async () => {
    writeRecord(run(12));
    writeRecord(run(9), 'seal');
    const file = portable();
    vi.stubGlobal('localStorage', new Drawer());
    await importProfile(file, 'any');
    expect(readRecords()).toEqual({ sword: run(12), seal: run(9) });
  });
});

describe('the choice', () => {
  it('names all three with one press each, and says how the chosen one plays', async () => {
    for (const language of ['en', 'vi'] as Language[]) {
      vi.stubGlobal('document', { documentElement: {} });
      await speak(language);
      const t = speakers[language];
      const { game, said } = told();
      const page = await stage(() => h(CallingChoice, { game, className: 'x' }));
      expect(page.each('BUTTON').map((one) => page.text(one).trim())).toEqual([...CALLING_ORDER, ...bodies].map((id) => t(`glossary.${id}`)));
      const lines = new Set<string>();
      for (const id of CALLING_ORDER) {
        await page.press(t(`glossary.${id}`));
        await show({ calling: id });
        expect(page.text()).toContain(t(`lobby.${id}Plays`));
        lines.add(t(`lobby.${id}Plays`));
      }
      expect([said, lines.size]).toEqual([CALLING_ORDER.map((id) => ['setCalling', id]), 3]);
      await page.leave();
      hud.set(INITIAL_HUD);
      vi.unstubAllGlobals();
      vi.stubGlobal('localStorage', new Drawer());
    }
  });

  it('has a man and a woman for each of them, and nobody chooses where there is only one', async () => {
    const { game, said } = told();
    const page = await stage(() => h(CallingChoice, { game, className: 'x' }));
    const pressed = () => page.each('BUTTON').filter((one) => one.attributes['aria-pressed'] === 'true').map((one) => page.text(one).trim());
    await show({ calling: 'seal', body: 'female' });
    expect(pressed()).toEqual(['Seal Master', 'Female']);
    await page.press('Male');
    expect(said).toEqual([['setBody', 'male']]);
    await page.leave();
    Object.assign(flags, { figures: false });
    const before = await stage(() => h(CallingChoice, { game, className: 'x' }));
    expect(before.each('BUTTON')).toHaveLength(CALLING_ORDER.length);
    await before.leave();
  });

  it('warns all three callings before starting on an outdated course', async () => {
    const page = await stage(() => h(Outdated, { className: 'x' }));
    const says = async (patch: Partial<HudState>) => (await show(patch), page.text());
    expect(await says({ calling: 'seal' })).toBe('');
    expect(await says({ calling: 'sword', renewed: true })).toContain('Runs as a Swordsman reach the leaderboard only with that one.');
    expect(await says({ calling: 'seal' })).toContain('Runs as a Seal Master reach the leaderboard only with that one.');
    expect(await says({ calling: 'fist' })).toBe('The game has a new version. Runs as a Brawler reach the leaderboard only with that one. Load the new version');
    expect(await says({ outdated: true })).toContain('Runs no longer reach the leaderboard.');
    await page.leave();
  });

  it('tells in its own row how far whoever he has picked is on his way', async () => {
    const { game } = told();
    const page = await stage(() => h(CallingChoice, { game, className: 'x' }));
    const row = () => page.each('SPAN').filter((one) => one.attributes.class === 'calling__comes').map((one) => page.text(one));
    await show({ calling: 'seal', preparing: 'Seal Master 43%' });
    expect(row()).toEqual([]);
    await show({ awaits: true });
    expect(row()).toEqual(['Seal Master 43%']);
    await show({ awaits: false });
    expect(row()).toEqual([]);
    await page.leave();
  });

  it('knows what his fighter in the open world is, and is not there without the switch', async () => {
    const { game, said } = told();
    const page = await stage(() => h(CallingChoice, { game, className: 'x', own: 'seal', ownBody: 'male' }));
    expect(said).toEqual([['ownCalling', 'seal', 'male']]);
    expect(page.each('BUTTON').map((one) => one.attributes['aria-label'])).toEqual(['Swordsman', 'Brawler', 'Seal Master, like your fighter', 'Male', 'Female']);
    await page.leave();
    Object.assign(flags, { tower_classes: false });
    const none = await stage(() => h(CallingChoice, { game, className: 'x', own: 'seal', ownBody: 'male' }));
    expect([none.text(), said.length]).toEqual(['', 1]);
    await none.leave();
  });

  it('says before a run begins that the board does not count it, once the board has said whose it does', async () => {
    const { game } = told();
    const page = await stage(() => h(CallingChoice, { game, className: 'x' }));
    const warned = () => page.text().includes('The leaderboard does not count');
    await show({ calling: 'fist' });
    expect(warned()).toBe(false);
    await show({ taken: ['sword'] });
    expect(warned()).toBe(true);
    await show({ taken: CALLING_ORDER });
    expect(warned()).toBe(false);
    await page.leave();
  });
});

describe('the board', () => {
  const row = (place: number, calling?: CallingId): BoardRow => ({
    place, name: `Player ${place}`, wave: 20 - place, points: 900, kills: 90, time: 600, at: 1, you: false,
    details: { ...(calling && { calling }), season: 'autumn', omen: null, bosses: 2, blades: [], blessings: {} },
  });
  const board = (rows: BoardRow[], calling: CallingId | null = null): Board => ({ span: 'all', calling, week: null, day: null, earlier: null, later: null, total: rows.length, rows, you: null });
  const signs = (page: Awaited<ReturnType<typeof stage>>) => page.each('TH').flatMap((cell) => page.each('SPAN').filter((one) => cell.contains(one) && one.attributes.class === 'calling-sign').map((one) => one.attributes['data-of']));

  it('has a tab for everybody and for each calling, and a sign beside every name', async () => {
    const { game, said } = told();
    const page = await stage(() => h(Contents, { game }));
    const rows = [row(1, 'seal'), row(2), { ...row(3), details: null }, row(4, 'fist')];
    await show({ taken: CALLING_ORDER, ladder: { span: 'all', calling: null, state: 'ready', board: board(rows), opened: 1 } });
    // A line that says nothing is from before there was a choice.
    expect(signs(page)).toEqual(['seal', 'sword', 'sword', 'fist']);
    for (const name of ['Brawler', 'Everybody']) await page.press(name);
    expect(said).toEqual([['turnLadder', 'fist'], ['turnLadder', null]]);
    // Nobody there is no reason to take the tabs away.
    await show({ ladder: { span: 'all', calling: 'fist', state: 'ready', board: board([], 'fist'), opened: 2 } });
    expect(page.each('BUTTON').map((one) => [page.text(one).trim(), one.attributes['aria-pressed']])).toEqual([['Everybody', 'false'], ['Swordsman', 'false'], ['Brawler', 'true'], ['Seal Master', 'false']]);
    await page.leave();
  });

  it('keeps the tabs above the list, which opens on his own line however far down that is', async () => {
    const { game } = told();
    const page = await stage(() => h(Ladder, { game, open: true, touch: false }));
    await show({ taken: CALLING_ORDER, ladder: { span: 'all', calling: null, state: 'ready', board: board([row(1), row(2)]), opened: 1 } });
    const [list] = page.each('DIV').filter((one) => one.attributes.class === 'ladder__list');
    expect([list.contains(page.button('Brawler')!), page.text(list).includes('Player 2')]).toEqual([false, true]);
    await page.leave();
  });

  it('is as it was without the switch, or from a server that has no others', async () => {
    const { game } = told();
    const page = await stage(() => h(Contents, { game }));
    await show({ taken: ['sword'], ladder: { span: 'all', calling: null, state: 'ready', board: board([row(1)]), opened: 1 } });
    expect(page.button('Everybody')).toBeUndefined();
    await page.leave();
    Object.assign(flags, { tower_classes: false });
    const before = await stage(() => h(Contents, { game }));
    await show({ taken: CALLING_ORDER });
    expect([before.button('Everybody'), signs(before)]).toEqual([undefined, []]);
    await before.leave();
  });

  it('tells his place among all and among his own', async () => {
    const { game } = told();
    const place = (place: number, total: number) => ({ place, total });
    const page = await stage(() => h(Signature, { game }));
    await show({ entry: { state: 'placed', run: 'x', standing: { state: 'placed', all: place(7, 40), week: place(3, 9), ahead: null, own: { calling: 'fist', all: place(2, 11), week: place(1, 4) } } } });
    expect(page.text()).toMatch(/7th of 40/);
    expect(page.text()).toContain('As a Brawler: 2nd of 11');
    await page.leave();
  });

  it('gives everybody the same trial, and no arms to whoever has none', async () => {
    const { game } = told();
    const page = await stage(() => h(DailyTrial, { game }));
    await show({ daily: { day: '2026-12-30', seed: 0xf0000001 } });
    expect(page.text()).toContain('Arms');
    await show({ calling: 'seal' });
    expect(page.text()).not.toContain('Arms');
    expect(page.text()).toContain('as a Seal Master');
    await page.leave();
  });
});

describe('what is the swordsman\'s alone', () => {
  it('is said to the two others, and to nobody else', async () => {
    const page = await stage(() => h('div', null, h(SwordOnly), h(SwordOnly, { fight: true })));
    expect(page.text()).toBe('');
    await show({ calling: 'fist' });
    expect(page.text()).toBe(speakers.en('pages.ofSword') + speakers.en('pages.asSword'));
    await show({ calling: 'sword' });
    Object.assign(flags, { tower_classes: false });
    await show({ calling: 'seal' });
    expect(page.text()).toBe('');
    await page.leave();
  });

  it('is not missing from the book of the two others, who have no arms ahead of them either', async () => {
    const { game } = told();
    const page = await stage(() => h(Book, { game, open: true, touch: false }));
    const kinds = Object.keys(PAGES).length;
    await show({ screen: 'record', page: { sort: 'foe', kind: 'husk' }, souls: { foes: { husk: 3, wisp: 1 }, blades: { slash: 2, pierce: 0, crush: 1 } } });
    const reads = () => [page.text().includes(`5 of ${kinds + 15}`), page.text().includes(`2 of ${kinds}`), page.text().includes('One more mark from duels') || page.text().includes('more marks from duels')];
    expect(reads()).toEqual([true, false, true]);
    await show({ calling: 'fist' });
    expect(reads()).toEqual([false, true, false]);
    expect(page.text()).toContain(speakers.en('pages.asSword'));
    await show({ page: { sort: 'blade', archetype: 'slash', tier: 1 } });
    expect(page.text()).toContain(speakers.en('pages.ofSword'));
    await show({ calling: 'sword' });
    expect(page.text()).not.toContain(speakers.en('pages.ofSword'));
    await page.leave();
  });

  it('leaves the runs of the others in the journal, which only the very same rules play again', async () => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 1 });
    for (let i = 0; i < 60; i++) sim.step(IDLE);
    const tape = btoa(String.fromCharCode(...sim.takeTape()!));
    const entry = (calling: CallingId, rules: string) => ({ at: 1, seed: 1, rules, ticks: 60, taken: 0, downfall: null, tape, wave: 4, points: 10, kills: 1, time: 1, details: { calling, season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} } });
    // From before the numbers of the two others were what they are now.
    localStorage.setItem('hon-kiem.history.v1', JSON.stringify({ entries: [entry('sword', '35b9a53319686d38'), entry('fist', '35b9a53319686d38')] }));
    const { game } = told();
    const page = await stage(() => h(Runs, { game }));
    expect(page.each('DETAILS')).toHaveLength(2);
    expect(page.each('BUTTON').map((one) => page.text(one)).filter((text) => text === speakers.en('journal.watch'))).toHaveLength(1);
    await page.leave();
  });
});

it('marks a blow that Hộ Thể has stopped as a technique', () => {
  const sim = recorded(createSim());
  sim.startRun({ seed: 12, biome: 'autumn', calling: 'fist' });
  const bot = new FistBot(12);
  let stopped = 0;
  for (let i = 0; i < 9000 && sim.state.phase === 'playing'; i++) {
    sim.step(bot.decide(sim.state));
    stopped += sim.drainEvents().filter((event) => event.type === 'act' && event.skill === 'ward' && event.stage > 1 && event.stage < 5).length;
  }
  expect(stopped).toBeGreaterThan(0);
  const tape = sim.takeTape()!, viewer = createSim(), index = new ReplayIndex(viewer, tape, 12);
  const acts: string[] = [];
  while (index.next()) {
    const before = index.marks.length;
    index.events(viewer.drainEvents());
    acts.push(...index.marks.slice(before).flatMap((mark) => (mark.category === 'Technique' ? [mark.act] : [])));
  }
  expect(acts.length).toBeGreaterThan(0);
  expect(acts).toContain('ward');
  expect(speakers.vi('run.ward')).toBe('chặn đòn bằng Hộ Thể');
});
