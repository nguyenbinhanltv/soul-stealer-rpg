import { randomUUID } from 'node:crypto';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Encounter } from '../../server/world/encounter';
import type { FoxRoom } from '../../server/world/fox';
import { lordRooms } from '../../server/world/goals';
import { Interest } from '../../server/world/interest';
import { LordRoom, type Doorway, type Script } from '../../server/world/lordRoom';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { speakers } from '../../src/i18n';
import english from '../../src/i18n/en/lords';
import vietnamese from '../../src/i18n/vi/lords';
import vietnameseRelics from '../../src/i18n/vi/relics';
import { freshHero, strength } from '../../src/world/build';
import { callings, type Calling } from '../../src/world/callings';
import { allowed, court, rooted, doorsOf, duties, expeditions, fights, omens, passage, perils, type Dungeon, type Ground, type Passage, type Ticket } from '../../src/world/runs';
import type { Fighter } from '../../src/world/hits';
import { features, unlock } from '../../src/world/journey';
import {
  arrives,
  front,
  isLord,
  lordKinds,
  nextBlow,
  strikes,
  thick,
  touches,
  type LordKind,
  type LordView,
  type Plate,
  type Stroke,
} from '../../src/world/lords';
import { HZ, key, slotKeys, type Frame } from '../../src/world/protocol';
import { applyRelic, lordNumber, lordsOf, treasureOf } from '../../src/world/relics';
import { readSaid, textOf } from '../../src/world/say';
import { distance, offset, origin, toward, type Point } from '../../src/world/shore';
import { loud, Warnings } from '../../src/world/warnings';
import type { Mob } from '../../src/world/zone';
import { threatens } from '../../src/render/vfx/clear';
import { signs, touches as onSign } from '../../src/render/worldSigns';
import { reader } from '../../src/ui/words';
import { WorldRuns } from '../../src/ui/WorldRuns';
import { careful } from './lordPlayer';
import { stage } from './stage';

// The server draws this number, and the same hands need the same ticks for it.
vi.mock('node:crypto', async (load) => ({ ...(await load<typeof import('node:crypto')>()), randomInt: () => 4 }));
function hero(without: readonly string[] = [], calling?: Calling) {
  const h = freshHero('An', calling);
  unlock(h, features.filter((f) => !without.includes(f)), 0);
  h.quests.push('warden', 'lake', 'kiln', 'palace', ...lordKinds);
  return h;
}
const spec = (kind: LordKind, members = ['a'], hard = false, seed = 4): Ticket => ({
  ...{ id: randomUUID(), seed, v: 1, kind, step: 0, hard, members },
  expires: Date.now() + 86400000,
});
type Opened = { r: LordRoom; people: Fighter[] };
/** Whether somebody has found the fox in the maze. */
const known = (r: LordRoom) => (r as FoxRoom)['known'];
function open(kind: LordKind, count = 1, hard = false, seed = 4, calling?: Calling): Opened {
  const ids = Array.from({ length: count }, (_, i) => String(i)),
    r = new lordRooms[kind](spec(kind, ids, hard, seed), 0);
  return { r, people: ids.map((id, i) => r.zone.join(id, hero([], calling), r.door(i))) };
}
type Told = { seen: Map<number, Stroke>; hurt: number };
/** Everybody plays carefully until it is over, or until `stop` says so. */
function play({ r, people }: Opened, stop?: (v: LordView) => boolean, blind = false): Told {
  const seen = new Map<number, Stroke>();
  let hurt = 0;
  while (!r.won && r.zone.t < r.deadline && people.some((p) => !p.dead)) {
    for (const p of people) {
      p.lastInput = r.zone.t;
      p.input = careful(r, p, { blind });
    }
    r.zone.step();
    for (const s of r.view().lord!.strokes) seen.set(s.id, s);
    hurt += r.zone.events.filter((e) => e.type === 'hit' && e.hurt).length;
    r.zone.events.length = 0;
    if (stop?.(r.view().lord!)) break;
  }
  return { seen, hurt };
}

/** A room whose lord does nothing but the blows a test asks for. */
class Bench extends LordRoom {
  made?: Stroke;
  constructor(
    private readonly asks: Parameters<LordRoom['throw']>,
    ...door: Doorway
  ) {
    super('dragon', offset(court, 0, 9), { vigour: 5000, company: 1, hardy: 1 }, 'dragonWater', ...door);
  }
  protected *life(): Script {
    this.made = this.throw(...this.asks);
    for (;;) yield;
  }
  override throw(...asks: Parameters<LordRoom['throw']>) {
    return super.throw(...asks);
  }
}
const lane: Plate = { shape: 'lane', x: 0, z: 22, face: 0, reach: 9, width: 2.4 };
const fan: Plate = { shape: 'fan', x: 1, z: 27, face: 0.6, reach: 5, half: 0.7 };
const band: Plate = { shape: 'band', x: 0, z: 27, face: -1, reach: 6.8, half: 1.2, width: 2.4 };
const grid = (): Point[] => {
  const all: Point[] = [];
  for (let x = -12; x <= 12; x += 0.37) for (let z = 15; z <= 39; z += 0.37) all.push({ x, z });
  return all;
};
const blow = (plate: Plate, more: Partial<Stroke> = {}): Stroke => ({ ...plate, id: 1, from: 0, lands: 60, ends: 60, ...more });

