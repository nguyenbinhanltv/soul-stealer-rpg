/**
 * For the operator: when the seasons of the Tower and of the arena are (docs/mmorpg/seasons.md). Also while the world runs.
 * Every order says first what it would do, and does it only with `go` at its end.
 *
 *   node world.mjs --season                        the seasons there have been and will be
 *   node world.mjs --season begin <when> [weeks]   plans the next one, for eight weeks unless told otherwise
 *   node world.mjs --season end <when>             the one that runs ends then, or the next one if none does
 *   node world.mjs --season name <number> <Vietnamese> <English>
 *   node world.mjs --season drop                   calls off the last one, up to ten minutes before it begins
 *
 * <when> is a day, 2027-03-01, which begins at midnight in Greenwich like the weeks of the boards do, or a moment with its
 * zone, 2027-03-01T20:00+07:00.
 */
import type pg from 'pg';
import { termDays } from '../../src/world/ranks';
import { termAt, type Term, type TermName } from '../terms';
import { onTrial } from './ranked';
import { switchesOf } from './switches';
import { calendarOf } from './terms';

function must(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
const minute = 60_000,
  day = 1440 * minute,
  week = 7 * day;
/** The board asks once a minute, and has to know of every change before it counts. */
const ahead = 10 * minute;
/** What the owner has settled. From the second one on a season has only its number, unless somebody names it. */
const firstName: TermName = { vi: 'Mùa thứ nhất', en: 'Season One' };

function moment(text = ''): number {
  const day = text.slice(0, 10),
    readable = /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d))?$/.test(text),
    // Of the 31st of April it would make the first of May.
    real = readable && Date.parse(day) > 0 && new Date(day).toISOString().startsWith(day),
    at = real ? Date.parse(text) : NaN;
  must(at > 0, 'say when: a day like 2027-03-01, or a moment with its zone like 2027-03-01T20:00+07:00');
  return at;
}
const written = (at: number) => new Date(at).toISOString().slice(0, 16).replace('T', ' ');
/** By both clocks, because the one who orders sits by the other one. */
const told = (at: number) => `${written(at)} UTC (${written(at + 7 * 60 * minute)} in Vietnam)`;
const long = (time: number) => (time < day ? `${Math.round(time / minute)} minutes` : `${+(time / day).toFixed(1)} days`);
const called = ({ number, name }: Pick<Term, 'number' | 'name'>) => `season ${number}` + (name ? `, "${name.vi}" / "${name.en}"` : '');
const lines = (term: Term, now: number) => [
  called(term) + (term.ends <= now ? ', over' : term.begins <= now ? ', running' : ', to come'),
  `  begins ${told(term.begins)}`,
  `  ends   ${told(term.ends)}, after ${long(term.ends - term.begins)}`,
];

type Plan = { said: string[]; write: () => Promise<unknown> };

