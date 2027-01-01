/** The four skills in the ring of the arena: `Ring` and `Spar` with the rules of src/world/crafts. How evenly the callings fight with
 * them is in arenaBalance.test.ts. */
import { expect, it } from 'vitest';
import { numbers, skilled, stilled, terms } from '../../src/world/bouts';
import { callings, type Calling } from '../../src/world/callings';
import { skills as fists, thunder, type Opener } from '../../src/world/crafts/fist';
import { skills as seals, star } from '../../src/world/crafts/seal';
import { flash, moon, skills as swords, wheel } from '../../src/world/crafts/sword';
import type { Fighter } from '../../src/world/hits';
import { features } from '../../src/world/journey';
import { arrives, touches, type Stroke } from '../../src/world/lords';
import { steadied } from '../../src/world/moves';
import { heldKeys, key } from '../../src/world/protocol';
import { distance, offset, toward } from '../../src/world/shore';
import { ringCenter, ringRadius } from '../../src/world/versus';
import { shadowOf } from '../../server/world/shadow';
import { Room } from '../../server/world/arenaRoom';
import { fighter } from './arena';
import { dice } from './duels';
import { at, begun, blows, bout, e, f, great, guarded, laid, linked, q } from './ring';

it.each(blows)('shows %s of the %s from its first tick, for at least as long as any blow in the arena', (...blow) => {
  const { b, from, first } = begun(blow),
    { foe } = b;
  expect(first.map((s) => s.shape).join(' ')).toBe(blow[3]);
  const lands = Math.min(...first.map((s) => s.lands));
  expect(lands - from).toBeGreaterThanOrEqual(40);
  for (const s of first) expect(s.from).toBeLessThanOrEqual(from);
  // Whoever stays where he is gets it when it comes to him and not before.
  const due = Math.min(...first.map((s) => arrives(s, foe) ?? Infinity));
  while (b.s.z.t < due - 1) {
    expect(foe.hp).toBe(foe.max);
    expect(b.shown().length).toBeGreaterThan(0);
    b.tick();
  }
  b.wait(2);
  expect(foe.hp).toBeLessThan(foe.max);
});

/** Whether it makes a difference to stand a hand's breadth away. */
const edgy = (signs: readonly Stroke[], spot: { x: number; z: number }) => {
  const inside = (p: { x: number; z: number }) => signs.some((s) => touches(s, p));
  return [0, 1, 2, 3, 4, 5, 6, 7].some((i) => inside(offset(spot, (i * Math.PI) / 4, 0.2)) !== inside(spot));
};
// Phi Kiếm is left out: it goes to somebody, wherever he is.
it.each(blows.filter(([name]) => name !== 'Phi Kiếm'))('strikes with %s of the %s whoever stands on what is shown, and nobody beside it', (...blow) => {
  let struck = 0,
    spared = 0;
  for (let far = 0; far <= 9; far += 0.75)
    for (const way of [-1.2, -0.5, -0.2, 0, 0.35, 0.8, 1.9, Math.PI]) {
      const { b, first } = begun(blow),
        lands = Math.min(...first.map((s) => s.lands)),
        ends = Math.max(...first.map((s) => s.ends)),
        { p, foe } = b;
      while (b.s.z.t < lands - 1) b.tick();
      // In the last moment he is somewhere else.
      const signs = b.shown().filter((s) => s.lands <= ends),
        spot = offset(p, p.face + way, far);
      if (edgy(signs, spot) || distance(spot, ringCenter) > ringRadius) continue;
      Object.assign(foe, spot);
      const there = signs.some((s) => touches(s, spot));
      while (b.s.z.t < ends + 1) b.tick();
      expect(foe.hp < foe.max, blow[0] + ' ' + far + ' ' + way).toBe(there);
      if (there) struck++;
      else spared++;
    }
  expect(struck).toBeGreaterThan(1);
  expect(spared).toBeGreaterThan(10);
});

