import * as T from 'three';
import { beforeAll, expect, it } from 'vitest';
import type { AssetLibrary, QualityLevel } from '../../src/render/contracts';
import { Environment } from '../../src/render/environment';
import { DENSITY } from '../../src/render/plants';
import { pitch } from '../../src/render/shore/camps';
import { CRAGS } from '../../src/render/shore/crags';
import { Dock } from '../../src/render/shore/dock';
import { rng } from '../../src/render/shore/ground';
import { Lake } from '../../src/render/shore/lake';
import { Lamps } from '../../src/render/shore/lamps';
import { Land } from '../../src/render/shore/land';
import { Surfaces } from '../../src/render/shore/surfaces';
import { Grass, Meadow, scatter } from '../../src/render/shore/wilds';
import type { PondContext } from '../../src/render/world/water';
import { camps, lakePlaces, offset, places, pt, stones, trails, trees, winterCamps, type Point } from '../../src/world/shore';
import { assetsOf } from '../figures';

let assets: AssetLibrary;
beforeAll(async () => {
  assets = await assetsOf('diorama', 'props', 'trees', 'grove', 'bell', 'ice');
}, 60_000);

/** An area as `Shore` lays it out, without a graphics card and without what belongs to a player. */
function area(lake: boolean, scenery: boolean) {
  const env = new Environment(lake ? 'winter' : 'spring', true, scenery);
  const surfaces = new Surfaces({ env, assets } as unknown as PondContext, new T.Texture());
  const land = new Land(surfaces, new Lamps(), lake, rng(40), trails(lake ? 'lake' : 'shore', lake));
  const landmarks = Object.values(lake ? lakePlaces : places);
  scatter(land, landmarks);
  const meadow = scenery ? new Meadow(land, landmarks) : undefined;
  if (!meadow) new Grass(land, landmarks);
  if (lake) new Lake(land, true);
  else new Dock(land);
  pitch(land);
  // The next number of the row of chance says whether as many were drawn as before.
  const next = land.rand();
  meadow?.settle();
  land.copies.settle();
  return { land, surfaces, next };
}
const shore = (scenery: boolean) => area(false, scenery);
/** The golem of the ice pass, where `Zone` puts it. */
const golem = offset(lakePlaces.ice, 0, 6);
const { shrine, grove, bridge, gate, boss } = places;
/** A hunt has stages at the shrine, in the grove and at the bridge. */
const FIGHTS = {
  shore: [...camps, gate, boss, shrine, grove, bridge],
  lake: [...winterCamps, lakePlaces.contest, golem],
};
/** Sees all of it. */
const everything = new T.Frustum().setFromProjectionMatrix(new T.OrthographicCamera(-400, 400, 400, -400, -400, 400).projectionMatrix);
/** The shapes that a rock can have. */
const crags = (surfaces: Surfaces) => [...new Set(Array.from({ length: CRAGS }, (_, k) => (surfaces.rock(k) as T.Mesh<T.BufferGeometry>).geometry))];
/** Where every copy stands, by the shape it has. */
function standing({ land }: ReturnType<typeof area>, level: QualityLevel) {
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

/** Where the plants of an area are at the highest level. */
function grown(place: ReturnType<typeof area>, ...growths: readonly ('low' | 'tall')[]): Point[] {
  const all = standing(place, 'high'),
    seasons = place.land.lake ? (['winter'] as const) : (['spring', 'summer', 'autumn'] as const);
  return seasons.flatMap((season) => growths.flatMap((growth) => all.get(place.surfaces.plant(season, growth).geometry) ?? [])).map(placeOf);
}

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
  const rocks = crags(surfaces).flatMap((shape) => low.get(shape)!),
    stalks = low.get(shapeOf(surfaces.prop('grove', 'bamboo_stalk')))!;
  for (const p of stones) expect(near(rocks, p)).toBe(true);
  for (const p of trees) expect(near(stalks, p)).toBe(true);
});

it('deals the same row of chance as without the scenery, so nothing else moves', () => {
  for (const lake of [false, true]) {
    const [plain, wild] = [false, true].map((scenery) => area(lake, scenery));
    expect(wild.next).toBe(plain.next);
    const rocks = (of: ReturnType<typeof area>) => {
      const all = standing(of, 'high');
      return crags(of.surfaces).flatMap((shape) => all.get(shape)!).sort();
    };
    const [now, before] = [rocks(wild), rocks(plain)];
    // Along the way over the ice most of them have given way to plates of it. Every other one stands where it stood.
    const left = new Set(now),
      gone = before.filter((m) => !left.has(m));
    if (!lake) expect(gone).toEqual([]);
    expect(gone.map(placeOf).filter((p) => Math.abs(Math.abs(p.z + 15) - 6.5) > 0.6)).toEqual([]);
    expect(now.length).toBe(before.length - gone.length);
  }
});

it.each(['shore', 'lake'] as const)('lets nothing tall stand in a fight, or between one and the camera, at the %s', (name) => {
  const place = area(name === 'lake', true),
    tall = grown(place, 'tall');
  expect(tall.length).toBeGreaterThan(20);
  const all = standing(place, 'high'),
    trunks = ['a', 'b'].flatMap((kind) => all.get((place.surfaces.prop('trees', 'trunk_' + kind) as T.Mesh<T.BufferGeometry>).geometry)!.map(placeOf));
  expect(trunks.length).toBeGreaterThan(80);
  for (const c of FIGHTS[name]) {
    expect(tall.filter((p) => Math.abs(p.x - c.x) < 10 && Math.abs(p.z - c.z) < 10)).toEqual([]);
    // The trees around a camp stand behind it and beside it, and those of the next one do not stand before it.
    expect(trunks.filter((p) => Math.abs(p.x - c.x) < 9 && p.z > c.z && p.z < c.z + 16)).toEqual([]);
  }
});

it('lets nothing grow in the water of the lake', () => {
  const plants = grown(area(true, true), 'low', 'tall');
  expect(plants.length).toBeGreaterThan(1000);
  expect(plants.filter((p) => Math.abs(p.z + 15) < 7)).toEqual([]);
});

it.each(['shore', 'lake'] as const)('lets nothing at all grow on the floor of a fight at the %s', (name) => {
  const plants = grown(area(name === 'lake', true), 'low', 'tall');
  for (const c of FIGHTS[name]) expect(plants.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 6.9)).toEqual([]);
});

it.each(['shore', 'lake'] as const)('leaves the trails trodden down at the %s', (name) => {
  const plants = grown(area(name === 'lake', true), 'low', 'tall');
  expect(plants.length).toBeGreaterThan(1000);
  // Around the dock it grows on the banks, where nobody walks.
  const open = name === 'lake' ? plants : plants.filter((p) => Math.hypot(p.x, p.z) > 27);
  let nearest = Infinity;
  for (const way of trails(name, true))
    way.slice(1).forEach((b, i) => {
      const a = way[i],
        [dx, dz] = [b.x - a.x, b.z - a.z];
      for (const p of open) {
        const t = T.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
        nearest = Math.min(nearest, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t));
      }
    });
  expect(nearest).toBeGreaterThan(1.6);
});
