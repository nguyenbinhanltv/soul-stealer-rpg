import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { Region } from '../../server/world/region';
import { Timing } from '../../server/world/timing';
import { WorldGame } from '../../server/world/game';
import { initial, type WorldStore } from '../../server/world/store';
import { craft, freshHero, type Area } from '../../src/world/build';
import { key, neutral, type Effect, type Frame, type Reply } from '../../src/world/protocol';
import * as journey from '../../src/world/journey';
import { places, pt } from '../../src/world/shore';
import { applied, syncBench } from '../../src/world/workshop';
import { Zone, equip } from '../../src/world/zone';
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
  expect(a.replies.filter(tooFast)).toMatchObject([{ refused: true }]);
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

/** One real blow on the open road, `lands` ticks from now. */
function roadside(lands: number, ...names: string[]) {
  const z = new Zone('shore', 'road'),
    at = pt(-20, 50);
  z.mobs.clear();
  z.t = 1000;
  const m = z.spawn('brute', pt(at.x, at.z + 2));
  const people = names.map((id, i) => {
    const h = freshHero(id);
    journey.unlock(h, [...journey.features], 0);
    const stable = h.journey!.stable!;
    stable.owned.push('horse');
    stable.mount = 'horse';
    const p = z.join(id, h, pt(at.x + i * 0.8, at.z));
    return Object.assign(p, { auto: false, session: true, lastInput: z.t, lastActive: z.t });
  });
  Object.assign(m, { target: names[0], warn: z.t + lands, until: z.t + lands, radius: 3.5, face: Math.PI });
  return { z, m, people };
}
it('guards on the ticks around getting off a mount exactly as on foot', () => {
  const play = (mounted: boolean, lands: number, press: boolean) => {
    const {
      z,
      m,
      people: [p],
    } = roadside(lands, 'a');
    p.mounted = mounted;
    const riding: boolean[] = [];
    for (let i = 0; i < 40; i++) {
      p.input = { ...neutral(), keys: press && !i ? key.slash : 0 };
      p.lastInput = z.t;
      z.step();
      riding.push(p.mounted);
      m.next = Infinity;
    }
    const events = z.effectsFor(p).map((e) => [e.type, e.amount]);
    return { hp: p.hp, events, struck: m.max - m.hp, mounted: riding.indexOf(false) };
  };
  for (const lands of [1, 2, 6, 7, 8, 15, 23]) {
    const foot = play(false, lands, true),
      rider = play(true, lands, true);
    expect({ ...rider, mounted: 0 }, 'pressed ' + lands).toEqual({ ...foot, mounted: 0 });
    // The press itself brings the rider down, before the blow is judged.
    expect(rider.mounted).toBe(0);
    // Up to eight ticks ahead is a perfect guard, up to the notice an ordinary one, and earlier it is only a cut.
    const parry = foot.events.filter(([type]) => type === 'parry');
    expect(parry).toEqual(lands <= 8 ? [['parry', 1]] : lands < 17 ? [['parry', 0]] : []);
    expect(foot.hp).toBe(lands < 17 ? 120 : 98);
    // Without a key both take the blow, and the rider keeps the saddle until it lands.
    const hit = play(true, lands, false);
    expect({ ...hit, mounted: 0 }).toEqual({ ...play(false, lands, false), mounted: 0 });
    expect(hit).toMatchObject({ hp: 98, mounted: lands - 1 });
  }
});
it('lands a blow once on somebody whose line breaks for two seconds, and changes nothing for the one beside', () => {
  const play = (broken: boolean) => {
    const {
      z,
      m,
      people: [a, b],
    } = roadside(60, 'a', 'b');
    const start = z.t;
    const log = { a: [] as unknown[], b: [] as unknown[] };
    for (let i = 0; i < 260; i++) {
      // The last packet before the break still asked to walk and to cut. It counts once and then goes stale.
      if (i === 0) a.input = { x: 0, z: -0.2, keys: key.slash };
      else if (!broken || i > 120) a.input = neutral();
      if (!broken || i === 0 || i > 120) a.lastInput = z.t;
      const second = m.warn > start + 100 ? m.warn - z.t : 0;
      if (i > 120 && second === 4) a.input.keys = key.slash;
      b.input = { ...neutral(), keys: i < 100 && m.warn - z.t === 4 ? key.slash : 0 };
      b.lastInput = z.t;
      a.lastActive = z.t;
      const from = z.events.length;
      z.step();
      for (const e of z.events.slice(from)) {
        const own = z.effectsFor(a).includes(e) ? 'a' : z.effectsFor(b).includes(e) ? 'b' : undefined;
        if (own) log[own].push([e.type, e.amount, z.t - start]);
      }
      if (z.t > start + 180) m.next = Infinity;
    }
    return { log, a, b };
  };
  const cut = play(true),
    whole = play(false);
  const hits = cut.log.a.filter((e) => (e as [string])[0] === 'hit');
  expect(hits).toEqual([['hit', 22, 60]]);
  expect(cut.log.a.filter((e) => (e as [string])[0] === 'swing')).toHaveLength(1);
  // Back again, the next blow meets one guard, and the old keys do nothing more.
  expect(cut.log.a.filter((e) => (e as [string])[0] === 'parry')).toEqual([['parry', 1, expect.any(Number)]]);
  expect(cut.a.hp).toBe(98);
  expect(cut.log.b).toEqual(whole.log.b);
  expect([cut.b.hp, cut.b.x, cut.b.z]).toEqual([whole.b.hp, whole.b.x, whole.b.z]);
  // The last walking order is dropped after a quarter of a second instead of carrying the fighter away.
  expect(Math.abs(cut.a.z - 50)).toBeLessThan(0.5);
});

