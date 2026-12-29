import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import reference from '../../../docs/ue5/ordinary-12345.json';
import { threatens } from '../../../src/render/vfx/clear';
import { createSim } from '../../../src/game/sim';
import { pathToFileURL } from 'node:url';
import { bundleRules } from '../../rules';
import { outcomeOf } from '../../../src/game/replay';
import { openTape, recorded } from '../../../src/game/tape';
import * as world from '../../../src/game/world';
import { BLESSING_ORDER, TICK } from '../../../src/game/config';
import { refreshCooldowns } from '../../../src/game/progression';
import { Rng } from '../../../src/game/rng';
import { Bot, IDLE } from '../../../tests/bot';
import { rehearse } from '../../../src/engine/practice';
import { training } from './training.mjs';

const acts = ['idle', 'run', 'sheathe', 'recall', 'slash', 'dash', 'hurt', 'dead', 'cast', 'guard', 'parry', 'ride', 'point', 'myriad', 'bear'];
const gaits = ['spawn', 'idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'stagger', 'death'];
const cues = ['slash', 'dash', 'guard', 'parry', 'enemyWindup', 'enemyAttack', 'hit', 'kill', 'playerHit',
  'dodge', 'still', 'devour', 'playerDeath', 'won', 'tossed', 'landed', 'collide', 'sheathe', 'lock',
  'volleyLaunch', 'bladeLaunch', 'bladeImpact', 'recallStart', 'bladeReturn', 'counter', 'autoSlash', 'sheathed', 'runStart', 'waveStart', 'enemySpawn', 'gaugeFull', 'edgeFull', 'bladeGained', 'bladeMerged', 'groundImpact', 'recallCleave', 'crescent', 'wheelReady', 'wheelForm', 'wheelTurn', 'wheelRelease', 'waveClear', 'offer', 'blessing', 'bambooRise',
  'boltWindup', 'boltAttack', 'shoot', 'projectileEnd', 'boltTurned', 'returnEnd', 'rankUp', 'intentReady', 'rideStart', 'rideEnd', 'ordeal', 'skyfall', 'playerHeal', 'ordealPassed', 'toll', 'tollReady', 'bambooCut', 'bambooFall', 'bambooSpring', 'thunder', 'formation', 'bellRing', 'bellReady', 'mark', 'loosed', 'markStruck',
  'myriad', 'myriadRise', 'myriadGather', 'myriadFall', 'boltCaught'];
const layouts = ['peacock', 'bell', 'geese'];

function pairSnapshot(w) {
  const { blades, volley: v, player } = w.state;
  if (!blades.length) return [];
  return [w.state.time, ['ready', 'flying', 'recalling', 'cooldown', 'wheel', 'pointing'].indexOf(v.phase),
    player.volleyBuffer, w.volley.age, +w.volley.recallWanted, v.cooldownLeft, w.fan.yaw, w.fan.yawSpeed, w.fan.fold,
    layouts.indexOf(w.state.formation.id), layouts.indexOf(w.fan.before), w.state.formation.time, w.state.formation.turn,
    w.state.formation.restLeft, +w.state.formation.spent, layouts.indexOf(w.volley.formation),
    +w.volley.holds, +w.volley.pointed, w.volley.markLeft, w.volley.marks, w.volley.lookId, blades.length,
    ...blades.flatMap(b => [b.id, ['slash', 'pierce', 'crush'].indexOf(b.archetype), b.tier, b.partnerId, b.settleLeft,
      ['orbit', 'aim', 'flight', 'hold', 'recall', 'wheel', 'ride', 'dart'].indexOf(b.phase),
      b.phaseTime, b.delay, b.targetId, b.markId, b.side, b.lane, b.headX, b.headZ, b.aimX, b.aimZ,
      b.span, b.duration, b.flown, b.beyond, +b.landed, b.x, b.y, b.z, b.dx, b.dy, b.dz, b.vx, b.vy, b.vz,
      b.spin, b.roll, b.struck.length, ...b.struck])];
}

function snapshot(world, phase, events) {
  const { player: p, stats, soul, still: c, enemies, orbs, tick } = world.state;
  return [tick, world.rng.state, world.lastId, phase, p.hp, stats.damageDealt, stats.damageTaken, stats.kills,
    soul.devoured, soul.fervor, c.left, c.restLeft, c.clock, c.since, c.span,
    p.x, p.z, p.vx, p.vz, p.pushX, p.pushZ, p.facing, acts.indexOf(p.action), p.actionTime, p.actionDuration,
    +p.home, p.calm, +p.autoSlash, p.slashBuffer, p.dashBuffer, +p.slashHeld, p.restless,
    p.invulnLeft, p.dodgeLeft, p.dashCooldownLeft, p.comboLeft,
    p.parrySide, +p.drawn, +p.slashLanded, p.combo, p.nextCombo, p.slashTarget, p.slashFacing, ['fall', 'thrust', 'whirl', 'rise'].indexOf(p.form),
    world.state.lockId, +world.volley.manualLock, enemies.length, ...enemies.flatMap(e => [e.id, e.x, e.y, e.z, e.vx, e.vz, e.facing, e.hp, e.pushX, e.pushZ,
      e.steadyLeft, gaits.indexOf(e.anim), e.animTime, e.animDuration, e.thrown, e.groundedLeft,
      e.surge?.left ?? -1, ...[0, 1, 2, 3].map(i => e.surge?.struck[i] ?? 0), e.warning?.id ?? 0, e.warning?.time ?? 0]),
    orbs.length, ...orbs.flatMap(o => [o.id, ['burst', 'hover', 'homing'].indexOf(o.phase), o.x, o.y, o.z,
      o.vx, o.vy, o.vz, o.value, o.age, o.phaseAge, o.hoverFor, o.homeFor, o.bend]),
    world.state.crescents.length, ...world.state.crescents.flatMap(c =>
      [c.id, c.x, c.z, c.dirX, c.dirZ, c.flown, c.range, c.damage, c.struck.length, ...c.struck]),
    world.state.shockwaves.length, ...world.state.shockwaves.flatMap(r => [r.id, r.x, r.z, r.radius, r.maxRadius]),
    ...pairSnapshot(world),
    events.length, ...events.flatMap(e => [cues.indexOf(e.attack === 'bolt' ? e.type === 'enemyWindup' ? 'boltWindup' : 'boltAttack' : e.type), e.type === 'slash' ? p.slashTarget : e.enemyId ?? e.bladeId ?? e.stalkId ?? 0,
      e.type === 'mark' ? e.order : e.type === 'loosed' ? e.count : e.type === 'formation' ? layouts.indexOf(e.formation) : e.combo ?? e.damage ?? e.amount ?? e.value ?? e.otherId ?? e.number ?? e.index ?? e.side ?? +!!e.enabled, +!!e.crit,
      e.type === 'hit' ? ['katana', 'parry', 'hurl', 'slash', 'pierce', 'recall', 'crush', 'cleave', 'crescent', 'wheel', 'turned', 'ride', 'bamboo', 'gale', 'thunder', 'bell', 'myriad', 'levin'].indexOf(e.source) : 0, +!!e.strong,
      e.type !== 'slash' ? 0 : e.drawn ? 6 : e.combo === 2 ? 2 + ['fall', 'thrust', 'whirl', 'rise'].indexOf(e.form) : e.combo,
      e.type === 'mark' || e.type === 'markStruck' ? e.bladeId : 0,
      ...(e.type === 'parry' ? [e.x, e.z, e.facing] : [])])];
}

// Assemble only the ordinary pond systems under test, in sim.ts order.
// Neither side starts the wave director or a school session.
function run({ observe, mirror = 0, gale = 0, thunder = 0, ticks = 3600, seed = 12345, spawn = [-1.8, 5, 2.4, 6.5], auto = true, armed = false, choose = () => [0, 0, 0] }) {
  const { w, step } = training(seed, spawn, auto, armed);
  const s = w.state;
  Object.assign(s.blessings, { mirror, gale, thunder });
  refreshCooldowns(w);
  const input = [[seed, ...spawn, +auto, +armed, mirror, gale, thunder]], expected = [], cuesAt = [];
  for (let i = 0; i < ticks; i++) {
    const [x, z, buttons] = choose(s, i + 1);
    input.push([x, z, buttons]);
    const { dead, won } = step(x, z, buttons);
    const events = w.events.splice(0).filter(e => cues.includes(e.type));
    observe?.(s, events);
    cuesAt.push(...events.map(e => [s.tick, e.type, e.enemyId ?? 0, e.damage ?? e.combo ?? e.value ?? 0]));
    expected.push(snapshot(w, dead ? 2 : won ? 1 : 0, events));
    if (dead || won) break;
  }
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/pond', [], {
    input: input.map(row => row.join(' ')).join('\n') + '\n', encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length * 2);
  expected.forEach((row, i) => {
    const actual = rows[i].split(' ').map(Number);
    const j = row.findIndex((n, k) => !Object.is(n, actual[k]));
    if (j !== -1) assert.fail('tick ' + (i + 1) + ' field ' + j + ' expected ' + row[j] +
      ' got ' + actual[j] + ' events ' + JSON.stringify(cuesAt.filter(([t]) => i - 8 <= t && t <= i + 2)));
    assert.equal(actual.length, row.length);
    assert.equal(rows[i], rows[expected.length + i], 'restart tick ' + (i + 1));
  });
  if (process.env.HK_POND_TRACE) console.log(JSON.stringify({ seed, auto, ticks: s.tick, cuesAt }));
  return { s, cuesAt, types: cuesAt.map(e => e[1]) };
}

