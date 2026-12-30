/** Compare the three arts and their variants with an empty slot in four scenes, +9 with +0, and each engraving with
 * none in both schools, with the live rules. Offline, on worker threads, and the same seeds give the same tables. The
 * bot misses some blows and steers a little off, but it never tires or hesitates, so only the distance between two
 * columns means something, not the seconds themselves. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createServer } from 'vite';
import { given } from './world-sets.mjs';

const { values } = parseArgs({ options: {
  seeds: { type: 'string', default: '101' },
  preview: { type: 'boolean', default: false },
  without: { type: 'string', default: '' },
  jobs: { type: 'string', default: '8' },
} });
const seeds = Number(values.seeds);
// Below forty the median still jumps by more than the arts change it.
assert(Number.isInteger(seeds) && seeds > 40 && seeds <= 400);

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const files = ['zone', 'build', 'journey', 'arts', 'protocol', 'shore', 'telegraph', 'timing', 'progression'];
const parts = await Promise.all(
  [...files.map((f) => '/src/world/' + f), '/server/world/scenes'].map((f) => loader.ssrLoadModule(f + '.ts')),
).finally(() => loader.close());
const [{ Zone }, { freshHero, recipes }, { unlock, features, requested }, arts, { HZ, key }, shore] = parts;
const [{ threatened }, { follow }, { doors }, { Lantern }] = parts.slice(6);
const { camps, distance, lakePlaces, offset, places, pt, toward, trees, underBamboo } = shore;
// The three arts are compared in one pair of hands, so nobody has chosen a calling here.
const chosen = given({ features, requested }).filter((f) => !values.without.split(',').includes(f));
const shared = chosen.filter((f) => f !== 'classes');

const limit = 240 * HZ;
// One pack is gone in six seconds, before any window has opened twice. Three without a break fit into one ward.
const packs = 3;
const titles = { body: 'Tá Lực', breath: 'Truy Ảnh', ward: 'Trấn Lộ' };
const sets = [
  ['Để trống', 'none', false],
  ...arts.paths.flatMap((art) => [
    [titles[art], art, false],
    [titles[art] + ' ngược', art, true],
  ]),
].map(([name, art, alternate]) => ({ name, art, alternate }));
// Everybody may choose the two switches of the sword book that suit the art, so each set is played both ways.
const habits = [
  { sweep: false, spread: false },
  { sweep: true, spread: true },
];
/** The roots, swords and charms the raise to +9 is measured with. The first pair is what the arts are compared in. */
const outfits = [
  { root: 'focus', weapon: 'sun', charm: 'coal' },
  { root: 'focus', weapon: 'mist', charm: 'pearl' },
  { root: 'pursuit', weapon: 'sun', charm: 'coal' },
  { root: 'pursuit', weapon: 'mist', charm: 'pearl' },
];
const both = { weapon: 'wide', charm: 'light' };
const gears = [{ level: 0 }, { level: 9 }, { level: 9, tones: both }];
const gearName = (g) => '+' + g.level + (g.tones ? ' khắc' : '');

function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
function hero({ art, alternate }, habit, { level, tones = {}, xp = 108000 }, outfit = outfits[0], calling) {
  const h = freshHero('An');
  if (calling) h.calling = calling;
  const enabled = calling ? chosen : shared;
  unlock(h, enabled, 0);
  h.quests.push('warden', 'lake', 'kiln', 'test-slash');
  h.xp = xp;
  h.rootKnown = true;
  h.owned = Object.keys(recipes);
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  Object.assign(h.presets[0], { pair: ['slash', 'pierce'], ...outfit, ...habit });
  unlock(h, enabled, 0);
  const { bench, book, arts: b } = h.journey;
  book.passed = doors.filter((d) => xp >= d.xp).length;
  for (const item of bench.items) item.level = level;
  for (const [slot, tone] of Object.entries(tones)) {
    const ref = bench.refs[0][slot];
    bench.items.find((i) => i.id === ref.id).lines[ref.line] = tone;
  }
  Object.assign(b, { lessons: { body: 3, breath: 5, ward: 3 }, alternate: [...arts.paths], bonds: ['slash'] });
  b.kits[0] = { art, alternate, bond: 'slash' };
  if (!calling) assert.equal(arts.equippedArt(h)?.art ?? 'none', art);
  return h;
}