it('meets whoever stands on a plate, along a lane, round a slice and along an arc with round ends', () => {
  expect([touches(lane, { x: 1.19, z: 25 }), touches(lane, { x: 1.21, z: 25 })]).toEqual([true, false]);
  expect([touches(lane, { x: 0, z: 21.9 }), touches(lane, { x: 0, z: 31.1 })]).toEqual([false, false]);
  const at = (turn: number, far: number) => offset({ x: 1, z: 27 }, 0.6 + turn, far);
  expect([touches(fan, at(0.69, 4.9)), touches(fan, at(0.71, 4.9)), touches(fan, at(0, 5.1))]).toEqual([true, false, false]);
  const round = (turn: number, far: number) => offset(court, -1 + turn, far);
  expect([touches(band, round(1.1, 5.7)), touches(band, round(-1.1, 7.9)), touches(band, round(0, 5.5))]).toEqual([true, true, false]);
  // The middle of the ring and the other side of it are safe.
  expect([touches(band, court), touches(band, round(Math.PI, 6.8))]).toEqual([false, false]);
  // At both ends it is half as long as it is wide.
  const end = round(1.2, 6.8);
  expect([touches(band, offset(end, 0.2 + Math.PI / 2, 1.1)), touches(band, offset(end, 0.2 + Math.PI / 2, 1.3))]).toEqual([true, false]);
});
it('strikes with a front nobody who stands on the plate is spared by, and nobody beside it is met by', () => {
  const runs: Stroke[] = [
    blow({ ...lane, z: 15, reach: 24, width: 6 }, { run: 'on', ends: 210 }),
    blow({ ...fan, reach: 11, half: 0.8 }, { run: 'left', ends: 100 }),
    blow({ ...fan, reach: 11, half: 0.8 }, { run: 'right', ends: 100 }),
    blow({ ...fan, reach: 5, half: 2.6 }, { run: 'in', ends: 150 }),
  ];
  for (const s of runs) {
    const wrong: string[] = [];
    const agree = (is: boolean, ...what: unknown[]) => is || wrong.push([s.run, ...what].join(' '));
    let met = 0;
    for (const p of grid()) {
      let first: number | undefined;
      for (let t = 0; t <= s.ends + 5 && first === undefined; t++) if (strikes(s, p, t)) first = t;
      const once = first !== undefined;
      agree(arrives(s, p) === first, p.x, p.z, 'arrives', first);
      agree(!once || touches(s, p), p.x, p.z, 'beside it');
      // The very tip of what turns or closes is a hair's breadth, so only what is well inside has to be reached.
      const inner = touches({ ...s, reach: s.reach - 0.3, half: (s.half ?? 0) - 0.12, width: (s.width ?? 0) - 0.2 }, p);
      agree(once || !inner || distance(s, p) <= 0.6, p.x, p.z, 'spared');
      if (once) met++;
    }
    expect(wrong).toEqual([]);
    expect(met).toBeGreaterThan(100);
  }
  // Which way it goes: out along the lane, inwards as a ring, to one side and to the other.
  const [on, left, right, ring] = runs;
  expect(front(on, 210)!.z).toBeGreaterThan(front(on, 60)!.z + 20);
  expect([front(ring, 60)!.reach, front(ring, 150)!.reach, front(ring, 100)!.width]).toEqual([5, 0, thick]);
  expect(front(left, 100)!.face).toBeGreaterThan(front(left, 60)!.face);
  expect(front(right, 100)!.face).toBeLessThan(front(right, 60)!.face);
  expect([front(on, 59), front(on, 211)]).toEqual([undefined, undefined]);
});
it('draws on the ground what strikes, no more and no less: the plate while it waits, then the front that runs over it', () => {
  const strokes: Stroke[] = [
    blow(lane),
    blow(fan),
    blow({ ...fan, half: undefined }),
    blow(band),
    blow({ ...lane, z: 15, reach: 24, width: 6 }, { run: 'on', ends: 210 }),
    blow({ ...fan, reach: 11, half: 0.8 }, { run: 'left', ends: 100 }),
    blow({ ...fan, reach: 5, half: 2.6 }, { run: 'in', ends: 150 }),
  ];
  for (const s of strokes) {
    const plate = signs(s, 30);
    expect(plate).toHaveLength(1);
    expect(plate[0]).toMatchObject({ time: 0.5, duration: 1 });
    for (const p of grid()) expect(onSign(plate[0], p, 0), [s.shape, p.x, p.z].join(' ')).toBe(touches(s, p));
    // Nothing flashes where nothing strikes any more.
    expect(signs(s, s.ends + 1)).toEqual([]);
    if (!s.run) continue;
    for (const t of [s.lands, Math.round((s.lands + s.ends) / 2), s.ends - 5]) {
      const [under, hot] = signs(s, t);
      expect([under.time < under.duration, hot.time < hot.duration, hot.id === under.id]).toEqual([true, true, false]);
      expect(hot.duration - hot.time).toBeLessThan(0.3);
      for (const p of grid()) expect(onSign(under, p, 0) && onSign(hot, p, 0), [s.run, t, p.x, p.z].join(' ')).toBe(strikes(s, p, t));
    }
  }
});
it('is heard once for each blow that will find whoever listens, however he walks, and the flood louder than a bite', () => {
  const { r, people } = open('dragon'),
    [p] = people,
    lord = r.enemies[0],
    flood = blow({ ...lane, z: 15, reach: 24, width: 14 }, { id: 5, run: 'on', ends: 210, firm: true }),
    bite = blow({ ...lane, z: 25, reach: 7 }, { id: 6 });
  const frame = (tick: number, strokes = [flood, bite]) =>
      ({ tick, areaPreview: true, run: { kind: 'dragon', lord: { strokes } } }) as unknown as Frame,
    heard = new Warnings(),
    listen = (tick: number, z: number) => heard.read(frame(tick), Object.assign(p, { x: 0, z }), [p, lord]);
  const first = listen(0, 27);
  expect(first.map((a) => [a.id, loud(a)])).toEqual([
    ['stroke6', false],
    ['stroke5', true],
  ]);
  expect(first[1].warn).toBe(arrives(flood, p));
  for (let t = 1; t < 200; t++) expect(listen(t, 27 + t / 40)).toEqual([]);
  heard.reset();
  // Nobody is warned of what passes him by.
  expect(heard.read(frame(0), Object.assign(p, { x: 9, z: 27 }), [p, lord])).toEqual([]);
});
it('takes the light from strokes of the brush beside an arc too', () => {
  const [arc] = signs(blow(band), 30),
    at = (turn: number, far: number) => offset(court, -1 + turn, far);
  expect([at(0, 6.8), at(1, 8.3), at(-1, 5.3)].map((p) => threatens(arc, p))).toEqual([true, true, true]);
  expect([court, at(0, 9), at(Math.PI, 6.8)].map((p) => threatens(arc, p))).toEqual([false, false, false]);
});
it('tells a guard of the first blow it can turn, and of water only whoever asks for all', () => {
  const near = blow(lane, { id: 7 }),
    water = blow(lane, { id: 8, lands: 40, ends: 40, firm: true }),
    p = { x: 0, z: 25 };
  expect(nextBlow([near, water], p, 0)).toMatchObject({ id: 7, warn: 60 });
  expect(nextBlow([near, water], p, 0, true)).toMatchObject({ id: 8, warn: 40 });
  expect(nextBlow([near, water], p, 50, true)).toMatchObject({ id: 7 });
  expect([nextBlow([near], p, 61), nextBlow([near], { x: 9, z: 25 }, 0)]).toEqual([undefined, undefined]);
});

/** What the blow did to somebody at this place who presses `keys` so many ticks before it arrives. */
function answer(asks: Parameters<LordRoom['throw']>, at: Point, keys = 0, before = 0, face?: number) {
  const r = new Bench(asks, spec('dragon'), 0),
    p = r.zone.join('a', hero(), at);
  p.lightStep = false;
  p.auto = false;
  const full = p.hp;
  for (let i = 0; i < 260; i++) {
    const due = r.made && arrives(r.made, p);
    p.lastInput = r.zone.t;
    const now = due !== undefined && due - r.zone.t === before;
    p.input = { x: 0, z: 0, keys: now ? keys : 0 };
    if (now && face !== undefined) p.input = { x: Math.sin(face), z: Math.cos(face), keys };
    r.zone.step();
  }
  return { lost: full - p.hp, r, p, solved: !!r.credit.get('a')?.solved, held: !!r.proof() && r['defended'].has('a') };
}
it('shows a blow for as long as those of the guardians, and hurts once and only where it was shown', () => {
  expect(answer([lane, 16], { x: 0, z: 25 })).toMatchObject({ lost: 16, solved: false });
  expect(answer([lane, 16], { x: 2, z: 25 })).toMatchObject({ lost: 0, solved: false });
  const body = answer([lane, 16], { x: 0, z: 25 }).r.made!,
    ground = answer([fan, 16, { firm: true }], { x: 0, z: 25 }).r.made!;
  expect([body.lands - body.from, ground.lands - ground.from]).toEqual([40, 60]);
  // One that runs meets everybody once, however long it takes to go by.
  expect(answer([{ ...lane, z: 15, reach: 24 }, 16, { run: 'on', runs: 150, firm: true }], { x: 0, z: 25 }).lost).toBe(16);
});
it('is turned by a guard in time, unless it is water, bone or fire, and never finds whoever dashes', () => {
  const at = { x: 0, z: 25 };
  expect(answer([lane, 16], at, key.slash, 4)).toMatchObject({ lost: 0, solved: true, held: true });
  expect(answer([lane, 16, { firm: true }], at, key.slash, 4)).toMatchObject({ lost: 16, solved: false });
  const wall: Parameters<LordRoom['throw']> = [{ ...lane, z: 15, reach: 24, width: 14 }, 16, { run: 'on', runs: 150, firm: true }];
  // Straight through the flood.
  expect(answer(wall, at, key.dash, 6, Math.PI)).toMatchObject({ lost: 0, solved: true });
});
it('cannot be reached while it is away, and is no goal for anybody', () => {
  const { r, people } = open('dragon');
  const [p] = people,
    lord = r.enemies[0];
  while (!lord.away) r.zone.step();
  Object.assign(p, offset(lord, 0, 1));
  expect(r.zone['targets'](p, 13)).toEqual([]);
  const full = lord.hp;
  for (let i = 0; i < 40; i++) {
    p.lastInput = r.zone.t;
    p.input = { x: 0, z: 0, keys: i % 20 ? 0 : key.slash };
    r.zone.step();
  }
  expect(lord.hp).toBe(full);
});

for (const kind of lordKinds)
  for (const hard of [false, true])
    it(['lets', kind, hard ? 'of the hard way' : '', 'be beaten without a scratch that could not be avoided, alone and by four'].join(' '), () => {
      for (const count of [1, 4]) {
        const opened = open(kind, count, hard),
          { seen, hurt } = play(opened),
          { r } = opened;
        expect([r.won, count], 'after ' + r.zone.t / HZ).toEqual([true, count]);
        expect(r.zone.t / HZ).toBeGreaterThan(60);
        expect(r.earned()).toHaveLength(count);
        expect(hurt).toBeLessThanOrEqual(hard ? 4 * count : 0);
        // Whoever stands on a sign has all this time to leave it.
        for (const s of seen.values()) expect(s.lands - s.from).toBeGreaterThanOrEqual(s.firm ? 60 : 40);
      }
    }, 60_000);
it('ends when everybody has fallen and pays nobody', () => {
  for (const kind of lordKinds) {
    const { r, people } = open(kind, 2);
    while (people.some((p) => !p.dead) && r.zone.t < r.deadline) r.zone.step();
    expect([r.won, r.zone.t < r.deadline, r.earned()]).toEqual([false, true, []]);
  }
});

