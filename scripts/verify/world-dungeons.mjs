/** Time every dungeon guardian with the live rules and compare its income with a manual hunt.
 * Offline, one thread for each calling. The bot guards on time, so a person needs longer than this. `--worn=ember,bell` puts
 * that robe and that jade on everybody and takes in all the souls. The lords of the Tower are measured for all three callings
 * and one to four people, the first two dungeons for a swordsman alone and four of them.
 * `--kinds=dragon,giant,fox` measures only these, and `--each` puts on every robe and every jade in turn, before those lords
 * and with four dice each: everybody of Quy Chân, alone and as four. The bot knows the fox among her shadows, as somebody does
 * who looks at the water. With `--blind` it guesses. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createServer } from 'vite';
import { given } from './world-sets.mjs';

const { values } = parseArgs({
  options: {
    without: { type: 'string', default: '' },
    worn: { type: 'string', default: '' },
    kinds: { type: 'string', default: '' },
    each: { type: 'boolean', default: false },
    blind: { type: 'boolean', default: false },
  },
});
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const [
  { Encounter },
  { lordRooms },
  { careful },
  { isLord, lordKinds },
  { freshHero, recipes },
  { unlock, features, requested },
  { covers, expeditions, spoils },
  { HZ, key },
  { distance, offset, toward },
  { doors },
  { relics, lords },
] = await Promise.all(
  [
    ...['/server/world/encounter.ts', '/server/world/goals.ts', '/tests/world/lordPlayer.ts', '/src/world/lords.ts'],
    ...['build', 'journey', 'runs', 'protocol', 'shore', 'progression', 'relics'].map((f) => '/src/world/' + f + '.ts'),
  ].map((f) => loader.ssrLoadModule(f)),
).finally(() => loader.close());

const on = given({ features, requested }).filter((f) => !values.without.split(',').includes(f));
const asked = values.worn.split(',').filter(Boolean);
assert(asked.every((id) => Object.hasOwn(relics, id)), 'No such robe or jade');
const only = values.kinds.split(',').filter(Boolean);
assert(only.every((kind) => Object.hasOwn(expeditions, kind)), 'No such dungeon');
const kinds = Object.keys(expeditions).filter(
  (kind) => (on.includes('lords') || !isLord(kind)) && (only.length ? only.includes(kind) : !values.each || isLord(kind)),
);
const everyLord = Array.from({ length: lords }, (_, n) => n);
function clothe(h, worn) {
  if (!worn.length) return h;
  Object.assign(h.journey.relics, { won: everyLord, taken: everyLord, own: worn.filter((id) => relics[id].lord === undefined) });
  for (const id of worn) h.presets[0][relics[id].place] = id;
  return h;
}

// Fastest solo route in docs/mmorpg/playtest.md, in tu vi per hour. A dungeon may pay at most ten percent more.
const route = 1020;
const limit = route * 1.1;
// Menu, ready check and the walk back to the dummy or the boat between two guardians.
const pause = 8;

function hero(calling, mature, worn) {
  const h = freshHero('An', calling);
  unlock(h, on, 0);
  h.quests.push('warden', 'lake', 'kiln', 'palace', ...lordKinds);
  if (!mature) return clothe(h, worn);
  h.xp = 108000;
  h.rootKnown = true;
  h.owned = Object.keys(recipes);
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
  unlock(h, on, 0);
  h.journey.book.passed = doors.length;
  for (const item of h.journey.bench.items) item.level = 9;
  return clothe(h, worn);
}
/** A place beside the goal without a sign of the bell and without its fire, the nearest one first. */
const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
function footing(ground, p, goal, beside, t) {
  const hot = (q) => ground.some((g) => g.blow && (t < g.lands || g.kind === 'fire') && covers(g, q, 0.3)),
    d = distance(p, goal);
  if (!hot(p) && (d <= beside + 0.1 || !hot(offset(goal, toward(goal, p), beside))))
    return d > beside + 0.1 ? goal : undefined;
  const spots = turns.map((turn) => offset(goal, toward(goal, p) + turn, beside));
  return spots.find((q) => !hot(q)) ?? (hot(p) ? offset(p, toward(goal, p), 3) : undefined);
}
/** The same careful player as in the tests, before a lord of the Tower. */
function duel(kind, { calling, mature, hard, size, seed, worn }) {
  const members = Array.from({ length: size }, (_, i) => 'p' + i),
    room = new lordRooms[kind]({ id: 'measure', v: 1, kind, step: 0, hard, seed, members, expires: Infinity }, 0),
    z = room.zone,
    people = members.map((id, i) => z.join(id, hero(calling, mature, worn), room.door(i)));
  while (!room.won && z.t < room.deadline && people.some((p) => !p.dead)) {
    for (const p of people)
      if (!p.dead) {
        p.lastInput = z.t;
        p.input = careful(room, p, { blind: values.blind });
      }
    z.step();
    z.events.length = 0;
  }
  if (room.won) assert.equal(room.earned().length, size, kind + ' left somebody unpaid');
  return { won: room.won, seconds: z.t / HZ, down: people.filter((p) => p.dead).length };
}
function fight(kind, step, { calling, mature, hard, size, seed, worn }) {
  const members = Array.from({ length: size }, (_, i) => 'p' + i);
  const room = new Encounter({ id: 'measure', v: 1, kind, step, hard, seed, members, expires: Infinity }, 0);
  const z = room.zone;
  const people = members.map((id, i) => z.join(id, hero(calling, mature, worn), { x: i - (size - 1) / 2, z: 33 }));
  while (!room.won && z.t < room.deadline && people.some((p) => !p.dead)) {
    const v = room.view();
    for (const [i, p] of people.entries()) {
      if (p.dead) continue;
      p.lastInput = z.t;
      const alive = room.enemies.filter((e) => e.hp > 0);
      const boss = alive.find((e) => v.hint.includes(e.name)) ?? alive[0];
      let to = boss;
      if (v.shield) {
        const next = v.marks.filter((m) => !m.done);
        if (next.length) to = next[room.fight === 'shade' || room.fight === 'twins' ? i % next.length : 0];
        if (v.choice) room.choose(p, 'boat');
      }
      const way = footing(v.ground ?? [], p, to, to === boss ? 1.7 : 0.35, z.t),
        running = !!way && distance(p, way) > 0.1,
        d = running && distance(p, way);
      const guard = room.enemies.some((m) => m.warn > z.t && m.warn - z.t <= 6);
      const strike = room.fight === 'ferryman' && v.shield && v.hint.startsWith('Chuông sáng') && !running;
      p.input = {
        x: running ? (way.x - p.x) / d : 0,
        z: running ? (way.z - p.z) / d : 0,
        keys: guard || strike ? key.slash : !v.shield && z.t >= p.cast ? key.cast : 0,
      };
    }
    z.step();
  }
  // Everybody here worked from the first shield to the last blow, so nobody may miss the reward.
  if (room.won) assert.equal(room.earned().length, size, kind + ' ' + step + ' left somebody unpaid');
  return { won: room.won, seconds: z.t / HZ, down: people.filter((p) => p.dead).length };
}

