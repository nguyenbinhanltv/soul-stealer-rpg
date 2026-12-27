/** Capacity is awarded only for consecutive half-hour field and gate runs on the same Docker build. */
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Each load-test account starts with zero XP and ash and never buys equipment.
// A reward committed during shutdown can follow the last visible confirmation.
export function auditRewards(saved, confirmed) {
  const wins = new Set();
  const result = { players: saved.length, stored: 0, matched: 0, invalid: 0, full: 0, late: 0, mobs: 0, bosses: 0 };
  for (const hero of saved) {
    const seen = confirmed.get(hero.id);
    let xp = 0,
      ash = 0,
      mobs = 0;
    if (!seen) result.invalid++;
    for (const [i, row] of hero.ledger.entries()) {
      result.stored++;
      const gain = row.ash - ash;
      if (row.revision !== i + 1) result.invalid++;
      if (row.command === 'mob') {
        result.mobs++;
        xp++;
        mobs++;
        if (mobs % 5 === 0 ? gain !== 1 && gain !== 2 : gain !== 0) result.invalid++;
      } else if (['gate', 'late', 'boss'].includes(row.command)) {
        if (row.command === 'boss') result.bosses++;
        else {
          wins.add(row.source);
          if (row.command === 'gate') result.full++;
          else result.late++;
        }
        xp += row.command === 'late' ? 20 : 60;
        if (gain !== (row.command === 'late' ? 4 : 12)) result.invalid++;
      } else result.invalid++;
      ash = row.ash;
      if (row.xp !== xp) result.invalid++;
      const ack = seen?.[i];
      if (ack && ack.version === row.revision && ack.xp === row.xp && ack.ash === ash) result.matched++;
    }
    if (hero.version !== hero.ledger.length || hero.xp !== xp || hero.ash !== ash) result.invalid++;
  }
  return { ...result, wins: wins.size };
}

export function failures(s) {
  const measured = [
    'seconds',
    'n',
    'down',
    'up',
    'tick95',
    'tick99',
    'cpu',
    'rss',
    'queue',
    'commit',
    'rate',
    'joins',
    'minFrames',
    'hits',
    'receipts',
    'paid',
    'ticks',
    'missed',
    'overrunStreak',
    'backlog',
  ];
  const checks = {
    complete: measured.every((k) => Number.isFinite(s[k]) && s[k] >= 0),
    down: s.down <= 30000,
    up: s.up <= 4000,
    tick95: s.tick95 <= 12,
    tick99: s.tick99 <= 16.67,
    cpu: s.cpu <= 0.7,
    rss: s.rss < 384,
    queue: s.queue <= 200,
    commit: s.commit <= 500,
    rate: s.rate >= 58 && s.ticks >= 58 * s.seconds,
    sessions: s.joins === s.n,
    delivery: s.minFrames >= s.seconds * 14,
    combat: s.hits > 0,
    ledger:
      s.receipts > 0 &&
      s.paid > 0 &&
      s.n > 0 &&
      s.rewards?.players === s.n &&
      s.rewards.matched === s.receipts &&
      s.rewards.stored >= Math.max(s.receipts, s.paid) &&
      s.rewards.invalid === 0,
    scenario: s.seconds < 1800 || (s.site === 'gate' ? s.rewards?.wins > 0 : s.rewards?.mobs > 0),
    clock: s.missed === 0,
    overrun: s.overrunStreak <= 2,
    backlog: s.backlog <= 2,
  };
  return Object.keys(checks).filter((k) => !checks[k]);
}

export function capacity(data) {
  // A tag can move, and a rebuild can change the runtime or dependencies
  // without changing world.mjs. Do not combine results across those images.
  const builds = new Map();
  for (const r of data) {
    if (!r.image || !r.imageId || !r.bundle || !Number.isSafeInteger(r.seconds) || r.seconds < 1800) continue;
    const build = r.bundle + '/' + r.imageId;
    if (!builds.has(build)) builds.set(build, new Map());
    const attempts = builds.get(build);
    const key = [r.at, r.site, r.n].join('/');
    // Re-reading a log cannot add a pass or erase a failed drain.
    if (!attempts.has(key) || !r.pass || failures(r).length) attempts.set(key, r);
  }
  return [...builds.values()].map((rows) => {
    const trials = [...rows.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const { bundle, imageId } = trials[0];
    const ladder = [2, 5, 10, 20, 30].map((n) => {
      const row = { n };
      for (const site of ['field', 'gate']) {
        const attempts = trials.filter((r) => r.n === n && r.site === site);
        let streak = 0,
          lastFailure;
        for (const attempt of attempts) {
          const reasons = failures(attempt);
          if (attempt.pass === true && !reasons.length) streak++;
          else {
            streak = 0;
            lastFailure = attempt.reasons?.length ? attempt.reasons : reasons.length ? reasons : ['interrupted'];
          }
        }
        row[site] = { runs: attempts.length, streak, lastFailure };
      }
      return { ...row, pass: Math.min(row.field.streak, row.gate.streak) >= 3 };
    });
    const verified = ladder.findLast((row) => row.pass)?.n ?? 0;
    return { bundle, imageId, ladder, verified, limit: Math.floor(verified * 0.8) };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  assert(files.length, 'Pass the JSONL load logs to evaluate');
  const trials = [];
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      const r = JSON.parse(line);
      assert(Number.isFinite(Date.parse(r.at)) && ['field', 'gate'].includes(r.site));
      trials.push(r);
    }
  }
  const results = capacity(trials);
  console.log(JSON.stringify(results, null, 2));
  if (!results.length || results.some((r) => r.limit === 0)) process.exitCode = 1;
}
