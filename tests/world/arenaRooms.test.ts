import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { Arena } from '../../server/world/arena';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import { initial, type LocationState, type Positions, type Receipt, type WorldStore } from '../../server/world/store';
import { arena as table, numbers, vigor } from '../../src/world/bouts';
import { freshHero, resolveHero, type Hero } from '../../src/world/build';
import { newStable } from '../../src/world/animals';
import { features, unlock, type Feature } from '../../src/world/journey';
import { HZ, key, neutral, type Frame, type Input, type Reply } from '../../src/world/protocol';
import { budget, journal } from '../../src/world/expedition';
import { camps, distance, origin, places } from '../../src/world/shore';
import { battleReceipt, ringCenter, truce, type ArenaView, type Match } from '../../src/world/versus';
import { player, type Fighter } from '../../src/world/hits';
import type { Settlement, Zone } from '../../src/world/zone';
import { decodeFrame } from '../../src/world/wire';
import { isolated } from './isolated';
import { textOf } from '../../src/world/say';

const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const fighter = (id: string, flags: readonly Feature[] = features): Hero => {
  const h = freshHero(id);
  h.linked = true;
  h.quests.push('lake');
  unlock(h, [...flags], 0);
  return h;
};
/** The gateway with everything beside it in one process, a database of heroes in memory, and a clock of the test's own. */
async function world({ limit = 4, rooms = 2, hold = false } = {}) {
  const start = 1_800_000_000_000,
    clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const parts: { arena?: Arena; shore?: Region; lake?: Region } = {},
    lose: Partial<Record<'arena' | 'shore' | 'lake', () => void>> = {},
    heroes = new Map<string, Hero>(),
    matches: Match[] = [],
    saved: Positions = [],
    waiting: (() => void)[] = [],
    fail = vi.fn();
  const store = {
    restore: async () => null,
    restoreGate: async () => null,
    save: async (p: Positions) => void saved.push(...p),
    keepRoad: async () => {},
    close: async () => {},
    persist: async (events: Settlement[]) => {
      const rows: Receipt[] = [];
      for (const { match } of events) {
        if (!match || matches.some((m) => m.id === match.id)) continue;
        if (hold) await new Promise<void>((go) => waiting.push(go));
        matches.push(match);
        for (const { id } of match.members) {
          const h = structuredClone(heroes.get(id)!);
          const message = textOf(battleReceipt(h, id, match, Date.now()));
          h.version++;
          heroes.set(id, h);
          rows.push({ id, hero: h, message });
        }
      }
      return rows;
    },
  };
  const game = new WorldGame(
    store as unknown as WorldStore,
    fail,
    limit,
    async (boot, emit, lost) => {
      const r = (parts[boot.area] = new Region(boot, emit));
      r.zone.mobs.clear();
      lose[boot.area] = lost;
      return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
    },
    '',
    rooms
      ? {
          limit: rooms,
          start: async (boot, emit, lost) => {
            const a = (parts.arena = new Arena(boot, emit));
            lose.arena = lost;
            return { send: (m) => a.handle(m), ask: async (q) => a.ask(q), dispose: () => {} };
          },
        }
      : undefined,
  );
  await game.open();
  const people: { drive: () => void }[] = [];
  const join = (
    id: string,
    { hero = fighter(id), place = {} as Partial<LocationState>, arena = false, resume = '', take = false } = {},
  ) => {
    if (!heroes.has(id)) heroes.set(id, hero);
    const replies: Reply[] = [],
      socket = new EventEmitter();
    let seq = 0,
      input: Input | undefined;
    const me = {
      epoch: '',
      frame: undefined as Frame | undefined,
      /** Everybody this page was ever told about since it was last welcomed. */
      seen: new Set<string>(),
      view: undefined as ArenaView | undefined,
      replies,
      get in() {
        return !!me.epoch;
      },
      get notes() {
        return replies.flatMap((r) => (r.op === 'notice' ? [r.message] : r.op === 'blocked' ? [r.message] : []));
      },
      get receipts() {
        return replies.flatMap((r) => (r.op === 'hero' && r.message ? [r.message] : []));
      },
      ws: undefined as unknown as WebSocket & { close: ReturnType<typeof vi.fn> },
      send: (m: object) => socket.emit('message', JSON.stringify({ epoch: me.epoch, seq: ++seq, ...m })),
      act: async (arg: string) => {
        // Three commands a second are allowed, and time only passes here when the test says so.
        clock.mockReturnValue(Date.now() + 1000);
        me.send({ op: 'action', version: 0, id: 'k' + seq, arg });
        await flush();
      },
      hold: (x: number, z: number, keys = 0) => (input = { x, z, keys }),
      drive: () => {
        if (input && ws.readyState === WebSocket.OPEN) me.send({ op: 'input', data: input });
      },
      drop: () => {
        ws.readyState = WebSocket.CLOSED;
        socket.emit('close');
      },
    };
    const ws = Object.assign(socket, {
      readyState: WebSocket.OPEN as number,
      bufferedAmount: 0,
      close: vi.fn(() => (ws.readyState = WebSocket.CLOSING)),
      terminate: vi.fn(() => (ws.readyState = WebSocket.CLOSED)),
      send: (m: string | Uint8Array) => {
        const r = typeof m === 'string' ? (JSON.parse(m) as Reply) : decodeFrame(m);
        if (r.op === 'frame') {
          me.frame = r;
          for (const [who] of r.actors) me.seen.add(who);
          return;
        }
        if (r.op === 'welcome') {
          me.epoch = r.epoch;
          me.seen.clear();
          seq = 0;
        }
        if (r.op === 'arena') me.view = r.view;
        replies.push(r);
      },
    });
    me.ws = ws as unknown as typeof me.ws;
    const account = { id, hero: heroes.get(id)!, place: { ...initial(), ...place }, receipt: '' };
    game.join(ws as unknown as WebSocket, account, take, resume, arena);
    people.push(me);
    return me;
  };
  /** So many ticks of everything, with what the gateway does in between. */
  const step = async (n = 1) => {
    for (let i = 0; i < n; i++) {
      if (i % 20 === 0) for (const p of people) p.drive();
      clock.mockReturnValue(Date.now() + 1000 / HZ);
      for (const part of [parts.shore, parts.lake, parts.arena]) part?.step();
      if (i % 8 === 0) await flush();
    }
    await flush();
  };
  return { game, parts, lose, heroes, matches, saved, waiting, fail, clock, join, step, start };
}
type World = Awaited<ReturnType<typeof world>>;
const freshPlayer = () => player('none', freshHero('none'));
const withFox = (id: string) => {
  const h = fighter(id);
  h.journey!.stable = { ...newStable(), owned: ['fox'], pet: 'fox' };
  return h;
};
async function arenaTest(options: Parameters<typeof world>[0], test: (w: World) => Promise<void>) {
  const w = await world(options);
  try {
    await test(w);
    expect(w.fail).not.toHaveBeenCalled();
  } finally {
    w.clock.mockRestore();
  }
}
/** Two who came straight from their session and have agreed. */
async function agreed(w: World, tail = '', [a, b] = ['a', 'b']) {
  const pair = [w.join(a, { arena: true }), w.join(b, { arena: true })] as const;
  await w.step(4);
  await pair[0].act('vs:invite:slash:' + b + tail);
  await pair[1].act('vs:accept:crush:' + a);
  return pair;
}
/** Both have moved and hit once, so the match counts. */
async function warmed(w: World, a: { hold: Function }, b: { hold: Function }) {
  a.hold(0, 0.2);
  b.hold(0, 0.2);
  await w.step(5 * HZ + 30);
  a.hold(0, 0, key.cast);
  b.hold(0, 0, key.cast);
  await w.step(20);
  a.hold(0, 0);
  b.hold(0, 0);
}

