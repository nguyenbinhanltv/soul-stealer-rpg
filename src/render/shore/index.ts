import * as T from 'three';
import { flags } from '../../flags';
import type { Area, Hero } from '../../world/build';
import type { Frame } from '../../world/protocol';
import { distance, lakePlaces, origin, places, trails, type Point } from '../../world/shore';
import type { Someone } from '../worldCover';
import type { QualitySettings } from '../contracts';
import { Beacon } from './beacon';
import { stylize } from '../stylized';
import type { PondContext } from '../world/water';
import { worksAt, type GuildWorks } from '../worldWorks';
import { pitch } from './camps';
import { Dock } from './dock';
import { Ferry } from './ferry';
import { Finery } from './finery';
import { EXTENT, paint, plane, rng } from './ground';
import { Hall } from './hall';
import { Keepsakes } from './keepsakes';
import { Lake } from './lake';
import { Lamps } from './lamps';
import { Land } from './land';
import { People } from './people';
import { settleShade } from './shade';
import { Surfaces } from './surfaces';
import { survey } from './survey';
import { TowerDoor } from './towerDoor';
import { Waters } from './waters';
import { Grass, Meadow, scatter } from './wilds';
import { raise } from './works';

export { chimeAt } from './finery';
export { radial } from './ground';

/** What only the shore has: the dock with all that belongs to a player there, and the hall. */
interface ShoreOnly {
  dock: Dock;
  finery: Finery;
  keepsakes: Keepsakes;
  works: GuildWorks;
  hall: Hall;
  door: TowerDoor;
}

