/** Where something is put by somebody who stays where he is, the same for the region and for his page. */
import { distance, offset, toward, type Point } from '../shore';

/** Half of what he sees ahead of him counts as the way he steers. */
const cone = 0.7;
/** On the nearest enemy within `far` metres, but not on one that he steers away from, and with nobody there `ahead` metres before him. */
export function spot<T extends Point>(from: Point, face: number, steers: boolean, foes: Iterable<T>, { far, ahead }: { far: number; ahead: number }) {
  let foe: T | undefined,
    least = far;
  for (const f of foes) {
    const d = distance(from, f);
    if (d > least || (steers && d > 0.3 && Math.cos(toward(from, f) - face) < Math.cos(cone))) continue;
    foe = f;
    least = d;
  }
  if (!foe) return { at: offset(from, face, ahead), face, foe };
  return { at: { x: foe.x, z: foe.z }, face: least > 0.05 ? toward(from, foe) : face, foe };
}
