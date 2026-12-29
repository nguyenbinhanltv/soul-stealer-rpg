/** What a lord of the Tower needs to be drawn in the open world: his own drawing, which reads a state of the Tower, and
 * the water, fire and dust around him, which come from the pieces of the callings. */
import type { Group } from 'three';
import type { EnemyState, SimState } from '../../game/types';
import type { LordView, Stroke } from '../../world/lords';
import type { Pose } from '../../world/protocol';
import type { Point } from '../../world/shore';
import type { AssetLibrary, FrameInfo, RenderContext, SceneSystem } from '../contracts';
import type { WorldKit } from '../worldKit';
import type { PondContext } from '../world/water';

export interface Look {
  view: LordView;
  /** Those of his kind who are in sight: he himself first, then his shadows. */
  lords: readonly Pose[];
  strokes: readonly Stroke[];
  people: readonly Pose[];
  self: Point;
  /** Ticks of the server, with parts of one. */
  tick: number;
  dt: number;
  time: number;
}
export interface Show {
  draw(look: Look): void;
  dispose(): void;
}
/** `stage` lies in the middle of the court, so everything in it counts from there, as in the Tower. */
export type Staging = { ctx: PondContext; stage: Group; kit: WorldKit; assets: AssetLibrary };

/** A drawing of the Tower on another stage. It only ever looks at what is handed to it here. */
export const borrowed = ({ ctx, stage, assets }: Staging, anchors: Partial<RenderContext>) =>
  ({ ...ctx, scene: stage, assets, ...anchors }) as unknown as RenderContext;
export const drawn = (system: SceneSystem, state: Partial<SimState>, { dt, time }: Look) =>
  system.update({ alpha: 1, foeAlpha: 1, simDt: dt, foeDt: dt, dt, time } as FrameInfo, state as SimState);

/** Between two places in time, 0 before and 1 after, without a corner at either end. */
export function eased(from: number, to: number, at: number) {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
/** Follows somebody the server speaks of fifteen times a second. */
export class Followed {
  x = 0;
  z = 0;
  private known = false;
  to(p: Point, dt: number, pace = 13) {
    const far = Math.hypot(p.x - this.x, p.z - this.z);
    const share = this.known && far < 5 ? 1 - Math.exp(-dt * pace) : 1;
    this.known = true;
    this.x += (p.x - this.x) * share;
    this.z += (p.z - this.z) * share;
    return this;
  }
}
/** The flash of a body that has just been hit, 1 at first. */
export class Struck {
  private hp = 0;
  private flash = 0;
  by(hp: number, dt: number) {
    this.flash = hp < this.hp ? 1 : Math.max(0, this.flash - dt * 6);
    this.hp = hp;
    return this.flash;
  }
}
/** A body of the Tower with everything its drawing asks for. */
export const foe = (kind: EnemyState['kind'], id: number): EnemyState =>
  ({
    ...{ id, kind, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, facing: 0, hp: 1, maxHp: 1 },
    ...{ anim: 'idle', animTime: 0, animDuration: 1, attack: null, kneels: 0, flash: 0 },
  }) as unknown as EnemyState;
export function place(e: EnemyState, x: number, y: number, z: number, facing: number) {
  e.x = e.px = x;
  e.y = e.py = y;
  e.z = e.pz = z;
  e.facing = facing;
}
