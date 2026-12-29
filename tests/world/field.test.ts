import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { onRoad } from '../../src/world/animals';
import { current, freshHero, resolveHero, type Hero } from '../../src/world/build';
import { applyField, features, unlock, wantsField, type FieldEvent } from '../../src/world/journey';
import { combatMarks, doors } from '../../src/world/progression';
import { ringCenter } from '../../src/world/versus';
import { nearestMark, startWalk, steer, type Terrain } from '../../src/world/navigation';
import { HZ, key, pack } from '../../src/world/protocol';
import {
  bruteCamp,
  camps,
  distance,
  marks,
  move,
  offset,
  origin,
  toward,
  trees,
  underBamboo,
  winterCamps,
} from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { spoken } from './spoken';

type Fighter = ReturnType<Zone['join']>;

const student = (name: string, change: (h: Hero) => void = () => {}) => {
  const h = freshHero(name);
  h.rootKnown = true;
  unlock(h, [...features], 0);
  change(h);
  return h;
};
function enter(z: Zone, name: string, at: { x: number; z: number }, change?: (h: Hero) => void) {
  const p = z.join(name, student(name, change), at);
  p.auto = false;
  p.session = true;
  return p;
}
const act = (z: Zone, p: Fighter, keys = 0, x = 0, dz = 0) => {
  p.input = { x, z: dz, keys };
  p.lastInput = z.t;
};
const deeds = (z: Zone) => z.settlements.flatMap((s) => s.field ?? []);
const told = (z: Zone) => deeds(z).map((e) => e.id + ':' + e.kind);

