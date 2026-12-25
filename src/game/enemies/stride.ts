/** A step so fast that nothing gets in its way: from here, that way, as far as it can go. */
import { freeRun } from '../arena';
import { length } from '../math';
import type { Enemy } from '../world';

export interface Stride {
  /** Where the current step began, its direction and its length. */
  fromX: number;
  fromZ: number;
  dirX: number;
  dirZ: number;
  way: number;
}

export const createStride = (): Stride => ({ fromX: 0, fromZ: 0, dirX: 0, dirZ: 1, way: 0 });

/** Sets the path of a step. The direction may be of any length. */
export function stepOff(enemy: Enemy, stride: Stride, dirX: number, dirZ: number, reach: number): void {
  const size = length(dirX, dirZ);
  stride.dirX = dirX / size;
  stride.dirZ = dirZ / size;
  stride.fromX = enemy.x;
  stride.fromZ = enemy.z;
  stride.way = freeRun(enemy.x, enemy.z, stride.dirX, stride.dirZ, enemy.radius, reach).distance;
  enemy.vx = enemy.vz = enemy.pushX = enemy.pushZ = 0;
}

/** Aside, or to the other side if the rim or a lantern is in the way there. */
export function stepAside(enemy: Enemy, stride: Stride, dirX: number, dirZ: number, reach: number): void {
  stepOff(enemy, stride, dirX, dirZ, reach);
  if (stride.way < reach * 0.5) stepOff(enemy, stride, -dirX, -dirZ, reach);
}

/** Where it is after a share of the step, fast at first. */
export function travel(enemy: Enemy, { fromX, fromZ, dirX, dirZ, way }: Stride, t: number): void {
  const gone = way * (1 - (1 - t) * (1 - t));
  enemy.x = fromX + dirX * gone;
  enemy.z = fromZ + dirZ * gone;
}