it('goes straight from the session into a match, with no place in any region', () =>
  arenaTest({ limit: 1 }, async (w) => {
    expect(w.join('x').in).toBe(true);
    expect(w.join('late').notes).toEqual(['Vùng đã đầy. Thử lại sau.']);
    const [a, b] = await agreed(w);
    expect([a.in, b.in]).toEqual([true, true]);
    for (const r of [w.parts.shore!, w.parts.lake!]) expect(['a', 'b'].some((id) => r.zone.people.has(id))).toBe(false);
    expect(w.parts.shore!.population).toBe(1);
    await w.step(8);
    expect(a.frame).toMatchObject({ area: 'lake', arena: true, duel: { opponents: ['b'], arena: true, count: 5 } });
    // The ice lake without its other people, and without its animals.
    expect([...a.seen].sort()).toEqual(['a', 'b']);
    expect(w.parts.arena!.match('a')!.z.mobs.size).toBe(0);
  }));
it('has the rules for falls only if both know them', () =>
  arenaTest({ rooms: 2 }, async (w) => {
    const without = features.filter((f) => f !== 'falls');
    w.heroes.set('d', fighter('d', without));
    await agreed(w);
    await agreed(w, '', ['c', 'd']);
    const rules = (id: string) => (w.parts.arena!.match(id) as unknown as { falls: boolean }).falls;
    expect([rules('a'), rules('c')]).toEqual([true, false]);
  }));
it('lets in only whoever can be found again, and only as many as it has room for', () =>
  arenaTest({ rooms: 1 }, async (w) => {
    const guest = fighter('guest');
    delete guest.linked;
    expect(w.join('guest', { hero: guest, arena: true }).notes).toEqual(['Liên kết tài khoản để vào Võ Đài.']);
    for (const id of ['a', 'b', 'c', 'd']) expect(w.join(id, { arena: true }).in).toBe(true);
    expect(w.join('e', { arena: true }).notes).toEqual(['Võ Đài đã đầy. Thử lại sau.']);
    // The world outside has nothing to do with it.
    expect(w.join('f').in).toBe(true);
  }));
it('shows each alone on the lake until a match, and never more matches than it may hold', () =>
  arenaTest({ rooms: 1 }, async (w) => {
    await agreed(w);
    const c = w.join('c', { arena: true }),
      d = w.join('d', { arena: true });
    await w.step(8);
    expect([...c.seen]).toEqual(['c']);
    expect(c.view).toMatchObject({ rooms: { on: 1, limit: 1 }, peers: [{ id: 'd' }] });
    await c.act('vs:invite:slash:d');
    await w.step(4);
    expect(d.view).toMatchObject({ from: { id: 'c', name: 'c' } });
    await d.act('vs:accept:slash:c');
    expect(d.notes.at(-1)).toContain('Các sàn đấu đều đang có trận');
    expect(w.parts.arena!.match('c')).toBeUndefined();
  }));

