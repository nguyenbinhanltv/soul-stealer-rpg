/** A thrust of the katana, in a run and in the open world: a needle of light as long as it reaches, the air it goes through in rings, and its wake on the ground. */
import type { Color, Vector3 } from 'three';
import type { Glints } from './glints';
import type { Marks } from './marks';
import type { SparkRecipe } from './sparks';

/** Pushed ahead of the point of a thrust. */
export const PIERCED: SparkRecipe = {
  kind: 'spark', life: [0.16, 0.34], size: [0.04, 0.08], speed: [9, 20], spread: 0.1, lift: [-0.2, 0.7], scatter: 0.12, drag: 4.5, gravity: 3, glow: 2.2, cover: 0.45,
};

export interface Needle {
  /** From where, at what height, which way and how far. */
  x: number;
  y: number;
  z: number;
  facing: number;
  range: number;
  /** Seconds until its point sets off, and those it takes to arrive. */
  delay: number;
  travel: number;
  /** Whoever thrusts, if it stays with him while he moves. */
  follow: Vector3 | null;
  tint: Color;
  power: number;
  /** Threads that run together into its point instead of the rings, see hands.ts. */
  threads?: boolean;
}

export function thrustNeedle(glints: Pick<Glints, 'add'>, marks: Pick<Marks, 'add'>, now: number, { x, y, z, facing, range, delay, travel, follow, tint, power, threads }: Needle): void {
  const dx = Math.sin(facing);
  const dz = Math.cos(facing);
  // What follows somebody is placed beside him.
  const fromX = follow ? 0 : x;
  const fromZ = follow ? 0 : z;
  for (let i = 0; i < 2; i++) {
    const line = glints.add('cut', now, i ? 0.2 : 0.34, fromX + dx * 0.7, y, fromZ + dz * 0.7, i ? 0.17 : 0.09);
    line.born += delay;
    line.follow = follow;
    line.to.set(fromX + dx * range, y, fromZ + dz * range);
    line.tint.copy(tint);
    line.power = (i ? 0.7 : 1.9) * power;
    line.cover = i ? 0.2 : 0.55;
    line.pull = 0.6;
  }
  if (threads)
    for (let i = 0; i < 2; i++) {
      const bundle = glints.add('sheaf', now, i ? 0.4 : 0.26, fromX - dx * 0.5, y + (i ? 0.06 : 0), fromZ - dz * 0.5, i ? 0.62 : 0.3);
      bundle.born += delay;
      bundle.follow = follow;
      bundle.to.set(fromX + dx * range, y, fromZ + dz * range);
      bundle.turn = 0.97;
      bundle.tint.copy(tint);
      bundle.power = (i ? 0.8 : 1.3) * power;
    }
  else for (let i = 0; i < 3; i++) {
    const along = range * (0.42 + 0.22 * i);
    const ring = glints.add('ring', now, 0.3 - 0.04 * i, fromX + dx * along, y, fromZ + dz * along, 0.56 - 0.13 * i);
    ring.born += delay + travel * (0.45 + 0.3 * i);
    ring.follow = follow;
    ring.start = 0.08;
    ring.line = 0.035;
    ring.tint.copy(tint);
    ring.power = 0.9 * power;
    ring.cover = 0.2;
  }
  const middle = range * 0.5 + 0.8;
  const wake = marks.add('wake', now, 0.6, x + dx * middle, z + dz * middle, 0.42);
  wake.born += delay;
  wake.yaw = facing;
  wake.length = range / 2;
  wake.stroke = 0.14;
  wake.tint.copy(tint);
  wake.power = 0.5 * power;
  wake.cover = 0.25;
}
