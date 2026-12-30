/** How many hunts one process carries. It starts the region of the built server as the gateway does, fills it with hunts of
 * the highest grade that are fought all the time, and reads the numbers the region reports of itself. Real clock, no
 * database and no sockets. Needs `pnpm build:world`. `--rooms=8,16,24` sets the steps, `--size=4` the party in each of
 * them, `--field=4` how many hunt outside meanwhile and `--seconds=30` how long each step is read. `--behind=fox` fills it
 * with the hard rooms of that door instead, and `--behind=palace` with those of the first stage there. */
import { strict as assert } from 'node:assert';
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { constants, cpus, setPriority } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { drive, radius, read } from './world-bots.mjs';

const { values } = parseArgs({
  options: {
    rooms: { type: 'string', default: '12,24,48' },
    size: { type: 'string', default: '4' },
    field: { type: 'string', default: '4' },
    seconds: { type: 'string', default: '10' },
    bundle: { type: 'string', default: 'artifacts/world/main.mjs' },
    behind: { type: 'string', default: 'hunt' },
  },
});
const size = Number(values.size),
  field = Number(values.field),
  seconds = Number(values.seconds);
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ freshHero }, { unlock, features }, { decodeFrame }, { distance, camps, origin }, { key }, { doors }, { huntLimit }, { expeditions }, { isLord, lordKinds }, { hands }] = await Promise.all(
  [
    ...['build', 'journey', 'wire', 'shore', 'protocol', 'progression', 'hunts', 'runs', 'lords'].map((f) => '/src/world/' + f + '.ts'),
    '/tests/world/lordPlayer.ts',
  ].map((f) => loader.ssrLoadModule(f)),
).finally(() => loader.close());

const { behind } = values;
assert(behind === 'hunt' || Object.hasOwn(expeditions, behind), 'No such door');

