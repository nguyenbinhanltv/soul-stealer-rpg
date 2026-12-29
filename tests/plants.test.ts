import * as T from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BIOME_ORDER } from '../src/game/config';
import type { BiomeId } from '../src/game/types';
import { Air, AIR_GLSL } from '../src/render/air';
import type { Anchor, AssetLibrary, QualityLevel } from '../src/render/contracts';
import { Environment } from '../src/render/environment';
import { drawPlainly, fewerLeaves, receding, SIMPLER, type Receding } from '../src/render/farShape';
import { PALETTES } from '../src/render/palette';
import { DENSITY, leafOf, lotusOf, ochre, padsOf, plantOf } from '../src/render/plants';
import { shadowCells } from '../src/render/world/cells';
import { bedOf, thin } from '../src/render/world/garden';
import { plainerLantern } from '../src/render/world/lanterns';
import { assetsOf } from './figures';

const LEVELS: QualityLevel[] = ['low', 'medium', 'high'];
let assets: AssetLibrary;
beforeAll(async () => {
  const library = await assetsOf('diorama', 'props', 'trees', 'grove');
  const anchors = (_: string, prefix: string) => {
    const found: Anchor[] = [];
    const root = library.instantiate('diorama');
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.name.startsWith(prefix)) found.push({ position: o.getWorldPosition(new T.Vector3()), yaw: o.rotation.y, scale: o.scale.x } as Anchor);
    });
    return found;
  };
  assets = { ...library, anchors } as AssetLibrary;
}, 60_000);
const shapeOf = (asset: 'props' | 'trees', node: string) => assets.parts(asset, node)[0].geometry;

describe('the wind', () => {
  const spots = Array.from({ length: 400 }, (_, i) => [((i * 37) % 200) - 100 + 0.3, ((i * 61) % 180) - 90 + 0.7]);

  it('goes over neighbours as one gust, and not over everything at once', () => {
    const air = new Air();
    air.update(new T.Vector3(0.8, 0, 0.5), 3);
    const all = spots.map(([x, z]) => air.bendAt(x, z));
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(0.6);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0.1);
    expect(Math.max(...all)).toBeLessThanOrEqual(1.2);
    for (const [x, z] of spots) expect(Math.abs(air.bendAt(x, z) - air.bendAt(x + 0.4, z + 0.3))).toBeLessThan(0.3);
  });

  it('carries the gust along: what bends here now bends further on a moment later', () => {
    const air = new Air();
    const wind = new T.Vector3(0.7, 0, -0.3);
    air.update(wind, 1);
    const from = air.uniforms.uAir.value.clone();
    const before = spots.map(([x, z]) => air.bendAt(x, z));
    air.update(wind, 0.25);
    const { x, y } = air.uniforms.uAir.value.clone().sub(from);
    // As far as the wind blows, and the way it blows.
    expect(y / x).toBeCloseTo(wind.z / wind.x, 5);
    spots.forEach(([a, b], i) => expect(air.bendAt(a + x, b + y)).toBeCloseTo(before[i], 5));
  });

  it('never jumps, however long it has blown', () => {
    const air = new Air();
    const wind = new T.Vector3(1.4, 0, 0.9);
    let last = air.bendAt(3, 4);
    for (let i = 0; i < 4000; i++) {
      air.update(wind, 1 / 60);
      const next = air.bendAt(3, 4);
      expect(Math.abs(next - last)).toBeLessThan(0.12);
      last = next;
    }
    expect(air.uniforms.uAir.value.x).toBeLessThan(96);
  });

  it('is the same in the shaders as on the processor', () => {
    const lines = AIR_GLSL.slice(AIR_GLSL.indexOf('vec2 q'), AIR_GLSL.lastIndexOf('}'));
    const body = lines
      .replace(/vec2 q = \(p - uAir\.xy\) \* ([\d.]+);/, 'const q = { x: (p.x - uAir.x) * $1, y: (p.y - uAir.y) * $1 };')
      .replace('float gust', 'const gust')
      .replaceAll('sin(', 'Math.sin(');
    const shader = new Function('p', 'phase', 'uAir', body) as (p: object, phase: number, uAir: T.Vector4) => number;
    const air = new Air();
    air.update(new T.Vector3(0.8, 0, 0.5), 7);
    for (const [x, z] of spots) expect(shader({ x, y: z }, 1.3, air.uniforms.uAir.value)).toBeCloseTo(air.bendAt(x, z, 1.3), 4);
  });

  it('is the gale of the Tower when that blows, and stands still for whoever asked for less motion', () => {
    const env = new Environment('autumn', false, true);
    const air = env.air!;
    env.gale.set(-1, 0);
    env.update(0.1);
    const { uWind } = env.uniforms;
    expect([air.uniforms.uAir.value.z, air.uniforms.uAir.value.w]).toEqual([uWind.value.x, uWind.value.z]);
    expect(uWind.value.x).toBeLessThan(-1);
    air.still = true;
    env.update(0.1);
    const held = air.uniforms.uAir.value.clone();
    const { time } = air;
    for (let i = 0; i < 50; i++) env.update(0.1);
    expect(air.uniforms.uAir.value).toEqual(held);
    expect(air.time).toBe(time);
    expect(Math.hypot(held.z, held.w)).toBeGreaterThan(0.1);
  });

  it('is there only with the scenery', () => {
    const env = new Environment('spring', false, false);
    expect(env.air).toBeUndefined();
    expect(env.uniforms).not.toHaveProperty('uAir');
  });
});

