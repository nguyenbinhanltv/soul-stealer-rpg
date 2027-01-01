/** What a season of the Tower and of both ladders of the arena leaves with somebody: a title with its frame, and nothing that
 * helps in a fight or could be bought. When the seasons are stands in server/terms.ts, and the rules in
 * docs/mmorpg/seasons.md. */
import type { Calendar } from '../../server/terms';
import type { Calling } from './callings';
import { foremost, stones, titleAt, titles, type Ladder, type Standings, type Title } from './ranks';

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

/** For the arena it is the highest title that somebody has held in the season (ranks.ts): `arena` of their own strength, and
 * `even` with equal numbers. */
export type Deed = 'tower' | 'arena' | 'even';
/** `off`: its owner has said that it is not to stand with the name. */
export type Honour = { term: number; off?: true } & ({ mode: 'tower'; title: Watch } | { mode: 'arena' | 'even'; title: Title });
export const honourFor = (mode: Deed, reached: number) => (mode === 'tower' ? watchAt(reached) : titleAt(reached, mode === 'even' ? 'even' : 'own'));
const given: Record<string, readonly { id: string }[]> = { tower: watches, arena: titles, even: stones } satisfies Record<Deed, unknown>;
/** What was written down once stays, also if there is no such title any more. Then nobody can show it. */
export const isHonour = (h: { term: number; mode: string; title: string }): h is Honour =>
  !!given[h.mode]?.some(({ id }) => id === h.title);
export const isWatch = (title: string): title is Watch => watches.some(({ id }) => id === title);
/** How an order names one of them. */
export const markOf = ({ mode, term }: Pick<Honour, 'mode' | 'term'>) => `${mode}-${term}`;

/** What the server tells somebody of the seasons with everything else of the session. */
export type Seasons = Calendar & {
  /** What brings something at the end. An account is needed for any of it. */
  bring: Deed[];
  /** The farthest floor in the season that runs, or in the last one, as far as a run was proven for this account. */
  best?: { term: number; wave: number; calling: Calling };
  /** What the seasons before have left, the newest first. */
  honours?: Honour[];
  /** The one that somebody has chosen to stand with the name, by its mark (`shownOf`). */
  worn?: string;
};
/** Which of them stands with the name: the one that somebody has chosen, or else the newest that they have not put away, as
 * long as they have no title in the arena. */
export const shownOf = ({ honours = [], worn }: Partial<Seasons> = {}, places: Standings = {}): Honour | undefined =>
  honours.find((h) => markOf(h) === worn) ?? (foremost(places) ? undefined : honours.find(({ off }) => !off));
/** What stands beside the name and around the portrait. `picked`: the ladder whose title it is to be, of somebody with two. */
export const shown = (season?: Partial<Seasons>, places: Standings = {}, picked?: Ladder): Title | Watch | undefined =>
  shownOf(season, places)?.title ?? foremost(places, picked);
