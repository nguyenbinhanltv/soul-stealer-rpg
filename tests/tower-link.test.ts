/** The Tower of a browser and an account that answers late, twice, or not at all. The account here is a stand-in that goes
 * by the same rules; tests/world/tower-page.test.ts has the real one. */
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MANUAL } from '../src/engine/manual';
import { library, put, remove, saveNamed, trained } from '../src/engine/loadouts';
import { readChosen, writeChosen, type Chosen } from '../src/engine/settings';
import { weekly } from '../src/engine/weekly';
import { starter } from '../src/game/schoolBuild';
import { TowerLink, type TowerState } from '../src/net/tower';
import { readSchool, SCHOOL, writeSchool } from '../src/storage/school';
import { adopt, gather } from '../src/storage/tower';
import { blankProfile, fitting, grow, join, KEPT, listsOf, readProfile, readSent, ROOM, withLists, type NamedBuild, type TowerProfile } from '../src/tower/profile';
import { newest, readChoices, type Choices } from '../src/tower/settings';
import { dice, holds, someProfile } from './towers';

vi.setConfig({ testTimeout: 30_000 });

/** What a browser keeps, and how much of it. */
class Drawer {
  readonly kept = new Map<string, string>();
  room = Infinity;
  getItem = (key: string) => this.kept.get(key) ?? null;
  setItem = (key: string, value: string) => {
    const others = [...this.kept].reduce((sum, [k, v]) => sum + (k === key ? 0 : v.length), 0);
    if (others + value.length > this.room) throw new Error('QuotaExceededError');
    this.kept.set(key, value);
  };
  removeItem = (key: string) => void this.kept.delete(key);
}

/** So long an import can be taken back. */
const DAYS = 30 * 86_400_000;
/** What server/world/tower.ts does with an order, without a table. */
class Account {
  version = 0;
  profile = blankProfile();
  choices: Choices = {};
  imports: { id: string; version: number; at: number; before: TowerProfile; undone?: boolean }[] = [];
  held?: string;
  today?: { paid: number; most: number };
  constructor(readonly name = randomUUID().replaceAll('-', '')) {}

  view() {
    const { version, profile, name: account, choices, held, today } = this;
    const imports = this.standing().map((it) => ({ id: it.id, at: it.at, until: it.at + DAYS, later: it.version !== version }));
    return structuredClone({ version, profile, account, choices, imports, now: Date.now(), held, today });
  }
  /** Those that can still be taken back, the newest first. */
  private standing = () => this.imports.filter((it) => !it.undone && Date.now() - it.at < DAYS).sort((a, b) => b.version - a.version);
  write(profile: TowerProfile) {
    if (JSON.stringify(profile) !== JSON.stringify(this.profile)) this.version++;
    this.profile = profile;
  }
  order({ action, version, id, profile, choices, now, receipt }: any): [number, object] {
    if (this.held) return [409, { error: this.held }];
    if (action === 'receipt') return this.pay(JSON.parse(receipt));
    if (action === 'settings') this.choices = newest(this.choices, readChoices(choices, Date.now(), now - Date.now()));
    else if (action === 'import' && this.imports.some((it) => it.id === id)) return [200, this.view()];
    // This comes before the version, as it does on the server.
    else if (action === 'undo' && this.imports.some((it) => it.id === id && it.undone)) return [200, this.view()];
    else if (action === 'undo' && this.standing()[0]?.id !== id) return [409, { error: 'Chỉ hoàn tác được lần nhập gần nhất trong 30 ngày.' }];
    else if (version !== this.version) return [409, { stale: true, ...this.view() }];
    else if (action === 'save') {
      const sent = readSent(profile)!;
      this.write(fitting(withLists(grow(this.profile, sent), listsOf(sent)), this.profile));
    } else if (action === 'import') {
      const before = this.profile;
      this.write(fitting(join(before, readSent(profile)!), before));
      if (this.version !== version) this.imports.push({ id, before, version: this.version, at: Date.now() });
    } else if (action === 'undo') {
      const it = this.imports.find((it) => it.id === id)!;
      it.undone = true;
      this.write(it.before);
    }
    return [200, this.view()];
  }
  readonly paid = new Set<string>();
  private pay({ run, account, wave }: { run: string; account: string; wave: number }): [number, object] {
    if (account !== this.name) return [409, { error: 'Phiếu này thuộc tài khoản khác.' }];
    const at = { wave, points: 0, time: 60 };
    this.write(grow(this.profile, { ...blankProfile(), record: at, proven: { ...at, season: 0, at: 1 } }));
    if (!this.today || this.paid.has(run)) return [200, this.view()];
    this.paid.add(run);
    this.today.paid += wave;
    return [200, { ...this.view(), brought: { wave, ash: wave } }];
  }
}

const line = {
  /** Who is signed in. */
  account: null as Account | null,
  /** Whether the world server has the feature. */
  there: true,
  /** The runs that the board has proven, and how it answers otherwise. */
  proven: new Map<string, number>(),
  board: 200,
  world: 200,
  asked: [] as string[],
  /** The network goes at this request: before anybody hears of it, or before the answer comes. */
  cut: null as { at: number; heard: boolean } | null,
  /** Something that happens while an answer is under way. */
  meanwhile: null as ((asked: string) => void) | null,
};
const links: TowerLink[] = [];
let page: Drawer;
const on = (drawer: Drawer) => vi.stubGlobal('localStorage', (page = drawer));

