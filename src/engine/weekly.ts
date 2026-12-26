import type { Outcome } from '../game/replay';

// Personal achievements use UTC days. They have no bearing on leaderboard scores.
const DAY = 86400000;
const KEY = 'hon-kiem.challenges.v1';
const goals = [
  { target: 100, title: 'Defeat 100 enemies', count: (r: Outcome) => r.kills },
  { target: 2, title: 'Overcome two lords', count: (r: Outcome) => r.details.bosses },
  { target: 3, title: 'Reach wave three in three runs', count: (r: Outcome) => Number(r.wave >= 3) },
  { target: 10, title: 'Survive ten minutes in total', count: (r: Outcome) => r.time / 60 },
];
interface Log {
  week: number;
  progress: number;
  days: number[];
  medals: number[];
}

export function weekly(now = Date.now(), run?: Outcome) {
  const day = Math.floor(now / DAY);
  const week = Math.floor((day + 3) / 7); // Monday
  const goal = goals[week % goals.length];
  const log: Log = { week, progress: 0, days: [], medals: [] };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (kept.week === week && Number.isFinite(kept.progress)) log.progress = kept.progress;
    if (Array.isArray(kept.days)) log.days = kept.days.filter(Number.isSafeInteger).slice(-366);
    if (Array.isArray(kept.medals)) log.medals = kept.medals.filter(Number.isSafeInteger).slice(-52);
  } catch { /* no local history */ }
  if (run && run.time >= 1) {
    if (!log.days.includes(day)) log.days.push(day);
    log.progress = Math.min(goal.target, log.progress + goal.count(run));
    if (log.progress >= goal.target && !log.medals.includes(week)) log.medals.push(week);
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* private mode */ }
  }
  const start = week * 7 - 3;
  const days = Array.from({ length: 7 }, (_, i) => log.days.includes(start + i));
  const last = log.days.includes(day) ? day : day - 1;
  let streak = 0;
  while (log.days.includes(last - streak)) streak++;
  return { ...log, days, streak, goal, earned: log.medals.includes(week) };
}
