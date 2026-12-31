/**
 * What his own great skills do to the whole picture in the Tower. It is the lens of the open world, see worldLens.ts, beside what the
 * Tower has already: still water, and the ink of Nhất Thiểm and of the ten thousand, see stillness.ts. Of two that darken the stronger one
 * counts, and a ring that runs through the picture is never cut short.
 */
import { Vector4, type PerspectiveCamera } from 'three';
import type { Point } from '../world/shore';
import type { PostPipeline } from './post';
import { Lens, type Bend } from './worldLens';

export class TowerLens {
  /** Seconds of the run, as the effects count them. */
  now = 0;
  private readonly lens = new Lens();
  private readonly own = { ink: 0, ring: new Vector4() };

  clear(): void {
    this.lens.clear();
  }
  /** Something great is on its way, or with 0 has been broken off. */
  hush(deep: number): void {
    if (deep) this.lens.hush(deep, this.now);
    else this.lens.lets(this.now);
  }
  gives(kind: Bend, at: Point, to: Point, strength: number, back = 0): void {
    this.lens.gives(kind, at, to, strength, back, this.now);
  }
  /** The share by which the view is farther off than usual. */
  far(share: number): number {
    return this.lens.far(this.now, share);
  }
  /** Once a frame, after stillness.ts. */
  show(dt: number, { feedback, slip }: Pick<PostPipeline, 'feedback' | 'slip'>, camera: PerspectiveCamera, share: number, warned: boolean, calm: boolean): void {
    const { own } = this;
    this.lens.draw(this.now, dt, { feedback: own, slip }, camera, share, warned, calm);
    feedback.ink = Math.max(feedback.ink, own.ink);
    if (!feedback.ring.w) feedback.ring.copy(own.ring);
  }
}