beforeEach(() => {
  Object.assign(line, { account: null, there: true, proven: new Map(), board: 200, world: 200, asked: [], cut: null, meanwhile: null });
  on(new Drawer());
  vi.stubGlobal('fetch', async (path: string, options: RequestInit = {}) => {
    const order = options.body ? JSON.parse(String(options.body)) : null;
    const name = order ? order.action : path.startsWith('/api/') ? 'board' : 'look';
    line.asked.push(name);
    const cut = line.cut && line.asked.length >= line.cut.at;
    if (cut && !line.cut!.heard) throw new TypeError('fetch failed');
    const [status, body] = answer(path, order);
    // Only this one was heard. After it nobody is there any more.
    if (cut) {
      line.cut!.heard = false;
      throw new TypeError('fetch failed');
    }
    line.meanwhile?.(name);
    return new Response(JSON.stringify(body), { status });
  });
});
afterEach(() => {
  for (const link of links.splice(0)) link.dispose();
  vi.unstubAllGlobals();
});
function answer(path: string, order: any): [number, object] {
  const { account } = line;
  if (path.startsWith('/api/')) {
    const { pathname, searchParams } = new URL(path, 'http://board');
    const run = pathname.split('/').at(-1)!,
      wave = line.proven.get(run);
    if (line.board !== 200) return [line.board, {}];
    return wave ? [200, { receipt: JSON.stringify({ run, wave, account: searchParams.get('account') }) }] : [409, { error: 'ticket' }];
  }
  if (!line.there) return [404, {}];
  if (!account) return [401, {}];
  if (line.world !== 200) return [line.world, {}];
  return order ? account.order(order) : [200, account.view()];
}

/** Opens the page on the storage that is there. */
function open(whole = true) {
  const it = { idle: true, adopted: 0, chosen: [] as Chosen[], state: { state: 'off' } as TowerState };
  const link = new TowerLink(
    {
      idle: () => it.idle,
      adopted: () => void it.adopted++,
      chose: (chosen) => void it.chosen.push(chosen),
      tell: (state) => (it.state = state),
    },
    whole,
  );
  links.push(link);
  return Object.assign(it, { link });
}
const signIn = (account = new Account()) => (line.account = account);
const kept = (it: { state: TowerState }) => it.state as TowerState & { state: 'kept' };
const run = (wave: number) => ({ wave, points: wave * 100, time: wave * 40 });
const some = (more: object): TowerProfile => readProfile({ ...blankProfile(), ...more });
const build = (name: string, more: object = {}): NamedBuild => ({ name, blade: 'crush', formation: 'peacock', attempts: 1, best: 3, parries: 0, ...more });
const cloister = { skills: ['focus', 'anchor'], augment: 'plain', weapon: 'reed', charm: 'cord' };
const red = some({ record: run(9), foes: { husk: 40 }, blades: { crush: 3 }, builds: [build('Đỏ')], school: { xp: 90, bestWave: 9, presets: [{ slot: 1, build: cloister }] }, days: [20000], manual: [3, 0, 0, 0], rushes: { classic: { time: 90, flawless: true } } });
const blue = some({ record: run(7), foes: { husk: 12, warden: 3 }, blades: { slash: 4 }, builds: [build('Đỏ', { blade: 'slash' })], duels: { warden: { time: 30, unscathed: true } }, days: [20001], medals: [2900] });
/** What this browser would hold after somebody had played so far on it. */
function played(profile: TowerProfile) {
  adopt(profile);
  return gather()!;
}
/** The saves of the Tower alone, as they lie there. */
const saves = () => new Map([...page.kept].filter(([key]) => key !== 'hon-kiem.tower'));

describe('the saves of this browser', () => {
  it('come out as they went in', () => {
    const d = dice(7);
    for (let i = 0; i < 100; i++) {
      on(new Drawer());
      // What a page tells of itself: nothing of it is proven.
      const profile = readSent(someProfile(d))!;
      adopt(profile);
      const back = gather()!;
      // A record tells of foes that he must have met, and every build has a place of its own.
      const { foes, school, ...rest } = back;
      const { foes: given, school: taught, ...same } = profile;
      expect(rest).toEqual(same);
      expect(foes).toMatchObject(given);
      expect({ ...school, presets: [] }).toEqual({ ...taught, presets: [] });
      expect(holds(back, profile)).toEqual([]);
      // And then nothing changes any more.
      adopt(back);
      expect(gather()).toEqual(back);
      expect(adopt(back)).toBe(false);
    }
  });
  it('are read by the game itself', () => {
    adopt(red);
    expect(library()).toEqual(red.builds);
    expect(readSchool()).toMatchObject({ xp: 90, bestWave: 9, presets: [starter(), red.school.presets[0].build, starter()], effects: true, active: 0 });
    expect(weekly(20000 * 86400000)).toMatchObject({ streak: 1 });
    expect(JSON.parse(page.getItem(MANUAL)!)).toEqual([3, 0, 0, 0]);
  });
  it('stay as they are when there is no room', () => {
    played(blue);
    const before = saves();
    page.room = [...page.kept.values()].join('').length + 40;
    expect(() => adopt(join(red, blue))).toThrow();
    expect(saves()).toEqual(before);
  });
  it('are not touched while the school is in the hands of a newer version', async () => {
    page.setItem(SCHOOL, JSON.stringify({ schemaVersion: 3, xp: 5 }));
    signIn().write(red);
    const before = saves();
    await open().link.sync();
    expect(saves()).toEqual(before);
  });
});

