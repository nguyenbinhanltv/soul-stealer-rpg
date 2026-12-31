/** With the switch `skills_still`: the Q of each calling that keeps his feet where they are, and leaves something out there. */
import { describe, expect, it } from 'vitest';
import type { Calling } from '../../src/world/callings';
import { fresh } from '../../src/world/crafts/craft';
import { full, skills as fists, stages as fist, thunder } from '../../src/world/crafts/fist';
import { shines, skills as seals, star } from '../../src/world/crafts/seal';
import { moon, skills as swords, stages as sword } from '../../src/world/crafts/sword';
import { features, requested, trials } from '../../src/world/journey';
import { key, slotKeys } from '../../src/world/protocol';
import { distance, offset } from '../../src/world/shore';
import { frameData, type Move } from '../../src/world/moves';
import { skillIn, skillsOf, slotsOf } from '../../src/world/skills';
import { stance } from '../../src/world/stances';
import type { Mob } from '../../src/world/zone';
import { looks } from '../../src/ui/crafts';
import { stand, type Spot } from './arena';

const { q, e, r, f } = slotKeys;
const ground = (calling: Calling, ...foes: Spot[]) => stand(calling, ['slash', 'crush'], foes, true);
type Ground = ReturnType<typeof ground>;
const tough = (g: Ground) => (g.mobs.forEach((m) => Object.assign(m, { hp: 9999, max: 9999 })), g);
const lost = (m: Mob) => m.max - m.hp;
const theirs = { sword: 'moon', fist: 'thunder', seal: 'star' } as const;
const before = { sword: 'thrust', fist: 'rush', seal: 'shift' } as const;
const callings = ['sword', 'fist', 'seal'] as const;

it('is off unless somebody asks for it by its name, and then only Q is another one', () => {
  expect(requested('all')).toEqual([...features]);
  expect(requested('all,skills_still')).toEqual([...features, ...trials]);
  expect(requested('skills,skills_still')).toEqual(['skills', 'skills_still']);
  for (const calling of callings) {
    const [old, now] = [fresh(), fresh(true)].map((craft) => skillsOf(calling, craft).map(({ id }) => id));
    expect(old).toContain(before[calling]);
    expect(old).not.toContain(theirs[calling]);
    expect(now).toContain(theirs[calling]);
    expect(now).not.toContain(before[calling]);
    expect(now.filter((id) => !old.includes(id)).every((id) => id === theirs[calling] || id === 'moon_shut')).toBe(true);
    expect(slotsOf(calling, fresh(true))).toEqual(['q', 'e', 'r', 'f']);
    expect(skillIn(calling, 'q', fresh())!.id).toBe(before[calling]);
    expect(skillIn(calling, 'q', fresh(true))!.id).toBe(theirs[calling]);
    // Whoever has it is told so, and nobody else.
    expect(ground(calling, ['husk', 0, 3]).frame().craft).toMatchObject({ still: true });
    expect(stand(calling, ['slash', 'crush'], [['husk', 0, 3]]).frame().craft).not.toHaveProperty('still');
  }
});

it('is shown nowhere as one that everybody has', () => {
  for (const calling of callings)
    for (const [id, look] of Object.entries(looks[calling].skills)) expect(!!look!.trial, id).toBe(!!(frameData[calling] as Record<string, Move>)[id].stays);
});

it.each(callings)('leaves the feet of a %s where they are, whoever is there and whichever way he steers', (calling) => {
  for (const foes of [[], [['husk', 0, 1]], [['brute', 0, 3.5]], [['husk', 2, 6]]] as Spot[][]) {
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [-1, -1]]) {
      const g = tough(ground(calling, ...foes));
      g.run(1, q, x, y);
      expect(g.p.anim).toBe(theirs[calling]);
      const { total } = skillIn(calling, 'q', fresh(true))!.move,
        // The step he was taking as he pressed is still his own.
        from = { x: g.p.x, z: g.p.z };
      expect(g.gone()).toBeLessThan(0.11);
      g.run(total - 1, 0, x, y);
      expect(distance(from, g.p)).toBeCloseTo(0, 5);
      // After that he goes on.
      g.run(20, 0, x, y);
      if (x || y) expect(distance(from, g.p)).toBeGreaterThan(0.5);
    }
  }
});

it('takes a rider off and uses it in the same press', () => {
  for (const calling of callings) {
    const g = tough(ground(calling, ['husk', 0, 3]));
    g.p.mounted = true;
    g.run(1, q);
    expect([g.p.mounted, g.p.anim]).toEqual([false, theirs[calling]]);
  }
});

