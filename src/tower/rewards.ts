/** What a run in the Tower is worth in the open world: ash and nothing else. No tu vi, no gear. */
import type { Reach } from './profile';

/** What the Tower and the arena together may bring one fighter in a day, about as much as an hour in the open world. A day
 * begins at midnight UTC, by the clock of the database. */
export const DAILY_ASH = 210;
/** For every floor he has left behind him. So an hour in the Tower brings about as much as one outside. */
const A_FLOOR = 3;

export const ashFor = ({ wave }: Reach): number => Math.min(DAILY_ASH, Math.max(0, wave - 1) * A_FLOOR);
