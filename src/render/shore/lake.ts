import * as T from 'three';
import type { Hero } from '../../world/build';
import { heritage } from '../../world/heritage';
import type { Frame } from '../../world/protocol';
import { lakePlaces, offset, origin, pt } from '../../world/shore';
import type { Land } from './land';

/** The scenery of the lake: two terraces with their arches, the banks, and the one way over the water. */
export class Lake {
  private readonly offering = new T.Group();
  /** The floes that carry somebody only while the ice is open. */
  private readonly gap = new T.Group();
  constructor(
    private readonly land: Land,
    private readonly winter: boolean,
  ) {
    const { surfaces, cover } = land;
    const bell = land.add(surfaces.context.assets.instantiate('bell'), offset(lakePlaces.shrine, Math.PI, 2));
    cover.add(bell, 2.2, 3.4);
    land.still(this.offering, offset(lakePlaces.shrine, 1.2, 2.7));
    this.offering.add(surfaces.prop('props', 'lantern_stone'), surfaces.prop('props', 'lantern_light'));
    for (const p of [origin, lakePlaces.shrine]) this.terrace(p);
    this.crossing(winter ? -35 : 30);
  }
  private terrace(p: { x: number; z: number }) {
    const { land } = this,
      { surfaces, rand } = land;
    land.still(surfaces.prop('diorama', 'ground'), p, 0, 0.88);
    for (const side of [-1, 1]) {
      land.lamp(pt(p.x + side * 3.5, p.z - 4.5));
      land.lamp(pt(p.x + side * 4.6, p.z + 3.4));
      land.tree(pt(p.x + side * 6.6, p.z - 6), 1.3);
      land.tree(pt(p.x + side * 4.7, p.z - 10.1), 1.1);
      for (let i = 0; i < 8; i++)
        land.rock(pt(p.x + side * (3.2 + rand() * 4), p.z - 7 - rand() * 4), 1 + rand() * 2, 0.5 + rand());
    }
    const size = 0.82,
      arch = land.still(surfaces.prop('diorama', 'gate'), pt(p.x, p.z + 17.7 * size - 9), 0, size);
    land.cover.add(arch, 3.5, 5);
  }
  private crossing(pass: number) {
    const { land } = this,
      { surfaces, rand } = land;
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 5; j++) this.pave(pass + (j - 2) * 2.05 + (i % 2) * 0.12, -20 + i * 2);
    land.root.add(land.copies.take(this.gap));
    for (const side of [-1, 1])
      for (const bank of [-1, 1]) {
        land.lamp(pt(pass + side * 4.6, -15 + bank * 6.85));
        land.tree(pt(pass + side * 9, -15 + bank * 8), 1.1);
      }
    for (let i = -62; i <= 62; i++)
      for (const side of [-1, 1]) {
        const x = i * 2.5;
        if (Math.abs(x - pass) < 5.5) continue;
        const p = pt(x, -15 + side * (6 + rand()));
        land.rock(p, 1.4 + rand() * 1.65, 0.36 + rand() * 0.5, i % 3 ? surfaces.snow : surfaces.basalt);
      }
  }
  private pave(x: number, z: number) {
    const { land, winter } = this,
      { snow, granite } = land.surfaces;
    const slab = land.surfaces.wear(land.surfaces.prop('ice', 'ice_floe'), winter ? snow : granite, true);
    if (winter) {
      slab.position.set(x, 0.085, z);
      slab.scale.set(1.5, 1.2, 1.6);
      this.gap.add(slab);
    } else land.still(slab, pt(x, z), 0.09, 1.56);
  }
  update(frame: Frame | undefined, hero: Hero | undefined) {
    this.offering.visible = !!hero && !!heritage(hero)?.keeps.includes(1);
    this.gap.visible = !!frame?.iceOpen;
  }
}
