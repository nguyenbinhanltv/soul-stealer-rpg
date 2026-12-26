import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { TICK } from '../../../src/game/config';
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
import { IDLE } from '../../../tests/bot';

const acts = ['idle', 'run', 'sheathe', 'recall', 'slash', 'dash', 'hurt', 'dead', 'cast', 'guard', 'parry'];
const gaits = ['spawn', 'idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'stagger', 'death'];
const cues = ['slash', 'dash', 'guard', 'parry', 'enemyWindup', 'enemyAttack', 'hit', 'kill', 'playerHit',
  'dodge', 'still', 'devour', 'playerDeath', 'won', 'tossed', 'landed', 'collide', 'sheathe', 'lock'];

function snapshot(world, phase, events) {
  const { player: p, stats, soul, still: c, enemies, orbs, tick } = world.state;
  return [tick, world.rng.state, world.lastId, phase, p.hp, stats.damageDealt, stats.damageTaken, stats.kills,
    soul.devoured, soul.fervor, c.left, c.restLeft, c.clock, c.since, c.span,
    p.x, p.z, p.vx, p.vz, p.pushX, p.pushZ, p.facing, acts.indexOf(p.action), p.actionTime, p.actionDuration,
    +p.home, p.calm, +p.autoSlash, p.slashBuffer, p.dashBuffer, +p.slashHeld, p.restless,
    p.invulnLeft, p.dodgeLeft, p.dashCooldownLeft, p.comboLeft,
    +p.drawn, +p.slashLanded, p.combo, p.nextCombo, p.slashTarget, p.slashFacing, ['fall', 'thrust', 'whirl', 'rise'].indexOf(p.form),
    world.state.lockId, +world.volley.manualLock, enemies.length, ...enemies.flatMap(e => [e.id, e.x, e.y, e.z, e.vx, e.vz, e.facing, e.hp, e.pushX, e.pushZ,
      e.steadyLeft, gaits.indexOf(e.anim), e.animTime, e.animDuration, e.thrown, e.groundedLeft,
      +!!e.surge, e.warning?.id ?? 0, e.warning?.time ?? 0]),
    orbs.length, ...orbs.flatMap(o => [o.id, ['burst', 'hover', 'homing'].indexOf(o.phase), o.x, o.y, o.z,
      o.vx, o.vy, o.vz, o.value, o.age, o.phaseAge, o.hoverFor, o.homeFor, o.bend]),
    events.length, ...events.flatMap(e => [cues.indexOf(e.type), e.type === 'slash' ? p.slashTarget : e.enemyId ?? 0,
      e.combo ?? e.damage ?? e.value ?? e.otherId ?? 0, +!!e.crit])];
}

// Assemble only the ordinary pond systems under test, in sim.ts order.
// Neither side starts the wave director, orbiting blades or a school session.
function run({ seed = 12345, spawn = [-1.8, 5, 2.4, 6.5], auto = true, choose = () => [0, 0, 0] }) {
  const w = createWorld(), s = w.state, p = s.player = createPlayer(0.4);
  s.phase = 'playing';
  p.autoSlash = auto;
  refreshMultipliers(w);
  w.rng = new Rng(seed);
  spawnEnemy(w, 'husk', spawn[0], spawn[1]);
  spawnEnemy(w, 'husk', spawn[2], spawn[3]);
  w.events.length = 0;
  const input = [[seed, ...spawn, +auto]], expected = [], cuesAt = [];
  for (let i = 0; i < 3600; i++) {
    const [x, z, buttons] = choose(s, i + 1);
    input.push([x, z, buttons]);
    const advance = flow(w);
    s.tick++;
    s.time += TICK;
    p.actionTime += TICK;
    if (advance) {
      for (const e of s.enemies) e.animTime += TICK;
      advanceWarnings(w);
    }
    updatePlayer(w, { ...IDLE, moveX: x / 99, moveZ: z / 99, slash: !!(buttons & 1),
      dash: !!(buttons & 2), toggleAuto: !!(buttons & 512), preciseDash: !!(buttons & 1024) });
    if (advance) updateEnemies(w);
    const dead = s.phase === 'dead';
    if (!dead) {
      updateLock(w, !!(buttons & 256));
      updateOrbs(w);
      drainFervor(w);
      refreshMultipliers(w);
    }
    const won = !dead && !s.enemies.length && !s.orbs.length && s.stats.kills === 2;
    if (won) w.events.push({ type: 'won' });
    const events = w.events.splice(0).filter(e => cues.includes(e.type));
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
