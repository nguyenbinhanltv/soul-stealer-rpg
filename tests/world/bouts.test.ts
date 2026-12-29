import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { bouts, grave, lane, palm, settles } from '../../src/world/bouts';
import { array, callings, rush, type Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, pack, slotKeys, unpack, type Frame, type Pose } from '../../src/world/protocol';
import { homeOf } from '../../src/world/skills';
import { SLOTS } from '../../src/slots';
import { distance, offset, pt, type Point } from '../../src/world/shore';
import { drawnAt, telegraph } from '../../src/world/telegraph';
import { ringCenter, type Banner } from '../../src/world/versus';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { Versus } from '../../server/world/versus';
import { fighter } from './arena';
import { hands, table, value } from './duels';

const at = (x: number, z = 0) => ({ x: ringCenter.x + x, z: ringCenter.z + z });
/** The first two are on one side of a war. */
function match(who: Calling[], war = false) {
  const banner: Banner | undefined = war
    ? {
        id: randomUUID(),
        at: 0,
        confirmed: true,
        names: ['A', 'B'],
        guilds: ['a', 'b'],
        squads: [
          ['p0', 'p1'],
          ['p2', 'p3'],
        ],
        subs: ['e', 'f'],
      }
    : undefined;
  const r = new Spar(
    randomUUID(),
    who.map((calling, i) => ({
      id: 'p' + i,
      name: 'p' + i,
      blade: 'slash',
      calling,
      auto: false,
      session: true,
    })),
    0,
    banner,
  );
  while (r.z.t < r.begins) r.step();
  const p = who.map((_, i) => r.z.people.get('p' + i)!);
  /** Everybody stands still but for what they press and where they walk. */
  const tick = (...keys: [Fighter, number, number?, number?][]) => {
    for (const x of p) Object.assign(x, { input: neutral(), lastInput: r.z.t });
    for (const [x, k, dx = 0, dz = 0] of keys) x.input = { ...neutral(), keys: k, x: dx, z: dz };
    r.step();
  };
  const seen: string[] = [];
  const until = (t: number, ...walk: [Fighter, number, number?, number?][]) => {
    while (r.z.t < t) {
      tick(...walk);
      seen.push(...r.z.events.map((e) => e.type + (e.by ? ' ' + e.by : '')));
      r.z.events.length = 0;
    }
  };
  return { r, p, tick, until, seen };
}
const worth = (c: Calling) => Math.round(grave.slash * bouts[c].force);

it('lets every calling into the ring, with the same life, and writes down who fought as what', () => {
  const z = new Zone('lake', 'ring');
  const seats = new Map(
    (['fist', 'seal'] as const).map((c) => {
      const h = fighter(c, undefined, true);
      h.linked = true;
      const p = z.join(c, h, ringCenter);
      p.session = true;
      return [
        c as string,
        {
          p,
          parked: undefined as Fighter | undefined,
          interest: new Interest(),
          frozen: '',
        },
      ];
    }),
  );
  const vs = new Versus(z, seats, () => {});
  vs.action('fist', 'vs:open:slash', []);
  vs.action('seal', 'vs:open:crush', []);
  const inside = ['fist', 'seal'].map((id) => seats.get(id)!.p);
  expect(inside.map((p) => [p.calling, p.weapon, p.hp, p.max])).toEqual([
    ['fist', 'sun', 300, 300],
    ['seal', 'sun', 300, 300],
  ]);
  for (let i = 0; i < 6 * HZ; i++) {
    z.t++;
    vs.step();
  }
  vs.action('fist', 'vs:leave', []);
  expect(z.settlements[0].match).toMatchObject({
    members: [{ id: 'seal' }, { id: 'fist' }],
    blades: ['crush', 'slash'],
    callings: ['seal', 'fist'],
  });
  expect(seats.get('fist')!.p.max).toBeGreaterThan(140);
});
it('leaves the record of two swordsmen as it was', () => {
  const { r } = match(['sword', 'sword']);
  r.step();
  r.retire('p0');
  expect(r.result).not.toHaveProperty('callings');
});

