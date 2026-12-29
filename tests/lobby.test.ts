/** The lobby: which way leads on for whom, what it says about it, and that the tower needs none of it. */
import { createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { load } from '../src/i18n';
import type { Session } from '../src/net/account';
import { arenaDoor, newcomerOf, stageOf, worldDoor, type Known } from '../src/ui/lobby/doors';
import type { LobbyProps } from '../src/ui/lobby/Lobby';
import { Title } from '../src/ui/screens/Title';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { hud, INITIAL_HUD, type GameCommands } from '../src/ui/store';
import { VERSION } from '../src/world/protocol';
import { stage } from './world/stage';

const session = (more: Partial<Session> = {}) => ({ v: VERSION, invite: false, name: null, callings: ['sword', 'fist', 'seal'], provider: 'Google', ...more }) as Session;
const fighter = { name: 'Sương', rank: '', xp: 14860, area: 'shore', calling: 'sword', passed: 1 } as const;
const owner = session({ name: 'Sương', linked: true, account: { codes: 8 } as Session['account'], fighter });
const guest = session({ account: null });

beforeAll(async () => void (await load('en')));
beforeEach(() => {
  hud.set(INITIAL_HUD);
  Object.assign(flags, { hub: true });
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', undefined);
});
afterEach(() => {
  Object.assign(flags, DEFAULTS);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // What the lobby was told last, and the mode played last, belong to one page.
  vi.resetModules();
});

describe('the way on', () => {
  const here = (more: Session): Known => ({ reach: 'here', session: more });

  it.each([
    ['somebody with an account', owner, 'open', 'open'],
    ['a character without one', session({ name: 'Lan', account: null, linked: false }), 'open', 'link'],
    ['a guest', guest, 'sign', 'sign'],
    ['a guest where nobody can sign in', session({ account: null, provider: undefined }), 'make', 'make'],
    ['an account without a character', session({ account: { codes: 0 } as Session['account'] }), 'make', 'make'],
    ['nobody, where accounts are closed', session(), 'make', 'make'],
    ['a character that is to be deleted', { ...owner, leaving: 1 }, 'look', 'look'],
    ['a character that has moved', { ...owner, moved: {} as Session['moved'] }, 'look', 'look'],
  ])('for %s', (_, who, world, arena) => {
    expect(worldDoor(here(who))).toBe(world);
    expect(arenaDoor(here(who))).toBe(arena);
  });

  it('is shut while nobody answers, whoever was here before', () => {
    for (const reach of ['asking', 'closed', 'away', 'old'] as const) {
      expect(worldDoor({ reach, session: owner })).toBe(reach);
      expect(arenaDoor({ reach, session: owner })).toBe(reach);
    }
  });

  it('offers a class only to somebody without a character', () => {
    expect(newcomerOf(session())).toEqual({ callings: ['sword', 'fist', 'seal'], invite: false, confirm: false });
    expect(newcomerOf(owner)).toBeUndefined();
    expect(newcomerOf(session({ callings: undefined }))).toBeUndefined();
  });

  it('knows no stage where the server keeps no realms', () => {
    expect(stageOf(fighter)).toMatchObject({ rank: 3, phase: 1 });
    expect(stageOf({ ...fighter, passed: undefined })).toBeUndefined();
  });
});

type Reply = Session | 'off' | number;
/** Draws the lobby over a server that answers like this. What the game was asked to do is in `asked`, what the server was in `sent`. */
async function lobby(reply: Reply, { world = true, touch = false, ...patch }: { world?: boolean; touch?: boolean } & Partial<typeof INITIAL_HUD> = {}) {
  hud.set(patch);
  const asked: string[] = [];
  const sent: unknown[] = [];
  const now = { reply };
  const post = { ok: true, status: 200, data: {} as object };
  vi.stubGlobal('fetch', async (_: string, { body }: RequestInit = {}) => {
    sent.push(body ? JSON.parse(String(body)) : 'who');
    if (now.reply === 'off') throw new TypeError('Failed to fetch');
    if (typeof now.reply === 'number') return { ok: false, status: now.reply };
    return body ? { ok: post.ok, status: post.status, json: async () => post.data } : { ok: true, json: async () => now.reply };
  });
  const game = new Proxy({}, { get: (_, name) => (...given: unknown[]) => void asked.push([name, ...given].join(' ')) }) as GameCommands;
  const join = vi.fn<NonNullable<LobbyProps['join']>>();
  const entry = vi.fn();
  // It is loaded anew each time, with the store and the switches that it is drawn with.
  const [{ Lobby }, fresh, words, switches] = await Promise.all([import('../src/ui/lobby/Lobby'), import('../src/ui/store'), import('../src/i18n'), import('../src/flags')]);
  Object.assign(switches.flags, flags);
  fresh.hud.set({ ...hud.get() });
  await words.load('en');
  const page = await stage(() => h(Lobby, { game, open: true, touch, ...(world ? { join, entry } : {}) }));
  const mode = (name: string) => page.each('BUTTON').find((b) => (b.attributes.class ?? '') === 'lobby__mode' && b.textContent!.startsWith(name));
  const choose = (name: string) => page.press(mode(name)!.textContent!);
  return { ...page, asked, sent, now, post, join, entry, mode, choose, who: () => page.text(page.find('lobby__corner')!) };
}

describe('the tower', () => {
  it('is entered with one press, and nobody is asked for anything in a build without the open world', async () => {
    const page = await lobby('off', { world: false });
    expect(page.sent).toEqual([]);
    expect(page.each('LI')).toHaveLength(1);
    expect(page.who()).toBe('');
    expect(page.text(page.find('lobby__groups')!)).not.toContain('Company');
    await page.press('Enter the TowerEnter');
    expect(page.asked).toEqual(['start']);
  });

  it.each(['off', 503, session({ closed: true })] as Reply[])('says and does the same whatever the server does (%s)', async (reply) => {
    const page = await lobby(reply);
    expect(page.mode('Infinite Tower')!.textContent).toBe('Infinite TowerAlone against floor after floor');
    expect(page.mode('Infinite Tower')!.attributes['data-shut']).toBeUndefined();
    expect(page.text(page.find('lobby__box')!)).not.toMatch(/server|connection|account|sign/i);
    await page.press('Enter the TowerEnter');
    expect(page.asked).toEqual(['start']);
  });

  it('keeps the arms, the season, the trial of the day and the best floor', async () => {
    const kept = { time: 1, unscathed: true };
    const duels = { husk: kept, wisp: kept, kasa: kept } as never;
    const page = await lobby('off', { best: { wave: 17, points: 1, time: 1 }, duels, biome: 'autumn' as never });
    expect(page.mode('Infinite Tower')!.textContent).toContain('Best: floor 17');
    await page.press('Cô Sơn');
    await page.press('Trial of the day new every day');
    expect(page.asked).toEqual(['setArms stone', 'openLadder day']);
    const seasons = page.each('BUTTON').filter((b) => /Spring|Summer|Autumn|Winter/.test(b.attributes['aria-label'] ?? ''));
    expect(seasons).toHaveLength(4);
  });

  it('shows no choice of arms before there is one', async () => {
    const page = await lobby('off');
    expect(page.find('lobby__arms')).toBeUndefined();
  });
});

describe('the open world', () => {
  it('shows where he stands, and the second press goes straight in', async () => {
    const page = await lobby(owner);
    await page.choose('Open World');
    expect(page.text(page.find('lobby__standing')!)).toMatch(/^Standing atBến Đèn.*Next/);
    await page.press('Enter the worldEnter');
    expect(page.sent).toEqual(['who', { action: 'continue' }]);
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, false);
  });

  it('leads to the entry when the session is over', async () => {
    const page = await lobby(owner);
    page.post.ok = false;
    await page.choose('Open World');
    await page.press('Enter the worldEnter');
    expect(page.join).not.toHaveBeenCalled();
    expect(page.entry).toHaveBeenCalledOnce();
  });

  it('says why the line went dead, and asks again', async () => {
    const page = await lobby(owner);
    await page.choose('Open World');
    page.now.reply = 'off';
    await page.press('Enter the worldEnter');
    expect(page.join).not.toHaveBeenCalled();
    expect(page.mode('Open World')!.textContent).toBe('Open WorldNeeds a connection');
    expect(page.text(page.find('lobby__told')!)).toMatch(/^Cannot reach the server. Trying again in \d+ seconds/);
    expect(page.text()).not.toContain('did not answer');
  });

  it('asks again by itself, later each time, and then opens', async () => {
    const page = await lobby('off');
    await page.choose('Open World');
    const wait = async (seconds: number) => {
      for (let second = 0; second < seconds; second++) await page.pass(1000);
    };
    await wait(9);
    expect(page.sent).toHaveLength(1);
    await wait(1);
    expect(page.sent).toHaveLength(2);
    page.now.reply = owner;
    await wait(19);
    expect(page.sent).toHaveLength(2);
    await wait(1);
    expect(page.mode('Open World')!.textContent).toBe('Open WorldBến Đèn, among other players');
  });

  it('offers a guest to sign in, a recovery code, or neither', async () => {
    const page = await lobby(guest);
    expect(page.who()).toMatch(/^GuestSign in/);
    await page.choose('Open World');
    await page.press('Use a recovery code');
    expect(page.entry).toHaveBeenLastCalledWith(true);
    await page.press('Play without an account');
    expect(page.join).toHaveBeenCalledExactlyOnceWith({ callings: ['sword', 'fist', 'seal'], invite: false, confirm: false });
    page.post.data = { url: 'https://provider.test/' };
    const assign = vi.fn();
    vi.stubGlobal('location', { assign });
    await page.press('Sign in with Google');
    expect(page.sent.at(-1)).toEqual({ action: 'signin' });
    expect(assign).toHaveBeenCalledWith('https://provider.test/');
  });

  it('says there why nobody could sign in, also to whoever began at the tower', async () => {
    const page = await lobby(guest);
    page.post.data = { error: 'Too many tries' };
    await page.press('Sign in to keep your progressSign in');
    expect(page.mode('Open World')!.attributes['aria-pressed']).toBe('true');
    expect(page.text(page.find('lobby__box')!)).toMatch(/Too many tries$/);
  });

  it('says nothing about signing in while the server keeps accounts closed', async () => {
    const page = await lobby(session());
    expect(page.who()).toBe('');
    await page.choose('Open World');
    expect(page.text()).not.toMatch(/sign|account|guest/i);
  });

  it('is where the group of company leads', async () => {
    const page = await lobby(owner);
    await page.press('HCompany');
    expect(page.mode('Open World')!.attributes['aria-pressed']).toBe('true');
    expect(page.text(page.find('lobby__box')!)).toContain('Your party, friends and guild');
  });
});

