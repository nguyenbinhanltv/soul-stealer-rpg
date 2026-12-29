import { EventEmitter } from 'node:events';
import { createElement } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WorldGame } from '../../server/world/game';
import { Region, type Instruction, type RegionEvent } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { PLAYER } from '../../src/game/config';
import { Party } from '../../src/ui/WorldPanels';
import { freshHero, type Area } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { beside, follow, routeTo, seekEvery, seekFor, startFollow, type Terrain } from '../../src/world/navigation';
import { HZ, key, neutral, type Pose, type Reply } from '../../src/world/protocol';
import { distance, move, places, stones, type Point } from '../../src/world/shore';
import { spoken } from './spoken';

afterEach(() => vi.restoreAllMocks());
const shore: Terrain = { area: 'shore', winter: false, iceOpen: true };
const hero = (name: string, flags = [...features]) => {
  const h = freshHero(name);
  h.quests.push('gate', 'ferry');
  unlock(h, flags, 0);
  return h;
};
/** A region with An, Bình and Chi. Only An and Bình share a party. */
function trio(area: Area = 'shore') {
  const said: string[] = [],
    refused: string[] = [];
  const region = new Region({ area, limit: 8, saved: null }, (e: RegionEvent) => {
    if (e.op === 'notice' && e.id === 'an') (e.refused ? refused : said).push(e.message);
  });
  region.zone.mobs.clear();
  for (const id of ['an', 'binh', 'chi'])
    region.handle({
      op: 'join',
      seats: [{ id, hero: hero(id), receipt: '', place: { ...initial(), area }, epoch: id, connected: true }],
    });
  const of = (id: string) => region.zone.people.get(id)!;
  let seq = 0;
  const act = (arg: string, party = ['an', 'binh']) =>
    region.handle({
      ...{ op: 'action', id: 'an', party },
      request: { op: 'action', epoch: 'an', seq: ++seq, version: 0, id: 'r' + seq, arg },
    } as Instruction);
  const steer = (id: string, x = 0, z = 0, keys = 0) =>
    region.handle({ op: 'input', id, seq: ++seq, data: { ...neutral(), x, z, keys } } as Instruction);
  /** Steps the region as the clients would, until `done` or for so many ticks. */
  const run = (ticks: number, each: (t: number) => void = () => {}, done = () => !of('an')?.walk) => {
    let n = 0;
    for (; n < ticks && !done(); n++) {
      steer('an');
      each(n);
      region.zone.mobs.clear();
      region.step();
    }
    return n;
  };
  return { region, said, refused, of, act, steer, run };
}