it('reaches as far as its calling with a blow, and no further', () => {
  for (const c of callings)
    for (const [far, lands] of [
      [bouts[c].reach - 0.1, true],
      [bouts[c].reach + 0.1, false],
      [bouts[c].near + 0.1, false],
    ] as const) {
      const { r, p, tick, until } = match([c, 'sword']);
      Object.assign(p[0], at(0));
      Object.assign(p[1], at(far));
      tick([p[0], key.slash]);
      until(r.z.t + 41);
      expect(p[1].hp, c + ' ' + far).toBe(lands ? 300 - bouts[c].power : 300);
    }
});

it('rushes up to its target, whom only a guard or a dash saves', () => {
  const go = (answer: 'stand' | 'back' | 'aside' | 'guard' | 'dash', from = 5) => {
    const { r, p, tick, until, seen } = match(['fist', 'sword']);
    Object.assign(p[0], at(-5));
    Object.assign(p[1], at(-5 + from));
    tick([p[0], key.cast]);
    const lands = p[0].warn;
    expect(p[0].anim).toBe('cast');
    until(lands - settles.fist);
    // The best somebody on foot can do is to go when it has settled. Before that it only follows him.
    expect([p[0].anim, p[0].x]).toEqual(['rush', at(-5).x]);
    const walk: [Fighter, number, number?, number?] = [p[1], 0, answer === 'back' ? 1 : 0, answer === 'aside' ? 1 : 0];
    until(lands - 3, walk);
    if (answer === 'guard') tick([p[1], key.slash]);
    if (answer === 'dash') tick([p[1], key.dash, 0, 1]);
    until(lands, walk);
    return {
      hp: p[1].hp,
      gap: distance(p[0], p[1]),
      seen,
      went: p[0].x - at(-5).x,
      r,
    };
  };
  const still = go('stand');
  expect(still.hp).toBe(300 - worth('fist'));
  expect(still.gap).toBeCloseTo(rush.gap, 5);
  expect(still.seen).toEqual(['rush fist', 'palm fist', 'hit fist']);
  expect(go('back').hp).toBe(300 - worth('fist'));
  expect(go('aside').hp).toBe(300 - worth('fist'));
  const guarded = go('guard');
  expect(guarded.hp).toBe(300);
  expect(guarded.seen).toContain('parry');
  expect(go('dash').hp).toBe(300);
  // Someone already within arm's length is hit where he stands.
  expect(go('stand', 1)).toMatchObject({ hp: 300 - worth('fist'), went: 0 });
  const { p, tick } = match(['fist', 'sword']);
  Object.assign(p[0], at(-5));
  Object.assign(p[1], at(-5 + bouts.fist.far + 0.1));
  tick([p[0], key.cast]);
  expect(p[0].warn).toBe(0);
});

