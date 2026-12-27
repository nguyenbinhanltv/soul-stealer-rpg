import { afterEach, it, expect, vi } from 'vitest';
import { beginHunt, directHunt, huntView, stopHunt } from '../../server/world/autoHunt';
import { initial } from '../../server/world/store';
import { Region } from '../../server/world/region';
import { freshHero, grant, pouchSize } from '../../src/world/build';
import { budget, parseHunt, huntCredit, recordHunt } from '../../src/world/expedition';
import { features, unlock } from '../../src/world/journey';
import { lot } from '../../src/world/workshop';
import { camps, distance, origin } from '../../src/world/shore';
import { Zone, type Settlement } from '../../src/world/zone';
import { HZ, key, type Frame } from '../../src/world/protocol';
import { resolveHits, type Contribution } from '../../src/world/hits';
afterEach(() => vi.unstubAllGlobals());
const args = 'trip:20:40:12:1:1:reed:1:0,1';
function setup() {
  const h = freshHero('Lan');
  unlock(h, [...features], 0);
  h.linked = true;
  h.journey!.story.choices.push(0);
  const log = h.journey!.hunt!;
  log.known.push(0, 1, 5, 6);
  const z = new Zone('shore', 'a'),
    p = z.join('a', h);
  return { h, z, p, log };
}
it('requires a linked account, a completed hand lesson and one to three unique known regular camps', () => {
  const { h } = setup();
  expect(parseHunt(h, args, 0).route).toEqual([0, 1]);
  for (const bad of ['0,0', '0,2', '0,5', '0,1,6,3', '0,9', '0,1:1', '1,6', '-1'])
    expect(() => parseHunt(h, args.replace('0,1', bad), 0)).toThrow();
  h.linked = undefined;
  expect(() => parseHunt(h, args, 0)).toThrow();
  h.linked = true;
  h.journey!.story.choices = [];
  expect(() => parseHunt(h, args, 0)).toThrow();
});
it('pays 3/5 only, consumes excess without banking and preserves 60s/24h budgets after reloading', () => {
  const { h, log } = setup();
  const pay = (t: number, n: number) => {
    for (let i = 0; i < n; i++)
      huntCredit(
        h,
        { source: String(i), automatic: { run: 'r', seconds: 1 }, watch: 'east', kind: 'mob', family: 'pierce', camp: 0 },
        t,
        () => 1,
      );
  };
  h.quests.push('bamboo');
  pay(0, 5);
  expect(h.xp).toBe(3);
  expect(h.quests).toEqual(['bamboo']);
  pay(1, 96);
  expect(h.xp).toBe(9);
  expect(log.fraction).toBe(3);
  pay(59999, 4);
  expect(log.fraction).toBe(0);
  expect(h.xp).toBe(9);
  pay(60000, 5);
  expect(h.xp).toBe(12);
  for (let i = 2; i <= 41; i++) pay(i * 60000, 15);
  expect(h.xp).toBe(360);
  expect(h.mastery.pierce).toBe(360);
  expect(budget(structuredClone(log), 86399999).day).toBe(0);
  pay(86400000, 15);
  expect(h.xp).toBe(363);
  expect(log.reports[0].xp).toBe(363);
});
it('limits bound material lots by actual active time and closes a report once', () => {
  const { h } = setup();
  const g = (seconds: number, now = seconds * 1000, reason?: string) =>
    recordHunt(h, { id: 'a', run: 'r', seconds, gather: 'reed', waits: 3, passed: 0, reason }, now);
  g(299);
  g(300);
  g(300);
  g(600, 599999);
  expect(lot(h.journey!.bench!, 'reed')).toEqual({ free: 0, bound: 1 });
  for (let n = 2; n < 11; n++) g(300 * n);
  expect(lot(h.journey!.bench!, 'reed').bound).toBe(8);
  g(3600, 3600000, 'Đã dừng');
  g(86500);
  expect(lot(h.journey!.bench!, 'reed').bound).toBe(8);
});
it('keeps individual provenance after manual takeover and a missile landing late', () => {
  const { z, p, h } = setup();
  Object.assign(p, camps[0]);
  const second = z.join('b', structuredClone(h), origin);
  beginHunt(z, p, args);
  directHunt(z, p);
  const run = p.trip!.run;
  z.step();
  expect(z.flying.length).toBeGreaterThan(0);
  stopHunt(z, p, 'Đã dừng');
  p.auto = false;
  for (let i = 0; i < 20; i++) z.step();
  const automatic =
    [...z.mobs.values()].some((m) => m.credit.a?.automatic?.run === run) ||
    z.settlements.some((e) => e.grants.a?.automatic?.run === run);
  expect(automatic).toBe(true);
  const credits: Record<string, Contribution> = {};
  second.lastActive = p.lastActive = 10;
  resolveHits(
    99,
    [
      { from: p, power: 20, automatic: { run, seconds: 1 } },
      { from: second, power: 18 },
    ],
    credits,
    10,
  );
  resolveHits(60, [{ from: p, power: 60 }], credits, 11);
  expect(credits.a.automatic?.run).toBe(run);
  expect(credits.b.automatic).toBeUndefined();
});
it('walks, fights without guarding, withdraws to heal and loops on the ordinary simulation', () => {
  const { z, p } = setup();
  p.auto = false;
  beginHunt(z, p, args);
  const advance = (n: number) => {
    for (let i = 0; i < n && p.trip; i++) {
      p.lastInput = z.t;
      directHunt(z, p);
      z.step();
      if (p.guard >= 0) throw Error('parried');
    }
  };
  advance(14 * HZ);
  expect(z.settlements.some((e) => e.grants.a?.automatic)).toBe(true);
  expect(p.trip).toBeTruthy();
  p.hp = 45;
  advance(1);
  expect(p.trip?.why).toBe('Cần hồi phục');
  for (let i = 0; i < 25 * HZ && p.trip?.why; i++) advance(1);
  expect(p.hp).toBe(p.max);
  expect(distance(p, origin)).toBeLessThan(4);
  expect(p.trip?.why).toBe('');
  p.trip!.end = z.t;
  advance(2);
  expect(p.trip).toBeUndefined();
  expect(p.auto).toBe(false);
});
/** Hunt on until the trip ends or the time is up. Whatever is paid on the way is booked at once, as the store does. */
function wander({ z, p, h }: ReturnType<typeof setup>, seconds: number) {
  const notes: string[] = [];
  for (let i = 0; i < seconds * HZ && p.trip; i++) {
    p.lastInput = z.t;
    directHunt(z, p);
    z.step();
    for (const e of z.settlements.splice(0)) if (e.hunt) notes.push(recordHunt(h, e.hunt, (z.t * 1000) / HZ));
  }
  return notes.filter(Boolean);
}
it('makes one whole trip: hunts, gathers after five minutes and walks home with what it wanted', () => {
  const w = setup();
  beginHunt(w.z, w.p, 'trip:20:40:12:1:1:reed:1:0');
  const notes = wander(w, 400);
  expect(notes).toEqual(['Đốt trúc · +1 khóa', expect.stringMatching(/^Tự săn · Đủ vật liệu/)]);
  expect(lot(w.h.journey!.bench!, 'reed')).toEqual({ free: 0, bound: 1 });
  expect(w.log.reports).toHaveLength(1);
  expect(w.log.reports[0]).toMatchObject({ gather: 'reed', amount: 1, reason: 'Đủ vật liệu' });
  expect(w.log.reports[0].seconds).toBeGreaterThanOrEqual(300);
  expect(distance(w.p, origin)).toBeLessThan(4);
});
it('comes home when the pouch is full or a quiet camp stays empty for half a minute', () => {
  const full = setup();
  Object.assign(full.p, camps[0]);
  beginHunt(full.z, full.p, 'trip:20:40:12:1:1:none:0:0');
  wander(full, 2);
  full.h.bag!.pouch = Array.from({ length: pouchSize }, (_, i) => ({ source: String(i), pattern: 0 }));
  expect(wander(full, 40)).toEqual([expect.stringContaining('Đầy túi')]);
  expect(distance(full.p, origin)).toBeLessThan(4);

  const deserted = (loop: number) => {
    const w = setup();
    Object.assign(w.p, camps[0]);
    for (const m of w.z.mobs.values()) Object.assign(m, { hp: 0, respawn: Infinity });
    beginHunt(w.z, w.p, 'trip:20:40:12:1:' + loop + ':none:0:0');
    wander(w, 29);
    expect(w.p.trip!.why).toBe('');
    return { ...w, notes: wander(w, 25) };
  };
  expect(deserted(0).notes).toEqual([expect.stringContaining('Hết mục tiêu')]);
  // With a loop it starts over from the dock instead.
  const again = deserted(1);
  expect(again.notes).toEqual([]);
  expect(again.p.trip).toMatchObject({ why: '', index: 0 });
});
it('leaves an enemy that a manual player fights or stands beside', () => {
  const at = (other: { x: number; z: number }) => {
    const w = setup(),
      b = w.z.join('b', structuredClone(w.h), other);
    Object.assign(w.p, camps[0]);
    beginHunt(w.z, w.p, args);
    w.p.lastInput = w.z.t;
    return { ...w, b, mobs: [...w.z.mobs.values()].filter((m) => distance(m, camps[0]) < 4) };
  };
  const nearest = at(origin);
  directHunt(nearest.z, nearest.p);
  const first = nearest.p.trip!.target;
  expect(nearest.mobs.map((m) => m.id)).toContain(first);
  // A stranger far away has already hit the one it would have taken.
  const hit = at(origin);
  hit.z.mobs.get(first)!.credit.b = { last: 0, damage: 9, defended: false };
  directHunt(hit.z, hit.p);
  expect(hit.p.trip!.target).not.toBe(first);
  expect(hit.mobs.map((m) => m.id)).toContain(hit.p.trip!.target);
  // Somebody playing by hand at this camp has all of it, and the trip passes on to the next one.
  const beside = at({ x: camps[0].x + 3, z: camps[0].z });
  directHunt(beside.z, beside.p);
  expect(beside.mobs.map((m) => m.id)).not.toContain(beside.p.trip!.target);
  expect(beside.p.trip!.index).toBe(1);
  // A fight of its own is not given up because somebody walks by.
  const mine = at({ x: camps[0].x + 3, z: camps[0].z });
  mine.z.mobs.get(first)!.credit.a = { last: 0, damage: 9, defended: false };
  directHunt(mine.z, mine.p);
  expect(mine.p.trip!.target).toBe(first);
});
it('hands the sword back at once in every state of a trip and never takes it again', () => {
  const states = {
    home: (p: ReturnType<typeof setup>['p']) => Object.assign(p, camps[0], { hp: 20 }),
    heal: (p: ReturnType<typeof setup>['p'], t: number) => {
      Object.assign(p, origin, { hp: 20, combat: t + 5 * HZ });
      p.trip!.why = 'Cần hồi phục';
    },
    wait: (p: ReturnType<typeof setup>['p'], t: number) => {
      Object.assign(p, camps[0]);
      Object.assign(p.trip!, { empty: t, retry: t + 40 });
    },
    save: (p: ReturnType<typeof setup>['p']) => Object.assign(p, camps[0]),
  };
  for (const [state, enter] of Object.entries(states))
    for (const auto of [true, false]) {
      const { h } = setup();
      const region = new Region({ area: 'shore', limit: 2, saved: null }, () => {});
      const seat = { id: 'a', hero: h, receipt: '', place: { ...initial(), auto }, epoch: '1', connected: true };
      region.handle({ op: 'join', seats: [seat] });
      const z = region.zone,
        p = z.people.get('a')!;
      const move = (x: number) => region.handle({ op: 'input', id: 'a', seq: 1, data: { x, z: 0, keys: 0 } });
      beginHunt(z, p, args);
      enter(p, z.t);
      if (state === 'save') z.settlements.push({ grants: {}, gate: structuredClone(z.gate) });
      move(0);
      region.step();
      expect(p.trip, state).toBeTruthy();
      if (state === 'home') expect([p.trip!.why, p.input.z !== 0]).toEqual(['Cần hồi phục', true]);
      if (state === 'heal') expect([p.trip!.why, p.input.x, p.input.z]).toEqual(['Cần hồi phục', 0, 0]);
      if (state === 'wait') expect([p.trip!.waits, p.trip!.target]).toEqual([1, '']);
      move(1);
      expect(p.trip, state).toBeUndefined();
      region.handle({ op: 'settled' });
      for (let i = 0; i < 2 * HZ; i++) {
        move(0);
        region.step();
      }
      expect([p.trip, p.auto], state).toEqual([undefined, auto]);
    }
});
/** One hunter at a camp of a live region. `talk` is the browser that sends its input 20 times a second. */
function hunting() {
  const { h } = setup();
  const settled: Settlement[] = [];
  const region = new Region({ area: 'shore', limit: 2, saved: null }, (e) => {
    if (e.op === 'persist') settled.push(...e.events);
  });
  const seat = { id: 'a', hero: h, receipt: '', place: initial(), epoch: '1', connected: true };
  region.handle({ op: 'join', seats: [seat] });
  const z = region.zone,
    p = z.people.get('a')!;
  const run = (ticks: number, talk: boolean) => {
    for (let i = 0; i < ticks && p.trip; i++) {
      if (talk && i % 3 === 0) region.handle({ op: 'input', id: 'a', seq: 1, data: { x: 0, z: 0, keys: 0 } });
      region.step();
      region.handle({ op: 'settled' });
    }
  };
  Object.assign(p, camps[0]);
  beginHunt(z, p, args);
  return { region, settled, z, p, run };
}
it('stands still through a short silence of the browser and goes on, and ends after five seconds of it', () => {
  // A quarter of a second is ordinary jitter, and the fight does not even pause.
  const jitter = hunting();
  jitter.run(2 * HZ, true);
  // The last word came three ticks before the end of that run.
  jitter.run(12, false);
  expect(jitter.p.trip!.target).not.toBe('');
  expect(huntView(jitter.z, jitter.p)!.state).toBe('đánh');

  const w = hunting(),
    { z, p, settled } = w;
  w.run(2 * HZ, true);
  const trip = p.trip!,
    left = trip.end - z.t,
    gather = trip.gatherAt - z.t;
  w.run(17, false);
  const still = { x: p.x, z: p.z };
  const damage = () => [...z.mobs.values()].reduce((n, m) => n + (m.credit.a?.damage ?? 0), 0);
  // Blades that were already in the air may land. Nothing is thrown or cut after them.
  w.run(40, false);
  const [dealt, paid] = [damage(), settled.length];
  w.run(2 * HZ - 57, false);
  expect(p.trip).toBe(trip);
  expect([p.x, p.z]).toEqual([still.x, still.z]);
  expect([trip.target, p.hitAt, damage() <= dealt, settled.length]).toEqual(['', 0, true, paid]);
  expect(z.flying.filter((b) => b.owner === 'a')).toEqual([]);
  expect(huntView(z, p)).toMatchObject({ state: 'chờ', camp: 0 });
  // Of these two seconds the trip has only counted the first quarter.
  expect(left - (trip.end - z.t)).toBeLessThanOrEqual(17);
  expect(gather - (trip.gatherAt - z.t)).toBe(left - (trip.end - z.t));
  const { start } = trip;
  w.run(6, true);
  expect(trip.target).not.toBe('');
  w.run(4 * HZ, true);
  expect(p.trip).toBe(trip);
  expect(trip.start).toBe(start);
  expect(damage() > dealt || settled.length > paid).toBe(true);

  w.run(6 * HZ, false);
  expect(p.trip).toBeUndefined();
  w.region.handle({ op: 'input', id: 'a', seq: 1, data: { x: 0, z: 0, keys: 0 } });
  w.region.step();
  expect(settled.flatMap((e) => (e.hunt ? [e.hunt.reason] : []))).toEqual(['Mất liên lạc']);
  expect(p.trip).toBeUndefined();
});
it('takes no material nearer while the browser is silent, and gives the sword back at once in the middle of it', () => {
  const w = hunting(),
    { z, p, region } = w;
  w.run(HZ, true);
  // Four seconds before the gathering is due the browser falls silent for four and a half.
  p.trip!.gatherAt = z.t + 4 * HZ;
  p.trip!.start = z.t - 296 * HZ;
  w.run(4.5 * HZ, false);
  w.run(3 * HZ, true);
  expect(w.settled.filter((e) => e.hunt?.gather)).toEqual([]);
  p.hp = p.max;
  w.run(2 * HZ, true);
  expect(w.settled.filter((e) => e.hunt?.gather)).toHaveLength(1);
  w.run(2 * HZ, false);
  expect(p.trip).toBeTruthy();
  region.handle({ op: 'input', id: 'a', seq: 1, data: { x: 1, z: 0, keys: 0 } });
  expect(p.trip).toBeUndefined();
  const other = hunting();
  other.run(2 * HZ, false);
  other.region.handle({ op: 'presence', id: 'a', epoch: '2', connected: true });
  expect(other.p.trip).toBeUndefined();
});
it('cancels on keys, loss of heartbeat or change of owner without resuming', () => {
  const { h } = setup();
  const region = new Region({ area: 'shore', limit: 2, saved: null }, () => {});
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place: initial(), epoch: '1', connected: true }] });
  const z = region.zone,
    p = z.people.get('a')!;
  beginHunt(z, p, args);
  region.step();
  region.handle({ op: 'input', id: 'a', seq: 2, data: { x: 0, z: 0, keys: key.dash } });
  expect(p.trip).toBeUndefined();
  expect(p.input.keys).toBe(key.dash);
  beginHunt(z, p, args);
  for (let i = 0; i < 5 * HZ + 2; i++) region.step();
  expect(p.trip).toBeUndefined();
  beginHunt(z, p, args);
  region.handle({ op: 'presence', id: 'a', epoch: '2', connected: true });
  expect(p.trip).toBeUndefined();
});
it('ends a trip when a page is opened, and not when the window loses the focus or is hidden', async () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', page);
  const { WorldApp } = await import('../../src/engine/WorldApp');
  const app = new WorldApp(
      new EventTarget() as HTMLElement,
      () => {},
      () => {},
      () => {},
    ),
    sent: string[] = [];
  Object.assign(app.link, {
    action: (arg: string) => sent.push(arg),
    input: ({ x, z, keys }: { x: number; z: number; keys: number }) => sent.push([x, z, keys].join()),
  });
  const inner = app as unknown as { release(): void; hidden: boolean; updateControls(): void };
  const after = (frame: object, act: () => void) => {
    app.menu = false;
    app.link.frame = frame as Frame;
    sent.length = 0;
    act();
    return sent.slice();
  };
  // The listener of the window for a lost focus.
  const blur = () => inner.release();
  const hide = () => {
    inner.hidden = true;
    inner.updateControls();
    inner.hidden = false;
    inner.updateControls();
  };
  const trip = { trip: { camp: 0, seconds: 9, state: 'đánh' } },
    walk = { walking: 'forge' };
  expect(after(trip, blur)).toEqual(['0,0,0']);
  expect(after(trip, hide)).toEqual(['0,0,0', '0,0,0']);
  expect(after(trip, () => (app.menu = true))).toEqual(['halt', '0,0,0']);
  expect(after(walk, blur)).toEqual(['halt', '0,0,0']);
  expect(after(walk, hide)[0]).toBe('halt');
  expect(after({}, blur)).toEqual(['0,0,0']);
});
/** Twenty minutes on these camps with the live rules: so many hands, then so many trips, each with a hero of its own.
 * Nothing here is random, so the same people always bring home the same. */
