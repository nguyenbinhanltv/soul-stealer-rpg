/** What the pages of the tower share with the screens under them: the arrow keys, his own keys, and the way out of both. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { load } from '../src/i18n';
import { KeyList } from '../src/ui/parts/KeyList';
import { Menu } from '../src/ui/screens/Menu';
import { Paused } from '../src/ui/screens/Paused';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { hud, INITIAL_HUD, useHud, type GameCommands, type HudState } from '../src/ui/store';
import { stage } from './world/stage';

beforeAll(async () => void (await load('en')));
beforeEach(() => hud.set(INITIAL_HUD));
afterEach(() => vi.unstubAllGlobals());

const game = new Proxy({}, { get: () => () => {} }) as GameCommands;

describe('straight from a page to the fight', () => {
  const trail = [{ id: 1, page: 'settings' as const, top: 0 }];
  /** Both stay a moment longer than they are open, as in `Interface.tsx`. */
  function Screens() {
    const [pause, pages] = [useHud((s) => s.screen === 'paused'), useHud((s) => s.settingsOpen)];
    return [
      h(Paused, { key: 1, game, open: pause, touch: false }),
      h('div', { key: 2 }, h(TowerHub, { game, open: pages, touch: false, linger: 700 })),
    ];
  }
  const to = (patch: Partial<HudState>) => act(async () => hud.set(patch));

  it('shows the page as it was until it is gone, and nothing of the pause under it', async () => {
    const page = await stage(() => h(Screens));
    await to({ screen: 'paused', settingsOpen: true, trail });
    const said = () => page.text(page.find('hub-page')!);
    const before = said();
    expect(before).toMatch(/^SettingsFight paused.*Resume$/);
    await to({ screen: 'playing', settingsOpen: false, trail: [] });
    expect(said()).toBe(before);
    expect(page.find('paused--unseen')).toBeDefined();
    await page.leave();
  });

  it('lets a pause that he came back to fade out as before', async () => {
    const page = await stage(() => h(Screens));
    await to({ screen: 'paused', settingsOpen: true, trail });
    await to({ settingsOpen: false, trail: [] });
    await to({ screen: 'playing' });
    expect(page.find('paused')).toBeDefined();
    expect(page.find('paused--unseen')).toBeUndefined();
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
