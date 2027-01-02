import { Color, Vector2, Vector3, type IUniform } from 'three';
import type { Sign } from './vfx/telegraphs';
import type { Point } from '../world/shore';
import { GreatSword, type Bearing } from './actors/greatSword';
import { Arcs } from './vfx/arcs';
import { readBrush, type Brush } from './vfx/brush';
import { Clear } from './vfx/clear';
import { Depth } from './vfx/depth';
import { Discs } from './vfx/discs';
import { Glints } from './vfx/glints';
import { createCarved, type Carved } from './vfx/array';
import { createHeavy, type Heavy } from './vfx/heavy';
import { Inks } from './vfx/inks';
import { Marks } from './vfx/marks';
import { Phantoms } from './vfx/phantoms';
import { whose } from './vfx/pool';
import { Ribbons } from './vfx/ribbons';
import { Seals } from './vfx/seals';
import { ORDER } from './vfx/shading';
import { Shards } from './vfx/shards';
import { Slits } from './vfx/slits';
import { Sparks } from './vfx/sparks';
import { Stamps } from './vfx/stamps';
import { Strokes } from './vfx/strokes';
import { Walls } from './vfx/walls';
import type { PondContext } from './world/water';

/** As many as fight side by side: each may have a sword wheel under him and somebody standing open before him. */
const FIGHTERS = 4;
/** Swords of shadow that are left behind, and that fly or stand at a time. His own may take every place, those of others two
 * thirds of them. */
const SHADOWS = { left: 24, shown: 264 };

/** Everything the callings of the open world draw with: the pieces of the Tower, opened once with the area.
 *
 * Every one of them is a fixed set in one draw call, and none at all while nobody uses it. What does not fit is left out, and
 * never something of the player's own: whoever sets off an effect says whose it is, see vfx/pool.ts, and what is shown anew for
 * every frame is shown for him first. */
export class WorldKit {
  readonly arcs: Arcs;
  /** Wind that goes round close to the ground, beneath every warning like his marks. */
  readonly gusts: Arcs;
  readonly lights: Glints;
  readonly sparks: Sparks;
  readonly ribbons: Ribbons;
  /** Marks on the ground: his and those of his friends, which lie beneath every warning, and those of a rival, which are one. */
  readonly marks: Marks;
  readonly dangers: Marks;
  /** Walls of water, the faces of a drum, splinters of stone and the disc of a sword wheel. */
  readonly walls: Walls;
  readonly faces: Seals;
  readonly splinters: Shards;
  readonly discs: Discs;
  /** Swords of shadow, all of one shape, and the light of Nhất Thiểm. */
  readonly shadows: Phantoms;
  readonly slits: Slits;
  /** Everything in ink: strokes in the air, single pictures, those that go by themselves, and what none of them may hide. */
  readonly strokes: Strokes;
  readonly inks: Inks;
  readonly stamps = new Stamps();
  readonly clear = new Clear();
  /** Whether everything has a body and edges instead of one flat colour. */
  readonly depth = new Depth();
  /** What his own fists move, if it is to have weight. */
  readonly heavy?: Heavy;
  /** What an array master of his own cuts into the ground. */
  readonly carved?: Carved;
  private readonly great: GreatSword;
  private readonly particles: readonly { setTime(now: number): void }[];
  private readonly pools: readonly { flush(now: number): void; dispose(): void }[];
  private readonly streams: readonly { flush(): void; dispose(): void }[];
  /** Whose great sword has been shown in this frame. */
  private raised: '' | 'his' | 'other' = '';
  private readonly pixels = new Vector2();
  private readonly root = new Vector3();
  private readonly threat = { x: 0, z: 0, threatId: 0 };
  /** The time, the light and the noise that all of them read. */
  readonly uniforms: Record<string, IUniform>;
  /** What all of them that are written with a brush take their strokes from. */
  readonly brush: Brush;
  now = 0;