/** Each scene has a place to start from, a post for the ward and a pack, whose enemies have to fall. */
const scenes = {
  // A camp as it is with eight or more people around: the regular four and the first pack of the reserve.
  'Bãi đông': {
    at: (random) => offset(camps[5], random() * 6.28, 5.5),
    post: 'camp5',
    lay: (z) =>
      Array.from({ length: 8 }, (_, j) =>
        z.spawn(j % 4 === 3 ? 'wisp' : j === 2 ? 'brute' : 'husk', offset(camps[5], (j % 4) * 1.57, j < 4 ? 2.4 : 7)),
      ),
  },
  'Thạch Vệ': {
    at: (random) => offset(places.boss, random() * 6.28, 5.5),
    post: 'boss',
    alone: true,
    lay(z) {
      z.summon('u');
      return [...z.mobs.values()];
    },
  },
  // Region refuses a ward beside the two narrow crossings of the lake, so there is no post here.
  'Băng hẹp': {
    area: 'lake',
    at: (random) => pt(lakePlaces.ice.x + random() * 4 - 2, lakePlaces.ice.z - 7),
    lay(z) {
      const c = lakePlaces.ice;
      z.iceUntil = Infinity;
      return [
        z.spawn('brute', offset(c, 0, 6)),
        z.spawn('husk', pt(c.x - 3, c.z + 3)),
        z.spawn('husk', pt(c.x + 3, c.z + 3)),
        z.spawn('wisp', offset(c, 0, 9)),
      ];
    },
  },
  // The shared lesson itself. The lantern has to arrive, and its bearer waits behind whoever stands in his way.
  'Đưa đèn': { escort: true, post: 'camp5' },
};

const strikes = (p, angle, m, arc) => Math.cos(angle - toward(p, m)) >= Math.cos(arc);
/** What a third cut is worth from here: the enemies it reaches and those under the bamboo it fells. */
function worth(z, p, angle, reach, arc) {
  const foes = [...z.mobs.values()].filter((m) => z.visible(m));
  let n = foes.filter((m) => distance(p, m) <= reach && strikes(p, angle, m, arc)).length;
  if (z.area === 'shore')
    trees.forEach((tree, i) => {
      if (z.stalks[i].back > z.t || distance(p, tree) >= 3.5 || !strikes(p, angle, tree, 1.45)) return;
      n += foes.filter((m) => underBamboo(tree, angle, m)).length;
    });
  return n;
}
/** The angle for a steered third cut, or nothing when the ordinary one does more. */
function steer(z, p, set, random) {
  const { sweep } = p.hero.presets[0],
    nearest = [...z.mobs.values()].filter((m) => z.visible(m)).sort((a, b) => distance(a, p) - distance(b, p))[0];
  const plain = worth(z, p, toward(p, nearest), sweep ? 3 : 4, sweep ? Math.PI : 0.65);
  if (set.alternate) return worth(z, p, p.artState.angle, 3, Math.PI) >= plain ? p.artState.angle : undefined;
  let best = toward(p, nearest),
    most = worth(z, p, best, 4, 0.65);
  for (let i = 0; i < 24; i++) {
    const n = worth(z, p, (i * Math.PI) / 12, 4, 0.65);
    if (n > most) [best, most] = [(i * Math.PI) / 12, n];
  }
  return most && most >= plain ? best + (random() - 0.5) * 0.2 : undefined;
}