it('changes formations at rest, mid-transition and while running with the geese', () => {
  const swaps = new Set([1, 41, 113, 124, 136, 137]);
  const { types } = run({ armed: true, auto: false, ticks: 197,
    choose: (_, t) => [t < 50 ? 0 : t < 131 ? 99 : -99, 0, swaps.has(t) ? 128 : 0] });
  assert.equal(types.filter(e => e === 'formation').length, swaps.size);
});

it('closes Kim Chung, blocks a blow and rings again after the full rest', () => {
  const { types } = run({ armed: true, auto: false, spawn: [0, 2, 4, -5], ticks: 1150,
    choose: (_, t) => [0, 0, t === 1 ? 128 : 0] });
  assert.ok(types.includes('bellRing') && types.includes('bellReady'));
  assert.ok(types.indexOf('bellRing') < types.indexOf('bellReady'));
});

for (const formation of ['bell', 'geese']) {
  it('holds the ' + formation + ' flight through a formation change and recalls into the new one', () => {
    const changes = formation === 'bell' ? [1, 48] : [1, 2, 48];
    const { types } = run({ armed: true, auto: false, ticks: 215, spawn: [-1.7, 6, 1.1, 4.8],
      choose: (_, t) => [0, 0, changes.includes(t) ? 128 : t === 35 || t === 68 ? 8 : 0] });
    assert.equal(types.filter(e => e === 'bladeLaunch').length, 2);
    assert.equal(types.filter(e => e === 'bladeReturn').length, 2);
    assert.ok(types.includes('hit'));
  });
}

