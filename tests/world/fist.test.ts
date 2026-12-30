import { expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { changeCalling, rush } from '../../src/world/callings';
import { combos, frameData } from '../../src/world/moves';
import type { Hero } from '../../src/world/build';
import { player } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, pack, unpack, type Effect, type Frame, type Pose } from '../../src/world/protocol';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { camps, distance, pt, type Point } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { orderOf, type Lesson } from '../../src/world/teaching';
import { solves } from '../../server/world/dojo';
import { Interest } from '../../server/world/interest';
import { beginHunt, directHunt } from '../../server/world/autoHunt';
import { Region } from '../../server/world/region';
import { camping, field, fighter, guarding, mean } from './arena';

it('strikes within 2.4 metres and at its own pace', () => {
  for (const [calling, d, lands] of [
    ['fist', 2.35, true],
    ['fist', 2.5, false],
    ['sword', 2.9, true],
  ] as const) {
    const { p, mobs, tick } = field(fighter(calling), ['brute', 0, d]);
    p.face = 0;
    tick(key.slash);
    expect(p.anim).toBe('slash_1');
    expect(p.until - 1).toBe(combos[calling][0].total);
    p.attackFace = 0;
    for (let i = 0; i < 20; i++) tick();
    expect(mobs[0].hp < mobs[0].max, calling + ' ' + d).toBe(lands);
  }
});

it('rushes five metres and lands one blow of each system', () => {
  const { z, p, mobs, tick } = field(fighter('fist', ['crush', 'slash']), ['husk', 0, 6.2]);
  mobs[0].hp = mobs[0].max = 500;
  const from = { x: p.x, z: p.z };
  tick(key.cast);
  expect(p.anim).toBe('rush');
  const hits: [number, number][] = [];
  for (let i = 1, hp = 500; i <= 40; i++) {
    tick();
    if (mobs[0].hp < hp) hits.push([i, hp - mobs[0].hp]);
    hp = mobs[0].hp;
  }
  expect(distance(from, p)).toBeCloseTo(4.9, 1);
  // Phá, then Trảm with its half more on a husk.
  const [first, second] = frameData.fist.rush.marks.hits;
  expect(hits).toEqual([
    [first, 34],
    [second, 30],
  ]);
  expect(Object.keys(mobs[0].credit)).toEqual(['me']);
  expect(mobs[0].credit.me.family).toBe('crush');
  expect(p.cast - z.t).toBe(3.5 * HZ - 40);
  expect(z.events.filter((e) => e.type === 'cast')).toEqual([]);
});

it('does not rush without an enemy, and not past one that stands close', () => {
  const far = field(fighter('fist'), ['husk', 0, 6.6]);
  far.tick(key.cast);
  expect(far.p.anim).not.toBe('rush');
  expect(far.p.cast).toBe(0);
  const near = field(fighter('fist'), ['brute', 0, 1]),
    from = { x: near.p.x, z: near.p.z };
  near.tick(key.cast);
  for (let i = 0; i < 40; i++) near.tick();
  expect(distance(from, near.p)).toBeLessThan(0.01);
  expect(near.mobs[0].hp).toBe(near.mobs[0].max - 20 - 34);
});

it('gives up what is left of a rush for a dash, a guard, a heavy blow or death', () => {
  const start = () => {
    const f = field(fighter('fist'), ['brute', 0, 4]);
    f.tick(key.cast);
    return f;
  };
  const rest = (f: ReturnType<typeof field>) => {
    for (let i = 0; i < 40; i++) f.tick();
    return f.mobs[0].max - f.mobs[0].hp;
  };
  const dash = start();
  dash.tick(key.dash, -1);
  expect(rest(dash)).toBe(0);
  const steady = start();
  steady.z['hurt'](steady.p, 5);
  expect(steady.p.anim).toBe('rush');
  expect(rest(steady)).toBe(54);
  const broken = start();
  broken.p.poise = 0;
  broken.z['hurt'](broken.p, 5);
  expect(broken.p.anim).toBe('hurt');
  expect(rest(broken)).toBe(0);
  const dead = start();
  dead.z['hurt'](dead.p, 999);
  expect(rest(dead)).toBe(0);
});

it('sends the calling and the open windows to the page', () => {
  const { z, p, mobs, tick } = field(fighter('fist'), ['wisp', 0, 5]);
  tick();
  Object.assign(p.artState, { turn: z.t + 100, chase: z.t + 40 });
  const f = new Interest().frame(z, p, 0),
    [me, foe] = ['me', mobs[0].id].map((id) => unpack(f.actors.find((a) => a[0] === id)!));
  expect(me.calling).toBe('fist');
  expect(foe.calling).toBeUndefined();
  expect(f).toMatchObject({ turn: 101, chase: 41 });
  expect(pack({ ...me, calling: 'sword' })).toHaveLength(13);
  const back = decodeFrame(
    encodeFrame({ ...f, events: [{ type: 'palm', ...pt(1, 2), to: pt(1, 3), amount: 2, family: 'crush' }] }) as Uint8Array,
  );
  expect(back.events).toEqual([{ type: 'palm', ...pt(1, 2), to: pt(1, 3), amount: 2, family: 'crush' }]);
  expect(unpack(back.actors.find((a) => a[0] === 'me')!).calling).toBe('fist');
});

