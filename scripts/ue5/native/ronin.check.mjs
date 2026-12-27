import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { it, vi } from 'vitest';
import { isAlive, isHittable } from '../../../src/game/enemies/common';
import * as player from '../../../src/game/player';
import { Rng } from '../../../src/game/rng';
import { createSim } from '../../../src/game/sim';
import { openTape, recorded } from '../../../src/game/tape';
import { loosened } from '../../../src/game/wounds';
import * as world from '../../../src/game/world';
import { IDLE } from '../../../tests/bot';

const actions = ['idle', 'run', 'sheathe', 'recall', 'slash', 'dash', 'hurt', 'dead', 'cast', 'guard', 'parry'];
const forms = ['fall', 'thrust', 'whirl', 'rise'];
const ordinary = 'docs/ue5/ordinary-12345.tape';

function state(p) {
  return [p.x, p.z, p.vx, p.vz, p.facing, actions.indexOf(p.action), p.actionTime, p.actionDuration, +p.home,
    +p.drawn, +p.slashLanded, p.combo, p.nextCombo, p.slashTarget, p.slashFacing, forms.indexOf(p.form),
    p.comboLeft, p.slashBuffer, p.dashBuffer, p.dashCooldownLeft, p.dodgeLeft, p.invulnLeft, p.dashX, p.dashZ, p.calm];
}

// Supply only systems outside the player slice. The native side advances its own player
// continuously and must consume all player RNG draws, including the soul burst order.
function windowOf(file, start, length) {
  const input = [], expected = [];
  const make = vi.spyOn(world, 'createWorld');
  const sim = createSim(), run = make.mock.results[0].value;
  make.mockRestore();
  const step = openTape(sim, readFileSync(file), 12345);
  for (let i = 0; i < start; i++) { assert(step()); sim.drainEvents(); }
  const p = sim.state.player;
  const initial = [run.rng.state, p.x, p.z, p.vx, p.vz, p.facing, actions.indexOf(p.action),
    p.actionTime, p.actionDuration, +p.home, +p.autoSlash, p.slashFacing];
  const update = player.updatePlayer, next = Rng.prototype.next;
  let outside = 0, inside = false;
  const random = vi.spyOn(Rng.prototype, 'next').mockImplementation(function () {
    if (this === run.rng && !inside) outside++;
    return next.call(this);
  });
  const watch = vi.spyOn(player, 'updatePlayer').mockImplementation((w, command) => {
    const { enemies, orbs, still } = w.state;
    const at = w.events.length, before = orbs.length;
    const targets = enemies.flatMap(e => {
      assert.equal(e.kind, 'husk');
      assert.equal(e.wardedBy, 0);
      return [e.id, e.x, e.z, e.radius, +isHittable(e), +isAlive(e), e.hp,
        e.souls + loosened(e) + +(e.tolled > 0)];
    });
    input.push([outside, p.attackSpeed / (p.autoSlash ? 1 : 1.25), p.damageMul / (p.autoSlash ? 1 : 1.3),
      +(still.left > 0), enemies.length, ...targets].join(' '));
    outside = 0;
    inside = true;
    update(w, command);
    inside = false;
    const hits = w.events.slice(at).filter(e => e.type === 'hit' && e.source === 'katana');
    const released = orbs.slice(before);
    expected.push([...state(p), w.rng.state, hits.length, ...hits.flatMap(h => [h.enemyId, h.damage,
      enemies.find(e => e.id === h.enemyId).hp, +h.crit, h.dirX, h.dirZ]),
      released.length, ...released.flatMap(o => [o.vx, o.vy, o.vz, o.value, o.hoverFor, o.bend])]);
  });
  try {
    for (let i = 0; i < length; i++) { assert(step()); sim.drainEvents(); }
    assert.equal(input.length, length);
  } finally {
    watch.mockRestore();
    random.mockRestore();
  }

  return (change = -1, rate = 60) => {
    const data = [[start, length, change, rate, ...initial].join(' '), ...input].join('\n') + '\n';
    const proc = spawnSync(process.env.HK_NATIVE_DIR + '/ronin', [file], { input: data, encoding: 'utf8' });
    if (proc.error) throw proc.error;
    assert.equal(proc.status, 0, proc.stderr || 'ronin exit ' + proc.status);
    const rows = proc.stdout.trim().split(/\r?\n/).map(s => s.split(' ').map(Number));
    assert.equal(rows.length, expected.length);
    const first = rows.findIndex((row, i) => !isDeepStrictEqual(row, expected[i]));
    if (change < 0 && first >= 0) assert.deepEqual(rows[first], expected[first], file + ' tick ' + (start + first + 1));
    return { rows, diff: first < 0 ? null : start + first + 1 };
  };
}