it('holds the volley to mark two enemies, releases in order and spends marks on impact', () => {
  const { types } = run({ armed: true, auto: false, ticks: 214,
    choose: (_, t) => [0, 0, t === 1 ? 24 : t < 56 ? 16 : t === 92 ? 8 : 0] });
  assert.equal(types.filter(e => e === 'mark').length, 2);
  assert.equal(types.filter(e => e === 'loosed').length, 1);
  assert.ok(types.includes('markStruck'));
});

for (const dash of [true, false]) {
  it('loosens Kiếm Chỉ on ' + (dash ? 'dash' : 'timeout') + ' without losing a blade', () => {
    const { types, cuesAt } = run({ armed: true, auto: false, spawn: [4, 9, -5, 8], ticks: 278,
      choose: (_, t) => [0, 0, 16 | (t === 1 ? 8 : dash && t === 35 ? 2 : 0)] });
    const when = cuesAt.find(e => e[1] === 'loosed');
    assert.ok(when && (dash ? when[0] === 35 : when[0] > 156));
    assert.equal(types.filter(e => e === 'bladeLaunch').length, 2);
  });
}

it('finishes the two-Husk pond, collects exactly two souls and replays on restart', () => {
  const { types, s } = run({});
  assert.equal(types.at(-1), 'won');
  assert.equal(types.filter(e => e === 'devour').length, 2);
  assert.equal(s.soul.devoured, 2);
});

it('stops on death and grants no souls to an idle player with auto-slash disabled', () => {
  const { types, s } = run({ auto: false });
  assert.equal(s.player.hp, 0);
  assert.equal(types.filter(e => e === 'playerHit').length, 12);
  assert.equal(types.at(-1), 'playerDeath');
  assert.equal(s.soul.devoured, 0);
});

it('answers the first claw with a parry and follows with a third cut', () => {
  let pressed = false;
  const { types, cuesAt } = run({ auto: false, spawn: [0, 2, 3, -5], choose(s) {
    if (!pressed && s.player.threatId && s.player.threatIn < 0.2) {
      pressed = true;
      return [0, 0, 1];
    }
    return [0, 0, +(pressed && s.player.action === 'parry' && s.player.actionTime > 0.25)];
  } });
  assert.ok(types.includes('guard') && types.includes('parry'));
  assert.equal(cuesAt.find(e => e[1] === 'slash')[3], 2);
});

it.each([0, 1, 2, 3])('dodges one claw on the contact tick with mirror at level %i', mirror => {
  let dodged = false;
  const { types } = run({ mirror, observe(s, events) {
    if (events.some(e => e.type === 'still')) {
      assert.equal(s.still.left, 1.7 + 0.6 * mirror);
      assert.equal(s.still.restLeft, 6 - 1.3 * mirror);
    }
  }, seed: 67, auto: false, spawn: [0, 2, 6, -5], choose(s) {
    if (!dodged && s.enemies.some(e => e.warning && e.warning.duration - e.warning.time <= TICK)) {
      dodged = true;
      return [99, 0, 1026];
    }
    return [0, 0, 0];
  } });
  assert.equal(types.filter(e => e === 'still').length, 1);
});

it('hits each Husk once during a gale dash before shifting the player', () => {
  const victims = [];
  run({ gale: 1, auto: false, spawn: [-0.4, 2, 0.5, 3.3], ticks: 66,
    choose: (_, t) => t === 49 ? [0, 99, 1026] : [0, 0, 0],
    observe: (_, events) => {
      for (const e of events) if (e.type === 'hit' && e.source === 'gale') victims.push(e.enemyId);
    } });
  assert.equal(victims.length, 2);
  assert.equal(new Set(victims).size, 2);
});

it('resolves a critical cut before lightning jumps to a different Husk', () => {
  const strikes = [];
  const { types } = run({ seed: 1, thunder: 1, spawn: [0, 2, 3, -1], ticks: 230,
    observe: (_, events) => {
      for (const e of events) if (e.type === 'hit') strikes.push(e);
    } });
  const jump = strikes.findIndex(e => e.source === 'thunder');
  assert.ok(types.includes('thunder') && jump > 0);
  assert.equal(strikes[jump - 1].crit, true);
  assert.notEqual(strikes[jump - 1].enemyId, strikes[jump].enemyId);
});

it('cycles locks in bearing order without changing the ordinary katana target', () => {
  const { types, cuesAt } = run({ choose: (_, tick) => [0, 0, tick % 20 === 0 ? 256 : 0] });
  const ids = cuesAt.filter(e => e[1] === 'lock').map(e => e[2]);
  assert.ok(ids.length > 10 && ids.every((id, i) => i === 0 || id !== ids[i - 1]));
  assert.equal(types.at(-1), 'won');
});

