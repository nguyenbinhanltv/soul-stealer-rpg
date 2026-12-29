/** What the pages of the tower share with the screens under them: the arrow keys, his own keys, and the way out of both. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { load, speak } from '../src/i18n';
import type { Language } from '../src/i18n/language';
import { KeyList } from '../src/ui/parts/KeyList';
import { Menu } from '../src/ui/screens/Menu';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { hud, INITIAL_HUD, useHud, type GameCommands, type HudState } from '../src/ui/store';
import type { TowerPage } from '../src/ui/towerPages';
import { stage } from './world/stage';

beforeAll(async () => void (await load('en')));
beforeEach(() => hud.set(INITIAL_HUD));
afterEach(() => vi.unstubAllGlobals());

const game = new Proxy({}, { get: () => () => {} }) as GameCommands;

/** A run that has something of everything. */
const RICH: Partial<HudState> = {
  wave: 13,
  biome: 'spring',
  omen: 'storm',
  gifts: [
    { blessing: 'gale', level: 2, bond: null },
    { blessing: 'thunder', level: 1, bond: null },
  ],
  lords: ['warden', 'dragon'],
  blades: [
    { id: 1, archetype: 'slash', tier: 5, phase: 'orbit' },
    { id: 2, archetype: 'pierce', tier: 2, phase: 'orbit' },
  ],
  course: [
    { season: 'autumn', omen: null, lord: 'warden' },
    { season: 'winter', omen: null, lord: 'dragon' },
    { season: 'spring', omen: 'storm', lord: null },
  ],
  souls: { foes: { husk: 40, warden: 3, dragon: 1 }, blades: { slash: 5, pierce: 2, crush: 1 } },
  best: { wave: 14, points: 5200, time: 640 },
};

describe('the pages over a fight that stands still', () => {
  const at = (page: TowerPage): HudState['trail'] => [{ id: 1, page, top: 0 }];
  const to = (patch: Partial<HudState>) => act(async () => hud.set(patch));
  const Pages = () => h(TowerHub, { game, open: useHud((s) => s.settingsOpen), touch: false, linger: 700 });

  it('stay as they were until they are gone', async () => {
    const page = await stage(() => h(Pages));
    await to({ screen: 'paused', settingsOpen: true, trail: at('settings') });
    const said = () => page.text(page.find('hub-page')!);
    const before = said();
    expect(before).toMatch(/^SettingsFight paused.*Resume$/);
    await to({ screen: 'playing', settingsOpen: false, trail: [] });
    expect(said()).toBe(before);
    await page.leave();
  });

  it('have the pause among them, with all that could be done from there', async () => {
    const page = await stage(() => h(Pages));
    const rows = () => page.each('LI').map((row) => page.text(row));
    await to({ screen: 'paused', settingsOpen: true, trail: at('menu'), wave: 7 });
    expect(page.text()).toContain('Fight paused');
    expect(page.text(page.find('page-run'))).toMatch(/^Floor 7/);
    for (const name of ['Settings', 'Paint this moment', 'Restart', 'Sandbox', 'Back to the lobby']) expect(rows().some((row) => row.startsWith(name)), name).toBe(true);
    await to({ duel: 'dragon' });
    expect(rows().some((row) => row.startsWith('Back to the book'))).toBe(true);
    // Over the lobby there is no run to end.
    await to({ screen: 'title', duel: null });
    expect(rows().some((row) => /^(Restart|Paint|Back)/.test(row))).toBe(false);
    await page.leave();
  });

  it.each(['en', 'vi'] as const)('say everything in %s, wherever they lie', async (language) => {
    const inLanguage = async (to: Language) => {
      vi.stubGlobal('document', { documentElement: {} });
      await speak(to);
    };
    Object.assign(flags, { languages: true });
    await inLanguage(language);
    const all: TowerPage[] = ['character', 'arts', 'map', 'records', 'menu', 'settings', 'practice'];
    for (const screen of ['title', 'paused', 'dead'] as const)
      for (const name of all) {
        const page = await stage(() => h(Pages));
        await to({ ...RICH, screen, settingsOpen: true, trail: at(name) });
        const tabs = page.find('page-tabs');
        for (const tab of tabs ? page.each('BUTTON').filter((one) => tabs.contains(one)).map((one) => page.text(one)) : ['']) {
          if (tab) await page.press(tab);
          const text = page.text();
          expect(text, `${screen} ${name} ${tab}`).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
          // The path of a line that nobody has written stands where the line should.
          expect(text, `${screen} ${name} ${tab}`).not.toMatch(/\b(?:pages|run|fight|hub|glossary|gifts|notices|tales)\.\w/);
        }
        await page.leave();
        vi.unstubAllGlobals();
      }
    await inLanguage('en');
    Object.assign(flags, DEFAULTS);
  });
});

