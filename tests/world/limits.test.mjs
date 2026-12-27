import { it, expect } from 'vitest';
import { auditRewards, capacity, failures } from '../../scripts/verify/world-limits.mjs';

const trial = (index, site, n = 20) => ({
  at: new Date(Date.UTC(2026, 0, 1, index, site === 'field' ? 0 : 30)).toISOString(),
  site,
  n,
  seconds: 1800,
  image: 'local:test',
  imageId: 'sha256:first',
  bundle: 'service',
  pass: true,
  down: 30000,
  up: 4000,
  tick95: 12,
  tick99: 16.67,
  cpu: 0.7,
  rss: 383,
  queue: 200,
  commit: 500,
  rate: 58,
  ticks: 58 * 1800,
  joins: n,
  minFrames: 14 * 1800,
  hits: 20,
  receipts: n,
  paid: n,
  rewards: { players: n, stored: n, matched: n, invalid: 0, wins: site === 'gate' ? 1 : 0, mobs: site === 'field' ? n : 0 },
  missed: 0,
  overrunStreak: 2,
  backlog: 2,
});
const ladder = (n) => [1, 2, 3].flatMap((i) => ['field', 'gate'].map((site) => trial(i, site, n)));

it('checks XP and ash against every saved revision, including a reward committed as the socket closes', () => {
  const entries = Array.from({ length: 5 }, (_, i) => ({
    revision: i + 1,
    command: 'mob',
    source: 's' + i,
    xp: i + 1,
    ash: i === 4 ? 2 : 0,
  }));
  entries.push({ revision: 6, command: 'gate', source: 'g', xp: 65, ash: 14 });
  const late = { revision: 1, command: 'late', source: 'g', xp: 20, ash: 4 };
  const saved = [
    { id: 'a', version: 6, xp: 65, ash: 14, ledger: entries },
    { id: 'b', version: 1, xp: 20, ash: 4, ledger: [late] },
  ];
  const confirmed = new Map([
    ['a', entries.slice(0, 5).map(({ revision, xp, ash }) => ({ version: revision, xp, ash }))],
    ['b', [{ version: 1, xp: 20, ash: 4 }]],
  ]);
  expect(auditRewards(saved, confirmed)).toEqual({
    players: 2,
    stored: 7,
    matched: 6,
    invalid: 0,
    wins: 1,
    full: 1,
    late: 1,
    mobs: 5,
    bosses: 0,
  });
  confirmed.get('a')[0].ash = 4;
  expect(auditRewards(saved, confirmed).matched).toBe(5);
  entries[1].xp = 9;
  expect(auditRewards(saved, confirmed).invalid).toBeGreaterThan(0);
  entries[1].xp = 2;
  saved[1].ash = 3;
  expect(auditRewards(saved, confirmed).invalid).toBeGreaterThan(0);
});

it('rejects a ladder with unverified grants, a missing confirmation or no actual gate win', () => {
  const rows = ladder(20);
  const end = rows.at(-1);
  end.rewards.matched--;
  expect(capacity(rows)[0].ladder[3].gate.lastFailure).toEqual(['ledger']);
  end.rewards.matched++;
  end.rewards.wins = 0;
  expect(capacity(rows)[0].ladder[3].gate.lastFailure).toEqual(['scenario']);
  delete end.rewards;
  expect(capacity(rows)[0].limit).toBe(0);
});

it('counts only full Docker trials, deduplicates merged logs and keeps 20 percent headroom', () => {
  const rows = ladder(20);
  expect(capacity(rows.slice(0, 4).concat(rows.slice(0, 4)))[0].limit).toBe(0);
  expect(capacity(rows.filter((r) => r.site === 'gate'))[0].limit).toBe(0);
  expect(capacity(rows.map((r) => ({ ...r, seconds: 1799 })))).toEqual([]);
  expect(capacity(rows.map((r) => ({ ...r, imageId: undefined })))).toEqual([]);
  expect(capacity([...ladder(5), ...rows.reverse(), ...ladder(30).slice(0, 5)])[0]).toMatchObject({ verified: 20, limit: 16 });
  expect(capacity(ladder(2))[0].limit).toBe(1);
});

it('separates different images even if tag and bundle are unchanged', () => {
  const rows = ladder(10);
  rows[0].imageId = 'sha256:previous';
  expect(capacity(rows).map((r) => r.limit)).toEqual([0, 0]);
});

it('uses the latest streak, including a failed drain, and recalculates every threshold', () => {
  const rows = ladder(20);
  const stopped = { ...trial(4, 'field'), pass: false, reasons: ['interrupted'] };
  rows.push(stopped, trial(4, 'field'), trial(5, 'field'), trial(6, 'field'));
  expect(capacity(rows)[0].limit).toBe(0);
  rows.push(trial(7, 'field'));
  expect(capacity(rows)[0].limit).toBe(16);
  rows.push({ ...trial(8, 'gate'), tick99: 16.68 });
  const result = capacity(rows)[0];
  expect(result.limit).toBe(0);
  expect(result.ladder[3].gate.lastFailure).toEqual(['tick99']);
  expect(failures({ ...trial(8, 'gate'), cpu: null })).toContain('complete');
  expect(failures({ ...trial(8, 'gate'), ticks: 1000 })).toContain('rate');
});
