/** A body falls in two: a hair of light where the blade went through, and what spills once the halves part. */
import { cuts } from '../callings';
import type { SceneSystem } from '../contracts';
import { ENEMIES } from '../../game/config';
import { Severed, STANDS, type Cut } from '../severed';
import type { Kit } from './kit';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

/** Ink flies along the edge that cut, and light rises out of the opening. */
const SPILL: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.035, 0.09], speed: [2, 6.5], spread: 0.3, lift: [0.4, 2.6], scatter: 0.12, drag: 1.2, gravity: 12, glow: 1, cover: 0.9 };
const RISE: SparkRecipe = { kind: 'mote', life: [0.45, 1], size: [0.03, 0.065], speed: [0.3, 1.4], spread: 0.8, lift: [1.2, 3.4], scatter: 0.22, drag: 1.6, gravity: -0.6, glow: 2.1, cover: 0.4 };

export function createSevered(kit: Kit): SceneSystem {
  const { clock, glints, sparks } = kit;
  const severed = new Severed();

  const part = ({ kind, x, y, z, front, roll }: Cut) => {
    const { height } = ENEMIES[kind];
    // The line across the blow that lies in the plane of the cut.
    const [ax, ay, az] = [Math.cos(front) * Math.cos(roll), Math.sin(roll), -Math.sin(front) * Math.cos(roll)];
    const half = height * 0.95;
    const line = glints.add('cut', clock.now, 0.3, x - ax * half, y - ay * half, z - az * half, 0.05 + 0.012 * height);
    line.to.set(x + ax * half, y + ay * half, z + az * half);
    line.tint.copy(COLORS.soul);
    line.power = 1.9;
    line.cover = 0.55;
    line.pull = 1.1;
    const size = Math.sqrt(height / ENEMIES.husk.height);
    const [fx, fz] = [Math.sin(front), Math.cos(front)];
    for (const way of [1, -1]) sparks.burst(SPILL, 6 * size, x, y, z, ax * way + fx * 0.5, Math.max(0.1, ay * way), az * way + fz * 0.5, INK, size, STANDS);
    sparks.burst(RISE, 10 * size, x, y, z, fx * 0.3, 0.6, fz * 0.3, COLORS.soul, size, STANDS);
  };

  return {
    name: 'vfx.severed',
    onEvent(event, sim) {
      const cut = severed.read(event, !cuts(sim));
      if (cut) part(cut);
    },
    update() {},
    dispose() {},
  };
}
