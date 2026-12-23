/** Small numeric helpers shared by the effects. */
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp01((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const easeOut = (t: number, power = 3) => 1 - (1 - clamp01(t)) ** power;
export const rand = (min = 0, max = 1) => min + Math.random() * (max - min);

/** Lowest and highest value a random draw may take. */
export type Range = readonly [min: number, max: number];
export const pick = (range: Range) => rand(range[0], range[1]);

/** The same number always gives the same value in 0..1, so a thing keeps its look from frame to frame. */
export const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
