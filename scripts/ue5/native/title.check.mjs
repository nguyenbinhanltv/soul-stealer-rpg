import assert from 'node:assert/strict';
import { it } from 'vitest';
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
