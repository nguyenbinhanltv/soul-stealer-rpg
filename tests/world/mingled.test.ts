import { expect, it } from 'vitest';
import { seasonAt } from '../../src/render/season';
import { mingled } from '../../src/render/shore/land';
import { TERRAIN_SURFACE } from '../../src/render/terrain';

/** Every metre along a line. */
const along = (from: number, to: number, at: (i: number) => [number, number]) =>
  Array.from({ length: to - from }, (_, i) => at(from + i)).map(([x, z]) => ({ x, z }));
const share = (points: { x: number; z: number }[], season: string) => points.filter((p) => mingled(p) === season).length / points.length;

it('lets the trees of two seasons stand among each other where they meet', () => {
  // On the line itself about half of each, and the fewer the further away.
  expect(share(along(-20, 60, (x) => [x, 20]), 'autumn')).toBeGreaterThan(0.35);
  expect(share(along(-20, 60, (x) => [x, 20]), 'spring')).toBeGreaterThan(0.35);
  expect(share(along(-20, 60, (x) => [x, 26]), 'autumn')).toBeLessThan(0.3);
  expect(share(along(25, 105, (z) => [-28, z]), 'summer')).toBeGreaterThan(0.35);
});

it('leaves them alone elsewhere, and gives a place the same tree every time', () => {
  for (const p of [...along(-10, 60, (x) => [x, 30]), ...along(-10, 60, (x) => [x, 9]), ...along(-20, 60, (z) => [-40, z])]) {
    expect(mingled(p)).toBe(seasonAt(p.x, p.z));
    expect(mingled({ ...p })).toBe(mingled(p));
  }
});

it('sweeps no leaves together where there is fighting', () => {
  expect(TERRAIN_SURFACE).toMatch(/stOpen = smoothstep\(0\.16, 0\.50, stPlan\.g\)/);
  expect(TERRAIN_SURFACE).toMatch(/stMeet = max\(stNigh\.x, stNigh\.y\) \* stOpen/);
});
