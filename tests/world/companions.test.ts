import { it, expect } from 'vitest';
import { animals, keep, onRoad, grade, companionTip } from '../../src/world/animals';
import { features, unlock, applyField } from '../../src/world/journey';
import { freshHero, grant } from '../../src/world/build';
import { add, total } from '../../src/world/workshop';
import { marks, origin, places, pt, distance } from '../../src/world/shore';
import { Interest } from '../../server/world/interest';
import { Zone } from '../../src/world/zone';
import { key } from '../../src/world/protocol';
function start() {
  const h = freshHero('Kiều');
  unlock(h, [...features], 0);
  const doAt = (cmd: string, id: string, area: 'shore' | 'lake' = 'shore') => keep(h, { ...marks(area)[id], area }, cmd);
  return { h, b: animals(h)!, s: h.journey!.story, doAt };
}
it('gates pets by personal story, spends the deer reins once, and tracks unique stops', () => {
  const { h, b, s, doAt } = start();
  expect(() => doAt('horse', 'ferry')).toThrow();
  s.choices.push(0, 0, 0);
  expect(() => doAt('horse', 'ferry')).toThrow();
  doAt('trail', 'bridge');
  doAt('horse', 'ferry');
  for (const place of ['shore/shrine', 'shore/gate', 'shore/forge']) {
    const e = { id: 'a', kind: 'visit' as const, source: place, place, mount: 'horse' as const };
    applyField(h, e);
    expect(() => applyField(h, e)).toThrow();
  }
  expect(grade(b, 'horse')).toBe(1);
  s.side.push(3);
  expect(() => doAt('deer', 'shrine', 'lake')).toThrow();
  const bench = h.journey!.bench!;
  add(bench, 'reins', 1, true);
  doAt('deer', 'shrine', 'lake');
  doAt('horse', 'dock');
  doAt('deer', 'dock');
  expect(total(bench, 'reins')).toBe(0);
  s.choices.push(0);
  doAt('bird', 'shrine', 'lake');
  expect(companionTip(h, places.shrine, 'shore', [], 0)).toContain('Quặng');
  expect(companionTip(h, places.dock, 'shore', [], 0)).toBeUndefined();
  grant(h, { kind: 'mob', source: 'a', pet: 'bird' });
  expect(b.trips.bird).toBe(1);
});
it('keeps the mount on wide roads only, boosts travel exactly 25%, and hides passenger companions without removing actors', () => {
  const { h, b } = start();
  expect(onRoad(pt(30, -15), 'lake', false)).toBe(false);
  expect(onRoad(places.bridge, 'shore', false)).toBe(false);
  b.mount = 'horse';
  b.pet = 'fox';
  b.owned.push('horse', 'fox');
  const z = new Zone('shore', 'a'),
    p = z.join('a', h),
    q = z.join('b', structuredClone(h));
  p.mounted = true;
  Object.assign(q, origin);
  for (const s of [p, q]) {
    s.input = { x: 1, z: 0, keys: 0 };
    s.lastInput = 0;
  }
  z.step();
  expect(distance(p, origin) / distance(q, origin)).toBeCloseTo(1.25);
  const interest = new Interest();
  b.hideOthers = true;
  const frame = interest.frame(z, p, 1);
  expect(frame.animals?.length).toBe(1);
  expect(frame.actors.some((a) => a[0] === 'b')).toBe(true);
  p.input.keys = key.slash;
  z.step();
  expect(p.mounted).toBe(false);
  p.mounted = true;
  Object.assign(p, pt(139, 50));
  z.step();
  expect(p.mounted).toBe(false);
});
