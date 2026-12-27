import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sheet, summarize } from '../../scripts/verify/world-cohort.mjs';

it('counterbalances both orders and leaves missing evidence undecided', () => {
  const rows = sheet();
  for (const a of ['A', 'B'])
    for (const b of ['focus', 'pursuit']) expect(rows.filter((r) => r.routeFirst === a && r.skillFirst === b)).toHaveLength(3);
  const s = summarize(rows);
  expect(s.first).toMatchObject({ done: 0, withinBudget: null, forgeMedianSec: null });
  expect(s.skill).toMatchObject({ measured: 0, reached: null });
  expect(s.day7).toMatchObject({ missing: 12, percent: null });
  expect(s.trips.matches).toHaveLength(0);
});

it('keeps quitters and late forges in the original group', () => {
  const rows = sheet();
  for (let i = 0; i < 10; i++) Object.assign(rows[i].first, { rootSec: 300, forgeSec: 1200 });
  rows[10].first.stopped = rows[11].first.stopped = 'lost';
  expect(summarize(rows).first).toMatchObject({ done: 12, onTime: 10, withinBudget: true, stopped: { lost: 2 } });
  rows[0].first.forgeSec = 1201;
  expect(summarize(rows).first).toMatchObject({ onTime: 9, withinBudget: false });
  rows[0].first.forgeSec = 299;
  expect(() => summarize(rows)).toThrow(/forgeSec/);
});

it('counts deliberate attempts separately from successful strikes and checks reuse', () => {
  const rows = sheet();
  for (const [i, r] of rows.entries()) {
    Object.assign(r, { chosen: 'pursuit', explained: true, reused: true });
    r.pursuit = { before: [4, 0], after: [i < 8 ? 6 : 4, 4] };
    r.focus = { before: [5, 2], after: [7, 4] };
  }
  expect(summarize(rows).skill).toMatchObject({ used: 8, reached: true, pursuit: { intentDelta: 2, successDelta: 4 } });
  rows[3].reused = false;
  expect(summarize(rows).skill).toMatchObject({ used: 7, reached: false });
  rows[0].focus.after = [4, 5];
  expect(() => summarize(rows)).toThrow(/focus.after/);
});

it('compares paired hourly income at a given level and load, including gate failures', () => {
  const rows = sheet();
  const trip = { level: 2, players: 2, seconds: 1200, xp: 60, ash: 20, wait: 16, gatesMissed: 0, late: 0 };
  rows[0].A = trip;
  rows[0].B = { ...trip, seconds: 600, xp: 33, ash: 12, gatesMissed: 1, late: 3 };
  rows[1].A = trip;
  rows[1].B = { ...trip, level: 3 };
  rows[2].A = { ...trip, players: 4 };
  rows[2].B = { ...trip, players: 4, xp: 0 };
  const { trips } = summarize(rows);
  expect(trips).toMatchObject({ incomplete: 9, unmatched: 1, byRoute: { B: { gatesMissed: 1, lateXP: 3 } } });
  expect(trips.matches[0]).toMatchObject({
    pairs: 1,
    xpHour: { A: 180, B: 198, gapPercent: 10, withinBudget: true },
    ashHour: { withinBudget: false },
  });
  expect(trips.matches[1].xpHour).toMatchObject({ A: 180, B: 0, withinBudget: null });
});

it('does not treat an unknown visit as absence or publish arbitrary text', () => {
  const rows = sheet();
  for (const [i, r] of rows.entries()) r.day7.returned = i < 6;
  rows[0].day7.trips = 0;
  rows[1].day7.trips = 3;
  const s = summarize(rows);
  expect(s.day7).toMatchObject({ returned: 6, original: 12, percent: 50, medians: { trips: 1.5 } });
  expect(s.day30.percent).toBeNull();
  rows[0].day7.next = 'private';
  expect(() => summarize(rows)).toThrow(/^Kiểm tra lại ô 1 · day7.pin\/next$/);
  rows[0].day7.next = null;
  rows[0].unexpected = 'private';
  expect(() => summarize(rows)).toThrow(/cấu trúc/);
});

it('creates a local sheet once, never overwrites it, and confines file names', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'hk-t12-'));
  const run = (...args) =>
    spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/verify/world-cohort.mjs', import.meta.url)), ...args], {
      cwd,
      encoding: 'utf8',
    });
  try {
    expect(run('--init', '--log=t12').status).toBe(0);
    expect(run('--init', '--log=t12').status).not.toBe(0);
    expect(run('--init', '--log=../escape').status).not.toBe(0);
    expect(JSON.parse(readFileSync(join(cwd, '.data/playtests/t12.json'), 'utf8'))).toEqual(sheet());
    expect(JSON.parse(run('--log=t12').stdout)).toEqual(summarize(sheet()));
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});