it('comes to nothing if he dashes before it has struck, and goes on without him afterwards', () => {
  for (const calling of callings) {
    const id = theirs[calling],
      { startup, total } = skillIn(calling, 'q', fresh(true))!.move,
      early = tough(ground(calling, ['brute', 0, 3]));
    early.run(startup - 4, q);
    early.run(1, key.dash);
    early.run(120);
    expect(lost(early.mob), id).toBe(0);
    expect(early.told.some((x) => x.type === 'broken' && x.skill === id), id).toBe(true);
    const late = tough(ground(calling, ['brute', 0, 3]));
    late.run(total, q);
    const first = lost(late.mob);
    expect(first, id).toBeGreaterThan(0);
    late.run(1, key.dash);
    if (calling === 'fist') {
      late.run(60);
      expect(lost(late.mob)).toBeGreaterThan(first);
    } else expect(late.frame().craft).toHaveProperty(id);
  }
});

describe('Huyền Nguyệt', () => {
  const stage = sword.moon,
    { startup, total, cooldown } = swords.moon,
    shuts = swords.moon_shut.startup;

  it('cuts across the way he looks, on the nearest enemy, and strikes nobody in between', () => {
    const g = tough(ground('sword', ['brute', 0, 5], ['brute', 1.9, 5], ['brute', 3, 5], ['brute', 0, 7]));
    g.run(startup, q);
    expect(g.mobs.map(lost)).toEqual([0, 0, 0, 0]);
    g.run(1);
    const [a, b, c, d] = g.mobs.map(lost);
    expect([a > 0, b, c, d]).toEqual([true, a, 0, 0]);
    expect(g.came('moon')).toEqual([[stage.begins, 0], [stage.opens, startup]]);
  });

  it('opens before him with nobody there, and leaves alone whom he steers away from', () => {
    const g = tough(ground('sword', ['brute', 0, 3]));
    g.run(total, q, 0, -1);
    expect(lost(g.mob)).toBe(0);
    expect(distance(g.craft.moon!.at, offset(g.p, Math.PI, moon.ahead))).toBeCloseTo(0, 5);
  });

  it('shuts on whoever stands around it when he presses again, once, with nothing to wait for', () => {
    const g = tough(ground('sword', ['brute', 0, 4], ['brute', 0, 5.4], ['brute', 0, 6.4]));
    g.run(total + 10, q);
    const first = lost(g.mob);
    expect(g.frame().craft).toMatchObject({ moon: expect.any(Number) });
    expect(g.mobs.map(lost)).toEqual([first, 0, 0]);
    g.run(1, q);
    // Only his hand is busy.
    expect(g.p.anim).toBe('idle');
    expect(g.frame().craft).toMatchObject({ shutting: swords.moon_shut.total });
    g.run(shuts - 1);
    expect(lost(g.mob)).toBe(first);
    g.run(1);
    const both = lost(g.mob);
    expect((both - first) / first).toBeCloseTo(moon.close / moon.power, 0);
    expect(g.mobs.map(lost)).toEqual([both, both - first, 0]);
    expect(g.craft.moon).toBeUndefined();
    // The rest counts from the first press.
    g.run(1, q);
    expect(g.p.anim).toBe('idle');
    g.run(cooldown);
    g.run(1, q);
    expect(g.p.anim).toBe('moon');
  });

  it('shuts as soon as it hangs if he is early, and while he cuts or walks', () => {
    const g = tough(ground('sword', ['brute', 0, 4]));
    g.run(5, q);
    g.run(1, q);
    g.run(startup + shuts);
    expect(g.came('moon').map(([n]) => n)).toEqual([stage.begins, stage.opens, stage.called, stage.shuts]);
    const walks = tough(ground('sword', ['brute', 0, 4]));
    walks.run(total, q);
    walks.run(1, key.slash);
    walks.run(3);
    const { anim } = walks.p;
    walks.run(1, q);
    expect([anim, walks.p.anim]).toEqual(['slash_1', 'slash_1']);
    walks.run(shuts + 2);
    expect(walks.craft.moon).toBeUndefined();
  });

  it('breaks the stance of a wisp, that of a husk with one cut more, and of nobody greater', () => {
    for (const [kind, alone, more] of [['wisp', true, true], ['husk', false, true], ['brute', false, false]] as const) {
      const g = tough(ground('sword', [kind, 0, 4]));
      g.run(total + 2, q);
      expect(g.z.stances.open(g.mob, g.z.t), kind).toBe(0);
      g.run(shuts + 1, q);
      const broken = () => g.z.stances.open(g.mob, g.z.t) > 0;
      expect(broken(), kind + ' ' + stance.whole[kind]).toBe(alone);
      Object.assign(g.p, { z: g.start.z + 2.6 });
      g.run(24, key.slash);
      expect(broken(), kind).toBe(more);
    }
  });

  it('fades by itself without hurting anybody, when he is too far away, and with him', () => {
    const g = tough(ground('sword', ['brute', 0, 4]));
    g.run(total, q);
    const first = lost(g.mob);
    g.run(moon.lasts);
    expect([g.craft.moon, lost(g.mob)]).toEqual([undefined, first]);
    expect(g.came('moon').at(-1)).toEqual([stage.fades, startup + moon.lasts]);
    const far = tough(ground('sword', ['brute', 0, 4]));
    far.run(total, q);
    far.p.z -= moon.holds;
    far.run(1);
    expect(far.craft.moon).toBeUndefined();
    const dead = tough(ground('sword', ['brute', 0, 4]));
    dead.run(total, q);
    dead.hurt(9999);
    dead.run(1);
    expect(dead.craft.moon).toBeUndefined();
  });
});

