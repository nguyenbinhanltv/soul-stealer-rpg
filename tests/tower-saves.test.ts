/** Both sides of a save as he reads them: what each line says, what he can answer, and where he finds it again. What the
 * answers do to the saves is in tower-link.test.ts. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { load, speak, speakers } from '../src/i18n';
import type { Language } from '../src/i18n/language';
import type { TowerState } from '../src/net/tower';
import { blankProfile, fitting, join, ROOM, type NamedBuild, type TowerProfile } from '../src/tower/profile';
import { Brought } from '../src/ui/parts/Brought';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { hud, INITIAL_HUD, useHud, type GameCommands, type HudState } from '../src/ui/store';
import { linesOf, renamed, toChoose, unproven, wants } from '../src/ui/tower/saves/sides';
import { dice, holds, someProfile } from './towers';
import { stage } from './world/stage';

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
beforeEach(() => hud.set(INITIAL_HUD));
afterEach(async () => {
  vi.unstubAllGlobals();
  Object.assign(flags, DEFAULTS);
});

/** The dictionary is only here once it is loaded, and the speaker is another one then. */
const t = ((...said: Parameters<typeof speakers.en>) => speakers.en(...said)) as typeof speakers.en;
const build = (name: string, more: Partial<NamedBuild> = {}): NamedBuild => ({ name, blade: 'slash', formation: 'peacock', attempts: 3, best: 12, parries: 4, ...more }) as NamedBuild;
const HERE: TowerProfile = {
  ...blankProfile(),
  record: { wave: 14, points: 5200, time: 640 },
  rushes: { classic: { time: 300, flawless: false } },
  foes: { husk: 40, warden: 2 } as TowerProfile['foes'],
  blades: { slash: 4, pierce: 1, crush: 0 },
  duels: { husk: { time: 9, unscathed: false } } as TowerProfile['duels'],
  school: { xp: 120, bestWave: 3, presets: [] },
  builds: [build('Gió bấc')],
  manual: [3, 0, 0, 0],
  days: [20_000, 20_001],
  medals: [2900],
};
const THERE: TowerProfile = {
  ...blankProfile(),
  record: { wave: 11, points: 6000, time: 500 },
  proven: { wave: 11, points: 6000, time: 500, season: 1, at: 5 },
  rushes: { classic: { time: 280, flawless: true }, glass: { time: 90, flawless: false } },
  foes: { husk: 10, dragon: 1 } as TowerProfile['foes'],
  blades: { slash: 2, pierce: 3, crush: 0 },
  school: { xp: 80, bestWave: 7, presets: [] },
  builds: [build('Gió bấc', { blade: 'pierce', attempts: 9 })],
  manual: [1, 2, 0, 0],
  days: [20_001, 20_002],
  medals: [2901],
};
const BOTH = fitting(join(HERE, THERE), THERE);

