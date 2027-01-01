import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { chain, skills } from '../../src/world/crafts/fist';
import { moves } from '../../src/world/callings';
import { actor } from '../../src/world/hits';
import { features, unlock } from '../../src/world/journey';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, slotKeys, unpack, type Frame, type Input, type Pose } from '../../src/world/protocol';
import { distance, lakePlaces, offset, origin, pt, type Point } from '../../src/world/shore';
import { ringCenter, ringRadius } from '../../src/world/versus';
import { Zone } from '../../src/world/zone';

function atLake() {
  const z = new Zone('lake', 'test');
  const p = z.join('me', freshHero('Lam'));
  z.step();
  const f = new Interest().frame(z, p, 0);
  const motion = new LocalMotion();
  motion.receive(f, p, 1000);
  const see = (now: number) => motion.advance(1 / 60, now, pt(0, 0), f, p);
  const press = (keys: number, seq = 1) => motion.press(seq, { ...neutral(), keys, z: -1 }, 1001, f, p, []);
  return { f, p, motion, see, press };
}

it('starts a local slash before the first packet and cancels a rejected command at the right acknowledgement', () => {
  const { p, f, motion, see, press } = atLake();
  press(key.slash, 3);
  expect(see(1010).anim).toBe('slash_1');
  expect(p.anim).toBe('idle');
  motion.receive({ ...f, ack: 2 }, p, 1050);
  expect(see(1060).anim).toBe('slash_1');
  motion.receive({ ...f, ack: 3 }, p, 1100);
  expect(see(1105)).toBe(p);
});

it('faces where he was told last until the region has heard of it, but only if it will turn him', () => {
  const west = pt(-1, 0), WEST = -Math.PI / 2;
  const told = (atOnce: boolean, more: Partial<Frame> = {}, self: Partial<Pose> = {}) => {
    const { p, f, motion } = atLake();
    motion.turnsAtOnce = atOnce;
    Object.assign(p, { face: 1, ...self });
    const frame = { ...f, transit: 5, ...more };
    motion.receive(frame, p, 1000);
    motion.press(1, { ...west, keys: 0 }, 1001, frame, p, []);
    motion.press(2, neutral(), 1050, frame, p, []);
    const waits = motion.facing(frame, p, pt(0, 0));
    motion.press(3, { ...neutral(), keys: key.slash }, 1060, frame, p, []);
    const cut = motion.advance(1 / 60, 1061, pt(0, 0), frame, p);
    return { waits, cut: cut.face, heard: motion.facing({ ...frame, ack: 3 }, p, pt(0, 0)), held: motion.facing(frame, p, west) };
  };
  expect(told(true)).toEqual({ waits: WEST, cut: WEST, heard: 1, held: WEST });
  // With the flag `footwork` off he waits for the region, as ever.
  expect(told(false)).toEqual({ waits: 1, cut: 1, heard: 1, held: 1 });
  // In a match everybody faces his rival, and a stick that is let go before a move is over turns nobody.
  expect(told(true, { duel: {} as Frame['duel'] })).toMatchObject({ waits: 1, held: 1 });
  expect(told(true, {}, { until: 60 })).toMatchObject({ waits: 1 });
});

it('respects the closed ice, the action cooldown and the edge of the world even with no recent server confirmation', () => {
  const { p, f, motion, see, press } = atLake();
  Object.assign(p, lakePlaces.ice);
  motion.receive(f, p, 1000);
  press(key.dash);
  expect(see(1010).anim).toBe('dash');
  for (let i = 0; i < 15; i++) see(1020 + 16 * i);
  expect(motion.position).toEqual(pt(lakePlaces.ice.x, lakePlaces.ice.z));
  expect(p.z).toBe(-9);
  expect(see(1250).anim).toBe('idle');
  motion.reset();
  Object.assign(p, pt(154, 0));
  motion.receive(f, p, 1000);
  f.dash = 8;
  press(key.dash);
  expect(see(1020)).toBe(p);
  motion.advance(0.1, 1030, pt(1, 0), f, p);
  expect(motion.position.x).toBe(154);
});

it('stops at the edge of the ring in the arena, walking and dashing, where the server stops him too', () => {
  for (const arena of [true, undefined]) {
    const { p, f, motion, press } = atLake();
    f.duel = { arena } as Frame['duel'];
    Object.assign(p, offset(ringCenter, 2, ringRadius - 0.5));
    motion.receive(f, p, 1000);
    for (let i = 0; i < 6; i++) motion.advance(1 / 60, 1001 + 16 * i, pt(Math.sin(2), Math.cos(2)), f, p);
    p.face = 2;
    press(key.dash);
    for (let i = 0; i < 3; i++) motion.advance(1 / 60, 1100 + 16 * i, pt(0, 0), f, p);
    const far = distance(motion.position, ringCenter);
    if (arena) expect(far).toBeCloseTo(ringRadius, 9);
    // At the ring of Băng Hồ he steps over it, and has given up.
    else expect(far).toBeGreaterThan(ringRadius + 0.1);
  }
});

