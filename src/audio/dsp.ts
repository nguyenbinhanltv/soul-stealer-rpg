/**
 * Building blocks for the game's sounds. Everything is synthesised, so there is nothing to download.
 * Each block adds to a mono buffer; times are in seconds and pitches in hertz.
 */
export const RATE = 44_100;

export function buffer(seconds: number): Float32Array<ArrayBuffer> {
  return new Float32Array(Math.round(seconds * RATE));
}

/** Noise in -1..1 that repeats, so a sound is the same on every visit. */
export function noiseSource(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s | 0) / 2 ** 31;
  };
}

interface Shape {
  at?: number;
  gain: number;
  /** Seconds to full level. */
  attack?: number;
  /** Seconds for the level to fall to a third, after the attack. */
  decay: number;
}

/** Quieter than this, a layer has ended. */
const SILENCE = 1e-4;
/** Moving pitches are worked out once in this many samples; nobody hears the steps. */
const BLOCK = 16;

/** Calls `add` with the level of every sample until the layer has died away. */
function shape(out: Float32Array, { at = 0, gain, attack = 0.004, decay }: Shape, add: (index: number, level: number, sample: number) => void): void {
  const start = Math.round(at * RATE);
  const rise = Math.max(1, Math.round(attack * RATE));
  const fall = Math.exp(-1 / (decay * RATE));
  let level = gain;
  for (let i = start, n = 0; i < out.length; i++, n++) {
    if (n < rise) add(i, (gain * n) / rise, n);
    else {
      add(i, level, n);
      level *= fall;
      if (level < SILENCE * gain) return;
    }
  }
}

interface Tone extends Shape {
  from: number;
  to?: number;
  /** Seconds for the pitch to cover two thirds of the way. */
  glide?: number;
  /** 0 is a pure sine. More adds overtones, which small speakers need to carry a low note. */
  grit?: number;
}

export function tone(out: Float32Array, { from, to = from, glide = 0.05, grit = 0, ...envelope }: Tone): void {
  const drive = 1 + grit * 5;
  const trim = 1 / Math.tanh(drive);
  const approach = Math.exp(-1 / (glide * RATE));
  const turn = (2 * Math.PI) / RATE;
  let bend = from - to;
  let phase = 0;
  shape(out, envelope, (i, level) => {
    phase += (to + bend) * turn;
    bend *= approach;
    const wave = Math.sin(phase);
    out[i] += (grit ? Math.tanh(wave * drive) * trim : wave) * level;
  });
}

interface Air extends Shape {
  seed: number;
  /** The band moves from `from` through `via` to `to` over `sweep` seconds. */
  from: number;
  via?: number;
  to: number;
  sweep: number;
  /** 0.5 is a wide rush of air, 6 almost whistles. */
  focus?: number;
}

/** Noise through a moving band: blades, wind, ash. */
export function air(out: Float32Array, { seed, from, via, to, sweep, focus = 1, ...envelope }: Air): void {
  const noise = noiseSource(seed);
  const damping = 1 / focus;
  const middlePitch = via ?? Math.sqrt(from * to);
  let low = 0;
  let band = 0;
  let g = 0;
  // A trapezoidal state-variable filter stays stable however fast the band moves.
  shape(out, envelope, (i, level, n) => {
    if (n % BLOCK === 0) {
      const p = Math.min(1, n / RATE / sweep);
      const pitch = p < 0.5 ? from * (middlePitch / from) ** (p * 2) : middlePitch * (to / middlePitch) ** (p * 2 - 1);
      g = Math.tan((Math.PI * Math.min(pitch, RATE * 0.45)) / RATE);
    }
    const high = (noise() - low - (g + damping) * band) / (1 + g * (g + damping));
    const middle = band + g * high;
    band = middle + g * high;
    const bottom = low + g * middle;
    low = bottom + g * middle;
    out[i] += middle * damping * level;
  });
}

/** Ratio to the base pitch, share of the level, share of the decay. */
type Partial = readonly [ratio: number, gain: number, decay: number];

export const BELL: readonly Partial[] = [[1, 1, 1], [2, 0.42, 0.62], [3.01, 0.2, 0.4], [4.17, 0.1, 0.25], [5.43, 0.06, 0.16]];
export const METAL: readonly Partial[] = [[1, 1, 1], [1.51, 0.8, 0.85], [2.09, 0.62, 0.7], [2.76, 0.5, 0.55], [3.62, 0.34, 0.4]];
export const GONG: readonly Partial[] = [[1, 1, 1], [1.48, 0.62, 0.86], [2.03, 0.7, 0.72], [2.57, 0.42, 0.56], [3.11, 0.36, 0.46], [4.24, 0.24, 0.3], [5.67, 0.16, 0.2]];

interface Ring extends Shape {
  pitch: number;
  partials: readonly Partial[];
}

/** Struck metal. */
export function ring(out: Float32Array, { at, gain, attack = 0.002, decay, pitch, partials }: Ring): void {
  const total = partials.reduce((sum, [, share]) => sum + share, 0);
  for (const [ratio, share, length] of partials) {
    tone(out, { at, attack, gain: (gain * share) / total, decay: decay * length, from: pitch * ratio });
  }
}

interface Pluck {
  at?: number;
  gain: number;
  pitch: number;
  seed: number;
  /** 0 dies at once, 1 rings on. */
  sustain?: number;
  /** 0 is soft and round, 1 is bright. */
  brightness?: number;
}

/** A plucked string, after Karplus and Strong. */
export function pluck(out: Float32Array, { at = 0, gain, pitch, seed, sustain = 0.996, brightness = 0.5 }: Pluck): void {
  const noise = noiseSource(seed);
  const start = Math.round(at * RATE);
  // The averaging below delays the string by half a sample; the rest of the period is interpolated to stay in tune.
  const period = RATE / pitch - 0.5;
  const size = Math.ceil(period) + 1;
  const line = new Float32Array(size);
  let soft = 0;
  let mean = 0;
  for (let i = 0; i < size; i++) {
    soft += (noise() - soft) * (0.15 + brightness * 0.75);
    line[i] = soft;
    mean += soft / size;
  }
  for (let i = 0; i < size; i++) line[i] -= mean;
  let write = 0;
  let last = 0;
  for (let i = start; i < out.length; i++) {
    const read = (write - period + size * 2) % size;
    const whole = Math.floor(read);
    const value = line[whole] + (line[(whole + 1) % size] - line[whole]) * (read - whole);
    line[write] = (value + last) * 0.5 * sustain;
    last = value;
    write = (write + 1) % size;
    out[i] += value * gain;
  }
}

/** Brings the loudest moment to `peak` and closes the end, so no sound stops with a click. */
export function finish(out: Float32Array<ArrayBuffer>, peak = 0.9): Float32Array<ArrayBuffer> {
  let loudest = 0;
  for (const value of out) loudest = Math.max(loudest, Math.abs(value));
  const scale = loudest > 0 ? peak / loudest : 0;
  const fadeIn = Math.min(out.length, Math.round(0.001 * RATE));
  const fadeOut = Math.min(out.length, Math.round(0.04 * RATE));
  for (let i = 0; i < out.length; i++) {
    out[i] *= scale * Math.min(1, i / fadeIn, (out.length - 1 - i) / fadeOut);
  }
  return out;
}
