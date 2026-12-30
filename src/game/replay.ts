/**
 * Plays a run again and says what it came to. This file, with all it needs, is what the board keeps of every version
 * of the game (dist/rules.js), so that a run is always judged by the rules it was played with. The server knows
 * nothing about a tape or a simulation: `replay` is all it calls, and has to stay as it is.
 */
import { TICK } from './config';
import { Math } from './exact';
import { createSim } from './sim';
import { playTape } from './tape';
import type { BiomeId, BladeArchetype, BladeTier, BlessingId, CallingId, OathId, OmenId, SimState } from './types';

/** What a run was like, for whoever looks at its line on the board. */
export interface RunDetails {
  /** What he fought as. */
  calling: CallingId;
  /** What he had sworn before he set out, if anything. */
  vows?: readonly OathId[];
  /** Where it ended. */
  season: BiomeId;
  omen: OmenId | null;
  bosses: number;
  /** His blades in the end, the best first. */
  blades: [BladeArchetype, BladeTier][];
  blessings: Partial<Record<BlessingId, number>>;
  /** Nội Lực, for whoever has that instead of blades. */
  force?: number;
}

export interface Outcome {
  wave: number;
  points: number;
  kills: number;
  /** Seconds, to one decimal. */
  time: number;
  details: RunDetails;
}

/** What a run has come to so far. Points and kills are whole numbers. */
export function outcomeOf({ wave, rank, stats, calling, vows, biome, omen, blades, blessings, fist, seal }: SimState): Outcome {
  const inner = fist ?? seal;
  return {
    wave: wave.number,
    points: rank.points,
    kills: stats.kills,
    time: Math.round(stats.time * 10) / 10,
    details: {
      calling,
      ...(vows.length > 0 && { vows }),
      season: biome,
      omen: omen?.id ?? null,
      bosses: stats.bossKills,
      blades: blades.map(({ archetype, tier }): [BladeArchetype, BladeTier] => [archetype, tier]).sort(([, a], [, b]) => b - a),
      blessings: Object.fromEntries(Object.entries(blessings).filter(([, level]) => level > 0)),
      ...(inner && { force: inner.force }),
    },
  };
}

/** The page lets a few more ticks pass before it notices that he has fallen. */
const AFTERWARDS = 1 / TICK;

/** Throws if this is not a tape, or one that is longer than `mostTicks`. */
export function replay(tape: Uint8Array, seed: number, mostTicks: number): Outcome {
  const sim = createSim();
  let ticks = 0;
  let fallen = 0;
  playTape(sim, tape, seed, () => {
    sim.drainEvents();
    if (++ticks > mostTicks) throw new Error('the tape is too long');
    if (sim.state.phase !== 'playing' && ++fallen > AFTERWARDS) throw new Error('the tape goes on after the end');
  });
  return outcomeOf(sim.state);
}
