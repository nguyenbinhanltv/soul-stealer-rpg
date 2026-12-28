import * as T from 'three';
import { FERRY } from '../../game/config';
import { pt, type Point } from '../../world/shore';
import { joined } from './copies';
import type { Land } from './land';

/** The ferry at its landing, with the ferryman and a row of lanterns. It rocks as one. */
export class Ferry {
  private readonly craft = new T.Group();
  private readonly rows: T.InstancedMesh[];
  constructor(land: Land, at: Point) {
    const { surfaces } = land,
      parts: (T.Mesh | T.Sprite)[] = [];
    land.lamp(pt(at.x - 2.1, at.z - 1.7));
    land.lamp(pt(at.x - 2.1, at.z + 1.8));
    this.craft.add(surfaces.prop('ferry', 'ferry_body'), surfaces.prop('ferry', 'ferry_man'));
    for (const z of FERRY.lamps) {
      const lantern = surfaces.prop('ferry', 'ferry_lamp'),
        light = surfaces.shine(1.1, -0.9, 1.15, z);
      lantern.position.set(-0.87, 1.62, z);
      this.craft.add(lantern, light);
      lantern.traverse((part) => {
        if (part instanceof T.Mesh) parts.push(part);
      });
      parts.push(light);
    }
    this.rows = joined(parts, this.craft, surfaces.shared);
    land.cover.add(land.add(this.craft, pt(at.x + 2.65, at.z - 2.3), 0, 1, Math.PI * 0.1), 1.4, 2.5);
  }
  update(time: number) {
    this.craft.position.y = 0.04 * Math.sin(time * 1.1);
    this.craft.rotation.z = 0.026 * Math.sin(time * 0.81);
  }
  dispose() {
    for (const row of this.rows) row.dispose();
  }
}
