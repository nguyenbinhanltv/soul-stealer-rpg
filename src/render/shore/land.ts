import * as T from 'three';
import { distance, origin, pt, type Point } from '../../world/shore';
import { LAYER_REFLECT } from '../contracts';
import { WorldCover } from '../worldCover';
import { UNDER } from '../worldQuality';
import { Copies } from './copies';
import { plane, tau } from './ground';
import type { Lamps } from './lamps';
import type { Rest } from './shade';
import type { Surfaces } from './surfaces';

/** Metres along the side of a tile, and from which on none is drawn. */
const TILE = 32,
  FAR = 66;

/** Where scenery is put down. It stands in tiles that come and go with the distance. */
export class Land {
  readonly root = new T.Group();
  readonly cover = new WorldCover();
  readonly copies: Copies;
  /** Where the ground gets less light than elsewhere, because something stands there. */
  readonly rests: Rest[] = [];
  private readonly tiles = new Map<string, T.Group>();
  constructor(
    readonly surfaces: Surfaces,
    readonly lamps: Lamps,
    readonly lake: boolean,
    readonly rand: () => number,
  ) {
    this.copies = new Copies(this.root, surfaces.shared);
  }
  add<O extends T.Object3D>(obj: O, p: Point, y = 0, scale = 1, turn = 0): O {
    const ix = Math.floor(p.x / TILE),
      iz = Math.floor(p.z / TILE),
      key = ix + ',' + iz;
    let tile = this.tiles.get(key);
    if (!tile) {
      this.tiles.set(key, (tile = new T.Group()));
      tile.userData.center = pt((ix + 0.5) * TILE, (iz + 0.5) * TILE);
      this.root.add(tile);
    }
    obj.position.set(p.x, y, p.z);
    obj.rotation.y = turn;
    obj.scale.setScalar(scale);
    if (distance(p, origin) < 38 || (this.lake && Math.abs(p.z + 15) < 18))
      obj.traverse((o) => o.layers.enable(LAYER_REFLECT));
    tile.add(obj);
    return obj;
  }
  /** As `add`, for what never moves again. */
  still<O extends T.Object3D>(obj: O, p: Point, y = 0, scale = 1, turn = 0): O {
    return this.copies.take(this.add(obj, p, y, scale, turn));
  }
  /** The round of stone that is the middle of the Tower, smaller. */
  dais(p: Point, size: number, y = 0) {
    this.still(this.surfaces.prop('diorama', 'ground'), p, y, size);
    this.rests.push([p.x, p.z, 8.8 * size, 0.7]);
  }
  rock(p: Point, size: number, high = 1, material: T.Material = this.lake ? this.surfaces.snow : this.surfaces.granite) {
    const body = this.surfaces.wear(this.surfaces.prop('props', 'stone_peak'), material, true);
    this.still(body, p, -0.16 * size, size, this.rand() * tau);
    body.scale.y *= high;
    this.rests.push([p.x, p.z, size * 0.95, 0.5]);
    if (size * high > 1.5) this.cover.add(body, size * 0.75, size * high);
  }
  /** The soft dark where something meets the ground. It faces up, so the mirror never sees it. */
  shade(p: Point, r: number) {
    const spot = this.still(plane(1, 1, this.surfaces.shadow), p, 0.021);
    spot.scale.set(r, r * 0.78, 1);
    spot.renderOrder = UNDER.shade;
    spot.layers.disable(LAYER_REFLECT);
  }
  tree(p: Point, size: number) {
    const { surfaces, cover } = this;
    const v = this.rand() > 0.45 ? 'a' : 'b',
      turn = this.rand() * tau;
    const season = this.lake ? 'winter' : p.x < -30 ? 'summer' : p.z < 20 ? 'autumn' : 'spring';
    cover.add(this.still(surfaces.prop('trees', 'trunk_' + v), p, 0, size, turn), 1.7 * size, 5.6 * size);
    cover.add(
      this.still(surfaces.prop('trees', 'foliage_' + season + '_' + v), p, 0, size, turn),
      3.4 * size,
      6.1 * size,
    );
    this.shade(p, 6 * size);
    this.rests.push([p.x, p.z, 4.4 * size, 0.3], [p.x, p.z, 1.1 * size, 0.5]);
  }
  /** `watch` is the errand that lights it. The others are always lit. */
  lamp(p: Point, watch?: string) {
    const { surfaces, cover } = this;
    cover.add(this.still(surfaces.prop('props', 'lantern_stone'), p), 0.85, 1.8);
    const light = this.still(surfaces.prop('props', 'lantern_light'), p);
    cover.add(light, 0.85, 1.8);
    const glow = this.still(surfaces.shine(1), p, 1.26, surfaces.halo);
    this.lamps.add({ point: p, light, glow, watch });
    this.shade(p, 2.3);
    this.rests.push([p.x, p.z, 1, 0.34]);
  }
  update(p: Point, camera: T.Vector3, hidden: boolean) {
    this.cover.update(p, camera);
    for (const tile of this.tiles.values()) tile.visible = !hidden && distance(p, tile.userData.center) < FAR;
  }
  dispose() {
    this.copies.dispose();
    this.cover.dispose();
  }
}