it('shows what comes of a skill later as well: the second answer of the ground, every beat of a circle, letting go of a wheel', () => {
  const quake = bout('fist', 'sword', 1.5);
  quake.craft.blows = 100;
  quake.tick({ keys: great });
  while (quake.foe.hp === quake.foe.max) quake.tick();
  const struck = quake.s.z.t;
  quake.tick();
  while (!quake.shown().length) quake.tick();
  expect(quake.shown()).toMatchObject([{ shape: 'fan', reach: 3.7, lands: struck + 90 }]);
  expect(quake.shown()[0].lands - quake.s.z.t).toBeGreaterThanOrEqual(40);

  const circle = bout('seal', 'sword', 1);
  laid(circle);
  for (let beats = 0; beats < 3; beats++) {
    const [{ lands, reach }] = circle.shown(),
      { hp } = circle.foe;
    expect([reach, lands - circle.s.z.t > 40]).toEqual([3, true]);
    while (circle.s.z.t < lands - 1) circle.tick();
    expect(circle.foe.hp).toBe(hp);
    circle.tick();
    expect(circle.foe.hp).toBeLessThan(hp);
  }

  const turning = bout('sword', 'seal');
  turning.craft.heat = 100;
  turning.tick({ keys: great });
  while (!turning.craft.wheel) turning.tick();
  turning.wait(swords.wheel.holds[0]);
  Object.assign(turning.foe, at(6), { hp: turning.foe.max });
  turning.tick({ keys: great });
  const [last] = turning.shown();
  expect(last).toMatchObject({ shape: 'fan', reach: wheel.out, lands: turning.s.z.t + 40 });
  // Until everybody has seen that it goes on turning, and then it takes him who has stayed.
  while (turning.s.z.t < last.lands - 1) turning.tick();
  expect([!!turning.craft.wheel, turning.foe.hp]).toEqual([true, turning.foe.max]);
  turning.tick();
  expect([!!turning.craft.wheel, turning.foe.anim]).toEqual([false, 'fall']);
});

it.each([['Đại Trận', great, 'grand'], ['Khai Trận', f, 'unseal']] as const)('shows %s for as long, on the ground that it takes', (_, keys, id) => {
  const b = bout('seal');
  laid(b, id === 'grand' ? 4 : 1);
  b.craft.charge = 100;
  b.tick({ keys });
  while (b.p.anim !== id) b.tick();
  const lands = b.s.z.t + 40;
  // The next beat of the circle may come in between, and speaks for itself.
  expect(b.shown().filter((s) => s.lands === lands).map((s) => [s.shape, s.reach, s.width])).toEqual(id === 'grand' ? [['fan', 3, undefined], ['band', 4, 2]] : [['fan', 3, undefined]]);
  while (b.s.z.t < lands - 1) b.tick();
  const { hp } = b.foe;
  b.tick();
  expect(b.foe.hp).toBeLessThan(hp);
  expect(b.craft.charge).toBe(id === 'grand' ? 0 : 100);
  if (id === 'unseal') expect(b.s.arts!.rings).toEqual([]);
});

/** What of it is shown with this number, see `sign`. */
const numbered = (b: ReturnType<typeof bout>, nth: number) => b.shown().filter(({ id }) => id % 8 === nth);
it('shows a moon that shuts for as long, wherever he is and whatever he does meanwhile, and only once', () => {
  const b = bout('sword', 'seal', 4, true, true);
  b.tick({ keys: q });
  while (b.foe.hp === b.foe.max) b.tick();
  // He has cut across where the other one stood, and there it hangs.
  expect(distance(b.craft.moon!.at, at(4))).toBeCloseTo(0, 5);
  b.wait(20);
  expect(b.shown()).toEqual([]);
  const { hp } = b.foe;
  b.tick({ keys: q });
  const lands = b.s.z.t + 40;
  expect(b.shown()).toMatchObject([{ shape: 'fan', reach: moon.shut, lands }]);
  // Nothing calls it back, and it takes no hand of his.
  b.tick({ keys: q });
  b.tick({ keys: key.slash });
  expect(numbered(b, 5)).toMatchObject([{ lands }]);
  while (b.s.z.t < lands - 1) b.tick();
  expect([b.foe.hp, !!b.craft.moon]).toEqual([hp, true]);
  b.tick();
  expect([b.foe.hp < hp, b.craft.moon]).toEqual([true, undefined]);
  // One that nobody has called fades and hurts nobody.
  const left = bout('sword', 'seal', 4, true, true);
  left.tick({ keys: q });
  while (left.foe.hp === left.foe.max) left.tick();
  const after = left.foe.hp;
  while (left.craft.moon) left.tick();
  expect(left.foe.hp).toBe(after);
});