function shift(route: number[], hands: number, trips: number) {
  const z = new Zone('shore', 'shift');
  const people = Array.from({ length: hands + trips }, (_, i) => {
    const { h } = setup();
    h.journey!.hunt!.known = [0, 1, 3, 4, 6, 7, 8];
    return z.join(String(i), h);
  });
  const kills = people.map(() => 0);
  const regular = () =>
    [...z.mobs.values()].filter(
      (m) => ['husk', 'wisp'].includes(m.kind) && !m.child && route.some((i) => distance(m.home, camps[i]) < 8),
    );
  while (z.t < 20 * 60 * HZ) {
    for (const [i, p] of people.entries()) {
      p.lastInput = z.t;
      if (i >= hands) {
        // Whoever has come home sets out again at once.
        if (!p.trip && p.combat <= z.t) beginHunt(z, p, 'trip:20:40:12:1:1:none:0:' + route.join(','));
        directHunt(z, p);
        continue;
      }
      // The map shows which camps are awake and which comes back first. A careful player goes there and guards.
      const all = regular(),
        [foe] = all.filter((m) => z.visible(m)).sort((a, b) => distance(a, p) - distance(b, p)),
        [next] = all.sort((a, b) => a.respawn - b.respawn);
      const to = foe ?? camps.find((c) => distance(c, next.home) < 8)!,
        d = distance(p, to),
        run = d > (foe ? 1.8 : 0.5);
      const blow = [...z.mobs.values()].some((m) => m.warn > z.t && m.warn - z.t <= 6 && distance(m, p) < 6);
      p.input = {
        x: run ? (to.x - p.x) / d : 0,
        z: run ? (to.z - p.z) / d : 0,
        keys: blow ? key.slash : foe && d < 13 && p.cast <= z.t ? key.cast : 0,
      };
    }
    z.step();
    z.events.length = 0;
    const now = (z.t * 1000) / HZ;
    for (const e of z.settlements.splice(0)) {
      if (e.hunt) recordHunt(people[+e.hunt.id].hero, e.hunt, now);
      for (const [id, r] of Object.entries(e.grants)) {
        kills[+id]++;
        if (r.automatic) huntCredit(people[+id].hero, r, now, () => 1);
        else grant(people[+id].hero, r, () => 1);
      }
    }
  }
  return { kills, xp: people.map((p) => p.hero.xp) };
}
it('earns about half of what a hand earns, and takes next to nothing from a hand on the same camps', () => {
  // Two camps beside each other and a round of three. docs/mmorpg/expansion-balance.md, section 4.
  for (const route of [
    [0, 1],
    [0, 1, 4],
  ]) {
    const hand = shift(route, 1, 0),
      trip = shift(route, 0, 1),
      both = shift(route, 1, 1);
    expect(hand.kills[0], 'hand on ' + route).toBeGreaterThan(100);
    expect(hand.xp).toEqual(hand.kills);
    const share = trip.xp[0] / hand.xp[0];
    expect(share, 'share on ' + route).toBeGreaterThanOrEqual(0.45);
    expect(share, 'share on ' + route).toBeLessThanOrEqual(0.65);
    expect(both.kills[0] / hand.kills[0], 'beside a trip on ' + route).toBeGreaterThanOrEqual(0.9);
  }
}, 60_000);
it('leaves a camp to whoever fights there by hand until its enemies have come back', () => {
  const w = setup(),
    { z, p } = w,
    b = z.join('b', structuredClone(w.h), camps[0]);
  Object.assign(p, camps[0]);
  beginHunt(z, p, 'trip:20:40:12:1:1:none:0:0');
  const look = () => {
    p.lastInput = z.t;
    // Each look is a trip that has only just come to this camp.
    Object.assign(p.trip!, { target: '', empty: 0, retry: 0 });
    directHunt(z, p);
    return p.trip!.target;
  };
  b.combat = z.t + HZ;
  expect(look()).toBe('');
  // The other one walks home. A minute later the camp is still theirs, and after a whole round it is free.
  Object.assign(b, origin);
  z.t += 60 * HZ;
  expect(look()).toBe('');
  z.t += 15 * HZ;
  expect(look()).not.toBe('');
  // Somebody who only walks past takes no camp.
  Object.assign(b, camps[0], { combat: 0 });
  expect(look()).toBe('');
  Object.assign(b, origin);
  expect(look()).not.toBe('');
});

