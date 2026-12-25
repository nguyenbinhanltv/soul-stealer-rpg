/** Xuất Thế, a lord comes into the world: for two seconds the camera leaves the ronin and stands low before whoever rises. */
import { MathUtils } from 'three';
import type { EnemyKind } from '../game/types';
import type { Shot } from './shot';

/** Seconds. It is back with the ronin before a boss can have finished its first blow. */
export const ENTRANCE = { comes: 0.5, leaves: 2.05, goes: 0.6 } as const;

/** From where to where the camera moves, as seen by whoever rises: yaw 0 looks it in the face, positive is to its left. */
interface Scene {
  distance: readonly [number, number];
  pitch: readonly [number, number];
  yaw: readonly [number, number];
  lift: readonly [number, number];
  fov: number;
}

const SCENES: Partial<Record<EnemyKind, Scene>> = {
  // From the knees up to the lantern in his chest.
  warden: { distance: [8.6, 7.4], pitch: [0.03, 0.05], yaw: [0.62, 0.34], lift: [1.5, 2.5], fov: 36 },
  // As close as a mirror.
  rival: { distance: [5.4, 4], pitch: [0.1, 0.05], yaw: [-0.5, -0.2], lift: [1, 1.25], fov: 32 },
  // Low over the water, which it breaks through.
  dragon: { distance: [10.5, 8.8], pitch: [0.07, 0.1], yaw: [0.62, 0.36], lift: [0.9, 2], fov: 38 },
  // From the stones in the middle, past the ronin and between the lanterns, and up as he gets up.
  giant: { distance: [16.8, 16.2], pitch: [0.03, 0.05], yaw: [0.28, 0.1], lift: [2.2, 5], fov: 38 },
  // She sits on the water, and her tails open one after the other.
  fox: { distance: [7.4, 6], pitch: [0.05, 0.08], yaw: [0.5, 0.2], lift: [1, 1.55], fov: 36 },
};

export const hasEntrance = (kind: EnemyKind): boolean => kind in SCENES;

/** An entrance under way: how long it has lasted, and for how long the camera has been on its way back. */
export class Entrance {
  time = 0;
  private back = 0;
  private leaving = false;

  constructor(readonly id: number) {}

  advance(dt: number): void {
    this.time += dt;
    if (this.leaving) this.back += dt;
    else if (this.time >= ENTRANCE.leaves) this.leaving = true;
  }

  /** The way back begins now, wherever the camera has got to. */
  leave(): void {
    this.leaving = true;
  }

  get stays(): boolean {
    return !this.leaving;
  }

  get over(): boolean {
    return this.back >= ENTRANCE.goes;
  }

  /** How much of the picture it is, 0 to 1. */
  get presence(): number {
    return MathUtils.smoothstep(this.time, 0, ENTRANCE.comes) * (1 - MathUtils.smoothstep(this.back, 0, ENTRANCE.goes));
  }
}

/** The shot at this time. `facing` is where it looks. */
export function stage(kind: EnemyKind, facing: number, time: number, into: Shot): Shot {
  const scene = SCENES[kind];
  if (!scene) return into;
  const share = MathUtils.smootherstep(time, 0, ENTRANCE.leaves + ENTRANCE.goes);
  const at = ([from, to]: readonly [number, number]) => MathUtils.lerp(from, to, share);
  into.distance = at(scene.distance);
  into.pitch = at(scene.pitch);
  into.yaw = facing + at(scene.yaw);
  into.lift = at(scene.lift);
  into.fov = scene.fov;
  into.aside = 0;
  return into;
}

/** The way from one heading to another, the short way round. */
export const towards = (from: number, to: number, share: number): number => {
  const way = MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
  return from + way * share;
};
