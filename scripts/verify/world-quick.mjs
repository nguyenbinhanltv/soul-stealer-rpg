/** Short local pass across T00–T13. No Docker, browser, game build or deployment.
 * Use the repository's own Vitest and avoid collecting tests from sibling worktrees.
 * This does not replace the full suite, field simulations or browser measurements. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const vitest = fileURLToPath(new URL('../../node_modules/vitest/vitest.mjs', import.meta.url));
const checks = [
  'area-preview', 'profile', 'contact', 'feedback', 'reactions', 'hand', 'inputEdge', 'walkPrediction',
  'alerts', 'ink', 'resources', 'hub', 'compare', 'wardenField', 'gateField', 'huntingGrounds',
  'fieldScore', 'areaCallings',
];

if (!process.env.WORLD_TEST_DB)
  console.log('Không có WORLD_TEST_DB. Bỏ qua một bài lưu thưởng khi nối lại cơ sở dữ liệu.');
const run = spawnSync(process.execPath, [
  vitest, 'run', '--dir', 'tests/world', '--pool=threads', '--maxWorkers=2',
  ...checks.map(name => name + '.test.' + (name === 'profile' ? 'mjs' : 'ts')),
], { cwd: root, stdio: 'inherit' });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