it('staggers with the fist of Thốn Lôi whoever it meets, so that only somebody who has just been down can leave before it thunders', () => {
  for (const foe of ['sword', 'seal'] as const) {
    const b = bout('fist', foe, 2.5, true, true);
    b.tick({ keys: q });
    while (b.foe.hp === b.foe.max) b.tick();
    expect(b.foe.anim).toBe('stagger');
    const { hp } = b.foe;
    b.wait(40, {}, { z: 1 });
    expect(b.foe.hp).toBeLessThan(hp);
  }
});

it('lets thunder cling to whom it has met, and lie still for long enough to walk out of it', () => {
  for (const leaves of [false, true]) {
    const b = bout('fist', 'sword', 2.5, true, true);
    b.foe.steady = Infinity;
    b.tick({ keys: q });
    while (b.foe.hp === b.foe.max) b.tick();
    const { hp } = b.foe,
      lands = b.s.z.t + 40;
    // It opens Liên Hoàn as Song Kình does.
    expect(b.craft.link?.by).toBe('rush');
    expect(b.shown()).toMatchObject([{ shape: 'fan', reach: thunder.radius, lands }]);
    while (b.s.z.t < lands - thunder.match.lies) {
      b.tick({}, { z: 1 });
      expect(distance(numbered(b, 5)[0], b.foe)).toBeLessThan(0.15);
    }
    const [{ x, z }] = numbered(b, 5);
    while (b.s.z.t < lands - 1) {
      b.tick({}, leaves ? { z: 1 } : {});
      expect(numbered(b, 5)).toMatchObject([{ x, z, lands }]);
    }
    expect(b.foe.hp).toBe(hp);
    b.tick();
    expect(b.foe.hp < hp, String(leaves)).toBe(!leaves);
  }
});

it('opens a fist fighter whose blow was turned to Nhất Thiểm, and not for the thunder that comes after it', () => {
  const open = (late: boolean) => {
    const b = bout('sword', 'fist', 2.5, true, true);
    b.p.steady = Infinity;
    b.tick({}, { keys: q });
    const strikes = b.s.z.t + 40;
    while (b.s.z.t < (late ? strikes + 40 : strikes) - 6) b.tick();
    b.tick({ keys: key.slash });
    b.wait(7);
    expect(b.told.some(([type]) => type === 'parry')).toBe(true);
    return b.s.arts!.openFor(b.foe) > 0;
  };
  expect([open(false), open(true)]).toEqual([true, false]);
});

it('shows the line from a circle to a star for every beat that runs along it, and for what the circle does at once', () => {
  const b = bout('seal', 'sword', 1, true, true);
  laid(b);
  const [ring] = b.s.arts!.rings;
  // He stands out of the circle, and then between it and the star.
  Object.assign(b.foe, offset(ring, Math.PI / 2, 7));
  b.tick({ keys: q });
  while (!b.craft.star) b.tick();
  expect(distance(b.craft.star.at, b.foe)).toBeCloseTo(0, 5);
  b.wait(1);
  Object.assign(b.foe, offset(ring, Math.PI / 2, 4.8), { hp: b.foe.max });
  for (let beats = 0; beats < 2; beats++) {
    while (!numbered(b, 7).length) b.tick();
    const [line] = numbered(b, 7),
      { hp } = b.foe;
    expect([line.shape, line.lands - b.s.z.t >= 40]).toEqual(['lane', true]);
    expect(touches(line, b.foe)).toBe(true);
    while (b.s.z.t < line.lands - 1) b.tick();
    expect(b.foe.hp).toBe(hp);
    b.tick();
    expect(b.foe.hp).toBeLessThan(hp);
  }
  // Khai Trận goes along it as well.
  b.tick({ keys: f });
  while (b.p.anim !== 'unseal') b.tick();
  const lands = b.s.z.t + 40;
  expect(b.shown().filter((s) => s.lands === lands).map(({ shape }) => shape)).toEqual(['fan', 'lane']);
  while (b.s.z.t < lands - 1) b.tick();
  const { hp } = b.foe;
  b.tick();
  expect(b.foe.hp).toBeLessThan(hp);
  // A circle that has just been drawn strikes only where it lies with its first beat: nobody could see the line in time.
  const late = bout('seal', 'sword', 7, true, true);
  late.tick({ keys: q });
  while (!late.craft.star) late.tick();
  Object.assign(late.foe, at(3));
  late.wait(40);
  late.tick({ keys: e });
  while (late.p.anim !== 'inscribe') late.tick();
  const between = (() => {
    const [r] = late.s.arts!.rings;
    return offset(r, toward(r, late.craft.star!.at), 3.4);
  })();
  Object.assign(late.foe, between, { hp: late.foe.max });
  while (!late.craft.circles.length) late.tick();
  expect(late.foe.hp).toBe(late.foe.max);
  expect(numbered(late, 7)).toHaveLength(1);
});

