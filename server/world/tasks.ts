import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import { isBossWave } from '../../src/game/config';
import type { Hero } from '../../src/world/build';
import { stages } from '../../src/world/hunts';
import { perOpponent, remembered } from '../../src/world/ranks';
import { prizes } from '../../src/world/rift';
import { brings, say, type Detail, type Saying } from '../../src/world/say';
import { asks, farIsOpen, isDone, pack, taskAsh, taskKinds, waiting, type Extra, type Task, type TaskKind, type TaskView } from '../../src/world/tasks';
import type { Match, Side } from '../../src/world/versus';
import { oneDevice } from './ranked';
import { leftToday } from './rewards';

/** The number of these tables. Nothing else depends on it, so whoever finds it taken takes the next. */
export const tasksVersion = 11;
/** What counts towards the limit of the day (`leftToday`), with the tasks. An older release goes by `world_rewards`. */
export const tasksSchema = `
CREATE INDEX IF NOT EXISTS world_day_ash ON world_receipt(character_id,at)
 WHERE source LIKE 'tower/%' OR source LIKE 'arena/%' OR source LIKE 'task/%';`;

/** The tasks of a day, counted from 1970 in UTC. They follow from the day and from what the server has open, so they are
 * the same for everybody and after a restart, and nobody has to write them down. What cannot be done in the open world is
 * not asked for: whoever plays without an account has no other mode. */
export function drawn(day: number, open: readonly Extra[]): { kind: TaskKind; goal: number }[] {
  const roll = createHash('sha256').update(`tasks/${day}`).digest();
  const out = farIsOpen(open) ? roll[0] % taskKinds.length : taskKinds.indexOf('far');
  return taskKinds
    .filter((_, i) => i !== out)
    .map((kind, i) => ({ kind, goal: asks[kind][roll[i + 1] % asks[kind].length] }));
}

/** Lines of the journal that are alike, and how many there are. */
export type Line = { source: string; command: string; said: Saying[] | null; n: number } & Pick<Detail, 'paired'>;
type Deeds = Partial<Record<TaskKind, number>>;

/** A run counts on the day it is handed in, for the floors that were left behind. */
function climbed(wave: number): Deeds {
  const floors = Array.from({ length: Math.max(0, wave - 1) }, (_, i) => i + 1),
    lords = floors.filter(isBossWave).length;
  return { wins: floors.length, endings: Number(lords > 0), lords, far: Number(lords > 1) };
}
/** The journal says how a match ended, and `credited` has written the rounds beside it if it counts at all. Of one that
 * somebody has left the rounds stay what they were, but nobody has won it without losing one. */
function fought([said]: Saying[], paired: Line['paired']): Deeds {
  if (!paired) return {};
  const [mine, theirs] = paired,
    { outcome } = (said?.params ?? {}) as Record<string, Saying>,
    won = outcome?.code === 'things.won';
  return {
    ...{ wins: mine, endings: Number(outcome?.code !== 'things.withdrew'), lords: Number(won) },
    far: Number(won && !theirs && said.code === 'receipts.match'),
  };
}
/** The number of the last line of somebody (`$1`) before this time. The numbers rise with the time. */
const lastBefore = (time: string) =>
  `coalesce((SELECT revision FROM world_receipt WHERE character_id=$1 AND at<${time} ORDER BY revision DESC LIMIT 1),0)`;