/** Nobody falls, so that no room rests: the health is that of a crowd, and everything else is somebody of Minh Tâm. */
function hero(i) {
  const h = freshHero('Tải ' + i, ['sword', 'fist', 'seal'][i % 3]);
  unlock(h, [...features], 0);
  h.xp = 40000;
  h.forge = 8;
  h.journey.book.passed = doors.length - 1;
  h.quests.push('warden', 'lake', 'kiln', 'palace', ...lordKinds);
  return h;
}
function fight(bot) {
  const me = bot.mePose,
    f = bot.frame,
    run = f?.run;
  if (!me || !run) return;
  if (run.lord) {
    const [lord] = [...bot.slots.values()].filter((p) => isLord(p.kind)).sort((a, b) => a.id.slice(1) - b.id.slice(1));
    if (lord) bot.send({ op: 'input', data: hands(run.lord, lord, me, f.tick + 3, f.cast <= 0) });
    return;
  }
  const foes = [...bot.slots.values()]
    .filter((p) => p.kind !== 'ronin' && p.hp && distance(p, me) < 24)
    .sort((a, b) => distance(a, me) - distance(b, me));
  const mark = (run.phase === 'fight' || run.shield) && run.marks.find((m) => !m.done),
    to = mark || foes[0] || run.goal || me,
    point = radius(to, bot.turn, mark ? 1 : 1.8),
    d = Math.max(0.1, distance(me, point)),
    warned = foes.some((p) => p.warn >= f.tick && p.warn - f.tick < 9);
  bot.send({
    op: 'input',
    data: { x: d > 0.4 ? (point.x - me.x) / d : 0, z: d > 0.4 ? (point.z - me.z) / d : 0, keys: warned ? key.slash : f.cast ? 0 : key.cast },
  });
}
async function carry(rooms) {
  const people = rooms * size + field,
    child = fork(values.bundle, ['--region', 'shore'], {
      env: { NODE_ENV: 'production' },
      execArgv: [],
      serialization: 'advanced',
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    }),
    bots = new Map(),
    stats = [];
  // On a machine that is busy with other things, their work would count as that of the region.
  setPriority(child.pid, constants.priority.PRIORITY_HIGH);
  let bytes = 0,
    inside = 0,
    reads = 0;
  const say = (m) => child.connected && child.send(m);
  const gone = new Promise((_, no) => child.on('exit', (code) => no(Error('The region stopped with ' + code))));
  gone.catch(() => {});
  const ready = new Promise((yes) =>
    child.on('message', (m) => {
      if (m.op === 'ready') yes();
      else if (m.op === 'metrics') stats.push(m.stats);
      else if (m.op === 'persist' && m.blocking) say({ op: 'settled' });
      else if (m.op === 'frames')
        for (const u of m.updates) {
          const bot = bots.get(u.id);
          if (!bot || !u.payload) continue;
          bytes += u.payload.length;
          const f = typeof u.payload === 'string' ? JSON.parse(u.payload) : decodeFrame(u.payload);
          read(bot, f);
          bot.frame = f;
        }
    }),
  );
  say({ op: 'boot', boot: { area: 'shore', saved: null, limit: people, hunts: rooms } });
  await Promise.race([ready, gone]);
  const seats = Array.from({ length: people }, (_, i) => ({
    id: 'p' + i,
    hero: hero(i),
    receipt: '',
    place: { area: 'shore', ...origin, face: 0, hp: 9999, owner: 1 },
    epoch: 'e' + i,
    connected: true,
  }));
  let seq = 0;
  for (const [i, s] of seats.entries())
    bots.set(s.id, {
      ...{ me: s.id, slots: new Map(), hits: 0, combat: 0, turn: i * 2.4, camp: i % camps.length },
      send: ({ data }) => say({ op: 'input', id: s.id, seq: ++seq, data }),
      act: (arg, party) =>
        say({ op: 'action', id: s.id, party, request: { op: 'action', epoch: s.epoch, seq: ++seq, version: 0, id: 'r' + seq, arg } }),
    });
  say({ op: 'join', seats });
  const parties = Array.from({ length: rooms }, (_, i) => seats.slice(i * size, (i + 1) * size).map((s) => s.id));
  const outside = seats.slice(rooms * size).map((s) => bots.get(s.id));
  const drives = setInterval(() => {
    for (const ids of parties) for (const id of ids) fight(bots.get(id));
    inside += parties.filter((ids) => bots.get(ids[0]).frame?.run).length;
    reads++;
    outside.forEach((bot, i) => drive(bot, i, 'field'));
  }, 50);
  // Whoever has come home, by winning or falling, goes again at once.
  const again = setInterval(() => {
    for (const ids of parties) {
      const [head, ...others] = ids.map((id) => bots.get(id));
      if ([head, ...others].some((b) => !b.frame || b.frame.run || b.frame.combat || b.frame.dead)) continue;
      if (!head.frame.lobby) head.act(`run:${behind}:${behind === 'hunt' ? 2 : 1}:` + (size > 1 ? 'party' : 'solo') + (behind === 'hunt' ? '' : ':blade:vi'), ids);
      else for (const b of [head, ...others]) b.act('run:ready');
    }
  }, 400);
  try {
    await Promise.race([wait(4000 + size * 500), gone]);
    stats.length = 0;
    bytes = inside = reads = 0;
    await Promise.race([wait(seconds * 1000), gone]);
    assert(stats.length, 'No numbers');
    assert(inside / reads > rooms / 2, 'Most of the rooms stood empty: ' + (inside / reads).toFixed(1) + ' of ' + rooms);
    const of = (what) => stats.map((s) => s[what]),
      mean = (list) => list.reduce((a, b) => a + b, 0) / list.length,
      last = stats.at(-1);
    return {
      rooms,
      people,
      busy: behind === 'hunt' ? Math.min(...of('hunts')) : +(inside / reads).toFixed(1),
      tickP95: +last.tickP95.toFixed(2),
      tickP99: +last.tickP99.toFixed(2),
      cpu: +mean(of('cpu')).toFixed(3),
      rate: +mean(of('rate')).toFixed(1),
      missed: last.missed,
      memory: Math.round(last.rss / 1e6),
      kbEach: +(bytes / 1000 / seconds / people).toFixed(1),
    };
  } finally {
    clearInterval(drives);
    clearInterval(again);
    child.removeAllListeners('exit');
    child.kill();
  }
}
const rows = [];
for (const rooms of values.rooms.split(',').map(Number)) rows.push(await carry(rooms));
console.log(cpus()[0].model.trim() + ' · Node ' + process.version);
console.table(rows);
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync('artifacts/world-play/' + behind + '-load.json', JSON.stringify({ cpu: cpus()[0].model, behind, size, field, seconds, rows }, null, 1));
// The same edge from which the gateway sheds load, in load.ts.
const over = rows.filter((r) => r.tickP95 > 12 || r.cpu > 0.7);
console.log(over.length ? 'Too much from ' + over[0].rooms + ' rooms on' : 'All of them carried', '· the limit is', huntLimit);
assert(!over.some((r) => r.rooms <= huntLimit), 'The limit is above what a process carries');
