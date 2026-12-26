import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { TICK } from '../../../src/game/config';
import * as common from '../../../src/game/enemies/common';
import { updateEnemies } from '../../../src/game/enemies';
import { advanceWarnings } from '../../../src/game/hazards';
import { Rng } from '../../../src/game/rng';
import { createWorld } from '../../../src/game/world';

const gait = ['spawn', 'idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'stagger', 'death'];
function fields(e) {
  const w = e.warning;
  return [e.id, e.x, e.z, e.vx, e.vz, e.facing, gait.indexOf(e.anim), e.animTime,
    e.animDuration, e.cooldown, e.circle, e.circleLeft, e.sway, e.slipRest, +e.struck, +common.isHittable(e),
    w?.id ?? 0, w?.x ?? 0, w?.z ?? 0, w?.facing ?? 0, w?.time ?? 0];
}

function compare(seed, start, duration, trajectory) {
  const w = createWorld(), { player, enemies } = w.state;
  w.rng = new Rng(seed);
  [player.x, player.z] = start;
  common.spawnEnemy(w, 'husk', start[2], start[3]);
  common.spawnEnemy(w, 'husk', start[4], start[5]);
  const input = [[seed, duration, ...start]], rows = [], hits = [], changes = [];
  // Isolate contact detection from parry, HP and push. The hero follows a prescribed path.
  let tick = 0, contacts = 0;
  const hit = vi.spyOn(common, 'hurtPlayer').mockImplementation((_, e) => {
    contacts = contacts * 10 + e.id;
    hits.push([tick, e.id]);
  });
  try {
    for (tick = 1; tick <= duration; tick++) {
      const [x, z, vx, vz, facing, advance, calm] = trajectory(tick);
      input.push([x, z, vx, vz, facing, +advance, +calm]);
      w.state.phase = calm ? 'dead' : 'playing';
      Object.assign(player, { x, z, vx, vz, facing });
      contacts = 0;
      if (advance) {
        for (const e of enemies) e.animTime += TICK;
        advanceWarnings(w);
        updateEnemies(w);
        changes.push(...w.events.splice(0).filter(e => e.attack === 'claw').map(e => [tick, e.enemyId, e.type]));
      }
      rows.push([tick, w.rng.state, w.lastId, contacts, ...enemies.flatMap(fields)]);
    }
  } finally {
    hit.mockRestore();
  }
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/husk', [], {
    input: input.map(row => row.join(' ')).join('\n') + '\n', encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  const lines = proc.stdout.trim().split(/\r?\n/);
  assert.equal(lines.length, duration);
  lines.forEach((line, i) => assert.deepEqual(line.split(' ').map(Number), rows[i], 'first different tick ' + (i + 1)));
  return { hits, changes };
}

it('runs two Husk turns in order, including warning, contact, lunge and retreat', () => {
  const { hits, changes } = compare(12345, [0, 0, 0, 4, 2, -6], 3600, t => [0, 0, 0, 0, 0.4, true, t > 3400]);
  assert.ok(hits.length >= 20 && new Set(hits.map(h => h[1])).size === 2);
  for (const [tick, id] of hits) {
    assert.ok(changes.some(([at, foe, type]) => type === 'enemyWindup' && foe === id && tick - at === 34));
    assert.ok(changes.some(([at, foe, type]) => type === 'enemyAttack' && foe === id && tick - at === 4));
  }
  assert.ok(hits.every(([tick]) => tick <= 3400));
});

it('follows a moving target between stones and freezes hostile ticks during a dodge slowdown', () => {
  const path = t => [9 * Math.sin(t * 0.012), 6 * Math.cos(t * 0.012)];
  const { changes } = compare(123, [0, 6, 8.4, -0.3, 8.4, -0.3], 1800, t => {
    const [x, z] = path(t), [px, pz] = path(t - 1);
    return [x, z, (x - px) / TICK, (z - pz) / TICK, t * 0.012, t < 400 || t >= 650 || t % 4 === 0, false];
  });
  assert.ok(changes.length > 0);
});

it('separates coincident bodies including when both overlap the hero', () => {
  compare(45, [0, 0, 0, 0, 0, 0], 360, () => [0, 0, 0, 0, 0, true, false]);
});