it('casts once at a locked Husk, queues an early return and counters with the sabre', () => {
  const { types } = run({ armed: true, choose: (_, t) => [0, 0, t === 42 || t === 49 ? 8 : 0] });
  assert.equal(types.filter(t => t === 'bladeLaunch').length, 2);
  assert.equal(types.filter(t => t === 'bladeReturn').length, 2);
  assert.ok(types.includes('counter'));
  assert.equal(types.at(-1), 'won');
});

it('fires blind on spawn, then recalls automatically and casts again after cooldown', () => {
  const { cuesAt, s } = run({ armed: true, auto: false,
    choose: (_, t) => [0, 0, t === 1 || t === 350 ? 8 : 0] });
  assert.deepEqual(cuesAt.filter(e => ['recallStart', 'volleyLaunch', 'won'].includes(e[1])).map(e => e.slice(0, 2)),
    [[1, 'volleyLaunch'], [158, 'recallStart'], [350, 'volleyLaunch'], [440, 'won']]);
  assert.equal(s.soul.devoured, 4);
});

it('keeps a cast buffered through dash recovery and switches locks in flight', () => {
  const { types } = run({ armed: true, spawn: [0, 6.1, 1.5, 6.5],
    choose: (_, t) => [t < 110 ? 32 : 0, 0, t === 37 ? 2 : t === 46 || t === 95 ? 8 : t === 64 ? 256 : 0] });
  assert.ok(types.includes('volleyLaunch') && types.includes('dash') && types.includes('lock'));
});

it('completes both automatic recalls when the first volley misses', () => {
  const { types } = run({ armed: true, auto: false, spawn: [-8, -7, 8, -7],
    choose: (_, t) => [0, t > 112 && t < 205 ? 99 : 0, t === 1 || t === 370 ? 8 : 0] });
  assert.equal(types.filter(t => t === 'recallStart').length, 2);
  assert.equal(types.filter(t => t === 'bladeReturn').length, 4);
});

it('rides on held dash, sends the mount on alone and recovers just that blade', () => {
  const { cuesAt, types } = run({ ticks: 155, armed: true, auto: false, spawn: [-7, -4, 7, -5],
    choose: (_, t) => [0, t < 50 ? 99 : 0, t === 1 ? 6 : t < 40 ? 4 : 0] });
  assert.deepEqual(cuesAt.filter(c => c[1].startsWith('ride')).map(c => c.slice(0, 2)),
    [[13, 'rideStart'], [40, 'rideEnd']]);
  assert.equal(types.filter(t => t === 'bladeReturn').length, 1);
  assert.ok(!types.includes('recallStart'));
});

it('dismounts before launching both blades, without also creating a dart', () => {
  const { cuesAt, types } = run({ ticks: 96, armed: true, auto: false, spawn: [-7, -4, 7, -5],
    choose: (_, t) => [0, t < 22 ? 99 : 0, t === 1 ? 6 : t === 20 ? 12 : t < 22 ? 4 : 0] });
  assert.deepEqual(cuesAt.filter(c => c[0] === 20).map(c => c[1]), ['rideEnd', 'volleyLaunch']);
  assert.equal(types.filter(t => t === 'bladeLaunch').length, 2);
});

it('rings the bell once on shoulder contact and sweeps past the Husk pair', () => {
  const { types } = run({ ticks: 168, auto: false, spawn: [6, 5, 6, -5],
    choose: (_, t) => [t < 60 ? 99 : 0, 0, t === 41 ? 2 : 0] });
  assert.equal(types.filter(c => c === 'toll').length, 1);
});

it('advances the spring tape from the title with no injected world state', () => {
  const file = 'docs/ue5/ordinary-12345.tape', limit = 3600;
  const bytes = readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.tapeSha256);
  assert.deepEqual([reference.seed, reference.ticks, reference.rules], [12345, limit, '89316244f358ac4d']);
  compareSpring(file, bytes, limit);
});

// Reuse the movements only. Practice goes through the web's own debug entry
// with seed 321, so it is never a ranked replay.
const drills = [...layouts.map(formation => ({ formation, safe: true })),
  { formation: 'peacock', safe: false, idle: true }, { formation: 'bell', safe: true, holdDash: true },
  { formation: 'peacock', safe: true, idle: true }, { formation: 'geese', seed: 65535, safe: true }];
for (const practice of drills) {
  it('enters Sandbox from the menu with ' + JSON.stringify(practice), () => {
    if (practice.idle) {
      const sim = recorded(createSim());
      sim.startRun({ seed: reference.seed, biome: 'spring', arms: 'pair' });
      for (let i = 0; i < 500; ++i) sim.step({ ...IDLE, toggleAuto: i === 0 });
      compareAlternate(sim, practice);
    } else {
      const file = 'docs/ue5/ordinary-12345.tape';
      compareSpring(file, readFileSync(file), 2400, { practice });
    }
  });
}

// Test-only substitution after the first offer opens. The unmodified U01
// recording still runs separately from the title to tick 3600.
for (const gift of BLESSING_ORDER) {
  it('compares Spring with the first lotus holding ' + gift, () => {
    const file = 'docs/ue5/ordinary-12345.tape';
    compareSpring(file, readFileSync(file), 2450, { gift });
  });
}