it('walks after a party member who moves, looks for the way at most twice a second and stops three metres away', () => {
  const { of, act, run, said, steer } = trio();
  Object.assign(of('an'), places.dock);
  Object.assign(of('binh'), { x: places.shrine.x, z: places.shrine.z });
  act('walk:ally:binh');
  const sought: number[] = [];
  const ticks = run(60 * HZ, (t) => {
    const at = of('an').walk!.after!.sought;
    if (at !== sought.at(-1)) sought.push(at);
    // Bình walks on for the first eight seconds.
    steer('binh', 0, t < 8 * HZ ? 1 : 0);
  });
  expect(ticks).toBeLessThan(60 * HZ);
  expect(said).toEqual(['Đã tới chỗ binh']);
  const left = distance(of('an'), of('binh'));
  expect(left).toBeLessThanOrEqual(beside);
  expect(left).toBeGreaterThan(beside - 0.3);
  expect(sought.length).toBeGreaterThan(3);
  expect(sought.slice(1).every((t, i) => t - sought[i] >= seekEvery)).toBe(true);
  expect(seekEvery).toBe(HZ / 2);
});
it('goes only to somebody of the own party who is here and connected, and says no more than that', () => {
  const { region, of, act, refused } = trio();
  const no = (arg: string, party?: string[]) => {
    act(arg, party);
    expect(of('an').walk, arg).toBeUndefined();
    return refused.splice(0);
  };
  const stranger = ['Chỉ đi tới người cùng nhóm'];
  // The same words for a stranger next door, for one who does not exist and for oneself.
  expect(no('walk:ally:chi')).toEqual(stranger);
  expect(no('walk:ally:nobody')).toEqual(stranger);
  expect(no('walk:ally:an')).toEqual(stranger);
  expect(no('walk:ally:binh', [])).toEqual(stranger);
  // In the party, on the other side of the water.
  expect(no('walk:ally:dung', ['an', 'dung'])).toEqual(['Đồng đội không ở vùng này']);
  region.handle({ op: 'presence', id: 'binh', epoch: 'binh', connected: false });
  expect(no('walk:ally:binh')).toEqual(['Đồng đội không ở vùng này']);
  for (const odd of ['walk:ally:', 'walk:ally:../binh', 'walk:ally:binh:1', 'walk:ally:' + 'b'.repeat(65)])
    expect(no(odd), odd).toHaveLength(1);
  // Roads that are closed stay closed for this one too.
  region.handle({ op: 'presence', id: 'binh', epoch: 'binh', connected: true });
  unlock(of('an').hero, ['realm'], 0);
  expect(no('walk:ally:binh')).toEqual(['Chưa mở dẫn đường']);
});
it('stops for a key, a fight, a blow nearby, a lost party and a member who goes away', () => {
  const ways: Record<string, [(w: ReturnType<typeof trio>) => void, string[]]> = {
    key: [({ steer }) => steer('an', 0, 1), []],
    swing: [({ steer }) => steer('an', 0, 0, key.slash), []],
    fight: [({ of }) => (of('an').combat = Infinity), ['Giao tranh · Đã dừng']],
    party: [({ region }) => region.handle({ op: 'part', id: 'an' }), ['Không còn cùng nhóm · Đã dừng dẫn đường']],
    gone: [({ region }) => region.handle({ op: 'remove', id: 'binh' }), ['Đồng đội không còn ở đây · Đã dừng']],
    offline: [
      ({ region }) => region.handle({ op: 'presence', id: 'binh', epoch: '', connected: false }),
      ['Đồng đội không còn ở đây · Đã dừng'],
    ],
    halt: [({ act }) => act('halt'), []],
  };
  for (const [name, [stop, words]] of Object.entries(ways)) {
    const w = trio();
    Object.assign(w.of('an'), places.dock);
    Object.assign(w.of('binh'), { x: places.shrine.x, z: places.shrine.z });
    w.act('walk:ally:binh');
    w.run(HZ);
    expect(w.of('an').walk, name).toBeDefined();
    stop(w);
    w.region.step();
    expect(w.of('an').walk, name).toBeUndefined();
    expect(w.said.slice(0, 1), name).toEqual(words);
    const { x, z } = w.of('an');
    for (let i = 0; i < 2 * HZ; i++) w.region.step();
    expect(distance({ x, z }, w.of('an')), name).toBeLessThan(name === 'key' || name === 'swing' ? 8 : 0.6);
  }
  // A blow that is about to fall next to the road.
  const w = trio();
  Object.assign(w.of('binh'), { x: places.shrine.x, z: places.shrine.z });
  w.act('walk:ally:binh');
  w.run(HZ / 2);
  const mob = w.region.zone.spawn('brute', { x: w.of('an').x + 2, z: w.of('an').z });
  Object.assign(mob, { warn: w.region.zone.t + 30, radius: 3 });
  w.steer('an');
  w.region.step();
  expect(w.said).toEqual(['Coi chừng đòn đánh · Đã dừng']);
});
it('drops a walk that still waited behind a save when the party ends', () => {
  const { region, of, act, said, run } = trio();
  Object.assign(of('binh'), { x: places.shrine.x, z: places.shrine.z });
  const wait = region as unknown as { waiting: boolean; held: unknown[] };
  wait.waiting = true;
  act('walk:ally:binh');
  act('halt');
  region.handle({ op: 'part', id: 'an' });
  expect(wait.held).toHaveLength(1);
  region.handle({ op: 'settled' } as Instruction);
  run(5, undefined, () => false);
  expect(of('an').walk).toBeUndefined();
  expect(said).toEqual([]);
});
it('reaches somebody beside a rock, gives up on one who keeps running, and never stands still for good', () => {
  for (const rock of stones) {
    const friend = { x: rock.x + 1.6, z: rock.z };
    const path = routeTo(places.dock, friend, shore);
    expect(path.length, rock.x + ' ' + rock.z).toBeGreaterThan(0);
    expect(distance(path.at(-1)!, friend)).toBeLessThan(beside);
  }
  const chase = (away: (t: number) => Point) => {
    const p = { x: places.dock.x, z: places.dock.z },
      walk = startFollow(p, 'ally:b', away(0), shore, 0)!;
    for (let t = 1; ; t++) {
      const step = follow(p, walk, away(t), shore, t);
      if (!step || 'code' in step) return [t, spoken(step)];
      move(p, step.x, step.z, PLAYER.speed / HZ, 'shore', false);
    }
  };
  // Always the same distance ahead on a circle: the walk ends after its time, not never.
  const ring = (t: number) => ({ x: places.gate.x + 30 * Math.cos(t / 90), z: places.gate.z + 30 * Math.sin(t / 90) });
  const [t, reason] = chase(ring);
  expect([undefined, 'Đồng đội còn đi xa · Đã dừng dẫn đường']).toContain(reason);
  expect(t).toBeLessThanOrEqual(seekFor);
});