// Giao Long
it('shows by the wake where the dragon comes up, under one of them, and its tail under another', () => {
  for (const count of [1, 3]) {
    const opened = open('dragon', count);
    let burst: Stroke[] = [];
    play(opened, (v) => v.act === 'breach' && (burst = v.strokes).length === Math.min(2, count));
    const { r, people } = opened,
      lord = r.enemies[0];
    expect(lord.away).toBe(true);
    expect(Math.min(...people.map((p) => distance(p, burst[0])))).toBeLessThan(0.3);
    expect(burst.every((s) => s.firm && s.shape === 'fan')).toBe(true);
    const lands = burst[0].lands;
    while (r.zone.t < lands) r.zone.step();
    expect(distance(lord, burst[0])).toBeLessThan(1);
    if (count > 1) expect(burst[1].lands - burst[0].lands).toBeGreaterThanOrEqual(30);
    // It lies there for three seconds once it has come up, and nobody who strikes its head stands where the tail falls.
    let lies = 0;
    while (r.view().lord!.act === 'breach') {
      if (!lord.away) lies++;
      r.zone.step();
    }
    expect(lies).toBeGreaterThan(3 * HZ);
    if (count > 1) expect(distance(lord, burst[1]) - burst[1].reach).toBeGreaterThan(3);
  }
});
it('brings the tail up under whoever stands apart from the head', () => {
  const { r, people } = open('dragon', 2),
    [a, b] = people;
  for (let i = 0; r.view().lord!.strokes.length < 2 || r.view().lord!.act !== 'breach'; i++) {
    expect(i).toBeLessThan(60 * HZ);
    for (const p of people) p.hp = p.max;
    Object.assign(a, offset(court, 0, 8));
    Object.assign(b, offset(court, Math.PI, 8));
    r.zone.step();
  }
  const [head, tail] = r.view().lord!.strokes;
  expect([a, b].map((p) => Math.min(distance(p, head), distance(p, tail)) < 0.3)).toEqual([true, true]);
  expect(distance(head, tail)).toBeGreaterThan(15);
});
it('lies on the strip that is shown when it rolls over, with the head and with everything that follows it', () => {
  let rolls = 0;
  for (const seed of [1, 2, 3]) {
    const opened = open('dragon', 1, false, seed),
      { r } = opened,
      swum: Point[] = [];
    let began = 0;
    play(opened, (v) => {
      if (v.act !== 'roll') return false;
      const { x, z } = r.enemies[0];
      if (v.motion === 'move') began = swum.push({ x, z }) === 1 ? r.zone.t : began;
      if (v.motion !== 'windup' || !swum.length) return false;
      const strip = v.strokes.find((s) => s.shape === 'band')!;
      // It has come round by itself, and not because the time for it was over.
      expect(v.since - began).toBeLessThan(280);
      // The strip is a good sixteen metres long, and so is what it has just swum along it.
      const length = 2 * strip.half! * strip.reach;
      let back = 0;
      for (let i = swum.length - 1; i > 0 && back < length; i--) {
        expect(Math.abs(distance(swum[i], strip) - strip.reach), String(back)).toBeLessThan(0.4);
        expect(touches(strip, swum[i])).toBe(true);
        back += distance(swum[i], swum[i - 1]);
      }
      expect(back).toBeGreaterThanOrEqual(length);
      swum.length = 0;
      return ++rolls % 3 === 0;
    });
  }
  expect(rolls).toBe(9);
});
it('leaves one gap in the flood that is wide enough, never where somebody waits, and on the hard way a second one elsewhere', () => {
  for (const hard of [false, true])
    for (const seed of [1, 2, 3, 4, 5]) {
      const opened = open('dragon', 1, hard, seed),
        waves = new Map<number, Stroke[]>();
      const { seen } = play(opened, (v) => v.act === 'art' && v.motion === 'recover');
      for (const s of seen.values()) if (s.run === 'on') waves.set(s.lands, [...(waves.get(s.lands) ?? []), s]);
      const walls = [...waves.values()].slice(0, hard ? 2 : 1);
      expect(walls.map((w) => w.length)).toEqual(hard ? [2, 2] : [2]);
      const gaps = walls.map((wall) => {
        const across = wall[0].face + Math.PI / 2,
          middle = offset(court, wall[0].face, -12),
          dry: number[] = [];
        for (let a = -11; a <= 11; a += 0.05) if (!wall.some((s) => touches(s, offset(offset(middle, across, a), wall[0].face, 12)))) dry.push(a);
        // One piece of the floor and not two.
        expect(dry.at(-1)! - dry[0]).toBeCloseTo((dry.length - 1) * 0.05);
        expect(dry.length * 0.05).toBeGreaterThan(3.3);
        return (dry[0] + dry.at(-1)!) / 2;
      });
      if (hard) expect(Math.abs(gaps[1] - gaps[0])).toBeGreaterThan(2.5);
    }
});

// Vạn Cốt
/** Everything he does in one fight, with whatever is watched on each tick. */
function watch(hard: boolean, count: number, each: (o: Opened, v: LordView) => void, seed = 4) {
  const opened = open('giant', count, hard, seed);
  play(opened, (v) => {
    each(opened, v);
    return false;
  });
  expect(opened.r.won).toBe(true);
}
it('lets nothing reach the giant but the hand or the head that has struck, right where it struck, and only while it lies there', () => {
  const lay = new Set<string>();
  for (const seed of [4, 5])
    watch(false, 2, ({ r }, v) => {
      const [lord] = r.enemies;
      if (v.motion === 'windup' || v.motion === 'move' || v.motion === 'roar' || v.motion === 'spawn') expect(lord.away).toBe(true);
      if (lord.away) return;
      lay.add(v.act);
      expect(distance(lord, court)).toBeLessThan(12);
      // He stands where he stood: nobody can get to him, only to what lies in the court.
      expect(distance(lord, rooted.home)).toBeGreaterThan(2.5);
    }, seed);
  expect([...lay].sort()).toEqual(['art', 'clap', 'dig', 'gnaw', 'palm', 'sweep']);
}, 60_000);
it('lays each hand down where its blow was shown, long enough to be struck', () => {
  let blow: Stroke | undefined,
    lies = 0;
  watch(false, 1, ({ r }, v) => {
    const [lord] = r.enemies;
    if (v.motion === 'windup' && v.act !== 'art') blow = v.strokes.at(-1) ?? blow;
    if (v.motion !== 'recover' || v.act === 'art' || !blow) return;
    if (v.act === 'sweep') expect(touches({ ...blow, half: blow.half! + 0.02 }, lord)).toBe(true);
    else expect(touches({ ...blow, width: (blow.width ?? 0) + 0.1 }, lord)).toBe(true);
    lies = Math.max(lies, v.until - v.since);
    expect(v.until - v.since).toBeGreaterThanOrEqual(2 * HZ);
  });
  expect(lies).toBeLessThan(3 * HZ);
}, 60_000);
it('closes his open hand once more on the hard way, and on that way only', () => {
  for (const hard of [false, true]) {
    const again: Stroke[] = [];
    watch(hard, 1, ({ r }, v) => {
      if (v.motion !== 'recover') return;
      for (const s of v.strokes) if (!again.some((a) => a.id === s.id)) again.push(s);
      if (v.strokes.length) expect(distance(v.strokes[0], r.enemies[0])).toBeLessThan(0.05);
    });
    expect(again.length > 4).toBe(hard);
    // It can be guarded, and is shown as long as any other.
    for (const s of again) expect([s.firm, s.lands - s.from, touches(s, offset(s, 1, 2))]).toEqual([undefined, 40, true]);
  }
}, 60_000);
it('closes a cage on whoever stays in it, wherever he stands but in the gap, and leaves a way into the court', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const r = open('giant', 1, false, seed).r as LordRoom & { shuts(p: Point): void },
      p = offset(court, seed, 10);
    r['shuts'](p);
    const [ring, core] = r.view().lord!.strokes,
      out = (turn: number, far: number) => offset(ring, ring.face + Math.PI + turn, far);
    for (let turn = -3; turn <= 3; turn += 0.2)
      for (const far of [0.05, 0.6, 1, 1.6, 2.8, 4]) {
        const met = nextBlow([ring, core], out(turn, far), 0, true);
        expect(!!met, [turn, far].join(' ')).toBe(far <= 1.1 || Math.abs(turn) > 0.62);
      }
    // The middle is shut when the ribs are there.
    expect(Math.abs(core.lands - arrives(ring, out(2, core.reach))!)).toBeLessThan(14);
    expect(distance(out(0, 4), court)).toBeLessThan(distance(p, court) + 0.1);
  }
});