it('tells the shape of the third blow, who struck it and what he wears', () => {
  for (const [calling, sweep, shape, anim] of [
    ['fist', false, 'narrow', 'slash_3n'],
    ['fist', true, 'wide', 'slash_3w'],
    ['sword', true, 'wide', 'slash_3w'],
    ['seal', false, 'narrow', 'slash_3n'],
  ] as const) {
    const h = fighter(calling, undefined, true);
    h.presets[0].sweep = sweep;
    const { z, p, tick } = field(h, ['brute', 0, 1.5]);
    const seen = new Set<string>(),
      blows: Effect[] = [];
    for (let i = 0; i < 120; i++) {
      tick(key.slash);
      seen.add(p.anim);
      for (const e of z.events) if (e.type === 'swing' && !blows.includes(e)) blows.push(e);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['slash_1', 'slash_2', anim]));
    expect(seen).not.toContain('slash_3');
    expect(blows.map((e) => e.amount).slice(0, 3)).toEqual([1, 2, 3]);
    expect(blows.map((e) => e.form).slice(0, 3)).toEqual([undefined, undefined, shape]);
    for (const e of blows) expect(e.by).toBe(calling === 'sword' ? undefined : calling);
    const f = new Interest().frame(z, p, 1);
    const me = unpack(f.actors.find((a) => a[0] === 'me')!);
    expect(me.weapon).toBe(calling === 'sword' ? undefined : 'sun');
    const back = decodeFrame(encodeFrame({ ...f, events: blows }) as Uint8Array).events;
    expect(back.map((e) => [e.by, e.form])).toEqual(blows.map((e) => [e.by, e.form]));
  }
  // Every kind of event with everything it can carry comes back as it was, a chained blow included.
  const { z, p } = field(fighter('fist')),
    f = new Interest().frame(z, p, 1);
  const events: Effect[] = (['swing', 'parry', 'heal', 'rush', 'palm', 'ascend'] as const).flatMap((type) => [
    { type, ...pt(1, 2) },
    {
      type,
      ...pt(1, 2),
      to: pt(3, 4),
      amount: 3,
      family: 'pierce',
      by: 'fist',
      form: 'narrow',
      chained: true,
      remote: true,
      hurt: true,
    },
    { type, ...pt(1, 2), by: 'seal', form: 'wide' },
  ]);
  expect(decodeFrame(encodeFrame({ ...f, events }) as Uint8Array).events).toEqual(events);
});

it('keeps what is sent as it was while callings are closed', () => {
  const h = fighter('fist', undefined, true);
  h.journey!.features = h.journey!.features.filter((x) => x !== 'classes');
  const { z, p, tick } = field(h, ['brute', 0, 1.5]);
  const seen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    tick(key.slash);
    seen.add(p.anim);
    for (const e of z.events) expect([e.by, e.form, e.chained]).toEqual([undefined, undefined, undefined]);
  }
  expect(seen).toContain('slash_3');
  expect(pack(p)).toHaveLength(13);
});

it('shows everybody on the dock who goes through a door', () => {
  for (const open of [true, false]) {
    const region = new Region({ epoch: 'e', limit: 10, area: 'shore' } as never, () => {}),
      h = fighter('fist');
    if (!open) h.journey!.features = h.journey!.features.filter((x) => x !== 'classes');
    const p = region.zone.join('me', h);
    region['actors'].set('me', { p } as never);
    const next = structuredClone(h);
    next.version++;
    next.journey!.book.passed++;
    region.handle({ op: 'update', id: 'me', hero: next });
    expect(p.hero.journey!.book.passed).toBe(1);
    expect(region.zone.events.map((e) => e.type)).toEqual(open ? ['ascend'] : []);
  }
});

