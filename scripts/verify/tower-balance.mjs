/**
 * How far the bots of the three callings get in the Tower with the same seeds, at three grades of skill. The middle floors of a grade
 * may lie 10 % apart.
 *
 * With `--gifts` it asks what each gift is worth instead: as many runs for each of them, in which the bot takes it whenever it is
 * there. Of all these runs together the better half may not be out of reach of those who go for one of them, or theirs alone.
 *
 *   node scripts/verify/tower-balance.mjs --runs=96 [--from=700] [--grades=0,1,2] [--callings=sword,fist,seal] [--jobs=4]
 *     [--gifts] [--more] [--vows] [--pond] [--recorded] [--record=climbs.jsonl] [--set=fist.strength=24,seal.force.gains=0.12]
 *
 * The default follows the normal Tower entry. `--workshops` still means this same course.
 * `--pond` runs the old course as a control. `--vows` compares against the pond because the sworn route has not changed.
 *
 * With `--vows` it asks what Tầng Kiếp costs: as many runs under each of its rules alone, under each two of them and under all three,
 * beside those without any. The middle floor has to fall with every rule more, and may not fall under the fifth.
 *
 * `--set` plays with other numbers in the tables of the two callings and in `gifts` and `sworn` of the config, to try some out before they are
 * written down. 128 runs of each calling at each grade take five to ten minutes in four processes, and with them a middle is good to
 * about one floor in twenty.
 */
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

/** Those of rules-same.mjs. */
const GRADES = [
  ['a beginner', { reaction: 0.42, awareness: 0.45 }],
  ['a sensible player', { reaction: 0.26, awareness: 0.8 }],
  ['an expert', { reaction: 0.1, awareness: 1 }],
];
const MOST_APART = 0.1;
/** So many of the runs with one gift may end in the better half of all of them, where half would if it made no difference. */
const BETTER = [0.2, 0.8];
const VOWS = [[], ['soulless'], ['frail'], ['hunted'], ['soulless', 'frail'], ['soulless', 'hunted'], ['frail', 'hunted'], ['soulless', 'frail', 'hunted']];
const LOWEST_SWORN = 5;

/** One run after the other, as they are handed out. */
async function play() {
  const { file, changes, pondOnly, recorded, record } = workerData;
  globalThis.__TUNED__ = changes;
  const { playRun, BIOME_ORDER } = await import(pathToFileURL(file).href);
  parentPort.on('message', ({ calling, grade, seed, favourite, vows }) => {
    const seen = { damage: {}, hurt: {}, acts: {}, fell: {}, forces: {}, visited: {}, used: {}, offered: {}, borrowed: {} };
    const stages = [];
    let lastSite = 'pond';
    let floor = 0, used = false, offered = false;
    let last = '';
    const count = (table, key, more = 1) => (table[key] = (table[key] ?? 0) + more);
    const { wave, seconds, died, bossTimes, zoneTimes } = playRun({
      pondOnly, recorded,
      seed, calling, favourite, vows, skill: GRADES[grade][1], biome: BIOME_ORDER[seed % BIOME_ORDER.length], maxSeconds: 5400, inspect: false,
      onTick({ state }, events) {
        const scene = state.workshop;
        if (record) {
          const first = state.wave.number - (state.wave.number - 1) % 5;
          let stage = stages.at(-1);
          if (!stage || first !== stage.first) {
            stage = { first, site: scene?.site ?? 'pond', at: state.time, hurt: {}, clear: null };
            stages.push(stage);
          }
          for (const e of events) {
            if (e.type === 'bossDefeated') stage.clear = state.time - stage.at;
            if (e.type === 'playerHit') {
              lastSite = stage.site;
              count(stage.hurt, e.workshopMove ?? e.by, e.damage);
            }
          }
        }
        if (scene?.site && (state.wave.phase === 'fighting' || state.wave.phase === 'boss')) {
          if (floor !== state.wave.number) {
            floor = state.wave.number;
            used = offered = false;
            count(seen.visited, scene.site);
          }
          if (!used && scene.successes) {
            count(seen.used, scene.site);
            used = true;
          }
          if (!offered && scene.seal) {
            count(seen.offered, scene.site);
            offered = true;
            // This worker counts marks visible for at least one tick. The kiln flashes the stamp
            // and the new shield on the same tick, so sampling only the final effect loses that use.
            const mark = scene.seal;
            let effect = scene.effect;
            Object.defineProperty(scene, 'effect', {
              configurable: true,
              enumerable: true,
              get: () => effect,
              set(next) {
                effect = next;
                if (next?.type === 'stamp' && next.x === mark.x && next.z === mark.z && scene.borrow === 'spent') {
                  count(seen.borrowed, scene.site);
                  Object.defineProperty(scene, 'effect', { value: next, writable: true, configurable: true, enumerable: true });
                }
              },
            });
          }
        }
        if (state.wave.number % 10 === 0) seen.forces[state.wave.number] ??= (state.fist ?? state.seal)?.force ?? 0;
        for (const event of events) {
          if (event.type === 'hit') count(seen.damage, event.source, event.damage);
          else if (event.type === 'playerHit') count(seen.hurt, (last = event.workshopMove ?? event.by), event.damage);
          else if (event.type === 'act' && event.stage === 0) count(seen.acts, event.skill);
        }
      },
    });
    if (died) count(seen.fell, last);
    parentPort.postMessage({ calling, grade, seed, favourite, vows, wave, seconds, died, bossTimes, zoneTimes, ...seen, ...(record && { stages, fellAt: died ? lastSite : null }) });
  });
}

