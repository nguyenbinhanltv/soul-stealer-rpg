import * as T from 'three';
import type { Hero } from '../../world/build';
import { afloat } from '../../world/heritage';
import { setUp } from '../../world/looks';
import { wornFinery } from '../../world/market';
import { distance, origin, pt, type Point } from '../../world/shore';
import type { Air } from '../air';
import { chimeHook, chimeOf, CraneBanner, frameOf } from '../worldFinery';
import { Afloat } from './afloat';
import { tau } from './ground';
import type { Land } from './land';
import { place } from './miniature';

/** On the edge of the dock, between the lamps on the right. */
export const chimeAt = pt(4.6, 75.1);
const bannerAt = pt(-4.4, 74.6);

/** What a player has bought or had made for their own dock. */
export class Finery {
  readonly frame = new T.Group();
  readonly chime = new T.Group();
  private readonly border = new T.Group();
  private readonly lotus = new T.Group();
  private readonly blossom = new T.Group();
  private readonly afloat: Afloat;
  private readonly banner = new CraneBanner();
  private readonly shapes: T.BufferGeometry[] = [];
  constructor(land: Land) {
    const { surfaces } = land;
    land.still(this.border, pt(-3.1, 75.65));
    land.still(this.lotus, pt(2.8, 75.65));
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.61;
      const stone = surfaces.wear(surfaces.prop('props', 'stone_peak'), i % 2 ? surfaces.granite : surfaces.basalt);
      stone.position.set(1.1 * Math.sin(a), -0.055, 1.06 * Math.cos(a));
      stone.rotation.y = a;
      stone.scale.set(0.5, 0.28 + (i % 2) * 0.13, 0.37);
      this.border.add(stone);
      place(surfaces, this.lotus, 'flower', [1.2 * Math.sin(a), 0.06, 1.08 * Math.cos(a)], 1.48 + (i % 2) * 0.59, a);
    }
    land.add(this.banner.root, bannerAt, 0, 1, 0.24);
    this.make(land);
    land.still(this.blossom, origin);
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10,
        x = 6.4 * Math.sin(a),
        z = 6.4 * Math.cos(a);
      const flower = surfaces.prop('props', 'lotus_flower');
      flower.position.set(x, 0.02, z);
      flower.scale.setScalar(2);
      this.blossom.add(flower, surfaces.shine(1, x, 0.3, z));
    }
    this.afloat = new Afloat(land);
  }
  /** What the trades made: a frame around a lamp, and a chime. */
  private make(land: Land) {
    const { surfaces } = land,
      { pole, bell } = chimeOf(),
      carved = frameOf(),
      pipes = surfaces.solid(bell);
    this.shapes.push(pole, bell, carved);
    pipes.position.set(...chimeHook);
    this.frame.name = 'lamp frame';
    this.frame.add(surfaces.solid(carved));
    this.chime.name = 'wind chime';
    this.chime.add(surfaces.solid(pole), pipes);
    land.cover.add(land.add(this.frame, pt(-4, 73)), 0.85, 1.8);
    land.cover.add(land.add(this.chime, chimeAt), 0.6, 2.1);
  }
  update(p: Point, hero: Hero | undefined, lit: boolean, time: number, air?: Air) {
    const blows = air?.time ?? time;
    const near = distance(p, origin);
    this.border.visible = wornFinery(hero, 0);
    this.lotus.visible = wornFinery(hero, 1);
    this.banner.update(wornFinery(hero, 3) && near <= 40, blows, air?.flutterAt(bannerAt.x, bannerAt.z));
    this.blossom.visible = lit;
    this.frame.visible = setUp(hero, 'frame');
    this.chime.visible = setUp(hero, 'chime');
    if (this.chime.visible)
      this.chime.children[1].rotation.set(
        0.045 * Math.sin(1.7 * blows),
        0.12 * Math.sin(0.6 * blows),
        0.075 * Math.sin(1.15 * blows + 1),
      );
    this.afloat.update(near < 48 ? afloat(hero) : 0, time);
  }
  dispose() {
    this.afloat.dispose();
    this.banner.dispose();
    for (const shape of this.shapes) shape.dispose();
  }
}
