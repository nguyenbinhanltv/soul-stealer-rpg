/** The skills of a fist fighter in the open world: what each does, what breaks it off, and what happens when nobody is there. */
import { describe, expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { rush } from '../../src/world/callings';
import { fresh } from '../../src/world/crafts/craft';
import { chain, full, gains, lastsFor, out, skills, stages, ward, type Chain, type Opener } from '../../src/world/crafts/fist';
import { notice } from '../../src/world/moves';
import { HZ, key, slotKeys } from '../../src/world/protocol';
import { distance, offset } from '../../src/world/shore';
import { slotsOf } from '../../src/world/skills';
import type { Mob } from '../../src/world/zone';
import { field, fighter, stand, type Spot } from './arena';

const ground = (...foes: Spot[]) => stand('fist', ['slash', 'crush'], foes);
type Ground = ReturnType<typeof ground>;
const { q, e, r, f } = slotKeys;
const tough = (g: Ground) => void g.mobs.forEach((m) => Object.assign(m, { hp: 9999, max: 9999 }));
const lost = (m: Mob) => m.max - m.hp;
/** One tick in which the enemies do as they please. */
function step({ p, z }: Ground, keys = 0, x = 0, y = 0) {
  p.input = { x, z: y, keys };
  p.lastInput = z.t;
  z.step();
}
/** This one strikes at him now, from where it stands. */
function struckBy(g: Ground, mob = g.mob) {
  Object.assign(mob, { target: 'me', warn: g.z.t + 1, radius: 5, face: Math.atan2(g.p.x - mob.x, g.p.z - mob.z) });
  const { hp } = g.p;
  step(g);
  return hp - g.p.hp;
}
const opens = (g: Ground, by: Opener) => void (g.craft.link = { by, until: g.z.t + chain.window, family: 'crush' });

it('has four slots with the feature, and one without it, whose page is told nothing new', () => {
  const g = ground(['husk', 0, 3]);
  expect(slotsOf('fist', g.p.craft)).toEqual(['q', 'e', 'r', 'f']);
  expect(g.frame().craft).toEqual({ blows: 0 });
  const old = field(fighter('fist'), ['husk', 0, 30]);
  expect([slotsOf('fist', old.p.craft), old.p.craft]).toEqual([['q'], undefined]);
  for (const keys of [e, r, f, q]) old.tick(keys);
  // There it still needs somebody to go to.
  expect(old.p.anim).toBe('idle');
  expect(new Interest().frame(old.z, old.p, 0)).not.toHaveProperty('craft');
  expect(old.z.events.some((x) => x.type === 'act')).toBe(false);
});

it('takes a rider off and uses the skill in the same press', () => {
  for (const [keys, anim] of [[q, 'rush'], [e, 'ward'], [r, 'quake'], [f, 'chain_thrust']] as const) {
    const g = ground(['husk', 0, 3]);
    g.craft.blows = full;
    opens(g, 'rush');
    g.p.mounted = true;
    g.run(1, keys);
    expect([g.p.mounted, g.p.anim]).toEqual([false, anim]);
  }
});

describe('Song Kình', () => {
  it('goes where he looks when nobody is there, and where he steers', () => {
    const g = ground();
    g.p.face = 1;
    g.run(skills.rush.total, q);
    const there = offset(g.start, 1, rush.length);
    expect([g.p.x, g.p.z]).toEqual([expect.closeTo(there.x, 4), expect.closeTo(there.z, 4)]);
    expect(g.p.refused).toBeUndefined();
    const s = ground();
    s.run(1, q, 0, -1);
    s.run(skills.rush.startup);
    expect(s.p.z).toBeLessThan(s.start.z - rush.length + 0.1);
  });
});

describe('Hộ Thể', () => {
  const stage = stages.ward;
  /** Its ward stands, and nobody holds the enemies still any more. */
  const warded = (...foes: Spot[]) => {
    const g = ground(...(foes.length ? foes : [['brute', 0, 2] as Spot]));
    tough(g);
    g.run(skills.ward.startup + 1, e);
    expect(g.craft.ward).toBeDefined();
    return g;
  };

  it('is raised with nobody there, and gone after two seconds without a blow of its own', () => {
    const g = ground();
    g.run(1, e);
    expect([g.p.anim, g.p.refused]).toEqual(['ward', undefined]);
    g.run(lastsFor(0) - 1);
    expect(g.craft.ward).toBeDefined();
    g.run(1);
    expect(g.craft.ward).toBeUndefined();
    expect(g.came('ward')).toEqual([[stage.begins, 0], [stage.stands, 8], ...[38, 68, 98].map((at) => [stage.still, at]), [stage.gone, lastsFor(0)]]);
    expect(g.came('ward_out')).toEqual([]);
    expect(g.frame().rests).toEqual({ e: skills.ward.cooldown - lastsFor(0) });
  });

  it('stops nothing before frame 8', () => {
    const g = ground(['brute', 0, 2]);
    g.run(skills.ward.startup - 1, e);
    expect(struckBy(g)).toBeGreaterThan(0);
    const late = ground(['brute', 0, 2]);
    late.run(skills.ward.startup, e);
    expect(struckBy(late)).toBe(0);
  });

  it('stops every blow from the front half, and none from behind', () => {
    for (const [x, y, stopped] of [[0, 2, true], [2, 0.2, true], [-2, 0.2, true], [1.4, -1.4, false], [0, -2, false]] as const) {
      const g = ground(['husk', x, y]);
      g.run(skills.ward.startup + 1, e);
      // He turns to whoever is near when he raises it, so he looks away again.
      g.p.face = 0;
      const taken = struckBy(g);
      expect([taken > 0, g.craft.ward?.notches], x + ' ' + y).toEqual([!stopped, +stopped]);
      // A light blow from behind does not take it from him.
      expect(g.craft.ward).toBeDefined();
    }
  });

  it('lasts 0.7 seconds longer for each blow it stops, and lets go by itself after the third', () => {
    const g = warded();
    const began = g.craft.ward!.began;
    struckBy(g);
    expect(g.frame().craft!.ward).toEqual([g.z.t - began + 1, 1]);
    expect(lastsFor(1) - lastsFor(0)).toBe(ward.more);
    while (g.craft.ward) g.run(1);
    expect(g.z.t - began).toBe(lastsFor(1));
    const all = warded();
    for (let i = 0; i < ward.most; i++) expect(struckBy(all)).toBe(0);
    expect(all.p.anim).toBe('ward_hit');
    all.run(1);
    expect([all.p.anim, all.craft.ward]).toEqual(['ward_out', undefined]);
    all.run(skills.ward_out.startup);
    expect(lost(all.mob)).toBeGreaterThan(0);
  });

  it('lets go at the second press, harder and further for every blow it has taken', () => {
    const dealt = [0, 1, 2].map((notches) => {
      const g = warded(['brute', 0, 2]);
      for (let i = 0; i < notches; i++) struckBy(g);
      g.run(20);
      const { hp } = g.mob;
      g.run(1, e);
      expect(g.p.anim).toBe('ward_out');
      g.run(skills.ward_out.startup - 1);
      expect(g.mob.hp).toBe(hp);
      g.run(1);
      return hp - g.mob.hp;
    });
    expect(dealt[0]).toBeGreaterThan(0);
    expect(dealt[1]).toBeGreaterThan(dealt[0]);
    expect(dealt[2]).toBeGreaterThan(dealt[1]);
    expect([...out.reach, ...out.half]).toEqual([...[...out.reach].sort(), ...[...out.half].sort()]);
  });

  it('waits for frame 8 if he lets go too early', () => {
    const g = ground(['brute', 0, 2]);
    g.run(3, e);
    g.run(1, e);
    expect(g.p.anim).toBe('ward');
    g.run(skills.ward.startup - 3);
    expect(g.p.anim).toBe('ward_out');
  });

  it('lets him walk at six tenths, and neither cut nor guard nor use anything else', () => {
    const g = warded(['husk', 0, 25]),
      free = ground(['husk', 0, 25]);
    g.run(20);
    const from = { x: g.p.x, z: g.p.z };
    g.run(30, 0, 1, 0);
    free.run(30, 0, 1, 0);
    expect(distance(from, g.p) / free.gone()).toBeCloseTo(ward.walks, 2);
    const near = warded(['brute', 0, 2]);
    near.p.auto = true;
    near.run(20);
    near.craft.blows = full;
    for (const keys of [key.slash, q, r, f]) {
      near.run(20, keys);
      expect(near.p.anim, String(keys)).toBe('idle');
    }
    expect([lost(near.mob), near.p.refused, near.craft.ward?.notches]).toEqual([0, expect.objectContaining({ slot: 'f', why: 'held' }), 0]);
  });

  it('is gone with all it has taken when he dashes, falls or staggers', () => {
    const g = warded();
    struckBy(g);
    struckBy(g);
    g.run(2, key.dash);
    expect([g.p.anim, g.craft.ward, lost(g.mob)]).toEqual(['dash', undefined, 0]);
    expect(g.came('ward').at(-1)![0]).toBe(stage.gone);
    const s = warded();
    Object.assign(s.p, { poise: 1, steady: 0 });
    s.hurt(20);
    expect([s.p.anim, s.craft.ward]).toEqual(['stagger', undefined]);
    s.run(1);
    expect(s.came('ward').at(-1)![0]).toBe(stage.gone);
    s.run(60);
    expect(lost(s.mob)).toBe(0);
  });

  it('comes to nothing before frame 8 and gives half of its rest back', () => {
    const g = ground(['brute', 0, 2]);
    g.run(skills.ward.startup, e);
    g.hurt();
    expect([g.craft.ward, g.p.rests.e! - g.z.t]).toEqual([undefined, skills.ward.cooldown / 2 - skills.ward.startup + 1]);
    g.run(1);
    expect(g.told.some((x) => x.type === 'broken' && x.skill === 'ward')).toBe(true);
    // The blow that he lets go of can be taken from him just the same.
    const l = warded();
    struckBy(l);
    l.run(20);
    l.run(4, e);
    l.p.immune = 0;
    l.hurt();
    l.run(40);
    expect([lost(l.mob), l.craft.out]).toEqual([0, undefined]);
  });

  it('is seen by the others in his arms, while he stands and while he walks', () => {
    const g = warded(['husk', 0, 25]),
      other = g.z.join('other', fighter('sword'), offset(g.p, 0, 5)),
      seen = () => new Interest().frame(g.z, other, 0).actors.find((a) => a[0] === 'me')!;
    expect(seen()[7]).toBe('ward');
    g.run(30);
    const until = g.craft.ward!.began + lastsFor(0);
    expect([seen()[7], seen()[8]]).toEqual(['ward_hold', until]);
    g.run(5, 0, 0.5, 0);
    expect([g.p.anim, seen()[7], seen()[8]]).toEqual(['run', 'ward_hold', until]);
    while (g.craft.ward) g.run(1);
    expect(seen()[7]).toBe('idle');
  });
});

describe('Địa Chấn', () => {
  const stage = stages.quake,
    { startup, echo, total, cancelFrom } = skills.quake;
  const struck = (...foes: Spot[]) => {
    const g = ground(...foes);
    tough(g);
    g.craft.blows = full;
    g.run(1, r);
    return g;
  };

  it('needs blows that land, and keeps them after the fight', () => {
    const g = ground(['brute', 0, 2]);
    tough(g);
    g.run(1, r);
    expect(g.p.refused).toMatchObject({ slot: 'r', why: 'blows' });
    let ticks = 0;
    while (g.craft.blows < full && ticks++ < 3000) g.run(1, key.slash);
    expect(ticks / HZ).toBeGreaterThan(6);
    expect(ticks / HZ).toBeLessThan(15);
    g.p.auto = false;
    g.mob.hp = 0;
    g.run(20 * HZ);
    expect(g.craft.blows).toBe(full);
    // Whoever only hits the air gathers nothing.
    const air = ground();
    for (let i = 0; i < 200; i++) air.run(1, key.slash);
    expect(air.craft.blows).toBe(0);
  });

  it('strikes the ground with nobody there, and throws them down twice, the second time further out', () => {
    const lone = struck();
    expect([lone.p.anim, lone.p.refused]).toEqual(['quake', undefined]);
    lone.run(startup + echo);
    expect(lone.came('quake')).toEqual([[stage.begins, 0], [stage.strikes, 24], [stage.first, 56], [stage.second, 82], [stage.third, 100], [stage.fourth, 109], [stage.answers, 114]]);
    const g = struck(['husk', 0, 2.5], ['husk', 0, -3.5], ['brute', 2, 0], ['husk', 4, 0]);
    g.run(startup - 1);
    expect(g.mobs.map(lost)).toEqual([0, 0, 0, 0]);
    g.run(1);
    expect(g.mobs.map((m) => lost(m) > 0)).toEqual([true, false, true, false]);
    expect(g.mobs.map((m) => m.anim).slice(0, 3)).toEqual(['fall', 'move', 'stagger']);
    const before = g.mobs.map(lost);
    g.run(echo);
    expect(g.mobs.map((m, i) => lost(m) > before[i])).toEqual([true, true, true, false]);
    expect(g.mobs[1].anim).toBe('fall');
    expect(g.craft.quakes).toEqual([]);
  });

  it('comes to nothing until frame 23 and costs half of what he had', () => {
    const g = struck(['husk', 0, 2]);
    g.run(startup - 1);
    g.hurt();
    g.run(startup + echo);
    expect([lost(g.mob), g.craft.blows, g.craft.quakes]).toEqual([0, full / 2, []]);
    expect(g.told.some((x) => x.type === 'broken' && x.skill === 'quake')).toBe(true);
    expect(g.came('quake')).toEqual([[stage.begins, 0]]);
  });

  it('answers without him once the ground is struck, where he struck it, but not for the dead', () => {
    const g = struck(['husk', 0, 3]);
    g.run(startup);
    expect(g.craft.blows).toBe(0);
    Object.assign(g.p, { poise: 1, steady: 0, immune: 0 });
    g.hurt(20);
    expect(g.p.anim).toBe('stagger');
    const { x, z } = g.p;
    Object.assign(g.p, { x: x + 12 });
    g.run(echo);
    expect(lost(g.mob)).toBeGreaterThan(0);
    const last = g.z.effectsFor(g.p, undefined, new Map());
    expect(last).toEqual([]);
    expect(distance({ x, z }, g.start)).toBeLessThan(0.01);
    const d = struck(['husk', 0, 3]);
    d.run(startup + 10);
    d.hurt(9999);
    d.run(echo);
    expect([lost(d.mob), d.craft.quakes, d.craft.blows]).toEqual([0, [], 0]);
    expect(d.came('quake').at(-1)![0]).toBe(stage.gone);
  });

  it('lets go of him for a dash from frame 40 on', () => {
    for (const at of [10, cancelFrom - 1, cancelFrom]) {
      const g = struck(['brute', 0, 3]);
      g.run(at - 1);
      g.run(1, key.dash);
      expect(g.p.anim, String(at)).toBe(at < cancelFrom ? 'quake' : 'dash');
    }
    expect(cancelFrom).toBeLessThan(total);
  });

  it('answers for each time it was struck, also when the second comes before the first is over', () => {
    const g = struck(['brute', 0, 2]);
    g.run(total);
    g.craft.blows = full;
    g.run(1, r);
    expect(g.craft.quakes).toHaveLength(2);
    g.run(startup + echo);
    expect(g.came('quake').filter(([s]) => s === stage.answers)).toHaveLength(2);
  });
});

describe('Liên Hoàn', () => {
  const [first, second, last] = skills.chain_thrust.marks.hits;
  const follow = (by: Opener, ...foes: Spot[]) => {
    const g = ground(...foes);
    tough(g);
    opens(g, by);
    g.run(1, f);
    return g;
  };

  it('needs a hit with one of the other three within four seconds, and ends as the last of them tells it to', () => {
    const none = ground(['brute', 0, 2]);
    none.run(1, f);
    expect(none.p.refused).toMatchObject({ slot: 'f', why: 'hit' });
    for (const [keys, by, ends, family] of [[q, 'rush', 'chain_thrust', 'crush'], [e, 'ward_out', 'chain_push', 'slash'], [r, 'quake', 'chain_whirl', 'crush']] as const) {
      const g = ground(['brute', 0, 2]);
      tough(g);
      g.craft.blows = full;
      g.run(30, keys);
      if (keys === e) g.run(30, e);
      g.run(30);
      expect(g.craft.link).toMatchObject({ by, family });
      const [who, left, what] = g.frame().craft!.link!;
      expect([who, left > 0 && left <= chain.window, what]).toEqual([by, true, family]);
      g.run(1, f);
      expect([g.p.anim, g.craft.link]).toEqual([ends, undefined]);
    }
    const late = ground(['brute', 0, 2]);
    tough(late);
    late.run(1, q);
    late.run(skills.rush.marks.hits[1]);
    expect(late.craft.link).toBeDefined();
    late.run(chain.window - 1);
    expect(late.craft.link).toBeDefined();
    late.run(1);
    late.run(1, f);
    expect([late.craft.link, late.p.refused?.why]).toEqual([undefined, 'hit']);
  });

  it('strikes on frames 10, 18 and 26, and does not open itself again', () => {
    const g = follow('rush', ['brute', 0, 1.5]);
    const at: number[] = [];
    for (let i = 1, hp = g.mob.hp; i <= skills.chain_thrust.total; i++) {
      g.run(1);
      if (g.mob.hp < hp) at.push(i);
      hp = g.mob.hp;
    }
    expect(at).toEqual([first, second, last]);
    expect([g.p.anim, g.craft.link, g.craft.chain]).toEqual(['idle', undefined, undefined]);
    expect(g.came('chain_thrust')).toEqual([[0, 0], [1, first], [2, second], [3, last]]);
    expect(g.gone()).toBe(0);
  });

  it('goes through a whole line, pushes a group back, or meets all around him', () => {
    const spots: Spot[] = [['husk', 0, 1.5], ['husk', 0.3, 3.9], ['husk', 1.8, 2.4], ['husk', 0, -2.4]];
    const met = (by: Opener) => {
      const g = follow(by, ...spots);
      g.p.face = 0;
      g.run(last - 1);
      const before = g.mobs.map(lost);
      g.run(1);
      return g.mobs.map((m, i) => lost(m) > before[i]);
    };
    expect(met('rush')).toEqual([true, true, false, false]);
    expect(met('ward_out')).toEqual([true, false, true, false]);
    expect(met('quake')).toEqual([true, false, false, true]);
  });

  it('drives the light ones back as far as its table says and no farther, and a brute not at all', () => {
    const g = follow('ward_out', ['husk', 0, 2], ['brute', 0.5, 2.4]);
    g.run(last - 1);
    const away = () => g.mobs.map((m) => distance(m, g.p)),
      far = away();
    // Nobody puts them back where they were, and they do nothing by themselves, so all that moves them is the push.
    const way = Array.from({ length: chain.push.over + 20 }, () => {
      for (const m of g.mobs) Object.assign(m, { until: g.z.t + HZ, warn: 0 });
      step(g);
      return away()[0] - far[0];
    });
    const [husk, brute] = away().map((d, i) => d - far[i]);
    expect(husk).toBeCloseTo(chain.push.metres, 5);
    expect(brute).toBeCloseTo(0, 5);
    expect(way.findIndex((d) => d > chain.push.metres - 1e-6)).toBe(chain.push.over - 1);
  });

  it('comes out where he looks when nobody is there, or where he steers', () => {
    for (const [by, id] of [['rush', 'chain_thrust'], ['ward_out', 'chain_push'], ['quake', 'chain_whirl']] as const satisfies [Opener, Chain][]) {
      const g = ground();
      opens(g, by);
      g.p.face = 1;
      g.run(skills[id].total, f);
      expect([g.p.face, g.p.refused, g.craft.link]).toEqual([1, undefined, undefined]);
      expect(g.came(id)).toHaveLength(4);
    }
    const g = ground();
    opens(g, 'rush');
    g.run(1, f, 1, 0);
    expect(g.p.face).toBeCloseTo(Math.PI / 2, 5);
  });

  it('loses the blows that were still to come when he is struck, and needs another hit then', () => {
    for (const [at, blows] of [[5, 0], [first + 1, 1], [second + 2, 2]] as const) {
      const g = follow('rush', ['brute', 0, 1.5]);
      const hits: number[] = [];
      let { hp } = g.mob;
      for (let i = 1; i <= 60; i++) {
        if (i === at) g.hurt();
        g.run(1);
        if (g.mob.hp < hp) hits.push(i);
        hp = g.mob.hp;
      }
      expect([hits.length, g.craft.link, g.craft.chain], String(at)).toEqual([blows, undefined, undefined]);
      expect(g.told.some((x) => x.type === 'broken')).toBe(at < first);
    }
  });

  it('lets go of him for a dash from frame 30 on', () => {
    for (const at of [12, 29, 30]) {
      const g = follow('rush', ['brute', 0, 3]);
      g.run(at - 1);
      g.run(1, key.dash);
      expect(g.p.anim, String(at)).toBe(at < skills.chain_thrust.cancelFrom ? 'chain_thrust' : 'dash');
    }
  });

  it('lets him guard once both low blows have landed, which costs him the last one, and never in a match', () => {
    const { guards } = chain;
    expect([guards > second, guards < last]).toEqual([true, true]);
    for (const [at, match, guarded] of [[guards - 1, 0, false], [guards, 0, true], [guards, notice, false]] as const) {
      const g = ground(['brute', 0, 1.5]);
      tough(g);
      Object.assign(g.z, { notice: match });
      opens(g, 'rush');
      g.run(1, f);
      g.run(at - 1);
      // It strikes after the last blow of the chain, so it breaks nothing off itself.
      Object.assign(g.z.spawn('husk', offset(g.p, 2, 2)), { warn: g.z.t + 10, radius: 2.65, target: 'me', face: 2 - Math.PI });
      const { hp } = g.mob;
      g.run(1, key.slash);
      expect(g.p.anim, at + ' ' + match).toBe(guarded ? 'guard' : 'chain_thrust');
      g.run(20);
      expect(g.mob.hp === hp, at + ' ' + match).toBe(guarded);
    }
  });
});

it('gathers less from each one after the first of a swing', () => {
  const one = ground(['brute', 0, 2]),
    three = ground(['brute', 0, 2], ['brute', 0.8, 1.8], ['brute', -0.8, 1.8]);
  for (const g of [one, three]) {
    tough(g);
    g.run(12, key.slash);
  }
  expect(one.craft.blows).toBe(gains.cut);
  expect(three.craft.blows).toBeGreaterThan(gains.cut);
  expect(three.craft.blows).toBeLessThan(2 * gains.cut);
});

it('wears an enemy down no faster in better gear', () => {
  const worn = (keys: number, power: number) => {
    const g = ground(['brute', 0, 2]);
    g.p.stats = { ...g.p.stats, power, plain: power };
    g.craft.blows = full;
    opens(g, 'rush');
    Object.assign(g.mob, { hp: 1e6, max: 1e6 });
    let sum = 0;
    const { wear } = g.z.stances;
    g.z.stances.wear = (m, much, ...rest) => ((sum += much), wear.call(g.z.stances, m, much, ...rest));
    g.run(20, keys);
    if (keys === e) g.run(1, e);
    g.run(2 * HZ);
    return sum;
  };
  for (const keys of [q, e, r, f]) {
    const bare = worn(keys, 100);
    expect(bare).toBeGreaterThan(5);
    // Whole points only: each blow may be off by a half.
    expect(Math.abs(worn(keys, 160) - bare), String(keys)).toBeLessThan(1.6);
  }
});

it('keeps nothing of a skill in which he was taken out of the world: a blow meets him as ever, and none of his goes on without him', () => {
  const cases = [
    ...[1, 9, 60].map((at) => [e, 'ward', at] as const),
    ...[1, 7].map((at) => [e, 'ward_out', at] as const),
    ...[1, 20, 30, 113].map((at) => [r, 'quake', at] as const),
    ...[1, 12, 27].map((at) => [f, 'chain_push', at] as const),
  ];
  for (const [keys, skill, at] of cases)
    for (const ticks of [0, 3, 2 * HZ]) {
      const g = ground(['brute', 0, 2.5]),
        { craft, p, z } = g,
        said = [skill, at, ticks].join(' ');
      tough(g);
      craft.blows = full;
      if (skill === 'chain_push') opens(g, 'ward_out');
      if (skill === 'ward_out') g.run(20, e);
      g.run(at, keys);
      expect(!!(craft.ward ?? craft.out ?? craft.chain ?? craft.driven) || craft.quakes.length > 0, said).toBe(true);
      z.remove(p.id);
      for (let i = 0; i < ticks; i++) z.step();
      z.people.set(p.id, p);
      expect([craft.ward, craft.out, craft.chain, craft.driven, craft.quakes], said).toEqual([undefined, undefined, undefined, undefined, []]);
      const { hp } = g.mob;
      g.run(3 * HZ);
      expect(g.mob.hp, said).toBe(hp);
      const had = p.hp;
      g.hurt(20);
      expect([had - p.hp, p.anim], said).toEqual([20, 'hurt']);
    }
});

it('begins with nothing after another set of skills, and keeps what he has through a change of gear', async () => {
  const { equip } = await import('../../src/world/zone');
  const g = ground(['husk', 0, 3]);
  g.craft.blows = 40;
  equip(g.p, structuredClone(g.p.hero));
  expect(g.p.craft!.blows).toBe(40);
  equip(g.p, fighter('sword', undefined, false, true, true));
  expect(g.p.craft).toEqual(fresh());
  equip(g.p, fighter('fist'));
  expect(g.p.craft).toBeUndefined();
});

it('has no skill that does as much as the ordinary blows when he uses nothing else, with all that it needs', () => {
  const dealt = (keys: number, foes: Spot[], each: (g: Ground) => number = () => keys) => {
    const g = ground(...foes),
      { mobs, p, start, z } = g;
    // All that he can have gathered. Without ordinary blows there is little more of it.
    g.craft.blows = full;
    let sum = 0;
    for (let i = 0; i < 40 * HZ; i++) {
      for (const m of mobs) m.hp = m.max = 1e6;
      if (p.until <= z.t) Object.assign(p, start, { face: 0 });
      g.tick(each(g));
      for (const m of mobs) sum += 1e6 - m.hp;
    }
    return sum;
  };
  const alone: Spot[] = [['brute', 0, 2]],
    crowd: Spot[] = [...alone, ['brute', 1.4, 1.8], ['brute', -1.4, 1.8]];
  /** Whatever he can use, as soon as he can. */
  const all = ({ craft, p, z }: Ground) => (craft.link ? f : craft.blows >= full ? r : p.cast <= z.t ? q : (p.rests.e ?? 0) <= z.t || craft.ward ? e : 0);
  for (const foes of [alone, crowd]) {
    const cuts = dealt(key.slash, foes);
    for (const keys of [q, e, r]) {
      const much = dealt(keys, foes);
      expect(much).toBeGreaterThan(20);
      expect(much, String(keys)).toBeLessThan(cuts / 2);
    }
    // Also with the one that follows them, and with all four in turn.
    expect(dealt(q, foes, ({ craft }) => (craft.link ? f : q))).toBeLessThan(cuts);
    expect(dealt(q, foes, all)).toBeLessThan(1.05 * cuts);
  }
});
