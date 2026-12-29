/** A careful player in the room of a lord: leaves whatever no guard turns, guards the rest in time, and strikes while the
 * lord lies open. The tests and the scripts of the balance play with these hands. */
import type { Fighter } from '../../src/world/hits';
import { arrives, nextBlow, touches, type LordView, type Stroke } from '../../src/world/lords';
import { key, type Input } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import { distance, offset, type Point } from '../../src/world/shore';
import type { LordRoom } from '../../server/world/lordRoom';

const wider = (s: Stroke, by: number): Stroke => ({
  ...s,
  reach: s.shape === 'band' ? s.reach : s.reach + by,
  width: s.width && s.width + 2 * by,
  half: s.half && Math.min(Math.PI, s.half + by / 4),
});
/** The nearest place in the court that none of these will reach any more. Of two that leave no place together, the one
 * that comes first counts. */
export function refuge(strokes: readonly Stroke[], p: Point, t: number): Point | undefined {
  // A front is a metre thick and takes a moment to go by.
  const hot = (s: Stroke, q: Point) => touches(s, q) && (arrives(s, q) ?? s.ends) >= t - 12;
  for (const wide = strokes.map((s) => wider(s, 0.35)).sort((a, b) => a.lands - b.lands); wide.length; wide.pop()) {
    const risky = (q: Point) => wide.some((s) => hot(s, q));
    if (!risky(p)) return;
    for (let r = 0.4; r < 20; r += 0.4)
      for (let k = 0; k < 20; k++) {
        const q = offset(p, (k * Math.PI) / 10, r);
        if (distance(q, court) < 11.7 && !risky(q)) return q;
      }
  }
}
/** What he presses on this tick, from nothing but what every player is shown. */
export function hands({ strokes, away }: LordView, lord: Point, p: Point, t: number, ready = true, near = 1.7): Input {
  const live = strokes.filter((s) => s.ends >= t),
    flee = refuge(
      live.filter((s) => s.firm),
      p,
      t,
    ),
    to = flee ?? (away ? undefined : lord),
    d = to ? distance(p, to) : 0,
    runs = !!to && d > (flee ? 0.1 : near);
  const blow = nextBlow(live, p, t),
    guards = blow && blow.warn - t <= 6;
  return {
    x: runs ? (to.x - p.x) / d : 0,
    z: runs ? (to.z - p.z) / d : 0,
    keys: guards ? key.slash : !flee && !away && ready ? key.cast : 0,
  };
}
export const careful = (room: LordRoom, p: Fighter, near?: number) =>
  hands(room.view().lord!, room.enemies.find((m) => m.hp > 0) ?? room.enemies[0], p, room.zone.t, room.zone.t >= p.cast, near);
