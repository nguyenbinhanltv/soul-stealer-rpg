import type { Area, Hero } from './build';
import { enabled } from './journey';
import type { Frame, Member } from './protocol';
import { distance, marks, origin, type Point } from './shore';

/** Whether somebody of the group is on this side of the water. Whoever is in the arena stands in no region. */
export const within = (m: Member, area?: Area) => m.area === area && !m.arena;

export function memberState(m: Member, area: Area, self: Point) {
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