// Cửu Vĩ Hồ
/** Somebody who only stands there until she does this, and what she shows then. */
function until(o: Opened, act: string, motion: LordView['motion'], place?: (p: Fighter, lord: Point) => void) {
  for (let i = 0; i < 120 * HZ; i++) {
    const v = o.r.view().lord!;
    if (v.act === act && v.motion === motion) return v;
    for (const p of o.people) {
      p.hp = p.max;
      p.immune = o.r.zone.t + 9;
      place?.(p, o.r.enemies[0]);
    }
    o.r.zone.step();
  }
  throw Error('She never does ' + act);
}
const foxes = (r: LordRoom) => [...r.zone.mobs.values()].filter((m) => m.kind === 'fox' && m.hp > 0);
/** Lets the mist clear and gives the fox that really is there, and those that only seem to be. */
function cleared(o: Opened) {
  const sat = until(o, 'maze', 'move').since;
  while (o.r.zone.t < sat + 45) o.r.zone.step();
  const [real, ...shades] = foxes(o.r);
  return { real, shades };
}
it('lets her tails fall in the order in which they light up, and the place under each is safe once it has fallen', () => {
  for (const seed of [1, 2, 3]) {
    const tails = until(open('fox', 1, false, seed), 'lash', 'windup').strokes;
    expect(tails.map((s) => [s.shape, s.firm])).toEqual(Array(5).fill(['lane', true]));
    for (const [i, s] of tails.entries()) {
      if (!i) continue;
      expect(s.lands - tails[i - 1].lands).toBe(13);
      // From one side to the other, without a jump.
      expect(s.face - tails[i - 1].face).toBeCloseTo(tails[1].face - tails[0].face);
      for (const far of [3, 5, 7]) expect(touches(s, offset(tails[i - 1], tails[i - 1].face, far)), [i, far].join(' ')).toBe(false);
    }
  }
});
it('sends each fire to where somebody stands as it is shown, so it finds whoever waits and nobody who walks', () => {
  const walk = (moves: boolean) => {
    const opened = open('fox'),
      { r, people } = opened,
      [p] = people,
      aimed = new Set<number>();
    until(opened, 'fires', 'windup', (q, lord) => Object.assign(q, offset(court, lord.x > court.x ? -Math.PI / 2 : Math.PI / 2, 4)));
    Object.assign(p, { hp: p.max, immune: 0, auto: false });
    let turn = Math.atan2(p.x - r.enemies[0].x, p.z - r.enemies[0].z);
    while (r.view().lord!.act === 'fires') {
      for (const s of r.view().lord!.strokes)
        if (!aimed.has(s.id)) {
          aimed.add(s.id);
          expect(touches(s, p)).toBe(true);
          expect(s.lands - s.from).toBe(60);
        }
      turn = Math.atan2(p.x - r.enemies[0].x, p.z - r.enemies[0].z) + Math.PI / 2;
      p.lastInput = r.zone.t;
      p.input = { x: moves ? Math.sin(turn) : 0, z: moves ? Math.cos(turn) : 0, keys: 0 };
      r.zone.step();
    }
    expect(aimed.size).toBe(4);
    return p.max - p.hp;
  };
  expect(walk(true)).toBe(0);
  expect(walk(false)).toBeGreaterThan(0);
});
it('comes out of the mist several times over, and nothing the page is told but the number tells her from her shadows', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { real, shades } = cleared(open('fox', 2, false, seed));
    expect(shades).toHaveLength(2);
    for (const m of shades) {
      const { kind, hp, max, name, style, anim, away } = m;
      expect({ kind, hp, max, name, style, anim, away }).toEqual({
        ...{ kind: real.kind, hp: real.hp, max: real.max, name: real.name, style: real.style, anim: real.anim, away: real.away },
      });
      expect(Number(m.id.slice(1))).toBeGreaterThan(Number(real.id.slice(1)));
    }
    // Nobody in front of anybody else, and nobody with his back to whoever looks on.
    const all = [real, ...shades];
    for (const [i, m] of all.entries()) {
      expect(distance(m, court)).toBeCloseTo(7.4);
      expect(m.z).toBeLessThan(court.z + 7);
      for (const other of all.slice(i + 1)) expect(distance(m, other)).toBeGreaterThan(5);
    }
  }
});
it('is any one of them, wherever she sits', () => {
  const places = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const { real } = cleared(open('fox', 1, false, seed));
    places.add(Math.round((Math.atan2(real.x - court.x, real.z - court.z) * 4) / Math.PI));
  }
  expect(places.size).toBeGreaterThan(3);
});
it('burns whoever cuts a shadow, from however far, and lies open for whoever finds her', () => {
  const opened = open('fox'),
    { r, people } = opened,
    [p] = people,
    { real, shades } = cleared(opened),
    full = real.hp,
    [near, far] = shades;
  const cut = () => {
    const strokes = new Set(r.view().lord!.strokes.map((s) => s.id));
    for (let i = 0; i < 2 * HZ; i++) {
      p.lastInput = r.zone.t;
      p.input = { x: 0, z: 0, keys: i % 20 ? 0 : key.slash };
      r.zone.step();
      const fresh = r.view().lord!.strokes.find((s) => !strokes.has(s.id));
      if (fresh) return fresh;
    }
  };
  Object.assign(p, offset(near, near.face, 1.3), { auto: false, immune: 0 });
  const fire = cut()!;
  expect([r.zone.mobs.has(near.id), real.hp, !!r.credit.get(p.id)?.solved]).toEqual([false, full, false]);
  // Right under him, and shown as long as whatever burns.
  expect([distance(fire, p) < 0.4, fire.firm, fire.lands - fire.from]).toEqual([true, true, 60]);
  // He reads that he has to get away, for as long as the fire is there. The others still have to find her.
  const reads = (id?: string) => {
    const { hint, said } = r.view(id);
    expect(hint).toBe(textOf(said!.hint));
    return said!.hint[0].code;
  };
  expect([reads(p.id), reads('somebody'), reads()]).toEqual(['lords.foxBurns', 'lords.foxHides', 'lords.foxHides']);
  while (r.zone.t < fire.lands) r.zone.step();
  expect(reads(p.id)).toBe('lords.foxHides');
  Object.assign(p, offset(court, 0, 5), { hp: p.max, immune: 0 });
  r['damage'](far, [{ from: p, power: 40 }] as never);
  const second = r.view().lord!.strokes.at(-1)!;
  expect([distance(second, p), distance(far, p) > 4]).toEqual([0, true]);
  // And now she herself.
  Object.assign(p, offset(real, real.face, 1.3), { immune: r.zone.t + 5 * HZ });
  for (let i = 0; i < 2 * HZ && r.view().lord!.act !== 'found'; i++) {
    p.lastInput = r.zone.t;
    p.input = { x: 0, z: 0, keys: i % 20 ? 0 : key.slash };
    r.zone.step();
  }
  const v = r.view().lord!;
  expect([v.act, v.motion, v.until - v.since, foxes(r)]).toEqual(['found', 'recover', 3 * HZ, [real]]);
  expect(real.hp).toBeLessThan(full);
  expect(r.credit.get(p.id)?.solved).toBe(true);
});
it('has all of them leap one after the other when nobody has found her, and takes back what a shadow was about to do', () => {
  const opened = open('fox'),
    { r, people } = opened;
  until(opened, 'maze', 'attack');
  const seen = new Map<number, Stroke>();
  let cut: Stroke | undefined;
  while (r.view().lord!.motion === 'attack') {
    people[0].hp = people[0].max;
    for (const s of r.view().lord!.strokes) seen.set(s.id, s);
    const crouches = foxes(r).slice(1).find((m) => m.anim === 'crouch');
    if (!cut && crouches) {
      cut = r.view().lord!.strokes.find((s) => distance(s, crouches) < 0.1);
      r['damage'](crouches, [{ from: people[0], power: 40 }] as never);
      expect(r.view().lord!.strokes.some((s) => s.id === cut!.id)).toBe(false);
    }
    r.zone.step();
  }
  const leaps = [...seen.values()].filter((s) => s.shape === 'lane');
  expect(cut).toBeTruthy();
  expect(leaps.map((s) => s.lands).sort((a, b) => a - b).map((t, i, all) => t - (all[i - 1] ?? t))).toEqual([0, 32, 32]);
  for (const s of leaps) expect([s.lands - s.from, s.firm]).toEqual([56, undefined]);
  // Nothing of it stays, and she is out of breath.
  expect([foxes(r).length, r.view().lord!.motion, r.enemies[0].away]).toEqual([1, 'recover', false]);
});
it('gives whoever guards the leap of a shadow nothing but his guard, and wounds her only through her own', () => {
  const met = { shade: 0, own: 0, down: 0 };
  for (const seed of [1, 2, 3, 4, 5, 6])
    for (const guards of [true, false]) {
      const opened = open('fox', 1, false, seed),
        { r, people } = opened,
        [p] = people,
        [lord] = r.enemies;
      until(opened, 'maze', 'attack');
      Object.assign(p, { auto: false, immune: 0 });
      while (r.view().lord!.motion === 'attack') {
        const { strokes } = r.view().lord!,
          blow = nextBlow(strokes, p, r.zone.t),
          full = lord.hp;
        p.lastInput = r.zone.t;
        p.input = { x: 0, z: 0, keys: guards && blow && blow.warn - r.zone.t === 4 ? key.slash : 0 };
        if (!guards) p.hp = p.max;
        r.zone.step();
        const now = strokes.find((s) => s.lands === r.zone.t);
        if (!now) continue;
        const from = foxes(r).find((m) => distance(m, now) < 0.1)!,
          hers = from === lord;
        // Whether he has turned it or it has thrown him down, he looks at the one that came.
        if (guards) expect(p.anim).toBe('parry_1');
        if (p.anim === 'parry_1' || p.anim === 'fall') expect(Math.cos(p.face - toward(p, now))).toBeCloseTo(1);
        if (p.anim === 'fall') met.down++;
        expect(lord.hp < full).toBe(guards && hers);
        expect([known(r), r.view().lord!.act]).toEqual([false, 'maze']);
        if (guards) met[hers ? 'own' : 'shade']++;
      }
      // Nobody has found her, so she is only out of breath, and no longer than that.
      const v = r.view().lord!;
      expect([v.act, v.motion, v.until - v.since]).toEqual(['maze', 'recover', 90]);
    }
  expect(met).toEqual({ shade: 12, own: 6, down: 6 });
});
it('lets nobody cut one of them in the maze who has not asked for it, whatever strikes for him', () => {
  for (const calling of callings)
    for (const seed of [1, 2, 3, 4]) {
      const opened = open('fox', 1, false, seed, calling),
        { r, people } = opened,
        [p] = people;
      cleared(opened);
      expect([p.auto, foxes(r).length]).toEqual([true, 3]);
      // Close to one of them, where it always strikes.
      Object.assign(p, offset(foxes(r)[seed % 3], foxes(r)[seed % 3].face, 1.5), { immune: 0 });
      while (r.view().lord!.motion === 'move') {
        p.lastInput = p.lastActive = r.zone.t;
        r.zone.step();
        expect([foxes(r).length, known(r), p.anim.startsWith('slash')]).toEqual([3, false, false]);
      }
      // Once she lies there and pants it goes on by itself.
      while (r.view().lord!.motion === 'attack') {
        Object.assign(p, { hp: p.max, immune: r.zone.t + 9 });
        r.zone.step();
      }
      const [lord] = r.enemies,
        full = lord.hp;
      Object.assign(p, offset(lord, lord.face, 1.5), { until: 0, hitAt: 0, free: 0 });
      for (let i = 0; i < 80; i++) {
        p.lastInput = p.lastActive = r.zone.t;
        r.zone.step();
      }
      expect(lord.hp).toBeLessThan(full);
    }
});
it('finds her with a circle drawn in the maze, and with none that has lain there from before', () => {
  const opened = open('fox', 1, false, 4, 'seal'),
    { r, people } = opened,
    [p] = people;
  p.auto = false;
  until(opened, 'maze', 'windup');
  const draw = () => {
    p.lastInput = r.zone.t;
    p.input = { x: 0, z: 0, keys: key.cast };
    p.cast = p.until = 0;
    r.zone.step();
    return r.zone.drawn(p.id)[0];
  };
  const old = draw(),
    { real, shades } = cleared(opened);
  expect(r.zone.drawn(p.id)).toContain(old);
  // Even where it burns right under them.
  for (const m of [real, ...shades]) Object.assign(m, { x: old.x, z: old.z });
  const beats = old.beat,
    full = real.hp;
  while (old.beat < beats + 2) r.zone.step();
  expect([foxes(r).length, known(r), real.hp]).toEqual([3, false, full]);
  Object.assign(p, offset(real, real.face, 4));
  for (const m of shades) Object.assign(m, offset(real, Math.PI + real.face, 9));
  const fresh = draw();
  expect(distance(fresh, real)).toBeLessThan(fresh.radius);
  while (!fresh.beat) r.zone.step();
  r.zone.step();
  expect([r.view().lord!.act, real.hp < full]).toEqual(['found', true]);
});
it('finds her with a skill that a master of seals uses on an old circle once the mist has cleared, and with none that she has begun before', () => {
  for (const [keys, startup] of [[slotKeys.r, 32], [slotKeys.f, 14]] as const)
    for (const late of [false, true]) {
      const opened = open('fox', 1, false, 4, 'seal'),
        { r, people } = opened,
        [p] = people,
        press = (keys: number) => {
          p.lastInput = r.zone.t;
          p.input = { x: 0, z: 0, keys };
          p.cast = p.until = 0;
          p.immune = 1e9;
          r.zone.step();
        };
      p.auto = false;
      const clears = until(opened, 'maze', 'windup').until + 40;
      press(slotKeys.e);
      const [ring] = r.zone.drawn(p.id);
      while (!ring.beat) r.zone.step();
      // It does not beat by itself any more.
      ring.next = Infinity;
      p.craft!.charge = 100;
      if (!late) {
        // It has its effect just after that.
        while (r.zone.t < clears - startup + 4) r.zone.step();
        press(keys);
        expect([p.anim, foxes(r).every((m) => m.away)]).toEqual([keys === slotKeys.r ? 'grand' : 'unseal', true]);
      }
      const [real] = r.enemies,
        full = real.hp,
        under = () => foxes(r).forEach((m) => Object.assign(m, m === real ? { x: ring.x, z: ring.z } : offset(ring, 1, 9)));
      if (late) {
        cleared(opened);
        under();
        press(keys);
      }
      for (let i = 0; i < startup + 2; i++) {
        under();
        r.zone.step();
      }
      expect(r.zone.t).toBeGreaterThan(clears);
      expect(r.zone.rings.map(({ grown }) => !!grown)).toEqual(keys === slotKeys.r ? [true] : []);
      expect([known(r), real.hp < full], [keys, late].join(' ')).toEqual([late, late]);
    }
});
describe('with all skills of a swordsman', () => {
  /** He stands in the mist, and she is about to vanish. */
  const veiled = () => {
    const opened = open('fox', 1, false, 4, 'sword'),
      [p] = opened.people;
    p.auto = false;
    until(opened, 'maze', 'windup');
    Object.assign(p, { until: 0, free: 0, hitAt: 0, immune: 1e9 });
    return { opened, r: opened.r, p, craft: p.craft! };
  };
  const press = (r: LordRoom, p: Fighter, keys: number) => {
    p.lastInput = p.lastActive = r.zone.t;
    p.input = { x: 0, z: 0, keys };
    r.zone.step();
    p.input = { x: 0, z: 0, keys: 0 };
  };
  it('does not follow her into the mist with his swords, nor strike anybody there who came out of it later', () => {
    const { opened, r, p, craft } = veiled();
    craft.intent = 100;
    press(r, p, slotKeys.r);
    expect(craft.rain?.foe).toBe(r.enemies[0].id);
    while (!r.enemies[0].away) r.zone.step();
    const { rain } = craft,
      at = { ...rain!.at };
    const { real, shades } = cleared(opened);
    expect(craft.rain?.at).toEqual(at);
    for (const m of [real, ...shades]) Object.assign(m, at);
    const full = real.hp;
    while (craft.rain) r.zone.step();
    expect([foxes(r).length, known(r), real.hp]).toEqual([3, false, full]);
  });
  it('strikes with a wheel that he opens there, and with none that has turned since before', () => {
    const { r, p, craft } = veiled(),
      turns = (ticks: number) => {
        for (let i = 0; i < ticks; i++) {
          craft.heat = 100;
          p.lastInput = p.lastActive = r.zone.t;
          r.zone.step();
        }
      };
    craft.heat = 100;
    press(r, p, slotKeys.r);
    expect(craft.wheel).toBeDefined();
    while (r.view().lord!.motion === 'windup') turns(1);
    turns(41);
    const [real, ...shades] = foxes(r),
      full = real.hp;
    Object.assign(p, offset(real, real.face, 1.5));
    for (const m of shades) Object.assign(m, offset(real, real.face + Math.PI, 9));
    turns(60);
    expect([real.away, foxes(r).length, known(r), real.hp]).toEqual([false, 3, false, full]);
    // He lets go of it here, and that is a blow like any other.
    press(r, p, slotKeys.r);
    r.zone.step();
    expect([known(r), real.hp < full]).toEqual([true, true]);
  });
  it('is not told by a broken stance which of them she is', () => {
    const { opened, r, p } = veiled(),
      eyes = new Interest(),
      told = () => eyes.frame(r.zone, p, 0).craft?.open?.map(([id]) => id) ?? [],
      [lord] = r.enemies;
    while (r.zone.t < r.view().lord!.until - 14) r.zone.step();
    r.zone.stances.wear(lord, 1e6, true, r.zone.t);
    expect(told()).toEqual([lord.id]);
    while (!lord.away) r.zone.step();
    expect(told()).toEqual([]);
    const { real } = cleared(opened);
    expect(r.zone.stances.open(real, r.zone.t)).toBeGreaterThan(0);
    expect(told()).toEqual([]);
    Object.assign(p, offset(real, real.face, 2), { until: 0, free: 0 });
    press(r, p, slotKeys.f);
    expect([p.anim === 'issen', known(r)]).toEqual([false, false]);
  });
  it('throws her shadows down as little as her, and wears both down like a lord', () => {
    const { r } = veiled();
    const { real, shades } = cleared({ r, people: [...r.zone.people.values()] });
    for (const m of [real, ...shades]) {
      r.zone.topple(m);
      expect([m.anim, r.zone.stances.wear(m, 90, r.chief(m), r.zone.t)]).toEqual(['sit', false]);
    }
  });
  it('counts for the robe of bones what is left of a blow, not what it would have been', () => {
    const { r, p, craft } = veiled(),
      hurt = (n: number) => (r.zone as unknown as { hurt(p: Fighter, n: number, cause: Mob): void }).hurt(p, n, r.enemies[0]);
    craft.intent = 100;
    press(r, p, slotKeys.r);
    for (let i = 0; i < 60; i++) r.zone.step();
    Object.assign(p, { hp: 10, immune: 0 });
    p.worn.robe = 'bone';
    hurt(12);
    expect([p.hp > 1, p.kept]).toEqual([true, false]);
    p.immune = 0;
    hurt(500);
    expect([p.hp, p.kept, !p.dead]).toEqual([1, true, true]);
  });
});
it('is found by a cut on any tick on which it is seen, the last one before the second mist as well', () => {
  for (let n = 126; n <= 142; n++) {
    const opened = open('fox', 1, true),
      { r, people } = opened,
      since = until(opened, 'maze', 'move').since;
    while (r.zone.t < since + n) r.zone.step();
    const [real] = foxes(r);
    // The mist has come down again.
    if (real.away) {
      expect(n).toBeGreaterThan(139);
      continue;
    }
    const at = { x: real.x, z: real.z },
      hits = [{ from: people[0], power: 40 }] as never;
    r['damage'](real, hits);
    r.zone.step();
    const v = r.view().lord!;
    expect([v.act, v.motion, v.until - v.since, distance(at, real), real.away], String(n)).toEqual(['found', 'recover', 3 * HZ, 0, false]);
  }
});
it('is worth looking at the water for: whoever guesses wins later, and has had fire under his feet', () => {
  let looking = 0,
    guessing = 0,
    fires = 0;
  for (const seed of [1, 2, 3]) {
    const sees = open('fox', 1, false, seed),
      guesses = open('fox', 1, false, seed);
    play(sees);
    const { seen } = play(guesses, undefined, true);
    expect([sees.r.won, guesses.r.won]).toEqual([true, true]);
    looking += sees.r.zone.t;
    guessing += guesses.r.zone.t;
    // Of all that she does only the leap out of the air and this are round.
    fires += [...seen.values()].filter((s) => s.shape === 'fan' && s.firm).length;
  }
  expect(fires).toBeGreaterThan(6);
  expect(guessing).toBeGreaterThan(looking * 1.1);
}, 60_000);
it('changes places in the mist once more on the hard way, and on that way only', () => {
  for (const hard of [false, true]) {
    const opened = open('fox', 1, hard),
      { r } = opened;
    until(opened, 'maze', 'move');
    let sat = 0,
      since = -1;
    while (r.view().lord!.motion === 'move') {
      const v = r.view().lord!;
      if (v.since !== since) {
        since = v.since;
        sat++;
        expect(foxes(r).every((m) => m.away)).toBe(true);
      }
      opened.people[0].hp = opened.people[0].max;
      r.zone.step();
    }
    expect([sat, foxes(r).length]).toEqual([hard ? 2 : 1, 3]);
  }
});
it('throws down or shakes with the heavy blows of all three lords, and only with those', () => {
  const shaken = (heavy?: 'fall' | 'stagger') => {
    const r = new Bench([lane, 16, { heavy }], spec('dragon'), 0),
      p = r.zone.join('a', hero(), { x: 0, z: 25 });
    p.auto = false;
    for (let i = 0; i < 48; i++) {
      p.lastInput = r.zone.t;
      r.zone.step();
    }
    return p.anim;
  };
  expect([shaken('fall'), shaken('stagger')]).toEqual(['fall', 'stagger']);
  expect(['fall', 'stagger']).not.toContain(shaken());
});
it('leaves whoever wears the jade of the dragon where he stands in water, and does not let him slip on ice', () => {
  const ground = (kind: 'water' | 'ice'): Ground => ({
    ...{ kind, x: 0, z: 20, face: 0, reach: kind === 'water' ? 14 : 12, width: 6, lands: 0, ends: 9999 },
  });
  const moved = (kind: 'water' | 'ice', jade?: 'tide') => {
    const r = new Encounter({ ...spec('dragon'), kind: 'palace', step: 2 }, 0),
      h = hero();
    h.journey!.relics!.won = [lordNumber.dragon];
    if (jade) h.presets[0].jade = jade;
    const p = r.zone.join('a', h, { x: 0, z: 23 });
    p.auto = false;
    r.enemies[0].next = Infinity;
    r['ground'] = [ground(kind)];
    // A few steps to the side, and then nothing more.
    for (let i = 0; i < 40; i++) {
      p.lastInput = r.zone.t;
      p.input = { x: i < 20 ? 1 : 0, z: 0, keys: 0 };
      r.zone.step();
    }
    return p;
  };
  const dry = moved('ice', 'tide');
  expect(moved('water').z).toBeGreaterThan(23.5);
  expect(moved('water', 'tide').z).toBe(23);
  expect(moved('ice').x).toBeGreaterThan(dry.x + 0.1);
  expect(dry.x).toBeCloseTo(moved('water', 'tide').x);
});