describe('what stands in the table', () => {
  const rows = () => Object.fromEntries(linesOf(t, [HERE, THERE, BOTH]).map(({ id, cells }) => [id, cells.map((cell) => cell?.[0] ?? '–')]));

  it.each([
    ['record', ['Floor 14', 'Floor 11', 'Floor 14']],
    ['proven', ['–', 'Floor 11', 'Floor 11']],
    ['classic', ['5:00', '4:40', '4:40']],
    ['glass', ['–', '1:30', '1:30']],
    ['kills', ['42', '11', '43']],
    ['school', ['120', '80', '120']],
    ['schoolFloor', ['Floor 3', 'Floor 7', 'Floor 7']],
    ['builds', ['1', '1', '2']],
    ['days', ['2', '2', '3']],
    ['medals', ['1', '1', '2']],
  ])('says what comes of %s', (id, cells) => {
    expect(rows()[id]).toEqual(cells);
  });

  it('counts the souls met, the blades forged, the marks and the seals out of all there are', () => {
    const first = (id: string) => rows()[id].map((cell) => Number.parseInt(cell, 10));
    expect(first('souls')).toEqual([2, 2, 3]);
    expect(first('forged')).toEqual([5, 5, 7]);
    expect(first('marks')[2]).toBeGreaterThan(0);
    expect(first('manual')).toEqual([3, 3, 5]);
  });

  it('leaves out what neither has, and does not count what everybody starts with', () => {
    expect(linesOf(t, [blankProfile(), blankProfile(), blankProfile()])).toEqual([]);
    expect(rows()).not.toHaveProperty('presets');
    expect(rows()).not.toHaveProperty('expedition');
  });

  it('never shows less for the two together than for one of them', () => {
    const d = dice(7);
    for (let i = 0; i < 200; i++) {
      const [one, two] = [someProfile(d), someProfile(d)];
      const both = fitting(join(one, two), two);
      expect([...holds(both, two)]).toEqual([]);
      for (const { id, cells } of linesOf(t, [one, two, both])) {
        const [a, b, all] = cells.map((cell) => cell && Number.parseInt(cell[0].replace(/\D*/, ''), 10));
        expect(all, `${id} of ${i}`).not.toBeNull();
        if (['classic', 'expedition', 'attrition', 'glass'].includes(id)) expect(all!).toBeLessThanOrEqual(Math.min(a ?? Infinity, b ?? Infinity));
        else expect(all!, `${id} of ${i}`).toBeGreaterThanOrEqual(Math.max(a ?? 0, b ?? 0));
      }
    }
  });

  it('knows which run no board has seen, and which build got a number', () => {
    expect(unproven(BOTH)).toBe(true);
    expect(unproven(THERE)).toBe(false);
    expect(unproven(blankProfile())).toBe(false);
    expect(renamed(BOTH, HERE, THERE)).toEqual(['Gió bấc (2)']);
    expect(renamed(HERE, HERE, THERE)).toEqual([]);
  });
});

const kept = (more: Partial<TowerState & { state: 'kept' }> = {}): TowerState => ({ state: 'kept', profile: BOTH, crowded: null, waiting: null, imports: [], ...more }) as TowerState;
const offer = (more: Partial<TowerState & { state: 'offer' }> = {}): TowerState => ({ state: 'offer', here: HERE, there: THERE, both: BOTH, crowded: null, other: false, ...more }) as TowerState;
const MANY = { builds: Array.from({ length: ROOM.builds + 2 }, (_, i) => build(`Thế ${i + 1}`, { best: i, attempts: i + 1 })), presets: [] };

it('waits for a word from him only where one is needed', () => {
  const states: [TowerState, ReturnType<typeof wants>][] = [
    [offer(), 'offer'],
    [{ state: 'full' } as TowerState, 'full'],
    [kept({ crowded: MANY }), 'choose'],
    [kept(), null],
    [kept({ crowded: { ...MANY, builds: MANY.builds.slice(0, ROOM.builds) } }), null],
    [{ state: 'away' } as TowerState, null],
    [{ state: 'held', why: 'x' } as TowerState, null],
    [{ state: 'off' }, null],
  ];
  for (const [state, wanted] of states) expect(wants(state)).toBe(wanted);
  expect(toChoose(kept({ crowded: MANY }))).toMatchObject({ builds: true, presets: false });
});

/** The page over the lobby, a paused run or its end. The link notes what it is asked for. */
async function saves(tower: TowerState, { screen = 'title', guest = null, undo = true }: { screen?: HudState['screen']; guest?: TowerProfile | null; undo?: boolean } = {}) {
  const asked: string[] = [];
  let answer = kept();
  const does = (name: string, result?: unknown) => async (...given: unknown[]) => {
    asked.push([name, ...given.map((it) => (typeof it === 'string' ? it : JSON.stringify(it)))].join(' '));
    await act(async () => hud.set({ tower: answer }));
    return result;
  };
  const link = {
    guest,
    unasked: true,
    asked: () => void asked.push('asked'),
    soon: () => void asked.push('soon'),
    sync: does('sync'),
    confirm: does('confirm'),
    decline: does('decline'),
    confirmGuest: does('confirmGuest'),
    undo: does('undo', undo),
    choose: does('choose'),
  };
  const closeSettings = vi.fn();
  const game = new Proxy({ tower: link, closeSettings } as object, { get: (all, name) => Reflect.get(all, name) ?? (() => {}) }) as GameCommands;
  const Pages = () => h(TowerHub, { game, open: useHud((s) => s.settingsOpen), touch: false, linger: 0 });
  const page = await stage(() => h(Pages));
  await act(async () => hud.set({ screen, settingsOpen: true, trail: [{ id: 1, page: 'saves', top: 0 }], tower }));
  return { ...page, asked, closeSettings, to: (next: TowerState) => (answer = next) };
}

