import { strict as assert } from 'node:assert';
import { PLAYER, TICK } from '../../../src/game/config';
import { Flinch } from '../../../src/render/actors/flinch';

// Compare CPU material inputs for two Husk bodies and the ronin. The web
// training harness shares player, damage, death and invulnerability rules.
export function checkTint(log, run) {
  const samples = [...log.matchAll(/Pond tint ([^\r\n]+)/g)].map(m => m[1].trim().split(/\s+/).map(Number));
  const updates = [...log.matchAll(/Pond ink (\d+) /g)].map(m => Number(m[1]));
  assert.deepEqual(samples.map(s => s[0]), updates);
  let frame = 0, worst = 0, impacts = 0, burns = 0;
  for (const auto of [true, false, true]) {
    const flinches = [new Flinch(), new Flinch()];
    let hit = 0, blink = 0;
    run({ ticks: 255, armed: true, auto, choose: (_, tick) => [0, 0, auto && (tick === 42 || tick === 49) ? 8 : 0],
      observe(sim, events) {
        if (events.some(e => e.type === 'playerHit')) {
          hit = 1;
          blink = PLAYER.hurtInvuln;
        }
        let dt = TICK;
        assert.equal(samples[frame]?.[0], sim.tick);
        while (samples[frame]?.[0] === sim.tick) {
          hit = Math.max(0, hit - 5 * dt);
          blink = sim.player.invulnLeft > 0 ? Math.max(0, blink - dt) : 0;
          const soft = blink > 0 ? 0.5 - 0.5 * Math.cos(blink * 8 * Math.PI) : 0;
          const expected = [Math.max(hit * hit * 0.5, soft * 0.06)];
          for (let i = 0; i < 2; i++) {
            const enemy = sim.enemies.find(f => f.id === i + 3);
            if (!enemy) {
              expected.push(0, 0);
              continue;
            }
            const strength = flinches[i].update(enemy.flash, dt);
            const progress = enemy.animDuration ? Math.min(1, Math.max(0, enemy.animTime - TICK) / enemy.animDuration) : 0;
            const gone = enemy.anim === 'death' ? (Math.max(progress, 0.2) - 0.2) / 0.8 : 0;
            expected.push(0.3 * strength, gone);
            if (gone > 0) burns++;
          }
          const [, ...values] = samples[frame++];
          assert.equal(values.length, 5);
          for (let k = 0; k < values.length; k++) {
            const error = Math.abs(values[k] - expected[k]);
            assert(error <= 1e-7, 'material input ' + k + ' at tick ' + sim.tick + ' got ' + values[k] + ' expected ' + expected[k]);
            worst = Math.max(worst, error);
          }
          if (dt && events.some(e => e.type === 'hit' || e.type === 'playerHit')) impacts++;
          dt = 0;
        }
      }
    });
  }
  assert.equal(frame, samples.length);
  assert(impacts > 0 && burns > 0);
  console.log('Pond tint', JSON.stringify({ frame, impacts, burns, worst }));
}
