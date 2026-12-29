/** Offline sensitivity check for the duels of tests/world/bouts-*.test.ts, in the preview. No players or server.
 * Keep the first 24 trials of every distance cell as the reference, then swap starting sides
 * at the same distances and repeat with non-overlapping seeds. Scores are model estimates.
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values } = parseArgs({ options: { blocks: { type: 'string', default: '5' } } });
const blocks = Number(values.blocks);
assert(Number.isSafeInteger(blocks) && blocks >= 1 && blocks <= 10);
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ duel, hands, table, value, distances }, { Spar }] = await Promise.all([
  loader.ssrLoadModule('/tests/world/duels.ts'),
  loader.ssrLoadModule('/server/world/spar.ts'),
]).finally(() => loader.close());

const games = 24;
const count = games * distances.length ** 2;
const percent = (v) => Math.round(v * 10000) / 100;
const report = { blocks, games, distances, played: 0, pairs: [] };
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
for (const [a, b] of [['fist', 'sword'], ['seal', 'sword'], ['fist', 'seal']]) {
  const levels = [];
  for (const [level, hand] of Object.entries(hands)) {
    const trials = [];
    for (let block = 0; block < blocks; block++) {
      const matrices = [];
      for (const reverse of [false, true]) {
        // The seed step and cell order are defined by duels.table. Check uniqueness within each block.
        const seeds = new Set();
        const matrix = table(a, b, hand, games, ([one, two], source) => {
          const seed = source + block * 7919 * count;
          seeds.add(seed);
          assert(seed > block * 7919 * count && seed <= (block + 1) * 7919 * count);
          const sides = reverse ? [two, one] : [one, two];
          const score = duel(sides, seed, (members) => new Spar('m' + seed, members, 0, undefined, true));
          report.played++;
          return reverse ? -score : score;
        });
        assert.equal(seeds.size, count);
        matrices.push(matrix);
      }
      const [first, swapped] = matrices.map((matrix) => value(matrix).value);
      trials.push({ first, swapped, matrices });
    }
    const first = mean(trials.map((r) => r.first));
    const swapped = mean(trials.map((r) => r.swapped));
    const both = (first + swapped) / 2;
    const summary = {
      a, b, level, reference: percent(trials[0].first),
      first: percent(first), swapped: percent(swapped), both: percent(both),
      outside: trials.filter((r) => Math.abs((r.first + r.swapped) / 2 - 0.5) > 0.05).length,
    };
    console.log(JSON.stringify(summary));
    levels.push({ summary, trials });
  }
  report.pairs.push({ a, b, levels });
}
assert.equal(report.played, report.pairs.length * Object.keys(hands).length * count * blocks * 2);
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync('artifacts/world-play/sparring.json', JSON.stringify(report, null, 2));
console.log(report.played, 'offline duels · 24 per distance cell and starting side in each block');