describe('the simpler shape of what is far away', () => {
  const area = (at: ArrayLike<number>, index: ArrayLike<number>, count: number) => {
    const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    let sum = 0;
    for (let i = 0; i < count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromArray(at as number[], index[i + k] * 3));
      sum += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return sum;
  };
  /** With what is left out the picture stays the same: none of it has any size once it has got there. */
  const sheds = ({ shape, simple }: Receding, from: T.BufferGeometry) => {
    const far = shape.getAttribute('aFar').array,
      index = shape.index!.array;
    expect(index).toHaveLength(from.index!.count);
    expect(simple).toBeLessThan(index.length);
    expect(area(far, index.slice(simple), index.length - simple)).toBeLessThan(1e-6);
    for (const name of Object.keys(from.attributes)) expect(shape.getAttribute(name)).toBe(from.getAttribute(name));
  };

  it.each(BIOME_ORDER.flatMap((season) => [`foliage_${season}_a`, `foliage_${season}_b`]))('%s has half the leaves and covers as much', (node) => {
    const crown = shapeOf('trees', node);
    const both = receding(crown, fewerLeaves(crown));
    sheds(both, crown);
    const index = both.shape.index!.array;
    expect(both.simple / index.length).toBeLessThan(0.7);
    const near = area(crown.getAttribute('position').array, index, index.length),
      far = area(both.shape.getAttribute('aFar').array, index, index.length);
    expect(far / near).toBeGreaterThan(0.75);
    expect(far / near).toBeLessThan(1.3);
  });

  it('leaves a lantern its window', () => {
    const stone = shapeOf('props', 'lantern_stone');
    const both = plainerLantern(assets, stone);
    sheds(both, stone);
    expect(both.simple).toBeLessThan(stone.index!.count / 2);
    const at = stone.getAttribute('position'),
      far = both.shape.getAttribute('aFar'),
      flame = shapeOf('props', 'lantern_light').boundingBox!;
    let bars = 0;
    for (let i = 0; i < at.count; i++) {
      if (!flame.containsPoint(new T.Vector3().fromBufferAttribute(at, i))) continue;
      bars++;
      expect([far.getX(i), far.getY(i), far.getZ(i)]).toEqual([at.getX(i), at.getY(i), at.getZ(i)]);
    }
    expect(bars).toBeGreaterThan(20);
  });

  it('is there sooner the less time a level has', () => {
    for (const level of LEVELS) expect(SIMPLER[level][0]).toBeLessThan(SIMPLER[level][1]);
    for (const k of [0, 1]) expect(LEVELS.map((level) => SIMPLER[level][k])).toEqual(LEVELS.map((level) => SIMPLER[level][k]).sort((a, b) => a - b));
  });

  it('is drawn alone only where nothing nearer is left, in the shadow and in the water', () => {
    const mesh = new T.Mesh(new T.BoxGeometry());
    let calls = 0;
    mesh.onBeforeRender = () => calls++;
    const whole = mesh.geometry.index!.count;
    drawPlainly(mesh, 6, (eye) => eye.length() > 10);
    const range = (x: number, y: number) => {
      const camera = new T.PerspectiveCamera();
      camera.position.set(x, y, 0);
      camera.updateMatrixWorld();
      const all = [null, null, camera, null, null, null] as unknown as Parameters<T.Mesh['onBeforeRender']>;
      mesh.onBeforeRender(...all);
      const { count } = mesh.geometry.drawRange;
      mesh.onAfterRender(...all);
      expect(mesh.geometry.drawRange.count).toBe(whole);
      return count;
    };
    expect([range(3, 3), range(20, 3), range(3, -3)]).toEqual([whole, 6, 6]);
    expect(calls).toBe(3);
    const none = [] as unknown as Parameters<T.Mesh['onBeforeShadow']>;
    mesh.onBeforeShadow(...none);
    expect(mesh.geometry.drawRange.count).toBe(6);
    mesh.onAfterShadow(...none);
    expect(mesh.geometry.drawRange.count).toBe(whole);
  });
});

