import { Vector3, type BufferGeometry } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { plinth } from '../src/render/plinth';
import { assetsOf } from './figures';

let plain: BufferGeometry, laid: BufferGeometry;
beforeAll(async () => {
  const rack = (await assetsOf('bell')).parts('bell', 'bell_rack').find((part) => (part.material as { name: string }).name === 'M_Stone')!;
  plain = rack.geometry;
  laid = plinth(plain);
});
const box = (shape: BufferGeometry) => (shape.computeBoundingBox(), shape.boundingBox!);

it('takes no more room than the plain round', () => {
  const [was, is] = [box(plain), box(laid)];
  for (const end of ['min', 'max'] as const) for (const k of ['x', 'y', 'z'] as const) expect(Math.abs(is[end][k] - was[end][k])).toBeLessThan(0.05);
});

it('leaves the feet of the posts as they are', () => {
  const feet = (shape: BufferGeometry) => {
    const at = shape.getAttribute('position'),
      found = new Set<string>();
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 0.2) found.add([at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join());
    return [...found].sort();
  };
  expect(feet(laid)).toEqual(feet(plain));
  expect(feet(laid).length).toBeGreaterThan(8);
});

it('can be drawn along with the others of its kind', () => {
  expect(Object.keys(laid.attributes).sort()).toEqual(Object.keys(plain.attributes).sort());
  for (const [name, { array, itemSize, normalized }] of Object.entries(plain.attributes)) {
    const own = laid.getAttribute(name);
    expect([own.array.constructor, own.itemSize, own.normalized], name).toEqual([array.constructor, itemSize, normalized]);
  }
});

/** How many triangles look up at the eye and how many down, with what is near the ground left out. */
function looks(shape: BufferGeometry) {
  const at = shape.getAttribute('position'),
    normal = shape.getAttribute('normal'),
    index = shape.index!,
    [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let [tops, downs] = [0, 0];
  for (let i = 0; i < index.count; i += 3) {
    const [i0, i1, i2] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    a.fromBufferAttribute(at, i0);
    b.fromBufferAttribute(at, i1).sub(a);
    c.fromBufferAttribute(at, i2).sub(a);
    const face = b.cross(c);
    if (face.length() < 1e-7) continue;
    face.normalize();
    // The winding of each triangle agrees with the way it is lit.
    expect(face.dot(c.fromBufferAttribute(normal, i0))).toBeGreaterThan(0);
    if (face.y > 0.5 && a.y > 0.06) tops++;
    if (face.y < -0.1 && a.y > -0.25) downs++;
  }
  return { tops, downs };
}
it('shows its faces to whoever stands above it', () => {
  const { tops, downs } = looks(laid);
  expect(tops).toBeGreaterThan(150);
  // Only the feet of the posts have an underside, as they always had.
  expect(downs).toBe(looks(plain).downs);
  expect(laid.index!.count / 3).toBeLessThan(900);
});