describe('a browser and an account', () => {
  it('leave each other alone without the feature, an account or a network', async () => {
    played(red);
    const before = new Map(page.kept);
    const it = open();
    await it.link.sync();
    expect([it.state, line.asked]).toEqual([{ state: 'off' }, ['look']]);
    signIn().write(blue);
    line.there = false;
    await it.link.sync();
    expect(it.state).toEqual({ state: 'off' });
    line.there = true;
    line.cut = { at: 1, heard: false };
    await it.link.sync();
    expect(it.state).toEqual({ state: 'away' });
    expect(new Map(page.kept)).toEqual(before);
    expect(it.link.wanted).toBe(false);
  });
  it('ask first when both of them have something, and change nothing until then', async () => {
    const mine = played(red);
    const before = saves();
    const account = signIn();
    account.write(blue);
    const it = open();
    await it.link.sync();
    expect(it.state).toEqual({ state: 'offer', here: mine, there: blue, both: join(blue, mine), crowded: null, other: false });
    expect(line.asked).toEqual(['look']);
    expect([account.version, account.profile]).toEqual([1, blue]);
    expect(saves()).toEqual(before);
  });
  it('join when he says so, exactly as shown, and part again when he takes it back', async () => {
    const mine = played(red);
    const account = signIn();
    account.write(played(blue) && gather()!);
    const there = account.profile;
    on(new Drawer());
    played(red);
    const it = open();
    await it.link.sync();
    const shown = it.state as TowerState & { state: 'offer' };
    await it.link.confirm();
    expect(account.profile).toEqual(shown.both);
    expect(holds(gather()!, mine)).toEqual([]);
    expect(holds(gather()!, there)).toEqual([]);
    expect(it.adopted).toBe(1);
    const { imports } = it.state as TowerState & { state: 'kept' };
    expect(imports).toHaveLength(1);
    // Nothing more to say.
    line.asked = [];
    await it.link.sync();
    expect(line.asked).toEqual(['look']);
    expect(await it.link.undo(imports[0].id)).toBe(true);
    expect(account.profile).toEqual(there);
    await it.link.sync();
    expect(account.profile).toEqual(there);
    expect(gather()).toEqual(there);
    // What was here before is still to be had.
    expect(it.link.guest).toEqual(mine);
    await it.link.confirmGuest();
    expect(account.profile).toEqual(shown.both);
    expect(gather()).toEqual(shown.both);
  });
  it('need no question for what an empty browser, or one that brings nothing new, can only gain', async () => {
    const account = signIn();
    account.write(red);
    const it = open();
    await it.link.sync();
    expect(it.state.state).toBe('kept');
    expect(holds(gather()!, red)).toEqual([]);
    expect(account.imports).toEqual([]);
  });
  it('come up by themselves once for each account, and wait on their page after that', async () => {
    played(red);
    signIn().write(blue);
    const it = open();
    expect(it.link.unasked).toBe(false);
    await it.link.sync();
    expect(it.link.unasked).toBe(true);
    it.link.asked();
    expect(it.link.unasked).toBe(false);
    // Nothing was answered, so both sides are still there, for the next visit as well.
    const later = open();
    await later.link.sync();
    expect([later.state.state, later.link.unasked]).toEqual(['offer', false]);
    signIn().write(blue);
    await later.link.sync();
    expect([later.state.state, later.link.unasked]).toEqual(['offer', true]);
    page.room = 0;
    later.link.asked();
    expect(later.link.unasked).toBe(false);
  });
  it('believe nothing that somebody has written into the storage by hand', async () => {
    const mine = played(red);
    page.setItem('hon-kiem.record', JSON.stringify({ wave: 1e9, points: -5, time: 'x' }));
    page.setItem('hon-kiem.souls', JSON.stringify({ foes: { husk: 40, nobody: 9, warden: -3 }, blades: { crush: 99 } }));
    page.setItem('hon-kiem.duels', '{"warden":');
    page.setItem(MANUAL, JSON.stringify([1e6, 'a', null, 3]));
    page.setItem('hon-kiem.tower', '[broken');
    const account = signIn();
    account.write(blue);
    const it = open();
    await it.link.sync();
    const { here, both } = it.state as TowerState & { state: 'offer' };
    // What is offered is a profile like any other, which the server takes as it is.
    expect(readProfile(here)).toEqual(here);
    expect(readSent(here)).not.toBeNull();
    expect(Object.keys(here.foes)).not.toContain('nobody');
    expect(here.blades.crush).toBeLessThanOrEqual(5);
    expect([here.school, here.builds]).toEqual([mine.school, mine.builds]);
    await it.link.confirm();
    expect(account.profile).toEqual(both);
    expect(readProfile(account.profile)).toEqual(account.profile);
    expect(holds(account.profile, blue)).toEqual([]);
  });
  it('go by the account when he declines, and what was here is put aside', async () => {
    const mine = played(red);
    const account = signIn();
    account.write(blue);
    const it = open();
    await it.link.sync();
    await it.link.decline();
    expect(it.state.state).toBe('kept');
    expect(account.profile.record).toEqual(blue.record);
    expect(account.profile.builds).toEqual(blue.builds);
    expect(gather()!.record).toEqual(blue.record);
    expect(it.link.guest).toEqual(mine);
  });
  it('do nothing while a run goes on, and make up for it afterwards', async () => {
    signIn().write(red);
    const it = open();
    it.idle = false;
    await it.link.sync();
    expect(line.asked).toEqual([]);
    it.idle = true;
    line.meanwhile = () => (it.idle = false);
    await it.link.sync();
    expect([gather(), it.adopted]).toEqual([blankProfile(), 0]);
    line.meanwhile = null;
    it.idle = true;
    await it.link.sync();
    expect(gather()!.record).toEqual(red.record);
  });
  it('say so when the browser has no room, and leave it as it is', async () => {
    signIn().write(red);
    played(some({ manual: [4, 0, 0, 0] }));
    const it = open();
    await it.link.sync();
    expect(it.state.state).toBe('offer');
    const before = saves();
    page.room = [...page.kept.values()].join('').length + 100;
    await it.link.confirm();
    expect(it.state).toEqual({ state: 'full' });
    expect(saves()).toEqual(before);
    page.room = Infinity;
    await it.link.sync();
    expect(it.state.state).toBe('kept');
  });
  it('wait while the account takes nothing', async () => {
    const account = signIn();
    account.write(red);
    account.held = 'Tài khoản đang chờ xóa.';
    const it = open();
    await it.link.sync();
    expect(it.state).toEqual({ state: 'held', why: 'Tài khoản đang chờ xóa.' });
    expect(gather()).toEqual(blankProfile());
  });
});

