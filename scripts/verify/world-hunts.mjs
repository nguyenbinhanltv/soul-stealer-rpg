/** Play whole hunts with the live rules, in every grade with each calling, alone and in a party of two and four, and
 * compare what an hour of them pays. Offline and single threaded. The bot guards on time, so a person needs longer than
 * this. `--seeds=8` plays more numbers, `--detail` tells the seconds of each stage and lord. `--miss=0.3` lets the bot
 * overlook three guards in ten, and `--novice` sends somebody of the first realm with the reed as well, to see who still gets through.
 * `--worn=ember,twin` puts that robe and that jade on everybody and takes in all the souls. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { given } from './world-sets.mjs';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '6' },
    sizes: { type: 'string', default: '1,2,4' },
    callings: { type: 'string', default: 'sword,fist,seal' },
    detail: { type: 'boolean', default: false },
    miss: { type: 'string', default: '0' },
    novice: { type: 'boolean', default: false },
    worn: { type: 'string', default: '' },
  },
});
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [
  { HuntRoom },
  { freshHero, recipes },
  { unlock, features: all, requested },
  { covers },
  { HZ, key },
  { distance, offset, toward },
  { doors },
  { moves },
  { grades, planOf, spoils, stages },
  { relics },
] = await Promise.all(
  [
    '/server/world/huntRoom.ts',
    ...['build', 'journey', 'runs', 'protocol', 'shore', 'progression', 'callings', 'hunts', 'relics'].map(
      (f) => '/src/world/' + f + '.ts',
    ),
  ].map((f) => loader.ssrLoadModule(f)),
).finally(() => loader.close());

const features = given({ features: all, requested });
/** A grade may pay an hour this much more than the one below, and none more than the dungeons may. */
const step = 1.15,
  limit = 1020 * 1.1;
// Page, ready check and the walk through the door.
const pause = 8;
const miss = Number(values.miss);
/** The first numbers in a row that hold every lord, every turn and both maps in the grades that have them. */
const count = Number(values.seeds);
function whole(from) {
  return [0, 1, 2].every((grade) => {
    const plans = Array.from({ length: count }, (_, i) => planOf(from + i, grade)),
      kinds = (what) => new Set(plans.map((p) => p[what])).size;
    return kinds('lord') === 4 && kinds('turn') === 3 && kinds('area') === (grade ? 2 : 1);
  });
}
const start = Array.from({ length: 5000 }, (_, i) => i).find(whole) ?? 0;
const numbers = Array.from({ length: count }, (_, i) => start + i);

/** Somebody in the middle of the realms a grade is for. The crystals of that tu vi pay for the levels of the gear. */
const right = [
  { xp: 8000, weapon: 5, charm: 4, mastery: 240 },
  { xp: 18000, weapon: 7, charm: 5, mastery: 480 },
  { xp: 40000, weapon: 8, charm: 7, mastery: 960 },
];
const worn = values.worn.split(',').filter(Boolean);
assert(worn.every((id) => Object.hasOwn(relics, id)), 'No such robe or jade');
const novice = { xp: 60, weapon: 0, charm: 0, mastery: 0 };
function hero(calling, { xp, weapon, charm, mastery }) {
  const h = freshHero('An', calling);
  unlock(h, features, 0);
  h.xp = xp;
  h.rootKnown = true;
  h.owned = Object.keys(recipes).filter((id) => recipes[id][0] <= xp);
  h.mastery = { slash: mastery, pierce: mastery, crush: mastery };
  if (weapon) Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
  unlock(h, features, 0);
  h.journey.book.passed = doors.filter((d) => d.xp <= xp).length;
  for (const item of h.journey.bench.items) item.level = item.model === 'sun' ? weapon : charm;
  if (worn.length) {
    const own = worn.filter((id) => relics[id].lord === undefined);
    Object.assign(h.journey.relics, { won: [0, 1, 2, 3, 4], taken: [0, 1, 2, 3, 4], own });
    for (const id of worn) h.presets[0][relics[id].place] = id;
  }
  return h;
}