/** Lays the scene out and says what is still to be done there: enemies to fell, or a lantern to bring home. */
function stage({ area = 'shore', at, post, alone, lay, escort }, set, own, random) {
  if (escort) {
    const pupil = { id: 'u', name: 'An', latency: 0, auto: true, areaPreview: values.preview },
      s = new Lantern(pupil, 1000, set.art, own);
    // Nobody stands on the same spot at the start.
    Object.assign(s.p, offset(s.p, random() * 6.28, random() * 1.5));
    let ended;
    const foes = [...s.z.mobs.values()];
    return {
      ...{ z: s.z, p: s.p, bearer: s.bearer },
      foes: () => foes.filter((m) => m.hp > 0),
      over: () => s.walk.home || ended !== undefined,
      lost: () => !s.walk.home,
      step() {
        if (s.view().scene.acts.length) s.act('ward');
        ended = s.advance();
      },
    };
  }
  const z = new Zone(area, 'builds', values.preview);
  z.mobs.clear();
  z.t = 1000;
  const p = z.join('u', own, at(random));
  Object.assign(p, { lastActive: z.t, lastInput: z.t });
  if (set.art === 'ward' && post) p.artState.ward = arts.placeWard(p.hero, { x: p.x, z: p.z, area }, post, z.t, HZ);
  let pack = 1,
    left = lay(z);
  return {
    ...{ z, p },
    foes: () => left,
    over: () => !left.length || !!p.dead,
    lost: () => left.length > 0,
    step() {
      z.step();
      left = left.filter((g) => g.hp > 0);
      if (!left.length && !alone && pack++ < packs) left = lay(z);
    },
  };
}
/** `guards` turns most blows with the sword and dodges only when that opens the still moment again. The other one, whom
 * Nhẹ chân is made for, waits for the dash instead, closes in with it as well and cuts out of every dash. */
function fight(scene, set, habit, gear, seed, outfit, guards = true) {
  const random = dice(seed * 7919 + 17),
    s = stage(scene, set, hero(set, habit, gear, outfit), random),
    { z, p, bearer } = s;
  const start = z.t,
    plans = new Map();
  let taken = 0,
    health = 0,
    used = 0;
  while (!s.over() && z.t - start < limit) {
    const now = z.t + 1,
      blows = [...z.mobs.values()]
        .filter((m) => z.visible(m) && m.warn >= now && threatened(m, p, m.target === p.id))
        .sort((a, b) => a.warn - b.warn);
    for (const m of blows) {
      const id = m.id + '/' + m.warn,
        waits = plans.get(id)?.kind === 'wait';
      if (plans.has(id) && !waits) continue;
      // Three in twenty blows are read too late. A dodge is worth it as soon as it opens a window again.
      const late = !waits && random() < 0.15,
        dodge = (!guards || p.cool <= m.warn) && p.dash <= m.warn - 4;
      if (late) plans.set(id, { kind: '' });
      else if (dodge) plans.set(id, { kind: 'dash', lead: 1 + Math.floor(random() * 3) });
      else if (!guards) plans.set(id, { kind: 'wait' });
      else plans.set(id, { kind: 'guard', lead: 2 + Math.floor(random() * 8) });
    }
    const [m] = blows,
      plan = m && plans.get(m.id + '/' + m.warn),
      // Whoever is closest to the lantern comes first. Alone on the road again, he walks beside it.
      near = bearer ?? p,
      prey = s.foes().sort((a, b) => distance(a, near) - distance(b, near))[0] ?? bearer;
    const d = distance(p, prey),
      far = d > 1.8;
    const input = { x: far ? (prey.x - p.x) / d : 0, z: far ? (prey.z - p.z) / d : 0, keys: 0 };
    if (plan?.kind && m.warn - now === plan.lead) {
      input.keys = key[plan.kind === 'dash' ? 'dash' : 'slash'];
      if (plan.kind === 'dash') {
        const side = toward(p, m) + (random() < 0.5 ? 1.3 : -1.3);
        Object.assign(input, { x: Math.sin(side), z: Math.cos(side) });
      }
    } else {
      // The volley waits for a dodge that is about to come. It is stronger after it and may find its own target.
      if (now >= p.cast && plan?.kind !== 'dash' && prey !== bearer) input.keys = key.cast;
      const third = p.combo === 2 && p.until <= now && now < p.comboUntil && now >= p.endDash;
      if (set.art === 'body' && third && prey !== bearer && p.artState.turn >= now && (!m || m.warn - now > 34)) {
        const angle = steer(z, p, set, random);
        if (angle !== undefined) Object.assign(input, { x: Math.sin(angle), z: Math.cos(angle), keys: key.slash });
      }
    }
    if (!guards && !input.keys && p.until <= now) {
      const since = now - p.endDash;
      if (d < 2.9 && follow(since, p.stats.skills.includes('pursuit'))) input.keys = key.slash;
      // A dash carries five metres and has to end beside the enemy.
      else if (!m && p.dash <= now && d > 2.3 && d < 7.6 && prey !== bearer) input.keys = key.dash;
    }
    p.input = input;
    p.lastInput = p.lastActive = z.t;
    const { hp, cast, artState } = p,
      { ward } = artState,
      open = set.art === 'breath' ? artState.chase >= now : ward?.until > now && distance(p, ward) <= 6;
    artState.cut = '';
    s.step();
    if (p.hp < hp) {
      taken++;
      health += hp - p.hp;
    }
    // A turned cut, or a volley inside the window or beside the ward.
    if (artState.cut || (open && p.cast !== cast)) used++;
    z.events.length = z.settlements.length = 0;
  }
  // Health is what the blows took, in hundredths of the full bar.
  return { seconds: s.lost() ? Infinity : (z.t - start) / HZ, taken, used, health: (health / p.max) * 100 };
}
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];

