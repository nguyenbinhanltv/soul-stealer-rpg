/** What each robe and jade is worth in time, with the live rules: how many enemies somebody fells in the bamboo and how long
 * each lord stands, for all three callings and seven ways to fight. Offline. The same dice for every set that is compared.
 *
 * node scripts/verify/world-relics.mjs [--seeds=4] [--hunts=2] [--pairs=1|0] [--log=relics]
 * Everybody is held to the limit against himself, with the same way to fight and nothing worn, in the bamboo, over all lords
 * and before each of them. Few dice swing by some percent: there only what is beyond doubt counts, and one alone says nothing.
 * With twelve seeds or twelve hunts the mean itself has to stay below the limit. Before one lord twelve still swing by three
 * percent and more, and there are over a thousand such means, so some are above it by luck. Whoever is fights sixteen times as
 * often with other dice, and only that counts. Four times was too few: 48 seeds once said 6%, and 600 said 2%.
 * --lords=3 --sets=shade,twin,shade+twin --seeds=64 looks closer at one fight, with every way for every set. The lords of
 * the Tower are 5 to 7. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '4' },
    hunts: { type: 'string', default: '2' },
    pairs: { type: 'string', default: '1' },
    lords: { type: 'string', default: '0,1,2,3,4,5,6,7' },
    sets: { type: 'string', default: '' },
    log: { type: 'string', default: 'relics' },
  },
});
const seeds = Number(values.seeds),
  hunts = Number(values.hunts),
  stages = values.lords.split(',').map(Number),
  asked = values.sets.split(',').filter(Boolean);
assert(stages.every((n) => n >= 0 && n < 8 && Number.isInteger(n)));
assert([seeds, hunts].every((n) => Number.isInteger(n) && n > 0 && n <= 100) && /^[a-zA-Z0-9_-]+$/.test(values.log));
/** Percent that a treasure, or any pair, may make somebody faster. */
const limit = 5;
/** How somebody answers a blow: on the beat with the blade, or by dashing through it while he can. `slip` is how often he is
 * too late. `press` and `chase` dash behind every third cut, because the one after a dash is a third cut again. `press` keeps
 * the dash for that and guards. `rash` does as `chase` and is `late` with a dash as seldom, but guards badly. `sprint` guards
 * and dashes along every longer stretch. */
const ways = {
  guard: { slip: 0.15 },
  dodge: { slip: 0.15, dodge: true },
  press: { slip: 0.15, chase: true },
  chase: { slip: 0.15, dodge: true, chase: true },
  rash: { slip: 0.5, late: 0.15, dodge: true, chase: true },
  sprint: { slip: 0.15, sprint: true },
  careless: { slip: 0.5 },
};
const minutes = 8;

function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
/** How many percent more there is in `a` than in `b`, which had the same dice, and how much of that is beyond doubt. */
function gain(a, b) {
  const each = a.map((x, i) => Math.log(x / b[i])),
    middle = mean(each),
    error = each.length < 2 ? Infinity : Math.sqrt(mean(each.map((x) => (x - middle) ** 2)) / (each.length - 1));
  return { most: 100 * (mean(a) / mean(b) - 1), sure: 100 * (Math.exp(middle - 2 * error) - 1) };
}

