import type { Area, Hero } from './build';
import { enabled } from './journey';
import type { Frame, Member, Pose } from './protocol';
import { distance, marks, origin, type Point } from './shore';

/** Whether somebody of the group is on this side of the water. Whoever is in the arena stands in no region. */
export const within = (m: Member, area?: Area) => m.area === area && !m.arena;

/** A companion as they are here. The party only tells of the body, which waits at the dock while its owner is in a room, so
 * in there nothing counts but who is seen. */
export function present(m: Member, f: Pick<Frame, 'area' | 'run'>, seen?: Pose): Member & { here: boolean } {
  if (!f.run) return { ...m, here: within(m, f.area) };
  if (!seen || m.online === false) return { ...m, here: false };
  const { x, z, hp, max } = seen;
  return { ...m, x, z, hp, max, area: f.area, here: true };
}
/** `area` is where the player stands, or nothing if the companion cannot be reached from there. */
export function memberState(m: Member, area: Area | undefined, self: Point) {
  if (m.online === false) return { sign: '…', detail: 'Mất mạng', danger: false, ratio: 0 };
  // Their health in there is the business of the match.
  if (m.arena) return { sign: '', detail: 'Võ Đài', danger: false, ratio: 0 };
  if (m.hp <= 0) return { sign: '×', detail: 'Gục', danger: true, ratio: 0 };
  const ratio = Math.min(1, m.hp / Math.max(1, m.max));
  const danger = ratio < 0.3;
  const place = m.area !== area ? (m.area === 'lake' ? 'Hồ' : 'Bến') : distance(m, self) > 23 ? 'Xa' : '';
  return {
    sign: danger ? '!' : '', danger, ratio,
    detail: (place ? place + ' · ' : '') + Math.ceil(100 * ratio) + '%',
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

const compass = ['Phải', 'Dưới phải', 'Dưới', 'Dưới trái', 'Trái', 'Trên trái', 'Trên', 'Trên phải'];

/** Screen coordinates, in clockwise eighths from the right. Null means no direction. */
export function aimedFrom(dx: number, dy: number) {
  if (!dx && !dy) return { name: 'Tại chỗ', turn: null };
  const turn = (8 + Math.round(Math.atan2(dy, dx) * 4 / Math.PI)) % 8;
  return { name: compass[turn], turn };
}

export type Threat = { direction: ReturnType<typeof aimedFrom>; text: string };
