/** Xuyên Vân: a breath drawn in, a needle that goes out ahead of him, one line across everybody he meets, and a thin one where he has been. */
import type { Color } from 'three';
import type { GameEvent } from '../../game/types';
import { THRUST, TICK } from '../../game/config';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import type { Strip } from './cuts';
import { PIERCED, thrustNeedle } from './needles';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [3, 9], spread: 0.25, lift: [1, 3.4], scatter: 0.25, drag: 0.9, gravity: 13, glow: 0.9, cover: 0.45 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.05, 0.11], speed: [10, 24], spread: 0.14, lift: [-0.4, 1.4], scatter: 0.12, drag: 5, gravity: 4, glow: 2.4, cover: 0.5 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.05, 0.12], speed: [3, 11], spread: 0.35, lift: [0.5, 3], scatter: 0.15, drag: 1.2, gravity: 13, glow: 1, cover: 0.95 };

/** Where the sword is drawn back to: behind his right hip. */
const HIP = { back: 0.1, right: 0.34 };
/** Height of a chest, and of the line that he leaves. */
const CHEST = 1.05;
const LEFT = 0.98;

/** From where and along which unit vector. `power` is how bright it is, `share` how much of it there is, and without `sparkles` nothing flashes. */
export interface Lunge {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  power: number;
  share: number;
  sparkles: boolean;
  /** The light and the water, if not those of the player's own side. */
  hue?: { readonly soul: Color; readonly slash: Color };
  /** Threads instead of rings, see hands.ts. */
  threads?: boolean;
}

export function drawBack({ clock, glints }: Strip, { x, z, dirX, dirZ, power, hue = COLORS, threads }: Lunge): void {
  if (threads) {
    // They come from all sides and run together where the hilt is.
    for (let i = 0; i < 5; i++) {
      const turn = 1.1 + i * 1.02;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const hipX = x - dirX * HIP.back - dirZ * HIP.right;
      const hipZ = z - dirZ * HIP.back + dirX * HIP.right;
      const bundle = glints.add('sheaf', clock.now + 0.012 * i, THRUST.leaves + 0.05, hipX + (dirX * cos + dirZ * sin) * 1.5, 0.5 + 0.35 * (i % 3), hipZ + (dirZ * cos - dirX * sin) * 1.5, 0.2);
      bundle.to.set(hipX, 1, hipZ);
      bundle.turn = 0.95;
      bundle.tint.copy(hue.soul);
      bundle.power = 0.8 * power;
    }
    return;
  }
  const ring = glints.add('ring', clock.now, THRUST.leaves, x - dirX * HIP.back - dirZ * HIP.right, 1, z - dirZ * HIP.back + dirX * HIP.right, 0.12);
  ring.start = 0.55;
  ring.line = 0.03;
  ring.tint.copy(hue.soul);
  ring.power = 1.2 * power;
}

export function leave({ clock, glints, marks, sparks }: Strip, { x, z, dirX, dirZ, power, share, hue = COLORS, threads }: Lunge): void {
  thrustNeedle(glints, marks, clock.now, { x, y: 1, z, facing: Math.atan2(dirX, dirZ), range: THRUST.length, delay: 0, travel: THRUST.arrives - THRUST.leaves + TICK, follow: null, tint: hue.soul, power, threads });
  sparks.burst(PIERCED, share < 1 ? 3 : 10, x + dirX * 2.2, 1, z + dirZ * 2.2, dirX, 0.02, dirZ, hue.soul);
  if (share === 1) sparks.burst(SPRAY, 8, x, 0.05, z, -dirX, 0.35, -dirZ, hue.slash);
}

/** One line right across the way, never two that cross. */
export function meet({ clock, glints, sparks }: Strip, { x, z, dirX, dirZ, power, share, sparkles, hue = COLORS }: Lunge): void {
  const line = glints.add('brushed', clock.now, 0.22, x - dirZ * 0.75, CHEST, z + dirX * 0.75, 0.1);
  line.to.set(x + dirZ * 0.75, CHEST, z - dirX * 0.75);
  line.tint.copy(hue.slash);
  line.power = 1.5 * power;
  sparks.burst(BLOTS, share < 1 ? 2 : 6, x, CHEST, z, dirX, 0.25, dirZ, INK);
  if (sparkles) sparks.burst(NEEDLES, share < 1 ? 1 : 5, x, CHEST, z, dirX, 0.05, dirZ, hue.soul);
}

/** `far`: metres that he has really gone. */
export function arrive({ clock, glints, marks }: Strip, { x, z, dirX, dirZ, power, share, hue = COLORS }: Lunge, far: number): void {
  if (far <= 0.4) return;
  const line = glints.add('brushed', clock.now, 0.5, x, LEFT, z, 0.1);
  line.to.set(x + dirX * far, LEFT, z + dirZ * far);
  line.tint.copy(hue.soul);
  line.power = 0.8 * power;
  const scar = marks.add('wake', clock.now, 0.6, x + (dirX * far) / 2, z + (dirZ * far) / 2, 0.26);
  scar.yaw = Math.atan2(dirX, dirZ);
  scar.length = far / 2;
  scar.stroke = 0.12;
  scar.tint.copy(hue.soul);
  scar.power = 0.4 * power;
  scar.cover = 0.5 * share;
}

/** The same in the Tower. */
export function createLunge(kit: Kit): SceneSystem {
  const { deep } = kit;
  const strip: Strip = deep ?? kit;
  const whole = (e: Pick<Extract<GameEvent, { type: 'thrust' | 'hit' }>, 'x' | 'z' | 'dirX' | 'dirZ'>): Lunge => ({ x: e.x, z: e.z, dirX: e.dirX, dirZ: e.dirZ, power: 1, share: 1, sparkles: true, threads: !!deep });
  return {
    name: 'vfx.lunge',
    onEvent(event) {
      if (event.type === 'thrust') drawBack(strip, whole(event));
      else if (event.type === 'thrustLeave') leave(strip, whole(event));
      else if (event.type === 'hit' && event.source === 'thrust') meet(strip, whole(event));
      else if (event.type === 'thrustArrive') arrive(strip, { ...whole(event), x: event.fromX, z: event.fromZ }, Math.hypot(event.x - event.fromX, event.z - event.fromZ));
    },
    update() {},
    dispose() {},
  };
}