it('leaves the region as it should and comes back to the same spot with the companion as rested as before', () =>
  arenaTest({ limit: 2 }, async (w) => {
    const hero = fighter('a');
    hero.journey!.stable = { ...newStable(), owned: ['fox'], pet: 'fox' };
    const spot = { x: camps[0].x + 3, z: camps[0].z, hp: 60 },
      a = w.join('a', { hero, place: spot });
    w.join('x');
    await w.step(4);
    const { shore } = w.parts,
      body = shore!.zone.people.get('a')!;
    body.petTicks = 777;
    await a.act('trip:0:5');
    const before = { x: body.x, z: body.z };
    await a.act('arena:enter');
    expect(a.notes.at(-1)).toBe('Đã vào Võ Đài');
    expect(shore!.zone.people.has('a')).toBe(false);
    expect(body.trip).toBeUndefined();
    // Written down at once, so a crash of the machine loses nothing.
    expect(w.saved.at(-1)).toMatchObject(['a', { ...before, area: 'shore', hp: 60 }]);
    await w.step(2 * HZ);
    expect(a.frame).toMatchObject({ arena: true, area: 'lake' });
    // Somebody else has taken the place meanwhile.
    const y = w.join('y');
    expect(y.in).toBe(true);
    await a.act('arena:leave');
    expect(a.notes.at(-1)).toBe('Vùng đã đầy. Thử lại sau.');
    await w.step(4);
    expect(a.frame!.arena).toBe(true);
    y.drop();
    w.clock.mockReturnValue(Date.now() + 31000);
    for (const p of w.game.players.values()) if (p.ws) p.last = Date.now();
    w.game.tick();
    await a.act('arena:leave');
    const back = shore!.zone.people.get('a')!;
    expect(a.notes.at(-1)).toBe('Đã rời Võ Đài');
    expect(back).toMatchObject({ ...before, hp: 60, petTicks: 777 });
    expect(w.parts.arena!.population).toBe(0);
    await w.step(4);
    expect(a.frame!.arena).toBeUndefined();
  }));
const meadow = { x: camps[0].x + 3, z: camps[0].z };
type Page = Awaited<ReturnType<World['join']>>;
/** The ways to spend a visit, each from the world and back into it. The one that comes home may be another page. */
const visits: Record<string, (w: World, a: Page) => Promise<Page>> = {
  'without a match': async (w, a) => {
    await a.act('arena:enter');
    await w.step(3 * HZ);
    await a.act('arena:leave');
    return a;
  },
  'with a match': async (w, a) => {
    const b = w.join('bee', { arena: true });
    await a.act('arena:enter');
    await w.step(4);
    await a.act('vs:invite:slash:bee');
    await b.act('vs:accept:slash:a');
    await warmed(w, a, b);
    await w.step(40);
    await b.act('vs:leave');
    await w.step(4);
    expect(w.matches).toMatchObject([{ winner: 0, forfeited: 'bee' }]);
    await a.act('arena:leave');
    return a;
  },
  'with a lost connection in between': async (w, a) => {
    await a.act('arena:enter');
    a.drop();
    await w.step(10 * HZ);
    const again = w.join('a', { arena: true });
    await w.step(4);
    await again.act('arena:leave');
    return again;
  },
};
/** Everything somebody carries in the world that a visit could give back, carry along or hold still: what it is before, what
 * is read, and what may be left of it. `same` is to the point, `runs` ends at the same time of the clock as it would have
 * outside, `gone` is lost like after any other way out of the world. Whatever is not here is in the refusals below. */
const carried: [string, (p: Fighter, z: Zone) => void, (p: Fighter, z: Zone) => unknown, 'same' | 'runs' | 'gone'][] = [
  ['health', (p) => (p.hp = 37), (p) => p.hp, 'same'],
  ['place', () => {}, ({ x, z }) => [x, z], 'same'],
  ['rest of the dash', (p, z) => (p.dash = z.t + 90 * HZ), (p) => p.dash, 'runs'],
  ['rest of the second button', (p, z) => (p.cast = z.t + 90 * HZ), (p) => p.cast, 'runs'],
  ['rest of the perfect dodge', (p, z) => (p.cool = z.t + 90 * HZ), (p) => p.cool, 'runs'],
  ['time of the companion', (p) => (p.petTicks = 777), (p) => p.petTicks, 'same'],
  ['hunt', (p, z) => (p.trip = { end: z.t + 900 * HZ, start: z.t, route: [0] } as Fighter['trip']), (p) => p.trip, 'gone'],
  ['way it is led', (p) => (p.walk = { target: 'shrine' } as Fighter['walk']), (p) => p.walk, 'gone'],
  ['souls', (p) => (p.souls = 5), (p) => p.souls, 'same'],
  ['blessing', (p, z) => (p.blessing = z.t + 90 * HZ), (p) => p.blessing, 'runs'],
  ['ward', (p, z) => (p.artState.ward = { ...meadow, until: z.t + 9e3, post: 'camp' }), (p) => p.artState.ward, 'gone'],
  ['open window after a dodge', (p, z) => (p.artState.chase = z.t + 90 * HZ), (p) => p.artState.chase, 'gone'],
  ['still water', (p, z) => (p.still = z.t + 90 * HZ), (p) => p.still, 'gone'],
  ['moment no blow lands, of a jade', (p, z) => (p.turned = z.t + 90 * HZ), (p) => p.turned, 'gone'],
  ['health a jade would win back', (p, z) => (p.owed = { to: 'm', back: 9, until: z.t + 90 * HZ }), (p) => p.owed, 'gone'],
  ['kills towards a trial', (p) => (p.artState.kills = 3), (p) => p.artState.kills, 'gone'],
];
it.each(Object.keys(visits))('takes nothing back and gives nothing for a visit %s', (kind) =>
  arenaTest({}, async (w) => {
    const none = freshPlayer();
    let a = w.join('a', { place: meadow, hero: withFox('a') });
    await w.step(4);
    const { zone } = w.parts.shore!,
      body = zone.people.get('a')!;
    body.auto = false;
    for (const [, set] of carried) set(body, zone);
    // What ends at a time is compared by the clock on the wall, which goes on for everybody.
    const ends = (t: unknown) => Date.now() + (((t as number) - zone.t) * 1000) / HZ;
    const before = new Map(
      carried.map(([name, , read, left]) => [name, left === 'runs' ? ends(read(body, zone)) : structuredClone(read(body, zone))]),
    );
    const hero = structuredClone(w.heroes.get('a')!);
    a = await visits[kind](w, a);
    const back = zone.people.get('a')!;
    expect(back).not.toBe(body);
    for (const [name, , read, left] of carried) {
      const now = read(back, zone);
      if (left === 'same') expect(now, name).toEqual(before.get(name));
      else if (left === 'gone') expect(now, name).toEqual(read(none, zone));
      else {
        expect(ends(now), name).toBeGreaterThanOrEqual(before.get(name) as number);
        expect(ends(now), name).toBeLessThan((before.get(name) as number) + 1100);
      }
    }
    // Neither moment of safety survives, and only a match that was fought is worth one.
    expect(back.immune).toBe(0);
    expect(back.truce > zone.t).toBe(kind === 'with a match');
    expect(back.truce).toBeLessThanOrEqual(zone.t + truce);
    // What counts by the day is in the hero, and only a match writes there.
    if (kind !== 'with a match') expect(w.heroes.get('a')).toEqual(hero);
    expect(budget(journal(w.heroes.get('a')!)!, Date.now())).toEqual(budget(journal(hero)!, Date.now()));
  }),
);
it('ends the visit of somebody who stays away like any other, at the dock and without a truce', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a', { place: { ...meadow, hp: 37 } });
    await w.step(4);
    await a.act('arena:enter');
    a.drop();
    w.clock.mockReturnValue(Date.now() + 31000);
    w.game.tick();
    const [, place] = w.saved.at(-1)!;
    expect(place).toMatchObject({ ...origin, area: 'shore', hp: 37 });
    w.join('a', { place });
    expect(w.parts.shore!.zone.people.get('a')).toMatchObject({ truce: 0, immune: 0, hp: 37 });
  }));
