/**
 * Moves the skeleton that the ronin and his reflection share. Legs and torso play
 * clips of their own, so he can run while he cuts. On top come the things no clip
 * can know: where his feet are going, how hard he speeds up or brakes, and whom he
 * is looking at.
 */
import { MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import { PLAYER } from '../../game/config';
import type { CutForm } from '../../game/types';
import type { Body } from './body';
import { detachedFromParent, onlyBones, withoutRestTracks } from './clips';
import { Lead } from './lead';
import { Motion } from './motion';
import { feetOf, strideOf } from './stride';
import { dampAngle, turnBetween, turnBone } from './turns';

const LEGS = 0;
const TORSO = 1;

export const SLASHES = ['slash_1', 'slash_2', 'slash_3'] as const;
/** By the side to which the sword swings. */
export const PARRIES = ['parry_1', 'parry_2'] as const;
/** The third of them by its form. */
export const THIRDS = { fall: 'slash_3', thrust: 'thrust', whirl: 'whirl', rise: 'rise' } as const satisfies Record<CutForm, string>;
export type Gait = 'run' | 'prowl';
export type Clip = (typeof SLASHES)[number] | (typeof THIRDS)[CutForm] | Gait | 'title' | 'idle' | 'dash' | 'ride' | 'cast' | 'point' | 'point_home' | 'recall' | 'hurt' | 'death' | 'iai_windup' | 'iai' | 'issen' | 'myriad' | 'awaken' | 'sheathe' | 'poised' | 'draw' | 'guard' | 'bear' | 'rush' | 'inscribe' | (typeof PARRIES)[number];

/** What the skeleton is to show. */
export interface Act {
  clip: Clip;
  /** What the legs do meanwhile, if it is not the same and they do not just run. */
  legs: Clip | null;
  /** How far into a clip that shows an action, 0 to 1. Loops go round by themselves. */
  progress: number;
  /** Seconds that action takes: fast swings leave less time to blend. */
  duration: number;
  /** Progress goes on evenly over that time, so what comes next can be foreseen. */
  steady: boolean;
  /** The same action all over again. */
  again: boolean;
  /** Metres per second over the ground, and how the legs manage that under the torso. */
  vx: number;
  vz: number;
  gait: Gait;
  /** What he looks at: radians to his left of where his body faces. */
  gaze: number;
}

/** Seconds in which each clip takes over from whatever was on screen, see fadeTo(). The calm ones let a swing die away. */
const FADE: Record<Clip, number> = {
  title: 0.45,
  idle: 0.26,
  run: 0.15,
  prowl: 0.2,
  slash_1: 0.07,
  slash_2: 0.07,
  slash_3: 0.08,
  thrust: 0.06,
  whirl: 0.06,
  rise: 0.07,
  dash: 0.06,
  ride: 0.14,
  cast: 0.08,
  point: 0.12,
  point_home: 0.12,
  recall: 0.08,
  hurt: 0.05,
  death: 0.1,
  iai_windup: 0.12,
  iai: 0.03,
  issen: 0.05,
  myriad: 0.12,
  awaken: 0.12,
  sheathe: 0.14,
  poised: 0.14,
  draw: 0.04,
  guard: 0.03,
  parry_1: 0.02,
  parry_2: 0.02,
  bear: 0.03,
  rush: 0.05,
  inscribe: 0.06,
};
const LOOPS: ReadonlySet<Clip> = new Set<Clip>(['title', 'idle', 'run', 'prowl', 'ride', 'poised', 'point', 'point_home']);
/** Clips that last exactly as long as the action they show. */
const TIMED: ReadonlySet<Clip> = new Set<Clip>([...SLASHES, ...Object.values(THIRDS), 'dash', 'cast', 'recall', 'hurt', 'iai', 'issen', 'myriad', 'draw', 'guard', 'bear', 'rush', 'inscribe', ...PARRIES]);
/** Clips the torso can play while the legs keep running. */
const LAYERED: ReadonlySet<Clip> = new Set<Clip>([...SLASHES, ...Object.values(THIRDS), 'cast', 'point', 'point_home', 'recall', 'hurt', 'poised', 'draw', 'guard', 'bear', ...PARRIES]);

/** Metres per second at which the legs start and stop running under another action. */
const SET_OFF = 1.2;
const STAND = 0.7;
/** Beyond this angle between heading and facing he runs backwards; the second value turns him forward again. */
const BACKPEDAL = 2.1;
const FORWARD = 1.75;

/** A foot may dip this far before the whole body is lifted, in metres: soles give a little. */
const GIVE = 0.01;

/** Radians of lean per metre per second of speed he has not got used to yet, and the most he leans. */
const LEAN = 0.034;
const MAX_LEAN = 0.24;

export class RoninMotion {
  private readonly motion: Motion;
  private readonly hips: Object3D;
  private readonly spine: Object3D;
  private readonly neck: Object3D;
  private readonly head: Object3D;
  private readonly feet: { bone: Object3D; height: number }[];
  /** Metres per cycle of each gait. */
  private readonly strides = {} as Record<Gait, number>;

  private torso: Clip | null = null;
  private legs: Clip | null = null;
  private running = false;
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
    private readonly body: Body,
    source: readonly AnimationClip[],
  ) {
    this.hips = body.part('hips');
    this.spine = body.part('spine');
    this.neck = body.part('neck');
    this.head = body.part('head');
    const upper = new Set<string>();
    this.spine.traverse((bone) => upper.add(bone.name));
    const feet = feetOf(body.model);
    this.feet = feet.map((bone) => ({ bone, height: this.placeOf(bone).y }));
    for (const gait of ['run', 'prowl'] as const) {
      const clip = source.find(({ name }) => name === gait);
      this.strides[gait] = (clip && strideOf(body.model, clip, feet)) || PLAYER.speed * 0.64;
    }
    const clips = withoutRestTracks(source, body.model);
    const sword = new Lead(body.part('hand_R'), this.spine, body.part('socket_blade_tip').position);
    this.motion = new Motion(body.model, [onlyBones(clips, (bone) => !upper.has(bone)), onlyBones(detachedFromParent(clips, this.spine), (bone) => upper.has(bone))], sword);
  }

  /** `facing` is the heading of the body as drawn, `moved` the metres it covered since the last frame. */
  update(dt: number, act: Readonly<Act>, facing: number, moved: number): void {
    const { clip, gait, vx, vz } = act;
    this.running = Math.hypot(vx, vz) > (this.running ? STAND : SET_OFF);
    this.steer(dt, Math.atan2(vx, vz), facing);
    this.rest += dt;
    this.cycle = MathUtils.euclideanModulo(this.cycle + ((this.backwards ? -1 : 1) * moved) / this.strides[gait], 1);

    const legs = act.legs ?? (this.running && (LAYERED.has(clip) || (gait === 'prowl' && clip === 'idle')) ? gait : clip);
    if (clip !== this.torso || act.again) this.play(clip, act, TORSO);
    if (legs !== this.legs || (act.again && legs !== gait)) this.play(legs, act, LEGS);
    this.torso = clip;
    this.legs = legs;
    this.motion.seek(this.timeIn(clip, act.progress), TORSO);
    this.motion.seek(this.timeIn(legs, act.progress), LEGS);
    this.motion.update(dt);

    turnBone(this.hips, this.turn.setFromAxisAngle(UP, this.legYaw), this.body.model);
    // The torso's rotation was stored without the hips in it, see detachedFromParent().
    this.spine.quaternion.premultiply(this.turn.copy(this.hips.quaternion).invert());
    this.stand();
    this.lean(dt, vx, vz, facing);
    this.look(dt, act.gaze);
  }

  has(clip: string): clip is Clip {
    return this.motion.has(clip);
  }

  /** Seconds a clip takes at its own pace. */
  secondsOf(clip: Clip): number {
    return this.motion.duration(clip);
  }

  /** Forgets motion from before a jump to another place. */
  settle(): void {
    this.usedX = this.usedZ = this.leanX = this.leanZ = 0;
    this.legYaw = this.gaze = 0;
  }

  private play(clip: Clip, { duration, steady }: Readonly<Act>, layer: number): void {
    const pace = steady && duration > 0 && !LOOPS.has(clip) ? this.motion.duration(clip) / duration : 0;
    this.motion.play(clip, this.fadeTo(clip, duration), layer, pace);
  }

  /** Seconds a clip takes to replace what is on screen. */
  private fadeTo(clip: Clip, duration: number): number {
    // Nobody rises from the dead: after a fall the next pose belongs to a new run.
    if (this.torso === 'death') return 0;
    // Only here is he in no hurry.
    if (this.torso === 'title') return FADE.title;
    // Fast swings leave less time to blend.
    return TIMED.has(clip) ? Math.min(FADE[clip], duration * 0.3) : FADE[clip];
  }

  private timeIn(clip: Clip, progress: number): number {
    const duration = this.motion.duration(clip);
    if (!LOOPS.has(clip)) return progress * duration;
    return clip === 'run' || clip === 'prowl' ? this.cycle * duration : this.rest % duration;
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
    let aside = turnBetween(facing, heading);
    this.backwards = this.running && Math.abs(aside) > (this.backwards ? FORWARD : BACKPEDAL);
    if (this.backwards) aside = turnBetween(Math.PI, aside);
    const wanted = this.running && (this.legs === 'run' || this.legs === 'prowl') ? MathUtils.clamp(aside, -1.2, 1.2) : 0;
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
    const wanted = this.torso === 'dash' || this.torso === 'rush' || this.torso === 'ride' || this.torso === 'iai' || this.torso === 'issen' || this.torso === 'myriad' || this.torso === 'death' ? 0 : Math.min(LEAN, MAX_LEAN / Math.max(1e-3, Math.hypot(x, z)));
    const ease = 1 - Math.exp(-15 * dt);
    this.leanX += (x * wanted - this.leanX) * ease;
    this.leanZ += (z * wanted - this.leanZ) * ease;
    const angle = Math.hypot(this.leanX, this.leanZ);
    if (angle < 1e-4) return;
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    this.axis.set(this.leanX * sin + this.leanZ * cos, 0, this.leanZ * sin - this.leanX * cos).divideScalar(angle);
    turnBone(this.spine, this.turn.setFromAxisAngle(this.axis, angle), this.body.model);
  }

  private look(dt: number, wanted: number): void {
    const free = this.torso === 'idle' || this.torso === 'run' || this.torso === 'ride' || this.torso === 'cast' || this.torso === 'point' || this.torso === 'recall';
    this.gaze = dampAngle(this.gaze, free ? MathUtils.clamp(wanted, -0.8, 0.8) : 0, 9, dt);
    turnBone(this.neck, this.turn.setFromAxisAngle(UP, this.gaze * 0.4), this.body.model);
    turnBone(this.head, this.turn.setFromAxisAngle(UP, this.gaze * 0.6), this.body.model);
  }
}

const UP = new Vector3(0, 1, 0);
