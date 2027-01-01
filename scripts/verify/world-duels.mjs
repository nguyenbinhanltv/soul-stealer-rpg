/** How evenly the callings fight in the arena, how long a match takes and what a difference in Lực chiến decides, from the
 * simulated players of tests/world/duels.ts. The matches are shared out between processes, so it takes about a minute.
 * No network, database or page. A number is off by one or two of a hundred from one seed to the next. With `--strict` it
 * fails as long as two equal callings are further from even than the plan wants.
 *
 * With `--edge` it measures something else: whether somebody who leans on the edge of the ring the whole match wins more often
 * than the same player who gives no ground in the open, either at a line there, where he does the very same, or standing still.
 * That is worth something anywhere, because these players step back too much, so only the difference is owed to the edge. Each
 * dashes in the way that serves him best there.
 *
 * With `--falls` both know the rules for falls, as where the server has that feature. With `--skills` they have all four skills of
 * their calling as well, and the numbers that go with them: with the Q that keeps their feet where they are, or the `--former` one.
 *
 * node scripts/verify/world-duels.mjs [--games=1200] [--gaps=400] [--jobs=8] [--seed=0] [--strict] [--edge] [--falls] [--skills [--former]] */
import { strict as assert } from 'node:assert';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const pairs = [
    ['fist', 'sword'],
    ['seal', 'sword'],
    ['fist', 'seal'],
  ],
  callings = ['fist', 'sword', 'seal'],
  levels = ['new', 'used', 'good'],
  gaps = [5, 10, 20],
  /** Matches at each pair of distances before it is known which of them matter, and in one errand of a process. */
  trial = 40,
  errand = 20,
  /** Where somebody who gives no ground can dash. */
  dashes = [undefined, 'away', 'aside', 'past'];

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ chance, dice, distances, fight, hands, uneven, value }, { numbers, withArts }, { craftsmen }] = await Promise.all(
  ['/tests/world/duels.ts', '/src/world/bouts.ts', '/src/world/callings.ts'].map((file) => loader.ssrLoadModule(file)),
).finally(() => loader.close());

/** So much more Lực chiến than a new fighter, half of it in health and half in the blow. */
const stronger = (calling, percent, arts, still) => {
  const each = Math.sqrt(1 + percent / 100),
    n = numbers(calling, { max: craftsmen[calling].health * each, power: 100 * each, tempo: 100 });
  return arts ? withArts(n, calling, still) : n;
};
/** A few matches at one pair of distances. The first is stronger by `gap`, and every other time they change places. */
function play({ pair, level, gap, falls, arts, still, cell, from, to }) {
  const sides = [Math.floor(cell / 3), cell % 3].map((keeps, i) => ({
      calling: pair[i],
      hand: { ...hands[level], keeps: distances[keeps], varies: uneven },
      numbers: stronger(pair[i], i ? 0 : gap, arts, still),
      falls,
      arts,
      still,
    })),
    sum = { games: to - from, by: 0, squares: 0, wins: 0, seconds: 0 };
  for (let k = from; k < to; k++) {
    const turned = k % 2 === 1,
      match = fight(turned ? [sides[1], sides[0]] : sides, 7919 * (9 * k + cell) + 1),
      by = turned ? -match.by : match.by;
    sum.by += by;
    sum.squares += by * by;
    sum.wins += by > 0 ? 1 : by ? 0 : 0.5;
    sum.seconds += match.seconds;
  }
  return sum;
}

/** The same for one who gives no ground. How near both like to be is chance here. */
function stand({ pair, level, falls, arts, still, stays, dash, from, to }) {
  const sum = { games: to - from, by: 0, squares: 0 };
  for (let k = from; k < to; k++) {
    const hand = { ...hands[level], keeps: distances[Math.floor(3 * dice(k)())], varies: uneven },
      [mine, theirs] = pair.map((calling) => ({ calling, hand, numbers: stronger(calling, 0, arts, still), falls, arts, still })),
      { by } = fight([{ ...mine, ...(stays !== 'no' && { stays, dashes: dash }) }, theirs], 7919 * k + 13);
    sum.by += by;
    sum.squares += by * by;
  }
  return sum;
}