/** The page and the server with a line between them: every key and frame takes `lag` ticks, more or less. */
function online(h: Hero, action: number, lag: number, wobble: number, foe: number) {
  const { z, p, mobs, tick } = field(h, ['brute', 0, foe]),
    interest = new Interest(),
    page = new LocalMotion(),
    keys: [number, number][] = [],
    frames: [number, Frame, Pose, Pose[]][] = [];
  let seen: [Frame, Pose, Pose[]] | undefined,
    ack = 0,
    last: Point | undefined,
    jump = 0,
    back = 0;
  p.face = 0;
  for (let i = 0; i < 150; i++) {
    let press = 0;
    while (keys[0]?.[0] <= i) {
      press |= keys.shift()![1];
      ack = 1;
    }
    tick(press);
    if (i % 3 === 0) {
      const f = interest.frame(z, p, ack);
      frames.push([
        Math.max(frames.at(-1)?.[0] ?? 0, i + lag + ((i * 7) % (wobble + 1))),
        f,
        { ...unpack(pack(p)) },
        mobs.map((m) => unpack(pack(m))),
      ]);
    }
    const now = 1000 + (i * 1000) / HZ;
    while (frames[0]?.[0] <= i) {
      const [, f, self, actors] = frames.shift()!;
      seen = [{ ...f, transit: lag }, self, actors];
      page.receive(seen[0], self, now);
    }
    if (!seen) continue;
    if (i === 60) {
      page.press(1, { ...neutral(), keys: action, z: action === key.dash ? 1 : 0 }, now, ...seen);
      keys.push([i + lag, action]);
    }
    page.advance(1 / HZ, now, pt(0, 0), seen[0], seen[1]);
    const at = { ...page.position };
    if (last) {
      jump = Math.max(jump, distance(at, last));
      back = Math.max(back, last.z - at.z);
    }
    last = at;
  }
  return { jump, back, off: distance(last!, p), went: p.z - camps[0].z };
}
it('leads a rush on the page without a jolt on a slow and uneven line, no worse than a dash', () => {
  for (const [lag, wobble] of [
    [2, 0],
    [6, 3],
    [9, 6],
  ])
    for (const foe of [2, 4, 6.2]) {
      const dash = online(fighter('sword'), key.dash, lag, wobble, foe),
        r = online(fighter('fist'), key.cast, lag, wobble, foe),
        label = JSON.stringify({ lag, wobble, foe, dash, r });
      expect(r.went, label).toBeCloseTo(Math.min(5, foe - rush.gap), 1);
      expect(r.off, label).toBeLessThan(0.05);
      expect(r.jump, label).toBeLessThanOrEqual(dash.jump + 0.02);
      expect(r.back, label).toBeLessThanOrEqual(dash.back + 0.02);
    }
});

it('learns and shows every lesson with bare hands', () => {
  for (const form of [0, 1, 2, 3])
    for (const beat of [
      { guard: 3, dash: 2, far: 18, side: 0, cast: 0, cuts: [9, 9, 9] },
      { guard: 3, dash: 2, far: 18, side: 6, cast: 0, cuts: [0, 0, 0] },
    ])
      for (const order of form < 3 ? [undefined] : [undefined, ...['021', '102', '120', '201', '210'].map(orderOf)])
        expect(solves({ form, tip: 0, order } as Lesson, beat, 'fist'), [form, beat.side, order].join(' ')).toBe(true);
});

it('hunts by itself from arm’s length', () => {
  const h = fighter('fist');
  h.linked = true;
  h.journey!.story.choices.push(0);
  h.journey!.hunt!.known.push(0, 1);
  const z = new Zone('shore', 'a'),
    p = z.join('a', h, camps[0]);
  p.hp = p.max;
  z.step();
  beginHunt(z, p, 'trip:20:40:12:1:1:reed:1:0,1');
  let rushed = 0;
  for (let i = 0; i < 60 * HZ && p.trip; i++) {
    p.lastInput = z.t;
    directHunt(z, p);
    z.step();
    if (p.anim === 'rush') rushed++;
  }
  expect(p.dead).toBe(0);
  expect(rushed).toBeGreaterThan(30);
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
  const x = camping('fist', grown, four);
  if (process.env.HK_SHOW) writeFileSync(process.env.HK_SHOW + 'fist-camps' + grown + four, String(x));
  expect(x).toBeGreaterThan(0.93);
  expect(x).toBeLessThan(1);
});
it.each(both)('beats the guardians about as fast as a swordsman, grown: %s, four slots: %s', (grown, four) => {
  const r = guarding('fist', grown, four),
    label = JSON.stringify(r);
  if (process.env.HK_SHOW) writeFileSync(process.env.HK_SHOW + 'fist' + grown + four, label);
  expect(mean(r.ratios), label).toBeGreaterThan(0.9);
  expect(mean(r.ratios), label).toBeLessThan(1.08);
});

it('comes back from a change of calling as it was', () => {
  const h = fighter('fist'),
    p = player('a', h);
  expect([p.max, p.stats.poise, p.calling]).toEqual([140, 40, 'fist']);
  changeCalling(h, 'sword', 0);
  expect(player('a', h)).toMatchObject({ max: 120, poise: 30, calling: 'sword' });
});