/** How many matches between these two have counted for the first of them within a day. */
async function met(db: Client, id: string, other: string) {
  const {
    rows: [{ n }],
  } = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM world_receipt a JOIN world_receipt b ON b.character_id=$2 AND b.source=a.source
     WHERE a.character_id=$1 AND a.revision>${lastBefore(`now()-interval '${remembered} hours'`)}
      AND a.source LIKE 'battle/%' AND a.detail ? 'paired'`,
    [id, other],
  );
  return n;
}
/** For whom a match counts, with the rounds that he and the other one have won. Two friends could win against each other all
 * day, so only the search can have brought them together, and the same two not more often than in the ranking. It takes a
 * round that was fought to its end, and at least one blow. Only inside the transaction that writes the match. */
export async function credited(db: Client, { paired, rounds, members, score }: Match) {
  const list = new Map<string, [number, number]>(),
    ids = members.map((m) => m.id) as [string, string];
  if (!paired || !rounds?.length || (await oneDevice(db, ...ids))) return list;
  for (const side of [0, 1] as Side[]) {
    const [id, other] = [ids[side], ids[1 - side]];
    if (!rounds.some((r) => r.score[side] > 0) || (await met(db, id, other)) >= perOpponent) continue;
    list.set(id, [score[side], score[1 - side]]);
  }
  return list;
}
/** What a line of the journal counts for. */
export function deedsOf({ source, command, said, n, paired }: Line): Deeds {
  const [from] = source.split('/', 1),
    codes = (said ?? []).map(({ code }) => code);
  if (from === 'tower') return climbed(Number(command.split(':')[1]));
  if (from === 'battle') return fought(said ?? [], paired);
  if (from === 'room') {
    // Whoever only stood by gets nothing.
    if (!codes.includes('receipts.lordFell')) return {};
    return { wins: 1, endings: 1, lords: 1, far: Number(codes.includes('receipts.dungeonDone')) };
  }
  if (from === 'trail') {
    // The stages before it are parts of one hunt, some of them no longer than a few blows.
    const lord = Number(source.endsWith(`/${stages - 1}`));
    return { wins: 1, endings: lord, lords: lord, far: lord };
  }
  if (command === 'mob') return { wins: Math.floor(n / pack) };
  // A rift pays for every part of its bar, and is one fight.
  if (command === 'rift') return source.endsWith(`/${prizes.length - 1}`) ? { wins: 1, endings: 1 } : {};
  return { wins: 1, endings: 1, lords: 1 };
}

type Row = Line & { day: number };
/** The deeds of today and yesterday. Only the newest lines of the journal are read for it. Of what is hunted
 * automatically no line is a deed, and there are thousands. */
const read = (db: Client, id: string) =>
  db.query<Row>(
    `WITH lines AS (
       SELECT r.source,r.command,r.message,r.detail->'said' AS said,r.detail->'paired' AS paired,
        floor(extract(epoch FROM r.at)/86400)::int AS day
       FROM world_receipt r WHERE r.character_id=$1 AND r.revision>${lastBefore("date_trunc('day',now(),'UTC')-interval '1 day'")})
     SELECT day,source,command,said,paired,1 AS n FROM lines WHERE source LIKE 'tower/%' OR source LIKE 'battle/%'
       OR (source LIKE 'room/%' OR source LIKE 'trail/%') AND command='won' OR source LIKE 'task/%'
       OR source LIKE 'drop/%' AND command IN ('boss','gate','rift')
     UNION ALL
     SELECT day,'drop/','mob',NULL,NULL,count(*)::int FROM lines WHERE source LIKE 'drop/%' AND command='mob'
       AND message<>'' AND said#>>'{0,code}' IS DISTINCT FROM 'receipts.trip' GROUP BY day`,
    [id],
  );

export type Tasks = Omit<TaskView, 'modes' | 'extras'> & { day: number };
/** How far somebody is, by the clock of the database. */
export async function tasksOf(db: Client, id: string, open: readonly Extra[]): Promise<Tasks> {
  const {
    rows: [{ now }],
  } = await db.query<{ now: number }>('SELECT extract(epoch FROM now())::float8 AS now');
  const day = Math.floor(now / 86400),
    { rows } = await read(db, id);
  const paid = new Set(rows.map((r) => r.source));
  const listOf = (of: number): Task[] => {
    const deeds = rows.filter((r) => r.day === of && !r.source.startsWith('task/')).map(deedsOf);
    return drawn(of, open).map(({ kind, goal }) => {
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
