import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { features, unlock } from '../../src/world/journey';
import { changeCalling, moves, rush, type Calling } from '../../src/world/callings';
import { freshHero, recipes, type Family, type Hero } from '../../src/world/build';
import { player, type Fighter } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, pack, unpack, type Effect, type Frame, type Kind, type Pose } from '../../src/world/protocol';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { camps, distance, offset, pt, type Point } from '../../src/world/shore';
import { Zone, type Mob } from '../../src/world/zone';
import { solves } from '../../server/world/dojo';
import { Encounter } from '../../server/world/encounter';
import { Interest } from '../../server/world/interest';
import { beginHunt, directHunt } from '../../server/world/autoHunt';
import { Region, type RegionEvent } from '../../server/world/region';

function fighter(calling: Calling, pair?: [Family, Family], grown = false) {
  const h = freshHero('Lam', calling);
  if (grown) {
    Object.assign(h, { xp: 108000, rootKnown: true, owned: Object.keys(recipes) });
    h.mastery = { slash: 960, pierce: 960, crush: 960 };
    Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
  }
  unlock(h, [...features], 0);
  if (pair) h.presets[0].pair = pair;
  return h;
}
/** One fighter on open ground with the enemies put where the test wants them. They only stand there. */
function field(h: Hero, ...at: [Kind, number, number][]) {
  const z = new Zone('shore', 'fist');
  z.mobs.clear();
  const c = camps[0],
    p = z.join('me', h, pt(c.x, c.z));
  p.auto = false;
  const mobs = at.map(([kind, x, y]) => z.spawn(kind as Mob['kind'], pt(c.x + x, c.z + y)));
  const still = () => mobs.forEach((m, i) => Object.assign(m, pt(c.x + at[i][1], c.z + at[i][2]), { next: z.t + HZ, warn: 0 }));
  const tick = (keys = 0, x = 0, y = 0) => {
    p.input = { x, z: y, keys };
    p.lastInput = z.t;
    still();
    z.step();
  };
  z.activeCamps = [0];
  return { z, p, mobs, tick };
}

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
    expect(p.until - 1).toBe(Math.round(moves[calling].pace[0] * HZ));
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
  expect(hits).toEqual([
    [rush.lands[0] * HZ, 34],
    [Math.round(rush.lands[1] * HZ), 30],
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
    { type, ...pt(1, 2), to: pt(3, 4), amount: 3, family: 'pierce', by: 'fist', form: 'narrow', chained: true, remote: true, hurt: true },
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
      expect(solves({ form, tip: 0 } as Parameters<typeof solves>[0], beat, 'fist'), form + ' ' + beat.side).toBe(true);
});

it('stays out of duels until they are fair', () => {
  const events: RegionEvent[] = [],
    region = new Region({ epoch: 'e', limit: 10, area: 'shore' } as never, (e) => events.push(e)),
    { zone } = region,
    seats = region.versus['seats'],
    p = zone.join('me', fighter('fist'));
  seats.set('me', { p } as never);
  expect(() => region.versus.action('me', 'vs:open:slash:touch', [])).toThrow('Võ phu chưa vào giao đấu được');
  expect(region.versus['free']('me')).toBe(false);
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

/** Press what a careful player would: walk up, guard the blow that is due, use the second button when it is ready. */
function fight(z: Zone, p: Fighter, foe: Point | undefined, near = 1.8) {
  const d = foe ? distance(p, foe) : 0,
    walk = foe && d > near ? 1 / d : 0;
  const due = [...z.mobs.values()].some((m) => z.visible(m) && m.warn > z.t && m.warn - z.t <= 6 && distance(m, p) < 13);
  p.input = {
    x: walk * ((foe?.x ?? 0) - p.x),
    z: walk * ((foe?.z ?? 0) - p.z),
    keys: due ? key.slash : foe && z.t >= p.cast ? key.cast : 0,
  };
  p.lastInput = z.t;
}
/** Seconds to empty a camp, from ten metres outside it. */
function clear(calling: Calling, pair: [Family, Family], camp: number, from: number, grown: boolean) {
  const z = new Zone('shore', 'clear'),
    p = z.join('me', fighter(calling, pair, grown), offset(camps[camp], from, 10));
  for (let i = 0; i < 90 * HZ; i++) {
    const foes = [...z.mobs.values()].filter((m) => m.kind !== 'dummy' && z.visible(m) && distance(m.home, camps[camp]) < 8);
    if (i > HZ && !foes.length) return i / HZ;
    foes.sort((a, b) => distance(a, p) - distance(b, p));
    fight(z, p, foes[0] ?? camps[camp]);
    z.step();
  }
  return 90;
}
function guardian(calling: Calling, pair: [Family, Family], stage: number, grown: boolean) {
  const r = new Encounter(
    {
      id: randomUUID(),
      seed: 4,
      v: 1,
      kind: stage < 2 ? 'kiln' : 'palace',
      step: stage < 2 ? stage : stage - 2,
      hard: false,
      members: ['me'],
      expires: Date.now() + 86400000,
    },
    0,
  );
  const z = r.zone,
    p = z.join('me', fighter(calling, pair, grown), { x: 0, z: 33 });
  while (z.t < 240 * HZ && !r.won && !p.dead) {
    const v = r.view(),
      boss = r.enemies.find((e) => e.hp > 0 && v.hint.includes(e.name)) ?? r.enemies.find((e) => e.hp > 0)!;
    const left = v.shield ? v.marks.filter((m) => !m.done) : [];
    if (v.choice) r.choose(p, 'boat');
    const next = left[0];
    fight(z, p, next ?? boss, next ? 0.45 : 1.8);
    // The bell only opens to a blow by hand, struck next to the anchor.
    if (v.shield && p.input.keys === key.cast) p.input.keys = 0;
    if (stage === 2 && v.shield && v.marks[0].done && next && distance(p, next) <= 0.45) p.input.keys = key.slash;
    z.step();
  }
  return { won: r.won, seconds: z.t / HZ };
}
const pairs: [Family, Family][] = [
  ['slash', 'crush'],
  ['slash', 'pierce'],
  ['pierce', 'crush'],
];
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

it.each([false, true])('empties camps and beats the guardians about as fast as a swordsman, grown: %s', (grown) => {
  const field = (calling: Calling) =>
    mean(pairs.flatMap((pair) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((camp) => [0, 1, 2, 3, 4, 5].map((from) => clear(calling, pair, camp, from, grown)))));
  const boss = (calling: Calling) =>
    [0, 1, 2, 3, 4].map((stage) =>
      mean(
        pairs.map((pair) => {
          const { won, seconds } = guardian(calling, pair, stage, grown);
          expect(won, calling + ' ' + stage + ' ' + pair).toBe(true);
          return seconds;
        }),
      ),
    );
  const camp = field('fist') / field('sword'),
    [a, b] = [boss('fist'), boss('sword')],
    ratios = a.map((x, i) => x / b[i]);
  const label = JSON.stringify({ camp, ratios, a, b });
  if (process.env.HK_SHOW) writeFileSync(process.env.HK_SHOW + grown, label);
  for (const r of [camp, mean(ratios)]) {
    expect(r, label).toBeGreaterThan(0.9);
    expect(r, label).toBeLessThan(1.1);
  }
});

it('comes back from a change of calling as it was', () => {
  const h = fighter('fist'),
    p = player('a', h);
  expect([p.max, p.stats.poise, p.calling]).toEqual([140, 40, 'fist']);
  changeCalling(h, 'sword', 0);
  expect(player('a', h)).toMatchObject({ max: 120, poise: 30, calling: 'sword' });
});
