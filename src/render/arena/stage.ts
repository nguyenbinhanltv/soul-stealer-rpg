/** Where the matches of the arena are held and where one waits for them: a round floor of stone in the middle of a frozen
 * water at night. It is as wide as the ring, so its rim is the border. */
import * as T from 'three';
import { flags } from '../../flags';
import { ringCenter, ringRadius } from '../../world/versus';
import { offset, pt, type Point } from '../../world/shore';
import { LAYER_REFLECT, type QualitySettings } from '../contracts';
import { LANTERN_LIGHTS, WATER_LEVEL } from '../environment';
import type { Shore } from '../shore';
import type { Shot } from '../shot';
import { rng, tau } from '../shore/ground';
import { Lamps } from '../shore/lamps';
import { Land } from '../shore/land';
import { Surfaces } from '../shore/surfaces';
import { stylize } from '../stylized';
import { createPond, type PondContext } from '../world/water';
import { backdrop } from './backdrop';
import { carve } from './floor';
import { banner, bed, frozen } from './shapes';

/** What the view asks of whatever lies under a fight. */
export type Place = Pick<
  Shore,
  | 'root' | 'area' | 'winter' | 'preview' | 'apart' | 'company' | 'lent' | 'update' | 'splash' | 'setQuality' | 'seen'
  | 'arrange' | 'reflect' | 'onContextRestored' | 'dispose'
>;

/** How far the paved round of the Tower can be seen as it was made. The stones around it lie lower and go under the ice. */
const PAVED = 5.18;
/** Whoever is held at the border still has stone under both feet. */
const SIZE = (ringRadius + 0.3) / PAVED;
/** Metres from the middle. All of it is beyond the border, and what is tall stands behind the fight as the camera sees it. */
const FAR = { lamps: 14.7, poles: 17, gate: 20, bell: 19.4 };
/** Wet stone at night, darker than whatever is fought with on it. */
const STONE = 0x9aa7ba;
/** The haze there, per metre. In the air of the lake the dark of the stone and of the clothes becomes the same grey. */
export const AIR = 0.01;
/**
 * A light of the stage that stays between the two who fight, a little behind them as the camera sees it: the moon, with some of the
 * warmth of the lamps around. The cold stone takes little of it, so they stand out without a change to what they are made of.
 */
const MOON = { high: 3.6, back: 1.7, reach: 10, power: 1.7, floor: 0.06, warm: 0.5, follows: 3.2 };
/**
 * How much of the light of the moon is gone beyond the border. Snow in it is brighter than anything on the floor, and the eye would go there:
 * half of this night was tried, and judges who did not know which was which voted 27 to 0 against it.
 */
const NIGHT = flags.spotlit ? 0.95 : 0.86;
/** How much of the light of the lamps the banners take. */
const CLOTH = 1.7;
/** From where one looks at whoever has just fought here: near and low, with the gate and the bell behind him. */
export const ENDED: Shot = { distance: 11, pitch: 0.24, yaw: 0, lift: 1.7, aside: 0, fov: 32 };

