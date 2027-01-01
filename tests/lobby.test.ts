/** The lobby: which way leads on for whom, what it says about it, and that the tower needs none of it. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { load } from '../src/i18n';
import type { Company, Session } from '../src/net/account';
import { arenaDoor, newcomerOf, stageOf, streamOf, worldDoor, worthALook, type Known } from '../src/ui/lobby/doors';
import type { LobbyProps } from '../src/ui/lobby/Lobby';
import { Title } from '../src/ui/screens/Title';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { hud, INITIAL_HUD, type GameCommands } from '../src/ui/store';
import { FORMER, VERSION } from '../src/world/protocol';
import type { Ladder } from '../src/world/ranks';
import { stage } from './world/stage';

const session = (more: Partial<Session> = {}) => ({ v: VERSION, invite: false, name: null, callings: ['sword', 'fist', 'seal'], provider: 'Google', ...more }) as Session;
const fighter = { name: 'Sương', rank: '', xp: 14860, area: 'shore', calling: 'sword', body: 'female', passed: 1 } as const;
const owner = session({ name: 'Sương', linked: true, account: { codes: 8 } as Session['account'], fighter });
const guest = session({ account: null });

beforeAll(async () => void (await load('en')));
beforeEach(() => {
  hud.set(INITIAL_HUD);
  Object.assign(flags, { hub: true, tower_classes: true });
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
    ['a character made for the arena alone', { ...owner, arenaOnly: true }, 'code', 'open'],
    ['a character that is to be deleted', { ...owner, leaving: 1 }, 'look', 'look'],
    ['a character that has moved', { ...owner, moved: {} as Session['moved'] }, 'look', 'look'],
    ['a character whose account was just recovered', { ...owner, account: { codes: 3, until: 1 } }, 'open', 'open'],
    ['a character whose account has no codes any more', { ...owner, account: { codes: 0, due: true } }, 'open', 'open'],
    ['an account without a character that was just recovered', session({ account: { codes: 3, until: 1 } }), 'look', 'look'],
  ])('for %s', (_, who, world, arena) => {
    expect(worldDoor(here(who))).toBe(world);
    expect(arenaDoor(here(who))).toBe(arena);
  });

  it('has two ways into the arena where an account is enough, and only one of them takes a fighter of the open world', () => {
    const only = { ...owner, arenaOnly: true, even: true };
    expect((['even', 'own'] as const).map((of) => arenaDoor(here(only), of))).toEqual(['open', 'code']);
    // Before that there is one way, and it does not ask.
    expect(arenaDoor(here({ ...only, even: undefined }), 'own')).toBe('open');
    for (const of of ['even', 'own'] as const) expect([{ ...owner, even: true }, { ...guest, even: true }].map((who) => arenaDoor(here(who), of))).toEqual(['open', 'sign']);
    expect([owner, only, guest].map(streamOf)).toEqual(['own', 'even', 'even']);
  });

  it('leads past what is only worth a look', () => {
    expect([owner, { ...owner, account: { codes: 3, until: 1 } }, { ...owner, account: { codes: 0, due: true } }].map(worthALook)).toEqual([false, true, true]);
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

  it('asks nobody with an account for an invitation into the arena, where that is enough', () => {
    const bare = session({ invite: true, account: { codes: 0 } as Session['account'] }),
      callings = ['sword', 'fist', 'seal'];
    expect(newcomerOf({ ...bare, even: true }, true)).toEqual({ callings, invite: false, confirm: false, arena: true });
    // Into the open world it takes one all the same, and so it does where the arena is not open like that, or without an account.
    for (const [who, arena] of [[{ ...bare, even: true }, false], [bare, true], [{ ...bare, account: null, even: true }, true]] as const)
      expect(newcomerOf(who, arena)).toEqual({ callings, invite: true, confirm: false });
  });

  it('knows no stage where the server keeps no realms', () => {
    expect(stageOf(fighter)).toMatchObject({ rank: 3, phase: 1 });
    expect(stageOf({ ...fighter, passed: undefined })).toBeUndefined();
  });
});

type Reply = Session | 'off' | number;
/** Whether he has come to the Tower by the gate at Bến Đèn, and has chosen in there to go back. */
type Gate = 'came' | 'leaving';
/** Draws the lobby over a server that answers like this. What the game was asked to do is in `asked`, what the server was in `sent`. */
async function lobby(reply: Reply, { world = true, touch = false, passed, ...patch }: { world?: boolean; touch?: boolean; passed?: Gate } & Partial<typeof INITIAL_HUD> = {}) {
  hud.set(patch);
  const asked: string[] = [];
  const sent: unknown[] = [];
  const now = { reply, friends: undefined as Company | undefined, waiting: undefined as Record<Ladder, number> | undefined };
  /** `line`: what the answer waits for. `torn`: something answers that is not the server. */
  const post = { ok: true, status: 200, data: {} as object, line: undefined as Promise<void> | undefined, torn: false };
  vi.stubGlobal('fetch', async (path: string, { body }: RequestInit = {}) => {
    if (path === '/world/waiting') return { ok: !!now.waiting, status: now.waiting ? 200 : 404, json: async () => now.waiting };
    if (path === '/world/friends') return { ok: !!now.friends, status: now.friends ? 200 : 503, json: async () => now.friends };
    sent.push(body ? JSON.parse(String(body)) : 'who');
    if (now.reply === 'off') throw new TypeError('Failed to fetch');
    if (typeof now.reply === 'number') return { ok: false, status: now.reply };
    if (!body) return { ok: true, json: async () => now.reply };
    await post.line;
    return {
      ok: post.ok,
      status: post.status,
      json: async () => {
        if (post.torn) throw new SyntaxError('Unexpected token <');
        return post.data;
      },
    };
  });
  const game = new Proxy({}, { get: (_, name) => (...given: unknown[]) => void asked.push([name, ...given].join(' ')) }) as GameCommands;
  const join = vi.fn<NonNullable<LobbyProps['join']>>();
  const entry = vi.fn();
  // It is loaded anew each time, with the store and the switches that it is drawn with.
  const [{ Lobby }, fresh, words, switches] = await Promise.all([import('../src/ui/lobby/Lobby'), import('../src/ui/store'), import('../src/i18n'), import('../src/flags')]);
  Object.assign(switches.flags, flags);
  fresh.hud.set({ ...hud.get() });
  await words.load('en');
  const door = await import('../src/ui/towerGate');
  if (passed) door.comeByGate(true);
  if (passed === 'leaving') door.leaveByGate(game);
  const open = { now: true };
  const page = await stage(() => h(Lobby, { game, open: open.now, touch, ...(world ? { join, entry } : {}) }));
  const mode = (name: string) => page.each('BUTTON').find((b) => (b.attributes.class ?? '') === 'lobby__mode' && b.textContent!.startsWith(name));
  const choose = (name: string) => page.press(mode(name)!.textContent!);
  /** Holds the next answer back until the returned function is called. */
  const hold = () => {
    let answer!: () => void;
    post.line = new Promise((resolve) => (answer = resolve));
    return () => act(async () => answer());
  };
  // The choice of a language stands before him.
  const who = () => page.text(page.find('lobby__corner')!).replace(/^English/, '');
  return { ...page, asked, sent, now, post, hold, open, join, entry, mode, choose, who };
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
    expect(page.mode('Infinite Tower')!.textContent).toBe('Infinite TowerFour Crafts workshops start on floor 6');
    expect(page.mode('Infinite Tower')!.attributes['data-shut']).toBeUndefined();
    expect(page.text(page.find('lobby__box')!)).not.toMatch(/server|connection|account|sign/i);
    await page.press('Enter the TowerEnter');
    expect(page.asked).toEqual(['start']);
  });

  it('keeps the arms, the season, the trial of the day and the best floor', async () => {
    const kept = { time: 1, unscathed: true };
    const duels = { husk: kept, wisp: kept, kasa: kept } as never;
    const page = await lobby('off', { best: { wave: 17, points: 1, time: 1 }, duels, biome: 'autumn' as never });
    expect(page.mode('Infinite Tower')!.textContent).toBe('Infinite TowerFour Crafts workshops start on floor 6. Best: floor 17');
    await page.press('Cô Sơn');
    await page.press('Trial of the day new every day');
    expect(page.asked).toEqual(['setArms stone', 'openLadder day']);
    const seasons = page.each('BUTTON').filter((b) => /Spring|Summer|Autumn|Winter/.test(b.attributes['aria-label'] ?? ''));
    expect(seasons).toHaveLength(4);
  });

  it('brings the arms he chooses into sight, in a row that slides', async () => {
    const kept = { time: 1, unscathed: true };
    const page = await lobby('off', { duels: { husk: kept, wisp: kept, kasa: kept } as never });
    const seen: string[] = [];
    // Newer browsers answer with a promise, which React would take for the way to clean up.
    const scrolls = vi.spyOn(Object.getPrototypeOf(page.find('lobby__arms')), 'scrollIntoView').mockImplementation(function (this: unknown) {
      seen.push((this as { textContent: string }).textContent);
      return Promise.resolve();
    });
    const store = (await import('../src/ui/store')).hud;
    for (const arms of ['stone', 'moon', 'pair'] as const) await act(async () => store.set({ arms }));
    scrolls.mockRestore();
    expect(seen).toEqual(['Cô Sơn', 'Độc Nguyệt', 'Song Kiếm']);
  });

  it('shows no choice of arms before there is one', async () => {
    const page = await lobby('off');
    expect(page.find('lobby__arms')).toBeUndefined();
  });
});