// The door, the prize and what is left of it when somebody goes.
function room(ids = ['a', 'b'], without: readonly string[] = []) {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: ids.length + 1, saved: null }, (e) => events.push(e));
  const seats = ids.map((id) => ({ ...{ id, hero: hero(without), receipt: '', place: initial() }, epoch: id, connected: true }));
  region.handle({ op: 'join', seats });
  const doAt = (id: string, arg: string, party?: string[]) =>
    region.handle({ op: 'action', id, party, request: { op: 'action', epoch: id, seq: 1, version: 0, id: 'request', arg } });
  return { region, events, doAt };
}
type World = ReturnType<typeof room>;
const passages = (events: RegionEvent[]) =>
  events.flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => (s.passage ? [s.passage] : [])) : []));
const won = (w: World) => passages(w.events).filter((p) => p.won);
const notices = (w: World, id: string) => w.events.flatMap((e) => (e.op === 'notice' && e.id === id ? [e.message] : []));
const inRun = (w: World, id: string) => w.region.rooms.view(id, {} as Frame).run;
function enter(kind: LordKind, ids = ['a', 'b']) {
  const w = room(ids);
  w.doAt(ids[0], `run:${kind}:0:${ids.length > 1 ? 'party' : 'solo'}:lead:vi`, ids);
  if (ids.length > 1) for (const id of ids) w.doAt(id, 'run:ready');
  w.region.step();
  w.region.handle({ op: 'settled' });
  return w;
}
const at = (w: World, id = 'a') => w.region.rooms.zone(id).challenge as LordRoom | undefined;
/** Everybody who is in his room plays carefully. */
function go(w: World, ticks: number, seq = 1) {
  for (let i = 0; i < ticks; i++) {
    for (const id of ['a', 'b']) {
      const r = at(w, id),
        p = r?.zone.people.get(id);
      if (r && p && !p.dead) w.region.handle({ op: 'input', id, seq: seq + i, data: careful(r, p) });
    }
    w.region.step();
    w.region.handle({ op: 'settled' });
  }
}
const finish = (w: World, from = 1) => {
  for (let n = 0; !won(w).length && n < 360 * HZ; n++) go(w, 1, from + n);
};
it('leaves one HP to whoever wears the robe of bones, once, and again after full health', () => {
  const r = new Bench([lane, 16], spec('dragon'), 0),
    p = r.zone.join('a', hero(), { x: 0, z: 25 }),
    foe = r.enemies[0];
  const hit = (harm: number) => {
    r.zone.t += 2 * HZ;
    r.zone.strike(foe, { damage: harm, firm: true, reaches: () => true });
    return [p.hp, !!p.dead];
  };
  p.worn = { robe: 'bone' };
  p.hp = 20;
  expect(hit(5)).toEqual([15, false]);
  expect(hit(500)).toEqual([1, false]);
  p.hp = p.max - 1;
  r.zone.step();
  expect(p.kept).toBe(true);
  p.hp = p.max;
  r.zone.step();
  expect(hit(500)).toEqual([1, false]);
  expect(hit(500)).toEqual([0, true]);
});
it('carries the robe of bones over to where he goes next, so that no ferry and no stone gives him a second life', () => {
  const w = room(['a']),
    p = w.region.zone.people.get('a')!;
  p.hero.quests.push('shrine');
  const saved = () => {
    for (let i = 0; i < 11 * HZ && !w.events.some((e) => e.op === 'persist'); i++) w.region.step();
    const last = w.events.filter((e) => e.op === 'persist').at(-1)!;
    w.events.length = 0;
    w.region.handle({ op: 'settled' });
    if (last.op !== 'persist') throw Error('nothing saved');
    return last.positions.find(([id]) => id === 'a')![1];
  };
  Object.assign(p, offset(origin, 0, 30), { hp: 1, kept: true });
  const place = JSON.parse(JSON.stringify(saved()));
  expect(place).toMatchObject({ hp: 1, kept: true });
  const next = new Region({ area: 'lake', limit: 4, saved: null }, () => {}),
    seat = (at: object) => ({ id: 'a', hero: p.hero, receipt: '', place: { ...place, x: 0, z: 20, area: 'lake', ...at }, epoch: 'a', connected: true });
  next.handle({ op: 'join', seats: [seat({})] });
  next.step();
  const there = next.zone.people.get('a')!;
  expect([there.hp, there.kept]).toEqual([1, true]);
  // Back in full health it is as good as new, here as there.
  there.hp = there.max;
  next.step();
  expect(there.kept).toBe(false);
  p.hp = p.max;
  w.region.step();
  expect(saved()).not.toHaveProperty('kept');
  Object.assign(p, { kept: true, hp: 0, dead: w.region.zone.t });
  expect(w.region.zone.respawn(p, true)).toBe(true);
  expect([p.hp < p.max, p.kept]).toEqual([true, true]);
});
it('is hidden behind its flag: no door, no word of its treasure, and nobody gets in', () => {
  const shut = hero(['lords']);
  expect(doorsOf(shut)).toEqual(['kiln', 'palace']);
  expect(lordsOf(shut)).toEqual([0, 1, 2, 3, 4]);
  expect(doorsOf(hero())).toEqual(['kiln', 'palace', ...lordKinds]);
  expect(lordsOf(hero())).toEqual([0, 1, 2, 3, 4, ...lordKinds.map((kind) => lordNumber[kind])]);
  for (const kind of lordKinds) {
    const w = room(['a'], ['lords']);
    w.doAt('a', `run:${kind}:0:solo:lead:vi`);
    w.region.step();
    expect([inRun(w, 'a'), passages(w.events).length]).toEqual([undefined, 0]);
    // Whoever has not come that far reads what is missing.
    const early = room(['a']);
    early.region.zone.people.get('a')!.hero.quests = ['warden', 'lake', 'kiln'];
    early.doAt('a', `run:${kind}:0:solo:lead:vi`);
    early.region.step();
    expect(inRun(early, 'a')).toBeUndefined();
  }
});
it('gives its treasure and its soul for the first win, and nothing but tu vi and ash after it', () => {
  for (const kind of lordKinds) {
    const h = hero(),
      piece = treasureOf(lordNumber[kind]),
      number = lordNumber[kind];
    const win = (): Passage => {
      const proof = { a: { ticks: 1, hits: 0, solved: true, defended: true } };
      return { ticket: spec(kind), won: true, earned: ['a'], guests: [], proof };
    };
    const before = h.xp,
      might = strength(h).total,
      told = textOf(passage(h, 'a', win()));
    expect(told).toContain('Nhận ' + vietnameseRelics[piece] + ' và Hồn ' + fights[kind]);
    const book = h.journey!.relics!;
    expect(book.won).toEqual([number]);
    applyRelic(h, 'soul:' + number);
    expect(book.taken).toEqual([number]);
    expect(h.xp - before).toBe(26);
    // The soul is one per cent of health and nothing else is.
    expect(strength(h).total - might).toBeGreaterThan(0);
    expect(strength(h).total - might).toBeLessThan(20);
    const again = strength(h).total;
    expect(textOf(passage(h, 'a', win()))).not.toContain('Nhận');
    expect([book.won, book.taken, strength(h).total]).toEqual([[number], [number], again]);
    // There is no stage after it, so there is nothing to keep.
    expect(h.journey!.runs!.tickets[kind]).toBeUndefined();
  }
});
it('speaks of a checkpoint only at a door that keeps one, and shows the page which lord it is open at', async () => {
  const near = vi.fn(),
    h = hero(),
    kept = 'để lưu 72 giờ',
    stays = 'Điểm lưu gần nhất vẫn còn';
  let run: object | undefined;
  const props = () => ({ hero: h, self: { ...origin, id: 'a' }, frame: { area: 'shore', run }, busy: false, send() {}, track() {}, near });
  const seen = await stage(() => createElement(WorldRuns, props() as never));
  expect(seen.text()).toContain(kept);
  for (const kind of lordKinds) {
    await seen.press(expeditions[kind].name);
    expect(near).toHaveBeenLastCalledWith(kind);
    expect(seen.text()).toContain(vietnamese[`${kind}Omen`]);
    expect(seen.text()).not.toContain(kept);
    // He has no stance to solve and no core.
    expect(seen.text()).toContain('Đánh trúng lúc nó hở hoặc đỡ đòn đều đặn suốt trận để nhận 26 tu vi · 5 tro.');
    expect(seen.text()).not.toContain('Giải thế');
  }
  run = inRun(enter('fox'), 'a');
  await seen.again();
  await seen.press('Rời ải');
  expect(seen.text()).toContain('Bỏ trận với Cửu Vĩ Hồ và công của ải này. Đồng đội đánh tiếp được.');
  expect(seen.text()).not.toContain(stays);
  run = new Encounter({ ...spec('fox'), kind: 'palace' } as never, 0).view();
  await seen.again();
  await seen.press('Rời ải');
  expect(seen.text()).toContain(stays);
  await seen.leave();
  vi.unstubAllGlobals();
});
it('opens the page at the door that comes next, and at the first one when all have been gone through', async () => {
  for (const [done, at] of [
    [[], 'kiln'],
    [['kiln'], 'palace'],
    [['kiln', 'palace'], 'dragon'],
    [['kiln', 'palace', 'dragon'], 'giant'],
    [['kiln', 'palace', ...lordKinds], 'kiln'],
  ] as const) {
    const near = vi.fn(),
      h = hero();
    h.quests = ['warden', 'lake', ...done];
    const props = { hero: h, self: { ...origin, id: 'a' }, frame: { area: 'shore' }, busy: false, send() {}, track() {}, near };
    const seen = await stage(() => createElement(WorldRuns, props as never));
    expect(near).toHaveBeenLastCalledWith(at);
    await seen.leave();
  }
  vi.unstubAllGlobals();
});
it('lets a party go in together, and goes on for whoever stays when the other leaves', () => {
  for (const kind of lordKinds) {
    const w = enter(kind);
    expect(inRun(w, 'a')).toMatchObject({ kind, step: 0, boss: fights[kind], alive: 2 });
    go(w, 15 * HZ);
    w.doAt('b', 'run:leave');
    expect(inRun(w, 'b')).toBeUndefined();
    finish(w, 1 + 15 * HZ);
    expect(won(w).map((e) => e.earned), notices(w, 'a').at(-1)).toEqual([['a']]);
    expect(inRun(w, 'a')).toBeUndefined();
  }
}, 60_000);
it('puts everybody back at the dock when all have fallen, with what they had', () => {
  for (const kind of lordKinds) {
    const w = enter(kind);
    for (let i = 0; i < 300 * HZ && inRun(w, 'a'); i++) w.region.step();
    expect(won(w)).toHaveLength(0);
    for (const id of ['a', 'b']) {
      expect(notices(w, id).at(-1)).toContain('Cả đội đã gục');
      const p = w.region.zone.people.get(id)!;
      expect([p.dead, p.hp, p.hero.xp]).toEqual([0, p.max, 0]);
      expect(distance(p, origin)).toBeLessThan(6);
    }
    // And the door is open again.
    w.doAt('a', `run:${kind}:0:solo:lead:vi`);
    w.region.step();
    expect(inRun(w, 'a')).toMatchObject({ kind });
  }
});
it('waits half a minute for the last one whose line is cut, and closes when he does not come back', () => {
  for (const [away, stays] of [[25, true], [35, false]] as const) {
    const w = enter('dragon', ['a']);
    go(w, 10 * HZ);
    w.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
    for (let i = 0; i < away * HZ; i++) {
      // Nobody is there to dodge. Only the wait is measured.
      const p = at(w)?.zone.people.get('a');
      if (p) p.hp = p.max;
      w.region.step();
    }
    w.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: true });
    w.region.step();
    expect(!!inRun(w, 'a'), away + ' s').toBe(stays);
    expect([w.region.rooms['rooms'].size, won(w).length]).toEqual([stays ? 1 : 0, 0]);
  }
});
it('leaves nobody inside when the worker stops in the middle of a fight', () => {
  for (const kind of lordKinds) {
    const w = enter(kind, ['a']);
    go(w, 12 * HZ);
    w.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
    const last = w.events.filter((e) => e.op === 'persist').at(-1)!;
    if (last.op !== 'persist') throw Error('nothing saved');
    const h = structuredClone(at(w)!.zone.people.get('a')!.hero);
    for (const e of passages(w.events)) passage(h, 'a', e);
    const [, place] = last.positions.find(([id]) => id === 'a')!;
    const region = new Region({ area: 'shore', limit: 4, saved: { t: last.tick, state: last.state } }, () => {});
    region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place, epoch: 'a', connected: true }] });
    region.step();
    expect(region.rooms.view('a', {} as Frame).run).toBeUndefined();
    expect(region.zone.people.get('a')).toMatchObject({ dead: 0 });
    expect([...region.zone.mobs.values()].some((m) => isLord(m.kind))).toBe(false);
    expect([h.xp, h.journey!.relics!.won]).toEqual([0, []]);
    region.handle({ op: 'settled' });
    const arg = `run:${kind}:0:solo:lead:vi`;
    region.handle({ op: 'action', id: 'a', request: { op: 'action', epoch: 'a', seq: 1, version: 0, id: 'again', arg } });
    expect(region.rooms.view('a', {} as Frame).run).toMatchObject({ kind, boss: fights[kind] });
  }
});

