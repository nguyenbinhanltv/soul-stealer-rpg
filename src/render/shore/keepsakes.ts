import * as T from 'three';
import type { Hero } from '../../world/build';
import { display, scene, wick } from '../../world/heritage';
import { pt } from '../../world/shore';
import { handleOf, hook, lightsOf, wickAt, wickRow } from '../worldWick';
import { tau } from './ground';
import type { Land } from './land';
import { place } from './miniature';

/** What the story has left at the dock. Each viewer has their own, and none of it is a collision body. */
export class Keepsakes {
  readonly epilogue = new T.Group();
  /** One for each answer of the first chapter. */
  readonly wicks = new T.Group();
  private readonly shelf = new T.Group();
  private readonly shapes: T.BufferGeometry[] = [];
  constructor(land: Land) {
    const { surfaces } = land;
    land.add(this.epilogue, pt(2.8, 75.65));
    place(surfaces, this.epilogue, 'lamp', [0.82, 0, 0.45], 0.9).name = 'dock lamp';
    place(surfaces, this.epilogue, 'bell', [0.98, 0, 0.56], 0.51).name = 'forge bell';
    place(surfaces, this.epilogue, 'boat', [-0.3, 0, -0.7], 0.51, 0.87).name = 'boat';
    place(surfaces, this.epilogue, 'bell', [-0.45, 0, -0.6], 0.74).name = 'dock bell';
    this.light(land);
    land.still(this.shelf, pt(-3.1, 75.65));
    this.exhibit(land);
  }
  private light(land: Land) {
    const { surfaces } = land,
      guides = new T.Group(),
      hung = new T.Group(),
      { stakes, flames } = lightsOf(),
      handle = handleOf();
    this.shapes.push(stakes, flames, handle);
    guides.name = 'bridge lights';
    guides.add(surfaces.solid(stakes), new T.Mesh(flames, surfaces.flame));
    for (const z of wickRow) guides.add(surfaces.shine(1.15, 0, 0.66, z));
    hung.name = 'iron handle';
    const lantern = surfaces.prop('ferry', 'ferry_lamp');
    lantern.position.set(...hook);
    hung.add(surfaces.solid(handle), lantern, surfaces.shine(1.25, hook[0], hook[1] - 0.47, hook[2] + 0.05));
    this.wicks.add(guides, hung);
    land.cover.add(land.still(this.wicks, wickAt), 0.6, 1.7);
  }
  private exhibit({ surfaces }: Land) {
    place(surfaces, this.shelf, 'stone', [0, -0.01, 0], 0.13);
    for (let i = 0; i < 7; i++) {
      const exhibit = new T.Group();
      this.shelf.add(exhibit);
      if (i === 0)
        for (let j = -1; j <= 1; j++)
          place(surfaces, exhibit, 'reed', [j * 0.31, 0, 0], 0.24 + j * 0.038).rotation.z = -j * 0.13;
      if (i === 1 || i === 6) place(surfaces, exhibit, 'lamp', [0, 0, 0], i === 6 ? 1.05 : 0.81);
      if (i === 2) place(surfaces, exhibit, 'boat', [0, 0, 0], 0.39, 1.1);
      if (i === 3 || i === 4) place(surfaces, exhibit, 'bell', [0, 0, 0], i === 4 ? 0.41 : 0.57);
      if (i === 5) place(surfaces, exhibit, 'flower', [0, 0.09, 0], 3.2);
      for (let k = 0; k <= i; k++) {
        const angle = (k * tau) / (i + 1),
          x = 0.74 * Math.sin(angle),
          z = 0.74 * Math.cos(angle);
        exhibit.add(surfaces.shine(0.6, x, 0.32, z));
        place(surfaces, exhibit, 'flower', [x, 0.04, z], 1.25);
      }
    }
  }
  update(hero: Hero | undefined, time: number) {
    const { epilogue, wicks, shelf } = this,
      lamp = scene(hero),
      kept = wick(hero),
      exhibit = display(hero);
    epilogue.visible = !!lamp;
    if (lamp) {
      epilogue.children.forEach((v, i) => (v.visible = i === (lamp > 2 ? 1 : 0) || i === (lamp % 2 ? 2 : 3)));
      epilogue.children[2].position.y = 0.045 * Math.sin(1.6 * time);
    }
    wicks.children.forEach((v, i) => (v.visible = i === kept));
    shelf.visible = exhibit !== undefined;
    if (exhibit !== undefined) shelf.children.forEach((v, i) => (v.visible = i === 0 || i === exhibit + 1));
  }
  dispose() {
    for (const shape of this.shapes) shape.dispose();
  }
}