if (!isMainThread) {
  parentPort.on('message', ({ scene, set = 0, habit, gear, outfit, guards, count = seeds }) => {
    const runs = [];
    for (let seed = 1; seed <= count; seed++)
      runs.push(fight(scenes[scene], sets[set], habit, gear, seed, outfit, guards));
    parentPort.postMessage(runs);
  });
  // The rest of this file is for the main thread.
  await new Promise(() => {});
}
// Check both variants and the empty slot with the real class restrictions
// before measuring the isolated effect of each art on a shared baseline.
for (const [calling, own] of [['sword', 'breath'], ['fist', 'body'], ['seal', 'ward']]) {
  for (const set of sets) {
    const h = hero(set, habits[0], gears[0], outfits[0], calling);
    const kit = arts.equippedArt(h);
    assert.equal(kit?.art ?? 'none', set.art === own ? own : 'none', calling + ' / ' + set.name);
    if (kit) assert.equal(kit.alternate, set.alternate);
  }
}
console.log('Class ownership checked. Comparing independent arts on one sword fighter with classes disabled.');

const crew = Array.from({ length: Math.max(1, Math.min(Number(values.jobs), availableParallelism() - 1)) }, () => {
  const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
  worker.on('error', (e) => {
    throw e;
  });
  return worker;
});
const waiting = [];
function next(worker) {
  const task = waiting.shift();
  if (!task) return crew.push(worker);
  worker.once('message', (runs) => {
    task.done(runs);
    next(worker);
  });
  worker.postMessage(task.job);
}
/** Every seed of one line of the tables, on whichever thread is free. */
const play = (job) =>
  new Promise((done) => {
    waiting.push({ job, done });
    if (crew.length) next(crew.pop());
  });

