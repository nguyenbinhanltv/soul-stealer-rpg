/** Compare the three arts and their variants with an empty slot in four scenes, and +9 with +0, with the live rules.
 * Offline and single threaded. The bot misses some blows and steers a little off, but it never tires or hesitates,
 * so only the distance between two columns means something, not the seconds themselves. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values } = parseArgs({ options: { seeds: { type: 'string', default: '101' } } });
const seeds = Number(values.seeds);
// Below forty the median still jumps by more than the arts change it.
assert(Number.isInteger(seeds) && seeds > 40 && seeds <= 400);

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const files = ['zone', 'build', 'journey', 'arts', 'protocol', 'shore', 'telegraph'].map((f) => '/src/world/' + f);
const [{ Zone }, { freshHero, recipes }, { unlock, features }, arts, { HZ, key }, shore, { threatened }, { Lantern }] =
  await Promise.all([...files, '/server/world/scenes'].map((f) => loader.ssrLoadModule(f + '.ts'))).finally(() =>
    loader.close(),
  );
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
/** The roots, swords and charms the raise to +9 is measured with. The first pair is what the arts are compared in. */
const outfits = [
  { root: 'focus', weapon: 'sun', charm: 'coal' },
  { root: 'focus', weapon: 'mist', charm: 'pearl' },
  { root: 'pursuit', weapon: 'sun', charm: 'coal' },
  { root: 'pursuit', weapon: 'mist', charm: 'pearl' },
];
const gears = [{ level: 0 }, { level: 9 }, { level: 9, line: true }];
const gearName = (g) => '+' + g.level + (g.line ? ' khắc' : '');

function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
function hero({ art, alternate }, habit, { level, line }, outfit = outfits[0]) {
  const h = freshHero('An');
  unlock(h, [...features], 0);
  h.quests.push('warden', 'lake', 'kiln', 'test-slash');
  h.xp = 108000;
  h.rootKnown = true;
  h.owned = Object.keys(recipes);
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  Object.assign(h.presets[0], outfit, { pair: ['slash', 'pierce'], ...habit });
  unlock(h, [...features], 0);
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
  assert.equal(arts.equippedArt(h)?.art ?? 'none', art);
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
    const pupil = { id: 'u', name: 'An', latency: 0, auto: true },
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
  const z = new Zone(area, 'builds');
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
function fight(scene, set, habit, gear, seed, outfit) {
  const random = dice(seed * 7919 + 17),
    s = stage(scene, set, hero(set, habit, gear, outfit), random),
    { z, p, bearer } = s;
  const start = z.t,
    plans = new Map();
  let taken = 0,
    used = 0;
  while (!s.over() && z.t - start < limit) {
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
    p.input = input;
    p.lastInput = p.lastActive = z.t;
    const { hp, cast, artState } = p,
      { ward } = artState,
      open = set.art === 'breath' ? artState.chase >= now : ward?.until > now && distance(p, ward) <= 6;
    artState.cut = '';
    s.step();
    if (p.hp < hp) taken++;
    // A turned cut, or a volley inside the window or beside the ward.
    if (artState.cut || (open && p.cast !== cast)) used++;
    z.events.length = z.settlements.length = 0;
  }
  return { seconds: s.lost() ? Infinity : (z.t - start) / HZ, taken, used };
}
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];

/** The same swordsman, road and seeds, with and without the raise. An empty slot, so nothing but the gear differs. */
function raise(scene, outfit) {
  const own = habits.map((habit) => {
    const [from, to] = [gears[0], gears[1]].map((gear) => {
      const runs = [];
      for (let seed = 1; seed <= seeds; seed++)
        runs.push(fight(scenes[scene], sets[0], habit, gear, seed, outfit).seconds);
      return middle(runs);
    });
    return { from, to, faster: (1 - to / from) * 100 };
  });
  // The switches with which the raise is worth more.
  return own.sort((a, b) => b.faster - a.faster)[0];
}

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
// Ceilings from docs/mmorpg/expansion-balance.md for +9 on both pieces against +0.
const ceilings = { 'Bãi đông': 12, 'Thạch Vệ': 10 };
const raised = outfits.flatMap((outfit) =>
  Object.keys(ceilings).map((scene) => ({ scene, outfit: Object.values(outfit).join(' '), ...raise(scene, outfit) })),
);
console.log('+0 to +9 on both pieces, empty slot, the switches that gain most');
console.table(
  raised.map((r) => ({ ...r, from: r.from.toFixed(1), to: r.to.toFixed(1), faster: r.faster.toFixed(1) + '%' })),
);
console.log(Math.round((performance.now() - begun) / 1000) + ' s');
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync('artifacts/world-play/builds.json', JSON.stringify({ seeds, rows, raised }, null, 1));

for (const { scene, outfit, faster } of raised) {
  assert(Number.isFinite(faster), outfit + ' does not finish ' + scene);
  assert(faster <= ceilings[scene], outfit + ' is ' + faster.toFixed(1) + '% faster at +9 at ' + scene);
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
console.log('From +0 to +9 packs fall at most 12% and the guardian at most 10% faster');
