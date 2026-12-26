import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import reference from '../../../docs/ue5/ordinary-12345.json';
import { createSim } from '../../../src/game/sim';
import { pathToFileURL } from 'node:url';
import { bundleRules } from '../../rules';
import { outcomeOf } from '../../../src/game/replay';
import { openTape, recorded } from '../../../src/game/tape';
import * as world from '../../../src/game/world';
import { createBlade, rememberPose } from '../../../src/game/blade';
import { resetFan, snapToFan } from '../../../src/game/fan';
import { updateToll } from '../../../src/game/toll';
import { updateBlades } from '../../../src/game/volley';
import { BLESSING_ORDER, TICK } from '../../../src/game/config';
import { spawnEnemy } from '../../../src/game/enemies/common';
import { updateEnemies } from '../../../src/game/enemies';
import { advanceWarnings } from '../../../src/game/hazards';
import { updateLock } from '../../../src/game/lock';
import { updateOrbs } from '../../../src/game/orbs';
import { updatePlayer } from '../../../src/game/player';
import { drainFervor, refreshMultipliers } from '../../../src/game/progression';
import { Rng } from '../../../src/game/rng';
import { flow } from '../../../src/game/still';
import { createPlayer, createWorld } from '../../../src/game/world';
import { Bot, IDLE } from '../../../tests/bot';

