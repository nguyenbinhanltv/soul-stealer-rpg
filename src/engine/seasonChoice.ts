/**
 * The season that he picks by hand. A run takes it up with its next tick, and only the last one that he picked until
 * then: the tape has room for one between two ticks, and a season that has come and gone still leaves something behind in
 * the run. While the fight stands still he can therefore try them all.
 */
import { isDaily } from '../game/daily';
import type { BiomeId, Sim } from '../game/types';

export class SeasonChoice {
  private next: BiomeId | null = null;

  constructor(private readonly sim: Sim) {}

  pick(biome: BiomeId): void {
    const { phase, seed } = this.sim.state;
    if (phase !== 'playing') this.sim.setBiome(biome);
    // The trial of the day has a season of its own.
    else if (!isDaily(seed)) this.next = biome;
  }

  /** What he has picked last, or else the season it is. */
  get shown(): BiomeId {
    return this.next ?? this.sim.state.biome;
  }

  settle(): void {
    const { next } = this;
    this.next = null;
    if (next && next !== this.sim.state.biome) this.sim.setBiome(next);
  }

  forget(): void {
    this.next = null;
  }
}
