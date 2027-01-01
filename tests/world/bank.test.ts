import { expect, it } from 'vitest';
import { PlaneGeometry, RingGeometry } from 'three';
import { even, outline, strip } from '../../src/render/shore/bank';
import { winding } from '../../src/render/shore/waters';

const here = { x: 0, z: 0 };

it('walks once around a sheet of water, and around nothing that is cut out of it', () => {
  const square = outline(new PlaneGeometry(40, 20, 8, 4).rotateX(-Math.PI / 2));
  expect(square).toHaveLength(24);
  const ring = outline(new RingGeometry(5, 20, 48, 3).rotateX(-Math.PI / 2));
  expect(ring).toHaveLength(48);
  for (const [x, z] of ring) expect(Math.hypot(x, z)).toBeCloseTo(20);
});

it('goes around in even steps', () => {
  const ring = even(outline(new RingGeometry(5, 20, 48, 3).rotateX(-Math.PI / 2)), 0.75),
    steps = ring.map(([x, z], i) => Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - z));
  expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.1);
});

it('lies over the edge with its wet side on the water, and faces up', () => {
  for (const turned of [false, true]) {
    const sheet = new RingGeometry(5, 20, 48, 3).rotateX(-Math.PI / 2);
    if (turned) sheet.setIndex([...sheet.index!.array].reverse());
    const body = strip(outline(sheet), -0.07, here),
      at = body.getAttribute('position'),
      across = body.getAttribute('uv'),
      index = body.index!;
    for (let i = 0; i < at.count; i++) expect(Math.hypot(at.getX(i), at.getZ(i)) - 20).toBeCloseTo(across.getY(i), 0);
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)),
        up = (at.getZ(b) - at.getZ(a)) * (at.getX(c) - at.getX(a)) - (at.getX(b) - at.getX(a)) * (at.getZ(c) - at.getZ(a));
      expect(up).toBeGreaterThan(0);
    }
  }
});

it('follows the whole river without a jump', () => {
  const body = strip(outline(winding(324, 12)), -0.07, here),
    at = body.getAttribute('position');
  let widest = 0;
  for (let i = 4; i < at.count; i++) widest = Math.max(widest, Math.hypot(at.getX(i) - at.getX(i - 4), at.getZ(i) - at.getZ(i - 4)));
  expect(widest).toBeLessThan(4);
  expect(body.index!.count / 3).toBeLessThan(6000);
});
