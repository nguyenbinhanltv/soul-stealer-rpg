import type { QualitySettings } from './contracts';

/** Size of the shadow map, or 0 for none. A touch screen has them at the highest level only, and which way it is held
 * makes no difference. */
export const shadowsAt = ({ level, shadowSize }: QualitySettings, touch: boolean) =>
  level === 'high' || (level === 'medium' && !touch) ? shadowSize : 0;

/** Whether an animal gives up its small parts and its shadow. They go sooner in a picture that is heavy, or with a
 * herd in it. A step of a metre lies between going and coming back, so that nobody flickers on the line. */
export const plainAnimal = (away: number, plain: boolean, heavy: boolean) =>
  away > (heavy ? 6 : 12) + (plain ? -0.5 : 0.5);

/** Pixels per CSS pixel of the labels over the picture. They give way with it, but stay readable. */
export const labelScale = (dpr: number, picture: number) => Math.min(dpr, Math.max(1, picture));