describe('the arena', () => {
  it('is not shown before the server has it', async () => {
    const page = await lobby(owner);
    expect(page.mode('Arena')).toBeUndefined();
    expect(page.text()).not.toContain('Arena');
  });

  it('is entered with the character of the open world', async () => {
    const page = await lobby({ ...owner, arena: true });
    await page.choose('Arena');
    await page.press('Enter the ArenaEnter');
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, true);
  });

  it('says in one line what is missing', async () => {
    const without = await lobby({ ...guest, arena: true });
    expect(without.mode('Arena')!.textContent).toBe('ArenaNeeds a character from the Open World');
    await without.choose('Arena');
    expect(without.button('Use a recovery code')).toBeDefined();
    expect(without.button('Play without an account')).toBeUndefined();
    await without.leave();
    vi.resetModules();
    const unlinked = await lobby(session({ name: 'Lan', account: null, linked: false, arena: true }));
    expect(unlinked.mode('Arena')!.textContent).toBe('ArenaNeeds a character with an account');
    await unlinked.choose('Arena');
    await unlinked.press('Sign in with Google');
    expect(unlinked.sent.at(-1)).toEqual({ action: 'link' });
  });
});

describe('what the title offered by itself', () => {
  const asked: string[] = [];
  const game = new Proxy({}, { get: (_, name) => (...given: unknown[]) => void asked.push([name, ...given].join(' ')) }) as GameCommands;
  beforeEach(() => void (asked.length = 0));

  it.each([
    ['records', 'Book of souls', 'openRecord'],
    ['records', 'Leaderboard', 'openLadder all'],
    ['records', 'Trial of the day', 'openLadder day'],
    ['arts', 'Sandbox', 'showSandbox true'],
  ] as const)('stands on the page of %s: %s', async (at, name, command) => {
    hud.set({ screen: 'title', settingsOpen: true, trail: [{ id: 1, page: at, top: 0 }] });
    const page = await stage(() => h(TowerHub, { game, open: true, touch: false, linger: 0 }));
    const label = page.each('BUTTON').find((b) => b.textContent!.startsWith(name))!.textContent!;
    await page.press(label);
    expect(asked).toEqual(['closeSettings', command]);
    await page.leave();
  });

  it('is on the title itself while the switch is off', async () => {
    Object.assign(flags, { hub: false });
    hud.set({ screen: 'title' });
    const page = await stage(() => h(Title, { game, open: true, touch: false }));
    expect(page.find('title')).toBeDefined();
    expect(page.find('lobby')).toBeUndefined();
    await page.press('Infinite TowerEnter');
    expect(asked).toEqual(['start']);
    await page.leave();
  });
});
