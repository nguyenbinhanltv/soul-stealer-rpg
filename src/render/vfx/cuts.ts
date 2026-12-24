/** One cut from end to end of a strip: a line of light at the height of a neck, its scar on the ground, and what it drags up. */
import type { Color } from 'three';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';

const ALONG: SparkRecipe = { kind: 'spark', life: [0.16, 0.36], size: [0.05, 0.1], speed: [9, 20], spread: 0.12, lift: [0, 1.6], scatter: 0.35, drag: 4, gravity: 9, glow: 2.4, cover: 0.5 };

export interface LongCut {
  /** Where it begins, where it goes and how far. */
  x: number;
  z: number;
  facing: number;
  length: number;
  /** Seconds until it is seen. */
  delay: number;
  /** 1 for one of many, more for one that stands alone. */
  weight: number;
  /** Vermilion, unless it is his own. */
  tint?: Color;
}

export function longCut({ clock, debris, glints, marks, sparks }: Kit, { x, z, facing, length, delay, weight, tint = COLORS.hostile }: LongCut): void {
  const born = clock.now + delay;
  const dx = Math.sin(facing);
  const dz = Math.cos(facing);
  const slope = rand(-0.5, 0.5);
  const stroke = glints.add('cut', born, 0.34, x, 1.15 - slope, z, 0.24 * weight);
  stroke.to.set(x + dx * length, 1.15 + slope, z + dz * length);
  stroke.tint.copy(tint);
  stroke.power = 1.5;
  stroke.cover = 0.6;
  stroke.pull = 0.6;
  const scar = marks.add('wake', born, 0.75, x + (dx * length) / 2, z + (dz * length) / 2, 0.5 * weight);
  scar.yaw = facing;
  scar.length = length / 2;
  scar.stroke = 0.12;
  scar.tint.copy(tint);
  scar.power = 1.1;
  scar.cover = 0.5;
  for (let at = 1; at < length; at += 2.2) {
    debris.burst(2, x + dx * at, z + dz * at, 0.7, 4.6, delay);
    sparks.burst(ALONG, 2, x + dx * at, 0.7, z + dz * at, dx, 0.05, dz, tint, 0.9, delay);
  }
}