// Record alternate controls against the unmodified web simulation, then check the same tape tick by tick.
function exercise(limit, change) {
  const sim = recorded(createSim()), bot = new Bot(reference.seed), events = [];
  sim.state.player.autoSlash = true;
  sim.startRun({ seed: reference.seed, arms: 'pair', biome: 'spring' });
  while (sim.state.phase === 'playing' && sim.state.tick < limit) {
    const input = bot.decide(sim.state);
    sim.step({ ...input, ...change(sim.state, sim.state.tick + 1, input) });
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.state.tick, limit);
  compareAlternate(sim);
  return events;
}

function compareAlternate(sim, practice = null) {
  const bytes = sim.takeTape();
  assert(bytes);
  const base = 'artifacts/ue5/u04';
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, 'input-')), file = join(dir, 'alternate.tape');
  writeFileSync(file, bytes, { flag: 'wx' });
  try {
    compareSpring(file, bytes, sim.state.tick, { alternate: true, practice });
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
}

it('switches sides on two deliberate parries in a 420-tick Spring rehearsal', () => {
  const contacts = [];
  const events = exercise(420, (state, tick) => {
    if (state.player.action === 'parry' && !state.player.actionTime) contacts.push([tick - 1, state.player.parrySide]);
    return { ...IDLE, toggleAuto: tick === 1, slash: tick === 345 || tick === 390 };
  });
  assert.deepEqual(contacts, [[353, 1], [398, 0]]);
  assert.deepEqual(events.filter(e => e.type === 'parry').map(e => [e.enemyId, e.side]), [[8, 1], [11, 0]]);
});

it('credits intent for a Kim Chung block in a spring run', () => {
  const events = exercise(374, (_, tick) => ({ ...IDLE, formation: tick === 1, toggleAuto: tick === 1 }));
  assert.equal(events.filter(e => e.type === 'bellRing').length, 1);
});

it('calls Vạn Kiếm Quy Tông as soon as intent fills and follows the final strike', () => {
  let called = 0;
  const events = exercise(2750, (s, tick) => {
    if (!called && s.intent.ready) called = tick;
    return { myriad: tick === called, dash: called && [2, 200].includes(tick - called) ? true : false };
  });
  assert.ok(called && called + 243 < 2750);
  assert.deepEqual(events.filter(e => e.type.startsWith('myriad')).map(e => e.type),
    ['myriad', 'myriadRise', 'myriadGather', 'myriadFall']);
  assert.ok(events.some(e => e.type === 'hit' && e.source === 'myriad'));
});

it('replays the U01 inputs with exactly one X at tick 1957', () => {
  const sim = recorded(createSim());
  const advance = sim.step;
  sim.step = input => advance(sim.state.tick === 1956 ? { ...input, myriad: true } : input);
  const step = sim.resumeTape(readFileSync('docs/ue5/ordinary-12345.tape'), reference.seed);
  const stages = [];
  while (step()) {
    for (const e of sim.drainEvents()) if (e.type.startsWith('myriad') || e.type === 'skyfall') stages.push([sim.state.tick, e.type]);
  }
  assert.deepEqual(stages, [[1957, 'myriad'], [2001, 'myriadRise'], [2121, 'myriadGather'], [2163, 'myriadFall'],
    [2732, 'skyfall'], [2838, 'skyfall'], [2995, 'skyfall']]);
  const { stats, player, tick, rank, soul } = sim.state;
  assert.deepEqual([tick, stats.kills, rank.points, player.hp, soul.devoured], [3600, 75, 860, 125.25, 100]);
  compareAlternate(sim);
});

it('raises the sword under three bolts, then discharges on incoming enemies', () => {
  const sim = recorded(createSim());
  const advance = sim.step;
  sim.step = input => {
    const tick = sim.state.tick + 1;
    advance(tick >= 2616 && tick <= 3102 ? { ...IDLE, slash: [2830, 2936, 3093].includes(tick) } : input);
  };
  const step = sim.resumeTape(readFileSync('docs/ue5/ordinary-12345.tape'), reference.seed);
  const stages = [];
  while (step()) for (const e of sim.drainEvents()) {
    if (['waveStart', 'guard', 'boltCaught', 'skyfall', 'ordealPassed', 'thunder'].includes(e.type) || e.source === 'levin')
      stages.push([sim.state.tick, e.type, e.laden ?? e.damage ?? e.caught ?? e.enemyId]);
  }
  if (process.env.HK_POND_TRACE) {
    const { player, stats, wave, rank, tick, blades, soul, laden } = sim.state;
    console.log('LIGHTNING', JSON.stringify([tick, wave.number, stats.kills, rank.points, player.hp, soul.devoured,
      blades.length, stats.damageDealt, stats.damageTaken, laden, stages.filter(([_, type]) => type !== 'hit')]));
  }
  assert.deepEqual(stages.filter(row => row[1] === 'waveStart').map(row => row[0]), [109, 1296, 3415]);
  assert.deepEqual(stages.filter(row => row[1] === 'boltCaught'), [[2839, 'boltCaught', 4], [2945, 'boltCaught', 8], [3102, 'boltCaught', 16]]);
  assert.deepEqual(stages.filter(row => row[1] === 'ordealPassed'), [[3102, 'ordealPassed', 3]]);
  assert.deepEqual(stages.filter(row => row[1] === 'thunder').map(row => row[0]),
    [3549, 3549, 3549, 3553, 3553, 3553, 3554, 3554, 3554, 3557, 3557, 3557, 3563]);
  assert.equal(sim.state.laden, 11);
  assert.equal(sim.state.player.hp, 136);
  compareAlternate(sim);
});

