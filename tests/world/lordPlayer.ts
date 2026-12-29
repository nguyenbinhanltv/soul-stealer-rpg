/** A careful player in the room of a lord: leaves whatever no guard turns, guards the rest in time, and strikes while the
 * lord lies open. The tests and the scripts of the balance play with these hands. */
import type { Fighter } from '../../src/world/hits';
import { arrives, nextBlow, touches, type LordView, type Stroke } from '../../src/world/lords';
import { HZ, key, type Input } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import type { Mob } from '../../src/world/zone';
import { distance, offset, type Point } from '../../src/world/shore';
import type { LordRoom } from '../../server/world/lordRoom';

const wider = (s: Stroke, by: number): Stroke => ({
  ...s,
  reach: s.shape === 'band' ? s.reach : s.reach + by,
  width: s.width && s.width + 2 * by,
  half: s.half && Math.min(Math.PI, s.half + by / 4),
});
/** Metres a second of somebody who strikes on his way. */
const pace = 5;
/** The nearest place in the court that none of these will reach any more, and to which none of them bars the way just as
 * he comes by. Of two that leave no place together, the one that comes first counts. */
export function refuge(strokes: readonly Stroke[], p: Point, t: number): Point | undefined {
  // A front is a metre thick and takes a moment to go by.
  const hot = (s: Stroke, q: Point) => touches(s, q) && (arrives(s, q) ?? s.ends) >= t - 12;
  for (const wide = strokes.map((s) => wider(s, 0.35)).sort((a, b) => a.lands - b.lands); wide.length; wide.pop()) {
    const risky = (q: Point) => wide.some((s) => hot(s, q));
    if (!risky(p)) return;
    const barred = new Set<number>();
    for (let r = 0.4; r < 20; r += 0.4)
      for (let k = 0; k < 20; k++) {
        const q = offset(p, (k * Math.PI) / 10, r),
          there = t + (r / pace) * HZ;
        if (barred.has(k)) continue;
        if (wide.some((s) => touches(s, q) && Math.abs((arrives(s, q) ?? -Infinity) - there) < 6)) barred.add(k);
        else if (distance(q, court) < 11.7 && !risky(q)) return q;
      }
  }
}
/** Whether the fox is one of several now. Then nothing strikes for him, and a skill may meet a shadow. */
export const searching = ({ act, motion }: LordView) => act === 'maze' && (motion === 'move' || motion === 'attack');
/** What he presses on this tick, from nothing but what every player is shown. In the maze of the fox nothing strikes for him,
 * and `lord` is the one he goes for. */
export function hands(view: LordView, lord: Point, p: Point, t: number, ready = true, near = 1.7): Input {
  const { strokes, away } = view,
    live = strokes.filter((s) => s.ends >= t),
    flee = refuge(
      live.filter((s) => s.firm),
      p,
      t,
    ),
    to = flee ?? (away ? undefined : lord),
    d = to ? distance(p, to) : 0,
    runs = !!to && d > (flee ? 0.1 : near);
  const blow = nextBlow(live, p, t),
    guards = blow && blow.warn - t <= 6,
    searches = searching(view),
    strikes = !flee && !away && (!searches || (!blow && distance(p, lord) <= near + 0.3));
  return {
    x: runs ? (to.x - p.x) / d : 0,
    z: runs ? (to.z - p.z) / d : 0,
    keys: guards ? key.slash : !strikes ? 0 : ready ? key.cast : searches ? key.slash : 0,
  };
}
/** A number from 0 up to 1 that is always the same for the same words. */
function luck(...words: unknown[]) {
  let n = 7;
  for (const c of words.join('/')) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
  return (Math.imul(n ^ (n >>> 15), 2654435761) >>> 0) / 2 ** 32;
}
/** `blind`: he does not look at the water, and goes for any one of the foxes in the maze. Without it he knows her at once, by
 * the number that the page mirrors her by. */
export function careful(room: LordRoom, p: Fighter, { near, blind = false }: { near?: number; blind?: boolean } = {}) {
  const view = room.view().lord!,
    { t, mobs } = room.zone,
    of = (m: Mob) => luck(room.ticket.seed, p.id, view.since, m.id),
    guess = blind && view.act === 'maze' ? [...mobs.values()].sort((a, b) => of(a) - of(b))[0] : undefined;
  return hands(view, guess ?? room.enemies.find((m) => m.hp > 0) ?? room.enemies[0], p, t, t >= p.cast, near);
}