describe('what grows', () => {
  const kindsOf = (season: BiomeId) => ({
    low: plantOf(assets, season, 'low'),
    tall: plantOf(assets, season, 'tall'),
    ...Object.fromEntries([0, 1, 2].map((kind) => ['lotus' + kind, lotusOf(assets, season, kind)])),
    ...(padsOf(assets, season) && { pads: padsOf(assets, season)! }),
  });
  const box = (shape: T.BufferGeometry) => new T.Box3().setFromBufferAttribute(shape.getAttribute('position') as T.BufferAttribute);

  it('has shapes of its own in every season', () => {
    for (const growth of ['low', 'tall'] as const) {
      const shapes = BIOME_ORDER.map((season) => [...plantOf(assets, season, growth).getAttribute('position').array.slice(0, 60)].join());
      expect(new Set(shapes).size).toBe(BIOME_ORDER.length);
    }
  });

  it('stays below the knee where it covers the ground, and below the chest elsewhere', () => {
    for (const season of BIOME_ORDER) {
      expect(box(plantOf(assets, season, 'low')).max.y).toBeLessThan(0.55);
      expect(box(plantOf(assets, season, 'tall')).max.y).toBeLessThan(1.3);
    }
  });

  it('opens its flowers to the light, for whoever looks into them from above', () => {
    for (const [season, kind] of [['spring', 0], ['summer', 0], ['summer', 1]] as const) {
      const normal = lotusOf(assets, season, kind).getAttribute('normal');
      let up = 0;
      for (let i = 0; i < normal.count; i++) up += Number(normal.getY(i) >= 0);
      expect(up).toBe(normal.count);
    }
    // In its file the petals have the normals of their outside, and nearly all of them look down.
    const plain = shapeOf('props', 'lotus_flower').getAttribute('normal');
    expect(Array.from({ length: plain.count }, (_, i) => plain.getY(i)).filter((y) => y < 0).length).toBeGreaterThan(plain.count * 0.8);
  });

  it('has no colour that means something in a fight', () => {
    const colour = new T.Color();
    const look = { h: 0, s: 0, l: 0 };
    /** As bright and as full as these a warning is; anything paler or darker is told from one at a glance. */
    const loud = { value: 0.65, full: 0.6 };
    /** Degrees of hue, and which of them belong to a warning or to the souls. */
    const taken = [
      { name: 'vermilion', hue: 7, near: 13 },
      { name: 'yellow', hue: 52, near: 9 },
      { name: 'soul', hue: 186, near: 22 },
    ];
    const shapes = BIOME_ORDER.flatMap((season) => Object.entries(kindsOf(season)).map(([name, shape]) => ({ season, name, shape })));
    for (const kind of ['a', 'b']) shapes.push({ season: 'autumn', name: 'crown ' + kind, shape: ochre(shapeOf('trees', 'foliage_autumn_' + kind)) });
    shapes.push({ season: 'autumn', name: 'leaf', shape: leafOf({ assets, env: new Environment('autumn', false, true) }, 'leaf_autumn') });
    const mistaken = (shape: T.BufferGeometry, light?: T.Color) => {
      const colours = shape.getAttribute('color');
      const found = new Set<string>();
      for (let i = 0; i < colours.count; i++) {
        colour.fromBufferAttribute(colours, i);
        if (light) colour.multiply(light);
        colour.getHSL(look, T.SRGBColorSpace);
        const value = look.l + look.s * Math.min(look.l, 1 - look.l);
        if (value < loud.value || 2 * (1 - look.l / value) < loud.full) continue;
        for (const { name, hue, near } of taken) if (Math.abs(((look.h * 360 - hue + 540) % 360) - 180) <= near) found.add(name);
      }
      return [...found];
    };
    for (const { season, name, shape } of shapes) {
      expect(mistaken(shape), season + ' ' + name).toEqual([]);
      // The low sun of autumn turns brown into red.
      expect(mistaken(shape, PALETTES[season].key), `${season} ${name} in the sun`).not.toContain('vermilion');
    }
    // The crowns as they come from their file would not pass, which is why they are painted over.
    expect(mistaken(shapeOf('trees', 'foliage_autumn_a'))).toEqual(['vermilion']);
  });
});

