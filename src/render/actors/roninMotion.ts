/** The ronin of the tower and his reflection, moved as everybody with their bones is. */
import type { AnimationClip } from 'three';
import type { Body } from './body';
import { FigureMotion, kitOf, type Act as AnyAct } from './figureMotion';
import { tower, type Clip } from './manners';

export { PARRIES, SLASHES, THIRDS, type Clip } from './manners';
export type Act = AnyAct<Clip>;

export class RoninMotion extends FigureMotion<Clip> {
  /** `trimmed` takes out of the clips what need not be played. */
  constructor(body: Pick<Body, 'model' | 'part'>, source: readonly AnimationClip[], trimmed?: readonly AnimationClip[]) {
    super(body, kitOf(body.model, source, tower, trimmed));
  }
}
