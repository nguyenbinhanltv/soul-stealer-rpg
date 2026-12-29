/** The trial of the day: the same for everybody, whatever they had chosen. */
import { describe, expect, it } from 'vitest';
import { DAILY } from '../server/protocol.ts';
import { ARMS, ARMS_ORDER, BIOME_ORDER, OMEN_ORDER, OMENS_FROM } from '../src/game/config';
import { replay } from '../src/game/replay';
import { omenOf } from '../src/game/signs';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import { isDaily, dailyTerms, DAILY_MARK } from '../src/game/daily';
import { IDLE, playRun, warmUp } from './bot';

warmUp();
const seedWith = (rest: number) => DAILY_MARK * 0x10000 + rest;

describe('the seed of a trial', () => {
  it('bears the mark that the board gives it, and no other seed does', () => {
    expect(Number.parseInt(DAILY.mark, 16)).toBe(DAILY_MARK);
    expect(isDaily(seedWith(0))).toBe(true);
    expect(isDaily(seedWith(0xffff))).toBe(true);
    for (const other of [0, 1, 7, DAILY_MARK, seedWith(0) - 1, seedWith(0xffff) + 1, 2 ** 31, 2 ** 32 - 1]) expect(isDaily(other)).toBe(false);
  });

  it('can hold every season, omen and set of arms, about as often', () => {
    const seen = new Map<string, number>();
    for (let rest = 0; rest < 0x10000; rest++) {
      const { arms, biome, omen } = dailyTerms(seedWith(rest));
      for (const each of [arms, biome, omen]) seen.set(each, (seen.get(each) ?? 0) + 1);
    }
    for (const list of [ARMS_ORDER, BIOME_ORDER, OMEN_ORDER]) for (const each of list) expect(seen.get(each)).toBeCloseTo(0x10000 / list.length, -2);
  });

  it('hangs one omen over all of it, and leaves other runs alone', () => {
    const seed = seedWith(1234);
    const { omen } = dailyTerms(seed);
    expect([1, 5, 6, 11, 40].map((wave) => omenOf(seed, wave))).toEqual(Array(5).fill(omen));
    expect([1, 5, 10].map((wave) => omenOf(1234, wave))).toEqual([null, null, null]);
    expect(omenOf(1234, OMENS_FROM * 5)).not.toBeNull();
  });
});

describe('the run', () => {
  it('begins on its own terms, whatever he had chosen', () => {
    const seed = seedWith(4321);
    const terms = dailyTerms(seed);
    const sim = createSim();
    sim.setBiome(BIOME_ORDER.find((biome) => biome !== terms.biome) ?? 'spring');
    sim.startRun({ seed, biome: sim.state.biome, arms: ARMS_ORDER.find((arms) => arms !== terms.arms) });
    expect(sim.state).toMatchObject({ biome: terms.biome, arms: terms.arms, omen: { id: terms.omen } });
    expect(sim.state.blades).toHaveLength(ARMS[terms.arms].blades.length);
  });

  it('lets nobody change the season by hand, until it is over', () => {
    const sim = createSim();
    sim.startRun({ seed: seedWith(9) });
    const { biome } = sim.state;
    const other = BIOME_ORDER.find((each) => each !== biome) ?? 'spring';
    sim.setBiome(other);
    expect(sim.state.biome).toBe(biome);
    sim.toTitle();
    sim.setBiome(other);
    expect(sim.state.biome).toBe(other);
    sim.startRun({ seed: 9 });
    sim.setBiome(biome);
    expect(sim.state).toMatchObject({ biome, omen: null });
  });

  it('is played again by the board, with a key for the season pressed in vain', () => {
    const seed = seedWith(777);
    const sim = recorded(createSim());
    sim.startRun({ seed, biome: 'winter', arms: 'empty' });
    let ticks = 0;
    while (sim.state.phase === 'playing' && ticks < 60 * 90) {
      if (ticks === 300) sim.setBiome('winter');
      sim.step({ ...IDLE, moveX: Math.sin(ticks / 80), moveZ: Math.cos(ticks / 60), volley: ticks % 150 === 0 });
      ticks++;
    }
    const { points } = sim.state.rank;
    const { kills } = sim.state.stats;
    const tape = sim.takeTape();
    expect(tape && replay(tape, seed, ticks)).toMatchObject({ points, kills, details: { season: dailyTerms(seed).biome } });
  });

  it.each(OMEN_ORDER)('can be played by the rules under the omen %s', (omen) => {
    const report = playRun({ seed: seedWith(OMEN_ORDER.indexOf(omen) * BIOME_ORDER.length), zones: 1, maxSeconds: 400 });
    expect(report.violation).toBeNull();
    expect(report.wave).toBeGreaterThanOrEqual(4);
  });
});
