import { setImmediate } from 'node:timers/promises';
import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WorldGame } from '../../server/world/game';
import { type OpenRegion, unavailable } from '../../server/world/host';
import { Region } from '../../server/world/region';
import { initial, type Account, type Crossing, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import type { Reply } from '../../src/world/protocol';
import { lakePlaces, origin, places } from '../../src/world/shore';

async function arrange(fault?: 'before' | 'after' | 'late' | 'lost', preview?: Area) {
  let release!: () => void;
  const regions = {} as Record<Area, Region>;
  const crash = {} as Record<Area, () => void>;
  const start: OpenRegion = async (boot, emit, lost) => {
    const r = (regions[boot.area] = new Region(boot, emit));
    crash[boot.area] = lost;
    return {
      send: (m) => r.handle(m),
      dispose: () => {},
      ask: async (q) => {
        const result = r.ask(q);
        if (q.op === 'stage' && fault === 'before') {
          lost();
          throw unavailable();
        }
        if (q.op === 'stage' && fault === 'late') throw unavailable();
        return result;
      },
    };
  };
  const fail = vi.fn(),
    people = new Map<string, Account>();
  let saved: Account[] | null = null;
  const reserve = vi.fn(async (trip: Crossing) => {
    saved = trip.seats.map(([id, place]) => ({ ...people.get(id)!, place }));
    return saved;
  });
  let committed = false;
  const transfer = vi.fn(async () => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    committed = true;
    if (fault === 'after') crash.lake();
    if (fault === 'lost' || fault === 'after') throw Error('no reply');
  });
  const resolveCrossing = vi.fn(async () =>
    committed ? saved!.map((a) => ({ ...a, place: { ...a.place, ...origin, area: 'lake', owner: a.place.owner + 1 } })) : null,
  );
  const store = { restore: async () => null, restoreGate: async () => null, transfer, reserve, resolveCrossing };
  const game = new WorldGame(store as unknown as WorldStore, fail, 3, start, preview);
  await game.open();
  function join(id: string, destination = false) {
    const events = new EventEmitter(),
      replies: Reply[] = [];
    const ws = Object.assign(events, {
      readyState: WebSocket.OPEN,
      bufferedAmount: 0,
      send: (payload: string) => replies.push(JSON.parse(payload)),
    });
    const hero = freshHero(id);
    hero.quests.push('ferry');
    const place = initial();
    if (destination) {
      place.area = 'lake';
      Object.assign(place, lakePlaces.ferry);
    } else Object.assign(place, places.ferry);
    const account = { id, hero, place, receipt: '' };
    people.set(id, account);
    game.join(ws as unknown as WebSocket, account, false, '');
    const first = replies[0];
    if (first.op !== 'welcome') throw Error('missing welcome');
    let seq = 0;
    const send = (arg: string) =>
      events.emit(
        'message',
        JSON.stringify({
          op: 'action',
          id: 'action-' + seq,
          epoch: first.epoch,
          seq: ++seq,
          arg,
          version: 0,
        }),
      );
    return { send, replies };
  }
  join('local', true);
  const a = join('first'),
    b = join('second'),
    c = join('third');
  a.send('team:invite-second');
  b.send('team:accept');
  a.send('travel');
  c.send('travel');
  b.send('team:leave');
  await setImmediate();
  return { game, regions, c, transfer, fail, resolveCrossing, release };
}

it.each(['shore', 'lake'] as const)('switches to the destination rules even after a restart (preview %s)', async (area) => {
  const { regions, release, fail } = await arrange('after', area);
  expect(regions.shore.zone.areaPreview).toBe(area === 'shore');
  release();
  await setImmediate();
  expect(regions.lake.zone.people.has('first')).toBe(true);
  expect(regions.lake.zone.areaPreview).toBe(area === 'lake');
  expect(fail).not.toHaveBeenCalled();
});

it.each([undefined, 'after', 'lost'] as const)(
  'freezes the party and changes authority once even with fault %s',
  async (fault) => {
    const { game, regions, c, transfer, fail, resolveCrossing, release } = await arrange(fault);
    expect(transfer).toHaveBeenCalledOnce();
    expect(c.replies.at(-1)).toMatchObject({ op: 'notice', message: 'Không đủ chỗ cho nhóm' });
    // No active avatar at either end before commit. Their places are still reserved in both rosters.
    expect(regions.shore.zone.people.size).toBe(1);
    expect(regions.lake.zone.people.size).toBe(1);
    expect(game.players.get('first')?.owner).toBe(1);
    release();
    await setImmediate();
    expect(resolveCrossing).toHaveBeenCalledOnce();
    for (const id of ['first', 'second']) {
      expect(regions.shore.zone.people.has(id)).toBe(false);
      expect(regions.lake.zone.people.has(id)).toBe(true);
      expect(game.players.get(id)?.owner).toBe(2);
      expect(game.parties.ids(id)).toEqual(['first', 'second']);
    }
    expect(regions.shore.zone.people.has('third')).toBe(true);
    expect(regions.lake.zone.people.has('local')).toBe(true);
    expect(fail).not.toHaveBeenCalled();
  },
);
it.each(['before', 'late'] as const)('returns every passenger to the source on %s staging failure', async (fault) => {
  const { game, regions, transfer, fail, resolveCrossing } = await arrange(fault);
  expect(transfer).not.toHaveBeenCalled();
  expect(resolveCrossing).toHaveBeenCalledOnce();
  expect(regions.shore.zone.people.size).toBe(3);
  expect(regions.lake.zone.people.size).toBe(1);
  expect(game.players.get('second')?.owner).toBe(1);
  expect(game.parties.ids('first')).toEqual(['first', 'second']);
  expect(fail).not.toHaveBeenCalled();
});