describe('the garden of the Tower', () => {
  const drawn = (bed: ReturnType<typeof bedOf>, from: number, to: number) => {
    const root = bed.shape.getAttribute('aRoot'),
      roots = new Set<string>();
    for (let i = from; i < to; i++) {
      const k = bed.shape.index!.getX(i);
      roots.add([root.getX(k), root.getY(k), root.getZ(k), root.getW(k)].join());
    }
    return roots;
  };

  it.each(BIOME_ORDER)('shows in %s the same places at every level, and fewer of them the lower it is', (season) => {
    const bed = bedOf(assets, season);
    const seen = LEVELS.map((level) => {
      thin(bed, level);
      const { stands, covers, lies } = bed.upTo;
      expect(stands).toBeGreaterThan(0);
      expect(covers).toBeGreaterThan(stands);
      expect(lies > covers).toBe(season !== 'winter');
      expect(bed.shape.drawRange).toEqual({ start: 0, count: lies });
      return drawn(bed, stands, covers);
    });
    const [low, medium, high] = seen;
    for (const at of low) expect(medium).toContain(at);
    for (const at of medium) expect(high).toContain(at);
    expect(low.size / high.size).toBeCloseTo(DENSITY.low, 1);
    expect(medium.size / high.size).toBeCloseTo(DENSITY.medium, 1);
    // Back again, nothing has been lost.
    thin(bed, 'low');
    expect(drawn(bed, bed.upTo.stands, bed.upTo.covers)).toEqual(low);
  });

  it.each(BIOME_ORDER.filter((season) => season !== 'winter'))('never shows in %s a lotus without its leaves, or the leaves without it', (season) => {
    const bed = bedOf(assets, season);
    const counts = LEVELS.map((level) => {
      thin(bed, level);
      const { stands, covers, lies } = bed.upTo;
      // What floats has a number of its own, see `aRoot`.
      const heads = [...drawn(bed, 0, stands)].filter((root) => !root.endsWith(',0'));
      expect(new Set(heads)).toEqual(drawn(bed, covers, lies));
      return heads.length;
    });
    expect(counts[0]).toBeGreaterThan(10);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('puts nothing tall between the ronin and the eye', () => {
    for (const season of BIOME_ORDER) {
      const { shape, plants, whole } = bedOf(assets, season);
      const [at, root] = [shape.getAttribute('position'), shape.getAttribute('aRoot')];
      for (const { first, count } of plants)
        for (let i = first; i < first + count; i++) {
          const k = whole[i];
          if (root.getZ(k) > 6) expect(at.getY(k) - root.getY(k)).toBeLessThan(0.75);
        }
    }
  });
});

describe('the cells of the stage', () => {
  /** A floor of small tiles, each its own number, in the order in which they are painted over each other. */
  const floor = () => {
    const shape = new T.PlaneGeometry(48, 48, 48, 48).rotateX(-Math.PI / 2);
    return { shape, all: Array.from(shape.index!.array) };
  };
  const eyeAt = (x: number, z: number) => {
    const camera = new T.PerspectiveCamera(30, 16 / 9, 0.1, 100);
    camera.position.set(x, 13.5, z + 12.6);
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
    return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  };
  const triangles = (index: readonly number[]) => Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3).join());

  it('draws all that the camera sees, in the old order, and leaves out a good part of the rest', () => {
    const { shape, all } = floor(),
      cells = shadowCells(shape, true),
      at = shape.getAttribute('position'),
      order = triangles(all);
    for (const [x, z] of [[0, 0], [1, 0], [7, 3], [-9, 6], [0, 0]]) {
      const view = eyeAt(x, z);
      cells.look(view);
      const { start, count } = shape.drawRange;
      const drawn = triangles(Array.from(shape.index!.array.slice(start, start + count)));
      const kept = new Set(drawn);
      expect(drawn).toEqual(order.filter((t) => kept.has(t)));
      expect(drawn.length).toBeLessThan(order.length * 0.7);
      for (const t of order) if (t.split(',').some((v) => view.containsPoint(new T.Vector3().fromBufferAttribute(at, +v)))) expect(kept.has(t)).toBe(true);
    }
  });

  it('writes nothing for a small step, and gives the light and the mirror their own', () => {
    const { shape, all } = floor(),
      cells = shadowCells(shape, true);
    cells.look(eyeAt(0, 0));
    const { version } = shape.index!,
      { start, count } = shape.drawRange;
    for (const x of [0.2, 0.5, 0.9, 0.3]) cells.look(eyeAt(x, 0));
    expect(shape.index!.version).toBe(version);
    cells.whole();
    expect(shape.drawRange).toEqual({ start: 0, count: all.length });
    cells.colour();
    expect(shape.drawRange).toEqual({ start, count });
    cells.mirror(eyeAt(9, 9));
    expect(shape.drawRange.start).toBe(all.length * 2);
    cells.mirror(null);
    expect(shape.drawRange).toEqual({ start, count });
  });

  it('keeps to the whole stage without the scenery', () => {
    const { shape, all } = floor();
    shadowCells(shape).colour();
    expect(shape.drawRange).toEqual({ start: 0, count: all.length });
    expect(shape.index!.count).toBe(all.length * 3);
  });
});
