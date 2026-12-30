import { front, touches as onPlate, type Plate, type Stroke } from '../world/lords';
import { HZ } from '../world/protocol';
import { distance, toward, type Point } from '../world/shore';
import type { Sign } from './vfx/telegraphs';

/** Above the numbers of the foes and of the blows of the bell, see worldGround.ts. */
const numbered = 2e5;
/** The number of the plate of a stroke. The front that runs over it has the next one. */
export const numberOf = ({ id }: Pick<Stroke, 'id'>) => numbered + 2 * id;
/** Both stay as they are for as long as they are shown, and fade when they are over instead of flashing as a blow that lands:
 * the plate, empty again, and the front, full and about to strike. */
const calm = { time: 1, duration: 1e4 },
  hot = { time: 1e4, duration: 1e4 + 0.2 };

const placed = (id: number, { shape, x, z, face, reach, half = Math.PI, width = 0 }: Plate): Omit<Sign, 'time' | 'duration'> => ({
  ...{ id, ownerId: id, x, z, facing: face, radius: reach, halfAngle: half, width },
  shape: shape === 'fan' ? (half < Math.PI ? 'sector' : 'circle') : shape === 'lane' ? 'line' : 'band',
});
/** What the floor shows of a stroke on this tick: its plate, which fills until it strikes, and then the front that runs
 * over it. */
export function signs(s: Stroke, tick: number): Sign[] {
  const id = numberOf(s);
  if (tick < s.lands) return [{ ...placed(id, s), time: Math.max(0, tick - s.from) / HZ, duration: (s.lands - s.from) / HZ }];
  const at = s.run && front(s, tick);
  return at ? [{ ...placed(id, s), ...calm }, { ...placed(id + 1, at), ...hot }] : [];
}

/** Whether a warning comes within `reach` of this point. */
export function touches(t: Sign, p: Point, reach: number) {
  const d = distance(t, p),
    turn = toward(t, p) - t.facing;
  if (t.shape === 'line') {
    const along = d * Math.cos(turn);
    return along > -reach && along < t.radius + reach && Math.abs(d * Math.sin(turn)) < t.width / 2 + reach;
  }
  if (t.shape === 'band') {
    const { x, z, facing: face, radius, halfAngle: half, width } = t;
    return onPlate({ shape: 'band', x, z, face, reach: radius, half, width: width + 2 * reach }, p);
  }
  if (d > t.radius + reach) return false;
  if (t.shape === 'circle' || d <= reach) return true;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < t.halfAngle + Math.asin(reach / d);
}