it('previews a guard only for an incoming attack on this player, without granting healing, hits or rewards', () => {
  const { p, f, motion, see } = atLake();
  const foe = actor('m1', 'wisp', pt(origin.x, origin.z - 5), 20);
  foe.warn = f.tick + 8;
  f.aimed = [foe.id];
  const hp = p.hp;
  motion.press(1, { ...neutral(), keys: key.slash }, 1000, f, p, [foe]);
  expect(see(1016).anim).toBe('guard');
  expect(p.hp).toBe(hp);
  expect(f.events).toEqual([]);
  motion.receive({ ...f, ack: 1 }, p, 1100);
  motion.press(2, { ...neutral(), keys: key.slash }, 1101, { ...f, aimed: [] }, p, [foe]);
  expect(see(1116).anim).toBe('slash_1');
});

it('previews a guard out of a chain as soon as the server lets him, and not in a match', () => {
  const { total } = skills.chain_thrust;
  for (const [at, duel, seen] of [[chain.guards - 1, false, 'chain_thrust'], [chain.guards, false, 'guard'], [chain.guards, true, 'chain_thrust']] as const) {
    const { p, f, motion, see } = atLake();
    const foe = actor('m1', 'wisp', pt(origin.x, origin.z - 5), 20);
    foe.warn = f.tick + 8;
    f.aimed = [foe.id];
    if (duel) f.duel = {} as Frame['duel'];
    Object.assign(p, { calling: 'fist', anim: 'chain_thrust', until: f.tick - at + total });
    motion.receive(f, p, 1000);
    motion.press(1, { ...neutral(), keys: key.slash }, 1000, f, p, [foe]);
    expect(see(1016).anim, at + ' ' + duel).toBe(seen);
  }
});

it('winds up in a match for a Q that keeps his feet where they are however far off the other one is, and shows nothing as he shuts a moon', () => {
  for (const [calling, still, seen, why] of [['fist', true, 'thunder'], ['fist', false, 'cast'], ['fist', false, 'idle', 'far'], ['sword', true, 'moon'], ['seal', true, 'star']] as const) {
    const z = new Zone('lake', 'test'),
      h = freshHero('Lam', calling);
    unlock(h, features.filter((f) => still || f !== 'skills_still'), 0);
    const p = z.join('me', h);
    z.step();
    const f = new Interest().frame(z, p, 0),
      rival = actor('p1', 'ronin', offset(p, 0, moves[calling].cast + (why ? 0.1 : -0.1)), 200),
      motion = new LocalMotion();
    f.duel = { strokes: [], opponents: ['p1'] } as unknown as Frame['duel'];
    motion.receive(f, p, 1000);
    motion.press(1, { ...neutral(), keys: slotKeys.q }, 1001, f, p, [rival]);
    const now = motion.advance(1 / 60, 1010, pt(0, 0), f, p);
    expect([now.anim, motion.refusal(f, 1010)]).toEqual([seen, why && ['q', why]]);
    if (seen === 'idle') continue;
    expect(now.warn - f.tick).toBeGreaterThanOrEqual(40);
    if (calling !== 'sword') continue;
    f.craft!.moon = 30;
    motion.reset();
    motion.receive(f, p, 1100);
    motion.press(2, { ...neutral(), keys: slotKeys.q }, 1101, f, p, [rival]);
    expect(motion.advance(1 / 60, 1110, pt(0, 0), f, p).anim).toBe('idle');
  }
});

it('ignores a stale action after a reconnect, death or failed socket send', () => {
  const { p, f, motion, see, press } = atLake();
  press(key.slash, 0);
  expect(see(1020)).toBe(p);
  press(key.dash);
  motion.reset();
  expect(see(1030)).toBe(p);
  motion.receive(f, p, 1100);
  motion.press(3, { ...neutral(), keys: key.slash }, 1120, f, p, []);
  motion.receive({ ...f, dead: 100 }, p, 1140);
  expect(see(1145)).toBe(p);
  motion.press(4, { ...neutral(), keys: key.slash }, 1410, f, p, []);
  expect(see(1420)).toBe(p);
});

/** The page and the region side by side, `late` ticks apart in either direction, on the way from one point to another.
 * `press` is sent once, at that tick. */
