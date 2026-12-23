/** Quality presets, plus a governor that trades resolution for frame rate. */
import type { QualityLevel, QualitySettings } from './contracts';

export const QUALITY: Record<QualityLevel, QualitySettings> = {
  high: { level: 'high', maxDpr: 2, samples: 4, shadowSize: 2048, reflection: 0.5, bloom: true, particles: 1 },
  medium: { level: 'medium', maxDpr: 1.5, samples: 4, shadowSize: 1536, reflection: 0.35, bloom: true, particles: 0.6 },
  low: { level: 'low', maxDpr: 1, samples: 0, shadowSize: 1024, reflection: 0, bloom: true, particles: 0.35 },
};

/** Phones and tablets start on medium; everything else on high. */
export function defaultQuality(): QualityLevel {
  return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}

const LOWEST = 0.6;
const SLOW = 1 / 48;
const SMOOTH = 1 / 58;

/**
 * Lowers the render scale when frames run long and raises it again when there
 * is headroom. It moves in small steps, and waits longer to raise it after each
 * time it had to give way, so the picture does not pump.
 */
export class ResolutionGovernor {
  scale = 1;
  private average = 1 / 60;
  private settle = 3;
  private patience = 4;
  /** Longest average frame time while the scale was still near 1. */
  private before = 0;

  /** Returns true when `scale` changed. */
  update(dt: number): boolean {
    // One long frame, such as the first after coming back to the tab, says nothing about the pace.
    // A run of them still raises the average quickly.
    const sample = Math.min(dt, this.average * 2);
    this.average += (sample - this.average) * Math.min(1, sample * 2);
    this.settle -= dt;
    // The average is still climbing when the first step is taken.
    if (this.scale >= 0.9) this.before = Math.max(this.before, this.average);
    if (this.settle > 0) return false;
    if (this.average > SLOW) {
      if (this.scale > LOWEST) {
        if (this.scale === 1) this.before = this.average;
        this.scale = Math.max(LOWEST, this.scale - 0.1);
        this.settle = 1.5;
        this.patience = Math.min(60, this.patience * 2);
        return true;
      }
      if (this.average > this.before * 0.9) {
        // A third of the pixels and no faster: something else sets the pace, such as a
        // power-saving 30 Hz display. Give the sharpness back.
        this.scale = 1;
        this.before = 0;
        this.settle = 60;
        return true;
      }
    } else if (this.average < SMOOTH && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.05);
      this.settle = this.patience;
      return true;
    }
    return false;
  }

  reset(): void {
    this.scale = 1;
    this.average = 1 / 60;
    this.settle = 3;
    this.patience = 4;
    this.before = 0;
  }
}