describe('the book on its page', () => {
  it('opens one line at a time, and lets him begin something only in the lobby', async () => {
    const duel = vi.fn();
    const page = await stage(() => h(TowerHub, { game: { duel } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    const show = (screen: HudState['screen']) => act(async () => hud.set({ ...RICH, screen, settingsOpen: true, trail: [{ id: 1, page: 'records', top: 0 }] }));
    await show('title');
    const line = () => page.each('BUTTON').find((one) => page.text(one).startsWith('Giao Long'))!;
    await page.press(page.text(line()));
    expect(line().attributes['aria-expanded']).toBe('true');
    expect(page.find('page-told')).toBeDefined();
    await page.press('Cross swords');
    expect(duel).toHaveBeenCalledWith('dragon');
    await show('paused');
    expect(page.find('page-told')).toBeDefined();
    expect(page.button('Cross swords')).toBeUndefined();
    await page.leave();
  });
});

describe('a row that waits for a key', () => {
  type Heard = { code: string; isTrusted: boolean; repeat: boolean; preventDefault(): void; stopImmediatePropagation(): void };

  /** Asks for a key for the dash and hands over this one, as the window would. */
  async function hear(code: string, isTrusted: boolean) {
    const set = vi.fn(),
      stop = vi.fn();
    const page = await stage(() => h(KeyList, { mode: 'tower', game: { set } }));
    let listener = (_: Heard): void => {
      throw Error('Nobody listens');
    };
    vi.stubGlobal('addEventListener', (type: string, told: typeof listener) => type === 'keydown' && (listener = told));
    await page.press('DashSpace');
    const waits = () => !!page.find('keys__ask');
    expect(waits()).toBe(true);
    await act(async () => listener({ code, isTrusted, repeat: false, preventDefault() {}, stopImmediatePropagation: stop }));
    const after = { set: set.mock.calls, waits: waits(), kept: stop.mock.calls.length > 0 };
    await page.leave();
    return after;
  }

  it('takes the key that is pressed, and nothing else hears it', async () => {
    expect(await hear('KeyB', true)).toEqual({ set: [[{ keys: { dash: 'KeyB' } }]], waits: false, kept: true });
  });

  it('lets a gamepad walk on, whose keys nobody pressed, and changes nothing', async () => {
    expect(await hear('ArrowDown', false)).toEqual({ set: [], waits: false, kept: false });
    // B takes only the question back. The page stays.
    expect(await hear('Escape', false)).toEqual({ set: [], waits: false, kept: true });
  });
});

describe('the arrow keys', () => {
  it('come to the open one in the row of groups, and to the first one in any other row', () => {
    class Field {}
    vi.stubGlobal('HTMLInputElement', Field);
    /** A row with three buttons under a single one. The last of the three is the open one. */
    const from = (inside: string) => {
      const row = {};
      const button = (name: string, group: object | null, ariaCurrent: string | null = null) => ({
        ariaPressed: null,
        ariaCurrent,
        getClientRects: () => [{}],
        closest: (selector: string) => (selector === '[role="group"]' || selector === inside ? group : null),
        focus: () => (reached = name),
      });
      let reached = '';
      const all = [button('single', null), button('first', row), button('second', row), button('third', row, 'page')];
      vi.stubGlobal('document', { activeElement: all[0] });
      const { onKeyDown } = Menu({ className: '', labelledBy: '', open: true, children: null }).props;
      onKeyDown({ key: 'ArrowDown', target: {}, currentTarget: { querySelectorAll: () => all }, preventDefault() {} });
      return reached;
    };
    expect(from('.hub-groups')).toBe('third');
    // As in the book of souls, where the open tier is marked in the same way.
    expect(from('.record')).toBe('first');
  });
});
