import { Vector3, type Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { WorldEffects } from '../../src/render/worldEffects';
import type { Field } from '../../src/render/worldSword';
import { skills as fists, stages as fistStages, thunder } from '../../src/world/crafts/fist';
import { shines, star } from '../../src/world/crafts/seal';
import { moon, stages as swordStages } from '../../src/world/crafts/sword';
import type { Effect } from '../../src/world/protocol';
import { pt, type Point } from '../../src/world/shore';
import { count, stage } from './backdrop';

afterEach(() => {
  whose.own = true;
});

/** Somebody in the middle of an empty field, and what is drawn of him. */
function field(flash = 1) {
  const { ctx, scene } = stage(),
    shaken = vi.fn(),
    known = { where: () => new Vector3(), face: () => 0, hands: () => undefined, foes: () => [], pair: () => ['slash', 'crush'], systems: () => [], shaken } as unknown as Field,
    fx = new WorldEffects(ctx, { flash }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]);
  fx.field = known;
  const run = (ticks: number) => {
      for (let i = 0; i < ticks; i++) fx.draw(1 / 60, pt(0, 0), [], false, false, false);
    },
    act = (by: Effect['by'], skill: string, amount: number, at: Point, to?: Point, more: Partial<Effect> = {}) =>
      fx.receive([{ type: 'act', by, skill, amount, began: 0, x: at.x, z: at.z, to, actor: 'me', family: 'pierce', ...more }], pt(0, 0));
  run(2);
  return { fx, scene, shaken, run, act };
}
const all = (scene: Scene) => ['glints', 'marks', 'seals', 'arcs'].map((name) => count(scene, name));
const nothing = [0, 0, 0, 0];

it('lets a moon hang for as long as it does in the region, and shuts it at once', () => {
  const s = swordStages.moon,
    there = pt(0, 4),
    way = pt(0, 5);
  const f = field();
  f.act('sword', 'moon', s.begins, pt(0, 0), there);
  f.act('sword', 'moon', s.opens, there, way);
  f.run(moon.lasts - 10);
  // The crescent itself, and on the ground how far it takes them.
  expect([count(f.scene, 'arcs'), count(f.scene, 'marks')]).toEqual([1, 1]);
  f.run(30);
  expect(all(f.scene)).toEqual(nothing);

  f.act('sword', 'moon', s.opens, there, way);
  f.run(60);
  f.act('sword', 'moon', s.shuts, there, way);
  f.run(6);
  // It is not there twice while its two horns meet.
  expect(count(f.scene, 'arcs')).toBe(2);
  expect(f.shaken).toHaveBeenCalledTimes(1);
  f.run(60);
  expect(all(f.scene)).toEqual(nothing);
  f.fx.dispose();
});

it('shows where it will thunder until it does, or no longer when he is broken off', () => {
  const s = fistStages.thunder,
    end = pt(0, thunder.reach);
  for (const told of [undefined, 'ahead'] as const) {
    const f = field();
    f.act('fist', 'thunder', s.strikes, pt(0, 0), end, { told });
    // What his own page has shown ahead is only told the place later on, and is not drawn twice.
    if (told) {
      f.run(30);
      expect(count(f.scene, 'marks')).toBe(1);
      f.act('fist', 'thunder', s.strikes, pt(0, 0), end, { told: 'echo' });
    }
    f.run(told ? 10 : fists.thunder.echo - 2);
    expect(count(f.scene, 'marks')).toBeGreaterThanOrEqual(2);
    f.act('fist', 'thunder', s.answers, end);
    f.run(3);
    // From the sky to the ground in one go, and then it is over.
    expect(count(f.scene, 'glints')).toBeGreaterThanOrEqual(12);
    f.run(117);
    expect(all(f.scene)).toEqual(nothing);
    f.fx.dispose();
  }
  const f = field();
  f.act('fist', 'thunder', s.strikes, pt(0, 0), end);
  f.act('fist', 'thunder', s.gone, end);
  f.run(50);
  expect(all(f.scene)).toEqual(nothing);
  f.fx.dispose();
});

it('keeps a star where it was put until it is told that it is gone, and draws no line without a circle', () => {
  const f = field(),
    there = pt(0, 5);
  f.act('seal', 'star', shines.begins, pt(0, 0), there);
  f.act('seal', 'star', shines.falls, there);
  f.run(120);
  expect([count(f.scene, 'seals'), count(f.scene, 'glints'), count(f.scene, 'marks')]).toEqual([1, 1, 1]);
  f.act('seal', 'star', shines.beats, pt(3, 5), there, { radius: 3 });
  f.run(2);
  expect(count(f.scene, 'marks')).toBe(2);
  f.act('seal', 'star', shines.fades, there);
  f.run(60);
  expect(all(f.scene)).toEqual(nothing);
  // Should the word never come, it is gone soon after its time.
  f.act('seal', 'star', shines.falls, there);
  f.run(star.lasts + 60);
  expect(all(f.scene)).toEqual(nothing);
  f.fx.dispose();
});

it('has no flash for whoever wants none', () => {
  const f = field(0);
  f.act('sword', 'moon', swordStages.moon.shuts, pt(0, 4), pt(0, 5));
  f.act('fist', 'thunder', fistStages.thunder.answers, pt(0, 4));
  f.act('seal', 'star', shines.falls, pt(0, 4));
  const { lights } = (f.fx as unknown as { kit: { lights: { pool: { items: { born: number; life: number; kind: number }[] } } } }).kit;
  expect(lights.pool.items.filter(({ born, kind }) => born > 0 && kind === 0)).toEqual([]);
  f.fx.dispose();
});
