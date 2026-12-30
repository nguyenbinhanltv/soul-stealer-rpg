import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import { isBossWave } from '../../src/game/config';
import type { Hero } from '../../src/world/build';
import { stages } from '../../src/world/hunts';
import { brings, say, type Saying } from '../../src/world/say';
import { asks, isDone, pack, taskAsh, taskKinds, waiting, type Task, type TaskKind, type TaskView } from '../../src/world/tasks';
import { leftToday } from './rewards';

/** The number of these tables. Nothing else depends on it, so whoever finds it taken takes the next. */
export const tasksVersion = 11;
/** What counts towards the limit of the day (`leftToday`), with the tasks. An older release goes by `world_rewards`. */
export const tasksSchema = `
CREATE INDEX IF NOT EXISTS world_day_ash ON world_receipt(character_id,at)
 WHERE source LIKE 'tower/%' OR source LIKE 'arena/%' OR source LIKE 'task/%';`;

/** The tasks of a day, counted from 1970 in UTC. They follow from the day, so they are the same for everybody and after
 * a restart, and nobody has to write them down. */
export function drawn(day: number): { kind: TaskKind; goal: number }[] {
  const roll = createHash('sha256').update(`tasks/${day}`).digest();
  const out = roll[0] % taskKinds.length;
  return taskKinds
    .filter((_, i) => i !== out)
    .map((kind, i) => ({ kind, goal: asks[kind][roll[i + 1] % asks[kind].length] }));
}

/** Lines of the journal that are alike, and how many there are. */
export type Line = { source: string; command: string; said: Saying[] | null; n: number };
type Deeds = Partial<Record<TaskKind, number>>;

/** A run counts on the day it is handed in, for the floors that were left behind. */
function climbed(wave: number): Deeds {
  const floors = Array.from({ length: Math.max(0, wave - 1) }, (_, i) => i + 1),
    lords = floors.filter(isBossWave).length;
  return { wins: floors.length, endings: Number(lords > 0), lords, far: Number(lords > 1) };
}
/** Only those that the arena has brought together. Two friends could win against each other outside all day. */
function fought([said]: Saying[]): Deeds {
  const { contest, outcome, mine, theirs } = (said?.params ?? {}) as Record<string, Saying & number>;
  if (!['things.arena', 'things.evenArena', 'things.rankedArena'].includes(contest?.code)) return {};
  const won = outcome.code === 'things.won',
    // Without rounds there is a share of one, or somebody who has left.
    rounds = said.code === 'receipts.match';
  if (outcome.code === 'things.withdrew') return {};
  return { wins: rounds ? mine : Number(won), endings: 1, lords: Number(won), far: Number(won && (!rounds || !theirs)) };
}
/** What a line of the journal counts for. */
export function deedsOf({ source, command, said, n }: Line): Deeds {
  const [from] = source.split('/', 1),
    codes = (said ?? []).map(({ code }) => code);
  if (from === 'tower') return climbed(Number(command.split(':')[1]));
  if (from === 'battle') return fought(said ?? []);
  if (from === 'room') {
    // Whoever only stood by gets nothing.
    if (!codes.includes('receipts.lordFell')) return {};
    return { wins: 1, endings: 1, lords: 1, far: Number(codes.includes('receipts.dungeonDone')) };
  }
  if (from === 'trail') {
    const lord = Number(source.endsWith(`/${stages - 1}`));
    return { wins: 1, endings: 1, lords: lord, far: lord };
  }
  if (command === 'mob') return { wins: Math.floor(n / pack) };
  return { wins: 1, endings: 1, lords: Number(command !== 'rift') };
}

type Row = Line & { day: number };
/** The deeds of today and yesterday. The numbers of the journal rise with the time, so its newest lines are read and
 * nothing older. Of what is hunted automatically no line is a deed, and there are thousands. */
const read = (db: Client, id: string) =>
  db.query<Row>(
    `WITH lines AS (
       SELECT r.source,r.command,r.message,r.detail->'said' AS said,floor(extract(epoch FROM r.at)/86400)::int AS day
       FROM world_receipt r WHERE r.character_id=$1 AND r.revision>coalesce((SELECT revision FROM world_receipt
        WHERE character_id=$1 AND at<date_trunc('day',now(),'UTC')-interval '1 day' ORDER BY revision DESC LIMIT 1),0))
     SELECT day,source,command,said,1 AS n FROM lines WHERE source LIKE 'tower/%' OR source LIKE 'battle/%'
       OR (source LIKE 'room/%' OR source LIKE 'trail/%') AND command='won' OR source LIKE 'task/%'
       OR source LIKE 'drop/%' AND command IN ('boss','gate','rift')
     UNION ALL
     SELECT day,'drop/','mob',NULL,count(*)::int FROM lines WHERE source LIKE 'drop/%' AND command='mob'
       AND message<>'' AND said#>>'{0,code}' IS DISTINCT FROM 'receipts.trip' GROUP BY day`,
    [id],
  );

export type Tasks = Omit<TaskView, 'modes'> & { day: number };
/** How far somebody is, by the clock of the database. */
export async function tasksOf(db: Client, id: string): Promise<Tasks> {
  const {
    rows: [{ now }],
  } = await db.query<{ now: number }>('SELECT extract(epoch FROM now())::float8 AS now');
  const day = Math.floor(now / 86400),
    { rows } = await read(db, id);
  const paid = new Set(rows.map((r) => r.source));
  const listOf = (of: number): Task[] => {
    const deeds = rows.filter((r) => r.day === of && !r.source.startsWith('task/')).map(deedsOf);
    return drawn(of).map(({ kind, goal }) => {
      const done = deeds.reduce((sum, deed) => sum + (deed[kind] ?? 0), 0);
      return { kind, goal, done: Math.min(done, goal), ...(paid.has(sourceOf(of, kind)) && { paid: true }) };
    });
  };
  return {
    ...{ day, tasks: listOf(day), before: listOf(day - 1).filter((task) => isDone(task) && !task.paid) },
    ...{ ends: Math.ceil((day + 1) * 86400 - now), left: await leftToday(db, id) },
  };
}

const sourceOf = (day: number, kind: TaskKind) => `task/${day}/${kind}`;
/** The orders that pay what is done and fits into the day. Only inside the transaction that has looked. */
export const payments = (tasks: Tasks) =>
  waiting(tasks).now.map((task) => ({
    source: sourceOf(tasks.before.includes(task) ? tasks.day - 1 : tasks.day, task.kind),
    command: 'task',
    apply: (h: Hero): Saying => {
      h.ash += taskAsh;
      return brings(say('tasks.paid', { task: say(`tasks.${task.kind}`), ash: taskAsh }), { ash: taskAsh });
    },
  }));
