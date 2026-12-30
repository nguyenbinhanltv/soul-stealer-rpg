import type * as T from 'three';
import { gateIsOpen } from '../../ui/worldTower';
import type { Hero } from '../../world/build';
import { pt, towerDoor } from '../../world/shore';
import type { Land } from './land';

/** Two lanterns before the pagoda, which is otherwise only scenery. They burn for whoever finds the gate of the Tower open. */
export class TowerDoor {
  private readonly parts: T.Object3D[];
  constructor(land: Land) {
    const { x, z } = towerDoor;
    this.parts = [pt(x - 1.45, z - 0.25), pt(x + 1.1, z - 1.25)].flatMap((p) => land.lantern(p));
  }
  update(hero: Hero | undefined) {
    const open = !!hero && gateIsOpen(hero);
    for (const part of this.parts) part.visible = open;
  }
}