it('keeps somebody dead for as long as they were, also if they come straight to the arena', () =>
  arenaTest({}, async (w) => {
    const readyAt = Date.now() + 60000,
      a = w.join('a', { place: { ...meadow, hp: 0, readyAt }, arena: true });
    await w.step(2 * HZ);
    await a.act('arena:leave');
    const { zone } = w.parts.shore!,
      back = zone.people.get('a')!;
    expect(back.hp).toBe(0);
    expect(Math.abs(Date.now() + ((back.dead - zone.t) * 1000) / HZ - readyAt)).toBeLessThan(50);
    expect(zone.respawn(back, false)).toBe(false);
  }));
it('takes the place in the circle of a lord and the mark of being untouched from whoever goes', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a', { place: { x: places.boss.x + 12, z: places.boss.z } });
    w.join('b', { place: { x: places.boss.x - 12, z: places.boss.z } });
    await w.step(4);
    const { zone } = w.parts.shore!;
    zone.summon('a');
    const lord = [...zone.mobs.values()].find((m) => m.kind === 'warden')!;
    Object.assign(lord, { until: 1e9 });
    expect(lord.circle!.untouched).toContain('a');
    await a.act('arena:enter');
    await w.step(4);
    expect(lord.circle).toEqual({ members: ['b'], untouched: ['b'] });
    await a.act('arena:leave');
    await w.step(4);
    expect(lord.circle).toEqual({ members: ['b', 'a'], untouched: ['b'] });
  }));
it('leaves whoever has fought alone once, and no longer than until the first thing they do', () =>
  arenaTest({}, async (w) => {
    // By itself he would strike back at once, and that ends it as well.
    let a = w.join('a', { place: { ...meadow, auto: false } });
    await w.step(4);
    const { zone } = w.parts.shore!,
      body = () => zone.people.get('a')!;
    /** Something that is about to strike where they stand. */
    const struck = async () => {
      const m = zone.spawn('husk', { x: body().x, z: body().z + 1.5 }),
        { hp } = body();
      Object.assign(m, { target: 'a', warn: zone.t + 3, radius: 2.65, face: Math.PI, anim: 'claw_windup' });
      await w.step(6);
      zone.mobs.clear();
      return body().hp < hp;
    };
    await visits['without a match'](w, a);
    expect(await struck()).toBe(true);
    await w.step(6 * HZ);
    a = await visits['with a match'](w, a);
    // Neither a step nor a way home ends it, and nothing is gained from a blow that cannot land.
    await a.act('walk:dock');
    expect(await struck()).toBe(false);
    expect(body().combat).toBeLessThanOrEqual(zone.t);
    const { truce: until } = body();
    expect(until).toBeGreaterThan(zone.t);
    a.hold(0, 0, key.slash);
    await w.step(20);
    a.hold(0, 0);
    expect(body().truce).toBe(0);
    expect(await struck()).toBe(true);
    // It is used up. Another visit brings none until another match is fought.
    await w.step(6 * HZ);
    await visits['without a match'](w, a);
    expect(body().truce).toBe(0);
  }));
it.each([
  ['the second button', (p: Fighter, z: Zone) => {
    z.spawn('husk', { x: p.x, z: p.z + 5 });
    Object.assign(p.input, { keys: key.cast });
  }],
  ['an order', undefined],
] as const)('ends the truce with %s as well', (_, press) =>
  arenaTest({}, async (w) => {
    const a = w.join('a', { place: { x: places.boss.x + 5, z: places.boss.z } });
    await w.step(4);
    const { zone } = w.parts.shore!,
      p = zone.people.get('a')!;
    Object.assign(p, { truce: zone.t + truce, auto: false, lastInput: zone.t });
    p.hero.quests.push('lake');
    if (press) press(p, zone);
    else await a.act('summon');
    await w.step(1);
    expect(p.truce).toBe(0);
  }),
);
it('gives no truce for a match that was given up before a blow had met anybody', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a', { place: meadow }),
      b = w.join('b', { arena: true });
    await a.act('arena:enter');
    await w.step(4);
    await a.act('vs:invite:slash:b');
    await b.act('vs:accept:slash:a');
    await w.step(6 * HZ);
    await b.act('vs:leave');
    await w.step(4);
    expect(w.matches).toMatchObject([{ winner: 0, forfeited: 'b' }]);
    await a.act('arena:leave');
    expect(w.parts.shore!.zone.people.get('a')!.truce).toBe(0);
  }));
