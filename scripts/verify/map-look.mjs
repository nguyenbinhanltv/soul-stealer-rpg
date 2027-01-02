/** Whether the maps still look as they did when judges approved them: the same moments again, and their light, contrast and edges beside the
 * numbers that are written down in map-look.json. A change of the look that has won its vote writes them anew with `--write`.
 *   node scripts/verify/map-look.mjs --web <build> [--write]
 * It needs a graphics card. The moments are those of lot 39, which no change was built on. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { kinds, wandered } from './look.mjs';

const { values } = parseArgs({ options: { web: { type: 'string', default: 'dist' }, write: { type: 'boolean' }, out: { type: 'string', default: 'artifacts/map-look' } } });
const book = new URL('map-look.json', import.meta.url);
const run = (...args) => {
  const { status } = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (status) process.exit(status);
};
mkdirSync(values.out, { recursive: true });
run('scripts/verify/map-spots.mjs', '--lot', '39', '--each', '2', '--out', values.out + '/spots.json');
run('scripts/verify/map-gfx.mjs', '--moments', values.out + '/spots.json', '--web', values.web, '--out', values.out);
const now = kinds(JSON.parse(readFileSync(values.out + '/cost-high.json', 'utf8')));
if (values.write) {
  writeFileSync(book, JSON.stringify(now, null, 2) + '\n');
  console.log('Written down', now);
} else {
  const found = wandered(JSON.parse(readFileSync(book, 'utf8')), now);
  console.log(found.length ? 'The look has wandered:\n' + found.join('\n') : 'The maps look as approved.');
  process.exitCode = found.length ? 1 : 0;
}
