/** The character of the open world where the lobby and the tower only show it, and what of a save waits in the lobby. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flags } from '../src/flags';
import { load, speakers } from '../src/i18n';
import { GEAR } from '../src/game/schoolBuild';
import type { Session, Traveler } from '../src/net/account';
import type { TowerState } from '../src/net/tower';
import { blankProfile, ROOM } from '../src/tower/profile';
import { Lobby } from '../src/ui/lobby/Lobby';
import { figuresOf } from '../src/ui/parts/Carried';
import { hud, INITIAL_HUD, type GameCommands, type HudState } from '../src/ui/store';
import { CharacterPage } from '../src/ui/tower/CharacterPage';
import { callings } from '../src/world/callings';
import { VERSION } from '../src/world/protocol';
import { voice } from '../src/world/voice';
import { stage } from './world/stage';

const switches = vi.hoisted(() => ({ on: true }));
vi.mock('../src/flags', async (known) => {
  const all = await known<object>();
  return Object.defineProperty({ ...all }, 'accountTower', { get: () => switches.on, enumerable: true });
});

const carried = { weapon: { model: 'sun', level: 3 }, charm: { model: 'coal', level: 0 }, ash: 1240, coins: 86, might: 912 } as NonNullable<Traveler['carried']>;
const who = { name: 'Sương', xp: 14860, area: 'shore', calling: 'fist', passed: 1, carried } as Traveler;
const session = (fighter?: Traveler, more: Partial<Session> = {}) =>
  ({ v: VERSION, invite: false, name: fighter?.name ?? null, linked: true, account: { codes: 8 }, callings: ['sword'], provider: 'Google', arena: true, fighter, ...more }) as Session;

const asked: string[] = [];
let unasked = true;
/** `ownCalling` only passes on what his fighter is, which no page here does more than show. */
const say = (name: string | symbol, given: unknown[]) => void (name !== 'ownCalling' && asked.push([name, ...given].join(' ')));
const game = new Proxy({}, { get: (_, name) => (name === 'tower' ? { unasked } : (...given: unknown[]) => say(name, given)) }) as GameCommands;
const answers = (reply: Session | null) => vi.stubGlobal('fetch', async () => (reply ? { ok: true, json: async () => reply } : { ok: false, status: 503 }));

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
beforeEach(() => {
  hud.set(INITIAL_HUD);
  asked.length = 0;
  unasked = true;
  switches.on = true;
  Object.assign(flags, { hub: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.assign(flags, { hub: false });
});

const lobby = async (reply: Session | null, patch: Partial<HudState> = {}) => {
  answers(reply);
  hud.set(patch);
  const page = await stage(() => h(Lobby, { game, open: true, touch: false, join: vi.fn(), entry: vi.fn() }));
  const choose = (mode: string) => page.press(page.text(page.each('BUTTON').find((one) => one.attributes.class === 'lobby__mode' && page.text(one).startsWith(mode))!));
  return { ...page, choose };
};
const STANDARD = 'The Tower has standard power.';

describe('the gear', () => {
  it('has the names of the open world in every class, and the same names with a meaning in English', () => {
    const names = { reed: 'Kiếm trúc', sun: 'Nhật kiếm', mist: 'Vũ kiếm', cord: 'Dây buộc', coal: 'Bùa lửa', pearl: 'Ngọc trai' };
    const { cord, reed } = { cord: 'cord', reed: 'reed' } as const;
    for (const calling of callings)
      for (const model of Object.keys(names) as (keyof typeof names)[]) {
        const weapon = GEAR[model].slot === 'weapon';
        const wears = { ...who, calling, carried: { ...carried, weapon: { model: weapon ? model : reed, level: 2 }, charm: { model: weapon ? cord : model, level: 0 } } };
        const [vi, en] = (['vi', 'en'] as const).map((language) => figuresOf(speakers[language], wears)[weapon ? 1 : 2][1]);
        const name = weapon ? voice(calling)(names[model]) : names[model];
        expect(vi.toLowerCase(), `${calling} ${model}`).toBe((name + (weapon ? ' +2' : '')).toLowerCase());
        expect(en.startsWith(vi), `${calling} ${model}`).toBe(true);
        expect(en).toMatch(/ \([A-Z][a-z ]+\)$/);
      }
  });

  it('leaves out what the server does not count', () => {
    const { might: _, coins: __, ...bare } = carried;
    expect(figuresOf(speakers.en, { ...who, carried: bare }).map(([name]) => name)).toEqual(['Weapon', 'Charm', 'Ash']);
    expect(figuresOf(speakers.en, who)).toEqual([
      ['Might', '912'],
      ['Weapon', 'Nhật quyền +3 (Sun fists)'],
      ['Charm', 'Bùa lửa (Fire charm)'],
      ['Coins', '86'],
      ['Ash', '1,240'],
    ]);
  });
});

describe('the character of the open world', () => {
  it('stands in the lobby at both modes that it counts in, with the line that says so', async () => {
    const page = await lobby(session(who));
    expect(page.text()).not.toContain('Nhật quyền');
    for (const mode of ['Open World', 'Arena']) {
      await page.choose(mode);
      const box = page.text(page.find('lobby__box')!);
      for (const said of ['912', 'Nhật quyền +3', '1,240', STANDARD]) expect(box).toContain(said);
    }
    await page.leave();
  });

  it('is on the page of the character, before a run and in one, and only to be read', async () => {
    answers(session(who));
    for (const place of ['title', 'run', 'over'] as const) {
      const page = await stage(() => h(CharacterPage, { place }));
      const text = page.text();
      for (const said of ['Your Open World character', 'Sương', '912', '86', STANDARD]) expect(text).toContain(said);
      expect(page.each('BUTTON')).toEqual([]);
      await page.leave();
    }
  });

  it.each([
    ['nobody has signed in', session(undefined, { account: null })],
    ['the account has no character', session()],
    ['the server keeps no Tower', session({ ...who, carried: undefined })],
  ])('leaves no empty frame behind when %s', async (_, reply) => {
    // What the lobby was told last is forgotten first.
    const before = await lobby(reply);
    await before.leave();
    const page = await stage(() => h(CharacterPage, { place: 'title' }));
    expect(page.text()).not.toMatch(/Your Open World character|standard power/);
    await page.leave();
  });

  it('is nowhere while the switch is off', async () => {
    switches.on = false;
    const page = await lobby(session(who));
    await page.choose('Open World');
    expect(page.text()).not.toMatch(/Nhật quyền|standard power/);
    await page.leave();
    const own = await stage(() => h(CharacterPage, { place: 'title' }));
    expect(own.text()).not.toContain('Your Open World character');
    await own.leave();
  });
});

describe('a save that waits for a word, in the lobby', () => {
  const offer = { state: 'offer', here: blankProfile(), there: blankProfile(), both: blankProfile(), crowded: null, other: false } as TowerState;
  const line = 'Add your Tower progress';

  it('opens once by itself, and is a line there from then on', async () => {
    const page = await lobby(session(who), { tower: offer });
    expect(asked).toEqual(['openPage saves']);
    await page.press(line);
    expect(asked).toEqual(['openPage saves', 'openPage saves']);
    await page.leave();
    asked.length = 0;
    unasked = false;
    const again = await lobby(session(who), { tower: offer });
    expect(asked).toEqual([]);
    expect(again.button(line)).toBeDefined();
    await again.leave();
  });

  it('does not come between somebody and what he has begun', async () => {
    const page = await lobby(session(who));
    await page.choose('Open World');
    await act(async () => hud.set({ tower: offer }));
    expect(asked).toEqual([]);
    await page.choose('Infinite Tower');
    expect(asked).toEqual([]);
    expect(page.button(line)).toBeDefined();
    await page.leave();
    // Another page lies over the lobby.
    const covered = await lobby(session(who), { tower: offer, settingsOpen: true });
    expect(asked).toEqual([]);
    await covered.leave();
  });

  it('says the other two things that he has to see to, and nothing when all is well', async () => {
    const build = { name: 'x', blade: 'slash', formation: 'peacock', attempts: 1, best: 1, parries: 0 };
    const crowded = { builds: Array.from({ length: ROOM.builds + 1 }, () => build), presets: [] };
    const states: [TowerState, string | null][] = [
      [{ state: 'full' }, 'No room for Tower progress'],
      [{ state: 'kept', profile: blankProfile(), crowded, waiting: null, imports: [] } as unknown as TowerState, 'Choose which builds stay'],
      [{ state: 'kept', profile: blankProfile(), crowded: null, waiting: null, imports: [] } as unknown as TowerState, null],
      [{ state: 'away' }, null],
      [{ state: 'off' }, null],
    ];
    for (const [tower, said] of states) {
      const page = await lobby(session(who), { tower });
      if (said) expect(page.button(said)).toBeDefined();
      else expect(page.find('lobby__saves')).toBeUndefined();
      expect(asked).toEqual([]);
      await page.leave();
    }
  });
});