  constructor(private readonly ctx: PondContext) {
    const { env, assets } = ctx,
      uniforms = (this.uniforms = {
        ...env.uniforms,
        ...{ uNow: { value: 0 }, uPixel: { value: 0.001 }, uKey: { value: new Color() }, uHemi: { value: new Color() } },
        uKeyDir: { value: env.palette.keyDirection },
      }),
      brush = (this.brush = readBrush(assets));
    this.arcs = new Arcs(ctx, uniforms, false, this.depth);
    this.gusts = new Arcs(ctx, uniforms, true, this.depth);
    this.lights = new Glints(ctx, uniforms, true, this.depth);
    this.sparks = new Sparks(ctx, uniforms);
    this.ribbons = new Ribbons(ctx, uniforms);
    this.marks = new Marks(ctx, uniforms, ORDER.seal);
    this.dangers = new Marks(ctx, uniforms, ORDER.telegraph - 0.1);
    this.walls = new Walls(ctx, uniforms, this.depth);
    this.faces = new Seals(ctx, uniforms, this.depth);
    this.splinters = new Shards(ctx, uniforms);
    this.discs = new Discs(ctx, uniforms, brush, FIGHTERS, 0.45);
    this.shadows = new Phantoms(ctx, uniforms, { name: 'shadows', model: 'onesword', ...SHADOWS });
    this.slits = new Slits(ctx, uniforms, 2 * FIGHTERS, this.depth);
    this.strokes = new Strokes(ctx, uniforms, brush);
    this.inks = new Inks(ctx, uniforms, brush);
    this.great = new GreatSword(ctx);
    this.heavy = createHeavy(ctx, uniforms);
    // Out here it is dark earth.
    if (this.heavy) this.heavy.pale = 0.52;
    this.carved = createCarved(ctx, uniforms);
    if (this.carved) this.carved.pale = 0.6;
    // Its shaders are those of the swords that fly, but its picture takes 12 MB: they are only spent once somebody calls it.
    this.great.hide();
    this.particles = [this.sparks, this.splinters, ...(this.heavy ? [this.heavy] : []), ...(this.carved ? [this.carved] : [])];
    this.pools = [this.arcs, this.gusts, this.walls, this.marks, this.dangers, this.lights, this.faces, this.shadows];
    this.streams = [this.ribbons, this.strokes, this.inks, this.sparks, this.splinters, this.discs, this.slits, ...(this.heavy ? [this.heavy] : []), ...(this.carved ? [this.carved] : [])];
  }

  /** On a weak machine there are no walls of dust, no splinters and few ghosts: whatever says no more than something else does. */
  get plain() {
    return this.ctx.quality.level === 'low';
  }

  /** Once a frame, before anything is shown. `still`: for eyes that bear no motion nothing turns, grows or flies. */
  begin(dt: number, player: Point, fields: readonly Sign[], danger: boolean, still: boolean) {
    const { camera, env, renderer } = this.ctx,
      { uNow, uPixel, uKey, uHemi } = this.uniforms;
    this.now += dt;
    uNow.value = this.now;
    renderer.getDrawingBufferSize(this.pixels);
    uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, this.pixels.y);
    uKey.value.copy(env.palette.key).multiplyScalar(env.palette.keyIntensity / Math.PI);
    uHemi.value.copy(env.palette.hemiSky).multiplyScalar(env.palette.hemiIntensity);
    for (const stream of this.particles) stream.setTime(this.now);
    this.stamps.still = still;
    this.depth.feet(player.x, player.z);
    this.root.set(player.x, 0, player.z);
    this.threat.x = player.x;
    this.threat.z = player.z;
    this.threat.threatId = danger ? 1 : 0;
    this.clear.ground(dt, this.root, this.threat, fields);
  }

  /** The one sword that many become, for this frame. There is one, and it is his own whenever he calls it. False: somebody
   * else has it, so a large shadow has to do. */
  greatSword(dt: number, bearing: Bearing) {
    if (this.raised && !(whose.own && this.raised === 'other')) return false;
    this.raised = whose.own ? 'his' : 'other';
    this.great.show(dt, bearing);
    return true;
  }

  /** Hands what has been shown to the graphics card. */
  flush() {
    whose.own = true;
    this.stamps.draw(this.inks, this.clear, this.ctx.camera, this.now);
    for (const pool of this.pools) pool.flush(this.now);
    for (const stream of this.streams) stream.flush();
    if (!this.raised) this.great.hide();
    this.raised = '';
  }

  /** Forgets all that is still under way, for a new place. Nothing here lives longer. */
  clearAir() {
    this.now += 8;
    for (const stream of this.particles) stream.setTime(this.now);
  }

  dispose() {
    for (const piece of [...this.pools, ...this.streams, this.great]) piece.dispose();
  }
}