if (process.send) {
  process.on('message', (job) => process.send((job.stays ? stand : play)(job)));
  process.send('ready');
} else {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '1200' },
      gaps: { type: 'string', default: '400' },
      seed: { type: 'string', default: '0' },
      strict: { type: 'boolean', default: false },
      edge: { type: 'boolean', default: false },
      falls: { type: 'boolean', default: false },
      skills: { type: 'boolean', default: false },
      former: { type: 'boolean', default: false },
      jobs: { type: 'string', default: String(Math.max(1, Math.min(10, availableParallelism() - 2))) },
    },
  });
  const [games, tries, jobs, seed] = [values.games, values.gaps, values.jobs, values.seed].map(Number);
  assert([games, tries, jobs].every((n) => Number.isSafeInteger(n) && n > 0) && Math.min(games, tries) > 9 * trial && Number.isSafeInteger(seed));

  const open = [],
    idle = [];
  const share = () => {
    while (idle.length && open.length) {
      const child = idle.pop(),
        { job, done } = open.shift();
      child.done = done;
      child.send(job);
    }
  };
  const children = Array.from({ length: jobs }, () => {
    const child = fork(fileURLToPath(import.meta.url), { cwd: process.cwd() });
    child.on('message', (sum) => {
      child.done?.(sum);
      child.done = undefined;
      idle.push(child);
      share();
    });
    child.on('exit', (code) => {
      if (code) throw Error('A process of the measurement has stopped');
    });
    return child;
  });
  const { skills: arts } = values,
    still = arts && !values.former,
    falls = values.falls || arts;
  const run = (job) =>
    new Promise((done) => {
      open.push({ job: { ...job, falls, arts, still }, done });
      share();
    });

  /** How often the first wins when both choose their distance well. Most pairs of distances are then hardly ever fought at,
   * so after a trial the matches go to those that are. */
  async function measure(set, total) {
    const cells = distances.flatMap(() => distances.map(() => ({ games: 0, by: 0, squares: 0, wins: 0, seconds: 0 })));
    const more = (plan) =>
      Promise.all(
        plan.flatMap((n, cell) => {
          const begin = seed + cells[cell].games;
          return Array.from({ length: Math.ceil(n / errand) }, async (_, i) => {
            const sum = await run({ ...set, cell, from: begin + i * errand, to: begin + Math.min(n, (i + 1) * errand) });
            for (const k of Object.keys(sum)) cells[cell][k] += sum[k];
          });
        }),
      );
    const solve = () => {
      const odds = cells.map((c) => chance(c.by, c.squares, c.games)),
        { value: sure, mine, theirs } = value(distances.map((_, i) => odds.slice(3 * i, 3 * i + 3)));
      return { sure, often: cells.map((_, cell) => mine[Math.floor(cell / 3)] * theirs[cell % 3]) };
    };
    await more(cells.map(() => trial));
    const left = total - 9 * trial;
    for (const part of [0.3, 0.7]) {
      const { often } = solve();
      await more(often.map((w) => Math.round(left * part * (0.85 * w + 0.15 / 9))));
    }
    const { sure, often } = solve(),
      mean = (what) => cells.reduce((s, c, i) => s + (often[i] * c[what]) / c.games, 0);
    return { ...set, sure, wins: mean('wins'), seconds: mean('seconds') };
  }

  const begun = Date.now(),
    percent = (x) => (100 * x).toFixed(0).padStart(3) + '%';
  if (values.edge) {
    const often = async (set) => {
      const sums = await Promise.all(
        Array.from({ length: Math.ceil(games / errand) }, (_, i) =>
          run({ ...set, from: seed + i * errand, to: seed + Math.min(games, (i + 1) * errand) }),
        ),
      );
      const [by, squares, n] = ['by', 'squares', 'games'].map((k) => sums.reduce((s, one) => s + one[k], 0));
      return chance(by, squares, n);
    };
    const rows = await Promise.all(
      callings.flatMap((a) =>
        callings.flatMap((b) =>
          levels.map(async (level) => {
            const [[plain], edge, line, open] = await Promise.all(
              ['no', 'edge', 'line', 'open'].map((stays) =>
                Promise.all((stays === 'no' ? [undefined] : dashes).map((dash) => often({ pair: [a, b], level, stays, dash }))),
              ),
            );
            return { a, b, level, plain, edge, line, open, more: Math.max(...edge) - Math.max(plain, ...line, ...open) };
          }),
        ),
      ),
    );
    for (const child of children) child.kill();
    console.log('How often somebody wins who plays as always, leans on the edge, on a line in the open, or stands still there (' + games + ' matches each)');
    console.log('Dashes as always, away, aside, past the other one. Last: how much more the best at the edge wins than the best of the others.');
    for (const r of rows)
      console.log('  ' + (r.a + ' against ' + r.b + ', ' + r.level).padEnd(28) + percent(r.plain) + '   |' + [r.edge, r.line, r.open].map((cells) => cells.map(percent).join(' ')).join('   |') + '   ' + (r.more > 0 ? '+' : '') + (100 * r.more).toFixed(1));
    console.log(((Date.now() - begun) / 1000).toFixed(0) + ' s with ' + jobs + ' processes');
    process.exit(values.strict && rows.some((r) => r.more > 0.05) ? 1 : 0);
  }
  const [even, uphill] = await Promise.all([
    Promise.all(pairs.flatMap((pair) => levels.map((level) => measure({ pair, level, gap: 0 }, games)))),
    Promise.all(gaps.flatMap((gap) => callings.flatMap((c) => levels.map((level) => measure({ pair: [c, c], level, gap }, tries))))),
  ]);
  for (const child of children) child.kill();

  const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  console.log('Equal strength: how often the first wins, and how long it takes (' + games + ' matches each)');
  console.log(' '.repeat(22) + levels.map((l) => l.padStart(5)).join('') + '   seconds');
  for (const pair of pairs) {
    const row = even.filter((e) => e.pair === pair);
    console.log('  ' + pair.join(' against ').padEnd(20) + row.map((e) => percent(e.sure).padStart(5)).join('') + '   ' + row.map((e) => e.seconds.toFixed(0).padStart(3)).join(' '));
  }
  console.log('More Lực chiến against the same calling: how often the weaker one wins (' + tries + ' matches each)');
  for (const gap of gaps) {
    const rows = uphill.filter((e) => e.gap === gap);
    for (const c of callings)
      console.log('  ' + (gap + '% ' + c).padEnd(20) + rows.filter((e) => e.pair[0] === c).map((e) => percent(1 - e.wins).padStart(5)).join(''));
    console.log('  ' + (gap + '% together').padEnd(20) + percent(1 - average(rows.map((e) => e.wins))).padStart(5));
  }
  console.log(((Date.now() - begun) / 1000).toFixed(0) + ' s with ' + jobs + ' processes');
  const off = even.filter((e) => Math.abs(e.sure - 0.5) > 0.05);
  console.log('Outside 45 to 55 of a hundred: ' + (off.map((e) => e.pair.join(' against ') + ', ' + e.level + percent(e.sure)).join('; ') || 'none'));
  if (values.strict) assert.equal(off.length, 0, 'Not even enough');
}