async function measure(calling) {
  const loader = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  const paths = [
    ...['/server/world/encounter.ts', '/server/world/goals.ts', '/tests/world/lordPlayer.ts', '/src/world/lords.ts'],
    ...['zone', 'build', 'journey', 'runs', 'protocol', 'shore', 'progression', 'relics', 'route', 'callings', 'moves'].map(
      (f) => '/src/world/' + f + '.ts',
    ),
  ];
  const [
    { Encounter },
    { lordRooms },
    { refuge, searching },
    { lordKinds, nextBlow },
    { Zone, dashFrom },
    { freshHero, recipes },
    { unlock, features },
    { covers, fights },
    { HZ, key },
    { camps, distance, offset, origin, toward },
    { doors },
    { jades, robes },
    { hunt },
    { moves },
    { frameData },
  ] = await Promise.all(paths.map((f) => loader.ssrLoadModule(f))).finally(() => loader.close());

  /** Half of the way: the best blade and charm at +5 in the fifth realm. */
  function hero(set) {
    const h = freshHero('An', calling);
    h.quests.push('warden', 'lake', 'gate', 'kiln', 'palace');
    h.xp = 20315;
    h.rootKnown = true;
    h.owned = Object.keys(recipes);
    Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
    unlock(h, [...features], 0);
    h.journey.book.passed = doors.filter((d) => h.xp >= d.xp).length;
    for (const item of h.journey.bench.items) item.level = 5;
    h.journey.relics.own = ['leaf', 'cloud', 'drop', 'calm'];
    return Object.assign(h, { presets: h.presets.map((p, i) => (i ? p : { ...p, ...set })) });
  }
  /** What he does about the blows that are on their way. */
  function mind(way, random) {
    const seen = new Map(),
      spec = ways[way];
    return (z, p, near, foe, goal) => {
      const due = near.filter((m) => m.warn > z.t && m.warn - z.t <= 6).sort((a, b) => a.warn - b.warn)[0];
      if (due) {
        const id = due.id + '/' + due.warn;
        // One robe gives a dash that only evades: whoever dodges takes it when the other one is not ready.
        const free = z.t >= Math.max(p.dash, p.endDash),
          dash = spec.dodge && (free ? p.cool <= z.t : z.t >= dashFrom(p));
        if (!seen.has(id)) seen.set(id, random() < ((dash && spec.late) || spec.slip));
        if (seen.get(id)) return { keys: key.cast };
        if (dash) return { keys: key.dash, to: due };
        if (z.t >= p.endDash) return { keys: key.slash };
        return { keys: 0 };
      }
      // Whoever presses just before a blow has spoilt his guard.
      const calm = !near.some((m) => m.warn > z.t && m.warn - z.t < 32);
      if (spec.chase && calm && foe && distance(p, foe) < 5) {
        const age = z.t - p.endDash;
        if (age >= -1 && age <= 6) return { keys: key.slash, to: foe };
        const done = p.hitAt < z.t && (p.combo === 3 || p.anim === 'parry_1' || z.t > p.comboUntil);
        if (done && z.t >= Math.max(p.dash, p.endDash)) return { keys: key.dash, to: foe };
      }
      if (spec.sprint && goal && distance(p, goal) > 6 && z.t >= dashFrom(p) && !near.some((m) => m.warn > z.t && m.warn - z.t < 20))
        return { keys: key.dash, to: goal };
      return { keys: z.t >= p.cast && p.until <= z.t + 20 ? key.cast : 0 };
    };
  }
  const steer = (p, way, stop) => {
    const d = way ? distance(p, way) : 0;
    return d > stop ? { x: (way.x - p.x) / d, z: (way.z - p.z) / d } : { x: 0, z: 0 };
  };

  /** Whoever dashes through an enemy stands where he comes out within reach again: a dash is five metres long. */
  const reach = (way, near) => (ways[way].chase ? Math.min(2.5, moves[calling].start - 0.15) : Math.min(near, moves[calling].hold));
  const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
  /** A place beside the goal without a sign of the bell and without its fire, as in world-dungeons.mjs. */
  function footing(ground, p, goal, beside, t) {
    const hot = (q) => ground.some((g) => g.blow && (t < g.lands || g.kind === 'fire') && covers(g, q, 0.3)),
      d = distance(p, goal);
    if (!hot(p) && (d <= beside + 0.1 || !hot(offset(goal, toward(goal, p), beside)))) return d > beside + 0.1 ? goal : undefined;
    const spots = turns.map((turn) => offset(goal, toward(goal, p) + turn, beside));
    return spots.find((q) => !hot(q)) ?? (hot(p) ? offset(p, toward(goal, p), 3) : undefined);
  }
  /** The boat is led around the ferryman and not under his blow. */
  function around(p, to, m) {
    const d = distance(p, to),
      along = ((m.x - p.x) * (to.x - p.x) + (m.z - p.z) * (to.z - p.z)) / Math.max(0.01, d);
    if (along <= 0 || along >= d || distance(m, offset(p, toward(p, to), along)) > 4.4) return to;
    const side = Math.sin(toward(m, to) - toward(m, p)) < 0 ? -1 : 1;
    return offset(m, toward(m, p) + side * 0.6, 5.4);
  }
  /** Health that blows have taken from him, less what a jade has brought back. */
  const blood = (z) => z.events.reduce((n, e) => n + (e.type === 'hit' && e.hurt ? e.amount : e.type === 'heal' ? -e.amount : 0), 0);
  /** The same for a lord of the Tower. His blows are plates on the floor: whoever stands on one that no guard turns leaves it,
   * and the others are answered as those of anybody else. */
  function great(set, way, stage, seed, mortal) {
    const kind = lordKinds[stage - 5],
      room = new lordRooms[kind]({ id: 'measure', v: 1, kind, step: 0, hard: false, seed, members: ['p'], expires: Infinity }, 0),
      z = room.zone,
      p = z.join('p', hero(set), room.door(0)),
      think = mind(way, dice(seed * 7919 + stage)),
      hold = reach(way, 1.7);
    let lost = 0;
    while (!room.won && z.t < room.deadline && !p.dead) {
      const view = room.view().lord,
        { strokes, away } = view,
        [boss] = room.enemies,
        flee = refuge(strokes.filter((s) => s.firm && s.ends >= z.t), p, z.t),
        foe = away || flee ? undefined : boss,
        blow = nextBlow(strokes, p, z.t),
        near = blow ? [{ id: blow.id, warn: blow.warn, x: boss.x, z: boss.z }] : [],
        act = think(z, p, near, foe, undefined);
      p.lastInput = z.t;
      // Among her shadows he strikes the fox by hand, and nothing before he is beside her.
      const looks = searching(view) && !flee && !blow,
        beside = foe && distance(p, foe) <= hold + 0.3,
        keys = looks ? (beside ? key.slash : 0) : act.keys === key.cast && (flee || away) ? 0 : act.keys;
      p.input = { ...steer(p, flee ?? act.to ?? foe, flee || act.to ? 0.1 : hold), keys };
      z.step();
      lost += blood(z);
      z.events.length = 0;
      if (!mortal && p.hp < 40) p.hp = 80;
    }
    return { won: room.won, seconds: z.t / HZ, blood: (lost * 60 * HZ) / z.t };
  }
  /** Seconds until the lord falls. Without `mortal` he is healed before he falls, so only the pace is measured. */
  function lord(set, way, stage, seed, mortal = false) {
    if (stage > 4) return great(set, way, stage, seed, mortal);
    const kind = stage < 2 ? 'kiln' : 'palace',
      step = stage < 2 ? stage : stage - 2;
    const room = new Encounter({ id: 'measure', v: 1, kind, step, hard: false, seed, members: ['p'], expires: Infinity }, 0),
      z = room.zone,
      p = z.join('p', hero(set), { x: 0, z: 33 }),
      think = mind(way, dice(seed * 7919 + stage));
    const hold = reach(way, 1.7);
    let lost = 0;
    while (!room.won && z.t < room.deadline && !p.dead) {
      const v = room.view(),
        alive = room.enemies.filter((e) => e.hp > 0),
        boss = alive.find((e) => v.hint.includes(e.name)) ?? alive[0];
      let to = boss;
      if (v.shield) {
        to = v.marks.find((m) => !m.done) ?? to;
        if (stage === 2 && v.marks[0].done) to = around(p, to, boss);
        if (v.choice) room.choose(p, 'boat');
      }
      const goal = footing(v.ground ?? [], p, to, to === boss ? hold : 0.35, z.t);
      const act = v.shield && stage === 2 && v.hint.startsWith('Chuông sáng') && !goal ? { keys: key.slash } : think(z, p, room.enemies, v.shield ? undefined : boss, goal);
      p.lastInput = z.t;
      p.input = { ...steer(p, act.to ?? goal, 0.1), keys: v.shield && act.keys === key.cast ? 0 : act.keys };
      z.step();
      lost += blood(z);
      z.events.length = 0;
      if (!mortal && p.hp < 40) p.hp = 80;
    }
    return { won: room.won, seconds: z.t / HZ, blood: (lost * 60 * HZ) / z.t };
  }
  /** Enemies per minute in the six clearings of the bamboo. */
  function forest(set, way, seed) {
    const z = new Zone('shore', 'relics/' + seed),
      random = dice(seed * 104729),
      p = z.join('p', hero(set), offset(origin, random() * Math.PI * 2, 2)),
      think = mind(way, random),
      hold = reach(way, moves[calling].hold);
    let camp = 0,
      kills = 0,
      lost = 0,
      falls = 0;
    p.lightStep = false;
    for (const end = minutes * 60 * HZ; z.t < end; ) {
      if (p.dead) {
        if (z.respawn(p)) falls++;
      } else {
        const near = [];
        for (const m of z.mobs.values()) if (m.kind !== 'dummy' && m.kind !== 'gate' && z.visible(m) && distance(p, m) < 13) near.push(m);
        near.sort((a, b) => distance(p, a) - distance(p, b));
        const foe = near[0];
        if (!foe) {
          const id = hunt({ camps: z.activeCamps.filter((i) => i < 6) }, p);
          if (id) camp = Number(id.slice(4));
          else if (distance(p, camps[camp]) < 4) camp = (camp + 1) % 6;
        }
        const act = think(z, p, near, foe, foe ?? camps[camp]);
        // Nobody who only walks by has to hit first: the way of this bot is to strike whatever stands in his reach.
        const keys = act.keys === key.cast && !(foe && distance(p, foe) < moves[calling].cast) ? 0 : act.keys;
        p.lastInput = z.t;
        p.input = { ...steer(p, act.to ?? foe ?? camps[camp], act.to ? 0.1 : foe ? hold : 0.6), keys };
      }
      z.step();
      lost += blood(z);
      z.events.length = 0;
      for (const { grants } of z.settlements.splice(0)) if (grants?.p?.kind === 'mob') kills++;
    }
    return { perMinute: kills / minutes, falls, blood: lost / minutes };
  }

  const singles = [...Object.keys(robes).map((robe) => ({ robe })), ...Object.keys(jades).map((jade) => ({ jade }))],
    pairs = values.pairs === '1' ? Object.keys(robes).flatMap((robe) => Object.keys(jades).map((jade) => ({ robe, jade }))) : [];
  const all = [...singles, ...pairs],
    named = (set) => [set.robe, set.jade].filter(Boolean).join('+');
  assert(asked.every((s) => all.some((set) => named(set) === s)), 'Unknown set');
  const rows = [],
    tries = Array.from({ length: seeds }, (_, i) => i),
    more = Array.from({ length: 16 * seeds }, (_, i) => seeds + i + 1);
  for (const way of Object.keys(ways)) {
    let base;
    // Two pieces at once in the quickest ways, and in every way with the piece that adds a dash.
    const usual = way === 'guard' || way === 'press' ? all : all.filter((s) => singles.includes(s) || s.robe === 'shade');
    for (const set of [{}, ...(asked.length ? all.filter((s) => asked.includes(named(s))) : usual)]) {
      const fights = stages.map((stage) => tries.map((i) => lord(set, way, stage, i + 1)));
      const roads = Array.from({ length: hunts }, (_, i) => forest(set, way, i + 1));
      const row = {
        calling,
        way,
        set: named(set) || 'none',
        lords: fights.map((list) => mean(list.map((f) => f.seconds))),
        stuck: fights.flat().filter((f) => !f.won).length,
        // How often he wins alone when nobody heals him.
        won: pairs.includes(set) ? [] : stages.map((stage) => tries.filter((i) => lord(set, way, stage, i + 1, true).won).length),
        fights: fights.map((list) => list.map((f) => f.seconds)),
        roads: roads.map((r) => r.perMinute),
        hunt: mean(roads.map((r) => r.perMinute)),
        falls: mean(roads.map((r) => r.falls)),
        blood: [mean(fights.flat().map((f) => f.blood)), mean(roads.map((r) => r.blood))],
      };
      base ??= row;
      const total = (r) => tries.map((i) => r.fights.reduce((sum, list) => sum + list[i], 0)),
        each = row.fights.map((list, i) => {
          const found = gain(base.fights[i], list);
          if (seeds < 12 || found.most <= limit) return found;
          const often = (worn) => more.map((seed) => lord(worn, way, stages[i], seed).seconds);
          return { ...gain(often({}), often(set)), was: found.most };
        }),
        whole = gain(total(base), total(row)),
        road = gain(row.roads, base.roads);
      Object.assign(row, { lordFaster: whole.most, eachFaster: each.map((g) => g.most), huntFaster: road.most, again: each.map((g) => g.was) });
      Object.assign(row, { sure: Math.max(whole.sure, road.sure, ...each.map((g) => g.sure)) });
      rows.push(row);
    }
  }
  return { rows, lords: Object.values(fights), first: singles.length };
}

