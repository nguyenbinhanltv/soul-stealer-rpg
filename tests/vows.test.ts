/** Tầng Kiếp: what holds from the first wave on, how it is written down, who may swear it, and what the pages say of it. */
import { act, createElement as h } from 'react';
import type { Standing } from '../server/protocol.ts';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkpoint, saveCheckpoint } from '../src/engine/checkpoint';
import { opensVows, readVows, turned, writeVows } from '../src/engine/vows';
import { DEFAULTS, flags } from '../src/flags';
import { CALLING_ORDER, OATH, OATH_ORDER, SWORN } from '../src/game/config';
import { outcomeOf, replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { CallingId, OathId } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import { markOf, vowsOf } from '../src/game/vows';
import type { World } from '../src/game/world';
import { load } from '../src/i18n';
import type { TowerState } from '../src/net/tower';
import { TODAY } from '../src/storage/compat';
import { slots } from '../src/storage/database';
import { Gifts } from '../src/ui/parts/Gifts';
import { Outdated } from '../src/ui/parts/Outdated';
import { Signature } from '../src/ui/parts/Signature';
import { VowsButton } from '../src/ui/parts/VowsButton';
import { Ladder } from '../src/ui/screens/Ladder';
import { Vows } from '../src/ui/screens/Vows';
import { hud, INITIAL_HUD, type GameCommands, type HudState } from '../src/ui/store';
import { botFor, playRun } from './bot';
import { stage } from './world/stage';

const EVERY = Array.from({ length: 1 << OATH_ORDER.length }, (_, mark) => vowsOf(mark));
const begun = (vows: readonly OathId[], calling: CallingId = 'sword', seed = 5) => {
  const sim = createSim();
  sim.startRun({ seed, biome: 'spring', calling, vows });
  return sim;
};

describe('the rules', () => {
  it('hold from the first wave on, and take more than the same oath of a black lotus', () => {
    const plain = begun([]).state.player;
    expect(begun(['frail']).state.player).toMatchObject({ maxHp: Math.round(plain.maxHp * SWORN.frail.vowed.health), hp: Math.round(plain.maxHp * SWORN.frail.vowed.health) });
    const wound = (vows: readonly OathId[], oath: OathId | null = null) => {
      const { state } = begun(vows);
      Object.assign(state, { oath });
      strikePlayer({ state, events: [], lastId: 9000 } as unknown as World, 'husk', 10, 0, 1);
      return state.stats.damageTaken;
    };
    const [none, sworn, vowed] = [wound([]), wound([], 'hunted'), wound(['hunted'])];
    expect([sworn / none, vowed / none].map((share) => +share.toFixed(5))).toEqual([SWORN.hunted.wounds, SWORN.hunted.vowed.wounds]);
    for (const { vowed } of [SWORN.soulless, SWORN.frail]) expect(Object.values(vowed).every((share) => share < 1)).toBe(true);
  });

  it('are left out of the offer of a black lotus, which is not made when all three hold', () => {
    const offered = (vows: readonly OathId[]) => {
      const seen = new Set<OathId>();
      for (let seed = 0; seed < 40; seed++) {
        const sim = begun(vows, 'sword', seed);
        Object.assign(sim.state.wave, { number: OATH.from });
        sim.debug.offer();
        const oath = sim.state.offer?.oath;
        if (oath) seen.add(oath.id);
      }
      return OATH_ORDER.filter((id) => seen.has(id));
    };
    for (const vows of EVERY) expect(offered(vows), vows.join()).toEqual(OATH_ORDER.filter((id) => !vows.includes(id)));
  });

  it('are none in the trial of the day, and are gone with the next run', () => {
    const sim = createSim();
    sim.startRun({ seed: 0xda1e0001, vows: ['frail'] });
    expect(sim.state.vows).toEqual([]);
    sim.startRun({ seed: 5, biome: 'spring', vows: ['frail'] });
    expect(sim.state.vows).toEqual(['frail']);
    sim.startRun({ seed: 5, biome: 'spring' });
    expect(sim.state).toMatchObject({ vows: [], player: { maxHp: begun([]).state.player.maxHp } });
  });
});

describe('the tape', () => {
  const played = (calling: CallingId, vows: readonly OathId[]) => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 21, biome: 'summer', calling, vows });
    const bot = botFor(calling, 21);
    for (let i = 0; i < 1500; i++) {
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    return sim;
  };

  it.each(CALLING_ORDER)('says what the %s had sworn, and comes to the same', (calling) => {
    const tapes = EVERY.map((vows) => {
      const sim = played(calling, vows), outcome = outcomeOf(sim.state), tape = sim.takeTape()!;
      expect(replay(tape, 21, 1e9)).toEqual(outcome);
      expect(outcome.details.vows ?? []).toEqual(vows);
      return tape;
    });
    // One bit for each in the first byte, and nothing else before the fight begins.
    expect(tapes.map(([first]) => first - tapes[0][0])).toEqual(EVERY.map((vows) => 16 * markOf(vows)));
    expect(outcomeOf(played(calling, []).state).details).not.toHaveProperty('vows');
  });

  it('of an unfinished run goes on with them, by the very same rules alone', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
    const sim = played('fist', ['soulless', 'hunted']);
    expect(saveCheckpoint(TODAY, sim.state, sim.snapshotTape())).toBe(true);
    const saved = checkpoint(TODAY)!;
    expect(saved).toMatchObject({ calling: 'fist', vows: ['soulless', 'hunted'] });
    const again = recorded(createSim());
    const next = again.resumeTape(Uint8Array.from(atob(saved.tape), (c) => c.charCodeAt(0)), saved.seed);
    while (next()) again.drainEvents();
    expect(again.state).toMatchObject({ tick: sim.state.tick, vows: ['soulless', 'hunted'], stats: sim.state.stats });
    kept.set(slots[0], JSON.stringify({ ...saved, rules: 'f3ea2280a1eac9da' }));
    expect(checkpoint(TODAY)).toBeNull();
  });
});