describe('the gate at Bến Đèn', () => {
  it('is spoken of only to whoever has come by it, and takes nothing from the way into the Tower', async () => {
    const usual = await lobby(owner);
    expect(usual.text(usual.find('lobby__box')!)).not.toContain('Bến Đèn');
    vi.resetModules();
    const page = await lobby(owner, { passed: 'came' });
    expect(page.text(page.find('lobby__box')!)).toContain('Back to Bến Đèn where you stood');
    await page.press('Enter the TowerEnter');
    expect(page.asked).toEqual(['ownCalling sword female', 'start']);
    expect(page.sent).toEqual(['who']);
    expect(page.join).not.toHaveBeenCalled();
  });

  it('leads back with one press, into the open world and not into the arena', async () => {
    const page = await lobby({ ...owner, arena: true }, { passed: 'came' });
    await page.press('Back to Bến Đèn where you stood');
    expect(page.sent).toEqual(['who', { action: 'continue' }]);
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, false);
  });

  it('is gone through by itself, once, for whoever has chosen so in the Tower', async () => {
    const page = await lobby(owner, { passed: 'leaving' });
    await page.pass(10);
    expect(page.asked).toEqual(['toTitle', 'ownCalling sword female']);
    expect(page.sent).toEqual(['who', { action: 'continue' }]);
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, false);
  });

  it.each(['off', 503, { ...owner, leaving: 1 }] as Reply[])('leads to the card of the open world while there is no way in (%s)', async (reply) => {
    const page = await lobby(reply, { passed: 'leaving' });
    await page.pass(10);
    expect(page.join).not.toHaveBeenCalled();
    expect(page.mode('Open World')!.attributes['aria-pressed']).toBe('true');
    // From here on it is his choice again.
    page.now.reply = owner;
    await page.pass(60000);
    expect(page.sent).not.toContainEqual({ action: 'continue' });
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
    await page.press('Sign in');
    expect(page.mode('Open World')!.attributes['aria-pressed']).toBe('true');
    expect(page.text(page.find('lobby__box')!)).toMatch(/Too many tries$/);
  });

  it('says so there as well when what answered was not the server', async () => {
    const page = await lobby(guest);
    page.post.torn = true;
    await page.press('Sign in');
    expect(page.mode('Open World')!.attributes['aria-pressed']).toBe('true');
    expect(page.text(page.find('lobby__box')!)).toMatch(/The server did not answer. Try again.$/);
  });

  it('is open to a guest, who only has to sign in for more', async () => {
    const page = await lobby(guest);
    expect(page.mode('Open World')!.textContent).toBe('Open WorldSign in to have your character on every device');
    expect(page.mode('Open World')!.attributes['data-shut']).toBeUndefined();
  });

  it('lets somebody in whose account is worth a look, and says so beside the name', async () => {
    const page = await lobby({ ...owner, account: { codes: 3, until: Date.now() + 1e8 } });
    expect(page.who()).toBe('SươngCheck your account');
    await page.press('SươngCheck your account');
    expect(page.entry).toHaveBeenCalledOnce();
    await page.choose('Open World');
    await page.press('Enter the worldEnter');
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, false);
  });

  it.each([
    ['nobody', session({ account: null, provider: undefined }), ''],
    ['a character', session({ name: 'Lan', account: null, linked: false, provider: undefined }), 'Lan'],
    ['an account', session({ account: { codes: 8 } }), 'Signed inNo character yet'],
    ['a guest who is back from the provider', session({ account: null, pending: {} }), 'GuestCheck your account'],
  ])('says who is here: %s', async (_, who, said) => {
    expect((await lobby(who)).who()).toBe(said);
  });

  it('does not offer to keep a character that is to be deleted, but leads to where that is settled', async () => {
    const page = await lobby(session({ name: 'Lan', account: null, linked: false, leaving: Date.now() + 1e8 }));
    await page.press('LanWaiting to be deleted');
    expect(page.sent).toEqual(['who']);
    expect(page.entry).toHaveBeenCalledOnce();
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
    expect(page.text(page.find('lobby__box')!)).toContain('You team up and play with others');
  });
});