/** One area of the open world. The order in which it is laid out decides where chance puts everything. */
export class Shore {
  readonly root: T.Group;
  private readonly texture: T.CanvasTexture;
  private readonly ground: T.MeshStandardMaterial;
  private readonly plan?: T.DataTexture;
  private readonly surfaces: Surfaces;
  private readonly waters: Waters;
  private readonly lamps = new Lamps();
  private readonly land: Land;
  private readonly grass?: Grass;
  private readonly shore?: ShoreOnly;
  private readonly lake?: Lake;
  private readonly people: People;
  private readonly ferry: Ferry;
  private readonly beacon: Beacon;
  private readonly view = new T.Frustum();
  private readonly lens = new T.Matrix4();
  private elapsed = 0;
  constructor(
    private readonly context: PondContext,
    readonly area: Area,
    readonly winter: boolean,
    glow: T.Texture,
    readonly preview = false,
  ) {
    const lake = area === 'lake',
      scenery = !!context.env.season,
      landmarks = Object.values(lake ? lakePlaces : places);
    this.surfaces = new Surfaces(context, glow);
    this.waters = new Waters(context, lake);
    const land = (this.land = new Land(this.surfaces, this.lamps, lake, rng(40), trails(area, winter)));
    this.root = land.root;
    this.root.add(this.waters.root);
    this.texture = paint(area, winter, scenery);
    if (scenery && flags.terrain) this.plan = survey(trails(area, winter), [...land.fights, ...landmarks]);
    this.ground = stylize(new T.MeshStandardMaterial({ map: this.texture, roughness: 0.93 }), context.env, {
      rim: 0.18,
      detail: scenery ? 1 : 1.5,
      grain: 'earth',
      terrain: this.plan && { plan: this.plan, size: EXTENT, only: lake ? 'winter' : undefined, fallen: flags.dusk && !lake },
      lamp: 0.62,
      snow: lake,
    });
    const ground = plane(EXTENT, EXTENT, this.ground);
    ground.position.y = -0.135;
    ground.receiveShadow = true;
    this.root.add(ground);
    scatter(land, landmarks);
    const meadow = scenery ? new Meadow(land, landmarks) : undefined;
    if (!meadow) this.grass = new Grass(land, landmarks);
    if (lake) this.lake = new Lake(land, winter);
    else
      this.shore = {
        dock: new Dock(land),
        finery: new Finery(land),
        keepsakes: new Keepsakes(land),
        works: raise(land, preview),
        hall: new Hall(land),
        door: new TowerDoor(land),
      };
    this.people = new People(land, area);
    this.ferry = new Ferry(land, lake ? lakePlaces.ferry : places.ferry);
    this.beacon = new Beacon(land);
    pitch(land);
    meadow?.settle();
    land.copies.settle();
    if (scenery) settleShade(this.texture.image.getContext('2d')!, land.rests);
    context.selectReflection = (mirror) => {
      if (mirror) land.copies.reflect(mirror);
    };
  }
  /** Whoever of the story stands in this area for this player. */
  get company() {
    return this.people.company;
  }
  /** Whether every piece is drawn by itself. Checks compare that with the usual way. */
  get apart() {
    return this.land.copies.apart;
  }
  set apart(apart: boolean) {
    this.land.copies.apart = apart;
  }
  /** What a guild mate has lent, for whoever stands before it. */
  lent(p: Point) {
    return this.shore?.hall.visible ? undefined : this.shore?.works.label(p);
  }
  update(p: Point, frame: Frame | undefined, dt: number, lit: boolean, camera: T.Vector3, hero?: Hero, foes?: readonly Someone[]) {
    const time = (this.elapsed += dt),
      { shore, lake } = this,
      { env } = this.context;
    shore?.hall.update(frame, dt);
    const away = !!shore?.hall.visible;
    this.surfaces.kindle(env.palette);
    this.land.update(p, camera, away, foes, dt);
    this.people.update(hero, frame, away);
    this.ferry.update(time);
    this.beacon.update(frame);
    lake?.update(frame, hero);
    if (shore) {
      shore.dock.update(frame);
      shore.keepsakes.update(hero, time);
      shore.door.update(hero);
      const { air } = env,
        { flag } = worksAt;
      shore.finery.update(p, hero, lit, time, air);
      shore.works.update(hero, distance(p, origin) < 48 && !away, time, air?.bendAt(flag.x, flag.z) ?? env.uniforms.uWind.value.y, air?.time);
    }
    this.lamps.update(p, hero?.quests ?? [], env, time);
    this.waters.tread(p);
  }
  splash(p: Point, strength: number) {
    this.waters.splash(p, strength, 3);
  }
  onContextRestored() {
    this.waters.onContextRestored();
  }
  setQuality(quality: QualitySettings) {
    this.waters.setQuality(quality);
  }
  /** What this player has before them of their own story and guild. Browser checks compare it between two players. */
  seen() {
    const shown = (o: T.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
    const names = (parts: readonly T.Object3D[] = []) => parts.filter(shown).map((part) => part.name);
    const { finery, keepsakes, works } = this.shore ?? {};
    return {
      epilogue: names(keepsakes?.epilogue.children),
      wick: names(keepsakes?.wicks.children),
      works: works ? names([works.lanterns, works.flag, works.stele, works.shelf]) : [],
      decor: finery ? names([finery.frame, finery.chime]) : [],
      people: this.people.bodies.filter(({ body }) => shown(body)).map(({ who }) => who.figure),
    };
  }
  /** Lays out what this frame needs of the scenery. Comes after everything has moved, and before `reflect`. */
  arrange(camera: T.Camera, sun: T.DirectionalLight) {
    const { copies } = this.land;
    this.land.drawAt(this.context.quality.level);
    this.view.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (sun.castShadow) {
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
    }
    copies.show(this.view, sun.castShadow ? sun.shadow.getFrustum() : undefined, camera.position);
    copies.keep();
  }
  reflect(p: Point, dt: number) {
    this.waters.reflect(p, dt);
  }
  dispose() {
    this.context.selectReflection = undefined;
    this.context.env.kept?.restart();
    this.root.removeFromParent();
    this.land.dispose();
    this.waters.dispose();
    this.grass?.dispose();
    this.people.dispose();
    this.ferry.dispose();
    this.lake?.dispose();
    if (this.shore) {
      this.shore.finery.dispose();
      this.shore.keepsakes.dispose();
      this.shore.works.dispose();
    }
    this.ground.dispose();
    this.texture.dispose();
    this.plan?.dispose();
    this.surfaces.dispose();
  }
}
