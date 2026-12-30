/** The profile and the page of the boards over the lobby: three ladders beside each other, of which one may be closed or out
 * of reach while the others are there. */
import { act, createElement as h } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Session } from '../src/net/account';
import { VERSION } from '../src/world/protocol';
import type { Standing } from '../src/world/ranks';
import type { Reach } from '../src/tower/profile';
import { stage } from './world/stage';

// Every page is loaded anew, which takes its time on a busy machine.
vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_WORLD', '1');
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('location', { search: '?try=tower_classes' });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const standing: Standing = { term: 0, rating: 1093, played: 7, costs: 2 };
const owner = {
  v: VERSION,
  invite: false,
  name: 'Sương',
  linked: true,
  arena: true,
  account: null,
  boards: ['kiln', 'palace'],
  ranked: standing,
  fighter: { name: 'Sương', xp: 14860, area: 'shore', calling: 'sword', passed: 1 },
} as Session;
/** All that the public server says with only its realms and its classes open, of a guest and of somebody with a character. */
const guest = { v: VERSION, invite: false, name: null, callings: ['sword', 'fist', 'seal'] } as Session,
  bare = { ...guest, name: 'Mộc Lan' };

/** A page over a server that answers like this, or over none at all. */
async function open(which: 'profile' | 'world' | 'boards', session: Session | undefined, best: Reach | null = { wave: 14, points: 5200, time: 640 }) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    if (!session) throw new TypeError('Failed to fetch');
    if (url === '/world/session') return { ok: true, json: async () => session };
    if (url.startsWith('/world/ranks')) return { ok: true, json: async () => ({ board: 'all', term: 0, total: 1, rows: [{ place: 1, name: 'Đông', calling: 'fist', rating: 1200, played: 9, won: 6, drawn: 0 }] }) };
    return { ok: true, json: async () => ({ of: 'realm', total: 1, rows: [{ place: 1, name: 'Bình', xp: 14860, passed: 1 }] }) };
  });
  const [{ load, loadOpenWorld }, { hud }, { Ladders }, { LobbyBoards }] = await Promise.all([
    import('../src/i18n'),
    import('../src/ui/store'),
    import('../src/ui/profile/Ladders'),
    import('../src/ui/boards/LobbyBoards'),
  ]);
  await Promise.all([load('en'), load('vi'), loadOpenWorld('en')]);
  hud.set({ best });
  const page = await stage(() => (which === 'boards' ? h(LobbyBoards, { tower: () => 'The board of the Tower' }) : h(Ladders, which === 'world' ? { mode: 'world', who: owner.fighter } : { mode: 'tower' })));
  // What a page fetches of itself takes longer than that the first time.
  const settle = () =>
    act(async () => {
      await new Promise((done) => setTimeout(done, 20));
      await vi.dynamicImportSettled();
    });
  await settle();
  const press = async (name: string) => {
    await page.press(name);
    await settle();
  };
  const part = (name: string) => page.text(page.each('SECTION').find((one) => page.text(one).startsWith(name))!);
  return { page, press, asked, part };
}

it('shows floor, realm and rank side by side, each with the way to the next', async () => {
  const { page, part } = await open('profile', owner);
  expect(part('Floor')).toBe('FloorFloor 145,200 points in 10:40, as a SwordsmanThe next lord waits on floor 15, 1 floor further up.');
  expect(part('Realm')).toBe('RealmGathered Essence, middle stage14,860 cultivationNext: Gathered Essence, late stage1,140 cultivation to go');
  expect(part('Rank')).toBe('Rank Brook1,093 points after 7 matches7 points to River');
  // Whoever has come to a lord goes on to the next one.
  await page.leave();
  const lord = await open('profile', owner, { wave: 15, points: 1, time: 1 });
  expect(lord.part('Floor')).toContain('floor 20, 5 floors further up');
  await lord.page.leave();
});

it('says in its own part why a ladder is missing, and shows the others', async () => {
  const { fighter, ranked: _, ...rest } = owner;
  const closed = await open('profile', { ...rest, fighter: { ...fighter!, passed: undefined } });
  expect(closed.part('Floor')).toContain('Floor 14');
  expect(closed.part('Realm')).toBe('RealmThe server has not opened the realms yet.');
  expect(closed.part('Rank')).toBe('RankThere are no ranked matches yet.');
  await closed.page.leave();
  vi.resetModules();
  const nobody = await open('profile', { ...guest, account: null, arena: true });
  for (const name of ['Realm', 'Rank']) expect(nobody.part(name)).toBe(name + 'This needs a character in the Open World.');
  await nobody.page.leave();
  vi.resetModules();
  const away = await open('profile', undefined);
  expect(away.part('Floor')).toContain('Floor 14');
  expect(away.part('Realm')).toMatch(/^RealmCannot reach the server\. Trying again in \d+ seconds\.Try again$/);
  await away.page.leave();
});

it('names nothing that the server does not have or does not tell it about', async () => {
  const ladders = async (which: 'profile' | 'world', session: Session) => {
    vi.resetModules();
    const { page } = await open(which, session);
    const names = page.each('SECTION').map((one) => page.text(one.childNodes[0] as never));
    await page.leave();
    return names;
  };
  expect(await ladders('profile', guest)).toEqual(['Floor']);
  // He has a realm, but only the open world can say which.
  expect(await ladders('profile', bare)).toEqual(['Floor']);
  expect(await ladders('world', bare)).toEqual(['Floor', 'Realm']);
  for (const session of [guest, bare]) {
    vi.resetModules();
    const { page } = await open('boards', session);
    expect(page.text()).toBe('The board of the Tower');
    await page.leave();
  }
});