it('keeps the feet of everybody where they are as he uses it, as in the open', () => {
  for (const calling of callings) {
    const b = bout(calling, 'sword', 3.5, true, true);
    b.tick({ keys: q });
    while (b.p.warn) b.tick();
    expect(distance(b.p, at(0)), calling).toBe(0);
    expect(b.foe.hp, calling).toBeLessThan(b.foe.max);
    expect((calling === 'fist' ? b.p.cast : b.p.rests.q!) - b.s.z.t).toBeCloseTo({ sword: swords.moon, fist: fists.thunder, seal: seals.star }[calling].cooldown - { sword: swords.moon, fist: fists.thunder, seal: seals.star }[calling].startup, 0);
  }
  expect(star.far).toBeLessThan(ringRadius);
});

it('gives nobody Vạn Kiếm Quy Tông there: R is always the wheel', () => {
  const b = bout('sword');
  Object.assign(b.craft, { heat: 100, intent: 40 });
  // Whatever is hard to do adds nothing to it.
  guarded(b);
  expect(b.craft.intent).toBe(40);
  b.tick({ keys: great });
  b.wait(15);
  expect(b.p.anim).toBe('wheel');
});

it('stands behind a ward for a second and a half, whatever it takes', () => {
  for (const blows of [0, 1, 2]) {
    const b = bout('fist', 'sword', 2);
    b.tick({ keys: e });
    const from = b.s.z.t;
    b.wait(fists.ward.startup);
    b.craft.ward!.notches = blows;
    while (b.craft.ward) b.tick();
    expect(b.s.z.t - from).toBe(fists.ward.startup + 90);
  }
});
it('lets go of a ward with a second press, which is seen coming as well, and after the third blow', () => {
  const b = bout('fist', 'sword', 1.5);
  b.tick({ keys: e });
  b.wait(20);
  b.tick({ keys: e });
  const from = b.s.z.t;
  expect(b.shown()).toMatchObject([{ shape: 'fan', reach: 2.4, lands: from + 40 }]);
  // It stands until then, and stops what comes meanwhile no more.
  expect(b.craft.ward).toBeDefined();
  while (b.foe.hp === b.foe.max) b.tick();
  expect([b.s.z.t, b.craft.ward]).toEqual([from + 40, undefined]);

  const full = bout('fist', 'sword', 1.5);
  full.tick({ keys: e });
  full.wait(20);
  full.craft.ward!.notches = 2;
  full.tick({}, { keys: key.slash });
  while (!full.shown().length) full.tick();
  expect(full.p.hp).toBe(full.p.max);
  expect(full.shown()).toMatchObject([{ reach: 3.3 }]);
});