/** The same swordsman, road and seeds, with and without the raise. An empty slot, so nothing but the gear differs. */
async function raise(scene, outfit) {
  const own = await Promise.all(
    habits.map(async (habit) => {
      const [from, to, carved] = await Promise.all(
        gears.map(async (gear) => middle((await play({ scene, habit, gear, outfit })).map((r) => r.seconds))),
      );
      return { from, to, faster: (1 - to / from) * 100, carved, all: (1 - carved / from) * 100 };
    }),
  );
  // The switches with which the raise is worth more.
  const most = (k) => own.reduce((a, b) => (b[k] > a[k] ? b : a));
  const { from, to, faster } = most('faster');
  return { from, to, faster, all: most('all').all };
}

const begun = performance.now();
const rows = await Promise.all(
  Object.keys(scenes).flatMap((name) =>
    gears.map(async (gear) => {
      const line = async (set, i) => {
        const tries = await Promise.all(
          habits.map(async (habit) => {
            const runs = await play({ scene: name, set: i, habit, gear });
            return {
              seconds: middle(runs.map((r) => r.seconds)),
              taken: middle(runs.map((r) => r.taken)),
              used: +(runs.reduce((n, r) => n + r.used, 0) / seeds).toFixed(1),
              lost: runs.filter((r) => r.seconds === Infinity).length,
            };
          }),
        );
        const best = tries[0].seconds <= tries[1].seconds ? 0 : 1;
        return { set: set.name, habit: best ? 'chia' : 'gom', ...tries[best], both: tries.map((t) => t.seconds) };
      };
      return { scene: name, gear: gearName(gear), times: await Promise.all(sets.map(line)) };
    }),
  ),
);
const percent = (t, empty) => ((t.seconds / empty.seconds - 1) * 100).toFixed(1) + '%';
const cell = (t, i, [empty]) => {
  const change = i ? [percent(t, empty), '×' + t.used] : [];
  return [t.seconds.toFixed(1), ...change, t.habit, '-' + t.taken, ...(t.lost ? ['†' + t.lost] : [])].join(' ');
};
console.log('Median seconds, change to the empty slot, × mean uses of the art, the better switches, - blows taken');
console.table(
  rows.map(({ scene, gear, times }) => ({
    scene,
    gear,
    ...Object.fromEntries(times.map((t, i) => [t.set, cell(t, i, times)])),
  })),
);
// Ceilings from docs/mmorpg/expansion-balance.md for +9 on both pieces against +0.
const ceilings = { 'Bãi đông': 12, 'Thạch Vệ': 10 };
const wearing = (outfit) => ['root', 'weapon', 'charm'].map((k) => outfit[k]).join(' ');
const raised = await Promise.all(
  outfits.flatMap((outfit) =>
    Object.keys(ceilings).map(async (scene) => ({ scene, outfit: wearing(outfit), ...(await raise(scene, outfit)) })),
  ),
);
console.log('+0 to +9 on both pieces, empty slot, the switches that gain most, and the same with both engravings');
console.table(
  raised.map((r) => ({
    ...r,
    ...{ from: r.from.toFixed(1), to: r.to.toFixed(1), faster: r.faster.toFixed(1) + '%', all: r.all.toFixed(1) + '%' },
  })),
);

/** Every engraving against none on the same piece, by both schools, with four pairs of weapon and charm and all three
 * families of blades. Each seed is played with and without it, so the change is the mean of those pairs, and the margin
 * is twice its standard error. At the guardian every seed says nearly the same, and few of them are enough. */
const pairs = [
  { weapon: 'sun', charm: 'coal', pair: ['slash', 'pierce'] },
  { weapon: 'mist', charm: 'pearl', pair: ['crush', 'slash'] },
  { weapon: 'sun', charm: 'pearl', pair: ['pierce', 'crush'] },
  { weapon: 'mist', charm: 'coal', pair: ['slash', 'crush'] },
];
const schools = { focus: 'Phản Kiếm', pursuit: 'Lướt Kiếm' };
/** The levels that are measured, and the tu vi they are worn with. A realm weighs something, so a level belongs to the
 * realm in which it is reached: 24 and 144 crystals for both pieces, and Lưỡi rộng needs Đột phá II, which costs 6,000.
 * +9 comes with 73,200, and whoever has it stays at the last realm for good. */