it('lets nobody go in and out all the time, but always lets them out', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a'),
      b = w.join('b');
    await w.step(4);
    let times = 0;
    for (; times < 9; times++) {
      await a.act('arena:enter');
      if (!w.game.players.get('a')!.arena) break;
      await a.act('arena:leave');
      expect(w.game.players.get('a')!.arena).toBe(false);
    }
    expect(times).toBe(6);
    expect(a.notes.at(-1)).toContain('quá nhiều lần');
    // Nobody else pays for it, and a minute later it is forgotten.
    await b.act('arena:enter');
    expect(b.notes.at(-1)).toBe('Đã vào Võ Đài');
    w.clock.mockReturnValue(Date.now() + 60000);
    for (const p of w.game.players.values()) p.last = Date.now();
    await a.act('arena:enter');
    expect(a.notes.at(-1)).toBe('Đã vào Võ Đài');
  }));
it.each([
  ['in a fight', (w: World) => (w.parts.shore!.zone.people.get('a')!.combat = 1e9), 'thoát giao tranh'],
  [
    'chased',
    (w: World) => {
      const { zone } = w.parts.shore!,
        { x, z } = zone.people.get('a')!;
      Object.assign(zone.spawn('husk', { x, z: z + 9 }), { target: 'a' });
    },
    'thoát giao tranh',
  ],
  ['dead', (w: World) => Object.assign(w.parts.shore!.zone.people.get('a')!, { hp: 0, dead: 1e9 }), 'hồi sinh'],
  ['waiting for a dungeon', (w: World) => vi.spyOn(w.parts.shore!.rooms, 'occupied').mockReturnValue(true), 'hàng chờ'],
  ['training with a borrowed set', (w: World) => vi.spyOn(w.parts.shore!.dojo, 'active').mockReturnValue({} as never), 'bộ mượn'],
  [
    'in a trade',
    (w: World) => (w.parts.shore!.zone.people.get('a')!.hero.journey!.wallet = { deal: { id: 'd' } } as never),
    'trao đổi',
  ],
] as [string, (w: World) => unknown, string][])('does not let anybody out of the world who is %s', async (_, set, why) => {
  await arenaTest({}, async (w) => {
    const a = w.join('a');
    await w.step(4);
    set(w);
    await a.act('arena:enter');
    expect(a.notes.at(-1)).toContain(why);
    expect(w.parts.shore!.zone.people.has('a')).toBe(true);
    expect(w.parts.arena!.population).toBe(0);
  });
});
it('keeps the party together, which can see where somebody is, but moves nobody who is in the arena', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a'),
      b = w.join('b');
    await w.step(4);
    await a.act('team:invite-b');
    await b.act('team:accept');
    await b.act('arena:enter');
    const team = a.replies.findLast((r) => r.op === 'team') as { members: { id: string; arena?: true; boat?: string }[] };
    // Beside a boat is only who can get on it.
    expect(team.members.map((m) => [m.id, m.arena, !!m.boat])).toEqual([
      ['a', undefined, true],
      ['b', true, false],
    ]);
    await b.act('travel');
    expect(b.notes.at(-1)).toBe('Rời Võ Đài trước');
    await a.act('travel');
    expect(a.notes.at(-1)).toContain('Mọi thành viên');
    // The two of one party do not fight each other here either.
    await a.act('arena:enter');
    await a.act('vs:invite:slash:b');
    expect(a.notes.at(-1)).toContain('Cùng tổ không thể tỉ thí');
  }));

it('pays a match once, protects both, and lets neither of them on before it is written', () =>
  arenaTest({ hold: true }, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await b.act('vs:leave');
    expect(w.waiting).toHaveLength(1);
    await w.step(8);
    expect(a.frame!.duel).toBeUndefined();
    await a.act('arena:leave');
    expect(a.notes.at(-1)).toContain('Đang ghi kết quả');
    await a.act('vs:open:slash');
    expect(a.notes.at(-1)).toContain('hết bảo hộ');
    w.waiting.shift()!();
    await w.step(8);
    expect(w.matches).toHaveLength(1);
    expect(w.matches[0]).toMatchObject({ winner: 0, forfeited: 'b', arena: true, might: [1000, 1000] });
    expect(a.receipts).toEqual([expect.stringMatching(/^Võ Đài · Thắng · \d+% – \d+%$/)]);
    expect(b.receipts).toEqual([expect.stringMatching(/^Võ Đài · Rút lui/)]);
    const { record } = w.heroes.get('a')!.journey!;
    expect(record!.protection).toBeGreaterThan(Date.now());
    // Protection holds here as well, and nobody protected is offered to anybody.
    await a.act('vs:open:slash');
    expect(a.notes.at(-1)).toContain('hết bảo hộ');
    expect(a.view!.peers).toEqual([]);
    w.clock.mockReturnValue(Date.now() + 15000);
    await w.step(HZ);
    expect(a.view!.peers.map((p) => p.id)).toEqual(['b']);
    // The record keeps twelve, as for any duel.
    for (let i = 0; i < 14; i++) battleReceipt(w.heroes.get('a')!, 'a', { ...w.matches[0], id: 'm' + i }, Date.now());
    expect(w.heroes.get('a')!.journey!.record!.last).toHaveLength(12);
  }));
it('waits thirty seconds for a lost connection, and gives the match to whoever stayed after that', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    b.drop();
    await w.step(10 * HZ);
    // Another page of the same fighter that asks for the world comes back into the running match as well.
    const again = w.join('b');
    await w.step(8);
    expect(again.frame!.duel!.opponents).toEqual(['a']);
    expect(w.parts.shore!.zone.people.has('b')).toBe(false);
    again.drop();
    await w.step(31 * HZ);
    expect(w.matches).toMatchObject([{ winner: 0, forfeited: 'b' }]);
    expect(a.receipts).toHaveLength(1);
  }));
