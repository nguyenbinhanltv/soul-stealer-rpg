/**
 * One stroke of the brush in the air, from where a sword sets it down to where it lifts it off. It is written where the sword
 * goes and stays there: as much of its mark is seen as the sword has come along, as on paper.
 */
import type { Vector3 } from 'three';
import type { Clear } from './clear';
import { RUNG } from './ribbons';
import type { Strokes } from './strokes';
import { Trail, type TrailLook } from './trail';

/** So much of a mark is written at the most: at its very end there is hardly any ink. */
const WHOLE = 0.96;

export class Pen {
  readonly trail = new Trail(48);
  readonly look: TrailLook;
  private long = 1;

  /** `near` is what is left of it right beside the ronin. */
  constructor(clear: Clear, look: Omit<TrailLook, 'veil' | 'opens' | 'steps'>, near: number) {
    this.look = {
      ...look, opens: 0, steps: 4,
      veil: (rung) => {
        rung[RUNG.along] = Math.min(WHOLE, rung[RUNG.along] / this.long);
        clear.veil(rung, near, look.facing);
      },
    };
  }

  /** A new stroke, for a way of about so many metres. */
  begin(long: number): void {
    this.long = long;
    this.trail.clear(0);
  }

  draw(strokes: Strokes, now: number, eye: Vector3): void {
    const { look, trail } = this;
    if (trail.empty) return;
    trail.expire(now, look.life);
    trail.draw(strokes, now, eye, look);
  }
}