it('draws a circle that follows for a while, then stays and goes off once', () => {
  const { r, p, tick, until, seen } = match(['seal', 'sword']);
  Object.assign(p[0], at(-4));
  Object.assign(p[1], at(2));
  tick([p[0], key.cast]);
  const lands = p[0].warn;
  until(lands - settles.seal, [p[1], 0, 0, 1]);
  expect(p[1].z).toBeGreaterThan(at(0).z + 1.2);
  // It was meant for where he was when it settled.
  const lies = drawnAt(p[0]);
  expect(distance(lies, p[1])).toBeLessThan(0.15);
  expect(p[0].anim).toBe('inscribe');
  until(lands - 1, [p[1], 0, 0, 1], [p[0], 0, -1]);
  // She walks on, slowly, and it does not.
  expect(p[0].x).toBeLessThan(at(-4).x - 0.05);
  expect(distance(drawnAt(p[0]), lies)).toBeLessThan(0.01);
  expect(p[1].hp).toBe(300);
  until(lands + 40);
  expect(p[1].hp).toBe(300 - worth('seal'));
  expect(seen).toEqual(['cast seal', 'pulse seal', 'hit seal', 'fade seal']);
  expect(r.z.events).toHaveLength(0);
});
it('gives up a circle for a guard, and spares whoever is out of it', () => {
  const { r, p, tick, until, seen } = match(['seal', 'fist']);
  Object.assign(p[0], at(-2));
  Object.assign(p[1], at(2));
  tick([p[0], key.cast]);
  // Both strike. The rush comes a moment after the circle, and she has to choose.
  until(r.z.t + 8);
  tick([p[1], key.cast]);
  const [hers, his] = [p[0].warn, p[1].warn];
  until(hers - 2);
  expect(his - hers).toBe(9);
  tick([p[0], key.slash]);
  expect(p[0].warn).toBe(0);
  until(hers + 40);
  expect(p.map((x) => x.hp)).toEqual([300, 300]);
  expect(seen.filter((e) => e === 'pulse seal')).toHaveLength(0);
  expect(seen.filter((e) => e === 'fade seal')).toHaveLength(1);
  const away = match(['seal', 'sword']);
  Object.assign(away.p[0], at(-4));
  Object.assign(away.p[1], at(2));
  away.tick([away.p[0], key.cast]);
  away.until(away.p[0].warn - 5);
  Object.assign(away.p[1], offset(drawnAt(away.p[0]), 1, array.radius + 0.1));
  away.until(away.r.z.t + 6);
  expect(away.p[1].hp).toBe(300);
});
it('takes everybody of the other side inside a circle, and one of them with a rush', () => {
  for (const [c, hit] of [
    ['seal', 2],
    ['fist', 1],
    ['sword', 1],
  ] as const) {
    const { r, p, tick, until } = match([c, 'sword', 'sword', 'sword'], true);
    const [me, friend, first, second] = p;
    Object.assign(me, pt(r.center.x - 4, r.center.z));
    Object.assign(first, pt(r.center.x, r.center.z));
    Object.assign(second, pt(r.center.x + 1, r.center.z));
    Object.assign(friend, pt(r.center.x + 0.5, r.center.z + 1));
    tick([me, key.cast]);
    const lands = me.warn;
    // The one it was not aimed at may guard against a circle, and has no reason to against the others.
    until(lands - 3);
    tick([second, key.slash]);
    expect(second.guard >= r.z.t, c).toBe(c === 'seal');
    until(lands + 1);
    expect([first, second].filter((x) => x.hp < 300 || (x === second && x.guard > 0 && c === 'seal')).length, c).toBe(hit);
    expect(friend.hp).toBe(300);
  }
});
it('takes a circle off the ground and ends a rush when the break of a war begins', () => {
  const { r, p, tick, until, seen } = match(['seal', 'fist', 'sword', 'sword'], true);
  const [seal, fist, first, second] = p,
    { from } = r.pause!;
  const stand = (x: Fighter, dx: number, dz: number) => Object.assign(x, pt(r.center.x + dx, r.center.z + dz));
  until(from - 34);
  [stand(seal, -4, 2), stand(first, 0, 2), stand(fist, -5, -3), stand(second, 1, -3)];
  tick([seal, key.cast], [fist, key.cast]);
  until(from - 1);
  // Both have settled on where it goes and nobody has been hit yet.
  expect([seal.anim, fist.anim]).toEqual(['inscribe', 'rush']);
  expect(seen).toEqual(['cast seal', 'rush fist']);
  until(from);
  expect(seen).toEqual(['cast seal', 'rush fist', 'fade seal']);
  expect(p.map((x) => [x.hp, x.warn, x.anim])).toEqual(p.map(() => [300, 0, 'idle']));
  const { x } = fist;
  until(r.pause!.until + 60);
  expect(seen).toHaveLength(3);
  expect([fist.x, first.hp, second.hp]).toEqual([x, 300, 300]);
});
it('finishes a blow at somebody who has left the war, and takes along the circle of whoever leaves', () => {
  for (const c of ['seal', 'fist', 'sword'] as const) {
    const { r, p, tick, until, seen } = match([c, 'sword', 'sword', 'sword'], true);
    Object.assign(p[0], pt(r.center.x - 4, r.center.z));
    Object.assign(p[2], pt(r.center.x, r.center.z));
    tick([p[0], key.cast]);
    const lands = p[0].warn;
    until(r.z.t + 4);
    r.lose('p2');
    until(lands + 40);
    expect(seen, c).toEqual({ seal: ['cast seal', 'pulse seal', 'fade seal'], fist: ['rush fist'], sword: [] }[c]);
    expect(p[0].warn).toBe(0);
  }
  const { r, p, tick, until, seen } = match(['seal', 'sword', 'sword', 'sword'], true);
  Object.assign(p[0], pt(r.center.x - 4, r.center.z));
  Object.assign(p[2], pt(r.center.x, r.center.z));
  tick([p[0], key.cast]);
  until(p[0].warn - 5);
  r.lose('p0');
  until(r.z.t + 60);
  expect(seen).toEqual(['cast seal', 'fade seal']);
  expect(p[2].hp).toBe(300);
});
it('lets a substitute fight in a calling of their own, for an empty place and for a tired friend', () => {
  const { r, until } = match(['sword', 'sword', 'sword', 'sword'], true);
  const sub = (id: string, calling: Calling) =>
    ({ id, name: id, blade: 'pierce', calling, weapon: 'sun', auto: false, session: true }) as const;
  until(r.begins + HZ);
  r.lose('p1');
  until(r.pause!.from + 1);
  expect(r.relieve(sub('e', 'seal'), 0)).toBe(true);
  expect(r.relieve(sub('f', 'fist'), 1, 'p2')).toBe(true);
  expect(['e', 'f'].map((id) => r.z.people.get(id))).toMatchObject([
    { calling: 'seal', weapon: 'sun', hp: 300, max: 300 },
    { calling: 'fist', weapon: 'sun', hp: 300, max: 300 },
  ]);
  until(r.pause!.until + 1);
  r.retire('p3');
  expect(r.result!.subs).toEqual([
    { id: 'e', name: 'e', side: 0, calling: 'seal' },
    { id: 'f', name: 'f', side: 1, calling: 'fist' },
  ]);
  // The four who began it were all swordsmen, and are written down as before.
  expect(r.result).not.toHaveProperty('callings');
});

