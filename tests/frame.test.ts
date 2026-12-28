/** The one frame for pages: what it shows in a fight that stands still and in one that goes on, and where the keys go. */
import { act, createElement as h, type ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { load, speakers } from '../src/i18n';
import { Frame, type FrameProps } from '../src/ui/hub/Frame';
import { GROUPS, type Stop } from '../src/ui/hub/way';
import { stage } from './world/stage';

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
afterEach(() => vi.unstubAllGlobals());

const nothing = () => {};
type Drawn = Awaited<ReturnType<typeof stage>>;
const frame = (props: Partial<FrameProps> = {}, children: ReactNode = h('button', { type: 'button' }, 'Buy')) =>
  h(Frame, { fight: 'stops', t: speakers.en, title: 'Settings', touch: false, close: nothing, ...props } as FrameProps, children);
/** What the Tab key comes to, in its order. The group that is open is marked, and so is the list, which scrolls. */
const stops = (page: Drawn) => {
  const all = (at: Drawn['body']): Drawn['body'][] => at.childNodes.flatMap((n) => [n, ...all(n)]);
  return all(page.body)
    .filter((n) => n.nodeName === 'BUTTON' || n.attributes.tabindex === '0')
    .map((n) => (n.nodeName === 'BUTTON' ? n.textContent + (n.attributes['aria-current'] ? '*' : '') : 'list'));
};

describe('in a fight that stands still', () => {
  it('says so and goes on with one button', async () => {
    const resume = vi.fn();
    const page = await stage(() => frame({ resume }));
    expect(page.text()).toContain('Fight paused');
    expect(page.find('hub-safety')).toBeUndefined();
    expect(page.find('hub-page--runs')).toBeUndefined();
    await page.press('Resume');
    expect(resume).toHaveBeenCalledOnce();
    await page.leave();
  });

  it('offers no way into a fight where there is none, as over the title', async () => {
    const page = await stage(() => frame());
    expect(page.find('hub-return')).toBeUndefined();
    expect(page.text()).not.toContain('Fight paused');
    await page.leave();
  });
});

describe('in a fight that goes on', () => {
  it('keeps health and danger in sight and goes back to it with one button', async () => {
    const resume = vi.fn();
    const page = await stage(() =>
      frame({ fight: 'runs', t: speakers.vi, resume, safety: h('p', { className: 'health' }, '40 / 100'), watch: h('b', { className: 'watch' }) }),
    );
    expect(page.find('hub-page--runs')).toBeDefined();
    expect(page.find('health', page.find('hub-safety'))).toBeDefined();
    expect(page.find('hub-safety')!.attributes['aria-label']).toBe('Tình trạng trong trận');
    expect(page.find('watch', page.find('hub-head'))).toBeDefined();
    expect(page.text()).not.toContain('Trận đang dừng');
    await page.press('Về trận');
    expect(resume).toHaveBeenCalledOnce();
    await page.leave();
  });

  it('is locked, and says why, until the connection is back', async () => {
    const page = await stage(() => frame({ fight: 'runs', t: speakers.vi, waiting: true, busy: true }));
    expect(page.find('hub-page')!.attributes).toHaveProperty('inert');
    expect(page.text()).toContain('Đang đối chiếu…');
    await page.leave();
  });
});

describe('the row of groups', () => {
  const groups = { all: GROUPS, at: 'menu' as const, enter: nothing };

  it('has nothing over it that comes and goes, or it would be pushed about', async () => {
    const props = { fight: 'runs', watch: h('b', { className: 'watch' }), notice: { text: 'Bought' } } as const;
    const page = await stage(() => frame({ ...props, groups }));
    expect(page.text(page.find('hub-head')!)).toBe('Settings');
    const under = page.find('hub-said')!;
    expect(page.find('watch', under)).toBeDefined();
    expect(page.text(under)).toBe('Bought');
    // A question about a price stands there as well.
    expect(page.find('hub-foot', under)).toBeDefined();
    await page.leave();
    const without = await stage(() => frame(props));
    expect(without.text(without.find('hub-head')!)).toBe('SettingsBought');
    expect(without.find('watch', without.find('hub-head'))).toBeDefined();
    expect(without.find('hub-said')).toBeUndefined();
    await without.leave();
  });

  it('comes back to the open one when its words take another room', async () => {
    let shown = false;
    const page = await stage(() => shown && frame({ groups }));
    const watched: unknown[] = [];
    let changed = nothing;
    vi.stubGlobal('ResizeObserver', class { constructor(told: () => void) { changed = told; } observe(each: unknown) { watched.push(each); } disconnect() {} });
    shown = true;
    await page.again();
    const row = page.find('hub-groups')!;
    expect(watched).toEqual([row, ...row.children]);
    // Larger letters: 511 of them in 465, and the open one at the end.
    Object.assign(row, { clientWidth: 465, scrollWidth: 511, scrollLeft: 0 });
    Object.assign(page.button('Menu')!, { offsetLeft: 430, offsetWidth: 81 });
    await act(async () => changed());
    expect(row).toHaveProperty('scrollLeft', 430 - (465 - 81) / 2);
    expect(row.attributes['data-beyond']).toBe('left');
    await page.leave();
  });
});

describe('the keys', () => {
  it('come to the groups, the page, the way back and the fight, in this order in both kinds of fight', async () => {
    for (const fight of ['stops', 'runs'] as const) {
      const groups = { all: GROUPS, at: 'menu' as const, enter: nothing };
      const page = await stage(() => frame({ fight, groups, resume: nothing }));
      expect(stops(page)).toEqual(['Character', 'Arts', 'Map', 'Company', 'Records', 'Menu*', 'list', 'Buy', 'CloseEsc', fight === 'stops' ? 'Resume' : 'Back to the fight']);
      await page.leave();
      vi.unstubAllGlobals();
    }
  });

  it('go to a group that is chosen', async () => {
    const enter = vi.fn();
    const page = await stage(() => frame({ groups: { all: ['character', 'menu'], at: 'menu', enter } }));
    await page.press('Character');
    expect(enter).toHaveBeenCalledWith('character');
    await page.leave();
  });

  it('start on the page, find it again as it was left, and stay on the row of groups for whoever walks along it', async () => {
    const [one, two] = [1, 2].map((id): Stop<string> => ({ id, page: 'p' + id, top: 0 }));
    let at = one;
    const groups = { all: ['character', 'menu'] as const, at: 'menu' as const, enter: nothing };
    const page = await stage(() => frame({ at, groups }));
    const on = () => document.activeElement as never as Drawn['body'];
    const sheet = page.find('hub-page')!;
    expect(on()).toBe(sheet);
    const buy = page.button('Buy')!;
    buy.focus();
    one.focus = buy as never;
    at = two;
    await page.again();
    expect(on()).toBe(sheet);
    at = one;
    await page.again();
    expect(on()).toBe(buy);
    page.button('Character')!.focus();
    at = two;
    await page.again();
    expect(on()).toBe(page.button('Character'));
    await page.leave();
  });

  it('go back to where they came from when it closes', async () => {
    let open: boolean | null = null;
    const page = await stage(() => [h('button', { key: 1, type: 'button' }, 'Settings'), open !== null && h('div', { key: 2 }, frame({ open }))]);
    const from = page.button('Settings')!;
    from.focus();
    open = true;
    await page.again();
    expect(document.activeElement).toBe(page.find('hub-page'));
    open = false;
    await page.again();
    expect(document.activeElement).toBe(from);
    await page.leave();
  });

  it('have no way back out of a question that has to be answered', async () => {
    const page = await stage(() => frame({ close: undefined, leave: h('button', { type: 'button' }, 'Leave') }));
    expect(page.find('hub-page')).toBeUndefined();
    expect(stops(page)).toEqual(['list', 'Buy', 'Leave']);
    await page.leave();
  });
});