it('calls the match void and pays nobody when both block in the same tick, and one alone gives it away', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    const block = (id: string, other: string) => {
      const h = structuredClone(w.heroes.get(id)!);
      h.version++;
      h.journey!.friends!.blocks.push({ id: other, name: other });
      w.heroes.set(id, h);
      w.parts.arena!.handle({ op: 'update', id, hero: h });
    };
    block('a', 'b');
    block('b', 'a');
    await w.step(4);
    expect(w.matches).toEqual([]);
    for (const p of [a, b]) {
      expect(p.notes.filter((n) => n.includes('Trận đã hủy'))).toHaveLength(1);
      expect(p.receipts).toEqual([]);
    }
    const [c, d] = await agreed(w, '', ['c', 'd']);
    await warmed(w, c, d);
    block('c', 'd');
    await w.step(4);
    expect(w.matches).toMatchObject([{ winner: 1, forfeited: 'c' }]);
  }));
it('ends a match nobody has decided by the share of health that is left, and calls equal shares a draw', () =>
  arenaTest({}, async (w) => {
    const strong = fighter('a');
    Object.assign(strong, { xp: 108000 });
    w.heroes.set('a', strong);
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    const { fighters, score } = w.parts.arena!.match('a')!,
      [x, y] = ['a', 'b'].map((id) => fighters.get(id)!);
    for (const f of [x, y]) Object.assign(f.p, { hp: f.p.max / 2 });
    w.parts.arena!.match('a')!.end = w.parts.arena!.clock + 2;
    await w.step(8);
    expect(score).toEqual([50, 50]);
    expect(w.matches).toMatchObject([{ winner: null, score: [50, 50] }]);
    expect(a.receipts[0]).toContain('Hòa · 50% – 50%');
  }));
it.each([
  ['whoever has a hair more left', [50.9, 50.2], 0, [49.8, 49.1], [49, 49], 'Thắng · 49,8% – 49,1%'],
  ['nobody for the same', [50.5, 50.5], null, [49, 49], [49, 49], 'Hòa · 49% – 49%'],
] as const)('gives the match that ran out to %s, also when the whole points are alike', (_, left, winner, score, shown, told) =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    const match = w.parts.arena!.match('a')!;
    ['a', 'b'].forEach((id, i) => {
      const f = match.fighters.get(id)!,
        exact = (left[i] * f.own.health) / 100;
      f.p.hp = Math.ceil(exact);
      f.odd = f.p.hp - exact;
    });
    match.end = w.parts.arena!.clock + 2;
    await w.step(8);
    expect(match.score).toEqual(shown);
    expect(w.matches).toMatchObject([{ winner, score }]);
    expect(a.receipts[0]).toContain(told);
    expect(b.receipts[0]).toContain(winner === null ? 'Hòa' : 'Thua · 49,1% – 49,8%');
  }),
);
it('shows every whole point of the health that is lost', () =>
  arenaTest({}, async (w) => {
    await agreed(w);
    await w.step(5 * HZ + 2);
    const match = w.parts.arena!.match('a')!,
      { p } = match.fighters.get('b')!;
    expect(p.max).toBe(200);
    for (let points = 1; points < 100; points++) {
      p.hp = 200 - 2 * points;
      await w.step(1);
      expect(match.score[0]).toBe(points);
    }
  }));
it('ends every match in exactly one way when the arena or the whole server stops', () =>
  arenaTest({ hold: true }, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    const [c, d] = await agreed(w, '', ['c', 'd']);
    await warmed(w, c, d);
    await d.act('vs:leave');
    // The result of one match is certain and only being written. The other one is still going on.
    const { arena } = w.parts;
    w.lose.arena!();
    await vi.waitFor(() => expect(w.parts.arena).not.toBe(arena));
    w.waiting.shift()!();
    await w.step(8);
    const voided = (p: typeof a) => p.notes.filter((n) => n.includes('Trận đã hủy')).length;
    expect([a, b, c, d].map(voided)).toEqual([1, 1, 0, 0]);
    expect(w.matches).toMatchObject([{ winner: 0, forfeited: 'd' }]);
    expect(w.game.restarts.arena).toBe(1);
    // All four are back on the lake, connected and free.
    expect(w.parts.arena!.population).toBe(4);
    expect(a.frame).toMatchObject({ arena: true });
    expect(a.frame!.duel).toBeUndefined();
    await a.act('vs:invite:slash:b');
    await b.act('vs:accept:slash:a');
    await warmed(w, a, b);
    await w.game.stop();
    expect(w.matches).toHaveLength(1);
    expect([a, b].map((p) => p.receipts)).toEqual([[], []]);
  }));

it('makes the ring of Băng Hồ a door into the same rooms and brings both back to it', () =>
  arenaTest({}, async (w) => {
    const at = (x: number) => ({ area: 'lake' as const, x: ringCenter.x + x, z: ringCenter.z }),
      a = w.join('a', { place: at(-3) }),
      b = w.join('b', { place: at(3) });
    await w.step(8);
    expect(a.frame!.challenge).toMatchObject({ arena: true, peers: [{ id: 'b', might: 1000 }] });
    await a.act('vs:invite:slash:b:even:desk');
    await w.step(4);
    expect(b.frame!.challenge!.from).toMatchObject({ id: 'a', might: 1000, even: true });
    await b.act('vs:accept:slash:a:desk');
    await w.step(8);
    expect(w.parts.lake!.population).toBe(0);
    expect(a.frame).toMatchObject({ arena: true, duel: { arena: true } });
    expect(a.view!.match).toMatchObject({ even: true });
    await warmed(w, a, b);
    await a.act('vs:leave');
    await w.step(8);
    expect(w.matches).toMatchObject([{ even: true, arena: true, winner: 1, touch: [false, false] }]);
    expect(b.receipts[0]).toContain('Võ Đài · Cân bằng · Thắng');
    for (const p of [a, b]) expect(p.frame!.arena).toBeUndefined();
    const { people, spectators } = w.parts.lake!.zone;
    expect([...people.keys()].sort()).toEqual(['a', 'b']);
    expect(spectators.size).toBe(0);
    expect(distance(people.get('a')!, at(-3))).toBeLessThan(0.1);
    expect(w.parts.arena!.population).toBe(0);
  }));