it('changes places with no circle that lies out of the ring, and comes out inside the rope', () => {
  const b = bout('seal');
  laid(b);
  const [ring] = b.s.arts!.rings;
  // Its middle is a step beyond the rope: she stops at it.
  const edge = offset(ringCenter, 0, ringRadius + 1);
  Object.assign(ring, edge);
  Object.assign(b.p, offset(ringCenter, 0, ringRadius - 3));
  Object.assign(b.foe, offset(ringCenter, Math.PI, 8));
  b.tick();
  b.tick({ keys: q });
  while (distance(ring, edge) === 0) b.tick();
  // Whoever stands where it lies now has as long as ever to get away.
  expect(distance(ring, ringCenter)).toBeCloseTo(ringRadius - 3, 5);
  expect(ring.next - b.s.z.t).toBe(40);
  expect(b.shown()).toMatchObject([{ reach: 3, lands: ring.next }]);
  while (b.craft.swap) b.tick();
  expect(distance(b.p, ringCenter)).toBeCloseTo(ringRadius, 5);

  const far = bout('seal');
  laid(far);
  Object.assign(far.s.arts!.rings[0], offset(ringCenter, 0, ringRadius + 3.5));
  Object.assign(far.p, offset(ringCenter, 0, ringRadius - 2));
  far.tick();
  const place = { x: far.p.x, z: far.p.z };
  far.tick({ keys: q });
  far.wait(40);
  expect(distance(far.p, place)).toBe(0);
  expect(far.p.refused?.why).toBe('shut');
});

it('opens somebody to Nhất Thiểm by turning a blow of his body, and by nothing else', () => {
  const b = bout('sword', 'fist', 1.5);
  b.tick({ keys: f });
  b.wait(35);
  expect([b.p.warn, b.p.refused?.why]).toEqual([0, 'opening']);
  guarded(b);
  expect(b.s.arts!.openFor(b.foe)).toBeGreaterThan(flash.open - 5);
  b.tick({ keys: f });
  while (!b.shown().length) b.tick();
  expect(b.shown()[0].lands - b.s.z.t).toBe(45);
  // A blow that has only hit opens nobody.
  const hit = bout('sword', 'fist', 1.5);
  hit.tick({ keys: key.slash });
  while (hit.foe.hp === hit.foe.max) {
    hit.foe.poise = 1;
    hit.tick();
  }
  expect([hit.foe.anim, hit.s.arts!.openFor(hit.foe)]).toEqual(['stagger', 0]);
  // Nor does a circle that is turned: it is not her who stands there.
  const circle = bout('seal', 'sword', 5);
  circle.tick({ keys: e });
  while (circle.p.warn - circle.s.z.t > 5) circle.tick();
  circle.tick({}, { keys: key.slash });
  while (circle.p.warn) circle.tick();
  expect([circle.foe.hp, circle.s.arts!.openFor(circle.p)]).toEqual([circle.foe.max, 0]);
});

it('throws no blades while they turn around him, and says why', () => {
  const b = bout('sword', 'seal', 5);
  b.craft.heat = 100;
  b.tick({ keys: great });
  while (!b.craft.wheel) b.tick();
  b.tick({ keys: e });
  expect([b.p.refused?.slot, b.p.refused?.why, b.p.anim, b.p.warn]).toEqual(['e', 'blades', 'idle', 0]);
  // The press is over, it does not wait for the wheel to end.
  b.wait(60);
  expect([b.foe.hp, b.p.cast > b.s.z.t, !!b.craft.wheel]).toEqual([b.foe.max, false, true]);
});

it('keeps the lane of Nhất Thiểm on the ground until he sets off, also while the other one is out of its reach', () => {
  for (const back of [true, false]) {
    const b = bout('sword', 'fist', 5);
    b.s.arts!.openUntil.set('b', b.s.z.t + 60);
    b.tick({ keys: f });
    const [{ lands }] = b.shown(),
      begins = lands - swords.issen.startup;
    while (b.s.z.t < begins - 1) {
      Object.assign(b.foe, at(back && b.s.z.t > begins - 5 ? 5 : flash.reach + 2));
      b.tick();
      expect(b.shown()).toMatchObject([{ shape: 'lane', lands }]);
      // No longer than he can go.
      expect(b.shown()[0].reach).toBeLessThan(flash.reach + flash.beyond + 0.8);
    }
    b.tick();
    // He strikes whoever is there again. Against somebody who has stayed away it comes to nothing, and nothing is shown any more.
    expect([b.shown().length, b.p.anim]).toEqual(back ? [1, 'issen'] : [0, 'idle']);
    b.wait(swords.issen.startup + 2);
    expect(b.foe.hp < b.foe.max).toBe(back);
  }
});

