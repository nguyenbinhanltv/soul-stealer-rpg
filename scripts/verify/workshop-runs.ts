/** Smoke runs using the real player controls (including choosing a lotus). */
import { botFor } from '../../tests/bot';
import { createSim } from '../../src/game/sim';
import { recorded } from '../../src/game/tape';
import { SITES } from '../../src/game/workshops/types';
import { CALLING_ORDER } from '../../src/game/config';
import { outcomeOf } from '../../src/game/replay';
import { siteAt } from '../../src/game/workshops/route';
import assert from 'node:assert/strict';

/** A separate endurance check. No skipping, spawning, attacking or selecting rewards via debug. */
function endurance() {
  const sim = createSim();
  const { state } = sim;
  const bot = botFor('sword', 321, { reaction: 0.1, awareness: 1 });
  sim.startRun({ seed: 321, calling: 'sword', biome: 'summer' });
  sim.debug.setInvulnerable(true);
  let expected = 1;
  let bosses = 0;
  let last = 0;
  while (state.wave.number <= 90 && state.phase === 'playing') {
    sim.step(bot.decide(state));
    for (const event of sim.drainEvents()) {
      if (event.type === 'waveStart') {
        assert.equal(event.number, expected++);
        assert.equal(state.workshop?.site ?? null, siteAt(321, event.number));
        if (event.number <= 5) assert.equal(state.workshop, undefined);
        else {
          assert.equal(state.workshop?.shards.length, 0);
          assert.equal(state.workshop?.casts.length, 0);
        }
        last = state.tick;
      }
      if (event.type === 'bossDefeated') {
        bosses++;
        console.log(
          JSON.stringify({
            wave: state.wave.number,
            seconds: Math.round(state.time),
            site: state.workshop?.site,
            bosses,
            stamps: state.workshop?.stamps,
            invulnerable: true,
          }),
        );
      }
    }
    assert.ok(state.tick - last < 60 * 600, `stalled on floor ${state.wave.number}`);
  }
  assert.equal(state.wave.number, 91);
  assert.equal(expected, 91);
  assert.equal(bosses, 18);
  console.log('Two uninterrupted cycles complete. Invulnerability enabled for this check only.');
}

if (process.argv.includes('--cycles')) endurance();
else checkLessons();

function checkLessons() {
  for (const site of SITES) {
    for (const calling of CALLING_ORDER) {
      const seed = 321,
        options = { site, step: 1 };
      const sim = recorded(createSim());
      const bot = botFor(calling, seed, { reaction: 0.1, awareness: 1 });
      const floors: number[] = [],
        hits: Record<string, number> = {};
      let successes = 0,
        work = 0,
        peak = 0;
      sim.startRun({ seed, calling, biome: 'summer', workshop: options });
      const s = sim.state;
      while (s.phase === 'playing' && !s.workshop?.complete && s.tick < 60 * 540) {
        sim.step(bot.decide(s));
        const floor = s.workshop!;
        if (floor.successes > work) successes += floor.successes - work;
        work = floor.successes;
        peak = Math.max(peak, s.enemies.length);
        for (const e of sim.drainEvents()) {
          if (e.type === 'waveStart') floors.push(s.tick);
          if (e.type === 'playerHit') hits[e.by] = (hits[e.by] || 0) + e.damage;
        }
      }
      const tape = sim.snapshotTape()!;
      const back = recorded(createSim()),
        next = back.resumeTape(tape, seed, options);
      while (next()) back.drainEvents();
      assert.deepEqual(outcomeOf(back.state), outcomeOf(s));
      assert.equal(back.state.player.hp, s.player.hp);
      assert.equal(back.state.tick, s.tick);
      console.log(
        JSON.stringify({
          site,
          calling,
          seed,
          complete: s.workshop?.complete,
          phase: s.phase,
          wave: s.wave.number,
          seconds: Math.round(s.time),
          floors,
          peak,
          hp: s.player.hp,
          kills: s.stats.kills,
          points: s.rank.points,
          hits,
          successes,
          replay: true,
        }),
      );
      assert.ok(s.workshop?.complete, `${site} / ${calling} did not clear all five floors`);
      assert.equal(floors.length, 5);
      assert.ok(successes > 0);
    }
  }
  for (const site of SITES) {
    for (const step of [1, 2, 3, 4, 5]) {
      const sim = createSim();
      sim.startRun({ seed: 321, biome: 'winter', workshop: { site, step, demo: true } });
      const bot = botFor('sword', 321);
      while (!sim.state.workshop?.complete && sim.state.tick < 1450) {
        sim.step(bot.decide(sim.state));
        sim.drainEvents();
      }
      console.log(
        JSON.stringify({
          demo: site,
          step,
          success: sim.state.workshop?.successes,
          tick: sim.state.tick,
          complete: sim.state.workshop?.complete,
        }),
      );
      assert.ok(sim.state.workshop?.complete && sim.state.workshop.successes, 'lesson ended without demonstrating its counter');
    }
  }
  console.log(JSON.stringify({ route: Array.from({ length: 18 }, (_, i) => siteAt(321, i * 5 + 1)) }));
}