it('shows in the open world the floor of the account, and what lies in the browser only if it is of the same one', async () => {
  vi.stubGlobal('location', { search: '?try=languages,tower' });
  const signedIn = { ...owner, tower: { account: 'mine', record: { wave: 14, points: 5200, time: 640 } } } as Session;
  const seen = async (which: 'profile' | 'world', session: Session | undefined, best: Reach | null, tied?: string, others = '') => {
    vi.resetModules();
    const kept = JSON.stringify({ ...(tied && { tie: { account: tied, seen: {}, had: { builds: [], presets: [] } } }) });
    vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'hon-kiem.tower' ? kept : key === 'hon-kiem.records' ? others : null), setItem() {} });
    const { page, part } = await open(which, session, best);
    const floor = part('Floor');
    await page.leave();
    return floor;
  };
  const twenty = { wave: 20, points: 9000, time: 900 };
  // A device on which he has only played the open world.
  expect(await seen('world', signedIn, null)).toContain('Floor 145,200 points in 10:40');
  // Somebody else has played the Tower here, with an account or without one.
  expect(await seen('world', signedIn, twenty, 'other')).toContain('Floor 14');
  expect(await seen('world', signedIn, twenty)).toContain('Floor 14');
  expect(await seen('world', { ...signedIn, tower: { account: 'mine', record: null } }, twenty, 'other')).toContain('No run yet');
  // The account has not heard of his last run yet, or knows of one on another device.
  expect(await seen('world', signedIn, twenty, 'mine')).toContain('Floor 20');
  expect(await seen('world', signedIn, { wave: 9, points: 1, time: 1 }, 'mine')).toContain('Floor 14');
  // A guest has nothing but this browser, and neither has anybody where the server keeps no Tower.
  expect(await seen('world', owner, twenty)).toContain('Floor 20');
  // Who is here is not known yet.
  expect(await seen('world', undefined, twenty)).toMatch(/^FloorCannot reach the server\./);
  // The lobby plays with what is in the browser, and asks what is to become of it.
  expect(await seen('profile', signedIn, twenty)).toContain('Floor 20');
  expect(await seen('profile', signedIn, null)).toContain('Floor 14');
  expect(await seen('profile', undefined, twenty)).toContain('Floor 20');
  // It does not matter as whom he came the farthest.
  const asFist = JSON.stringify({ fist: { wave: 23, points: 8000, time: 1100 } });
  expect(await seen('profile', undefined, twenty, undefined, asFist)).toContain('Floor 23');
  expect(await seen('world', signedIn, twenty, 'mine', asFist)).toContain('Floor 23');
  expect(await seen('world', signedIn, twenty, 'other', asFist)).toContain('Floor 14');
  // It says of whom, once there is a choice. A server from before there was one means the swordsman.
  vi.stubGlobal('location', { search: '?try=languages,tower,tower_classes' });
  expect(await seen('profile', undefined, twenty, undefined, asFist)).toContain('Floor 238,000 points in 18:20, as a Brawler');
  expect(await seen('world', signedIn, null)).toContain('5,200 points in 10:40, as a Swordsman');
  const asSeal = { ...signedIn, tower: { account: 'mine', record: { wave: 17, points: 6100, time: 700, calling: 'seal' } } } as Session;
  expect(await seen('world', asSeal, null)).toContain('Floor 176,100 points in 11:40, as a Seal Master');
});

it('has a tab for each mode on one page of boards, and asks for a board only when it is opened', async () => {
  const { page, press, asked } = await open('boards', owner);
  expect(page.each('BUTTON').map((b) => page.text(b))).toEqual(['Infinite Tower', 'Realm', 'Dungeons', 'Arena']);
  expect(page.text()).toContain('The board of the Tower');
  expect(asked).toEqual(['/world/session']);
  // It is fetched only now.
  await press('Realm');
  // In the words of his own class, as on his profile.
  expect(page.text()).toContain('1BìnhGathered Essence14,860');
  await press('Arena');
  expect(page.text()).toContain('Đông');
  await page.leave();
});

it('keeps the board of the Tower while there is no server, and the others as long as it has heard of them', async () => {
  const nothing = await open('boards', undefined);
  expect(nothing.page.text()).toBe('The board of the Tower');
  await nothing.page.leave();
  vi.resetModules();
  // Now it has gone, and what it had is still named.
  const { page, press } = await open('boards', { ...owner, closed: true, boards: [] });
  expect(page.each('BUTTON').map((b) => page.text(b))).toEqual(['Infinite Tower', 'Realm', 'Arena']);
  await press('Realm');
  expect(page.text()).toContain('The server is being serviced.');
  await page.leave();
});

it('says that nobody plays for a place yet where the arena is open without that', async () => {
  const { page, press } = await open('boards', { ...owner, ranked: undefined });
  await press('Arena');
  expect(page.text()).toContain('There are no ranked matches yet.');
  await page.leave();
});

it('has nothing but the Tower in a build without the open world', async () => {
  vi.stubEnv('VITE_WORLD', '');
  const { page, asked } = await open('boards', owner);
  expect(page.each('BUTTON')).toHaveLength(0);
  expect(page.text()).toBe('The board of the Tower');
  await page.leave();
  const profile = await open('profile', owner);
  expect(profile.page.each('SECTION')).toHaveLength(1);
  expect([...asked, ...profile.asked]).toEqual([]);
  await profile.page.leave();
});