const acts = ['idle', 'run', 'sheathe', 'recall', 'slash', 'dash', 'hurt', 'dead', 'cast', 'guard', 'parry', 'ride'];
const gaits = ['spawn', 'idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'stagger', 'death'];
const cues = ['slash', 'dash', 'guard', 'parry', 'enemyWindup', 'enemyAttack', 'hit', 'kill', 'playerHit',
  'dodge', 'still', 'devour', 'playerDeath', 'won', 'tossed', 'landed', 'collide', 'sheathe', 'lock',
  'volleyLaunch', 'bladeLaunch', 'bladeImpact', 'recallStart', 'bladeReturn', 'counter', 'autoSlash', 'sheathed', 'runStart', 'waveStart', 'enemySpawn', 'gaugeFull', 'edgeFull', 'bladeGained', 'bladeMerged', 'groundImpact', 'recallCleave', 'crescent', 'wheelReady', 'wheelForm', 'wheelTurn', 'wheelRelease', 'waveClear', 'offer', 'blessing', 'bambooRise',
  'boltWindup', 'boltAttack', 'shoot', 'projectileEnd', 'boltTurned', 'returnEnd', 'rankUp', 'intentReady', 'rideStart', 'rideEnd', 'ordeal', 'skyfall', 'playerHeal', 'ordealPassed', 'toll', 'tollReady'];

function pairSnapshot(w) {
  const { blades, volley: v, player } = w.state;
  if (!blades.length) return [];
  return [w.state.time, ['ready', 'flying', 'recalling', 'cooldown', 'wheel'].indexOf(v.phase),
    player.volleyBuffer, w.volley.age, +w.volley.recallWanted, v.cooldownLeft, w.fan.yaw, w.fan.yawSpeed, w.fan.fold, blades.length,
    ...blades.flatMap(b => [b.id, ['slash', 'pierce', 'crush'].indexOf(b.archetype), b.tier, b.partnerId, b.settleLeft,
      ['orbit', 'aim', 'flight', 'hold', 'recall', 'wheel', 'ride', 'dart'].indexOf(b.phase),
      b.phaseTime, b.delay, b.targetId, b.side, b.lane, b.headX, b.headZ, b.aimX, b.aimZ,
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
      e.combo ?? e.damage ?? e.amount ?? e.value ?? e.otherId ?? e.number ?? e.index ?? e.side ?? +!!e.enabled, +!!e.crit,
      e.type === 'hit' ? ['katana', 'parry', 'hurl', 'slash', 'pierce', 'recall', 'crush', 'cleave', 'crescent', 'wheel', 'turned', 'ride'].indexOf(e.source) : 0, +!!e.strong,
      e.type !== 'slash' ? 0 : e.drawn ? 6 : e.combo === 2 ? 2 + ['fall', 'thrust', 'whirl', 'rise'].indexOf(e.form) : e.combo])];
}

// Assemble only the ordinary pond systems under test, in sim.ts order.
// Neither side starts the wave director or a school session.
function run({ observe, ticks = 3600, seed = 12345, spawn = [-1.8, 5, 2.4, 6.5], auto = true, armed = false, choose = () => [0, 0, 0] }) {
  const w = createWorld(), s = w.state, p = s.player = createPlayer(0.4);
  s.phase = 'playing';
  p.autoSlash = auto;
  refreshMultipliers(w);
  w.rng = new Rng(seed);
  if (armed) {
    s.blades.push(createBlade(w, 'slash', 1, 0), createBlade(w, 'pierce', 1, 1));
    resetFan(w);
    for (const b of s.blades) snapToFan(w, b);
  }
  spawnEnemy(w, 'husk', spawn[0], spawn[1]);
  spawnEnemy(w, 'husk', spawn[2], spawn[3]);
  w.events.length = 0;
  const input = [[seed, ...spawn, +auto, +armed]], expected = [], cuesAt = [];
  for (let i = 0; i < ticks; i++) {
    const [x, z, buttons] = choose(s, i + 1);
    input.push([x, z, buttons]);
    const advance = flow(w);
    s.tick++;
    s.time += TICK;
    p.actionTime += TICK;
    // sim.ts advances flash on every tick, including ordinary still water.
    for (const foe of s.enemies) foe.flash = Math.max(0, foe.flash - TICK / 0.18);
    for (const b of s.blades) {
      rememberPose(b);
      b.phaseTime += TICK;
    }
    if (advance) {
      for (const e of s.enemies) e.animTime += TICK;
      advanceWarnings(w);
    }
    updatePlayer(w, { ...IDLE, moveX: x / 99, moveZ: z / 99, slash: !!(buttons & 1),
      dash: !!(buttons & 2), dashHeld: !!(buttons & 4), volley: !!(buttons & 8), toggleAuto: !!(buttons & 512), preciseDash: !!(buttons & 1024) });
    if (advance) updateEnemies(w);
    const dead = s.phase === 'dead';
    if (!dead) {
      updateLock(w, !!(buttons & 256));
      if (armed) updateBlades(w);
      updateToll(w, 0);
      updateOrbs(w);
      drainFervor(w);
      refreshMultipliers(w);
    }
    const won = !dead && !s.enemies.length && !s.orbs.length && s.stats.kills === 2;
    if (won) w.events.push({ type: 'won' });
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

it('dashes on the contact tick and enters still water without double-counting a claw', () => {
  let dodged = false;
  const { types } = run({ seed: 67, auto: false, spawn: [0, 2, 6, -5], choose(s) {
    if (!dodged && s.enemies.some(e => e.warning && e.warning.duration - e.warning.time <= TICK)) {
      dodged = true;
      return [99, 0, 1026];
    }
    return [0, 0, 0];
  } });
  assert.equal(types.filter(e => e === 'still').length, 1);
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

function compareSpring(file, bytes, limit, final = null) {
  const make = vi.spyOn(world, 'createWorld');
  const sim = createSim(), w = make.mock.results[0].value;
  make.mockRestore();
  const keys = ['slash', 'dash', 'dashHeld', 'volley', 'volleyHeld', 'wheel', 'myriad', 'formation', 'cycleTarget', 'toggleAuto', 'preciseDash'];
  let input, draws = 0, comparisons = 0, events = 0;
  const next = Rng.prototype.next;
  const spy = vi.spyOn(Rng.prototype, 'next').mockImplementation(function () {
    if (this === w.rng) ++draws;
    return next.call(this);
  });
  try {
    const step = openTape(sim, bytes, reference.seed, action => {
      const mask = keys.reduce((bits, key, k) => bits | (+action[key] << k), 0);
      input = [Math.round(action.moveX * 99), Math.round(action.moveZ * 99), mask];
    });
    const p = spawnSync(process.env.HK_NATIVE_DIR + '/pond', final ? [file, '--complete'] : [file], {
      input: String(limit) + '\n', encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.equal(p.status, 0, p.stderr || String(p.error));
    const rows = p.stdout.trim().split(/\r?\n/);
    assert.equal(rows.length, limit);
    if (!final) {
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
      assert(step());
      const e = sim.drainEvents();
      const wave = w.state.wave;
      const { rank, player, blessings, offer, ordeal: o, telegraphs } = w.state;
      const warnings = o && telegraphs.filter(m => m.ownerId === o.ownerId);
      const expected = [...input, draws, wave.timer, +(wave.phase === 'fighting'), wave.remaining, w.director.groupTimer,
        w.state.soul.gauge, w.state.soul.need, w.state.soul.edge, w.arsenal.gained,
        w.arsenal.surplus, w.arsenal.manifestLeft, w.arsenal.mergeLeft, w.state.stats.merges, +w.state.wheel.ready,
        wave.number, rank.points, rank.tempered, player.maxHp, rank.index, rank.floor, rank.next, w.director.trial,
        w.state.intent.charge, +w.state.intent.ready, +!!offer, ...BLESSING_ORDER.map(id => blessings[id]),
        ...(offer ? [offer.time, ...offer.lotuses.flatMap(b => [BLESSING_ORDER.indexOf(b.blessing), b.x, b.z, b.held])] : []),
        w.state.toll.charge, w.state.toll.age, w.heard.length, ...w.heard, ...w.state.enemies.map(f => f.tolled),
        ...(o ? [['', 'gathers', 'falls', 'passes'].indexOf(o.phase), o.rank, o.ownerId, o.bolts, o.sent,
          o.time, o.left, o.wounds, o.fates.length, ...o.fates.map(f => +(f === 'struck')),
          warnings.length, ...warnings.flatMap(m => [m.id, m.x, m.z, m.radius, m.duration, m.time, +o.marks.includes(m)])] : [0]),
        w.state.grove.stalks.length, ...w.state.grove.stalks.flatMap(s => [s.id, s.x, s.z, s.height, s.at, s.age, s.cut]),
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
        const report = { seed: reference.seed, rules: reference.rules, tape: createHash('sha256').update(bytes).digest('hex'),
          tick: i + 1, first, input, draws, state: w.rng.state, enemies: w.state.enemies.map(f =>
            [f.id, f.kind, f.anim, f.hp, f.x, f.z]), events: e, before: i ? rows[i - 1] : null,
          web: expected.map(n => Object.is(n, -0) ? '-0' : String(n)), native: rows[i] };
        writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
        assert.fail('ordinary tick ' + (i + 1) + ' field ' + first + ' expected ' + expected[first] +
          ' got ' + actual[first] + ' (' + path + ')');
      }
    }
    assert.equal(step(), false);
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
  assert.equal(name, reference.rules);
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
      compareSpring(file, bytes, limit, final);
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
