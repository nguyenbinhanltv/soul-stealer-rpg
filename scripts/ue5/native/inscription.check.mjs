import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';

it('checks PNG bounds and preserves the pond under transparent parts of the inscription', () => {
  const input = [], expected = [];
  for (const paper of [0, 23, 108, 244, 255]) {
    for (const ink of [0, 42, 189, 255]) {
      for (let alpha = 0; alpha <= 255; alpha++) {
        input.push([paper, ink, alpha].join(' '));
        expected.push(Math.round(paper * (1 - alpha / 255) + ink * alpha / 255));
      }
    }
  }
  const run = spawnSync(process.env.HK_NATIVE_DIR + '/inscription', [], { input: input.join('\n') + '\n', encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.stdout.trim().split(/\r?\n/).map(Number), expected);
});