it('has another number for the sign of a circle that is being drawn than for the one that still beats', () => {
  const b = bout('seal', 'sword', 4);
  for (let round = 0; round < 4; round++) {
    b.tick({ keys: e });
    while (b.p.warn) b.tick();
    const [lies] = b.s.arts!.rings,
      side = round % 2 ? 4 : -4;
    b.p.cast = 0;
    while (b.p.until > b.s.z.t) b.tick();
    // The next one strikes in the very tick in which this one beats again.
    while (lies.next <= b.s.z.t + 41) b.tick();
    while (lies.next > b.s.z.t + 41) b.tick();
    Object.assign(b.foe, at(side), { hp: b.foe.max, poise: b.foe.stats.poise });
    b.tick({ keys: e });
    const [old, fresh] = [...b.shown()].sort((x, y) => Math.abs(y.x - b.foe.x) - Math.abs(x.x - b.foe.x)).map(({ id, lands }) => ({ id, lands }));
    expect([old.lands - fresh.lands, old.id === fresh.id]).toEqual([0, false]);
    // And it stays the same when she has settled where.
    while (b.p.anim !== 'inscribe') b.tick();
    expect(b.shown().map(({ id }) => id)).toEqual([fresh.id]);
  }
});

it('pays for the engraving Nhẹ chân once for a dash, however many blows it gets him out of', () => {
  const rests = (by: Opener | 'wheel', refund: number) => {
    const b = bout(by === 'wheel' ? 'sword' : 'fist', 'sword', 2);
    b.s.fighters.get('b')!.own.refund = refund;
    if (by === 'wheel') b.craft.heat = 100;
    else linked(by)(b);
    b.tick({ keys: by === 'wheel' ? great : f });
    const [{ lands }] = b.shown();
    while (b.s.z.t < lands - 2) b.tick();
    b.tick({}, { keys: key.dash });
    const { dash } = b.foe;
    // He dashes on the spot, so that all of them would have found him.
    for (let i = 0; i < 16; i++) {
      Object.assign(b.foe, at(2));
      b.tick();
    }
    return dash - b.foe.dash;
  };
  for (const by of ['rush', 'wheel'] as const) expect([rests(by, 9), rests(by, 0)], by).toEqual([9, 0]);
});

it('gives half of the rest back for a skill that a dash or a blow has broken off, and all that it would have taken stays', () => {
  const b = bout('sword', 'fist', 3);
  b.tick({ keys: q });
  const rests = b.p.rests.q! - b.s.z.t;
  b.wait(20);
  b.tick({ keys: key.dash });
  expect(b.shown()).toEqual([]);
  expect(b.p.rests.q! - b.s.z.t).toBeCloseTo(rests - 21 - swords.thrust.cooldown / 2, 0);
  b.wait(60);
  expect(b.foe.hp).toBe(b.foe.max);
  // A wheel that he has only wound up burns nothing.
  const wound = bout('sword');
  wound.craft.heat = 80;
  wound.tick({ keys: great });
  wound.wait(20);
  wound.tick({ keys: key.dash });
  wound.wait(30);
  expect([wound.craft.wheel, wound.craft.heat]).toEqual([undefined, 80]);
});

it.each([false, true])('takes nobody off his feet, or holds him, more than once in six seconds, whatever two do who do nothing else, with the still Q: %s', (still) => {
  for (const mine of callings)
    for (const theirs of callings) {
      const b = bout(mine, theirs, 1.8, true, still),
        down = [0, 0],
        last = [-1e9, -1e9];
      let most = 0;
      // Both have everything ready all the time, never step back, never guard, and cannot fall for good.
      for (let i = 0; i < 40 * 60 && !b.s.result; i++) {
        for (const x of [b.p, b.foe]) {
          x.hp = x.max;
          Object.assign(x, { rests: {}, cast: 0 });
          Object.assign(x.craft!, { heat: 100, blows: 100, charge: 100 });
        }
        for (const f of b.s.fighters.values()) f.odd = 0;
        const each = [f, great, e, q];
        b.tick({ keys: each[i % 4] }, { keys: each[(i + 2) % 4] });
        [b.p, b.foe].forEach((x, k) => {
          const held = ['fall', 'get_up', 'stagger'].includes(x.anim);
          if (held && !down[k]) {
            expect(b.s.z.t - last[k], mine + ' ' + theirs).toBeGreaterThanOrEqual(steadied.match);
            most++;
          }
          if (held) last[k] = b.s.z.t;
          down[k] = held ? down[k] + 1 : 0;
          expect(down[k]).toBeLessThan(130);
        });
      }
      expect(most, mine + ' ' + theirs).toBeGreaterThan(0);
    }
});