it('buffers the call on the prior beat and keeps the original dash controls', () => {
  let started = 0;
  const events = exercise(2750, (s, t) => {
    if (!started && s.myriad.active) started = t - 1;
    return { myriad: !started && t % 14 === 0 };
  });
  assert.ok(started > 0 && started % 14 !== 0, 'start between presses at ' + started);
  assert.equal(events.filter(e => e.type === 'myriadFall').length, 1);
});

it('holds the larger fan through a change to geese', () => {
  const events = exercise(2450, (_, tick) => ({ formation: [1062, 1540, 1936].includes(tick) }));
  assert.ok(events.some(e => e.type === 'toll' && e.by === 'foe' && e.full));
  assert.ok(events.some(e => e.type === 'loosed' && e.count > 0));
});

it('launches all three formations as the fan grows in a spring run', () => {
  const events = exercise(2150, (_, tick) => ({ formation: [1062, 1540, 1936].includes(tick), volleyHeld: false }));
  assert.deepEqual(events.filter(e => e.type === 'formation').map(e => e.formation), ['bell', 'geese', 'peacock']);
  assert.ok(events.some(e => e.type === 'volleyLaunch' && e.count >= 4));
  const fired = new Set();
  let current = 'peacock';
  for (const event of events) {
    if (event.type === 'formation') current = event.formation;
    if (event.type === 'volleyLaunch') fired.add(current);
  }
  assert.deepEqual([...fired].sort(), ['bell', 'geese', 'peacock']);
});

