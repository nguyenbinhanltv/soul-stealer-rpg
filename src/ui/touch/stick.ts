/** Geometry of the floating joystick, in CSS pixels. */

/** Distance from the centre at which the ronin runs at full speed. */
export const REACH = 52;
/** Fraction of the reach that counts as standing still. */
const DEAD_ZONE = 0.14;

export interface Grip {
  /** The centre of the stick. */
  x: number;
  y: number;
  /** The thumb, relative to the centre and at most REACH away. */
  dx: number;
  dy: number;
}

/** The centre is dragged along by a thumb that strays past the rim, so turning back answers at once. */
export function follow({ x, y }: Grip, thumbX: number, thumbY: number): Grip {
  const dx = thumbX - x;
  const dy = thumbY - y;
  const kept = Math.min(1, REACH / (Math.hypot(dx, dy) || 1));
  return { x: thumbX - dx * kept, y: thumbY - dy * kept, dx: dx * kept, dy: dy * kept };
}

/** Movement for a grip: a vector of length 0..1. */
export function tilt({ dx, dy }: Grip): { x: number; z: number } {
  const length = Math.hypot(dx, dy) / REACH;
  if (length <= DEAD_ZONE) return { x: 0, z: 0 };
  const scale = (length - DEAD_ZONE) / (1 - DEAD_ZONE) / (length * REACH);
  return { x: dx * scale, z: dy * scale };
}
