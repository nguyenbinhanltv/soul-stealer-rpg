/** A season picked by hand: as often as he likes while the fight stands still, and still the tape knows all of it. */
import { describe, expect, it } from 'vitest';
import { SeasonChoice } from '../src/engine/seasonChoice';
import { DAILY_MARK } from '../src/game/daily';
import { outcomeOf, replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { BiomeId } from '../src/game/types';
import { Bot } from './bot';

/** Plays an autumn until the wind blows, stops there to pick these seasons, and plays on. */
function play(seed: number, picked: readonly BiomeId[]) {
  const sim = recorded(createSim());
  const season = new SeasonChoice(sim);
  const bot = new Bot(seed);
  sim.startRun({ seed, biome: 'autumn' });
  const step = () => {
    season.settle();
    sim.step(bot.decide(sim.state));
    sim.drainEvents();
  };
  while (sim.state.wind.phase !== 'blowing' && sim.state.tick < 6000) step();
  expect(sim.state.wind.phase).toBe('blowing');
  for (const biome of picked) {
    season.pick(biome);
    expect(season.shown).toBe(biome);
  }
  for (let i = 0; i < 900; i++) step();
  return { outcome: outcomeOf(sim.state), tape: sim.takeTape()!, biome: sim.state.biome };
}

describe('a season picked by hand', () => {
  it('is the last one of a pause, and the board plays the same run', { timeout: 60_000 }, () => {
    const same = play(1, []);
    for (const picked of [['spring', 'autumn'], ['spring', 'winter', 'summer']] as const) {
      const { outcome, tape, biome } = play(1, picked);
      expect(biome).toBe(picked.at(-1));
      expect(replay(tape, 1, 1e9)).toEqual(outcome);
      // Whoever goes back to where he was has changed nothing.
      if (biome === 'autumn') expect(outcome).toEqual(same.outcome);
    }
  });

  it('is there at once before a run, and never in the trial of the day', () => {
    const sim = recorded(createSim());
    const season = new SeasonChoice(sim);
    season.pick('winter');
    expect(sim.state.biome).toBe('winter');
    sim.startRun({ seed: 0 });
    season.pick('summer');
    expect([season.shown, sim.state.biome]).toEqual(['summer', 'winter']);
    season.forget();
    season.settle();
    expect([season.shown, sim.state.biome]).toEqual(['winter', 'winter']);

    const seed = DAILY_MARK * 65536 + 7;
    sim.startRun({ seed });
    const { biome } = sim.state;
    season.pick(biome === 'winter' ? 'summer' : 'winter');
    expect(season.shown).toBe(biome);
  });
});
