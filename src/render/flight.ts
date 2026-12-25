/** Where a bolt is seen. The rules have all of them fly low over the ground, whatever they came out of. */
import { MathUtils, type Vector3 } from 'three';
import { GIANT } from '../game/config';
import type { ProjectileState } from '../game/types';
import type { GiantAnchors } from './contracts';

/** Seconds in which a skull comes down from between his teeth to the height at which it strikes. */
const COMES_DOWN = 0.42;

/** `returned`: a cut has sent it back, and it is where it is. */
export function seenAt({ age, kind, px, py, pz, x, y, z }: Readonly<ProjectileState>, alpha: number, returned: boolean, { mouth, present }: Readonly<GiantAnchors>, out: Vector3): Vector3 {
  out.set(MathUtils.lerp(px, x, alpha), MathUtils.lerp(py, y, alpha), MathUtils.lerp(pz, z, alpha));
  if (kind !== 'skull' || returned || !present) return out;
  const above = 1 - MathUtils.smoothstep(age, 0, COMES_DOWN);
  out.x += (mouth.x - GIANT.home.x) * above;
  out.y += (mouth.y - y) * above;
  out.z += (mouth.z - GIANT.spit.z) * above;
  return out;
}
