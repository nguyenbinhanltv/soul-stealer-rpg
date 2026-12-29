import type * as T from 'three';
import type { Frame } from '../../world/protocol';
import { isTurn, planOf } from '../../world/hunts';
import { altar } from './hall';
import type { Land } from './land';

/** The lamp on the way of a hunt. It burns as soon as somebody has come near, which is when the enemies come as well. */
export class Beacon {
  private readonly root: T.Group;
  private hunt = -1;
  private wanted = false;
  constructor(land: Land) {
    this.root = altar(land.surfaces);
    this.root.visible = false;
    land.root.add(this.root);
  }
  update(frame: Frame | undefined) {
    const run = frame?.run?.kind === 'hunt' ? frame.run : undefined;
    if (run && run.number !== this.hunt) {
      this.hunt = run.number;
      this.wanted = planOf(run.number, run.grade).turn === 'lamp';
    }
    this.root.visible = !!run && this.wanted && isTurn(run.step);
    if (!run || !this.root.visible) return;
    this.root.position.set(run.goal.x, 0, run.goal.z);
    this.root.children[1].visible = run.phase === 'fight';
  }
}