function compareSpring(file, bytes, limit, { final = null, gift = null, alternate = false, practice = null } = {}) {
  const make = vi.spyOn(world, 'createWorld');
  const sim = createSim(), w = make.mock.results[0].value;
  make.mockRestore();
  const keys = ['slash', 'dash', 'dashHeld', 'volley', 'volleyHeld', 'wheel', 'myriad', 'formation', 'cycleTarget', 'toggleAuto', 'preciseDash'];
  let input, draws = 0, comparisons = 0, events = 0;
  const grove = [];
  const watch = !practice && !final && !gift && !alternate ? [] : null;
  const next = Rng.prototype.next;
  const spy = vi.spyOn(Rng.prototype, 'next').mockImplementation(function () {
    if (this === w.rng) ++draws;
    return next.call(this);
  });
  try {
    const entry = practice ? { ...sim, startRun: () => rehearse(sim, {
      wave: 1, blade: 'standard', biome: 'spring', ...practice,
    }) } : sim;
    const step = openTape(entry, bytes, reference.seed, action => {
      const mask = keys.reduce((bits, key, k) => bits | (+action[key] << k), 0);
      input = [Math.round(action.moveX * 99), Math.round(action.moveZ * 99), mask];
    });
    const flag = practice ? '--practice' : gift ? '--gift=' + BLESSING_ORDER.indexOf(gift)
      : final ? '--complete' : alternate ? '--exercise' : null;
    const setup = practice ? [practice.seed ?? 321, +practice.safe, +!!practice.holdDash, layouts.indexOf(practice.formation)] : [];
    const p = spawnSync(process.env.HK_NATIVE_DIR + '/pond', flag ? [file, flag] : [file], {
      input: [limit, ...setup].join(' ') + '\n', encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.equal(p.status, 0, p.stderr || String(p.error));
    const rows = p.stdout.trim().split(/\r?\n/);
    assert.equal(rows.length, limit);
    if (!final && !gift && !alternate && !practice) {
      const changed = spawnSync(process.env.HK_NATIVE_DIR + '/pond', [file, '--dash-at-contact'], {
        input: String(limit) + '\n', encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
      });
      assert.equal(changed.status, 0, changed.stderr || String(changed.error));
      const branch = changed.stdout.trim().split(/\r?\n/);
      assert.equal(branch.length, 255);
      assert.equal(branch.findIndex((row, i) => row !== rows[i]) + 1, 255);
      const changedFields = branch[254].trim().split(/\s+/).map(Number);
      assert.equal(changedFields[2] & 2, 2);
      assert.notEqual(branch[254].trim().split(/\s+/).slice(3).join(' '),
        rows[254].trim().split(/\s+/).slice(3).join(' '), 'expected a gameplay difference as well as the input bit');
    }
    for (let i = 0; i < limit; ++i) {
      if (gift && i === 1059) {
        const list = w.state.offer.lotuses;
        const other = list.find(l => l.blessing === gift);
        if (other) other.blessing = list[0].blessing;
        list[0].blessing = gift;
      }
      assert(step());
      const e = sim.drainEvents();
      const wave = w.state.wave;
      if (gift === 'mirror') for (const event of e) {
        if (event.type === 'bambooCut' || event.type === 'bambooFall') grove.push([i + 1, event.type, event.stalkId]);
      }
      if (!practice && !final && !alternate && !gift && (i === 3305 || i === 3306)) {
        const { ordeal, stats, rank, player, soul, blades } = w.state;
        assert.equal(ordeal?.phase, i === 3305 ? 'passes' : undefined);
        assert.deepEqual([wave.number, wave.phase, draws, w.rng.state, stats.kills, rank.points, player.hp,
          soul.devoured, blades.length, stats.damageDealt, stats.damageTaken],
        [3, 'intermission', 1262, 743663103, 71, 815, 130, 97, 4, 5079, 23]);
      }
      if (!practice && !final && !alternate && i < 1059) {
        assert.equal(wave.number, i === 1058 ? 2 : 1);
        if (i === 1058) {
          const { stats, rank, player, soul, blades } = w.state;
          assert.deepEqual([draws, w.rng.state, stats.kills, rank.points, player.hp, soul.devoured,
            blades.length, stats.damageDealt, stats.damageTaken], [532, 3730415965, 32, 345, 123, 35, 4, 2112, 0]);
        }
      }
      const { rank, player, blessings, offer, ordeal: o, telegraphs } = w.state;
      if (watch && player.threatId && (player.threatId === -1 || w.state.enemies.some(f => f.id === player.threatId))) {
        const previous = watch.at(-1);
        if (!previous || previous[1] !== i || previous[2] !== player.threatId) watch.push([i + 1, i + 1, player.threatId, 0]);
        const row = watch.at(-1);
        row[1] = i + 1;
        if (!row[3] && player.threatIn <= .28) row[3] = i + 1;
      }
      const danger = player.threatId !== 0 || telegraphs.some(t => t.duration - t.time < .6 && threatens(t, player));
      const warnings = o && telegraphs.filter(m => m.ownerId === o.ownerId);
      const expected = [...input, draws, wave.timer, +(wave.phase === 'fighting'), wave.remaining, w.director.groupTimer,
        w.state.soul.gauge, w.state.soul.need, w.state.soul.edge, w.arsenal.gained,
        w.arsenal.surplus, w.arsenal.manifestLeft, w.arsenal.mergeLeft, w.state.stats.merges, +w.state.wheel.ready,
        player.threatId, player.threatIn, +danger,
        wave.number, rank.points, rank.tempered, player.maxHp, rank.index, rank.floor, rank.next, w.director.trial,
        w.state.laden, w.state.intent.charge, +w.state.intent.ready, +!!offer,
        +w.state.myriad.active, w.state.myriad.time, w.state.myriad.preyId, w.state.myriad.x, w.state.myriad.z, player.myriadBuffer,
        ...BLESSING_ORDER.map(id => blessings[id]),
        ...(offer ? [offer.time, ...offer.lotuses.flatMap(b => [BLESSING_ORDER.indexOf(b.blessing), b.x, b.z, b.held])] : []),
        w.state.toll.charge, w.state.toll.age, w.heard.length, ...w.heard, ...w.state.enemies.map(f => f.tolled),
        ...(o ? [['', 'gathers', 'falls', 'passes'].indexOf(o.phase), o.rank, o.ownerId, o.bolts, o.sent,
          o.time, o.left, o.wounds, +o.touched, o.fates.filter(f => f === 'caught').length, o.fates.length, ...o.fates.map(f => +(f === 'struck')),
          warnings.length, ...warnings.flatMap(m => [m.id, m.x, m.z, m.radius, m.duration, m.time, +o.marks.includes(m)])] : [0]),
        w.state.grove.stalks.length, ...w.state.grove.stalks.flatMap(s => [s.id, s.x, s.z, s.height, s.at, s.age, s.cut, s.heading, s.rest, s.strip?.id ?? 0]),
        ...[w.state.projectiles, w.state.returned].flatMap(shots => [shots.length,
          ...shots.flatMap(b => [b.id, b.ownerId ?? b.preyId, b.x, b.z, b.vx, b.vz, b.age, b.damage, +!!b.spent])]),
        w.state.ride.bladeId, w.state.ride.headX, w.state.ride.headZ, w.state.ride.lean,
        w.state.wheel.x, w.state.wheel.z, w.state.wheel.angle, w.state.wheel.presence, w.wheel.age, w.wheel.heard,
        w.state.player.wheelBuffer, ...w.state.enemies.flatMap(f => [f.spared, +(f.kind === 'wisp'), f.radius, f.speed, f.wounds, f.cooldown, f.circle, f.circleLeft]), ...w.state.blades.map(b => b.bearing),
        ...snapshot(w, w.state.phase === 'dead' ? 2 : 0, e)];
      events += e.length;
      comparisons += expected.length;
      const actual = rows[i].trim().split(/\s+/).map(Number);
      const j = expected.findIndex((n, k) => !Object.is(n, actual[k]));
      if (j !== -1 || expected.length !== actual.length) {
        const first = j < 0 ? expected.length : j;
        const base = 'artifacts/ue5/u04';
        mkdirSync(base, { recursive: true });
        const path = join(mkdtempSync(join(base, 'mismatch-')), 'first.json');
        const report = { seed: practice ? practice.seed ?? 321 : reference.seed, practice, rules: reference.rules, tape: createHash('sha256').update(bytes).digest('hex'),
          tick: i + 1, first, input, draws, state: w.rng.state, enemies: w.state.enemies.map(f =>
            [f.id, f.kind, f.anim, f.hp, f.x, f.z]), events: e, before: i ? rows[i - 1] : null,
          web: expected.map(n => Object.is(n, -0) ? '-0' : String(n)), native: rows[i] };
        writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
        assert.fail('ordinary tick ' + (i + 1) + ' field ' + first + ' expected ' + expected[first] +
          ' got ' + actual[first] + ' (' + path + ')');
      }
    }
    if (watch) assert.deepEqual(watch, JSON.parse(readFileSync('scripts/ue5/native/parry-spans.json')));
    if (practice) {
      assert.equal(w.state.stats.damageTaken === 0, practice.safe);
      if (!practice.idle) assert.ok(w.state.stats.kills > 0);
      return;
    }
    if (gift) {
      assert.equal(w.state.blessings[gift], 1);
      if (gift === 'mirror') assert.deepEqual(grove.slice(0, 7), [
        ...[108, 110, 111].map(id => [2041, 'bambooCut', id]),
        [2065, 'bambooCut', 112],
        ...[108, 110, 111].map(id => [2078, 'bambooFall', id]),
      ]);
      return;
    }
    assert.equal(step(), false);
    if (alternate) {
      if (process.env.HK_POND_TRACE) console.log(JSON.stringify({ limit, draws, rng: w.rng.state, comparisons, events }));
      return;
    }
    if (final) {
      assert.equal(sim.state.phase, 'dead');
      assert.deepEqual(outcomeOf(sim.state), final);
    } else assert.deepEqual([draws, w.rng.state, w.state.wave.number, w.state.stats.kills, w.state.rank.points,
      w.state.player.hp, w.state.soul.devoured, w.state.stats.damageDealt, w.state.stats.damageTaken],
      [1405, 664569306, 3, 77, 885, 130, 97, 5603, 23]);
    if (process.env.HK_POND_TRACE) console.log(JSON.stringify({ limit, draws, comparisons, events }));
  } finally {
    spy.mockRestore();
  }
}

it('rejects invalid starts, season changes, truncated and extended ordinary recordings', () => {
  const bytes = readFileSync('docs/ue5/ordinary-12345.tape');
  const base = 'artifacts/ue5/u04';
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, 'invalid-'));
  try {
    const append = (...tail) => Buffer.concat([bytes, Buffer.from(tail)]);
    for (const [name, input, status] of [
      ['header', Buffer.from([0, 0, 0]), 4],
      ['season', Buffer.from([0, 1, 0, 2, 1, 1]), 6],
      ['short', bytes.subarray(0, -1), 6],
      ['extra', append(0, 1), 7],
      ['empty-run', append(0, 0), 7],
      ['partial', append(128), 7],
    ]) {
      const file = join(dir, name + '.tape');
      writeFileSync(file, input, { flag: 'wx' });
      try {
        const p = spawnSync(process.env.HK_NATIVE_DIR + '/pond', [file], {
          input: '3600\n', stdio: ['pipe', 'ignore', 'pipe'], encoding: 'utf8',
        });
        assert.equal(p.status, status, name + ' ' + (p.stderr || p.error || p.status));
      } finally { unlinkSync(file); }
    }
  } finally { rmdirSync(dir); }
});