describe('Thốn Lôi', () => {
  const { startup, echo } = fists.thunder,
    stage = fist.thunder;

  it('goes straight through everybody, and thunders where it has met the first', () => {
    const g = tough(ground('fist', ['brute', 0, 2], ['brute', 0.5, 3.8], ['brute', 1.9, 3], ['brute', 0, 6]));
    g.run(startup, q);
    expect(g.mobs.map(lost)).toEqual([0, 0, 0, 0]);
    g.run(1);
    const first = g.mobs.map(lost);
    expect(first.map((n) => n > 0)).toEqual([true, true, false, false]);
    g.run(echo - 1);
    expect(g.mobs.map(lost)).toEqual(first);
    g.run(1);
    expect(g.mobs.map((m, i) => lost(m) > first[i])).toEqual([true, false, false, false]);
    expect(g.came('thunder')).toEqual([[stage.begins, 0], [stage.strikes, startup], [stage.answers, startup + echo]]);
  });

  it('clings to the first it has met, and stays where he falls', () => {
    for (const falls of [false, true]) {
      const g = ground('fist'),
        at = (away: number) => ({ x: g.start.x, z: g.start.z + away }),
        m = g.z.spawn('brute', at(3.6));
      Object.assign(m, { hp: 9999, max: 9999, next: Infinity });
      g.run(startup + 1, q);
      expect(lost(m)).toBeGreaterThan(0);
      const first = lost(m);
      // He walks up to him, farther than the thunder is wide.
      for (let i = 1; i < 20; i++) {
        Object.assign(m, at(3.6 - i * 0.12));
        g.run(1);
      }
      if (falls) g.z.mobs.delete(m.id);
      expect(distance(g.craft.bolts[0].at!, at(3.6 - 19 * 0.12))).toBeLessThan(0.2);
      g.run(echo - 19);
      expect(lost(m) > first).toBe(!falls);
      expect(g.came('thunder').at(-1)).toEqual([stage.answers, startup + echo]);
    }
  });

  it('follows whom he has chosen until it strikes, and nobody he has steered away from', () => {
    for (const steers of [false, true]) {
      const g = tough(ground('fist', ['brute', 0, 3])),
        m = g.mob;
      // He walks by, out of the way of a blow that goes on as it was begun.
      for (let i = 0; i <= startup; i++) {
        m.x = g.start.x + (i / startup) * 1.8;
        m.z = g.start.z + 3;
        g.run(1, i ? 0 : q, 0, steers && !i ? -1 : 0);
      }
      g.run(1);
      expect(lost(m) > 0).toBe(!steers);
    }
  });

  it('is as strong as Song Kình, and thunders at its end with nobody there', () => {
    const old = tough(stand('fist', ['slash', 'crush'], [['brute', 0, 2]]) as Ground),
      now = tough(ground('fist', ['brute', 0, 2]));
    old.run(80, q);
    now.run(80, q);
    expect(lost(now.mob)).toBe(lost(old.mob));
    const alone = ground('fist');
    alone.run(startup + 1, q);
    expect(distance(alone.craft.bolts[0].at!, offset(alone.start, 0, thunder.reach))).toBeCloseTo(0, 5);
    alone.run(echo);
    expect(alone.craft.bolts).toEqual([]);
  });

  it('opens Liên Hoàn as Song Kình does', () => {
    const g = tough(ground('fist', ['brute', 0, 2]));
    g.run(startup + 2, q);
    expect(g.craft.link?.by).toBe('rush');
    g.run(fists.thunder.total);
    g.run(1, f);
    expect(g.p.anim).toBe('chain_thrust');
  });

  it('goes on while he does something else, but not without him', () => {
    const g = tough(ground('fist', ['brute', 0, 2]));
    g.run(startup + 2, q);
    const first = lost(g.mob);
    g.hurt(9999);
    g.run(echo + 2);
    expect([lost(g.mob), g.came('thunder').at(-1)![0]]).toEqual([first, stage.gone]);
  });
});