it('loses nothing wherever the network goes while the two are joined', async () => {
  const there = played(blue);
  on(new Drawer());
  const mine = played(red);
  const start = new Map(page.kept);
  const both = join(there, mine);
  const all = async (cut: typeof line.cut) => {
    const drawer = new Drawer();
    for (const [key, value] of start) drawer.setItem(key, value);
    on(drawer);
    const account = signIn();
    account.write(there);
    Object.assign(line, { asked: [], cut });
    const page1 = open();
    await page1.link.sync();
    await page1.link.confirm();
    const asked = line.asked.length;
    const here = gather()!;
    // Never half of it: neither here nor there.
    expect([mine, both].map((it) => JSON.stringify(it))).toContain(JSON.stringify(here));
    expect([there, both].map((it) => JSON.stringify(it))).toContain(JSON.stringify(account.profile));
    if (JSON.stringify(here) === JSON.stringify(mine)) expect(saves()).toEqual(start);
    // The page is opened again, and the network is back.
    page1.link.dispose();
    line.cut = null;
    const page2 = open();
    await page2.link.sync();
    if (page2.state.state === 'offer') await page2.link.confirm();
    expect(gather()).toEqual(both);
    expect(account.profile).toEqual(both);
    expect(account.imports).toHaveLength(1);
    expect(await page2.link.undo(account.imports[0].id)).toBe(true);
    expect(account.profile).toEqual(there);
    return asked;
  };
  const steps = await all(null);
  expect(steps).toBeGreaterThan(2);
  for (let at = 1; at <= steps; at++) for (const heard of [false, true]) await all({ at, heard });
});

describe('what he has reached as somebody else', () => {
  const mine = some({ record: run(9), callings: { fist: { record: run(14) } } });
  it('goes with the account, and the farthest of each stays', async () => {
    signIn().write(some({ callings: { fist: { record: run(11), proven: { ...run(11), season: 1, at: 5 } }, seal: { record: run(6) } } }));
    played(mine);
    const it = open();
    await it.link.sync();
    await it.link.confirm();
    for (const { callings } of [gather()!, line.account!.profile]) expect(callings).toMatchObject({ fist: { record: run(14) }, seal: { record: run(6) } });
    expect(kept(it).profile.callings.fist?.proven).toMatchObject(run(11));
  });
  it('is not lost on a server that knows only the swordsman', async () => {
    const account = signIn();
    const { view } = account;
    // It forgets what it does not know, and answers without it.
    account.view = () => {
      const { profile: { callings, ...rest }, ...more } = view.call(account);
      return { ...more, profile: rest as TowerProfile };
    };
    played(mine);
    const it = open();
    await it.link.sync();
    await it.link.confirm();
    account.write(some({ record: run(9), foes: { husk: 3 } }));
    await it.link.sync();
    expect(gather()).toMatchObject({ record: run(9), foes: { husk: 3 }, callings: { fist: { record: run(14) } } });
  });
});