it.each([false, true])('comes to no harm by any keys: nobody leaves the ring, and nothing hurts that was not shown for long enough, with the still Q: %s', (still) => {
  for (let seed = 1; seed <= 24; seed++) {
    const roll = dice(seed),
      b = bout(callings[seed % 3], callings[Math.floor(seed / 3) % 3], 3, true, still),
      sides = [b.p, b.foe],
      all = [key.slash, key.dash, key.cast, q, e, great, f, 0, 0, 0],
      way = [0, 0],
      seen = [new Map<string, Stroke & { since: number }>(), new Map<string, Stroke & { since: number }>()];
    for (let i = 0; i < 30 * 60 && !b.s.result; i++) {
      const press = sides.map((x, k) => {
        if (roll() < 0.05) way[k] = roll() < 0.6 ? toward(x, sides[1 - k]) : roll() * 7;
        if (roll() < 0.02) Object.assign(x.craft!, { heat: 100, blows: 100, charge: 100 });
        const bit = all[Math.floor(roll() * all.length)];
        return { keys: roll() < 0.3 ? bit : 0, x: Math.sin(way[k]), z: Math.cos(way[k]), held: roll() < 0.5 ? heldKeys.e : 0 };
      });
      const hp = sides.map((x) => x.hp),
        wheels = sides.map((x) => !!x.craft!.wheel),
        places = sides.map(({ x, z }) => ({ x, z }));
      b.tick(press[0], press[1]);
      sides.forEach((x: Fighter, k) => {
        const t = b.s.z.t,
          must = (sure: boolean, what: string) => {
            if (!sure) throw Error([what, 'seed', seed, 'tick', t, JSON.stringify([...seen[k].values()])].join(' '));
          };
        must(distance(x, ringCenter) <= ringRadius + 1e-6, 'out of the ring');
        must([x.x, x.z, x.hp, x.warn, x.until].every(Number.isFinite), 'no number');
        if (x.hp < hp[k] && !wheels[1 - k]) {
          const due = [...seen[k].values()].filter((s) => t >= s.lands && t <= s.ends);
          must(due.some((s) => t - s.since >= 39 && near(s, places[k], x)), 'not shown');
        }
        const shown = b.s.coming(b.s.fighters.get(x.id)!);
        must(new Set(shown.map(({ id }) => id)).size === shown.length, 'two with one number');
        // Two blows of one skill on the same ground, one after the other, are shown as one.
        const now = shown.map((s) => [[s.id % 8, s.shape].join(), s] as const);
        for (const id of seen[k].keys()) if (!now.some(([other]) => other === id)) seen[k].delete(id);
        for (const [id, s] of now) seen[k].set(id, { ...s, since: seen[k].get(id)?.since ?? t });
      });
    }
  }
});
/** On it, or so near that a step since then has taken him there. */
const near = (s: Stroke, ...spots: { x: number; z: number }[]) =>
  spots.some((p) => [0, 0.25, 0.45, 0.7].some((far) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => touches(s, offset(p, (i * Math.PI) / 4, far)))));

