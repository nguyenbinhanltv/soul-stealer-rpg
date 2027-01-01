/** What the recorded duels say about the balance. It only reads and only reports, and it prints no names: the first
 * part of an id is enough for an operator to find a fighter again. Look at the pairs before the rates. */
import pg from 'pg';
import assert from 'node:assert/strict';

export const enough = 30;
const few = 'chưa đủ số liệu';
// As often as this in seven days, two fighters or two guilds may be playing for the medals and not against each other.
const often = 5;
const blades = { slash: 'Nguyệt Đao', pierce: 'Kinh Lôi', crush: 'Phá Sơn' };
const callings = { fist: 'Võ phu', sword: 'Kiếm Sĩ', seal: 'Trận sư' };
const day = 86400000;

const percent = (x) => Math.round(x * 1000) / 10;
/** Wilson's interval. The simple one would promise too much for a small sample and leave 0 to 100 percent. */
export function rate(wins, matches) {
  if (matches < enough) return { matches, wins, percent: few };
  const z = 1.96,
    p = wins / matches,
    n = 1 + z ** 2 / matches,
    middle = (p + z ** 2 / (2 * matches)) / n,
    reach = (z / n) * Math.sqrt((p * (1 - p)) / matches + z ** 2 / (4 * matches ** 2));
  return { matches, wins, percent: percent(p), from: percent(middle - reach), to: percent(middle + reach) };
}
function median(list) {
  if (list.length < enough) return few;
  const a = list.map((m) => m.duration).sort((x, y) => x - y);
  return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
}
const sides = (m) => (m.war && m.guilds) || m.members.map((p) => p.id);
const pair = (m) => [...sides(m)].sort().join('/');

function pairs(rows) {
  const groups = new Map();
  for (const m of rows) {
    const key = pair(m);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  const list = [];
  for (const [key, all] of groups) {
    const ids = key.split('/'),
      week = Math.max(...all.map((a) => all.filter((b) => b.at >= a.at && b.at < a.at + 7 * day).length));
    if (week < often) continue;
    const winners = all.filter((m) => m.winner !== null).map((m) => sides(m)[m.winner]);
    list.push({
      ids: ids.map((id) => id.slice(0, 8)),
      war: all[0].war,
      matches: all.length,
      // For a place, where the same two count only so often a day on each ladder.
      ranked: { own: all.filter((m) => m.ranked && !m.even).length, even: all.filter((m) => m.ranked && m.even).length },
      week,
      wins: ids.map((id) => winners.filter((w) => w === id).length),
      // Two who take turns at winning change the winner almost every time.
      turns: winners.filter((w, i) => i && w !== winners[i - 1]).length,
      forfeits: all.filter((m) => m.forfeited).length,
      last: all.at(-1).id,
    });
  }
  return list.sort((a, b) => b.week - a.week || b.matches - a.matches).slice(0, 20);
}
/** How often each of these wins against another one, out of the matches in which `of` names both. */
const rates = (names, list, of) =>
  Object.fromEntries(
    Object.entries(names).map(([k, name]) => {
      const own = list.filter((m) => of(m).includes(k));
      return [name, rate(own.filter((m) => of(m)[m.winner] === k).length, own.length)];
    }),
  );
/** `rows` in the order of time, `at` in milliseconds. */
export function judge(rows) {
  const wars = rows.filter((m) => m.war),
    duels = rows.filter((m) => !m.war),
    seen = new Set();
  // Who leaves says nothing about the blades, and the same two count once a day, as they do for the medals.
  const fair = duels.filter((m) => {
    const key = pair(m) + '/' + Math.floor(m.at / day);
    return !m.forfeited && !seen.has(key) && seen.add(key);
  });
  const uneven = (values) => values?.length === 2 && values.every((v) => v != null) && values[0] !== values[1];
  const decided = fair.filter((m) => m.winner !== null),
    crossed = decided.filter((m) => uneven(m.blades)),
    mixed = decided.filter((m) => uneven(m.touch));
  const sample = (list) => ({
    matches: list.length,
    forfeits: list.filter((m) => m.forfeited).length,
    draws: list.filter((m) => m.winner === null).length,
  });
  const arena = duels.filter((m) => m.arena),
    counts = new Set(fair),
    judged = (list) => ({ matches: list.length, judged: list.filter((m) => counts.has(m)).length }),
    counted = judged(arena);
  // Two ladders, each with matches that count for a place and others. The balance of the callings has to hold on either.
  const ladder = (even) => {
    const all = arena.filter((m) => !!m.even === even);
    return {
      plain: judged(all.filter((m) => !m.ranked)),
      ranked: judged(all.filter((m) => m.ranked)),
      callings: rates(
        callings,
        all.filter((m) => counts.has(m) && m.winner !== null && uneven(m.callings)),
        (m) => m.callings,
      ),
    };
  };
  return {
    ...(rows.length ? { from: new Date(rows[0].at).toISOString(), to: new Date(rows.at(-1).at).toISOString() } : {}),
    duels: {
      ...sample(duels),
      judged: fair.length,
      medianSeconds: median(fair),
      // Between two different blades only, or every blade would lose as often as it wins.
      blades: rates(blades, crossed, (m) => m.blades),
      touchAgainstDesktop: rate(mixed.filter((m) => m.touch[m.winner]).length, mixed.length),
    },
    // What the first season waits for (docs/mmorpg/ranked.md).
    arena: { ...counted, enough, missing: Math.max(0, enough - counted.judged) },
    ladders: { own: ladder(false), even: ladder(true) },
    wars: { ...sample(wars), medianSeconds: median(wars.filter((m) => !m.forfeited)) },
    often: pairs(rows),
  };
}
export async function readMatches(db) {
  await db.query('BEGIN READ ONLY');
  try {
    const { rows } = await db.query('SELECT detail,at FROM world_match ORDER BY at,id');
    return rows.map(({ detail, at }) => ({ ...detail, at: at.getTime() }));
  } finally {
    await db.query('ROLLBACK');
  }
}
if (import.meta.main) {
  assert(process.env.WORLD_DB, 'Set WORLD_DB to a read-only database connection');
  const client = new pg.Client({ connectionString: process.env.WORLD_DB, statement_timeout: 20000 });
  try {
    await client.connect();
    console.log(JSON.stringify(judge(await readMatches(client)), null, 2));
  } finally {
    await client.end();
  }
}