/** Two who agree at the ring, fight and end it. */
async function fromTheRing(w: World) {
  const at = (x: number) => ({ area: 'lake' as const, x: ringCenter.x + x, z: ringCenter.z }),
    pair = [w.join('a', { place: at(-3) }), w.join('b', { place: at(3) })] as const;
  await w.step(8);
  await pair[0].act('vs:invite:slash:b');
  await pair[1].act('vs:accept:slash:a');
  await warmed(w, ...pair);
  return pair;
}
it('brings both back to the ring also when the world was being saved as their match ended', () =>
  arenaTest({ hold: true }, async (w) => {
    const [a, b] = await fromTheRing(w);
    await a.act('vs:leave');
    // The result takes longer than two seconds, so everything stands still until it is written.
    Object.assign(w.game.db, { pending: 1, oldest: Date.now() - 2500 });
    w.game.tick();
    w.waiting.shift()!();
    await flush();
    expect(w.parts.arena!.population).toBe(2);
    Object.assign(w.game.db, { pending: 0 });
    w.game.tick();
    await w.step(HZ + 8);
    expect(w.parts.arena!.population).toBe(0);
    expect([...w.parts.lake!.zone.people.keys()].sort()).toEqual(['a', 'b']);
    for (const p of [a, b]) {
      expect(p.frame!.arena).toBeUndefined();
      expect(p.notes.filter((n) => n.includes('Đang lưu thế giới'))).toHaveLength(1);
    }
  }));
it('keeps whoever finds no place at the ring until there is one, and says so once', () =>
  arenaTest({ limit: 2 }, async (w) => {
    const [a] = await fromTheRing(w),
      place = { area: 'lake' as const, ...ringCenter };
    const others = ['x', 'y'].map((id) => w.join(id, { place }));
    await a.act('vs:leave');
    await w.step(5 * HZ);
    expect(w.parts.arena!.population).toBe(2);
    expect(a.notes.filter((n) => n.includes('Vùng đã đầy'))).toHaveLength(1);
    for (const p of others) p.drop();
    w.clock.mockReturnValue(Date.now() + 31000);
    for (const p of w.game.players.values()) if (p.ws) p.last = Date.now();
    w.game.tick();
    await w.step(HZ + 8);
    expect([...w.parts.lake!.zone.people.keys()].sort()).toEqual(['a', 'b']);
  }));
it('leaves whoever looks for another match in there where they are', () =>
  arenaTest({ limit: 2 }, async (w) => {
    const [a] = await fromTheRing(w);
    const others = ['x', 'y'].map((id) => w.join(id, { place: { area: 'lake' as const, ...ringCenter } }));
    await a.act('vs:leave');
    w.clock.mockReturnValue(Date.now() + 15000);
    await w.step(HZ);
    await a.act('vs:open:slash');
    for (const p of others) p.drop();
    w.clock.mockReturnValue(Date.now() + 31000);
    for (const p of w.game.players.values()) if (p.ws) p.last = Date.now();
    w.game.tick();
    await w.step(2 * HZ);
    expect([...w.parts.lake!.zone.people.keys()]).toEqual(['b']);
    expect(a.view!.flag).toBe('own');
  }));
it('stays as it was while the arena is closed', () =>
  arenaTest({ rooms: 0 }, async (w) => {
    const place = { area: 'lake' as const, ...ringCenter },
      old = (id: string) => fighter(id, features.filter((f) => f !== 'arena')),
      a = w.join('a', { hero: old('a'), place, arena: true }),
      b = w.join('b', { hero: old('b'), place: { ...place, x: place.x + 3 } });
    await w.step(8);
    // The wish for the arena is not heard, and nobody is told that there could be one.
    expect(w.parts.lake!.population).toBe(2);
    expect(JSON.stringify([a.frame, a.replies])).not.toContain('"arena"');
    await a.act('arena:enter');
    expect(w.game.players.get('a')!.arena).toBe(false);
    await a.act('vs:invite:slash:b');
    await b.act('vs:accept:slash:a');
    await w.step(8);
    expect(w.parts.lake!.versus.playing('a')).toBe(true);
    expect(w.parts.lake!.versus.zone('a')!.people.get('a')!.max).toBe(300);
    expect(w.game.restarts).toEqual({ shore: 0, lake: 0 });
  }));

it('shows both what they would stand against before they agree, and what the match goes by once they have', () =>
  arenaTest({}, async (w) => {
    const strong = fighter('a');
    Object.assign(strong, { xp: 108000, owned: [...strong.owned, 'sun'] });
    strong.presets[0].weapon = 'sun';
    w.heroes.set('a', strong);
    const [a, b] = [w.join('a', { arena: true }), w.join('b', { arena: true })];
    await w.step(4);
    const mine = resolveHero(strong);
    const [seen] = b.view!.peers;
    expect(seen.might).toBeGreaterThan(1000);
    expect(seen.parts.map(([source]) => source)).toContain('weapon');
    expect(seen.parts.reduce((s, [, n]) => s + n, 1000)).toBe(seen.might);
    await a.act('vs:invite:slash:b');
    await w.step(4);
    expect(b.view!.from).toEqual(seen);
    await b.act('vs:accept:slash:a');
    await w.step(4);
    expect(a.view!.match).toEqual(b.view!.match);
    const { sides } = a.view!.match!;
    expect(sides[0]).toMatchObject({ might: seen.might, parts: seen.parts });
    expect(sides[0].numbers.health).toBe(Math.round((vigor.arena * mine.max) / 120));
    expect(sides[1].numbers).toMatchObject({ health: vigor.arena, blow: table.sword.power, recovery: 19 });
    const { fighters } = w.parts.arena!.match('a')!;
    expect(fighters.get('a')!.p.max).toBe(sides[0].numbers.health);
    expect(fighters.get('b')!.own).toEqual(numbers('sword'));
  }));
