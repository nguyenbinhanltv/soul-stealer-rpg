import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import { HZ, key, neutral, type Effect, type Frame, type Input, type Reply } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { decodeFrame } from '../../src/world/wire';

/** An open piece of the road, away from every camp and post. */
const road = pt(-20, 50);
const start = 1000;
const seat = (id: string, x: number, z: number) => ({
  id,
  hero: freshHero(id),
  receipt: '',
  place: { ...initial(), x, z, auto: false },
  epoch: '1',
  connected: true,
});
type Play = { region: Region; talk: (data?: Partial<Input>) => void };
/** Twenty seconds of a live region: B holds a brute and C two smaller ones, both by the same rules. A stands between
 * them and does what `act` says with the ticks since the start, or there is no A at all. */
function fight(act?: (t: number, play: Play) => void) {
  const frames = { b: [] as Frame[], c: [] as Frame[] };
  const region = new Region({ area: 'shore', limit: 4, saved: null }, (e) => {
    for (const u of e.op === 'frames' ? e.updates : [])
      if (u.payload && u.id in frames) frames[u.id as 'b' | 'c'].push(decodeFrame(u.payload as Uint8Array));
  });
  const z = region.zone;
  z.mobs.clear();
  z.t = start;
  const seats = [seat('b', road.x, road.z), seat('c', road.x + 7, road.z)];
  if (act) seats.push(seat('a', road.x + 2, road.z));
  region.handle({ op: 'join', seats });
  const [b, c] = ['b', 'c'].map((id) => z.people.get(id)!);
  const mobs = [
    z.spawn('brute', pt(b.x, b.z + 2)),
    z.spawn('husk', pt(c.x, c.z + 1.8)),
    z.spawn('wisp', pt(c.x + 1, c.z + 6)),
  ];
  for (const m of mobs) Object.assign(m, { hp: 9000, max: 9000 });
  const speak = (id: string, data: Partial<Input> = {}) =>
    region.handle({ op: 'input', id, seq: z.t, data: { ...neutral(), ...data } });
  const ticks: unknown[] = [];
  let still = 0;
  for (let t = 0; t < 20 * HZ; t++) {
    act?.(t, { region, talk: (data) => speak('a', data) });
    if (t % 3 === 0)
      for (const [p, own] of [
        [b, mobs.slice(0, 1)],
        [c, mobs.slice(1)],
      ] as const) {
        const blow = own.some((m) => m.warn && m.warn - z.t <= 6);
        speak(p.id, { keys: blow || p.until <= z.t ? key.slash : p.cast <= z.t ? key.cast : 0 });
      }
    region.step();
    region.handle({ op: 'settled' });
    if ((z.people.get('a')?.still ?? 0) > z.t) still++;
    ticks.push([
      z.t,
      [b, c].map((p) => [p.x, p.z, p.hp, p.anim, p.until, p.dash, p.cast, p.combat]),
      mobs.map((m) => [m.x, m.z, m.hp, m.target, m.warn, m.next, m.until]),
    ]);
  }
  const sent = Object.values(frames).map((list) =>
    list.map((f) => [f.tick, f.events.filter((e) => !e.remote).map((e) => [e.type, e.amount, e.x, e.z])]),
  );
  return { ticks, sent, still, a: z.people.get('a') };
}
const own = (sent: ReturnType<typeof fight>['sent'][number], ...types: Effect['type'][]) =>
  sent.flatMap(([, events]) => (events as unknown[][]).filter(([type]) => types.includes(type as Effect['type'])));