/** A brute strikes at somebody standing behind a bamboo, which then falls on the camp. */
function lured({ hit = true, leave = true } = {}) {
  const z = new Zone('shore', 'forest'),
    camp = [...z.mobs.values()].filter((m) => distance(camps[bruteCamp], m.home) < 4),
    brute = camp.find((m) => m.kind === 'brute')!,
    tree = trees.find((t) => distance(brute, t) < 3)!,
    stalk = z.stalks[trees.indexOf(tree)],
    ahead = toward(brute, tree),
    aside = ahead + Math.PI / 2;
  for (const m of camp) if (m !== brute) m.until = 10 * HZ;
  // Two people with different stories stand in one camp. Only the one the blow follows has done anything.
  const bait = enter(z, 'An', offset(tree, ahead, 0.4), (h) => (h.journey!.story.choices = [0]));
  const other = enter(z, 'Binh', offset(tree, aside, 5), (h) => (h.journey!.story.choices = [1]));
  for (let run = false; !stalk.lands && z.t < 8 * HZ;) {
    run ||= leave && !!brute.warn && brute.warn - z.t <= 6;
    act(z, bait, run ? key.dash : 0, run ? Math.sin(aside) : 0, run ? Math.cos(aside) : 0);
    act(z, other);
    z.step();
  }
  expect(stalk.guided).toBe('An');
  const { lands } = stalk;
  while (z.t <= lands) {
    if (hit) Object.assign(camp[0], offset(tree, stalk.angle, 5));
    else for (const m of z.mobs.values()) Object.assign(m, { x: 100, z: 90 });
    const under = leave && underBamboo(tree, stalk.angle, bait);
    if (!leave) Object.assign(bait, offset(tree, stalk.angle, 4));
    act(z, bait, 0, under ? Math.sin(aside) : 0, under ? Math.cos(aside) : 0);
    act(z, other);
    z.step();
  }
  return z;
}
it('remembers a form done in the open by the landmark next to it, in the zone as in the book', () => {
  const h = student('An', (h) => {
    h.xp = 40000;
    h.journey!.book.passed = 1;
  });
  const [reply] = answered(HZ, (x) => Object.assign(x, structuredClone(h)));
  const z = new Zone('shore', 'reply'),
    brute = [...z.mobs.values()].find((m) => m.kind === 'brute')!;
  expect(reply.spot).toBe('shore/' + nearestMark('shore', offset(brute, 0, 2)));
  applyField(h, reply);
  expect(h.journey!.book.trials.rhythm).toMatchObject({ steps: ['field'], place: reply.spot });
  // Every landmark is nearest to itself, so the place that is kept always has a name.
  for (const area of ['shore', 'lake'] as const)
    for (const [id, m] of Object.entries(marks(area)))
      expect(distance(marks(area)[nearestMark(area, m)], m), area + '/' + id).toBe(0);
  // A deed settled by the release before names no place.
  applyField(h, { id: 'An', source: 'old', kind: 'reply' });
  expect(h.journey!.book.trials.rhythm.steps).toEqual(['field', 'field']);
  expect(h.journey!.book.trials.rhythm).not.toHaveProperty('place');
});
it('takes the animal from a rider who is killed and leaves the body as it would lie on foot', () => {
  const fall = (mounted: boolean) => {
    const z = new Zone('shore', 'ride'),
      brute = [...z.mobs.values()].find((m) => m.kind === 'brute')!,
      road = camps.flatMap((c) => Array.from({ length: 48 }, (_, i) => offset(c, i / 4, 12 + i / 4)));
    const at = road.find((q) => onRoad(q, 'shore', false) && distance(q, origin) > 40)!;
    z.mobs.clear();
    z.mobs.set(brute.id, brute);
    Object.assign(brute, { ...offset(at, 0, 2), home: { ...offset(at, 0, 2) }, next: 0 });
    const tame = (h: Hero) => Object.assign(h.journey!.stable!, { owned: ['horse'], mount: 'horse' });
    const p = enter(z, 'An', at, tame),
      friend = enter(z, 'Binh', offset(at, Math.PI, 14), tame);
    Object.assign(p, { mounted, hp: 1 });
    const eyes = new Interest();
    const herd = () => (eyes.frame(z, friend, 1).animals ?? []).map(([id]) => id);
    expect(herd()).toEqual(mounted ? ['An'] : []);
    for (let last = p.mounted; p.hp && z.t < 12 * HZ; last = p.mounted) {
      expect(last, 'rides until the blow').toBe(mounted);
      act(z, p);
      act(z, friend);
      z.step();
    }
    expect(p.hp).toBe(0);
    const body = () => [p.mounted, p.anim, p.dead, herd(), pack(p)];
    const seen = [body()];
    // A key held down on the ground changes nothing until the body rises.
    while (z.t < p.dead - 1) {
      act(z, p, key.dash, 1, 0);
      act(z, friend);
      z.step();
    }
    seen.push(body());
    return { seen, deaths: z.deaths };
  };
  const rider = fall(true);
  expect(rider.seen[0].slice(0, 2)).toEqual([false, 'death']);
  expect(rider.seen[1]).toEqual(rider.seen[0]);
  expect(rider).toEqual(fall(false));
  expect(rider.deaths).toBe(1);
});
it('credits a lured blow only to the one it followed, who got away and whose bamboo hit something', () => {
  expect(told(lured())).toEqual(['An:lure']);
  expect(told(lured({ hit: false }))).toEqual([]);
  expect(told(lured({ leave: false }))).toEqual([]);
});
it('credits a felled bamboo only to a hand that cut it and only while it hits', () => {
  const cut = ({ hand = true, hit = true, session = true, down = false } = {}) => {
    const z = new Zone('shore', 'cut'),
      i = bruteCamp * 3,
      tree = trees[i],
      stalk = z.stalks[i];
    const p = enter(z, 'An', offset(tree, 0, 1)),
      other = enter(z, 'Binh', offset(tree, 0.5, 1)),
      mob = [...z.mobs.values()].find((m) => m.kind === 'husk')!;
    for (const m of z.mobs.values()) m.until = 10 * HZ;
    p.face = Math.PI;
    p.auto = !hand;
    if (down) stalk.back = 60 * HZ;
    // Something to strike at, or the automatic sword would rest.
    if (!hand) Object.assign(mob, offset(tree, Math.PI, 2));
    while (!stalk.lands && z.t < 3 * HZ) {
      act(z, p, hand ? key.slash : 0);
      act(z, other);
      z.step();
    }
    if (down) expect(stalk.lands).toBeFalsy();
    else expect(stalk.lands).toBeGreaterThan(0);
    // The line may break while the bamboo is still falling.
    p.session = session;
    const { lands } = stalk;
    while (lands && z.t <= lands) {
      for (const m of z.mobs.values()) if (m !== mob || !hit) Object.assign(m, { x: 100, z: 90 });
      if (hit) Object.assign(mob, offset(tree, stalk.angle, 3));
      act(z, p);
      act(z, other);
      z.step();
    }
    return told(z);
  };
  expect(cut()).toEqual(['An:cut']);
  expect(cut({ hit: false })).toEqual([]);
  expect(cut({ hand: false })).toEqual([]);
  expect(cut({ session: false })).toEqual([]);
  // A bamboo that has not grown back yet falls for nobody.
  expect(cut({ down: true })).toEqual([]);
});