async function bundle(folder) {
  const { build } = await import('vite');
  const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/');
  const entry = '\0balance', tables = { 'src/game/fistTable.ts': 'FIST', 'src/game/sealTable.ts': 'SEAL', 'src/game/config.ts': 'GIFTS SWORN' };
  const tuned = {
    name: 'tuned',
    enforce: 'pre',
    resolveId: (id) => (id === entry ? id : undefined),
    load: (id) => (id === entry ? `export { playRun } from '${root}tests/bot.ts'; export { BIOME_ORDER } from '${root}src/game/config.ts'; export { CALLINGS } from '${root}src/game/callings/index.ts';` : undefined),
    transform(code, id) {
      const names = Object.entries(tables).find(([path]) => id.replaceAll('\\', '/').endsWith(path))?.[1];
      if (!names) return;
      // Before anybody has read the table.
      return code + names.split(' ').map((name) => `
for (const [path, value] of (globalThis as any).__TUNED__ ?? []) {
  const [table, ...keys] = path.split('.');
  if (table.toUpperCase() !== '${name}') continue;
  const last = keys.pop();
  let at: any = ${name};
  for (const key of keys) at = at?.[key];
  if (typeof at?.[last] !== 'number') throw new Error('There is no number at ' + path);
  at[last] = value;
}`).join('');
    },
  };
  await build({
    root, configFile: false, logLevel: 'error', plugins: [tuned],
    build: { ssr: true, outDir: folder, minify: false, target: 'node20', rolldownOptions: { input: { balance: entry }, output: { entryFileNames: 'balance.mjs' } } },
  });
  return join(folder, 'balance.mjs');
}