it('takes the same numbers for both where equal ones were asked for', () =>
  arenaTest({}, async (w) => {
    const strong = fighter('a');
    strong.xp = 108000;
    w.heroes.set('a', strong);
    const [a] = await agreed(w, ':even');
    await w.step(4);
    const { sides, even } = a.view!.match!;
    expect(even).toBe(true);
    expect(sides[0].numbers.health).toBe(sides[1].numbers.health);
    const { fighters } = w.parts.arena!.match('a')!;
    expect(fighters.get('a')!.own).toEqual(fighters.get('b')!.own);
  }));
it('puts two flags together only if both want the same', () =>
  arenaTest({}, async (w) => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => w.join(id, { arena: true }));
    await w.step(4);
    await a.act('vs:open:slash:even');
    await b.act('vs:open:slash');
    await w.step(4);
    expect([a.view!.flag, b.view!.flag]).toEqual(['even', 'own']);
    expect(w.parts.arena!.match('a')).toBeUndefined();
    // Everybody sees whose flag is up and of which kind, also while the own one is.
    const flags = (p: typeof a) => p.view!.peers.map((x) => [x.id, x.flag]);
    expect(flags(c)).toEqual([['a', 'even'], ['b', 'own']]);
    expect(flags(a)).toEqual([['b', 'own'], ['c', undefined]]);
    await c.act('vs:open:crush:even:touch');
    await w.step(4);
    expect(a.view!.match).toMatchObject({ even: true, sides: [{ id: 'c' }, { id: 'a' }] });
    expect(b.view!.flag).toBe('own');
  }));
it('tells whoever has met nobody for a minute that the flag is down', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a', { arena: true }),
      b = w.join('b', { arena: true });
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash:even');
    await b.act('vs:leave');
    await w.step(60 * HZ + 4);
    expect(a.view!.flag).toBeUndefined();
    expect(b.view!.peers).toMatchObject([{ id: 'a' }]);
    expect(b.view!.peers[0].flag).toBeUndefined();
    expect(a.notes.filter((n) => n.includes('Cờ đã hạ'))).toHaveLength(1);
    // Whoever takes it down knows.
    expect(b.notes.join()).not.toContain('Cờ đã hạ');
  }));
it('lets nobody do anything of the world in there, but always lets them name trouble', () =>
  arenaTest({}, async (w) => {
    const [a] = await agreed(w);
    for (const arg of ['walk:shrine', 'run:kiln', 'trip:0:5', 'hall:market:list', 'vs:war:slash', 'study:start']) {
      await a.act(arg);
      expect(a.notes.at(-1)).toMatch(/Rời Võ Đài trước|Đang giao đấu/);
    }
  }));
it('has one body for everybody at any time', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a');
    await w.step(4);
    const where = () => [w.parts.shore!, w.parts.lake!].filter((r) => r.zone.people.has('a')).length + w.parts.arena!.population;
    // Pressed again and again, also while the first is still on its way.
    for (const arg of ['arena:enter', 'arena:enter', 'arena:leave', 'arena:leave', 'arena:enter']) {
      a.send({ op: 'action', version: 0, id: 'q' + Math.random().toString(36).slice(2), arg });
      a.send({ op: 'input', data: neutral() });
      w.clock.mockReturnValue(Date.now() + 1000);
      await flush();
      await w.step(1);
      expect(where()).toBe(1);
    }
    expect(w.game.players.get('a')!.arena).toBe(true);
    // Half a minute without a connection ends it like any other visit, and the next one begins at the dock.
    a.drop();
    w.clock.mockReturnValue(Date.now() + 31000);
    w.game.tick();
    expect(where()).toBe(0);
    expect(w.saved.at(-1)![1]).toMatchObject({ area: 'shore', x: origin.x, z: origin.z });
  }));
it.skipIf(!process.env.WORLD_TEST_DB)('writes a result of the arena once, beside those of the ring, also when it is sent again', () =>
  isolated(async (current, reopen, admin) => {
    const members = await Promise.all(
      ['Vân', 'Lâm'].map(async (name) => ({ name, ...(await current().lookup(await current().create(name))) })),
    );
    const match: Match = {
      id: '7a3f3a52-3c61-4ff0-9e3c-0d3c1a0f7f11',
      members: members.map(({ id, name }) => ({ id, name })),
      winner: 0,
      war: false,
      score: [100, 40],
      objectives: [0, 0],
      duration: 41,
      arena: true,
      might: [1210, 1000],
    };
    const settle = () => current().persist([{ grants: {}, match }], 0, []);
    expect((await settle()).map((r) => r.message)).toEqual([
      expect.stringContaining('Võ Đài · Thắng · 100% – 40%'),
      expect.stringContaining('Võ Đài · Thua · 40% – 100%'),
    ]);
    await reopen();
    await settle();
    const { rows } = await admin.query('SELECT detail FROM world_match');
    expect(rows).toHaveLength(1);
    expect(rows[0].detail).toMatchObject({ arena: true, might: [1210, 1000] });
    for (const { id } of members) {
      const { rows } = await admin.query('SELECT hero FROM world_character WHERE id=$1', [id]);
      expect(rows[0].hero.journey.record).toMatchObject({ count: 1, last: [{ id: match.id }] });
    }
  }),
);