describe('friends', () => {
  const friend = { id: 'b', name: 'Liên', calling: 'seal', might: 1100, parts: [] } as Company['friends'][0];
  const board = async (friends?: Company['friends']) => {
    vi.stubEnv('VITE_WORLD', '1');
    const page = await lobby({ ...owner, arena: true });
    page.now.friends = friends && { might: 1000, friends };
    await page.choose('Arena');
    await page.press('Invite a friend');
    // The page is fetched, and then the friends.
    for (let i = 0; i < 100 && !page.find('lobby__invite'); i++) await act(async () => vi.dynamicImportSettled());
    await page.pass(0);
    return { ...page, said: () => page.text(page.find('lobby__invite')!) };
  };
  afterEach(() => void vi.unstubAllEnvs());

  it('can be asked from here: the press goes into the arena and takes along whom to ask', async () => {
    const page = await board([friend, { ...friend, id: 'c', name: 'Sơn', busy: true }]);
    expect(page.find('lobby__modes')).toBeUndefined();
    expect(page.said()).toContain('LiênSeal Master, 1,100, 10% stronger than youInvite');
    const [, busy] = page.each('LI').map((row) => row.children[0] as unknown as { attributes: Record<string, string>; disabled?: boolean });
    expect('disabled' in busy.attributes || busy.disabled).toBeTruthy();
    await page.press('Balanced both use standard stats');
    await page.press('LiênSeal Master, 1,100, 10% stronger than youInvite');
    expect(page.sent).toEqual(['who', { action: 'continue' }]);
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, true, { id: 'b', even: true });
  });

  it('come and go while he looks, and he can go back', async () => {
    const page = await board([]);
    expect(page.said()).toContain('Guild mates show up here');
    page.now.friends = { might: 1000, friends: [friend] };
    await page.pass(8000);
    await page.pass(0);
    expect(page.said()).toContain('Liên');
    page.now.friends = undefined;
    await page.pass(8000);
    await page.pass(0);
    expect(page.said()).toContain('Cannot see who is online');
    await page.press('Back');
    expect(page.find('lobby__invite')).toBeUndefined();
    expect(page.mode('Arena')!.attributes['aria-pressed']).toBe('true');
  });
});