const worn = { 3: 6000, 6: 15600, 9: 108000 },
  steps = Object.keys(worn).map(Number);
const engravings = [
  { name: 'Lưỡi rộng', tones: { weapon: 'wide' }, sweeps: [true], gives: 'time' },
  // Only a second dash soon after a perfect dodge feels it. Whoever mostly guards just pays for it, and what he pays,
  // in hundredths of the bar, is held to a limit of its own. Under the general one it could grow fourfold unseen.
  {
    ...{ name: 'Nhẹ chân', tones: { charm: 'light' }, sweeps: [true, false], gives: 'health' },
    ...{ by: (c) => !c.guards, others: { 'Bãi đông': 1, 'Thạch Vệ': 2 } },
  },
];
const mean = (list) => list.reduce((n, v) => n + v, 0) / list.length;
function spread(list) {
  const change = mean(list);
  return { change, margin: 2 * Math.sqrt(mean(list.map((v) => (v - change) ** 2)) / list.length) };
}
const cells = await Promise.all(
  Object.keys(ceilings).flatMap((scene) =>
    Object.keys(schools).flatMap((root) =>
      steps.flatMap((level) =>
        [true, false].flatMap((guards) =>
          pairs.flatMap((pair) =>
            [true, false].map(async (sweep) => {
              const outfit = { root, ...pair },
                job = { scene, habit: { sweep, spread: true }, outfit, guards },
                count = scene === 'Thạch Vệ' ? 21 : seeds;
              const [none, ...own] = await Promise.all(
                [{ sweeps: [sweep], tones: {} }, ...engravings]
                  .filter((e) => e.sweeps.includes(sweep))
                  .map(async (e) => ({ ...e, runs: await play({ ...job, gear: { level, tones: e.tones, xp: worn[level] }, count }) })),
              );
              return own.map(({ name, runs }) => {
                assert(
                  [...runs, ...none.runs].every((r) => r.seconds < Infinity),
                  wearing(outfit) + ' does not finish ' + scene,
                );
                const against = (k, f) => runs.map((r, i) => f(r[k], none.runs[i][k]));
                return {
                  ...{ name, scene, root, level, guards, outfit: wearing(outfit), sweep },
                  time: against('seconds', (a, b) => (a / b - 1) * 100),
                  health: against('health', (a, b) => a - b),
                };
              });
            }),
          ),
        ),
      ),
    ),
  ),
).then((list) => list.flat());
const together = (some, k) => spread(cells.filter(some).flatMap((c) => c[k]));
const shown = ({ change, margin }) => (change > 0 ? '+' : '') + change.toFixed(1) + ' ±' + margin.toFixed(1);
const lines = engravings.flatMap(({ name }) =>
  Object.keys(schools).flatMap((root) =>
    [true, false].flatMap((guards) =>
      steps.map((level) => {
        const at = Object.keys(ceilings).flatMap((scene) =>
          ['time', 'health'].map((k) => {
            const same = (c) => c.name === name && c.root === root && c.guards === guards && c.level === level;
            return { scene, k, ...together((c) => same(c) && c.scene === scene, k) };
          }),
        );
        return { name, root, guards, level, at };
      }),
    ),
  ),
);
console.log('Each engraving against none, change of the time in % and of the health it costs in hundredths of the bar');
console.table(
  lines.map(({ name, root, guards, level, at }) => ({
    ...{ engraving: name, school: schools[root], plays: guards ? 'đỡ' : 'lướt', level: '+' + level },
    ...Object.fromEntries(at.map((m) => [m.scene + (m.k === 'time' ? '' : ', máu'), shown(m)])),
  })),
);
for (const worker of crew) worker.terminate();
console.log(Math.round((performance.now() - begun) / 1000) + ' s');
mkdirSync('artifacts/world-play', { recursive: true });
const report = values.preview ? 'builds-preview' : 'builds';
writeFileSync('artifacts/world-play/' + report + '.json', JSON.stringify({ seeds, preview: values.preview, without: values.without, rows, raised, lines }, null, 1));

