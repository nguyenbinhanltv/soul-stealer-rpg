/** From a run on one browser to the ash of the fighter and the record on another: the page, the board and the world as they
 * are, and nothing between them but the page. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { deflateRawSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { bundleRules } from '../../scripts/rules.ts';
import { createApi } from '../../server/api.ts';
import { Judge } from '../../server/judge.ts';
import { PLAYER_HEADER, seedOf, type Fate, type RunResult } from '../../server/protocol.ts';
import { Reader, Signer } from '../../server/receipt.ts';
import { Shelf } from '../../server/shelf.ts';
import { Store } from '../../server/store.ts';
import { checkWallets } from '../../server/world/books';
import { FORMATIONS } from '../../src/game/config';
import { Ladder } from '../../src/net/ladder';
import { TowerLink, type TowerState } from '../../src/net/tower';
import { adopt, gather } from '../../src/storage/tower';
import { blankProfile, join, readProfile } from '../../src/tower/profile';
import { ashFor } from '../../src/tower/rewards';
import { HudStore } from '../../src/ui/store';
import { receiptKeys } from '../receiptKeys';
import { otherwise, playUntil } from '../tapes';
import { holds } from '../towers';
import type { Browser } from './browsers';
import { fighter, lodge, rows } from './household';

const own = globalThis.fetch;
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

it.skipIf(!process.env.WORLD_TEST_DB)('carries what was reached from one browser through the account to the next', () =>
  lodge(async (t, pg, store) => {
    const board = await openBoard();
    let who: Browser;
    vi.stubGlobal('fetch', (path: string, options: RequestInit = {}) => {
      if (path.startsWith('/api/')) return own(board.base + path, options);
      if (path.startsWith('/world/')) return own(t.api + path, { ...options, headers: { ...options.headers, origin: t.origin, cookie: who.cookie } });
      return own(path, options);
    });
    /** A browser with a page that is open on it. */
    const device = (browser: Browser) => {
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
    await vi.waitFor(() => expect(phone.state).toMatchObject({ brought: { wave: result.wave, ash: ashFor(result) } }), { timeout: 30_000 });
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

it.skipIf(!process.env.WORLD_TEST_DB)('pays once for a run of the trial of the day, however its tape is written and whoever brings it', () =>
  lodge(async (t, pg, store) => {
    const [one, two] = [t.browser(), t.browser()];
    await one.signIn('river', fighter);
    await two.signIn('brook', { ...fighter, name: 'Lam' });
    const boards = [await openBoard(), await openBoard()];
    const ask = async ({ base }: (typeof boards)[number], path: string, player: number, body?: object) => {
      const headers = { 'Content-Type': 'application/json', [PLAYER_HEADER]: `00000000-0000-4000-8000-${String(player).padStart(12, '0')}` };
      return (await own(`${base}/api/${path}`, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) })).json();
    };
    const ticket = async (board: (typeof boards)[number], player: number): Promise<string> => (await ask(board, 'runs', player, { rules: board.rules, daily: true })).run;
    /** Hands a run in to the board, and what that signs to the world. */
    const bring = async (board: (typeof boards)[number], who: Browser, player: number, run: string, { result, tape }: { result: RunResult; tape: Uint8Array }) => {
      let fate: Fate = await ask(board, 'scores', player, { run, name: 'Player ' + player, ...result, tape: deflateRawSync(tape).toString('base64'), prove: true });
      while (fate.state === 'checking') {
        await new Promise((done) => setTimeout(done, 20));
        fate = await ask(board, 'runs/' + run, player);
      }
      expect(fate).toMatchObject({ state: 'placed' });
      const { receipt } = await ask(board, `receipts/${run}?account=${(await who.tower()).account}`, player);
      return receipt ? (await who.tower({ action: 'receipt', receipt })).status : 'not signed';
    };
    const ashOf = async (who: Browser) => (await store().lookup(who.token))!.hero.ash;
    const had = [await ashOf(one), await ashOf(two)];

    const [board, fresh] = boards;
    const run = await ticket(board, 1),
      seed = seedOf(run);
    const his = playUntil(3, seed),
      hers = playUntil(2, seed);
    const tickets = [];
    for (let player = 2; player <= 7; player++) tickets.push(await ticket(board, player));
    const [again, also] = [await ticket(fresh, 8), await ticket(fresh, 9)];
    for (const { clock } of boards) clock.now += 1800_000;
    expect(await bring(board, one, 1, run, his)).toBe(200);
    const ways = Object.values(otherwise(his.tape));
    for (const [i, tape] of [his.tape, ...ways].entries()) expect(await bring(board, two, i + 2, tickets[i], { ...his, tape })).toBe('not signed');
    // A board that has lost its memory signs it once more, and then the world knows it.
    expect(await bring(fresh, two, 8, again, { ...his, tape: ways[0] })).toBe(409);
    expect([await ashOf(one), await ashOf(two)]).toEqual([had[0] + ashFor(his.result), had[1]]);
    // What she has played herself is hers.
    expect(await bring(board, two, 7, tickets[5], hers)).toBe(200);
    expect(await bring(fresh, one, 9, also, hers)).toBe(409);
    expect([await ashOf(one), await ashOf(two)]).toEqual([had[0] + ashFor(his.result), had[1] + ashFor(hers.result)]);
    expect(await rows(pg, "SELECT 1 FROM world_receipt WHERE source LIKE 'tower/%'")).toHaveLength(2);
  }, { features: 'all,account,tower', receipts: new Reader(known) }), 180_000);
