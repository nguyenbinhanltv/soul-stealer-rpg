import { expect, it } from 'vitest';
import { ICE_TONES, plates, raised, shards } from '../../src/render/shore/floes';
import { rng } from '../../src/render/shore/ground';
import { constrain, lakePlaces } from '../../src/world/shore';

const laid = () => plates(5.1, -20.5, -9.5, rng(77));
type Flat = readonly [number, number];
/** How far a place is from the nearest plate, 0 on one of them. */
const gap = ([x, z]: Flat, shapes: readonly (readonly Flat[])[]) =>
  Math.min(
    ...shapes.map((shape) =>
      Math.max(
        0,
        ...shape.map(([ax, az], i) => {
          const [bx, bz] = shape[(i + 1) % shape.length],
            length = Math.hypot(bx - ax, bz - az);
          return length < 1e-6 ? 0 : ((x - ax) * (bz - az) - (z - az) * (bx - ax)) / length;
        }),
      ),
    ),
  );

it('lies under every step that one can take on the way over the ice', () => {
  const shapes = laid();
  for (let x = -5; x <= 5; x += 0.5)
    for (let z = -20.9; z <= -9.1; z += 0.5) {
      const p = { x: lakePlaces.ice.x + x, z };
      constrain(p, 'lake', true, true);
      expect(p, 'it is a place to walk on').toEqual({ x: lakePlaces.ice.x + x, z });
      expect(gap([x, z], shapes), x + ', ' + z).toBeLessThan(0.02);
    }
});

it('is flat enough to stand on, looks up, and costs little', () => {
  const body = raised(laid(), ICE_TONES, rng(3)),
    at = body.getAttribute('position'),
    up = body.getAttribute('normal');
  body.computeBoundingBox();
  expect(body.boundingBox!.max.y).toBeLessThan(0.25);
  expect(at.count / 3).toBeLessThan(3000);
  let tops = 0;
  for (let i = 0; i < at.count; i++) {
    expect(Number.isFinite(at.getX(i) + at.getY(i) + at.getZ(i) + up.getY(i))).toBe(true);
    // Nothing of it shows its back to whoever looks from above.
    expect(up.getY(i)).toBeGreaterThan(-0.01);
    if (up.getY(i) > 0.95) tops++;
  }
  // One triangle in five is a piece of a top, and hardly one of them lies too much askew.
  expect(tops).toBeGreaterThan((at.count / 5) * 0.95);
  body.dispose();
});

it('is the same for everybody, and so are the pieces along the banks', () => {
  expect(laid()).toEqual(laid());
  const [a, b] = [shards(4, ICE_TONES, rng(5)), shards(4, ICE_TONES, rng(5))];
  a.forEach((shape, i) => expect([...shape.getAttribute('position').array]).toEqual([...b[i].getAttribute('position').array]));
});