for (const { scene, outfit, faster, all } of raised)
  for (const [gain, how] of [
    [faster, ''],
    [all, ' and engraved'],
  ]) {
    assert(Number.isFinite(gain), outfit + ' does not finish ' + scene);
    assert(gain <= ceilings[scene], outfit + ' is ' + gain.toFixed(1) + '% faster at +9' + how + ' at ' + scene);
  }
// The ceilings are for both pieces together. An engraving comes with one of them, so it may move half of that, up or
// down, in time as in health.
const most = (scene) => ceilings[scene] / 2;
for (const c of cells)
  for (const k of ['time', 'health']) {
    const { change } = spread(c[k]);
    const where = c.name + ' on ' + c.outfit + ' +' + c.level + ' at ' + c.scene;
    assert(Math.abs(change) <= most(c.scene), where + ' changes the ' + k + ' by ' + change.toFixed(1));
  }
for (const { name, root, guards, level, at } of lines) {
  const who = name + ' +' + level + ', ' + schools[root] + (guards ? ', guarding' : ', dashing');
  for (const m of at)
    assert(Math.abs(m.change) + m.margin <= most(m.scene), who + ' at ' + m.scene + ', ' + m.k + ': ' + shown(m));
  // The price. Whoever fights the guardian is better off without it, by the blade or by the bar.
  const price = at.filter((m) => m.scene === 'Thạch Vệ').some((m) => m.change - m.margin > 0);
  assert(price, who + ' costs nothing at Thạch Vệ');
}
for (const { name, gives, by = () => true, others = {} } of engravings)
  for (const root of Object.keys(schools)) {
    const own = (c) => c.name === name && c.root === root;
    const at = (scene, who) => together((c) => own(c) && c.scene === scene && who(c), gives);
    const gain = at('Bãi đông', by);
    assert(gain.change + gain.margin < 0, name + ' gives ' + schools[root] + ' nothing at the packs: ' + shown(gain));
    for (const [scene, limit] of Object.entries(others)) {
      const loss = at(scene, (c) => !by(c)),
        told = name + ' changes the health a guarding ' + schools[root] + ' loses at ' + scene + ' by ' + shown(loss);
      console.log(told);
      assert(loss.change + loss.margin <= limit, told + ', more than ' + limit);
    }
  }
for (const { scene, gear, times } of rows)
  for (const [i, t] of times.entries())
    if (sets[i].art !== 'none' && (sets[i].art !== 'ward' || scenes[scene].post))
      assert(t.used, t.set + ' never comes up at ' + scene + ' ' + gear + ', so nothing was compared');
for (const gear of gears.map(gearName)) {
  const own = rows.filter((r) => r.gear === gear);
  // A tie counts as best too.
  for (const [i, { name }] of sets.entries())
    assert(
      own.some((r) => r.times.some((t) => t.seconds < r.times[i].seconds)),
      name + ' is best in all four scenes at ' + gear,
    );
  // Both pairs of switches on their own, because a broad blade only counts for the full circle.
  const [empty, ...others] = own.find((r) => r.scene === 'Thạch Vệ').times;
  for (const t of others)
    for (const [i, seconds] of t.both.entries()) {
      const change = Math.abs(seconds / empty.both[i] - 1) * 100;
      assert(change <= 5, t.set + ' changes the guardian by ' + change.toFixed(1) + '% at ' + gear);
    }
}
console.log('No set is best everywhere, and none changes the single guardian by more than five percent');
console.log('From +0 to +9 packs fall at most 12% and the guardian at most 10% faster, engraved or not');
console.log('In both schools Lưỡi rộng gives something at the packs, and Nhẹ chân only to whoever dashes');
console.log('Each engraving costs everybody something at the guardian');