import { isolated } from './isolated';
it.skipIf(!process.env.WORLD_TEST_DB)(
  'persists manual discovery, mixed drop budgets, bound lots and the summary exactly once',
  () =>
    isolated(async (current, reopen, admin) => {
      const t = await current().create('Lạc'),
        { id } = await current().lookup(t);
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.linked = true;
        return 'seed';
      });
      const payout = (source: string, auto = true) => ({
        grants: { [id]: { source, kind: 'mob' as const, camp: 0, automatic: auto ? { run: 'r', seconds: 2 } : undefined } },
      });
      const hunt = { id, run: 'r', seconds: 300, waits: 3, passed: 1 };
      const events = [
        payout('old', false),
        payout('z'),
        payout('z2'),
        { grants: {}, hunt: { ...hunt, gather: 'reed' as const } },
        { grants: {}, hunt: { ...hunt, reason: 'Đã dừng' } },
      ];
      await current().persist(events, 5, []);
      await reopen();
      await current().persist(events, 7, []);
      const h = (await current().lookup(t)).hero;
      expect(h.xp).toBe(2);
      expect(h.journey!.hunt).toMatchObject({
        known: [0],
        fraction: 1,
        reports: [{ xp: 1, kills: 2, amount: 1, reason: 'Đã dừng' }],
      });
      expect(lot(h.journey!.bench!, 'reed').bound).toBe(1);
      const rows = await admin.query("select inventory from world_receipt where source='hunt/r/300'");
      expect(rows.rows[0].inventory.supply.reed.bound).toBe(1);
    }),
);