describe('two browsers of one account', () => {
  /** Both know the account, which holds `profile`. */
  async function two(profile: TowerProfile) {
    const account = signIn();
    account.write(profile);
    const make = async () => {
      const drawer = new Drawer();
      on(drawer);
      const it = open();
      await it.link.sync();
      return Object.assign(it, { drawer, go: () => (on(drawer), it.link.sync()) });
    };
    return { account, a: await make(), b: await make() };
  }
  it('lose nothing when one is quicker', async () => {
    const { account, a, b } = await two(red);
    on(a.drawer);
    const first = played(join(gather()!, some({ record: run(20), builds: [build('Gió')], foes: { kasa: 5 } })));
    on(b.drawer);
    const second = played(join(gather()!, some({ record: run(15), builds: [build('Mưa')], school: { xp: 200, bestWave: 3, presets: [] } })));
    // The other one is there between the look and the order.
    let once = true;
    line.meanwhile = (asked) => {
      if (asked !== 'look' || !once) return;
      once = false;
      account.write(join(account.profile, first));
    };
    await b.go();
    expect(line.asked.filter((it) => it === 'save')).toHaveLength(2);
    line.meanwhile = null;
    await a.go();
    for (const drawer of [a.drawer, b.drawer]) {
      on(drawer);
      expect(holds(gather()!, first)).toEqual([]);
      expect(holds(gather()!, second)).toEqual([]);
    }
    expect(account.profile.builds.map((it) => it.name).sort()).toEqual(['Gió', 'Mưa', 'Đỏ']);
  });
  it('delete a build for both, and an old one does not come back', async () => {
    const { account, a, b } = await two(red);
    on(a.drawer);
    put(library().filter((it) => it.name !== 'Đỏ'));
    saveNamed('Mới', { formation: 'peacock', blade: 'pierce', bond: undefined });
    writeSchool({ ...readSchool()!, presets: [starter(), starter(), starter()] });
    await a.go();
    expect(account.profile.builds.map((it) => it.name)).toEqual(['Mới']);
    await b.go();
    expect(library().map((it) => it.name)).toEqual(['Mới']);
    expect(readSchool()!.presets).toEqual([starter(), starter(), starter()]);
    expect(account.profile.school.presets).toEqual([]);
  });
  it('give an account back what it had forgotten when it comes from an older copy', async () => {
    const { account, a, b } = await two(red);
    const copy = structuredClone({ version: account.version, profile: account.profile });
    on(a.drawer);
    played(join(gather()!, blue));
    await a.go();
    await b.go();
    const all = account.profile;
    expect(holds(all, blue)).toEqual([]);
    expect(all.builds).toHaveLength(2);
    Object.assign(account, copy);
    for (const { go } of [b, a]) {
      await go();
      expect(account.profile).toEqual(all);
      expect(gather()).toEqual(all);
    }
    expect(account.version).toBe(copy.version + 1);
  });
  it('lose nothing that was trained on the other one', async () => {
    const { account, a, b } = await two(red);
    const practice = { formation: 'peacock', blade: 'crush', wave: 1, biome: 'court', safe: true } as const;
    on(a.drawer);
    for (let i = 0; i < 20; i++) trained(practice as never, 4 * i, i);
    await a.go();
    on(b.drawer);
    trained(practice as never, 1, 0);
    await b.go();
    expect(account.profile.builds).toMatchObject([{ name: 'Đỏ', attempts: 21, best: 76, parries: 19 }]);
    // Saved anew under its name it begins again, for both.
    on(a.drawer);
    await a.go();
    saveNamed('Đỏ', { formation: 'peacock', blade: 'crush', bond: undefined });
    await a.go();
    await b.go();
    for (const { drawer } of [a, b]) {
      on(drawer);
      expect(library()).toMatchObject([{ name: 'Đỏ', attempts: 0, best: 0, parries: 0 }]);
    }
  });
  it('delete only the one build, though the list on the screen is older', async () => {
    const { account, a, b } = await two(red);
    on(a.drawer);
    const [shown] = library();
    on(b.drawer);
    for (const name of ['Hai', 'Ba']) saveNamed(name, { formation: 'peacock', blade: 'slash', bond: undefined });
    await b.go();
    await a.go();
    remove(shown);
    await a.go();
    expect(account.profile.builds.map((it) => it.name)).toEqual(['Ba', 'Hai']);
  });
  it('leave the places of the school as they are, also when two hold the same', async () => {
    const twice = red.school.presets[0].build;
    const { account, a, b } = await two(red);
    on(a.drawer);
    writeSchool({ ...readSchool()!, presets: [twice, starter(), twice] });
    await a.go();
    await a.go();
    expect(readSchool()!.presets).toEqual([twice, starter(), twice]);
    // He changes one of the two, and the other device gets it beside the first.
    const other = { ...twice, charm: 'coal' as const };
    writeSchool({ ...readSchool()!, presets: [other, starter(), twice] });
    await a.go();
    expect(readSchool()!.presets).toEqual([other, starter(), twice]);
    await b.go();
    expect(readSchool()!.presets).toEqual([other, twice, starter()]);
    expect(account.profile.school.presets.map((it) => it.build)).toEqual(expect.arrayContaining([other, twice]));
  });
  it('do not bring back what was taken back', async () => {
    const { account, a, b } = await two(red);
    const before = account.profile;
    account.write(join(before, blue));
    await a.go();
    await b.go();
    account.write(before);
    await a.go();
    await b.go();
    expect(account.profile).toEqual(before);
    expect(gather()!.duels).toEqual({});
  });
  it('take back only what was added last, and say so to whoever has the page still open', async () => {
    const { account, a, b } = await two(blue);
    const bring = async (it: typeof a, more: TowerProfile) => {
      on(it.drawer);
      page.removeItem('hon-kiem.tower');
      played(join(gather()!, more));
      await it.link.sync();
      await it.link.confirm();
      return account.imports.at(-1)!.id;
    };
    const first = await bring(a, red);
    const second = await bring(b, some({ record: run(20) }));
    const before = account.profile;
    // On the first one the page still shows its own import as the last.
    on(a.drawer);
    expect(kept(a).imports.map((it) => it.id)).toEqual([first]);
    expect(await a.link.undo(first)).toBe(false);
    expect(account.profile).toEqual(before);
    // The account takes everything as before, and now he sees what has come.
    expect(kept(a).imports.map((it) => it.id)).toEqual([second, first]);
    expect(gather()!.record).toEqual(run(20));
    // Now in their order, from the device that did not bring them.
    expect([await a.link.undo(second), await a.link.undo(first)]).toEqual([true, true]);
    expect(account.profile).toEqual(blue);
  });
  it('come to the same end whatever is done on them', async () => {
    const d = dice(11);
    for (let i = 0; i < 15; i++) {
      const { account, a, b } = await two(played({ ...someProfile(d), proven: null, builds: [], school: { xp: 0, bestWave: 0, presets: [] } }));
      const done: TowerProfile[] = [];
      for (let n = 0; n < 6; n++) {
        const it = d.one([a, b]);
        on(it.drawer);
        const more = { ...someProfile(d), proven: null };
        const next = join(gather()!, { ...more, builds: more.builds.slice(0, 1), school: { ...more.school, presets: [] } });
        done.push(played(next));
        if (d.chance(0.5)) await it.go();
      }
      for (const it of [a, b, a]) await it.go();
      const ends = [a, b].map(({ drawer }) => (on(drawer), gather()!));
      for (const end of [...ends, account.profile]) for (const step of done) expect(holds(end, step)).toEqual([]);
      expect(ends[0]).toEqual(ends[1]);
    }
  });
});