const sorted = (list) => [...list].sort((a, b) => a - b);
/** Between the two in the middle, if there are two. */
const middle = (list) => {
  const all = sorted(list), half = all.length >> 1;
  return all.length % 2 ? all[half] : (all[half - 1] + all[half]) / 2;
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const added = (runs, key) => {
  const all = {};
  for (const run of runs) for (const [name, n] of Object.entries(run[key])) all[name] = (all[name] ?? 0) + n;
  return all;
};
const shares = (table, most = 8) => {
  const whole = mean(Object.values(table)) * Object.keys(table).length;
  return Object.entries(table).sort((a, b) => b[1] - a[1]).slice(0, most).map(([name, n]) => `${name} ${((100 * n) / whole).toFixed(0)}`).join(', ');
};

async function main() {
  const { values } = parseArgs({
    options: {
      runs: { type: 'string', default: '32' },
      from: { type: 'string', default: '700' },
      grades: { type: 'string', default: '0,1,2' },
      callings: { type: 'string', default: 'sword,fist,seal' },
      jobs: { type: 'string', default: '4' },
      gifts: { type: 'boolean' },
      more: { type: 'boolean' },
      vows: { type: 'boolean' },
      workshops: { type: 'boolean' },
      pond: { type: 'boolean' },
      recorded: { type: 'boolean' },
      record: { type: 'string' },
      set: { type: 'string', default: '' },
    },
  });
  if (values.workshops && (values.pond || values.vows)) throw Error('The workshop route is available in the regular Tower only.');
  const pondOnly = !!(values.pond || values.vows);
  const grades = values.grades.split(',').map(Number), callings = values.callings.split(',');
  const changes = values.set.split(',').filter(Boolean).map((change) => [change.split('=')[0], Number(change.split('=')[1])]);
  // New files only. A long run keeps its completed seeds even if interrupted.
  if (values.record) writeFileSync(values.record, '', { flag: 'wx' });
  const folder = mkdtempSync(join(tmpdir(), 'tower-balance-'));
  const began = performance.now();
  const runs = [];
  try {
    const file = await bundle(folder);
    const waiting = [];
    const { CALLINGS } = values.gifts ? await import(pathToFileURL(file).href) : {};
    for (let i = 0; i < Number(values.runs); i++)
      for (const grade of grades)
        for (const calling of callings) for (const favourite of values.gifts ? CALLINGS[calling].gifts : [undefined]) for (const vows of values.vows ? VOWS : [[]]) waiting.push({ calling, grade, favourite, vows, seed: Number(values.from) + i });
    await Promise.all(
      Array.from({ length: Number(values.jobs) }, () => new Promise((done, fail) => {
        const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { file, changes, pondOnly, recorded: !!values.recorded, record: !!values.record } });
        const next = () => {
          const run = waiting.shift();
          if (run) worker.postMessage(run);
          else void worker.terminate().then(done);
        };
        worker.on('message', (run) => {
          if (values.record) appendFileSync(values.record, JSON.stringify(run) + '\n');
          runs.push(run);
          next();
        });
        worker.on('error', fail);
        next();
      })),
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }

  console.log(`${values.runs} runs of each, seeds ${values.from} to ${Number(values.from) + Number(values.runs) - 1}${changes.length ? `, with ${values.set}` : ''}`);
  const faults = [];
  for (const grade of values.gifts ? grades : []) {
    for (const calling of callings) {
      const own = runs.filter((run) => run.calling === calling && run.grade === grade), line = middle(own.map(({ wave }) => wave));
      console.log(`${GRADES[grade][0]}, ${calling}: floor ${line} in the middle of all`);
      for (const gift of new Set(own.map(({ favourite }) => favourite))) {
        const waves = own.filter(({ favourite }) => favourite === gift).map(({ wave }) => wave);
        // Whoever ends on the middle floor itself counts for either half.
        const share = mean(waves.map((wave) => (wave > line ? 1 : wave === line ? 0.5 : 0)));
        console.log(`  ${gift}: floor ${middle(waves)}, ${mean(waves).toFixed(1)} on average, ${(100 * share).toFixed(0)} % in the better half`);
        if (share < BETTER[0] || share > BETTER[1]) faults.push(`${calling}, ${GRADES[grade][0]}: ${gift} puts ${(100 * share).toFixed(0)} % in the better half`);
      }
    }
  }
  for (const grade of values.vows ? grades : []) {
    for (const calling of callings) {
      const own = runs.filter((run) => run.calling === calling && run.grade === grade), middles = [];
      const report = (name, some) => {
        const waves = some.map(({ wave }) => wave), at = middle(waves), all = sorted(waves);
        console.log(`  ${name}: floor ${at} in the middle, ${mean(waves).toFixed(1)} on average, half of them between ${all[all.length >> 2]} and ${all[(3 * all.length) >> 2]}, ${(mean(some.map(({ seconds }) => seconds)) / 60).toFixed(0)} min`);
        return at;
      };
      console.log(`${GRADES[grade][0]}, ${calling}`);
      const free = report('none', own.filter(({ vows }) => vows.length === 0));
      for (const sworn of VOWS.slice(1)) {
        const at = report(sworn.join(' and '), own.filter(({ vows }) => vows.join() === sworn.join()));
        if (at >= free) faults.push(`${calling}, ${GRADES[grade][0]}: ${sworn.join(' and ')} is no harder than none`);
        if (at < LOWEST_SWORN) faults.push(`${calling}, ${GRADES[grade][0]}: ${sworn.join(' and ')} ends on floor ${at}`);
      }
      for (const n of [0, 1, 2, 3]) {
        middles.push(report(`any ${n}`, own.filter(({ vows }) => vows.length === n)));
        if (n > 0 && middles[n] >= middles[n - 1]) faults.push(`${calling}, ${GRADES[grade][0]}: ${n} rules are no harder than ${n - 1}`);
      }
    }
  }
  for (const grade of values.gifts || values.vows ? [] : grades) {
    const middles = [];
    for (const calling of callings) {
      const own = runs.filter((run) => run.calling === calling && run.grade === grade), waves = own.map(({ wave }) => wave), all = sorted(waves);
      const at = middle(waves);
      middles.push(at);
      console.log(`${GRADES[grade][0]}, ${calling}: floor ${at} in the middle, ${mean(waves).toFixed(1)} on average, half of them between ${all[all.length >> 2]} and ${all[(3 * all.length) >> 2]}, ${(mean(own.map(({ seconds }) => seconds)) / 60).toFixed(0)} min`);
      if (values.more) {
        if (!pondOnly) {
          const arrived = added(own, 'visited'), counters = added(own, 'used');
          console.log('  floors with a counter / visited', Object.entries(arrived).map(([site, n]) =>
            `${site} ${counters[site] ?? 0}/${n}`).join(', '));
          const marks = added(own, 'offered'), activated = added(own, 'borrowed');
          console.log('  visible seals used / offered', Object.entries(marks).map(([site, n]) =>
            `${site} ${activated[site] ?? 0}/${n}`).join(', '));
        }
        const times = (key) => [0, 1, 2, 3, 4].map((i) => own.flatMap((run) => run[key][i] ?? [])).filter((list) => list.length).map((list) => middle(list).toFixed(0)).join(' ');
        console.log(`  lords after ${times('zoneTimes')} s, in ${times('bossTimes')} s; damage ${shares(added(own, 'damage'))}; hurt by ${shares(added(own, 'hurt'), 6)}`);
        const floors = waves.reduce((all, wave) => ({ ...all, [wave]: (all[wave] ?? 0) + 1 }), {});
        console.log(`  felled by ${shares(added(own, 'fell'), 6)}; on floor ${Object.entries(floors).map(([floor, n]) => `${floor}${n > 1 ? '×' + n : ''}`).join(' ')}`);
        const grown = [10, 20, 30].map((floor) => own.flatMap(({ forces }) => forces[floor] ?? [])).filter((list) => list.length).map(middle);
        if (Math.max(...grown) > 0) console.log(`  stronger ${grown.join(', ')} times by floor 10, 20 and 30`);
        console.log(`  a minute ${Object.entries(added(own, 'acts')).map(([name, n]) => `${name} ${((60 * n) / mean(own.map(({ seconds }) => seconds)) / own.length).toFixed(1)}`).join(', ')}`);
      }
    }
    const apart = Math.max(...middles) / Math.min(...middles) - 1;
    console.log(`  ${(100 * apart).toFixed(1)} % apart`);
    if (apart > MOST_APART) faults.push(`the middle floors of ${GRADES[grade][0]} lie ${(100 * apart).toFixed(1)} % apart`);
  }
  console.log(`${((performance.now() - began) / 1000).toFixed(0)} s`);
  for (const fault of faults) console.error(`FAIL ${fault}`);
  process.exitCode = faults.length ? 1 : 0;
}

if (isMainThread) await main();
else await play();