it('says on the page what the rules say of each', () => {
  const words = vietnamese as Record<string, unknown>;
  for (const kind of lordKinds) {
    expect(['', 'Place'].map((what) => words[kind + what])).toEqual([fights[kind], expeditions[kind].name]);
    const { lead, blade, cover } = duties[kind];
    expect([lead, blade, cover, perils[kind], omens[kind]]).toEqual(['_lead', '_blade', '_cover', 'Peril', 'Omen'].map((what) => `lords.${kind}${what}`));
  }
});
it('tells everybody in his own language what to do, and calls the shadows what it calls the lord', () => {
  const read = reader(speakers.en, hero()),
    lines = english as Record<string, unknown>;
  for (const kind of lordKinds) {
    const opened = open(kind, 2, true),
      { r } = opened,
      told = new Set<string>(),
      looked = new Set<string>();
    let most = 0;
    play(opened, () => {
      const { hint, said } = r.view('0'),
        { hint: asked, foes } = said!,
        now = JSON.stringify([hint, said, [...r.zone.mobs.keys()]]);
      // Most ticks say what the one before has said.
      if (looked.has(now)) return false;
      looked.add(now);
      expect(readSaid(asked)).toBe(asked);
      expect(hint).toBe(textOf(asked));
      expect(read(asked)).toBe(lines[asked[0].code.split('.')[1]]);
      expect(Object.keys(foes)).toEqual([...r.zone.mobs.keys()]);
      for (const m of r.zone.mobs.values()) expect([textOf(foes[m.id]), read(foes[m.id])]).toEqual([m.name, english[kind]]);
      told.add(hint);
      most = Math.max(most, r.zone.mobs.size);
      return false;
    });
    expect(told.size, kind).toBeGreaterThan(8);
    expect(most, kind).toBe(kind === 'fox' ? 5 : 1);
  }
});
it('names the door and the lord behind it in both languages, before and after', () => {
  const read = reader(speakers.en, hero());
  for (const kind of lordKinds) {
    const h = hero(),
      ticket = spec(kind),
      e: Passage = { ticket, won: false, earned: [] },
      { name, entry } = expeditions[kind],
      need = expeditions[kind].need as Dungeon;
    const [before, after] = [passage(h, 'a', e), passage(h, 'a', { ...e, won: true, earned: ['a'] })];
    expect(textOf(before)).toBe(name + ' · ' + fights[kind]);
    expect(read(before)).toBe(english[`${kind}Place`] + ' · ' + english[kind]);
    expect(textOf(after)).toMatch(new RegExp(`^${fights[kind]} · .*Hoàn tất ${name} · Nhận .* và Hồn ${fights[kind]}`));
    expect(read(after)).toContain(english[`${kind}Place`] + ' completed · You receive ');
    // What opens it is said as the door before it is called.
    h.quests = h.quests.filter((q) => q !== need);
    expect(textOf(allowed(h, kind)!)).toBe('Vượt ' + expeditions[need].name);
    expect(read(allowed(h, kind)!)).toBe(english[`${kind}Entry`]);
    expect(entry).toBe(allowed(h, kind)!.code);
  }
});
describe('with all skills of a fist fighter', () => {
  const press = (r: LordRoom, p: Fighter, keys: number) => {
    p.lastInput = p.lastActive = r.zone.t;
    p.input = { x: 0, z: 0, keys };
    r.zone.step();
    p.input = { x: 0, z: 0, keys: 0 };
  };
  /** He is behind his ward and looks that way when this blow comes at him. */
  const warded = (asks: Parameters<LordRoom['throw']>, by: Point = offset(court, 0, 9), face = 0) => {
    const r = new Bench(asks, spec('dragon'), 0),
      p = r.zone.join('a', hero([], 'fist'), { x: 0, z: 25 }),
      full = p.hp;
    p.auto = false;
    r.zone.step();
    Object.assign(r.enemies[0], by);
    while (r.zone.t < r.made!.lands - 20) r.zone.step();
    press(r, p, slotKeys.e);
    p.face = face;
    while (r.zone.t <= r.made!.ends) r.zone.step();
    return { lost: full - p.hp, notches: p.craft!.ward?.notches, solved: !!r.credit.get('a')?.solved, held: r['defended'].has('a') };
  };
  it('stops behind his ward what a guard turns, and is paid for it as for a guard, but neither water, bone nor fire', () => {
    expect(warded([lane, 16])).toEqual({ lost: 0, notches: 1, solved: true, held: true });
    expect(warded([lane, 16, { firm: true }])).toMatchObject({ lost: 16, solved: false, held: false });
  });
  it('stops whoever comes down right on top of him, whichever way he looks, and nobody at his back', () => {
    for (const face of [0, 2, Math.PI, -2]) expect(warded([lane, 16], { x: 0, z: 25 }, face).lost, String(face)).toBe(0);
    expect(warded([lane, 16], { x: 0, z: 17 }).lost).toBe(16);
  });
  /** He stands before her in the mist that has just cleared, and she sits among her shadows. */
  const mist = (seed = 4) => {
    const opened = open('fox', 1, false, seed, 'fist'),
      { r } = opened,
      [p] = opened.people;
    p.auto = false;
    p.immune = 1e9;
    const clear = () => {
      const { real, shades } = cleared(opened);
      Object.assign(p, offset(real, real.face, 1.5), { until: 0, free: 0, face: real.face + Math.PI });
      for (const m of shades) Object.assign(m, offset(real, real.face + Math.PI, 9));
      return { real, full: real.hp };
    };
    return { r, p, craft: p.craft!, clear };
  };
  it('finds her with a blow into the ground that he begins there, and not with one that was still to answer', () => {
    const there = mist(),
      { real, full } = there.clear();
    there.craft.blows = 100;
    press(there.r, there.p, slotKeys.r);
    for (let i = 0; i < 40 && !known(there.r); i++) there.r.zone.step();
    expect([known(there.r), real.hp < full]).toEqual([true, true]);
    const { r, p, craft, clear } = mist(),
      she = clear();
    // It has struck before the mist cleared, and answers now.
    craft.quakes.push({ began: r.zone.t - 30, at: { x: p.x, z: p.z } });
    while (craft.quakes.length) r.zone.step();
    expect([foxes(r).length, known(r), she.real.hp]).toEqual([3, false, she.full]);
  });
  it('finds her with a ward that he lets go of, and not with one that goes off by itself', () => {
    for (const [notches, finds] of [[2, true], [3, false]] as const) {
      const { r, p, craft, clear } = mist(),
        { real, full } = clear();
      craft.ward = { began: r.zone.t - 20, notches, over: notches === 3 };
      press(r, p, notches === 3 ? 0 : slotKeys.e);
      expect(p.anim).toBe('ward_out');
      for (let i = 0; i < 30; i++) r.zone.step();
      expect([craft.out, known(r), real.hp < full], String(notches)).toEqual([undefined, finds, finds]);
    }
  });
  it('finds her with the three blows of Liên Hoàn', () => {
    const { r, p, craft, clear } = mist(),
      { real, full } = clear();
    craft.link = { by: 'rush', until: r.zone.t + 60, family: 'crush' };
    press(r, p, slotKeys.f);
    for (let i = 0; i < 30 && !known(r); i++) r.zone.step();
    expect([known(r), real.hp < full]).toEqual([true, true]);
  });
});