async function begin(db: pg.Client, terms: Term[], now: number, [when, weeks = String(termDays / 7)]: string[]): Promise<Plan> {
  const begins = moment(when),
    ends = begins + Number(weeks) * week,
    last = terms.at(-1);
  must(/^\d{1,2}$/.test(weeks) && Number(weeks) > 0, 'say for how many weeks, as a number up to 99');
  must(begins >= now + ahead, `it has to begin in ${long(ahead)} at the earliest, so that the board has heard of it. Now it is ${told(now)}`);
  if (last) must(begins >= last.ends, `${called(last)} only ends ${told(last.ends)}, and two cannot overlap`);
  const term: Term = { number: (last?.number ?? 0) + 1, begins, ends, ...(!last && { name: firstName }) },
    trial = last ? { own: 0, even: 0 } : await onTrial(db);
  return {
    said: [
      ...lines(term, now),
      ...(begins % week === 4 * day ? [] : ['  it does not begin with a week of the boards, which is a Monday at midnight UTC']),
      ...(last ? ['  everybody begins at 1000 points in the arena again, and keeps the title of the season before for five matches'] : []),
      ...(trial.own + trial.even
        ? [`  the trial of the ranking ends with it. The points of ${trial.own} fighters on the ladder of the Open World and of ${trial.even} on the balanced one are wiped and cannot be had back`]
        : []),
    ],
    write: () =>
      db.query('INSERT INTO world_rank_term(number,begins,ends,name) VALUES ($1,to_timestamp($2/1000.0),to_timestamp($3/1000.0),$4)', [
        term.number,
        begins,
        ends,
        term.name ?? null,
      ]),
  };
}
function end(db: pg.Client, terms: Term[], now: number, [when]: string[]): Plan {
  const ends = moment(when),
    at = terms.findIndex((term) => term.ends > now),
    [term, next] = [terms[at], terms[at + 1]];
  must(term, 'no season runs, and none is planned');
  must(ends >= Math.max(now, term.begins) + ahead, `it has to end in ${long(ahead)} at the earliest, so that the board has heard of it. Now it is ${told(now)}`);
  if (next) must(ends <= next.begins, `${called(next)} begins ${told(next.begins)}, and two cannot overlap`);
  return {
    said: [`until now it was to end ${told(term.ends)}`, ...lines({ ...term, ends }, now)],
    write: () => db.query('UPDATE world_rank_term SET ends=to_timestamp($2/1000.0) WHERE number=$1', [term.number, ends]),
  };
}
function name(db: pg.Client, terms: Term[], now: number, [number, vi = '', en = '']: string[]): Plan {
  const term = terms.find((t) => String(t.number) === number);
  must(term, 'no season has this number');
  must([vi, en].every((text) => text.trim() && text.length <= 40), 'say the name in Vietnamese and in English, up to 40 signs each');
  const named = { vi: vi.trim(), en: en.trim() };
  return {
    said: lines({ ...term, name: named }, now),
    write: () => db.query('UPDATE world_rank_term SET name=$2 WHERE number=$1', [term.number, named]),
  };
}
function drop(db: pg.Client, terms: Term[], now: number): Plan {
  const last = terms.at(-1);
  must(last && last.begins > now, 'only a season that has not begun can be called off');
  must(last.begins >= now + ahead, `it begins ${told(last.begins)}, and can only be called off ${long(ahead)} before that, so that the board has heard of it`);
  return {
    said: [`${called(last)} is called off. It was to begin ${told(last.begins)}`],
    write: () => db.query('DELETE FROM world_rank_term WHERE number=$1', [last.number]),
  };
}

/** What an operator may have forgotten to open, and what is missing then. */
function closedBy(features?: string): string[] {
  const { season, tower, ranks, fairs } = switchesOf(features);
  if (!season) return ['`season` is not switched on here, so no page shows any of it yet'];
  return [
    ...(tower ? [] : ['`tower` is not switched on here, so no floor counts for a title']),
    ...(ranks ? [] : ['`ranked` is not switched on here, so there are no matches to get a title for']),
    ...(fairs ? [] : ['`ranked_even` is not switched on here, so there are none on the balanced ladder either']),
  ];
}

/** Whether this order writes. */
export const isMeant = (args: string[]) => args.at(-1) === 'go';
export async function season(db: pg.Client, args: string[], features = process.env.WORLD_FEATURES): Promise<string[]> {
  const meant = isMeant(args),
    [order, ...rest] = meant ? args.slice(0, -1) : args,
    { now, terms } = await calendarOf(db);
  const closed = closedBy(features);
  if (!order) return [...terms.flatMap((term) => lines(term, now)), ...(termAt(terms, now) ? [] : ['no season runs']), ...closed];
  const plans = { begin, end, name, drop } as Record<string, (db: pg.Client, terms: Term[], now: number, rest: string[]) => Plan | Promise<Plan>>;
  must(Object.hasOwn(plans, order), 'use begin, end, name or drop, or nothing to see what there is');
  const { said, write } = await plans[order](db, terms, now, rest);
  if (meant) await write();
  return [...said, ...closed, meant ? 'written. The pages show it within two minutes' : 'nothing is written yet. The same with go at the end does it'];
}