describe('what a guest had', () => {
  /** He has joined it, and the account had something before. */
  async function joined() {
    const mine = played(red);
    const account = signIn();
    account.write(blue);
    const it = open();
    await it.link.sync();
    await it.link.confirm();
    return { mine, account, it };
  }
  /** Thirty days later, for the account and for what this browser knows of it. */
  function aged(account: Account) {
    account.imports[0].at -= DAYS;
    const memory = JSON.parse(page.getItem('hon-kiem.tower')!);
    memory.into.by.until -= DAYS;
    page.setItem('hon-kiem.tower', JSON.stringify(memory));
  }
  it('is not offered again once it was joined, whatever he deletes or changes of it later', async () => {
    const { mine, account, it } = await joined();
    expect(it.link.guest).toBeNull();
    put(library().filter((b) => b.blade !== 'crush'));
    writeSchool({ ...readSchool()!, presets: [starter(), { ...red.school.presets[0].build, charm: 'coal' }, starter()] });
    await it.link.sync();
    expect(holds(account.profile, mine)).not.toEqual([]);
    expect(it.link.guest).toBeNull();
    // Nor when the days are over in which it could have been taken back, nor on the next visit.
    aged(account);
    const later = open();
    await later.link.sync();
    expect([kept(later).imports, later.link.guest]).toEqual([[], null]);
  });
  it('is not offered again after he has chosen which builds stay', async () => {
    const mine = played(some({ builds: Array.from({ length: ROOM.builds }, (_, i) => build('Bộ ' + i)) }));
    const account = signIn();
    account.write(blue);
    const it = open();
    await it.link.sync();
    await it.link.confirm();
    expect([kept(it).crowded?.builds.length, it.link.guest]).toEqual([ROOM.builds + 1, null]);
    await it.link.choose({ builds: mine.builds.slice(3), presets: [] });
    expect(account.profile.builds).toHaveLength(ROOM.builds - 3);
    expect(it.link.guest).toBeNull();
  });
  it('is offered again once it was taken back, on whatever device, and to the same account only', async () => {
    const { mine, account, it } = await joined();
    // Another device takes it back, and this one hears of it later.
    const drawer = page;
    on(new Drawer());
    const other = open();
    await other.link.sync();
    expect(await other.link.undo(account.imports[0].id)).toBe(true);
    on(drawer);
    await it.link.sync();
    expect(gather()!.record).toEqual(blue.record);
    expect(it.link.guest).toEqual(mine);
    signIn().write(some({ record: run(3) }));
    await it.link.sync();
    expect([it.state.state, it.link.guest]).toEqual(['kept', null]);
    signIn(account);
    await it.link.sync();
    expect(it.link.guest).toEqual(mine);
    await it.link.confirmGuest();
    expect(holds(account.profile, mine)).toEqual([]);
    expect(it.link.guest).toBeNull();
  });
  it('is still there when that was heard only after its days', async () => {
    const { mine, account, it } = await joined();
    account.write(blue);
    account.imports[0].undone = true;
    aged(account);
    await it.link.sync();
    expect(it.link.guest).toEqual(mine);
  });
  it('is not offered to somebody else when it is in an account already', async () => {
    await joined();
    for (const has of [blue, blankProfile()]) {
      const other = signIn();
      other.write(has);
      const it = open();
      await it.link.sync();
      if (it.state.state === 'offer') await it.link.decline();
      expect([it.state.state, it.link.guest]).toEqual(['kept', null]);
      // Asking for it all the same brings nothing.
      const before = other.profile;
      await it.link.confirmGuest();
      expect([other.profile, other.imports]).toEqual([before, []]);
    }
  });
  it('waits for anybody while no account has had it, and then belongs to that one', async () => {
    const mine = played(red);
    signIn().write(blue);
    const it = open();
    await it.link.sync();
    await it.link.decline();
    expect(it.link.guest).toEqual(mine);
    const [first, second] = [line.account!, new Account()];
    second.write(some({ record: run(3) }));
    signIn(second);
    await it.link.sync();
    expect(it.link.guest).toEqual(mine);
    await it.link.confirmGuest();
    expect([holds(second.profile, mine), it.link.guest]).toEqual([[], null]);
    signIn(first);
    await it.link.sync();
    expect([kept(it).profile.record, it.link.guest]).toEqual([blue.record, null]);
  });
  it('counts as joined when the answer was lost, and not when nobody heard of it', async () => {
    for (const heard of [true, false]) {
      on(new Drawer());
      const mine = played(red);
      const account = signIn();
      account.write(blue);
      const it = open();
      await it.link.sync();
      Object.assign(line, { asked: [], cut: { at: 2, heard } });
      await it.link.confirm();
      expect(it.state).toEqual({ state: 'away' });
      line.cut = null;
      await it.link.sync();
      expect(it.state.state).toBe(heard ? 'kept' : 'offer');
      if (!heard) await it.link.decline();
      expect(it.link.guest).toEqual(heard ? null : mine);
    }
  });
  it('is offered for as long as the account has no room for all of it', async () => {
    const mine = played(red);
    const account = signIn();
    account.write(some({ builds: Array.from({ length: KEPT.builds }, (_, i) => build('Bộ ' + i)) }));
    const it = open();
    await it.link.sync();
    await it.link.decline();
    await it.link.confirmGuest();
    expect([account.profile.record, account.profile.builds.length]).toEqual([mine.record, KEPT.builds]);
    expect(it.link.guest).toEqual(mine);
    account.write({ ...account.profile, builds: account.profile.builds.slice(0, 3) });
    await it.link.sync();
    await it.link.confirmGuest();
    expect(account.profile.builds.map((b) => b.name)).toContain('Đỏ');
    expect(it.link.guest).toBeNull();
  });
});

describe('several accounts on one browser', () => {
  it('take turns without a question, and get back what they had not handed in', async () => {
    const [one, other] = [new Account(), new Account()];
    one.write(red);
    other.write(blue);
    const it = open();
    signIn(one);
    await it.link.sync();
    // He plays without a network, and then somebody else signs in.
    const mine = played(join(gather()!, some({ record: run(30), builds: [build('Riêng')] })));
    signIn(other);
    await it.link.sync();
    expect(it.state.state).toBe('kept');
    expect(gather()!.record).toEqual(blue.record);
    expect(other.profile.builds).toEqual(blue.builds);
    signIn(one);
    await it.link.sync();
    expect(holds(gather()!, mine)).toEqual([]);
    expect(holds(one.profile, mine)).toEqual([]);
    expect(one.profile.duels).toEqual({});
  });
  it('keep what one of them had no room for until its owner is back', async () => {
    const [one, other] = [new Account(), new Account()];
    one.write(some({ builds: Array.from({ length: KEPT.builds }, (_, i) => build('Bộ ' + i)) }));
    other.write(blue);
    const it = open();
    const waiting = () => (it.state as TowerState & { state: 'kept' }).waiting?.builds.map((b) => b.name);
    signIn(one);
    await it.link.sync();
    saveNamed('Riêng', { formation: 'peacock', blade: 'slash', bond: undefined });
    await it.link.sync();
    expect(waiting()).toEqual(['Riêng']);
    signIn(other);
    await it.link.sync();
    expect([waiting(), library().map((b) => b.name)]).toEqual([undefined, ['Đỏ']]);
    expect(other.profile.builds).toEqual(blue.builds);
    signIn(one);
    for (let i = 0; i < 2; i++) {
      await it.link.sync();
      expect(waiting()).toEqual(['Riêng']);
    }
    // Another device makes room.
    one.write({ ...one.profile, builds: one.profile.builds.slice(0, 3) });
    await it.link.sync();
    expect(one.profile.builds.map((b) => b.name)).toContain('Riêng');
    expect(waiting()).toBeUndefined();
  });
  it('are asked when a new one could take it along', async () => {
    signIn().write(red);
    const it = open();
    await it.link.sync();
    signIn();
    await it.link.sync();
    expect(it.state).toMatchObject({ state: 'offer', other: true, there: blankProfile() });
    await it.link.confirm();
    expect(holds(line.account!.profile, red)).toEqual([]);
    expect(it.link.guest).toBeNull();
  });
});

