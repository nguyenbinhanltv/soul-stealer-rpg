/** Where the trails run and where it grows, in one small picture that the ground is drawn from, see terrain.ts. */
import * as T from 'three';
import type { Point } from '../../world/shore';
import { PLAN } from '../terrain';
import { EXTENT } from './ground';
import { thick } from './wilds';

/** Steps along the side: four thirds of a metre each. Distances run evenly from one to the next, so the card draws a sharp edge from few. */
const SIDE = 256;
/** Metres around the middle of a fight in which nothing grows, and by which it grows as anywhere. */
const BARE = { from: 5.5, to: 8.5 };

const ease = (from: number, to: number, v: number) => T.MathUtils.smoothstep(v, from, to);
/** Metres from a line, squared. */
function offLine(x: number, z: number, a: Point, b: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = T.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
}

/** `clear`: places that stay bare, so that a warning lies on plain ground. */
export function survey(ways: readonly (readonly Point[])[], clear: readonly Point[]): T.DataTexture {
  const data = new Uint8Array(SIDE * SIDE * 4),
    step = EXTENT / SIDE;
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const x = (i + 0.5) * step - EXTENT / 2,
        z = (j + 0.5) * step - EXTENT / 2;
      let trail = PLAN.reach ** 2;
      for (const way of ways) for (let k = 1; k < way.length; k++) trail = Math.min(trail, offLine(x, z, way[k - 1], way[k]));
      let open = 1;
      for (const c of clear) open = Math.min(open, ease(BARE.from, BARE.to, Math.hypot(x - c.x, z - c.z)));
      const at = (j * SIDE + i) * 4;
      data[at] = (255 * Math.sqrt(trail)) / PLAN.reach;
      data[at + 1] = 255 * thick({ x, z }) * open;
      data[at + 3] = 255;
    }
  const plan = new T.DataTexture(data, SIDE, SIDE);
  plan.name = 'survey';
  plan.magFilter = plan.minFilter = T.LinearFilter;
  plan.needsUpdate = true;
  return plan;
}
