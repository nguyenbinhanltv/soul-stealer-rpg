import { Mesh, Vector3, type Color, type Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { MYRIAD, WHEEL } from '../../src/game/config';
import { whose } from '../../src/render/vfx/pool';
import { WorldEffects } from '../../src/render/worldEffects';
import type { Field } from '../../src/render/worldSword';
import type { Family } from '../../src/world/build';
import { flash, pass, skills, stages, wheel } from '../../src/world/crafts/sword';
import { secondsOf } from '../../src/world/frames';
import { SkillLead } from '../../src/world/hand';
import type { Lead } from '../../src/world/prediction';
import type { Effect, Pose } from '../../src/world/protocol';
import { offset, pt } from '../../src/world/shore';
import { count, stage, tints, warm } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({
  GreatSword: class {
    readonly calls: string[] = [];
    show = () => void this.calls.push('show');
    hide = () => void this.calls.push('hide');
    dispose() {}
  },
}));
afterEach(() => {
  whose.own = true;
});

type Setting = { level?: string; flash?: number; still?: boolean };
/** Somebody in the middle of an empty field, and what is drawn of him. */
function field({ level, flash: light = 1, still = false }: Setting = {}) {
  const { ctx, scene } = stage(level),
    places = new Map([['me', new Vector3()], ['mate', new Vector3(3, 0, 0)], ['foe', new Vector3(0, 0, 3)]]),
    real: { family: Family; at: Vector3; phase?: string }[] = [],
    shaken = vi.fn(),
    known: Field = {
      where: (id) => places.get(id),
      face: () => 0,
      hands: () => undefined,
      foes: () => [{ id: 'foe', kind: 'husk', x: 0, z: 3 }],
      pair: () => ['slash', 'crush'],
      systems: () => [],
      shaken,
    },
    steel = { track: (family: Family, at: Vector3, _way: Vector3, phase?: string) => void real.push({ family, at: at.clone(), phase }) },
    fx = new WorldEffects(ctx, { flash: light }, steel as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    frame = (n = 1, dt = 1 / 60) => {
      for (let i = 0; i < n; i++) {
        real.length = 0;
        fx.draw(dt, pt(0, 0), [], false, false, still);
      }
    },
    act = (skill: string, amount: number, at = pt(0, 0), to?: ReturnType<typeof pt>, remote?: true) =>
      fx.receive([{ type: 'act', skill, amount, began: 0, x: at.x, z: at.z, to, actor: remote ? 'mate' : 'me', remote }], pt(0, 0)),
    great = () => (fx.kit as unknown as { great: { calls: string[] } }).great.calls;
  fx.field = known;
  frame(2);
  return { fx, scene, places, real, shaken, frame, act, great };
}
type Setup = ReturnType<typeof field>;
const pieces = ['glints', 'marks', 'walls', 'seals', 'shadows', 'wheel', 'inks', 'strokes', 'sparks'] as const;
const most = (scene: Scene, so: Partial<Record<string, number>>) => {
  for (const name of pieces) so[name] = Math.max(so[name] ?? 0, count(scene, name));
  return so as Record<(typeof pieces)[number], number>;
};
/** All of a skill, from the press until nothing is left of it, and what is done in every picture. */
function play(f: Setup, skill: keyof typeof stages, remote?: true, each: (frame: number) => void = () => {}) {
  const s: Record<string, number> = stages[skill],
    myriad = skills.myriad.marks.hits.at(-1)!,
    at = remote ? pt(3, 0) : pt(0, 0),
    end = offset(at, 0, skill === 'issen' ? 4.7 : pass.length),
    says = {
      thrust: { 0: [s.begins, at, end], [pass.from]: [s.leaves, at, end], 11: [s.meets, pt(at.x, 3), pt(at.x, 4)], [pass.to]: [s.arrives, at, end] },
      issen: { 0: [s.begins, at, end], [flash.from]: [s.leaves, at, end], [flash.to]: [s.arrives, at, end], [skills.issen.startup]: [s.opens, at, end] },
      wheel: { 0: [s.begins, at], 36: [s.turns, at], 72: [s.turns, at], 100: [s.flies, at] },
      myriad: { 0: [s.begins, at, pt(0, 3)], 45: [s.rises, at, pt(0, 3)], 165: [s.gathers, at, pt(0, 3)], 192: [s.hangs, at, pt(0, 3)], [myriad]: [s.falls, at, pt(0, 3)] },
      moon: { 0: [s.begins, at, offset(at, 0, 4)], 16: [s.opens, offset(at, 0, 4), offset(at, 0, 5)], 120: [s.called, offset(at, 0, 4), offset(at, 0, 5)], 132: [s.shuts, offset(at, 0, 4), offset(at, 0, 5)] },
    }[skill] as unknown as Record<number, [number, ReturnType<typeof pt>, ReturnType<typeof pt>?]>;
  for (let i = 0; i < 420; i++) {
    if (says[i]) {
      const [stage, from, to] = says[i];
      f.act(skill, stage, from, to, remote);
    }
    f.frame();
    each(i);
  }
}
const all = Object.keys(stages) as (keyof typeof stages)[];

it('keeps every skill within what the plan gives it, and those of others below that', () => {
  const lights = { thrust: 12, wheel: 4, myriad: 9, issen: 6, moon: 2 },
    marks = { thrust: 2, wheel: 1, myriad: 6, issen: 2, moon: 2 },
    walls = { thrust: 0, wheel: 1, myriad: 2, issen: 1, moon: 0 },
    drums = { thrust: 0, wheel: 1, myriad: 3, issen: 0, moon: 0 };
  for (const skill of all) {
    const [his, others] = ([undefined, true] as const).map((remote) => {
      const f = field(),
        so = most(f.scene, {}),
        burst = vi.spyOn(f.fx.kit.sparks, 'burst');
      play(f, skill, remote, () => most(f.scene, so));
      so.sparks = burst.mock.calls.reduce((sum, [, many]) => sum + many, 0);
      // Nothing at all is left of it.
      expect(Object.values(most(f.scene, {})), skill).toEqual(pieces.map(() => 0));
      f.fx.dispose();
      return so;
    });
    expect(his.glints, skill).toBeGreaterThan(0);
    for (const [name, limit] of [['glints', lights], ['marks', marks], ['walls', walls], ['seals', drums]] as const) {
      expect(his[name], skill + ' ' + name).toBeLessThanOrEqual(limit[skill]);
      expect(others[name], skill + ' ' + name).toBeLessThanOrEqual(his[name]);
    }
    expect(others.shadows, skill).toBeLessThanOrEqual(skill === 'wheel' ? 6 : his.shadows);
    expect(others.sparks, skill).toBeLessThan(his.sparks);
  }
}, 60_000);

it('puts up no wall of water on a weak machine, and calls fewer swords', () => {
  const seen = (level: string) => {
    const f = field({ level }),
      so = most(f.scene, {});
    for (const skill of all) play(f, skill, undefined, () => most(f.scene, so));
    f.fx.dispose();
    return so;
  };
  const [rich, plain] = [seen('high'), seen('low')];
  expect([rich.walls, plain.walls]).toEqual([2, 0]);
  expect(plain.shadows).toBeLessThan(rich.shadows * 0.6);
  // The main shapes, the marks on the ground and the drum are the same.
  for (const name of ['marks', 'seals', 'wheel'] as const) expect(plain[name], name).toBe(rich[name]);
}, 60_000);

it('has nothing warm in it, own or of others', () => {
  for (const remote of [undefined, true] as const)
    for (const skill of all) {
      const f = field();
      play(f, skill, remote, (i) => {
        if (i % 3) return;
        for (const { name, tint } of tints(f.scene)) expect(warm(tint as Color), [skill, i, name].join(' ')).toBe(false);
      });
      f.fx.dispose();
    }
}, 120_000);

it('draws a skill when his own page shows it, and not once more when the region says so', () => {
  const pose = (anim: string): Pose => ({ id: 'me', kind: 'ronin', x: 0, z: 0, face: 0, hp: 9, max: 9, anim, until: 0, name: '', style: '', warn: 0, radius: 0 });
  for (const [anim, total] of [['thrust', skills.thrust.total], ['issen', skills.issen.total]] as const) {
    const s = stages[anim],
      ahead = new SkillLead(),
      way: Lead = { skill: anim, total, seq: 1, began: 0, sure: false, ahead: true, from: pt(0, 0), to: pt(0, 4.6) },
      says = (events: Effect[]) => lead.fx.receive(events, pt(0, 0)),
      act = (amount: number): Effect => ({ type: 'act', skill: anim, amount, began: 0, x: 0, z: 0, to: way.to, actor: 'me' }),
      lead = field(),
      told = field();
    for (let i = 0; i < 14; i++) {
      says(ahead.draw(pose(anim), way, i / total));
      // The region hears of it five frames later.
      const from = anim === 'thrust' ? pass.from : flash.from;
      if (i === 5) {
        way.sure = true;
        says(ahead.receive([act(s.begins)]));
      }
      if (i === from + 5) says(ahead.receive([act(s.leaves)]));
      if (i === 0) told.act(anim, s.begins, pt(0, 0), pt(0, 4.6));
      if (i === from) told.act(anim, s.leaves, pt(0, 0), pt(0, 4.6));
      lead.frame();
      told.frame();
      expect(count(lead.scene, 'glints'), anim + ' ' + i).toBe(count(told.scene, 'glints'));
      expect(count(lead.scene, 'marks'), anim + ' ' + i).toBe(count(told.scene, 'marks'));
    }
    expect(lead.shaken.mock.calls.length).toBe(anim === 'thrust' ? 1 : 0);
    // Whom it meets is never foretold, and everything of Nhất Thiểm is known.
    const later = Array.from({ length: total - 14 }, (_, i) => ahead.draw(pose(anim), way, (i + 14) / total)).flat();
    expect(later.map((e) => e.amount)).toEqual(anim === 'issen' ? [stages.issen.opens] : []);
    for (const f of [lead, told]) f.fx.dispose();
  }
});

it('shows whoever is met by a thrust, each of them and all in one frame', () => {
  const f = field();
  f.act('thrust', stages.thrust.meets, pt(0, 2), pt(0, 3));
  f.frame();
  const one = count(f.scene, 'glints');
  f.act('thrust', stages.thrust.meets, pt(0.3, 3), pt(0.3, 4));
  f.frame();
  expect([one, count(f.scene, 'glints')]).toEqual([1, 2]);
  f.fx.dispose();
});

it('turns a wheel around whoever walks on with it, two real swords in it', () => {
  const f = field(),
    place = () => {
      const { array } = (f.scene.children.find((o) => o.name === 'vfx.wheel') as Mesh).geometry.getAttribute('aPlace') as unknown as { array: Float32Array };
      return [array[0], array[1]];
    };
  f.act('wheel', stages.wheel.begins);
  f.frame(40);
  expect(f.real.map(({ family, phase }) => [family, phase])).toEqual([['slash', 'wheel'], ['crush', 'wheel']]);
  for (const { at } of f.real) expect(Math.hypot(at.x, at.z)).toBeCloseTo(WHEEL.radius);
  expect([count(f.scene, 'wheel'), count(f.scene, 'shadows')]).toEqual([1, 4]);
  f.places.get('me')!.set(2, 0, 1);
  f.act('wheel', stages.wheel.turns, pt(2, 1));
  f.frame();
  expect(place()).toEqual([2, 1]);
  // He lets go of it: they fly out, and what they left stays where that was.
  f.act('wheel', stages.wheel.flies, pt(2, 1));
  expect(f.shaken).toHaveBeenCalledWith(skills.wheel.marks.shake, 0);
  f.places.get('me')!.set(5, 0, 1);
  f.frame(10);
  expect(place()).toEqual([2, 1]);
  for (const { at, phase } of f.real) {
    expect(phase).toBe('flight');
    expect(Math.hypot(at.x - 2, at.z - 1)).toBeGreaterThan(WHEEL.radius * 2);
    expect(Math.hypot(at.x - 2, at.z - 1)).toBeLessThan(wheel.out);
  }
  f.frame(40);
  expect([f.real.length, count(f.scene, 'wheel')]).toEqual([0, 0]);
  f.fx.dispose();
});

it('lets a wheel fade that is broken off, and one of which nobody hears any more', () => {
  for (const says of [true, false]) {
    const f = field();
    f.act('wheel', stages.wheel.begins);
    f.frame(30);
    if (says) f.act('wheel', stages.wheel.gone);
    f.frame(says ? 1 : 40);
    const sparks = count(f.scene, 'sparks');
    f.frame(says ? 24 : 70);
    // Nothing has been thrown, and his real swords are back with him.
    expect([count(f.scene, 'wheel'), count(f.scene, 'shadows'), f.real.length, f.shaken.mock.calls.length]).toEqual([0, 0, 0, 0]);
    expect(count(f.scene, 'sparks')).toBeLessThanOrEqual(sparks);
    f.fx.dispose();
  }
});

it('never lets the great sword fall before the region says so', () => {
  const f = field(),
    { falls } = MYRIAD,
    spot = pt(0, 3);
  f.act('myriad', stages.myriad.begins, pt(0, 0), spot);
  f.act('myriad', stages.myriad.rises, pt(0, 0), spot);
  // From now on nothing is heard for a while.
  f.frame(Math.round((falls - secondsOf(45)) * 60) + 12);
  expect([count(f.scene, 'inks'), f.shaken.mock.calls.length]).toEqual([0, 0]);
  expect(f.great().at(-1)).toBe('show');
  f.act('myriad', stages.myriad.falls, pt(0, 0), spot);
  f.frame();
  expect(count(f.scene, 'inks')).toBeGreaterThan(0);
  expect(f.shaken).toHaveBeenCalledTimes(1);
  f.frame(200);
  expect(f.great().at(-1)).toBe('hide');
  f.fx.dispose();
});

it('ends the rain of one who is broken off, and of one whom the region never heard', () => {
  const f = field();
  f.act('myriad', stages.myriad.begins, pt(0, 0), pt(0, 3));
  f.frame(40);
  expect(count(f.scene, 'shadows')).toBeGreaterThan(50);
  f.fx.receive([{ type: 'broken', skill: 'myriad', x: 0, z: 0, actor: 'me' }], pt(0, 0));
  f.frame(30);
  expect([count(f.scene, 'shadows'), count(f.scene, 'seals')]).toEqual([0, 0]);
  f.fx.receive([{ type: 'act', told: 'ahead', skill: 'myriad', amount: stages.myriad.begins, x: 0, z: 0, to: pt(0, 3) }], pt(0, 0));
  f.frame(10);
  expect(count(f.scene, 'seals')).toBe(1);
  f.frame(60);
  expect([count(f.scene, 'shadows'), count(f.scene, 'seals')]).toEqual([0, 0]);
  f.fx.dispose();
});

it('gives the one great sword to him, and a friend who calls at the same time a large one of light', () => {
  const f = field(),
    call = (stage: number, remote?: true) => f.act('myriad', stage, remote ? pt(3, 0) : pt(0, 0), pt(0, 3), remote);
  for (const stage of [stages.myriad.begins, stages.myriad.hangs]) {
    call(stage, true);
    call(stage);
  }
  f.frame(8);
  f.great().length = 0;
  f.frame();
  expect(f.great()).toEqual(['show']);
  expect(count(f.scene, 'shadows')).toBeGreaterThan(0);
  f.fx.dispose();
});

it('marks everybody whose stance is broken, and draws a thread to the nearest he can reach', () => {
  const f = field(),
    slits = () => count(f.scene, 'issen'),
    show = (open: [string, number][], ready = true) => {
      f.fx.opened(open, pt(0, 0), ready);
      f.frame();
    };
  show([['foe', 60]]);
  expect(slits()).toBe(2);
  // Somebody who is not there has none, and while a skill carries him nothing shows the way.
  show([['nobody', 60]]);
  f.frame(10);
  expect(slits()).toBe(0);
  show([['foe', 30]], false);
  expect(slits()).toBe(1);
  f.fx.dispose();
});

it('keeps still for eyes that bear no motion, and has no stars without flashes', () => {
  const turned = (still: boolean) => {
    const f = field({ still }),
      facing = () => (f.scene.children.find((o) => o.name === 'vfx.seals') as Mesh).geometry.getAttribute('aFacing').getZ(0);
    f.act('wheel', stages.wheel.begins);
    f.frame(20);
    const before = facing();
    f.frame(20);
    const after = facing();
    f.fx.dispose();
    return after !== before;
  };
  expect([turned(false), turned(true)]).toEqual([true, false]);
  const stars = (light: number) => {
    const f = field({ flash: light });
    let seen = 0;
    play(f, 'issen', undefined, () => {
      const { geometry } = f.scene.children.find((o) => o.name === 'vfx.glints') as Mesh;
      for (let i = 0; i < count(f.scene, 'glints'); i++) seen += +(geometry.getAttribute('aTo').getW(i) === 0);
    });
    f.fx.dispose();
    return seen;
  };
  expect(stars(0)).toBe(0);
  expect(stars(1)).toBeGreaterThan(0);
});

it('shows as much of others as he wants to see', () => {
  const seen = (allies: 'full' | 'soft' | 'off') => {
    const f = field(),
      e: Effect = { type: 'act', skill: 'thrust', amount: stages.thrust.leaves, x: 3, z: 0, to: pt(3, 4.6), remote: true, actor: 'mate' };
    f.fx.receive([e], pt(0, 0), allies);
    f.frame();
    const { geometry } = f.scene.children.find((o) => o.name === 'vfx.glints') as Mesh,
      so = count(f.scene, 'glints') ? geometry.getAttribute('aPhase').getY(0) : 0;
    f.fx.dispose();
    return so;
  };
  const [full, soft, off] = (['full', 'soft', 'off'] as const).map(seen);
  expect(full).toBeGreaterThan(soft);
  expect(soft).toBeGreaterThan(0);
  expect(off).toBe(0);
});
