/** The skills of a swordsman in the open world: what each does, what breaks it off, and what happens when nobody is there. */
import { describe, expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { fresh } from '../../src/world/crafts/craft';
import { flash, full, heat, myriad, pass, skills, stages, wheel } from '../../src/world/crafts/sword';
import { HZ, key, slotKeys, type Effect } from '../../src/world/protocol';
import { offset } from '../../src/world/shore';
import { slotsOf } from '../../src/world/skills';
import { stance } from '../../src/world/stances';
import type { Mob } from '../../src/world/zone';
import { field, fighter, stand, type Spot } from './arena';

const ground = (...foes: Spot[]) => stand('sword', ['slash', 'crush'], foes);
const { q, r, f: finish, e } = slotKeys;

it('has four slots with the feature, and one without it, whose page is told nothing new', () => {
  const g = ground(['husk', 0, 3]);
  expect(slotsOf('sword', g.p.craft)).toEqual(['q', 'e', 'r', 'f']);
  expect(g.frame().craft).toEqual({ heat: 0, intent: 0 });
  const old = field(fighter('sword'), ['husk', 0, 3]);
  expect([slotsOf('sword', old.p.craft), old.p.craft]).toEqual([['e'], undefined]);
  for (const keys of [q, r, finish]) old.tick(keys);
  expect(old.p.anim).toBe('idle');
  expect(new Interest().frame(old.z, old.p, 0)).not.toHaveProperty('craft');
  // Nor do its enemies lose their stance.
  for (let i = 0; i < 200; i++) old.tick(key.slash);
  expect([old.z.stances.open(old.mobs[0], old.z.t), old.z.events.some((x) => x.type === 'act')]).toEqual([0, false]);
});

it('takes a rider off and uses the skill in the same press', () => {
  for (const [keys, anim] of [[q, 'thrust'], [r, 'myriad'], [finish, 'issen']] as const) {
    const g = ground(['husk', 0, 3]);
    g.craft.intent = full;
    g.open();
    g.p.mounted = true;
    g.run(1, keys);
    expect([g.p.mounted, g.p.anim]).toEqual([false, anim]);
  }
  const g = ground(['husk', 0, 3]);
  g.craft.heat = full;
  g.p.mounted = true;
  g.run(1, r);
  expect([g.p.mounted, !!g.craft.wheel]).toEqual([false, true]);
});

describe('Xuyên Vân', () => {
  const { thrust } = skills,
    stage = stages.thrust;

  it('goes through whoever stands in the way, strikes each once and stops behind them', () => {
    const g = ground(['brute', 0, 2], ['brute', 0.4, 3.4], ['brute', 2, 3]);
    g.run(pass.from - 1 + 1, q);
    expect(g.gone()).toBe(0);
    g.run(pass.to - pass.from + 1);
    expect(g.gone()).toBeCloseTo(pass.length, 5);
    g.run(thrust.total - pass.to - 1);
    expect(g.gone()).toBeCloseTo(pass.length, 5);
    expect(g.mobs.map((m) => m.max - m.hp > 0)).toEqual([true, true, false]);
    expect(g.mobs[0].max - g.mobs[0].hp).toBe(g.mobs[1].max - g.mobs[1].hp);
    expect(g.came('thrust').map(([at, n]) => at + ' ' + n)).toEqual([
      stage.begins + ' 0',
      stage.leaves + ' ' + thrust.marks.trail[0],
      stage.meets + ' ' + thrust.marks.hits[0],
      expect.stringMatching(new RegExp('^' + stage.meets + ' 1[1-5]$')),
      stage.arrives + ' ' + thrust.marks.trail[1],
    ]);
    // He goes on looking the way he went.
    expect(g.p.face).toBeCloseTo(0, 1);
  });

  it('goes where he looks when nobody is there, and where he steers', () => {
    const g = ground(['husk', 0, 25]);
    g.p.face = 1;
    g.run(thrust.total, q);
    const there = offset(g.start, 1, pass.length);
    expect([g.p.x, g.p.z]).toEqual([expect.closeTo(there.x, 5), expect.closeTo(there.z, 5)]);
    expect(g.p.refused).toBeUndefined();
    const s = ground(['husk', 0, 3]);
    s.run(1, q, 0, -1);
    s.run(thrust.total);
    expect(s.p.z).toBeLessThan(s.start.z - 4);
    // Standing still he takes the one behind him.
    const b = ground(['husk', 0, -3]);
    b.run(thrust.total, q);
    expect(b.mob.hp).toBeLessThan(b.mob.max);
  });

  it('ends at the edge of the water', () => {
    const g = ground();
    // As far out as he can walk, and then two metres back.
    g.p.x = 1e4;
    g.run(1, 0, 1, 0);
    const edge = g.p.x;
    g.p.x -= 2;
    let way: Effect | undefined;
    for (let i = 0; i < thrust.total; i++) {
      g.tick(i ? 0 : q, 1, 0);
      way = g.z.events.find((x) => x.amount === stage.arrives) ?? way;
    }
    expect(g.p.x).toBe(edge);
    // And the cut is drawn along the way that he has really gone.
    expect(way!.x).toBeLessThan(edge - 1.8);
    expect(way!.to!.x).toBe(edge);
  });

  it('comes to nothing until frame 7 and gives half of its rest back, and from 8 on goes all the way', () => {
    const early = ground(['husk', 0, 3]);
    early.run(thrust.sure, q);
    early.hurt();
    expect(early.p.rests.q! - early.z.t).toBe(thrust.cooldown / 2 - thrust.sure + 1);
    early.run(40);
    expect([early.gone(), early.mob.hp]).toEqual([0, early.mob.max]);
    expect(early.told.some((x) => x.type === 'broken' && x.skill === 'thrust')).toBe(true);
    const late = ground(['brute', 0, 3]);
    late.run(thrust.sure + 1, q);
    const hp = late.p.hp;
    late.hurt();
    late.run(20);
    expect(late.p.hp).toBeLessThan(hp);
    expect([late.gone(), late.mob.hp < late.mob.max]).toEqual([expect.closeTo(pass.length, 5), true]);
    expect(late.p.rests.q! - late.z.t).toBeGreaterThan(thrust.cooldown / 2);
  });

  it('lets go of him for a dash from frame 18 on, and for a guard no sooner', () => {
    for (const at of [5, 12, thrust.cancelFrom - 1, thrust.cancelFrom, 25]) {
      const g = ground(['husk', 0, 3]);
      g.run(at, q);
      g.run(1, key.dash);
      expect(g.p.anim, String(at)).toBe(at >= thrust.cancelFrom ? 'dash' : 'thrust');
    }
    for (const at of [12, thrust.cancelFrom]) {
      const g = ground(['husk', 0, 25]);
      g.run(at, q);
      const m = g.mob;
      const spot = offset(g.p, 0, 2);
      g.z.mobs.delete(m.id);
      const near = g.z.spawn('husk', spot);
      Object.assign(near, { warn: g.z.t + 6, radius: 2.65, target: 'me', face: Math.PI });
      g.run(1, key.slash);
      expect(g.p.anim, String(at)).toBe(at < thrust.cancelFrom ? 'thrust' : 'guard');
    }
  });

  it('rests for five and a half seconds, and says so', () => {
    const g = ground(['husk', 0, 3]);
    g.run(120, q);
    g.run(1, q);
    expect(g.p.refused).toMatchObject({ slot: 'q', why: 'rest' });
    expect(g.frame().rests).toEqual({ q: thrust.cooldown - 120 });
    g.run(thrust.cooldown - 120);
    expect(g.frame().rests).toEqual({});
  });
});

describe('Kiếm Luân', () => {
  const stage = stages.wheel;
  const spun = (...foes: Spot[]) => {
    const g = ground(...foes);
    g.craft.heat = full;
    g.run(1, r);
    return g;
  };

  it('needs heat, which comes from blows that land and goes when the fight is over', () => {
    const g = ground(['brute', 0, 2]);
    Object.assign(g.mob, { hp: 9999, max: 9999 });
    g.run(1, r);
    expect(g.p.refused).toMatchObject({ slot: 'r', why: 'heat' });
    let ticks = 0;
    while (g.craft.heat < heat.ready && ticks++ < 1200) g.run(1, key.slash);
    expect(ticks / HZ).toBeGreaterThan(4);
    expect(ticks / HZ).toBeLessThan(12);
    g.mob.hp = 0;
    g.p.auto = false;
    g.run(20 * HZ);
    expect(g.craft.heat).toBe(0);
  });

  it('turns around him while he walks and cuts, also with nobody there', () => {
    const g = spun();
    expect(g.craft.wheel).toBeDefined();
    g.run(60, 0, 0, 1);
    expect(g.gone()).toBeGreaterThan(5);
    expect(g.p.anim).toBe('run');
    const c = spun(['brute', 0, 2]);
    c.run(1, key.slash);
    expect(c.p.anim).toBe('slash_1');
    c.run(40);
    expect(c.craft.wheel).toBeDefined();
    // The others see his hand only while it has nothing else to do.
    const z = c.z,
      other = z.join('other', fighter('sword'), offset(c.p, 0, 5));
    c.run(60);
    const seen = () => new Interest().frame(z, other, 0).actors.find((a) => a[0] === 'me')![7];
    expect(seen()).toBe('wheel');
    c.run(1, key.slash);
    expect(seen()).toBe('slash_1');
  });

  it('strikes all around him, and holds on to the two blades meanwhile', () => {
    const g = spun(['brute', 0, 2], ['brute', 0, -3], ['brute', 5, 0]);
    g.run(wheel.beat * 4 + 1);
    expect(g.mobs.map((m) => m.hp < m.max)).toEqual([true, true, false]);
    g.run(1, e);
    expect([g.p.refused, g.z.flying.length]).toEqual([expect.objectContaining({ slot: 'e', why: 'blades' }), 0]);
  });

  it('flies apart at the second press, but not before frame 42, and throws down whoever is near', () => {
    const g = spun(['husk', 0, 6], ['brute', 0, -5], ['husk', 9, 0]);
    g.run(10);
    g.run(1, r);
    expect(g.craft.wheel).toBeDefined();
    g.run(skills.wheel.holds[0] - 11);
    expect(g.craft.wheel).toBeUndefined();
    expect(g.mobs.map((m) => m.anim)).toEqual(['fall', 'stagger', 'move']);
    expect(g.mobs.map((m) => m.hp < m.max)).toEqual([true, true, false]);
    expect(g.came('wheel')).toEqual([[stage.begins, 0], [stage.turns, 36], [stage.flies, 42]].map(([a, b]) => [a, b === 0 ? 0 : expect.any(Number)]));
    // They lie there and get up again.
    const { mob } = g;
    g.run(33);
    expect(mob.anim).toBe('get_up');
    g.run(60);
    expect(['idle', 'move']).toContain(mob.anim);
  });

  it('burns down by itself and flies apart then, never later than after 7 seconds', () => {
    const g = spun(['husk', 0, 20]);
    let ticks = 0;
    while (g.craft.wheel && ticks++ < 1000) g.run(1);
    expect(ticks).toBeGreaterThan(4 * HZ);
    expect(ticks).toBeLessThanOrEqual(skills.wheel.holds[1]);
    const fed = spun(['husk', 0, 20]);
    ticks = 0;
    while (fed.craft.wheel && ticks++ < 1000) {
      fed.craft.heat = full;
      fed.run(1);
    }
    expect(ticks).toBe(skills.wheel.holds[1]);
  });

  it('is broken neither by a dash nor by a light blow, but is gone without a throw when he falls or staggers', () => {
    const g = spun(['husk', 0, 2]);
    g.run(5);
    g.run(20, key.dash);
    g.hurt();
    expect(g.craft.wheel).toBeDefined();
    g.p.poise = 1;
    g.p.immune = 0;
    g.p.steady = 0;
    const { hp } = g.mob;
    g.hurt(20);
    expect([g.p.anim, g.craft.wheel, g.mob.hp, g.mob.anim]).toEqual(['stagger', undefined, hp, 'move']);
    g.run(1);
    expect(g.came('wheel').at(-1)![0]).toBe(stage.gone);
  });
});

describe('Vạn Kiếm Quy Tông', () => {
  const { myriad: move } = skills,
    stage = stages.myriad;
  const called = (...foes: Spot[]) => {
    const g = ground(...foes);
    for (const m of g.mobs) Object.assign(m, { hp: 9999, max: 9999 });
    g.craft.intent = full;
    g.run(1, r);
    return g;
  };

  it('is what R does once his intent is full, unless a wheel turns', () => {
    const g = called(['brute', 0, 3]);
    expect(g.p.anim).toBe('myriad');
    const w = ground(['brute', 0, 3]);
    w.craft.heat = full;
    w.run(50, r);
    w.craft.intent = full;
    w.run(1, r);
    expect([w.craft.wheel, w.p.anim]).toEqual([undefined, 'idle']);
    w.run(1, r);
    expect(w.p.anim).toBe('myriad');
  });

  it('rains eight times and then falls as one, which throws them down', () => {
    const g = called(['husk', 0, 3], ['husk', 3, 3], ['husk', 0, 13]);
    const lost: number[] = [];
    let hp = g.mob.hp;
    for (let i = 1; i <= move.total; i++) {
      g.run(1);
      if (g.mob.hp < hp) lost.push(i);
      hp = g.mob.hp;
      if (i === move.startup) expect(g.mobs.map((m) => m.anim)).toEqual(['fall', 'fall', 'idle']);
    }
    // Each is struck on every second beat, and by the great one.
    expect(lost).toEqual([69, 93, 117, 141, 207]);
    expect(g.mobs[2].hp).toBe(9999);
    expect([g.craft.intent > full / 2, g.p.anim]).toEqual([false, 'idle']);
    expect(g.came('myriad')).toEqual([[stage.begins, 0], [stage.rises, 45], [stage.gathers, 165], [stage.hangs, 192], [stage.falls, 207]]);
  });

  it('can be called with nobody there', () => {
    const g = called();
    g.run(move.total);
    expect([g.craft.intent, g.came('myriad').at(-1)![0]]).toEqual([0, stage.falls]);
  });

  it('is broken before frame 45 and costs half the intent, and after that he takes half and goes on', () => {
    const early = called(['brute', 0, 3]);
    early.run(30);
    early.hurt();
    expect([early.craft.rain, early.craft.intent]).toEqual([undefined, full / 2]);
    early.run(move.total);
    expect(early.mob.hp).toBe(9999);
    expect(early.told.some((x) => x.type === 'broken' && x.skill === 'myriad')).toBe(true);
    const late = called(['brute', 0, 3]);
    late.run(move.sure + 1);
    const { hp } = late.p;
    late.hurt(20);
    expect([hp - late.p.hp, late.p.anim, !!late.craft.rain]).toEqual([20 * myriad.shelter, 'myriad', true]);
    // Neither a dash nor the loss of his posture ends it.
    late.run(1, key.dash);
    late.p.immune = 0;
    late.hurt(80);
    expect(late.p.anim).toBe('myriad');
    late.run(move.total);
    expect(late.mob.hp).toBeLessThan(9999);
  });

  it('has nothing left of it when he dies', () => {
    const g = called(['brute', 0, 3]);
    g.run(100);
    const { hp } = g.mob;
    g.hurt(9999);
    g.run(150);
    expect([g.craft.rain, g.mob.hp, g.craft.intent]).toEqual([undefined, hp, 0]);
  });
});

describe('Nhất Thiểm', () => {
  const { issen } = skills,
    stage = stages.issen;

  it('needs somebody whose stance is broken, near enough', () => {
    const g = ground(['brute', 0, 3]);
    g.run(1, finish);
    expect([g.p.refused, g.p.anim]).toEqual([expect.objectContaining({ slot: 'f', why: 'opening' }), 'idle']);
    g.open();
    expect(g.frame().craft!.open).toEqual([[g.mob.id, stance.open.small]]);
    g.run(1, finish);
    expect([g.p.refused, g.p.anim]).toEqual([undefined, 'issen']);
    const far = ground(['brute', 0, flash.reach + 0.3]);
    far.open();
    far.run(1, finish);
    expect(far.p.refused).toMatchObject({ why: 'opening' });
  });

  it('leaves on frame 4, is behind him on 11, and the cut opens on 22', () => {
    const g = ground(['brute', 0, 3], ['brute', 0.3, 2]);
    g.open();
    g.run(flash.from, finish);
    expect(g.gone()).toBe(0);
    g.run(flash.to - flash.from + 1);
    expect(g.gone()).toBeCloseTo(3 + flash.beyond, 5);
    g.run(issen.startup - flash.to - 1);
    expect(g.mob.hp).toBe(g.mob.max);
    g.run(1);
    const [main, other] = g.mobs.map((m) => m.max - m.hp);
    expect(other).toBeGreaterThan(0);
    expect(main).toBeGreaterThan(2 * other);
    expect(g.came('issen')).toEqual([[stage.begins, 0], [stage.leaves, 4], [stage.arrives, 11], [stage.opens, 22]]);
    expect(g.craft.intent).toBeGreaterThan(0);
  });

  it('is never broken off, and nothing touches him from 4 to 11', () => {
    const took = (at: number) => {
      const g = ground(['brute', 0, 3]);
      g.open();
      g.run(at + 1, finish);
      const { hp } = g.p;
      g.p.immune = g.p.immune > g.z.t ? g.p.immune : 0;
      g.p.poise = 1;
      g.hurt(9);
      const lost = hp - g.p.hp;
      g.run(issen.total - at);
      expect(g.mob.hp, String(at)).toBeLessThan(g.mob.max);
      return lost;
    };
    expect([2, flash.from, 8, flash.to, flash.to + 1, 20].map(took)).toEqual([9, 0, 0, 0, 9, 9]);
  });

  it('lets go of him for a dash from frame 26 on', () => {
    for (const at of [10, issen.cancelFrom - 1, issen.cancelFrom]) {
      const g = ground(['brute', 0, 3]);
      g.open();
      g.run(at, finish);
      g.run(1, key.dash);
      expect(g.p.anim, String(at)).toBe(at < issen.cancelFrom ? 'issen' : 'dash');
    }
  });
});

describe('the stance of an enemy', () => {
  it('breaks under enough blows, is open for a second and then whole for six', () => {
    const g = ground(['brute', 0, 2]);
    Object.assign(g.mob, { hp: 9999, max: 9999 });
    const open = () => g.z.stances.open(g.mob, g.z.t);
    let ticks = 0;
    while (!open() && ticks++ < 1000) g.run(1, key.slash);
    expect(ticks).toBeLessThan(5 * HZ);
    expect([open(), g.mob.anim]).toEqual([stance.open.small, 'stagger']);
    let shut = 0;
    for (let i = 1; i < 60 + 360; i++) {
      g.run(1, key.slash);
      if (open()) shut = i;
    }
    expect(shut).toBe(stance.open.small - 1);
    ticks = 0;
    while (!open() && ticks++ < 1000) g.run(1, key.slash);
    expect(ticks).toBeLessThan(5 * HZ);
  });

  it('is whole again if he lets it rest', () => {
    const g = ground(['brute', 0, 2]);
    g.z.stances.wear(g.mob, stance.whole.brute - 1, false, g.z.t);
    g.run(stance.mends + 1);
    expect(g.z.stances.wear(g.mob, 2, false, g.z.t)).toBe(false);
  });

  /** Strikes at him, and he guards it in the last moment. Nobody holds the enemy still any more. */
  function answer({ p, z }: ReturnType<typeof ground>, mob: Mob) {
    p.lastSlash = p.free = -1000;
    Object.assign(mob, { target: 'me', warn: z.t + 4, radius: 3.5, face: Math.PI });
    for (let i = 0; i < 4; i++) {
      p.input = { x: 0, z: 0, keys: i ? 0 : key.slash };
      p.lastInput = z.t;
      z.step();
    }
    expect(p.anim).toBe('parry_1');
  }

  it.each(['husk', 'brute', 'wisp'] as const)('breaks at once on a perfect guard, and a %s staggers for as long as it is open', (kind) => {
    const g = ground([kind, 0, 2]),
      { mob, p, z } = g;
    Object.assign(mob, { hp: 9999, max: 9999 });
    answer(g, mob);
    const { small } = stance.open,
      struck = z.t;
    expect([z.stances.open(mob, z.t), p.craft!.intent > 0]).toEqual([small, true]);
    // He steps back, and it neither follows him nor strikes again.
    const at = { x: mob.x, z: mob.z };
    for (; z.t < struck + small; z.step()) {
      expect([mob.anim, mob.until, mob.warn, mob.x, mob.z]).toEqual(['stagger', struck + small, 0, at.x, at.z]);
      p.input = { x: 0, z: -1, keys: 0 };
      p.lastInput = z.t;
    }
    expect(mob.next).toBeGreaterThanOrEqual(struck + small);
  });

  it('gives way to a few perfect guards in a lord, who does not strike again before it is whole', () => {
    const g = ground(['warden', 0, 2]),
      { mob, z } = g;
    Object.assign(mob, { hp: 9999, max: 9999 });
    let guards = 0;
    for (; !z.stances.open(mob, z.t) && guards < 9; guards++) answer(g, mob);
    expect(guards).toBeGreaterThan(1);
    const struck = z.t;
    expect([z.stances.open(mob, z.t), mob.anim]).toEqual([stance.open.lord, 'cleave']);
    for (; z.t < struck + stance.open.lord; z.step()) expect([mob.warn, mob.anim.endsWith('_windup')]).toEqual([0, false]);
  });

  it('wears down no slower under the flying swords and the wheel of somebody with better gear', () => {
    /** What one use takes of it, by gear. */
    const worn = (keys: number, power: number, heated = 0) => {
      const g = ground(['brute', 0, 2]);
      g.p.stats = { ...g.p.stats, power, plain: power };
      g.craft.heat = heated;
      Object.assign(g.mob, { hp: 1e6, max: 1e6 });
      let sum = 0;
      const { wear } = g.z.stances;
      g.z.stances.wear = (m, much, ...rest) => ((sum += much), wear.call(g.z.stances, m, much, ...rest));
      g.run(1, keys);
      g.run(2 * HZ);
      return sum;
    };
    for (const [keys, heated] of [[e], [r, heat.ready + 1]]) {
      const bare = worn(keys, 100, heated);
      expect(bare).toBeGreaterThan(20);
      expect(worn(keys, 160, heated)).toBeCloseTo(bare, 5);
    }
    // A cut is stronger by just as much as its gear, and that is taken out again.
    const cut = worn(q, 100);
    expect(cut).toBeGreaterThan(5);
    expect(Math.abs(worn(q, 160) - cut)).toBeLessThan(1);
  });

  it('is open for longer in a lord, who ends his blow and is not thrown down', () => {
    const g = ground(['warden', 0, 2]);
    g.mob.anim = 'cleave_windup';
    g.z.stances.wear(g.mob, 1e6, true, g.z.t);
    expect([g.z.stances.open(g.mob, g.z.t), g.mob.anim]).toEqual([stance.open.lord, 'cleave_windup']);
    g.z.topple(g.mob);
    expect(g.mob.anim).toBe('cleave_windup');
  });
});

/** Out of the world for so many ticks, as for a lesson, a dungeon or a match, and back again. */
function away({ z, p }: ReturnType<typeof ground>, ticks: number) {
  z.remove(p.id);
  for (let i = 0; i < ticks; i++) z.step();
  z.people.set(p.id, p);
}
it('keeps nothing of a skill in which he was taken out of the world: a blow hurts and shakes him as ever, and he uses it again', () => {
  for (const [keys, { total }, skill] of [[q, skills.thrust, 'thrust'], [r, skills.wheel, 'wheel'], [r, skills.myriad, 'myriad'], [finish, skills.issen, 'issen']] as const)
    for (const at of [1, 5, 12, 20, 46, 60, 170, 200])
      for (const ticks of [0, 3, 2 * HZ]) {
        if (at > total) continue;
        const g = ground(['brute', 0, 3]),
          { craft, p } = g,
          said = [skill, at, ticks].join(' ');
        Object.assign(g.mob, { hp: 9999, max: 9999 });
        Object.assign(craft, { heat: full, intent: skill === 'myriad' ? full : 0 });
        if (skill === 'issen') g.open();
        g.run(at, keys);
        expect(!!(craft.way ?? craft.wheel ?? craft.rain) || at > 12, said).toBe(true);
        away(g, ticks);
        expect([craft.way, craft.wheel, craft.rain], said).toEqual([undefined, undefined, undefined]);
        const { hp } = g.mob;
        g.run(4 * HZ);
        // Nothing of it goes on without him.
        expect(g.mob.hp, said).toBe(hp);
        const had = p.hp;
        g.hurt(20);
        expect([had - p.hp, p.anim], said).toEqual([20, 'hurt']);
        g.run(HZ);
        Object.assign(craft, { heat: full, intent: skill === 'myriad' ? full : 0 });
        p.rests = {};
        if (skill === 'issen') (Object.assign(p, g.start), Object.assign(g.mob, offset(g.start, 0, 3)), g.run(6 * HZ), g.open());
        g.run(1, keys);
        expect(!!(craft.way ?? craft.wheel ?? craft.rain), said).toBe(true);
      }
});

it('begins with nothing after another set of skills, and keeps what he has through a change of gear', async () => {
  const { equip } = await import('../../src/world/zone');
  const g = ground(['husk', 0, 3]);
  g.craft.heat = 40;
  equip(g.p, structuredClone(g.p.hero));
  expect(g.p.craft!.heat).toBe(40);
  equip(g.p, fighter('fist', undefined, false, true, true));
  expect(g.p.craft).toEqual(fresh());
  equip(g.p, fighter('sword'));
  expect(g.p.craft).toBeUndefined();
});

it('has no skill that does half as much as the ordinary cuts when he uses nothing else, with all that it needs', () => {
  type Ground = ReturnType<typeof ground>;
  const dealt = (keys: number, foes: Spot[], each: (g: Ground) => void = () => {}) => {
    const g = ground(...foes),
      { mobs, p, start, z } = g;
    // All that he can have gathered. Without cuts there is no more of it.
    Object.assign(g.craft, { heat: full, intent: full });
    let sum = 0;
    for (let i = 0; i < 40 * HZ; i++) {
      for (const m of mobs) m.hp = m.max = 1e6;
      // Whoever goes through them turns round and comes again.
      if (p.until <= z.t) Object.assign(p, start, { face: 0 });
      each(g);
      g.tick(keys);
      for (const m of mobs) sum += 1e6 - m.hp;
    }
    return sum;
  };
  const alone: Spot[] = [['brute', 0, 2]],
    crowd: Spot[] = [...alone, ['brute', 1.4, 1.8], ['brute', -1.4, 1.8]];
  /** Its stance is broken again as soon as it can be. */
  const broken = ({ mob, z }: Ground) => void z.stances.wear(mob, 1e6, false, z.t);
  for (const foes of [alone, crowd]) {
    const cuts = dealt(key.slash, foes);
    for (const [keys, each] of [[q], [e], [r], [finish, broken]] as const) {
      const much = dealt(keys, foes, each);
      expect(much).toBeGreaterThan(100);
      expect(much).toBeLessThan(cuts / 2);
    }
  }
});