/** One guarded blow, then the flying swords after a pause. */
function answered(pause: number, change?: (h: Hero) => void, by: 'hand' | 'auto' = 'hand') {
  const z = new Zone('shore', 'reply'),
    brute = [...z.mobs.values()].find((m) => m.kind === 'brute')!;
  z.mobs.clear();
  z.mobs.set(brute.id, brute);
  Object.assign(brute, { hp: 9000, max: 9000, next: 0 });
  const p = enter(z, 'An', offset(brute, 0, 2), change);
  let guarded = 0;
  for (let i = 0; i < 12 * HZ && (!guarded || z.t < guarded + pause + HZ); i++) {
    let keys = 0;
    if (!guarded && brute.warn - z.t === 4) keys = key.slash;
    if (guarded && z.t === guarded + pause) keys = key.cast;
    act(z, p, keys);
    p.auto = by === 'auto' && !!guarded && z.t >= guarded + pause;
    z.step();
    if (z.events.splice(0).some((e) => e.type === 'parry' && e.amount === 1)) {
      guarded = z.t;
      brute.next = Infinity;
    }
  }
  expect(guarded).toBeGreaterThan(0);
  // Both flying swords may land. They carry one source, so the store takes them as one deed.
  const seen = deeds(z).filter((e) => e.kind === 'reply');
  return seen.filter((e, i) => seen.findIndex((x) => x.source === e.source) === i);
}
const rhythm = (h: Hero) => (h.journey!.book.passed = 1);
it('counts an answer to a guarded blow within four seconds, once and only when it is asked for', () => {
  expect(answered(HZ, rhythm)).toHaveLength(1);
  expect(answered(3 * HZ, rhythm)).toHaveLength(1);
  expect(answered(4 * HZ + 2, rhythm)).toEqual([]);
  // The first door has to be open before the second one can be practised.
  expect(answered(HZ)).toEqual([]);
});

