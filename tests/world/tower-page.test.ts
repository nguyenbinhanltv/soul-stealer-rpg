/** From a run on one browser to the ash of the fighter and the record on another: the page, the board and the world as they
 * are, and nothing between them but the page. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { deflateRawSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { bundleRules } from '../../scripts/rules.ts';
import { createApi } from '../../server/api.ts';
import { Judge } from '../../server/judge.ts';
import { PLAYER_HEADER, seedOf, type Fate } from '../../server/protocol.ts';
import { Reader, Signer } from '../../server/receipt.ts';
import { Shelf } from '../../server/shelf.ts';
import { dayOf, Store } from '../../server/store.ts';
import { checkWallets } from '../../server/world/books';
import { FORMATIONS } from '../../src/game/config';
import { replay } from '../../src/game/replay';
import { Ladder } from '../../src/net/ladder';
import { TowerLink, type TowerState } from '../../src/net/tower';
import { adopt, gather } from '../../src/storage/tower';
import { blankProfile, join, readProfile } from '../../src/tower/profile';
import { ashFor } from '../../src/tower/rewards';
import { HudStore } from '../../src/ui/store';
import { receiptKeys } from '../receiptKeys';
import { cutShort, otherwise, playUntil } from '../tapes';
import { holds } from '../towers';
import type { Browser } from './browsers';
import { fighter, lodge, rows, type Town } from './household';

const { secret, known } = receiptKeys();
const closing: (() => void)[] = [];
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
  vi.unstubAllGlobals();
});

/** Its clock starts an hour ago and runs on while somebody plays. */
async function openBoard() {
  const clock = { now: Date.now() - 3600_000 };
  const store = new Store(':memory:');
  const shelf = new Shelf();
  shelf.own = shelf.put((await bundleRules()).code);
  const judge = new Judge(store, shelf);
  const server = createServer(createApi({ store, judge, signer: new Signer(secret) }, () => clock.now));
  // The runs are played in this very process. On a slow machine that takes longer than an idle connection is kept, and the
  // next request would go out on one that is just being closed.
  server.keepAliveTimeout = 0;
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closing.push(() => {
    judge.close();
    server.closeAllConnections();
    server.close();
    store.close();
  });
  return { clock, rules: shelf.own, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
function play(ladder: Ladder, clock: { now: number }) {
  const { result, tape } = playUntil(3, ladder.begin());
  clock.now += result.time * 1000;
  ladder.finish(result, tape);
  return result;
}

const own = globalThis.fetch;
/** Whoever holds a device talks to the world with it, and plays on what it has saved. */
function drawers(t: Town, base = '') {
  let who: Browser;
  vi.stubGlobal('fetch', (path: string, options: RequestInit = {}) => {
    if (path.startsWith('/api/')) return own(base + path, options);
    if (path.startsWith('/world/')) return own(t.api + path, { ...options, headers: { ...options.headers, origin: t.origin, cookie: who.cookie } });
    return own(path, options);
  });
  /** A browser with a page that is open on it. */
  return (browser: Browser) => {
    const kept = new Map<string, string>();
    const drawer = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    const it = { state: { state: 'off' } as TowerState };
    const here = () => {
      who = browser;
      vi.stubGlobal('localStorage', drawer);
    };
    here();
    const link = new TowerLink({ idle: () => true, adopted: () => undefined, chose: () => undefined, tell: (state) => (it.state = state) });
    closing.push(() => link.dispose());
    return Object.assign(it, { link, here });
  };
}

it.skipIf(!process.env.WORLD_TEST_DB)('carries what was reached from one browser through the account to the next', () =>
  lodge(async (t, pg, store) => {
    const board = await openBoard();
    const device = drawers(t, board.base);

    const a = t.browser('Mozilla/5.0 (Android) Chrome/140');
    const phone = device(a);
    adopt(readProfile({ ...blankProfile(), foes: { kasa: 7 }, builds: [{ name: 'Đỏ', blade: 'crush', formation: Object.keys(FORMATIONS)[0], attempts: 1, best: 3, parries: 0 }], days: [20000] }));
    const guest = gather()!;
    await phone.link.sync();
    expect(phone.state).toEqual({ state: 'off' });
    await a.signIn('river', fighter);
    await phone.link.sync();
    expect(phone.state).toMatchObject({ state: 'offer', here: guest, there: blankProfile() });
    await phone.link.confirm();
    expect(phone.state).toMatchObject({ state: 'kept', profile: guest, today: { paid: 0 } });

    const hud = new HudStore();
    const ladder = new Ladder(hud, true, phone.link);
    closing.push(() => ladder.dispose());
    const ready = () => vi.waitFor(() => expect((ladder as unknown as { tickets: { usual: object | null } }).tickets.usual).not.toBeNull(), { timeout: 30_000 });
    await ready();
    const ash = (await store().lookup(a.token))!.hero.ash;
    const result = play(ladder, board.clock);
    expect(result.wave).toBeGreaterThan(1);
    await ladder.sign('Lan');
    expect(hud.get().entry).toMatchObject({ state: 'placed' });
    await vi.waitFor(() => expect(phone.state).toMatchObject({ brought: [{ run: (hud.get().entry as { run: string }).run, wave: result.wave, ash: ashFor(result) }] }), { timeout: 30_000 });
    expect((await store().lookup(a.token))!.hero.ash).toBe(ash + ashFor(result));
    expect(await rows(pg, "SELECT command FROM world_receipt WHERE source LIKE 'tower/%'")).toHaveLength(1);
    expect(await checkWallets(pg)).toMatchObject({ unbalanced: false, rewardAsh: ashFor(result), richDays: 0 });

    const b = t.browser();
    await b.signIn('river');
    const desk = device(b);
    await desk.link.sync();
    const { wave, points, time } = result;
    expect(desk.state).toMatchObject({ state: 'kept', profile: { record: { wave, points, time }, proven: { wave, points, time } } });
    const there = gather()!;
    expect(holds(there, guest)).toEqual([]);
    expect(there.record).toEqual({ wave, points, time });

    // The phone goes on while the desk does, and in the end both have everything.
    adopt(join(there, { ...blankProfile(), foes: { kasa: 50 } }));
    await desk.link.sync();
    phone.here();
    adopt(join(gather()!, { ...blankProfile(), duels: { kasa: { time: 20, unscathed: true } } }));
    await phone.link.sync();
    expect(gather()).toMatchObject({ foes: { kasa: 50 }, duels: { kasa: { time: 20, unscathed: true } }, record: { wave, points, time } });

    // Taking the import back leaves what the board has proven, and the ash stays where it is.
    const { imports } = phone.state as TowerState & { state: 'kept' };
    expect(imports).toMatchObject([{ later: true }]);
    expect(await phone.link.undo(imports[0].id)).toBe(true);
    expect(gather()).toMatchObject({ builds: [], days: [], record: { wave, points, time } });
    desk.here();
    await desk.link.sync();
    expect(gather()).toMatchObject({ builds: [], days: [], duels: {} });
    expect((await store().lookup(b.token))!.hero.ash).toBe(ash + ashFor(result));
  }, { features: 'all,account,tower', receipts: new Reader(known) }), 180_000);

it.skipIf(!process.env.WORLD_TEST_DB)('takes back only the last import, and tells a page that shows an older one', () =>
  lodge(async (t) => {
    const device = drawers(t);
    const reached = (wave: number) => readProfile({ ...blankProfile(), record: { wave, points: wave * 100, time: wave * 40 } });
    const bring = async (wave: number) => {
      const browser = t.browser();
      await browser.signIn('river');
      const it = device(browser);
      adopt(reached(wave));
      await it.link.sync();
      expect(it.state.state).toBe('offer');
      await it.link.confirm();
      return it;
    };
    const seen = (it: { state: TowerState }) => it.state as TowerState & { state: 'kept' };
    const phone = await bring(7);
    const [{ id }] = seen(phone).imports;
    const desk = await bring(12);
    phone.here();
    expect(await phone.link.undo(id)).toBe(false);
    expect(phone.state).toMatchObject({ state: 'kept', profile: { record: { wave: 12 } }, imports: [{ id: seen(desk).imports[0].id }, { id }] });
    // The one that is now the last goes, and then its own.
    expect(await phone.link.undo(seen(phone).imports[0].id)).toBe(true);
    expect([gather()!.record?.wave, phone.link.guest]).toEqual([7, null]);
    expect(await phone.link.undo(id)).toBe(true);
    expect([gather()!.record, phone.link.guest?.record?.wave]).toEqual([null, 7]);
    // The desk hears of it, and what it had brought is there to be added again.
    desk.here();
    await desk.link.sync();
    expect([gather()!.record, desk.link.guest?.record?.wave]).toEqual([null, 12]);
  }, { features: 'all,account,tower', receipts: new Reader(known) }), 120_000);

it.skipIf(!process.env.WORLD_TEST_DB)('pays for a run, and nobody for the trial of the day, whatever is made of its tape', () =>
  lodge(async (t, pg, store) => {
    const board = await openBoard();
    const [one, two] = [t.browser(), t.browser()];
    await one.signIn('river', fighter);
    await two.signIn('brook', { ...fighter, name: 'Lam' });
    const ask = async (path: string, player: number, body?: object) => {
      const headers = { 'Content-Type': 'application/json', [PLAYER_HEADER]: `00000000-0000-4000-8000-${String(player).padStart(12, '0')}` };
      return (await own(`${board.base}/api/${path}`, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) })).json();
    };
    const ticket = async (daily: boolean): Promise<string> => (await ask('runs', 1, { rules: board.rules, daily })).run;
    /** Hands a run in to the board, and what that signs to the world. */
    const bring = async (who: Browser, player: number, run: string, tape: Uint8Array) => {
      const { details: _, ...result } = replay(tape, seedOf(run), 1e6);
      let fate: Fate = await ask('scores', player, { run, name: 'Player ' + player, ...result, tape: deflateRawSync(tape).toString('base64'), prove: true });
      while (fate.state === 'checking') {
        await new Promise((done) => setTimeout(done, 300));
        fate = await ask('runs/' + run, player);
      }
      expect(fate).toMatchObject({ state: 'placed' });
      const { receipt } = await ask(`receipts/${run}?account=${(await who.tower()).account}`, player);
      return receipt ? (await who.tower({ action: 'receipt', receipt })).status : 'not signed';
    };
    const ashOf = async (who: Browser) => (await store().lookup(who.token))!.hero.ash;
    const had = [await ashOf(one), await ashOf(two)];

    // All of it on one day, also when midnight would fall into the half hour that they play.
    const half = 1800_000;
    if (dayOf(board.clock.now) !== dayOf(board.clock.now + half)) board.clock.now += half;
    const [mine, hers, cut, other, usual] = [await ticket(true), await ticket(true), await ticket(true), await ticket(true), await ticket(false)];
    const { tape } = playUntil(3, seedOf(mine)),
      { result, tape: further } = playUntil(2, seedOf(usual));
    board.clock.now += half;
    const heard = [await bring(one, 1, mine, tape), await bring(two, 2, hers, tape), await bring(two, 3, cut, cutShort(tape)), await bring(two, 4, other, otherwise(tape).split)];
    expect(heard).toEqual(['not signed', 'not signed', 'not signed', 'not signed']);
    expect([await ashOf(one), await ashOf(two)]).toEqual(had);
    expect((await ask('scores?span=day', 1)).total).toBe(4);
    expect(ashFor(result)).toBeGreaterThan(0);
    expect(await bring(one, 1, usual, further)).toBe(200);
    expect([await ashOf(one), await ashOf(two)]).toEqual([had[0] + ashFor(result), had[1]]);
    expect(await rows(pg, "SELECT source FROM world_receipt WHERE source LIKE 'tower/%'")).toEqual([{ source: 'tower/' + usual }]);
  }, { features: 'all,account,tower', receipts: new Reader(known) }), 180_000);
