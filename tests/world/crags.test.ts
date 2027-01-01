import { expect, it } from 'vitest';
import { crag, CRAGS, ROOM } from '../../src/render/shore/crags';
import { rng } from '../../src/render/shore/ground';

it('fills the room of the old rock, and costs less', () => {
  for (let k = 0; k < CRAGS; k++) {
    const rock = crag(rng(11 + k * 17)),
      at = rock.getAttribute('position');
    rock.computeBoundingBox();
    const { max, min } = rock.boundingBox!;
    expect([min.x, min.y, min.z, max.x, max.y, max.z].map((v) => +v.toFixed(3))).toEqual([-ROOM.wide, ROOM.low, -ROOM.deep, ROOM.wide, ROOM.high, ROOM.deep]);
    expect(at.count / 3).toBeLessThan(400);
    expect([...at.array, ...rock.getAttribute('color').array].every(Number.isFinite)).toBe(true);
    rock.dispose();
  }
});

it('is darker at its foot than at its top, and the same for everybody', () => {
  const rock = crag(rng(11)),
    at = rock.getAttribute('position'),
    tone = rock.getAttribute('color'),
    mean = (from: number, to: number) => {
      const some = Array.from({ length: at.count }, (_, i) => i).filter((i) => at.getY(i) >= from && at.getY(i) < to);
      return some.reduce((sum, i) => sum + tone.getX(i), 0) / some.length;
    };
  expect(mean(-0.2, 0.1)).toBeLessThan(mean(0.6, 1.1) * 0.8);
  expect([...crag(rng(11)).getAttribute('position').array]).toEqual([...at.array]);
});
