/** Runs the checks of one group of features with exactly the switches the public server has once that group is open.
 * `node scripts/verify/world-open.mjs story` runs them one after the other, `--only=path,guide` some of them, and
 * `--print` tells the line for WORLD_FEATURES and runs nothing. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checksOf, groups, setOf } from './world-sets.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string' }, print: { type: 'boolean', default: false } },
});
if (!positionals.length) throw Error('Name a group: ' + groups.join(', '));
const failed = [];
for (const group of positionals) {
  console.log('■ ' + group + ' · WORLD_FEATURES=' + setOf(group));
  if (values.print) continue;
  for (const check of values.only?.split(',') ?? checksOf(group)) {
    const start = performance.now();
    const run = spawnSync(process.execPath, [fileURLToPath(new URL('./world-' + check + '.mjs', import.meta.url))], {
      stdio: 'inherit',
      env: { ...process.env, HK_FEATURES: setOf(group) },
    });
    const good = run.status === 0;
    if (!good) failed.push(group + '/' + check);
    console.log((good ? '✓ ' : '✗ ') + check + ' · ' + Math.round((performance.now() - start) / 1000) + ' s');
  }
}
if (failed.length) {
  console.error('Failed ' + failed.join(', '));
  process.exitCode = 1;
}