describe('Điểm Tinh', () => {
  const { startup, total } = seals.star,
    act = (g: Ground, n: number) => g.told.filter((x) => x.type === 'act' && x.skill === 'star' && x.amount === n).length;

  it('needs no circle, and falls on the nearest one far away or before her', () => {
    const g = tough(ground('seal', ['brute', 0, 8], ['brute', 1.5, 8], ['brute', 0, 4 + star.far]));
    g.run(startup, q);
    expect(lost(g.mob)).toBe(0);
    g.run(1);
    const [a, b, c] = g.mobs.map(lost);
    expect([a > 0, b, c]).toEqual([true, a, 0]);
    expect(g.frame().craft).toMatchObject({ star: { left: star.lasts } });
    const alone = ground('seal');
    alone.run(total, q);
    expect(distance(alone.craft.star!.at, offset(alone.start, 0, star.ahead))).toBeCloseTo(0, 5);
    alone.run(star.lasts);
    expect(alone.craft.star).toBeUndefined();
  });

  it('goes to somebody outside her circle if there is one, for the sake of the line', () => {
    for (const [away, goes] of [[7, 7], [20, 3]] as const) {
      const g = tough(ground('seal', ['brute', 0, 3], ['brute', 0, away])),
        circle = { x: g.start.x, z: g.start.z + 2, radius: 3 };
      g.z.drawn = () => [circle] as unknown as ReturnType<typeof g.z.drawn>;
      g.run(2, q);
      expect(g.craft.dab!.at.z - g.start.z).toBeCloseTo(goes, 5);
    }
  });

  it('strikes along the line with each beat, everybody once and nobody twice', () => {
    const g = tough(ground('seal', ['brute', 0, 9]));
    g.run(total, q);
    // Then she draws at her side of the line.
    Object.assign(g.p, { cast: 0 });
    g.z.rings.length = 0;
    const lone = tough(ground('seal', ['brute', 0, 5]));
    lone.run(seals.inscribe.total, e);
    const ring = { ...lone.z.rings[0] };
    const at = (away: number, side = 0) => ({ x: g.start.x + side, z: g.start.z + away });
    Object.assign(ring, at(2), { by: 'me', systems: [ring.systems[0]], next: g.z.t + 5 });
    const between = g.z.spawn('brute', at(6.5)),
      beside = g.z.spawn('brute', at(6.5, 2)),
      inside = g.z.spawn('brute', at(2));
    for (const m of [between, beside, inside]) Object.assign(m, { hp: 9999, max: 9999, next: Infinity });
    g.z.rings.push(ring);
    const { beat } = ring,
      start = [between, beside, inside].map(lost);
    for (let i = 0; i < 60 && ring.beat === beat; i++) g.run(1);
    expect(ring.beat).toBe(beat + 1);
    const now = [between, beside, inside].map((m, i) => lost(m) - start[i]);
    expect(now[0]).toBeGreaterThan(0);
    expect(now).toEqual([now[0], 0, now[0]]);
    expect(act(g, shines.beats)).toBe(1);
  });

  it('drives a light one away from her feet, and no heavy one', () => {
    for (const [kind, goes] of [['husk', true], ['brute', false]] as const) {
      const g = tough(ground('seal'));
      const m = g.z.spawn(kind, { x: g.start.x, z: g.start.z + 1 });
      Object.assign(m, { hp: 9999, max: 9999, next: Infinity, target: '' });
      g.run(startup + 1, q);
      const d = distance(m, g.start);
      expect(distance(g.craft.star!.at, g.start)).toBeCloseTo(0, 5);
      expect(lost(m)).toBeGreaterThan(0);
      g.run(star.push.over);
      expect(distance(m, g.start) - d > star.push.metres / 2, kind).toBe(goes);
    }
  });

  it('is one at a time, and goes out with her', () => {
    const g = tough(ground('seal', ['brute', 0, 6]));
    g.run(total, q);
    const { began } = g.craft.star!;
    g.run(seals.star.cooldown);
    g.run(total, q);
    expect(g.craft.star!.began).toBeGreaterThan(began);
    g.hurt(9999);
    g.run(1);
    expect(g.craft.star).toBeUndefined();
  });
});

it('leaves the other three keys as they were', () => {
  for (const [calling, keys, anim] of [['sword', e, 'cast'], ['fist', e, 'ward'], ['fist', r, 'quake'], ['seal', e, 'inscribe']] as const) {
    const g = tough(ground(calling, ['brute', 0, 3]));
    if (calling === 'fist') g.craft.blows = full;
    g.run(1, keys);
    expect(g.p.anim).toBe(anim);
  }
});
