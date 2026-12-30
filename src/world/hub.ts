import type { Area, Hero } from './build';
import { enabled } from './journey';
import type { Frame, Member, Pose } from './protocol';
import { distance, marks, origin, type Point } from './shore';
import { joined, say, thing, type Said, type Saying } from './say';

/** Whether somebody of the group is on this side of the water. Whoever is in the arena stands in no region. */
export const within = (m: Member, area?: Area) => m.area === area && !m.arena;

/** A companion as they are here. The party only tells of the body, which waits at the dock while its owner is in a room, so
 * in there nothing counts but who is seen. */
export function present(m: Member, f: Pick<Frame, 'area' | 'run'>, seen?: Pose): Member & { here: boolean } {
  if (!f.run) return { ...m, here: within(m, f.area) };
  if (!seen) return { ...m, here: false };
  const { x, z, hp, max } = seen;
  return { ...m, x, z, hp, max, area: f.area, here: true };
}
/** `area` is where the player stands, or nothing if the companion cannot be reached from there. */
export function memberState(m: Member, area: Area | undefined, self: Point): { sign: string; detail: Said; danger: boolean; ratio: number } {
  if (m.online === false) return { sign: '…', detail: say('field.offline'), danger: false, ratio: 0 };
  // Their health in there is the business of the match.
  if (m.arena) return { sign: '', detail: thing('arena'), danger: false, ratio: 0 };
  if (m.hp <= 0) return { sign: '×', detail: say('field.fallen'), danger: true, ratio: 0 };
  const ratio = Math.min(1, m.hp / Math.max(1, m.max));
  const danger = ratio < 0.3;
  const place = m.area !== area ? (m.area === 'lake' ? say('field.atLake') : say('field.atDock')) : distance(m, self) > 23 && say('field.far');
  return {
    sign: danger ? '!' : '', danger, ratio,
    detail: joined(place, say('field.percent', { share: Math.ceil(100 * ratio) })),
  };
}

/** The dock offers the current errand. A pin, a journey or a local interaction elsewhere keeps priority. */
export function nextAtDock(hero: Hero, f: Frame, self: Point, id: string, pinned: boolean) {
  if (!f.areaPreview || f.area !== 'shore' || pinned || distance(self, origin) > 4 || f.combat || f.dead ||
      f.run || f.duel || f.lobby || f.trip || f.practice || f.walking) return;
  const dest = marks(f.area)[id];
  if (!dest || distance(self, dest) <= 12) return;
  return enabled(hero,'routes') ? 'walk:' + id : 'map';
}

const compass = [
  say('field.right'),
  say('field.downRight'),
  say('field.down'),
  say('field.downLeft'),
  say('field.left'),
  say('field.upLeft'),
  say('field.up'),
  say('field.upRight'),
];

/** Screen coordinates, in clockwise eighths from the right. Null means no direction. */
export function aimedFrom(dx: number, dy: number): { name: Saying; turn: number | null } {
  if (!dx && !dy) return { name: say('field.here'), turn: null };
  const turn = (8 + Math.round(Math.atan2(dy, dx) * 4 / Math.PI)) % 8;
  return { name: compass[turn], turn };
}

export type Threat = { direction: ReturnType<typeof aimedFrom>; said: Said };
