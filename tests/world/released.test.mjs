import { it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { running } from '../../scripts/verify/world-fixture.mjs';

const manifest = readFileSync('deploy/k3s/app.yaml', 'utf8');

it('reads what players run from branch deploy, also when a rollback has written its tip', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hon-kiem-'));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const own = ['-c', 'user.name=x', '-c', 'user.email=x@example.com', '-c', 'commit.gpgsign=false'];
  const git = (...args) =>
    execFileSync('git', [...own, ...args], {
      cwd: dir,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  const tip = (message, yaml) => {
    writeFileSync(join(dir, 'soul-stealer-rpg.yaml'), yaml);
    git('add', '.');
    git('commit', '--allow-empty', '-qm', message);
    git('update-ref', 'refs/remotes/origin/deploy', 'HEAD');
  };
  const [older, newer] = ['a1', 'b2'].map((s) => s.repeat(20));
  const release = (commit) => manifest.replaceAll('IMAGE_TAG', commit);
  try {
    git('init', '-q');
    expect(() => running(git)).toThrow();
    tip('Deploy ' + newer, release(newer));
    expect(running(git)).toBe(newer);
    // What scripts/k3s.sh writes on a rollback, and when a new version failed its check.
    for (const message of ['Return to the previous version', 'Return from ' + newer]) {
      tip(message, release(older));
      expect(running(git)).toBe(older);
    }
    tip('Deploy ' + newer, manifest);
    expect(() => running(git)).toThrow('Branch deploy names no image');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