/** A rider on foot in front of a brute, `lands` ticks before its blow. */
function evade(lands: number, change: (h: ReturnType<typeof freshHero>) => void = () => {}) {
  const scene = roadside(60, 'a'),
    p = scene.people[0];
  const h = structuredClone(p.hero);
  change(h);
  equip(p, h);
  p.hp = p.max;
  const step = (keys = 0) => {
    p.input = { x: 0, z: 1, keys };
    p.lastInput = scene.z.t;
    scene.z.step();
    scene.m.next = Infinity;
  };
  const blow = scene.m.warn;
  while (scene.z.t < blow - lands) {
    step();
    // Stand still until the press. The dash then goes straight through the blow.
    Object.assign(p, { z: 50 });
  }
  return { ...scene, p, step, blow };
}
it('shortens one dash after a perfect dodge by nine ticks for five health, only while the engraving is worn', () => {
  const armed = (light: boolean) => (h: ReturnType<typeof freshHero>) => {
    h.xp = 20000;
    h.owned.push('link', 'coal');
    h.presets[0].charm = 'coal';
    h.presets[1].charm = 'coal';
    syncBench(h);
    const it = h.journey!.bench!.items[0];
    Object.assign(it, { level: 6, lines: ['plain', light ? 'light' : 'plain'] });
    h.journey!.bench!.refs[0].charm!.line = 1;
    expect(applied(h).light).toBe(light);
  };
  /** The waits of three dashes in a row, the first of them through the blow. */
  const waits = (light: boolean, lands: number, sets: number[] = []) => {
    const { z, p, step, blow } = evade(lands, armed(light));
    const list = [];
    for (let i = 0; i < 3; i++) {
      step(key.dash);
      expect(p.endDash).toBe(z.t + 12);
      list.push(p.dash - z.t);
      while (z.t < blow || z.t < p.endDash || z.t < p.dash) step();
      for (const set of i ? [] : sets) {
        const other = structuredClone(p.hero);
        craft(other, 'preset-' + set);
        equip(p, other);
        expect(p.max).toBe(evade(1, armed(light && !set)).p.max);
      }
    }
    return { list, max: p.max, hurt: p.max - p.hp };
  };
  const plain = waits(false, 4),
    worn = waits(true, 4);
  expect(plain.list).toEqual([51, 51, 51]);
  expect(worn.list).toEqual([51, 42, 51]);
  expect(plain.max - worn.max).toBe(5);
  expect([plain.hurt, worn.hurt]).toEqual([0, 0]);
  // Taking it off between the dodge and the next dash takes the shorter wait away too, even when it comes back.
  for (const sets of [[1], [1, 0]]) expect(waits(true, 4, sets).list).toEqual([51, 51, 51]);
  // Dashing away early dodges the blow, but it is no perfect dodge and earns nothing.
  expect(waits(true, 13)).toMatchObject({ list: [51, 51, 51], hurt: 0 });
});
it('writes a perfect dodge down like a perfect guard, once and only in a real fight', () => {
  const wants = vi.spyOn(journey, 'wantsField').mockReturnValue(true);
  try {
    const play = (lands: number, keys: number, change: (s: ReturnType<typeof evade>) => void = () => {}) => {
      const s = evade(lands);
      change(s);
      s.step(keys);
      for (let i = 0; i < 40; i++) s.step();
      return s.z.settlements.flatMap((x) => x.field ?? []).map((e) => [e.kind, e.source, e.id]);
    };
    expect(play(4, key.dash)).toEqual([['dodge', 'road/shore/dodge/m46/1060', 'a']]);
    expect(play(4, key.slash)).toEqual([['guard', 'road/shore/guard/m46/1060', 'a']]);
    // Too early for the still moment, no key at all, and a hunt that plays by itself.
    expect(play(13, key.dash)).toEqual([]);
    expect(play(4, 0)).toEqual([]);
    const trip = { run: 'r', start: 0, target: 'm46' } as never;
    expect(play(4, key.dash, ({ p }) => (p.trip = trip))).toEqual([]);
    const z = new Zone('shore', 'post'),
      h = freshHero('An');
    journey.unlock(h, [...journey.features], 0);
    const p = z.join('A', h),
      dummy = training(z, 1);
    for (let i = 0; i < 60; i++) {
      p.input = dummy.warn - z.t === 2 ? { x: 0, z: -1, keys: key.dash } : neutral();
      p.lastInput = z.t;
      z.step();
    }
    expect(p.cool).toBeGreaterThan(0);
    expect(z.settlements).toEqual([]);
  } finally {
    wants.mockRestore();
  }
});