it('ends every run sooner than none, but not at once', () => {
  const far = (vows: readonly OathId[]) => [1, 2, 3, 4].reduce((sum, seed) => sum + playRun({ seed, vows, skill: { reaction: 0.1, awareness: 1 }, inspect: false, maxSeconds: 5400 }).wave, 0) / 4;
  const [none, all] = [far([]), far(OATH_ORDER)];
  expect(all).toBeLessThan(none);
  expect(all).toBeGreaterThan(5);
}, 120_000);

describe('on the page', () => {
  beforeAll(async () => void (await load('en')));
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
    hud.set(INITIAL_HUD);
    Object.assign(flags, { ordeal: true, tower_classes: true });
  });
  afterEach(() => {
    Object.assign(flags, DEFAULTS);
    vi.unstubAllGlobals();
  });
  const show = (patch: Partial<HudState>) => act(async () => hud.set(patch));
  const told = () => {
    const said: unknown[][] = [];
    return { said, game: new Proxy({}, { get: (_, name) => (...args: unknown[]) => void said.push([name, ...args]) }) as GameCommands };
  };

  it('opens behind floor 25, whoever has got there, here or on the account', () => {
    const run = (wave: number) => ({ wave, points: 100 * wave, time: 60 * wave });
    const off: TowerState = { state: 'off' };
    const kept = (profile: object) => ({ state: 'kept', profile: { record: null, proven: null, callings: {}, ...profile } }) as unknown as TowerState;
    expect([opensVows({}, off), opensVows({ sword: run(25) }, off), opensVows({ sword: run(26) }, off), opensVows({ sword: run(3), seal: run(26) }, off)]).toEqual([false, false, true, true]);
    expect([kept({}), kept({ record: run(25) }), kept({ record: run(30) }), kept({ proven: run(27) }), kept({ callings: { fist: { record: run(26), proven: null } } })].map((tower) => opensVows({}, tower))).toEqual([false, false, true, true, true]);
  });

  it('keeps what he has sworn for the next run, and only with the switch', () => {
    expect(readVows()).toEqual([]);
    writeVows(['frail', 'soulless']);
    expect(readVows()).toEqual(['soulless', 'frail']);
    localStorage.setItem('hon-kiem.vows', 'archer-hunted');
    expect(readVows()).toEqual(['hunted']);
    Object.assign(flags, { ordeal: false });
    expect(readVows()).toEqual([]);
    Object.assign(flags, { ordeal: true });
    writeVows([]);
    expect(localStorage.getItem('hon-kiem.vows')).toBeNull();
    expect([turned([], 'hunted'), turned(['hunted'], 'soulless'), turned(OATH_ORDER, 'frail')]).toEqual([['hunted'], ['soulless', 'hunted'], ['soulless', 'hunted']]);
  });

  it('is one press away, shut with the way to open it until then', async () => {
    const { game, said } = told();
    const page = await stage(() => h(VowsButton, { game }));
    expect(page.text().trim()).toBe('Tribulation pass floor 25 first');
    await page.press('Tribulation pass floor 25 first');
    expect(said).toEqual([['showVows', true]]);
    await show({ vowsOpen: true });
    expect(page.text().trim()).toBe('Tribulation hard rules');
    await show({ vows: ['frail', 'hunted'] });
    expect(page.text().trim()).toBe('Tribulation 2 rules');
    await page.leave();
    Object.assign(flags, { ordeal: false });
    const none = await stage(() => h(VowsButton, { game }));
    expect(none.text()).toBe('');
    await none.leave();
  });

  it('has a sheet that takes each rule with one press, says what counts, and leads into the Tower', async () => {
    const { game, said } = told();
    const page = await stage(() => h(Vows, { game, open: true, touch: true }));
    expect(page.text()).toContain('Opens once you have passed floor 25');
    expect(page.each('BUTTON').map((one) => page.text(one).trim()).at(-1)).toBe('Back');
    await show({ vowsOpen: true, vows: ['frail'], takesSworn: false });
    expect(page.text()).toContain('It has leaderboards of its own');
    expect(page.text()).toContain('no boards for Tribulation yet');
    /** Each of them says all that there is to know about it. */
    const rule = (name: string) => page.press(page.each('BUTTON').map((one) => page.text(one)).find((said) => said.startsWith(name))!);
    await rule('Tuyệt Hồn');
    await rule('Khinh Sinh');
    await page.press('Enter the Tower');
    expect(said).toEqual([['swear', ['soulless', 'frail']], ['swear', []], ['start']]);
    await show({ takesSworn: true });
    expect(page.text()).not.toContain('yet');
    await page.press('Its leaderboards');
    expect(said.slice(3)).toEqual([['showVows', false], ['openLadder', 'sworn-1']]);
    await page.leave();
  });

  it('begins with Enter from anywhere on the sheet, also after a rule was taken with the mouse', async () => {
    const { game, said } = told();
    let open = false;
    const page = await stage(() => h(Vows, { game, open, touch: false }));
    const heard = new Set<(event: object) => void>();
    vi.stubGlobal('HTMLButtonElement', class {});
    vi.stubGlobal('addEventListener', (kind: string, listener: (event: object) => void) => kind === 'keydown' && heard.add(listener));
    await show({ vowsOpen: true });
    open = true;
    await page.again();
    const primary = document.activeElement!, click = vi.fn();
    Object.assign(primary, { click });
    const press = (event: object) => act(async () => heard.forEach((hear) => hear({ target: {}, ...event })));
    /** Of the mouse, or of a key, for which the browser makes a click as well. */
    const take = (detail: number) => {
      const [rule] = page.each('BUTTON'), rules = rule.parentNode!;
      rule.focus();
      const props = Object.entries(rules).find(([key]) => key.startsWith('__reactProps$'))![1] as { onClick(event: object): void };
      props.onClick({ detail });
      return document.activeElement === (rule as unknown);
    };
    expect([take(1), document.activeElement === primary, take(0)]).toEqual([false, true, true]);
    await press({ key: 'Enter' });
    expect(click).toHaveBeenCalledOnce();
    // A key still held from before, and a button that has the focus, which answers by itself.
    await press({ key: 'Enter', repeat: true });
    await press({ key: 'Enter', target: new HTMLButtonElement() });
    expect(click).toHaveBeenCalledOnce();
    await press({ key: 'Escape' });
    expect(said).toEqual([['showVows', false]]);
    await page.leave();
  });

  it('stands where the oath stands during a run, and is said when the board needs a new page', async () => {
    const page = await stage(() => h('div', null, h(Gifts, { named: true }), h(Outdated, { className: 'x' })));
    expect(page.text()).toBe('');
    await show({ sworn: ['frail'], oath: 'hunted', renewed: true });
    for (const words of ['Khinh Sinh', 'Half your health is gone', 'Foes are quicker and hit harder']) expect(page.text()).toContain(words);
    expect(page.text()).not.toContain('Tribulation runs');
    await show({ vowsOpen: true, vows: ['frail'] });
    expect(page.text()).toContain('Tribulation runs reach the leaderboard only with that one.');
    await page.leave();
  });

  it('has its boards beside the others, for one, two and three rules, where the server keeps them', async () => {
    const { game, said } = told();
    const page = await stage(() => h(Ladder, { game, open: true, touch: true }));
    expect(page.text()).not.toContain('Tribulation');
    await show({ takesSworn: true, taken: ['sword', 'fist'], vowsOpen: true, vows: ['frail', 'hunted'] });
    await page.press('Tribulation');
    expect(said).toEqual([['openLadder', 'sworn-2']]);
    await show({ ladder: { span: 'sworn-2', calling: null, state: 'ready', board: null, opened: 1 } });
    expect(page.text()).toContain('Nobody has set out with 2 rules yet');
    await page.press('3 rules');
    expect(said.at(-1)).toEqual(['openLadder', 'sworn-3']);
    // Of each number of rules there is one for each calling as well, as of the usual ones.
    const pressed = () => page.each('BUTTON').filter((one) => one.attributes['aria-pressed'] === 'true').map((one) => page.text(one).trim());
    expect(pressed()).toEqual(['Tribulation', '2 rules', 'Everybody']);
    await page.press('Brawler');
    expect(said.at(-1)).toEqual(['turnLadder', 'fist']);
    await show({ ladder: { span: 'sworn-2', calling: 'fist', state: 'ready', board: null, opened: 2 } });
    expect(pressed()).toEqual(['Tribulation', '2 rules', 'Brawler']);
    expect(page.text()).toContain('No Brawler has set out with 2 rules yet');
    // The server of the release before has them for everybody alone.
    await show({ swornMixed: true, ladder: { span: 'sworn-2', calling: null, state: 'ready', board: null, opened: 3 } });
    expect([page.button('Everybody'), page.button('3 rules')]).toEqual([undefined, expect.anything()]);
    await show({ ladder: { span: 'all', calling: null, state: 'ready', board: null, opened: 4 } });
    expect(page.button('Everybody')).toBeDefined();
    await page.leave();
  });

  it('tells his place among his own calling first, and then among everybody', async () => {
    const { game } = told();
    const page = await stage(() => h(Signature, { game }));
    const place = (place: number, total: number) => ({ place, total }), none = place(0, 40);
    const own = { calling: 'fist', ...place(2, 11) } as const;
    const placed = (sworn: Standing['sworn']) => show({ entry: { state: 'placed', run: 'x', standing: { state: 'placed', all: none, week: none, ahead: null, sworn } } });
    await placed({ rules: 2, ...place(7, 30), own });
    expect(page.text()).toContain('As a Brawler: 2nd of 11 players in Tribulation with 2 rules' + 'All classes: 7th of 30 players');
    // From the server of the release before.
    await placed({ rules: 1, ...place(7, 30) });
    expect(page.text()).toContain('7th of 30 players in Tribulation with 1 rule');
    expect(page.text()).not.toContain('All classes');
    Object.assign(flags, { tower_classes: false });
    await placed({ rules: 2, ...place(7, 30), own });
    expect(page.text()).not.toContain('Brawler');
    await page.leave();
  });
});
