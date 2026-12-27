import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { Flinch } from '../../../src/render/actors/flinch';

it('keeps the web impact pulse intact through repeated picture entries', () => {
  const source = new Flinch();
  const input = [], expected = [];
  const old = Flinch.share;
  try {
    for (const gap of [0, .1, .299999, .3, .31, 1]) {
      for (let i = 0; i <= 12; i++) {
        const value = Math.max(0, 1 - i / 60 / .18);
        const dt = i ? 1 / 60 : gap;
        input.push(value + ' ' + dt);
        Flinch.share = 1;
        expected.push(source.update(value, dt));
        Flinch.share = .2;
        expected.push(source.update(value, 0));
      }
    }
  } finally {
    Flinch.share = old;
  }
  const run = spawnSync(process.env.HK_NATIVE_DIR + '/flinch', [], { input: input.join('\n') + '\n', encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.stdout.trim().split(/\s+/).map(Number), expected);
});