describe('the page', () => {
  it('shows both sides, joins them on the first button, and says so', async () => {
    const page = await saves(offer());
    const text = page.text();
    for (const said of ['Tower progress', 'Language, keys and accessibility go with your account', 'This device', 'Account', 'Together', 'Floor 14', 'Gió bấc (2)', 'for 30 days', 'The leaderboard has not verified it', 'They stay as they are']) expect(text).toContain(said);
    expect(page.asked).toEqual(['asked', 'soon']);
    await page.press('Bring both together');
    expect(page.asked.slice(2)).toEqual(['confirm']);
    expect(page.text()).toContain('Done, it has been added.');
    await page.leave();
  });

  it('puts what is here on an account that has nothing', async () => {
    const page = await saves(offer({ there: blankProfile(), both: HERE }));
    expect(page.text()).toContain('Your account has no Tower progress yet');
    await page.press('Put it on my account');
    expect(page.asked.at(-1)).toBe('confirm');
    await page.leave();
  });

  it('changes nothing when he says not now, and lets him go by the account alone', async () => {
    const page = await saves(offer());
    await page.press('Not now');
    expect(page.closeSettings).toHaveBeenCalledOnce();
    expect(page.asked).toEqual(['asked', 'soon']);
    await page.press('Use the account alone');
    expect(page.asked.at(-1)).toBe('decline');
    expect(page.text()).toContain('What was on this device is put aside below');
    await page.leave();
  });

  it('does not take along what belongs to another account with the first button', async () => {
    const page = await saves(offer({ other: true }));
    expect(page.text()).toContain('belongs to another account');
    const answers = page.each('BUTTON').map((one) => page.text(one)).filter((one) => /account alone|Copy it/.test(one));
    expect(answers).toEqual(['Use the account alone', 'Copy it here too']);
    await page.press('Use the account alone');
    expect(page.asked.at(-1)).toBe('decline');
    // It is not put aside here, but waits for its owner.
    expect(page.text()).toContain('still safe on its own account');
    await page.leave();
  });

  it('only shows it while a run waits under it', async () => {
    const page = await saves(offer(), { screen: 'paused' });
    expect(page.text()).toContain('once this run is over');
    expect(page.button('Bring both together')).toBeUndefined();
    expect(page.asked).toEqual(['asked']);
    // Whatever else could be answered there waits as well, and says so.
    const imports = [{ id: 'a', at: 1_760_000_000_000, until: 1_762_592_000_000, later: false }];
    for (const [tower, said] of [
      [kept({ crowded: MANY }), 'The account keeps them until you choose'],
      [kept({ imports }), 'You can take it back until'],
      [kept(), ''],
      [{ state: 'away' }, 'Nothing is lost'],
    ] as [TowerState, string][]) {
      await act(async () => hud.set({ tower }));
      expect(page.text()).toContain(said);
      expect(page.text().includes('once this run is over')).toBe(tower.state === 'kept' && !!said);
      for (const name of ['Keep these 12', 'Take it back', 'Try again']) expect(page.button(name)).toBeUndefined();
    }
    await page.leave();
  });

  it.each([
    ['away', 'compared again once there is a connection'],
    ['held', 'Open your account in the lobby'],
    ['full', 'Free some storage'],
  ] as const)('says in one line that nothing is lost and what to do: %s', async (state, what) => {
    const page = await saves({ state, why: 'Tài khoản đang chờ xóa.' } as TowerState);
    expect(page.text()).toContain('Nothing is lost');
    expect(page.text()).toContain(what);
    await page.press('Try again');
    expect(page.asked.at(-1)).toBe('sync');
    await page.leave();
  });

  it('says what of today is left, and promises nothing for the trial of the day', async () => {
    const page = await saves(kept({ today: { paid: 90, most: 210 } }));
    expect(page.text()).toContain('Today it is 90 of 210');
    expect(page.text()).toContain('Trial of the day brings none');
    await page.leave();
    const without = await saves(kept());
    expect(without.text()).toContain('Once you have an Open World character');
    await without.leave();
  });
});