const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
function footing(ground, p, goal, beside) {
  const hot = (q) => ground.some((g) => covers(g, q, 0.3)),
    d = distance(p, goal);
  if (!hot(p) && (d <= beside + 0.1 || !hot(offset(goal, toward(goal, p), beside))))
    return d > beside + 0.1 ? goal : undefined;
  const spots = turns.map((turn) => offset(goal, toward(goal, p) + turn, beside));
  return spots.find((q) => !hot(q)) ?? (hot(p) ? offset(p, toward(goal, p), 3) : undefined);
}
function play(grade, number, size, calling, build) {
  const members = Array.from({ length: size }, (_, i) => 'p' + i);
  const room = new HuntRoom({ id: 'measure', grade, number, members }, 0);
  const z = room.zone,
    spent = [];
  const people = members.map((id, i) => z.join(id, hero(calling, build), room.door(i)));
  let fell = 0;
  while (!room.won && z.t < room.deadline && people.some((p) => !p.dead)) {
    const v = room.view();
    for (const [i, p] of people.entries()) {
      if (p.dead) continue;
      p.lastInput = z.t;
      const { hold, far } = moves[p.calling];
      const foes = [...z.mobs.values()].filter((m) => m.hp > 0 && distance(m, p) < 24);
      const rank = (m) => distance(m, p) - (m.style === 'leader' ? 8 : 0) + (m.style === 'covered' ? 4 : 0);
      foes.sort((a, b) => rank(a) - rank(b));
      const mark = v.phase === 'fight' && v.marks.find((m) => !m.done);
      // One of a party minds the light while the others fight around it.
      const to = mark && (i === 0 || size === 1) ? mark : (foes[0] ?? v.goal);
      const beside = to === mark ? 1 : foes[0] ? hold : 1;
      const way = footing(v.ground ?? [], p, to, beside),
        running = !!way && distance(p, way) > 0.1,
        d = running && distance(p, way);
      const guard = foes.some((m) => m.warn > z.t && m.warn - z.t <= 6 && (m.warn * 7 + Number(m.id.slice(1)) * 13) % 100 >= miss * 100);
      const reach = foes.some((m) => distance(m, p) < far);
      p.input = {
        x: running ? (way.x - p.x) / d : 0,
        z: running ? (way.z - p.z) / d : 0,
        keys: guard ? key.slash : reach && z.t >= p.cast ? key.cast : 0,
      };
    }
    const down = people.filter((p) => p.dead).length;
    z.step();
    fell += Math.max(0, people.filter((p) => p.dead).length - down);
    const due = room.settle(false);
    if (due) {
      assert.equal(due.trail.earned.length, people.length, 'Somebody unpaid in ' + [grade, number, size, calling, due.trail.stage]);
      spent.push(z.t / HZ);
    }
  }
  return { won: room.won, seconds: z.t / HZ, spent, fell };
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const hourly = (xp, seconds) => Math.round((xp * 3600) / (seconds + pause));

const rows = [],
  stagesOf = [];
for (const calling of values.callings.split(','))
  for (const size of values.sizes.split(',').map(Number))
    for (const [realm, build] of [...right, ...(values.novice ? [novice] : [])].entries())
      // A realm goes into its own grade and into every one below.
      for (let grade = 0; grade <= realm % 3; grade++) {
        const tries = numbers.map((n) => play(grade, n, size, calling, build)),
          won = tries.filter((t) => t.won);
        const each = Array.from({ length: stages }, (_, s) =>
          won.length ? mean(won.map((t) => t.spent[s] - (t.spent[s - 1] ?? 0))) : NaN,
        );
        for (const [i, t] of tries.entries()) stagesOf.push({ calling, size, realm, grade, ...planOf(numbers[i], grade), t });
        // Whoever turns back after each stage in turn: no such habit may pay more than the whole.
        const part = each.map((_, s) => {
          const xp = each.slice(0, s + 1).reduce((sum, _, k) => sum + spoils(grade, k).xp, 0);
          return hourly(xp, each.slice(0, s + 1).reduce((a, b) => a + b, 0));
        });
        // Whatever was cleared before a party fell is paid as well.
        const paid = (what) => tries.reduce((n, t) => n + t.spent.reduce((m, _, s) => m + spoils(grade, s)[what], 0), 0),
          income = (what) => Math.round((paid(what) * 3600) / tries.reduce((n, t) => n + t.seconds + pause, 0));
        rows.push({
          calling,
          size,
          realm: ['III', 'V', 'VII', 'I'][realm],
          grade: grades[grade].name,
          g: grade,
          won: won.length + '/' + tries.length,
          fell: tries.reduce((n, t) => n + t.fell, 0),
          seconds: Math.round(mean(tries.map((t) => t.seconds))),
          stages: each.map((s) => Math.round(s)).join(' '),
          part: part.join(' '),
          xpHour: income('xp'),
          ashHour: income('ash'),
        });
      }
console.table(rows.map(({ g: _, ...r }) => r));
if (values.detail)
  for (const s of stagesOf.filter((s) => !s.t.won))
    console.log('Lost', s.calling, s.size, grades[s.grade].name, 'stage', s.t.spent.length + 1, s.turn, s.lord, s.mixes.join('/'));
if (values.detail)
  for (const what of ['lord', 'turn', 'area'])
    for (let grade = 0; grade < 3; grade++) {
      const of = {};
      for (const s of stagesOf.filter((s) => s.grade === grade && s.realm === grade && s.t.won)) {
        const at = what === 'lord' ? 4 : 2;
        (of[s[what]] ??= []).push(what === 'area' ? s.t.seconds : s.t.spent[at] - s.t.spent[at - 1]);
      }
      console.log(grades[grade].name, what, Object.fromEntries(Object.entries(of).map(([k, l]) => [k, Math.round(mean(l))])));
    }
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync('artifacts/world-play/hunts.json', JSON.stringify({ limit, step, pause, numbers, rows }, null, 1));

const wrong = [];
const find = (calling, size, realm, g) => rows.find((r) => r.calling === calling && r.size === size && r.realm === realm && r.g === g);
let most = 0;
for (const r of rows) {
  const name = [r.calling, r.size, r.realm, r.grade].join(' ');
  const parts = r.part.split(' ').map(Number);
  if (parts.at(-1) > limit) wrong.push(name + ' · ' + parts.at(-1) + ' > ' + limit);
  if (parts.some((n) => n > parts.at(-1))) wrong.push(name + ' · leaving early pays more: ' + r.part);
  if (r.size === 1 && r.won.startsWith('0/')) wrong.push(name + ' · cannot be finished alone');
  if (!r.g) continue;
  // The same fighter one grade lower, and the one whom that lower grade is meant for.
  const same = find(r.calling, r.size, r.realm, r.g - 1),
    below = r.realm === ['III', 'V', 'VII'][r.g] && find(r.calling, r.size, ['III', 'V', 'VII'][r.g - 1], r.g - 1);
  for (const other of [same, below])
    if (other) {
      // Of the hunts that were won. One that is lost would only make the other side look better.
      const [mine, theirs] = [r, other].map((x) => Number(x.part.split(' ').at(-1)));
      most = Math.max(most, mine / theirs);
      if (mine > theirs * step) wrong.push(name + ' · ' + mine + ' against ' + theirs + ' of ' + other.realm + ' in ' + other.grade);
    }
}
console.log('Most above the grade below', Math.round((most - 1) * 1000) / 10 + '%', '· most an hour', Math.max(...rows.map((r) => r.xpHour)), 'of', limit, worn.join(' and '));
if (!miss) assert.deepEqual(wrong, []);
