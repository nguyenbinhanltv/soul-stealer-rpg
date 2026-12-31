/** Reproducible 20-minute hunts using the actual movement, mob, combat and reward rules.
 * Independent from the browser test: no network, database, rendering or simulated menu latencies. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    goals: { type: 'boolean' },
    preview: { type: 'boolean' },
    classes: { type: 'boolean' },
    // The calling whose hunts are run with one skill and then with all four, with the same gear and the same seeds.
    skills: { type: 'string' },
    // With --skills: his Q keeps his feet where they are, as with the switch skills_still.
    still: { type: 'boolean' },
    // The callings beside each other, and every one with all four skills of his.
    skilled: { type: 'boolean' },
    breakdown: { type: 'boolean' },
    spacing: { type: 'boolean' },
    timing: { type: 'boolean' },
    scenario: { type: 'string', default: 'win' },
    trips: { type: 'string', default: '60' },
    sizes: { type: 'string', default: '1,2,4' },
    log: { type: 'string', default: 'balance' },
    routes: { type: 'string', default: 'paired' },
    // Switches of WORLD_FEATURES for every hero of the routes. Doors open as soon as their tu vi are there.
    features: { type: 'string', default: '' },
    // Tu vi with which every hero of the routes begins.
    from: { type: 'string', default: '0' },
    // A rift every ten minutes, two in a trip. Whoever is near one stays until it closes.
    rifts: { type: 'boolean' },
  },
});
assert(['paired', 'roam', 'trails'].includes(values.routes));
assert(['win', 'miss', 'loss', 'cross'].includes(values.scenario));
assert(!values.classes || (!values.goals && values.scenario === 'win'));
assert(!values.skills || (!values.goals && !values.classes && !values.features && values.scenario === 'win'));
assert(!values.still || values.skills, '--still needs --skills');
assert(!(values.spacing || values.timing || values.skilled) || values.classes);
assert(values.scenario === 'win' || (values.preview && !values.goals));
const scenario = values.scenario;
const trips = Number(values.trips),
  sizes = values.sizes.split(',').map(Number);
assert(Number.isSafeInteger(trips) && trips > 0 && trips <= 60);
assert(sizes.every((n) => Number.isInteger(n) && n >= 1 && n <= 30));
assert(!values.breakdown || (values.classes && values.preview && sizes.every((n) => n === 1)),
  'Use --classes --preview --sizes=1 for a single source of damage and rewards');
assert(/^[a-zA-Z0-9_-]+$/.test(values.log));

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const modules = await Promise.all(
  ['zone', 'protocol', 'build', 'shore', 'route', 'journey', 'progression', 'story', 'heritage', 'arts', 'callings', 'skills', 'crafts/craft', 'crafts/sword', 'crafts/fist', 'crafts/seal', 'rift', '../ui/words', '../i18n/index'].map((part) =>
    loader.ssrLoadModule('/src/world/' + part + '.ts'),
  ),
);
const [
  { Zone, equip },
  { HZ, key, slotKeys },
  { craft, flag, freshHero, grant, recipes, level, monstersPerCredit },
  { places, origin, camps, distance, offset },
  { nextRecipe, hunt },
  { unlock, features, wantsField, applyField },
  { profile, progression, doors },
  { storyGoal, storyLoot },
  { echoLoot },
  { artLoot },
  { moves },
  { skillIn, homeOf, letsGo },
  { lackOf, switchOf },
  { flash, moon },
  { chain, out, quake, thunder, skills: { ward } },
  { grand, star },
  { Rift, prizes },
  { reader },
  { speakers, loadOpenWorld },
] = modules;
// What the page of a Vietnamese player says of a goal.
await loadOpenWorld('vi');
await loader.close();
/** When a careful player uses each of his skills: `near` counts whom he could meet so many metres around him, or around a circle,
 * `far` is how far the nearest one is, `lord` whether that of the gate is about, `coming` whether a blow falls in more than so many
 * ticks, `raised` the ward he stands behind, `circles` those of hers that stand, `again` the ticks until she can draw the next, and
 * `hung` the moon that he has cut, with `since` the ticks since then.
 * The first that he can use and that is worth it now is the one he presses. */