it('keeps all the builds in the account until he has said which ones stay', async () => {
  const all = Array.from({ length: ROOM.builds }, (_, i) => build('Bộ ' + i));
  const mine = played(some({ builds: all }));
  const account = signIn();
  account.write(some({ builds: [build('Xưa'), build('Bộ 0', { blade: 'slash' })] }));
  const it = open();
  await it.link.sync();
  expect(it.state).toMatchObject({ state: 'offer', crowded: { builds: { length: ROOM.builds + 2 } } });
  await it.link.confirm();
  const { crowded, profile } = it.state as TowerState & { state: 'kept' };
  expect(crowded).toEqual(listsOf(profile));
  expect(profile.builds).toHaveLength(ROOM.builds + 2);
  expect(gather()!.builds).toEqual(mine.builds);
  // Meanwhile another device adds one, which he has not seen and so cannot have meant.
  account.write({ ...account.profile, builds: [...account.profile.builds, build('Khác')] });
  await it.link.choose({ builds: profile.builds.slice(0, 5), presets: [] });
  expect(account.profile.builds.map((b) => b.name).sort()).toEqual([...profile.builds.slice(0, 5).map((b) => b.name), 'Khác'].sort());
  expect(gather()!.builds).toHaveLength(6);
  expect((it.state as TowerState & { state: 'kept' }).crowded).toBeNull();
});

it('goes on with everything else when the account has no room for one more build', async () => {
  const account = signIn();
  account.write(some({ builds: Array.from({ length: KEPT.builds - 1 }, (_, i) => build('Bộ ' + i)) }));
  const it = open();
  played(some({ builds: [build('Riêng')] }));
  await it.link.sync();
  await it.link.confirm();
  expect(account.profile.builds).toHaveLength(KEPT.builds);
  saveNamed('Thêm', { formation: 'peacock', blade: 'slash', bond: undefined });
  played(join(gather()!, some({ record: run(30) })));
  const own = library().map((b) => b.name);
  await it.link.sync();
  // The record is safe, the build stays here, and he hears of it.
  expect(account.profile.record).toEqual(run(30));
  expect(account.profile.builds).toHaveLength(KEPT.builds);
  expect(library().map((b) => b.name)).toEqual(own);
  const kept = () => it.state as TowerState & { state: 'kept' };
  expect(kept()).toMatchObject({ state: 'kept', waiting: { builds: [{ name: 'Thêm' }], presets: [] }, crowded: { builds: { length: KEPT.builds + 1 } } });
  // The same after the page was opened anew. And nothing is sent that has been turned down before.
  line.asked = [];
  const again = open();
  await again.link.sync();
  expect(line.asked).toEqual(['look']);
  expect(again.state).toEqual(it.state);
  const all = kept().crowded!.builds;
  const stay = all.filter((b) => ['Thêm', 'Riêng', 'Bộ 3'].includes(b.name));
  await again.link.choose({ builds: stay, presets: [] });
  expect(account.profile.builds).toEqual(stay);
  expect(gather()!.builds).toEqual(stay);
  expect(again.state).toMatchObject({ state: 'kept', crowded: null, waiting: null });
});

it('starts another import for another account when the answer of the first was lost', async () => {
  played(red);
  const [one, other] = [signIn(), new Account()];
  one.write(blue);
  const it = open();
  await it.link.sync();
  line.cut = { at: line.asked.length + 2, heard: true };
  await it.link.confirm();
  const [{ id }] = one.imports;
  line.cut = null;
  signIn(other).write(blue);
  await it.link.sync();
  await it.link.confirm();
  expect(other.imports).toHaveLength(1);
  expect(other.imports[0].id).not.toBe(id);
  expect(holds(other.profile, red)).toEqual([]);
});

it('does not take a refusal for an account that takes nothing', async () => {
  const account = signIn();
  played(red);
  const it = open();
  await it.link.sync();
  await it.link.confirm();
  const [{ id }] = kept(it).imports;
  // Its days are over while the page is open.
  account.imports[0].at -= DAYS;
  expect(await it.link.undo(id)).toBe(false);
  expect(it.state).toMatchObject({ state: 'kept', imports: [] });
  // And this one does take nothing.
  account.held = 'Tài khoản đang chờ xóa.';
  expect(await it.link.undo(id)).toBe(false);
  expect(it.state).toEqual({ state: 'held', why: 'Tài khoản đang chờ xóa.' });
});

it('takes nothing back before the account has heard of what was reached since', async () => {
  signIn();
  played(red);
  const it = open();
  await it.link.sync();
  await it.link.confirm();
  const { imports } = it.state as TowerState & { state: 'kept' };
  played(join(gather()!, some({ record: run(40) })));
  expect(await it.link.undo(imports[0].id)).toBe(false);
  expect(line.account!.profile.record).toEqual(run(40));
  expect((it.state as TowerState & { state: 'kept' }).imports).toMatchObject([{ later: true }]);
  // Now he knows.
  expect(await it.link.undo(imports[0].id)).toBe(true);
  expect(gather()).toEqual(blankProfile());
});