describe('the choice of what stays', () => {
  it('begins with what there is room for, and deletes the rest only after a question', async () => {
    const page = await saves(kept({ crowded: MANY }));
    const row = (name: string) => page.each('BUTTON').find((one) => one.attributes['aria-pressed'] && page.text(one).startsWith(name))!;
    expect(page.text()).toContain(`${ROOM.builds} of ${ROOM.builds} chosen`);
    // Nothing of it is on this device, so the best ones stand first.
    expect(row('Thế 1').attributes['aria-pressed']).toBe('false');
    expect(row('Thế 14').attributes['aria-pressed']).toBe('true');
    await page.press(page.text(row('Thế 14')));
    await page.press(page.text(row('Thế 1')));
    expect(row('Thế 1').attributes['aria-pressed']).toBe('true');
    await page.press(`Keep these ${ROOM.builds}`);
    expect(page.text()).toContain('2 will be deleted on every device');
    expect(page.asked.some((one) => one.startsWith('choose'))).toBe(false);
    await page.press('Delete the others');
    const sent = JSON.parse(page.asked.at(-1)!.replace('choose ', ''));
    expect(sent.builds).toHaveLength(ROOM.builds);
    expect(sent.builds.map((one: NamedBuild) => one.name)).not.toContain('Thế 14');
    expect(page.text()).toContain('Only the ones you chose are left');
    await page.leave();
  });
});

it('gives a place back that was held by a build another device has deleted', async () => {
  const page = await saves(kept({ crowded: { ...MANY, builds: [...MANY.builds, build('Thế 15', { best: 0 })] } }));
  const rows = () => page.each('BUTTON').filter((one) => one.attributes['aria-pressed'] !== undefined);
  const free = () => rows().filter((one) => !('disabled' in one.attributes));
  expect(free()).toHaveLength(ROOM.builds);
  // The best of them was chosen, and is gone.
  await act(async () => hud.set({ tower: kept({ crowded: { ...MANY, builds: [...MANY.builds.slice(0, -1), build('Thế 15', { best: 0 })] } }) }));
  expect(page.text()).toContain(`${ROOM.builds - 1} of ${ROOM.builds} chosen`);
  expect(page.button(`Keep these ${ROOM.builds - 1}`)).toBeDefined();
  await page.press(page.text(rows().find((one) => page.text(one).startsWith('Thế 1'))!));
  await page.press(`Keep these ${ROOM.builds}`);
  expect(page.text()).toContain('2 will be deleted on every device');
  await page.leave();
});

describe('what was added', () => {
  const imports = [
    { id: 'b', at: 1_760_000_000_000, until: 1_762_592_000_000, later: true },
    { id: 'a', at: 1_750_000_000_000, until: 1_752_592_000_000, later: true },
  ];
  it('is taken back from the last one on, after a question that says what goes with it', async () => {
    const page = await saves(kept({ imports }));
    expect(page.each('BUTTON').filter((one) => page.text(one) === 'Take it back')).toHaveLength(1);
    expect(page.text()).toContain('once the one after it is taken back');
    await page.press('Take it back');
    expect(page.text()).toContain('except for verified runs');
    expect(page.asked.some((one) => one.startsWith('undo'))).toBe(false);
    await page.press('Back');
    await page.press('Take it back');
    await page.press('Take it back');
    expect(page.asked.at(-1)).toBe('undo b');
    expect(page.text()).toContain('Taken back');
    await page.leave();
  });

  it('is left alone when something new has come in, and he is told', async () => {
    const page = await saves(kept({ imports: imports.slice(0, 1) }), { undo: false });
    page.to(kept({ imports: imports.slice(0, 1) }));
    await page.press('Take it back');
    await page.press('Take it back');
    expect(page.text()).toContain('nothing was taken back');
    await page.leave();
  });

  it('has what was here before the account beside it, until the account has all of it', async () => {
    const page = await saves(kept({ profile: THERE }), { guest: HERE });
    expect(page.text()).toContain('Put aside');
    await page.press('Add it to my account');
    expect(page.asked.at(-1)).toBe('confirmGuest');
    await page.leave();
    const all = await saves(kept({ profile: BOTH }), { guest: HERE });
    expect(all.text()).not.toContain('Put aside');
    await all.leave();
  });
});