/** Three swordsmen at a gateway with real regions, driven the way the clients do it. */
async function company() {
  const sent: Instruction[] = [];
  let now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const store = { restore: async () => null, restoreGate: async () => null, persist: async () => [] };
  const game = new WorldGame(store as unknown as WorldStore, vi.fn(), 8, async (boot, emit) => {
    const r = new Region(boot, emit);
    return {
      send: (m) => {
        if (['action', 'part'].includes(m.op)) sent.push(m);
        r.handle(m);
      },
      ask: async (q) => r.ask(q),
      dispose: () => {},
    };
  });
  await game.open();
  const join = (id: string) => {
    const ws = Object.assign(new EventEmitter(), {
      ...{ readyState: WebSocket.OPEN, bufferedAmount: 0, close: vi.fn(), terminate: vi.fn() },
      send: (m: string | Uint8Array) => typeof m === 'string' && replies.push(JSON.parse(m)),
    });
    const replies: Reply[] = [];
    game.join(ws as unknown as WebSocket, { id, hero: hero(id), place: initial(), receipt: '' }, false, '');
    const { epoch } = replies.find((r) => r.op === 'welcome') as { epoch: string };
    let seq = 0;
    return (arg: string) => {
      // The gateway takes three actions a second from one swordsman.
      now += 1000;
      ws.emit('message', JSON.stringify({ op: 'action', epoch, seq: ++seq, version: 0, id: id + seq, arg }));
    };
  };
  return { sent, join };
}
it('hands the party to the region with the walk and ends it as soon as the member has left', async () => {
  const { sent, join } = await company();
  const [an, binh] = ['an', 'binh', 'chi'].map(join);
  const walks = () =>
    sent.splice(0).flatMap((m) => (m.op === 'action' && m.request.arg.startsWith('walk:') ? [m.party] : []));
  an('walk:ally:chi');
  expect(walks().flat()).not.toContain('chi');
  an('team:invite-binh');
  binh('team:accept');
  sent.length = 0;
  an('walk:ally:binh');
  expect(walks()).toEqual([['an', 'binh']]);
  // The way to a landmark needs nobody, so nothing about the party goes along.
  an('walk:forge');
  expect(walks()).toEqual([undefined]);
  binh('team:leave');
  expect(sent.filter((m) => m.op === 'part')).toEqual([]);
  binh('team:invite-an');
  an('team:accept');
  an('walk:ally:binh');
  expect(walks()).toEqual([['binh', 'an']]);
  binh('team:leave');
  expect(sent.filter((m) => m.op === 'part')).toEqual([{ op: 'part', id: 'an' }]);
});
it('offers the walk beside a member who is here, and only while roads are open', () => {
  const nothing = () => {};
  const self = { ...places.dock, id: 'an', name: 'An' } as unknown as Pose;
  const mate = (id: string, extra = {}) => ({ ...self, max: 120, area: 'shore', goal: 'dock', id, name: id, ...extra });
  const page = (go?: (id: string) => void, members = [mate('an'), mate('binh')]) =>
    html(
      createElement(Party, {
        ...{ hero: hero('an'), self, actors: [self], area: 'shore', track: nothing, send: nothing, go },
        team: { op: 'team', members } as never,
      }),
    ).split('Đi tới').length - 1;
  expect(page(nothing)).toBe(1);
  expect(page()).toBe(0);
  expect(page(nothing, [mate('an'), mate('binh', { area: 'lake' })])).toBe(0);
  expect(page(nothing, [mate('an'), mate('binh', { online: false })])).toBe(0);
});
