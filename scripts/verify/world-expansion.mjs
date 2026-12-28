/** Run expanded World features against disposable local databases. No capacity tests. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const checks = [
  'mobile',
  'realms',
  'craft',
  'pets',
  'identity',
  'hunt',
  'runs',
  'guild',
  'versus',
  'war',
  'market',
  'teaching',
  'arts',
  'depth',
  'heritage',
  'looks',
  'pages',
  'access',
  'compare',
];
const failed = [];
for (const item of checks) {
  console.log('▶ ' + item);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./world-' + item + '.mjs', import.meta.url))], {
    stdio: 'inherit',
    env: { ...process.env, HK_WORLD_WEB_DIR: 'artifacts/world-expansion', HK_LOAD_SECONDS: '0' },
  });
  if (run.status !== 0) failed.push(item);
}
if (failed.length) {
  console.error('Failed', failed.join(', '));
  process.exitCode = 1;
} else console.log('Passed all ' + checks.length + ' expansion checks');
