import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { finishSchool, migrate, readSchool } from '../../../src/storage/school';

it('migrates XP, preserves presets and awards each result once including retries and capped XP', () => {
  const rows = [], expected = [];
  let stored, writes;
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_, value) => { stored = value; writes++; },
  });
  try {
    for (const xp of [0, 24, 25, 56, 99, 9999999, 10000000]) for (const bestWave of [0, 12]) {
      for (const [kills, bossKills, wave, perfects, flanks, breaks, cancels, finishers] of [
        [0, 0, 1, 0, 0, 0, 0, 0], [16, 1, 1, 2, 4, 0, 0, 3], [92, 2, 15, 3, 2, 7, 1, 2],
        [0, 0, 4, 0, 0, 0, 0, 1], [0, 0, 1, 0, 0, 0, 1, 0], [0, 0, 2, 0, 1, 0, 0, 0],
        [0, 0, 2, 0, 0, 1, 0, 0], [0, 0, 6, 1, 0, 0, 0, 0],
      ]) {
        const data = migrate({ schemaVersion: 1, xp });
        stored = JSON.stringify({ ...data, bestWave });
        writes = 0;
        const result = finishSchool({ stats: { kills, bossKills }, wave: { number: wave },
          school: { perfects, flanks, breaks, cancels, finishers } });
        const next = readSchool();
        rows.push([xp, bestWave, kills, bossKills, wave, perfects, flanks, breaks, cancels, finishers].join(' '));
        expected.push([next.xp, next.bestWave, result.gained, writes]);
      }
    }
  } finally {
    vi.unstubAllGlobals();
  }
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/profile', [],
    { input: rows.join('\n') + '\n', encoding: 'utf8' });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  assert.deepEqual(proc.stdout.trim().split(/\r?\n/).map(r => r.split(' ').map(Number)), expected);
});