describe('the settings', () => {
  it('go with the account, the newest first, and the rest stays with the device', async () => {
    const account = signIn();
    account.choices = { language: { at: 5000, value: 'en' }, radar: { at: 5000, value: true } };
    writeChosen({ language: 'vi', largeText: true, quality: 'low', music: 25 });
    const it = open(false);
    await it.link.sync();
    // What was set before anybody wrote down when gives way to the account.
    expect(readChosen()).toEqual({ language: 'en', radar: true, largeText: true, quality: 'low', music: 25 });
    expect(it.chosen).toEqual([readChosen()]);
    expect(account.choices.largeText).toEqual({ at: 0, value: true });
    expect(Object.keys(account.choices).sort()).toEqual(['language', 'largeText', 'radar']);
    const [before, after] = [readChosen(), { ...readChosen(), language: 'vi' as const, music: 50 as const }];
    writeChosen(after);
    it.link.chose(before, after);
    await it.link.sync();
    expect(account.choices.language).toEqual({ at: expect.any(Number), value: 'vi' });
    // Given back to the device, on another one as well. Nobody is so quick that it is the same millisecond.
    await new Promise((done) => setTimeout(done, 5));
    writeChosen({});
    it.link.chose(after, {});
    await it.link.sync();
    expect(account.choices.language).toEqual({ at: expect.any(Number) });
    on(new Drawer());
    writeChosen({ language: 'en', quality: 'high' });
    const other = open();
    await other.link.sync();
    expect(readChosen()).toEqual({ quality: 'high' });
    // A page on which nobody plays the Tower has asked for nothing else.
    expect(new Set(line.asked)).toEqual(new Set(['look', 'settings']));
  });
});

describe('a run that the board has counted', () => {
  const waiting = () => (JSON.parse(page.getItem('hon-kiem.tower') ?? '{}').runs ?? []) as { run: string }[];
  /** The ash of a run, as the end of it asks for it. */
  const broughtBy = (it: { state: TowerState }, run: string) => kept(it).brought?.find((one) => one.run === run)?.ash;
  async function fighter() {
    const account = signIn();
    account.write(some({ days: [20000] }));
    account.today = { paid: 0, most: 210 };
    const it = open();
    await it.link.sync();
    expect(it.link.wanted).toBe(true);
    return { account, it };
  }
  const reached = (wave: number) => {
    const id = randomUUID();
    line.proven.set(id, wave);
    return id;
  };
  it('brings what it is worth, and only once', async () => {
    const { account, it } = await fighter();
    const id = reached(12);
    it.link.earned(id);
    await it.link.sync();
    expect(it.state).toMatchObject({ state: 'kept', brought: [{ run: id, wave: 12, ash: 12 }], today: { paid: 12, most: 210 }, profile: { proven: { wave: 12 } } });
    expect(waiting()).toEqual([]);
    // He gives himself another name, and the board counts the same run again. What it has brought still stands there.
    it.link.earned(id);
    expect(broughtBy(it, id)).toBe(12);
    await it.link.sync();
    expect(broughtBy(it, id)).toBe(12);
    expect([account.today, waiting()]).toEqual([{ paid: 12, most: 210 }, []]);
  });
  it('is not taken for another one, in whatever order they are counted', async () => {
    const { it } = await fighter();
    const [first, second, early, last] = [reached(12), reached(4), reached(30), reached(8)];
    it.link.earned(first);
    await it.link.sync();
    expect(broughtBy(it, first)).toBe(12);
    // The board is slow this time.
    line.board = 502;
    it.link.earned(second);
    await it.link.sync();
    expect([broughtBy(it, second), kept(it).today]).toEqual([undefined, { paid: 12, most: 210 }]);
    line.board = 200;
    await it.link.sync();
    expect([broughtBy(it, second), kept(it).today]).toEqual([4, { paid: 16, most: 210 }]);
    // One that was played earlier is counted after the last one.
    it.link.earned(last);
    await it.link.sync();
    it.link.earned(early);
    await it.link.sync();
    expect([last, early].map((run) => broughtBy(it, run))).toEqual([8, 30]);
  });
  it('waits while the board, the world or the key is away, and the Tower is kept all the same', async () => {
    const { account, it } = await fighter();
    it.link.earned(reached(9));
    for (const [board, world] of [[502, 200], [429, 200]]) {
      Object.assign(line, { board, world });
      await it.link.sync();
      expect([it.state.state, waiting().length]).toEqual(['kept', 1]);
    }
    line.board = 200;
    line.meanwhile = (asked) => (line.world = asked === 'board' ? 503 : 200);
    await it.link.sync();
    expect([it.state.state, waiting().length]).toEqual(['kept', 1]);
    line.meanwhile = null;
    line.world = 200;
    await it.link.sync();
    expect([account.today!.paid, waiting()]).toEqual([9, []]);
  });
  it('is forgotten when nobody has proven it, or it belongs to somebody else', async () => {
    const { it } = await fighter();
    it.link.earned(randomUUID());
    await it.link.sync();
    expect(waiting()).toEqual([]);
    const id = reached(5);
    it.link.earned(id);
    // Somebody else signs in: they get nothing for it, and it waits for its owner.
    const owner = line.account!;
    const other = signIn();
    other.today = { paid: 0, most: 210 };
    other.write(blue);
    await it.link.sync();
    expect([other.today.paid, waiting().length]).toEqual([0, 1]);
    signIn(owner);
    await it.link.sync();
    expect([owner.today!.paid, waiting()]).toEqual([5, []]);
  });
  it('waits for a fighter, and counts for the record until there is one', async () => {
    const account = signIn();
    const it = open();
    await it.link.sync();
    it.link.earned(reached(8));
    await it.link.sync();
    expect(account.profile.proven?.wave).toBe(8);
    line.asked = [];
    await it.link.sync();
    expect(line.asked).not.toContain('board');
    expect(waiting()).toHaveLength(1);
    account.today = { paid: 0, most: 210 };
    await it.link.sync();
    expect([account.today.paid, waiting()]).toEqual([8, []]);
  });
  it('takes nothing away that was saved while the answer was under way', async () => {
    const { account, it } = await fighter();
    it.link.earned(reached(3));
    line.meanwhile = (asked) => asked === 'receipt' && saveNamed('Vừa lưu', { formation: 'peacock', blade: 'crush', bond: undefined });
    await it.link.sync();
    line.meanwhile = null;
    expect(library().map((b) => b.name)).toEqual(['Vừa lưu']);
    await it.link.sync();
    expect(account.profile.builds.map((b) => b.name)).toEqual(['Vừa lưu']);
    expect(gather()!.record?.wave).toBe(3);
  });
});