const known = (calling: Calling, without: string[] = []) => {
  const h = fighter(calling, undefined, false, true, true);
  h.journey!.features = features.filter((x) => !without.includes(x));
  return h;
};
const room = (a: ReturnType<typeof known>, b: ReturnType<typeof known> | undefined) => {
  const arms = { blade: 'slash' as const };
  return new Room([{ id: 'a', hero: a, arms, auto: false, session: true }, b ? { id: 'b', hero: b, arms, auto: false, session: true } : { id: 'shade', arms, auto: false, session: true, gear: shadowOf(known('fist')) }], 0, b ? {} : { shade: 'used' });
};
it('has them only where everybody has the feature, and is what it was where one has not', () => {
  const both = room(known('sword'), known('seal'));
  expect(both.bout.arts).toBeDefined();
  const [a, b] = both.pairing.sides;
  expect([a.arts, b.arts, b.numbers.blow, both.bout.z.people.get('a')!.craft!.still]).toEqual([true, true, stilled.seal.power, true]);
  // With the Q that carries them as soon as one of them knows no other.
  const former = room(known('sword'), known('seal', ['skills_still']));
  expect([former.pairing.sides[1].numbers.blow, former.bout.z.people.get('a')!.craft!.still]).toEqual([skilled.seal.power, undefined]);
  for (const without of [['arena_skills'], ['falls'], ['skills'], ['skills_seal']]) {
    const { bout: one, pairing } = room(known('sword'), known('seal', without));
    expect([one.arts, one.view('a').strokes, pairing.sides[0].arts], without[0]).toEqual([undefined, undefined, undefined]);
    for (const x of one.fighters.values()) {
      expect(x.p.craft).toBeUndefined();
      expect(x.own).toEqual(numbers(x.p.calling));
    }
  }
  // A shadow knows what the one knows who fights it.
  expect(room(known('sword'), undefined).bout.arts).toBeDefined();
  expect(room(known('sword', ['arena_skills']), undefined).bout.arts).toBeUndefined();
});
it('begins every round with everything rested and nothing gathered', () => {
  const r = room(known('sword'), known('fist'));
  for (let t = 1; t < 6 * 60; t++) r.step(t);
  const before = r.bout,
    p = before.z.people.get('a')!;
  Object.assign(p.craft!, { heat: 90 });
  p.rests.q = 1e6;
  p.cast = 1e6;
  for (const x of before.fighters.values()) x.joined = true;
  before.fighters.get('b')!.p.hp = 0;
  for (let t = 6 * 60; r.bout === before && t < 60 * 60; t++) r.step(t);
  const next = r.bout.z.people.get('a')!;
  expect([next.craft!.heat, next.rests, next.cast]).toEqual([0, {}, 0]);
});
it('keeps to the one skill of a calling where they are off, on whichever key it is', () => {
  for (const calling of callings) {
    const b = bout(calling, 'sword', 2, false);
    for (const keys of [q, e, great, f]) b.tick({ keys });
    b.wait(2);
    expect(b.p.cast - b.s.z.t).toBeGreaterThan(terms.rest - 10);
    expect(b.p.rests).toEqual({});
  }
});

/** What this blow takes from somebody who walks away to either side, over many distances, struck by the first of the two or by the
 * second, and in even ticks and odd ones. */
function taken([, calling, keys, , before, , still]: (typeof blows)[number], second: boolean) {
  let sum = 0;
  for (const later of [0, 1])
    for (let far = 0.6; far < 5; far += 0.2)
      for (const x of [-1, 1]) {
        const b = second ? bout('sword', calling, 2, true, still) : bout(calling, 'sword', 2, true, still),
          [p, foe] = second ? [b.foe, b.p] : [b.p, b.foe];
        Object.assign(p, at(0));
        Object.assign(foe, at(far));
        before?.({ ...b, p, foe, craft: p.craft! });
        b.wait(later);
        for (let i = 0; i < 80; i++) {
          const both = [{ keys: i ? 0 : keys }, { x }];
          if (second) both.reverse();
          b.tick(...both);
        }
        sum += foe.max - foe.hp;
      }
  return sum;
}
it.each(blows.filter(([name]) => ['Song Kình', 'Thốn Lôi', 'Huyền Nguyệt', 'Xuyên Tâm', 'Đẩy Sơn', 'a stroke of the brush'].includes(name)))(
  'does not care who of the two comes first in the list when %s of the %s finds somebody on his way out',
  (...blow) => {
    const first = taken(blow, false);
    expect(first).toBeGreaterThan(0);
    expect(taken(blow, true)).toBe(first);
  },
);