it('goes on at the same rate for the others and their enemies, whatever one of them opens, loses or dodges', () => {
  const without = fight();
  // The scene is a real fight: both guard several blows, and get a frame every four ticks.
  for (const sent of without.sent) {
    expect(own(sent, 'parry').length).toBeGreaterThan(4);
    expect(sent.length).toBeGreaterThanOrEqual((20 * HZ) / 4);
  }
  const at = 4 * HZ;
  const halt = (region: Region) => {
    const request = { op: 'action' as const, seq: 1, epoch: '1', version: 0, id: 'halt-1', arg: 'halt' };
    region.handle({ op: 'action', id: 'a', request });
  };
  const beat = (t: number, talk: Play['talk']) => t % 3 === 0 && talk();
  const scenes: Record<string, (t: number, play: Play) => void> = {
    'stands there': (t, { talk }) => beat(t, talk),
    // The page of a menu lets go of every key, ends a way or a trip, and then has nothing more to say.
    'opens a menu': (t, { region, talk }) => {
      if (t < at) beat(t, talk);
      if (t === at) {
        halt(region);
        talk();
      }
    },
    'opens and closes it all the time': (t, { region, talk }) => {
      if (t % 20 === 0) halt(region);
      if (t % 40 < 20) beat(t, talk);
    },
    'loses the line and comes back': (t, { region, talk }) => {
      if (t < at || t > 2 * at) beat(t, talk);
      if (t === at) region.handle({ op: 'presence', id: 'a', epoch: '2', connected: false });
      if (t === 2 * at) region.handle({ op: 'presence', id: 'a', epoch: '3', connected: true });
    },
  };
  for (const [name, act] of Object.entries(scenes)) {
    const w = fight(act);
    expect(w.ticks, name).toEqual(without.ticks);
    expect(w.sent, name).toEqual(without.sent);
    // The blows beside them land on this one too. Nothing is held back for somebody who is reading.
    expect(w.a!.hp, name).toBeLessThan(120);
  }
});
it('slows nobody down for the still moment of a perfect dodge', () => {
  const without = fight();
  let dashed = 0;
  const w = fight((t, { region, talk }) => {
    const z = region.zone,
      [brute] = z.mobs.values();
    // Through the blow in the tick before it lands, and then out of its reach.
    const now = !dashed && brute.warn - z.t === 4;
    if (now) dashed = t;
    if (now) talk({ x: -1, keys: key.dash });
    else if (t % 3 === 0) talk({ x: dashed && t < dashed + HZ ? -1 : 0 });
  });
  expect(dashed).toBeGreaterThan(0);
  // One dodge gives 1.7 seconds, and in this time the others and the enemies have missed no tick.
  expect(w.still).toBeGreaterThanOrEqual(1.6 * HZ);
  expect(w.still).toBeLessThanOrEqual(1.7 * HZ);
  expect(w.a!.hp).toBe(120);
  expect(w.ticks).toEqual(without.ticks);
  expect(w.sent).toEqual(without.sent);
});
it('repeats no blow for anybody when one line breaks in a fight and comes back', async () => {
  const regions = {} as Record<Area, Region>;
  const store = { restore: async () => null, restoreGate: async () => null, persist: async () => [] };
  const fail = vi.fn();
  const game = new WorldGame(store as unknown as WorldStore, fail, 4, async (boot, emit) => {
    const r = (regions[boot.area] = new Region(boot, emit));
    return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
  });
  await game.open();
  const connect = (id: string, x: number) => {
    const socket = new EventEmitter(),
      replies: Reply[] = [];
    const ws = Object.assign(socket, {
      readyState: WebSocket.OPEN as number,
      bufferedAmount: 0,
      close: () => {},
      send: (payload: string | Uint8Array) =>
        replies.push(typeof payload === 'string' ? JSON.parse(payload) : decodeFrame(payload)),
    });
    game.join(ws as unknown as WebSocket, seat(id, x, road.z), false, '');
    const { epoch } = replies.find((r) => r.op === 'welcome')!;
    const raw = (text: string) => socket.emit('message', text);
    const press = (seq: number, keys: number) => {
      const text = JSON.stringify({ op: 'input', epoch, seq, data: { ...neutral(), keys } });
      raw(text);
      return text;
    };
    const cut = () => {
      ws.readyState = WebSocket.CLOSED;
      socket.emit('close');
    };
    const effects = () => replies.flatMap((r) => (r.op === 'frame' ? r.events.map((e) => ({ ...e, at: r.tick })) : []));
    return { raw, press, cut, effects };
  };
  const a = connect('a', road.x),
    b = connect('b', road.x + 1);
  const { zone: z } = regions.shore;
  z.mobs.clear();
  const m = z.spawn('brute', pt(road.x + 0.5, road.z + 2));
  Object.assign(m, { hp: 9000, max: 9000 });
  const landed: number[] = [];
  let seq = 0,
    back: ReturnType<typeof connect> | undefined;
  const old: string[] = [];
  const step = () => {
    const due = m.warn;
    // B guards every blow. A guards the first, loses the line in the tick it lands, and misses the second.
    if (due && due - z.t === 4) {
      b.press(++seq, key.slash);
      if (!landed.length) old.push(a.press(1, key.slash));
      if (landed.length > 1) back?.press(landed.length, key.slash);
    }
    regions.shore.step();
    regions.shore.handle({ op: 'settled' });
    if (due && !m.warn) landed.push(z.t);
  };
  while (landed.length < 1) step();
  old.push(a.press(2, key.cast));
  step();
  a.cut();
  while (landed.length < 2) step();
  for (let i = 0; i < 5; i++) step();
  back = connect('a', road.x);
  // Whatever was still on its way on the old line, and the same words again on the new one, count for nothing.
  for (const text of old) [a, back].forEach((line) => line.raw(text));
  while (landed.length < 5) step();
  for (let i = 0; i < 4; i++) step();
  const mine = (line: { effects: ReturnType<typeof connect>['effects'] }, type: Effect['type']) =>
    line.effects().filter((e) => e.type === type && !e.remote);
  // One guard for each blow, and none twice.
  expect(mine(b, 'parry').map((e) => e.amount)).toEqual([1, 1, 1, 1, 1]);
  expect(mine(b, 'hit').filter((e) => e.hurt)).toEqual([]);
  expect([mine(a, 'parry').length, mine(back, 'parry').length]).toEqual([1, 3]);
  // The second blow landed once while nobody was there to see it, and is not shown again afterwards.
  expect(z.people.get('a')!.hp).toBe(98);
  expect([...a.effects(), ...back.effects()].filter((e) => e.hurt && !e.remote)).toEqual([]);
  // The swords asked for right before the break still fly, once in the eyes of B, and A finds nothing of them later.
  expect(new Set(b.effects().flatMap((e) => (e.type === 'cast' ? [e.at] : []))).size).toBe(1);
  expect(mine(back, 'cast')).toEqual([]);
  expect(b.effects().filter((e) => e.type === 'hit' && e.hurt)).toHaveLength(1);
  expect(fail).not.toHaveBeenCalled();
});
