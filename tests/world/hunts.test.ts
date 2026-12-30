import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { flow } from '../../server/world/goods';
import { HuntRoom } from '../../server/world/huntRoom';
import { Interest } from '../../server/world/interest';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { freshHero, type Hero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import {
  alike,
  barrier,
  crowded,
  fresh,
  grades,
  hunted,
  lordStage,
  manners,
  marks,
  numbers,
  packsOf,
  planOf,
  rare,
  refusal,
  routes,
  spoils,
  spot,
  stages,
  stops,
  turns,
  whole,
  type Grade,
  type HuntPart,
  type HuntView,
  type Mix,
} from '../../src/world/hunts';
import { features, unlock } from '../../src/world/journey';
import { doors, realms } from '../../src/world/progression';
import { HZ, key, neutral, type Frame, type Input } from '../../src/world/protocol';
import { covers } from '../../src/world/runs';
import { constrain, distance, offset, origin, toward, type Point } from '../../src/world/shore';
import { stance } from '../../src/world/stances';
import { stock } from '../../src/world/workshop';
import { isolated } from './isolated';
import { detailOf, textOf } from '../../src/world/say';
import { spoken } from './spoken';

// The server draws this number, and the same hands need the same ticks for it.
vi.mock('node:crypto', async (load) => ({ ...(await load<typeof import('node:crypto')>()), randomInt: () => 4 }));
const all: Grade[] = [0, 1, 2];
/** Somebody whose tu vi has reached the realm of a grade, with every door on the way open. */
function hero(grade: Grade = 0, calling?: Calling) {
  const h = freshHero('An', calling);
  unlock(h, [...features], 0);
  h.xp = realms[grades[grade].rank][1];
  h.journey!.book.passed = doors.filter((d) => d.xp <= h.xp).length;
  return h;
}

const around = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
/** What a careful player presses: stay out of the fire, guard every blow, strike the leader first, mind the light. */
function hands(v: HuntView, p: Fighter, room: HuntRoom): Input {
  const z = room.zone,
    foes = [...z.mobs.values()].filter((m) => m.hp > 0 && distance(m, p) < 24),
    rank = (m: (typeof foes)[number]) => distance(m, p) + (m.style === 'leader' ? -8 : m.style === 'covered' ? 4 : 0);
  foes.sort((a, b) => rank(a) - rank(b));
  const mark = v.phase === 'fight' ? v.marks.find((m) => !m.done) : undefined,
    to: Point = mark ?? foes[0] ?? v.goal,
    beside = mark || !foes[0] ? 1 : 1.9,
    hot = (q: Point) => (v.ground ?? []).some((g) => covers(g, q, 0.3)),
    way = around.map((turn) => offset(to, toward(to, p) + turn, beside)).find((q) => !hot(q)) ?? to,
    d = distance(p, way),
    runs = hot(p) || (distance(p, to) > beside + 0.1 && d > 0.1);
  const guard = foes.some((m) => m.warn > z.t && m.warn - z.t <= 6);
  return {
    x: runs ? (way.x - p.x) / d : 0,
    z: runs ? (way.z - p.z) / d : 0,
    keys: guard ? key.slash : z.t >= p.cast && foes.some((m) => distance(m, p) < 10) ? key.cast : 0,
  };
}
/** Plays a hunt with real input until it is over, or until `until` says so. */
function play(grade: Grade, number: number, size = 1, until?: (room: HuntRoom) => boolean) {
  const members = Array.from({ length: size }, (_, i) => String(i)),
    room = new HuntRoom({ id: randomUUID(), grade, number, members }, 0),
    z = room.zone,
    paid: HuntPart[] = [];
  const people = members.map((id, i) => z.join(id, hero(grade), room.door(i)));
  while (!room.won && z.t < room.deadline && people.some((p) => !p.dead) && !until?.(room)) {
    const v = room.view();
    for (const p of people) {
      if (p.dead) continue;
      p.lastInput = z.t;
      p.input = hands(v, p, room);
    }
    z.step();
    const due = room.settle(false)?.trail;
    if (due) paid.push(due);
  }
  return { room, z, people, paid };
}
const first = (grade: Grade, wanted: (plan: ReturnType<typeof planOf>) => boolean) => {
  for (let n = 0; n < 5000; n++) if (wanted(planOf(n, grade))) return n;
  throw Error('No such hunt');
};

it('has nobody but the lord of a hunt throw anybody down: the same fist of a brute in a pack only hurts', () => {
  const number = first(0, (plan) => plan.lord === 'stone' && packsOf(plan.mixes[0], 0)[0].includes('brute'));
  const struck = (room: HuntRoom) => {
    const { zone: z } = room,
      p = z.people.get('0')!,
      m = [...z.mobs.values()].find((x) => x.kind === 'brute' && x.hp > 0)!;
    p.input = neutral();
    p.auto = false;
    while (p.immune > z.t || p.steady > z.t) z.step();
    for (let i = 0; i < 20 * HZ; i++) {
      for (const other of z.mobs.values()) if (other !== m) other.next = Infinity;
      Object.assign(p, offset(m, 0, 2), { hp: p.max, poise: p.stats.poise });
      z.step();
      if (p.hp < p.max) return [room.chief(m), p.anim];
    }
  };
  expect(struck(play(0, number, 1, (room) => room.view().phase === 'fight').room)).toEqual([false, 'hurt']);
  expect(struck(play(0, number, 1, (room) => room.view().step === lordStage && room.view().phase === 'fight').room)).toEqual([true, 'fall']);
});
it('leaves its lord open for as long as elsewhere, though the rest between two blows is shorter', () => {
  const number = first(2, (plan) => plan.lord === 'stone'),
    { room, z, people } = play(2, number, 1, (r) => r.view().step === lordStage && r.view().phase === 'fight'),
    [p] = people,
    m = [...z.mobs.values()].find((x) => room.chief(x))!;
  expect(manners[2].rest).toBeLessThan(stance.open.lord);
  p.auto = false;
  Object.assign(p, { hp: p.max, face: 0, lastSlash: -1000, free: -1000, immune: 0 });
  Object.assign(m, offset(p, 0, 2), { hp: m.max, target: p.id, warn: z.t + 4, radius: 3.5, face: Math.PI });
  // One guard more, and it gives way.
  z.stances.wear(m, stance.whole.lord - 1, true, z.t);
  const step = (keys: number) => {
    for (const other of z.mobs.values()) if (other !== m) Object.assign(other, { next: Infinity, warn: 0 });
    p.lastInput = z.t;
    p.input = { ...neutral(), keys };
    z.step();
  };
  for (let i = 0; i < 4; i++) step(i ? 0 : key.slash);
  expect([p.anim, z.stances.open(m, z.t)]).toEqual(['parry_1', stance.open.lord]);
  for (const over = z.t + stance.open.lord; z.t < over; step(0)) expect(m.warn, String(over - z.t)).toBe(0);
});
it('leads through four places in a row that can be reached on foot, with the turn before the third', () => {
  for (const area of ['shore', 'lake'] as const)
    for (const way of routes(area)) {
      expect(new Set(way).size).toBe(4);
      for (const [i, id] of way.entries()) {
        const p = spot(id),
          foot = { ...p };
        constrain(foot, area, true);
        expect(foot, id).toEqual(p);
        if (area === 'shore') expect(distance(p, origin), id).toBeGreaterThan(40);
        if (i) expect(distance(p, spot(way[i - 1])), way.join(' ')).toBeLessThan(66);
      }
      const plan = { area, places: way, mixes: ['husk', 'wisp', 'brute'] as Mix[], turn: 'lamp' as const, lord: 'stone' as const },
        [, second, middle, third] = stops(plan);
      expect(stops(plan)).toHaveLength(stages);
      expect(distance(second, middle)).toBeLessThan(distance(second, third));
      // The narrow pass of the lake is never where a light has to be held.
      if (area === 'lake') expect(Math.abs(middle.z + 15)).toBeGreaterThan(12);
    }
});
it('makes a hunt out of its number alone, and Băng Hồ only for the higher grades', () => {
  for (const grade of all) {
    const plans = Array.from({ length: 400 }, (_, n) => planOf(n, grade));
    expect(plans).toEqual(Array.from({ length: 400 }, (_, n) => planOf(n, grade)));
    expect(new Set(plans.map((p) => p.area))).toEqual(new Set(grade ? ['shore', 'lake'] : ['shore']));
    expect(new Set(plans.map((p) => p.turn))).toEqual(new Set(turns));
    expect(new Set(plans.map((p) => p.lord)).size).toBe(4);
    for (const { mixes } of plans) expect(new Set(mixes).size).toBe(3);
  }
});
it('never leads two hunts in a row over the same places, enemies, turn or lord', () => {
  let last: { grade: Grade; number: number } | undefined,
    from = 7;
  for (let i = 0; i < 600; i++) {
    from = (from * 7919 + 13) % numbers;
    const grade = (i % 7 % 3) as Grade,
      number = fresh(from, grade, [last]);
    if (last) expect(alike(planOf(number, grade), planOf(last.number, last.grade))).toBe(0);
    last = { grade, number };
  }
  // Four who come from hunts of their own, which use up all three turns and all four lords, still get a new way.
  const lords = ['stone', 'bell', 'twins', 'lantern'],
    party = lords.map((lord, i) => ({ grade: 1 as Grade, number: first(1, (p) => p.lord === lord && p.turn === turns[i % 3]) }));
  const plan = planOf(fresh(3, 1, party), 1);
  for (const t of party) expect(planOf(t.number, t.grade).places.join()).not.toBe(plan.places.join());
  expect(fresh(99999, 0, [])).toBe(99999);
});
it('asks more of a higher grade by what its enemies do', () => {
  for (const mix of ['husk', 'wisp', 'brute'] as const) {
    const kinds = all.map((g) => packsOf(mix, g).map((pack) => new Set(pack).size));
    expect(kinds).toEqual([
      [2, 2, 2],
      [3, 3, 3],
      [3, 3, 4],
    ]);
  }
  for (const g of [1, 2] as const) {
    expect(manners[g].rest).toBeLessThan(manners[g - 1].rest);
    expect(manners[g].early).toBeGreaterThan(manners[g - 1].early);
    expect(manners[g].calls.length).toBeGreaterThan(manners[g - 1].calls.length);
  }
  // One new rule in each: the leader who covers, then the fire that stays.
  expect(manners.map((m) => [m.leader, m.embers])).toEqual([
    [false, false],
    [true, false],
    [true, true],
  ]);
});
for (const grade of all)
  it('can be walked through alone in grade ' + grades[grade].name + ', and pays each stage once', () => {
    const { room, z, paid } = play(grade, first(grade, (p) => p.turn === 'lamp' && p.lord === 'stone'));
    expect(room.won, JSON.stringify([room.view(), z.t / HZ])).toBe(true);
    expect(paid.map((p) => p.stage)).toEqual([0, 1, 2, 3, 4]);
    for (const p of paid) expect(p.earned).toEqual(['0']);
    expect(z.settlements).toHaveLength(0);
    expect(room.settle(false)).toBeUndefined();
    expect(spoken(room.farewell('0', 'won'))).toBe('');
    // No grade pays faster than the dungeons may, nor does turning back at any stage.
    expect((whole(grade).xp * 3600) / (z.t / HZ + 8)).toBeLessThan(1122);
  });
it('strikes again sooner in a higher grade', () => {
  const pause = (grade: Grade) => {
    const pauses = new Set<number>(),
      warned = new Map<string, number>();
    play(grade, first(grade, (p) => p.turn === 'seals'), 1, ({ zone: z }) => {
      for (const m of z.mobs.values()) {
        // The tick after its blow, and not after one that was stopped by a flying blade or that cost it its stance: see the lord above.
        if (!m.warn && warned.get(m.id) === z.t - 1 && !z.stances.open(m, z.t)) pauses.add(m.next - z.t);
        if (m.warn) warned.set(m.id, m.warn);
        else if (warned.get(m.id)! > z.t) warned.delete(m.id);
      }
      return z.t > 40 * HZ;
    });
    return [...pauses];
  };
  expect(all.map(pause)).toEqual([[100], [65], [45]]);
});
it('covers a pack as long as its leader stands beside it, and staggers it when he falls', () => {
  const { room, z, people } = play(1, first(1, (p) => p.mixes[0] === 'brute'), 1, (r) =>
    [...r.zone.mobs.values()].some((m) => m.style === 'covered'),
  );
  const [p] = people,
    pack = [...z.mobs.values()],
    head = pack.find((m) => m.style === 'leader')!,
    other = pack.find((m) => m.style === 'covered')!,
    hit = { from: p, power: 100, support: false };
  p.lastActive = z.t;
  expect(room.damage(other, [hit])).toBe(35);
  expect(room.damage(head, [hit])).toBe(Math.min(100, head.hp));
  Object.assign(other, head.home, { warn: 0 });
  Object.assign(head, head.home, { hp: 0 });
  z.step();
  expect(other.anim).toBe('stagger');
  expect(room.damage(other, [hit])).toBe(Math.min(100, other.hp));
  expect([...z.mobs.values()].every((m) => !m.style)).toBe(true);
});
it('leaves fire where an enemy falls in the highest grade, shown a second before, which never fells', () => {
  for (const grade of all) {
    const { room, z, people } = play(grade, first(grade, (p) => p.mixes[0] === 'husk'), 1, (r) => r.view().phase === 'fight');
    const [p] = people,
      foe = [...z.mobs.values()][0];
    Object.assign(p, { x: foe.x, z: foe.z, hp: 2 });
    for (const m of z.mobs.values()) if (m !== foe) Object.assign(m, { next: Infinity, warn: 0 });
    foe.hp = 0;
    z.step();
    const [sign] = room.view().ground ?? [];
    expect(!!sign).toBe(grade === 2);
    if (!sign) continue;
    expect(sign.lands - z.t).toBe(HZ);
    p.input = { x: 0, z: 0, keys: 0 };
    p.hp = 6;
    while (z.t < sign.lands) z.step();
    expect(p.hp).toBe(2);
    while (room.view().ground) z.step();
    expect([p.hp, p.dead]).toEqual([1, 0]);
  }
});
it('lifts the fallen when a companion clears the stage, and heals nobody in between', () => {
  const { room, z, people } = play(0, 3, 2, (r) => r.view().phase === 'fight');
  const [a, b] = people;
  Object.assign(b, { hp: 0, dead: z.t + 8 * HZ, lastActive: z.t });
  a.hp = 40;
  for (const m of z.mobs.values()) m.next = Infinity;
  let due;
  for (let i = 0; i < 60 * HZ && !due; i++) {
    a.lastInput = z.t;
    a.input = hands(room.view(), a, room);
    for (const m of z.mobs.values()) m.next = Infinity;
    expect(b.hp).toBe(0);
    z.step();
    due = room.settle(false)?.trail;
  }
  // Whoever did nothing before falling is not paid for it.
  expect(due).toMatchObject({ stage: 0, earned: ['0'] });
  expect([b.dead, b.hp]).toEqual([0, Math.ceil(b.max / 2)]);
  expect(a.hp).toBeGreaterThan(40);
  expect(room.view()).toMatchObject({ step: 1, phase: 'walk', alive: 2 });
});
it('has a warden lead the last pack of a place in the highest grade, and a lord cover those he calls', () => {
  const heads = new Set<string>(),
    number = first(2, (p) => p.lord === 'lantern' && p.area === 'shore');
  play(2, number, 1, ({ zone: z }) => {
    const foes = [...z.mobs.values()];
    for (const m of foes)
      if (m.style === 'leader' || (m.style === 'lord' && foes.some((o) => o.style === 'covered'))) heads.add(m.kind + '/' + m.style);
    return false;
  });
  expect(heads).toContain('warden/leader');
  expect(heads).toContain('wisp/lord');
});
it('never counts more enemies left than a moment ago, however many go', () => {
  for (const size of [1, 2, 4])
    for (const grade of all) {
      const counts: number[] = [];
      play(grade, 3, size, (r) => {
        const { step, phase, left } = r.view();
        if (!step && phase === 'fight') counts.push(left);
        return step > 0;
      });
      expect(counts[0]).toBe(packsOf(planOf(3, grade).mixes[0], grade).reduce((n, pack) => n + Math.round(pack.length * (1 + 0.15 * (size - 1))), 0));
      expect(counts.slice(1).every((n, i) => n <= counts[i]), [grade, size, counts].join()).toBe(true);
    }
});
it('gives for a soul what the open field gives, also to whoever wears the jade of the dewdrop', () => {
  for (const jade of [undefined, 'drop'] as const) {
    const { z, people } = play(0, 4, 1, (r) => r.view().phase === 'fight'),
      [p] = people,
      foe = [...z.mobs.values()].find((m) => m.hp > 0)!;
    p.worn = { ...p.worn, jade };
    Object.assign(p, { x: foe.x, z: foe.z, hp: 50, souls: 0, dash: z.t + 200, input: { x: 0, z: 0, keys: 0 } });
    for (const m of z.mobs.values()) Object.assign(m, { next: Infinity, warn: 0 });
    p.lastActive = z.t;
    (z.challenge as HuntRoom).damage(foe, [{ from: p, power: 1, support: false }]);
    foe.hp = 0;
    z.step();
    expect(p.souls).toBe(foe.kind === 'wisp' ? 2 : 1);
    expect(p.dash > z.t, String(jade)).toBe(!jade);
  }
});
it('shows everybody in a room to each other, however far apart they are', () => {
  const { z, people } = play(1, first(1, (p) => p.area === 'lake'), 2, () => true),
    [a, b] = people;
  Object.assign(b, { x: a.x - 90, hp: 20 });
  const { area, actors } = new Interest().frame(z, a, 0);
  expect(area).toBe('lake');
  expect(actors.some((row) => row.includes(b.id))).toBe(true);
});
it('tells why a door is closed and what opens it', () => {
  const h = hero();
  expect(all.map((g) => spoken(refusal(h, g)))).toEqual([
    undefined,
    'Ải Hiểm mở từ Nội Kình · Cần thêm 12.000 tu vi, qua ải Mượn lực tại bia đá',
    'Ải Cực mở từ Minh Tâm · Cần thêm 33.000 tu vi, qua ải Mượn lực tại bia đá',
  ]);
  // Enough tu vi alone does not open it: the realm waits at its own door.
  h.xp = 13000;
  expect(spoken(refusal(h, 1))).toBe('Ải Hiểm mở từ Nội Kình · Cần qua ải Mượn lực tại bia đá');
  expect(barrier(h, 1)).toMatchObject({ rank: 3, lack: 0, door: { id: 'bamboo' } });
  h.journey!.book.passed = 1;
  expect(refusal(h, 1)).toBeUndefined();
  expect(barrier(h, 2)).toMatchObject({ rank: 6, lack: 20000, door: { id: 'rhythm' } });
  const off = hero();
  unlock(off, features.filter((f) => f !== 'hunts'), 0);
  expect(spoken(refusal(off, 0))).toBe('Chưa mở ải săn');
});

const part = (more: Partial<HuntPart> = {}): HuntPart => ({ id: 'x', grade: 0, number: 5, members: ['a'], ...more });
it('pays each stage into the record, and the rare materials of the high grades more slowly in the low ones', () => {
  const need = Math.max(...Object.values(rare)),
    hunts = all.map((grade) => {
      const h = hero(grade);
      const { xp, ash } = h;
      let n = 0;
      const held = (id: keyof typeof stock) => h.journey!.bench!.supply[id]?.bound ?? 0;
      while (!held('inscription')) {
        n++;
        hunted(h, part({ id: 'h' + n, grade }));
        expect(h.journey!.hunts!.last).toEqual({ id: 'h' + n, grade, number: 5, cleared: 0 });
        for (let stage = 0; stage < stages; stage++) {
          const old = { goods: structuredClone(h.journey!.bench!.supply), ash: h.ash },
            message = hunted(h, part({ id: 'h' + n, grade, stage, earned: ['a'] })),
            now = h.journey!.bench!.supply,
            change = Object.fromEntries(
              Object.keys(now)
                .map((k) => k as keyof typeof now)
                .filter((k) => now[k]!.bound !== (old.goods[k]?.bound ?? 0))
                .map((k) => [k, now[k]!.bound - (old.goods[k]?.bound ?? 0)]),
            );
          // The second book tells the same from the text alone, and from the data alone.
          for (const told of [flow('trail/h/' + stage, 'won', textOf(message), 'me'), flow('trail/h/' + stage, 'won', '', 'me', undefined, false, detailOf(message))])
            expect(told).toEqual({ goods: change, ash: h.ash - old.ash });
          expect(Object.keys(change).length > 0).toBe(stage === lordStage);
        }
      }
      expect(h.journey!.hunts).toMatchObject({ last: { cleared: stages }, marks: n * marks[grade] });
      expect(h.journey!.hunts!.won[grade]).toBe(n);
      expect([h.xp - xp, h.ash - ash]).toEqual([n * whole(grade).xp, n * whole(grade).ash]);
      expect(held('blank')).toBe((n * marks[grade]) / rare.blank!);
      return n;
    });
  expect(hunts).toEqual(marks.map((m) => need / m));
  // Nothing comes free, or it could be sold.
  const h = hero();
  hunted(h, part());
  hunted(h, part({ stage: lordStage, earned: ['a'] }));
  expect(Object.values(h.journey!.bench!.supply).every((lot) => !lot.free)).toBe(true);
  // A stage that is written after the next door has closed is paid, and leaves the newer record alone.
  hunted(h, part({ id: 'y' }));
  hunted(h, part({ stage: 2, earned: ['a'] }));
  expect(h.journey!.hunts!.last).toMatchObject({ id: 'y', cleared: 0 });
});
it('counts no marks while there is no bench that could take what they are worth', () => {
  const h = hero();
  h.journey!.features = h.journey!.features.filter((f) => f !== 'gear');
  for (let n = 0; n < rare.blank!; n++) hunted(h, part({ id: 'h' + n, stage: lordStage, earned: ['a'] }));
  expect(h.journey!.hunts).toMatchObject({ marks: 0, won: [8, 0, 0] });
  h.journey!.features.push('gear');
  for (let n = 0; n < rare.blank!; n++) hunted(h, part({ id: 'g' + n, stage: lordStage, earned: ['a'] }));
  expect([h.journey!.hunts!.marks, h.journey!.bench!.supply.blank?.bound]).toEqual([8, 1]);
});
it('keeps nearly half of the pay for the lord, so that nobody gains by turning back before him', () => {
  for (const grade of all)
    for (const what of ['xp', 'ash'] as const)
      expect(spoils(grade, lordStage)[what]).toBeGreaterThan(whole(grade)[what] * 0.45);
});

type World = ReturnType<typeof room>;
function room(ids = ['a', 'b', 'c'], grade: Grade = 0, hunts?: number) {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: ids.length + 1, saved: null, hunts }, (e) => events.push(e));
  const seats = ids.map((id) => ({ id, hero: hero(grade), receipt: '', place: initial(), epoch: id, connected: true }));
  region.handle({ op: 'join', seats });
  const doAt = (id: string, arg: string, party?: string[]) =>
    region.handle({ op: 'action', id, party, request: { op: 'action', epoch: id, seq: 1, version: 0, id: 'request', arg } });
  return { region, events, doAt, ids };
}
const notices = (w: World, id: string) => w.events.flatMap((e) => (e.op === 'notice' && e.id === id ? [e.message] : []));
const trails = (w: World) => w.events.flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => s.trail ?? []) : []));
const view = (w: World, id: string) => w.region.rooms.view(id, {} as Frame);
const inside = (w: World, id: string) => w.region.rooms.zone(id) !== w.region.zone;
/** Lets the region run, with everything that has to be written settled at once. `play` presses the keys of all in rooms. */
function go(w: World, ticks: number, act = true) {
  for (let i = 0; i < ticks; i++) {
    for (const id of w.ids) {
      const zone = w.region.rooms.zone(id),
        p = zone.people.get(id),
        run = view(w, id).run;
      if (!p?.session) continue;
      p.lastInput = zone.t;
      if (act && !p.dead && run?.kind === 'hunt') p.input = hands(run, p, zone.challenge as HuntRoom);
    }
    w.region.step();
    w.region.handle({ op: 'settled' });
  }
}
/** Writes everything the region has told the store into the heroes, each deed once as the receipts do. */
function book(w: World, heroes: Record<string, Hero>, seen = new Set<string>()) {
  for (const t of trails(w))
    for (const id of t.earned ?? t.members) {
      const source = id + '/trail/' + t.id + '/' + (t.stage ?? 'entry');
      if (seen.has(source) || !heroes[id]) continue;
      seen.add(source);
      hunted(heroes[id], t);
    }
  return seen;
}
it('opens a room for one, a party that votes and strangers who look for company, each with its own way', () => {
  const w = room(['a', 'b', 'c', 'd']);
  w.doAt('a', 'run:hunt:0:solo');
  expect(view(w, 'a').run).toMatchObject({ kind: 'hunt', grade: 0, step: 0, phase: 'walk', alive: 1 });
  expect(inside(w, 'a')).toBe(true);
  w.doAt('b', 'run:hunt:0:party', ['b', 'c']);
  expect(view(w, 'c').lobby).toMatchObject({ kind: 'hunt', grade: 0, names: ['An', 'An'], ready: [false, false], mine: 1 });
  expect(notices(w, 'c').at(-1)).toBe('Ải săn Thường · Mở trang Ải săn để xác nhận');
  w.doAt('b', 'run:ready');
  expect(inside(w, 'b')).toBe(false);
  w.doAt('c', 'run:ready');
  expect(w.region.rooms.mates('b')).toEqual(['c']);
  expect(view(w, 'b').run).toMatchObject({ kind: 'hunt', alive: 2 });
  expect(view(w, 'b').run?.role).toBeUndefined();
  w.region.handle({ op: 'settled' });
  w.region.step();
  const [one, two] = trails(w);
  expect([one.members, two.members]).toEqual([['a'], ['b', 'c']]);
  expect(one.stage).toBeUndefined();
  w.region.handle({ op: 'settled' });
  for (const id of ['a', 'b', 'c']) w.doAt(id, 'run:leave');
  w.doAt('a', 'run:hunt:0:seek');
  w.doAt('d', 'run:hunt:0:seek');
  expect(view(w, 'd').lobby).toMatchObject({ search: true, names: ['An', 'An'] });
  // Somebody who looks for a dungeon is never put among them.
  w.region.zone.people.get('b')!.hero.quests.push('warden');
  w.doAt('b', 'run:kiln:0:seek:blade:vi');
  expect(view(w, 'b').lobby).toMatchObject({ kind: 'kiln', names: ['An'] });
});
it('keeps the door of a grade shut for a whole party when one of them may not go in', () => {
  const w = room(['a', 'b'], 1);
  const b = w.region.zone.people.get('b')!;
  b.hero = { ...hero(), name: 'Bình', xp: 9000 };
  b.name = 'Bình';
  w.doAt('a', 'run:hunt:1:party', ['a', 'b']);
  expect(notices(w, 'a').at(-1)).toBe(
    'Bình · Ải Hiểm mở từ Nội Kình · Cần thêm 3.000 tu vi, qua ải Mượn lực tại bia đá',
  );
  w.doAt('a', 'run:hunt:1:solo');
  expect(inside(w, 'a')).toBe(true);
  w.region.handle({ op: 'settled' });
  w.doAt('b', 'run:hunt:3:solo');
  expect(notices(w, 'b').at(-1)).toBe('Hãy trở về Bến Đèn');
});
it('pays what was cleared and brings everybody back to the dock, however a hunt ends', () => {
  const ends: Record<string, (w: World) => string> = {
    leave(w) {
      w.doAt('a', 'run:leave');
      return 'Đã rời ải săn';
    },
    fall(w) {
      w.region.rooms.zone('a').people.get('a')!.hp = 0;
      go(w, 1);
      return 'Cả đội đã gục';
    },
    late(w) {
      const z = w.region.rooms.zone('a');
      w.region.zone.t = (z.challenge as HuntRoom).deadline;
      go(w, 1);
      return 'Hết giờ';
    },
    cut(w) {
      w.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
      go(w, 29 * HZ);
      expect(inside(w, 'a')).toBe(true);
      go(w, 2 * HZ);
      return '';
    },
  };
  for (const [name, end] of Object.entries(ends)) {
    const w = room(['a']),
      heroes = { a: hero() };
    w.doAt('a', 'run:hunt:0:solo');
    for (let i = 0; i < 90 && (view(w, 'a').run as HuntView).step < 2; i++) go(w, HZ);
    expect((view(w, 'a').run as HuntView).step, name).toBe(2);
    const why = end(w);
    expect(inside(w, 'a'), name).toBe(false);
    if (why) expect(notices(w, 'a').at(-1)).toBe(why + ' · Giữ phần của 2/5 chặng');
    const p = w.region.zone.people.get('a')!;
    expect(distance(p, origin), name).toBeLessThan(6);
    expect([p.hp > 0, p.dead], name).toEqual([true, 0]);
    go(w, 5, false);
    const seen = book(w, heroes);
    // The same news once more, as after a lost answer of the database.
    book(w, heroes, seen);
    expect([heroes.a.xp, heroes.a.ash], name).toEqual([spoils(0, 0).xp + spoils(0, 1).xp, spoils(0, 0).ash + spoils(0, 1).ash]);
    expect(heroes.a.journey!.hunts, name).toMatchObject({ last: { grade: 0, cleared: 2 }, won: [0, 0, 0], marks: 0 });
    expect(w.region.rooms.busy, name).toBe(false);
  }
});
it('speaks of no share before there is one', () => {
  const w = room(['a']);
  w.doAt('a', 'run:hunt:0:solo');
  w.doAt('a', 'run:leave');
  expect(notices(w, 'a').at(-1)).toBe('Đã rời ải săn');
});
it('goes on when the last one falls on the very tick that clears the stage', () => {
  const w = room(['a']);
  w.doAt('a', 'run:hunt:0:solo');
  const z = w.region.rooms.zone('a'),
    p = z.people.get('a')!,
    step = z.step.bind(z);
  let fell = 0;
  z.step = () => {
    step();
    const { marks: seals } = (z.challenge as HuntRoom).view();
    if (!seals.length || seals.some((m) => !m.done)) return;
    fell++;
    Object.assign(p, { hp: 0, dead: z.t + 8 * HZ });
  };
  for (let i = 0; i < 180 && !fell; i++) go(w, HZ);
  expect(fell).toBe(1);
  expect(inside(w, 'a')).toBe(true);
  expect(view(w, 'a').run).toMatchObject({ step: 3, alive: 1 });
  expect(trails(w).at(-1)).toMatchObject({ stage: 2, earned: ['a'] });
});
it('leaves what was cleared and the last hunt behind when the server stops in the middle', () => {
  const w = room(['a']),
    heroes = { a: hero() };
  w.doAt('a', 'run:hunt:0:solo');
  for (let i = 0; i < 60 && (view(w, 'a').run as HuntView).step < 1; i++) go(w, HZ);
  w.region.ask({ op: 'flush' });
  book(w, heroes);
  const last = w.events.filter((e) => e.op === 'persist').at(-1)!;
  if (last.op !== 'persist') throw Error('Nothing saved');
  const [, place] = last.positions.find(([id]) => id === 'a')!,
    events: RegionEvent[] = [],
    region = new Region({ area: 'shore', limit: 4, saved: { t: last.tick, state: last.state } }, (e) => events.push(e));
  region.handle({ op: 'join', seats: [{ id: 'a', hero: heroes.a, receipt: '', place, epoch: 'a', connected: true }] });
  region.step();
  expect(region.rooms.view('a', {} as Frame).run).toBeUndefined();
  expect(distance(region.zone.people.get('a')!, origin)).toBeLessThan(6);
  expect([...region.zone.mobs.values()].some((m) => m.style === 'lord')).toBe(false);
  const { number, cleared } = heroes.a.journey!.hunts!.last!;
  expect([cleared, heroes.a.xp]).toEqual([1, spoils(0, 0).xp]);
  // The next one is another way again, also after the restart.
  region.handle({ op: 'action', id: 'a', request: { op: 'action', epoch: 'a', seq: 1, version: 0, id: 'r', arg: 'run:hunt:0:solo' } });
  const run = region.rooms.view('a', {} as Frame).run as HuntView;
  expect(alike(planOf(run.number, 0), planOf(number, 0))).toBe(0);
});
it('carries no more hunts than its limit, says so before and at the vote, and frees a place at once', () => {
  const w = room(['a', 'b', 'c'], 0, 1);
  w.doAt('b', 'run:hunt:0:party', ['b', 'c']);
  w.doAt('a', 'run:hunt:0:solo');
  w.region.handle({ op: 'settled' });
  w.doAt('b', 'run:ready');
  w.doAt('c', 'run:ready');
  // Both are told, not only who came last, and both may press again.
  for (const id of ['b', 'c']) expect(notices(w, id).at(-1)).toBe(textOf(crowded));
  expect(inside(w, 'b')).toBe(false);
  expect(view(w, 'b').lobby).toMatchObject({ ready: [false, false], left: 30 });
  w.doAt('a', 'run:leave');
  for (const id of ['b', 'c']) w.doAt(id, 'run:ready');
  expect(inside(w, 'b') && inside(w, 'c')).toBe(true);
  w.region.handle({ op: 'settled' });
  for (const id of ['b', 'c']) w.doAt(id, 'run:leave');
  w.doAt('b', 'run:hunt:0:party', ['b', 'c']);
  w.doAt('a', 'run:hunt:0:solo');
  w.region.handle({ op: 'settled' });
  // A dungeon has nothing to do with it.
  for (const id of ['b', 'c']) w.doAt(id, 'run:leave');
  w.doAt('b', 'run:hunt:0:solo');
  expect(notices(w, 'b').at(-1)).toBe(textOf(crowded));
  w.region.zone.people.get('b')!.hero.quests.push('warden');
  w.doAt('b', 'run:kiln:0:solo:lead:vi');
  expect(inside(w, 'b')).toBe(true);
  w.region.handle({ op: 'settled' });
  w.doAt('a', 'run:leave');
  // Nor does a region that is short of time take on another one.
  w.region.handle({ op: 'limit', value: true });
  w.doAt('c', 'run:hunt:0:solo');
  expect([notices(w, 'c').at(-1), w.region.hunts]).toEqual([textOf(crowded), 0]);
  w.region.handle({ op: 'limit', value: false });
  w.doAt('c', 'run:hunt:0:solo');
  expect([inside(w, 'c'), w.region.hunts]).toEqual([true, 1]);
});
it.skipIf(!process.env.WORLD_TEST_DB)('writes each stage once, however often it comes, and the ledger agrees', () =>
  isolated(async (current, reopen) => {
    const token = await current().create('An'),
      { id } = await current().lookup(token),
      trail: HuntPart = { id: randomUUID(), grade: 0, number: 42, members: [id] };
    const read = async () => (await current().lookup(token)).hero;
    const send = async (more: Partial<HuntPart> = {}) => {
      for (let n = 0; n < 2; n++) {
        await current().persist([{ grants: {}, trail: { ...trail, ...more } }], 1, []);
        if (!n) await reopen();
      }
    };
    // The first look at the books takes the stock as it is.
    await current().reconcile();
    await send();
    for (let stage = 0; stage < stages; stage++) await send({ stage, earned: [id] });
    const h = await read();
    expect([h.xp, h.ash]).toEqual([whole(0).xp, whole(0).ash]);
    expect(h.journey!.hunts).toEqual({ v: 1, last: { id: trail.id, grade: 0, number: 42, cleared: 5 }, won: [1, 0, 0], marks: 1 });
    expect(h.journey!.bench!.supply.reed).toEqual({ free: 0, bound: 1 });
    // The door of the same hunt that comes once more takes nothing back.
    await send();
    expect((await read()).journey!.hunts!.last!.cleared).toBe(5);
    // Seven more make the first rare one, and the books explain all of it.
    for (let n = 0; n < 7; n++) {
      const next = { id: randomUUID() };
      await send(next);
      await send({ ...next, stage: lordStage, earned: [id] });
    }
    expect((await read()).journey!.bench!.supply.blank).toEqual({ free: 0, bound: 1 });
    await current().reconcile();
    expect(current().books.report).toMatchObject({
      ...{ ok: true, wrongReceipts: 0, ash: { gained: whole(0).ash + 7 * spoils(0, lordStage).ash, difference: 0 } },
      goods: { reed: { gained: 4, difference: 0 }, ore: { gained: 4, difference: 0 }, blank: { gained: 1, difference: 0 } },
    });
    await reopen('realm');
    expect((await read()).journey!.features).not.toContain('hunts');
    await reopen('all');
    expect((await read()).journey!.hunts!.won).toEqual([8, 0, 0]);
  }),
);
