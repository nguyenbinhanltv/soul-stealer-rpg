/** Đoạn Hồn, the last stroke: the picture cuts to the edge of the water, where the ronin comes to a stand with his back to the lord who falls behind him. */
import { MathUtils } from 'three';
import { GIANT, ISSEN, OBSTACLES } from '../game/config';
import type { EnemyKind } from '../game/types';
import type { Shot } from './shot';
import { turnBetween } from './actors/turns';

/** Seconds of the game, which runs slowly meanwhile: how long the shot stays, and how long the way back takes. */
export const FINALE = { stays: 0.98, goes: 0.6 } as const;
/** Whoever keeps pressing the keys sees at least how the body comes apart. */
const SEEN = ISSEN.lands + 0.28;

/** How far the camera stands off, from the cut to the end, and how high it is. */
const SCENE = { distance: [8.4, 7.3], pitch: [0.045, 0.075], fov: 35 } as const;
/** Share of the way from the lord to the ronin at which it looks. */
const BETWEEN = 0.4;
/** Headings of the camera as seen along the stroke, the best first: well ahead of him and to one side, so that his face can be seen as well as the lord. */
const SIDES = [1.05, 1.35, 0.8, 1.65, 1.95];
/** Metres from the middle of the pond beyond which trees and rocks stand about, and room to be left beside a lantern. */
const CLEAR = 13.5;
const ROOM = 0.7;

interface Point {
  x: number;
  z: number;
}

/** What of himself a kneeling lord has around him: the giant his forearms, from above the hands up to the elbows, and his ribs, which are worse. */
const LIMBS: Partial<Record<EnemyKind, readonly (Point & { radius: number })[]>> = {
  giant: [
    ...[-1, 1].flatMap((side) => [0.3, 0.65, 1].map((up) => ({ x: side * MathUtils.lerp(4.7, 6.8, up), z: MathUtils.lerp(-6.3, -8.1, up), radius: 0.3 }))),
    ...[0, 1.2, 2.4].map((ahead) => ({ x: GIANT.home.x, z: GIANT.home.z + ahead, radius: 1.8 })),
  ],
};

type Lord = Point & { kind: EnemyKind };

/** How near a point comes to the way from one place to another. */
function gapTo({ x, z }: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const t = MathUtils.clamp(((x - from.x) * dx + (z - from.z) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - from.x - dx * t, z - from.z - dz * t);
}

/** Where the camera had best stand: nothing in between, not among the trees, and no further round than it has to go. */
function chooseYaw(lord: Lord, ronin: Point, focus: Point, heading: number, present: number): number {
  const between = [...OBSTACLES, ...(LIMBS[lord.kind] ?? [])];
  let best = heading;
  let least = Infinity;
  SIDES.forEach((side, rank) => {
    for (const way of [side, -side]) {
      const yaw = heading + way;
      const eye = { x: focus.x + Math.sin(yaw) * SCENE.distance[0], z: focus.z + Math.cos(yaw) * SCENE.distance[0] };
      const hidden = between.filter((stone) => Math.min(gapTo(stone, eye, lord), gapTo(stone, eye, ronin)) < stone.radius + ROOM).length;
      const cost = hidden * 6 + Math.max(0, Math.hypot(eye.x, eye.z) - CLEAR) * 1.5 + rank * 0.4 + Math.abs(turnBetween(present, yaw)) * 0.25;
      if (cost >= least) continue;
      least = cost;
      best = yaw;
    }
  });
  return best;
}

export class Finale {
  time = 0;
  readonly x: number;
  readonly z: number;
  private readonly yaw: number;
  private back = 0;
  private leaving = false;

  /** `lift` is the height looked at, and `present` where the camera stands now. */
  constructor(lord: Lord, ronin: Point, private readonly lift: number, present: number) {
    this.x = MathUtils.lerp(lord.x, ronin.x, BETWEEN);
    this.z = MathUtils.lerp(lord.z, ronin.z, BETWEEN);
    this.yaw = chooseYaw(lord, ronin, this, Math.atan2(ronin.x - lord.x, ronin.z - lord.z), present);
  }

  advance(dt: number): void {
    this.time += dt;
    if (this.leaving) this.back += dt;
    else if (this.time >= FINALE.stays) this.leaving = true;
  }

  /** Somebody is in a hurry. */
  leave(): void {
    if (this.time > SEEN) this.leaving = true;
  }

  get stays(): boolean {
    return !this.leaving;
  }

  get over(): boolean {
    return this.back >= FINALE.goes;
  }

  /** How much of the picture it is. It begins with a cut, and lets go softly. */
  get presence(): number {
    return 1 - MathUtils.smootherstep(this.back, 0, FINALE.goes);
  }

  stage(into: Shot): Shot {
    const share = MathUtils.smoothstep(this.time, 0, FINALE.stays + FINALE.goes);
    const { distance, pitch, fov } = SCENE;
    return Object.assign(into, { distance: MathUtils.lerp(...distance, share), pitch: MathUtils.lerp(...pitch, share), yaw: this.yaw, lift: this.lift, aside: 0, fov });
  }
}