describe('what a run has brought', () => {
  const placed = { state: 'placed', run: 'this', standing: { all: { place: 1, total: 2 }, week: { place: 1, total: 2 } } } as HudState['entry'];
  const said = async (patch: Partial<HudState>) => {
    hud.set({ ...INITIAL_HUD, entry: placed, wave: 13, ...patch });
    const page = await stage(() => h(Brought));
    const text = page.text();
    await page.leave();
    return text;
  };
  const today = { paid: 210, most: 210 };

  it('is said once the board has counted it', async () => {
    expect(await said({ tower: kept({ today: { paid: 36, most: 210 }, brought: [{ run: 'this', wave: 13, ash: 36 }] }) })).toBe('+36 Ash for your Open World character. Today it is 36 of 210.');
    expect(await said({ tower: kept({ today, brought: [{ run: 'this', wave: 13, ash: 0 }] }) })).toContain('You already have all 210 for today');
    expect(await said({ tower: kept({ today }) })).toBe('');
  });

  it('is never what another run has brought, though the board may have counted that one later', async () => {
    const early = { run: 'early', wave: 30, ash: 90 };
    expect(await said({ tower: kept({ today, brought: [early] }) })).toBe('');
    expect(await said({ tower: kept({ today, brought: [{ run: 'this', wave: 4, ash: 4 }, early] }) })).toContain('+4 Ash');
  });

  it('tells whoever has no character how a run can bring some, and names no amount', async () => {
    const text = await said({ tower: kept() });
    expect(text).toContain('within seven days');
    expect(text).not.toMatch(/\d/);
  });

  it('says nothing after the trial of the day, before the board has it, on the first floor, or without an account', async () => {
    const tower = kept({ today, brought: [{ run: 'this', wave: 13, ash: 36 }] });
    expect(await said({ tower, onTrial: true })).toBe('');
    expect(await said({ tower, entry: { state: 'checking' } as HudState['entry'] })).toBe('');
    expect(await said({ tower, wave: 1 })).toBe('');
    expect(await said({ tower: { state: 'off' } })).toBe('');
  });
});

it('says all of it in Vietnamese as well', async () => {
  Object.assign(flags, { languages: true });
  const inLanguage = async (to: Language) => {
    vi.stubGlobal('document', { documentElement: {} });
    await speak(to);
  };
  await inLanguage('vi');
  const all: [TowerState, string][] = [
    [offer(), 'Gộp cả hai'],
    [offer({ other: true }), 'Chép cả sang đây'],
    [offer({ there: blankProfile() }), 'Đưa lên tài khoản'],
    [kept({ crowded: MANY, waiting: MANY, today: { paid: 1, most: 210 }, imports: [{ id: 'a', at: 1, until: 2, later: true }] }), 'Giữ 12 mục này'],
    [{ state: 'away' } as TowerState, 'Không mất gì cả'],
    [{ state: 'held', why: '' } as TowerState, 'Không mất gì cả'],
    [{ state: 'full' } as TowerState, 'Không mất gì cả'],
  ];
  for (const [tower, said] of all) {
    const page = await saves(tower, { guest: HERE });
    expect(page.text()).toContain(said);
    expect(page.text()).not.toMatch(/undefined|NaN|\{\w+\}|\bsaves\.\w/);
    await page.leave();
    await inLanguage('vi');
  }
  await inLanguage('en');
});
