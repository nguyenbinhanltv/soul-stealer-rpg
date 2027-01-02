import * as T from 'three';
import { flags } from '../../flags';
import type { BiomeId } from '../../game/types';
import { camps, distance, lakePlaces, nearer, offset, origin, places, pt, winterCamps, type Point } from '../../world/shore';
import { ringCenter } from '../../world/versus';
import { LAYER_REFLECT, type QualityLevel } from '../contracts';
import { SIMPLER } from '../farShape';
import { DENSITY, type Growth } from '../plants';
import { seasonAt } from '../season';
import { WorldCover, type Someone } from '../worldCover';
import { UNDER } from '../worldQuality';
import { Copies } from './copies';
import { plane, tau } from './ground';
import type { Lamps } from './lamps';
import type { Rest } from './shade';
import type { Surfaces } from './surfaces';

/** Metres along the side of a tile, and from which on none is drawn. */
const TILE = 32,
  FAR = 66;

/**
 * Metres around the middle of a fight where nothing grows, so that a warning lies on bare ground; those in which nothing may stand
 * higher than a knee; and those by which a crown to the south of it still hides something.
 */
const FIGHT = { floor: 7, near: 10, crown: 6 };
/** Metres to either side of a trail that are trodden down. */
const TRODDEN = 1.7;
/** Whether somebody who follows a trail walks over it. */
const onTrail = (p: Point, ways: readonly (readonly Point[])[]) =>
  ways.some((way) =>
    way.some((b, i) => {
      if (!i) return false;
      const a = way[i - 1];
      // Nearly all of them are nowhere near.
      if (p.x < Math.min(a.x, b.x) - TRODDEN || p.x > Math.max(a.x, b.x) + TRODDEN || p.z < Math.min(a.z, b.z) - TRODDEN || p.z > Math.max(a.z, b.z) + TRODDEN) return false;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = T.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < TRODDEN;
    }),
  );
/**
 * The middle of every fight that has a place of its own. A hunt has stages at the shrine, in the grove and at the bridge. Its turn
 * waits somewhere on the way and is not among them, or the first camps would lose their trees.
 */
const FIGHTS: Record<'shore' | 'lake', readonly Point[]> = {
  shore: [...camps, places.shrine, places.grove, places.bridge, places.gate, places.boss, ringCenter],
  // The last one is where the golem of the ice pass stands, see `Zone`.
  lake: [...winterCamps, lakePlaces.contest, offset(lakePlaces.ice, 0, 6)],
};

/**
 * Where two seasons meet, what grows stands among each other: each takes the season of a place up to so many metres from its own. That
 * place follows from where it stands, so no number is drawn for it and everything else stays as it was.
 */
const MINGLE = 9;
export function mingled(p: Point): BiomeId {
  const a = Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453,
    b = Math.sin(p.x * 39.3468 + p.z * 11.1353) * 24634.6345;
  return seasonAt(p.x + (a - Math.floor(a) - 0.5) * 2 * MINGLE, p.z + (b - Math.floor(b) - 0.5) * 2 * MINGLE);
}