async function loadScorer() {
  const { code, name } = await bundleRules();
  assert.equal(name, reference.rulesToday);
  const base = 'artifacts/ue5/u11';
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, 'rules-')), file = join(dir, 'scorer.mjs');
  writeFileSync(file, code, { flag: 'wx' });
  try {
    return await import(/* @vite-ignore */ pathToFileURL(file).href);
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
}

let scorer;
for (const [key, stop, end, wave, kills, points] of [
  ['idle', 0, 935, 1, 0, 0], ['slash', 0, 935, 1, 0, 0], ['volley', 0, 1183, 1, 6, 60],
  ['nextWave', 1450, 2160, 2, 35, 375], ['late', 1990, 2850, 2, 55, 595],
]) {
  it('replays a complete ordinary defeat with ' + key, async () => {
    const sim = recorded(createSim());
    const bot = new Bot(reference.seed);
    sim.state.player.autoSlash = true;
    sim.startRun({ seed: reference.seed, arms: 'pair', biome: 'spring' });
    while (sim.state.phase === 'playing' && sim.state.tick < 3600) {
      const tick = sim.state.tick + 1;
      sim.step(tick <= stop ? bot.decide(sim.state) : { ...IDLE, toggleAuto: tick === stop + 1 && sim.state.player.autoSlash,
        slash: key === 'slash' && tick === 247, volley: key === 'volley' && tick === 224 });
      sim.drainEvents();
    }
    assert.equal(sim.state.phase, 'dead');
    const bytes = sim.takeTape(), limit = sim.state.tick;
    assert(bytes);
    scorer ??= await loadScorer();
    const final = scorer.replay(bytes, reference.seed, limit);
    assert.deepEqual([limit, final.wave, final.kills, final.points], [end, wave, kills, points]);
    assert.deepEqual(outcomeOf(sim.state), final);
    if (process.env.HK_POND_TRACE) console.log(JSON.stringify({ key, limit, final }));
    const base = 'artifacts/ue5/u11';
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, 'complete-'));
    const file = join(dir, 'end.tape');
    writeFileSync(file, bytes, { flag: 'wx' });
    try {
      compareSpring(file, bytes, limit, { final });
    } finally {
      unlinkSync(file);
      rmdirSync(dir);
    }
  });
}

if (process.env.HK_STROKE_LOG) {
  it('compares the drawn pond strips to the web at each frame including hit-stop', async () => {
    const { checkStrokes } = await import('./stroke.mjs');
    const text = readFileSync(process.env.HK_STROKE_LOG, 'utf8');
    checkStrokes(text, run);
    if (process.env.HK_TINT || text.includes('Pond tint ')) {
      const { checkTint } = await import('./tint.mjs');
      checkTint(text, run);
    }
  });
}
