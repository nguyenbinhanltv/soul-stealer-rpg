import type { Area } from './build';
import { marks } from './shore';

export const lengths = ['10', '20', '40', '60'];
/** What a swordsman takes along to another device: the pin of each side of the water, the length of a sitting and the
 * step of the plan in hand. Nothing in the world depends on it, so it is saved without a receipt. */
export type Road = { at: number; shore?: string; lake?: string; length?: string; task?: string };

/** Sent as a hint of the map, `goal:road:…`. A server from before it takes no notice of a landmark it does not know. */
export const roadLine = (r: Road) =>
  ['goal:road', r.at, r.length ?? 0, r.shore ?? 0, r.lake ?? 0, r.task ?? 0].join(':');

export function parseRoad(line: string, now: number): Road | undefined {
  const [, at, length, shore, lake, task] =
    /^goal:road:(\d{1,14}):(0|10|20|40|60):([a-z]{1,8}\d?|0):([a-z]{1,8}|0):([a-z]{1,10}|0)$/.exec(line) ?? [];
  if (!at) return;
  // A clock that runs far ahead would otherwise win over every later change.
  const road: Road = { at: Math.min(+at, now + 5000) };
  const known = (area: Area, id: string) => id === '0' || Object.hasOwn(marks(area), id);
  if (!known('shore', shore) || !known('lake', lake)) return;
  if (length !== '0') road.length = length;
  if (shore !== '0') road.shore = shore;
  if (lake !== '0') road.lake = lake;
  if (task !== '0') road.task = task;
  return road;
}
export const later = (a?: Road, b?: Road) => (a?.at ?? 0) > (b?.at ?? 0);