/** Where scenery is put down. It stands in tiles that come and go with the distance. */
export class Land {
  readonly root = new T.Group();
  readonly cover = new WorldCover();
  readonly copies: Copies;
  /** Where the ground gets less light than elsewhere, because something stands there. */
  readonly rests: Rest[] = [];
  private readonly tiles = new Map<string, T.Group>();
  readonly fights: readonly Point[];
  private grown = 0;
  private rocks = 0;
  constructor(
    readonly surfaces: Surfaces,
    readonly lamps: Lamps,
    readonly lake: boolean,
    readonly rand: () => number,
    /** The trails that lead through it. */
    private readonly ways: readonly (readonly Point[])[] = [],
  ) {
    this.copies = new Copies(this.root, surfaces.shared, surfaces.context.env.kept);
    this.fights = FIGHTS[lake ? 'lake' : 'shore'];
  }
  /** Whether what grows here has a wind and a season of its own. */
  get wild() {
    return !!this.surfaces.context.env.air;
  }
  season(p: Point): BiomeId {
    return this.lake ? 'winter' : seasonAt(p.x, p.z);
  }
  /** Whether people walk or fight right here, so that nothing grows. */
  isTrodden(p: Point) {
    return onTrail(p, this.ways) || this.fights.some((c) => nearer(p, c, FIGHT.floor));
  }
  /** Whether something of this height would stand in one of these fights, or between it and the camera, which looks from the south. */
  private hides(p: Point, crown: number, fights = this.fights) {
    return fights.some((c) => Math.abs(p.x - c.x) < FIGHT.near && p.z > c.z - FIGHT.near && p.z < c.z + FIGHT.near + crown);
  }
  /** Something that grows between the trees. Around a fight it stays low. */
  plant(p: Point, growth: Growth, size: number, turn: number) {
    if (this.isTrodden(p)) return;
    const body = this.surfaces.plant(flags.drifts && !this.lake ? mingled(p) : this.season(p), growth === 'tall' && this.hides(p, 0) ? 'low' : growth);
    body.userData.rank = (this.grown++ * 0.618034) % 1;
    this.still(body, p, -0.13, size, turn);
  }
  /** How much of all that there is time for, and from where on it may be simpler. */
  drawAt(level: QualityLevel) {
    if (!this.wild) return;
    this.copies.share = DENSITY[level];
    this.copies.far = SIMPLER[level][1];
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
  /** `kind`: which of the few shapes it has. They take turns unless one asks for one. */
  rock(p: Point, size: number, high = 1, material: T.Material = this.lake ? this.surfaces.snow : this.surfaces.granite, kind = this.rocks++) {
    const body = this.surfaces.wear(this.surfaces.rock(kind), material, true);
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
  /** `spares`: the fights that it must not stand in the way of. Where it would, something low grows instead. */
  tree(p: Point, size: number, spares: readonly Point[] = []) {
    const { surfaces, cover } = this;
    const v = this.rand() > 0.45 ? 'a' : 'b',
      turn = this.rand() * tau;
    if (this.wild && this.hides(p, FIGHT.crown, spares)) return this.plant(p, 'low', size, turn);
    const season = this.lake ? 'winter' : flags.drifts ? mingled(p) : p.x < -30 ? 'summer' : p.z < 20 ? 'autumn' : 'spring';
    cover.add(this.still(surfaces.prop('trees', 'trunk_' + v), p, 0, size, turn), 1.7 * size, 5.6 * size, 0, 'boughs');
    cover.add(
      this.still(surfaces.prop('trees', 'foliage_' + season + '_' + v), p, 0, size, turn),
      3.4 * size,
      6.1 * size,
      size,
    );
    this.shade(p, 6 * size);
    this.rests.push([p.x, p.z, 4.4 * size, 0.3], [p.x, p.z, 1.1 * size, 0.5]);
  }
  /** `watch` is the errand that lights it. The others are always lit. */
  lamp(p: Point, watch?: string) {
    this.lantern(p, watch);
    this.shade(p, 2.3);
    this.rests.push([p.x, p.z, 1, 0.34]);
  }
  /** One that can be put away again, so the ground under it is like everywhere. */
  lantern(p: Point, watch?: string): T.Object3D[] {
    const { surfaces, cover } = this;
    const stone = this.still(surfaces.prop('props', 'lantern_stone'), p);
    cover.add(stone, 0.85, 1.8);
    const light = this.still(surfaces.prop('props', 'lantern_light'), p);
    cover.add(light, 0.85, 1.8, 0, 'light');
    const glow = this.still(surfaces.shine(1), p, 1.26, surfaces.halo);
    this.lamps.add({ point: p, light, glow, watch });
    return [stone, light, glow];
  }
  /** `others`: whoever fights there, and must not be hidden either. */
  update(p: Point, camera: T.Vector3, hidden: boolean, others?: readonly Someone[], dt?: number) {
    this.cover.update(p, camera, others, dt);
    for (const tile of this.tiles.values()) tile.visible = !hidden && distance(p, tile.userData.center) < FAR;
  }
  dispose() {
    this.copies.dispose();
    this.cover.dispose();
  }
}
