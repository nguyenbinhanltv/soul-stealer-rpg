import type { QualitySettings } from './contracts';

/** Size of the shadow map, or 0 for none. A touch screen has them at the highest level only, and which way it is held
 * makes no difference. */
export const shadowsAt = ({ level, shadowSize }: QualitySettings, touch: boolean) =>
  level === 'high' || (level === 'medium' && !touch) ? shadowSize : 0;

/** Pixels per CSS pixel of the labels over the picture. They give way with it, but stay readable. */
export const labelScale = (dpr: number, picture: number) => Math.min(dpr, Math.max(1, picture));
