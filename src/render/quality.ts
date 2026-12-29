/** Quality presets, plus a governor that trades sharpness for frame rate. */
import { flags } from '../flags';
import type { QualityLevel, QualitySettings } from './contracts';

export const QUALITY: Record<QualityLevel, QualitySettings> = {
  high: { level: 'high', maxDpr: 2, samples: 4, shadowSize: 2048, reflection: 0.5, bloom: true, particles: 1 },
  medium: { level: 'medium', maxDpr: 1.5, samples: 2, shadowSize: 1536, reflection: 0.35, bloom: true, particles: 0.6 },
  low: { level: 'low', maxDpr: 1, samples: 0, shadowSize: 1024, reflection: 0, bloom: true, particles: 0.35 },
};

/** What only the scenery has at a level. */
const EXTRAS: Record<QualityLevel, Pick<QualitySettings, 'corners' | 'kept'>> = {
  high: { corners: true, kept: true },
  medium: { corners: false, kept: true },
  low: { corners: false, kept: true },
};

/** From this pixel ratio on the pixels themselves are so fine that half of the samples will do. */
const FINE = 1.5;
/** What is left of the size of the mirror in the pond once it has been given up. */
const DIM = 0.6;

/** Phones and tablets start on medium; everything else on high. */
export function defaultQuality(): QualityLevel {
  return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}

/**
 * What goes before all else where it is there: the dark in the corners. The card has to make nothing new for that, so it need not
 * wait until nobody is about. The shadow that is kept costs next to nothing from one frame to the next, and stays.
 */
export const freeStepsOf = (level: QualityLevel, scenery = flags.scenery): number => Number(scenery && !!EXTRAS[level].corners);
/** How many steps the governor may take at a level before the resolution has to give way: those, fewer samples, then a smaller mirror. */
export const stepsOf = (level: QualityLevel, scenery = flags.scenery): number => freeStepsOf(level, scenery) + (QUALITY[level].samples > 0 ? 2 : 0);

/** A level as it is drawn on a screen with this pixel ratio, with so many of the steps taken. */
export function settingsFor(level: QualityLevel, dpr: number, taken = 0, scenery = flags.scenery): QualitySettings {
  const free = freeStepsOf(level, scenery);
  const settings = { ...QUALITY[level], ...(scenery && EXTRAS[level]), ...(free > 0 && taken > 0 && { corners: false }) };
  const given = Math.max(0, taken - free);
  const samples = Math.min(dpr, settings.maxDpr) >= FINE ? Math.min(2, settings.samples) : settings.samples;
  // Of four samples two are left, of two none.
  return { ...settings, samples: given > 0 ? (samples > 2 ? 2 : 0) : samples, reflection: settings.reflection * (given > 1 ? DIM : 1) };
}

// Keep the same aspect ratio. High and fixed quality use the selected mirror size.
export function reflectionScale(width: number, height: number, quality: QualitySettings, adaptive: boolean): number {
  if (!adaptive || quality.level !== 'medium') return quality.reflection;
  return Math.min(quality.reflection, Math.sqrt(320000 / Math.max(1, width * height)));
}

const LOWEST = 0.6;
const SLOW = 1 / 48;
const SMOOTH = 1 / 58;

/**
 * Gives something up when frames run long, and takes it back when there is headroom.
 *
 * Smooth edges go first, then the sharpness of the mirror, and the resolution of the whole picture last, because that is
 * what the eye misses most. But the first two build new targets on the graphics card, which takes a moment, so they wait
 * until nobody is about, and the resolution helps out until then. What goes even before them does not have to wait, see
 * `freeStepsOf`. It moves in small steps, and waits longer to rise after each time it had to give way, so the picture does not pump.
 */
export class Governor {
  /** Resolution of the picture, and how many of the steps are taken. */
  scale = 1;
  given = 0;
  private average = 1 / 60;
  private settle = 3;
  private patience = 4;
  /** Longest average frame time while next to nothing was given up. */
  private before = 0;
  /** Nothing of it has helped, so the steps are due back as well. */
  private futile = false;

  /** `free` of the steps may be taken at any time. */
  constructor(
    private steps: number,
    private free = 0,
  ) {}

  /** `calm`: nobody is about, so there is time for a step. Returns true when `scale` or `given` changed. */
  update(dt: number, calm: boolean, target=60, cpuLimited=false): boolean {
    // One long frame, such as the first after coming back to the tab, says nothing about the pace.
    // A run of them still raises the average quickly.
    const sample = Math.min(dt, this.average * 2);
    this.average += (sample - this.average) * Math.min(1, sample * 2);
    this.settle -= dt;
    // The average is still climbing when the first step is taken, and has only begun to when that is a free one.
    if (this.scale >= 0.9 && this.given <= this.free) this.before = Math.max(this.before, this.average);
    if (calm && this.futile) {
      this.futile = false;
      this.given = 0;
      return true;
    }
    if (calm && this.scale < 1 && this.given < this.steps) {
      // The resolution has helped out long enough. If one step is not worth as much, the next fight will tell.
      this.given++;
      this.scale = 1;
      this.settle = 1.5;
      return true;
    }
    if (this.settle > 0) return false;
    if (this.average > SLOW*60/target) return !cpuLimited && this.giveWay(calm);
    return this.average < SMOOTH*60/target && this.recover(calm);
  }

  private giveWay(calm: boolean): boolean {
    const step = this.given < (calm ? this.steps : this.free);
    if (step || this.scale > LOWEST) {
      if (step) this.given++;
      else this.scale = Math.max(LOWEST, this.scale - 0.1);
      this.settle = 1.5;
      this.patience = Math.min(60, this.patience * 2);
      return true;
    }
    if (this.average <= this.before * 0.9) return false;
    // A third of the pixels and no faster: something else sets the pace, such as a
    // power-saving 30 Hz display. Give the sharpness back.
    this.scale = 1;
    this.futile = this.given > 0;
    this.before = 0;
    this.settle = 60;
    return true;
  }

  private recover(calm: boolean): boolean {
    if (this.scale < 1) this.scale = Math.min(1, this.scale + 0.05);
    else if (calm && this.given > 0) this.given--;
    else return false;
    this.settle = this.patience;
    return true;
  }

  reset(steps: number, free = 0): void {
    Object.assign(this, new Governor(steps, free));
  }
}

export function pressure(cpuMs:number,gpuMs:number|null,target:number){
  const budget=1000/target;
  if(cpuMs>budget && (gpuMs===null || cpuMs>gpuMs*1.2))return 'CPU';
  if(gpuMs!==null && gpuMs>budget)return 'GPU';
  return gpuMs===null?'GPU unknown':'Within budget';
}