type Way = { area?: 'shore' | 'lake'; from: Point; to: Point; riding: boolean; press?: [at: number, keys: number] };
function travel(how: Way) {
  const { area = 'shore', from, to, riding, press } = how,
    late = 6;
  const z = new Zone(area, 'road'),
    h = freshHero('Lam');
  unlock(h, [...features], 0);
  Object.assign(h.journey!.stable!, { mount: 'horse', owned: ['horse'] });
  const p = z.join('me', h, from);
  for (const m of z.mobs.values()) m.next = Infinity;
  z.winter = false;
  Object.assign(p, { session: true, auto: false, mounted: riding });
  const length = distance(from, to),
    way = pt((to.x - from.x) / length, (to.z - from.z) / length);
  const up: [due: number, seq: number, data: Input][] = [],
    down: [due: number, frame: Frame][] = [];
  const motion = new LocalMotion(),
    interest = new Interest();
  let seq = 0,
    ack = 0,
    frame: Frame | undefined,
    self: Pose | undefined;
  const gaps: number[] = [],
    rides: [page: boolean, region: boolean][] = [];
  for (let t = 0; t < 4 * HZ; t++) {
    const now = 1000 + (t * 1000) / HZ;
    for (const [due, f] of down)
      if (due === t) {
        frame = f;
        self = unpack(f.actors.find((a) => a[0] === 'me')!);
        motion.receive(f, self, now);
      }
    if (frame && self) {
      const keys = press?.[0] === t ? press[1] : 0;
      if (keys || t % 3 === 0) {
        up.push([t + late, ++seq, { ...way, keys }]);
        if (keys) motion.press(seq, { ...way, keys }, now, frame, self, []);
      }
      motion.advance(1 / HZ, now, way, frame, self);
    }
    for (const [due, n, data] of up)
      if (due === t) {
        ack = n;
        p.input = { ...data, keys: p.input.keys | data.keys };
        p.lastInput = z.t;
      }
    z.step();
    if (t % 4 === 0) {
      // Every frame is a whole one here, as if the page had just asked for it.
      interest.clear();
      down.push([t + late, interest.frame(z, p, ack)]);
    }
    if (frame) {
      gaps.push(distance(motion.position, p));
      rides.push([motion.riding(frame), p.mounted]);
    }
  }
  return { gaps, rides, worst: Math.max(...gaps), p, position: motion.position };
}

const roads = [
  { area: 'shore', from: pt(-10, 64), to: pt(-28, 38) },
  { area: 'lake', from: pt(0, 70), to: pt(0, 24) },
] as const;

/** Past this the page gives up and jumps to where the region has him. */
const snap = 1.25;

it('keeps a rider as close to the region as his speed allows, on the roads of both areas', () => {
  for (const road of roads) {
    const ride = travel({ ...road, riding: true }),
      walk = travel({ ...road, riding: false });
    expect(ride.rides.every(([page, region]) => page && region), road.area).toBe(true);
    expect(distance(ride.p, road.from) / distance(walk.p, road.from), road.area).toBeCloseTo(1.25, 1);
    // A page that forgets the greater speed falls behind by more than this.
    expect(ride.worst, road.area).toBeLessThan(walk.worst * 1.3);
    expect(ride.worst, road.area).toBeLessThan(0.75);
  }
});
it('agrees where the road ends under a rider', () => {
  const off = travel({ from: pt(0, 72), to: pt(-10, 40), riding: true }),
    [page, region] = [0, 1].map((k) => off.rides.findIndex((r) => !r[k]));
  expect(region).toBeGreaterThan(20);
  expect(page).toBeGreaterThanOrEqual(region);
  expect(page - region).toBeLessThanOrEqual(10);
  expect(off.worst).toBeLessThan(0.75);
  expect(off.gaps.at(-1)).toBeLessThan(0.6);
});
it('takes a rider off the animal at once when he strikes, dodges or throws, and ends where he would on foot', () => {
  const at = 100;
  for (const road of roads)
    for (const keys of [key.slash, key.dash, key.cast, key.auto]) {
      const ride = travel({ ...road, riding: true, press: [at, keys] }),
        walk = travel({ ...road, riding: false, press: [at, keys] }),
        what = road.area + ' ' + keys;
      const first = ride.rides.length - (4 * HZ - at);
      expect(ride.rides[first - 1], what).toEqual([true, true]);
      // The page does not wait for the region, and the region does not call him back.
      expect(ride.rides.slice(first).some(([page]) => page), what).toBe(false);
      expect(ride.rides[first + 12], what).toEqual([false, false]);
      const worst = ({ gaps }: typeof ride) => Math.max(...gaps.slice(first));
      expect(worst(ride), what).toBeLessThan(Math.max(snap, worst(walk) + 0.05));
      expect(Math.abs(ride.gaps.at(-1)! - walk.gaps.at(-1)!), what).toBeLessThan(0.05);
    }
});
it('rides again after a command that the region has seen, and after a new connection', () => {
  const { f, p, motion } = atLake();
  f.riding = true;
  expect(motion.riding(f)).toBe(true);
  // Never sent, so nothing takes him off.
  motion.press(0, { ...neutral(), keys: key.slash }, 1001, f, p, []);
  expect(motion.riding(f)).toBe(true);
  motion.press(4, { ...neutral(), keys: key.slash }, 1001, f, p, []);
  expect(motion.riding(f)).toBe(false);
  expect(motion.riding({ ...f, ack: 4 })).toBe(true);
  expect(motion.riding({ ...f, ack: 4, riding: undefined })).toBe(false);
  motion.reset();
  expect(motion.riding(f)).toBe(true);
});
