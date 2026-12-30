import { expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { equippedArt } from '../../src/world/arts';
import { array, moves, stroke } from '../../src/world/callings';
import { HZ, key, neutral, pack, unpack, type Effect, type Kind } from '../../src/world/protocol';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { LocalMotion } from '../../src/world/prediction';
import { camps, distance, offset, pt, toward } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { orderOf, type Lesson } from '../../src/world/teaching';
import { solves } from '../../server/world/dojo';
import { Interest } from '../../server/world/interest';
import { beginHunt, directHunt } from '../../server/world/autoHunt';
import { camping, field, fighter, guarding, mean } from './arena';

type Field = ReturnType<typeof field>;
/** What everybody lost over so many ticks, blow by blow. */
function watch({ mobs, tick }: Pick<Field, 'mobs' | 'tick'>, ticks: number, keys = 0) {
  const lost = mobs.map(() => [] as number[]);
  for (let i = 0; i < ticks; i++) {
    const before = mobs.map((m) => m.hp);
    tick(i ? 0 : keys);
    mobs.forEach((m, j) => m.hp < before[j] && lost[j].push(before[j] - m.hp));
  }
  return lost;
}
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
const strong = (f: Field, hp = 5000) => {
  for (const m of f.mobs) m.hp = m.max = hp;
  return f;
};
const circles = (z: Zone, type: Effect['type']) => z.events.filter((e) => e.type === type && e.by === 'seal');

it('writes on one enemy up to seven metres away', () => {
  for (const [d, lands] of [
    [6.7, true],
    [7.2, false],
  ] as const) {
    const f = strong(field(fighter('seal'), ['brute', 0, d], ['brute', 1, d + 0.1]));
    f.p.face = 0;
    f.tick(key.slash);
    expect(f.p.anim).toBe('slash_1');
    f.p.attackFace = 0;
    const [near, next] = watch(f, 20);
    expect(near).toEqual(lands ? [12] : []);
    expect(next).toEqual([]);
  }
});

it('sends the third stroke along a line or lets it burst around whom it meets', () => {
  const third = (sweep: boolean, ...at: [Kind, number, number][]) => {
    const h = fighter('seal', undefined, true);
    h.presets[0].sweep = sweep;
    const f = strong(field(h, ...at));
    f.p.face = 0;
    f.p.combo = 2;
    f.p.comboUntil = 1000;
    f.tick(key.slash);
    f.p.attackFace = 0;
    return watch(f, 40).map((x) => x.length);
  };
  const row: [Kind, number, number][] = [
    ['brute', 0, 4],
    ['brute', stroke.half - 0.1, 8],
    ['brute', stroke.half + 0.3, 5],
  ];
  expect(third(false, ...row)).toEqual([1, 1, 0]);
  expect(third(true, ...row)).toEqual([1, 0, 1]);
});

it('draws a circle that goes off once and then burns for the same sum everywhere', () => {
  const f = strong(field(fighter('seal', ['crush', 'slash']), ['brute', 0, 3], ['husk', 2, 4], ['brute', 0, 9]));
  const [inside, husk, outside] = watch(f, 9 * HZ, key.cast);
  expect(f.p.cast).toBeGreaterThan(0);
  expect(inside).toHaveLength(array.beats);
  expect(sum(inside)).toBe(Math.round(34 * array.whole) + Math.round(20 * array.whole));
  expect(inside[0]).toBeGreaterThan(4 * inside[1]);
  // Trảm does half more to paper men.
  expect(sum(husk)).toBeGreaterThan(sum(inside));
  expect(outside).toEqual([]);
  expect(f.z.rings).toEqual([]);
  expect(circles(f.z, 'cast').map((e) => e.family)).toEqual(['crush', 'slash']);
  expect(circles(f.z, 'pulse')).toHaveLength(2 * array.beats);
  expect(circles(f.z, 'fade')).toHaveLength(1);
});

it('puts the circle where an enemy that comes for him will stand', () => {
  const f = field(fighter('seal'), ['brute', 0, 9]);
  f.mobs[0].target = 'me';
  f.tick(key.cast);
  expect(distance(f.z.rings[0], f.p)).toBeCloseTo(array.before);
  // One that is after somebody else, keeps his distance or is close by already gets it under his feet.
  for (const [kind, d, target] of [
    ['brute', 9, 'you'],
    ['wisp', 8, 'me'],
    ['brute', 2, 'me'],
  ] as const) {
    const g = field(fighter('seal'), [kind, 0, d]);
    g.mobs[0].target = target;
    g.tick(key.cast);
    expect(distance(g.z.rings[0], g.mobs[0])).toBeLessThan(0.1);
  }
  const alone = field(fighter('seal'));
  alone.p.face = 0;
  alone.tick(key.cast);
  expect(alone.z.rings[0].z - alone.p.z).toBeCloseTo(array.ahead);
  expect(alone.p.cast - alone.z.t).toBe(moves.seal.rest * HZ);
});

it('has one array at a time and loses it with his life', () => {
  const f = strong(field(fighter('seal'), ['brute', 0, 3]));
  f.tick(key.cast);
  const [old] = f.z.rings;
  f.p.cast = 0;
  f.p.until = 0;
  f.tick(key.cast);
  expect(f.z.rings).toHaveLength(1);
  expect(f.z.rings[0]).not.toBe(old);
  f.z['hurt'](f.p, 999);
  f.tick();
  expect(f.z.rings).toEqual([]);
  const g = field(fighter('seal'));
  g.tick(key.cast);
  g.z.remove('me');
  expect(g.z.rings).toEqual([]);
});

it('breaks a spell only as it goes off', () => {
  const wisp = (at: number) => {
    const f = field(fighter('seal', ['pierce', 'crush']), ['wisp', 0, 6]);
    f.mobs[0].hp = f.mobs[0].max = 900;
    f.tick(key.cast);
    for (let i = 0; i < 2 * HZ; i++) {
      if (i === at) f.mobs[0].warn = f.z.t + 40;
      const { warn } = f.mobs[0];
      f.p.input = { ...neutral(), keys: 0 };
      f.p.lastInput = f.z.t;
      f.z.step();
      if (i >= at && warn && !f.mobs[0].warn && f.z.t < warn) return true;
    }
    return false;
  };
  expect(wisp(2)).toBe(true);
  expect(wisp(50)).toBe(false);
});

it('cracks the gate about as often as flying blades do', () => {
  const cracks = (calling: 'sword' | 'seal') => {
    const { z, p } = field(fighter(calling, ['crush', 'slash']));
    const gate = z.spawn('gate', offset(p, 0, 6));
    gate.hp = gate.max = 1e6;
    Object.assign(z.gate, { phase: 'fight', end: z.t + 240 * HZ, breath: 1e9 });
    let n = 0;
    for (let i = 0; i < 24 * HZ; i++) {
      z.gate.cracks = 0;
      p.auto = false;
      p.input = { ...neutral(), keys: z.t >= p.cast ? key.cast : 0 };
      p.lastInput = z.t;
      z.step();
      n += z.gate.cracks;
    }
    return n;
  };
  const [sword, seal] = [cracks('sword'), cracks('seal')];
  expect(sword).toBeGreaterThan(5);
  expect(seal / sword).toBeGreaterThan(0.75);
  expect(seal / sword).toBeLessThan(1.1);
});

it('splits into two circles, and stands longer next to a mark without doing more', () => {
  const h = fighter('seal', ['slash', 'crush'], true);
  h.presets[0].spread = true;
  const f = strong(field(h, ['brute', -3.5, 5], ['brute', 3.5, 5.1]));
  f.tick(key.cast);
  expect(f.z.rings.map((r) => r.systems.map((s) => s.family))).toEqual([['slash'], ['crush']]);
  expect(distance(f.z.rings[0], f.z.rings[1])).toBeGreaterThan(2 * array.radius);

  const lasts = (ward: boolean) => {
    const g = fighter('seal', ['slash', 'crush'], true);
    const arts = g.journey!.arts!;
    g.journey!.book.passed = 3;
    arts.lessons.ward = 3;
    arts.kits[0].art = 'ward';
    expect(equippedArt(g)?.art).toBe('ward');
    const w = strong(field(g, ['brute', 0, 3]));
    if (ward) w.p.artState.ward = { ...pt(w.p.x, w.p.z + 6), until: 30 * HZ, post: 'x' };
    const [lost] = watch(w, 13 * HZ, key.cast);
    return [lost.length, sum(lost)];
  };
  const [plain, warded] = [lasts(false), lasts(true)];
  expect(plain[0]).toBe(array.beats);
  expect(warded[0]).toBe(array.warded);
  expect(warded[1]).toBe(plain[1]);
});

it('shows the circle to everybody near', () => {
  const f = field(fighter('seal', ['pierce', 'crush']), ['wisp', 0, 6]);
  f.tick(key.cast);
  for (let i = 0; i < 30; i++) f.tick();
  const frame = new Interest().frame(f.z, f.p, 1);
  expect(unpack(frame.actors.find((a) => a[0] === 'me')!).calling).toBe('seal');
  const back = decodeFrame(encodeFrame({ ...frame, events: [...f.z.events] }) as Uint8Array).events;
  const [cast, pulse] = (['cast', 'pulse'] as const).map((t) => back.filter((e) => e.type === t));
  expect(cast.map((e) => [e.by, e.family])).toEqual([
    ['seal', 'pierce'],
    ['seal', 'crush'],
  ]);
  expect(pulse.map((e) => [e.family, e.amount])).toEqual([
    ['pierce', array.beats - 1],
    ['crush', array.beats - 1],
  ]);
  // They belong together by where they are.
  for (const e of pulse) expect(distance(e, cast[0].to!)).toBeLessThan(0.02);
});

it('begins to draw on the page at once, with or without an enemy', () => {
  for (const foes of [[], [['brute', 0, 5]]] as [Kind, number, number][][]) {
    const { z, p, mobs, tick } = field(fighter('seal'), ...foes);
    tick();
    const f = { ...new Interest().frame(z, p, 0), transit: 0 },
      self = { ...unpack(pack(p)) },
      page = new LocalMotion();
    page.receive(f, self, 1000);
    page.press(1, { ...neutral(), keys: key.cast }, 1010, f, self, mobs.map((m) => unpack(pack(m))));
    const pose = page.advance(1 / HZ, 1012, pt(0, 0), f, self);
    expect(pose.anim).toBe('inscribe');
    if (mobs[0]) expect(pose.face).toBeCloseTo(toward(p, mobs[0]), 1);
  }
});

it('learns and shows every lesson with a brush', () => {
  for (const form of [0, 1, 2, 3])
    for (const beat of [
      { guard: 3, dash: 2, far: 18, side: 0, cast: 0, cuts: [9, 9, 9] },
      { guard: 3, dash: 2, far: 18, side: 6, cast: 0, cuts: [0, 0, 0] },
    ])
      for (const order of form < 3 ? [undefined] : [undefined, ...['021', '102', '120', '201', '210'].map(orderOf)])
        expect(solves({ form, tip: 0, order } as Lesson, beat, 'seal'), [form, beat.side, order].join(' ')).toBe(true);
});

it('hunts by itself without walking up to them', () => {
  const h = fighter('seal');
  h.linked = true;
  h.journey!.story.choices.push(0);
  h.journey!.hunt!.known.push(0, 1);
  const z = new Zone('shore', 'a'),
    p = z.join('a', h, camps[0]);
  p.hp = p.max;
  z.step();
  beginHunt(z, p, 'trip:20:40:12:1:1:reed:1:0,1');
  let drawn = 0;
  for (let i = 0; i < 60 * HZ && p.trip; i++) {
    p.lastInput = z.t;
    directHunt(z, p);
    z.step();
    if (p.anim === 'inscribe') drawn++;
  }
  expect(p.dead).toBe(0);
  expect(drawn).toBeGreaterThan(30);
  expect(z.settlements.flatMap((s) => Object.values(s.grants)).length).toBeGreaterThanOrEqual(4);
});

/** Grown or not, and under the rules that come with the four slots or not. */
const both = [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
];
it.each(both)('empties camps about as fast as a swordsman, grown: %s, four slots: %s', (grown, four) => {
  const x = camping('seal', grown, four);
  if (process.env.HK_SHOW) writeFileSync(process.env.HK_SHOW + 'seal-camps' + grown + four, String(x));
  expect(x).toBeGreaterThan(0.9);
  expect(x).toBeLessThan(1.1);
});
it.each(both)('beats the guardians about as fast as a swordsman, grown: %s, four slots: %s', (grown, four) => {
  const r = guarding('seal', grown, four),
    label = JSON.stringify(r);
  if (process.env.HK_SHOW) writeFileSync(process.env.HK_SHOW + 'seal' + grown + four, label);
  expect(mean(r.ratios), label).toBeGreaterThan(0.9);
  // With four slots a circle that is not closed yet is lost when she guards or is struck. This player guards every blow, also in
  // the middle of writing, which costs her eight percent against a guardian.
  expect(mean(r.ratios), label).toBeLessThan(four ? 1.12 : 1.1);
  if (!four) return;
  // Her other skills, used between two blows of theirs, make up for a part of it.
  const all = guarding('seal', grown, true, true);
  expect(mean(all.ratios), JSON.stringify(all)).toBeLessThan(mean(r.ratios) - 0.02);
  expect(mean(all.ratios), JSON.stringify(all)).toBeGreaterThan(0.9);
});
