import assert from 'node:assert/strict';
import { it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createSim } from '../../../src/game/sim';
import { training } from './training.mjs';

it('uses the same boundary as a real title-to-pair transition without changing combat', () => {
  const sim = createSim();
  const ids = sim.state.blades.map(b => b.id);
  const last = Math.max(...ids);
  sim.startRun({ seed: 12345, arms: 'pair' });
  const make = previous => training(12345, [-1.8, 5, 2.4, 6.5], true, true, previous);
  const live = make(last), fresh = make(0);
  const identify = b => [b.id, b.archetype, b.tier];
  assert.equal(live.w.before, last);
  assert.deepEqual(live.w.state.blades.map(identify), sim.state.blades.map(identify));
  assert.ok(live.w.state.blades.every(b => !ids.includes(b.id)));
  const sample = (fixture, tick) => {
    const result = fixture.step(0, 0, tick === 42 || tick === 49 ? 8 : 0);
    const { player, enemies, blades, soul, stats } = fixture.w.state;
    return [result, player.action, player.hp, stats.kills, soul.devoured,
      enemies.map(e => [e.hp, e.anim, e.x, e.z]),
      blades.map(b => [b.phase, b.x, b.y, b.z, b.roll]), fixture.w.events.splice(0).map(e => e.type)];
  };
  for (let tick = 1; tick <= 268; ++tick) {
    const actual = sample(live, tick);
    assert.deepEqual(actual, sample(fresh, tick), 'tick ' + tick);
    assert.equal(actual[0].won, tick === 268);
  }
});

it('presents all five title blades at their original tier, position, direction and roll for 60 seconds', () => {
  const p = spawnSync(process.env.HK_NATIVE_DIR + '/title', [], { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 });
  if (p.error) throw p.error;
  assert.equal(p.status, 0, p.stderr);
  const rows = p.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, 3601 * 5);
  const sim = createSim();
  const family = ['slash', 'pierce', 'crush'];
  let index = 0;
  for (let tick = 0; tick <= 3600; ++tick) {
    assert.equal(sim.state.phase, 'title');
    for (const b of sim.state.blades) {
      const row = rows[index++].split(' ').map(Number);
      assert.deepEqual(row, [b.id, b.slot, family.indexOf(b.archetype), b.tier, b.x, b.y, b.z, b.dx, b.dy, b.dz, b.roll],
        'title ' + tick + ' / ' + b.slot);
    }
    sim.step({});
  }
  assert.equal(index, rows.length);
});
