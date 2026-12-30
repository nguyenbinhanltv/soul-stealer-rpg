/** What a season of the Tower and of the arena leaves with somebody: a title with its frame, and nothing that helps in a
 * fight or could be bought. When the seasons are stands in server/terms.ts, and the rules in docs/mmorpg/seasons.md. */
import type { Calendar } from '../../server/terms';
import type { Calling } from './callings';
import { honour, titleAt, titles, type Standing, type Title } from './ranks';

/** For the farthest floor of a season, the lowest first: the five watches of a night, the last of them just before dawn.
 * The words are in `seasons` of the dictionaries. */
export const watches = [
  { id: 'watch1', from: 10 },
  { id: 'watch2', from: 15 },
  { id: 'watch3', from: 20 },
  { id: 'watch4', from: 25 },
  { id: 'watch5', from: 30 },
] as const;
export type Watch = (typeof watches)[number]['id'];
export const watchAt = (floor: number): Watch | undefined => watches.findLast(({ from }) => floor >= from)?.id;

/** For the arena it is the highest title that somebody has held in the season (ranks.ts). */
export type Deed = 'tower' | 'arena';
export type Honour = { term: number } & ({ mode: 'tower'; title: Watch } | { mode: 'arena'; title: Title });
export const honourFor = (mode: Deed, reached: number) => (mode === 'tower' ? watchAt(reached) : titleAt(reached));
/** What was written down once stays, also if there is no such title any more. Then nobody can show it. */
export const isHonour = (h: { term: number; mode: string; title: string }): h is Honour =>
  (h.mode === 'tower' ? watches : h.mode === 'arena' ? titles : []).some(({ id }) => id === h.title);
export const isWatch = (title: string): title is Watch => watches.some(({ id }) => id === title);
/** How an order names one of them. */
export const markOf = ({ mode, term }: Pick<Honour, 'mode' | 'term'>) => `${mode}-${term}`;

/** What the server tells somebody of the seasons with everything else of the session. */
export type Seasons = Calendar & {
  /** Which modes bring something at the end. An account is needed for either. */
  bring: Deed[];
  /** The farthest floor in the season that runs, or in the last one, as far as a run was proven for this account. */
  best?: { term: number; wave: number; calling: Calling };
  /** What the seasons before have left, the newest first. */
  honours?: Honour[];
  /** The one that is shown with the name, by its mark. Without any it is the title of the ranking that shows. */
  worn?: string;
};
/** What stands beside the name and around the portrait: what somebody has chosen, or else where they stand in the arena, or
 * the newest of what the seasons have left. */
export function shown({ honours = [], worn }: Partial<Seasons> = {}, ranked?: Standing): Title | Watch | undefined {
  return honours.find((h) => markOf(h) === worn)?.title ?? honour(ranked) ?? honours[0]?.title;
}