describe('the version', () => {
  const shut = async (v: number) => {
    const page = await lobby({ ...owner, arena: true, v });
    return ['Open World', 'Arena'].map((name) => page.mode(name)!.attributes['data-shut']);
  };
  it.each([FORMER, VERSION])('%i is spoken here: the former one with everybody who has not been given the four skills', async (v) => {
    expect(await shut(v)).toEqual([undefined, undefined]);
  });
  it('of a later server is not, and the page has to be loaded again', async () => {
    expect(await shut(VERSION + 1)).toEqual(['true', 'true']);
  });
});

describe('an answer that comes late', () => {
  it.each(['yes', 'no', 'torn'])('does not lead out of the tower again (%s)', async (answer) => {
    const page = await lobby(owner);
    const arrives = page.hold();
    page.post.ok = answer === 'yes';
    page.post.torn = answer === 'torn';
    await page.choose('Open World');
    await page.press('Enter the worldEnter');
    await page.choose('Infinite Tower');
    await page.press('Enter the TowerEnter');
    page.open.now = false;
    await page.again();
    await arrives();
    // Once for each time that he has come to the card of the Tower.
    expect(page.asked).toEqual(['ownCalling sword female', 'ownCalling sword female', 'start']);
    expect(page.join).not.toHaveBeenCalled();
    expect(page.entry).not.toHaveBeenCalled();
    expect(page.sent).toEqual(['who', { action: 'continue' }]);
    expect(page.mode('Infinite Tower')!.attributes['aria-pressed']).toBe('true');
  });

  it('does not take him to the provider either', async () => {
    const page = await lobby(guest);
    const assign = vi.fn();
    vi.stubGlobal('location', { assign });
    const arrives = page.hold();
    page.post.data = { url: 'https://provider.test/' };
    await page.press('Sign in');
    await page.press('Enter the TowerEnter');
    await arrives();
    expect(assign).not.toHaveBeenCalled();
  });

  it('leads nowhere once another page lies over the lobby or it is gone', async () => {
    for (const covered of [true, false]) {
      vi.resetModules();
      const page = await lobby(owner);
      const arrives = page.hold();
      await page.choose('Open World');
      await page.press('Enter the worldEnter');
      if (covered) {
        page.open.now = false;
        await page.again();
      } else await page.leave();
      await arrives();
      expect(page.join).not.toHaveBeenCalled();
      expect(page.entry).not.toHaveBeenCalled();
    }
  });

  it('is still waited for by whoever stays, and the way is free for another try after he has turned back', async () => {
    const page = await lobby(owner);
    const first = page.hold();
    await page.choose('Open World');
    await page.press('Enter the worldEnter');
    await page.press('HCompany');
    await page.choose('Infinite Tower');
    await page.choose('Open World');
    const second = page.hold();
    await page.press('Enter the worldEnter');
    await first();
    expect(page.join).not.toHaveBeenCalled();
    await page.press('HCompany');
    await second();
    expect(page.join).toHaveBeenCalledOnce();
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

  const chosen = (page: Awaited<ReturnType<typeof lobby>>) => page.each('BUTTON').find((b) => b.attributes.class === 'lobby__mode' && b.attributes['aria-pressed'] === 'true')!.textContent;
  it('is where the lobby opens for whoever fought there last, although it only learns of it later', async () => {
    vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'hk-world-mode' ? 'arena' : null) });
    const page = await lobby({ ...owner, arena: true });
    expect(chosen(page)).toMatch(/^Arena/);
    await page.press('Enter the ArenaEnter');
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, true);
  });

  it('does not take the tower away from somebody who has already chosen it', async () => {
    vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'hk-world-mode' ? 'arena' : null) });
    const page = await lobby(503);
    expect(chosen(page)).toMatch(/^Infinite Tower/);
    await page.choose('Infinite Tower');
    page.now.reply = { ...owner, arena: true };
    for (let second = 0; second < 10; second++) await page.pass(1000);
    expect(page.mode('Arena')).toBeDefined();
    expect(chosen(page)).toMatch(/^Infinite Tower/);
  });

  it('is there from the start when the server was asked while the game was loading', async () => {
    const { askEarly } = await import('../src/ui/lobby/useSession');
    const asked = vi.fn(async () => ({ ok: true, json: async () => ({ ...owner, arena: true }) }));
    vi.stubGlobal('fetch', asked);
    askEarly();
    const page = await lobby('off');
    expect(asked).toHaveBeenCalledOnce();
    expect(page.sent).toEqual([]);
    expect(page.mode('Arena')).toBeDefined();
  });

  it('says in one line what is missing', async () => {
    const without = await lobby({ ...guest, arena: true });
    expect(without.mode('Arena')!.textContent).toBe('ArenaNeeds an Open World character');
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

  it('leads somebody with nothing but an account straight to a class', async () => {
    const store = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: store });
    const visitor = await lobby({ ...guest, invite: true, arena: true, even: true });
    expect(visitor.mode('Arena')!.textContent).toBe('ArenaAll you need is an account');
    expect(visitor.mode('Arena')!.attributes['data-shut']).toBeUndefined();
    await visitor.choose('Arena');
    await visitor.press('Sign in with Google');
    expect(visitor.sent.at(-1)).toEqual({ action: 'signin' });
    // So that the lobby opens there when they are back.
    expect(store).toHaveBeenCalledWith('hk-world-mode', 'arena');
    await visitor.leave();
    vi.resetModules();
    const signed = await lobby(session({ invite: true, account: { codes: 8 } as Session['account'], arena: true, even: true }));
    await signed.choose('Arena');
    await signed.press('Make a characterEnter');
    expect(signed.join).toHaveBeenCalledExactlyOnceWith({ callings: ['sword', 'fist', 'seal'], invite: false, confirm: false, arena: true }, true);
  });

  it('shows both ways into the arena, with what each takes and how many look there, and keeps the one that is chosen', async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    vi.stubGlobal('document', { hidden: false, activeElement: null, documentElement: { lang: 'en' } });
    const place = { rating: 1212, played: 7, costs: 2, term: null };
    const page = await lobby({ ...owner, arena: true, even: true, fair: place });
    page.now.waiting = { own: 0, even: 3 };
    await page.choose('Arena');
    await page.pass(0);
    const cards = () => page.each('BUTTON').filter((b) => b.attributes.class === 'lobby__stream');
    expect(cards().map((b) => page.text(b))).toEqual([
      'BalancedStandard stats, any class Cliff, 1,2123 players searching',
      'Open WorldYour character and gearNobody is searching',
    ]);
    // Somebody with a fighter of there finds that one chosen.
    expect(cards().map((b) => b.attributes['aria-pressed'])).toEqual(['false', 'true']);
    await page.press(cards()[0].textContent!);
    expect(cards().map((b) => b.attributes['aria-pressed'])).toEqual(['true', 'false']);
    expect(kept.get('hk-world-stream')).toBeUndefined();
    await page.press('Enter the ArenaEnter');
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, true);
    expect(kept.get('hk-world-stream')).toBe('even');
  });

  it('shows no such cards where there is one way only, and nothing is asked for them', async () => {
    const page = await lobby({ ...owner, arena: true });
    await page.choose('Arena');
    await page.pass(0);
    expect(page.find('lobby__streams')).toBeUndefined();
    expect(page.text(page.find('lobby__box')!)).toContain('You fight as your Open World character');
  });

  it('takes an invitation later from somebody who was only let in there', async () => {
    const page = await lobby({ ...owner, invite: true, arena: true, even: true, arenaOnly: true });
    expect(page.mode('Open World')!.textContent).toBe('Open WorldNeeds an invite code');
    await page.choose('Open World');
    expect(page.text(page.find('lobby__box')!)).toContain('So far Sương can only enter the Arena.');
    await page.press('Enter an invite code');
    expect(page.entry).toHaveBeenCalledOnce();
    expect(page.join).not.toHaveBeenCalled();
    await page.choose('Arena');
    // With equal numbers they can go on, and for the other way it takes what the open world takes.
    await page.press(page.each('BUTTON').find((b) => b.textContent!.startsWith('Open WorldNeeds a character there'))!.textContent!);
    expect(page.text(page.find('lobby__acts')!)).toContain('Enter an invite code');
    await page.press(page.each('BUTTON').find((b) => b.textContent!.startsWith('BalancedStandard stats'))!.textContent!);
    await page.press('Enter the ArenaEnter');
    expect(page.join).toHaveBeenCalledExactlyOnceWith(undefined, true);
  });
});

