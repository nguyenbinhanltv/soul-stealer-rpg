/**
 * Moves the skeleton of anybody with the ronin's bones. Legs and torso play clips of their own, so he can run while he
 * strikes. On top come the things no clip can know: where his feet are going, how hard he speeds up or brakes, and whom
 * he is looking at. Which clips there are, and what each of them allows, is in manners.ts.
 */
import { MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import { PLAYER } from '../../game/config';
import type { Body } from './body';
import { detachedFromParent, onlyBones, withoutRestTracks } from './clips';
import { Footing } from './footing';
import { Lead } from './lead';
import { CORE, type Manner, type State, type Way } from './manners';
import { Motion } from './motion';
import { feetOf, strideOf } from './stride';
import { dampAngle, turnBetween, turnBone } from './turns';

const LEGS = 0;
const TORSO = 1;

/** What the skeleton is to show. */
export interface Act<S extends State = State> {
  clip: S;
  /** What the legs do meanwhile, if it is not the same and they do not just run. */
  legs: S | null;
  /** He is doing nothing else, so the ground he covers says whether he shows his gait or stands and shows the clip. */
  roams?: boolean;
  /** Whether he is on his way, if that is known. Otherwise only the ground he covers can tell. */
  goes?: boolean;
  /** The legs have no part in it: they run, or they stand as if nothing was going on. */
  aloft?: boolean;
  /** How far into a clip that shows an action, 0 to 1. Loops go round by themselves. */
  progress: number;
  /** Seconds that action takes: fast swings leave less time to blend. */
  duration: number;
  /** The first and the last frame to show of its clip, at 60 a second, if it is not all of it. */
  part?: readonly [from: number, to: number];
  /** Progress goes on evenly over that time, so what comes next can be foreseen. */
  steady: boolean;
  /** The same action all over again. */
  again: boolean;
  /** The next `part` begins where he is in the last one, so there is nothing to blend. */
  follows?: boolean;
  /** A loop begins with its first frame now. Otherwise it goes on from wherever the clock has got to. */
  begins?: boolean;
  /** Metres per second over the ground, and how the legs manage that under the torso. */
  vx: number;
  vz: number;
  gait: S;
  /** What he looks at: radians to his left of where his body faces. */
  gaze: number;
}

/** Metres per second above which the legs start to run and below which they stop, and for how many seconds it takes that. */
interface Haste {
  on: number;
  off: number;
  starts: number;
  stops: number;
}
const UNSURE: Haste = { on: 1.2, off: 0.7, starts: 0, stops: 0 };
/**
 * Every word of the region puts one's own fighter right by a few centimetres, which in a single picture looks like a stop or
 * a start. So whoever is on his way stands only when he does not get on, at a wall, and whoever has stopped has nothing left
 * to go but the last of the way he came.
 */
const GOING: Haste = { on: 0.3, off: 0.2, starts: 0, stops: 0.1 };
const STOPPED: Haste = { on: 3.5, off: 3, starts: 0.04, stops: 0 };
/** Metres a cycle takes if the clip does not tell. */
const USUAL = PLAYER.speed * 0.64;
/** Frames in a second of a clip, as whoever makes them counts. */
const HZ = 60;

/** A foot may dip this far before the whole body is lifted, in metres: soles give a little. */
const GIVE = 0.01;

/** Radians of lean per metre per second of speed he has not got used to yet, and the most he leans. */
const LEAN = 0.034;
const MAX_LEAN = 0.24;

/** What all who look alike share. It is made from a model at rest, once, however many of them are about. */
export interface Kit {
  manner: Manner;
  /** The clips of either layer. */
  layers: readonly [legs: readonly AnimationClip[], torso: readonly AnimationClip[]];
  /** The lowest bone of the torso, which carries all of it. */
  waist: string;
  /** Metres per cycle of everything that goes by the ground. */
  strides: ReadonlyMap<State, number>;
}

/** The names of all bones that move with the torso: those the manner names, and what hangs on them. */
function torsoOf(model: Object3D, torso: readonly string[]): { names: Set<string>; waist: string } {
  const legs = new Set<string>(CORE.legs.filter((name) => !torso.includes(name)));
  const names = new Set<string>();
  const waists: string[] = [];
  const visit = (o: Object3D, above: boolean) => {
    const upper = torso.includes(o.name) || (above && !legs.has(o.name));
    if (upper) names.add(o.name);
    if (upper && !above) waists.push(o.name);
    for (const child of o.children) visit(child, upper);
  };
  visit(model, false);
  if (waists.length !== 1) throw new Error(`The torso has to hang on one bone, not on ${waists.join(', ') || 'none'}`);
  return { names, waist: waists[0] };
}

/** `trimmed` takes out of the clips what need not be played. */
export function kitOf(model: Object3D, source: readonly AnimationClip[], manner: Manner, trimmed: readonly AnimationClip[] = withoutRestTracks(source, model)): Kit {
  const { names, waist } = torsoOf(model, manner.torso);
  const feet = feetOf(model);
  const strides = new Map<State, number>();
  for (const [state, { by }] of Object.entries(manner.states) as [State, Way][]) {
    if (by !== 'ground') continue;
    const clip = source.find(({ name }) => name === state);
    strides.set(state, (clip && strideOf(model, clip, feet)) || USUAL);
  }
  const detached = detachedFromParent(trimmed, model.getObjectByName(waist)!);
  return { manner, waist, strides, layers: [onlyBones(trimmed, (bone) => !names.has(bone)), onlyBones(detached, (bone) => names.has(bone))] };
}

export class FigureMotion<S extends State = State> {
  private readonly motion: Motion;
  private readonly hips: Object3D;
  private readonly waist: Object3D;
  private readonly neck: Object3D;
  private readonly head: Object3D;
  private readonly feet: { bone: Object3D; height: number }[];
  private readonly footing?: Footing;

  private torso: State | null = null;
  private legs: State | null = null;
  private running = false;
  /** Seconds for which his speed has said that he does not. */
  private doubt = 0;
  private backwards = false;
  /** Seconds into the loops, and cycles into the gait. */
  private rest = 0;
  private cycle = 0;
  private legYaw = 0;
  private gaze = 0;
  /** Velocity he has got used to, and how far he leans against the rest, in radians along both axes. */
  private usedX = 0;
  private usedZ = 0;
  private leanX = 0;
  private leanZ = 0;

  private readonly turn = new Quaternion();
  private readonly axis = new Vector3();

  constructor(
    private readonly body: Pick<Body, 'model' | 'part'>,
    private kit: Kit,
    /** Feet that stand stay where they are. It takes update() to be told where he is. */
    grounded = false,
  ) {
    this.hips = body.part('hips');
    this.waist = body.part(kit.waist);
    this.neck = body.part('neck');
    this.head = body.part('head');
    this.feet = feetOf(body.model).map((bone) => ({ bone, height: this.placeOf(bone).y }));
    const held = new Lead(body.part('hand_R'), this.waist, body.part('socket_blade_tip').position);
    this.motion = new Motion(body.model, kit.layers, held);
    if (grounded) this.footing = new Footing(body, kit.manner.toes);
  }

  /**
   * `facing` is the heading of the body as drawn, `moved` the metres it covered since the last frame, and `ground` the
   * spot where it is drawn, for feet that are to stay on it. Nobody who rides has one.
   */
  update(dt: number, act: Readonly<Act<S>>, facing: number, moved: number, ground?: Readonly<Vector3>): void {
    const { vx, vz } = act;
    const { off, on, starts, stops } = act.goes === undefined ? UNSURE : act.goes ? GOING : STOPPED;
    const fast = Math.hypot(vx, vz) > (this.running ? off : on);
    this.doubt = fast === this.running ? 0 : this.doubt + dt;
    if (this.doubt >= (fast ? starts : stops)) {
      this.running = fast;
      this.doubt = 0;
    }
    const gait = this.shown(act.gait);
    // Nobody begins to run while he may have stopped, as after a dash.
    const runs = this.running && (!this.doubt || this.legs === gait);
    const clip = act.roams && runs ? gait : this.shown(act.clip);
    this.steer(dt, Math.atan2(vx, vz), facing);
    this.rest = act.begins ? 0 : this.rest + dt;
    this.cycle = MathUtils.euclideanModulo(this.cycle + ((this.backwards ? -1 : 1) * moved) / this.kit.strides.get(gait)!, 1);

    const free = this.letsRun(clip, act);
    const legs = act.legs ? this.shown(act.legs) : runs && (free || (gait === 'prowl' && clip === 'idle')) ? gait : act.aloft ? this.shown('idle') : clip;
    if (clip !== this.torso || act.again) this.play(clip, act, TORSO, dt);
    if (legs !== this.legs || (act.again && legs !== gait)) this.play(legs, act, LEGS, dt);
    this.torso = clip;
    this.legs = legs;
    this.motion.seek(this.timeIn(clip, act), TORSO);
    this.motion.seek(this.timeIn(legs, act), LEGS);
    this.motion.update(dt);

    turnBone(this.hips, this.turn.setFromAxisAngle(UP, this.legYaw), this.body.model);
    // The torso's rotation was stored without the hips in it, see detachedFromParent().
    this.waist.quaternion.premultiply(this.turn.copy(this.hips.quaternion).invert());
    this.stand();
    if (ground) this.footing?.update(dt, ground, facing, this.way(legs).by === 'ground' ? (legs === 'walk' ? 'walks' : 'goes') : this.way(legs).tumbles || (fast && !free && !act.roams) ? 'flies' : 'stands');
    else this.footing?.lift();
    this.lean(dt, vx, vz, facing);
    this.look(dt, act.gaze);
  }

  /** Takes in the clips of another kit for the same figure, which knows more than the one he began with. */
  learn(kit: Kit): void {
    this.kit = kit;
    this.motion.learn(kit.layers);
  }

  has(clip: string): clip is S {
    return this.motion.has(clip);
  }

  /** Seconds a clip takes at its own pace. */
  secondsOf(clip: S): number {
    return this.motion.duration(this.shown(clip));
  }

  /** Forgets motion from before a jump to another place. */
  settle(): void {
    this.usedX = this.usedZ = this.leanX = this.leanZ = 0;
    this.legYaw = this.gaze = 0;
    this.footing?.lift();
  }

  /** The state whose clip is to be seen: his own, what stands in for it until there is one, or no more than that he stands there. */
  shown(state: string): State {
    const { states } = this.kit.manner;
    for (let next = state as State | undefined; next; next = states[next]?.instead) if (states[next] && this.motion.has(next)) return next;
    return 'idle';
  }

  private way(state: State): Way {
    const way = this.kit.manner.states[state];
    if (!way) throw new Error(`Nobody has said how "${state}" goes`);
    return way;
  }

  /** `over` counts from the first frame of the clip, however little of it is shown. */
  private letsRun(clip: State, act: Readonly<Act<S>>): boolean {
    const { over } = this.way(clip);
    return act.aloft || over === true || (over !== undefined && this.timeIn(clip, act) >= over * this.motion.duration(clip));
  }

  private play(clip: State, { duration, follows, part, steady }: Readonly<Act<S>>, layer: number, dt: number): void {
    const { by } = this.way(clip);
    const [from, to] = part && by !== 'ground' && by !== 'time' ? [part[0] / HZ, part[1] / HZ] : [0, this.motion.duration(clip)];
    const pace = steady && duration > 0 && by !== 'ground' && by !== 'time' ? (to - from) / duration : 0;
    const fade = follows ? 0 : this.fadeTo(clip, duration);
    // What is to be there at once has nothing to do with where his feet were.
    if (!fade && !follows && layer === LEGS) this.footing?.lift();
    this.motion.play(clip, fade && Math.max(fade, (this.kit.manner.pictures ?? 0) * dt), layer, pace, part && { from, to });
  }

  /** Seconds a clip takes to replace what is on screen. */
  private fadeTo(clip: State, duration: number): number {
    const last = this.torso;
    const leave = last && this.way(last).leave;
    if (typeof leave === 'number') return leave;
    const { after, by, fade } = this.way(clip);
    const usual = (last && after?.[last]) ?? fade;
    // Fast swings leave less time to blend.
    return by === 'action' ? Math.min(usual, duration * 0.3) : usual;
  }

  private timeIn(clip: State, { part, progress }: Readonly<Act<S>>): number {
    const duration = this.motion.duration(clip);
    const { by } = this.way(clip);
    if (by === 'ground') return this.cycle * duration;
    if (by === 'time') return this.rest % duration;
    return part ? (part[0] + (part[1] - part[0]) * progress) / HZ : progress * duration;
  }

  /** Where a bone is, seen from between his feet. */
  private placeOf(bone: Object3D): Vector3 {
    this.axis.set(0, 0, 0);
    for (let o: Object3D | null = bone; o && o !== this.body.model; o = o.parent) this.axis.applyQuaternion(o.quaternion).add(o.position);
    return this.axis;
  }

  /** On the way from one pose to another a leg may be longer than the hips are high. Then he rises, rather than sink into the ground. */
  private stand(): void {
    let sunk = Infinity;
    for (const { bone, height } of this.feet) sunk = Math.min(sunk, this.placeOf(bone).y - height);
    if (sunk < -GIVE) this.hips.position.y -= sunk + GIVE;
  }

  /** Points the legs where he is going while the torso faces the fight. */
  private steer(dt: number, heading: number, facing: number): void {
    const { back, forth, most } = this.kit.manner.twist;
    let aside = turnBetween(facing, heading);
    this.backwards = this.running && Math.abs(aside) > (this.backwards ? forth : back);
    if (this.backwards) aside = turnBetween(Math.PI, aside);
    const wanted = this.running && this.legs && this.way(this.legs).by === 'ground' ? MathUtils.clamp(aside, -most, most) : 0;
    this.legYaw = dampAngle(this.legYaw, wanted, 16, dt);
  }

  /** Throws his weight into a start or a turn, and back against a stop. */
  private lean(dt: number, vx: number, vz: number, facing: number): void {
    const share = 1 - Math.exp(-7 * dt);
    this.usedX += (vx - this.usedX) * share;
    this.usedZ += (vz - this.usedZ) * share;
    const x = vx - this.usedX;
    const z = vz - this.usedZ;
    // Speed can change within a tick, a body cannot. A dash and a fall bring their own weight, and a blade leans with him.
    const wanted = this.torso && this.way(this.torso).weighs ? 0 : Math.min(LEAN, MAX_LEAN / Math.max(1e-3, Math.hypot(x, z)));
    const ease = 1 - Math.exp(-15 * dt);
    this.leanX += (x * wanted - this.leanX) * ease;
    this.leanZ += (z * wanted - this.leanZ) * ease;
    const angle = Math.hypot(this.leanX, this.leanZ);
    if (angle < 1e-4) return;
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    this.axis.set(this.leanX * sin + this.leanZ * cos, 0, this.leanZ * sin - this.leanX * cos).divideScalar(angle);
    turnBone(this.waist, this.turn.setFromAxisAngle(this.axis, angle), this.body.model);
  }

  private look(dt: number, wanted: number): void {
    const free = this.torso && this.way(this.torso).looks;
    this.gaze = dampAngle(this.gaze, free ? MathUtils.clamp(wanted, -0.8, 0.8) : 0, 9, dt);
    turnBone(this.neck, this.turn.setFromAxisAngle(UP, this.gaze * 0.4), this.body.model);
    turnBone(this.head, this.turn.setFromAxisAngle(UP, this.gaze * 0.6), this.body.model);
  }
}

const UP = new Vector3(0, 1, 0);
