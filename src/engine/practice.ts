import type { BiomeId, BladeArchetype, Sim } from '../game/types';

export interface Practice {
  wave: number;
  biome: BiomeId;
  blade: BladeArchetype | 'standard';
  safe: boolean;
}

export function rehearse(sim: Sim, { wave, biome, blade, safe }: Practice): void {
  // A fixed non-daily seed makes repeated trials comparable. Even a standard
  // loadout always goes through debug, invalidating the local tape.
  sim.startRun({ seed: 321, biome });
  sim.debug.gotoWave(wave);
  sim.debug.setInvulnerable(safe);
  if (blade !== 'standard') sim.debug.grantBlade(blade, 5);
}

/** Real RAF intervals, independent of simulation slowdown and the 100 ms step cap. */
export class PracticeStats {
  private readonly intervals = new Float32Array(3600);
  private samples = 0;
  private last = 0;
  hits = 0;

  frame(now: number): void {
    if (this.last && now > this.last) this.intervals[this.samples++ % this.intervals.length] = now - this.last;
    this.last = now;
  }

  interrupt(): void {
    this.last = 0;
  }

  summary() {
    // Only called on pause or defeat. Leave the ring in chronological order.
    const times = this.intervals.slice(0, this.samples).sort();
    const frames = times.length;
    const slow = Math.ceil(frames / 100);
    let total = 0, tail = 0;
    for (let i = 0; i < frames; i++) {
      total += times[i];
      if (i >= frames - slow) tail += times[i];
    }
    return {
      frames, hits: this.hits,
      fps: total ? Math.round(10000 * frames / total) / 10 : null,
      low: frames >= 100 ? Math.round(10000 * slow / tail) / 10 : null,
      p99ms: frames >= 100 ? Math.round(times[Math.ceil(frames * 0.99) - 1] * 10) / 10 : null,
    };
  }
}
