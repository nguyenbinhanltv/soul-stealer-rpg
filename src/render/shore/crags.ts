/**
 * Rocks as the ink painters stack them: split blocks that lean on each other, each with a few large faces and a slanting top. They take
 * the place of the old rock in the same room, so that what stands behind one is hidden as before.
 */
import * as T from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade } from './shade';

/** The room of a rock of size 1, as `Land.rock` counts on it: a sixth of its height stands in the ground. */
export const ROOM = { wide: 0.58, deep: 0.46, low: -0.16, high: 1 };
/** How many of them there are. */
export const CRAGS = 2;

/** One block: a pillar of few sides that narrows upwards and is split off at a slant, with one corner broken away. Its edges are cut,
 * so that each of them is a narrow face of its own. */
function block(rand: () => number, x: number, z: number, wide: number, high: number, lean: number) {
  const sides = 4 + Math.floor(rand() * 2),
    turn = rand() * Math.PI * 2,
    slant = rand() * Math.PI * 2,
    fall = 0.5 + 0.5 * rand(),
    broken = Math.floor(rand() * sides),
    points: T.Vector3[] = [];
  for (let i = 0; i < sides; i++) {
    const middle = turn + ((i + (rand() - 0.5) * 0.7) / sides) * Math.PI * 2,
      r = wide * (0.8 + 0.4 * rand());
    for (const side of [-1, 1]) {
      const a = middle + (side * CUT) / r,
        put = (share: number, y: number) =>
          points.push(new T.Vector3(x + Math.cos(a) * r * share + lean * y * Math.cos(slant), y, z + Math.sin(a) * r * 0.85 * share + lean * y * Math.sin(slant))),
        // The cut runs through the whole block, so its top is one plane on which snow and light can lie.
        top = (share: number) => high - fall * (wide * 0.6 + Math.cos(a - slant) * r * share);
      put(1.1, ROOM.low);
      if (i === broken) {
        put(0.86, top(0.6) * 0.55);
        put(0.34, top(0.34));
      } else {
        put(0.63, top(0.6) - CUT);
        put(0.57, top(0.57));
      }
    }
  }
  return new ConvexGeometry(points);
}
/** Half the width of the cut along an edge, and up to what width a face counts as one, on a rock of size 1. */
const CUT = 0.022,
  NARROW = 0.06;

/** What each face has of its own: the cut edges are pale, as if a dry brush had gone over them, and no two sides are quite alike. */
function faces(body: T.BufferGeometry): number[] {
  const at = body.getAttribute('position'),
    [a, b, c, normal] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()],
    tones: number[] = [];
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i);
    b.fromBufferAttribute(at, i + 1);
    c.fromBufferAttribute(at, i + 2);
    const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)),
      twice = normal.copy(b).sub(a).cross(c.clone().sub(a)).length();
    normal.normalize();
    const edge = twice / Math.max(longest, 1e-6) < NARROW;
    const tone = edge ? 1.42 : 0.9 + 0.1 * Math.sin(normal.x * 9 + normal.z * 7) + 0.16 * Math.max(0, normal.y);
    tones.push(tone, tone, tone);
  }
  return tones;
}

/** A rock of its own for each seed. Its corners say how much light and weather reaches them. */
export function crag(rand: () => number): T.BufferGeometry {
  const main = rand() * Math.PI * 2,
    // Like a family: the tallest in the middle, and around it others that reach two thirds, a half and a third as high.
    blocks = [block(rand, 0, 0, 0.3, 1, 0.08)];
  [0.68, 0.46, 0.52, 0.26].forEach((high, i) => {
    const a = main + i * 2.3 + (rand() - 0.5) * 0.5,
      far = 0.24 + 0.04 * i + 0.05 * rand();
    blocks.push(block(rand, Math.cos(a) * far, Math.sin(a) * far * 0.8, 0.23 - 0.02 * i, high, -0.06));
  });
  const body = mergeGeometries(blocks);
  for (const one of blocks) one.dispose();
  // Into the room of the old one.
  body.computeBoundingBox();
  const { max, min } = body.boundingBox!,
    at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++)
    at.setXYZ(
      i,
      (((at.getX(i) - min.x) / (max.x - min.x)) * 2 - 1) * ROOM.wide,
      ROOM.low + ((at.getY(i) - min.y) / (max.y - min.y)) * (ROOM.high - ROOM.low),
      (((at.getZ(i) - min.z) / (max.z - min.z)) * 2 - 1) * ROOM.deep,
    );
  body.computeVertexNormals();
  const tones = faces(body);
  return shade(body, 0, (i) => tones[i] * (0.6 + 0.55 * Math.max(0, at.getY(i))));
}