export class ArenaStage implements Place {
  readonly root: T.Group;
  readonly area = 'lake';
  readonly company = [];
  private readonly surfaces: Surfaces;
  private readonly lamps = new Lamps();
  private readonly land: Land;
  private readonly pond: ReturnType<typeof createPond>;
  private readonly own: { dispose(): void }[] = [];
  private readonly behind?: ReturnType<typeof backdrop>;
  private readonly view = new T.Frustum();
  private readonly lens = new T.Matrix4();
  private elapsed = 0;
  /** Where the light of the stage is, and where it is going. */
  private readonly moon = pt(ringCenter.x, ringCenter.z);
  private readonly middle = pt(ringCenter.x, ringCenter.z);
  /** The same for the floor: x, z, and how much darker it is far from them. */
  private readonly lit = new T.Vector3(ringCenter.x, ringCenter.z, 0);
  constructor(
    private readonly context: PondContext,
    glow: T.Texture,
    readonly winter: boolean,
    readonly preview = false,
  ) {
    this.surfaces = new Surfaces(context, glow);
    const land = (this.land = new Land(this.surfaces, this.lamps, false, rng(40)));
    this.root = land.root;
    this.pond = createPond(context);
    this.freeze();
    this.pave();
    if (this.vast) this.behind = this.keep(backdrop(context.env));
    // North, where the camera looks, is where the angles are half a turn.
    for (let k = 0; k < 8; k++) land.lamp(offset(ringCenter, ((k + 0.5) * tau) / 8, FAR.lamps));
    this.raise();
    this.root.traverse((o) => {
      // The soft dark on the ground faces up, so the mirror never sees it, and the ice is the mirror.
      if (o.name !== 'ice' && !(o instanceof T.Mesh && o.material === this.surfaces.shadow)) o.layers.enable(LAYER_REFLECT);
    });
    if (this.behind) this.root.add(this.behind.dome);
    land.copies.settle();
    context.selectReflection = (mirror) => {
      if (mirror) land.copies.reflect(mirror);
    };
  }
  private freeze() {
    const { water } = this.pond,
      ice = new T.Mesh(this.keep(frozen(ringRadius, this.vast)), water.material);
    water.removeFromParent();
    ice.position.set(ringCenter.x, WATER_LEVEL, ringCenter.z);
    ice.name = 'ice';
    ice.receiveShadow = true;
    this.root.add(ice);
  }
  private pave() {
    const { env } = this.context,
      floor = this.surfaces.prop('diorama', 'ground'),
      stone = this.keep(new T.MeshStandardMaterial({ color: STONE, vertexColors: true, roughness: 0.86 }));
    stylize(stone, env, { rim: 0.25, detail: 0.75, grain: 'stone', wet: true, lamp: this.cut ? MOON.floor : 1, stage: true });
    if (this.cut) carve(stone, this.lit, FAR.lamps, this.context.env.palette.lantern, this.vast);
    this.surfaces.wear(floor, stone, true);
    this.land.add(floor, ringCenter, 0, SIZE);
    if (!this.cut) return;
    // What the outer stones lie on. Between them one would see the bright ice otherwise.
    const ground = new T.Mesh(this.keep(bed(ringRadius)), stone);
    ground.name = 'ground';
    ground.receiveShadow = true;
    ground.position.set(ringCenter.x, WATER_LEVEL + 0.02, ringCenter.z);
    this.root.add(ground);
  }
  /** What stands around it. */
  private raise() {
    const { land, surfaces } = this,
      { env } = this.context,
      north = (turn: number, far: number) => offset(ringCenter, Math.PI + turn, far),
      put = (body: T.Object3D, p: Point, size = 1, turn = 0, y = 0) => land.still(body, p, y, size, turn);
    const size = 1.15,
      gate = north(0, FAR.gate);
    land.cover.add(put(surfaces.prop('diorama', 'gate'), pt(gate.x, gate.z + 17.7 * size), size, 0, -0.55 * size), 4.2, 6);
    // Without the words that are cut into its bronze and shine in the Tower.
    const bell = new T.Group();
    bell.add(surfaces.prop('bell', 'bell_rack'), surfaces.prop('bell', 'bell_body'));
    put(bell, north(0.52, FAR.bell), 1.25, 0.5);
    const { pole, cloth } = banner(this.vast),
      post = surfaces.solid(this.keep(pole));
    this.own.push(cloth);
    const hung = this.keep(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.95 }));
    // Thin cloth, and a lamp stands right below it.
    stylize(hung, env, { rim: 0.2, wind: 0.5, lamp: this.vast ? CLOTH : 1 });
    for (const side of [-1, 1])
      for (const turn of [0.27, 0.8, 1.15]) {
        const p = north(side * turn, FAR.poles);
        const flag = new T.Mesh(cloth, hung);
        flag.castShadow = true;
        put(post.clone(), p, 1, side * turn * 0.4);
        put(flag, p, 1, side * turn * 0.4);
      }
    for (let i = 0; i < 26; i++) {
      const p = north((land.rand() - 0.5) * 3, 24 + land.rand() * 16);
      land.rock(p, 1.6 + land.rand() * 2.6, 0.5 + land.rand() * 0.6, i % 3 ? surfaces.basalt : surfaces.snow, i % 3 ? 0 : 1);
    }
  }
  private keep<D extends { dispose(): void }>(own: D): D {
    this.own.push(own);
    return own;
  }
  get apart() {
    return this.land.copies.apart;
  }
  set apart(apart: boolean) {
    this.land.copies.apart = apart;
  }
  /** Whether the floor is cut and lit as it is now. */
  private get cut() {
    return flags.ring && !!this.context.env.season;
  }
  /** Whether what lies around the floor is drawn as it is now. */
  private get vast() {
    return flags.outskirts && this.cut;
  }
  /** Whether it is night beyond the border. */
  private get dim() {
    return flags.nightfall && this.cut;
  }
  /** The place between the two who fight, which the camera looks at too. */
  aim(middle: Point) {
    Object.assign(this.middle, { x: middle.x, z: middle.z });
  }
  lent() {
    return undefined;
  }
  seen() {
    return { epilogue: [], wick: [], works: [], decor: [], people: [] };
  }
  update(p: Point, _: unknown, dt: number, __: boolean, camera: T.Vector3) {
    const { env } = this.context;
    this.surfaces.kindle(env.palette);
    this.land.update(p, camera, false);
    this.lamps.update(p, [], env, (this.elapsed += dt));
    if (!this.cut) return;
    const near = 1 - Math.exp(-MOON.follows * dt),
      { uLightPosition, uLightColor } = env.uniforms,
      // The place of the last lamp, which stands in the south, behind whoever looks.
      slot = LANTERN_LIGHTS - 1;
    this.moon.x += (this.middle.x - this.moon.x) * near;
    this.moon.z += (this.middle.z - this.moon.z) * near;
    this.lit.set(this.moon.x, this.moon.z, this.dim ? 1 : 0);
    env.uniforms.uHush.value.set(ringCenter.x, ringCenter.z, ringRadius - 2.4, this.dim ? NIGHT : 0);
    uLightPosition.value[slot].set(this.moon.x, MOON.high, this.moon.z - MOON.back, MOON.reach);
    uLightColor.value[slot].copy(env.palette.key).lerp(env.palette.lantern, MOON.warm).multiplyScalar(MOON.power * env.palette.keyIntensity);
  }
  splash() {
    // It is frozen.
  }
  arrange(camera: T.Camera, sun: T.DirectionalLight) {
    this.view.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (sun.castShadow) {
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
    }
    const { copies } = this.land;
    copies.show(this.view, sun.castShadow ? sun.shadow.getFrustum() : undefined, camera.position);
    copies.keep();
    this.behind?.seenBy(camera);
  }
  reflect(_: Point, dt: number) {
    this.pond.drawPond(dt);
  }
  setQuality(quality: QualitySettings) {
    this.pond.setQuality?.(quality);
  }
  onContextRestored() {
    this.pond.onContextRestored?.();
  }
  dispose() {
    this.context.selectReflection = undefined;
    this.context.env.uniforms.uHush.value.w = 0;
    this.context.env.kept?.restart();
    this.root.removeFromParent();
    this.land.dispose();
    this.pond.dispose();
    for (const own of this.own) own.dispose();
    this.surfaces.dispose();
  }
}
