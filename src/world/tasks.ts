/** Three tasks a day. Each of them can be done in any of the three modes, so nobody has to play one that he does not
 * like. The server draws them and counts by its journal, and a page only shows what it says. */
import type { ModeId } from '../modes';

/** What a day can ask for, and out of which numbers.
 *
 * |           | Tower                       | Open world                                 | Arena                  |
 * | `wins`    | a floor left behind         | five enemies felled by hand, or a won fight | a round won            |
 * | `endings` | a run past the first lord   | a won fight, but only the last of a hunt   | a match fought out     |
 * | `lords`   | a lord of a floor           | a lord                                     | a match won            |
 * | `far`     | a run past the second lord  | a dungeon or a hunt, to the last fight     | a match with no round lost |
 *
 * A won fight is one in a dungeon or a hunt, a rift that was filled to its end, the gate or the Warden. Automatic hunting
 * counts for nothing, and of the matches only those of the search (`credited` in server/world/tasks.ts). `far` is asked for
 * only while the open world has one of its two ways (`farIsOpen`). */
export const asks = { wins: [8, 10, 12], endings: [2, 3], lords: [2, 3], far: [1] } as const;
export type TaskKind = keyof typeof asks;
export const taskKinds = Object.keys(asks) as TaskKind[];
/** The ways of the open world that have a feature of their own. The enemies, the gate and the Warden are always there. */
export const extras = ['runs', 'hunts', 'rift'] as const;
export type Extra = (typeof extras)[number];
export const farIsOpen = (open: readonly Extra[]) => open.includes('runs') || open.includes('hunts');
/** So many enemies are one fight. */
export const pack = 5;
/** The ash for one task, inside of what the Tower and the arena may bring in a day as well (`DAILY_ASH`). */
export const taskAsh = 20;

export type Task = { kind: TaskKind; goal: number; done: number; paid?: boolean };
export type TaskView = {
  tasks: Task[];
  /** Done yesterday and not fetched. They wait until today is over. */
  before: Task[];
  /** Seconds until there are others. */
  ends: number;
  /** How much ash the day still lets in. */
  left: number;
  /** Where he can do them now. */
  modes: ModeId[];
  /** And in the open world besides what is always there. */
  extras: Extra[];
};
export const isDone = ({ done, goal }: Task) => done >= goal;
/** What he can fetch. One that no longer fits into the day is not cut short: it waits for the next. */
export function waiting({ tasks, before, left }: Pick<TaskView, 'tasks' | 'before' | 'left'>) {
  const due = [...before, ...tasks].filter((task) => isDone(task) && !task.paid);
  return { due, now: due.slice(0, Math.floor(left / taskAsh)) };
}