/** Everything asked for of one calling. */
function measure(calling) {
  const rows = [],
    sets = values.each ? Object.keys(relics).map((id) => [id]) : [asked];
  for (const kind of kinds)
    for (const worn of sets)
      for (const hard of [false, true])
        for (const mature of values.each ? [true] : [false, true])
          for (const size of isLord(kind) && !values.each ? [1, 2, 3, 4] : [1, 4]) {
            if (!isLord(kind) && calling !== 'sword') continue;
            const { fights } = expeditions[kind],
              how = { calling, mature, hard, size, worn };
            const bosses = fights.map((_, step) => {
              const tries = [1, 2, 3, 4].map((seed) => (isLord(kind) ? duel(kind, { ...how, seed }) : fight(kind, step, { ...how, seed })));
              const seconds = tries.map((t) => t.seconds).sort((a, b) => a - b);
              return { won: tries.filter((t) => t.won).length, seconds: Math.round((seconds[1] + seconds[2]) / 2) };
            });
            const time = bosses.reduce((n, b) => n + b.seconds + pause, 0);
            const pay = fights.map((_, step) => spoils(kind, step, hard)),
              sum = (what) => pay.reduce((n, p) => n + p[what], 0);
            rows.push({
              ...{ kind, calling, worn: worn.join('+'), hard, build: mature ? 'mature' : 'starter', size },
              seconds: bosses.map((b) => b.seconds).join(' '),
              // Somebody who gives the checkpoint up, or only ever helps, repeats one guardian and never the others.
              each: bosses.map((b, i) => Math.round((pay[i].xp * 3600) / (b.seconds + pause))),
              won: bosses.map((b) => b.won + '/4').join(' '),
              xpHour: Math.round((sum('xp') * 3600) / time),
              ashHour: Math.round((sum('ash') * 3600) / time),
            });
          }
  return rows;
}

if (!isMainThread) parentPort.postMessage(measure(workerData));
else {
  const parts = await Promise.all(
    (kinds.some(isLord) ? ['sword', 'fist', 'seal'] : ['sword']).map(
      (calling) =>
        new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: calling, argv: process.argv.slice(2) });
          w.once('message', resolve);
          w.once('error', reject);
        }),
    ),
  );
  const rows = parts.flat().sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
  console.table(rows);
  mkdirSync('artifacts/world-play', { recursive: true });
  writeFileSync('artifacts/world-play/dungeons.json', JSON.stringify({ route, pause, rows }, null, 1));
  const says = (r) => [r.kind, r.hard ? 'hard' : 'story', r.calling, r.worn, r.build, r.size].filter(Boolean).join(' ');
  for (const r of rows) for (const xp of [r.xpHour, ...r.each]) assert(xp <= limit, says(r) + ' ' + xp + ' > ' + limit);
  for (const r of rows.filter((r) => r.size === 1)) assert(!/0\/4/.test(r.won), says(r) + ' cannot be finished');
  for (const kind of kinds) {
    const best = rows.filter((r) => r.kind === kind).sort((a, b) => Math.max(b.xpHour, ...b.each) - Math.max(a.xpHour, ...a.each))[0];
    console.log(kind, 'pays at most', Math.max(best.xpHour, ...best.each), 'an hour:', says(best));
  }
  const most = Math.max(...rows.flatMap((r) => [r.xpHour, ...r.each]));
  console.log('Dungeon income stays within ten percent of the fastest hunt · at most', most, 'of', limit, asked.join(' and '));
}