it('recomputes three consecutive cuts from recall to recovery and detects a dash at the contact tick', () => {
  const play = windowOf(ordinary, 220, 125);
  const { rows } = play();
  const ticks = predicate => rows.flatMap((r, i) => predicate(r) ? [221 + i] : []);
  assert.deepEqual(ticks(r => r[5] === actions.indexOf('slash') && r[6] === 0), [247, 291, 315]);
  assert.deepEqual(ticks(r => r[26] > 0), [255, 300, 326]);
  assert.deepEqual(rows.flatMap(r => Array.from({ length: r[26] }, (_, i) => r.slice(27 + i * 6, 29 + i * 6))),
    [[9, 78], [11, 78], [14, 78], [12, 17], [12, 28]]);
  for (const rate of [30, 120, 0]) assert.deepEqual(play(-1, rate).rows, rows);
  const changed = play(255);
  assert.equal(changed.diff, 255);
  assert.equal(changed.rows[255 - 221][26], 0);
});

function fixture(name, controls, auto) {
  const sim = recorded(createSim());
  sim.state.player.autoSlash = auto;
  sim.startRun({ seed: 12345 });
  for (const press of controls) sim.step({ ...IDLE, ...press });
  const file = process.env.HK_NATIVE_DIR + '/' + name + '.tape';
  writeFileSync(file, sim.takeTape());
  return windowOf(file, 0, controls.length)().rows;
}

it('sheathes and draws and preserves held cuts, whiffs, combo wrap and release', () => {
  fixture('sheathe', Array.from({ length: 106 }, (_, i) => ({ slash: i === 100 })), true);
  fixture('hold', Array.from({ length: 104 }, (_, i) => ({ slash: i < 82 })), false);
});

it('preserves dash i-frames, cooldown and buffered precise aim', () => {
  for (const preciseDash of [false, true]) {
    const rows = fixture('dash-' + preciseDash, Array.from({ length: 100 }, (_, i) => ({
      dash: i === 0 || i === 45, preciseDash, moveX: i <= 45 ? 1 : 0, moveZ: i > 45 ? -1 : 0,
    })), true);
    assert.equal(rows.filter(r => r[5] === actions.indexOf('dash') && r[6] === 0).length, 2);
    assert.equal(rows[55][22], preciseDash ? 1 : 0);
  }
});

it('agrees one tick before, at and after landing, buffer, combo expiry, i-frames and dash recovery', () => {
  const drive = (name, first, second, tick) => fixture(name + '-' + tick,
    Array.from({ length: 90 }, (_, i) => ({ [first]: i === 0, ...(i + 1 === tick ? { [second]: true } : {}) })), true);
  const held = fixture('base-attack', Array.from({ length: 90 }, (_, i) => ({ slash: i === 0 })), true);
  const landed = held.findIndex(r => r[10]) + 1;
  const ended = held.findIndex(r => r[16] > 0) + 1;
  const expired = held.findIndex((r, i) => i >= ended && r[16] === 0) + 1;
  const dash = fixture('base-dash', Array.from({ length: 90 }, (_, i) => ({ dash: i === 0 })), true);
  const exposed = dash.findIndex(r => r[20] === 0) + 1;
  const ready = dash.findIndex(r => r[19] === 0) + 1;
  assert.deepEqual([landed, ended, expired, exposed, ready], [10, 25, 59, 20, 52]);
  for (const offset of [-1, 0, 1]) {
    drive('land', 'slash', 'dash', landed + offset);
    drive('buffer', 'slash', 'slash', ended - 12 + offset);
    drive('combo', 'slash', 'slash', expired + offset);
    drive('vulnerable', 'dash', 'slash', exposed + offset);
    drive('cooldown', 'dash', 'dash', ready + offset);
  }
});
