/** Compare the three arts and their variants with an empty slot in four scenes, with the live rules.
 * Offline and single threaded. The bot misses some blows and steers a little off, but it never tires or hesitates,
 * so only the distance between two columns means something, not the seconds themselves. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values } = parseArgs({ options: {
  seeds: { type: 'string', default: '101' },
  preview: { type: 'boolean', default: false },
} });
const seeds = Number(values.seeds);
// Below forty the median still jumps by more than the arts change it.
assert(Number.isInteger(seeds) && seeds > 40 && seeds <= 400);

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const files = ['zone', 'build', 'journey', 'arts', 'protocol', 'shore', 'telegraph'];
const [{ Zone }, { freshHero, recipes }, { unlock, features }, arts, { HZ, key }, shore, { threatened }] =
  await Promise.all(files.map((f) => loader.ssrLoadModule('/src/world/' + f + '.ts'))).finally(() => loader.close());
const { camps, distance, lakePlaces, offset, places, pt, toward, trees, underBamboo } = shore;

const limit = 240 * HZ;
// One pack is gone in six seconds, before any window has opened twice. Three without a break fit into one ward.
const packs = 3;
const sets = [
  ['Để trống', 'none', false],
  ...arts.paths.flatMap((art) => [
    [arts.titles[art], art, false],
    [arts.titles[art] + ' ngược', art, true],
  ]),
].map(([name, art, alternate]) => ({ name, art, alternate }));
// Everybody may choose the two switches of the sword book that suit the art, so each set is played both ways.
const habits = [
  { sweep: false, spread: false },
  { sweep: true, spread: true },
];
const gears = [{ level: 0 }, { level: 9 }, { level: 9, line: true }];
const gearName = (g) => '+' + g.level + (g.line ? ' khắc' : '');

function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
// Keep the same sword fighter in the timing comparison, as in arts.test.ts.
// With classes enabled the body and ward specialties belong to other callings.
const shared = features.filter(f => f !== 'classes');
function hero({ art, alternate }, habit, { level, line }, calling) {
  const h = freshHero('An');
  if (calling) h.calling = calling;
  const enabled = calling ? [...features] : shared;
  unlock(h, enabled, 0);
  h.quests.push('warden', 'lake', 'kiln', 'test-slash');
  h.xp = 108000;
  h.rootKnown = true;
  h.owned = Object.keys(recipes);
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal', pair: ['slash', 'pierce'], ...habit });
  unlock(h, enabled, 0);
  const { bench, book, arts: b } = h.journey;
  book.passed = 3;
  for (const item of bench.items) item.level = level;
  if (line)
    for (const [slot, tone] of [
      ['weapon', 'wide'],
      ['charm', 'light'],
    ]) {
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
  // The game has no lantern to walk with. Two shooters far apart hold the road, and a brute holds the swordsman.
  'Hai đầu đường': {
    at: (random) => offset(camps[6], random() * 6.28, 1.5),
    post: 'camp6',
    lay(z) {
      const c = camps[6],
        held = [...z.mobs.values()].some((m) => m.kind === 'brute' && m.hp > 0);
      if (!held) z.spawn('brute', offset(c, 1.57, 3.5));
      return [z.spawn('wisp', offset(c, 0, 7)), z.spawn('wisp', offset(c, Math.PI, 7))];
    },
  },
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

function fight({ area = 'shore', at, post, alone, lay }, set, habit, gear, seed) {
  const z = new Zone(area, 'builds', values.preview),
    random = dice(seed * 7919 + 17);
  z.mobs.clear();
  z.t = 1000;
  const p = z.join('u', hero(set, habit, gear), at(random));
  Object.assign(p, { lastActive: z.t, lastInput: z.t });
  if (set.art === 'ward' && post) p.artState.ward = arts.placeWard(p.hero, { x: p.x, z: p.z, area }, post, z.t, HZ);
  const start = z.t,
    plans = new Map();
  let taken = 0,
    used = 0,
    pack = 1,
    left = lay(z);
  while (left.length && !p.dead && z.t - start < limit) {
    const now = z.t + 1,
      blows = [...z.mobs.values()]
        .filter((m) => z.visible(m) && m.warn >= now && threatened(m, p, m.target === p.id))
        .sort((a, b) => a.warn - b.warn);
    for (const m of blows) {
      const id = m.id + '/' + m.warn;
      if (plans.has(id)) continue;
      // Three in twenty blows are read too late. A dodge is worth it as soon as it opens a window again.
      const late = random() < 0.15,
        dodge = p.cool <= m.warn && p.dash <= m.warn - 4;
      if (late) plans.set(id, { kind: '' });
      else if (dodge) plans.set(id, { kind: 'dash', lead: 1 + Math.floor(random() * 3) });
      else plans.set(id, { kind: 'guard', lead: 2 + Math.floor(random() * 8) });
    }
    const [m] = blows,
      plan = m && plans.get(m.id + '/' + m.warn),
      prey = left.sort((a, b) => distance(a, p) - distance(b, p))[0];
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
      if (now >= p.cast && plan?.kind !== 'dash') input.keys = key.cast;
      const third = p.combo === 2 && p.until <= now && now < p.comboUntil && now >= p.endDash;
      if (set.art === 'body' && third && p.artState.turn >= now && (!m || m.warn - now > 34)) {
        const angle = steer(z, p, set, random);
        if (angle !== undefined) Object.assign(input, { x: Math.sin(angle), z: Math.cos(angle), keys: key.slash });
      }
    }
    p.input = input;
    p.lastInput = p.lastActive = z.t;
    const { hp, cast, artState } = p,
      { ward } = artState,
      open = set.art === 'breath' ? artState.chase >= now : ward?.until > now && distance(p, ward) <= 6;
    artState.cut = '';
    z.step();
    if (p.hp < hp) taken++;
    // A turned cut, or a volley inside the window or beside the ward.
    if (artState.cut || (open && p.cast !== cast)) used++;
    left = left.filter((g) => g.hp > 0);
    if (!left.length && !alone && pack++ < packs) left = lay(z);
    z.events.length = z.settlements.length = 0;
  }
  return { seconds: left.length ? Infinity : (z.t - start) / HZ, taken, used };
}
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];

// Check both variants and the empty slot with the real class restrictions
// before measuring the isolated effect of each art on a shared baseline.
for (const [calling, own] of [['sword', 'breath'], ['fist', 'body'], ['seal', 'ward']]) {
  for (const set of sets) {
    const h = hero(set, habits[0], gears[0], calling);
    const kit = arts.equippedArt(h);
    assert.equal(kit?.art ?? 'none', set.art === own ? own : 'none', calling + ' / ' + set.name);
    if (kit) assert.equal(kit.alternate, set.alternate);
  }
}
console.log('Class ownership checked. Comparing independent arts on one sword fighter with classes disabled.');
const rows = [],
  begun = performance.now();
for (const [name, scene] of Object.entries(scenes))
  for (const gear of gears) {
    const times = sets.map((set, i) => {
      const tries = habits.map((habit) => {
        const runs = [];
        for (let seed = 1; seed <= seeds; seed++) runs.push(fight(scene, set, habit, gear, seed));
        return {
          seconds: middle(runs.map((r) => r.seconds)),
          taken: middle(runs.map((r) => r.taken)),
          used: +(runs.reduce((n, r) => n + r.used, 0) / seeds).toFixed(1),
          lost: runs.filter((r) => r.seconds === Infinity).length,
        };
      });
      const best = tries[0].seconds <= tries[1].seconds ? 0 : 1;
      return { set: sets[i].name, habit: best ? 'chia' : 'gom', ...tries[best], both: tries.map((t) => t.seconds) };
    });
    rows.push({ scene: name, gear: gearName(gear), times });
  }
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
console.log(Math.round((performance.now() - begun) / 1000) + ' s');
mkdirSync('artifacts/world-play', { recursive: true });
const report = values.preview ? 'builds-preview' : 'builds';
writeFileSync('artifacts/world-play/' + report + '.json', JSON.stringify({ seeds, preview: values.preview, rows }, null, 1));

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
