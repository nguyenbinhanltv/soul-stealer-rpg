import * as T from 'three';
import { beforeAll, expect, it } from 'vitest';
import type { AssetLibrary, QualityLevel } from '../../src/render/contracts';
import { Environment } from '../../src/render/environment';
import { DENSITY } from '../../src/render/plants';
import { pitch } from '../../src/render/shore/camps';
import { Dock } from '../../src/render/shore/dock';
import { rng } from '../../src/render/shore/ground';
import { Lamps } from '../../src/render/shore/lamps';
import { Land } from '../../src/render/shore/land';
import { Surfaces } from '../../src/render/shore/surfaces';
import { Grass, Meadow, scatter } from '../../src/render/shore/wilds';
import type { PondContext } from '../../src/render/world/water';
import { camps, places, pt, stones, trails, trees, type Point } from '../../src/world/shore';
import { assetsOf } from '../figures';

let assets: AssetLibrary;
beforeAll(async () => {
  assets = await assetsOf('diorama', 'props', 'trees', 'grove', 'bell');
}, 60_000);

/** The shore as `Shore` lays it out, without a graphics card and without what belongs to a player. */
function shore(scenery: boolean, scattered = true) {
  const env = new Environment('spring', true, scenery);
  const surfaces = new Surfaces({ env, assets } as unknown as PondContext, new T.Texture());
  const land = new Land(surfaces, new Lamps(), false, rng(40));
  const landmarks = Object.values(places);
  if (scattered) scatter(land, landmarks);
  const meadow = scenery ? new Meadow(land, landmarks, false) : undefined;
  if (!meadow) new Grass(land, landmarks);
  new Dock(land);
  pitch(land);
  // The next number of the row of chance says whether as many were drawn as before.
  const next = land.rand();
  meadow?.settle();
  land.copies.settle();
  return { land, surfaces, next };
}
/** Sees all of it. */
const everything = new T.Frustum().setFromProjectionMatrix(new T.OrthographicCamera(-400, 400, 400, -400, -400, 400).projectionMatrix);
/** Where every copy stands, by the shape it has. */
function standing({ land }: ReturnType<typeof shore>, level: QualityLevel) {
  land.drawAt(level);
  land.copies.show(everything, undefined, new T.Vector3(0, 15, 14));
  const found = new Map<T.BufferGeometry, string[]>();
  for (const row of land.root.children) {
    if (!(row instanceof T.InstancedMesh) || !row.layers.isEnabled(0)) continue;
    const list = found.get(row.geometry) ?? [];
    for (let i = 0; i < row.count; i++) list.push([...row.instanceMatrix.array.slice(i * 16, i * 16 + 16)].map((v) => v.toFixed(3)).join());
    found.set(row.geometry, list);
  }
  return found;
}
const placeOf = (matrix: string): Point => pt(Number(matrix.split(',')[12]), Number(matrix.split(',')[14]));
const near = (list: readonly string[], p: Point) => list.some((m) => Math.hypot(placeOf(m).x - p.x, placeOf(m).z - p.z) < 0.01);

it('shows the same places at every level, and leaves out only what nobody can run into', () => {
  const place = shore(true),
    { surfaces } = place;
  const [low, medium, high] = (['low', 'medium', 'high'] as const).map((level) => standing(place, level));
  const plants = new Set<T.BufferGeometry>(['spring', 'summer', 'autumn'].flatMap((season) => (['low', 'tall'] as const).map((growth) => surfaces.plant(season as 'spring', growth).geometry)));
  let thinned = 0;
  for (const [shape, all] of high) {
    const some = medium.get(shape) ?? [],
      few = low.get(shape) ?? [];
    if (!plants.has(shape)) {
      // Trees, rocks, lamps, bamboo and whatever else: every one of them, where it was.
      expect(few).toEqual(all);
      expect(some).toEqual(all);
      continue;
    }
    const [every, most] = [new Set(all), new Set(some)];
    expect(some.every((m) => every.has(m))).toBe(true);
    expect(few.every((m) => most.has(m))).toBe(true);
    if (all.length < 200) continue;
    thinned++;
    expect(few.length / all.length).toBeCloseTo(DENSITY.low, 1);
    expect(some.length / all.length).toBeCloseTo(DENSITY.medium, 1);
  }
  expect(thinned).toBeGreaterThan(2);
  // What the rules know of stands where they say, whatever the level.
  const shapeOf = (o: T.Object3D) => (o as T.Mesh<T.BufferGeometry>).geometry;
  const rocks = low.get(shapeOf(surfaces.prop('props', 'stone_peak')))!,
    stalks = low.get(shapeOf(surfaces.prop('grove', 'bamboo_stalk')))!;
  for (const p of stones) expect(near(rocks, p)).toBe(true);
  for (const p of trees) expect(near(stalks, p)).toBe(true);
});

it('deals the same row of chance as without the scenery, so nothing else moves', () => {
  const [plain, wild] = [false, true].map((scenery) => shore(scenery));
  expect(wild.next).toBe(plain.next);
  const rocks = (of: ReturnType<typeof shore>) => standing(of, 'high').get((of.surfaces.prop('props', 'stone_peak') as T.Mesh<T.BufferGeometry>).geometry)!;
  expect(rocks(wild)).toEqual(rocks(plain));
});

it('lets nothing tall grow in a fight, or between one and the camera', () => {
  const place = shore(true),
    { surfaces } = place,
    all = standing(place, 'high');
  const tall = (['spring', 'summer', 'autumn'] as const).flatMap((season) => all.get(surfaces.plant(season, 'tall').geometry) ?? []);
  expect(tall.length).toBeGreaterThan(20);
  for (const c of [...camps, places.gate, places.boss])
    for (const m of tall) {
      const p = placeOf(m);
      expect(Math.abs(p.x - c.x) < 10 && p.z > c.z - 10 && p.z < c.z + 10, JSON.stringify([p, c])).toBe(false);
    }
});

it('leaves the trails and the floor of every fight trodden down', () => {
  // Without the few single plants that chance puts anywhere.
  const place = shore(true, false),
    all = standing(place, 'high');
  const low = (['spring', 'summer', 'autumn'] as const).flatMap((season) => all.get(place.surfaces.plant(season, 'low').geometry) ?? []);
  expect(low.length).toBeGreaterThan(1000);
  // Around the dock it grows on the banks, where nobody walks.
  const open = low.map(placeOf).filter((p) => Math.hypot(p.x, p.z) > 27);
  let nearest = Infinity;
  for (const way of trails('shore', false))
    way.slice(1).forEach((b, i) => {
      const a = way[i],
        [dx, dz] = [b.x - a.x, b.z - a.z];
      for (const p of open) {
        const t = T.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
        nearest = Math.min(nearest, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t));
      }
    });
  expect(nearest).toBeGreaterThan(1.6);
  for (const c of [...camps, places.gate, places.boss]) expect(Math.min(...open.map((p) => Math.hypot(p.x - c.x, p.z - c.z)))).toBeGreaterThan(6.9);
});
