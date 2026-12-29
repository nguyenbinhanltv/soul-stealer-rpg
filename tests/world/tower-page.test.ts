/** From a run on one browser to the ash of the fighter and the record on another: the page, the board and the world as they
 * are, and nothing between them but the page. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, it, vi } from 'vitest';
import { bundleRules } from '../../scripts/rules.ts';
import { createApi } from '../../server/api.ts';
import { Judge } from '../../server/judge.ts';
import { Reader, Signer } from '../../server/receipt.ts';
import { Shelf } from '../../server/shelf.ts';
import { Store } from '../../server/store.ts';
import { checkWallets } from '../../server/world/books';
import { FORMATIONS } from '../../src/game/config';
import { outcomeOf } from '../../src/game/replay';
import { createSim } from '../../src/game/sim';
import { recorded } from '../../src/game/tape';
import { Ladder } from '../../src/net/ladder';
import { TowerLink, type TowerState } from '../../src/net/tower';
import { adopt, gather } from '../../src/storage/tower';
import { blankProfile, join, readProfile } from '../../src/tower/profile';
import { ashFor } from '../../src/tower/rewards';
import { HudStore } from '../../src/ui/store';
import { Bot, IDLE, SENSIBLE } from '../bot';
import { receiptKeys } from '../receiptKeys';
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
  return { clock, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
/** Fights until the third wave and then puts up with everything. */
function play(ladder: Ladder, clock: { now: number }) {
  const seed = ladder.begin();
  const sim = recorded(createSim());
  sim.startRun({ seed, biome: 'winter' });
  const bot = new Bot(seed, SENSIBLE);
  while (sim.state.phase === 'playing') {
    sim.step(sim.state.wave.number < 3 ? bot.decide(sim.state) : IDLE);
    sim.drainEvents();
  }
  const { details: _, ...result } = outcomeOf(sim.state);
  clock.now += result.time * 1000;
  ladder.finish(result, sim.takeTape());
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
