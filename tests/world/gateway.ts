import { EventEmitter } from 'node:events';
import { expect, vi } from 'vitest';
import { WebSocket } from 'ws';
import { Arena } from '../../server/world/arena';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import type { Fielded } from '../../server/world/shadow';
import { initial, type LocationState, type Positions, type Receipt, type WorldStore } from '../../server/world/store';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock, type Feature } from '../../src/world/journey';
import { HZ, key, type Frame, type Input, type Reply } from '../../src/world/protocol';
import { ladderFlag, ladders, locks, rating, type Ladder, type Standing, type Standings } from '../../src/world/ranks';
import { textOf } from '../../src/world/say';
import { battleReceipt, type ArenaView, type FriendsView, type Match } from '../../src/world/versus';
import type { Settlement } from '../../src/world/zone';
import { decodeFrame } from '../../src/world/wire';

export const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
export const fighter = (id: string, flags: readonly Feature[] = features): Hero => {
  const h = freshHero(id);
  h.linked = true;
  h.quests.push('lake');
  unlock(h, [...flags], 0);
  return h;
};
/** The gateway with everything beside it in one process, a database of heroes in memory, and a clock of the test's own. */
export async function world({ limit = 4, rooms = 2, hold = false } = {}) {
  const start = 1_800_000_000_000,
    clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const parts: { arena?: Arena; shore?: Region; lake?: Region } = {},
    lose: Partial<Record<'arena' | 'shore' | 'lake', () => void>> = {},
    heroes = new Map<string, Hero>(),
    matches: Match[] = [],
    saved: Positions = [],
    waiting: (() => void)[] = [],
    fail = vi.fn();
  /** Whose gear the database finds for a shadow, and who has asked for one. */
  const shades = { gear: undefined as Fielded | undefined, asked: [] as string[] };
  /** Where somebody stands on either ladder, if a test says so, and who has left a match before it began, and on which. */
  const ranks = { standings: new Map<string, Standing>(), fair: new Map<string, Standing>(), left: [] as string[], on: [] as Ladder[] };
  const standings = async (id: string) => {
    const all: Standings = {};
    for (const of of ladders)
      if (heroes.get(id)?.journey?.features.includes(ladderFlag[of]))
        all[of] = (of === 'even' ? ranks.fair : ranks.standings).get(id) ?? { term: 0, rating: rating.first, played: 0, costs: locks[0] };
    return all;
  };
  const store = {
    restore: async () => null,
    restoreGate: async () => null,
    save: async (p: Positions) => void saved.push(...p),
    keepRoad: async () => {},
    close: async () => {},
    shade: async (id: string) => {
      shades.asked.push(id);
      return shades.gear;
    },
    standings,
    desert: async (_match: string, id: string, _opponent: string, _calling: string, of: Ladder) => {
      ranks.left.push(id);
      ranks.on.push(of);
      return standings(id);
    },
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
    { hero = fighter(id), place = {} as Partial<LocationState>, arena = false, resume = '', take = false, arenaOnly = false } = {},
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
      friends: undefined as FriendsView | undefined,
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
          me.friends = undefined;
          seq = 0;
        }
        if (r.op === 'arena') me.view = r.view;
        if (r.op === 'friends') me.friends = r.view;
        replies.push(r);
      },
    });
    me.ws = ws as unknown as typeof me.ws;
    const account = { id, hero: heroes.get(id)!, place: { ...initial(), ...place }, receipt: '', ...(arenaOnly && { arenaOnly: true as const }) };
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
  return { game, parts, lose, heroes, matches, saved, waiting, shades, ranks, fail, clock, join, step, start };
}
export type World = Awaited<ReturnType<typeof world>>;
export async function arenaTest(options: Parameters<typeof world>[0], test: (w: World) => Promise<void>) {
  const w = await world(options);
  try {
    await test(w);
    expect(w.fail).not.toHaveBeenCalled();
  } finally {
    w.clock.mockRestore();
  }
}
/** Two who came straight from their session and have agreed. */
export async function agreed(w: World, tail = '', [a, b] = ['a', 'b']) {
  const pair = [w.join(a, { arena: true }), w.join(b, { arena: true })] as const;
  await w.step(4);
  await pair[0].act('vs:invite:slash:' + b + tail);
  await pair[1].act('vs:accept:crush:' + a);
  return pair;
}
/** Both have moved and hit once, so the match counts. The first one stands on the left, and from where they begin nobody reaches the other. */
export async function warmed(w: World, a: { hold: Function }, b: { hold: Function }) {
  a.hold(0.4, 0);
  b.hold(-0.4, 0);
  await w.step(5 * HZ + 30);
  a.hold(0, 0, key.cast);
  b.hold(0, 0, key.cast);
  await w.step(20);
  a.hold(0, 0);
  b.hold(0, 0);
}
/** Goes on until the next blow can be struck, over the pause if there is one. */
export async function fights(w: World, id: string) {
  const arena = w.parts.arena!;
  while (arena.match(id)!.result || arena.clock <= arena.match(id)!.begins) await w.step();
  return arena.match(id)!;
}
/** Ends the round that is on: this one has no health left. */
export async function falls(w: World, id: string) {
  (await fights(w, id)).fighters.get(id)!.p.hp = 0;
  await w.step(4);
}
/** Changes the hero of somebody as another part of the world would. */
export function change(w: World, id: string, edit: (h: Hero) => void) {
  const h = structuredClone(w.heroes.get(id)!);
  edit(h);
  h.version++;
  w.heroes.set(id, h);
  w.game.players.get(id)!.account.hero = h;
  w.parts.arena!.handle({ op: 'update', id, hero: h });
}