it('asks for every page over it with one question, and goes on when the page is closed', async () => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} });
  let up = true,
    asked = 0;
  vi.stubGlobal('fetch', async () => {
    asked++;
    if (!up) throw new TypeError('Failed to fetch');
    return { ok: true, json: async () => owner };
  });
  const { useSession } = await import('../src/ui/lobby/useSession');
  const seen: Record<string, string> = {};
  const Shows = ({ name }: { name: string }) => {
    const { known, left } = useSession(true);
    seen[name] = `${known.reach} ${left ?? ''}`.trim();
    return null;
  };
  let opened = false;
  const page = await stage(() => h('div', {}, h(Shows, { name: 'lobby' }), opened && h(Shows, { name: 'page' })));
  const turn = (to: boolean) => ((opened = to), page.again());
  const seconds = async (n: number) => {
    for (let i = 0; i < n; i++) await page.pass(1000);
  };
  expect(seen).toEqual({ lobby: 'here' });

  // The server restarts while a page is open: both know it, and both wait for the same next question.
  up = false;
  await turn(true);
  expect(seen).toEqual({ lobby: 'away 10', page: 'away 10' });
  await seconds(3);
  expect(seen).toEqual({ lobby: 'away 7', page: 'away 7' });
  expect(asked).toBe(2);
  // The page is closed, and the lobby has not forgotten to ask.
  await turn(false);
  up = true;
  await seconds(6);
  expect(seen.lobby).toBe('away 1');
  await seconds(1);
  expect(seen.lobby).toBe('here');
  expect(asked).toBe(3);
  await seconds(120);
  expect(asked).toBe(3);

  // It waits longer each time, and nobody is asked once there is nobody to show it.
  up = false;
  await turn(true);
  await seconds(10);
  expect(seen).toEqual({ lobby: 'away 20', page: 'away 20' });
  await page.leave();
  await seconds(60);
  expect(asked).toBe(5);
});

