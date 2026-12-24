/** How the ronin stands on a flying blade: how high above the water, and how far he leans. */
import { MathUtils } from 'three';
import type { SimState } from '../../game/types';

/** Radians he and the blade tilt in the sharpest turn. */
const BANK = 0.44;
/** From the middle of the blade up to its flat. */
const SOLE = 0.045;
/** How quickly he is up there, per second. */
const CLIMB = 26;
/** Metres per second at which he leaps off, and what draws him down again. */
const LEAP = 2.1;
const FALL = 19;

export const bankOf = ({ ride }: Readonly<SimState>, alpha: number): number => MathUtils.lerp(ride.plean, ride.lean, alpha) * BANK;

export class Lift {
  /** Metres above the water. */
  height = 0;
  private speed = 0;
  private riding = false;

  /** On the ground, whatever he did before. */
  settle(): void {
    this.height = this.speed = 0;
    this.riding = false;
  }

  /** He has leapt off and not landed yet. */
  get aloft(): boolean {
    return !this.riding && this.height > 0;
  }

  update({ blades, player, ride }: Readonly<SimState>, alpha: number, dt: number): number {
    const blade = player.action === 'ride' ? blades.find(({ id }) => id === ride.bladeId) : undefined;
    if (blade) {
      this.riding = true;
      const wanted = MathUtils.lerp(blade.py, blade.y, alpha) + SOLE;
      this.height += (wanted - this.height) * (1 - Math.exp(-CLIMB * dt));
      return this.height;
    }
    if (this.riding) this.speed = player.action === 'dead' ? 0 : LEAP;
    this.riding = false;
    if (this.height === 0) return 0;
    this.speed -= FALL * dt;
    this.height = Math.max(0, this.height + this.speed * dt);
    return this.height;
  }
}