if (!isMainThread) parentPort.postMessage(await measure(workerData));
else {
  const parts = await Promise.all(
    ['sword', 'fist', 'seal'].map(
      (calling) =>
        new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: calling, argv: process.argv.slice(2) });
          w.once('message', resolve);
          w.once('error', reject);
        }),
    ),
  );
  const rows = parts.flatMap((p) => p.rows),
    one = (n) => Math.round(n * 10) / 10;
  mkdirSync('artifacts/world-play', { recursive: true });
  writeFileSync('artifacts/world-play/' + values.log + '.json', JSON.stringify({ seeds, hunts, minutes, limit, rows }, null, 1));
  console.table(
    rows
      .filter((r) => !r.set.includes('+'))
      .map((r) => ({
        ...{ calling: r.calling, way: r.way, set: r.set, 'lords %': one(r.lordFaster), 'each %': r.eachFaster.map(one).join(' ') },
        ...{ won: r.won.join(' '), stuck: r.stuck, 'hunt %': one(r.huntFaster), perMinute: one(r.hunt), falls: one(r.falls), 'health/min': r.blood.map(one).join(' ') },
      })),
  );
  const top = (what) =>
    [...rows].sort((a, b) => b[what] - a[what]).slice(0, 12).map((r) => [r.calling, r.way, r.set, one(r[what]) + '%'].join(' '));
  console.log('Fastest at the lords:\n ' + top('lordFaster').join('\n '));
  console.log('Fastest in the bamboo:\n ' + top('huntFaster').join('\n '));
  const single = rows.flatMap((r) => r.eachFaster.map((much, i) => ({ much, says: [r.calling, r.way, r.set, 'lord', stages[i], one(much) + '%'].join(' ') })));
  single.sort((a, b) => b.much - a.much);
  console.log('Fastest at a single lord:\n ' + single.slice(0, 12).map((s) => s.says).join('\n '));
  for (const r of rows)
    r.again.forEach((was, i) => was && console.log(r.calling, r.way, r.set, 'lord', stages[i], 'looked', one(was) + '%, and with', 16 * seeds, 'others it is', one(r.eachFaster[i]) + '%'));
  assert(rows.every((r) => !r.stuck), 'Some lord was never beaten');
  for (const r of rows) {
    const says = [r.calling, r.way, r.set, 'is faster by more than', limit, 'percent:', one(r.lordFaster), r.eachFaster.map(one), one(r.huntFaster)].join(' ');
    assert(r.sure <= limit, says);
    if (seeds >= 12) assert(Math.max(r.lordFaster, ...r.eachFaster) <= limit, says);
    if (hunts >= 12) assert(r.huntFaster <= limit, says);
  }
  // A piece may also make the quickest way quicker still, or another one the quickest.
  const total = (r) => r.lords.reduce((a, b) => a + b, 0);
  const verdict = ['sword', 'fist', 'seal'].flatMap((calling) => {
    const mine = rows.filter((r) => r.calling === calling),
      best = (set, of, pick) => pick(...mine.filter((r) => r.set === set).map(of));
    return [...new Set(mine.map((r) => r.set))].map((set) => ({
      ...{ calling, set },
      lords: one(100 * (best('none', total, Math.min) / best(set, total, Math.min) - 1)),
      hunt: one(100 * (best(set, (r) => r.hunt, Math.max) / best('none', (r) => r.hunt, Math.max) - 1)),
    }));
  });
  verdict.sort((a, b) => Math.max(b.lords, b.hunt) - Math.max(a.lords, a.hunt));
  console.log('Percent faster than the quickest way without anything, the fastest sets first');
  console.table(verdict.slice(0, 12));
  for (const v of verdict) assert(Math.max(v.lords, v.hunt) <= limit, [v.calling, v.set, 'makes the quickest way too quick:', v.lords, v.hunt].join(' '));
  console.log('No treasure and no pair makes a lord or the bamboo faster by more than ' + limit + ' percent');
}
