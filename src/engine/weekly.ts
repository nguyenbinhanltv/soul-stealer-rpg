import type { Outcome } from '../game/replay';

// Personal achievements use UTC days. They have no bearing on leaderboard scores.
const DAY = 86400000;
const KEY = 'hon-kiem.challenges.v1';
const goals = [
  { target: 100, title: 'Defeat 100 enemies', count: (r: Outcome) => r.kills },
  { target: 2, title: 'Overcome two lords', count: (r: Outcome) => r.details.bosses },
  { target: 3, title: 'Reach floor three in three runs', count: (r: Outcome) => Number(r.wave >= 3) },
  { target: 10, title: 'Survive ten minutes in total', count: (r: Outcome) => r.time / 60 },
];
const blank = () => ({runs:0,parries:0,bosses:0,wave:0,slash:0,pierce:0,crush:0});
type Totals = ReturnType<typeof blank>;
export function validTotals(t: Totals) {
  return !!t && Object.keys(blank()).every(key => {
    const v = t[key as keyof Totals];
    return Number.isSafeInteger(v) && v >= 0;
  });
}
export function favourite(t:Totals) {
  const keys = ['slash','pierce','crush'] as const;
  const best = keys.reduce((a,b)=>t[a]>=t[b]?a:b);
  return t[best] ? best : '—';
}
interface Log {
  current: Totals;
  previous: Totals;
  target: number;
  week: number;
  progress: number;
  days: number[];
  medals: number[];
}

const numbers = (v: unknown, most: number) => Array.isArray(v) ? v.filter(n => Number.isSafeInteger(n)).slice(-most) as number[] : [];
/** The days he has played and the weeks he has won, all of them, and the log with others in their place. */
export function played() {
  try {
    const {days,medals} = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {days:numbers(days,366),medals:numbers(medals,52)};
  } catch { return {days:[],medals:[]}; }
}
export function withPlayed(days: number[], medals: number[], now = Date.now()): [string,string|null] {
  const raw = localStorage.getItem(KEY);
  if (!raw && !days.length && !medals.length) return [KEY,null];
  let log = {};
  try { log = JSON.parse(raw ?? '{}'); } catch { /* it begins anew */ }
  return [KEY,JSON.stringify({ week: Math.floor((Math.floor(now / DAY) + 3) / 7), progress:0, ...log, days, medals })];
}

export function weekly(now = Date.now(), run?: Outcome, parries = 0,
    hits = {slash:0,pierce:0,crush:0}, target?: number) {
  const day = Math.floor(now / DAY);
  const week = Math.floor((day + 3) / 7); // Monday
  const goal = goals[week % goals.length];
  const log: Log = { week, progress: 0, days: [], medals: [], current:blank(), previous:blank(), target:25 };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.week === week && validTotals(kept.current)) log.current = kept.current;
    if (kept.week === week && validTotals(kept.previous)) log.previous = kept.previous;
    if (kept.week === week-1 && validTotals(kept.current)) log.previous = kept.current;
    if ([10,25,50,100].includes(kept.target)) log.target = kept.target;
    if (kept.week === week && Number.isFinite(kept.progress)) log.progress = kept.progress;
    if (Array.isArray(kept.days)) log.days = kept.days.filter(Number.isSafeInteger).slice(-366);
    if (Array.isArray(kept.medals)) log.medals = kept.medals.filter(Number.isSafeInteger).slice(-52);
  } catch { /* no local history */ }
  if (run && run.time >= 1) {
    const {current} = log;
    current.runs++;
    current.parries += parries;
    current.bosses += run.details.bosses;
    current.wave = Math.max(current.wave,run.wave);
    current.slash += hits.slash;
    current.pierce += hits.pierce;
    current.crush += hits.crush;
    if (!log.days.includes(day)) log.days.push(day);
    log.progress = Math.min(goal.target, log.progress + goal.count(run));
    if (log.progress >= goal.target && !log.medals.includes(week)) log.medals.push(week);
  }
  if (target && [10,25,50,100].includes(target)) log.target = target;
  let saved = true;
  if ((run && run.time >= 1) || target) {
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { saved = false; }
  }
  const start = week * 7 - 3;
  const days = Array.from({ length: 7 }, (_, i) => log.days.includes(start + i));
  const last = log.days.includes(day) ? day : day - 1;
  let streak = 0;
  while (log.days.includes(last - streak)) streak++;
  return { ...log, saved, days, streak, goal, earned: log.medals.includes(week) };
}