/** A walk to the old shrine by the rules of the game, over the pass of the season. */
function cross(h: Hero, winter: boolean) {
  const z = new Zone('lake', winter ? 'winter' : 'thaw');
  z.mobs.clear();
  z.winter = winter;
  z.iceUntil = Infinity;
  const p = z.join('An', h, origin);
  p.auto = false;
  p.session = true;
  const t: Terrain = { area: 'lake', winter, iceOpen: true };
  const walk = startWalk(p, 'shrine', t, 0)!;
  for (let i = 0; i < 2000; i++) {
    const d = steer(p, walk, t, i);
    if (typeof d === 'string') break;
    act(z, p, 0, d.x, d.z);
    z.step();
  }
  expect(distance(p, marks('lake').shrine)).toBeLessThan(5);
  // Standing there or walking about gives nothing more.
  for (let i = 0; i < HZ; i++) {
    act(z, p, 0, Math.sin(i), Math.cos(i));
    z.step();
  }
  return deeds(z).filter((e) => e.kind === 'light');
}
it('passes the second and the third door by deeds alone, in their order', () => {
  const h = student('An', (h) => {
    h.xp = 110000;
    h.quests.push('ferry', 'lake');
    h.journey!.story.crossings = 1;
  });
  const book = h.journey!.book,
    steps = () => book.trials.return.steps.length;
  const deed = (kind: FieldEvent['kind'], n = 0): FieldEvent => ({ id: 'An', source: kind + n, kind });
  book.passed = 1;
  const [first] = answered(HZ, (x) => Object.assign(x.journey!.book, structuredClone(book)));
  applyField(h, first);
  expect(book.trials.rhythm.steps).toEqual(['field']);
  applyField(h, { ...first, source: 'again' });
  expect(book.trials.rhythm.steps).toEqual(['field', 'field']);
  book.passed = 2;
  // Whatever comes too early leaves the third door as it was.
  const early = (kind: FieldEvent['kind'], n: number) => {
    try {
      applyField(h, deed(kind, n));
    } catch {
      // Nothing else asked for it either.
    }
    return steps();
  };
  expect([early('reply', 1), early('light', 1)]).toEqual([0, 0]);
  // The first bamboo still belongs to the first door, which an old hero may have passed without one.
  expect(early('lure', 0)).toBe(0);
  expect(book.trials.bamboo.steps).toEqual(['field']);
  expect(early('lure', 2)).toBe(1);
  expect([early('lure', 3), early('light', 3)]).toEqual([1, 1]);
  expect(early('reply', 4)).toBe(2);
  for (const winter of [false, true]) {
    const walker = structuredClone(h),
      seen = cross(walker, winter);
    expect(seen).toHaveLength(1);
    expect(seen[0].winter).toBe(winter);
    applyField(walker, seen[0]);
    expect(walker.journey!.book.trials.return.steps).toEqual(['field', 'field', 'field']);
    expect(walker.xp).toBe(h.xp);
    expect(current(walker)).toEqual(current(h));
  }
});
it('marks a form of the dummy once it is done in a fight, in any order, and changes nothing else', () => {
  const h = student('An', (h) => {
    h.xp = 110000;
    h.journey!.book.passed = 3;
    for (const d of doors) h.journey!.book.trials[d.id].steps = d.hints.map(() => 'lesson' as const);
    // The jobs and the memories of the dock ask for nothing, so every answer below is about the doors.
    Object.assign(h.journey!.story, { trees: 2, crossings: 1 });
    Object.assign(h.journey!.heritage!.bamboo, { cut: true, lure: true, guard: true });
    Object.assign(h.journey!.heritage!.waters, { ice: true, bridge: true });
  });
  const book = h.journey!.book,
    marks = () => doors.map((d) => combatMarks(book, d.id)),
    before = structuredClone(h),
    strength = JSON.stringify(resolveHero(h));
  expect(marks()).toEqual([{ done: 0, need: 1 }, { done: 0, need: 2 }, { done: 0, need: 3 }]);
  const deed = (kind: FieldEvent['kind'], n: number): FieldEvent => ({ id: 'An', source: kind + n, kind });
  const did = (kind: FieldEvent['kind'], n: number) => applyField(h, deed(kind, n));
  // The last form of the last door comes first.
  expect(spoken(did('light', 0))).toBe('Trả kiếm · Thực chiến 1/3');
  const [reply] = answered(HZ, (x) => Object.assign(x, structuredClone(h)));
  expect(spoken(applyField(h, reply))).toBe('Giữ nhịp · Thực chiến 1/2');
  expect(spoken(did('reply', 1))).toBe('Giữ nhịp · Thực chiến 2/2');
  expect(spoken(did('reply', 2))).toBe('Trả kiếm · Thực chiến 2/3');
  expect(spoken(did('cut', 0))).toBe('Mượn lực · Thực chiến 1/1');
  expect(spoken(did('lure', 0))).toBe('Trả kiếm · Thực chiến 3/3');
  expect(marks()).toEqual([{ done: 1, need: 1 }, { done: 2, need: 2 }, { done: 3, need: 3 }]);
  // Every form is marked once, and then the deed is no longer even written down.
  expect(answered(HZ, (x) => Object.assign(x, structuredClone(h)))).toEqual([]);
  for (const kind of ['reply', 'light', 'cut', 'lure'] as const) {
    expect(wantsField(h, deed(kind, 9)), kind).toBe(false);
    expect(() => did(kind, 9), kind).toThrow();
  }
  // Only the marks are new. What the previous version reads is as it was.
  delete book.field;
  expect(h).toEqual(before);
  expect(JSON.stringify(resolveHero(h))).toBe(strength);
});
it('counts the marks an old book already has and never opens a door with a new one', () => {
  const h = student('An', (h) => {
    h.xp = 40000;
    h.journey!.book.passed = 1;
    h.journey!.book.trials.bamboo.steps = ['field'];
    h.journey!.book.trials.rhythm.steps = ['lesson'];
    Object.assign(h.journey!.story, { trees: 2, crossings: 1 });
  });
  const book = h.journey!.book;
  expect(book.field).toBeUndefined();
  expect(combatMarks(book, 'bamboo')).toEqual({ done: 1, need: 1 });
  expect(combatMarks(book, 'rhythm')).toEqual({ done: 0, need: 2 });
  // The form that is still open goes first. The mark of the one from the dummy waits for the next blow.
  const reply = (n: number) => applyField(h, { id: 'An', source: 'r' + n, kind: 'reply' });
  expect(spoken(reply(0))).toBe('Giữ nhịp · Đã qua bài · Thực chiến 1/2');
  expect(book.trials.rhythm.steps).toEqual(['lesson', 'field']);
  expect(spoken(reply(1))).toBe('Giữ nhịp · Thực chiến 2/2');
  expect(book.trials.rhythm.steps).toEqual(['lesson', 'field']);
  expect(book).toMatchObject({ passed: 1, field: { rhythm: [0] } });
  expect(() => reply(2)).toThrow();
});
it('keeps a walk out of the ring and away from camps that lie on neither end', () => {
  for (const t of [
    { area: 'shore', winter: false, iceOpen: true },
    { area: 'lake', winter: false, iceOpen: true },
    { area: 'lake', winter: true, iceOpen: true },
  ] as Terrain[]) {
    const all = Object.entries(marks(t.area)).filter(([id]) => id !== (t.winter ? 'crossing' : 'ice')),
      dens = t.area === 'shore' ? camps : winterCamps;
    for (const [from, start] of all)
      for (const [to, goal] of all) {
        if (from === to) continue;
        const pos = { ...start },
          walk = startWalk(pos, to, t, 0);
        if (!walk) continue;
        const far = (p: { x: number; z: number }, r: number) => distance(p, start) > r && distance(p, goal) > r;
        let ring = Infinity,
          den = Infinity;
        for (let tick = 0; tick < 3000; tick++) {
          const d = steer(pos, walk, t, tick);
          if (typeof d === 'string') break;
          move(pos, d.x, d.z, 0.15, t.area, t.winter, t.iceOpen);
          if (t.area === 'lake' && far(ringCenter, 14)) ring = Math.min(ring, distance(pos, ringCenter));
          for (const c of dens) if (far(c, 14)) den = Math.min(den, distance(pos, c));
        }
        const name = t.area + (t.winter ? ' winter ' : ' ') + from + ' → ' + to;
        expect(ring, name).toBeGreaterThan(12);
        expect(den, name).toBeGreaterThan(4);
      }
  }
});