it('offers the arena in the pause only where the server has it open', async () => {
  vi.stubEnv('VITE_WORLD', '1');
  const pause = async (arena: boolean) => {
    vi.resetModules();
    const title = await lobby({ ...owner, arena });
    await title.leave();
    const [{ TowerHub: Hub }, fresh] = await Promise.all([import('../src/ui/screens/TowerHub'), import('../src/ui/store')]);
    fresh.hud.set({ screen: 'paused', settingsOpen: true, trail: [{ id: 1, page: 'menu', top: 0 }] });
    const toTitle = vi.fn();
    const page = await stage(() => h(Hub, { game: { toTitle } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    const rows = () => page.each('LI').map((row) => page.text(row));
    return { ...page, toTitle, rows };
  };
  const shut = await pause(false);
  expect(shut.rows().some((row) => row.startsWith('Open World'))).toBe(true);
  expect(shut.rows().some((row) => row.startsWith('Arena'))).toBe(false);
  await shut.leave();
  const open = await pause(true);
  const arena = open.rows().find((row) => row.startsWith('Arena'))!;
  expect(arena).toContain('This run ends here');
  await open.press(arena);
  expect(open.toTitle).toHaveBeenCalledOnce();
  const { recall } = await import('../src/ui/remember');
  expect(recall('mode')).toBe('arena');
  await open.leave();
  vi.unstubAllEnvs();
});

describe('what the title offered by itself', () => {
  const asked: string[] = [];
  const game = new Proxy({}, { get: (_, name) => (...given: unknown[]) => void asked.push([name, ...given].join(' ')) }) as GameCommands;
  beforeEach(() => void (asked.length = 0));

  it.each([
    ['records', 'Leaderboard', 'openLadder all'],
    ['records', 'Trial of the day', 'openLadder day'],
    ['menu', 'Sandbox', 'openPage practice'],
    ['menu', 'Settings', 'openSettings'],
  ] as const)('stands on the page of %s: %s', async (at, name, command) => {
    hud.set({ screen: 'title', settingsOpen: true, trail: [{ id: 1, page: at, top: 0 }] });
    const page = await stage(() => h(TowerHub, { game, open: true, touch: false, linger: 0 }));
    const label = page.each('BUTTON').find((b) => b.textContent!.startsWith(name))!.textContent!;
    await page.press(label);
    expect(asked).toEqual([command]);
    await page.leave();
  });

  it('stands on the page of records: the book, which opens on him whom he wants to see up close', async () => {
    hud.set({ screen: 'title', settingsOpen: true, trail: [{ id: 1, page: 'records', top: 0 }], souls: { ...INITIAL_HUD.souls, foes: { dragon: 2 } } });
    const openRecord = vi.fn();
    const page = await stage(() => h(TowerHub, { game: { openRecord } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    await page.press(page.each('BUTTON').find((b) => b.textContent!.startsWith('Giao Long'))!.textContent!);
    await page.press('See it up close');
    // The book only opens from the pond itself, so nothing may be shown there before.
    expect(openRecord.mock.calls).toEqual([[{ sort: 'foe', kind: 'dragon' }]]);
    await page.leave();
  });

  it('stays on its page until that has faded out, whatever he has gone on to', async () => {
    hud.set({ screen: 'title', settingsOpen: true, trail: [{ id: 1, page: 'records', top: 0 }] });
    const open = { now: true };
    const page = await stage(() => h(TowerHub, { game, open: open.now, touch: false, linger: 700 }));
    hud.set({ screen: 'record', settingsOpen: false });
    open.now = false;
    await page.again();
    expect(page.text()).toContain('Book of souls');
    expect(page.text()).not.toContain('nothing on this page');
    await page.leave();
  });

  it.each([
    ['thumbs', { touch: true }, 'Drag on the left side'],
    ['a gamepad', { touch: false, pad: 'xbox' }, 'Dash'],
    ['keys', { touch: false }, undefined],
  ] as const)('tells on the page of settings how to play with %s', async (_, { touch, ...patch }, says) => {
    hud.set({ screen: 'title', settingsOpen: true, trail: [{ id: 1, page: 'settings', top: 0 }], ...patch } as never);
    const page = await stage(() => h(TowerHub, { game, open: true, touch, linger: 0 }));
    const list = page.find('controls');
    if (says) expect(page.text(list!)).toContain(says);
    else expect(list).toBeUndefined();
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
