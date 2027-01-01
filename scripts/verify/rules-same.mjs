/**
 * Whether runs that were written down with the rules of another version come to the same with those of this one, state for
 * state. Only then may the name of that version go into src/storage/compat.ts, and what is saved goes on working.
 *
 * The other version is a checkout of its own, usually of what is live, with its packages installed and `pnpm build` done.
 * A bot plays with its rules, a quarter of an hour of play in about ten seconds. Two or three shards side by side are faster.
 *
 *   node scripts/verify/rules-same.mjs <other checkout> [runs=12] [seconds=480] [shard=0] [shards=1] [fields that are new, with commas] [calling=sword] [vows, with commas]
 */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [there, runs = '12', seconds = '480', shard = '0', shards = '1', fields = '', calling = 'sword', sworn = ''] = process.argv.slice(2);
if (!there) throw new Error('Pass the path of a checkout of the other version');
const here = realpathSync(process.cwd()), other = realpathSync(there);
/** States are compared this often, in ticks. */
const EVERY = 120;
const SKILLS = [{ reaction: 0.42, awareness: 0.45 }, { reaction: 0.26, awareness: 0.8 }, { reaction: 0.1, awareness: 1 }];

async function open(root) {
  const loader = await createServer({
    root, configFile: false, logLevel: 'error',
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  const modules = await Promise.all(['src/game/tape', 'src/game/sim', 'src/game/config', 'tests/bot'].map((file) => loader.ssrLoadModule(`/${file}.ts`)));
  const file = `${root}/dist/rules.js`;
  const name = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
  return { loader, name, ...Object.assign({}, ...modules), ...(await import(pathToFileURL(file).href)) };
}

const since = new Set(fields.split(',').filter(Boolean));
const written = (state) =>
  JSON.stringify(state, (key, value) => {
    if (since.has(key)) return undefined;
    if (value instanceof Map || value instanceof Set) return [...value];
    return typeof value === 'number' && !Number.isFinite(value) ? String(value) : value;
  });

const [was, is] = await Promise.all([open(other), open(here)]);
let ticks = 0, states = 0, played = 0, farthest = 0;
try {
  // A pre-expansion local recording is opened exactly as the journal opens it.
  // New tickets still exercise the unmodified production rules bundle below.
  const { pondRoute } = await is.loader.ssrLoadModule('/src/storage/compat.ts');
  const { outcomeOf } = await is.loader.ssrLoadModule('/src/game/replay.ts');
  const route = pondRoute(was.name);
  for (let run = Number(shard); run < Number(runs); run += Number(shards)) {
    const seed = 9000 + run * 37, sim = was.recorded(was.createSim()), bot = calling === 'sword' ? new was.Bot(seed, SKILLS[run % 3]) : was.botFor(calling, seed, SKILLS[run % 3]), then = [];
    sim.state.player.autoSlash = run % 4 !== 3;
    sim.startRun({ seed, biome: was.BIOME_ORDER[run % was.BIOME_ORDER.length], arms: was.ARMS_ORDER[run % was.ARMS_ORDER.length], calling, vows: sworn.split(',').filter(Boolean) });
    for (let i = 1; i <= Number(seconds) * 60 && sim.state.phase === 'playing'; i++, ticks++) {
      const input = bot.decide(sim.state);
      sim.step({ ...input, preciseDash: input.dash && i % 2 === 0 });
      sim.drainEvents();
      if (i % EVERY === 0) then.push(written(sim.state));
    }
    const tape = sim.snapshotTape(), again = is.createSim(), next = is.openTape(again, tape, seed, undefined, route);
    for (let i = 1; next(); i++) {
      again.drainEvents();
      if (i % EVERY) continue;
      if (written(again.state) !== then[i / EVERY - 1]) throw new Error(`Run ${run} is another one by tick ${i}`);
      states++;
    }
    if (written(again.state) !== written(sim.state)) throw new Error(`Run ${run} ends otherwise`);
    farthest = Math.max(farthest, sim.state.wave.number);
    const a = written(was.replay(tape, seed, 216_000));
    const b = written(route ? outcomeOf(again.state) : is.replay(tape, seed, 216_000));
    if (a !== b) throw new Error(`Run ${run} comes to ${a} and to ${b}`);
    played++;
  }
  console.log(`${was.name} and ${is.name}: ${played} runs of the ${calling}, ${ticks} ticks, ${states} states, ${route ?? 'current'} through floor ${farthest}, all the same`);
} finally {
  await Promise.all([was.loader.close(), is.loader.close()]);
}
