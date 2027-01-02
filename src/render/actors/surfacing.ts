/**
 * Before a water ghost grasps, her two hands and her brow come out of the floor, larger than they are, on the side she comes from: under the
 * red circle nobody saw them, and so nobody knew who was about to have him. Her hair stays where it lies. With the grasp she is as she was.
 */
import { MathUtils, type Object3D } from 'three';
import type { EnemyState } from '../../game/types';

/** Metres by which all but her hair comes up, and each of her shoulders goes aside, which nobody sees under the floor; and the size of her hands. */
const COMES = { up: 0.5, apart: 0.42, hands: 3 };
/** Shares of the warning between which she comes up, and how fast she is herself again once she has him, or has missed him. */
const OVER = [0.12, 0.5] as const;
const GOES = 13;

export class Surfacing {
  private readonly body: Object3D;
  private readonly hands: readonly Object3D[];
  private readonly arms: readonly Object3D[];
  /** How far she has come up, and how much of that her bones show just now. */
  private share = 0;
  private shown = 0;

  constructor(model: Object3D) {
    const bone = (name: string) => {
      const found = model.getObjectByName(name);
      if (!found) throw new Error(`The water ghost has no bone called "${name}"`);
      return found;
    };
    this.body = bone('body');
    this.hands = [bone('hand_L'), bone('hand_R')];
    this.arms = [bone('upper_arm_L'), bone('upper_arm_R')];
  }

  reset(): void {
    this.before();
    this.share = 0;
    this.show();
  }

  /** Comes before the clips, which leave a bone alone that they have not moved since. */
  before(): void {
    this.shift(-this.shown);
    this.shown = 0;
  }

  after({ anim, attack }: EnemyState, progress: number, dt: number): void {
    this.share = attack === 'grasp' && anim === 'windup' ? MathUtils.smoothstep(progress, ...OVER) : this.share * Math.exp(-GOES * dt);
    this.show();
  }

  private show(): void {
    this.shown = this.share;
    this.shift(this.shown);
    for (const hand of this.hands) hand.scale.setScalar(MathUtils.lerp(1, COMES.hands, this.shown));
  }

  private shift(share: number): void {
    this.body.position.y += COMES.up * share;
    for (const arm of this.arms) arm.position.x += Math.sign(arm.position.x) * COMES.apart * share;
  }
}
