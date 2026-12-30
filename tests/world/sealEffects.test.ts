import { Mesh, Vector3, type Color, type Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { stepBack } from '../../src/render/recoil';
import { whose } from '../../src/render/vfx/pool';
import { WorldEffects } from '../../src/render/worldEffects';
import type { WorldSeals } from '../../src/render/worldSeals';
import type { Field } from '../../src/render/worldSword';
import type { Family } from '../../src/world/build';
import { array } from '../../src/world/callings';
import { glide, grand, led, skills, stages, strokesOf, type Work } from '../../src/world/crafts/seal';
import { shareOf } from '../../src/world/hand';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { count, stage, tints, warm } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { show() {} hide() {} dispose() {} } }));
afterEach(() => {
  whose.own = true;
});

type Setting = { level?: string; flash?: number; still?: boolean; allies?: 'full' | 'soft' | 'off'; of?: Family[]; remote?: boolean; left?: number };
const HERE = pt(0, 0),
  THERE = pt(5, 0),
  RING = 7;
/** A master of seals in the middle of an empty field, with one circle that burns five metres to her left. */
function field({ level, flash = 1, still = false, allies, of = ['crush'], remote = false, left = 6 }: Setting = {}) {
  const { ctx, scene } = stage(level),
    shaken = vi.fn(),
    known: Field = { where: () => new Vector3(), face: () => 0, hands: () => undefined, foes: () => [], pair: () => [], systems: () => of, shaken },
    fx = new WorldEffects(ctx, { flash }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    frame = (n = 1) => {
      for (let i = 0; i < n; i++) fx.draw(1 / 60, HERE, [], false, false, still);
    },
    say = (...events: Partial<Effect>[]) =>
      fx.receive(events.map((e) => ({ by: 'seal', ...HERE, ...(remote && { actor: 'mate', remote: true }), ...e }) as Effect), HERE, allies),
    pulse = (e: Partial<Effect> = {}) => say(...of.map((family) => ({ type: 'pulse' as const, ...THERE, ring: RING, radius: array.radius, family, amount: left, ...e }))),
    seals = (fx as unknown as { seals: WorldSeals }).seals;
  fx.field = known;
  say(...of.map((family) => ({ type: 'cast' as const, to: THERE, ring: RING, radius: array.radius, family, amount: 1 })));
  frame(25);
  pulse({ chained: true, amount: 7 });
  frame(60);
  pulse();
  // Everything about the last beat has gone by.
  frame(45);
  return { fx, frame, pulse, say, scene, seals, shaken, of, remote };
}
type Setup = ReturnType<typeof field>;
const works = Object.keys(stages) as Work[];
/** What the region, or her page, says of a skill in this frame of it. */
function tell(f: Setup, skill: Work, frame: number, more: Partial<Effect> = {}) {
  const [amount] = led(skill)!.find(([, at]) => at === frame) ?? [];
  if (amount === undefined) return;
  const places = skill === 'shift' ? { ...HERE, to: THERE } : { ...THERE, to: HERE },
    radius = skill === 'grand' && amount === stages.grand.strikes ? grand.radius : array.radius;
  f.say(...(skill === 'unseal' ? f.of : f.of.slice(0, 1)).map((family) => ({ type: 'act' as const, began: 500, skill, amount, family, ring: RING, radius, ...places, ...more })));
}
function play(f: Setup, skill: Work, each: (frame: number) => void = () => {}, frames = 150) {
  for (let i = 0; i < frames; i++) {
    tell(f, skill, i);
    if (skill === 'unseal' && i === skills.unseal.startup) f.say({ type: 'fade', ...THERE, ring: RING, radius: array.radius, family: f.of[0] });
    f.frame();
    each(i);
  }
}
const pieces = ['arcs', 'glints', 'marks', 'seals', 'shards', 'walls'] as const;
type Piece = (typeof pieces)[number];
/** There are two of the arcs, one of them close to the ground, and two of the marks, one of them for a rival. */
const amount = (scene: Scene, name: Piece) => count(scene, name) + (name === 'arcs' || name === 'marks' ? count(scene, name, 1) : 0);
const most = (scene: Scene, so: Partial<Record<Piece, number>> = {}) => {
  for (const name of pieces) so[name] = Math.max(so[name] ?? 0, amount(scene, name));
  return so as Record<Piece, number>;
};
const nothing = Object.fromEntries(pieces.map((name) => [name, 0]));
const mesh = (scene: Scene, name: string) => scene.children.find((o) => o.name === 'vfx.' + name) as Mesh;
/** Whole rings of the last frame, those of ink among them, which have no light. */
const drawnRims = (scene: Scene) => {
  const { geometry } = mesh(scene, 'marks'),
    [place, phase] = [geometry.getAttribute('aPlace'), geometry.getAttribute('aPhase')];
  return Array.from({ length: count(scene, 'marks') }, (_, i) => i)
    .filter((i) => place.getW(i) === 0)
    .map((i) => ({ x: place.getX(i), radius: phase.getZ(i), power: phase.getY(i) }));
};
/** The rings of teeth of the last frame: how large, how much of them still burns, where. */
const toothed = (scene: Scene) => {
  const { geometry } = mesh(scene, 'marks'),
    [place, phase] = [geometry.getAttribute('aPlace'), geometry.getAttribute('aPhase')];
  return Array.from({ length: count(scene, 'marks') }, (_, i) => i)
    .filter((i) => place.getW(i) === 4)
    .map((i) => ({ x: place.getX(i), radius: phase.getZ(i), left: phase.getX(i) }));
};
const sizes = (f: Setup) => toothed(f.scene).map(({ x, radius }) => [x, +radius.toFixed(1)]);
/** The band out of the face of a drum: how large it is, and how far it has opened. */
const band = (scene: Scene) => {
  if (!count(scene, 'seals')) return [0, 0];
  const { geometry } = mesh(scene, 'seals');
  return [geometry.getAttribute('aPlace').getW(0), geometry.getAttribute('aFacing').getW(0)];
};
const whole = +(array.radius + 0.06).toFixed(1),
  wide = +(grand.radius + 0.06).toFixed(1);

it('keeps every skill within what the plan gives it, those of others below that, and leaves nothing behind', () => {
  // Arcs, lights and marks, with those of the circle itself.
  const limits: [Work, Family, Partial<Record<Piece, number>>][] = [
    ['shift', 'pierce', { arcs: 0, glints: 9, marks: 16, seals: 0 }],
    ['grand', 'crush', { arcs: 3, glints: 28, marks: 16, seals: 2 }],
    ['unseal', 'slash', { arcs: 6, glints: 12, marks: 11, seals: 0 }],
    ['unseal', 'pierce', { arcs: 0, glints: 30, marks: 10, seals: 0 }],
    ['unseal', 'crush', { arcs: 0, glints: 18, marks: 10, seals: 0 }],
  ];
  for (const [skill, family, limit] of limits) {
    const [hers, others] = [false, true].map((remote) => {
      const f = field({ of: [family], remote, left: 8 }),
        so = most(f.scene, Object.fromEntries(pieces.map((name) => [name, 0])));
      for (const name of pieces) so[name] = 0;
      // What a circle of her own has all the time does not count towards a burst that ends it.
      play(f, skill, (i) => (skill !== 'unseal' || i >= skills.unseal.startup) && most(f.scene, so));
      f.frame(150);
      expect(most(f.scene), skill).toEqual(nothing);
      f.fx.dispose();
      return so;
    });
    for (const [name, highest] of Object.entries(limit) as [Piece, number][]) {
      expect(hers[name], [skill, family, name].join(' ')).toBeLessThanOrEqual(highest);
      expect(others[name], [skill, family, name].join(' ')).toBeLessThanOrEqual(hers[name]);
    }
    expect([hers.walls, others.walls]).toEqual([0, 0]);
  }
}, 60_000);

it('has no splinters on a weak machine, and the same shapes and marks', () => {
  for (const skill of works) {
    const [rich, plain] = ['high', 'low'].map((level) => {
      const f = field({ level }),
        so = most(f.scene);
      play(f, skill, () => most(f.scene, so));
      f.fx.dispose();
      return so;
    });
    expect([rich.shards > 0, plain.shards], skill).toEqual([skill === 'unseal', 0]);
    expect({ ...plain, shards: 0 }, skill).toEqual({ ...rich, shards: 0 });
  }
}, 60_000);

it('has nothing warm in it, her own or of others, in any system', () => {
  for (const remote of [false, true])
    for (const skill of works) {
      const f = field({ remote, of: ['slash', 'pierce'] });
      play(f, skill, (i) => {
        if (i % 3) return;
        for (const { name, tint } of tints(f.scene)) expect(warm(tint as Color), [skill, i, name].join(' ')).toBe(false);
      });
      f.fx.dispose();
    }
}, 120_000);

it('throws sparks and ink in the frames that the table of moves says', () => {
  for (const skill of works) {
    const f = field(),
      burst = vi.spyOn(f.fx.kit.sparks, 'burst'),
      seen: number[] = [];
    play(f, skill, (i) => {
      if (burst.mock.calls.length) seen.push(i);
      burst.mockClear();
    });
    for (const at of skills[skill].marks.sparks) expect(seen, skill).toContain(at);
    f.fx.dispose();
  }
});

it('closes the circle around nothing and opens it where she stood', () => {
  const f = field(),
    seen: Record<number, number[][]> = {};
  play(f, 'shift', (i) => (seen[i] = sizes(f)), 60);
  // It becomes smaller and smaller in its place, and is nowhere while she is on her way.
  for (let i = 1; i < glide.from; i++) {
    expect(seen[i]).toHaveLength(1);
    expect(seen[i][0][0]).toBe(THERE.x);
    expect(seen[i][0][1]).toBeLessThan(seen[i - 1][0][1]);
  }
  for (let i = glide.from; i < glide.to - 2; i++) expect(seen[i], 'frame ' + i).toEqual([]);
  expect(seen[glide.to][0][0]).toBe(HERE.x);
  expect(seen[skills.shift.cancelFrom + 2]).toEqual([[HERE.x, whole]]);
  expect(seen[59]).toEqual([[HERE.x, whole]]);
  f.fx.dispose();
});

it('believes itself about a circle that her page has moved, until the region has said it too', () => {
  const f = field();
  for (let i = 0; i < 40; i++) {
    tell(f, 'shift', i, { told: 'ahead', began: undefined });
    // The region is a quarter of a second late, and one last beat comes from the old place.
    if (i > 14) tell(f, 'shift', i - 15, { told: 'echo' });
    if (i === 20) f.pulse();
    f.frame();
    if (i >= 20) expect(sizes(f), 'frame ' + i).toEqual([[HERE.x, whole]]);
  }
  f.pulse({ ...HERE });
  f.frame();
  expect(sizes(f)).toEqual([[HERE.x, whole]]);
  // From now on it is where the region has it.
  f.pulse();
  f.frame();
  expect(sizes(f)).toEqual([[THERE.x, whole]]);
  f.fx.dispose();
});

it('takes it back if the region never says so', () => {
  for (const skill of works) {
    const f = field();
    for (let i = 0; i < 160; i++) {
      tell(f, skill, i, { told: 'ahead', began: undefined });
      if (i % 60 === 30) f.pulse();
      f.frame();
    }
    expect(sizes(f), skill).toEqual([[THERE.x, whole]]);
    expect(amount(f.scene, 'seals'), skill).toBe(0);
    f.fx.dispose();
  }
});

it('puts it back at once if the region broke her off where her page saw her go', () => {
  const f = field();
  for (let i = 0; i < 14; i++) {
    tell(f, 'shift', i, { told: 'ahead', began: undefined });
    if (i === 10) f.say({ type: 'act', told: 'echo', skill: 'shift', amount: 0, began: 500, ring: RING, ...HERE, to: THERE });
    f.frame();
  }
  f.say({ type: 'broken', skill: 'shift', began: 500, ...HERE });
  f.frame(15);
  expect(sizes(f)).toEqual([[THERE.x, whole]]);
  f.fx.dispose();
});

it('leaves a circle as it was if she is broken off before anything has come of it', () => {
  for (const skill of works) {
    const last = Math.max(...led(skill)!.map(([, at]) => at)),
      stops = skill === 'shift' ? glide.from - 1 : last - 1,
      f = field();
    for (let i = 0; i < stops; i++) {
      tell(f, skill, i);
      f.frame();
    }
    f.say({ type: 'broken', skill, began: 500, ...HERE });
    f.frame(60);
    expect(sizes(f), skill).toEqual([[THERE.x, whole]]);
    expect([amount(f.scene, 'seals'), amount(f.scene, 'glints'), f.shaken.mock.calls.length], skill).toEqual([0, 0, 0]);
    f.fx.dispose();
  }
});

it('opens a band between two rims, dims it, and leaves the middle free for as long as the wide circle burns', () => {
  const f = field(),
    light: number[] = [],
    from = () => mesh(f.scene, 'seals').geometry.getAttribute('aFrom').getX(0);
  play(f, 'grand', (i) => {
    if (i < 24) expect(amount(f.scene, 'seals'), 'frame ' + i).toBe(0);
    // Its teeth stand on the outermost rim, and only there.
    expect(sizes(f).length, 'frame ' + i).toBe(1);
    if (i > 24) light[i] = mesh(f.scene, 'seals').geometry.getAttribute('aTint').getY(1);
    if (i % 60 === 40) f.pulse({ radius: grand.radius });
  }, 100);
  expect(sizes(f)).toEqual([[THERE.x, wide]]);
  expect(amount(f.scene, 'seals')).toBe(2);
  expect(from() * grand.radius).toBeGreaterThan(array.radius);
  expect(light[80]).toBeLessThan(0.7 * light[36]);
  // Whoever comes near later sees the same without having seen it made.
  const late = field();
  late.seals.clear();
  late.pulse({ radius: grand.radius });
  late.frame();
  expect([sizes(late), amount(late.scene, 'seals')]).toEqual([[[THERE.x, wide]], 2]);
  for (const x of [f, late]) x.fx.dispose();
});

it('has the second rim out before the band opens, and both of them whole and still before it strikes', () => {
  for (const remote of [false, true]) {
    const f = field({ remote }),
      rims: number[] = [],
      bands: number[][] = [],
      { first, opens, strikes } = Object.fromEntries(led('grand')!.map(([s, at]) => [Object.keys(stages.grand)[s], at]));
    play(f, 'grand', (i) => {
      // The thin one that only tells how far it will go is always as large.
      rims[i] = Math.max(...drawnRims(f.scene).filter(({ power }) => !power).map(({ radius }) => radius));
      bands[i] = band(f.scene);
    }, 60);
    expect([first, opens, strikes]).toEqual([12, 24, 32]);
    for (let i = first + 1; i < opens; i++) expect(rims[i], 'rim ' + i).toBeGreaterThan(rims[i - 1]);
    for (let i = 0; i < opens; i++) expect(bands[i], 'band ' + i).toEqual([0, 0]);
    // What can be seen of it opens in four frames.
    for (let i = opens; i < opens + 4; i++) expect(bands[i][1], 'band ' + i).toBeGreaterThan(Math.max(0.32, bands[i - 1][1]));
    for (let i = opens; i < opens + 4; i++) expect(rims[i], 'rim ' + i).toBeCloseTo(rims[59]);
    for (let i = opens + 4; i < 60; i++) {
      expect(rims[i], 'rim ' + i).toBeCloseTo(rims[59]);
      expect(bands[i], 'band ' + i).toEqual([expect.closeTo(0.99 * grand.radius), 1]);
    }
    f.fx.dispose();
  }
});

it('lets all of a wide circle fall in or close, and opens all of it again, frame by frame', () => {
  for (const remote of [false, true])
    for (const skill of ['shift', 'unseal'] as const) {
      const f = field({ remote });
      play(f, 'grand', undefined, 100);
      expect(sizes(f)).toEqual([[THERE.x, wide]]);
      const seen: number[][] = [];
      play(f, skill, (i) => (seen[i] = [toothed(f.scene)[0]?.radius ?? 0, band(f.scene)[0]]), 60);
      const [from, to] = skill === 'shift' ? [0, glide.from] : [6, 10];
      for (let i = from + 1; i < to; i++)
        for (const part of [0, 1]) {
          expect(seen[i][part], [skill, i, part].join(' ')).toBeLessThan(seen[i - 1][part]);
          expect(seen[i - 1][part] - seen[i][part], [skill, i, part].join(' ')).toBeLessThan(0.3 * grand.radius);
        }
      // Before it is gone there is little of it left.
      for (const part of seen[to - 1]) expect(part, skill).toBeLessThan(0.4 * grand.radius);
      expect(seen[to + 1], skill).toEqual([0, 0]);
      if (skill === 'shift') {
        for (const part of seen[glide.to]) expect(part).toBeLessThan(0.8 * grand.radius);
        expect(sizes(f)).toEqual([[HERE.x, wide]]);
      }
      f.fx.dispose();
    }
});

it('bursts in as many strokes as beats were left, and half of them in each of two systems', () => {
  const strokes = (setting: Setting) => {
    const f = field(setting),
      line = vi.spyOn(f.seals, 'line'),
      bolt = vi.spyOn(f.seals, 'bolt');
    play(f, 'unseal', undefined, 20);
    // A column is one line, and so is every third of a bolt.
    const bolts = bolt.mock.calls.length,
      columns = line.mock.calls.filter(([kind]) => kind === 'brushed').length - 3 * bolts;
    f.fx.dispose();
    return [columns, bolts];
  };
  for (const left of [1, 3, 6]) {
    const all = strokesOf(left, array.beats);
    expect(strokes({ left })).toEqual([all, 0]);
    expect(strokes({ left, of: ['pierce'] })).toEqual([0, all]);
    expect(strokes({ left, of: ['crush', 'pierce'] })).toEqual([Math.ceil(all / 2), Math.max(1, Math.floor(all / 2))]);
    // Those of somebody else are fewer.
    expect(strokes({ left, remote: true })).toEqual([Math.ceil(all / 2), 0]);
  }
});

it('does not let a circle go out once more after it has burst, nor come back with a beat that was on its way', () => {
  const f = field(),
    fade = vi.spyOn(f.seals, 'ripple');
  play(f, 'unseal', undefined, 20);
  const rings = fade.mock.calls.length;
  f.say({ type: 'fade', ...THERE, ring: RING, radius: array.radius, family: 'crush' });
  expect(fade.mock.calls.length).toBe(rings);
  f.pulse();
  f.frame();
  expect(sizes(f)).toEqual([]);
  f.fx.dispose();
});

it('is quiet before it strikes: a thin rim, one light on a drop, and nothing else that shines', () => {
  const lights = (skill: Work, from: number, to: number) => {
    const f = field(),
      seen: number[] = [];
    play(f, skill, (i) => i >= from && i < to && seen.push(amount(f.scene, 'glints')), to);
    f.fx.dispose();
    return Math.max(...seen);
  };
  expect(lights('grand', 28, 32)).toBe(0);
  // The spark in her hand is going out by then.
  expect(lights('unseal', 10, 14)).toBeLessThanOrEqual(2);
});

it('draws a second use that follows within a second', () => {
  const f = field(),
    line = vi.spyOn(f.seals, 'line');
  play(f, 'shift', undefined, 40);
  const once = line.mock.calls.length;
  for (let i = 0; i < 40; i++) {
    tell(f, 'shift', i, { began: 540, ...THERE, to: HERE });
    f.frame();
  }
  expect(line.mock.calls.length).toBe(2 * once);
  f.fx.dispose();
});

it('shows less of what others do, and always their ground', () => {
  const cover = (allies: Setting['allies'], remote = true) => {
    const f = field({ allies, remote }),
      acts = vi.spyOn(f.seals, 'line');
    play(f, 'grand', (i) => i === 40 && f.pulse({ radius: grand.radius }), 80);
    const drum = mesh(f.scene, 'seals').geometry.getAttribute('aTint').getW(0),
      said = [amount(f.scene, 'seals'), +drum.toFixed(2), acts.mock.calls.filter(([kind]) => kind !== 'cut').length] as const;
    f.fx.dispose();
    return said;
  };
  expect(cover('full', false)).toEqual([2, 1, 13]);
  // Half of the strokes around the rim, and the line from her hand. The two of a beat are not counted.
  expect(cover('full')).toEqual([1, 0.32, 7]);
  expect(cover('soft')).toEqual([1, 0.28, 7]);
  expect(cover('off')).toEqual([1, 0.28, 0]);
});

it('shows the circle of somebody else where it is from that very frame on, whatever he wants to see of the rest', () => {
  for (const allies of ['full', 'soft', 'off'] as const) {
    const f = field({ allies, remote: true });
    play(f, 'shift', undefined, 60);
    expect(sizes(f), allies).toEqual([[HERE.x, whole]]);
    const g = field({ allies, remote: true });
    play(g, 'grand', undefined, skills.grand.total);
    expect([sizes(g), amount(g.scene, 'seals')], allies).toEqual([[[THERE.x, wide]], 1]);
    for (const x of [f, g]) x.fx.dispose();
  }
});

it('keeps the drum still for eyes that bear no motion, and leaves out the stars for those that bear no flashes', () => {
  const turns = (still: boolean) => {
    const f = field({ still }),
      at = new Set<number>();
    play(f, 'grand', (i) => i > 40 && at.add(mesh(f.scene, 'seals').geometry.getAttribute('aFacing').getX(0)), 80);
    f.fx.dispose();
    return at.size;
  };
  expect(turns(true)).toBe(1);
  expect(turns(false)).toBeGreaterThan(30);
  for (const flash of [0, 1]) {
    const f = field({ flash }),
      add = vi.spyOn(f.fx.kit.lights, 'add');
    play(f, 'unseal');
    const kinds = add.mock.calls.map(([kind]) => kind);
    expect(kinds.includes('star')).toBe(!!flash);
    expect(kinds).toContain('brushed');
    f.fx.dispose();
  }
});

it('steps back with the view as Đại Trận opens, half as far or not at all for those who want it so', () => {
  const { shake } = skills.grand.marks,
    far = (how: 'off' | 'soft' | 'full', looks = true) => Math.max(...Array.from({ length: 40 }, (_, i) => stepBack(i / 60, shareOf(how, looks), shake)));
  expect(far('full')).toBeCloseTo(shake.back, 2);
  expect(far('soft')).toBeGreaterThan(0.3 * shake.back);
  expect(far('soft')).toBeLessThan(0.6 * shake.back);
  expect([far('off'), far('full', false), stepBack(shake.seconds, 1, shake)]).toEqual([0, 0, 0]);
  const f = field();
  play(f, 'grand');
  play(f, 'unseal');
  expect(f.shaken.mock.calls.map(([felt]) => felt)).toEqual([shake, skills.unseal.marks.shake]);
  f.fx.dispose();
});
