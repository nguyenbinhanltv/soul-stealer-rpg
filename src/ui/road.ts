import type { Area, Hero } from '../world/build';
import { later, lengths, roadLine, type Road } from '../world/road';
import { marks } from '../world/shore';
import { serverNow } from '../net/world';
import { recall, remember } from './remember';

/** What this browser wrote down for one swordsman. Somebody else may have played here since. */
const own = (name: string, owner: string) => {
  const [whose, value] = recall(name)?.split(' ') ?? [];
  return whose === owner ? value : undefined;
};
const write = (name: string, owner: string, value?: string) => remember(name, value ? owner + ' ' + value : '');

export function pinOf(side: Area, owner: string): string {
  const id = own('pin-' + side, owner);
  return id && Object.hasOwn(marks(side), id) ? id : '';
}
/** Claim an older, unnamed sitting only for the first identified character on this browser. */
export function heldLength(owner: string) {
  if (!owner || /\s/.test(owner)) return;
  const legacy = recall('sitting');
  const length = lengths.find((n) => n === legacy);
  if (length) write('sitting', owner, length);
  const saved = own('sitting', owner);
  return lengths.find((n) => n === saved);
}
/** The quick copy in this browser. Pins from before the road was saved have no time, so any saved road wins. */
function here(owner: string): Road {
  return {
    at: Number(own('road-at', owner)) || 0,
    shore: pinOf('shore', owner) || undefined,
    lake: pinOf('lake', owner) || undefined,
    length: heldLength(owner),
    task: own('task', owner),
  };
}
export const heldTask = (owner: string) => own('task', owner) ?? '';

type Change = Partial<Omit<Road, 'at'>>;
/** Writes a change down here and hands it to the server, which keeps it only while the realm is open. */
export function carry(owner: string, hero: Hero | undefined, change: Change, send: (s: string) => void) {
  for (const side of ['shore', 'lake'] as const) if (side in change) write('pin-' + side, owner, change[side]);
  if (change.length) write('sitting', owner, change.length);
  if ('task' in change) write('task', owner, change.task);
  if (!hero?.journey?.active) return;
  // One tap can change two things within the same millisecond.
  write('road-at', owner, String(Math.max(Math.round(serverNow()), here(owner).at + 1)));
  send(roadLine(here(owner)));
}
/** After a welcome: the newer of the two copies wins. True when this browser took over the saved one. */
export function settle(owner: string, hero: Hero, send: (s: string) => void): boolean {
  if (!hero.journey?.active) return false;
  const saved = hero.journey.road,
    mine = here(owner);
  if (later(mine, saved)) send(roadLine(mine));
  if (!saved || !later(saved, mine)) return false;
  write('pin-shore', owner, saved.shore);
  write('pin-lake', owner, saved.lake);
  if (saved.length) write('sitting', owner, saved.length);
  write('task', owner, saved.task);
  write('road-at', owner, String(saved.at));
  return true;
}
