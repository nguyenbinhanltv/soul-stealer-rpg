import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { Region } from '../../server/world/region';
import { Timing } from '../../server/world/timing';
import { WorldGame } from '../../server/world/game';
import { initial, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import { key, neutral, type Effect, type Frame, type Reply } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { decodeFrame } from '../../src/world/wire';

it('reports the full tick distribution in milliseconds without resetting it on read', () => {
  const clock = new Timing();
  expect(clock.snapshot().count).toBe(0);
  for (let i = 1; i <= 100; i++) clock.record(i / 10);
  const summary = clock.snapshot();
  expect(summary.count).toBe(100);
  expect(summary.p50).toBeCloseTo(5, 1);
  expect(summary.p95).toBeCloseTo(9.5, 1);
  expect(summary.p99).toBeCloseTo(9.9, 1);
  expect(summary.max).toBeCloseTo(10, 1);
  expect(clock.snapshot()).toEqual(summary);
});

function training(z: Zone, next = 560) {
  const dummy = [...z.mobs.values()].find((m) => m.kind === 'dummy')!;
  z.mobs.clear();
  z.mobs.set(dummy.id, dummy);
  dummy.next = next;
  for (const p of z.people.values()) {
    Object.assign(p, { x: dummy.x, z: dummy.z + 1.2, auto: false, train: 1000, hp: 90 });
  }
  return dummy;
}

function duel(press: number, delay: number, estimate: number, dodge = false) {
  const z = new Zone('shore', 'clock');
  const a = z.join('A', freshHero('An')),
    b = z.join('B', freshHero('Bình'));
  const dummy = training(z);
  z.t = 559;
  b.latency = estimate;
  const receive = press + delay;
  for (let t = 560; t <= 608; t++) {
    if (t === receive) {
      b.input.keys = key.slash;
      b.lastInput = t - 1;
    }
    if (dodge && t === 599) {
      a.input.keys = key.dash;
      a.lastInput = t - 1;
    }
    z.step();
    if (t === 560 && dummy.warn !== 600) throw Error('Unexpected strike time');
    if (t === 600 && dummy.warn) throw Error('Strike clock slipped');
  }
  const result = z.effectsFor(b).filter((e) => !e.remote && (e.type === 'parry' || e.hurt));
  return {
    press,
    receive,
    start: b.guard,
    impact: 600,
    perfect: result[0]?.amount === 1,
    hp: b.hp,
    events: result.length,
    mine: b.still,
    other: a.still,
  };
}

it('resolves input 594 → 597 → 600 independently from a second fighter dodging on the same clock', () => {
  const plain = duel(594, 3, 3);
  const both = duel(594, 3, 3, true);
  expect(plain).toMatchObject({ start: 594, receive: 597, impact: 600, perfect: true, hp: 90, mine: 0, events: 1 });
  expect(both.other).toBeGreaterThan(600);
  expect({ ...both, other: 0 }).toEqual(plain);
  expect(duel(598, 3, 3)).toMatchObject({ hp: 87, perfect: false, events: 1 });
});

for (const rtt of [0, 50, 100, 180])
  for (const jitter of [0, 20]) {
    it('replays 200 guard inputs with RTT ' + rtt + ' ms, jitter ±' + jitter + ' ms', () => {
      let state = 497;
      const rows = Array.from({ length: 200 }, (_, i) => {
        state = (1664525 * state + 1013904223) >>> 0;
        const delay = Math.max(0, Math.round((rtt / 2 + (state / 2 ** 32 - 0.5) * jitter) * 0.06));
        return duel(600 - ((i % 20) - 2), delay, rtt * 0.03);
      });
      expect(rows.every((r) => r.events === 1)).toBe(true);
      expect(rows.filter((r) => r.receive > r.impact).every((r) => r.hp === 87 && !r.perfect)).toBe(true);
      const valid = rows.filter((r) => r.receive <= r.impact && r.press >= 584);
      const reference = valid.filter((r) => r.impact - r.press <= 7).length;
      const delta = valid.filter((r) => r.perfect).length - reference;
      if (rtt === 100) expect(Math.abs(delta) / valid.length).toBeLessThanOrEqual(0.05);
      if (!jitter) expect(delta).toBe(0);
    });
  }

it('delivers warning and impact immediately, sends remote effects once and discards replayed input and pongs', async () => {
  const regions = {} as Record<Area, Region>;
  const store = { restore: async () => null, restoreGate: async () => null };
  const fail = vi.fn();
  const game = new WorldGame(store as unknown as WorldStore, fail, 4, async (boot, emit) => {
    const r = (regions[boot.area] = new Region(boot, emit));
    return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
  });
  await game.open();
  function join(id: string) {
    const socket = new EventEmitter(),
      replies: Reply[] = [];
    const ws = Object.assign(socket, {
      readyState: WebSocket.OPEN,
      bufferedAmount: 0,
      send: (payload: string | Uint8Array) =>
        replies.push(typeof payload === 'string' ? JSON.parse(payload) : decodeFrame(payload)),
    });
    game.join(
      ws as unknown as WebSocket,
      { id, hero: freshHero(id), place: { ...initial(), x: places.dummy.x, z: places.dummy.z + 1.2 }, receipt: '' },
      false,
      '',
    );
    const welcome = replies.find((r) => r.op === 'welcome')!;
    const ping = replies.find((r) => r.op === 'ping')!;
    const send = (intent: Record<string, unknown>) => socket.emit('message', JSON.stringify({ ...intent, epoch: welcome.epoch }));
    return { send, ping, replies, frames: () => replies.filter((r): r is Frame => r.op === 'frame') };
  }
  const a = join('A'),
    b = join('B');
  const region = regions.shore,
    z = region.zone;
  training(z, 5);
  const fighter = z.people.get('A')!;
  const spectator = z.people.get('B')!;
  spectator.train = 0;
  a.send({ op: 'pong', nonce: a.ping.nonce, seq: 1 });
  fighter.latency = 3;
  a.send({ op: 'pong', nonce: a.ping.nonce, seq: 2 });
  expect(fighter.latency).toBe(3);
  const press = { op: 'input', data: { ...neutral(), keys: key.slash }, seq: 3 };
  while (z.t < 52) {
    if (z.t === 41 || z.t === 48) a.send(press);
    region.step();
  }
  expect(
    a
      .frames()
      .find((f) => f.tick === 5)
      ?.motion.some((m) => m[7] === 45),
  ).toBe(true);
  expect(b.frames().some((f) => f.tick === 5 || f.tick === 45)).toBe(false);
  const parry = (e: Effect) => e.type === 'parry';
  expect(
    a
      .frames()
      .flatMap((f) => f.events)
      .filter(parry),
  ).toMatchObject([{ amount: 1 }]);
  expect(
    a
      .frames()
      .find((f) => f.tick === 45)
      ?.events.some(parry),
  ).toBe(true);
  expect(
    b
      .frames()
      .flatMap((f) => f.events)
      .filter(parry),
  ).toMatchObject([{ remote: true }]);
  expect(fighter.slashUntil).toBe(-1);
  // A frame resync and the automatic map pin between two interactions must not
  // consume any of the three actions. Warn the sender just once about the rest.
  a.send({ op: 'sync', seq: 4 });
  const burst = ['train', 'goal:forge', 'train', 'train', 'train', 'train'];
  burst.forEach((arg, i) => a.send({ op: 'action', seq: i + 5, version: 0, id: 'test-' + i, arg }));
  expect(a.replies.filter((r) => r.op === 'notice' && r.message.includes('Tập 30 giây'))).toHaveLength(3);
  const tooFast = (reply: Reply) => reply.op === 'notice' && reply.message.includes('quá nhanh');
  expect(a.replies.filter(tooFast)).toHaveLength(1);
  expect(b.replies.filter(tooFast)).toHaveLength(0);
  expect(fail).not.toHaveBeenCalled();
});

it.each([120, 119, 107])('reports only recovered health when a counter starts at %s HP', (hp) => {
  const z = new Zone('shore', 'riposte'),
    h = freshHero('An');
  h.rootKnown = true;
  h.owned.push('link');
  const p = z.join('A', h);
  training(z, 1);
  p.hp = hp;
  for (let t = 1; t <= 41; t++) {
    if (t === 35) {
      p.input.keys = key.slash;
      p.lastInput = 34;
    }
    z.step();
  }
  const events = z.effectsFor(p);
  expect(events.find((e) => e.type === 'parry')?.amount).toBe(1);
  expect(p.hp).toBe(Math.min(120, hp + 2));
  expect(events.filter((e) => e.type === 'heal').map((e) => e.amount)).toEqual(hp === p.max ? [] : [p.hp - hp]);
});