it('shows an opponent the shape of what is coming', () => {
  const shape = (c: Calling, keys: number, later: number) => {
    const { r, p, tick, until } = match([c, 'sword']);
    Object.assign(p[0], at(0));
    Object.assign(p[1], at(2));
    tick([p[0], keys]);
    until(p[0].warn - later);
    const a = unpack(pack(p[0]));
    return telegraph(a, p[1], a.warn - r.z.t, false)!;
  };
  for (const c of callings)
    expect(shape(c, key.slash, 5)).toMatchObject({
      shape: 'sector',
      radius: bouts[c].reach,
    });
  expect(shape('sword', key.cast, 5)).toMatchObject({
    shape: 'sector',
    radius: 11,
  });
  for (const later of [30, 5]) {
    const line = shape('fist', key.cast, later);
    expect(line).toMatchObject({ shape: 'line', width: 2 * lane });
    // Its end stays where it is while he comes.
    expect(line.x + line.radius).toBeCloseTo(at(2 - rush.gap + palm).x, 1);
    const ring = shape('seal', key.cast, later);
    expect(ring).toMatchObject({ shape: 'circle', radius: array.radius });
    expect(distance(ring, at(2))).toBeLessThan(0.05);
  }
});

/** A match over a line that takes `lag` ticks each way. How far the page jumps between two of its frames. */
function online(calling: Calling, action: number, lag: number, wobble: number) {
  const { r, p, tick } = match([calling, 'sword']),
    interest = new Interest(),
    page = new LocalMotion(),
    keys: [number, number][] = [],
    frames: [number, Frame, Pose][] = [];
  Object.assign(p[0], at(-5));
  Object.assign(p[1], at(1.5));
  let seen: [Frame, Pose] | undefined,
    last: Point | undefined,
    ack = 0,
    jump = 0,
    back = 0;
  for (let i = 0; i < 170; i++) {
    let press = 0;
    while (keys[0]?.[0] <= i) {
      press |= keys.shift()![1];
      ack = 1;
    }
    tick([p[0], press, action === key.dash && press ? 1 : 0]);
    if (i % 3 === 0) {
      const f = { ...interest.frame(r.z, p[0], ack), duel: r.view('p0') };
      frames.push([Math.max(frames.at(-1)?.[0] ?? 0, i + lag + ((i * 7) % (wobble + 1))), f, unpack(pack(p[0]))]);
    }
    const now = 1000 + (i * 1000) / HZ;
    while (frames[0]?.[0] <= i) {
      const [, f, self] = frames.shift()!;
      seen = [{ ...f, transit: lag }, self];
      page.receive(seen[0], self, now);
    }
    if (!seen) continue;
    if (i === 60) {
      page.press(1, { ...neutral(), keys: action, x: action === key.dash ? 1 : 0 }, now, ...seen, []);
      keys.push([i + lag, action]);
    }
    page.advance(1 / HZ, now, pt(0, 0), ...seen);
    const here = { ...page.position };
    if (last) {
      jump = Math.max(jump, distance(here, last));
      back = Math.max(back, last.x - here.x);
    }
    last = here;
  }
  return { jump, back, off: distance(last!, p[0]), went: p[0].x - at(-5).x };
}
it('keeps one skill for each calling, on the key where it stands now, and gives nothing back', () => {
  for (const calling of callings)
    for (const slot of [...SLOTS, undefined]) {
      const { r, p, tick, seen } = match([calling, 'sword']),
        [a] = p,
        works = !slot || slot === homeOf(calling),
        label = calling + slot;
      Object.assign(a, at(-3));
      Object.assign(p[1], at(1));
      // Whoever has the four slots in the world has them here as well, without their rules.
      a.skilled = true;
      const eyes = new Interest(),
        kinds = () => eyes.frame(r.z, a, 0, true, false, true);
      tick([a, slot ? slotKeys[slot] : key.cast]);
      expect(a.cast > r.z.t, label).toBe(works);
      const rests = a.cast;
      tick([a, key.dash, 1]);
      const f = kinds();
      expect([a.cast, f.refused, f.rings], label).toEqual([rests, undefined, undefined]);
      expect(seen.concat(f.events.map((e) => e.type)), label).not.toContain('broken');
    }
});
it('carries a rush on between two frames of the server, without a jolt', () => {
  for (const [lag, wobble] of [
    [2, 0],
    [6, 3],
    [9, 6],
  ]) {
    const dash = online('sword', key.dash, lag, wobble),
      r = online('fist', key.cast, lag, wobble),
      label = JSON.stringify({ lag, wobble, dash, r });
    expect(r.went, label).toBeCloseTo(6.5 - rush.gap, 1);
    expect(r.off, label).toBeLessThan(0.05);
    // Where the server moves him a step at a time, three of its ticks would be a jump of 1.3 m.
    expect(r.jump, label).toBeLessThan(0.9);
    expect(r.back, label).toBeLessThan(0.1);
  }
});

it('gives nobody more than fifty-five of a hundred matches for a calling', () => {
  for (const [a, b] of [
    ['fist', 'sword'],
    ['seal', 'sword'],
    ['fist', 'seal'],
  ] as const) {
    // Between equal hands, new, used and good ones, each at the distance that suits him best.
    const levels = Object.values(hands).map((hand) => value(table(a, b, hand, 24)).value),
      share = levels.reduce((x, y) => x + y) / levels.length;
    expect(Math.abs(share - 0.5), a + ' ' + b + ' ' + levels).toBeLessThan(0.05);
  }
}, 40000);
