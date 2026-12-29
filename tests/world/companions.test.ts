import { randomUUID } from 'node:crypto';
import { isolated } from './isolated';
import { it, expect, vi } from 'vitest';
import { animals, keep, levels, onRoad, grade, companionTip, type Mount, type Pet } from '../../src/world/animals';
import { features, unlock, applyField } from '../../src/world/journey';
import { freshHero, grant, type Reward } from '../../src/world/build';
import { add, deposits, total } from '../../src/world/workshop';
import { camps, lakePlaces, marks, offset, origin, places, pt, distance, type Point } from '../../src/world/shore';
import { heard } from '../../server/world/calls';
import { Interest } from '../../server/world/interest';
import { Parties } from '../../server/world/party';
import { Region } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { Zone } from '../../src/world/zone';
import { HZ, key, neutral, type Member } from '../../src/world/protocol';
import { decodeFrame } from '../../src/world/wire';
import { newFriends } from '../../src/world/community';
import { spoken } from './spoken';
function start() {
  const h = freshHero('Kiều');
  unlock(h, [...features], 0);
  const doAt = (cmd: string, id: string, area: 'shore' | 'lake' = 'shore') => keep(h, { ...marks(area)[id], area }, cmd);
  return { h, b: animals(h)!, s: h.journey!.story, doAt };
}
it('gates pets by personal story, spends the deer reins once, and tracks unique stops', () => {
  const { h, b, s, doAt } = start();
  expect(() => doAt('horse', 'ferry')).toThrow();
  s.choices.push(0, 0, 0);
  expect(() => doAt('horse', 'ferry')).toThrow();
  doAt('trail', 'bridge');
  doAt('horse', 'ferry');
  for (const place of ['shore/shrine', 'shore/gate', 'shore/forge']) {
    const e = { id: 'a', kind: 'visit' as const, source: place, place, mount: 'horse' as const };
    applyField(h, e);
    expect(() => applyField(h, e)).toThrow();
  }
  expect(grade(b, 'horse')).toBe(1);
  s.side.push(3);
  expect(() => doAt('deer', 'shrine', 'lake')).toThrow();
  const bench = h.journey!.bench!;
  add(bench, 'reins', 1, true);
  doAt('deer', 'shrine', 'lake');
  doAt('horse', 'dock');
  doAt('deer', 'dock');
  expect(total(bench, 'reins')).toBe(0);
  s.choices.push(0);
  doAt('bird', 'shrine', 'lake');
  expect(spoken(companionTip(h, places.shrine, 'shore', [], 0))).toContain('Quặng');
  expect(companionTip(h, places.dock, 'shore', [], 0)).toBeUndefined();
  grant(h, { kind: 'mob', source: 'a', pet: 'bird' });
  expect(b.trips.bird).toBe(1);
});
it('keeps the mount on wide roads only, boosts travel exactly 25%, and hides passenger companions without removing actors', () => {
  const { h, b } = start();
  expect(onRoad(pt(30, -15), 'lake', false)).toBe(false);
  expect(onRoad(places.bridge, 'shore', false)).toBe(false);
  b.mount = 'horse';
  b.pet = 'fox';
  b.owned.push('horse', 'fox');
  const z = new Zone('shore', 'a'),
    p = z.join('a', h),
    q = z.join('b', structuredClone(h));
  p.mounted = true;
  Object.assign(q, origin);
  for (const s of [p, q]) {
    s.input = { x: 1, z: 0, keys: 0 };
    s.lastInput = 0;
  }
  z.step();
  expect(distance(p, origin) / distance(q, origin)).toBeCloseTo(1.25);
  const interest = new Interest();
  b.hideOthers = true;
  const frame = interest.frame(z, p, 1);
  expect(frame.animals?.length).toBe(1);
  expect(frame.actors.some((a) => a[0] === 'b')).toBe(true);
  p.input.keys = key.slash;
  z.step();
  expect(p.mounted).toBe(false);
  p.mounted = true;
  Object.assign(p, pt(139, 50));
  z.step();
  expect(p.mounted).toBe(false);
});
const owner = (mount?: Mount, pet?: Pet) => {
  const { h, b } = start();
  if (mount) b.owned.push((b.mount = mount));
  if (pet) b.owned.push((b.pet = pet));
  return h;
};
it('widens what a practised pet notices, and shows tips about places only', () => {
  const at = (kind: Pet, trips: number, p: Point, active: number[] = []) => {
    const h = owner(undefined, kind);
    animals(h)!.trips[kind] = trips;
    return spoken(companionTip(h, p, 'shore', active, 0));
  };
  const [first, second, third] = levels('bird');
  const spot = marks('shore')[deposits.find((d) => d.area === 'shore')!.id];
  // Away from the middle of the map, so that no other deposit comes closer.
  const from = (d: number) => offset(spot, Math.atan2(spot.x, spot.z), d);
  for (const [trips, range] of [[0, 18], [first, 21], [second, 24], [third, 27]]) {
    expect(at('bird', trips, from(range - 0.1)), 'bird ' + trips).toContain('Chim đèn · ');
    expect(at('bird', trips, from(range + 0.1)), 'bird ' + trips).toBeUndefined();
  }
  for (const [trips, range] of [[0, 50], [first, 54], [second, 58], [third, 62]]) {
    const seen = at('fox', trips, offset(camps[0], 0, range - 0.1), [0]);
    expect(seen, 'fox ' + trips).toBe('Cáo trúc · Bãi trúc 1 còn quái');
    expect(at('fox', trips, offset(camps[0], 0, range + 0.1), [0]), 'fox ' + trips).toBeUndefined();
  }
  // The nearest camp that still has enemies wins, and none at all leaves the fox silent.
  expect(at('fox', 0, camps[1], [0, 1])).toContain('Bãi trúc 2');
  expect(at('fox', 0, camps[1], [0])).toContain('Bãi trúc 1');
  expect(at('fox', 0, camps[1])).toBeUndefined();
  const z = new Zone('shore', 'tips'),
    p = z.join('me', owner(undefined, 'fox'), offset(camps[1], 0, 30));
  z.step();
  const tip = () => new Interest().frame(z, p, 1).petHint;
  const alone = tip();
  z.join('stranger-id', freshHero('Người Lạ'), offset(p, 1, 4));
  expect(alone).toContain('Cáo trúc');
  expect(tip()).toBe(alone);
});
/** One region with a party of three and a stranger, each with a pet, wired to the party the way the world does it. */
function friends(area: 'shore' | 'lake', pet: Pet = 'fox') {
  let hints: Record<string, string | undefined> = {};
  const region = new Region({ area, limit: 8, saved: null }, (e) => {
      if (e.op === 'frames')
        for (const { id, payload } of e.updates) hints[id] = decodeFrame(payload as Uint8Array).petHint;
    }),
    parties = new Parties(),
    ids = ['an', 'binh', 'chi', 'la'],
    fighter = (id: string) => region.zone.people.get(id)!;
  // Far from every deposit, camp and enemy.
  const spot = area === 'lake' ? pt(-20, 60) : pt(-14, 90);
  for (const m of region.zone.mobs.values()) m.next = Infinity;
  region.handle({
    op: 'join',
    seats: ids.map((id, i) => ({
      id,
      hero: Object.assign(owner(undefined, pet), { name: id.toUpperCase() }),
      receipt: '',
      place: { ...initial(), ...pt(spot.x + 8 * i, spot.z), area },
      epoch: id,
      connected: true,
    })),
  });
  const muted: Record<string, string[]> = {};
  for (const id of ids) {
    const who = { id };
    parties.add(id, {
      send: (msg) => {
        const call = heard(who, msg);
        if (call) region.handle(call);
      },
      safety: () => Object.assign(newFriends(), { muted: muted[id] ?? [] }),
      info: () => ({ id, name: id.toUpperCase(), x: fighter(id).x, z: fighter(id).z, hp: 1, max: 1, area }) as Member,
    });
  }
  for (const id of ['binh', 'chi']) {
    parties.action('an', 'invite-' + id);
    parties.action(id, 'accept');
  }
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * HZ; i++) {
      for (const id of ids) fighter(id).lastInput = region.zone.t;
      region.step();
    }
    return hints;
  };
  return { region, parties, fighter, wait, muted, forget: () => (hints = {}) };
}
it('lets the fox tell where a party member calls from, in both areas, and never names a stranger', () => {
  for (const area of ['shore', 'lake'] as const) {
    const { parties, wait, region } = friends(area);
    expect(Object.values(wait(1)), area).toEqual([undefined, undefined, undefined, undefined]);
    parties.action('binh', 'Đến đây');
    // Everybody in the party but the caller, and nobody else.
    expect(wait(0.2), area).toEqual({
      an: 'Cáo trúc · BINH · Đến đây · 8 m',
      binh: undefined,
      chi: 'Cáo trúc · BINH · Đến đây · 8 m',
      la: undefined,
    });
    expect(wait(28).an, area).toContain('BINH');
    expect(Object.values(wait(3)), area).toEqual([undefined, undefined, undefined, undefined]);
    parties.action('chi', 'Nguy hiểm');
    expect(wait(0.2).an).toContain('CHI · Nguy hiểm · 16 m');
    region.handle({ op: 'remove', id: 'la' });
  }
});
it('drops a call once it is answered, taken back, muted or its sender has left', () => {
  const { parties, wait, fighter, muted } = friends('lake');
  const call = (id = 'binh') => {
    vi.setSystemTime(Date.now() + 1000);
    parties.action(id, 'Đến đây');
    return wait(0.2);
  };
  vi.useFakeTimers({ toFake: ['Date'] });
  expect(call().an).toContain('BINH');
  Object.assign(fighter('an'), offset(fighter('binh'), 0, 4));
  expect(wait(0.2).an).toBeUndefined();
  expect(wait(0.2).chi).toContain('BINH');
  vi.setSystemTime(Date.now() + 1000);
  parties.action('binh', 'Về bến');
  expect(wait(0.2).chi).toBeUndefined();
  muted.chi = ['binh'];
  expect(call().chi).toBeUndefined();
  expect(call('an').chi).toContain('AN');
  parties.action('an', 'leave');
  expect(wait(0.2).chi).toBeUndefined();
  vi.useRealTimers();
});
it('leaves calls to the fox, and speaks of the other bank when they come from there', () => {
  const { parties, wait } = friends('shore', 'bird');
  parties.action('binh', 'Đến đây');
  expect(wait(0.2).an ?? '').not.toContain('BINH');
  const call = { ...pt(0, 0), text: 'BINH · Đến đây', area: 'lake' as const };
  const tip = spoken(companionTip(owner(undefined, 'fox'), origin, 'shore', [], 0, call));
  expect(tip).toBe('Cáo trúc · BINH · Đến đây · bên Băng Hồ');
  expect(companionTip(owner(), origin, 'shore', [], 0, call)).toBeUndefined();
});
it('prefers known deposits once the bird is of the second rank', () => {
  const { h, b, doAt } = start();
  b.owned.push('bird');
  b.pet = 'bird';
  b.trips.bird = 19;
  expect(() => doAt('rare', 'dock')).toThrow();
  b.trips.bird = 20;
  // Both the first camp and the shrine are in sight. The nearer one is new, the other has been cut before.
  const camp = marks('shore').camp0,
    between = pt(camp.x + (places.shrine.x - camp.x) * 0.4, camp.z + (places.shrine.z - camp.z) * 0.4);
  h.journey!.bench!.due[deposits.findIndex((d) => d.area === 'shore' && d.id === 'shrine')] = 1;
  const tip = () => spoken(companionTip(h, between, 'shore', [], 2));
  expect(tip()).toBe('Chim đèn · Trúc gần ' + camp.label);
  doAt('rare', 'dock');
  expect(tip()).toBe('Chim đèn · Quặng gần ' + places.shrine.label);
  doAt('rare', 'dock');
  expect(tip()).toBe('Chim đèn · Trúc gần ' + camp.label);
});
it('adds nothing to a reward but the practice of the pet itself', () => {
  const rewards: Reward[] = [
    { kind: 'mob', source: 'a', family: 'slash', camp: 0 },
    { kind: 'mob', source: 'b', family: 'pierce', watch: 'east' },
    { kind: 'boss', source: 'c', family: 'crush' },
  ];
  const after = (h: ReturnType<typeof owner>, pet?: Pet) => {
    for (const r of rewards) grant(h, { ...r, pet });
    const { stable, ...journey } = h.journey!;
    return { trips: stable!.trips, rest: { ...h, journey } };
  };
  // The boss leaves a pattern of its own choice.
  vi.spyOn(Math, 'random').mockReturnValue(0.4);
  const plain = after(owner()),
    helped = after(owner('horse', 'bird'), 'bird');
  expect(helped.rest).toEqual(plain.rest);
  expect(plain.trips).toEqual({ bird: 0, fox: 0 });
  expect(helped.trips).toEqual({ bird: 3, fox: 0 });
  // One that was never owned learns nothing either.
  expect(after(owner(), 'fox').trips).toEqual({ bird: 0, fox: 0 });
  vi.restoreAllMocks();
});
it('counts five active minutes for one trip, and the same enemy pays the same without a pet', () => {
  const run = (pet?: Pet) => {
    const z = new Zone('shore', 'practice'),
      p = z.join('u', owner(undefined, pet), camps[0]);
    Object.assign(p, { session: true, auto: false });
    const prey = [...z.mobs.values()].filter((m) => distance(m.home, camps[0]) < 8 && !m.extras);
    for (const m of z.mobs.values()) m.next = Infinity;
    const step = (keys = 0) => {
      p.input = { ...neutral(), keys };
      p.lastInput = p.lastActive = z.t;
      z.step();
    };
    const kill = () => {
      const m = prey.shift()!,
        n = z.settlements.length;
      Object.assign(m, { hp: 1, max: 1 });
      while (m.hp) {
        Object.assign(p, offset(m, 0, 1.5), { hp: p.max });
        step(key.slash);
      }
      const [{ grants }] = z.settlements.slice(n);
      return grants.u;
    };
    const until = (ticks: number) => {
      while (z.t < ticks) step();
    };
    until(299 * HZ);
    const early = kill();
    expect(z.t).toBeLessThan(300 * HZ);
    until(300 * HZ);
    const due = kill();
    return { early, due, next: kill(), souls: p.souls, left: p.petTicks };
  };
  const fox = run('fox'),
    none = run();
  expect(fox.early).not.toHaveProperty('pet');
  expect(fox.due.pet).toBe('fox');
  expect(fox.next).not.toHaveProperty('pet');
  expect(fox.left).toBeLessThan(5 * HZ);
  const { pet: _, ...due } = fox.due;
  expect({ ...fox, due, left: 0 }).toEqual({ ...none, left: 0 });
});
it.skipIf(!process.env.WORLD_TEST_DB)('carries active time across a committed ferry only for the same companion', () =>
  isolated(async (current) => {
    const db = current();
    const shore = new Region({ area: 'shore', limit: 4, saved: null }, () => {});
    const lake = new Region({ area: 'lake', limit: 4, saved: null }, () => {});
    const ids: string[] = [];
    const ticks = [300 * HZ, 77 * HZ, 300 * HZ];
    for (const name of ['Trúc', 'Thu', 'Lâm']) {
      const token = await db.create(name);
      const { id, hero } = await db.lookup(token);
      await db.command(id, 'seed', 'test', hero.version, (h) => {
        h.quests.push('ferry');
        const stable = animals(h)!;
        stable.owned.push('bird', 'fox');
        stable.pet = 'fox';
        return 'Cáo trúc';
      });
      shore.handle({ op: 'join', seats: [{ ...(await db.lookup(token)), connected: true, epoch: id }] });
      Object.assign(shore.zone.people.get(id)!, places.ferry, { petTicks: ticks[ids.length] });
      ids.push(id);
    }
    const cancelled = randomUUID();
    shore.ask({ op: 'freeze', ticket: cancelled, ids });
    shore.handle({ op: 'release', ticket: cancelled, committed: false });
    expect(ids.map((id) => shore.zone.people.get(id)!.petTicks)).toEqual(ticks);

    const ticket = randomUUID();
    const seats = shore.ask({ op: 'freeze', ticket, ids });
    const trip = { ticket, seats, from: 'shore' as const, to: 'lake' as const, expires: Date.now() + 15000 };
    const accounts = await db.reserve(trip);
    lake.ask({ op: 'stage', trip, accounts });
    expect(lake.zone.people.size).toBe(0);
    const changed = accounts.find((a) => a.id === ids[2])!;
    await db.command(changed.id, 'switch', 'test', changed.hero.version, (h) => {
      animals(h)!.pet = 'bird';
      return 'Đổi bạn đường';
    });
    await db.transfer(ticket);
    const landed = (await db.resolveCrossing(ticket))!.map((a) => ({ ...a, connected: true, epoch: a.id }));
    shore.handle({ op: 'release', ticket, committed: true });
    lake.handle({ op: 'join', ticket, seats: landed });
    const z = lake.zone;
    expect(ids.map((id) => z.people.get(id)!.petTicks)).toEqual([300 * HZ, 77 * HZ, 0]);
    expect(animals(z.people.get(ids[0])!.hero)!.trips.fox).toBe(0);
    const p = z.people.get(ids[0])!;
    z.mobs.clear();
    p.auto = false;
    for (let i = 0; i < 2; ++i) {
      const m = z.spawn('husk', offset(p, 0, 1.5));
      Object.assign(m, { hp: 1, max: 1, next: Infinity });
      for (let t = 0; t < 3 * HZ && m.hp; ++t) {
        p.lastInput = p.lastActive = z.t;
        p.input = { ...neutral(), keys: key.slash };
        z.step();
      }
      expect(m.hp).toBe(0);
    }
    const earned = z.settlements.flatMap((e) => e.grants[p.id]?.pet ?? []);
    expect(earned).toEqual(['fox']);
    lake.handle({ op: 'remove', id: p.id });
    lake.handle({ op: 'join', seats: landed.filter((a) => a.id === p.id) });
    expect(z.people.get(p.id)!.petTicks).toBe(0);
  }),
);
/** A region with riders on the road beside the dock. */
function stables() {
  const region = new Region({ area: 'shore', limit: 4, saved: null }, () => {});
  region.handle({
    op: 'join',
    seats: ['a', 'b'].map((id) => {
      const h = owner('horse');
      h.quests.push('ferry', 'warden');
      return { id, hero: h, receipt: '', place: initial(), epoch: id, connected: true };
    }),
  });
  const act = (id: string, arg: string, party?: string[]) =>
    region.handle({ op: 'action', id, party, request: { op: 'action', epoch: id, seq: 1, version: 0, id: 'r', arg } });
  const rider = (id: string) => region.zone.people.get(id) ?? region.rooms.zone(id).people.get(id)!;
  const mount = (id: string) => {
    act(id, 'ride');
    expect(rider(id).mounted, id + ' rides').toBe(true);
  };
  return { region, act, rider, mount };
}
it('leaves the mount when hit, on a lost connection, for the ferry and at the door of a dungeon', () => {
  const { region, act, rider, mount } = stables(),
    z = region.zone;
  mount('a');
  mount('b');
  const p = rider('a');
  Object.assign(p, camps[0], { auto: false });
  let rode = true;
  for (let i = 0; i < 20 * HZ && p.hp === p.max; i++) {
    rode = p.mounted;
    z.step();
  }
  expect(p.hp).toBeLessThan(p.max);
  expect([rode, p.mounted]).toEqual([true, false]);
  expect(rider('b').mounted).toBe(true);
  act('a', 'ride');
  expect(p.mounted, 'in a fight').toBe(false);

  region.handle({ op: 'presence', id: 'b', epoch: 'b', connected: false });
  expect(rider('b').mounted).toBe(false);
  region.handle({ op: 'presence', id: 'b', epoch: 'b', connected: true });
  expect(rider('b').mounted, 'after coming back').toBe(false);

  Object.assign(rider('b'), places.ferry);
  mount('b');
  const b = rider('b');
  region.ask({ op: 'freeze', ids: ['b'], ticket: 't' });
  expect(b.mounted).toBe(false);
  region.handle({ op: 'release', ticket: 't', committed: false });
  expect(rider('b').mounted, 'after a crossing that failed').toBe(false);

  Object.assign(p, origin, { hp: p.max, combat: 0, immune: 0, free: 0, until: 0 });
  Object.assign(b, origin);
  mount('b');
  act('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  act('b', 'run:ready');
  expect(b.mounted, 'while the group gathers').toBe(true);
  act('a', 'run:ready');
  expect(region.zone.people.size).toBe(0);
  expect(region.rooms.zone('b').people.get('b')!.mounted).toBe(false);
  expect(b.mounted, 'the body that waits outside').toBe(false);
});
it('stops a rider at closed ice, off the pass and at the bamboo bridge just like someone on foot', () => {
  const travel = (area: 'shore' | 'lake', winter: boolean, from: Point, to: Point, mounted: boolean) => {
    const z = new Zone(area, 'road'),
      p = z.join('u', owner('deer'), from);
    z.winter = winter;
    for (const m of z.mobs.values()) m.next = Infinity;
    Object.assign(p, { session: true, auto: false, mounted });
    const length = distance(from, to),
      off: Point[] = [];
    for (let i = 0; i < 9 * HZ; i++) {
      p.input = { x: (to.x - from.x) / length, z: (to.z - from.z) / length, keys: 0 };
      p.lastInput = z.t;
      const rode = p.mounted;
      z.step();
      if (rode && !p.mounted) off.push({ x: p.x, z: p.z });
    }
    return { p, off };
  };
  const ice = lakePlaces.ice.x,
    pass = lakePlaces.crossing.x;
  for (const [winter, x] of [[true, ice], [false, 0]] as const) {
    const ride = travel('lake', winter, pt(x, 4), pt(x, -40), true),
      walk = travel('lake', winter, pt(x, 4), pt(x, -40), false);
    expect(ride.p.z).toBe(-9);
    expect(walk.p.z).toBe(-9);
    expect(ride.p.mounted).toBe(false);
  }
  // The stone bridge stays open in the warm season, but the animal does not set foot on it.
  const across = travel('lake', false, pt(pass, 4), pt(pass, -40), true);
  expect(across.p.z).toBeLessThan(-25);
  expect(across.off[0].z).toBeGreaterThan(-9);
  const bridge = travel('shore', true, camps[8], places.bridge, true);
  expect(bridge.off).toHaveLength(1);
  expect(distance(bridge.off[0], places.bridge)).toBeGreaterThan(5);
});
it('draws animals within 24 m and drops the small ones first on a busy server', () => {
  const z = new Zone('shore', 'crowd'),
    p = z.join('me', owner('horse', 'bird'), origin);
  const herd = (limited = false) =>
    new Interest().frame(z, p, 1, limited).animals?.map(([id, mount, pet]) => [id, mount, pet].join(' '));
  p.mounted = true;
  const near = z.join('near', owner('deer', 'fox'), offset(origin, 0, 23.9));
  z.join('far', owner('deer', 'fox'), offset(origin, 1, 24.1));
  near.mounted = z.people.get('far')!.mounted = true;
  expect(herd()).toEqual(['me horse bird', 'near deer fox']);
  expect(herd(true)).toEqual(['me horse ', 'near deer ']);
  near.mounted = p.mounted = false;
  expect(herd()).toEqual(['me  bird', 'near  fox']);
  expect(herd(true)).toBeUndefined();
  // Everybody is still there. Only the animals are left out.
  expect(new Interest().frame(z, p, 1, true).actors.filter((a) => ['near', 'far'].includes(a[0]))).toHaveLength(2);
});
