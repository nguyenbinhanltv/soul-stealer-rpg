/**
 * Moves the ronin's skeleton. Legs and torso play clips of their own, so he can
 * run while he cuts. On top come the things no clip can know: where his feet are
 * going, how hard he speeds up or brakes, and whom he is looking at.
 */
import { MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import { PLAYER } from '../../game/config';
import type { SimState } from '../../game/types';
import type { Body } from './body';
import { detachedFromParent, onlyBones, withoutRestTracks } from './clips';
import { drawnAge } from './clock';
import { Motion } from './motion';
import { strideOf } from './stride';
import { dampAngle, turnBetween, turnBone } from './turns';

const LEGS = 0;
const TORSO = 1;

const SLASHES = ['slash_1', 'slash_2', 'slash_3'] as const;
type Clip = (typeof SLASHES)[number] | 'title' | 'idle' | 'run' | 'dash' | 'cast' | 'recall' | 'hurt' | 'death';

/** Seconds in which each clip takes over from whatever was on screen, see fadeTo(). */
const FADE: Record<Clip, number> = {
  title: 0.45,
  idle: 0.16,
  run: 0.1,
  slash_1: 0.07,
  slash_2: 0.07,
  slash_3: 0.08,
  dash: 0.06,
  cast: 0.08,
  recall: 0.08,
  hurt: 0.05,
  death: 0.1,
};
/** Clips that last exactly as long as the action they show. */
const TIMED: ReadonlySet<Clip> = new Set<Clip>([...SLASHES, 'dash', 'cast', 'recall', 'hurt']);
/** Clips the torso can play while the legs keep running. */
const LAYERED: ReadonlySet<Clip> = new Set<Clip>([...SLASHES, 'cast', 'recall', 'hurt']);

/** Metres per second at which the legs start and stop running under another action. */
const SET_OFF = 1.2;
const STAND = 0.7;
/** Beyond this angle between heading and facing he runs backwards; the second value turns him forward again. */
const BACKPEDAL = 2.1;
const FORWARD = 1.75;

/** Radians of lean per metre per second of speed he has not got used to yet, and the most he leans. */
const LEAN = 0.034;
const MAX_LEAN = 0.24;

export class PlayerMotion {
  private readonly motion: Motion;
  private readonly hips: Object3D;
  private readonly spine: Object3D;
  private readonly neck: Object3D;
  private readonly head: Object3D;
  /** Metres per cycle of the run. */
  private readonly stride: number;

  private torso: Clip | null = null;
  private legs: Clip | null = null;
  private actionTime = 0;
  private running = false;
  private backwards = false;
  /** Seconds into the loops, and cycles into the run. */
  private rest = 0;
  private runCycle = 0;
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
    const run = source.find((clip) => clip.name === 'run');
    this.stride = (run && strideOf(body.model, run, [body.part('foot_L'), body.part('foot_R')])) || PLAYER.speed * 0.64;
    const clips = withoutRestTracks(source, body.model);
    this.motion = new Motion(body.model, [onlyBones(clips, (bone) => !upper.has(bone)), onlyBones(detachedFromParent(clips, this.spine), (bone) => upper.has(bone))]);
  }

  /** `facing` is the heading of the body as drawn, `moved` the metres it covered since the last frame. */
  update(dt: number, alpha: number, sim: Readonly<SimState>, x: number, z: number, facing: number, moved: number): void {
    const { player } = sim;
    const speed = Math.hypot(player.vx, player.vz);
    this.running = speed > (this.running ? STAND : SET_OFF);
    this.steer(dt, Math.atan2(player.vx, player.vz), facing);
    this.rest += dt;
    this.runCycle = MathUtils.euclideanModulo(this.runCycle + ((this.backwards ? -1 : 1) * moved) / this.stride, 1);

    const clip = clipFor(sim);
    const restarted = TIMED.has(clip) && player.actionTime < this.actionTime;
    this.actionTime = player.actionTime;
    const legs = this.running && LAYERED.has(clip) ? 'run' : clip;
    const progress = player.actionDuration > 0 ? Math.min(1, drawnAge(player.actionTime, alpha) / player.actionDuration) : 0;
    if (clip !== this.torso || restarted) this.motion.play(clip, this.fadeTo(clip, player.actionDuration), TORSO);
    if (legs !== this.legs || (restarted && legs === clip)) this.motion.play(legs, this.fadeTo(legs, player.actionDuration), LEGS);
    this.torso = clip;
    this.legs = legs;
    this.motion.seek(this.timeIn(clip, progress, drawnAge(player.actionTime, alpha)), TORSO);
    this.motion.seek(this.timeIn(legs, progress, drawnAge(player.actionTime, alpha)), LEGS);
    this.motion.update(dt);

    turnBone(this.hips, this.turn.setFromAxisAngle(UP, this.legYaw), this.body.model);
    // The torso's rotation was stored without the hips in it, see detachedFromParent().
    this.spine.quaternion.premultiply(this.turn.copy(this.hips.quaternion).invert());
    this.lean(dt, player.vx, player.vz, facing);
    this.look(dt, sim, x, z, facing);
  }

  /** Forgets motion from before a jump to another place. */
  settle(): void {
    this.usedX = this.usedZ = this.leanX = this.leanZ = 0;
    this.legYaw = this.gaze = 0;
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

  private timeIn(clip: Clip, progress: number, age: number): number {
    const duration = this.motion.duration(clip);
    if (clip === 'run') return this.runCycle * duration;
    if (clip === 'idle' || clip === 'title') return this.rest % duration;
    if (clip === 'death') return Math.min(age, duration);
    return progress * duration;
  }

  /** Points the legs where he is going while the torso faces the fight. */
  private steer(dt: number, heading: number, facing: number): void {
    let aside = turnBetween(facing, heading);
    this.backwards = this.running && Math.abs(aside) > (this.backwards ? FORWARD : BACKPEDAL);
    if (this.backwards) aside = turnBetween(Math.PI, aside);
    const wanted = this.running && this.legs === 'run' ? MathUtils.clamp(aside, -1.2, 1.2) : 0;
    this.legYaw = dampAngle(this.legYaw, wanted, 16, dt);
  }

  /** Throws his weight into a start or a turn, and back against a stop. */
  private lean(dt: number, vx: number, vz: number, facing: number): void {
    const share = 1 - Math.exp(-7 * dt);
    this.usedX += (vx - this.usedX) * share;
    this.usedZ += (vz - this.usedZ) * share;
    const x = vx - this.usedX;
    const z = vz - this.usedZ;
    // Speed can change within a tick, a body cannot. A dash and a fall bring their own weight.
    const wanted = this.torso === 'dash' || this.torso === 'death' ? 0 : Math.min(LEAN, MAX_LEAN / Math.max(1e-3, Math.hypot(x, z)));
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

  /** Keeps an eye on the enemy his blades are locked on; without one the head leads into a turn. */
  private look(dt: number, sim: Readonly<SimState>, x: number, z: number, facing: number): void {
    let wanted = turnBetween(facing, sim.player.facing);
    if (sim.lockId !== 0) {
      for (const enemy of sim.enemies) {
        if (enemy.id !== sim.lockId) continue;
        const aside = turnBetween(facing, Math.atan2(enemy.x - x, enemy.z - z));
        if (Math.abs(aside) < 2.2) wanted = aside * 0.7;
      }
    }
    const free = this.torso === 'idle' || this.torso === 'run' || this.torso === 'cast' || this.torso === 'recall';
    this.gaze = dampAngle(this.gaze, free ? MathUtils.clamp(wanted, -0.8, 0.8) : 0, 9, dt);
    turnBone(this.neck, this.turn.setFromAxisAngle(UP, this.gaze * 0.4), this.body.model);
    turnBone(this.head, this.turn.setFromAxisAngle(UP, this.gaze * 0.6), this.body.model);
  }
}

const UP = new Vector3(0, 1, 0);

function clipFor({ phase, player }: Readonly<SimState>): Clip {
  if (phase === 'title') return 'title';
  if (player.action === 'dead') return 'death';
  if (player.action === 'slash') return SLASHES[player.combo];
  return player.action;
}