const habits = {
  sword: [
    ['f', () => true],
    ['r', { myriad: ({ near }) => near(8) > 1, wheel: ({ near }) => near(4) > 1 }],
    ['q', {
      thrust: ({ far }) => far < 4.6,
      moon: ({ far }) => far < moon.far,
      // On two of them if he can, and before it fades on one.
      moon_shut: ({ near, hung, since }) => near(moon.shut, hung.at) > (since > 45 || near(moon.far) < 2 ? 0 : 1),
    }],
    ['e', () => true],
  ],
  fist: [
    // Behind a ward he does no harm, so he waits for a blow that is on its way, and lets go once he has it or none comes any more.
    // The lord of the gate strikes through it.
    ['e', {
      ward: ({ near, lord, coming }) => near(3) > 1 && !lord && coming(ward.startup),
      ward_out: ({ near, raised, coming }) => near(out.reach[0]) > 0 && (raised.notches > 0 || !coming(0)),
    }],
    ['f', ({ near }) => near(chain.blow.reach) > 0],
    ['r', ({ near, lord }) => near(quake.reach) > (lord ? 0 : 1)],
    ['q', { rush: ({ far }) => far < moves.fist.cast, thunder: ({ far }) => far < thunder.reach }],
  ],
  seal: [
    // Whoever has come too close to her finds himself in the circle, and she is where it lay.
    ['q', {
      shift: ({ circles, near, p }) => circles.some((c) => distance(p, c) > 5 && near(c.radius) > near(c.radius, c) && near(2.4) > 1),
      // It is there without a circle, but then every beat of one runs along the way to it as well.
      star: ({ circles, far, again }) => far < star.far && (circles.length > 0 || again > HZ),
    }],
    ['r', ({ circles, near, lord }) => circles.some((c) => c.left > 3 && near(grand.radius, c) > (lord ? 0 : 1))],
    // Alone she wants it over with. In company, and against that lord, it is better left to burn until she can draw the next.
    ['f', ({ circles, near, again, alone, lord }) => ((alone && !lord) || again < HZ) && circles.some((c) => near(c.radius, c) > 0)],
    ['e', ({ coming }) => !coming(0)],
  ],
};
function skillNow(z, p, enemies) {
  const open = enemies.some((m) => z.stances.open(m, z.t) && distance(p, m) < flash.reach),
    wall = p.craft.ward,
    has = {
      p,
      near: (metres, around = p) => enemies.filter((m) => distance(around, m) < metres).length,
      circles: p.craft.circles,
      alone: z.people.size === 1,
      again: p.cast - z.t,
      far: distance(p, enemies[0]),
      lord: enemies.some((m) => m.kind === 'gate'),
      coming: (ticks) => enemies.some((m) => m.warn > z.t + ticks && distance(p, m) < 3.4),
      raised: wall,
      hung: p.craft.moon,
      since: p.craft.moon && z.t - p.craft.moon.began,
    };
  for (const [slot, worth] of habits[p.calling]) {
    const { id } = skillIn(p.calling, slot, p.craft),
      wants = worth[id] ?? worth;
    // What needs nothing but a ward is there while the ward rests.
    if (!letsGo(id) && (slot === homeOf(p.calling) ? p.cast : (p.rests[slot] ?? 0)) > z.t) continue;
    if (lackOf(p.calling, id, { craft: p.craft, open, place: { at: p, ground: z.ground(p) } }) || !wants(has)) continue;
    // A second press would let go of it.
    if ((id === 'wheel' && p.craft.wheel) || p.craft.moon?.shuts) continue;
    return slotKeys[slot];
  }
  return 0;
}
/** How often each stage of a Q that stays where it is has come, and how many it has struck: `[times, times it met somebody, foes]`. */
let met = {};
const landed = [];
function follow(z) {
  const { hit } = z;
  z.hit = (...all) => {
    const one = hit.apply(z, all);
    if (one) landed.push(one);
    return one;
  };
}
function counted(z) {
  for (const e of z.events) {
    const { amount, type } = e,
      { skill } = z.origins.get(e) ?? {};
    if (type !== 'act' || !['moon', 'thunder', 'star'].includes(skill)) continue;
    const foes = new Set(landed.filter(({ own }) => own === skill)).size,
      row = (met[skill + ' ' + amount] ??= [0, 0, 0]);
    row[0]++;
    row[1] += +(foes > 0);
    row[2] += foes;
  }
  landed.length = 0;
}
// A journey gives no strength, except by the realms. Those are measured with --features.
const journeys = features.filter((f) => f !== 'stature');
const chosen = values.features.split(',').filter(Boolean);
assert(chosen.every((f) => features.includes(f)), 'Unknown feature');
assert(!chosen.length || !(values.goals || values.classes), '--features is for the routes alone');
assert(values.from === '0' || chosen.length, '--from needs --features');
function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
const round = (n) => Math.round(n * 100) / 100;
const mean = (all) => all.reduce((sum, n) => sum + n, 0) / all.length;
function median(list) {
  const a = [...list].sort((a, b) => a - b);
  return a.length ? round((a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2) : null;
}

function practice(z, b, gate, finish) {
  const { p, hero: h, row, index, circuit } = b;
  b.hunting = false;
  if (p.dead) {
    if (z.respawn(p, !gate && !finish)) row.deaths++;
    return;
  }
  const now = round(z.t / HZ);
  const stone = !h.quests.includes('shrine') || (!h.rootKnown && h.xp >= 40);
  if (stone && distance(p, places.shrine) < 6 && p.combat <= z.t) {
    if (!h.quests.includes('shrine')) flag(h, 'shrine');
    else {
      craft(h, 'focus');
      row.root = now;
      equip(p, h);
    }
  }
  if (finish && distance(p, origin) < 3 && p.combat <= z.t) {
    if (!row.home) {
      row.home = now;
      if (!h.rootKnown && h.xp >= 40) craft(h, 'focus');
      for (let id = nextRecipe(h); id; id = nextRecipe(h)) {
        const [xp, ash] = recipes[id];
        if (h.xp < xp || h.ash < ash) break;
        craft(h, id);
        row.purchases.push(id);
        row.spent += ash;
      }
      equip(p, h);
    }
    return;
  }

  const enemies = [];
  for (const m of z.mobs.values()) {
    if (m.kind !== 'dummy' && z.visible(m) && distance(p, m) < 11) enemies.push(m);
  }
  enemies.sort((a, b) => distance(p, a) - distance(p, b));
  const foe = enemies[0];
  b.hunting = !stone && !gate && !finish;
  b.engaged = !!foe;
  if (values.breakdown) {
    // The movement decision holds for 4–6 ticks. A cast or auto swing can choose a different target.
    if (b.hunting && foe && b.focus !== foe) {
      row.decisions.picks++;
      if (b.focus && z.visible(b.focus)) row.decisions.switches++;
    }
    b.focus = b.hunting ? foe : undefined;
  }
  let dest;
  if (finish) dest = origin;
  else if (stone) dest = places.shrine;
  else if (gate) dest = offset(places.gate, Math.PI + index * 2.4, 1.6);
  else if (foe) dest = foe;
  else if (b.opposite) {
    if (distance(p, camps[b.camp]) < 5) b.camp = circuit[(circuit.indexOf(b.camp) + 1) % circuit.length];
    dest = camps[b.camp];
  } else {
    // Both routes see the same camp information as the HUD. Leave the gate once a round finishes.
    const id = hunt({
      camps: z.activeCamps.filter((i) => circuit.includes(i)),
      areaPreview: z.areaPreview || undefined,
      campWait: z.campWait?.map((time, i) => circuit.includes(i) ? time : 0),
    }, p);
    if (id) b.camp = Number(id.slice(4));
    if (!id && distance(p, camps[b.camp]) < 4) b.camp = circuit[(circuit.indexOf(b.camp) + 1) % circuit.length];
    dest = camps[b.camp];
  }
  const d = distance(p, dest);
  const warn = enemies.some((a) => a.kind !== 'gate' && a.warn > z.t && a.warn <= z.t + 8);
  // The test samples every 4–6 ticks. Like a person, a careful bot can queue a
  // button during recovery instead of relying on hitting one exact idle tick.
  const inRange = foe && (!values.timing || (distance(p, foe) < moves[p.calling].far && p.until <= z.t + 30));
  const keys = warn ? key.slash : foe && p.craft ? skillNow(z, p, enemies) : inRange && p.cast <= z.t ? key.cast : 0;
  const stop = values.spacing && dest === foe ? moves[p.calling].hold : 0.6;
  const scale = d > stop ? 1 / Math.max(1, d) : 0;
  p.input = { x: (dest.x - p.x) * scale, z: (dest.z - p.z) * scale, keys };
  p.lastInput = z.t;
}

/** Partition every tick, including the trip to the gate, without changing any movement or targeting rule. */
function observe(b, z, gate, finish) {
  const { p, focus, row } = b;
  let phase;
  if (p.dead) phase = 'down';
  else if (finish) phase = 'return';
  else if (gate) phase = z.gate.phase === 'fight' ? 'gateFight' : z.gate.phase === 'calling' ? 'calling' : 'gateApproach';
  else if (!b.hunting) phase = 'other';
  else if (!focus) phase = 'search';
  else if (!z.visible(focus)) phase = 'lost';
  else if (distance(p, focus) > moves[p.calling].start) phase = 'closing';
  else phase = 'inRange';
  row.seconds[phase]++;
  b.phase = phase === 'gateFight' ? 'gate' : b.hunting && !gate && !finish && !p.dead ? 'camp' : 'other';
}

function record(b, z) {
  if (b.phase === 'other') return;
  const counting = b.phase === 'gate' ? b.row.gateHits : b.row.fieldHits;
  for (const e of z.events) {
    if (e.type === 'swing') counting.swings++;
    if (e.type === 'shield') counting.shields++;
    if (e.type === 'hit' && !e.hurt && e.amount > 0) {
      counting.hits++;
      counting.damage += e.amount;
    }
  }
}

const campSeconds = (r) => r.seconds.search + r.seconds.lost + r.seconds.closing + r.seconds.inRange;

function breakdown(rows) {
  const medians = (name) => Object.fromEntries(Object.keys(rows[0][name])
    .map((key) => [key, median(rows.map((r) => r[name][key]))]));
  const camp = rows.map(campSeconds);
  assert(camp.every((n) => n > 0));
  return {
    seconds: medians('seconds'), decisions: medians('decisions'), fieldHits: medians('fieldHits'),
    gateHits: medians('gateHits'), gateXP: median(rows.map((r) => r.xp - r.mobs)),
    mobs: medians('kills'), campSeconds: median(camp),
    killsPerCampMinute: median(rows.map((r, i) => r.kills.camp * 60 / camp[i])),
  };
}

/** Paired arithmetic means, separate from the median XP/h target. Split the change in time × rate
 * symmetrically so that neither class gets all the interaction. Count every other reward separately. */
function paired(rows, sword) {
  const sum = { time: 0, rate: 0, outside: 0, total: 0 };
  let below = 0;
  assert.equal(rows.length, sword.length);
  for (const [i, row] of rows.entries()) {
    const base = sword[i];
    assert.equal(base.seed, row.seed);
    assert.deepEqual(base.start, row.start);
    const a = campSeconds(base), b = campSeconds(row);
    const before = base.kills.camp / a, after = row.kills.camp / b;
    const change = row.xp - base.xp;
    if (change < 0) below++;
    sum.time += (b - a) * (after + before) / 2;
    sum.rate += (after - before) * (b + a) / 2;
    sum.outside += change - (row.kills.camp - base.kills.camp);
    sum.total += change;
  }
  assert(Math.abs(sum.time + sum.rate + sum.outside - sum.total) < 1e-6);
  const meanXPPerHour = Object.fromEntries(Object.entries(sum)
    .map(([k, v]) => [k, round(v * 3600 / tripSeconds / rows.length)]));
  return { below, meanXPPerHour };
}

function measure(b, z) {
  const { row, p, circuit } = b;
  const track = row.track ??= {
    from: 'dock', direction: b.opposite ? 'reverse' : 'nearest',
    circuit: circuit.map(i => i + 1), camps: [], active: 0, fight: 0, travel: 0, metres: 0, empty: 0, waits: 0, gaps: [],
  };
  if (!b.hunting || p.dead || p.home) {
    b.rest = b.last = b.empty = undefined;
    return;
  }
  const gap = !b.engaged;
  if (b.last) track.metres += distance(p,b.last);
  b.last = {x:p.x,z:p.z};
  track.active++;
  if (gap) {
    track.travel++;
    if (track.fight) b.rest = (b.rest ?? 0) + 1;
  } else {
    track.fight++;
    if (b.rest > HZ) track.gaps.push(round(b.rest/HZ));
    b.rest = 0;
  }
  const empty = !z.activeCamps.some(i => circuit.includes(i));
  if (empty) {
    track.empty++;
    if (!b.empty) track.waits++;
  }
  b.empty = empty;
  if (z.t % 12 === 0) {
    const at = circuit.find(i => distance(p,camps[i]) < 10);
    if (at !== undefined && track.camps.at(-1) !== at+1) track.camps.push(at+1);
  }
}
function finishTrack(row) {
  const a = row.track;
  a.metres = round(a.metres);
  a.emptyPercent = round(100*a.empty / Math.max(1,a.active));
  for (const field of ['active','fight','travel','empty']) a[field] = round(a[field]/HZ);
  a.longestGap = Math.max(0,...a.gaps);
  a.firstForge = row.purchases.length ? row.home : null;
  a.to = row.home ? 'forge' : 'road';
}

const tripSeconds = 20 * 60;
function run(route, size, seconds = tripSeconds, expanded = false, calling, skilled = false) {
  const circuit =
    values.routes === 'roam'
      ? camps.map((_, i) => i)
      : route === 'forest'
        ? [0, 1, 2, 3, 4, 5]
        : values.routes === 'trails'
          ? [6, 7, 8]
          : [0, 1, 5, 6, 7, 8];
  const heroes = Array.from({ length: size }, (_, index) => freshHero('Test ' + index));
  if (expanded || chosen.length) for (const h of heroes) unlock(h, expanded ? journeys : chosen, 0);
  if (chosen.length)
    for (const h of heroes) {
      h.xp = Number(values.from);
      h.journey.book.passed = doors.filter((d) => h.xp >= d.xp).length;
    }
  // Seconds of the whole campaign until each realm, whether or not it is worth anything.
  const climbs = heroes.map(() => [0]);
  const rows = [];
  for (let trip = 1; trip <= (values.goals ? 1 : trips); trip++) {
    const z = new Zone('shore', route + '/' + trip, !!values.preview);
    if (values.rifts) z.rift = new Rift(5 * 60 * HZ);
    const players = heroes.map((saved, index) => {
      const seed = 1234 + index * 701 + trip * 13411;
      // Reset every trial to the same milestone. Keep equipment, level, mastery,
      // spawn offsets, control cadence and loot seeds paired across callings.
      const hero = calling ? freshHero(saved.name, calling) : saved;
      if (calling) {
        unlock(hero, ['realm', 'classes', ...(skilled ? ['skills', switchOf[calling], ...(values.still ? ['skills_still'] : [])] : [])], 0);
        hero.xp = 480;
        hero.ash = 96;
        flag(hero, 'shrine');
        for (const id of ['focus', 'link', 'sun']) craft(hero, id);
      }
      const p = z.join('h' + index, hero, calling ? offset(origin, dice(seed)() * Math.PI * 2, 1.5 + index) : origin);
      if (calling) {
        assert.equal(p.calling, calling);
        assert.equal(!!p.craft, skilled);
        assert.equal(hero.ash, 0);
        assert.deepEqual(Object.values(hero.mastery), [0, 0, 0]);
      }
      const row = {
        trip,
        ...(values.breakdown && {
          seconds: { down: 0, return: 0, gateApproach: 0, calling: 0, gateFight: 0, search: 0, lost: 0, closing: 0, inRange: 0, other: 0 },
          kills: { camp: 0, gate: 0, other: 0 },
          decisions: { picks: 0, switches: 0 },
          fieldHits: { swings: 0, hits: 0, damage: 0, shields: 0 },
          gateHits: { swings: 0, hits: 0, damage: 0, shields: 0 },
        }),
        ...(calling && { calling, seed, start: { x: p.x, z: p.z } }),
        route,
        size,
        index,
        initial: hero.xp,
        balance: hero.ash,
        level: level(hero.xp),
        mobs: 0,
        gate: 0,
        late: 0,
        ...(values.rifts && { rift: 0, riftXp: 0, riftAsh: 0, riftSeconds: [] }),
        deaths: 0,
        spent: 0,
        purchases: [],
        home: null,
        root: null,
        linkReady: null,
      };
      const random = dice(seed);
      return { p, hero, row, index, random, circuit, camp: circuit[0] };
    });
    const opposite = scenario === 'cross' ? {
      p:z.join('other',structuredClone(heroes[0])), hero:undefined,
      row:{deaths:0,spent:0,purchases:[]}, index:size, circuit:[...circuit].reverse(),
      camp:circuit.at(-1), opposite:true,
    } : undefined;
    if (opposite) opposite.hero = opposite.p.hero;
    if (skilled && values.still) follow(z);
    let fought = false,
      gateAt = 0,
      gateTime = 0;
    while (z.t < seconds * HZ) {
      const finish = z.t >= (seconds - 60) * HZ;
      // A passer-by rings the actual gate and leaves. In a miss we stay on the hunt.
      // A late attempt arrives with 55 seconds left. Neither case edits HP, drops or event clocks.
      if (route === 'gate' && (scenario === 'miss' || scenario === 'loss') && z.t === 145 * HZ) {
        const other = z.join('caller',freshHero('Caller'),places.gate);
        other.auto = false;
      }
      const gate = route === 'gate' && scenario !== 'miss' && !fought && z.t >= 6 * 60 * HZ;
      if (opposite && z.t % 5 === 0) practice(z,opposite,false,finish);
      for (const b of players) {
        // Stagger inputs, including from co-located players, while retaining the same cadence per paired trial.
        if ((z.t + b.index) % (4 + (trip % 3)) === 0) practice(z, b, gate, finish);
        if (values.breakdown) observe(b, z, gate, finish);
      }
      z.step();
      if (skilled && values.still) counted(z);
      if (values.breakdown) record(players[0], z);
      if (values.preview) {
        if (z.people.has('caller')) z.remove('caller');
        if (opposite) measure(opposite, z);
        for (const b of players) measure(b, z);
      }
      z.events.length = 0;
      const rift = z.rift?.now;
      if (rift?.over === z.t) for (const { row } of players) row.riftSeconds.push(round((z.t - rift.began) / HZ));
      if (z.gate.phase === 'calling' && !gateAt) gateAt = z.t;
      if (z.gate.phase === 'rest' && !fought) {
        fought = true;
        gateTime = round((z.t - gateAt) / HZ);
        if (values.preview) for (const b of players) b.row.outcome = z.gateInfo(b.p.id).share;
      }
      for (const event of z.settlements.splice(0)) {
        for (const { p, hero, row, random, phase } of players) {
          if (expanded) {
            for (const e of event.field ?? []) if (e.id === p.id && wantsField(hero, e)) applyField(hero, e);
          }
          const reward = event.grants[p.id];
          if (!reward) continue;
          if (expanded) {
            storyLoot(hero, reward);
            echoLoot(hero, reward);
            artLoot(hero, reward);
          }
          grant(hero, reward, random);
          if (reward.kind === 'mob') {
            row.mobs++;
            if (values.breakdown) row.kills[phase]++;
          } else if (reward.kind === 'gate' || reward.kind === 'late') row[reward.kind]++;
          else if (reward.kind === 'rift') {
            const { xp = 0, ash = 0 } = prizes[reward.prize];
            row.rift++;
            row.riftXp += xp;
            row.riftAsh += ash;
          }
          if (chosen.length) hero.journey.book.passed = doors.filter((d) => hero.xp >= d.xp).length;
          for (const climb = climbs[row.index]; climb.length <= progression(hero.xp, doors.length).rank; )
            climb.push(round((trip - 1) * seconds + z.t / HZ));
          equip(p, hero);
          if (!hero.owned.includes('link') && hero.xp >= 180 && hero.ash >= 36 && hero.rootKnown)
            row.linkReady ??= round(z.t / HZ);
        }
      }
    }
    if (opposite) {
      finishTrack(opposite.row);
      players[0].row.other = opposite.row.track;
    }
    for (const { row, hero } of players) {
      const xp = hero.xp - row.initial;
      if (values.breakdown) {
        assert.equal(Object.values(row.seconds).reduce((a, b) => a + b, 0), seconds * HZ);
        assert.equal(row.kills.camp + row.kills.gate + row.kills.other, row.mobs);
        for (const phase of Object.keys(row.seconds)) row.seconds[phase] = round(row.seconds[phase] / HZ);
      }
      const ash = hero.ash - row.balance + row.spent;
      const { riftXp = 0, riftAsh = 0 } = row;
      assert.equal(xp, row.mobs + 60 * row.gate + 20 * row.late + riftXp);
      assert(ash >= Math.floor(row.mobs / monstersPerCredit) + 12 * row.gate + 4 * row.late + riftAsh);
      assert(row.gate + row.late <= 1);
      if (expanded) {
        const reached = profile(hero);
        const goal = storyGoal(hero),
          next = goal && reader(speakers.vi, hero)(goal.said);
        assert.ok(next && reached && hero.rootKnown, 'No clear next step');
        const copy = structuredClone(hero);
        unlock(copy, [], 0);
        assert.equal(profile(copy), undefined);
        unlock(copy, journeys, 0);
        assert.equal(profile(copy).title, reached.title);
        assert.deepEqual(storyGoal(copy), goal);
        assert.deepEqual(copy.owned, hero.owned);
        Object.assign(row, { realm: reached.title, next, remaining: reached.remaining });
      }
      if (values.preview) {
        finishTrack(row);
        if (route === 'gate' && scenario === 'miss') assert.equal(row.outcome, 'missed');
        if (route === 'gate' && scenario === 'loss') assert.equal(row.outcome, 'effort');
      }
      rows.push({ ...row, gateTime, xp, ash, mastery: { ...hero.mastery }, seals: hero.seals, after: hero.xp, rank: level(hero.xp), reserve: hero.ash });
    }
    if (trip % 10 === 0) console.log('completed', route, size, trip);
  }
  for (const row of rows) row.climb = climbs[row.index];
  return rows;
}

/** How many trips brought how much of something. */
const tally = (list) => list.reduce((all, n) => ({ ...all, [n]: (all[n] ?? 0) + 1 }), {});
function report(rows) {
  // Campaigns carry progress between outings. Count only a hero's first
  // purchase, including earlier trips on which they came home empty-handed.
  const first = new Map();
  if (values.preview) {
    for (const row of rows) {
      const id = values.classes ? row.trip + '/' + row.index : row.index;
      const start = values.classes ? 0 : (row.trip - 1) * tripSeconds;
      if (row.track.firstForge !== null && !first.has(id)) first.set(id, start + row.track.firstForge);
    }
  }
  const pick = (col, trip) =>
    median(
      rows
        .filter((r) => !trip || r.trip === trip)
        .map((r) => r[col])
        .filter(Number.isFinite),
    );
  return {
    players: rows[0].size,
    route: rows[0].route,
    ...(values.preview && {
      outcomes: Object.fromEntries(['full','late','effort','missed'].map(k => [k,rows.filter(r => r.outcome === k).length])),
      empty: round(100 * rows.reduce((s,r) => s+r.track.empty,0)/Math.max(1,rows.reduce((s,r) => s+r.track.active,0))),
      waits: rows.reduce((s,r) => s+r.track.waits,0),
      gapSeconds: median(rows.flatMap(r => r.track.gaps)),
      longestGap: Math.max(...rows.map(r => r.track.longestGap)),
      firstForge: median([...first.values()]),
      slowest: Math.min(...rows.map(r => r.xp * 3)),
    }),
    count: rows.length,
    xpHour: median(rows.map((r) => r.xp * 3)),
    ashHour: median(rows.map((r) => r.ash * 3)),
    // Middle values of so few come in steps, so a small change is seen in the mean alone.
    meanXpHour: round(mean(rows.map((r) => r.xp * 3))),
    meanAshHour: round(mean(rows.map((r) => r.ash * 3))),
    ...(values.rifts && { rifts: tally(rows.map((r) => r.rift)), riftSeconds: median(rows.flatMap((r) => r.riftSeconds)) }),
    deaths: pick('deaths'),
    rootAt: pick('root', 1),
    readyAt: pick('linkReady', 1),
    forgedFirst: rows.filter((r) => r.trip === 1 && r.purchases.includes('link')).length,
    gate: rows.filter((r) => r.gate).length,
    late: rows.filter((r) => r.late).length,
    gateSeconds: pick('gateTime'),
    missedReturn: rows.filter((r) => !r.home).length,
    day7: pick('after', 14),
    day30: pick('after', 60),
    ...(!values.classes && {
      realmsAt: [1, 2, 3, 4].map((rank) => median(rows.filter((r) => r.trip === 1).map((r) => r.climb[rank]).filter(Number.isFinite))),
    }),
  };
}
const gap = (a, b) => (Math.min(a, b) > 0 ? round((Math.abs(a - b) * 100) / Math.min(a, b)) : null);
// Sensitivity of the payouts only, keeping the original trip duration and level.
// This is separate from the 60 Hz simulation. Discard partial credits carried
// over from an earlier trip to project the minimum amount of ash from zero.
function projected(pairs, monsterPercent, payGate = true) {
  const routes = [0, 1].map((i) => {
    const projected = pairs.map((pair) => {
      const row = pair[i];
      const kills = Math.floor((row.mobs * monsterPercent) / 100);
      const gateAsh = payGate ? 12 * row.gate + 4 * row.late : 0;
      const xp = kills + 5 * gateAsh;
      const ash = Math.floor(kills / monstersPerCredit) + gateAsh;
      return { trip: row.trip, xp, ash };
    });
    return {
      xpHour: median(projected.map((p) => 3 * p.xp)),
      minAshHour: median(projected.map((p) => 3 * p.ash)),
      canForgeFirst: projected.filter((p) => p.trip === 1 && p.xp >= recipes.link[0] && p.ash >= recipes.link[1]).length,
    };
  });
  return { routes, xpGap: gap(...routes.map((r) => r.xpHour)), ashGap: gap(...routes.map((r) => r.minAshHour)) };
}
mkdirSync('artifacts/world-play', { recursive: true });
const reports = [];
// The goals run is always one offline actor, with identical input and loot seeds for both configurations.
if (values.classes) {
  for (const size of sizes) {
    for (const route of ['forest', 'gate']) {
      const rows = {};
      const comparisons = {};
      for (const calling of ['sword', 'fist', 'seal']) {
        const trials = run(route, size, tripSeconds, false, calling, !!values.skilled);
        const result = report(trials);
        rows[calling] = trials;
        comparisons[calling] = {
          ...(values.breakdown && { breakdown: breakdown(trials), paired: paired(trials, rows.sword) }),
          xpHour: result.xpHour, ashHour: result.ashHour, meanXpHour: result.meanXpHour, ...(values.rifts && { rifts: result.rifts, riftSeconds: result.riftSeconds }), deaths: result.deaths, gates: result.gate,
          missedReturn: result.missedReturn, xpVsSword: round(100 * (result.xpHour / (comparisons.sword?.xpHour ?? result.xpHour) - 1)),
        };
      }
      const summary = { route, size, trips, preview: !!values.preview, spacing: !!values.spacing, timing: !!values.timing, skilled: !!values.skilled, comparisons };
      console.log(JSON.stringify(summary));
      reports.push({ summary, rows });
      writeFileSync('artifacts/world-play/' + values.log + '.json', JSON.stringify(reports, null, 2));
    }
  }
  // Four of one calling are not held to it yet: whoever strikes from afar or everybody at once has a hand in far more of what falls.
  for (const { summary: { route, size, comparisons } } of reports) {
    const each = Object.values(comparisons).map((c) => c.xpHour),
      behind = round(100 * (1 - Math.min(...each) / Math.max(...each)));
    console.log(route, size, 'the lowest calling is', behind + '% behind the highest');
    if (trips >= 60 && size < 4) assert(behind <= 10, `One calling earns ${behind}% less than another, and 10% is the most`);
  }
} else if (values.skills) {
  const calling = values.skills;
  assert(habits[calling], 'Nobody knows yet when to use the skills of ' + calling);
  for (const size of sizes)
    for (const route of ['forest', 'gate']) {
      const rows = [false, true].map((skilled) => run(route, size, tripSeconds, false, calling, skilled));
      const [one, four] = rows.map(report).map(({ xpHour, ashHour, deaths, gate, gateSeconds }) => ({ xpHour, ashHour, deaths, gate, gateSeconds }));
      // Middle values come in steps of a whole kill, which is too coarse for this.
      const more = (what) => round(100 * (mean(rows[1].map((r) => r[what])) / mean(rows[0].map((r) => r[what])) - 1));
      const summary = { calling, route, size, trips, one, four, xp: more('xp'), ash: more('ash') };
      console.log(JSON.stringify(summary));
      if (values.still) console.log(JSON.stringify(met));
      met = {};
      reports.push({ summary, rows });
      writeFileSync('artifacts/world-play/' + values.log + '.json', JSON.stringify(reports, null, 2));
    }
  const worst = Math.max(...reports.flatMap(({ summary: { ash, xp } }) => [xp, ash]));
  assert(worst <= 8, `Four skills bring ${worst}% more in the same time, and 8% is the most`);
} else if (values.goals) {
  for (const minutes of [10, 20, 40]) {
    for (const route of ['forest', 'gate']) {
      const [base] = run(route, 1, minutes * 60);
      const [now] = run(route, 1, minutes * 60, true);
      for (const key of ['xp', 'ash', 'reserve', 'purchases', 'gate', 'deaths', 'home']) {
        assert.deepEqual(now[key], base[key], route + ' ' + minutes + ' min · ' + key);
      }
      const { xp, ash, home, realm, next, remaining, purchases, deaths, gate } = now;
      assert(home && home <= minutes * 60, 'Did not return to the dock');
      console.log(JSON.stringify({ minutes, route, xp, ash, home, realm, next, remaining, purchases, deaths, gate }));
      reports.push({ minutes, base, now });
    }
  }
  writeFileSync('artifacts/world-play/goals.json', JSON.stringify(reports, null, 2));
} else
  for (const size of sizes) {
    const forest = run('forest', size),
      gate = run('gate', size);
    const [a, b] = [forest, gate].map(report);
    const paired = forest.map((f, i) => [f, gate[i]]).filter(([left, right]) => left.level === right.level);
    const hourly = (col) => [0, 1].map((i) => median(paired.map((pair) => 3 * pair[i][col])));
    const xp = hourly('xp'),
      ash = hourly('ash');
    const summary = {
      routes: values.routes,
      ...(values.preview && { areaPreview: true, scenario }),
      forest: a,
      gate: b,
      paired: paired.length,
      pairedXpHour: xp,
      pairedAshHour: ash,
      xpGap: gap(...xp),
      ashGap: gap(...ash),
      projection: {
        faster: projected(paired, 130),
        crowded: projected(paired, 75),
        missedGate: projected(paired, 100, false),
        crowdedAndMissed: projected(paired, 75, false),
      },
    };
    console.log(JSON.stringify(summary));
    reports.push({ summary, forest, gate });
    writeFileSync('artifacts/world-play/' + values.log + '.json', JSON.stringify(reports, null, 2));
  }
