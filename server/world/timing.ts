import { createHistogram } from 'node:perf_hooks';

// Region and gateway are processes on one host. Use its monotonic clock, including for IPC.
export const clockMs = () => Number(process.hrtime.bigint() / 1000n) / 1000;

/** Bounded lifetime distribution, independent of the rolling samples used for admission control. */
export class Timing {
  private readonly histogram = createHistogram({ highest: 3600_000_000, figures: 3 });
  record(ms: number) {
    this.histogram.record(Math.max(1, Math.min(3600_000_000, Math.round(ms * 1000))));
  }
  snapshot() {
    const h = this.histogram;
    return {
      count: h.count,
      p50: h.percentile(50) / 1000,
      p95: h.percentile(95) / 1000,
      p99: h.percentile(99) / 1000,
      max: h.max / 1000,
    };
  }
}
