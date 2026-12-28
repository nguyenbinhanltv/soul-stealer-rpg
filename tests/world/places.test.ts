import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WorldGame } from '../../server/world/game';
import { gathering, seatsFor } from '../../server/world/lanternWars';
import { Region } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { HZ, type Reply } from '../../src/world/protocol';
import type { Banner } from '../../src/world/versus';

const minute = 60000,
  start = 1_800_000_000_000;
const four = ['s1', 's2', 's3', 's4'];
const booked = (subs?: Banner['subs']): Banner => ({
  ...{ id: randomUUID(), at: start, confirmed: true, names: ['A', 'B'], guilds: ['g', 'k'], subs },
  squads: [
    ['s1', 's2'],
    ['s3', 's4'],
  ],
});
/** A shore with four places, as the live one has, at a time of the test's own. */
async function world(war: Banner) {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start - 10 * minute);
  const regions: Partial<Record<Area, Region>> = {},
    lose: Partial<Record<Area, () => void>> = {};
  const maintain = vi.fn(async (..._: unknown[]) => []);
  const store = {
    ...{ wars: [war], restore: async () => null, restoreGate: async () => null },
    ...{ persist: async () => [], save: async () => {} },
    maintain,
  };
  const game = new WorldGame(store as unknown as WorldStore, vi.fn(), 4, async (boot, emit, lost) => {
    const r = (regions[boot.area] = new Region(boot, emit));
    lose[boot.area] = lost;
    return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
  });
  await game.open();
  const join = (id: string, area: Area = 'shore') => {
    const replies: Reply[] = [],
      socket = new EventEmitter();
    const ws = Object.assign(socket, {
      ...{ readyState: WebSocket.OPEN as number, bufferedAmount: 0, close: vi.fn(), terminate: vi.fn() },
      send: (m: string | Uint8Array) => typeof m === 'string' && replies.push(JSON.parse(m)),
    });
    const hero = freshHero(id);
    hero.linked = true;
    unlock(hero, [...features], 0);
    if (four.includes(id)) {
      hero.journey!.record!.banner = war;
      hero.journey!.friends!.guild = { id: war.guilds[four.indexOf(id) < 2 ? 0 : 1], rank: 1, since: 0 };
    }
    game.join(ws as unknown as WebSocket, { id, hero, place: { ...initial(), area }, receipt: '' }, false, '');
    const welcome = replies.find((r) => r.op === 'welcome') as { epoch: string } | undefined,
      blocked = replies.find((r) => r.op === 'blocked') as { message: string } | undefined;
    let seq = 0;
    return {
      in: !!welcome,
      why: blocked?.message ?? '',
      act: (arg: string) =>
        socket.emit(
          'message',
          JSON.stringify({ ...{ op: 'action', epoch: welcome!.epoch, seq: ++seq, version: 0, id: 'k' + seq, arg } }),
        ),
      replies,
      go: () => {
        ws.readyState = WebSocket.CLOSED;
        socket.emit('close');
        // Thirty seconds without a connection.
        clock.mockReturnValue(Date.now() + 31000);
        game.tick();
      },
    };
  };
  return { game, clock, join, regions, lose, maintain, at: (ms: number) => clock.mockReturnValue(start + ms) };
}
it('holds the places of a war from five minutes before until the players had time to come', () => {
  const w = booked(['e', null]);
  const kept = (ms: number, war = w) => {
    const { starters, subs } = seatsFor([war], start + ms);
    return [starters.length, subs.length];
  };
  expect(kept(-5 * minute - 1)).toEqual([0, 0]);
  expect(kept(-5 * minute)).toEqual([4, 1]);
  expect(kept(gathering - 1)).toEqual([4, 1]);
  // The four are in the match or it does not take place. The substitute may come until the break is over.
  expect(kept(gathering)).toEqual([0, 1]);
  expect(kept(8 * minute)).toEqual([0, 0]);
  // A short list cannot begin, and neither can an invitation nobody has accepted.
  expect(kept(0, { ...w, squads: [['s1'], ['s3', 's4']] })[0]).toBe(0);
  expect(kept(0, { ...w, confirmed: false })).toEqual([0, 0]);
  // Booked by the release before.
  expect(kept(0, booked())).toEqual([4, 0]);
});
it('lets the four signed players into a full region as places become free, and nobody before them', async () => {
  const w = await world(booked());
  try {
    const guests = ['x1', 'x2', 'x3', 'x4'].map((id) => w.join(id));
    expect(guests.map((g) => g.in)).toEqual([true, true, true, true]);
    w.at(-5 * minute);
    // Nobody who is inside is sent away.
    const early = w.join('s1');
    expect([early.in, early.why]).toEqual([false, 'Vùng đã đầy. Thử lại sau.']);
    for (const [i, g] of guests.entries()) {
      g.go();
      const other = w.join('y' + i);
      expect([other.in, other.why]).toEqual([false, 'Bến đang giữ chỗ cho trận giữ đèn. Thử lại sau ít phút.']);
      expect(w.join(four[i]).in).toBe(true);
    }
    // Another region has nothing to do with it.
    expect(w.join('z', 'lake').in).toBe(true);
  } finally {
    w.clock.mockRestore();
  }
});
it('keeps only as many places as are missing, and opens them again when the time to gather is over', async () => {
  const w = await world(booked(['e', null]));
  try {
    w.at(-minute);
    for (const id of four.slice(0, 3)) expect(w.join(id).in).toBe(true);
    // The last place belongs to the fourth, before the substitute.
    expect(w.join('e').in).toBe(false);
    expect(w.join('x').in).toBe(false);
    w.at(gathering);
    expect(w.join('x').why).toContain('giữ chỗ');
    expect(w.join('e').in).toBe(true);
  } finally {
    w.clock.mockRestore();
  }
});
it('tells the book of the guilds at once that a war is over when its region stops', async () => {
  const war = booked(),
    w = await world(war);
  try {
    w.at(1000);
    const seats = four.map((id) => w.join(id));
    for (const s of seats) s.act('vs:war:slash:desk');
    const region = w.regions.shore!;
    for (let i = 0; i < 10; i++) region.step();
    const fighting = () => {
      w.maintain.mockClear();
      w.clock.mockReturnValue(Date.now() + 6000);
      w.game.tick();
      return w.maintain.mock.calls[0][1];
    };
    expect(fighting()).toEqual(four);
    expect(region.versus.playing('s1')).toBe(true);
    w.lose.shore!();
    // Also while the new process still starts.
    expect(fighting()).toEqual([]);
    await vi.waitFor(() => expect(w.regions.shore).not.toBe(region));
    for (let i = 0; i < 2 * HZ; i++) w.regions.shore!.step();
    expect(w.regions.shore!.versus.playing('s1')).toBe(false);
    expect(fighting()).toEqual([]);
  } finally {
    w.clock.mockRestore();
  }
});
